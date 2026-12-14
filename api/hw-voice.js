// 선생님이 수업 끝에 말한 숙제(짧은 녹음)를 알아듣고 책·범위·마감으로 나눠 돌려줘요. 저장은 선생님이 확인한 뒤 화면에서 해요.
// 영어·과학 용어가 섞여도 알아듣게, 등록된 문제집 이름과 다음 수업 날을 같이 알려 줘요.
const { isTeacher, geminiAny, mediaType } = require('./_gemini');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'no_ai_key' });
  try {
    const { jwt, audio, mime, books, today, next, units } = req.body || {};
    if (!audio || String(audio).length > 4.2e6) return res.status(400).json({ error: 'bad_request' });
    if (!(await isTeacher(jwt))) return res.status(403).json({ error: 'not_teacher' });
    const list = (Array.isArray(books) ? books : []).slice(0, 80).map(b => String(b).slice(0, 60));
    const prompt = `통합과학 학원 선생님이 수업 끝에 숙제를 말한 녹음이에요. 한국어에 영어와 과학 용어(예: 옥텟, 이온 결합, covalent, 주기율표)가 섞여 있어요.
오늘: ${String(today || '').slice(0, 20)}. 다음 수업 날: ${String(next || '모름').slice(0, 20)}.
등록된 문제집: ${list.length ? list.join(', ') : '없음'}
자주 쓰는 단원 이름: ${(Array.isArray(units) ? units : []).slice(0, 40).join(', ')}
할 일:
- heard: 들은 말을 그대로 받아써요(과학 용어는 바른 표기로).
- book: 말한 책이 등록된 문제집 중 하나와 비슷하면 그 이름을 목록 그대로 적어요(예: "오투" → 목록의 "고1 오투"). 개정판(예: 15개정, 22개정)만 다른 책이 여럿인데 어느 것인지 말하지 않았으면 목록에서 가장 앞에 있는 것을 고르고, unsure에 "문제집이 22개정 책이 맞는지"처럼 적어요. 없으면 말한 책 이름, 말 안 했으면 null.
- what: 숙제 한 줄. "책 이름 쪽 범위 문항" 순서로 짧게(예: "고1 오투 42~47쪽 1~20번"). 쪽마다 문항이 다르면 쪽마다 나눠 적어요(예: "오투 3-1 14쪽 1~8번, 15쪽 9~13번"). "14쪽은 5번까지만"은 "14쪽 1~5번", 띄엄띄엄 말한 번호는 "14쪽 1, 3, 5번", 빼라고 한 번호는 "14쪽 1~8번 (3번 빼고)", 쪽만 말했으면 쪽만. 말한 것만 적고 지어내지 마요.
- unit: 단원을 말했으면 그 단원(자주 쓰는 이름과 비슷하면 그 이름), 아니면 null.
- items: 문항 수를 알 수 있으면 숫자(예: 1~20번이면 20), 모르면 null.
- due: 마감 날짜 YYYY-MM-DD. "다음 시간까지"나 말이 없으면 다음 수업 날, 요일을 말했으면 오늘 뒤 가장 가까운 그 요일.
- unsure: 잘 안 들려서 선생님이 꼭 확인해야 할 부분이 있으면 짧게, 없으면 null.
JSON 하나로만 답해요: {"heard":"","book":null,"what":"","unit":null,"items":null,"due":null,"unsure":null}`;
    const parts = [{ text: prompt }, { inline_data: { mime_type: /^audio\//.test(mime || '') ? mediaType(mime) : 'audio/wav', data: String(audio).replace(/^data:[^,]+,/, '') } }];
    // 짧은 말은 가벼운 모델이 훨씬 빨라요. 실패하거나 못 알아들으면 다음 모델로
    let out, err; for (const m of ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-latest']) try { out = await geminiAny(parts, undefined, [m]); if (out?.what) break; } catch (e) { if (!e.code) throw e; err = e; }
    if (!out && err) throw err;
    if (!out || !out.what) return res.status(422).json({ error: 'nothing_heard', heard: out?.heard || '' });
    return res.status(200).json(out);
  } catch (e) {
    if (e.code) return res.status(e.code === 'ai_quota' ? 429 : 502).json({ error: e.code });
    console.error(e); return res.status(500).json({ error: 'server' });
  }
};
