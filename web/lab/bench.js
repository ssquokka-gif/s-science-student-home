// 3D 실험실 공통 뼈대: 화면·빛·재질·끌기·이름표·그래프. 실험 내용은 각 실험실 파일에 있어요.
import * as T from '../vendor/three.js';
export { T };
export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const V = (x, y, z) => new T.Vector3(x, y, z);

/* ---------- 무늬 ---------- */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const tex = canvasTex;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const woodTex = (base = '#8a5a3a', dark = '#5e3a22') => canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) {
    const y = rnd() * h, a = 3 + rnd() * 9; x.beginPath(); x.moveTo(0, y);
    for (let k = 0; k <= w; k += 32) x.lineTo(k, y + Math.sin(k / 90 + i) * a * .5);
    x.strokeStyle = dark; x.globalAlpha = .05 + rnd() * .16; x.lineWidth = .6 + rnd() * 2.4; x.stroke();
  } x.globalAlpha = 1;
});
export const letterTex = (ch, bg, fg = '#fff', w = 256, h = 256, size = 150) => canvasTex(w, h, x => {
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${size}px "Noto Sans KR",Arial,sans-serif`; x.fillText(ch, w / 2, h / 2 + size * .05);
});

/* ---------- 재질 ---------- */
const std = o => new T.MeshStandardMaterial(o);
export const mat = {
  copper: () => std({ color: '#d07a45', metalness: .95, roughness: .28 }),
  steel: () => std({ color: '#c9d0d3', metalness: .95, roughness: .3 }),
  brass: () => std({ color: '#d9ab4e', metalness: .95, roughness: .28 }),
  dark: () => std({ color: '#26343a', metalness: .1, roughness: .5 }),
  white: () => std({ color: '#f4f6f5', roughness: .55 }),
  rubber: c => std({ color: c, roughness: .65 }),
  wood: (r = 1) => { const m = woodTex(); m.wrapS = m.wrapT = T.RepeatWrapping; m.repeat.set(r, r); return std({ map: m, roughness: .5 }); },
  paint: (c, r = .35) => std({ color: c, roughness: r, metalness: .05 }),
  glass: (c = '#ffffff', o = .22) => new T.MeshPhysicalMaterial({ color: c, transparent: true, opacity: o, roughness: .06, metalness: 0, clearcoat: 1, side: T.DoubleSide, depthWrite: false }),
  flat: (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, toneMapped: false })
};
export function mesh(g, m, p, cast = true, recv = true) { const o = new T.Mesh(g, m); if (p) o.position.set(...p); o.castShadow = cast; o.receiveShadow = recv; return o; }
export const rbox = (w, h, d, r = .08, s = 4) => new T.RoundedBoxGeometry(w, h, d, s, r);
export const cyl = (r, h, s = 40, r2 = r, open = false) => new T.CylinderGeometry(r2, r, h, s, 1, open);
export const curve = (pts, tension = .5, closed = false) => new T.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), closed, 'centripetal', tension);
export const tube = (c, r, seg = 60, rs = 10, closed = false) => new T.TubeGeometry(c, seg, r, rs, closed);

// 같은 재질의 모양 여러 개를 하나로 합쳐 휴대폰에서도 가볍게
export function merge(list) {
  const P = [], N = [], I = []; let o = 0;
  for (const g of list) { const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index.array; for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); } for (let i = 0; i < ix.length; i++) I.push(ix[i] + o); o += p.length / 3; g.dispose(); }
  const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); r.setIndex(I); return r;
}

/* ---------- 실험대 ---------- */
export function createBench(host, { target = [0, 1.6, 0], dir = [0, .5, 1], size = [12, 6], az = 1.25, floor = true } = {}) {
  const view = host.querySelector('.view'), cv = view.querySelector('canvas.gl'), lbs = view.querySelector('.lbs');
  let R;
  try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
  catch { const d = document.createElement('p'); d.className = 'nogl'; d.textContent = '이 기기에서는 입체 화면을 켤 수 없어요. 크롬이나 사파리를 최신으로 바꾸고 다시 열어 주세요.'; view.append(d); throw new Error('no webgl'); }
  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.02;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const env = new T.PMREMGenerator(R).fromScene(new T.RoomEnvironment(), .04).texture;
  const cam = new T.PerspectiveCamera(30, 1, .1, 200), tgt = V(...target);
  const ctl = new T.OrbitControls(cam, cv); ctl.enablePan = false; ctl.enableDamping = true; ctl.dampingFactor = .12; ctl.rotateSpeed = .7;
  ctl.minPolarAngle = .25; ctl.maxPolarAngle = 1.5;
  const b = { R, cam, ctl, cv, view, frames: [], stage: null };

  // 실험마다 장면 하나. 벽 색은 안개로 이어 붙여 실험대가 끝없이 보이게 해요.
  b.newStage = (o = {}) => {
    const sc = new T.Scene(), wall = new T.Color('#d5e3e1'); sc.background = wall; sc.environment = env; sc.environmentIntensity = .55; sc.fog = new T.Fog(wall, 26, 60);
    const key = new T.DirectionalLight('#fff6e8', 2.1); key.position.set(-6, 13, 7); key.castShadow = true;
    const q = o.shadow || 9; Object.assign(key.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: 1, far: 34 }); key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .03; key.shadow.radius = 5;
    const fill = new T.DirectionalLight('#dcecff', .5); fill.position.set(8, 6, 4);
    sc.add(key, fill, new T.HemisphereLight('#ffffff', '#b9c9c6', .55));
    if (floor) { const f = mesh(new T.PlaneGeometry(160, 160), std({ color: '#dfe9e7', roughness: .85 }), [0, 0, 0], false); f.rotation.x = -Math.PI / 2; sc.add(f); }
    const st = { scene: sc, labels: [], drags: [], view: { target: V(...(o.target || target)), dir: V(...(o.dir || dir)).normalize(), size: o.size || size, az: o.az ?? az } };
    st.label = (text, cls = '') => { const e = document.createElement('div'); e.className = 'lb ' + cls; e.textContent = text; e.hidden = true; lbs.append(e); const l = { e, pos: V(0, 0, 0), on: true, set(t) { if (e.textContent !== t) e.textContent = t; } }; st.labels.push(l); return l; };
    st.drag = (obj, h) => st.drags.push({ obj, ...h });
    return st;
  };
  let W = 1, H = 1;
  b.home = () => {
    const { target: t, dir: d, size: s, az: a } = b.stage.view, fv = T.MathUtils.degToRad(cam.fov) / 2, fh = Math.atan(Math.tan(fv) * cam.aspect);
    const dist = Math.max(s[1] / 2 / Math.tan(fv), s[0] / 2 / Math.tan(fh)) + 1.5;
    ctl.target.copy(t); cam.position.copy(t).addScaledVector(d, dist); ctl.minDistance = dist * .4; ctl.maxDistance = dist * 1.35;
    const az0 = Math.atan2(d.x, d.z); ctl.minAzimuthAngle = az0 - a; ctl.maxAzimuthAngle = az0 + a;
    b.stage.scene.fog.near = dist * 1.25; b.stage.scene.fog.far = dist * 2.6; ctl.update();
  };
  b.show = st => { b.stage?.labels.forEach(l => l.e.hidden = true); b.stage = st; b.home(); };
  const resize = () => { const r = view.getBoundingClientRect(); if (!r.width || !r.height) return; const wasW = W; W = r.width; H = r.height; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); if (b.stage && (wasW === 1 || true)) b.home(); };
  new ResizeObserver(resize).observe(view); resize();

  /* 끌기: 물체를 잡으면 시점 회전을 잠깐 꺼요 */
  const ray = new T.Raycaster(), P = new T.Vector2(); let act = null;
  const aim = e => { const r = cv.getBoundingClientRect(); P.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(P, cam); return ray; };
  const pick = e => { aim(e); let best = null; for (const d of b.stage.drags) { if (d.off?.()) continue; const h = ray.intersectObject(d.obj, true)[0]; if (h && (!best || h.distance < best.h.distance)) best = { d, h }; } return best; };
  cv.addEventListener('pointerdown', e => { if (act) return; const p = pick(e); if (!p) return; act = { d: p.d, id: e.pointerId }; ctl.enabled = false; try { cv.setPointerCapture(e.pointerId); } catch {} cv.style.cursor = 'grabbing'; p.d.start?.(ray.ray, p.h.point); }, true);
  cv.addEventListener('pointermove', e => { if (act) { if (e.pointerId === act.id) { aim(e); act.d.move(ray.ray); } } else if (e.pointerType === 'mouse' && !e.buttons) cv.style.cursor = pick(e) ? 'pointer' : 'grab'; }, true);
  const end = e => { if (!act || e.pointerId !== act.id) return; act.d.end?.(); act = null; ctl.enabled = true; cv.style.cursor = 'grab'; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => cv.addEventListener(n, end));
  b.dragging = () => !!act;

  const v = V(0, 0, 0); let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame); if (document.hidden || !b.stage) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; ctl.update(); b.stage.tick?.(dt, now / 1000);
    for (const l of b.stage.labels) {
      if (!l.on) { l.e.hidden = true; continue; }
      v.copy(l.pos).project(cam); const hide = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05; l.e.hidden = hide;
      if (!hide) l.e.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px) translate(-50%,-50%)`;
    }
    R.render(b.stage.scene, cam);
  }
  requestAnimationFrame(frame);
  return b;
}
/* 화면에서 고른 점을 어떤 평면 위 좌표로 */
export function onPlane(ray, normal, point) { const p = new T.Plane().setFromNormalAndCoplanarPoint(normal, point), o = V(0, 0, 0); return ray.intersectPlane(p, o) ? o : null; }

/* ---------- 도선을 따라 흐르는 전류 화살표 ---------- */
export function flow(curveObj, n, size = .13, color = '#ffc21a') {
  const g = new T.ConeGeometry(size, size * 2.5, 14); const grp = new T.Group();
  const A = new T.InstancedMesh(g, mat.flat(color), n), g2 = new T.ConeGeometry(size * 1.32, size * 3.2, 14), B = new T.InstancedMesh(g2, new T.MeshBasicMaterial({ color: '#4a3100', side: T.BackSide, toneMapped: false }), n);
  A.frustumCulled = B.frustumCulled = false; grp.add(B, A); let ph = 0; const m = new T.Matrix4(), q = new T.Quaternion(), up = V(0, 1, 0), s = V(1, 1, 1);
  const N = 400, pts = curveObj.getSpacedPoints(N), tan = pts.map((p, i) => pts[Math.min(N, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize());
  grp.update = (i, dt) => { // i: -1~1, + 는 곡선 진행 방향
    ph = (ph + i * dt * .45 / n * 4 + 1) % 1; const k = clamp(Math.abs(i) * 3.2, 0, 1) * (.75 + .45 * Math.min(1, Math.abs(i))); grp.visible = k > .12;
    if (!grp.visible) return;
    for (let j = 0; j < n; j++) { const u = (j / n + ph) % 1, a = Math.round(u * N), t = tan[a].clone().multiplyScalar(i < 0 ? -1 : 1); q.setFromUnitVectors(up, t); s.setScalar(k * Math.min(1, u * 12, (1 - u) * 12)); m.compose(pts[a], q, s); A.setMatrixAt(j, m); B.setMatrixAt(j, m); }
    A.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true;
  };
  return grp;
}
/* 굵은 화살표(힘·속도) */
export function arrow3(color, r = .09) {
  const g = new T.Group(), m = mat.flat(color), s = new T.Mesh(cyl(r, 1, 16), m), h = new T.Mesh(new T.ConeGeometry(r * 2.4, r * 5, 20), m); g.add(s, h);
  g.set = (from, dirv, len) => { g.visible = len > .12; if (!g.visible) return; g.position.copy(from); g.quaternion.setFromUnitVectors(V(0, 1, 0), dirv.clone().normalize()); const L = Math.max(.01, len - r * 5); s.scale.y = L; s.position.y = L / 2; h.position.y = L + r * 2.5; };
  return g;
}

/* ---------- 시간 그래프 ---------- */
export function scope(cv, traces, span = 6) {
  const x = cv.getContext('2d'), D = []; let t = 0;
  const o = { push(dt, ...vals) { t += dt; D.push([t, ...vals]); while (D.length && D[0][0] < t - span) D.shift(); }, clear() { D.length = 0; },
    draw() {
      const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), W = r.width, H = r.height; if (!W) return;
      if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
      x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); const L = W < 520 ? 104 : 168, w = W - L - 16, n = traces.length;
      traces.forEach((tr, k) => {
        const h = H / n, cy = h * k + h / 2, a = h / 2 - 7; x.strokeStyle = '#d3dedd'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, cy + .5); x.lineTo(W - 16, cy + .5); x.stroke();
        if (k) { x.beginPath(); x.moveTo(0, h * k + .5); x.lineTo(W, h * k + .5); x.stroke(); }
        x.fillStyle = tr.color; x.font = `700 ${W < 520 ? 12.5 : 14}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`; x.textBaseline = 'middle';
        (W < 520 && tr.short ? tr.short : tr.name).split('\n').forEach((s, i, A) => x.fillText(s, 14, cy + (i - (A.length - 1) / 2) * 17));
        x.strokeStyle = tr.color; x.lineWidth = 2.4; x.lineJoin = 'round'; x.beginPath(); D.forEach((p, i) => { const X = L + w * (1 - (t - p[0]) / span), Y = cy - clamp(p[k + 1], -1, 1) * a; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke();
        const e = D[D.length - 1]; if (e) { x.fillStyle = tr.color; x.beginPath(); x.arc(L + w, cy - clamp(e[k + 1], -1, 1) * a, 4, 0, 7); x.fill(); }
      });
    } };
  return o;
}

/* ---------- 조작판 ---------- */
export function seg(id, fn) { const el = $(id); el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; el.set(b.dataset.v); fn(b.dataset.v); }); el.set = v => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v))); return el; }
export const html = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
export function chrome(app, bench) {
  $('home').onclick = () => bench.home();
  $('wide').onclick = () => { const on = app.classList.toggle('wide'); $('wide').setAttribute('aria-pressed', on); if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen(); };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && app.classList.contains('wide')) { app.classList.remove('wide'); $('wide').setAttribute('aria-pressed', false); } });
}
export function todo(el) { const s = {}; return { ok(k) { if (s[k]) return; s[k] = 1; el.querySelector(`[data-k="${k}"]`)?.classList.add('ok'); } }; }
