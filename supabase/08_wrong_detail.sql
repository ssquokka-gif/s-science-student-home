-- 08 학부모 리포트: 틀린 문제를 '교재 몇 쪽 몇 번'으로 보여 주기, 영상 칸 빼기
-- 07_parents.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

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
              'book', (select b.title from books b where b.id = hw.book_id),
              'detail', (select coalesce(jsonb_agg(jsonb_build_object('num', g.num, 'section', g.section, 'page', g.page, 'book', b.title)
                                  order by b.title, g.page nulls last, length(g.num), g.num), '[]')
                         from photo_grades g left join books b on b.id = g.book_id
                        where g.homework_id = hw.id and g.student_id = sid and g.ok = false)) end,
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
      'hwall', (select count(*) from homeworks h where h.class_id = cid and h.by_student is null and h.given_on > today - 30 and coalesce(h.due, h.given_on) <= today)));
  return out;
end $$;

grant execute on function parent_report(uuid) to anon, authenticated;
