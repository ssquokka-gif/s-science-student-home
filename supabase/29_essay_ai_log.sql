-- 29 서술형 AI 채점 기록: AI가 정한 결과(ai_v)를 따로 남겨 선생님이 바꾼 것과 비교해 실제 정확도를 재요.
--  * AI가 확신 못 한 문항도 '생각'(ai_note)을 남겨 선생님이 빨리 볼 수 있게 해요. 학생 화면에는 안 나가요.
-- 28_essay_ai.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table photo_grades add column if not exists ai_v text;   -- AI가 정한 결과 'o' | 'x' (선생님이 바꿔도 그대로 남아요)

create or replace function student_essay_judge(p_token uuid, p_items jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); it jsonb; n int := 0;
begin
  for it in select x from jsonb_array_elements(coalesce(p_items, '[]')) x limit 80 loop
    if it->>'v' in ('o', 'x') then
      update photo_grades set judge = 'essay_' || (it->>'v'), ai_v = it->>'v', mine = coalesce(nullif(left(trim(it->>'read'), 200), ''), mine), ai_note = left(it->>'why', 200)
       where id = (it->>'id')::bigint and student_id = sid and judge = 'check' and at > now() - interval '30 minutes';
      if found then n := n + 1; end if;
    elsif coalesce(it->>'why', '') <> '' then   -- 확신 못 함: 선생님 확인으로 두고 생각만 적어요
      update photo_grades set ai_note = left(it->>'why', 200), mine = coalesce(mine, nullif(left(trim(it->>'read'), 200), ''))
       where id = (it->>'id')::bigint and student_id = sid and judge = 'check' and at > now() - interval '30 minutes';
    end if;
  end loop;
  return n;
end $$;

-- 선생님용: AI 채점 정확도 (선생님이 O/X를 바꾼 것 = AI가 틀린 것)
create or replace view essay_ai_stats with (security_invoker = true) as
  select count(*) filter (where ai_v is not null) ai_graded,
         count(*) filter (where ai_v is not null and judge is distinct from 'essay_' || ai_v) teacher_changed,
         count(*) filter (where judge = 'check' and ai_note is not null) left_to_teacher
    from photo_grades;
