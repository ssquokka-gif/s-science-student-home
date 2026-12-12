-- 14 결석한 날 따라잡기
--  결석으로 기록된 날(최근 3주)의 배운 내용·나간 쪽·숙제·영상·자료를 학생 화면 맨 위에 모아 보여 줘요.
--  학생이 '다 확인했어요'를 누르면 그날 묶음은 사라져요.
-- 13_photo_pages.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table attendance add column if not exists caught_up timestamptz;   -- 학생이 결석한 날 내용을 확인한 때

create or replace function student_missed(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint := _sid(p_token); cid bigint; today date := _kst_day();
begin
  select class_id into cid from students where id = sid;
  return coalesce((
    select jsonb_agg(x.j order by x.day desc) from (
      select a.day, jsonb_build_object(
        'day', a.day,
        'summary', r.summary,
        'pages', r.pages,
        'hw', coalesce((select jsonb_agg(jsonb_build_object('what', h.what, 'due', h.due) order by h.id)
                          from homeworks h where h.class_id = cid and h.given_on = a.day), '[]'),
        'videos', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'title', v.title) order by v.id)
                              from videos v where v.class_id = cid and v.kind = 'lesson'
                               and (v.created_at at time zone 'Asia/Seoul')::date between a.day and a.day + 1), '[]'),
        'materials', coalesce((select jsonb_agg(jsonb_build_object('title', m.title) order by m.id)
                                 from materials m where (m.class_id = cid or m.class_id is null)
                                  and (m.created_at at time zone 'Asia/Seoul')::date between a.day and a.day + 1), '[]')) j
        from attendance a
        left join daily_reports r on r.class_id = cid and r.day = a.day
       where a.student_id = sid and a.status = 'x' and a.caught_up is null and a.day > today - 21
       order by a.day desc limit 3) x), '[]');
end $$;

create or replace function student_missed_ok(p_token uuid, p_day date) returns void
language sql security definer set search_path = public as $$
  update attendance set caught_up = now() where student_id = _sid(p_token) and day = p_day and status = 'x';
$$;

grant execute on function student_missed(uuid), student_missed_ok(uuid, date) to anon, authenticated;
