// 선생님 화면의 '오늘 리포트' 탭, 칠판 출석 번호, 숙제 말하기(녹음 → AI가 알아듣기), 수업 녹음 요약.
import { sb, esc, kdate, todayKST, toast } from './api.js';
import { planLine, planReset, loadViews, viewCell } from './plan.js';

const $ = id => document.getElementById(id);
const jwt = async () => (await sb.auth.getSession()).data.session?.access_token;
const post = async (url, body) => { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({ error: 'server' })); if (!r.ok || d.error) throw Object.assign(new Error(d.error || 'server'), { d }); return d; };
const aiErr = e => { const m = String(e.message); return m === 'ai_quota' ? '오늘 무료 AI 횟수가 다 찼어요. 내일 다시 하거나 직접 적어 주세요.' : m === 'no_ai_key' ? 'AI 키가 아직 없어요.' : m === 'nothing_heard' ? '말을 알아듣지 못했어요. 조금 더 크게, 천천히 다시 말해 주세요.' : m === 'ai_slow' ? '파일이 길어서 아직 정리 중이에요. 1~2분 뒤 다시 눌러 주세요.' : 'AI가 처리하지 못했어요. 다시 해 주세요.'; };

let ctx = null;   // { C, D, load, render, books, units, nextLesson }
export function bind(x){ ctx = x; }

// ---------- 데이터 (07_parents.sql 실행 전이면 조용히 비어 있음) ----------
export async function loadExtra(cid, ids){
  const since = new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10);
  const [code, reps, subs, exams, views] = await Promise.all([
    sb.from('class_codes').select('code').eq('class_id', cid).eq('day', todayKST()).maybeSingle(),
    sb.from('daily_reports').select('*').eq('class_id', cid).gte('day', since),
    ids.length ? sb.from('push_subs').select('student_id').in('student_id', ids) : { data: [] },
    sb.from('exams').select('*').eq('class_id', cid).gte('day', todayKST()).order('day'), loadViews(ids).catch(() => null)]);
  return { ready: !reps.error, code: code.data?.code || null, reps: reps.data || [], subs: subs.data || [], exams: exams.error ? null : exams.data || [], views };
}

// ---------- 칠판 출석 번호 (출결 탭 위) ----------
export function codePanel(){
  const { X } = ctx.D; if (!X?.ready) return '';
  return `<div class="panel" style="margin-bottom:20px"><div class="row" style="justify-content:space-between;align-items:center">
    <div><h3>오늘 출석 번호</h3><p class="meta">칠판에 적어 두면 학생은 이 번호를 쳐야 출석돼요. 번호를 안 만든 날은 누르기만 하면 돼요.</p></div>
    ${X.code ? `<b style="font-family:var(--disp);font-size:56px;letter-spacing:.12em;line-height:1">${esc(X.code)}</b>` : ''}</div>
    <div class="row"><button type="button" class="${X.code ? 'ghost' : 'acc'}" data-x="code">${X.code ? '번호 새로 만들기' : '오늘 번호 만들기'}</button></div></div>`;
}

// ---------- 숙제 말하기 ----------
export const micRow = () => `<div class="row" style="align-items:center"><button type="button" class="acc" data-x="mic" id="micb">말로 숙제 내기</button><span class="meta" id="mics">버튼을 누르고 "오투 3-1 14쪽 1번부터 8번, 15쪽 9번부터 13번, 다음 시간까지"처럼 말한 뒤 한 번 더 누르세요.</span></div><div id="heard"></div>`;
let rec = null;
async function micStart(){
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const ac = new (window.AudioContext || window.webkitAudioContext)(); const src = ac.createMediaStreamSource(stream); const proc = ac.createScriptProcessor(4096, 1, 1); const bufs = [];
  proc.onaudioprocess = e => bufs.push(new Float32Array(e.inputBuffer.getChannelData(0)));
  src.connect(proc); proc.connect(ac.destination);
  rec = { stream, ac, src, proc, bufs, stop: setTimeout(() => $('micb')?.click(), 90000) };
}
function micStop(){
  clearTimeout(rec.stop); rec.proc.disconnect(); rec.src.disconnect(); rec.stream.getTracks().forEach(t => t.stop());
  const rate = rec.ac.sampleRate; rec.ac.close(); const n = rec.bufs.reduce((a, b) => a + b.length, 0); const all = new Float32Array(n); let o = 0; rec.bufs.forEach(b => { all.set(b, o); o += b.length; }); rec = null;
  const R = 16000, k = rate / R, m = Math.floor(n / k), pcm = new Int16Array(m);
  for (let i = 0; i < m; i++){ let s = 0, c = 0; for (let j = Math.floor(i * k); j < Math.min(n, Math.floor((i + 1) * k)); j++){ s += all[j]; c++; } const v = Math.max(-1, Math.min(1, c ? s / c : 0)); pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff; }
  const buf = new ArrayBuffer(44 + pcm.length * 2), dv = new DataView(buf); const w = (p, s) => [...s].forEach((ch, i) => dv.setUint8(p + i, ch.charCodeAt(0)));
  w(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, R, true); dv.setUint32(28, R * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
  new Int16Array(buf, 44).set(pcm);
  let bin = ''; const u8 = new Uint8Array(buf); for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return { b64: btoa(bin), secs: m / R };
}
async function mic(b){
  if (!rec){
    try { await micStart(); } catch { toast('마이크를 쓸 수 없어요. 브라우저에서 마이크를 허용해 주세요'); return; }
    b.textContent = '다 말했어요'; b.classList.replace('acc', 'pri'); $('mics').textContent = '듣고 있어요… 다 말하면 버튼을 한 번 더 누르세요.'; return;
  }
  const { b64, secs } = micStop(); b.textContent = '말로 숙제 내기'; b.classList.replace('pri', 'acc');
  if (secs < 1){ $('mics').textContent = '너무 짧아요. 다시 눌러 말해 주세요.'; return; }
  b.disabled = true; $('mics').textContent = 'AI가 알아듣는 중이에요…';
  try {
    const r = await post('/api/hw-voice', { jwt: await jwt(), audio: b64, mime: 'audio/wav', books: ctx.books(), units: ctx.units(), today: todayKST(), next: ctx.nextLesson() });
    $('hkw').value = r.what || ''; if (r.unit) $('hku').value = r.unit; if (r.items) $('hkn').value = r.items; if (/^\d{4}-\d\d-\d\d$/.test(r.due || '')) $('hkd').value = r.due;
    const sel = $('hkb'); if (sel && r.book){ const o = [...sel.options].find(x => x.text === r.book); if (o) sel.value = o.value; }
    $('heard').innerHTML = `<div class="item hot" style="margin-top:8px"><p class="meta" style="margin:0">들은 말: “${esc(r.heard || '')}”</p>${r.unsure ? `<p style="margin:6px 0 0;font-weight:700">확인해 주세요: ${esc(r.unsure)}</p>` : ''}<p class="meta" style="margin:6px 0 0">아래 칸에 채워 넣었어요. 맞으면 맨 아래 '숙제 내기'를, 틀리면 고치거나 다시 말해 주세요.</p></div>`;
    $('mics').textContent = '';
    $('hkw').dispatchEvent(new Event('input', { bubbles: true }));
    $('hkw').focus();
  } catch (e) { $('mics').textContent = aiErr(e); }
  finally { b.disabled = false; }
}

// ---------- 오늘 리포트 ----------
// 풀이 과정 없이 (거의) 다 맞은 숙제. 기준은 16_auto_book_nowork.sql 의 _hw_score 와 같아요
export function noWork(gs){ const w = gs.filter(g => !g.ok).length, seen = gs.filter(g => typeof g.work === 'boolean'); return gs.length >= 5 && w <= gs.length * .1 && seen.length >= gs.length * .8 && seen.filter(g => g.work).length <= seen.length * .1; }
let day = null;
const wk = (sid, hid, off, t) => `<button type="button" class="ghost" data-x="workok" data-sid="${sid}" data-hid="${hid}" data-v="${off ? 1 : ''}" style="min-height:36px;padding:0 10px">${t}</button>`;
const parentUrl = s => `${location.origin}/p/${s.parent_key}`;
function lastHw(sid, d){
  const { hw, hwc, pgr } = ctx.D; if (!hw) return null;
  const list = hw.filter(h => h.given_on < d && (h.due || d) <= d).sort((a, b) => (b.due || '').localeCompare(a.due || '') || b.given_on.localeCompare(a.given_on) || b.id - a.id);
  for (const h of list){ const k = hwc.find(x => x.homework_id === h.id && x.student_id === sid); if (k?.wrong){
    const gs = (pgr || []).filter(g => g.homework_id === h.id && g.student_id === sid && g.ok !== null);
    return gs.length ? { h, k, n: gs.length, w: gs.filter(g => !g.ok).length, nw: noWork(gs) } : { h, k, n: h.items || h.answer_key?.length || null, w: k.wrong.length }; } }
  return null;
}
function stats(){
  const { pgr, hw, hwc, students } = ctx.D; const since = Date.now() - 60 * 864e5, m = {};
  const add = (sid, u, ok, n) => { if (!u) return; const r = (m[u] ||= {}); const c = (r[sid] ||= { ok: 0, n: 0 }); c.ok += ok; c.n += n; };
  (pgr || []).forEach(g => { if (g.ok !== null && g.section && new Date(g.at).getTime() > since) add(g.student_id, g.section, g.ok ? 1 : 0, 1); });
  (hwc || []).forEach(k => { const h = hw?.find(x => x.id === k.homework_id); if (!h?.unit || !h.items || !k.wrong) return; if ((pgr || []).some(g => g.homework_id === h.id && g.student_id === k.student_id)) return; add(k.student_id, h.unit, Math.max(0, h.items - k.wrong.length), h.items); });
  const units = Object.entries(m).map(([u, r]) => ({ u, n: Object.values(r).reduce((a, c) => a + c.n, 0), r })).filter(x => x.n >= 5).sort((a, b) => b.n - a.n).slice(0, 6);
  if (!units.length) return '';
  const cell = c => { if (!c || c.n < 2) return '<td class="c meta">-</td>'; const v = Math.round(c.ok / c.n * 100), a = Math.max(.06, Math.min(1, (100 - v) / 50)); return `<td class="c" style="background:rgba(255,90,54,${a.toFixed(2)});${a > .7 ? 'color:#fff;' : ''}font-weight:700" title="${c.ok}/${c.n}">${v}</td>`; };
  const avg = units.map(x => { const t = Object.values(x.r).reduce((a, c) => ({ ok: a.ok + c.ok, n: a.n + c.n }), { ok: 0, n: 0 }); return t; });
  const worst = units.map((x, i) => [x.u, avg[i].ok / avg[i].n]).sort((a, b) => a[1] - b[1])[0];
  return `<h2 style="margin-top:32px">반 전체 단원별 정답률</h2><p class="meta">최근 60일 채점 기준이에요. 진할수록 많이 틀렸어요. 지금 가장 약한 단원은 <b>${esc(worst[0])}</b> (${Math.round(worst[1] * 100)}%)예요.</p>
    <div class="scroll"><table><thead><tr><th>학생</th>${units.map(x => `<th class="c">${esc(x.u)}</th>`).join('')}</tr></thead><tbody>
    ${students.map(s => `<tr><td>${esc(s.name)}</td>${units.map(x => cell(x.r[s.id])).join('')}</tr>`).join('')}
    <tr><td><b>반 평균</b></td>${avg.map(cell).join('')}</tr></tbody></table></div>`;
}
// 오늘 낸 숙제(말로 낸 것 포함)로 '나간 진도'와 '오늘 배운 내용'을 저절로 채워요. 녹음 요약이나 선생님이 고친 글이 있으면 그걸 써요.
const todayHws = d => (ctx.D.hw || []).filter(h => !h.by_student && h.given_on === d).sort((a, b) => a.id - b.id);
function pageRange(h){
  const ps = []; String(h.what).replace(/(\d{1,4})\s*(?:[~\-–]\s*(\d{1,4}))?\s*쪽/g, (_, a, b) => { ps.push(+a); if (b) ps.push(+b); });
  if (!ps.length) return null;
  const bk = ctx.D.books?.find(b => b.id === h.book_id);
  const name = (bk?.title || String(h.what).split(/\d{1,4}\s*(?:[~\-–]\s*\d{1,4})?\s*쪽/)[0]).replace(/[,·\s]+$/, '').trim();
  return { name, from: Math.min(...ps), to: Math.max(...ps), book: h.book_id || null };
}
function autoPages(d){
  return todayHws(d).map(pageRange).filter(Boolean).map(r => `${r.name ? r.name + ' ' : ''}${r.from === r.to ? r.from : `${r.from}~${r.to}`}쪽`).join(', ');
}
// 코너 이름(확인 문제, 서술형 같은 것)은 빼고 단원 이름만
const corner = t => /문제|확인|평가|정리|연습|기출|서술|단답|실력|테스트|test|check|point|tip|정답|해설|부록|^\d+$/i.test(t);
let autoSum = null;
export async function rpAfter(){
  const t = $('rps'), rep = ctx.D.X?.reps?.find(r => r.day === day); if (!t || rep?.summary || t.value.trim()) return;
  const hs = todayHws(day); if (!hs.length) return;
  const key = day + ':' + hs.map(h => h.id).join(',');
  if (autoSum?.key !== key){
    const units = [...new Set(hs.map(h => h.unit).filter(Boolean))], secs = [];
    for (const r of hs.map(pageRange).filter(x => x?.book)){
      const { data } = await sb.from('answer_bank').select('section,page_from').eq('book_id', r.book).gte('page_from', r.from).lte('page_from', r.to).order('page_from').limit(400);
      (data || []).forEach(a => { const v = String(a.section || '').trim(); if (v && !corner(v) && !secs.includes(v)) secs.push(v); });
    }
    const lines = [];
    if (units.length) lines.push(`오늘은 ${units.join(', ')} 단원을 배웠어요.`);
    if (secs.length) lines.push(`배운 부분: ${secs.slice(0, 6).join(', ')}`);
    autoSum = { key, text: lines.join('\n') };
  }
  if (!autoSum.text) return;
  if ($('rps') === t && !t.value.trim()){ t.value = autoSum.text; const n = $('rpauto'); if (n) n.hidden = false; }
}
export function rpView(){
  const { D, C } = ctx, X = D.X;
  if (!X?.ready) return `<h2>오늘 리포트</h2><div class="empty">학부모 리포트를 쓰려면 Supabase SQL Editor 에서 supabase/07_parents.sql 을 한 번 실행해 주세요.</div>`;
  day ||= todayKST();
  const rep = X.reps.find(r => r.day === day), nx = (D.hw || []).filter(h => !h.by_student && h.given_on === day).sort((a, b) => b.id - a.id)[0];
  const subN = sid => X.subs.filter(s => s.student_id === sid).length;
  const rows = D.students.map(s => { const a = D.att.find(x => x.student_id === s.id && x.day === day), r = lastHw(s.id, day);
    return `<tr><td>${s.school ? `<small class="meta" style="display:block;line-height:1.1">${esc(s.school)}</small>` : ''}${esc(s.name)}</td><td class="c">${a ? (a.status === 'x' ? '<span class="tag no">결석</span>' : `${new Date(a.at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Seoul' })}${a.status === 'l' ? ' <span class="tag mid">지각</span>' : ''}`) : '<span class="meta">-</span>'}</td>
      <td>${r ? (r.n ? `<b>${r.n - r.w}/${r.n}</b> <span class="meta">${esc(r.h.what.slice(0, 16))}</span>${!r.nw ? '' : r.k.work_ok ? '<br><span class="meta">풀이 없음 문구는 뺐어요</span> ' + wk(s.id, r.h.id, false, '다시 넣기') : `<br><span class="tag no">풀이 과정 안 보임</span> <span class="meta">학부모님께 "풀이 과정 없이 ${Math.round((r.n - r.w) / r.n * 100)}% 맞혔습니다. 확인 부탁드립니다"가 같이 가요.</span> ` + wk(s.id, r.h.id, true, '이 문구 빼기')}` : `<span class="meta">${r.k.status === 'none' ? '안 함' : '했음'}</span>`) : '<span class="meta">채점 없음</span>'}</td>
      <td class="c">${subN(s.id) ? `<span class="tag yes">켬 ${subN(s.id)}</span>` : '<span class="meta">안 켬</span>'}</td>
      <td>${viewCell(X.views, s.id, rep?.sent_at)}</td>
      <td><button type="button" class="ghost" data-x="share" data-sid="${s.id}" style="min-height:36px;padding:0 10px">${subN(s.id) ? '링크' : '카톡으로 보내기'}</button></td></tr>`; }).join('');
  return `<div class="row" style="justify-content:space-between;align-items:end"><h2 style="margin:0">${kdate(day)} 리포트</h2><label class="meta" style="display:flex;gap:8px;align-items:center">날짜 <input type="date" id="rpd" value="${day}" max="${todayKST()}" style="width:auto"></label></div>
    <p class="meta">도착 알림은 학생이 출석하는 순간 바로 가요. 아래를 확인하고 '보내기'를 누르면 숙제 결과, 다음 숙제, 오늘 배운 내용이 학부모님께 한 번에 가요. 채점이 틀렸으면 숙제장이나 정답지 탭에서 먼저 고쳐 주세요.</p>
    ${D.students.length ? `<div class="scroll"><table><thead><tr><th>학생</th><th class="c">도착</th><th>지난 숙제 결과</th><th class="c">휴대폰 알림</th><th>리포트 봄 <span class="meta" style="font-weight:400">(선생님만)</span></th><th>학부모 링크</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">학생 명단을 먼저 넣어 주세요.</div>'}
    <div class="split" style="margin-top:20px">
     <div class="panel"><h3>다음 숙제</h3>${nx ? `<p style="margin:0;font-weight:700">${esc(nx.what)}</p><p class="meta">${nx.due ? '마감 ' + kdate(nx.due) : ''}${nx.unit ? ' · ' + esc(nx.unit) : ''}</p>` : `<p class="meta">이날 낸 숙제가 없어요. 숙제장 탭에서 '말로 숙제 내기'로 넣으면 여기 같이 가요.</p>`}
      <h3 style="margin-top:16px">오늘 배운 내용 <span class="meta" style="font-weight:400">(저절로 채워져요)</span></h3>
      ${(() => { const ap = !rep?.pages && autoPages(day); return `<label for="rpp">나간 진도 (교재·쪽)${ap ? ' <span class="tag">오늘 숙제에서 채움</span>' : ''}</label><input id="rpp" value="${esc(rep?.pages || ap || '')}" placeholder="숙제를 내거나 녹음을 올리면 저절로 들어가요">`; })()}
      <p class="meta" id="rpauto" hidden style="margin:6px 0 0">오늘 낸 숙제와 정답지 단원으로 채웠어요. 수업 녹음을 올리면 더 자세하게 바뀌어요.</p>
      <textarea id="rps" rows="6" placeholder="오늘 숙제를 내면 저절로 채워져요. 수업 녹음을 올리면 AI가 잡담은 빼고 더 자세히 정리해요.">${esc(rep?.summary || '')}</textarea>
      <div class="row"><button type="button" class="ghost" data-x="sumsave">고친 내용 저장</button></div></div>
     <div class="panel"><h3>수업 녹음 올리기</h3><p class="meta">휴대폰 녹음(음성)이나 영상 파일을 고르면 무료 AI가 수업 내용만 3~6줄로 정리해요. 반마다 따로, 2시간 안쪽 파일이 잘 돼요. 파일은 구글에 잠깐 올라갔다가 이틀 뒤 지워져요.</p>
      <label for="rpf">녹음 파일</label><input id="rpf" type="file" accept="audio/*,video/*,.m4a,.mp3,.wav">
      <div class="row"><button type="button" class="pri" data-x="rec">요약 만들기</button></div><p class="meta" id="rpst" role="status"></p></div></div>
    <div class="row" style="margin-top:16px;align-items:center"><button type="button" class="acc" data-x="send" style="min-height:52px;font-size:17px">확인했어요, 학부모님께 보내기</button>
     <span class="meta">${rep?.sent_at ? `${new Date(rep.sent_at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Seoul' })}에 보냈어요. 고친 뒤 다시 보내도 돼요.` : '아직 안 보냈어요.'}</span></div>
    ${examPanel()}
    ${stats()}`;
}

// 시험 일정: 학부모 화면에 D-day와 범위로 나가요 (09_parent_more.sql)
function examPanel(){
  const E = ctx.D.X.exams;
  if (!E) return `<div class="panel" style="margin-top:20px"><h3>시험 일정</h3><p class="meta">시험 날짜를 넣으려면 supabase/09_parent_more.sql 을 한 번 실행해 주세요.</p></div>`;
  const dd = d => { const n = Math.round((new Date(d + 'T00:00:00') - new Date(todayKST() + 'T00:00:00')) / 864e5); return n ? 'D-' + n : 'D-day'; };
  return `<div class="panel" style="margin-top:20px"><h3>시험 일정 <span class="meta" style="font-weight:400">학부모님 화면에 D-day와 범위가 나가요</span></h3>
    ${E.length ? `<div class="list" style="margin:10px 0">${E.map(e => `<div class="row" style="justify-content:space-between;align-items:center;border-top:1px solid var(--line);padding:8px 0"><div><b>${esc(e.name)}</b> <span class="tag mid">${dd(e.day)}</span><p class="meta" style="margin:2px 0 0">${kdate(e.day)}${e.range ? ' · ' + esc(e.range) : ''}${e.page_to ? ` · 끝 ${e.page_to}쪽` : ''}</p>${planLine(e)}</div><button type="button" class="ghost" data-x="exdel" data-id="${e.id}" style="min-height:36px">지우기</button></div>`).join('')}</div>` : '<p class="meta">아직 넣은 시험이 없어요.</p>'}
    <div class="split" style="gap:8px;margin-top:8px"><div><label for="exn">시험 이름</label><input id="exn" placeholder="예: 2학기 기말고사"></div><div><label for="exd">날짜</label><input id="exd" type="date" min="${todayKST()}"></div></div>
    <div class="split" style="gap:8px"><div><label for="exr">시험 범위</label><input id="exr" placeholder="예: 오투 120~180쪽, 학교 프린트 3~5"></div><div><label for="exp">범위 끝 쪽 <span class="meta" style="font-weight:400">(남은 수업마다 몇 쪽인지 계산)</span></label><input id="exp" inputmode="numeric" placeholder="예: 180"></div></div>
    <div class="row"><button type="button" class="pri" data-x="exadd">시험 넣기</button></div></div>`;
}

// 녹음 파일 → 구글에 바로 올리기 → 요약
function guessMime(f){ if (f.type) return f.type; const e = (f.name.split('.').pop() || '').toLowerCase(); return { m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'audio/webm' }[e] || 'audio/mpeg'; }
async function summarize(b){
  const f = $('rpf').files[0]; if (!f){ toast('녹음 파일을 먼저 골라 주세요'); return; }
  const st = $('rpst'), mime = guessMime(f), t = await jwt(); b.disabled = true;
  try {
    st.textContent = '올릴 준비 중이에요…';
    const { url } = await post('/api/lesson', { a: 'start', jwt: t, size: f.size, mime, name: f.name });
    const file = await new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('POST', url); x.setRequestHeader('X-Goog-Upload-Command', 'upload, finalize'); x.setRequestHeader('X-Goog-Upload-Offset', '0');
      x.upload.onprogress = e => { if (e.lengthComputable) st.textContent = `올리는 중 ${Math.round(e.loaded / e.total * 100)}%`; };
      x.onload = () => { try { const j = JSON.parse(x.responseText); if (x.status < 300 && j.file?.name) ok(j.file); else no(new Error('upload')); } catch { no(new Error('upload')); } };
      x.onerror = () => no(new Error('upload')); x.send(f); });
    st.textContent = 'AI가 듣고 정리하는 중이에요. 길면 몇 분 걸려요…';
    const r = await post('/api/lesson', { a: 'sum', jwt: t, file: file.name, mime, books: ctx.books?.() || [] });
    if (r.empty || !r.lines?.length){ st.textContent = '수업 내용을 거의 찾지 못했어요. 다른 파일인지 확인해 주세요.'; return; }
    $('rps').value = r.lines.join('\n'); if (r.pages && $('rpp') && (!$('rpp').value || !ctx.D.X.reps.find(x => x.day === day)?.pages)) $('rpp').value = r.pages; if ($('rpauto')) $('rpauto').hidden = true; await saveSummary(true);
    st.textContent = `정리했어요. 아래 '보내기' 전에 한 번 읽어 봐 주세요.${r.homework ? ` 녹음에서 들은 숙제: ${r.homework}` : ''}`;
    // 말습관 메모 (시험 삼아, 선생님만 봐요. 학부모님께는 안 가요)
    const hb = [].concat(r.habits || []).map(String).filter(Boolean).slice(0, 3);
    if (hb.length) st.insertAdjacentHTML('beforeend', `<details style="margin-top:8px"><summary>말습관 메모 (선생님만)</summary><ul style="margin:4px 0 0;padding-left:18px">${hb.map(h => `<li>${esc(h)}</li>`).join('')}</ul></details>`);
  } catch (e) { st.textContent = e.message === 'upload' ? '파일을 올리지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.' : aiErr(e); }
  finally { b.disabled = false; }
}
// 나간 진도는 리포트 줄에 따로 저장 (10_lesson_pages.sql 전이면 조용히 건너뜀)
async function savePages(){
  const v = $('rpp')?.value.trim() || null;
  const { error } = await sb.from('daily_reports').update({ pages: v }).eq('class_id', ctx.C.id).eq('day', day);
  if (error) console.warn(error); else { const r = ctx.D.X.reps.find(x => x.day === day); if (r) r.pages = v; }
}
async function saveSummary(quiet){
  const { error } = await sb.rpc('teacher_save_summary', { p_class: ctx.C.id, p_day: day, p_summary: $('rps').value }); if (error) throw error;
  await savePages();
  if (!quiet) toast('배운 내용을 저장했어요');
  const X = ctx.D.X, r = X.reps.find(x => x.day === day); if (r) r.summary = $('rps').value; else X.reps.push({ class_id: ctx.C.id, day, summary: $('rps').value, sent_at: null });
  if (r?.sent_at) fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jwt: await jwt() }) }).catch(() => {});
}
async function send(b){
  b.disabled = true;
  try {
    const { data, error } = await sb.rpc('teacher_send_report', { p_class: ctx.C.id, p_day: day, p_summary: $('rps').value }); if (error) throw error;
    await savePages();
    const p = await post('/api/push', { jwt: await jwt() }).catch(() => ({ sent: 0 }));
    toast(`${data}명에게 보냈어요${p.sent ? ` (휴대폰 알림 ${p.sent}개)` : ''}. 알림 안 켠 집은 '카톡으로 보내기'를 눌러 주세요`);
    await ctx.load();
  } catch (e) { console.error(e); toast('보내지 못했어요. 다시 눌러 주세요.'); }
  finally { b.disabled = false; }
}
async function share(sid){
  const s = ctx.D.all.find(x => x.id === sid); if (!s?.parent_key){ toast('07_parents.sql 을 먼저 실행해 주세요'); return; }
  const url = parentUrl(s), text = `S과학수학학원 ${s.name} 학생 학부모님, 수업 리포트 링크예요. 열어서 '알림 받기'를 누르시면 도착 시각과 리포트가 휴대폰으로 와요.`;
  if (navigator.share){ try { await navigator.share({ title: `${s.name} 학생 리포트`, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('링크를 복사했어요. 카톡 대화방에 붙여 넣으세요'); } catch { prompt('이 링크를 복사해 카톡으로 보내 주세요', url); }
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-x]'); if (!b || !ctx) return;
  const x = b.dataset.x;
  try {
    if (x === 'mic') return mic(b);
    if (x === 'code'){ b.disabled = true; const { data, error } = await sb.rpc('teacher_new_code', { p_class: ctx.C.id }); if (error) throw error; ctx.D.X.code = data; ctx.render(); toast(`오늘 출석 번호는 ${data}예요. 칠판에 적어 주세요`); }
    if (x === 'rec') return summarize(b);
    if (x === 'sumsave') return saveSummary(false);
    if (x === 'send') return send(b);
    if (x === 'share') return share(+b.dataset.sid);
    if (x === 'exadd'){ const name = $('exn').value.trim(), d = $('exd').value, range = $('exr').value.trim() || null, pto = parseInt($('exp')?.value) || parseInt((range || '').match(/(\d+)\s*쪽/)?.[1]) || null;
      if (!name || !d){ toast('시험 이름과 날짜를 넣어 주세요'); return; }
      b.disabled = true; let { error } = await sb.from('exams').insert({ class_id: ctx.C.id, name, day: d, range, ...(pto ? { page_to: pto } : {}) }); if (error && pto) ({ error } = await sb.from('exams').insert({ class_id: ctx.C.id, name, day: d, range })); if (error) throw error; planReset(ctx.C.id);
      ctx.D.X = await loadExtra(ctx.C.id, ctx.D.students.map(s => s.id)); ctx.render(); toast('시험을 넣었어요'); }
    if (x === 'workok'){ b.disabled = true; const v = !!b.dataset.v, { error } = await sb.from('hw_checks').update({ work_ok: v }).eq('homework_id', +b.dataset.hid).eq('student_id', +b.dataset.sid); if (error) throw error;
      ctx.D.hwc.find(k => k.homework_id === +b.dataset.hid && k.student_id === +b.dataset.sid).work_ok = v; ctx.render(); toast(v ? '문구를 뺐어요' : '문구를 다시 넣었어요'); }
    if (x === 'exdel'){ b.disabled = true; const { error } = await sb.from('exams').delete().eq('id', +b.dataset.id); if (error) throw error;
      ctx.D.X.exams = ctx.D.X.exams.filter(e => e.id !== +b.dataset.id); ctx.render(); toast('지웠어요'); }
  } catch (err) { console.error(err); toast('저장하지 못했어요. 다시 눌러 주세요.'); b.disabled = false; }
});
document.addEventListener('change', e => { if (e.target.id === 'rpd' && ctx){ day = e.target.value || todayKST(); ctx.render(); } });
