// 선생님 화면 '틀린 문제' 탭: 사진 채점 기록으로 학생·반·단원별 틀린 문제 통계, 수업 때 풀어 줄 문제 목록(고쳐 풀고도 또 틀린 문제).
// 수업에서 푼 문제는 lesson_solved 에 남겨 목록에서 빼요 (15_wrong_notice.sql). 그 뒤 또 틀린 학생이 생기면 다시 올라와요.
import { sb, esc, kdate, toast } from './api.js';

let S = null;            // { D, C, render }
let days = 60, withUnfixed = false;
const solved = {};       // 반 id → [{ book_id, page, num, solved_at }] (null = 15 SQL 실행 전)
const loading = {};

const key = g => `${g.book_id}|${g.page ?? ''}|${g.num}`;
const when = g => new Date(g.fix_at || g.at).getTime();
const bookT = id => S.D.books?.find(b => b.id === id)?.title || '문제집';
const unitOf = g => g.section || S.D.hw?.find(h => h.id === g.homework_id)?.unit || '';
const nameOf = id => S.D.all.find(s => s.id === id)?.name || '';
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const numSort = (a, b) => (parseInt(a) || 0) - (parseInt(b) || 0) || String(a).localeCompare(String(b));

async function loadSolved(cid){
  if (loading[cid]) return; loading[cid] = true;
  const r = await sb.from('lesson_solved').select('book_id,page,num,solved_at').eq('class_id', cid);
  solved[cid] = r.error ? null : r.data; loading[cid] = false; S.render();
}

function grades(){
  const since = days ? Date.now() - days * 864e5 : 0, ids = new Set(S.D.students.map(s => s.id));
  return (S.D.pgr || []).filter(g => g.ok !== null && ids.has(g.student_id) && new Date(g.at).getTime() >= since);
}

// 수업 때 풀 문제: 고쳐 풀고도 또 틀린 문제 (원하면 아직 안 고친 문제도)
function lessonItems(G){
  const done = solved[S.C.id] || [], m = {};
  G.filter(g => g.ok === false && (g.fix_ok === false || (withUnfixed && !g.fix_at))).forEach(g => {
    const s = done.find(x => x.book_id === g.book_id && (x.page ?? null) === (g.page ?? null) && x.num === g.num);
    if (s && when(g) <= new Date(s.solved_at).getTime()) return;
    const x = m[key(g)] ||= { g, unit: unitOf(g), twice: [], left: [] };
    (g.fix_ok === false ? x.twice : x.left).push(g.student_id);
  });
  return Object.values(m).sort((a, b) => a.g.book_id - b.g.book_id || (a.g.page ?? 1e9) - (b.g.page ?? 1e9) || numSort(a.g.num, b.g.num));
}
const who = x => [...x.twice.map(nameOf), ...x.left.map(id => nameOf(id) + '(안 고침)')].join(', ');
const where = g => `${g.page != null ? g.page + '쪽 ' : ''}${g.num}번`;

function lessonBlock(L){
  const books = [...new Set(L.map(x => x.g.book_id))];
  return `<h2 style="margin-top:8px">수업 때 풀 문제 <span class="meta" style="font-weight:400">${L.length}문제</span></h2>
    <p class="meta">학생이 고쳐 풀고도 또 틀린 문제예요. 수업에서 풀어 주고 '풀었어요'를 누르면 목록에서 빠져요.</p>
    <div class="row" style="align-items:center"><label class="meta" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-w="unfixed"${withUnfixed ? ' checked' : ''} style="width:auto">아직 안 고친 문제도 넣기</label>
      ${L.length ? '<button type="button" class="ghost" data-w="print">인쇄</button><button type="button" class="ghost" data-w="copy">목록 복사</button>' : ''}</div>
    ${L.length ? books.map(b => `<h3 style="margin:18px 0 6px">${esc(bookT(b))}</h3><div class="scroll"><table><thead><tr><th>문제</th><th class="wu">단원</th><th>또 틀린 학생</th><th></th></tr></thead><tbody>
      ${L.filter(x => x.g.book_id === b).map(x => `<tr><td style="white-space:nowrap"><b>${esc(where(x.g))}</b></td><td class="meta wu">${esc(x.unit)}</td>
        <td>${x.twice.length ? `<span class="tag no">${x.twice.length}명</span> ` : ''}${esc(who(x))}</td>
        <td><button type="button" class="ghost" data-w="solved" data-k="${esc(key(x.g))}" style="min-height:36px;padding:0 10px;white-space:nowrap">풀었어요</button></td></tr>`).join('')}
      </tbody></table></div>`).join('') : '<div class="empty">지금은 수업 때 풀 문제가 없어요.</div>'}`;
}

function studentTable(G){
  const rows = S.D.students.map(s => {
    const g = G.filter(x => x.student_id === s.id), w = g.filter(x => !x.ok), u = {};
    g.forEach(x => { const k = unitOf(x); if (!k) return; const c = u[k] ||= { n: 0, w: 0 }; c.n++; if (!x.ok) c.w++; });
    const weak = Object.entries(u).filter(([, c]) => c.n >= 3 && c.w).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)[0];
    return { s, n: g.length, w: w.length, fixed: w.filter(x => x.fix_ok === true).length, twice: w.filter(x => x.fix_ok === false).length, left: w.filter(x => !x.fix_at).length, weak };
  }).sort((a, b) => b.twice - a.twice || pct(b.w, b.n) - pct(a.w, a.n));
  return `<h2 style="margin-top:32px">학생별</h2><p class="meta">'또 틀림'이 많은 학생부터예요. 약한 단원은 3문제 넘게 푼 단원 가운데 가장 많이 틀린 단원이에요.</p>
    <div class="scroll"><table><thead><tr><th>학생</th><th class="c">채점</th><th class="c">처음 틀림</th><th class="c">고쳐서 맞힘</th><th class="c">또 틀림</th><th class="c">안 고침</th><th>약한 단원</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${esc(r.s.name)}</td><td class="c">${r.n || '<span class="meta">-</span>'}</td>
      <td class="c">${r.n ? `${r.w} <span class="meta">(${pct(r.w, r.n)}%)</span>` : '<span class="meta">-</span>'}</td><td class="c">${r.fixed || '<span class="meta">0</span>'}</td>
      <td class="c">${r.twice ? `<b style="color:var(--acc)">${r.twice}</b>` : '<span class="meta">0</span>'}</td><td class="c">${r.left || '<span class="meta">0</span>'}</td>
      <td>${r.weak ? `${esc(r.weak[0])} <span class="meta">${r.weak[1].n - r.weak[1].w}/${r.weak[1].n}</span>` : '<span class="meta">-</span>'}</td></tr>`).join('')}
    </tbody></table></div>`;
}

function unitTable(G){
  const u = {};
  G.forEach(g => { const k = unitOf(g) || '단원 모름'; const c = u[k] ||= { n: 0, w: 0, twice: 0, who: new Set() }; c.n++; if (!g.ok){ c.w++; c.who.add(g.student_id); } if (g.ok === false && g.fix_ok === false) c.twice++; });
  const list = Object.entries(u).filter(([, c]) => c.n >= 3).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n);
  if (!list.length) return '';
  return `<h2 style="margin-top:32px">단원별</h2><p class="meta">많이 틀리는 단원부터예요. 3문제 넘게 채점한 단원만 보여요.</p>
    <div class="scroll"><table><thead><tr><th>단원</th><th class="c">채점</th><th>처음 틀린 비율</th><th class="c">또 틀림</th><th class="c">틀린 학생</th></tr></thead><tbody>
    ${list.map(([k, c]) => `<tr><td>${esc(k)}</td><td class="c">${c.n}</td><td><div style="display:flex;gap:8px;align-items:center"><span style="flex:1;min-width:60px;height:10px;background:var(--line);border-radius:99px;overflow:hidden"><i style="display:block;height:100%;width:${pct(c.w, c.n)}%;background:var(--acc)"></i></span><b style="min-width:3em;text-align:right">${pct(c.w, c.n)}%</b></div></td>
      <td class="c">${c.twice || '<span class="meta">0</span>'}</td><td class="c">${c.who.size}명</td></tr>`).join('')}
    </tbody></table></div>`;
}

// 여러 학생이 틀린 문제 (비슷한 문제를 만들 때 고를 목록)
function hardTable(G){
  const m = {};
  G.forEach(g => { const x = m[key(g)] ||= { g, n: 0, w: new Set(), twice: new Set() }; x.n++; if (!g.ok) x.w.add(g.student_id); if (g.ok === false && g.fix_ok === false) x.twice.add(g.student_id); });
  const list = Object.values(m).filter(x => x.w.size >= 2).sort((a, b) => b.twice.size - a.twice.size || b.w.size - a.w.size).slice(0, 15);
  if (!list.length) return '';
  return `<h2 style="margin-top:32px">여러 학생이 틀린 문제</h2><p class="meta">2명 넘게 틀린 문제예요. 나중에 비슷한 문제를 만들 때 이 목록에서 고르면 돼요.</p>
    <div class="scroll"><table><thead><tr><th>문제집</th><th>문제</th><th>단원</th><th class="c">틀린 학생</th><th class="c">또 틀림</th></tr></thead><tbody>
    ${list.map(x => `<tr><td>${esc(bookT(x.g.book_id))}</td><td style="white-space:nowrap"><b>${esc(where(x.g))}</b></td><td class="meta">${esc(unitOf(x.g))}</td><td class="c">${x.w.size}/${new Set(G.filter(g => key(g) === key(x.g)).map(g => g.student_id)).size}명</td><td class="c">${x.twice.size || '<span class="meta">0</span>'}</td></tr>`).join('')}
    </tbody></table></div>`;
}

export function wrView(D, C, render){
  S = { D, C, render };
  if (D.books === null) return `<h2>틀린 문제</h2><div class="empty">사진 채점을 쓰기 시작하면 여기에 모여요.</div>`;
  if (!(C.id in solved)) loadSolved(C.id);
  const G = grades(), w = G.filter(g => !g.ok), L = solved[C.id] === null ? null : lessonItems(G);
  const tile = (n, t, hot) => `<div class="panel" style="padding:14px;gap:2px"><b style="font-family:var(--disp);font-size:34px;line-height:1${hot ? ';color:var(--acc)' : ''}">${n}</b><span class="meta">${t}</span></div>`;
  return `<div class="row" style="justify-content:space-between;align-items:end"><h2 style="margin:0">틀린 문제</h2>
      <label class="meta" style="display:flex;gap:8px;align-items:center">기간 <select data-w="days" style="width:auto">${[[30, '최근 30일'], [60, '최근 60일'], [120, '최근 4달'], [0, '전체']].map(([v, t]) => `<option value="${v}"${v === days ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <p class="meta">사진 채점 기록으로 만들어요. 번호만 손으로 적은 숙제는 숙제장 탭에 있어요.</p>
    ${G.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:10px;margin:12px 0 28px">
      ${tile(G.length, '채점한 문제')}${tile(`${w.length}<small style="font-size:16px"> ${pct(w.length, G.length)}%</small>`, '처음 틀림')}${tile(w.filter(g => g.fix_ok === true).length, '고쳐서 맞힘')}${tile(w.filter(g => g.fix_ok === false).length, '또 틀림', true)}${tile(w.filter(g => !g.fix_at).length, '아직 안 고침')}</div>` : ''}
    ${L === null ? '<div class="empty">수업 때 풀 문제 목록을 쓰려면 supabase/15_wrong_notice.sql 을 한 번 실행해 주세요.</div>' : L ? lessonBlock(L) : ''}
    ${G.length ? studentTable(G) + unitTable(G) + hardTable(G) : `<div class="empty" style="margin-top:16px">이 기간에 사진으로 채점한 문제가 없어요.</div>`}`;
}

function listText(L){
  return `${S.C.name} 수업 때 풀 문제 (${kdate(new Date())})\n` + [...new Set(L.map(x => x.g.book_id))].map(b => `\n[${bookT(b)}]\n` +
    L.filter(x => x.g.book_id === b).map(x => `- ${where(x.g)}${x.unit ? ` (${x.unit})` : ''}: ${who(x)}`).join('\n')).join('\n');
}
function print(L){
  const w = window.open('', '_blank'); if (!w){ toast('팝업이 막혔어요. 주소창 오른쪽에서 팝업을 허용해 주세요'); return; }
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(S.C.name)} 수업 때 풀 문제</title><style>body{font:15px/1.6 "Noto Sans KR",sans-serif;margin:32px}h1{font-size:22px}h2{font-size:17px;margin:20px 0 6px}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ccc;padding:6px 8px;vertical-align:top}td:first-child{white-space:nowrap;font-weight:700;width:7em}.u{color:#666;width:9em}</style>
    <h1>${esc(S.C.name)} 수업 때 풀 문제 · ${kdate(new Date())}</h1>${[...new Set(L.map(x => x.g.book_id))].map(b => `<h2>${esc(bookT(b))}</h2><table>${L.filter(x => x.g.book_id === b).map(x => `<tr><td>${esc(where(x.g))}</td><td class="u">${esc(x.unit)}</td><td>${esc(who(x))}</td></tr>`).join('')}</table>`).join('')}`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-w]'); if (!b || !S || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
  const a = b.dataset.w, L = lessonItems(grades());
  try {
    if (a === 'print') return print(L);
    if (a === 'copy'){ const t = listText(L); try { await navigator.clipboard.writeText(t); toast('목록을 복사했어요'); } catch { prompt('이 글을 복사해 주세요', t); } return; }
    if (a === 'solved'){
      const x = L.find(i => key(i.g) === b.dataset.k); if (!x) return; b.disabled = true;
      const g = x.g, cid = S.C.id;
      let d = sb.from('lesson_solved').delete().eq('class_id', cid).eq('book_id', g.book_id).eq('num', g.num); d = g.page == null ? d.is('page', null) : d.eq('page', g.page);
      { const { error } = await d; if (error) throw error; }
      const { data, error } = await sb.from('lesson_solved').insert({ class_id: cid, book_id: g.book_id, page: g.page ?? null, num: g.num }).select('book_id,page,num,solved_at').single(); if (error) throw error;
      solved[cid] = [...(solved[cid] || []).filter(s => !(s.book_id === g.book_id && (s.page ?? null) === (g.page ?? null) && s.num === g.num)), data];
      toast(`${where(g)} 풀었다고 표시했어요`); S.render();
    }
  } catch (err) { console.error(err); toast('저장하지 못했어요. 다시 눌러 주세요.'); b.disabled = false; }
});
document.addEventListener('change', e => {
  const t = e.target; if (!S || !t.dataset?.w) return;
  if (t.dataset.w === 'days'){ days = +t.value; S.render(); }
  if (t.dataset.w === 'unfixed'){ withUnfixed = t.checked; S.render(); }
});
