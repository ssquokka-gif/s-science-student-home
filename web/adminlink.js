// 관리자 링크 (27_admin_link.sql): 이메일·비밀번호 없이 개인 링크로 선생님 화면 열기
//  링크 모양: https://주소/teacher#k=48자리열쇠  (# 뒤는 서버로 가지 않아 기록에 안 남아요)
//  처음 연 기기는 익명 계정으로 들어가고, 그 계정이 링크의 선생님으로 등록돼요. 그 기기에선 그 뒤로 계속 열려요.
import { sb, esc, toast, kdate } from './api.js';

const KEY = /^[0-9a-f]{48}$/;
export const linkOf = tok => `${location.origin}/teacher#k=${tok}`;

// 주소(또는 붙여 넣은 글)에서 열쇠 꺼내기
export function tokenIn(text){ const m = String(text || '').match(/[#&?]k=([0-9a-f]{48})/) || String(text || '').trim().match(/^([0-9a-f]{48})$/); return m ? m[1] : null; }

function device(){
  const u = navigator.userAgent;
  const os = /iPhone/.test(u) ? '아이폰' : /iPad/.test(u) ? '아이패드' : /Android/.test(u) ? (/Mobile/.test(u) ? '안드로이드 폰' : '안드로이드 태블릿') : /Windows/.test(u) ? '윈도우 PC' : /Mac/.test(u) ? '맥' : '기기';
  const br = /SamsungBrowser/.test(u) ? '삼성 인터넷' : /KAKAOTALK/.test(u) ? '카카오톡' : /NAVER/.test(u) ? '네이버' : /Edg\//.test(u) ? '엣지' : /CriOS|Chrome/.test(u) ? '크롬' : /Safari/.test(u) ? '사파리' : '';
  return `${os}${br ? ' ' + br : ''}${matchMedia('(display-mode: standalone)').matches ? ' 홈 화면 앱' : ''}`;
}

// 링크로 들어오기. 돌려주는 값: null(성공) 또는 보여 줄 오류 문장
export async function claim(tok){
  let { data } = await sb.auth.getSession();
  if (data.session){ const { data: ok } = await sb.rpc('is_teacher'); if (ok === true) return null; }   // 이미 선생님으로 들어와 있으면 그대로
  if (!data.session){
    const r = await sb.auth.signInAnonymously();
    if (r.error) return /anonymous/i.test(r.error.message) ? '관리자 링크 기능이 아직 켜지지 않았어요. 원장님께 말해 주세요.' : '지금 연결하지 못했어요. 인터넷을 확인하고 링크를 다시 열어 주세요.';
  }
  const { data: res, error } = await sb.rpc('admin_link_claim', { p_token: tok, p_device: device() });
  if (error) return /admin_link_claim|PGRST202/.test(String(error.message) + error.code) ? '관리자 링크 기능이 아직 준비되지 않았어요. 원장님께 말해 주세요.' : '지금 연결하지 못했어요. 링크를 다시 열어 주세요.';
  if (res === 'ok') return null;
  await sb.auth.signOut();
  return res === 'full' ? '이 링크로 들어올 수 있는 기기 수가 다 찼어요. 원장님께 새 링크를 받아 주세요.'
       : '쓸 수 없는 링크예요. 꺼졌거나 새로 바뀐 링크일 수 있어요. 원장님께 새 링크를 받아 주세요.';
}

// ---------- 선생님 화면 '학생·반 설정' 탭의 관리자 링크 칸 ----------
let rows = null, owner = null, fresh = null, R = null;   // rows: null 아직 / false SQL 전 / []
async function load(){
  rows = 'wait';
  const o = await sb.rpc('is_teacher_owner');
  if (o.error){ rows = false; R?.(); return; }
  owner = o.data === true;
  if (!owner){ rows = []; R?.(); return; }
  const r = await sb.rpc('teacher_admin_links'); rows = r.error ? false : r.data; R?.();
}
export function bindAdmin(render){ R = render; if (rows === null) load(); }

const ago = t => { if (!t) return '아직 안 씀'; const m = (Date.now() - new Date(t)) / 60000; return m < 60 ? '방금 씀' : m < 1440 ? `${Math.floor(m / 60)}시간 전 씀` : `${kdate(t)} 씀`; };
export function adminPanel(){
  if (rows === null || rows === 'wait') return `<div class="panel"><h3>관리자 링크</h3><p class="meta">불러오는 중이에요…</p></div>`;
  if (rows === false) return `<div class="panel"><h3>관리자 링크</h3><p class="meta">supabase/27_admin_link.sql 을 한 번 실행하면 생겨요.</p></div>`;
  if (!owner) return `<div class="panel"><h3>관리자 링크</h3><p class="meta">이 기기는 관리자 링크로 들어왔어요. 링크를 만들거나 끄는 건 원장님 계정에서만 돼요.</p></div>`;
  return `<form class="panel" id="alf"><h3>관리자 링크</h3>
    <p class="meta">이메일·비밀번호 없이 링크만 열면 선생님 화면이 열려요. 한 번 연 기기에선 계속 열려요. 링크가 새면 학생 정보를 다 볼 수 있으니 본인에게만 따로 보내고, 의심되면 바로 '다시 발급'을 누르세요(옛 링크와 그 링크로 들어온 기기는 바로 막혀요).</p>
    ${fresh ? `<div class="panel" style="background:var(--grid)"><b>${esc(fresh.name)} 링크 (지금 한 번만 보여요)</b><input readonly value="${esc(linkOf(fresh.tok))}" aria-label="새 관리자 링크" onclick="this.select()"><div class="row"><button class="pri" type="button" data-al="copy">링크 복사</button><button class="ghost" type="button" data-al="hide">다 보냈어요</button></div></div>` : ''}
    ${rows.length ? `<div class="list">${rows.map(l => `<div class="row" style="justify-content:space-between;align-items:center"><span><b>${esc(l.name)}</b> <span class="meta">기기 ${l.devices}/${l.max_devices} · ${ago(l.last_used)}</span>${l.can_manage ? ' <span class="tag">관리 권한</span>' : ''}${l.mine ? ' <span class="tag yes">이 기기</span>' : ''}</span><span class="row"><button class="ghost" type="button" data-al="renew" data-id="${l.id}">다시 발급</button><button class="ghost" type="button" data-al="off" data-id="${l.id}">끄기</button></span></div>`).join('')}</div>` : '<p class="meta">아직 만든 링크가 없어요.</p>'}
    <label for="aln">누구 링크인가요</label><input id="aln" maxlength="30" placeholder="예: 원장 휴대폰, 김선생님">
    <label for="alm">들어올 수 있는 기기 수</label><select id="alm" style="width:auto"><option value="1">1대</option><option value="2">2대</option><option value="3" selected>3대</option><option value="5">5대</option></select>
    <label class="row" style="align-items:center;gap:8px"><input type="checkbox" id="alc" style="width:auto"> 이 링크로도 관리자 링크를 만들고 끌 수 있게 (원장님 본인 링크만)</label>
    <div><button class="pri" type="submit">링크 만들기</button></div></form>`;
}

const show = (name, tok) => { fresh = { name, tok }; R?.(); };
document.addEventListener('submit', async e => {
  if (e.target.id !== 'alf') return; e.preventDefault();
  const name = document.getElementById('aln').value.trim(); if (!name){ toast('누구 링크인지 적어 주세요'); return; }
  const btn = e.submitter; if (btn) btn.disabled = true;
  try {
    const { data, error } = await sb.rpc('teacher_admin_link_new', { p_name: name, p_manage: document.getElementById('alc').checked, p_max: +document.getElementById('alm').value });
    if (error) throw error; await load(); show(name, data); toast('링크를 만들었어요. 복사해서 그분께만 보내 주세요');
  } catch (err){ console.error(err); toast('만들지 못했어요. 다시 눌러 주세요.'); }
  finally { if (btn) btn.disabled = false; }
}, true);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-al]'); if (!b) return;
  const a = b.dataset.al, id = +b.dataset.id, l = Array.isArray(rows) && rows.find(x => x.id === id);
  if (a === 'copy'){ const u = linkOf(fresh.tok); try { await navigator.clipboard.writeText(u); toast('복사했어요. 카톡 등으로 그분께만 보내 주세요'); } catch { prompt('이 링크를 복사해 주세요', u); } return; }
  if (a === 'hide'){ fresh = null; R?.(); return; }
  if (!l) return;
  const mine = l.mine ? ' 지금 이 기기도 이 링크로 들어와 있어서 바로 나가져요.' : '';
  if (a === 'off' && !confirm(`${l.name} 링크를 끌까요? 이 링크로 들어온 기기 ${l.devices}대가 바로 못 들어와요.${mine}`)) return;
  if (a === 'renew' && !confirm(`${l.name} 링크를 새로 만들까요? 옛 링크와 그 링크로 들어온 기기는 바로 막혀요. 새 링크를 다시 보내 주세요.${mine}`)) return;
  b.disabled = true;
  try {
    if (a === 'off'){ const { error } = await sb.rpc('teacher_admin_link_off', { p_id: id }); if (error) throw error; toast('링크를 껐어요'); fresh = null; }
    if (a === 'renew'){ const { data, error } = await sb.rpc('teacher_admin_link_renew', { p_id: id }); if (error) throw error; fresh = { name: l.name, tok: data }; toast('새 링크를 만들었어요. 복사해서 다시 보내 주세요'); }
    if (l.mine){ if (a === 'off'){ location.reload(); return; } await claim(fresh.tok); }   // 이 기기는 새 링크로 바로 다시 등록
    await load();
  } catch (err){ console.error(err); toast('하지 못했어요. 다시 눌러 주세요.'); }
  finally { b.disabled = false; }
});
