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
export const scuffT = () => scuff();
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
const phy = o => new T.MeshPhysicalMaterial(o);
const scuff = (() => { let t; return () => t ??= (() => { const q = tex(256, 256, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.globalAlpha = .05 + rnd() * .14; x.strokeStyle = rnd() > .5 ? '#fff' : '#222'; const a = rnd() * w, b = rnd() * h, l = 4 + rnd() * 40; x.beginPath(); x.moveTo(a, b); x.lineTo(a + l, b + (rnd() - .5) * 5); x.stroke(); } x.globalAlpha = 1; }, false); q.wrapS = q.wrapT = T.RepeatWrapping; return q; })(); })();
export const mat = {
  copper: () => std({ color: '#d2703a', metalness: 1, roughness: .24 }),
  steel: () => std({ color: '#cfd6d9', metalness: 1, roughness: .34, roughnessMap: null }),
  brushed: () => std({ color: '#c3cbce', metalness: 1, roughness: .55, roughnessMap: scuff() }),
  brass: () => std({ color: '#dba845', metalness: 1, roughness: .24 }),
  dark: () => phy({ color: '#1d2a30', metalness: .1, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }),
  white: () => std({ color: '#eef1f0', roughness: .5 }),
  rubber: c => std({ color: c, roughness: .55 }),
  wood: () => { const m = woodTex('#7c4c2d', '#3f2413'), b = m.clone(); b.colorSpace = ''; m.wrapS = m.wrapT = T.RepeatWrapping; return phy({ map: m, roughness: .42, clearcoat: .55, clearcoatRoughness: .22, bumpMap: b, bumpScale: .6 }); },
  paint: (c, r = .35) => phy({ color: c, roughness: r + .08, clearcoat: 1, clearcoatRoughness: .1 }),
  glass: (c = '#ffffff', o = .22) => phy({ color: c, transparent: true, opacity: o, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.6, side: T.DoubleSide, depthWrite: false }),
  flat: (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o })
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
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
// 사진 스튜디오처럼 길쭉한 조명판 몇 개로 금속·유리에 또렷한 빛줄기를 만들어요
function studioEnv(R) {
  const s = new T.Scene(), room = new T.Mesh(new T.SphereGeometry(20, 32, 20), new T.MeshBasicMaterial({ side: T.BackSide, map: tex(16, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#41606a'); g.addColorStop(.5, '#1c343d'); g.addColorStop(1, '#141d20'); x.fillStyle = g; x.fillRect(0, 0, w, h); }) })); s.add(room);
  const pan = (w, h, p, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  pan(11, 3, [0, 11, 5], '#fff4e2', 9); pan(2.2, 9, [-11, 4, 5], '#fff1dc', 8); pan(1.6, 10, [11, 4, 3], '#bfe4ff', 7); pan(9, 1.2, [0, 5, -12], '#d4efff', 6); pan(5, 1.6, [3, 2.5, 13], '#ffffff', 2.2);
  const p = new T.PMREMGenerator(R), t = p.fromScene(s, .012).texture; p.dispose(); return t;
}
const backdrop = () => tex(1024, 640, (x, w, h) => { x.fillStyle = '#0b1d24'; x.fillRect(0, 0, w, h); const g = x.createRadialGradient(w * .5, h * .42, 10, w * .5, h * .46, w * .62); g.addColorStop(0, '#3f6f78'); g.addColorStop(.4, '#24474f'); g.addColorStop(1, 'rgba(11,29,36,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); const d = x.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const n = (rnd() - .5) * 5; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } x.putImageData(d, 0, 0); });

export function createBench(host, { target = [0, 1.6, 0], dir = [0, .5, 1], size = [12, 6], az = 1.25 } = {}) {
  const view = host.querySelector('.view'), cv = view.querySelector('canvas.gl'), lbs = view.querySelector('.lbs');
  let R;
  try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
  catch { const d = document.createElement('p'); d.className = 'nogl'; d.textContent = '이 기기에서는 입체 화면을 켤 수 없어요. 크롬이나 사파리를 최신으로 바꾸고 다시 열어 주세요.'; view.append(d); throw new Error('no webgl'); }
  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const env = studioEnv(R), wall = backdrop();
  const cam = new T.PerspectiveCamera(28, 1, .1, 200), tgt = V(...target);
  const ctl = new T.OrbitControls(cam, cv); ctl.enablePan = false; ctl.enableDamping = true; ctl.dampingFactor = .12; ctl.rotateSpeed = .7;
  ctl.minPolarAngle = .25; ctl.maxPolarAngle = 1.5;
  // 빛 번짐: 밝은 전류·전구에만. 느린 기기에서는 스스로 꺼져요.
  const comp = new T.EffectComposer(R, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })), rp = new T.RenderPass(new T.Scene(), cam), bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), .24, .45, 1.7); comp.addPass(rp); comp.addPass(bloom); comp.addPass(new T.OutputPass());
  const b = { R, cam, ctl, cv, view, stage: null, q: matchMedia('(pointer:coarse)').matches && !/[?&]q=2/.test(location.search) ? 1 : 2, bloom, fix: /[?&]q=2/.test(location.search) };
  const fade = tex(512, 512, (x, w) => { const g = x.createRadialGradient(256, 256, 30, 256, 256, 256); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#aaa'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, w); }, false);

  b.newStage = (o = {}) => {
    const sc = new T.Scene(); sc.background = wall; sc.environment = env; sc.environmentIntensity = o.env ?? 1.05;
    const key = new T.SpotLight('#ffedd2', 620, 0, .62, .75, 2); key.position.set(-6.5, 13, 8.5); key.target.position.set(...(o.target || target)); key.castShadow = true; { const z = b.q === 2 ? 2048 : 1024; key.shadow.mapSize.set(z, z); }; key.shadow.camera.near = 4; key.shadow.camera.far = 34; key.shadow.bias = -.0003; key.shadow.normalBias = .03; key.shadow.radius = 4;
    const rim = new T.DirectionalLight('#8fd0ff', 1.5); rim.position.set(7, 6, -9); const fill = new T.DirectionalLight('#cfe6ff', .45); fill.position.set(6, 5, 9);
    sc.add(key, key.target, rim, fill);
    const fl = new T.Mesh(new T.CircleGeometry(17, 72), new T.MeshStandardMaterial({ color: '#31525a', roughness: .42, metalness: .15, transparent: true, alphaMap: fade, depthWrite: false })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; fl.renderOrder = -5; sc.add(fl);
    const st = { scene: sc, labels: [], drags: [], key, view: { target: V(...(o.target || target)), dir: V(...(o.dir || dir)).normalize(), size: o.size || size, az: o.az ?? az } };
    st.label = (text, cls = '') => { const e = document.createElement('div'); e.className = 'lb ' + cls; e.textContent = text; e.hidden = true; lbs.append(e); const l = { e, pos: V(0, 0, 0), on: true, set(t) { if (e.textContent !== t) e.textContent = t; } }; st.labels.push(l); return l; };
    st.drag = (obj, h) => st.drags.push({ obj, ...h });
    return st;
  };
  let W = 1, H = 1, fly = null;
  const homePose = () => { const { target: t, dir: d, size: s } = b.stage.view, fv = T.MathUtils.degToRad(cam.fov) / 2, fh = Math.atan(Math.tan(fv) * cam.aspect), dist = Math.max(s[1] / 2 / Math.tan(fv), s[0] / 2 / Math.tan(fh)) + 1.5; return { t: t.clone(), p: t.clone().addScaledVector(d, dist), dist }; };
  const lim = on => { const h = homePose(), d = b.stage.view.dir, a = Math.atan2(d.x, d.z), z = b.stage.view.az; ctl.minDistance = on ? h.dist * .35 : 0; ctl.maxDistance = on ? h.dist * 1.35 : 99; ctl.minAzimuthAngle = on ? a - z : -Infinity; ctl.maxAzimuthAngle = on ? a + z : Infinity; };
  b.home = (smooth = false) => { const h = homePose(); if (smooth && !still) { b.flyTo(h.p, h.t, .8); return; } fly = null; ctl.enabled = true; ctl.target.copy(h.t); cam.position.copy(h.p); lim(true); ctl.update(); };
  b.flyTo = (p, t, dur, from, done) => { lim(false); if (from) { cam.position.copy(from.p); ctl.target.copy(from.t); } fly = { p0: cam.position.clone(), t0: ctl.target.clone(), p, t, dur, k: 0, done }; ctl.enabled = false; };
  // 첫 장면: 가까이에서 시작해 실험대 전체로 물러나요
  b.intro = (p, t, dur = 3.4) => { if (still) return b.home(); const h = homePose(); b.flyTo(h.p, h.t, dur, { p: V(...p), t: V(...t) }); };
  b.show = st => { b.stage?.labels.forEach(l => l.e.hidden = true); b.stage = st; rp.scene = st.scene; b.home(); };
  const resize = () => { const r = view.getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; const pr = Math.min(devicePixelRatio || 1, b.q === 2 ? 2 : b.q === 1 ? 1.5 : 1.25); R.setPixelRatio(pr); R.setSize(W, H, false); comp.setPixelRatio(pr); comp.setSize(W, H); cam.aspect = W / H; const a = 1024 / 640, k = cam.aspect / a; wall.repeat.set(k < 1 ? k : 1, k < 1 ? 1 : 1 / k); wall.offset.set((1 - wall.repeat.x) / 2, (1 - wall.repeat.y) / 2); cam.updateProjectionMatrix(); if (b.stage) { if (fly) { const h = homePose(); fly.p = h.p; fly.t = h.t; } else b.home(); } };
  new ResizeObserver(resize).observe(view); resize();

  /* 끌기: 물체를 잡으면 시점 회전을 잠깐 꺼요 */
  const ray = new T.Raycaster(), P = new T.Vector2(); let act = null;
  const aim = e => { const r = cv.getBoundingClientRect(); P.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(P, cam); return ray; };
  const pick = e => { aim(e); let best = null; for (const d of b.stage.drags) { if (d.off?.()) continue; const h = ray.intersectObject(d.obj, true)[0]; if (h && (!best || h.distance < best.h.distance)) best = { d, h }; } return best; };
  cv.addEventListener('pointerdown', e => { snd.wake(); b.stage.touch?.(); if (fly) { fly.dur = Math.min(fly.dur, fly.k * fly.dur + .35); } if (act) return; const p = pick(e); if (!p) return; act = { d: p.d, id: e.pointerId }; ctl.enabled = false; try { cv.setPointerCapture(e.pointerId); } catch {} cv.style.cursor = 'grabbing'; p.d.start?.(ray.ray, p.h.point); }, true);
  cv.addEventListener('pointermove', e => { if (act) { if (e.pointerId === act.id) { aim(e); act.d.move(ray.ray); } } else if (e.pointerType === 'mouse' && !e.buttons) { const p = pick(e); cv.style.cursor = p ? 'pointer' : 'grab'; b.hover = p?.d || null; } }, true);
  const end = e => { if (!act || e.pointerId !== act.id) return; act.d.end?.(); act = null; ctl.enabled = !fly; cv.style.cursor = 'grab'; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => cv.addEventListener(n, end));
  b.dragging = () => act?.d || null;

  const v = V(0, 0, 0); let last = performance.now(), acc = 0, nf = 0;
  function frame(now) {
    requestAnimationFrame(frame); if (document.hidden || !b.stage) { last = now; acc = nf = 0; return; }
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now;
    // 2초마다 속도를 보고 느리면 화질을 한 단계 낮춰요
    if (raw < .5) { acc += raw; nf++; } if (acc > 2) { const f = nf / acc; acc = nf = 0; if (f < 40 && b.q > 0 && !b.fix) { b.q--; resize(); } }
    if (fly) { fly.k = Math.min(1, fly.k + dt / fly.dur); const e = fly.k < .5 ? 4 * fly.k ** 3 : 1 - (-2 * fly.k + 2) ** 3 / 2; cam.position.lerpVectors(fly.p0, fly.p, e); ctl.target.lerpVectors(fly.t0, fly.t, e); cam.lookAt(ctl.target); if (fly.k >= 1) { const d = fly.done; fly = null; lim(true); ctl.enabled = !act; d?.(); } } else ctl.update();
    b.flying = !!fly; b.stage.tick?.(dt, now / 1000);
    for (const l of b.stage.labels) {
      if (!l.on || (fly && fly.dur > 1)) { l.e.hidden = true; continue; }
      v.copy(l.pos).project(cam); const hide = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05; l.e.hidden = hide;
      if (!hide) { const hw = l.e.offsetWidth / 2 + 6, X = clamp((v.x + 1) / 2 * W, hw, W - hw); l.e.style.transform = `translate(${X.toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px) translate(-50%,-50%)`; }
    }
    if (b.q > 0) comp.render(); else R.render(b.stage.scene, cam);
  }
  requestAnimationFrame(frame);
  return b;
}

/* ---------- 소리 (파일 없이 바로 만들어요) ---------- */
export const snd = (() => {
  let A = null, out, mute = false; try { mute = localStorage.getItem('ss-lab-mute') === '1'; } catch {}
  let hum = null; const o = {
    get mute() { return mute; }, set mute(m) { mute = m; try { localStorage.setItem('ss-lab-mute', m ? '1' : '0'); } catch {} if (out) out.gain.setTargetAtTime(m ? 0 : .5, A.currentTime, .03); },
    wake() { if (!A) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createGain(); out.gain.value = mute ? 0 : .5; out.connect(A.destination); } if (A.state === 'suspended') A.resume(); },
    hum(k, f = 98) { if (!A) return; if (!hum) { const g = A.createGain(), lp = A.createBiquadFilter(); lp.type = 'lowpass'; g.gain.value = 0; lp.connect(g); g.connect(out); const os = [1, 2.005, 3.01].map((m, i) => { const x = A.createOscillator(), q = A.createGain(); x.type = i ? 'triangle' : 'sawtooth'; q.gain.value = [.5, .5, .25][i]; x.connect(q); q.connect(lp); x.start(); return [x, m]; }); hum = { g, lp, os }; } const t = A.currentTime; hum.g.gain.setTargetAtTime(k < .04 ? 0 : Math.min(.13, k * .12), t, .05); hum.lp.frequency.setTargetAtTime(180 + k * 900, t, .05); hum.os.forEach(([x, m]) => x.frequency.setTargetAtTime(f * m * (1 + k * .06), t, .05)); },
    tone(f, d = .15, v = .2, type = 'sine', f2 = f) { if (!A || mute) return; const x = A.createOscillator(), g = A.createGain(), t = A.currentTime; x.type = type; x.frequency.setValueAtTime(f, t); x.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d); x.connect(g); g.connect(out); x.start(t); x.stop(t + d + .02); },
    noise(d = .1, v = .2, f = 1800, q = 1) { if (!A || mute) return; const n = Math.floor(A.sampleRate * d), B = A.createBuffer(1, n, A.sampleRate), D = B.getChannelData(0); for (let i = 0; i < n; i++) D[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(); s.buffer = B; F.type = 'bandpass'; F.frequency.value = f; F.Q.value = q; g.gain.value = v; s.connect(F); F.connect(g); g.connect(out); s.start(); },
    tap() { o.noise(.03, .12, 2600, 2); }, metal() { [1240, 1870, 2960].forEach((f, i) => o.tone(f, .22 - i * .05, .05)); o.noise(.05, .16, 900); }, plop() { o.tone(420, .1, .22, 'sine', 980); }, ok() { o.tone(660, .16, .12); setTimeout(() => o.tone(990, .26, .12), 90); }
  }; return o;
})();
document.addEventListener('visibilitychange', () => { if (document.hidden) snd.hum(0); });

/* ---------- 도선을 흐르는 빛 ---------- */
export const CURC = '#38e8ff';
// 도선 재질: 전류가 흐르면 밝은 빛 덩어리가 도선을 따라 달려요. u 는 도선 길이 방향(0~1), reps 는 빛 덩어리 수
export function wireMat(base, reps, off = 0, gain = 1) {
  const u = { uI: { value: 0 }, uD: { value: 1 }, uP: { value: 0 }, uK: { value: reps }, uO: { value: off } };
  base.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=uv.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL;uniform float uI,uD,uP,uK,uO;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float s=fract((vL*uK+uO)*uD-uP); float c=smoothstep(.18,.86,s)*(1.-smoothstep(.93,1.,s)); vec3 cc=vec3(.02,.62,.86); float k=min(1.,uI*1.8)*(.55+.45*c); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.,.05,.07),k); roughnessFactor=mix(roughnessFactor,.8,k); metalnessFactor*=1.-k; totalEmissiveRadiance+=cc*(min(1.,uI*2.)*.1+pow(c,1.4)*min(1.7,.6+uI)*step(.001,uI)*${(1.6 * gain).toFixed(2)}); }`);
  };
  base.customProgramCacheKey = () => 'wire' + gain; base.u = u; if (!base.defines) base.defines = {}; base.defines.USE_UV = ''; return base;
}
// 전류 하나를 여러 도선이 같이 써요
export function current(...mats) { let ph = 0; return { mats, set(i, dt) { const a = Math.abs(i), k = a < .035 ? 0 : clamp(.3 + a * .9, 0, 1.25); ph = (ph + dt * (.55 + 1.9 * Math.min(1.3, a))) % 1; this.mats.forEach(m => { const u = m.u; u.uI.value += (k - u.uI.value) * (1 - Math.exp(-dt * 22)); if (u.uI.value < .004) u.uI.value = 0; if (k) u.uD.value = i > 0 ? 1 : -1; u.uP.value = ph; }); } }; }
// 방향을 알려 주는 큰 화살표 하나. pts: 화살표가 놓일 길(진행 방향이 +)
export function bigArrow(pts, r = .075, head = .26, color = CURC, edge = 0) {
  const em = new T.MeshBasicMaterial({ color: '#04151b', side: T.BackSide, transparent: true });
  const g = new T.Group(), m = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(1.3), transparent: true, opacity: 1 }), mk = P => { const c = curve(P), k = new T.Group(), n = c.getPointAt(.78), t = c.getTangentAt(.86), body = curve(c.getSpacedPoints(24).slice(0, 20)); k.add(new T.Mesh(tube(body, r, 30, 12), m)); const h = new T.Mesh(new T.ConeGeometry(head, head * 2.1, 24), m); h.position.copy(n).addScaledVector(t, head * .9); h.quaternion.setFromUnitVectors(V(0, 1, 0), t); k.add(h); const e = new T.Mesh(new T.SphereGeometry(r, 12, 8), m); e.position.copy(c.getPointAt(0)); k.add(e); if (edge) { k.add(new T.Mesh(tube(body, r + edge, 30, 12), em)); const o = new T.Mesh(new T.ConeGeometry(head + edge * 1.7, head * 2.1 + edge * 3.4, 24), em); o.position.copy(h.position); o.quaternion.copy(h.quaternion); k.add(o); } g.add(k); return k; };
  const P = pts.map(p => p.isVector3 ? p : V(...p)), f = mk(P), b = mk(P.slice().reverse()); let s = 0; g.visible = false;
  g.set = (i, dt) => { const on = Math.abs(i) > .07 ? 1 : 0; s += (on - s) * (1 - Math.exp(-dt * 16)); g.visible = s > .03; if (on) { f.visible = i > 0; b.visible = i <= 0; } m.opacity = em.opacity = s; };
  return g;
}
/* 화면에서 고른 점을 어떤 평면 위 좌표로 */
export function onPlane(ray, normal, point) { const p = new T.Plane().setFromNormalAndCoplanarPoint(normal, point), o = V(0, 0, 0); return ray.intersectPlane(p, o) ? o : null; }

/* 굵은 화살표(힘·속도) */
export function arrow3(color, r = .09) {
  const g = new T.Group(), m = mat.flat(color), s = new T.Mesh(cyl(r, 1, 16), m), h = new T.Mesh(new T.ConeGeometry(r * 2.4, r * 5, 20), m); g.add(s, h);
  g.set = (from, dirv, len) => { g.visible = len > .12; if (!g.visible) return; g.position.copy(from); g.quaternion.setFromUnitVectors(V(0, 1, 0), dirv.clone().normalize()); const L = Math.max(.01, len - r * 5); s.scale.y = L; s.position.y = L / 2; h.position.y = L + r * 2.5; };
  return g;
}

/* ---------- 시간 그래프 (오실로스코프처럼) ---------- */
export const FONT = s => `700 ${s}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
export function fitCv(cv) { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), W = r.width, H = r.height, x = cv.getContext('2d'); if (!W) return null; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); return { x, W, H }; }
function nameAt(x, tr, cy, W) { x.fillStyle = tr.color; x.font = FONT(W < 520 ? 12.5 : 14); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(tr.name, 16, cy); }
export function scope(cv, traces, span = 6) {
  const D = []; let t = 0, cur = null, geo = null;
  return { set cur(v) { cur = v; }, at(e) { if (!geo || !D.length) return null; const T = t - (1 - clamp((e.clientX - cv.getBoundingClientRect().left - geo[0]) / geo[1], 0, 1)) * span; cur = D.reduce((m, p) => Math.abs(p[0] - T) < Math.abs(m[0] - T) ? p : m); return cur.m; }, push(dt, ...vals) { t += dt; const p = [t, ...vals]; p.m = this.meta; D.push(p); while (D.length && D[0][0] < t - span) D.shift(); }, clear() { D.length = 0; },
    draw() {
      const f = fitCv(cv); if (!f) return; const { x, W, H } = f, L = W < 520 ? 96 : 150, w = W - L - 18, n = traces.length; geo = [L, w]; x.font = FONT(12); x.textAlign = 'center'; x.textBaseline = 'middle'; for (let k = Math.ceil(t - span); k <= t; k++) { const X = L + w * (1 - (t - k) / span); x.strokeStyle = 'rgba(160,205,215,.14)'; x.lineWidth = 1; x.beginPath(); x.moveTo(X, 0); x.lineTo(X, H); x.stroke(); } x.strokeStyle = 'rgba(200,228,232,.6)'; x.beginPath(); x.moveTo(L, 0); x.lineTo(L, H); x.stroke(); x.fillStyle = '#a9c4c9'; x.textAlign = 'right'; x.fillText('시간', W - 18, H - 8);
      traces.forEach((tr, k) => {
        const h = H / n, cy = h * k + h / 2, a = h / 2 - 6; x.strokeStyle = 'rgba(160,205,215,.22)'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, cy + .5); x.lineTo(W - 18, cy + .5); x.stroke(); nameAt(x, tr, cy, W);
        x.strokeStyle = tr.color; x.lineWidth = 2.4; x.lineJoin = 'round'; x.beginPath(); D.forEach((p, i) => { const X = L + w * (1 - (t - p[0]) / span), Y = cy - clamp(p[k + 1], -1, 1) * a; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke();
        const e = D[D.length - 1]; if (e) { x.fillStyle = tr.color; x.beginPath(); x.arc(L + w, cy - clamp(e[k + 1], -1, 1) * a, 4, 0, 7); x.fill(); }
        if (cur) { const X = L + w * (1 - (t - cur[0]) / span); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(X, h * k); x.lineTo(X, h * k + h); x.stroke(); x.fillStyle = tr.color; x.beginPath(); x.arc(X, cy - clamp(cur[k + 1], -1, 1) * a, 5.5, 0, 7); x.fill(); }
      });
    } };
}

/* ---------- 살아 움직이는 공식 ----------
   parts: 글자 { k, sym, name, color } 또는 기호 문자열, 분수 { top:[..], bot:[..] }.  set({k:{t:'표시 글', n:0~1 크기, v:값}}) */
export function formula(el, parts) {
  const R = {}, item = p => { if (typeof p === 'string') return `<span class="op">${p}</span>`; if (p.top) return `<span class="frac"><span>${p.top.map(item).join('')}</span><span>${p.bot.map(item).join('')}</span></span>`; return `<span class="sy${p.up ? ' up' : ''}" data-k="${p.k}" style="--c:${p.color}"><b>${p.sym}</b><small>${p.name}</small><em></em><i><u></u></i></span>`; };
  el.innerHTML = parts.map(item).join(''); el.querySelectorAll('.sy').forEach(e => R[e.dataset.k] = { e, b: e.querySelector('b'), m: e.querySelector('em'), u: e.querySelector('u'), n: 0, last: null, tr: '', hold: 0 });
  return { set(vals, dt) { for (const k in vals) { const r = R[k], o = vals[k]; if (!r) continue; r.n += (clamp(o.n, 0, 1) - r.n) * (1 - Math.exp(-dt * 14)); r.hold -= dt; const a = Math.abs(o.v ?? 0), q = o.q ?? .02; if (r.last === null) r.last = a; const d = a - r.last; if (Math.abs(d) > q) { r.tr = d > 0 ? '▲' : '▼'; r.hold = .5; r.last = a; } else if (r.hold < 0) r.tr = ''; r.u.style.transform = `scaleX(${r.n.toFixed(3)})`; const t = `${o.t}<span class="tr">${r.tr}</span>`; if (r.t !== t) { r.t = t; r.m.innerHTML = t; } } } };
}
// 중학교·고등학교 고르기. 모든 실험실이 같은 선택을 기억해요.
export function level(fn) { let v = '고'; try { v = localStorage.getItem('ss-lab-level') || '고'; } catch {} { const q = new URLSearchParams(location.search).get('l'); if (q) v = q === 'm' ? '중' : '고'; } /* QR로 들어오면 주소에 담긴 학교급 */ const el = seg('level', x => { try { localStorage.setItem('ss-lab-level', x); } catch {} document.body.dataset.level = x; fn(x); }); el.set(v); document.body.dataset.level = v; fn(v); return () => document.body.dataset.level; }

/* ---------- 조작판 ---------- */
export function seg(id, fn) { const el = $(id); el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; el.set(b.dataset.v); fn(b.dataset.v); }); el.set = v => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v))); return el; }
export const html = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; if (el.id === 'say') { const c = $('cap'); if (c) c.innerHTML = h; } } };
/* 새 배치(app 에 class="v2"): 휴대폰은 [실험 화면 | 탭 | 칸 하나], PC는 오른쪽에 [과제 | 지금 일어난 일 | 조작·설명 탭]. 둘 다 스크롤 없이 한 화면 */
function layoutV2(app) {
  document.documentElement.classList.add('v2x'); const dock = app.querySelector('.dock'), bar = app.querySelector('.bar'), mq = matchMedia('(max-width:820px),(max-width:960px) and (max-height:480px) and (orientation:landscape)');
  const lv = $('level'); if (lv) { bar.append(lv); lv.classList.add('lvb'); lv.querySelectorAll('button').forEach(b => { const t = b.textContent; b.innerHTML = `${t[0]}<span>${t.slice(1)}</span>`; b.setAttribute('aria-label', t); }); } const gr = dock.querySelector('.grade'); if (gr) bar.append(gr); dock.querySelector('.lv')?.remove();
  const quest = dock.querySelector('.quest'), live = dock.querySelector('.live'), mk = d => { const e = document.createElement('div'); e.className = 'pn'; e.dataset.d = d; return e; }, pd = mk('do'), ps = mk('set'), pm = mk('more');
  [...dock.children].forEach(e => { if (e === quest || e === live) return; const put = x => { if ((x.dataset.g || (x.classList.contains('ctl') ? 'do' : 'more')) === 'do') return pd; return x.dataset.g === 'set' ? ps : pm; };
    if (e.matches('div[data-p]')) { const w = {}; [...e.children].forEach(c => { const t = put(c), k = t.dataset.d; if (!w[k]) { w[k] = document.createElement('div'); w[k].dataset.p = e.dataset.p; w[k].hidden = e.hidden; t.append(w[k]); } w[k].append(c); }); e.remove(); } else put(e).append(e); });
  quest.classList.add('pn'); quest.dataset.d = 'todo'; const nav = document.createElement('nav'); nav.className = 'dtabs'; nav.innerHTML = [['do', '조작'], ['todo', '과제'], ['gr', '그래프'], ['set', app.dataset.set || '용액'], ['more', '설명'], ['fx', '공식']].map(([d, t]) => `<button type="button" data-d="${d}">${t}${d === 'todo' ? ' <i></i>' : ''}</button>`).join('');
  if (!ps.children.length) nav.querySelector('[data-d=set]').remove(); if (!app.querySelector('.fx')) nav.querySelector('[data-d=fx]').remove(); nav.style.setProperty('--n', nav.children.length); dock.append(nav, pd, ps, pm); const go = d => { app.dataset.d = d; nav.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.d === d)); }; nav.onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.d); };
  const fit = () => { if (mq.matches) pm.prepend(live); else { dock.insertBefore(live, nav); if (!['do', 'set', 'more'].includes(app.dataset.d)) go('do'); } }; mq.addEventListener('change', fit); go('do'); fit();
  const qn = $('qn'), qi = nav.querySelector('i'), cp = () => { qi.textContent = qn.textContent.replace(/ /g, ''); }; new MutationObserver(cp).observe(qn, { childList: true, characterData: true, subtree: true }); cp();
  // 그래프·공식이 없는 화면에서는 그 탭도 숨겨요
  const sh = () => { for (const [d, q] of [['gr', '.scope'], ['fx', '.fx']]) { const e = app.querySelector(q), n = nav.querySelector(`[data-d=${d}]`); if (!n) continue; const off = !e || e.hidden || !!e.closest('.solo') && d === 'gr' || d === 'fx' && document.body.dataset.level === '중'; n.hidden = off; if (off && app.dataset.d === d) go('do'); } const n = nav.querySelector('[data-d=set]'); if (n) n.hidden = ![...ps.children].some(c => !c.hidden); if (n?.hidden && app.dataset.d === 'set') go('do'); }; new MutationObserver(sh).observe(ps, { attributes: true, subtree: true, attributeFilter: ['hidden'] }); new MutationObserver(sh).observe(app.querySelector('.stage'), { attributes: true, subtree: true, attributeFilter: ['hidden', 'class'] }); new MutationObserver(sh).observe(document.body, { attributes: true, attributeFilter: ['data-level'] }); sh();
}
/* QR: 지금 보는 탭과 중·고 설정까지 담아요. 로그인 없이 바로 열려요 */
function qrButton(app) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'qrb'; b.setAttribute('aria-label', 'QR 코드 보여 주기'); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v2h-2M14 20h2M18 20h2v-1"/></svg><span>QR</span>'; app.querySelector('.bar').append(b);
  const d = document.createElement('dialog'); d.className = 'qrd'; d.innerHTML = '<h2></h2><canvas></canvas><p>휴대폰 카메라로 비추면 바로 열려요.</p><p class="u"></p><button type="button" class="btn go">닫기</button>'; document.body.append(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('button')) d.close(); });
  b.onclick = async () => { const { default: make } = await import('../vendor/qr.js'), lv = $('level') ? (document.body.dataset.level === '중' ? '?l=m' : '?l=h') : '', url = location.origin + location.pathname.replace(/\.html$/, '') + lv + location.hash, q = make(url), n = q.getModuleCount(), c = d.querySelector('canvas'), k = Math.floor(1080 / (n + 8)); c.width = c.height = k * (n + 8); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#0b1d24'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect((j + 4) * k, (i + 4) * k, k, k); const tb = document.querySelector('#tabs [aria-selected=true]'); d.querySelector('h2').textContent = app.querySelector('h1').textContent + (tb ? ', ' + tb.textContent : ''); d.querySelector('.u').textContent = url.replace(/^https?:\/\//, ''); d.dataset.url = url; d.showModal(); };
}
export function chrome(app, bench) {
  if (app.classList.contains('v2')) layoutV2(app); qrButton(app);
  const by = document.createElement('span'); by.className = 'by'; by.textContent = 'made by 쿼카쌤'; app.querySelector('.bar').append(by); // 모든 실험실에 늘 붙어요
  $('home').onclick = () => bench.home(true); const mu = $('mute'), mi = () => { mu.setAttribute('aria-pressed', snd.mute); mu.setAttribute('aria-label', snd.mute ? '소리 켜기' : '소리 끄기'); }; mu.onclick = () => { snd.wake(); snd.mute = !snd.mute; mi(); }; mi(); document.addEventListener('click', e => { if (e.target.closest('button')) { snd.wake(); snd.tap(); } });
  $('wide').onclick = () => { const on = app.classList.toggle('wide'); $('wide').setAttribute('aria-pressed', on); if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen(); };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && app.classList.contains('wide')) { app.classList.remove('wide'); $('wide').setAttribute('aria-pressed', false); } });
}
/* 직접 해 보기: Q1, Q2 … 번호를 붙이고, 하나 끝낼 때마다 아주 쉬운 문제 하나를 화면에 띄워요.
   문제는 li 에 data-ask="질문|보기1|보기2|정답 번호(0부터)" 로 적으면 돼요 */
export function todo(el) {
  const s = {}, L = [...el.querySelectorAll('li')], show = () => { L.forEach(l => l.classList.remove('now')); const n = L.findIndex(l => !l.classList.contains('ok')); L[n]?.classList.add('now'); el.dataset.n = n < 0 ? '완료' : `Q${n + 1}`; if (!el.hidden && $('qn')) $('qn').textContent = el.dataset.n; }; L.forEach((l, i) => { l.dataset.q = `Q${i + 1}`; }); show();
  new MutationObserver(show).observe(el, { attributes: true, attributeFilter: ['hidden'] });
  return { ok(k) { if (s[k]) return; s[k] = 1; const l = el.querySelector(`[data-k="${k}"]`); if (!l) return; l.classList.add('ok', 'pop'); show(); snd.ok(); if (l.dataset.ask) setTimeout(() => ask(l.dataset.ask, el), 1400); } };
}
const askQ = []; let askE = null;
function ask(t, own) { if (askE) { askQ.push([t, own]); return; } if (own.hidden) return; const [q, a, b, ok] = t.split('|'), e = askE = document.createElement('div'), end = () => { e.remove(); askE = null; const n = askQ.shift(); if (n) ask(...n); }; e.className = 'ask'; e.setAttribute('role', 'group'); e.setAttribute('aria-label', '간단한 문제'); e.innerHTML = `<p>${q}</p><div><button type="button">${a}</button><button type="button">${b}</button></div><button type="button" class="x" aria-label="닫기">×</button>`; const B = e.querySelectorAll('div button'); B.forEach((x, i) => { x.onclick = () => { if (e.dataset.d) return; e.dataset.d = 1; B[+ok].classList.add('ok'); if (i !== +ok) x.classList.add('no'); else snd.ok(); e.querySelector('p').textContent = i === +ok ? '맞아요!' : `정답은 '${B[+ok].textContent}'예요.`; setTimeout(end, 2200); }; }); e.querySelector('.x').onclick = end; $('cap').after(e); }
/* 맺혔다가 떨어지는 물방울. hang(0~1): 끝에 매달려 자라요. fall(초): 떨어지며 출렁여요. 자리는 매달린 끝(위쪽)이에요 */
const dropG = new T.LatheGeometry([[.0, 0], [.028, -.005], [.034, -.05], [.052, -.1], [.088, -.16], [.115, -.22], [.12, -.27], [.108, -.32], [.076, -.36], [.036, -.38], [0, -.385]].map(p => new T.Vector2(...p)).reverse(), 28);
export function waterDrop(color = '#cfeefc') { const g = new T.Group(), m = new T.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: .16, transparent: true, opacity: .82, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.9, side: T.DoubleSide }), b = new T.Mesh(dropG, m), h = new T.Mesh(ballG, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9 })); h.position.set(-.045, -.2, .095); h.scale.set(.016, .03, .01); b.renderOrder = 8; h.renderOrder = 9; g.add(b, h); g.hang = u => { const w = .3 + .7 * Math.sqrt(u); g.scale.set(w, .15 + .85 * u * u + .12 * Math.sin(u * Math.PI), w); }; g.fall = t => { const k = .2 * Math.exp(-5 * t) * Math.cos(26 * t); g.scale.set(1 - k * .5, .84 + k, 1 - k * .5); }; g.hang(0); return g; }

/* ---------- x-y 그래프 ---------- */
/* 그래프를 누르거나 좌우로 끌기. plot(cv, get, x => …)로 쓰면 누른 가로값을 넘겨줘요. get()에 cur: 값을 주면 그 자리에 세로선을 그려요 */
export function onDrag(cv, fn) { let on = false; cv.style.touchAction = 'none'; cv.addEventListener('pointerdown', e => { on = true; try { cv.setPointerCapture(e.pointerId); } catch {} snd.wake(); fn(e); }); cv.addEventListener('pointermove', e => on && fn(e)); for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { on = false; }); }
/* 그래프를 눌러 멈췄을 때 화면에 뜨는 '이어서 보기' 단추 */
export function holdBar(go) { const e = document.createElement('button'); e.type = 'button'; e.className = 'hold'; e.hidden = true; e.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z"/></svg>이어서 보기'; $('cap').after(e); const s = v => { e.hidden = !v; }; e.onclick = () => { s(false); go(); }; return s; }
export function plot(cv, get, pick) { // get() → {x:[0,max,step], y:[min,max,step], xl, yl, vline, series:[{color,pts,dash,dots}]}
  const x = cv.getContext('2d'), hits = []; let map = null;
  if (pick) onDrag(cv, e => { if (cv._p !== draw || !map) return; const r = cv.getBoundingClientRect(); pick(clamp(map.a + (e.clientX - r.left - map.L) / map.w * (map.b - map.a), map.a, map.b)); });
  const draw = () => {
    cv._p = draw; cv.classList.toggle('tap', !!pick); const f = fitCv(cv); if (!f) return; const { W, H } = f;
    const o = get(), B = o.rows ? 52 : H > 220 ? 48 : 28; let L = o.rows ? 88 : 48, Tp = 30 + (H > 300 ? o.top || 0 : 0), w = W - L - 18, h = H - B - Tp;
    if (h > w * .8) { Tp += (h - w * .8) * (o.top ? .6 : .5); h = w * .8; } if (w > h * 1.8) { L += (w - h * 1.8) / 2; w = h * 1.8; } map = { L, w, a: o.x[0], b: o.x[1] }; const bt = Tp + h, X = v => L + (v - o.x[0]) / (o.x[1] - o.x[0]) * w, Y = v => Tp + h - (v - o.y[0]) / (o.y[1] - o.y[0]) * h, F = FONT;
    x.font = F(W < 360 ? 12 : 13); x.lineWidth = 1; x.textBaseline = 'middle';
    x.textAlign = 'right'; const ys = o.yt ? [o.y[0], ...o.yt] : []; if (!o.yt) for (let v = o.y[0]; v <= o.y[1] + 1e-6; v += o.y[2]) ys.push(v); const sk = o.yt || h / (ys.length - 1) >= 13 ? 1 : 2; for (const v of ys) { x.strokeStyle = v === o.y[0] ? 'rgba(200,228,232,.6)' : 'rgba(160,205,215,.16)'; x.beginPath(); x.moveTo(L, Y(v) + .5); x.lineTo(L + w, Y(v) + .5); x.stroke(); x.fillStyle = '#a9c4c9'; if (sk === 1 || Math.round((v - o.y[0]) / o.y[2]) % 2 === 0) x.fillText(o.brk && v === o.y[0] ? 0 : v, L - 7, Y(v)); }
    if (o.brk) { const a = Y(o.y[0]), m = (a + Y(o.yt[0])) / 2; x.strokeStyle = 'rgba(200,228,232,.8)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(L, a); x.lineTo(L, m + 7); x.lineTo(L - 5, m + 3); x.lineTo(L + 5, m - 3); x.lineTo(L, m - 7); x.lineTo(L, Tp); x.stroke(); x.lineWidth = 1; } // 0과 23 사이를 줄인 표시
    x.textAlign = 'center'; if (o.rows) o.rows.forEach((r, k) => { x.fillStyle = r.color; x.textAlign = 'left'; x.fillText(r.name, L - 78, bt + 15 + k * 20); x.textAlign = 'center'; for (const v of o.xt) x.fillText(r.f(v), X(v), bt + 15 + k * 20); }); else for (let v = o.x[0]; v <= o.x[1] + 1e-6; v += o.x[2]) x.fillText(v, X(v), bt + 14);
    x.textAlign = 'right'; x.fillStyle = '#e6f1f2'; x.fillText(o.xl, L + w, H > 220 ? bt + 36 : Y(o.y[0]) - 11); x.textAlign = 'left'; x.fillText(o.yl, Math.max(8, L - 38), Tp - 17);
    if (o.vline !== undefined && o.vline !== null) { x.strokeStyle = '#5fe0b8'; x.setLineDash([5, 4]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(X(o.vline), Tp); x.lineTo(X(o.vline), Tp + h); x.stroke(); x.setLineDash([]); x.fillStyle = '#5fe0b8'; x.textAlign = 'center'; x.fillText(o.vname || '', X(o.vline), Tp - 9); }
    for (const s of o.series) { if (!s.pts.length) continue; x.strokeStyle = x.fillStyle = s.color; x.lineWidth = s.w || 2.6; x.lineJoin = 'round'; x.setLineDash(s.dash || []); x.beginPath(); s.pts.forEach((p, i) => i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))); if (s.line !== false) x.stroke(); x.setLineDash([]); (s.dots ? s.pts : s.end === false ? [] : s.pts.slice(-1)).forEach(p => { x.beginPath(); x.arc(X(p[0]), Y(p[1]), s.dots ? 5 : 4.2, 0, 7); x.fill(); }); }
    for (const t of o.tags || []) { x.font = F(15); x.textAlign = 'center'; const w3 = x.measureText(t.t).width + 8; x.fillStyle = '#0a1a20'; x.fillRect(X(t.x) - w3 / 2, Y(t.y) - 10, w3, 20); x.fillStyle = t.color; x.fillText(t.t, X(t.x), Y(t.y)); }
    // 선 끝에 이름 (겹치면 아래로 비켜서)
    { const L2 = o.series.filter(q => q.name && q.pts.length).map(q => { const p = q.pts[q.pts.length - 1]; return { q, x: X(p[0]), y: Y(p[1]) }; }).sort((a, b) => a.y - b.y); let py = -99; x.font = F(14); x.textAlign = 'left'; for (const e of L2) { let y = Math.max(e.y - 1, py + 17); py = y; } const over = py - (Tp + h - 6); py = -99; for (const e of L2) { const y = Math.max(e.y - 1 - Math.max(0, over), py + 17); py = y; const w2 = x.measureText(e.q.name).width; x.fillStyle = e.q.color; x.fillText(e.q.name, e.x + 11 + w2 > W - 4 ? e.x - 11 - w2 : e.x + 11, y); } }
    if (o.cur !== undefined && o.cur !== null) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(X(o.cur), Tp); x.lineTo(X(o.cur), bt); x.stroke(); x.fillStyle = '#ffd23f'; x.beginPath(); x.moveTo(X(o.cur) - 7, Tp - 5); x.lineTo(X(o.cur) + 7, Tp - 5); x.lineTo(X(o.cur), Tp + 5); x.fill(); }
    // 누를 수 있는 점
    hits.length = 0; for (const p of o.points || []) { const px = X(p.x), py = Y(p.y); hits.push([px, py, p.x]); if (p.now) { x.strokeStyle = 'rgba(255,255,255,.55)'; x.setLineDash([4, 4]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px, Tp + h); x.moveTo(px, py); x.lineTo(L, py); x.stroke(); x.setLineDash([]); x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.arc(px, py, 19, 0, 7); x.fill(); } x.beginPath(); x.arc(px, py, 10, 0, 7); x.fillStyle = p.color || '#0a1a20'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#fff'; x.stroke(); if (p.label) { x.font = F(17); x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(p.label, px, py - 24); } }
  };
  draw.hit = e => { const r = cv.getBoundingClientRect(), a = e.clientX - r.left, b = e.clientY - r.top; let m = null, d = 34; hits.forEach(h => { const q = Math.hypot(h[0] - a, h[1] - b); if (q < d) { d = q; m = h[2]; } }); return m; };
  return draw;
}

/* ---------- 유리 기구 ---------- */
export function glassware(r, h, { marks = [], lip = .1, fs = 40, a0 = .55, aw = .62 } = {}) { // 비커·눈금실린더
  const g = new T.Group(), m = mat.glass('#eef8fa', .2), p = [[0, .05], [r - .12, .05], [r - .03, .1], [r, .2], [r, h - .1], [r + lip, h]].map(a => new T.Vector2(...a));
  const wall = new T.Mesh(new T.LatheGeometry(p, 72), m); wall.renderOrder = 6; g.add(wall);
  const rim = new T.Mesh(new T.TorusGeometry(r + lip, .035, 10, 72), mat.glass('#ffffff', .75)); rim.rotation.x = Math.PI / 2; rim.position.y = h; rim.renderOrder = 7; g.add(rim);
  const base = new T.Mesh(cyl(r - .06, .06, 60), mat.glass('#dfeef0', .55)); base.position.y = .05; g.add(base);
  if (marks.length) { const t = tex(256, 512, (x, w, H) => { x.clearRect(0, 0, w, H); x.fillStyle = x.strokeStyle = '#ffffff'; x.lineWidth = 7; x.font = `800 ${fs}px Arial`; x.textBaseline = 'middle'; marks.forEach(([y, s]) => { const Y = H - y / h * H; x.beginPath(); x.moveTo(20, Y); x.lineTo(s ? 100 : 70, Y); x.stroke(); if (s) x.fillText(s, 116, Y); }); }); const q = new T.Mesh(new T.CylinderGeometry(r + .012, r + .012, h, 24, 1, true, a0, aw), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); q.position.y = h / 2; q.renderOrder = 8; g.add(q); }
  return g;
}
export function liquid(r, color, o = .42) { const g = new T.Group(), m = new T.MeshPhysicalMaterial({ color, transparent: true, opacity: o, roughness: .12, depthWrite: false, side: T.FrontSide, emissive: color, emissiveIntensity: .3 }), t = new T.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: .22, transparent: true, opacity: Math.min(.8, o + .18), roughness: .08, depthWrite: false }); const b = new T.Mesh(cyl(r, 1, 60, r, true), m), s = new T.Mesh(new T.CircleGeometry(r, 60), t); s.rotation.x = -Math.PI / 2; b.renderOrder = 4; s.renderOrder = 5; g.add(b, s); g.set = (y0, h) => { b.scale.y = Math.max(.001, h); b.position.y = y0 + h / 2; s.position.y = y0 + h; g.visible = h > .01; }; g.tint = (c, op) => { m.color.set(c); t.color.set(c); m.emissive.set(c); t.emissive.set(c); if (op) { m.opacity = op; t.opacity = Math.min(.8, op + .18); } }; return g; }

/* ---------- 이온 구슬 ---------- */
const ballG = new T.SphereGeometry(1, 28, 20), ballM = {}, ballL = {};
export const sup = s => s.replace(/\^([0-9]*[+\-−])/g, '<sup>$1</sup>').replace(/_([0-9]+)/g, '<sub>$1</sub>');
export function ionBall(kind, color, text, r = .24, fg = '#fff') { // text 예: 'SO_4^2−'
  ballM[kind] ??= new T.MeshStandardMaterial({ color, roughness: .3, metalness: .02, emissive: color, emissiveIntensity: .42, transparent: true });
  ballL[kind] ??= new T.SpriteMaterial({ depthTest: true, depthWrite: false, toneMapped: false, map: tex(256, 256, x => {
    const parts = text.match(/\^[0-9]*[+\-−]|_[0-9]+|[^\^_]+/g), size = p => p[0] === '^' || p[0] === '_' ? 62 : 100, clean = p => p.replace(/^[\^_]/, ''); let w = 0; parts.forEach(p => { x.font = `800 ${size(p)}px Arial`; w += x.measureText(clean(p)).width; });
    const k = Math.min(1, 212 / w); x.translate(128, 128); x.scale(k, k); let c = -w / 2; x.textBaseline = 'middle'; x.fillStyle = fg; parts.forEach(p => { x.font = `800 ${size(p)}px Arial`; x.fillText(clean(p), c, p[0] === '^' ? -36 : p[0] === '_' ? 34 : 6); c += x.measureText(clean(p)).width; });
  }) });
  const g = new T.Group(), b = new T.Mesh(ballG, ballM[kind]), l = new T.Sprite(ballL[kind]); b.scale.setScalar(r); b.castShadow = false; l.scale.setScalar(r * 2.1); b.renderOrder = 9; l.renderOrder = 10; g.add(b, l); g.kind = kind; g.r = r; g.v = V(0, 0, 0); g.face = cam => { l.position.copy(cam).sub(g.getWorldPosition(new T.Vector3())).normalize().multiplyScalar(r * 1.02); }; return g;
}
export function waterMol(r = .17) { const g = new T.Group(), o = new T.MeshStandardMaterial({ color: '#6fa9c9', roughness: .3, transparent: true, opacity: .95 }), h = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .3, transparent: true, opacity: .95 }); const a = new T.Mesh(ballG, o); a.scale.setScalar(r); g.add(a); [-1, 1].forEach(s => { const b = new T.Mesh(ballG, h); b.scale.setScalar(r * .62); b.position.set(s * r * .85, -r * .66, 0); g.add(b); }); g.kind = 'H2O'; g.r = r; g.v = V(0, 0, 0); g.fade = k => { o.opacity = h.opacity = k; }; return g; }
