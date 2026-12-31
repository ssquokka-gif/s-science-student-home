// 산화·환원 실험실: 1 금속 담그기 · 2 A·B·C 추리 · 3 산소 떼어 내기
import { T, $, V, clamp, mat, mesh, rbox, cyl, curve, tube, tex, createBench, seg, html, chrome, todo, plot, glassware, liquid, ionBall, scuffT, sup, formula, snd, onPlane, holdBar } from './bench.js';
const app = $('app'), bench = createBench(app), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), R = Math.random;
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const lcm = (a, b) => { let x = a, y = b; while (y) [x, y] = [y, x % y]; return a * b / x; };

/* ---------- 금속 ---------- */
const M = {
  Zn: { ko: '아연', z: 2, m: 65, c: '#a9b6c2', rough: .42, ion: '#7f8ad0', line: '#aab4ff', dep: '#8d9aa6', sol: ['#dfeef6', .16] },
  Fe: { ko: '철', z: 2, m: 56, c: '#7d858b', rough: .5, ion: '#3f9f6a', line: '#6fdca0', dep: '#5b6166', sol: ['#a6dcb4', .26] },
  Cu: { ko: '구리', z: 2, m: 64, c: '#d2703a', rough: .24, ion: '#1f7bf0', line: '#5fb0ff', dep: '#b4502a', sol: ['#1580ff', .46] },
  Ag: { ko: '은', z: 1, m: 108, c: '#e9eef2', rough: .16, ion: '#c3ccd6', fg: '#1b2a31', line: '#eef4f8', dep: '#f2f6fa', sol: ['#dfeef6', .16] },
  A: { ko: 'A', z: 1, m: 1, c: '#f0879c', rough: .3, ion: '#e8486c', line: '#ff8aa2', dep: '#e8486c', sol: ['#ffb7c6', .2] },
  B: { ko: 'B', z: 2, m: 1, c: '#6fd6c0', rough: .3, ion: '#14a58a', line: '#4fe0c2', dep: '#14a58a', sol: ['#a5ecdd', .2] },
  C: { ko: 'C', z: 3, m: 1, c: '#a893f0', rough: .3, ion: '#7a58ea', line: '#b9a3ff', dep: '#7a58ea', sol: ['#cfc2ff', .2] }
};
const REAL = ['Zn', 'Fe', 'Cu', 'Ag'], ORD = ['ABC', 'ACB', 'BAC', 'BCA', 'CAB', 'CBA'];
const chg = k => (M[k].z > 1 ? M[k].z : '') + '+', ionT = k => `${k}^${chg(k)}`, ionH = k => sup(ionT(k));
const UNI = k => k + { 1: '⁺', 2: '²⁺', 3: '³⁺' }[M[k].z];
const q = { mode: 'dip', plate: 'Cu', sol: 'Ag', n0: 12, vp: 'A', amt: Infinity, order: 'ABC', om: 'hide', vi: { A: 0, B: 6, C: 0 }, ions: {}, left: Infinity, lost: 0, dep: {}, e: 0, hist: [], jobs: [], down: false, y: 1, off: {}, swaps: 0, tried: {} };
const list = () => q.mode === 'dip' ? REAL : ['A', 'B', 'C'], rank = k => q.mode === 'dip' ? REAL.indexOf(k) : q.order.indexOf(k);
// 용액에 있는, 판보다 반응성이 작은 금속의 이온부터 전자를 받아요
function nextRx(ions, left) { const P = q.plate; for (const X of list().filter(k => rank(k) > rank(P) && ions[k] > 0).sort((a, b) => rank(b) - rank(a))) { const l = lcm(M[P].z, M[X].z), a = l / M[P].z, b = l / M[X].z; if (ions[X] >= b && left >= a) return { X, a, b, l }; } return null; }
function remainE() { const I = { ...q.ions }; let L = q.left, e = 0, r; q.jobs.forEach(j => { if (!j.done) { I[j.X] -= j.b; L -= j.a; e += j.l; } }); while ((r = nextRx(I, L))) { I[r.X] -= r.b; I[q.plate] = (I[q.plate] || 0) + r.a; L -= r.a; e += r.l; } return e; }

/* ================= 1·2. 금속 담그기 ================= */
const S1 = bench.newStage({ target: [0, 2.95, 0], dir: [.1, .13, 1], size: [5.3, 6.1], az: .8 });
const FAR = { t: V(0, 2.95, 0), s: [5.3, 6.1] }, NEAR = { t: V(0, 1.98, 0), s: [4.5, 4.2] };
const BR = 1.95, BY = .42, BH = 3.05, LV = 2.42, PW = 1.35, PH = 1.95, UP = 4.75, DN = 1.72;
let plate, plateM, liq, glow, crys = {}, solC = new T.Color('#dfeef6'), solO = .16;
const ions = [];
{
  const st = S1.scene; st.add(mesh(rbox(6.2, .3, 4.2, .1), mat.wood(), [0, .15, 0]));
  st.add(mesh(cyl(2.25, .08, 64), mat.brushed(), [0, .34, 0]));
  const bk = glassware(BR, BH, { marks: [[.6, '50'], [1], [1.4, '100'], [1.8], [2.2, '150'], [2.6]] }); bk.position.y = BY - .04; st.add(bk);
  liq = liquid(BR - .05, '#dfeef6', .16); st.add(liq); liq.set(BY, LV);
  glow = new T.PointLight('#dfeef6', 4, 7, 2); glow.position.set(0, BY + .5, -1.1); st.add(glow);
  // 스탠드와 걸이
  st.add(mesh(cyl(.08, 8, 20), mat.steel(), [-2.75, 4, -1.5]), mesh(rbox(1.7, .16, 1.2, .06), mat.dark(), [-2.6, .36, -1.6]));
  plate = new T.Group(); st.add(plate);
  plateM = mesh(rbox(PW, PH, .13, .05, 5), new T.MeshPhysicalMaterial({ color: M.Cu.c, metalness: .82, roughness: .4, roughnessMap: scuffT(), bumpMap: scuffT(), bumpScale: .5, clearcoat: .35, clearcoatRoughness: .25, emissive: M.Cu.c, emissiveIntensity: .13 })); plate.add(plateM);
  plate.add(mesh(cyl(.035, 4.2, 14), mat.steel(), [0, PH / 2 + 2.1, 0])); plate.add(mesh(rbox(.42, .26, .3, .06), mat.dark(), [0, PH / 2 + .04, 0]));
  const grip = mesh(rbox(.86, .4, .4, .18), mat.paint('#0f9a78', .3), [0, PH / 2 + .95, 0]); plate.add(grip);
  const hit = new T.Mesh(new T.BoxGeometry(1.9, PH + 2, .9), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = .8; plate.add(hit);
  let gy = 0; const py = r => { const p = onPlane(r, V(0, 0, 1), V(0, 0, 0)); return p ? p.y : null; };
  S1.drag(hit, { start(r) { const y = py(r); gy = y === null ? 0 : plate.position.y - y; q.hand = true; hint(''); }, move(r) { const y = py(r); if (y !== null) q.ty = clamp(y + gy, DN, UP); }, end() { q.hand = false; setDown(q.ty < (UP + DN) / 2 + .55); } });
}
const lbP = S1.label(''), lbO = S1.label('산화: 전자를 잃어요', 'ox'), lbR = S1.label('환원: 전자를 얻어요', 'rd'); lbO.e.style.cssText = 'background:#b8431f;color:#fff'; lbR.e.style.cssText = 'background:#1f5fc0;color:#fff'; lbO.on = lbR.on = false;
function setDown(d, quiet) { if (d === q.down && !quiet) { q.ty = d ? DN : UP; return; } q.down = d; q.ty = d ? DN : UP; $('dipb').textContent = d ? '금속판 꺼내기' : '금속판 담그기'; if (!quiet) { const v = d ? NEAR : FAR; S1.view.target.copy(v.t); S1.view.size = v.s; bench.home(true); d ? snd.plop() : snd.metal(); if (d) { hint(''); q.dipT = 0; } } ui(); }

/* 결정이 자라는 모습: 은은 나뭇가지처럼, 다른 금속은 거친 알갱이처럼 */
const CN = 1100, geoS = new T.IcosahedronGeometry(1, 0);
function crystal(k) {
  if (crys[k]) return crys[k]; const im = new T.InstancedMesh(geoS, new T.MeshStandardMaterial({ color: M[k].dep, metalness: k === 'Ag' ? 1 : .75, roughness: k === 'Ag' ? .2 : .55, flatShading: true, emissive: M[k].dep, emissiveIntensity: k === 'Ag' ? .12 : .05 }), CN), tree = k === 'Ag', P = [];
  const surf = () => { const e = R(); if (e < .22) { const s = R() < .5 ? -1 : 1; return [V(s * PW / 2, (R() - .5) * PH, (R() - .5) * .1), V(s, -.25, (R() - .5) * .5)]; } if (e < .32) return [V((R() - .5) * PW, -PH / 2, 0), V((R() - .5) * .6, -1, 0)]; const s = R() < .72 ? 1 : -1; return [V((R() - .5) * PW * .96, (R() - .5) * PH * .96, s * .07), V((R() - .5) * .5, -.3 + R() * .3, s)]; };
  const T0 = tree ? 110 : 550, step = CN / T0;
  for (let i = 0; i < T0; i++) { const [p, d] = surf(); d.normalize(); for (let s = 0; s < step; s++) { const L = tree ? .035 + R() * .035 : .03 + R() * .035; p.addScaledVector(d, tree ? .045 : .012); const j = V(R() - .5, R() - .6, R() - .5).multiplyScalar(tree ? .9 : .4); d.add(j).normalize(); P.push({ p: p.clone(), d: d.clone(), L, w: tree ? .32 : .85, o: (s + R() * 2) / (step + 1) + R() * .25 }); } }
  P.sort((a, b) => a.o - b.o); im.count = 0; im.frustumCulled = false; im.castShadow = true; plate.add(im); return crys[k] = { im, P, g: 0, tg: 0, last: -1 };
}
const _m = new T.Matrix4(), _q = new T.Quaternion(), _s = V(1, 1, 1), _u = V(0, 1, 0);
function growC(c, dt) { c.g = damp(c.g, c.tg, 5, dt); if (Math.abs(c.g - c.last) < .0008) return; c.last = c.g; const n = c.g * CN; c.im.count = Math.min(CN, Math.ceil(n)); for (let i = Math.max(0, Math.floor(n) - 90); i < c.im.count || i === 0 && c.im.count; i++) { if (i >= CN) break; const e = c.P[i], k = clamp((n - i) / 60, .05, 1); _q.setFromUnitVectors(_u, e.d); _s.set(e.L * e.w * k, e.L * 1.35 * k, e.L * e.w * k); c.im.setMatrixAt(i, _m.compose(e.p, _q, _s)); } c.im.instanceMatrix.needsUpdate = true; }

/* 이온·원자·전자 */
const home = o => { const s = R() < .5 ? -1 : 1; const front = R() < .3; return front ? V((R() - .5) * 2.2, BY + .4 + R() * (LV - .8), 1.0 + R() * .45) : V(s * (1.08 + R() * .45), BY + .4 + R() * (LV - .8), (R() - .5) * 1.1); };
function addIon(k, p) { const o = ionBall(`${k}${M[k].z}+`, M[k].ion, ionT(k), .235, M[k].fg); o.el = k; o.position.copy(p || home()); o.v.set(R() - .5, R() - .5, R() - .5); S1.scene.add(o); ions.push(o); return o; }
const atomB = k => { const o = ionBall(k + '0', M[k].c, k, .2, k === 'Cu' ? '#fff' : '#16313a'); S1.scene.add(o); return o; };
const eTex = tex(128, 128, x => { const g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, '#fff6b0'); g.addColorStop(.48, '#ffd21f'); g.addColorStop(.56, 'rgba(255,200,30,.55)'); g.addColorStop(1, 'rgba(255,190,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.fillStyle = '#3b2600'; x.font = '800 44px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('e', 58, 64); x.fillRect(74, 50, 14, 5); });
const eMat = new T.SpriteMaterial({ map: eTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), spk = tex(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.3, 'rgba(255,240,180,.6)'); g.addColorStop(1, 'rgba(255,220,120,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
const fxs = []; function flash(p) { const m = new T.Sprite(new T.SpriteMaterial({ map: spk, transparent: true, depthWrite: false, depthTest: false })); m.position.copy(p); m.renderOrder = 11; m.t = 0; S1.scene.add(m); fxs.push(m); }
const rm = o => S1.scene.remove(o);
function clearJobs() { q.jobs.forEach(j => { [...j.ms, ...j.es, ...(j.done ? j.xa : [])].forEach(rm); if (!j.done) j.xs.forEach(o => { o.busy = false; }); }); q.jobs = []; lbO.on = lbR.on = false; }
let slotI = 0;
function startJob(r) {
  const free = ions.filter(o => o.el === r.X && !o.busy).sort((a, b) => a.position.z - b.position.z).reverse().slice(0, r.b); if (free.length < r.b) return;
  const row = [.42, -.3, .05, -.6][slotI++ % 4], P = plate.position, j = { ...r, M: q.plate, t: 0, xs: free, ms: [], es: [], xa: [], from: free.map(o => o.position.clone()) };
  const g = Math.min(.44, .8 / Math.max(r.a, r.b)); const at = (s, i, n) => V(P.x + s * .36, P.y + row + (i - (n - 1) / 2) * g, .24);
  j.mp = Array.from({ length: r.a }, (_, i) => at(-1, i, r.a)); j.xp = Array.from({ length: r.b }, (_, i) => at(1, i, r.b)); free.forEach(o => o.busy = true);
  j.mp.forEach(p => { const o = atomB(j.M); o.position.copy(p); o.scale.setScalar(.01); j.ms.push(o); });
  for (let i = 0; i < r.l; i++) { const s = new T.Sprite(eMat); s.scale.setScalar(.27); s.renderOrder = 12; s.visible = false; S1.scene.add(s); j.es.push(s); } q.jobs.push(j);
}
const ease = u => u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2, cam = bench.cam.position, _t = V(0, 0, 0);
function runJob(j, dt) {
  j.t += dt; const t = j.t;
  j.xs.forEach((o, i) => { if (j.done) return; const u = ease(clamp(t / .9, 0, 1)); o.position.lerpVectors(j.from[i], j.xp[i], u); o.position.z += Math.sin(u * Math.PI) * .5; o.scale.setScalar(1); o.face(cam); });
  if (!j.done) j.ms.forEach(o => { o.scale.setScalar(clamp((t - .45) / .35, .01, 1)); o.face(cam); });
  j.es.forEach((s, i) => { const t0 = 1 + i * .07, u = clamp((t - t0) / .62, 0, 1); s.visible = t > .8 && u < 1; const a = j.mp[Math.floor(i / M[j.M].z)], b = j.xp[Math.floor(i / M[j.X].z)], of = (i % M[j.M].z - (M[j.M].z - 1) / 2) * .2; s.position.lerpVectors(a, b, ease(u)); s.position.x += (1 - u) * of; s.position.y += Math.sin(u * Math.PI) * (.2 + .1 * (i % 2)) + (1 - u) * .17; s.position.z = .5; if (u > 0 && !s.k) { s.k = 1; snd.tone(880 + i * 90, .12, .05, 'triangle'); } });
  const T1 = 1.7 + j.l * .07;
  if (!j.done && t > T1) {
    j.done = true; j.ms.forEach((o, i) => { rm(o); const n = addIon(j.M, j.mp[i]); n.v.set(-1.7 - R(), .5 - R(), 1.2); flash(j.mp[i]); }); j.ms = [];
    j.xs.forEach((o, i) => { rm(o); ions.splice(ions.indexOf(o), 1); const a = atomB(j.X); a.position.copy(j.xp[i]); j.xa.push(a); flash(j.xp[i]); });
    q.ions[j.X] -= j.b; q.ions[j.M] = (q.ions[j.M] || 0) + j.a; q.left -= j.a; q.lost += j.a; q.dep[j.X] = (q.dep[j.X] || 0) + j.b; q.e += j.l; q.hist.push([q.e, { ...q.ions }, snap()]); snd.tone(520, .25, .09, 'sine', 780);
    crystal(j.X).tg = clamp(q.dep[j.X] / (q.mode === 'dip' ? q.n0 : 10), 0, 1); ui();
  }
  if (j.done) { const u = clamp((t - T1) / .5, 0, 1); j.xa.forEach(a => { a.scale.setScalar(1 - u * .95); a.position.z = .24 - u * .16; a.face(cam); }); if (u >= 1) { j.xa.forEach(rm); return true; } }
  return false;
}
/* 그래프를 누르면 전자가 그만큼 옮겨 간 순간으로 가서 멈춰요. 아직 안 간 곳은 미리 계산해요 */
const snap = () => ({ plate: q.plate, left: q.left, lost: q.lost, dep: { ...q.dep } }), hbA = holdBar(() => q.mode === 'burn' ? burnGo() : resume());
function eqUi() { const m = mainRx(), P = q.plate, go = m.X && !m.no && q.om !== 'hide' || q.mode === 'dip' && m.X && !m.no || q.lost > 0 && m.X; const n = k => k > 1 ? k : ''; html($('eqs'), q.mode === 'burn' ? `<b>산화·환원</b>2CuO + C → 2Cu + CO<sub>2</sub>` : go ? `<b>산화</b>${P} → ${ionH(P)} + ${n(M[P].z)}e<sup>−</sup><br><b>환원</b>${ionH(m.X)} + ${n(M[m.X].z)}e<sup>−</sup> → ${m.X}` : ''); }
// 이온 줄 세우기: 판에서 녹아 나온 이온은 왼쪽, 처음부터 있던 이온은 오른쪽
function lineUp() { [-1, 1].forEach(sd => { const L = list().filter(k => (k === q.plate ? -1 : 1) === sd).flatMap(k => ions.filter(o => o.el === k && !o.busy)), c = L.length > 12 ? 3 : 2, rows = Math.max(4, Math.ceil(L.length / c)), g = Math.min(.43, (LV - .5) / rows); L.forEach((o, i) => { o.slot = V(sd * (.94 + (i % c) * .37), BY + LV - .3 - Math.floor(i / c) * g, .62); }); }); }
function resume() { if (!q.hold) return; q.hold = 0; hbA(false); q.hist = q.hist.filter(h => h[0] <= q.e); }
function rxAt(e) {
  const H = q.hist, wasE = q.e; clearJobs(); q.hold = 0; let z = H[H.length - 1], I = { ...z[1] }, st = z[2]; for (let n = 0; z[0] < e && n < 60; n++) { const r = nextRx(I, st.left); if (!r) break; I = { ...I, [r.X]: I[r.X] - r.b, [q.plate]: (I[q.plate] || 0) + r.a }; st = { plate: q.plate, left: st.left - r.a, lost: st.lost + r.a, dep: { ...st.dep, [r.X]: (st.dep[r.X] || 0) + r.b } }; z = [z[0] + r.l, I, st]; H.push(z); }
  z = H.reduce((m, h) => Math.abs(h[0] - e) < Math.abs(m[0] - e) ? h : m); st = z[2]; if (st.plate !== q.plate) { q.plate = st.plate; newPlate(); if (q.mode === 'abc') { q.vp = st.plate; $('vm').set(st.plate); } }
  q.ions = { ...z[1] }; q.e = z[0]; q.left = st.left; q.lost = st.lost; q.dep = { ...st.dep }; q.ended = 0; list().forEach(k => { const L = ions.filter(o => o.el === k), n = q.ions[k] || 0; while (L.length > n) { const o = L.pop(); rm(o); ions.splice(ions.indexOf(o), 1); } for (let i = L.length; i < n; i++) addIon(k); });
  for (const k in crys) crys[k].tg = 0; for (const k in q.dep) crystal(k).tg = clamp(q.dep[k] / (q.mode === 'dip' ? q.n0 : 10), 0, 1); if (!q.down) setDown(true); q.hold = 1; hbA(!!remainE()); hint(''); if (wasE !== q.e || !q.hk) ui(); q.hk = 1;
}
function newPlate() { resume(); clearJobs(); for (const k in crys) { crys[k].im.removeFromParent(); crys[k].im.dispose?.(); delete crys[k]; } q.left = q.mode === 'dip' ? Infinity : q.amt; q.lost = 0; q.dep = {}; q.ended = 0; const d = M[q.plate]; plateM.material.color.set(d.c); plateM.material.emissive.set(d.c); plateM.material.roughness = d.rough + .16; plateM.scale.setScalar(1); mkFx(); }
function reset() {
  q.plate = q.mode === 'dip' ? q.pp || 'Cu' : q.vp; newPlate(); ions.splice(0).forEach(rm); q.e = 0; q.swaps = 0; q.ions = {}; list().forEach(k => q.ions[k] = q.mode === 'dip' ? (k === q.sol ? q.n0 : 0) : q.vi[k]);
  list().forEach(k => { for (let i = 0; i < q.ions[k]; i++) addIon(k); }); q.hold = 0; hbA(false); q.hist = [[0, { ...q.ions }, snap()]]; if (q.down) { q.down = false; q.ty = UP; $('dipb').textContent = '금속판 담그기'; S1.view.target.copy(FAR.t); S1.view.size = FAR.s; if (bench.stage === S1) bench.home(true); } mkFx(); ui();
}
function mainRx() { const P = q.plate, L = list().filter(k => k !== P && (q.ions[k] > 0 || q.dep[k])), t = L.filter(k => rank(k) > rank(P)).sort((a, b) => rank(b) - rank(a)); const X = t.find(k => q.ions[k] > 0) || t.pop(); if (X) { const l = lcm(M[P].z, M[X].z); return { X, a: l / M[P].z, b: l / M[X].z, l }; } return { X: L[0] || null, no: true }; }
let fx, fxKey = ''; const n1 = n => n > 1 ? n : '';
function mkFx() { if (q.mode === 'burn') return; const r = mainRx(), P = q.plate, key = [P, r.X, r.no, M[P].z, r.X && M[r.X].z].join(); fxKey = key; const D = M[P], X = M[r.X];
  if (!r.X) { fx = null; $('fx').innerHTML = `<span class="op" style="font-size:18px;padding:0">용액에 다른 금속의 이온이 없어요</span>`; return; }
  const secret = q.mode === 'abc' && q.om === 'hide' && !q.e;
  if (r.no || secret) { fx = formula($('fx'), [{ k: 'm', sym: P, name: '금속판', color: D.line, up: 1 }, '+', { k: 'x', sym: ionH(r.X), name: '용액 속 이온', color: X.line, up: 1 }, '→', `<span style="font-size:18px">${secret ? '담가 보면 알아요' : '반응하지 않아요'}</span>`]); return; }
  fx = formula($('fx'), [{ k: 'm', sym: n1(r.a) + P, name: '녹아요(산화)', color: '#ff9a6b', up: 1 }, '+', { k: 'x', sym: n1(r.b) + ionH(r.X), name: '붙어요(환원)', color: X.line, up: 1 }, '→', { k: 'mi', sym: n1(r.a) + ionH(P), name: '생긴 이온', color: D.line, up: 1 }, '+', { k: 'xm', sym: n1(r.b) + r.X, name: '붙은 금속', color: '#ffd76b', up: 1 }]);
}
function ui() { eqUi();
  if (q.mode === 'burn') return; const P = q.plate, r = mainRx(), key = [P, r.X, r.no, M[P].z, r.X && M[r.X].z].join(); if (key !== fxKey || (q.mode === 'abc' && q.e && !fx?.full)) { mkFx(); if (fx) fx.full = !!q.e; }
  const L = list(), tot = L.reduce((s, k) => s + q.ions[k], 0), show = L.filter(k => q.mode === 'abc' || q.ions[k] || k === P || k === q.sol);
  html($('ions'), show.map(i => `<button type="button" data-i="${i}" aria-pressed="${!q.off[i]}" style="--k:${M[i].ion}"><i></i><span>${ionH(i)}</span><b>${q.ions[i]}</b></button>`).join('') + `<button type="button" data-i="tot" aria-pressed="${!q.off.tot}" style="--k:#c77700"><i></i>전체<b>${tot}</b></button>`);
  html($('r_e'), `${q.e}개`); const dm = Object.entries(q.dep).reduce((s, [k, n]) => s + n * M[k].m, 0) - q.lost * M[P].m;
  if (q.mode === 'dip') { $('r_ml').textContent = '금속판의 질량'; html($('r_m'), !q.e ? '그대로' : dm > 0 ? '▲ 무거워져요' : '▼ 가벼워져요'); } else { $('r_ml').textContent = '판에 남은 ' + P; html($('r_m'), q.left === Infinity ? '충분해요' : q.left + '개'); }
  const nm = q.mode === 'dip' ? k => M[k].ko : k => k, go = !!remainE(), any = q.lost > 0 || q.jobs.length, main = r.X;
  const iga = s => /[아연구리]$/.test(s) || s === '구리' ? s : s, J = (w, a, b) => { const c = w.charCodeAt(w.length - 1); if (c >= 0xac00) return w + ((c - 0xac00) % 28 ? a : b); return w + b; };
  if (!q.down && !any) { html($('say'), `${J(nm(P), '을', '를')} ${main ? ionH(main) + ' 용액' : '용액'}에 담가 보세요.`); html($('why'), q.mode === 'dip' ? `<li>용액에는 ${ionH(q.sol)}이 ${q.n0}개 있어요.</li><li>전자를 더 잘 내놓는 금속일수록 <b>반응성이 커요</b>.</li>` : `<li>판이 녹으면 판의 금속이 용액 속 금속보다 반응성이 큰 거예요.</li><li>아무 일도 없으면 그 반대예요.</li>`); }
  else if (go && q.down) { html($('say'), `${J(nm(P), '이', '가')} 전자를 잃고 녹아요. ${ionH(main)}은 전자를 얻어 판에 붙어요.`); html($('why'), `<li><b>산화</b> ${P} → ${ionH(P)} + ${n1(M[P].z)}e<sup>−</sup></li><li><b>환원</b> ${ionH(main)} + ${n1(M[main].z)}e<sup>−</sup> → ${main}</li><li>${r.a}개가 녹을 때 ${r.b}개가 붙어서 전체 이온 수는 ${r.a === r.b ? '그대로예요' : r.a < r.b ? '줄어들어요' : '늘어나요'}.</li>`); }
  else if (go) { html($('say'), '판을 꺼내서 반응이 멈췄어요. 붙은 금속을 돌려 보세요.'); html($('why'), `<li>${main ? nm(main) : ''} 원자가 판에 붙어 있어요. 다시 담그면 이어서 반응해요.</li>`); }
  else if (any) { html($('say'), q.left < 1 ? `${P} 판이 다 녹았어요.` : `반응이 끝났어요. 전자를 받을 이온이 ${list().some(k => rank(k) > rank(P) && q.ions[k] > 0) ? '모자라요' : '없어요'}.`); html($('why'), `<li>전자 ${q.e}개가 옮겨 갔어요. 잃은 전자 수와 얻은 전자 수는 <b>늘 같아요</b>.</li>${q.mode === 'dip' && P === 'Cu' ? '<li>용액이 파란색으로 변한 건 구리 이온이 생겼기 때문이에요.</li>' : q.mode === 'dip' && q.sol === 'Cu' ? '<li>구리 이온이 사라져 파란색이 없어졌어요.</li>' : ''}`); }
  else { html($('say'), P === main || !main ? '같은 금속끼리라 아무 변화가 없어요.' : `아무 일도 일어나지 않아요. ${J(nm(P), '은', '는')} ${nm(main)}보다 전자를 내놓기 어려워요.`); html($('why'), main && P !== main ? `<li>반응성은 <b>${main} &gt; ${P}</b>예요.</li><li>짝을 바꿔 ${main} 판을 ${ionH(P)} 용액에 담그면 어떻게 될까요?</li>` : '<li>다른 금속판으로 바꿔 보세요.</li>'); }
  table(); $('n0v').textContent = q.n0 + '개'; html(lbP.e, q.mode === 'dip' ? `${nm(P)}판 (${P})` : `금속 ${P}`);
}
function table() { if (q.mode !== 'dip') return; html($('rt'), `<tr><th></th>${REAL.map(k => `<th>${ionH(k)}</th>`).join('')}</tr>` + REAL.map(p => `<tr><th>${p}</th>${REAL.map(s => { const v = q.tried[p + s], now = p === q.plate && s === q.sol; return `<td class="${v || ''}${now ? ' now' : ''}">${v ? v === 'o' ? '반응' : '없음' : ''}</td>`; }).join('')}</tr>`).join('')); const n = Object.keys(q.tried).length, o = REAL.map(p => REAL.filter(s => q.tried[p + s] === 'o').length); html($('rtn'), n < 6 ? `담가 본 짝이 표에 채워져요. ${n}칸 채웠어요.` : `반응한 칸은 ${REAL.map((p, i) => `${p} ${o[i]}칸`).join(', ')}이에요. 칸이 많은 금속일수록 반응성이 커요.`); }
const tdA = todo($('todoA')), tdB = todo($('todoB')), tdC = todo($('todoC'));
const nice = v => v <= 24 ? 1 : v <= 48 ? 2 : 5;
const g1 = plot($('graph'), () => { const xm = Math.max(6, q.e + remainE()), xs = nice(xm), L = list(), tm = Math.max(6, ...q.hist.map(h => L.reduce((s, k) => s + h[1][k], 0))), ys = nice(tm); return { x: [0, Math.ceil(xm / xs) * xs, xs], y: [0, tm * 1.03, ys], top: 50, cur: q.hold ? q.e : null, xl: '옮겨 간 전자 수', yl: '이온 수(개)', series: [...(q.off.tot ? [] : [{ name: '전체', color: '#ffc552', dash: [7, 4], pts: q.hist.map(h => [h[0], L.reduce((s, k) => s + h[1][k], 0)]) }]), ...L.filter(k => !q.off[k] && q.hist.some(h => h[1][k])).map(k => ({ name: UNI(k), color: M[k].line, pts: q.hist.map(h => [h[0], h[1][k]]) }))] }; }, rxAt);
q.ty = UP; plate.position.y = UP;
S1.tick = dt => {
  const y0 = plate.position.y; plate.position.y = damp(y0, q.ty, q.hand ? 22 : 5, dt); const vy = (plate.position.y - y0) / Math.max(dt, .001); plate.rotation.z = damp(plate.rotation.z, clamp(vy * .008, -.05, .05), 6, dt);
  { const nw = bench.view.clientWidth < 520; lbP.pos.set(nw ? 1.5 : 1.12, nw ? Math.min(plate.position.y + PH / 2 + .1, BY + LV + .75) : plate.position.y + PH / 2 + .95, nw ? .6 : 0); }
  const wet = plate.position.y < DN + .25; if (wet && q.down) { q.dipT = (q.dipT || 0) + dt; const act = q.jobs.filter(j => !j.done).length, last = q.jobs[q.jobs.length - 1]; if (!q.hold && act < 2 && (!last || last.t > 1.15) && q.dipT > .5) { const I = { ...q.ions }; let L = q.left; q.jobs.forEach(j => { if (!j.done) { I[j.X] -= j.b; L -= j.a; } }); const r = nextRx(I, L); if (r) { startJob(r); if (q.lost === 0 && q.jobs.length === 1) ui(); } }
    if (q.dipT > 2.6 && !q.ended && !remainE() && !q.jobs.length) { q.ended = 1; if (q.mode === 'dip') { q.tried[q.plate + q.sol] = q.lost ? 'o' : 'x'; const X = q.sol; if (q.lost) { tdA.ok('react'); if ((q.dep[X] || 0) * M[X].m < q.lost * M[q.plate].m) tdA.ok('light'); } else if (q.plate !== q.sol) tdA.ok('none'); } ui(); } }
  const j0 = q.jobs.find(j => !j.done && j.t > .3); if (j0) { const nr = innerWidth <= 820, x = nr ? 1.05 : 1.5; lbO.set(innerWidth < 360 ? '산화' : nr ? '산화: 전자 잃음' : '산화: 전자를 잃어요'); lbR.set(innerWidth < 360 ? '환원' : nr ? '환원: 전자 얻음' : '환원: 전자를 얻어요'); lbO.on = lbR.on = true; lbO.pos.set(-x - (nr ? .35 : 0), plate.position.y + PH / 2 + .32, .3); lbR.pos.set(x, plate.position.y + PH / 2 + .32, .3); } else if (!q.jobs.length) lbO.on = lbR.on = false; lbP.on = !lbR.on;
  if (!wet && q.jobs.some(j => !j.done && j.t < .9)) clearJobs();
  for (let i = q.jobs.length - 1; i >= 0; i--) if (runJob(q.jobs[i], dt * 1.05)) { q.jobs.splice(i, 1); if (!q.jobs.length) ui(); }
  for (const k in crys) growC(crys[k], dt);
  const cap = q.mode === 'dip' ? 16 : q.amt, er = Math.min(1, q.lost / (cap === Infinity ? 14 : cap)), k = cap !== Infinity && q.mode === 'abc' ? 1 - er * .995 : 1 - er * .16; plateM.scale.x = damp(plateM.scale.x, k, 3, dt); plateM.scale.z = damp(plateM.scale.z, 1 - er * .4, 3, dt); plateM.visible = plateM.scale.x > .02; plateM.material.roughness = M[q.plate].rough + .16 + er * .3;
  for (let i = fxs.length - 1; i >= 0; i--) { const m = fxs[i]; m.t += dt; const u = m.t / .45; m.scale.setScalar(.5 + u); m.material.opacity = 1 - u; if (u >= 1) { rm(m); m.material.dispose(); fxs.splice(i, 1); } }
  // 용액 색: 이온 비율에 따라
  const c = _c.setRGB(0, 0, 0); let tot = 0, o = 0; list().forEach(k => { const n = q.ions[k], w = n * (k === 'Cu' ? 2.2 : 1); if (!n) return; tot += w; c.add(_d.set(M[k].sol[0]).multiplyScalar(w)); o += M[k].sol[1] * w; }); if (tot) { c.multiplyScalar(1 / tot); o /= tot; } else { c.set('#dfeef6'); o = .14; } if (q.mode === 'dip') { const cu = q.ions.Cu / Math.max(q.n0, 1); o = Math.max(o * (cu ? .55 + .45 * Math.min(1, cu * 1.6) : 1), .14); }
  solC.lerp(c, 1 - Math.exp(-2.5 * dt)); solO = damp(solO, o, 2.5, dt); liq.tint(solC, solO); glow.color.copy(solC); glow.intensity = 4 + 26 * solO; const imm = clamp((BY + LV - (plate.position.y - PH / 2)) / PH, 0, 1); liq.set(BY, LV + imm * .06);
  lineUp();
  for (const a of ions) { if (a.busy) continue; a.position.lerp(a.slot, 1 - Math.exp(-4 * dt)); a.scale.setScalar(damp(a.scale.x, .76, 6, dt)); a.face(cam); }
  if (fx) { const r = mainRx(), X = r.X, T0 = Math.max(6, q.mode === 'dip' ? q.n0 : 10); if (X) fx.set({ m: { t: r.no ? '' : `${q.lost}개`, n: r.no ? .5 : q.lost / T0, v: q.lost, q: .5 }, x: { t: `${q.ions[X]}개`, n: q.ions[X] / T0, v: q.ions[X], q: .5 }, mi: { t: `${q.ions[q.plate]}개`, n: q.ions[q.plate] / T0, v: q.ions[q.plate], q: .5 }, xm: { t: `${q.dep[X] || 0}개`, n: (q.dep[X] || 0) / T0, v: q.dep[X] || 0, q: .5 } }, dt); }
  g1();
};
const _c = new T.Color(), _d = new T.Color();
seg('metal', v => { q.pp = v; reset(); }); seg('sol', v => { q.sol = v; reset(); }); $('n0').oninput = () => { q.n0 = +$('n0').value; reset(); };
$('dipb').onclick = () => { resume(); setDown(!q.down); }; $('again').onclick = reset; $('ions').onclick = e => { const b = e.target.closest('button'); if (b) { q.off[b.dataset.i] = !q.off[b.dataset.i]; ui(); } };
// 가상 금속
const abUi = () => html($('ab'), ['A', 'B', 'C'].map(k => `<span style="color:${M[k].ion}">${k}</span><button type="button" class="chg" data-c="${k}" aria-label="${k} 이온의 전하 바꾸기">${ionH(k)}</button><span class="stp"><button type="button" data-k="${k}" data-d="-1" aria-label="${k} 이온 줄이기">−</button><output>${q.vi[k]}</output><button type="button" data-k="${k}" data-d="1" aria-label="${k} 이온 늘리기">+</button></span>`).join(''));
$('ab').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.c) M[b.dataset.c].z = M[b.dataset.c].z % 3 + 1; else q.vi[b.dataset.k] = clamp(q.vi[b.dataset.k] + +b.dataset.d, 0, 9); abUi(); reset(); };
seg('vm', v => { q.vp = q.plate = v; if (q.e || q.ended) { q.swaps++; if (q.swaps >= 2) tdB.ok('swap'); } newPlate(); if (q.down) { q.dipT = -.6; plate.position.y = UP; } ui(); });
seg('amt', v => { q.amt = v === 'inf' ? Infinity : +v; newPlate(); ui(); });
$('ord').innerHTML = ORD.map(o => `<option value="${o}">${[...o].join(' > ')}</option>`).join('');
const om = v => { q.om = v; $('gr').hidden = v !== 'hide'; $('gn').textContent = v === 'hide' ? '금속판과 용액을 바꿔 가며 알아낸 순서를 골라 보세요.' : '고른 순서대로 반응해요.'; if (v === 'hide') q.order = ORD[Math.floor(R() * 6)]; else q.order = $('ord').value; reset(); };
seg('om', om); $('ord').onchange = () => { if (q.om === 'set') { q.order = $('ord').value; reset(); } };
$('guess').onclick = () => { const ok = $('ord').value === q.order; $('gn').textContent = ok ? `맞아요. 반응성은 ${[...q.order].join(' > ')}예요.` : '아직 아니에요. 반응하지 않은 짝을 다시 떠올려 보세요.'; if (ok) tdB.ok('guess'); }; $('newq').onclick = () => om('hide');

/* ================= 3. 산소 떼어 내기 ================= */
const S3 = bench.newStage({ target: [.1, 2.75, 0], dir: [.06, .13, 1], size: [7.4, 5.6], az: .7 }); if (bench.view.clientWidth < 520) { S3.view.target.y = 3.15; S3.view.size = [7.4, 6.4]; }
const b = { x: .45, tx: .45, T: 0, p: 0, gas: 0, t: 0, hist: [] }, HOT = -1.75, N = 6;
let lamp, flames = [], fl, grains, lime, bub = [], units = [];
{
  const st = S3.scene; st.add(mesh(rbox(8.4, .24, 3.4, .1), mat.wood(), [.1, .12, 0]));
  st.add(mesh(cyl(.08, 5.2, 20), mat.steel(), [-3.15, 2.7, -.75]), mesh(rbox(1.5, .16, 1.2, .06), mat.dark(), [-3.1, .3, -.8])); const cl = mesh(cyl(.06, 1.0, 14), mat.steel(), [-2.95, 3.32, -.38]); cl.rotation.x = Math.PI / 2; st.add(cl); st.add(mesh(rbox(.3, .36, .3, .06), mat.dark(), [-3.15, 3.32, -.75]));
  // 시험관
  const tu = new T.Group(); tu.position.set(-.95, 3.2, 0); tu.rotation.z = -Math.PI / 2 - .1; st.add(tu); const L = 3.0, r = .34, pr = [[0, -L / 2]]; for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pr.push([Math.sin(a) * r, -L / 2 + r - Math.cos(a) * r]); } pr.push([r, L / 2 - .06], [r + .06, L / 2]);
  const gl = new T.Mesh(new T.LatheGeometry(pr.map(p => new T.Vector2(...p)), 48), mat.glass('#eaf6f8', .24)); gl.renderOrder = 6; tu.add(gl); const ck = mesh(cyl(.35, .42, 32, .28), mat.rubber('#8a4a2c'), [0, L / 2 + .02, 0]); ck.rotation.z = Math.PI; tu.add(ck); const jaw = mesh(new T.TorusGeometry(.38, .07, 12, 36), mat.dark(), [0, -.3, 0]); jaw.rotation.x = Math.PI / 2; jaw.position.y = -1.15 + .0; tu.add(jaw); jaw.visible = false;
  // 가루
  const G = 700; grains = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: .5, metalness: .25, flatShading: true }), G); grains.d = []; for (let i = 0; i < G; i++) { const u = (R() + R()) / 2, x = -2.25 + u * 1.7, w = Math.sin(clamp(u, .06, .94) * Math.PI), a = (R() - .5) * 1.9, d = Math.sqrt(R()) * .29, cy = 3.2 - (x + .95) * .1; const yy = -Math.cos(a) * d - (.29 - d) * .3; const pos = V(x, cy + Math.min(-.02 + w * .06, yy), Math.sin(a) * d); _m.compose(pos, _q.setFromAxisAngle(V(R(), R(), R()).normalize(), R() * 6), _s.setScalar(.03 + R() * .035)); grains.setMatrixAt(i, _m); grains.setColorAt(i, _c.set('#17191b')); grains.d.push(Math.abs(x - HOT) * .55 + R() * .35); } grains.dm = Math.max(...grains.d); st.add(grains);
  // 유리관과 석회수
  const pipe = new T.Mesh(tube(curve([[.5, 3.04, 0], [1.3, 2.98, 0], [2.2, 2.92, 0], [2.62, 2.72, 0], [2.72, 2.2, 0], [2.72, .72, 0]], .5), .07, 80, 14), mat.glass('#dff2f7', .5)); pipe.renderOrder = 3; st.add(pipe);
  const bk = glassware(.95, 1.85, { lip: .07 }); bk.position.set(2.72, .24, 0); st.add(bk); lime = liquid(.9, '#d6eef8', .28); lime.position.set(2.72, 0, 0); lime.set(.32, 1.2); st.add(lime);
  for (let i = 0; i < 16; i++) { const m = mesh(new T.SphereGeometry(.07, 16, 12), mat.glass('#ffffff', .7), [2.72, .7, 0], false); m.visible = false; m.k = i / 16; m.renderOrder = 7; st.add(m); bub.push(m); }
  // 알코올램프
  lamp = new T.Group(); lamp.position.set(b.x, .24, 0); st.add(lamp); lamp.add(new T.Mesh(new T.LatheGeometry([[0, .02], [.62, .02], [.72, .2], [.66, .5], [.3, .82], [.22, .9], [.22, 1.02]].map(p => new T.Vector2(...p)), 48), mat.glass('#e6f5f9', .32))); const al = mesh(new T.LatheGeometry([[0, .06], [.58, .06], [.66, .2], [.62, .44], [0, .44]].map(p => new T.Vector2(...p)), 48), new T.MeshPhysicalMaterial({ color: '#b79cf0', transparent: true, opacity: .5, roughness: .1, depthWrite: false }), null, false); lamp.add(al); lamp.add(mesh(cyl(.25, .16, 32), mat.brass(), [0, 1.06, 0]), mesh(cyl(.07, .7, 16), mat.white(), [0, .85, 0]), mesh(cyl(.08, .16, 16), mat.dark(), [0, 1.2, 0]));
  const ft = (c0, c1, c2) => tex(128, 256, (x, w, h) => { const d = x.createImageData(w, h), A = new T.Color(c0), B = new T.Color(c1), C = new T.Color(c2), k = new T.Color(); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = 1 - j / h, u = (i / w - .5) * 2, wd = .78 * Math.sqrt(Math.max(0, 1 - v)) * Math.min(1, Math.pow(v * 3.2 + .12, .6)), e = clamp(1 - Math.abs(u) / Math.max(.001, wd), 0, 1), a = Math.pow(e, .75) * clamp((1 - v) * 3, 0, 1); k.copy(C).lerp(B, clamp(e * 1.6, 0, 1)).lerp(A, clamp(e * 1.7 - .7, 0, 1) * clamp(1.2 - v, 0, 1)); const o = (j * w + i) * 4; k.convertLinearToSRGB(); d.data[o] = k.r * 255; d.data[o + 1] = k.g * 255; d.data[o + 2] = k.b * 255; d.data[o + 3] = a * 255; } x.putImageData(d, 0, 0); });
  [[ft('#fff7d0', '#ffb02e', '#ff5a14'), 1.0, 1.75, .95], [ft('#fffbe8', '#ffd76b', '#ff9a2e'), .55, 1.1, .9], [ft('#bfe0ff', '#4a8dff', '#2b4fff'), .62, .55, .7]].forEach(([t, w, h, o]) => { const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: o, toneMapped: false })); s.center.set(.5, .06); s.position.set(0, 1.22, 0); s.w = w; s.h = h; s.renderOrder = 5; lamp.add(s); flames.push(s); });
  fl = new T.PointLight('#ff9a3c', 16, 8, 2); fl.position.y = 2.0; lamp.add(fl);
  const hit = new T.Mesh(new T.CylinderGeometry(.9, .9, 2.9, 12), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = 1.4; lamp.add(hit); let gx = 0; const px = r => { const p = onPlane(r, V(0, 0, 1), V(0, 0, 0)); return p ? p.x : null; };
  S3.drag(hit, { start(r) { gx = lamp.position.x - (px(r) ?? 0); hint(''); }, move(r) { const x = px(r); if (x !== null) b.tx = clamp(x + gx, -2.5, 1.0); }, end() { if (Math.abs(b.tx - HOT) < .6) b.tx = HOT; fireT(); } });
  // 확대해서 본 입자: Cu O C O Cu 세 묶음
  const ball = (k, c, t, r, fg) => { const o = ionBall('x' + k, c, t, r, fg); st.add(o); return o; };
  for (let i = 0; i < 3; i++) { const cx = -2.35 + i * 2.35, y = 4.72; units.push({ cx, y, cu: [ball('Cu', '#e0793c', 'Cu', .27), ball('Cu', '#e0793c', 'Cu', .27)], o: [ball('O', '#e6392c', 'O', .22), ball('O', '#e6392c', 'O', .22)], c: ball('C', '#39444a', 'C', .23) }); }
}
const l1 = S3.label('확대해서 본 입자'), l2 = S3.label('산화 구리(II) + 탄소'), l5 = S3.label('석회수'); l1.pos.set(0, 5.6, 0); l2.pos.set(-1.5, 2.62, .5); l5.pos.set(2.72, .14, 1.1); if (bench.view.clientWidth < 520) { l1.on = false; l5.pos.y = .62; }
const fireT = () => { $('fire').textContent = Math.abs(b.tx - HOT) < .6 ? '불 치우기' : '알코올램프로 가열하기'; };
$('fire').onclick = () => { if (b.hold) burnGo(); b.tx = Math.abs(b.tx - HOT) < .6 ? .45 : HOT; hint(''); fireT(); }; const bReset = () => { Object.assign(b, { tx: .45, T: 0, p: 0, gas: 0, t: 0, hist: [[0, 0, 0]], hold: 0, ok: 0 }), hbA(false); fireT(); }; $('bagain').onclick = bReset;
const COL = { cuo: '#c9a08a', c: '#9fb2b9', cu: '#ff9a5c', co2: '#8fd0ff' };
function mkFxB() { fx = formula($('fx'), [{ k: 'a', sym: sup('2CuO'), name: '산소 잃음(환원)', color: COL.cuo, up: 1 }, '+', { k: 'b', sym: 'C', name: '산소 얻음(산화)', color: COL.c, up: 1 }, '→', { k: 'c', sym: '2Cu', name: '구리', color: COL.cu, up: 1 }, '+', { k: 'd', sym: sup('CO_2'), name: '이산화 탄소', color: COL.co2, up: 1 }]); }
const step3 = (st, near, dt) => { st.T = damp(st.T, near, near > st.T ? .7 : .5, dt); st.rate = st.p < 1 ? clamp((st.T - .45) / .4, 0, 1) : 0; st.p = Math.min(1, st.p + st.rate * dt / 11); };
function burnGo() { b.hold = 0; hbA(false); b.hist = b.hist.filter(h => h[0] <= b.t); }
function burnAt(t) { const H = b.hist, z0 = H[H.length - 1], st = { T: z0[2] ?? b.T, p: z0[1], t: z0[0] }; for (let n = 0; st.t < t && st.p < 1 && n < 900; n++) { step3(st, 1, 1 / 30); st.t += 1 / 30; if (n % 7 === 6 || st.p >= 1) H.push([st.t, st.p, st.T]); } const z = H.reduce((m, h) => Math.abs(h[0] - t) < Math.abs(m[0] - t) ? h : m); b.t = z[0]; b.p = z[1]; b.T = z[2] ?? b.T; b.x = b.tx = HOT; b.hold = 1; fireT(); hint(''); hbA(b.p < 1); }
const g3 = plot($('graph'), () => { const xm = Math.max(14, Math.ceil(b.t / 2) * 2), ln = f => b.hist.map(h => [h[0], f(h[1])]); return { x: [0, xm, xm > 16 ? 2 : 1], y: [0, 6.15, 1], top: 50, cur: b.hold ? b.t : null, xl: '가열한 시간(초)', yl: '입자 수(개)', series: [{ name: 'CuO', color: COL.cuo, pts: ln(p => 6 * (1 - p)) }, { name: 'C', color: COL.c, pts: ln(p => 3 * (1 - p)), dash: [7, 4] }, { name: 'Cu', color: COL.cu, pts: ln(p => 6 * p) }, { name: 'CO₂', color: COL.co2, pts: ln(p => 3 * p), dash: [7, 4] }] }; }, burnAt);
let tb = 0; const blk = new T.Color('#17191b'), cop = new T.Color('#d8703a'), hotC = new T.Color('#ff5a1c');
S3.tick = dt => {
  tb += dt; b.x = damp(b.x, b.tx, 6, dt); lamp.position.x = b.x; const near = clamp(1 - Math.abs(b.x - HOT) / .8, 0, 1); const p0 = b.p; if (!b.hold) step3(b, near, dt); const rate = b.hold ? 0 : b.rate;
  if (!b.hold && near > .5 && b.p < 1) { b.t += dt; const h = b.hist[b.hist.length - 1]; if (!h || b.t - h[0] > .25 || b.p === 1) b.hist.push([b.t, b.p, b.T]); }
  const fk = 1 + Math.sin(tb * 13) * .05 + Math.sin(tb * 23.7) * .04; flames.forEach((s, i) => { s.scale.set(s.w * (1 + Math.sin(tb * 17 + i) * .04), s.h * (i === 2 ? 1 : fk) * (1 - near * .12), 1); s.position.x = Math.sin(tb * 7 + i) * .015; }); fl.intensity = 17 * fk;
  if (p0 !== b.p || b.lastT !== Math.round(b.T * 60)) { b.lastT = Math.round(b.T * 60); for (let i = 0; i < grains.count; i++) { const k = clamp((b.p * 1.12 - grains.d[i] / grains.dm) * 7, 0, 1), hot = clamp(b.T * 1.3 - grains.d[i] / grains.dm * .9, 0, 1); grains.setColorAt(i, _c.copy(blk).lerp(cop, k).lerp(hotC, hot * .45)); } grains.instanceColor.needsUpdate = true; }
  units.forEach((u, i) => { const k = clamp(b.p * 3.001 - i, 0, 1), a = ease(clamp(k / .55, 0, 1)), z = ease(clamp((k - .55) / .45, 0, 1)), bob = Math.sin(tb * 1.6 + i) * .04, jit = b.T * .018; const J = () => (R() - .5) * jit;
    [-1, 1].forEach((s, n) => { u.cu[n].position.set(u.cx + s * (.86 + a * .02), u.y + bob - a * .12 + J(), J()); u.o[n].position.set(u.cx + s * (.5 - a * .14) + z * 1.2, u.y + bob + z * .75 + J(), .05 + a * .06); }); u.c.position.set(u.cx + z * 1.2, u.y + bob + z * .75, .12); const sc = 1 - z * .99; [...u.o, u.c].forEach(o => { o.scale.setScalar(Math.max(.01, sc)); o.visible = sc > .03; o.face(cam); }); u.cu.forEach(o => o.face(cam)); });
  b.gas = damp(b.gas, rate, 2, dt); const milk = clamp((b.p - .08) * 1.35, 0, 1); lime.tint(_c.set('#d6eef8').lerp(_d.set('#ffffff'), milk), .26 + milk * .6);
  bub.forEach((m, i) => { m.k += dt * .62; if (m.k > 1) { m.k -= 1; m.a = (R() - .5) * .5; m.on = b.gas > R() * .6 + .1; if (m.on && i % 3 === 0) snd.tone(500 + R() * 300, .07, .05, 'sine', 900); } m.visible = !!m.on; m.position.set(2.72 + (m.a || 0) * m.k + Math.sin(tb * 9 + i) * .03, .72 + m.k * .78, Math.cos(tb * 5 + i) * .08); m.scale.setScalar(.6 + m.k * .8); });
  if (b.p >= 1 && !b.ok) { b.ok = 1; tdC.ok('cu'); } if (milk > .85) tdC.ok('lime');
  const n = Math.floor(b.p * 3 + .001), P = b.p, on = near > .5;
  html($('b_p'), P < .02 ? '검은색' : P < 1 ? '붉은색으로 변하는 중' : '붉은 구리'); html($('b_l'), milk < .1 ? '맑아요' : milk < .85 ? '흐려지는 중' : '뿌옇게 흐려졌어요');
  if (P >= 1) { html($('say'), '검은 산화 구리가 모두 붉은 구리로 바뀌었어요.'); html($('why'), '<li>산화 구리(II)는 산소를 <b>잃어</b> 구리로 <b>환원</b>됐어요.</li><li>탄소는 산소를 <b>얻어</b> 이산화 탄소로 <b>산화</b>됐어요. 둘은 늘 함께 일어나요.</li>'); }
  else if (P > .02) { html($('say'), '탄소가 산화 구리에서 산소를 떼어 가요.'); html($('why'), '<li>탄소 1개가 산소 2개를 데려가 이산화 탄소가 돼요.</li><li>나온 기체가 유리관을 지나 석회수를 흐리게 만들어요.</li>'); }
  else { html($('say'), on ? '가루가 뜨거워지고 있어요.' : '램프를 끌어 검은 가루 아래에 놓아 보세요.'); html($('why'), '<li>시험관에는 산화 구리(II)와 탄소를 섞은 검은 가루가 들어 있어요.</li><li>유리관 끝은 맑은 석회수에 담겨 있어요.</li>'); }
  if (fx) fx.set({ a: { t: `${6 - 2 * n}개`, n: 1 - n / 3, v: 6 - 2 * n, q: .5 }, b: { t: `${3 - n}개`, n: (1 - n / 3) * .6, v: 3 - n, q: .5 }, c: { t: `${2 * n}개`, n: n / 3, v: 2 * n, q: .5 }, d: { t: `${n}개`, n: n / 3 * .6, v: n, q: .5 } }, dt);
  g3();
};

/* ---------- 탭·키보드 ---------- */
const HT = { dip: '초록 손잡이를 잡고 아래로 내려 보세요', abc: '어떤 금속이 반응성이 클까요? 담가서 알아내요', burn: '램프를 끌어 시험관 아래에 놓아 보세요' };
function go(t) {
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); document.querySelectorAll('[data-p]').forEach(p => p.hidden = !p.dataset.p.split(' ').includes(t)); $('say')._h = $('why')._h = null; const was = q.mode; q.mode = t; hbA(t === 'burn' ? b.hold && b.p < 1 : q.hold && t === was); bench.show(t === 'burn' ? S3 : S1); hint(HT[t]); if (t === 'burn') { eqUi(); mkFxB(); } else if (t !== was || !ions.length) reset(); history.replaceState(null, '', '#t-' + t);
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
bench.cv.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); bench.stage === S1 ? $('dipb').click() : $('fire').click(); } });
chrome(app, bench); document.body.dataset.level = '고'; /* 산화·환원 실험은 고등학교 내용 */ abUi(); q.order = ORD[Math.floor(R() * 6)]; $('gn').textContent = '금속판과 용액을 바꿔 가며 알아낸 순서를 골라 보세요.'; bReset(); const h0 = location.hash.slice(3); go(HT[h0] ? h0 : 'dip');
if (bench.stage === S1 && q.mode === 'dip' && !matchMedia('(prefers-reduced-motion:reduce)').matches) { bench.intro([2.3, 5.1, 3.3], [0, 4.5, 0], 3.4); hint(''); setTimeout(() => { if (!q.down) hint(HT.dip); }, 3600); }
window.__lab = { bench, q, b, ions, S1, S3, remainE, M };
