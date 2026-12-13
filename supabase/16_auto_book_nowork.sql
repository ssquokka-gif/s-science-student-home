-- 16 사진만 보고 문제집 찾기 + 풀이 과정 없이 (거의) 다 맞은 숙제 표시
--  * student_find_book: 사진에서 읽은 쪽 번호·단원 제목·문항 번호로 어느 문제집인지 찾아요. (정답은 안 나가요)
--  * photo_grades.work: 그 문항에 풀이 흔적(계산, 밑줄, 지운 보기, 메모)이 보였는지. null = 모름
--  * 숙제 점수(_hw_score)에 'nowork' 가 붙으면 선생님 화면에 표시되고, '오늘 리포트'를 보낼 때 학부모님께 확인 부탁 문구가 같이 가요.
--    선생님이 '빼기'를 누르면(hw_checks.work_ok) 안 가요.
-- 15_wrong_notice.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table photo_grades add column if not exists work boolean;
alter table hw_checks add column if not exists work_ok boolean not null default false;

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
                 where length(w) > 1 and w ~ '[가-힣]' and w !~ '^(대표|실전|기출|기본|심화|중단원|대단원|소단원|단원|문제|유형|마무리|서술형|확인|핵심|개념|평가|정리|탐구|연습|내신|수능|정답|해설)+$'), 0)) v   -- 단원 제목
            from q join g on true where cardinality(q.n) > 0 group by 1, 2),
    b as (select book_id, avg(v) + case when exists (select 1 from homeworks h where h.class_id = cid and h.book_id = s.book_id and h.given_on > current_date - 30)
                                          or exists (select 1 from photo_grades pg where pg.student_id = sid and pg.book_id = s.book_id) then 0.4 else 0 end v   -- 요즘 쓰는 문제집 먼저
            from s group by book_id)
    select jsonb_agg(jsonb_build_object('id', b.book_id, 'title', k.title, 'v', round(b.v, 2)) order by b.v desc)
      from (select * from b order by v desc limit 3) b join books k on k.id = b.book_id), '[]');
end $$;

-- 채점한 문항에 풀이 흔적이 보였는지 적어 둬요 (처음 채점한 것만)
create or replace function student_photo_work(p_token uuid, p_book bigint, p_items jsonb) returns void
language sql security definer set search_path = public as $$
  update photo_grades g set work = (x->>'work')::boolean
    from jsonb_array_elements(coalesce(p_items, '[]')) x
   where g.student_id = _sid(p_token) and g.book_id = p_book and g.work is null and g.at > now() - interval '10 minutes'
     and x->>'work' in ('true', 'false') and g.num = left(_qn(x->>'num'), 20)
     and coalesce(g.page, -1) = case when x->>'page' ~ '^\d{1,4}$' then (x->>'page')::int else -1 end;
$$;

-- nowork: 사진으로 채점한 문제가 5개 이상이고 90% 넘게 맞았는데, 풀이 흔적이 보인 문제가 열에 하나도 안 될 때
create or replace function _hw_score(p_hw bigint, p_sid bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when k.wrong is null then null else
    jsonb_build_object('n', n.n, 'w', n.w, 'wrong', to_jsonb(k.wrong),
      'rate', case when n.n > 0 then greatest(0, round(100.0 * (n.n - n.w) / n.n)) end,
      'nowork', not k.work_ok and g.c >= 5 and g.w <= g.c * 0.1 and g.seen >= g.c * 0.8 and g.worked <= g.seen * 0.1) end
  from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = p_sid
  cross join lateral (select count(*)::int c, (count(*) filter (where not g.ok))::int w, count(g.work) seen, count(*) filter (where g.work) worked from photo_grades g
                       where g.homework_id = h.id and g.student_id = p_sid and g.ok is not null) g
  cross join lateral (select case when g.c > 0 then g.c else coalesce(h.items, cardinality(h.answer_key)) end as n,
                             case when g.c > 0 then g.w else cardinality(k.wrong) end as w) n
  where h.id = p_hw;
$$;

create or replace function _report_line(p_sid bigint, p_day date) returns text
language plpgsql stable security definer set search_path = public as $$
declare cid bigint; hw bigint; sc jsonb; nx text; parts text[] := '{}';
begin
  select class_id into cid from students where id = p_sid;
  select h.id into hw from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = p_sid
   where h.class_id = cid and k.wrong is not null and h.given_on < p_day and coalesce(h.due, p_day) <= p_day
   order by h.due desc nulls last, h.given_on desc, h.id desc limit 1;
  sc := _hw_score(hw, p_sid);
  if (sc->>'nowork')::boolean then parts := parts || format('숙제를 풀이 과정 없이 %s%% 맞혔습니다. 확인 부탁드립니다.', sc->>'rate');
  elsif sc ? 'n' and (sc->>'n') is not null then parts := parts || format('숙제 %s문제 중 %s문제 맞음', sc->>'n', (sc->>'n')::int - (sc->>'w')::int); end if;
  select what into nx from homeworks where class_id = cid and by_student is null and given_on = p_day order by id desc limit 1;
  if nx is not null then parts := parts || ('다음 숙제 ' || left(nx, 40)); end if;
  return coalesce(nullif(array_to_string(parts, ' · '), ''), '오늘 배운 내용을 확인해 주세요.');
end $$;

revoke all on function _hw_score(bigint,bigint), _report_line(bigint,date) from public, anon, authenticated;
grant execute on function student_find_book(uuid,jsonb), student_photo_work(uuid,bigint,jsonb) to anon, authenticated;
