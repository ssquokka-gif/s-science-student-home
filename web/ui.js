// 메뉴 탭 그리기. 아이콘은 Lucide(ISC 라이선스) 모양을 따라 그린 선 아이콘이에요.
import { esc } from './api.js';

const P = {
  check: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/><path d="m9 15 2 2 4-4"/>',
  playtri: '<path d="M7 4.5v15l12-7.5z"/>',
  play: '<rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  note: '<path d="M5 3.5h11a2 2 0 0 1 2 2V21H7a2 2 0 0 1-2-2z"/><path d="M9 8h5M9 12h5M9 16h3"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="m9 9 2 2 4-4"/>',
  ask: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
  redo: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="m9.5 9.5 5 5M14.5 9.5l-5 5"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3"/><path d="M7.5 15h9"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
  send: '<path d="M14.5 21.5 22 2 2.5 9.5l8 3.5z"/><path d="M22 2 10.5 13"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>'
};
export const icon = (name, size = 22) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

// t: [키, 메뉴 이름, 숫자, 빨간 표시, 휴대폰용 짧은 이름, 아이콘]
export function tabHTML(t, cur){
  return t.map(([k, nm, n, hot, sh, ic]) => `<button type="button" class="tab" data-k="${k}"${k === cur ? ' aria-current="page"' : ''}>`
    + `<span class="tt">${icon(ic)}<span class="n${hot ? ' hot' : ''}${n !== '' && n != null && isNaN(n) ? ' w' : ''}">${esc(n ?? '')}</span></span>`
    + `<span class="nm"><span class="lg">${nm}</span><span class="sh">${sh || nm}</span></span></button>`).join('');
}

// 휴대폰 아래 메뉴가 옆으로 넘칠 때: 고른 탭이 보이게 두고, 더 있는 쪽 끝을 살짝 어둡게 해서 밀 수 있다는 걸 알려요
export function keepTab(menu){
  const edge = () => { const s = menu.scrollLeft, m = menu.scrollWidth - menu.clientWidth;
    menu.classList.toggle('more-l', s > 4); menu.classList.toggle('more-r', s < m - 4); };
  if (!menu.dataset.kt){ menu.dataset.kt = 1; menu.addEventListener('scroll', edge, { passive: true }); addEventListener('resize', edge); }
  const b = menu.querySelector('[aria-current]');
  if (b && menu.scrollWidth > menu.clientWidth){ const l = b.offsetLeft - menu.offsetLeft, r = l + b.offsetWidth;
    if (l < menu.scrollLeft) menu.scrollLeft = l - 8; else if (r > menu.scrollLeft + menu.clientWidth) menu.scrollLeft = r - menu.clientWidth + 8; }
  edge();
}
