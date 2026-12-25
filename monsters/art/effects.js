/* Effects, shots, pickups, moods and debris. */
'use strict';
const { S, Frame, BLACK, tile } = require('./forge');
const { cos, sin, round, hypot, abs, atan2, min, max, PI, floor } = Math;
const K = BLACK, W = 0x30;
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const M = { '#': K, w: W, r: 0x16, d: 0x06, o: 0x27, y: 0x28, c: 0x38, g: 0x1A, l: 0x2A, b: 0x11, i: 0x21, s: 0x31, a: 0x10, k: 0x00, p: 0x25, m: 0x14, n: 0x07, t: 0x17, u: 0x37, v: 0x0C, q: 0x1C };
const small = (rows, map = M) => { const w = max(...rows.map(r => r.length)), f = new Frame(16, 16, 8, 8); f.stamp(rows, -(w >> 1), -(rows.length >> 1), map); return f; };
const flipX = f => { const g = new Frame(f.w, f.h, f.ax, f.ay); for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) g.px[y * f.w + f.w - 1 - x] = f.px[y * f.w + x]; return g; };

/* Fire is built from overlapping puffs, hottest colour in the middle. */
function puffs(f, list, ramp) {
  ramp.forEach(([c, k]) => { for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const X = x + 0.5 - f.ax, Y = y + 0.5 - f.ay; if (list.some(([a, b, r]) => hypot(X - a, Y - b) < r * k)) f.px[y * f.w + x] = c; } });
  return f;
}
const FIRE = [[0x06, 1], [0x16, 0.86], [0x27, 0.62], [0x38, 0.36]], SMOKE = [[0x00, 1], [0x10, 0.8]];
function boom(size, i) {
  const r = rng(size * 31 + 7), f = new Frame(size, size, size >> 1, size >> 1), R = size / 2 - 1, list = [];
  const spread = [0.1, 0.42, 0.62, 0.72, 0.8][i], pr = [0.42, 0.52, 0.4, 0.28, 0.16][i];
  for (let k = 0; k < 9; k++) { const a = k / 9 * 2 * PI + r() * 0.6, d = R * spread * (0.75 + r() * 0.4); const q = R * pr * (0.75 + r() * 0.5), e = min(d, R - q - (i > 2 ? i : 0)); list.push([cos(a) * e, sin(a) * e - (i > 2 ? i : 0), q]); }
  if (i < 2) list.push([0, 0, R * (i ? 0.66 : 0.5)]);
  return puffs(f, list, i === 0 ? [[0x27, 1], [0x38, 0.86], [W, 0.6]] : i < 3 ? FIRE : i === 3 ? [[0x06, 1], [0x16, 0.7], [0x00, 0.4]] : SMOKE);
}
const spark = i => { const f = new Frame(24, 24, 12, 12), L = [4, 8, 11][i], s = [0, 2, 6][i]; for (let k = 0; k < 8; k++) { const a = k * PI / 4 + 0.2, l = k % 2 ? L * 0.7 : L; f.line(round(cos(a) * s), round(sin(a) * s), round(cos(a) * l), round(sin(a) * l), k % 2 ? 0x28 : W); } if (i < 2) puffs(f, [[0, 0, 5 - i * 1.6]], [[0x28, 1], [W, 0.7]]); return f; };
const dust = i => { const f = new Frame(24, 16, 12, 14), r = [[3.4, 0], [3.8, 4], [2.4, 7]][i]; return puffs(f, [[-r[1] - 2, -2 - i, r[0]], [r[1] + 2, -2 - i, r[0]], [0, -3 - i * 2, r[0] * 0.8]], [[0x10, 1], [W, 0.72]]); };
const splash = i => { const f = new Frame(56, 44, 28, 40), h = [14, 30, 20][i], s = [6, 11, 17][i]; for (const [k, m] of [[-1, 0.7], [-0.5, 1], [0, 0.8], [0.5, 1], [1, 0.7]]) { const x = k * s; f.part(S.cap(x * 0.6, 0, 3.4 - i * 0.6, x * 1.25, -h * m, 1.4), { tones: [0x11, 0x21, W], at: [-0.1, 0.6] }, { R: 3, line: null }); f.put(max(-23, min(22, round(x * 1.5))), max(-36, round(-h * m - 4 - i * 2)), W); } return f; };
/* Dragon breath: a roaring cone that runs downhill from the jaws. Anchor is the mouth. */
function flame(i) {
  const f = new Frame(104, 56, 2, 14), r = rng(40 + i), list = [], len = [44, 92, 96, 90, 92][i], from = i === 4 ? 44 : 0, n = 26;
  for (let k = 0; k < n; k++) { const t = k / (n - 1), d = from + (len - from) * t, j = sin(k * 1.7 + i * 2.1) * (1.5 + t * 5); list.push([d - 3, d * 0.2 + j, (3 + t * 9.5) * (0.8 + r() * 0.35) * (i === 4 ? 0.72 : 1)]); }
  return puffs(f, list.map(([x, y, q]) => [min(x, 99 - q), max(-12 + q, min(y, 40 - q)), q]), FIRE);
}
/* Bear roar: stacked sound rings. */
function roar(i) {
  const f = new Frame(88, 72, 2, 36);
  for (let k = 0; k < 3; k++) { const R = 18 + ((k * 22 + i * 7) % 66); for (let a = -62; a <= 62; a++) { const q = a * PI / 180, x = cos(q) * R, y = sin(q) * R * 0.86; if (abs(y) > 34) continue; for (let t = 0; t < 4; t++) f.put(round(x - t), round(y), t === 0 || t === 3 ? 0x11 : t === 1 ? W : 0x31); } }
  return f;
}
const wave = i => { const f = new Frame(32, 24, 16, 22); const h = [12, 17, 13][i]; f.part(S.I(S.poly([[-13, 0], [-7, -h * 0.55], [1, -h], [7, -h - 2], [4, -h * 0.55], [9, -h * 0.35], [13, 0]]), (x, y) => y + 1), { tones: [0x07, 0x17, 0x37], at: [0, 0.7] }, { R: 5 }); for (const [x, y] of [[-10, -h], [10, -h + 2], [12 - i * 2, -h - 3]]) f.stamp(['##', '#t'], x, y, M); return f; };
const ball = (r, tones, at = [0.1, 0.82]) => { const f = new Frame(24, 24, 12, 12); f.part(S.circle(0, 0, r), { tones, at }, { R: r }); return f; };
const blob = (r, tones, i) => { const f = new Frame(24, 24, 12, 12); f.part(S.SU(3, S.ell(0, 0, r + (i ? 1.4 : 0), r - (i ? 1 : 0)), S.circle(-r * 0.9, i ? 1 : -1, r * 0.45)), { tones, at: [0, 0.75] }, { R: r }); return f; };
const icicle = i => { const f = new Frame(24, 40, 12, 2); f.part(S.poly([[-6, 0], [6, 0], [2, 22], [0, 34], [-3, 20]]), { tones: [0x11, 0x31, W], at: [0.1, 0.62] }, { R: 5 }); if (i) { f.line(-3, 6, 2, 11, K); f.line(2, 11, -1, 15, K); } return f; };
/* A lump of ice for icicles to hang from, and the hump of snow over a tunnelling ermine. */
const overhang = () => { const f = new Frame(72, 22, 36, 0); f.hangs = true; const ice = { tones: [0x01, 0x11, 0x21], at: [-0.1, 0.6] }; f.part(S.SU(4, S.ell(-14, 0, 17, 9), S.ell(3, 0, 18, 15), S.ell(20, 0, 13, 8)), ice, { R: 10 }); for (const [x, h] of [[-23, 12], [-13, 16], [17, 14], [26, 10]]) f.part(S.poly([[x - 3, 2], [x + 3, 2], [x, h]]), { tones: [0x11, 0x31, W], at: [0, 0.6] }, { R: 3 }); return f; };
const drift = i => { const f = new Frame(40, 20, 20, 17); f.part(S.I(S.SU(4, S.ell(-3 + i * 2, 1, 14, 9 + i), S.ell(8 - i * 3, 1, 8, 6)), (x, y) => y - 0.5), { tones: [0x21, 0x31, W], at: [-0.1, 0.5] }, { R: 7 }); f.line(-6 + i * 3, -5, -3 + i * 3, -3, 0x11); f.line(3 - i * 2, -6, 5 - i * 2, -4, 0x11); return f; };
const net = i => { const f = new Frame(40, 40, 20, 20), R = i ? 17 : 9; for (let a = 0; a < 48; a++) { const q = a * PI / 24; f.put(round(cos(q) * R), round(sin(q) * R), W); f.put(round(cos(q) * (R - 1)), round(sin(q) * (R - 1)), 0x10); } for (let k = -2; k <= 2; k++) { const e = R * cos(k / 2.6 * 1.1); f.line(round(k * R / 2.7), round(-e), round(k * R / 2.7), round(e), 0x10); f.line(round(-e), round(k * R / 2.7), round(e), round(k * R / 2.7), 0x10); } return f; };
const missile = up => { const rows = ['.......###...', '##.####aaa##.', '#r#aaaaaaawr#', '#rraaaaaaarr#', '#r#kkkkkkkrd#', '##.####kkk##.', '.......###...']; if (!up) return small(rows); const t = []; for (let x = rows[0].length - 1; x >= 0; x--) t.push(rows.map(r => r[x]).join('')); return small(t); };

const FX = {
  spark: [0, 1, 2].map(spark), dust: [0, 1, 2].map(dust), splash: [0, 1, 2].map(splash),
  boom: [0, 1, 2, 3, 4].map(i => boom(32, i)), bigboom: [0, 1, 2, 3, 4].map(i => boom(64, i)),
  flame: [0, 1, 2, 3, 4].map(flame), roar: [0, 1, 2].map(roar), wave: [0, 1, 2].map(wave),
  shell: [ball(3.4, [0x00, 0x10, W])], cannon: [ball(6.4, [K, 0x00, 0x10])], bullet: [ball(2.6, [0x27, 0x38, W])],
  mud: [0, 1].map(i => blob(7, [K, 0x08, 0x18], i)), ink: [0, 1].map(i => blob(5.5, [K, 0x03, 0x14], i)), snow: [0, 1].map(i => blob(6.5, [0x21, 0x31, W], i)), rock: [0, 1].map(i => { const f = new Frame(24, 24, 12, 12); f.part(S.poly(i ? [[-8, -4], [-2, -8], [6, -7], [9, 1], [4, 8], [-6, 7]] : [[-7, -7], [2, -9], [8, -3], [7, 5], [-1, 8], [-9, 3]]), { tones: [0x07, 0x17, 0x37], at: [0.05, 0.75] }, { R: 6 }); f.line(-3, -2, 1, 2, K); return f; }),
  bomb: [small(['..##.##..', '.#rr#rr#.', '..#rrr#..', '..#aaa#..', '.#akkaa#.', '.#akkak#.', '.#akkak#.', '.#akkak#.', '..#kkk#..', '...###...'])],
  missile: [missile(false)], missileup: [missile(true)],
  feather: [small(['.......##', '.....##m#', '...##mm#.', '.##mpm##.', '#mpmm#...', '#pm##....', '#w#......', '##.......'], { ...M, m: 0x13, p: 0x23 }), small(['..###....', '.#mpm##..', '#mpmpmm#.', '#wmmmpmm#', '.##m##mm#', '...##..##'], { ...M, m: 0x13, p: 0x23 })],
  icicle: [0, 1].map(icicle), overhang: [overhang()], drift: [0, 1].map(drift), net: [0, 1].map(net),
  bubble: [small(['.sss.', 's.w.s', 's...s', 's...s', '.sss.']), small(['..sss..', '.s...s.', 's.w...s', 's.....s', 's.....s', '.s...s.', '..sss..'])],
  spit: [small(['.####.', '#llgg#', '#lwlg#', '#gllg#', '.####.']), small(['.#####.', '#glwlg#', '#gglgg#', '.#####.'])],
  gust: [0, 1].map(i => { const f = new Frame(48, 32, 24, 16); for (const [y, x0, l] of [[-10, -14, 26], [-3, -22, 34], [4, -10, 28], [11, -18, 24]]) { const o = i * 6; f.line(x0 + o, y, min(23, x0 + l + o), y, W); f.line(x0 + o + 3, y + 1, min(23, x0 + l + o - 5), y + 1, 0x31); f.stamp(['.w', 'ww'], min(22, x0 + l + o - 1), y - 2, M); } return f; }),
};
/* What a character is feeling, shown over its head. */
const MOOD = {
  alert: [small(['.###.', '#rrr#', '#rrr#', '#rrr#', '#rrr#', '.#r#.', '.###.', '#rrr#', '.###.'])],
  what: [small(['.#####.', '#yyyyy#', '#y###y#', '.#.#yy#', '..#yy#.', '..#y#..', '..###..', '..#y#..', '..###..'])],
  mad: [small(['.##..##.', '#rr##rr#', '#r#..#r#', '.#....#.', '.#....#.', '#r#..#r#', '#rr##rr#', '.##..##.'])],
  sweat: [small(['...#....', '..#s#...', '..#s#.#.', '.#sws###', '.#swi#s#', '.#sii#s#', '..###.##'])],
  note: [small(['...#####.', '...#yyyy#', '...#y##y#', '...#y#.#y', '.###y###y', '#yyy#yyy#', '#yyy#yyy#', '.###.###.'])],
  heart: [small(['.##..##.', '#rr##rr#', '#rwrrrr#', '#rrrrrr#', '.#rrrr#.', '..#rr#..', '...##...'])],
  zzz: [small(['.......####', '.......##w#', '...####.#w#', '...#ww##w#.', '####w#.#w##', '#ww#ww#####', '##w####....', '#ww#.......', '####.......'].map(r => r.replace(/y/g, 'w'))), small(['....#####', '....#www#', '....##w#.', '....#w##.', '###.#www#', '#w#.#####', '###......'])],
  skull: [small(['.#####.', '#wwwww#', '#w#w#w#', '#wwwww#', '.#w#w#.', '.#####.'])],
};
/* Pickups */
const jar = (glow, i) => { const f = new Frame(24, 24, 12, 20); f.part(S.SU(3, S.ell(0, -8, 7.5, 7.5), S.cap(0, -14, 4, 0, -16, 4)), { tones: [0x11, 0x21, W], at: [0, 0.74] }, { R: 6 }); puffs(f, [[-1, -7 - i, 4.4], [2, -9, 2.6]], glow); f.part(S.box(-4, -20, 4, -17), { tones: [0x07, 0x17, 0x27], at: [0, 0.8] }, { R: 2 }); return f; };
const ITEM = {
  heart: [0, 1].map(i => { const f = new Frame(24, 24, 12, 20); f.part(S.SU(2, S.circle(-3.6, -12 - i, 4.6), S.circle(3.6, -12 - i, 4.6), S.poly([[-7.6, -10 - i], [7.6, -10 - i], [0, -2 - i]])), { tones: [0x06, 0x16, 0x26], at: [0, 0.7] }, { R: 5 }); f.stamp(['ww', 'w'], -5, -15 - i, M); return f; }),
  ember: [0, 1].map(i => jar([[0x16, 1], [0x27, 0.7], [0x38, 0.4]], i)),
};
/* Debris by material */
const bits = (a, b, c) => [['##..', '#wa#', '#aa#', '.##.'], ['.###', '#wa#', '##a#', '..##'], ['.##.', '#wa#', '.##.']].map(r => small(r, { '#': K, w: c, a: b }));
const BIT = { rock: bits(0x07, 0x17, 0x37), wood: bits(0x07, 0x17, 0x27), metal: bits(0x00, 0x10, W), ice: bits(0x11, 0x21, W), glass: bits(0x02, 0x12, 0x28), mudd: bits(0x08, 0x08, 0x18), fuzz: bits(0x04, 0x14, 0x25) };
BIT.collar = [small(['.####.', '#wwaa#', '#a##a#', '#a#.##', '.##...']), small(['.####.', '#srrs#', '#srrs#', '.####.'].map(r => r.replace(/s/g, 'k'))), small(['..###', '##aw#', '#aa#.', '.##..'])];

/* HUD icons */
const ICON = {
  dragon: [small(['##.......##', '#y#.....#y#', '#yy#####yy#', '.#y#rrr#y#.', '.##rrrrr##.', '.#rw#r#wr#.', '.#rrrrrrr#.', '..#r#r#r#..', '..#rrrrr#..', '...#####...'])],
  bear: [small(['.##....##..', '#tt####tt#.', '#tttttttt#.', '#tw#ttw#t#.', '#ttt##ttt#.', '.#tuuuut#..', '..#u##u#...', '...####....'])],
  boss: [small(['#.......#', '##.###.##', '#rrrrrrr#', '#r##r##r#', '#rrrrrrr#', '.#rw#wr#.', '..#####..'])],
};
module.exports = { FX, MOOD, ITEM, BIT, ICON, puffs, rng, M, small };
if (require.main === module) {
  const { writePNG } = require('./forge');
  const rows = Object.entries(module.exports).filter(([k]) => ['FX', 'MOOD', 'ITEM', 'BIT', 'ICON'].includes(k)).flatMap(([k, v]) => Object.entries(v)), w = 640, h = 470, px = new Int16Array(w * h).fill(0x0C);
  let X = 2, Y = 2, rowH = 0;
  for (const [n, fr] of rows) for (const f of fr) { if (X + f.w > w) { X = 2; Y += rowH + 2; rowH = 0; } for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const c = f.px[y * f.w + x]; if (c >= 0 && Y + y < h) px[(Y + y) * w + X + x] = c; } if (f.clipped) console.log('clipped', n); X += f.w + 2; rowH = max(rowH, f.h); }
  writePNG(process.argv[2], w, h, px, 3); console.log('used height', Y + rowH);
}
