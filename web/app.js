import { DEMO, student, esc, kdate, ytId, toast, friendly } from './api.js';
import { tabHTML, icon, keepTab } from './ui.js';
import { wtReport } from './wtest.js';
import { LAB, KIND } from './lab/list.js';

const $ = id => document.getElementById(id);
const KEY = 'ss-student-token', ME = 'ss-student-me';
let tok = null, H = null, tab = 'rv', pw = '', cls = '';
// 반 링크(QR과 같은 주소): /?j=반열쇠. 주소에 남겨 둬서 홈 화면에 붙여도 그대로 열려요
const JK = new URLSearchParams(location.search).get('j');
let jkey = null, pinName = '', pinNew = false;
const getMe = () => { try { return JSON.parse(localStorage.getItem(ME) || 'null'); } catch { return null; } };

if (DEMO) $('demoBar').hidden = false;
// 첫 화면 안내 글이 화면 아래에 가려 안 보이면 그쪽으로 내려 줘요 (작은 휴대폰)
new MutationObserver(() => { const r = $('gerr').getBoundingClientRect(); if ($('gerr').textContent.trim() && !$('gate').hidden && (r.bottom > innerHeight || r.top < 0)) $('gerr').scrollIntoView({ block: 'center', behavior: 'smooth' }); }).observe($('gerr'), { childList: true, characterData: true, subtree: true });

// ---------- entrance ----------
// 처음 한 번: (반 링크 또는 반+비밀번호) → 내 이름 → 내 숫자 4개 정하기
// 그다음부터: 이 휴대폰에선 바로 내 화면. 로그인이 끝나도 내 이름 + 숫자만
async function showGate(){
  $('app').hidden = true; $('gate').hidden = false;
  $('nameStep').hidden = $('pinStep').hidden = true; $('notMe').hidden = true; $('gerr').textContent = '';
  const me = getMe();
  if (me?.key && (!JK || JK === me.key)){ cls = me.cls; jkey = me.key; pw = ''; $('pickStep').hidden = true; return askPin(me.name, true, true); }
  if (JK){
    $('pickStep').hidden = true; $('nameLg').textContent = '1. 내 이름';
    try { const r = await student.byLink(JK); cls = r.cls; jkey = JK; pw = ''; $('hello0').textContent = r.cls; showNames(r.list); }
    catch(err){ $('gerr').textContent = friendly(err); }
    return;
  }
  $('pickStep').hidden = false; $('nameLg').textContent = '3. 내 이름';
  try {
    const list = await student.classes();
    $('classes').innerHTML = list.map((c, i) => `<label><input type="radio" name="cls" value="${esc(c)}"${list.length===1?' checked':''}>${esc(c.replace(/반$/,''))}</label>`).join('') || '<p class="note" style="margin:0">아직 열린 반이 없어요. 선생님께 말해 주세요.</p>';
  } catch(e){ $('classes').innerHTML = ''; $('gerr').textContent = '반 목록을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.'; }
}
let roster = [];
function showNames(list){
  roster = list;
  $('names').innerHTML = list.map(n => `<label><input type="radio" name="who" value="${esc(n.name)}">${esc(n.name)}</label>`).join('');
  $('nameStep').hidden = false; $('pinStep').hidden = true;
}
function askPin(name, known, mine){
  pinName = name; pinNew = !known;
  $('pinWho').textContent = mine ? name : ''; $('pinWho').hidden = !mine; if (mine) $('hello0').textContent = cls; $('gpin').value = ''; $('gerr').textContent = '';
  $('pinLg').textContent = pinNew ? `${JK || mine ? '2' : '4'}. 내 숫자 4개 정하기` : '내 숫자 4개';
  $('pinHelp').textContent = pinNew ? '나만 아는 숫자로 정해요. 새 휴대폰에서 들어올 때 써요.' : '처음에 정한 숫자예요. 잊었으면 선생님께 말해 주세요.';
  $('notMe').hidden = !mine; $('pinStep').hidden = false;
  $('gpin').focus();
}
$('classes').addEventListener('change', () => { $('nameStep').hidden = $('pinStep').hidden = true; $('gerr').textContent = ''; });
$('gform').addEventListener('submit', async e => {
  e.preventDefault();
  if (!$('pinStep').hidden) return tryPin();
  cls = document.querySelector('input[name=cls]:checked')?.value; pw = $('gpw').value.trim(); jkey = null;
  if (!cls) { $('gerr').textContent = '반을 먼저 골라 주세요.'; return; }
  if (!pw) { $('gerr').textContent = '반 비밀번호를 넣어 주세요.'; $('gpw').focus(); return; }
  $('pwBtn').disabled = true;
  try {
    const list = await student.namesPin(cls, pw);
    if (!list.length) { $('gerr').textContent = '비밀번호가 맞지 않거나 이 반에 등록된 학생이 없어요.'; return; }
    $('gerr').textContent = ''; showNames(list);
    $('names').querySelector('input').focus();
  } catch(err){ $('gerr').textContent = friendly(err); }
  finally { $('pwBtn').disabled = false; }
});
$('names').addEventListener('change', e => { const n = roster.find(r => r.name === e.target.value); if (n) askPin(n.name, n.pin, false); });
$('gpin').addEventListener('input', () => { $('gpin').value = $('gpin').value.replace(/\D/g, '').slice(0, 4); if ($('gpin').value.length === 4) tryPin(); });
let pinBusy = false;
async function tryPin(){
  const pin = $('gpin').value; if (pin.length !== 4 || pinBusy) return;
  pinBusy = true; $('gpin').disabled = true;
  try {
    tok = await student.pinLogin(cls, pw, jkey, pinName, pin);
    try { localStorage.setItem(KEY, tok); if (jkey){ const m = JSON.stringify({ cls, name: pinName, key: jkey }); localStorage.setItem(ME, m); localStorage.setItem(KEY + jkey, JSON.stringify({ tok, me: m })); } } catch {}
    $('gpw').value = ''; $('gpin').value = ''; await enter();
  } catch(err){ $('gerr').textContent = friendly(err); $('gpin').value = ''; }
  finally { pinBusy = false; $('gpin').disabled = false; if (!$('gate').hidden) $('gpin').focus(); }
}
const forget = () => { try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + (getMe()?.key || '')); } catch {} };
$('notMe').addEventListener('click', () => { forget(); try { localStorage.removeItem(ME); } catch {} showGate(); });
$('out').addEventListener('click', () => { forget(); tok = null; showGate(); });

// ---------- app ----------
async function enter(){
  try { H = await student.home(tok); }
  catch(err){
    // 로그인이 정말 끝났을 때만 지워요. 학원 와이파이가 잠깐 끊긴 걸로 숫자를 다시 치게 하지 않아요
    if (/session_expired|uuid/i.test(err?.message)){ forget(); await showGate(); if (!$('gerr').textContent) $('gerr').textContent = friendly(err); return; }
    $('app').hidden = true; $('gate').hidden = false; $('pickStep').hidden = $('nameStep').hidden = $('pinStep').hidden = true; $('notMe').hidden = true;
    $('gerr').innerHTML = '인터넷이 잠깐 끊긴 것 같아요. <button type="button" class="ghost" id="retryIn">다시 열기</button> <button type="button" class="linkbtn" id="reIn">처음부터 들어가기</button>'; $('retryIn').onclick = () => { $('gerr').textContent = ''; enter(); }; $('reIn').onclick = () => { forget(); tok = null; showGate(); };
    return;
  }
  $('gate').hidden = true; $('app').hidden = false; render();
}
async function reload(){ try { H = await student.home(tok); render(); } catch(err){ toast(friendly(err)); } }

function tabs(){
  const notSeen = H.videos.filter(v => !v.seen).length, notDone = H.homework.filter(h => !h.done).length + hwTodo().length;
  return [
    ['ck', '출석하기', H.checked ? '완료' : '오늘', !H.checked, '출석', 'check'],
    ['rv', '수업 영상 복습', notSeen || '', notSeen > 0, '복습', 'play'],
    ['hw', '숙제', notDone || '', notDone > 0, '숙제', 'note'],
    ['qa', '질문게시판', H.questions.length || '', false, '질문', 'ask'],
    ['lb', '자료실', H.materials.length || '', false, '자료', 'folder'],
    ['lab', '실험·게임', '', false, '실험', 'flask'],
    ['gr', '내 성적', (H.tests?.length || H.scores.length) ? (H.tests?.length || H.scores.length) + '회' : '', false, '성적', 'chart']];
}
function render(){
  $('whoName').textContent = `${H.me.class} ${H.me.name}`;
  $('hello').textContent = H.me.class;
  const t = tabs(); $('menu').style.setProperty('--n', t.length);
  $('menu').innerHTML = tabHTML(t, tab); keepTab($('menu'));
  $('main').innerHTML = (tab === 'hw' ? '' : parentBlock() + missedBlock()) + V[tab]() + (tab === 'gr' && H.parentKey ? `<div class="panel" style="margin-top:32px;max-width:560px"><h3>부모님 리포트 링크</h3><p class="meta">부모님 휴대폰이 바뀌었거나 링크를 잃어버리셨으면 다시 보내 주세요.</p><div class="row">${parentBtn('ghost')}</div></div>` : '');
}
// 탭 바꿀 때: 노란 칸이 다음 탭으로 미끄러지고(페이지 트랜지션), 카드는 0.05초 간격으로 차례로 나타남(스태거드)
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function go(k){
  if (k === tab) return;
  const swap = () => { tab = k; render(); window.scrollTo({ top: 0 }); stagger(); };
  if (document.startViewTransition && !calm.matches) document.startViewTransition(swap); else swap();
}
let stagT;
function stagger(){
  if (calm.matches) return;
  const m = $('main'); clearTimeout(stagT);
  [...m.querySelectorAll('.item,.panel,.empty')].slice(0, 10).forEach((el, i) => el.style.setProperty('--i', i));
  m.classList.add('stag'); stagT = setTimeout(() => m.classList.remove('stag'), 1000);
}
$('menu').addEventListener('click', e => { const b = e.target.closest('.tab'); if (!b) return; go(b.dataset.k); });

// 이스터에그: 로고를 길게 누르면 쿼카가 폴짝 뛰고 한마디
const cheers = ['오늘도 숙제 화이팅!', '모르면 질문게시판에 물어봐요', '복습 영상 하나만 더 볼까요?', '쿼카T가 응원해요', '찾았다! 비밀 버튼'];
document.querySelectorAll('.logo').forEach(lg => {
  let t;
  const stop = () => clearTimeout(t);
  lg.addEventListener('pointerdown', () => { stop(); t = setTimeout(() => {
    navigator.vibrate?.(20);
    lg.classList.remove('hop'); void lg.offsetWidth; lg.classList.add('hop');
    toast(cheers[Math.floor(Math.random() * cheers.length)]);
  }, 600); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => lg.addEventListener(ev, stop));
  lg.addEventListener('contextmenu', e => e.preventDefault());
});

const yt = (url, title) => { const id = ytId(url);
  return id ? `<div class="yt" data-yt="${id}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt=""><button type="button" data-act="play" aria-label="${esc(title)} 재생">${icon('playtri', 26)}재생</button></div>`
            : `<div class="yt"><button type="button" disabled>영상 준비 중</button></div>`; };
const empty = msg => `<div class="empty">${msg}</div>`;

// 숙제: 가장 최근에 낸 숙제만, 이름과 사진 찍기 버튼 하나로 보여요
const hwList = () => H.hw?.list || [];
const hwNow = () => hwList().filter(h => h.given === hwList()[0].given);
const hwTodo = () => hwNow().filter(h => !h.status);
// ---------- 답 번호 누르기 (23_tap_answers.sql) ----------
// 누른 답은 이 휴대폰에 적어 둬서 화면을 나갔다 와도 남아요. 사진은 내기 전까지 이 창에만 있어요
const DK = id => 'ss-ans-' + id, drafts = {}, shots = {};
const draft = id => drafts[id] ||= (() => { try { return JSON.parse(localStorage.getItem(DK(id))) || {}; } catch { return {}; } })();
const keep = id => { try { localStorage.setItem(DK(id), JSON.stringify(draft(id))); } catch {} };
const ik = x => (x.page ?? '') + '|' + x.num;
const full = (t, v) => v && (t === 'w' || !String(v).includes('-')) ? v : null;   // O/X 여러 칸은 다 골라야 답이에요
const fixOf = (h, g) => (H.fixes || []).find(f => f.hw === h.id && f.num === g.num && (f.page ?? null) === (g.page ?? null));
const badNow = h => (h.pg || []).filter(g => g.ok === false && !fixOf(h, g));
// 눌러야 하는 문제: 아직 안 낸 것(안 누르고 낸 것 포함), fix 면 틀린 것(한 번만). 둘 다 있으면 따로 보여 줘요
function tapList(h, fix){
  if (h.ox || !h.tap?.length) return [];
  if (fix){ const bad = new Set(badNow(h).map(ik)); return h.tap.filter(x => bad.has(ik(x))); }
  const done = new Set((h.pg || []).filter(g => g.mine != null || g.ok !== null || g.judge).map(ik)); return h.tap.filter(x => !done.has(ik(x)));
}
const C5 = ['①','②','③','④','⑤'], C9 = [...C5, '⑥','⑦','⑧','⑨'], GN = ['ㄱ','ㄴ','ㄷ','ㄹ','ㅁ','ㅂ'];
function tapRow(h, x){
  const v = String(draft(h.id)[ik(x)] ?? ''), on = v.split(','), bt = (val, nm, p, i) => `<button type="button" class="tapb" data-tap="${esc(ik(x))}" data-v="${val}"${i == null ? '' : ` data-i="${i}"`} aria-pressed="${p}">${nm}</button>`, t = x.t;
  const body = t === 'c' || t === 'm' ? (t === 'm' ? C9 : C5).map((c, i) => bt(i + 1, c, on.includes(String(i + 1)))).join('')
    : t === 'g' ? GN.map(c => bt(c, c, on.includes(c))).join('')
    : t === 'w' ? `<input class="tapi" data-tap="${esc(ik(x))}" value="${esc(v)}" maxlength="60" placeholder="답 적기" aria-label="${esc(x.num)}번 답">`
    : /^x/.test(t) ? Array.from({ length: +t.slice(1) }, (_, i) => `<span class="oxp">${+t.slice(1) > 1 ? `<small>(${i + 1})</small>` : ''}${bt('O', 'O', v[i] === 'O', i)}${bt('X', 'X', v[i] === 'X', i)}</span>`).join('') : '';
  return `<div class="taprow t-${t[0]}" role="group" aria-label="${esc(x.num)}번"><b>${esc(x.num)}</b>${body ? `<div class="opts">${body}</div>` : '<p class="meta">답을 글로 쓰는 문제라 사진을 보고 선생님이 확인해요</p>'}${t === 'm' || t === 'g' ? '<small class="meta">맞는 것을 모두 눌러요. 다 맞아야 O예요</small>' : ''}</div>`;
}
const answered = (h, list) => list.filter(x => x.t !== 's' && full(x.t, draft(h.id)[ik(x)])).length;
function tapForm(h, fix){
  const list = tapList(h, fix); if (!list.length && (fix || h.ox || h.photo)) return '';
  const pages = [...new Set(list.map(x => x.page))], n = list.filter(x => x.t !== 's').length, id = h.id, files = shots[id] || [];
  return `<div class="tapform" data-hw="${id}"${fix ? ' data-fix="1"' : ''}>${fix ? `<h4 class="fixh">틀린 문제만 다시 풀어 보세요</h4><p class="meta">한 번만 다시 낼 수 있어요. 다 못 풀었으면 푼 것만 내도 돼요.</p>` : `<label class="camera" for="ph${id}"><b>${files.length ? `사진 ${files.length}장 골랐어요` : '푼 페이지 찍기'}</b><span class="meta">${files.length ? '다시 고르려면 눌러요' : h.photo ? '사진은 이미 냈어요. 더 낼 때만 찍어요' : '숙제한 쪽을 모두 찍어요. 8장까지 낼 수 있어요'}</span></label><input id="ph${id}" class="hwph" data-hw="${id}" type="file" accept="image/*" multiple hidden>`}
    ${pages.map(p => `<section class="tappg">${p == null ? '' : `<h4>${p}쪽</h4>`}${list.filter(x => x.page === p).map(x => tapRow(h, x)).join('')}</section>`).join('')}
    <div class="tapend">${n ? `<p class="meta">${n}문제 중 ${answered(h, list)}개 답했어요</p>` : ''}<button class="pri" type="button" data-act="tapsend" data-id="${id}">${n ? (fix ? '다시 채점하기' : '채점하기') : '숙제 내기'}</button></div></div>`;
}
function hwItem(h){
  const okN = (h.ox || []).filter(o => o === true).length, allN = (h.ox || []).filter(o => o !== null).length, url = student.answerUrl(h.anspath);
  const res = h.ox ? `<div class="ox">${h.ox.map((o, i) => o === null ? '' : `<span class="${o ? 'o' : 'x'}">${i+1}<b>${o ? 'O' : 'X'}</b>${h.mine?.[i] ? `<small>${esc(h.mine[i])}</small>` : ''}</span>`).join('')}</div><p class="meta">${okN} / ${allN} 맞음</p>`
    : h.pg?.length ? pgGrid(h.pg, g => fixOf(h, g)) : h.photo ? '<p class="meta"><span class="tag yes">사진을 냈어요</span> 선생님이 보고 확인해요.</p>' : '';
  return `<div class="item hwone"><h3>${esc(h.what)}</h3>${h.wself === false && h.wrong?.length && !h.ox && !h.pg?.length ? `<p class="meta">선생님이 적은 틀린 번호: ${h.wrong.join(', ')}</p>` : ''}${res}${h.pg?.length && tapList(h).length ? '<h4 class="fixh">아직 안 푼 문제</h4>' : ''}${tapForm(h)}${tapForm(h, true)}${h.ox && (url || h.anstext) ? `<details><summary class="meta">정답 보기</summary>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener"><img class="ansimg" src="${esc(url)}" alt="정답"></a>` : ''}${h.anstext ? `<p class="anstext">${esc(h.anstext)}</p>` : ''}</details>` : ''}</div>`;
}
// 채점 결과: 쪽마다 번호별 O/X. 서술형은 △(선생님 확인 전), 고쳐서 다시 낸 문제는 아래에 작은 O/X
function pgGrid(list, fx = () => null){
  if (!list?.length) return '';
  const pages = []; list.forEach(r => { const k = r.page ?? '?'; let g = pages.find(p => p.k === k); if (!g) pages.push(g = { k, rs: [] }); g.rs.push(r); });
  const ok = list.filter(r => r.ok === true).length, all = list.filter(r => r.ok !== null).length, wait = r => r.judge === 'check' || r.judge === 'wait', mark = r => wait(r) ? '△' : r.ok === true || r.judge === 'essay_o' ? 'O' : r.ok === false || r.judge === 'essay_x' ? 'X' : '?', cl = { '△': 'p', O: 'o', X: 'x', '?': 'q' };
  const short = t => { t = String(t); return t.length > 7 ? t.slice(0, 6) + '…' : t; };
  return pages.map(g => `<section class="pgres"><h4>${g.k === '?' ? '쪽 번호 없음' : esc(g.k) + '쪽'}</h4><div class="ox">${g.rs.map(r => { const f = fx(r); return `<span class="${cl[mark(r)]}" title="${esc(r.mine || '')}">${esc(r.num)}<b>${mark(r)}</b>${r.mine ? `<small>${esc(short(r.mine))}</small>` : ''}${f ? `<small class="fx">다시 ${f.ok ? 'O' : 'X'}</small>` : ''}</span>`; }).join('')}</div></section>`).join('')
    + `${all ? `<p class="sum"><b>${all}문제 중 ${ok}문제 맞았어요</b></p>` : ''}${list.some(wait) ? '<p class="meta">△는 선생님이 확인해요.</p>' : ''}${list.some(r => mark(r) === '?') ? '<p class="meta">?는 아직 안 푼 문제예요. 아래에서 마저 풀 수 있어요.</p>' : ''}`;
}
const hwBlock = () => H.hw === null || H.hw === undefined ? '' : `<h2>숙제</h2><div class="list">${hwList().length ? hwNow().map(hwItem).join('') : '<div class="item hwone"><h3>아직 나온 숙제가 없어요</h3></div>'}</div>`;

// 부모님께 리포트 링크 보내기: 선생님은 반 링크만 보내고, 학생이 자기 부모님 링크를 카톡으로 보내요 (21_parent_link_share.sql)
const PS = 'ss-parent-sent';
const parentSent = () => { try { return localStorage.getItem(PS) === String(H.parentKey); } catch { return false; } };
const parentUrl = () => `${location.origin}/parent?k=${H.parentKey}`;
const parentBtn = (cls = 'pri') => `<button class="${cls}" type="button" data-act="psend">부모님께 카톡으로 보내기</button>`;
function parentBlock(){
  if (DEMO ? false : !H.parentKey) return ''; if (DEMO && !H.parentKey) H.parentKey = 'demo';
  if (parentSent() || tab === 'gr') return '';
  return `<section class="panel psend" aria-label="부모님께 링크 보내기"><h2 style="margin:0 0 6px">부모님께 이 링크를 보내 주세요</h2><p class="meta" style="margin:0 0 12px">학원에 오면 부모님 휴대폰에 도착 알림이 가고, 숙제 결과도 볼 수 있어요. 한 번만 보내면 돼요.</p><div class="row">${parentBtn()}</div></section>`;
}
async function sendParent(){
  const url = parentUrl(), text = `${H.me.name} 학부모님 리포트 링크예요. 누르시면 학원 도착 알림을 받을 수 있어요.`;
  let ok = false;
  if (navigator.share){ try { await navigator.share({ title: 'S과학 학부모 리포트', text, url }); ok = true; } catch (e) { if (e.name === 'AbortError') return; } }
  if (!ok){ try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('링크를 복사했어요. 부모님 카톡 대화방에 붙여 넣어 주세요'); ok = true; } catch { prompt('이 링크를 복사해 부모님께 보내 주세요', url); ok = true; } }
  try { localStorage.setItem(PS, String(H.parentKey)); } catch {}
  render();
}

// 결석한 날 따라잡기: 결석으로 기록된 날 배운 내용·쪽·숙제·영상·자료를 맨 위에 모아 보여 줘요 (14_missed_day.sql)
const WD = '일월화수목금토';
const mday = d => `${kdate(d)}(${WD[new Date(d + 'T00:00:00+09:00').getDay()]})`;
function missedBlock(){
  const M = H.missed || []; if (!M.length) return '';
  return M.map(m => `<section class="panel missed" aria-label="${mday(m.day)} 결석한 날 따라잡기"><p class="meta" style="margin:0">${mday(m.day)} 결석한 날</p><h2 style="margin:4px 0 12px">그날 배운 것 따라잡기</h2>
    ${m.pages ? `<p class="mrow"><b>나간 진도</b><span>${esc(m.pages)}</span></p>` : ''}
    ${m.summary ? `<div class="mrow"><b>배운 내용</b><p style="margin:0;white-space:pre-line">${esc(m.summary)}</p></div>` : ''}
    ${m.hw.length ? `<div class="mrow"><b>그날 나온 숙제</b><ul>${m.hw.map(h => `<li>${esc(h.what)}${h.due ? ` <span class="meta">마감 ${kdate(h.due)}</span>` : ''}</li>`).join('')}</ul></div>` : ''}
    ${m.videos.length ? `<div class="mrow"><b>수업 영상</b><ul>${m.videos.map(v => `<li><button type="button" class="linkbtn" data-act="gotab" data-k="rv">${esc(v.title)}</button></li>`).join('')}</ul></div>` : ''}
    ${m.materials.length ? `<div class="mrow"><b>자료</b><ul>${m.materials.map(x => `<li><button type="button" class="linkbtn" data-act="gotab" data-k="lb">${esc(x.title)}</button></li>`).join('')}</ul></div>` : ''}
    ${!m.pages && !m.summary && !m.hw.length && !m.videos.length && !m.materials.length ? '<p class="meta">아직 선생님이 그날 내용을 올리지 않았어요. 다음 수업 때 물어보세요.</p>' : ''}
    <div class="row"><button class="pri" type="button" data-act="missok" data-day="${m.day}">다 확인했어요</button></div></section>`).join('');
}

const V = {
  ck: () => `<h2>오늘 출석</h2><div class="panel" style="max-width:560px">${H.checked
      ? '<p style="margin:0"><span class="tag yes">출석 완료</span> 오늘 출석이 선생님 표에 기록됐어요.</p>'
      : `<p style="margin:0">${H.today ? `오늘 수업은 ${esc(H.today)} 시작이에요. 시작 10분이 지나면 지각으로 기록돼요.` : H.today === null ? '오늘은 정해진 수업이 없는 날이에요. 보강이 있으면 와서 누르세요.' : '수업 시작할 때 한 번 누르세요. 시작 10분이 지나면 지각으로 기록돼요.'}</p>`
        + (H.needCode ? '<label for="ckc">칠판에 적힌 출석 번호</label><input id="ckc" inputmode="numeric" autocomplete="one-time-code" maxlength="4" placeholder="숫자 4개" style="max-width:10em;font-size:24px;letter-spacing:.2em">' : '')
        + '<div><button class="acc" type="button" data-act="check">지금 출석하기</button></div>'}</div>`,
  rv: () => `<h2>수업 영상 복습</h2>${H.videos.length ? `<div class="list">${H.videos.map(v => `<div class="item video">${yt(v.youtube, v.title)}<div style="display:grid;gap:8px"><h3>${esc(v.title)}</h3><p class="meta">${kdate(v.date)} 수업${v.unit ? ' · ' + esc(v.unit) + ' 단원' : ''}</p><div class="row">${v.seen ? '<span class="tag yes">복습 완료</span>' : `<button type="button" data-act="seen" data-id="${v.id}">다 봤어요</button>`}</div></div></div>`).join('')}</div>` : empty('아직 올라온 수업 영상이 없어요.')}`,
  hw: () => hwBlock() + (H.hw && !H.homework.length ? '' : `<h2${H.hw ? ' style="margin-top:32px"' : ''}>과제 영상</h2>` + (H.homework.length ? `<div class="list">${H.homework.map(h => `<div class="item${h.done?'':' hot'} video">${yt(h.youtube, h.title)}<div style="display:grid;gap:8px"><div class="row" style="justify-content:space-between"><h3>${esc(h.title)}</h3>${h.done ? '<span class="tag yes">제출함</span>' : '<span class="tag no">미제출</span>'}</div><p class="meta">${h.due ? '마감 ' + kdate(h.due) : '마감일 없음'}</p><label for="f${h.id}" style="font-size:14px">${h.done ? '다시 내기' : '과제 사진이나 파일'}</label><input id="f${h.id}" type="file" accept="image/*,.pdf,.hwp,.hwpx,.docx"><div class="row"><button class="pri" type="button" data-act="submit" data-id="${h.id}">${h.done ? '다시 제출하기' : '제출하기'}</button></div></div></div>`).join('')}</div>` : empty('지금 낼 과제가 없어요.'))),
  qa: () => `<div class="split"><div><h2>질문게시판</h2>${H.questions.length ? `<div class="list">${H.questions.map(q => `<div class="item"><h3 style="font-family:inherit;font-weight:700;font-size:17px">${esc(q.body)}</h3><p class="meta">${esc(q.who)} · ${kdate(q.date)}</p>${q.answer ? `<div class="panel" style="border-width:0"><b>선생님 답변</b>${esc(q.answer)}</div>` : '<span class="tag">답변 기다리는 중</span>'}</div>`).join('')}</div>` : empty('첫 질문을 남겨 보세요.')}</div><form class="panel" id="qf"><h3>질문 남기기</h3><label for="qt">궁금한 내용</label><textarea id="qt" rows="5" maxlength="2000" placeholder="몇 강 몇 분인지 같이 적으면 더 빨리 답할 수 있어요"></textarea><div><button class="pri" type="submit">질문 올리기</button></div></form></div>`,
  lb: () => `<h2>수강생 자료실</h2>${H.materials.length ? `<div class="scroll"><table><thead><tr><th>자료</th><th>종류</th><th>올린 날</th><th></th></tr></thead><tbody>${H.materials.map(m => { const url = student.fileUrl(m.path); return `<tr><td>${esc(m.title)}</td><td>${esc(m.kind)}</td><td>${kdate(m.date)}</td><td>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">받기</a>` : '<span class="meta">시안</span>'}</td></tr>`; }).join('')}</tbody></table></div>` : empty('아직 올라온 자료가 없어요.')}`,
  lab: () => `<h2>실험·게임</h2><p class="meta">눈으로 보고 손으로 해 보면 더 잘 기억나요. 휴대폰으로도 열려요.</p><div class="labgrid">${LAB.map(l => `<${l.href ? `a href="${esc(l.href)}"${/^https?:/.test(l.href) ? ' target="_blank" rel="noopener"' : ''}` : 'div aria-disabled="true"'} class="labcard k-${l.kind}${l.href ? '' : ' soon'}"><span class="labk">${KIND[l.kind] || ''}</span><b>${esc(l.title)}</b><span>${esc(l.desc)}</span><em>${l.href ? '열기' : '준비 중'}</em></${l.href ? 'a' : 'div'}>`).join('')}</div>`,
  gr: () => { const s = H.scores, u = H.hw?.units || [];
    const units = u.length ? `<h2 style="margin-top:32px">단원별 숙제 정답률</h2><div class="bars">${u.map(x => `<div class="br"><span>${esc(x.unit)}</span><div class="track"><i style="width:${Math.max(0,Math.min(100,+x.rate))}%"></i></div><b>${esc(x.rate)}%</b></div>`).join('')}</div><p class="note">틀린 번호를 적은 숙제로 계산해요. 맨 위가 가장 약한 단원이에요.</p>` : '';
    if (H.tests?.length) return `<h2>내 성적</h2>${wtReport(H.tests)}${units}`;
    if (!s.length) return `<h2>내 성적</h2>${empty('아직 기록된 시험이 없어요.')}${units}`;
    const d = s[s.length-1].score - s[0].score;
    return `<h2>내 성적</h2><div class="split"><div class="bars">${s.map(x => `<div class="br"><span>${esc(x.test)}</span><div class="track"><i style="width:${Math.max(0,Math.min(100,+x.score))}%"></i></div><b>${esc(x.score)}</b></div>`).join('')}</div><div class="panel"><h3>${s.length > 1 ? (d >= 0 ? `첫 시험보다 ${d}점 올랐어요` : `첫 시험보다 ${-d}점 내려갔어요`) : '첫 시험 기록이에요'}</h3><p class="meta">가장 최근 ${esc(s[s.length-1].test)} 반 평균 ${esc(s[s.length-1].avg ?? '-')}점</p></div></div>${units}`; }
};

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act],.tapb'); if (!b || $('app').hidden) return;
  const a = b.dataset.act, id = +b.dataset.id;
  if (b.classList.contains('tapb')) return tap(b);
  if (a === 'tapsend') return tapSend(b, id);
  if (a === 'gotab'){ go(b.dataset.k); return; }
  if (a === 'play'){ const box = b.closest('.yt'); box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${box.dataset.yt}?autoplay=1&rel=0" title="수업 영상" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`; return; }
  b.disabled = true;
  try {
    if (a === 'check'){ const code = $('ckc')?.value.trim(); if (H.needCode && !/^\d{4}$/.test(code || '')){ toast('칠판에 적힌 번호 4자리를 넣어 주세요'); return; }
      const st = await student.checkIn(tok, code); toast(st === 'l' ? '지각으로 기록됐어요' : '출석했어요'); }
    if (a === 'psend'){ await sendParent(); return; }
    if (a === 'missok'){ await student.missedOk(tok, b.dataset.day); toast('확인했어요. 모르는 건 질문게시판에 남겨요'); }
    if (a === 'seen'){ await student.seen(tok, id); toast('복습 완료로 표시했어요'); }
    if (a === 'submit'){ const f = $('f' + id).files[0]; if (!f){ toast('올릴 사진이나 파일을 먼저 골라 주세요'); return; } if (f.size > 20e6){ toast('20MB보다 작은 파일만 올릴 수 있어요'); return; } await student.submit(tok, id, f, ''); toast('제출했어요. 선생님 표에 바로 보여요'); }
    await reload();
  } catch(err){ toast(friendly(err)); }
  finally { b.disabled = false; }
});
const hwBy = id => hwList().find(h => h.id === id);
const tapCount = el => { const f = el.closest('.tapform'), h = hwBy(+f.dataset.hw), fix = !!f.dataset.fix, list = tapList(h, fix), s = f.querySelector('[data-act=tapsend]'); f.querySelector('.tapend .meta').textContent = `${list.filter(x => x.t !== 's').length}문제 중 ${answered(h, list)}개 답했어요`; if (s.dataset.sure){ delete s.dataset.sure; s.textContent = '채점하기'; } };
const hwIdOf = el => +el.closest('.tapform').dataset.hw;
function tap(b){
  const id = hwIdOf(b), h = hwBy(id), k = b.dataset.tap, v = b.dataset.v, x = h.tap.find(y => ik(y) === k), d = draft(id), row = b.closest('.taprow');
  if (b.dataset.i != null){ const a = [...String(d[k] || '-'.repeat(+x.t.slice(1)))]; a[+b.dataset.i] = a[+b.dataset.i] === v ? '-' : v; d[k] = a.join(''); }
  else if (x.t === 'c') d[k] = d[k] === v ? '' : v;
  else { const s = new Set(String(d[k] || '').split(',').filter(Boolean)); s.has(v) ? s.delete(v) : s.add(v); d[k] = [...s].sort().join(','); }
  keep(id);
  const now = d[k] || ''; row.querySelectorAll('.tapb').forEach(y => y.setAttribute('aria-pressed', y.dataset.i != null ? now[+y.dataset.i] === y.dataset.v : now.split(',').includes(y.dataset.v)));
  tapCount(b);
}
document.addEventListener('input', e => { const el = e.target.closest('.tapi'); if (!el) return; const id = hwIdOf(el); draft(id)[el.dataset.tap] = el.value.trim(); keep(id); tapCount(el); });
document.addEventListener('change', e => { const el = e.target.closest('.hwph'); if (!el || !el.files.length) return; shots[+el.dataset.hw] = [...el.files].slice(0, 8); const l = document.querySelector(`label[for="${el.id}"]`); l.querySelector('b').textContent = `사진 ${shots[+el.dataset.hw].length}장 골랐어요`; l.querySelector('.meta').textContent = '다시 고르려면 눌러요'; });
async function tapSend(b, id){
  const h = hwBy(id), fix = !!b.closest('.tapform').dataset.fix, list = tapList(h, fix), files = fix ? [] : shots[id] || [], n = list.filter(x => x.t !== 's').length, got = answered(h, list);
  if (!fix && !h.photo && !files.length){ toast('푼 페이지 사진을 먼저 찍어 주세요'); document.querySelector(`label[for="ph${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  if (fix && !got){ toast('다시 푼 답을 눌러 주세요'); return; }
  if (got < n && !fix && !b.dataset.sure){ b.dataset.sure = 1; b.textContent = `안 푼 ${n - got}문제는 비워 두고 내기`; toast(`아직 안 누른 문제가 ${n - got}개 있어요`); return; }
  b.disabled = true; b.textContent = files.length ? '사진을 올리는 중이에요…' : '채점하는 중이에요…';
  try { const d = draft(id); await student.hwSubmit(tok, h, list.map(x => ({ page: x.page, num: x.num, mine: x.t === 's' ? null : full(x.t, d[ik(x)]) })).filter(x => !fix || x.mine), files, fix);
    list.forEach(x => { if (full(x.t, d[ik(x)])) delete d[ik(x)]; }); keep(id); delete shots[id];
    await reload(); const r = (hwBy(id)?.pg || []).filter(g => g.ok !== null); toast(r.length ? `${r.length}문제 중 ${r.filter(g => g.ok).length}문제 맞았어요` : '숙제를 냈어요'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  catch (err){ toast(friendly(err)); b.disabled = false; b.textContent = '다시 내기'; }
}

document.addEventListener('submit', async e => {
  if (e.target.id !== 'qf') return; e.preventDefault();
  const v = $('qt').value.trim(), btn = e.target.querySelector('button[type=submit],button:not([type])'); if (v.length < 2){ toast('궁금한 내용을 적어 주세요'); return; }
  if (btn?.disabled) return; if (btn) btn.disabled = true;   // 두 번 눌러 같은 질문이 두 번 올라가지 않게
  try { await student.ask(tok, v); toast('질문을 올렸어요'); await reload(); } catch(err){ toast(friendly(err)); } finally { if (btn) btn.disabled = false; }
});

// ---------- start ----------
// 두 반을 다니는 학생: 다른 반 링크를 열면 그 반으로 들어가요 (그 반에 들어온 적이 없으면 이름부터 골라요)
try {
  if (JK && getMe()?.key !== JK){ const s = JSON.parse(localStorage.getItem(KEY + JK) || 'null'); if (s){ localStorage.setItem(KEY, s.tok); localStorage.setItem(ME, s.me); tok = s.tok; } }
  else tok = localStorage.getItem(KEY);
} catch {}
if (tok) enter(); else showGate();
