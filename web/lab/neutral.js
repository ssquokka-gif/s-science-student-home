// 중화 반응 실험실: 1 한 방울씩 넣기(뷰렛) · 2 섞어서 온도 재기
import { T, $, V, clamp, mat, mesh, rbox, cyl, curve, tube, tex, createBench, seg, html, chrome, todo, plot, glassware, liquid, ionBall, waterMol, sup, formula, level, snd } from './bench.js';
const app = $('app'), bench = createBench(app), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const ION = { H: ['#e2402e', 'H^+'], OH: ['#2d6fe6', 'OH^−'], Cl: ['#1e9a5c', 'Cl^−'], NO3: ['#1e9a5c', 'NO_3^−'], SO4: ['#1e9a5c', 'SO_4^2−'], Na: ['#9450d6', 'Na^+'], K: ['#9450d6', 'K^+'], Ca: ['#9450d6', 'Ca^2+'] };
const LINE = { H: '#ff7a6b', OH: '#6aa8ff', Cl: '#55d494', NO3: '#55d494', SO4: '#55d494', Na: '#c795ff', K: '#c795ff', Ca: '#c795ff', tot: '#ffc552', w: '#a9e4f5' };
let fx; const mkFx = heat => { fx = formula($('fx'), [{ k: 'H', sym: sup('H^+'), name: heat ? 'HCl에서' : '산이 내놓은 것', color: LINE.H, up: 1 }, '+', { k: 'O', sym: sup('OH^−'), name: heat ? 'NaOH에서' : '염기가 내놓은 것', color: LINE.OH, up: 1 }, '→', { k: 'W', sym: sup('H_2O'), name: '생긴 물', color: LINE.w, up: 1 }, ...(heat ? ['+', { k: 'Q', sym: 'Q', name: '나온 열', color: '#ffb35c', up: 1 }] : [])]); };
const UNI = { H: 'H⁺', OH: 'OH⁻', Cl: 'Cl⁻', NO3: 'NO₃⁻', SO4: 'SO₄²⁻', Na: 'Na⁺', K: 'K⁺', Ca: 'Ca²⁺' };
const SUB = { HCl: { a: 1, f: 'HCl', z: 1, by: 'Cl' }, HNO3: { a: 1, f: 'HNO_3', z: 1, by: 'NO3' }, H2SO4: { a: 1, f: 'H_2SO_4', z: 2, by: 'SO4' }, NaOH: { a: 0, f: 'NaOH', z: 1, by: 'Na' }, KOH: { a: 0, f: 'KOH', z: 1, by: 'K' }, CaOH2: { a: 0, f: 'Ca(OH)_2', z: 2, by: 'Ca' } };
const nm = k => sup(ION[k][1]), eqn = s => { const o = SUB[s], n = o.z > 1 ? o.z : ''; return o.a ? `${sup(o.f)} → ${n}${nm('H')} + ${nm(o.by)}` : `${sup(o.f)} → ${nm(o.by)} + ${n}${nm('OH')}`; };

/* ================= 1. 한 방울씩 ================= */
const S1 = bench.newStage({ target: [0, 2.62, 0], dir: [.1, .2, 1], size: [5.4, 5.3], az: .8 });
const s = { base: 'HCl', tit: 'NaOH', n0: 5, n: 0, ind: 'btb', sort: true, off: {}, hist: [], hold: false, holdT: 0, q: [] };
const BR = 1.72, BY = .62, BH = 2.85, LV = () => 1.95 + s.n * .022, ions = [], waters = [], drops = [];
let glow, liqC = new T.Color('#f0c33a'), valve, stir, burL, liq, tipP = V(0, 4.05, 0);
{
  const st = S1.scene;
  st.add(mesh(rbox(5.6, .3, 3.8, .12), mat.dark(), [0, .28, .1])); st.add(mesh(cyl(1.95, .05, 60), mat.brushed(), [0, .45, 0])); // 자석 젓개
  for (const x of [-2.3, 2.3]) for (const z of [-1.3, 1.5]) st.add(mesh(cyl(.16, .14, 20), mat.dark(), [x, .07, z]));
  const kn = mesh(cyl(.24, .2, 32), mat.dark(), [2.05, .3, 2.02]); kn.rotation.x = Math.PI / 2; st.add(kn); st.add(mesh(new T.BoxGeometry(.03, .16, .02), mat.flat('#ffffff'), [2.05, .36, 2.13], false));
  // 스탠드
  st.add(mesh(cyl(.085, 7.2, 20), mat.steel(), [-2.45, 3.6, -1.35]), mesh(rbox(1.9, .16, 1.3, .06), mat.dark(), [-2.45, .08, -1.55]));
  const arm = mesh(cyl(.07, 2.75, 16), mat.steel(), [-1.22, 5.15, -.68]); arm.rotation.set(0, 0, Math.PI / 2); arm.lookAt(0, 5.15, 0); arm.rotateX(Math.PI / 2); st.add(arm); st.add(mesh(rbox(.34, .42, .34, .06), mat.dark(), [-2.45, 5.15, -1.35]));
  [-1, 1].forEach(k => { const j = mesh(new T.TorusGeometry(.3, .06, 12, 30, Math.PI * .85), mat.dark(), [0, 5.15 + k * .16, 0]); j.rotation.x = Math.PI / 2; j.rotation.z = k * 1.2; st.add(j); });
  // 뷰렛
  const bu = new T.Mesh(cyl(.23, 2.6, 40, .23, true), mat.glass('#eaf6f8', .3)); bu.position.set(0, 6.05, 0); bu.renderOrder = 6; st.add(bu);
  const mk = tex(128, 1024, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#ffffff'; for (let i = 0; i <= 50; i++) { const y = 20 + i * 19.6, b = i % 10 === 0; x.fillRect(0, y, b ? 58 : i % 5 ? 26 : 40, b ? 5 : 3); if (b) { x.font = '800 34px Arial'; x.fillText(i, 66, y + 13); } } });
  const mq = new T.Mesh(new T.CylinderGeometry(.24, .24, 2.6, 24, 1, true, -.35, 1.35), new T.MeshBasicMaterial({ map: mk, transparent: true, depthWrite: false, toneMapped: false })); mq.position.copy(bu.position); mq.renderOrder = 8; st.add(mq);
  burL = liquid(.19, '#bfe6f5', .55); st.add(burL);
  const tp = new T.Mesh(new T.LatheGeometry([[.23, .75], [.2, .6], [.09, .5], [.09, .3], [.05, 0]].map(p => new T.Vector2(...p)), 32), mat.glass('#eaf6f8', .42)); tp.position.set(0, 4.05, 0); st.add(tp);
  valve = new T.Group(); valve.position.set(0, 4.5, 0); st.add(valve); const bd = mesh(cyl(.13, .52, 28), mat.paint('#f7f8f7', .3)); bd.rotation.z = Math.PI / 2; valve.add(bd); const hd = mesh(rbox(.14, .92, .2, .06), mat.paint('#0f9a78', .3), [.36, 0, 0]); valve.add(hd); valve.add(mesh(cyl(.16, .08, 28), mat.paint('#0f9a78', .3), [.3, 0, 0]).rotateZ(Math.PI / 2));
  const hit = new T.Mesh(new T.BoxGeometry(1.9, 1.5, 1.4), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.set(.2, 4.5, 0); st.add(hit);
  S1.drag(hit, { start() { s.hold = true; s.holdT = 0; s.first = true; hint(''); }, move() {}, end() { s.hold = false; } });
  // 비커
  const bk = glassware(BR, BH, { marks: [[.55, '50'], [.9], [1.25, '100'], [1.6], [1.95, '150'], [2.3]] }); bk.position.y = BY - .14; st.add(bk);
  liq = liquid(BR - .05, '#f0c33a', .34); st.add(liq); glow = new T.PointLight('#ffc81f', 9, 7, 2); glow.position.set(0, BY + 1.1, 0); st.add(glow);
  stir = mesh(new T.CapsuleGeometry(.09, .62, 6, 16), mat.white(), [0, BY + .1, 0]); stir.rotation.z = Math.PI / 2; st.add(stir);
}
const lbT = S1.label(''), lbB = S1.label(''); lbT.pos.set(1.3, 4.3, 0); lbB.pos.set(0, .62, 2.05);
const rndIn = () => { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (BR - .38); return V(Math.cos(a) * r, BY + .35 + Math.random() * (LV() - .65), Math.sin(a) * r); };
function addIon(k, p) { const o = ionBall(k, ION[k][0], ION[k][1]); o.position.copy(p || rndIn()); o.v.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); S1.scene.add(o); ions.push(o); return o; }
const drop1 = o => { S1.scene.remove(o); };
const cnt = k => ions.filter(o => o.kind === k && !o.mate).length + 0;
function calc() { const b = SUB[s.base], t = SUB[s.tit], A = s.n0 * b.z, D = s.n * t.z, r = { [b.by]: s.n0, [t.by]: s.n, H: 0, OH: 0 }; r[b.a ? 'H' : 'OH'] = Math.max(0, A - D); r[b.a ? 'OH' : 'H'] = Math.max(0, D - A); r.w = Math.min(A, D); r.tot = r.H + r.OH + s.n0 + s.n; return r; }
const eq = () => s.n0 * SUB[s.base].z / SUB[s.tit].z, NMAX = () => Math.min(20, Math.ceil(eq() * 2));
function reset() {
  ions.splice(0).forEach(drop1); waters.splice(0).forEach(drop1); drops.splice(0).forEach(o => S1.scene.remove(o)); s.n = 0; s.landed = 0; s.hist = []; const b = SUB[s.base];
  for (let i = 0; i < s.n0; i++) { for (let k = 0; k < b.z; k++) addIon(b.a ? 'H' : 'OH'); addIon(b.by); }
  s.hist.push([0, calc()]); s.sn = 0; order(); ui();
}
function fakeDrop() { const d = mesh(new T.SphereGeometry(.09, 24, 18), mat.glass('#d9f2fb', .85), [0, tipP.y - .08, 0], false); d.vy = 0; d.gr = 0; d.fake = 1; S1.scene.add(d); drops.push(d); }
const live = () => drops.filter(d => !d.fake).length;
function release() { if (s.n + live() >= NMAX()) return; const d = mesh(new T.SphereGeometry(.09, 20, 14), mat.glass('#d9ecf5', .85), [tipP.x, tipP.y - .08, tipP.z], false); d.vy = 0; d.gr = 0; S1.scene.add(d); drops.push(d); s.open = .3; }
function land(p) {
  s.n++; const t = SUB[s.tit], other = t.a ? 'OH' : 'H', mine = t.a ? 'H' : 'OH'; const q = V(p.x, BY + LV() - .3, p.z);
  const ad = k => { const o = addIon(k, q.clone().add(V((Math.random() - .5) * .3, -Math.random() * .2, (Math.random() - .5) * .3))); o.v.set((Math.random() - .5) * 2, -2.2, (Math.random() - .5) * 2); return o; };
  ad(t.by); for (let k = 0; k < t.z; k++) { const o = ad(mine); let best = null, bd = 1e9; ions.forEach(e => { if (e.kind === other && !e.mate) { const dd = e.position.distanceTo(o.position); if (dd < bd) { bd = dd; best = e; } } }); if (best) { o.mate = best; best.mate = o; } }
  s.hist.push([s.n, calc()]); order(); ui();
}
function order() { // 줄 세우기: 종류마다 한 줄씩
  const b = SUB[s.base], t = SUB[s.tit], ks = [b.a ? 'H' : 'OH', b.by, t.by, b.a ? 'OH' : 'H']; let row = 0; const per = 8, gx = .39, gy = .39;
  ks.forEach(k => { const L = ions.filter(o => o.kind === k && !o.mate); L.forEach((o, i) => { const r = row + Math.floor(i / per), c = i % per; o.slot = V((c - (per - 1) / 2) * gx, r, .62); }); row += Math.ceil(L.length / per); });
  const top = BY + LV() - .3, g = Math.min(gy, (LV() - .55) / Math.max(1, row - 1 || 1)); ions.forEach(o => { if (o.slot) o.slot.y = top - o.slot.y * g; });
}
const LIQ = { btb: { H: ['#ffbe0a', .46], N: ['#12b040', .46], OH: ['#1468ff', .46] }, pp: { H: ['#cfe9f0', .2], N: ['#cfe9f0', .2], OH: ['#ff1f84', .46] } };
const stateOf = c => c.H > 0 ? 'H' : c.OH > 0 ? 'OH' : 'N', KO = { H: '산성', N: '중성', OH: '염기성' };
function ui() {
  const c = calc(), b = SUB[s.base], t = SUB[s.tit], k = stateOf(c), first = b.a ? 'H' : 'OH', second = b.a ? 'OH' : 'H', L = [first, b.by, t.by, second];
  html($('ions'), L.map(i => `<button type="button" data-i="${i}" aria-pressed="${!s.off[i]}" style="--k:${ION[i][0]}"><i></i><span>${nm(i)}</span><b>${c[i]}</b></button>`).join('') + `<button type="button" data-i="tot" aria-pressed="${!s.off.tot}" style="--k:#c77700"><i></i>전체<b>${c.tot}</b></button>`);
  $('n0v').textContent = `${s.n0}개`; lbT.e.innerHTML = `${sup(t.f)} 수용액`; lbB.set(KO[k]); lbB.e.style.cssText += ';background:' + { H: '#f3c32c;color:#2b1d00', N: '#0b6e57;color:#fff', OH: '#2a63c4;color:#fff' }[k];
  const col = `${{ btb: 'BTB 색은 ', pp: '페놀프탈레인은 ' }[s.ind]}${{ btb: { H: '노란색', N: '초록색', OH: '파란색' }, pp: { H: '무색', N: '무색', OH: '붉은색' } }[s.ind][k]}`;
  if (!s.n) { html($('say'), `비커에 ${sup(b.f)} 수용액이 있어요. 뷰렛 꼭지를 눌러 ${sup(t.f)}을 넣어 보세요.`); html($('why'), `<li>비커: ${eqn(s.base)}</li><li>뷰렛: ${eqn(s.tit)}</li><li>지금 액성은 <b>${KO[k]}</b>, ${col}이에요.</li>`); }
  else if (k === first) { html($('say'), `아직 ${KO[k]}이에요. ${nm(first)} ${c[first]}개가 남았어요.`); html($('why'), `<li>넣은 ${nm(second)}은 곧바로 ${nm(first)}과 만나 <b>물</b>이 돼요. ${nm('H')} + ${nm('OH')} → H<sub>2</sub>O</li><li>${nm(b.by)}은 그대로 ${c[b.by]}개, ${nm(t.by)}은 넣는 만큼 늘어요. 반응하지 않는 <b>구경꾼 이온</b>이에요.</li>${t.z > 1 ? `<li>한 방울에 ${nm(second)}이 2개라 전체 이온 수는 줄어들어요.</li>` : '<li>하나 들어오고 하나 사라져서 전체 이온 수는 그대로예요.</li>'}`); }
  else if (k === 'N') { html($('say'), `딱 중성이에요. ${s.n}방울 만에 완전히 중화됐어요.`); html($('why'), `<li>${nm('H')}과 ${nm('OH')}이 모두 만나 물 ${c.w}개가 됐어요. ${col}이에요.</li><li>남은 건 구경꾼 이온 ${nm(b.by)} ${c[b.by]}개와 ${nm(t.by)} ${c[t.by]}개뿐이에요.</li>`); }
  else { html($('say'), `중성을 지나 ${KO[k]}이 됐어요. ${nm(second)}이 ${c[second]}개 남아돌아요.`); html($('why'), `<li>반응할 ${nm(first)}이 없어서 넣는 ${nm(second)}이 그대로 쌓여요. ${col}이에요.</li><li>이제는 물이 더 생기지 않고 전체 이온 수가 계속 늘어요.</li>`); }
  $('one').disabled = s.n >= NMAX();
  if (k !== 'N') s.eqT = 0; if (s.n >= eq() + 3) tdA.ok('over');
}
const tdA = todo($('todoA'));
const g1 = plot($('graph'), () => { const b = SUB[s.base], t = SUB[s.tit], ks = [b.by, t.by, 'H', 'OH'], mx = Math.max(4, ...[0, NMAX()].map(n => { const k = s.n; s.n = n; const v = calc().tot; s.n = k; return v; })), st = mx > 26 ? 2 : 1; return { x: [0, NMAX(), 1], y: [0, mx + .4, st], xl: '넣은 방울 수', yl: '이온 수(개)', vline: eq(), vname: '중화점', series: [...(s.off.tot ? [] : [{ name: '전체', color: LINE.tot, pts: s.hist.map(h => [h[0], h[1].tot]) }]), ...ks.filter(k => !s.off[k]).map((k, i) => ({ name: UNI[k], color: LINE[k], pts: s.hist.map(h => [h[0], h[1][k]]), dash: k === t.by ? [7, 4] : null }))] }; });
// 물결과 반짝임
const fxs = [], ringG = new T.RingGeometry(.9, 1, 48), sparkT = tex(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(190,240,255,.6)'); g.addColorStop(1, 'rgba(120,220,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
function ripple(p) { for (const d of [0, .14]) { const m = new T.Mesh(ringG, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(p.x, BY + LV() + .01, p.z); m.renderOrder = 6; fxs.push({ m, t: -d, d: .7, f: (u, o) => { o.scale.setScalar(.08 + u * 1.3); o.material.opacity = (1 - u) * .65; } }); S1.scene.add(m); } }
function flash(p) { const m = new T.Sprite(new T.SpriteMaterial({ map: sparkT, transparent: true, depthWrite: false })); m.position.copy(p); m.renderOrder = 5; fxs.push({ m, t: 0, d: .45, f: (u, o) => { o.scale.setScalar(.5 + u * 1.1); o.material.opacity = 1 - u; } }); S1.scene.add(m); }
let tm = 0; const _t = V(0, 0, 0);
S1.tick = dt => {
  tm += dt; stir.rotation.y = tm * 9; s.open = Math.max(0, (s.open || 0) - dt); valve.rotation.x = damp(valve.rotation.x, s.open || s.hold ? Math.PI / 2 : 0, 14, dt);
  if (s.hold) { s.holdT += dt; if (s.first || s.holdT > .42) { release(); s.first = false; s.holdT = 0; } }
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; if (d.gr < .16) { d.gr += dt; d.scale.setScalar(.3 + d.gr / .16 * .7); continue; } d.vy += 16 * dt; d.position.y -= d.vy * dt; if (d.position.y < BY + LV()) { S1.scene.remove(d); drops.splice(i, 1); snd.plop(); ripple(d.position); if (!d.fake) land(d.position); } }
  for (let i = fxs.length - 1; i >= 0; i--) { const e = fxs[i]; e.t += dt; const u = clamp(e.t / e.d, 0, 1); e.m.visible = e.t >= 0; e.f(u, e.m); if (e.t >= e.d) { S1.scene.remove(e.m); e.m.material.dispose(); fxs.splice(i, 1); } }
  const lv = s.lv = damp(s.lv ?? LV(), LV(), 6, dt); liq.set(BY - .08, lv + .08); burL.set(4.75, 2.45 - s.n * .055);
  const c = calc(), [col, op] = LIQ[s.ind][stateOf(c)]; liqC.lerp(new T.Color(col), 1 - Math.exp(-4 * dt)); liq.tint(liqC, op); glow.color.copy(liqC); glow.intensity = 26 * op;
  const cp = bench.cam.position;
  for (let i = ions.length - 1; i >= 0; i--) {
    const o = ions[i], p = o.position;
    if (o.mate) { // 서로 끌려가 만나면 물이 돼요
      _t.copy(o.mate.position).sub(p); const L = _t.length(); if (L < .3) { const m = o.mate; const w = waterMol(); w.position.copy(p).lerp(m.position, .5); w.born = 0; S1.scene.add(w); waters.push(w); flash(w.position); snd.tone(1250 + Math.random() * 250, .12, .06); [o, m].forEach(q => { drop1(q); ions.splice(ions.indexOf(q), 1); }); i = Math.min(i, ions.length); order(); continue; }
      p.addScaledVector(_t.normalize(), Math.min(L, dt * (1.6 + 2.2 / Math.max(.4, L)))); o.scale.setScalar(1); o.face(cp); continue;
    }
    if (s.sort && o.slot) { p.lerp(o.slot, 1 - Math.exp(-7 * dt)); const k = damp(o.scale.x, .8, 8, dt); o.scale.setScalar(k); o.face(cp); continue; }
    o.scale.setScalar(damp(o.scale.x, 1, 8, dt));
    o.v.x += (Math.random() - .5) * 9 * dt - p.z * .5 * dt; o.v.z += (Math.random() - .5) * 9 * dt + p.x * .5 * dt; o.v.y += (Math.random() - .5) * 9 * dt; const sp = o.v.length(); if (sp > .8) o.v.multiplyScalar(1 - Math.min(1, dt * 3));
    for (const e of ions) { if (e === o) continue; const dx = p.x - e.position.x, dy = p.y - e.position.y, dz = p.z - e.position.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < .32 && d2 > 1e-6) { const f = dt * 5 * (.57 - Math.sqrt(d2)) / Math.sqrt(d2); o.v.x += dx * f; o.v.y += dy * f; o.v.z += dz * f; } }
    p.addScaledVector(o.v, dt); const R = BR - .34, h = Math.hypot(p.x, p.z); if (h > R) { p.x *= R / h; p.z *= R / h; o.v.x -= p.x * .8; o.v.z -= p.z * .8; } const lo = BY + .3, hi = BY + lv - .28; if (p.y < lo) { p.y = lo; o.v.y = Math.abs(o.v.y); } if (p.y > hi) { p.y = hi; o.v.y = -Math.abs(o.v.y); } o.face(cp);
  }
  waters.forEach(w => { w.born += dt; w.visible = $('wat').checked || w.born < 1.2; w.scale.setScalar(w.born < .35 ? 1 + 1.2 * Math.sin(w.born / .35 * Math.PI) : 1); w.fade(clamp(1.6 - w.born, .34, .95)); w.position.x += Math.sin(tm * .7 + w.id) * .1 * dt; w.position.y = clamp(w.position.y + Math.cos(tm * .5 + w.id) * .1 * dt, BY + .3, BY + lv - .3); w.rotation.z += dt * .4; });
  if (stateOf(c) === 'N' && s.n && !live() && !s.hold) { s.eqT = (s.eqT || 0) + dt; if (s.eqT > 1) { tdA.ok('eq'); if (SUB[s.base].z > 1 || SUB[s.tit].z > 1) tdA.ok('two'); } }
  { const b = SUB[s.base], t = SUB[s.tit], A = s.n0 * b.z, D = s.n * t.z, H = b.a ? A : D, O = b.a ? D : A, M = Math.max(A, NMAX() * t.z); fx.set({ H: { t: `${H}개`, n: H / M, v: H, q: .5 }, O: { t: `${O}개`, n: O / M, v: O, q: .5 }, W: { t: `${c.w}개`, n: c.w / M, v: c.w, q: .5 } }, dt); }
  g1();
};
function setTit() { const a = SUB[s.base].a, L = a ? ['NaOH', 'KOH', 'CaOH2'] : ['HCl', 'HNO3', 'H2SO4'], bad = s.base === 'H2SO4' ? 'CaOH2' : s.base === 'CaOH2' ? 'H2SO4' : ''; if (!L.includes(s.tit) || s.tit === bad) s.tit = L[0]; $('tit').innerHTML = L.map(k => `<button type="button" data-v="${k}" aria-pressed="${k === s.tit}"${k === bad ? ' disabled' : ''}>${sup(SUB[k].f)}</button>`).join(''); }
const pickB = v => { s.base = v; $('acid').set(v); $('acid2').set(v); setTit(); reset(); };
seg('acid', pickB); seg('acid2', pickB); seg('tit', v => { s.tit = v; reset(); }); seg('ind', v => { s.ind = v; ui(); });
$('n0').oninput = () => { s.n0 = +$('n0').value; reset(); }; $('one').onclick = () => { release(); hint(''); }; $('again').onclick = reset;
$('sort').onclick = () => { s.sort = !s.sort; $('sort').setAttribute('aria-pressed', s.sort); $('sort').textContent = s.sort ? '이온 풀어 놓기' : '이온 줄 세워 세기'; order(); };
$('ions').onclick = e => { const b = e.target.closest('button'); if (b) { s.off[b.dataset.i] = !s.off[b.dataset.i]; ui(); } };

/* ================= 2. 섞어서 온도 재기 ================= */
const S2 = bench.newStage({ target: [0, 2.72, 0], dir: [0, .22, 1], size: [7.3, 6.1], az: .8 });
const TOT = 12, T0 = 23, XS = [2, 4, 6, 8, 10], K = 1.3, CX = 2.6, CR = .5, CH = 2.6, mlY = v => v / TOT * 2.15;
const h = { v: 6, conc: 1, T: T0, ph: 'idle', t: 0, w: 0, seen: { 1: {}, 2: {} }, sp: [0, 0] };
const mix = (v, c = h.conc) => { const a = v, b = (TOT - v) * c, w = Math.min(a, b); return { a, b, w, H: a - w, OH: b - w, T: T0 + w, k: a > b ? 'H' : a < b ? 'OH' : 'N' }; };
// 기울여도 수면이 늘 수평인 액체: 남은 부피로 수면 높이를 계산해요
const LR = CR - .04, Y0 = .12;
function heldLevel(th, vol) {
  const cs = Math.cos(th), sn = Math.sin(th), V0 = y => { let a = 0; const N = 36, L = CH - Y0; for (let i = 0; i < N; i++) { const t = (i + .5) / N * L, d = sn < 1e-4 ? (t * cs < y ? 1 : -1) : clamp((y - t * cs) / (sn * LR), -1, 1); a += (Math.PI / 2 + Math.asin(d) + d * Math.sqrt(1 - d * d)) / Math.PI * L / N; } return a; };
  let lo = -LR, hi = CH; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; V0(m) < vol ? lo = m : hi = m; } return (lo + hi) / 2;
}
const lipY = th => (CH - Y0) * Math.cos(th) - LR * Math.sin(th);
function pourTilt(vol) { let lo = 0, hi = 1.75; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; heldLevel(m, vol) < lipY(m) ? lo = m : hi = m; } return lo; }
function tiltLiquid(st) {
  const top = new T.Plane(V(0, -1, 0), 0), bot = new T.Plane(V(0, 1, 0), 0), mo = { color: '#bfe6f5', emissive: '#7fc4e0', emissiveIntensity: .22, transparent: true, opacity: .42, roughness: .1, depthWrite: false };
  const b = new T.Mesh(cyl(LR, CH - Y0, 48, LR, true), new T.MeshPhysicalMaterial({ ...mo, side: T.DoubleSide, clippingPlanes: [top] })), f = new T.Mesh(new T.CircleGeometry(LR, 48), b.material), d = new T.Mesh(new T.CircleGeometry(LR, 60), new T.MeshPhysicalMaterial({ ...mo, opacity: .62, side: T.DoubleSide, clippingPlanes: [bot] }));
  b.renderOrder = f.renderOrder = 4; d.renderOrder = 5; st.add(b, f, d); const ax = V(0, 1, 0), o = V(0, 0, 0);
  return { set(g, vol) { const on = vol > .012; b.visible = f.visible = d.visible = on; if (!on) return; const th = g.rotation.z, a = Math.abs(th); ax.set(-Math.sin(th), Math.cos(th), 0); o.copy(g.position).addScaledVector(ax, Y0); b.position.copy(o).addScaledVector(ax, (CH - Y0) / 2); b.rotation.z = th; f.position.copy(o); f.quaternion.setFromUnitVectors(V(0, 0, 1), ax);
    const y = heldLevel(a, vol), cs = Math.max(.08, Math.cos(a)); top.constant = o.y + y; bot.normal.copy(ax); bot.constant = -ax.dot(o); d.position.copy(o).addScaledVector(ax, y / cs); d.rotation.set(-Math.PI / 2, 0, 0); d.scale.set(1 / cs, 1, 1); d.visible = a < 1.45; } };
}
bench.R.localClippingEnabled = true;
let warm, cylA, cylB, lA, lB, cupL, stA, stB, scr;
const cupC = new T.Color('#bfe6f5'), CUPY = .3 * K, CUPH = 1.46 * K, CUPR = .93 * K; let cupO = .4;
{
  const st = S2.scene; st.add(mesh(rbox(7.8, .24, 3.6, .1), mat.wood(), [0, .12, 0]));
  const mk = Array.from({ length: 12 }, (_, i) => [.14 + mlY(i + 1), i % 2 ? String(i + 1) : '']);
  const mkc = x => { const g = new T.Group(); g.position.set(x, .28, 0); st.add(g); g.add(glassware(CR, CH, { marks: mk, lip: .06, fs: 46, a0: -.35, aw: 1.25 }), mesh(cyl(.8, .14, 6), mat.paint('#2f5c78', .4), [0, 0, 0])); return [g, tiltLiquid(st)]; };
  [cylA, lA] = mkc(-CX); [cylB, lB] = mkc(CX);
  // 스타이로폼 컵 (앞을 잘라 안이 보여요)
  const cup = new T.Group(); cup.scale.setScalar(K); st.add(cup);
  const foam = new T.MeshStandardMaterial({ color: '#fbfbf8', roughness: .95, side: T.DoubleSide }), gp = 2.1, a0 = gp / 2, al = Math.PI * 2 - gp;
  cup.add(mesh(new T.CylinderGeometry(1.22, .98, 2, 72, 1, true, a0, al), foam, [0, 1.2, 0]), mesh(new T.CylinderGeometry(1.08, .84, 1.9, 72, 1, true, a0, al), foam, [0, 1.24, 0]), mesh(cyl(.98, .14, 60), foam, [0, .26, 0]));
  const rs = new T.Shape(); rs.absarc(0, 0, 1.22, -Math.PI / 2 + gp / 2, Math.PI * 1.5 - gp / 2, false); rs.absarc(0, 0, 1.08, Math.PI * 1.5 - gp / 2, -Math.PI / 2 + gp / 2, true); const rm = mesh(new T.ExtrudeGeometry(rs, { depth: .01, bevelEnabled: false, curveSegments: 60 }), foam, [0, 2.2, 0]); rm.rotation.x = -Math.PI / 2; cup.add(rm);
  const inn = new T.Mesh(new T.CylinderGeometry(1.2, .97, 2, 40, 1, true, -gp / 2, gp), mat.glass('#eef6f7', .12)); inn.position.set(0, 1.2, 0); inn.renderOrder = 7; cup.add(inn);
  cupL = liquid(CUPR, '#bfe6f5', .4); st.add(cupL); warm = new T.PointLight('#ff8a3c', 0, 5, 2); warm.position.set(0, 1.6, .3); st.add(warm);
  // 디지털 온도계
  st.add(mesh(cyl(.04, 4.1, 14), mat.steel(), [.3, 3.0, -.55])); const bx = new T.Group(); bx.position.set(.3, 5.2, -.55); st.add(bx); bx.add(mesh(rbox(2.0, .95, .3, .1), mat.paint('#0f7a62', .35)));
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 200; const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; scr = { cv, tx, last: '' }; bx.add(mesh(new T.PlaneGeometry(1.7, .664), new T.MeshBasicMaterial({ map: tx, toneMapped: false }), [0, 0, .156], false, false));
  const sm = mat.glass('#cfe6f2', .8); [stA, stB] = [-1, 1].map(k => { const m = new T.Mesh(tube(curve([[k * .66, 3.86, 0], [k * .5, 3.74, 0], [k * .42, 3.0, 0], [k * .4, 1.0, 0]]), .065, 40, 10), sm); m.visible = false; st.add(m); return m; });
}
const l3 = S2.label('', 'big two'), l4 = S2.label('', 'big two'), lW = S2.label('', 'big wat'); l3.pos.set(-CX, .1, 1.5); l4.pos.set(CX, .1, 1.5); lW.pos.set(0, 4.35, .9);
// 수면 높이를 알려 주는 색 고리와 숫자
const lvM = [[-1, '#ff7a6b'], [1, '#6aa8ff']].map(([k, c]) => { const m = new T.Mesh(new T.TorusGeometry(CR + .03, .028, 10, 60), new T.MeshBasicMaterial({ color: c })); m.rotation.x = Math.PI / 2; m.renderOrder = 9; S2.scene.add(m); const l = S2.label('', 'ml'); l.e.style.background = c; return { m, l, k }; });
/* 컵 속 이온: 부피만큼 쏟아지고, 짝을 만나 물이 되고, 남은 이온만 줄을 서요 */
const hi = [], hw = [], IR = .165, HORD = ['H', 'OH', 'Cl', 'Na'];
const hAdd = (k, sd) => { const o = ionBall('c' + k, ION[k][0], ION[k][1], IR); o.el = k; o.position.set(sd * .42, 2.5, (R2() - .5) * .3); o.v.set((R2() - .5) * 1.2, -2.4, R2() * 1.4); S2.scene.add(o); hi.push(o); }, R2 = Math.random;
const hClear = () => { hi.splice(0).forEach(o => S2.scene.remove(o)); hw.splice(0).forEach(o => S2.scene.remove(o)); h.w = 0; h.sp = [0, 0]; h.gapT = 0; };
function hSlots() { const per = 7, gx = .29; let row = 0; HORD.forEach(k => { const L = hi.filter(o => o.el === k); L.forEach((o, i) => o.slot = V((i % per - (per - 1) / 2) * gx, row + Math.floor(i / per), .62)); row += Math.ceil(L.length / per); }); const g = Math.min(.31, (CUPH - .4) / Math.max(1, row - 1)); hi.forEach(o => { o.slot.y = CUPY + CUPH - .24 - o.slot.y * g; }); }
function hFlash(p) { const m = new T.Sprite(new T.SpriteMaterial({ map: sparkT, transparent: true, depthWrite: false, depthTest: false })); m.position.copy(p); m.renderOrder = 12; m.t = 0; S2.scene.add(m); hf.push(m); } const hf = [];
function hTick(dt) {
  const f = h.f, side = [['H', 'Cl'], ['Na', 'OH']], n = [h.v, (TOT - h.v) * h.conc]; if (h.ph === 'pour') [0, 1].forEach(k => { while (h.sp[k] < Math.floor(f * n[k] + .001)) { h.sp[k]++; side[k].forEach(e => hAdd(e, k ? 1 : -1)); } });
  const top = CUPY + CUPH * f; if (h.ph === 'react' && !h.done) { h.gapT -= dt; const free = hi.filter(o => o.el === 'H' && !o.mate), oh = hi.filter(o => o.el === 'OH' && !o.mate); if (free.length && oh.length) { if (h.gapT <= 0 && !hi.some(o => o.mate)) { h.gapT = .65; const a = free[0]; let b = oh[0]; oh.forEach(o => { if (o.position.distanceTo(a.position) < b.position.distanceTo(a.position)) b = o; }); a.mate = b; b.mate = a; } } else if (!hi.some(o => o.mate)) { h.done = true; hSlots(); finish(); } }
  for (let i = hi.length - 1; i >= 0; i--) { const o = hi[i], p = o.position; if (!o) continue; o.face(cam2);
    if (o.mate) { _t.copy(o.mate.position).sub(p); const L = _t.length(); if (L < .2) { const m = o.mate, w = waterMol(.13); w.position.copy(p); w.born = 0; S2.scene.add(w); hw.push(w); hFlash(w.position); snd.tone(1200 + h.w * 60, .13, .07); [o, m].forEach(q => { S2.scene.remove(q); hi.splice(hi.indexOf(q), 1); }); h.w++; i = Math.min(i, hi.length); continue; } p.addScaledVector(_t.normalize(), Math.min(L, dt * (2 + 2 / Math.max(.4, L)))); continue; }
    if (h.done && o.slot) { p.lerp(o.slot, 1 - Math.exp(-6 * dt)); continue; }
    const v = o.v; v.x += (R2() - .5) * 12 * dt; v.y += (R2() - .5) * 12 * dt; v.z += ((R2() - .5) * 12 + (p.z < .1 ? 3 : 0)) * dt; const sp = v.length(); if (sp > .9) v.multiplyScalar(1 - Math.min(1, dt * 3.5));
    for (const e of hi) { if (e === o) continue; const dx = p.x - e.position.x, dy = p.y - e.position.y, dz = p.z - e.position.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < .13 && d2 > 1e-6) { const q = dt * 7 * (.36 - Math.sqrt(d2)) / Math.sqrt(d2); v.x += dx * q; v.y += dy * q; v.z += dz * q; } }
    p.addScaledVector(v, dt); const Q = CUPR - .2, r = Math.hypot(p.x, p.z); if (r > Q) { p.x *= Q / r; p.z *= Q / r; v.x -= p.x; v.z -= p.z; } const lo = CUPY + .2; if (p.y < lo) { p.y = lo; v.y = Math.abs(v.y) * .5; } if (p.y > top - .16 && v.y > -1) { p.y = Math.max(lo, top - .16); v.y = -Math.abs(v.y); } }
  hw.forEach((w, i) => { w.born += dt; w.scale.setScalar(w.born < .35 ? 1 + 1.3 * Math.sin(w.born / .35 * Math.PI) : 1); w.fade(clamp(1.6 - w.born, .55, .95)); w.position.lerp(_t.set(Math.sin(i * 2.4 + h.t * .2) * .85, CUPY + .22 + (i * .37 % 1) * (CUPH - .5), .05 + Math.cos(i * 2.4) * .2), 1 - Math.exp(-1.2 * dt)); w.rotation.z += dt * .3; });
  for (let i = hf.length - 1; i >= 0; i--) { const m = hf[i]; m.t += dt; const u = m.t / .45; m.scale.setScalar(.4 + u); m.material.opacity = 1 - u; if (u >= 1) { S2.scene.remove(m); m.material.dispose(); hf.splice(i, 1); } }
}
const cam2 = bench.cam.position, tdB = todo($('todoB')), NAME = v => { const p = h.conc === 1 ? { 2: 'A', 6: 'B', 10: 'C' } : { 2: 'A', 8: 'B', 10: 'C' }; return p[v] || ''; };
function vui() { $('va').textContent = h.v + ' mL'; $('vb').textContent = TOT - h.v + ' mL'; $('vol').value = h.v; const ab = mix(h.v); l3.e.innerHTML = `HCl <b>${h.v} mL</b><small>${nm('H')} ${ab.a}개, ${nm('Cl')} ${ab.a}개</small>`; l4.e.innerHTML = `NaOH <b>${TOT - h.v} mL</b><small>${nm('Na')} ${ab.b}개, ${nm('OH')} ${ab.b}개</small>`; lvM.forEach(o => o.l.set((o.k < 0 ? h.v : TOT - h.v) + ' mL')); table(); }
// 점을 누르면 먼저 두 용액을 정확히 담아 놓고, 섞기를 눌러야 부어요
function prep(v) { h.v = v; h.pre = true; ready(); vui(); hint(''); snd.plop(); }
const ready = () => { h.ph = 'idle'; h.t = 0; h.T = T0; h.done = false; hClear(); };
function run(v) { h.v = v; ready(); vui(); h.ph = 'pour'; hint(''); snd.noise(1.7, .12, 900, .7); }
function finish() { const S = h.seen[h.conc]; S[h.v] = 1; if (S[2] && S[10] && (S[6] || S[8])) tdB.ok('three'); if (h.conc === 1 && h.v === 6) tdB.ok('peak'); if (h.conc === 2 && h.v === 8) tdB.ok('two'); table(); }
function table() { // 점마다 비교: 실행해 본 점만 채워요
  const S = h.seen[h.conc], dot = (k, n) => `<i style="--k:${ION[k][0]}"></i>`.repeat(n), row = (t, f) => `<tr><th>${t}</th>${XS.map(v => { const m = mix(v), on = S[v]; return on ? f(m, v) : '<td>?</td>'; }).join('')}</tr>`, td = (x, c = '') => `<td class="${c}">${x}</td>`;
  html($('cmpt'), `<tr><th></th>${XS.map(v => `<th><button type="button" data-v="${v}" aria-label="HCl ${v} mL 섞어 보기">${NAME(v) || v + ' mL'}</button></th>`).join('')}</tr>` + row('액성', m => td(KO[m.k], m.k)) + row('남은 이온', m => td(m.k === 'N' ? '없음' : `${nm(m.k)} ${m.H + m.OH}개`)) + row('생긴 물', m => td(`${m.w}개`)) + row('구경꾼', m => td(`${nm('Cl')} ${m.a}<br>${nm('Na')} ${m.b}`)) + row('온도', m => td(`${m.T} ℃`)));
}
$('cmpt').onclick = e => { const b = e.target.closest('button'); if (b) prep(+b.dataset.v); };
$('vol').oninput = () => { h.v = +$('vol').value; h.pre = true; ready(); vui(); hint(''); }; seg('conc', v => { h.conc = +v; ready(); vui(); });
$('mix').onclick = $('mix2').onclick = () => run(h.v); $('clr').onclick = () => { h.seen = { 1: {}, 2: {} }; ready(); vui(); };
const DOTC = { H: '#ffbe0a', N: '#12b040', OH: '#1468ff' };
const g2 = plot($('graph'), () => { const S = h.seen[h.conc], top = h.conc === 1 ? 29.6 : 31.6, pt = XS.map(v => ({ x: v, y: mix(v).T, label: NAME(v), now: h.v === v && (h.pre || h.ph !== 'idle'), color: S[v] ? DOTC[mix(v).k] : null })); if (!XS.includes(h.v)) pt.push({ x: h.v, y: mix(h.v).T, now: h.pre || h.ph !== 'idle', color: S[h.v] ? DOTC[mix(h.v).k] : null }); return { x: [0, 12, 2], y: [23, top, h.conc === 1 ? 1 : 1], xt: Array.from({ length: 13 }, (_, i) => i), rows: [{ name: 'HCl(mL)', f: v => v, color: LINE.H }, { name: 'NaOH(mL)', f: v => TOT - v, color: LINE.OH }], xl: '', yl: '최고 온도(℃)  점을 눌러 보세요', series: [{ color: '#ffb35c', w: 3, pts: XS.map(v => [v, mix(v).T]) }], points: pt }; });
$('graph').addEventListener('click', e => { if (bench.stage !== S2) return; const v = g2.hit(e); if (v !== null) { snd.wake(); prep(v); } });
S2.tick = dt => {
  h.t += dt; let tl = 0; if (h.ph === 'idle') h.f = 0; if (h.ph === 'pour') { tl = clamp(h.t / .7, 0, 1); h.f = clamp((h.t - .7) / 1.7, 0, 1); if (h.t > 2.7) { h.ph = 'react'; h.t = 0; } } if (h.ph === 'react') { h.f = 1; tl = clamp(1 - h.t / .7, 0, 1); }
  const f = h.f, e = tl * tl * (3 - 2 * tl), M = mix(h.v);
  [[cylA, lA, h.v, -1], [cylB, lB, TOT - h.v, 1]].forEach(([g, l, v, k]) => {
    const left = mlY(v) * (1 - f), th = e ? pourTilt(Math.max(.02, left)) : 0, sn = Math.sin(th), cs = Math.cos(th), X = k * .64 + k * (CR * cs + CH * sn), Y = 3.88 - (CH * cs - CR * sn); // 주둥이가 늘 컵 위
    g.rotation.z = k * th * e; g.position.set(k * CX + (X - k * CX) * e, .28 + (Y - .28) * e + Math.sin(e * Math.PI) * .4, 0); l.set(g, left);
  });
  $('mix2').hidden = h.ph !== 'idle'; $('mix').disabled = h.ph === 'pour' || h.ph === 'react' && !h.done;
  lvM.forEach(o => { const v = o.k < 0 ? h.v : TOT - h.v, on = h.ph === 'idle'; o.m.visible = o.l.on = on; o.m.position.set(o.k * CX, .28 + .14 + mlY(v), 0); o.l.pos.set(o.k * (CX + CR + .42), .42 + mlY(v), 0); });
  lW.on = h.ph === 'react'; html(lW.e, `물 <b>${h.w}개</b> · ${T0} ℃ → <b>${T0 + h.w} ℃</b>`);
  stA.visible = stB.visible = h.ph === 'pour' && f > 0 && f < 1; cupL.set(CUPY, CUPH * f); hTick(dt);
  // 액성에 따라 BTB 색이 바뀌고, 물이 생길 때마다 온도가 1 ℃씩 올라요
  const nH = hi.filter(o => o.el === 'H').length, nO = hi.filter(o => o.el === 'OH').length, st = nH > nO ? 'H' : nO > nH ? 'OH' : 'N'; if (f > .05) { const [c, o] = LIQ.btb[st]; cupC.lerp(_cc.set(c), 1 - Math.exp(-4 * dt)); cupO = damp(cupO, o, 4, dt); } else cupC.set('#bfe6f5'); cupL.tint(cupC, cupO);
  h.T = damp(h.T, T0 + h.w, 5, dt); if (Math.abs(h.T - T0 - h.w) < .03) h.T = T0 + h.w; warm.intensity = damp(warm.intensity, h.w * 1.3, 5, dt);
  const s0 = h.T.toFixed(1); if (scr.last !== s0) { scr.last = s0; const x = scr.cv.getContext('2d'); x.fillStyle = '#d9e8dd'; x.fillRect(0, 0, 512, 200); x.fillStyle = '#12302a'; x.font = '800 150px Arial'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(s0, 372, 108); x.font = '800 76px Arial'; x.fillText('°C', 492, 92); scr.tx.needsUpdate = true; }
  html($('h_t'), h.done ? M.T.toFixed(1) + ' ℃' : '-'); html($('h_k'), h.done ? KO[M.k] : '-'); const P = NAME(h.v) ? `${NAME(h.v)}점: ` : '';
  if (h.ph === 'idle' && h.pre) { html($('say'), `${P}HCl ${h.v} mL와 NaOH ${TOT - h.v} mL를 준비했어요. 섞기를 눌러 보세요.`); html($('why'), `<li>HCl ${h.v} mL에는 ${nm('H')}이 ${M.a}개, NaOH ${TOT - h.v} mL에는 ${nm('OH')}이 ${M.b}개 들어 있어요.</li><li>물이 몇 개 생기고 온도가 몇 도가 될지 먼저 생각해 보세요.</li>`); }
  else if (h.ph === 'idle') { html($('say'), '그래프의 점을 누르면 그때 컵에서 일어난 일을 보여 줘요.'); html($('why'), '<li>온도와 농도가 같은 두 용액을 부피만 바꿔 섞었어요.</li><li>H<sup>+</sup>과 OH<sup>−</sup>이 만나 물이 생길 때 열이 나와요. 이 열을 <b>중화열</b>이라고 해요.</li>'); }
  else if (!h.done) { html($('say'), h.ph === 'pour' ? `${P}HCl ${h.v} mL와 NaOH ${TOT - h.v} mL를 부어요.` : `${P}${nm('H')}과 ${nm('OH')}이 만나 물이 돼요.`); html($('why'), `<li>${nm('H')} ${M.a}개와 ${nm('OH')} ${M.b}개가 들어가요.</li><li>지금까지 물이 <b>${h.w}개</b> 생겨 온도가 <b>${h.w} ℃</b> 올랐어요.</li>`); }
  else { html($('say'), M.k === 'N' ? `${P}물 ${M.w}개가 생겨 ${T0} ℃에서 ${M.T} ℃로 올랐어요. 가장 높아요.` : `${P}물 ${M.w}개가 생겨 ${T0} ℃에서 ${M.T} ℃로 올랐어요.`); html($('why'), M.k === 'N' ? `<li>${nm('H')}과 ${nm('OH')}의 수가 똑같아 남김없이 만났어요. 액성은 <b>중성</b>이에요.</li><li>남은 것은 구경꾼 이온 ${nm('Cl')} ${M.a}개, ${nm('Na')} ${M.b}개예요.</li>` : `<li>${nm(M.k === 'H' ? 'OH' : 'H')}이 모자라 ${nm(M.k)}이 ${M.H + M.OH}개 남았어요. 액성은 <b>${KO[M.k]}</b>이에요.</li><li>구경꾼 이온은 ${nm('Cl')} ${M.a}개, ${nm('Na')} ${M.b}개로 넣은 부피만큼 들어 있어요.</li>`); }
  const r = h.ph !== 'idle'; fx.set({ H: { t: `${M.a}개`, n: M.a / 20, v: M.a, q: .5 }, O: { t: `${M.b}개`, n: M.b / 20, v: M.b, q: .5 }, W: { t: r ? `${h.w}개` : '-', n: h.w / 8, v: h.w, q: .5 }, Q: { t: r ? `${(h.w * .05).toFixed(2)} kJ` : '-', n: h.w / 8, v: h.w, q: .5 } }, dt);
  g2();
}; const _cc = new T.Color();

/* ---------- 탭·키보드 ---------- */
const ST = { drop: [S1, '초록 꼭지를 누르면 한 방울, 꾹 누르면 계속 떨어져요'], heat: [S2, '왼쪽 그래프의 점을 눌러 보세요'] };
function go(t) { mkFx(t === 'heat'); document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); document.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== t); $('say')._h = $('why')._h = null; bench.show(ST[t][0]); hint(ST[t][1]); if (t === 'drop') ui(); $('graph').classList.toggle('tap', t === 'heat'); $('mix2').hidden = true; if (t === 'heat' && innerWidth < 1100) hint('아래 그래프의 점을 눌러 보세요'); history.replaceState(null, '', '#t-' + t); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
bench.cv.addEventListener('keydown', e => { if (e.key === ' ' && bench.stage === S1) { e.preventDefault(); release(); hint(''); } });
setTit(); vui(); mkFx(false); reset(); chrome(app, bench); level(() => {}); go(ST[location.hash.slice(3)] ? location.hash.slice(3) : 'drop');
if (bench.stage === S1 && !matchMedia('(prefers-reduced-motion:reduce)').matches) { bench.intro([1.0, 4.75, 3.1], [0, 3.05, 0], 3.6); hint(''); setTimeout(fakeDrop, 500); setTimeout(() => { if (!s.n) hint(ST.drop[1]); }, 3800); }
window.__lab = { bench, s, h, hi, ions, calc, pickB };
