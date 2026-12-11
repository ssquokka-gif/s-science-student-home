// 학부모 화면: 주소의 ?k= 열쇠로 한 학생의 도착·숙제 결과·다음 숙제·수업 요약을 보여 줘요.
import { DEMO, sb, esc } from './api.js';

const $ = s => document.querySelector(s);
const K = new URLSearchParams(location.search).get('k') || '';
const WK = ['일','월','화','수','목','금','토'];
const md = d => { const x = new Date(d + 'T00:00:00'); return `${x.getMonth()+1}월 ${x.getDate()}일`; };
const mdw = d => { const x = new Date(d + 'T00:00:00'); return `${x.getMonth()+1}월 ${x.getDate()}일 ${WK[x.getDay()]}요일`; };
const ampm = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시 ${m}분`; };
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
      book: '오투 통합과학', detail: [{ num: '7', section: '원소의 주기성', page: 31, book: '오투 통합과학' }, { num: '15', section: '화학 결합', page: 34, book: '오투 통합과학' }] },
    next: { what: '오투 통합과학 42~47쪽', due: '2026-12-15', unit: '화학 결합' } },
  trend: [['2026-11-20',65],['2026-11-24',72],['2026-11-27',70],['2026-12-01',80],['2026-12-04',85],['2026-12-11',90]].map(([day, rate]) => ({ day, rate })),
  units: [['물질의 규칙성',92],['지각·생명체 물질',85],['전기적 성질',78],['원소의 주기성',68],['화학 결합',61]].map(([unit, rate]) => ({ unit, rate, n: 20 })),
  att: [['2026-11-17','o','16:55'],['2026-11-20','o','16:50'],['2026-11-24','l','17:15'],['2026-11-27','o','16:58'],['2026-12-01','o','16:49'],['2026-12-04','o','16:57'],['2026-12-08','o','16:51'],['2026-12-11','o','16:52']].map(([day, status, at]) => ({ day, status, at })),
  month: { att: 8, lessons: 8, hwdone: 7, hwall: 8 },
  extra: { pages: '오투 통합과학 36~41쪽', next_lesson: { day: '2026-12-15', start: '17:00' }, redo: { all: 4, done: 3, last: { done: true } },
    exams: [{ name: '2학기 기말고사', day: '2026-12-22', range: '오투 통합과학 120~180쪽, 학교 프린트 3~5' }] } };

async function load(){
  if (DEMO || K === 'demo') return { ...SAMPLE, sample: true };
  if (!/^[0-9a-f-]{36}$/i.test(K)) throw new Error('no_key');
  const [a, b] = await Promise.all([sb.rpc('parent_report', { p_key: K }), sb.rpc('parent_extra', { p_key: K })]);
  if (a.error) throw a.error; a.data.extra = b.error ? null : b.data; return a.data;
}

let R;
function header(){
  $('#nm').textContent = `${R.me.name} 학생`; $('#cl').textContent = `${R.me.class} · 학부모님 화면`;
  $('#dt').textContent = md(R.today) + ' ' + WK[new Date(R.today + 'T00:00:00').getDay()]; $('#dt').setAttribute('datetime', R.today);
  document.title = `${R.me.name} 학생 리포트`;
}

function arrival(){
  const a = R.arrive;
  if (a) return `<div class="arr"><div><b>학원 도착</b><span>${a.status === 'l' ? '수업 시작보다 조금 늦었어요' : R.start ? `수업은 ${ampm(R.start)}에 시작해요` : '오늘 출석했어요'}</span></div><span class="tm">${hm(a.at)}</span></div>`;
  if (R.start) return `<div class="arr wait"><span class="ic">${IC.clock}</span><div><b>오늘 수업은 ${ampm(R.start)}에 시작해요</b><span>도착하면 바로 알려 드려요</span></div></div>`;
  return '';
}

// ---------- 더 넣은 것: 다시 풀기, 시험, 이번 달 한눈에, 다음 수업 (09_parent_more.sql) ----------
const ddays = d => Math.round((new Date(d + 'T00:00:00') - new Date(R.today + 'T00:00:00')) / 864e5);
function redoLine(){
  const x = R.extra?.redo?.last; if (!x) return '';
  return `<p class="redo${x.done ? ' ok' : ''}"><i></i>${x.done ? '틀린 문제를 다시 풀었어요' : '틀린 문제는 아직 다시 풀지 않았어요'}</p>`;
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

function today(){
  const r = R.report;
  let h = arrival();
  if (!r) return h + `<div class="empty"><b>아직 보낸 리포트가 없어요</b>수업이 끝나고 선생님이 확인한 뒤 숙제 결과와 다음 숙제를 보내 드려요.</div>`;
  const sc = r.hw?.score, n = sc?.n, ok = n != null ? n - sc.w : null;
  const tag = r.day !== R.today ? `<span class="day-tag">${mdw(r.day)} 리포트</span><br>` : '';
  if (sc && n){
    const up = r.hw.prev != null ? sc.rate - r.hw.prev : null;
    const C2 = 2 * Math.PI * 92;
    h += `<div class="ring" role="img" aria-label="숙제 정답률 ${sc.rate}%${r.hw.avg != null ? `, 반 평균 ${r.hw.avg}%` : ''}">
      <svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="92" fill="none" stroke="#e7dcc3" stroke-width="14"/>
      ${r.hw.avg != null ? `<circle cx="110" cy="110" r="92" fill="none" stroke="var(--gold)" stroke-width="3" transform="rotate(${-90 + 3.6 * r.hw.avg} 110 110)" stroke-dasharray="2 ${C2}" stroke-linecap="round"/>` : ''}
      <circle class="arc" id="arc" cx="110" cy="110" r="92" fill="none" stroke="var(--ink)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C2}" stroke-dashoffset="${C2}" transform="rotate(-90 110 110)" data-c="${C2}" data-v="${sc.rate}"/></svg>
      <div class="n"><b id="bign">0</b><small>숙제 정답률 %</small></div></div>
      <p class="lead">${n}문제 중 <em>${ok}문제</em>를 맞혔어요.</p>
      <div class="cmp">${r.hw.avg != null ? `<span>반 평균 <b>${r.hw.avg}%</b></span>` : ''}${r.hw.prev != null ? `<span>지난번보다 <b>${sc.rate - r.hw.prev >= 0 ? '+' : ''}${sc.rate - r.hw.prev}%p</b></span>` : ''}</div>
      <section class="blk rv" style="border-top:0">${tag}<span class="lbl-s">채점한 숙제</span><h2 class="h2" style="margin-top:6px">${esc(r.hw.what)}</h2>
      ${n <= 60 ? `<div class="dots" role="img" aria-label="${n}문제 중 ${sc.wrong.join(', ')}번 틀림">${Array.from({ length: n }, (_, k) => { const x = sc.wrong.includes(k + 1); return `<div class="dot${x ? ' x' : ''}" style="transition-delay:${k * 30}ms" title="${k + 1}번 ${x ? '틀림' : '맞음'}">${x ? k + 1 : ''}</div>`; }).join('')}</div>
      <div class="key"><span><i></i>맞음</span><span><i class="x"></i>틀림 (문제 번호)</span></div>` : ''}</section>`;
    const bk = r.hw.book || r.hw.what;   // 사진 채점이 없으면 숙제 범위(교재·쪽)를 대신 보여 줘요
    const items = r.hw.detail?.length ? r.hw.detail.map(d => [d.num, d.section || r.hw.unit, [d.book || r.hw.book, d.page ? d.page + '쪽' : ''].filter(Boolean).join(' ')]) : sc.wrong.map(q => [q, r.hw.unit, bk]);
    if (items.length) h += `<section class="blk rv"><span class="lbl-s">틀린 문제</span><h2 class="h2" style="margin-top:6px">${items.length}문제를 다시 풀어 보면 좋아요</h2>
      <ul class="wr">${items.slice(0, 12).map(([q, u, w]) => `<li><span class="q">${esc(String(q).replace(/^0+/, ''))}번</span><span class="u">${esc(w || '교재 정보 없음')}<span>${esc(u || '단원 정보 없음')}</span></span></li>`).join('')}</ul>${redoLine()}</section>`;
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
  let h = '';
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
  const arc = $('#arc'); if (!arc) return; const c = +arc.dataset.c, me = +arc.dataset.v;
  requestAnimationFrame(() => requestAnimationFrame(() => { arc.style.strokeDashoffset = c * (1 - me / 100);
    const t0 = performance.now(), d = reduce ? 0 : 1400;
    (function tick(t){ const p = d ? Math.min((t - t0) / d, 1) : 1; $('#bign').textContent = Math.round(me * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(tick); })(t0); }));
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

// ---------- 휴대폰 알림 켜기 ----------
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
async function pushState(){
  if (!('serviceWorker' in navigator)) return 'none';
  if (!('PushManager' in window)) return isIOS && !standalone ? 'ios-add' : 'none';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.register('/sw.js'); const sub = await reg.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}
async function turnOn(){
  const b = $('#pushgo'); b.disabled = true; b.textContent = '켜는 중';
  try {
    if (await Notification.requestPermission() !== 'granted') throw new Error('denied');
    const reg = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
    const { key } = await fetch('/api/push?a=key').then(r => r.json());
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((key.length + 3) % 4)), c => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    if (!R.sample){ const { error } = await sb.rpc('parent_subscribe', { p_key: K, p_sub: sub.toJSON() }); if (error) throw error; }
    renderPush('on');
  } catch (e) { console.error(e); renderPush(Notification.permission === 'denied' ? 'denied' : 'off', true); }
}
function renderPush(st, failed){
  const box = $('#pushbox');
  if (st === 'on'){ box.innerHTML = '<p class="on-push"><i></i>이 휴대폰으로 알림을 받고 있어요</p>'; return; }
  if (st === 'ios-add'){ box.innerHTML = `<div class="push"><b>도착 알림을 휴대폰으로 받으려면</b><ol><li>아래쪽 공유 버튼(네모에 위 화살표)을 눌러요.</li><li>'홈 화면에 추가'를 눌러요.</li><li>홈 화면에 생긴 'S과학 리포트'로 열고 '알림 받기'를 눌러요.</li></ol></div>`; return; }
  if (st === 'denied'){ box.innerHTML = `<div class="push"><b>알림이 꺼져 있어요</b><p>휴대폰 설정에서 이 사이트(또는 S과학 리포트)의 알림을 허용하면 도착 알림을 받을 수 있어요.</p></div>`; return; }
  if (st === 'off') box.innerHTML = `<div class="push"><b>도착하면 바로 알려 드릴까요?</b><p>${failed ? '알림을 켜지 못했어요. 한 번 더 눌러 주세요.' : '학원에 도착한 시각과 수업 리포트를 휴대폰 알림으로 보내 드려요. 무료예요.'}</p><div class="row"><button class="btn" id="pushgo" type="button">알림 받기</button></div></div>`;
  $('#pushgo')?.addEventListener('click', turnOn);
}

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
  renderPush(await pushState().catch(() => 'none'));
} catch (e) {
  console.error(e);
  $('#v-today').innerHTML = `<div class="err"><b>${String(e.message).includes('no_') ? '주소가 맞지 않아요' : '불러오지 못했어요'}</b>${String(e.message).includes('no_') ? '선생님께 받은 링크로 다시 열어 주세요.' : '인터넷 연결을 확인하고 새로고침해 주세요.'}</div>`;
  $('#nm').textContent = 'S과학 학부모 리포트';
}
