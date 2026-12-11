-- 문제집 정답지: 해설 PDF를 한 번 올리면 쪽·번호별 정답표로 저장하고,
-- 학생이 푼 페이지를 찍으면 그 표로 바로 O/X를 매겨요. 표에 없는 문제는 AI가 직접 푼 답으로 매기고 'AI'로 표시해요.
-- 03_homework.sql 다음에 SQL Editor 에서 한 번 Run 하면 돼요. 여러 번 실행해도 괜찮아요.

create table if not exists books (
  id         bigint generated always as identity primary key,
  title      text not null check (length(title) between 1 and 100),
  pdf_path   text,                         -- 'books' 저장소 안 경로 (선생님만 볼 수 있음)
  pages      int,                          -- PDF 전체 쪽수
  done_to    int not null default 0,       -- 몇 쪽까지 정답을 뽑았는지
  ctx        jsonb,                        -- 이어 읽을 때 쓰는 마지막 단원·쪽
  created_at timestamptz not null default now()
);

create table if not exists answer_bank (
  id        bigint generated always as identity primary key,
  book_id   bigint not null references books(id) on delete cascade,
  page_from int,                           -- 문제가 실린 본문 쪽 (해설에 적힌 쪽)
  page_to   int,
  section   text,                          -- 단원·코너 이름
  num       text not null,                 -- 문항 번호 (앞의 0은 뺀 모양)
  answer    text not null
);
create index if not exists answer_bank_find on answer_bank(book_id, num);

create table if not exists photo_grades (
  id          bigint generated always as identity primary key,
  student_id  bigint not null references students(id) on delete cascade,
  book_id     bigint not null references books(id) on delete cascade,
  homework_id bigint references homeworks(id) on delete set null,
  page        int,
  section     text,
  num         text not null,
  mine        text,                        -- 사진에서 읽은 학생 답
  ok          boolean,                     -- null = 답을 못 읽음
  src         text check (src in ('bank','ai')),
  at          timestamptz not null default now()
);
-- 같은 문제는 처음 채점한 결과만 남겨요 (다시 찍어 답을 바꿔 보는 것 막기)
create unique index if not exists photo_grades_once on photo_grades(student_id, book_id, coalesce(page, -1), (case when page is null then coalesce(section, '') else '' end), num);

alter table homeworks add column if not exists book_id bigint references books(id) on delete set null;

do $$
declare t text;
begin
  foreach t in array array['books','answer_bank','photo_grades'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists teacher_all on %I', t);
    execute format('create policy teacher_all on %I for all to authenticated using (is_teacher()) with check (is_teacher())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to authenticated;

-- 정답지 PDF 저장소: 공개 안 함, 선생님만
insert into storage.buckets (id, name, public) values ('books','books', false) on conflict do nothing;
drop policy if exists "books teacher" on storage.objects;
create policy "books teacher" on storage.objects for all to authenticated
  using (bucket_id = 'books' and is_teacher()) with check (bucket_id = 'books' and is_teacher());

-- 문항 번호 맞추기: '01' → '1', '서술형 01' → '서술형1'
create or replace function _qn(t text) returns text language sql immutable as $$
  select nullif(regexp_replace(regexp_replace(lower(coalesce(t,'')), '\s|번|\.$', '', 'g'), '(^|[^0-9])0+([0-9])', '\1\2', 'g'), '');
$$;
-- 답 맞추기: ①→1, 공백·쉼표·점 빼기 ('ㄱ, ㄷ' = 'ㄱㄷ', '2,4' = '24')
create or replace function _na(t text) returns text language sql immutable as $$
  select nullif(regexp_replace(coalesce(_norm(t), ''), '[,./·()]|및|와|과', '', 'g'), '');
$$;
create or replace function _sq(t text) returns text language sql immutable as $$
  select regexp_replace(lower(coalesce(t,'')), '[^0-9a-z가-힣ㄱ-ㅎ]', '', 'g');
$$;

-- 학생: 고를 수 있는 문제집 (정답이 하나라도 들어간 것)
create or replace function student_books(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint := _sid(p_token);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'title', b.title) order by b.created_at desc)
    from books b where exists (select 1 from answer_bank a where a.book_id = b.id)), '[]');
end $$;

-- 학생: 사진에서 읽은 답으로 채점.
-- p_items: [{page, section, num, mine, ai}]. 정답표에 있으면 그걸로, 없고 ai 가 있으면 AI 답으로 매겨요.
-- 정답표에도 없고 ai 도 없는 문항은 기록하지 않고 'need' 로 돌려줘요 (서버가 AI로 풀어서 다시 보냄).
-- 정답은 돌려주지 않고 맞음/틀림만 돌려줘요.
create or replace function student_photo_grade(p_token uuid, p_book bigint, p_hw bigint, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint; it jsonb; pg int; n text; sec text; mine text; ai text; k text; src text; ok boolean;
  prev photo_grades; out jsonb := '[]'; need jsonb := '[]'; w int[] := '{}'; graded int := 0;
begin
  select class_id into cid from students where id = sid;
  if not exists (select 1 from books where id = p_book) then raise exception 'no_book'; end if;
  if p_hw is not null and not exists (select 1 from homeworks where id = p_hw and class_id = cid) then raise exception 'not_found'; end if;
  for it in select x from jsonb_array_elements(coalesce(p_items, '[]')) x limit 80 loop
    n := left(_qn(it->>'num'), 20); if n is null then continue; end if;
    pg := case when (it->>'page') ~ '^\d{1,4}$' then (it->>'page')::int end;
    sec := nullif(left(trim(it->>'section'), 100), '');
    mine := nullif(left(trim(it->>'mine'), 40), ''); ai := nullif(left(trim(it->>'ai'), 40), '');
    -- 이미 채점한 문제면 처음 결과 그대로
    select * into prev from photo_grades g where g.student_id = sid and g.book_id = p_book and g.num = n
      and coalesce(g.page, -1) = coalesce(pg, -1) and (pg is not null or coalesce(g.section, '') = coalesce(sec, ''));
    if found then
      out := out || jsonb_build_object('page', pg, 'num', it->>'num', 'mine', prev.mine, 'ok', prev.ok, 'src', prev.src, 'again', true);
      if prev.ok = false and n ~ '^\d{1,3}$' then w := w || n::int; end if; graded := graded + 1;
      continue;
    end if;
    -- 정답표에서 찾기: 본문 쪽 범위 안 → 시작 쪽만 적힌 정답은 3쪽까지 → 쪽 표시 없는 정답은 단원 이름으로
    select a.answer into k from answer_bank a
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
    ok := case when _na(mine) is null then null else _na(mine) = _na(k) end;
    insert into photo_grades(student_id, book_id, homework_id, page, section, num, mine, ok, src)
      values (sid, p_book, p_hw, pg, sec, n, mine, ok, src) on conflict do nothing;
    out := out || jsonb_build_object('page', pg, 'num', it->>'num', 'mine', mine, 'ok', ok, 'src', src);
    if ok = false and n ~ '^\d{1,3}$' then w := w || n::int; end if; graded := graded + 1;
  end loop;
  -- 숙제에서 찍었으면 숙제장에 '다 함'과 틀린 번호를 남겨요
  if p_hw is not null and graded > 0 then
    insert into hw_checks(homework_id, student_id, status, wrong, wrong_self, self) values (p_hw, sid, 'done', (select coalesce(array_agg(distinct x order by x), '{}') from unnest(w) x), false, true)
    on conflict (homework_id, student_id) do update set
      wrong = (select coalesce(array_agg(distinct x order by x), '{}') from unnest(case when hw_checks.wrong_self then '{}'::int[] else coalesce(hw_checks.wrong, '{}') end || w) x),
      wrong_self = false, status = case when hw_checks.self then 'done' else hw_checks.status end, at = now();
  end if;
  return jsonb_build_object('results', out, 'need', need);
end $$;

-- 학생 숙제 목록에 숙제에 붙은 문제집(book)을 같이 보내요 (03_homework.sql 의 같은 함수에 'book' 한 칸 추가)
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
              'pg', (select jsonb_agg(jsonb_build_object('page', g.page, 'num', g.num, 'ok', g.ok, 'src', g.src, 'mine', g.mine) order by g.page nulls last, length(g.num), g.num)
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

grant execute on function student_books(uuid), student_photo_grade(uuid,bigint,bigint,jsonb), student_hw(uuid) to anon, authenticated;
