// 산과 염기의 세기 실험실: 1 이온화 정도(입자·아연·전구) · 2 이온화 상수와 pH  (완자 화학 반응의 세계 Ⅰ-1)
import { T, $, V, clamp, mat, mesh, rbox, cyl, curve, tube, createBench, seg, html, chrome, todo, plot, glassware, liquid, ionBall, sup, formula, snd, fitCv, FONT } from './bench.js';
const app = $('app'), bench = createBench(app), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), R = Math.random;
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const KW = 1e-14, CS = [1, .1, .01, .001], N0 = 80;
const sci = v => { if (v === 0) return '0'; const [m, e] = v.toExponential(1).split('e'); return `${m}×10${String(+e).replace(/-/g, '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])}`; };
const fm = v => v < 1e-9 ? '≈ 0' : v >= .1 ? v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') : v >= .001 ? v.toPrecision(2) : v === 0 ? '0' : sci(v);
const fp = v => (Math.round(v * 100) / 100).toFixed(2).replace(/0$/, '');

/* ---------- 물질: 교재 25 ℃ 값 ---------- */
const SUB = {
  HCl: { t: 'a', f: 'HCl', K: 1e7, strong: 1, conj: 'Cl^−' },
  HF: { t: 'a', f: 'HF', K: 6.3e-4, conj: 'F^−' },
  HCOOH: { t: 'a', f: 'HCOOH', K: 1.8e-4, conj: 'HCOO^−' },
  CH3COOH: { t: 'a', f: 'CH_3COOH', K: 1.8e-5, conj: 'CH_3COO^−' },
  HCN: { t: 'a', f: 'HCN', K: 6.2e-10, conj: 'CN^−' },
  NaOH: { t: 'b', f: 'NaOH', K: 1e7, strong: 1 },
  CH3NH2: { t: 'b', f: 'CH_3NH_2', K: 4.6e-4, conj: 'CH_3NH_3^+' },
  NH3: { t: 'b', f: 'NH_3', K: 1.8e-5, conj: 'NH_4^+' },
  C6H5NH2: { t: 'b', f: 'C_6H_5NH_2', K: 7.4e-10, conj: 'C_6H_5NH_3^+' },
  HA: { t: 'a', f: 'HA', custom: 1, conj: 'A^−' },
  B: { t: 'b', f: 'B', custom: 1, conj: 'BH^+' }
};
const s = { act: 0, id: 'CH3COOH', ci: 1, kk: -5, zn: false, tab: 'ion', seen: {}, ks: {}, off: {} };
const it = (id = s.id) => { const o = SUB[id]; return o.custom ? { ...o, K: 10 ** s.kk } : o; };
const isA = () => it().t === 'a';
// 물의 자동 이온화까지 넣어 [H3O+] 또는 [OH-]를 이분법으로 구해요
function solve(o, C) { const K = o.K; let lo = -14, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, h = 10 ** m; (h - C * K / (K + h) - KW / h > 0 ? hi = m : lo = m); } const h = 10 ** ((lo + hi) / 2), x = C * K / (K + h); return { h, x, X: C - x, a: x / C, pH: o.t === 'a' ? -Math.log10(h) : 14 + Math.log10(h) }; }
const cur = () => { const o = it(), C = CS[s.ci]; return { o, C, ...solve(o, C) }; };
const PH = [[0, '#e0301e'], [2, '#ef6a1c'], [4, '#f4b81b'], [6, '#b8d83a'], [7, '#2fae5f'], [8, '#1ea5a5'], [10, '#2c6ee0'], [12, '#5a45d2'], [14, '#6a2fb5']];
const phCol = p => { for (let i = 1; i < PH.length; i++) if (p <= PH[i][0]) { const a = PH[i - 1], b = PH[i], c = new T.Color(a[1]); return c.lerp(new T.Color(b[1]), (p - a[0]) / (b[0] - a[0])); } return new T.Color(PH[PH.length - 1][1]); };

/* ---------- 입자 이름·색 ---------- */
const KD = { HA: ['#6b7f8e', 'HA'], H3O: ['#e2402e', 'H_3O^+'], A: ['#1e9a5c', 'A^−'], B: ['#6b7f8e', 'B'], BH: ['#9450d6', 'BH^+'], OH: ['#2d6fe6', 'OH^−'] };
const UL = { HA: 'HA', H3O: 'H₃O⁺', A: 'A⁻', B: 'B', BH: 'BH⁺', OH: 'OH⁻' };
const KS = () => isA() ? ['HA', 'H3O', 'A'] : ['B', 'BH', 'OH'];
const LC = { HA: '#b9c6cf', H3O: '#ff7a6b', A: '#55d494', B: '#b9c6cf', BH: '#c795ff', OH: '#6aa8ff' };

/* ================= 3D 실험대 ================= */
const S1 = bench.newStage({ target: [0, 2.35, 0], dir: [.1, .2, 1], size: [8.6, 5.6], az: .8 });
const BR = 1.75, BY = .46, BH = 2.7, LV = 2.12;
let liq, glow, zinc, bulbG, bulbL, fil, lbp;
const parts = [], bubs = [];
{
  const st = S1.scene;
  st.add(mesh(rbox(8.2, .3, 4.2, .12), mat.wood(), [0, .15, 0]));
  st.add(mesh(cyl(2.05, .06, 60), mat.brushed(), [0, .33, 0]));
  const bk = glassware(BR, BH, { marks: [[.55, '50'], [.95], [1.35, '100'], [1.75], [2.15, '150']] }); bk.position.y = BY - .1; st.add(bk);
  liq = liquid(BR - .05, '#2fae5f', .36); st.add(liq); liq.set(BY, LV);
  glow = new T.PointLight('#2fae5f', 7, 7, 2); glow.position.set(0, BY + 1.2, 0); st.add(glow);
  // 아연 조각
  zinc = mesh(rbox(.95, .2, .55, .05), new T.MeshStandardMaterial({ color: '#aeb8c2', metalness: 1, roughness: .38 }), [0, BY + .14, .1]); zinc.visible = false; st.add(zinc);
  // 전극과 전구(전기 전도도 측정기)
  const ec = [-.5, .5]; ec.forEach(x => st.add(mesh(cyl(.055, 2.6, 16), mat.steel(), [x, BY + 2.15, -.2])));
  st.add(mesh(rbox(1.7, .2, .34, .06), mat.dark(), [0, BY + 3.5, -.2]));
  const wm = mat.dark(); const w1 = mesh(tube(curve([[.5, BY + 3.6, -.2], [.9, BY + 4.2, -.2], [2.3, BY + 4.3, -.3], [2.85, BY + 3.55, -.3]]), .045, 40, 8), wm, null, false), w2 = mesh(tube(curve([[-.5, BY + 3.6, -.2], [-.5, BY + 4.8, -.25], [2.6, BY + 4.9, -.3], [3.0, BY + 3.55, -.3]]), .045, 50, 8), wm, null, false); st.add(w1, w2);
  st.add(mesh(cyl(.42, .5, 28), mat.dark(), [2.9, BY + 3.3, -.3]));
  st.add(mesh(rbox(1.4, .14, 1.0, .05), mat.dark(), [2.9, .4, -.3]), mesh(cyl(.07, 3.0, 12), mat.steel(), [2.9, 1.9, -.3]));
  bulbG = new T.Mesh(new T.SphereGeometry(.62, 32, 24), mat.glass('#fff6dc', .3)); bulbG.position.set(2.9, BY + 4.2, -.3); bulbG.renderOrder = 7; st.add(bulbG);
  fil = new T.Mesh(new T.SphereGeometry(.2, 16, 12), new T.MeshBasicMaterial({ color: '#ffd85a', transparent: true, opacity: .15, toneMapped: false })); fil.position.copy(bulbG.position); st.add(fil);
  bulbL = new T.PointLight('#ffd070', 0, 9, 2); bulbL.position.copy(bulbG.position); st.add(bulbL);
  // 단서 막대
}
const lbA = S1.label(''), lbZ = S1.label('아연(Zn)'), lbE = S1.label('전구', 'plain'); lbA.pos.set(0, BY + BH + .35, BR * .6); lbZ.pos.set(0, BY + .75, .1); lbE.pos.set(2.9, BY + 2.7, -.3); lbZ.on = false; lbE.e.style.cssText = 'background:rgba(255,255,255,.9);padding:5px 8px;border-radius:8px;color:#16313a';
const rndIn = () => { const a = R() * 6.283, r = Math.sqrt(R()) * (BR - .38); return V(Math.cos(a) * r, BY + .35 + R() * (LV - .7), Math.sin(a) * r); };
function addP(k) { const o = ionBall(k, KD[k][0], KD[k][1], .21); o.position.copy(rndIn()); o.v.set(R() - .5, R() - .5, R() - .5); o.scale.setScalar(.01); S1.scene.add(o); parts.push(o); }
function sync() { // 입자 수를 지금 값에 맞춰요
  const c = cur(), ni = Math.round(c.a * N0), want = { [KS()[0]]: N0 - ni, [KS()[1]]: ni, [KS()[2]]: ni };
  for (let i = parts.length - 1; i >= 0; i--) if (!(parts[i].kind in want)) { S1.scene.remove(parts[i]); parts.splice(i, 1); }
  for (const k of Object.keys(want)) { let L = parts.filter(o => o.kind === k); while (L.length > want[k]) { const o = L.pop(); S1.scene.remove(o); parts.splice(parts.indexOf(o), 1); } while (L.length < want[k]) { addP(k); L = parts.filter(o => o.kind === k); } }
  return want;
}

/* ---------- 화면 갱신 ---------- */
const nm = k => sup(KD[k][1]);
const tdA = todo($('todoA')), tdB = todo($('todoB'));
function pickUI() {
  const ids = ['HCl', 'HF', 'HCOOH', 'CH3COOH', 'HCN', 'NaOH', 'CH3NH2', 'NH3', 'C6H5NH2'].concat(s.tab === 'ka' ? ['HA', 'B'] : []);
  const kind = id => SUB[id].strong ? '강' : SUB[id].custom ? '가상' : '약';
  html($('pick'), ids.map(id => `<button type="button" data-v="${id}" aria-pressed="${s.id === id}">${sup(SUB[id].f)}<small>${SUB[id].t === 'a' ? '산' : '염기'}·${kind(id)}</small></button>`).join(''));
  $('kv').textContent = (isA() ? 'Kₐ' : 'K_b') + ' = 1.0×10' + String(s.kk).replace('-', '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
  $('kk').closest('[data-p]').hidden = !(s.tab === 'ka' && SUB[s.id].custom);
}
let fx;
function mkFx() {
  const a = isA(), Kn = a ? 'K_a' : 'K_b', c = KS();
  fx = formula($('fx'), [{ k: 'K', sym: Kn.replace('K_','K<sub>')+'</sub>', name: '이온화 상수', color: '#ffc552', up: 1 }, '=', { top: [{ k: 'N', sym: sup(a ? '[A^−]' : '[BH^+]'), name: a ? '음이온' : '양이온', color: LC[c[2 - (a ? 0 : 1)]] }, '×', { k: 'P', sym: sup(a ? '[H_3O^+]' : '[OH^−]'), name: a ? '하이드로늄' : '수산화', color: LC[c[a ? 1 : 2]] }], bot: [{ k: 'X', sym: sup(a ? '[HA]' : '[B]'), name: '분자 그대로', color: LC[c[0]] }] }]);
}
let lastSig = '';
function ui() {
  const c = cur(), a = isA(), o = c.o, K = o.K, ks = KS(), want = sync(), sig = s.id + s.ci + s.kk + s.tab; if (sig !== lastSig) { lastSig = sig; mkFx(); }
  pickUI(); $('cv').textContent = `${CS[s.ci]} M`; $('conc').value = s.ci;
  $('ions').innerHTML = ks.map(k => `<button type="button" data-i="${k}" aria-pressed="${!s.off[k]}" style="--k:${KD[k][0]}"><i></i><span>${nm(k)}</span><b>${want[k]}개</b></button>`).join('');
  $('r_a').textContent = c.a >= .9995 ? '100 %' : (c.a * 100 >= 10 ? (c.a * 100).toFixed(0) : c.a * 100 >= 1 ? (c.a * 100).toFixed(1) : (c.a * 100).toPrecision(2)) + ' %';
  $('r_p').textContent = fp(c.pH);
  liqC = phCol(c.pH); lbA.set(`pH ${fp(c.pH)}  ${c.pH < 6.95 ? '산성' : c.pH > 7.05 ? '염기성' : '중성'}`);
  const name = sup(o.f), x = c.x, ion = a ? nm('H3O') : nm('OH'), cnj = a ? nm('A') : nm('BH');
  if (s.tab === 'ion') {
    if (c.a > .999) { html($('say'), `${name}는 거의 모두 이온화해요. 80개 중 ${want[ks[1]]}개가 이온이 됐어요.`); html($('why'), `<li><b>강${a ? '산' : '염기'}</b>: 수용액에서 대부분 이온화해 분자 ${sup(a ? 'HA' : 'B')}가 거의 남지 않아요.</li><li>이온화도 α = 이온화한 양 ÷ 처음 양 ≈ <b>1</b>이에요. 처음 ${CS[s.ci]} M이 거의 모두 이온이 돼 ${ion}이 ${CS[s.ci]} M이에요.</li><li>이온이 많아 전구가 환하고${a ? ', 아연에서 기포가 활발해요' : ''}. pH는 ${fp(c.pH)}예요.</li>`); }
    else { html($('say'), `${name}는 일부만 이온화해요. 80개 중 ${want[ks[1]]}개만 이온이에요.`); html($('why'), `<li><b>약${a ? '산' : '염기'}</b>: 일부만 이온화해 대부분 분자 ${sup(a ? 'HA' : 'B')}로 있어요. 이온화도 α = <b>${(c.a * 100).toPrecision(2)} %</b>예요.</li><li>${ion}이 ${fm(x)} M뿐이라 같은 농도의 강${a ? '산' : '염기'}보다 pH가 ${a ? '커요' : '작아요'}(pH ${fp(c.pH)}).</li><li>이온화 평형은 가역 반응이라 ${a ? 'HA + H₂O ⇌ A⁻ + H₃O⁺' : 'B + H₂O ⇌ BH⁺ + OH⁻'} 에서 분자 쪽에 많이 치우쳐 있어요.</li>`); }
  } else {
    html($('say'), `${CS[s.ci]} M ${name}: pH ${fp(c.pH)}`);
    html($('why'), c.a > .999 ? `<li>강${a ? '산' : '염기'}은 거의 모두 이온화해 ${ion} = 처음 농도예요.</li><li>${a ? `pH = −log(${CS[s.ci]}) = ${fp(c.pH)}` : `pOH = −log(${CS[s.ci]}), pH = 14 − pOH = ${fp(c.pH)}`}</li>` : `<li>이온화한 농도를 x M라 두면 ${K < 1 ? `K${a ? '<sub>a</sub>' : '<sub>b</sub>'} = x² ÷ (C − x)` : ''}이에요.</li><li>x가 C보다 훨씬 작으면 C − x ≈ C라서 <b>x ≈ √(C·K)</b> = ${fm(Math.sqrt(CS[s.ci] * K))} M이에요.</li><li>${a ? `pH = −log x = ${fp(c.pH)}` : `pOH = −log x, pH = 14 − pOH = ${fp(c.pH)}`}</li>`);
  }
  // 직접 해 보기
  if (s.act && s.tab === 'ion') { if (s.id === 'HCN' && s.ci === 1) tdA.ok('weak'); if (s.id === 'CH3COOH') { s.ks[s.ci] = 1; if (s.ks[1] && s.ks[2]) tdA.ok('dil'); } }
  else if (s.act) {
    if (s.id === 'CH3COOH' && s.ci === 1) tdB.ok('a1'); if (s.id === 'NH3' && s.ci === 1) tdB.ok('a2');
    if (SUB[s.id].custom) { const key = s.ci + s.id; (s.kseen ??= {})[key] = (s.kseen[key] || new Set()).add(s.kk); const S = s.kseen[key]; if (S.has(s.kk) && [...S].some(v => Math.abs(v - s.kk) >= 2)) tdB.ok('a3'); }
    const ap = Math.sqrt(CS[s.ci] * K); if (!c.o.strong && (ap - x) / x > .05) tdB.ok('a4');
  }
  if (s.tab === 'ka') ice(c);
}
let liqC = new T.Color('#2fae5f');
function ice(c) {
  const a = isA(), o = c.o, C = c.C, ks = KS(), nmk = k => sup(KD[k][1]);
  $('ice').innerHTML = `<tr><th></th><th>${nmk(ks[0])}</th><th>${nmk(ks[1])}</th><th>${nmk(ks[2])}</th></tr><tr><td>처음(M)</td><td>${fm(C)}</td><td>0</td><td>0</td></tr><tr><td>변화(M)</td><td>−${fm(c.x)}</td><td>+${fm(c.x)}</td><td>+${fm(c.x)}</td></tr><tr><td>평형(M)</td><td>${fm(c.X)}</td><td>${fm(c.x)}</td><td>${fm(c.x)}</td></tr>`;
  const ap = Math.sqrt(C * o.K), er = o.strong ? 0 : (ap - c.x) / c.x * 100;
  $('icen').innerHTML = o.strong ? '강산·강염기는 거의 모두 이온화하므로 처음 농도가 곧 이온의 농도예요.' : `근사식 x ≈ √(C·K) = <b>${fm(ap)} M</b>, 정확한 값 ${fm(c.x)} M (차이 ${Math.abs(er) < .05 ? '0' : er.toFixed(1)} %). ${c.a > .05 ? '<b style="color:#b8431f">α가 5 %를 넘어 근사식이 잘 안 맞아요.</b>' : 'α가 5 % 이하라 근사식을 써도 돼요.'}`;
  const Kn = a ? 'K<sub>a</sub>' : 'K<sub>b</sub>', Kc = a ? 'K<sub>b</sub>' : 'K<sub>a</sub>';
  $('conj').innerHTML = o.strong && !a ? 'NaOH는 이온 결합 물질이라 물에 녹으면 OH⁻가 바로 나와요. 짝산의 세기는 따지지 않아요.' : o.strong ? `${Kn}(HCl) ≈ 10⁷로 매우 커요. 짝염기 Cl⁻의 ${Kc}는 ${sci(KW / 1e7)}으로 매우 작아 물과 거의 반응하지 않아요.` : `${a ? '산 HA' : '염기 B'}의 짝${a ? '염기' : '산'}은 <b>${sup(o.conj)}</b>예요.<br>${Kn} × ${Kc} = K<sub>w</sub> = 1.0×10⁻¹⁴<br>${Kc} = ${sci(KW)} ÷ ${sci(o.K)} = <b>${sci(KW / o.K)}</b><br>${Kn}가 ${KW / o.K > o.K ? '작을수록' : '클수록'} 짝${a ? '염기' : '산'}의 ${Kc}는 ${KW / o.K > o.K ? '커서 짝' + (a ? '염기' : '산') + '가 강해요' : '작아 짝' + (a ? '염기' : '산') + '가 약해요'}.`;
}

/* ---------- 그래프 ---------- */
const g2 = plot($('graph'), () => {
  const c = cur(), a = isA(), o = c.o, ser = [], pts = id => { const q = []; for (let x = 0; x <= 3.001; x += .25) { const C = 10 ** -x; q.push([x, solve(it(id), C).pH]); } return q; };
  ser.push({ name: a ? 'HCl' : 'NaOH', color: '#ffc552', pts: pts(a ? 'HCl' : 'NaOH'), dash: [7, 4] });
  if (!o.strong) ser.push({ name: o.custom ? (a ? 'HA' : 'B') : sup(o.f).replace(/<[^>]+>/g, ''), color: '#6aa8ff', pts: pts(s.id) });
  return { x: [0, 3, 1], y: a ? [0, 7, 1] : [7, 14, 1], xl: innerWidth < 560 ? '−log C' : '−log C  (0은 1 M, 1은 0.1 M, 3은 0.001 M)', yl: 'pH', vline: null, series: ser, points: [{ x: s.ci, y: c.pH, now: true, label: `pH ${fp(c.pH)}`, color: '#0b6e57' }] };
});
function bars() { // 교재처럼 입자 수 막대그래프
  const f = fitCv($('graph')); if (!f) return; const { x, W, H } = f, ks = KS(), c = cur(), n = N0 - Math.round(c.a * N0), want = [n, Math.round(c.a * N0), Math.round(c.a * N0)], sm = H < 170, L = sm ? 34 : 52, B = sm ? 22 : 44, Tp = sm ? 16 : 26, w = W - L - 20, h = H - B - Tp, Y = v => Tp + h - v / N0 * h;
  x.font = FONT(13); x.textBaseline = 'middle'; x.textAlign = 'right';
  for (let v = 0; v <= N0; v += 10) { x.strokeStyle = v ? 'rgba(160,205,215,.16)' : 'rgba(200,228,232,.6)'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, Y(v) + .5); x.lineTo(L + w, Y(v) + .5); x.stroke(); x.fillStyle = '#a9c4c9'; x.fillText(v, L - 7, Y(v)); }
  x.fillStyle = '#e6f1f2'; x.textAlign = 'left'; x.fillText(sm ? '점선: 처음 80개' : '입자 수(개)   점선: 처음 분자 80개', 10, 12);
  x.strokeStyle = '#ffc552'; x.setLineDash([6, 4]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(L, Y(N0)); x.lineTo(L + w, Y(N0)); x.stroke(); x.setLineDash([]); 
  const bw = Math.min(110, w / 4); ks.forEach((k, i) => { const cx = L + w * (i + .5) / 3, hh = Y(0) - Y(want[i]); x.fillStyle = LC[k]; x.globalAlpha = s.off[k] ? .25 : 1; x.fillRect(cx - bw / 2, Y(want[i]), bw, Math.max(0, hh)); x.globalAlpha = 1; x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = FONT(sm ? 14 : 18); x.fillText(want[i], cx, Y(want[i]) - (sm ? 9 : 13)); x.font = FONT(sm ? 13 : 15); x.fillStyle = LC[k]; x.fillText(UL[k], cx, Y(0) + (sm ? 12 : 17)); });
}

/* ---------- 매 프레임 ---------- */
let tm = 0, bub = 0; const bubG = new T.SphereGeometry(.1, 12, 10), bubM = new T.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: .75, roughness: .1, emissive: '#cfeaff', emissiveIntensity: .35 });
S1.tick = dt => {
  tm += dt; const c = cur(), cp = bench.cam.position;
  liq.tint(liqC, .4); glow.color.copy(liqC); glow.intensity = 10;
  zinc.visible = s.zn && isA(); lbZ.on = zinc.visible;
  // 입자
  for (const o of parts) {
    const p = o.position; o.scale.setScalar(damp(o.scale.x, s.off[o.kind] ? .3 : zinc.visible ? .55 : 1, 8, dt)); o.visible = true;
    o.v.x += (R() - .5) * 9 * dt - p.z * .5 * dt; o.v.z += (R() - .5) * 9 * dt + p.x * .5 * dt; o.v.y += (R() - .5) * 9 * dt; if (o.v.length() > .8) o.v.multiplyScalar(1 - Math.min(1, dt * 3));
    for (const e of parts) { if (e === o) continue; const dx = p.x - e.position.x, dy = p.y - e.position.y, dz = p.z - e.position.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < .2 && d2 > 1e-6) { const f = dt * 5 * (.45 - Math.sqrt(d2)) / Math.sqrt(d2); o.v.x += dx * f; o.v.y += dy * f; o.v.z += dz * f; } }
    p.addScaledVector(o.v, dt); const Rr = BR - .3, h = Math.hypot(p.x, p.z); if (h > Rr) { p.x *= Rr / h; p.z *= Rr / h; o.v.x -= p.x * .8; o.v.z -= p.z * .8; } const lo = BY + .3, hi = BY + LV - .25; if (p.y < lo) { p.y = lo; o.v.y = Math.abs(o.v.y); } if (p.y > hi) { p.y = hi; o.v.y = -Math.abs(o.v.y); } o.face(cp);
  }
  // 전구: 이온 농도에 따라
  const br = clamp(Math.sqrt(c.x / .1), 0, 1.15); bulbL.intensity = damp(bulbL.intensity, br * 34, 8, dt); fil.material.opacity = .15 + clamp(br, 0, 1) * .85; fil.scale.setScalar(1 + br * 1.4); lbE.on = true;
  // 아연에서 수소 기포
  if (zinc.visible) { const rate = Math.min(36, 18 * Math.sqrt(c.h / .1)) * (isA() ? 1 : 0); bub += rate * dt; while (bub >= 1 && bubs.length < 90) { bub--; const b = new T.Mesh(bubG, bubM); b.renderOrder = 12; b.position.set((R() - .5) * .8, BY + .28, .1 + (R() - .5) * .4); b.vy = .8 + R() * .8; b.sc = .6 + R() * .9; b.scale.setScalar(b.sc); S1.scene.add(b); bubs.push(b); } bub = Math.min(bub, 1); if (rate > 3) { s.znT = (s.znT || 0) + dt; } }
  for (let i = bubs.length - 1; i >= 0; i--) { const b = bubs[i]; b.position.y += b.vy * dt; b.position.x += Math.sin(tm * 3 + i) * .15 * dt; if (b.position.y > BY + LV) { S1.scene.remove(b); bubs.splice(i, 1); } }
  if (zinc.visible && c.o.f === 'HCl' ) { s.znHCl = (s.znHCl || 0) + dt; } if (zinc.visible && c.o.f === 'CH_3COOH') { s.znAc = (s.znAc || 0) + dt; } if (s.znHCl > 2 && s.znAc > 2) tdA.ok('zn');
  if (fx) { const a = isA(), C = c.C; fx.set({ K: { t: sci(c.o.K), n: .55, v: 0, q: 1e9 }, N: { t: `${fm(c.x)} M`, n: c.x / C, v: c.x, q: C * .004 }, P: { t: `${fm(c.x)} M`, n: c.x / C, v: c.x, q: C * .004 }, X: { t: `${fm(c.X)} M`, n: c.X / C, v: c.X, q: C * .004 } }, dt); }
  if (s.tab === 'ion') bars(); else g2();
};

/* ---------- 조작 ---------- */
const setZn = on => { s.zn = on; $('zn').textContent = on ? '아연 조각 꺼내기' : '아연 조각 넣기'; if (on && !isA()) hint('염기에서는 아연이 반응하지 않아 쓰지 않아요'); else hint(''); };
$('zn').onclick = () => { if (!isA()) { hint('아연과 반응하는 것은 산이에요. 산을 고르세요'); return; } setZn(!s.zn); };
$('pick').onclick = e => { const b = e.target.closest('button'); if (!b) return; s.act = 1; s.id = b.dataset.v; s.off = {}; if (!isA()) setZn(false); lastSig = ''; ui(); };
$('conc').oninput = () => { s.act = 1; s.ci = +$('conc').value; ui(); };
$('kk').oninput = () => { s.act = 1; s.kk = +$('kk').value; ui(); };
$('ions').onclick = e => { const b = e.target.closest('button'); if (b) { s.off[b.dataset.i] = !s.off[b.dataset.i]; ui(); } };
const ST = { ion: '입자와 전구, 아연 기포를 비교해 보세요', ka: '이온화 상수 Ka가 클수록 pH는 어떻게 달라질까요?' };
function go(t) { s.tab = t; lastSig = ''; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); document.querySelectorAll('[data-p]').forEach(p => { if (p.dataset.p) p.hidden = p.dataset.p !== t; }); $('say')._h = $('why')._h = null; if (t === 'ion' && SUB[s.id].custom) s.id = isA() ? 'HCl' : 'NaOH'; ui(); hint(ST[t]); history.replaceState(null, '', '#t-' + t); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
bench.cv.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); $('zn').click(); } });
const mq = matchMedia('(max-width:820px)'), fxP = $('fx').parentNode, place = () => { $('more').open = !mq.matches ? true : $('more').open; (mq.matches ? $('fxslot') : fxP).appendChild($('fx')); if (!mq.matches) fxP.insertBefore($('fx'), fxP.querySelector('.scope')); };
mq.addEventListener('change', place); place();
chrome(app, bench); document.body.dataset.level = '고'; go(location.hash.slice(3) === 'ka' ? 'ka' : 'ion'); bench.show(S1);
setTimeout(() => hint(''), 5000);
window.__lab = { bench, s, cur, solve, parts };
