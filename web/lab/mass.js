// 화학 반응의 규칙 실험실(중3 과학): 1 질량 보존 · 2 일정 성분비 · 3 기체 반응 법칙
import { T, $, V, clamp, mat, mesh, rbox, cyl, createBench, seg, html, chrome, todo, plot, fitCv, FONT, glassware, liquid, sup, formula, snd, onPlane } from './bench.js';
const app = $('app'), bench = createBench(app), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), ease = u => u * u * (3 - 2 * u);
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const rnd = (a, b) => a + Math.random() * (b - a);
const dispose = o => { o.parent?.remove(o); };
// 저울
function scaleScr() { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 140; const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; let last = ''; return { tx, set(s) { if (s === last) return; last = s; const x = cv.getContext('2d'); x.fillStyle = '#d9e8dd'; x.fillRect(0, 0, 512, 140); x.fillStyle = '#12302a'; x.font = '800 100px Arial'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(s, 400, 76); x.font = '800 50px Arial'; x.fillText('g', 488, 90); tx.needsUpdate = true; } }; }
function makeScale(w, x) { const g = new T.Group(), sc = scaleScr(); g.position.x = x; g.add(mesh(rbox(w, .6, 3, .12), mat.dark(), [0, .3, 0]), mesh(rbox(w - .6, .1, 2.5, .04), mat.steel(), [0, .65, 0])); g.add(mesh(new T.PlaneGeometry(1.5, .41), new T.MeshBasicMaterial({ map: sc.tx, toneMapped: false }), [w / 2 - 1.1, .3, 1.51], false, false)); return { g, sc }; }
const table = (st, w) => st.add(mesh(rbox(w, .24, 4.4, .1), mat.wood(), [0, -.1, 0]));

/* ================= 1. 질량 보존 ================= */
const S1 = bench.newStage({ target: [0, 2.0, 0], dir: [0, .3, 1], size: [7.6, 5.4], az: .9 });
const FX = .7, TOP = 3.3, LY = .8, LH = 1.0, M0B = 180, CO2 = 44 / 100;
const A = { x: 5, mode: 'closed', ph: 'idle', prog: 0, esc: 0, lid: 0, lidGo: false, t: 0, ht: 0, hist: [], done: {}, mols: [], lumps: [], bubs: [], pourT: 0, grab: false, release: false };
const home = V(-1.7, .7, 0), dishG = new T.Group(), scale1 = makeScale(5.6, 0);
let flaskL, stopper, scr1;
{
  const st = S1.scene; table(st, 8.6); st.add(scale1.g); scr1 = scale1.sc;
  const fl = glassware(1.0, 2.6, { marks: [[.5], [.9, '50'], [1.3], [1.7, '100'], [2.1]] }); fl.position.set(FX, .7, 0); st.add(fl);
  flaskL = liquid(.95, '#cfeaf2', .3); flaskL.position.set(FX, 0, 0); flaskL.set(LY, LH); st.add(flaskL);
  stopper = new T.Group(); stopper.add(mesh(new T.CylinderGeometry(.98, .8, .4, 40), mat.rubber('#8c3b2a'), [0, .1, 0])); stopper.position.set(FX, TOP + .1, 0); st.add(stopper);
  const dish = mesh(new T.CylinderGeometry(.8, .62, .16, 40), mat.glass('#f2fafb', .6), [0, .08, 0]); dish.renderOrder = 6; dishG.add(dish); dishG.position.copy(home); st.add(dishG);
  const hit = new T.Mesh(new T.BoxGeometry(1.8, 1.0, 1.8), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = .3; dishG.add(hit);
  S1.drag(hit, { off: () => A.ph !== 'idle', start() { A.grab = true; hint(''); }, move(ray) { const p = onPlane(ray, V(0, 0, 1), V(0, 0, 0)); if (p) { dishG.position.x = clamp(p.x, -3, 3.4); dishG.position.y = clamp(p.y, .7, 4.6); } }, end() { A.grab = false; if (Math.abs(dishG.position.x - FX) < 1.3 && dishG.position.y > 3.2) A.release = true; } });
  const lm = new T.IcosahedronGeometry(1, 1), lmat = mat.paint('#f3efe4', .85); lmat.clearcoat = 0;
  for (let i = 0; i < 8; i++) { const m = new T.Mesh(lm, lmat); m.castShadow = true; m.userData = { a: rnd(-.45, .45), b: rnd(-.3, .3), r: rnd(.15, .21), fy: 0, vy: 0, fall: false }; m.scale.set(m.userData.r * 1.25, m.userData.r * .8, m.userData.r); st.add(m); A.lumps.push(m); }
  const bg = new T.SphereGeometry(1, 10, 8), bm = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75, depthWrite: false });
  for (let i = 0; i < 36; i++) { const b = new T.Mesh(bg, bm); b.visible = false; b.userData = { ph: Math.random() }; b.scale.setScalar(rnd(.03, .06)); b.renderOrder = 9; st.add(b); A.bubs.push(b); }
  const cm = mat.paint('#46515a', .4), om = mat.paint('#e2402e', .4), cg = new T.SphereGeometry(1, 18, 14);
  for (let i = 0; i < 12; i++) { const g = new T.Group(), c = new T.Mesh(cg, cm); c.scale.setScalar(.13); const a = new T.Mesh(cg, om), b = new T.Mesh(cg, om); a.scale.setScalar(.11); b.scale.setScalar(.11); a.position.x = -.22; b.position.x = .22; g.add(c, a, b); g.visible = false; g.userData = { v: V(rnd(-.6, .6), rnd(-.4, .4), rnd(-.6, .6)), w: rnd(.5, 1.5), esc: 0, born: false }; st.add(g); A.mols.push(g); }
}
const lbG = S1.label('CO₂ 기체', 'plain'); lbG.on = false;
const nMol = () => Math.round(A.x / 2.5 * 3), nLump = () => Math.round(A.x / 2.5 * 2.5 - 0.0) , mass0 = () => M0B + A.x;
function lumpHome(m, i) { const p = dishG.position, k = nLump(); m.visible = i < k; m.userData.fall = false; m.userData.vy = 0; m.position.set(p.x + Math.cos(i * 2.4) * .33, p.y + .24 + Math.floor(i / 4) * .12, p.z + Math.sin(i * 2.4) * .25); }
function reset1() {
  Object.assign(A, { ph: 'idle', prog: 0, esc: 0, lid: A.mode === 'closed' ? 0 : 1, lidGo: false, t: 0, ht: 0, release: false, grab: false, pourT: 0 }); A.hist = [[0, mass0()]];
  dishG.position.copy(home); dishG.rotation.z = 0; A.lumps.forEach((m, i) => { lumpHome(m, i); m.scale.set(m.userData.r * 1.25, m.userData.r * .8, m.userData.r); }); A.mols.forEach(g => { g.visible = false; g.userData.born = false; g.userData.esc = 0; });
  hint('접시를 끌어 용기 위로 가져가 놓아 보세요'); ui1();
}
function startPour() { if (A.ph !== 'idle') return; A.ph = 'pour'; A.pourT = 0; A.release = false; hint(''); }
function fall1(dt) { // 접시에서 떨어진 덩어리
  A.lumps.forEach((m, i) => { const u = m.userData; if (!m.visible) return; if (A.ph === 'pour' && A.pourT > .35 + i * .07) u.fall = true; if (!u.fall) return; u.vy += 14 * dt; m.position.y -= u.vy * dt; m.position.x = damp(m.position.x, FX + u.a, 5, dt); m.position.z = damp(m.position.z, u.b, 5, dt); const fl = LY + .18 + (i % 4) * .05; if (m.position.y < fl) { m.position.y = fl; u.vy = 0; if (!u.in) { u.in = true; snd.plop(); } } });
}
function gasBox(g) { const p = g.position; const R = .72; const h = Math.hypot(p.x - FX, p.z); if (h > R) { p.x = FX + (p.x - FX) * R / h; p.z *= R / h; g.userData.v.x *= -.8; g.userData.v.z *= -.8; } }
S1.tick = (dt, tm) => {
  const D = dishG.position;
  if (A.ph === 'idle') { if (!A.grab) { D.lerp(home, 1 - Math.exp(-6 * dt)); } dishG.rotation.z = damp(dishG.rotation.z, 0, 8, dt); A.lumps.forEach((m, i) => { if (!m.userData.fall) lumpHome(m, i); }); if (A.release) { A.release = false; startPour(); } }
  else if (A.ph === 'pour') { A.pourT += dt; D.x = damp(D.x, FX, 7, dt); D.y = damp(D.y, 3.75, 7, dt); dishG.rotation.z = damp(dishG.rotation.z, A.pourT > .25 ? -1.15 : 0, 9, dt); A.lumps.forEach((m, i) => { if (!m.userData.fall) lumpHome(m, i); });
    if (A.pourT > .9) { A.ph = 'react'; A.t = 0; snd.noise(2.5, .06, 3200, .8); } }
  else { D.lerp(home, 1 - Math.exp(-3 * dt)); dishG.rotation.z = damp(dishG.rotation.z, 0, 6, dt); }
  if (A.ph === 'pour' || A.ph === 'react' || A.ph === 'done') fall1(dt);
  // 반응
  if (A.ph === 'react') { A.t += dt; A.prog = clamp(A.t / 4.2, 0, 1); if (A.prog >= 1) { A.ph = 'done'; A.done[A.x] = A.done[A.x] || {}; A.done[A.x][A.mode] = 1; if (A.mode === 'closed') td1.ok('closed'); if (Object.keys(A.done).length >= 2) td1.ok('amt'); hint(''); } }
  if (A.ph !== 'idle') A.ht += dt;
  // 마개와 기체
  if (A.mode === 'open') A.esc = A.prog; else if (A.lidGo) A.esc = clamp(A.esc + dt / 2.4, 0, 1);
  if (A.lidGo && A.mode === 'closed') A.lid = damp(A.lid, 1, 5, dt); else A.lid = damp(A.lid, A.mode === 'open' ? 1 : 0, 5, dt);
  stopper.position.set(FX + A.lid * 2.2, TOP + .1 + A.lid * 1.7, 0); stopper.rotation.z = -A.lid * .9;
  if (A.esc >= .999 && !A.escOk) { A.escOk = true; td1.ok('open'); } if (A.esc < .001) A.escOk = false;
  // 거품과 덩어리 녹음
  const n = nLump(); A.lumps.forEach((m, i) => { if (!m.visible) return; const s = A.ph === 'idle' || A.ph === 'pour' ? 1 : 1 - A.prog; const u = m.userData; m.scale.set(u.r * 1.25 * s, u.r * .8 * s, u.r * s); m.rotation.y += dt * (u.fall ? 2 : 0); });
  const act = A.ph === 'react' ? 1 : 0; A.bubs.forEach((b, i) => { const u = b.userData; b.visible = act && i < 10 + n * 2; if (!b.visible) return; u.ph = (u.ph + dt * (.6 + .5 * (i % 3) / 2)) % 1; const a = i * 2.39; b.position.set(FX + Math.cos(a) * .55 * (.4 + (i % 5) / 8), LY + .2 + u.ph * (LH - .2), Math.sin(a) * .5 * (.4 + (i % 4) / 6)); });
  flaskL.tint(new T.Color('#cfeaf2'), .3);
  // 이산화 탄소 분자
  const N = nMol(), top = TOP - .1; let gone = 0;
  A.mols.forEach((g, i) => {
    const u = g.userData; if (i >= N) { g.visible = false; return; }
    if (!u.born && A.prog >= (i + 1) / N - .02) { u.born = true; g.position.set(FX + rnd(-.4, .4), LY + LH + .05, rnd(-.4, .4)); u.esc = 0; u.out = false; }
    if (!u.born) { g.visible = false; return; }
    if (!u.out && A.esc >= (i + 1) / N - .001 && A.esc > 0 && (A.lid > .55 || A.mode === 'open')) u.out = true;
    g.visible = true; const p = g.position;
    if (u.out) { u.esc += dt; p.x += (u.v.x * .5) * dt; p.z += u.v.z * .5 * dt; p.y += (1.1 + u.esc * .9) * dt; const k = clamp(1 - (p.y - (TOP + .2)) / 1.6, 0, 1); g.scale.setScalar(Math.max(.01, Math.min(1, k * 1.2))); if (p.y > TOP + 2.2) g.visible = false; gone += g.visible ? 0 : 1; }
    else { g.scale.setScalar(1); u.v.x += rnd(-1, 1) * 5 * dt; u.v.y += rnd(-1, 1) * 5 * dt; u.v.z += rnd(-1, 1) * 5 * dt; const s = u.v.length(); if (s > .9) u.v.multiplyScalar(.9 / s); p.addScaledVector(u.v, dt); gasBox(g); const lo = LY + LH + .12, hi = top - .05; if (p.y < lo) { p.y = lo; u.v.y = Math.abs(u.v.y); } if (p.y > hi) { p.y = hi; u.v.y = -Math.abs(u.v.y); } }
    g.rotation.y += dt * u.w; g.rotation.z += dt * u.w * .6;
  });
  // 저울과 그래프
  const M = mass0() - CO2 * A.x * A.esc; scr1.set(M.toFixed(1));
  if (A.ph !== 'idle' && (!A.hl || A.ht - A.hl > .1)) { A.hl = A.ht; A.hist.push([A.ht, M]); }
  if (A.ph === 'idle') A.hl = 0;
  const lost = CO2 * A.x * A.esc, gasIn = A.mols.filter(g => g.userData.born && !g.userData.out).length;
  html($('m_0'), `${mass0().toFixed(1)} g`); html($('m_1'), `${M.toFixed(1)} g`); html($('m_2'), `${lost.toFixed(1)} g`); html($('m_3'), `${(M + lost).toFixed(1)} g`);
  lbG.pos.set(FX + .4, LY + LH + .55, .9); lbG.on = A.prog > .3 && A.esc < .05; lbG.e.innerHTML = sup('CO_2 기체');
  // 식
  fx.set({ b: { t: `${mass0().toFixed(1)} g`, n: mass0() / 200, v: mass0(), q: .05 }, a: { t: `${M.toFixed(1)} g`, n: M / 200, v: M, q: .05 }, g: { t: `${lost.toFixed(1)} g`, n: lost / 4, v: lost, q: .05 } }, dt);
  g1();
  const key = A.ph + (A.esc > .999 ? 'E' : A.esc > .02 ? 'e' : '') + A.mode; if (A.key !== key) { A.key = key; ui1(); }
};
let fx, mkFx = k => {
  fx = k === 'mass' ? formula($('fx'), [{ k: 'b', sym: '전', name: '반응 전 전체 질량', color: '#7fc0ff', up: 1 }, '=', { k: 'a', sym: '후', name: '저울에 남은 질량', color: '#ffd166', up: 1 }, '+', { k: 'g', sym: '기체', name: '빠져나간 기체 질량', color: '#ff9c8a', up: 1 }])
    : k === 'ratio' ? formula($('fx'), [{ k: 'm', sym: R.mt === 'cu' ? '구리' : '마그네슘', name: '금속 질량', color: R.mt === 'cu' ? '#ffa261' : '#b6c5cc', up: 1 }, '+', { k: 'o', sym: '산소', name: '결합한 산소 질량', color: '#ff7a6b', up: 1 }, '=', { k: 'x', sym: R.mt === 'cu' ? '산화 구리' : '산화 마그네슘', name: '가열한 뒤 질량', color: '#9ef0cf', up: 1 }])
    : formula($('fx'), [{ k: 'a', sym: sup(RX[G.r].a.f), name: '반응한 부피', color: RX[G.r].a.c, up: 1 }, '+', { k: 'b', sym: sup(RX[G.r].b.f), name: '반응한 부피', color: RX[G.r].b.c, up: 1 }, '→', { k: 'p', sym: sup(RX[G.r].p.f), name: '생긴 부피', color: RX[G.r].p.c, up: 1 }]);
};
const td1 = todo($('todoM'));
const g1 = plot($('graph'), () => { const m0 = mass0(), lo = Math.floor(m0 - 4), mx = Math.max(10, Math.ceil((A.ht + 1) / 2) * 2); return { x: [0, mx, mx > 14 ? 2 : 1], y: [lo, lo + 5, 1], xl: '시간(초)', yl: '저울 눈금(g)', series: [{ color: '#ffc552', pts: A.hist.length > 1 ? A.hist : [[0, m0], [.01, m0]], dots: false }] }; });
const ELEM = { Ca: ['#9b6bd6'], C: ['#4a5560'], O: ['#e2402e'], H: ['#2d8fe6'], Cl: ['#1e9a5c'] };
function ui1() {
  const closed = A.mode === 'closed', esc = A.esc > .999, run = A.ph === 'react';
  const before = { Ca: 1, C: 1, O: 3, H: 2, Cl: 2 }, now = { ...before }; if (esc) { now.C = 0; now.O = 1; }
  const row = (t, o, mark) => `<div class="row"><span>${t}</span>${Object.keys(ELEM).map(k => `<div class="cell${mark && o[k] !== before[k] ? ' lost' : ''}"><i style="--k:${ELEM[k][0]}"></i><b>${o[k]}</b><span>${k}</span></div>`).join('')}</div>`;
  html($('atoms'), row('반응 전', before) + row('지금', now, true) + (esc ? `<p class="note">C 1개, O 2개가 CO<sub>2</sub>로 공기 중에 나갔어요. 나간 기체까지 세면 처음과 똑같아요.</p>` : ''));
  $('pour').disabled = A.ph !== 'idle'; $('lid').disabled = !(A.ph === 'done' && closed && !A.lidGo); $('lid').hidden = !closed; $('pour').textContent = '탄산 칼슘 넣기';
  const lost = (CO2 * A.x).toFixed(1);
  if (A.ph === 'idle') { html($('say'), `${closed ? '닫힌' : '열린'} 용기예요. 저울은 ${mass0().toFixed(1)} g을 가리켜요.`); html($('why'), `<li>접시의 탄산 칼슘(달걀 껍데기 성분)과 용기의 묽은 염산이 아직 만나기 전이에요.</li><li>접시를 끌어 용기 위로 가져가 놓거나 <b>탄산 칼슘 넣기</b>를 눌러요.</li>`); }
  else if (A.ph === 'pour' || run) { html($('say'), '거품이 생겨요. 기체가 나오는 중이에요.'); html($('why'), `<li>탄산 칼슘 + 염산 → 염화 칼슘 + 물 + <b>이산화 탄소</b></li><li>${closed ? '뚜껑이 닫혀 있어서 기체가 갈 곳이 없어요. 저울을 보세요.' : '뚜껑이 열려 있어서 기체가 공기 중으로 나가요. 저울을 보세요.'}</li>`); }
  else if (A.ph === 'done' && closed && A.esc < .02) { html($('say'), '기체가 생겼는데도 저울 눈금은 그대로예요.'); html($('why'), `<li>이산화 탄소가 용기 안에 모두 있어서 <b>반응 전 질량 = 반응 후 질량</b>이에요.</li><li>물질을 이루는 <b>원자의 종류와 수는 그대로</b>예요. 원자의 배열만 달라졌어요.</li><li><b>뚜껑 열기</b>를 눌러 보세요.</li>`); }
  else { html($('say'), `눈금이 ${lost} g 줄었어요. 질량이 사라진 게 아니에요.`); html($('why'), `<li>줄어든 ${lost} g은 공기 중으로 나간 <b>이산화 탄소의 질량</b>이에요.</li><li>눈금 + 나간 기체 = ${mass0().toFixed(1)} g으로, 반응 전 질량과 같아요.</li><li>그래서 기체가 생기는 반응은 <b>닫힌 용기</b>에서 재야 질량 보존을 확인할 수 있어요.</li>`); }
}
seg('mode', v => { A.mode = v; $('mode').set(v); reset1(); }); seg('amt', v => { A.x = +v; $('amt').set(v); reset1(); });
$('pour').onclick = () => { startPour(); }; $('lid').onclick = () => { A.lidGo = true; snd.tap(); ui1(); }; $('reset').onclick = reset1;
$('amt').set(5);

/* ================= 2. 일정 성분비 ================= */
const S2 = bench.newStage({ target: [0, 1.9, 0], dir: [0, .3, 1], size: [10.4, 5.2], az: .9 });
const MET = { cu: { n: '구리', ox: '산화 구리(Ⅱ)', r: .25, c0: '#c8672f', c1: '#17171a', f: '#4d9bd6' }, mg: { n: '마그네슘', ox: '산화 마그네슘', r: 2 / 3, c0: '#c5ced2', c1: '#f4f3ec', f: '#ffffff' } };
const R = { mt: 'cu', m: 4, ph: 'idle', t: 0, pts: { cu: [], mg: [] }, done: {} }, CS = V(-2.6, .7, 0), CT = V(2.6, 2.15, 0);
let cru, powder, flame, flameL, scr2, glowL;
{
  const st = S2.scene; table(st, 11.6); const sc = makeScale(4.4, -2.6); st.add(sc.g); scr2 = sc.sc;
  // 삼발이와 가스버너
  const tx = 2.6; for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, leg = mesh(cyl(.05, 2.1, 10), mat.steel(), [tx + Math.cos(a) * .7, 1.05, Math.sin(a) * .7]); leg.rotation.set(Math.sin(a) * .1, 0, -Math.cos(a) * .1); st.add(leg); }
  const ring = mesh(new T.TorusGeometry(.78, .05, 8, 36), mat.steel(), [tx, 2.08, 0]); ring.rotation.x = Math.PI / 2; st.add(ring);
  st.add(mesh(cyl(.5, .14, 30), mat.dark(), [tx, .07, 0]), mesh(cyl(.1, .95, 18), mat.steel(), [tx, .6, 0]), mesh(cyl(.13, .12, 18), mat.dark(), [tx, 1.1, 0]));
  flame = new T.Group(); const fm = new T.MeshBasicMaterial({ color: '#4aa8ff', transparent: true, opacity: .8, toneMapped: false }); const f1 = new T.Mesh(new T.ConeGeometry(.17, .85, 16), fm); f1.position.y = .45; const f2 = new T.Mesh(new T.ConeGeometry(.1, .5, 16), new T.MeshBasicMaterial({ color: '#c9e8ff', toneMapped: false })); f2.position.y = .27; flame.add(f1, f2); flame.position.set(tx, 1.15, 0); flame.visible = false; st.add(flame);
  flameL = new T.PointLight('#8fc6ff', 0, 8, 2); flameL.position.set(tx, 1.9, .3); st.add(flameL); glowL = new T.PointLight('#ffffff', 0, 8, 2); glowL.position.set(tx, 2.9, .6); st.add(glowL);
  cru = new T.Group(); const bowl = new T.Mesh(new T.LatheGeometry([[0, .02], [.42, .02], [.72, .4], [.8, .56], [.74, .56], [.66, .42], [.38, .12], [0, .1]].map(p => new T.Vector2(...p)), 40), new T.MeshStandardMaterial({ color: '#efe9df', roughness: .55, side: T.DoubleSide })); bowl.castShadow = true; cru.add(bowl);
  powder = new T.Mesh(new T.SphereGeometry(.6, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: MET.cu.c0, roughness: .85, metalness: .2 })); powder.position.y = .12; powder.castShadow = true; cru.add(powder); cru.position.copy(CS); st.add(cru);
}
const lbR = S2.label('', 'plain'); lbR.on = false; const lbC = S2.label('받침 접시'); lbC.on = false;
const oxOf = m => m * (1 + MET[R.mt].r), oOf = m => m * MET[R.mt].r;
function reset2(keep) { R.ph = 'idle'; R.t = 0; if (!keep) R.pts = { cu: [], mg: [] }; cru.position.copy(CS); powder.material.color.set(MET[R.mt].c0); lbR.on = false; $('rmv').textContent = `${R.m.toFixed(1)} g`; hint(''); ui2(); mkFx('ratio'); }
S2.tick = (dt, tm) => {
  const M = MET[R.mt]; let col = 0, fl = 0, sh = 0;
  if (R.ph !== 'idle' && R.ph !== 'done') R.t += dt;
  if (R.ph === 'go') { const u = ease(clamp(R.t / .9, 0, 1)); cru.position.lerpVectors(CS, CT, u); cru.position.y += Math.sin(u * Math.PI) * 1.2; if (R.t > .9) { R.ph = 'heat'; R.t = 0; snd.noise(3, .05, 1400, .5); } }
  else if (R.ph === 'heat') { cru.position.copy(CT); fl = 1; col = clamp((R.t - .3) / 2.2, 0, 1); if (R.t > 3) { R.ph = 'back'; R.t = 0; } }
  else if (R.ph === 'back') { col = 1; const u = ease(clamp(R.t / .9, 0, 1)); cru.position.lerpVectors(CT, CS, u); cru.position.y += Math.sin(u * Math.PI) * 1.2; if (R.t > .9) { R.ph = 'done'; R.t = 0; const k = R.mt, P = R.pts[k], i = P.findIndex(p => p[0] === R.m); if (i >= 0) P.splice(i, 1); P.push([R.m, oxOf(R.m), oOf(R.m)]); R.done[k] = R.done[k] || new Set(); R.done[k].add(R.m); snd.ok(); if (k === 'cu') { td2.ok('first'); if (R.done.cu.size >= 3) td2.ok('line'); } else td2.ok('mg'); ui2(); } }
  else if (R.ph === 'done') col = 1;
  powder.material.color.set(M.c0).lerp(new T.Color(M.c1), ease(col)); powder.scale.set(1, .5 + R.m / 8 * .5 + col * .06, 1); powder.scale.x = powder.scale.z = .75 + R.m / 8 * .5;
  flame.visible = fl > 0; if (fl) { flame.scale.set(1 + Math.sin(tm * 30) * .08, 1 + Math.sin(tm * 23) * .12, 1); } flameL.intensity = fl * 50;
  const mgb = R.mt === 'mg' && R.ph === 'heat' && R.t > .3 && R.t < 2.6; glowL.intensity = damp(glowL.intensity, mgb ? 320 : 0, 8, dt); if (mgb) { powder.material.emissive.set('#ffffff'); powder.material.emissiveIntensity = 1.2; } else { powder.material.emissive.set('#000000'); powder.material.emissiveIntensity = 0; }
  // 저울 눈금
  const onS = R.ph === 'idle' || R.ph === 'done' ? 1 : 0, shown = R.ph === 'done' ? oxOf(R.m) : R.m; scr2.set(onS ? shown.toFixed(1) : '0.0');
  lbR.on = R.ph === 'done'; lbR.pos.set(CS.x, 2.5, 0); lbR.set(`+ 산소 ${oOf(R.m).toFixed(1)} g`); lbR.e.className = 'lb big';
  const done = R.ph === 'done'; html($('r_0'), `${R.m.toFixed(1)} g`); html($('r_1'), done ? `${oxOf(R.m).toFixed(1)} g` : '-'); html($('r_2'), done ? `${oOf(R.m).toFixed(1)} g` : '-');
  const ratio = R.mt === 'cu' ? [4, 1] : [3, 2]; html($('r_3'), `<span style="color:${R.mt === 'cu' ? '#d2703a' : '#5c7580'}">${ratio[0]}</span> : <span style="color:#d23b2e">${ratio[1]}</span>`);
  const on = done || R.ph === 'back';
  fx.set({ m: { t: `${R.m.toFixed(1)} g`, n: R.m / 8, v: R.m, q: .05 }, o: { t: on ? `${oOf(R.m).toFixed(1)} g` : '-', n: on ? oOf(R.m) / 8 : 0, v: on ? oOf(R.m) : 0, q: .05 }, x: { t: on ? `${oxOf(R.m).toFixed(1)} g` : '-', n: on ? oxOf(R.m) / 14 : 0, v: on ? oxOf(R.m) : 0, q: .05 } }, dt);
  g2();
  const nk = R.ph; if (R.k !== nk) { R.k = nk; ui2(); }
};
const td2 = todo($('todoR'));
const g2 = plot($('graph'), () => { const M = MET[R.mt], P = R.pts[R.mt].slice().sort((a, b) => a[0] - b[0]); return { x: [0, 8, 1], y: [0, 14, 2], xl: `${M.n} 질량(g)`, yl: '질량(g)', series: [{ color: '#7fe3b5', dots: true, w: 2.2, line: P.length > 1, pts: P.map(p => [p[0], p[1]]) }, { color: '#ff7a6b', dots: true, w: 2.2, line: P.length > 1, pts: P.map(p => [p[0], p[2]]) }] }; });
function ui2() {
  const M = MET[R.mt], rr = R.mt === 'cu' ? [4, 1] : [3, 2], c = R.mt === 'cu' ? '#d2703a' : '#8aa0a8', idle = R.ph === 'idle', done = R.ph === 'done';
  $('r_n0').textContent = `${M.n} 질량`; $('r_w').textContent = '';
  html($('atom2'), `<div class="pair"><span class="ball" style="width:46px;height:46px;background:${c}">${R.mt === 'cu' ? 'Cu' : 'Mg'}</span><span>+</span><span class="ball" style="width:30px;height:30px;background:#d23b2e;font-size:13px">O</span><span>→ 1 : 1 로 결합</span></div><div class="ratio"><i style="flex:${rr[0]};background:${c}">${M.n} ${rr[0]}</i><i style="flex:${rr[1]};background:#d23b2e">산소 ${rr[1]}</i></div><p>원자 <b>개수</b>는 1 : 1이지만 ${R.mt === 'cu' ? '구리 원자 하나가 산소 원자 하나보다 4배' : '마그네슘 원자 하나가 산소 원자 하나의 1.5배'} 무거워서 <b>질량비</b>는 ${rr[0]} : ${rr[1]}이에요.</p>`);
  $('heat').disabled = !idle && !done;
  if (idle) { html($('say'), `${M.n} ${R.m.toFixed(1)} g을 가열해 볼까요?`); html($('why'), `<li>금속을 공기 중에서 가열하면 산소와 결합해 <b>${M.ox}</b>이 돼요.</li><li>가열하기 전후의 질량을 비교해 보세요.</li>`); }
  else if (R.ph === 'go' || R.ph === 'heat' || R.ph === 'back') { html($('say'), '가열하는 중이에요. 색이 변해요.'); html($('why'), `<li>${M.n}이 공기 중 산소와 결합하고 있어요.</li>`); }
  else { html($('say'), `${R.m.toFixed(1)} g이 ${oxOf(R.m).toFixed(1)} g이 됐어요. ${oOf(R.m).toFixed(1)} g이 늘었어요.`); html($('why'), `<li>늘어난 질량은 결합한 <b>산소의 질량</b>이에요.</li><li>${M.n} : 산소 = <b>${rr[0]} : ${rr[1]}</b>. 양을 바꿔도 이 비는 같아요. 이것이 <b>일정 성분비 법칙</b>이에요.</li><li>그래프의 점이 원점을 지나는 한 직선 위에 놓여요.</li>`); }
}
seg('metal', v => { R.mt = v; $('metal').set(v); reset2(true); });
$('rm').oninput = () => { R.m = +$('rm').value; if (R.ph === 'done') R.ph = 'idle'; reset2(true); };
$('heat').onclick = () => { if (R.ph === 'done') { cru.position.copy(CS); } R.ph = 'go'; R.t = 0; hint(''); snd.tap(); ui2(); }; $('rclr').onclick = () => reset2(false);

/* ================= 3. 기체 반응 법칙 ================= */
const RX = [
  { a: { f: 'H_2', n: '수소', c: '#4aa3ff' }, b: { f: 'Cl_2', n: '염소', c: '#3dbb6c' }, p: { f: 'HCl', n: '염화 수소', c: '#ffb347' }, ca: 1, cb: 1, cp: 2 },
  { a: { f: 'H_2', n: '수소', c: '#4aa3ff' }, b: { f: 'O_2', n: '산소', c: '#ff6a55' }, p: { f: 'H_2O', n: '수증기', c: '#7fd3e6' }, ca: 2, cb: 1, cp: 2 },
  { a: { f: 'N_2', n: '질소', c: '#9a7cff' }, b: { f: 'H_2', n: '수소', c: '#4aa3ff' }, p: { f: 'NH_3', n: '암모니아', c: '#f2a0d0' }, ca: 1, cb: 3, cp: 2 }
];
const G = { r: 0, a: 30, b: 30, ph: 'idle', t: 0, done: {} }, JX = [-3.3, -.2, 3.0], JH = 5.0, KU = .04, UNIT = 5;
const S3 = bench.newStage({ target: [0, 2.7, 0], dir: [0, .22, 1], size: [10.6, 6.3], az: .9 });
const jars = [];
{
  const st = S3.scene; table(st, 11.6);
  const gm = ((c) => () => new T.MeshStandardMaterial({ color: c, roughness: .3, emissive: c, emissiveIntensity: .35 }));
  JX.forEach((x, k) => {
    const g = new T.Group(); g.position.x = x; st.add(g); g.add(glassware(.8, JH, { marks: Array.from({ length: 6 }, (_, i) => [.1 + (i + 1) * 20 * KU, String((i + 1) * 20)]), lip: .04 }));
    const pis = new T.Group(); pis.add(mesh(new T.CylinderGeometry(.77, .77, .14, 40), mat.paint('#5d6e75', .4), [0, 0, 0]), mesh(cyl(.07, 1.1, 12), mat.steel(), [0, .55, 0]), mesh(new T.SphereGeometry(.17, 16, 12), mat.paint('#16313a', .4), [0, 1.15, 0])); g.add(pis);
    jars.push({ g, pis, ps: [], n: 0, v: 0, k });
  });
  const pg = new T.SphereGeometry(1, 18, 14);
  jars.forEach(j => { for (let i = 0; i < 26; i++) { const m = new T.Mesh(pg, new T.MeshStandardMaterial({ roughness: .25, emissiveIntensity: .38 })); m.scale.setScalar(0); m.userData = { v: V(rnd(-.7, .7), rnd(-.7, .7), rnd(-.7, .7)), s: 0 }; m.position.set(rnd(-.4, .4), rnd(.3, 1), rnd(-.4, .4)); j.g.add(m); j.ps.push(m); } });
}
const jl = [S3.label(''), S3.label(''), S3.label('')], jv = [S3.label('', 'big'), S3.label('', 'big'), S3.label('', 'big')];
const spark = new T.PointLight('#ffd27a', 0, 8, 2); spark.position.set(JX[2], 2.2, .8); S3.scene.add(spark);
const planned = () => { const x = RX[G.r], xi = Math.min(G.a / x.ca, G.b / x.cb); return { ua: xi * x.ca, ub: xi * x.cb, up: xi * x.cp, la: G.a - xi * x.ca, lb: G.b - xi * x.cb }; };
const vols = u => { const p = planned(), s = G.ph === 'idle' ? 0 : G.ph === 'run' ? ease(clamp(G.t / 2.2, 0, 1)) : 1; return [G.a - p.ua * s, G.b - p.ub * s, p.up * s]; };
function setJar(k) { const x = RX[G.r], c = [x.a.c, x.b.c, x.p.c][k]; jars[k].ps.forEach(m => { m.material.color.set(c); m.material.emissive.set(c); }); jl[k].e.innerHTML = sup([x.a, x.b, x.p][k].f) + ' ' + [x.a, x.b, x.p][k].n; }
function reset3() { G.ph = 'idle'; G.t = 0; [0, 1, 2].forEach(setJar); mkFx('gas'); $('g_n0').textContent = RX[G.r].a.n; $('g_n1').textContent = RX[G.r].b.n; $('g_n2').textContent = RX[G.r].p.n; $('g_la').textContent = RX[G.r].a.n + ' 부피'; $('g_lb').textContent = RX[G.r].b.n + ' 부피'; $('gav').textContent = G.a + ' mL'; $('gbv').textContent = G.b + ' mL'; hint(''); ui3(); }
S3.tick = (dt, tm) => {
  if (G.ph === 'run') { G.t += dt; if (G.t > 2.2) { G.ph = 'done'; fin3(); } }
  const v = vols();
  jars.forEach((j, k) => {
    const y = .12 + v[k] * KU; j.pis.position.y = damp(j.pis.position.y, y, 14, dt); const cnt = Math.round(v[k] / UNIT + .0001);
    j.ps.forEach((m, i) => { const u = m.userData, on = i < cnt; u.s = damp(u.s, on ? .17 : 0, 9, dt); m.scale.setScalar(Math.max(1e-3, u.s)); m.visible = u.s > .006; if (!m.visible) return; u.v.x += rnd(-1, 1) * 6 * dt; u.v.y += rnd(-1, 1) * 6 * dt; u.v.z += rnd(-1, 1) * 6 * dt; const s = u.v.length(); if (s > 1) u.v.multiplyScalar(1 / s); const p = m.position; p.addScaledVector(u.v, dt); const R2 = .6, h = Math.hypot(p.x, p.z); if (h > R2) { p.x *= R2 / h; p.z *= R2 / h; u.v.x *= -1; u.v.z *= -1; } const lo = .3, hi = Math.max(.45, j.pis.position.y - .26); if (p.y < lo) { p.y = lo; u.v.y = Math.abs(u.v.y); } if (p.y > hi) { p.y = hi; u.v.y = -Math.abs(u.v.y); } });
    jl[k].pos.set(JX[k], 0, .95); jv[k].pos.set(JX[k] + (k < 2 ? 0 : 0), j.pis.position.y + 1.45, 0); const n = [G.a, G.b, 0][k]; jv[k].set(`${(+v[k].toFixed(1))} mL`);
  });
  spark.intensity = G.ph === 'run' ? Math.sin(clamp(G.t / 2.2, 0, 1) * Math.PI) * 180 : 0;
  const p = planned(), cur = G.ph === 'idle' ? [0, 0, 0] : [p.ua, p.ub, p.up], s = G.ph === 'run' ? ease(clamp(G.t / 2.2, 0, 1)) : G.ph === 'done' ? 1 : 0;
  fx.set({ a: { t: `${(p.ua * s).toFixed(1).replace('.0', '')} mL`, n: p.ua * s / 60, v: p.ua * s, q: .5 }, b: { t: `${(p.ub * s).toFixed(1).replace('.0', '')} mL`, n: p.ub * s / 60, v: p.ub * s, q: .5 }, p: { t: `${(p.up * s).toFixed(1).replace('.0', '')} mL`, n: p.up * s / 120, v: p.up * s, q: .5 } }, dt);
  html($('g_0'), `${+v[0].toFixed(1)} mL`); html($('g_1'), `${+v[1].toFixed(1)} mL`); html($('g_2'), `${+v[2].toFixed(1)} mL`);
  html($('g_3'), G.ph === 'done' ? `${+p.ua.toFixed(1)} : ${+p.ub.toFixed(1)} : ${+p.up.toFixed(1)}` : '-'); g3();
};
function fin3() {
  const p = planned(), x = RX[G.r], left = p.la > .01 || p.lb > .01; if (G.r === 0 && G.a === G.b) td3.ok('hcl'); if (left) td3.ok('left'); if (G.r > 0 && !left) td3.ok('exact'); snd.ok(); ui3();
}
const td3 = todo($('todoG'));
const g3 = (() => {
  const cv = $('graph');
  return () => {
    const f = fitCv(cv); if (!f) return; const { x, W, H } = f, X = RX[G.r], p = planned(), L = 54, B = 28, Tp = 20, w = W - L - 20, h = H - B - Tp; const done = G.ph === 'done', s = done ? 1 : G.ph === 'run' ? ease(clamp(G.t / 2.2, 0, 1)) : 0;
    const bef = [G.a, G.b, 0], aft = [G.a - p.ua * s, G.b - p.ub * s, p.up * s], mx = 120, Y = v => Tp + h - v / mx * h, cols = [X.a.c, X.b.c, X.p.c], names = [X.a, X.b, X.p];
    x.font = FONT(12); x.textBaseline = 'middle'; x.textAlign = 'right'; for (let v = 0; v <= mx; v += 20) { x.strokeStyle = v ? 'rgba(160,205,215,.16)' : 'rgba(200,228,232,.6)'; x.beginPath(); x.moveTo(L, Y(v) + .5); x.lineTo(L + w, Y(v) + .5); x.stroke(); x.fillStyle = '#a9c4c9'; x.fillText(v, L - 7, Y(v)); } x.textAlign = 'left'; x.fillStyle = '#e6f1f2'; x.fillText('부피(mL)', 8, 9);
    const gw = w / 3, bw = Math.min(46, gw / 3);
    [0, 1, 2].forEach(k => { const cx = L + gw * k + gw / 2; [[bef[k], .45, 0], [aft[k], 1, 1]].forEach(([v, a, j]) => { if (!(j === 0 && k === 2)) { const bx = cx + (j ? 4 : -bw - 4); x.globalAlpha = a; x.fillStyle = cols[k]; x.fillRect(bx, Y(v), bw, Y(0) - Y(v)); x.globalAlpha = 1; x.fillStyle = '#e6f1f2'; x.textAlign = 'center'; x.fillText(+v.toFixed(1), bx + bw / 2, Math.min(Y(v) - 9, Y(0) - 9)); } }); x.fillStyle = cols[k]; x.textAlign = 'center'; x.font = FONT(13); x.fillText(names[k].n, cx, H - 10); x.font = FONT(12); });
    x.fillStyle = '#a9c4c9'; x.textAlign = 'right'; x.fillText('흐린 막대 = 반응 전, 진한 막대 = 반응 후', W - 10, 9);
  };
})();
function ui3() {
  const x = RX[G.r], p = planned(), idle = G.ph === 'idle', done = G.ph === 'done', na = sup(x.a.f), nb = sup(x.b.f), np = sup(x.p.f), eq = `${x.ca > 1 ? x.ca : ''}${na} + ${x.cb > 1 ? x.cb : ''}${nb} → ${x.cp > 1 ? x.cp : ''}${np}`;
  $('gmix').disabled = !idle; const lbt = s => `${+s.toFixed(1)} mL`;
  if (idle) { html($('say'), `${x.a.n} ${G.a} mL와 ${x.b.n} ${G.b} mL를 반응시켜 볼까요?`); html($('why'), `<li>${eq}</li><li>온도와 압력이 같으면 기체는 <b>분자 수에 비례하는 부피</b>를 가져요.</li><li>한 칸 = 5 mL. 부피를 바꿔 가며 어떤 비로 반응하는지 찾아보세요.</li>`); }
  else if (!done) { html($('say'), '반응하는 중이에요.'); html($('why'), `<li>${eq}</li>`); }
  else {
    const left = p.la > .01 ? [x.a, p.la] : p.lb > .01 ? [x.b, p.lb] : null; html($('say'), left ? `${left[0].n} ${lbt(left[1])}가 남았어요.` : '하나도 남지 않고 모두 반응했어요.');
    html($('why'), `<li>반응한 부피비 = <b>${x.a.n} : ${x.b.n} : ${x.p.n} = ${+p.ua.toFixed(1)} : ${+p.ub.toFixed(1)} : ${+p.up.toFixed(1)} = ${x.ca} : ${x.cb} : ${x.cp}</b>. 반응식의 <b>계수비</b>와 같아요.</li>${left ? `<li>${left[0].n}은 반응할 상대가 모자라서 ${lbt(left[1])}가 그대로 남았어요. 남은 양은 반응식 비율에 넣지 않아요.</li>` : '<li>두 기체의 부피가 계수비와 꼭 맞아서 남은 기체가 없어요.</li>'}<li>${x.p.n}의 부피는 ${x.cp === x.ca + x.cb ? '반응한 기체 부피의 합과 같아요.' : `반응한 부피의 합(${+(p.ua + p.ub).toFixed(1)} mL)과 달라요. 부피는 더해지지 않고 <b>계수비</b>로 정해져요. 질량 보존과 달리 기체 반응에서 부피의 합은 보존되지 않아요.`}</li>`);
  }
}
seg('rxn', v => { G.r = +v; $('rxn').set(v); reset3(); }); $('ga').oninput = () => { G.a = +$('ga').value; reset3(); }; $('gb').oninput = () => { G.b = +$('gb').value; reset3(); };
$('gmix').onclick = () => { G.ph = 'run'; G.t = 0; snd.noise(1.2, .07, 2400, .7); ui3(); }; $('greset').onclick = reset3;

/* ---------- 탭 ---------- */
const ST = { mass: [S1, '접시를 끌어 용기 위에 놓으면 탄산 칼슘이 들어가요'], ratio: [S2, ''], gas: [S3, ''] };
function go(t) { mkFx(t); document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); document.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== t); $('say')._h = $('why')._h = null; bench.show(ST[t][0]); hint(ST[t][1]); if (t === 'mass') ui1(); if (t === 'ratio') { $('rmv').textContent = `${R.m.toFixed(1)} g`; ui2(); } if (t === 'gas') reset3(); history.replaceState(null, '', '#t-' + t); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
chrome(app, bench); reset1(); $('rmv').textContent = `${R.m.toFixed(1)} g`; reset3();
go(ST[location.hash.slice(3)] ? location.hash.slice(3) : 'mass');
window.__lab = { bench, A, R, G, S1, S2, S3, go, startPour };
