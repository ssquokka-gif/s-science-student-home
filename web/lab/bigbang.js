// 우주 초기 입자 실험실: 빅뱅 → 쿼크·전자 → 양성자·중성자 → 헬륨 원자핵 → 원자 (통합과학1 II-1-01·02)
import { finQ } from './cosmos-q.js';
import { T, $, V, clamp, createBench, chrome, todo, plot, html, snd } from './bench.js';
const app = $('app'), bench = createBench(app), view = bench.view;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
let seed = 11; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R3 = () => V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
const sup = n => `<sup>${String(n).replace('-', '−')}</sup>`;

/* ---------- 장면 ---------- */
const S = bench.newStage({ target: [0, 2.4, 0], dir: [0, .1, 1], size: [11.5, 6.6], az: .9 });
const sc = S.scene, C0 = V(0, 2.4, 0);
sc.children.filter(o => o.geometry && o.geometry.type === 'CircleGeometry').forEach(o => sc.remove(o)); // 바닥 없음: 우주
S.key.castShadow = false; S.key.intensity = 0; sc.environmentIntensity = .25; sc.background = new T.Color('#ffffff');
const core = new T.PointLight('#ffb36b', 40, 30, 1.6); core.position.copy(C0); sc.add(core);
let ext = { x: 4.6, y: 2.5, z: 1.2 }, portrait = false;
const fitExt = () => { const r = view.getBoundingClientRect(), p = r.width / Math.max(1, r.height) < 1.1; ext = p ? { x: 2.1, y: 3.2, z: 1.1 } : { x: 4.6, y: 2.5, z: 1.2 }; S.view.size = p ? [5.4, 8.8] : [11.8, 6.8]; if (p !== portrait) { portrait = p; if (bench.stage) bench.home(); } };
fitExt(); new ResizeObserver(fitExt).observe(view);

const ball = new T.SphereGeometry(1, 20, 14), emi = (c, k = 2.2) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: .35 });
const COL = { up: '#ffa23a', down: '#9b6bff', e: '#2f7bff', p: '#ff3b3b', n: '#9aa5ae' };
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
const gt = glowTex();
const badgeCache = {}; function badge(ch, bg, fg = '#fff') { const k = ch + bg; if (badgeCache[k]) return badgeCache[k]; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fillStyle = bg; x.fill(); x.lineWidth = 7; x.strokeStyle = 'rgba(255,255,255,.9)'; x.stroke(); x.fillStyle = fg; x.font = '800 ' + (ch.length > 1 ? 58 : 84) + 'px "Noto Sans KR",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return badgeCache[k] = new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false }); }
const bU = badge('u', COL.up, '#2b1500'), bD = badge('d', COL.down), bP = badge('p', COL.p), bN = badge('n', COL.n, '#10171c'), bE = badge('−', COL.e);

// 입자 16개(양성자 14 + 중성자 2로 끝나는 표본): 쿼크 48개, 전자 14개. 헬륨 원자핵 1개(양성자 2 + 중성자 2)와 수소 원자핵 12개가 돼요.
const N = 16, HE = [0, 1, 14, 15], FLIPS = [8, 9, 10, 11, 12, 13], fs = i => 2.12 + (i - 8) * .1;
const cells = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) cells.push([c, r]);
const centerCells = [[1, 1], [2, 1], [1, 2], [2, 2]], outer = cells.filter(c => !centerCells.some(q => q[0] === c[0] && q[1] === c[1]));
for (let i = outer.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [outer[i], outer[j]] = [outer[j], outer[i]]; }
const U = []; { let o = 0; for (let i = 0; i < N; i++) { const h = HE.indexOf(i), c = h >= 0 ? centerCells[h] : outer[o++]; U[i] = V((c[0] + .5) / 2 - 1 + (rnd() - .5) * .12, (c[1] + .5) / 2 - 1 + (rnd() - .5) * .12, h >= 0 ? (rnd() - .5) * .1 : (rnd() - .5) * 1.1); } }
const TET = [V(1, 1, 1), V(1, -1, -1), V(-1, 1, -1), V(-1, -1, 1)].map(v => v.multiplyScalar(.17));
const ph = n => Array.from({ length: n }, () => ({ p: [rnd() * 6.3, rnd() * 6.3, rnd() * 6.3], f: [.5 + rnd() * .9, .5 + rnd() * .9, .5 + rnd() * .9] }));
const jit = (o, t, a, out, sp = 1) => out.set(Math.sin(t * o.f[0] * sp + o.p[0]) * a, Math.sin(t * o.f[1] * sp + o.p[1]) * a * .8, Math.sin(t * o.f[2] * sp + o.p[2]) * a * .6);

const nuc = [], quark = [], elec = [], hits = [];
for (let i = 0; i < N; i++) {
  const m = new T.MeshStandardMaterial({ color: COL.n, emissive: COL.n, emissiveIntensity: .6, transparent: true, opacity: .5, roughness: .3, depthWrite: false }), o = new T.Mesh(ball, m); o.renderOrder = 3; sc.add(o); const sy = new T.Sprite(bN); sy.renderOrder = 12; sc.add(sy);
  const h = new T.Mesh(ball, new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); sc.add(h); hits.push(h);
  nuc.push({ o, m, sy, pos: V(0, 0, 0), ph: ph(1)[0], q: [0, 1, 2].map(() => { const q = new T.Sprite(bU); q.renderOrder = 10; sc.add(q); return { m: q, R: R3(), ph: ph(1)[0], pos: V(0, 0, 0) }; }) });
  quark.push(...nuc[i].q);
}
for (let j = 0; j < 14; j++) { const m = new T.Sprite(bE); m.renderOrder = 11; sc.add(m); elec.push({ m, R: R3(), ph: ph(1)[0], tilt: rnd() * 3.1, pos: V(0, 0, 0) }); }
const rings = Array.from({ length: 13 }, (_, k) => { const m = new T.Mesh(new T.TorusGeometry(1, .018, 6, 64), new T.MeshBasicMaterial({ color: '#8fdcff', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; sc.add(m); return m; });
const hazeC = new T.Color(), haze = Array.from({ length: 7 }, () => { const m = new T.Sprite(new T.SpriteMaterial({ map: gt, color: '#ffb066', transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false })); m.position.set((rnd() - .5) * 9, 2.4 + (rnd() - .5) * 4, (rnd() - .5) * 3); m.scale.setScalar(6 + rnd() * 5); sc.add(m); return m; });
const flash = new T.Sprite(new T.SpriteMaterial({ map: gt, color: '#ffffff', transparent: true, blending: T.AdditiveBlending, depthWrite: false })); flash.position.copy(C0); sc.add(flash);
const NP = 36, phot = Array.from({ length: NP }, () => { const m = new T.Mesh(new T.BoxGeometry(1, .04, .04), new T.MeshBasicMaterial({ color: '#ffe36b', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); m.visible = false; sc.add(m); return { m, A: R3(), D: R3().normalize(), p: rnd(), ph: ph(1)[0] }; }), XA = V(1, 0, 0), _d = V(0, 0, 0), _e = V(0, 0, 0);
const boxM = new T.MeshBasicMaterial({ color: '#9ec7d8', transparent: true, opacity: .35, depthWrite: false }), edges = []; for (let a = 0; a < 3; a++) for (let u = -1; u <= 1; u += 2) for (let v = -1; v <= 1; v += 2) { const m = new T.Mesh(new T.BoxGeometry(1, 1, 1), boxM); m.userData = { a, u, v }; sc.add(m); edges.push(m); }
const lbSel = S.label('', ''); lbSel.on = false;

/* ---------- 상태·글 ---------- */
const st = { s: 0, tgt: 0, play: false, wait: 0, fuse: 0, atom: 0, sel: -1, info: 0, seen: {}, cp: 0, cn: 0, hold: false };
const KT = [[1, -35, 27], [2, -5, 13], [3, 2.26, 9], [3.3, 3.08, 8.6], [4, 13.08, 3.48]];
const knot = (s, k) => { const x = clamp(s, 1, 4); let i = 0; while (i < KT.length - 2 && x > KT[i + 1][0]) i++; const a = KT[i], b = KT[i + 1]; return lerp(a[k], b[k], (x - a[0]) / (b[0] - a[0])); };
function fmtAge(lt) { if (lt < 0) return '10' + sup(Math.round(lt)) + ' 초'; const sec = 10 ** lt; if (sec < 60) return Math.round(sec) + ' 초'; if (sec < 3600) return '약 ' + Math.round(sec / 60) + '분'; if (sec < 86400) return '약 ' + Math.round(sec / 3600) + '시간'; if (sec < 3.156e7) return '약 ' + Math.round(sec / 86400) + '일'; const y = sec / 3.156e7; return y >= 1e4 ? '약 ' + Math.round(y / 1e4) + '만 년' : '약 ' + Math.round(y) + '년'; }
function fmtTmp(x) { if (x < 4) return '약 ' + Math.round(10 ** x / 100) * 100 + ' K'; const e = Math.floor(x + .02), m = 10 ** (x - e); return Math.abs(x - Math.round(x)) < .05 ? '10' + sup(Math.round(x)) + ' K' : m.toFixed(1) + ' × 10' + sup(e) + ' K'; }
const PH = [
  [0, .95, '<b>빅뱅</b> 약 138억 년 전. 막대를 오른쪽으로 밀어 보세요.'],
  [.95, 1.7, '<b>A</b> 쿼크·전자 같은 기본 입자만 있어요.'],
  [1.7, 2.05, '<b>B</b> 쿼크 3개가 묶여 양성자·중성자가 돼요.'],
  [2.05, 2.72, '중성자가 줄고 양성자가 늘어요: 1 : 1 → <b>7 : 1</b>'],
  [2.72, 2.97, '10억 K 아래로 식으면 헬륨 원자핵이 만들어져요.'],
  [2.97, 3.55, '<b>C</b> 양성자 2 + 중성자 2 = 헬륨 원자핵. 질량비 수소 : 헬륨 = <b>3 : 1</b>'],
  [3.55, 3.95, '아직 뜨거워 전자가 붙지 못하고, 빛도 곧게 못 가요.'],
  [3.95, 9, '<b>D</b> 전자가 붙어 원자가 되고, 빛이 곧게 퍼져요.']
];
const BG = [[0, '#07060c'], [.5, '#5c2610'], [.8, '#6e2f0e'], [1, '#52210a'], [2, '#3d1209'], [3, '#2a0a0a'], [3.7, '#12060a'], [4, '#05060d']].map(([a, c]) => [a, new T.Color(c)]);
const bgAt = (s, out) => { for (let i = 1; i < BG.length; i++) if (s <= BG[i][0]) return out.copy(BG[i - 1][1]).lerp(BG[i][1], (s - BG[i - 1][0]) / (BG[i][0] - BG[i - 1][0])); return out.copy(BG[BG.length - 1][1]); };

/* ---------- 조작 ---------- */
const tm = $('tm'), stops = $('stops'), td = todo($('todoA')), fin = finQ($('todoA'), td, 'fin');
const STOP = [[0, '빅뱅', ''], [1, 'A', '10' + sup(-35) + '초'], [2, 'B', '10' + sup(-5) + '초'], [3, 'C', '3분'], [4, 'D', '38만 년']];
stops.innerHTML = STOP.map(([s, a, b]) => `<button type="button" data-s="${s}" style="left:calc(13px + (100% - 26px) * ${s / 4})">${a}<small>${b || '&nbsp;'}</small></button>`).join('');
stops.onclick = e => { const b = e.target.closest('button'); if (!b) return; st.play = false; st.tgt = +b.dataset.s; $('play').dataset.on = ''; };
tm.addEventListener('input', () => { st.tgt = st.s = +tm.value; st.play = false; st.info = 0; });
tm.addEventListener('pointerdown', () => st.hold = true); ['pointerup', 'pointercancel', 'blur'].forEach(n => tm.addEventListener(n, () => st.hold = false));
const playIc = '<path d="M7 4.5v15l12-7.5z"/>', pauseIc = '<path d="M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z"/>';
$('play').onclick = () => { st.play = !st.play; if (st.play) { if (st.tgt >= 3.99) { st.tgt = st.s = 0; } st.wait = .4; } };
bench.cv.addEventListener('keydown', e => { const k = { ArrowRight: .25, ArrowLeft: -.25 }[e.key]; if (k) { e.preventDefault(); st.play = false; st.tgt = clamp(st.tgt + k, 0, 4); } });
const qh = $('qh'); qh.onclick = () => { const o = $('qbox').classList.toggle('open'); qh.setAttribute('aria-expanded', o); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('#qbox')) { $('qbox').classList.remove('open'); qh.setAttribute('aria-expanded', false); } });

// 입자 누르기: 쿼크 전하 더하기
nuc.forEach((n, i) => S.drag(hits[i], { off: () => st.s < 1.9, start() { pick(i); }, move() {}, end() {} }));
function isP(i, s) { return i < 8 || (i < 14 && s >= fs(i) + .06); }
function pick(i) { st.sel = i; st.info = 7; const p = isP(i, st.s); if (p) st.cp = 1; else st.cn = 1; if (st.cp && st.cn) td.ok('charge'); snd.plop(); }

/* ---------- 매 프레임 ---------- */
const tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), bgc = new T.Color(), cmp = (c1, c2, t) => hazeC.set(c1).lerp(_c.set(c2), t);
const _c = new T.Color(), HC = [new T.Color('#ffb066'), new T.Color('#d94a1e'), new T.Color('#8a1e12')];
let lastRows = '', qT = 0;
S.tick = (dt, t) => {
  // 시간
  if (st.play) { if (st.wait > 0) st.wait -= dt; else { const nx = Math.floor(st.tgt + 1e-4) + 1; st.tgt = Math.min(nx, st.tgt + dt * .42); if (st.tgt >= nx - 1e-4) { st.tgt = nx; st.wait = 2.6; if (nx >= 4) st.play = false; } } }
  if (!st.hold) st.s += (st.tgt - st.s) * (1 - Math.exp(-dt * 9)); if (Math.abs(st.tgt - st.s) < .002) st.s = st.tgt; const s = st.s;
  if (!st.hold) tm.value = s.toFixed(3);
  const fuseF = s >= 2.97 ? 1 : 0, atomF = s >= 3.95 ? 1 : 0;
  st.fuse += (fuseF - st.fuse) * (1 - Math.exp(-dt * (fuseF ? 1.7 : 3))); st.atom += (atomF - st.atom) * (1 - Math.exp(-dt * (atomF ? 1.5 : 3)));
  if (st.fuse > .995) st.fuse = 1; if (st.atom > .995) st.atom = 1; if (st.fuse < .005) st.fuse = 0; if (st.atom < .005) st.atom = 0;
  const E = .45 + .55 * s / 4, hot = 1 - sm(1, 4, s) * .8, F = st.fuse, A = st.atom;
  // 바탕·빛
  bgAt(s, bgc); sc.background.copy(bgc); core.intensity = 10 + 40 * (1 - s / 4);
  const hz = s < 2 ? lerp(0, 1, sm(1, 2, s)) : sm(3, 2, s) * 0; hazeC.copy(HC[0]).lerp(HC[1], sm(0.8, 2, s)).lerp(HC[2], sm(2, 3.3, s));
  const hop = lerp(.5, .28, sm(.3, 1, s)) * sm(.04, .5, s) * (1 - sm(0, 1, A));
  haze.forEach((h, k) => { h.material.color.copy(hazeC); h.material.opacity = hop * (.8 + .2 * Math.sin(t * .4 + k)); h.position.x += Math.sin(t * .1 + k) * .002; });
  flash.scale.setScalar(2 + 7 * sm(0, .7, s)); flash.material.opacity = .5 * (1 - sm(.45, .95, s));
  { const h = [ext.x * E * 1.18, ext.y * E * 1.18, ext.z * E * 1.18], w = .028; edges.forEach(m => { const { a, u, v } = m.userData, b = (a + 1) % 3, c = (a + 2) % 3, p = [0, 0, 0], q = [w, w, w]; q[a] = h[a] * 2; p[b] = u * h[b]; p[c] = v * h[c]; m.position.set(C0.x + p[0], C0.y + p[1], C0.z + p[2]); m.scale.set(q[0], q[1], q[2]); }); boxM.opacity = .35 * sm(.5, .95, s); }
  // 입자 자리
  const amp = .45 * hot + .06, burst = sm(.1, .9, s), cq = sm(1.2, 1.95, s), vis = sm(1.75, 2.05, s);
  for (let i = 0; i < N; i++) {
    const n = nuc[i], h = HE.indexOf(i);
    tmp.set(U[i].x * ext.x * E, U[i].y * ext.y * E, U[i].z * ext.z * E).add(C0); jit(n.ph, t, .12 * hot + .03, tmp2); tmp.add(tmp2);
    if (h >= 0) { tmp2.copy(TET[h]).add(C0); jit(nuc[0].ph, t, .05, _j); tmp2.add(_j); tmp.lerp(tmp2, F); }
    n.pos.copy(tmp);
    const fl = FLIPS.includes(i) ? sm(fs(i), fs(i) + .1, s) : 0, pulse = 1 + .3 * Math.sin(Math.PI * fl), p = i < 8 || fl > .5;
    n.m.color.set(COL.n).lerp(_c.set(COL.p), i < 8 ? 1 : fl); n.m.emissive.copy(n.m.color); n.m.emissiveIntensity = .5 + .6 * Math.sin(Math.PI * fl);
    n.o.position.copy(n.pos); n.o.scale.setScalar(vis * (h >= 0 && F > 0 ? .36 : .44) * pulse); n.o.visible = vis > .01;
    hits[i].position.copy(n.pos); hits[i].scale.setScalar(vis > .5 ? .7 : 0); n.sy.position.copy(n.pos).add(_o.set(.36, .42, .2)); n.sy.scale.setScalar(.34 * vis * (h >= 0 && F > .5 ? .85 : 1)); n.sy.material = p ? bP : bN; n.sy.visible = vis > .3;
    n.q.forEach((q, k) => {
      tmp.set(q.R.x * ext.x * E, q.R.y * ext.y * E, q.R.z * ext.z * E).add(C0); jit(q.ph, t, .4 * hot + .06, tmp2, 1.6); tmp.add(tmp2); tmp.sub(C0).multiplyScalar(burst).add(C0);
      const a = k * 2.094 + t * .9; tmp2.set(Math.cos(a) * .19, Math.sin(a) * .19, Math.sin(a * 1.3) * .06).add(n.pos);
      q.m.position.copy(tmp).lerp(tmp2, cq); q.m.scale.setScalar(.27 * burst * (1 + .25 * (1 - cq)));
      const down = k === 2 || (k === 1 && i >= 8 && fl < .5); q.m.material = down ? bD : bU;
    });
  }
  // 전자와 원자
  elec.forEach((e, j) => {
    tmp.set(e.R.x * ext.x * E, e.R.y * ext.y * E, e.R.z * ext.z * E).add(C0); jit(e.ph, t, .5 * hot + .08, tmp2, 1.4); tmp.add(tmp2); tmp.sub(C0).multiplyScalar(burst).add(C0);
    const he = j >= 12, O = he ? C0 : nuc[j + 2].pos, ro = he ? .78 : .46, th = t * (2 + (j % 3) * .5) + j * 2.1 + (j === 13 ? Math.PI : 0);
    tmp2.set(Math.cos(th) * ro, Math.sin(th) * ro * Math.cos(e.tilt), Math.sin(th) * ro * Math.sin(e.tilt)).add(O);
    e.m.position.copy(tmp).lerp(tmp2, sm(0, 1, A)); e.m.scale.setScalar(.3 * burst);
    if (!he || j === 12) { const r = rings[he ? 12 : j]; r.visible = A > .02; r.material.opacity = .55 * A; r.position.copy(O); r.scale.setScalar(ro); r.rotation.set(e.tilt, 0, 0); }
  });
  // 빛: 노란 광선. 불투명할 땐 짧게 튕기고, 투명해지면 길게 곧게 나가요
  const po = sm(.9, 1.2, s);
  phot.forEach((q, k) => {
    tmp.set(q.A.x * ext.x * E, q.A.y * ext.y * E, q.A.z * ext.z * E).add(C0); tmp2.copy(tmp); jit(q.ph, t, .3, _j, 3.5); tmp2.add(_j);
    const u = ((t * 2.6 + q.p * 14) % 14) - 7; tmp.addScaledVector(q.D, u).lerp(tmp2, 1 - A);
    _d.set(Math.cos(t * 3.1 + q.ph.p[0] * 3), Math.sin(t * 2.4 + q.ph.p[1] * 3), Math.sin(t * 1.7 + q.ph.p[2]) * .4).normalize().lerp(q.D, A).normalize();
    q.m.visible = po > .02; q.m.position.copy(tmp); q.m.quaternion.setFromUnitVectors(XA, _d); q.m.scale.set(lerp(.3, 1.2, A), 1, 1); q.m.material.opacity = po * (.95 - .2 * A);
  });
  // 눌러 본 입자 이름표
  if (st.info > 0) st.info -= dt; if (st.sel >= 0 && st.info > 0 && s >= 1.9) { const p = isP(st.sel, s); lbSel.on = true; lbSel.pos.copy(nuc[st.sel].pos).y += .75; lbSel.set(p ? '양성자 +1' : '중성자 0'); } else lbSel.on = false;
  ui(s, t, dt);
};
const _j = V(0, 0, 0), _o = V(0, 0, 0);
function ui(s, t, dt) {
  const ph = PH.find(p => s >= p[0] && s < p[1]) || PH[PH.length - 1];
  if (st.info > 0 && st.sel >= 0 && s >= 1.9) { const p = isP(st.sel, s); html($('say'), p ? '<b>양성자</b> = 위 쿼크 2개 + 아래 쿼크 1개<br>(+⅔) + (+⅔) + (−⅓) = <b>+1</b>' : '<b>중성자</b> = 위 쿼크 1개 + 아래 쿼크 2개<br>(+⅔) + (−⅓) + (−⅓) = <b>0</b>'); } else html($('say'), ph[2]);
  html($('age'), s < .97 ? '빅뱅 직후' : fmtAge(knot(s, 1))); html($('tmp'), s < .97 ? '초고온' : fmtTmp(knot(s, 2)));
  const cp = 8 + FLIPS.filter(i => isP(i, s)).length, cn = 16 - cp, bd = (c, t) => `<i class="bd ${c}">${t}</i>`; let r = '';
  if (s >= .97 && s < 1.85) r = `${bd('u', 'u')}${bd('d', 'd')}<b>48</b><span class="tx">쿼크</span>${bd('e', '−')}<b>14</b><span class="tx">전자</span>`;
  else if (s >= 1.85 && st.fuse < .15) r = `${bd('p', 'p')}<b>${cp}</b><span class="op">:</span>${bd('n', 'n')}<b>${cn}</b>` + (cp === 8 ? '<em>= 1 : 1</em>' : cp === 14 ? '<em>= 7 : 1</em>' : '');
  else if (st.fuse >= .15 && st.fuse < .9) r = `${bd('p', 'p')}<b>2</b>${bd('n', 'n')}<b>2</b><span class="op">→</span>${bd('he', 'He')}`;
  else if (st.fuse >= .9 && st.atom < .6) r = `${bd('h', 'H')}<b>12</b><span class="op">:</span>${bd('he', 'He')}<b>1</b><em>질량 12 : 4 = 3 : 1</em>`;
  else if (st.atom >= .6) r = `${bd('h', 'H')}<b>12</b>${bd('he', 'He')}<b>1</b><span class="tx">원자</span>`;
  html($('ratio'), r);
  html($('op'), s < .97 ? '' : st.atom < .5 ? '<b>불투명한 우주</b><small>빛이 전자에 부딪혀 못 나가요</small>' : '<b>투명한 우주</b><small>빛이 곧게 나가요</small>'); $('op').dataset.k = st.atom < .5 ? 'o' : 't';
  const L = [], lg = (c, t, n) => L.push(`<span>${c === 'rod' ? '<i class="rod"></i>' : `<i class="bd ${c}">${t}</i>`}${n}</span>`);
  if (s >= .97 && s < 1.85) { lg('u', 'u', '위 쿼크'); lg('d', 'd', '아래 쿼크'); lg('e', '−', '전자'); lg('rod', '', '빛'); }
  else if (s >= 1.85) { lg('p', 'p', '양성자'); lg('n', 'n', '중성자'); lg('e', '−', '전자'); lg('rod', '', '빛'); }
  html($('leg'), L.join(''));
  // 시점 눌림 표시·과제
  stops.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', Math.abs(s - +b.dataset.s) < .1));
  for (let k = 1; k <= 4; k++) if (Math.abs(s - k) < .06) st.seen[k] = 1; if (st.seen[1] && st.seen[2] && st.seen[3] && st.seen[4]) td.ok('stops');
  if (cp === 14 && s >= 2.73) td.ok('ratio'); if (st.fuse >= .98) td.ok('he'); if (st.atom >= .98) td.ok('atom');
  const row = Math.abs(s - Math.round(s)) < .5 && s >= .5 ? Math.round(s) : 0, rk = '' + row; if (rk !== lastRows) { lastRows = rk; document.querySelectorAll('#tbl tr[data-r]').forEach(r => r.classList.toggle('on', r.dataset.r === rk)); }
  $('play').querySelector('svg').innerHTML = st.play ? pauseIc : playIc; $('play').setAttribute('aria-label', st.play ? '멈춤' : '자동 재생');
  if (($('qbox')._t = ($('qbox')._t || 0) + dt) > .4) { $('qbox')._t = 0; const li = [...$('todoA').querySelectorAll('li')].find(l => !l.classList.contains('ok')); html($('qnow'), li ? 'Q' + (1 + [...li.parentNode.children].indexOf(li)) + ' ' + li.querySelector('span').firstChild.textContent : '모두 해냈어요!'); }
  if ($('more').open) g();
}

/* ---------- 그래프: 우주 나이와 온도(둘 다 10의 지수) ---------- */
const g = plot($('graph'), () => ({ x: [-40, 15, 5], y: [0, 30, 3], xl: '우주 나이(초) 10ⁿ의 n', yl: '온도(K) 10ⁿ의 n', series: [{ color: '#7fb2c8', pts: KT.map(k => [k[1], k[2]]), dots: false, w: 2.4 }, { color: '#ffd23f', pts: st.s >= 1 ? [[knot(st.s, 1), knot(st.s, 2)]] : [], line: false }], points: KT.filter(k => Number.isInteger(k[0])).map((k, i) => ({ x: k[1], y: k[2], label: 'ABCD'[i], color: '#16313a', now: Math.abs(st.s - k[0]) < .1 })) }));
$('graph').addEventListener('click', e => { // 그래프의 아무 곳이나 누르면 그 시점으로 가서 멈춰요
  const r = $('graph').getBoundingClientRect(), L = 48, w = r.width - L - 18, lx = -40 + (e.clientX - r.left - L) / w * 55; st.play = false; st.info = 0;
  const x = g.hit(e), k = x === null ? null : KT.find(q => q[1] === x); if (k) { st.tgt = k[0]; return; }
  if (lx < KT[0][1]) { st.tgt = 1; return; } for (let i = 0; i < KT.length - 1; i++) if (lx <= KT[i + 1][1]) { st.tgt = lerp(KT[i][0], KT[i + 1][0], (lx - KT[i][1]) / (KT[i + 1][1] - KT[i][1])); return; } st.tgt = 4; });
$('graph').classList.add('tap');

chrome(app, bench); bench.show(S);
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) bench.intro([0, 2.4, 4.8], [0, 2.4, 0], 3);
window.__lab = { bench, st, S, nuc, elec, ext: () => ext };
