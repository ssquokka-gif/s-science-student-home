-- 30 모범답안이 아직 없는 서술형('해설 참조')도 AI가 사진 속 문제를 보고 'AI 생각'만 남겨요. 결과는 정하지 않고 선생님 확인(△)으로 둬요.
-- 29_essay_ai_log.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.
create or replace function student_essay_wait(p_token uuid, p_hw bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'page', g.page, 'num', g.num, 'section', g.section,
           'key', case when k.answer ~ '^\s*해설\s*참조\s*$' then null else k.answer end, 'essay', k.kind = 'essay') order by g.page, g.id), '[]')
    from photo_grades g cross join lateral (
      select a.answer, a.kind from answer_bank a where a.book_id = g.book_id and a.num = g.num and a.page_from is not null and g.page between a.page_from and coalesce(a.page_to, a.page_from + 3)
       order by coalesce(a.page_to is not null and g.page between a.page_from and a.page_to, false) desc, a.page_from desc, a.id limit 1) k
   where g.student_id = _sid(p_token) and g.homework_id = p_hw and g.judge = 'check' and g.at > now() - interval '30 minutes' and k.answer is not null;
$$;
