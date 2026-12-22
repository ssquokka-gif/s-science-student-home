// 아이폰 '홈 화면에 추가'는 사파리와 저장 공간이 따로라서, 관리자 링크로 연 채 추가하면
// 홈 화면 앱이 열릴 때도 같은 링크(#k=열쇠)로 열리게 하려고 열쇠가 들어간 앱 설명서(manifest)를 만들어 줘요.
// 열쇠는 이 주소에서 저장·기록하지 않고 모양(48자리 16진수)만 확인해서 그대로 돌려줘요.
module.exports = (req, res) => {
  const k = String(req.query?.k || '');
  const ok = /^[0-9a-f]{48}$/.test(k);
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(JSON.stringify({
    name: 'S과학 선생님', short_name: 'S과학 선생님', start_url: ok ? `/teacher#k=${k}` : '/teacher', scope: '/',
    display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff', lang: 'ko',
    icons: [{ src: '/img/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }]
  }));
};
