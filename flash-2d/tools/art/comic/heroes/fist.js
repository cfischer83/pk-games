// Flash's robot fist, raised and charging: four plated fingers closed under the thumb, light leaking between the plates.
import { fromShapes, curve, rng } from '../ink.js';
import { space } from './kit.js';
const Z = 2.5, S = space(90, 100, Z), W = 440 * Z, H = 660 * Z;
const finger = (x, w, top, bot, lean = 0) => { const k = 80, a = x + lean; return { knuckle: [[a + 4, top + k, 1], [a, top + 34], [a + w * 0.16, top + 8], [a + w * 0.5, top], [a + w * 0.84, top + 8], [a + w, top + 34], [a + w - 4, top + k, 1], [a + w * 0.5, top + k + 9]], plate: [[x + 2 + lean * 0.7, top + k + 2, 1], [x + w * 0.5 + lean * 0.7, top + k + 12], [x + w - 2 + lean * 0.7, top + k + 2, 1], [x + w + lean * 0.4, top + k + 50], [x + w - 3, bot - 20], [x + w * 0.78, bot], [x + w * 0.5, bot + 4], [x + w * 0.22, bot], [x + 3, bot - 20], [x + lean * 0.4, top + k + 50]] }; };
const [A, B, C, D] = [finger(176, 60, 172, 330, -6), finger(234, 66, 148, 340, -2), finger(298, 68, 140, 344, 2), finger(364, 66, 156, 336, 7)];
export const shapes = {
  thumbTip: [[330, 300, 1], [296, 306], [266, 314], [246, 328], [242, 346], [254, 362], [280, 368], [306, 367], [334, 364, 1], [340, 332]],
  thumbMid: [[326, 299, 1], [364, 290], [402, 282, 1], [412, 326], [406, 372, 1], [368, 364], [330, 366, 1], [337, 332]],
  thumbBase: [[398, 280, 1], [428, 272], [450, 282], [466, 312], [470, 350], [458, 392], [436, 420, 1], [420, 392], [402, 374, 1], [410, 326]],
  k1: D.knuckle, p1: D.plate, k2: C.knuckle, p2: C.plate, k3: B.knuckle, p3: B.plate, k4: A.knuckle, p4: A.plate,
  palm: [[174, 300, 1], [168, 344], [176, 392], [198, 432], [226, 458, 1], [312, 470], [396, 458, 1], [428, 430], [452, 390], [440, 300, 1], [300, 280]],
  heel: [[190, 356], [206, 344], [234, 352], [256, 378], [266, 412], [262, 446], [240, 452], [214, 434], [196, 400]],
  cuff: [[212, 452, 1], [260, 466], [312, 470], [364, 466], [410, 452, 1], [424, 476], [418, 502, 1], [366, 518], [312, 522], [258, 518], [204, 502, 1], [198, 476]],
  plateMid: [[256, 536, 1], [312, 544], [368, 536, 1], [382, 600], [388, 680], [390, 780, 1], [232, 780, 1], [236, 680], [242, 600]],
  arm: [[206, 500, 1], [258, 516], [312, 520], [366, 516], [416, 500, 1], [444, 560], [464, 640], [472, 780, 1], [150, 780, 1], [158, 640], [178, 560]],
};
export const lines = [['cuff', [[204, 484], [258, 499], [312, 503], [366, 499], [420, 484]]], ['arm', [[178, 566], [208, 578], [238, 582]]], ['arm', [[444, 566], [416, 578], [386, 582]]], ['arm', [[162, 640], [200, 652], [234, 656]]], ['arm', [[462, 640], [424, 652], [392, 656]]], ['plateMid', [[242, 612], [312, 622], [382, 612]]], ['plateMid', [[238, 676], [312, 686], [388, 676]]], ['palm', [[290, 388], [330, 398], [380, 392]]], ['palm', [[284, 420], [330, 430], [392, 420]]], ['thumbBase', [[426, 292], [440, 320], [438, 356], [428, 388]]]];
export const REF = null;
export default () => fromShapes('fist', W, H, Object.fromEntries(Object.entries(shapes).map(([k, p]) => [k, S.shape(p)])), lines.map(([a, p]) => S.line(p, a)));
const STEEL = { base: '#aebbd4', shade: '#34415f', hi: '#ffffff', spec: 0.95, glow: 0.55, gloss: 18 }, DARKS = { base: '#6f7f9f', shade: '#1c2742', hi: '#dbe9ff', spec: 0.8, gloss: 18 };
const P = l => l.map(S.at);
function look(g, t) {
  const glow = (x, y, rx, ry, a) => { const [X, Y] = S.at([x, y]); g.save(); g.globalCompositeOperation = 'source-atop'; g.translate(X, Y); g.scale(rx * Z, ry * Z); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(120,220,255,${a})`); q.addColorStop(0.5, `rgba(60,150,255,${a * 0.35})`); q.addColorStop(1, 'rgba(40,110,255,0)'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  const seam = (p, w) => { const c = curve(P(p)); for (const [m, col] of [[3, 'rgba(70,170,255,.5)'], [1.7, '#8fe6ff'], [0.8, '#ffffff']]) t.brush(c, c.map((_, i) => w * m * Z * Math.sin(Math.PI * Math.min(1, Math.max(0.04, (i + 0.5) / c.length))) ** 0.6), col); };
  glow(312, 310, 170, 60, 0.5); glow(312, 478, 130, 40, 0.5);
  for (const p of [[[234, 214], [235, 262], [237, 312]], [[299, 196], [299, 250], [299, 300]], [[365, 200], [365, 240], [366, 286]]]) seam(p, 2.1);          // between the fingers
  seam([[262, 306], [312, 297], [366, 284], [402, 275]], 2); seam([[208, 489], [258, 504], [312, 508], [366, 504], [416, 489]], 2.2); seam([[312, 552], [312, 600]], 2.6); seam([[312, 632], [312, 668]], 2.6);
  for (const [x, y] of [[200, 206], [265, 186], [334, 178], [403, 192]]) { const [X, Y] = S.at([x, y]); for (const [r, c] of [[9, t.ink], [7, '#1c4f9c'], [5, '#69cdff'], [2.6, '#ffffff']]) { g.fillStyle = c; g.beginPath(); g.ellipse(X, Y, r * Z, r * 0.8 * Z, 0, 0, 7); g.fill(); } }
  for (const [x, y] of [[214, 474], [410, 474], [262, 556], [362, 556]]) { const [X, Y] = S.at([x, y]); for (const [r, c] of [[5, t.ink], [3.6, '#8797b8'], [1.4, '#ffffff']]) { g.fillStyle = c; g.beginPath(); g.arc(X - (r < 2 ? 2 : 0), Y - (r < 2 ? 2 : 0), r * Z, 0, 7); g.fill(); } }
  const r = rng(21), bolt = (a, b, w) => { const p = [], n = 8; for (let i = 0; i <= n; i++) { const u = i / n, d = 26 * Math.sin(Math.PI * u) * (r() - 0.5); p.push([a[0] + (b[0] - a[0]) * u + d, a[1] + (b[1] - a[1]) * u + d * 0.6]); } const q = P(p); for (const [m, c] of [[3.4, 'rgba(60,160,255,.4)'], [1.7, '#7fdcff'], [0.7, '#ffffff']]) t.brush(q, q.map((_, i) => w * m * Z * (1 - 0.7 * i / n)), c); };
  bolt([200, 206], [265, 186], 1.4); bolt([334, 178], [403, 192], 1.4); bolt([265, 186], [150, 250], 1.3); bolt([403, 192], [474, 262], 1.3); bolt([300, 300], [176, 420], 1.2); bolt([366, 284], [470, 420], 1.2); bolt([312, 508], [440, 600], 1.2); bolt([258, 504], [176, 620], 1.2);
}
export const STYLE = { K: 0.95, seed: 14, light: [-0.35, -0.78, 0.52], line: 4.6, cast: 1.6, featherStep: 9, rim: { dir: [0.85, 0.2], color: '#6fd2ff', width: 13 }, forms: [
  { areas: ['thumbTip'], z: 12, R: 60, ...STEEL, black: -0.02, feather: 1.8 }, { areas: ['thumbMid'], z: 11, R: 64, ...STEEL, black: -0.02, feather: 1.8 }, { areas: ['thumbBase'], z: 10, R: 66, ...STEEL, black: 0, feather: 1.8 },
  ...['k1', 'k2', 'k3', 'k4'].map((k, i) => ({ areas: [k], z: 9 - i * 0.1, R: 60, ...STEEL, black: -0.04, feather: 1.6 })), ...['p1', 'p2', 'p3', 'p4'].map((k, i) => ({ areas: [k], z: 8 - i * 0.1, R: 62, ...STEEL, black: 0.04, feather: 1.8 })),
  { areas: ['heel'], z: 7, R: 60, ...STEEL, black: 0.02, feather: 1.8 }, { areas: ['palm'], z: 6, R: 110, ...DARKS, black: 0.08, feather: 2 }, { areas: ['cuff'], z: 7, R: 60, ...DARKS, black: 0.02, feather: 1.8, groove: 1.6 },
  { areas: ['plateMid'], z: 5.5, R: 90, ...STEEL, black: 0.02, feather: 2.2, groove: 1.4 }, { areas: ['arm'], z: 5, R: 150, ...DARKS, black: 0.02, feather: 2.6, groove: 1.6 },
], extra: look };
