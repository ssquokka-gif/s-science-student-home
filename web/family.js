// 선생님 화면 '학생·반 설정' 명단의 학생마다: 형제 묶기, 휴대폰 잃어버렸을 때 (17_family_phone.sql)
import { sb, esc, toast } from './api.js';

let all = null, S = null;   // all: 모든 반 학생 [{ id, name, class_id, family }] (null = 아직 / false = 17 SQL 전)
const cls = id => S?.classes.find(c => c.id === id)?.name || '';

async function loadAll(){
  all = 'wait';
  const r = await sb.from('students').select('id,name,class_id,family,active').eq('active', true).order('name');
  all = r.error ? false : r.data; S?.render();
}
export function bindFamily(classes, render, reload){ S = { classes, render, reload }; if (all === null) loadAll(); }

export function famRow(s){
  if (!Array.isArray(all)) return '';
  const me = all.find(x => x.id === s.id), sib = me?.family ? all.filter(x => x.family === me.family && x.id !== s.id) : [];
  const others = all.filter(x => x.id !== s.id && !sib.some(y => y.id === x.id));
  return `<details><summary class="meta">형제 · 휴대폰 바꿀 때${sib.length ? ` · 형제: ${sib.map(x => esc(x.name)).join(', ')}` : ''}</summary>
    <div style="display:grid;gap:10px;margin-top:8px">
      <div><b style="font-size:15px">형제 묶기</b><p class="meta" style="margin:2px 0 6px">묶으면 학부모님이 링크 하나로 형제 리포트를 다 보고, 알림도 한 번 켜면 다 받아요.</p>
        ${sib.length ? `<div class="row" style="align-items:center">${sib.map(x => `<span class="tag">${esc(x.name)} · ${esc(cls(x.class_id))}</span>`).join('')}<button class="ghost" type="button" data-f="unlink" data-id="${s.id}" style="min-height:36px">묶음에서 빼기</button></div>` : ''}
        <div class="row"><select id="fs${s.id}" style="width:auto;min-width:12em" aria-label="${esc(s.name)} 형제 고르기"><option value="">형제 고르기</option>${others.map(x => `<option value="${x.id}">${esc(x.name)} (${esc(cls(x.class_id))})</option>`).join('')}</select><button class="pri" type="button" data-f="link" data-id="${s.id}">묶기</button></div></div>
      <div><b style="font-size:15px">휴대폰을 잃어버리거나 바꿨을 때</b><p class="meta" style="margin:2px 0 6px">학생은 새 휴대폰에서 반 링크를 열고 이름과 자기 숫자 4개를 넣으면 기록이 그대로예요. 잃어버린 휴대폰으로는 못 들어오게 하려면 로그인을 끊어 주세요.</p>
        <div class="row"><button class="ghost" type="button" data-f="logout" data-id="${s.id}">학생 로그인 모두 끊기</button><button class="ghost" type="button" data-f="newkey" data-id="${s.id}">학부모 링크 새로 만들기</button></div></div></div></details>`;
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-f]'); if (!b || !S) return;
  const a = b.dataset.f, id = +b.dataset.id, nm = all.find(x => x.id === id)?.name || '';
  try {
    if (a === 'link'){ const o = +document.getElementById('fs' + id).value; if (!o){ toast('형제를 골라 주세요'); return; }
      b.disabled = true; const { error } = await sb.rpc('teacher_family_link', { p_a: id, p_b: o }); if (error) throw error; toast('형제로 묶었어요'); await loadAll(); }
    if (a === 'unlink'){ b.disabled = true; const { error } = await sb.rpc('teacher_family_unlink', { p_sid: id }); if (error) throw error; toast('묶음에서 뺐어요'); await loadAll(); }
    if (a === 'logout'){ if (!confirm(`${nm} 학생이 들어와 있는 휴대폰에서 모두 나가게 할까요? 기록은 그대로예요.`)) return;
      b.disabled = true; const { data, error } = await sb.rpc('teacher_student_logout', { p_sid: id }); if (error) throw error; toast(data ? `${data}곳에서 나가게 했어요` : '들어와 있는 곳이 없어요'); }
    if (a === 'newkey'){ if (!confirm(`${nm} 학부모 링크를 새로 만들까요? 옛 링크와 옛 휴대폰 알림은 더 이상 안 돼요. 새 링크는 '오늘 리포트' 탭의 '카톡으로 보내기'로 다시 보내 주세요.`)) return;
      b.disabled = true; const { error } = await sb.rpc('teacher_new_parent_key', { p_sid: id }); if (error) throw error; toast('새 링크를 만들었어요. 카톡으로 다시 보내 주세요'); S.reload?.(); }
  } catch (err) { console.error(err); toast(/teacher_|PGRST202/.test(String(err.message) + err.code) ? '먼저 supabase/17_family_phone.sql 을 실행해 주세요' : '저장하지 못했어요. 다시 눌러 주세요.'); }
  finally { b.disabled = false; }
});
