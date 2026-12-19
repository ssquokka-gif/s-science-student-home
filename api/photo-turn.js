// 옆으로 누운 사진의 글자 위쪽이 왼쪽인지 오른쪽인지 알려 줘요 (채점 전에 화면에서 바로 세우려고).
const { rpc, overLimit, isTeacher, gemini, img, INGEST_MODEL } = require('./_gemini');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'no_ai_key' });
  try {
    const { token, jwt, images } = req.body || {}, per = req.body?.per === 3 ? 3 : 2;   // per 3: 그대로 둔 사진(C)까지 세 장씩
    if (!Array.isArray(images) || !images.length || images.length > 4 * per) return res.status(400).json({ error: 'bad_request' });
    if (jwt ? !await isTeacher(jwt) : !token) return res.status(401).json({ error: 'session_expired' });
    if (!jwt){ await rpc('student_books', { p_token: token });   // 로그인 확인
      if (await overLimit(token, 400)) return res.status(429).json({ error: 'ai_limit' }); }
    if (images.length % per) return res.status(400).json({ error: 'bad_request' });
    // 같은 사진을 시계 방향(A), 반시계 방향(B)으로 돌린 것과 그대로(C)
    const n = images.length / per;
    const r = await gemini([{ text: `한글 책 사진 ${n}장을 각각 ${per === 3 ? '세 방향으로 돌려 A, B, C로 보여 줘요. 셋 가운데 하나만 글자가 바로 서 있고 나머지는 옆으로 눕거나' : '두 방향으로 돌려 A와 B로 보여 줘요. A와 B 가운데 하나는 글자가 바로 서 있고 하나는'} 거꾸로(위아래가 뒤집힘) 있어요. 글자를 실제로 읽어 보고 바로 서 있는 쪽을 골라요.
JSON 하나로만 답해요: {"v":[{"read":"바로 선 사진에서 읽은 글자 몇 개","up":"A"}]}` }, ...images.flatMap((d, i) => [{ text: `사진 ${Math.floor(i / per) + 1} ${'ABC'[i % per]}` }, img(d)])], 0, [INGEST_MODEL, 'gemini-3.1-flash-lite']);
    return res.status(200).json({ top: Array.from({ length: n }, (_, i) => ({ B: 'right', C: 'up' })[r.v?.[i]?.up] || 'left') });
  } catch (e) {
    const m = String(e.code || e.message || e);
    if (m.includes('session_expired')) return res.status(401).json({ error: 'session_expired' });
    if (!m.startsWith('ai_')) console.error(e);
    return res.status(m.startsWith('ai_') ? 502 : 500).json({ error: m.startsWith('ai_') ? m : 'server' });
  }
};
