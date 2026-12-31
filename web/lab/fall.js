// 자유 낙하 실험실: 1 자유 낙하(질량·공기 저항) · 2 수평으로 던진 물체와 비교(고등학교)
// 식은 책(완자 통합과학1, 오투 중3)에 나온 것만 써요: 가속도 = 속도 변화량 ÷ 걸린 시간, 중력 가속도 g = 9.8 m/s²
import { T, $, V, clamp, mat, mesh, rbox, cyl, tex, arrow3, createBench, seg, html, chrome, todo, level, snd } from './bench.js';
import { gplot, sheet, num, G, eq, pick } from './phys.js';
const app = $('app'), bench = createBench(app);
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const K1 = .1, H1 = 78.4, K2 = .3, H2 = 19.6;
const sph = (r, m, p) => mesh(new T.SphereGeometry(r, 36, 26), m, p);
const flat = (c, o = 1) => mat.flat(c, o);
const pad = (v, d = 1) => (+v).toFixed(d);
const bar = (x, y0, y1, color, w = .05) => { const g = new T.Group(), L = Math.max(.001, Math.abs(y1 - y0)), b = new T.Mesh(new T.BoxGeometry(w, 1, w), flat(color)); b.scale.y = L; b.position.set(x, (y0 + y1) / 2, .3); g.add(b); [y0, y1].forEach(y => { const t = new T.Mesh(new T.BoxGeometry(.3, w, w), flat(color)); t.position.set(x, y, .3); g.add(t); }); return g; };
const lab = (S, cls) => { const l = S.label('', cls); l.on = false; return l; };

/* ================= 1. 자유 낙하 ================= */
const S1 = bench.newStage({ target: [0, 4.5, 0], dir: [0, .1, 1], size: [10, 10.6], az: .9 });
const f = { mode: 'balls', air: false, t: 0, run: false, done: false, ob: [], rec: [] };
const GH1 = new T.Group(), DIM = new T.Group(); S1.scene.add(GH1, DIM);
const dL = [0, 1, 2, 3].map(() => lab(S1, 'dst')), dR = [0, 1, 2, 3].map(() => lab(S1, 'avg')), lbO = [0, 1, 2].map(() => S1.label('')), lbV = S1.label('진공', 'cur'), lbS = lab(S1, 'sum');
lbV.on = false; lbV.pos.set(0, 9.0, 0); lbS.pos.set(0, -.55, 1);
{
  const st = S1.scene;
  const wm = tex(512, 1536, (x, w, h) => {
    x.fillStyle = '#12313a'; x.fillRect(0, 0, w, h);
    for (let m = 0; m <= 96; m++) { const y = h - m / 96 * h, big = m % 10 === 0, mid = m % 5 === 0; x.fillStyle = big ? 'rgba(255,255,255,.62)' : 'rgba(255,255,255,.22)'; x.fillRect(big ? 40 : mid ? 66 : 82, y - 1, big ? 120 : mid ? 70 : 38, big ? 3 : 2);
      if (big) { x.fillStyle = 'rgba(180,220,230,.16)'; x.fillRect(160, y - 1, w - 160, 2); x.fillStyle = '#e8f6f7'; x.font = '800 40px Arial'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(m + ' m', 176, y - 20); } }
  });
  const wall = new T.Mesh(new T.PlaneGeometry(7, 9.6), new T.MeshBasicMaterial({ map: wm, toneMapped: false })); wall.position.set(0, 4.8, -1.3); st.add(wall);
  st.add(mesh(rbox(9.4, .3, 3.6, .1), mat.dark(), [0, -.15, 0]));
  st.add(mesh(cyl(2.6, .04, 60), mat.brushed(), [0, .015, 0], false));
  st.add(mesh(rbox(5.2, .22, .5, .06), mat.dark(), [0, H1 * K1 + .75, -.6]));
  [-1.25, 0, 1.25].forEach(x => st.add(mesh(cyl(.09, .5, 16), mat.steel(), [x, H1 * K1 + .5, -.1])));
}
const tube = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 8.7, 56, 1, true), mat.glass('#cfeef7', .14)); tube.position.set(0, 4.35, 0); tube.renderOrder = 6; tube.visible = false; S1.scene.add(tube);
const objs = new T.Group(); S1.scene.add(objs);
const BALL = [{ n: '1 kg', c: '#ff6b5a', r: .27, x: -1.25, w: 8 }, { n: '5 kg', c: '#4da3ff', r: .37, x: 0, w: 5.4 }, { n: '10 kg', c: '#ffc84a', r: .47, x: 1.25, w: 3 }];
function feather() {
  const g = new T.Group(), m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .9, side: T.DoubleSide });
  const b = new T.Mesh(new T.SphereGeometry(1, 24, 12), m); b.scale.set(.2, .5, .02); g.add(b);
  for (let i = -3; i <= 3; i++) { const p = new T.Mesh(new T.SphereGeometry(1, 12, 8), m); p.scale.set(.11, .3, .012); p.position.set(i * .09, -.08 - Math.abs(i) * .03, 0); p.rotation.z = -i * .16; g.add(p); }
  g.add(mesh(cyl(.012, .8, 8), mat.flat('#e8dcc0'), [0, 0, 0], false)); g.rotation.set(.3, .4, .18); return g;
}
const yOf = (o, s) => (H1 - s) * K1 + o.r;
function build() {
  while (objs.children.length) objs.remove(objs.children[0]);
  while (GH1.children.length) GH1.remove(GH1.children[0]);
  while (DIM.children.length) DIM.remove(DIM.children[0]);
  f.ob = [];
  if (f.mode === 'balls') BALL.forEach(b => { const m = sph(b.r, mat.paint(b.c, .28), [b.x, 0, 0]); objs.add(m); f.ob.push({ m, r: b.r, x: b.x, c: b.c, w: b.w, vt: 1e9, n: b.n }); });
  else { const a = sph(.3, mat.steel(), [-.7, 0, 0]), p = feather(); p.position.set(.7, 0, 0); p.scale.setScalar(1.5); objs.add(a, p);
    f.ob.push({ m: a, r: .3, x: -.7, c: '#ffc84a', w: 5.4, vt: 1e4, n: '쇠구슬' }, { m: p, r: .2, x: .7, c: '#ffffff', w: 3, vt: 2.6, n: '깃털' }); }
  tube.visible = f.mode === 'feather' && !f.air; lbV.on = tube.visible;
  f.ob.forEach(o => { o.s = 0; o.v = 0; o.land = null; o.pts = [[0, 0]]; o.sp = [[0, 0]]; });
  lbO.forEach((l, i) => { const o = f.ob[i]; l.on = !!o; if (o) l.set(o.n); });
  dL.concat(dR).forEach(l => l.on = false); lbS.on = false;
  f.t = 0; f.run = false; f.done = false; f.hold = false; f.rec = [{ t: 0, s: 0, v: 0, y: yOf(f.ob[0], 0) }]; place();
}
function place() { f.ob.forEach((o, i) => { o.m.position.set(o.x, yOf(o, o.s), 0); lbO[i].pos.set(o.x, H1 * K1 + 1.0, 0); lbO[i].on = !(f.run || f.done || f.t > 0); }); }
function ghost(k) {
  f.ob.forEach(o => { const g = sph(o.r, flat(o.c, .38), [o.x, yOf(o, o.s), 0]); if (o.n === '깃털') { g.geometry = new T.SphereGeometry(o.r * 1.2, 16, 10); g.scale.set(.5, 1.2, .2); } GH1.add(g); });
  const o = f.ob[0], y = yOf(o, o.s), ln = new T.Mesh(new T.BoxGeometry(5.6, .018, .02), flat('#ffffff', .5)); ln.position.set(0, y, 0); GH1.add(ln);
  const prev = f.rec[f.rec.length - 1]; f.rec.push({ t: k, s: o.s, v: o.v, y });
  if (k >= 1 && k <= 4) { // 구간 이동 거리(왼쪽, 청록)와 구간 평균 속력(오른쪽, 초록)을 그림 위에 바로 표시
    const d = o.s - prev.s, i = k - 1, mid = (y + prev.y) / 2;
    DIM.add(bar(-2.45, prev.y, y, '#43d3f0'), bar(2.45, prev.y, y, '#5be3a8'));
    dL[i].pos.set(-3.35, mid, .3); dL[i].set(`${pad(d)} m`); dL[i].on = true; dR[i].pos.set(3.45, mid, .3); dR[i].set(`${pad(d)} m/s`); dR[i].on = true;
  }
}
// 한 걸음씩: 등가속도는 정확히, 1초마다 사진을 찍어요
function advance(dt) {
  let rem = dt;
  while (rem > 1e-9) {
    const nxt = Math.floor(f.t + 1e-9) + 1, h = Math.min(rem, 1 / 240, nxt - f.t);
    f.ob.forEach(o => { if (o.land !== null) return; const a = f.air ? G - G / (o.vt * o.vt) * o.v * Math.abs(o.v) : G; o.s += o.v * h + .5 * a * h * h; o.v += a * h; if (o.s >= H1 - 1e-7) { o.s = H1; o.land = f.t + h; if (!f.q) snd.plop(); } });
    f.t += h; rem -= h;
    f.ob.forEach(o => { if (o.land === null || f.t - o.land < 1e-6) { o.pts.push([f.t, o.v]); o.sp.push([f.t, o.s]); } });
    if (Math.abs(f.t - Math.round(f.t)) < 1e-7 && f.t <= 4.0001) { f.t = Math.round(f.t); ghost(f.t); }
    if (f.ob[0].land !== null && (f.mode === 'balls' ? f.ob.every(o => o.land !== null) : (f.t - f.ob[0].land > 1.2 || f.ob.every(o => o.land !== null)))) { finish(); break; }
  }
}
const td1 = todo($('todoF')), td2 = todo($('todoT'));
function finish() { f.run = false; f.done = true; $('run').textContent = '다시 떨어뜨리기'; if (f.mode === 'balls') td1.ok('three'); else if (f.air) td1.ok('air'); else td1.ok('vac'); }
let eqF;
S1.tick = dt => {
  if (f.run) advance(dt * (slow ? .5 : 1)); place();
  const o = f.ob[0], v = o.v, t = f.t, s = o.s;
  html($('cap'), f.t > 0 ? `시간 <b>${pad(t)}</b> s · 속력 <b>${pad(v)}</b> m/s` : '');
  // 아래쪽 요약: 이동 거리와 평균 속력(= 이동 거리 ÷ 걸린 시간)
  lbS.on = t > 0; html(lbS.e, `<span class="d">이동 거리 <b>${pad(s)}</b> m</span> · <span class="a">평균 속력 <b>${pad(t > 0 ? s / t : 0)}</b> m/s</span>`);
  eqF.set({ a: t > .05 ? pad(v / t) : '9.8', dv: pad(v), dt: pad(t) });
  // 칸이 좁아 겹치는 표시는 위쪽(작은 구간)부터 숨겨요
  const pxu = bench.view.clientHeight / 10.6; let last = -1e9;
  for (let i = 3; i >= 0; i--) { if (!dL[i].on) continue; const y = (f.rec[i + 1].y + f.rec[i].y) / 2 * pxu, hide = Math.abs(y - last) < 17; dL[i].e.style.visibility = dR[i].e.style.visibility = hide ? 'hidden' : 'visible'; if (!hide) last = y; }
  msg(); GR1();
};
// 글은 한 줄만
function msg() {
  const two = f.mode === 'feather'; let m = '';
  if (f.t === 0) m = two ? '같은 높이에서 동시에 놓아요.' : '1 kg, 5 kg, 10 kg 공을 같은 높이에서 놓아요.';
  else if (f.done) m = !two ? '세 공이 동시에 닿았어요.' : !f.air ? '둘이 함께 닿았어요.' : '깃털은 공기 저항 때문에 천천히 떨어져요.';
  html($('msg'), m);
}
let g1 = 'v';
const GR1 = gplot($('graph'), () => {
  const s = g1 === 's', top = s ? 80 : 49, p = i => (s ? f.ob[i].sp : f.ob[i].pts);
  return { x: [0, 4, .5], y: s ? [0, 80, 10] : [0, 49, 9.8], xl: '시간(s)', yl: s ? '이동 거리(m)' : '속력(m/s)',
    vline: f.t > 0 ? Math.min(f.t, 4) : null, series: f.ob.map((o, i) => ({ pts: p(i), color: o.c, w: o.w })),
    texts: f.ob.map((o, i) => ({ x: .12 + i * (f.mode === 'balls' ? .95 : 1.1), y: top * .92, t: '● ' + o.n, color: o.c, align: 'left' })) };
});
function tb1() {
  const R = f.rec, c = (i, fn) => `<td>${i < R.length ? fn(i) : '-'}</td>`, ks = [0, 1, 2, 3, 4], d = i => R[i].s - R[i - 1].s;
  html($('tb'), `<tr><th>시간(s)</th>${ks.map(k => `<th>${k}</th>`).join('')}</tr><tr><th>위치(m)</th>${ks.map(k => c(k, i => pad(R[i].s))).join('')}</tr><tr><th>구간 이동 거리(m)</th><td>-</td>${ks.slice(1).map(k => c(k, i => pad(d(i)))).join('')}</tr><tr><th>구간 평균 속력(m/s)</th><td>-</td>${ks.slice(1).map(k => c(k, i => pad(d(i)))).join('')}</tr><tr><th>속력 변화량(m/s)</th><td>-</td><td>-</td>${[2, 3, 4].map(k => c(k, i => pad(d(i) - d(i - 1)))).join('')}</tr>`);
}
setInterval(() => { if (tab === 'free') tb1(); }, 250);

/* ================= 2. 수평으로 던진 물체와 비교 ================= */
// 완자 통합과학1: 수평 방향은 힘이 없어 등속 직선 운동, 연직 방향은 중력만 받아 자유 낙하(등가속도) 운동이에요.
// 그래서 B의 그림자는 바닥에서 같은 간격으로(등속), 옆 띠에서는 A와 똑같이 벌어지며(자유 낙하) 움직여요.
const S2 = bench.newStage({ target: [3.7, 3.2, 0], dir: [0, .04, 1], size: [12.6, 7.6], az: .9 });
const q = { v0: 10, t: 0, run: false, done: false, gh: 0, rec: [] }, R2 = .24, X0 = -1.9;
const GH2 = new T.Group(); S2.scene.add(GH2);
let A, B, arA, arB, arBx, shG, shV, lnH, lnV;
{
  const st = S2.scene;
  const wm = tex(1100, 700, (x, w, h) => {
    x.fillStyle = '#12313a'; x.fillRect(0, 0, w, h); const P = 30, x0 = 3 * P;
    for (let m = -3; m <= 32; m += 5) { x.fillStyle = 'rgba(180,220,230,.2)'; x.fillRect((m + 3) * P - 1, 0, 2, h); }
    for (let m = 0; m <= 23; m += 5) { x.fillStyle = 'rgba(180,220,230,.2)'; x.fillRect(0, h - m * P - 1, w, 2); }
    x.fillStyle = '#e8f6f7'; x.font = '800 22px Arial'; x.textAlign = 'center'; for (let m = 10; m <= 30; m += 10) x.fillText(m + ' m', x0 + m * P, h - 36);
    x.textAlign = 'left'; for (let m = 5; m <= 20; m += 5) x.fillText(m + ' m', 8, h - m * P - 8);
  });
  const wall = new T.Mesh(new T.PlaneGeometry(11, 7), new T.MeshBasicMaterial({ map: wm, toneMapped: false })); wall.position.set(-.9 + 5.5 + .6, 3.5, -1.3); st.add(wall);
  st.add(mesh(rbox(12.2, .3, 3.2, .1), mat.dark(), [4.2, -.15, 0]));
  st.add(mesh(rbox(1.5, .22, 1.6, .05), mat.brushed(), [-.55, H2 * K2 - .11, .25])); st.add(mesh(rbox(.14, H2 * K2, .14, .03), mat.dark(), [-1.2, H2 * K2 / 2, .25]));
  st.add(mesh(cyl(.05, 1.2, 12), mat.steel(), [0, H2 * K2 + .15, .72]), mesh(rbox(.3, .08, .26, .02), mat.dark(), [0, H2 * K2 + .78, .72]));
  // 그림자 판: 옆 띠(세로 그림자)와 바닥 띠(가로 그림자)
  const strip = new T.Mesh(new T.BoxGeometry(.5, H2 * K2 + .5, .04), new T.MeshBasicMaterial({ color: '#ff9f5a', transparent: true, opacity: .2 })); strip.position.set(X0, (H2 * K2 + .5) / 2, -.2); st.add(strip);
  const floor = new T.Mesh(new T.BoxGeometry(10.2, .03, .5), new T.MeshBasicMaterial({ color: '#4de39a', transparent: true, opacity: .22 })); floor.position.set(4.9, .02, -.2); st.add(floor);
  A = sph(R2, mat.paint('#ff6b5a', .28), [0, 0, .72]); B = sph(R2, mat.paint('#4da3ff', .28), [0, 0, -.2]); st.add(A, B);
  arA = arrow3('#ffb84a', .06); arB = arrow3('#ffb84a', .06); arBx = arrow3('#4de39a', .06); st.add(arA, arB, arBx);
  const dot = c => { const m = new T.Mesh(new T.CylinderGeometry(.13, .13, .05, 20), flat(c)); m.rotation.x = Math.PI / 2; return m; };
  shG = dot('#4de39a'); shV = dot('#ff9f5a'); st.add(shG, shV);
  lnH = new T.Mesh(new T.BoxGeometry(1, .02, .02), flat('#ff9f5a', .7)); lnV = new T.Mesh(new T.BoxGeometry(.02, 1, .02), flat('#4de39a', .7)); st.add(lnH, lnV);
}
const l2a = S2.label('A: 놓기', 's'), l2b = S2.label('B: 던지기', 'n'), l2v = S2.label('연직: 자유 낙하', 'avg'), l2h = S2.label('수평: 같은 간격(등속)', 'dst');
l2a.pos.set(-1.2, 6.95, 0); l2b.pos.set(-1.2, 7.45, 0); l2v.pos.set(X0 + .3, -.55, 0); l2h.pos.set(6.2, -.55, 0);
const pos2 = () => {
  const t = q.t, y = (H2 - .5 * G * t * t) * K2 + R2, vy = G * t, x = q.v0 * t * K2;
  A.position.set(0, y, .72); B.position.set(x, y, -.2);
  arA.set(A.position, V(0, -1, 0), vy * .09); arB.set(B.position, V(0, -1, 0), vy * .09);
  if (q.t > 0) arBx.set(B.position, V(1, 0, 0), q.v0 * .09); else arBx.visible = false;
  l2a.on = l2b.on = !(q.t > 0);
  shG.position.set(x, .06, -.2); shV.position.set(X0, y, -.2);
  lnH.visible = lnV.visible = q.t > 0;
  lnH.scale.x = Math.max(.001, x - X0); lnH.position.set((x + X0) / 2, y, -.2); lnV.scale.y = Math.max(.001, y - .06); lnV.position.set(x, (y + .06) / 2, -.2);
};
function ghost2(t) {
  const y = (H2 - .5 * G * t * t) * K2 + R2, x = q.v0 * t * K2, dot = (c, p) => { const m = new T.Mesh(new T.CylinderGeometry(.1, .1, .05, 16), flat(c)); m.rotation.x = Math.PI / 2; m.position.set(...p); return m; };
  GH2.add(sph(R2, flat('#ff6b5a', .4), [0, y, .72]), sph(R2, flat('#4da3ff', .4), [x, y, -.2]), dot('#4de39a', [x, .06, -.2]), dot('#ff9f5a', [X0, y, -.2])); q.rec.push(t);
}
function reset2() { while (GH2.children.length) GH2.remove(GH2.children[0]); q.t = 0; q.run = false; q.done = false; q.hold = false; q.gh = 0; q.rec = []; $('run').textContent = '던지기'; pos2(); }
S2.tick = dt => {
  if (q.run) {
    let rem = dt * (slow ? .5 : 1);
    while (rem > 1e-9) {
      const next = (q.gh + 1) * .2, h = Math.min(rem, 1 / 120, next - q.t); q.t += h; rem -= h;
      if (next - q.t < 1e-7) { q.gh++; q.t = next; ghost2(+next.toFixed(1)); if (q.gh >= 10) { q.run = false; q.done = true; $('run').textContent = '다시 던지기'; td2.ok('same'); if (q.v0 === 15) td2.ok('fast'); break; } }
    }
  }
  pos2(); GR2();
  html($('cap'), q.t > 0 ? `시간 <b>${pad(q.t)}</b> s · 연직 <b>${pad(G * q.t)}</b> m/s` : '');
  html($('msg'), q.done ? '같은 높이라서 A, B가 동시에 닿았어요.' : q.t > 0 ? '' : `A는 놓고, B는 수평으로 ${q.v0} m/s로 던져요.`);
};
let g2 = 'vy';
const GR2 = gplot($('graph'), () => {
  const vx = g2 === 'vx', pts = (fn, t1) => { const r = []; for (let t = 0; t <= t1 + 1e-9; t += .05) r.push([t, fn(t)]); return r; }, t1 = q.t;
  const A_ = vx ? pts(() => 0, t1) : pts(t => G * t, t1), B_ = vx ? pts(() => q.v0, t1) : pts(t => G * t, t1);
  return { x: [0, 2, .2], vline: q.t > 0 ? q.t : null, y: vx ? [0, 15, 3] : [0, 19.6, 4.9], xl: '시간(s)', yl: vx ? '수평 속력(m/s)' : '연직 속력(m/s)',
    series: [{ pts: A_, color: '#ff6b5a', w: 7 }, { pts: B_, color: '#4da3ff', w: 3, dash: vx ? [] : [7, 6] }],
    texts: [{ x: .06, y: vx ? 13.6 : 18, t: '● A', color: '#ff6b5a', align: 'left' }, { x: .42, y: vx ? 13.6 : 18, t: '● B', color: '#4da3ff', align: 'left' }, ...(vx ? [] : [{ x: .5, y: 11, t: '두 선이 겹쳐요', color: '#fff', align: 'left', size: 12 }])] };
});
function tb2() {
  const ks = [0, .4, .8, 1.2, 1.6, 2], on = k => q.rec.some(r => Math.abs(r - k) < 1e-6) || k === 0, cell = (k, fn) => `<td>${on(k) ? fn(k) : '-'}</td>`;
  html($('tb'), `<tr><th>시간(s)</th>${ks.map(k => `<th>${k}</th>`).join('')}</tr><tr><th>낙하 거리 A·B(m)</th>${ks.map(k => cell(k, k => pad(.5 * G * k * k))).join('')}</tr><tr><th>B 수평 이동(m)</th>${ks.map(k => cell(k, k => pad(q.v0 * k))).join('')}</tr><tr><th>연직 속력(m/s)</th>${ks.map(k => cell(k, k => pad(G * k))).join('')}</tr><tr><th>B 수평 속력(m/s)</th>${ks.map(k => cell(k, () => q.v0)).join('')}</tr>`);
}
setInterval(() => { if (tab === 'throw') tb2(); }, 250);

/* ================= 탭·조작 ================= */
let tab = 'free', slow = false;
eqF = eq($('fx'), [{ k: 'a', name: '중력 가속도<br>(m/s²)', color: '#ffb84a' }, '=', { k: 'dv', name: '속도 변화량<br>(m/s)', color: '#4de39a' }, '÷', { k: 'dt', name: '걸린 시간<br>(s)', color: '#5cd2ff' }]);
function gtabs() {
  const o = tab === 'free' ? [['v', '속력'], ['s', '이동 거리']] : [['vy', '연직'], ['vx', '수평']], cur = tab === 'free' ? g1 : g2;
  $('gsel').innerHTML = o.map(a => `<button data-v="${a[0]}" aria-pressed="${a[0] === cur}">${a[1]}</button>`).join('');
}
$('gsel').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (tab === 'free') { g1 = b.dataset.v; if (g1 === 's') td1.ok('dist'); } else { g2 = b.dataset.v; if (g2 === 'vx') td2.ok('vx'); } gtabs(); };
function go(t) {
  tab = t; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
  document.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== t || (p.id === 'rAir' && f.mode !== 'feather'));
  $('msg')._h = $('cap')._h = null; bench.show(t === 'free' ? S1 : S2); gtabs(); $('fx').hidden = t !== 'free';
  $('run').textContent = t === 'free' ? (f.done ? '다시 떨어뜨리기' : '떨어뜨리기') : (q.done ? '다시 던지기' : '던지기');
  $('note').textContent = t === 'free' ? '공기 저항은 쇠구슬과 깃털 실험에서만 따졌어요. g = 9.8 m/s²로 놓았어요.' : '공기 저항은 무시해요. 높이 19.6 m, 격자 한 칸은 5 m예요.';
  $('why').innerHTML = t === 'free'
    ? '<li><b>중력</b>만 받으며 떨어지는 운동이 자유 낙하 운동이에요.</li><li>속력이 <b>1초에 9.8 m/s씩</b> 일정하게 늘어요(중력 가속도 9.8 m/s²).</li><li>속력–시간 그래프는 원점을 지나는 <b>직선</b>이에요.</li><li>질량이 달라도 속력 변화량이 같아 그래프가 겹쳐요.</li>'
    : '<li>B는 수평 방향으로 힘을 받지 않아 <b>등속 직선 운동</b>을 해요(바닥 그림자 간격이 같아요).</li><li>연직 방향으로는 중력만 받아 A와 같은 <b>자유 낙하 운동</b>을 해요(옆 띠 그림자가 A와 같아요).</li><li>그래서 A와 B는 동시에 닿아요.</li>';
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
$('run').onclick = () => { snd.wake();
  if (tab === 'free') { if (f.run) return; if (f.hold && !f.done) { f.hold = false; f.run = true; $('run').textContent = '떨어뜨리기'; return; } if (f.done || f.hold) build(); f.run = true; hint(''); }
  else { if (q.run) return; if (q.hold && !q.done) { q.hold = false; q.run = true; $('run').textContent = '던지기'; return; } if (q.done || q.hold) reset2(); q.run = true; } };
// 그래프를 누르거나 끌면 그 시간의 장면으로 가서 멈춰요
pick($('graph'), x => { snd.wake();
  if (tab === 'free') { build(); if (x > .02) { f.q = true; advance(Math.min(x, 4)); f.q = false; } f.run = false; f.hold = x > .02; if (f.hold) $('run').textContent = f.done ? '다시 떨어뜨리기' : '계속'; place(); }
  else { reset2(); const n = Math.floor(x / .2 + 1e-9); for (let i = 1; i <= n; i++) ghost2(+(i * .2).toFixed(1)); q.gh = n; q.t = x; q.hold = x > .02; q.done = x >= 2 - 1e-6; if (q.hold) $('run').textContent = q.done ? '다시 던지기' : '계속'; } });
$('reset').onclick = () => { if (tab === 'free') { build(); $('run').textContent = '떨어뜨리기'; } else reset2(); };
$('slow').onclick = () => { slow = !slow; $('slow').setAttribute('aria-pressed', slow); $('slow').textContent = slow ? '보통 속도' : '천천히'; };
seg('mode', v => { f.mode = v; $('rAir').hidden = v !== 'feather' || tab !== 'free'; build(); $('run').textContent = '떨어뜨리기'; });
seg('air', v => { f.air = v === 'air'; build(); $('run').textContent = '떨어뜨리기'; });
seg('v0', v => { q.v0 = +v; reset2(); });
sheet($('more'), $('sheet'));
chrome(app, bench);
level(l => { if (l === '중' && tab === 'throw') go('free'); });
build(); reset2(); go(location.hash === '#t-throw' && document.body.dataset.level !== '중' ? 'throw' : 'free');
bench.home();
window.__lab = { bench, f, q, go };
