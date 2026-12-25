/* The leashed monsters: Admiral Ink, Old Mudge and Sir Clack. All face right. */
'use strict';
const { S, TEX, Frame, BLACK, tile, sheet } = require('./forge');
const { FREED, joint, collar, lamp, floorCut, hatch, STEEL, spin, turn } = require('./beasts');
const { cos, sin, round, hypot, abs, atan2, min, max, PI, floor } = Math;
const K = BLACK, W = 0x30;

/* ============================================================
   ADMIRAL INK - THE BLOWHARD. A kraken who wears a shipwreck
   as a hat and hides inside it the moment he gets hurt.
   ============================================================ */
const KC = { w: 200, h: 144, ax: 92, ay: 140 };
const kSkin = { tones: [K, 0x14, 0x25], at: [-0.12, 0.72], tex: TEX.hide };
const kDim = { tones: [K, 0x14, 0x14], at: [0.22, 0.95], tex: hatch };
const wood = { tones: [0x07, 0x17, 0x27], at: [-0.05, 0.86], tex: tile(['++--..', '......', '.--++.', '......'], 0.12) };
const canvas = { tones: [0x00, 0x10, W], at: [-0.1, 0.62], tex: tile(['+..-', '..+.', '-..+'], 0.12) };
const iron = { tones: [K, 0x00, 0x10], at: [0, 0.8] };

function tentacle(f, pts, r0, r1, mat, id) {
  const n = pts.length - 1;
  f.part(floorCut(S.chain(pts.map(([x, y], i) => [x, y, r0 + (r1 - r0) * i / n]))), mat, { id, R: 5 });
  if (mat === kDim) return;
  for (let i = 2; i < n; i++) {                                  // suckers along the underside
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], a = atan2(by - ay, bx - ax) + PI / 2, r = (r0 + (r1 - r0) * i / n) * 0.45;
    const s = cos(a) * 0 + (sin(a) > 0 ? 1 : -1);
    f.put(round(bx + cos(a) * r * s), min(-2, round(by + sin(a) * r * s)), 0x35, id);
  }
}
/* A resting tentacle: drops from the skirt, runs along the ground and curls at the tip. */
function restingArm(x0, y0, side, len, phase) {
  const out = [[x0, y0]]; let x = x0, y = y0;
  for (let j = 1; j <= 8; j++) {
    const t = j / 8, a = (1.35 - 1.5 * t - max(0, t - 0.6) * 5.2) + 0.28 * sin(phase + j * 0.85) * t;
    x += side * cos(a) * len / 8; y = min(-4 + t * 1.5, y + sin(a) * len / 8);
    out.push([x, y]);
  }
  return out;
}
function kraken(p) {
  const f = new Frame(KC.w, KC.h, KC.ax, KC.ay), q = p.phase || 0, dy = p.dy || 0, hd = p.hat || 0;
  if (!p.hidden) {
    tentacle(f, restingArm(-12, -20 + dy, -1, 52, q + 1), 6, 1.6, kDim, 2);
    tentacle(f, restingArm(18, -20 + dy, 1, 50, q + 2.4), 6, 1.6, kDim, 2);
    if (p.arm && !p.armFront) tentacle(f, p.arm, 7.5, 2.4, kSkin, 3);
    f.part(floorCut(S.SU(9, S.ell(2, -42 + dy, 26, 19), S.ell(2, -22 + dy, 27, 14))), kSkin, { id: 1, R: 18 });
    if (p.collar !== false) collar(f, -26, -25 + dy, 30, -25 + dy, 3);
    for (const [x, s, l, o] of [[-19, -1, 46, 0], [-5, -1, 34, 1.7], [9, 1, 32, 3.1], [21, 1, 44, 4.4]]) tentacle(f, restingArm(x, -17 + dy, s, l, q + o), 6.4, 1.8, kSkin, 5);
    if (p.collar !== false) lamp(f, 2, -23 + dy);
    /* the face: one good eye, one patch, and a very big mouth */
    const F = p.face || 'boast', ex = 15, ey = -43 + dy;
    f.line(-22, ey - 8, 24, ey - 4, K, 9); f.line(-22, ey - 7, 24, ey - 3, K, 9);
    f.part(S.circle(-3, ey, 6.4), { tones: [K, K, 0x00], at: [0.4, 0.9] }, { id: 9, R: 5 });
    f.part(S.ell(ex, ey, 7, 7.6), { tones: [0x10, W, W], at: [0, 0.9] }, { id: 10, R: 5 });
    if (F === 'hurt') f.stamp(['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], ex - 2, ey - 2, STEEL, { id: 11 });
    else if (F === 'scared') f.stamp(['##', '##'], ex, ey, STEEL, { id: 11 });
    else { f.stamp(['.##.', '####', '####', '.##.'], ex + 1, ey - 1, STEEL, { id: 11 }); f.put(ex + 2, ey, W, 11); }
    const brow = { boast: [ex - 7, ey - 10, ex + 8, ey - 13], laugh: [ex - 7, ey - 12, ex + 8, ey - 14], yell: [ex - 7, ey - 9, ex + 8, ey - 4], scared: [ex - 7, ey - 7, ex + 8, ey - 12], hurt: [ex - 7, ey - 6, ex + 8, ey - 10], kind: [ex - 6, ey - 12, ex + 8, ey - 12] }[F];
    for (let k = 0; k < 3; k++) f.line(brow[0], brow[1] + k, brow[2], brow[3] + k, K, 12);
    if (F === 'yell' || F === 'laugh') f.stamp(['.##########.', '#w#ww#ww#w##', '#rrrrrrrrrr#', '#rrrrrrrrrr#', '.#rrrrrrrr#.', '..########..'], 1, ey + 9, STEEL, { id: 13 });
    else if (F === 'scared' || F === 'hurt') f.stamp(['.##..##..##.', '#..##..##..#'], 2, ey + 11, STEEL, { id: 13 });
    else f.stamp(['#..........#', '.#........#.', '..########..', '...#ww#w#...'], 2, ey + 9, STEEL, { id: 13 });
  }
  /* the shipwreck hat */
  const h = (p.hidden ? 57 : 0) + dy + hd, tl = p.tilt || 0, T = g => spin(g, 0, -62 + h, tl), at = (x, y) => turn(x, y + h, 0, -62 + h, tl);
  f.part(T(S.cap(4, -80 + h, 2.2, 0, -120 + h, 1.4)), wood, { id: 20, R: 2 });
  f.part(T(S.poly([[-13, -114 + h], [16, -116 + h], [19, -98 + h], [13, -94 + h], [9, -99 + h], [3, -91 + h], [-2, -97 + h], [-9, -90 + h], [-12, -99 + h]])), canvas, { id: 21, R: 9 });
  f.part(T(S.cap(-16, -114 + h, 1.4, 19, -116 + h, 1.4)), wood, { id: 22, R: 2 });
  f.part(T(S.poly([[-39, -95 + h], [-17, -92 + h], [-15, -76 + h], [-36, -78 + h]])), wood, { id: 23, R: 6 });
  if (p.gun !== undefined) f.part(T(S.U(S.cap(30, -74 + h, 4.6, 47 - p.gun, -76 + h, 3.8), S.cap(46 - p.gun, -76 + h, 5, 48 - p.gun, -76 + h, 5))), iron, { id: 24, R: 4 });
  f.part(T(S.poly([[-37, -80 + h], [46, -87 + h], [33, -61 + h], [24, -56 + h], [-26, -55 + h], [-33, -62 + h]])), wood, { id: 25, R: 10 });
  for (const [a, b] of [[-73, -78], [-66, -70]]) { const m = at(-34, a), n = at(37, b); f.line(round(m[0]), round(m[1]), round(n[0]), round(n[1]), 0x07, 26); }
  { const m = at(-37, -80), n = at(46, -87); f.line(round(m[0]), round(m[1]), round(n[0]), round(n[1]), 0x27, 26); f.line(round(m[0]), round(m[1]) + 1, round(n[0]), round(n[1]) + 1, K, 26); }
  for (const x of [-20, -5, 10]) { const m = at(x, -67 - x * 0.05); f.stamp(['####', '####', '####', '####'], round(m[0]), round(m[1]) - 2, STEEL, { id: 27 }); }
  for (const x of [-32, -24]) { const m = at(x, -88); f.stamp(['###', '#y#', '###'], round(m[0]), round(m[1]), STEEL, { id: 27 }); }
  if (p.hidden) f.stamp(['.ww..ww.', 'w##ww##w', '.ww..ww.'], 6 + (p.look || 0), -11 + dy, STEEL, { id: 28 });   // eyes peeking out from under the hull
  if (p.arm && p.armFront) tentacle(f, p.arm, 7.5, 2.4, kSkin, 30);
  return f;
}
const RAISED = [[20, -26], [33, -38], [40, -56], [41, -74], [36, -91], [26, -103], [14, -106], [8, -99]];
const COCKED = [[20, -26], [32, -42], [33, -62], [27, -82], [14, -98], [-2, -106], [-16, -102], [-20, -92]];
const FLATARM = [[20, -26], [36, -22], [50, -13], [64, -7], [78, -5], [90, -5], [100, -7], [105, -12]];
const FLATARM2 = [[20, -26], [36, -24], [50, -16], [64, -9], [78, -7], [90, -9], [99, -15], [100, -22]];
const INK = {
  idle: [0, 1, 2, 3].map(i => kraken({ phase: i * PI / 2, dy: [0, -1, -1, 0][i] })), stroll: [0, 1, 2, 3].map(i => kraken({ phase: i * PI / 2, dy: [0, -1, -1, 0][i], ...FREED })),
  laugh: [kraken({ face: 'laugh', dy: -1, tilt: -3 }), kraken({ face: 'laugh', dy: 1, phase: 1, tilt: 3 })],
  windup: [kraken({ face: 'yell', arm: RAISED, armFront: true, phase: 1 }), kraken({ face: 'yell', arm: COCKED, armFront: true, phase: 2, tilt: -4 })],
  slam: [kraken({ face: 'yell', arm: FLATARM, armFront: true, dy: 3, phase: 2 }), kraken({ face: 'boast', arm: FLATARM2, armFront: true, dy: 2, phase: 3 })],
  aim: [kraken({ face: 'boast', gun: 0, dy: 3, tilt: 2 }), kraken({ face: 'yell', gun: 7, dy: 4, tilt: -5, phase: 1 })],
  hide: [kraken({ hidden: true }), kraken({ hidden: true, dy: -1, look: -4, tilt: 2 })],
  hurt: [kraken({ face: 'hurt', dy: 2, tilt: -10, hat: -4, phase: 3 })],
  scared: [kraken({ face: 'scared', dy: 1, phase: 1 }), kraken({ face: 'scared', dy: 2, phase: 2.2, tilt: 2 })],
  free: [kraken({ face: 'kind', collar: false }), kraken({ face: 'kind', collar: false, dy: -1, phase: 1.6, hat: -5 })],
};

/* ============================================================
   OLD MUDGE - THE GROUCH. A swamp giant who has been trying to
   nap since the last ice age.
   ============================================================ */
const MC = { w: 160, h: 128, ax: 78, ay: 124 };
const mud = { tones: [K, 0x08, 0x18], at: [-0.2, 0.55], tex: (x, y) => TEX.hide(x, y) * 1.2 + hatch(x, y) };
const mudDim = { tones: [K, 0x08, 0x08], at: [0.12, 0.95], tex: hatch };
const moss = { tones: [K, 0x1A, 0x2A], at: [-0.1, 0.72], tex: TEX.fur };
const bark = { tones: [K, 0x07, 0x17], at: [0.05, 0.8] };
const MM = { '#': K, m: 0x18, d: 0x08, g: 0x1A, l: 0x2A, w: 0x38, r: 0x06, y: 0x28 };
const DRIP = [3, 5, 8, 6, 3, 2, 4, 9, 12, 7, 4, 3, 6, 5, 2, 3];
function mudge(p) {
  const f = new Frame(MC.w, MC.h, MC.ax, MC.ay), dy = p.dy || 0, dx = p.dx || 0, sq = p.squash || 0, lean = p.lean || 0;
  const body = S.SU(12, S.ell(-2 + dx, -28 + dy, 37 + sq, 27 - sq), S.ell(3 + dx + lean, -52 + dy + sq, 31, 22));
  const arm = (sx, sy, h, mat, id) => {
    const s = [sx + dx + lean * 0.7, sy + dy], e = joint(s[0], s[1], h[0], h[1], 19, 18, h[2] || 1);
    f.part(floorCut(S.SU(5, S.cap(s[0], s[1], 10, e[0], e[1], 7), S.cap(e[0], e[1], 7, h[0], h[1], 6), S.ell(h[0] + 1, h[1], 9.5, 8))), mat, { id, R: 7 });
    if (mat === mud) for (const k of [-3, 1, 5]) f.line(round(h[0] + k), round(h[1] + 1), round(h[0] + k + 1), min(-2, round(h[1] + 5)), K, id);
  };
  const [hF, hB] = p.hands || [[8, -7], [40, -8]];
  arm(18, -46, hB, mudDim, 2);
  f.part(floorCut(S.ell(17 + dx, -5, 13, 6)), mudDim, { id: 3, R: 5 });
  // dead tree and cattails, rooted in his back
  const tx = -17 + dx + lean, ty = -66 + dy + sq, sw = p.sway || 0;
  f.part(S.U(S.chain([[tx, ty, 4.4], [tx - 3, ty - 16, 3.2], [tx - 1 + sw, ty - 32, 2.2], [tx - 5 + sw, ty - 44, 1.2]]), S.chain([[tx - 2, ty - 18, 2.2], [tx - 13 + sw, ty - 27, 1.7], [tx - 16 + sw, ty - 38, 1]]), S.chain([[tx - 1, ty - 25, 1.9], [tx + 9 + sw, ty - 33, 1.4], [tx + 10 + sw, ty - 42, 1]])), bark, { id: 4, R: 3 });
  for (const [x, h] of [[-33, 20], [-27, 27]]) {
    f.line(x + dx + lean, round(-54 + dy + sq), round(x + dx + lean + sw - 1), round(-54 + dy + sq - h), 0x1A, 5);
    f.part(S.cap(x + dx + lean + sw - 1, -56 + dy + sq - h, 2.3, x + dx + lean + sw - 1, -50 + dy + sq - h, 2.3), bark, { id: 5, R: 2 });
  }
  f.part(floorCut(body), mud, { id: 1, R: 24 });
  /* moss hangs over his shoulders like a shawl */
  f.paint((x, y, c, id) => {
    if (id !== 1 || c < 0) return;
    const d = body(x, y); if (d >= 0) return;
    const e = 0.8, gy = body(x, y + e) - body(x, y - e), gx = body(x + e, y) - body(x - e, y), g = hypot(gx, gy) || 1;
    if (-gy / g < 0.1 || x > 12 + dx + lean) return;
    const dep = 7 + DRIP[((floor(x) % 16) + 16) % 16] * (x < -8 + dx ? 1.5 : 0.8);
    if (-d > dep) return;
    return -d > dep - 1.2 ? K : -d < 4 && TEX.fur(floor(x), floor(y)) >= 0 ? 0x2A : (floor(x * 1.7) + floor(y)) % 5 === 0 ? 0x2A : 0x1A;
  });
  if (p.collar !== false) { const cy = -39 + dy + sq * 0.7; collar(f, -40 + dx, cy - 2, 44 + dx, cy + 5, 3, body); lamp(f, 17 + dx, cy + 3); }
  f.part(floorCut(S.ell(-19 + dx, -5, 14, 6.4)), mud, { id: 6, R: 5 });
  for (const k of [-10, -6, -2]) f.line(-17 + dx + k + 8, -6, -16 + dx + k + 8, -3, K, 6);
  /* the face */
  const F = p.face || 'grump', cx = 14 + dx + lean, cy = -52 + dy + sq;
  if (F === 'open' || F === 'yell') {
    f.part(S.ell(cx + 3, cy + 5, 22, F === 'open' ? 12 : 9), { tones: [K, 0x06, 0x06], at: [0.1, 0.9] }, { id: 7, R: 10 });
    for (const [x, y, s] of [[-13, -2, 1], [-4, -5, 1], [8, -5, 1], [16, -2, 1], [-8, 12, -1], [12, 12, -1]]) f.stamp(s > 0 ? ['#www#', '#www#', '.#w#.', '..#..'] : ['..#..', '.#w#.', '#www#', '#www#'], round(cx + x), round(cy + y - (s > 0 ? 0 : F === 'open' ? 1 : 4)), MM, { id: 8 });
  } else {
    const down = F === 'kind' ? -1 : 1;
    for (let x = -18; x <= 24; x++) { const y = round(cy + 6 - down * (1 - (x - 3) ** 2 / 440) * 3); if (body(cx + x + 0.5, y) < -1) { f.put(round(cx + x), y, K, 7); f.put(round(cx + x), y + 1, K, 7); } }
    f.stamp(['.#.', '#w#', '#w#', '#ww#'], round(cx - 9), round(cy + 1), MM, { id: 8 }); f.stamp(['..#.', '.#w#', '#ww#', '#ww#'], round(cx + 12), round(cy + 1), MM, { id: 8 });
  }
  f.stamp(['##..##'], round(cx + 1), round(cy - 6), MM, { id: 8 });
  for (const [x, id] of [[-3, 9], [17, 10]]) {
    const X = cx + x, Y = cy - 18;
    f.part(S.circle(X, Y + 1, 8.4), mud, { id, R: 7, merge: [1] });
    if (F === 'sleep') { f.line(round(X - 4), round(Y + 2), round(X + 4), round(Y + 2), K, id); f.line(round(X - 3), round(Y + 3), round(X + 3), round(Y + 3), K, id); continue; }
    f.part(S.circle(X + 1, Y + 1, 5.6), { tones: [0x18, 0x28, 0x38], at: [-0.1, 0.8] }, { id, R: 5 });
    if (F === 'hurt') { f.stamp(['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], round(X - 1), round(Y - 1), MM, { id }); continue; }
    f.stamp(['####', '####'], round(X), round(Y + 1), MM, { id });
    const lid = F === 'grump' ? 5 : F === 'kind' ? 3 : 2;                                       // heavy lids: how annoyed he is
    for (let j = 0; j < lid; j++) for (let i = -6; i <= 7; i++) if (hypot(i, j - 4.6) < 6.2) f.put(round(X + 1 + i), round(Y - 4 + j), j === lid - 1 ? K : 0x18, id);
  }
  if (p.frog !== false) { const j = p.frog || 0; f.stamp(j ? ['.##.##.', '#l#l#l#', '#lllll#', '.#lll#.', '#l#.#l#', '#.....#'] : ['.##.##.', '#l#l#l#', '#lllll#', '#lglgl#', '.#####.'], round(cx - 1), round(cy - 25 - j - 5), MM, { id: 11 }); }
  arm(-9, -40, hF, mud, 12);
  return f;
}
const PLOD = [{ hands: [[18, -7], [30, -14]], lean: 3 }, { hands: [[10, -7], [42, -15]], dy: -2, sway: 1, lean: 2 }, { hands: [[0, -9], [50, -8]], lean: 3 }, { hands: [[10, -14], [40, -8]], dy: -2, sway: -1, lean: 2 }];
const MUDGE = {
  sleep: [mudge({ face: 'sleep', dy: 3, squash: 4 }), mudge({ face: 'sleep', dy: 2, squash: 3, sway: 1 })],
  idle: [mudge({}), mudge({ dy: 1, squash: 1, sway: 1 })],
  walk: PLOD.map(p => mudge(p)), stroll: PLOD.map(p => mudge({ ...p, ...FREED })),
  raise: [mudge({ face: 'yell', dy: -3, squash: -3, hands: [[-19, -80, -1], [38, -86, -1]], lean: -5, frog: false })],
  slam: [mudge({ face: 'yell', dy: 4, squash: 5, hands: [[30, -7], [54, -7]], lean: 9, frog: 9 }), mudge({ dy: 3, squash: 4, hands: [[28, -7], [52, -7]], lean: 7, frog: 4 })],
  gulp: [mudge({ face: 'open', lean: 5, hands: [[4, -8], [38, -8]], frog: 2 }), mudge({ face: 'open', lean: 7, dy: 1, hands: [[2, -8], [38, -8]] })],
  hurt: [mudge({ face: 'hurt', lean: -7, hands: [[8, -24], [40, -26]], frog: 7, sway: -3 })],
  free: [mudge({ face: 'kind', collar: false }), mudge({ face: 'kind', collar: false, dy: 1, squash: 1, frog: 5, sway: 1 }), mudge({ face: 'sleep', collar: false, dy: 3, squash: 4 })],
};

/* ============================================================
   SIR CLACK - THE DUELLIST. A stag beetle with a code of honour:
   he salutes first and never strikes a monster who is down.
   ============================================================ */
const LC = { w: 176, h: 120, ax: 76, ay: 118 };
const shell = { tones: [K, 0x12, 0x21], at: [-0.1, 0.7], tex: tile(['......', '..+...', '......', '.....+'], 0.1) };
const shellDim = { tones: [K, 0x02, 0x12], at: [0.1, 0.9], tex: hatch };
const gold = { tones: [0x07, 0x17, 0x28], at: [-0.1, 0.55] };
const goldDim = { tones: [K, 0x07, 0x17], at: [0.05, 0.8] };
function clack(p) {
  const f = new Frame(LC.w, LC.h, LC.ax, LC.ay);
  const [rx, ry] = p.root || [0, 0], ln = p.lean || 0, at = (x, y) => { const [a, b] = turn(x, y, -4, -24, ln); return [a + rx, b + ry]; };
  const limb = (root, e, h, mat, id, foot) => {
    const s = at(...root), k = [e[0] + rx, e[1] + ry], q = [h[0] + (foot ? 0 : rx), h[1] + (foot ? 0 : ry)];
    f.part(floorCut(S.U(S.cap(s[0], s[1], 3.6, k[0], k[1], 2.6), S.cap(k[0], k[1], 3, q[0], q[1], 1.7), S.circle(k[0], k[1], 3.3))), mat, { id, R: 3 });
    const a = atan2(q[1] - k[1], q[0] - k[0]);
    for (const d of foot ? [[4, 0], [-3, 0]] : [[cos(a - 0.5) * 4, sin(a - 0.5) * 4], [cos(a + 0.5) * 4, sin(a + 0.5) * 4]]) f.line(round(q[0]), min(-2, round(q[1])), round(q[0] + d[0]), min(-2, round(q[1] + d[1])), 0x28, id);
  };
  const L = p.legs || [[[12, -14], [8, -2]], [[-18, -15], [-14, -2]]], A = p.arms || [[[18, -46], [28, -38]], [[20, -54], [31, -50]], [[14, -34], [23, -27]]];
  /* wings only show in flight */
  if (p.wings) for (const [a, id] of [[p.wings, 30], [p.wings + 24, 31]]) {
    const [bx, by] = at(-10, -58), r = a * PI / 180, tx = bx + cos(r) * 46, ty = by + sin(r) * 46;
    f.part(S.ell((bx + tx) / 2, (by + ty) / 2, 24, 7, r), { tones: [0x21, 0x31, W], at: [0, 0.75], tex: tile(['+....-..', '..-...+.', '....+...'], 0.2) }, { id, R: 6, line: 0x12 });
    f.line(round(bx), round(by), round(tx), round(ty), 0x12, id);
  }
  limb([4, -26], L[1][0], L[1][1], goldDim, 2, true);
  limb([4, -52], A[1][0], A[1][1], goldDim, 3);
  const o = at(-2, -38), belly = S.ell(o[0] + 2, o[1], 14, 24, ln * PI / 180), th = at(3, -62), hd = at(15, -69);
  f.part(belly, gold, { id: 1, R: 10 });
  f.paint((x, y, c, id) => { if (id !== 1 || c < 0 || belly(x, y) > -0.5) return; const [, v] = turn(x - rx, y - ry, -4, -24, -ln); return ((floor(v) % 6) + 6) % 6 === 0 ? K : undefined; });
  if (p.wings) { const [sx, sy] = at(-9, -60); f.part(S.ell(sx - 9, sy - 13, 9, 21, -0.75), shell, { id: 4, R: 9 }); f.part(S.ell(sx - 15, sy - 1, 9, 20, -1.15), shellDim, { id: 4, R: 9 }); }
  else {
    const c = at(-9, -36), cape = S.I(S.ell(c[0], c[1], 17, 29, ln * PI / 180 + 0.06), (x, y) => { const [u] = turn(x - rx, y - ry, -4, -24, -ln); return u - 1.5; });
    f.part(cape, shell, { id: 4, R: 15 });
    const m0 = at(-13, -62), m1 = at(-16, -36), m2 = at(-11, -9);
    f.line(round(m0[0]), round(m0[1]), round(m1[0]), round(m1[1]), K, 4); f.line(round(m1[0]), round(m1[1]), round(m2[0]), round(m2[1]), K, 4);
  }
  f.part(S.ell(th[0], th[1], 14, 10, ln * PI / 180 - 0.35), shell, { id: 5, R: 9 });
  if (p.collar !== false) { const a = at(3, -77), b = at(13, -55), q = at(9, -62); collar(f, a[0], a[1], b[0], b[1], 2.6); lamp(f, q[0] - 1, q[1]); }
  /* plume, helmet, visor */
  const pl = [[-2, -7], [-9, -14], [-18, -16], [-26, -11]].map(([x, y], i) => [hd[0] + x, hd[1] + y + (p.plume || 0) * i * 0.5]);
  f.part(S.chain(pl.map((q, i) => [...q, [2.4, 3.4, 3.8, 2][i]])), { tones: [0x06, 0x16, 0x26], at: [0, 0.7], tex: hatch }, { id: 6, R: 3 });
  /* mandibles: m = how far open, tw = how far they tip */
  const mo = p.open === undefined ? 1 : p.open, tw = (p.tip || 0) + ln * 0.5, M = q => spin(q, hd[0] + 4, hd[1], tw), up = -7 * mo, lo = 7 * mo;
  const jaw = (s, mat, id) => { const y = hd[1], x = hd[0] + 5, b = s < 0 ? up : lo;
    f.part(M(S.U(S.chain([[x, y + s * 3, 4.2], [x + 13, y + s * 6 + b, 3.7], [x + 28, y + s * 5 + b, 3], [x + 38, y + s * 0.5 + b * 0.5, 1.4]]), S.cap(x + 19, y + s * 5 + b, 2.6, x + 22, y + s * 0.6 + b * 0.8, 1.2))), mat, { id, R: 4 }); };
  jaw(1, shellDim, 7);
  f.part(S.ell(hd[0], hd[1], 10, 8.4), shell, { id: 8, R: 7 });
  jaw(-1, shell, 9);
  f.part(S.poly([[hd[0] + 0, hd[1] - 3], [hd[0] + 10, hd[1] - 1], [hd[0] + 9, hd[1] + 3], [hd[0] - 1, hd[1] + 2]]), { tones: [K, K, K], at: [0, 1] }, { id: 10, R: 2 });
  const [vx, vy] = [round(hd[0] + 3), round(hd[1])];
  if (p.face === 'hurt') { f.put(vx, vy - 1, 0x28); f.put(vx + 2, vy - 1, 0x28); f.put(vx + 1, vy, 0x28); f.put(vx, vy + 1, 0x28); f.put(vx + 2, vy + 1, 0x28); }
  else if (p.face === 'calm') { f.line(vx, vy, vx + 4, vy, 0x28); }
  else { f.line(vx, vy - 1, vx + 4, vy + 1, 0x28); f.line(vx + 1, vy - 1, vx + 5, vy + 1, W); }
  limb([-2, -24], L[0][0], L[0][1], gold, 11, true);
  if (A[2]) limb([6, -40], A[2][0], A[2][1], gold, 12);
  limb([8, -52], A[0][0], A[0][1], gold, 13);
  return f;
}
const MARCH = [
  { lean: 3, legs: [[[16, -15], [14, -2]], [[-20, -15], [-20, -2]]] },
  { lean: 3, root: [0, -1], legs: [[[10, -15], [2, -2]], [[-10, -16], [-8, -5]]], plume: 1 },
  { lean: 3, legs: [[[-16, -15], [-18, -2]], [[16, -14], [14, -2]]] },
  { lean: 3, root: [0, -1], legs: [[[-8, -17], [-6, -5]], [[8, -14], [2, -2]]], plume: 1 },
];
const CLACK = {
  stand: [clack({}), clack({ root: [0, 1], plume: 1, open: 1.15 })],
  walk: MARCH.map(p => clack(p)), stroll: MARCH.map(p => clack({ ...p, collar: false, face: 'calm' })),
  guard: [clack({ root: [-1, 1], lean: -4, tip: -64, open: 0.45, arms: [[[17, -56], [24, -66]], [[20, -52], [28, -60]], [[16, -40], [24, -48]]] })],
  ready: [clack({ root: [-6, 2], lean: -12, tip: 6, open: 1.5, legs: [[[13, -13], [12, -2]], [[-22, -14], [-22, -2]]] })],
  lunge: [clack({ root: [10, 1], lean: 26, tip: -10, open: 0.8, legs: [[[24, -13], [26, -2]], [[-20, -13], [-26, -2]]], plume: -2 }), clack({ root: [11, 1], lean: 25, tip: -9, open: 0.15, legs: [[[24, -13], [26, -2]], [[-20, -13], [-26, -2]]], plume: -1 })],
  toss: [clack({ root: [6, 3], lean: 24, tip: 10, open: 0.4, legs: [[[20, -12], [20, -2]], [[-20, -13], [-22, -2]]] }), clack({ root: [2, -1], lean: -16, tip: -58, open: 0.5, legs: [[[16, -14], [14, -2]], [[-20, -14], [-20, -2]]], plume: 3 })],
  fly: [clack({ root: [0, -4], lean: 16, wings: 208, legs: [[[4, -14], [-4, -6]], [[-8, -14], [-16, -6]]], plume: -2 }), clack({ root: [0, -2], lean: 16, wings: 158, legs: [[[4, -14], [-4, -6]], [[-8, -14], [-16, -6]]], plume: -1 })],
  salute: [clack({ face: 'calm', tip: -70, open: 0.3, arms: [[[20, -60], [15, -74]], [[20, -54], [31, -50]], [[14, -34], [23, -27]]] }), clack({ face: 'calm', tip: -78, open: 0.2, root: [0, 1], arms: [[[20, -58], [15, -72]], [[20, -54], [31, -50]], [[14, -34], [23, -27]]] })],
  hurt: [clack({ face: 'hurt', root: [-3, 0], lean: -18, tip: -14, open: 1.7, arms: [[[14, -62], [24, -72]], [[18, -62], [30, -68]], [[16, -40], [26, -44]]], plume: 3 })],
  free: [clack({ face: 'calm', collar: false }), clack({ face: 'calm', collar: false, lean: 32, tip: 14, root: [2, 1], open: 0.5, legs: [[[16, -13], [14, -2]], [[-20, -14], [-20, -2]]] })],
};

module.exports = { INK, KC, MUDGE, MC, CLACK, LC };
if (require.main === module) {
  const { writePNG } = require('./forge');
  const A = module.exports[process.argv[4]], C = module.exports[process.argv[5]];
  const s = sheet(C.w, C.h, C.ax, C.ay, +process.argv[6] || 5, A);
  writePNG(process.argv[2], s.W, s.H, s.px.map(c => c < 0 ? 0x0C : c), +process.argv[3] || 2);
  console.log(s.frames.length, 'frames', s.W, s.H, 'clipped:', s.frames.map((f, i) => f.clipped ? i : '').filter(x => x !== ''));
}
