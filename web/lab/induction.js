// 전자기 유도 실험실: 1 자석과 코일 · 2 손발전기 · 3 구리관 낙하
import { merge, T, $, V, clamp, mat, mesh, rbox, cyl, curve, tube, tex, letterTex, createBench, onPlane, flow, arrow3, scope, seg, html, chrome, todo } from './bench.js';
const app = $('app'), bench = createBench(app), N_ = '#d23b2e', S_ = '#2a5db0', FLUX = '#0b7a72', CUR = '#a86c00';
const X = V(1, 0, 0), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const sc = scope($('scope'), [{ name: '코일을 지나는\n자기력선', short: '자기력선', color: FLUX }, { name: '유도 전류', color: CUR }]);
let hintT = 0; const hint = t => { $('hint').textContent = t; $('hint').classList.toggle('off', !t); };

/* 막대자석: 글자가 네 면에 있는 두 토막 */
function barMagnet(L, w) {
  const g = new T.Group(), half = (ch, c, s) => { const m = letterTex(ch, c), side = new T.MeshStandardMaterial({ map: m, roughness: .32, metalness: .05 }), end = mat.paint(c, .32); const b = mesh(new T.BoxGeometry(L / 2, w, w), [end, end, side, side, side, side]); b.position.x = s * L / 4; return b; };
  g.add(half('N', N_, 1), half('S', S_, -1)); const cap = mat.steel(); [-1, 1].forEach(s => g.add(mesh(new T.BoxGeometry(.03, w * 1.005, w * 1.005), cap, [s * L / 2, 0, 0]))); return g;
}

/* ================= 1. 자석과 코일 ================= */
const S1 = bench.newStage({ target: [0, 1.55, .5], dir: [.16, .42, 1], size: [10.9, 6.6], az: 1.1 });
const Y = 2.05, CR = 1.02, CL = 2.5, ML = 2.8, MW = .74, RANGE = 4.6;
const c = { x: -3.9, tx: -3.9, v: 0, pol: 1, rot: 0, rotT: 0, i: 0, nd: 0, ndv: 0, turns: 16, mg: 1, wind: 1, auto: false, ph: 0, still: 0, last: null };
{ // 받침대와 레일
  const st = S1.scene;
  st.add(mesh(rbox(11, .26, 2.5, .1), mat.wood(), [0, .13, 0]));
  const acr = mat.glass('#e8f6f5', .42);
  [-1, 1].forEach(s => { st.add(mesh(rbox(.16, 1.42, .9, .05), mat.dark(), [s * 5.15, .95, 0])); st.add(mesh(cyl(.2, .12, 28), mat.brass(), [s * 5.15, 1.7, 0])); });
  [-.17, .17].forEach(z => { const r = mesh(cyl(.045, 10.3, 14), mat.steel(), [0, 1.6, z]); r.rotation.z = Math.PI / 2; st.add(r); });
  // 코일 틀: 투명 원통과 양쪽 원판
  const bob = mesh(cyl(CR - .05, CL + .1, 64, CR - .05, true), acr, [0, Y, 0], false); bob.rotation.z = Math.PI / 2; bob.renderOrder = 2; st.add(bob);
  [-1, 1].forEach(s => { const sh = new T.Shape(); sh.absarc(0, 0, 1.36, 0, Math.PI * 2); const ho = new T.Path(); ho.absarc(0, 0, CR - .06, 0, Math.PI * 2); sh.holes.push(ho); const d = mesh(new T.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 56 }), mat.paint('#f3f5f4', .3), [s * (CL / 2 + .1) - .05, Y, 0]); d.rotation.y = Math.PI / 2; st.add(d); st.add(mesh(rbox(.16, .62, 1.5, .04), mat.paint('#f3f5f4', .3), [s * (CL / 2 + .1), .54, 0])); });
}
const mag = new T.Group(), car = new T.Group(); mag.position.y = Y; S1.scene.add(mag);
const bars = [barMagnet(ML, MW), barMagnet(ML, MW)]; bars.forEach(b => mag.add(b));
const carr = mesh(rbox(.9, .1, .56, .03), mat.dark(), [0, 1.66, 0]); S1.scene.add(carr);
function setMag() { bars[1].visible = c.mg > 1; if (c.mg > 1) { bars[0].scale.set(1, .62, 1); bars[1].scale.set(1, .62, 1); bars[0].position.y = MW * .31 + .012; bars[1].position.y = -MW * .31 - .012; } else { bars[0].scale.set(1, 1, 1); bars[0].position.y = 0; } }
setMag();

/* 자기력선: 두 극(점 자하)에서 나오는 선을 직접 계산. 같은 양의 자기력선마다 하나씩이라, 코일을 지나는 줄 수가 자기 선속에 비례해요. */
const PL = ML / 2 - .12, RINGS = 10, AZ = 7, lines = [];
{
  const onM = mat.flat('#0f8f86', .95), offM = mat.flat('#4f8d89', .42), step = .07;
  for (let k = 0; k < RINGS; k++) {
    const th = Math.acos(1 - 2 * (k + .5) / RINGS); let p = [PL + .16 * Math.cos(th), .16 * Math.sin(th)], pts = [p.slice()];
    const B = (x, r) => { const a = x - PL, b = x + PL, A = Math.pow(a * a + r * r, 1.5), D = Math.pow(b * b + r * r, 1.5), bx = a / A - b / D, br = r / A - r / D, m = Math.hypot(bx, br) || 1; return [bx / m, br / m]; };
    for (let i = 0; i < 1500; i++) { const f = B(p[0], p[1]), h = B(p[0] + f[0] * step / 2, p[1] + f[1] * step / 2); p = [p[0] + h[0] * step, p[1] + h[1] * step]; pts.push(p.slice()); if (Math.hypot(p[0] + PL, p[1]) < .16 || Math.abs(p[0]) > 7.5 || p[1] > 3.4) break; }
    const closed = Math.hypot(p[0] + PL, p[1]) < .3;
    if (!closed) { const mir = pts.slice().reverse().map(q => [-q[0], q[1]]); lines.push({ prof: pts, prof2: mir }); } else lines.push({ prof: pts });
    const L = lines[lines.length - 1]; const geos = [];
    const seen = q => q.filter(a => !(Math.abs(a[0]) < ML / 2 && a[1] < MW * .7));
    for (let a = 0; a < AZ; a++) { const an = (a + .5) / AZ * Math.PI * 2; [L.prof, L.prof2].forEach(q => { if (!q) return; const s = seen(q).filter((_, i, A) => i % 6 === 0 || i === A.length - 1); if (s.length < 3) return; const cv = curve(s.map(o => V(o[0], o[1] * Math.cos(an), o[1] * Math.sin(an)))), pt = cv.getPointAt(.5), tg = cv.getTangentAt(.5), h = new T.ConeGeometry(.065, .2, 8); h.applyMatrix4(new T.Matrix4().compose(pt, new T.Quaternion().setFromUnitVectors(V(0, 1, 0), tg), V(1, 1, 1))); geos.push(tube(cv, .02, Math.min(80, s.length * 2), 5), h); }); }
    L.g = new T.Mesh(merge(geos), offM); mag.add(L.g);
  }
  c.lineMat = (x0) => { // 코일 가운데 단면(자석 좌표 x0)을 지나는 줄 수
    let net = 0; const xr = x0 * c.pol, R = CR;
    for (const L of lines) { let n = Math.abs(xr) < PL ? 1 : 0; [L.prof, L.prof2].forEach(q => { if (!q) return; for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i]; if ((a[0] - xr) * (b[0] - xr) <= 0 && a[0] !== b[0] && (a[1] + b[1]) / 2 < R) n += b[0] > a[0] ? 1 : -1; } }); const on = n !== 0; if (L.on !== on) { L.on = on; L.g.material = on ? onM : offM; } net += Math.max(0, n); }
    return net * AZ;
  };
}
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
  const dm = mesh(new T.PlaneGeometry(1.98, 1.134), new T.MeshStandardMaterial({ map: dial, roughness: .8 }), [0, .06, .137], false); face.add(dm);
  needle = new T.Group(); needle.position.set(0, -.53, .16); const nb = mesh(new T.BoxGeometry(.024, .92, .012), mat.flat('#d0261a'), [0, .46, 0], false); needle.add(nb); face.add(needle); face.add(mesh(cyl(.09, .06, 24), mat.dark(), [0, -.53, .17]).rotateX(Math.PI / 2));
  const gl = new T.Mesh(new T.PlaneGeometry(2.02, 1.18), mat.glass('#ffffff', .1)); gl.position.set(0, .05, .2); face.add(gl);
  [-1, 1].forEach(s => { galv.add(mesh(cyl(.13, .12, 24), mat.rubber(s < 0 ? '#26343a' : '#c5352a'), [s * 1.02, .1, .68])); galv.add(mesh(cyl(.07, .2, 20), mat.brass(), [s * 1.02, .2, .68])); });
}
function buildCoil() {
  if (coilG) { S1.scene.remove(coilG); coilG.traverse(o => o.geometry?.dispose()); }
  coilG = new T.Group(); S1.scene.add(coilG);
  const n = c.turns, R = CR + .07, wr = Math.min(.062, CL / n / 2 * .92), pts = [], per = 20;
  for (let i = 0; i <= n * per; i++) { const a = i / per * Math.PI * 2 * c.wind + Math.PI / 2, x = -CL / 2 + CL * i / (n * per); pts.push(V(x, Y + Math.cos(a) * R, Math.sin(a) * R)); } // 시작·끝은 앞쪽(z+)
  const s0 = pts[0], s1 = pts[pts.length - 1];
  const hel = new T.Mesh(tube(curve(pts), wr, n * 40, 9), mat.copper()); hel.castShadow = hel.receiveShadow = true; coilG.add(hel);
  const tl = V(-1.02, .46, GP.z + .68), tr = V(1.02, .46, GP.z + .68);
  const la = [tl, V(-1.5, .75, GP.z + .7), V(-2.05, .5, GP.z - .2), V(-1.9, .52, 1.7), V(-1.45, 1.3, 1.35), V(-1.28, Y - .3, R + .1), s0], lb = [s1, V(1.28, Y - .3, R + .1), V(1.45, 1.3, 1.35), V(1.9, .52, 1.7), V(2.05, .5, GP.z - .2), V(1.5, .75, GP.z + .7), tr];
  [[la, '#26343a'], [lb, '#c5352a']].forEach(([p, col]) => { const m = new T.Mesh(tube(curve(p), .055, 70, 9), mat.rubber(col)); m.castShadow = true; coilG.add(m); });
  const all = curve(la).getSpacedPoints(50).concat(pts.filter((_, i) => i % 2 === 0).slice(1), curve(lb).getSpacedPoints(50));
  flowC = flow(curve(all), 10 + n * 2, .13); coilG.add(flowC);
}
buildCoil();
const lN = S1.label('', 'n'), lS = S1.label('', 's'), lF = S1.label('', ''), fArr = arrow3('#16313a', .07); lN.pos.set(1.35, Y + 1.75, 0); lS.pos.set(-1.35, Y + 1.75, 0); S1.scene.add(fArr);

// 끌기
const grab = new T.Mesh(new T.BoxGeometry(ML + .6, 1.7, 1.5), new T.MeshBasicMaterial({ visible: false })); mag.add(grab); grab.visible = true; grab.material.visible = true; grab.material.transparent = true; grab.material.opacity = 0; grab.material.depthWrite = false;
let gx = 0; const railX = r => { const n = bench.cam.position.clone().sub(mag.position); n.x = 0; n.normalize(); const p = onPlane(r, n, V(0, Y, 0)); return p ? p.x : null; };
S1.drag(grab, { start(r) { const x = railX(r); gx = x === null ? 0 : c.x - x; stopAuto(); hint(''); }, move(r) { const x = railX(r); if (x !== null) c.tx = clamp(x + gx, -RANGE, RANGE); } });
function stopAuto() { if (!c.auto) return; c.auto = false; $('auto').setAttribute('aria-pressed', false); $('auto').textContent = '자동으로 왕복'; $('spdBox').hidden = true; }
$('auto').onclick = () => { if (c.auto) { stopAuto(); c.tx = c.x; return; } c.auto = true; c.ph = Math.acos(clamp(-c.x / 4.4, -1, 1)); $('auto').textContent = '왕복 멈추기'; $('auto').setAttribute('aria-pressed', true); $('spdBox').hidden = false; hint(''); };
$('spd').oninput = () => $('spdv').textContent = ['', '아주 느리게', '아주 느리게', '느리게', '보통', '보통', '보통', '빠르게', '빠르게', '아주 빠르게', '아주 빠르게'][+$('spd').value]; $('spd').oninput();
$('flip').onclick = () => { c.rotT += Math.PI; c.flipping = true; };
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
    html($('why'), `<li>코일을 지나는 <b class="f">자기력선이 늘어나요.</b></li><li>코일은 이 변화를 막으려고 ${side < 0 ? '왼쪽' : '오른쪽'} 끝이 <b class="${cls}">${sm}극</b>이 돼요. 그래서 다가오는 자석을 <b>밀어내요.</b></li><li>이렇게 되도록 <b class="c">유도 전류</b>가 흘러 바늘이 <b>${dirW(nd)}</b>으로 움직여요.</li>`); }
  else { const op = near === 'N' ? 'S' : 'N'; html($('say'), `자석의 <span class="${cls}">${near}극</span>이 코일에서 멀어져요.`);
    html($('why'), `<li>코일을 지나는 <b class="f">자기력선이 줄어들어요.</b></li><li>코일은 이 변화를 막으려고 ${side < 0 ? '왼쪽' : '오른쪽'} 끝이 <b class="${op.toLowerCase()}">${op}극</b>이 돼요. 그래서 멀어지는 자석을 <b>끌어당겨요.</b></li><li>이렇게 되도록 <b class="c">유도 전류</b>가 흘러 바늘이 <b>${dirW(nd)}</b>으로 움직여요.</li>`); }
}
S1.tick = (dt, now) => {
  if (c.auto) { const w = .35 + +$('spd').value * .32; c.ph += dt * w; c.tx = -4.4 * Math.cos(c.ph); }
  const px = c.x, pr = c.rot; c.x = c.auto ? c.tx : damp(c.x, c.tx, 16, dt); c.rot = damp(c.rot, c.rotT, 7, dt); if (Math.abs(c.rot - c.rotT) < .01) { c.rot = c.rotT; c.flipping = false; }
  const cosv = Math.cos(c.rot); c.pol = cosv >= 0 ? 1 : -1;
  // 자석을 코일 속에서 뒤집을 수는 없으니 밖으로 살짝 빼 줘요
  if (c.flipping && Math.abs(c.x) < 3.3 && !c.auto) c.tx = (c.x < 0 ? -1 : 1) * 3.6;
  const F = p => flux(p) * c.mg, vF = c.flipping ? 0 : (F(c.x) - F(px)) * c.pol / Math.max(dt, .001);
  const iT = clamp(-vF * c.turns / 16 / 2.6, -2, 2); c.i = damp(c.i, iT, 26, dt); if (Math.abs(c.i) < .002) c.i = 0;
  mag.position.x = c.x; mag.rotation.y = -c.rot; mag.position.y = Y + Math.sin(Math.min(1, Math.abs(c.rot - c.rotT) / Math.PI) * Math.PI) * 1.1; carr.position.x = c.x;
  // 바늘: 용수철과 감쇠
  const tgt = clamp(c.i * c.wind, -1.08, 1.08); c.ndv += ((tgt - c.nd) * 190 - c.ndv * 19) * dt; c.nd += c.ndv * dt; needle.rotation.z = -c.nd * .28 * Math.PI;
  flowC.update(clamp(c.i * c.wind, -1, 1), dt);
  const n = c.lineMat(-c.x); html($('c_f'), `<span class="f" style="color:${FLUX}">${n * c.mg}</span>줄`);
  const a = Math.abs(c.i); html($('c_i'), a < .05 ? '0' : `${dirW(c.i * c.wind)} ${a < .35 ? '약하게' : a < .8 ? '보통' : '세게'}`);
  const pole = a > .1; lN.on = lS.on = pole; if (pole) { lN.set('N극이 돼요'); lS.set('S극이 돼요'); lN.pos.x = c.i > 0 ? 1.35 : -1.35; lS.pos.x = -lN.pos.x; }
  const out = Math.abs(c.x) > 2.2 && a > .1, fs = -Math.sign(c.x - px); lF.on = out; fArr.visible = false;
  if (out) { const st = V(c.x, Y + .95, 0); fArr.set(st, V(fs, 0, 0), .5 + Math.min(1, a) * 1.1); lF.set((fs > 0) === (c.x > 0) ? '밀어내는 힘' : '끌어당기는 힘'); lF.pos.set(c.x, Y + 1.35, 0); }
  const dF = Math.abs(F(c.x)) - Math.abs(F(px)); sayC(dF, c.i);
  sc.push(dt, F(c.x) * c.pol / FMAX / 2.05 * (c.mg > 1 ? 1 : 1), c.i / 1.5 * c.wind); sc.draw();
  if (Math.abs(c.x) < .7 && a < .03 && c.last) { c.st = (c.st || 0) + dt; if (c.st > 1) tdC.ok('stop'); } else c.st = 0;
  if (Math.abs(c.nd) > .97) tdC.ok('fast');
  if (a > .15 && dF > 0) { saw[(c.x < 0) === (c.pol > 0) ? 'N' : 'S'] = 1; if (saw.N && saw.S) tdC.ok('rev'); }
};

/* ================= 2. 손발전기 ================= */
const S2 = bench.newStage({ target: [.35, 2.15, .6], dir: [.42, .42, 1], size: [10, 7.6], az: .95 });
const g = { a: .35, w: 0, i: 0, mg: 1, motor: false, hand: null, load: 0, bright: 0 }, GY = 2.55, GW = 1.18, GL = 1.55;
const rotor = new T.Group(); rotor.position.set(0, GY, -.6); S2.scene.add(rotor);
let bulbM, bulbL, filM, flowR, flowE, onL = [], halo;
{
  const st = S2.scene; st.add(mesh(rbox(9.6, .26, 6.4, .1), mat.wood(), [.2, .13, .3]));
  // 자석: 안쪽이 오목한 극
  const pole = (ch, col, s) => { const g0 = new T.Group(), sh = new T.Shape(); sh.moveTo(-2.75, -1.7); sh.lineTo(-2.75, 1.7); sh.lineTo(-1.15, 1.7); sh.absarc(0, 0, 2.05, Math.PI - .98, Math.PI + .98, false); sh.lineTo(-1.15, -1.7); sh.lineTo(-2.75, -1.7); const m = mesh(new T.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3, curveSegments: 32 }), mat.paint(col, .34), [0, 0, -1.5]); g0.add(m);
    const d = mesh(new T.PlaneGeometry(.75, .75), new T.MeshBasicMaterial({ map: tex(256, 256, x => { x.clearRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.font = '800 210px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 128, 140); }), transparent: true, toneMapped: false }), [-2.3, .05, 1.56], false, false); g0.add(d);
    if (s > 0) { g0.children[0].scale.x = -1; g0.children[0].material.side = T.DoubleSide; d.position.x = 2.3; } g0.position.set(0, GY, -.6); st.add(g0); };
  pole('N', N_, -1); pole('S', S_, 1);
  [-1, 1].forEach(s => st.add(mesh(rbox(1.5, .62, 2.8, .05), mat.dark(), [s * 2, .55, -.6])));
  // 회전축과 코일
  const ax = mesh(cyl(.07, 6.1, 20), mat.steel(), [0, 0, .75]); ax.rotation.x = Math.PI / 2; rotor.add(ax);
  const cop = mat.copper(), rect = (w, l, z0 = 0) => { const p = []; const r = .16, W = w, L = l; const add = (x, z) => p.push(V(0, x, z + z0)); add(W, -L + r); add(W, 0); add(W, L - r); add(W - r, L); add(0.16, L); return p; };
  for (let k = 0; k < 5; k++) { const o = (k - 2) * .1, w = GW, l = GL, P = [[o, w, -l + .2], [o, w, l - .2], [o, w - .2, l], [o, -w + .2, l], [o, -w, l - .2], [o, -w, -l + .2], [o, -w + .2, -l], [o, w - .2, -l]].map(p => V(...p)); const q = []; for (let i = 0; i < 8; i++) { const a = P[i], b = P[(i + 1) % 8], n = i % 2 ? 3 : 10; for (let j = 0; j < n; j++) q.push(a.clone().lerp(b, j / n)); } rotor.add(mesh(tube(curve(q, .5, true), .05, 160, 8, true), cop)); }
  [-1, 1].forEach(s => rotor.add(mesh(rbox(.34, .2, 2 * GL - .3, .04), mat.paint('#f3f5f4', .4), [0, s * (GW - .17), 0]))); rotor.add(mesh(rbox(.2, 2 * GW - .3, .22, .04), mat.paint('#f3f5f4', .4), [0, 0, -.7]), mesh(rbox(.2, 2 * GW - .3, .22, .04), mat.paint('#f3f5f4', .4), [0, 0, .7]));
  // 집전 고리 두 개
  [1.98, 2.36].forEach(z => { const r = mesh(new T.TorusGeometry(.27, .075, 14, 40), mat.brass(), [0, 0, z]); rotor.add(r); const h = mesh(cyl(.24, .16, 28), mat.rubber('#16313a'), [0, 0, z]); h.rotation.x = Math.PI / 2; rotor.add(h); });
  rotor.add(mesh(tube(curve([[.0, .2, GL], [.12, .22, GL + .2], [.14, .24, 1.98]]), .035, 20, 7), cop), mesh(tube(curve([[0, -.2, GL], [-.12, -.18, GL + .3], [-.14, -.24, 2.36]]), .035, 20, 7), cop));
  // 손잡이
  const wheel = new T.Group(); wheel.position.z = 3.35; rotor.add(wheel); wheel.add(mesh(new T.TorusGeometry(1.02, .1, 16, 64), mat.steel())); for (let k = 0; k < 3; k++) { const s = mesh(cyl(.055, 1.95, 14), mat.steel()); s.rotation.z = k * Math.PI / 3; wheel.add(s); } wheel.add(mesh(cyl(.2, .26, 28), mat.dark()).rotateX(Math.PI / 2));
  const kn = mesh(new T.CapsuleGeometry(.17, .52, 8, 24), mat.paint('#0b6e57', .3), [0, 1.02, .5]); kn.rotation.x = Math.PI / 2; wheel.add(kn);
  const hit = new T.Mesh(cyl(1.55, .9, 24), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.rotation.x = Math.PI / 2; hit.position.z = .2; wheel.add(hit); g.hit = hit;
  // 축 받침
  [[-3.0], [2.2]].forEach(([z]) => { const zz = z; st.add(mesh(rbox(.34, GY - .1, .24, .05), mat.dark(), [0, GY / 2 + .1, zz])); const b = mesh(cyl(.24, .3, 28), mat.steel(), [0, GY, zz]); b.rotation.x = Math.PI / 2; st.add(b); });
  // 솔과 전선, 전구
  const zr = [1.38, 1.76]; zr.forEach((z, k) => { st.add(mesh(rbox(.09, .5, .12, .02), mat.brass(), [.33, GY - .16, z]), mesh(rbox(.18, 1.9, .16, .04), mat.paint('#f3f5f4', .4), [.52, 1.2, z])); });
  const BP = V(3.15, .26, 2.45); st.add(mesh(cyl(.72, .22, 44, .66), mat.dark(), [BP.x, .37, BP.z]), mesh(cyl(.27, .52, 32), mat.brass(), [BP.x, .72, BP.z]));
  for (let k = 0; k < 4; k++) { const r = mesh(new T.TorusGeometry(.275, .03, 8, 36), mat.brass(), [BP.x, .56 + k * .11, BP.z]); r.rotation.x = Math.PI / 2; st.add(r); }
  const prof = [[.24, 0], [.27, .14], [.42, .42], [.62, .78], [.66, 1.08], [.55, 1.38], [.32, 1.58], [0, 1.64]].map(p => new T.Vector2(...p)); bulbM = mat.glass('#fff7dd', .3); bulbM.emissive = new T.Color('#ffc545'); bulbM.emissiveIntensity = 0; const bl = new T.Mesh(new T.LatheGeometry(new T.CatmullRomCurve3(prof.map(p => V(p.x, p.y, 0))).getPoints(40).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 48), bulbM); bl.position.set(BP.x, .96, BP.z); bl.renderOrder = 3; st.add(bl);
  filM = new T.MeshBasicMaterial({ color: '#5a4636', toneMapped: false }); const fil = []; for (let k = 0; k <= 60; k++) fil.push(V(BP.x - .2 + .4 * k / 60, 1.95 + Math.sin(k * .9) * .05, BP.z + Math.cos(k * .9) * .05)); st.add(new T.Mesh(tube(curve(fil), .018, 180, 6), filM)); [-1, 1].forEach(s => st.add(mesh(cyl(.016, 1, 8), mat.steel(), [BP.x + s * .2, 1.45, BP.z])));
  bulbL = new T.PointLight('#ffcf6b', 0, 9, 1.6); bulbL.position.set(BP.x, 2, BP.z); st.add(bulbL);
  halo = new T.Sprite(new T.SpriteMaterial({ map: tex(256, 256, x => { const r = x.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,240,190,1)'); r.addColorStop(.35, 'rgba(255,205,90,.38)'); r.addColorStop(1, 'rgba(255,200,80,0)'); x.fillStyle = r; x.fillRect(0, 0, 256, 256); }), transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); halo.position.set(BP.x, 2, BP.z); halo.scale.setScalar(3.4); st.add(halo);
  const w1 = [[.4, GY - .42, 1.38], [.62, 1.1, 1.38], [.85, .34, 1.45], [1.8, .32, 1.3], [2.5, .34, 1.9], [BP.x - .5, .42, BP.z - .3]], w2 = [[BP.x - .5, .42, BP.z + .3], [2.2, .32, 2.95], [1.4, .32, 2.7], [.85, .34, 1.95], [.62, 1.1, 1.76], [.4, GY - .42, 1.76]];
  st.add(mesh(tube(curve(w1), .05, 80, 8), mat.rubber('#c5352a')), mesh(tube(curve(w2), .05, 80, 8), mat.rubber('#26343a')));
  const ext = curve(w1).getSpacedPoints(60).concat([V(BP.x, .5, BP.z)], curve(w2).getSpacedPoints(60)); flowE = flow(curve(ext), 13, .1); st.add(flowE);
  // 코일을 도는 전류. 진행 방향 = 법선(+x, 각도 0) 기준 오른손 방향: y→z
  const loop = [[0, .2, GL + .03], [0, GW - .15, GL + .03], [0, GW + .02, GL - .15], [0, GW + .02, 0], [0, GW + .02, -GL + .15], [0, GW - .15, -GL - .03], [0, 0, -GL - .03], [0, -GW + .15, -GL - .03], [0, -GW - .02, -GL + .15], [0, -GW - .02, 0], [0, -GW - .02, GL - .15], [0, -GW + .15, GL + .03], [0, -.2, GL + .03]].reverse();
  flowR = flow(curve(loop), 16, .1); rotor.add(flowR);
  // 자기력선: N(왼쪽)에서 S(오른쪽)로 곧게
  const on = mat.flat('#0f8f86', .95), off = mat.flat('#6f9693', .32); for (let iy = 0; iy < 7; iy++) for (let iz = 0; iz < 4; iz++) { const y = (iy - 3) * .36, z = (iz - 1.5) * .78, e = Math.sqrt(Math.max(.1, 2.05 * 2.05 - y * y)) - .03, q = new T.Group(); const l = new T.Mesh(cyl(.018, 2 * e, 6), off); l.rotation.z = Math.PI / 2; q.add(l); [-.62, .62].forEach(f => { const h = new T.Mesh(new T.ConeGeometry(.065, .2, 8), off); h.rotation.z = -Math.PI / 2; h.position.x = f * e; q.add(h); }); q.position.set(0, GY + y, z - .6); st.add(q); onL.push({ q, y, set(v) { if (this.v !== v) { this.v = v; q.children.forEach(o => o.material = v ? on : off); } } }); }
}
const planeA = r => { const p = onPlane(r, V(0, 0, 1), V(0, GY, 2.9)); return p ? Math.atan2(p.y - GY, p.x) : null; };
S2.drag(g.hit, { off: () => false, start(r) { const a = planeA(r); g.hand = { p: a, tgt: g.a }; if (g.motor) { $('drive').querySelector('[data-v=hand]').click(); } hint(''); }, move(r) { const a = planeA(r); if (a === null || !g.hand) return; let d = a - g.hand.p; d = Math.atan2(Math.sin(d), Math.cos(d)); g.hand.p = a; g.hand.tgt += d; }, end() { g.hand = null; } });
seg('drive', v => { g.motor = v === 'motor'; $('rpmBox').hidden = !g.motor; $('angBox').hidden = g.motor; hint(''); }); seg('gmg', v => g.mg = +v);
const rpmS = () => $('rpmv').textContent = `1초에 ${(+$('rpm').value * .1).toFixed(1)}바퀴`; $('rpm').oninput = rpmS; rpmS();
$('ang').oninput = () => { g.w = 0; g.set = +$('ang').value * Math.PI / 180; hint(''); };
const tdG = todo($('todoG'));
S2.tick = dt => {
  const pa = g.a;
  if (g.motor) { g.w = damp(g.w, +$('rpm').value * .1 * Math.PI * 2, 3, dt); g.a += g.w * dt; }
  else if (g.hand) { const na = damp(g.a, g.hand.tgt, 18, dt); g.w = damp(g.w, (na - g.a) / Math.max(dt, .001), 14, dt); g.a = na; }
  else if (g.set !== undefined) { const na = damp(g.a, g.set, 12, dt); g.w = (na - g.a) / Math.max(dt, .001); g.a = na; if (Math.abs(g.a - g.set) < .003) { g.set = undefined; g.w = 0; } }
  else { g.w *= Math.exp(-dt * (.5 + 1.1 * Math.min(1, Math.abs(g.i)))); if (Math.abs(g.w) < .05) g.w = 0; g.a += g.w * dt; }
  if (g.hand || g.motor) g.set = undefined;
  if (!g.motor && !g.hand && g.set === undefined || g.motor) { const k = Math.floor(g.a / (2 * Math.PI)); if (k) { g.a -= k * 2 * Math.PI; if (g.hand) g.hand.tgt -= k * 2 * Math.PI; } }
  rotor.rotation.z = g.a; const ph = Math.cos(g.a), emf = Math.sin(g.a) * g.w * g.mg / 6.2; g.i = damp(g.i, emf, 40, dt); if (Math.abs(g.i) < .004) g.i = 0;
  const a = Math.abs(g.i); g.bright = damp(g.bright, clamp(a * a * 1.5, 0, 1.5), a * a * 1.5 > g.bright ? 16 : 7, dt); const B = g.bright;
  bulbM.emissiveIntensity = B * 1.6; bulbM.opacity = .3 + Math.min(.45, B * .5); bulbL.intensity = B * 26; halo.material.opacity = Math.min(.95, B * 1.1); filM.color.set('#5a4636').lerp(new T.Color('#fff3c4'), Math.min(1, B * 3));
  flowR.update(clamp(g.i, -1, 1), dt); flowE.update(clamp(g.i, -1, 1), dt);
  let n = 0; onL.forEach(l => { const v = Math.abs(l.y) < GW * Math.abs(ph) - .001; l.set(v); if (v) n++; });
  html($('g_f'), `<span style="color:${FLUX}">${n}</span>줄 / 28줄`); html($('g_w'), Math.abs(g.w) < .06 ? '멈춤' : `1초에 ${(Math.abs(g.w) / 2 / Math.PI).toFixed(1)}바퀴`); html($('g_i'), a < .04 ? '0' : g.i > 0 ? '한쪽으로' : '반대쪽으로'); html($('g_b'), B < .02 ? '꺼짐' : B < .25 ? '희미해요' : B < .8 ? '밝아요' : '아주 밝아요');
  const deg = ((g.a * 180 / Math.PI) % 360 + 360) % 360; if (document.activeElement !== $('ang') || g.hand) $('ang').value = deg; $('angv').textContent = Math.round(deg) + '°';
  const mv = Math.abs(g.w) > .25;
  if (!mv) { html($('say'), n >= 26 ? '코일이 자기력선을 정면으로 받고 멈춰 있어요.' : '손잡이를 잡고 원을 그리듯 돌려 보세요.'); html($('why'), n >= 26 ? '<li>코일을 지나는 <b class="f">자기력선이 가장 많아요.</b></li><li>하지만 수가 변하지 않으니 <b class="c">전류는 흐르지 않고</b> 전구도 꺼져 있어요.</li>' : '<li>코일이 돌면 코일을 지나는 <b class="f">자기력선 수가 변해요.</b></li><li>돌리다 손을 놓으면 조금 더 돌다가 멈춰요.</li>'); }
  else { html($('say'), B > .25 ? '운동 에너지가 전기 에너지로, 다시 빛에너지로 바뀌고 있어요.' : '전류가 흐르지만 아직 약해요. 더 빨리 돌려 보세요.'); html($('why'), '<li>코일이 돌면 코일을 지나는 <b class="f">자기력선 수가 늘었다 줄었다</b> 해요.</li><li>그 변화 때문에 <b class="c">유도 전류</b>가 흐르고, 반 바퀴마다 방향이 바뀌어요.</li><li>빨리 돌릴수록 변화가 빨라 전구가 더 밝아요.</li>'); }
  sc.push(dt, ph * .9, g.i); sc.draw();
  if (B > .25) tdG.ok('on'); if (n >= 26 && g.w === 0 && !g.hand) { g.st = (g.st || 0) + dt; if (g.st > .8) tdG.ok('max'); } else g.st = 0;
  if (B > .1 && g.pi && Math.sign(g.pi) !== Math.sign(g.i)) { g.fl = (g.fl || 0) + 1; if (g.fl >= 3) tdG.ok('ac'); } if (g.i) g.pi = g.i;
};

/* ================= 3. 구리관 낙하 ================= */
const S3 = bench.newStage({ target: [0, 3.55, 0], dir: [.1, .16, 1], size: [7.4, 8.6], az: .7, shadow: 9 });
const H0 = .72, HT = 6, TX = 1.45, d = { on: false, slow: 1, what: 'mag', pipe: 'cu', y: [7.25, 7.25], v: [0, 0], t: [null, null], run: 0 };
const objs = []; let pipeM; const rings = [];
{
  const st = S3.scene; st.add(mesh(rbox(6.4, .28, 3, .1), mat.wood(), [0, .14, 0]));
  const post = mesh(cyl(.09, 7.6, 24), mat.steel(), [0, 4, -.95]); st.add(post); st.add(mesh(cyl(.34, .2, 32), mat.dark(), [0, .36, -.95]));
  const gap = 1.5, geo = (r) => new T.CylinderGeometry(r, r, HT, 72, 1, true, gap / 2, Math.PI * 2 - gap); // 앞(+z)이 트여 안이 보여요
  [-1, 1].forEach((s, k) => {
    const G = new T.Group(); G.position.set(s * TX, H0 + HT / 2, 0); st.add(G);
    const m = k ? mat.glass('#cfe6f5', .36) : new T.MeshStandardMaterial({ color: '#e08a55', metalness: .7, roughness: .42 }); if (!k) pipeM = m; m.side = T.DoubleSide;
    const o = mesh(geo(.78), m), inn = mesh(geo(.66), m); G.add(o, inn);
    [1, -1].forEach(e => { const rg = new T.Shape(); rg.absarc(0, 0, .78, -Math.PI / 2 + gap / 2, Math.PI * 1.5 - gap / 2, false); rg.absarc(0, 0, .66, Math.PI * 1.5 - gap / 2, -Math.PI / 2 + gap / 2, true); const c0 = mesh(new T.ExtrudeGeometry(rg, { depth: .001, bevelEnabled: false, curveSegments: 60 }), m, [0, e * HT / 2, 0]); c0.rotation.x = -Math.PI / 2; G.add(c0); });
    [-1, 1].forEach(e => { const a = e * gap / 2; const p = mesh(new T.PlaneGeometry(.12, HT), m, [Math.sin(a) * .72, 0, Math.cos(a) * .72]); p.rotation.y = a - Math.PI / 2 + Math.PI / 2; G.add(p); });
    [H0 + 1.2, H0 + HT - .9].forEach(y => { const arm = mesh(cyl(.07, 1.1, 14), mat.dark(), [s * TX * .4, y, -.86]); arm.rotation.z = Math.PI / 2; st.add(arm, mesh(rbox(.5, .5, .2, .05), mat.dark(), [s * (TX - .1), y, -.8])); });
    st.add(mesh(cyl(.6, .3, 36), mat.rubber('#26343a'), [s * TX, .4, 0]));
    const obj = new T.Group(); st.add(obj); const mg = new T.Group(); [[N_, 'N', -.24], [S_, 'S', .24]].forEach(([c0, ch, y]) => { const t = tex(512, 128, x => { x.fillStyle = c0; x.fillRect(0, 0, 512, 128); x.fillStyle = '#fff'; x.font = '800 100px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 4; i++) x.fillText(ch, 64 + i * 128, 70); }); t.wrapS = T.RepeatWrapping; t.offset.x = .125; const b = mesh(cyl(.44, .48, 40), [new T.MeshStandardMaterial({ map: t, roughness: .3 }), mat.paint(c0), mat.paint(c0)], [0, y, 0]); mg.add(b); }); const ir = mesh(cyl(.44, .96, 40), mat.steel()); obj.add(mg, ir); obj.userData = { mg, ir }; objs.push(obj);
  });
  // 관 벽을 도는 유도 전류 고리 (자석 위·아래)
  for (const s of [1, -1]) { const p = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; p.push(V(Math.cos(a) * .72, 0, Math.sin(a) * .72)); } const f = flow(curve(p), 9, .09); S3.scene.add(f); rings.push({ f, s }); }
}
const l1 = S3.label('구리관'), l2 = S3.label('플라스틱관'); l1.pos.set(-TX, .12, 1.7); l2.pos.set(TX, .12, 1.7);
const lup = S3.label('위로 붙잡는 힘', 'cur'), upA = arrow3('#16313a', .08); S3.scene.add(upA);
const lift = () => { d.on = false; d.y = [7.25, 7.25]; d.v = [0, 0]; d.t = [null, null]; d.run = 0; d.done = false; };
$('drop').onclick = () => { lift(); d.on = true; hint(''); }; $('lift').onclick = lift;
seg('what', v => { d.what = v; lift(); }); seg('pipe', v => { d.pipe = v; pipeM.color.set(v === 'cu' ? '#e08a55' : '#cdd4d8'); l1.set(v === 'cu' ? '구리관' : '알루미늄관'); $('d_n1').textContent = l1.e.textContent; lift(); }); seg('slow', v => d.slow = +v);
const tdD = todo($('todoD'));
S3.tick = dt => {
  const h = dt * d.slow, G = 98, vt = d.pipe === 'cu' ? 1.2 : 2; // 길이 1칸 = 10 cm → g = 98칸/s²
  let em = 0;
  if (d.on) { const n = 40, q = h / n; for (let k = 0; k < n; k++) { d.run += q; for (let j = 0; j < 2; j++) { if (d.t[j] !== null) continue; const inP = d.y[j] < H0 + HT + .1 && d.y[j] > H0 - .2, brake = j === 0 && d.what === 'mag' && inP ? G / vt : 0; d.v[j] = brake ? (d.v[j] + G * q) / (1 + brake * q) : d.v[j] + G * q; d.y[j] -= d.v[j] * q; if (d.y[j] <= 1.05) { d.y[j] = 1.05; d.t[j] = d.run; d.v[j] = 0; } } } }
  objs.forEach((o, j) => { o.position.set((j ? 1 : -1) * TX, d.y[j], 0); o.userData.mg.visible = d.what === 'mag'; o.userData.ir.visible = d.what !== 'mag'; });
  if (d.on && d.what === 'mag' && d.t[0] === null && d.y[0] < H0 + HT) em = clamp(d.v[0] / 1.2, 0, 1);
  // 아래로 내려오는 N극: 아래쪽 벽에는 위가 N극이 되는 전류(위에서 볼 때 반시계), 위쪽 벽은 반대
  rings.forEach(({ f, s }) => { f.position.set(-TX, clamp(d.y[0] + s * .85, H0 + .1, H0 + HT - .1), 0); f.update(em * s, dt * Math.max(.4, d.slow)); });
  lup.on = em > .3; upA.visible = false; if (em > .3) { upA.set(V(-TX - 1.15, d.y[0] - .5, .3), V(0, 1, 0), 1.2); lup.pos.set(-TX - 1.15, d.y[0] - .8, .3); }
  const f = t => t === null ? (d.on ? d.run.toFixed(2) + '초' : '-') : t.toFixed(2) + '초'; html($('d_1'), f(d.t[0])); html($('d_2'), f(d.t[1]));
  const nm = d.pipe === 'cu' ? '구리관' : '알루미늄관';
  if (!d.on) { html($('say'), d.what === 'mag' ? '같은 자석을 두 관에 동시에 떨어뜨리면 어느 쪽이 먼저 떨어질까요?' : '자석이 아닌 금속 토막이면 결과가 어떻게 바뀔까요?'); html($('why'), '<li>안이 보이도록 관 앞을 잘라 놓고 그렸어요. 실제 관은 막혀 있어요.</li>'); }
  else if (d.what === 'mag') { html($('say'), d.t[0] === null ? `${nm} 속 자석은 천천히 내려오고 있어요.` : `${nm}에서 ${(d.t[0] / d.t[1]).toFixed(0)}배 더 오래 걸렸어요.`); html($('why'), `<li>자석이 내려오면 ${nm} 벽을 지나는 <b class="f">자기력선이 변해요.</b></li><li>그래서 관 벽을 빙 도는 <b class="c">유도 전류</b>가 흘러요.</li><li>이 전류가 아래에서는 밀어내고 위에서는 끌어당겨 자석을 <b>붙잡아요.</b></li><li>플라스틱에는 전류가 흐르지 못해 그냥 떨어져요.</li>`); }
  else { html($('say'), d.t[0] === null || d.t[1] === null ? '떨어지는 중이에요.' : '두 관에서 똑같이 떨어졌어요.'); html($('why'), '<li>알루미늄 토막은 자석이 아니라서 관을 지나는 <b class="f">자기력선이 생기지 않아요.</b></li><li>변화가 없으니 <b class="c">유도 전류도, 붙잡는 힘도</b> 없어요.</li>'); }
  if (d.on && d.t[0] !== null && d.t[1] !== null) tdD.ok(d.what === 'mag' ? 'mag' : 'iron');
};

/* ---------- 탭·키보드 ---------- */
const ST = { coil: [S1, '자석을 잡고 좌우로 움직여 보세요'], gen: [S2, '초록 손잡이를 잡고 돌려 보세요'], drop: [S3, ''] };
function go(t) { document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); document.querySelectorAll('[data-p]').forEach(p => p.hidden = p.dataset.p !== t); $('scopeBox').hidden = t === 'drop'; sc.clear(); html($('why'), ''); c.key = null; c.last = null; c.still = 99; bench.show(ST[t][0]); hint(ST[t][1]); history.replaceState(null, '', '#' + t); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.t); };
bench.cv.addEventListener('keydown', e => { const s = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!s) return; e.preventDefault(); if (bench.stage === S1) { stopAuto(); c.tx = clamp(c.tx + s * .5, -RANGE, RANGE); } if (bench.stage === S2) { g.w = clamp(g.w - s * 1.5, -9, 9); } hint(''); });
chrome(app, bench); go(ST[location.hash.slice(1)] ? location.hash.slice(1) : 'coil');
window.__lab = { bench, c, g, d };
