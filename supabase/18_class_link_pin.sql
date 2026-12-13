-- 18 반 링크(QR) + 내 숫자 4자리
--  학생은 반 링크(또는 같은 주소의 QR)를 열고, 처음 한 번만 이름을 고르고 자기 숫자 4자리를 정해요.
--  그 뒤엔 그 휴대폰에서 열 때마다 바로 자기 화면이 나와요(1년 기억). 새 휴대폰에선 이름 + 숫자 4자리.
--  숫자를 잊으면 선생님 화면 명단에서 '숫자 지우기' → 다음에 들어올 때 새로 정해요.
--  예전 '반 + 비밀번호 + 이름'만으로 들어가는 길은 닫아요(다른 학생 이름으로 못 들어가게).
-- 17번까지 실행한 다음 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table classes  add column if not exists join_key uuid not null default gen_random_uuid();
create unique index if not exists classes_join_key on classes(join_key);
alter table students add column if not exists pin_hash text;

-- 반 링크로 이름 목록 (숫자를 정했는지 함께)
create or replace function class_by_link(p_key uuid) returns table(class text, name text, has_pin boolean)
language sql stable security definer set search_path = public as $$
  select c.name, s.name, s.pin_hash is not null
    from classes c join students s on s.class_id = c.id
   where c.join_key = p_key and s.active and coalesce(c.active, true)
   order by s.name;
$$;

-- 반 비밀번호로 이름 목록 (링크 없이 들어올 때)
create or replace function class_students_pin(p_class text, p_pw text) returns table(name text, has_pin boolean)
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  perform _login_gate(p_class);
  select exists (select 1 from classes c where c.name = p_class and c.pw_hash = extensions.crypt(p_pw, c.pw_hash)) into ok;
  if not ok then insert into login_fails(class_name) values (p_class); return; end if;
  return query select s.name, s.pin_hash is not null from students s join classes c on c.id = s.class_id
    where c.name = p_class and s.active order by s.name;
end $$;

-- 들어가기: (반 링크 또는 반 비밀번호) + 이름 + 숫자 4자리 → 토큰(1년)
-- 숫자를 아직 안 정한 학생이면 이번에 넣은 숫자로 정해요. 틀리면 null.
create or replace function student_pin_login(p_class text, p_pw text, p_key uuid, p_name text, p_pin text) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid bigint; sid bigint; ph text; tok uuid;
begin
  perform _login_gate(p_class);
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' then return null; end if;
  select c.id into cid from classes c
   where c.name = p_class
     and ((p_key is not null and c.join_key = p_key) or (p_pw is not null and c.pw_hash = extensions.crypt(p_pw, c.pw_hash)));
  if cid is null then insert into login_fails(class_name) values (p_class); return null; end if;
  select id, pin_hash into sid, ph from students where class_id = cid and name = p_name and active;
  if sid is null then insert into login_fails(class_name) values (p_class); return null; end if;
  if ph is null then
    update students set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 6)) where id = sid;
  elsif ph <> extensions.crypt(p_pin, ph) then
    insert into login_fails(class_name) values (p_class); return null;
  end if;
  insert into sessions(student_id, expires_at) values (sid, now() + interval '365 days') returning token into tok;
  return tok;
end $$;

revoke all on function class_by_link(uuid), class_students_pin(text,text), student_pin_login(text,text,uuid,text,text) from public;
grant execute on function class_by_link(uuid), class_students_pin(text,text), student_pin_login(text,text,uuid,text,text) to anon, authenticated;
-- 숫자 없이 이름만으로 들어가던 예전 길은 닫아요
revoke execute on function student_login(text,text,text) from public, anon, authenticated;
