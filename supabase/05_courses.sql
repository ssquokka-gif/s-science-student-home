-- 개설 강좌대로 반 바꾸기 (블로그 개설 강좌 표 기준). 03_homework.sql 다음에 실행
-- 고1반은 이미 학생이 있어서 이름만 '통합과학1'로 바꿈 (학생·비밀번호 그대로)
update classes set name = '통합과학1', sort = 2 where name = '고1반';

-- 예전 반은 지우지 않고 숨김 (학생 화면에 안 보임, 되돌리려면 active = true)
update classes set active = false where name in ('중1반','중2반','중3반','고2반','고3반');

-- 새 강좌 (처음 비밀번호 1234, 선생님 화면에서 바꾸기)
insert into classes(name, pw_hash, sort)
select v.name, extensions.crypt('1234', extensions.gen_salt('bf')), v.sort
from (values ('중등 과학',1), ('화학',3), ('생명과학',4),
             ('물질과 에너지',5), ('화학 반응의 세계',6), ('세포와 물질대사',7)) as v(name, sort)
on conflict (name) do nothing;

select name, sort, active, (select count(*) from students s where s.class_id = classes.id) as n from classes order by active desc, sort;
