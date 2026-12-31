// 실험·게임 목록. 새 것을 만들면 여기에 한 줄만 더하면 학생 화면 '실험·게임' 탭에 카드가 생겨요.
// href 가 없으면 '준비 중'으로 보여요. kind: 'exp' 실험실 / 'game' 게임 / 'quiz' 퀴즈
export const LAB = [
  { id: 'induction', kind: 'exp', title: '전자기 유도 실험실', desc: '자석을 움직여 코일의 극과 전류를 보고, 손잡이를 돌려 전구를 켜 봐요.', href: '/lab/induction.html' },
  { id: 'neutral', kind: 'exp', title: '중화 반응 실험실', desc: '뷰렛으로 한 방울씩 떨어뜨리며 이온을 세고, 산과 염기를 부어 언제 가장 뜨거운지 찾아요. 입체 실험.', href: '/lab/neutral.html' },
  { id: 'acid', kind: 'exp', title: '산과 염기의 세기 문제 그림', desc: '문제에 나오는 입자 그림·막대그래프·pH 표를 읽는 연습. 이온 수를 세어 강산부터 순서대로 맞히고, Ka를 구하고, 100배 묽혀 봐요. 고등학교.', href: '/lab/acid.html' },
  { id: 'titr', kind: 'exp', title: '중화 적정 곡선 실험실', desc: '뷰렛으로 용액을 넣으며 pH 곡선을 그려요. 강산·약산, 강염기·약염기마다 중화점 pH가 왜 다른지, 지시약은 어떻게 고르는지 봐요. 고등학교.', href: '/lab/titr.html' },
  { id: 'redox', kind: 'exp', title: '산화·환원 실험실', desc: '금속판을 담가 전자가 옮겨 가는 걸 보고, 산화 구리에서 산소를 떼어 붉은 구리를 만들어요. 입체 실험.', href: '/lab/redox.html' },
  { id: 'bigbang', kind: 'exp', title: '우주 초기 입자 실험실', desc: '빅뱅부터 38만 년까지 시간 막대를 밀며 쿼크, 양성자·중성자, 헬륨 원자핵, 원자가 차례로 생기는 걸 봐요. 통합과학1.', href: '/lab/bigbang.html' },
  { id: 'spectrum', kind: 'exp', title: '스펙트럼 탐정 실험실', desc: '연속·방출·흡수 스펙트럼을 프리즘으로 보고, 별 A·B의 검은 선으로 어떤 원소가 들었는지 찾아요. 통합과학1.', href: '/lab/spectrum.html' },
  { id: 'molecule', kind: 'exp', title: '분자 만들기 실험실', desc: '원자를 붙이면 전자쌍이 서로 밀어내 분자 모양이 잡히고, 전기음성도 차이로 극성이 정해져요. 입체 실험. 화학.', href: '/lab/molecule.html' },
  { id: 'atom', kind: 'exp', title: '원자 전자 배치 실험실', desc: '1~20번 원소의 전자를 껍질에 직접 채워 봐요.', href: '/lab/atom.html' },
  { id: 'fall', kind: 'exp', title: '자유 낙하 실험실', desc: '질량이 다른 공과 깃털을 떨어뜨려 속력 변화량을 재고, 수평으로 던진 물체와 비교해요. 입체 실험.', href: '/lab/fall.html' },
  { id: 'impulse', kind: 'exp', title: '충격량 실험실', desc: '수레를 밀어 힘×시간이 충격량임을 보고, 두 수레 충돌과 달걀 떨어뜨리기로 충돌 시간이 길면 힘이 작아지는 걸 확인해요. 고등학교 통합과학1. 입체 실험.', href: '/lab/impulse.html' },
  { id: 'geo', kind: 'game', title: '지질 시대 대탐험', desc: '지질 시대를 순서대로 맞히며 시대 표를 완성해요.', href: '/lab/geo.html' },
  { id: 'teach', kind: 'game', title: '내가 선생님: 중화 반응', desc: '마이크로 설명해 보세요. 정확하면 학생들이 끄덕끄덕, 틀리면 갸웃해요.', href: '/lab/teach.html' },
  { id: 'race', kind: 'game', title: '암기 레이싱', desc: '고1·고2 단원을 골라 맞는 짝 길로 달려요. 맞히면 부스터, 내 기록 유령과 겨뤄요.', href: '/lab/race.html' },
  { id: 'vein', kind: 'game', title: '혈관 런', desc: '중2 혈액 순환. 적혈구를 타고 심장·폐·온몸을 실제 순서대로 돌아요. 폐에서 산소를 받고 온몸에 내줘요.', href: '/lab/vein.html' },
  { id: 'immune', kind: 'game', title: '면역 서바이버', desc: '고2 생명과학 방어작용. 몰려오는 병원체를 버티면 B림프구·T림프구 동료가 와요. 같은 세균이 다시 오면 2차 면역반응!', href: '/lab/immune.html' },
  { id: 'hormone', kind: 'game', title: '호르몬 스위치', desc: '고2 생명과학 항상성 슈팅. 교재 몸 친구를 끌면 호르몬이 자동 발사! 포도당 떼·눈송이·물방울에 맞는 호르몬으로 톡 바꿔요. 단계 끝엔 보스.', href: '/lab/hormone.html' },
  { id: 'rush', kind: 'game', title: '원소 러시', desc: '정답 길로 달려요! 1~20번 원소를 외우며 레벨을 올려요.', href: '/lab/rush.html' },
  { id: 'periodic', kind: 'quiz', title: '주기율표 퀴즈', desc: '1~20번 원소를 외워 보는 퀴즈예요.', href: '/quiz/periodic' }
];
export const KIND = { exp: '실험실', game: '게임', quiz: '퀴즈' };
