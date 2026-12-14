-- 23 답 번호를 눌러 바로 채점: 숙제에 적힌 쪽·번호대로 정답표에서 문항과 답 모양을 찾아 학생 화면에 버튼을 만들어요.
--  * 정답은 채점 전에 나가지 않고 답 모양(t)만 나가요. c: ①~⑤ 하나, m: 여러 개, g: ㄱㄴㄷ, x2: O/X 두 칸, s: 단답·서술형(사진을 선생님이 확인)
--  * 채점은 예전 사진 채점과 같은 student_photo_grade / student_photo_fix 로 해서 통계·학부모 리포트가 그대로 이어져요.
-- 22_answer_num.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table hw_checks add column if not exists photos text[];   -- 푼 페이지 사진 (증거·서술형 확인용)

create or replace function _ox(t text) returns text language sql immutable as $$
  select regexp_replace(translate(upper(coalesce(t, '')), '◯○〇×✕', 'OOOXX'), '[^OX]', '', 'g');
$$;
create or replace function _atype(p_answer text, p_kind text) returns text language sql immutable as $$
  select case when p_kind = 'essay' then 's'
    when a ~ '^[1-5]$' then 'c'
    when a ~ '^[1-5](,[1-5])+$' then 'm'
    when a ~ '^[ㄱㄴㄷㄹㅁㅂ](,?[ㄱㄴㄷㄹㅁㅂ])*$' then 'g'
    when a ~ '^(([⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽]|\(\d+\))?[OX◯○〇×✕],?)+$' then 'x' || length(_ox(a))
    else 's' end
  from (select regexp_replace(coalesce(p_answer, ''), '\s', '', 'g') a) q;
$$;

-- 쪽 범위의 문항 목록 (학생과 선생님이 같이 써요)
create or replace function student_hw_items(p_token uuid, p_book bigint, p_a int, p_b int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(is_teacher(), false) then perform _sid(p_token); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('p', q.page_from, 'e', q.e, 'n', q.num, 't', q.t) order by q.page_from, q.id) from (
    select distinct on (page_from, num) id, page_from, coalesce(page_to, page_from) e, num, _atype(answer, kind) t
      from answer_bank where book_id = p_book and page_from <= p_b and coalesce(page_to, page_from) >= p_a
     order by page_from, num, id limit 600) q), '[]');
end $$;

-- p_items: [{page, num, mine}]. p_fix: 틀린 문제를 한 번 다시 풀어 낼 때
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
    t := _atype(k, kk); m := nullif(trim(it->>'mine'), '');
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

revoke all on function _ox(text), _atype(text,text) from public, anon, authenticated;
grant execute on function student_hw_items(uuid,bigint,int,int), student_hw_submit(uuid,bigint,jsonb,text[],boolean) to anon, authenticated;
