// 선생님이 올린 정답·해설 PDF를 몇 쪽씩 잘라 AI에게 읽혀 [쪽, 단원, 번호, 정답] 목록으로 돌려줘요.
// 선생님 화면이 처음부터 끝까지 이 함수를 여러 번 불러 정답표(answer_bank)에 넣어요.
const { PDFDocument } = require('pdf-lib');
const { SB_URL, SB_KEY, INGEST_MODEL, isTeacher, gemini, circ } = require('./_gemini');

let cache = { path: null, bytes: null };
async function loadPdf(path, jwt){
  if (cache.path !== path){
    const r = await fetch(`${SB_URL}/storage/v1/object/authenticated/books/${path.split('/').map(encodeURIComponent).join('/')}`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${jwt}` } });
    if (!r.ok) throw Object.assign(new Error('pdf_missing'), { code: 'pdf_missing' });
    cache = { path, bytes: new Uint8Array(await r.arrayBuffer()) };
  }
  return PDFDocument.load(cache.bytes, { ignoreEncryption: true });
}

const PROMPT = (from, to, ctx) => `과학 문제집 PDF의 일부예요(전체 PDF의 ${from}~${to}쪽). 책 뒤나 별책의 '정답과 해설' 부분에 인쇄된 정답만 빠짐없이 뽑아 주세요.
- 문제만 있는 쪽(학생이 푸는 쪽)은 직접 풀지 말고 건너뛰어요. 정답·해설이 하나도 없으면 answers는 빈 목록이에요.
- kind: 이 조각에 정답·해설이 있으면 "answers", 문제만 있으면 "problems", 둘 다 있으면 "mixed".
- page_from, page_to: 그 정답이 속한 '문제 본문'의 쪽 번호예요. 해설에 "본문 12쪽", "p.12~13", "12~13쪽"처럼 적혀 있으면 그 값을 써요. 해설지 자체의 쪽 번호는 쓰지 마세요. 한 쪽이면 page_to는 null, 표시가 없으면 둘 다 null.
- section: 정답이 속한 단원이나 코너 제목(예: "Ⅰ-1 물질의 규칙성 대표 문제").
- num: 문항 번호를 인쇄된 그대로(예: "01", "서술형 2").
- answer: 객관식은 정답 보기 번호 1~5(①=1), 여러 개면 "2,4". ㄱ·ㄴ·ㄷ 고르기도 보기 번호가 있으면 번호로. 단답은 정답 글자. 서술형은 모범 답안의 핵심 내용을 150자 안으로.
- kind: 객관식·ㄱㄴㄷ 고르기는 "choice", 낱말·숫자 단답은 "short", 문장으로 쓰는 서술형은 "essay".
- 해설 문장은 빼고 정답만 적어요.${ctx && (ctx.page || ctx.section) ? `
- 이 부분 앞에서 이어지는 정답은 본문 ${ctx.page || '?'}쪽, 단원 "${String(ctx.section || '').slice(0, 60)}"에 속해 있었어요.` : ''}
JSON 하나로만 답해요: {"kind":"answers","answers":[{"page_from":12,"page_to":13,"section":"...","num":"01","answer":"3","kind":"choice"}]}`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'no_ai_key' });
  try {
    const { jwt, path, from, end, ctx, pdf, total: tot } = req.body || {};
    if (!jwt || (!pdf && (!path || !/^\d+\/[\w-]+\.pdf$/.test(path)))) return res.status(400).json({ error: 'bad_request' });
    if (!(await isTeacher(jwt))) return res.status(403).json({ error: 'not_teacher' });
    if (pdf){ // 선생님 브라우저가 이미 잘라서 보낸 조각 (PDF 파일은 어디에도 저장하지 않아요)
      const f = Math.max(1, +from || 1), t = Math.max(f, +end || f);
      return send(res, await extract(String(pdf), f, t, ctx), +tot || t, f, t, ctx);
    }
    const src = await loadPdf(path, jwt), total = src.getPageCount();
    // from 이 있으면 앞에서부터, end 가 있으면 그 쪽에서 끝나는 8쪽 (책 뒤의 정답부터 거꾸로 읽을 때)
    let start, to;
    if (end){ to = Math.min(total, Math.max(1, +end)); start = Math.max(1, to - 7); } else { start = Math.max(1, +from || 1); to = Math.min(total, start + 7); }
    if (start > total) return res.status(200).json({ total, from: start, to: total, answers: [], kind: 'none' });
    let data;
    for (;;){ // 8쪽씩, 너무 크면 줄여요 (요청 한 번에 20MB 안)
      const out = await PDFDocument.create();
      (await out.copyPages(src, Array.from({ length: to - start + 1 }, (_, i) => start - 1 + i))).forEach(p => out.addPage(p));
      data = Buffer.from(await out.save()).toString('base64');
      if (data.length < 14e6 || to === start) break;
      if (end) start = to - Math.floor((to - start) / 2); else to = start + Math.floor((to - start) / 2);
    }
    if (data.length >= 19e6) return res.status(413).json({ error: 'page_too_big', total, from: start, to });
    return send(res, await extract(data, start, to, ctx), total, start, to, ctx);
  } catch (e) {
    const m = String(e.code || e.message || e);
    if (m.startsWith('ai_')) return res.status(m === 'ai_quota' ? 429 : 502).json({ error: m });
    if (m === 'pdf_missing') return res.status(404).json({ error: m });
    if (/encrypt|parse|Invalid PDF|No PDF header/i.test(m)) return res.status(422).json({ error: 'pdf_unreadable' });
    console.error(e); return res.status(500).json({ error: 'server' });
  }
};

async function extract(data, start, to, ctx){
    const j = await gemini([{ text: PROMPT(start, to, ctx) }, { inline_data: { mime_type: 'application/pdf', data } }], 32000, INGEST_MODEL);
    const int = v => { const n = parseInt(String(v ?? '').replace(/[^0-9]/g, ''), 10); return n >= 1 && n <= 3000 ? n : null; };
    const answers = (j.answers || []).map(a => ({ page_from: int(a.page_from), page_to: int(a.page_to), section: a.section ? String(a.section).slice(0, 100) : null, num: String(a.num ?? '').trim().slice(0, 20), answer: circ(a.answer, 200), kind: ['choice','short','essay'].includes(a.kind) ? a.kind : null }))
      .filter(a => a.num && a.answer).map(a => ({ ...a, page_to: a.page_to && a.page_from && a.page_to >= a.page_from && a.page_to - a.page_from < 20 ? a.page_to : null }));
    return { answers, kind: answers.length ? (j.kind === 'mixed' ? 'mixed' : 'answers') : 'problems' };
}
function send(res, r, total, start, to, ctx){
  const last = r.answers[r.answers.length - 1];
  return res.status(200).json({ total, from: start, to, answers: r.answers, kind: r.kind, ctx: last ? { page: last.page_from, section: last.section } : ctx || null });
}
