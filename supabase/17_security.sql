-- 16 보안 다듬기
--  1) 반 비밀번호를 마구 넣어 보는 것 막기: 한 반에 10분 동안 30번 틀리면 잠깐 막아요(학생 화면에 '잠시 뒤에' 안내).
--  2) 익명(anon) 역할에 남아 있던 표 권한(TRUNCATE 등)을 모두 거둬요. 학생·학부모는 정해진 함수로만 움직여요.
-- 15번까지 실행한 다음 한 번 실행하세요. 다시 실행해도 괜찮아요.

create table if not exists login_fails (
  class_name text not null,
  at         timestamptz not null default now()
);
create index if not exists login_fails_at on login_fails(class_name, at);
alter table login_fails enable row level security;
drop policy if exists teacher_all on login_fails;
create policy teacher_all on login_fails for all to authenticated using (is_teacher()) with check (is_teacher());

create or replace function _login_gate(p_class text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from login_fails where at < now() - interval '1 day';
  if (select count(*) from login_fails where class_name = p_class and at > now() - interval '10 minutes') >= 30 then
    raise exception 'too_many_tries';
  end if;
end $$;

-- 반 학생 이름 목록: 비밀번호가 맞을 때만. 틀리면 기록해요
create or replace function class_students(p_class text, p_pw text) returns table(name text)
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  perform _login_gate(p_class);
  select exists (select 1 from classes c where c.name = p_class and c.pw_hash = extensions.crypt(p_pw, c.pw_hash)) into ok;
  if not ok then insert into login_fails(class_name) values (p_class); return; end if;
  return query select s.name from students s join classes c on c.id = s.class_id
    where c.name = p_class and c.pw_hash = extensions.crypt(p_pw, c.pw_hash) and s.active order by s.name;
end $$;

-- 로그인: 반 + 비밀번호 + 이름 → 토큰. 틀리면 null (화면이 '맞지 않아요'로 보여 줘요)
create or replace function student_login(p_class text, p_pw text, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid bigint; tok uuid;
begin
  perform _login_gate(p_class);
  select s.id into sid from students s join classes c on c.id = s.class_id
   where c.name = p_class and c.pw_hash = extensions.crypt(p_pw, c.pw_hash) and s.name = p_name and s.active;
  if sid is null then insert into login_fails(class_name) values (p_class); return null; end if;
  insert into sessions(student_id) values (sid) returning token into tok;
  return tok;
end $$;

revoke all on function _login_gate(text) from public, anon, authenticated;
grant execute on function class_students(text,text), student_login(text,text,text) to anon, authenticated;

-- 익명 역할의 표 권한 정리 (함수 실행 권한은 그대로)
revoke all on all tables in schema public from anon;
