-- 학부모 화면과 알림
--  * 칠판 출석 번호: 선생님이 오늘 번호를 만들면, 학생은 그 번호를 쳐야 출석돼요. 번호를 안 만든 날은 예전처럼 누르기만 하면 돼요.
--  * 도착 알림: 학생이 출석하는 순간 학부모 휴대폰으로 "몇 시 몇 분 도착"이 가요.
--  * 오늘 리포트: 숙제 결과·다음 숙제·수업 요약은 선생님이 확인하고 '보내기'를 누를 때 한 번에 가요.
-- 06_judge.sql 다음에 SQL Editor 에서 한 번 Run 하면 돼요. 여러 번 실행해도 괜찮아요.

alter table students add column if not exists parent_key uuid not null default gen_random_uuid();
create unique index if not exists students_parent_key on students(parent_key);

create table if not exists class_codes (
  class_id bigint not null references classes(id) on delete cascade,
  day      date not null,
  code     text not null,
  primary key (class_id, day)
);

create table if not exists push_subs (
  id         bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

create table if not exists outbox (
  id         bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  title      text not null,
  body       text not null,
  url        text,
  made_at    timestamptz not null default now(),
  sent_at    timestamptz
);
create index if not exists outbox_wait on outbox(made_at) where sent_at is null;

create table if not exists daily_reports (
  class_id bigint not null references classes(id) on delete cascade,
  day      date not null,
  summary  text check (length(summary) <= 4000),     -- 오늘 배운 내용 (수업 녹음 요약이나 선생님이 쓴 글)
  sent_at  timestamptz,                               -- 학부모님께 보낸 때. 보내기 전에는 학부모 화면에 안 나와요
  primary key (class_id, day)
);

do $$
declare t text;
begin
  foreach t in array array['class_codes','push_subs','outbox','daily_reports'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists teacher_all on %I', t);
    execute format('create policy teacher_all on %I for all to authenticated using (is_teacher()) with check (is_teacher())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to authenticated;

create or replace function _kst_day() returns date language sql stable as $$ select (now() at time zone 'Asia/Seoul')::date $$;

-- ---------- 칠판 출석 번호 ----------
create or replace function teacher_new_code(p_class bigint) returns text
language plpgsql security definer set search_path = public as $$
declare c text := lpad((floor(random() * 10000))::int::text, 4, '0');
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  insert into class_codes(class_id, day, code) values (p_class, _kst_day(), c)
  on conflict (class_id, day) do update set code = excluded.code;
  return c;
end $$;

-- 학생: 오늘 번호를 쳐야 하는 날인지
create or replace function student_need_code(p_token uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from class_codes k join students s on s.class_id = k.class_id where s.id = _sid(p_token) and k.day = _kst_day());
$$;

-- 출석: 오늘 번호가 있으면 맞아야 하고, 수업 시작 10분 뒤부터는 지각
create or replace function student_check_in(p_token uuid, p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); lt time; st text; now_kst timestamp := now() at time zone 'Asia/Seoul'; want text;
begin
  select k.code into want from class_codes k join students s on s.class_id = k.class_id where s.id = sid and k.day = now_kst::date;
  if want is not null and want is distinct from regexp_replace(coalesce(p_code, ''), '\D', '', 'g') then raise exception 'bad_code'; end if;
  lt := _lesson_start(sid, now_kst::date);
  st := case when lt is not null and now_kst::time > lt + interval '10 minutes' then 'l' else 'o' end;
  insert into attendance(student_id, day, status) values (sid, now_kst::date, st)
    on conflict (student_id, day) do nothing;
  return st;
end $$;
create or replace function student_check_in(p_token uuid) returns text
language sql security definer set search_path = public as $$ select student_check_in(p_token, null) $$;

-- ---------- 도착 알림 ----------
create or replace function _arrive_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare nm text; k uuid; t timestamp := new.at at time zone 'Asia/Seoul';
begin
  if new.status not in ('o','l') or new.day <> _kst_day() then return new; end if;
  select name, parent_key into nm, k from students where id = new.student_id;
  insert into outbox(student_id, title, body, url)
  values (new.student_id, nm || ' 학생이 학원에 도착했어요',
          format('%s %s시 %s분에 들어왔어요.', case when extract(hour from t) < 12 then '오전' else '오후' end,
                 case when extract(hour from t)::int % 12 = 0 then 12 else extract(hour from t)::int % 12 end, extract(minute from t)::int),
          '/parent?k=' || k);
  return new;
end $$;
drop trigger if exists arrive_notify on attendance;
create trigger arrive_notify after insert on attendance for each row execute function _arrive_notify();

-- ---------- 숙제 점수 (문항 수와 틀린 수) ----------
create or replace function _hw_score(p_hw bigint, p_sid bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when k.wrong is null then null else
    jsonb_build_object('n', n.n, 'w', cardinality(k.wrong), 'wrong', to_jsonb(k.wrong),
      'rate', case when n.n > 0 then greatest(0, round(100.0 * (n.n - cardinality(k.wrong)) / n.n)) end) end
  from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = p_sid
  cross join lateral (select coalesce(h.items, cardinality(h.answer_key),
      nullif((select count(*) from photo_grades g where g.homework_id = h.id and g.student_id = p_sid), 0))::int as n) n
  where h.id = p_hw;
$$;

-- 그 학생의 그날 리포트 한 줄 (알림 본문)
create or replace function _report_line(p_sid bigint, p_day date) returns text
language plpgsql stable security definer set search_path = public as $$
declare cid bigint; hw bigint; sc jsonb; nx text; parts text[] := '{}';
begin
  select class_id into cid from students where id = p_sid;
  select h.id into hw from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = p_sid
   where h.class_id = cid and k.wrong is not null and h.given_on < p_day and coalesce(h.due, p_day) <= p_day
   order by h.due desc nulls last, h.given_on desc, h.id desc limit 1;
  sc := _hw_score(hw, p_sid);
  if sc ? 'n' and (sc->>'n') is not null then parts := parts || format('숙제 %s문제 중 %s문제 맞음', sc->>'n', (sc->>'n')::int - (sc->>'w')::int); end if;
  select what into nx from homeworks where class_id = cid and by_student is null and given_on = p_day order by id desc limit 1;
  if nx is not null then parts := parts || ('다음 숙제 ' || left(nx, 40)); end if;
  return coalesce(nullif(array_to_string(parts, ' · '), ''), '오늘 배운 내용을 확인해 주세요.');
end $$;

-- ---------- 오늘 리포트: 선생님이 확인하고 보내기 ----------
create or replace function teacher_save_summary(p_class bigint, p_day date, p_summary text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  insert into daily_reports(class_id, day, summary) values (p_class, p_day, nullif(left(trim(coalesce(p_summary, '')), 4000), ''))
  on conflict (class_id, day) do update set summary = excluded.summary;
  -- 리포트를 이미 보낸 날이면 '오늘 배운 내용'이 덧붙었다고 알려요
  if exists (select 1 from daily_reports where class_id = p_class and day = p_day and sent_at is not null and summary is not null) then
    insert into outbox(student_id, title, body, url)
    select s.id, format('%s 학생 %s월 %s일 수업 내용', s.name, extract(month from p_day)::int, extract(day from p_day)::int),
           '오늘 배운 내용이 리포트에 올라왔어요.', '/parent?k=' || s.parent_key
      from students s where s.class_id = p_class and s.active;
  end if;
end $$;

create or replace function teacher_send_report(p_class bigint, p_day date, p_summary text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  insert into daily_reports(class_id, day, summary, sent_at) values (p_class, p_day, nullif(left(trim(coalesce(p_summary, '')), 4000), ''), now())
  on conflict (class_id, day) do update set summary = excluded.summary, sent_at = now();
  insert into outbox(student_id, title, body, url)
  select s.id, format('%s 학생 %s월 %s일 수업 리포트', s.name, extract(month from p_day)::int, extract(day from p_day)::int),
         _report_line(s.id, p_day), '/parent?k=' || s.parent_key
    from students s where s.class_id = p_class and s.active;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- 휴대폰 알림 ----------
create or replace function parent_subscribe(p_key uuid, p_sub jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare sid bigint;
begin
  select id into sid from students where parent_key = p_key and active;
  if sid is null then raise exception 'no_student'; end if;
  if coalesce(p_sub->>'endpoint', '') !~ '^https://' then raise exception 'bad_sub'; end if;
  if (select count(*) from push_subs where student_id = sid) >= 6 then
    delete from push_subs where id = (select id from push_subs where student_id = sid order by created_at limit 1);
  end if;
  insert into push_subs(student_id, endpoint, p256dh, auth)
  values (sid, left(p_sub->>'endpoint', 1000), left(p_sub->'keys'->>'p256dh', 200), left(p_sub->'keys'->>'auth', 100))
  on conflict (endpoint) do update set student_id = excluded.student_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

-- 보낼 알림 꺼내기 (서버 함수 /api/push 가 불러요). 학생은 자기 것만, 선생님은 전부.
create or replace function _push_take(p_sid bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  with t as (
    update outbox o set sent_at = now()
     where o.sent_at is null and o.made_at > now() - interval '2 days' and (p_sid is null or o.student_id = p_sid)
    returning o.*)
  select coalesce(jsonb_agg(jsonb_build_object('title', t.title, 'body', t.body, 'url', t.url,
           'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', p.endpoint, 'keys', jsonb_build_object('p256dh', p.p256dh, 'auth', p.auth))), '[]')
                    from push_subs p where p.student_id = t.student_id))), '[]')
    into out from t;
  return out;
end $$;
create or replace function push_take(p_token uuid) returns jsonb
language sql security definer set search_path = public as $$ select _push_take(_sid(p_token)) $$;
create or replace function push_take_teacher() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  return _push_take(null);
end $$;
-- 휴대폰에서 알림을 끈 주소는 지워요 (보내 보면 알 수 있어요)
create or replace function push_dead(p_endpoints text[]) returns void
language sql security definer set search_path = public as $$ delete from push_subs where endpoint = any(p_endpoints) $$;

-- ---------- 학부모 화면 ----------
create or replace function parent_report(p_key uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint; cid bigint; today date := _kst_day(); rep daily_reports; hw homeworks; nx homeworks; sc jsonb; prev jsonb; avg_rate int; out jsonb;
begin
  select id, class_id into sid, cid from students where parent_key = p_key and active;
  if sid is null then raise exception 'no_student'; end if;
  select * into rep from daily_reports where class_id = cid and sent_at is not null and day > today - 21 order by day desc limit 1;
  if rep.day is not null then
    select h.* into hw from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = sid
     where h.class_id = cid and k.wrong is not null and h.given_on < rep.day and coalesce(h.due, rep.day) <= rep.day
     order by h.due desc nulls last, h.given_on desc, h.id desc limit 1;
    if hw.id is not null then
      sc := _hw_score(hw.id, sid);
      select round(avg((_hw_score(hw.id, k.student_id)->>'rate')::numeric)) into avg_rate from hw_checks k where k.homework_id = hw.id and k.wrong is not null;
      select _hw_score(h.id, sid) into prev from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = sid
       where h.class_id = cid and k.wrong is not null and (h.given_on, h.id) < (hw.given_on, hw.id) order by h.given_on desc, h.id desc limit 1;
    end if;
    select * into nx from homeworks where class_id = cid and by_student is null and given_on = rep.day order by id desc limit 1;
  end if;
  out := jsonb_build_object(
    'me', (select jsonb_build_object('name', s.name, 'class', c.name) from students s join classes c on c.id = s.class_id where s.id = sid),
    'today', today,
    'arrive', (select jsonb_build_object('status', a.status, 'at', to_char(a.at at time zone 'Asia/Seoul', 'HH24:MI')) from attendance a where a.student_id = sid and a.day = today),
    'start', to_char(_lesson_start(sid, today), 'HH24:MI'),
    'report', case when rep.day is null then null else jsonb_build_object(
      'day', rep.day, 'summary', rep.summary,
      'arrive', (select jsonb_build_object('status', a.status, 'at', to_char(a.at at time zone 'Asia/Seoul', 'HH24:MI')) from attendance a where a.student_id = sid and a.day = rep.day),
      'hw', case when hw.id is null then null else jsonb_build_object('what', hw.what, 'unit', hw.unit, 'score', sc, 'avg', avg_rate, 'prev', prev->'rate',
              'status', (select status from hw_checks where homework_id = hw.id and student_id = sid),
              'detail', (select coalesce(jsonb_agg(jsonb_build_object('num', g.num, 'section', g.section) order by length(g.num), g.num), '[]')
                         from photo_grades g where g.homework_id = hw.id and g.student_id = sid and g.ok = false)) end,
      'next', case when nx.id is null then null else jsonb_build_object('what', nx.what, 'due', nx.due, 'unit', nx.unit) end) end,
    'trend', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'rate', r) order by d), '[]') from (
              select coalesce(h.due, h.given_on) d, (_hw_score(h.id, sid)->>'rate')::int r
                from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = sid
               where h.class_id = cid and k.wrong is not null order by h.given_on desc, h.id desc limit 8) x where r is not null),
    'units', (select coalesce(jsonb_agg(jsonb_build_object('unit', u, 'rate', r, 'n', n) order by r desc), '[]') from (
              select u, round(100.0 * sum(ok) / sum(n))::int r, sum(n)::int n from (
                select g.section u, count(*) filter (where g.ok) ok, count(*) n from photo_grades g
                 where g.student_id = sid and g.ok is not null and g.section is not null and g.at > now() - interval '60 days' group by g.section
                union all
                select h.unit, sum(greatest(h.items - cardinality(k.wrong), 0)), sum(h.items) from hw_checks k join homeworks h on h.id = k.homework_id
                 where k.student_id = sid and k.wrong is not null and h.items is not null and h.unit is not null and h.given_on > today - 60
                   and not exists (select 1 from photo_grades g where g.homework_id = h.id and g.student_id = sid) group by h.unit) z
              group by u having sum(n) >= 3) y),
    'att', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'status', status, 'at', at) order by day), '[]') from (
              select a.day, a.status, to_char(a.at at time zone 'Asia/Seoul', 'HH24:MI') at from attendance a where a.student_id = sid order by a.day desc limit 8) x),
    'month', jsonb_build_object(
      'att', (select count(*) filter (where status <> 'x') from attendance where student_id = sid and day > today - 30),
      'lessons', (select count(*) from attendance where student_id = sid and day > today - 30),
      'hwdone', (select count(*) from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = sid where h.class_id = cid and h.by_student is null and h.given_on > today - 30 and k.status in ('done','part')),
      'hwall', (select count(*) from homeworks h where h.class_id = cid and h.by_student is null and h.given_on > today - 30 and coalesce(h.due, h.given_on) <= today)),
    'videos', (select coalesce(jsonb_agg(jsonb_build_object('title', v.title, 'youtube', v.youtube, 'unit', v.unit) order by v.created_at desc), '[]')
               from videos v where v.class_id = cid and v.kind = 'lesson' and v.created_at > now() - interval '120 days'));
  return out;
end $$;

revoke all on function _arrive_notify(), _hw_score(bigint,bigint), _report_line(bigint,date), _push_take(bigint) from public, anon, authenticated;
grant execute on function student_need_code(uuid), student_check_in(uuid,text), student_check_in(uuid),
  parent_subscribe(uuid,jsonb), parent_report(uuid), push_take(uuid), push_dead(text[]) to anon, authenticated;
grant execute on function teacher_new_code(bigint), teacher_save_summary(bigint,date,text), teacher_send_report(bigint,date,text), push_take_teacher() to authenticated;
