// 단원별 암기 레이싱: 문제 만들기(화면과 따로 두어 시험하기 쉽게)
// 한 문제 = 위 카드에 뜨는 말(p) + 길마다 하나씩 보기(o) + 정답 위치(a)
const len = s => [...s].length;
export const SHORT = 9;   // 양쪽 다 이 글자 수 이하면 방향을 섞어요(긴 쪽이 있으면 긴 쪽을 카드에 보여 줘요)

// 단원(들) → 문제 재료. 짝이 하나뿐인 단원은 보기를 만들 수 없어 빼요.
export function pool(units){
  const out = [];
  units.forEach((u, ui) => { if (u.items.length < 2) return;
    u.items.forEach((it, k) => out.push({ id: u.name + '|' + it[0], u: ui, k, t: it[0], d: it[1] })) });
  return out;
}
export const usable = u => u.items.length >= 2;

// 같은 단원에서 같이 보기로 나오면 안 되는 짝인가
function clash(u, a, b){ return (u.x || []).some(([p, q]) => (p === a && q === b) || (p === b && q === a)) }

// it: pool의 한 칸, units: 같은 배열, lanes: 2 또는 3, rnd: 0~1 난수
export function make(it, units, lanes, rnd = Math.random){
  const u = units[it.u], short = len(it.t) <= SHORT && len(it.d) <= SHORT;
  // dir 'td' = 카드에 외울 것, 길에 짝 / 'dt' = 카드에 짝, 길에 외울 것
  const dir = short ? (rnd() < .5 ? 'td' : 'dt') : (len(it.t) >= len(it.d) ? 'td' : 'dt');
  const side = dir === 'td' ? 1 : 0, p = it[dir === 'td' ? 't' : 'd'], ans = dir === 'td' ? it.d : it.t;
  const cand = u.items.filter(o => o[0] !== it.t && !clash(u, o[0], it.t) && o[side] !== ans && o[1 - side] !== p).map(o => o[side]);
  const uniq = [...new Set(cand)];
  for (let i = uniq.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [uniq[i], uniq[j]] = [uniq[j], uniq[i]] }
  const wrong = uniq.slice(0, lanes - 1);
  if (!wrong.length) return null;
  const o = [ans, ...wrong];
  for (let i = o.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]] }
  return { id: it.id, p, o, a: o.indexOf(ans), ans, term: it.t, desc: it.d };
}
