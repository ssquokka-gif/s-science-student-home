// node test/fit-page.test.js
const a = require('assert'), { fitPage: f, vote } = require('../api/photo-grade.js');
const r = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => String(x + i));
const m = [{ p: '71', n: r(14, 18) }, { p: '72', n: r(1, 4) }, { p: '73', n: r(1, 6) }, { p: '74', n: r(7, 13) }, { p: '75', n: r(14, 19) }];
a.equal(f(70, ['14', '15', '16'], m), 71);      // 없는 쪽 → 가까운 쪽
a.equal(f(72, ['14', '15'], m), 71);            // 번호가 안 맞는 쪽
a.equal(f(73, ['01', '02'], m), 73);            // 맞으면 그대로
a.equal(f(null, ['07', '08'], m), 74);
a.equal(f(null, ['14'], m), null);              // 두 쪽 다 되면 정하지 않아요
a.equal(f(99, ['55'], m), 99);
// 예비 모델 셋: 둘 이상 같은 답만
const M = o => new Map(Object.entries(o).map(([k, v]) => [k, { mine: v }])), A = M({ 1: '3', 2: '4', 3: null, 4: '5', 5: '지방', 6: '1' });
vote(A, [M({ 1: '3', 2: '2', 3: '1', 4: '2', 7: '4' }), M({ 1: '2', 2: '2', 3: '1', 4: '1', 7: '4', 8: '2' })]);
a.deepEqual([...A.values()].map(x => x.mine), ['3', '2', '1', null, '지방', null, '4', null]);
console.log('ok');
