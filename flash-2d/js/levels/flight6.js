// The flight of level 6, street by street. Distances are metres along the way (see js/sim/route.js).
import { BRIDGES } from '../sim/flight.js';
import { BLOCK, Route } from '../sim/route.js';

const LEGS = [['ahead', 15], ['right', 2], ['left', 21], ['left', 3], ['right', 21], ['right', 2], ['left', 19]];
const probe = new Route({ from: { col: -1, row: 0 }, legs: LEGS }), at = i => probe.nodes[i].s;      // where each leg's straight begins
export const LEG = LEGS.map((_, i) => at(i));
/** How far the whole way lies above the street. Lowest he flies is 2.4 m above the way, so 8 m above the road: from there the cars look small enough.
 *  Bridges, drones and the ceiling all rise with it, which leaves exactly the same room to move. */
const LIFT = 5.6;
const RIVER = 62;      // the river takes the place of this row of blocks and the next

// The quarters: how the houses look on both sides of the street
const LIGHT = ['#f1e6e4', '#dfe3f3', '#e7d3c8', '#cfd9ee', '#f3ead9'], BLUE = ['#7f9fe0', '#9db4ea', '#6f8fd8', '#b9c6ec', '#a8a2dc'], TEAL = ['#6fc0b8', '#8fd0c8', '#5aa8ac', '#a6d6d0'], PLUM = ['#a585c8', '#c0a0d4', '#8d74b8', '#d0b4d6'], ROSE = ['#e0b0a4', '#d99f9c', '#e8c8b0', '#cc9a94', '#f0d6c0'];
export const DISTRICTS = [
  { s: -1e9, name: 'gardens', skins: ['pods', 'balcony', 'ribbon', 'curtain', 'grid'], tints: [...LIGHT, ...LIGHT, ...BLUE, ...TEAL], caps: ['#8fd8e8', '#ffd9a0', '#a8c4ff'], trim: '#fff6ee', left: [84, 190], right: [60, 120], back: [50, 170], green: true, signs: 0.12, lit: 0.16 },
  { s: LEG[2] - 60, name: 'old town', skins: ['brick', 'stone', 'brick', 'stone', 'fins'], tints: [...ROSE, ...ROSE, ...LIGHT, '#b89ac0'], caps: ['#d08a78', '#7fb0a8', '#e8b080'], trim: '#fbeee0', left: [62, 130], right: [58, 96], back: [40, 120], green: true, signs: 0.3, lit: 0.24, shops: '#e0c8c0' },
  { s: LEG[2] + 1330, name: 'glass', skins: ['curtain', 'curtain', 'brace', 'fins', 'ribbon'], tints: [...BLUE, ...TEAL, ...BLUE, '#e4ecff'], caps: ['#8fe0f0', '#b8c8ff', '#ffe0a8'], trim: '#e6eeff', left: [120, 260], right: [80, 170], back: [80, 240], signs: 0.16, lit: 0.18 },
  { s: LEG[4] - 60, name: 'skyways', skins: ['fins', 'curtain', 'grid', 'brace', 'panel'], tints: [...PLUM, ...BLUE, ...PLUM, ...ROSE], caps: ['#ff9ad0', '#9ad8ff', '#ffd080'], trim: '#f0e0f6', left: [100, 230], right: [90, 180], back: [80, 220], signs: 0.75, lit: 0.34 },
  { s: LEG[4] + 1430, name: 'narrows', skins: ['panel', 'grid', 'brick', 'fins'], tints: ['#8f84b0', '#a894b8', '#7a7ea8', '#b8a0a8'], caps: ['#ff8ab8', '#8ad0ff'], trim: '#c8bcd4', left: [110, 210], right: [110, 210], back: [80, 200], signs: 0.95, lit: 0.42, trees: 0, lamp: '#ff9ad8' },
  { s: LEG[6] - 60, name: 'tower', skins: ['stone', 'fins', 'curtain', 'stone', 'ribbon'], tints: [...LIGHT, '#f6dcae', '#efcf9c', ...BLUE], caps: ['#ffd070', '#8fb4ff', '#ffe6b0'], trim: '#fff0d4', left: [90, 170], right: [70, 130], back: [60, 160], green: true, signs: 0.08, lit: 0.24 },
];

// Crossing k, and the middle of the block behind it, on each of the four avenues
const A1 = k => 130 * k, A2 = k => 2280 + 130 * k, A3 = k => 5340 + 130 * k, A4 = k => 8270 + 130 * k, mid = 65;
const obstacles = [], items = [], waves = [], checkpoints = [], end = probe.len, narrow = LEG[4] + 1430;
const put = (kind, s, o = {}) => obstacles.push({ kind, s, ...o }), wave = (at, type, o = {}) => waves.push({ at, type, ...o }), bolt = (s, u, y) => items.push({ kind: 'bolt', s, u, y }), rings = (...l) => l.forEach(([s, u, y]) => items.push({ kind: 'ring', s, u, y }));
/** A bridge from house to house in the middle of a block. y: its underside. From 12 up there is room for him below; nothing ever stands on the road. */
const bridge = (s, style, y) => put('bridge', s, { style, y, ...BRIDGES[style] });
const row = (gap, y = 0) => (i, n) => (i - (n - 1) / 2) * gap, vee = (y, k = 2) => (i, n) => y - Math.abs(i - (n - 1) / 2) * k, alt = (a, b) => i => i % 2 ? b : a;

// ---- 1. the gardens: learn to fly. The first bridges are high; nobody shoots until the very end
rings([480, 0, 13], [550, 5, 13], [620, 10, 11]); wave(470, 'scout', { path: 'hang', n: 3, s: 760, u: row(7), y: 12 }); bridge(A1(6) + mid, 'arch', 29);
rings([830, 2, 13], [900, -5, 15], [970, -10, 19]); wave(760, 'scout', { path: 'hang', n: 5, s: 1040, u: row(6), y: vee(20) });
wave(1000, 'scout', { path: 'swoop', n: 4, side: -1, u: row(8), y: 15, stay: 330 }); bolt(1170, 8, 12); bridge(A1(9) + mid, 'cable', 24);
wave(1200, 'scout', { path: 'snake', n: 6, y: 14 }); bridge(A1(11) + mid, 'road', 14); rings([A1(11) + mid, 0, 7]); wave(1500, 'gunner', { n: 1, y: 14, fire: 104, stay: 400 });
rings([1580, 0, 13], [1650, 4, 18], [1720, 0, 16], [1790, -4, 12]); wave(1700, 'scout', { path: 'hang', n: 4, s: 1890, ds: 34, u: alt(-6, 6), y: 11 }); bolt(2050, 0, 12);

// ---- 2. the old town: bridges of stone and iron, now low, now high
checkpoints.push({ id: 'g1', s: LEG[2] - 60, y: 12, name: 'Old Town' });
bridge(A2(1) + mid, 'stone', 22); wave(2330, 'scout', { path: 'hang', n: 3, s: A2(2) + 92, u: row(8), y: 14 }); rings([A2(2) + 30, 0, 14]); bridge(A2(3) + mid, 'stone', 13); rings([A2(3) + mid, 0, 22]);
wave(2580, 'gunner', { n: 2, u: alt(-10, 10), y: 17, fire: 112, stay: 420, hp: 4 }); bridge(A2(5) + mid, 'truss', 24); bolt(A2(5) + mid + 40, 0, 12); bridge(A2(6) + mid, 'stone', 12); wave(2960, 'turret', { n: 2, s: A2(6) + mid - 1, u: alt(-11, 11), y: 17.3, most: 2 });
wave(3020, 'dart', { n: 2, u: alt(-12, 12), y: 18 }); bridge(A2(8) + mid, 'truss', 15); rings([A2(8) + mid, 0, 8]); wave(3190, 'scout', { path: 'swoop', n: 5, side: 1, u: row(7), y: vee(20), fire: 230, stay: 400 }); wave(3260, 'mine', { n: 3, s: A2(9) + 20, u: row(14), y: 16 });
bridge(A2(9) + mid, 'stone', 12); bridge(A2(9) + mid, 'truss', 30); wave(3410, 'dart', { n: 3, u: i => [-12, 12, 0][i], y: 21 }); rings([A2(9) + mid, 0, 23]);

// ---- 3. the glass quarter: light and tall. A train crosses on its own bridge, and beams sweep the street
checkpoints.push({ id: 'g2', s: LEG[2] + 1310, y: 14, name: 'Glass Quarter' });
bridge(A2(10) + mid, 'rail', 23); rings([3700, 10, 13]); wave(3700, 'scout', { path: 'hang', n: 4, s: A2(12) + 40, ds: 8, u: row(9), y: 15 }); bridge(A2(11) + mid, 'road', 14); put('beam', A2(12) + 90, { up: true, u: 0, sway: 11, pace: 0.022, d: 1 });
wave(3880, 'gunner', { n: 2, u: alt(-9, 9), y: 15, fire: 96, stay: 420, hp: 5 }); bridge(A2(13) + mid, 'cable', 27); bolt(A2(14) + 10, 0, 13); bridge(A2(14) + mid, 'road', 20); wave(4090, 'gunner', { n: 1, u: 12, y: 13, behind: true, fire: 92, stay: 460 });
bridge(A2(15) + mid, 'road', 12); bridge(A2(15) + mid, 'rail', 30); rings([A2(15) + mid, 0, 22]); wave(4210, 'scout', { path: 'snake', n: 7, y: 15, to: 52, fire: 260 }); put('beam', A2(16) + 60, { up: true, u: 0, sway: 13, pace: 0.024, d: 1 });
wave(4300, 'gunner', { n: 2, u: alt(-12, 12), y: 18, fire: 88, stay: 380, hp: 5 }); bridge(A2(17) + 10, 'arch', 22); wave(4440, 'dart', { n: 3, u: i => [0, -13, 13][i], y: 15 }); bridge(A2(17) + mid + 35, 'rail', 13); wave(4500, 'turret', { n: 2, s: A2(18) + 45, u: alt(-20, 20), y: 16 }); bridge(A2(18) + mid + 10, 'road', 26); bolt(4800, 0, 12);
wave(4800, 'scout', { path: 'hang', n: 6, s: 4960, ds: 26, u: alt(-7, 7), y: alt(10, 15) }); rings([5040, 0, 12], [5100, 0, 14]);

// ---- 4. the skyways: bridge upon bridge, and flying traffic between them
checkpoints.push({ id: 'g3', s: LEG[4] - 60, y: 12, name: 'Skyways' });
bridge(A3(0) + mid, 'road', 21); put('traffic', A3(1) + 10, { y: 24, v: 0.42, gap: 21, d: 4 }); bridge(A3(1) + mid, 'road', 12); bridge(A3(1) + mid, 'road', 29); rings([A3(1) + mid, 0, 22]); wave(5400, 'turret', { n: 2, s: A3(1) + mid - 1, u: alt(-10, 10), y: 16.9, most: 2 });
bridge(A3(2) + mid, 'truss', 17); wave(5560, 'gunner', { n: 2, u: alt(-11, 11), y: 17, fire: 78, stay: 460, hp: 7 }); put('traffic', A3(4) - 6, { y: 10, v: 0.45, gap: 22, d: 4 }); put('traffic', A3(4) + 6, { y: 25, v: -0.45, gap: 22, d: 4 });
bridge(A3(4) + mid, 'cable', 25); bolt(A3(5) + 10, 0, 15); wave(5940, 'gunner', { n: 1, u: -13, y: 20, behind: true, fire: 74, lead: 0.2, stay: 380, hp: 6 }); wave(5970, 'dart', { n: 3, u: i => [-13, 0, 13][i], y: 17 }); bridge(A3(5) + mid, 'rail', 13); bridge(A3(5) + mid, 'road', 31); rings([A3(5) + mid, 6, 25]);
wave(6060, 'scout', { path: 'snake', n: 6, y: 17, wide: 15, to: 46, fire: 190 }); bridge(A3(6) + mid, 'road', 20); wave(6180, 'scout', { path: 'swoop', n: 5, side: -1, u: row(8), y: vee(20), fire: 150, stay: 260 }); put('traffic', A3(7), { y: 16, v: 0.5, gap: 20, d: 4 }); bridge(A3(7) + mid, 'arch', 26);
bolt(6330, -8, 14); wave(6350, 'hauler', { y: 21, stay: 760 }); bridge(A3(9) + mid, 'road', 13); rings([A3(9) + mid, 0, 7]); bridge(A3(10) + 45, 'truss', 28);

// ---- 5. the narrows: half as wide. Beams, bridges close overhead, locks to shoot
checkpoints.push({ id: 'g4', s: narrow + 40, y: 13, name: 'The Narrows' });
put('beam', 6900, { y: 14, sway: 8, pace: 0.030, d: 1 }); put('beam', 6985, { up: true, u: 0, sway: 8, pace: 0.028, d: 1 }); rings([6942, 0, 14]); bridge(A3(13) + 10, 'road', 13); rings([A3(13) + 10, 0, 20]); put('beam', 7110, { up: true, u: -5, sway: 5, pace: 0.03, d: 1 }); put('beam', 7175, { up: true, u: 5, sway: 5, pace: 0.03, phase: 2, d: 1 }); rings([7110, 7, 14], [7175, -7, 14]);
wave(7030, 'turret', { n: 2, s: 7215, ds: 26, u: alt(-11.5, 11.5), y: 15, fire: 60 }); put('fence', 7300, { id: 'f1', y1: 70, d: 1 }); wave(7090, 'lock', { n: 1, s: 7297, u: 0, y: 13, opens: 'f1' }); bridge(A3(15) + 40, 'truss', 22); wave(7290, 'dart', { n: 4, u: i => [-8, 8, 0, 4][i], y: i => [15, 15, 18, 10][i] }); bolt(7400, 0, 14);
put('beam', 7450, { y: 9, sway: 6, pace: 0.034, d: 1 }); put('beam', 7450, { y: 25, sway: 6, pace: 0.034, phase: Math.PI, d: 1 }); bridge(A3(16) + mid + 25, 'road', 21); put('beam', 7575, { up: true, u: 0, sway: 9, pace: 0.034, d: 1 }); bridge(A3(17) + mid + 10, 'rail', 12); wave(7510, 'turret', { n: 2, s: 7655, ds: 14, u: alt(11.5, -11.5), y: 22, fire: 60, most: 2 }); put('fence', 7700, { id: 'f2', y1: 70, d: 1 }); wave(7490, 'lock', { n: 2, s: 7697, u: alt(-6, 6), y: 14, opens: 'f2' });
rings([7760, 0, 14], [7810, 0, 13]); bolt(8040, 0, 12); wave(7760, 'scout', { path: 'hang', n: 6, s: 7900, ds: 30, u: alt(-7, 7), y: 12 });

// ---- 6. over the river, and 7. the Tower's own avenue
checkpoints.push({ id: 'g5', s: LEG[6] - 40, y: 12, name: 'Tower Avenue' });
wave(8290, 'gunner', { n: 3, u: i => [-14, 0, 14][i], y: i => [15, 21, 15][i], fire: 70, lead: 0.25, stay: 460, hp: 8 }); bridge(A4(1) + mid, 'stone', 13); wave(8330, 'turret', { n: 2, s: A4(1) + mid - 1, u: alt(-12, 12), y: 18.3, fire: 66 }); bridge(A4(2) + mid, 'cable', 25); bolt(8640, 0, 15);
wave(8470, 'scout', { path: 'swoop', n: 6, side: -1, u: row(7), y: vee(21), fire: 130, stay: 300 }); wave(8570, 'dart', { n: 3, u: i => [12, -12, 0][i], y: 20 }); wave(8650, 'hauler', { y: 23, stay: 720, hp: 48 }); wave(8700, 'mine', { n: 6, s: 8850, ds: 34, u: i => [-16, 10, -4, 18, -12, 4][i], y: i => [12, 20, 9, 14, 22, 15][i] }); rings([8800, 0, 14], [8880, 6, 16], [8960, 12, 14], [9040, 4, 12]);
checkpoints.push({ id: 'g6', s: 9230, y: 14, name: 'The last mile' }); bolt(9290, 0, 13);
bridge(A4(8) + mid, 'stone', 12); bridge(A4(8) + mid, 'arch', 31); wave(9260, 'gunner', { n: 1, u: -16, y: 20, behind: true, fire: 84, lead: 0.3, stay: 430 }); wave(9300, 'gunner', { n: 1, u: 16, y: 23, behind: true, fire: 84, lead: 0.3, stay: 430 }); bridge(A4(9) + mid, 'rail', 20);
wave(9480, 'dart', { n: 4, u: i => [-16, 16, -6, 6][i], y: i => [12, 12, 20, 20][i] }); put('beam', A4(10) + 25, { up: true, u: 0, sway: 16, pace: 0.026, d: 1 }); bridge(A4(10) + mid + 20, 'road', 13); put('beam', A4(11) + 55, { y: 15, sway: 10, pace: 0.034, d: 1 }); rings([A4(10) + mid + 20, 0, 21], [A4(11) + 35, 8, 15]); bolt(A4(11) + 90, 0, 14);
wave(9700, 'scout', { path: 'snake', n: 9, y: 16, wide: 18, to: 50, fire: 210 }); bridge(A4(12) + mid, 'road', 12); bridge(A4(12) + mid, 'truss', 28); wave(9740, 'turret', { n: 3, s: A4(12) + mid - 1, u: row(15), y: 16.9, fire: 80, most: 2 }); bridge(A4(13) + mid + 10, 'cable', 23);
wave(9850, 'gunner', { n: 2, u: alt(-16, 16), y: 17, fire: 72, lead: 0.3, stay: 330, hp: 7 }); wave(9950, 'dart', { n: 3, u: i => [-14, 14, 0][i], y: 18 }); put('fence', 10225, { id: 'f3', y1: 90, d: 1 }); wave(9990, 'lock', { n: 3, s: 10222, u: row(11), y: vee(19, 5), opens: 'f3', hp: 2 }); rings([10270, 0, 14], [10330, 0, 12]);

export const FLIGHT = {
  route: {
    from: { col: -1, row: 0 }, legs: LEGS,
    width: [[-1e9, 23], [narrow - 60, 23], [narrow + 70, 15], [LEG[5] - 220, 15], [LEG[5] - 180, 23], [LEG[6] + 60, 23], [LEG[6] + 480, 30], [1e9, 30]],
    // he drops in from a roof high over the city; at the corners the way rises over the low roofs it cuts across, and once more over the river
    height: [[-1e9, 168], [40, 168], [430, 0], ...[[1760, 2330], [4690, 5390], [7750, 8320]].flatMap(([a, b]) => [[a, 0], [a + 125, 16], [b - 125, 16], [b, 0]]), [LEG[6] + 250, 0], [LEG[6] + 470, 16], [LEG[6] + 830, 16], [LEG[6] + 1050, 0]].map(([s, y]) => [s, y + LIFT]).concat([[end - 330, LIFT], [end - 130, 0], [1e9, 0]]),
    speed: [[-1e9, 58], [420, 58], [LEG[2], 61], [LEG[4], 66], [narrow, 64], [LEG[6], 67], [LEG[6] + 900, 72], [1e9, 72]],
  },
  tower: { x: 0, z: probe.end.z + 2500 * 0.2 + 74, size: 2500 }, river: { z: (RIVER + 1) * BLOCK, half: BLOCK - 23 }, districts: DISTRICTS,
  ceiling: [[1700, 45], [1860, 32], [2230, 32], [2390, 45], [4630, 45], [4790, 32], [5290, 32], [5450, 45], [7690, 45], [7850, 32], [8220, 32], [8380, 45]],
  obstacles, items, waves, checkpoints, arrive: end - 330, stop: end - 110, land: { y: 9 },
};
