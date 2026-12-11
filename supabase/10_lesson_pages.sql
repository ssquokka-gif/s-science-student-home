-- 10 '오늘 배운 내용' 위에 나간 진도(교재·쪽) 넣기
-- 09_parent_more.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table daily_reports add column if not exists pages text check (length(pages) <= 200);   -- 예: 오투 통합과학 42~47쪽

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
    'pages', (select r.pages from daily_reports r where r.class_id = cid and r.sent_at is not null and r.day > today - 21 order by r.day desc limit 1),
    'exams', (select coalesce(jsonb_agg(jsonb_build_object('name', e.name, 'day', e.day, 'range', e.range) order by e.day), '[]')
                from (select * from exams where class_id = cid and day >= today order by day limit 3) e));
end $$;

grant execute on function parent_extra(uuid) to anon, authenticated;
