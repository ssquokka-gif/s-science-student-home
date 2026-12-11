-- 단답·서술형 뜻으로 채점: 글자가 정답과 다르면 AI가 해설과 뜻을 비교해 O/X를 정해요.
-- 서술형은 AI가 정해도 '선생님 확인'(judge='check')으로 남겨요. 04_answer_bank.sql 다음에 한 번 Run. 여러 번 실행해도 괜찮아요.

alter table answer_bank add column if not exists kind text;     -- choice(번호), short(단답), essay(서술형)
alter table photo_grades add column if not exists judge text;   -- null: 글자로 채점, wait/wait_e: AI 판단 기다림(wait_e 는 서술형), ai: AI가 뜻으로 판단, check: 서술형이라 선생님 확인

create or replace function student_photo_grade(p_token uuid, p_book bigint, p_hw bigint, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint; it jsonb; pg int; n text; sec text; mine text; ai text; k text; kk text; src text; ok boolean; jd text; gid bigint;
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
    if found then
      out := out || jsonb_build_object('page', pg, 'num', it->>'num', 'mine', prev.mine, 'ok', prev.ok, 'src', prev.src, 'judge', prev.judge, 'again', true);
      if prev.ok = false and n ~ '^\d{1,3}$' then w := w || n::int; end if; graded := graded + 1;
      continue;
    end if;
    -- 정답표에서 찾기: 본문 쪽 범위 안 → 시작 쪽만 적힌 정답은 3쪽까지 → 쪽 표시 없는 정답은 단원 이름으로
    select a.answer, a.kind into k, kk from answer_bank a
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
      values (sid, p_book, p_hw, pg, sec, n, mine, ok, src, jd) on conflict do nothing returning id into gid;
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

-- 서버 함수가 AI 판단 결과를 넣어요. 'wait' 인 내 문항만, 한 번만 바꿀 수 있어요.
create or replace function student_photo_judge(p_token uuid, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); it jsonb; r photo_grades; out jsonb := '[]';
begin
  for it in select x from jsonb_array_elements(coalesce(p_items, '[]')) x limit 80 loop
    update photo_grades set ok = case when it->>'v' in ('o','x') then it->>'v' = 'o' end,
           judge = case when judge = 'wait_e' then 'check' else 'ai' end
     where id = (it->>'id')::bigint and student_id = sid and judge in ('wait','wait_e') returning * into r;
    if not found then continue; end if;
    out := out || jsonb_build_object('page', r.page, 'num', r.num, 'mine', r.mine, 'ok', r.ok, 'src', r.src, 'judge', r.judge);
    if r.homework_id is not null and r.ok = false and r.num ~ '^\d{1,3}$' then
      update hw_checks set wrong = (select coalesce(array_agg(distinct x order by x), '{}') from unnest(coalesce(wrong, '{}') || r.num::int) x)
       where homework_id = r.homework_id and student_id = sid and not wrong_self;
    end if;
  end loop;
  return out;
end $$;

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
            from (select h.unit, round(100.0 * sum(h.items - cardinality(k.wrong)) / sum(h.items)) as rate, count(*) as n
                  from hw_checks k join homeworks h on h.id = k.homework_id
                  where k.student_id = sid and k.wrong is not null and h.items is not null and h.unit is not null
                  group by h.unit) u), '[]'));
end $$;

grant execute on function student_photo_grade(uuid,bigint,bigint,jsonb), student_photo_judge(uuid,jsonb), student_hw(uuid) to anon, authenticated;
