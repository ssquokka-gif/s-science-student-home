-- 15 틀린 문제 모아 보기 + 학부모 공지 한 번에 보내기
--  * lesson_solved: 선생님이 '수업에서 풀었어요'를 누른 문제. 그 뒤에 또 틀린 학생이 생기면 다시 목록에 올라와요.
--  * notices: 학부모 공지. 보내면 고른 반 학부모님 휴대폰으로 알림이 가고, 학부모 화면 맨 위에 2주 동안 보여요.
-- 14_missed_day.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

create table if not exists lesson_solved (
  id        bigint generated always as identity primary key,
  class_id  bigint not null references classes(id) on delete cascade,
  book_id   bigint not null references books(id) on delete cascade,
  page      int,
  num       text not null,
  solved_at timestamptz not null default now()
);
create unique index if not exists lesson_solved_one on lesson_solved(class_id, book_id, coalesce(page, -1), num);

create table if not exists notices (
  id       bigint generated always as identity primary key,
  class_id bigint references classes(id) on delete cascade,   -- 비어 있으면 모든 반
  title    text not null check (length(title) between 1 and 60),
  body     text not null check (length(body) between 1 and 1000),
  made_at  timestamptz not null default now()
);
create index if not exists notices_recent on notices(made_at desc);

do $$
declare t text;
begin
  foreach t in array array['lesson_solved','notices'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists teacher_all on %I', t);
    execute format('create policy teacher_all on %I for all to authenticated using (is_teacher()) with check (is_teacher())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to authenticated;

-- 선생님: 공지 보내기. p_classes 가 비어 있으면 모든 반(열린 반)에 보내요. 알림을 받을 학생 수를 돌려줘요.
create or replace function teacher_notice(p_classes bigint[], p_title text, p_body text) returns int
language plpgsql security definer set search_path = public as $$
declare n int; t text := left(trim(coalesce(p_title, '')), 60); b text := left(trim(coalesce(p_body, '')), 1000);
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  if t = '' or b = '' then raise exception 'empty'; end if;
  if coalesce(cardinality(p_classes), 0) = 0 then
    insert into notices(class_id, title, body) values (null, t, b);
  else
    insert into notices(class_id, title, body) select unnest(p_classes), t, b;
  end if;
  insert into outbox(student_id, title, body, url)
  select s.id, '[공지] ' || t, left(b, 120), '/parent?k=' || s.parent_key
    from students s join classes c on c.id = s.class_id
   where s.active and c.active is not false
     and (coalesce(cardinality(p_classes), 0) = 0 or s.class_id = any(p_classes));
  get diagnostics n = row_count;
  return n;
end $$;

-- 학부모: 최근 2주 공지 (우리 아이 반 + 모든 반)
create or replace function parent_notices(p_key uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('title', x.title, 'body', x.body, 'at', x.made_at) order by x.made_at desc), '[]')
    from (select * from (select distinct on (n.title, n.body) n.title, n.body, n.made_at
                           from notices n join students s on s.parent_key = p_key and s.active
                          where (n.class_id is null or n.class_id = s.class_id) and n.made_at > now() - interval '14 days'
                          order by n.title, n.body, n.made_at desc) d
           order by d.made_at desc limit 5) x;
$$;

grant execute on function parent_notices(uuid) to anon, authenticated;
grant execute on function teacher_notice(bigint[], text, text) to authenticated;
