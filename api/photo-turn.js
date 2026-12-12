// 옆으로 누운 사진의 글자 위쪽이 왼쪽인지 오른쪽인지 알려 줘요 (채점 전에 화면에서 바로 세우려고).
const { rpc, isTeacher, gemini, img, INGEST_MODEL } = require('./_gemini');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'no_ai_key' });
  try {
    const { token, jwt, images } = req.body || {};
    if (!Array.isArray(images) || !images.length || images.length > 8) return res.status(400).json({ error: 'bad_request' });
    if (jwt ? !await isTeacher(jwt) : !token) return res.status(401).json({ error: 'session_expired' });
    if (!jwt) await rpc('student_books', { p_token: token });   // 로그인 확인
    const r = await gemini([{ text: `책 사진 ${images.length}장이 모두 옆으로 누워 있어요. 사진마다 인쇄된 글자의 머리(위쪽)가 사진의 왼쪽을 향하면 "left", 오른쪽을 향하면 "right"로 답해요.
- 책 쪽의 윗부분(제목)이 사진의 왼쪽에 있고 쪽 번호가 오른쪽에 있으면 "left", 반대면 "right"예요.
JSON 하나로만 답해요: {"top":["left"]}` }, ...images.map(img)], 0, INGEST_MODEL);
    return res.status(200).json({ top: images.map((_, i) => r.top?.[i] === 'right' ? 'right' : 'left') });
  } catch (e) {
    const m = String(e.code || e.message || e);
    if (m.includes('session_expired')) return res.status(401).json({ error: 'session_expired' });
    if (!m.startsWith('ai_')) console.error(e);
    return res.status(m.startsWith('ai_') ? 502 : 500).json({ error: m.startsWith('ai_') ? m : 'server' });
  }
};
