// node test/fit-page.test.js
const a = require('assert'), { fitPage: f, pick, plain, clash } = require('../api/photo-grade.js');
const r = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => String(x + i));
const m = [{ p: '71', n: r(14, 18) }, { p: '72', n: r(1, 4) }, { p: '73', n: r(1, 6) }, { p: '74', n: r(7, 13) }, { p: '75', n: r(14, 19) }];
a.equal(f(70, ['14', '15', '16'], m), 71);      // 없는 쪽 → 가까운 쪽
a.equal(f(72, ['14', '15'], m), 71);            // 번호가 안 맞는 쪽
a.equal(f(73, ['01', '02'], m), 73);            // 맞으면 그대로
a.equal(f(null, ['07', '08'], m), 74);
a.equal(f(null, ['14'], m), null);              // 두 쪽 다 되면 정하지 않아요
a.equal(f(99, ['55'], m), 99);
// 두 모델이 같으면 그 답, 다르면 세 번째와 같은 답
a.equal(pick('3', '3', '1'), '3'); a.equal(pick('1', '3', '3'), '3'); a.equal(pick('1', '2', '3'), '1'); a.equal(pick(null, null, '2'), '2'); a.equal(pick(undefined, undefined, undefined), null);
a.equal(plain('⑤, ②'), '2,5'); a.equal(plain('3번'), '3'); a.equal(clash([{ box: [151, 8, 873, 381] }, { box: [351, 8, 706, 362] }, { box: [156, 442, 389, 946] }]), 1); a.equal(clash([{ box: [176, 11, 412, 355] }, { box: [400, 11, 608, 355] }]), 0);
a.equal(plain('3,3'), '3'); a.equal(plain('1,2,3,4,5'), null); a.equal(plain('null'), null); a.equal(plain(' 지방 '), '지방');
console.log('ok');
