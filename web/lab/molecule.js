// 분자 만들기 실험실: 전자쌍 반발로 분자 모양이 잡히고, 전기음성도 차이로 극성이 정해져요 (완자 화학 II-1-02, II-2-01·02)
import { finQ } from './cosmos-q.js';
import { MOLS, EN, byId, dipoles, angle } from './molecule-data.js';
import { T, $, V, clamp, createBench, chrome, todo, html, snd, arrow3 } from './bench.js';
const app = $('app'), bench = createBench(app), S = bench.newStage({ target: [0, 2.62, 0], dir: [0, .16, 1], size: [4.5, 4.2], az: .9 }), sc = S.scene;
S.key.intensity = 520; sc.environmentIntensity = 1.15;
const RAD = { H: .3, Be: .42, B: .42, C: .44, N: .42, O: .4, F: .36, Cl: .58 };
const COL = { H: '#f4f4f4', C: '#2e2e32', N: '#3f6dff', O: '#e8362d', F: '#9ed84a', Cl: '#2fbf4a', B: '#ffa14a', Be: '#a37bd8' };
const ball = new T.SphereGeometry(1, 32, 22), cylG = new T.CylinderGeometry(1, 1, 1, 14);
const atomM = {}; for (const k in COL) atomM[k] = new T.MeshStandardMaterial({ color: COL[k], roughness: .34, metalness: 0 });
const bondM = new T.MeshStandardMaterial({ color: '#cfd8dc', roughness: .4 });
const bpM = new T.MeshBasicMaterial({ color: '#6cd0ff', transparent: true, opacity: .75, depthWrite: false }), lpM = new T.MeshBasicMaterial({ color: '#ff6fb1', transparent: true, opacity: .42, depthWrite: false });
const dotM = new T.MeshBasicMaterial({ color: '#ffe14a' });
const symT = {}; const sym = el => symT[el] || (symT[el] = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = '800 76px "Noto Sans KR",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 9; x.strokeStyle = 'rgba(0,0,0,.55)'; x.strokeText(el, 64, 70); x.fillStyle = el === 'H' || el === 'F' ? '#10222a' : '#fff'; x.strokeStyle = el === 'H' || el === 'F' ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.55)'; x.strokeText(el, 64, 70); x.fillText(el, 64, 70); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false }); })());
const G = new T.Group(), M = new T.Group(); G.position.set(0, 2.1, 0); G.add(M); sc.add(G);
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const dv = a => V(a[0], a[1], a[2]);
const perp = d => { const p = new T.Vector3().crossVectors(d, Z); if (p.length() < .2) p.crossVectors(d, Y); p.normalize(); if (p.y > .01 || (Math.abs(p.y) <= .01 && p.x < 0)) p.negate(); return p; };
const sub = n => String(n).replace(/\d/g, c => '₀₁₂₃₄₅₆₇₈₉'[c]);

let cur = null, since = 9, anim = { on: false, t: 1, press: false }, tools = { lobe: true, ang: false, dip: false }, seen = {}, dipSeen = {}, built = [];
const td = todo($('todoA')); finQ($('todoA'), td, 'fin');

function clear() { while (M.children.length) { const o = M.children.pop(); o.traverse(c => { c.geometry && c.geometry !== ball && c.geometry !== cylG && c.geometry.dispose(); }); } S.labels.forEach(l => l.e.remove()); S.labels.length = 0; }
function load(m) {
  clear(); const dirs = [...m.lig.map(l => dv(l[2])), ...m.lp.map(dv)];
  const L = m.lig.map(l => (RAD[m.center] + RAD[l[0]]) * 1.62);
  // 처음 모습: 전자쌍 방향이 한쪽으로 몰려 있다가 서로 밀어내며 퍼져요
  const clump = V(-.25, .9, .35).normalize(), start = dirs.map((d, i) => d.clone().multiplyScalar(.28).add(clump).addScaledVector(perp(clump), (i - dirs.length / 2) * .12).normalize());
  const c = { m, dirs, start, L, atoms: [], bonds: [], lens: [], lobes: [], arrows: [], pushes: [], dips: [], dots: [], labs: [] };
  const mk = (el, r) => { const o = new T.Mesh(ball, atomM[el]); o.scale.setScalar(r); o.castShadow = true; M.add(o); return o; };
  c.center = mk(m.center, RAD[m.center]); m.lig.forEach(l => c.atoms.push(mk(l[0], RAD[l[0]]))); c.syms = [m.center, ...m.lig.map(l => l[0])].map(el => { const y = new T.Sprite(sym(el)); y.renderOrder = 20; y.scale.setScalar(Math.max(.55, RAD[el] * 1.5)); M.add(y); return y; });
  m.lig.forEach((l, i) => { const bs = []; for (let k = 0; k < l[1]; k++) { const b = new T.Mesh(cylG, bondM); b.castShadow = true; M.add(b); bs.push(b); c.bonds.push([i, k, l[1], b]); const g = new T.Mesh(ball, bpM); g.renderOrder = 6; M.add(g); c.lens.push([i, k, l[1], g]); } });
  m.lp.forEach((d, j) => { const g = new T.Mesh(ball, lpM); g.renderOrder = 6; M.add(g); c.lobes.push([m.lig.length + j, g]); });
  const nd = dirs.length; for (let i = 0; i < nd; i++) for (let j = i + 1; j < nd; j++) { if (nd < 2) continue; const w = (i >= m.lig.length) + (j >= m.lig.length), r = [.03, .045, .06][w], a = arrow3('#ff4d5e', r), b = arrow3('#ff4d5e', r); M.add(a, b); c.pushes.push([i, j, a, b]); }
  m.lig.forEach(() => { const a = arrow3('#ff9f1c', .055); M.add(a); c.dips.push(a); }); c.net = arrow3('#ffe14a', .08); M.add(c.net);
  for (let i = 0; i < 24; i++) { const d = new T.Mesh(ball, dotM); d.scale.setScalar(.04); d.visible = false; M.add(d); c.dots.push(d); }
  c.lb = [S.label(m.center, ''), ...m.lig.map(l => S.label(l[0], ''))]; c.alb = (m.pairs || []).map(() => S.label('', 'big')); c.nlb = S.label('', 'big');
  c.segs = []; c.dp = dipoles(m); c.bbox = bbox(c); M.position.copy(c.bbox).multiplyScalar(-1); cur = c; place(c, 1, 1);
}
// 끝 모양에서 원자들이 차지하는 범위의 가운데
function bbox(c) { const P = [V(0, 0, 0), ...c.dirs.slice(0, c.m.lig.length).map((d, i) => d.clone().multiplyScalar(c.L[i]))], r = V(0, 0, 0); for (const ax of ['x', 'y', 'z']) r[ax] = (Math.min(...P.map(p => p[ax])) + Math.max(...P.map(p => p[ax]))) / 2; return r; }
const ease = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.exp(-6 * u) * Math.cos(11 * u);
const _a = V(0, 0, 0), _b = V(0, 0, 0), _q = new T.Quaternion();
function seg(o, p, q, r) { _a.copy(q).sub(p); const l = _a.length(); o.position.copy(p).addScaledVector(_a, .5); o.quaternion.setFromUnitVectors(Y, _a.normalize()); o.scale.set(r, l, r); }
function place(c, e, ap) {
  const n = c.dirs.length, d = c.dirs.map((q, i) => c.start[i].clone().lerp(q, e).normalize()), nl = c.m.lig.length; c.d = d;
  c.pos = d.slice(0, nl).map((q, i) => q.clone().multiplyScalar(c.L[i] * ap));
  c.atoms.forEach((o, i) => o.position.copy(c.pos[i])); c.syms.forEach((y, i) => y.position.copy(i ? c.pos[i - 1] : V(0, 0, 0)));
  c.bonds.forEach(([i, k, o, b]) => { const off = perp(d[i]).multiplyScalar((k - (o - 1) / 2) * .17); seg(b, off, c.pos[i].clone().add(off), .065); });
  c.lens.forEach(([i, k, o, g]) => { const off = perp(d[i]).multiplyScalar((k - (o - 1) / 2) * .17), mid = c.pos[i].clone().multiplyScalar(.5).add(off); g.position.copy(mid); g.quaternion.setFromUnitVectors(Y, d[i]); g.scale.set(.1, c.L[i] * .24, .1); });
  c.lobes.forEach(([i, g]) => { g.position.copy(d[i]).multiplyScalar(.82); g.quaternion.setFromUnitVectors(Y, d[i]); g.scale.set(.42, .62, .42); });
  c.pushes.forEach(([i, j, a, b]) => { const s = d[i].clone().add(d[j]); let u = d[i].clone().sub(d[j]).normalize(); if (s.length() < .1) s.copy(Y).multiplyScalar(.5).add(V(0, 0, .35)); const mid = s.normalize().multiplyScalar(1.05); a.set(mid, u, .5); b.set(mid, u.clone().negate(), .5); });
}
function arcDots(c, i, j) { const a = c.d[i], b = c.d[j], out = []; const dt = a.dot(b); if (dt < -.995) { const t0 = Math.atan2(a.y, a.x), sg = t0 > 0 ? -1 : 1; for (let k = 0; k <= 9; k++) { const t = t0 + sg * Math.PI * k / 9; out.push(V(Math.cos(t), Math.sin(t), 0)); } } else { const om = Math.acos(clamp(dt, -1, 1)); for (let k = 0; k <= 9; k++) { const t = k / 9; out.push(a.clone().multiplyScalar(Math.sin((1 - t) * om)).addScaledVector(b, Math.sin(t * om)).divideScalar(Math.sin(om)).normalize()); } } return out; }

/* ---------- 화면 글 ---------- */
const WHY = m => {
  const lp = m.lp.length, nl = m.lig.length, multi = m.lig.some(l => l[1] > 1);
  if (m.nd === 1) return '두 원자는 언제나 한 직선 위에 놓여요 → <b>선형</b>';
  let s = m.nd === 2 ? '전자쌍 2개는 서로 반대 방향으로 멀어져요 → <b>180° 선형</b>' : m.nd === 3 ? '전자쌍 3개는 평면 삼각형 꼭짓점으로 멀어져요 → <b>약 120°</b>' : lp === 0 ? '전자쌍 4개는 정사면체 꼭짓점으로 멀어져요 → <b>109.5°</b>' : lp === 1 ? '비공유 전자쌍 1개가 더 크게 밀어내요 → <b>결합각 107°</b>' : '비공유 전자쌍 2개가 더 크게 밀어내요 → <b>결합각 104.5°</b>';
  return s + (multi ? '<br><small>이중·삼중 결합도 한 방향으로 세요</small>' : '');
};
const POL = m => dipoles(m).mag < .05 ? (m.nd === 1 ? '같은 원자끼리는 쌍극자 모멘트가 0이에요' : '결합 쌍극자가 서로 상쇄 → 합 = 0 <b>무극성 분자</b>') : '결합 쌍극자의 합이 0이 아니에요 → <b>극성 분자</b>';
function refresh() {
  const m = cur.m; html($('say'), `<b>${m.name} ${sub(m.f.replace(/[₀-₉]/g, x => x))}</b> · ` + (tools.dip ? POL(m) : WHY(m)));
  html($('shape'), m.shape); html($('angle'), m.angT || '—');
  const nl = m.lig.length, lp = m.lp.length;
  html($('dom'), m.nd === 1 ? '' : `<span class="tx">중심 원자 전자쌍</span><i class="dt b"></i><b>${nl}</b><span class="op">+</span><i class="dt l"></i><b>${lp}</b><em>= ${nl + lp}방향</em>`);
  const z = dipoles(m).mag < .05; html($('pol'), tools.dip ? (z ? '<b>합 = 0</b> 무극성' : '<b>합 ≠ 0</b> 극성') : ''); $('pol').dataset.z = z ? 1 : 0;
  document.querySelectorAll('#chips button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m.id));
  for (const k in tools) $('tools').querySelector(`[data-t=${k}]`).setAttribute('aria-pressed', tools[k]);
  seen[m.id] = 1; if (seen.CH4 && seen.NH3 && seen.H2O) td.ok('lp');
  if (tools.dip) { dipSeen[m.id] = 1; if (dipSeen.CO2 && dipSeen.H2O) td.ok('dip'); }
}
function pick(id, quiet) { const m = byId(id); load(m); anim = { on: true, t: 0, press: false }; refresh(); if (!quiet) snd.plop && snd.plop(); }
$('chips').innerHTML = MOLS.map(m => `<button type="button" data-m="${m.id}" aria-pressed="false">${sub(m.f)}</button>`).join('');
$('chips').onclick = e => { const b = e.target.closest('button'); if (b) pick(b.dataset.m); };
$('build').onclick = () => { anim = { on: true, t: 0, press: true }; snd.plop && snd.plop(); };
$('tools').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; tools[b.dataset.t] = !tools[b.dataset.t]; refresh(); });
const qh = $('qh'); qh.onclick = () => { const o = $('qbox').classList.toggle('open'); qh.setAttribute('aria-expanded', o); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('#qbox')) { $('qbox').classList.remove('open'); qh.setAttribute('aria-expanded', false); } });

/* ---------- 매 프레임 ---------- */
const T_BUILD = 2.6, _w = V(0, 0, 0);
S.tick = (dt, t) => {
  if (!cur) return; const c = cur, m = c.m, nl = m.lig.length;
  bench.ctl.minAzimuthAngle = -Infinity; bench.ctl.maxAzimuthAngle = Infinity;
  since += dt; if (anim.on) { since = 0; anim.t = Math.min(1, anim.t + dt / T_BUILD); if (anim.t >= 1) { anim.on = false; if (anim.press) td.ok('build'); } }
  const e = anim.on ? ease((anim.t - .3) / .7) : 1, ap = anim.on ? 1 + 2.4 * (1 - clamp(anim.t / .38, 0, 1)) ** 2 : 1;
  place(c, e, ap); G.rotation.y = window.__yaw ?? Math.sin(t * .5) * .5;
  const done = !anim.on;
  c.lens.forEach(q => q[3].visible = tools.lobe); c.lobes.forEach(q => q[1].visible = tools.lobe);
  c.pushes.forEach(([, , a, b]) => { a.visible = b.visible = tools.lobe && since < 1.6; });
  // 결합 쌍극자(전기음성도가 큰 쪽으로)
  c.dips.forEach((a, i) => {
    const dl = EN[m.lig[i][0]] - EN[m.center]; if (!tools.dip || Math.abs(dl) < .01) { a.visible = false; return; }
    const d = c.d[i], off = perp(d).multiplyScalar(.78), len = Math.min(c.L[i] * ap * .8, .35 + .45 * Math.abs(dl)), mid = c.pos[i].clone().multiplyScalar(.5).add(off);
    const f0 = mid.clone().addScaledVector(d, -Math.sign(dl) * len / 2); c.segs[i] = [f0, f0.clone().addScaledVector(d, Math.sign(dl) * len)]; a.set(f0, d.clone().multiplyScalar(Math.sign(dl)), len);
  });
  const dp = c.dp;
  if (tools.dip && dp.mag > .05) { const nd = dv(dp.net).normalize(), len = .6 + dp.mag * .45; const f1 = V(0, 0, .62).addScaledVector(nd, -len * .25); c.segs.push([f1, f1.clone().addScaledVector(nd, len)]); c.net.set(f1, nd, len); } else c.net.visible = false;
  // 결합각 점선과 숫자
  c.dots.forEach(d => d.visible = false); let k = 0;
  (m.pairs || []).forEach(([i, j], n) => { const l = c.alb[n]; l.on = tools.ang && done; if (!l.on) return; const pts = arcDots(c, i, j); pts.forEach(p => { const d = c.dots[k++]; d.visible = true; d.position.copy(p).multiplyScalar(.82); }); const mid = pts[5].clone().multiplyScalar(1.3); M.localToWorld(mid); l.pos.copy(mid); l.set((m.angs && m.angs[n]) || m.angT); l.e.className = 'lb ang'; });
  // 원소 이름표
  const worldOf = (p, up) => { _w.copy(p); M.localToWorld(_w); return _w.clone(); };
  const mean = c.pos.reduce((q, p) => q.add(p), V(0, 0, 0)).multiplyScalar(1 / nl);
  [[V(0, 0, 0), m.center], ...c.pos.map((p, i) => [p, m.lig[i][0]])].forEach(([p, el], i) => {
    const l = c.lb[i], u = i ? p.clone().normalize() : (mean.length() < .15 ? V(0, 1, 0) : mean.clone().negate().normalize()), w = worldOf(p.clone().addScaledVector(u, RAD[el] + .38)); l.pos.copy(w); l.on = tools.dip;
    let cls = '', tx = el;
    { tx = `${el} ${EN[el].toFixed(1)}`; if (i > 0) { const dl = EN[el] - EN[m.center]; if (dl > .01) { cls = ' dm'; tx = `${el} δ⁻ ${EN[el].toFixed(1)}`; } else if (dl < -.01) { cls = ' dp'; tx = `${el} δ⁺ ${EN[el].toFixed(1)}`; } } else { const ds = m.lig.map(q => Math.sign(EN[q[0]] - EN[m.center])); if (ds.every(s => s > 0)) { cls = ' dp'; tx = `${el} δ⁺ ${EN[el].toFixed(1)}`; } else if (ds.every(s => s < 0)) { cls = ' dm'; tx = `${el} δ⁻ ${EN[el].toFixed(1)}`; } } }
    l.set(tx); l.e.className = 'lb' + cls;
  });
  const nl2 = c.nlb; nl2.on = tools.dip && dp.mag < .05 && done && m.nd > 1; if (nl2.on) { const w = V(0, 0, 0); M.localToWorld(w); w.y += 0; nl2.pos.copy(w).add(V(0, .0, 0)); nl2.set('합 = 0'); nl2.e.className = 'lb big zero'; }
  // 과제 줄
  if (($('qbox')._t = ($('qbox')._t || 0) + dt) > .4) { $('qbox')._t = 0; const li = [...$('todoA').querySelectorAll('li')].find(l => !l.classList.contains('ok')); html($('qnow'), li ? 'Q' + (1 + [...li.parentNode.children].indexOf(li)) + ' ' + li.querySelector('span').childNodes[0].textContent.slice(0, 22) : '모두 끝!'); }
};
chrome(app, bench); bench.show(S); pick('H2O', true);
const proj = p => { const w = p.clone(); M.localToWorld(w); w.project(bench.cam); const r = bench.cv.getBoundingClientRect(); return [(w.x + 1) / 2 * r.width + r.left, (1 - w.y) / 2 * r.height + r.top]; };
window.__lab = { bench, S, pick, proj, finish() { anim = { on: false, t: 1, press: false }; since = 9; }, get cur() { return cur; }, tools, anim: () => anim };
