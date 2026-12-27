// Flash in the story pictures (hero leap, stance, close-up, fist). Areas of one form are lit together
// (chest fur is part of the body, the mask part of the head). z: what is in front throws a shadow on what is behind.
import { blob, curve } from '../ink.js';
export const FUR = { base: '#a9afc0', shade: '#525b7c', hi: '#eef2ff' }, WHITE = { base: '#ffffff', shade: '#93a5d2', hi: '#ffffff' }, STEEL = { base: '#b9c6dc', shade: '#3f4b69', hi: '#ffffff', spec: 0.95, glow: 0.5, chrome: 0.8 };
export const SHOE = { base: '#2f45c8', shade: '#101a63', hi: '#9db4ff', spec: 0.8, gloss: 26, glow: 0.5, rough: 0.02, colors: { patch: ['#ee2b2b', '#7c0d1c'] } };
export const parts = (o = {}) => [
  { areas: ['hair'], z: 6, R: 120, soft: 0.2, ...WHITE, black: -0.2, feather: 1.5, strands: 26, groove: 1.1, glow: 0.2 },
  { areas: ['muzzle'], z: 5, R: 24, ...WHITE, black: -0.42, feather: 0.6 },
  { areas: ['nose'], z: 6, R: 8, solid: true, base: '#111111', shade: '#000000', gloss: 10, sheen: '#c8d6ff' },
  { areas: ['head', 'rim', 'mask', 'eye', 'earIn'], z: 4, R: 74, soft: 0.16, ...FUR, black: -0.16, feather: 1.1, groove: 0.8, solid: ['mask'], plain: ['eye'], sheen: '#343a66', gloss: 6, colors: { rim: ['#f4f6fd', '#93a2c8'], mask: ['#15151f', '#000000'], eye: ['#ffffff', '#b9c4e4'], earIn: ['#e9c9c2', '#9a6a78'] } },
  { areas: ['body', 'belly'], z: 3, R: 62, soft: 0.16, ...FUR, black: -0.14, feather: 1.1, groove: 0.8, colors: { belly: ['#ffffff', '#8fa0cc'] } },
  { areas: ['arm'], z: 1, R: 30, ...FUR, black: -0.1, feather: 0.9 },
  { areas: ['glove'], z: 1.5, R: 46, ...WHITE, black: -0.14, feather: 1.1 },
  { areas: ['ball'], z: 7, R: 60, ...STEEL, black: -0.02, feather: 1, gloss: 22 },
  { areas: ['steel'], z: 8, R: 24, ...STEEL, black: 0.06, feather: 0.8, gloss: 16 },
  { areas: ['gauntlet', 'panel'], z: 9, R: 54, ...STEEL, black: 0.02, feather: 1, gloss: 20, groove: 1.2, colors: { panel: ['#8c9ab6', '#2c3550'] } },
  { areas: ['tail', 'tailB'], z: 0, R: 56, ...FUR, black: -0.05, feather: 1.1, solid: ['tailB'], sheen: '#3c4470', gloss: 5, colors: { tailB: ['#16161f', '#000000'] } },
  { areas: ['cuff'], z: 6, R: 110, ...WHITE, black: -0.22, feather: 1.5 },
  { areas: ['shoe', 'patch'], z: 7, R: 150, soft: 0.2, ...SHOE, black: 0.02, feather: 1.7 },
].map(f => ({ ...f, ...(o[f.areas[0]] || {}) }));
/** An angry eye: white shape cut off by the brow, tall pupil hanging from it, one glint. */
export function eye(g, t, white, pupil, tilt, r, glint, fire) { blob(g, white, '#ffffff'); g.save(); g.translate(pupil[0], pupil[1]); g.rotate(tilt); g.fillStyle = t.ink; g.beginPath(); g.ellipse(0, 0, r[0], r[1], 0, 0, 7); g.fill(); if (fire) { g.fillStyle = fire; g.beginPath(); g.ellipse(-glint[0] * 0.6, r[1] * 0.45, r[0] * 0.5, r[1] * 0.3, 0, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.ellipse(glint[0], glint[1], r[0] * 0.28, r[1] * 0.26, 0, 0, 7); g.fill(); g.restore(); }

export const FLASH_HERO = { K: 1.2, light: [-0.55, -0.62, 0.55], line: 2.0, cast: 1, rim: { dir: [0.85, 0.35], color: '#ff9a4a', width: 8 }, origin: [-60, 262],
  forms: parts({ glove: { R: 70, black: -0.34, castInk: 0, feather: 0.9, z: 5 }, gauntlet: { black: -0.02, horizon: -0.3, chrome: 0.6, ground: '#b5856a' }, steel: { black: -0.02 }, ball: { black: -0.1, horizon: -0.2 }, shoe: { plain: ['patch'] } }),
  extra(g, t) {
    eye(g, t, [[246, 855], [242, 871], [245, 891], [256, 913], [276, 931], [297, 941], [322, 938], [338, 930], [350, 916], [345, 908], [328, 901], [308, 893], [286, 882], [264, 868]], [316, 908], -0.42, [8.5, 17], [2, -6]);
    eye(g, t, [[402, 789], [410, 801], [417, 822], [420, 845], [416, 864], [406, 882], [392, 889], [388, 878], [395, 861], [400, 844], [401, 822], [400, 804]], [408, 838], -0.2, [6, 19], [1.5, -7]);
    t.brush(curve([[240, 848], [266, 866], [292, 880], [318, 893], [352, 909]]), 7); t.brush(curve([[399, 786], [398, 812], [399, 838], [392, 864], [384, 884]]), 5);   // brow line over each eye
  } };

const FIST = { areas: ['fist', 'forearm', 'steelD'], z: 9, R: 26, soft: 0.3, ...STEEL, black: -0.12, feather: 0.7, gloss: 20, groove: 0.45, horizon: -0.34, chrome: 0.55, rough: 0.02, ground: '#b5856a', colors: { forearm: ['#8c9ab6', '#2c3550'], steelD: ['#5f6c8a', '#1c2238'] } };
const standParts = o => [...parts({ body: { areas: ['body', 'belly', 'crotch'], solid: ['crotch'], colors: { belly: ['#ffffff', '#8fa0cc'], crotch: ['#16161f', '#000000'] } }, muzzle: { areas: ['muzzle', 'mouth'], solid: ['mouth'], colors: { mouth: ['#16161f', '#000000'] } },
  glove: { z: 5, R: 40, black: -0.3, feather: 0.9 }, cuff: { areas: ['cuff', 'cuffIn'], R: 70, colors: { cuffIn: ['#aab6d8', '#55628c'] } }, shoe: { plain: ['patch'], R: 110 }, arm: { R: 22 }, ...o }), FIST];
export const FLASH_STAND = { K: 1.3, light: [-0.5, -0.6, 0.62], line: 2.0, cast: 1, rim: { dir: [0.85, 0.35], color: '#ff9a4a', width: 8 }, origin: [366, 1006], forms: standParts({ hair: { black: -0.4, feather: 1.2 } }),
  extra(g, t) { g.save(); g.translate(690, 1344); g.rotate(0.08); g.fillStyle = t.ink; g.beginPath(); g.ellipse(0, 0, 5.5, 12.5, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-1.2, -5, 1.8, 3.4, 0, 0, 7); g.fill(); g.restore(); } };

// close-up: fire from the lower left, cold edge on the right
const warm = (c, k = [1, 0.93, 0.82]) => '#' + [1, 3, 5].map((i, j) => Math.round(Math.min(255, parseInt(c.slice(i, i + 2), 16) * k[j])).toString(16).padStart(2, '0')).join('');
const fireLit = forms => forms.map(f => ({ ...f, base: f.solid === true ? f.base : warm(f.base), hi: '#ffcf8f', glow: f.glow ?? 0.42, colors: f.colors && Object.fromEntries(Object.entries(f.colors).map(([k, v]) => [k, f.solid?.includes?.(k) || k === 'eye' ? v : [warm(v[0]), v[1]]])) }));
const hash = n => { const v = Math.sin(n * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };
/** Short fur strokes along a line, leaning the way the fur lies. dir: unit-ish vector the strokes point along. */
function fur(t, line, dir, len = 12, step = 4, w = 1.6, seed = 1) { const P = curve(line, false, 12); let acc = 0, n = 0; for (let i = 1; i < P.length; i++) { acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (acc < step) continue; acc = 0; n++; const r = hash(n + seed * 17), r2 = hash(n * 3.3 + seed), l = len * (0.45 + 1.1 * r), a = Math.atan2(dir[1], dir[0]) + (r2 - 0.5) * 0.7, x = P[i][0], y = P[i][1], b = (hash(n * 7.7 + seed) - 0.5) * 0.5;
    t.brush(curve([[x - Math.cos(a) * l * 0.25, y - Math.sin(a) * l * 0.25], [x + Math.cos(a + b) * l * 0.4, y + Math.sin(a + b) * l * 0.4], [x + Math.cos(a + b * 2) * l, y + Math.sin(a + b * 2) * l]], false, 5), w * (0.6 + 0.8 * r2)); } }
const fireGlint = (g, x, y, rx, ry, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = '#ff8a2a'; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = '#ffe9a8'; g.beginPath(); g.ellipse(-rx * 0.15, ry * 0.2, rx * 0.5, ry * 0.5, 0, 0, 7); g.fill(); g.restore(); };
/** A clump of hair strokes along one lock: they start thick at the root, run together and taper out toward the tip. */
function clump(t, centre, n, half, seed, w = 2.6) { const C = curve(centre, false, 14), m = C.length - 1, at = u => { const f = clamp01(u) * m, i = Math.min(m - 1, Math.floor(f)), k = f - i, a = C[i], b = C[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [a[0] + dx * k, a[1] + dy * k, -dy / l, dx / l]; };
  for (let j = 0; j < n; j++) { const r = hash(j * 5.1 + seed * 13), r2 = hash(j * 9.7 + seed * 3), off = ((j + 0.5) / n - 0.5) * 2 + (r - 0.5) * 0.5, u0 = 0.02 + 0.2 * r2, u1 = 0.5 + 0.48 * hash(j * 2.3 + seed), P = [], W = []; const steps = 22;
    for (let k = 0; k <= steps; k++) { const v = k / steps, u = u0 + (u1 - u0) * v, q = at(u), h = half * (1 - 0.88 * u) * off; P.push([q[0] + q[2] * h, q[1] + q[3] * h]); W.push(w * (0.55 + 0.9 * r) * Math.min(1, v * 9 + 0.25) * (1 - v) ** 1.3); } t.brush(P, W); } }
const clamp01 = v => Math.max(0, Math.min(1, v));
const O = [350, 1075], flow = L => L.map(p => p.map(q => [q[0] - O[0], q[1] - O[1]]));
export const FLASH_CLOSE = { K: 3.75, light: [-0.62, 0.52, 0.58], line: 1.5, cast: 0.6, featherStep: 2.4, rim: { dir: [0.9, -0.3], color: '#6fb6ff', width: 4.5 }, origin: O,
  forms: fireLit(standParts({ hair: { black: -0.02, feather: 1.3, strands: 0, R: 150, tilt: [-0.75, 0.55], flow: flow([[[560, 1230], [640, 1170], [740, 1110], [850, 1080], [915, 1066]], [[600, 1290], [700, 1240], [800, 1180], [880, 1152]], [[520, 1180], [580, 1110], [680, 1065], [790, 1035]], [[660, 1300], [720, 1280], [770, 1276]]]) },
    head: { black: -0.06, feather: 1, R: 60, tilt: [-0.35, 0.45], base: '#7c8299', shade: '#363e60', colors: { rim: ['#f4f6fd', '#93a2c8'], mask: ['#15151f', '#000000'], eye: ['#ffffff', '#aebbe6'], earIn: ['#d9aaa6', '#7c4f66'] } }, muzzle: { areas: ['muzzle', 'mouth'], solid: ['mouth'], colors: { mouth: ['#16161f', '#000000'] }, black: -2, feather: 0, castInk: 0, R: 30 } })),
  extra(g, t) {
    g.save(); g.translate(690, 1344); g.rotate(0.08); g.fillStyle = t.ink; g.beginPath(); g.ellipse(0, 0, 5.5, 12.5, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-1.4, -6, 1.7, 3.2, 0, 0, 7); g.fill(); g.restore();
    fireGlint(g, 598.5, 1369, 3.2, 5.2, -0.25); fireGlint(g, 688.6, 1351.5, 2.3, 3.6, 0.05);          // the fire, reflected low in each pupil
    fur(t, [[516, 1162], [523, 1185], [512, 1215], [497, 1235], [476, 1268], [463, 1305], [464, 1340], [472, 1362], [494, 1388], [514, 1404]], [-0.75, 0.66], 11, 3.2, 1.5, 1);   // where the white of the face meets the grey
    fur(t, [[476, 1440], [492, 1452], [512, 1458]], [-0.5, 0.86], 10, 5, 1.3, 2); fur(t, [[745, 1392], [770, 1398], [795, 1404]], [0.95, 0.25], 9, 5, 1.2, 5);
    fur(t, [[470, 1205], [476, 1190], [480, 1172]], [0.25, -0.95], 12, 4, 1.2, 6);
    clump(t, [[522, 1162], [580, 1108], [660, 1070], [740, 1050], [799, 1032]], 6, 20, 1); clump(t, [[545, 1202], [620, 1142], [720, 1097], [830, 1074], [914, 1067]], 7, 24, 2);
    clump(t, [[578, 1228], [660, 1177], [760, 1132], [850, 1111], [910, 1104]], 6, 20, 3); clump(t, [[592, 1264], [680, 1217], [770, 1182], [840, 1161], [880, 1152]], 6, 18, 4);
    clump(t, [[612, 1292], [680, 1264], [735, 1263], [770, 1275]], 4, 10, 5, 2);
  } };
