// 학생이 찍은 문제집 페이지 → 쪽·번호·학생 답 읽기 → 정답표(answer_bank)로 바로 O/X.
// 정답표에 없는 문항만 AI가 직접 풀어서 매기고 'AI'로 표시해요. 정답은 학생에게 보내지 않아요.
const { rpc, gemini, photo, circ, MARKS, VISION, INGEST_MODEL } = require('./_gemini');

const JUDGE = list => `과학 문제 채점이에요. 문항마다 정답(해설)과 학생 답을 비교해 뜻이 맞는지만 판단해 주세요.
- 표기만 다르면 맞음: 화학식과 이름(NaCl = 염화 나트륨), 단위 표기, 띄어쓰기, 같은 뜻의 다른 말.
- 서술형(essay)은 정답의 핵심 내용이 다 들어 있으면 맞음, 핵심이 빠지거나 틀린 내용이 있으면 틀림.
- 학생 답이 "모름"이거나 비었으면 틀림.
- (1)(2)(3), (가)(나)(다), ㉠㉡㉢처럼 칸이 나뉜 문제는 칸마다 같은 칸끼리 비교해요. 한 칸이라도 바뀌거나 빠지거나 틀리면 틀림.
${list.map(x => `[${x.id}] ${x.essay ? '서술형' : '단답'} / 정답: ${x.key} / 학생: ${x.mine}`).join('\n')}
JSON 하나로만 답해요: {"v":{"문항 id":"o" 또는 "x"}}`;

const READ = (n, map) => `학생이 푼 과학 문제집 사진 ${n / 2}장이에요. 사진마다 조금 겹치게 둘로 나눈 조각을 '사진 1 앞 조각', '사진 1 뒤 조각'처럼 이름을 붙여 보내요. 학생이 고르거나 적은 답만 읽어 주세요. 정답을 풀거나 추측하지 마세요.
사진에 보이는 쪽마다 아래를 적어요. 두 쪽이 펼쳐져 찍혔으면 쪽마다 따로 적어요. 책 한 쪽은 왼쪽 단과 오른쪽 단으로 되어 있으니, 사진 한 장에서 책 가운데 접힌 곳 없이 나란한 두 단은 같은 쪽이에요. 한 쪽을 둘로 나눠 적지 마세요.
- photo: 그 쪽이 찍힌 사진 번호
- page: 그 쪽에 인쇄된 쪽 번호(숫자). 안 보이거나 잘렸으면 ${map.length ? '아래 [정답표 쪽 목록]에서 제목과 문항 번호가 맞는 쪽을 골라 적고, 옆 쪽이나 앞뒤 사진의 번호도 참고해요. 목록이 범위(278~280)면 그 첫 숫자를 적어요. 그래도 모르면 null' : 'null'}.
- section: 그 쪽 위아래에 인쇄된 단원 이름과 코너 제목을 모두 이어서(예: "Ⅱ. 빛과 파동 02 거울과 렌즈 중단원 기출 문제"). 같은 책에서 문항 번호가 이어지는 사진들이면 한쪽에만 보이는 제목도 합쳐서 모두 똑같이 적어요. 없으면 null.
- items: 보이는 문항마다 {"num": 인쇄된 문항 번호 그대로(예: "01"), "seen": 그 문항에 있는 손글씨 표시를 짧게, "mine": 학생 답}
- mine: 객관식은 학생이 고른 보기 번호를 숫자로(①=1, ⑥=6). 서술형은 학생이 쓴 문장을 그대로 다 적어요. 여러 개 고르는 문제면 "2,4".
  ㄱ·ㄴ·ㄷ을 적었으면 "ㄱ,ㄷ"처럼. 단답은 쓴 그대로. 안 풀었거나 알아볼 수 없으면 null.
- 사진에 보이는 문항은 하나도 빠뜨리지 마세요. 사진 왼쪽이 잘려 번호가 안 보이는 문항도 순서로 번호를 알아내서 꼭 적어요(예: 5~8번이 있는 쪽에서 오른쪽 단이 7, 8번이면 번호가 잘린 왼쪽 단은 위에서부터 5, 6번). 옆 장이 조금만 걸쳐 찍혀 보기가 잘린 문항은 적지 않아요. (1)(2)(3)으로 나뉜 문제는 번호 하나로 묶어 "(1) … (2) … (3) …"처럼 적어요.
${MARKS}${map.length ? `
[정답표 쪽 목록]\n${map.map(x => `${x.p}쪽 ${x.s || ''} (${x.n.join(',')}번)`).join('\n')}` : ''}
JSON 하나로만 답해요: {"pages":[{"photo":1,"page":278,"section":"...","items":[{"num":"01","seen":"③에 체크, 문제 옆에 3","mine":"3"}]}]}`;

const SOLVE = list => `과학 문제집 사진이에요. 아래 문항을 직접 풀어서 정답만 알려 주세요. 학생이 적은 표시는 무시하고 문제만 보고 풀어요.
문항: ${list.join(', ')}
- 객관식은 정답 보기 번호 숫자(①=1), 여러 개면 "2,4". ㄱ·ㄴ·ㄷ 고르기는 보기 번호로. 단답은 정답 글자만.
- 그림이 잘려 있거나 자신 없으면 null.
JSON 하나로만 답해요: {"answers":{"쪽-번호":"정답"}} (예: {"answers":{"278-01":"3"}})`;

// 읽은 쪽이 정답표와 안 맞으면 문항 번호가 들어맞는 가장 가까운 쪽으로 고쳐요. (숙제에 적힌 쪽 범위 안에서만)
const key = n => String(n ?? '').replace(/\s|번/g, '').replace(/^0+(?=\d)/, '');
function fitPage(page, nums, map){
  const N = nums.map(key), hit = x => N.filter(n => x.n.includes(n)).length, at = x => +String(x.p).split('~')[0], has = x => { const [a, b] = String(x.p).split('~').map(Number); return page >= a && page <= (b || a); };
  if (!N.length || page != null && map.some(x => has(x) && hit(x) >= N.length / 2)) return page;
  const best = Math.max(0, ...map.map(hit)); if (best < N.length / 2) return page;
  const c = map.filter(x => hit(x) === best).sort((a, b) => Math.abs(at(a) - page) - Math.abs(at(b) - page));
  return c.length === 1 || page != null && Math.abs(at(c[0]) - page) < Math.abs(at(c[1]) - page) ? at(c[0]) : page;
}

// 객관식 답은 다른 모델 하나 이상이 똑같이 읽었을 때만 믿어요
function vote(all, others){
  const n = v => String(v ?? '').replace(/[\s,]/g, '');
  for (const [k, x] of all) if (/^[1-9ㄱ-ㅎ]+$/.test(n(x.mine)) || x.mine == null){
    const v = others.map(o => n(o.get(k)?.mine)).filter(Boolean), two = v.length > 1 && v[0] === v[1] ? others.find(o => o.get(k)?.mine != null).get(k).mine : null;
    if (x.mine == null || !v.includes(n(x.mine))) x.mine = two;
  }
  for (const o of others) for (const [k, x] of o) if (!all.has(k)) all.set(k, { ...x, mine: others.filter(p => n(p.get(k)?.mine) && n(p.get(k).mine) === n(x.mine)).length > 1 ? x.mine : null });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'no_ai_key' });
  try {
    const { token, book, hw, images, fix } = req.body || {};
    const G = fix ? 'student_photo_fix' : 'student_photo_grade', J = fix ? 'student_photo_fix_judge' : 'student_photo_judge';   // fix: 틀린 문제를 고쳐 다시 찍은 사진 (한 번만)
    if (!token || !book || !Array.isArray(images) || !images.length || images.length > 8) return res.status(400).json({ error: 'bad_request' });
    const books = await rpc('student_books', { p_token: token }); // 로그인 확인도 같이 돼요
    if (!books.some(b => b.id === +book)) return res.status(400).json({ error: 'no_book' });
    const pics = images.flatMap((d, i) => [{ text: `사진 ${(i >> 1) + 1} ${i % 2 ? '뒤' : '앞'} 조각` }, photo(d)]);   // 화면에서 사진마다 두 조각으로 보내요
    // 쪽마다 어떤 번호가 있는지 (정답은 빼고). 숙제에 쪽 범위가 적혀 있으면 그 쪽만. 13_photo_pages.sql 실행 전이면 빈 목록
    const map = await rpc('student_page_map', { p_token: token, p_book: +book, p_hw: hw ? +hw : null }).catch(e => { console.error('page_map', e.message); return []; });
    // 가끔 빈 답이 와요. 그러면 다음 모델로 한 번 더 읽어요
    const look = async models => { const r = await gemini([{ text: READ(images.length, map) }, ...pics], 0, models), model = r.model, pages = (Array.isArray(r) ? r.flatMap(x => x?.pages || (x?.items ? [x] : [])) : r.pages) || []; return { pages, model }; };
    let read = await look(VISION);
    if (!read.pages.some(p => p?.items?.length)) read = await look(VISION.slice(VISION.indexOf(read.model) + 1).concat(VISION[0]));
    // 읽은 것 → 쪽을 바로잡고 { '쪽|번호': 문항 } 으로
    const collect = async pages => {
      pages = pages.filter(Boolean); const numsOf = p => (p.items || []).filter(it => it && it.num != null).map(it => String(it.num).slice(0, 20));
      if (hw && map.length && map.length <= 40) for (const p of pages) p.page = fitPage(+p.page || null, numsOf(p), map);
      // 쪽 번호가 안 찍힌 쪽은 단원 제목으로 정답표에서 찾아요 (12_find_page.sql, 못 찾으면 예전처럼)
      const found = new Map();
      for (const p of pages) if (p.page == null && p.section) found.set(p, await rpc('student_find_pages', { p_token: token, p_book: +book, p_section: String(p.section), p_nums: numsOf(p) }).catch(e => { console.error('find_pages', e.message); return {}; }));
      const all = new Map();   // 나눈 사진에서 두 번 읽힌 문항은 답이 있는 쪽 하나만
      for (const p of pages) for (const it of p.items || []) if (it && it.num != null){ const x = { page: p.page ?? found.get(p)?.[String(it.num).slice(0, 20)] ?? null, section: p.section ?? null, num: String(it.num).slice(0, 20), mine: circ(it.mine, 300) }, k = [x.page ?? x.section, key(x.num)].join('|'); if (all.get(k)?.mine == null) all.set(k, x); }
      return all;
    };
    const all = await collect(read.pages);
    // 가장 잘 읽는 모델의 하루 한도가 차면, 예비 모델 셋이 읽어서 둘 이상 같은 객관식 답만 채점하고 나머지는 '?'로 남겨요
    if (read.model !== VISION[0]){
      const at = VISION.indexOf(read.model), more = await Promise.all([VISION.slice(at + 1), [...VISION.slice(-2)].filter(m => m !== read.model)].filter(l => l.length).map(l => look(l).then(r => collect(r.pages)).catch(() => null)));
      vote(all, more.filter(Boolean));
    }
    const items = [...all.values()];
    if (!items.length) return res.status(422).json({ error: 'nothing_read' });
    const args = { p_token: token, p_book: +book, p_hw: hw ? +hw : null };
    const first = await rpc(G, { ...args, p_items: items });
    let results = first.results || [], judge = first.judge || [], unsolved = 0;
    const need = (first.need || []).filter(x => x.mine != null);
    if (need.length){
      const keyOf = x => `${x.page ?? '?'}-${x.num}`;
      let ans = {};
      try { ans = (await gemini([{ text: SOLVE(need.map(x => `${x.page ? x.page + '쪽 ' : ''}${x.num}번`)) }, ...pics], 0, VISION)).answers || {}; }
      catch (e) { if (e.code !== 'ai_quota' && e.code !== 'ai_unreadable') throw e; }
      const norm = k => String(k).replace(/\s|쪽|번/g, '').replace(/(^|-)0+(\d)/g, '$1$2');
      const byKey = {}; for (const [k, v] of Object.entries(ans)) byKey[norm(k)] = circ(v);
      const solved = need.map(x => ({ ...x, ai: byKey[norm(keyOf(x))] ?? null })).filter(x => x.ai);
      unsolved = need.length - solved.length;
      if (solved.length){ const second = await rpc(G, { ...args, p_items: solved }); results = results.concat(second.results || []); judge = judge.concat(second.judge || []); }
    }
    if (judge.length){ // 글자가 다른 단답·서술형: AI가 뜻으로 비교 (실패하면 '?'로 남겨요)
      let v = {}; try { v = (await gemini([{ text: JUDGE(judge) }], 0, [INGEST_MODEL, 'gemini-3.1-flash-lite'])).v || {}; } catch (e) { if (!String(e.code).startsWith('ai_')) throw e; }
      const done = await rpc(J, { p_token: token, p_items: judge.map(x => ({ id: x.id, v: ['o', 'x'].includes(String(v[x.id] ?? '').toLowerCase()) ? String(v[x.id]).toLowerCase() : null })) });
      results = results.concat(done || []);
    }
    return res.status(200).json({ results, unsolved, model: read.model });
  } catch (e) {
    const m = String(e.code || e.message || e);
    if (m.includes('session_expired')) return res.status(401).json({ error: 'session_expired' });
    if (m.startsWith('ai_')) return res.status(m === 'ai_quota' ? 429 : 502).json({ error: m });
    console.error(e); return res.status(500).json({ error: 'server' });
  }
};
module.exports.fitPage = fitPage; module.exports.vote = vote;
