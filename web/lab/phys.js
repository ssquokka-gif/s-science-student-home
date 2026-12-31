// 자유 낙하·충격량 실험실 공통: 문제집 모양 그래프, '자세히' 펼침, 숫자 모양
import { $, FONT, fitCv, clamp } from './bench.js';

export const num = (v, d = 1) => { const s = (+v).toFixed(d); return d && /\.0+$/.test(s) ? s.replace(/\.0+$/, '') : s; };
export const G = 9.8;

/* 문제집 그래프: 가로세로 눈금과 격자, 축 이름, 선·색칠(넓이)·점·글자.
   get() → { x:[최소,최대,간격,글자만드는함수?], y:[…], xl, yl, series:[{pts,color,w,dash,fill,name,dot}], hl:[{y,color,t,dash}], marks:[{x,y,color,t}], texts:[{x,y,t,color,size}] } */
export function gplot(cv, get) {
  return () => {
    const f = fitCv(cv); if (!f) return; const { x, W, H } = f, o = get(), sm = W < 420;
    const L = sm ? 40 : 50, R = sm ? 12 : 18, Tp = sm ? 17 : 22, B = sm ? 33 : 40, w = W - L - R, h = H - Tp - B;
    cv._g = { L, w, x0: o.x[0], x1: o.x[1] };
    const X = v => L + (v - o.x[0]) / (o.x[1] - o.x[0]) * w, Y = v => Tp + h - (v - o.y[0]) / (o.y[1] - o.y[0]) * h;
    const fx = o.x[3] || (v => num(v, o.x[2] < 1 ? 1 : 0)), fy = o.y[3] || (v => num(v, o.y[2] % 1 ? 1 : 0)), fs = sm ? 10.5 : 12.5;
    x.font = FONT(fs).replace('700', '700'); x.textBaseline = 'middle';
    const nx = Math.round((o.x[1] - o.x[0]) / o.x[2]), ny = Math.round((o.y[1] - o.y[0]) / o.y[2]);
    // 격자
    x.lineWidth = 1;
    for (let i = 0; i <= ny; i++) { const v = o.y[0] + i * o.y[2], zero = Math.abs(v) < 1e-9; x.strokeStyle = zero ? 'rgba(220,238,240,.85)' : 'rgba(160,205,215,.2)'; x.lineWidth = zero ? 1.6 : 1; x.beginPath(); x.moveTo(L, Y(v) + .5); x.lineTo(L + w, Y(v) + .5); x.stroke(); x.fillStyle = '#b9d2d6'; x.textAlign = 'right'; x.fillText(fy(v), L - 5, Y(v)); }
    for (let i = 0; i <= nx; i++) { const v = o.x[0] + i * o.x[2]; x.strokeStyle = i === 0 ? 'rgba(220,238,240,.85)' : 'rgba(160,205,215,.2)'; x.lineWidth = i === 0 ? 1.6 : 1; x.beginPath(); x.moveTo(X(v) + .5, Tp); x.lineTo(X(v) + .5, Tp + h); x.stroke(); x.fillStyle = '#b9d2d6'; x.textAlign = 'center'; x.fillText(fx(v), X(v), Tp + h + (sm ? 10 : 13)); }
    x.fillStyle = '#eaf6f7'; x.font = FONT(sm ? 11.5 : 13.5); x.textAlign = 'left'; x.fillText(o.yl, 4, 8); x.textAlign = 'right'; x.fillText(o.xl, W - 4, H - (sm ? 8 : 10));
    x.save(); x.beginPath(); x.rect(L, Tp - 2, w + 2, h + 4); x.clip();
    for (const l of o.hl || []) { x.strokeStyle = l.color; x.lineWidth = 1.8; x.setLineDash(l.dash === false ? [] : [6, 4]); x.beginPath(); x.moveTo(L, Y(l.y)); x.lineTo(L + w, Y(l.y)); x.stroke(); x.setLineDash([]); if (l.t) { x.fillStyle = l.color; x.font = FONT(sm ? 10.5 : 12.5); x.textAlign = 'right'; x.fillText(l.t, L + w - 4, Y(l.y) - 8); } }
    for (const s of o.series) {
      if (!s.pts.length) continue;
      if (s.fill) { x.fillStyle = s.fill; x.beginPath(); x.moveTo(X(s.pts[0][0]), Y(0)); s.pts.forEach(p => x.lineTo(X(p[0]), Y(p[1]))); x.lineTo(X(s.pts[s.pts.length - 1][0]), Y(0)); x.closePath(); x.fill(); }
      x.strokeStyle = s.color; x.lineWidth = s.w || 2.8; x.lineJoin = 'round'; x.lineCap = 'round'; x.setLineDash(s.dash || []); x.beginPath(); s.pts.forEach((p, i) => i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))); if (s.line !== false) x.stroke(); x.setLineDash([]);
    }
    x.restore();
    for (const s of o.series) { if (s.dot !== false && s.pts.length) { const p = s.pts[s.pts.length - 1]; x.fillStyle = s.color; x.beginPath(); x.arc(X(p[0]), Y(p[1]), sm ? 4 : 5, 0, 7); x.fill(); } }
    if (o.vline != null) { const vx = X(clamp(o.vline, o.x[0], o.x[1])) + .5; x.strokeStyle = '#ffffff'; x.lineWidth = 2; x.setLineDash([]); x.beginPath(); x.moveTo(vx, Tp); x.lineTo(vx, Tp + h); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(vx, Tp + 1, sm ? 5 : 6, 0, 7); x.fill(); }
    for (const m of o.marks || []) { x.fillStyle = m.color; x.beginPath(); x.arc(X(m.x), Y(m.y), sm ? 3.5 : 4.5, 0, 7); x.fill(); }
    for (const t of o.texts || []) { x.font = FONT(t.size || (sm ? 11.5 : 13.5)); x.fillStyle = t.color || '#fff'; x.textAlign = t.align || 'center'; x.fillText(t.t, clamp(X(t.x), L + 4, L + w - 4), Y(t.y)); }
  };
}

/* 그래프를 누르거나 끌면 그 가로축 값(시간)으로 가요: cb(값) */
export function pick(cv, cb) {
  cv.style.touchAction = 'none'; cv.style.cursor = 'pointer'; let down = false;
  const at = e => { const g = cv._g; if (!g) return; const r = cv.getBoundingClientRect(); cb(clamp(g.x0 + (e.clientX - r.left - g.L) / g.w * (g.x1 - g.x0), g.x0, g.x1)); };
  cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); at(e); });
  cv.addEventListener('pointermove', e => { if (down) at(e); });
  const up = () => { down = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}

/* '자세히' 버튼: 휴대폰에서는 아래에서 올라오는 판, 컴퓨터에서는 오른쪽 칸 안에서 펼쳐져요 */
export function sheet(btn, box) {
  const set = on => { box.classList.toggle('on', on); btn.setAttribute('aria-expanded', on); };
  btn.onclick = () => set(!box.classList.contains('on'));
  box.querySelector('.x')?.addEventListener('click', () => set(false));
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  return set;
}

/* 자리가 고정된 식: 칸 너비가 정해져 있어 숫자가 바뀌어도 흔들리지 않아요 */
export function eq(el, cells) {
  el.innerHTML = cells.map(c => typeof c === 'string' ? `<span class="eo">${c}</span>` : `<span class="ec" data-k="${c.k}" style="--c:${c.color}"><small>${c.name}</small><b>-</b></span>`).join('');
  const R = {}; el.querySelectorAll('.ec').forEach(e => { R[e.dataset.k] = e.querySelector('b'); });
  return { set(v) { for (const k in v) { const b = R[k]; if (b && b._t !== v[k]) { b._t = v[k]; b.textContent = v[k]; } } } };
}
