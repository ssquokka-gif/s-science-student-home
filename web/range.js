// 숙제 한 줄 → 쪽·번호 범위. "오투 3-1 14쪽 1~8번, 15쪽 9~13번" → [{a:14,b:14,nums:[[1,8]]},{a:15,b:15,nums:[[9,13]]}]
// 번호가 없으면 nums 는 null(그 쪽 전부). 학생 화면의 답 버튼과 선생님 화면의 미리 보기가 같이 써요.
const PG = '(?:쪽|페이지|p(?![a-z]))';
export function parseRange(what){
  const s = String(what || '').replace(/\bpp?\.?\s*(\d+(?:\s*[-~∼～]\s*\d+)?)/gi, '$1쪽')
    .replace(new RegExp(`\\d+-\\d+(?!\\d|\\s*(?:${PG}|번))`, 'gi'), ' ')   // 책 이름의 3-1 은 범위가 아니에요
    .replace(/\s*(?:부터|에서|[~∼～–-])\s*/g, '~');
  const list = u => `(?:\\d{1,4}(?:~\\d{1,4})?\\s*,\\s*)*\\d{1,4}\\s*${u}?(?:~\\d{1,4})?\\s*${u}`, re = new RegExp(`(${list(PG)})|(${list('번')})`, 'gi');
  const span = t => t.split(',').map(x => (x.match(/\d+/g) || []).map(Number)).filter(x => x.length).map(x => [x[0], x[1] ?? x[0]]).filter(x => x[1] >= x[0]);
  const out = []; let cur = [], upto = false;
  for (const m of s.matchAll(re)){
    const after = s.slice(m.index + m[0].length), before = s[m.index - 1];
    if (m[1]){ const r = span(m[1]); if (!r.length) continue;
      const last = cur[cur.length - 1]; upto = before === '~' && !!last;
      if (upto && r[0][0] > last.b + 1) out.push({ a: last.b + 1, b: r[0][0] - 1, nums: null });   // "14쪽 3번부터 17쪽 5번까지"의 가운데 쪽
      cur = r.map(([a, b]) => ({ a, b, nums: null })); out.push(...cur); continue; }
    if (!cur.length) continue;
    let r = span(m[2]); const no = /^\s*(?:은|는|만)?\s*(?:빼|제외)/.test(after);
    if (r.length === 1 && r[0][0] === r[0][1] && !no){ if (/^~/.test(after)) r = [[r[0][0], 999]]; else if (upto || /^\s*까지/.test(after)) r = [[1, r[0][1]]]; }
    for (const g of cur) if (no) (g.not ||= []).push(...r); else (g.nums ||= []).push(...r);
    upto = false;
  }
  const odd = /홀수/.test(s) ? 1 : /짝수/.test(s) ? 0 : null; if (odd !== null) out.forEach(g => g.odd = odd);
  return out;
}
// items: 정답표 문항 [{p, e, n, t}] (p~e 쪽, n 번호, t 답 모양) → 숙제 문항 [{page, num, t}] 과 정답표에 없는 번호
export function pickItems(groups, items){
  const out = new Map(), miss = [], inn = (r, n) => r.some(([a, b]) => n >= a && n <= b);
  for (const g of groups){
    const one = g.a === g.b; let l = items.filter(x => x.p <= g.b && x.e >= g.a);
    if (one) l = l.filter(x => !l.some(y => y !== x && y.n === x.n && y.p > x.p));   // 채점도 시작 쪽이 가까운 정답을 써요
    l = l.filter(x => { const n = /^\d+$/.test(x.n) ? +x.n : null; return (!g.nums || n !== null && inn(g.nums, n)) && !(g.not && n !== null && inn(g.not, n)) && (g.odd == null || n !== null && n % 2 === g.odd); });
    for (const x of l){ const page = one ? g.a : x.p, k = page + '|' + x.n; if (!out.has(k)) out.set(k, { page, num: x.n, t: x.t }); }
    if (g.nums) for (const [a, b] of g.nums) if (b < 999) for (let n = a; n <= b; n++) if (!(g.not && inn(g.not, n)) && (g.odd == null || n % 2 === g.odd) && !l.some(x => +x.n === n)) miss.push(`${g.a}쪽 ${n}번`);
  }
  return { items: [...out.values()], miss };
}
// 정답 글 → 번호별 정답. "1-② 2-①,④ 3-ㄱ,ㄷ" 또는 "3 1 ②④ 2". 한 문제의 정답이 여러 개면 '2,4'로 묶어요
export function keyOf(t){
  t = String(t || '').trim(); if (!t) return null;
  const many = /^[①-⑨\s,]+$/, val = v => { const n = v.replace(/[①-⑨]/g, c => '①②③④⑤⑥⑦⑧⑨'.indexOf(c) + 1).replace(/\s/g, ''); return many.test(v) && n.length > 1 ? [...n.replace(/,/g, '')].join(',') : n; };
  const pairs = [...t.matchAll(/(\d+)\s*번?\s*[-.):=]\s*((?:[①-⑨]|[1-9](?!\d))(?:\s*,?\s*[①-⑨]|\s*,\s*[1-9](?!\d|\s*번?\s*[-.):=]))+|[ㄱ-ㅎ](?:\s*,\s*[ㄱ-ㅎ])+|[^\s,/]+)/g)];
  if (pairs.length >= 2){ const k = []; pairs.forEach(m => { const n = +m[1]; if (n >= 1 && n <= 200) k[n-1] = val(m[2]); }); return Array.from(k, v => v ?? ''); }
  const seq = t.split(/[\s,/]+/).filter(Boolean).map(val); return seq.length >= 2 ? seq.slice(0, 200) : null;
}
