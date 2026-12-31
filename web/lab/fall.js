// 자유 낙하 실험실: 1 자유 낙하(질량·공기 저항) · 2 수평으로 던진 물체와 비교(고등학교)
import { T, $, V, clamp, mat, mesh, rbox, cyl, tex, arrow3, createBench, seg, html, chrome, todo, formula, level, snd } from './bench.js';
import { gplot, sheet, num, G } from './phys.js';
const app = $('app'), bench = createBench(app);
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const COL = { v: '#4de39a', g: '#ffb84a', t: '#5cd2ff', s: '#d59bff', x: '#ff8fb1' };
const K1 = .1, H1 = 78.4, K2 = .3, H2 = 19.6, TEND2 = 2;
const sph = (r, m, p) => mesh(new T.SphereGeometry(r, 36, 26), m, p);
const glassM = () => mat.glass('#cfeef7', .14);
function wallTex(w, h, draw) { return tex(w, h, draw); }
const flat = (c, o = 1) => mat.flat(c, o);

/* ================= 1. 자유 낙하 ================= */
const S1 = bench.newStage({ target: [0, 4.2, 0], dir: [0, .1, 1], size: [4.4, 9.3], az: .9 });
const f = { mode: 'balls', air: false, t: 0, run: false, done: false, ob: [], tail: 0, rec: [] };
const GH1 = new T.Group(); S1.scene.add(GH1);
const lbS = [1, 2, 3, 4].map(k => { const l = S1.label(`${k} s`); l.on = false; l.pos.set(-2.55, 0, 0); return l; });
const lbO = [0, 1, 2].map(() => S1.label('')), lbV = S1.label('진공', 'cur'); lbV.on = false; lbV.pos.set(0, 8.95, 0);
{
  const st = S1.scene;
  // 뒤 벽: 10 m마다 가로선, 왼쪽에 자 눈금
  const wm = wallTex(512, 1536, (x, w, h) => {
    x.fillStyle = '#12313a'; x.fillRect(0, 0, w, h);
    for (let m = 0; m <= 96; m++) { const y = h - m / 96 * h, big = m % 10 === 0, mid = m % 5 === 0; x.fillStyle = big ? 'rgba(255,255,255,.62)' : 'rgba(255,255,255,.22)'; x.fillRect(big ? 40 : mid ? 66 : 82, y - 1, big ? 120 : mid ? 70 : 38, big ? 3 : 2);
      if (big) { x.fillStyle = 'rgba(180,220,230,.16)'; x.fillRect(160, y - 1, w - 160, 2); x.fillStyle = '#e8f6f7'; x.font = '800 40px Arial'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(m + ' m', 176, y - 20); } }
  });
  const wall = new T.Mesh(new T.PlaneGeometry(7, 9.6), new T.MeshBasicMaterial({ map: wm, toneMapped: false })); wall.position.set(0, 4.8, -1.3); st.add(wall);
  st.add(mesh(rbox(7.6, .3, 3.6, .1), mat.dark(), [0, -.15, 0]));
  st.add(mesh(cyl(2.6, .04, 60), mat.brushed(), [0, .015, 0], false));
  // 윗부분 걸이(전자석)
  st.add(mesh(rbox(5.2, .22, .5, .06), mat.dark(), [0, H1 * K1 + .75, -.6]));
  [-1.2, 0, 1.2].forEach(x => st.add(mesh(cyl(.09, .5, 16), mat.steel(), [x, H1 * K1 + .5, -.1])));
}
const tube = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 8.7, 56, 1, true), glassM()); tube.position.set(0, 4.35, 0); tube.renderOrder = 6; tube.visible = false; S1.scene.add(tube);
const objs = new T.Group(); S1.scene.add(objs);
const BALL = [{ n: '1 kg', c: '#ff6b5a', r: .27, x: -1.25, w: 8 }, { n: '5 kg', c: '#4da3ff', r: .37, x: 0, w: 5.4 }, { n: '10 kg', c: '#ffc84a', r: .47, x: 1.25, w: 3 }];
function feather() {
  const g = new T.Group(), m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .9, side: T.DoubleSide });
  const b = new T.Mesh(new T.SphereGeometry(1, 24, 12), m); b.scale.set(.2, .5, .02); g.add(b);
  for (let i = -3; i <= 3; i++) { const p = new T.Mesh(new T.SphereGeometry(1, 12, 8), m); p.scale.set(.11, .3, .012); p.position.set(i * .09, -.08 - Math.abs(i) * .03, 0); p.rotation.z = -i * .16; g.add(p); }
  g.add(mesh(cyl(.012, .8, 8), mat.flat('#e8dcc0'), [0, 0, 0], false)); g.rotation.set(.3, .4, .18); return g;
}
function build() {
  while (objs.children.length) objs.remove(objs.children[0]);
  while (GH1.children.length) GH1.remove(GH1.children[0]);
  f.ob = [];
  if (f.mode === 'balls') BALL.forEach((b, i) => { const m = sph(b.r, mat.paint(b.c, .28), [b.x, 0, 0]); objs.add(m); f.ob.push({ m, r: b.r, x: b.x, c: b.c, w: b.w, vt: 1e9, n: b.n, mass: i }); });
  else { const a = sph(.3, mat.steel(), [-.7, 0, 0]), p = feather(); p.position.set(.7, 0, 0); p.scale.setScalar(1.5); objs.add(a, p);
    f.ob.push({ m: a, r: .3, x: -.7, c: '#ffc84a', w: 5.4, vt: 80, n: '쇠구슬' }, { m: p, r: .2, x: .7, c: '#ffffff', w: 3, vt: 2.6, n: '깃털' }); }
  tube.visible = f.mode === 'feather' && !f.air; lbV.on = tube.visible;
  f.ob.forEach((o, i) => { o.s = 0; o.v = 0; o.land = null; o.pts = [[0, 0]]; o.sp = [[0, 0]]; });
  lbO.forEach((l, i) => { const o = f.ob[i]; l.on = !!o; if (o) l.set(f.mode === 'balls' ? o.n : o.n); });
  f.t = 0; f.run = false; f.done = false; f.rec = [{ t: 0, s: 0, v: 0 }]; lbS.forEach(l => l.on = false); f.tail = 0; place();
}
function place() { f.ob.forEach(o => { o.m.position.set(o.x, (H1 - o.s) * K1 + o.r, 0); }); f.ob.forEach((o, i) => { lbO[i].pos.set(o.x, H1 * K1 + 1.15, 0); lbO[i].on = !(f.run || f.done); }); }
function ghost(k) {
  f.ob.forEach(o => { const g = sph(o.r, flat(o.c, .38), [o.x, (H1 - o.s) * K1 + o.r, 0]); if (o.n === '깃털') { g.geometry = new T.SphereGeometry(o.r * 1.2, 16, 10); g.scale.set(.5, 1.2, .2); } GH1.add(g); });
  const o = f.ob[0], y = (H1 - o.s) * K1 + o.r; const ln = new T.Mesh(new T.BoxGeometry(5.6, .018, .02), flat('#ffffff', .5)); ln.position.set(0, y, 0); GH1.add(ln);
  if (k >= 1 && k <= 4) { lbS[k - 1].pos.set(-2.55, y, 0); lbS[k - 1].on = true; lbS[k - 1].set(`${k} s`); }
  f.rec.push({ t: k, s: o.s, v: o.v });
}
// 한 걸음씩: 한 칸 속도 변화는 정확히(일정한 가속도), 1초마다 사진을 찍어요
function advance(dt) {
  let rem = dt;
  while (rem > 1e-9) {
    const nxt = Math.floor(f.t + 1e-9) + 1, h = Math.min(rem, 1 / 240, nxt - f.t);
    f.ob.forEach(o => {
      if (o.land !== null) return;
      const a = f.air ? G - G / (o.vt * o.vt) * o.v * Math.abs(o.v) : G;
      o.s += o.v * h + .5 * a * h * h; o.v += a * h;
      if (o.s >= H1 - 1e-7) { o.s = H1; o.land = f.t + h; snd.plop(); }
    });
    f.t += h; rem -= h;
    f.ob.forEach(o => { if (o.land === null || f.t - o.land < 1e-6) { o.pts.push([f.t, o.v]); o.sp.push([f.t, o.s]); } });
    if (Math.abs(f.t - Math.round(f.t)) < 1e-7 && f.t <= 4.0001) { f.t = Math.round(f.t); ghost(f.t); }
    if (f.ob[0].land !== null && (f.mode === 'balls' ? f.ob.every(o => o.land !== null) : (f.t - f.ob[0].land > 1.2 || f.ob.every(o => o.land !== null)))) { finish(); break; }
  }
}
const td1 = todo($('todoF')), td2 = todo($('todoT'));
function finish() {
  f.run = false; f.done = true; $('run').textContent = '다시 떨어뜨리기';
  if (f.mode === 'balls') td1.ok('three'); else if (f.air) td1.ok('air'); else td1.ok('vac'); lbV.on = tube.visible;
}
S1.tick = dt => {
  if (f.run) advance(dt * (slow ? .5 : 1)); place(); f1();
  const o = f.ob[0], v = o.v, t = f.t;
  html($('cap'), f.run || f.done ? `t <b>${num(t, 1)}</b> s · v <b>${num(v, 1)}</b> m/s · s <b>${num(o.s, 1)}</b> m` : '');
  fx.set(f.g === 's' ? { s: { t: `${num(o.s, 1)} m`, n: o.s / 80, v: o.s, q: .5 }, g: { t: '9.8 m/s²', n: 1, v: 9.8 }, t: { t: `${num(t * t, 1)} s²`, n: t * t / 16, v: t * t, q: .25 } }
    : { v: { t: `${num(v, 1)} m/s`, n: v / 49, v, q: .4 }, g: { t: '9.8 m/s²', n: 1, v: 9.8 }, t: { t: `${num(t, 1)} s`, n: t / 4, v: t, q: .1 } }, dt);
  msg();
};
const mid = '<small class="mid"></small>';
function msg() {
  const o = f.ob[0], two = f.mode === 'feather';
  let m;
  if (!f.run && !f.done) m = two ? (f.air ? '공기 속에서 쇠구슬과 깃털을 같은 높이에서 놓아요.' : '진공 속에서 쇠구슬과 깃털을 같은 높이에서 놓아요.') : '질량이 1, 5, 10 kg인 공을 같은 높이(78.4 m)에서 가만히 놓아요.';
  else if (f.run) m = `${num(f.t, 1)} s 동안 ${num(o.v, 1)} m/s까지 빨라졌어요. 1 s마다 <b>9.8 m/s</b>씩 늘어요.`;
  else if (!two) m = `세 공이 모두 ${num(o.land, 1)} s에 닿았어요. 질량이 달라도 속력은 1 s마다 <b>9.8 m/s</b>씩 늘어요.`;
  else if (!f.air) m = `쇠구슬과 깃털이 함께 닿았어요. 공기 저항이 없으면 모양·질량과 관계없이 같아요.`;
  else m = `공기 속에서는 깃털이 천천히 떨어져요. 깃털은 공기 저항을 크게 받아요.`;
  html($('msg'), m);
}
let g1 = 'v';
const GR1 = gplot($('graph'), () => {
  const s = g1 === 's', top = s ? 80 : 49, p = i => (s ? f.ob[i].sp : f.ob[i].pts);
  return { x: [0, 4, .5], y: s ? [0, 80, 10] : [0, 49, 9.8], xl: '시간(s)', yl: s ? '이동 거리(m)' : '속력(m/s)',
    series: f.ob.map((o, i) => ({ pts: p(i), color: o.c, w: o.w })),
    texts: f.ob.map((o, i) => ({ x: .12 + i * (f.mode === 'balls' ? .95 : 1.1), y: top * .92, t: '● ' + o.n, color: o.c, align: 'left' })) };
});
function f1() { GR1(); }
function tb1() {
  const R = f.rec, c = (i, fn) => `<td${i < R.length ? '' : ''}>${i < R.length ? fn(i) : '-'}</td>`, ks = [0, 1, 2, 3, 4], d = i => R[i].s - R[i - 1].s, vb = i => d(i);
  html($('tb'), `<tr><th>시간(s)</th>${ks.map(k => `<th>${k}</th>`).join('')}</tr><tr><th>위치(m)</th>${ks.map(k => c(k, i => num(R[i].s, 1))).join('')}</tr><tr><th>구간 이동 거리(m)</th><td>-</td>${ks.slice(1).map(k => c(k, i => num(d(i), 1))).join('')}</tr><tr><th>구간 평균 속력(m/s)</th><td>-</td>${ks.slice(1).map(k => c(k, i => num(vb(i), 1))).join('')}</tr><tr><th>속력 변화량(m/s)</th><td>-</td><td>-</td>${[2, 3, 4].map(k => c(k, i => num(vb(i) - vb(i - 1), 1))).join('')}</tr>`);
}
setInterval(() => { if (tab === 'free') tb1(); }, 250);

/* ================= 2. 수평으로 던진 물체와 비교 ================= */
const S2 = bench.newStage({ target: [4.3, 3.1, 0], dir: [0, .04, 1], size: [11.8, 7.2], az: .9 });
const q = { v0: 10, t: 0, run: false, done: false, gh: 0, rec: [], ptsA: [], ptsB: [], vx: [] }, R2 = .24;
const GH2 = new T.Group(); S2.scene.add(GH2);
let A, B, arA, arB, arBx;
{
  const st = S2.scene;
  const wm = wallTex(1100, 700, (x, w, h) => {
    x.fillStyle = '#12313a'; x.fillRect(0, 0, w, h); const P = 30, x0 = 3 * P; // x=0 m 가 왼쪽에서 3 m
    for (let m = -3; m <= 32; m += 5) { const X = (m + 3) * P; x.fillStyle = 'rgba(180,220,230,.2)'; x.fillRect(X - 1, 0, 2, h); }
    for (let m = 0; m <= 23; m += 5) { const Y = h - m * P; x.fillStyle = 'rgba(180,220,230,.2)'; x.fillRect(0, Y - 1, w, 2); }
    x.fillStyle = '#e8f6f7'; x.font = '800 22px Arial'; x.textAlign = 'center';
    for (let m = 0; m <= 30; m += 10) x.fillText(m + ' m', x0 + m * P, h - 12 - 0);
    x.textAlign = 'left'; for (let m = 5; m <= 20; m += 5) x.fillText(m + ' m', 8, h - m * P - 8);
    x.fillStyle = 'rgba(255,255,255,.5)'; x.font = '700 20px Arial'; x.fillText('격자 한 칸 = 5 m', w - 190, 28);
  });
  const wall = new T.Mesh(new T.PlaneGeometry(11, 7), new T.MeshBasicMaterial({ map: wm, toneMapped: false })); wall.position.set(-.9 + 5.5, 3.5, -1.3); st.add(wall);
  st.add(mesh(rbox(11.6, .3, 3.2, .1), mat.dark(), [4.4, -.15, 0]));
  st.add(mesh(rbox(1.5, .22, 1.6, .05), mat.brushed(), [-.55, H2 * K2 - .11, .25])); // 발사대
  st.add(mesh(rbox(.14, H2 * K2, .14, .03), mat.dark(), [-1.2, H2 * K2 / 2, .25]));
  st.add(mesh(cyl(.05, 1.2, 12), mat.steel(), [0, H2 * K2 + .15, .72]), mesh(rbox(.3, .08, .26, .02), mat.dark(), [0, H2 * K2 + .78, .72]));
  A = sph(R2, mat.paint('#ff6b5a', .28), [0, 0, .72]); B = sph(R2, mat.paint('#4da3ff', .28), [0, 0, -.2]);
  st.add(A, B);
  arA = arrow3('#ffb84a', .06); arB = arrow3('#ffb84a', .06); arBx = arrow3('#4de39a', .06); st.add(arA, arB, arBx);
}
const l2a = S2.label('A: 가만히 놓기', 's'), l2b = S2.label('B: 수평으로 던지기', 'n'); l2a.pos.set(-1.2, 6.95, 0); l2b.pos.set(-1.2, 7.45, 0);
const pos2 = () => {
  const t = q.t, dy = .5 * G * t * t, y = (H2 - dy) * K2 + R2, vy = G * t;
  A.position.set(0, y, .72); B.position.set(q.v0 * t * K2, y, -.2);
  arA.set(A.position, V(0, -1, 0), vy * .09); arB.set(B.position, V(0, -1, 0), vy * .09);
  if (q.run || q.done) arBx.set(B.position, V(1, 0, 0), q.v0 * .09); else arBx.visible = false;
  const on = !(q.run || q.done); l2a.on = l2b.on = on;
};
function ghost2(t) {
  const dy = .5 * G * t * t, y = (H2 - dy) * K2 + R2;
  GH2.add(sph(R2, flat('#ff6b5a', .4), [0, y, .72]), sph(R2, flat('#4da3ff', .4), [q.v0 * t * K2, y, -.2]));
  if (Math.round(t * 10) % 4 === 0 && t > 0) { const ln = new T.Mesh(new T.BoxGeometry(q.v0 * t * K2 + .5, .02, .02), flat('#ffffff', .55)); ln.position.set(q.v0 * t * K2 / 2, y, .26); GH2.add(ln); }
  q.rec.push(t);
}
function reset2() { while (GH2.children.length) GH2.remove(GH2.children[0]); q.t = 0; q.run = false; q.done = false; q.gh = 0; q.rec = []; $('run').textContent = '던지기'; pos2(); }
S2.tick = dt => {
  if (q.run) {
    let rem = dt * (slow ? .5 : 1);
    while (rem > 1e-9) {
      const next = (q.gh + 1) * .2, h = Math.min(rem, 1 / 120, next - q.t); q.t += h; rem -= h;
      if (next - q.t < 1e-7) { q.gh++; q.t = next; ghost2(+next.toFixed(1)); if (q.gh >= 10) { q.run = false; q.done = true; $('run').textContent = '다시 던지기'; td2.ok('same'); if (q.v0 === 15) td2.ok('fast'); break; } }
    }
  }
  pos2(); GR2();
  const t = q.t, vy = G * t;
  html($('cap'), q.run || q.done ? `t <b>${num(t, 1)}</b> s · 연직 <b>${num(vy, 1)}</b> m/s · B 수평 <b>${num(q.v0, 0)}</b> m/s` : '');
  fx.set(g2 === 'vx' ? { x: { t: `${num(q.v0 * t, 1)} m`, n: q.v0 * t / 30, v: q.v0 * t, q: .4 }, w: { t: `${q.v0} m/s`, n: 1, v: q.v0 }, t: { t: `${num(t, 1)} s`, n: t / 2, v: t, q: .1 } }
    : { y: { t: `${num(vy, 1)} m/s`, n: vy / 19.6, v: vy, q: .4 }, g: { t: '9.8 m/s²', n: 1, v: 9.8 }, t: { t: `${num(t, 1)} s`, n: t / 2, v: t, q: .1 } }, dt);
  let m;
  if (!q.run && !q.done) m = `A는 가만히 놓고, B는 수평으로 ${q.v0} m/s로 던져요. 둘 중 누가 먼저 닿을까요?`;
  else if (q.run) m = `같은 높이에서 둘의 <b>연직 속력</b>은 계속 같아요. B는 옆으로도 ${q.v0} m/s로 가요.`;
  else m = `둘이 <b>동시에</b> 닿았어요(2.0 s). B는 ${q.v0 * 2} m 날아갔어요. 수평 운동은 연직 운동에 영향을 주지 않아요.`;
  html($('msg'), m);
};
let g2 = 'vy';
const GR2 = gplot($('graph'), () => {
  const vx = g2 === 'vx', n = q.rec.length;
  const pts = (fn, t1) => { const r = []; for (let t = 0; t <= t1 + 1e-9; t += .05) r.push([t, fn(t)]); return r; }, t1 = q.t;
  const A_ = vx ? pts(() => 0, t1) : pts(t => G * t, t1), B_ = vx ? pts(() => q.v0, t1) : pts(t => G * t, t1);
  return { x: [0, 2, .2], y: vx ? [0, 15, 3] : [0, 19.6, 4.9], xl: '시간(s)', yl: vx ? '수평 속력(m/s)' : '연직 속력(m/s)',
    series: [{ pts: A_, color: '#ff6b5a', w: 7 }, { pts: B_, color: '#4da3ff', w: 3, dash: vx ? [] : [7, 6] }],
    texts: [{ x: .06, y: vx ? 13.6 : 18, t: '● A', color: '#ff6b5a', align: 'left' }, { x: .42, y: vx ? 13.6 : 18, t: '● B', color: '#4da3ff', align: 'left' }, ...(vx ? [] : [{ x: .5, y: 11, t: '두 선이 겹쳐요', color: '#fff', align: 'left', size: 12 }])] };
});
function tb2() {
  const ks = [0, .4, .8, 1.2, 1.6, 2], on = k => q.rec.some(r => Math.abs(r - k) < 1e-6) || k === 0, cell = (k, fn) => `<td>${on(k) ? fn(k) : '-'}</td>`;
  html($('tb'), `<tr><th>시간(s)</th>${ks.map(k => `<th>${k}</th>`).join('')}</tr><tr><th>낙하 거리 A·B(m)</th>${ks.map(k => cell(k, k => num(.5 * G * k * k, 1))).join('')}</tr><tr><th>B 수평 이동(m)</th>${ks.map(k => cell(k, k => num(q.v0 * k, 1))).join('')}</tr><tr><th>연직 속력(m/s)</th>${ks.map(k => cell(k, k => num(G * k, 1))).join('')}</tr><tr><th>B 수평 속력(m/s)</th>${ks.map(k => cell(k, () => q.v0)).join('')}</tr>`);
}
setInterval(() => { if (tab === 'throw') tb2(); }, 250);

/* ================= 공식·탭·조작 ================= */
let fx, tab = 'free', slow = false;
const SY = (k, sym, name, color, up) => ({ k, sym, name, color, up });
function mkFx() {
  fx = formula($('fx'), tab === 'free'
    ? (g1 === 's' ? [SY('s', 's', '낙하 거리', COL.s), '=', { top: ['1'], bot: ['2'] }, '×', SY('g', 'g', '중력 가속도', COL.g), '×', SY('t', 't<sup>2</sup>', '시간의 제곱', COL.t)]
      : [SY('v', 'v', '속력', COL.v), '=', SY('g', 'g', '중력 가속도', COL.g), '×', SY('t', 't', '낙하한 시간', COL.t)])
    : (g2 === 'vx' ? [SY('x', 'x', 'B의 수평 이동', COL.x), '=', SY('w', 'v<sub>0</sub>', '수평 속력', COL.v), '×', SY('t', 't', '시간', COL.t)]
      : [SY('y', 'v<sub>y</sub>', '연직 속력', COL.v), '=', SY('g', 'g', '중력 가속도', COL.g), '×', SY('t', 't', '시간', COL.t)]));
}
function gtabs() {
  const o = tab === 'free' ? [['v', '속력'], ['s', '이동 거리']] : [['vy', '연직'], ['vx', '수평']], cur = tab === 'free' ? g1 : g2;
  $('gsel').innerHTML = o.map(a => `<button data-v="${a[0]}" aria-pressed="${a[0] === cur}">${a[1]}</button>`).join('');
}
$('gsel').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (tab === 'free') { g1 = b.dataset.v; if (g1 === 's') td1.ok('dist'); } else { g2 = b.dataset.v; if (g2 === 'vx') td2.ok('vx'); } f.g = g1; gtabs(); mkFx(); };
f.g = 'v';
function go(t) {
  tab = t; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
  document.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== t || (p.id === 'rAir' && f.mode !== 'feather'));
  $('msg')._h = $('cap')._h = null; bench.show(t === 'free' ? S1 : S2); gtabs(); mkFx();
  $('run').textContent = t === 'free' ? (f.done ? '다시 떨어뜨리기' : '떨어뜨리기') : (q.done ? '다시 던지기' : '던지기');
  hint(t === 'free' ? '' : ''); $('note').textContent = t === 'free' ? '공기 저항은 쇠구슬과 깃털 실험에서만 따졌어요. 공 3개는 공기 저항을 무시해요. g = 9.8 m/s²로 놓았어요.' : '공기 저항은 무시해요. 높이 19.6 m에서 시작하고, 격자 한 칸은 5 m예요. 연직 방향은 자유 낙하와 똑같아요.';
  $('why').innerHTML = t === 'free'
    ? '<li><b>중력</b>만 받으며 떨어지는 운동이 자유 낙하예요. 힘이 일정해서 속력이 <b>1초에 9.8 m/s씩</b> 같게 늘어요.</li><li>속력–시간 그래프는 <b>원점을 지나는 직선</b>이고, 기울기가 <b>9.8</b>(중력 가속도)이에요.</li><li>질량이 달라도 속력 변화량이 같아 그래프가 겹쳐요.</li><li class="hi">이동 거리 s = ½ g t². 낙하 거리는 시간의 제곱에 비례해 곡선이에요.</li>'
    : '<li>B는 <b>수평 방향</b>으로 힘을 받지 않아 <b>등속 직선 운동</b>을 해요.</li><li><b>연직 방향</b>으로는 중력만 받아 A와 똑같이 <b>등가속도 운동</b>을 해요.</li><li>그래서 높이가 같으면 A와 B가 <b>동시에</b> 바닥에 닿고, B의 연직 속력 그래프는 A와 같아요.</li>';
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
$('run').onclick = () => {
  snd.wake();
  if (tab === 'free') { if (f.run) return; if (f.done) build(); f.run = true; hint(''); }
  else { if (q.run) return; if (q.done) reset2(); q.run = true; }
};
$('reset').onclick = () => { if (tab === 'free') { build(); $('run').textContent = '떨어뜨리기'; } else reset2(); };
$('slow').onclick = () => { slow = !slow; $('slow').setAttribute('aria-pressed', slow); $('slow').textContent = slow ? '보통 속도' : '천천히'; };
seg('mode', v => { f.mode = v; $('rAir').hidden = v !== 'feather' || tab !== 'free'; build(); $('run').textContent = '떨어뜨리기'; });
seg('air', v => { f.air = v === 'air'; build(); $('run').textContent = '떨어뜨리기'; });
seg('v0', v => { q.v0 = +v; reset2(); });
sheet($('more'), $('sheet'));
chrome(app, bench);
level(l => { if (l === '중' && tab === 'throw') go('free'); });
build(); reset2(); go(location.hash === '#t-throw' && document.body.dataset.level !== '중' ? 'throw' : 'free');
if (innerWidth >= 900) $('sheet').classList.remove('on');
bench.home();
window.__lab = { bench, f, q, go };
