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

create or replace function nightly_build(p_today date default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  today date := coalesce(p_today, (now() at time zone 'Asia/Seoul')::date);
  dw int := extract(isodow from coalesce(p_today, (now() at time zone 'Asia/Seoul')::date))::int;
  c record; ch record; hw record; w jsonb; had boolean; parts text[]; lines text[] := '{}';
  absent text[]; late text[]; undone text[]; q int; sunday boolean := (dw = 7); wk date := today - 6; att_n int; att_o int; hw_n int; hw_d int; hard text; wlines text[] := '{}';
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
    if sunday then   -- 일요일: 이번 주(최근 7일) 반별 출석률·숙제 해 온 비율·자주 틀리는 문항
      select count(*), count(*) filter (where a.status <> 'x') into att_n, att_o from attendance a join students s on s.id = a.student_id where s.class_id = c.id and s.active and a.day between wk and today;
      select count(*), count(*) filter (where k.status = 'done') into hw_n, hw_d from hw_checks k join homeworks h on h.id = k.homework_id join students s on s.id = k.student_id where s.class_id = c.id and s.active and h.given_on between wk and today;
      select string_agg(x.t, ', ' order by x.r desc, x.m desc) into hard from (
        select h.what || ' ' || g.n || '번(' || g.m || '/' || g.of || '명)' as t, g.m::numeric / g.of as r, g.m
          from (
            select k.homework_id as hid, u.wn::text as n, count(*) as m,
                   (select count(*) from hw_checks k2 join students s2 on s2.id = k2.student_id where k2.homework_id = k.homework_id and k2.wrong is not null and s2.class_id = c.id and s2.active) as of
              from hw_checks k join students s on s.id = k.student_id, unnest(k.wrong) as u(wn)
             where s.class_id = c.id and s.active and k.wrong is not null group by k.homework_id, u.wn
            union all
            select pg.homework_id, pg.num::text, count(*) filter (where not pg.ok), count(*)
              from photo_grades pg join students s on s.id = pg.student_id
             where s.class_id = c.id and s.active and pg.ok is not null group by pg.homework_id, pg.num
          ) g join homeworks h on h.id = g.hid
         where h.given_on between wk and today and g.of >= 2 and g.m > 0 and g.m::numeric / g.of >= 0.4
         order by r desc, g.m desc limit 3) x;
      if att_n > 0 or hw_n > 0 then
        wlines := wlines || (c.name || ': 출석 ' || case when att_n > 0 then round(100.0 * att_o / att_n) || '%' else '-' end
          || ', 숙제 ' || case when hw_n > 0 then round(100.0 * hw_d / hw_n) || '%' else '-' end
          || coalesce(', 다시 짚기 ' || hard, ''));
      end if;
    end if;
  end loop;
  if sunday and cardinality(wlines) > 0 then lines := lines || '— 이번 주 —' || wlines; end if;
  return jsonb_build_object('title', case when sunday then '내일 수업 전 할 일 · 주간 정리' else '내일 수업 전 할 일' end,
    'body', case when cardinality(lines) = 0 then '아직 기록 없음. 내일 수업 전에 할 일은 없어요.' else array_to_string(lines[1:14], E'\n') end,
    'lines', cardinality(lines),
    'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth))), '[]'::jsonb) from teacher_push_subs));
end $$;
drop function if exists nightly_build();
revoke all on function nightly_build(date) from public, anon, authenticated;

-- 매일 23:13(한국) = 14:13(UTC)
select cron.unschedule('nightly-teacher-push') where exists (select 1 from cron.job where jobname = 'nightly-teacher-push');
select cron.schedule('nightly-teacher-push', '13 14 * * *', $job$
  select net.http_post(url := 'https://s-science-student-home.vercel.app/api/nightly',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-nightly-token', (select token from nightly_cfg limit 1)),
    body := nightly_build(), timeout_milliseconds := 20000);
$job$);
