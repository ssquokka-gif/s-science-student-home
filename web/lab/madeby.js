// 모든 게임에 "made by 쿼카쌤": 시작·끝 화면엔 또렷하게, 플레이 중엔 아래 가운데 작게
(() => {
  const T = 'made by 쿼카쌤';
  const st = document.createElement('style');
  st.textContent = `.mb-tag{display:block;margin:14px auto 4px;text-align:center;font-weight:900;font-size:15px;letter-spacing:.3px;color:inherit;opacity:.85}
.mb-tag b{font-size:17px}
#mb-mini{position:fixed;left:50%;bottom:calc(1px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:50;pointer-events:none;font:800 10px/1.2 "Noto Sans KR",system-ui,sans-serif;color:#2B2D6E;background:rgba(255,255,255,.72);border-radius:99px;padding:0 7px;opacity:.8;white-space:nowrap}`;
  document.head.appendChild(st);
  document.querySelectorAll('.top .brand').forEach(b => { b.textContent = 'S과학수학학원 · ' + T });
  const mini = document.createElement('div'); mini.id = 'mb-mini'; mini.textContent = T; mini.setAttribute('aria-hidden', 'true');
  const tag = () => { const p = document.createElement('p'); p.className = 'mb-tag'; p.innerHTML = 'made by <b>쿼카쌤</b>'; return p };
  const shown = el => el && !el.hidden && getComputedStyle(el).display !== 'none' && el.offsetParent !== null;
  function check(){
    if (!mini.isConnected) document.body.appendChild(mini);
    const m = document.getElementById('menu'); if (m && !m.querySelector('.mb-tag')) m.appendChild(tag());
    ['end', 'ov'].forEach(id => { const e = document.getElementById(id); if (shown(e) && !e.querySelector('.mb-tag')) e.appendChild(tag()) });
    // 시작·끝 화면이 떠 있으면 작은 글씨는 숨겨요(이미 크게 보이니까)
    const big = [...document.querySelectorAll('.mb-tag')].some(shown);
    mini.style.display = big ? 'none' : '';
  }
  check(); setInterval(check, 400);
})();
