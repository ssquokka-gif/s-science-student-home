import { DEMO, sb, esc, kdate, todayKST, ytId, toast } from './api.js';

const $ = id => document.getElementById(id);
let classes = [], C = null, tab = 'at', D = {};

if (DEMO) { $('lerr').textContent = '아직 데이터베이스가 연결되지 않았어요. config.js 에 Supabase 정보를 넣으면 쓸 수 있어요.'; document.querySelector('#lform button').disabled = true; }

$('lform').addEventListener('submit', async e => {
  e.preventDefault(); $('lerr').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('em').value.trim(), password: $('pw').value });
  if (error) { $('lerr').textContent = '이메일이나 비밀번호가 맞지 않아요.'; return; }
  start();
});
$('out').addEventListener('click', async () => { await sb.auth.signOut(); $('app').hidden = true; $('gate').hidden = false; });

async function start(){
  const { data: ok } = await sb.rpc('is_teacher');
  if (!ok) { $('lerr').textContent = '로그인은 됐지만 선생님으로 등록된 계정이 아니에요. 안내서의 "선생님 계정 등록"을 해 주세요.'; await sb.auth.signOut(); return; }
  await sb.rpc('teacher_roll_schedule');
  await loadClasses(); C = classes.find(c => c.name === '고1반' && c.active !== false) || classes.find(c => c.active !== false) || classes[0];
  if (!C) { $('lerr').textContent = '반 목록을 읽지 못했어요. 안내서의 권한 설정 SQL을 실행해 주세요.'; await sb.auth.signOut(); return; }
  fillClassSelect();
  $('gate').hidden = true; $('app').hidden = false; await load();
}
async function loadClasses(){
  for (const cols of ['id,name,schedule,next_schedule,next_from,active', 'id,name,schedule,next_schedule,next_from', 'id,name']){   // SQL 실행 전이어도 열리게
    const { data, error } = await sb.from('classes').select(cols).order('sort'); if (!error){ classes = data || []; return; } }
  classes = [];
}
function fillClassSelect(){ $('cls').innerHTML = classes.map(c => `<option value="${c.id}"${c.id===C?.id?' selected':''}>${esc(c.name)}${c.active === false ? ' (닫음)' : ''}</option>`).join(''); }
$('cls').addEventListener('change', async () => { C = classes.find(c => c.id === +$('cls').value); await load(); });

async function q(p){ const { data, error } = await p; if (error) throw error; return data; }
async function load(){
  try {
    const cid = C.id;
    const [students, videos, questions, tests, materials] = await Promise.all([
      sb.from('students').select('id,name,active,schedule').eq('class_id', cid).order('name').then(r => r.error ? q(sb.from('students').select('id,name,active').eq('class_id', cid).order('name')) : r.data),
      q(sb.from('videos').select('*').eq('class_id', cid).order('created_at', { ascending: false })),
      q(sb.from('questions').select('*').eq('class_id', cid).order('created_at', { ascending: false })),
      q(sb.from('tests').select('*').eq('class_id', cid).order('day')),
      q(sb.from('materials').select('*').or(`class_id.eq.${cid},class_id.is.null`).order('created_at', { ascending: false }))]);
    const ids = students.map(s => s.id), hwIds = videos.filter(v => v.kind === 'homework').map(v => v.id), tIds = tests.map(t => t.id);
    const since = new Date(Date.now() - 45*864e5).toISOString().slice(0,10);
    const [att, subs, scores] = await Promise.all([
      ids.length ? q(sb.from('attendance').select('*').in('student_id', ids).gte('day', since)) : [],
      hwIds.length ? q(sb.from('submissions').select('*').in('video_id', hwIds)) : [],
      tIds.length ? q(sb.from('scores').select('*').in('test_id', tIds)) : []]);
    let hw = null, hwc = [];
    { const r = await sb.from('homeworks').select('*').eq('class_id', cid).gte('given_on', new Date(Date.now() - 120*864e5).toISOString().slice(0,10)).order('given_on', { ascending: false }).order('id', { ascending: false });
      if (!r.error){ hw = r.data; if (hw.length) hwc = await q(sb.from('hw_checks').select('*').in('homework_id', hw.map(h => h.id))); } }
    const changes = (await sb.from('day_changes').select('*').eq('class_id', cid).gte('day', todayKST()).order('day')).data || [];
    D = { hw, hwc, changes, students: students.filter(s => s.active), all: students, videos, questions, tests, materials, att, subs, scores };
    render();
  } catch(e){ toast('불러오지 못했어요. 새로고침해 주세요.'); console.error(e); }
}

function tabs(){ const open = D.questions.filter(x => !x.answer).length;
  const unchecked = D.hw?.length ? D.students.filter(st => !D.hwc.some(k => k.homework_id === D.hw[0].id && k.student_id === st.id && !k.self)).length : '';
  return [['at','출결'],['hk','숙제장', unchecked, false],['hw','과제 영상'],['sc','성적'],['qa','질문 답하기', open, open>0],['up','영상·자료 올리기'],['st','학생·반 설정']]; }
function render(){
  $('hello').textContent = `${C.name} 관리`;
  const t = tabs(); $('menu').style.setProperty('--n', t.length);
  $('menu').innerHTML = t.map(([k, nm, n, hot]) => `<button type="button" class="tab" data-k="${k}"${k===tab?' aria-current="page"':''}><span class="n${hot?' hot':''}">${esc(n ?? '')}</span><span class="nm">${nm}</span></button>`).join('');
  $('main').innerHTML = V[tab]();
}
$('menu').addEventListener('click', e => { const b = e.target.closest('.tab'); if (!b) return; tab = b.dataset.k; render(); });
const empty = m => `<div class="empty">${m}</div>`;
const name = id => D.all.find(s => s.id === id)?.name || '';
const mark = { o: '출석', l: '지각', x: '결석' };
const DOW = ['월','화','수','목','금','토','일'];
const sched = o => { const k = Object.keys(o || {}).sort(); return k.length ? k.map(d => `${DOW[d-1]} ${o[d]}`).join(', ') : '수업 요일 없음'; };
const weekForm = (id, o, title) => `<div class="week">${DOW.map((d, i) => { const v = (o || {})[i+1]; return `<label class="wd"><input type="checkbox" data-w="${id}" data-d="${i+1}"${v ? ' checked' : ''}><b>${d}</b><input type="time" data-wt="${id}" data-d="${i+1}" value="${esc(v || '18:00')}" aria-label="${title} ${d}요일 시작 시간"></label>`; }).join('')}</div>`;
const readWeek = id => { const o = {}; document.querySelectorAll(`[data-w="${id}"]`).forEach(c => { if (c.checked){ const t = document.querySelector(`[data-wt="${id}"][data-d="${c.dataset.d}"]`).value; if (t) o[c.dataset.d] = t; } }); return o; };
const todayStart = () => { const t = todayKST(), ch = D.changes.find(x => x.day === t); if (ch) return ch.start ? String(ch.start).slice(0,5) : null; const w = C.next_from && t >= C.next_from ? C.next_schedule : C.schedule; return (w || {})[((new Date(t + 'T00:00:00').getDay() + 6) % 7) + 1] || null; };


// ---------- 개설 강좌(반) ----------
function classPanel(){
  if (!classes.length || classes[0].active === undefined) return `<div class="panel"><h3>개설 강좌</h3><p class="meta">반을 추가하거나 닫으려면 supabase/03_homework.sql 을 한 번 실행해 주세요.</p></div>`;
  return `<form class="panel" id="cf"><h3>개설 강좌 (반)</h3><p class="meta">강좌가 바뀌면 여기서 바로 고치세요. 닫은 반은 학생 첫 화면에서 사라지고 기록은 남아요.</p>
    ${classes.map(c => `<div class="row"><input data-cn="${c.id}" value="${esc(c.name)}" aria-label="반 이름" style="flex:1;min-width:6em"><button type="button" class="ghost" data-act="cname" data-id="${c.id}">이름 저장</button><button type="button" class="ghost" data-act="cact" data-id="${c.id}">${c.active ? '닫기' : '다시 열기'}</button></div>`).join('')}
    <label for="cn">새 반 이름</label><input id="cn" placeholder="예: 고1 화요일반"><label for="cp">새 반 비밀번호</label><input id="cp" inputmode="numeric" autocomplete="off" placeholder="4자리 이상">
    <div><button class="pri" type="submit">반 추가</button></div></form>`;
}

// ---------- 숙제장 ----------
let curHw = null;
const UNITS = ['과학의 기초','물질과 규칙성','화학 결합','시스템과 상호작용','지구시스템','역학 시스템','생명 시스템','변화와 다양성','산화와 환원','산과 염기','환경과 에너지','생태계','에너지 전환','과학과 미래 사회'];
const ST = { done: ['다 함', 'yes'], part: ['일부', 'mid'], none: ['안 함', 'no'] };
const parseNums = t => [...new Set(String(t).split(/[^0-9]+/).filter(Boolean).map(Number).filter(n => n >= 1 && n <= 200))].sort((a, b) => a - b);
function startAt(day){ const ch = D.changes.find(x => x.day === day); if (ch) return ch.start; const w = C.next_from && day >= C.next_from ? C.next_schedule : C.schedule; return (w || {})[((new Date(day + 'T00:00:00').getDay() + 6) % 7) + 1] || null; }
function nextLesson(){ const t = new Date(todayKST() + 'T00:00:00'); for (let i = 1; i <= 14; i++){ const d = new Date(t.getTime() + i*864e5); const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; if (startAt(k)) return k; } return ''; }
// 정답 사진을 AI로 읽어 정답 글 만들기 (GEMINI_API_KEY 가 없으면 조용히 건너뜀)
async function shrinkImg(file){ const img = await createImageBitmap(file); const k = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.85).split(',')[1]; }
async function readKey(file, range){
  if (!file || !file.type.startsWith('image/')) return null;
  try { const { data } = await sb.auth.getSession(); const r = await fetch('/api/read-key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jwt: data.session?.access_token, images: [await shrinkImg(file)], range }) });
    const d = await r.json().catch(() => ({})); if (!r.ok){ if (d.error === 'ai_quota') toast('오늘 무료 AI 횟수가 다 찼어요. 정답 글은 직접 넣어 주세요'); return null; } return d.text || null; }
  catch { return null; } }
async function upAnswer(file){ if (!file) return null; if (file.size > 20e6) throw new Error('too_big');
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g,''); const path = `${C.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from('answers').upload(path, file, { contentType: file.type || undefined }); if (error) throw error; return path; }
// 정답 글 → 번호별 정답. '1-③ 2-①' 처럼 번호를 붙여도 되고, '3 1 4 2' 처럼 차례대로만 적어도 돼요.
function parseKey(t){ t = String(t || '').replace(/[①②③④⑤⑥⑦⑧⑨]/g, c => '①②③④⑤⑥⑦⑧⑨'.indexOf(c) + 1).trim(); if (!t) return null;
  const pairs = [...t.matchAll(/(\d+)\s*(?:번)?\s*[-.):=]\s*([^\s,/]+)/g)];
  if (pairs.length >= 2){ const k = []; pairs.forEach(m => { const n = +m[1]; if (n >= 1 && n <= 200) k[n-1] = m[2]; }); return Array.from(k, v => v ?? ''); }
  const seq = t.split(/[\s,/]+/).filter(Boolean); return seq.length >= 2 ? seq.slice(0, 200) : null; }
function wrongStats(hws){ const out = []; hws.forEach(h => { const ks = D.hwc.filter(k => k.homework_id === h.id && k.wrong); if (ks.length < 2) return; const c = {};
    ks.forEach(k => k.wrong.forEach(n => c[n] = (c[n] || 0) + 1)); Object.entries(c).forEach(([n, m]) => out.push({ h, n: +n, m, of: ks.length })); });
  return out.sort((a, b) => b.m / b.of - a.m / a.of || b.m - a.m); }
const chk = (hid, sid) => D.hwc.find(k => k.homework_id === hid && k.student_id === sid);
function unitRates(sid){ const m = {}; D.hwc.filter(k => k.student_id === sid && k.wrong).forEach(k => { const h = D.hw.find(x => x.id === k.homework_id); if (!h?.unit || !h.items) return; const u = m[h.unit] ||= { ok: 0, all: 0 }; u.ok += h.items - k.wrong.length; u.all += h.items; }); return Object.entries(m).map(([unit, v]) => ({ unit, rate: Math.round(v.ok / v.all * 100) })).sort((a, b) => a.rate - b.rate); }
function hkView(){
  if (D.hw === null) return `<h2>숙제장</h2>${empty('숙제장을 쓰려면 Supabase SQL Editor 에서 supabase/03_homework.sql 을 한 번 실행해 주세요.')}`;
  if (!D.hw.some(h => h.id === curHw)) curHw = D.hw[0]?.id ?? null;
  const h = D.hw.find(x => x.id === curHw), used = [...new Set([...D.hw.map(x => x.unit).filter(Boolean), ...UNITS])];
  const form = `<form class="panel" id="hkf"><h3>숙제 내기</h3><p class="meta">수업 끝날 때 한 줄만 적어 두세요. 마감은 다음 수업 날로 들어가 있어요.</p>
    <label for="hkw">무슨 숙제</label><input id="hkw" placeholder="예: 개념서 32~35쪽 1~20번" maxlength="300">
    <label for="hku">단원 (고르거나 적기)</label><input id="hku" list="hkul" placeholder="예: 화학 결합"><datalist id="hkul">${used.map(u => `<option value="${esc(u)}">`).join('')}</datalist>
    <label for="hkn">문항 수 (틀린 번호로 정답률을 내려면)</label><input id="hkn" type="number" min="1" max="200" inputmode="numeric" placeholder="예: 20">
    <label for="hkd">마감</label><input id="hkd" type="date" value="${nextLesson()}">
    <label for="hka">정답 사진 (교재 해설을 찍으면 정답 글을 AI가 채워요)</label><input id="hka" type="file" accept="image/*,.pdf">
    <label for="hkt">정답 글 (선택)</label><textarea id="hkt" rows="2" placeholder="예: 1-③ 2-① 3-④ 또는 3 1 4 2"></textarea>
    <p class="meta">정답 글을 넣으면 학생이 자기 답을 넣는 순간 번호별 O/X가 나오고 틀린 번호가 저절로 쌓여요. 정답은 학생이 채점하거나 푼 사진을 낸 뒤에만 보여요.</p>
    <div><button class="pri" type="submit">${esc(C.name)}에 숙제 내기</button></div></form>`;
  const chips = D.hw.slice(0, 8).map(x => `<button type="button" class="chip" data-act="hkpick" data-id="${x.id}"${x.id === curHw ? ' aria-pressed="true"' : ''}>${kdate(x.given_on)} ${esc(x.what.slice(0, 14))}${x.what.length > 14 ? '…' : ''}${x.by_student ? ' · 학생이 적음' : ''}</button>`).join('');
  const rows = h ? D.students.map(st => { const k = chk(h.id, st.id); const cur = k?.status;
    return `<div class="hkrow"><b>${esc(st.name)}</b><div class="seg" role="group" aria-label="${esc(st.name)} 숙제">${Object.entries(ST).map(([v, [nm, c]]) => `<button type="button" class="${c}" data-act="hkset" data-sid="${st.id}" data-v="${v}" aria-pressed="${cur === v}">${nm}</button>`).join('')}</div>
      <span class="meta">${k?.photo ? `<button type="button" class="ghost" data-act="view" data-path="${esc(k.photo)}" style="min-height:36px;padding:0 10px">사진</button> ` : ''}${k?.answers ? `<button type="button" class="ghost" data-act="hkregrade" data-sid="${st.id}" style="min-height:36px;padding:0 10px" title="잘못 읽었을 때">다시 채점 허용</button> ` : ''}${k?.self && cur && !k?.answers ? '학생 표시' : ''}</span>
      <input class="hkwr" data-sid="${st.id}" value="${esc((k?.wrong || []).join(' '))}" placeholder="틀린 번호 3 7 12" inputmode="numeric" aria-label="${esc(st.name)} 틀린 번호"></div>`; }).join('') : '';
  const check = h ? `<div class="item hot"><div class="row" style="justify-content:space-between"><h3>${esc(h.what)}</h3>${h.by_student ? `<span class="tag">${esc(name(h.by_student))} 학생이 적음</span>` : ''}</div>
      <p class="meta">${kdate(h.given_on)}에 냄${h.due ? ' · 마감 ' + kdate(h.due) : ''}${h.unit ? ' · ' + esc(h.unit) : ''}${h.items ? ' · ' + h.items + '문항' : ''}</p>
      <div class="row"><button type="button" class="acc" data-act="hkall">아직 안 누른 학생 모두 다 함</button>${h.by_student ? '<button type="button" data-act="hkok">맞는 숙제예요</button>' : ''}<button type="button" class="ghost" data-act="hkdel">이 숙제 지우기</button></div>
      <div class="row"><span class="meta">${h.answer_path || h.answer_text ? '정답 올라가 있음' : '정답 아직 없음'}</span>${h.answer_path ? `<a href="${esc(sb.storage.from('answers').getPublicUrl(h.answer_path).data.publicUrl)}" target="_blank" rel="noopener">정답 사진 보기</a>` : ''}<label for="hka2" class="meta" style="font-weight:700">정답 사진 ${h.answer_path ? '바꾸기' : '올리기'}</label><input id="hka2" type="file" accept="image/*,.pdf" style="max-width:16em"><button type="button" data-act="hkans">올리기</button></div>
      <p class="meta">안 한 학생만 골라 누르면 돼요. 틀린 번호는 학생이 직접 적게 해도 되고, 칸에 적고 나가면 저장돼요.</p>
      ${(() => { const w = wrongStats([h]).slice(0, 8); return w.length ? `<p class="meta"><b>많이 틀린 번호:</b> ${w.map(x => `${x.n}번(${x.m}/${x.of}명)`).join(', ')}</p>` : ''; })()}
      <div class="row"><label for="hkt2" class="meta" style="font-weight:700">정답 글${h.answer_key ? ` (${h.answer_key.filter(Boolean).length}문항 들어 있음)` : ''}</label><input id="hkt2" value="${esc(h.answer_text || '')}" placeholder="1-③ 2-① 또는 3 1 4 2" style="flex:1;min-width:12em"><button type="button" data-act="hkkey">정답 글 저장</button></div>
      <div class="row"><label for="hkx" class="meta" style="font-weight:700">학생 사진으로 채점해 보기 (기록 안 함)</label><input id="hkx" type="file" accept="image/*" multiple style="max-width:16em"><button type="button" data-act="hktry">읽어 보기</button></div><div id="hkxr"></div>
      <div class="hklist">${rows || empty('학생 명단을 먼저 넣어 주세요.')}</div></div>` : empty('아직 낸 숙제가 없어요. 오른쪽에 한 줄 적어 보세요.');
  const recent = D.hw.slice(0, 8).reverse(), sym = { done: '○', part: '△', none: '✕' };
  const table = recent.length ? `<h2 style="margin-top:32px">학생별 기록</h2><div class="scroll"><table><thead><tr><th>학생</th>${recent.map(x => `<th class="c" title="${esc(x.what)}">${+x.given_on.slice(5,7)}/${+x.given_on.slice(8)}</th>`).join('')}<th class="c">해 온 비율</th><th>약한 단원</th></tr></thead><tbody>${D.students.map(st => {
      const ks = D.hw.map(x => chk(x.id, st.id)).filter(k => k?.status), r = ks.length ? Math.round(ks.filter(k => k.status !== 'none').length / ks.length * 100) + '%' : '-', w = unitRates(st.id)[0];
      return `<tr><td>${esc(st.name)}</td>${recent.map(x => { const k = chk(x.id, st.id); return `<td class="c">${k?.status ? sym[k.status] : '<span class="meta">-</span>'}${k?.wrong?.length ? `<span class="meta"> ${k.wrong.length}틀</span>` : ''}</td>`; }).join('')}<td class="c">${r}</td><td>${w ? `${esc(w.unit)} ${w.rate}%` : '<span class="meta">-</span>'}</td></tr>`; }).join('')}</tbody></table></div>
    <p class="note">○ 다 함, △ 일부, ✕ 안 함. 약한 단원은 단원과 문항 수를 적은 숙제의 틀린 번호로 계산해요.</p>
    ${(() => { const w = wrongStats(D.hw).filter(x => x.m / x.of >= 0.4).slice(0, 15); return w.length ? `<h2 style="margin-top:32px">자주 틀리는 문항</h2><div class="scroll"><table><thead><tr><th>숙제</th><th class="c">번호</th><th class="c">틀린 학생</th><th>단원</th></tr></thead><tbody>${w.map(x => `<tr><td>${kdate(x.h.given_on)} ${esc(x.h.what)}</td><td class="c">${x.n}번</td><td class="c">${x.m} / ${x.of}명</td><td>${esc(x.h.unit || '-')}</td></tr>`).join('')}</tbody></table></div><p class="note">틀린 번호가 두 명 이상 쌓인 숙제에서, 40% 넘게 틀린 문항만 모았어요. 다음 수업에서 다시 짚어 주면 좋아요.</p>` : ''; })()}` : '';
  return `<div class="split"><div><h2>숙제 검사</h2><div class="row" style="margin-bottom:12px">${chips}</div>${check}</div>${form}</div>${table}`;
}

const V = {
  hk: hkView,
  at: () => {
    const days = [...new Set(D.att.map(a => a.day))].sort().slice(-8); const today = todayKST(); if (!days.includes(today)) days.push(today);
    const cell = (sid, d) => { const a = D.att.find(x => x.student_id === sid && x.day === d); return a ? `<span class="att ${a.status}" title="${mark[a.status]}" aria-label="${mark[a.status]}"></span>` : '<span class="meta">-</span>'; };
    const rate = sid => { const r = D.att.filter(a => a.student_id === sid); return r.length ? Math.round(r.filter(a => a.status !== 'x').length / r.length * 100) + '%' : '-'; };
    return `<h2>출결표</h2>${D.students.length ? `<div class="scroll"><table><thead><tr><th>학생</th>${days.map(d => `<th class="c">${+d.slice(5,7)}/${+d.slice(8)}</th>`).join('')}<th class="c">출석률</th></tr></thead><tbody>${D.students.map(s => `<tr><td>${esc(s.name)}</td>${days.map(d => `<td class="c">${cell(s.id, d)}</td>`).join('')}<td class="c">${rate(s.id)}</td></tr>`).join('')}</tbody></table></div>
      <p class="note">초록은 출석, 노랑은 지각, 주황은 결석이에요. ${todayStart() ? `오늘 ${esc(C.name)} 수업은 ${esc(todayStart())} 시작이라 10분 뒤부터 누르면 지각이 돼요.` : `오늘은 ${esc(C.name)} 수업이 없는 날이에요.`} 학생별로 시간을 따로 정한 경우엔 그 시간을 따라요.</p>
      <div class="row"><button class="acc" type="button" data-act="close">오늘 출석 안 한 학생 결석 처리</button></div>` : empty('학생 명단을 먼저 넣어 주세요. "학생·반 설정"에서 할 수 있어요.')}`;
  },
  hw: () => { const hw = D.videos.filter(v => v.kind === 'homework');
    if (!hw.length) return `<h2>과제 제출 현황</h2>${empty('올린 과제가 없어요. "영상·자료 올리기"에서 과제 영상을 올려 보세요.')}`;
    return `<h2>과제 제출 현황</h2><div class="scroll"><table><thead><tr><th>학생</th>${hw.map(h => `<th>${esc(h.title)}<br><span class="meta">마감 ${kdate(h.due)}</span></th>`).join('')}</tr></thead><tbody>${D.students.map(s => `<tr><td>${esc(s.name)}</td>${hw.map(h => { const b = D.subs.find(x => x.student_id === s.id && x.video_id === h.id); return `<td>${b ? `<span class="tag yes">제출</span>${b.file_path ? ` <button type="button" class="ghost" data-act="view" data-path="${esc(b.file_path)}" style="min-height:36px;padding:0 10px">보기</button>` : ''}` : '<span class="tag no">미제출</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`; },
  sc: () => { const last = D.tests[D.tests.length-1];
    const bars = last ? D.students.map(s => { const r = D.scores.find(x => x.test_id === last.id && x.student_id === s.id); return r ? `<div class="br"><span>${esc(s.name)}</span><div class="track"><i style="width:${+r.score}%"></i></div><b>${esc(r.score)}</b></div>` : ''; }).join('') : '';
    return `<div class="split"><div><h2>${last ? esc(last.name) + ' 결과' : '성적'}</h2>${bars || empty('아직 넣은 점수가 없어요.')}</div>
      <form class="panel" id="sf"><h3>점수 한 번에 넣기</h3><p class="meta">엑셀에서 '이름'과 '점수' 두 칸을 복사해 붙여 넣으면 학생별 그래프가 바로 바뀌어요.</p>
      <label for="tn">시험 이름</label><input id="tn" placeholder="예: 12월 단원평가" value="${last ? esc(last.name) : ''}">
      <label for="sp">이름과 점수</label><textarea id="sp" rows="7" placeholder="김하늘	88&#10;정민재	74"></textarea><div><button class="pri" type="submit">점수 반영</button></div></form></div>`; },
  qa: () => `<h2>질문 답하기</h2>${D.questions.length ? `<div class="list">${D.questions.map(x => `<div class="item${x.answer?'':' hot'}"><h3 style="font-family:inherit;font-weight:700;font-size:17px">${esc(x.body)}</h3><p class="meta">${esc(name(x.student_id))} · ${kdate(x.created_at)}</p><label for="a${x.id}">답변</label><textarea id="a${x.id}" rows="3">${esc(x.answer || '')}</textarea><div class="row"><button class="pri" type="button" data-act="ans" data-id="${x.id}">${x.answer ? '답변 고치기' : '답변 올리기'}</button></div></div>`).join('')}</div>` : empty('아직 들어온 질문이 없어요.')}`,
  up: () => `<div class="split"><form class="panel" id="vf"><h3>수업·과제 영상 올리기</h3><p class="meta">유튜브에 '일부 공개'로 올린 뒤 링크를 붙여 넣으세요.</p>
      <label for="vk">종류</label><select id="vk"><option value="lesson">수업 영상 (복습)</option><option value="homework">과제 영상</option></select>
      <label for="vt">제목</label><input id="vt" placeholder="예: 물질의 규칙성과 결합 2강">
      <label for="vu">유튜브 링크</label><input id="vu" inputmode="url" placeholder="https://youtu.be/...">
      <label for="vn">단원 (수업 영상)</label><input id="vn" placeholder="예: 물질">
      <label for="vd">마감일 (과제)</label><input id="vd" type="date">
      <div><button class="pri" type="submit">${esc(C.name)}에 올리기</button></div></form>
    <form class="panel" id="mf"><h3>자료실 파일 올리기</h3><label for="mt">제목</label><input id="mt" placeholder="예: 2강 판서 정리">
      <label for="mk">종류</label><select id="mk"><option>수업 자료</option><option>연습지</option><option>시험 대비</option></select>
      <label for="mfile">파일</label><input id="mfile" type="file">
      <label style="font-weight:500"><input id="mall" type="checkbox" style="width:auto;min-height:0"> 모든 반에 보이기</label>
      <div><button class="pri" type="submit">올리기</button></div></form></div>
    <h2 style="margin-top:32px">올린 영상</h2>${D.videos.length ? `<div class="list">${D.videos.map(v => `<div class="item"><div class="row" style="justify-content:space-between"><b>${esc(v.title)}</b><span class="tag">${v.kind === 'lesson' ? '수업' : '과제'}</span></div><p class="meta">${kdate(v.created_at)}${ytId(v.youtube) ? '' : ' · 링크를 확인하세요'}</p><div class="row"><button class="ghost" type="button" data-act="delv" data-id="${v.id}">지우기</button></div></div>`).join('')}</div>` : empty('아직 올린 영상이 없어요.')}`,
  st: () => `<div class="split"><form class="panel" id="nf"><h3>학생 넣기</h3><p class="meta">이름을 한 줄에 한 명씩 붙여 넣으세요. 이미 있는 이름은 건너뛰어요.</p><label for="nl">${esc(C.name)} 학생 이름</label><textarea id="nl" rows="7"></textarea><div><button class="pri" type="submit">명단에 넣기</button></div></form>
    <div style="display:grid;gap:16px">${classPanel()}<form class="panel" id="pf"><h3>${esc(C.name)} 비밀번호 바꾸기</h3><label for="np">새 비밀번호</label><input id="np" inputmode="numeric" autocomplete="off"><div><button class="pri" type="submit">바꾸기</button></div></form>
</div></div>
    <h2 style="margin-top:32px">수업 시간표</h2><div class="sched3"><form class="panel" id="tf"><h3>${esc(C.name)} 요일별 수업 시간</h3><p class="meta">수업하는 요일에 체크하고 시작 시간을 넣으세요. 시간표가 바뀌면 여기서 고치면 되고, 지난 출석 기록은 그대로 남아요.</p>${weekForm('c', C.schedule, C.name)}<div><button class="pri" type="submit">시간표 저장</button></div></form>
    <form class="panel" id="yf"><h3>다음 시간표 미리 넣기</h3><p class="meta">방학이나 새 학기처럼 시간표가 통째로 바뀔 때 써요. 시작 날짜가 되면 저절로 바뀌어요.${C.next_from ? ` 지금 ${kdate(C.next_from)}부터 바뀔 시간표가 들어 있어요: ${esc(sched(C.next_schedule))}` : ''}</p>
      <label for="yd">바뀌는 날짜</label><input id="yd" type="date" value="${esc(C.next_from || '')}">${weekForm('n', C.next_schedule || C.schedule, '다음')}
      <div class="row"><button class="pri" type="submit">다음 시간표 저장</button>${C.next_from ? '<button class="ghost" type="button" data-act="delnext">미리 넣은 것 지우기</button>' : ''}</div></form>
    <form class="panel" id="xf"><h3>그날만 바꾸기</h3><p class="meta">보강, 시간 변경, 휴강처럼 하루만 다를 때 써요.</p><label for="xd">날짜</label><input id="xd" type="date" value="${todayKST()}" min="${todayKST()}">
      <label for="xt">시작 시간 (휴강이면 비워 두기)</label><input id="xt" type="time"><div><button class="pri" type="submit">그날만 바꾸기</button></div>
      ${D.changes.length ? `<div class="list" style="margin-top:12px">${D.changes.map(x => `<div class="row" style="justify-content:space-between"><span>${kdate(x.day)} · ${x.start ? String(x.start).slice(0,5) + ' 시작' : '휴강'}</span><button class="ghost" type="button" data-act="delx" data-day="${x.day}">취소</button></div>`).join('')}</div>` : ''}</form></div>
    <h2 style="margin-top:32px">명단 (${D.students.length}명)</h2>${D.all.length ? `<div class="list">${D.all.map(s => `<div class="item"><div class="row" style="justify-content:space-between"><b>${esc(s.name)}</b><button class="ghost" type="button" data-act="toggle" data-id="${s.id}">${s.active ? '그만둠으로 바꾸기' : '다시 다님'}</button></div>
      <details><summary class="meta">${s.schedule ? '따로: ' + esc(sched(s.schedule)) : '반 시간표대로'} · 바꾸기</summary>${weekForm('s' + s.id, s.schedule || C.schedule, s.name)}<div class="row"><button class="pri" type="button" data-act="ssave" data-id="${s.id}">이 학생만 저장</button>${s.schedule ? `<button class="ghost" type="button" data-act="sreset" data-id="${s.id}">반 시간표 따르기</button>` : ''}</div></details></div>`).join('')}</div>` : empty('아직 학생이 없어요.')}`
};

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || $('app').hidden) return;
  const a = b.dataset.act, id = +b.dataset.id; b.disabled = true;
  try {
    if (a === 'hkpick'){ curHw = id; render(); return; }
    if (a === 'hkset'){ const sid = +b.dataset.sid; await q(sb.from('hw_checks').upsert({ homework_id: curHw, student_id: sid, status: b.dataset.v, self: false, at: new Date().toISOString() }, { onConflict: 'homework_id,student_id' }));
      const k = chk(curHw, sid); if (k){ k.status = b.dataset.v; k.self = false; } else D.hwc.push({ homework_id: curHw, student_id: sid, status: b.dataset.v, self: false, wrong: null, wrong_self: true }); render(); return; }
    if (a === 'hkall'){ const rows = D.students.filter(st => { const k = chk(curHw, st.id); return !k || k.self || !k.status; }).map(st => ({ homework_id: curHw, student_id: st.id, status: chk(curHw, st.id)?.status || 'done', self: false }));
      if (rows.length) await q(sb.from('hw_checks').upsert(rows, { onConflict: 'homework_id,student_id' })); toast(`${rows.length}명을 기록했어요`); }
    if (a === 'hkans'){ const f = $('hka2').files[0], p = await upAnswer(f); if (!p){ toast('정답 사진을 먼저 골라 주세요'); return; } const h = D.hw.find(x => x.id === curHw), up = { answer_path: p };
      if (!h.answer_key){ toast('정답 사진을 읽는 중이에요…'); const t = await readKey(f, h.what), key = parseKey(t); if (key){ up.answer_text = t; up.answer_key = key; up.items = h.items || key.filter(Boolean).length; } }
      await q(sb.from('homeworks').update(up).eq('id', curHw)); toast(up.answer_key ? `정답 ${up.answer_key.filter(Boolean).length}문항을 읽어 넣었어요. 맞는지 한 번 봐 주세요` : '정답 사진을 올렸어요'); }
    if (a === 'cname'){ const v = document.querySelector(`[data-cn="${id}"]`).value.trim(); if (!v){ toast('반 이름을 적어 주세요'); return; } await q(sb.from('classes').update({ name: v }).eq('id', id)); await loadClasses(); C = classes.find(c => c.id === C.id); fillClassSelect(); toast('반 이름을 바꿨어요'); }
    if (a === 'cact'){ const c = classes.find(x => x.id === id); await q(sb.from('classes').update({ active: !c.active }).eq('id', id)); await loadClasses(); C = classes.find(x => x.id === C.id); fillClassSelect(); toast(c.active ? '반을 닫았어요. 학생 첫 화면에서 사라져요' : '반을 다시 열었어요'); }
    if (a === 'hktry'){ const fs = [...$('hkx').files].slice(0, 4); if (!fs.length){ toast('푼 페이지 사진을 골라 주세요'); return; } const h = D.hw.find(x => x.id === curHw), key = h.answer_key || [];
      $('hkxr').innerHTML = '<p class="meta">읽는 중이에요…</p>'; const { data } = await sb.auth.getSession();
      const r = await fetch('/api/read-answers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jwt: data.session?.access_token, n: key.length || h.items || 30, images: await Promise.all(fs.map(shrinkImg)) }) });
      const d = await r.json().catch(() => ({})); if (!r.ok){ $('hkxr').innerHTML = `<p class="err">읽지 못했어요 (${esc(d.error || r.status)})</p>`; return; }
      const nz = v => String(v ?? '').replace(/[①②③④⑤]/g, c => '①②③④⑤'.indexOf(c) + 1).replace(/\s|번/g, '').toLowerCase();
      $('hkxr').innerHTML = `<div class="ox">${d.answers.map((v, i) => { if (!v && !key[i]) return ''; const has = !!nz(key[i]), ok = has && nz(v) === nz(key[i]); return `<span class="${has ? (ok ? 'o' : 'x') : ''}">${i+1}<b>${has ? (ok ? 'O' : 'X') : '?'}</b><small>읽음 ${esc(v || '-')}${has ? ' / 정답 ' + esc(key[i]) : ''}</small></span>`; }).join('')}</div><p class="meta">AI가 읽은 답이에요. 기록은 남지 않아요.</p>`; return; }
    if (a === 'hkregrade'){ const sid = +b.dataset.sid; await q(sb.from('hw_checks').update({ answers: null, wrong: null, wrong_self: true }).eq('homework_id', curHw).eq('student_id', sid)); toast(`${name(sid)} 학생이 다시 채점할 수 있어요`); }
    if (a === 'hkkey'){ const t = $('hkt2').value.trim(), key = parseKey(t), h = D.hw.find(x => x.id === curHw);
      if (t && !key){ toast('정답을 두 개 이상, 띄어서 적어 주세요'); return; }
      await q(sb.from('homeworks').update({ answer_text: t || null, answer_key: key, items: key ? (h.items || key.filter(Boolean).length) : h.items }).eq('id', curHw)); toast(key ? `정답 ${key.filter(Boolean).length}문항을 저장했어요` : '정답 글을 지웠어요'); }
    if (a === 'hkok'){ await q(sb.from('homeworks').update({ by_student: null }).eq('id', curHw)); toast('선생님 숙제로 바꿨어요'); }
    if (a === 'hkdel'){ if (!confirm('이 숙제와 검사 기록을 지울까요?')) return; await q(sb.from('homeworks').delete().eq('id', curHw)); curHw = null; toast('지웠어요'); }
    if (a === 'close'){ const { data, error } = await sb.rpc('teacher_close_attendance', { p_class: C.name }); if (error) throw error; toast(`${data}명을 결석으로 기록했어요`); }
    if (a === 'view'){ const { data, error } = await sb.storage.from('submissions').createSignedUrl(b.dataset.path, 600); if (error) throw error; window.open(data.signedUrl, '_blank', 'noopener'); return; }
    if (a === 'ans'){ const v = $('a' + id).value.trim(); if (!v){ toast('답변을 적어 주세요'); return; } await q(sb.from('questions').update({ answer: v, answered_at: new Date().toISOString() }).eq('id', id)); toast('답변을 올렸어요'); }
    if (a === 'delv'){ await q(sb.from('videos').delete().eq('id', id)); toast('지웠어요'); }
    if (a === 'ssave'){ await q(sb.from('students').update({ schedule: readWeek('s' + id) }).eq('id', id)); toast('이 학생 시간표를 저장했어요'); }
    if (a === 'sreset'){ await q(sb.from('students').update({ schedule: null }).eq('id', id)); toast('반 시간표를 따르게 했어요'); }
    if (a === 'delnext'){ await q(sb.from('classes').update({ next_schedule: null, next_from: null }).eq('id', C.id)); C.next_schedule = C.next_from = null; toast('지웠어요'); }
    if (a === 'delx'){ await q(sb.from('day_changes').delete().eq('class_id', C.id).eq('day', b.dataset.day)); toast('취소했어요'); }
    if (a === 'toggle'){ const s = D.all.find(x => x.id === id); await q(sb.from('students').update({ active: !s.active }).eq('id', id)); toast('바꿨어요'); }
    await load();
  } catch(err){ toast('저장하지 못했어요. 다시 눌러 주세요.'); console.error(err); }
  finally { b.disabled = false; }
});

document.addEventListener('change', async e => {
  const el = e.target.closest('.hkwr'); if (!el || $('app').hidden) return;
  const sid = +el.dataset.sid, h = D.hw.find(x => x.id === curHw), nums = parseNums(el.value), k = chk(curHw, sid);
  try {
    await q(sb.from('hw_checks').upsert({ homework_id: curHw, student_id: sid, status: k?.status || 'done', self: k ? k.self : false, wrong: nums, wrong_self: false }, { onConflict: 'homework_id,student_id' }));
    if (k){ k.wrong = nums; k.wrong_self = false; k.status ||= 'done'; } else D.hwc.push({ homework_id: curHw, student_id: sid, status: 'done', self: false, wrong: nums, wrong_self: false });
    el.value = nums.join(' '); toast(`${name(sid)} 틀린 번호 ${nums.length}개 저장`);
  } catch(err){ toast('저장하지 못했어요. 다시 적어 주세요.'); console.error(err); }
});

document.addEventListener('submit', async e => {
  const f = e.target.id; if (!['cf','hkf','sf','vf','mf','nf','pf','tf','xf','yf'].includes(f)) return; e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    if (f === 'cf'){ const nm = $('cn').value.trim(), pw = $('cp').value.trim(); if (!nm || pw.length < 4){ toast('반 이름과 4자리 이상 비밀번호를 적어 주세요'); return; }
      const { error } = await sb.rpc('teacher_add_class', { p_name: nm, p_pw: pw }); if (error) throw error; await loadClasses(); fillClassSelect(); toast(`${nm}을 만들었어요. 위에서 반을 바꿔 학생을 넣으세요`); }
    if (f === 'hkf'){
      const what = $('hkw').value.trim(); if (!what){ toast('무슨 숙제인지 한 줄 적어 주세요'); return; }
      const n = parseInt($('hkn').value, 10);
      const af = $('hka').files[0], answer_path = await upAnswer(af);
      let answer_text = $('hkt').value.trim() || null; if (!answer_text && af){ toast('정답 사진을 읽는 중이에요…'); answer_text = await readKey(af, what); }
      const row = { class_id: C.id, what, unit: $('hku').value.trim() || null, items: n >= 1 && n <= 200 ? n : null, due: $('hkd').value || null };
      if (answer_path) row.answer_path = answer_path; if (answer_text){ row.answer_text = answer_text; const key = parseKey(answer_text); if (key){ row.answer_key = key; row.items ||= key.filter(Boolean).length; } }
      const r = await q(sb.from('homeworks').insert(row).select());
      curHw = r[0].id; toast(row.answer_key ? `숙제를 냈어요. 정답 ${row.answer_key.filter(Boolean).length}문항이 들어갔어요. 맞는지 한 번 봐 주세요` : '숙제를 냈어요. 학생 화면에 바로 보여요');
    }
    if (f === 'sf'){
      const tn = $('tn').value.trim(); if (!tn){ toast('시험 이름을 적어 주세요'); return; }
      const t = (await q(sb.from('tests').upsert({ class_id: C.id, name: tn }, { onConflict: 'class_id,name' }).select()))[0];
      const rows = [], miss = [];
      $('sp').value.split('\n').forEach(l => { const m = l.trim().match(/^(.+?)[\s,\t]+(\d+(?:\.\d+)?)$/); if (!m) return; const s = D.all.find(x => x.name === m[1].trim()); if (s) rows.push({ test_id: t.id, student_id: s.id, score: Math.min(100, +m[2]) }); else miss.push(m[1].trim()); });
      if (rows.length) await q(sb.from('scores').upsert(rows, { onConflict: 'test_id,student_id' }));
      toast(`${rows.length}명 반영${miss.length ? ', 명단에 없는 이름: ' + miss.join(', ') : ''}`);
    }
    if (f === 'vf'){
      const kind = $('vk').value, title = $('vt').value.trim(), url = $('vu').value.trim();
      if (!title || !ytId(url)){ toast('제목과 유튜브 링크를 확인해 주세요'); return; }
      await q(sb.from('videos').insert({ class_id: C.id, kind, title, youtube: url, unit: $('vn').value.trim() || null, due: kind === 'homework' ? ($('vd').value || null) : null }));
      toast(`${C.name}에 올렸어요`);
    }
    if (f === 'mf'){
      const file = $('mfile').files[0], title = $('mt').value.trim() || file?.name; if (!file){ toast('올릴 파일을 골라 주세요'); return; }
      const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g,''); const path = `${C.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await sb.storage.from('materials').upload(path, file, { contentType: file.type || undefined }); if (error) throw error;
      await q(sb.from('materials').insert({ class_id: $('mall').checked ? null : C.id, title, kind: $('mk').value, file_path: path, size_bytes: file.size }));
      toast('자료실에 올렸어요');
    }
    if (f === 'nf'){
      const names = [...new Set($('nl').value.split('\n').map(s => s.trim()).filter(Boolean))].filter(n => !D.all.some(s => s.name === n));
      if (names.length) await q(sb.from('students').insert(names.map(n => ({ class_id: C.id, name: n }))));
      toast(`${names.length}명을 넣었어요`);
    }
    if (f === 'pf'){ const p = $('np').value.trim(); if (p.length < 4){ toast('비밀번호는 4자리 이상으로 해 주세요'); return; } const { error } = await sb.rpc('teacher_set_class_pw', { p_class: C.name, p_pw: p }); if (error) throw error; toast('비밀번호를 바꿨어요. 학생들에게 알려 주세요'); }
    if (f === 'tf'){ const w = readWeek('c'); await q(sb.from('classes').update({ schedule: w }).eq('id', C.id)); C.schedule = w; toast('시간표를 저장했어요'); }
    if (f === 'yf'){ const d = $('yd').value; if (!d){ toast('바뀌는 날짜를 골라 주세요'); return; } const w = readWeek('n'); await q(sb.from('classes').update({ next_schedule: w, next_from: d }).eq('id', C.id)); C.next_schedule = w; C.next_from = d; toast(`${kdate(d)}부터 바뀌게 저장했어요`); }
    if (f === 'xf'){ const d = $('xd').value; if (!d){ toast('날짜를 골라 주세요'); return; } await q(sb.from('day_changes').upsert({ class_id: C.id, day: d, start: $('xt').value || null }, { onConflict: 'class_id,day' })); toast($('xt').value ? '그날 시간을 바꿨어요' : '그날을 휴강으로 했어요'); }
    await load();
  } catch(err){ toast('저장하지 못했어요. 다시 눌러 주세요.'); console.error(err); }
  finally { btn.disabled = false; }
});

if (!DEMO) { const { data } = await sb.auth.getSession(); if (data.session) start(); }
