-- 요일별 수업 시간 (반 기본 + 학생별 따로)
-- schedule 예: {"1":"18:00","4":"19:30"}  1=월 ... 7=일
alter table classes  add column if not exists schedule jsonb not null default '{}';
alter table students add column if not exists schedule jsonb;   -- 비어 있으면 반 시간을 따름
-- 방학·학기 바뀔 때: 다음 시간표를 미리 넣고 시작 날짜를 정해 두면 그날부터 자동으로 바뀜
alter table classes  add column if not exists next_schedule jsonb;
alter table classes  add column if not exists next_from date;

-- 그날만 다른 시간 (보강, 시간 변경, 휴강). start 가 비어 있으면 그날 휴강
create table if not exists day_changes (
  class_id bigint not null references classes(id) on delete cascade,
  day      date not null,
  start    time,
  primary key (class_id, day)
);
alter table day_changes enable row level security;
drop policy if exists teacher_all on day_changes;
create policy teacher_all on day_changes for all to authenticated using (is_teacher()) with check (is_teacher());
grant select, insert, update, delete on day_changes to authenticated;

-- 그 학생의 그날 수업 시작 시간 (수업 없는 날이면 null)
create or replace function _lesson_start(p_sid bigint, p_day date) returns time
language sql stable security definer set search_path = public as $$
  select case when d.class_id is not null then d.start
              else (coalesce(s.schedule,
                     case when c.next_from is not null and p_day >= c.next_from then c.next_schedule else c.schedule end)
                    ->> extract(isodow from p_day)::int::text)::time end
  from students s join classes c on c.id = s.class_id
  left join day_changes d on d.class_id = c.id and d.day = p_day
  where s.id = p_sid;
$$;
revoke all on function _lesson_start(bigint, date) from public, anon, authenticated;

-- 출석: 그날 수업 시작 10분 뒤부터 지각. 수업 없는 날(보강 등)은 출석으로.
create or replace function student_check_in(p_token uuid) returns text
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); lt time; st text; now_kst timestamp := now() at time zone 'Asia/Seoul';
begin
  lt := _lesson_start(sid, now_kst::date);
  st := case when lt is not null and now_kst::time > lt + interval '10 minutes' then 'l' else 'o' end;
  insert into attendance(student_id, day, status) values (sid, now_kst::date, st)
    on conflict (student_id, day) do nothing;
  return st;
end $$;

-- 결석 처리: 오늘 수업이 있는 학생만
create or replace function teacher_close_attendance(p_class text) returns int
language plpgsql security definer set search_path = public as $$
declare n int; d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  insert into attendance(student_id, day, status)
  select s.id, d, 'x' from students s join classes c on c.id = s.class_id
  where c.name = p_class and s.active and _lesson_start(s.id, d) is not null
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- 학생 화면에 '오늘 수업 시간'
create or replace function student_today(p_token uuid) returns text
language sql stable security definer set search_path = public as $$
  select to_char(_lesson_start(_sid(p_token), (now() at time zone 'Asia/Seoul')::date), 'HH24:MI');
$$;
grant execute on function student_today(uuid) to anon, authenticated;

-- 다음 시간표 시작일이 지나면 정식 시간표로 옮기기 (선생님 화면 열 때 호출)
create or replace function teacher_roll_schedule() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  update classes set schedule = next_schedule, next_schedule = null, next_from = null
   where next_from is not null and next_from <= (now() at time zone 'Asia/Seoul')::date;
end $$;
grant execute on function teacher_roll_schedule() to authenticated;
