-- 13 쪽마다 문항 번호 목록 + 사진 채점 숙제의 정답률 바로잡기
-- 12_find_page.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

-- 학생 사진의 쪽을 맞추는 데 쓰는 목록: 쪽, 제목, 번호만 (정답은 안 나가요). 숙제 글에 '71~75쪽'이 있으면 그 쪽만
create or replace function student_page_map(p_token uuid, p_book bigint, p_hw bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cid bigint; a int; b int;
begin
  select class_id into cid from students where id = _sid(p_token);
  select min(m[1]::int), max(m[1]::int) into a, b from homeworks h,
    regexp_matches(h.what, '(\d{1,4})(?=\s*(?:쪽|p)|\s*(?:쪽|p)?\s*(?:[~∼～-]|부터|에서)\s*\d{1,4}\s*(?:쪽|p))', 'g') m where h.id = p_hw and h.class_id = cid;
  return coalesce((select jsonb_agg(jsonb_build_object('p', q.p, 's', q.s, 'n', q.n) order by q.p) from (
    select case when page_to > page_from then page_from || '~' || page_to else page_from::text end p, left(section, 60) s, jsonb_agg(num order by id) n
      from answer_bank where book_id = p_book and page_from is not null and (a is null or coalesce(page_to, page_from) >= a and page_from <= b)
     group by page_from, page_to, left(section, 60) order by page_from limit 250) q), '[]');
end $$;
grant execute on function student_page_map(uuid,bigint,bigint) to anon, authenticated;

-- 사진으로 채점한 숙제는 사진 기록으로 세요. (쪽마다 번호가 다시 시작해도 따로 세고, 못 읽은 '?' 문항은 빼요)
create or replace function _hw_score(p_hw bigint, p_sid bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when k.wrong is null then null else
    jsonb_build_object('n', n.n, 'w', n.w, 'wrong', to_jsonb(k.wrong),
      'rate', case when n.n > 0 then greatest(0, round(100.0 * (n.n - n.w) / n.n)) end) end
  from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = p_sid
  cross join lateral (select count(*)::int c, (count(*) filter (where not g.ok))::int w from photo_grades g
                       where g.homework_id = h.id and g.student_id = p_sid and g.ok is not null) g
  cross join lateral (select case when g.c > 0 then g.c else coalesce(h.items, cardinality(h.answer_key)) end as n,
                             case when g.c > 0 then g.w else cardinality(k.wrong) end as w) n
  where h.id = p_hw;
$$;
revoke all on function _hw_score(bigint,bigint) from public, anon, authenticated;

-- 사진 채점: 단원 이름은 정답표 것으로 남기고(통계가 안 갈라지게), 답을 못 읽었던 문항은 다시 찍으면 새로 채점해요
create or replace function student_photo_grade(p_token uuid, p_book bigint, p_hw bigint, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint; it jsonb; pg int; n text; sec text; mine text; ai text; k text; kk text; src text; ok boolean; jd text; gid bigint; bsec text;
  prev photo_grades; out jsonb := '[]'; need jsonb := '[]'; judge jsonb := '[]'; w int[] := '{}'; graded int := 0;
begin
  select class_id into cid from students where id = sid;
  if not exists (select 1 from books where id = p_book) then raise exception 'no_book'; end if;
  if p_hw is not null and not exists (select 1 from homeworks where id = p_hw and class_id = cid) then raise exception 'not_found'; end if;
  for it in select x from jsonb_array_elements(coalesce(p_items, '[]')) x limit 80 loop
    n := left(_qn(it->>'num'), 20); if n is null then continue; end if;
    pg := case when (it->>'page') ~ '^\d{1,4}$' then (it->>'page')::int end;
    sec := nullif(left(trim(it->>'section'), 100), '');
    mine := nullif(left(trim(it->>'mine'), 300), ''); ai := nullif(left(trim(it->>'ai'), 300), '');
    -- 이미 채점한 문제면 처음 결과 그대로
    select * into prev from photo_grades g where g.student_id = sid and g.book_id = p_book and g.num = n
      and coalesce(g.page, -1) = coalesce(pg, -1) and (pg is not null or coalesce(g.section, '') = coalesce(sec, ''));
    if found and prev.mine is null and mine is not null and prev.judge is distinct from 'teacher' then   -- 답을 못 읽었던 문항은 새로 채점
      delete from photo_grades where id = prev.id;
    elsif found then
      out := out || jsonb_build_object('page', pg, 'num', it->>'num', 'mine', prev.mine, 'ok', prev.ok, 'src', prev.src, 'judge', prev.judge, 'again', true);
      if prev.ok = false and n ~ '^\d{1,3}$' then w := w || n::int; end if; graded := graded + 1;
      continue;
    end if;
    -- 정답표에서 찾기: 본문 쪽 범위 안 → 시작 쪽만 적힌 정답은 3쪽까지 → 쪽 표시 없는 정답은 단원 이름으로
    select a.answer, a.kind, a.section into k, kk, bsec from answer_bank a
     where a.book_id = p_book and a.num = n and (
           (pg is not null and a.page_from is not null and pg between a.page_from and coalesce(a.page_to, a.page_from + 3))
        or (a.page_from is null and sec is not null and a.section is not null and length(_sq(a.section)) > 1
            and (strpos(_sq(sec), _sq(a.section)) > 0 or strpos(_sq(a.section), _sq(sec)) > 0)))
     order by coalesce(a.page_to is not null and pg between a.page_from and a.page_to, false) desc, a.page_from desc nulls last, a.id
     limit 1;
    if k is not null then src := 'bank';
    elsif ai is not null then src := 'ai'; k := ai;
    else need := need || jsonb_build_object('page', pg, 'section', sec, 'num', it->>'num', 'mine', mine); continue;
    end if;
    -- 번호·ㄱㄴㄷ 고르기는 글자 그대로 비교. 단답·서술형이 글자가 다르면 AI가 뜻을 비교하게 남겨 둬요(judge='wait').
    jd := null;
    if _na(mine) is null then ok := null;
    elsif _na(mine) = _na(k) then ok := true;
    elsif _na(k) ~ '^[1-9ㄱ-ㅎ]+$' or _na(mine) ~ '^[1-9]+$' and _na(k) ~ '^[1-9]+$' then ok := false;
    else ok := null; jd := case when coalesce(kk = 'essay', length(k) > 20) then 'wait_e' else 'wait' end;
    end if;
    insert into photo_grades(student_id, book_id, homework_id, page, section, num, mine, ok, src, judge)
      values (sid, p_book, p_hw, pg, case when pg is not null then coalesce(left(bsec, 100), sec) else sec end, n, mine, ok, src, jd) on conflict do nothing returning id into gid;
    if jd like 'wait%' and gid is not null then
      -- 이 문항은 이미 기록(잠김)된 뒤라서, 정답을 돌려줘도 답을 바꿀 수 없어요
      judge := judge || jsonb_build_object('id', gid, 'num', it->>'num', 'mine', mine, 'key', k,
        'essay', jd = 'wait_e'); graded := graded + 1; continue;
    end if;
    out := out || jsonb_build_object('page', pg, 'num', it->>'num', 'mine', mine, 'ok', ok, 'src', src, 'judge', jd);
    if ok = false and n ~ '^\d{1,3}$' then w := w || n::int; end if; graded := graded + 1;
  end loop;
  -- 숙제에서 찍었으면 숙제장에 '다 함'과 틀린 번호를 남겨요
  if p_hw is not null and graded > 0 then
    insert into hw_checks(homework_id, student_id, status, wrong, wrong_self, self) values (p_hw, sid, 'done', (select coalesce(array_agg(distinct x order by x), '{}') from unnest(w) x), false, true)
    on conflict (homework_id, student_id) do update set
      wrong = (select coalesce(array_agg(distinct x order by x), '{}') from unnest(case when hw_checks.wrong_self then '{}'::int[] else coalesce(hw_checks.wrong, '{}') end || w) x),
      wrong_self = false, status = case when hw_checks.self then 'done' else hw_checks.status end, at = now();
  end if;
  return jsonb_build_object('results', out, 'need', need, 'judge', judge);
end $$;

-- 학생 '단원별 숙제 정답률'에 사진 채점도 넣어요
create or replace function student_hw(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint;
begin
  select class_id into cid from students where id = sid;
  return jsonb_build_object(
    'list', coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'what',h.what,'unit',h.unit,'items',h.items,'due',h.due,'given',h.given_on,
              'byme', coalesce(h.by_student = sid, false), 'photo', k.photo is not null, 'book', h.book_id,
              'hasans', h.answer_path is not null or h.answer_text is not null,
              'anspath', case when k.photo is not null or k.answers is not null then h.answer_path end,
              'anstext', case when k.photo is not null or k.answers is not null then h.answer_text end,
              'keyn', cardinality(h.answer_key),
              'keytype', case when k.answers is null then (select jsonb_agg(case when _norm(x) is null then 'n' when _norm(x) ~ '^[1-5]$' then 'c' else 't' end order by i) from unnest(h.answer_key) with ordinality u(x, i)) end,
              'ox', case when k.answers is not null then (select jsonb_agg(case when _norm(h.answer_key[i]) is null then null else _norm(k.answers[i]) is not distinct from _norm(h.answer_key[i]) and _norm(k.answers[i]) is not null end order by i) from generate_subscripts(h.answer_key, 1) i) end,
              'pg', (select jsonb_agg(jsonb_build_object('page', g.page, 'num', g.num, 'ok', g.ok, 'src', g.src, 'mine', g.mine, 'judge', g.judge) order by g.page nulls last, length(g.num), g.num)
                     from photo_grades g where g.homework_id = h.id and g.student_id = sid),
              'mine', k.answers, 'status',k.status,'wrong',k.wrong,'self',coalesce(k.self,true),'wself',coalesce(k.wrong_self,true)) order by h.given_on desc, h.id desc)
            from homeworks h left join hw_checks k on k.homework_id = h.id and k.student_id = sid
            where h.class_id = cid and h.given_on > (now() at time zone 'Asia/Seoul')::date - 90), '[]'),
    'units', coalesce((select jsonb_agg(jsonb_build_object('unit',u.unit,'rate',u.rate,'n',u.n) order by u.rate)
            from (select z.unit, round(100.0 * sum(z.ok) / sum(z.n)) as rate, sum(z.n) as n from (
                    select g.section as unit, count(*) filter (where g.ok) as ok, count(*) as n from photo_grades g
                     where g.student_id = sid and g.ok is not null and g.section is not null group by g.section
                    union all
                    select h.unit, sum(greatest(h.items - cardinality(k.wrong), 0)), sum(h.items)
                      from hw_checks k join homeworks h on h.id = k.homework_id
                     where k.student_id = sid and k.wrong is not null and h.items is not null and h.unit is not null
                       and not exists (select 1 from photo_grades g where g.homework_id = h.id and g.student_id = sid) group by h.unit) z
                  group by z.unit having sum(z.n) >= 3) u), '[]'));
end $$;

grant execute on function student_photo_grade(uuid,bigint,bigint,jsonb), student_hw(uuid) to anon, authenticated;
