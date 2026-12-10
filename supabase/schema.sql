-- S과학수학학원 수강생 홈 데이터베이스
-- Supabase 대시보드 > SQL Editor 에 이 파일 전체를 붙여 넣고 Run 하면 만들어집니다.
--
-- 구조
--  * 학생: 반 비밀번호로 들어온다. 모든 학생용 기능은 아래 student_* 함수(RPC)로만 동작하고,
--    표(table)는 학생 쪽(anon)에서 직접 읽거나 쓸 수 없다.
--  * 선생님: Supabase 이메일 로그인(authenticated). teachers 표에 등록된 계정만 관리 기능을 쓴다.

create extension if not exists pgcrypto with schema extensions;

-- ---------- 표 ----------
create table if not exists classes (
  id          bigint generated always as identity primary key,
  name        text not null unique,            -- 중1반, 고2반 ...
  pw_hash     text not null,                   -- extensions.crypt() 로 저장한 반 비밀번호
  lesson_time time not null default '18:00',   -- (예전 방식, 지금은 schedule 사용)
  schedule    jsonb not null default '{}',     -- 요일별 수업 시작 {"1":"18:00"} 1=월..7=일
  sort        int  not null default 0
);

create table if not exists teachers (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists students (
  id        bigint generated always as identity primary key,
  class_id  bigint not null references classes(id) on delete cascade,
  name      text not null,
  active    boolean not null default true,
  schedule  jsonb,                             -- 학생만 따로 다른 요일·시간일 때
  unique (class_id, name)
);

create table if not exists sessions (
  token      uuid primary key default gen_random_uuid(),
  student_id bigint not null references students(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '30 days'
);

create table if not exists videos (
  id         bigint generated always as identity primary key,
  class_id   bigint not null references classes(id) on delete cascade,
  kind       text not null check (kind in ('lesson','homework')),
  title      text not null,
  youtube    text not null,                    -- 유튜브 링크(일부 공개)
  unit       text,
  due        date,                             -- 과제 마감일 (kind = homework)
  created_at timestamptz not null default now()
);

create table if not exists views (
  student_id bigint references students(id) on delete cascade,
  video_id   bigint references videos(id) on delete cascade,
  at         timestamptz not null default now(),
  primary key (student_id, video_id)
);

create table if not exists submissions (
  id         bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  video_id   bigint not null references videos(id) on delete cascade,
  file_path  text,                             -- storage 'submissions' 버킷 경로
  note       text,
  at         timestamptz not null default now(),
  unique (student_id, video_id)
);

create table if not exists questions (
  id          bigint generated always as identity primary key,
  class_id    bigint not null references classes(id) on delete cascade,
  student_id  bigint references students(id) on delete set null,
  body        text not null check (length(body) between 2 and 2000),
  answer      text,
  answered_at timestamptz,
  created_at  timestamptz not null default now()
);

create table if not exists materials (
  id         bigint generated always as identity primary key,
  class_id   bigint references classes(id) on delete cascade,  -- null 이면 모든 반
  title      text not null,
  kind       text not null default '수업 자료',
  file_path  text not null,                    -- storage 'materials' 버킷 경로
  size_bytes bigint,
  created_at timestamptz not null default now()
);

create table if not exists attendance (
  student_id bigint not null references students(id) on delete cascade,
  day        date not null,
  status     text not null check (status in ('o','l','x')),  -- 출석, 지각, 결석
  at         timestamptz not null default now(),
  primary key (student_id, day)
);

create table if not exists tests (
  id       bigint generated always as identity primary key,
  class_id bigint not null references classes(id) on delete cascade,
  name     text not null,
  day      date not null default current_date,
  unique (class_id, name)
);

create table if not exists scores (
  test_id    bigint not null references tests(id) on delete cascade,
  student_id bigint not null references students(id) on delete cascade,
  score      numeric(5,1) not null check (score between 0 and 100),
  primary key (test_id, student_id)
);

-- ---------- 보안: 학생(anon)은 표에 직접 손대지 못함, 선생님만 전부 ----------
create or replace function is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from teachers where user_id = auth.uid());
$$;

do $$
declare t text;
begin
  foreach t in array array['classes','teachers','students','sessions','videos','views','submissions',
                           'questions','materials','attendance','tests','scores'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists teacher_all on %I', t);
    execute format('create policy teacher_all on %I for all to authenticated using (is_teacher()) with check (is_teacher())', t);
  end loop;
end $$;


-- 선생님(로그인한 계정)이 표를 다룰 수 있게 권한 주기. 실제로 누가 쓰는지는 위의 teacher_all 규칙이 막아요.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ---------- 학생용 함수 ----------
-- 반 목록 (첫 화면 블록 버튼)
create or replace function public_classes() returns table(name text)
language sql stable security definer set search_path = public as $$
  select name from classes order by sort, name;
$$;

-- 반 학생 이름 목록: 비밀번호가 맞을 때만
create or replace function class_students(p_class text, p_pw text) returns table(name text)
language sql stable security definer set search_path = public as $$
  select s.name from students s join classes c on c.id = s.class_id
  where c.name = p_class and c.pw_hash = extensions.crypt(p_pw, c.pw_hash) and s.active
  order by s.name;
$$;

-- 로그인: 반 + 비밀번호 + 이름 → 토큰
create or replace function student_login(p_class text, p_pw text, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid bigint; tok uuid;
begin
  select s.id into sid from students s join classes c on c.id = s.class_id
   where c.name = p_class and c.pw_hash = extensions.crypt(p_pw, c.pw_hash) and s.name = p_name and s.active;
  if sid is null then raise exception 'login_failed'; end if;
  insert into sessions(student_id) values (sid) returning token into tok;
  return tok;
end $$;

-- 토큰 → 학생 id (내부용)
create or replace function _sid(p_token uuid) returns bigint
language plpgsql stable security definer set search_path = public as $$
declare sid bigint;
begin
  select student_id into sid from sessions where token = p_token and expires_at > now();
  if sid is null then raise exception 'session_expired'; end if;
  return sid;
end $$;

-- 학생 홈에 필요한 모든 데이터를 한 번에
create or replace function student_home(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint; result jsonb;
begin
  select class_id into cid from students where id = sid;
  select jsonb_build_object(
    'me',        (select jsonb_build_object('name', s.name, 'class', c.name) from students s join classes c on c.id = s.class_id where s.id = sid),
    'videos',    coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'title',v.title,'youtube',v.youtube,'unit',v.unit,'date',v.created_at,
                    'seen', exists(select 1 from views w where w.video_id=v.id and w.student_id=sid)) order by v.created_at desc)
                  from videos v where v.class_id = cid and v.kind = 'lesson'), '[]'),
    'homework',  coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'title',v.title,'youtube',v.youtube,'due',v.due,
                    'done', exists(select 1 from submissions b where b.video_id=v.id and b.student_id=sid)) order by v.due nulls last)
                  from videos v where v.class_id = cid and v.kind = 'homework'), '[]'),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'body',q.body,'answer',q.answer,'date',q.created_at,
                    'who', coalesce((select name from students where id=q.student_id),'학생'), 'mine', q.student_id = sid) order by q.created_at desc)
                  from questions q where q.class_id = cid), '[]'),
    'materials', coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'kind',m.kind,'path',m.file_path,'size',m.size_bytes,'date',m.created_at) order by m.created_at desc)
                  from materials m where m.class_id = cid or m.class_id is null), '[]'),
    'checked',   exists(select 1 from attendance a where a.student_id = sid and a.day = (now() at time zone 'Asia/Seoul')::date),
    'scores',    coalesce((select jsonb_agg(jsonb_build_object('test',t.name,'day',t.day,'score',sc.score,
                    'avg',(select round(avg(score),1) from scores x where x.test_id=t.id)) order by t.day)
                  from scores sc join tests t on t.id = sc.test_id where sc.student_id = sid), '[]')
  ) into result;
  return result;
end $$;

-- 출석: 수업 시작 10분 뒤부터는 지각
create or replace function student_check_in(p_token uuid) returns text
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); lt time; st text; now_kst timestamp := now() at time zone 'Asia/Seoul';
begin
  select c.lesson_time into lt from students s join classes c on c.id = s.class_id where s.id = sid;
  st := case when now_kst::time > lt + interval '10 minutes' then 'l' else 'o' end;
  insert into attendance(student_id, day, status) values (sid, now_kst::date, st)
    on conflict (student_id, day) do nothing;
  return st;
end $$;

create or replace function student_mark_seen(p_token uuid, p_video bigint) returns void
language sql security definer set search_path = public as $$
  insert into views(student_id, video_id) select _sid(p_token), p_video
  where exists (select 1 from videos v join students s on s.class_id = v.class_id where v.id = p_video and s.id = _sid(p_token))
  on conflict do nothing;
$$;

create or replace function student_submit(p_token uuid, p_video bigint, p_path text, p_note text) returns void
language sql security definer set search_path = public as $$
  insert into submissions(student_id, video_id, file_path, note) select _sid(p_token), p_video, p_path, p_note
  where exists (select 1 from videos v join students s on s.class_id = v.class_id where v.id = p_video and s.id = _sid(p_token))
  on conflict (student_id, video_id) do update set file_path = excluded.file_path, note = excluded.note, at = now();
$$;

create or replace function student_ask(p_token uuid, p_body text) returns void
language sql security definer set search_path = public as $$
  insert into questions(class_id, student_id, body)
  select class_id, id, p_body from students where id = _sid(p_token);
$$;

-- 선생님용: 반 비밀번호 바꾸기 (평문을 받아 암호화해서 저장)
create or replace function teacher_set_class_pw(p_class text, p_pw text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  update classes set pw_hash = extensions.crypt(p_pw, extensions.gen_salt('bf')) where name = p_class;
end $$;

-- 선생님용: 오늘 출석 안 한 학생을 결석으로 채우기 (수업 끝나고 한 번 누름)
create or replace function teacher_close_attendance(p_class text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  insert into attendance(student_id, day, status)
  select s.id, (now() at time zone 'Asia/Seoul')::date, 'x' from students s join classes c on c.id = s.class_id
  where c.name = p_class and s.active
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- 함수 실행 권한
revoke all on function _sid(uuid) from public, anon, authenticated;
grant execute on function public_classes(), class_students(text,text), student_login(text,text,text),
  student_home(uuid), student_check_in(uuid), student_mark_seen(uuid,bigint),
  student_submit(uuid,bigint,text,text), student_ask(uuid,text) to anon, authenticated;
grant execute on function teacher_set_class_pw(text,text), teacher_close_attendance(text), is_teacher() to authenticated;

-- 요일별 수업 시간 함수는 02_schedule.sql (이 파일 다음에 실행)

-- ---------- 파일 저장소 ----------
-- materials: 자료실 파일 (누구나 링크로 받기, 선생님만 올리기)
-- submissions: 과제 사진 (학생은 올리기만, 보기는 선생님만)
insert into storage.buckets (id, name, public) values ('materials','materials', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('submissions','submissions', false) on conflict do nothing;

drop policy if exists "materials teacher write" on storage.objects;
create policy "materials teacher write" on storage.objects for all to authenticated
  using (bucket_id = 'materials' and is_teacher()) with check (bucket_id = 'materials' and is_teacher());
drop policy if exists "submissions anyone upload" on storage.objects;
create policy "submissions anyone upload" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'submissions');
drop policy if exists "submissions teacher read" on storage.objects;
create policy "submissions teacher read" on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and is_teacher());

-- ---------- 처음 데이터: 반 6개 (비밀번호는 선생님 화면에서 꼭 바꾸세요) ----------
insert into classes(name, pw_hash, sort) values
  ('중1반', extensions.crypt('1234', extensions.gen_salt('bf')), 1), ('중2반', extensions.crypt('1234', extensions.gen_salt('bf')), 2),
  ('중3반', extensions.crypt('1234', extensions.gen_salt('bf')), 3), ('고1반', extensions.crypt('1234', extensions.gen_salt('bf')), 4),
  ('고2반', extensions.crypt('1234', extensions.gen_salt('bf')), 5), ('고3반', extensions.crypt('1234', extensions.gen_salt('bf')), 6)
on conflict (name) do nothing;
