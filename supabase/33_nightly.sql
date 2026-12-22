-- 밤마다 '내일 수업 전 할 일'을 Supabase 안에서 만들어 사이트 서버(/api/nightly)로 넘기고, 서버가 선생님 폰으로 알림을 보내요.
-- 비밀 키를 사람이 옮기지 않아요: 확인용 번호를 이 SQL이 스스로 만들어 표에 두고, 서버는 그 번호가 맞는지 물어봐요.
-- (supabase/32_teacher_push.sql 을 먼저 실행해야 해요. 한 번만 실행.)
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists nightly_cfg (token text primary key);
alter table nightly_cfg enable row level security;   -- 정책 없음: 아래 함수만 읽어요
insert into nightly_cfg(token) select gen_random_uuid()::text || gen_random_uuid()::text where not exists (select 1 from nightly_cfg);

create or replace function nightly_check(p_token text) returns boolean
language sql security definer set search_path = public as $$
  select exists (select 1 from nightly_cfg where token = p_token and length(p_token) > 30)
$$;
revoke all on function nightly_check(text) from public;
grant execute on function nightly_check(text) to anon, authenticated;

create or replace function _nm(a text[]) returns text language sql immutable as $$
  select array_to_string(a[1:4], '·') || case when cardinality(a) > 4 then ' 외 ' || (cardinality(a) - 4) || '명' else '' end
$$;

create or replace function nightly_build() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  dw int := extract(isodow from (now() at time zone 'Asia/Seoul')::date)::int;
  c record; ch record; hw record; w jsonb; had boolean; parts text[]; lines text[] := '{}';
  absent text[]; late text[]; undone text[]; q int;
begin
  for c in select * from classes where coalesce(active, true) order by sort loop
    if not exists (select 1 from students where class_id = c.id and active) then continue; end if;
    parts := '{}';
    select * into ch from day_changes where class_id = c.id and day = today limit 1;
    if found then had := ch.start is not null;
    else
      w := case when c.next_from is not null and today >= c.next_from then c.next_schedule else c.schedule end;
      had := coalesce(w ->> dw::text, '') <> '';
    end if;
    if had then
      absent := array(select s.name from students s where s.class_id = c.id and s.active
        and coalesce((select a.status from attendance a where a.student_id = s.id and a.day = today limit 1), 'x') = 'x' order by s.name);
      if cardinality(absent) > 0 then parts := parts || ('결석 ' || _nm(absent)); end if;
    end if;
    late := array(select s.name from students s where s.class_id = c.id and s.active
      and exists (select 1 from attendance a where a.student_id = s.id and a.day = today and a.status = 'l') order by s.name);
    if cardinality(late) > 0 then parts := parts || ('지각 ' || _nm(late)); end if;
    select * into hw from homeworks where class_id = c.id and given_on >= today - 14 and due >= today - 1 order by given_on desc, id desc limit 1;
    if found then
      undone := array(select s.name from students s where s.class_id = c.id and s.active
        and coalesce((select k.status from hw_checks k where k.homework_id = hw.id and k.student_id = s.id limit 1), 'none') = 'none' order by s.name);
      if cardinality(undone) > 0 then parts := parts || ('숙제 안 함 ' || _nm(undone)); end if;
    end if;
    select count(*) into q from questions where class_id = c.id and answer is null;
    if q > 0 then parts := parts || (q || '개 질문 답 필요'); end if;
    if had and not exists (select 1 from daily_reports r where r.class_id = c.id and r.day = today and r.sent_at is not null) then
      parts := parts || '오늘 리포트 안 보냄';
    end if;
    if cardinality(parts) > 0 then lines := lines || (c.name || ': ' || array_to_string(parts, ', ')); end if;
  end loop;
  return jsonb_build_object('title', '내일 수업 전 할 일',
    'body', case when cardinality(lines) = 0 then '아직 기록 없음. 내일 수업 전에 할 일은 없어요.' else array_to_string(lines[1:8], E'\n') end,
    'lines', cardinality(lines),
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth))), '[]'::jsonb) from teacher_push_subs));
end $$;
revoke all on function nightly_build() from public, anon, authenticated;

-- 매일 23:13(한국) = 14:13(UTC)
select cron.unschedule('nightly-teacher-push') where exists (select 1 from cron.job where jobname = 'nightly-teacher-push');
select cron.schedule('nightly-teacher-push', '13 14 * * *', $job$
  select net.http_post(url := 'https://s-science-student-home.vercel.app/api/nightly',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-nightly-token', (select token from nightly_cfg limit 1)),
    body := nightly_build(), timeout_milliseconds := 20000);
$job$);
