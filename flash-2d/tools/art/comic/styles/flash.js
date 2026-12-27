// Flash's colours and how each part of him is finished. Areas of one form are lit together (chest fur is
// part of the body, the mask part of the head). z: what is in front throws a shadow on what is behind.
import { blob, curve } from '../ink.js';
const FUR = { base: '#a9afc0', shade: '#525b7c', hi: '#eef2ff' }, WHITE = { base: '#ffffff', shade: '#93a5d2', hi: '#ffffff' }, STEEL = { base: '#b7c2d6', shade: '#434f6b', hi: '#ffffff', spec: 0.95, glow: 0.5 };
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
  { areas: ['gauntlet'], z: 9, R: 54, ...STEEL, black: 0.02, feather: 1, gloss: 20, groove: 1.2 },
  { areas: ['tail', 'tailB'], z: 0, R: 56, ...FUR, black: -0.05, feather: 1.1, solid: ['tailB'], sheen: '#3c4470', gloss: 5, colors: { tailB: ['#16161f', '#000000'] } },
  { areas: ['cuff'], z: 6, R: 110, ...WHITE, black: -0.22, feather: 1.5 },
  { areas: ['shoe', 'patch'], z: 7, R: 150, soft: 0.2, rough: 0.02, base: '#2f45c8', shade: '#101a63', hi: '#9db4ff', black: 0.02, feather: 1.7, spec: 0.8, gloss: 26, glow: 0.5, colors: { patch: ['#ee2b2b', '#7c0d1c'] } },
].map(f => ({ ...f, ...(o[f.areas[0]] || {}) }));
/** An angry eye: white shape cut off by the brow, tall pupil hanging from it, one glint. */
export function eye(g, t, white, pupil, tilt, r, glint) { blob(g, white, '#ffffff'); g.save(); g.beginPath(); curve(white, true).forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.clip(); g.fillStyle = 'rgba(120,140,200,.55)'; g.translate(0, 0); g.beginPath(); const [a, b] = [white[0], white[1]]; g.restore(); g.save(); g.translate(pupil[0], pupil[1]); g.rotate(tilt); g.fillStyle = t.ink; g.beginPath(); g.ellipse(0, 0, r[0], r[1], 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(glint[0], glint[1], r[0] * 0.28, r[1] * 0.26, 0, 0, 7); g.fill(); g.restore(); }
export const FLASH_LEAP = { K: 1.2, light: [-0.55, -0.62, 0.55], line: 2.0, cast: 1, rim: { dir: [0.85, 0.35], color: '#ff9a4a', width: 8 }, forms: parts(), origin: [-60, 262],
  extra(g, t) {
    eye(g, t, [[246, 855], [242, 871], [245, 891], [256, 913], [276, 931], [297, 941], [322, 938], [338, 930], [350, 916], [345, 908], [328, 901], [308, 893], [286, 882], [264, 868]], [316, 908], -0.42, [8.5, 17], [2, -6]);
    eye(g, t, [[402, 789], [410, 801], [417, 822], [420, 845], [416, 864], [406, 882], [392, 889], [388, 878], [395, 861], [400, 844], [401, 822], [400, 804]], [408, 838], -0.2, [6, 19], [1.5, -7]);
    t.brush(curve([[240, 848], [266, 866], [292, 880], [318, 893], [352, 909]]), 7); t.brush(curve([[399, 786], [398, 812], [399, 838], [392, 864], [384, 884]]), 5);   // brow line over each eye
  } };
