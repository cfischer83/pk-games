/* The Harvest Bureau: the Warden and its fleet. All face right. */
'use strict';
const { S, Frame, BLACK, tile, sheet } = require('./forge');
const { joint, floorCut, hatch, STEEL, spin, turn } = require('./beasts');
const { cos, sin, round, hypot, abs, atan2, min, max, PI, floor } = Math;
const K = BLACK, W = 0x30;
const paint3 = (a, b, c, lo = 0.02, hi = 0.8) => ({ tones: [a, b, c], at: [lo, hi] });
const GREY = paint3(0x00, 0x10, W), DARK = paint3(K, 0x00, 0x10, 0, 0.86), YELLOW = paint3(0x17, 0x28, 0x38), RED = paint3(0x06, 0x16, 0x26),
  GREEN = paint3(0x0A, 0x1A, 0x2A), BLUE = paint3(0x12, 0x11, 0x21), TEAL = paint3(0x0C, 0x1C, 0x2C), PLUM = paint3(0x03, 0x14, 0x24), WHITE = paint3(0x10, W, W), BROWN = paint3(0x07, 0x17, 0x27);
const MM = { '#': K, w: W, s: 0x00, l: 0x10, y: 0x28, r: 0x16, o: 0x27, g: 0x1A, b: 0x21, d: 0x06 };
const P4 = (...a) => S.poly(a);
/* black and yellow hazard tape across a shape */
const tape = (f, sdf, id) => { f.part(sdf, paint3(0x28, 0x28, 0x28), { id }); f.paint((x, y, c, i) => i === id && c === 0x28 && ((floor(x) + floor(y)) % 8 + 8) % 8 < 4 ? K : undefined); };
/* Headlights double as eyes: every machine has a mood. */
const EYES = {
  calm:  ['.##.', '#w##', '#ww#', '.##.'], worry: ['.##.', '#ww#', '#w##', '.##.'], wide: ['.##.', '#ww#', '#w##', '#ww#', '.##.'],
  shut:  ['....', '####', '.##.', '....'], dizzy: ['#..#', '.##.', '.##.', '#..#'],
};
function eyes(f, x, y, mood, gap = 5) {
  const e = EYES[mood === 'mad' ? 'calm' : mood === 'worry' ? 'worry' : mood] || EYES.calm;
  for (const i of [0, 1]) f.stamp(e, round(x + i * gap), round(y), MM, { id: 90 });
  if (mood === 'mad') { f.line(x - 1, y - 1, x + 3, y + 1, K, 91); f.line(x + gap, y + 1, x + gap + 4, y - 1, K, 91); f.line(x - 1, y - 2, x + 3, y, K, 91); f.line(x + gap, y, x + gap + 4, y - 2, K, 91); }
  if (mood === 'worry') { f.line(x - 1, y, x + 2, y - 2, K, 91); f.line(x + gap + 1, y - 2, x + gap + 4, y, K, 91); }
}
function treads(f, x0, x1, ph, dy = 0) {
  f.part(S.cap(x0, -5 + dy, 3.9, x1, -5 + dy, 3.9), paint3(K, 0x00, 0x00, 0.1, 0.95), { id: 2, R: 3 });
  for (let x = x0 - 2; x <= x1 + 2; x++) if ((((x + ph) % 4) + 4) % 4 < 2) { f.put(x, -9 + dy, 0x10, 2); f.put(x, -2 + dy, 0x10, 2); }
  for (let x = x0; x <= x1 + 1; x += 7) { f.part(S.circle(x + 0.5, -5 + dy, 2.2), paint3(0x10, 0x10, W), { id: 3, R: 2 }); f.put(x, -5 + dy - (ph & 2 ? 1 : 0), K, 3); }
}

/* ============================================================ THE WARDEN */
const WC2 = { w: 208, h: 156, ax: 92, ay: 154 };
function warden(p) {
  const f = new Frame(WC2.w, WC2.h, WC2.ax, WC2.ay);
  f.floor = true;
  const [rx, ry] = p.root || [0, 0], ln = p.lean || 0, at = (x, y) => { const [a, b] = turn(x, y, -2, -46, ln); return [a + rx, b + ry]; }, A = (...q) => q.map(v => at(...v));
  const leg = (hip, ft, body, joints, id) => {
    const h = at(...hip), k = joint(h[0], h[1], ft[0], ft[1] - 7, 20, 20, -1), [x, y] = ft;
    f.part(floorCut(S.cap(h[0], h[1], 7, k[0], k[1], 5.6)), body, { id, R: 5 }); f.part(floorCut(S.cap(k[0], k[1], 5, x, y - 7, 4.4)), body, { id, R: 4 });
    f.part(S.circle(k[0], k[1], 5.6), joints, { id, R: 4 });
    f.part(floorCut(P4([x - 8, y - 8], [x + 6, y - 8], [x + 15, y - 1], [x + 15, y + 1], [x - 12, y + 1], [x - 12, y - 2])), joints, { id, R: 4 });
    for (const d of [-7, -1, 5]) f.line(x + d, min(-3, y - 3), x + d + 1, min(-2, y - 1), K, id);
  };
  const [fF, fB] = p.feet || [[14, 0], [-22, 0]];
  leg([10, -44], fB === undefined ? [0, 0] : [fB[0] + 14, fB[1]], DARK, BROWN, 2);
  /* clamp arm, far side */
  const c = p.clamp || [54, -64, 0], s2 = at(20, -78), e2 = joint(s2[0], s2[1], c[0] + rx, c[1] + ry, 21, 21, p.clampBend || 1), cx = c[0] + rx, cy = c[1] + ry, ca = (c[2] || 0), jaw = p.jaw === undefined ? 1 : p.jaw;
  f.part(S.cap(s2[0], s2[1], 6, e2[0], e2[1], 5), DARK, { id: 3, R: 4 }); f.part(S.cap(e2[0], e2[1], 5, cx, cy, 5), DARK, { id: 3, R: 4 }); f.part(S.circle(e2[0], e2[1], 5.4), BROWN, { id: 3, R: 4 });
  const J = q => spin(q, cx, cy, ca), o = 5 + jaw * 5;
  f.part(J(S.chain([[cx, cy - 3, 4.4], [cx + 9, cy - o - 3, 4], [cx + 20, cy - o + 1, 3.2], [cx + 25, cy - o + 8, 1.6]])), RED, { id: 4, R: 4 });
  f.part(J(S.chain([[cx, cy + 3, 4.4], [cx + 9, cy + o + 3, 4], [cx + 20, cy + o - 1, 3.2], [cx + 25, cy + o - 8, 1.6]])), RED, { id: 4, R: 4 });
  /* cage of spare collars on his back */
  f.part(P4(...A([-50, -98], [-26, -101], [-24, -58], [-47, -55])), paint3(K, K, 0x00, 0.3, 0.92), { id: 5, R: 4 });
  for (const [x, y] of [[-37, -88], [-36, -77], [-35, -66]]) { const q = at(x, y); f.part(S.sub(S.ell(q[0], q[1], 8, 4), S.ell(q[0], q[1], 5.6, 1.9)), GREY, { id: 6, R: 2 }); }
  for (const x of [-46, -39, -32]) { const a = at(x, -99), b = at(x + 3, -57); f.line(round(a[0]), round(a[1]), round(b[0]), round(b[1]), 0x10, 7); }
  /* body */
  f.part(P4(...A([-16, -52], [18, -54], [16, -38], [-12, -36])), DARK, { id: 8, R: 5 });
  f.part(P4(...A([-31, -88], [18, -94], [33, -73], [25, -52], [-15, -48], [-34, -62])), GREY, { id: 9, R: 7 });
  tape(f, P4(...A([-25, -58], [28, -61], [25, -54], [-15, -50])), 10);
  if (p.broken) {
    f.part(P4(...A([-8, -84], [24, -86], [27, -68], [0, -63])), paint3(K, K, 0x01, 0.5, 0.9), { id: 11, R: 5 });
    const q = at(11, -75); f.stamp(['...######...', '..#llllll#..', '.#wwwwwwww#.', '#w##ww##www#', '#w#wwww#www#', '#wwwwwwwwww#', '.#ww####ww#.', '..#w#dd#w#..', '...######...'], round(q[0]) - 6, round(q[1]) - 5, MM, { id: 12 });
    for (const [x, y] of [[-6, -85], [25, -70], [2, -62]]) { const z = at(x, y); f.stamp(['.y.', 'yww', '.wy'], round(z[0]), round(z[1]), MM, { id: 13 }); }
  } else {
    f.part(P4(...A([-8, -84], [22, -87], [26, -69], [0, -64])), DARK, { id: 11, R: 4 });
    const q = at(10, -76); f.part(S.sub(S.circle(q[0], q[1], 6.4), S.circle(q[0], q[1], 3.8)), YELLOW, { id: 12, R: 2 });
    f.stamp(['###', '###'], round(q[0]) - 1, round(q[1]) + 4, MM, { id: 12 });
  }
  for (const [x, y] of [[-27, -82], [-29, -64], [17, -90]]) { const q = at(x, y); f.stamp(['s#', '##'], round(q[0]), round(q[1]), MM, { id: 13 }); }
  /* camera head and siren */
  const hx = (p.head || [0, 0])[0], hy = (p.head || [0, 0])[1], H = (x, y) => { const q = at(x, y); return [q[0] + hx, q[1] + hy]; };
  f.part(S.cap(...at(0, -90), 5, ...H(2, -100), 4), DARK, { id: 14, R: 3 });
  const sr = H(-3, -121); f.part(S.U(S.circle(sr[0], sr[1], 4), S.box(sr[0] - 4, sr[1], sr[0] + 4, sr[1] + 4)), p.siren ? paint3(0x26, 0x36, W) : RED, { id: 15, R: 3 });
  f.part(P4(H(-13, -115), H(14, -119), H(24, -112), H(23, -100), H(12, -96), H(-12, -98)), GREY, { id: 16, R: 5 });
  const lz = H(18, -108);
  f.part(S.circle(lz[0], lz[1], 9.4), DARK, { id: 17, R: 3 }); f.part(S.circle(lz[0], lz[1], 6.8), paint3(K, K, K), { id: 18, R: 3 });
  const F = p.face || 'cold', X = round(lz[0]), Y = round(lz[1]);
  if (F === 'hurt') f.stamp(['r...r', '.r.r.', '..r..', '.r.r.', 'r...r'], X - 2, Y - 2, MM, { id: 19 });
  else if (F !== 'off') {
    f.part(S.circle(lz[0], lz[1], F === 'wide' ? 5.4 : 4), paint3(0x06, 0x16, 0x26, 0, 0.7), { id: 19, R: 4, line: null }); f.stamp(['ww', 'w.'], X - 2, Y - 3, MM, { id: 19 });
    if (F === 'cold') for (let i = -7; i <= 7; i++) for (let j = -7; j <= -2; j++) if (hypot(i, j) < 7) f.put(X + i, Y + j, j === -2 ? K : 0x00, 19);
    if (F === 'mad') for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) if (hypot(i, j) < 7 && j < i * 0.55 - 1) f.put(X + i, Y + j, j > i * 0.55 - 2.2 ? K : 0x00, 19);
  }
  leg([-10, -44], fF === undefined ? [0, 0] : [fF[0] - 14, fF[1]], GREY, YELLOW, 20);
  /* snare arm, near side */
  const n = p.snare || [30, -60, -10], s1 = at(-10, -77), nx = n[0] + rx, ny = n[1] + ry, e1 = joint(s1[0], s1[1], nx, ny, 21, 21, p.snareBend || 1), a = (n[2] || 0) * PI / 180;
  if (p.pole !== false) {
    const px = nx + cos(a) * 34, py = ny + sin(a) * 34;
    f.part(S.cap(nx - cos(a) * 12, ny - sin(a) * 12, 1.7, px, py, 1.7), BROWN, { id: 21, R: 2 });
    if (p.ring !== false) f.part(S.sub(S.ell(px + cos(a) * 11, py + sin(a) * 11, 13, 9.5, a), S.ell(px + cos(a) * 11, py + sin(a) * 11, 10, 6.6, a)), GREY, { id: 22, R: 2 });
  }
  f.part(S.cap(s1[0], s1[1], 7, e1[0], e1[1], 5.6), GREY, { id: 23, R: 5 }); f.part(S.cap(e1[0], e1[1], 5.6, nx, ny, 5), GREY, { id: 23, R: 4 }); f.part(S.circle(e1[0], e1[1], 6), YELLOW, { id: 24, R: 4 });
  f.part(S.circle(s1[0], s1[1], 9.4), YELLOW, { id: 25, R: 6 }); f.stamp(['##', '##'], round(s1[0]) - 1, round(s1[1]) - 1, MM, { id: 25 });
  f.part(S.circle(nx, ny, 5.6), DARK, { id: 26, R: 4 });
  return f;
}
const WARDEN = {
  idle: [warden({}), warden({ root: [0, 1], siren: 1 })],
  walk: [warden({ feet: [[24, 0], [-30, 0]] }), warden({ root: [0, -2], feet: [[10, 0], [-14, -9]], siren: 1 }), warden({ feet: [[-6, 0], [2, 0]] }), warden({ root: [0, -2], feet: [[6, -9], [-14, 0]], siren: 1 })],
  scan: [warden({ face: 'wide', siren: 1, lean: 4, head: [3, 3] }), warden({ face: 'wide', lean: 5, head: [4, 4] })],
  snare: [warden({ face: 'mad', lean: -9, snare: [-24, -106, -160], snareBend: -1 }), warden({ face: 'mad', lean: 9, root: [4, 0], snare: [38, -72, 4], ring: false, siren: 1 })],
  clamp: [warden({ face: 'mad', lean: -10, clamp: [30, -116, -70], clampBend: -1, jaw: 1.4, siren: 1 }), warden({ face: 'mad', lean: 15, root: [6, 2], clamp: [62, -22, 48], jaw: 0.3 })],
  stomp: [warden({ face: 'mad', root: [-3, -2], lean: -9, feet: [[26, -26], [-22, 0]], siren: 1 }), warden({ face: 'mad', root: [2, 3], lean: 7, feet: [[26, 0], [-24, 0]] })],
  hurt: [warden({ face: 'hurt', root: [-4, 0], lean: -13, snare: [24, -84, -40], clamp: [46, -92, -40] })],
  broken: [warden({ broken: true, face: 'mad', lean: 5 }), warden({ broken: true, face: 'mad', lean: 5, root: [0, 1], siren: 1 })],
  bwalk: [warden({ broken: true, face: 'mad', lean: 8, feet: [[26, 0], [-30, 0]] }), warden({ broken: true, face: 'mad', lean: 8, root: [0, -2], feet: [[10, 0], [-14, -9]], siren: 1 }), warden({ broken: true, face: 'mad', lean: 8, feet: [[-6, 0], [2, 0]] }), warden({ broken: true, face: 'mad', lean: 8, root: [0, -2], feet: [[6, -9], [-14, 0]], siren: 1 })],
  dead: [warden({ broken: true, face: 'off', root: [-2, 16], lean: 24, feet: [[22, 0], [-30, 0]], snare: [30, -28, 30], clamp: [44, -26, 60], jaw: 0.2, head: [2, 6] })],
};

/* ============================================================ THE FLEET */
const fr = (w, h, ax, ay) => new Frame(w, h, ax, ay);
const TC = { w: 56, h: 44, ax: 26, ay: 42 };
/* TANK, the worrier: lobs shells from far away and backs off when you get close */
function tank(p) {
  const f = fr(TC.w, TC.h, TC.ax, TC.ay), b = p.bob || 0, a = -(p.gun === undefined ? 24 : p.gun) * PI / 180, k = p.kick || 0;
  f.part(S.cap(3 - k, -21 + b, 2.2, 3 - k + cos(a) * 17, -21 + b + sin(a) * 17, 1.9), DARK, { id: 1, R: 2 });
  treads(f, -13, 13, p.ph || 0);
  f.part(S.I(S.ell(-3 - k, -17 + b, 10, 8), (x, y) => y + 16 - b), GREEN, { id: 4, R: 6 });
  f.part(P4([-17, -9 + b], [16, -9 + b], [20, -13 + b], [15, -18 + b], [-14, -18 + b], [-18, -14 + b]), GREEN, { id: 5, R: 4 });
  if (p.mood === 'worry') { f.part(S.cap(-6, -26 + b, 1, -1, -29 + b, 4), GREEN, { id: 6, R: 2 }); }
  eyes(f, 6, -16 + b, p.mood || 'calm');
  return f;
}
const TANK = { roll: [tank({ ph: 0 }), tank({ ph: 2, bob: 1 })], aim: [tank({ gun: 46, ph: 0 })], fire: [tank({ gun: 46, kick: 3, mood: 'shut' })], panic: [tank({ mood: 'worry', ph: 0 }), tank({ mood: 'worry', ph: 2, bob: 1 })] };

const DC = { w: 72, h: 48, ax: 32, ay: 46 };
/* DOZER, the hothead: revs, charges, misses, and comes back angrier */
function dozer(p) {
  const f = fr(DC.w, DC.h, DC.ax, DC.ay), b = p.bob || 0, l = p.lift || 0;
  f.part(S.cap(-10, -27 + b, 2, -10 + (p.smoke || 0), -39 + b, 2), DARK, { id: 1, R: 2 });
  treads(f, -15, 11, p.ph || 0);
  f.part(P4([-20, -10 + b], [14, -10 + b], [16, -19 + b], [4, -21 + b], [-20, -20 + b]), YELLOW, { id: 4, R: 4 });
  f.part(P4([-6, -20 + b], [11, -20 + b], [8, -36 + b], [-8, -36 + b]), YELLOW, { id: 5, R: 3 });
  f.part(P4([-3, -23 + b], [9, -23 + b], [7, -33 + b], [-4, -33 + b]), paint3(0x11, 0x21, W, 0, 0.9), { id: 6, R: 3 });
  eyes(f, -2, -31 + b, p.mood || 'mad');
  f.part(S.cap(8, -11 + b, 2, 22, -11 + b - l, 2), DARK, { id: 7, R: 2 });
  const by = -l + (p.bob || 0);
  f.part(P4([20, -26 + by], [25, -23 + by], [24, -13 + by], [30, -2 + by], [33, -1 + by], [24, -1 + by], [19, -10 + by]), GREY, { id: 8, R: 3 });
  for (const y of [-20, -13]) f.line(21, y + by, 23, y + by, K, 9);
  return f;
}
const DOZER = { drive: [dozer({}), dozer({ ph: 2, bob: 1 })], rev: [dozer({ lift: 6, smoke: -2 }), dozer({ lift: 7, ph: 2, bob: -1, smoke: 2 })], charge: [dozer({ ph: 1 }), dozer({ ph: 3, bob: 1 })], stall: [dozer({ mood: 'dizzy', lift: 3 }), dozer({ mood: 'dizzy', lift: 3, bob: 1 })] };

const HC = { w: 72, h: 48, ax: 34, ay: 24 };
/* CHOPPER, the show-off: sunglasses, swoops, never quite lands a hit without posing */
function chopper(p) {
  const f = fr(HC.w, HC.h, HC.ax, HC.ay), t = p.tilt || 0, R = q => spin(q, 0, 0, t), at = (x, y) => turn(x, y, 0, 0, t);
  f.part(R(P4([-27, -10], [-22, -11], [-19, -3], [-25, -2])), BLUE, { id: 1, R: 3 });
  f.part(R(S.cap(-6, -1, 4, -24, -4, 1.7)), BLUE, { id: 1, R: 3 });
  { const [x, y] = at(-25, -5); f.line(round(x - (p.ph ? 4 : 1)), round(y - (p.ph ? 0 : 4)), round(x + (p.ph ? 4 : 1)), round(y + (p.ph ? 0 : 4)), 0x10, 2); }
  { const a = at(-4, 11), b = at(14, 11), c = at(0, 6), d = at(8, 6); f.line(...a.map(round), ...b.map(round), 0x10, 3); f.line(...c.map(round), ...at(-1, 11).map(round), 0x10, 3); f.line(...d.map(round), ...at(9, 11).map(round), 0x10, 3); }
  f.part(R(S.SU(3, S.ell(4, 0, 12, 8), S.ell(-5, -1, 7, 6))), BLUE, { id: 4, R: 7 });
  f.part(R(S.I(S.ell(8, 0, 9.4, 7.6), (x) => 3 - x)), paint3(0x21, 0x31, W, -0.1, 0.7), { id: 5, R: 5 });
  { const [x, y] = at(5, -3); f.stamp(['###########', '####.#####.', '.##...###..'], round(x), round(y), MM, { id: 6 }); }
  if (p.mood === 'dizzy') { const [x, y] = at(5, -4); f.stamp(['#..#.#..#', '.##...##.', '#..#.#..#'], round(x), round(y), { '#': K }, { id: 6 }); }
  { const a = at(2, -8), b = at(2, -12); f.line(...a.map(round), ...b.map(round), K, 7); const l = p.ph ? 13 : 24, c = at(2 - l, -12), d = at(2 + l, -12); f.line(...c.map(round), ...d.map(round), p.ph ? W : 0x10, 7); }
  f.part(R(S.cap(4, 8, 1.6, 14, 8, 1.4)), DARK, { id: 8, R: 2 });
  return f;
}
const CHOPPER = { fly: [chopper({}), chopper({ ph: 1 })], dive: [chopper({ tilt: 20 }), chopper({ tilt: 20, ph: 1 })], back: [chopper({ tilt: -14 }), chopper({ tilt: -14, ph: 1 })], hurt: [chopper({ tilt: -28, mood: 'dizzy' }), chopper({ tilt: 24, ph: 1, mood: 'dizzy' })] };

const NC = { w: 24, h: 24, ax: 12, ay: 12 };
/* GNATS, the followers: lost without a leader */
function gnat(p) {
  const f = fr(NC.w, NC.h, NC.ax, NC.ay), up = p.ph ? -1 : 1;
  for (const s of [-1, 1]) f.part(S.ell(s * 6, -4 - up * 2, 5, 2, s * up * 0.5), paint3(0x21, 0x31, W), { id: 1, R: 2 });
  f.part(S.circle(0, 1, 5.6), p.boss ? RED : YELLOW, { id: 2, R: 4 });
  f.part(S.circle(1.5, 0.5, 3), paint3(W, W, W), { id: 3, R: 2 }); f.stamp(p.lost ? ['#'] : ['##', '##'], p.lost ? 0 + (p.ph ? 2 : 0) : 2, 0, MM, { id: 4 });
  if (p.boss) { f.line(0, -5, 0, -9, K, 5); f.stamp(['rr', 'rr'], 0, -11, MM, { id: 5 }); }
  f.line(-2, 7, -3, 9, K, 6); f.line(2, 7, 3, 9, K, 6);
  return f;
}
const GNAT = { fly: [gnat({}), gnat({ ph: 1 })], lead: [gnat({ boss: 1 }), gnat({ boss: 1, ph: 1 })], lost: [gnat({ lost: 1 }), gnat({ lost: 1, ph: 1 })] };

const PC = { w: 44, h: 40, ax: 21, ay: 38 };
/* PILLBOX, the paranoid: slams shut the moment you face it */
function pillbox(p) {
  const f = fr(PC.w, PC.h, PC.ax, PC.ay), o = p.open || 0;
  if (o > 1) f.part(S.cap(4, -17, 3, 19 - (p.kick || 0), -17, 2.8), DARK, { id: 1, R: 2 });
  f.part(floorCut(S.I(S.ell(0, -4, 18.5, 25), (x, y) => y + 1)), GREY, { id: 2, R: 9 });
  tape(f, P4([-19, -7], [19, -7], [19, -1], [-19, -1]), 3);
  f.part(P4([-6, -22], [16, -22], [17, -12], [-6, -12]), paint3(K, K, K), { id: 4 });
  if (o) { f.stamp(['.##..##.', 'yyy#yyy#', 'yy##yy##'].slice(0, o > 1 ? 3 : 3).map(r => r.replace(/#/g, '.')), 3, -19, MM, { id: 5 }); if (o > 1) f.part(S.cap(9, -15, 2.8, 20 - (p.kick || 0), -15, 2.8), DARK, { id: 6, R: 2 }); }
  else { for (const y of [-20, -17, -14]) f.part(P4([-7, y - 2], [17, y - 2], [18, y + 1], [-7, y + 1]), GREY, { id: 5, R: 2 }); }
  f.part(S.cap(-4, -29, 1.4, -4, -33, 1.4), DARK, { id: 7, R: 2 }); f.stamp(o ? ['rr', 'rr'] : ['dd', 'dd'], -4, -36, MM, { id: 8 });
  return f;
}
const PILLBOX = { shut: [pillbox({})], peek: [pillbox({ open: 1 })], open: [pillbox({ open: 2 }), pillbox({ open: 2, kick: 4 })] };

const YC = { w: 64, h: 64, ax: 28, ay: 62 };
/* SENTRY, the rookie: hides behind a shield that is slightly too big for him */
function sentry(p) {
  const f = fr(YC.w, YC.h, YC.ax, YC.ay), b = p.bob || 0, [a, c] = p.feet || [[4, 0], [-7, 0]], sx = p.shield === undefined ? 16 : p.shield, sy = p.sy || 0, t = p.tilt || 0;
  for (const [ft, m, id] of [[c, DARK, 1], [a, TEAL, 2]]) { f.part(floorCut(S.cap(id === 1 ? -4 : 2, -19 + b, 3.4, ft[0], ft[1] - 4, 2.8)), m, { id, R: 3 }); f.part(floorCut(P4([ft[0] - 4, ft[1] - 5], [ft[0] + 3, ft[1] - 5], [ft[0] + 7, ft[1] + 1], [ft[0] - 4, ft[1] + 1])), m, { id, R: 3 }); }
  f.part(S.SU(3, S.ell(-1, -25 + b, 8.5, 9), S.ell(-1, -18 + b, 7, 5)), TEAL, { id: 3, R: 6 });
  f.part(S.I(S.ell(1, -38 + b, 10, 9), (x, y) => y + 33 - b), TEAL, { id: 4, R: 6 }); f.part(P4([-10, -36 + b], [14, -36 + b], [15, -33 + b], [-10, -33 + b]), YELLOW, { id: 5, R: 2 });
  f.part(P4([-7, -34 + b], [9, -34 + b], [8, -28 + b], [-6, -28 + b]), paint3(K, K, K), { id: 6 });
  eyes(f, 0, -33 + b, p.mood || 'calm', 5);
  if (p.shield !== null) {
    const T = q => spin(q, sx, -22 + sy, t);
    f.part(S.cap(2, -24 + b, 2.8, sx, -23 + sy, 2.6), TEAL, { id: 7, R: 2 });
    f.part(T(P4([sx - 3, -43 + sy], [sx + 5, -41 + sy], [sx + 7, -22 + sy], [sx + 5, -4 + sy], [sx - 3, -2 + sy])), GREY, { id: 8, R: 4 });
    tape(f, T(P4([sx - 3, -28 + sy], [sx + 6.5, -28 + sy], [sx + 6.5, -18 + sy], [sx - 3, -18 + sy])), 9);
  }
  return f;
}
const SENTRY = {
  walk: [sentry({ feet: [[7, 0], [-10, 0]] }), sentry({ feet: [[0, 0], [-2, -4]], bob: -1, sy: -1 }), sentry({ feet: [[-6, 0], [4, 0]] }), sentry({ feet: [[-1, -4], [-3, 0]], bob: -1, sy: -1 })],
  bash: [sentry({ shield: 10, mood: 'mad', tilt: -10, feet: [[4, 0], [-9, 0]] }), sentry({ shield: 25, mood: 'mad', tilt: 8, feet: [[10, 0], [-9, 0]] })],
  stagger: [sentry({ shield: 12, sy: -6, tilt: -34, mood: 'worry', feet: [[7, -3], [-8, 0]] })],
  bare: [sentry({ shield: null, mood: 'worry', feet: [[7, 0], [-10, 0]] }), sentry({ shield: null, mood: 'worry', feet: [[-6, 0], [4, 0]], bob: -1 })],
};

const LC2 = { w: 48, h: 48, ax: 24, ay: 24 };
/* LASSO, the dog-catcher: ignores the fight, only wants to collar you */
function lasso(p) {
  const f = fr(LC2.w, LC2.h, LC2.ax, LC2.ay), o = p.open === undefined ? 1 : p.open;
  f.line(p.ph ? -14 : -9, -15, p.ph ? 14 : 9, -15, p.ph ? W : 0x10, 1); f.line(0, -14, 0, -10, K, 1);
  for (const s of [-1, 1]) f.part(S.chain([[s * 7, 3, 2.2], [s * (9 + o * 4), 10, 2.2], [s * (7 + o * 3), 18, 2], [s * (2 + o * 4), 21, 1.6]]), GREY, { id: 2, R: 2 });
  f.part(S.ell(0, -3, 12.5, 8), RED, { id: 3, R: 6 });
  f.part(S.ell(0, 3, 10, 3.6), DARK, { id: 4, R: 3 });
  f.part(S.circle(4, -4, 4.8), paint3(W, W, W), { id: 5, R: 3 }); f.stamp(['##', '##'], 5, -4, MM, { id: 6 });
  if (p.mood === 'mad') { f.line(0, -8, 8, -6, K, 7); f.line(0, -9, 8, -7, K, 7); }
  return f;
}
const LASSO = { fly: [lasso({}), lasso({ ph: 1 })], dive: [lasso({ open: 1.7, mood: 'mad' }), lasso({ open: 1.7, ph: 1, mood: 'mad' })], grab: [lasso({ open: -0.2 }), lasso({ open: -0.2, ph: 1 })] };

const OC = { w: 48, h: 44, ax: 23, ay: 42 };
/* MOLE, the prankster: tunnels under you, pops up behind you, giggles */
function mole(p) {
  const f = fr(OC.w, OC.h, OC.ax, OC.ay);
  f.floor = true;
  if (p.mound) {
    f.part(floorCut(S.SU(3, S.ell(0, 0, 14, 5 + p.mound), S.ell(6 - p.mound * 3, 0, 6, 8))), BROWN, { id: 1, R: 5 });
    for (const [x, y] of p.mound > 1 ? [[-10, -9], [5, -12], [12, -7]] : [[-7, -11], [9, -10]]) f.stamp(['##', '#o'], x, y, MM, { id: 2 });
    return f;
  }
  const h = p.h || 0;
  f.part(floorCut(S.box(-10, -20 + h, 10, 2)), PLUM, { id: 1, R: 5 });
  f.part(P4([-9, -19 + h], [9, -19 + h], [1, -39 + h], [-1, -39 + h]), GREY, { id: 2, R: 5 });
  for (let i = 0; i < 4; i++) { const y = -22 - i * 5 + h + (p.ph ? 2 : 0), r = (39 + (y - h)) * 0.42; if (r > 1) f.line(round(-r), y, round(r), y - 2, K, 3); }
  f.part(S.cap(-11, -10 + h, 3, -15, -5 + h, 2.6), PLUM, { id: 4, R: 2 }); f.part(S.cap(11, -10 + h, 3, 15, -5 + h, 2.6), PLUM, { id: 4, R: 2 });
  eyes(f, -2, -16 + h, p.giggle ? 'shut' : 'calm', 6);
  f.stamp(p.giggle ? ['#######', '#wwwww#', '.#rrr#.', '..###..'] : ['#.....#', '.#####.'], 0, -10 + h, MM, { id: 5 });
  f.part(floorCut(S.ell(0, 0, 16, 5)), BROWN, { id: 6, R: 3 });
  return f;
}
const MOLE = { dig: [mole({ mound: 1 }), mole({ mound: 2 })], rise: [mole({ h: 14 })], up: [mole({}), mole({ ph: 1 })], giggle: [mole({ giggle: 1 }), mole({ giggle: 1, h: 2, ph: 1 })] };

const FC = { w: 40, h: 46, ax: 19, ay: 44 };
/* FIXIT, the caretaker: runs from you, mends everyone else */
function fixit(p) {
  const f = fr(FC.w, FC.h, FC.ax, FC.ay), b = p.bob || 0;
  f.part(S.circle(-1, -6, 4.6), DARK, { id: 1, R: 3 }); f.put(-1 + (p.ph ? 2 : 0), -7, W, 1); f.put(-1 - (p.ph ? 2 : 0), -5, W, 1);
  f.part(P4([-9, -12 + b], [8, -12 + b], [9, -24 + b], [-10, -24 + b]), WHITE, { id: 2, R: 4 });
  f.stamp(['.gg.', 'gggg', 'gggg', '.gg.'], -3, -20 + b, MM, { id: 3 });
  f.part(S.ell(1, -29 + b, 8, 5.4), WHITE, { id: 4, R: 4 }); eyes(f, 0, -31 + b, p.mood || 'calm', 5);
  const [hx, hy] = p.hand || [15, -20]; f.part(S.cap(7, -21 + b, 1.8, hx, hy + b, 1.8), GREY, { id: 5, R: 2 });
  f.stamp(['#ww..', '.#ww#', '#www#', 'www#.', '#w#..'], hx - 1, hy - 4 + b, { '#': K, w: 0x10 }, { id: 6 });
  f.line(-4, -35 + b, -5, -37 + b, K, 7);
  return f;
}
const FIXIT = { run: [fixit({}), fixit({ ph: 1, bob: -1 })], flee: [fixit({ mood: 'worry', hand: [12, -33] }), fixit({ mood: 'worry', ph: 1, bob: -1, hand: [12, -35] })], fix: [fixit({ mood: 'shut', hand: [16, -14] }), fixit({ mood: 'shut', hand: [14, -28] })] };

const JC = { w: 72, h: 48, ax: 36, ay: 24 };
/* JET, the ace: one fast pass, then a victory loop he has not earned */
function jet(p) {
  const f = fr(JC.w, JC.h, JC.ax, JC.ay), t = p.tilt || 0, R = q => spin(q, 0, 0, t);
  const fl = p.ph ? 8 : 5; f.part(R(P4([-25, -2], [-25, 3], [-27 - fl, 0.5])), paint3(0x16, 0x27, W, -0.2, 0.8), { id: 1, R: 3 });
  f.part(R(P4([-2, 0], [-12, -9], [-17, -9], [-12, 0])), RED, { id: 2, R: 2 });
  f.part(R(P4([-24, -3], [-29, -12], [-23, -12], [-15, -4])), RED, { id: 3, R: 3 });
  f.part(R(S.SU(2, S.cap(-22, 0, 4.4, 10, 0, 4.4), S.cap(10, 0, 4, 28, 2, 0.6))), WHITE, { id: 4, R: 5 });
  f.part(R(S.ell(10, -3, 7, 3.6)), paint3(0x11, 0x21, W, 0, 0.7), { id: 5, R: 3 });
  f.part(R(P4([4, 1], [-15, 10], [-20, 10], [-10, 1])), RED, { id: 6, R: 3 });
  const e = turn(17, -1, 0, 0, t).map(round); f.stamp(['##', '#w'], e[0], e[1], MM, { id: 7 });
  return f;
}
function pilot(p) {
  const f = fr(JC.w, JC.h, JC.ax, JC.ay);
  f.part(S.I(S.ell(0, -4, 13, 11), (x, y) => y + 4), paint3(0x10, W, W), { id: 1, R: 6 }); for (const x of [-9, -3, 4, 9]) f.line(x, -5, 0, 5, 0x10, 2);
  f.stamp(['.####.', '#yyyy#', '#w##w#', '#wwww#', '.#rr#.', '#rrrr#', p.ph ? '#r##r#' : '.#rr#.', p.ph ? '#....#' : '.#..#.'], -3, 5, MM, { id: 3 });
  return f;
}
const JET = { fly: [jet({}), jet({ ph: 1 })], bank: [jet({ tilt: -22 }), jet({ tilt: -22, ph: 1 })], chute: [pilot({}), pilot({ ph: 1 })] };

const GC = { w: 64, h: 44, ax: 31, ay: 38 };
/* GUNBOAT: rises out of the harbour to lob mortars */
function boat(p) {
  const f = fr(GC.w, GC.h, GC.ax, GC.ay), a = -62 * PI / 180, k = p.kick || 0;
  f.part(S.cap(-10, -18 + k, 3.6, -10 + cos(a) * 13, -18 + k + sin(a) * 13, 3.2), DARK, { id: 1, R: 3 });
  f.part(P4([2, -14], [17, -14], [14, -27], [4, -27]), WHITE, { id: 2, R: 3 }); eyes(f, 7, -24, p.mood || 'calm', 5);
  f.part(S.cap(8, -28, 1, 8, -34, 1), DARK, { id: 3, R: 1 }); f.stamp(['rrr', 'rr.'], 9, -35, MM, { id: 3 });
  f.part(P4([-26, -15], [30, -17], [23, -1], [-20, -1]), GREY, { id: 4, R: 5 });
  f.part(P4([-23, -6], [25, -6], [22, 1], [-20, 1]), RED, { id: 5, R: 3 });
  return f;
}
const BOAT = { float: [boat({}), boat({ mood: 'calm' })], fire: [boat({ kick: 3, mood: 'shut' })] };

module.exports = { WARDEN, WC2, TANK, TC, DOZER, DC, CHOPPER, HC, GNAT, NC, PILLBOX, PC, SENTRY, YC, LASSO, LC2, MOLE, OC, FIXIT, FC, JET, JC, BOAT, GC,
  paint3, GREY, DARK, YELLOW, RED, GREEN, BLUE, TEAL, PLUM, WHITE, BROWN, MM, tape };
if (require.main === module) {
  const { writePNG } = require('./forge');
  const A = module.exports[process.argv[4]], C = module.exports[process.argv[5]];
  const s = sheet(C.w, C.h, C.ax, C.ay, +process.argv[6] || 5, A);
  writePNG(process.argv[2], s.W, s.H, s.px.map(c => c < 0 ? 0x0C : c), +process.argv[3] || 2);
  console.log(process.argv[4], s.frames.length, 'frames', s.W, s.H, 'clipped:', s.frames.map((f, i) => f.clipped ? i : '').filter(x => x !== ''));
}
