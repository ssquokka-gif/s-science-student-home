// 학생이 찍은 문제집 페이지 → 쪽·번호·학생 답 읽기 → 정답표(answer_bank)로 바로 O/X.
// 정답표에 없는 문항만 AI가 직접 풀어서 매기고 'AI'로 표시해요. 정답은 학생에게 보내지 않아요.
const { rpc, gemini, img, circ } = require('./_gemini');

const JUDGE = list => `과학 문제 채점이에요. 문항마다 정답(해설)과 학생 답을 비교해 뜻이 맞는지만 판단해 주세요.
- 표기만 다르면 맞음: 화학식과 이름(NaCl = 염화 나트륨), 단위 표기, 띄어쓰기, 같은 뜻의 다른 말.
- 서술형(essay)은 정답의 핵심 내용이 다 들어 있으면 맞음, 핵심이 빠지거나 틀린 내용이 있으면 틀림.
- 학생 답이 "모름"이거나 비었으면 틀림.
${list.map(x => `[${x.id}] ${x.essay ? '서술형' : '단답'} / 정답: ${x.key} / 학생: ${x.mine}`).join('\n')}
JSON 하나로만 답해요: {"v":{"문항 id":"o" 또는 "x"}}`;

const READ = n => `학생이 푼 과학 문제집 사진 ${n}장이에요. 학생이 고르거나 적은 답만 읽어 주세요. 정답을 풀거나 추측하지 마세요.
사진에 보이는 쪽마다 아래를 적어요. 두 쪽이 펼쳐져 찍혔으면 쪽마다 따로 적어요.
- page: 그 쪽에 인쇄된 쪽 번호(숫자). 안 보이면 null.
- section: 그 쪽 위에 있는 단원·코너 제목(예: "대표 문제", "중단원 마무리"). 없으면 null.
- items: 보이는 문항마다 {"num": 인쇄된 문항 번호 그대로(예: "01"), "mine": 학생 답}
- mine: 객관식은 동그라미·체크한 보기 번호를 1~5 숫자로(①=1). 서술형은 학생이 쓴 문장을 그대로 다 적어요. 여러 개 고르는 문제면 "2,4".
  보기에 빗금(/)이나 X를 그은 것은 지운 보기라 답이 아니에요. 문제 옆에 숫자를 크게 손으로 써 두었으면 그 숫자가 답이에요.
  ㄱ·ㄴ·ㄷ을 적었으면 "ㄱ,ㄷ"처럼. 단답은 쓴 그대로. 안 풀었거나 알아볼 수 없으면 null.
JSON 하나로만 답해요: {"pages":[{"page":278,"section":"...","items":[{"num":"01","mine":"3"}]}]}`;

const SOLVE = list => `과학 문제집 사진이에요. 아래 문항을 직접 풀어서 정답만 알려 주세요. 학생이 적은 표시는 무시하고 문제만 보고 풀어요.
문항: ${list.join(', ')}
- 객관식은 정답 보기 번호 1~5(①=1), 여러 개면 "2,4". ㄱ·ㄴ·ㄷ 고르기는 보기 번호로. 단답은 정답 글자만.
- 그림이 잘려 있거나 자신 없으면 null.
JSON 하나로만 답해요: {"answers":{"쪽-번호":"정답"}} (예: {"answers":{"278-01":"3"}})`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'no_ai_key' });
  try {
    const { token, book, hw, images, fix } = req.body || {};
    const G = fix ? 'student_photo_fix' : 'student_photo_grade', J = fix ? 'student_photo_fix_judge' : 'student_photo_judge';   // fix: 틀린 문제를 고쳐 다시 찍은 사진 (한 번만)
    if (!token || !book || !Array.isArray(images) || !images.length || images.length > 4) return res.status(400).json({ error: 'bad_request' });
    const books = await rpc('student_books', { p_token: token }); // 로그인 확인도 같이 돼요
    if (!books.some(b => b.id === +book)) return res.status(400).json({ error: 'no_book' });
    const pics = images.map(img);
    const read = await gemini([{ text: READ(images.length) }, ...pics]);
    const items = [];
    for (const p of read.pages || []) for (const it of p.items || []) if (it && it.num != null) items.push({ page: p.page ?? null, section: p.section ?? null, num: String(it.num).slice(0, 20), mine: circ(it.mine, 300) });
    if (!items.length) return res.status(422).json({ error: 'nothing_read' });
    const args = { p_token: token, p_book: +book, p_hw: hw ? +hw : null };
    const first = await rpc(G, { ...args, p_items: items });
    let results = first.results || [], judge = first.judge || [], unsolved = 0;
    const need = (first.need || []).filter(x => x.mine != null);
    if (need.length){
      const keyOf = x => `${x.page ?? '?'}-${x.num}`;
      let ans = {};
      try { ans = (await gemini([{ text: SOLVE(need.map(x => `${x.page ? x.page + '쪽 ' : ''}${x.num}번`)) }, ...pics])).answers || {}; }
      catch (e) { if (e.code !== 'ai_quota' && e.code !== 'ai_unreadable') throw e; }
      const norm = k => String(k).replace(/\s|쪽|번/g, '').replace(/(^|-)0+(\d)/g, '$1$2');
      const byKey = {}; for (const [k, v] of Object.entries(ans)) byKey[norm(k)] = circ(v);
      const solved = need.map(x => ({ ...x, ai: byKey[norm(keyOf(x))] ?? null })).filter(x => x.ai);
      unsolved = need.length - solved.length;
      if (solved.length){ const second = await rpc(G, { ...args, p_items: solved }); results = results.concat(second.results || []); judge = judge.concat(second.judge || []); }
    }
    if (judge.length){ // 글자가 다른 단답·서술형: AI가 뜻으로 비교 (실패하면 '?'로 남겨요)
      let v = {}; try { v = (await gemini([{ text: JUDGE(judge) }])).v || {}; } catch (e) { if (!String(e.code).startsWith('ai_')) throw e; }
      const done = await rpc(J, { p_token: token, p_items: judge.map(x => ({ id: x.id, v: ['o', 'x'].includes(String(v[x.id] ?? '').toLowerCase()) ? String(v[x.id]).toLowerCase() : null })) });
      results = results.concat(done || []);
    }
    return res.status(200).json({ results, unsolved });
  } catch (e) {
    const m = String(e.code || e.message || e);
    if (m.includes('session_expired')) return res.status(401).json({ error: 'session_expired' });
    if (m.startsWith('ai_')) return res.status(m === 'ai_quota' ? 429 : 502).json({ error: m });
    console.error(e); return res.status(500).json({ error: 'server' });
  }
};
