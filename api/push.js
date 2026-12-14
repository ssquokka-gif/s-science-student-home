// 학부모 휴대폰 알림 (웹 푸시, 무료)
//  GET  /api/push?a=key            → 알림 켤 때 쓰는 공개 키
//  GET  /api/push?a=manifest&k=…   → 학부모 화면을 홈 화면에 추가할 때 쓰는 앱 정보(그 학생 주소로 열리게)
//  POST /api/push {token} 또는 {jwt} → 쌓인 알림 보내기 (학생은 자기 것만, 선생님은 전부)
// 알림 서명 키는 따로 넣지 않아도 되게 GEMINI_API_KEY 에서 만들어요. 그 키를 바꾸면 학부모님이 알림을 한 번 다시 켜야 해요.
const crypto = require('crypto');
const webpush = require('web-push');
const { rpc } = require('./_gemini');

function vapid(){
  const seed = process.env.VAPID_SEED || process.env.GEMINI_API_KEY;
  if (!seed) return null;
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(crypto.createHmac('sha256', seed).update('s-science-vapid-1').digest());
  const b64 = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { publicKey: b64(ecdh.getPublicKey()), privateKey: b64(ecdh.getPrivateKey()) };
}

module.exports = async (req, res) => {
  const a = req.query?.a;
  if (req.method === 'GET' && a === 'key'){
    const v = vapid(); if (!v) return res.status(503).json({ error: 'no_key' });
    res.setHeader('Cache-Control', 'public, max-age=3600'); return res.status(200).json({ key: v.publicKey });
  }
  if (req.method === 'GET' && a === 'manifest'){
    const k = String(req.query.k || '').replace(/[^0-9a-f-]/gi, '').slice(0, 36);
    res.setHeader('Content-Type', 'application/manifest+json');
    return res.status(200).send(JSON.stringify({ name: 'S과학 학부모 리포트', short_name: 'S과학 리포트', id: `/p/${k}`, start_url: `/p/${k}`, scope: '/',
      display: 'standalone', background_color: '#fefdfa', theme_color: '#fefdfa', lang: 'ko',
      icons: [{ src: '/img/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }));
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const v = vapid(); if (!v) return res.status(503).json({ error: 'no_key' });
  try {
    const { token, jwt } = req.body || {};
    const list = jwt ? await rpc('push_take_teacher', {}, jwt) : token ? await rpc('push_take', { p_token: token }) : null;
    if (!list) return res.status(400).json({ error: 'bad_request' });
    const dead = []; let sent = 0;
    await Promise.all(list.flatMap(m => (m.subs || []).map(async s => {
      try {
        await webpush.sendNotification(s, JSON.stringify({ title: m.title, body: m.body, url: m.url }),
          { vapidDetails: { subject: 'https://s-science-student-home.vercel.app', ...v }, TTL: 86400, urgency: 'high' });
        sent++;
      } catch (e) { if (e.statusCode === 404 || e.statusCode === 410) dead.push(s.endpoint); else console.error('push', e.statusCode, String(e.body || e.message).slice(0, 200)); }
    })));
    if (dead.length) await rpc('push_dead', { p_endpoints: dead }).catch(() => {});
    return res.status(200).json({ messages: list.length, sent });
  } catch (e) {
    const m = String(e.message || e);
    if (m.includes('session_expired')) return res.status(401).json({ error: 'session_expired' });
    if (m.includes('not_teacher')) return res.status(403).json({ error: 'not_teacher' });
    console.error(e); return res.status(500).json({ error: 'server' });
  }
};
