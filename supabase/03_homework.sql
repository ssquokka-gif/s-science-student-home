-- 숙제장: 숙제 기록, 검사(했음·일부·안 함), 틀린 번호, 단원별 정답률
-- schema.sql, 02_schedule.sql 다음에 SQL Editor 에서 한 번 Run 하면 돼요. 여러 번 실행해도 괜찮아요.

create table if not exists homeworks (
  id         bigint generated always as identity primary key,
  class_id   bigint not null references classes(id) on delete cascade,
  what       text not null check (length(what) between 1 and 300),   -- 예: 개념서 32~35쪽 1~20번
  unit       text,                                                    -- 단원 (약한 단원 계산에 씀)
  items      int check (items between 1 and 200),                    -- 문항 수 (정답률 계산에 씀)
  due        date,                                                    -- 다음 수업일
  given_on   date not null default (now() at time zone 'Asia/Seoul')::date,
  by_student bigint references students(id) on delete set null,     -- 학생이 대신 적어 둔 숙제
  created_at timestamptz not null default now()
);

create table if not exists hw_checks (
  homework_id bigint not null references homeworks(id) on delete cascade,
  student_id  bigint not null references students(id) on delete cascade,
  status      text check (status in ('done','part','none')),          -- 다 함, 일부, 안 함
  wrong       int[],                                                   -- 틀린 번호
  self        boolean not null default false,                          -- true 면 학생이 스스로 표시한 상태
  wrong_self  boolean not null default true,                           -- true 면 틀린 번호를 학생이 적음
  at          timestamptz not null default now(),
  primary key (homework_id, student_id)
);

do $$
declare t text;
begin
  foreach t in array array['homeworks','hw_checks'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists teacher_all on %I', t);
    execute format('create policy teacher_all on %I for all to authenticated using (is_teacher()) with check (is_teacher())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to authenticated;

-- 학생: 우리 반 숙제(최근 90일)와 내 기록, 단원별 정답률
create or replace function student_hw(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint;
begin
  select class_id into cid from students where id = sid;
  return jsonb_build_object(
    'list', coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'what',h.what,'unit',h.unit,'items',h.items,'due',h.due,'given',h.given_on,
              'byme', coalesce(h.by_student = sid, false), 'status',k.status,'wrong',k.wrong,'self',coalesce(k.self,true),'wself',coalesce(k.wrong_self,true)) order by h.given_on desc, h.id desc)
            from homeworks h left join hw_checks k on k.homework_id = h.id and k.student_id = sid
            where h.class_id = cid and h.given_on > (now() at time zone 'Asia/Seoul')::date - 90), '[]'),
    'units', coalesce((select jsonb_agg(jsonb_build_object('unit',u.unit,'rate',u.rate,'n',u.n) order by u.rate)
            from (select h.unit, round(100.0 * sum(h.items - cardinality(k.wrong)) / sum(h.items)) as rate, count(*) as n
                  from hw_checks k join homeworks h on h.id = k.homework_id
                  where k.student_id = sid and k.wrong is not null and h.items is not null and h.unit is not null
                  group by h.unit) u), '[]'));
end $$;

-- 학생: 했다고 표시하기, 틀린 번호 적기. 선생님이 이미 검사한 상태는 학생이 바꾸지 못해요.
create or replace function student_hw_report(p_token uuid, p_hw bigint, p_status text, p_wrong int[]) returns void
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); n int; w int[];
begin
  select h.items into n from homeworks h join students s on s.class_id = h.class_id where h.id = p_hw and s.id = sid;
  if not found then raise exception 'not_found'; end if;
  if p_status is not null and p_status not in ('done','part','none') then raise exception 'bad_status'; end if;
  if p_wrong is not null then
    select coalesce(array_agg(distinct x order by x), '{}') into w from unnest(p_wrong) x where x >= 1 and (n is null or x <= n);
  end if;
  insert into hw_checks(homework_id, student_id, status, wrong, self) values (p_hw, sid, p_status, w, true)
  on conflict (homework_id, student_id) do update set
    status = case when hw_checks.self then coalesce(excluded.status, hw_checks.status) else hw_checks.status end,
    wrong  = case when p_wrong is null or not hw_checks.wrong_self then hw_checks.wrong else excluded.wrong end,
    at = now();
end $$;

-- 학생: 선생님이 아직 안 올린 숙제를 대신 적어 두기 (선생님 화면에 '학생이 적음'으로 보여요)
create or replace function student_hw_add(p_token uuid, p_what text) returns void
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint; today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select class_id into cid from students where id = sid;
  if length(trim(coalesce(p_what,''))) < 2 then raise exception 'too_short'; end if;
  if (select count(*) from homeworks where by_student = sid and given_on = today) >= 3 then raise exception 'too_many'; end if;
  insert into homeworks(class_id, what, by_student) values (cid, left(trim(p_what), 300), sid);
end $$;

grant execute on function student_hw(uuid), student_hw_report(uuid,bigint,text,int[]), student_hw_add(uuid,text) to anon, authenticated;
