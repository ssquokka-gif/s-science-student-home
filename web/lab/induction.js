// 전자기 유도 실험실: 1 자석과 코일 · 2 손발전기
import { merge, T, $, V, clamp, mat, mesh, rbox, cyl, curve, tube, tex, createBench, onPlane, wireMat, current, bigArrow, arrow3, scope, formula, level, fitCv, FONT, seg, html, chrome, todo, onDrag, holdBar, snd, CURC } from './bench.js';
const app = $('app'), bench = createBench(app), N_ = '#cf2f22', S_ = '#1f55b5', GOLD = '#ffdf94', COP = '#ff9a5c';
const X = V(1, 0, 0), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const sc = scope($('scope'), [{ name: '통과하는 자기장', color: GOLD }, { name: '유도 전류', color: CURC }]), scM = scope($('scope'), [{ name: '유도 전류', color: CURC }]);
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const fx = formula($('fx'), [{ k: 'V', sym: '|V|', name: '전압의 크기', color: CURC }, '=', { k: 'N', sym: 'N', name: '감은 수', color: COP }, '×', { top: [{ k: 'd', sym: 'Δ', name: '변한 양', color: '#ffffff' }, { k: 'B', sym: 'B', name: '자기장', color: GOLD }, '×', { k: 'S', sym: 'S', name: '넓이', color: '#8dffb0' }], bot: [{ k: 't', sym: 'Δt', name: '걸린 시간', color: '#dfe9eb' }] }, { k: 'm', sym: '−', name: '전류의 방향', color: '#c79bff' }]);
const mid = () => document.body.dataset.level === '중';
// 공식 값: 최근 0.1초 동안의 변화로 계산. rate = 1초당 자기 선속 변화(mWb/s)
const sg = (v, d) => (Math.abs(v) < .5 * 10 ** -d ? 0 : v).toFixed(d).replace('-', '−');
// 자기 선속 = B × S. 자석과 코일은 B가, 발전기는 S가 변해요
let fxT = ''; const chgT = t => { if (fxT === t) return; fxT = t; const e = k => $('fx').querySelector(`[data-k="${k}"]`); e('B').classList.toggle('chg', t === 'B'); e('S').classList.toggle('chg', t === 'S'); html($('m_b'), t === 'B' ? '<b>이 실험에서 변하는 값이에요.</b>' : '이 실험에서는 그대로예요.'); html($('m_s'), t === 'S' ? '코일이 돌면 넓어졌다 좁아져요. <b>이 실험에서 변하는 값이에요.</b>' : '코일 구멍의 넓이예요. 이 실험에서는 그대로예요.'); };
function fxSet(N, rate, dt, vmax, nmax, B, S, bn, sn, dir) { const dF = Math.abs(Math.round(rate * 10) / 100), v = N * dF / .1, tiny = dir && !dF; fx.set({ V: { t: tiny ? '아주 작음' : `${sg(v, 0)} mV`, n: v / vmax, v, q: vmax * .02 }, d: { t: tiny ? '아주 작음' : `${dF.toFixed(2)} mWb`, n: v / vmax, v, q: vmax * .02 }, m: { t: dir || '전류 없음', n: dir ? 1 : 0, v: 1 }, N: { t: `${N}번`, n: N / nmax, v: N, q: .5 }, B: { t: `${B.toFixed(2)} T`, n: bn, v: B, q: .004 }, S: { t: `${S.toFixed(0)} cm²`, n: sn, v: S, q: .4 }, t: { t: '0.1초', n: .35, v: 1 } }, dt); }

/* 막대자석: 글자가 네 면에 있는 두 토막 */
function barMagnet(L, w) {
  const face = rev => tex(1024, Math.round(1024 * w / L), (x, W, H) => { const a = rev ? [N_, 'N', S_, 'S'] : [S_, 'S', N_, 'N']; [0, 1].forEach(i => { x.fillStyle = a[i * 2]; x.fillRect(i * W / 2, 0, W / 2 + 1, H); x.fillStyle = '#fff'; x.font = `800 ${H * .66}px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(a[i * 2 + 1], W * (.25 + i * .5), H * .54); }); });
  const f = face(false), r = face(true), M = m => new T.MeshPhysicalMaterial({ map: m, roughness: .38, clearcoat: 1, clearcoatRoughness: .08 });
  return mesh(new T.RoundedBoxGeometry(L, w, w, 5, .055), [mat.paint(N_), mat.paint(S_), M(f), M(f), M(f), M(r)]);
}

/* ================= 1. 자석과 코일 ================= */
const S1 = bench.newStage({ target: [0, 2.0, .55], dir: [.2, .3, 1], size: [10.7, 6.5], az: 1.1 });
const Y = 2.05, CR = 1.02, CL = 2.5, ML = 2.8, MW = .74, RANGE = 4.2;
const c = { x: -3.9, tx: -3.9, v: 0, pol: 1, rot: 0, rotT: 0, i: 0, nd: 0, ndv: 0, turns: 16, mg: 1, wind: 1, auto: false, ph: 0, still: 0, last: null };
{ // 받침대와 레일
  const st = S1.scene;
  st.add(mesh(rbox(11, .26, 2.5, .1), mat.wood(), [0, .13, 0]));
  const acr = mat.glass('#d8f2f5', .16);
  [-1, 1].forEach(s => { st.add(mesh(rbox(.16, 1.42, .9, .05), mat.dark(), [s * 5.15, .95, 0])); st.add(mesh(cyl(.2, .12, 28), mat.brass(), [s * 5.15, 1.7, 0])); });
  [-.17, .17].forEach(z => { const r = mesh(cyl(.045, 10.3, 14), mat.brushed(), [0, 1.6, z]); r.rotation.z = Math.PI / 2; st.add(r); });
  // 코일 틀: 투명 원통과 양쪽 원판
  const bob = mesh(cyl(CR - .05, CL + .1, 64, CR - .05, true), acr, [0, Y, 0], false); bob.rotation.z = Math.PI / 2; bob.renderOrder = 2; st.add(bob);
  [-1, 1].forEach(s => { const sh = new T.Shape(); sh.absarc(0, 0, 1.36, 0, Math.PI * 2); const ho = new T.Path(); ho.absarc(0, 0, CR - .06, 0, Math.PI * 2); sh.holes.push(ho); const d = mesh(new T.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 56 }), mat.dark(), [s * (CL / 2 + .1) - .05, Y, 0]); d.rotation.y = Math.PI / 2; st.add(d); st.add(mesh(rbox(.16, .62, 1.5, .04), mat.dark(), [s * (CL / 2 + .1), .54, 0])); });
}
const mag = new T.Group(), car = new T.Group(); mag.position.y = Y; S1.scene.add(mag);
const bars = [barMagnet(ML, MW), barMagnet(ML, MW)]; bars.forEach(b => mag.add(b));
const carr = mesh(rbox(.9, .1, .56, .03), mat.dark(), [0, 1.66, 0]); S1.scene.add(carr);
function setMag() { bars[1].visible = c.mg > 1; if (c.mg > 1) { bars[0].scale.set(1, .62, 1); bars[1].scale.set(1, .62, 1); bars[0].position.y = MW * .31 + .012; bars[1].position.y = -MW * .31 - .012; } else { bars[0].scale.set(1, 1, 1); bars[0].position.y = 0; } }
setMag();

/* 자기력선: 두 극에서 나오는 선을 계산해 세로 단면에 몇 줄만 그려요. 자석에 붙어 함께 움직이고, 코일을 통과하는 줄만 밝아져요. */
const PL = ML / 2 - .12, lines = [];
{
  const step = .07, B = (x, r) => { const a = x - PL, b = x + PL, A = Math.pow(a * a + r * r, 1.5), D = Math.pow(b * b + r * r, 1.5), bx = a / A - b / D, br = r / A - r / D, m = Math.hypot(bx, br) || 1; return [bx / m, br / m]; };
  for (const th of [.8, 1.45]) {
    let p = [PL + .16 * Math.cos(th), .16 * Math.sin(th)]; const pts = [p.slice()];
    for (let i = 0; i < 1600; i++) { const f = B(p[0], p[1]), h = B(p[0] + f[0] * step / 2, p[1] + f[1] * step / 2); p = [p[0] + h[0] * step, p[1] + h[1] * step]; pts.push(p.slice()); if (Math.hypot(p[0] + PL, p[1]) < .16 || p[0] < -9) break; }
    const vis = pts.filter(a => !(Math.abs(a[0]) < ML / 2 && a[1] < MW / 2)), L = { prof: pts, m: new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .2, depthWrite: false }) }, geos = [];
    [1, -1].forEach(k => { const cv = curve(vis.filter((_, i, A) => i % 5 === 0 || i === A.length - 1).map(a => V(a[0], a[1] * k, 0))); geos.push(tube(cv, .02, 110, 6)); [.5].forEach(u => { const h = new T.ConeGeometry(.075, .24, 12); h.applyMatrix4(new T.Matrix4().compose(cv.getPointAt(u), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), cv.getTangentAt(u)), V(1, 1, 1))); geos.push(h); }); });
    L.g = new T.Mesh(merge(geos), L.m); L.g.renderOrder = 3; mag.add(L.g); lines.push(L);
  }
}
// 중학교 화면: N극에서 나가는 자기력선만 몇 줄
const nOut = new T.Group(); mag.add(nOut);
{ const m = new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .95, depthWrite: false, depthTest: false }), gs = []; for (const [e, dy] of [[2.5, 0], [2.2, .75], [1.55, 1.35]]) (dy ? [1, -1] : [1]).forEach(k => { const x0 = ML / 2 + .03, y0 = dy * .2, cv = curve([[x0, y0 * k, 0], [x0 + e * .4, k * (y0 + dy * .22), 0], [x0 + e, k * (y0 + dy), 0]]); gs.push(tube(cv, .03, 40, 8)); const h = new T.ConeGeometry(.12, .36, 16); h.applyMatrix4(new T.Matrix4().compose(cv.getPointAt(1), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), cv.getTangentAt(1)), V(1, 1, 1))); gs.push(h); }); const o = new T.Mesh(merge(gs), m); o.renderOrder = 7; nOut.add(o); }
const showL = () => { const on = $('fl').checked; lines.forEach(l => l.g.visible = on && !mid()); nOut.visible = on && mid(); };
const linesThrough = (x0, dt, act) => { const xr = x0 * c.pol; for (const L of lines) { let n = Math.abs(xr) < PL ? 1 : 0; const q = L.prof; for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i]; if ((a[0] - xr) * (b[0] - xr) <= 0 && a[0] !== b[0] && (a[1] + b[1]) / 2 < CR) n += b[0] > a[0] ? 1 : -1; } L.m.opacity = damp(L.m.opacity, n > 0 ? .85 : act ? .3 : .16, 8, dt); } };
// 코일 한 바퀴를 지나는 자기 선속(점 자하 모형). 자석 속 자기장까지 더해 이어지게 해요.
const loopF = d => { const f = (x, q) => q / 2 * Math.sign(x || 1e-9) * (1 - Math.abs(x) / Math.hypot(x, CR)); return f(d - PL, 1) + f(d + PL, -1) + (Math.abs(d) < PL ? 1 : 0); };
const flux = (x) => { let s = 0; for (let k = 0; k < 9; k++) s += loopF((k / 8 - .5) * CL - x); return s / 9; };
const FMAX = flux(0);

/* 코일과 검류계 */
let coilG = null, flowC = null, leadEnd = [];
const GP = V(0, .26, 2.95);
const galv = new T.Group(); galv.position.copy(GP); galv.rotation.y = 0; S1.scene.add(galv);
let needle;
{
  galv.add(mesh(rbox(2.5, .3, 1.5, .1), mat.dark(), [0, -.1, .15]));
  const face = new T.Group(); face.position.set(0, .78, .05); face.rotation.x = -.42; galv.add(face);
  face.add(mesh(rbox(2.3, 1.46, .5, .12), mat.paint('#0b6e57', .35), [0, 0, -.12]));
  const dial = tex(768, 440, (x, w, h) => { x.fillStyle = '#fdfdf8'; x.fillRect(0, 0, w, h); const cx = w / 2, cy = h * 1.02, r = 330; x.strokeStyle = x.fillStyle = '#16313a'; x.lineWidth = 7; x.beginPath(); x.arc(cx, cy, r, Math.PI * 1.22, Math.PI * 1.78); x.stroke(); x.textAlign = 'center'; for (let i = -10; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * .28 * Math.PI, big = i % 5 === 0; x.lineWidth = big ? 9 : 5; x.beginPath(); x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.lineTo(cx + Math.cos(a) * (r + (big ? 34 : 20)), cy + Math.sin(a) * (r + (big ? 34 : 20))); x.stroke(); if (big) { x.font = '700 44px Arial'; x.fillText(Math.abs(i * 3), cx + Math.cos(a) * (r - 44), cy + Math.sin(a) * (r - 44) + 12); } } x.font = '800 70px Arial'; x.fillText('G', cx, h * .68); });
  const dm = mesh(new T.PlaneGeometry(1.98, 1.134), new T.MeshStandardMaterial({ map: dial, color: '#c9cfcc', roughness: .8 }), [0, .06, .137], false); face.add(dm);
  needle = new T.Group(); needle.position.set(0, -.53, .16); const nb = mesh(new T.BoxGeometry(.024, .92, .012), mat.flat('#d0261a'), [0, .46, 0], false); needle.add(nb); face.add(needle); face.add(mesh(cyl(.09, .06, 24), mat.dark(), [0, -.53, .17]).rotateX(Math.PI / 2));
  const gl = new T.Mesh(new T.PlaneGeometry(2.02, 1.18), mat.glass('#ffffff', .1)); gl.position.set(0, .05, .2); face.add(gl);
  [-1, 1].forEach(s => { galv.add(mesh(cyl(.13, .12, 24), mat.rubber(s < 0 ? '#26343a' : '#c5352a'), [s * 1.02, .1, .68])); galv.add(mesh(cyl(.07, .2, 20), mat.brass(), [s * 1.02, .2, .68])); });
}
let cur1; const AY = '#ffffff', arrC = [-.8, 0, .8].map(x => { const a = bigArrow([0, 1, 2, 3, 4, 5, 6].map(i => { const a = -1.0 + i / 6 * 1.6; return V(x, Y - Math.sin(a) * 1.46, Math.cos(a) * 1.46); }), .075, .24, AY, .045); S1.scene.add(a); return a; }); // + 는 앞에서 볼 때 아래로
const arrL = [[[-2.15, .82, 2.0], [-2.3, .84, 2.6], [-2.0, .9, 3.3]], [[2.0, .9, 3.3], [2.3, .84, 2.6], [2.15, .82, 2.0]]].map(p => { const a = bigArrow(p, .07, .22, AY, .045); S1.scene.add(a); return a; });
/* 코일이 만든 자기장: 보라색. 자석의 자기장(노란색)과 나란히 놓고 방향을 비교해요 */
const VIO = '#c79bff', bInd = new T.Group(), bMat = new T.MeshBasicMaterial({ color: VIO, transparent: true, opacity: 0, depthWrite: false }); S1.scene.add(bInd); bInd.position.set(0, Y, 0);
{ const A = CL / 2, gs = []; for (const [h, e] of [[1.72, .5], [2.35, 1.15]]) [1, -1].forEach(k => { const cv = curve([[A - .3, .28 * k * h, 0], [A + .25, .36 * k * h, 0], [A + e, .7 * k * h, 0], [A * .7, h * k, 0], [0, h * 1.04 * k, 0], [-A * .7, h * k, 0], [-A - e, .7 * k * h, 0], [-A - .25, .36 * k * h, 0], [-A + .3, .28 * k * h, 0]]); gs.push(tube(cv, .026, 120, 7)); [.36, .64].forEach(u => { const c0 = new T.ConeGeometry(.11, .32, 14); c0.applyMatrix4(new T.Matrix4().compose(cv.getPointAt(u), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), cv.getTangentAt(u)), V(1, 1, 1))); gs.push(c0); }); }); const m = new T.Mesh(merge(gs), bMat); m.renderOrder = 4; bInd.add(m); }
const cmp = $('cmp'); // 두 자기장의 방향을 화살표로 나란히
/* 힘: 밀어내면 서로 벌어지는 통짜 화살표, 끌어당기면 서로 다가가는 겹꺾쇠 */
const REP = '#ff4fb8', ATT = '#b6ff4a', fRep = [0, 1].map(() => { const a = arrow3(REP, .15); S1.scene.add(a); return a; }), fAtt = [0, 1].map(() => { const g0 = new T.Group(), m = mat.flat(ATT); for (let k = 0; k < 4; k++) { const sh = new T.Shape(); [[0, .36], [.2, .36], [.46, 0], [.2, -.36], [0, -.36], [.26, 0]].forEach((p, i) => i ? sh.lineTo(...p) : sh.moveTo(...p)); const c0 = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: false }), m); c0.position.z = -.05; g0.add(c0); } S1.scene.add(g0); return g0; });
function buildCoil() {
  if (coilG) { S1.scene.remove(coilG); coilG.traverse(o => o.geometry?.dispose()); }
  coilG = new T.Group(); S1.scene.add(coilG);
  const n = c.turns, R = CR + .07, wr = Math.min(.068, CL / n / 2 * .93), pts = [], per = 24;
  for (let i = 0; i <= n * per; i++) { const a = i / per * Math.PI * 2 * c.wind + Math.PI / 2, x = -CL / 2 + CL * i / (n * per); pts.push(V(x, Y + Math.cos(a) * R, Math.sin(a) * R)); } // 시작·끝은 앞쪽(z+)
  const s0 = pts[0], s1 = pts[pts.length - 1], m0 = wireMat(mat.copper(), n * 2);
  const hel = mesh(tube(curve(pts), wr, n * 48, 10), m0); coilG.add(hel);
  const tl = V(-1.02, .46, GP.z + .68), tr = V(1.02, .46, GP.z + .68);
  const la = [tl, V(-1.5, .75, GP.z + .7), V(-2.05, .5, GP.z - .2), V(-1.9, .52, 1.7), V(-1.45, 1.3, 1.35), V(-1.28, Y - .3, R + .1), s0], lb = [s1, V(1.28, Y - .3, R + .1), V(1.45, 1.3, 1.35), V(1.9, .52, 1.7), V(2.05, .5, GP.z - .2), V(1.5, .75, GP.z + .7), tr];
  const ms = [[la, '#1d2a30'], [lb, '#8e2119']].map(([p, col]) => { const m = wireMat(mat.rubber(col), 2, 0, .8); coilG.add(mesh(tube(curve(p), .06, 90, 10), m)); return m; });
  if (!cur1) cur1 = current(m0, ...ms); else cur1.mats = [m0, ...ms];
}
buildCoil();
const lN = S1.label('N', 'n big'), lS = S1.label('S', 's big'), lP = S1.label('', 'phi'), lF = S1.label('', ''), lI = S1.label('전류', 'cur');
/* 오른손: 네 손가락을 전류 방향으로 감으면 엄지가 코일의 N극. 엄지 +x 이면 손가락은 위에서 앞으로 내려와요(+x 축 오른손 회전) */
const RH = new T.Group(), hand = new T.Group(); S1.scene.add(RH); RH.add(hand); let handA, hz = 0;
{ // 코일(반지름 .5)을 감아쥔 손. 살결 모양은 img/hand.bin 에 미리 만들어 둔 입체
  const P = (x, a, r) => V(x, Math.cos(a) * r, Math.sin(a) * r); hand.add(mesh(cyl(.42, 2.9, 48), mat.white(), [-.45, 0, 0]).rotateZ(Math.PI / 2)); for (let i = 0; i < 18; i++) hand.add(mesh(new T.TorusGeometry(.44, .062, 12, 48), mat.copper(), [-1.82 + i * .16, 0, 0]).rotateY(Math.PI / 2));
  fetch('img/hand.bin').then(r => r.arrayBuffer()).then(b => { const [n, m] = new Uint32Array(b, 0, 2); let o = 8; const g = new T.BufferGeometry(), p = new Int16Array(b, o, n * 3); o += n * 6; const ix = new Uint16Array(b, o, m); o += m * 2; g.setAttribute('position', new T.BufferAttribute(Float32Array.from(p, v => v / 8000), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(b, o, n * 3), 3, true)); o += n * 3; g.setAttribute('color', new T.BufferAttribute(new Uint8Array(b, o, n * 3), 3, true)); g.setIndex(new T.BufferAttribute(ix, 1)); hand.add(mesh(g, new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .52, sheen: .5, sheenColor: new T.Color('#ffc9b0'), envMapIntensity: .7 }))); });
  hand.add(mesh(cyl(.52, .5, 40, .47), mat.paint('#0f8f70', .6), [-.02, -2.2, -1.06]).rotateX(.04)); handA = new T.Group(); [-1.25].forEach(x => { const a = bigArrow([-.9, -.3, .3, .9, 1.5, 2.1].map(q => P(x, q, .78)), .085, .23, CURC, .04); handA.add(a); }); handA.set = (i, dt) => handA.children.forEach(a => a.set(i, dt)); hand.add(handA); }
const lT = S1.label('N', 'n'), lG = S1.label('', '');
const showH = () => { RH.visible = mid(); const up = mid() && bench.view.clientWidth < 520; S1.view.target.y = up ? 3.05 : bench.view.clientWidth < 520 ? 1.75 : 2; if (bench.stage === S1) bench.home(); };
// 코일 양 끝에 생긴 극을 빛으로 물들여요
const glowTex = tex(256, 256, x => { const g = x.createRadialGradient(128, 128, 20, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.6, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
const poles = [-1, 1].map(k => { const m = new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }), o = new T.Mesh(new T.PlaneGeometry(3.4, 3.4), m); o.rotation.y = Math.PI / 2; o.position.set(k * 1.46, Y, 0); o.renderOrder = 4; S1.scene.add(o); return o; });

// 끌기
const grab = new T.Mesh(new T.BoxGeometry(ML + .6, 1.7, 1.5), new T.MeshBasicMaterial({ visible: false })); mag.add(grab); grab.visible = true; grab.material.visible = true; grab.material.transparent = true; grab.material.opacity = 0; grab.material.depthWrite = false;
let gx = 0; const railX = r => { const n = bench.cam.position.clone().sub(mag.position); n.x = 0; n.normalize(); const p = onPlane(r, n, V(0, Y, 0)); return p ? p.x : null; };
S1.drag(grab, { start(r) { thaw(); const x = railX(r); gx = x === null ? 0 : c.x - x; stopAuto(); demo = null; hint(''); snd.noise(.05, .1, 700); }, move(r) { const x = railX(r); if (x !== null) c.tx = clamp(x + gx, -RANGE, RANGE); } });
function stopAuto() { if (!c.auto) return; c.auto = false; $('auto').setAttribute('aria-pressed', false); $('auto').textContent = '자동으로 왕복'; $('spdBox').hidden = true; }
$('auto').onclick = () => { thaw(); if (c.auto) { stopAuto(); c.tx = c.x; return; } c.auto = true; c.ph = Math.acos(clamp(-c.x / 3.9, -1, 1)); $('auto').textContent = '왕복 멈추기'; $('auto').setAttribute('aria-pressed', true); $('spdBox').hidden = false; hint(''); };
$('spd').oninput = () => $('spdv').textContent = ['', '아주 느리게', '아주 느리게', '느리게', '보통', '보통', '보통', '빠르게', '빠르게', '아주 빠르게', '아주 빠르게'][+$('spd').value]; $('spd').oninput();
$('flip').onclick = () => { thaw(); demo = null; hint(''); c.rotT += Math.PI; c.flipping = true; };
seg('turns', v => { c.turns = +v; buildCoil(); }); seg('wind', v => { c.wind = +v; buildCoil(); }); seg('mg', v => { c.mg = +v; setMag(); });
$('fl').onchange = showL; $('fxv').onchange = () => $('app').classList.toggle('fxon', $('fxv').checked); // 책에 없는 공식은 누를 때만 보여요
const tdC = todo($('todoC')), saw = {};
const dirW = s => s > 0 ? '오른쪽' : '왼쪽';
function sayC(rate, i) {
  const ax = Math.abs(c.x), side = c.x < 0 ? -1 : 1, near = (side < 0 ? c.pol > 0 : c.pol < 0) ? 'N' : 'S', cls = near.toLowerCase();
  if (Math.abs(i) < .05) {
    c.still += 1; if (c.still < 24) return; const inside = ax < 1.3;
    if (inside && c.last) { html($('say'), '자석이 코일 속에 멈춰 있어요. 바늘은 0이에요.'); html($('why'), `<li>코일을 통과하는 <b class="f">자기력선은 많지만 수가 변하지 않아요.</b></li><li>변하지 않으면 유도 전류는 <b class="c">흐르지 않아요.</b></li>`); }
    else if (!c.last) { html($('say'), '자석을 잡고 코일 속으로 밀어 넣어 보세요.'); html($('why'), '<li>바늘이 언제 움직이고 언제 0으로 돌아오는지 보세요.</li>'); }
    return; // 멈춘 뒤에는 방금 일어난 일을 그대로 남겨 읽을 수 있게
  }
  c.still = 0; if (Math.abs(i) < .1) return; const M = mid();
  const up = rate > 0, key = near + up + side + Math.sign(i) + mid(); if (key === c.key) return; c.key = key; c.last = 1;
  const nd = i * c.wind; // + 면 전류가 오른쪽 단자로 나와 검류계로
  if (up) { const sm = near === 'N' ? 'N' : 'S'; html($('say'), `자석의 <span class="${cls}">${near}극</span>이 코일에 다가가요.`);
    html($('why'), `<li>코일을 통과하는 <b class="f">자기장이 세져요.</b></li><li>${side < 0 ? '왼쪽' : '오른쪽'} 끝이 <b class="${cls}">${sm}극</b>이 돼요. 그래서 자석을 <b>밀어내요.</b></li><li>${M ? '오른손 엄지를 N극 쪽에 두면 네 손가락이 가리키는 쪽으로 ' : '이렇게 되도록 '}<b class="c">유도 전류</b>가 흘러 바늘이 <b>${dirW(nd)}</b>으로 움직여요.</li>`); }
  else { const op = near === 'N' ? 'S' : 'N'; html($('say'), `자석의 <span class="${cls}">${near}극</span>이 코일에서 멀어져요.`);
    html($('why'), `<li>코일을 통과하는 <b class="f">자기장이 약해져요.</b></li><li>${side < 0 ? '왼쪽' : '오른쪽'} 끝이 <b class="${op.toLowerCase()}">${op}극</b>이 돼요. 그래서 자석을 <b>끌어당겨요.</b></li><li>${M ? '오른손 엄지를 N극 쪽에 두면 네 손가락이 가리키는 쪽으로 ' : '이렇게 되도록 '}<b class="c">유도 전류</b>가 흘러 바늘이 <b>${dirW(nd)}</b>으로 움직여요.</li>`); }
}
const f1 = { k: 0, rep: true, p: 0, s: 1, ph: 0 }, bi = { v: 0, d: 1 };
let demo = null; // 첫 장면에서 자석이 한 번 저절로 들어가요
S1.touch = () => { if (demo) { demo = null; c.tx = c.x; hint(ST.coil[1]); } };
// 그래프를 누르면 그 순간의 자석 자리·극·전류로 가서 멈춰요
const thaw = () => { if (!c.fz) return; c.tx = c.x; c.rotT = c.rot; c.fz = null; sc.cur = scM.cur = null; hb1(false); }, hb1 = holdBar(thaw);
onDrag($('scope'), e => { if (bench.stage === S1) { const m = (mid() ? scM : sc).at(e); if (!m) return; stopAuto(); demo = null; hint(''); c.flipping = false; c.fz = m; c.key = null; hb1(true); } else { const r = $('scope').getBoundingClientRect(), L = r.width < 520 ? 118 : 150, k = Math.round(clamp((e.clientX - r.left - L) / (r.width - L - 24), 0, 1) * 8) % 8; if (g.mode !== 'step') setMode('step'); g.used = 1; g.dir = 1; g.w = W1; g.p = g.stepT = g.tg = k * Q8; g.nk = k; } });
S1.tick = (dt, now) => {
  if (c.fz) { c.tx = c.x = c.fz.x; c.rot = c.rotT = c.fz.rot; }
  if (demo) { demo.t += dt; const u = demo.t; c.tx = u < 1.1 ? -3.9 : u < 2.1 ? -3.9 + 3.9 * (1 - Math.cos((u - 1.1) * Math.PI)) / 2 : u < 2.9 ? 0 : u < 3.9 ? -3.9 * (1 - Math.cos((u - 2.9) * Math.PI)) / 2 : -3.9; if (u > 4.6) { demo = null; hint(ST.coil[1]); } }
  if (c.auto) { const w = .35 + +$('spd').value * .32; c.ph += dt * w; c.tx = -3.9 * Math.cos(c.ph); }
  const px = c.x, pr = c.rot; c.x = c.auto ? c.tx : damp(c.x, c.tx, 16, dt); c.rot = damp(c.rot, c.rotT, 7, dt); if (Math.abs(c.rot - c.rotT) < .01) { c.rot = c.rotT; c.flipping = false; }
  c.pol = Math.cos(c.rot) >= 0 ? 1 : -1;
  // 자석을 코일 속에서 뒤집을 수는 없으니 밖으로 살짝 빼 줘요
  if (c.flipping && Math.abs(c.x) < 3.3 && !c.auto) c.tx = (c.x < 0 ? -1 : 1) * 3.6;
  const F = p => flux(p) * c.mg, vF = c.flipping ? 0 : (F(c.x) - F(px)) * c.pol / Math.max(dt, .001); c.vF = damp(c.vF || 0, vF, 26, dt);
  // 움직이기 시작하면 거리와 상관없이 바로 극과 힘을 보여 줘요. mo: 1 다가감, -1 멀어짐, 0 멈춤
  { const dx = Math.abs(c.x) - Math.abs(px), side = Math.abs(c.x) > .12; if (c.flipping || !side) { c.mo = 0; c.acc = 0; } else if (Math.abs(dx) > dt * .12) { const s = dx < 0 ? 1 : -1; if (s !== c.as) { c.as = s; c.acc = 0; } c.acc += Math.abs(dx); if (c.acc > .025) { c.mo = s; c.idle = 0; } } else c.acc = 0; c.idle = (c.idle || 0) + dt; if (c.idle > .45) c.mo = 0; }
  { const raw = Math.min(2, Math.abs(c.vF) * c.turns / 16 / 2.6); c.i = c.mo ? -c.mo * c.pol * Math.max(.16, raw) : 0; }
  if (c.fz) { c.mo = c.fz.mo; c.i = c.fz.i; c.vF = c.fz.vF; c.still = 0; }
  mag.position.x = c.x; mag.rotation.y = -c.rot; mag.position.y = Y + Math.sin(Math.min(1, Math.abs(c.rot - c.rotT) / Math.PI) * Math.PI) * 1.1; carr.position.x = c.x;
  const tgt = clamp(c.i * c.wind, -1.08, 1.08); c.ndv += ((tgt - c.nd) * 190 - c.ndv * 19) * dt; c.nd += c.ndv * dt; needle.rotation.z = -c.nd * .28 * Math.PI;
  const a = Math.abs(c.i), wi = c.i * c.wind; cur1.set(clamp(wi, -1.3, 1.3), dt); arrC.forEach(o => o.set(a > .07 ? c.i : 0, dt)); arrL.forEach(o => o.set(a > .07 ? wi : 0, dt)); snd.hum(a > .07 ? a * .7 : 0);
  lI.on = a > .12; lI.pos.set(.42, Y + .45, 1.6);
  const fr = clamp(F(c.x) / FMAX / 2, 0, 1); linesThrough(-c.x, dt, a > .05 || bench.dragging());
  html($('c_f'), F(c.x) < .03 * FMAX ? '거의 없음' : fr < .2 ? '조금' : fr < .42 ? '많음' : c.mg > 1 && fr > .6 ? '아주 많음' : '가장 많음'); $('c_fb').style.transform = `scaleX(${fr.toFixed(3)})`;
  html($('c_i'), a < .07 ? '0' : `${dirW(wi)} ${a < .35 ? '약하게' : a < .8 ? '보통' : '세게'}`); $('c_ib').style.transform = `scaleX(${clamp(a / 1.3, 0, 1).toFixed(3)})`;
  // 자석 하나의 자기 선속을 0.5 mWb로 놓은 모형
  fxSet(c.turns, c.i === 0 ? 0 : c.vF / FMAX * .5, dt, 130, 24, F(c.x) / FMAX * .5, 10, F(c.x) / FMAX / c.mg, .55, c.mo > 0 ? '다가오면 밀어냄' : c.mo ? '멀어지면 당김' : ''); chgT('B');
  const nw = bench.view.clientWidth < 520, pole = !!c.mo; lN.on = lS.on = pole; if (pole) { const nr = Math.sign(c.x) || 1, xN = c.i > 0 ? 1 : -1; lN.pos.set(xN * 1.45, Y + 1.8, 0); lS.pos.set(-xN * 1.45, Y + 1.8, 0); lN.e.className = 'lb n big' + (xN === nr ? ' huge' : ''); lS.e.className = 'lb s big' + (xN === nr ? '' : ' huge'); }
  lP.on = pole && !mid() && !nw; lP.set(c.mo > 0 ? '통과하는 자기장 ▲ 세져요' : '통과하는 자기장 ▼ 약해져요'); lP.pos.set(0, Y + (nw ? 2.75 : 2.5), 0);
  if (RH.visible) { const s = pole ? Math.sign(c.i) : c.hs || 1; c.hs = s; hz = damp(hz, s > 0 ? 0 : Math.PI, 11, dt); hand.rotation.z = hz; handA.set(pole ? 1 : 0, dt); } const hl = RH.visible; lT.on = hl && pole; { const k = nw ? .98 : .8; RH.scale.setScalar(k); RH.position.set(nw ? 1.95 - 1.05 * (1 - hz / Math.PI) : 2.75 + .7 * hz / Math.PI, nw ? 5.25 : 4.25, 0); } lT.pos.set(RH.position.x + c.hs * 2.45 * RH.scale.x, RH.position.y + .1 * c.hs + .42, RH.position.z); lG.on = hl && (!nw || c.hs > 0); lG.set(bench.view.clientWidth < 520 ? '오른손' : pole ? '엄지는 N극, 네 손가락은 전류' : '오른손으로 코일 감아쥐기'); lG.pos.set(RH.position.x + (nw ? 1.5 : 0), RH.position.y + (nw ? -1.05 : c.hs > 0 ? 1.35 : -1.4) * RH.scale.x, RH.position.z + .4);
  poles.forEach((o, k) => { const isN = (k ? 1 : -1) * c.i > 0; if (pole) o.material.color.set(isN ? '#ff4a38' : '#3f86ff'); o.material.opacity = damp(o.material.opacity, pole ? .75 : 0, 24, dt); });
  // 힘은 멈춘 뒤에도 잠깐 남겨서 읽을 수 있게 해요
  const sd = Math.sign(c.x) || 1; if (c.mo) { f1.k = 1; f1.rep = c.mo > 0; f1.p = damp(f1.p, Math.min(1, a), 10, dt); f1.s = sd; } else f1.k = Math.max(0, f1.k - dt / .6);
  { const on = f1.k > .02, L = 1.5 + f1.p * 1.1, fy = Y + 1.06; f1.ph = (f1.ph + dt * 1.6) % 1; const mx = clamp(Math.abs(c.x), 2.5, 4.4) * f1.s; fRep.forEach((o, k) => { if (!on || !f1.rep || k) { o.visible = false; return; } k ? o.set(V(f1.s * 1.15, fy, .75), V(-f1.s, 0, 0), L * .8) : o.set(V(mx - f1.s * .55, fy, .3), V(f1.s, 0, 0), L); });
    fAtt.forEach((o, k) => { o.visible = on && !f1.rep && !k; if (!o.visible) return; o.position.set(k ? f1.s * -.5 : mx + f1.s * .9, fy, k ? .75 : .3); o.rotation.y = (k ? f1.s : -f1.s) > 0 ? 0 : Math.PI; const n = 2 + Math.round(f1.p * 2); o.children.forEach((c0, i) => { c0.visible = i < n; c0.position.x = i * .42 + f1.ph * .18; }); });
    lF.on = on; lF.set(f1.rep ? '밀어내는 힘(척력)' : '끌어당기는 힘(인력)'); lF.e.className = 'lb ' + (f1.rep ? 'rep' : 'att'); { const q = clamp(mx + f1.s * .5, -4, 4); lF.px = nw ? q : Math.sign(mx || 1) * Math.max(3.2, Math.abs(q)); } lF.pos.set(lF.px, nw ? Y - 1.85 : fy + .72, 0); }
  // 두 자기장의 방향 비교
  const bs = $('bi').checked && !mid(), bd = Math.sign(c.i); bi.v = damp(bi.v, bs && a > .1 ? Math.min(1, .45 + a * .6) : 0, a > .1 ? 22 : 4, dt); if (bd && a > .1) bi.d = bd; bInd.rotation.y = bi.d > 0 ? 0 : Math.PI; bMat.opacity = bi.v * .9; bInd.visible = bi.v > .02;
  const see = bs && bi.v > .05; cmp.classList.toggle('off', !see); if (see) { const same = bi.d === c.pol; cmp.style.cssText = `--a:${c.pol};--al:${(.35 + .65 * Math.min(1, F(c.x) / FMAX)).toFixed(2)};--b:${bi.d};--bl:${(.35 + .65 * bi.v).toFixed(2)}`; html($('cmpt'), same ? '같은 방향: 줄어드는 것을 막아요' : '반대 방향: 늘어나는 것을 막아요'); }
  const dF = Math.abs(F(c.x)) - Math.abs(F(px)); sayC(c.mo, c.i);
  if (!c.fz) { sc.meta = scM.meta = { x: c.x, rot: c.rot, mo: c.mo, i: c.i, vF: c.vF }; sc.push(dt, F(c.x) * c.pol / FMAX / 2.05, wi / 1.5); scM.push(dt, wi / 1.5); } (mid() ? scM : sc).draw();
  if (Math.abs(c.x) < .7 && a < .03 && c.last && !demo) { c.st = (c.st || 0) + dt; if (c.st > 1) tdC.ok('stop'); } else c.st = 0;
  if (!demo && Math.abs(c.nd) > .97) tdC.ok('fast');
  if (!demo && a > .15 && dF > 0) { saw[(c.x < 0) === (c.pol > 0) ? 'N' : 'S'] = 1; if (saw.N && saw.S) tdC.ok('rev'); }
};

/* ================= 2. 발전기 ================= */
const S2 = bench.newStage({ target: [.3, 1.95, .75], dir: [.3, .8, 1], size: [8.6, 6.3], az: .95 });
const g = { a: 0, p: 0, dir: 1, still: 9, pole: 0, w: 0, i: 0, mg: 1, N: 20, mode: 'hand', tg: 0, rev: 0, hand: null, bright: 0 }, GY = 2.55, GW = 1.18, GL = 1.55, W1 = Math.PI * 2;
const Q8 = Math.PI / 4, rotor = new T.Group(); rotor.position.set(0, GY, -.6); S2.scene.add(rotor);
let bulbM, bulbL, filM, cur2, arrE, arrR, sideP, onL = [];
{
  const st = S2.scene; st.add(mesh(rbox(9.6, .26, 7, .1), mat.wood(), [.2, .13, .6]));
  // 자석: 안쪽이 오목한 극. 안이 보이도록 위쪽을 낮췄어요
  const pole = (ch, col, s) => { const g0 = new T.Group(), sh = new T.Shape(), x0 = 2.85, top = 1.35; sh.moveTo(-x0, -1.55); sh.lineTo(-x0, top); const at = Math.asin(top / 2.05); sh.lineTo(-2.05 * Math.cos(at), top); sh.absarc(0, 0, 2.05, Math.PI - at, Math.PI + at, false); sh.lineTo(-2.05 * Math.cos(at), -1.55); sh.lineTo(-x0, -1.55); const geo = new T.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 4, curveSegments: 40 }); if (s > 0) geo.rotateY(Math.PI); g0.add(mesh(geo, mat.paint(col, .34), [0, 0, s > 0 ? 1.5 : -1.5]));
    const lt = tex(256, 256, x => { x.clearRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.font = '800 220px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 128, 140); }), lm = new T.MeshBasicMaterial({ map: lt, transparent: true }); g0.add(mesh(new T.PlaneGeometry(.85, .85), lm, [s * 2.42, 0, 1.56], false, false)); g0.position.set(0, GY, -.6); st.add(g0); };
  pole('N', N_, -1); pole('S', S_, 1);
  [-1, 1].forEach(s => st.add(mesh(rbox(1.5, .74, 2.8, .05), mat.dark(), [s * 2.05, .6, -.6])));
  const ax = mesh(cyl(.07, 6.7, 20), mat.steel(), [0, 0, 1.05]); ax.rotation.x = Math.PI / 2; rotor.add(ax);
  // 코일 다섯 가닥. 도선 길이 방향이 전류의 + 방향(법선 +x 기준 오른손: y→z)이 되게 감아요
  const mR = wireMat(mat.copper(), 5); for (let k = 0; k < 5; k++) { const o = (k - 2) * .115, w = GW, l = GL, P = [[o, w, -l + .2], [o, w, l - .2], [o, w - .2, l], [o, -w + .2, l], [o, -w, l - .2], [o, -w, -l + .2], [o, -w + .2, -l], [o, w - .2, -l]].map(p => V(...p)), q = []; for (let i = 0; i < 8; i++) { const a = P[i], b = P[(i + 1) % 8], n = i % 2 ? 3 : 10; for (let j = 0; j < n; j++) q.push(a.clone().lerp(b, j / n)); } rotor.add(mesh(tube(curve(q, .5, true), .06, 200, 10, true), mR)); }
  // 코일의 두 면: 한쪽은 네모판, 반대쪽은 동그란 판. 모양은 늘 그대로이고 색과 글자만 극에 따라 바뀌어요
  sideP = [1, -1].map((s, k) => { const grp = new T.Group(), pl = new T.MeshPhysicalMaterial({ color: '#b9c7ca', roughness: .5, side: T.DoubleSide, emissive: '#000' }), ed = mat.flat('#ffffff'), z0 = -.15;
    if (k) { const d = mesh(cyl(1.0, .06, 64), pl, [s * .1, 0, z0]); d.rotation.z = Math.PI / 2; const r = new T.Mesh(new T.TorusGeometry(1.0, .055, 12, 72), ed); r.rotation.y = Math.PI / 2; r.position.set(s * .15, 0, z0); grp.add(d, r); } else { grp.add(mesh(rbox(.06, 1.92, 2.2, .02), pl, [s * .1, 0, z0])); [[0, .96, .11, 2.31], [0, -.96, .11, 2.31], [1.1, 0, 1.92, .11], [-1.1, 0, 1.92, .11]].forEach(([z, y, h0, w0]) => grp.add(new T.Mesh(new T.BoxGeometry(.08, h0, w0), ed).translateX(s * .15).translateY(y).translateZ(z0 + z))); }
    const ts = ['N', 'S'].map(ch => tex(256, 256, x => { x.clearRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 230px Arial'; x.fillText(ch, 128, 138); })), big = new T.MeshBasicMaterial({ map: ts[0], transparent: true, opacity: 0, depthWrite: false }), a = new T.Mesh(new T.PlaneGeometry(1.45, 1.45), big), q0 = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0, s < 0 ? 1 : -1, 0), V(0, 0, -1), V(s, 0, 0))); a.quaternion.copy(q0); a.position.set(s * .36, 0, z0); a.renderOrder = 2; grp.add(a); rotor.add(grp); return { pl, big, ts, s, v: 0, N: s > 0 }; });
  [1.98, 2.36].forEach(z => { rotor.add(mesh(new T.TorusGeometry(.27, .075, 16, 48), mat.brass(), [0, 0, z])); const h = mesh(cyl(.24, .16, 28), mat.dark(), [0, 0, z]); h.rotation.x = Math.PI / 2; rotor.add(h); });
  const cop = mat.copper(); rotor.add(mesh(tube(curve([[.0, .2, GL], [.12, .22, GL + .2], [.14, .24, 1.98]]), .04, 20, 8), cop), mesh(tube(curve([[0, -.2, GL], [-.12, -.18, GL + .3], [-.14, -.24, 2.36]]), .04, 20, 8), cop));
  const wheel = new T.Group(); wheel.position.z = 4.0; rotor.add(wheel); wheel.add(mesh(new T.TorusGeometry(.72, .08, 18, 72), mat.steel())); for (let k = 0; k < 3; k++) { const s = mesh(cyl(.045, 1.36, 14), mat.steel()); s.rotation.z = k * Math.PI / 3; wheel.add(s); } wheel.add(mesh(cyl(.19, .26, 28), mat.brass()).rotateX(Math.PI / 2));
  const kn = mesh(new T.CapsuleGeometry(.24, .62, 8, 24), mat.paint('#12c094', .25), [0, .72, .52]); kn.rotation.x = Math.PI / 2; wheel.add(kn);
  const hit = new T.Mesh(new T.CapsuleGeometry(.72, .5, 6, 16), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.rotation.x = Math.PI / 2; hit.position.set(0, .72, .52); wheel.add(hit); g.hit = hit;
  // 처음 안내: 손잡이에서 시작하는 굽은 화살표와 반짝이는 고리
  g.gd = new T.Group(); g.gd.position.z = .5; wheel.add(g.gd); [1].forEach(() => { const a = bigArrow(Array.from({ length: 9 }, (_, k) => { const t = Math.PI / 2 + .42 + k / 8 * 1.75; return [Math.cos(t) * 1.02, Math.sin(t) * 1.02, 0]; }), .09, .26, '#ffd23f', .05); a.set(1, 1); g.gd.add(a); g.ar = a; }); g.ring = new T.Mesh(new T.TorusGeometry(.42, .05, 12, 48), new T.MeshBasicMaterial({ color: '#ffd23f', transparent: true })); g.ring.position.set(0, .72, .42); g.gd.add(g.ring);
  [-3.0, 2.2].forEach(zz => { st.add(mesh(rbox(.34, GY - .1, .24, .05), mat.dark(), [0, GY / 2 + .1, zz])); const b = mesh(cyl(.24, .3, 28), mat.steel(), [0, GY, zz]); b.rotation.x = Math.PI / 2; st.add(b); });
  [1.38, 1.76].forEach(z => st.add(mesh(rbox(.09, .5, .12, .02), mat.brass(), [.33, GY - .16, z]), mesh(rbox(.18, 1.9, .16, .04), mat.dark(), [.52, 1.2, z])));
  const BP = V(3.2, .26, 2.45); st.add(mesh(cyl(.72, .22, 48, .66), mat.dark(), [BP.x, .37, BP.z]), mesh(cyl(.27, .52, 32), mat.brass(), [BP.x, .72, BP.z]));
  for (let k = 0; k < 4; k++) { const r = mesh(new T.TorusGeometry(.275, .03, 8, 36), mat.brass(), [BP.x, .56 + k * .11, BP.z]); r.rotation.x = Math.PI / 2; st.add(r); }
  const prof = [[.24, 0], [.27, .14], [.42, .42], [.62, .78], [.66, 1.08], [.55, 1.38], [.32, 1.58], [0, 1.64]]; bulbM = mat.glass('#fff7e6', .16); bulbM.emissive = new T.Color('#ffb845'); bulbM.emissiveIntensity = 0; const bl = new T.Mesh(new T.LatheGeometry(new T.CatmullRomCurve3(prof.map(p => V(p[0], p[1], 0))).getPoints(48).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 56), bulbM); bl.position.set(BP.x, .96, BP.z); bl.renderOrder = 6; st.add(bl);
  filM = new T.MeshBasicMaterial({ color: '#5a4636' }); const fil = []; for (let k = 0; k <= 60; k++) fil.push(V(BP.x - .2 + .4 * k / 60, 1.95 + Math.sin(k * .9) * .05, BP.z + Math.cos(k * .9) * .05)); st.add(new T.Mesh(tube(curve(fil), .02, 180, 6), filM)); [-1, 1].forEach(s => st.add(mesh(cyl(.016, 1, 8), mat.steel(), [BP.x + s * .2, 1.45, BP.z])));
  bulbL = new T.PointLight('#ffb95e', 0, 12, 1.7); bulbL.position.set(BP.x, 2, BP.z); st.add(bulbL);
  const w1 = [[.4, GY - .42, 1.38], [.62, 1.1, 1.38], [.85, .34, 1.45], [1.8, .32, 1.3], [2.5, .34, 1.9], [BP.x - .5, .42, BP.z - .3]], w2 = [[BP.x - .5, .42, BP.z + .3], [2.2, .32, 3.0], [1.4, .32, 2.75], [.85, .34, 1.95], [.62, 1.1, 1.76], [.4, GY - .42, 1.76]];
  const m1 = wireMat(mat.rubber('#8e2119'), 3, 0, .9), m2 = wireMat(mat.rubber('#1d2a30'), 3, 0, .9); st.add(mesh(tube(curve(w1), .06, 90, 10), m1), mesh(tube(curve(w2), .06, 90, 10), m2)); cur2 = current(mR, m1, m2);
  arrE = bigArrow([[2.75, .66, 3.15], [2.0, .66, 3.34], [1.3, .66, 3.12]], .085, .27, '#ffffff', .05); st.add(arrE);
  arrR = [1, -1].map(k => { const a = bigArrow([[0, k * (GW + .3), -.95 * k], [0, k * (GW + .34), 0], [0, k * (GW + .3), .95 * k]], .085, .26, '#ffffff', .05); rotor.add(a); return a; });
  const mk = () => new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .2, depthWrite: false }); [-.92, -.46, 0, .46, .92].forEach(y => { const e = Math.sqrt(2.05 * 2.05 - y * y) - .04, m = mk(), gs = []; [-.75, .75].forEach(z => { const l = cyl(.018, 2 * e, 6); l.rotateZ(Math.PI / 2); l.translate(0, 0, z); gs.push(l); [-.72, .72].forEach(f => { const h = new T.ConeGeometry(.075, .24, 12); h.rotateZ(-Math.PI / 2); h.translate(f * e, 0, z); gs.push(h); }); }); const o = new T.Mesh(merge(gs), m); o.position.set(0, GY + y, -.6); st.add(o); onL.push({ o, y, m }); });
}
const lgH = S2.label('손잡이를 잡고 돌려 보세요', 'go'); const lgI = S2.label('전류', 'cur'); lgI.pos.set(2.55, 1.15, 3.4);
const planeA = r => { const p = onPlane(r, V(0, 0, 1), V(0, GY, 2.9)); return p ? Math.atan2(p.y - GY, p.x) : null; };
const setMode = v => { g.mode = v; $('drive').set(v === 'step' ? 'hand' : v); $('rpmBox').hidden = v !== 'motor'; $('stepBox').hidden = v === 'motor'; hint(''); if (v === 'step') { g.w = W1; g.stepT = Math.round(g.p / Q8) * Q8; } else g.stepT = null; g.tg = g.p; if (v === 'hand') g.w = 0; };
const crank = r => { const p = onPlane(r, V(0, 0, 1), V(0, GY, 3.9)); return p ? [p.x, p.y - GY] : null; };
S2.drag(g.hit, { start(r) { if (g.mode !== 'hand') setMode('hand'); g.hand = { p: crank(r), s: 0 }; g.tg = g.p; g.used = 1; hint(''); }, move(r) { const q = crank(r), o = g.hand; if (!q || !o?.p) return; const dx = q[0] - o.p[0], dy = q[1] - o.p[1], L = Math.hypot(dx, dy); if (L < .02) return; const mx = (q[0] + o.p[0]) / 2, my = (q[1] + o.p[1]) / 2, R0 = Math.hypot(mx, my), cr = (mx * dy - my * dx) / (L * Math.max(R0, .01)); if (Math.abs(cr) > .3 || !o.s) o.s = Math.sign(cr) || 1; o.p = q; g.tg = clamp(g.tg + o.s * L / clamp(R0, .72, 1.5), g.p - 2.6, g.p + 2.6); }, end() { g.hand = null; g.tg = g.p; } });
seg('drive', setMode); seg('gmg', v => g.mg = +v); seg('gn', v => g.N = +v); $('gfl').onchange = () => onL.forEach(l => l.o.visible = $('gfl').checked);
const rv = () => +$('rpm').value * .05, rpmS = () => $('rpmv').textContent = rv() < 1 ? `한 바퀴에 ${(1 / rv()).toFixed(rv() > .2 ? 1 : 0)}초` : `1초에 ${rv().toFixed(1)}바퀴`; $('rpm').oninput = rpmS; rpmS();
const stp = () => { g.used = 1; if (g.mode !== 'step') setMode('step'); }; $('next').onclick = () => { stp(); g.stepT += Q8; g.dir = 1; }; $('prev').onclick = () => { stp(); g.stepT -= Q8; g.dir = -1; };
const tdG = todo($('todoG'));
// 가로축이 코일 각도인 그래프: 자기 선속과 전류가 함께
function angScope(amp) {
  const f = fitCv($('scope')); if (!f) return; const { x, W, H } = f, L = W < 520 ? 118 : 150, w = W - L - 24, B = 20, h = H - B, cy = h / 2 + 2, A = h / 2 - 6, dg = ((g.a / Math.PI / 2) % 1 + 1) % 1;
  x.strokeStyle = 'rgba(160,205,215,.22)'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, cy); x.lineTo(L + w, cy); x.stroke(); x.font = FONT(12); x.textAlign = 'center'; x.textBaseline = 'middle'; [90, 180, 270, 360, 90].forEach((d, k) => { const X = L + w * k / 4; x.beginPath(); x.moveTo(X, 4); x.lineTo(X, h); x.stroke(); x.fillStyle = '#a9c4c9'; x.fillText(d + '°', X, H - 9); });
  [[GOLD, a => Math.cos(a) * .92, '통과하는 자기장'], [CURC, a => Math.sin(a) * amp, '유도 전류']].forEach(([col, fn, nm], k) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = 2.4; x.beginPath(); for (let i = 0; i <= 90; i++) { const X = L + w * i / 90, Y = cy - fn(i / 90 * Math.PI * 2) * A; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); x.beginPath(); x.arc(L + w * dg, cy - fn(dg * Math.PI * 2) * A, 5.5, 0, 7); x.fill(); x.textAlign = 'left'; x.font = FONT(W < 520 ? 12.5 : 14); x.fillText(nm, 16, cy + (k ? 13 : -13)); });
  x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(L + w * dg, 2); x.lineTo(L + w * dg, h); x.stroke();
}
const cw = t => `<b class="${t.toLowerCase()}">${t}극</b>`;
S2.tick = dt => {
  // p: 손이나 모터가 돌린 각도, a: 45도마다 탁 걸리게 다듬은 실제 코일 각도
  if (g.mode === 'motor') { g.w = damp(g.w, rv() * W1, 3, dt); g.p += g.w * dt; }
  else if (g.mode === 'step') { const d = g.stepT - g.p; g.p += Math.sign(d) * Math.min(Math.abs(d), dt * 2.2); g.w = W1 * g.dir; }
  else { const e = g.tg - g.p, st = clamp(e * (1 - Math.exp(-14 * dt)), -7 * dt, 7 * dt); g.p += st; g.w = damp(g.w, st / Math.max(dt, .001), g.hand ? 8 : 12, dt); if (Math.abs(g.w) < .02) g.w = 0; } // 손으로 돌린 만큼만 돌고, 놓으면 그 자리에 멈춰요
  const k = Math.floor(g.p / W1); if (k) { g.p -= k * W1; g.tg -= k * W1; g.a -= k * W1; g.nk -= k * 8; if (g.stepT !== null && g.stepT !== undefined) g.stepT -= k * W1; }
  { const u = g.p / Q8, n = Math.floor(u), f = clamp((u - n - .5) / .36 + .5, 0, 1), det = (n + f * f * (3 - 2 * f)) * Q8, mix = clamp((1.05 * W1 - Math.abs(g.w)) / (.35 * W1), 0, 1); g.a = g.p + (det - g.p) * (g.mode === 'step' ? 1 : mix); const kk = Math.round(g.a / Q8), at = Math.abs(g.a - kk * Q8) < .03; if (at && g.nk !== kk) { if (g.nk !== undefined && mix > .3) { snd.noise(.035, .3, 1500, 2.5); snd.tone(kk % 4 ? 240 : 170, .07, .22, 'triangle'); g.kick = 1; } g.nk = kk; } }
  if (Math.abs(g.w) > .12) { const s0 = Math.sign(g.w); if (s0 !== g.dir) { g.rev += Math.abs(g.w) * dt; if (g.rev > .16 || g.still > .5) { g.dir = s0; g.rev = 0; } } else g.rev = 0; g.still = 0; } else g.still += dt;
  const ph = Math.cos(g.a), sn = Math.sin(g.a), amp = Math.abs(g.w) * g.dir * g.mg * (g.N / 20) / 7.4; g.i = Math.abs(sn) < .16 ? 0 : sn * amp; if (Math.abs(g.i) < .012) g.i = 0; rotor.rotation.z = g.a;
  g.pole = Math.abs(sn) < .16 || g.still > .6 ? 0 : Math.sign(sn) * g.dir; // 극은 바뀌는 자리(90°, 270°)에서만 꺼지고 나머지 반 바퀴는 쭉 그대로예요
  { const gd = g.mode === 'hand' && !g.used; g.gt = (g.gt || 0) + dt; g.gd.visible = gd; g.ar.rotation.z = (Math.sin(g.gt * 3) * .5 + .5) * .22; g.ring.scale.setScalar(1 + .16 * Math.sin(g.gt * 5)); lgH.on = gd; const q = g.a + Math.PI / 2; lgH.pos.set(Math.cos(q) * .72 + .2, GY + Math.sin(q) * .72 + .95, 3.9); }
  const a = Math.abs(g.i); g.bright = damp(g.bright, clamp(a * a * 1.7, 0, 1.6), a * a * 1.7 > g.bright ? 18 : 8, dt); const Bt = g.bright;
  bulbM.emissiveIntensity = Bt * .7; bulbM.opacity = .16 + Math.min(.4, Bt * .4); bulbL.intensity = Bt * 20; filM.color.set('#5a4636').lerp(new T.Color('#fff0c4').multiplyScalar(1 + 3 * Bt), Math.min(1, Bt * 4));
  const ci = g.pole ? g.pole * Math.max(.22, a) : 0; cur2.set(clamp(ci, -1.3, 1.3), dt); arrE.set(ci, dt); arrR.forEach(o => o.set(g.pole ? g.pole : 0, dt)); lgI.on = !!g.pole; snd.hum(a > .06 ? a * .6 : 0, 82 + Math.min(60, Math.abs(g.w) * 4));
  sideP.forEach(o => { const q = o.s * g.pole, on = !!g.pole, N = q > 0; o.v = damp(o.v, on ? 1 : 0, 9, dt); if (on && o.N !== N) { o.N = N; o.big.map = o.ts[N ? 0 : 1]; } o.pl.color.set('#b9c7ca').lerp(new T.Color(o.N ? '#d5301f' : '#1f5bc4'), o.v * .95); o.pl.emissive.set(o.N ? '#ff2a14' : '#1450ff').multiplyScalar(o.v * Math.min(.45, .15 + a * .4)); o.big.opacity = o.v; });
  let n = 0; onL.forEach(l => { const v = Math.abs(l.y) < GW * Math.abs(ph) - .02; if (v) n++; l.m.opacity = damp(l.m.opacity, v ? .85 : .14, 10, dt); });
  const pn = s => !g.pole ? '극이 없음' : cw(s * g.pole > 0 ? 'N' : 'S'); html($('g_a'), pn(1)); html($('g_bb'), pn(-1));
  html($('g_w'), g.mode === 'step' ? '멈춘 순간' : Math.abs(g.w) < .12 ? '멈춤' : Math.abs(g.w) < 3 ? '천천히' : Math.abs(g.w) < 5 ? '보통' : '빠르게'); html($('g_b'), Bt < .02 ? '꺼짐' : Bt < .25 ? '희미해요' : Bt < .8 ? '밝아요' : '아주 밝아요');
  const r0 = Math.round(((g.a / W1) % 1 + 1) % 1 * 360) % 360, r1 = Math.round(r0 / 45) * 45, raw = (Math.abs(r0 - r1) < 4 ? r1 : r0) % 360, deg = (raw + 90) % 360 || 360, mv = g.still < .6, dirn = g.dir, q = ((dirn > 0 ? raw : 360 - raw) % 360), SQ = '네모 면', CI = '동그라미 면';
  if (!mv) { html($('say'), '초록 손잡이를 잡고 천천히 돌려 보세요.'); html($('why'), '<li>코일이 돌면 코일을 통과하는 <b class="f">자기력선 수가 변해요.</b></li><li>코일의 한쪽은 네모, 반대쪽은 동그라미예요. 어느 극이 되는지 보세요.</li>'); }
  else {
    const slow = g.mode === 'step' || Math.abs(g.w) < 5, up = q > 0 && q < 180 ? (dirn > 0 ? SQ : CI) : (dirn > 0 ? CI : SQ);
    if (!slow) { html($('say'), '반 바퀴마다 코일의 N극과 S극이 뒤바뀌고 있어요.'); html($('why'), `<li>극이 바뀌면 <b class="c">전류 방향</b>도 바뀌어요. 이런 전류를 <b>교류</b>라고 해요.</li><li>빨리 돌릴수록 자기력선이 빨리 변해 전구가 밝아져요.</li><li>천천히 보려면 <b>45° 돌리기</b> 버튼을 눌러 보세요.</li>`); }
    else if (Math.min(q % 180, 180 - q % 180) < 10) { html($('say'), `${deg}°: 전류가 0이라 극이 없어요. 여기서 극이 뒤바뀌어요.`); html($('why'), `<li>코일을 통과하는 <b class="f">자기력선이 가장 많아요.</b> 이 순간에는 늘지도 줄지도 않아요.</li><li>그래서 <b class="c">전류는 0</b>이고, 코일에는 극이 없어요.</li><li>여기를 지나면 네모와 동그라미의 극이 서로 바뀌어요.</li>`); }
    else if (Math.abs(q % 180 - 90) < 9) { html($('say'), `${deg}°: 전류가 가장 센 순간이에요.`); html($('why'), `<li>코일을 통과하는 <b class="f">자기력선은 0</b>이지만, <b>가장 빨리 변하는</b> 순간이에요.</li><li>위를 보는 ${up}이 ${cw('N')}, 아래를 보는 면이 ${cw('S')}이에요.</li>`); }
    else { const inc = q % 180 > 90; html($('say'), `${deg}°: 위를 보는 ${up}이 <span class="n">N극</span>이 됐어요.`); html($('why'), inc ? `<li>코일을 통과하는 <b class="f">자기력선이 늘고 있어요.</b></li><li>${up}은 자석의 ${cw('N')}에 다가가는 중이라 <b>같은 극이 되어 밀어내요.</b></li><li>도는 것을 막는 쪽으로 <b class="c">전류</b>가 흘러요. 그래서 돌리려면 힘이 들어요.</li>` : `<li>코일을 통과하는 <b class="f">자기력선이 줄고 있어요.</b></li><li>${up}은 자석의 ${cw('S')}에서 멀어지는 중이라 <b>다른 극이 되어 끌어당겨요.</b></li><li>도는 것을 막는 쪽으로 <b class="c">전류</b>가 흘러요. 그래서 돌리려면 힘이 들어요.</li>`); }
  }
  // 코일을 통과하는 최대 자기 선속을 2 mWb로 놓은 모형. V = N·Φmax·ω·sinθ
  fxSet(g.N, g.i === 0 ? 0 : -2 * g.mg * sn * g.w, dt, 520, 40, .5 * g.mg, 40 * Math.abs(ph), .55, Math.abs(ph), g.pole ? '도는 것을 막음' : ''); chgT('S'); angScope(clamp(amp, -1, 1));
  if (Bt > .25) tdG.ok('on'); if (g.i && g.pi && Math.sign(g.pi) !== Math.sign(g.i) && mv) { g.fl = (g.fl || 0) + 1; if (g.fl >= 1) tdG.ok('ac'); } if (g.i) g.pi = g.i;
};

/* ---------- 탭·키보드 ---------- */
const ST = { coil: [S1, '자석을 잡고 코일 속으로 움직여 보세요'], gen: [S2, ''] };
function go(t) { thaw(); cmp.classList.add('off'); document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); document.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== t); fxT = ''; sc.clear(); scM.clear(); html($('why'), ''); c.key = null; c.last = null; c.still = 99; snd.hum(0); bench.show(ST[t][0]); hint(ST[t][1]); if (t === 'gen') setTimeout(() => { if (bench.stage === S2) hint(''); }, 4500); history.replaceState(null, '', '#t-' + t); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
level(() => { showL(); showH(); c.key = null; c.still = 99; if (!c.last) html($('why'), ''); });
bench.cv.addEventListener('keydown', e => { const s = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!s) return; e.preventDefault(); if (bench.stage === S1) { stopAuto(); demo = null; c.tx = clamp(c.tx + s * .5, -RANGE, RANGE); } if (bench.stage === S2) { if (g.mode !== 'hand') setMode('hand'); g.used = 1; g.tg = clamp(g.tg - s * .3, g.p - 1, g.p + 1); } hint(''); });
chrome(app, bench); { const h = location.hash.slice(3); go(ST[h] ? h : 'coil'); };
if (bench.stage === S1 && !matchMedia('(prefers-reduced-motion:reduce)').matches) { demo = { t: 0 }; hint(''); bench.intro([-3.6, 2.9, 4.6], [-.4, 2.05, .4], 4.2); }
window.__lab = { S1, S2, bench, c, g };
