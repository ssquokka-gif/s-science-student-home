// 분자 만들기 실험실 자료: 완자 화학(고2) II-1-02, II-2-01·02 에 나오는 값만 써요.
// 전기음성도: 66쪽 표(H 2.2, C 2.6, N 3.0, O 3.4, F 4.0, Cl 3.2, Be 1.6, B 2.0). 결합각: 91·92·93쪽 표.
export const EN = { H: 2.2, Be: 1.6, B: 2.0, C: 2.6, N: 3.0, O: 3.4, F: 4.0, Cl: 3.2 };
export const NAME = { H: '수소', Be: '베릴륨', B: '붕소', C: '탄소', N: '질소', O: '산소', F: '플루오린', Cl: '염소' };
const D2R = Math.PI / 180, v = (x, y, z) => [x, y, z], norm = a => { const l = Math.hypot(...a); return a.map(q => q / l); };
const ring = (ang, y = 0) => ang.map(a => v(Math.cos(a * D2R), Math.sin(a * D2R), 0));
// 정사면체: 위쪽 한 꼭짓점 + 아래 세 꼭짓점. 각 a(도)를 주면 위 방향 축에서 극각이 같은 세 방향
const cone = (a, sign = 1) => [90, 210, 330].map(p => v(Math.sin(a * D2R) * Math.cos(p * D2R), sign * Math.cos(a * D2R), Math.sin(a * D2R) * Math.sin(p * D2R)));
const TETRA = Math.acos(-1 / 3) / D2R; // 109.47°
// 삼각뿔(NH3)·굽은 형(H2O)의 방향: 책의 결합각(107°, 104.5°)이 나오게 계산
const pyr = ang => { const c = Math.cos(ang * D2R), c2 = (c + .5) / 1.5, al = Math.acos(Math.sqrt(c2)) / D2R; return cone(al, -1).map(norm); };
const bent = ang => { const h = ang / 2 * D2R; return [v(-Math.sin(h), -Math.cos(h), 0), v(Math.sin(h), -Math.cos(h), 0)]; };
const TET4 = [v(0, 1, 0), ...[90, 210, 330].map(p => v(Math.sin((180 - TETRA) * D2R) * Math.cos(p * D2R) * -1, Math.cos((180 - TETRA) * D2R) * -1, Math.sin((180 - TETRA) * D2R) * Math.sin(p * D2R) * -1))];

// center: 중심 원자, lig: [원소, 결합 수(1 단일·2 이중·3 삼중), 방향], lp: 중심 원자의 비공유 전자쌍 방향
// ang: 책 표의 결합각, pairs: 화면에 표시할 각([i, j] 는 lig 번호, 'lp' 는 비공유 전자쌍)
export const MOLS = [
  { id: 'H2', f: 'H₂', name: '수소', center: 'H', lig: [['H', 1, v(1, 0, 0)]], lp: [], shape: '선형', ang: null, nd: 1, polar: false },
  { id: 'HF', f: 'HF', name: '플루오린화 수소', center: 'H', lig: [['F', 1, v(1, 0, 0)]], lp: [], shape: '선형', ang: null, nd: 1, polar: true },
  { id: 'CO2', f: 'CO₂', name: '이산화 탄소', center: 'C', lig: [['O', 2, v(-1, 0, 0)], ['O', 2, v(1, 0, 0)]], lp: [], shape: '선형', ang: 180, angT: '180°', nd: 2, polar: false, pairs: [[0, 1]] },
  { id: 'BeF2', f: 'BeF₂', name: '플루오린화 베릴륨', center: 'Be', lig: [['F', 1, v(-1, 0, 0)], ['F', 1, v(1, 0, 0)]], lp: [], shape: '선형', ang: 180, angT: '180°', nd: 2, polar: false, pairs: [[0, 1]] },
  { id: 'HCN', f: 'HCN', name: '사이안화 수소', center: 'C', lig: [['H', 1, v(-1, 0, 0)], ['N', 3, v(1, 0, 0)]], lp: [], shape: '선형', ang: 180, angT: '180°', nd: 2, polar: true, pairs: [[0, 1]] },
  { id: 'BF3', f: 'BF₃', name: '플루오린화 붕소', center: 'B', lig: ring([90, 210, 330]).map(d => ['F', 1, d]), lp: [], shape: '평면 삼각형', ang: 120, angT: '120°', nd: 3, polar: false, pairs: [[1, 2]] },
  { id: 'CH2O', f: 'CH₂O', name: '폼알데하이드', center: 'C', lig: [['O', 2, ring([90])[0]], ['H', 1, ring([90 + 122])[0]], ['H', 1, ring([90 - 122])[0]]], lp: [], shape: '평면 삼각형', ang: 120, angT: '약 120°', nd: 3, polar: true, pairs: [[1, 2], [0, 1]], angs: ['116°', '122°'] },
  { id: 'CH4', f: 'CH₄', name: '메테인', center: 'C', lig: TET4.map(d => ['H', 1, d]), lp: [], shape: '정사면체', ang: 109.5, angT: '109.5°', nd: 4, polar: false, pairs: [[1, 2]] },
  { id: 'CF4', f: 'CF₄', name: '테트라플루오린화 탄소', center: 'C', lig: TET4.map(d => ['F', 1, d]), lp: [], shape: '정사면체', ang: 109.5, angT: '109.5°', nd: 4, polar: false, pairs: [[1, 2]] },
  { id: 'CH3Cl', f: 'CH₃Cl', name: '클로로메테인', center: 'C', lig: [['Cl', 1, TET4[0]], ['H', 1, TET4[1]], ['H', 1, TET4[2]], ['H', 1, TET4[3]]], lp: [], shape: '사면체', ang: 109.5, angT: '약 109.5°', nd: 4, polar: true, pairs: [[1, 2]] },
  { id: 'NH3', f: 'NH₃', name: '암모니아', center: 'N', lig: pyr(107).map(d => ['H', 1, d]), lp: [v(0, 1, 0)], shape: '삼각뿔', ang: 107, angT: '107°', nd: 4, polar: true, pairs: [[1, 2]] },
  { id: 'H2O', f: 'H₂O', name: '물', center: 'O', lig: bent(104.5).map(d => ['H', 1, d]), lp: [norm(v(0, .55, .83)), norm(v(0, .55, -.83))], shape: '굽은 형', ang: 104.5, angT: '104.5°', nd: 4, polar: true, pairs: [[0, 1]] }
];
export const byId = id => MOLS.find(m => m.id === id);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / D2R;
// 결합 쌍극자(전기음성도가 큰 쪽으로 향하는 화살표)의 합
export function dipoles(m) {
  const per = m.lig.map(([e, , d]) => d.map(q => q * (EN[e] - EN[m.center])));
  const net = per.reduce((s, p) => s.map((q, i) => q + p[i]), [0, 0, 0]);
  return { per, net, mag: Math.hypot(...net) };
}
