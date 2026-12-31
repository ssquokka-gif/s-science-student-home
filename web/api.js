// 데이터 연결. config.js 에 Supabase 정보가 있으면 실제 데이터베이스, 없으면 예시 데이터(시안 모드).
import { parseRange, pickItems } from './range.js';
import { createClient } from './vendor/supabase.js';

const C = window.SS_CONFIG || {};
export const DEMO = !(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
export const sb = DEMO ? null : createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

// 옛 아이폰(iOS 15.4 전)에는 crypto.randomUUID 가 없어서 사진 올리기가 멈춰요
export const uid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const kdate = d => { if (!d) return ''; const x = new Date(d); return `${x.getMonth()+1}월 ${x.getDate()}일`; };
export const todayKST = () => new Date(Date.now() + 9*3600e3).toISOString().slice(0,10);
export function ytId(url){ const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/); return m ? m[1] : ''; }
export function toast(msg){ let t = document.getElementById('toast'); if(!t){ t = document.createElement('div'); t.id='toast'; t.className='toast'; t.setAttribute('role','status'); document.body.append(t); } t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(()=>t.classList.remove('on'), 2200); }
export function friendly(e){ const m = String(e?.message || e); if (m.includes('too_many_tries')) return '여러 번 틀려서 잠깐 막혔어요. 10분 뒤에 다시 해 주세요.'; if (m.includes('bad_link')) return '이 반 링크는 쓸 수 없어요. 선생님께 새 링크를 받아 주세요.'; if (m.includes('wrong_pin')) return '숫자가 맞지 않아요. 잊었으면 선생님께 \'숫자 지우기\'를 부탁해 주세요.'; if (m.includes('login_failed')) return '반, 비밀번호, 이름 중 하나가 맞지 않아요. 다시 확인하세요.'; if (m.includes('session_expired')) return '로그인이 끝났어요. 다시 들어와 주세요.'; if (m.includes('no_ai_key')) return '사진 채점이 아직 준비되지 않았어요. 선생님께 말해 주세요.'; if (m.includes('ai_quota')) return '오늘 무료 사진 채점 횟수가 다 찼어요. 오후 5시가 지나면 다시 찍을 수 있어요.'; if (m.includes('nothing_read')) return '답을 읽지 못했어요. 밝은 곳에서 페이지가 다 나오게 다시 찍어 주세요.'; if (m.includes('ai_')) return '사진을 읽지 못했어요. 다시 찍거나 선생님께 말해 주세요.'; if (m.includes('already_graded')) return '이미 채점한 숙제예요.'; if (m.includes('bad_code')) return '출석 번호가 맞지 않아요. 칠판의 번호를 다시 보고 넣어 주세요.'; if (m.includes('pick_book')) return '어떤 문제집인지 찾지 못했어요. 쪽 번호와 맨 아래 단원 이름이 보이게 다시 찍어 주세요.'; if (m.includes('no_book')) return '이 문제집은 아직 정답이 안 들어갔어요. 선생님께 말해 주세요.'; if (m.includes('too_many')) return '오늘은 숙제를 이미 여러 개 적었어요.'; if (m.includes('too_short')) return '숙제 내용을 조금 더 적어 주세요.'; if (m.includes('Invalid login')) return '이메일이나 비밀번호가 맞지 않아요.'; return '저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'; }

// ---------- 예시 데이터 (시안 모드) ----------
const demo = {
  classes: ['중등 과학','통합과학1','화학','생명과학','물질과 에너지','화학 반응의 세계','세포와 물질대사'],
  students: { '통합과학1': ['김하늘','박서준','이도윤','최유나','정민재'] },
  home: {
    me: { name: '김하늘', class: '통합과학1' }, checked: false, today: '18:00', redo: [], fixes: [],
    missed: [ { day: '2026-12-09', pages: '오투 통합과학 42~47쪽', summary: '원소의 주기적 성질: 같은 족은 원자가 전자 수가 같아 성질이 비슷해요. 주기를 따라 원자 반지름은 작아지고 이온화 에너지는 커지는 경향을 배웠어요.', hw: [ { what: '오투 48~51쪽 전부', due: '2026-12-11' } ], videos: [ { id: 1, title: '물질의 규칙성과 결합 1강' } ], materials: [ { title: '1강 판서 정리.pdf' } ] } ],
    videos: [
      { id: 1, title: '물질의 규칙성과 결합 1강', youtube: '', unit: '물질', date: '2026-12-09', seen: false },
      { id: 2, title: '원소의 주기적 성질 정리', youtube: '', unit: '물질', date: '2026-12-05', seen: true },
      { id: 3, title: '지구 시스템과 에너지 흐름', youtube: '', unit: '시스템', date: '2026-12-02', seen: false }],
    homework: [
      { id: 11, title: '주기율표 족·주기 문제 20개', youtube: '', due: '2026-12-13', done: false },
      { id: 12, title: '화학 결합 개념 정리 노트', youtube: '', due: '2026-12-10', done: true }],
    questions: [
      { id: 1, who: '박서준', body: '이온 결합이랑 공유 결합 구분하는 법이 헷갈려요', answer: '금속과 비금속이면 이온 결합, 비금속끼리면 공유 결합부터 떠올려 보세요. 1강 21분에 정리가 있어요.', date: '2026-12-09' },
      { id: 2, who: '이도윤', body: '족이 같으면 성질이 비슷한 이유가 뭐예요?', answer: null, date: '2026-12-10' }],
    materials: [
      { id: 1, title: '1강 판서 정리.pdf', kind: '수업 자료', path: '', size: 2100000, date: '2026-12-09' },
      { id: 2, title: '주기율표 빈칸 연습지.pdf', kind: '연습지', path: '', size: 640000, date: '2026-12-05' }],
    hw: { list: [
      { id: 23, what: '오투 278~281쪽 전부', unit: '산과 염기', items: null, due: '2026-12-13', given: '2026-12-11', status: null, wrong: null, self: true, wself: true, byme: false, hasans: false, photo: false, book: 1 },
      { id: 21, what: '개념서 32~35쪽 1~20번', unit: '화학 결합', items: 20, due: '2026-12-13', given: '2026-12-11', status: null, wrong: null, self: true, wself: true, byme: false, hasans: true, photo: false, keyn: 5, keytype: ['c','c','c','c','c'] },
      { id: 22, what: '주기율표 빈칸 연습지', unit: '물질과 규칙성', items: 12, due: '2026-12-09', given: '2026-12-06', status: 'done', wrong: [4, 9], self: false, wself: true, byme: false }],
      units: [ { unit: '물질과 규칙성', rate: 83, n: 1 } ] },
    books: [ { id: 1, title: '오투 통합과학' }, { id: 2, title: '개념원리 통합과학' } ],
    tests: [
      { name: '1주차 주간 TEST', day: '2026-11-21', score: 100, avg: 86, rank: 1, n: 37, top: 100, dist: [3, 5, 12, 16, 1] },
      { name: '2주차 주간 TEST', day: '2026-11-28', score: 93, avg: 76, rank: 3, n: 37, top: 100, dist: [4, 7, 12, 13, 1] },
      { name: '3주차 주간 TEST', day: '2026-12-05', score: 100, avg: 91.5, rank: 1, n: 36, top: 100, dist: [1, 3, 10, 18, 4] },
      { name: '4주차 주간 TEST', day: '2026-12-12', score: 90, avg: 66.8, rank: 2, n: 37, top: 95, dist: [6, 10, 12, 9, 0] },
      { name: '5주차 주간 TEST', day: '2026-12-19', score: 80.5, avg: 57.1, rank: 7, n: 37, top: 100, dist: [9, 9, 12, 6, 1] }],
    scores: [ { test: '10월 평가', score: 72, avg: 72.2 }, { test: '11월 평가', score: 78, avg: 75.8 }, { test: '12월 평가', score: 85, avg: 81.2 } ]
  }
};

const gray = p => { for (let i = 0; i < p.length; i += 4) p[i] = p[i+1] = p[i+2] = (p[i] * 299 + p[i+1] * 587 + p[i+2] * 114) / 1000; return p; };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
// 사진 다듬기: 갤러리 화면을 캡처한 사진의 까만 위아래 여백을 자르고, 글자 줄이 세로로 흐르면 누운 사진으로 봐요
// 사진의 y~y+h 부분을 긴 쪽 600 안으로 줄인 흑백 값
function small(im, y, h){
  const k = Math.min(1, 600 / Math.max(im.width, h)), c = canvas(im.width * k, h * k), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, y, im.width, h, 0, 0, c.width, c.height);
  const W = c.width, H = c.height, p = gray(g.getImageData(0, 0, W, H).data); return { W, H, k, at: (x, y) => p[(y * W + x) * 4] };
}
async function loadPhoto(file){
  const im = await createImageBitmap(file), a = small(im, 0, im.height);
  let top = 0, run = 0, best = 0;   // 까맣지 않은 줄이 가장 길게 이어진 곳
  for (let y = 0; y <= a.H; y++){ let d = 0; if (y < a.H) for (let x = 0; x < a.W; x++) if (a.at(x, y) < 40) d++; if (y < a.H && d < a.W * .8){ run++; continue; } if (run > best){ best = run; top = y - run; } run = 0; }
  if (best < a.H * .15){ top = 0; best = a.H; }
  const y = top / a.k, h = Math.min(im.height - y, best / a.k), b = small(im, y + h * .02, h * .96), B = 60; let row = 0, col = 0;
  // 작은 칸마다 줄 방향 밝기 변화를 비교 (글자 줄이 가로면 row 가 커요)
  for (let y0 = 0; y0 + B <= b.H; y0 += B) for (let x0 = 0; x0 + B <= b.W; x0 += B){ const r = new Float64Array(B), q = new Float64Array(B);
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++){ const v = b.at(x0 + x, y0 + y); r[y] += v; q[x] += v; }
    for (let i = 1; i < B; i++){ row += (r[i] - r[i-1]) ** 2; col += (q[i] - q[i-1]) ** 2; } }
  return { im, y, h, w: im.width, side: row < col * .85, turn: 0 };
}
// 다듬은 사진을 바로 세워 그려요. turn: 시계 방향 90도를 1, 반시계 90도를 -1
function upright(o){
  const c = o.turn ? canvas(o.h, o.w) : canvas(o.w, o.h), g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2); g.rotate(o.turn * Math.PI / 2); g.drawImage(o.im, 0, o.y, o.w, o.h, -o.w / 2, -o.h / 2, o.w, o.h);
  return c;
}
// 흐린 연필 표시가 보이게: 흑백으로 진하게 하고, 긴 쪽을 조금 겹치게 둘로 나눠 JPEG 로 (AI는 사진 크기와 상관없이 한 장을 대충 봐요)
const tiles = (img, max) => { const tall = img.height >= img.width; return [0, .45].map(at => tall ? ink(img, 0, at, 1, .55, max) : ink(img, at, 0, .55, 1, max)); };
// 사진의 한 부분(0~1)을 잘라 흑백으로 진하게. up: 작은 조각을 몇 배까지 키울지
function ink(img, x, y, w, h, max, up = 1){
  w *= img.width; h *= img.height; const k = Math.min(up, max / Math.max(w, h)), c = canvas(w * k, h * k), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(img, x * img.width, y * img.height, w, h, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = gray(d.data), n = p.length / 4, hist = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) hist[p[i]]++;
  let lo = 0, hi = 255; for (let s = hist[0]; s < n * .03; s += hist[++lo]); for (let s = hist[255]; s < n * .03; s += hist[--hi]);
  for (let i = 0; i < p.length; i += 4) p[i] = p[i+1] = p[i+2] = (p[i] - lo) * 255 / Math.max(1, hi - lo);
  g.putImageData(d, 0, 0); return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}
// 보낼 것이 4MB 안에 들 때까지 조금씩 작게
const under4MB = make => { for (const k of [1, .75, .55]){ const o = make(k); if (k === .55 || JSON.stringify(o).length < 4e6) return o; } };
// 가벼운 모델용: 찾은 자리대로 문항마다 크게 잘라요. 같은 단의 폭을 다 쓰고, 다음 문항이 시작하는 곳까지 넣어요
function cutItems(img, items, size){
  const tall = Math.max(220, ...items.map(z => z.box[2] - z.box[0]));
  return items.map(q => { let [a, b, c, d] = q.box; const same = items.filter(z => z !== q && Math.min(z.box[3], d) - Math.max(z.box[1], b) > .5 * Math.min(d - b, z.box[3] - z.box[1])), next = Math.min(...same.map(z => z.box[0]).filter(v => v > a));
    b = Math.min(b, ...same.map(z => z.box[1])); d = Math.max(d, ...same.map(z => z.box[3])); c = Number.isFinite(next) ? Math.max(c, next) : Math.max(c + 40, a + tall);   // 단의 마지막 문항은 첫 줄만 잡혀도 다른 문항만큼 길게
    const y = Math.max(0, a - 25), x = Math.max(0, b - 25), Y = Math.min(1000, c + 20), X = Math.min(1000, d + 25);
    return { num: q.num, img: ink(img, x / 1000, y / 1000, (X - x) / 1000, (Y - y) / 1000, size, 3) }; });
}
// 누운 사진이 있으면 어느 쪽으로 세울지 AI에게 한 번 물어요. auth: { token } 또는 { jwt }
async function pages(files, auth){
  const list = []; for (const f of files) list.push(await loadPhoto(f));
  const side = list.filter(o => o.side);
  if (side.length){ side.forEach(o => o.turn = 1);   // 못 물어보면 시계 방향으로
    // 시계·반시계 방향으로 돌린 것과 그대로 둔 것을 세 장씩 보내고, 글자가 바로 선 쪽을 골라 달라고 해요 (똑바로 찍은 사진도 표가 많으면 누웠다고 잘못 보기도 해요)
    try { const images = side.flatMap(o => [1, -1, 0].map(t => { const c = upright({ ...o, turn: t }), s = Math.min(700, c.width, c.height), d = canvas(s, s);
        d.getContext('2d').drawImage(c, (c.width - s) / 2, (c.height - s) / 2, s, s, 0, 0, s, s); return d.toDataURL('image/jpeg', .8).split(',')[1]; }));
      const r = DEMO ? null : await fetch('/api/photo-turn', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...auth, images, per: 3 }) });
      if (r?.ok) (await r.json()).top.forEach((t, i) => { side[i].turn = { right: -1, up: 0 }[t] ?? 1; }); } catch {} }
  return list.map(upright);
}
// 서버 한도가 4.5MB 라서 합쳐서 4MB 가 넘으면 더 작게
// 가장 최근 숙제의 답 버튼: 숙제에 적힌 쪽·번호를 정답표에서 찾아요 (23_tap_answers.sql). 정답은 오지 않고 답 모양만 와요
export async function hwItems(tok, book, what){
  const g = parseRange(what); if (!book || !g.length) return { items: [], miss: [] };
  const { data, error } = await sb.rpc('student_hw_items', { p_token: tok, p_book: book, p_a: Math.min(...g.map(x => x.a)), p_b: Math.max(...g.map(x => x.b)) }); if (error) throw error;
  return pickItems(g, data || []);
}
async function tapItems(tok, list){
  await Promise.all(list.filter(h => h.given === list[0].given).map(async h => {
    if (h.keytype) h.tap = h.keytype.map((t, i) => ({ page: null, num: String(i + 1), t: t === 't' ? 'w' : t })).filter(x => x.t !== 'n');
    else if (!h.ox) h.tap = (await hwItems(tok, h.book, h.what).catch(e => { console.error(e); return { items: [] }; })).items; }));
}
// 증거로 남길 사진은 작게 줄여 올려요 (저장 공간이 무료 1GB)
async function upPhotos(hw, files){
  return Promise.all([...files].slice(0, 8).map(async f => { const im = await createImageBitmap(f), k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = canvas(im.width * k, im.height * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .65)), path = `hw/${hw}/${uid()}.jpg`;
    const { error } = await sb.storage.from('submissions').upload(path, blob, { contentType: 'image/jpeg' }); if (error) throw error; return path; }));
}
// 서술형·사진 단답: 손글씨를 AI가 읽어 모범답안과 비교해 O/X만 (28_essay_ai.sql). 글씨가 작아 크게 보내요. 확신 못 하면 선생님 확인으로 남아요
async function essayCheck(tok, hw, files){
  const images = await Promise.all([...files].slice(0, 6).map(async f => { const im = await createImageBitmap(f), k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = canvas(im.width * k, im.height * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8).split(',')[1]; }));
  await fetch('/api/essay-grade', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok, hw, images }) });
}
async function workCheck(tok, book, items, files){
  const images = await Promise.all([...files].slice(0, 8).map(async f => { const im = await createImageBitmap(f), k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = canvas(im.width * k, im.height * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .7).split(',')[1]; }));
  await fetch('/api/hw-work', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok, book, items: items.map(({ page, num }) => ({ page, num })), images }) });
}
export async function shrinkAll(files, auth){
  return pack(await pages([...files].slice(0, 4), auth));
}
function pack(list){
  for (const max of [1600, 1100]){ const out = list.flatMap(c => tiles(c, max)); if (max === 1100 || out.join('').length < 4e6) return out; }
}

// ---------- 학생용 ----------
export const student = {
  async classes(){ if (DEMO) return demo.classes; const { data, error } = await sb.rpc('public_classes'); if (error) throw error; return data.map(r => r.name); },
  async names(cls, pw){ if (DEMO){ if (pw !== '1234') return []; return demo.students[cls] || ['김하늘','박서준']; } const { data, error } = await sb.rpc('class_students', { p_class: cls, p_pw: pw }); if (error) throw error; return data.map(r => r.name); },
  // 반 링크(QR) → 반 이름 + 학생 이름 목록(숫자 정했는지 함께)
  async byLink(k){ if (DEMO){ const c = '통합과학1'; return { cls: c, list: demo.students[c].map((n, i) => ({ name: n, pin: i > 0 })) }; }
    const { data, error } = await sb.rpc('class_by_link', { p_key: k }); if (error) throw new Error(/uuid/i.test(error.message) ? 'bad_link' : error.message);
    if (!data?.length) throw new Error('bad_link'); return { cls: data[0].class, list: data.map(r => ({ name: r.name, pin: r.has_pin })) }; },
  async namesPin(cls, pw){ if (DEMO){ if (pw !== '1234') return []; return (demo.students[cls] || ['김하늘','박서준']).map((n, i) => ({ name: n, pin: i > 0 })); }
    const { data, error } = await sb.rpc('class_students_pin', { p_class: cls, p_pw: pw }); if (error) throw error; return data.map(r => ({ name: r.name, pin: r.has_pin })); },
  // 이름 + 숫자 4자리 → 토큰. 숫자를 처음 정하는 학생이면 이번 숫자로 정해요
  async pinLogin(cls, pw, key, name, pin){ if (DEMO){ if (name !== '김하늘' && pin !== '1234') throw new Error('wrong_pin'); demo.home.me = { name, class: cls }; return 'demo'; }
    const { data, error } = await sb.rpc('student_pin_login', { p_class: cls, p_pw: pw || null, p_key: key || null, p_name: name, p_pin: pin }); if (error) throw error; if (!data) throw new Error('wrong_pin'); return data; },
  async login(cls, pw, name){ if (DEMO){ demo.home.me = { name, class: cls }; return 'demo'; } const { data, error } = await sb.rpc('student_login', { p_class: cls, p_pw: pw, p_name: name }); if (error) throw error; if (!data) throw new Error('login_failed'); return data; },
  async home(tok){ if (DEMO){ const d = structuredClone(demo.home); d.hw.list.forEach(h => { if (h.book) h.tap = [['1','c'],['2','c'],['3','m'],['4','g'],['5','x2'],['6','s'],['7','w']].map(([num, t]) => ({ page: 278, num, t })); }); return d; } const { data, error } = await sb.rpc('student_home', { p_token: tok }); if (error) throw error;
    const [t, w, b, c, r, fx, ms, pk, wt] = await Promise.all([sb.rpc('student_today', { p_token: tok }), sb.rpc('student_hw', { p_token: tok }), sb.rpc('student_books', { p_token: tok }), sb.rpc('student_need_code', { p_token: tok }), sb.rpc('student_redo', { p_token: tok }), sb.rpc('student_fixes', { p_token: tok }), sb.rpc('student_missed', { p_token: tok }), sb.rpc('student_parent_link', { p_token: tok }), sb.rpc('student_tests', { p_token: tok })]);
    data.tests = wt.error ? [] : wt.data || []; data.redo = r.error ? null : r.data || []; data.fixes = fx.error ? null : fx.data || []; data.today = t.error ? undefined : t.data; data.hw = w.error ? null : w.data; data.books = b.error ? [] : b.data; data.needCode = !c.error && c.data === true; data.missed = ms.error ? [] : ms.data || []; data.parentKey = pk.error ? null : pk.data; await tapItems(tok, data.hw?.list || []); return data; },
  async hwGrade(tok, id, answers){
    if (DEMO){ const key = ['3','1','4','2','5'], h = demo.home.hw.list.find(x => x.id === id); const ox = key.map((k, i) => String(answers[i] || '').replace(/\s/g,'').toLowerCase() === k);
      h.ox = ox; h.mine = answers; h.wrong = ox.map((o, i) => o ? 0 : i + 1).filter(Boolean); h.wself = false; h.keytype = null; if (h.self) h.status = 'done'; h.anstext = '1-③ 2-① 3-④ 4-② 5-⑤ (시안 예시 정답)'; return { ox, wrong: h.wrong }; }
    const { data, error } = await sb.rpc('student_hw_grade', { p_token: tok, p_hw: id, p_answers: answers }); if (error) throw error; return data; },
  // 누른 답 + 푼 사진 내기. items: [{page, num, mine}], fix: 틀린 문제를 한 번 다시 풀어 낼 때
  async hwSubmit(tok, h, items, files, fix){
    if (DEMO){ const x = demo.home.hw.list.find(y => y.id === h.id), key = { c: '3', m: '2,4', g: 'ㄱ,ㄷ', x2: 'OX', w: '시상하부' }; x.photo = true;
      if (fix) items.forEach(i => (demo.home.fixes ||= []).push({ hw: h.id, page: i.page, num: i.num, mine: i.mine, ok: true }));
      else { x.pg = items.map(i => { const t = h.tap.find(y => y.page === i.page && y.num === i.num).t; return { page: i.page, num: i.num, mine: i.mine, ok: t === 's' || i.mine == null ? null : i.mine === key[t], src: 'bank', judge: t === 's' ? 'check' : null }; }); x.status = 'done'; } return; }
    const photos = await upPhotos(h.id, files);
    if (h.keytype){ await student.hwGrade(tok, h.id, h.keytype.map((_, i) => items.find(x => x.num === String(i + 1))?.mine || '')); items = []; }
    for (let i = 0; i === 0 || i < items.length; i += 60){ const { error } = await sb.rpc('student_hw_submit', { p_token: tok, p_hw: h.id, p_items: items.slice(i, i + 60), p_photos: i ? [] : photos, p_fix: !!fix }); if (error) throw error; }
    // 적어 낸 단답이 정답과 글자가 다르면 뜻이 같은지 AI가 맞다/틀리다만 봐요 (25_short_answer.sql)
    const typed = items.filter(x => x.mine != null && h.tap?.find(y => y.page === x.page && y.num === x.num)?.t === 'w');
    if (!fix && typed.length) await fetch('/api/hw-judge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok, hw: h.id }), signal: AbortSignal.timeout(25000) }).catch(e => console.error('judge', e));
    // 풀이 흔적 보기 (베끼기 의심 표시용): 기다리지 않고 뒤에서 해요
    const asked = items.filter(x => x.mine != null);
    if (!fix && files.length && items.some(x => h.tap?.find(y => y.page === x.page && y.num === x.num)?.t === 's')) essayCheck(tok, h.id, files).catch(e => console.error('essay', e));
    if (!fix && h.book && files.length && asked.length >= 5) workCheck(tok, h.book, asked, files).catch(e => console.error('work', e)); },
  // 푼 페이지 사진 → 답 읽기 → 바로 채점 (서버 함수 /api/read-answers)
  async hwPhotoGrade(tok, id, files){
    const images = await shrinkAll(files, { token: tok });
    if (DEMO){ await new Promise(r => setTimeout(r, 600)); return student.hwGrade(tok, id, ['3','2','4','2','5']); }
    const r = await fetch('/api/read-answers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok, hw: id, images }) });
    const d = await r.json().catch(() => ({ error: 'server' })); if (!r.ok) throw new Error(d.error || 'server'); return d; },
  // 문제집 정답표로 채점 (서버 함수 /api/photo-grade). hw 가 있으면 그 숙제 기록에도 남아요.
  async photoGrade(tok, book, hw, files, fix){   // book 이 0이면 사진을 보고 문제집부터 찾아요
    if (DEMO){ await new Promise(r => setTimeout(r, 600)); const results = [['01','3',true,'bank'],['02','1',false,'bank'],['03','4',true,'bank'],['04','2',true,'ai'],['05',null,null,'bank'],['06','NaCl',true,'bank','ai'],['07','전자를 잃어 양이온이 됨',true,'bank','check']].map(([num, mine, ok, src, judge]) => ({ page: 278, num, mine, ok, src, judge }));
      if (fix){ (demo.home.fixes ||= []).push({ hw, page: 278, num: '02', ok: true, mine: '2' }); return { results: [{ page: 278, num: '02', mine: '2', ok: true }], unsolved: 0 }; }
      if (hw){ const h = demo.home.hw.list.find(x => x.id === hw); h.pg = results; h.wrong = [2]; h.wself = false; if (h.self) h.status = 'done'; } return { results, unsolved: 0 }; }
    // 4장씩 나눠 보내요 (8장까지). 일부만 실패하면 된 것만 보여 줘요
    const all = [...files].slice(0, 8), parts = []; for (let i = 0; i < all.length; i += 4) parts.push(all.slice(i, i + 4));
    const post = async body => { const r = await fetch('/api/photo-grade', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok, book, hw: hw || null, fix: !!fix, fast: localStorage.getItem('fast') === '1', ...body }) });
      const d = await r.json().catch(() => ({ error: 'server' })); if (!r.ok || d.error) throw new Error(d.error || 'server'); return d; };
    const join = (done, good = done.filter(x => x.status === 'fulfilled').map(x => x.value)) => { if (!good.length) throw done[0].reason;
      return { results: good.flatMap(d => d.results), unsolved: good.reduce((a, d) => a + (d.unsolved || 0), 0), failed: done.length - good.length + good.reduce((a, d) => a + (d.failed || 0), 0), quota: done.some(x => /ai_quota/.test(x.reason?.message)) || good.some(d => d.quota) }; };
    const lists = []; for (const part of parts) lists.push(await pages(part, { token: tok }));
    let found = null;
    if (!book){ const g = await post(under4MB(k => ({ guess: true, images: lists[0].map(c => ink(c, 0, 0, 1, 1, 1600 * k, 3)) }))).catch(e => { if (/session_expired/.test(e.message)) throw e; return {}; });
      if (!g.book) throw Object.assign(new Error('pick_book'), { list: g.list || [] }); book = g.book.id; found = g.book; }
    const send = async list => {
      try { return await post({ images: pack(list) }); } catch (e) { if (!/ai_|^server$/.test(e.message)) throw e; }
      // 큰 모델의 하루 횟수가 찼으면: 문항마다 잘라서 가벼운 모델로
      const { photos } = await post(under4MB(k => ({ find: true, images: list.map(c => ink(c, 0, 0, 1, 1, 2400 * k, 3)) }))), best = new Map();
      const missed = list.filter((_, i) => !photos[i]?.length).length;   // 문항을 하나도 못 찾은 사진. 조용히 빠지지 않게 알려 줘요
      let jobs = photos.flatMap((ps, i) => ps.map((p, n) => ({ ...p, c: list[i], n }))).sort((a, b) => a.n - b.n);
      const key = (p, x) => (p.range || p.page) + '|' + x.num, size = x => (x.box[2] - x.box[0]) * (x.box[3] - x.box[1]);   // range: 번호가 이어지는 쪽 묶음(14~16쪽)이면 옆 쪽에 걸쳐 찍힌 같은 번호도 한 문항이에요
      for (const p of jobs) for (const x of p.items) if (p.page != null && !(size(best.get(key(p, x)) || { box: [0, 0, 0, 0] }) >= size(x))) best.set(key(p, x), x);
      for (const p of jobs) p.keep = p.items.filter(x => p.page == null || best.get(key(p, x)) === x);   // 같은 문항이 두 사진에 걸치면 크게 찍힌 것만
      jobs = jobs.filter(p => p.keep.length);
      if (!jobs.length) throw new Error('nothing_read');
      const sets = []; for (let i = 0; i < jobs.length; i += 4) sets.push(jobs.slice(i, i + 4));   // 네 쪽까지 한 번에 보내요
      const got = join(await Promise.allSettled(sets.map(set => post(under4MB(k => ({ pages: set.map(p => ({ page: p.page, section: p.section, items: cutItems(p.c, p.items, 1200 * k).filter((_, i) => p.keep.includes(p.items[i])) })) })))))); return { ...got, failed: got.failed + missed }; };
    return { ...join(await Promise.allSettled(lists.map(send))), found }; },
  answerUrl(path){ if (DEMO || !path) return ''; return sb.storage.from('answers').getPublicUrl(path).data.publicUrl; },
  async checkIn(tok, code){ if (DEMO){ demo.home.checked = true; return 'o'; }
    const r = await sb.rpc('student_check_in', { p_token: tok, p_code: code || null });
    const { data, error } = r.error && /function|schema cache/i.test(r.error.message) ? await sb.rpc('student_check_in', { p_token: tok }) : r; if (error) throw error;
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tok }), keepalive: true }).catch(() => {});   // 학부모님께 도착 알림
    return data; },
  async missedOk(tok, day){ if (DEMO){ demo.home.missed = demo.home.missed.filter(m => m.day !== day); return; } const { error } = await sb.rpc('student_missed_ok', { p_token: tok, p_day: day }); if (error) throw error; },
  async seen(tok, id){ if (DEMO){ demo.home.videos.find(v=>v.id===id).seen = true; return; } const { error } = await sb.rpc('student_mark_seen', { p_token: tok, p_video: id }); if (error) throw error; },
  async submit(tok, id, file, note){
    if (DEMO){ demo.home.homework.find(h=>h.id===id).done = true; return; }
    let path = null;
    if (file){ const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g,''); path = `${id}/${uid()}.${ext}`;
      const { error: ue } = await sb.storage.from('submissions').upload(path, file, { contentType: file.type || undefined }); if (ue) throw ue; }
    const { error } = await sb.rpc('student_submit', { p_token: tok, p_video: id, p_path: path, p_note: note || '' }); if (error) throw error;
  },
  async ask(tok, body){ if (DEMO){ demo.home.questions.unshift({ id: Date.now(), who: demo.home.me.name, body, answer: null, date: new Date().toISOString(), mine: true }); return; } const { error } = await sb.rpc('student_ask', { p_token: tok, p_body: body }); if (error) throw error; },
  fileUrl(path){ if (DEMO || !path) return ''; return sb.storage.from('materials').getPublicUrl(path).data.publicUrl; }
};
