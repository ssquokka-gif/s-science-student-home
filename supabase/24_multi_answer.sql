-- 24 정답이 여러 개인 문제
--  * '2,4'처럼 여러 개인 답은 누른 순서와 상관없이 비교하고, 전부 맞아야 O 예요.
--  * 보기가 ⑥ 넘게 있는 문제(정답 '4,7', '6')도 답 버튼이 나와요. 전에는 사진으로만 냈어요.
--  * 정답표 한 자리에 서로 다른 정답이 둘 있으면 자동으로 채점하지 않고 선생님 확인으로 보내요.
-- 23_tap_answers.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

create or replace function _norm(t text) returns text language sql immutable as $$
  select case when v ~ '^([1-9](,[1-9])+|[ㄱㄴㄷㄹㅁㅂ](,[ㄱㄴㄷㄹㅁㅂ])+)$'
    then (select string_agg(x, ',' order by x collate "C") from (select distinct unnest(string_to_array(v, ',')) x) s) else v end
  from (select nullif(lower(regexp_replace(translate(coalesce(t,''), '①②③④⑤⑥⑦⑧⑨⑩', '123456789'), '\s|번', '', 'g')), '') v) q;
$$;

create or replace function _atype(p_answer text, p_kind text) returns text language sql immutable as $$
  select case when p_kind = 'essay' then 's'
    when a ~ '^[1-5]$' then 'c'
    when a ~ '^[1-9](,[1-9])*$' then 'm'   -- 정답이 여러 개이거나 보기가 ⑥ 넘게 있는 문제
    when a ~ '^[ㄱㄴㄷㄹㅁㅂ](,?[ㄱㄴㄷㄹㅁㅂ])*$' then 'g'
    when a ~ '^(([⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽]|\(\d+\))?[OX◯○〇×✕],?)+$' then 'x' || length(_ox(a))
    else 's' end
  from (select regexp_replace(coalesce(p_answer, ''), '\s', '', 'g') a) q;
$$;

create or replace function student_hw_items(p_token uuid, p_book bigint, p_a int, p_b int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_teacher(), false) then perform _sid(p_token); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('p', q.page_from, 'e', q.e, 'n', q.num, 't', q.t) order by q.page_from, q.id) from (
    select distinct on (page_from, num) id, page_from, coalesce(page_to, page_from) e, num, t
      from (select *, case when min(_na(answer)) over w <> max(_na(answer)) over w then 's' else _atype(answer, kind) end t
              from answer_bank where book_id = p_book window w as (partition by page_from, page_to, num)) a where book_id = p_book and page_from <= p_b and coalesce(page_to, page_from) >= p_a
     order by page_from, num, id limit 600) q), '[]');
end $$;

create or replace function student_hw_submit(p_token uuid, p_hw bigint, p_items jsonb, p_photos text[], p_fix boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); h homeworks; it jsonb; pg int; n text; k text; kk text; bsec text; t text; m text; items jsonb := '[]'; w int[]; left_n int;
begin
  select x.* into h from homeworks x join students s on s.class_id = x.class_id where x.id = p_hw and s.id = sid;
  if h.id is null then raise exception 'not_found'; end if;
  if cardinality(p_photos) > 8 or exists (select 1 from unnest(p_photos) p where p is null or p not like 'hw/' || p_hw || '/%') then raise exception 'bad_path'; end if;
  if jsonb_array_length(coalesce(p_items, '[]')) > 80 then raise exception 'too_many'; end if;

  for it in select x from jsonb_array_elements(coalesce(p_items, '[]')) x loop
    n := left(_qn(it->>'num'), 20); pg := case when it->>'page' ~ '^\d{1,4}$' then (it->>'page')::int end;
    if n is null or pg is null or h.book_id is null then continue; end if;
    k := null;
    -- student_photo_grade 와 같은 순서로 찾아야 같은 정답을 봐요
    select a.answer, a.kind, a.section into k, kk, bsec from answer_bank a
     where a.book_id = h.book_id and a.num = n and a.page_from is not null and pg between a.page_from and coalesce(a.page_to, a.page_from + 3)
     order by coalesce(a.page_to is not null and pg between a.page_from and a.page_to, false) desc, a.page_from desc, a.id limit 1;
    if k is null then continue; end if;
    t := _atype(k, kk);
    -- 같은 자리에 다른 정답이 둘이면 선생님이 확인
    if exists (select 1 from answer_bank a join answer_bank b on b.book_id = a.book_id and b.num = a.num and b.page_from = a.page_from and b.page_to is not distinct from a.page_to and _na(b.answer) <> _na(a.answer)
                where a.book_id = h.book_id and a.num = n and pg between a.page_from and coalesce(a.page_to, a.page_from)) then t := 's'; end if;
    m := nullif(trim(it->>'mine'), '');
    if t = 's' then
      if not p_fix then
        insert into photo_grades(student_id, book_id, homework_id, page, section, num, mine, ok, src, judge)
          values (sid, h.book_id, p_hw, pg, left(bsec, 100), n, null, null, 'bank', 'check') on conflict do nothing;
      end if;
      continue;
    end if;
    if p_fix and m is null then continue; end if;   -- 안 누른 문제는 나중에 고칠 수 있게 남겨요
    if t like 'x%' and _ox(m) = _ox(k) then m := k; end if;   -- O/X 는 적는 모양이 달라서 맞으면 정답표 모양으로
    items := items || jsonb_build_object('page', pg, 'num', n, 'mine', m);
  end loop;

  if p_fix then
    perform student_photo_fix(p_token, h.book_id, p_hw, items);
    update photo_grades set fix_ok = false, fix_judge = null where student_id = sid and homework_id = p_hw and fix_judge = 'wait';
    return;
  end if;
  if jsonb_array_length(items) > 0 then
    perform student_photo_grade(p_token, h.book_id, p_hw, items);
    update photo_grades set ok = false, judge = null where student_id = sid and homework_id = p_hw and judge in ('wait', 'wait_e');   -- 누른 답은 뜻 비교가 필요 없어요
    -- 전에 다른 숙제로 푼 문제가 다시 나오면 처음 결과를 이 숙제로 옮겨요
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
              'keytype', case when k.answers is null then (select jsonb_agg(case when _norm(x) is null then 'n' when _norm(x) ~ '^[1-5]$' then 'c' when _norm(x) ~ '^[1-9](,[1-9])*$' then 'm' when _norm(x) ~ '^[ㄱㄴㄷㄹㅁㅂ](,[ㄱㄴㄷㄹㅁㅂ])*$' then 'g' else 't' end order by i) from unnest(h.answer_key) with ordinality u(x, i)) end,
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

-- AI 가 해설의 ㄱㄴㄷ 설명을 정답 번호로 잘못 읽은 '수능완자 통합과학' 4권은 원본 PDF 글자에서 다시 읽어 바꿨어요. 바꾸기 전 것은 여기 남겨요
create table if not exists answer_bank_old as select * from answer_bank where book_id in (129, 130, 131, 132);
alter table answer_bank_old enable row level security;
