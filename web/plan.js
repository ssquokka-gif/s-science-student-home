// 선생님 화면 보조 기능 (16_plan_alerts.sql)
//  * 시험 범위 역산: 시험 전날까지 남은 수업과 지금 나간 쪽으로 '한 번에 몇 쪽'
//  * 출결 탭 위: 휴강·보강·시간 변경을 누르면 학부모님께 바로 알림, 요즘 달라진 학생(선생님만)
//  * 시험 전날 알림: 선생님 화면이 열리면 내일 시험을 한 번만 알려요
//  * 학부모가 리포트를 열어 봤는지 (선생님만)
import { sb, esc, kdate, todayKST, toast } from './api.js';

const $ = id => document.getElementById(id);
const plans = {};          // 반 id → teacher_exam_plan 결과 (null = 16 SQL 전)
const loading = {};
let S = null;              // { C, D, render }
const jwt = async () => (await sb.auth.getSession()).data.session?.access_token;
const push = async () => fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jwt: await jwt() }) }).then(r => r.json()).catch(() => ({ sent: 0 }));
const WD = '일월화수목금토';
const md = d => { const x = new Date(d + 'T00:00:00'); return `${x.getMonth() + 1}/${x.getDate()}(${WD[x.getDay()]})`; };

export function bindPlan(C, D, render){ S = { C, D, render }; }

// ---------- 시험 범위 역산 ----------
async function loadPlan(cid){
  if (loading[cid]) return; loading[cid] = true;
  const { data, error } = await sb.rpc('teacher_exam_plan', { p_class: cid });
  plans[cid] = error ? null : data; loading[cid] = false; S?.render();
}
export const planReset = cid => { delete plans[cid]; };
const lastPage = t => { const n = String(t || '').match(/\d+/g); return n ? +n[n.length - 1] : null; };
export function planLine(e){
  if (!S) return '';
  const cid = S.C.id; if (!(cid in plans)){ loadPlan(cid); return ''; }
  const P = plans[cid]; if (!P) return '';
  const days = P.exams.find(x => x.id === e.id)?.days || [], now = lastPage(P.pages?.pages);
  const head = `<p class="meta" style="margin:4px 0 0">시험 전 남은 수업 <b>${days.length}번</b>${days.length ? ` (${days.slice(0, 6).map(md).join(', ')}${days.length > 6 ? ' …' : ''})` : ''}`;
  if (!e.page_to) return head + ` · 범위 끝 쪽을 넣으면 한 번에 몇 쪽씩 나가야 하는지 알려 드려요.</p>`;
  if (now == null) return head + ` · 아직 나간 진도가 없어 계산을 못 해요. 리포트의 '나간 진도'에 쪽을 적어 주세요.</p>`;
  const left = e.page_to - now;
  if (left <= 0) return head + ` · 범위 끝(${e.page_to}쪽)까지 이미 나갔어요. 남은 수업은 복습에 쓰면 돼요.</p>`;
  if (!days.length) return head + ` · ${left}쪽이 남았는데 남은 수업이 없어요. 보강을 잡아 주세요.</p>`;
  const per = Math.ceil(left / days.length);
  return head + ` · 지금 ${now}쪽, 끝 ${e.page_to}쪽까지 ${left}쪽 → <b style="color:var(--acc)">수업마다 ${per}쪽</b>${per >= 15 ? ' (빠듯해요. 보강을 생각해 보세요)' : ''}</p>`;
}

// ---------- 휴강·보강·시간 변경 ----------
export function dayPanel(){
  if (!S) return '';
  return `<details class="panel" style="margin-bottom:20px" id="dayp"><summary><b style="font-size:17px">휴강·보강 알리기</b> <span class="meta" style="margin-left:6px">누르면 시간표가 바뀌고 학부모님께 알림이 가요</span></summary>
    <div class="split" style="gap:8px;margin-top:8px"><div><label for="dyd">날짜</label><input id="dyd" type="date" value="${todayKST()}" min="${todayKST()}"></div><div><label for="dyt">시작 시간 (보강·시간 변경)</label><input id="dyt" type="time"></div></div>
    <label style="display:flex;gap:6px;align-items:center;font-weight:500"><input id="dyn" type="checkbox" checked style="width:auto;min-height:0"> 학부모님께 알림 보내기</label>
    <div class="row"><button type="button" class="acc" data-p="off">휴강</button><button type="button" class="pri" data-p="extra">보강</button><button type="button" class="ghost" data-p="move">시간만 변경</button></div></details>`;
}

// ---------- 요즘 달라진 학생 (선생님만) ----------
// 최근 2주와 그 전 4주를 비교: 결석·지각, 숙제 안 함, 정답률
export function watchPanel(){
  if (!S) return '';
  const { D } = S, now = Date.now(), d14 = new Date(now - 14 * 864e5).toISOString().slice(0, 10), d42 = new Date(now - 42 * 864e5).toISOString().slice(0, 10);
  const out = [];
  D.students.forEach(s => {
    const why = [], A = D.att.filter(a => a.student_id === s.id);
    const rec = A.filter(a => a.day >= d14), prev = A.filter(a => a.day >= d42 && a.day < d14), bad = L => L.filter(a => a.status !== 'o');
    const rb = bad(rec), pb = bad(prev);
    if (rb.length >= 2 && rb.length / rec.length > (prev.length ? pb.length / prev.length : 0) + .15)
      why.push(`최근 2주 결석·지각 ${rb.length}번 (${rb.map(a => md(a.day) + (a.status === 'x' ? ' 결석' : ' 지각')).join(', ')})${prev.length ? `, 그 전 4주는 ${pb.length}번` : ''}`);
    if (D.hw){
      const H = D.hw.filter(h => !h.by_student && (h.due || h.given_on) < todayKST());
      const miss = (from, to) => { const L = H.filter(h => (h.due || h.given_on) >= from && (h.due || h.given_on) < to); return { n: L.length, m: L.filter(h => { const k = D.hwc.find(x => x.homework_id === h.id && x.student_id === s.id); return !k || k.status === 'none' || (!k.status && !k.wrong); }).length }; };
      const a = miss(d14, '9999'), b = miss(d42, d14);
      if (a.m >= 2 && a.m / Math.max(1, a.n) > b.m / Math.max(1, b.n) + .2) why.push(`최근 숙제 ${a.n}개 중 ${a.m}개 안 했거나 안 냄${b.n ? ` (그 전엔 ${b.n}개 중 ${b.m}개)` : ''}`);
    }
    const G = (D.pgr || []).filter(g => g.student_id === s.id && g.ok !== null), t = g => g.at.slice(0, 10);
    const g1 = G.filter(g => t(g) >= d14), g0 = G.filter(g => t(g) >= d42 && t(g) < d14), rate = L => L.filter(g => g.ok).length / L.length;
    if (g1.length >= 10 && g0.length >= 10 && rate(g0) - rate(g1) >= .15) why.push(`정답률 ${Math.round(rate(g0) * 100)}% → ${Math.round(rate(g1) * 100)}%`);
    if (why.length) out.push({ s, why });
  });
  if (!out.length) return '';
  return `<div class="panel" style="margin-bottom:20px;border-color:var(--acc)"><h3>요즘 달라진 학생 <span class="meta" style="font-weight:400">선생님만 보여요 · 최근 2주를 그 전 4주와 비교</span></h3>
    <div class="list">${out.map(x => `<div style="border-top:1px solid var(--line);padding:8px 0"><b>${esc(x.s.name)}</b><ul style="margin:4px 0 0;padding-left:18px">${x.why.map(w => `<li class="meta" style="color:var(--ink)">${esc(w)}</li>`).join('')}</ul></div>`).join('')}</div></div>`;
}

// ---------- 시험 전날 알림 (하루 한 번) ----------
export async function examEve(){
  const k = 'ss-eve-' + todayKST(); try { if (localStorage.getItem(k)) return; } catch {}
  const { data, error } = await sb.rpc('teacher_exam_eve'); if (error) return;
  try { localStorage.setItem(k, '1'); } catch {}
  if (data > 0){ const p = await push(); toast(`내일 시험 알림을 ${data}명 학부모님께 보냈어요${p.sent ? ` (휴대폰 ${p.sent}개)` : ''}`); }
}

// ---------- 학부모가 리포트를 열어 봤는지 ----------
export async function loadViews(ids){
  if (!ids.length) return [];
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const r = await sb.from('parent_views').select('student_id,at').in('student_id', ids).gte('at', since).order('at', { ascending: false });
  return r.error ? null : r.data;
}
// sent: 그날 리포트를 보낸 때. 그 뒤에 열었으면 '봤어요'
export function viewCell(views, sid, sent){
  if (!views) return '<span class="meta">-</span>';
  const v = views.find(x => x.student_id === sid);
  const t = v ? new Date(v.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Seoul' }) : '';
  if (sent && v && new Date(v.at) >= new Date(sent)) return `<span class="tag yes">봤어요</span> <span class="meta">${t}</span>`;
  if (sent) return `<span class="tag no">아직</span>${v ? ` <span class="meta">마지막 ${t}</span>` : ''}`;
  return v ? `<span class="meta">마지막 ${t}</span>` : '<span class="meta">연 적 없음</span>';
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-p]'); if (!b || !S) return;
  const kind = b.dataset.p, d = $('dyd').value, t = $('dyt').value || null, notify = $('dyn').checked;
  if (!d){ toast('날짜를 골라 주세요'); return; }
  if (kind !== 'off' && !t){ toast('시작 시간을 넣어 주세요'); $('dyt').focus(); return; }
  const what = { off: '휴강', extra: `${t} 보강`, move: `${t} 시작으로 변경` }[kind];
  if (!confirm(`${kdate(d)} ${S.C.name} ${what}${notify ? '\n학부모님께 알림도 보낼까요?' : '\n(알림은 안 보내요)'}`)) return;
  b.disabled = true;
  try {
    const { data, error } = await sb.rpc('teacher_day_change', { p_class: S.C.id, p_day: d, p_start: kind === 'off' ? null : t, p_kind: kind, p_notify: notify }); if (error) throw error;
    const p = notify ? await push() : { sent: 0 };
    toast(`${kdate(d)} ${what}로 바꿨어요${notify ? ` · ${data}명 학부모님께 알림${p.sent ? `(휴대폰 ${p.sent}개)` : ''}` : ''}`);
    delete plans[S.C.id]; S.D.changes = (await sb.from('day_changes').select('*').eq('class_id', S.C.id).gte('day', todayKST()).order('day')).data || S.D.changes; S.render();
  } catch (err) { console.error(err); toast(String(err.message).includes('teacher_day_change') ? '먼저 supabase/16_plan_alerts.sql 을 실행해 주세요' : '저장하지 못했어요. 다시 눌러 주세요.'); }
  finally { b.disabled = false; }
});
