-- 27 관리자 링크: 이메일·비밀번호 없이 개인 링크로 선생님 화면 열기
--  * 링크를 처음 연 기기는 Supabase '익명 로그인'으로 계정이 하나 생기고, 그 계정이 teachers 표에 링크와 함께 등록돼요.
--    그래서 데이터 보안 규칙(RLS, is_teacher())은 이메일 로그인 때와 똑같이 지켜져요.
--  * 링크 안 긴 열쇠(48자리)는 표에 그대로 두지 않고 sha256 값만 둬요. 열쇠는 만들 때 한 번만 보여요.
--  * 링크 끄기 = 그 링크로 들어온 기기 전부 바로 못 씀. 다시 발급 = 끄기 + 새 링크.
--  * 링크마다 들어올 수 있는 기기 수를 정해요(기본 3대). 넘으면 막혀요.
--  * 링크·선생님 명단을 고치는 건 '관리 권한'(이메일 계정 또는 관리 권한을 준 링크)만.
--    그래야 링크가 새어 나가도 그 링크로 새 링크를 만들어 버티지 못해요.
-- Supabase 대시보드 Authentication > Sign In / Providers 에서 'Allow anonymous sign-ins' 를 켜야 해요.
-- 26번까지 실행한 다음 한 번 실행하세요. 다시 실행해도 괜찮아요.

create table if not exists admin_links (
  id          bigint generated always as identity primary key,
  name        text not null,
  token_hash  text not null unique,
  can_manage  boolean not null default false,
  max_devices int not null default 3 check (max_devices between 1 and 20),
  created_at  timestamptz not null default now(),
  last_used   timestamptz,
  revoked_at  timestamptz
);
alter table teachers add column if not exists link_id bigint references admin_links(id) on delete cascade;
alter table teachers add column if not exists added_at timestamptz not null default now();
alter table teachers add column if not exists device text;

-- 관리 권한: 이메일로 등록된 선생님, 또는 관리 권한을 준 링크로 들어온 기기
create or replace function is_teacher_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from teachers t left join admin_links l on l.id = t.link_id
                  where t.user_id = auth.uid() and (t.link_id is null or (l.can_manage and l.revoked_at is null)));
$$;

-- 링크가 꺼졌으면 그 링크로 들어온 기기는 선생님이 아님(행이 지워지기 전 틈도 막음)
create or replace function is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from teachers t left join admin_links l on l.id = t.link_id
                  where t.user_id = auth.uid() and (t.link_id is null or l.revoked_at is null));
$$;

alter table admin_links enable row level security;
drop policy if exists teacher_all on admin_links;
drop policy if exists owner_all on admin_links;
create policy owner_all on admin_links for all to authenticated using (is_teacher_owner()) with check (is_teacher_owner());
revoke all on admin_links from anon;
grant select, update on admin_links to authenticated;   -- 만들기는 아래 함수로만(열쇠를 서버에서 만듦)

-- 선생님 명단: 보기는 선생님 모두, 고치기는 관리 권한만
drop policy if exists teacher_all on teachers;
drop policy if exists teacher_read on teachers;
drop policy if exists owner_write on teachers;
create policy teacher_read on teachers for select to authenticated using (is_teacher());
create policy owner_write on teachers for all to authenticated using (is_teacher_owner()) with check (is_teacher_owner());

-- 새 링크 만들기 → 열쇠를 한 번만 돌려줌
create or replace function teacher_admin_link_new(p_name text, p_manage boolean default false, p_max int default 3)
returns text language plpgsql security definer set search_path = public as $$
declare tok text;
begin
  if not is_teacher_owner() then raise exception 'not_owner'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'no_name'; end if;
  tok := encode(extensions.gen_random_bytes(24), 'hex');
  insert into admin_links(name, token_hash, can_manage, max_devices)
    values (left(trim(p_name), 30), encode(extensions.digest(tok, 'sha256'), 'hex'), coalesce(p_manage, false), least(greatest(coalesce(p_max, 3), 1), 20));
  return tok;
end $$;

-- 링크 끄기: 그 링크로 들어온 기기 전부 바로 못 씀
create or replace function teacher_admin_link_off(p_id bigint) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_teacher_owner() then raise exception 'not_owner'; end if;
  update admin_links set revoked_at = coalesce(revoked_at, now()) where id = p_id;
  delete from teachers where link_id = p_id;
  get diagnostics n = row_count;
  return n;
end $$;

-- 다시 발급: 옛 링크 끄고 같은 이름·권한으로 새 링크
create or replace function teacher_admin_link_renew(p_id bigint) returns text
language plpgsql security definer set search_path = public as $$
declare l admin_links;
begin
  if not is_teacher_owner() then raise exception 'not_owner'; end if;
  select * into l from admin_links where id = p_id;
  if l.id is null then raise exception 'no_link'; end if;
  perform teacher_admin_link_off(p_id);
  return teacher_admin_link_new(l.name, l.can_manage, l.max_devices);
end $$;

-- 링크 목록(+ 들어온 기기 수)
create or replace function teacher_admin_links() returns table(id bigint, name text, can_manage boolean, max_devices int, devices int, created_at timestamptz, last_used timestamptz, mine boolean)
language sql stable security definer set search_path = public as $$
  select l.id, l.name, l.can_manage, l.max_devices,
         (select count(*)::int from teachers t where t.link_id = l.id),
         l.created_at, l.last_used,
         exists (select 1 from teachers t where t.link_id = l.id and t.user_id = auth.uid())
    from admin_links l
   where l.revoked_at is null and is_teacher_owner()
   order by l.created_at;
$$;

-- 링크로 들어오기: 지금 로그인된(보통 익명) 계정을 그 링크의 선생님으로 등록
-- 돌려주는 값: 'ok' / 'bad'(없거나 꺼진 링크) / 'full'(기기 수 넘음) / 'login'(로그인 안 됨)
create or replace function admin_link_claim(p_token text, p_device text default null) returns text
language plpgsql security definer set search_path = public as $$
declare l admin_links; me uuid := auth.uid();
begin
  if me is null then return 'login'; end if;
  if coalesce(p_token, '') !~ '^[0-9a-f]{48}$' then return 'bad'; end if;
  select * into l from admin_links where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and revoked_at is null for update;
  if l.id is null then return 'bad'; end if;
  if exists (select 1 from teachers where user_id = me) then
    update admin_links set last_used = now() where id = l.id; return 'ok';
  end if;
  if (select count(*) from teachers where link_id = l.id) >= l.max_devices then return 'full'; end if;
  insert into teachers(user_id, link_id, device) values (me, l.id, left(p_device, 60));
  update admin_links set last_used = now() where id = l.id;
  return 'ok';
end $$;

revoke all on function is_teacher_owner(), teacher_admin_link_new(text,boolean,int), teacher_admin_link_off(bigint), teacher_admin_link_renew(bigint), teacher_admin_links(), admin_link_claim(text,text) from public, anon;
grant execute on function is_teacher(), is_teacher_owner(), teacher_admin_link_new(text,boolean,int), teacher_admin_link_off(bigint), teacher_admin_link_renew(bigint), teacher_admin_links(), admin_link_claim(text,text) to authenticated;
