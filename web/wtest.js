// 주간 테스트 성적표 (34_weekly_test.sql)
//  * 학생·학부모 화면: 내 점수 · 반 평균 · 석차 · 점수 분포 · 성적 추이 (wtReport)
//  * 선생님 화면: 점수 넣기 → 공개하고 학부모님께 알리기 → 반 석차표·분포·추이 (wtPanel)
import { sb, esc, toast, todayKST, friendly } from './api.js';

const BUCKETS = ['0~49', '50~69', '70~89', '90~99', '100'];
const bucketOf = s => s >= 100 ? 4 : s >= 90 ? 3 : s >= 70 ? 2 : s >= 50 ? 1 : 0;
const md = d => `${+String(d).slice(5, 7)}/${+String(d).slice(8, 10)}`;
const num = v => v == null ? '-' : String(+(+v).toFixed(1));

// 한 번만 넣는 꾸밈. 학생·선생님·학부모 화면이 같은 색 변수(--ink, --acc, --line)를 써서 각 화면 색을 따라가요
function css(){
  if (document.getElementById('wt-css')) return;
  const s = document.createElement('style'); s.id = 'wt-css';
  s.textContent = `
.wt{display:grid;gap:18px}
.wt h3{margin:0;font-size:17px}
.wt .wt-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-top:1px solid var(--line,#ddd);border-bottom:1px solid var(--line,#ddd)}
.wt .wt-stats>div{padding:12px 0 12px 14px;border-left:1px solid var(--line,#ddd)}
.wt .wt-stats>div:first-child{padding-left:0;border-left:0}
.wt .wt-stats small{display:block;font-size:13px;color:var(--muted,#555)}
.wt .wt-stats b{font-size:30px;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums;line-height:1.2}
.wt .wt-stats b i{font-style:normal;font-size:14px;font-weight:600;color:var(--muted,#555);letter-spacing:0;margin-left:2px}
@media(max-width:300px){.wt .wt-stats b{font-size:24px}.wt .wt-stats b i{font-size:12px;margin-left:1px}.wt .wt-stats>div{padding-left:8px}}
.wt .wt-dist{display:grid;gap:7px}
.wt .wt-dist div{display:grid;grid-template-columns:3.6em minmax(0,1fr) 3.2em;gap:10px;align-items:center;font-size:14px}
.wt .wt-dist .t{height:14px;border-radius:7px;background:var(--grid,#eee);overflow:hidden}
.wt .wt-dist .t i{display:block;height:100%;min-width:0;background:#9aa3b2;border-radius:7px}
.wt .wt-dist .me .t i{background:var(--acc,#d33)}
.wt .wt-dist .me span:first-child{font-weight:800;color:var(--acc,#d33)}
.wt .wt-dist b{text-align:right;font-variant-numeric:tabular-nums;font-weight:600}
.wt .wt-chart{position:relative}
.wt svg.tr{width:100%;max-width:520px;height:auto;display:block;overflow:visible}
.wt .wt-lg{display:flex;gap:14px;font-size:13px;color:var(--muted,#555);margin-top:6px}
.wt .wt-lg span::before{content:"";display:inline-block;width:18px;height:0;border-top:3px solid var(--ink,#111);vertical-align:middle;margin-right:6px}
.wt .wt-lg span.av::before{border-top:2px dashed #8b93a3}
.wt .wt-hist{width:100%;border-collapse:collapse;font-size:14px}
.wt .wt-hist th,.wt .wt-hist td{padding:8px 6px;border-bottom:1px solid var(--line,#ddd);text-align:right;font-variant-numeric:tabular-nums}
.wt .wt-hist th:first-child,.wt .wt-hist td:first-child{text-align:left}
.wt .wt-hist th{font-weight:600;color:var(--muted,#555);font-size:13px}
.wt .wt-note{font-size:13px;color:var(--muted,#555);margin:0}
.wt .wt-in{width:5.5em;min-height:40px;text-align:right;font-variant-numeric:tabular-nums}
.wt .wt-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.wt .wt-up{color:#0f8a5f;font-weight:700}.wt .wt-dn{color:#c2410c;font-weight:700}
`;
  document.head.appendChild(s);
}

// ---------- 추이 그래프: 내 점수(실선) · 반 평균(점선) ----------
// pts: [{ d: '2026-12-05', a: 내 점수 또는 null, b: 반 평균 }]
export function wtTrend(pts, label = '성적 추이'){
  const W = 320, H = 170, L = 30, R = 10, T = 10, B = 26;
  const vals = pts.flatMap(p => [p.a, p.b]).filter(v => v != null);
  if (!pts.length || !vals.length) return '';
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 8) / 10) * 10), hi = 100;
  const x = i => pts.length === 1 ? (L + W - R) / 2 : L + (W - L - R) * i / (pts.length - 1);
  const y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const ticks = []; for (let v = lo; v <= hi; v += (hi - lo) > 50 ? 20 : 10) ticks.push(v);
  if (ticks[ticks.length - 1] !== hi) ticks.push(hi);
  const line = (k, extra) => { const seg = pts.map((p, i) => p[k] == null ? null : [x(i), y(p[k])]).filter(Boolean); return seg.length > 1 ? `<polyline fill="none" ${extra} points="${seg.map(s => s.join(',')).join(' ')}"/>` : ''; };
  const step = Math.ceil(pts.length / 6);
  return `<svg class="tr" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    ${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity=".12"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="currentColor" fill-opacity=".6">${v}</text>`).join('')}
    ${line('b', 'stroke="#8b93a3" stroke-width="2" stroke-dasharray="5 4"')}
    ${line('a', 'stroke="var(--ink,#111)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"')}
    ${pts.map((p, i) => p.b == null ? '' : `<circle cx="${x(i)}" cy="${y(p.b)}" r="3" fill="#8b93a3"/>`).join('')}
    ${pts.map((p, i) => p.a == null ? '' : `<circle cx="${x(i)}" cy="${y(p.a)}" r="${i === pts.length - 1 ? 5.5 : 4}" fill="${i === pts.length - 1 ? 'var(--acc,#d33)' : 'var(--ink,#111)'}"><title>${md(p.d)} ${num(p.a)}점</title></circle>`).join('')}
    ${pts.map((p, i) => i % step === 0 || i === pts.length - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity=".65">${md(p.d)}</text>` : '').join('')}
  </svg>`;
}

function distBars(dist, mine){
  const n = dist.reduce((a, b) => a + b, 0), mx = Math.max(1, ...dist);
  return `<div class="wt-dist">${BUCKETS.map((b, i) => `<div class="${i === mine ? 'me' : ''}"><span>${b}</span><span class="t"><i style="width:${n ? Math.round(dist[i] / mx * 100) : 0}%"></i></span><b>${dist[i]}명</b></div>`).join('')}</div>`;
}

// ---------- 학생·학부모 화면 ----------
// list: 오래된 순 [{ name, day, score, avg, rank, n, top, dist }]
export function wtReport(list, { who = '내' } = {}){
  css();
  if (!list?.length) return '';
  const t = list[list.length - 1], prev = list[list.length - 2];
  const gap = t.avg != null ? +(t.score - t.avg).toFixed(1) : null;
  const d = prev ? +(t.score - prev.score).toFixed(1) : null;
  return `<div class="wt">
    <div><h3>${esc(t.name)}</h3><p class="wt-note">${esc(t.day)} · ${t.n}명 응시${d != null ? ` · 지난번보다 <span class="${d >= 0 ? 'wt-up' : 'wt-dn'}">${d >= 0 ? '+' : ''}${d}점</span>` : ''}</p></div>
    <div class="wt-stats"><div><small>${who} 점수</small><b>${num(t.score)}<i>점</i></b></div><div><small>반 평균</small><b>${num(t.avg)}<i>점</i></b></div><div><small>반 석차</small><b>${t.rank}<i>/ ${t.n}등</i></b></div></div>
    ${gap != null ? `<p class="wt-note" style="margin-top:-6px">반 평균보다 ${gap >= 0 ? `<span class="wt-up">${gap}점 높아요</span>` : `<span class="wt-dn">${-gap}점 낮아요</span>`} · 반에서 가장 높은 점수는 ${num(t.top)}점이에요</p>` : ''}
    <div><h3>점수 분포</h3><p class="wt-note" style="margin-bottom:8px">구간별 학생 수예요. 진한 색이 ${who} 점수가 있는 구간이에요.</p>${distBars(t.dist, bucketOf(t.score))}</div>
    ${list.length >= 2 ? `<div class="wt-chart"><h3>성적 추이</h3><p class="wt-note" style="margin-bottom:6px">진한 선은 ${who} 점수, 점선은 반 평균이에요.</p>${wtTrend(list.map(x => ({ d: x.day, a: +x.score, b: x.avg == null ? null : +x.avg })))}<div class="wt-lg"><span>${who} 점수</span><span class="av">반 평균</span></div></div>` : '<p class="wt-note">두 번째 테스트부터 성적 추이 그래프가 나와요.</p>'}
    ${list.length >= 2 ? `<table class="wt-hist"><thead><tr><th>테스트</th><th>점수</th><th>평균</th><th>석차</th></tr></thead><tbody>${list.slice().reverse().map(x => `<tr><td>${esc(x.name)}<br><span class="wt-note">${md(x.day)}</span></td><td><b>${num(x.score)}</b></td><td>${num(x.avg)}</td><td>${x.rank}/${x.n}</td></tr>`).join('')}</tbody></table>` : ''}
  </div>`;
}

// ---------- 선생님 화면 ----------
let S = null, sel = {};        // S = { C, D, render, load } · sel = 반 id → 고른 시험 id
let bound = false;
const rankOf = rows => rows.map(r => ({ ...r, rank: rows.filter(o => o.score > r.score).length + 1 }));

export function wtPanel(){
  css();
  if (!S) return '';
  const { C, D } = S, tests = (D.tests || []).slice().sort((a, b) => a.day.localeCompare(b.day) || a.id - b.id);
  const cur = tests.find(t => t.id === sel[C.id]) || tests[tests.length - 1];
  const newN = tests.length + 1;
  const create = `<details class="panel" ${tests.length ? '' : 'open'}><summary><b>새 주간 테스트 만들기</b></summary>
    <div class="split" style="gap:8px"><div><label for="wtn">테스트 이름</label><input id="wtn" maxlength="40" value="${newN}주차 주간 TEST"></div><div><label for="wtd">본 날짜</label><input id="wtd" type="date" value="${todayKST()}"></div></div>
    <div class="row"><button type="button" class="pri" data-wt="new">만들기</button></div></details>`;
  let body = '';
  if (cur){
    const sc = D.scores.filter(x => x.test_id === cur.id), by = new Map(sc.map(x => [x.student_id, +x.score]));
    const rows = rankOf(D.students.filter(s => by.has(s.id)).map(s => ({ s, score: by.get(s.id) }))).sort((a, b) => b.score - a.score);
    const dist = [0, 0, 0, 0, 0]; rows.forEach(r => dist[bucketOf(r.score)]++);
    const avg = rows.length ? rows.reduce((a, r) => a + r.score, 0) / rows.length : null;
    // 반 평균 추이 (이 반 시험들)
    const pts = tests.map(t => { const v = D.scores.filter(x => x.test_id === t.id).map(x => +x.score); return { d: t.day, a: null, b: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null }; }).filter(p => p.b != null);
    const pub = !!cur.notified_at;
    body = `<div class="wt-row" style="margin-bottom:4px"><label for="wts" style="margin:0">시험</label><select id="wts" data-wt="pick">${tests.slice().reverse().map(t => `<option value="${t.id}"${t.id === cur.id ? ' selected' : ''}>${esc(t.name)} (${md(t.day)})${t.notified_at ? '' : ' · 공개 전'}</option>`).join('')}</select>
      <span class="tag ${pub ? 'yes' : 'no'}">${pub ? '학생·학부모에게 공개됨' : '아직 공개 전 (선생님만 보여요)'}</span></div>
    <div class="split"><div><h3>점수 넣기</h3><p class="meta">점수를 넣고 저장하세요. 안 본 학생은 비워 두세요. 소수점 한 자리까지 돼요.</p>
      <div class="scroll"><table><thead><tr><th>학생</th><th class="c">점수</th></tr></thead><tbody>${D.students.map(s => `<tr><td>${s.school ? `<small class="meta">${esc(s.school)}</small><br>` : ''}${esc(s.name)}</td><td class="c"><input class="wt-in" data-sid="${s.id}" type="number" inputmode="decimal" min="0" max="100" step="0.5" value="${by.has(s.id) ? by.get(s.id) : ''}" aria-label="${esc(s.name)} 점수"></td></tr>`).join('')}</tbody></table></div>
      <details style="margin-top:8px"><summary class="meta">한꺼번에 붙여 넣기 (이름 점수, 한 줄에 한 명)</summary><textarea id="wtp" rows="5" placeholder="김하늘 90&#10;박서준 85.5"></textarea><div class="row"><button type="button" class="ghost" data-wt="paste">붙여 넣은 점수 칸에 채우기</button></div></details>
      <div class="row" style="margin-top:10px"><button type="button" class="pri" data-wt="save">점수 저장</button></div></div>
    <div class="panel"><h3>${esc(cur.name)} 결과</h3>${rows.length ? `
      <div class="wt-stats"><div><small>응시</small><b>${rows.length}<i>명</i></b></div><div><small>반 평균</small><b>${num(avg)}<i>점</i></b></div><div><small>최고점</small><b>${num(rows[0].score)}<i>점</i></b></div></div>
      ${distBars(dist, -1)}
      <table class="wt-hist"><thead><tr><th>석차</th><th>학생</th><th>점수</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.rank}</td><td>${esc(r.s.name)}</td><td><b>${num(r.score)}</b></td></tr>`).join('')}</tbody></table>` : '<p class="meta">아직 넣은 점수가 없어요.</p>'}</div></div>
    ${rows.length ? `<div class="panel"><h3>${pub ? '공개된 성적표' : '학생·학부모에게 공개하기'}</h3>
      <p class="meta">${pub ? '학생·학부모 화면에 점수·반 평균·석차·분포·추이가 보이고 있어요. 점수를 고친 뒤 저장하면 바로 반영돼요. 알림은 한 번만 가요.' : '누르면 학생 화면과 학부모 화면에 성적표가 보여요. 다른 학생의 점수는 안 보이고 반 평균·석차·분포만 보여요.'}</p>
      <div class="row">${pub ? '<button type="button" class="ghost" data-wt="hide">공개 취소</button>' : '<button type="button" class="acc" data-wt="pub1">공개하고 학부모님께 알림 보내기</button><button type="button" class="ghost" data-wt="pub0">알림 없이 공개만</button>'}</div></div>` : ''}
    ${pts.length >= 2 ? `<div class="panel"><h3>반 평균 추이</h3>${wtTrend(pts, '반 평균 추이')}<div class="wt-lg"><span class="av">반 평균</span></div></div>` : ''}`;
  }
  return `<div class="wt" style="margin-bottom:32px"><h2>주간 테스트 성적표</h2>${body}${create}</div>`;
}

export function bindWt(C, D, render, load){
  S = { C, D, render, load };
  if (bound) return; bound = true;
  document.addEventListener('change', e => { const el = e.target.closest?.('[data-wt="pick"]'); if (!el || !S) return; sel[S.C.id] = +el.value; S.render(); });
  document.addEventListener('click', async e => {
    const b = e.target.closest?.('[data-wt]'); if (!b || !S || b.dataset.wt === 'pick') return;
    const { C, D, render, load } = S, act = b.dataset.wt, tests = D.tests || [];
    const cur = tests.find(t => t.id === sel[C.id]) || tests[tests.length - 1];
    const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
    b.disabled = true;
    try {
      if (act === 'new'){
        const name = document.getElementById('wtn').value.trim(), day = document.getElementById('wtd').value || todayKST();
        if (!name){ toast('테스트 이름을 적어 주세요'); return; }
        if (tests.some(t => t.name === name)){ toast('같은 이름의 테스트가 이미 있어요. 이름을 바꿔 주세요'); return; }
        const t = (await q(sb.from('tests').insert({ class_id: C.id, name, day }).select()))[0];
        sel[C.id] = t.id; await load(); toast('만들었어요. 점수를 넣어 주세요');
      } else if (act === 'paste'){
        const miss = []; let n = 0;
        document.getElementById('wtp').value.split('\n').forEach(l => { const m = l.trim().match(/^(.+?)[\s,\t:]+(\d+(?:\.\d+)?)$/); if (!m) return;
          const s = D.students.find(x => x.name === m[1].trim()), el = s && document.querySelector(`.wt-in[data-sid="${s.id}"]`);
          if (el){ el.value = Math.min(100, +m[2]); n++; } else miss.push(m[1].trim()); });
        toast(`${n}명 칸에 채웠어요. '점수 저장'을 눌러 주세요${miss.length ? ` · 명단에 없는 이름: ${miss.join(', ')}` : ''}`);
      } else if (act === 'save' && cur){
        const rows = [], del = [];
        for (const el of document.querySelectorAll('.wt-in')){
          const sid = +el.dataset.sid, v = el.value.trim();
          if (v === ''){ del.push(sid); continue; }
          const n = +v; if (!isFinite(n) || n < 0 || n > 100){ toast('점수는 0부터 100 사이로 넣어 주세요'); return; }
          rows.push({ test_id: cur.id, student_id: sid, score: Math.round(n * 10) / 10 });
        }
        if (rows.length) await q(sb.from('scores').upsert(rows, { onConflict: 'test_id,student_id' }));
        if (del.length) await q(sb.from('scores').delete().eq('test_id', cur.id).in('student_id', del));
        await load(); toast(`${rows.length}명 점수를 저장했어요`);
      } else if ((act === 'pub1' || act === 'pub0') && cur){
        const n = await q(sb.rpc('teacher_test_publish', { p_test: cur.id, p_notify: act === 'pub1' }));
        await load(); toast(act === 'pub1' ? `공개했어요. 학부모님 ${n}명께 알림이 가요` : '공개했어요');
      } else if (act === 'hide' && cur){
        await q(sb.rpc('teacher_test_unpublish', { p_test: cur.id })); await load(); toast('공개를 취소했어요');
      }
    } catch (err){
      toast(String(err?.message || err).includes('function') ? '34_weekly_test.sql 을 먼저 실행해야 해요' : friendly(err));
    } finally { b.disabled = false; }
  });
}
