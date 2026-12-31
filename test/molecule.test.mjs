// node test/molecule.test.mjs  분자 만들기 실험실: 결합각·극성이 책(완자 화학 66~69, 91~93, 102쪽)과 같은지
import assert from 'node:assert';
import { MOLS, EN, dipoles, angle } from '../web/lab/molecule-data.js';
const BOOK = { CO2: [180], BeF2: [180], HCN: [180], BF3: [120], CH2O: [116, 122], CH4: [109.47], CF4: [109.47], CH3Cl: [109.47], NH3: [107], H2O: [104.5] };
for (const m of MOLS) {
  const want = BOOK[m.id]; if (want) (m.pairs || []).forEach(([i, j], n) => assert(Math.abs(angle(m.lig[i][2], m.lig[j][2]) - want[n]) < .02, `${m.id} 결합각`));
  for (const l of m.lig) assert(Math.abs(Math.hypot(...l[2]) - 1) < 1e-9, `${m.id} 방향 크기`);
  assert.equal(dipoles(m).mag > .05, m.polar, `${m.id} 극성`); // 쌍극자 모멘트 합이 0이면 무극성
  assert.equal(m.lig.length + m.lp.length, m.nd === 1 ? 1 : m.nd, `${m.id} 전자쌍 방향 수`);
}
// 완자 66쪽 표의 전기음성도
assert.deepEqual(['H', 'C', 'N', 'O', 'F'].map(e => EN[e]), [2.2, 2.6, 3.0, 3.4, 4.0]); assert.equal(EN.Cl, 3.2);
// 4방향 분자에서 비공유 전자쌍이 늘면 결합각이 작아진다 (책: 비공유 전자쌍 수가 많을수록 결합각은 작아진다)
const a = id => MOLS.find(m => m.id === id).ang; assert(a('CH4') > a('NH3') && a('NH3') > a('H2O'));
console.log('molecule ok');
