// 선생님 화면: 오늘 수업이 끝날 즈음(시작 50분 뒤부터) 맨 위에 저절로 뜨는 '오늘 마무리'.
// 따로 정리하지 않아도 출석 안 한 학생, 오늘 마감인데 표시 없는 숙제, 오늘 또 틀린 문제, 리포트 보냈는지, 학부모가 봤는지를 모아 보여 줘요.
import { esc, todayKST } from './api.js';

const nowKST = () => new Date(Date.now() + 9 * 3600e3);
function startToday(C, D){
  const t = todayKST(), ch = (D.changes || []).find(x => x.day === t);
  if (ch) return ch.start ? String(ch.start).slice(0, 5) : null;
  const dow = String(nowKST().getUTCDay() || 7), sc = C.next_from && t >= C.next_from ? C.next_schedule : C.schedule;
  return sc?.[dow] || null;
}

export function dayEnd(C, D){
  const st = startToday(C, D); if (!st || !D.students?.length) return '';
  const n = nowKST(), mins = n.getUTCHours() * 60 + n.getUTCMinutes(), [h, m] = st.split(':').map(Number);
  if (mins < h * 60 + m + 50) return '';
  const t = todayKST(), name = id => D.all.find(s => s.id === id)?.name || '';
  const rows = [];
  // 1 출석
  const att = D.att.filter(a => a.day === t), noAtt = D.students.filter(s => !att.some(a => a.student_id === s.id));
  rows.push(noAtt.length ? { bad: true, t: `출석 안 한 학생 ${noAtt.length}명`, d: noAtt.map(s => s.name).join(', '), go: 'at', btn: '결석 처리하러 가기' }
                         : { t: `출석 다 확인됨`, d: `결석 ${att.filter(a => a.status === 'x').length}명 · 지각 ${att.filter(a => a.status === 'l').length}명` });
  // 2 오늘 마감 숙제
  const due = (D.hw || []).filter(h => !h.by_student && h.due === t);
  if (due.length){
    const miss = D.students.filter(s => due.some(h => { const k = D.hwc.find(x => x.homework_id === h.id && x.student_id === s.id); return !k || !k.status || k.status === 'none'; }));
    rows.push(miss.length ? { bad: true, t: `오늘 마감 숙제 안 했거나 표시 없는 학생 ${miss.length}명`, d: `${due.map(h => h.what).join(', ')} · ${miss.map(s => s.name).join(', ')}`, go: 'hk', btn: '숙제장 보기' }
                          : { t: '오늘 마감 숙제 모두 확인됨', d: due.map(h => h.what).join(', ') });
  }
  // 3 오늘 또 틀린 문제
  const ids = new Set(D.students.map(s => s.id)), again = (D.pgr || []).filter(g => ids.has(g.student_id) && g.fix_ok === false && g.fix_at && new Date(new Date(g.fix_at).getTime() + 9 * 3600e3).toISOString().slice(0, 10) === t);
  if (again.length) rows.push({ bad: true, t: `오늘 고쳐서도 또 틀린 문제 ${new Set(again.map(g => `${g.book_id}|${g.page}|${g.num}`)).size}개`, d: [...new Set(again.map(g => name(g.student_id)))].join(', '), go: 'wr', btn: '수업 때 풀 문제 보기' });
  // 4 리포트
  const X = D.X || {}, rep = (X.reps || []).find(r => r.day === t);
  if (X.ready){
    if (!rep?.sent_at) rows.push({ bad: true, t: '오늘 리포트를 아직 안 보냈어요', d: rep?.summary ? '배운 내용은 적혀 있어요' : '배운 내용이 비어 있어요. 녹음을 올리거나 직접 적어 주세요', go: 'rp', btn: '리포트 보내러 가기' });
    else {
      const seen = X.views ? D.students.filter(s => X.views.some(v => v.student_id === s.id && new Date(v.at) >= new Date(rep.sent_at))) : null;
      rows.push({ t: '오늘 리포트 보냄', d: seen ? `학부모님 ${seen.length}/${D.students.length}명 봤어요${seen.length < D.students.length ? ` · 아직: ${D.students.filter(s => !seen.includes(s)).map(s => s.name).join(', ')}` : ''}` : '' });
    }
  }
  const left = rows.filter(r => r.bad).length;
  return `<section class="panel dayend${left ? '' : ' ok'}" aria-label="오늘 마무리"><div class="row" style="justify-content:space-between;align-items:baseline"><h3 style="margin:0">오늘 마무리 <span class="meta" style="font-weight:400">${esc(C.name)} · ${st} 수업</span></h3><b class="${left ? 'left' : ''}">${left ? `남은 일 ${left}개` : '다 끝났어요'}</b></div>
    <ul>${rows.map(r => `<li class="${r.bad ? 'bad' : ''}"><div><b>${esc(r.t)}</b>${r.d ? `<span class="meta">${esc(r.d)}</span>` : ''}</div>${r.go ? `<button type="button" class="ghost" data-goto="${r.go}">${esc(r.btn)}</button>` : ''}</li>`).join('')}</ul></section>`;
}

document.addEventListener('click', e => { const b = e.target.closest('[data-goto]'); if (!b) return; document.querySelector(`.tab[data-k="${b.dataset.goto}"]`)?.click(); window.scrollTo({ top: 0 }); });
