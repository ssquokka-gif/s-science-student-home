-- 20 풀이 없음 표시 기준: 풀이 흔적이 보인 문제가 열에 하나 → 다섯에 하나까지
--  실제 숙제 사진으로 재 보니 체크만 한 학생도 13문제 중 2문제는 흔적이 있다고 읽혔어요 (푼 학생은 13문제 중 10문제 이상).
-- 16_auto_book_nowork.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

create or replace function _hw_score(p_hw bigint, p_sid bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when k.wrong is null then null else
    jsonb_build_object('n', n.n, 'w', n.w, 'wrong', to_jsonb(k.wrong),
      'rate', case when n.n > 0 then greatest(0, round(100.0 * (n.n - n.w) / n.n)) end,
      'nowork', not k.work_ok and g.c >= 5 and g.w <= g.c * 0.1 and g.seen >= g.c * 0.8 and g.worked <= g.seen * 0.2) end
  from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = p_sid
  cross join lateral (select count(*)::int c, (count(*) filter (where not g.ok))::int w, count(g.work) seen, count(*) filter (where g.work) worked from photo_grades g
                       where g.homework_id = h.id and g.student_id = p_sid and g.ok is not null) g
  cross join lateral (select case when g.c > 0 then g.c else coalesce(h.items, cardinality(h.answer_key)) end as n,
                             case when g.c > 0 then g.w else cardinality(k.wrong) end as w) n
  where h.id = p_hw;
$$;
