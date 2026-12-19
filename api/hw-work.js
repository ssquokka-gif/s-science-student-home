// 답 번호를 눌러 낸 숙제: 함께 낸 사진에 문항마다 풀이 흔적이 있는지만 봐요 (베끼기 의심 표시용).
// 답이나 풀이는 읽지도 쓰지도 않아요. 결과는 photo_grades.work 에 적혀 _hw_score 의 nowork 가 그대로 써요.
const { rpc, claude, gemini, img, overLimit } = require('./_gemini');

const ASK = (n, list) => `학생이 푼 과학 문제집 사진 ${n}장이에요. 아래 문항마다 학생이 문제를 푼 흔적이 있는지만 봐요. 정답을 풀거나 답을 적지 마세요.
흔적: 답 표시 하나(고른 번호의 체크·동그라미, 답으로 쓴 숫자) 말고 계산식, 밑줄, 그림이나 표에 그은 선, 지운 보기(X·빗금), ㄱ·ㄴ·ㄷ 옆 O/X, 메모. 하나라도 있으면 true, 하나도 없으면 false. 사진에 그 문항이 안 보이면 null.
문항: ${list.map(x => `${x.page ?? '?'}쪽 ${x.num}번`).join(', ')}
JSON 하나로만 답해요: {"items":[{"page":278,"num":"3","work":true}]}`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  try {
    const { token, book, items, images } = req.body || {};
    if (!token || !+book || !Array.isArray(items) || !items.length || items.length > 80 || !Array.isArray(images) || !images.length || images.length > 8) return res.status(400).json({ error: 'bad_request' });
    await rpc('student_books', { p_token: token });   // 로그인 확인
    if (await overLimit(token)) return res.status(429).json({ error: 'ai_limit' });
    const list = items.map(x => ({ page: Number.isInteger(x.page) ? x.page : null, num: String(x.num ?? '').slice(0, 20) })).filter(x => x.num);
    const parts = [{ text: ASK(images.length, list) }, ...images.flatMap((d, i) => [{ text: `사진 ${i + 1}` }, img(d)])];
    const r = await claude(parts, 3000) || await gemini(parts, 0, ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest']);
    const out = (r?.items || []).filter(x => typeof x.work === 'boolean').map(x => ({ page: x.page, num: String(x.num), work: x.work }));
    if (out.length) await rpc('student_photo_work', { p_token: token, p_book: +book, p_items: out });
    return res.status(200).json({ n: out.length });
  } catch (e) {
    const m = String(e.code || e.message || e);
    if (m.includes('session_expired')) return res.status(401).json({ error: 'session_expired' });
    if (!m.startsWith('ai_')) console.error(e);
    return res.status(502).json({ error: m.startsWith('ai_') ? m : 'server' });
  }
};
