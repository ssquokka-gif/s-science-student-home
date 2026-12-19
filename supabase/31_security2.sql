-- 31 보안 다듬기 2
--  1) 숫자 4자리 맞히기 막기: 한 학생이 30분에 6번 틀리면 그 학생만 잠깐 막아요. 반 전체가 같이 잠기지 않아요(반 단위 잠금은 반 비밀번호·링크 틀린 횟수만 세요).
--  2) 학생 한 명이 하루에 AI를 부를 수 있는 횟수 제한(ai_gate). 한도가 차면 false.
-- 30번까지 실행한 다음 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table login_fails add column if not exists student_name text;
create index if not exists login_fails_stu on login_fails(class_name, student_name, at);

create or replace function _login_gate(p_class text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from login_fails where at < now() - interval '1 day';
  if (select count(*) from login_fails where class_name = p_class and student_name is null and at > now() - interval '10 minutes') >= 30 then
    raise exception 'too_many_tries';
  end if;
end $$;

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
  if (select count(*) from login_fails where class_name = p_class and student_name = p_name and at > now() - interval '30 minutes') >= 6 then
    raise exception 'too_many_tries';
  end if;
  select id, pin_hash into sid, ph from students where class_id = cid and name = p_name and active;
  if sid is null then insert into login_fails(class_name) values (p_class); return null; end if;
  if ph is null then
    update students set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 6)) where id = sid;
  elsif ph <> extensions.crypt(p_pin, ph) then
    insert into login_fails(class_name, student_name) values (p_class, p_name); return null;
  end if;
  insert into sessions(student_id, expires_at) values (sid, now() + interval '365 days') returning token into tok;
  return tok;
end $$;
revoke all on function student_pin_login(text,text,uuid,text,text) from public;
grant execute on function student_pin_login(text,text,uuid,text,text) to anon, authenticated;

create table if not exists ai_use (
  student_id bigint not null references students(id) on delete cascade,
  day        date   not null default (now() at time zone 'Asia/Seoul')::date,
  n          int    not null default 0,
  primary key (student_id, day)
);
alter table ai_use enable row level security;
drop policy if exists teacher_all on ai_use;
create policy teacher_all on ai_use for all to authenticated using (is_teacher()) with check (is_teacher());
revoke all on ai_use from anon;

create or replace function ai_gate(p_token uuid, p_max int) returns boolean
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); c int;
begin
  insert into ai_use(student_id, day, n) values (sid, (now() at time zone 'Asia/Seoul')::date, 1)
  on conflict (student_id, day) do update set n = ai_use.n + 1 returning n into c;
  delete from ai_use where day < (now() at time zone 'Asia/Seoul')::date - 7;
  return c <= p_max;
end $$;
revoke all on function ai_gate(uuid,int) from public;
grant execute on function ai_gate(uuid,int) to anon, authenticated;
