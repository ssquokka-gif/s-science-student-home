// 중화 적정 곡선 실험실: 산·염기 수용액을 뷰렛으로 적정하며 pH 곡선과 입자 수를 봐요  (완자 화학 반응의 세계 Ⅰ-2)
import { T, $, V, clamp, mat, mesh, rbox, cyl, tex, createBench, html, chrome, todo, glassware, liquid, ionBall, sup, formula, snd, fitCv, FONT } from './bench.js';
const app = $('app'), bench = createBench(app), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), R = Math.random;
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const KW = 1e-14, V0 = 20, CC = .1, VE = 20, VMAX = 40, DROP = .05, MM = .4;
const fp = v => (Math.round(v * 100) / 100).toFixed(2).replace(/0$/, '');

/* ---------- 짝: 비커 용액 + 뷰렛 용액 (교재 Kₐ·K_b) ---------- */
const COMBO = {
  SS: { tab: 'a', name: '강산 HCl ← 강염기 NaOH', acid: { strong: 1 }, base: { strong: 1 }, side: 'a', rec: ['mo', 'pp'] },
  SW: { tab: 'a', name: '강산 HCl ← 약염기 NH₃', acid: { strong: 1 }, base: { Kb: 1.8e-5 }, side: 'a', rec: ['mo'] },
  WS: { tab: 'a', name: '약산 CH₃COOH ← 강염기 NaOH', acid: { Ka: 1.8e-5 }, base: { strong: 1 }, side: 'a', rec: ['pp'] },
  bSS: { tab: 'b', name: '강염기 NaOH ← 강산 HCl', acid: { strong: 1 }, base: { strong: 1 }, side: 'b', rec: ['mo', 'pp'] },
  bWS: { tab: 'b', name: '약염기 NH₃ ← 강산 HCl', acid: { strong: 1 }, base: { Kb: 1.8e-5 }, side: 'b', rec: ['mo'] }
};
const IND = { mo: { n: '메틸 오렌지', lo: 3.1, hi: 4.4, c0: '#e5352b', c1: '#f3c518' }, mr: { n: '메틸 레드', lo: 4.2, hi: 6.3, c0: '#e5352b', c1: '#f0c21a' }, btb: { n: 'BTB', lo: 6.0, hi: 7.6, c0: '#f3c518', c1: '#1468ff' }, pp: { n: '페놀프탈레인', lo: 8.2, hi: 10.0, c0: '#cfe9f0', c1: '#ff1f84' } };
const s = { line: 1, act: 0, tab: 'a', cb: 'SS', ind: 'btb', Vb: 0, hist: [], hold: false, off: {}, seen: {}, drops: 0 };
const cb = () => COMBO[s.cb];

/* 전하 균형으로 [H3O+]를 구해요 (물의 자동 이온화 포함) */
function chem(Vb, c = cb(), p = { V0, Ca: CC, Cb: CC }) {
  const Vt = p.V0 + Vb, nA = c.side === 'a' ? p.Ca * p.V0 : p.Cb * Vb, nB = c.side === 'a' ? p.Cb * Vb : p.Ca * p.V0, Ta = nA / Vt, Tb = nB / Vt, Ka = c.acid.strong ? 1e9 : c.acid.Ka, Ka2 = c.base.strong ? 1e-30 : KW / c.base.Kb;
  const fa = h => Ka / (Ka + h), fc = h => c.base.strong ? 1 : h / (Ka2 + h);
  let lo = -14, hi = 1; for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2, h = 10 ** m; (h + Tb * fc(h) - Ta * fa(h) - KW / h > 0 ? hi = m : lo = m); }
  const h = 10 ** ((lo + hi) / 2), oh = KW / h, an = Ta * fa(h), ca = Tb * fc(h);
  return { pH: -Math.log10(h), Vt, H: h * Vt, OH: oh * Vt, A: an * Vt, HA: (Ta - an) * Vt, C: ca * Vt, B: (Tb - ca) * Vt, nA, nB };
}
const eqV = () => VE;
const eqPH = () => chem(VE).pH;

/* ---------- 입자 ---------- */
const KD = { H3O: ['#e2402e', 'H_3O^+', 'H₃O⁺'], OH: ['#2d6fe6', 'OH^−', 'OH⁻'], Cl: ['#1e9a5c', 'Cl^−', 'Cl⁻'], A: ['#1e9a5c', 'A^−', 'A⁻'], HA: ['#6b7f8e', 'HA', 'HA'], Na: ['#9450d6', 'Na^+', 'Na⁺'], BH: ['#9450d6', 'BH^+', 'BH⁺'], B: ['#6b7f8e', 'B', 'B'] };
const LC = { H3O: '#ff7a6b', OH: '#6aa8ff', Cl: '#55d494', A: '#55d494', HA: '#b9c6cf', Na: '#c795ff', BH: '#c795ff', B: '#b9c6cf' };
function amounts(c = chem(s.Vb)) { // 각 입자의 개수(0.1 mmol = 1개)
  const o = cb(), r = {}, f = x => { const u = x / MM; return u > .01 ? Math.max(1, Math.round(u + 1e-9)) : 0; };
  r.H3O = f(c.H); r.OH = f(c.OH);
  if (o.acid.strong) r[o.side === 'a' ? 'Cl' : 'Cl'] = f(c.A); else { r.A = f(c.A); r.HA = f(c.HA); }
  if (o.base.strong) r.Na = f(c.C); else { r.BH = f(c.C); r.B = f(c.B); }
  return r;
}
const KORD = () => { const o = cb(); return ['H3O', 'OH', ...(o.acid.strong ? ['Cl'] : ['A', 'HA']), ...(o.base.strong ? ['Na'] : ['BH', 'B'])]; };

/* ================= 3D ================= */
const S1 = bench.newStage({ target: [0, 3.15, 0], dir: [.1, .17, 1], size: [5.6, 6.6], az: .8 });
const BR = 1.55, BY = .5, BH = 2.3, LV0 = 1.55;
let liq, glow, burL, valve; const parts = [], drops = [], tipP = V(0, 3.75, 0);
{
  const st = S1.scene;
  st.add(mesh(rbox(5.6, .3, 3.6, .12), mat.dark(), [0, .28, .1])); st.add(mesh(cyl(1.8, .05, 60), mat.brushed(), [0, .45, 0]));
  st.add(mesh(cyl(.085, 6.6, 20), mat.steel(), [-2.2, 3.4, -1.25]), mesh(rbox(1.7, .16, 1.2, .06), mat.dark(), [-2.2, .08, -1.45]));
  const arm = mesh(cyl(.07, 2.35, 16), mat.steel(), [-1.1, 5.2, -.62]); arm.lookAt(0, 5.2, 0); arm.rotateX(Math.PI / 2); st.add(arm); st.add(mesh(rbox(.34, .42, .34, .06), mat.dark(), [-2.2, 5.2, -1.25]));
  const bu = new T.Mesh(cyl(.23, 2.3, 40, .23, true), mat.glass('#eaf6f8', .3)); bu.position.set(0, 5.6, 0); bu.renderOrder = 6; st.add(bu);
  const mk = tex(128, 1024, (x, w, hh) => { x.clearRect(0, 0, w, hh); x.fillStyle = '#ffffff'; for (let i = 0; i <= 50; i++) { const y = 20 + i * 19.6, b = i % 10 === 0; x.fillRect(0, y, b ? 58 : i % 5 ? 26 : 40, b ? 5 : 3); if (b) { x.font = '800 34px Arial'; x.fillText(i, 66, y + 13); } } });
  const mq = new T.Mesh(new T.CylinderGeometry(.24, .24, 2.3, 24, 1, true, -.35, 1.35), new T.MeshBasicMaterial({ map: mk, transparent: true, depthWrite: false, toneMapped: false })); mq.position.copy(bu.position); mq.renderOrder = 8; st.add(mq);
  burL = liquid(.19, '#cfe0ff', .6); st.add(burL);
  const tp = new T.Mesh(new T.LatheGeometry([[.23, .75], [.2, .6], [.09, .5], [.09, .3], [.05, 0]].map(p => new T.Vector2(...p)), 32), mat.glass('#eaf6f8', .42)); tp.position.set(0, 3.55, 0); st.add(tp);
  valve = new T.Group(); valve.position.set(0, 4.05, 0); st.add(valve); const bd = mesh(cyl(.13, .52, 28), mat.paint('#f7f8f7', .3)); bd.rotation.z = Math.PI / 2; valve.add(bd); valve.add(mesh(rbox(.14, .92, .2, .06), mat.paint('#0f9a78', .3), [.36, 0, 0]));
  const hit = new T.Mesh(new T.BoxGeometry(1.9, 1.5, 1.4), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.set(.2, 4.05, 0); st.add(hit);
  S1.drag(hit, { start() { s.hold = true; s.act = 1; hint(''); }, move() {}, end() { s.hold = false; } });
  const bk = glassware(BR, BH, { marks: [[.55, '50'], [.95], [1.35, '100'], [1.75]] }); bk.position.y = BY - .12; st.add(bk);
  liq = liquid(BR - .05, '#cfe9f0', .3); st.add(liq); liq.set(BY - .08, LV0);
  glow = new T.PointLight('#cfe9f0', 6, 7, 2); glow.position.set(0, BY + 1, 0); st.add(glow);
  st.add(mesh(new T.CapsuleGeometry(.09, .55, 6, 16), mat.white(), [0, BY + .1, 0]).rotateZ(Math.PI / 2));
}
const lbA = S1.label(''), lbT = S1.label(''); lbA.pos.set(0, BY + BH + .3, BR * .6); lbT.pos.set(1.35, 4.5, 0);
const rndIn = () => { const a = R() * 6.283, r = Math.sqrt(R()) * (BR - .35); return V(Math.cos(a) * r, BY + .3 + R() * (LV0 - .55), Math.sin(a) * r); };
function addP(k) { const o = ionBall(k, KD[k][0], KD[k][1], .2); o.position.copy(rndIn()); o.v.set(R() - .5, R() - .5, R() - .5); o.scale.setScalar(.01); S1.scene.add(o); parts.push(o); }
function sync(want) {
  for (let i = parts.length - 1; i >= 0; i--) if (!(parts[i].kind in want)) { S1.scene.remove(parts[i]); parts.splice(i, 1); }
  for (const k in want) { let L = parts.filter(o => o.kind === k); while (L.length > want[k]) { const o = L.pop(); S1.scene.remove(o); parts.splice(parts.indexOf(o), 1); } while (L.length < want[k]) { addP(k); L = parts.filter(o => o.kind === k); } }
}
const indCol = (id, pH) => { const i = IND[id], u = clamp((pH - i.lo) / (i.hi - i.lo), 0, 1); return new T.Color(i.c0).lerp(new T.Color(i.c1), u); };
let liqC = new T.Color('#cfe9f0');
const KOs = pH => pH < 6.95 ? '산성' : pH > 7.05 ? '염기성' : '중성';

/* ---------- 화면 ---------- */
const nm = k => sup(KD[k][1]);
const tdA = todo($('todoA')), tdB = todo($('todoB')), td = () => s.tab === 'a' ? tdA : tdB;
let fx, fxSig = '';
function mkFx() {
  const o = cb(), a = o.side === 'a';
  fx = formula($('fx'), [{ k: 'L', sym: a ? '산' : '염기', name: '비커에 남은 양', color: a ? '#ff7a6b' : '#6aa8ff', up: 1 }, '+', { k: 'T', sym: a ? '염기' : '산', name: '뷰렛에서 넣은 양', color: a ? '#6aa8ff' : '#ff7a6b', up: 1 }, '→', { k: 'W', sym: sup('H_2O'), name: '생긴 양', color: '#a9e4f5', up: 1 }, '+', { k: 'S', sym: '염', name: '생긴 양', color: '#c795ff', up: 1 }]);
}
function pickUI() {
  html($('pick'), Object.keys(COMBO).filter(k => COMBO[k].tab === s.tab).map(k => `<button type="button" data-v="${k}" aria-pressed="${s.cb === k}">${COMBO[k].name}</button>`).join(''));
  const rec = cb().rec;
  html($('ind'), Object.keys(IND).map(k => `<button type="button" data-v="${k}" aria-pressed="${s.ind === k}">${IND[k].n}<small>${IND[k].lo}~${IND[k].hi}${rec.includes(k) ? ' · 권장' : ''}</small></button>`).join(''));
  $('indn').textContent = '교재 권장: ' + rec.map(k => IND[k].n).join(', ');
}
function reset() { $('mq').hidden = true; s.Vb = 0; s.hist = [[0, chem(0).pH]]; s.drops = 0; drops.splice(0).forEach(d => S1.scene.remove(d)); s.fitStart = null; ui(); }
function ui() {
  const o = cb(), c = chem(s.Vb), want = amounts(c); sync(want); pickUI(); if (!fx || fxSig !== s.cb) { fxSig = s.cb; mkFx(); }
  const ks = KORD(), side = o.side === 'a';
  $('ions').innerHTML = ks.map(k => `<button type="button" data-i="${k}" aria-pressed="${!s.off[k]}" style="--k:${KD[k][0]}"><i></i><span>${nm(k)}</span><b>${want[k]}개</b></button>`).join('');
  $('r_v').textContent = `${s.Vb.toFixed(2).replace(/\.?0+$/, '') || '0'} mL`; $('r_p').textContent = fp(c.pH);
  lbA.set(`pH ${fp(c.pH)}  ${KOs(c.pH)}`); lbT.set(side ? '0.1 M ' + (o.base.strong ? 'NaOH' : 'NH₃') : '0.1 M HCl');
  const eq = Math.abs(s.Vb - VE) < .03, T = side ? '염기' : '산', B = side ? '산' : '염기';
  if (!s.Vb) { html($('say'), `비커에는 0.1 M ${side ? (o.acid.strong ? 'HCl' : 'CH₃COOH') : (o.base.strong ? 'NaOH' : 'NH₃')} ${V0} mL가 있어요. 뷰렛 꼭지를 눌러 ${T}을 넣어 보세요.`); html($('why'), `<li>처음 pH는 <b>${fp(c.pH)}</b>이에요.</li><li>중화점은 ${B}이 낸 H⁺(또는 OH⁻)의 양과 ${T}이 낸 양이 같아지는 <b>${VE} mL</b>예요(0.1 M × 20 mL = 2 mmol).</li>`); }
  else if (eq) { html($('say'), `중화점이에요. ${VE} mL 넣었고 pH는 ${fp(c.pH)}예요.`); html($('why'), `<li>${o.acid.strong && o.base.strong ? '강산과 강염기가 만나 생긴 염은 가수 분해하지 않아 <b>pH 7</b>이에요.' : o.base.strong ? '생긴 CH₃COONa의 CH₃COO⁻가 물과 반응해 OH⁻를 내놓아 pH가 7보다 <b>커요</b>.' : '생긴 NH₄Cl의 NH₄⁺가 물과 반응해 H₃O⁺를 내놓아 pH가 7보다 <b>작아요</b>.'}</li><li>${B}과 ${T}의 양(mol)이 같아 둘 다 모두 반응했어요.</li>`); }
  else if (s.Vb < VE) { html($('say'), `아직 중화점 전이에요. ${(VE - s.Vb).toFixed(1).replace(/\.0$/, '')} mL를 더 넣어야 해요.`); html($('why'), `<li>넣은 ${T}은 ${B}과 만나 곧바로 물이 돼요. 물이 ${(Math.min(c.nA, c.nB) / MM).toFixed(0)}개 생겼어요.</li><li>pH는 서서히 오르다가(내려가다가) 중화점 가까이에서 갑자기 변해요.</li>`); }
  else { html($('say'), `중화점을 지났어요. 넣은 ${T}이 남아돌아 pH가 ${side ? '높아졌어요' : '낮아졌어요'}.`); html($('why'), `<li>반응할 ${B}이 없어 ${T}의 ${side ? 'OH⁻' : 'H₃O⁺'}가 쌓여요.</li><li>중화점 근처 구간에서 pH가 가장 가파르게 변해요.</li>`); }
  if (s.fitStart === null && s.Vb < VE - .3) s.fitStart = 1;
  if (s.act && s.Vb > VE + .3 && s.fitStart && o.rec.includes(s.ind)) td().ok('fit');
  if (s.gtap && Math.abs(s.Vb - VE) <= 1.5) td().ok('jump');
  if (s.tab !== 'q') { html($('why'), ''); eqn(c); endQuiz(); }
}
const EQD = { a: new Set(), b: new Set() };

/* ---------- 그래프: 교재처럼 x 0~40 mL, pH 0~14 ---------- */
let gm = { L: 46, w: 300 };
function draw() {
  const f = fitCv($('graph')); if (!f) return; const { x, W, H } = f, sm = H < 170, L = sm ? 30 : 46, B = sm ? 28 : 40, Tp = sm ? 16 : 22, h = Math.min(H - B - Tp, Math.round((W - L - 14) / 1.5)), w = Math.min(W - L - 14, Math.round(h * 1.8)), X = v => L + v / VMAX * w, Y = v => Tp + h - v / 14 * h, o = cb();
  gm = { L, w }; x.font = FONT(sm ? 11 : 13); x.textBaseline = 'middle';
  const rec = IND[s.ind], by = Y(rec.hi), bh = Y(rec.lo) - by; x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(L, by, w, bh); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.setLineDash([2, 3]); x.strokeRect(L + .5, by + .5, w - 1, bh); x.setLineDash([]);
  x.textAlign = 'right'; for (let v = 0; v <= 14; v += 2) { x.strokeStyle = v === 7 ? 'rgba(200,228,232,.4)' : 'rgba(160,205,215,.13)'; x.beginPath(); x.moveTo(L, Y(v) + .5); x.lineTo(L + w, Y(v) + .5); x.stroke(); x.fillStyle = '#a9c4c9'; x.fillText(v, L - 6, Y(v)); }
  x.textAlign = 'center'; for (let v = 0; v <= VMAX; v += 10) { x.strokeStyle = 'rgba(160,205,215,.13)'; x.beginPath(); x.moveTo(X(v) + .5, Tp); x.lineTo(X(v) + .5, Tp + h); x.stroke(); x.fillStyle = '#a9c4c9'; x.fillText(v, X(v), Tp + h + 13); }
  x.fillStyle = '#e6f1f2'; x.textAlign = 'left'; x.fillText('pH', 6, 8); x.textAlign = 'right'; x.fillText(sm ? '(mL)' : (o.side === 'a' ? '넣은 염기(mL)' : '넣은 산(mL)'), L + w + 12, Tp + h + (sm ? 24 : 30));
  x.fillStyle = 'rgba(255,255,255,.6)'; x.textAlign = 'left'; x.fillText(`${rec.n} ${rec.lo}~${rec.hi}`, L + 6, by + bh / 2);
  x.strokeStyle = '#5fe0b8'; x.setLineDash([5, 4]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(X(VE), Tp); x.lineTo(X(VE), Tp + h); x.stroke(); x.setLineDash([]); x.fillStyle = '#5fe0b8'; x.textAlign = 'center'; x.fillText(`중화점 ${VE} mL`, X(VE) + (X(VE) > L + w - 90 ? -40 : 44), Tp + 8);
  if ($('ghost').checked) { x.strokeStyle = 'rgba(255,255,255,.35)'; x.setLineDash([4, 4]); x.beginPath(); for (let v = 0; v <= VMAX; v += .1) { const p = chem(v).pH; v ? x.lineTo(X(v), Y(p)) : x.moveTo(X(v), Y(p)); } x.stroke(); x.setLineDash([]); }
  x.strokeStyle = '#ffc552'; x.lineWidth = 3; x.lineJoin = 'round'; x.beginPath(); s.hist.forEach((p, i) => i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))); x.stroke();
  if ($('ghost').checked) [[0, '처음'], [VE, '중화점']].forEach(([v, t]) => { const p = chem(v).pH; x.fillStyle = '#fff'; x.beginPath(); x.arc(X(v), Y(p), 5, 0, 7); x.fill(); x.font = FONT(sm ? 11 : 13); x.textAlign = v ? 'right' : 'left'; if (!sm) x.fillText(`${t} pH ${fp(p)}`, X(v) + (v ? -9 : 9), Y(p) + (v ? 14 : -12)); });
  const e = s.hist[s.hist.length - 1] || [0, 0]; x.fillStyle = '#ffc552'; x.beginPath(); x.arc(X(e[0]), Y(e[1]), 6, 0, 7); x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke();
  x.fillStyle = '#fff'; x.font = FONT(sm ? 12 : 15); x.textAlign = e[0] > VMAX * .8 ? 'right' : 'left'; x.fillText(`pH ${fp(e[1])}`, X(e[0]) + (e[0] > VMAX * .8 ? -10 : 10), Y(e[1]) + (e[1] > 11 ? 16 : sm ? 12 : -14));
}

/* ---------- 매 프레임 ---------- */
let tm = 0, acc = 0; const gD = new T.LatheGeometry([[0, -.15], [.05, -.14], [.09, -.1], [.095, -.04], [.07, .03], [.03, .1], [0, .17]].map(p => new T.Vector2(...p)), 20), mD = mat.glass('#d9ecf5', .9), rip = [], gR = new T.RingGeometry(.08, .11, 40);
function addVol(dv) { const nv = clamp(s.Vb + dv, 0, VMAX); if (nv === s.Vb) return; s.Vb = nv; const last = s.hist[s.hist.length - 1]; s.hist.push([nv, chem(nv).pH]); if (s.hist.length > 900) s.hist.splice(1, 1); ui(); }
S1.tick = dt => {
  tm += dt; const cp = bench.cam.position, o = cb(), c = chem(s.Vb);
  valve.rotation.x = damp(valve.rotation.x, s.hold || s.openT > 0 ? Math.PI / 2 : 0, 14, dt); s.openT = Math.max(0, (s.openT || 0) - dt);
  if (s.hold && s.Vb < VMAX) { acc += dt * (Math.abs(s.Vb - VE) < 1.5 ? .7 : 4); if (acc >= .0001) { const dv = Math.min(acc, .5); acc -= dv; if (s.Vb < VMAX) { addVol(dv); fakeDrop(dv); } } }
  const col = indCol(s.ind, c.pH); liqC.lerp(col, 1 - Math.exp(-5 * dt)); liq.tint(liqC, s.ind === 'pp' && c.pH < 8.2 ? .2 : .42); glow.color.copy(liqC); glow.intensity = 8;
  burL.set(3.2, 2.3 * (1 - clamp(s.Vb / 50, 0, .95)));
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; if (d.gr < .16) { d.gr += dt; const u = Math.min(d.gr / .16, 1); d.scale.set(.3 + .7 * u, .3 + .8 * u, .3 + .7 * u); d.position.y = tipP.y - .02 - .1 * u; continue; } d.vy += 16 * dt; d.position.y -= d.vy * dt; const sy = 1 + Math.min(d.vy * .07, .9); d.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy)); if (d.position.y < BY + LV0 + .1) { S1.scene.remove(d); drops.splice(i, 1); snd.plop(); const r = new T.Mesh(gR, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75, depthWrite: false, side: T.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.set(d.position.x, BY + LV0 + .02, d.position.z); r.life = 0; r.renderOrder = 9; S1.scene.add(r); rip.push(r); } }
  for (let i = rip.length - 1; i >= 0; i--) { const r = rip[i]; r.life += dt; const u = r.life / .7; if (u >= 1) { S1.scene.remove(r); rip.splice(i, 1); continue; } r.scale.setScalar(1 + u * 6); r.material.opacity = .75 * (1 - u); }
  if (s.line) { let ri = 0; const PER = 10; for (const k of KORD()) { const L = parts.filter(o => o.kind === k), n = L.length; L.forEach((p, i) => { const rw = Math.floor(i / PER), cnt = Math.min(PER, n - rw * PER); p.tg = p.tg || V(0, 0, 0); p.tg.set((i % PER - (cnt - 1) / 2) * .25, BY + LV0 - .26 - (ri + rw) * .27, 0); }); ri += Math.ceil(n / PER); } }
  for (const p of parts) {
    p.visible = s.tab !== 'q'; const q = p.position;
    if (s.line && p.tg) { q.lerp(p.tg, 1 - Math.exp(-7 * dt)); p.v.set(0, 0, 0); p.scale.setScalar(damp(p.scale.x, s.off[p.kind] ? .3 : .8, 8, dt)); p.face(cp); continue; } p.scale.setScalar(damp(p.scale.x, s.off[p.kind] ? .3 : 1, 8, dt));
    p.v.x += (R() - .5) * 9 * dt - q.z * .5 * dt; p.v.z += (R() - .5) * 9 * dt + q.x * .5 * dt; p.v.y += (R() - .5) * 9 * dt; if (p.v.length() > .8) p.v.multiplyScalar(1 - Math.min(1, dt * 3));
    for (const e of parts) { if (e === p) continue; const dx = q.x - e.position.x, dy = q.y - e.position.y, dz = q.z - e.position.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < .15 && d2 > 1e-6) { const f = dt * 5 * (.39 - Math.sqrt(d2)) / Math.sqrt(d2); p.v.x += dx * f; p.v.y += dy * f; p.v.z += dz * f; } }
    q.addScaledVector(p.v, dt); const Rr = BR - .27, h = Math.hypot(q.x, q.z); if (h > Rr) { q.x *= Rr / h; q.z *= Rr / h; p.v.x -= q.x * .8; p.v.z -= q.z * .8; } const lo = BY + .25, hi = BY + LV0 - .2; if (q.y < lo) { q.y = lo; p.v.y = Math.abs(p.v.y); } if (q.y > hi) { q.y = hi; p.v.y = -Math.abs(p.v.y); } p.face(cp);
  }
  const am = amounts(c), Nr = Math.min(c.nA, c.nB), left = (o.side === 'a' ? c.nA : c.nB) - Nr, M = 2;
  fx.set({ L: { t: `${(left).toFixed(2)} mmol`, n: left / M, v: left, q: .04 }, T: { t: `${(o.side === 'a' ? c.nB : c.nA).toFixed(2)} mmol`, n: (o.side === 'a' ? c.nB : c.nA) / 4, v: o.side === 'a' ? c.nB : c.nA, q: .04 }, W: { t: `${Nr.toFixed(2)} mmol`, n: Nr / M, v: Nr, q: .04 }, S: { t: `${Nr.toFixed(2)} mmol`, n: Nr / M, v: Nr, q: .04 } }, dt);
  if (s.tab === 'q') drawQ(); else draw();
};
function fakeDrop() { if (drops.length > 6) return; const d = mesh(gD, mD, [tipP.x, tipP.y - .08, tipP.z], false); d.vy = 0; d.gr = 0; S1.scene.add(d); drops.push(d); }




/* ---------- 실험 끝 한 문제 ---------- */
let mqT = 0;
function mini(q, opts, right, note) {
  const m = $('mq'); m.hidden = false; clearTimeout(mqT);
  m.innerHTML = `<b>${q}</b><div class="o">${opts.map((o, i) => `<button type="button" data-i="${i}">${o}</button>`).join('')}</div><small hidden></small>`;
  m.querySelectorAll('button').forEach(b => b.onclick = () => { const i = +b.dataset.i; m.querySelectorAll('button').forEach(x => { x.disabled = true; }); b.classList.add(i === right ? 'ok' : 'no'); m.querySelectorAll('button')[right].classList.add('ok'); const sm = m.querySelector('small'); sm.hidden = false; sm.textContent = (i === right ? '맞아요! ' : '아쉬워요. ') + note; mqT = setTimeout(() => { m.hidden = true; }, 3800); });
}
s.qd = {};
function endQuiz() {
  if (s.tab === 'q' || !s.act || s.qd[s.cb] || s.Vb < VE + 2) return; s.qd[s.cb] = 1;
  const p = chem(VE).pH, r = p < 6.9 ? 0 : p > 7.1 ? 2 : 1;
  mini(`Q. 중화점(${VE} mL)에서 용액의 pH는?`, ['7보다 작다', '7이다', '7보다 크다'], r, `중화점 pH는 ${fp(p)}예요.`);
}

/* ---------- 반응식: 넣을 때마다 늘면 ▲, 줄면 ▼ ---------- */
const NR = c => Math.min(c.nA, c.nB);
const ROW = {
  wat: { t: '물의 자동 이온화', e: '⇌', R: [['H₂O', NR]], P: [['H⁺', c => c.H], ['OH⁻', c => c.OH]], show: ['eq'], on: ['eq'] },
  neu: { t: '중화 반응', e: '→', R: [['H⁺', c => c.H], ['OH⁻', c => c.OH]], P: [['H₂O', NR]], show: ['pre', 'eq', 'post'], on: ['pre', 'eq', 'post'] },
  ion: { t: '약산의 이온화', e: '⇌', R: [['CH₃COOH', c => c.HA]], P: [['CH₃COO⁻', c => c.A], ['H⁺', c => c.H]], show: ['pre'], on: ['pre'] },
  neuW: { t: '중화 반응', e: '→', R: [['CH₃COOH', c => c.HA], ['OH⁻', c => c.OH]], P: [['CH₃COO⁻', c => c.A], ['H₂O', NR]], show: ['pre', 'eq', 'post'], on: ['pre', 'eq', 'post'] },
  hyd: { t: '염의 가수 분해', e: '⇌', R: [['CH₃COO⁻', c => c.A], ['H₂O', NR]], P: [['CH₃COOH', c => c.HA], ['OH⁻', c => c.OH]], show: ['eq', 'post'], on: ['eq'] },
  neuN: { t: '중화 반응', e: '→', R: [['H⁺', c => c.H], ['NH₃', c => c.B]], P: [['NH₄⁺', c => c.C]], show: ['pre', 'eq', 'post'], on: ['pre', 'eq', 'post'] },
  hydN: { t: '염의 가수 분해', e: '⇌', R: [['NH₄⁺', c => c.C], ['H₂O', NR]], P: [['NH₃', c => c.B], ['H⁺', c => c.H]], show: ['eq', 'post'], on: ['eq'] },
  ionN: { t: '약염기의 이온화', e: '⇌', R: [['NH₃', c => c.B], ['H₂O', NR]], P: [['NH₄⁺', c => c.C], ['OH⁻', c => c.OH]], show: ['pre'], on: ['pre'] },
  neuB: { t: '중화 반응', e: '→', R: [['NH₃', c => c.B], ['H⁺', c => c.H]], P: [['NH₄⁺', c => c.C]], show: ['pre', 'eq', 'post'], on: ['pre', 'eq', 'post'] }
};
const SPEC = {
  SS: { rows: ['neu', 'wat'], S: [['Cl⁻', c => c.A], ['Na⁺', c => c.C]] },
  WS: { rows: ['ion', 'neuW', 'hyd'], S: [['Na⁺', c => c.C]] },
  SW: { rows: ['neuN', 'hydN'], S: [['Cl⁻', c => c.A]] },
  bSS: { rows: ['neu', 'wat'], S: [['Na⁺', c => c.C], ['Cl⁻', c => c.A]] },
  bWS: { rows: ['ionN', 'neuB', 'hydN'], S: [['Cl⁻', c => c.A]] }
};
const arrow = (f, V) => { const d = .3, a = f(chem(Math.max(0, V - d))), b = f(chem(Math.min(VMAX, V + d))); const t = b - a; return Math.abs(t) < .004 ? ['', '＝'] : t > 0 ? ['up', '▲'] : ['dn', '▼']; };
const fm2 = v => v < .005 ? '0' : v.toFixed(2);
function eqn(c) {
  const sp = SPEC[s.cb], z = Math.abs(s.Vb - VE) < .03 ? 'eq' : s.Vb < VE ? 'pre' : 'post', zt = { pre: '중화점 전', eq: '중화점', post: '중화점 후' }[z];
  const chip = ([n, f, r]) => { const [cl, ar] = arrow(f, s.Vb); return `<span class="ch ${cl}"><b>${n}</b><i>${fm2(f(c))}<em> mmol</em></i><u>${ar}</u></span>`; };
  const row = k => { const r = ROW[k]; return `<div class="rw ${r.on.includes(z) ? 'on' : 'off'}"><span class="tg">${r.t}</span>${r.R.map(chip).join('<s>+</s>')}<s>${r.e}</s>${r.P.map(chip).join('<s>+</s>')}</div>`; };
  html($('eqn'), `<div class="zn z-${z}">${zt}</div>${sp.rows.filter(k => ROW[k].show.includes(z)).map(row).join('')}<div class="sp"><span>구경꾼</span>${sp.S.map(chip).join('')}</div>`);
}
const wide = matchMedia('(min-width:1100px)'), placeEqn = () => (wide.matches ? document.querySelector('.scope') : document.querySelector('.view')).appendChild($('eqn')); wide.addEventListener('change', placeEqn); placeEqn();
$('graph').addEventListener('pointerdown', e => { if (s.tab === 'q') return; gDrag = true; try { $('graph').setPointerCapture(e.pointerId); } catch {} gAt(e); });
$('graph').addEventListener('pointermove', e => { if (gDrag) gAt(e); }); ['pointerup', 'pointercancel'].forEach(n => $('graph').addEventListener(n, () => { gDrag = false; }));
let gDrag = false;
$('lineb').onclick = () => { s.line = s.line ? 0 : 1; $('lineb').textContent = s.line ? '입자: 종류별 한 줄 ✓' : '입자: 섞어서 보기'; $('lineb').setAttribute('aria-pressed', !!s.line); };
function gAt(e) { const r = $('graph').getBoundingClientRect(); let v = (e.clientX - r.left - gm.L) / gm.w * VMAX; v = clamp(Math.round(v * 20) / 20, 0, VMAX); if (Math.abs(v - VE) < .35) v = VE; s.act = 1; s.gtap = 1; hint(''); s.Vb = v; s.hist = []; for (let t = 0; t < v; t += .1) s.hist.push([+t.toFixed(2), chem(t).pH]); s.hist.push([v, chem(v).pH]); ui(); if (v === VE) EQD[s.tab].add(s.cb); }

/* ---------- 곡선 읽기: 문제 속 그래프에서 농도·Ka·중화점 pH 구하기 ---------- */
const Q = { on: 0, n: 0, ok: 0, step: 0, hit: 0 }, tdQ = todo($('todoQ')), pick1 = a => a[Math.floor(R() * a.length)];
const sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sciQ = v => { const [m, e] = v.toExponential(0).split('e'); return `${m}×10${String(+e).replace(/-/g, '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])}`; };
const qc = () => ({ acid: Q.weak ? { Ka: Q.Ka } : { strong: 1 }, base: { strong: 1 }, side: 'a' });
const qp = () => ({ V0: Q.Va, Ca: Q.Ca, Cb: .1 });
const qchem = v => chem(v, qc(), qp());
function qNew() {
  let Va, Ca, Ve; do { Va = pick1([20, 50, 100]); Ca = pick1([.05, .1, .2]); Ve = Ca * Va / .1; } while (Ve > 100);
  Object.assign(Q, { on: 1, weak: R() < .65, Va, Ca, Veq: Ve, Ka: pick1([1e-4, 1e-5, 1e-6]), xmax: 2 * Ve, step: 0, ans: [], good: 0 }); Q.n++; qUi();
}
const qSteps = () => {
  const w = Q.weak, ve = Q.Veq, ca = Q.Ca, ka = Q.Ka, f = (a, b, c) => sh([a, b, c]);
  const mk = (txt, opts, right) => ({ txt, opts, right });
  const L = [mk('그래프에서 pH가 가파르게 오르는 곳, 중화점의 부피는?', f(ve, ve / 2, ve * 2).map(v => ({ t: `${+v.toFixed(1)} mL`, v })), ve),
    mk(`산 ${Q.Va} mL를 0.1 M NaOH로 적정했어요. 산의 몰농도는?`, f(ca, ca * 2, ca / 2).map(v => ({ t: `${+v.toFixed(3)} M`, v })), ca),
    mk('처음 pH와 중화점 pH를 보면 이 산은?', [{ t: '강산', v: 0 }, { t: '약산', v: 1 }], w ? 1 : 0)];
  if (w) L.push(mk('처음 pH로 Ka를 구하면? (Ka ≈ [H₃O⁺]² ÷ 산의 농도)', f(ka, ka * 10, ka / 10).map(v => ({ t: sciQ(v), v })), ka));
  return L;
};
function qUi() {
  const S = qSteps(), st = Q.step, done = st >= S.length;
  $('qq').textContent = done ? '문제 끝! 아래에서 새 문제를 눌러 보세요' : `Q${st + 1}  ${S[st].txt}`;
  $('qopts').innerHTML = done ? '' : S[st].opts.map((o, i) => `<button type="button" data-i="${i}">${o.t}</button>`).join('');
  $('qn2').textContent = `Q 정답 ${Q.good}개`;
  const c0 = qchem(0), ce = qchem(Q.Veq);
  if (st === 0 && !Q.ans.length) { html($('say'), `산 ${Q.Va} mL를 0.1 M NaOH로 적정한 곡선이에요.`); html($('why'), '<li>① 가파르게 변하는 곳 = <b>중화점</b></li><li>② 중화점의 부피로 <b>산의 농도</b></li><li>③ 처음 pH·중화점 pH로 <b>강산·약산</b>, Ka</li>'); }
  else if (Q.ans.length) { const l = Q.ans[Q.ans.length - 1]; html($('say'), l.ok ? '맞아요!' : `아쉬워요. 정답은 ${l.right}예요.`); html($('why'), st === 1 ? `<li>M₁V₁ = M₂V₂ 에서 산의 농도 M₁ = 0.1 × ${Q.Veq} ÷ ${Q.Va} = <b>${+Q.Ca.toFixed(3)} M</b></li>` : st === 2 ? `<li>처음 pH ${fp(c0.pH)}: 산의 농도 ${+Q.Ca.toFixed(3)} M인데 ${Q.weak ? 'pH가 −log(농도)보다 커서 일부만 이온화한 <b>약산</b>' : 'pH = −log(농도) 그대로라 모두 이온화한 <b>강산</b>'}이에요.</li><li>중화점 pH ${fp(ce.pH)}: ${Q.weak ? '7보다 커요(CH₃COO⁻ 같은 짝염기가 물과 반응).' : '7이에요.'}</li>` : st === 3 ? `<li>[H₃O⁺] = 10<sup>−${fp(c0.pH)}</sup> = ${sciQ(10 ** -c0.pH)} M</li><li>Ka ≈ ${sciQ(10 ** -c0.pH)}² ÷ ${+Q.Ca.toFixed(3)} = <b>${sciQ(Q.Ka)}</b></li>` : `<li>중화점 부피 ${Q.Veq} mL를 그래프의 가파른 곳에서 읽어요.</li>`); }
  mkQfx(); lbA.set(`산 ${Q.Va} mL`); lbT.set('0.1 M NaOH');
  if (done && Q.good === S.length && !Q.fin) { Q.fin = 1; Q.ok++; tdQ.ok('one'); if (Q.ok >= 3) tdQ.ok('three'); }
}
let qfx;
function mkQfx() {
  if (fxSig !== 'q') { fxSig = 'q'; qfx = formula($('fx'), [{ k: 'm1', sym: 'M<sub>1</sub>', name: '산의 농도', color: '#ff7a6b', up: 1 }, '×', { k: 'v1', sym: 'V<sub>1</sub>', name: '산의 부피', color: '#ff7a6b', up: 1 }, '=', { k: 'm2', sym: 'M<sub>2</sub>', name: '염기의 농도', color: '#6aa8ff', up: 1 }, '×', { k: 'v2', sym: 'V<sub>2</sub>', name: '중화점 부피', color: '#6aa8ff', up: 1 }]); fx = qfx; }
  const st = Q.step, a1 = st >= 1, a2 = st >= 2;
  qfx.set({ m1: { t: a2 ? `${+Q.Ca.toFixed(3)} M` : '?', n: a2 ? .6 : .1, v: a2 ? Q.Ca : 0, q: 1 }, v1: { t: `${Q.Va} mL`, n: .6, v: Q.Va, q: 1 }, m2: { t: '0.1 M', n: .6, v: .1, q: 1 }, v2: { t: a1 ? `${Q.Veq} mL` : '?', n: a1 ? .6 : .1, v: a1 ? Q.Veq : 0, q: 1 } }, 1);
}
function drawQ() {
  const f = fitCv($('graph')); if (!f || !Q.on) return; const { x, W, H } = f, sm = H < 170, L = sm ? 30 : 46, B = sm ? 28 : 40, Tp = sm ? 16 : 22, w = W - L - 14, h = H - B - Tp, X = v => L + v / Q.xmax * w, Y = v => Tp + h - v / 14 * h;
  x.font = FONT(sm ? 11 : 13); x.textBaseline = 'middle'; x.textAlign = 'right';
  for (let v = 0; v <= 14; v++) { x.strokeStyle = v === 7 ? 'rgba(200,228,232,.4)' : 'rgba(160,205,215,.13)'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, Y(v) + .5); x.lineTo(L + w, Y(v) + .5); x.stroke(); if (!sm || v % 2 === 0) { x.fillStyle = v === 7 ? '#fff' : '#a9c4c9'; x.fillText(v, L - 6, Y(v)); } }
  const sp = Q.xmax <= 20 ? 2 : Q.xmax <= 50 ? 5 : Q.xmax <= 100 ? 10 : 20; x.textAlign = 'center'; for (let v = 0; v <= Q.xmax + 1e-9; v += sp) { x.strokeStyle = 'rgba(160,205,215,.13)'; x.beginPath(); x.moveTo(X(v) + .5, Tp); x.lineTo(X(v) + .5, Tp + h); x.stroke(); x.fillStyle = '#a9c4c9'; x.fillText(v, X(v), Tp + h + 13); }
  x.fillStyle = '#e6f1f2'; x.textAlign = 'left'; x.fillText('pH', 6, 8); x.textAlign = 'right'; x.fillText(sm ? '(mL)' : 'NaOH(aq)의 부피(mL)', L + w + 12, Tp + h + (sm ? 24 : 30));
  x.strokeStyle = '#ffc552'; x.lineWidth = 3; x.lineJoin = 'round'; x.beginPath(); for (let v = 0; v <= Q.xmax + 1e-9; v += Q.xmax / 300) { const p = qchem(v).pH; v ? x.lineTo(X(v), Y(p)) : x.moveTo(X(v), Y(p)); } x.stroke();
  const dot = (v, p, t, right) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(X(v), Y(p), 6, 0, 7); x.fill(); x.strokeStyle = '#0a1a20'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#fff'; x.font = FONT(sm ? 12 : 15); x.textAlign = right ? 'right' : 'left'; x.fillText(t, X(v) + (right ? -10 : 10), Y(p) + (right ? 16 : -14)); };
  if (Q.step >= 1) { x.strokeStyle = '#5fe0b8'; x.setLineDash([5, 4]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(X(Q.Veq), Tp); x.lineTo(X(Q.Veq), Tp + h); x.stroke(); x.setLineDash([]); x.fillStyle = '#5fe0b8'; x.textAlign = 'right'; x.fillText(`중화점 ${Q.Veq} mL`, X(Q.Veq) - 6, Tp + 9); }
  if (Q.step >= 3) { dot(0, qchem(0).pH, `처음 pH ${fp(qchem(0).pH)}`, false); dot(Q.Veq, qchem(Q.Veq).pH, `pH ${fp(qchem(Q.Veq).pH)}`, true); }
}
$('qopts').onclick = e => { const b = e.target.closest('button'); if (!b) return; const S = qSteps(), st = Q.step, o = S[st].opts[+b.dataset.i], ok = Math.abs(o.v - S[st].right) < 1e-12 * Math.max(1, Math.abs(S[st].right)) + 1e-9; s.act = 1; if (ok) Q.good++; Q.ans.push({ ok, right: S[st].opts.find(p => Math.abs(p.v - S[st].right) < 1e-9 * Math.max(1, S[st].right) + 1e-12)?.t }); Q.step++; qUi(); };
$('qnew').onclick = () => { Q.fin = 0; qNew(); };

/* ---------- 조작 ---------- */
$('pick').onclick = e => { const b = e.target.closest('button'); if (!b) return; s.cb = b.dataset.v; s.off = {}; s.act = 1; if (!cb().rec.includes(s.ind)) s.ind = cb().rec[0]; reset(); };
$('ind').onclick = e => { const b = e.target.closest('button'); if (!b) return; s.ind = b.dataset.v; s.act = 1; ui(); };
$('ions').onclick = e => { const b = e.target.closest('button'); if (b) { s.off[b.dataset.i] = !s.off[b.dataset.i]; ui(); } };
const hd = on => { s.hold = on; if (on) { s.act = 1; hint(''); } };
$('flow').addEventListener('pointerdown', e => { e.preventDefault(); hd(true); try { $('flow').setPointerCapture(e.pointerId); } catch {} });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => $('flow').addEventListener(n, () => hd(false)));
$('flow').addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hd(true); } }); $('flow').addEventListener('keyup', () => hd(false));
$('one').onclick = () => { s.act = 1; s.openT = .3; addVol(Math.abs(s.Vb - VE) < 1.5 ? .1 : 1); fakeDrop(); };
$('eqb').onclick = () => { s.act = 1; const from = s.Vb; if (from < VE) { for (let v = Math.ceil(from * 20) / 20 + .05; v < VE - 1e-9; v += .05) s.hist.push([+v.toFixed(2), chem(v).pH]); } s.Vb = VE; s.hist.push([VE, chem(VE).pH]); ui(); EQD[s.tab].add(s.cb); if (EQD[s.tab].size >= (s.tab === 'a' ? 3 : 2)) td().ok('eq'); };
$('again').onclick = reset; $('ghost').onchange = () => {};
bench.cv.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); if (!e.repeat) hd(true); } }); bench.cv.addEventListener('keyup', e => { if (e.key === ' ') hd(false); });
function go(t) { $('mq').hidden = true; s.tab = t; if (t !== 'q') { s.cb = Object.keys(COMBO).find(k => COMBO[k].tab === t); s.ind = cb().rec[0]; } else { s.cb = 'SS'; if (!Q.on) qNew(); } document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); document.querySelectorAll('[data-p]').forEach(p => p.hidden = !p.dataset.p.split(' ').includes(t)); $('say')._h = $('why')._h = null; $('fx').hidden = t !== 'q'; reset(); if (t === 'q') qUi(); hint(t === 'q' ? '곡선을 보고 문제에 답해 보세요' : '뷰렛 꼭지를 누르고 있거나, 아래 버튼으로 넣어 보세요'); history.replaceState(null, '', '#t-' + t); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
const mq = matchMedia('(max-width:820px)'), fxP = $('fx').parentNode, place = () => { if (!mq.matches) $('more').open = true; (mq.matches ? $('fxslot') : fxP).appendChild($('fx')); if (!mq.matches) fxP.insertBefore($('fx'), fxP.querySelector('.scope')); };
mq.addEventListener('change', place); place();
chrome(app, bench); document.body.dataset.level = '고'; go(['b', 'q'].includes(location.hash.slice(3)) ? location.hash.slice(3) : 'a'); bench.show(S1); if (s.tab === 'q') qUi(); else mkFx(); setTimeout(() => hint(''), 6000);
window.__lab = { bench, s, chem, amounts, addVol };
