-- 선생님 폰 알림: 밤마다 서버가 '내일 수업 전 할 일'을 선생님 폰으로 보내요.
-- 선생님 폰에서 '설정' 탭 > '내 폰 알림 켜기'를 누르면 이 표에 폰이 등록돼요. (한 번만 실행)
create table if not exists teacher_push_subs (
  id         bigint generated always as identity primary key,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
alter table teacher_push_subs enable row level security;   -- 정책을 만들지 않아요: 아래 함수와 서버 비밀 키만 손댈 수 있어요

create or replace function teacher_push_subscribe(p_sub jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  if coalesce(p_sub->>'endpoint', '') !~ '^https://' then raise exception 'bad_sub'; end if;
  if (select count(*) from teacher_push_subs) >= 6 then
    delete from teacher_push_subs where id = (select id from teacher_push_subs order by created_at limit 1);
  end if;
  insert into teacher_push_subs(endpoint, p256dh, auth)
  values (left(p_sub->>'endpoint', 1000), left(p_sub->'keys'->>'p256dh', 200), left(p_sub->'keys'->>'auth', 100))
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create or replace function teacher_push_off(p_endpoint text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  delete from teacher_push_subs where endpoint = p_endpoint;
end $$;

revoke all on function teacher_push_subscribe(jsonb), teacher_push_off(text) from public, anon;
grant execute on function teacher_push_subscribe(jsonb), teacher_push_off(text) to authenticated;
