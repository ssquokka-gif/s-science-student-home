// 학생이 찍은 숙제 사진에서 답을 읽어 바로 채점해요.
// Vercel 설정 > Environment Variables 에 GEMINI_API_KEY (Google AI Studio 무료 키)를 넣어야 동작해요.
// 정답은 이 함수도 모르고, 읽은 답을 데이터베이스(student_hw_grade)에 넘기면 거기서 채점해요.
const SB_URL = process.env.SUPABASE_URL || 'https://vfwougpajwnuiahbfoml.supabase.co';
const SB_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_cNGh9frmNX7N1r-76pxlBw_fQ_aHoV-';
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';

async function rpc(name, args){
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; }
  if (!r.ok) throw Object.assign(new Error(typeof d === 'object' ? d.message : String(d)), { db: true });
  return d;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'no_ai_key' });
  try {
    const { token, hw, images, jwt, n } = req.body || {};
    if (!Array.isArray(images) || !images.length || images.length > 4) return res.status(400).json({ error: 'bad_request' });
    let h;
    if (jwt){ // 선생님 시험 모드: 답만 읽어 돌려주고 기록하지 않아요
      const t = await fetch(`${SB_URL}/rest/v1/rpc/is_teacher`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' }, body: '{}' });
      if (!t.ok || (await t.json()) !== true) return res.status(403).json({ error: 'not_teacher' });
      const m = Math.min(200, Math.max(1, +n || 30)); h = { keytype: Array.from({ length: m }, () => 'c') };
    } else {
      if (!token || !hw) return res.status(400).json({ error: 'bad_request' });
      // 로그인한 학생인지, 우리 반 숙제인지, 아직 채점 안 했는지 확인
      const home = await rpc('student_hw', { p_token: token });
      h = (home.list || []).find(x => x.id === +hw);
      if (!h || !h.keytype) return res.status(400).json({ error: h ? 'already_graded' : 'not_found' });
    }
    const want = jwt ? [`사진에 보이는 모든 문항(1~${h.keytype.length}번 중)`] : h.keytype.map((t, i) => t === 'n' ? null : `${i + 1}번(${t === 'c' ? '객관식 1~5' : '단답'})`).filter(Boolean);
    const prompt = `학생이 푼 과학 문제집 숙제 사진이에요. 학생이 고르거나 적은 답만 읽어 주세요. 정답을 추측하거나 풀지 마세요.
읽을 문항: ${want.join(', ')}
- 객관식은 학생이 동그라미 치거나 체크한 보기 번호를 1~5 숫자로 적어요(①=1).
- 보기에 빗금(/)이나 X를 그은 것은 학생이 지운 보기라서 답이 아니에요. 여러 보기에 빗금이 있고 하나에만 동그라미가 있으면 그 하나가 답이에요.
- 문제 근처에 숫자를 크게 손으로 써 두었으면 그 숫자가 답이에요.
- 문항 번호는 01, 02처럼 앞에 0이 붙어 있어도 1, 2로 적어요.
- 단답은 학생이 쓴 글자 그대로 적어요.
- 안 풀었거나 알아볼 수 없으면 null.
- 사진의 문항 번호를 그대로 기준으로 해요.
JSON 하나로만 답해요: {"answers": {"번호": "답" 또는 null}}`;
    const parts = [{ text: prompt }, ...images.slice(0, 4).map(d => ({ inline_data: { mime_type: 'image/jpeg', data: String(d).replace(/^data:image\/\w+;base64,/, '') } }))];
    const g = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
    if (g.status === 429) return res.status(429).json({ error: 'ai_quota' });
    if (!g.ok) return res.status(502).json({ error: 'ai_failed' });
    const gj = await g.json();
    const txt = (gj.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
    let read = {}; try { read = JSON.parse(txt.replace(/^```json|```$/g, '').trim()).answers || {}; } catch { return res.status(502).json({ error: 'ai_unreadable' }); }
    const byNum = {}; for (const [k, v] of Object.entries(read)) { const q = parseInt(String(k).replace(/[^0-9]/g, ''), 10); if (q >= 1 && v != null) byNum[q] = v; }
    const answers = h.keytype.map((t, i) => { const v = byNum[i + 1]; return t === 'n' || v == null ? '' : String(v).replace(/[①②③④⑤]/g, c => '①②③④⑤'.indexOf(c) + 1).slice(0, 40); });
    if (!answers.some(Boolean)) return res.status(422).json({ error: 'nothing_read' });
    if (jwt) return res.status(200).json({ answers: answers.slice(0, Math.max(...Object.keys(byNum).map(Number).filter(q => q <= answers.length), 0)) });
    const out = await rpc('student_hw_grade', { p_token: token, p_hw: +hw, p_answers: answers });
    return res.status(200).json({ ...out, answers });
  } catch (e) {
    const m = String(e.message || e);
    if (m.includes('session_expired')) return res.status(401).json({ error: 'session_expired' });
    if (m.includes('already_graded')) return res.status(409).json({ error: 'already_graded' });
    console.error(e); return res.status(500).json({ error: 'server' });
  }
};
