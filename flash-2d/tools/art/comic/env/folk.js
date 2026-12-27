// Prisoners: stooped animal folk in profile, built from outlines and finished with ink.js (heavy black, one cold rim light).
import { fromShapes, finish, sharp, curve } from '../ink.js';
import { lerp, rng } from './kit.js';

const limb = (pts, ws) => { const L = [], Rr = [], n = pts.length; for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; L.push([pts[i][0] + nx * ws[i], pts[i][1] + ny * ws[i]]); Rr.push([pts[i][0] - nx * ws[i], pts[i][1] - ny * ws[i]]); } const e = pts[n - 1], p = pts[n - 2], l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1, s = pts[0], q = pts[1], l2 = Math.hypot(s[0] - q[0], s[1] - q[1]) || 1; return [...L, [e[0] + (e[0] - p[0]) / l * ws[n - 1] * 0.8, e[1] + (e[1] - p[1]) / l * ws[n - 1] * 0.8], ...Rr.reverse(), [s[0] + (s[0] - q[0]) / l2 * ws[0] * 0.8, s[1] + (s[1] - q[1]) / l2 * ws[0] * 0.8]]; };
const disc = (c, r, n = 8, ry = r) => Array.from({ length: n }, (_, i) => [c[0] + Math.cos(i / n * 6.283) * r, c[1] + Math.sin(i / n * 6.283) * ry]);
export const KIND = {
  fox: { sl: 92, sh: 1, ear: 'point', tail: 'brush', fur: ['#8c5a3e', '#3c2420'], ruff: 1 }, wolf: { sl: 104, sh: 1.15, ear: 'point', tail: 'brush', fur: ['#7c7d8e', '#2e3042'], ruff: 1 },
  rabbit: { sl: 50, sh: 1.1, ear: 'long', tail: 'puff', fur: ['#a59c96', '#45403f'] }, bear: { sl: 62, sh: 1.5, ear: 'round', tail: 'none', fur: ['#5e4a3c', '#271d19'], skull: 1.12 },
  cat: { sl: 34, sh: 1.1, ear: 'cat', tail: 'thin', fur: ['#6e6876', '#2a2632'], ruff: 0.6 }, mouse: { sl: 64, sh: 0.8, ear: 'round', tail: 'thin', fur: ['#8f8886', '#3a3638'] },
  badger: { sl: 84, sh: 1.05, ear: 'small', tail: 'none', fur: ['#55555e', '#1f1f28'], stripe: 1 }, deer: { sl: 80, sh: 1.1, ear: 'leaf', tail: 'puff', fur: ['#8a6a50', '#3a2a22'] },
};
/** o: { kind, s, bulk, lean, phase, hem, hood, scarf, cap, cloth, legs, front (child looking at us) } -> { data, style, anchors } in a 560 x 1000 box, feet on y = 950 */
export function person(o) { const k = KIND[o.kind], s = o.s ?? 1, bulk = o.bulk ?? 1, lean = o.lean ?? 1, G = 950, H = [250, G - 405 * s], S = [H[0] + 60 * s * lean, H[1] - 252 * s], A = (p, dx, dy) => [p[0] + dx * s, p[1] + dy * s], sh = {}, strands = [];
  const C = o.front ? A(S, 14, -84) : A(S, 60, -46 + 30 * lean), a = o.front ? 0 : 0.3 + 0.3 * lean, hk = (k.skull ?? 1) * (o.front ? 1.2 : 1.22), hp = (x, y) => [C[0] + s * hk * (x * Math.cos(a) - y * Math.sin(a)), C[1] + s * hk * (x * Math.sin(a) + y * Math.cos(a))];
  const st = Math.sin(o.phase ?? 0.6) * 112 * s, F1 = [H[0] + st + 22 * s, G - 8], F2 = [H[0] - st - 14 * s, G - 8 - Math.max(0, st) * 0.18], K1 = [(H[0] + F1[0]) / 2 + 30 * s, (H[1] + F1[1]) / 2 - 6 * s], K2 = [(H[0] + F2[0]) / 2 + 22 * s, (H[1] + F2[1]) / 2], lw = [44 * bulk, 34, 24].map(v => v * s);
  const foot = (F, lift) => [A(F, -30, -22), A(F, -34, 6), A(F, 58, 8), A(F, 70, -6), A(F, 30, -30 - lift)];
  sh.legN = limb([A(H, 6, 30), K1, A(F1, 0, -20)], lw); sh.footN = foot(F1, 0); sh.legF = limb([A(H, -6, 30), K2, A(F2, 0, -20)], lw); sh.footF = foot(F2, 4);
  sh.ankN = sharp(limb([A(F1, -2, -46), A(F1, 2, -30)], [30 * s, 30 * s]).filter((_, i) => i !== 2 && i !== 5)); sh.ankF = sharp(limb([A(F2, -2, -46), A(F2, 2, -30)], [30 * s, 30 * s]).filter((_, i) => i !== 2 && i !== 5));
  const hem = (o.hem ?? 150), bx = 62 * bulk, hemPts = []; for (let i = 0; i <= 6; i++) hemPts.push([H[0] + lerp(-bx + 6, bx - 14, i / 6) * s, H[1] + (hem + (i % 2 ? 16 : 0) + 10 * i / 6) * s]);
  sh.coat = [A(S, -40, -30), [H[0] - (bx + 6) * s, H[1] - 150 * s], [H[0] - (bx + 8) * s, H[1] - 10 * s], [H[0] - bx * s, H[1] + (hem - 30) * s], ...hemPts, [H[0] + (bx - 6) * s, H[1] + 40 * s], [H[0] + (bx - 4) * s, H[1] - 40 * s], A(S, 58, 78), A(S, 50, -14), A(S, 8, -46)];
  const W = A(S, 118 - 16 * lean, 214), E = A(S, 30, 136);
  sh.armN = limb([A(S, 2, 22), E, W], [32 * bulk ** 0.5, 26, 19].map(v => v * s)); sh.armF = limb([A(S, 30, 28), A(E, 30, 2), A(W, 22, 2)], [28, 24, 18].map(v => v * s));
  sh.hand = disc(A(W, 16, 18), 21 * s, 7); sh.handF = disc(A(W, 36, 16), 19 * s, 7); sh.cuff = sharp(limb([A(W, -6, -14), A(W, 8, 6)], [25 * s, 25 * s]).filter((_, i) => i !== 2 && i !== 5)); sh.cuffF = sharp(limb([A(W, 18, -12), A(W, 30, 6)], [22 * s, 22 * s]).filter((_, i) => i !== 2 && i !== 5));
  if (k.tail === 'brush') sh.tail = limb([[H[0] - (bx - 4) * s, H[1] + 20 * s], A(H, -150, 120), A(H, -176, 250), A(H, -138, 336)], [16, 38, 44, 8].map(v => v * s)); else if (k.tail === 'thin') sh.tail = limb([[H[0] - (bx - 4) * s, H[1] + 40 * s], A(H, -140, 150), A(H, -190, 300), A(H, -260, 372), A(H, -330, 380)], [9, 8, 6, 4, 2].map(v => v * s)); else if (k.tail === 'puff') sh.tail = disc([H[0] - (bx + 14) * s, H[1] + 34 * s], 26 * s, 7);
  if (o.front) { // the child: head up, turned to us
    sh.head = [hp(-66, 4), hp(-60, -36), hp(-30, -58), hp(0, -62), hp(30, -58), hp(60, -36), hp(66, 4), hp(52, 36), hp(24, 54), hp(0, 58), hp(-24, 54), hp(-52, 36)];
    if (k.ear === 'long') { sh.ear = [hp(-44, -50), hp(-74, -120), hp(-70, -190), hp(-46, -196), hp(-30, -120), hp(-22, -56)]; sh.ear2 = [hp(44, -50), hp(84, -104), hp(120, -100), hp(124, -78), hp(74, -60), hp(30, -52)]; } else { sh.ear = [hp(-58, -34), hp(-72, -98), hp(-22, -60)]; sh.ear2 = [hp(58, -34), hp(72, -98), hp(22, -60)]; }
    sh.muzzle = [hp(-30, 14), hp(-16, 2), hp(0, -2), hp(16, 2), hp(30, 14), hp(24, 40), hp(0, 52), hp(-24, 40)]; sh.nose = disc(hp(0, 10), 8 * s, 6, 6 * s);
    sh.eyeL = [hp(-44, -12), hp(-32, -21), hp(-17, -12), hp(-31, -4)]; sh.eyeR = [hp(44, -12), hp(32, -21), hp(17, -12), hp(31, -4)]; sh.pupL = disc(hp(-30, -12), 7.5 * s, 6); sh.pupR = disc(hp(30, -12), 7.5 * s, 6);
    strands.push(Object.assign([hp(-48, -22), hp(-32, -27), hp(-16, -20)], { area: 'head' }), Object.assign([hp(48, -22), hp(32, -27), hp(16, -20)], { area: 'head' }), Object.assign([hp(-12, 34), hp(0, 37), hp(12, 34)], { area: 'muzzle' }));
  } else { const sl = k.sl * 0.74, t = k.sh, R = k.ruff ?? 0;
    sh.eyeL = [hp(22, -19), hp(35, -25), hp(48, -18), hp(35, -13)]; sh.pupL = disc(hp(38, -17.5), 5.2 * s * hk, 6);
    sh.head = [hp(-60, 2), hp(-50, -38), hp(-8, -58), hp(34, -46), hp(56, -28 * t), hp(56 + sl * 0.55, -13 * t), hp(56 + sl, 0), hp(56 + sl - 2, 15 * t), hp(56 + sl * 0.45, 22 * t), hp(40, 36), ...(R ? [hp(18, 46), hp(-14, 50 + 22 * R), hp(-26, 44), hp(-52, 44 + 16 * R), hp(-52, 28)] : [hp(6, 50), hp(-40, 42)])];
    sh.nose = disc(hp(56 + sl - 5, 5), 9 * s * t ** 0.5, 6);
    sh.ear = k.ear === 'point' ? [hp(-42, -36), hp(-74, -118), hp(-48, -126), hp(0, -52)] : k.ear === 'long' ? [hp(-14, -52), hp(-70, -92), hp(-170, -96), hp(-198, -74), hp(-150, -62), hp(-56, -38)] : k.ear === 'cat' ? [hp(-34, -44), hp(-52, -98), hp(-6, -56)] : k.ear === 'leaf' ? [hp(-30, -46), hp(-80, -70), hp(-128, -64), hp(-84, -40), hp(-40, -34)] : disc(hp(-30, -56), (k.ear === 'small' ? 17 : 30) * s);
    strands.push(Object.assign([hp(18, -24), hp(34, -31), hp(52, -22)], { area: 'head' }), Object.assign([hp(56 + sl * 0.5, 20 * t), hp(40, 22), hp(28, 18)], { area: 'head' }));
    if (k.stripe) sh.stripe = [hp(-30, -52), hp(20, -44), hp(56 + sl * 0.6, -10 * t), hp(56 + sl * 0.6, 0), hp(20, -24), hp(-36, -30)];
    if (o.hood) delete sh.ear; if (o.hood) sh.hood = [hp(-74, 14), hp(-66, -50), hp(-14, -76), hp(40, -60), hp(60, -34), hp(44, -22), hp(8, -6), hp(-6, 44), hp(-30, 64), hp(-62, 58)];
    if (o.cap) sh.cap = [hp(-56, -26), hp(-40, -62), hp(4, -72), hp(40, -56), hp(84, -36), hp(86, -26), hp(40, -34), hp(-10, -36)];
  }
  if (o.scarf) sh.scarf = limb([A(S, -40, -34), A(S, 10, -14), A(S, 56, -6)], [17 * s, 20 * s, 15 * s]);
  if (o.pack) sh.pack = [[H[0] - (bx + 4) * s, H[1] - 190 * s], [H[0] - (bx + 70) * s, H[1] - 170 * s], [H[0] - (bx + 84) * s, H[1] - 70 * s], [H[0] - (bx + 40) * s, H[1] - 20 * s], [H[0] - (bx - 6) * s, H[1] - 40 * s]];
  strands.push(Object.assign([A(S, 30, 96), [H[0] + 26 * s, H[1] - 10 * s], [H[0] + 16 * s, H[1] + (hem - 30) * s]], { area: 'coat' }));
  const data = fromShapes('p', 560, 1000, sh, strands), fur = o.fur ?? k.fur, cloth = o.cloth ?? ['#4a4c5a', '#1d1e28'], legs = o.legs ?? ['#3a3a44', '#16161c'], steel = ['#59607a', '#1a1c28'], has = n => sh[n] ? [n] : [];
  const bk = o.black ?? 0.2, style = { K: 1, light: [-0.32, -0.82, 0.46], rim: { dir: [-0.92, -0.3], color: '#c4e6ff', width: 5 }, line: 1.7, ink: '#07070c', ambient: '#34446e', cast: 1.2, seed: (o.seed ?? 3), forms: [
    { areas: [...has('pupL'), ...has('pupR'), 'nose'], z: 9, R: 8, base: '#0a0a10', shade: '#0a0a10', solid: true, feather: 0, rim: 0 },
    { areas: [...has('eyeL'), ...has('eyeR')], z: 8.5, R: 8, base: '#e6eef6', shade: '#9aa8c0', plain: ['eyeL', 'eyeR'], black: -9, feather: 0, rim: 0 },
    { areas: ['cuff', 'ankN'], z: 8, R: 14, base: steel[0], shade: steel[1], black: 0.1, spec: 0.8, gloss: 20, feather: 0.4 },
    { areas: ['hand'], z: 7, R: 20, base: fur[0], shade: fur[1], black: bk },
    { areas: ['armN'], z: 6.5, R: 30, base: cloth[0], shade: cloth[1], black: bk, innerRim: true },
    { areas: [...has('cap'), ...has('hood')], z: 6.2, R: 40, base: o.hoodC?.[0] ?? cloth[0], shade: o.hoodC?.[1] ?? cloth[1], black: bk },
    { areas: [...has('muzzle')], z: 6.1, R: 30, base: '#c9c2bc', shade: '#55505a', black: bk - 0.2, groove: 0 },
    { areas: [...has('stripe')], z: 6.1, R: 20, base: '#c9c6c8', shade: '#5a5a66', black: bk },
    { areas: [...has('ear'), ...has('ear2')], z: 6, R: 20, base: fur[0], shade: fur[1], black: bk },
    { areas: ['head'], z: 5.5, R: 52, base: fur[0], shade: fur[1], black: o.front ? bk - 0.14 : bk, groove: 0.3 },
    { areas: [...has('scarf')], z: 5.2, R: 18, base: o.scarfC?.[0] ?? '#6a3a34', shade: o.scarfC?.[1] ?? '#2a1416', black: bk },
    { areas: ['coat'], z: 5, R: 80, base: cloth[0], shade: cloth[1], black: bk, rough: 0.12, groove: 0.8 },
    { areas: [...has('pack')], z: 4.6, R: 40, base: '#5a5040', shade: '#241f18', black: bk },
    { areas: ['legN', 'footN'], z: 4, R: 34, base: legs[0], shade: legs[1], black: bk + 0.05 },
    { areas: [...has('tail')], z: 3, R: 40, base: fur[0], shade: fur[1], black: bk },
    { areas: ['cuffF', 'ankF'], z: 2.6, R: 14, base: steel[0], shade: steel[1], black: 0.25, feather: 0.4 },
    { areas: ['handF'], z: 2.4, R: 18, base: fur[1], shade: fur[1], black: 0.5 },
    { areas: ['armF', 'legF', 'footF'], z: 2, R: 30, base: cloth[1], shade: '#0c0c12', black: 0.45 },
  ].filter(f => f.areas.length) };
  return { data, style, wrist: A(W, 14, 6), back: [H[0] - (bx - 8) * s, H[1] - 60 * s], ankN: A(F1, 0, -38), ankF: A(F2, 0, -38), top: Math.min(...Object.values(sh).flat().map(q => q[1])) };
}
export const draw = (o, canvas) => { const f = person(o), k = 1.4, r = finish(f.data, { ...f.style, K: k }, canvas); return { ...f, canvas: r.canvas, k }; };
