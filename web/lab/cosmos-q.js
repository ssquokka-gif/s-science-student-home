// 마지막 문제(Q 끝): 앞의 Q를 다 끝내야 풀 수 있고, 맞히면 체크돼요
import { snd } from './bench.js';
export function finQ(ul, td, key) {
  const li = ul.querySelector(`[data-k="${key}"]`); if (!li) return;
  const others = () => [...ul.querySelectorAll(`li:not([data-k="${key}"])`)];
  const sync = () => li.classList.toggle('lock', !others().every(l => l.classList.contains('ok')));
  new MutationObserver(sync).observe(ul, { subtree: true, attributes: true, attributeFilter: ['class'] }); sync();
  li.querySelectorAll('button').forEach(b => b.onclick = () => {
    if (li.classList.contains('lock') || li.classList.contains('ok')) return;
    if (b.dataset.a === '1') { b.classList.add('right'); td.ok(key); } else { b.classList.add('wrong'); snd.bad && snd.bad(); setTimeout(() => b.classList.remove('wrong'), 700); }
  });
}
