-- 34 주간 테스트 성적표: 점수 · 반 평균 · 석차 · 점수 분포 · 성적 추이
--  * 선생님이 '성적' 탭에서 점수를 넣고, 확인한 뒤 '공개하고 알리기'를 누르면 학생·학부모 화면에 보여요.
--  * 학생·학부모에게는 자기 점수와 반 전체 통계(평균·석차·분포)만 보여요. 다른 학생의 점수·이름은 안 보여요.
--  * 33_nightly.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요. (tests·scores 표는 처음부터 있었어요)

-- 학생·학부모에게 공개한 때 (비어 있으면 선생님만 봄). 처음 실행할 때 이미 있던 예전 시험은 그대로 보이게 공개로 둬요.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'tests' and column_name = 'notified_at') then
    alter table tests add column notified_at timestamptz;
    update tests set notified_at = now();
  end if;
end $$;

-- 학생 한 명의 공개된 주간 테스트들 (최근 12회)
create or replace function _test_report(sid bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x.j order by x.day, x.id), '[]') from (
    select t.id, t.day, jsonb_build_object(
      'id', t.id, 'name', t.name, 'day', t.day, 'score', sc.score,
      'avg',  (select round(avg(a.score), 1) from scores a where a.test_id = t.id),
      'n',    (select count(*) from scores a where a.test_id = t.id),
      'rank', (select count(*) + 1 from scores a where a.test_id = t.id and a.score > sc.score),
      'top',  (select max(a.score) from scores a where a.test_id = t.id),
      'dist', (select jsonb_build_array(count(*) filter (where a.score < 50), count(*) filter (where a.score >= 50 and a.score < 70),
                      count(*) filter (where a.score >= 70 and a.score < 90), count(*) filter (where a.score >= 90 and a.score < 100),
                      count(*) filter (where a.score >= 100)) from scores a where a.test_id = t.id)) j
      from scores sc join tests t on t.id = sc.test_id
     where sc.student_id = sid and t.notified_at is not null
     order by t.day desc, t.id desc limit 12) x;
$$;

create or replace function student_tests(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select _test_report(_sid(p_token));
$$;

create or replace function parent_tests(p_key uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select _test_report(s.id) from students s where s.parent_key = p_key and s.active), '[]'::jsonb);
$$;

-- 선생님: 시험 점수를 공개하고 학부모님께 알림 보내기. 알림을 받을 학생 수를 돌려줘요. (한 시험에 한 번만 알림)
create or replace function teacher_test_publish(p_test bigint, p_notify boolean) returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; first_time boolean; tn text;
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  select (notified_at is null), name into first_time, tn from tests where id = p_test;
  if tn is null then raise exception 'not_found'; end if;
  update tests set notified_at = coalesce(notified_at, now()) where id = p_test;
  if first_time and p_notify then
    insert into outbox(student_id, title, body, url)
    select s.id, '[' || tn || '] 성적이 올라왔어요', '점수와 반 석차, 성적 추이를 확인해 보세요.', '/parent?k=' || s.parent_key
      from scores sc join students s on s.id = sc.student_id
     where sc.test_id = p_test and s.active;
    get diagnostics n = row_count;
  end if;
  return n;
end $$;

-- 선생님: 공개 취소 (점수를 고칠 때)
create or replace function teacher_test_unpublish(p_test bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_teacher() then raise exception 'not_teacher'; end if;
  update tests set notified_at = null where id = p_test;
end $$;

grant execute on function student_tests(uuid), parent_tests(uuid) to anon, authenticated;
grant execute on function teacher_test_publish(bigint, boolean), teacher_test_unpublish(bigint) to authenticated;
revoke execute on function _test_report(bigint) from public, anon, authenticated;
grant select, insert, update, delete on tests, scores to authenticated;

-- 학생 홈에 들어 있던 점수 목록도 공개된 것만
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
                  from scores sc join tests t on t.id = sc.test_id where sc.student_id = sid and t.notified_at is not null), '[]')
  ) into result;
  return result;
end $$;
