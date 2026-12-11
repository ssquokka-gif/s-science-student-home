// 선생님이 올린 정답·해설 PDF를 몇 쪽씩 잘라 AI에게 읽혀 [쪽, 단원, 번호, 정답] 목록으로 돌려줘요.
// 선생님 화면이 처음부터 끝까지 이 함수를 여러 번 불러 정답표(answer_bank)에 넣어요.
const { PDFDocument } = require('pdf-lib');
const { SB_URL, SB_KEY, isTeacher, gemini, circ } = require('./_gemini');

let cache = { path: null, bytes: null };
async function loadPdf(path, jwt){
  if (cache.path !== path){
    const r = await fetch(`${SB_URL}/storage/v1/object/authenticated/books/${path.split('/').map(encodeURIComponent).join('/')}`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${jwt}` } });
    if (!r.ok) throw Object.assign(new Error('pdf_missing'), { code: 'pdf_missing' });
    cache = { path, bytes: new Uint8Array(await r.arrayBuffer()) };
  }
  return PDFDocument.load(cache.bytes, { ignoreEncryption: true });
}

const PROMPT = (from, to, ctx) => `과학 문제집의 정답·해설 PDF 일부예요(전체 PDF의 ${from}~${to}쪽). 보이는 모든 문항의 정답을 빠짐없이 뽑아 주세요.
- page_from, page_to: 그 정답이 속한 '문제 본문'의 쪽 번호예요. 해설에 "본문 12쪽", "p.12~13", "12~13쪽"처럼 적혀 있으면 그 값을 써요. 해설지 자체의 쪽 번호는 쓰지 마세요. 한 쪽이면 page_to는 null, 표시가 없으면 둘 다 null.
- section: 정답이 속한 단원이나 코너 제목(예: "Ⅰ-1 물질의 규칙성 대표 문제").
- num: 문항 번호를 인쇄된 그대로(예: "01", "서술형 2").
- answer: 객관식은 정답 보기 번호 1~5(①=1), 여러 개면 "2,4". ㄱ·ㄴ·ㄷ 고르기도 보기 번호가 있으면 번호로. 단답은 정답 글자. 서술형처럼 긴 답은 핵심 낱말만 30자 안으로.
- 해설 문장은 빼고 정답만 적어요.${ctx && (ctx.page || ctx.section) ? `
- 이 부분 앞에서 이어지는 정답은 본문 ${ctx.page || '?'}쪽, 단원 "${String(ctx.section || '').slice(0, 60)}"에 속해 있었어요.` : ''}
JSON 하나로만 답해요: {"answers":[{"page_from":12,"page_to":13,"section":"...","num":"01","answer":"3"}]}`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'no_ai_key' });
  try {
    const { jwt, path, from, ctx } = req.body || {};
    if (!jwt || !path || !/^\d+\/[\w-]+\.pdf$/.test(path)) return res.status(400).json({ error: 'bad_request' });
    if (!(await isTeacher(jwt))) return res.status(403).json({ error: 'not_teacher' });
    const src = await loadPdf(path, jwt), total = src.getPageCount();
    const start = Math.max(1, +from || 1); if (start > total) return res.status(200).json({ total, to: total, answers: [] });
    let to = Math.min(total, start + 7), data;
    for (;;){ // 8쪽씩, 너무 크면 줄여요 (요청 한 번에 20MB 안)
      const out = await PDFDocument.create();
      (await out.copyPages(src, Array.from({ length: to - start + 1 }, (_, i) => start - 1 + i))).forEach(p => out.addPage(p));
      data = Buffer.from(await out.save()).toString('base64');
      if (data.length < 14e6 || to === start) break;
      to = start + Math.floor((to - start) / 2);
    }
    if (data.length >= 19e6) return res.status(413).json({ error: 'page_too_big', total, to });
    const j = await gemini([{ text: PROMPT(start, to, ctx) }, { inline_data: { mime_type: 'application/pdf', data } }], 32000);
    const int = v => { const n = parseInt(String(v ?? '').replace(/[^0-9]/g, ''), 10); return n >= 1 && n <= 3000 ? n : null; };
    const answers = (j.answers || []).map(a => ({ page_from: int(a.page_from), page_to: int(a.page_to), section: a.section ? String(a.section).slice(0, 100) : null, num: String(a.num ?? '').trim().slice(0, 20), answer: circ(a.answer) }))
      .filter(a => a.num && a.answer).map(a => ({ ...a, page_to: a.page_to && a.page_from && a.page_to >= a.page_from && a.page_to - a.page_from < 20 ? a.page_to : null }));
    const last = answers[answers.length - 1];
    return res.status(200).json({ total, to, answers, ctx: last ? { page: last.page_from, section: last.section } : ctx || null });
  } catch (e) {
    const m = String(e.code || e.message || e);
    if (m.startsWith('ai_')) return res.status(m === 'ai_quota' ? 429 : 502).json({ error: m });
    if (m === 'pdf_missing') return res.status(404).json({ error: m });
    if (/encrypt|parse|Invalid PDF|No PDF header/i.test(m)) return res.status(422).json({ error: 'pdf_unreadable' });
    console.error(e); return res.status(500).json({ error: 'server' });
  }
};
