/* KODIAK - the hero. A bear the size of a mountain: brown fur, a snowfield
   on his back, and three pines that grew there while he slept. */
'use strict';
const { S, TEX, Frame, BLACK, sheet, tile, rotateRows, mix } = require('./forge');
const { cos, sin, round, hypot, abs, atan2, acos, min, PI, floor } = Math;

const K = BLACK, B = 0x17, T = 0x27;            // fur: black, brown, tan
const G = 0x1A, I = 0x21, W = 0x30;             // snow and pines: green, ice blue, white
const MAP = { '#': K, b: B, t: T, g: G, i: I, w: W };

const hatch = tile(['+-..', '..+-', '-+..', '..-+'], 0.16);
const fur = (x, y) => TEX.fur(x, y) + hatch(x, y);
const FUR  = { tones: [K, B, T], at: [-0.22, 0.80], tex: fur };
const DARK = { tones: [K, B, B], at: [0.06, 0.95], tex: fur };

/* ---------- heads, drawn by hand (18 wide) ---------- */
const HEAD = {
  shut: [
    '...##..##.........',
    '..#bt##bt#........',
    '.#btb#btb###......',
    '.#bbbbbbbbbb##....',
    '#bbbbttbb#bbbb#...',
    '#bbbttttbb##bbb##.',
    '#bbttttbb#w#bttb##',
    '#bbtttbbb##bttt###',
    '#bbbttbbbbbttttt##',
    '#bbbbtbbbbtttttt#.',
    '.#bbbbbb########..',
    '.#bbbbbbw#tttt#...',
    '..#bbbbbbbttt#....',
    '...##bbbbb###.....',
    '.....#####........',
  ],
  open: [
    '...##..##.........',
    '..#bt##bt#........',
    '.#btb#btb####.....',
    '.#bbbbbbbbbbb##...',
    '#bbbbttbb#bbbbb##.',
    '#bbbttttb#w#bttb##',
    '#bbttttbbb##bttt##',
    '#bbtttbbbbbttttt##',
    '#bbbttbbbbttttt##.',
    '#bbbbtbbbw##w##...',
    '.#bbbbbb######....',
    '.#bbbbbb#ttt#.....',
    '.#bbbbbbw##w#.....',
    '..#bbbbbbbtttt#...',
    '...##bbbbbttt#....',
    '.....##bbbb##.....',
    '.......####.......',
  ],
  wide: [
    '...##..##.........',
    '..#bt##bt#..###...',
    '.#btb#btb###bbb##.',
    '.#bbbbbbbb#bbttb##',
    '#bbbbttbb#w#bttt##',
    '#bbbttttbb##ttttt#',
    '#bbttttbbbbttttt#.',
    '#bbtttbbbbtw#w##..',
    '#bbbttbbbb####....',
    '#bbbbtbb####......',
    '.#bbbbbb##t#......',
    '.#bbbbbb#ttt#.....',
    '.#bbbbbbw#tt#w#...',
    '..#bbbbbbw##wt#...',
    '...#bbbbbbtttt#...',
    '....##bbbbttt#....',
    '......##bbb##.....',
    '........###.......',
  ],
  hurt: [
    '...##..##.........',
    '..#bt##bt#........',
    '.#btb#btb###......',
    '.#bbbbbbbbbb##....',
    '#bbbbttb#bb#bb#...',
    '#bbbttttb##bbbb##.',
    '#bbttttb#bb#bttb##',
    '#bbtttbbbbbbttt###',
    '#bbbttbbbbbttttt##',
    '#bbbbtbbbbtw#w##..',
    '.#bbbbbbb#####....',
    '.#bbbbbbbw#w#.....',
    '..#bbbbbbbttt#....',
    '...##bbbbb###.....',
    '.....#####........',
  ],
  sleep: [
    '...##..##.........',
    '..#bt##bt#........',
    '.#btb#btb###......',
    '.#bbbbbbbbbb##....',
    '#bbbbttbbbbbbb#...',
    '#bbbttttbbbbbbb##.',
    '#bbttttb#bb#bttb##',
    '#bbtttbbb##bttt###',
    '#bbbttbbbbbttttt##',
    '#bbbbtbbbbtttttt#.',
    '.#bbbbbb########..',
    '.#bbbbbbbbtttt#...',
    '..#bbbbbbbttt#....',
    '...##bbbbb###.....',
    '.....#####........',
  ],
};
const PINE = {
  big:   ['...#...', '..#w#..', '..#g#..', '.#wgg#.', '..#g#..', '.#ggg#.', '#wgggg#', '.##g##.', '..#g#..'],
  mid:   ['..#..', '.#w#.', '.#g#.', '#wgg#', '.#g#.', '#ggg#', '.#g#.'],
  small: ['..#..', '.#w#.', '#wgg#', '.#g#.', '#ggg#', '.###.'],
};
const headCache = {};
function headRows(kind, deg) {
  const key = kind + deg;
  return headCache[key] || (headCache[key] = deg ? rotateRows(HEAD[kind], deg) : HEAD[kind]);
}

/* Two-bone joint: where the knee or elbow goes for a given foot or hand. */
function joint(ax, ay, bx, by, l1, l2, bend) {
  const dx = bx - ax, dy = by - ay, d = min(hypot(dx, dy), l1 + l2 - 0.05);
  const a = atan2(dy, dx) + bend * acos(min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  return [ax + cos(a) * l1, ay + sin(a) * l1];
}

/* ---------- the rig ----------
   Body points are given standing up, then leaned as one piece around the hips. */
const BODY = {
  hip: [-3, -16, 10], belly: [0, -22, 11.5], chest: [1, -31, 11], hump: [-5, -35, 9.5], neck: [9, -37, 7],
  head: [17, -41], shF: [2, -31], shB: [8, -30], lF: [0, -15], lB: [-7, -15],
  pines: [['mid', -13, -39], ['big', -7, -42.5], ['small', 0, -42]],
};
const RAG = [5, 6, 4, 4, 6, 7, 5, 3, 4, 6, 5, 4, 7, 6, 3, 5];   // ragged lower edge of the snow
const CELL = { w: 88, h: 72, ax: 38, ay: 70 };

function bear(p) {
  const f = new Frame(CELL.w, CELL.h, CELL.ax, CELL.ay);
  const [rx, ry] = p.root || [0, 0], lean = (p.lean || 0) * PI / 180, c0 = cos(lean), s0 = sin(lean);
  const src = { ...BODY, ...p.body }, [px, py] = src.hip;
  const at = q => { const dx = q[0] - px, dy = q[1] - py; return [px + dx * c0 - dy * s0 + rx, py + dx * s0 + dy * c0 + ry, ...q.slice(2)]; };
  const hip = at(src.hip), belly = at(src.belly), chest = at(src.chest), hump = at(src.hump), neck = at(src.neck);
  const torso = S.SU(5, S.circle(...hip), S.circle(...belly), S.circle(...chest), S.circle(...hump),
    S.cap(chest[0], chest[1], 8, neck[0], neck[1], neck[2]));
  const floorCut = sdf => S.I(sdf, (x, y) => y + 1);

  const arm = (hand, sh, mat, id) => {
    if (!hand) return;
    const s = at(sh), h = [hand[0], hand[1]], ang = (hand[2] || 0) * PI / 180;
    const e = joint(s[0], s[1], h[0], h[1], 10, 10, hand[3] || 1);
    f.part(floorCut(S.SU(3, S.cap(s[0], s[1], 6.4, e[0], e[1], 4.6), S.cap(e[0], e[1], 4.7, h[0], h[1], 3.5), S.circle(h[0], h[1], 4.4))), mat, { id, R: 5 });
    const c = cos(ang), s1 = sin(ang), len = p.claw || 4;
    for (let k = -1; k <= 1; k++) {
      const r = 4.2 - abs(k) * 0.7, bx = h[0] + c * r - s1 * k * 2.3, by = h[1] + s1 * r + c * k * 2.3;
      f.line(floor(bx), min(-2, floor(by)), floor(bx + c * len), min(-2, floor(by + s1 * len)), W, 97);
    }
  };
  const leg = (foot, root, mat, id) => {
    if (!foot) return;
    const h = at(root), a = [foot[0], foot[1]], t = (foot[2] || 0) * PI / 180, c = cos(t), s = sin(t);
    const k = joint(h[0], h[1], a[0], a[1], 7, 7, foot[3] || -1);
    f.part(floorCut(S.SU(3, S.cap(h[0], h[1], 7.4, k[0], k[1], 5.8), S.cap(k[0], k[1], 5.6, a[0], a[1], 4.3),
      S.cap(a[0] - c, a[1] + 1.2 - s, 3, a[0] + c * 6, a[1] + 1.4 + s * 6, 2.8))), mat, { id, R: 5 });
    for (const [dx, dy] of [[8.6, 0], [7.8, 2.2]]) {
      const x = floor(a[0] + c * dx - s * dy), y = min(-2, floor(a[1] + s * dx + c * dy));
      f.put(x, y, W, 97); f.put(x + 1, y, W, 97);
    }
  };
  const [fF, fB] = p.feet, [hF, hB] = p.hands;

  arm(hB, src.shB, DARK, 2);
  leg(fB, src.lB, DARK, 3);
  f.part(torso, FUR, { id: 1, R: 11, bias: (x, y) => (x > belly[0] + 2 && y > chest[1] + 2 ? 0.16 : 0) });

  /* snowfield: the upward-facing part of the upper back, with a ragged lower edge */
  f.paint((x, y, c, id) => {
    if (id !== 1 || c < 0) return;
    const d = torso(x, y); if (d >= 0) return;
    const ux = x - rx - px, uy = y - ry - py, ly = py - ux * s0 + uy * c0;
    if (ly > src.hump[1] + (src.snow || 5)) return;
    const e = 0.7, gx = torso(x + e, y) - torso(x - e, y), gy = torso(x, y + e) - torso(x, y - e), g = hypot(gx, gy) || 1;
    const up = (-gy * 0.86 - gx * 0.5) / g;
    if (up < 0.42) return;
    const depth = RAG[((floor(x) % 16) + 16) % 16] + (up > 0.8 ? 1.5 : 0);
    if (-d > depth) return;
    return -d > depth - 1.6 || (up < 0.55 && (gx < 0 || (floor(x) + floor(y)) & 1)) ? I : W;
  });
  const sway = p.sway || 0;
  for (const [kind, x0, y0] of src.pines) {
    let [x, y] = at([x0, y0]);
    if (lean) { y -= 6; while (torso(round(x) + 0.5, y) > 0 && y < 0) y++; y += 1; }   // keep the roots in the snow at any angle
    const t = PINE[kind];
    t.forEach((row, j) => f.stamp([row], round(x) - (row.length >> 1) + (j < 3 ? sway : 0), round(y) - t.length + j, MAP, { id: 7 }));
  }

  leg(fF, src.lF, FUR, 4);
  const hd = at(src.head), rows = headRows(p.mouth || 'shut', p.nod || 0);
  f.stamp(rows, round(hd[0] - rows[0].length / 2 + (p.headX || 0)), round(hd[1] - rows.length / 2 + (p.headY || 0)), MAP, { id: 6 });
  arm(hF, src.shF, FUR, 5);
  return f;
}

/* ---------- poses ---------- */
const stand = [[2, -5], [-9, -5]], brace = [[7, -5], [-12, -5]];
/* four-legged bodies */
const LOW = { hip: [-8, -12, 9], belly: [-2, -14, 9.5], chest: [5, -17, 10], hump: [-1, -20, 9], neck: [12, -17, 6.5], head: [19, -17],
  shF: [6, -15], shB: [11, -15], lF: [-4, -11], lB: [-11, -11], snow: 9, pines: [['mid', -9, -24], ['big', -3, -27.5], ['small', 4, -27]] };
const LONG = { hip: [-14, -17, 9], belly: [-4, -18, 9], chest: [6, -20, 10], hump: [0, -24, 9], neck: [14, -21, 6.5], head: [22, -21],
  shF: [7, -18], shB: [12, -18], lF: [-12, -15], lB: [-17, -15], snow: 9, pines: [['mid', -11, -27], ['big', -4, -31.5], ['small', 4, -31]] };
const FLAT = { hip: [-13, -10, 9], belly: [-3, -10, 9], chest: [7, -12, 10], hump: [1, -15, 9], neck: [14, -13, 6.5], head: [22, -11],
  shF: [8, -10], shB: [13, -10], lF: [-12, -9], lB: [-17, -9], snow: 9, pines: [['mid', -10, -18], ['big', -3, -22.5], ['small', 5, -22]] };

const P = {};
P.idle = [
  bear({ feet: stand, hands: [[14, -19, 25], [21, -22, 15]] }),
  bear({ root: [0, 1], feet: stand, hands: [[14, -17, 25], [21, -20, 15]] }),
];
P.walk = [0, 1, 2, 3, 4, 5].map(i => {
  const step = ph => {                       // half the cycle planted, half swinging through
    ph = ((ph % 6) + 6) % 6;
    return ph < 3 ? [7 - ph * 16 / 3, -5, 0] : [-9 + (ph - 3) * 16 / 3, -5 - [2, 5, 3][ph - 3], [18, 0, -16][ph - 3]];
  };
  const a = step(i), b = step(i + 3), sw = [4, 2, -2, -4, -2, 2][i];
  return bear({ root: [0, [1, 0, -1, 1, 0, -1][i]], feet: [a, [b[0] - 5, b[1], b[2]]], hands: [[14 - sw, -19, 25], [21 + sw, -22, 15]], sway: [0, 0, 1, 0, 0, -1][i] });
});
P.jump = [
  bear({ root: [0, -2], lean: -4, feet: [[4, -8, -10], [-10, -4, 30]], hands: [[17, -28, -40], [25, -30, -35]], mouth: 'shut' }),
  bear({ root: [0, -3], lean: 5, feet: [[4, -9, 10], [-9, -9, 10]], hands: [[17, -24, 10], [25, -28, -10]], sway: -1 }),
];
P.crouch = [bear({ body: LOW, feet: [[-3, -5], [-14, -5]], hands: [[13, -5, 5], [21, -5, 5]] })];
P.claw1 = [
  bear({ root: [-2, 0], lean: -7, feet: stand, hands: [[-5, -25, 130, -1], [19, -27, -10]] }),
  bear({ root: [4, 0], lean: 10, feet: brace, hands: [[29, -29, 0], [13, -20, 60]], mouth: 'open', claw: 5 }),
  bear({ root: [4, 1], lean: 14, feet: brace, hands: [[24, -12, 55], [13, -19, 60]] }),
];
P.claw2 = [
  bear({ root: [3, 1], lean: 8, feet: brace, hands: [[8, -14, 80], [19, -15, 70]] }),
  bear({ root: [5, 0], lean: 4, feet: brace, hands: [[2, -18, 110], [35, -37, -30]], mouth: 'open', claw: 5 }),
  bear({ root: [4, -1], lean: -2, feet: brace, hands: [[4, -20, 90], [28, -46, -60]] }),
];
P.claw3 = [
  bear({ root: [-1, -1], lean: -9, feet: stand, hands: [[6, -50, -85, -1], [15, -52, -75, -1]], mouth: 'open' }),
  bear({ root: [5, 1], lean: 20, feet: brace, hands: [[27, -9, 45], [33, -11, 40]], mouth: 'open', claw: 5 }),
  bear({ root: [5, 1], lean: 22, feet: brace, hands: [[25, -6, 60], [31, -7, 55]] }),
];
P.low = [
  bear({ body: LOW, root: [-2, 0], feet: [[-3, -5], [-15, -5]], hands: [[3, -7, 90, -1], [20, -5, 5]] }),
  bear({ body: LOW, root: [4, 0], feet: [[-1, -5], [-15, -5]], hands: [[29, -8, 0], [20, -5, 5]], mouth: 'open', claw: 5 }),
];
P.air = [
  bear({ root: [0, -3], lean: -6, feet: [[4, -9, 10], [-9, -8, 20]], hands: [[3, -48, -95, -1], [22, -30, -20]] }),
  bear({ root: [1, -3], lean: 12, feet: [[4, -9, 10], [-10, -9, 20]], hands: [[29, -19, 35], [16, -20, 50]], mouth: 'open', claw: 5 }),
];
P.pound = [
  bear({ body: LONG, root: [0, -3], lean: -6, feet: [[-14, -8, 60], [-22, -9, 70]], hands: [[17, -13, 40], [24, -15, 30]], mouth: 'shut' }),
  bear({ body: LONG, root: [0, -3], lean: 6, feet: [[-22, -16, 120], [-27, -20, 140]], hands: [[23, -10, 10], [30, -13, 0]], mouth: 'open' }),
  bear({ body: FLAT, feet: [[-22, -5, 0], [-28, -5, 0]], hands: [[23, -5, 0], [31, -5, 0]], mouth: 'hurt' }),
];
P.rush = [
  bear({ body: LONG, root: [0, 1], lean: 4, feet: [[-6, -5, 0], [-11, -5, 0]], hands: [[9, -5, 20], [15, -5, 10]] }),
  bear({ body: LONG, root: [0, -1], lean: -5, feet: [[-14, -5, 0], [-20, -5, 10]], hands: [[20, -11, -10], [27, -13, -20]], sway: -1 }),
  bear({ body: LONG, root: [0, -3], lean: 0, feet: [[-25, -10, 70], [-29, -13, 80]], hands: [[25, -11, 0], [31, -13, -10]], sway: -1 }),
  bear({ body: LONG, root: [0, 0], lean: 6, feet: [[-14, -11, 40], [-20, -12, 50]], hands: [[19, -5, 10], [25, -5, 5]] }),
];
P.roar = [
  bear({ root: [-2, -1], lean: -12, feet: brace, hands: [[13, -23, 10], [19, -26, 0]], nod: -14 }),
  bear({ root: [3, 0], lean: 12, feet: brace, hands: [[-3, -17, 130, -1], [16, -16, 80]], mouth: 'wide' }),
  bear({ root: [2, 0], lean: 11, feet: brace, hands: [[-4, -18, 130, -1], [15, -17, 80]], mouth: 'wide', headY: 1, sway: -1 }),
];
P.hurt = [bear({ root: [-2, 0], lean: -14, feet: [[6, -7, -25], [-9, -5]], hands: [[17, -34, -50], [24, -35, -40]], mouth: 'hurt', sway: 1 })];
P.sleep = [
  bear({ body: FLAT, feet: [[-10, -5, 0], [-18, -5, 0]], hands: [[15, -5, 5], [24, -4, 5]], mouth: 'sleep', headY: 0 }),
  bear({ body: { ...FLAT, hump: [1, -16, 9], belly: [-3, -11, 9], pines: FLAT.pines.map(([k, x, y]) => [k, x, y - 1]) }, feet: [[-10, -5, 0], [-18, -5, 0]], hands: [[15, -5, 5], [24, -4, 5]], mouth: 'sleep', headY: 0 }),
];
P.win = [
  bear({ root: [0, -1], lean: -8, feet: [[5, -5], [-10, -5]], hands: [[3, -54, -100, -1], [21, -55, -75, -1]], mouth: 'wide', nod: -16 }),
  bear({ root: [0, 0], lean: -8, feet: [[5, -5], [-10, -5]], hands: [[4, -51, -90, -1], [23, -52, -65, -1]], mouth: 'wide', nod: -16, sway: 1 }),
];
module.exports = { bear, P, HEAD, PINE, MAP, CELL };

if (require.main === module) {
  const { writePNG } = require('./forge');
  const names = process.argv[4] ? process.argv[4].split(',') : Object.keys(P);
  const pick = Object.fromEntries(names.map(n => [n, P[n]]));
  const s = sheet(CELL.w, CELL.h, CELL.ax, CELL.ay, 4, pick);
  writePNG(process.argv[2], s.W, s.H, s.px.map(c => c < 0 ? 0x01 : c), +process.argv[3] || 4);
  console.log(s.frames.length, 'frames', s.W, s.H, 'clipped:', s.frames.map((f, i) => f.clipped ? i : '').filter(x => x !== ''));
}
