// 산과 염기의 세기 문제 그림: 1 입자 그림 읽기 · 2 막대그래프 읽기 · 3 pH와 Ka  (완자 화학 반응의 세계 Ⅰ-1 문제를 설명하는 그림)
import { T, $, V, clamp, mat, mesh, rbox, createBench, html, chrome, todo, glassware, liquid, ionBall, sup, formula, fitCv, FONT } from './bench.js';
const app = $('app'), bench = createBench(app), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), R = Math.random;
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const N0 = 24, C0 = .1, KW = 1e-14, GR = ['가', '나', '다'], CS = [.001, .01, .1, 1];
const sci = v => { if (v === 0) return '0'; const [m, e] = v.toExponential(1).split('e'); return `${m}×10${String(+e).replace(/-/g, '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])}`; };
const fm = v => v >= .1 ? String(+v.toFixed(3)) : v >= .001 ? String(+v.toPrecision(2)) : sci(v);
const fp = v => (Math.round(v * 100) / 100).toFixed(2).replace(/0$/, '');
const solve = (K, C) => { let lo = -14, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, h = 10 ** m; (h - C * K / (K + h) - KW / h > 0 ? hi = m : lo = m); } const h = 10 ** ((lo + hi) / 2); return { h, x: C * K / (K + h), pH: -Math.log10(h) }; };
const sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const s = { tab: 'p', n: [], pick: [], done: false, ok: 0, xb: 5, ci: 2, ph: 3, dil: 0 };
const KD = { HA: ['#6b7f8e', 'HA'], H3O: ['#e2402e', 'H_3O^+'], A: ['#1e9a5c', 'A^−'] };

/* ================= 3D: 비커 세 개 ================= */
const S1 = bench.newStage({ target: [0, 1.5, 0], dir: [.05, .2, 1], size: [10.4, 4.6], az: .8 });
const BR = 1.05, BH = 2.1, LV = 1.65, BY = .42, BX = [-3.1, 0, 3.1], bk = [];
{
  const st = S1.scene; st.add(mesh(rbox(10.6, .3, 3.4, .12), mat.wood(), [0, .15, 0]));
  BX.forEach((x, i) => {
    const g = glassware(BR, BH, { marks: [[.55, ''], [1.0], [1.45]] }); g.position.set(x, BY - .1, 0); st.add(g);
    const lq = liquid(BR - .05, '#d9eef4', .3); lq.position.x = x; st.add(lq); lq.set(BY, LV - .15);
    const lab = S1.label(`(${GR[i]})`); lab.pos.set(x, BY + BH + .35, 0);
    const info = S1.label(''); info.pos.set(x, BY - .1, BR + .5);
    bk.push({ x, g, lq, lab, info, parts: [], on: true, n: -1 });
  });
}
const rndIn = x => { const a = R() * 6.283, r = Math.sqrt(R()) * (BR - .3); return V(x + Math.cos(a) * r, BY + .3 + R() * (LV - .85), Math.sin(a) * r); };
function setN(i, n) {
  const b = bk[i], want = { HA: N0 - n, H3O: n, A: n };
  for (const k of Object.keys(want)) { let L = b.parts.filter(o => o.kind === k); while (L.length > want[k]) { const o = L.pop(); S1.scene.remove(o); b.parts.splice(b.parts.indexOf(o), 1); } while (L.length < want[k]) { const o = ionBall(k, KD[k][0], KD[k][1], .17); o.position.copy(rndIn(b.x)); o.v.set(R() - .5, R() - .5, R() - .5); o.scale.setScalar(.01); S1.scene.add(o); b.parts.push(o); L = b.parts.filter(q => q.kind === k); } }
  b.n = n;
}
function show(idx, xs) { bk.forEach((b, i) => { const on = idx.includes(i); b.on = on; b.g.visible = b.lq.visible = on; b.lab.on = b.info.on = on; b.parts.forEach(o => o.visible = on); if (on) { const nx = xs[idx.indexOf(i)], dx = nx - b.x; b.g.position.x += dx; b.lq.position.x += dx; b.lab.pos.x = b.info.pos.x = nx; b.parts.forEach(o => o.position.x += dx); b.x = nx; } }); }
const tdP = todo($('todoP')), tdB = todo($('todoB')), tdD = todo($('todoD'));
const model = n => { const a = n / N0, h = C0 * a; return { a, H: h, pH: -Math.log10(h), K: n >= N0 ? Infinity : C0 * a * a / (1 - a) }; };
const order = () => s.n.map((n, i) => [n, i]).sort((x, y) => y[0] - x[0]).map(v => v[1]);

function newQ() { let L; do { L = sh([2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22]).slice(0, 3).sort((x, y) => x - y); } while (L[1] - L[0] < 3 || L[2] - L[1] < 3); s.n = sh(L); s.pick = []; s.done = false; ui(); }
const bx = () => ({ a: .01, b: s.xb * .005 }), bKa = x => x * x / (C0 - x);
const dState = () => { const C = CS[s.ci], h = 10 ** -s.ph, ok = h < C; return { C, h, ok, K: ok ? h * h / (C - h) : NaN, Ka: h * h / C }; };

let fx, fxTab = '';
function mkFx(t) {
  fx = t === 'p' ? formula($('fx'), [{ k: 'g0', sym: '(가)', name: 'A⁻ 수', color: '#55d494', up: 1 }, { k: 'g1', sym: '(나)', name: 'A⁻ 수', color: '#55d494', up: 1 }, { k: 'g2', sym: '(다)', name: 'A⁻ 수', color: '#55d494', up: 1 }])
    : t === 'b' ? formula($('fx'), [{ k: 'r', sym: '[B⁻] ÷ [A⁻]', name: '[H₃O⁺]의 비', color: '#ff7a6b', up: 1 }, '→', { k: 'k', sym: 'Ka의 비', name: 'HB ÷ HA', color: '#ffc552', up: 1 }])
      : formula($('fx'), [{ k: 'x', sym: sup('[H_3O^+]'), name: '10⁻ᵖᴴ', color: '#ff7a6b', up: 1 }, '→', { k: 'K', sym: 'Ka ≈ x²÷C', name: '이온화 상수', color: '#ffc552', up: 1 }]);
  fxTab = t;
}
const colName = [['HA', 'HA'], ['H3O', 'H₃O⁺'], ['A', 'A⁻']];
function ui() {
  if (fxTab !== s.tab) mkFx(s.tab);
  if (s.tab === 'p') {
    if (!s.n.length) return newQ();
    show([0, 1, 2], BX); const o = order();
    html($('rank'), GR.map((g, i) => { const at = s.pick.indexOf(i); return `<button type="button" data-i="${i}" ${at >= 0 ? 'class="dn" disabled' : ''}>${at >= 0 ? ['①', '②', '③'][at] + ' ' : ''}(${g})</button>`; }).join('')); $('pk').textContent = s.pick.length + ' / 3';
    bk.forEach((b, i) => { if (b.n !== s.n[i]) setN(i, s.n[i]); const m = model(s.n[i]); b.info.set(s.done ? `pH ${fp(m.pH)}` : `A⁻ ${s.n[i]}개`); b.lq.tint(new T.Color(s.done ? '#f4d8b8' : '#d9eef4'), .32); b.lab.set(`(${GR[i]})`); });
    $('ions').innerHTML = colName.map(([k, t]) => `<button type="button" style="--k:${KD[k][0]}"><i></i><span>${t}</span><b>${GR.map((g, i) => `(${g}) ${k === 'HA' ? N0 - s.n[i] : s.n[i]}`).join('  ')}</b></button>`).join('');
    if (!s.done) { html($('say'), s.pick.length ? `${s.pick.length}개 골랐어요. 다음으로 강한 산을 누르세요.` : '세 비커 속 이온(A⁻)을 세어 보세요. 가장 강한 산은 어느 것일까요?'); html($('why'), '<li><b>1단계</b> 세 비커는 농도(0.1 M)와 부피가 같아요.</li><li><b>2단계</b> 이온화한 비율은 (이온 수) ÷ 24예요. 이온이 많을수록 많이 이온화했어요.</li><li><b>3단계</b> 같은 농도에서 많이 이온화한 쪽이 <b>강산</b>이에요.</li>'); }
    else { if (!qDone[s.n.join()]) { qDone[s.n.join()] = 1; setTimeout(() => { if (s.tab === 'p' && s.done) mini('Q. pH가 가장 작은 용액은?', GR.map(g => `(${g})`), o[0], '이온이 가장 많은 (' + GR[o[0]] + ')이 pH가 가장 작아요.'); }, 900); }
      const good = s.pick.every((v, i) => v === o[i]), m = o.map(i => model(s.n[i])); html($('say'), good ? '맞아요! 이온이 가장 많은 쪽이 강산이에요.' : `아쉬워요. 강산부터 (${o.map(i => GR[i]).join(') > (')})예요.`);
      html($('why'), `<li>이온화한 비율: ${o.map(i => `(${GR[i]}) ${(s.n[i] / N0 * 100).toFixed(0)} %`).join(' > ')}</li><li>이온이 많을수록 <b>Ka가 크고 [H₃O⁺]가 크고 pH는 작아요</b>. (${GR[o[0]]})의 pH ${fp(m[0].pH)}, (${GR[o[2]]})의 pH ${fp(m[2].pH)}예요.</li><li>짝염기의 세기는 반대로 약산일수록 강해요. 기포 발생도 강산이 더 활발하고 전기 전도도도 더 커요.</li>`); }
    fx.set({ g0: { t: `${s.n[0]}개`, n: s.n[0] / N0, v: s.n[0], q: .1 }, g1: { t: `${s.n[1]}개`, n: s.n[1] / N0, v: s.n[1], q: .1 }, g2: { t: `${s.n[2]}개`, n: s.n[2] / N0, v: s.n[2], q: .1 } }, 1);
  } else if (s.tab === 'b') {
    show([0, 1], [-1.8, 1.8]); const { a, b } = bx(), nA = Math.round(a / C0 * N0), nB = Math.round(b / C0 * N0);
    [nA, nB].forEach((n, i) => { if (bk[i].n !== n) setN(i, n); bk[i].lab.set(i ? '(나) HB 수용액' : '(가) HA 수용액'); bk[i].info.set(`[${i ? 'B' : 'A'}⁻] ${fm(i ? b : a)} M`); bk[i].lq.tint(new T.Color('#d9eef4'), .3); });
    $('bv').textContent = `${fm(b)} M`;
    const rr = b / a, kr = bKa(b) / bKa(a); $('ions').innerHTML = colName.map(([k, t]) => `<button type="button" style="--k:${KD[k][0]}"><i></i><span>${t}</span><b>(가) ${k === 'HA' ? N0 - nA : nA}  (나) ${k === 'HA' ? N0 - nB : nB}</b></button>`).join('');
    html($('say'), Math.abs(rr - 1) < .01 ? '[A⁻]와 [B⁻]가 같아요. 세기도 같아요.' : rr > 1 ? `HB의 [B⁻]가 HA의 ${+rr.toFixed(1)}배예요. HB가 더 강한 산이에요.` : 'HB의 [B⁻]가 HA보다 작아요. HA가 더 강한 산이에요.');
    html($('why'), `<li>같은 농도(0.1 M)이므로 [A⁻] 막대가 높은 산이 더 많이 이온화했어요. 즉 <b>막대가 높은 쪽이 강산</b>이에요.</li><li>[H₃O⁺] = [A⁻]이므로 [H₃O⁺]의 비는 <b>${+rr.toFixed(1)}배</b>예요.</li><li>Ka = [A⁻]² ÷ (0.1 − [A⁻])이라 Ka의 비는 약 <b>${+kr.toFixed(1)}배</b>예요. 이온 수의 비를 제곱한 값 가까이 돼요.</li>`);
    fx.set({ r: { t: `${+rr.toFixed(1)}배`, n: clamp(rr / 5, 0, 1), v: rr, q: .05 }, k: { t: `${+kr.toFixed(1)}배`, n: clamp(kr / 25, 0, 1), v: kr, q: .2 } }, 1);
    if (s.act) { if (Math.abs(rr - 5) < .01) tdB.ok('five'); if (Math.abs(rr - 1) < .01) tdB.ok('same'); }
  } else {
    show([1], [0]); const d = dState(), na = d.ok ? Math.round(clamp(d.h / d.C, 0, 1) * N0) : N0; if (bk[1].n !== na) setN(1, na);
    bk[1].lab.set('HA 수용액'); bk[1].info.set(`${fm(d.C)} M · pH ${s.ph.toFixed(1)}`); bk[1].lq.tint(new T.Color('#d9eef4'), .3);
    $('cv').textContent = `${fm(d.C)} M`; $('phv').textContent = s.ph.toFixed(1); $('dil').disabled = !d.ok; $('ions').innerHTML = '';
    if (!d.ok) { html($('say'), `이 농도에서는 pH ${s.ph.toFixed(1)}가 나올 수 없어요.`); html($('why'), `<li>[H₃O⁺] = 10⁻${s.ph.toFixed(1)} = ${fm(d.h)} M이 처음 농도 ${fm(d.C)} M보다 크거나 같아요. 산이 처음 농도보다 많은 이온을 낼 수는 없어요.</li><li>농도를 진하게 하거나 pH를 크게 하세요.</li>`); }
    else {
      html($('say'), `Ka ≈ ${sci(d.Ka)}`);
      if (!s.dil) html($('why'), `<li><b>1단계</b> [H₃O⁺] = 10<sup>−pH</sup> = 10<sup>−${s.ph.toFixed(1)}</sup> = <b>${fm(d.h)} M</b></li><li><b>2단계</b> 이온화한 양 x = [H₃O⁺] = [A⁻] = ${fm(d.h)} M</li><li><b>3단계</b> Ka = x² ÷ (C − x) ≈ x² ÷ C = ${fm(d.h)}² ÷ ${fm(d.C)} = <b>${sci(d.Ka)}</b></li>${d.h / d.C > .05 ? '<li style="color:#b8431f">x가 C의 5 %를 넘어 C − x ≈ C 근사가 잘 안 맞아요.</li>' : ''}`);
      fx.set({ x: { t: `${fm(d.h)} M`, n: d.h / d.C, v: d.h, q: d.C * .003 }, K: { t: sci(d.Ka), n: .5, v: 0, q: 1e9 } }, 1);
      if (s.acs && Math.abs(d.C - .1) < 1e-9 && Math.abs(s.ph - 3) < 1e-9) tdD.ok('ka');
    }
  }
}
function dilute() {
  const d = dState(); if (!d.ok) return; if (!qDone.d) { qDone.d = 1; setTimeout(() => mini('Q. 100배 묽힐 때 pH가 더 많이 오르는 쪽은?', ['강산', '약산'], 0, '강산은 pH가 2 올라가고 약산은 1쯤 올라가요.'), 900); } s.dil = 1; const w0 = solve(d.K, d.C), w = solve(d.K, d.C / 100), st = solve(1e9, d.C), st2 = solve(1e9, d.C / 100); tdD.ok('dil'); ui();
  html($('say'), '100배 묽혔어요. pH는 얼마나 커졌을까요?'); html($('why'), `<li><b>약산 HA</b>: pH ${fp(w0.pH)} → ${fp(w.pH)} (<b>${(w.pH - w0.pH).toFixed(1)}</b> 커져요)</li><li><b>강산</b>: pH ${fp(st.pH)} → ${fp(st2.pH)} (<b>${(st2.pH - st.pH).toFixed(1)}</b> 커져요)</li><li>Ka는 온도가 같으면 그대로예요. 약산은 묽을수록 더 많이 이온화해 [H₃O⁺]가 덜 줄어요.</li>`);
}

/* ---------- 그래프 ---------- */
function bars(vals, names, max, step, unit, title) {
  const f = fitCv($('graph')); if (!f) return; const { x, W, H } = f, sm = H < 170, L = sm ? 38 : 56, B = sm ? 26 : 44, Tp = sm ? 28 : 40, h = Math.min(H - B - Tp, Math.round((W - L - 14) / 1.3)), w = W - L - 14, Y = v => Tp + h - v / max * h;
  x.font = FONT(sm ? 11 : 13); x.textBaseline = 'middle'; x.textAlign = 'right';
  for (let v = 0; v <= max + 1e-9; v += step) { x.strokeStyle = v ? 'rgba(160,205,215,.16)' : 'rgba(200,228,232,.6)'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, Y(v) + .5); x.lineTo(L + w, Y(v) + .5); x.stroke(); x.fillStyle = '#a9c4c9'; x.fillText(+v.toFixed(3), L - 6, Y(v)); }
  x.fillStyle = '#e6f1f2'; x.textAlign = 'left'; x.fillText(title, 8, 12);
  const n = vals.length, bw = Math.min(110, w / (n + 1)); vals.forEach((v, i) => { const cx = L + w * (i + .5) / n, top = Y(v); x.fillStyle = '#55d494'; x.fillRect(cx - bw / 2, top, bw, Y(0) - top); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = FONT(sm ? 13 : 17); x.fillText(unit(v), cx, top - (sm ? 9 : 13)); x.font = FONT(sm ? 12 : 15); x.fillStyle = '#9fe6c0'; x.fillText(names[i], cx, Y(0) + (sm ? 13 : 20)); });
}

/* ---------- 실험 끝 한 문제 ---------- */
let mqT = 0, qDone = {};
function mini(q, opts, right, note) {
  const m = $('mq'); m.hidden = false; clearTimeout(mqT);
  m.innerHTML = `<b>${q}</b><div class="o">${opts.map((o, i) => `<button type="button" data-i="${i}">${o}</button>`).join('')}</div><small hidden></small>`;
  m.querySelectorAll('button').forEach(b => b.onclick = () => { const i = +b.dataset.i; m.querySelectorAll('button').forEach(x => { x.disabled = true; }); b.classList.add(i === right ? 'ok' : 'no'); m.querySelectorAll('button')[right].classList.add('ok'); const sm = m.querySelector('small'); sm.hidden = false; sm.textContent = (i === right ? '맞아요! ' : '아쉬워요. ') + note; mqT = setTimeout(() => { m.hidden = true; }, 3800); });
}
let xbT = 0;
let gm = { L: 46, w: 300 };
function dilGraph() {
  const f = fitCv($('graph')); if (!f) return; const { x, W, H } = f, sm = H < 170, L = sm ? 30 : 46, B = sm ? 36 : 48, Tp = sm ? 12 : 24, h = Math.min(H - B - Tp, Math.round((W - L - 56) / 1.05)), w = Math.min(W - L - 56, Math.round(h * 1.4)), d = dState(); if (!d.ok) return;
  gm = { L, w };
  const X = v => L + v / 3 * w, Y = v => Tp + h - v / 8 * h; x.font = FONT(sm ? 11 : 13); x.textBaseline = 'middle'; x.textAlign = 'right';
  for (let v = 0; v <= 8; v++) { x.strokeStyle = v ? 'rgba(160,205,215,.14)' : 'rgba(200,228,232,.6)'; x.beginPath(); x.moveTo(L, Y(v) + .5); x.lineTo(L + w, Y(v) + .5); x.stroke(); if (!sm || v % 2 === 0) { x.fillStyle = '#a9c4c9'; x.fillText(v, L - 6, Y(v)); } }
  x.textAlign = 'center'; ['처음', '10배', '100배', '1000배'].forEach((t, i) => { x.fillStyle = '#a9c4c9'; x.fillText(t, X(i), Tp + h + 13); x.strokeStyle = 'rgba(160,205,215,.14)'; x.beginPath(); x.moveTo(X(i) + .5, Tp); x.lineTo(X(i) + .5, Tp + h); x.stroke(); });
  x.fillStyle = '#e6f1f2'; x.textAlign = 'left'; x.fillText('pH', 6, 8); x.textAlign = 'right'; x.fillText(sm ? '묽힐수록 →' : '묽힌 배수 (오른쪽일수록 묽어요)', L + w + 50, Tp + h + (sm ? 29 : 32));
  const line = (K, col, nm) => { x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); for (let t = 0; t <= 3.001; t += .1) { const p = solve(K, d.C / 10 ** t).pH; t ? x.lineTo(X(t), Y(p)) : x.moveTo(X(t), Y(p)); } x.stroke(); const e = solve(K, d.C / 1000).pH; x.fillStyle = col; x.textAlign = 'left'; x.font = FONT(sm ? 12 : 14); x.fillText(nm, X(0) + 10, Y(solve(K, d.C).pH) - 12); };
  line(1e9, '#ffc552', '강산'); line(d.K, '#6aa8ff', '약산');
  [[0, 1e9], [0, d.K]].forEach(([t, K]) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(X(t), Y(solve(K, d.C).pH), 5, 0, 7); x.fill(); });
  const dt = s.dil ? (s.dt ?? 2) : s.dt; if (dt != null) { x.strokeStyle = 'rgba(255,255,255,.55)'; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(X(dt), Tp); x.lineTo(X(dt), Tp + h); x.stroke(); x.setLineDash([]); [['#ffc552', 1e9], ['#6aa8ff', d.K]].forEach(([c, K], i) => { const p = solve(K, d.C / 10 ** dt).pH; x.fillStyle = c; x.beginPath(); x.arc(X(dt), Y(p), 7, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); x.font = FONT(sm ? 12 : 14); x.fillStyle = '#fff'; x.textAlign = dt > 2.2 ? 'right' : 'left'; x.fillText(p.toFixed(1), X(dt) + (dt > 2.2 ? -11 : 11), Y(p) + (i ? 12 : -12)); }); x.textAlign = dt > 2.2 ? 'right' : 'left'; x.fillStyle = '#fff'; x.fillText(`${Math.round(10 ** dt)}배`, X(dt) + (dt > 2.2 ? -6 : 6), Tp + 9); }
}

S1.tick = dt => {
  const cp = bench.cam.position;
  bk.forEach(b => { if (!b.on) return; for (const o of b.parts) {
    const p = o.position, dx = p.x - b.x; o.scale.setScalar(damp(o.scale.x, 1, 8, dt));
    o.v.x += (R() - .5) * 9 * dt - p.z * .5 * dt; o.v.z += (R() - .5) * 9 * dt + dx * .5 * dt; o.v.y += (R() - .5) * 9 * dt; if (o.v.length() > .8) o.v.multiplyScalar(1 - Math.min(1, dt * 3));
    for (const e of b.parts) { if (e === o) continue; const ex = p.x - e.position.x, ey = p.y - e.position.y, ez = p.z - e.position.z, d2 = ex * ex + ey * ey + ez * ez; if (d2 < .15 && d2 > 1e-6) { const f = dt * 5 * (.39 - Math.sqrt(d2)) / Math.sqrt(d2); o.v.x += ex * f; o.v.y += ey * f; o.v.z += ez * f; } }
    p.addScaledVector(o.v, dt); const Rr = BR - .27, hh = Math.hypot(p.x - b.x, p.z); if (hh > Rr) { p.x = b.x + (p.x - b.x) * Rr / hh; p.z *= Rr / hh; o.v.x -= (p.x - b.x) * .8; o.v.z -= p.z * .8; } const lo = BY + .25, hi = BY + LV - .4; if (p.y < lo) { p.y = lo; o.v.y = Math.abs(o.v.y); } if (p.y > hi) { p.y = hi; o.v.y = -Math.abs(o.v.y); } o.face(cp); } });
  if (s.tab === 'p') bars(s.n, GR.map(g => `(${g})`), 24, 4, v => v, 'A⁻ 입자 수(개)');
  else if (s.tab === 'b') { const { a, b } = bx(); bars([a, b], ['(가) [A⁻]', '(나) [B⁻]'], .06, .01, v => fm(v) + ' M', '몰농도(M)'); }
  else dilGraph();
};

$('rank').onclick = e => { const b = e.target.closest('button'); if (!b || s.done) return; s.act = 1; s.pick.push(+b.dataset.i); if (s.pick.length === 3) { const good = order().every((v, i) => v === s.pick[i]); s.done = true; if (good) { s.ok++; tdP.ok('one'); if (s.ok >= 3) tdP.ok('three'); } } ui(); };
$('newq').onclick = () => { s.n = []; ui(); }; $('clr').onclick = () => { s.pick = []; s.done = false; ui(); };
$('xb').oninput = () => { s.act = 1; s.xb = +$('xb').value; ui(); clearTimeout(xbT); xbT = setTimeout(() => { const r = s.xb / 2; if (qDone.b || s.tab !== 'b' || r === 1 || r === 2) return; qDone.b = 1; mini(`Q. (나)의 [B⁻]가 (가)의 ${r}배예요. Ka는 약 몇 배?`, [`${r}배`, `${+(r * r).toFixed(2)}배`, `${r * 3}배`], 1, 'Ka ≈ x² ÷ 0.1 이라서 [B⁻]의 제곱에 비례해요.'); }, 1500); };
$('cc').oninput = () => { s.act = s.acs = 1; s.ci = +$('cc').value; s.dil = 0; s.dt = null; ui(); }; $('ph').oninput = () => { s.act = s.acs = 1; s.ph = +$('ph').value; s.dil = 0; s.dt = null; ui(); };
$('dil').onclick = () => { s.act = 1; s.dt = 2; dilute(); };
$('graph').addEventListener('pointerdown', e => { if (s.tab !== 'd' || !dState().ok) return; const r = $('graph').getBoundingClientRect(); s.dt = clamp(Math.round((e.clientX - r.left - gm.L) / gm.w * 30) / 10, 0, 3); s.act = 1; s.gtap = 1; dilGraph(); }); $('und').onclick = () => { s.dil = 0; ui(); };
const ST = { p: '세 비커의 이온 수를 세어 보세요', b: '막대가 높을수록 이온이 많이 생긴 거예요', d: 'pH와 농도로 Ka를 구하고, 100배 묽혀 보세요' };
function go(t) { $('mq').hidden = true; s.tab = t; s.dil = 0; fxTab = ''; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); document.querySelectorAll('[data-p]').forEach(p => p.hidden = !p.dataset.p.split(' ').includes(t)); $('say')._h = $('why')._h = null; S1.view.size = t === 'p' ? [10.4, 4.6] : t === 'b' ? [7.4, 4.6] : [5.2, 4.6]; ui(); bench.home(); hint(ST[t]); history.replaceState(null, '', '#t-' + t); setTimeout(() => hint(''), 5500); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
const mq = matchMedia('(max-width:820px)'), fxP = $('fx').parentNode, place2 = () => { if (!mq.matches) $('more').open = true; (mq.matches ? $('fxslot') : fxP).appendChild($('fx')); if (!mq.matches) fxP.insertBefore($('fx'), fxP.querySelector('.scope')); };
mq.addEventListener('change', place2); place2();
chrome(app, bench); document.body.dataset.level = '고'; bench.show(S1); go(['p', 'b', 'd'].includes(location.hash.slice(3)) ? location.hash.slice(3) : 'p');
window.__lab = { bench, s, solve, model };
