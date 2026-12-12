-- 12 쪽 번호가 안 찍힌 사진: 단원·코너 제목으로 본문 쪽 찾기
-- 11_fix_once.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.
-- 정답표 제목의 낱말(소화, 중단원, 기출 …)이 사진에서 읽은 제목에 다 있고, 그런 쪽이 딱 하나일 때만 돌려줘요.
-- 어느 단원에나 있는 코너 이름(중단원 기출 문제 등)만으로는 찾지 않아요.
create or replace function student_find_pages(p_token uuid, p_book bigint, p_section text, p_nums text[]) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform _sid(p_token);
  return coalesce((select jsonb_object_agg(q.x, q.pg) from (
    select n.x, min(a.page_from) pg
      from unnest(p_nums[1:80]) n(x) join answer_bank a on a.book_id = p_book and a.num = _qn(n.x) and a.page_from is not null
     where (select bool_and(strpos(_sq(p_section), lower(w)) > 0) and bool_or(w !~ '^(대표|실전|기출|기본|심화|중단원|대단원|소단원|단원|문제|유형|마무리|서술형|확인|핵심|개념|평가|정리|탐구|연습|내신|수능|정답|해설)+$')
              from regexp_split_to_table(coalesce(a.section, ''), '[^0-9a-zA-Z가-힣]+') w where w ~ '[가-힣]')
     group by n.x having count(distinct a.page_from) = 1) q), '{}');
end $$;
grant execute on function student_find_pages(uuid,bigint,text,text[]) to anon, authenticated;
