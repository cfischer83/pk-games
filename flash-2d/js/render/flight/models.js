// Things that move in the 3D flight, put together from the same simple solids as the city: Zeatoe's drones (orange shells, blue belts with studs, a glass eye,
// silver barrels, as in the other levels), cars, rings, bolts and beams. A model looks towards +z.
import { KIND, PART, part } from './city.js';
const { plain, light, metal, shell } = KIND, O = '#ff8a1c', O2 = '#ffb53a', B = '#2348a8', B2 = '#152c74', W = '#dfe6f4', G = '#8c93aa', RED = '#ff2a34', CY = '#46f0ff';

export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qrot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const about = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
/** yaw to the right, then nose up, then right side down. */
export const aim = (yaw, pitch = 0, roll = 0) => qmul(qmul(about(0, 1, 0, yaw), about(1, 0, 0, -pitch)), about(0, 0, 1, -roll));
const FWD = about(1, 0, 0, Math.PI / 2);      // lays a standing solid down, its top to the front
const ID = [0, 0, 0, 1];

/** Black outlines round drones, cars and bolts. Off: Flash comes from his lineless kit here, and nothing else in the 3D city has lines. */
export const LINES = false;
/** The moving things of one picture, sorted by shape. */
export class Crowd {
  constructor() { this.plain = {}; this.ink = {}; }
  clear() { for (const l of [this.plain, this.ink]) for (const k in l) l[k].length = 0; }
  add(shape, p, s, q, o = {}, ink = false) { const l = ink ? this.ink : this.plain, a = l[shape] ??= []; part(a, p[0], p[1], p[2], s[0], s[1], s[2], o); a.push(q[0], q[1], q[2], q[3]); }
  /** A whole model at p, turned by q, k times its size. eye: colour of its eye; white: just been hit. */
  put(model, p, q = ID, k = 1, { eye = null, white = false, ink = LINES, time = 0, glow = 1 } = {}) {
    for (const m of model) { let { p: a, s, q: r = ID, o } = m; if (m.turn) r = qmul(about(...m.turn.slice(0, 3), time * m.turn[3]), r); if (m.eye && eye) o = { ...o, tint: eye.tint, glow: o.glow * eye.glow }; if (glow !== 1 && o.kind === light && !m.eye) o = { ...o, glow: o.glow * glow }; if (white) o = { ...o, kind: light, tint: '#ffffff', glow: 1.1 }; const v = qrot(q, [a[0] * k, a[1] * k, a[2] * k]); this.add(m.f, [p[0] + v[0], p[1] + v[1], p[2] + v[2]], [s[0] * k, s[1] * k, s[2] * k], qmul(q, r), o, ink && o.kind !== light); }
  }
}
/** f: shape; x, y, z: middle of its foot; w, h, d: size. */
const P = (f, x, y, z, w, h, d, tint, o = {}, m = {}) => ({ f, p: [x, y, z], s: [w, h, d], o: { kind: plain, skin: 'plain', glow: 0, tint, ...o }, ...m });
const ball = (x, y, z, r, tint, o, m) => P('ball', x, y - r, z, r * 2, r * 2, r * 2, tint, o, m), eye = (x, y, z, r) => [ball(x, y, z, r, B2), ball(x, y, z + r * 0.34, r * 0.82, CY, { kind: light, glow: 1.5 }, { eye: true }), ball(x - r * 0.3, y + r * 0.34, z + r * 0.98, r * 0.2, '#ffffff', { kind: light, glow: 1.6 })];
const studs = (n, r, y, tint = '#ffe27a', s = 0.16, arc = 1) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * Math.PI * 2 * arc; return ball(Math.sin(a) * r, y, Math.cos(a) * r, s, tint, { kind: light, glow: 1.2 }); });
const barrel = (x, y, z, r, l) => [P('cyl', x, y, z, r * 2, l, r * 2, W, { kind: metal }, { q: FWD }), P('cyl', x, y, z + l * 0.72, r * 2.5, l * 0.28, r * 2.5, G, { kind: metal }, { q: FWD }), P('cyl', x, y, z + l + 0.01, r * 1.4, 0.06, r * 1.4, '#ffcf6a', { kind: light, glow: 0.9 }, { q: FWD })];

export const MODELS = {
  // small and round, two humming fins
  scout: [ball(0, 0, 0, 1.15, O, { kind: metal }), P('cyl', 0, -0.26, 0, 2.46, 0.52, 2.46, B), ...studs(8, 1.24, 0, '#fff0b0', 0.12), P('ball', 0, 0.62, 0, 1.3, 0.72, 1.3, O2, { kind: metal }), ...eye(0, 0.12, 0.92, 0.56), ...[-1, 1].flatMap(e => [P('box', e * 1.5, -0.12, -0.1, 0.9, 0.22, 0.6, W, { kind: metal }), P('cyl', e * 2.0, -0.1, -0.1, 1.5, 0.16, 1.5, B2), P('cyl', e * 2.0, 0.06, -0.1, 1.25, 0.05, 1.25, '#bfe8ff', { kind: light, glow: 0.55 })]), P('cyl', 0, 1.2, 0, 0.12, 0.8, 0.12, G, { kind: metal }), ball(0, 2.05, 0, 0.16, RED, { kind: light, glow: 2 })],
  // a thrown spear with fins
  dart: [P('cyl', 0, 0, -1.7, 1.7, 3.0, 1.7, O, { kind: metal, taper: 0.62 }, { q: FWD }), P('cyl', 0, 0, 1.3, 1.05, 1.9, 1.05, W, { kind: metal, taper: 0.03 }, { q: FWD }), P('cyl', 0, 0, -0.5, 1.75, 0.5, 1.75, B, {}, { q: FWD }), ...eye(0, 0.62, 0.4, 0.42), ...[0, 1, 2, 3].map(i => P('box', 0, 0.6, -1.5, 0.16, 1.7, 1.5, B, { taper: 0.4 }, { q: about(0, 0, 1, Math.PI / 4 + i * Math.PI / 2), p: [-Math.sin(Math.PI / 4 + i * Math.PI / 2) * 0.55, Math.cos(Math.PI / 4 + i * Math.PI / 2) * 0.55, -1.2] })), P('cyl', 0, 0, -1.9, 1.1, 0.3, 1.1, '#ff9a3a', { kind: light, glow: 1.8 }, { q: FWD })],
  // hangs from its rotor, a gun on each side
  gunner: [P('cyl', 0, -1.9, 0, 0.5, 2.5, 0.5, O, { kind: metal, taper: 5.2 }), P('cyl', 0, 0.5, 0, 3.2, 0.62, 3.2, B), ...studs(10, 1.62, 0.8, '#fff0b0', 0.14), P('ball', 0, 0.7, 0, 2.7, 1.3, 2.7, O2, { kind: metal }), ...eye(0, -0.1, 1.06, 0.72), P('cyl', 0, 1.9, 0, 0.3, 0.7, 0.3, W, { kind: metal }), P('box', 0, 2.5, 0, 5.4, 0.1, 0.44, '#e9f0ff', { kind: metal }, { turn: [0, 1, 0, 26] }), P('box', 0, 2.5, 0, 0.44, 0.1, 5.4, '#e9f0ff', { kind: metal }, { turn: [0, 1, 0, 26] }), ...[-1, 1].flatMap(e => [P('box', e * 1.75, -0.3, 0, 1.1, 0.6, 0.8, B2), ...barrel(e * 2.25, 0, -0.5, 0.32, 2.3)])],
  // sits on walls and roofs
  turret: [P('cyl', 0, -1.5, 0, 3.5, 1.1, 3.5, B), ...studs(9, 1.76, -0.95, '#e8f0ff', 0.2), P('ball', 0, -1.5, 0, 3.1, 3.2, 3.1, O, { kind: metal }), P('cyl', 0, 0.62, 0, 1.5, 0.3, 1.5, O2), ...eye(0.62, 0.35, 1.05, 0.5), ...barrel(-0.5, 0, 1.0, 0.36, 1.9), P('cyl', -0.6, 1, -0.4, 0.1, 1.1, 0.1, G, { kind: metal }), ball(-0.6, 2.15, -0.4, 0.15, RED, { kind: light, glow: 2 })],
  mine: [ball(0, 0, 0, 1.25, O, { kind: metal }), P('cyl', 0, -0.22, 0, 2.64, 0.44, 2.64, B), ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].flatMap(([a, b]) => [ball(a * 1.05, b * 1.05, 0, 0.36, B), ball(a * 1.32, b * 1.32, 0, 0.2, '#fff27a', { kind: light, glow: 1.6 })]), ball(0, 0, 1.05, 0.44, RED, { kind: light, glow: 1.8 })],
  // the red eye that holds a fence
  lock: [ball(0, 0, 0, 1.3, RED, { kind: light, glow: 1.5 }, { eye: true }), P('torus', 0, 0, 0, 4.1, 4.1, 4.1, W, { kind: metal }), ...[0, 1, 2, 3].map(i => P('box', 0, 0, 0, 0.7, 0.9, 1.0, B, {}, { q: about(0, 0, 1, i * Math.PI / 2 + Math.PI / 4), p: [-Math.sin(i * Math.PI / 2 + Math.PI / 4) * 1.75, Math.cos(i * Math.PI / 2 + Math.PI / 4) * 1.75, 0] }))],
  // the big one: a flat ship with a belly full of scouts
  hauler: [P('ball', 0, -1.6, 0, 13, 4.4, 8.6, O, { kind: metal }), P('cyl', 0, -0.1, 0, 13.6, 1.0, 9.2, B), ...Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2; return ball(Math.sin(a) * 6.85, 0.42, Math.cos(a) * 4.65, 0.24, '#ffe27a', { kind: light, glow: 1.3 }); }), P('ball', 0, 0.6, -0.4, 6.4, 4.2, 5, O2, { kind: metal }), P('dome', 0, 2.7, -0.4, 3.4, 1.6, 3.0, B, { kind: metal }), ...eye(0, 0.55, 4.2, 1.35), ...eye(-3.5, 0.5, 3.5, 0.6), ...eye(3.5, 0.5, 3.5, 0.6), ...[-1, 1].flatMap(e => [...barrel(e * 5.2, -0.9, 2.2, 0.5, 3.2), P('cyl', e * 7.6, 0.2, -1.6, 2.2, 4.4, 2.2, B2, {}, { q: FWD }), P('cyl', e * 7.6, 0.2, 2.8, 2.5, 0.5, 2.5, W, { kind: metal }, { q: FWD }), P('cyl', e * 7.6, 0.2, 3.3, 1.6, 0.1, 1.6, '#ffb060', { kind: light, glow: 1.6 }, { q: FWD }), P('ball', e * 2.6, -4.2, 0.4, 2.2, 2.9, 2.2, B, { kind: metal }), P('cyl', e * 2.6, -1.9, 0.4, 0.7, 0.8, 0.7, G, { kind: metal }), P('cyl', e * 2.6, -3.0, 0.4, 2.3, 0.35, 2.3, '#8fd0ff', { kind: light, glow: 0.8 })])],
  bolt: [P('bolt', 0, -1.45, 0, 2.7, 2.9, 0.62, '#ffd21f', { kind: light, glow: 1.05 })],
  boltEdge: [P('bolt', 0, -1.45, 0, 2.7, 2.9, 0.62, '#ffb000', { kind: metal })],
};
const CAR = ['#f2f0f6', '#c94f5e', '#3f73c8', '#48b0a8', '#e8b04a', '#8a62b8', '#e07a9a', '#5a6a8a'];
/** A flying car, white in front and red behind. */
export const cars = CAR.map(c => [P('box', 0, -0.55, 0, 2.0, 0.8, 4.7, c, { kind: metal, taper: 0.94 }), P('box', 0, 0.22, -0.25, 1.7, 0.72, 2.5, '#2a3350', { kind: metal, taper: 0.7 }), P('box', 0, 0.9, -0.3, 1.15, 0.09, 1.6, c, { kind: metal }), ...[-1, 1].flatMap(e => [P('box', e * 0.7, -0.3, 2.34, 0.42, 0.26, 0.1, '#fff4d8', { kind: light, glow: 2.2 }), P('box', e * 0.7, -0.3, -2.36, 0.46, 0.22, 0.1, '#ff2a3a', { kind: light, glow: 2 }), P('box', e * 0.62, -0.72, 0, 0.5, 0.18, 3.4, '#7ae8ff', { kind: light, glow: 0.9 })])]);
export { CY, RED, about, light as LIGHT };
