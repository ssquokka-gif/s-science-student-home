// 게임 배경음: 직접 만든 짧은 곡(라단조, Am-F-C-G 4마디 반복)을 브라우저가 그 자리에서 연주해요. 음원 파일이 없어요.
// 쓰는 법: const bgm = makeBeat(() => audioContext); bgm.start(); bgm.tempo(140); bgm.level(1); bgm.stop();
const PROG = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]];
// 마디마다 16칸 중 소리 나는 칸: [칸, 음]
const LEAD = [
  [[0, 76], [3, 74], [6, 72], [8, 69], [12, 72], [14, 74]],
  [[0, 72], [3, 69], [6, 65], [8, 69], [12, 72]],
  [[0, 76], [3, 79], [6, 76], [8, 72], [12, 74], [14, 76]],
  [[0, 74], [3, 71], [6, 67], [8, 71], [12, 74], [14, 79]]
];
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
export function makeBeat(getAC){
  let timer = 0, step = 0, nextT = 0, bpm = 124, lv = 0, out = null, nb = null, beatCb = null;
  function voice(a, t, f, d, type, v){ const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05) }
  function kick(a, t){ const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + .12);
    g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(g).connect(out); o.start(t); o.stop(t + .3) }
  function noise(a, t, d, v, hp){
    if (!nb){ nb = a.createBuffer(1, Math.floor(a.sampleRate * .3), a.sampleRate); const ch = nb.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1 }
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = nb; f.type = 'highpass'; f.frequency.value = hp;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + d + .02) }
  function play(a, t, s){
    const bar = Math.floor(s / 16), i = s % 16, ch = PROG[bar];
    if (i % 4 === 0){ kick(a, t); if (beatCb){ const ms = Math.max(0, (t - a.currentTime) * 1000); setTimeout(() => beatCb(i === 0), ms) } }
    if (i % 8 === 4) noise(a, t, .15, .2, 1600);
    if (i % 2 === 1) noise(a, t, .035, lv >= 2 ? .09 : .06, 7000);
    if (i % 2 === 0) voice(a, t, mtof(ch[0] - 24 + (i % 8 === 6 ? 12 : 0)), .17, 'triangle', .26);
    voice(a, t, mtof(ch[[0, 1, 2, 1, 0, 2, 1, 2][i % 8]] + 12), .08, 'square', .028);
    if (lv >= 1){ const n = LEAD[bar].find(x => x[0] === i); if (n) voice(a, t, mtof(n[1]), .22, 'triangle', .1) }
  }
  function sched(){ const a = getAC(); if (!a || !out) return; if (nextT < a.currentTime - .3) nextT = a.currentTime + .03;
    while (nextT < a.currentTime + .14){ play(a, nextT, step); nextT += 60 / bpm / 4; step = (step + 1) % 64 } }
  return {
    start(){ const a = getAC(); if (!a) return; this.stop(true); out = a.createGain(); out.gain.value = .32; out.connect(a.destination); step = 0; nextT = a.currentTime + .06; sched(); timer = setInterval(sched, 25) },
    stop(now){ clearInterval(timer); timer = 0; if (out){ const a = getAC(), o = out; out = null; try { if (now) o.disconnect(); else { o.gain.setTargetAtTime(0, a.currentTime, .08); setTimeout(() => o.disconnect(), 400) } } catch {} } },
    tempo(b){ bpm = Math.max(90, Math.min(176, b)) },
    level(n){ lv = n },
    onBeat(f){ beatCb = f },
    get on(){ return !!timer }
  };
}
