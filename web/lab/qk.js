// 쿼카 박사: 실험·게임 모두에 나오는 우리 캐릭터. 색은 모두 '디자인 색 모음.md'에 있는 값이에요.
export const C = { ink: '#091221', azure: '#329DD2', point: '#FF4C2B', cloud: '#F0EEE9', mocha: '#A47864', peach: '#FFBE98', aqua: '#85CED1' };
// mood: 'ok' 웃는 얼굴 / 'oops' 놀란 얼굴 / 'win' 신난 얼굴
export function quokka(c, x, y, s = 1, mood = 'ok', t = 0){
  c.save(); c.translate(x, y); c.scale(s, s);
  const el = (cx, cy, rx, ry, f, st) => { c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); if (f){ c.fillStyle = f; c.fill(); } if (st){ c.strokeStyle = st; c.lineWidth = 3; c.stroke(); } };
  el(-22, -22, 6.5, 6.5, C.mocha, C.ink); el(22, -22, 6.5, 6.5, C.mocha, C.ink); el(-22, -22, 3, 3, C.peach); el(22, -22, 3, 3, C.peach);   // 귀
  el(0, 6, 22, 14, C.mocha, C.ink);                                                                                                     // 몸
  el(0, 8, 13, 9, C.cloud);                                                                                                              // 배
  el(0, -9, 27, 19, C.mocha, C.ink);                                                                                                    // 머리
  // 보안경(이마 위): 파란 띠 + 렌즈
  c.fillStyle = C.azure; c.fillRect(-24, -24, 48, 6); c.strokeStyle = C.ink; c.lineWidth = 2; c.strokeRect(-24, -24, 48, 6);
  el(-9, -21, 7, 6, C.aqua, C.ink); el(9, -21, 7, 6, C.aqua, C.ink);
  el(0, -3, 15, 11, C.cloud);                                                                                                            // 주둥이
  el(0, -8, 5, 3.5, C.ink);                                                                                                              // 코
  const eye = (ex) => { if (mood === 'win'){ c.strokeStyle = C.ink; c.lineWidth = 3; c.beginPath(); c.arc(ex, -13, 4, Math.PI, 0); c.stroke() } else { el(ex, -12, 3.2, mood === 'oops' ? 4.6 : 3.2, C.ink); el(ex + 1, -13.5, 1.1, 1.1, C.cloud) } };
  eye(-10); eye(10);
  c.strokeStyle = C.ink; c.lineWidth = 2.5; c.beginPath();
  if (mood === 'oops'){ c.arc(0, 4, 4, Math.PI, 0) } else { c.arc(0, -3, 7, .15 * Math.PI, .85 * Math.PI) } c.stroke();
  el(-17, -4, 3.5, 2.4, C.point); el(17, -4, 3.5, 2.4, C.point);                                                                          // 볼 (포인트색, 아주 조금)
  c.restore();
}
// 머리글 옆 작은 캐릭터
export function avatar(sel = '.qk', mood = 'ok'){ document.querySelectorAll(sel).forEach(cv => { const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); quokka(c, cv.width / 2, cv.height / 2 + 6, cv.width / 70, mood); }); }
