-- 19 문제집 찾기: 단원이 같은 책끼리(진도교재·시험대비교재 등) 코너 이름으로 가려요
--  정답표 제목에 있는 코너 이름(대표 문제, 실전 기출 …)이 사진에서 안 보이면 점수를 조금 깎아요.
-- 16_auto_book_nowork.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

-- p_pages: [{page, section, nums}] 사진에 보인 쪽들. 점수가 높은 문제집 3권까지
create or replace function student_find_book(p_token uuid, p_pages jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint;
begin
  select class_id into cid from students where id = sid;
  return coalesce((with q as (
      select ord, case when x->>'page' ~ '^\d{1,4}$' then (x->>'page')::int end p, _sq(x->>'section') s,
             array(select distinct _qn(n) from jsonb_array_elements_text(case when jsonb_typeof(x->'nums') = 'array' then x->'nums' else '[]' end) n where _qn(n) is not null limit 40) n
        from jsonb_array_elements(p_pages) with ordinality t(x, ord) where ord <= 8),
    g as (select book_id, page_from a, coalesce(page_to, page_from) b, section, array_agg(distinct num) n from answer_bank group by 1, 2, 3, 4),
    s as (select q.ord, g.book_id, max(
             coalesce((select count(*) from unnest(q.n) n where n = any(g.n))::numeric / nullif(cardinality(q.n), 0), 0)      -- 번호가 얼마나 들어맞나 (0~1)
             + case when q.p between g.a and g.b then 1 else 0 end                                                               -- 인쇄된 쪽 번호
             + 1.5 * coalesce((select avg((strpos(q.s, lower(w)) > 0)::int) from regexp_split_to_table(coalesce(g.section, ''), '[^0-9a-zA-Z가-힣]+') w
                 where length(w) > 1 and w ~ '[가-힣]' and w !~ '^(대표|실전|기출|기본|심화|중단원|대단원|소단원|단원|문제|유형|마무리|서술형|확인|핵심|개념|평가|정리|탐구|연습|내신|수능|정답|해설)+$'), 0)   -- 단원 제목
             - 0.5 * coalesce((select avg((strpos(q.s, lower(w)) = 0)::int) from regexp_split_to_table(coalesce(g.section, ''), '[^0-9a-zA-Z가-힣]+') w
                 where length(w) > 1 and w ~ '^(대표|실전|기출|기본|심화|중단원|대단원|소단원|단원|문제|유형|마무리|서술형|확인|핵심|개념|평가|정리|탐구|연습|내신|수능|정답|해설)+$'), 0)) v   -- 사진에 없는 코너 이름
            from q join g on true where cardinality(q.n) > 0 group by 1, 2),
    b as (select book_id, avg(v) + case when exists (select 1 from homeworks h where h.class_id = cid and h.book_id = s.book_id and h.given_on > current_date - 30)
                                          or exists (select 1 from photo_grades pg where pg.student_id = sid and pg.book_id = s.book_id) then 0.4 else 0 end v   -- 요즘 쓰는 문제집 먼저
            from s group by book_id)
    select jsonb_agg(jsonb_build_object('id', b.book_id, 'title', k.title, 'v', round(b.v, 2)) order by b.v desc)
      from (select * from b order by v desc limit 3) b join books k on k.id = b.book_id), '[]');
end $$;
