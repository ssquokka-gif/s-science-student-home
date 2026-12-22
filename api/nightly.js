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

module.exports = async (req, res) => {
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
