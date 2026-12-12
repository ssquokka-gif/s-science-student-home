-- 11 틀린 문제 한 번 고쳐 찍기 + '다시 풀었어요' 자동 표시
-- 10_lesson_pages.sql 다음에 한 번 실행하세요. 다시 실행해도 괜찮아요.

alter table photo_grades add column if not exists fix_mine  text;          -- 고쳐서 다시 찍은 답
alter table photo_grades add column if not exists fix_ok    boolean;       -- 고친 답이 맞았는지 (null = 못 읽음·판단 전)
alter table photo_grades add column if not exists fix_at    timestamptz;   -- 고친 때. 한 번만 고칠 수 있어요
alter table photo_grades add column if not exists fix_judge text;          -- 'wait' 이면 AI가 뜻을 비교하는 중

-- 학생: 틀린 문제를 고쳐서 다시 찍은 사진의 답으로 한 번만 다시 채점
create or replace function student_photo_fix(p_token uuid, p_book bigint, p_hw bigint, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); it jsonb; pg int; n text; sec text; v_mine text; ai text; k text; kk text; v_ok boolean; v_jd text;
  prev photo_grades; out jsonb := '[]'; need jsonb := '[]'; judge jsonb := '[]';
begin
  for it in select x from jsonb_array_elements(coalesce(p_items, '[]')) x limit 80 loop
    n := left(_qn(it->>'num'), 20); if n is null then continue; end if;
    pg := case when (it->>'page') ~ '^\d{1,4}$' then (it->>'page')::int end;
    sec := nullif(left(trim(it->>'section'), 100), '');
    v_mine := nullif(left(trim(it->>'mine'), 300), ''); ai := nullif(left(trim(it->>'ai'), 300), '');
    -- 처음에 틀린 문제만 고칠 수 있어요
    select * into prev from photo_grades g where g.student_id = sid and g.book_id = p_book and g.num = n and g.ok = false
      and coalesce(g.page, -1) = coalesce(pg, -1) and (pg is not null or coalesce(g.section, '') = coalesce(sec, ''));
    if not found then continue; end if;
    if prev.fix_at is not null then
      out := out || jsonb_build_object('page', pg, 'num', it->>'num', 'mine', prev.fix_mine, 'ok', prev.fix_ok, 'again', true); continue;
    end if;
    k := null; kk := null;
    -- 정답표에서 찾기: 본문 쪽 범위 안 → 시작 쪽만 적힌 정답은 3쪽까지 → 쪽 표시 없는 정답은 단원 이름으로
    select a.answer, a.kind into k, kk from answer_bank a
     where a.book_id = p_book and a.num = n and (
           (pg is not null and a.page_from is not null and pg between a.page_from and coalesce(a.page_to, a.page_from + 3))
        or (a.page_from is null and sec is not null and a.section is not null and length(_sq(a.section)) > 1
            and (strpos(_sq(sec), _sq(a.section)) > 0 or strpos(_sq(a.section), _sq(sec)) > 0)))
     order by coalesce(a.page_to is not null and pg between a.page_from and a.page_to, false) desc, a.page_from desc nulls last, a.id
     limit 1;
    if k is null and ai is not null then k := ai; end if;
    if k is null then need := need || jsonb_build_object('page', pg, 'section', sec, 'num', it->>'num', 'mine', v_mine); continue; end if;
    v_jd := null;
    if _na(v_mine) is null then v_ok := null;
    elsif _na(v_mine) = _na(k) then v_ok := true;
    elsif _na(k) ~ '^[1-9ㄱ-ㅎ]+$' or _na(v_mine) ~ '^[1-9]+$' and _na(k) ~ '^[1-9]+$' then v_ok := false;
    else v_ok := null; v_jd := 'wait';
    end if;
    update photo_grades set fix_mine = v_mine, fix_ok = v_ok, fix_at = now(), fix_judge = v_jd where id = prev.id;
    if v_jd = 'wait' then
      judge := judge || jsonb_build_object('id', prev.id, 'num', it->>'num', 'mine', v_mine, 'key', k, 'essay', coalesce(kk = 'essay', length(k) > 20));
    else
      out := out || jsonb_build_object('page', pg, 'num', it->>'num', 'mine', v_mine, 'ok', v_ok);
    end if;
  end loop;
  return jsonb_build_object('results', out, 'need', need, 'judge', judge);
end $$;

create or replace function student_photo_fix_judge(p_token uuid, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid bigint := _sid(p_token); it jsonb; r photo_grades; out jsonb := '[]';
begin
  for it in select x from jsonb_array_elements(coalesce(p_items, '[]')) x limit 80 loop
    update photo_grades set fix_ok = case when it->>'v' in ('o','x') then it->>'v' = 'o' end, fix_judge = 'ai'
     where id = (it->>'id')::bigint and student_id = sid and fix_judge = 'wait' returning * into r;
    if found then out := out || jsonb_build_object('page', r.page, 'num', r.num, 'mine', r.fix_mine, 'ok', r.fix_ok); end if;
  end loop;
  return out;
end $$;

-- 학생: 고친 결과 목록 (숙제장에 보여 줘요)
create or replace function student_fixes(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('hw', g.homework_id, 'book', g.book_id, 'page', g.page, 'num', g.num, 'ok', g.fix_ok, 'mine', g.fix_mine)), '[]')
    from photo_grades g where g.student_id = _sid(p_token) and g.fix_at is not null and g.at > now() - interval '120 days';
$$;

create or replace function parent_report(p_key uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint; cid bigint; today date := _kst_day(); rep daily_reports; hw homeworks; nx homeworks; sc jsonb; prev jsonb; avg_rate int; out jsonb;
begin
  select id, class_id into sid, cid from students where parent_key = p_key and active;
  if sid is null then raise exception 'no_student'; end if;
  select * into rep from daily_reports where class_id = cid and sent_at is not null and day > today - 21 order by day desc limit 1;
  if rep.day is not null then
    select h.* into hw from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = sid
     where h.class_id = cid and k.wrong is not null and h.given_on < rep.day and coalesce(h.due, rep.day) <= rep.day
     order by h.due desc nulls last, h.given_on desc, h.id desc limit 1;
    if hw.id is not null then
      sc := _hw_score(hw.id, sid);
      select round(avg((_hw_score(hw.id, k.student_id)->>'rate')::numeric)) into avg_rate from hw_checks k where k.homework_id = hw.id and k.wrong is not null;
      select _hw_score(h.id, sid) into prev from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = sid
       where h.class_id = cid and k.wrong is not null and (h.given_on, h.id) < (hw.given_on, hw.id) order by h.given_on desc, h.id desc limit 1;
    end if;
    select * into nx from homeworks where class_id = cid and by_student is null and given_on = rep.day order by id desc limit 1;
  end if;
  out := jsonb_build_object(
    'me', (select jsonb_build_object('name', s.name, 'class', c.name) from students s join classes c on c.id = s.class_id where s.id = sid),
    'today', today,
    'arrive', (select jsonb_build_object('status', a.status, 'at', to_char(a.at at time zone 'Asia/Seoul', 'HH24:MI')) from attendance a where a.student_id = sid and a.day = today),
    'start', to_char(_lesson_start(sid, today), 'HH24:MI'),
    'report', case when rep.day is null then null else jsonb_build_object(
      'day', rep.day, 'summary', rep.summary,
      'arrive', (select jsonb_build_object('status', a.status, 'at', to_char(a.at at time zone 'Asia/Seoul', 'HH24:MI')) from attendance a where a.student_id = sid and a.day = rep.day),
      'hw', case when hw.id is null then null else jsonb_build_object('what', hw.what, 'unit', hw.unit, 'score', sc, 'avg', avg_rate, 'prev', prev->'rate',
              'status', (select status from hw_checks where homework_id = hw.id and student_id = sid),
              'book', (select b.title from books b where b.id = hw.book_id),
              'detail', (select coalesce(jsonb_agg(jsonb_build_object('num', g.num, 'section', g.section, 'page', g.page, 'book', b.title, 'fixed', g.fix_ok)
                                  order by b.title, g.page nulls last, length(g.num), g.num), '[]')
                         from photo_grades g left join books b on b.id = g.book_id
                        where g.homework_id = hw.id and g.student_id = sid and g.ok = false)) end,
      'next', case when nx.id is null then null else jsonb_build_object('what', nx.what, 'due', nx.due, 'unit', nx.unit) end) end,
    'trend', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'rate', r) order by d), '[]') from (
              select coalesce(h.due, h.given_on) d, (_hw_score(h.id, sid)->>'rate')::int r
                from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = sid
               where h.class_id = cid and k.wrong is not null order by h.given_on desc, h.id desc limit 8) x where r is not null),
    'units', (select coalesce(jsonb_agg(jsonb_build_object('unit', u, 'rate', r, 'n', n) order by r desc), '[]') from (
              select u, round(100.0 * sum(ok) / sum(n))::int r, sum(n)::int n from (
                select g.section u, count(*) filter (where g.ok) ok, count(*) n from photo_grades g
                 where g.student_id = sid and g.ok is not null and g.section is not null and g.at > now() - interval '60 days' group by g.section
                union all
                select h.unit, sum(greatest(h.items - cardinality(k.wrong), 0)), sum(h.items) from hw_checks k join homeworks h on h.id = k.homework_id
                 where k.student_id = sid and k.wrong is not null and h.items is not null and h.unit is not null and h.given_on > today - 60
                   and not exists (select 1 from photo_grades g where g.homework_id = h.id and g.student_id = sid) group by h.unit) z
              group by u having sum(n) >= 3) y),
    'att', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'status', status, 'at', at) order by day), '[]') from (
              select a.day, a.status, to_char(a.at at time zone 'Asia/Seoul', 'HH24:MI') at from attendance a where a.student_id = sid order by a.day desc limit 8) x),
    'month', jsonb_build_object(
      'att', (select count(*) filter (where status <> 'x') from attendance where student_id = sid and day > today - 30),
      'lessons', (select count(*) from attendance where student_id = sid and day > today - 30),
      'hwdone', (select count(*) from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = sid where h.class_id = cid and h.by_student is null and h.given_on > today - 30 and k.status in ('done','part')),
      'hwall', (select count(*) from homeworks h where h.class_id = cid and h.by_student is null and h.given_on > today - 30 and coalesce(h.due, h.given_on) <= today)));
  return out;
end $$;


create or replace function parent_extra(p_key uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare sid bigint; cid bigint; today date := _kst_day(); now_t time := (now() at time zone 'Asia/Seoul')::time;
        d date; st time; nd date; ns time; redo jsonb;
begin
  select id, class_id into sid, cid from students where parent_key = p_key and active;
  if sid is null then raise exception 'no_student'; end if;
  -- 다음 수업: 오늘 수업이 아직 안 끝났으면 오늘, 아니면 3주 안에서 가장 가까운 날
  for i in 0..21 loop
    d := today + i; st := _lesson_start(sid, d);
    if st is not null and (i > 0 or now_t < st + interval '90 minutes') then nd := d; ns := st; exit; end if;
  end loop;
  -- 최근 30일 동안 틀린 문제가 있었던 숙제 가운데 다시 푼 것
  -- 다시 풀기: 학생이 마지막으로 사진을 찍고(고친 사진 포함) 5~7분 뒤 저절로 '다시 풀었어요' (숙제마다 정해진 무작위 시간)
  select jsonb_build_object(
           'all', count(*), 'done', count(*) filter (where x.done),
           'fixed', coalesce(sum(x.fixed), 0), 'tried', coalesce(sum(x.tried), 0),
           'last', (array_agg(jsonb_build_object('what', x.what, 'done', x.done, 'w', x.w) order by x.given_on desc, x.id desc))[1])
    into redo
    from (select h.id, h.what, h.given_on, (_hw_score(h.id, sid)->>'w')::int w,
                 (k.redo_at is not null and k.redo_at <= now())
                 or coalesce((select greatest(max(g.at), max(g.fix_at)) from photo_grades g where g.homework_id = h.id and g.student_id = sid)
                             + interval '5 minutes' + (abs(hashtext(h.id::text || '-' || sid::text)) % 121) * interval '1 second' <= now(), false) done,
                 (select count(*) from photo_grades g where g.homework_id = h.id and g.student_id = sid and g.fix_ok) fixed,
                 (select count(*) from photo_grades g where g.homework_id = h.id and g.student_id = sid and g.fix_at is not null) tried
            from homeworks h join hw_checks k on k.homework_id = h.id and k.student_id = sid
           where h.class_id = cid and h.given_on > today - 30 and k.wrong is not null) x
   where x.w > 0;
  return jsonb_build_object(
    'next_lesson', case when nd is null then null else jsonb_build_object('day', nd, 'start', to_char(ns, 'HH24:MI')) end,
    'redo', redo,
    'pages', (select r.pages from daily_reports r where r.class_id = cid and r.sent_at is not null and r.day > today - 21 order by r.day desc limit 1),
    'exams', (select coalesce(jsonb_agg(jsonb_build_object('name', e.name, 'day', e.day, 'range', e.range) order by e.day), '[]')
                from (select * from exams where class_id = cid and day >= today order by day limit 3) e));
end $$;


grant execute on function student_photo_fix(uuid,bigint,bigint,jsonb), student_photo_fix_judge(uuid,jsonb), student_fixes(uuid), parent_report(uuid), parent_extra(uuid) to anon, authenticated;
