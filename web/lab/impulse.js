// 충격량 실험실(고등학교 통합과학1): 1 수레 밀기 · 2 두 수레 충돌 · 3 달걀 안전장치
import { T, $, V, clamp, mat, mesh, rbox, cyl, tex, arrow3, createBench, seg, html, chrome, todo, snd } from './bench.js';
import { gplot, sheet, num, G, eq, pick } from './phys.js';
const app = $('app'), bench = createBench(app);
const COL = { I: '#ff9f5a', F: '#ffd23f', t: '#5cd2ff', p: '#4de39a', a: '#ff9f5a', b: '#5aa9ff' };
let tab = 'push', slow = false, fx;
const sph = (r, m, p) => mesh(new T.SphereGeometry(r, 32, 22), m, p);
const flat = (c, o = 1) => mat.flat(c, o);
const C = (k, name, color) => ({ k, name, color });
const n1 = v => (+v).toFixed(1), sg = v => (v > 0.0001 ? '+' : v < -0.0001 ? '−' : '') + n1(Math.abs(v));
const nums = (a) => html($('nums'), a.map(x => `<div class="${x[3] || ''}"><dt>${x[0]}</dt><dd>${x[1]}<small>${x[2] || ''}</small></dd></div>`).join(''));
function cart(color, m, len = 1.5) {
  const g = new T.Group(), h = .28 + m * .08;
  g.add(mesh(rbox(len, h, .95, .07), mat.paint(color, .3), [0, .3 + h / 2, 0]));
  g.add(mesh(rbox(len * .9, .06, .8, .03), mat.dark(), [0, .3 + h + .03, 0]));
  g.wheels = [];
  [-1, 1].forEach(a => [-1, 1].forEach(b => { const w = mesh(cyl(.17, .12, 24), mat.dark(), [a * len * .32, .2, b * .5]); w.rotation.x = Math.PI / 2; g.add(w); g.wheels.push(w); }));
  const bump = x => { const b = new T.Group(); b.position.set(x, .3 + h / 2, 0); b.add(mesh(rbox(.2, .22, .5, .05), mat.steel(), [x > 0 ? .1 : -.1, 0, 0])); g.add(b); return b; };
  g.bL = bump(-len / 2); g.bR = bump(len / 2);
  g.h = h; return g;
}
function groundTex(rep) { const t = tex(512, 128, (x, w, h) => { x.fillStyle = '#2c4f57'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { x.fillStyle = i ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.7)'; x.fillRect(i * w / 5 - 2, 0, 4, h); } x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, h * .5, w, 3); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, 1); return t; }

/* ================= 1. 수레 밀기 ================= */
// 흐름: 막대가 다가옴(TA) → 닿는 순간 → 힘을 주는 동안(Δt) → 떨어짐(TR). 모든 상태는 시간 t 하나로 정해져요.
const SP = bench.newStage({ target: [0, .95, 0], dir: [0, .2, 1], size: [6.4, 3.0], az: .8 });
const p = { F: 4, dt: 2, v0: 0, M: 2, t: 0, run: false, done: false, hold: false, sound: false };
const TA = .9, TR = 1.1;
let cP, gTex, arF, arV, pusher, padG, rodG, flash;
{
  const st = SP.scene; gTex = groundTex(4);
  const gr = new T.Mesh(new T.PlaneGeometry(20, 2.6), new T.MeshStandardMaterial({ map: gTex, roughness: .6 })); gr.rotation.x = -Math.PI / 2; gr.position.set(0, .002, 0); gr.receiveShadow = true; st.add(gr);
  cP = cart('#ff8a4c', 2); st.add(cP);
  arF = arrow3('#ffd23f', .09); arV = arrow3('#4de39a', .09); st.add(arF, arV);
  // 미는 막대: 손잡이 – 막대 – 쿠션(힘이 클수록 더 찌그러져요)
  pusher = new T.Group(); padG = new T.Group(); rodG = new T.Group(); pusher.add(padG, rodG);
  padG.add(mesh(rbox(.4, .72, .9, .12), mat.paint('#ffc233', .35), [-.2, 0, 0]));
  rodG.add(mesh(cyl(.1, 3.6, 18), mat.steel(), [-1.8, 0, 0]).rotateZ(Math.PI / 2), mesh(rbox(.5, .9, 1.1, .12), mat.dark(), [-3.7, 0, 0]));
  pusher.position.y = .56; st.add(pusher);
  flash = sph(.3, flat('#ffd98a', .5), [0, .56, 0]); flash.material.transparent = true; flash.visible = false; st.add(flash);
}
const lbF = SP.label('', 'plain'), lbV = SP.label('', 'plain'); lbF.on = lbV.on = false;
[lbF, lbV].forEach(l => l.e.style.cssText = 'color:#fff;background:rgba(9,26,33,.8);padding:4px 8px;border-radius:7px');
const lbM = SP.label('수레 2 kg'); lbM.pos.set(0, .25, .9);
const tdP = todo($('todoP'));
const ease = u => u * u * (3 - 2 * u);
function at(t) { // 시간 t에서의 상태
  const tau = t - TA, a = p.F / p.M, tp = clamp(tau, 0, p.dt), v = p.v0 + a * tp;
  return { tau, v, I: p.F * tp, pos: p.v0 * t + .5 * a * tp * tp + (tau > p.dt ? a * p.dt * (tau - p.dt) : 0), ph: tau < 0 ? 'near' : tau <= p.dt ? 'push' : 'off',
    gap: tau < 0 ? 1.5 * (1 - ease(clamp(t / TA, 0, 1))) : tau <= p.dt ? 0 : 1.2 * ease(clamp((tau - p.dt) / .7, 0, 1)) };
}
let prevPh = 'near';
SP.tick = dt => {
  if (p.run) { p.t += dt * (slow ? .5 : 1); if (p.t >= TA + p.dt + TR) { p.t = TA + p.dt + TR; p.run = false; p.done = true; $('run').textContent = '다시 밀기'; if (p.F * p.dt === 12) tdP.ok('a'); if (p.F * p.dt === 12 && p.F !== 6) tdP.ok('b'); if (p.v0 === 4) tdP.ok('c'); } }
  const s = at(p.t), on = p.t > 0, pushing = s.ph === 'push';
  if (p.run && prevPh === 'near' && s.ph === 'push') snd.metal();
  prevPh = s.ph;
  gTex.offset.x = (s.pos / 25) % 1; cP.wheels.forEach(w => w.rotation.y = -s.pos * 4);
  // 막대와 쿠션
  const sq = pushing ? Math.min(1, s.tau / .12) * Math.min(1, (p.dt - s.tau) / .12 + .35) : 0, sx = 1 - .055 * p.F * clamp(sq, 0, 1);
  padG.scale.x = sx; rodG.position.x = -.4 * sx; pusher.position.x = -.75 - s.gap;
  // 닿는 순간 번쩍
  const fl = pushing && s.tau < .3 ? s.tau / .3 : 2; flash.visible = fl < 1; if (flash.visible) { flash.position.x = -.75; flash.scale.setScalar(.6 + fl * 1.2); flash.material.opacity = .35 * (1 - fl); }
  // 힘 화살표: F가 클수록 길고 굵고 진해요
  const al = .35 + p.F * .26; arF.visible = pushing; if (pushing) { arF.set(V(-.75, 1.2, 0), V(1, 0, 0), al); arF.scale.set(.45 + .11 * p.F, 1, .45 + .11 * p.F); }
  const vl = s.v * .1; arV.set(V(-.75, 1.85, 0), V(1, 0, 0), vl);
  lbF.on = pushing; lbF.pos.set(-.75 + al + .55, 1.2, 0); lbF.set(`힘 ${p.F} N`);
  lbV.on = s.v > .15; lbV.pos.set(-.75 + vl + .75, 1.85, 0); lbV.set(`${num(s.v, 1)} m/s`);
  const p0 = p.M * p.v0, pp = p.M * s.v;
  html($('cap'), !on ? '' : s.ph === 'near' ? '막대가 다가와요' : pushing ? `닿았다! 미는 시간 <b>${num(s.tau, 1)}</b> s` : `떨어졌어요 · 미는 시간 <b>${num(p.dt, 1)}</b> s`);
  nums([['처음 운동량', n1(p0), 'kg·m/s'], ['나중 운동량', n1(pp), 'kg·m/s'], ['받은 충격량', n1(s.I), 'N·s']]);
  fx.set({ I: n1(s.I), F: n1(p.F), t: n1(clamp(s.tau, 0, p.dt)) });
  html($('msg'), p.done || (p.hold && s.ph === 'off') ? `${n1(p.F * p.dt)} N·s = ${n1(p.M * s.v)} − ${n1(p.M * p.v0)}` : '');
  GP();
};
const GP = gplot($('graph'), () => {
  const s = at(p.t), on = p.t > 0, t1 = clamp(s.tau, 0, p.dt), pts = on ? [[0, 0], [0, p.F], [t1, p.F], [t1, 0]] : [], full = [[0, 0], [0, p.F], [p.dt, p.F], [p.dt, 0]];
  return { x: [0, 4, .5], y: [0, 10, 2], xl: '시간(s)', yl: '힘(N)', vline: on ? clamp(s.tau, 0, 4) : null,
    series: [{ pts: full, color: 'rgba(255,210,63,.35)', w: 1.6, dash: [5, 5], dot: false }, { pts, color: '#ffd23f', w: 3, fill: 'rgba(255,159,90,.55)', dot: false }],
    texts: on ? [{ x: Math.max(t1 / 2, .55), y: p.F / 2, t: `넓이 = I = ${num(p.F * t1, 1)} N·s`, color: '#fff', size: 12.5 }] : [{ x: 2, y: 9, t: '힘×시간(직사각형 넓이) = 충격량', color: '#b9d2d6', size: 12 }] };
});
function pushReset() { p.t = 0; p.run = false; p.done = false; p.hold = false; prevPh = 'near'; $('run').textContent = '밀기'; }
function pushScrub(x) { p.t = TA + x; p.run = false; p.hold = true; p.done = false; prevPh = at(p.t).ph; $('run').textContent = '계속'; }
$('iF').oninput = () => { p.F = +$('iF').value; $('oF').textContent = p.F + ' N'; pushReset(); };
$('iT').oninput = () => { p.dt = +$('iT').value; $('oT').textContent = num(p.dt, 1) + ' s'; pushReset(); };
seg('v0', v => { p.v0 = +v; pushReset(); });

/* ================= 2. 두 수레 충돌 ================= */
// 두 수레는 범퍼가 닿은 채로 눌렸다 펴지며(충돌 40 ms를 느리게) 서로 밀어내고 떨어져요. 겹치거나 붙지 않아요.
const SH = bench.newStage({ target: [0, .9, 0], dir: [0, .14, 1], size: [11, 3.4], az: .8 });
const S = .6, LEN = 1.4, D0 = LEN + .2, DT = .04, HIT = 1.6, AFT = 1.6; // 1 m = .6, 충돌 시간 40 ms
const h = { mA: 2, mB: 2, vA: 4, vB: 0, ph: 'idle', t: 0, u: 0, hold: false };
let cA, cB, aA, aB; const tdH = todo($('todoH'));
{
  const st = SH.scene, g = groundTex(5);
  const gr = new T.Mesh(new T.PlaneGeometry(24, 2.6), new T.MeshStandardMaterial({ map: g, roughness: .6 })); gr.rotation.x = -Math.PI / 2; gr.position.y = .002; st.add(gr);
  aA = arrow3(COL.a, .09); aB = arrow3(COL.b, .09); st.add(aA, aB);
}
const lA = SH.label('A', 'n'), lB = SH.label('B', 's');
function mkCarts() { [cA, cB].forEach(c => c && SH.scene.remove(c)); cA = cart('#ff8a4c', h.mA, LEN); cB = cart('#4d90f0', h.mB, LEN); SH.scene.add(cA, cB); }
function calc() { // 탄성 충돌: 두 수레가 튕겨 나가요(운동량 보존)
  const { mA, mB, vA, vB } = h, M = mA + mB;
  return { a: ((mA - mB) * vA + 2 * mB * vB) / M, b: ((mB - mA) * vB + 2 * mA * vA) / M };
}
const imp = () => h.mA * (calc().a - h.vA); // A가 받는 충격량(오른쪽이 +)
const prof = u => (1 - Math.cos(Math.PI * clamp(u, 0, 1))) / 2; // 충돌 동안 속도가 바뀌는 모양
const XA0 = -4.4, XB0 = 1.2;
function lay() { // 단계와 시간으로 두 수레의 자리·속도를 정해요
  const r = calc(), tc = (XB0 - XA0 - D0) / (Math.max(.1, h.vA - h.vB) * S), xa = XA0 + h.vA * S * tc, xb = XB0 + h.vB * S * tc, c0 = (xa + xb) / 2, Kk = u => (u - Math.sin(Math.PI * u) / Math.PI) / 2;
  const cen = u => c0 + S * HIT * .5 * (((h.vA + h.vB) * u + ((r.a - h.vA) + (r.b - h.vB)) * Kk(u)) / 2), dA = r.a - h.vA, dB = r.b - h.vB;
  if (h.ph === 'idle' || h.ph === 'move') { const t = h.ph === 'idle' ? 0 : Math.min(h.t, tc); return { xA: XA0 + h.vA * S * t, xB: XB0 + h.vB * S * t, vA: h.vA, vB: h.vB, sq: 0, tc }; }
  const u = h.ph === 'hit' ? h.u : 1, c = cen(u), sq = Math.sin(Math.PI * u), sp = D0 - .12 * sq;
  if (h.ph === 'hit') return { xA: c - sp / 2, xB: c + sp / 2, vA: h.vA + dA * prof(u), vB: h.vB + dB * prof(u), sq, tc };
  const c1 = cen(1), ta = Math.min(h.t, AFT); return { xA: c1 - D0 / 2 + r.a * S * ta, xB: c1 + D0 / 2 + r.b * S * ta, vA: r.a, vB: r.b, sq: 0, tc };
}
function hitReset() { h.ph = 'idle'; h.t = 0; h.u = 0; h.hold = false; $('run').textContent = '충돌시키기'; mkCarts(); }
function hitScrub(ms) { h.u = clamp(ms / (DT * 1000), 0, 1); h.hold = true; h.ph = h.u >= 1 ? 'after' : 'hit'; h.t = 0; $('run').textContent = '계속'; }
SH.tick = dt => {
  const d = dt * (slow ? .5 : 1);
  if (!h.hold) {
    if (h.ph === 'move') { h.t += d; if (h.t >= lay().tc) { h.ph = 'hit'; h.u = 0; h.t = 0; snd.metal(); } }
    else if (h.ph === 'hit') { h.t += d; h.u = clamp(h.t / HIT, 0, 1); if (h.u >= 1) { h.ph = 'after'; h.t = 0; } }
    else if (h.ph === 'after') { h.t += d; if (h.t > AFT) { h.ph = 'done'; h.t = AFT; $('run').textContent = '다시 충돌시키기'; tdH.ok('a'); if (h.mB === 3) tdH.ok('b'); if (h.vB < 0) tdH.ok('c'); } }
  }
  const L = lay();
  cA.position.x = clamp(L.xA, -5.3, 5.3); cB.position.x = clamp(L.xB, -5.3, 5.3);
  cA.bR.scale.x = cB.bL.scale.x = 1 - .6 * L.sq;
  [cA, cB].forEach((c, i) => c.wheels.forEach(w => w.rotation.y = -(i ? L.xB : L.xA) / S * 3.2));
  lA.pos.set(cA.position.x, .9 + cA.h + .3, 0); lB.pos.set(cB.position.x, .9 + cB.h + .3, 0); lA.set(`A ${h.mA} kg`); lB.set(`B ${h.mB} kg`);
  const k = h.ph === 'hit' ? prof(h.u) : h.ph === 'after' || h.ph === 'done' ? 1 : 0, IA = imp() * k, IB = -IA;
  const fa = h.ph === 'hit' ? .25 + 1.25 * L.sq : 0, cx = (L.xA + L.xB) / 2;
  aA.visible = aB.visible = h.ph === 'hit'; if (h.ph === 'hit') { aA.set(V(cx, 1.12, 0), V(-1, 0, 0), fa); aB.set(V(cx, 1.12, 0), V(1, 0, 0), fa); const w = .7 + .8 * L.sq; aA.scale.set(w, 1, w); aB.scale.set(w, 1, w); }
  html($('cap'), h.ph === 'hit' ? `충돌 순간 <b>${num(h.u * DT * 1000, 0)}</b> ms (느리게 보여 줘요)` : h.ph === 'idle' ? '' : h.ph === 'move' ? '달려가요' : `A <b>${num(L.vA, 1)}</b> m/s · B <b>${num(L.vB, 1)}</b> m/s`);
  nums([['A 운동량 변화', sg(h.mA * (L.vA - h.vA)), 'kg·m/s', 'a'], ['B 운동량 변화', sg(h.mB * (L.vB - h.vB)), 'kg·m/s', 'b'], ['두 변화의 합', sg(h.mA * (L.vA - h.vA) + h.mB * (L.vB - h.vB)), 'kg·m/s']]);
  fx.set({ a: sg(IA), b: sg(IB) });
  html($('msg'), h.ph === 'done' || (h.hold && h.ph === 'after') ? `A ${sg(imp())} N·s, B ${sg(-imp())} N·s` : ''); GH();
};
const GH = gplot($('graph'), () => {
  const I = Math.abs(imp()), pk = Math.max(I * Math.PI / (2 * DT), 1), ym = Math.max(100, Math.ceil(pk * 1.1 / 100) * 100), st = ym / 2;
  const bell = (sgn, u) => { const r = []; for (let i = 0; i <= 40; i++) { const x = i / 40 * u; r.push([x * DT * 1000, sgn * pk * Math.sin(Math.PI * x)]); } return r; };
  const u = h.ph === 'hit' ? h.u : h.ph === 'after' || h.ph === 'done' ? 1 : 0, show = h.ph !== 'idle' && h.ph !== 'move';
  return { x: [0, 50, 5], y: [-ym, ym, st], xl: '충돌 시간(ms)', yl: '힘(N)', vline: show ? u * DT * 1000 : null,
    series: show ? [{ pts: bell(-1, u), color: COL.a, w: 3, fill: 'rgba(255,159,90,.5)', dot: false }, { pts: bell(1, u), color: COL.b, w: 3, fill: 'rgba(90,169,255,.5)', dot: false }] : [],
    texts: [{ x: 41, y: ym * .86, t: '● B가 받는 힘(+)', color: COL.b, align: 'right', size: 12 }, { x: 41, y: -ym * .86, t: '● A가 받는 힘(−)', color: COL.a, align: 'right', size: 12 }, ...(u >= 1 ? [{ x: 12, y: 0, t: '넓이가 같아요', color: '#fff' }] : [])] };
});
const sH = (id, k) => seg(id, v => { h[k] = +v; hitReset(); });
sH('mA', 'mA'); sH('mB', 'mB'); sH('vB', 'vB');

/* ================= 3. 달걀 안전장치 ================= */
const SE = bench.newStage({ target: [0, 1.95, 0], dir: [0, .1, 1], size: [6.4, 4.5], az: .8 });
const K = 1.7, BREAK = 40, M_EGG = .06;
const HITE = 2.4, e = { h: 1, d: 2, ph: 'idle', t: 0, y: 0, u: 0, hold: false }, stn = [];
const tdE = todo($('todoE'));
{
  const st = SE.scene;
  st.add(mesh(rbox(8, .3, 3.4, .1), mat.dark(), [0, -.15, 0]));
  // 자(높이)
  const rl = tex(128, 1024, (x, w, hh) => { x.clearRect(0, 0, w, hh); for (let c = 0; c <= 230; c += 5) { const y = hh - c / 230 * hh, big = c % 50 === 0; x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(big ? 30 : 60, y - 1, big ? 70 : 38, 3); if (big) { x.fillStyle = '#e8f6f7'; x.font = '800 30px Arial'; x.fillText(c / 100 + ' m', 4, y - 6); } } });
  const ruler = new T.Mesh(new T.PlaneGeometry(.9, 2.3 * K), new T.MeshBasicMaterial({ map: rl, transparent: true, toneMapped: false })); ruler.position.set(0, 1.15 * K, -.5); st.add(ruler);
  [[-1.9, '#8b949a', '단단한 바닥 A'], [1.9, '#ff9ec7', '방석 B']].forEach(([x, c, nm], i) => {
    const g = new T.Group(); g.position.x = x; st.add(g);
    const slab = mesh(rbox(2.0, .22, 1.7, .05), i ? mat.rubber('#6b7780') : mat.brushed(), [0, .11, 0]); g.add(slab);
    let cush = null; if (i) { cush = mesh(rbox(1.9, 1, 1.6, .12), mat.rubber('#ff7fb0'), [0, .22, 0]); cush.geometry.translate(0, .5, 0); g.add(cush); }
    const egg = new T.Group(); const sh = sph(1, mat.paint('#f6ead6', .5), [0, 0, 0]); sh.scale.set(.24, .32, .24); egg.add(sh); g.add(egg);
    const brk = new T.Group(); brk.visible = false; brk.position.y = .22; brk.add(mesh(cyl(.4, .05, 28), mat.white(), [0, .03, 0]), mesh(cyl(.17, .09, 24), mat.paint('#ffb400', .3), [0, .07, 0])); [-.3, .25, .05].forEach((a, k) => { const s = sph(.1, mat.white(), [a, .08, k % 2 ? .22 : -.22]); s.scale.y = .5; brk.add(s); }); g.add(brk);
    const l = SE.label(nm, i ? 's' : 'n'); l.pos.set(x, .75, 1);
    stn.push({ g, egg, brk, cush, x, i, l, y: 0, dt: 0, F: 0, broken: false });
  });
}
const lbH = SE.label('', 'plain'); lbH.e.style.cssText = 'color:#fff;background:rgba(9,26,33,.8);padding:4px 8px;border-radius:7px';
const cushTop = () => (e.d * .1);
function eggReset() {
  e.ph = 'idle'; e.t = 0; e.u = 0; e.hold = false; $('run').textContent = '떨어뜨리기';
  const V0 = Math.sqrt(2 * G * e.h), P = M_EGG * V0;
  stn.forEach(s => { s.dt = (s.i ? 2 + 11.5 * e.d : 2) / 1000; s.F = P / s.dt; s.broken = s.F > BREAK; s.brk.visible = false; s.egg.visible = true; s.egg.scale.set(1, 1, 1); if (s.cush) s.cush.scale.y = cushTop(); });
  e.V0 = V0; e.P = P; placeEgg(0);
}
const eTop = s => (s.i ? .22 + cushTop() : .22);
function placeEgg(fall) { stn.forEach(s => { const y = eTop(s) + .32 + Math.max(0, (e.h - fall) * K); s.egg.position.set(0, y, 0); }); lbH.pos.set(.0, e.h * K + .8, 0); lbH.set(`처음 높이 ${e.h} m`); }
SE.tick = dt => {
  const d = dt * (slow ? .4 : 1);
  if (e.ph === 'fall' && !e.hold) { e.t += d; const f = .5 * G * e.t * e.t; if (f >= e.h) { e.ph = 'hit'; e.u = 0; e.t = 0; placeEgg(e.h); snd.plop(); } else placeEgg(f); }
  else if (e.ph === 'hit' || e.ph === 'done') { if (e.ph === 'hit' && !e.hold) { e.t += d; e.u = clamp(e.t / HITE, 0, 1); }
    const tau = e.u * 100; // 실제 시간(ms): 두 곳이 같은 가로축을 써요
    stn.forEach(s => { if (s.broken) { const br = tau > s.dt * 1000 * .3; s.egg.visible = !br; s.brk.visible = br; } else { s.egg.visible = true; s.brk.visible = false; const k = Math.sin(Math.PI * Math.min(1, tau / (s.dt * 1000))) * (s.i ? 1 : .35); s.egg.scale.set(1 + k * .18, 1 - k * .22, 1 + k * .18); if (s.cush) s.cush.scale.y = cushTop() * (1 - .45 * k); s.egg.position.y = eTop(s) + .32 * (1 - .22 * k) - (s.cush ? .45 * k * cushTop() : 0); } });
    if (e.ph === 'hit' && e.u >= 1) { e.ph = 'done'; $('run').textContent = '다시 떨어뜨리기'; const B = stn[1]; if (!B.broken && e.d === 2) tdE.ok('a'); if (e.h === 1.5 && e.d === .5) tdE.ok('b'); if (e.h === 2 && !B.broken) tdE.ok('c'); } }
  const A = stn[0], B = stn[1], hv = e.ph === 'hit' || e.ph === 'done';
  html($('cap'), e.ph === 'idle' ? '' : e.ph === 'fall' ? `떨어지는 중 · ${num(G * e.t, 1)} m/s` : `닿는 속력 <b>${num(e.V0, 1)}</b> m/s`);
  nums([['충격량(같음)', (+e.P).toFixed(2), 'N·s'], ['A 평균 힘', hv ? num(A.F, 0) : '-', 'N', 'a'], ['B 평균 힘', hv ? num(B.F, 0) : '-', 'N', 'b']]);
  fx.set({ F: hv ? n1(B.F) : '-', I: (+e.P).toFixed(2), t: n1(B.dt * 1000) });
  const m = e.ph === 'done' || (e.hold && e.u >= .6) ? `A ${A.broken ? '깨짐' : '안 깨짐'} · B ${B.broken ? '깨짐' : '안 깨짐'}` : '';
    html($('msg'), m); GE();
};
const GE = gplot($('graph'), () => {
  const A = stn[0], B = stn[1], P = e.P || 0, pkA = P * Math.PI / (2 * A.dt), ym = Math.max(100, Math.ceil(pkA * 1.08 / 50) * 50), tau = e.ph === 'hit' || e.ph === 'done' ? e.u * 100 : 0, show = tau > 0;
  const bell = s => { const r = [], T1 = s.dt * 1000, pk = P * Math.PI / (2 * s.dt), n = 80, t1 = Math.min(tau, T1); for (let i = 0; i <= n; i++) { const x = i / n * t1; r.push([x, pk * Math.sin(Math.PI * x / T1)]); } return r; };
  const rect = s => [[0, 0], [0, s.F], [s.dt * 1000, s.F], [s.dt * 1000, 0]], fin = s => tau >= s.dt * 1000 - 1e-6;
  return { x: [0, 100, 10], y: [0, ym, ym / 5], xl: '충돌 시간(ms)', yl: '힘(N)', vline: show ? tau : null, hl: [{ y: BREAK, color: '#ff5a5a', t: `달걀이 깨지는 힘 ${BREAK} N(모형)` }],
    series: show ? [...(fin(A) ? [{ pts: rect(A), color: 'rgba(255,159,90,.9)', w: 1.8, dash: [5, 4], dot: false }] : []), ...(fin(B) ? [{ pts: rect(B), color: 'rgba(90,169,255,.9)', w: 1.8, dash: [5, 4], dot: false }] : []), { pts: bell(A), color: COL.a, w: 3, fill: 'rgba(255,159,90,.45)', dot: false }, { pts: bell(B), color: COL.b, w: 3, fill: 'rgba(90,169,255,.45)', dot: false }] : [],
    texts: [{ x: 30, y: ym * .93, t: '● A 단단한 바닥', color: COL.a, align: 'left', size: 12 }, { x: 62, y: ym * .93, t: '● B 방석', color: COL.b, align: 'left', size: 12 }, ...(fin(A) && fin(B) ? [{ x: 70, y: ym * .6, t: '넓이는 같아요', color: '#fff', size: 12.5 }] : [])] };
});
function eggScrub(ms) { e.ph = 'hit'; e.hold = true; e.u = clamp(ms / 100, 0.001, 1); placeEgg(e.h); $('run').textContent = '계속'; if (e.u >= 1) e.ph = 'done'; }
e.dtMax = .1;
seg('eh', v => { e.h = +v; eggReset(); }); seg('ed', v => { e.d = +v; eggReset(); });

/* ================= 공식·탭·조작 ================= */
const FX = {
  push: () => [C('I', '충격량<br>(N·s)', COL.I), '=', C('F', '힘<br>(N)', COL.F), '×', C('t', '시간<br>(s)', COL.t)],
  hit: () => [C('a', 'A가 받은 충격량<br>(N·s)', COL.a), '=', '−', C('b', 'B가 받은 충격량<br>(N·s)', COL.b)],
  egg: () => [C('F', '평균 힘<br>(N)', COL.F), '=', C('I', '충격량<br>(N·s)', COL.I), '÷', C('t', '충돌 시간<br>(ms)', COL.t)]
};
const WHY = {
  push: '<li><b>충격량</b> I = 힘 F × 힘이 작용한 시간 Δt (단위 N·s)예요. 방향은 힘과 같아요.</li><li>힘–시간 그래프에서 <b>그래프 아랫부분의 넓이</b>가 충격량이에요.</li><li>물체가 받은 충격량 = 운동량의 변화량 = <b>나중 운동량 − 처음 운동량</b>이에요.</li>',
  hit: '<li>충돌할 때 두 물체는 서로 <b>크기가 같고 방향이 반대인 힘</b>을 같은 시간 동안 주고받아요.</li><li>그래서 받은 충격량도 <b>크기가 같고 방향이 반대</b>예요.</li><li>한 물체가 잃은 운동량만큼 다른 물체가 얻어요.</li>',
  egg: '<li>달걀이 바닥에 닿아 멈추면 운동량 변화량(충격량)은 높이가 같으면 <b>똑같아요</b>.</li><li>충돌 시간 Δt를 길게 하면 <b>평균 힘 F = I/Δt</b>가 작아져요. 그래프의 넓이는 같고 모양만 납작해져요.</li><li>에어백·범퍼·방석·푹신한 매트가 모두 충돌 시간을 길게 해 힘을 줄여요.</li>'
};
const NOTE = { push: '수레 질량은 2 kg이고 마찰·공기 저항은 무시해요. 운동량 p = mv예요.', hit: '충돌 시간은 40 ms로 놓았고, 힘의 모양은 부드러운 산 모양으로 단순하게 그렸어요. 화면은 느리게 보여 줘요.', egg: '달걀 60 g, g = 9.8 m/s². 달걀이 깨지는 평균 힘은 40 N으로 가정한 모형이고, 방석이 눌리는 시간은 두께 1 cm당 약 11.5 ms(+2 ms)로 놓았어요.' };
function go(t) {
  tab = t; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
  document.querySelectorAll('[data-p]').forEach(q => q.hidden = q.dataset.p !== t);
  $('msg')._h = $('cap')._h = $('nums')._h = null; bench.show({ push: SP, hit: SH, egg: SE }[t]);
  fx = eq($('fx'), FX[t]()); $('why').innerHTML = WHY[t]; $('note').textContent = NOTE[t];
  $('run').textContent = { push: p.done ? '다시 밀기' : '밀기', hit: h.ph === 'done' ? '다시 충돌시키기' : '충돌시키기', egg: e.ph === 'done' ? '다시 떨어뜨리기' : '떨어뜨리기' }[t];
  location.hash = 't-' + t;
}
$('tabs').onclick = ev => { const b = ev.target.closest('button'); if (b) go(b.dataset.t); };
$('run').onclick = () => {
  snd.wake();
  if (tab === 'push') { if (p.run) return; if (p.hold && !p.done && p.t < TA + p.dt + TR - .01) { p.hold = false; p.run = true; $('run').textContent = '밀기'; return; } pushReset(); p.run = true; }
  else if (tab === 'hit') { if (h.hold && h.ph !== 'done') { h.hold = false; if (h.ph === 'hit') h.t = h.u * HIT; $('run').textContent = '충돌시키기'; return; } if (h.ph === 'move' || h.ph === 'hit' || h.ph === 'after') return; if (h.ph === 'done' || h.hold) hitReset(); h.ph = 'move'; }
  else { if (e.hold && e.ph === 'hit') { e.hold = false; e.t = e.u * HITE; $('run').textContent = '떨어뜨리기'; return; } if (e.ph === 'fall' || e.ph === 'hit') return; if (e.ph === 'done' || e.hold) eggReset(); e.ph = 'fall'; e.t = 0; }
};
pick($('graph'), x => { snd.wake(); if (tab === 'push') pushScrub(x); else if (tab === 'hit') hitScrub(x); else eggScrub(x); });
$('reset').onclick = () => { if (tab === 'push') pushReset(); else if (tab === 'hit') hitReset(); else eggReset(); };
$('slow').onclick = () => { slow = !slow; $('slow').setAttribute('aria-pressed', slow); $('slow').textContent = slow ? '보통 속도' : '천천히'; };
sheet($('more'), $('sheet')); chrome(app, bench);
$('oF').textContent = p.F + ' N'; $('oT').textContent = num(p.dt, 1) + ' s';
mkCarts(); hitReset(); eggReset(); pushReset();
const t0 = (location.hash.match(/t-(push|hit|egg)/) || [])[1] || 'push'; go(t0);
window.__lab = { bench, p, h, e, go, calc, imp, lay, at };
