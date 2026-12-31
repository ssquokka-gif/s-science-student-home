// 전자기 유도 실험실: 1 자석과 코일 · 2 손발전기 · 3 구리관 낙하
import { merge, T, $, V, clamp, mat, mesh, rbox, cyl, curve, tube, tex, createBench, onPlane, wireMat, current, bigArrow, arrow3, scope, formula, level, fitCv, FONT, seg, html, chrome, todo, snd, CURC } from './bench.js';
const app = $('app'), bench = createBench(app), N_ = '#cf2f22', S_ = '#1f55b5', GOLD = '#ffdf94', COP = '#ff9a5c';
const X = V(1, 0, 0), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const sc = scope($('scope'), [{ name: '자기 선속', color: GOLD }, { name: '유도 전류', color: CURC }]);
const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };
const fx = formula($('fx'), [{ k: 'V', sym: 'V', name: '유도 전압', color: CURC }, '= −', { k: 'N', sym: 'N', name: '감은 수', color: COP }, '×', { top: [{ k: 'F', sym: 'ΔΦ', name: '자기 선속 변화', color: GOLD }], bot: [{ k: 't', sym: 'Δt', name: '걸린 시간', color: '#dfe9eb' }] }]);
// 공식 값: 최근 0.1초 동안의 변화로 계산. rate = 1초당 자기 선속 변화(mWb/s)
const sg = (v, d) => (Math.abs(v) < .5 * 10 ** -d ? 0 : v).toFixed(d).replace('-', '−');
function fxSet(N, rate, dt, vmax, nmax) { const dF = Math.round(rate * 10) / 100, v = -N * dF / .1; fx.set({ V: { t: `${sg(v, 0)} mV`, n: Math.abs(v) / vmax, v, q: vmax * .02 }, N: { t: `${N}번`, n: N / nmax, v: N, q: .5 }, F: { t: `${sg(dF, 2)} mWb`, n: Math.abs(dF) / (vmax / 10 / nmax * 1.6), v: dF, q: .012 }, t: { t: '0.1초', n: .35, v: 1 } }, dt); }

/* 막대자석: 글자가 네 면에 있는 두 토막 */
function barMagnet(L, w) {
  const face = rev => tex(1024, Math.round(1024 * w / L), (x, W, H) => { const a = rev ? [N_, 'N', S_, 'S'] : [S_, 'S', N_, 'N']; [0, 1].forEach(i => { x.fillStyle = a[i * 2]; x.fillRect(i * W / 2, 0, W / 2 + 1, H); x.fillStyle = '#fff'; x.font = `800 ${H * .66}px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(a[i * 2 + 1], W * (.25 + i * .5), H * .54); }); });
  const f = face(false), r = face(true), M = m => new T.MeshPhysicalMaterial({ map: m, roughness: .38, clearcoat: 1, clearcoatRoughness: .08 });
  return mesh(new T.RoundedBoxGeometry(L, w, w, 5, .055), [mat.paint(N_), mat.paint(S_), M(f), M(f), M(f), M(r)]);
}

/* ================= 1. 자석과 코일 ================= */
const S1 = bench.newStage({ target: [0, 1.7, .55], dir: [.2, .34, 1], size: [10.7, 5.7], az: 1.1 });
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

/* 자기력선: 두 극에서 나오는 선을 계산해 세로 단면에 몇 줄만 그려요. 자석에 붙어 함께 움직이고, 코일을 지나는 줄만 밝아져요. */
const PL = ML / 2 - .12, lines = [];
{
  const step = .07, B = (x, r) => { const a = x - PL, b = x + PL, A = Math.pow(a * a + r * r, 1.5), D = Math.pow(b * b + r * r, 1.5), bx = a / A - b / D, br = r / A - r / D, m = Math.hypot(bx, br) || 1; return [bx / m, br / m]; };
  for (const th of [.62, 1.12, 1.62]) {
    let p = [PL + .16 * Math.cos(th), .16 * Math.sin(th)]; const pts = [p.slice()];
    for (let i = 0; i < 1600; i++) { const f = B(p[0], p[1]), h = B(p[0] + f[0] * step / 2, p[1] + f[1] * step / 2); p = [p[0] + h[0] * step, p[1] + h[1] * step]; pts.push(p.slice()); if (Math.hypot(p[0] + PL, p[1]) < .16 || p[0] < -9) break; }
    const vis = pts.filter(a => !(Math.abs(a[0]) < ML / 2 && a[1] < MW / 2)), L = { prof: pts, m: new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .2, depthWrite: false }) }, geos = [];
    [1, -1].forEach(k => { const cv = curve(vis.filter((_, i, A) => i % 5 === 0 || i === A.length - 1).map(a => V(a[0], a[1] * k, 0))); geos.push(tube(cv, .017, 110, 6)); [.5].forEach(u => { const h = new T.ConeGeometry(.075, .24, 12); h.applyMatrix4(new T.Matrix4().compose(cv.getPointAt(u), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), cv.getTangentAt(u)), V(1, 1, 1))); geos.push(h); }); });
    L.g = new T.Mesh(merge(geos), L.m); L.g.renderOrder = 3; mag.add(L.g); lines.push(L);
  }
}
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
let cur1, arrC = bigArrow([0, 1, 2, 3, 4, 5, 6].map(i => { const a = -1.05 + i / 6 * 1.55; return V(-.25, Y - Math.sin(a) * 1.5, Math.cos(a) * 1.5); }), .085, .27, '#ffffff'); S1.scene.add(arrC); // + 는 앞에서 볼 때 아래로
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
const lN = S1.label('N', 'n big'), lS = S1.label('S', 's big'), lF = S1.label('', ''), lI = S1.label('전류', 'cur'), fArr = arrow3('#ffffff', .07); S1.scene.add(fArr);
// 코일 양 끝에 생긴 극을 빛으로 물들여요
const glowTex = tex(256, 256, x => { const g = x.createRadialGradient(128, 128, 20, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.6, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
const poles = [-1, 1].map(k => { const m = new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }), o = new T.Mesh(new T.PlaneGeometry(3.4, 3.4), m); o.rotation.y = Math.PI / 2; o.position.set(k * 1.46, Y, 0); o.renderOrder = 4; S1.scene.add(o); return o; });

// 끌기
const grab = new T.Mesh(new T.BoxGeometry(ML + .6, 1.7, 1.5), new T.MeshBasicMaterial({ visible: false })); mag.add(grab); grab.visible = true; grab.material.visible = true; grab.material.transparent = true; grab.material.opacity = 0; grab.material.depthWrite = false;
let gx = 0; const railX = r => { const n = bench.cam.position.clone().sub(mag.position); n.x = 0; n.normalize(); const p = onPlane(r, n, V(0, Y, 0)); return p ? p.x : null; };
S1.drag(grab, { start(r) { const x = railX(r); gx = x === null ? 0 : c.x - x; stopAuto(); demo = null; hint(''); snd.noise(.05, .1, 700); }, move(r) { const x = railX(r); if (x !== null) c.tx = clamp(x + gx, -RANGE, RANGE); } });
function stopAuto() { if (!c.auto) return; c.auto = false; $('auto').setAttribute('aria-pressed', false); $('auto').textContent = '자동으로 왕복'; $('spdBox').hidden = true; }
$('auto').onclick = () => { if (c.auto) { stopAuto(); c.tx = c.x; return; } c.auto = true; c.ph = Math.acos(clamp(-c.x / 3.9, -1, 1)); $('auto').textContent = '왕복 멈추기'; $('auto').setAttribute('aria-pressed', true); $('spdBox').hidden = false; hint(''); };
$('spd').oninput = () => $('spdv').textContent = ['', '아주 느리게', '아주 느리게', '느리게', '보통', '보통', '보통', '빠르게', '빠르게', '아주 빠르게', '아주 빠르게'][+$('spd').value]; $('spd').oninput();
$('flip').onclick = () => { demo = null; hint(''); c.rotT += Math.PI; c.flipping = true; };
seg('turns', v => { c.turns = +v; buildCoil(); }); seg('wind', v => { c.wind = +v; buildCoil(); }); seg('mg', v => { c.mg = +v; setMag(); });
$('fl').onchange = () => lines.forEach(l => l.g.visible = $('fl').checked);
const tdC = todo($('todoC')), saw = {};
const dirW = s => s > 0 ? '오른쪽' : '왼쪽';
function sayC(rate, i) {
  const ax = Math.abs(c.x), side = c.x < 0 ? -1 : 1, near = (side < 0 ? c.pol > 0 : c.pol < 0) ? 'N' : 'S', cls = near.toLowerCase();
  if (Math.abs(i) < .05) {
    c.still += 1; if (c.still < 24) return; const inside = ax < 1.3;
    if (inside && c.last) { html($('say'), '자석이 코일 속에 멈춰 있어요. 바늘은 0이에요.'); html($('why'), `<li>코일을 지나는 <b class="f">자기력선은 많지만 수가 변하지 않아요.</b></li><li>변하지 않으면 유도 전류는 <b class="c">흐르지 않아요.</b></li>`); }
    else if (!c.last) { html($('say'), '자석을 잡고 코일 속으로 밀어 넣어 보세요.'); html($('why'), '<li>바늘이 언제 움직이고 언제 0으로 돌아오는지 보세요.</li>'); }
    return; // 멈춘 뒤에는 방금 일어난 일을 그대로 남겨 읽을 수 있게
  }
  c.still = 0; if (Math.abs(i) < .1) return;
  const up = rate > 0, key = near + up + side + Math.sign(i) + (ax < 1.2); if (key === c.key) return; c.key = key; c.last = 1;
  const nd = i * c.wind; // + 면 전류가 오른쪽 단자로 나와 검류계로
  if (up) { const sm = near === 'N' ? 'N' : 'S'; html($('say'), `자석의 <span class="${cls}">${near}극</span>이 코일에 다가가요.`);
    html($('why'), `<li>코일을 지나는 <b class="f"><span class="mid">자기력선</span><span class="hi">자기 선속(Φ)</span>이 늘어나요.</b></li><li>코일은 이 변화를 막으려고 ${side < 0 ? '왼쪽' : '오른쪽'} 끝이 <b class="${cls}">${sm}극</b>이 돼요. 그래서 다가오는 자석을 <b>밀어내요.</b></li><li>이렇게 되도록 <b class="c">유도 전류</b>가 흘러 바늘이 <b>${dirW(nd)}</b>으로 움직여요.</li>`); }
  else { const op = near === 'N' ? 'S' : 'N'; html($('say'), `자석의 <span class="${cls}">${near}극</span>이 코일에서 멀어져요.`);
    html($('why'), `<li>코일을 지나는 <b class="f"><span class="mid">자기력선</span><span class="hi">자기 선속(Φ)</span>이 줄어들어요.</b></li><li>코일은 이 변화를 막으려고 ${side < 0 ? '왼쪽' : '오른쪽'} 끝이 <b class="${op.toLowerCase()}">${op}극</b>이 돼요. 그래서 멀어지는 자석을 <b>끌어당겨요.</b></li><li>이렇게 되도록 <b class="c">유도 전류</b>가 흘러 바늘이 <b>${dirW(nd)}</b>으로 움직여요.</li>`); }
}
let demo = null; // 첫 장면에서 자석이 한 번 저절로 들어가요
S1.touch = () => { if (demo) { demo = null; c.tx = c.x; hint(ST.coil[1]); } };
S1.tick = (dt, now) => {
  if (demo) { demo.t += dt; const u = demo.t; c.tx = u < 1.1 ? -3.9 : u < 2.1 ? -3.9 + 3.9 * (1 - Math.cos((u - 1.1) * Math.PI)) / 2 : u < 2.9 ? 0 : u < 3.9 ? -3.9 * (1 - Math.cos((u - 2.9) * Math.PI)) / 2 : -3.9; if (u > 4.6) { demo = null; hint(ST.coil[1]); } }
  if (c.auto) { const w = .35 + +$('spd').value * .32; c.ph += dt * w; c.tx = -3.9 * Math.cos(c.ph); }
  const px = c.x, pr = c.rot; c.x = c.auto ? c.tx : damp(c.x, c.tx, 16, dt); c.rot = damp(c.rot, c.rotT, 7, dt); if (Math.abs(c.rot - c.rotT) < .01) { c.rot = c.rotT; c.flipping = false; }
  c.pol = Math.cos(c.rot) >= 0 ? 1 : -1;
  // 자석을 코일 속에서 뒤집을 수는 없으니 밖으로 살짝 빼 줘요
  if (c.flipping && Math.abs(c.x) < 3.3 && !c.auto) c.tx = (c.x < 0 ? -1 : 1) * 3.6;
  const F = p => flux(p) * c.mg, vF = c.flipping ? 0 : (F(c.x) - F(px)) * c.pol / Math.max(dt, .001); c.vF = damp(c.vF || 0, vF, 26, dt);
  c.i = clamp(-c.vF * c.turns / 16 / 2.6, -2, 2); if (Math.abs(c.i) < .012) c.i = 0;
  mag.position.x = c.x; mag.rotation.y = -c.rot; mag.position.y = Y + Math.sin(Math.min(1, Math.abs(c.rot - c.rotT) / Math.PI) * Math.PI) * 1.1; carr.position.x = c.x;
  const tgt = clamp(c.i * c.wind, -1.08, 1.08); c.ndv += ((tgt - c.nd) * 190 - c.ndv * 19) * dt; c.nd += c.ndv * dt; needle.rotation.z = -c.nd * .28 * Math.PI;
  const a = Math.abs(c.i), wi = c.i * c.wind; cur1.set(clamp(wi, -1.3, 1.3), dt); arrC.set(a > .07 ? c.i : 0, dt); snd.hum(a > .07 ? a * .7 : 0);
  lI.on = a > .12; lI.pos.set(.42, Y + .45, 1.6);
  const fr = clamp(F(c.x) / FMAX / 2, 0, 1); linesThrough(-c.x, dt, a > .05 || bench.dragging());
  html($('c_f'), F(c.x) < .03 * FMAX ? '거의 없음' : fr < .2 ? '조금' : fr < .42 ? '많음' : c.mg > 1 && fr > .6 ? '아주 많음' : '가장 많음'); $('c_fb').style.transform = `scaleX(${fr.toFixed(3)})`;
  html($('c_i'), a < .07 ? '0' : `${dirW(wi)} ${a < .35 ? '약하게' : a < .8 ? '보통' : '세게'}`); $('c_ib').style.transform = `scaleX(${clamp(a / 1.3, 0, 1).toFixed(3)})`;
  // 자석 하나의 자기 선속을 0.5 mWb로 놓은 모형
  fxSet(c.turns, c.i === 0 ? 0 : c.vF / FMAX * .5, dt, 130, 24);
  const pole = a > .1; lN.on = lS.on = pole; if (pole) { lN.pos.set(c.i > 0 ? 1.45 : -1.45, Y + 1.72, 0); lS.pos.set(-lN.pos.x, Y + 1.72, 0); }
  poles.forEach((o, k) => { const isN = (k ? 1 : -1) * c.i > 0; if (pole) o.material.color.set(isN ? '#ff4a38' : '#3f86ff'); o.material.opacity = damp(o.material.opacity, pole ? Math.min(.75, a * .8) : 0, 12, dt); });
  const out = Math.abs(c.x) > 2.2 && a > .1, fs = -Math.sign(c.x - px); lF.on = out; fArr.visible = false;
  if (out && fs) { fArr.set(V(c.x, Y + .75, 0), V(fs, 0, 0), .5 + Math.min(1, a) * 1.1); lF.set((fs > 0) === (c.x > 0) ? '밀어내는 힘' : '끌어당기는 힘'); lF.pos.set(c.x, Y + 1.2, 0); }
  const dF = Math.abs(F(c.x)) - Math.abs(F(px)); sayC(dF, c.i);
  sc.push(dt, F(c.x) * c.pol / FMAX / 2.05, wi / 1.5); sc.draw();
  if (Math.abs(c.x) < .7 && a < .03 && c.last && !demo) { c.st = (c.st || 0) + dt; if (c.st > 1) tdC.ok('stop'); } else c.st = 0;
  if (!demo && Math.abs(c.nd) > .97) tdC.ok('fast');
  if (!demo && a > .15 && dF > 0) { saw[(c.x < 0) === (c.pol > 0) ? 'N' : 'S'] = 1; if (saw.N && saw.S) tdC.ok('rev'); }
};

/* ================= 2. 발전기 ================= */
const S2 = bench.newStage({ target: [.35, 2.05, .5], dir: [.34, .36, 1], size: [9.8, 6.7], az: .95 });
const g = { a: .5, w: 0, i: 0, mg: 1, N: 20, mode: 'hand', hand: null, bright: 0 }, GY = 2.55, GW = 1.18, GL = 1.55, W1 = Math.PI * 2;
const rotor = new T.Group(); rotor.position.set(0, GY, -.6); S2.scene.add(rotor);
let bulbM, bulbL, filM, cur2, arrE, arrR, sideP, onL = [];
{
  const st = S2.scene; st.add(mesh(rbox(9.6, .26, 6.4, .1), mat.wood(), [.2, .13, .3]));
  // 자석: 안쪽이 오목한 극. 안이 보이도록 위쪽을 낮췄어요
  const pole = (ch, col, s) => { const g0 = new T.Group(), sh = new T.Shape(), x0 = 2.85, top = 1.35; sh.moveTo(-x0, -1.55); sh.lineTo(-x0, top); const at = Math.asin(top / 2.05); sh.lineTo(-2.05 * Math.cos(at), top); sh.absarc(0, 0, 2.05, Math.PI - at, Math.PI + at, false); sh.lineTo(-2.05 * Math.cos(at), -1.55); sh.lineTo(-x0, -1.55); const geo = new T.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 4, curveSegments: 40 }); if (s > 0) geo.rotateY(Math.PI); g0.add(mesh(geo, mat.paint(col, .34), [0, 0, s > 0 ? 1.5 : -1.5]));
    const lt = tex(256, 256, x => { x.clearRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.font = '800 220px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 128, 140); }), lm = new T.MeshBasicMaterial({ map: lt, transparent: true }); g0.add(mesh(new T.PlaneGeometry(.85, .85), lm, [s * 2.42, 0, 1.56], false, false)); g0.position.set(0, GY, -.6); st.add(g0); };
  pole('N', N_, -1); pole('S', S_, 1);
  [-1, 1].forEach(s => st.add(mesh(rbox(1.5, .74, 2.8, .05), mat.dark(), [s * 2.05, .6, -.6])));
  const ax = mesh(cyl(.07, 6.1, 20), mat.steel(), [0, 0, .75]); ax.rotation.x = Math.PI / 2; rotor.add(ax);
  // 코일 다섯 가닥. 도선 길이 방향이 전류의 + 방향(법선 +x 기준 오른손: y→z)이 되게 감아요
  const mR = wireMat(mat.copper(), 5); for (let k = 0; k < 5; k++) { const o = (k - 2) * .115, w = GW, l = GL, P = [[o, w, -l + .2], [o, w, l - .2], [o, w - .2, l], [o, -w + .2, l], [o, -w, l - .2], [o, -w, -l + .2], [o, -w + .2, -l], [o, w - .2, -l]].map(p => V(...p)), q = []; for (let i = 0; i < 8; i++) { const a = P[i], b = P[(i + 1) % 8], n = i % 2 ? 3 : 10; for (let j = 0; j < n; j++) q.push(a.clone().lerp(b, j / n)); } rotor.add(mesh(tube(curve(q, .5, true), .06, 200, 10, true), mR)); }
  // 코일의 두 면: 앞면(+x) ㉮, 뒷면 ㉯. 생긴 극에 따라 붉거나 푸르게 물들어요
  sideP = [1, -1].map((s, k) => { const grp = new T.Group(), pl = new T.MeshPhysicalMaterial({ color: '#b9c7ca', roughness: .5, transparent: true, opacity: .92, side: T.DoubleSide, emissive: '#000' }), p = mesh(rbox(.05, 2 * GW - .3, 2 * GL - .3, .02), pl, [s * .1, 0, 0]); grp.add(p); const ts = ['', 'N', 'S'].map(ch => tex(256, 256, x => { x.clearRect(0, 0, 256, 256); x.fillStyle = ch ? '#fff' : '#1d2a30'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = ch ? '800 230px Arial' : '800 170px "Noto Sans KR","Malgun Gothic",sans-serif'; x.fillText(ch || (k ? '㉯' : '㉮'), 128, 138); }));
    const big = new T.MeshBasicMaterial({ map: ts[1], transparent: true, opacity: 0, depthWrite: false }), tag = new T.MeshBasicMaterial({ map: ts[0], transparent: true, depthWrite: false }), a = new T.Mesh(new T.PlaneGeometry(1.35, 1.35), big), t = new T.Mesh(new T.PlaneGeometry(.62, .62), tag); [a, t].forEach(o => { o.rotation.set(0, s * Math.PI / 2, 0); }); a.position.set(s * .36, 0, .1); t.position.set(s * .36, .72, 1.05); a.renderOrder = t.renderOrder = 2; grp.add(a, t); rotor.add(grp); return { pl, big, ts, tag, s, v: 0 }; });
  [1.98, 2.36].forEach(z => { rotor.add(mesh(new T.TorusGeometry(.27, .075, 16, 48), mat.brass(), [0, 0, z])); const h = mesh(cyl(.24, .16, 28), mat.dark(), [0, 0, z]); h.rotation.x = Math.PI / 2; rotor.add(h); });
  const cop = mat.copper(); rotor.add(mesh(tube(curve([[.0, .2, GL], [.12, .22, GL + .2], [.14, .24, 1.98]]), .04, 20, 8), cop), mesh(tube(curve([[0, -.2, GL], [-.12, -.18, GL + .3], [-.14, -.24, 2.36]]), .04, 20, 8), cop));
  const wheel = new T.Group(); wheel.position.z = 3.35; rotor.add(wheel); wheel.add(mesh(new T.TorusGeometry(.92, .09, 18, 72), mat.steel())); for (let k = 0; k < 3; k++) { const s = mesh(cyl(.05, 1.75, 14), mat.steel()); s.rotation.z = k * Math.PI / 3; wheel.add(s); } wheel.add(mesh(cyl(.19, .26, 28), mat.brass()).rotateX(Math.PI / 2));
  const kn = mesh(new T.CapsuleGeometry(.17, .5, 8, 24), mat.paint('#0f9a78', .3), [0, .92, .48]); kn.rotation.x = Math.PI / 2; wheel.add(kn);
  const hit = new T.Mesh(cyl(1.4, .9, 24), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.rotation.x = Math.PI / 2; hit.position.z = .2; wheel.add(hit); g.hit = hit;
  [-3.0, 2.2].forEach(zz => { st.add(mesh(rbox(.34, GY - .1, .24, .05), mat.dark(), [0, GY / 2 + .1, zz])); const b = mesh(cyl(.24, .3, 28), mat.steel(), [0, GY, zz]); b.rotation.x = Math.PI / 2; st.add(b); });
  [1.38, 1.76].forEach(z => st.add(mesh(rbox(.09, .5, .12, .02), mat.brass(), [.33, GY - .16, z]), mesh(rbox(.18, 1.9, .16, .04), mat.dark(), [.52, 1.2, z])));
  const BP = V(3.2, .26, 2.45); st.add(mesh(cyl(.72, .22, 48, .66), mat.dark(), [BP.x, .37, BP.z]), mesh(cyl(.27, .52, 32), mat.brass(), [BP.x, .72, BP.z]));
  for (let k = 0; k < 4; k++) { const r = mesh(new T.TorusGeometry(.275, .03, 8, 36), mat.brass(), [BP.x, .56 + k * .11, BP.z]); r.rotation.x = Math.PI / 2; st.add(r); }
  const prof = [[.24, 0], [.27, .14], [.42, .42], [.62, .78], [.66, 1.08], [.55, 1.38], [.32, 1.58], [0, 1.64]]; bulbM = mat.glass('#fff7e6', .16); bulbM.emissive = new T.Color('#ffb845'); bulbM.emissiveIntensity = 0; const bl = new T.Mesh(new T.LatheGeometry(new T.CatmullRomCurve3(prof.map(p => V(p[0], p[1], 0))).getPoints(48).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 56), bulbM); bl.position.set(BP.x, .96, BP.z); bl.renderOrder = 6; st.add(bl);
  filM = new T.MeshBasicMaterial({ color: '#5a4636' }); const fil = []; for (let k = 0; k <= 60; k++) fil.push(V(BP.x - .2 + .4 * k / 60, 1.95 + Math.sin(k * .9) * .05, BP.z + Math.cos(k * .9) * .05)); st.add(new T.Mesh(tube(curve(fil), .02, 180, 6), filM)); [-1, 1].forEach(s => st.add(mesh(cyl(.016, 1, 8), mat.steel(), [BP.x + s * .2, 1.45, BP.z])));
  bulbL = new T.PointLight('#ffb95e', 0, 12, 1.7); bulbL.position.set(BP.x, 2, BP.z); st.add(bulbL);
  const w1 = [[.4, GY - .42, 1.38], [.62, 1.1, 1.38], [.85, .34, 1.45], [1.8, .32, 1.3], [2.5, .34, 1.9], [BP.x - .5, .42, BP.z - .3]], w2 = [[BP.x - .5, .42, BP.z + .3], [2.2, .32, 3.0], [1.4, .32, 2.75], [.85, .34, 1.95], [.62, 1.1, 1.76], [.4, GY - .42, 1.76]];
  const m1 = wireMat(mat.rubber('#8e2119'), 3, 0, .9), m2 = wireMat(mat.rubber('#1d2a30'), 3, 0, .9); st.add(mesh(tube(curve(w1), .06, 90, 10), m1), mesh(tube(curve(w2), .06, 90, 10), m2)); cur2 = current(mR, m1, m2);
  arrE = bigArrow([[2.75, .62, 3.15], [2.1, .62, 3.3], [1.45, .62, 3.12]], .07, .22); st.add(arrE);
  arrR = bigArrow([[0, GW + .32, -.75], [0, GW + .36, 0], [0, GW + .32, .75]], .085, .26); rotor.add(arrR);
  const mk = () => new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .2, depthWrite: false }); [-.92, -.46, 0, .46, .92].forEach(y => { const e = Math.sqrt(2.05 * 2.05 - y * y) - .04, m = mk(), gs = []; [-.75, .75].forEach(z => { const l = cyl(.018, 2 * e, 6); l.rotateZ(Math.PI / 2); l.translate(0, 0, z); gs.push(l); [-.72, .72].forEach(f => { const h = new T.ConeGeometry(.075, .24, 12); h.rotateZ(-Math.PI / 2); h.translate(f * e, 0, z); gs.push(h); }); }); const o = new T.Mesh(merge(gs), m); o.position.set(0, GY + y, -.6); st.add(o); onL.push({ o, y, m }); });
}
const lgI = S2.label('전류', 'cur'); lgI.pos.set(2.55, 1.15, 3.4);
const planeA = r => { const p = onPlane(r, V(0, 0, 1), V(0, GY, 2.9)); return p ? Math.atan2(p.y - GY, p.x) : null; };
const setMode = v => { g.mode = v; $('drive').set(v); $('rpmBox').hidden = v !== 'motor'; $('stepBox').hidden = v !== 'step'; hint(''); if (v === 'step') { g.w = W1; g.stepT = Math.round(g.a / (Math.PI / 4)) * Math.PI / 4; } else g.stepT = null; };
S2.drag(g.hit, { start(r) { const a = planeA(r); if (g.mode !== 'hand') setMode('hand'); g.hand = { p: a, tgt: g.a }; hint(''); }, move(r) { const a = planeA(r); if (a === null || !g.hand) return; let d = a - g.hand.p; d = Math.atan2(Math.sin(d), Math.cos(d)); g.hand.p = a; g.hand.tgt += d; }, end() { g.hand = null; } });
seg('drive', setMode); seg('gmg', v => g.mg = +v); seg('gn', v => g.N = +v); $('gfl').onchange = () => onL.forEach(l => l.o.visible = $('gfl').checked);
const rv = () => +$('rpm').value * .1, rpmS = () => $('rpmv').textContent = `1초에 ${rv().toFixed(1)}바퀴`; $('rpm').oninput = rpmS; rpmS();
$('next').onclick = () => { g.stepT += Math.PI / 4; }; $('prev').onclick = () => { g.stepT -= Math.PI / 4; };
const tdG = todo($('todoG'));
// 가로축이 코일 각도인 그래프: 자기 선속과 전류가 함께
function angScope(amp) {
  const f = fitCv($('scope')); if (!f) return; const { x, W, H } = f, L = W < 520 ? 96 : 150, w = W - L - 24, B = 20, h = H - B, cy = h / 2 + 2, A = h / 2 - 6, dg = ((g.a / Math.PI / 2) % 1 + 1) % 1;
  x.strokeStyle = 'rgba(160,205,215,.22)'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, cy); x.lineTo(L + w, cy); x.stroke(); x.font = FONT(12); x.textAlign = 'center'; x.textBaseline = 'middle'; [0, 90, 180, 270, 360].forEach(d => { const X = L + w * d / 360; x.beginPath(); x.moveTo(X, 4); x.lineTo(X, h); x.stroke(); x.fillStyle = '#a9c4c9'; x.fillText(d + '°', X, H - 9); });
  [[GOLD, a => Math.cos(a) * .92, '자기 선속'], [CURC, a => Math.sin(a) * amp, '유도 전류']].forEach(([col, fn, nm], k) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = 2.4; x.beginPath(); for (let i = 0; i <= 90; i++) { const X = L + w * i / 90, Y = cy - fn(i / 90 * Math.PI * 2) * A; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); x.beginPath(); x.arc(L + w * dg, cy - fn(dg * Math.PI * 2) * A, 5.5, 0, 7); x.fill(); x.textAlign = 'left'; x.font = FONT(W < 520 ? 12.5 : 14); x.fillText(nm, 16, cy + (k ? 13 : -13)); });
  x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(L + w * dg, 2); x.lineTo(L + w * dg, h); x.stroke();
}
const cw = t => `<b class="${t.toLowerCase()}">${t}극</b>`;
S2.tick = dt => {
  if (g.mode === 'motor') { g.w = damp(g.w, rv() * W1, 3, dt); g.a += g.w * dt; }
  else if (g.mode === 'step') { const d = g.stepT - g.a; g.a += Math.sign(d) * Math.min(Math.abs(d), dt * 1.1); g.w = W1; }
  else if (g.hand) { const na = damp(g.a, g.hand.tgt, 18, dt); g.w = damp(g.w, (na - g.a) / Math.max(dt, .001), 14, dt); g.a = na; }
  else { g.w *= Math.exp(-dt * (.45 + 1.0 * Math.min(1, Math.abs(g.i)))); if (Math.abs(g.w) < .12) g.w = 0; g.a += g.w * dt; }
  const k = Math.floor(g.a / W1); if (k && !g.hand) { g.a -= k * W1; if (g.stepT !== null && g.stepT !== undefined) g.stepT -= k * W1; }
  rotor.rotation.z = g.a; const ph = Math.cos(g.a), sn = Math.sin(g.a), amp = g.w * g.mg * (g.N / 20) / 7.4; g.i = Math.abs(sn) < .035 ? 0 : sn * amp; if (Math.abs(g.i) < .012) g.i = 0;
  const a = Math.abs(g.i); g.bright = damp(g.bright, clamp(a * a * 1.7, 0, 1.6), a * a * 1.7 > g.bright ? 18 : 8, dt); const Bt = g.bright;
  bulbM.emissiveIntensity = Bt * .7; bulbM.opacity = .16 + Math.min(.4, Bt * .4); bulbL.intensity = Bt * 20; filM.color.set('#5a4636').lerp(new T.Color('#fff0c4').multiplyScalar(1 + 3 * Bt), Math.min(1, Bt * 4));
  cur2.set(clamp(g.i, -1.3, 1.3), dt); arrE.set(g.i, dt); arrR.set(g.i, dt); lgI.on = a > .1; snd.hum(a > .06 ? a * .6 : 0, 82 + Math.min(60, Math.abs(g.w) * 4));
  sideP.forEach(o => { const q = o.s * g.i, on = a > .07, N = q > 0; o.v = damp(o.v, on ? 1 : 0, 14, dt); if (on && o.N !== N) { o.N = N; o.big.map = o.ts[N ? 1 : 2]; } o.pl.color.set('#b9c7ca').lerp(new T.Color(o.N ? '#d5301f' : '#1f5bc4'), o.v * .95); o.pl.emissive.set(o.N ? '#ff2a14' : '#1450ff').multiplyScalar(o.v * Math.min(.5, a * .5)); o.big.opacity = o.v; o.tag.color.set(on ? '#ffffff' : '#1d2a30'); });
  let n = 0; onL.forEach(l => { const v = Math.abs(l.y) < GW * Math.abs(ph) - .02; if (v) n++; l.m.opacity = damp(l.m.opacity, v ? .85 : .14, 10, dt); });
  const pn = s => a < .07 ? '극이 없음' : cw(s * g.i > 0 ? 'N' : 'S'); html($('g_a'), pn(1)); html($('g_bb'), pn(-1));
  html($('g_w'), g.mode === 'step' ? '멈춘 순간' : Math.abs(g.w) < .12 ? '멈춤' : `1초에 ${(Math.abs(g.w) / W1).toFixed(1)}바퀴`); html($('g_b'), Bt < .02 ? '꺼짐' : Bt < .25 ? '희미해요' : Bt < .8 ? '밝아요' : '아주 밝아요');
  const deg = Math.round(((g.a / W1) % 1 + 1) % 1 * 360) % 360, mv = Math.abs(g.w) > .2, dirn = Math.sign(g.w) || 1, q = ((dirn > 0 ? deg : 360 - deg) % 360);
  if (!mv) { html($('say'), '초록 손잡이를 잡고 원을 그리듯 돌려 보세요.'); html($('why'), '<li>코일이 돌면 코일을 지나는 <b class="f">자기력선 수가 변해요.</b></li><li>코일의 두 면에 ㉮, ㉯라고 적어 두었어요. 어느 극이 되는지 보세요.</li>'); }
  else {
    const slow = g.mode === 'step' || Math.abs(g.w) < 2.6, up = q > 0 && q < 180 ? (dirn > 0 ? '㉮' : '㉯') : (dirn > 0 ? '㉯' : '㉮');
    if (!slow) { html($('say'), '반 바퀴마다 코일의 N극과 S극이 뒤바뀌고 있어요.'); html($('why'), `<li>극이 바뀌면 <b class="c">전류 방향</b>도 바뀌어요. 이런 전류를 <b>교류</b>라고 해요.</li><li>빨리 돌릴수록 자기력선이 빨리 변해 전구가 밝아져요.</li><li>천천히 보려면 <b>한 단계씩</b>을 눌러 보세요.</li>`); }
    else if (Math.min(q % 180, 180 - q % 180) < 9) { html($('say'), `${deg}°: 지금이 극이 뒤바뀌는 순간이에요.`); html($('why'), `<li>코일을 지나는 <b class="f">자기력선이 가장 많아요.</b> 이 순간에는 늘지도 줄지도 않아요.</li><li>그래서 <b class="c">전류는 0</b>이고, 코일에는 극이 없어요.</li><li>여기를 지나면 ㉮ 면과 ㉯ 면의 극이 서로 바뀌어요.</li>`); }
    else if (Math.abs(q % 180 - 90) < 9) { html($('say'), `${deg}°: 전류가 가장 센 순간이에요.`); html($('why'), `<li>코일을 지나는 <b class="f">자기력선은 0</b>이지만, <b>가장 빨리 변하는</b> 순간이에요.</li><li>위를 보는 ${up} 면이 ${cw('N')}, 아래를 보는 면이 ${cw('S')}이에요.</li>`); }
    else { const inc = q % 180 > 90; html($('say'), `위를 보는 ${up} 면이 <span class="n">N극</span>이 됐어요.`); html($('why'), inc ? `<li>코일을 지나는 <b class="f">자기력선이 늘고 있어요.</b></li><li>${up} 면은 자석의 ${cw('N')}에 다가가는 중이라 <b>같은 극이 되어 밀어내요.</b></li><li>도는 것을 막는 쪽으로 <b class="c">전류</b>가 흘러요. 그래서 돌리려면 힘이 들어요.</li>` : `<li>코일을 지나는 <b class="f">자기력선이 줄고 있어요.</b></li><li>${up} 면은 자석의 ${cw('S')}에서 멀어지는 중이라 <b>다른 극이 되어 끌어당겨요.</b></li><li>도는 것을 막는 쪽으로 <b class="c">전류</b>가 흘러요. 그래서 돌리려면 힘이 들어요.</li>`); }
  }
  // 코일을 지나는 최대 자기 선속을 2 mWb로 놓은 모형. V = N·Φmax·ω·sinθ
  fxSet(g.N, g.i === 0 ? 0 : -2 * g.mg * sn * g.w, dt, 520, 40); angScope(clamp(amp, -1, 1));
  if (Bt > .25) tdG.ok('on'); if (g.i && g.pi && Math.sign(g.pi) !== Math.sign(g.i) && mv) { g.fl = (g.fl || 0) + 1; if (g.fl >= 2) tdG.ok('ac'); } if (g.i) g.pi = g.i;
  if (g.mode === 'step' && Math.abs(g.stepT - g.a) < .01 && Math.abs(Math.abs(sn) - 1) < .01) tdG.ok('max');
};

/* ================= 3. 구리관 낙하 ================= */
const S3 = bench.newStage({ target: [0, 3.75, 0], dir: [.1, .17, 1], size: [7.2, 8.3], az: .7, shadow: 9 });
const H0 = .72, HT = 6, TX = 1.45, d = { on: false, slow: 1, what: 'mag', pipe: 'cu', hit: [0, 0], y: [7.25, 7.25], v: [0, 0], t: [null, null], run: 0 };
const objs = []; let pipeM; const rings = [];
{
  const st = S3.scene; st.add(mesh(rbox(6.4, .28, 3, .1), mat.wood(), [0, .14, 0]));
  const post = mesh(cyl(.09, 7.6, 24), mat.steel(), [0, 4, -.95]); st.add(post); st.add(mesh(cyl(.34, .2, 32), mat.dark(), [0, .36, -.95]));
  const gap = 1.5, geo = (r) => new T.CylinderGeometry(r, r, HT, 72, 1, true, gap / 2, Math.PI * 2 - gap); // 앞(+z)이 트여 안이 보여요
  [-1, 1].forEach((s, k) => {
    const G = new T.Group(); G.position.set(s * TX, H0 + HT / 2, 0); st.add(G);
    const m = k ? mat.glass('#cfe6f5', .36) : new T.MeshStandardMaterial({ color: '#ef9a63', metalness: .8, roughness: .36 }); if (!k) pipeM = m; m.side = T.DoubleSide;
    const o = mesh(geo(.78), m), inn = mesh(geo(.66), m); G.add(o, inn);
    [1, -1].forEach(e => { const rg = new T.Shape(); rg.absarc(0, 0, .78, -Math.PI / 2 + gap / 2, Math.PI * 1.5 - gap / 2, false); rg.absarc(0, 0, .66, Math.PI * 1.5 - gap / 2, -Math.PI / 2 + gap / 2, true); const c0 = mesh(new T.ExtrudeGeometry(rg, { depth: .001, bevelEnabled: false, curveSegments: 60 }), m, [0, e * HT / 2, 0]); c0.rotation.x = -Math.PI / 2; G.add(c0); });
    [-1, 1].forEach(e => { const a = e * gap / 2; const p = mesh(new T.PlaneGeometry(.12, HT), m, [Math.sin(a) * .72, 0, Math.cos(a) * .72]); p.rotation.y = a - Math.PI / 2 + Math.PI / 2; G.add(p); });
    [H0 + 1.2, H0 + HT - .9].forEach(y => { const arm = mesh(cyl(.07, 1.1, 14), mat.dark(), [s * TX * .4, y, -.86]); arm.rotation.z = Math.PI / 2; st.add(arm, mesh(rbox(.5, .5, .2, .05), mat.dark(), [s * (TX - .1), y, -.8])); });
    st.add(mesh(cyl(.6, .3, 36), mat.rubber('#26343a'), [s * TX, .4, 0]));
    const obj = new T.Group(); st.add(obj); const mg = new T.Group(); [[N_, 'N', -.24], [S_, 'S', .24]].forEach(([c0, ch, y]) => { const t = tex(512, 128, x => { x.fillStyle = c0; x.fillRect(0, 0, 512, 128); x.fillStyle = '#fff'; x.font = '800 100px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 4; i++) x.fillText(ch, 64 + i * 128, 70); }); t.wrapS = T.RepeatWrapping; t.offset.x = .125; const b = mesh(cyl(.44, .48, 40), [new T.MeshStandardMaterial({ map: t, roughness: .3 }), mat.paint(c0), mat.paint(c0)], [0, y, 0]); mg.add(b); }); const ir = mesh(cyl(.44, .96, 40), mat.steel()); obj.add(mg, ir); obj.userData = { mg, ir }; objs.push(obj);
  });
  // 관 벽을 도는 유도 전류 (자석 위·아래)
  for (const s of [1, -1]) { const m = wireMat(new T.MeshStandardMaterial({ color: '#1c3a44', transparent: true, opacity: 1, metalness: .4, roughness: .4 }), 4), o = new T.Group(); [-.13, .13].forEach(y => { const r = new T.Mesh(new T.TorusGeometry(.83, .045, 12, 96), m); r.rotation.x = -Math.PI / 2; r.position.y = y; o.add(r); }); const ar = bigArrow([0, 1, 2, 3, 4, 5, 6].map(i => { const a = Math.PI / 2 - .75 + i / 6 * 1.5; return V(Math.cos(a) * .98, 0, Math.sin(a) * .98); }), .06, .2); o.add(ar); S3.scene.add(o); rings.push({ o, s, cu: current(m), ar }); }
}
const l1 = S3.label('구리관'), l2 = S3.label('플라스틱관'); l1.pos.set(-TX, .12, 1.7); l2.pos.set(TX, .12, 1.7);
const lup = S3.label('위로 붙잡는 힘', 'cur'), upA = arrow3('#ffffff', .07); S3.scene.add(upA);
const lift = () => { d.on = false; d.y = [7.25, 7.25]; d.v = [0, 0]; d.t = [null, null]; d.run = 0; d.hit = [0, 0]; };
$('drop').onclick = () => { lift(); d.on = true; hint(''); }; $('lift').onclick = lift;
seg('what', v => { d.what = v; lift(); }); seg('pipe', v => { d.pipe = v; pipeM.color.set(v === 'cu' ? '#e08a55' : '#cdd4d8'); l1.set(v === 'cu' ? '구리관' : '알루미늄관'); $('d_n1').textContent = l1.e.textContent; lift(); }); seg('slow', v => d.slow = +v);
const tdD = todo($('todoD'));
S3.tick = dt => {
  const h = dt * d.slow, G = 98, vt = d.pipe === 'cu' ? 1.2 : 2; // 길이 1칸 = 10 cm → g = 98칸/s²
  let em = 0;
  if (d.on) { const n = 40, q = h / n; for (let k = 0; k < n; k++) { d.run += q; for (let j = 0; j < 2; j++) { if (d.t[j] !== null) continue; const inP = d.y[j] < H0 + HT + .1 && d.y[j] > H0 - .2, brake = j === 0 && d.what === 'mag' && inP ? G / vt : 0; d.v[j] = brake ? (d.v[j] + G * q) / (1 + brake * q) : d.v[j] + G * q; d.y[j] -= d.v[j] * q; if (d.y[j] <= 1.05) { d.y[j] = 1.05; d.t[j] = d.run; d.v[j] = 0; } } } }
  objs.forEach((o, j) => { o.position.set((j ? 1 : -1) * TX, d.y[j], 0); o.userData.mg.visible = d.what === 'mag'; o.userData.ir.visible = d.what !== 'mag'; });
  if (d.on && d.what === 'mag' && d.t[0] === null && d.y[0] < H0 + HT) em = clamp(d.v[0] / 1.2, 0, 1);
  // 내려오는 N극 아래쪽 벽: 위가 N극이 되는 전류(위에서 볼 때 반시계). 위쪽 벽은 반대. 고리 재질은 반시계가 +
  rings.forEach(({ o, s, cu, ar }) => { o.visible = em > .02; o.position.set(-TX, clamp(d.y[0] + s * .82, H0 + .2, H0 + HT - .2), 0); const q = em * -s; cu.set(q, dt * Math.max(.4, d.slow)); ar.set(-q, dt); }); snd.hum(em * .5, 70); if (d.on) d.t.forEach((t, j) => { if (t !== null && !d.hit[j]) { d.hit[j] = 1; snd.metal(); } });
  lup.on = em > .3; upA.visible = false; if (em > .3) { upA.set(V(-TX - 1.15, d.y[0] - .5, .3), V(0, 1, 0), 1.2); lup.pos.set(-TX - 1.15, d.y[0] - .8, .3); }
  const f = t => t === null ? (d.on ? d.run.toFixed(2) + '초' : '-') : t.toFixed(2) + '초'; html($('d_1'), f(d.t[0])); html($('d_2'), f(d.t[1]));
  const nm = d.pipe === 'cu' ? '구리관' : '알루미늄관';
  if (!d.on) { html($('say'), d.what === 'mag' ? '같은 자석을 두 관에 동시에 떨어뜨리면 어느 쪽이 먼저 떨어질까요?' : '자석이 아닌 금속 토막이면 결과가 어떻게 바뀔까요?'); html($('why'), '<li>안이 보이도록 관 앞을 잘라 놓고 그렸어요. 실제 관은 막혀 있어요.</li>'); }
  else if (d.what === 'mag') { html($('say'), d.t[0] === null ? `${nm} 속 자석은 천천히 내려오고 있어요.` : `${nm}에서 ${(d.t[0] / d.t[1]).toFixed(0)}배 더 오래 걸렸어요.`); html($('why'), `<li>자석이 내려오면 ${nm} 벽을 지나는 <b class="f">자기력선이 변해요.</b></li><li>그래서 관 벽을 빙 도는 <b class="c">유도 전류</b>가 흘러요.</li><li>이 전류가 아래에서는 밀어내고 위에서는 끌어당겨 자석을 <b>붙잡아요.</b></li><li>플라스틱에는 전류가 흐르지 못해 그냥 떨어져요.</li>`); }
  else { html($('say'), d.t[0] === null || d.t[1] === null ? '떨어지는 중이에요.' : '두 관에서 똑같이 떨어졌어요.'); html($('why'), '<li>알루미늄 토막은 자석이 아니라서 관을 지나는 <b class="f">자기력선이 생기지 않아요.</b></li><li>변화가 없으니 <b class="c">유도 전류도, 붙잡는 힘도</b> 없어요.</li>'); }
  if (d.on && d.t[0] !== null && d.t[1] !== null) tdD.ok(d.what === 'mag' ? 'mag' : 'iron');
};

/* ---------- 탭·키보드 ---------- */
const ST = { coil: [S1, '자석을 잡고 코일 속으로 움직여 보세요'], gen: [S2, '초록 손잡이를 잡고 돌려 보세요'], drop: [S3, ''] };
function go(t) { document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); document.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== t); $('scopeBox').hidden = $('fx').hidden = t === 'drop'; sc.clear(); html($('why'), ''); c.key = null; c.last = null; c.still = 99; snd.hum(0); bench.show(ST[t][0]); hint(ST[t][1]); history.replaceState(null, '', '#t-' + t); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
level(() => {});
bench.cv.addEventListener('keydown', e => { const s = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!s) return; e.preventDefault(); if (bench.stage === S1) { stopAuto(); demo = null; c.tx = clamp(c.tx + s * .5, -RANGE, RANGE); } if (bench.stage === S2) { if (g.mode !== 'hand') setMode('hand'); g.w = clamp(g.w - s * 1.5, -9, 9); } hint(''); });
chrome(app, bench); go(ST[location.hash.slice(3)] ? location.hash.slice(3) : 'coil');
if (bench.stage === S1 && !matchMedia('(prefers-reduced-motion:reduce)').matches) { demo = { t: 0 }; hint(''); bench.intro([-3.6, 2.9, 4.6], [-.4, 2.05, .4], 4.2); }
window.__lab = { S1, S2, S3, bench, c, g, d };
