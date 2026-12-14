// node test/fit-page.test.js
const a = require('assert'), { fitPage: f, vote, byId, plain, clash, worked, sureBook, onePage } = require('../api/photo-grade.js');
const r = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => String(x + i));
const m = [{ p: '71', n: r(14, 18) }, { p: '72', n: r(1, 4) }, { p: '73', n: r(1, 6) }, { p: '74', n: r(7, 13) }, { p: '75', n: r(14, 19) }];
a.equal(f(70, ['14', '15', '16'], m), 71);      // 없는 쪽 → 가까운 쪽
a.equal(f(72, ['14', '15'], m), 71);            // 번호가 안 맞는 쪽
a.equal(f(73, ['01', '02'], m), 73);            // 맞으면 그대로
a.equal(f(null, ['07', '08'], m), 74);
a.equal(f(null, ['14'], m), null);              // 두 쪽 다 되면 정하지 않아요
a.equal(f(99, ['55'], m), 99);
// 모델들이 읽은 답을 표로 정하기
const x = (mine, hand, ...marks) => ({ mine, hand, marks: marks.map(n => ({ n, shape: '체크' })) });
a.equal(vote([x('3', '3', 4), x('4', null, 4)]), '4'); a.equal(vote([x('5', '5', 4), x('4', null, 4)]), '4'); a.equal(vote([x('2', '2'), x('3', '3')]), '2'); a.equal(vote([undefined, x('지방', '지방')]), '지방'); a.equal(vote([undefined]), null);
a.equal(vote([{ mine: null, hand: null, marks: [{ n: 1, shape: 'X' }, { n: 2, shape: '빗금' }] }]), null); a.equal(vote([x('1,3', null, 3, 1)]), '1,3');
const cutOff = (mine, ...m) => ({ mine, hand: null, marks: m.map(([n, shape]) => ({ n, shape })) });
a.equal(vote([cutOff('1', [1, '빗금'], [2, '빗금'], [4, '체크'])]), '4'); a.equal(vote([cutOff('1', [1, '빗금'], [2, 'X'], [1, '동그라미'])]), '1'); a.equal(vote([cutOff('3', [3, '빗금'])]), '3'); a.equal(vote([cutOff('5', [1, '빗금'], [2, '빗금'])]), '5');
a.equal(plain('⑤, ②'), '2,5'); a.equal(plain('3번'), '3'); a.equal(clash([{ box: [151, 8, 873, 381] }, { box: [351, 8, 706, 362] }, { box: [156, 442, 389, 946] }]), 1); a.equal(clash([{ box: [176, 11, 412, 355] }, { box: [400, 11, 608, 355] }]), 0);
a.equal(plain('3,3'), '3'); a.equal(plain('1,2,3,4,5'), null); a.equal(plain('1,2,3,4'), null); a.equal(plain('1,2,3'), '1,2,3'); a.equal(plain('null'), null); a.equal(plain(' 지방 '), '지방');
const B = (nums, ids) => ids.map(d => byId(nums.map((num, i) => ({ num, i })), ids).get(d)?.i);
a.deepEqual(B(['1-18', '1-19'], ['1-18', '1-19']), [0, 1]); a.deepEqual(B([19, '18'], ['1-18', '1-19']), [1, 0]); a.deepEqual(B([1, 2, 1], ['1-1', '1-2', '2-1']), [0, 1, 2]); a.deepEqual(B([1, 2], ['1-1', '1-2', '2-1']), [undefined, 1, undefined]);
// 풀이 흔적: 목록을 적은 첫 모델 말을 따르고, 아무도 말이 없으면 모름
a.equal(worked([{ other: ['ㄱ 옆 O'] }, { other: [] }]), true); a.equal(worked([undefined, { other: [] }]), false); a.equal(worked([{}, undefined]), null);
// 문제집 찾기: 2등과 차이가 나야 정해요
a.equal(sureBook([{ id: 1, v: 3 }, { id: 2, v: 2 }]).id, 1); a.equal(sureBook([{ id: 1, v: 2.1 }, { id: 2, v: 2 }]), null); a.equal(sureBook([{ id: 1, v: 1 }]), null); a.equal(sureBook([]), null);
// 단마다 나눠 적은 한 쪽은 합치고, 펼친 두 쪽은 그대로
a.deepEqual(onePage([{ seen: 14, nums: [1, 2] }, { seen: null, nums: [4] }]).map(p => [p.seen, p.nums]), [[14, ['1', '2', '4']]]); a.equal(onePage([{ seen: 14, nums: [1] }, { seen: 15, nums: [8] }]).length, 2); a.equal(onePage([{ nums: [1] }, { nums: [8] }]).length, 2);
const { jsonIn } = require('../api/_gemini.js');
a.deepEqual(jsonIn('읽었어요.\n```json\n{"pages":[1]}\n```'), { pages: [1] }); a.deepEqual(jsonIn('[{"a":1}]'), [{ a: 1 }]); a.throws(() => jsonIn('못 읽었어요'));
console.log('ok');
