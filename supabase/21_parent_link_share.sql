-- 21 학생이 부모님께 리포트 링크 보내기
--  선생님은 반 링크만 보내요. 학생이 자기 화면의 '부모님께 보내기'로 자기 부모님 링크(/parent?k=...)를 카톡으로 보내요.
--  학생 자기 것만 받아요(로그인 토큰으로 확인). 다시 실행해도 괜찮아요.
create or replace function student_parent_link(p_token uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select parent_key from students where id = _sid(p_token);
$$;
revoke all on function student_parent_link(uuid) from public;
grant execute on function student_parent_link(uuid) to anon, authenticated;
