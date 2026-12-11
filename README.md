# S과학수학학원 수강생 홈

통합과학 수강생 전용 홈페이지와 학생 관리 화면이에요.

- `web/index.html` 학생 화면: 반 고르기 → 반 비밀번호 → 이름 고르기로 들어가요. 출석, 수업 영상 복습, 과제 제출, 질문게시판, 자료실, 내 성적.
- `web/teacher.html` 선생님 화면: 출결표(지각 자동 판단, 결석 한 번에 처리), 과제 제출 현황, 성적 붙여넣기, 질문 답변, 영상·자료 올리기, 학생 명단과 반 비밀번호.
- `supabase/schema.sql` 데이터베이스. 학생은 표에 직접 접근할 수 없고 정해진 함수로만 움직여요.

`web/config.js` 가 비어 있으면 예시 데이터로 움직이는 시안 모드가 돼요.

## 처음 한 번 설정

1. **Supabase 프로젝트 만들기**: supabase.com 에 GitHub로 가입 → New project (지역: Northeast Asia (Seoul)).
2. **데이터베이스 만들기**: 왼쪽 SQL Editor → `supabase/schema.sql` 내용을 전부 붙여 넣고 Run.
3. **선생님 계정 만들기**: Authentication → Users → Add user (이메일, 비밀번호, Auto Confirm 체크).
   그다음 SQL Editor 에서 아래를 Run (이메일만 바꿔서):
   ```sql
   insert into teachers(user_id) select id from auth.users where email = '선생님이메일';
   ```
4. **연결 정보 넣기**: Project Settings → API 에서 Project URL 과 anon public 키를 복사해 `web/config.js` 에 넣기.
5. **사이트 올리기**: vercel.com 에 GitHub로 가입 → Add New Project → 이 저장소 Import → Deploy. 설정은 `vercel.json` 이 알아서 해요.
6. 선생님 화면에서 반마다 비밀번호를 바꾸고(처음은 모두 1234), 학생 이름을 넣으면 끝.

## 숙제장 (03_homework.sql)

SQL Editor 에서 `supabase/03_homework.sql` 을 한 번 Run 하면 선생님 화면에 '숙제장' 칸이 생겨요.

- 수업 끝날 때 숙제를 한 줄 적어요. 마감은 다음 수업 날이 자동으로 들어가요. 단원과 문항 수는 적고 싶을 때만.
- 학생은 '다 했어요/조금 했어요'를 누르고, 채점한 숙제를 돌려받으면 틀린 번호를 직접 눌러요.
- 선생님은 검사할 때 '모두 다 함'을 누르고 안 한 학생만 고르면 돼요. 선생님이 누른 건 학생이 못 바꿔요.
- 선생님이 숙제를 안 적었으면 학생이 대신 적어 둘 수 있고, 선생님 화면에 '학생이 적음'으로 보여요.
- 틀린 번호가 쌓이면 학생별 약한 단원이 나와요(학생 화면 '내 성적'에도 단원별 정답률).
- 정답 글(1-③ 2-① 또는 3 1 4 2)을 넣으면 학생이 자기 답을 넣는 순간 번호별 O/X가 나오고 틀린 번호가 저절로 기록돼요. 한 번 내면 다시 못 내요.
- 정답 사진(교재 해설)을 올려 두면 학생이 푼 숙제 사진을 낸 뒤에만 보여요.
- 여러 학생이 틀린 문항은 '자주 틀리는 문항' 표에 모여요.
- 개설 강좌(반)는 '학생·반 설정'에서 추가, 이름 바꾸기, 닫기를 할 수 있어요.

## 사진 채점 (무료 Gemini 키)

학생이 푼 페이지를 찍으면 답을 읽어 바로 O/X를 보여 주고, 선생님이 교재 해설을 찍으면 정답 글을 채워 줘요. 읽는 일은 Google Gemini 무료 API가 하고, 채점(정답과 비교)은 데이터베이스가 해요. 정답은 학생 화면으로 넘어가지 않아요.

1. aistudio.google.com 에 구글 계정으로 들어가 **Get API key → Create API key** 로 키를 만들어요.
2. vercel.com → s-science-student-home → Settings → Environment Variables 에 이름 `GEMINI_API_KEY`, 값에 키를 넣고 저장해요.
3. Deployments 에서 맨 위 배포를 Redeploy 해요.

키가 없으면 사진 칸을 눌러도 '직접 쳐 주세요' 안내가 나오고, 한 줄 입력 채점은 그대로 돼요. 무료 한도는 AI Studio 의 Rate limit 화면에서 볼 수 있어요. 무료로 쓰면 구글이 보낸 사진을 서비스 개선에 쓸 수 있으니 학생 이름이 나오지 않게 찍게 해 주세요. 모델은 `GEMINI_MODEL` 로 바꿀 수 있어요(기본 gemini-flash-latest).

## 영상 올리는 법

유튜브에 영상을 **일부 공개**로 올리고, 선생님 화면 → 영상·자료 올리기에 링크를 붙여 넣어요. 학생 화면에서 바로 재생돼요.
