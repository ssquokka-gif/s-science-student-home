// 밤마다 Supabase(pg_cron)가 '내일 수업 전 할 일'을 만들어 이 주소로 보내면, 서버가 선생님 폰으로 알림을 보내요.
//  (PC·크롬이 꺼져 있어도 돌아요. 비밀 키를 사람이 옮기지 않아요: supabase/33_nightly.sql 이 확인용 번호를 스스로 만들어 두고,
//   여기서는 그 번호가 맞는지 Supabase 에 물어봐요. 학생 기록은 인터넷 어디에도 올리지 않고 폰 알림으로만 나가요.)
const webpush = require('web-push');
const vapid = require('./_vapid');

const SB_URL = process.env.SUPABASE_URL || 'https://vfwougpajwnuiahbfoml.supabase.co';
const SB_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_cNGh9frmNX7N1r-76pxlBw_fQ_aHoV-';

async function tokenOk(t){
  if (typeof t !== 'string' || t.length < 30) return false;
  const r = await fetch(`${SB_URL}/rest/v1/rpc/nightly_check`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: t }) });
  return r.ok && (await r.json()) === true;
}

// GET ?k=열쇠: 아이폰 '홈 화면에 추가'는 사파리와 저장 공간이 따로라서, 관리자 링크로 연 채 추가하면 홈 화면 앱도 같은 링크(#k=열쇠)로 열리게
//  열쇠가 든 앱 설명서(manifest)를 만들어 줘요. 열쇠는 저장·기록하지 않고 모양(48자리 16진수)만 확인해요. (Vercel 무료 플랜 함수 12개 제한 때문에 여기에 같이 둠)
function manifest(req, res){
  const k = String(req.query?.k || ''), ok = /^[0-9a-f]{48}$/.test(k);
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8'); res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(JSON.stringify({ name: 'S과학 선생님', short_name: 'S과학 선생님', start_url: ok ? `/teacher#k=${k}` : '/teacher', scope: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff', lang: 'ko',
    icons: [{ src: '/img/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }));
}

module.exports = async (req, res) => {
  if (req.method === 'GET') return manifest(req, res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  try {
    if (!(await tokenOk(req.headers['x-nightly-token']))) return res.status(401).json({ error: 'unauthorized' });
    const { title, body, subs } = req.body || {};
    if (typeof title !== 'string' || typeof body !== 'string' || !Array.isArray(subs)) return res.status(400).json({ error: 'bad_request' });
    const v = vapid(); if (!v) return res.status(503).json({ error: 'no_key' });
    const dead = []; let sent = 0;
    await Promise.all(subs.slice(0, 10).filter(s => /^https:\/\//.test(s?.endpoint || '') && s.keys?.p256dh && s.keys?.auth).map(async s => {
      try { await webpush.sendNotification(s, JSON.stringify({ title: title.slice(0, 80), body: body.slice(0, 900), url: '/teacher' }),
        { vapidDetails: { subject: 'https://s-science-student-home.vercel.app', ...v }, TTL: 43200, urgency: 'normal' }); sent++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) dead.push(s.endpoint); else console.error('nightly push', e.statusCode); }
    }));
    return res.status(200).json({ phones: subs.length, sent, dead: dead.length });
  } catch (e) { console.error('nightly', e.message); return res.status(500).json({ error: 'server' }); }
};
