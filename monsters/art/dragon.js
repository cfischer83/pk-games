/* BRIMSTOKE - the hero. A crimson dragon with gold wings, gold belly plates,
   a gold spade on his tail and a pair of heavy, curled ram horns. */
'use strict';
const { S, Frame, BLACK, sheet, tile } = require('./forge');
const { joint, floorCut, hatch } = require('./beasts');
const { cos, sin, round, hypot, abs, atan2, min, max, PI, floor } = Math;

const K = BLACK, D = 0x05, R = 0x16, O = 0x28, C = 0x38, W = 0x38;          // black, crimson, red + gold, pale gold
const MAP = { '#': K, r: D, o: R, y: O, l: C, w: C };
const scales = tile(['+..-+..-', '.+-..+-.', '-..+-..+', '..-+..-+'], 0.13);
const RED  = { tones: [K, D, R], at: [-0.2, 0.62], tex: scales };
const DIM  = { tones: [K, D, D], at: [0.22, 0.92], tex: hatch };
const SKIN = { tones: [D, O, C], at: [0.05, 0.93], tex: tile(['+...', '..-.', '.+..', '...-'], 0.1) };
const FARSKIN = { tones: [K, D, D], at: [0.3, 0.95], tex: hatch };

/* ---------- heads, drawn by hand ---------- */
const HORN = [
  '....#######.............',
  '..##yyyyyyy##...........',
  '.#yyylllllyyy##.........',
  '.#yll####llyyyrr###.....',
  '#yyl#....#lyyrrrrrr##...',
  '#yyl#.##..#yyr',
  '#yyl##yy#.#yrr',
  '.#yyllyyl##rrr',
  '.#yyyyyy##rrrr',
  '..##yyy##rrrrr',
];
const face = rows => rows.map((r, i) => (i < 5 ? (r || HORN[i]) : i < 10 ? HORN[i] + r : r).padEnd(24, '.'));
const HEAD = {
  shut: face(['', '', '', '', '',
    '##rrrrrr#.', '#w#rrrroo#', '##rrroooo#', 'rrrrooooo#', 'rr#######.',
    '...#rrrrrrrrr#w#w#oo#...', '....#rrrrrrrrrooooo#....', '.....##rrrrrrooo###.....', '.......#########........']),
  open: face(['', '', '.#yyylllllyyy##..####...', '.#yll####llyyyrr#rrrr##.', '#yyl#....#lyyrrrrrrrroo#',
    '##rrrrroo#', '#w#rrroo#.', '##rrw#w#..', 'rr####....', 'rr#dd#....'.replace(/d/g, 'o'),
    '...#rrrrrrr#ooo#w#......', '...#rrrrrrrr#w##oo#.....', '....#rrrrrrrroooo#......', '.....##rrrrrooo##.......', '.......########.........']),
  hurt: face(['', '', '', '', '',
    '#r#rrrrr#.', 'r#rrrrroo#', '#r#rrrroo#', 'rrrrw#w##.', 'rr####....',
    '...#rrrrrrrrr#w#w#......', '....#rrrrrrrrrooooo#....', '.....##rrrrrrooo###.....', '.......#########........']),
};
HEAD.sleep = HEAD.shut.map((r, i) => ({ 5: HORN[5] + 'rrrrrrrr#.', 6: HORN[6] + '##rrrrroo#' }[i] || r));

/* ---------- wings: root, wrist, three finger tips, and the scallops between them ---------- */
const WINGS = {
  fold:   { w: [-8, -20], t: [[-25, -11], [-22, 0], [-13, 8]], c: [[-19, -6], [-14, 1], [-5, 4]] },
  spread: { w: [-11, -25], t: [[-38, -31], [-37, -14], [-27, 0]], c: [[-31, -21], [-28, -8], [-11, 1]] },
  up:     { w: [-3, -28], t: [[-20, -47], [-30, -32], [-27, -14]], c: [[-21, -34], [-24, -22], [-11, -5]] },
  down:   { w: [-17, -8], t: [[-36, 9], [-27, 15], [-15, 14]], c: [[-27, 8], [-18, 10], [-6, 7]] },
};
function wing(f, x, y, kind, far) {
  const g = WINGS[kind], o = p => [x + p[0], y + p[1]], w = o(g.w), t = g.t.map(o), c = g.c.map(o);
  f.part(S.poly([[x, y], w, t[0], c[0], t[1], c[1], t[2], c[2]]), far ? FARSKIN : SKIN, { id: far ? 20 : 21, R: 9 });
  if (!far) for (const p of t) f.line(round(w[0]), round(w[1]), round(p[0]), round(p[1]), D, 22);
  f.part(S.chain([[x, y, 3], [...w, 2.1], [w[0] + (t[0][0] - w[0]) * 0.45, w[1] + (t[0][1] - w[1]) * 0.45, 1.2]]), far ? DIM : RED, { id: 23, R: 3 });
  f.put(round(w[0]), round(w[1] - 3), C, 24); f.put(round(w[0]), round(w[1] - 2), C, 24);
}

/* ---------- the rig ---------- */
const CELL = { w: 144, h: 88, ax: 72, ay: 86 };
const TAIL = {
  rest: [[-12, -13], [-22, -7], [-33, -5], [-43, -9], [-48, -16]],
  up:   [[-12, -15], [-22, -13], [-33, -15], [-42, -22], [-45, -31]],
  low:  [[-12, -11], [-23, -6], [-34, -4], [-44, -4], [-52, -5]],
  curl: [[-12, -15], [-20, -14], [-28, -19], [-31, -28], [-26, -35]],
};
function dragon(p) {
  const f = new Frame(CELL.w, CELL.h, CELL.ax, CELL.ay);
  f.floor = true;
  const [rx, ry] = p.root || [0, 0], lean = (p.lean || 0) * PI / 180, c0 = cos(lean), s0 = sin(lean), px = -4, py = -18;
  const at = (x, y) => { const dx = x - px, dy = y - py; return [px + dx * c0 - dy * s0 + rx, py + dx * s0 + dy * c0 + ry]; };
  const hip = [...at(-4, -18), 9.5], belly = [...at(-1, -25), 9.6], chest = [...at(2, -33), 8.8];
  const head = p.head ? [p.head[0] + rx, p.head[1] + ry] : at(18, -54);
  const n0 = at(4, -37), n1 = p.neck ? [p.neck[0] + rx, p.neck[1] + ry] : at(8, -46);

  const arm = (h, root, mat, id) => {
    if (!h) return;
    const s = at(...root), hx = h[0] + rx, hy = h[1] + ry, e = joint(s[0], s[1], hx, hy, 9, 9, h[3] || 1), a = (h[2] || 0) * PI / 180, c = cos(a), sn = sin(a);
    f.part(floorCut(S.SU(2, S.cap(s[0], s[1], 4.3, e[0], e[1], 3.4), S.cap(e[0], e[1], 3.4, hx, hy, 2.7), S.circle(hx, hy, 3.3))), mat, { id, R: 4 });
    for (let k = -1; k <= 1; k++) { const bx = hx + c * 3 - sn * k * 2, by = hy + sn * 3 + c * k * 2; f.line(floor(bx), min(-2, floor(by)), floor(bx + c * (p.claw || 2.6)), min(-2, floor(by + sn * (p.claw || 2.6))), k || p.claw ? W : C, 97); }
  };
  const leg = (ft, root, mat, id) => {
    if (!ft) return;
    const h = at(...root), ax = ft[0] + (ft[4] ? rx : 0), ay = ft[1] + (ft[4] ? ry : 0), t = (ft[2] || 0) * PI / 180, c = cos(t), s = sin(t);
    const k = joint(h[0], h[1], ax, ay, 8.5, 8.5, ft[3] || -1);
    f.part(floorCut(S.SU(3, S.cap(h[0], h[1], 7.3, k[0], k[1], 5), S.cap(k[0], k[1], 4.6, ax, ay, 3.3), S.cap(ax - c, ay + 1.6 - s, 2.5, ax + c * 6, ay + 1.8 + s * 6, 2.3))), mat, { id, R: 5 });
    for (const [dx, dy] of [[8, 0.6], [7, 2.6]]) { const x = floor(ax + c * dx - s * dy), y = min(-2, floor(ay + s * dx + c * dy)); f.put(x, y, C, 97); f.put(x + 1, y, W, 97); }
  };
  const tail = (pts, mat, id) => {
    const q = pts.map(([x, y]) => [x + rx, y + ry]), rad = [7.2, 5.6, 4.3, 3.1, 2.1];
    f.part(floorCut(S.SU(2, S.chain([[hip[0], hip[1] + 2, 8], ...q.map((v, i) => [...v, rad[i]])]))), mat, { id, R: 5 });
    const [a, b] = [q[q.length - 2], q[q.length - 1]], an = atan2(b[1] - a[1], b[0] - a[0]), P = (u, v) => [b[0] + cos(an) * u - sin(an) * v, b[1] + sin(an) * u + cos(an) * v];
    f.part(floorCut(S.poly([P(-1, 0), P(1, -5.5), P(9, 0), P(1, 5.5)])), { tones: [D, O, C], at: [-0.1, 0.8] }, { id: id + 1, R: 3 });
  };

  const [fF, fB] = p.feet, [hF, hB] = p.hands, wr = at(-3, -35);
  if (!p.tailFront) tail(p.tail || TAIL.rest, RED, 8);
  if (p.wing !== 'wrap') wing(f, wr[0] + 5, wr[1] - 1, p.wing || 'fold', true);
  arm(hB, [6, -33], DIM, 2);
  leg(fB, [-6, -16], DIM, 3);

  const neck = S.chain([[...n0, 7], [...n1, 5], [head[0] - 4, head[1] + 2, 4.6]]);
  const torso = S.SU(4, S.circle(...hip), S.circle(...belly), S.circle(...chest), neck);
  f.part(torso, RED, { id: 1, R: 9 });
  /* belly plates run up the front, from hip to throat */
  const spine = S.SU(4, S.circle(hip[0] - 5, hip[1] - 1, 9.6), S.circle(belly[0] - 5.5, belly[1] - 0.5, 9.8), S.circle(chest[0] - 5, chest[1], 9), S.chain([[n0[0] - 3.4, n0[1] - 1, 7.2], [n1[0] - 3, n1[1] - 1.4, 5], [head[0] - 7, head[1], 4.6]]));
  f.paint((x, y, c, id) => {
    if (id !== 1 || c < 0 || torso(x, y) > -0.4 || spine(x, y) < 0.3) return;
    const v = -(x - hip[0]) * s0 + (y - hip[1]) * c0;
    return ((floor(v) % 4) + 4) % 4 === 0 ? D : torso(x, y) > -2.2 ? C : O;
  });
  if (p.wing !== 'wrap') wing(f, wr[0], wr[1], p.wing || 'fold', false);
  leg(fF, [0, -16], RED, 4);
  if (p.wing === 'wrap') {
    f.part(floorCut(S.SU(4, S.ell(rx - 1, ry - 25, 13, 20), S.ell(rx - 1, ry - 14, 12, 12))), SKIN, { id: 21, R: 10 });
    for (const dx of [-8, -3, 3, 8]) f.line(round(rx + dx * 0.4), round(ry - 43), round(rx + dx), min(-4, round(ry - 6)), D, 22);
  }
  if (p.mouth !== 'none') {
    const rows = HEAD[p.mouth || 'shut'];
    f.stamp(rows, round(head[0] - 13), round(head[1] - 8), MAP, { id: 6 });
  }
  arm(hF, [1, -34], RED, 5);
  if (p.tailFront) tail(p.tail, RED, 30);
  return f;
}
function mirror(f) {
  const g = new Frame(f.w, f.h, f.ax, f.ay);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const X = 2 * f.ax - 1 - x, c = f.px[y * f.w + x];
    if (c >= 0 && X >= 0 && X < f.w) g.px[y * f.w + X] = c;
  }
  return g;
}

/* ---------- poses ---------- */
const stand = [[4, -4.5], [-8, -4.5]], brace = [[8, -4.5], [-11, -4.5]];
const sway = (t, a, b) => t.map(([x, y], i) => [x + a * i * 0.25, y + b * i * 0.25]);
const DUCK = { root: [0, 9], lean: 20, head: [24, -44], neck: [13, -43], feet: [[7, -4.5], [-8, -4.5]], hands: [[17, -24, 30], [22, -26, 20]] };
const P = {};
P.idle = [
  dragon({ feet: stand, hands: [[13, -27, 20], [18, -29, 10]] }),
  dragon({ root: [0, 1], feet: stand, hands: [[13, -26, 20], [18, -28, 10]], tail: sway(TAIL.rest, 0, -3) }),
];
P.walk = [0, 1, 2, 3, 4, 5].map(i => {
  const step = ph => { ph = ((ph % 6) + 6) % 6; return ph < 3 ? [8 - ph * 16 / 3, -4.5, 0] : [-8 + (ph - 3) * 16 / 3, -4.5 - [2, 5, 3][ph - 3], [20, 4, -16][ph - 3]]; };
  const a = step(i), b = step(i + 3), sw = [3, 1, -2, -3, -1, 2][i];
  return dragon({ root: [0, [1, 0, -1, 1, 0, -1][i]], feet: [a, [b[0] - 4, b[1], b[2]]], hands: [[13 - sw, -27, 20], [18 + sw, -29, 10]], tail: sway(TAIL.rest, 0, [0, -4, -6, -4, 0, 2][i]) });
});
P.jump = [
  dragon({ root: [0, -2], lean: -4, wing: 'up', feet: [[5, -9, -5], [-8, -5, 30]], hands: [[14, -32, -30], [19, -34, -30]], tail: TAIL.low }),
  dragon({ root: [0, -2], lean: 6, wing: 'spread', feet: [[5, -9, 10], [-7, -8, 14]], hands: [[15, -27, 10], [20, -30, 0]], tail: TAIL.up }),
];
P.crouch = [dragon({ ...DUCK, tail: TAIL.low.map(([x, y]) => [x, y - 8]) })];
P.punch1 = [
  dragon({ root: [-1, 0], lean: -6, feet: stand, hands: [[1, -28, 160, -1], [18, -31, -10]] }),
  dragon({ root: [4, 0], lean: 10, feet: brace, hands: [[26, -33, 0], [12, -26, 40]], claw: 4, mouth: 'open' }),
  dragon({ root: [3, 0], lean: 7, feet: brace, hands: [[19, -26, 40], [13, -26, 30]] }),
];
P.punch2 = [
  dragon({ root: [2, 0], lean: 4, feet: brace, hands: [[11, -25, 40], [9, -29, 60]] }),
  dragon({ root: [5, 0], lean: 12, feet: brace, hands: [[4, -25, 80], [29, -37, -12]], claw: 4, mouth: 'open' }),
  dragon({ root: [3, 0], lean: 7, feet: brace, hands: [[10, -26, 40], [21, -33, 0]] }),
];
P.kick = [
  dragon({ root: [-1, 0], lean: -8, feet: [[13, -16, -10, -1], [-7, -4.5]], hands: [[11, -31, -10], [16, -33, -10]], tail: TAIL.low }),
  dragon({ root: [2, 0], lean: -18, feet: [[29, -26, -35, -1], [-6, -4.5]], hands: [[4, -30, 60], [12, -34, 0]], tail: TAIL.low, head: [9, -53], neck: [2, -46], mouth: 'open' }),
  dragon({ root: [0, 0], lean: -8, feet: [[17, -13, -5, -1], [-7, -4.5]], hands: [[11, -30, 0], [16, -32, -10]], tail: TAIL.low }),
];
{
  const flat = TAIL.low.map(([x, y], i) => [x - i * 1.6, y - 9]);
  const back = dragon({ ...DUCK, tail: flat, wing: 'fold' });
  const turnA = dragon({ root: [0, 8], wing: 'wrap', feet: [[6, -4.5], [-9, -4.5]], hands: [null, null], head: [5, -48], neck: [2, -44], tailFront: true, tail: [[-15, -16], [-14, -9], [0, -10], [16, -14], [28, -20]], mouth: 'shut' });
  P.tail = [back, turnA, mirror(back), mirror(turnA)];
}
P.airpunch = [
  dragon({ root: [0, -2], lean: -8, wing: 'up', feet: [[5, -9, 5], [-7, -8, 14]], hands: [[4, -46, -100, -1], [18, -34, -20]], tail: TAIL.low }),
  dragon({ root: [2, -2], lean: 14, wing: 'spread', feet: [[5, -9, 5], [-9, -9, 20]], hands: [[25, -23, 35], [13, -27, 40]], claw: 4, tail: TAIL.up, mouth: 'open' }),
];
P.airkick = [
  dragon({ root: [0, -4], lean: -10, wing: 'up', feet: [[10, -16, 10, -1], [-4, -12, 30]], hands: [[12, -34, -20], [17, -36, -20]], tail: TAIL.up }),
  dragon({ root: [-2, -6], lean: -16, wing: 'spread', feet: [[21, -9, 42, -1], [-2, -15, 40]], hands: [[9, -36, -30], [14, -38, -30]], tail: TAIL.up, mouth: 'open' }),
];
P.breath = [
  dragon({ root: [-2, 0], lean: -14, feet: brace, hands: [[8, -26, 40], [14, -29, 20]], head: [9, -57], neck: [0, -48], wing: 'up', tail: TAIL.up }),
  dragon({ root: [3, 0], lean: 14, feet: brace, hands: [[4, -24, 110], [10, -26, 80]], head: [25, -46], neck: [15, -43], wing: 'spread', tail: TAIL.low, mouth: 'open' }),
  dragon({ root: [2, 0], lean: 13, feet: brace, hands: [[4, -23, 110], [10, -25, 80]], head: [25, -45], neck: [15, -43], wing: 'spread', tail: sway(TAIL.low, 0, -2), mouth: 'open' }),
];
P.hurt = [dragon({ root: [-2, 0], lean: -16, feet: [[8, -7, -25], [-8, -4.5]], hands: [[14, -36, -40], [19, -38, -30]], head: [8, -56], neck: [0, -48], mouth: 'hurt', wing: 'spread', tail: TAIL.curl })];
P.sleep = [0, 1].map(i => dragon({ root: [0, 11], lean: 62, feet: [[4, -4.5], [-6, -4.5]], hands: [[19, -14, 10], [24, -13, 10]], head: [33, -20], neck: [22, -21], mouth: 'sleep', wing: 'down', tail: TAIL.low.map(([x, y]) => [x, y - 9 - (i ? 0.6 : 0)]) }));
P.win = [
  dragon({ root: [0, 0], lean: -10, feet: brace, hands: [[9, -52, -80, -1], [19, -50, -60, -1]], head: [11, -60], neck: [3, -49], mouth: 'open', wing: 'spread', tail: TAIL.up }),
  dragon({ root: [0, 1], lean: -10, feet: brace, hands: [[10, -50, -80, -1], [20, -48, -60, -1]], head: [11, -59], neck: [3, -48], mouth: 'open', wing: 'up', tail: TAIL.curl }),
];
module.exports = { P, CELL, mirror };

if (require.main === module) {
  const { writePNG } = require('./forge');
  const names = process.argv[4] ? process.argv[4].split(',') : Object.keys(P);
  const s = sheet(CELL.w, CELL.h, CELL.ax, CELL.ay, 6, Object.fromEntries(names.map(n => [n, P[n]])));
  writePNG(process.argv[2], s.W, s.H, s.px.map(c => c < 0 ? 0x0C : c), +process.argv[3] || 2);
  console.log(s.frames.length, 'frames', s.W, s.H, 'clipped:', s.frames.map((f, i) => f.clipped ? i : '').filter(x => x !== ''));
}
