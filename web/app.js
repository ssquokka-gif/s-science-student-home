import { DEMO, student, esc, kdate, ytId, toast, friendly } from './api.js';
import { tabHTML, icon } from './ui.js';

const $ = id => document.getElementById(id);
const KEY = 'ss-student-token', ME = 'ss-student-me';
let tok = null, H = null, tab = 'rv', pw = '', cls = '', lastPG = null;
// 반 링크(QR과 같은 주소): /?j=반열쇠. 주소에 남겨 둬서 홈 화면에 붙여도 그대로 열려요
const JK = new URLSearchParams(location.search).get('j');
let jkey = null, pinName = '', pinNew = false;
const getMe = () => { try { return JSON.parse(localStorage.getItem(ME) || 'null'); } catch { return null; } };

if (DEMO) $('demoBar').hidden = false;

// ---------- entrance ----------
// 처음 한 번: (반 링크 또는 반+비밀번호) → 내 이름 → 내 숫자 4개 정하기
// 그다음부터: 이 휴대폰에선 바로 내 화면. 로그인이 끝나도 내 이름 + 숫자만
async function showGate(){
  $('app').hidden = true; $('gate').hidden = false;
  $('nameStep').hidden = $('pinStep').hidden = true; $('notMe').hidden = true;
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
  catch(err){ forget(); $('gerr').textContent = friendly(err); return showGate(); }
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
    ['gr', '내 성적', H.scores.length ? H.scores.length + '회' : '', false, '성적', 'chart']];
}
function render(){
  $('whoName').textContent = `${H.me.class} ${H.me.name}`;
  $('hello').textContent = H.me.class;
  const t = tabs(); $('menu').style.setProperty('--n', t.length);
  $('menu').innerHTML = tabHTML(t, tab);
  $('main').innerHTML = (tab === 'hw' ? '' : parentBlock() + missedBlock()) + V[tab]() + (tab === 'gr' && H.parentKey ? `<div class="panel" style="margin-top:32px;max-width:560px"><h3>부모님 리포트 링크</h3><p class="meta">부모님 휴대폰이 바뀌었거나 링크를 잃어버리셨으면 다시 보내 주세요.</p><div class="row">${parentBtn('ghost')}</div></div>` : '');
}
$('menu').addEventListener('click', e => { const b = e.target.closest('.tab'); if (!b) return; tab = b.dataset.k; render(); window.scrollTo({ top: 0 }); });

const yt = (url, title) => { const id = ytId(url);
  return id ? `<div class="yt" data-yt="${id}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt=""><button type="button" data-act="play" aria-label="${esc(title)} 재생">${icon('playtri', 26)}재생</button></div>`
            : `<div class="yt"><button type="button" disabled>영상 준비 중</button></div>`; };
const empty = msg => `<div class="empty">${msg}</div>`;

// 숙제: 가장 최근에 낸 숙제만, 이름과 사진 찍기 버튼 하나로 보여요
const hwList = () => H.hw?.list || [];
const hwNow = () => hwList().filter(h => h.given === hwList()[0].given);
const hwTodo = () => hwNow().filter(h => !h.status);
// 틀린 문제 고쳐서 한 번 더 찍기
function fixBlock(h){
  if (!Array.isArray(H.fixes) || !h.pg?.length) return '';
  const wrong = h.pg.filter(g => g.ok === false), mine = H.fixes.filter(f => f.hw === h.id);
  if (!wrong.length) return '';
  const done = wrong.filter(g => mine.some(f => f.num === g.num && (f.page ?? null) === (g.page ?? null)));
  const left = wrong.length - done.length;
  const res = done.length ? `<p class="meta" style="margin:8px 0 0">고친 문제: ${done.map(g => { const f = mine.find(x => x.num === g.num && (x.page ?? null) === (g.page ?? null)); return `${g.page ? esc(g.page) + '쪽 ' : ''}${esc(g.num)}번 ${f.ok === true ? 'O' : f.ok === false ? 'X' : '?'}`; }).join(', ')}</p>` : '';
  return res + (left ? `<label class="camera" for="hf${h.id}"><b>틀린 ${left}문제 고쳐서 다시 찍기</b><span class="meta">한 번만 다시 채점해요. 고친 답이 보이게 찍어요.</span></label><input id="hf${h.id}" class="bcam" data-hw="${h.id}" data-book="${h.book}" data-fix="1" type="file" accept="image/*" capture="environment" multiple hidden>` : '');
}
// 사진 찍기 버튼. 문제집·쪽은 사진을 보고 저절로 찾아요. 선생님이 정답을 직접 쳐 둔 숙제(keytype)만 그 정답으로 채점해요
const camBtn = (h, more) => { const id = 'cam' + (h?.id || 0), own = h?.keytype && !h.book;
  return `<label class="camera" for="${id}"><b>${more ? '다른 쪽 찍기' : '푼 페이지 찍기'}</b><span class="meta">쪽 번호와 내 답이 보이게 찍어요.</span></label><input id="${id}" class="${own ? 'cam' : 'bcam'}" data-hw="${h?.id || ''}" data-book="${h?.book || ''}" type="file" accept="image/*" capture="environment" multiple hidden>`; };
function hwItem(h){
  const okN = (h.ox || []).filter(o => o === true).length, allN = (h.ox || []).filter(o => o !== null).length, url = student.answerUrl(h.anspath);
  const body = h.ox ? `<div class="ox">${h.ox.map((o, i) => o === null ? '' : `<span class="${o ? 'o' : 'x'}">${i+1}<b>${o ? 'O' : 'X'}</b>${h.mine?.[i] ? `<small>${esc(h.mine[i])}</small>` : ''}</span>`).join('')}</div><p class="meta">${okN} / ${allN} 맞음. 작은 글씨는 읽은 내 답이에요. 잘못 읽었으면 선생님께 말해 주세요.</p>`
    : h.pg?.length ? pgGrid(h.pg) + (lastPG?.hw === h.id && lastPG.failed ? '<p class="tag no" style="justify-self:start">읽지 못한 사진이 있어요. 빠진 쪽만 다시 찍어 주세요.</p>' : '') + fixBlock(h) + camBtn(h, true) : camBtn(h);
  return `<div class="item hwone"><h3>${esc(h.what)}</h3>${h.wself === false && h.wrong?.length && !h.ox && !h.pg?.length ? `<p class="meta">선생님이 적은 틀린 번호: ${h.wrong.join(', ')}</p>` : ''}${body}${h.ox && (url || h.anstext) ? `<details><summary class="meta">정답 보기</summary>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener"><img class="ansimg" src="${esc(url)}" alt="정답"></a>` : ''}${h.anstext ? `<p class="anstext">${esc(h.anstext)}</p>` : ''}</details>` : ''}</div>`;
}
// 문제집 사진 채점 결과: 쪽마다 번호별 O/X. 정답표에 없어 AI가 푼 문제는 'AI'로 표시해요.
function pgGrid(list){
  if (!list?.length) return '';
  const pages = []; list.forEach(r => { const k = r.page ?? '?'; let g = pages.find(p => p.k === k); if (!g) pages.push(g = { k, rs: [] }); g.rs.push(r); });
  const ok = list.filter(r => r.ok === true).length, all = list.filter(r => r.ok !== null).length, ai = list.some(r => r.src === 'ai' || r.judge === 'ai'), chk = list.some(r => r.judge === 'check'), q = list.some(r => r.ok === null && r.judge !== 'check');
  const short = t => { t = String(t); return t.length > 7 ? t.slice(0, 6) + '…' : t; };
  return pages.map(g => `<p class="meta" style="margin:8px 0 0">${g.k === '?' ? '쪽 번호 안 보임' : esc(g.k) + '쪽'}${(d => d.length ? ` · ${d.length}문제 중 ${d.filter(r => !r.ok).length}개 틀림` : '')(g.rs.filter(r => r.ok !== null))}</p><div class="ox">${g.rs.map(r => `<span class="${r.judge === 'check' ? 'p' : r.ok === null ? 'q' : r.ok ? 'o' : 'x'}" title="${esc(r.mine || '')}">${esc(r.num)}<b>${r.judge === 'check' ? '△' : r.ok === null ? '?' : r.ok ? 'O' : 'X'}</b>${r.mine ? `<small>${esc(short(r.mine))}</small>` : ''}${r.src === 'ai' || r.judge === 'ai' || r.judge === 'check' ? '<i>AI</i>' : ''}</span>`).join('')}</div>`).join('')
    + `<p class="meta"><b>모두 ${all}문제 중 ${all - ok}개 틀렸어요.</b> 책에 O/X를 옮겨 표시하고 틀린 문제를 다시 풀어 보세요. 작은 글씨는 읽은 내 답이에요.${ai ? ' AI 표시는 AI가 직접 풀었거나, 글자가 정답과 달라 뜻으로 판단한 거라 틀릴 수 있어요. 이상하면 선생님께 물어보세요.' : ''}${chk ? ' △는 서술형이라 선생님이 한 번 더 봐요.' : ''}${q ? ' ?는 내 답을 또렷하게 못 읽은 문제예요. 그 문제가 보이게 다시 찍으면 새로 채점돼요.' : ''}</p>`;
}
const hwBlock = () => H.hw === null || H.hw === undefined ? '' : `<h2>숙제</h2><div class="list">${hwList().length ? hwNow().map(hwItem).join('')
  : `<div class="item hwone"><h3>아직 나온 숙제가 없어요</h3>${lastPG && !lastPG.hw ? pgGrid(lastPG.results) : ''}${camBtn(null, !!lastPG && !lastPG.hw)}</div>`}</div>`;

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
  gr: () => { const s = H.scores, u = H.hw?.units || [];
    const units = u.length ? `<h2 style="margin-top:32px">단원별 숙제 정답률</h2><div class="bars">${u.map(x => `<div class="br"><span>${esc(x.unit)}</span><div class="track"><i style="width:${Math.max(0,Math.min(100,+x.rate))}%"></i></div><b>${esc(x.rate)}%</b></div>`).join('')}</div><p class="note">틀린 번호를 적은 숙제로 계산해요. 맨 위가 가장 약한 단원이에요.</p>` : '';
    if (!s.length) return `<h2>내 성적</h2>${empty('아직 기록된 시험이 없어요.')}${units}`;
    const d = s[s.length-1].score - s[0].score;
    return `<h2>내 성적</h2><div class="split"><div class="bars">${s.map(x => `<div class="br"><span>${esc(x.test)}</span><div class="track"><i style="width:${Math.max(0,Math.min(100,+x.score))}%"></i></div><b>${esc(x.score)}</b></div>`).join('')}</div><div class="panel"><h3>${s.length > 1 ? (d >= 0 ? `첫 시험보다 ${d}점 올랐어요` : `첫 시험보다 ${-d}점 내려갔어요`) : '첫 시험 기록이에요'}</h3><p class="meta">가장 최근 ${esc(s[s.length-1].test)} 반 평균 ${esc(s[s.length-1].avg ?? '-')}점</p></div></div>${units}`; }
};

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || $('app').hidden) return;
  const a = b.dataset.act, id = +b.dataset.id;
  if (a === 'gotab'){ tab = b.dataset.k; render(); window.scrollTo({ top: 0 }); return; }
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
// 문제집 사진 → 정답표로 바로 채점
document.addEventListener('change', async e => {
  const el = e.target.closest('.bcam'); if (!el || !el.files.length) return;
  const hw = +el.dataset.hw || null, book = +el.dataset.book || 0, lab = document.querySelector(`label[for="${el.id}"]`), was = lab.querySelector('b').textContent;
  lab.classList.add('busy'); lab.querySelector('b').textContent = '읽고 채점하는 중이에요… 1~3분 걸리니 화면을 켜 두세요';
  const fix = el.dataset.fix === '1';
  try { const r = await student.photoGrade(tok, book, hw, el.files, fix); const ok = r.results.filter(x => x.ok === true).length, all = r.results.filter(x => x.ok !== null).length;
    lastPG = { ...r, hw }; toast((r.quota ? '무료 채점 횟수가 차서 사진 일부는 채점하지 못했어요. 빠진 쪽은 오후 5시가 지나서 다시 찍어 주세요. ' : r.failed ? '사진 일부는 읽지 못했어요. 빠진 쪽만 다시 찍어 주세요. ' : '') + (fix ? (all ? `고친 ${all}문제 중 ${ok}개 맞았어요` : '고친 답을 읽지 못했어요. 틀린 문제가 보이게 다시 찍어 주세요') : all ? `${all}문제 중 ${ok}개 맞았어요` : '답을 읽지 못했어요. 다시 찍어 주세요')); await reload(); }
  catch(err){ toast(friendly(err)); lab.classList.remove('busy'); lab.querySelector('b').textContent = was;
    lab.querySelector('.meta').textContent = friendly(err); el.value = ''; }
});
// 사진 고르면 바로 읽고 채점
document.addEventListener('change', async e => {
  const el = e.target.closest('.cam'); if (!el || !el.files.length) return;
  const id = +el.dataset.hw, lab = document.querySelector(`label[for="${el.id}"]`); lab.classList.add('busy'); lab.querySelector('b').textContent = '읽고 채점하는 중이에요… 1~3분 걸리니 화면을 켜 두세요';
  try { const r = await student.hwPhotoGrade(tok, id, el.files); toast(`${r.ox.filter(o => o === true).length}개 맞았어요`); await reload(); }
  catch(err){ toast(friendly(err)); lab.classList.remove('busy'); lab.querySelector('b').textContent = '푼 페이지 찍기'; lab.querySelector('.meta').textContent = friendly(err); el.value = ''; }
});

document.addEventListener('submit', async e => {
  if (e.target.id !== 'qf') return; e.preventDefault();
  const v = $('qt').value.trim(); if (v.length < 2){ toast('궁금한 내용을 적어 주세요'); return; }
  try { await student.ask(tok, v); toast('질문을 올렸어요'); await reload(); } catch(err){ toast(friendly(err)); }
});

// ---------- start ----------
// 두 반을 다니는 학생: 다른 반 링크를 열면 그 반으로 들어가요 (그 반에 들어온 적이 없으면 이름부터 골라요)
try {
  if (JK && getMe()?.key !== JK){ const s = JSON.parse(localStorage.getItem(KEY + JK) || 'null'); if (s){ localStorage.setItem(KEY, s.tok); localStorage.setItem(ME, s.me); tok = s.tok; } }
  else tok = localStorage.getItem(KEY);
} catch {}
if (tok) enter(); else showGate();
