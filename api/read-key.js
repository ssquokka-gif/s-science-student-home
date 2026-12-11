// 선생님이 올린 교재 해설(정답) 사진에서 번호별 정답을 읽어 '1-③ 2-①' 글로 돌려줘요.
// 선생님 로그인 토큰을 확인한 뒤에만 동작해요. GEMINI_API_KEY 가 필요해요.
const SB_URL = process.env.SUPABASE_URL || 'https://vfwougpajwnuiahbfoml.supabase.co';
const SB_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_cNGh9frmNX7N1r-76pxlBw_fQ_aHoV-';
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'no_ai_key' });
  try {
    const { jwt, images, range } = req.body || {};
    if (!jwt || !Array.isArray(images) || !images.length || images.length > 4) return res.status(400).json({ error: 'bad_request' });
    const t = await fetch(`${SB_URL}/rest/v1/rpc/is_teacher`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' }, body: '{}' });
    if (!t.ok || (await t.json()) !== true) return res.status(403).json({ error: 'not_teacher' });
    const prompt = `과학 문제집 해설(정답) 페이지 사진이에요. 번호별 정답만 읽어 주세요.${range ? ` 숙제 범위: ${String(range).slice(0, 100)}.` : ''}
- 객관식은 정답 보기 번호를 1~5 숫자로(①=1), 단답은 정답 글자 그대로.
- 사진에 있는 문항 번호를 그대로 써요(01은 1). 해설 문장은 빼요.
JSON 하나로만 답해요: {"answers": {"번호": "정답"}}`;
    const parts = [{ text: prompt }, ...images.map(d => ({ inline_data: { mime_type: 'image/jpeg', data: String(d).replace(/^data:image\/\w+;base64,/, '') } }))];
    const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
    if (g.status === 429) return res.status(429).json({ error: 'ai_quota' });
    if (!g.ok) return res.status(502).json({ error: 'ai_failed' });
    const txt = ((await g.json()).candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
    let a; try { a = JSON.parse(txt.replace(/^```json|```$/g, '').trim()).answers || {}; } catch { return res.status(502).json({ error: 'ai_unreadable' }); }
    const C = ['', '①', '②', '③', '④', '⑤'];
    const text = Object.keys(a).map(k => [parseInt(String(k).replace(/[^0-9]/g, ''), 10), a[k]]).filter(([n, v]) => n >= 1 && n <= 200 && v != null).sort((x, y) => x[0] - y[0])
      .map(([n, raw]) => { const v = String(raw).trim().replace(/[①②③④⑤]/g, c => '①②③④⑤'.indexOf(c) + 1).slice(0, 40); return `${n}-${/^[1-5]$/.test(v) ? C[+v] : v.replace(/\s+/g, '')}`; }).join(' ');
    if (!text) return res.status(422).json({ error: 'nothing_read' });
    return res.status(200).json({ text });
  } catch (e) { console.error(e); return res.status(500).json({ error: 'server' }); }
};
