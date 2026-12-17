-- 25 단답형: 짧은 낱말·숫자 답은 학생이 직접 적어서 내요
--  * 정답표 답이 한 칸짜리 짧은 답(20자 이하, ⑴·㉠·(가)·'A:' 같은 여러 칸이 아닌 것)이면 학생 화면에 '답 적기' 칸이 나와요. 여러 칸 답·서술형은 지금처럼 사진+선생님 확인.
--  * 띄어쓰기, 대소문자, 전각 문자, 아래·위 첨자(CO₂=CO2), 화살표(->=→), 괄호 속 덧말(J(줄)=J=줄), '또는'·'/'로 적힌 다른 답, 순서 상관없는 '엽록체, 세포벽',
--    같은 단위의 같은 수(0.5 g = 1/2g = .5g, 정답에 단위가 없으면 학생이 붙여도 됨)는 바로 O 예요.
--  * 글자가 달라도 뜻이 같을 수 있는 답은 'wait'로 두고 /api/hw-judge 가 AI로 맞다/틀리다만 정해요(답이나 풀이는 쓰지 않아요). AI가 못 정하면 선생님 화면에 남아요.
-- 24_multi_answer.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

create or replace function _nw(t text) returns text language sql immutable as $$
  select nullif(regexp_replace(regexp_replace(lower(translate(coalesce(t, ''),
      '₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻０１２３４５６７８９ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ，．：／（）－‑–—＋',
      '01234567890123456789+-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz,.:/()----+')),
      '->|=>|⟶|⇒', '→', 'g'), '\s|번$|\.$', '', 'g'), '');
$$;

-- 숫자 답: '0.5g', '1/2 g', '.5' → (값, 단위)
create or replace function _numw(t text) returns numeric language sql immutable as $$
  select case when m[2] is not null and m[2]::numeric <> 0 then m[1]::numeric / m[2]::numeric else m[1]::numeric end
    from (select regexp_match(coalesce(_nw(t), ''), '^(-?(?:\d+\.?\d*|\.\d+))(?:/(\d+(?:\.\d+)?))?[a-z가-힣%°℃μµΩ/²³]*$') m) q
   where m is not null;
$$;
create or replace function _unitw(t text) returns text language sql immutable as $$
  select (regexp_match(coalesce(_nw(t), ''), '^-?(?:\d+\.?\d*|\.\d+)(?:/\d+(?:\.\d+)?)?([a-z가-힣%°℃μµΩ/²³]*)$'))[1];
$$;

-- 정답 하나와 학생 답이 같은지 (글자 비교만)
create or replace function _wone(m text, k text) returns boolean language sql immutable as $$
  select _nw(m) is not null and (
       _nw(m) = _nw(k)
    or _nw(m) = _nw(regexp_replace(k, '\([^)]*\)', '', 'g'))                                     -- J(줄) → J
    or exists (select 1 from regexp_matches(k, '\(([^)]+)\)', 'g') x where _nw(m) = _nw(x[1]))    -- J(줄) → 줄
    or (_numw(m) is not null and _numw(k) is not null and (_unitw(m) = _unitw(k) or _unitw(k) = '') and abs(_numw(m) - _numw(k)) <= 1e-9 * greatest(1, abs(_numw(k)))));
$$;

-- 학생 답이 정답과 같으면 true, 아니면 null (틀렸다고는 여기서 정하지 않아요)
create or replace function _wok(m text, k text) returns boolean language sql immutable as $$
  select case when _nw(m) is null then null
    when exists (select 1 from regexp_split_to_table(k, '\s+/\s+|\s*또는\s*|\s+or\s+') a where _wone(m, a)) then true
    -- 쉼표로 여러 개를 적는 답은 순서 상관없이 같은 것들이면 O
    when k ~ '[,，、]' and (select array_agg(_nw(x) order by _nw(x)) from regexp_split_to_table(m, '\s*[,，、]\s*') x where _nw(x) is not null)
                         = (select array_agg(_nw(x) order by _nw(x)) from regexp_split_to_table(k, '\s*[,，、]\s*') x where _nw(x) is not null) then true
    end;
$$;

create or replace function _atype(p_answer text, p_kind text) returns text language sql immutable as $$
  select case when p_kind = 'essay' then 's'
    when a ~ '^[1-5]$' then 'c'
    when a ~ '^[1-9](,[1-9])*$' then 'm'
    when a ~ '^[ㄱㄴㄷㄹㅁㅂ](,?[ㄱㄴㄷㄹㅁㅂ])*$' then 'g'
    when a ~ '^(([⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽]|\(\d+\))?[OX◯○〇×✕],?)+$' then 'x' || length(_ox(a))
    -- 한 칸짜리 짧은 답
    when char_length(a) between 1 and 20 and a !~ '[⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽㉠㉡㉢㉣㉤㉥㉦①②③④⑤⑥⑦⑧⑨⑩…~]|[A-Za-z가-힣)]\s*[:：]|\((가|나|다|라|마|\d)\)|^[A-Za-z가-힣]\s*[-‑:]|[=＝]$|^[+\-]$|[ㄱㄴㄷㄹㅁㅂ],'
      then 'w'
    else 's' end
  from (select regexp_replace(coalesce(p_answer, ''), '\s', '', 'g') a) q;
$$;

create or replace function student_hw_submit(p_token uuid, p_hw bigint, p_items jsonb, p_photos text[], p_fix boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); h homeworks; it jsonb; pg int; n text; k text; kk text; bsec text; t text; m text; items jsonb := '[]'; w int[]; left_n int; wn text[] := '{}';
begin
  select x.* into h from homeworks x join students s on s.class_id = x.class_id where x.id = p_hw and s.id = sid;
  if h.id is null then raise exception 'not_found'; end if;
  if cardinality(p_photos) > 8 or exists (select 1 from unnest(p_photos) p where p is null or p not like 'hw/' || p_hw || '/%') then raise exception 'bad_path'; end if;
  if jsonb_array_length(coalesce(p_items, '[]')) > 80 then raise exception 'too_many'; end if;

  for it in select x from jsonb_array_elements(coalesce(p_items, '[]')) x loop
    n := left(_qn(it->>'num'), 20); pg := case when it->>'page' ~ '^\d{1,4}$' then (it->>'page')::int end;
    if n is null or pg is null or h.book_id is null then continue; end if;
    k := null;
    select a.answer, a.kind, a.section into k, kk, bsec from answer_bank a
     where a.book_id = h.book_id and a.num = n and a.page_from is not null and pg between a.page_from and coalesce(a.page_to, a.page_from + 3)
     order by coalesce(a.page_to is not null and pg between a.page_from and a.page_to, false) desc, a.page_from desc, a.id limit 1;
    if k is null then continue; end if;
    t := _atype(k, kk);
    if exists (select 1 from answer_bank a join answer_bank b on b.book_id = a.book_id and b.num = a.num and b.page_from = a.page_from and b.page_to is not distinct from a.page_to and _na(b.answer) <> _na(a.answer)
                where a.book_id = h.book_id and a.num = n and pg between a.page_from and coalesce(a.page_to, a.page_from)) then t := 's'; end if;
    m := nullif(left(trim(it->>'mine'), 60), '');
    if t = 's' then
      if not p_fix then
        insert into photo_grades(student_id, book_id, homework_id, page, section, num, mine, ok, src, judge)
          values (sid, h.book_id, p_hw, pg, left(bsec, 100), n, null, null, 'bank', 'check') on conflict do nothing;
      end if;
      continue;
    end if;
    if p_fix and m is null then continue; end if;
    if t like 'x%' and _ox(m) = _ox(k) then m := k; end if;
    if t = 'w' then
      if _wok(m, k) then m := k; end if;   -- 적는 모양만 다르면 정답표 모양으로
      wn := wn || (pg || '-' || n);
    end if;
    items := items || jsonb_build_object('page', pg, 'num', n, 'mine', m);
  end loop;

  if p_fix then
    perform student_photo_fix(p_token, h.book_id, p_hw, items);
    update photo_grades set fix_ok = false, fix_judge = null where student_id = sid and homework_id = p_hw and fix_judge = 'wait';
    return;
  end if;
  if jsonb_array_length(items) > 0 then
    perform student_photo_grade(p_token, h.book_id, p_hw, items);
    -- 누른 답은 뜻 비교가 필요 없어요. 적은 단답만 AI가 뜻을 봐요 (/api/hw-judge)
    update photo_grades set ok = false, judge = null where student_id = sid and homework_id = p_hw and judge in ('wait', 'wait_e') and not ((page || '-' || num) = any(wn));
    update photo_grades set judge = 'wait' where student_id = sid and homework_id = p_hw and judge = 'wait_e';
    update photo_grades g set homework_id = p_hw from jsonb_array_elements(items) x
     where g.student_id = sid and g.book_id = h.book_id and g.homework_id is distinct from p_hw and g.page = (x->>'page')::int and g.num = x->>'num';
  end if;
  select array_agg(distinct g.num::int) filter (where g.ok = false and g.num ~ '^\d{1,3}$'), count(*) filter (where g.mine is null and g.ok is null and g.judge is null)
    into w, left_n from photo_grades g where g.student_id = sid and g.homework_id = p_hw;
  if not exists (select 1 from photo_grades g where g.student_id = sid and g.homework_id = p_hw and g.ok is not null) then w := null; else w := coalesce(w, '{}'); end if;
  insert into hw_checks(homework_id, student_id, status, photo, photos, wrong, wrong_self, self)
    values (p_hw, sid, case when left_n > 0 then 'part' else 'done' end, p_photos[1], p_photos, w, w is null, true)
  on conflict (homework_id, student_id) do update set
    photos = (coalesce(hw_checks.photos, case when hw_checks.photo is not null then array[hw_checks.photo] else '{}' end) || coalesce(p_photos, '{}'))[1:16],
    photo = coalesce(hw_checks.photo, excluded.photo), wrong = coalesce(excluded.wrong, hw_checks.wrong),
    wrong_self = case when excluded.wrong is null then hw_checks.wrong_self else false end,
    status = case when hw_checks.self then excluded.status else hw_checks.status end, at = now();
end $$;

-- 서버(/api/hw-judge)가 AI에게 물어볼 단답: 이미 낸(바꿀 수 없는) 내 답과 정답만, 방금 낸 숙제 것만
create or replace function student_short_wait(p_token uuid, p_hw bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'num', g.num, 'mine', g.mine, 'key', k.answer)), '[]')
    from photo_grades g cross join lateral (
      select a.answer from answer_bank a where a.book_id = g.book_id and a.num = g.num and a.page_from is not null and g.page between a.page_from and coalesce(a.page_to, a.page_from + 3)
       order by coalesce(a.page_to is not null and g.page between a.page_from and a.page_to, false) desc, a.page_from desc, a.id limit 1) k
   where g.student_id = _sid(p_token) and g.homework_id = p_hw and g.judge = 'wait' and g.mine is not null and g.at > now() - interval '30 minutes';
$$;

revoke all on function _nw(text), _numw(text), _unitw(text), _wone(text,text), _wok(text,text) from public, anon, authenticated;
grant execute on function student_hw_items(uuid,bigint,int,int), student_hw_submit(uuid,bigint,jsonb,text[],boolean), student_short_wait(uuid,bigint) to anon, authenticated;
