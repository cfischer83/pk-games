// The land before the fire: the same crags and the same forest hills as in Level 2 (same skylines, same blocks of rock, same ridges),
// but the rock is clean and sunlit with grass on every step, and the hills are thick with trees.
import { Bmp, R, md, rng, clamp, hash, mod, fbm1, noise1, noise2 } from '../mountain/kit.js';
import { craggy, cliffs } from '../mountain/land.js';

// foliage for one row of hills: [shade, body, lit]. A crown is a few overlapping balls, each lit from the upper left, with leaf dabs breaking up the flat tones
const disc = (b, r, cx, cy, rx, ry, P, W) => { for (const ox of W ? [0, -W, W] : [0]) { const X = cx + ox; if (X + rx < -1 || X - rx > b.w) continue;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(X - rx); x <= Math.ceil(X + rx); x++) { const u = (x - X) / rx, v = (y - cy) / ry, q = u * u + v * v; if (q > 1) continue; const l = -u * 0.55 - v * 0.8; b.px(x, y, l > 0.38 ? P[2] : l < -0.42 ? P[0] : P[1]); } }
  if (rx >= 3.5) for (let i = 0, n = Math.round(rx * ry / 5); i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.8, x = Math.round(cx + Math.cos(a) * d * rx), y = Math.round(cy + Math.sin(a) * d * ry), l = -Math.cos(a) * d * 0.55 - Math.sin(a) * d * 0.8, c = l > 0 ? P[2] : P[0];
    for (const ox of W ? [0, -W, W] : [0]) for (const [i2, j2] of [[0, 0], [1, 0], [l > 0 ? 0 : 1, 1]]) if (b.get(x + ox + i2, y + j2) === P[1]) b.px(x + ox + i2, y + j2, c); } };
/** A broad-leaved tree: a stub of trunk and a crown of a few overlapping lit balls. Stands on (x, y); rad = size of its crown. */
export function broadleaf(b, r, x, y, rad, P, wood, W = 0) {
  const th = Math.max(1, Math.round(rad * (0.25 + 0.3 * r()))), cy = y - th - rad * 0.62;
  for (const ox of W ? [0, -W, W] : [0]) for (let j = 0; j <= th; j++) { b.px(x + ox, y - j, wood); if (rad >= 6) b.px(x + ox + 1, y - j, wood); }
  const s = r() < 0.5 ? -1 : 1;
  disc(b, r, x + s * rad * 0.75, cy + rad * 0.3, rad * 0.72, rad * 0.62, P, W); disc(b, r, x - s * rad * 0.7, cy + rad * 0.15, rad * 0.8, rad * 0.68, P, W);
  disc(b, r, x + (r() - 0.5) * rad * 0.5, cy - rad * 0.2, rad, rad * 0.86, P, W); if (rad >= 3) disc(b, r, x - s * rad * 0.35, cy - rad * 0.75, rad * 0.62, rad * 0.55, P, W);
}
/** A conifer: a pointed stack of tiers, lit on the left. */
export function conifer(b, r, x, y, h, P, wood, W = 0) {
  for (const ox of W ? [0, -W, W] : [0]) { const X = x + ox; b.px(X, y, wood); if (h > 9) b.px(X, y - 1, wood);
    for (let j = 0; j < h; j++) { const t = j / h, tier = (j % 3) / 3, hw = Math.max(0, Math.round((t * 0.42 + tier * 0.12) * h * 0.72)); for (let i = -hw; i <= hw; i++) b.px(X + i, y - h - 1 + j + 1, i < -hw * 0.2 ? (j % 3 === 2 ? P[1] : P[2]) : i > hw * 0.45 || j % 3 === 2 ? P[0] : P[1]); } }
}
/** A palm: a thin leaning trunk and a star of drooping fronds. */
export function palmTree(b, r, x, y, h, P, wood, W = 0) {
  const lean = (r() - 0.5) * 0.7;
  for (const ox of W ? [0, -W, W] : [0]) { let tx = x + ox; for (let j = 0; j <= h; j++) { tx = Math.round(x + ox + lean * j * j / h); b.px(tx, y - j, wood); }
    const ty = y - h, L = Math.max(3, Math.round(h * 0.5));
    for (const [dx, dy, drop, c] of [[-1, -0.5, 0.1, 2], [1, -0.5, 0.1, 1], [-1, -0.05, 0.13, 1], [1, -0.05, 0.13, 0], [-0.5, -0.9, 0.06, 2], [0.5, -0.9, 0.06, 2]]) for (let i = 1; i <= L; i++) { const X = tx + Math.round(dx * i), Y = ty + Math.round(dy * i + drop * i * i); b.px(X, Y, P[c]); if (i > 1 && i < L && L > 4) b.px(X, Y + 1, P[Math.max(0, c - 1)]); }
    b.px(tx, ty, P[1]); b.px(tx, ty - 1, P[2]); }
}

// ------------------------------------------------------------------ the crags
// pale pink-lavender rock in clear daylight; grass and trees wherever a step will hold them
const ROCK = R('323 434 445 545 656 767'), ROCKF = R('323 334 434 445 545 656');
const TURF = R('132 142 253 364'), LEAF = [md('132'), md('142'), md('253')], LEAFD = [md('021'), md('132'), md('142')];

/** How deep the grass lies on each column of a skyline: thick on the flats, thin on the slopes, none on the cliffs. */
function turf(h, W, seed, lo, hi) {
  const n = noise1(seed, W, 40), c = new Float32Array(W);
  for (let x = 0; x < W; x++) { const s = Math.abs(h[mod(x + 3, W)] - h[mod(x - 3, W)]); c[x] = s <= 2.5 ? lo + (hi - lo) * n(x) : s <= 9 ? Math.max(1, lo * 0.5 + (hi - lo) * 0.25 * n(x)) : hash(x >> 1, 0, seed) < 0.35 ? 1 : 0;
    if (c[x] >= 2 && hash(x, 1, seed) < 0.3) c[x] += 1 + (hash(x, 2, seed) < 0.3 ? 1 : 0); }
  return c;
}
const grass = (c, h) => (x, y) => { const d = Math.floor(y - h[x]), t = Math.round(c[x]); return d >= t ? 0 : d === 0 ? TURF[3] : d < t - 1 || t < 3 ? TURF[2] : TURF[1]; };
/** Little trees along the flat steps of a skyline. */
function treesOn(b, h, r, P, wood, big = 0) {
  const W = b.w; let run = 0;
  for (let x = 0; x < W + 40; x++) { const a = h[mod(x, W)], n = h[mod(x + 1, W)];
    if (Math.abs(a - n) < 0.7) { run++; continue; }
    if (run >= 5) { const x0 = x - run, y = Math.round(h[mod(x0 + 1, W)]); for (let i = 2; i < run - 1; i += 3 + Math.floor(r() * 6)) { if (r() > 0.75) continue; const k = r(), X = mod(x0 + i, W);
      if (k < 0.24) conifer(b, r, X, y - 1, 5 + Math.floor(r() * 4) + big, P, wood, W); else broadleaf(b, r, X, y - 1, 1.6 + r() * 1.5 + big * 0.5, P, wood, W); } }
    run = 0; }
}

export function makeMid() {
  const W = 1024, H = 200, b = new Bmp(W, H), r = rng(808);
  // the very skylines of Level 2: a few tall crags with long low ground between them
  const backPeaks = [[150, 16, 2.3], [188, 56, 1.8], [118, 78, 1.5], [560, 30, 2.3], [592, 66, 1.7], [884, 58, 1.8], [912, 24, 2.4], [944, 80, 1.5]].map(([x, y, steep]) => ({ x, y, steep }));
  const frontPeaks = [[30, 100, 0.5], [120, 88, 0.7], [226, 92, 0.6], [330, 98, 0.5], [424, 90, 0.6], [520, 96, 0.5], [610, 86, 0.7], [706, 100, 0.5], [800, 92, 0.6], [900, 88, 0.7], [984, 96, 0.5]].map(([x, y, steep]) => ({ x, y, steep }));
  const hb = craggy(r, W, backPeaks, 122), hf = craggy(r, W, frontPeaks, 116), q = rng(4411);
  const deep = md('132'), mist = (x, y, c) => (y > 176 ? deep : c);
  cliffs(b, hb, { seed: 50, ramp: ROCK, base: 3.1, contrast: 0.8, cell: [15, 12], jitter: 0.8, cracks: 0.5, min: 1, max: 4, rim: 5, crackDrop: 1, crackMin: 1, haze: (y, d) => -Math.min(0.5, d / 220), fade: mist, snow: grass(turf(hb, W, 31, 2, 4), hb) });
  treesOn(b, hb, q, LEAF, md('323'));
  // the low ground in front: green bluffs, the rock showing only where they are steep
  cliffs(b, hf, { seed: 60, ramp: ROCKF, base: 2.6, contrast: 0.8, cell: [19, 14], jitter: 0.9, cracks: 0.62, min: 1, max: 4, rim: 5, crackDrop: 1, crackMin: 0, haze: (y, d) => -Math.min(0.8, d / 120), fade: mist, snow: grass(turf(hf, W, 37, 4, 9), hf) });
  treesOn(b, hf, q, LEAFD, md('213'), 1);
  // ledges inside the faces: a lip of turf, a bush or a tree on some, creepers hanging from others
  const ridge = x => Math.min(hb[mod(x, W)], hf[mod(x, W)]), rock = c => ROCK.includes(c) || ROCKF.includes(c);
  for (let i = 0; i < 46; i++) { const x0 = Math.floor(q() * W), len = 6 + Math.floor(q() * 14), y = Math.floor(ridge(x0) + 8 + q() * 70); if (y > 150) continue; let ok = true; for (let k = -2; k <= len + 2; k++) if (ridge(x0 + k) > y - 6 || !rock(b.get(mod(x0 + k, W), y))) ok = false; if (!ok) continue;
    for (let k = 0; k < len; k++) { const xx = mod(x0 + k, W); b.px(xx, y, TURF[k < len * 0.6 ? 3 : 2]); if (k > 0 && k < len - 1) b.px(xx, y + 1, hash(xx, y, 3) < 0.6 ? TURF[1] : TURF[2]); if (hash(xx, y, 4) < 0.22) { const n = 2 + Math.floor(hash(xx, y, 5) * 5); for (let j = 2; j < 2 + n; j++) if (rock(b.get(xx, y + j))) b.px(xx, y + j, TURF[j % 3 === 0 ? 2 : 1]); } }
    if (q() < 0.55) { const X = mod(x0 + 2 + Math.floor(q() * (len - 3)), W); if (q() < 0.3) conifer(b, q, X, y - 1, 5 + Math.floor(q() * 3), LEAF, md('323'), W); else broadleaf(b, q, X, y - 1, 1.6 + q() * 1.2, LEAF, md('323'), W); } }
  return { bmp: b };
}

// ------------------------------------------------------------------ the forest hills
// per row, back to front: [shade, body, lit], the ground under the trees, open grass, trunks
const FAR = { leaf: ['143 254 365', '143 253 364', '132 143 254', '132 142 253', '021 132 143', '021 131 142'].map(R), ground: R('143 143 132 132 021 021'), grass: R('475 364 364 253 253 142'), lip: R('575 475 475 364 364 253'), wood: R('143 132 132 021 021 011'), palm: R('254 143 143 132 132 021'),
  bloom: ['545 756 767', '545 756 767', '534 745 767', '534 745 756', '423 634 756', '423 634 745'].map(R) };
const NEAR = { leaf: ['132 142 253', '021 131 142', '021 131 142', '020 031 131', '010 021 031', '010 020 031'].map(R), ground: R('131 021 021 020 010 010'), grass: R('364 253 253 142 142 131'), lip: R('475 364 364 253 253 142'), wood: R('321 210 210 100 100 100'), palm: R('432 321 321 210 210 210'),
  bloom: ['534 745 767', '423 634 756', '423 634 756', '412 623 745', '412 623 745', '301 512 634'].map(R) };
const SPECK = [md('777'), md('756'), md('774')];
/** Wooded hills, one ridge behind another (the ridges of Level 2's burnt hills), each crowded with trees that stand out against the paler ridge behind; here and there a glade. */
export function makeForest(kind) {
  const near = kind === 'near', W = near ? 1024 : 768, H = near ? 130 : 150, b = new Bmp(W, H), r = rng(near ? 91 : 57), T = near ? NEAR : FAR, rows = 6;
  const hill = fbm1(near ? 3 : 8, W, near ? 4 : 5, 3), lump = fbm1(near ? 5 : 6, W, 22, 2), patch = noise2(near ? 21 : 22, W, 64, 11);
  const top = near ? 22 : 18, amp = near ? 13 : 11; let yoff = 0;
  for (let k = 0; k < rows; k++) { const g = k / (rows - 1), line = x => top + hill(x + k * 61) * amp * (1 - g * 0.45) + lump(x + k * 97) * (1.5 + g * 1.5) + yoff, th = (near ? 9 : 7) + k * (near ? 5 : 4);
    const open = (x, d) => patch(x + d * 1.5, k * 37 + d * (near ? 1.1 : 1.6)) > 0.66;
    // the ground of this ridge: dark under the trees, bright grass in the glades
    for (let x = 0; x < W; x++) { const y0 = Math.round(line(x)); for (let y = Math.max(0, y0); y < H; y++) { const d = y - y0, o = open(x, d); b.d[y * W + x] = o ? (d === 0 || !open(x, d - 1) ? T.lip[k] : T.grass[k]) : T.ground[k]; } }
    for (let i = 0; i < (near ? 90 : 60); i++) { const x = Math.floor(r() * W), y = Math.round(line(x)) + 1 + Math.floor(r() * th); if (y < H && b.get(x, y) === T.grass[k]) b.px(x, y, SPECK[Math.floor(r() * 3)]); }
    // its trees: crowded along the crest and down the slope, bigger in the nearer rows; palms at the edge of the glades, a few conifers, now and then one in blossom
    const rad = (near ? 4.4 : 2.7) + k * (near ? 1.15 : 0.62), trees = [];
    for (let x = r() * rad; x < W; x += rad * (0.42 + r() * 0.5)) { const xi = Math.round(x), d = Math.floor(r() * r() * th * 0.85), o = open(xi, d + 1), edge = !o && (open(xi - rad * 2.2, d) || open(xi + rad * 2.2, d)); if (o && r() < 0.93) continue; trees.push([Math.round(line(xi)) + 1 + d, xi, o, edge]); }
    trees.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    for (const [y, xi, o, edge] of trees) { const rr = rng(1 + xi * 7 + k * 131 + y * 977), kd = rr(), sz = rad * (0.75 + rr() * 0.6);
      if (o || (edge && kd < 0.3) || kd < 0.04) palmTree(b, rr, xi, y, Math.round(sz * 2 + 4), T.leaf[k], T.palm[k], W);
      else if (kd < 0.15) conifer(b, rr, xi, y, Math.round(sz * 2.6 + 3), T.leaf[k], T.wood[k], W);
      else broadleaf(b, rr, xi, y, sz, kd > 0.985 ? T.bloom[k] : T.leaf[k], T.wood[k], W); }
    yoff += th;
  }
  return { bmp: b, below: T.ground[rows - 1] };
}
