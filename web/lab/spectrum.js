// 스펙트럼 탐정 실험실: 연속·방출·흡수 스펙트럼, 별의 흡수선으로 원소 찾기 (통합과학1 II-1-01 A·B)
import { finQ } from './cosmos-q.js';
import { T, $, V, clamp, mat, mesh, rbox, cyl, createBench, chrome, todo, html, snd, FONT, fitCv } from './bench.js';
const app = $('app'), bench = createBench(app);
const W0 = 380, W1 = 780, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const EL = { H: { n: '수소', c: '#ff5c8a', L: [410.2, 434.0, 486.1, 656.3], g: '#ff4d79' }, He: { n: '헬륨', c: '#ffd24a', L: [447.1, 501.6, 587.6, 667.8, 706.5], g: '#ffe08a' }, Na: { n: '나트륨', c: '#ff9f1a', L: [568.8, 589.0], g: '#ffc21a' }, Ca: { n: '칼슘', c: '#4dd0a8', L: [393.4, 396.8, 422.7, 616.2], g: '#ff9a5c' } };
const STAR = { A: { n: '별 A', el: { H: 1, He: .55, Ca: .65 }, col: '#ffe9a8' }, B: { n: '별 B', el: { H: .8, Na: 1 }, col: '#ffc48a' } };
const starLines = k => Object.entries(STAR[k].el).flatMap(([e, m]) => EL[e].L.map(l => ({ l, w: m * (l === 656.3 ? 1 : .86), e })));
function wl2rgb(w) { let r = 0, g = 0, b = 0; if (w < 440) { r = -(w - 440) / 60; b = 1; } else if (w < 490) { g = (w - 440) / 50; b = 1; } else if (w < 510) { g = 1; b = -(w - 510) / 20; } else if (w < 580) { r = (w - 510) / 70; g = 1; } else if (w < 645) { r = 1; g = -(w - 645) / 65; } else r = 1; const f = w < 420 ? .3 + .7 * (w - 380) / 40 : w > 700 ? .3 + .7 * (780 - w) / 80 : 1; return [r, g, b].map(v => Math.round(255 * Math.pow(clamp(v * f, 0, 1), .8))); }
const LUT = Array.from({ length: 401 }, (_, i) => wl2rgb(W0 + i));
const col = l => LUT[clamp(Math.round(l - W0), 0, 400)];
const st = { mode: 'bulb', el: 'H', sel: new Set(), cmp: false, tubes: new Set(), pick: null, res: null, dirty: true };

/* ---------- 3D 장면: 광원 → 프리즘 → 스크린 ---------- */
const S = bench.newStage({ target: [0, 2.1, 0], dir: [-.35, .28, 1], size: [9.4, 5.2], az: .9 });
const sc = S.scene; sc.environmentIntensity = .7; S.key.intensity = 300;
const SX = -3.4, PX = 0, EX = 3.3, PY = 2.1;
// 작업대
sc.add(mesh(rbox(10.6, .3, 3, .1), mat.dark(), [0, .55, 0]));
// 프리즘
{ const sh = new T.Shape(); sh.moveTo(-.95, 0); sh.lineTo(.95, 0); sh.lineTo(0, 1.65); sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth: 1.3, bevelEnabled: false }); g.translate(0, 0, -.65);
  const p = new T.Mesh(g, mat.glass('#cfe9ff', .3)); p.position.set(PX, PY - .8, 0); p.renderOrder = 6; sc.add(p); }
sc.add(mesh(cyl(.18, .5, 24), mat.steel(), [PX, .95, 0]));
// 스크린(스펙트럼이 그려져요)
const scrC = document.createElement('canvas'); scrC.width = 64; scrC.height = 400; const scrT = new T.CanvasTexture(scrC); scrT.colorSpace = T.SRGBColorSpace;
const SCR_H = 1.6, SCR_Y = PY - .75, scr = new T.Mesh(new T.PlaneGeometry(.9, SCR_H), new T.MeshBasicMaterial({ map: scrT, toneMapped: false })); scr.position.set(EX + .45, SCR_Y, 0); scr.rotation.y = -.35; sc.add(scr);
sc.add(mesh(rbox(1.1, SCR_H + .2, .12, .04), mat.dark(), [EX + .45, SCR_Y, -.1]).rotateY(-.35));
// 광원 3종
const src = { bulb: new T.Group(), tube: new T.Group(), star: new T.Group() }; Object.values(src).forEach(g => { g.position.set(SX, PY, 0); sc.add(g); });
const fil = new T.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb347', emissiveIntensity: 3.2 });
{ const gl = new T.Mesh(new T.SphereGeometry(.7, 32, 24), mat.glass('#ffffff', .18)); const f = new T.Mesh(new T.CylinderGeometry(.06, .06, .5, 12), fil); f.rotation.z = Math.PI / 2; src.bulb.add(gl, f, mesh(cyl(.28, .5, 24), mat.brushed(), [-.1, -.9, 0]).rotateZ(0)); }
const gasM = new T.MeshStandardMaterial({ color: '#ff4d79', emissive: '#ff4d79', emissiveIntensity: 2.6, transparent: true, opacity: .9 });
{ const tb = new T.Mesh(cyl(.38, 1.9, 32, .38, true), mat.glass('#ffffff', .2)); tb.rotation.z = Math.PI / 2; const gas = new T.Mesh(cyl(.26, 1.7, 24), gasM); gas.rotation.z = Math.PI / 2; src.tube.add(tb, gas, mesh(cyl(.3, .3, 20), mat.dark(), [-1.05, 0, 0]).rotateZ(Math.PI / 2), mesh(cyl(.3, .3, 20), mat.dark(), [1.05, 0, 0]).rotateZ(Math.PI / 2)); }
const starM = new T.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffd27a', emissiveIntensity: 2.4 }), atmM = new T.MeshStandardMaterial({ color: '#ffb36b', emissive: '#ff8a3d', emissiveIntensity: .5, transparent: true, opacity: .22, depthWrite: false });
{ src.star.add(new T.Mesh(new T.SphereGeometry(.62, 40, 28), starM), new T.Mesh(new T.SphereGeometry(.98, 40, 28), atmM)); }
const lamp = new T.PointLight('#ffd9a0', 14, 12, 1.6); lamp.position.set(SX, PY, 1); sc.add(lamp);
// 빛줄기: 들어오는 빛 + 프리즘 뒤로 퍼지는 빛 (파장마다 한 줄)
const rm = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, toneMapped: false, depthWrite: false, blending: T.AdditiveBlending });
const beamIn = new T.Mesh(new T.BoxGeometry(1, .07, .07), rm('#ffffff', .9)); sc.add(beamIn);
const POOL = 64, rays = Array.from({ length: POOL }, () => { const m = new T.Mesh(new T.BoxGeometry(1, .05, .05), rm('#ffffff', 0)); m.visible = false; sc.add(m); return m; });
const exitP = V(PX + .55, PY - .6, 0), yOf = l => SCR_Y - SCR_H / 2 + SCR_H * (l - W0) / 400; // 스크린 그림의 같은 파장 위치(보라 아래, 빨강 위)
function seg3(m, a, b) { const d = b.clone().sub(a), L = d.length(); m.position.copy(a).addScaledVector(d, .5); m.scale.x = L; m.rotation.z = Math.atan2(d.y, d.x); }
seg3(beamIn, V(SX + .8, PY, 0), V(PX - .3, PY - .05, 0));
const lbSrc = S.label('', ''), lbPr = S.label('프리즘', ''), lbSc = S.label('스펙트럼', ''); lbSrc.pos.set(SX, PY + 1.25, 0); lbPr.pos.set(PX, PY + 1.35, 0); lbSc.pos.set(EX + .45, SCR_Y + 1.15, 0);
let portrait = false; const fit = () => { const r = bench.view.getBoundingClientRect(), p = r.width / Math.max(1, r.height) < 1.1; S.view.size = p ? [9.4, 5.6] : [9.8, 5.4]; S.view.target.set(0, p ? .15 : 1.0, 0); if (p !== portrait) { portrait = p; if (bench.stage) bench.home(); } }; fit(); new ResizeObserver(fit).observe(bench.view);

/* ---------- 스펙트럼 값 ---------- */
const linesNow = () => st.mode === 'tube' ? EL[st.el].L.map(l => ({ l, w: .9, e: st.el })) : st.mode === 'A' || st.mode === 'B' ? starLines(st.mode) : [];
const gauss = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s));
function rgb(kind, l, lines) {
  const c = col(l);
  if (kind === 'cont') return c;
  if (kind === 'abs') { let d = 0; for (const q of lines) d = Math.max(d, q.w * gauss(l, q.l, 2.3 + q.w * 2.2)); return c.map(v => Math.round(v * (1 - clamp(d * 1.05, 0, 1)))); }
  let a = 0, h = 0; for (const q of lines) { a = Math.max(a, gauss(l, q.l, 1.5)); h = Math.max(h, gauss(l, q.l, 6) * .3); }
  const k = clamp(a + h, 0, 1); const lc = q => q; return lc(c).map(v => Math.round(Math.min(255, v * (a + h * .8) * 1.08 + 255 * a * a * .5)));
}
const STRIPS = () => st.mode === 'bulb' ? [{ k: 'cont', t: '연속 스펙트럼 (백열전구)', lines: [] }]
  : st.mode === 'tube' ? [{ k: 'emit', t: `방출 스펙트럼 (${EL[st.el].n} 방전관)`, lines: linesNow() }, { k: 'abs', t: `흡수 스펙트럼 (같은 ${EL[st.el].n})`, lines: linesNow() }]
  : [{ k: 'abs', t: `${STAR[st.mode].n} 의 흡수 스펙트럼`, lines: linesNow() }, { k: 'emit', t: st.sel.size ? '내가 고른 원소의 방출선' : '아래 원소를 눌러 방출선을 비교해요', lines: [...st.sel].flatMap(e => EL[e].L.map(l => ({ l, w: .9, e }))) }];

/* ---------- 아래쪽 2차원 스펙트럼 ---------- */
const cv = $('spec'); let geo = null;
function draw() {
  const f = fitCv(cv); if (!f) return; const { x, W, H } = f, P = 10, SW = W - P * 2, strips = STRIPS(), n = strips.length, AX = 22, lab = 18, SH = (H - AX - lab * n - 4 * (n - 1)) / n;
  x.fillStyle = '#02040a'; x.fillRect(0, 0, W, H); geo = { P, SW, rows: [] }; const X = l => P + (l - W0) / 400 * SW;
  strips.forEach((s, i) => {
    const y0 = i * (lab + SH + 4) + lab; geo.rows.push({ y0, h: SH, ...s });
    x.font = FONT(W < 360 ? 12 : 13); x.fillStyle = '#dfe9ee'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(s.t, P, y0 - 5);
    for (let px = 0; px < SW; px += 1) { const l = W0 + px / SW * 400, c = rgb(s.k, l, s.lines); x.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; x.fillRect(P + px, y0, 1.4, SH); }
    x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 1; x.strokeRect(P + .5, y0 + .5, SW - 1, SH - 1);
  });
  // 파장 눈금 (오른쪽으로 갈수록 파장이 길어져요)
  const yb = geo.rows[n - 1].y0 + SH; x.fillStyle = '#c9d6dc'; x.font = FONT(W < 360 ? 11 : 12); x.textAlign = 'center'; x.strokeStyle = 'rgba(255,255,255,.45)';
  for (let l = 400; l <= 750; l += 50) { x.beginPath(); x.moveTo(X(l) + .5, yb); x.lineTo(X(l) + .5, yb + 5); x.stroke(); x.fillText(l, X(l), yb + 17); }
  x.textAlign = 'right'; x.fillStyle = '#8fa4ae'; x.fillText('nm', W - 4, yb + 17);
  // 별 모드: 고른 원소의 선이 별의 선과 같은 자리인지 점선으로 이어 보여 줘요
  if (st.mode === 'A' || st.mode === 'B') {
    const sl = starLines(st.mode), r0 = geo.rows[0], r1 = geo.rows[1];
    for (const e of st.sel) for (const l of EL[e].L) { const hit = sl.some(q => Math.abs(q.l - l) < 3); x.strokeStyle = hit ? EL[e].c : 'rgba(255,90,90,.9)'; x.lineWidth = hit ? 2 : 1.5; x.setLineDash(hit ? [4, 3] : [2, 3]); x.beginPath(); x.moveTo(X(l), r0.y0); x.lineTo(X(l), r0.y0 + r0.h); x.moveTo(X(l), r1.y0); x.lineTo(X(l), r1.y0 + r1.h); x.stroke(); x.setLineDash([]); if (!hit) { x.fillStyle = '#ff6b6b'; x.font = FONT(14); x.textAlign = 'center'; x.fillText('✕', X(l), r1.y0 + r1.h - 4); } }
  }
  if (st.mode === 'tube' && st.cmp) { const r0 = geo.rows[0], r1 = geo.rows[1]; x.strokeStyle = '#ffffff'; x.lineWidth = 1.6; x.setLineDash([4, 3]); EL[st.el].L.forEach(l => { x.beginPath(); x.moveTo(X(l), r0.y0); x.lineTo(X(l), r0.y0 + r0.h); x.moveTo(X(l), r1.y0); x.lineTo(X(l), r1.y0 + r1.h); x.stroke(); }); x.setLineDash([]); }
  if (st.pick) { const r = geo.rows[0], px = X(st.pick.l); x.strokeStyle = '#ffd23f'; x.lineWidth = 2.5; x.beginPath(); x.arc(px, r.y0 + r.h / 2, 11, 0, 7); x.stroke(); x.fillStyle = '#ffd23f'; x.font = FONT(13); x.textAlign = px > W - 70 ? 'right' : 'left'; x.fillText(Math.round(st.pick.l) + ' nm', px + (px > W - 70 ? -14 : 14), r.y0 + r.h / 2 + 5); }
  st.dirty = false;
}
new ResizeObserver(() => st.dirty = true).observe(cv);
cv.addEventListener('click', e => {
  if (!geo) return; const r = cv.getBoundingClientRect(), a = e.clientX - r.left, b = e.clientY - r.top, row = geo.rows[0]; if (!row.lines.length) return;
  const px = l => geo.P + (l - W0) / 400 * geo.SW; let best = null, d = 16; row.lines.forEach(q => { const t = Math.abs(px(q.l) - a); if (t < d) { d = t; best = q; } }); if (!best || b > row.y0 + row.h + 6) return;
  st.pick = best; st.dirty = true; snd.plop();
  const sl = st.mode === 'A' || st.mode === 'B'; if (sl) { const mx = Math.max(...row.lines.map(q => q.w)); if (best.w >= mx - .001) td.ok('thick'); st.res = { html: `<b>${best.l.toFixed(0)} nm</b> = <b>${EL[best.e].n}</b>의 선. 굵을수록 많아요.` }; } else st.res = { html: `<b>${best.l.toFixed(0)} nm</b> = ${EL[st.el].n}만의 자리` };
});

/* ---------- 조작 ---------- */
const td = todo($('todoA')), fin = finQ($('todoA'), td, 'fin', '1'), qh = $('qh'); qh.onclick = () => { const o = $('qbox').classList.toggle('open'); qh.setAttribute('aria-expanded', o); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('#qbox')) { $('qbox').classList.remove('open'); qh.setAttribute('aria-expanded', false); } });
$('chips').innerHTML = Object.entries(EL).map(([k, v]) => `<button type="button" data-e="${k}" style="--c:${v.c}">${k}<small>${v.n}</small></button>`).join('');
$('modes').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.mode = b.dataset.v; st.pick = null; st.res = null; if (st.mode === 'tube') st.tubes.add(st.el); sync(); };
$('chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.e; if (st.mode === 'tube') { st.el = k; st.tubes.add(k); st.pick = null; if (['H', 'He', 'Na'].every(q => st.tubes.has(q))) td.ok('tubes'); } else if (st.mode === 'A' || st.mode === 'B') { st.sel.has(k) ? st.sel.delete(k) : st.sel.add(k); st.res = null; } sync(); };
$('act').onclick = () => {
  if (st.mode === 'tube') { st.cmp = !st.cmp; if (st.cmp) td.ok('cmp'); sync(); return; }
  if (st.mode !== 'A' && st.mode !== 'B') return; const tr = Object.keys(STAR[st.mode].el), sel = [...st.sel], sl = starLines(st.mode);
  const wrong = sel.filter(e => !tr.includes(e)), miss = tr.filter(e => !st.sel.has(e)), left = sl.filter(q => !sel.some(e => EL[e].L.some(l => Math.abs(l - q.l) < 3)));
  if (!wrong.length && !miss.length) { td.ok(st.mode); st.res = { html: `<b>맞았어요!</b> ${tr.map(e => EL[e].n).join('·')}. 선 <b>위치</b>=원소 종류, <b>굵기</b>=양` }; snd.ok(); }
  else if (wrong.length) st.res = { html: `빨간 ✕가 있는 원소(${wrong.map(e => EL[e].n).join('·')})는 빼 보세요.` };
  else st.res = { html: `${Math.round(left[0].l)} nm 선이 남았어요. 이 자리에 선이 있는 원소를 더 골라요.` };
  sync();
};
function sync() {
  document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.mode));
  const tube = st.mode === 'tube', star = st.mode === 'A' || st.mode === 'B';
  $('chips').classList.toggle('off', !tube && !star); document.querySelectorAll('#chips button').forEach(b => b.setAttribute('aria-pressed', tube ? b.dataset.e === st.el : star && st.sel.has(b.dataset.e)));
  const a = $('act'); a.hidden = !tube && !star; a.textContent = tube ? '위치 비교' : '성분 확인'; a.setAttribute('aria-pressed', tube && st.cmp);
  st.dirty = true; scene3d();
  const q = st.res ? st.res.html : st.mode === 'bulb' ? '모든 색이 끊기지 않고 이어져요: <b>연속 스펙트럼</b>' : tube ? `<b>${EL[st.el].n}</b>만의 밝은 선: <b>방출 스펙트럼</b>. 원소를 바꿔 선의 자리를 비교해요.` : `검은 <b>흡수선</b>과 같은 자리에 선이 있는 원소를 골라요.`;
  html($('say'), q); html($('who'), st.mode === 'bulb' ? '백열전구' : tube ? EL[st.el].n + ' 방전관' : STAR[st.mode].n);
}
function scene3d() {
  src.bulb.visible = st.mode === 'bulb'; src.tube.visible = st.mode === 'tube'; src.star.visible = st.mode === 'A' || st.mode === 'B';
  if (st.mode === 'tube') { gasM.color.set(EL[st.el].g); gasM.emissive.set(EL[st.el].g); lamp.color.set(EL[st.el].g); lamp.intensity = 10; } else if (st.mode === 'bulb') { lamp.color.set('#ffd9a0'); lamp.intensity = 16; } else { starM.color.set(STAR[st.mode].col); starM.emissive.set(STAR[st.mode].col); lamp.color.set(STAR[st.mode].col); lamp.intensity = 14; }
  lbSrc.set(st.mode === 'bulb' ? '백열전구' : st.mode === 'tube' ? EL[st.el].n + ' 방전관' : STAR[st.mode].n + '(바깥은 대기)');
  // 프리즘 뒤의 빛줄기와 스크린 줄무늬
  const lines = linesNow(), kind = st.mode === 'tube' ? 'emit' : st.mode === 'bulb' ? 'cont' : 'abs'; let k = 0;
  beamIn.material.color.set(st.mode === 'tube' ? EL[st.el].g : '#fff6e0'); beamIn.material.opacity = .9;
  const put = (l, o) => { const r = rays[k++]; if (!r) return; r.userData.l = l; r.visible = o > .03; r.material.color.setRGB(...col(l).map(v => v / 255)); r.material.opacity = o; seg3(r, exitP, V(EX, yOf(l), 0)); };
  if (kind === 'emit') lines.forEach(q => put(q.l, 1)); else for (let l = 384; l <= 778 && k < POOL; l += 7) { if (kind === 'abs' && lines.some(q => Math.abs(l - q.l) < 5.5)) continue; put(l, .85); } // 흡수선 자리는 빛줄기를 빼요
  for (; k < POOL; k++) rays[k].visible = false;
  const x = scrC.getContext('2d'), im = x.createImageData(64, 400); for (let y = 0; y < 400; y++) { const l = W0 + (1 - y / 399) * 400, c = rgb(kind, l, lines); for (let i = 0; i < 64; i++) { const o = (y * 64 + i) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255; } } x.putImageData(im, 0, 0); scrT.needsUpdate = true;
}
S.tick = (dt, t) => { window.__rays = rays; if (st.dirty) draw(); lamp.intensity += Math.sin(t * 3) * .004; };
chrome(app, bench); sync(); bench.show(S);
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) bench.intro([-1.5, 2.6, 5.5], [0, 2.1, 0], 2.6);
window.__lab = { bench, st, S, sync, scrC, geo: () => geo, SCR_H, SCR_Y };
