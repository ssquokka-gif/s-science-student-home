// 밤마다 '내일 수업 전 할 일'을 서버가 직접 모아 선생님 폰으로 알림을 보내요. (PC·크롬이 꺼져 있어도 돌아요)
//  Vercel 크론이 매일 23:13(한국) 에 부르고, 학생 기록은 인터넷에 올리지 않고 선생님 폰 알림으로만 나가요.
//  GET /api/nightly            → 알림 보내기 (Authorization: Bearer CRON_SECRET 필요)
//  GET /api/nightly?dry=1      → 보내지 않고 글만 돌려주기 (같은 비밀번호 필요)
// 필요한 설정(Vercel 환경 변수): SUPABASE_SERVICE_KEY (CRON_SECRET 은 넣으면 더 안전). 그리고 supabase/32_teacher_push.sql 한 번 실행.
const webpush = require('web-push');
const vapid = require('./_vapid');

const SB_URL = process.env.SUPABASE_URL || 'https://vfwougpajwnuiahbfoml.supabase.co';
const KEY = process.env.SUPABASE_SERVICE_KEY;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };
const get = async p => { const r = await fetch(`${SB_URL}/rest/v1/${p}`, { headers: H }); if (!r.ok) throw new Error(`${p.split('?')[0]} ${r.status}`); return r.json(); };
const kst = (n = 0) => new Date(Date.now() + 9 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const dow = day => ((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7) + 1;
const names = (a, max = 4) => a.slice(0, max).join('·') + (a.length > max ? ` 외 ${a.length - max}명` : '');

// 그날 수업이 있었는지: 시간표(다음 시간표가 시작됐으면 그쪽) + 그날만 바꾸기(휴강은 시작 시간이 비어 있음)
const hadClass = (c, day, changes) => {
  const ch = changes.find(x => x.class_id === c.id && x.day === day);
  if (ch) return !!ch.start;
  const w = c.next_from && day >= c.next_from ? c.next_schedule : c.schedule;
  return !!(w || {})[dow(day)];
};

async function build(){
  const today = kst(), weekAgo = kst(-14);
  const [classes, students, changes] = await Promise.all([
    get('classes?select=id,name,schedule,next_schedule,next_from,active&order=sort'),
    get('students?select=id,name,class_id&active=eq.true'),
    get(`day_changes?select=class_id,day,start&day=eq.${today}`).catch(() => [])]);
  const ids = students.map(s => s.id);
  const [att, hws, qs, reps] = await Promise.all([
    ids.length ? get(`attendance?select=student_id,mark&day=eq.${today}&student_id=in.(${ids.join(',')})`) : [],
    get(`homeworks?select=id,class_id,what&given_on=gte.${weekAgo}&due=gte.${kst(-1)}&order=given_on.desc,id.desc`).catch(() => []),
    get('questions?select=class_id&answer=is.null').catch(() => []),
    get(`daily_reports?select=class_id,sent_at&day=eq.${today}`).catch(() => [])]);
  const hwc = hws.length ? await get(`hw_checks?select=homework_id,student_id,status&homework_id=in.(${hws.map(h => h.id).join(',')})`).catch(() => []) : [];

  const lines = [];
  for (const c of classes.filter(c => c.active !== false)){
    const st = students.filter(s => s.class_id === c.id); if (!st.length) continue;
    const had = hadClass(c, today, changes), parts = [];
    const mark = m => st.filter(s => att.find(a => a.student_id === s.id)?.mark === m).map(s => s.name);
    const absent = had ? st.filter(s => !att.some(a => a.student_id === s.id) || att.find(a => a.student_id === s.id)?.mark === 'x').map(s => s.name) : [];
    const late = mark('l');
    if (absent.length) parts.push(`결석 ${names(absent)}`);
    if (late.length) parts.push(`지각 ${names(late)}`);
    const hw = hws.find(h => h.class_id === c.id);
    if (hw){ const undone = st.filter(s => { const k = hwc.find(x => x.homework_id === hw.id && x.student_id === s.id); return !k || !k.status || k.status === 'none'; }).map(s => s.name);
      if (undone.length) parts.push(`숙제 안 함 ${names(undone)}`); }
    const q = qs.filter(x => x.class_id === c.id).length; if (q) parts.push(`질문 ${q}개 답 필요`);
    if (had && !reps.some(r => r.class_id === c.id && r.sent_at)) parts.push('오늘 리포트 안 보냄');
    if (parts.length) lines.push(`${c.name}: ${parts.join(', ')}`);
  }
  return { title: '내일 수업 전 할 일', body: lines.length ? lines.slice(0, 8).join('\n') : '아직 기록 없음. 내일 수업 전에 할 일은 없어요.', lines: lines.length };
}

module.exports = async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!KEY) return res.status(503).json({ error: 'not_ready' });
  // CRON_SECRET 이 있으면 항상 맞아야 하고, 없으면 알림 보내기만 되고(글은 안 돌려줘요) 글 보기(dry)는 막혀요
  if (secret ? (req.headers.authorization || '') !== `Bearer ${secret}` : req.query?.dry) return res.status(401).json({ error: 'unauthorized' });
  try {
    const msg = await build();
    if (req.query?.dry) return res.status(200).json(msg);
    const v = vapid(); if (!v) return res.status(503).json({ error: 'no_key' });
    const subs = await get('teacher_push_subs?select=endpoint,p256dh,auth');
    const dead = []; let sent = 0;
    await Promise.all(subs.map(async s => {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: msg.title, body: msg.body, url: '/teacher' }),
        { vapidDetails: { subject: 'https://s-science-student-home.vercel.app', ...v }, TTL: 43200, urgency: 'normal' }); sent++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) dead.push(s.endpoint); else console.error('nightly push', e.statusCode); }
    }));
    for (const ep of dead) await fetch(`${SB_URL}/rest/v1/teacher_push_subs?endpoint=eq.${encodeURIComponent(ep)}`, { method: 'DELETE', headers: H }).catch(() => {});
    return res.status(200).json({ phones: subs.length, sent, lines: msg.lines });
  } catch (e) { console.error('nightly', e.message); return res.status(500).json({ error: 'server' }); }
};
