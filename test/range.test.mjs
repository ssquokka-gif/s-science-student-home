// node test/range.test.mjs  숙제 한 줄에서 쪽·번호 읽기
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const { parseRange, pickItems } = await import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../web/range.js', import.meta.url), 'utf8')));
const t = (s, want) => assert.deepEqual(parseRange(s).map(g => `${g.a}-${g.b}:${g.nums ? g.nums.map(x => x.join('~')).join(',') : '*'}${g.not ? '!' + g.not.map(x => x.join('~')) : ''}${g.odd ?? ''}`), want, s);
t('오투 3-1 진도교재 14쪽 1~8번, 15쪽 9~13번', ['14-14:1~8', '15-15:9~13']);
t('오투 3-1 14~15쪽', ['14-15:*']); t('오투 3-1 진도교재 13~15쪽 (테스트)', ['13-15:*']);
t('고1 오투 42쪽부터 47쪽까지 1~20번', ['42-47:1~20']); t('14쪽 5번까지, 15쪽 12번까지', ['14-14:1~5', '15-15:1~12']);
t('14쪽 3번부터 17쪽 5번까지', ['14-14:3~999', '15-16:*', '17-17:1~5']); t('14쪽 1, 3, 5~7번', ['14-14:1~1,3~3,5~7']);
t('14쪽 1번 3번', ['14-14:1~1,3~3']); t('p.14~15', ['14-15:*']); t('14, 16쪽', ['14-14:*', '16-16:*']); t('14쪽 1~8번 (3번 빼고)', ['14-14:1~8!3~3']);
t('14-15쪽 홀수번', ['14-15:*1']); t('주기율표 빈칸 연습지', []); t('워크북 3-1 1-5번', []); t('32~35쪽 1번부터 20번까지', ['32-35:1~20']);
const bank = [['1'], ['2'], ['3']].map(([n]) => ({ p: 40, e: 43, n, t: 'c' })).concat({ p: 44, e: 44, n: '1', t: 's' }, { p: 44, e: 44, n: '유제1', t: 's' });
assert.deepEqual(pickItems(parseRange('41쪽 2~4번, 44쪽'), bank), { items: [{ page: 41, num: '2', t: 'c' }, { page: 41, num: '3', t: 'c' }, { page: 44, num: '1', t: 's' }, { page: 44, num: '유제1', t: 's' }], miss: ['41쪽 4번'] });
console.log('ok');
