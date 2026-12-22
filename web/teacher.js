import { DEMO, sb, uid, esc, kdate, todayKST, ytId, toast, shrinkAll, hwItems } from './api.js';
import { tabHTML, keepTab } from './ui.js';
import { keyOf } from './range.js';
import { bind, loadExtra, codePanel, micRow, rpView, rpAfter } from './report.js';
import { wrView } from './wrong.js';
import { noticePanel } from './notice.js';
import { bindPlan, dayPanel, watchPanel, examEve } from './plan.js';
import { bindFamily, famRow } from './family.js';
import { dayEnd } from './dayend.js';
import { claim, tokenIn, adminPanel, bindAdmin } from './adminlink.js';

const $ = id => document.getElementById(id);
// 주소로 반과 화면을 바로 열기: /teacher?c=반번호&t=hk
const Q0 = new URLSearchParams(location.search);
let classes = [], C = null, tab = /^(at|rp|hk|wr|bk|sc|qa|up|st)$/.test(Q0.get('t')) ? Q0.get('t') : Q0.get('t') === 'hw' ? 'hk' : 'at', D = {};

if (DEMO) { $('lerr').textContent = '아직 데이터베이스가 연결되지 않았어요. config.js 에 Supabase 정보를 넣으면 쓸 수 있어요.'; document.querySelectorAll('#lform button').forEach(b => b.disabled = true); }

// 비밀번호 힌트. 선생님 이메일로 잠가 둬서, 이메일을 맞게 적었을 때만 풀려요
const HINT = '16OgxEclaE/X0frPXin0B0CLh3LqEcoRYhpkENWSC3d9mql3IyVh+Z+INEF2u+KFQA8=';
async function hint(){
  try {
    const raw = Uint8Array.from(atob(HINT), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('teacher-hint:' + $('em').value.trim().toLowerCase())), 'AES-GCM', false, ['decrypt']);
    return ' 힌트: ' + new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12)));
  } catch { return ''; }
}
$('lform').addEventListener('submit', async e => {
  e.preventDefault(); $('lerr').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('em').value.trim(), password: $('pw').value });
  if (error) { $('lerr').textContent = error.code === 'invalid_credentials' ? '이메일이나 비밀번호가 맞지 않아요.' + await hint() : '지금 로그인 서버에 연결하지 못했어요. 비밀번호 문제는 아니에요. 잠시 뒤 다시 눌러 주세요.'; return; }
  start();
});
$('forgot').addEventListener('click', async e => {
  const email = $('em').value.trim(), btn = e.currentTarget;
  if (!email) { $('lerr').textContent = '이메일을 먼저 적고 눌러 주세요.'; $('em').focus(); return; }
  btn.disabled = true;
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/reset' });
  btn.disabled = false;
  $('lerr').textContent = error ? '메일을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.' : '메일을 보냈어요. 메일에 있는 링크를 누르면 새 비밀번호를 정할 수 있어요.';
});
let outArm = 0;   // 실수로 눌러 로그아웃되지 않게 두 번 눌러야 나감
$('out').addEventListener('click', async () => {
  if (Date.now() - outArm > 4000){ outArm = Date.now(); const { data } = await sb.auth.getSession(); toast(data.session?.user?.is_anonymous ? '나가면 관리자 링크를 다시 열어야 들어와요. 나가려면 한 번 더 누르세요' : '이 휴대폰에서 로그아웃하려면 한 번 더 누르세요'); return; }
  await sb.auth.signOut(); $('app').hidden = true; $('gate').hidden = false; });

async function start(){
  const { data: ok, error: te } = await sb.rpc('is_teacher');
  if (te) { $('gate').hidden = false; $('lerr').innerHTML = '인터넷 연결을 확인해 주세요. 로그인은 그대로예요. <button type="button" id="retry">다시 시도</button>'; $('retry').onclick = start; return; }   // 잠깐 끊겨도 로그아웃하지 않음
  if (ok === false) { const { data: s } = await sb.auth.getSession(); $('gate').hidden = false; $('app').hidden = true;
    $('lerr').textContent = s.session?.user?.is_anonymous ? '관리자 링크가 꺼졌거나 새로 바뀌었어요. 원장님께 새 링크를 받아 주세요.' : '로그인은 됐지만 선생님으로 등록된 계정이 아니에요. 안내서의 "선생님 계정 등록"을 해 주세요.'; await sb.auth.signOut(); return; }
  await sb.rpc('teacher_roll_schedule');
  await loadClasses(); C = classes.find(c => c.id === +Q0.get('c')) || classes.find(c => c.name === '통합과학1' && c.active !== false) || classes.find(c => c.active !== false) || classes[0];
  if (!C) { $('lerr').innerHTML = '반 목록을 읽지 못했어요. 인터넷 연결을 확인해 주세요. <button type="button" id="retry">다시 시도</button>'; $('retry').onclick = start; return; }
  fillClassSelect();
  $('gate').hidden = true; $('app').hidden = false; await load();
  examEve().catch(() => {});
}
async function loadClasses(){
  for (const cols of ['id,name,schedule,next_schedule,next_from,active,join_key', 'id,name,schedule,next_schedule,next_from,active', 'id,name,schedule,next_schedule,next_from', 'id,name']){   // SQL 실행 전이어도 열리게
    const { data, error } = await sb.from('classes').select(cols).order('sort'); if (!error){ classes = data || []; return; } }
  classes = [];
}
function fillClassSelect(){ $('cls').innerHTML = classes.map(c => `<option value="${c.id}"${c.id===C?.id?' selected':''}>${esc(c.name)}${c.active === false ? ' (닫음)' : ''}</option>`).join(''); }
$('cls').addEventListener('change', async () => { C = classes.find(c => c.id === +$('cls').value); await load(); });

async function q(p){ const { data, error } = await p; if (error) throw error; return data; }
let loadSeq = 0;
async function load(){
  const seq = ++loadSeq;
  try {
    const cid = C.id;
    const [students, videos, questions, tests, materials] = await Promise.all([
      sb.from('students').select('id,name,active,schedule,parent_key,school').eq('class_id', cid).order('name').then(r => r.error ? sb.from('students').select('id,name,active,schedule,parent_key').eq('class_id', cid).order('name') : r).then(r => r.error ? sb.from('students').select('id,name,active,schedule').eq('class_id', cid).order('name') : r).then(r => r.error ? q(sb.from('students').select('id,name,active').eq('class_id', cid).order('name')) : r.data),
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
    let books = null, pgr = [];   // 04_answer_bank.sql 실행 전이면 null
    { const r = await sb.from('books').select('id,title,pdf_path,pages,done_to,ctx,created_at,answer_bank(count)').order('created_at', { ascending: false });
      if (!r.error){ books = r.data.map(b => ({ ...b, n: b.answer_bank?.[0]?.count || 0 })); if (ids.length) pgr = (await sb.from('photo_grades').select('*').in('student_id', ids).order('at', { ascending: false }).limit(2000)).data || []; } }
    const changes = (await sb.from('day_changes').select('*').eq('class_id', cid).gte('day', todayKST()).order('day')).data || [];
    const X = await loadExtra(cid, ids).catch(() => ({ ready: false }));
    const pins = await sb.from('students').select('id,pin_hash').eq('class_id', cid);   // 18번 SQL 전이면 그냥 건너뛰어요
    if (!pins.error) students.forEach(s => { const p = pins.data.find(x => x.id === s.id); s.pin = !!p?.pin_hash; });
    if (seq !== loadSeq) return;   // 그사이 다른 반을 골랐으면 이 결과는 버려요
    D = { X, hw, hwc, books, pgr, changes, students: students.filter(s => s.active), all: students, videos, questions, tests, materials, att, subs, scores };
    render();
  } catch(e){ if (seq === loadSeq){ toast('불러오지 못했어요. 새로고침해 주세요.'); console.error(e); } }
}

function tabs(){ const open = D.questions.filter(x => !x.answer).length;
  const unchecked = D.hw?.length ? D.students.filter(st => !D.hwc.some(k => k.homework_id === D.hw[0].id && k.student_id === st.id && !k.self)).length : '';
  return [['at','출결','',false,'출결','calendar'],['rp','오늘 리포트','',false,'리포트','send'],['hk','숙제장', unchecked, false,'숙제장','note'],['wr','틀린 문제','',false,'오답','redo'],['bk','정답지','',false,'정답지','book'],['sc','성적','',false,'성적','chart'],['qa','질문 답하기', open || '', open>0,'질문','ask'],['up','영상·자료 올리기','',false,'올리기','upload'],['st','학생·반 설정','',false,'설정','users']]; }
function render(){
  $('hello').textContent = `${C.name} 관리`;
  const t = tabs(); $('menu').style.setProperty('--n', t.length);
  $('menu').innerHTML = tabHTML(t, tab); keepTab($('menu'));
  // 새로고침해도 보던 반·화면 그대로
  try { history.replaceState(null, '', `${location.pathname}?c=${C.id}&t=${tab}`); } catch {}
  bindPlan(C, D, render); if (tab === 'st'){ bindFamily(classes, render, load); bindAdmin(() => tab === 'st' && render()); }
  $('main').innerHTML = (tab === 'at' || tab === 'rp' ? dayEnd(C, D) : '') + (tab === 'at' ? codePanel() + watchPanel() + dayPanel() : '') + (tab === 'rp' ? noticePanel(C, classes, render) : '') + V[tab]();
  if (tab === 'st') drawQR();
  if (tab === 'rp') rpAfter();
}
$('menu').addEventListener('click', e => { const b = e.target.closest('.tab'); if (!b) return; tab = b.dataset.k; render(); window.scrollTo({ top: 0 }); });
const empty = m => `<div class="empty">${m}</div>`;
const name = id => D.all.find(s => s.id === id)?.name || '';
const mark = { o: '출석', l: '지각', x: '결석' };
const DOW = ['월','화','수','목','금','토','일'];
const sched = o => { const k = Object.keys(o || {}).sort(); return k.length ? k.map(d => `${DOW[d-1]} ${o[d]}`).join(', ') : '수업 요일 없음'; };
const weekForm = (id, o, title) => `<div class="week">${DOW.map((d, i) => { const v = (o || {})[i+1]; return `<label class="wd"><input type="checkbox" data-w="${id}" data-d="${i+1}"${v ? ' checked' : ''}><b>${d}</b><input type="time" data-wt="${id}" data-d="${i+1}" value="${esc(v || '18:00')}" aria-label="${title} ${d}요일 시작 시간"></label>`; }).join('')}</div>`;
const readWeek = id => { const o = {}; document.querySelectorAll(`[data-w="${id}"]`).forEach(c => { if (c.checked){ const t = document.querySelector(`[data-wt="${id}"][data-d="${c.dataset.d}"]`).value; if (t) o[c.dataset.d] = t; } }); return o; };
const todayStart = () => { const t = todayKST(), ch = D.changes.find(x => x.day === t); if (ch) return ch.start ? String(ch.start).slice(0,5) : null; const w = C.next_from && t >= C.next_from ? C.next_schedule : C.schedule; return (w || {})[((new Date(t + 'T00:00:00').getDay() + 6) % 7) + 1] || null; };



// ---------- 선생님 폰 알림: 밤 11시 13분에 서버가 '내일 수업 전 할 일'을 보내요 (PC 크롬이 꺼져 있어도 와요) ----------
let tpOn = null;
if ('serviceWorker' in navigator && 'PushManager' in window) navigator.serviceWorker.getRegistration('/sw.js').then(r => r?.pushManager.getSubscription()).then(s => { tpOn = !!s; if (tab === 'st') render(); }).catch(() => {});
function phonePanel(){
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent), app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ok = 'serviceWorker' in navigator && 'PushManager' in window;
  return `<div class="panel"><h3>내 폰 알림</h3><p class="meta">매일 밤 11시 13분에 결석·지각, 숙제 안 한 학생, 답이 안 달린 질문을 한 번에 알려 드려요. 이 폰에서 한 번만 켜 두세요.</p>
    ${ok ? `<div class="row"><button type="button" class="${tpOn ? 'ghost' : 'acc'}" data-act="tpush">${tpOn ? '이 폰 알림 켜져 있음 (다시 등록)' : '이 폰에서 알림 켜기'}</button></div>`
      : `<p class="meta">${ios ? '아이폰은 사파리에서 공유 > 홈 화면에 추가를 한 뒤, 그 앱을 열어서 켜 주세요.' : '이 브라우저는 알림을 지원하지 않아요.'}</p>`}
    ${ok && ios && !app ? '<p class="meta">아이폰은 홈 화면에 추가한 앱에서만 알림이 와요.</p>' : ''}</div>`;
}
async function tpushOn(){
  const ok = await Notification.requestPermission(); if (ok !== 'granted'){ toast('알림을 허용해 주세요'); return; }
  const reg = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
  const { key } = await fetch('/api/push?a=key').then(r => r.json());
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((key.length + 3) % 4)), c => c.charCodeAt(0));
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  const { error } = await sb.rpc('teacher_push_subscribe', { p_sub: sub.toJSON() });
  if (error){ toast(/function|schema/i.test(error.message) ? '아직 준비 중이에요. 잠시 뒤에 다시 눌러 주세요' : '켜지 못했어요. 다시 눌러 주세요'); return; }
  reg.showNotification('알림이 켜졌어요', { body: '매일 밤 11시 13분에 내일 수업 전 할 일을 알려 드려요.', icon: '/img/icon-192.png', tag: 'hello' }).catch(() => {});
  tpOn = true; render();
}

// ---------- 개설 강좌(반) ----------
// 18 반 링크 + QR: 학생은 이 링크로 처음 한 번 이름 고르고 자기 숫자 4개를 정해요
const joinUrl = () => `${location.origin}/?j=${C.join_key}`;
function linkPanel(){
  if (!C.join_key) return `<div class="panel"><h3>반 링크·QR</h3><p class="meta">supabase/18_class_link_pin.sql 을 한 번 실행하면 생겨요.</p></div>`;
  return `<div class="panel"><h3>${esc(C.name)} 반 링크·QR</h3><p class="meta">단톡방에 링크를 보내거나 QR을 붙여 두세요. 학생은 처음 한 번 내 이름을 고르고 나만 아는 숫자 4개를 정해요. 그다음부턴 열면 바로 자기 화면이에요. 숫자를 잊으면 아래 명단에서 '숫자 지우기'.</p>
    <div class="qrbox" id="qrb" aria-label="반 링크 QR"></div><input readonly value="${esc(joinUrl())}" aria-label="반 링크" onclick="this.select()">
    <div class="row"><button class="pri" type="button" data-act="jcopy">링크 복사</button><button class="ghost" type="button" data-act="jprint">QR 인쇄</button><button class="ghost" type="button" data-act="jnew">링크 바꾸기</button></div></div>`;
}
let qrLib;
function qrSvg(text, cell){ const qr = window.qrcode(0, 'M'); qr.addData(text); qr.make(); return qr.createSvgTag({ cellSize: cell, margin: 2, scalable: true }); }
async function drawQR(){
  const box = $('qrb'); if (!box || !C.join_key) return;
  qrLib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  try { await qrLib; box.innerHTML = qrSvg(joinUrl(), 6); } catch { box.textContent = 'QR을 그리지 못했어요. 링크를 복사해 써 주세요.'; }
}
function printQR(){
  const w = window.open('', '_blank'); if (!w){ toast('새 창이 막혀 있어요. 팝업을 허용해 주세요'); return; }
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(C.name)} QR</title><style>body{font-family:sans-serif;text-align:center;padding:40px}h1{font-size:44px;margin:0 0 8px}p{font-size:22px;margin:0 0 24px}svg{width:70vmin;height:70vmin}</style><h1>${esc(C.name)}</h1><p>휴대폰 카메라로 찍어요</p>${qrSvg(joinUrl(), 10)}<script>onload=()=>print()<\/script>`);
  w.document.close();
}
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
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g,''); const path = `${C.id}/${uid()}.${ext}`;
  const { error } = await sb.storage.from('answers').upload(path, file, { contentType: file.type || undefined }); if (error) throw error; return path; }
// 정답 글 → 번호별 정답. '1-③ 2-①' 처럼 번호를 붙여도 되고, '3 1 4 2' 처럼 차례대로만 적어도 돼요.
function parseKey(t){ return keyOf(t); }
// 사진으로 채점한 숙제는 쪽마다 번호가 겹치니 쪽·번호로, 아니면 틀린 번호로 세요
const pgOf = (hid, sid) => (D.pgr || []).filter(g => g.homework_id === hid && g.ok !== null && (sid == null || g.student_id === sid));
const pgTally = gs => { const m = {}; gs.forEach(g => { const x = m[g.page ?? '?'] ||= { n: 0, w: 0 }; x.n++; if (!g.ok) x.w++; }); return Object.entries(m).map(([p, x]) => `${p === '?' ? '쪽 모름' : p + '쪽'} ${x.n}문제 중 ${x.w}개 틀림`).join(' · '); };
function wrongStats(hws){ const out = []; hws.forEach(h => { const gs = pgOf(h.id);
    if (gs.length){ const m = {}; gs.forEach(g => { const x = m[`${g.page ?? ''}|${g.num}`] ||= { h, page: g.page, n: g.num, m: 0, of: 0 }; x.of++; if (!g.ok) x.m++; }); out.push(...Object.values(m).filter(x => x.of >= 2 && x.m)); return; }
    const ks = D.hwc.filter(k => k.homework_id === h.id && k.wrong); if (ks.length < 2) return; const c = {};
    ks.forEach(k => k.wrong.forEach(n => c[n] = (c[n] || 0) + 1)); Object.entries(c).forEach(([n, m]) => out.push({ h, n: +n, m, of: ks.length })); });
  return out.sort((a, b) => b.m / b.of - a.m / a.of || b.m - a.m); }
// 푼 사진 보기 버튼들, 답을 안 누르고 낸 문제 수, 선생님이 사진을 보고 O/X 를 정하는 글 답 (통계에는 안 들어가요)
const shotBtns = k => (k?.photos?.length ? k.photos : k?.photo ? [k.photo] : []).map((p, i, a) => `<button type="button" class="ghost" data-act="view" data-path="${esc(p)}" style="min-height:36px;padding:0 10px">사진${a.length > 1 ? ' ' + (i + 1) : ''}</button> `).join('');
const blanks = (hid, sid) => (D.pgr || []).filter(g => g.homework_id === hid && g.student_id === sid && g.ok === null && g.mine === null && !g.judge).length;
function essays(hid){
  const gs = (D.pgr || []).filter(g => g.homework_id === hid && g.ok === null && (g.judge === 'check' || g.judge === 'wait' || /^essay_/.test(g.judge || ''))); if (!gs.length) return '';
  const n = gs.filter(g => g.judge === 'check' || g.judge === 'wait').length;
  return `<div class="panel" style="margin:8px 0"><h3>확인할 글 답${n ? ` ${n}개` : ' (다 봤어요)'}</h3><p class="meta">사진이나 적은 답을 보고 O나 X를 눌러 주세요. 학생 화면에 바로 보여요. 서술형은 정답률에 안 들어가요. 'AI 채점' 표시는 AI가 확신해서 미리 매긴 것이라, 틀렸으면 눌러서 바꾸면 돼요.</p>${D.students.filter(s => gs.some(g => g.student_id === s.id)).map(s => `<div class="esrow"><div class="row"><b>${esc(s.name)}</b>${shotBtns(chk(hid, s.id))}</div>${gs.filter(g => g.student_id === s.id).sort((a, b) => a.page - b.page || a.id - b.id).map(g => `<div class="row"><span style="min-width:7em">${g.page}쪽 ${esc(g.num)}</span>${g.judge === 'wait' ? `<span class="meta">적은 답: ${esc(g.mine)}</span>` : ''}${g.ai_note ? `<span class="meta">${g.ai_v && g.judge === 'essay_' + g.ai_v ? '<span class="tag">AI 채점</span> ' : ''}${g.mine ? `읽은 답: ${esc(g.mine)} · ` : ''}${esc(g.ai_note)}</span>` : ''}<div class="seg" role="group" aria-label="${esc(s.name)} ${g.page}쪽 ${esc(g.num)}">${(g.judge === 'wait' ? [['1', 'O', 'yes'], ['0', 'X', 'no']] : [['essay_o', 'O', 'yes'], ['essay_x', 'X', 'no']]).map(([v, nm, c]) => `<button type="button" class="${c}" data-act="${g.judge === 'wait' ? 'wset' : 'essay'}" data-id="${g.id}" data-v="${v}" aria-pressed="${g.judge === v}">${nm}</button>`).join('')}</div></div>`).join('')}</div>`).join('')}</div>`;
}
const chk = (hid, sid) => D.hwc.find(k => k.homework_id === hid && k.student_id === sid);
function unitRates(sid){ const m = {}; (D.pgr || []).forEach(g => { if (g.student_id !== sid || g.ok === null || !g.section) return; const u = m[g.section] ||= { ok: 0, all: 0 }; u.all++; if (g.ok) u.ok++; }); D.hwc.filter(k => k.student_id === sid && k.wrong).forEach(k => { const h = D.hw.find(x => x.id === k.homework_id); if (!h?.unit || !h.items || pgOf(h.id, sid).length) return; const u = m[h.unit] ||= { ok: 0, all: 0 }; u.ok += h.items - k.wrong.length; u.all += h.items; }); return Object.entries(m).map(([unit, v]) => ({ unit, rate: Math.round(v.ok / v.all * 100) })).sort((a, b) => a.rate - b.rate); }
function hkView(){
  if (D.hw === null) return `<h2>숙제장</h2>${empty('숙제장을 쓰려면 Supabase SQL Editor 에서 supabase/03_homework.sql 을 한 번 실행해 주세요.')}`;
  if (!D.hw.some(h => h.id === curHw)) curHw = D.hw[0]?.id ?? null;
  const h = D.hw.find(x => x.id === curHw), used = [...new Set([...D.hw.map(x => x.unit).filter(Boolean), ...UNITS])];
  const form = `<form class="panel" id="hkf"><h3>숙제 내기</h3><p class="meta">말로 내면 칸이 저절로 채워져요. 마감은 다음 수업 날로 들어가 있어요. 낸 숙제 범위가 '오늘 리포트'의 나간 진도로도 들어가요.</p>${micRow()}
    <label for="hkw">무슨 숙제</label><input id="hkw" placeholder="예: 오투 3-1 14쪽 1~8번, 15쪽 9~13번" maxlength="300"><p class="meta" id="hkp" role="status"></p>
    <label for="hkd">마감</label><input id="hkd" type="date" value="${nextLesson()}">
    ${D.books?.some(b => b.n) ? `<label for="hkb">문제집 (말로 내면 저절로 골라져요. 고르면 학생 화면에 답 버튼이 생겨요)</label><select id="hkb"><option value="">고르지 않음</option>${D.books.filter(b => b.n).map(b => `<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select>` : ''}
    <details class="more"><summary class="meta">단원·문항 수·정답 직접 넣기 (안 넣어도 돼요)</summary>
    <label for="hku">단원 (고르거나 적기)</label><input id="hku" list="hkul" placeholder="예: 화학 결합"><datalist id="hkul">${used.map(u => `<option value="${esc(u)}">`).join('')}</datalist>
    <label for="hkn">문항 수 (틀린 번호로 정답률을 내려면)</label><input id="hkn" type="number" min="1" max="200" inputmode="numeric" placeholder="예: 20">
    <label for="hka">정답 사진 (교재 해설을 찍으면 정답 글을 AI가 채워요)</label><input id="hka" type="file" accept="image/*,.pdf">
    <label for="hkt">정답 글 (선택)</label><textarea id="hkt" rows="2" placeholder="예: 1-③ 2-① 3-④ 또는 3 1 4 2"></textarea>
    <p class="meta">정답 글을 넣으면 학생이 자기 답을 넣는 순간 번호별 O/X가 나오고 틀린 번호가 저절로 쌓여요. 정답은 학생이 채점하거나 푼 사진을 낸 뒤에만 보여요. 문제집을 고르면 정답지에서 저절로 채워져서 안 넣어도 돼요.</p></details>
    <div><button class="pri" type="submit">${esc(C.name)}에 숙제 내기</button></div></form>`;
  const chips = D.hw.slice(0, 8).map(x => `<button type="button" class="chip" data-act="hkpick" data-id="${x.id}"${x.id === curHw ? ' aria-pressed="true"' : ''}>${kdate(x.given_on)} ${esc(x.what.slice(0, 14))}${x.what.length > 14 ? '…' : ''}${x.by_student ? ' · 학생이 적음' : ''}</button>`).join('');
  const rows = h ? D.students.map(st => { const k = chk(h.id, st.id); const cur = k?.status;
    return `<div class="hkrow"><b>${esc(st.name)}</b><div class="seg" role="group" aria-label="${esc(st.name)} 숙제">${Object.entries(ST).map(([v, [nm, c]]) => `<button type="button" class="${c}" data-act="hkset" data-sid="${st.id}" data-v="${v}" aria-pressed="${cur === v}">${nm}</button>`).join('')}</div>
      <span class="meta">${shotBtns(k)}${k?.answers ? `<button type="button" class="ghost" data-act="hkregrade" data-sid="${st.id}" style="min-height:36px;padding:0 10px" title="잘못 읽었을 때">다시 채점 허용</button> ` : ''}${k?.self && cur && !k?.answers ? '학생 표시' : ''}${pgOf(h.id, st.id).length ? ' · ' + pgTally(pgOf(h.id, st.id)) : ''}${(n => n ? ` · 안 푼 문제 ${n}개` : '')(blanks(h.id, st.id))}</span>
      ${pgOf(h.id, st.id).length || k?.answers ? '<span></span>' : `<input class="hkwr" data-sid="${st.id}" value="${esc((k?.wrong || []).join(' '))}" placeholder="틀린 번호 3 7 12" inputmode="numeric" aria-label="${esc(st.name)} 틀린 번호">`}</div>`; }).join('') : '';
  const check = h ? `<div class="item hot"><div class="row" style="justify-content:space-between"><h3>${esc(h.what)}</h3>${h.by_student ? `<span class="tag">${esc(name(h.by_student))} 학생이 적음</span>` : ''}</div>
      <p class="meta">${kdate(h.given_on)}에 냄${h.due ? ' · 마감 ' + kdate(h.due) : ''}${h.unit ? ' · ' + esc(h.unit) : ''}${h.items ? ' · ' + h.items + '문항' : ''}</p>
      <div class="row"><button type="button" class="acc" data-act="hkall">아직 안 누른 학생 모두 다 함</button>${h.by_student ? '<button type="button" data-act="hkok">맞는 숙제예요</button>' : ''}<button type="button" class="ghost" data-act="hkdel">이 숙제 지우기</button></div>
      <details class="more"><summary class="meta">정답 고치기·사진 채점 시험해 보기</summary>
      <div class="row"><span class="meta">${h.answer_path || h.answer_text ? '정답 올라가 있음' : '정답 아직 없음'}</span>${h.answer_path ? `<a href="${esc(sb.storage.from('answers').getPublicUrl(h.answer_path).data.publicUrl)}" target="_blank" rel="noopener">정답 사진 보기</a>` : ''}<label for="hka2" class="meta" style="font-weight:700">정답 사진 ${h.answer_path ? '바꾸기' : '올리기'}</label><input id="hka2" type="file" accept="image/*,.pdf" style="max-width:16em"><button type="button" data-act="hkans">올리기</button></div>
      <p class="meta">학생이 답 번호를 누르거나 사진을 내면 다 함·틀린 번호가 저절로 들어가요. 안 낸 학생만 골라 누르면 돼요.</p>
      ${(() => { const w = wrongStats([h]).slice(0, 8); return w.length ? `<p class="meta"><b>많이 틀린 번호:</b> ${w.map(x => `${x.page ? x.page + '쪽 ' : ''}${esc(x.n)}번(${x.m}/${x.of}명)`).join(', ')}</p>` : ''; })()}
      <div class="row"><label for="hkt2" class="meta" style="font-weight:700">정답 글${h.answer_key ? ` (${h.answer_key.filter(Boolean).length}문항 들어 있음)` : ''}</label><input id="hkt2" value="${esc(h.answer_text || '')}" placeholder="1-③ 2-① 또는 3 1 4 2" style="flex:1;min-width:12em"><button type="button" data-act="hkkey">정답 글 저장</button></div>
      <div class="row"><label for="hkx" class="meta" style="font-weight:700">학생 사진으로 채점해 보기 (기록 안 함)</label><input id="hkx" type="file" accept="image/*" multiple style="max-width:16em"><button type="button" data-act="hktry">읽어 보기</button></div><div id="hkxr"></div></details>
      ${essays(h.id)}<div class="hklist">${rows || empty('학생 명단을 먼저 넣어 주세요.')}</div></div>` : empty('아직 낸 숙제가 없어요. ‘숙제 내기’에 한 줄 적어 보세요.');
  const recent = D.hw.slice(0, 8).reverse(), sym = { done: '○', part: '△', none: '✕' };
  const table = recent.length ? `<h2 style="margin-top:32px">학생별 기록</h2><div class="scroll"><table><thead><tr><th>학생</th>${recent.map(x => `<th class="c" title="${esc(x.what)}">${+x.given_on.slice(5,7)}/${+x.given_on.slice(8)}</th>`).join('')}<th class="c">해 온 비율</th><th>약한 단원</th></tr></thead><tbody>${D.students.map(st => {
      const ks = D.hw.map(x => chk(x.id, st.id)).filter(k => k?.status), r = ks.length ? Math.round(ks.filter(k => k.status !== 'none').length / ks.length * 100) + '%' : '-', w = unitRates(st.id)[0];
      return `<tr><td>${esc(st.name)}</td>${recent.map(x => { const k = chk(x.id, st.id); return `<td class="c">${k?.status ? sym[k.status] : '<span class="meta">-</span>'}${(gs => gs.length ? `<span class="meta"> ${gs.filter(g => !g.ok).length}/${gs.length}틀</span>` : k?.wrong?.length ? `<span class="meta"> ${k.wrong.length}틀</span>` : '')(pgOf(x.id, st.id))}</td>`; }).join('')}<td class="c">${r}</td><td>${w ? `${esc(w.unit)} ${w.rate}%` : '<span class="meta">-</span>'}</td></tr>`; }).join('')}</tbody></table></div>
    <p class="note">○ 다 함, △ 일부, ✕ 안 함. 약한 단원은 단원과 문항 수를 적은 숙제의 틀린 번호로 계산해요.</p>
    ${(() => { const w = wrongStats(D.hw).filter(x => x.m / x.of >= 0.4).slice(0, 15); return w.length ? `<h2 style="margin-top:32px">자주 틀리는 문항</h2><div class="scroll"><table><thead><tr><th>숙제</th><th class="c">번호</th><th class="c">틀린 학생</th><th>단원</th></tr></thead><tbody>${w.map(x => `<tr><td>${kdate(x.h.given_on)} ${esc(x.h.what)}</td><td class="c">${x.page ? x.page + '쪽 ' : ''}${esc(x.n)}번</td><td class="c">${x.m} / ${x.of}명</td><td>${esc(x.h.unit || '-')}</td></tr>`).join('')}</tbody></table></div><p class="note">틀린 번호가 두 명 이상 쌓인 숙제에서, 40% 넘게 틀린 문항만 모았어요. 다음 수업에서 다시 짚어 주면 좋아요.</p>` : ''; })()}` : '';
  return `<div class="split"><div><h2>숙제 검사</h2><div class="row" style="margin-bottom:12px">${chips}</div>${check}</div>${form}</div>${table}`;
}

// ---------- 정답지: 해설 PDF 한 번 올리면 쪽·번호별 정답표가 생기고, 학생 사진 채점에 쓰여요 ----------
let bkMsg = '', bkBusy = false, peek = null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const prog = m => { bkMsg = m; const el = $('bkprog'); if (el) el.textContent = m; };
// 문제집 PDF를 뒤에서부터 8쪽씩 읽어요. '정답과 해설'은 보통 책 뒤에 있어서, 정답을 찾은 뒤 문제만 있는 쪽이 이어지면 멈춰요.
// 진행 상태는 books.ctx = { end: 다음에 읽을 마지막 쪽, empty: 연속으로 정답 없던 조각 수, stop: 끝, full: 앞쪽까지 다 읽기 }
const unfinished = b => !b.ctx?.stop;
// PDF는 서버에 올리지 않고, 이 브라우저에서 몇 쪽씩 잘라 AI에게만 보내요 (한 번에 3MB 안)
let PDFLib = null; const pdfCache = new Map();
async function openPdf(file){
  if (pdfCache.has(file)) return pdfCache.get(file);
  PDFLib ||= await import('./vendor/pdf-lib.js');
  const doc = await PDFLib.PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true }); pdfCache.clear(); pdfCache.set(file, doc); return doc;
}
async function cutPdf(doc, end){
  const total = doc.getPageCount(), to = Math.min(end, total); let n = 12;
  for (;;){ const from = Math.max(1, to - n + 1), out = await PDFLib.PDFDocument.create();
    (await out.copyPages(doc, Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i))).forEach(p => out.addPage(p));
    const bytes = await out.save(); if (bytes.length < 3e6) return { from, to, total, bytes }; if (n === 1) return { from, to, total, bytes: null }; n = Math.max(1, n >> 1); }
}
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
async function ingest(b, file, many){
  if (bkBusy && !many) return; bkBusy = true;
  const st = { ...(b.ctx || {}) }; delete st.stop; delete st.skip; let total = b.pages || null, read = b.done_to || 0, added = 0, tries = 0; const skipped = [];
  const save = async () => { await q(sb.from('books').update({ done_to: read, pages: total, ctx: st }).eq('id', b.id)); b.done_to = read; b.pages = total; b.ctx = { ...st }; };
  try {
    while (!st.stop){
      const end = st.end ?? 99999;
      if (end < 1){ st.stop = true; break; }
      prog(`${b.title}: 뒤에서부터 정답 찾는 중${total ? ` (${Math.min(end, total)}쪽 근처, 전체 ${total}쪽)` : ''}. 정답 ${b.n + added}개 들어감. 이 화면을 닫지 마세요.`);
      const doc = await openPdf(file), c = await cutPdf(doc, end); total = c.total;
      if (!c.bytes){ skipped.push(`${c.from}`); st.end = c.from - 1; await save(); continue; }   // 한 쪽이 3MB 넘는 그림 쪽은 건너뛰어요
      const { data } = await sb.auth.getSession();
      const r = await fetch('/api/ingest-key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jwt: data.session?.access_token, pdf: b64(c.bytes), from: c.from, end: c.to, total: c.total }) });
      const d = await r.json().catch(() => ({ error: 'server' }));
      if (r.status === 429){ if (++tries > 4){ await save(); prog(`무료 AI 횟수가 다 찬 것 같아요. ${b.title}은 여기까지 읽었어요. 내일 같은 폴더를 다시 고르면 이어서 읽어요.`); return 'quota'; } prog('무료 AI가 잠깐 쉬어야 해요. 1분 뒤 이어서 읽어요…'); await sleep(60e3); continue; }
      const fatal = ['pdf_unreadable','pdf_missing','no_ai_key','not_teacher'];
      if (!r.ok){ if (fatal.includes(d.error)) throw new Error(d.error); if (++tries > 1){ skipped.push(`${Math.max(1, Math.min(end, total || end) - 7)}~${Math.min(end, total || end)}`); st.end = Math.min(end, total || end) - 8; tries = 0; await save(); } continue; }
      tries = 0; total = d.total; read += d.to - d.from + 1;
      if (d.answers.length) await q(sb.from('answer_bank').insert(d.answers.map(a => ({ book_id: b.id, ...a }))));
      added += d.answers.length;
      st.empty = d.kind === 'problems' ? (st.empty || 0) + 1 : 0;
      st.end = d.to - d.from >= 2 ? d.from : d.from - 1;   // 한 쪽씩 겹쳐 읽어서 조각 경계의 정답을 놓치지 않게
      if (d.from <= 1 || (!st.full && st.empty >= 2 && b.n + added > 0)) st.stop = true;
      await save();
    }
    if (many) return 'done';
    prog(`${b.title}: 다 읽었어요. 정답 ${b.n + added}개가 들어갔어요.${skipped.length ? ` 읽지 못한 쪽: ${skipped.join(', ')}` : ''} 아래 '정답 확인'으로 몇 쪽만 맞는지 봐 주세요.`);
  } catch(e){ prog({ pdf_unreadable: 'PDF를 열지 못했어요. 암호가 걸린 PDF면 풀어서 다시 올려 주세요.', pdf_missing: 'PDF 파일을 찾지 못했어요. 지우고 다시 올려 주세요.', no_ai_key: 'AI 키가 아직 없어요. Vercel 에 GEMINI_API_KEY 를 넣어 주세요.' }[e.message] || `${b.title} 읽다가 멈췄어요. '이어 읽기'를 눌러 주세요.`); console.error(e); return 'error'; }
  finally { if (!many){ bkBusy = false; await load(); } }
}
// 여러 권 차례로 읽기. 무료 한도가 차면 멈추고, 다음 날 이어서 읽어요.
let retryT = null;
async function ingestMany(list){
  if (bkBusy) return; bkBusy = true; clearTimeout(retryT); let done = 0; const bad = [];
  try { for (const [i, [b, f]] of list.entries()){ const r = await ingest(b, f, true);
      if (r === 'quota'){ // 창을 열어 두면 30분마다 다시 해 봐요 (무료 한도는 오후 5시쯤 새로 채워져요)
        const rest = list.slice(i); retryT = setTimeout(() => ingestMany(rest), 30 * 60e3);
        prog(`무료 AI 한도가 다 찼어요. ${done}권 읽었고 ${rest.length}권 남았어요. 이 창을 열어 두면 30분마다 다시 해 보고, 한도가 풀리면 알아서 이어 읽어요.`); return; }
      if (r === 'done') done++; else bad.push(b.title); }
    prog(`${done}권 다 읽었어요.${bad.length ? ` 못 읽은 책: ${bad.join(', ')}.` : ''} 아래 '정답 확인'으로 몇 쪽만 맞는지 봐 주세요.`); }
  finally { bkBusy = false; await load(); }
}
// 정답책과 학생용 책이 따로 있으면 정답책만 읽어요. 이름에서 정답·학생용 같은 말을 빼고 같은 책인지 봐요.
const isAnsFile = t => /정답|해설/.test(t);
const bookKey = t => t.replace(/정답\s*(및|과)?\s*해설|빠른\s*정답|정답지?|해설지?|학생용|교사용|배포용|본책|문제집?|\bpdf\b/gi, '').replace(/[^0-9a-z가-힣]/gi, '').toLowerCase();
const notScience = t => /사회|국어|영어|한국사/.test(t);
const isExam = t => /기출|시험지|모의고사|중간고사|기말고사|학력평가/.test(t);   // 시험지는 정답 읽기에서 빼요
// 폴더 통째로: 폴더/파일 이름이 문제집 이름이 돼요 (예: 고1/오투.pdf → '고1 오투'). 다 읽은 책은 건너뛰고, 덜 읽은 책은 이어서 읽어요.
async function readFolder(items){
  const pdfs = items.filter(x => /\.pdf$/i.test(x.file.name)).map(x => { const seg = x.rel.split('/'), parts = seg.length > 2 ? seg.slice(1) : seg;
    return { ...x, title: parts.join(' ').replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) }; });
  if (!pdfs.length){ toast('그 폴더에 PDF가 없어요'); return; }
  const ansKeys = new Set(pdfs.filter(x => isAnsFile(x.title)).map(x => bookKey(x.title)));
  const stuKeys = new Set(pdfs.filter(x => /학생용/.test(x.title)).map(x => bookKey(x.title)));
  const list = [], skip = [], picked = new Set();
  for (const x of pdfs.sort((a, b) => isAnsFile(b.title) - isAnsFile(a.title) || /학생용/.test(b.title) - /학생용/.test(a.title))){
    let bk = D.books.find(b => b.title === x.title || b.title === x.title.replace(/ /g, '_'));
    const why = notScience(x.title) ? '과학 책이 아니라 건너뜀' : isExam(x.title) ? '시험지라 건너뜀' : !isAnsFile(x.title) && ansKeys.has(bookKey(x.title)) ? '정답책을 따로 읽음'
      : /교사용/.test(x.title) && stuKeys.has(bookKey(x.title)) ? '학생용으로 읽음' : !isAnsFile(x.title) && picked.has(bookKey(x.title)) ? '같은 책이 또 있어 건너뜀' : null;
    if (why){ skip.push(x.title); if (bk && unfinished(bk)) await q(sb.from('books').update({ ctx: { ...(bk.ctx || {}), stop: true, skip: why } }).eq('id', bk.id)); continue; }
    if (bk && !unfinished(bk)){ picked.add(bookKey(x.title)); continue; }
    if (!bk){ bk = { ...(await q(sb.from('books').insert({ title: x.title }).select()))[0], n: 0 }; D.books.push(bk); }
    list.push([bk, x.file]); picked.add(bookKey(x.title));
  }
  if (!list.length){ prog(`새로 읽을 책이 없어요.${skip.length ? ` 건너뛴 책 ${skip.length}권.` : ''}`); await load(); return; }
  prog(`정답책부터 ${list.length}권을 차례로 읽을게요.${skip.length ? ` 학생용·과학 아닌 책 ${skip.length}권은 건너뛰어요.` : ''}`); await ingestMany(list);
}
// 고른 폴더를 이 브라우저에 기억해 두고, 다음엔 버튼 한 번으로 다시 읽어요 (크롬·엣지)
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('ss-teacher', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const kv = async (k, v) => { const db = await idb(); return new Promise((ok, no) => { const t = db.transaction('kv', v === undefined ? 'readonly' : 'readwrite'), st = t.objectStore('kv'), r = v === undefined ? st.get(k) : st.put(v, k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
async function walk(dir, path, out){ for await (const [name, h] of dir.entries()){ if (h.kind === 'file'){ if (/\.pdf$/i.test(name)) out.push({ file: await h.getFile(), rel: `${path}/${name}` }); } else await walk(h, `${path}/${name}`, out); } return out; }
let savedDir = null; if (window.showDirectoryPicker) kv('dir').then(h => { savedDir = h || null; if (savedDir && tab === 'bk') render(); }).catch(() => {});
async function pickDir(again){
  let dir = again && savedDir;
  if (dir){ if ((await dir.queryPermission({ mode: 'read' })) !== 'granted' && (await dir.requestPermission({ mode: 'read' })) !== 'granted') dir = null; }
  if (!dir){ dir = await window.showDirectoryPicker({ id: 'books', mode: 'read' }); savedDir = dir; kv('dir', dir).catch(() => {}); }
  prog('폴더 안 PDF를 찾는 중이에요…'); await readFolder(await walk(dir, dir.name, []));
}

function bkView(){
  if (D.books === null) return `<h2>정답지</h2>${empty('정답지를 쓰려면 Supabase SQL Editor 에서 supabase/04_answer_bank.sql 을 한 번 실행해 주세요.')}`;
  const list = D.books.length ? `<div class="list">${[...D.books].sort((x, y) => !!x.ctx?.skip - !!y.ctx?.skip || y.n - x.n).map(b => `<div class="item"><div class="row" style="justify-content:space-between"><h3>${esc(b.title)}</h3><span class="tag ${b.ctx?.stop ? 'yes' : ''}">${b.ctx?.skip ? esc(b.ctx.skip) : b.ctx?.stop ? '다 읽음' : b.pages ? `${b.done_to}쪽 읽음 (전체 ${b.pages}쪽)` : '아직 안 읽음'}</span></div>
      <p class="meta">정답 ${b.n}개</p><div class="row">${unfinished(b) ? `<button type="button" class="acc" data-act="bkgo" data-id="${b.id}" title="PDF를 다시 골라 이어서 읽어요">이어 읽기</button>` : b.ctx?.stop && !b.ctx?.full && b.pages && b.ctx.end > 1 ? `<button type="button" data-act="bkfull" data-id="${b.id}" title="정답이 단원마다 중간에 있는 책일 때">앞쪽도 다 읽기</button>` : ''}<input id="bkp${b.id}" type="number" min="1" inputmode="numeric" placeholder="본문 쪽" style="max-width:7em" aria-label="${esc(b.title)} 확인할 쪽"><button type="button" data-act="bkpeek" data-id="${b.id}">정답 확인</button><button type="button" class="ghost" data-act="bkdel" data-id="${b.id}">지우기</button></div>
      ${peek?.book === b.id ? (peek.rows.length ? `<div class="scroll"><table><thead><tr><th>본문 쪽</th><th>단원</th><th class="c">번호</th><th>정답 (고치면 바로 저장, 비우면 지움)</th></tr></thead><tbody>${peek.rows.map(a => `<tr><td>${a.page_from ?? '-'}${a.page_to ? '~' + a.page_to : ''}</td><td>${esc(a.section || '')}</td><td class="c">${esc(a.num)}</td><td><input class="bkans" data-id="${a.id}" value="${esc(a.answer)}" style="max-width:10em" aria-label="${esc(a.num)}번 정답"></td></tr>`).join('')}</tbody></table></div>` : '<p class="meta">그 쪽 정답이 없어요. 해설에 본문 쪽수가 안 적혀 있으면 단원 이름으로 찾아요.</p>') : ''}</div>`).join('')}</div>` : empty('아직 올린 정답지가 없어요.');
  const form = `<form class="panel" id="bkf"><h3>정답지 올리기</h3><p class="meta">문제집 PDF(뒤에 정답과 해설이 붙은 통째 PDF도 돼요)를 한 번만 올리면 AI가 쪽·번호별 정답표를 만들어요. 그다음부터 학생이 푼 페이지를 찍으면 이 표로 바로 채점돼요. 표에 없는 문제는 AI가 직접 풀어서 매기고 학생 화면에 'AI'로 표시돼요.</p>
    <label for="bkt">문제집 이름</label><input id="bkt" maxlength="100" placeholder="예: 오투 통합과학">
    <label for="bkfile">문제집 PDF</label><input id="bkfile" type="file" accept="application/pdf,.pdf">
    <div><button class="pri" type="submit"${bkBusy ? ' disabled' : ''}>정답 뽑기</button></div>
    <h3 style="margin-top:12px">폴더 통째로</h3><p class="meta">학년 폴더가 든 폴더(예: N:\\개인)를 고르면 정답책부터 읽어요. 학생용 책은 정답책이 따로 있으면 건너뛰어요.</p>
    ${window.showDirectoryPicker ? `<div class="row">${savedDir ? `<button type="button" class="acc" data-act="bkdir2"${bkBusy ? ' disabled' : ''}>'${esc(savedDir.name)}' 다시 읽기 (새 책·남은 책만)</button>` : ''}<button type="button" data-act="bkdir1"${bkBusy ? ' disabled' : ''}>${savedDir ? '다른 폴더 고르기' : '폴더 고르기'}</button></div>`
      : `<label for="bkdir">폴더 고르기</label><input id="bkdir" type="file" webkitdirectory multiple${bkBusy ? ' disabled' : ''}>`}
    <input id="bkone" type="file" accept="application/pdf,.pdf" hidden>
    <p class="meta" id="bkprog" role="status">${esc(bkMsg)}</p>
    <p class="note">책 뒤의 정답 부분부터 거꾸로 읽고, 문제만 나오면 멈춰요. 한 권에 5~15분쯤 걸려요. 무료 AI 하루 한도에 걸리면 멈췄다가, 창을 열어 두면 한도가 풀릴 때(오후 5시쯤) 알아서 이어 읽어요. 창을 닫았으면 '다시 읽기'를 누르면 돼요.</p></form>`;
  const P = D.pgr || [], bt = id => D.books.find(b => b.id === id)?.title || '';
  const rec = P.length ? `<h2 style="margin-top:32px">사진 채점 기록 (최근)</h2><div class="scroll"><table><thead><tr><th>때</th><th>학생</th><th>문제집</th><th class="c">쪽</th><th class="c">번호</th><th class="c">결과</th><th>읽은 답</th></tr></thead><tbody>${[...P].sort((a, b) => (b.judge === 'check') - (a.judge === 'check')).slice(0, 40).map(g => `<tr><td>${kdate(g.at)}</td><td>${esc(name(g.student_id))}</td><td>${esc(bt(g.book_id))}</td><td class="c">${g.page ?? '-'}</td><td class="c">${esc(g.num)}</td><td class="c">${g.judge === 'check' ? '△ ' : ''}${g.ok === null ? '?' : g.ok ? 'O' : '<b style="color:var(--acc)">X</b>'}${g.src === 'ai' ? ' <span class="tag">AI 풀이</span>' : ''}${g.judge === 'ai' || g.judge === 'check' ? ' <span class="tag">AI 판단</span>' : ''}${g.judge === 'teacher' ? ' <span class="tag yes">선생님</span>' : ''} <button type="button" class="ghost" data-act="pgflip" data-id="${g.id}" style="min-height:30px;padding:0 8px" title="맞음/틀림 바꾸기">${g.ok ? 'X로' : 'O로'}</button></td><td>${esc(g.mine || '')}</td></tr>`).join('')}</tbody></table></div>` : '';
  const m = {}; P.filter(g => g.ok !== null).forEach(g => { const k = `${g.book_id}|${g.page ?? ''}|${g.num}`; const x = m[k] ||= { g, of: 0, w: 0 }; x.of++; if (!g.ok) x.w++; });
  const hard = Object.values(m).filter(x => x.of >= 2 && x.w / x.of >= 0.4).sort((a, b) => b.w / b.of - a.w / a.of || b.w - a.w).slice(0, 20);
  const hardT = hard.length ? `<h2 style="margin-top:32px">자주 틀리는 문항 (사진 채점)</h2><div class="scroll"><table><thead><tr><th>문제집</th><th class="c">쪽</th><th class="c">번호</th><th class="c">틀린 학생</th></tr></thead><tbody>${hard.map(x => `<tr><td>${esc(bt(x.g.book_id))}</td><td class="c">${x.g.page ?? '-'}</td><td class="c">${esc(x.g.num)}</td><td class="c">${x.w}/${x.of}명</td></tr>`).join('')}</tbody></table></div>` : '';
  return `<div class="split"><div><h2>정답지</h2>${list}</div>${form}</div>${rec}${hardT}`;
}

// ---------- 성적: 학생이 답 번호를 누르거나 사진을 내면 저절로 쌓여요 (선생님이 넣을 것 없음) ----------
// 숙제 한 개의 점수: 사진·답 번호 채점(photo_grades)이 있으면 그걸로, 없으면 틀린 번호와 문항 수로
function hwScore(h, sid){
  const gs = pgOf(h.id, sid); if (gs.length) return { ok: gs.filter(g => g.ok).length, n: gs.length };
  const k = chk(h.id, sid), n = h.items || h.answer_key?.filter(Boolean).length; if (k?.wrong && n) return { ok: Math.max(0, n - k.wrong.length), n };
  return null;
}
const pct = x => Math.round(x.ok / x.n * 100);
function scView(){
  const hws = (D.hw || []).filter(h => !h.by_student && D.students.some(s => hwScore(h, s.id))).sort((a, b) => b.given_on.localeCompare(a.given_on) || b.id - a.id).slice(0, 8).reverse();
  const head = `<h2>숙제 성적</h2><p class="meta" style="margin-bottom:20px">학생이 답 번호를 누르거나 푼 사진을 내면 채점 결과가 저절로 여기 쌓여요. 선생님이 넣을 건 없어요. 서술형은 빼고 계산해요.</p>`;
  const tests = (() => { const last = D.tests[D.tests.length - 1]; if (!last) return '';
    const bars = D.students.map(s => { const r = D.scores.find(x => x.test_id === last.id && x.student_id === s.id); return r ? `<div class="br"><span>${esc(s.name)}</span><div class="track"><i style="width:${+r.score}%"></i></div><b>${esc(r.score)}</b></div>` : ''; }).join('');
    return bars ? `<h2 style="margin-top:32px">${esc(last.name)} <span class="meta" style="font-weight:400">예전에 넣은 시험 점수</span></h2><div class="bars">${bars}</div>` : ''; })();
  if (!hws.length) return head + empty('아직 채점된 숙제가 없어요. 숙제장에서 문제집을 골라 숙제를 내면, 학생이 답을 낼 때마다 여기 채워져요.') + tests;
  const per = D.students.map(s => { const xs = hws.map(h => hwScore(h, s.id)), got = xs.filter(Boolean), sum = got.reduce((a, x) => ({ ok: a.ok + x.ok, n: a.n + x.n }), { ok: 0, n: 0 });
    const half = Math.floor(got.length / 2), early = got.slice(0, half), late = got.slice(half), r = a => { const t = a.reduce((m, x) => ({ ok: m.ok + x.ok, n: m.n + x.n }), { ok: 0, n: 0 }); return t.n ? pct(t) : null; };
    const d = got.length >= 2 ? r(late) - r(early) : null;
    return { s, xs, avg: sum.n ? pct(sum) : null, d, w: unitRates(s.id)[0] }; });
  const all = per.filter(x => x.avg !== null), cls = all.length ? Math.round(all.reduce((a, x) => a + x.avg, 0) / all.length) : null;
  const cell = x => { if (!x) return '<td class="c meta">-</td>'; const v = pct(x), a = Math.max(.06, Math.min(1, (100 - v) / 50)); return `<td class="c" style="background:rgba(255,90,54,${a.toFixed(2)});${a > .7 ? 'color:#fff;' : ''}font-weight:700" title="${x.ok}/${x.n}문제">${v}</td>`; };
  const bars = per.filter(x => x.avg !== null).sort((a, b) => b.avg - a.avg).map(x => `<div class="br"><span>${esc(x.s.name)}</span><div class="track"><i style="width:${x.avg}%"></i></div><b>${x.avg}</b></div>`).join('');
  return head + `<div class="split"><div><h3>학생별 평균 정답률${cls !== null ? ` <span class="meta" style="font-weight:400">반 평균 ${cls}</span>` : ''}</h3><div class="bars">${bars}</div></div>
    <div class="panel"><h3>눈여겨볼 학생</h3>${(() => { const down = per.filter(x => x.d !== null && x.d <= -10).sort((a, b) => a.d - b.d), low = per.filter(x => x.avg !== null && x.avg < 60);
      return down.length || low.length ? `<ul style="margin:0;padding-left:18px">${down.map(x => `<li><b>${esc(x.s.name)}</b> 최근 숙제 정답률이 ${-x.d} 내려갔어요</li>`).join('')}${low.filter(x => !down.includes(x)).map(x => `<li><b>${esc(x.s.name)}</b> 평균 ${x.avg}${x.w ? ` · 약한 단원 ${esc(x.w.unit)}` : ''}</li>`).join('')}</ul>` : '<p class="meta">크게 떨어진 학생이 없어요.</p>'; })()}</div></div>
    <h2 style="margin-top:32px">숙제별 정답률</h2><div class="scroll"><table><thead><tr><th>학생</th>${hws.map(h => `<th class="c" title="${esc(h.what)}">${+h.given_on.slice(5, 7)}/${+h.given_on.slice(8)}</th>`).join('')}<th class="c">평균</th><th class="c">변화</th><th>약한 단원</th></tr></thead><tbody>
    ${per.map(x => `<tr><td>${esc(x.s.name)}</td>${x.xs.map(cell).join('')}<td class="c"><b>${x.avg ?? '-'}</b></td><td class="c">${x.d === null ? '<span class="meta">-</span>' : x.d > 0 ? `<span class="tag yes">+${x.d}</span>` : x.d < 0 ? `<span class="tag no">${x.d}</span>` : '0'}</td><td>${x.w ? `${esc(x.w.unit)} ${x.w.rate}%` : '<span class="meta">-</span>'}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">숫자는 맞힌 비율(%)이에요. 진할수록 많이 틀렸어요. 변화는 최근 숙제 절반과 앞의 절반을 비교했어요.</p>` + tests;
}

const V = {
  hk: hkView,
  wr: () => wrView(D, C, render),
  rp: rpView,
  bk: bkView,
  at: () => {
    const days = [...new Set(D.att.map(a => a.day))].sort().slice(-8); const today = todayKST(); if (!days.includes(today)) days.push(today);
    const cell = (sid, d) => { const a = D.att.find(x => x.student_id === sid && x.day === d); return a ? `<span class="att ${a.status}" title="${mark[a.status]}" aria-label="${mark[a.status]}"></span>` : '<span class="meta">-</span>'; };
    const rate = sid => { const r = D.att.filter(a => a.student_id === sid); return r.length ? Math.round(r.filter(a => a.status !== 'x').length / r.length * 100) + '%' : '-'; };
    return `<h2>출결표</h2>${D.students.length ? `<div class="scroll"><table><thead><tr><th>학생</th>${days.map(d => `<th class="c">${+d.slice(5,7)}/${+d.slice(8)}</th>`).join('')}<th class="c">출석률</th></tr></thead><tbody>${D.students.map(s => `<tr><td>${esc(s.name)}</td>${days.map(d => `<td class="c">${cell(s.id, d)}</td>`).join('')}<td class="c">${rate(s.id)}</td></tr>`).join('')}</tbody></table></div>
      <p class="note">초록은 출석, 노랑은 지각, 주황은 결석이에요. ${todayStart() ? `오늘 ${esc(C.name)} 수업은 ${esc(todayStart())} 시작이라 10분 뒤부터 누르면 지각이 돼요.` : `오늘은 ${esc(C.name)} 수업이 없는 날이에요.`} 학생별로 시간을 따로 정한 경우엔 그 시간을 따라요.</p>
      <div class="row"><button class="acc" type="button" data-act="close">오늘 출석 안 한 학생 결석 처리</button></div>` : empty('학생 명단을 먼저 넣어 주세요. "학생·반 설정"에서 할 수 있어요.')}`;
  },
  sc: scView,
  qa: () => `<h2>질문 답하기</h2>${D.questions.length ? `<div class="list">${D.questions.map(x => `<div class="item${x.answer?'':' hot'}"><h3 style="font-family:inherit;font-weight:700;font-size:17px">${esc(x.body)}</h3><p class="meta">${esc(name(x.student_id))} · ${kdate(x.created_at)}</p><label for="a${x.id}">답변</label><textarea id="a${x.id}" rows="3">${esc(x.answer || '')}</textarea><div class="row"><button class="pri" type="button" data-act="ans" data-id="${x.id}">${x.answer ? '답변 고치기' : '답변 올리기'}</button></div></div>`).join('')}</div>` : empty('아직 들어온 질문이 없어요.')}`,
  up: () => `<div class="split"><form class="panel" id="vf"><h3>수업 영상 올리기 (복습)</h3><p class="meta">유튜브에 '일부 공개'로 올린 뒤 링크를 붙여 넣으세요. 학생 화면 '수업 영상'에 나와요.</p>
      <label for="vt">제목</label><input id="vt" placeholder="예: 물질의 규칙성과 결합 2강">
      <label for="vu">유튜브 링크</label><input id="vu" inputmode="url" placeholder="https://youtu.be/...">
      <label for="vn">단원</label><input id="vn" placeholder="예: 물질">
      <div><button class="pri" type="submit">${esc(C.name)}에 올리기</button></div></form>
    <form class="panel" id="mf"><h3>자료실 파일 올리기</h3><label for="mt">제목</label><input id="mt" placeholder="예: 2강 판서 정리">
      <label for="mk">종류</label><select id="mk"><option>수업 자료</option><option>연습지</option><option>시험 대비</option></select>
      <label for="mfile">파일</label><input id="mfile" type="file">
      <label style="font-weight:500"><input id="mall" type="checkbox" style="width:auto;min-height:0"> 모든 반에 보이기</label>
      <div><button class="pri" type="submit">올리기</button></div></form></div>
    <h2 style="margin-top:32px">올린 영상</h2>${D.videos.length ? `<div class="list">${D.videos.map(v => `<div class="item"><div class="row" style="justify-content:space-between"><b>${esc(v.title)}</b><span class="tag">${v.kind === 'lesson' ? '수업' : '과제'}</span></div><p class="meta">${kdate(v.created_at)}${ytId(v.youtube) ? '' : ' · 링크를 확인하세요'}</p><div class="row"><button class="ghost" type="button" data-act="delv" data-id="${v.id}">지우기</button></div></div>`).join('')}</div>` : empty('아직 올린 영상이 없어요.')}`,
  st: () => `<div class="split"><form class="panel" id="nf"><h3>학생 넣기</h3><p class="meta">이름을 한 줄에 한 명씩 붙여 넣으세요. 이미 있는 이름은 건너뛰어요.</p><label for="nl">${esc(C.name)} 학생 이름</label><textarea id="nl" rows="7"></textarea><div><button class="pri" type="submit">명단에 넣기</button></div></form>
    <div style="display:grid;gap:16px">${phonePanel()}${linkPanel()}${adminPanel()}${classPanel()}<form class="panel" id="pf"><h3>${esc(C.name)} 비밀번호 바꾸기</h3><label for="np">새 비밀번호</label><input id="np" inputmode="numeric" autocomplete="off"><div><button class="pri" type="submit">바꾸기</button></div></form>
</div></div>
    <h2 style="margin-top:32px">수업 시간표</h2><div class="sched3"><form class="panel" id="tf"><h3>${esc(C.name)} 요일별 수업 시간</h3><p class="meta">수업하는 요일에 체크하고 시작 시간을 넣으세요. 시간표가 바뀌면 여기서 고치면 되고, 지난 출석 기록은 그대로 남아요.</p>${weekForm('c', C.schedule, C.name)}<div><button class="pri" type="submit">시간표 저장</button></div></form>
    <form class="panel" id="yf"><h3>다음 시간표 미리 넣기</h3><p class="meta">방학이나 새 학기처럼 시간표가 통째로 바뀔 때 써요. 시작 날짜가 되면 저절로 바뀌어요.${C.next_from ? ` 지금 ${kdate(C.next_from)}부터 바뀔 시간표가 들어 있어요: ${esc(sched(C.next_schedule))}` : ''}</p>
      <label for="yd">바뀌는 날짜</label><input id="yd" type="date" value="${esc(C.next_from || '')}">${weekForm('n', C.next_schedule || C.schedule, '다음')}
      <div class="row"><button class="pri" type="submit">다음 시간표 저장</button>${C.next_from ? '<button class="ghost" type="button" data-act="delnext">미리 넣은 것 지우기</button>' : ''}</div></form>
    <form class="panel" id="xf"><h3>그날만 바꾸기</h3><p class="meta">보강, 시간 변경, 휴강처럼 하루만 다를 때 써요.</p><label for="xd">날짜</label><input id="xd" type="date" value="${todayKST()}" min="${todayKST()}">
      <label for="xt">시작 시간 (휴강이면 비워 두기)</label><input id="xt" type="time"><div><button class="pri" type="submit">그날만 바꾸기</button></div>
      ${D.changes.length ? `<div class="list" style="margin-top:12px">${D.changes.map(x => `<div class="row" style="justify-content:space-between"><span>${kdate(x.day)} · ${x.start ? String(x.start).slice(0,5) + ' 시작' : '휴강'}</span><button class="ghost" type="button" data-act="delx" data-day="${x.day}">취소</button></div>`).join('')}</div>` : ''}</form></div>
    <h2 style="margin-top:32px">명단 (${D.students.length}명)</h2>${D.all.length ? `<div class="list">${D.all.map(s => `<div class="item"><div class="row" style="justify-content:space-between"><b>${s.school ? `<small class="meta" style="display:block;font-weight:400">${esc(s.school)}</small>` : ''}${esc(s.name)}</b><span class="row" style="gap:6px">${'school' in s ? `<input id="sc${s.id}" value="${esc(s.school || '')}" placeholder="학교 (예: OO중)" style="width:9em;min-height:40px"><button class="ghost" type="button" data-act="school" data-id="${s.id}">저장</button>` : ''}${'pin' in s ? (s.pin ? `<button class="ghost" type="button" data-act="pinreset" data-id="${s.id}" title="학생이 숫자 4개를 잊었을 때">숫자 지우기</button>` : '<span class="tag">숫자 아직</span>') : ''}<button class="ghost" type="button" data-act="toggle" data-id="${s.id}">${s.active ? '그만둠으로 바꾸기' : '다시 다님'}</button></span></div>
      <details><summary class="meta">${s.schedule ? '따로: ' + esc(sched(s.schedule)) : '반 시간표대로'} · 바꾸기</summary>${weekForm('s' + s.id, s.schedule || C.schedule, s.name)}<div class="row"><button class="pri" type="button" data-act="ssave" data-id="${s.id}">이 학생만 저장</button>${s.schedule ? `<button class="ghost" type="button" data-act="sreset" data-id="${s.id}">반 시간표 따르기</button>` : ''}</div></details>${famRow(s)}</div>`).join('')}</div>` : empty('아직 학생이 없어요.')}`
};

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || $('app').hidden) return;
  const a = b.dataset.act, id = +b.dataset.id; b.disabled = true;
  try {
    if (a === 'hkpick'){ curHw = id; render(); return; }
    if (a === 'bkfull' || a === 'bkgo'){ const bk = D.books.find(x => x.id === id); if (a === 'bkfull') bk.ctx = { ...bk.ctx, stop: false, full: true }; const inp = $('bkone'); inp.dataset.book = id; inp.value = ''; inp.click(); return; }
    if (a === 'bkdir1' || a === 'bkdir2'){ if (bkBusy) return; pickDir(a === 'bkdir2').catch(err => { if (err.name !== 'AbortError'){ prog('폴더를 읽지 못했어요. 다시 골라 주세요.'); console.error(err); } }); return; }
    if (a === 'essay'){ await q(sb.from('photo_grades').update({ judge: b.dataset.v }).eq('id', id)); toast('표시했어요'); }
    if (a === 'wset'){ await q(sb.from('photo_grades').update({ ok: b.dataset.v === '1', judge: 'teacher' }).eq('id', id)); toast('표시했어요'); }
    if (a === 'pgflip'){ const g = D.pgr.find(x => x.id === id); await q(sb.from('photo_grades').update({ ok: !g.ok, judge: 'teacher' }).eq('id', id)); toast(`${name(g.student_id)} ${g.num}번을 ${g.ok ? 'X' : 'O'}로 바꿨어요`); }
    if (a === 'bkgo'){ ingest(D.books.find(x => x.id === id)); return; }
    if (a === 'bkpeek'){ const p = parseInt($('bkp' + id).value, 10); let qy = sb.from('answer_bank').select('*').eq('book_id', id).order('page_from', { nullsFirst: false }).order('id').limit(80);
      if (p >= 1) qy = qy.lte('page_from', p).or(`page_to.gte.${p},and(page_to.is.null,page_from.gte.${p - 3})`);
      peek = { book: id, rows: await q(qy) }; render(); return; }
    if (a === 'bkdel'){ const bk = D.books.find(x => x.id === id); if (!confirm(`'${bk.title}' 정답지와 이 책으로 채점한 기록을 지울까요?`)) return; if (bk.pdf_path) await sb.storage.from('books').remove([bk.pdf_path]).catch(() => {}); await q(sb.from('books').delete().eq('id', id)); toast('지웠어요'); }
    if (a === 'hkset'){ const sid = +b.dataset.sid; await q(sb.from('hw_checks').upsert({ homework_id: curHw, student_id: sid, status: b.dataset.v, self: false, at: new Date().toISOString() }, { onConflict: 'homework_id,student_id' }));
      const k = chk(curHw, sid); if (k){ k.status = b.dataset.v; k.self = false; } else D.hwc.push({ homework_id: curHw, student_id: sid, status: b.dataset.v, self: false, wrong: null, wrong_self: true }); render(); return; }
    if (a === 'hkall'){ const rows = D.students.filter(st => { const k = chk(curHw, st.id); return !k || k.self || !k.status; }).map(st => ({ homework_id: curHw, student_id: st.id, status: chk(curHw, st.id)?.status || 'done', self: false }));
      if (rows.length) await q(sb.from('hw_checks').upsert(rows, { onConflict: 'homework_id,student_id' })); toast(`${rows.length}명을 기록했어요`); }
    if (a === 'hkans'){ const f = $('hka2').files[0], p = await upAnswer(f); if (!p){ toast('정답 사진을 먼저 골라 주세요'); return; } const h = D.hw.find(x => x.id === curHw), up = { answer_path: p };
      if (!h.answer_key){ toast('정답 사진을 읽는 중이에요…'); const t = await readKey(f, h.what), key = parseKey(t); if (key){ up.answer_text = t; up.answer_key = key; up.items = h.items || key.filter(Boolean).length; } }
      await q(sb.from('homeworks').update(up).eq('id', curHw)); toast(up.answer_key ? `정답 ${up.answer_key.filter(Boolean).length}문항을 읽어 넣었어요. 맞는지 한 번 봐 주세요` : '정답 사진을 올렸어요'); }
    if (a === 'tpush'){ try { await tpushOn(); } catch (e) { console.error(e); toast('켜지 못했어요. 다시 눌러 주세요'); } return; }
    if (a === 'cname'){ const v = document.querySelector(`[data-cn="${id}"]`).value.trim(); if (!v){ toast('반 이름을 적어 주세요'); return; } await q(sb.from('classes').update({ name: v }).eq('id', id)); await loadClasses(); C = classes.find(c => c.id === C.id); fillClassSelect(); toast('반 이름을 바꿨어요'); }
    if (a === 'cact'){ const c = classes.find(x => x.id === id); await q(sb.from('classes').update({ active: !c.active }).eq('id', id)); await loadClasses(); C = classes.find(x => x.id === C.id); fillClassSelect(); toast(c.active ? '반을 닫았어요. 학생 첫 화면에서 사라져요' : '반을 다시 열었어요'); }
    if (a === 'hktry'){ const fs = [...$('hkx').files].slice(0, 4); if (!fs.length){ toast('푼 페이지 사진을 골라 주세요'); return; } const h = D.hw.find(x => x.id === curHw), key = h.answer_key || [];
      $('hkxr').innerHTML = '<p class="meta">읽는 중이에요…</p>'; const { data } = await sb.auth.getSession();
      const r = await fetch('/api/read-answers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jwt: data.session?.access_token, n: key.length || h.items || 30, images: await shrinkAll(fs, { jwt: data.session?.access_token }) }) });
      const d = await r.json().catch(() => ({})); if (!r.ok){ $('hkxr').innerHTML = `<p class="err">읽지 못했어요 (${esc(d.error || r.status)})</p>`; return; }
      const nz = v => String(v ?? '').replace(/[①②③④⑤]/g, c => '①②③④⑤'.indexOf(c) + 1).replace(/\s|번/g, '').toLowerCase();
      $('hkxr').innerHTML = `<div class="ox">${d.answers.map((v, i) => { if (!v && !key[i]) return ''; const has = !!nz(key[i]), ok = has && nz(v) === nz(key[i]); return `<span class="${has ? (ok ? 'o' : 'x') : ''}">${i+1}<b>${has ? (ok ? 'O' : 'X') : '?'}</b><small>읽음 ${esc(v || '-')}${has ? ' / 정답 ' + esc(key[i]) : ''}</small></span>`; }).join('')}</div><p class="meta">AI가 읽은 답이에요. 기록은 남지 않아요.</p>`; return; }
    if (a === 'hkregrade'){ const sid = +b.dataset.sid; await q(sb.from('hw_checks').update({ answers: null, wrong: null, wrong_self: true }).eq('homework_id', curHw).eq('student_id', sid)); toast(`${name(sid)} 학생이 다시 채점할 수 있어요`); }
    if (a === 'hkkey'){ const t = $('hkt2').value.trim(), key = parseKey(t), h = D.hw.find(x => x.id === curHw);
      if (t && !key){ toast('정답을 두 개 이상, 띄어서 적어 주세요'); return; }
      await q(sb.from('homeworks').update({ answer_text: t || null, answer_key: key, items: key ? (h.items || key.filter(Boolean).length) : h.items }).eq('id', curHw)); toast(key ? `정답 ${key.filter(Boolean).length}문항을 저장했어요` : '정답 글을 지웠어요'); }
    if (a === 'hkok'){ await q(sb.from('homeworks').update({ by_student: null }).eq('id', curHw)); toast('선생님 숙제로 바꿨어요'); }
    if (a === 'hkdel'){ if (!confirm('이 숙제와 검사 기록을 지울까요?')) return; await q(sb.from('homeworks').delete().eq('id', curHw)); curHw = null; toast('지웠어요'); }
    if (a === 'close'){ const { data, error } = await sb.rpc('teacher_close_attendance', { p_class: C.name }); if (error) throw error; toast(data ? `${data}명을 결석으로 기록했어요` : '결석으로 기록할 학생이 없어요'); }
    if (a === 'view'){ const { data, error } = await sb.storage.from('submissions').createSignedUrl(b.dataset.path, 600); if (error) throw error; window.open(data.signedUrl, '_blank', 'noopener'); return; }
    if (a === 'ans'){ const v = $('a' + id).value.trim(); if (!v){ toast('답변을 적어 주세요'); return; } await q(sb.from('questions').update({ answer: v, answered_at: new Date().toISOString() }).eq('id', id)); toast('답변을 올렸어요'); }
    if (a === 'delv'){ await q(sb.from('videos').delete().eq('id', id)); toast('지웠어요'); }
    if (a === 'ssave'){ await q(sb.from('students').update({ schedule: readWeek('s' + id) }).eq('id', id)); toast('이 학생 시간표를 저장했어요'); }
    if (a === 'sreset'){ await q(sb.from('students').update({ schedule: null }).eq('id', id)); toast('반 시간표를 따르게 했어요'); }
    if (a === 'delnext'){ await q(sb.from('classes').update({ next_schedule: null, next_from: null }).eq('id', C.id)); C.next_schedule = C.next_from = null; toast('지웠어요'); }
    if (a === 'delx'){ await q(sb.from('day_changes').delete().eq('class_id', C.id).eq('day', b.dataset.day)); toast('취소했어요'); }
    if (a === 'school'){ await q(sb.from('students').update({ school: $('sc' + id).value.trim() || null }).eq('id', id)); toast('학교를 저장했어요'); }
    if (a === 'pinreset'){ const s = D.all.find(x => x.id === id); if (!confirm(`${s.name} 학생의 숫자 4개를 지울까요? 다음에 들어올 때 새로 정해요.`)) return; await q(sb.from('students').update({ pin_hash: null }).eq('id', id)); await q(sb.from('sessions').delete().eq('student_id', id)).catch(() => {}); toast(`${s.name} 숫자를 지웠어요. 반 링크로 다시 들어오면 새로 정해요`); }
    if (a === 'jcopy'){ const u = joinUrl(); try { await navigator.clipboard.writeText(u); toast('반 링크를 복사했어요. 단톡방에 붙여 넣으세요'); } catch { prompt('이 링크를 복사해 주세요', u); } return; }
    if (a === 'jprint'){ printQR(); return; }
    if (a === 'jnew'){ if (!confirm('반 링크를 새로 바꿀까요? 예전 링크와 QR은 더 못 써요. 이미 들어온 학생은 그대로예요.')) return; await q(sb.from('classes').update({ join_key: uid() }).eq('id', C.id)); await loadClasses(); C = classes.find(x => x.id === C.id); toast('새 링크를 만들었어요. 다시 보내 주세요'); }
    if (a === 'toggle'){ const s = D.all.find(x => x.id === id); await q(sb.from('students').update({ active: !s.active }).eq('id', id)); toast('바꿨어요'); }
    await load();
  } catch(err){ toast('저장하지 못했어요. 다시 눌러 주세요.'); console.error(err); }
  finally { b.disabled = false; }
});

document.addEventListener('change', async e => {
  if (!['bkdir','bkone'].includes(e.target.id) || !e.target.files.length || bkBusy) return;
  try { if (e.target.id === 'bkdir') await readFolder([...e.target.files].map(f => ({ file: f, rel: f.webkitRelativePath || f.name }))); else { const bk = D.books.find(x => x.id === +e.target.dataset.book); if (bk) await ingest(bk, e.target.files[0]); } }
  catch(err){ prog('읽다가 멈췄어요. 같은 폴더를 다시 고르면 다 읽은 책은 건너뛰고 이어서 읽어요.'); console.error(err); }
});
document.addEventListener('change', async e => {
  const el = e.target.closest('.bkans'); if (!el || $('app').hidden) return;
  const v = el.value.trim(), id = +el.dataset.id;
  try { if (v) await q(sb.from('answer_bank').update({ answer: v }).eq('id', id)); else { await q(sb.from('answer_bank').delete().eq('id', id)); el.closest('tr').remove(); } toast(v ? '정답을 고쳤어요' : '지웠어요'); }
  catch(err){ toast('저장하지 못했어요. 다시 적어 주세요.'); console.error(err); }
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

// 숙제를 적는 동안 학생 화면에 생길 답 버튼 수를 미리 보여 줘요
let hkT; const hkPeek = e => { if (!e.target.closest('#hkw,#hkb')) return; clearTimeout(hkT); hkT = setTimeout(async () => { const w = $('hkw')?.value.trim(), bk = +$('hkb')?.value, p = $('hkp'); if (!p) return; if (!w){ p.textContent = ''; return; }
  if (!bk){ p.textContent = '아래에서 문제집을 고르면 학생 화면에 답 버튼이 생겨요.'; return; }
  try { const r = await hwItems(null, bk, w), s = r.items.filter(x => x.t === 's').length; if ($('hkw')?.value.trim() !== w) return;
    p.textContent = r.items.length ? `답 버튼 ${r.items.length - s}문제${s ? `, 사진으로 낼 글 답 ${s}문제` : ''}가 생겨요.${r.miss.length ? ` 정답표에 없는 번호: ${r.miss.slice(0, 6).join(', ')}${r.miss.length > 6 ? ` 외 ${r.miss.length - 6}개` : ''}` : ''}` : '이 쪽의 문제를 정답표에서 못 찾았어요. 학생은 사진만 내게 돼요.'; } catch (err){ console.error(err); p.textContent = ''; } }, 400); };
document.addEventListener('input', hkPeek); document.addEventListener('change', hkPeek);
document.addEventListener('submit', async e => {
  const f = e.target.id; if (!['bkf','cf','hkf','sf','vf','mf','nf','pf','tf','xf','yf'].includes(f)) return; e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    if (f === 'bkf'){ const title = $('bkt').value.trim(), file = $('bkfile').files[0];
      if (!title || !file){ toast('문제집 이름과 PDF를 골라 주세요'); return; } if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf'){ toast('PDF 파일만 고를 수 있어요'); return; }
      const bk = { ...(await q(sb.from('books').insert({ title }).select()))[0], n: 0 }; ingest(bk, file); return; }
    if (f === 'cf'){ const nm = $('cn').value.trim(), pw = $('cp').value.trim(); if (!nm || pw.length < 4){ toast('반 이름과 4자리 이상 비밀번호를 적어 주세요'); return; }
      const { error } = await sb.rpc('teacher_add_class', { p_name: nm, p_pw: pw }); if (error) throw error; await loadClasses(); fillClassSelect(); toast(`${nm}을 만들었어요. 위에서 반을 바꿔 학생을 넣으세요`); }
    if (f === 'hkf'){
      const what = $('hkw').value.trim(); if (!what){ toast('무슨 숙제인지 한 줄 적어 주세요'); return; }
      const n = parseInt($('hkn').value, 10);
      const af = $('hka').files[0], answer_path = await upAnswer(af);
      let answer_text = $('hkt').value.trim() || null; if (!answer_text && af){ toast('정답 사진을 읽는 중이에요…'); answer_text = await readKey(af, what); }
      const row = { class_id: C.id, what, unit: $('hku').value.trim() || null, items: n >= 1 && n <= 200 ? n : null, due: $('hkd').value || null };
      if ($('hkb')?.value) row.book_id = +$('hkb').value;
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
      const kind = 'lesson', title = $('vt').value.trim(), url = $('vu').value.trim();
      if (!title || !ytId(url)){ toast('제목과 유튜브 링크를 확인해 주세요'); return; }
      await q(sb.from('videos').insert({ class_id: C.id, kind, title, youtube: url, unit: $('vn').value.trim() || null }));
      toast(`${C.name}에 올렸어요`);
    }
    if (f === 'mf'){
      const file = $('mfile').files[0], title = $('mt').value.trim() || file?.name; if (!file){ toast('올릴 파일을 골라 주세요'); return; }
      const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g,''); const path = `${C.id}/${uid()}.${ext}`;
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

bind({ get C(){ return C; }, get D(){ return D; }, load, render, nextLesson, books: () => { const u = id => (D.hw || []).findIndex(h => h.book_id === id); return [...(D.books || [])].sort((a, b) => (u(b.id) >= 0) - (u(a.id) >= 0) || u(a.id) - u(b.id)).map(b => b.title); }, units: () => [...new Set([...(D.hw || []).map(x => x.unit).filter(Boolean), ...UNITS])] });
// 관리자 링크(#k=…)로 열었으면 로그인 없이 들어가기. 열쇠는 주소창에서 바로 지워요
async function viaLink(tok){
  $('lerr').textContent = '관리자 링크로 들어가는 중이에요…';
  const err = await claim(tok);
  if (err){ $('lerr').textContent = err; return; }
  $('lerr').textContent = ''; start();
}
$('lkform')?.addEventListener('submit', e => { e.preventDefault(); const t = tokenIn($('lk').value); if (!t){ $('lerr').textContent = '받은 링크를 통째로 붙여 넣어 주세요.'; return; } viaLink(t); });
if (!DEMO) {
  const tok = tokenIn(location.hash);
  if (tok){ try { const m = document.querySelector('link[rel=manifest]'); if (m) m.href = '/api/nightly?k=' + tok; } catch {}   // 홈 화면에 추가해도 같은 링크로 열리게(아이폰은 앱·사파리 저장 공간이 따로)
    // 아이폰 사파리는 '홈 화면에 추가'할 때 지금 주소(#k=… 포함)를 그대로 쓰니, 사파리 탭에선 열쇠를 주소에 남겨 둬요. 홈 화면 앱 안에선 바로 지워요.
    const keep = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
    if (!keep) { try { history.replaceState(null, '', location.pathname + location.search); } catch {} }
    viaLink(tok); }
  else { const { data } = await sb.auth.getSession(); if (data.session) start(); }
  // 홈 화면 앱이 오래 쉬었다 열려도 로그인이 이어지게
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { sb.auth.startAutoRefresh(); sb.auth.getSession(); } else sb.auth.stopAutoRefresh(); });
}
