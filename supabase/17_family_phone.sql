-- 17 형제 학부모 한 링크로 · 휴대폰 잃어버리거나 바꿀 때
--  * 형제를 묶으면 학부모 화면 위에 형제 이름이 나와 눌러서 바꿔 보고, 한 번 켠 알림으로 형제 알림도 다 받아요.
--  * 학생 휴대폰을 잃어버리면 '로그인 모두 끊기', 학부모 휴대폰을 잃어버리면 '학부모 링크 새로 만들기'.
--    (학생은 새 휴대폰에서 반·비밀번호·이름으로 다시 들어오면 기록이 그대로예요.)
-- 16_plan_alerts.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table students add column if not exists family uuid;
create index if not exists students_family on students(family) where family is not null;

-- 형제 묶기: 둘 중 한 명이 이미 다른 형제와 묶여 있으면 그 묶음에 같이 넣어요
create or replace function teacher_family_link(p_a bigint, p_b bigint) returns void
language plpgsql security definer set search_path = public as $$
declare fa uuid; fb uuid; f uuid;
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  if p_a = p_b then return; end if;
  select family into fa from students where id = p_a; select family into fb from students where id = p_b;
  f := coalesce(fa, fb, gen_random_uuid());
  update students set family = f where id in (p_a, p_b) or (family is not null and family in (fa, fb));
end $$;

create or replace function teacher_family_unlink(p_sid bigint) returns void
language plpgsql security definer set search_path = public as $$
declare f uuid;
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  select family into f from students where id = p_sid;
  update students set family = null where id = p_sid;
  -- 혼자 남으면 묶음을 없애요
  if (select count(*) from students where family = f) < 2 then update students set family = null where family = f; end if;
end $$;

-- 학생 휴대폰을 잃어버렸을 때: 그 학생의 로그인을 모두 끊어요 (기록은 그대로)
create or replace function teacher_student_logout(p_sid bigint) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  delete from sessions where student_id = p_sid;
  get diagnostics n = row_count;
  return n;
end $$;

-- 학부모 휴대폰을 잃어버렸을 때: 링크를 새로 만들어 옛 링크는 막고, 옛 휴대폰 알림도 끊어요
create or replace function teacher_new_parent_key(p_sid bigint) returns uuid
language plpgsql security definer set search_path = public as $$
declare k uuid := gen_random_uuid();
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  update students set parent_key = k where id = p_sid;
  delete from push_subs where student_id = p_sid;
  return k;
end $$;

-- 학부모 화면: 형제 목록 (혼자면 빈 목록)
create or replace function parent_siblings(p_key uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'class', c.name, 'key', x.parent_key, 'me', x.parent_key = p_key) order by x.name), '[]')
    from students me join students x on x.family = me.family and x.active join classes c on c.id = x.class_id
   where me.parent_key = p_key and me.active and me.family is not null
     and (select count(*) from students y where y.family = me.family and y.active) > 1;
$$;

-- 알림 보내기: 형제 중 누구 링크로 알림을 켰든 형제 알림을 다 받아요
create or replace function _push_take(p_sid bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  with t as (
    update outbox o set sent_at = now()
     where o.sent_at is null and o.made_at > now() - interval '2 days' and (p_sid is null or o.student_id = p_sid)
    returning o.*)
  select coalesce(jsonb_agg(jsonb_build_object('title', t.title, 'body', t.body, 'url', t.url,
           'subs', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', p.endpoint, 'keys', jsonb_build_object('p256dh', p.p256dh, 'auth', p.auth))), '[]')
                    from push_subs p where p.student_id = t.student_id
                       or p.student_id in (select x.id from students x join students y on y.id = t.student_id
                                            where y.family is not null and x.family = y.family)))), '[]')
    into out from t;
  return out;
end $$;

grant execute on function teacher_family_link(bigint, bigint), teacher_family_unlink(bigint), teacher_student_logout(bigint), teacher_new_parent_key(bigint) to authenticated;
grant execute on function parent_siblings(uuid) to anon, authenticated;
