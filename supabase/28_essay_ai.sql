-- 28 서술형·사진 단답도 AI가 채점: 학생이 낸 사진에서 손글씨 답을 읽고 정답표의 모범답안과 비교해 O/X만 정해요 (/api/essay-grade).
--  * 두 AI가 따로 보고 둘 다 확신하며 같은 결과일 때만 O/X를 적어요. 아니면 지금처럼 선생님 확인(△)으로 남아요.
--  * 모범답안이 없는 문항(정답표에 '해설 참조')은 AI가 채점하지 않아요.
--  * AI가 읽은 학생 답은 mine 에, 채점 이유는 ai_note 에(선생님 화면에만) 적어요. 선생님이 O/X를 누르면 선생님 결과로 바뀌어요.
-- 27_admin_link.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table photo_grades add column if not exists ai_note text;   -- AI 채점 이유 (선생님만 봐요)

-- 서버(/api/essay-grade)가 채점할 문항: 방금 낸 숙제에서 선생님 확인을 기다리는 사진 답과 그 모범답안
create or replace function student_essay_wait(p_token uuid, p_hw bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'page', g.page, 'num', g.num, 'section', g.section, 'key', k.answer, 'essay', k.kind = 'essay') order by g.page, g.id), '[]')
    from photo_grades g cross join lateral (
      select a.answer, a.kind from answer_bank a where a.book_id = g.book_id and a.num = g.num and a.page_from is not null and g.page between a.page_from and coalesce(a.page_to, a.page_from + 3)
       order by coalesce(a.page_to is not null and g.page between a.page_from and a.page_to, false) desc, a.page_from desc, a.id limit 1) k
   where g.student_id = _sid(p_token) and g.homework_id = p_hw and g.judge = 'check' and g.at > now() - interval '30 minutes'
     and k.answer is not null and k.answer !~ '^\s*해설\s*참조\s*$';
$$;

-- AI 결과 적기: 선생님이 아직 안 본(check) 내 문항만. v: 'o' | 'x'
create or replace function student_essay_judge(p_token uuid, p_items jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); it jsonb; n int := 0;
begin
  for it in select x from jsonb_array_elements(coalesce(p_items, '[]')) x limit 80 loop
    if it->>'v' not in ('o', 'x') then continue; end if;
    update photo_grades set judge = 'essay_' || (it->>'v'), mine = coalesce(nullif(left(trim(it->>'read'), 200), ''), mine), ai_note = left(it->>'why', 200)
     where id = (it->>'id')::bigint and student_id = sid and judge = 'check' and at > now() - interval '30 minutes';
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;

grant execute on function student_essay_wait(uuid,bigint), student_essay_judge(uuid,jsonb) to anon, authenticated;
