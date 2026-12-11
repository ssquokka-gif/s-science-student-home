-- 숙제장: 숙제 기록, 검사(했음·일부·안 함), 틀린 번호, 단원별 정답률
-- schema.sql, 02_schedule.sql 다음에 SQL Editor 에서 한 번 Run 하면 돼요. 여러 번 실행해도 괜찮아요.

create table if not exists homeworks (
  id         bigint generated always as identity primary key,
  class_id   bigint not null references classes(id) on delete cascade,
  what       text not null check (length(what) between 1 and 300),   -- 예: 개념서 32~35쪽 1~20번
  unit       text,                                                    -- 단원 (약한 단원 계산에 씀)
  items      int check (items between 1 and 200),                    -- 문항 수 (정답률 계산에 씀)
  due        date,                                                    -- 다음 수업일
  given_on   date not null default (now() at time zone 'Asia/Seoul')::date,
  by_student bigint references students(id) on delete set null,     -- 학생이 대신 적어 둔 숙제
  answer_path text,                                                   -- 정답 사진 ('answers' 저장소)
  answer_text text,                                                   -- 정답 글 (선택)
  created_at timestamptz not null default now()
);

create table if not exists hw_checks (
  homework_id bigint not null references homeworks(id) on delete cascade,
  student_id  bigint not null references students(id) on delete cascade,
  status      text check (status in ('done','part','none')),          -- 다 함, 일부, 안 함
  wrong       int[],                                                   -- 틀린 번호
  self        boolean not null default false,                          -- true 면 학생이 스스로 표시한 상태
  wrong_self  boolean not null default true,                           -- true 면 틀린 번호를 학생이 적음
  photo       text,                                                    -- 학생이 올린 푼 숙제 사진 ('submissions' 저장소)
  at          timestamptz not null default now(),
  primary key (homework_id, student_id)
);

-- 예전에 만든 표에도 새 칸 넣기 (여러 번 실행해도 괜찮게)
alter table homeworks add column if not exists answer_path text;
alter table homeworks add column if not exists answer_text text;
alter table hw_checks add column if not exists photo text;
alter table homeworks add column if not exists answer_key text[];   -- 번호별 정답 (정답 글에서 뽑음)
alter table hw_checks add column if not exists answers text[];      -- 학생이 입력한 답 (한 번 내면 잠김)

-- 개설 강좌(반) 관리: 선생님 화면에서 반 추가, 이름 바꾸기, 닫기
alter table classes add column if not exists active boolean not null default true;
create or replace function public_classes() returns table(name text)
language sql stable security definer set search_path = public as $$
  select name from classes where active order by sort, name;
$$;
create or replace function teacher_add_class(p_name text, p_pw text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  if length(trim(coalesce(p_name,''))) < 1 or length(coalesce(p_pw,'')) < 4 then raise exception 'bad_input'; end if;
  insert into classes(name, pw_hash, sort) values (trim(p_name), extensions.crypt(p_pw, extensions.gen_salt('bf')), coalesce((select max(sort) from classes), 0) + 1);
end $$;
grant execute on function teacher_add_class(text,text) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['homeworks','hw_checks'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists teacher_all on %I', t);
    execute format('create policy teacher_all on %I for all to authenticated using (is_teacher()) with check (is_teacher())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to authenticated;

-- 답 비교용: 공백 없애고 ①→1, 소문자
create or replace function _norm(t text) returns text language sql immutable as $$
  select nullif(lower(regexp_replace(translate(coalesce(t,''), '①②③④⑤⑥⑦⑧⑨⑩', '123456789'), '\s|번', '', 'g')), '');
$$;

-- 학생: 우리 반 숙제(최근 90일)와 내 기록, 단원별 정답률
create or replace function student_hw(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint;
begin
  select class_id into cid from students where id = sid;
  return jsonb_build_object(
    'list', coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'what',h.what,'unit',h.unit,'items',h.items,'due',h.due,'given',h.given_on,
              'byme', coalesce(h.by_student = sid, false), 'photo', k.photo is not null,
              'hasans', h.answer_path is not null or h.answer_text is not null,
              'anspath', case when k.photo is not null or k.answers is not null then h.answer_path end,
              'anstext', case when k.photo is not null or k.answers is not null then h.answer_text end,
              'keyn', cardinality(h.answer_key),
              'keytype', case when k.answers is null then (select jsonb_agg(case when _norm(x) is null then 'n' when _norm(x) ~ '^[1-5]$' then 'c' else 't' end order by i) from unnest(h.answer_key) with ordinality u(x, i)) end,
              'ox', case when k.answers is not null then (select jsonb_agg(case when _norm(h.answer_key[i]) is null then null else _norm(k.answers[i]) is not distinct from _norm(h.answer_key[i]) and _norm(k.answers[i]) is not null end order by i) from generate_subscripts(h.answer_key, 1) i) end,
              'mine', k.answers, 'status',k.status,'wrong',k.wrong,'self',coalesce(k.self,true),'wself',coalesce(k.wrong_self,true)) order by h.given_on desc, h.id desc)
            from homeworks h left join hw_checks k on k.homework_id = h.id and k.student_id = sid
            where h.class_id = cid and h.given_on > (now() at time zone 'Asia/Seoul')::date - 90), '[]'),
    'units', coalesce((select jsonb_agg(jsonb_build_object('unit',u.unit,'rate',u.rate,'n',u.n) order by u.rate)
            from (select h.unit, round(100.0 * sum(h.items - cardinality(k.wrong)) / sum(h.items)) as rate, count(*) as n
                  from hw_checks k join homeworks h on h.id = k.homework_id
                  where k.student_id = sid and k.wrong is not null and h.items is not null and h.unit is not null
                  group by h.unit) u), '[]'));
end $$;

-- 학생: 했다고 표시하기, 틀린 번호 적기. 선생님이 이미 검사한 상태는 학생이 바꾸지 못해요.
create or replace function student_hw_report(p_token uuid, p_hw bigint, p_status text, p_wrong int[]) returns void
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); n int; w int[];
begin
  select h.items into n from homeworks h join students s on s.class_id = h.class_id where h.id = p_hw and s.id = sid;
  if not found then raise exception 'not_found'; end if;
  if p_status is not null and p_status not in ('done','part','none') then raise exception 'bad_status'; end if;
  if p_wrong is not null then
    select coalesce(array_agg(distinct x order by x), '{}') into w from unnest(p_wrong) x where x >= 1 and (n is null or x <= n);
  end if;
  insert into hw_checks(homework_id, student_id, status, wrong, self) values (p_hw, sid, p_status, w, true)
  on conflict (homework_id, student_id) do update set
    status = case when hw_checks.self then coalesce(excluded.status, hw_checks.status) else hw_checks.status end,
    wrong  = case when p_wrong is null or not hw_checks.wrong_self then hw_checks.wrong else excluded.wrong end,
    at = now();
end $$;

-- 학생: 선생님이 아직 안 올린 숙제를 대신 적어 두기 (선생님 화면에 '학생이 적음'으로 보여요)
create or replace function student_hw_add(p_token uuid, p_what text) returns void
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint; today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select class_id into cid from students where id = sid;
  if length(trim(coalesce(p_what,''))) < 2 then raise exception 'too_short'; end if;
  if (select count(*) from homeworks where by_student = sid and given_on = today) >= 3 then raise exception 'too_many'; end if;
  insert into homeworks(class_id, what, by_student) values (cid, left(trim(p_what), 300), sid);
end $$;

-- 학생: 내 답을 넣으면 바로 O/X. 한 번 내면 다시 못 내고, 틀린 번호는 자동으로 기록돼요.
create or replace function student_hw_grade(p_token uuid, p_hw bigint, p_answers text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); key text[]; prev text[]; w int[]; ox jsonb;
begin
  select h.answer_key into key from homeworks h join students s on s.class_id = h.class_id where h.id = p_hw and s.id = sid;
  if key is null then raise exception 'no_key'; end if;
  select answers into prev from hw_checks where homework_id = p_hw and student_id = sid;
  if prev is not null then raise exception 'already_graded'; end if;
  select coalesce(array_agg(i order by i) filter (where _norm(key[i]) is not null and (_norm(p_answers[i]) is distinct from _norm(key[i]) or _norm(p_answers[i]) is null)), '{}'),
         jsonb_agg(case when _norm(key[i]) is null then null else _norm(p_answers[i]) is not distinct from _norm(key[i]) and _norm(p_answers[i]) is not null end order by i)
    into w, ox from generate_subscripts(key, 1) i;
  insert into hw_checks(homework_id, student_id, status, answers, wrong, wrong_self, self) values (p_hw, sid, 'done', p_answers[1:cardinality(key)], w, false, true)
  on conflict (homework_id, student_id) do update set answers = excluded.answers, wrong = excluded.wrong, wrong_self = false,
    status = case when hw_checks.self then 'done' else hw_checks.status end, at = now();
  return jsonb_build_object('ox', ox, 'wrong', w);
end $$;

-- 학생: 푼 숙제 사진 올리기. 올리면 '다 함'으로 표시되고, 선생님이 올린 정답이 열려요.
create or replace function student_hw_photo(p_token uuid, p_hw bigint, p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token);
begin
  if not exists (select 1 from homeworks h join students s on s.class_id = h.class_id where h.id = p_hw and s.id = sid) then raise exception 'not_found'; end if;
  if p_path is null or p_path not like 'hw/' || p_hw || '/%' then raise exception 'bad_path'; end if;
  insert into hw_checks(homework_id, student_id, status, photo, self) values (p_hw, sid, 'done', p_path, true)
  on conflict (homework_id, student_id) do update set photo = excluded.photo,
    status = case when hw_checks.self then 'done' else hw_checks.status end, at = now();
end $$;

-- 정답 사진 저장소: 선생님만 올리고, 주소는 푼 사진을 낸 학생에게만 알려 줘요
insert into storage.buckets (id, name, public) values ('answers','answers', true) on conflict do nothing;
drop policy if exists "answers teacher write" on storage.objects;
create policy "answers teacher write" on storage.objects for all to authenticated
  using (bucket_id = 'answers' and is_teacher()) with check (bucket_id = 'answers' and is_teacher());

grant execute on function student_hw_grade(uuid,bigint,text[]), student_hw_photo(uuid,bigint,text), student_hw(uuid), student_hw_report(uuid,bigint,text,int[]), student_hw_add(uuid,text) to anon, authenticated;
