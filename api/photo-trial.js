// 사진 읽기 모델 비교용 임시 창구 (선생님 로그인만). 시험이 끝나면 지워요.
const { isTeacher, img } = require('./_gemini');
const OK = /^gemini-(4-hydrogen|3\.8-flash|3\.6-flash|3-flash-preview|3\.5-flash-lite|3\.1-flash-lite)$/;   // 무료 한도가 있는 모델만
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const { jwt, model, level, res: r = 'ULTRA_HIGH', parts } = req.body || {};
  if (!await isTeacher(jwt)) return res.status(401).json({ error: 'session_expired' });
  if (!OK.test(model) || !Array.isArray(parts) || !parts.length) return res.status(400).json({ error: 'bad_request' });
  try {
    const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(280000),
      body: JSON.stringify({ contents: [{ parts: parts.map(p => p.img ? { ...img(p.img), mediaResolution: { level: 'MEDIA_RESOLUTION_' + r } } : { text: String(p.text) }) }], generationConfig: { responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: level || 'medium' } } }) });
    const d = await g.json();
    if (!g.ok) return res.status(g.status).json({ error: String(d.error?.message).slice(0, 400) });
    return res.status(200).json({ text: (d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''), usage: d.usageMetadata });
  } catch (e) { console.error(e); return res.status(502).json({ error: 'ai_failed' }); }
};
