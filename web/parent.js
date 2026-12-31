// 학부모 화면: 주소의 ?k= 열쇠로 한 학생의 도착·숙제 결과·다음 숙제·수업 요약을 보여 줘요.
import { DEMO, sb, esc } from './api.js';
import { wtReport } from './wtest.js';

const $ = s => document.querySelector(s);
// 학부모 열쇠: 주소 ?k= → /p/열쇠 → 이 휴대폰에 저장해 둔 것. 아이폰 홈 화면 앱이 주소 뒤쪽을 잃어도 다시 찾게 해요.
const KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const K = (() => {
  const q = new URLSearchParams(location.search).get('k'); if (q === 'demo') return q;
  const p = (location.pathname.match(/^\/p\/([0-9a-f-]{36})/i) || [])[1];
  let st = ''; try { st = localStorage.getItem('pk') || ''; } catch {}
  const ck = (document.cookie.match(/(?:^|; )pk=([0-9a-f-]{36})/i) || [])[1];
  const k = [q, p, st, ck].find(x => x && KEY_RE.test(x)) || '';
  if (k){ try { localStorage.setItem('pk', k); } catch {} document.cookie = `pk=${k}; max-age=31536000; path=/; secure; samesite=lax`; }
  return k;
})();
const WK = ['일','월','화','수','목','금','토'];
const md = d => { const x = new Date(d + 'T00:00:00'); return `${x.getMonth()+1}월 ${x.getDate()}일`; };
const mdw = d => { const x = new Date(d + 'T00:00:00'); return `${x.getMonth()+1}월 ${x.getDate()}일 ${WK[x.getDay()]}요일`; };
const ampm = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}`; };
const hm = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(m).padStart(2, '0')}`; };
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const IC = {
  door: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3h5v18h-5"/><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'
};

const SAMPLE = { me: { name: '김민준', class: '통합과학1' }, today: '2026-12-11', arrive: { status: 'o', at: '16:52' }, start: '17:00',
  report: { day: '2026-12-11', arrive: { status: 'o', at: '16:52' },
    summary: '원소의 주기성: 같은 족 원소는 원자가 전자 수가 같아 성질이 비슷해요.\n화학 결합: 금속과 비금속은 이온 결합, 비금속끼리는 공유 결합을 해요.\n전자 배치를 그려 보고 옥텟 규칙으로 결합을 설명하는 연습을 했어요.',
    hw: { what: '오투 통합과학 30~35쪽', unit: '화학 결합', score: { n: 20, w: 2, rate: 90, wrong: [7, 15] }, avg: 74, prev: 85, status: 'done',
      book: '오투 통합과학', detail: [{ num: '7', section: '원소의 주기성', page: 31, book: '오투 통합과학', fixed: true }, { num: '15', section: '화학 결합', page: 34, book: '오투 통합과학' }] },
    next: { what: '오투 통합과학 42~47쪽', due: '2026-12-15', unit: '화학 결합' } },
  trend: [['2026-11-20',65],['2026-11-24',72],['2026-11-27',70],['2026-12-01',80],['2026-12-04',85],['2026-12-11',90]].map(([day, rate]) => ({ day, rate })),
  units: [['물질의 규칙성',92],['지각·생명체 물질',85],['전기적 성질',78],['원소의 주기성',68],['화학 결합',61]].map(([unit, rate]) => ({ unit, rate, n: 20 })),
  att: [['2026-11-17','o','16:55'],['2026-11-20','o','16:50'],['2026-11-24','l','17:15'],['2026-11-27','o','16:58'],['2026-12-01','o','16:49'],['2026-12-04','o','16:57'],['2026-12-08','o','16:51'],['2026-12-11','o','16:52']].map(([day, status, at]) => ({ day, status, at })),
  month: { att: 8, lessons: 8, hwdone: 7, hwall: 8 },
  extra: { pages: '오투 통합과학 36~41쪽', next_lesson: { day: '2026-12-15', start: '17:00' }, redo: { all: 4, done: 3, last: { done: true } },
    exams: [{ name: '2학기 기말고사', day: '2026-12-22', range: '오투 통합과학 120~180쪽, 학교 프린트 3~5' }] },
  sibs: [{ name: '김민준', class: '통합과학1', key: 'demo', me: true }, { name: '김서연', class: '중등 과학', key: 'demo', me: false }],
  tests: [
    { name: '1주차 주간 TEST', day: '2026-11-21', score: 100, avg: 86, rank: 1, n: 37, top: 100, dist: [3, 5, 12, 16, 1] },
    { name: '2주차 주간 TEST', day: '2026-11-28', score: 93, avg: 76, rank: 3, n: 37, top: 100, dist: [4, 7, 12, 13, 1] },
    { name: '3주차 주간 TEST', day: '2026-12-05', score: 100, avg: 91.5, rank: 1, n: 36, top: 100, dist: [1, 3, 10, 18, 4] },
    { name: '4주차 주간 TEST', day: '2026-12-12', score: 90, avg: 66.8, rank: 2, n: 37, top: 95, dist: [6, 10, 12, 9, 0] }],
  notices: [{ title: '12월 24~26일 휴원', body: '크리스마스 연휴로 24~26일은 수업이 없어요. 27일부터 평소대로 해요.', at: '2026-12-11T09:00:00+09:00' }] };

async function load(){
  if (DEMO || K === 'demo') return { ...SAMPLE, sample: true };
  if (!/^[0-9a-f-]{36}$/i.test(K)) throw new Error('no_key');
  const [a, b, c, f, wt] = await Promise.all([sb.rpc('parent_report', { p_key: K }), sb.rpc('parent_extra', { p_key: K }), sb.rpc('parent_notices', { p_key: K }), sb.rpc('parent_siblings', { p_key: K }), sb.rpc('parent_tests', { p_key: K })]);
  if (a.error) throw a.error; sb.rpc('parent_seen', { p_key: K }).then(() => {}, () => {});   // 선생님 화면에 '리포트 봄' (16_plan_alerts.sql)
  a.data.extra = b.error ? null : b.data; a.data.notices = c.error ? [] : c.data || []; a.data.sibs = f.error ? [] : f.data || []; a.data.tests = wt.error ? [] : wt.data || []; return a.data;
}

let R;
function header(){
  $('#nm').textContent = `${R.me.name} 학생`; $('#cl').textContent = `${R.me.class} · 학부모님 화면`;
  $('#dt').textContent = md(R.today) + ' ' + WK[new Date(R.today + 'T00:00:00').getDay()]; $('#dt').setAttribute('datetime', R.today);
  document.title = `${R.me.name} 학생 리포트`;
  // 형제: 링크 하나로 바꿔 보기 (17_family_phone.sql)
  if ((R.sibs || []).length > 1 && !document.querySelector('.sibs')){
    document.querySelector('header').insertAdjacentHTML('afterend', `<div class="sibs" role="tablist" aria-label="형제 고르기">${R.sibs.map(x => `<a role="tab" href="/parent?k=${encodeURIComponent(x.key)}"${x.me ? ' aria-selected="true"' : ''}>${esc(x.name)}<small>${esc(x.class)}</small></a>`).join('')}</div>`);
  }
}

function arrival(){
  const a = R.arrive;
  if (a) return `<div class="arr"><div><b>학원 도착</b><span>${a.status === 'l' ? '수업 시작보다 조금 늦었어요' : R.start ? `수업은 ${ampm(R.start)}에 시작해요` : '오늘 출석했어요'}</span></div><span class="tm">${hm(a.at)}</span></div>`;
  if (R.start) return `<div class="arr wait"><span class="ic">${IC.clock}</span><div><b>오늘 수업은 ${ampm(R.start)}에 시작해요</b><span>도착하면 바로 알려 드려요</span></div></div>`;
  return '';
}

// ---------- 더 넣은 것: 다시 풀기, 시험, 이번 달 한눈에, 다음 수업 (09_parent_more.sql) ----------
const ddays = d => Math.round((new Date(d + 'T00:00:00') - new Date(R.today + 'T00:00:00')) / 864e5);
function redoLine(){   // 다시 푼 것·고쳐서 맞힌 것만 알려요. 다시 틀린 것은 따로 말하지 않아요
  const rd = R.extra?.redo, x = rd?.last; let h = '';
  if (x?.done) h += `<p class="redo ok"><i></i>틀린 문제를 다시 풀었어요</p>`;
  return h;
}
function examBlock(){
  const E = R.extra?.exams || []; if (!E.length) return '';
  const e = E[0], n = ddays(e.day), d = new Date(e.day + 'T00:00:00');
  return `<section class="blk exam rv"><span class="lbl-s">다가오는 시험</span>
    <div class="dd"><b>${n ? 'D-' + n : 'D-day'}</b><div><strong>${esc(e.name)}</strong><span>${d.getMonth()+1}월 ${d.getDate()}일 ${WK[d.getDay()]}요일</span></div></div>
    ${e.range ? `<p class="rg"><span>시험 범위</span>${esc(e.range)}</p>` : ''}
    ${E.slice(1).map(x => `<p class="more">${esc(x.name)} · ${md(x.day)} (D-${ddays(x.day)})</p>`).join('')}</section>`;
}
function glance(){
  const m = R.month, rd = R.extra?.redo; if (!m) return '';
  const cell = (lbl, a, b) => `<div><small>${lbl}</small><b>${b ? a : '-'}<small>${b ? '/' + b + '번' : ''}</small></b><span class="bar"><i style="width:${b ? Math.round(100 * a / b) : 0}%"></i></span></div>`;
  return `<section class="blk rv"><span class="lbl-s">최근 한 달</span><div class="glance">${cell('숙제 해 옴', m.hwdone, m.hwall)}${rd ? cell('오답 다시 풀기', rd.done, rd.all) : ''}${cell('출석', m.att, m.lessons)}</div></section>`;
}
function nextLesson(big){
  const x = R.extra?.next_lesson; if (!x) return '';
  const d = new Date(x.day + 'T00:00:00'), n = ddays(x.day);
  return `<p class="nl${big ? ' big' : ''}"><span>다음 수업</span>${n === 0 ? '오늘' : n === 1 ? '내일' : `${d.getMonth()+1}월 ${d.getDate()}일`} ${WK[d.getDay()]}요일 ${hm(x.start)}</p>`;
}

// 학원 공지 (최근 2주, 15_wrong_notice.sql)
const notices = () => (R.notices || []).map(n => `<section class="blk notice"><span class="day-tag">학원 공지 · ${new Date(n.at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' })}</span><h2 class="h2">${esc(n.title)}</h2><p class="sub" style="white-space:pre-line">${esc(n.body)}</p></section>`).join('');
// 최근 열흘 안에 공개된 주간 테스트가 있으면 '이번 달' 탭으로 안내
function testBanner(){
  const t = R.tests?.[R.tests.length - 1]; if (!t || ddays(t.day) < -10) return '';
  return `<a class="blk notice" href="#month" style="display:block;color:inherit;text-decoration:none"><span class="day-tag">${esc(t.name)}</span><h2 class="h2">${t.score}점 · 반 ${t.n}명 중 ${t.rank}등</h2><p class="sub">반 평균 ${t.avg}점 · 점수 분포와 성적 추이는 눌러서 보세요</p></a>`;
}
function today(){
  const r = R.report;
  let h = notices() + arrival() + testBanner();
  if (!r) return h + `<div class="empty"><b>아직 보낸 리포트가 없어요</b>수업이 끝나고 선생님이 확인한 뒤 숙제 결과와 다음 숙제를 보내 드려요.</div>`;
  const sc = r.hw?.score, n = sc?.n, ok = n != null ? n - sc.w : null;
  const tag = r.day !== R.today ? `<span class="day-tag">${mdw(r.day)} 리포트</span><br>` : '';
  if (sc && n){
    const up = r.hw.prev != null ? sc.rate - r.hw.prev : null;
    h += `<div class="khd">${tag}<span class="lbl-s">채점한 숙제</span><b>${esc(r.hw.what)}</b></div><div class="kpi" role="img" aria-label="숙제 정답률 ${sc.rate}%, ${n}문제 중 ${ok}문제 맞음${up != null ? `, 지난번보다 ${up >= 0 ? '+' : ''}${up}%` : ''}">
      <div><b><span id="bign" data-v="${sc.rate}">${reduce ? sc.rate : 0}</span><small>%</small></b><span>정답률</span></div>
      <div><b>${ok}<small>/${n}</small></b><span>맞은 문제</span></div>
      <div><b class="${up == null ? '' : up >= 0 ? 'up' : 'dn'}">${up == null ? '-' : (up >= 0 ? '+' : '') + up}<small>${up == null ? '' : '%'}</small></b><span>지난번보다</span></div></div>
      ${r.hw.avg != null ? `<div class="vs" aria-hidden="true"><div class="bar"><span>${esc(R.me.name.slice(-2))}</span><span class="t"><i class="f" data-w="${sc.rate}"></i></span><b>${sc.rate}%</b></div><div class="bar avg"><span>반 평균</span><span class="t"><i class="f" data-w="${r.hw.avg}"></i></span><b>${r.hw.avg}%</b></div></div>` : ''}`;
    if (sc.nowork) h += `<p class="redo nw"><i></i>풀이 과정 없이 ${sc.rate}% 맞혔습니다. 확인 부탁드립니다.</p>`;
    const bk = r.hw.book || r.hw.what;   // 사진 채점이 없으면 숙제 범위(교재·쪽)를 대신 보여 줘요
    const items = r.hw.detail?.length ? r.hw.detail.map(d => [d.num, d.section || r.hw.unit, [d.book || r.hw.book, d.page ? d.page + '쪽' : ''].filter(Boolean).join(' '), d.fixed]) : !sc.w ? [] : sc.wrong.map(q => [q, r.hw.unit, bk]);
    h += `<section class="blk rv wrs" style="border-top:0">
      ${items.length ? `<h2 class="h2">틀린 문제</h2>
      <ul class="wr">${items.slice(0, 12).map(([q, u, w, f]) => `<li><span class="q">${esc(String(q).replace(/^0+/, ''))}번</span><span class="u">${esc(w || '교재 정보 없음')}<span>${esc(u || '단원 정보 없음')}</span></span>${f === true ? '<span class="fx">고쳐서 맞힘</span>' : ''}</li>`).join('')}</ul>${redoLine()}` : '<p class="redo ok"><i></i>모두 맞았어요</p>'}</section>`;
  } else if (r.hw){
    h += `<section class="blk rv" style="border-top:0">${tag}<h1 class="h">${r.hw.status === 'none' ? '지난 숙제를 못 해 왔어요' : r.hw.status === 'part' ? '지난 숙제를 조금 해 왔어요' : '지난 숙제를 해 왔어요'}</h1><p class="sub">${esc(r.hw.what)}</p></section>`;
  } else h += `<section class="blk rv" style="border-top:0">${tag}<h1 class="h">오늘 수업 리포트</h1></section>`;
  if (r.summary){ const lines = r.summary.split(/\n+/).map(s => s.replace(/^[-•·\d.)\s]+/, '').trim()).filter(Boolean);
    h += `<section class="blk quote rv"><span class="lbl">오늘 배운 내용</span>${R.extra?.pages ? `<p class="pg">${esc(R.extra.pages)}</p>` : ''}<ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></section>`; }
  h += examBlock() + glance();
  if (r.next){ const d = r.next.due ? new Date(r.next.due + 'T00:00:00') : null;
    h += `<section class="blk rv"${r.summary ? ' style="border-top:0"' : ''}><h2 class="h2">다음 숙제</h2><div class="next">${d ? `<div class="cal"><small>${d.getMonth()+1}월</small><b>${d.getDate()}</b><span>${WK[d.getDay()]}요일</span></div>` : '<div class="cal"><b>-</b></div>'}<p>${esc(r.next.what)}<span>${r.next.unit ? esc(r.next.unit) + ' · ' : ''}${d ? '다음 수업 전까지' : '마감은 선생님이 따로 알려 드려요'}</span></p></div>${nextLesson()}</section>`; }
  else h += R.extra?.next_lesson ? `<section class="blk rv"><h2 class="h2">다음 수업</h2>${nextLesson(true)}</section>` : '';
  return h;
}

function month(){
  const m = R.month, t = R.trend || [];
  const avg = t.length ? Math.round(t.reduce((a, x) => a + x.rate, 0) / t.length) : null;
  let h = R.tests?.length ? `<section class="blk rv" style="border-top:0"><span class="lbl-s">주간 테스트</span>${wtReport(R.tests, { who: '우리 아이' })}</section>` : '';
  if (t.length >= 2) h += `<div class="chart" id="trend"><svg aria-label="숙제 정답률 추이"></svg><div class="tip"></div></div>`;
  const first = t[0]?.rate, last = t[t.length - 1]?.rate;
  const head = t.length >= 2 ? (last > first ? `숙제 정답률이<br>${first}%에서 ${last}%로 올랐어요` : last < first ? `숙제 정답률이<br>${first}%에서 ${last}%로 내려갔어요` : `숙제 정답률이<br>${last}%로 꾸준해요`) : '이번 달 기록';
  h += `<section class="blk rv" style="border-top:0"><h1 class="h">${head}</h1><p class="sub">${t.length >= 2 ? `최근 숙제 ${t.length}번 · 그래프의 점을 누르면 날짜와 점수가 보여요` : '숙제 채점이 두 번 넘게 쌓이면 그래프가 나와요'}</p>
    <div class="stats"><div class="stat"><small>출석</small><b>${m.att}<small>/${m.lessons}회</small></b></div><div class="stat"><small>숙제 해 온 횟수</small><b>${m.hwdone}<small>/${m.hwall}회</small></b></div><div class="stat"><small>평균 정답률</small><b>${avg ?? '-'}<small>${avg != null ? '%' : ''}</small></b></div></div></section>`;
  const u = R.units || [];
  if (u.length){ const low = u[u.length - 1];
    h += `<section class="blk rv"><h2 class="h2">${u.length >= 2 && low.rate < 80 ? `${esc(low.unit)} 단원을 가장 어려워해요` : '단원별 정답률'}</h2><p class="sub">최근 60일 숙제에서 채점한 문제 기준</p>
      <div class="ub">${u.map(x => `<div class="r${x.rate < 70 ? ' weak' : ''}"><span class="n">${esc(x.unit)}${x.rate < 70 ? '<small>다시 볼 단원</small>' : ''}</span><span class="v">${x.rate}%</span><span class="t"><span class="f" data-w="${x.rate}"></span></span></div>`).join('')}</div></section>`; }
  const a = R.att || [];
  if (a.length){ const late = a.filter(x => x.status === 'l'), miss = a.filter(x => x.status === 'x');
    h += `<section class="blk rv"><h2 class="h2">${miss.length ? `최근 ${a.length}번 중 ${miss.length}번 결석했어요` : `최근 ${a.length}번 모두 출석했어요`}</h2><p class="sub">${late.length ? `지각 ${late.length}번 (${late.map(x => md(x.day)).join(', ')})` : '지각 없이 제시간에 왔어요'}</p>
      <div class="att">${a.map(x => `<div class="${x.status === 'l' ? 'late' : ''}" title="${md(x.day)} ${x.status === 'x' ? '결석' : x.status === 'l' ? '지각' : '출석'} ${x.at || ''}"><i style="${x.status === 'x' ? 'background:var(--acc)' : ''}"></i><b>${+x.day.slice(5, 7)}/${+x.day.slice(8)}</b><span>${x.status === 'x' ? '결석' : esc(x.at || '')}</span></div>`).join('')}</div>
      <div class="legend"><span><i></i>제시간</span><span><i class="l"></i>지각</span>${miss.length ? '<span><i style="background:var(--acc)"></i>결석</span>' : ''}</div></section>`; }
  return h;
}

// ---------- 그래프 ----------
function gauge(){
  const el = $('#bign'); if (!el) return; const me = +el.dataset.v;
  requestAnimationFrame(() => requestAnimationFrame(() => { document.querySelectorAll('.vs .f').forEach(f => f.style.width = f.dataset.w + '%');
    const t0 = performance.now(), d = reduce ? 0 : 1200;
    (function tick(t){ const p = d ? Math.min((t - t0) / d, 1) : 1; el.textContent = Math.round(me * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(tick); })(t0); }));
}
let ro;
function chart(){
  const box = $('#trend'); if (!box) return; const svg = box.querySelector('svg'), tip = box.querySelector('.tip');
  const pts = R.trend.map(x => [`${+x.day.slice(5, 7)}/${+x.day.slice(8)}`, x.rate]);
  const lo = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1])) / 25) * 25 - (Math.min(...pts.map(p => p[1])) % 25 < 5 ? 25 : 0));
  function draw(){
    const W = svg.clientWidth, H = 240, L = 40, Rr = 46, T = 12, B = 24, y0 = Math.max(0, Math.min(lo, 75)), y1 = 100; if (!W) return;
    const X = i => L + i * (W - L - Rr) / (pts.length - 1), Y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
    let g = '';
    for (let v = y0; v <= 100; v += 5) g += `<line x1="${L - (v % 25 ? 5 : 12)}" x2="${L}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--muted)" stroke-width="1" opacity=".6"/>`;
    for (let v = y0; v <= 100; v += 25) g += `<line x1="${L}" x2="${W - Rr + 30}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L - 16}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
    const step = Math.ceil(pts.length / 6); pts.forEach(([d], i) => { if (i % step === 0 || i === pts.length - 1) g += `<text x="${X(i)}" y="${H - 4}" text-anchor="middle">${d}</text>`; });
    const path = pts.map(([, v], i) => `${i ? 'L' : 'M'}${X(i)},${Y(v)}`).join('');
    g += `<path d="${path} L${X(pts.length - 1)},${Y(y0)} L${X(0)},${Y(y0)}Z" fill="var(--blue)" opacity=".14"/><path d="${path}" fill="none" stroke="var(--blue)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    pts.forEach(([, v], i) => { const last = i === pts.length - 1; g += `<circle cx="${X(i)}" cy="${Y(v)}" r="${last ? 6 : 4.5}" fill="${last ? 'var(--ink)' : 'var(--blue)'}" stroke="var(--sky)" stroke-width="2"/><circle cx="${X(i)}" cy="${Y(v)}" r="18" fill="transparent" data-i="${i}" tabindex="0" style="cursor:pointer;outline:none"/>`; });
    const lv = pts[pts.length - 1][1]; g += `<text x="${X(pts.length - 1) + 11}" y="${Y(lv) + 5}" style="fill:var(--ink);font-weight:800;font-size:15px">${lv}%</text>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = g;
    svg.querySelectorAll('[data-i]').forEach(c => { const i = +c.dataset.i, show = () => { tip.textContent = `${pts[i][0]} · ${pts[i][1]}%`; tip.style.left = (X(i) + 4) + 'px'; tip.style.top = (Y(pts[i][1]) + 20) + 'px'; tip.style.opacity = 1; }, hide = () => tip.style.opacity = 0;
      c.addEventListener('pointerenter', show); c.addEventListener('focus', show); c.addEventListener('pointerleave', hide); c.addEventListener('blur', hide); });
  }
  ro?.disconnect(); ro = new ResizeObserver(draw); ro.observe(svg);
}

// ---------- 휴대폰 알림 켜기: 휴대폰·브라우저마다 다음에 누를 곳 하나만 크게 짚어 줘요 ----------
const UA = navigator.userAgent;
const isIOS = /iP(hone|ad|od)/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isPad = /iPad/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(UA);
const isKakao = /KAKAOTALK/i.test(UA);
const isSamsung = /SamsungBrowser/i.test(UA);
const chromeVer = +(UA.match(/Chrome\/(\d+)/) || [])[1] || 0;
const newChromeAsk = isAndroid && !isSamsung && chromeVer >= 155;          // 크롬 155부터: 화면 아래에 '관리 · 허용' 작은 창이 뜨고, 그냥 두면 사라져요
const inApp = isKakao || /NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|Line\/|DaumApps|BAND\/|everytimeApp|Whale\/.*inapp|; wv\)/i.test(UA);
const iosSafari = isIOS && !inApp && /Safari/.test(UA) && !/CriOS|FxiOS|EdgiOS|OPiOS|Whale|YaBrowser|DuckDuckGo/i.test(UA);
const safariVer = +(UA.match(/Version\/(\d+)/) || [])[1] || 0;          // iOS 26 사파리는 OS 번호를 18로 적어서 Version/ 으로 봐요
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const here = () => location.href.split('#')[0];
const SV = {
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>',
  dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18" cy="12" r="1.8"/></svg>',
  add: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  hand: '<svg viewBox="0 0 24 24" fill="#fff" stroke="#1d1d1f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V10a2 2 0 0 0-4 0M14 10V9a2 2 0 0 0-4 0v1M10 9.5V4a2 2 0 0 0-4 0v10"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  mark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-5-6 5z"/></svg>',
  read: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6.5" cy="13" r="3.5"/><circle cx="17.5" cy="13" r="3.5"/><path d="M10 13h4"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>',
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
};
async function pushState(){
  if (isKakao) return 'kakao';
  if (inApp) return 'inapp';
  if (isIOS && !standalone) return iosSafari ? 'ios-add' : 'ios-other';
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return isIOS ? 'ios-old' : 'none';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.register('/sw.js'); const sub = await reg.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}
async function turnOn(){
  const b = $('#pushgo'); if (b){ b.disabled = true; b.querySelector('span').textContent = '켜는 중…'; }
  try {
    const ok = await Notification.requestPermission();
    if (ok === 'default'){ const e = new Error('skipped'); e.skip = true; throw e; }   // 허용 창을 그냥 넘김(사라짐)
    if (ok !== 'granted') throw new Error('denied');
    const reg = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
    const { key } = await fetch('/api/push?a=key').then(r => r.json());
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((key.length + 3) % 4)), c => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    if (!R?.sample){ const { error } = await sb.rpc('parent_subscribe', { p_key: K, p_sub: sub.toJSON() }); if (error) throw error; }
    reg.showNotification('알림이 켜졌어요', { body: `${R?.me?.name || '아이'} 학생이 학원에 도착하면 이렇게 알려 드려요.`, icon: '/img/icon-192.png', tag: 'hello' }).catch(() => {});
    renderPush('on'); sheet('done');
  } catch (e) { console.error(e); const st = Notification.permission === 'denied' ? 'denied' : 'off'; renderPush(st, true); sheet(st, e.skip ? 'skip' : true); }
}
let pgWhy = '';
async function copyLink(btn){
  try { await navigator.clipboard.writeText(here()); } catch { const t = document.createElement('textarea'); t.value = here(); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
  btn.querySelector('span').textContent = '복사했어요';
}
const outUrl = () => isAndroid ? `intent://${location.host}${location.pathname}${location.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(here())};end` : `x-safari-${here()}`;
const step = (n, html, ic) => `<li><span class="sn">${n}</span><p>${html}</p>${ic ? `<i class="key-ic" aria-hidden="true">${ic}</i>` : ''}</li>`;
// 아이폰 사파리 따라 하기 그림: 손가락이 실제 버튼 자리를 차례로 톡톡 눌러요
const PH = { url: '<span class="ph-url">s-science…</span>' };
function phone(new26){
  const page = '<div class="ph-page"><i></i><i></i><i class="s"></i><i></i><i class="s"></i></div>';
  const bar26 = `<div class="ph-bar"><span class="ph-k">‹</span>${PH.url}<span class="ph-k" data-t="1">${SV.dots}</span></div>`;
  const bar18 = `<div class="ph-bar b18"><span class="ph-k">‹</span><span class="ph-k">›</span><span class="ph-k" data-t="1">${SV.share}</span><span class="ph-k">□</span><span class="ph-k">⧉</span></div>`;
  const sc = [];
  sc.push({ cap: new26 ? '<b>···</b> 누르기' : '<b>공유</b> 누르기', h: page + (new26 ? bar26 : bar18) });
  if (new26) sc.push({ cap: '<b>공유</b> 누르기', h: page + `<div class="ph-menu"><span data-t="1">${SV.share}공유</span><span>☆ 책갈피 추가</span><span>⧉ 탭 그룹</span></div>` + bar26 });
  const head = `<div class="ph-sh-h"><img src="/img/icon-192.png" alt=""><span>S과학 리포트</span></div><div class="ph-apps"><i></i><i></i><i></i><i></i></div>`;
  if (new26){
    const row = more => `<div class="ph-row"><span>${SV.copy}<small>복사</small></span><span>${SV.mark}<small>북마크</small></span><span>${SV.read}<small>읽기 목록</small></span><span ${more ? 'data-t="1"' : ''}>${more ? SV.down : SV.up}<small>${more ? '더 보기' : '간략히'}</small></span></div>`;
    sc.push({ cap: '<b>더 보기</b> 누르기', h: page + `<div class="ph-sheet dark">${head}${row(true)}</div>` });
    sc.push({ cap: '맨 아래 <b>홈 화면에 추가</b>', h: page + `<div class="ph-sheet dark tall">${row(false)}<div class="ph-list"><span>☆ 즐겨찾기에 추가</span><span>페이지에서 찾기</span><span data-t="1">${SV.add} 홈 화면에 추가</span></div></div>` });
  } else sc.push({ cap: '<b>홈 화면에 추가</b> 누르기', h: page + `<div class="ph-sheet"><div class="ph-apps"><i></i><i></i><i></i><i></i></div><span>복사</span><span>읽기 목록에 추가</span><span data-t="1">홈 화면에 추가 ${SV.add}</span></div>` });
  sc.push({ cap: '<b>추가</b> 누르기', h: `<div class="ph-add${new26 ? ' dark' : ''}"><div class="ph-top"><span>${new26 ? '✕' : '취소'}</span><b>홈 화면에 추가</b><span class="blue${new26 ? ' pill' : ''}" data-t="1">추가</span></div><div class="ph-prev"><img src="/img/icon-192.png" alt=""><span>S과학 리포트</span></div>${new26 ? '<div class="ph-tg"><span>웹 앱으로 열기</span><i></i></div>' : ''}</div>` });
  sc.push({ cap: '홈 화면에서 <b>이 그림</b> 누르기', h: `<div class="ph-home">${'<i></i>'.repeat(10)}<span class="ph-app" data-t="1"><img src="/img/icon-192.png" alt=""><small>S과학 리포트</small></span>${'<i></i>'.repeat(5)}</div>` });
  phone.sc = sc;
  return `<div class="ph" id="ph" aria-hidden="true"><div class="ph-scr" id="phs"></div><i class="pg-finger" id="phf">${SV.hand}</i></div>`;
}
let phT = [];
function playPhone(){
  const sc = phone.sc, box = $('#phs'), f = $('#phf'), cap = $('#pgcap'), dots = $('#pgdots'); if (!box) return;
  dots.innerHTML = sc.map((_, i) => `<i data-i="${i}"></i>`).join('');
  let i = 0; phT.forEach(clearTimeout);
  const show = () => {
    if (!document.body.contains(box) || $('#pgs').hidden) return;
    box.innerHTML = sc[i].h; cap.innerHTML = `<span class="sn">${i + 1}</span>${sc[i].cap}`;
    dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('on', j === i));
    const t = box.querySelector('[data-t]'), pr = $('#ph').getBoundingClientRect(), r = t.getBoundingClientRect();
    f.className = 'pg-finger'; f.style.left = (pr.width / 2) + 'px'; f.style.top = (pr.height + 10) + 'px';
    requestAnimationFrame(() => requestAnimationFrame(() => { f.classList.add('go'); f.style.left = (r.left - pr.left + r.width / 2 - 6) + 'px'; f.style.top = (r.top - pr.top + r.height / 2 - 4) + 'px'; }));
    phT[0] = setTimeout(() => { f.classList.add('tap'); t.classList.add('hit'); }, 1000);
    phT[1] = setTimeout(() => { i = (i + 1) % sc.length; show(); }, 2600);
  };
  show();
}
// 화면 아래쪽 판(바텀 시트): 지금 해야 할 한 가지
function sheet(st, failed){
  let el = $('#pgs'); if (!el){ el = document.createElement('div'); el.id = 'pgs'; el.className = 'pgs'; document.body.append(el); }
  let body = '', arrow = '';
  const later = '<button class="pg-later" type="button" data-x>나중에 할게요</button>';
  if (st === 'kakao' || st === 'inapp'){
    body = `<b class="pg-t">${isIOS ? '사파리' : '크롬'}에서 열어 주세요</b><p class="pg-s">카카오톡 안에서는 알림을 켤 수 없어요.</p>
      <div class="pg-tapwrap"><button class="pg-go xl" type="button" id="pgout">${SV.out}<span>${isIOS ? '사파리로 열기' : '크롬으로 열기'}</span></button><i class="pg-finger on-btn" aria-hidden="true">${SV.hand}</i></div>
      <p class="pg-tip">안 열리면 오른쪽 ${isIOS ? '아래' : '위'} <i class="key-ic sm">${SV.dots}</i> 를 누르고 '다른 브라우저로 열기'를 눌러 주세요.</p>${later}`;
    if (st === 'inapp') body = body.replace('카카오톡 안에서는', '이 앱 안에서는');
  } else if (st === 'ios-other'){
    body = `<b class="pg-t">알림은 사파리에서 켤 수 있어요</b><p class="pg-s">주소를 복사해서 사파리 주소창에 붙여 넣어 주세요.</p>
      <button class="pg-go" type="button" id="pgcopy">${SV.share}<span>주소 복사하기</span></button>${later}`;
  } else if (st === 'ios-add'){
    const new26 = safariVer >= 26 && !isPad;
    arrow = isPad ? '' : `<div class="pg-arrow ${new26 ? 'r' : 'c'}" aria-hidden="true"><svg viewBox="0 0 40 56" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4v44"/><path d="M6 34l14 16 14-16"/></svg></div>`;
    body = `<b class="pg-t">따라 눌러 주세요</b>${phone(new26)}<p class="pg-cap" id="pgcap" aria-live="polite"></p><div class="pg-dots" id="pgdots"></div>${later}`;
  } else if (st === 'ios-old'){
    body = `<b class="pg-t">아이폰을 업데이트하면 알림을 받을 수 있어요</b><p class="pg-s">설정 → 일반 → 소프트웨어 업데이트에서 최신으로 바꾼 뒤 이 아이콘을 다시 열어 주세요.</p>${later}`;
  } else if (st === 'off'){
    body = `<div class="pg-bell" aria-hidden="true">${SV.bell}</div><b class="pg-t">${standalone ? '' : ''}이 버튼만 누르면 끝!</b>
      <p class="pg-s">${failed === 'skip' ? '허용 창이 그냥 사라졌어요. 한 번 더 누르고 <b>허용</b>을 눌러 주세요.' : failed ? '알림을 켜지 못했어요. 한 번 더 눌러 주세요.' : `${R?.me?.name || '아이'} 학생이 학원에 도착하면 시각을 바로 알려 드려요. 무료예요.`}</p>
      <div class="pg-tapwrap"><button class="pg-go xl" type="button" id="pushgo">${SV.bell}<span>알림 받기</span></button><i class="pg-finger on-btn" aria-hidden="true">${SV.hand}</i></div>
      <div class="pg-allow${isAndroid ? ' and' : ''}${newChromeAsk ? ' bar' : ''}" aria-hidden="true"><span>${newChromeAsk ? `${location.host}에서 알림을 보내려고 합니다` : isAndroid ? '알림을 보내려고 합니다' : '알림을 보내도 될까요?'}</span><div><em>${newChromeAsk ? '관리' : isAndroid ? '차단' : '허용 안 함'}</em><em class="tg">허용</em></div><i class="pg-finger on-allow">${SV.hand}</i></div><p class="pg-cap">${newChromeAsk ? '<span>화면 아래 작은 창에서 <b>허용</b> 누르기</span>' : '그다음 <b>허용</b> 누르기'}</p>${isAndroid ? '<p class="pg-tip c">허용을 두 번 물으면 두 번 다 허용</p>' : ''}${later}`;
  } else if (st === 'denied'){
    body = `<b class="pg-t">알림이 막혀 있어요</b><p class="pg-s">${isIOS ? '설정 → 알림 → S과학 리포트 → 알림 허용을 켜 주세요.' : '주소창 왼쪽 자물쇠(또는 ⋮ → 설정) → 알림 → 허용으로 바꿔 주세요.'}</p>${later.replace('나중에 할게요', '닫기')}`;
  } else if (st === 'done'){
    body = `<div class="pg-bell ok" aria-hidden="true">${SV.ok}</div><b class="pg-t">알림이 켜졌어요</b><p class="pg-s">이제 학원에 도착하면 이 휴대폰으로 알려 드려요.</p>
      <button class="pg-go" type="button" data-x><span>확인</span></button>`;
  } else { el.hidden = true; return; }
  el.innerHTML = `<div class="pg-dim" data-x></div><section class="pg-card" role="dialog" aria-modal="true" aria-labelledby="pgt">${body}</section>${arrow}`;
  el.querySelector('.pg-t').id = 'pgt'; el.hidden = false; document.body.classList.add('pg-open');
  el.querySelectorAll('[data-x]').forEach(x => x.addEventListener('click', () => { el.hidden = true; document.body.classList.remove('pg-open'); }));
  $('#pgout')?.addEventListener('click', () => { location.href = isKakao ? `kakaotalk://web/openExternal?url=${encodeURIComponent(here())}` : outUrl(); });
  $('#pgcopy')?.addEventListener('click', e => copyLink(e.currentTarget));
  $('#pushgo')?.addEventListener('click', turnOn);
  playPhone();
}
// 화면 위쪽 한 줄: 판을 닫아도 다시 열 수 있게
function renderPush(st, failed){
  const box = $('#pushbox');
  if (st === 'on'){ box.innerHTML = '<p class="on-push"><i></i>이 휴대폰으로 알림을 받고 있어요</p>'; return; }
  if (st === 'none'){ box.innerHTML = ''; return; }
  const t = st === 'denied' ? '알림이 막혀 있어요' : st === 'off' ? (failed ? '알림을 켜지 못했어요' : '도착 알림을 아직 안 켰어요') : '도착 알림 받는 방법';
  box.innerHTML = `<button class="push-line" type="button" id="pgopen">${SV.bell}<span>${t}</span><b>${st === 'off' ? '켜기' : '보기'}</b></button>`;
  $('#pgopen').addEventListener('click', () => st === 'off' ? turnOn() : sheet(st, failed));
}
async function startPush(){
  const st = await pushState().catch(() => 'none');
  renderPush(st);
  if (st === 'kakao' && !sessionStorage.getItem('pg-kakao')){ sessionStorage.setItem('pg-kakao', '1'); location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(here())}`; }
  if (st !== 'on' && st !== 'none') setTimeout(() => sheet(st), 700);
  // 허용 창이 늦게 눌려도(새 크롬은 창을 띄운 채 넘어가요) 허용되는 순간 알림을 이어서 켜요
  if (!watchPerm && navigator.permissions?.query) { watchPerm = true;
    navigator.permissions.query({ name: 'notifications' }).then(ps => { ps.onchange = async () => {
      if (ps.state === 'granted' && await pushState().catch(() => '') === 'off') turnOn();
    }; }).catch(() => {}); }
}
let watchPerm = false;
// '나중에 할게요'로 닫아도, 알림이 아직 안 켜졌으면 다시 열 때마다(다른 앱에 갔다 와도) 다시 보여 줘요
let pgBack = 0;
document.addEventListener('visibilitychange', async () => {
  if (!R || document.visibilityState !== 'visible' || Date.now() - pgBack < 1500) return; pgBack = Date.now();
  const el = $('#pgs'); if (el && !el.hidden) return;
  const st = await pushState().catch(() => 'none'); renderPush(st);
  if (st !== 'on' && st !== 'none') sheet(st);
});
window.addEventListener('pageshow', e => { if (e.persisted && R) startPush(); });

// ---------- 화면 ----------
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('in'); e.target.querySelectorAll('.f').forEach(f => f.style.width = f.dataset.w + '%'); io.unobserve(e.target); } }), { threshold: .12 });
const views = ['today', 'month']; const drawn = {};
function route(){
  const h = location.hash.slice(1), v = views.includes(h) ? h : 'today';
  views.forEach(x => { $('#v-' + x).hidden = x !== v; const a = $('#n-' + x); if (x === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (!drawn[v]){ drawn[v] = 1; $('#v-' + v).innerHTML = v === 'today' ? today() : month(); if (v === 'today' && R.report?.hw?.score?.n) gauge(); }
  if (v === 'month') chart();
  $('#v-' + v).querySelectorAll('.rv:not(.in)').forEach(el => io.observe(el));
}
document.querySelector('nav').addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); history.replaceState(null, '', location.pathname + location.search + a.getAttribute('href')); route(); });

try {
  R = await load(); header(); route();
  if (R.sample) $('#foot').textContent = '예시 화면이에요. 이름과 점수는 실제가 아니에요.';
  startPush();
} catch (e) {
  console.error(e);
  const noKey = String(e.message).includes('no_');
  $('#v-today').innerHTML = `<div class="err"><b>${noKey ? '주소가 맞지 않아요' : '불러오지 못했어요'}</b>${noKey ? (standalone ? '홈 화면의 이 아이콘을 길게 눌러 지우고, 학원에서 받은 링크로 다시 열어 추가해 주세요.' : '아이가 보내 준 링크(또는 학원에서 받은 링크)로 다시 열어 주세요.') : '인터넷 연결을 확인하고 새로고침해 주세요.'}</div>`;
  $('#nm').textContent = 'S과학 학부모 리포트'; document.querySelector('nav').hidden = true; $('#v-today').hidden = false; $('#v-month').hidden = true;   // 볼 게 없을 땐 오늘/이번 달 단추도 숨겨요
}
