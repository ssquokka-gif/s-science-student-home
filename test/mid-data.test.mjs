// node test/mid-data.test.mjs  중1~중3 자료(혈관 런 등): 모든 단원에서 정답이 하나뿐이고 보기는 같은 단원에서만 나오는지
import { MID as RACE } from "../web/lab/mid-data.js";
import { pool, make, usable } from '../web/lab/race-q.js';
let bad=0, n=0;
for (const G of RACE) for (const S of G.subs){
  const groups=[...S.units.filter(usable).map(u=>[u]), S.units.filter(usable)];
  for (const units of groups){ const P=pool(units);
    for (const it of P) for (const lanes of [2,3]) for (let r=0;r<20;r++){ const q=make(it,units,lanes); n++;
      if(!q){bad++;console.log('null',it.id);continue}
      const u=units[it.u];
      // 정답이 하나뿐인지: 보기 중 정답 아닌 것이 카드 말과 짝이면 안 됨
      q.o.forEach((o,i)=>{ if(i===q.a) return; const hit=u.items.some(x=>(x[0]===o&&x[1]===q.p)||(x[1]===o&&x[0]===q.p)); if(hit){bad++;console.log('dup',it.id,o)} });
      if (q.o[q.a]!==q.ans) bad++;
      // 보기는 같은 단원에서만
      q.o.forEach(o=>{ if(!u.items.some(x=>x[0]===o||x[1]===o)){bad++;console.log('other unit',o)} });
    }}
  console.log(G.g,S.name,S.units.filter(u=>!usable(u)).map(u=>u.name).join(',')||'-');
}
console.log('checked',n,'bad',bad); if (bad) process.exit(1);
