-- 16 시험 범위 역산 · 휴강·보강 알림 · 시험 전날 알림 · 학부모가 리포트를 열어 봤는지
-- 15_wrong_notice.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table exams add column if not exists page_to int check (page_to between 1 and 2000);   -- 시험 범위 끝 쪽 (역산에 씀)
alter table exams add column if not exists eve_at  timestamptz;                               -- 전날 알림을 보낸 때

-- 학부모가 리포트 화면을 연 기록 (선생님만 봐요)
create table if not exists parent_views (
  student_id bigint not null references students(id) on delete cascade,
  at         timestamptz not null default now()
);
create index if not exists parent_views_recent on parent_views(student_id, at desc);
alter table parent_views enable row level security;
drop policy if exists teacher_all on parent_views;
create policy teacher_all on parent_views for all to authenticated using (is_teacher()) with check (is_teacher());
grant select, insert, update, delete on parent_views to authenticated;

-- 학부모 화면이 열릴 때 한 번 남겨요. 10분 안에 다시 열면 남기지 않아요.
create or replace function parent_seen(p_key uuid) returns void
language plpgsql security definer set search_path = public as $$
declare sid bigint;
begin
  select id into sid from students where parent_key = p_key and active;
  if sid is null then return; end if;
  if exists (select 1 from parent_views where student_id = sid and at > now() - interval '10 minutes') then return; end if;
  insert into parent_views(student_id) values (sid);
  delete from parent_views where student_id = sid and at < now() - interval '120 days';
end $$;
grant execute on function parent_seen(uuid) to anon, authenticated;

-- 반의 그날 수업 시작 시간 (반 시간표 + 다음 시간표 + 그날만 바꾸기). 수업 없으면 null
create or replace function _class_start(p_class bigint, p_day date) returns time
language sql stable security definer set search_path = public as $$
  select case when d.class_id is not null then d.start
              else ((case when c.next_from is not null and p_day >= c.next_from then c.next_schedule else c.schedule end)
                    ->> extract(isodow from p_day)::int::text)::time end
  from classes c left join day_changes d on d.class_id = c.id and d.day = p_day
  where c.id = p_class;
$$;

-- 시험 범위 역산: 시험 전날까지 남은 수업 날짜들과 지금 나간 쪽
create or replace function teacher_exam_plan(p_class bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare today date := _kst_day(); first date;
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  -- 오늘 수업 리포트(나간 진도)를 아직 안 적었으면 오늘 수업도 남은 수업으로 셈
  first := case when exists (select 1 from daily_reports where class_id = p_class and day = today and pages is not null) then today + 1 else today end;
  return jsonb_build_object(
    'pages', (select jsonb_build_object('day', r.day, 'pages', r.pages) from daily_reports r where r.class_id = p_class and r.pages is not null order by r.day desc limit 1),
    'exams', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'days',
        (select coalesce(jsonb_agg(g.d::date order by g.d), '[]') from generate_series(first, e.day - 1, interval '1 day') g(d) where _class_start(p_class, g.d::date) is not null)) order by e.day)
      from exams e where e.class_id = p_class and e.day >= today), '[]'));
end $$;

-- 휴강·보강·시간 변경을 저장하고 그 반 학부모님께 알려요 (p_notify false 면 저장만)
create or replace function teacher_day_change(p_class bigint, p_day date, p_start time, p_kind text, p_notify boolean) returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; md text := format('%s월 %s일(%s)', extract(month from p_day)::int, extract(day from p_day)::int,
          substr('월화수목금토일', extract(isodow from p_day)::int, 1));
        tm text; t text; b text;
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  if p_kind not in ('off','extra','move') then raise exception 'bad_kind'; end if;
  if p_kind <> 'off' and p_start is null then raise exception 'need_time'; end if;
  insert into day_changes(class_id, day, start) values (p_class, p_day, case when p_kind = 'off' then null else p_start end)
  on conflict (class_id, day) do update set start = excluded.start;
  if not p_notify then return 0; end if;
  tm := case when p_start is null then '' else format('%s %s시%s', case when extract(hour from p_start) < 12 then '오전' else '오후' end,
          case when extract(hour from p_start)::int % 12 = 0 then 12 else extract(hour from p_start)::int % 12 end,
          case when extract(minute from p_start) > 0 then ' ' || extract(minute from p_start)::int || '분' else '' end) end;
  t := case p_kind when 'off' then md || ' 휴강' when 'extra' then md || ' 보강' else md || ' 수업 시간 변경' end;
  b := case p_kind when 'off' then md || ' 수업은 쉬어요.' when 'extra' then md || ' ' || tm || '에 보강이 있어요.' else md || ' 수업은 ' || tm || '에 시작해요.' end;
  insert into notices(class_id, title, body) values (p_class, t, b);
  insert into outbox(student_id, title, body, url)
  select s.id, '[' || (select name from classes where id = p_class) || '] ' || t, b, '/parent?k=' || s.parent_key
    from students s where s.class_id = p_class and s.active;
  get diagnostics n = row_count;
  return n;
end $$;

-- 시험 전날 알림: 내일이 시험인데 아직 안 보낸 것만 (선생님 화면이 열릴 때와 버튼으로)
create or replace function teacher_exam_eve() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; k int; e record;
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  for e in select * from exams where day = _kst_day() + 1 and eve_at is null for update loop
    insert into outbox(student_id, title, body, url)
    select s.id, format('%s 학생 내일 %s', s.name, e.name), coalesce('범위: ' || e.range, '내일 시험이 있어요.'), '/parent?k=' || s.parent_key
      from students s where s.class_id = e.class_id and s.active;
    get diagnostics k = row_count; n := n + k;
    update exams set eve_at = now() where id = e.id;
  end loop;
  return n;
end $$;

grant execute on function teacher_exam_plan(bigint), teacher_day_change(bigint, date, time, text, boolean), teacher_exam_eve() to authenticated;
