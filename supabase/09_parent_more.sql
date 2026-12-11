-- 09 학부모 리포트에 더 넣기: 틀린 문제 다시 풀기, 시험 날짜·범위, 다음 수업
-- 08_wrong_detail.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

-- 학생 학교 (선생님 화면 이름 위에 작게, 예: OO중)
alter table students add column if not exists school text check (length(school) <= 30);

-- 학생이 '틀린 문제 다시 풀었어요'를 누른 때
alter table hw_checks add column if not exists redo_at timestamptz;

-- 시험 일정 (선생님이 반마다 넣어요)
create table if not exists exams (
  id         bigint generated always as identity primary key,
  class_id   bigint not null references classes(id) on delete cascade,
  name       text not null check (length(name) between 1 and 60),   -- 예: 2학기 기말고사
  day        date not null,
  range      text check (length(range) <= 400),                     -- 예: 오투 120~180쪽, 학교 프린트 3~5
  created_at timestamptz not null default now()
);
create index if not exists exams_class_day on exams(class_id, day);
alter table exams enable row level security;
drop policy if exists teacher_all on exams;
create policy teacher_all on exams for all to authenticated using (is_teacher()) with check (is_teacher());
grant select, insert, update, delete on exams to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- 학생: 다시 풀었다고 표시하기 / 취소하기
create or replace function student_hw_redo(p_token uuid, p_hw bigint, p_done boolean) returns void
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token);
begin
  update hw_checks k set redo_at = case when p_done then now() end
   where k.homework_id = p_hw and k.student_id = sid
     and exists (select 1 from homeworks h join students s on s.class_id = h.class_id where h.id = p_hw and s.id = sid);
  if not found then raise exception 'not_found'; end if;
end $$;

-- 학생: 다시 푼 숙제 번호들
create or replace function student_redo(p_token uuid) returns bigint[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(k.homework_id), '{}') from hw_checks k
   where k.student_id = _sid(p_token) and k.redo_at is not null and k.redo_at > now() - interval '120 days';
$$;

-- 학부모: 다시 풀기·시험·다음 수업
create or replace function parent_extra(p_key uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint; cid bigint; today date := _kst_day(); now_t time := (now() at time zone 'Asia/Seoul')::time;
        d date; st time; nd date; ns time; redo jsonb;
begin
  select id, class_id into sid, cid from students where parent_key = p_key and active;
  if sid is null then raise exception 'no_student'; end if;
  -- 다음 수업: 오늘 수업이 아직 안 끝났으면 오늘, 아니면 3주 안에서 가장 가까운 날
  for i in 0..21 loop
    d := today + i; st := _lesson_start(sid, d);
    if st is not null and (i > 0 or now_t < st + interval '90 minutes') then nd := d; ns := st; exit; end if;
  end loop;
  -- 최근 30일 동안 틀린 문제가 있었던 숙제 가운데 다시 푼 것
  select jsonb_build_object(
           'all', count(*), 'done', count(*) filter (where x.redo_at is not null),
           'last', (array_agg(jsonb_build_object('what', x.what, 'done', x.redo_at is not null, 'w', x.w) order by x.given_on desc, x.id desc))[1])
    into redo
    from (select h.id, h.what, h.given_on, k.redo_at, (_hw_score(h.id, sid)->>'w')::int w
            from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = sid
           where h.class_id = cid and h.given_on > today - 30 and k.wrong is not null) x
   where x.w > 0;
  return jsonb_build_object(
    'next_lesson', case when nd is null then null else jsonb_build_object('day', nd, 'start', to_char(ns, 'HH24:MI')) end,
    'redo', redo,
    'exams', (select coalesce(jsonb_agg(jsonb_build_object('name', e.name, 'day', e.day, 'range', e.range) order by e.day), '[]')
                from (select * from exams where class_id = cid and day >= today order by day limit 3) e));
end $$;

grant execute on function student_hw_redo(uuid, bigint, boolean), student_redo(uuid), parent_extra(uuid) to anon, authenticated;
