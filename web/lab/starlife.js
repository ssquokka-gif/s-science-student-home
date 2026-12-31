// 별의 일생 실험실: 질량에 따른 별의 진화와 층마다 만들어지는 원소 (통합과학1 II-1-02 A)
import { T, $, V, clamp, createBench, chrome, todo, html, snd, FONT, fitCv } from './bench.js';
const app = $('app'), bench = createBench(app), view = bench.view;
const lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
let seed = 5; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;
const EC = { H: '#ff5c8a', He: '#ffd24a', CO: '#4dd0a8', NeMg: '#58b6ff', SiS: '#b388ff', Fe: '#c7ccd1', C: '#4dd0a8' };
const NAMES = { sun: ['성운', '원시별', '주계열성', '적색 거성', '행성상 성운', '백색 왜성'], big: ['성운', '원시별', '주계열성', '초거성', '초신성 폭발', '중성자별'] };
const st = { m: 1, stage: 0, seen: {}, tEnter: 0 };
const cls = () => st.m >= 10 ? 'big' : 'sun', endName = () => st.m >= 25 ? '블랙홀' : '중성자별', nameOf = (c, i) => c === 'big' && i === 5 ? endName() : NAMES[c][i];

/* ---------- 3D ---------- */
const S = bench.newStage({ target: [0, 2.4, 0], dir: [0, .1, 1], size: [9, 6] }); const sc = S.scene, C0 = V(0, 2.4, 0);
sc.children.filter(o => o.geometry && o.geometry.type === 'CircleGeometry').forEach(o => sc.remove(o)); S.key.castShadow = false; S.key.intensity = 0; sc.environmentIntensity = .2; sc.background = new T.Color('#04050c');
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; } const gt = glowTex();
// 배경 별
{ const n = 260, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const r = 18 + rnd() * 8, u = rnd() * 6.28, v = Math.acos(rnd() * 2 - 1); a[i * 3] = r * Math.sin(v) * Math.cos(u); a[i * 3 + 1] = 2.4 + r * Math.cos(v) * .6; a[i * 3 + 2] = -Math.abs(r * Math.sin(v) * Math.sin(u)) - 4; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); const p = new T.Points(g, new T.PointsMaterial({ color: '#cfe0ff', size: .09, transparent: true, opacity: .8, depthWrite: false })); sc.add(p); }
// 별 표면(알갱이 무늬)
const surf = document.createElement('canvas'); surf.width = 256; surf.height = 128; { const x = surf.getContext('2d'); x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, 256, 128); for (let i = 0; i < 900; i++) { const v = 130 + rnd() * 120 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc(rnd() * 256, rnd() * 128, 2 + rnd() * 7, 0, 7); x.fill(); } }
const sTex = new T.CanvasTexture(surf); sTex.wrapS = T.RepeatWrapping; sTex.colorSpace = T.SRGBColorSpace;
const starM = new T.MeshStandardMaterial({ color: '#000', emissive: '#ffd36b', emissiveMap: sTex, emissiveIntensity: 1.7, roughness: 1 });
const star = new T.Mesh(new T.SphereGeometry(1, 48, 32), starM); star.position.copy(C0); sc.add(star);
const corona = new T.Sprite(new T.SpriteMaterial({ map: gt, color: '#ffd36b', transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .8 })); corona.position.copy(C0); sc.add(corona);
// 성운
const NN = 700, nebA = new Float32Array(NN * 3), nebC = new Float32Array(NN * 3), nebD = []; for (let i = 0; i < NN; i++) { nebD.push([gauss(), gauss() * .8, gauss()]); const c = new T.Color(rnd() > .5 ? '#ff7aa8' : '#7aa8ff').lerp(new T.Color('#ffffff'), rnd() * .4); nebC.set([c.r, c.g, c.b], i * 3); }
const nebG = new T.BufferGeometry(); nebG.setAttribute('position', new T.BufferAttribute(nebA, 3)); nebG.setAttribute('color', new T.BufferAttribute(nebC, 3)); const nebM = new T.PointsMaterial({ map: gt, size: .55, vertexColors: true, transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false }), neb = new T.Points(nebG, nebM); neb.frustumCulled = false; sc.add(neb);
// 행성상 성운
const shM = new T.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: .25, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }), shell = new T.Mesh(new T.SphereGeometry(1, 40, 28), shM); shell.position.copy(C0); sc.add(shell);
const ringM = new T.MeshBasicMaterial({ color: '#ff9ad5', transparent: true, opacity: .7, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), ring = new T.Mesh(new T.TorusGeometry(1, .09, 12, 64), ringM); ring.position.copy(C0); ring.rotation.x = 1.2; sc.add(ring);
// 초신성
const DN = 320, dA = new Float32Array(DN * 3), dV = []; for (let i = 0; i < DN; i++) { const v = new T.Vector3(gauss(), gauss(), gauss()).normalize().multiplyScalar(1.6 + rnd() * 2.6); dV.push(v); } const dG = new T.BufferGeometry(); dG.setAttribute('position', new T.BufferAttribute(dA, 3)); const dM = new T.PointsMaterial({ map: gt, size: .5, color: '#ffc24d', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }), deb = new T.Points(dG, dM); deb.frustumCulled = false; sc.add(deb);
const flash = new T.Sprite(new T.SpriteMaterial({ map: gt, color: '#fff2d0', transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 })); flash.position.copy(C0); sc.add(flash);
// 블랙홀·중성자별
const bh = new T.Group(); bh.position.copy(C0); sc.add(bh); bh.add(new T.Mesh(new T.SphereGeometry(.4, 32, 24), new T.MeshBasicMaterial({ color: '#000000' })));
const acc = new T.Mesh(new T.TorusGeometry(.85, .13, 14, 64), new T.MeshBasicMaterial({ color: '#ff9a3d', toneMapped: false })), acc2 = new T.Mesh(new T.TorusGeometry(1.2, .06, 12, 64), new T.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: .8, toneMapped: false })); acc.rotation.x = acc2.rotation.x = 1.25; bh.add(acc, acc2);
const jets = new T.Group(); jets.position.copy(C0); sc.add(jets); for (const k of [-1, 1]) { const c = new T.Mesh(new T.ConeGeometry(.18, 2.4, 20, 1, true), new T.MeshBasicMaterial({ color: '#9fe6ff', transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide })); c.position.y = k * 1.5; c.rotation.z = k > 0 ? 0 : Math.PI; jets.add(c); } jets.rotation.z = .35;
const lbStar = S.label('', 'big');
let portrait = false; const fit = () => { const r = view.getBoundingClientRect(), p = r.width / Math.max(1, r.height) < 1.1; S.view.size = p ? [8.6, 6] : [9, 5.6]; S.view.target.set(0, p ? .55 : 1.3, 0); if (p !== portrait) { portrait = p; if (bench.stage) bench.home(); } }; fit(); new ResizeObserver(fit).observe(view);

/* ---------- 단계별 값 ---------- */
const mainCol = m => new T.Color('#ffd36b').lerp(new T.Color('#aecbff'), clamp(Math.log(m) / Math.log(30), 0, 1));
const _c = new T.Color(), cur = { R: 1, col: new T.Color('#ffd36b'), nb: 1, nbR: 3.2, star: 0, shell: 0, ring: 0, deb: 0, flash: 0, bh: 0, ns: 0, glow: 1 };
function target() {
  const c = cls(), i = st.stage, m = st.m, big = c === 'big'; const o = { R: 1, col: mainCol(m), nb: 0, nbR: 3.2, star: 1, shell: 0, ring: 0, deb: 0, bh: 0, ns: 0, glow: 1 };
  if (i === 0) { o.star = 0; o.nb = 1; o.nbR = 3.2; o.glow = 0; }
  else if (i === 1) { o.R = big ? .75 : .55; o.col.set(big ? '#ffa75e' : '#ff9a5c'); o.nb = .55; o.nbR = 1.5; o.glow = .7; }
  else if (i === 2) { o.R = big ? 1.1 + .35 * Math.log(m / 10 + 1) : .9 + .15 * Math.log(m); }
  else if (i === 3) { o.R = big ? 3.4 : 2.5; o.col.set(big ? '#ff4a2e' : '#ff6a3c'); o.glow = 1.1; }
  else if (i === 4) { if (big) { o.star = 0; o.glow = 0; o.deb = 1; } else { o.R = .28; o.col.set('#cfeeff'); o.shell = 1; o.ring = 1; } }
  else { if (big) { o.star = 0; o.glow = .3; if (m >= 25) o.bh = 1; else { o.ns = 1; } } else { o.R = .22; o.col.set('#ffffff'); o.glow = .8; } }
  return o;
}
let tg = target();
function setStage(i) { st.stage = i; st.tEnter = performance.now() / 1000; tg = target(); st.dirty = true; if (i === 2) td.ok('bal'); if (i === 5 && cls() === 'sun') td.ok('sun'); if (i === 3 && cls() === 'big') td.ok('fe'); if (i === 4 && cls() === 'big') td.ok('heavy'); if (i === 5 && st.m >= 25) td.ok('end'); snd.plop(); sync(); }

/* ---------- 단면 그림 ---------- */
const LAY = {
  sun: [[{ n: '수소·헬륨 가스', c: '#c79ae0', r: 1 }], [{ n: '수소·헬륨 (핵융합 아직 ×)', c: '#ff9a5c', r: 1 }], [{ n: '수소', c: EC.H, r: 1 }, { n: '헬륨', c: EC.He, r: .34 }], [{ n: '수소', c: EC.H, r: 1 }, { n: '헬륨', c: EC.He, r: .5 }, { n: '탄소·산소', c: EC.CO, r: .22 }], [{ n: '탄소·산소 중심핵', c: EC.CO, r: .3 }], [{ n: '탄소·산소', c: EC.CO, r: 1 }]],
  big: [[{ n: '수소·헬륨 가스', c: '#c79ae0', r: 1 }], [{ n: '수소·헬륨 (핵융합 아직 ×)', c: '#ff9a5c', r: 1 }], [{ n: '수소', c: EC.H, r: 1 }, { n: '헬륨', c: EC.He, r: .34 }], [{ n: '수소', c: EC.H, r: 1 }, { n: '헬륨', c: EC.He, r: .84 }, { n: '탄소', c: EC.C, r: .66 }, { n: '산소·네온·마그네슘', c: EC.NeMg, r: .5 }, { n: '규소·황', c: EC.SiS, r: .34 }, { n: '철', c: EC.Fe, r: .17 }], [{ n: '철보다 무거운 원소', c: '#ffd24a', r: 1 }], [{ n: '', c: '#cfe6ff', r: 1 }]]
};
const SZ = { sun: [.8, .4, .55, 1, .36, .14], big: [.8, .45, .65, 1, 1, .14] };
const CAP = (c, i) => ({ sun: ['', '중력이 커서 수축해요. 아직 핵융합 반응이 없어요', '수소 핵융합 → 헬륨. 중력 = 내부 압력이라 크기가 일정해요', '중심부에서 헬륨 핵융합 → 탄소·산소', '바깥 가스가 퍼져 나가 행성상 성운이 돼요', '핵융합이 멈춘 탄소·산소 덩어리'], big: ['', '중력이 커서 수축해요. 아직 핵융합 반응이 없어요', '수소 핵융합 → 헬륨. 중력 = 내부 압력이라 크기가 일정해요', '핵융합이 중심의 철까지 이어져요', '초신성 폭발! 철보다 무거운 원소(금·구리·납·우라늄 등)가 생겨요', st.m >= 25 ? '질량이 태양의 약 25배 이상이라 블랙홀이 돼요' : '남은 중심부가 수축한 중성자별이에요'] }[c][i]);
const FORCE = { 0: [1.0, .15], 1: [1.0, .35], 2: [.7, .7], 3: [.35, .9], 4: [0, 1], 5: [0, 0] };
const sec = $('sec'), arrow = (x, a, b, c, d, col, w = 5) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); const an = Math.atan2(d - b, c - a), h = 9 + w; x.beginPath(); x.moveTo(c, d); x.lineTo(c - h * Math.cos(an - .5), d - h * Math.sin(an - .5)); x.lineTo(c - h * Math.cos(an + .5), d - h * Math.sin(an + .5)); x.closePath(); x.fill(); };
function drawSec() {
  const f = fitCv(sec); if (!f) return; const { x, W, H } = f, c = cls(), i = st.stage, lay = LAY[c][i], phone = W < 420;
  x.fillStyle = '#02040a'; x.fillRect(0, 0, W, H);
  const cap = CAP(c, i), capH = cap ? (phone ? 34 : 24) : 0, cy = (H - capH) / 2, Rm = Math.min(cy - 4, phone ? 52 : 64), cx = Rm + (phone ? 34 : 46), R0 = Rm * SZ[c][i];
  // 힘의 화살표
  const fo = FORCE[i], ar = Rm + 4;
  if (fo[0] || fo[1]) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .39, ca = Math.cos(a), sa = Math.sin(a); const rIn = R0 + 4 + (Rm - R0 > 6 ? 0 : 0); if (fo[0]) arrow(x, cx + ca * (R0 + 8 + 20 * fo[0]), cy + sa * (R0 + 8 + 20 * fo[0]), cx + ca * (R0 + 6), cy + sa * (R0 + 6), '#ff5a5a', 3 + 2 * fo[0]); if (fo[1]) arrow(x, cx + ca * (R0 - 6 < 6 ? 6 : R0 - 4), cy + sa * (R0 - 6 < 6 ? 6 : R0 - 4), cx + ca * (R0 + 4 + 20 * fo[1]), cy + sa * (R0 + 4 + 20 * fo[1]), '#4aa8ff', 3 + 2 * fo[1]); }
  // 층
  if (i === 4 && c === 'big') { const g = x.createRadialGradient(cx, cy, 2, cx, cy, Rm); g.addColorStop(0, '#fff6c2'); g.addColorStop(.45, '#ffc24d'); g.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, Rm, 0, 7); x.fill(); }
  else if (i === 5 && c === 'big' && st.m >= 25) { x.fillStyle = '#000'; x.beginPath(); x.arc(cx, cy, R0 * 1.4 + 4, 0, 7); x.fill(); x.strokeStyle = '#ff9a3d'; x.lineWidth = 4; x.beginPath(); x.ellipse(cx, cy, R0 * 3.2 + 6, R0 * 1.3 + 3, -.25, 0, 7); x.stroke(); }
  else if (i === 4 && c === 'sun') { x.strokeStyle = 'rgba(127,227,255,.8)'; x.setLineDash([5, 4]); x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, Rm, 0, 7); x.stroke(); x.setLineDash([]); layers(x, cx, cy, lay, R0); }
  else layers(x, cx, cy, lay, R0);
  // 범례: 바깥층부터 순서대로
  const lx = cx + Rm + (phone ? 26 : 40), items = (i === 4 && c === 'big') ? lay : (i === 5 && c === 'big') ? [{ n: endName(), c: '#cfe6ff' }] : lay; x.textBaseline = 'middle'; x.textAlign = 'left';
  const rows = items.length, lh = Math.min(phone ? 22 : 26, (H - capH - 8) / Math.max(rows, 1)), y0 = cy - (rows * lh) / 2 + lh / 2, fs = phone ? 14 : 17;
  items.forEach((q, k) => { const y = y0 + k * lh; x.fillStyle = q.c; x.beginPath(); x.arc(lx + 7, y, 7, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = FONT(fs); x.fillText(q.n, lx + 20, y); });
  if (fo[0] || fo[1]) { x.font = FONT(phone ? 11.5 : 13); x.textAlign = 'center'; x.fillStyle = '#ff7a7a'; if (fo[0]) x.fillText('중력', cx - Rm + 12, cy - Rm + 8); x.fillStyle = '#6ab8ff'; if (fo[1]) x.fillText('압력', cx + Rm - 12, cy - Rm + 8); }
  if (cap) { x.font = FONT(phone ? 13 : 15); x.fillStyle = '#ffe9a0'; x.textAlign = 'left'; x.textBaseline = 'middle'; const words = cap.split(' '); let line = '', ly = H - capH / 2 - (phone ? 8 : 0); const lines = []; for (const w of words) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > W - 20 && line) { lines.push(line); line = w; } else line = t; } lines.push(line); lines.slice(0, 2).forEach((s, k) => x.fillText(s, 10, H - capH + (phone ? 10 : 12) + k * (phone ? 16 : 20))); }
  st.dirty = false;
}
function layers(x, cx, cy, lay, R0) { lay.forEach(q => { x.fillStyle = q.c; x.globalAlpha = .96; x.beginPath(); x.arc(cx, cy, Math.max(2, R0 * q.r), 0, 7); x.fill(); x.globalAlpha = 1; x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1.5; x.stroke(); }); }
new ResizeObserver(() => st.dirty = true).observe(sec);

/* ---------- 조작 ---------- */
const td = todo($('todoA')), qh = $('qh'); qh.onclick = () => { const o = $('qbox').classList.toggle('open'); qh.setAttribute('aria-expanded', o); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('#qbox')) { $('qbox').classList.remove('open'); qh.setAttribute('aria-expanded', false); } });
$('ticks').innerHTML = [[1, '태양'], [10, '10배'], [25, '25배']].map(([v, t]) => `<i style="left:${(v - 1) / 29 * 100}%${v === 1 ? ';transform:none' : ''}">${t}</i>`).join('');
$('stg').innerHTML = [0, 1, 2, 3, 4, 5].map(i => `<button type="button" data-i="${i}"></button>`).join('');
$('stg').onclick = e => { const b = e.target.closest('button'); if (b) setStage(+b.dataset.i); };
$('ms').addEventListener('input', () => { st.m = +$('ms').value; tg = target(); st.dirty = true; if (st.m >= 25 && st.stage === 5) td.ok('end'); sync(); });
function sync() {
  const c = cls(); document.querySelectorAll('#stg button').forEach(b => { const i = +b.dataset.i; b.setAttribute('aria-pressed', i === st.stage); b.textContent = nameOf(c, i); });
  const tag = st.m < 10 ? '태양 정도' : st.m < 25 ? '10배 이상' : '25배 이상'; html($('mv'), `${st.m % 1 ? st.m.toFixed(1) : st.m}배`); $('mv').title = tag; html($('hm'), `태양의 ${st.m % 1 ? st.m.toFixed(1) : st.m}배`); html($('hs'), nameOf(c, st.stage));
  const T0 = ['성운: 수소·헬륨이 모여 있어요.', '원시별: 중력으로 수축해 뜨거워져요.', '주계열성: 수소 핵융합 반응으로 빛나요. <b>중력 = 내부 압력</b>', c === 'sun' ? '적색 거성: 헬륨 핵융합으로 탄소·산소가 생겨요.' : '초거성: 핵융합이 <b>철</b>까지 이어져요.', c === 'sun' ? '행성상 성운: 바깥 가스가 우주로 흩어져요.' : '초신성 폭발: <b>철보다 무거운 원소</b>가 생겨요.', c === 'sun' ? '백색 왜성: 탄소·산소로 이루어진 작은 별이에요.' : (st.m >= 25 ? '블랙홀: 질량이 아주 커서 중심부가 끝없이 수축해요.' : '중성자별: 폭발 뒤 남은 중심부예요.')];
  html($('say'), `<b>${tag}</b> · ` + T0[st.stage]); st.dirty = true;
}

/* ---------- 매 프레임 ---------- */
const tmpv = V(0, 0, 0);
S.tick = (dt, t) => {
  const k = 3.2;
  cur.R = damp(cur.R, tg.R, k, dt); cur.col.lerp(tg.col, 1 - Math.exp(-k * dt)); cur.nb = damp(cur.nb, tg.nb, k, dt); cur.nbR = damp(cur.nbR, tg.nbR, k, dt); cur.star = damp(cur.star, tg.star, 5, dt); cur.glow = damp(cur.glow, tg.glow, k, dt);
  cur.shell = damp(cur.shell, tg.shell, 4, dt); cur.deb = damp(cur.deb, tg.deb, 6, dt); cur.bh = damp(cur.bh, tg.bh, 4, dt); cur.ns = damp(cur.ns, tg.ns, 4, dt);
  // 별
  const R = Math.max(.01, cur.R * cur.star); star.scale.setScalar(R); star.visible = cur.star > .02; star.rotation.y += dt * .15; starM.emissive.copy(cur.col); starM.emissiveIntensity = 1.5 + .4 * Math.sin(t * 2.2);
  corona.material.color.copy(cur.col); corona.scale.setScalar(R * 3.4 + .6 * cur.ns); corona.material.opacity = .7 * cur.glow * Math.max(cur.star, cur.ns * .8, cur.bh * .3);
  // 성운
  for (let i = 0; i < NN; i++) { const d = nebD[i], a = t * .05; nebA[i * 3] = C0.x + (d[0] * Math.cos(a) - d[2] * Math.sin(a)) * cur.nbR * .5; nebA[i * 3 + 1] = C0.y + d[1] * cur.nbR * .5; nebA[i * 3 + 2] = C0.z + (d[0] * Math.sin(a) + d[2] * Math.cos(a)) * cur.nbR * .5; } nebG.attributes.position.needsUpdate = true; nebM.opacity = .85 * cur.nb; neb.visible = cur.nb > .02;
  // 행성상 성운: 천천히 퍼지는 껍질
  const ph = (t % 6) / 6; shell.visible = ring.visible = cur.shell > .02; shell.scale.setScalar(.9 + 2.6 * ph); shM.opacity = .3 * cur.shell * (1 - ph * .8); ring.scale.setScalar(1.3 + 1.4 * ph); ringM.opacity = .7 * cur.shell * (1 - ph * .7); ring.rotation.z = t * .1;
  // 초신성: 번쩍임은 약하게, 파편이 퍼져 나가요
  const ts = st.stage === 4 && cls() === 'big' ? ((performance.now() / 1000 - st.tEnter) % 7) : 0, sp = Math.min(1, ts / 5);
  for (let i = 0; i < DN; i++) { dA[i * 3] = C0.x + dV[i].x * sp * 1.7; dA[i * 3 + 1] = C0.y + dV[i].y * sp * 1.7; dA[i * 3 + 2] = C0.z + dV[i].z * sp * 1.7; } dG.attributes.position.needsUpdate = true; dM.opacity = .95 * cur.deb * (1 - sp * .7); deb.visible = cur.deb > .02;
  flash.material.opacity = cur.deb * .5 * Math.max(0, 1 - ts / 1.2); flash.scale.setScalar(2 + ts * 4);
  // 블랙홀·중성자별
  bh.visible = cur.bh > .03; bh.scale.setScalar(cur.bh); acc.rotation.z = t * .6; acc2.rotation.z = -t * .4; jets.visible = cur.ns > .03; jets.scale.setScalar(cur.ns); jets.rotation.y = t * .8;
  if (cur.ns > .5) { starM.emissive.set('#cfe6ff'); star.visible = true; star.scale.setScalar(.2 * cur.ns); }
  lbStar.on = true; lbStar.set(nameOf(cls(), st.stage)); lbStar.pos.set(C0.x, C0.y + Math.max(R, cur.shell * 2.6, cur.deb * 2, cur.bh, cur.nb * 1.6, .5) + .55, 0);
  if (st.dirty) drawSec();
};
chrome(app, bench); sync(); setStage(0); bench.show(S); st.dirty = true;
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) bench.intro([0, 2.8, 5.5], [0, 2.4, 0], 2.6);
window.__lab = { bench, st, S, setStage, sync };
