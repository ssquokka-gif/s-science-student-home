// 중화 반응 실험실: 1 한 방울씩 넣기(뷰렛) · 2 섞어서 온도 재기
import { waterDrop, T, $, V, clamp, mat, mesh, rbox, cyl, curve, tube, tex, createBench, seg, html, chrome, todo, plot, glassware, liquid, ionBall, waterMol, sup, formula, snd } from './bench.js';
const app = $('app'), bench = createBench(app), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const ION = { H: ['#e2402e', 'H^+'], OH: ['#2d6fe6', 'OH^−'], Cl: ['#1e9a5c', 'Cl^−'], NO3: ['#1e9a5c', 'NO_3^−'], SO4: ['#1e9a5c', 'SO_4^2−'], Na: ['#9450d6', 'Na^+'], K: ['#9450d6', 'K^+'], Ca: ['#9450d6', 'Ca^2+'] };
const LINE = { H: '#ff7a6b', OH: '#6aa8ff', Cl: '#55d494', NO3: '#55d494', SO4: '#55d494', Na: '#c795ff', K: '#c795ff', Ca: '#c795ff', tot: '#ffc552', w: '#a9e4f5' };
let fx; const mkFx = heat => { fx = formula($('fx'), [{ k: 'H', sym: sup('H^+'), name: heat ? 'HCl에서' : '산이 내놓은 것', color: LINE.H, up: 1 }, '+', { k: 'O', sym: sup('OH^−'), name: heat ? 'NaOH에서' : '염기가 내놓은 것', color: LINE.OH, up: 1 }, '→', { k: 'W', sym: sup('H_2O'), name: '생긴 물', color: LINE.w, up: 1 }, ...(heat ? ['+', { k: 'Q', sym: '열', name: '중화열로 오른 온도', color: '#ffb35c', up: 1 }] : [])]); };
const UNI = { H: 'H⁺', OH: 'OH⁻', Cl: 'Cl⁻', NO3: 'NO₃⁻', SO4: 'SO₄²⁻', Na: 'Na⁺', K: 'K⁺', Ca: 'Ca²⁺' };
const SUB = { HCl: { a: 1, f: 'HCl', z: 1, by: 'Cl' }, HNO3: { a: 1, f: 'HNO_3', z: 1, by: 'NO3' }, H2SO4: { a: 1, f: 'H_2SO_4', z: 2, by: 'SO4' }, NaOH: { a: 0, f: 'NaOH', z: 1, by: 'Na' }, KOH: { a: 0, f: 'KOH', z: 1, by: 'K' }, CaOH2: { a: 0, f: 'Ca(OH)_2', z: 2, by: 'Ca' } };
const nm = k => sup(ION[k][1]), eqn = s => { const o = SUB[s], n = o.z > 1 ? o.z : ''; return o.a ? `${sup(o.f)} → ${n}${nm('H')} + ${nm(o.by)}` : `${sup(o.f)} → ${nm(o.by)} + ${n}${nm('OH')}`; };

/* ================= 1. 한 방울씩 ================= */
const S1 = bench.newStage({ target: [0, 2.62, 0], dir: [.1, .2, 1], size: [5.4, 5.3], az: .8 });
const s = { base: 'HCl', tit: 'NaOH', n0: 5, n: 0, ind: 'btb', sort: true, off: {}, hist: [], hold: false, holdT: 0, q: [] };
const BR = 1.95, BY = .62, BH = 2.4, LV = () => 1.72 + s.n * .02, ions = [], waters = [], drops = [];
let glow, liqC = new T.Color('#f0c33a'), valve, stir, burL, liq, tipP = V(0, 4.05, 0);
{
  const st = S1.scene;
  st.add(mesh(rbox(5.6, .3, 3.8, .12), mat.dark(), [0, .28, .1])); st.add(mesh(cyl(2.12, .05, 60), mat.brushed(), [0, .45, 0])); // 자석 젓개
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
  const bk = glassware(BR, BH, { marks: [[.5, '50'], [.8], [1.1, '100'], [1.4], [1.7, '150'], [2.0]] }); bk.position.y = BY - .14; st.add(bk);
  liq = liquid(BR - .05, '#f0c33a', .34); st.add(liq); glow = new T.PointLight('#ffc81f', 9, 7, 2); glow.position.set(0, BY + 1.1, 0); st.add(glow);
  stir = mesh(new T.CapsuleGeometry(.09, .62, 6, 16), mat.white(), [0, BY + .1, 0]); stir.rotation.z = Math.PI / 2; st.add(stir);
}
const lbT = S1.label(''), lbB = S1.label(''); lbT.pos.set(1.35, 3.75, 0); lbB.pos.set(0, .62, 2.05);
const rndIn = () => { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (BR - .38); return V(Math.cos(a) * r, BY + .35 + Math.random() * (LV() - .65), Math.sin(a) * r); };
function addIon(k, p) { const o = ionBall(k, ION[k][0], ION[k][1]); o.position.copy(p || rndIn()); o.v.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); S1.scene.add(o); ions.push(o); return o; }
const drop1 = o => { S1.scene.remove(o); };
const cnt = k => ions.filter(o => o.kind === k && !o.mate).length + 0;
function calc() { const b = SUB[s.base], t = SUB[s.tit], A = s.n0 * b.z, D = s.n * t.z, r = { [b.by]: s.n0, [t.by]: s.n, H: 0, OH: 0 }; r[b.a ? 'H' : 'OH'] = Math.max(0, A - D); r[b.a ? 'OH' : 'H'] = Math.max(0, D - A); r.w = Math.min(A, D); r.tot = r.H + r.OH + s.n0 + s.n; return r; }
const eq = () => s.n0 * SUB[s.base].z / SUB[s.tit].z, NMAX = () => Math.min(20, Math.ceil(eq() * 2));
function reset() {
  ions.splice(0).forEach(drop1); waters.splice(0).forEach(drop1); drops.splice(0).forEach(o => S1.scene.remove(o)); s.n = 0; s.pk = 0; s.landed = 0; s.hist = []; const b = SUB[s.base];
  for (let i = 0; i < s.n0; i++) { for (let k = 0; k < b.z; k++) addIon(b.a ? 'H' : 'OH'); addIon(b.by); }
  s.hist.push([0, calc()]); s.sn = 0; order(); ui();
}
function fakeDrop() { const d = waterDrop(); d.position.copy(tipP); d.vy = 0; d.gr = 0; d.fake = 1; S1.scene.add(d); drops.push(d); }
const live = () => drops.filter(d => !d.fake).length;
function release() { if (s.n + live() >= NMAX()) return; const d = waterDrop(); d.position.copy(tipP); d.vy = 0; d.gr = 0; S1.scene.add(d); drops.push(d); s.open = .3; }
function land(p) { s.pk = 0;
  s.n++; const t = SUB[s.tit], other = t.a ? 'OH' : 'H', mine = t.a ? 'H' : 'OH'; const q = V(p.x, BY + LV() - .3, p.z);
  const ad = k => { const o = addIon(k, q.clone().add(V((Math.random() - .5) * .3, -Math.random() * .2, (Math.random() - .5) * .3))); o.v.set((Math.random() - .5) * 2, -2.2, (Math.random() - .5) * 2); return o; };
  ad(t.by); for (let k = 0; k < t.z; k++) { const o = ad(mine); let best = null, bd = 1e9; ions.forEach(e => { if (e.kind === other && !e.mate) { const dd = e.position.distanceTo(o.position); if (dd < bd) { bd = dd; best = e; } } }); if (best) { o.mate = best; best.mate = o; } }
  s.hist.push([s.n, calc()]); order(); ui();
}
function order() { // 줄 세우기: 종류마다 한 줄씩
  const b = SUB[s.base], t = SUB[s.tit], ks = [b.a ? 'H' : 'OH', b.by, t.by, b.a ? 'OH' : 'H']; let row = 0; const per = 10, gx = .355, gy = .39;
  ks.forEach(k => { const L = ions.filter(o => o.kind === k && !o.mate); L.forEach((o, i) => { const r = row + Math.floor(i / per), c = i % per; o.slot = V((c - (per - 1) / 2) * gx, r, .62); }); row += Math.ceil(L.length / per); });
  const top = BY + LV() - .3, g = Math.min(gy, (LV() - .55) / Math.max(1, row - 1 || 1)); ions.forEach(o => { if (o.slot) o.slot.y = top - o.slot.y * g; });
}
const LIQ = { btb: { H: ['#ffbe0a', .46], N: ['#12b040', .46], OH: ['#1468ff', .46] }, pp: { H: ['#cfe9f0', .2], N: ['#cfe9f0', .2], OH: ['#ff1f84', .46] } };
const stateOf = c => c.H > 0 ? 'H' : c.OH > 0 ? 'OH' : 'N', KO = { H: '산성', N: '중성', OH: '염기성' };
function ui() {
  const c = calc(), b = SUB[s.base], t = SUB[s.tit], k = stateOf(c), first = b.a ? 'H' : 'OH', second = b.a ? 'OH' : 'H', L = [first, b.by, t.by, second];
  html($('ions'), L.map(i => `<button type="button" data-i="${i}" aria-pressed="${!s.off[i]}" style="--k:${ION[i][0]}"><i></i><span>${nm(i)}</span><b>${c[i]}</b></button>`).join('') + `<button type="button" data-i="tot" aria-pressed="${!s.off.tot}" style="--k:#c77700"><i></i><span>전체</span><b>${c.tot}</b></button>`);
  $('n0v').textContent = `${s.n0}개`; lbT.e.innerHTML = `${sup(t.f)} 수용액`; lbB.set(KO[k]); lbB.e.style.cssText += ';background:' + { H: '#f3c32c;color:#2b1d00', N: '#0b6e57;color:#fff', OH: '#2a63c4;color:#fff' }[k];
  const col = `${{ btb: 'BTB 색은 ', pp: '페놀프탈레인은 ' }[s.ind]}${{ btb: { H: '노란색', N: '초록색', OH: '파란색' }, pp: { H: '무색', N: '무색', OH: '붉은색' } }[s.ind][k]}`;
  if (!s.n) { html($('say'), `비커에 ${sup(b.f)} 수용액이 있어요. 뷰렛 꼭지를 눌러 ${sup(t.f)}을 넣어 보세요.`); html($('why'), `<li>비커: ${eqn(s.base)}</li><li>뷰렛: ${eqn(s.tit)}</li><li>지금 액성은 <b>${KO[k]}</b>, ${col}이에요.</li>`); }
  else if (k === first) { html($('say'), `아직 ${KO[k]}이에요. ${nm(first)} ${c[first]}개가 남았어요.`); html($('why'), `<li>넣은 ${nm(second)}은 곧바로 ${nm(first)}과 만나 <b>물</b>이 돼요. ${nm('H')} + ${nm('OH')} → H<sub>2</sub>O</li><li>${nm(b.by)}은 그대로 ${c[b.by]}개, ${nm(t.by)}은 넣는 만큼 늘어요. 반응하지 않는 <b>구경꾼 이온</b>이에요.</li>${t.z > 1 ? `<li>한 방울에 ${nm(second)}이 2개라 전체 이온 수는 줄어들어요.</li>` : '<li>하나 들어오고 하나 사라져서 전체 이온 수는 그대로예요.</li>'}`); }
  else if (k === 'N') { html($('say'), `딱 중성이에요. ${s.n}방울 만에 완전히 중화됐어요.`); html($('why'), `<li>${nm('H')}과 ${nm('OH')}이 모두 만나 물 ${c.w}개가 됐어요. ${col}이에요.</li><li>남은 건 구경꾼 이온 ${nm(b.by)} ${c[b.by]}개와 ${nm(t.by)} ${c[t.by]}개뿐이에요.</li>`); }
  else { html($('say'), `중성을 지나 ${KO[k]}이 됐어요. ${nm(second)}이 ${c[second]}개 남아돌아요.`); html($('why'), `<li>반응할 ${nm(first)}이 없어서 넣는 ${nm(second)}이 그대로 쌓여요. ${col}이에요.</li><li>이제는 물이 더 생기지 않고 전체 이온 수가 계속 늘어요.</li>`); }
  html($('eqs'), `<b>${b.a ? '산' : '염기'}</b>${eqn(s.base)}<br><b>${t.a ? '산' : '염기'}</b>${eqn(s.tit)}<br><b>중화</b>${nm('H')} + ${nm('OH')} → H<sub>2</sub>O`);
  $('one').disabled = s.n >= NMAX();
  if (k !== 'N') s.eqT = 0; if (s.n >= eq() + 3) tdA.ok('over');
}
const tdA = todo($('todoA'));
// 문제집 그래프처럼 끝까지의 모양을 옅게 깔아 두고, 넣은 만큼 진하게 그려요
const full = ks => { const n = s.n, L = []; for (let i = 0; i <= NMAX(); i++) { s.n = i; L.push([i, calc()]); } s.n = n; return ['tot', ...ks].filter(k => !s.off[k]).map(k => ({ color: LINE[k] + '55', w: 2, pts: L.map(q => [q[0], q[1][k]]), end: false })); };
const g1 = plot($('graph'), () => { const b = SUB[s.base], t = SUB[s.tit], ks = [b.by, t.by, 'H', 'OH'], mx = Math.max(4, ...[0, NMAX()].map(n => { const k = s.n; s.n = n; const v = calc().tot; s.n = k; return v; })), st = mx > 26 ? 2 : 1; return { x: [0, NMAX(), 1], y: [0, mx + .4, st], xl: `넣은 ${{ NaOH: 'NaOH', KOH: 'KOH', CaOH2: 'Ca(OH)₂', HCl: 'HCl', HNO3: 'HNO₃', H2SO4: 'H₂SO₄' }[s.tit]} 방울 수`, yl: '이온 수(개)', top: 74, cur: s.pk ? s.n : null, vline: eq(), vname: '중화점', series: [...full(ks), ...(s.off.tot ? [] : [{ name: '전체', color: LINE.tot, pts: s.hist.map(h => [h[0], h[1].tot]) }]), ...ks.filter(k => !s.off[k]).map((k, i) => ({ name: UNI[k], color: LINE[k], pts: s.hist.map(h => [h[0], h[1][k]]), dash: k === t.by ? [7, 4] : null }))] }; }, v => dropAt(Math.round(v)));
// 그래프를 누르면 그 방울 수의 비커로 바로 가요
function dropAt(n) { if (n === s.n && s.pk) return; s.hold = false; drops.splice(0).forEach(o => S1.scene.remove(o)); s.n = n; s.pk = 1; const c = calc(), b = SUB[s.base], t = SUB[s.tit]; ions.filter(o => o.mate).forEach(o => { o.mate = null; });
  new Set([b.by, t.by, 'H', 'OH']).forEach(k => { const L = ions.filter(o => o.kind === k); while (L.length > c[k]) { const o = L.pop(); drop1(o); ions.splice(ions.indexOf(o), 1); } for (let i = L.length; i < c[k]; i++) addIon(k); });
  while (waters.length > c.w) drop1(waters.pop()); while (waters.length < c.w) { const w = waterMol(); w.position.copy(rndIn()); w.born = 2; S1.scene.add(w); waters.push(w); }
  s.hist = []; for (let i = 0; i <= n; i++) { s.n = i; s.hist.push([i, calc()]); } s.n = n; hint(''); order(); ui(); }
// 물결과 반짝임
const fxs = [], ringG = new T.RingGeometry(.9, 1, 48), sparkT = tex(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(190,240,255,.6)'); g.addColorStop(1, 'rgba(120,220,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
function ripple(p) { for (const d of [0, .14]) { const m = new T.Mesh(ringG, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(p.x, BY + LV() + .01, p.z); m.renderOrder = 6; fxs.push({ m, t: -d, d: .7, f: (u, o) => { o.scale.setScalar(.08 + u * 1.3); o.material.opacity = (1 - u) * .65; } }); S1.scene.add(m); } }
function flash(p) { const m = new T.Sprite(new T.SpriteMaterial({ map: sparkT, transparent: true, depthWrite: false })); m.position.copy(p); m.renderOrder = 5; fxs.push({ m, t: 0, d: .45, f: (u, o) => { o.scale.setScalar(.5 + u * 1.1); o.material.opacity = 1 - u; } }); S1.scene.add(m); }
let tm = 0; const _t = V(0, 0, 0);
S1.tick = dt => {
  tm += dt; stir.rotation.y = tm * 9; s.open = Math.max(0, (s.open || 0) - dt); valve.rotation.x = damp(valve.rotation.x, s.open || s.hold ? Math.PI / 2 : 0, 14, dt);
  if (s.hold) { s.holdT += dt; if (s.first || s.holdT > .42) { release(); s.first = false; s.holdT = 0; } }
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; if (d.gr < .4) { d.gr += dt; d.hang(clamp(d.gr / .4, 0, 1)); continue; } d.ft = (d.ft || 0) + dt; d.fall(d.ft); d.vy += 13 * dt; d.position.y -= d.vy * dt; if (d.position.y < BY + LV()) { S1.scene.remove(d); drops.splice(i, 1); snd.plop(); ripple(d.position); if (!d.fake) land(d.position); } }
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
    if (s.sort && o.slot) { p.lerp(o.slot, 1 - Math.exp(-7 * dt)); const k = damp(o.scale.x, .74, 8, dt); o.scale.setScalar(k); o.face(cp); continue; }
    o.scale.setScalar(damp(o.scale.x, 1, 8, dt));
    o.v.x += (Math.random() - .5) * 9 * dt - p.z * .5 * dt; o.v.z += (Math.random() - .5) * 9 * dt + p.x * .5 * dt; o.v.y += (Math.random() - .5) * 9 * dt; const sp = o.v.length(); if (sp > .8) o.v.multiplyScalar(1 - Math.min(1, dt * 3));
    for (const e of ions) { if (e === o) continue; const dx = p.x - e.position.x, dy = p.y - e.position.y, dz = p.z - e.position.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < .32 && d2 > 1e-6) { const f = dt * 5 * (.57 - Math.sqrt(d2)) / Math.sqrt(d2); o.v.x += dx * f; o.v.y += dy * f; o.v.z += dz * f; } }
    p.addScaledVector(o.v, dt); const R = BR - .34, h = Math.hypot(p.x, p.z); if (h > R) { p.x *= R / h; p.z *= R / h; o.v.x -= p.x * .8; o.v.z -= p.z * .8; } const lo = BY + .3, hi = BY + lv - .28; if (p.y < lo) { p.y = lo; o.v.y = Math.abs(o.v.y); } if (p.y > hi) { p.y = hi; o.v.y = -Math.abs(o.v.y); } o.face(cp);
  }
  waters.forEach(w => { w.born += dt; w.visible = $('wat').checked || w.born < 1.2; w.scale.setScalar(w.born < .35 ? 1 + 1.2 * Math.sin(w.born / .35 * Math.PI) : 1); w.fade(clamp(1.6 - w.born, .34, .95)); w.position.x += Math.sin(tm * .7 + w.id) * .1 * dt; w.position.y = clamp(w.position.y + Math.cos(tm * .5 + w.id) * .1 * dt, BY + .3, BY + lv - .3); w.rotation.z += dt * .4; });
  if (stateOf(c) === 'N' && s.n && !live() && !s.hold) { s.eqT = (s.eqT || 0) + dt; if (s.eqT > .4) { tdA.ok('eq'); if (SUB[s.base].z > 1 || SUB[s.tit].z > 1) tdA.ok('two'); } }
  { const b = SUB[s.base], t = SUB[s.tit], A = s.n0 * b.z, D = s.n * t.z, H = b.a ? A : D, O = b.a ? D : A, M = Math.max(A, NMAX() * t.z); fx.set({ H: { t: `${H}개`, n: H / M, v: H, q: .5 }, O: { t: `${O}개`, n: O / M, v: O, q: .5 }, W: { t: `${c.w}개`, n: c.w / M, v: c.w, q: .5 } }, dt); }
  g1();
};
function setTit() { const a = SUB[s.base].a, L = a ? ['NaOH', 'KOH', 'CaOH2'] : ['HCl', 'HNO3', 'H2SO4'], bad = s.base === 'H2SO4' ? 'CaOH2' : s.base === 'CaOH2' ? 'H2SO4' : ''; if (!L.includes(s.tit) || s.tit === bad) s.tit = L[0]; $('tit').innerHTML = L.map(k => `<button type="button" data-v="${k}" aria-pressed="${k === s.tit}"${k === bad ? ' disabled' : ''}>${sup(SUB[k].f)}</button>`).join(''); }
const pickB = v => { const was = s.base; s.base = v; if (SUB[was].a !== SUB[v].a) s.tit = was; $('acid').set(v); $('acid2').set(v); $('acid').hidden = !SUB[v].a; $('acid2').hidden = !!SUB[v].a; setTit(); reset(); };
seg('acid', pickB); seg('acid2', pickB); seg('tit', v => { s.tit = v; reset(); }); seg('ind', v => { s.ind = v; ui(); });
$('n0').oninput = () => { s.n0 = +$('n0').value; reset(); }; $('one').onclick = () => { release(); hint(''); }; $('again').onclick = reset;
$('swap').onclick = () => pickB(s.tit); // 산과 염기 자리 바꾸기
$('ions').onclick = e => { const b = e.target.closest('button'); if (b) { s.off[b.dataset.i] = !s.off[b.dataset.i]; ui(); } };

/* ================= 2. 섞어서 온도 재기 ================= */
const S2 = bench.newStage({ target: [0, 1.72, .3], dir: [0, .26, 1], size: [5.5, 4.2], az: .8 });
const TOT = 12, T0 = 23, XS = [2, 4, 6, 8, 10], CR = 1.08, CH = 2.1, mlY = v => v / TOT * 1.7;
// 화면은 단계마다 볼 것에 맞춰 다가가요: 섞기 전 두 비커 → 붓기 → 가운데 비커
const NW = () => bench.view.clientWidth < 520, VN = { idle: [[0, 1.3, .3], [5.3, 4.5]], pour: [[0, 1.95, 0], [7.9, 5.6]], react: [[1.45, 1.0, 0], [5.9, 4.7]] };
const VW = { idle: [[0, 1.55, .3], [5.3, 4.3]], pour: [[.2, 2.2, 0], [8.8, 5.2]], react: [[.98, 1.35, 0], [6.6, 3.9]] };
function look(k, cut) { if (h.vw === k) return; h.vw = k; const [t, z] = (NW() ? VN : VW)[k]; S2.view.target.set(...t); S2.view.size = z; if (bench.stage === S2) bench.home(!cut); }
const h = { vw: '', v: 6, conc: 1, T: T0, ph: 'idle', t: 0, w: 0, seen: { 1: {}, 2: {} }, sp: [0, 0] };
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
const cupC = new T.Color('#bfe6f5'), CUPY = .4, CUPH = 1.5, CUPR = 1.62; let cupO = .4, mid;
{
  const st = S2.scene; st.add(mesh(rbox(9.6, .24, 6.4, .1), mat.wood(), [0, .12, -.8]));
  const mk = Array.from({ length: 12 }, (_, i) => [.12 + mlY(i + 1), i % 2 ? String(i + 1) : '']);
  const mkc = x => { const g = new T.Group(); st.add(g); g.add(glassware(CR, CH, { marks: mk, lip: .08, fs: 30, a0: x < 0 ? -1.15 : .62, aw: .55 })); return [g, tiltLiquid(st)]; };
  [cylA, lA] = mkc(-1); [cylB, lB] = mkc(1);
  mid = new T.Group(); st.add(mid); const mg = glassware(CUPR + .05, 2.15, { marks: [[.12 + CUPH / 3, '4'], [.12 + CUPH * 2 / 3, '8'], [.12 + CUPH, '12 mL']], lip: .1, fs: 30, a0: .75, aw: .5 }); mg.position.y = .28; mid.add(mg);
  cupL = liquid(CUPR, '#bfe6f5', .4); mid.add(cupL); warm = new T.PointLight('#ff8a3c', 0, 5, 2); warm.position.set(0, 1.6, .3); mid.add(warm);
  // 디지털 온도계: 옆에 서 있고 탐침만 비커에 담가요
  const bx = new T.Group(); bx.position.set(2.85, 2.25, -.3); mid.add(bx); bx.add(mesh(rbox(1.95, .95, .3, .1), mat.paint('#0f7a62', .35))); mid.add(mesh(cyl(.06, 1.6, 14), mat.steel(), [2.85, 1.05, -.3]), mesh(cyl(.5, .08, 40), mat.dark(), [2.85, .28, -.3]), mesh(tube(curve([[1.95, 2.35, -.4], [1.6, 2.75, -.5], [1.25, 2.7, -.6], [1.2, 2.2, -.6]]), .035, 40, 8), mat.dark()), mesh(cyl(.045, 1.75, 14), mat.steel(), [1.2, 1.35, -.6]));
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 200; const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; scr = { cv, tx, last: '' }; bx.add(mesh(new T.PlaneGeometry(1.7, .664), new T.MeshBasicMaterial({ map: tx, toneMapped: false }), [0, 0, .156], false, false));
  const sm = mat.glass('#cfe6f2', .8); [stA, stB] = [-1, 1].map(k => { const m = new T.Mesh(tube(curve([[k * .72, 2.86, 0], [k * .58, 2.74, 0], [k * .5, 2.0, 0], [k * .48, .8, 0]]), .075, 40, 10), sm); m.visible = false; st.add(m); return m; });
}
const l3 = S2.label('', 'big two'), l4 = S2.label('', 'big two'), lW = S2.label('', 'big wat'), lU = S2.label('', 'unit'); lW.pos.set(0, 2.78, .3);
// 수면 높이를 알려 주는 색 고리
const lvM = [[-1, '#ff7a6b'], [1, '#6aa8ff']].map(([k, c]) => { const m = new T.Mesh(new T.TorusGeometry(CR + .03, .022, 10, 60), new T.MeshBasicMaterial({ color: c })); m.rotation.x = Math.PI / 2; m.renderOrder = 9; S2.scene.add(m); return { m, k }; });
/* 섞기 전 두 비커 속 이온: 종류마다 줄을 세워 바로 셀 수 있어요. 부을 때는 액체를 따라 주둥이로 흘러가요 */
const PR = .15, pre = [[], []];
function fill() { pre.forEach(L => L.splice(0).forEach(o => S2.scene.remove(o))); const m = mix(h.v); [[['H', 'Cl'], m.a, h.v], [['Na', 'OH'], m.b, TOT - h.v]].forEach(([ks, n, v], i) => {
  const one = n <= 3, per = Math.max(6, Math.ceil(n / 4)), rows = one ? 1 : 2 * Math.ceil(n / per), H = mlY(v), g = Math.min(.36, (H - .02) / rows), dx = Math.min(.325, 1.63 / (per - 1)), z = Math.min(1, (g + .02) / .3, dx / .3), y0 = .14 + H - (H - rows * g) / 2 - g / 2;
  for (let j = 0; j < n; j++) ks.forEach((k, q) => { const o = ionBall('p' + k, ION[k][0], ION[k][1], PR); const r = one ? 0 : Math.floor(j / per) + q * Math.ceil(n / per), c = one ? j + q * n : j % per, w = one ? 2 * n : Math.min(per, n); o.sl = V((c - (w - 1) / 2) * dx, y0 - r * g, .34); o.rx = Math.random(); o.ry = Math.random(); o.scale.setScalar(z); S2.scene.add(o); pre[i].push(o); }); }); }
function preTick(g, L, k, left) { const a = g.rotation.z, cs = Math.cos(a), sn = Math.sin(a), u = clamp((Math.abs(a) - .1) / .8, 0, 1); while (L.length > left) S2.scene.remove(L.pop()); L.forEach(o => { const x = o.sl.x + (-k * (CR - .2 - o.rx * .4 * (left / 24)) - o.sl.x) * u, y = o.sl.y + (.3 + o.ry * (CH - .5) - o.sl.y) * u; o.position.set(g.position.x + x * cs - y * sn, g.position.y + x * sn + y * cs, g.position.z + o.sl.z * (1 - u * .5)); o.face(cam2); }); }
/* 컵 속 이온: 부피만큼 쏟아지고, 짝을 만나 물이 되고, 남은 이온만 줄을 서요 */
const hi = [], hw = [], IR = .17, HORD = ['H', 'OH', 'Cl', 'Na'];
const hAdd = (k, sd) => { const o = ionBall('c' + k, ION[k][0], ION[k][1], IR); o.el = k; o.position.set(sd * .5, 2.2, (R2() - .5) * .3); o.v.set((R2() - .5) * 1.2, -2.4, R2() * 1.4); S2.scene.add(o); hi.push(o); }, R2 = Math.random;
const hClear = () => { hi.splice(0).forEach(o => S2.scene.remove(o)); hw.splice(0).forEach(o => S2.scene.remove(o)); h.w = 0; h.sp = [0, 0]; h.gapT = 0; };
function hSlots() { const per = 10, gx = .33, rows = [hw, ...HORD.map(k => hi.filter(o => o.el === k && !o.mate))].filter(L => L.length); let n = 0; rows.forEach(L => n += Math.ceil(L.length / per)); const g = Math.min(.4, (CUPH - .12) / n), z = Math.min(.96, g / .33), y0 = CUPY + CUPH - .06 - (CUPH - .12 - n * g) / 2 - g / 2; let r = 0; rows.forEach(L => { L.forEach((o, i) => { o.slot = V((i % per - (per - 1) / 2) * gx, y0 - (r + Math.floor(i / per)) * g, .55); o.z = z; }); r += Math.ceil(L.length / per); }); }
function hFlash(p) { const m = new T.Sprite(new T.SpriteMaterial({ map: sparkT, transparent: true, depthWrite: false, depthTest: false })); m.position.copy(p); m.renderOrder = 12; m.t = 0; S2.scene.add(m); hf.push(m); } const hf = [];
function hTick(dt) {
  const f = h.f, side = [['H', 'Cl'], ['Na', 'OH']], n = [h.v, (TOT - h.v) * h.conc]; if (h.ph === 'pour') [0, 1].forEach(k => { while (h.sp[k] < Math.floor(f * n[k] + .001)) { h.sp[k]++; side[k].forEach(e => hAdd(e, k ? 1 : -1)); } });
  const top = CUPY + CUPH * f; if (h.ph === 'react' && !h.lined) { h.lined = true; h.gapT = 1.1; hSlots(); } if (h.ph === 'react' && !h.done) { h.gapT -= dt; const free = hi.filter(o => o.el === 'H' && !o.mate), oh = hi.filter(o => o.el === 'OH' && !o.mate); if (free.length && oh.length) { if (h.gapT <= 0 && !hi.some(o => o.mate)) { h.gapT = .65; const a = free[free.length - 1], b = oh[oh.length - 1]; a.mate = b; b.mate = a; } } else if (!hi.some(o => o.mate)) { h.done = true; hSlots(); finish(); } }
  for (let i = hi.length - 1; i >= 0; i--) { const o = hi[i], p = o.position; if (!o) continue; o.face(cam2);
    if (o.mate) { _t.copy(o.mate.position).sub(p); const L = _t.length(); if (L < .2) { const m = o.mate, w = waterMol(.15); w.position.copy(p); w.born = 0; S2.scene.add(w); hw.push(w); hFlash(w.position); snd.tone(1200 + h.w * 60, .13, .07); [o, m].forEach(q => { S2.scene.remove(q); hi.splice(hi.indexOf(q), 1); }); h.w++; hSlots(); i = Math.min(i, hi.length); continue; } p.addScaledVector(_t.normalize(), Math.min(L, dt * (2 + 2 / Math.max(.4, L)))); continue; }
    if (h.lined && o.slot) { p.lerp(o.slot, 1 - Math.exp(-6 * dt)); o.scale.setScalar(damp(o.scale.x, o.z, 8, dt)); continue; }
    const v = o.v; v.x += (R2() - .5) * 12 * dt; v.y += (R2() - .5) * 12 * dt; v.z += ((R2() - .5) * 12 + (p.z < .1 ? 3 : 0)) * dt; const sp = v.length(); if (sp > .9) v.multiplyScalar(1 - Math.min(1, dt * 3.5));
    for (const e of hi) { if (e === o) continue; const dx = p.x - e.position.x, dy = p.y - e.position.y, dz = p.z - e.position.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < .13 && d2 > 1e-6) { const q = dt * 7 * (.36 - Math.sqrt(d2)) / Math.sqrt(d2); v.x += dx * q; v.y += dy * q; v.z += dz * q; } }
    p.addScaledVector(v, dt); const Q = CUPR - .2, r = Math.hypot(p.x, p.z); if (r > Q) { p.x *= Q / r; p.z *= Q / r; v.x -= p.x; v.z -= p.z; } const lo = CUPY + .2; if (p.y < lo) { p.y = lo; v.y = Math.abs(v.y) * .5; } if (p.y > top - .16 && v.y > -1) { p.y = Math.max(lo, top - .16); v.y = -Math.abs(v.y); } }
  hw.forEach(w => { w.born += dt; w.scale.setScalar((w.z || 1) * (w.born < .35 ? 1 + 1.3 * Math.sin(w.born / .35 * Math.PI) : 1)); if (w.slot) w.position.lerp(w.slot, 1 - Math.exp(-5 * dt)); });
  for (let i = hf.length - 1; i >= 0; i--) { const m = hf[i]; m.t += dt; const u = m.t / .45; m.scale.setScalar(.4 + u); m.material.opacity = 1 - u; if (u >= 1) { S2.scene.remove(m); m.material.dispose(); hf.splice(i, 1); } }
}
const cam2 = bench.cam.position, tdB = todo($('todoB')), NAME = v => { const p = h.conc === 1 ? { 2: 'A', 6: 'B', 10: 'C' } : { 2: 'A', 8: 'B', 10: 'C' }; return p[v] || ''; };
function vui() { if (bench.stage === S2) html($('eqs'), `<b>중화</b>HCl + NaOH → H<sub>2</sub>O + NaCl<br><b>이온</b>${nm('H')} + ${nm('OH')} → H<sub>2</sub>O + 열`); $('va').textContent = `HCl ${h.v} mL`; $('vb').textContent = `NaOH ${TOT - h.v} mL`; $('vol').value = h.v; const ab = mix(h.v); l3.e.innerHTML = `HCl <b>${h.v} mL</b><small>${nm('H')} ${ab.a}개, ${nm('Cl')} ${ab.a}개</small>`; l4.e.innerHTML = `NaOH <b>${TOT - h.v} mL</b><small>${nm('Na')} ${ab.b}개, ${nm('OH')} ${ab.b}개</small>`; html(lU.e, h.conc === 1 ? '1 mL에 1개로 세요' : 'HCl 1개, NaOH 2개 (1 mL마다)'); fill(); table(); }
// 점을 누르면 먼저 두 용액을 정확히 담아 놓고, 섞기를 눌러야 부어요
function prep(v) { h.v = v; h.pre = true; ready(); vui(); hint(''); snd.plop(); }
const ready = () => { h.ph = 'idle'; h.t = 0; h.T = T0; h.done = h.lined = false; hClear(); look('idle'); };
function run(v) { h.v = v; ready(); vui(); h.ph = 'pour'; look('pour'); hint(''); snd.noise(1.7, .12, 900, .7); }
function finish() { const S = h.seen[h.conc]; S[h.v] = 1; if (S[2] && S[10] && (S[6] || S[8])) tdB.ok('three'); if (h.conc === 1 && h.v === 6) tdB.ok('peak'); if (h.conc === 2 && h.v === 8) tdB.ok('two'); table(); }
function table() { // 점마다 비교: 실행해 본 점만 채워요
  const S = h.seen[h.conc], dot = (k, n) => `<i style="--k:${ION[k][0]}"></i>`.repeat(n), row = (t, f) => `<tr><th>${t}</th>${XS.map(v => { const m = mix(v), on = S[v]; return on ? f(m, v) : '<td>?</td>'; }).join('')}</tr>`, td = (x, c = '') => `<td class="${c}">${x}</td>`;
  html($('cmpt'), `<tr><th></th>${XS.map(v => `<th><button type="button" data-v="${v}" aria-label="HCl ${v} mL 섞어 보기">${NAME(v) || v + ' mL'}</button></th>`).join('')}</tr>` + row('액성', m => td(KO[m.k], m.k)) + row('남은 이온', m => td(m.k === 'N' ? '없음' : `${nm(m.k)} ${m.H + m.OH}개`)) + row('생긴 물', m => td(`${m.w}개`)) + row('구경꾼', m => td(`${nm('Cl')} ${m.a}<br>${nm('Na')} ${m.b}`)) + row('온도', m => td(`${m.T} ℃`)));
}
$('cmpt').onclick = e => { const b = e.target.closest('button'); if (b) prep(+b.dataset.v); };
$('vol').oninput = () => { h.v = +$('vol').value; h.pre = true; ready(); vui(); hint(''); }; seg('conc', v => { h.conc = +v; ready(); vui(); });
$('mix').onclick = $('mix2').onclick = () => run(h.v); $('clr').onclick = () => { h.seen = { 1: {}, 2: {} }; ready(); vui(); };
const DOTC = { H: '#ffbe0a', N: '#12b040', OH: '#1468ff' };
const g2 = plot($('graph'), () => { const S = h.seen[h.conc], top = h.conc === 1 ? 29.6 : 31.6, pt = XS.map(v => ({ x: v, y: mix(v).T, label: NAME(v), now: h.v === v && (h.pre || h.ph !== 'idle'), color: S[v] ? DOTC[mix(v).k] : null })); if (!XS.includes(h.v)) pt.push({ x: h.v, y: mix(h.v).T, now: h.pre || h.ph !== 'idle', color: S[h.v] ? DOTC[mix(h.v).k] : null }); return { x: [0, 12, 2], y: [21.4, top + .5, 1], yt: Array.from({ length: h.conc === 1 ? 7 : 9 }, (_, i) => 23 + i), brk: true, top: 50, tags: (B => [{ x: B / 2, y: 22.2, t: '염기성', color: '#8fb8ff' }, { x: B, y: 22.2, t: '중성', color: '#7be0a0' }, { x: (B + 12) / 2, y: 22.2, t: '산성', color: '#ffd76a' }])(h.conc === 1 ? 6 : 8), xt: Array.from({ length: 11 }, (_, i) => i + 1), rows: [{ name: 'HCl(mL)', f: v => v, color: LINE.H }, { name: 'NaOH(mL)', f: v => TOT - v, color: LINE.OH }], xl: '', yl: '최고 온도(℃)  점을 눌러 보세요', series: [{ color: '#ffb35c', w: 3, pts: XS.map(v => [v, mix(v).T]) }], points: pt }; }, x => { const v = clamp(Math.round(x), 1, 11); if (v === h.v && (h.pre || h.ph !== 'idle')) return; h.seen[h.conc][v] ? doneAt(v) : prep(v); });
// 이미 섞어 본 점은 섞은 뒤 모습으로 바로 가요
function doneAt(v) { h.v = v; ready(); vui(); const m = mix(v); Object.assign(h, { ph: 'react', t: 2, f: 1, sl: 1, aw: 1, w: m.w, T: m.T, lined: true, done: true }); [['H', m.H], ['OH', m.OH], ['Cl', m.a], ['Na', m.b]].forEach(([k, n]) => { for (let i = 0; i < n; i++) hAdd(k, 1); }); for (let i = 0; i < m.w; i++) { const w = waterMol(.15); w.born = 2; S2.scene.add(w); hw.push(w); } hSlots(); [...hi, ...hw].forEach(o => o.position.copy(o.slot)); look('react'); finish(); }
S2.tick = dt => {
  h.t += dt; let tl = 0; if (h.ph === 'idle') h.f = 0; if (h.ph === 'pour') { tl = clamp(h.t / .7, 0, 1); h.f = clamp((h.t - .7) / 1.7, 0, 1); if (h.t > 2.7) { h.ph = 'react'; h.t = 0; } } if (h.ph === 'react') { h.f = 1; tl = clamp(1 - h.t / .7, 0, 1); }
  const f = h.f, e = tl * tl * (3 - 2 * tl), M = mix(h.v);
  // 섞기 전에는 두 비커가 앞에, 가운데 비커는 뒤에 있다가 부을 때 자리를 바꿔요
  h.sl = damp(h.sl ?? 0, h.ph === 'idle' ? 0 : 1, 6, dt); h.aw = damp(h.aw ?? 0, h.ph === 'react' && h.t > .7 ? 1 : 0, 5, dt); const sl = h.sl; mid.position.z = -2.5 * (1 - sl);
  [[cylA, lA, h.v, -1], [cylB, lB, TOT - h.v, 1]].forEach(([g, l, v, k], i) => {
    const left = mlY(v) * (1 - f), th = e ? pourTilt(Math.max(.02, left)) : 0, sn = Math.sin(th), cs = Math.cos(th), hx = k * (1.32 + 1.75 * sl + 3.2 * h.aw), hz = .55 * (1 - sl), X = k * .72 + k * (CR * cs + CH * sn), Y = 2.9 - (CH * cs - CR * sn); // 주둥이가 늘 가운데 비커 위
    g.rotation.z = k * th * e; g.position.set(hx + (X - hx) * e, .28 + (Y - .28) * e + Math.sin(e * Math.PI) * .4, hz); l.set(g, left); preTick(g, pre[i], k, h.ph === 'idle' ? 99 : h.ph === 'pour' ? 2 * Math.ceil((i ? M.b : M.a) * (1 - f) - .001) : 0);
  });
  const idle = h.ph === 'idle', nw = bench.view.clientWidth < 520; $('mix2').hidden = !idle; $('mix').disabled = h.ph === 'pour' || h.ph === 'react' && !h.done;
  lvM.forEach(o => { const g = o.k < 0 ? cylA : cylB; o.m.visible = idle; o.m.position.set(g.position.x, .28 + .12 + mlY(o.k < 0 ? h.v : TOT - h.v), g.position.z); });
  l3.on = l4.on = lU.on = idle; l3.pos.set(cylA.position.x - (nw ? .25 : 0), nw ? .2 : -.12, 1.75); l4.pos.set(cylB.position.x + (nw ? .25 : 0), nw ? .2 : -.12, 1.75); lU.pos.set(0, 2.62, .55);
  if (h.ph === 'react' && h.t > .5) look('react');
  $('ba').hidden = h.ph !== 'react'; if (h.ph === 'react') { const c = k => hi.filter(o => o.el === k).length, bf = [M.a, M.b, M.a, M.b, 0], af = [c('H'), c('OH'), c('Cl'), c('Na'), h.w]; html($('ba'), `<tr><th></th>${['H', 'OH', 'Cl', 'Na'].map(k => `<th style="--k:${LINE[k]}">${nm(k)}</th>`).join('')}<th style="--k:${LINE.w}">물</th></tr>` + [['섞기 전', bf], [h.done ? '섞은 뒤' : '지금', af]].map(([t, L]) => `<tr><th>${t}</th>${L.map((n, i) => `<td class="${L === af && n !== bf[i] ? 'ch' : ''}">${n}개</td>`).join('')}</tr>`).join('')); }
  lW.on = h.ph === 'react' && !nw; html(lW.e, `물 <b>${h.w}개</b> · ${T0} ℃ → <b>${T0 + h.w} ℃</b>`);
  stA.visible = stB.visible = h.ph === 'pour' && f > 0 && f < 1; cupL.set(CUPY, CUPH * f); hTick(dt);
  // 액성에 따라 BTB 색이 바뀌고, 물이 생길 때마다 온도가 1 ℃씩 올라요
  const nH = hi.filter(o => o.el === 'H').length, nO = hi.filter(o => o.el === 'OH').length, st = nH > nO ? 'H' : nO > nH ? 'OH' : 'N'; if (f > .05) { const [c, o] = LIQ.btb[st]; cupC.lerp(_cc.set(c), 1 - Math.exp(-4 * dt)); cupO = damp(cupO, o, 4, dt); } else cupC.set('#bfe6f5'); cupL.tint(cupC, cupO);
  h.T = damp(h.T, T0 + h.w, 5, dt); if (Math.abs(h.T - T0 - h.w) < .03) h.T = T0 + h.w; warm.intensity = damp(warm.intensity, h.w * 1.3, 5, dt);
  const s0 = h.T.toFixed(1); if (scr.last !== s0) { scr.last = s0; const x = scr.cv.getContext('2d'); x.fillStyle = '#d9e8dd'; x.fillRect(0, 0, 512, 200); x.fillStyle = '#12302a'; x.font = '800 150px Arial'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(s0, 372, 108); x.font = '800 76px Arial'; x.fillText('°C', 492, 92); scr.tx.needsUpdate = true; }
  const P = NAME(h.v) ? `${NAME(h.v)}점: ` : '';
  if (h.ph === 'idle' && h.pre) { html($('say'), `${P}HCl ${h.v} mL와 NaOH ${TOT - h.v} mL를 준비했어요. 섞기를 눌러 보세요.`); html($('why'), `<li>HCl ${h.v} mL에는 ${nm('H')}이 ${M.a}개, NaOH ${TOT - h.v} mL에는 ${nm('OH')}이 ${M.b}개 들어 있어요.</li><li>물이 몇 개 생기고 온도가 몇 도가 될지 먼저 생각해 보세요.</li>`); }
  else if (h.ph === 'idle') { html($('say'), '섞기를 누르거나 그래프의 점을 골라 보세요.'); html($('why'), '<li>H<sup>+</sup>과 OH<sup>−</sup>이 만나 물이 생길 때 나오는 열이 <b>중화열</b>이에요.</li>'); }
  else if (!h.done) { html($('say'), h.ph === 'pour' ? `${P}HCl ${h.v} mL와 NaOH ${TOT - h.v} mL를 부어요.` : `${P}${nm('H')}과 ${nm('OH')}이 만나 물이 돼요.`); html($('why'), `<li>${nm('H')} ${M.a}개와 ${nm('OH')} ${M.b}개가 들어가요.</li><li>지금까지 물이 <b>${h.w}개</b> 생겨 온도가 <b>${h.w} ℃</b> 올랐어요.</li>`); }
  else { html($('say'), M.k === 'N' ? `${P}물 ${M.w}개가 생겨 ${T0} ℃에서 ${M.T} ℃로 올랐어요. 가장 높아요.` : `${P}물 ${M.w}개가 생겨 ${T0} ℃에서 ${M.T} ℃로 올랐어요.`); html($('why'), M.k === 'N' ? `<li>${nm('H')}과 ${nm('OH')}의 수가 똑같아 남김없이 만났어요. 액성은 <b>중성</b>이에요.</li><li>남은 것은 구경꾼 이온 ${nm('Cl')} ${M.a}개, ${nm('Na')} ${M.b}개예요.</li>` : `<li>${nm(M.k === 'H' ? 'OH' : 'H')}이 모자라 ${nm(M.k)}이 ${M.H + M.OH}개 남았어요. 액성은 <b>${KO[M.k]}</b>이에요.</li><li>구경꾼 이온은 ${nm('Cl')} ${M.a}개, ${nm('Na')} ${M.b}개로 넣은 부피만큼 들어 있어요.</li>`); }
  const r = h.ph !== 'idle'; fx.set({ H: { t: `${M.a}개`, n: M.a / 20, v: M.a, q: .5 }, O: { t: `${M.b}개`, n: M.b / 20, v: M.b, q: .5 }, W: { t: r ? `${h.w}개` : '-', n: h.w / 8, v: h.w, q: .5 }, Q: { t: r ? `${h.w} ℃` : '-', n: h.w / 8, v: h.w, q: .5 } }, dt);
  g2();
}; const _cc = new T.Color();

/* ---------- 탭·키보드 ---------- */
const ST = { drop: [S1, '초록 꼭지를 누르면 한 방울, 꾹 누르면 계속 떨어져요'], heat: [S2, ''] };
function go(t) { $('ba').hidden = true; mkFx(t === 'heat'); document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); document.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== t); $('say')._h = $('why')._h = null; bench.show(ST[t][0]); hint(ST[t][1]); if (t === 'drop') ui(); else vui(); $('mix2').hidden = true; history.replaceState(null, '', '#t-' + t); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
bench.cv.addEventListener('keydown', e => { if (e.key === ' ' && bench.stage === S1) { e.preventDefault(); release(); hint(''); } });
setTit(); vui(); mkFx(false); reset(); chrome(app, bench); document.body.dataset.level = '고'; go(ST[location.hash.slice(3)] ? location.hash.slice(3) : 'drop');
if (bench.stage === S1 && !matchMedia('(prefers-reduced-motion:reduce)').matches) { bench.intro([1.0, 4.75, 3.1], [0, 3.05, 0], 3.6); hint(''); setTimeout(fakeDrop, 500); setTimeout(() => { if (!s.n) hint(ST.drop[1]); }, 3800); }
window.__lab = { bench, s, h, hi, ions, calc, pickB };
