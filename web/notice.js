// 선생님 화면 '오늘 리포트' 탭 맨 위: 학부모 공지 한 번에 보내기 (15_wrong_notice.sql)
// 보내면 고른 반 학부모님 휴대폰으로 알림이 가고, 학부모 화면 맨 위에 2주 동안 보여요. 알림 안 켠 집은 단톡방에 붙여 넣을 글을 복사해요.
import { sb, esc, toast } from './api.js';

let S = null, recent, open = false;   // recent: undefined 아직 안 읽음 / 'wait' 읽는 중 / null 표 없음(15 SQL 전) / 배열
const $ = id => document.getElementById(id);
const when = t => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Seoul' });

async function loadRecent(){
  recent = 'wait';
  const r = await sb.from('notices').select('*').order('made_at', { ascending: false }).limit(20);
  recent = r.error ? null : r.data; S.render();
}

export function noticePanel(C, classes, render){
  S = { C, classes, render };
  if (recent === undefined) loadRecent();
  if (!Array.isArray(recent)) return '';
  const cname = id => id == null ? '모든 반' : (classes.find(c => c.id === id)?.name || '');
  const seen = new Set(), list = recent.filter(n => { const k = n.title + '\n' + n.body; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 5)
    .map(n => ({ ...n, to: recent.filter(m => m.title === n.title && m.body === n.body && Math.abs(new Date(m.made_at) - new Date(n.made_at)) < 6e4).map(m => cname(m.class_id)).join(', ') }));
  return `<details class="panel" style="margin-bottom:20px"${open ? ' open' : ''} id="ntc"><summary><b style="font-size:17px">학부모 공지 보내기</b> <span class="meta" style="margin-left:6px">휴원, 보강, 방학 일정처럼 모두에게 알릴 때</span></summary>
    <label for="ntt">제목</label><input id="ntt" maxlength="60" placeholder="예: 12월 24~26일 휴원">
    <label for="ntb">내용</label><textarea id="ntb" rows="4" maxlength="1000" placeholder="예: 크리스마스 연휴로 24~26일은 수업이 없어요. 27일부터 평소대로 해요."></textarea>
    <fieldset style="border:0;padding:0;margin:0;display:flex;gap:16px;flex-wrap:wrap"><legend class="meta" style="padding:0">누구에게</legend>
      <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="ntw" value="one" checked style="width:auto">${esc(C.name)} 학부모님만</label>
      <label style="display:flex;gap:6px;align-items:center"><input type="radio" name="ntw" value="all" style="width:auto">모든 반 학부모님</label></fieldset>
    <div class="row"><button type="button" class="acc" data-n="send">학부모님께 보내기</button><button type="button" class="ghost" data-n="copy">단톡방용 글 복사</button></div>
    <p class="meta">알림을 켠 집은 휴대폰으로 바로 가고, 학부모 화면 맨 위에도 2주 동안 보여요. 알림 안 켠 집이 있으면 '단톡방용 글 복사'로 카톡에 붙여 넣으세요.</p>
    ${list.length ? `<h3 style="margin-top:8px">최근 보낸 공지</h3><div class="list">${list.map(n => `<div class="item" style="padding:10px 12px"><b>${esc(n.title)}</b><p class="meta" style="margin:2px 0">${when(n.made_at)} · ${esc(n.to)}</p><p style="margin:0;white-space:pre-line">${esc(n.body)}</p></div>`).join('')}</div>` : ''}</details>`;
}

const text = () => { const t = $('ntt').value.trim(), b = $('ntb').value.trim(); return { t, b, all: document.querySelector('input[name=ntw]:checked')?.value === 'all' }; };

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-n]'); if (!b || !S) return;
  const { t, b: body, all } = text();
  if (!t || !body){ toast('제목과 내용을 넣어 주세요'); return; }
  if (b.dataset.n === 'copy'){ const s = `[S과학수학학원 공지] ${t}\n${body}`; try { await navigator.clipboard.writeText(s); toast('복사했어요. 단톡방에 붙여 넣으세요'); } catch { prompt('이 글을 복사해 주세요', s); } return; }
  if (b.dataset.n !== 'send') return;
  if (!confirm(`${all ? '모든 반' : S.C.name} 학부모님께 보낼까요?\n\n${t}\n${body}`)) return;
  b.disabled = true;
  try {
    const { data, error } = await sb.rpc('teacher_notice', { p_classes: all ? [] : [S.C.id], p_title: t, p_body: body }); if (error) throw error;
    const jwt = (await sb.auth.getSession()).data.session?.access_token;
    const p = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jwt }) }).then(r => r.json()).catch(() => ({ sent: 0 }));
    toast(`${data}명 학부모님께 보냈어요${p.sent ? ` (휴대폰 알림 ${p.sent}개)` : ''}`);
    open = true; recent = undefined; loadRecent();
  } catch (err) { console.error(err); toast(String(err.message).includes('teacher_notice') || String(err.code) === 'PGRST202' ? '먼저 supabase/15_wrong_notice.sql 을 실행해 주세요' : '보내지 못했어요. 다시 눌러 주세요.'); }
  finally { b.disabled = false; }
});
document.addEventListener('toggle', e => { if (e.target.id === 'ntc') open = e.target.open; }, true);
