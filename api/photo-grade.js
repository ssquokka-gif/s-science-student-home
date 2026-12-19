// 학생이 찍은 문제집 페이지 → 쪽·번호·학생 답 읽기 → 정답표(answer_bank)로 바로 O/X.
// 정답표에 없는 문항만 AI가 직접 풀어서 매기고 'AI'로 표시해요. 정답은 학생에게 보내지 않아요.
const { rpc, claude, gemini, img, photo, circ, MARKS, VISION, INGEST_MODEL, keepAlive, overLimit } = require('./_gemini');

const JUDGE = list => `과학 문제 채점이에요. 문항마다 정답(해설)과 학생 답을 비교해 뜻이 맞는지만 판단해 주세요.
- 표기만 다르면 맞음: 화학식과 이름(NaCl = 염화 나트륨), 단위 표기, 띄어쓰기, 같은 뜻의 다른 말.
- 서술형(essay)은 정답의 핵심 내용이 다 들어 있으면 맞음, 핵심이 빠지거나 틀린 내용이 있으면 틀림.
- 학생 답이 "모름"이거나 비었으면 틀림.
- (1)(2)(3), (가)(나)(다), ㉠㉡㉢처럼 칸이 나뉜 문제는 칸마다 같은 칸끼리 비교해요. 한 칸이라도 바뀌거나 빠지거나 틀리면 틀림.
${list.map(x => `[${x.id}] ${x.essay ? '서술형' : '단답'} / 정답: ${x.key} / 학생: ${x.mine}`).join('\n')}
JSON 하나로만 답해요: {"v":{"문항 id":"o" 또는 "x"}}`;

const WORK = '답 표시 하나(고른 번호의 체크·동그라미, 답으로 쓴 숫자) 말고 문제를 푼 흔적이 있는지. 계산식, 밑줄, 그림이나 표에 그은 선, 지운 보기(X·빗금), ㄱ·ㄴ·ㄷ 옆 O/X, 메모가 하나라도 있으면 true, 하나도 없으면 false';
const READ = (n, map) => `학생이 푼 과학 문제집 사진 ${n / 2}장이에요. 사진마다 조금 겹치게 둘로 나눈 조각을 '사진 1 앞 조각', '사진 1 뒤 조각'처럼 이름을 붙여 보내요. 학생이 고르거나 적은 답만 읽어 주세요. 정답을 풀거나 추측하지 마세요.
사진에 보이는 쪽마다 아래를 적어요. 두 쪽이 펼쳐져 찍혔으면 쪽마다 따로 적어요. 책 한 쪽은 왼쪽 단과 오른쪽 단으로 되어 있으니, 사진 한 장에서 책 가운데 접힌 곳 없이 나란한 두 단은 같은 쪽이에요. 한 쪽을 둘로 나눠 적지 마세요.
- photo: 그 쪽이 찍힌 사진 번호
- page: 그 쪽에 인쇄된 쪽 번호(숫자). 안 보이거나 잘렸으면 ${map.length ? '아래 [정답표 쪽 목록]에서 제목과 문항 번호가 맞는 쪽을 골라 적고, 옆 쪽이나 앞뒤 사진의 번호도 참고해요. 목록이 범위(278~280)면 그 첫 숫자를 적어요. 그래도 모르면 null' : 'null'}.
- section: 그 쪽 위아래에 인쇄된 단원 이름과 코너 제목을 모두 이어서(예: "Ⅱ. 빛과 파동 02 거울과 렌즈 중단원 기출 문제"). 같은 책에서 문항 번호가 이어지는 사진들이면 한쪽에만 보이는 제목도 합쳐서 모두 똑같이 적어요. 없으면 null.
- items: 보이는 문항마다 {"num": 인쇄된 문항 번호 그대로(예: "01". "유제 1", "유형 2"처럼 앞에 말이 붙어 있으면 "유제1"처럼 말까지), "seen": 그 문항에 있는 손글씨 표시를 짧게, "mine": 학생 답, "work": 풀이 흔적이 있으면 true, 없으면 false}
- mine: 객관식은 학생이 고른 보기 번호를 숫자로(①=1, ⑥=6). 서술형은 학생이 쓴 문장을 그대로 다 적어요. 여러 개 고르는 문제면 "2,4".
  ㄱ·ㄴ·ㄷ을 적었으면 "ㄱ,ㄷ"처럼. 단답은 쓴 그대로. 안 풀었거나 알아볼 수 없으면 null.
- 사진에 보이는 문항은 하나도 빠뜨리지 마세요. 사진 왼쪽이 잘려 번호가 안 보이는 문항도 순서로 번호를 알아내서 꼭 적어요(예: 5~8번이 있는 쪽에서 오른쪽 단이 7, 8번이면 번호가 잘린 왼쪽 단은 위에서부터 5, 6번). 옆 장이 조금만 걸쳐 찍혀 보기가 잘린 문항은 적지 않아요. (1)(2)(3)으로 나뉜 문제는 번호 하나로 묶어 "(1) … (2) … (3) …"처럼 적어요.
- work: ${WORK}
${MARKS}${map.length ? `
[정답표 쪽 목록]\n${map.map(x => `${x.p}쪽 ${x.s || ''} (${x.n.join(',')}번)`).join('\n')}` : ''}
JSON 하나로만 답해요: {"pages":[{"photo":1,"page":278,"section":"...","items":[{"num":"01","seen":"③에 체크, 문제 옆에 3","mine":"3","work":true}]}]}`;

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

// ---- 가벼운 모델(무료 하루 500번씩)로 읽기: 쪽 찾기 → 문항 자리 찾기 → 문항마다 크게 잘라 두 모델이 따로 읽기 → 다르면 한 번 더 ----
// 큰 모델의 하루 20번이 찼을 때 화면이 이 길로 다시 보내요 (web/api.js 의 lite)
const L35 = 'gemini-3.5-flash-lite', L31 = 'gemini-3.1-flash-lite';
const WHICH = (n, map) => `과학 문제집을 찍은 사진 ${n}장이에요. 사진마다 크게 찍힌 쪽이 몇 쪽인지 찾아요. 펼친 두 쪽이 다 크게 보이면 둘 다, 옆에 일부만 걸친 쪽은 빼요. 나란한 두 단은 같은 쪽이니 하나로 묶어요.
- foot: 그 쪽 맨 아래 구석, 쪽 번호 바로 옆에 작게 인쇄된 단원 이름 그대로(예: "01. 물질의 특성"). 안 보이면 null
- seen: 그 쪽 맨 아래 구석에 인쇄된 쪽 번호. 둘레에 동그라미나 낙서가 있어도 읽어요. 안 보이면 null
- nums: 그 쪽에 보이는 굵은 문항 번호를 사진에서 읽은 그대로. "유형 1", "유제 2"처럼 앞에 말이 붙은 번호와 ①②③은 빼요. 왼쪽이 잘려 번호가 안 보이는 문항도 순서로 알아내요
- title: 그 쪽에 인쇄된 단원 이름과 코너 제목(보이는 만큼)
- page: seen이 있으면 그 번호, 없으면 ${map.length ? `[정답표 쪽 목록]에서 title과 nums가 맞는 쪽
[정답표 쪽 목록]
${map.map(x => `${x.p}쪽 ${x.s || ''} (${x.n.join(',')}번)`).join('\n')}` : 'null'}
JSON만: {"photos":[{"photo":1,"pages":[{"foot":"...","seen":null,"nums":[5,6],"title":"...","page":278}]}]}`;
const BOX = (page, nums) => `책 한 쪽 사진이에요. ${page ? page + '쪽의' : '이 쪽의'} 문항 ${nums.join(', ')}번의 자리를 하나씩 찾아요. 다른 쪽 문항은 빼요.
- 한 문항은 문제 글 → 그림·표·<보기> 상자 → 보기 ①~⑤(서술형은 답 쓰는 줄)까지 전부예요. 그림이나 상자 아래에 나오는 "이에 대한 설명으로 옳은 것은?" 같은 굵은 줄은 새 문항이 아니라 같은 문항의 뒷부분이에요.
- 왼쪽이 잘려 번호가 안 보이는 단은 번호 대신 이 규칙으로 나눠요: 보기 ⑤까지 끝난 다음에 나오는 첫 굵은 줄이 다음 문항의 시작이에요. 단 하나에 보기 묶음이 몇 개인지 세어 문항 수와 맞는지 확인해요.
- "[15~16] 그림은 …"처럼 두 문항이 같이 쓰는 글과 그림은 앞 문항에 넣고, 뒤 문항은 자기 문제 글부터예요.
- start: 그 문항 첫 줄에서 읽은 글자, end: 그 문항 마지막 줄(⑤가 있는 줄)에서 읽은 글자
- box: start 줄 위부터 end 줄 아래까지, 두 단이면 한 단 폭만. [ymin,xmin,ymax,xmax] 0~1000
JSON만: {"items":[{"num":1,"start":"…","end":"…","box":[0,0,0,0]}]}`;
const PENCIL = how => `문제를 푸는 일이 아니라 종이에 남은 연필 자국을 찾는 일이에요. 학생이 틀린 답을 많이 골랐으니 정답을 생각하지 말아요.
${how} 문항마다 순서대로 적어요.
1) hand: 문제 글 위, 그림 옆, 빈 곳에 연필로 크게 쓴 숫자나 글자(동그라미 안 숫자 포함). 인쇄된 ①~⑤는 아니에요. 모양을 보고 그대로. 없으면 null
2) marks: 인쇄된 보기 번호 ①②③④⑤를 하나씩 확대해 보듯 살펴서, 체크(✓)·동그라미·짧은 선이 겹치거나 닿은 번호 전부와 모양. 체크는 꺾인 아래 끝이 닿은 번호예요(긴 꼬리는 오른쪽 위로 뻗어 다른 보기에 걸칠 수 있어요). 번호나 보기 글에 그은 X는 지운 보기라 "X", 번호를 가로지른 곧은 빗금(/)은 "빗금". 없으면 []
   빗금은 여러 보기에 있으면 모두 지운 보기예요. 이때 답은 빗금이 없는 보기, 또는 체크·동그라미처럼 다른 모양 표시가 있는 보기예요(흐려도 그것이 답). 빗금이 딱 한 보기에만 있고 다른 표시가 없으면 그 보기가 답이에요
3) mine: 학생 답. hand가 숫자로 또렷하면 hand, 아니면 marks에서 체크나 동그라미가 닿은 번호(여러 보기에 그은 빗금은 빼요). 두 개 고르는 문제면 "1,3". ①~⑤가 없는 문제는 학생이 쓴 글이나 고른 ㄱ,ㄴ,ㄷ 그대로. (1)(2)처럼 나뉜 서술형은 쓴 글을 다 적어요. 자국이 전혀 없으면 null(풀어서 채우면 안 돼요)
4) other: 답을 고른 표시나 답으로 쓴 글 말고 더 있는 손글씨를 하나하나 어디에 무엇이 있는지 적어요(예: "ㄱ 옆 O", "②에 X", "빈 곳에 2H2+O2", "보기 글 밑줄"). 인쇄된 글자·그림·밑줄은 손글씨가 아니에요. 답 표시 하나뿐이면 빈 목록 []. 확실히 보이는 것만 적어요
JSON만: {"items":[{"num":1,"hand":"4","marks":[{"n":4,"shape":"체크"},{"n":2,"shape":"X"}],"mine":"4","other":["②에 X"]}]}`;
const CROPS = '문항 하나씩 크게 자른 사진을 번호를 붙여 보내요. 가장자리에 옆 문항이 조금 보이면 무시해요. num에는 사진 앞에 붙인 번호("2-13")를 그대로 적어요.';
// 모델이 엉뚱한 글을 보내면 다음 모델로 한 번 더. 1분에 15번 한도라 학생이 몰리면 기다렸다 다시 (서버 한도 300초 안에서)
const lite = async (parts, models, tries = models.length > 1 ? 3 : 8, think) => { for (const [i, m] of models.entries()) try { return await gemini(parts, 0, [m], tries, think); } catch (e) { if (i === models.length - 1 || !String(e.code).startsWith('ai_')) throw e; } };
const itemsOf = j => (Array.isArray(j) ? j[0]?.items || j : j?.items) || [];
const plain = v => { const t = circ(v, 300); if (t == null || !t || t === 'null') return null; const n = t.replace(/[\s번]/g, ''); if (!/^[1-9](,[1-9])*$/.test(n)) return t; const s = [...new Set(n.split(','))].sort(); return s.length > 3 ? null : s.join(','); };   // 보기를 거의 다 골랐다고 읽으면 빗금을 잘못 본 것
// 풀이 흔적: 손글씨 목록(other)을 적은 첫 모델 말을 따라요. 실제 숙제로 재 보니 3.1-flash-lite 가 체크만 한 학생(0/13)과 푼 학생(10/13, 12/13)을 가장 잘 갈랐어요. 아무도 말이 없으면 모름
const worked = reads => { const w = reads.find(x => Array.isArray(x?.other)); return w ? w.other.length > 0 : null; };
// 읽은 모델마다 정한 답에 1표, 손글씨·체크에 0.5표씩. 첫 번째(가장 잘 읽는 모델)는 1.5배. 표가 같으면 더 많은 모델이 본 답
const vote = reads => { const n = new Map(), add = (v, w, i) => { if (v == null) return; const k = v.replace(/\s/g, ''), o = n.get(k) || { v, w: 0, by: new Set() }; o.w += w; o.by.add(i); n.set(k, o); }, digit = v => /^[1-9](,[1-9])*$/.test(v ?? '') ? v : null;
  // 두 보기 이상 지웠으면(X·빗금) 지우기만 한 번호는 답으로 치지 않아요
  const cut = x => { const m = [].concat(x.marks || []).filter(y => y?.n != null), off = y => /x|빗금|지운/i.test(y.shape || ''), gone = new Set(m.filter(off).map(y => +y.n)); m.filter(y => !off(y)).forEach(y => gone.delete(+y.n)); return gone.size > 1 ? gone : new Set(); };
  reads.forEach((x, i) => { if (!x) return; const w = i ? 1 : 1.5, gone = cut(x), mine = plain(x.mine); if (!(digit(mine) && !digit(plain(x.hand)) && mine.split(',').some(n => gone.has(+n)))) add(mine, w, i); add(digit(plain(x.hand)), w / 2, i); add(digit(plain([].concat(x.marks || []).filter(y => y?.n != null && !/x|빗금|지운/i.test(y.shape || '')).map(y => y.n).join(','))), w / 2, i); });
  return [...n.values()].reduce((a, b) => (b.w - a.w || b.by.size - a.by.size) > 0 ? b : a, { v: null, w: 0, by: new Set() }).v; };

const boxesOf = j => itemsOf(j).map(x => ({ num: String(x.num).slice(0, 20), box: [].concat(x.box || x.box_2d || []).flat().slice(0, 4).map(Number) })).filter(x => x.box.length === 4 && x.box.every(Number.isFinite) && x.box[2] > x.box[0] && x.box[3] > x.box[1]);
// 같은 단에서 서로 절반 가까이 겹친 쌍의 수 (한 문항 자리에 옆 문항이 들어간 것)
const clash = l => { let n = 0; l.forEach(({ box: a }, i) => l.slice(i + 1).forEach(({ box: b }) => { const over = (s, e) => Math.min(a[e], b[e]) - Math.max(a[s], b[s]); if (over(1, 3) > .5 * Math.min(a[3] - a[1], b[3] - b[1]) && over(0, 2) > .4 * Math.min(a[2] - a[0], b[2] - b[0])) n++; })); return n; };

// 한 쪽을 단마다 나눠 적고 한쪽에만 쪽 번호를 붙이기도 해요. 사진에서 읽은 쪽 번호가 하나뿐이면 한 쪽으로 합쳐요
const onePage = ps => { const seen = [...new Set(ps.map(p => +p?.seen || 0).filter(Boolean))], say = k => [...new Set(ps.map(p => p?.[k]).filter(Boolean))].join(' ');
  return seen.length !== 1 || ps.length < 2 ? ps : [{ foot: say('foot'), title: say('title'), seen: seen[0], page: seen[0], nums: [...new Set(ps.flatMap(p => [].concat(p?.nums || []).map(String)))] }]; };

async function findLite(images, map, think){
  const on = p => map.find(x => { const [a, b] = String(x.p).split('~').map(Number); return p >= a && p <= (b || a); });
  const shots = w => { w = Array.isArray(w) ? w.flatMap(x => x?.photos || [x]) : w?.photos || []; return images.map((_, i) => (w.find(x => parseInt(String(x?.photo).replace(/\D/g, ''), 10) === i + 1) || w[i])?.pages || []); };   // 답 모양이 조금씩 달라요
  const which = m => lite([{ text: WHICH(images.length, map) }, ...images.flatMap((d, i) => [{ text: `사진 ${i + 1}` }, img(d)])], m, undefined, think).then(w => { const s = shots(w); if (!s.some(p => p.length)) console.error('which_empty', JSON.stringify(w).slice(0, 400)); return s; });
  let seen = await which([L31, L35]); if (!seen.every(p => p.length)){ const more = await which([L35, L31]); seen = seen.map((p, i) => p.length ? p : more[i]); }
  const photos = images.map((_, i) => { const m = new Map();
    for (const p of onePage(seen[i])){ const nums = [].concat(p?.nums || []).map(n => String(n).slice(0, 20)); if (!nums.length) continue;
      const page = map.length ? fitPage(+p.seen || +p.page || null, nums, map) : +p.seen || null, o = m.get(page) || { page, section: [p.foot, p.title].filter(Boolean).join(' ') || null, nums: [] }; o.nums.push(...nums.filter(n => !o.nums.includes(n))); m.set(page, o); }
    return [...m.values()].map(o => { const x = o.page != null && map.filter(y => on(o.page) && String(y.p) === String(on(o.page).p)).flatMap(y => y.n); return { ...o, range: String(on(o.page)?.p ?? '').includes('~') ? on(o.page).p : null, nums: x?.length && !String(on(o.page).p).includes('~') ? [...new Set(x)] : o.nums }; }); });
  return Promise.all(photos.map(async (ps, i) => { const out = await Promise.all(ps.map(async p => { const ask = m => lite([{ text: BOX(p.page, p.nums) }, photo(images[i])], m, undefined, think).then(j => boxesOf(j).filter(x => p.nums.some(n => key(n) === key(x.num))));
      // 빠진 문항이나 겹친 자리가 있을 때만 다른 모델에 한 번 더 묻고, 흠이 적은 쪽을 써요
      const bad = l => p.nums.filter(n => !l.some(x => key(x.num) === key(n))).length + clash(l);
      let j = await ask([L31, L35]);
      if (bad(j)){ let k = await ask([L35, L31]).catch(() => []); if (bad(k) < bad(j)) [j, k] = [k, j]; j = j.concat(k.filter(x => !j.some(y => key(y.num) === key(x.num)))); }
      return { ...p, items: j }; }));
    // 옆에 조금 걸친 쪽은 폭이 좁아요 (한 쪽 안에서 왼쪽이 잘린 단은 남겨요)
    const wide = p => { const w = p.items.map(x => x.box[3] - x.box[1]).sort((a, b) => a - b); return w[w.length >> 1] || 0; }, top = Math.max(0, ...out.map(wide));
    return out.filter(p => p.items.length && wide(p) >= top * .6); }));
}
// 모델이 "1-18"을 "18"로 줄여 적기도 해서, 번호가 하나뿐이면 그 번호로, 아니면 보낸 순서로 짝지어요
const byId = (got, ids) => { const n = x => String(x?.num).replace(/\s|번|문항/g, ''), tail = v => key(v.split('-').pop());
  return new Map(ids.map((d, i) => [d, got.find(x => n(x) === d) || ids.filter(o => tail(o) === tail(d)).length === 1 && got.find(x => key(n(x)) === tail(d)) || got.length === ids.length && got[i]]).filter(([, x]) => x)); };
// 무료로 하루 20번씩 쓰는 더 좋은 모델 하나(한 번에 모든 쪽)와 가벼운 모델(쪽마다)이 따로 읽어요. 답은 좋은 모델 것만 써요(실제 숙제에서 34/38, 3.1-flash-lite 는 22/38이고 빈칸에 정답을 지어내요). 좋은 모델이 다 찼으면 가벼운 모델 둘의 표로
const STRONG = ['gemini-3-flash-preview', 'gemini-3.6-flash', 'gemini-3.8-flash'];
async function readLite(pages, think){
  const id = (i, n) => `${i + 1}-${key(n)}`, crops = list => [{ text: PENCIL(CROPS) }, ...list.flatMap(([p, i]) => p.items.flatMap(x => [{ text: `문항 ${id(i, x.num)}번` }, photo(x.img)]))];
  const read = (list, run) => run(crops(list)).then(j => byId(itemsOf(j), list.flatMap(([p, i]) => p.items.map(x => id(i, x.num))))).catch(e => { if (!String(e.code).startsWith('ai_')) throw e; return null; });
  const all = pages.map((p, i) => [p, i]), light = m => Promise.all(all.map(x => read([x], parts => lite(parts, m, undefined, think))));
  // 빠른 방식(think='minimal'): 좋은 모델을 기다리지 않고 3.1-flash-lite 하나로 (12/15 시험 쪽마다 7~9초, 18/19)
  const late = new Promise(r => setTimeout(r, 130000, null)), [best, a] = await Promise.all([think === 'minimal' ? null : Promise.race([read(all, parts => lite(parts, STRONG, 1)), late]), light([L31])]);
  const b = best?.size || think === 'minimal' && a.some(x => x?.size) ? [] : await light([L35, L31]);
  if (!best?.size && ![...a, ...b].some(x => x?.size)) throw Object.assign(new Error('ai_quota'), { code: 'ai_quota' });
  return all.map(([p, i]) => { const get = (m, x) => m?.get(id(i, x.num));
    return { page: p.page, section: p.section, items: p.items.map(x => { const top = get(best, x), r = [b[i], a[i]].map(m => get(m, x));
      return { num: x.num, mine: vote(top ? [top] : r.filter(Boolean)), work: worked([r[1], r[0], top]) }; }) }; });
}

// 문제집을 안 고르고 찍은 사진: 쪽 번호·제목·번호를 읽어 어느 문제집인지 찾아요 (16_auto_book_nowork.sql). 점수가 높고 2등과 차이가 나야 정해요
const sureBook = list => { const [a, b] = list; return a && a.v >= 1.8 && (!b || a.v - b.v >= .3) ? a : null; };
async function guessBook(token, images, models = [L31, L35]){
  const ask = [{ text: WHICH(images.length, []) }, ...images.flatMap((d, i) => [{ text: `사진 ${i + 1}` }, img(d)])];
  const w = models[0] === L31 && await claude(ask) || await lite(ask, models);
  const shots = Array.isArray(w) ? w.flatMap(x => x?.photos || [x]) : w?.photos || [];
  const ps = shots.flatMap(s => onePage(s?.pages || [])), foot = [...new Set(ps.map(p => p?.foot).filter(Boolean))].join(' ');   // 같은 숙제 사진이니 쪽 아래 단원 이름은 서로 나눠 써요
  const seen = ps.map(p => ({ page: +p?.seen || null, section: `${foot} ${p?.title || ''}`.trim().slice(0, 300), nums: [].concat(p?.nums || []).map(n => String(n).slice(0, 20)) })).filter(p => p.nums.length);
  if (!seen.length) throw Object.assign(new Error('empty'), { code: 'nothing_read' });
  const list = await rpc('student_find_book', { p_token: token, p_pages: seen });
  let book = sureBook(list);
  // 아깝게 못 정했으면 다른 모델로 한 번 더 읽어서, 1등이 같고 이번에는 차이가 나면 정해요
  if (!book && list.length && models[0] === L31){ const again = await guessBook(token, images, [L35, L31]).catch(() => null); if (again?.book?.id === list[0].id) book = again.book; }
  return { book, list, seen };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'no_ai_key' });
  let send = (code, obj) => res.status(code).json(obj);
  try {
    const { token, book, hw, images, fix, find, guess, pages: given, fast } = req.body || {}, think = fast ? 'minimal' : undefined;
    const G = fix ? 'student_photo_fix' : 'student_photo_grade', J = fix ? 'student_photo_fix_judge' : 'student_photo_judge';   // fix: 틀린 문제를 고쳐 다시 찍은 사진 (한 번만)
    const okPages = Array.isArray(given) && given.length && given.length <= 4 && given.every(p => Array.isArray(p?.items) && p.items.length && p.items.length <= 40 && p.items.every(x => x?.num != null && typeof x.img === 'string'));
    if (!token || !book && !guess || !okPages && (!Array.isArray(images) || !images.length || images.length > (find ? 4 : 8))) return res.status(400).json({ error: 'bad_request' });
    const books = await rpc('student_books', { p_token: token }); // 로그인 확인도 같이 돼요
    if (await overLimit(token, 300)) return res.status(429).json({ error: 'ai_limit' });
    if (guess){ send = keepAlive(res); return send(200, await guessBook(token, images)); }
    if (!books.some(b => b.id === +book)) return res.status(400).json({ error: 'no_book' });
    send = keepAlive(res);
    const pics = okPages ? given.flatMap(p => p.items.flatMap(x => [{ text: `${p.page ? p.page + '쪽 ' : ''}${x.num}번` }, photo(x.img)])) : images.flatMap((d, i) => [{ text: `사진 ${(i >> 1) + 1} ${i % 2 ? '뒤' : '앞'} 조각` }, photo(d)]);   // 화면에서 사진마다 두 조각으로 보내요
    // 쪽마다 어떤 번호가 있는지 (정답은 빼고). 숙제에 쪽 범위가 적혀 있으면 그 쪽만. 13_photo_pages.sql 실행 전이면 빈 목록
    const map = await rpc('student_page_map', { p_token: token, p_book: +book, p_hw: hw ? +hw : null }).catch(e => { console.error('page_map', e.message); return []; });
    if (find) return send(200, { photos: await findLite(images, map, think) });
    const look = async () => { const ask = [{ text: READ(images.length, map) }, ...pics], r = await claude(ask) || await gemini(ask, 0, VISION.slice(0, 1), 1), pages = (Array.isArray(r) ? r.flatMap(x => x?.pages || (x?.items ? [x] : [])) : r.pages) || []; if (!pages.some(p => p?.items?.length)) throw Object.assign(new Error('empty'), { code: 'ai_empty' }); return collect(pages); };
    // 읽은 것 → 쪽을 바로잡고 { '쪽|번호': 문항 } 으로
    const collect = async pages => {
      pages = pages.filter(Boolean); const numsOf = p => (p.items || []).filter(it => it && it.num != null).map(it => String(it.num).slice(0, 20));
      if (hw && map.length && map.length <= 40) for (const p of pages) p.page = fitPage(+p.page || null, numsOf(p), map);
      // 쪽 번호가 안 찍힌 쪽은 단원 제목으로 정답표에서 찾아요 (12_find_page.sql, 못 찾으면 예전처럼)
      const found = new Map();
      for (const p of pages) if (p.page == null && p.section) found.set(p, await rpc('student_find_pages', { p_token: token, p_book: +book, p_section: String(p.section), p_nums: numsOf(p) }).catch(e => { console.error('find_pages', e.message); return {}; }));
      const all = new Map();   // 나눈 사진에서 두 번 읽힌 문항은 답이 있는 쪽 하나만
      for (const p of pages) for (const it of p.items || []) if (it && it.num != null){ const x = { page: p.page ?? found.get(p)?.[String(it.num).slice(0, 20)] ?? null, section: p.section ?? null, num: String(it.num).slice(0, 20), mine: circ(it.mine, 300), work: typeof it.work === 'boolean' ? it.work : null }, k = [x.page ?? x.section, key(x.num)].join('|'); if (all.get(k)?.mine == null) all.set(k, x); }
      return all;
    };
    // Claude 가 먼저 읽고(실제 숙제 38/38), 못 쓰면 무료 모델 가운데 가장 잘 읽는 모델로 읽어요(빈 답이면 한 번 더). 붐비거나 한도가 차면 기다리지 않고 화면이 사진을 잘라서(okPages) 다시 보내요. 같은 긴 글로 다른 모델에 물으면 정답을 지어내니(56~72%) 넘기지 마세요
    const all = okPages ? await collect(await readLite(given.map(p => ({ ...p, page: +p.page || null, items: p.items.map(x => ({ num: String(x.num).slice(0, 20), img: x.img })) })), think)) : await look().catch(e => { if (e.code === 'ai_empty') return look(); throw e; });
    const items = [...all.values()];
    if (!items.length) return send(422, { error: 'nothing_read' });
    const args = { p_token: token, p_book: +book, p_hw: hw ? +hw : null };
    const first = await rpc(G, { ...args, p_items: items });
    const saveWork = () => fix ? null : rpc('student_photo_work', { p_token: token, p_book: +book, p_items: items.filter(x => x.work != null).map(({ page, num, work }) => ({ page, num, work })) }).catch(e => console.error('work', e.message));   // 16_auto_book_nowork.sql
    await saveWork();
    let results = first.results || [], judge = first.judge || [], unsolved = 0;
    const need = (first.need || []).filter(x => x.mine != null);
    if (need.length){
      const keyOf = x => `${x.page ?? '?'}-${x.num}`;
      let ans = {};
      try { ans = (await gemini([{ text: SOLVE(need.map(x => `${x.page ? x.page + '쪽 ' : ''}${x.num}번`)) }, ...pics], 0, VISION.slice(1))).answers || {}; }
      catch (e) { if (!String(e.code).startsWith('ai_')) throw e; }
      const norm = k => String(k).replace(/\s|쪽|번/g, '').replace(/(^|-)0+(\d)/g, '$1$2');
      const byKey = {}; for (const [k, v] of Object.entries(ans)) byKey[norm(k)] = circ(v);
      const solved = need.map(x => ({ ...x, ai: byKey[norm(keyOf(x))] ?? null })).filter(x => x.ai);
      unsolved = need.length - solved.length;
      if (solved.length){ const second = await rpc(G, { ...args, p_items: solved }); results = results.concat(second.results || []); judge = judge.concat(second.judge || []); await saveWork(); }
    }
    if (judge.length){ // 글자가 다른 단답·서술형: AI가 뜻으로 비교 (실패하면 '?'로 남겨요)
      let v = {}; try { v = (await gemini([{ text: JUDGE(judge) }], 0, ['gemini-3.1-flash-lite', INGEST_MODEL])).v || {}; } catch (e) { if (!String(e.code).startsWith('ai_')) throw e; }
      const done = await rpc(J, { p_token: token, p_items: judge.map(x => ({ id: x.id, v: ['o', 'x'].includes(String(v[x.id] ?? '').toLowerCase()) ? String(v[x.id]).toLowerCase() : null })) });
      results = results.concat(done || []);
    }
    return send(200, { results, unsolved });
  } catch (e) {
    const m = String(e.code || e.message || e);
    if (m.includes('session_expired')) return send(401, { error: 'session_expired' });
    if (m === 'nothing_read') return send(422, { error: m });
    if (m.startsWith('ai_')) return send(m === 'ai_quota' ? 429 : 502, { error: m });
    console.error(e); return send(500, { error: 'server' });
  }
};
module.exports.fitPage = fitPage; module.exports.vote = vote; module.exports.byId = byId; module.exports.plain = plain; module.exports.clash = clash; module.exports.worked = worked; module.exports.sureBook = sureBook; module.exports.onePage = onePage;
