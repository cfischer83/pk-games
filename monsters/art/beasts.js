/* The leashed beasts: Waldrok, Brambull, Strixa, Nip & Tuck. All face right. */
'use strict';
const { S, TEX, Frame, BLACK, tile, rotateRows, sheet } = require('./forge');
const { cos, sin, round, hypot, abs, atan2, acos, min, max, PI, floor } = Math;
const K = BLACK, W = 0x30;
const hatch = tile(['+-..', '..+-', '-+..', '..-+'], 0.16);
const floorCut = sdf => S.I(sdf, (x, y) => y + 1);
function joint(ax, ay, bx, by, l1, l2, bend) {
  const dx = bx - ax, dy = by - ay, d = min(hypot(dx, dy), l1 + l2 - 0.05);
  const a = atan2(dy, dx) + bend * acos(min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  return [ax + cos(a) * l1, ay + sin(a) * l1];
}
/* A steel leash collar around a neck: a thick band with a warning lamp box. */
const STEEL = { '#': K, s: 0x00, l: 0x10, w: W, r: 0x16, y: 0x28 };
function collar(f, x0, y0, x1, y1, th = 3, on = null) {
  const band = S.cap(x0, y0, th, x1, y1, th);
  f.part(on ? S.I(band, S.grow(on, 1.6)) : band, { tones: [0x00, 0x10, W], at: [0.1, 0.72] }, { id: 40, R: 3 });
  const n = hypot(x1 - x0, y1 - y0);
  for (let i = 4; i < n - 2; i += 6) f.put(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), K, 41);
}
const LAMP = ['.####.', '#ssss#', '#srrs#', '#srrs#', '#ssss#', '.####.'];
const lamp = (f, x, y) => f.stamp(LAMP, round(x) - 3, round(y) - 3, STEEL, { id: 42 });

/* ============================================================
   WALDROK - THE GROUCH. A walrus who was having a perfectly good nap.
   ============================================================ */
const WC = { w: 120, h: 88, ax: 60, ay: 86 };
const wSkin = { tones: [K, 0x04, 0x24], at: [-0.2, 0.74], tex: (x, y) => TEX.hide(x, y) + hatch(x, y) * 0.8 };
const wDark = { tones: [K, 0x04, 0x04], at: [0.1, 0.95], tex: hatch };
const WMAP = { '#': K, m: 0x04, l: 0x24, w: W, r: 0x16, p: 0x37 };
const wPad = { tones: [0x17, 0x37, 0x37], at: [-0.1, 0.9] };
const wTusk = { tones: [0x37, W, W], at: [0.25, 0.9] };
/* far eye, near eye: the brows carry the whole mood */
const WEYES = {
  grump: [['####...', '.#####.', '..#w##.', '...##..'], ['...####', '.#####.', '.##w#..', '..##...']],
  sleep: [['.......', '.#...#.', '..###..', '.......'], ['.......', '.#...#.', '..###..', '.......']],
  yell:  [['###....', '#www##.', '.#w##..', '..##...'], ['....###', '.##www#', '..##w#.', '...##..']],
  hurt:  [['##...#.', '..##...', '.#..##.', '.......'], ['.#...##', '...##..', '.##..#.', '.......']],
  kind:  [['..###..', '.#ww##.', '.#w###.', '..###..'], ['..###..', '.#ww##.', '.#w###.', '..###..']],
};
function walrusHead(f, x, y, face) {
  f.part(S.SU(5, S.ell(x, y, 14, 13), S.ell(x - 5, y + 7, 12, 10)), wSkin, { id: 8, R: 12 });
  const open = face === 'yell' || face === 'hurt';
  if (open) f.part(S.ell(x + 6, y + 15, 7, 7), { tones: [K, 0x16, 0x16], at: [-0.4, 0.9] }, { id: 9, R: 6 });
  const drop = open ? 1 : 0;
  f.part(floorCut(S.cap(x + 13, y + 11, 2.7, x + 15, y + 28 - drop, 1.1)), wTusk, { id: 10, R: 3 });
  f.part(floorCut(S.cap(x, y + 12, 3, x - 1, y + 31 - drop, 1.2)), wTusk, { id: 10, R: 3 });
  f.part(S.ell(x + 13, y + 7, 8, 7), wPad, { id: 11, R: 7 });
  f.part(S.ell(x + 1, y + 8, 9.5, 7.5), wPad, { id: 12, R: 7 });
  for (const [dx, dy] of [[-4, 6], [-1, 9], [-5, 10], [2, 6], [3, 11], [10, 8], [14, 6], [13, 10], [17, 8]]) f.put(round(x + dx), round(y + dy), K, 13);
  f.stamp(['.#####.', '#######', '#######', '.#####.', '...#...'], round(x + 4), round(y), WMAP, { id: 13 });
  const [L, R] = WEYES[face];
  f.stamp(L, round(x - 5), round(y - 6), WMAP, { id: 14 });
  f.stamp(R, round(x + 6), round(y - 6), WMAP, { id: 14 });
}

function walrus(p) {
  const f = new Frame(WC.w, WC.h, WC.ax, WC.ay);
  const up = p.up || 0, br = p.breathe || 0, dx = p.dx || 0;    // up: 0 flat .. 1 reared
  const L = (a, b) => a + (b - a) * up;
  const tail = [-40 + dx, -6], rear = [-26 + dx, -13, 13], mid = [L(-8, -10) + dx, L(-19, -22) - br, 18], chest = [L(9, 2) + dx, L(-25, -34) - br, 18];
  const neck = [L(17, 7) + dx, L(-38, -50) - br, 14], head = [L(24, 14) + dx + (p.hx || 0), L(-50, -64) - br + (p.hy || 0)];
  const body = S.SU(8, S.cap(tail[0], tail[1], 4, rear[0], rear[1], 12), S.circle(...rear), S.circle(...mid), S.circle(...chest), S.circle(...neck));
  // tail flukes
  f.part(floorCut(S.U(S.ell(-45 + dx, -8, 8, 3.4, 0.5), S.ell(-46 + dx, -4, 8, 3.2, -0.15))), wDark, { id: 3, R: 4 });
  // far flipper
  const fl = (h, mat, id) => {
    const s = [chest[0] + (id === 5 ? -2 : 9), chest[1] + 9], e = joint(s[0], s[1], h[0] + dx, h[1], 12, 11, 1);
    f.part(floorCut(S.SU(4, S.cap(s[0], s[1], 7.5, e[0], e[1], 6), S.cap(e[0], e[1], 6, h[0] + dx, h[1], 4.5), S.ell(h[0] + dx + 4, h[1] + 1.5, 9, 3.6, (h[2] || 0) * PI / 180))), mat, { id, R: 5 });
    for (let k = 0; k < 3; k++) f.put(round(h[0] + dx + 6 + k * 2), min(-2, round(h[1] + 2 - k * 0.3)), K, 6);
  };
  fl(p.hB || [27, -5], wDark, 2);
  f.part(floorCut(body), wSkin, { id: 1, R: 17 });
  // blubber folds
  f.paint((x, y, c, id) => {
    if (id !== 1 || c < 0 || c === K) return;
    const d = body(x, y); if (d > -1) return;
    for (const [cx, cy, r, a0, a1] of [[rear[0] - 6, rear[1] - 6, 25, -0.5, 0.75], [mid[0] - 12, mid[1] + 2, 27, -0.7, 0.55]]) {
      const a = atan2(y - cy, x - cx);
      if (a > a0 && a < a1 && abs(hypot(x - cx, y - cy) - r) < 0.55) return K;
    }
  });
  if (p.collar !== false) { collar(f, neck[0] - 17, neck[1] + 1, neck[0] + 20, neck[1] + 17, 3, body); }
  if (p.collar !== false) lamp(f, neck[0] - 8, neck[1] + 8);
  walrusHead(f, head[0], head[1], p.face || 'grump');
  fl(p.hF || [14, -5], wSkin, 5);
  return f;
}
/* The same walk cycles again without the collars, for the parade at the end. */
const FREED = { collar: false, face: 'kind' };
const CRAWL = [{ dx: -1, hF: [20, -5], hB: [22, -5] }, { dx: 1, breathe: 2, hF: [15, -5], hB: [30, -5] }, { dx: 2, breathe: 1, hF: [9, -5], hB: [34, -7, -10] }];
const WALDROK = {
  idle: [walrus({}), walrus({ breathe: 1, hy: 0 })],
  sleep: [walrus({ face: 'sleep', hy: 16, hx: 3 }), walrus({ face: 'sleep', hy: 15, hx: 3, breathe: 1 })],
  crawl: CRAWL.map(p => walrus(p)), stroll: CRAWL.map(p => walrus({ ...p, ...FREED })),
  rear: [walrus({ up: 0.55, hF: [18, -20, -20], hB: [30, -22, -20] }), walrus({ up: 1, face: 'yell', hF: [18, -38, -40], hB: [28, -42, -40] })],
  slam: [walrus({ face: 'yell', hy: 17, hx: 7, hF: [22, -5], hB: [36, -5], breathe: -3 }), walrus({ hy: 13, hx: 5, hF: [20, -5], hB: [34, -5], breathe: -2 })],
  yell: [walrus({ up: 0.2, face: 'yell', hx: 2 }), walrus({ up: 0.25, face: 'yell', hx: 4, hy: 1 })],
  hurt: [walrus({ up: 0.3, face: 'hurt', hx: -4, hF: [10, -8] })],
  free: [walrus({ face: 'kind', collar: false }), walrus({ face: 'kind', collar: false, breathe: 1 }), walrus({ face: 'sleep', collar: false, hy: 16, hx: 3 })],
};

/* Spin a shape around a point (degrees, clockwise on screen). */
function spin(sdf, cx, cy, deg) {
  const a = -deg * PI / 180, c = cos(a), s = sin(a);
  return (x, y) => { const dx = x - cx, dy = y - cy; return sdf(cx + dx * c - dy * s, cy + dx * s + dy * c); };
}
const turn = (x, y, cx, cy, deg) => { const a = deg * PI / 180, dx = x - cx, dy = y - cy; return [cx + dx * cos(a) - dy * sin(a), cy + dx * sin(a) + dy * cos(a)]; };

/* ============================================================
   BRAMBULL - THE BULLY. A moose who thinks the road is his.
   ============================================================ */
const BC = { w: 168, h: 128, ax: 72, ay: 126 };
const bFur = { tones: [K, 0x1C, 0x2C], at: [-0.12, 0.9], tex: (x, y) => TEX.fur(x, y) + hatch(x, y) };
const bDark = { tones: [K, 0x0C, 0x1C], at: [-0.05, 0.86], tex: hatch };
const bone = { tones: [0x17, 0x37, 0x37], at: [0.12, 0.95], tex: tile(['+...-...', '..-...+.', '....+...', '-.....-.'], 0.2) };
const boneFar = { tones: [0x07, 0x17, 0x17], at: [0.05, 0.95], tex: hatch };
const hoof = { tones: [K, 0x07, 0x17], at: [0.1, 0.8] };
/* Palmate antler: a broad plate with a fringe of points. */
const PALM = [[0, 0], [3, -6], [0, -13], [-7, -19], [-6, -26], [-1, -22], [1, -31], [5, -24], [9, -34], [12, -25], [18, -34], [19, -24], [26, -30], [24, -20], [31, -20], [25, -13], [17, -10], [9, -7], [5, 0]];
function moose(p) {
  const f = new Frame(BC.w, BC.h, BC.ax, BC.ay);
  f.floor = true;
  const [rx, ry] = p.root || [0, 0], pitch = p.pitch || 0;           // pitch tips the whole body around the hips
  const at = (x, y) => { const [a, b] = turn(x, y, -24, -40, pitch); return [a + rx, b + ry]; };
  const rump = at(-26, -42), belly = at(-7, -42), chest = at(13, -45), hump = at(8, -56), n0 = at(20, -51);
  const hx = p.head ? p.head[0] : 0, hy = p.head ? p.head[1] : 0, nod = p.nod || 0;
  const n1 = at(33, -58); n1[0] += hx; n1[1] += hy;
  const torso = S.SU(8, S.ell(rump[0], rump[1], 14, 13), S.ell(belly[0], belly[1], 16, 12), S.ell(chest[0], chest[1], 15, 16), S.ell(hump[0], hump[1], 11, 9),
    S.cap(n0[0], n0[1], 11, n1[0], n1[1], 8.5));
  const leg = (root, foot, bend, mat, id) => {
    const h = at(...root), a = [foot[0] + rx, foot[1]], k = joint(h[0], h[1], a[0], a[1] - 3, 17, 17, bend);
    f.part(floorCut(S.SU(4, S.cap(h[0], h[1], 8, k[0], k[1], 4.6), S.cap(k[0], k[1], 4.2, a[0], a[1] - 3, 3.2))), mat, { id, R: 5 });
    f.part(floorCut(S.poly([[a[0] - 3.4, a[1] - 5], [a[0] + 3, a[1] - 5], [a[0] + 6, a[1] + 1], [a[0] - 4, a[1] + 1]])), hoof, { id, R: 3 });
  };
  const F = p.feet || [[17, -1], [-29, -1], [24, -1], [-21, -1]];    // near front, near back, far front, far back
  leg([19, -40], F[2], -1, bDark, 2); leg([-20, -40], F[3], 1, bDark, 2);
  // tail
  const t0 = at(-39, -46); f.part(S.cap(t0[0], t0[1], 3, t0[0] - 3, t0[1] + 7, 1.6), bDark, { id: 3, R: 3 });

  /* head, built level and then nodded */
  const H = q => spin(q, n1[0], n1[1], nod), hp = (x, y) => turn(n1[0] + x, n1[1] + y, n1[0], n1[1], nod);
  const o = (x, y) => [n1[0] + x, n1[1] + y];
  const palm = (dx, dy, k) => PALM.map(([x, y]) => o(dx + x * k, dy + y * 0.92));
  f.part(H(S.poly(palm(9, -5, 0.86))), boneFar, { id: 20, R: 5 });
  f.part(floorCut(torso), bFur, { id: 1, R: 15 });
  leg([14, -38], F[0], -1, bFur, 4); leg([-26, -39], F[1], 1, bFur, 4);
  f.part(H(S.SU(2, S.cap(...o(5, 7), 4.5, ...o(4, 20), 1.4), S.cap(...o(2, 7), 3.5, ...o(0, 16), 1.2))), bDark, { id: 5, R: 4 });   // beard
  f.part(H(S.ell(...o(-4, -4), 8, 3.2, 0.5)), bDark, { id: 6, R: 3 });                                                              // ear
  if (p.collar !== false) { const c0 = at(17, -66), c1 = at(27, -38); collar(f, c0[0] + hx * 0.5, c0[1] - 5 + hy * 0.5, c1[0] + hx * 0.5, c1[1] + 6 + hy * 0.5, 3, torso); lamp(f, (c0[0] + c1[0]) / 2 + hx * 0.5, (c0[1] + c1[1]) / 2 + hy * 0.5); }
  f.part(H(S.SU(5, S.ell(...o(4, -1), 9.5, 8.5), S.cap(...o(9, 2), 7, ...o(23, 7), 6.6), S.ell(...o(25, 8), 7.8, 7.2))), bFur, { id: 7, R: 8 });
  const mouth = p.face === 'yell' ? [[15, 13], [27, 17]] : [[14, 12], [28, 13]];
  if (p.face === 'yell') {
    f.part(H(S.cap(...o(10, 12), 3.4, ...o(22, 19), 3)), bFur, { id: 8, R: 3 });
    f.part(H(S.poly([o(12, 11), o(27, 14), o(23, 17.5), o(14, 14)])), { tones: [0x16, 0x16, 0x26], at: [-0.5, 0.9] }, { id: 8, R: 3 });
  }
  else { const a = hp(...mouth[0]), b = hp(...mouth[1]); f.line(round(a[0]), round(a[1]), round(b[0]), round(b[1]), K, 8); }
  const nz = hp(30, 5); f.stamp(['##', '##', '.#'], round(nz[0]) - 1, round(nz[1]) - 1, STEEL, { id: 9 });
  const e = hp(8, -3), ex = round(e[0]), ey = round(e[1]);
  f.stamp({ mad: ['####..', '.#####', '..#ww#', '..#rw#', '...##.'], yell: ['####..', '.#####', '..#ww#', '.#wrw#', '..###.'],
    hurt: ['#...#.', '.#.#..', '..#...', '.#.#..', '#...#.'], kind: ['......', '.####.', '#ww##.', '#w###.', '.###..'] }[p.face || 'mad'], ex - 3, ey - 3, STEEL, { id: 9 });
  f.part(H(S.poly(palm(2, -6, 1))), bone, { id: 21, R: 6 });
  return f;
}
const gallop = (i, o) => moose({
  root: [0, [0, -3, -5, -1][i]], pitch: [3, -2, -1, 5][i], head: [6, 16], nod: 34, face: 'yell',
  feet: [[[8, -1], [28, -8], [36, -12], [20, -1]][i], [[-14, -8], [-26, -1], [-44, -5], [-24, -14]][i], [[16, -3], [33, -11], [40, -9], [26, -1]][i], [[-9, -10], [-21, -1], [-39, -8], [-17, -13]][i]], ...o,
});
const BRAMBULL = {
  idle: [moose({}), moose({ root: [0, 1], head: [0, 1] })],
  paw: [moose({ head: [4, 10], nod: 22, feet: [[24, -10], [-29, -1], [24, -1], [-21, -1]] }), moose({ root: [-1, 1], head: [4, 13], nod: 26, feet: [[8, -2], [-29, -1], [24, -1], [-21, -1]], face: 'yell' })],
  charge: [0, 1, 2, 3].map(i => gallop(i)), stroll: [0, 1, 2, 3].map(i => gallop(i, FREED)),
  toss: [moose({ root: [3, 1], pitch: 4, head: [6, 18], nod: 42, feet: [[22, -1], [-31, -1], [30, -1], [-22, -1]] }), moose({ root: [4, -1], pitch: -6, head: [2, -6], nod: -30, face: 'yell', feet: [[22, -1], [-31, -1], [30, -1], [-22, -1]] })],
  stomp: [moose({ root: [-4, 0], pitch: -30, head: [-3, 4], nod: -12, face: 'yell', feet: [[24, -40], [-31, -1], [31, -46], [-22, -1]] }), moose({ root: [2, 2], pitch: 7, head: [4, 9], nod: 16, face: 'yell', feet: [[24, -1], [-31, -1], [31, -1], [-22, -1]] })],
  stuck: [moose({ root: [2, 0], pitch: 12, head: [4, 26], nod: 66, face: 'hurt', feet: [[18, -1], [-34, -1], [27, -1], [-24, -1]] }), moose({ root: [0, 0], pitch: 9, head: [5, 25], nod: 61, face: 'hurt', feet: [[18, -1], [-34, -5], [27, -1], [-24, -1]] })],
  hurt: [moose({ root: [-3, 0], pitch: -7, head: [-3, -2], nod: -16, face: 'hurt', feet: [[20, -4], [-31, -1], [28, -6], [-22, -1]] })],
  free: [moose({ collar: false, face: 'kind' }), moose({ collar: false, face: 'kind', root: [0, 1], head: [0, 2], nod: 8 })],
};

/* ============================================================
   STRIXA - THE SNEAK. An owl who would rather you looked away.
   ============================================================ */
const SC = { w: 176, h: 144, ax: 88, ay: 112 };
const sBody = { tones: [K, 0x13, 0x23], at: [-0.1, 0.84], tex: (x, y) => TEX.feather(x, y) };
const sDark = { tones: [K, 0x03, 0x13], at: [0.02, 0.7], tex: (x, y) => TEX.feather(x, y) };
const sBelly = { tones: [0x13, 0x23, W], at: [0.2, 0.93], tex: tile(['..-...', '.-.-..', '-...-.', '......'], 0.5) };
const sGold = { tones: [0x17, 0x28, 0x38], at: [0.1, 0.8] };
function owl(p) {
  const f = new Frame(SC.w, SC.h, SC.ax, SC.ay);
  const [rx, ry] = p.root || [0, 0], hx = (p.head || [0, 0])[0] + rx, hy = (p.head || [0, 0])[1] + ry, tilt = p.tilt || 0;
  /* wing: a = angle of the arm, s = how far the feathers fan out */
  const wing = (sx, sy, side, a, fan, len, mat, id) => {
    const r = a * PI / 180, ex = sx + side * cos(r) * len * 0.5, ey = sy + sin(r) * len * 0.5;
    const tipA = r + (p.crook || 0) * PI / 180, tx = ex + side * cos(tipA) * len * 0.5, ty = ey + sin(tipA) * len * 0.5;
    for (let i = 6; i >= 0; i--) {
      const t = i / 6, bx = i < 3 ? tx + (ex - tx) * i / 3 : ex + (sx - ex) * (i - 3) / 3.4, by = i < 3 ? ty + (ey - ty) * i / 3 : ey + (sy - ey) * (i - 3) / 3.4;
      const q = tipA + (0.12 + t * fan), L = len * (0.52 - t * 0.12);
      f.part(S.cap(bx, by, 3.6, bx + side * cos(q) * L, by + sin(q) * L, 2.6), mat, { id: id + i, R: 3, tx: i * 3 });
    }
    f.part(S.U(S.cap(sx, sy, 6, ex, ey, 5), S.cap(ex, ey, 5, tx, ty, 3.4)), mat === sBody ? sBody : sDark, { id: id + 9, R: 5 });
  };
  const w = p.wing;
  if (w) { wing(rx + 7, ry - 34, 1, w[0], w[2] || 1.2, 48, sDark, 50); wing(rx - 8, ry - 34, -1, w[1], w[2] || 1.2, 48, sBody, 70); }
  // tail
  for (const k of [-1, 1, 0]) f.part(S.cap(rx - 2 + k * 5, ry - 14, 4, rx - 5 + k * 7, ry - 2 + abs(k) * -2 + (p.tail || 0), 3), sDark, { id: 30, R: 3 });
  // body and barred belly
  f.part(S.ell(rx, ry - 26, 15, 20), sBody, { id: 1, R: 13 });
  f.part(S.ell(rx + 4, ry - 23, 10, 15), sBelly, { id: 2, R: 10, line: null });
  // feet
  const T = p.talons || [0, 0];
  for (const [k, id] of [[7, 31], [-5, 32]]) {
    const x = rx + k + T[0], y = ry - 5 + T[1];
    f.part(S.cap(rx + k, ry - 11, 3.4, x, y, 2.4), sGold, { id, R: 3 });
    for (const d of [-3, 0, 3]) { f.line(round(x + d * 0.6), round(y + 1), round(x + d + (T[0] ? 3 : 0)), round(y + 4), 0x28, id); f.put(round(x + d + (T[0] ? 4 : 0)), round(y + 4), W, id); }
  }
  if (!w) {
    f.part(S.ell(rx - 12, ry - 25, 6.5, 18, 0.12), sBody, { id: 3, R: 6 });
    f.part(S.ell(rx + 14, ry - 25, 4.5, 16, -0.12), sDark, { id: 4, R: 5 });
  }
  if (p.collar !== false) { collar(f, hx - 10, hy - 40, hx + 13, hy - 40, 2.6); lamp(f, hx + 2, hy - 37); }
  // head: ear tufts, face discs, great round eyes
  const cx = hx + 1, cy = hy - 53, H = q => spin(q, cx, cy, tilt), o = (x, y) => turn(cx + x, cy + y, cx, cy, tilt);
  f.part(H(S.poly([[cx - 15, cy - 4], [cx - 17, cy - 21], [cx - 3, cy - 11]])), sBody, { id: 10, R: 5 });
  f.part(H(S.poly([[cx + 15, cy - 4], [cx + 18, cy - 20], [cx + 4, cy - 11]])), sDark, { id: 10, R: 5 });
  f.part(H(S.ell(cx, cy, 17.5, 13.5)), sBody, { id: 11, R: 12, merge: [10] });
  const face = p.face || 'sly';
  for (const [dx, id] of [[-6, 12], [8, 13]]) {
    const [x, y] = o(dx, 1);
    f.part(S.circle(x, y, 7.6), { tones: [0x23, W, W], at: [0.1, 0.9] }, { id, R: 5, line: 0x03 });
    f.part(S.circle(x, y, 5.2), { tones: [0x27, 0x28, 0x38], at: [0.1, 0.8] }, { id, R: 5 });
    const X = floor(x), Y = floor(y);
    if (face === 'blink') { f.part(S.circle(x, y, 5.2), sDark, { id, R: 5 }); f.line(X - 4, Y + 1, X + 3, Y + 1, K, id); }
    else if (face === 'hurt') f.stamp(['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], X - 2, Y - 2, STEEL, { id });
    else {
      const [lx, ly] = p.look || [1, 0];
      f.stamp(face === 'wide' ? ['##', '##'] : ['.##.', '####', '####', '.##.'], X - (face === 'wide' ? 1 : 2) + lx, Y - (face === 'wide' ? 1 : 2) + ly, STEEL, { id });
      f.put(X - 1 + lx, Y - 1 + ly, W, id);
      if (face === 'sly') for (let k = -5; k <= 5; k++) for (let q = 0; q < 3; q++) { const yy = Y - 5 + q; if (hypot(X + k + 0.5 - x, yy + 0.5 - y) < 5.4) f.put(X + k, yy, q === 2 ? K : 0x13, id); }
    }
  }
  const [bx, by] = o(1.5, 6);
  f.stamp(p.face === 'laugh' || face === 'wide' ? ['.###.', '#yyy#', '#yyo#', '.###.', '.#r#.', '#oo#.', '.##..'] : ['.###.', '#yyy#', '#yyo#', '#yo#.', '.#o#.', '..#..'], round(bx) - 2, round(by) - 3, { ...STEEL, o: 0x17 }, { id: 14 });
  return f;
}
const FLAP = [[-48, -48, 0.9], [-14, -14, 1.2], [30, 30, 0.8], [4, 4, 1.1]].map((wing, i) => ({ wing, root: [0, [2, 0, -3, -1][i]], crook: [-10, 6, 18, 8][i], tail: 3 }));
const STRIXA = {
  perch: [owl({}), owl({ root: [0, 1], face: 'blink' })],
  tilt: [owl({ tilt: 24, look: [0, 0], face: 'wide' }), owl({ tilt: -20, look: [1, 0], face: 'wide' })],
  fly: FLAP.map(p => owl(p)), stroll: FLAP.map(p => owl({ ...p, collar: false, face: 'wide' })),
  dive: [owl({ wing: [-62, -58, 0.5], crook: -14, talons: [9, 5], face: 'wide', tail: -4, head: [3, 3] })],
  gust: [owl({ wing: [-70, -66, 0.8], crook: -24, face: 'wide' }), owl({ wing: [34, 30, 0.9], crook: 30, face: 'wide', head: [3, 2] })],
  hurt: [owl({ wing: [-26, 14, 1.3], tilt: -16, face: 'hurt' })],
  free: [owl({ collar: false, face: 'wide', look: [1, 0] }), owl({ collar: false, face: 'blink', tilt: 14 })],
};

/* ============================================================
   NIP & TUCK - THE TROUBLE. Two ermines who cannot agree on anything.
   ============================================================ */
const EC = { w: 88, h: 60, ax: 44, ay: 58 };
const eFur = { tones: [0x11, 0x31, W], at: [0.0, 0.42], tex: hatch };
const eDark = { tones: [0x11, 0x21, 0x31], at: [0.1, 0.8], tex: hatch };
const EMAP = { '#': K, w: W, i: 0x31, b: 0x11, r: 0x16, p: 0x25 };
const EHEAD = {
  shut: ['..###......###....', '.#iii#....#iii#...', '.#ipi######ipi#...', '..#wwwwwwwwww##...', '.#wwwwwwwwwwwww#..', '.#www##www##www#..', '#wwww##www##wwww#.', '#wwwwwwwwwwwwww##.', '#iwwwwwwwwwwwww###', '#iiwwwwwww#######.', '.#iiiwwwwwwwww#...', '..##iiiiwwww##....', '....########......'],
  snarl: ['..###......###....', '.#iii#....#iii#...', '.#ipi######ipi#...', '..#wwwwwwwwww##...', '.#w##wwwwwww##w#..', '.#ww##wwww##www#..', '#wwww##ww##wwwww#.', '#wwwwwwwwwwwwww##.', '#iwwwwwww#########', '#iiwww#w#w#w#w##..', '.#iiiw#rrrrrr#....', '..##iiw#w#w#w#....', '....##########....'],
  hurt: ['..###......###....', '.#iii#....#iii#...', '.#ipi######ipi#...', '..#wwwwwwwwww##...', '.#w#w#www#w#www#..', '.#ww#wwwww#wwww#..', '#ww#w#www#w#wwww#.', '#wwwwwwwwwwwwww##.', '#iwwwwwwwwwwwww###', '#iiwwwwww####w##..', '.#iiiwwww#rr#w#...', '..##iiiiw####.....', '....#######.......'],
  smug: ['..###......###....', '.#iii#....#iii#...', '.#ipi######ipi#...', '..#wwwwwwwwww##...', '.#wwwwwwwwwwwww#..', '.#w####ww####ww#..', '#wwww##www##wwww#.', '#wwwwwwwwwwwwww##.', '#iwwwwwwwwwwwww###', '#iiww#wwwwww#w##..', '.#iiiw######ww#...', '..##iiiiwwww##....', '....########......'],
};
function ermine(p) {
  const f = new Frame(EC.w, EC.h, EC.ax, EC.ay);
  const sp = p.spine;                                   // five points, tail end first
  const paw = (a, b, mat, id) => { f.part(floorCut(S.SU(2, S.cap(a[0], a[1], 4, b[0], b[1], 2.4), S.cap(b[0], b[1], 2.4, b[0] + 3.5, b[1] + 0.8, 1.9))), mat, { id, R: 3 }); };
  const [t0, t1, t2] = p.tail;
  f.part(S.chain([[...t0, 3], [...t1, 2.8], [...t2, 2.4]]), eFur, { id: 2, R: 3 });
  f.part(S.cap(t2[0], t2[1], 2.6, t2[0] + (t2[0] - t1[0]) * 0.6, t2[1] + (t2[1] - t1[1]) * 0.6, 1.2), { tones: [K, K, 0x01], at: [0.2, 0.9] }, { id: 3, R: 3 });
  paw(sp[3], p.paws[2], eDark, 4); paw(sp[1], p.paws[3], eDark, 4);
  const body = S.SU(4, S.chain(sp.map(([x, y], i) => [x, y, [6, 7, 6.2, 6.4, 5][i]])));
  f.part(floorCut(body), eFur, { id: 1, R: 7 });
  paw(sp[3], p.paws[0], eFur, 5); paw(sp[1], p.paws[1], eFur, 5);
  if (p.collar !== false) { const a = sp[3], b = sp[4], mx = a[0] + (b[0] - a[0]) * 0.72, my = a[1] + (b[1] - a[1]) * 0.72, n = hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = -(b[1] - a[1]) / n * 5.4, uy = (b[0] - a[0]) / n * 5.4;
    f.part(S.cap(mx - ux, my - uy, 1.9, mx + ux, my + uy, 1.9), { tones: [0x06, 0x16, 0x26], at: [0.1, 0.8] }, { id: 6, R: 2 }); f.put(round(mx), round(my), 0x28, 7); f.put(round(mx) + 1, round(my), 0x28, 7); }
  const rows = p.nod ? rotateRows(EHEAD[p.face || 'snarl'], p.nod) : EHEAD[p.face || 'snarl'];
  f.stamp(rows, round(sp[4][0] - rows[0].length / 2 + 4), round(sp[4][1] - rows.length / 2 - 2), EMAP, { id: 8 });
  return f;
}
const eStand = (o = {}) => ermine({ spine: [[-8, -8], [-7, -14], [-3, -23], [1, -31], [4, -38]], tail: [[-12, -6], [-20, -4], [-26, -8]], paws: [[10, -24], [-2, -3], [13, -27], [-9, -3]], ...o });
const RUN = [
    { spine: [[-17, -12], [-10, -17], [-1, -20], [8, -15], [15, -14]], tail: [[-20, -13], [-28, -17], [-34, -14]], paws: [[6, -3], [-6, -3], [11, -3], [-11, -3]] },
    { spine: [[-18, -14], [-9, -16], [1, -17], [11, -17], [19, -18]], tail: [[-21, -14], [-29, -13], [-35, -17]], paws: [[21, -8], [-18, -3], [25, -10], [-22, -4]] },
    { spine: [[-20, -14], [-10, -14], [1, -14], [12, -15], [21, -16]], tail: [[-23, -14], [-31, -12], [-37, -15]], paws: [[25, -8], [-26, -8], [28, -10], [-29, -10]] },
    { spine: [[-17, -13], [-9, -16], [1, -17], [10, -14], [18, -14]], tail: [[-20, -14], [-28, -16], [-34, -20]], paws: [[14, -3], [-10, -7], [18, -3], [-15, -8]] },
];
const NIPTUCK = {
  run: RUN.map(p => ermine(p)), stroll: RUN.map(p => ermine({ ...p, collar: false, face: 'smug' })),
  stand: [eStand({ face: 'shut' }), eStand({ face: 'shut', spine: [[-8, -8], [-7, -14], [-3, -23], [1, -30], [4, -37]], tail: [[-12, -6], [-20, -5], [-25, -11]] })],
  leap: [ermine({ spine: [[-18, -9], [-9, -14], [0, -19], [10, -24], [18, -28]], tail: [[-20, -7], [-28, -2], [-34, 0]], paws: [[22, -22], [-22, -3], [26, -25], [-27, -4]] })],
  dig: [ermine({ spine: [[-4, 6], [-3, 0], [-1, -8], [2, -16], [5, -23]], tail: [[-6, 6], [-8, 8], [-10, 9]], paws: [[13, -14], [0, 6], [15, -18], [0, 6]] }), ermine({ spine: [[-2, 14], [-2, 8], [0, 1], [2, -6], [5, -12]], tail: [[-6, 9], [-8, 10], [-10, 11]], paws: [[13, -4], [0, 9], [15, -6], [0, 9]] })],
  argue: [eStand({ paws: [[14, -33], [-2, -3], [12, -24], [-9, -3]], face: 'snarl', nod: -8 }), eStand({ paws: [[12, -23], [-2, -3], [16, -31], [-9, -3]], face: 'snarl', nod: 8 })],
  hurt: [ermine({ spine: [[-14, -9], [-8, -15], [-2, -21], [3, -27], [4, -34]], tail: [[-17, -8], [-24, -12], [-28, -19]], paws: [[14, -30], [2, -5], [16, -34], [-13, -3]], face: 'hurt', nod: -18 })],
  dizzy: [eStand({ face: 'hurt', nod: -14 }), eStand({ face: 'hurt', nod: 14 })],
  free: [eStand({ face: 'smug', collar: false }), eStand({ face: 'smug', collar: false, nod: 10 })],
};

module.exports = { FREED, WALDROK, WC, BRAMBULL, BC, STRIXA, SC, NIPTUCK, EC, joint, collar, lamp, floorCut, hatch, STEEL, spin, turn };
if (require.main === module) {
  const { writePNG } = require('./forge');
  const which = process.argv[4], A = module.exports[which], C = module.exports[process.argv[5]];
  const s = sheet(C.w, C.h, C.ax, C.ay, +process.argv[6] || 4, A);
  writePNG(process.argv[2], s.W, s.H, s.px.map(c => c < 0 ? 0x0C : c), +process.argv[3] || 3);
  console.log(s.frames.length, 'frames', s.W, s.H, 'clipped:', s.frames.map((f, i) => f.clipped ? i : '').filter(x => x !== ''));
}
