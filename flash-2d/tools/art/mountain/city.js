// Cosmic City burning on its island, very far off: a low, dense skyline some 640 px across with The Tower standing out of the middle of it.
// Its ends run out into low rock, a few lone ruins and surf, so it reads as an island when an end comes into view.
// Painted small and close to the colours of the burning horizon behind it: two tones of building, haze at its foot, fires of a pixel or two.
import { Bmp, R, md, rng, smooth, hash, plume, flame, vstack, noise1, fbm1 } from './kit.js';

// picture W x H, waterline at row WL, The Tower's axis at TX; the fire and smoke frames are W x FH and drawn OY above it
export const CITY = { W: 672, H: 60, WL: 48, TX: 336, FH: 80, OY: 20 };
const BACK = md('422'), FRONT = md('322'), EDGE = md('532'), FOOT = md('533'), ROCK = md('312');
const GOLD = R('432 543 654'), BLUE = R('213 224 335');
const SMOKE = R('201 211 311'), FIRE = R('510 720 740 760 774');

/** One building: w 1..3 wide. Landmarks get a lit edge. */
function building(b, r, x, w, top, base, col, edge = 0) {
  const k = r();
  for (let i = 0; i < w; i++) { const cut = w >= 2 && k < 0.25 ? (k < 0.12 ? i : w - 1 - i) : k > 0.86 && w >= 2 ? Math.floor(r() * 3) : 0; b.rect(x + i, top + cut, 1, base - top - cut, edge && i === 0 ? edge : col); }
  if (k > 0.3 && k < 0.55) b.vline(x + (w >> 1), top - 1 - Math.floor(r() * 2), top - 1, col);        // mast
  else if (k >= 0.55 && k < 0.68 && w === 3) b.px(x + 1, top - 1, col);                                // stepped top
}
function row(b, r, x0, x1, base, hFn, col, gapFn) {
  for (let x = x0; x < x1;) { if (r() < gapFn(x)) { x += 1 + Math.floor(r() * 3); continue; } const w = 1 + Math.floor(r() * 2.6), h = hFn(x + w / 2) * (0.45 + 0.7 * r()); if (h >= 1.5) building(b, r, x, w, base - Math.round(h), base, col); x += w + (r() < 0.2 ? 1 : 0); }
}

function tower(b) {
  const { TX, WL } = CITY, G = GOLD;
  // shaft: narrow neck (row 15) flaring to its widest at row 31, then tapering to a point between the peaks
  const hw = y => (y < 31 ? 1 + Math.pow((y - 15) / 16, 1.5) * 4.4 : 5.4 * Math.pow(Math.max(0, 1 - (y - 31) / 16), 0.85));
  const span = (y, w, fn) => { for (let x = Math.ceil(TX - w); x <= Math.floor(TX + w); x++) b.px(x, y, fn((x - TX) / Math.max(1, w), x)); };
  for (let y = 15; y <= WL - 3; y++) span(y, hw(y), u => (u < -0.45 ? G[2] : u < 0.5 ? G[1] : G[0]));
  for (let y = 21; y <= 43; y += 3) b.pxOn(TX + 1, y, G[0]);
  b.px(TX + 1, 19, md('211'));
  // saucer (rim rows 8-9), neck and collar
  span(7, 6.5, () => md('432'));
  span(8, 8, (u, x) => (x % 3 === 0 ? G[1] : G[2])); span(9, 8, (u, x) => (x % 3 === 1 ? G[0] : G[1]));
  span(10, 5, u => (u < -0.2 ? G[1] : G[0])); span(11, 2.5, u => (u < 0 ? G[2] : G[0])); span(12, 1, u => (u < 0 ? G[2] : G[1])); span(13, 1, u => (u < 0 ? G[2] : G[1]));
  span(14, 2.5, u => (u < -0.3 ? G[2] : u < 0.4 ? G[1] : G[0]));
  // the two blue peaks at its foot
  const peak = (ax, ay, xl, xr, by, seed) => { for (let y = ay; y <= by; y++) { const t = (y - ay) / (by - ay), l = ax + (xl - ax) * t, rr = ax + (xr - ax) * t, rd = ax + (xr - ax) * 0.3 * t + Math.round(Math.sin(y * 1.1 + seed) * 0.6 * t);
      for (let x = Math.ceil(l); x <= Math.floor(rr); x++) b.px(x, y, x <= rd ? (x - l < 1.1 ? BLUE[2] : BLUE[1]) : BLUE[0]); } };
  peak(TX - 9, 29, TX - 20, TX - 1, WL - 2, 1); peak(TX + 9, 27, TX + 1, TX + 22, WL - 2, 2);
}

export function makeCity() {
  const { W, H, WL, TX } = CITY, b = new Bmp(W, H), r = rng(2027), X0 = 16, X1 = W - 16;
  // districts differ all the way along; the ends thin out into ruins
  const lump = fbm1(71, 1024, 12, 3), gap = noise1(72, 1024, 18), dist = x => Math.abs(x - TX), taper = x => smooth((x - X0 - 8) / 80) * smooth((X1 - 8 - x) / 80);
  const env = x => { const open = gap(x + 300) > 0.76 && dist(x) > 30 ? 0.3 : 1; return (0.5 + 0.5 * lump(x) + 0.35 * Math.max(0, 1 - dist(x) / 120)) * open * (0.15 + 0.85 * taper(x)); };
  const sparse = k => x => k + 0.75 * (1 - taper(x));
  row(b, r, X0 + 10, X1 - 10, WL - 2, x => 3 + 9 * env(x), BACK, sparse(0.03));
  for (const [x, h] of [[306, 17], [316, 13], [360, 18], [372, 14], [262, 15], [414, 16], [196, 17], [226, 12], [140, 14], [92, 11], [470, 18], [492, 13], [546, 15], [588, 12], [60, 8], [622, 9]]) building(b, r, x, 2 + (r() < 0.5 ? 1 : 0), WL - 2 - h, WL - 2, BACK, EDGE);
  tower(b);
  row(b, r, X0 + 4, X1 - 4, WL - 1, x => (2 + 5.5 * env(x + 40)) * (dist(x) < 18 ? 0.6 : 1), FRONT, sparse(0.1));
  // fires: all along, a few larger near The Tower; each sits on top of whatever is there
  const fires = [];
  for (let x = X0 + 14; x < X1 - 12; x += 13 + Math.floor(r() * 20)) { if (dist(x) < 11) continue; const sz = dist(x) < 80 ? 0.9 + r() * 0.5 : 0.4 + r() * 0.5; let y = 26; while (y < WL - 2 && !b.get(x, y)) y++; fires.push([x, y, +sz.toFixed(2)]); }
  for (const [x, y] of fires) b.px(x, y, md('631'));
  // haze lies along its foot; under that the low rock of the shore, running out past the last ruins, and surf
  for (let x = 0; x < W; x++) for (const y of [WL - 2, WL - 1]) { const c = b.get(x, y); if (c === BACK || c === FRONT) b.px(x, y, y === WL - 1 || hash(x >> 1, 4, 7) < 0.6 ? FOOT : c); }
  const n = noise1(9, 1024, 160), land = x => x >= X0 && x < X1;
  for (let x = 0; x < W; x++) { const e = Math.min(1, (x - X0) / 14, (X1 - x) / 14), far = x < X0 || x >= X1, lone = (x > 3 && x < 8) || (x > W - 10 && x < W - 5);
    const h = far ? (lone ? 1 : 0) : Math.max(1, Math.round((1 + 1.4 * n(x * 2)) * Math.min(1, 0.4 + e)));
    for (let j = 0; j < h; j++) b.px(x, WL - 1 - j, j === h - 1 && hash(x >> 1, 0, 3) < 0.5 ? FRONT : ROCK);
    if (land(x) || lone) b.px(x, WL, md(hash(x >> 1, 1, 2) < 0.4 ? '544' : '433')); }
  for (const [x0, len, dy] of [[52, 12, 3], [214, 7, 4], [296, 16, 3], [404, 6, 3], [470, 11, 4], [600, 14, 3], [640, 5, 2], [150, 5, 4]]) for (let i = 0; i < len; i++) { b.px(x0 + i, WL + dy, i % 5 === 4 ? FRONT : ROCK); if (len > 8 && i > 2 && i < len - 3) b.px(x0 + i, WL + dy - 1, ROCK); if (hash(i, x0, 5) < 0.4) b.px(x0 + i, WL + dy + 1, md('433')); }
  // a short broken reflection
  for (let k = 1; k <= 6; k++) { const sy = WL - 1 - Math.floor((k - 1) / 0.22);
    for (let x = 0; x < W; x++) { if (b.get(x, WL + k) || !b.get(x, sy)) continue; if (hash(x >> 1, k, 5) > 0.66 - k * 0.07) continue; b.px(x, WL + k, md('112')); } }
  return { bmp: b, fires };
}

export function makeCityFx({ fires }) {
  const { W, FH, OY, TX, WL } = CITY, frames = [];
  for (let f = 0; f < 8; f++) { const b = new Bmp(W, FH), sx = TX - 1, sy = OY + 1, ph = f / 8 * Math.PI * 2;
    // The Tower's plume, leaning away to the left
    plume(b, f, 8, { N: 24, twin: 0.4, ramp: SMOKE, opts: { amp: 0.9, soft: 0 },
      path: s => [sx - 2 - 92 * Math.pow(s, 1.08) + Math.sin(s * 19 + 1) * 1, sy - 8 * (1 - Math.exp(-5 * s)) - 4 * s + Math.sin(s * 26 + 2) * 1.1 * Math.min(1, s * 4)],
      rad: s => (1.4 + 4 * Math.pow(s, 0.55)) * (0.82 + 0.25 * Math.sin(s * 44 + 0.6)) * (1 - 0.55 * smooth((s - 0.55) / 0.45)), tone: s => 0.5 + 2 * s, alpha: s => (s > 0.93 ? 0 : 1) });
    // hair-thin smoke from every fire
    fires.forEach(([fx, fy, sz], i) => { const len = Math.round((5 + 8 * hash(i, 1, 9)) * (0.6 + sz * 0.5)), lean = 0.35 + 0.6 * hash(i, 2, 9);
      for (let j = 0; j < len; j++) { if (j > len * 0.6 && (j + f) % 3 === 0) continue; b.px(Math.round(fx - 1 - j * lean + Math.sin(j * 0.8 - ph + i) * 0.7), OY + fy - 2 - j, j < len * 0.5 ? SMOKE[1] : SMOKE[2]); } });
    flame(b, TX, OY + 7, 7.5, 8, f, 8, 31, { ramp: FIRE }); flame(b, TX - 4, OY + 7, 3, 6, f, 8, 32, { lean: -0.25, ramp: FIRE }); flame(b, TX + 4, OY + 7, 3, 6, f, 8, 33, { lean: 0.12, ramp: FIRE });
    fires.forEach(([fx, fy, sz], i) => flame(b, fx, OY + fy - 1, 0.7 + 0.9 * sz, 1.4 + 1.8 * sz, f, 8, 60 + i, { ramp: FIRE, cut: 0.3 }));
    // firelight on the water: a stroke or two under each fire, a short path under The Tower
    for (let k = 2; k <= 9; k++) for (let x = TX - 3; x <= TX + 3; x += 2) if (hash(x, k, 70 + f) < 0.3 - Math.abs(x - TX) * 0.04) b.rect(x, OY + WL + k, 2, 1, md(k < 5 ? '742' : '631'));
    fires.forEach(([fx], i) => { for (let k = 1; k <= 3; k++) if (hash(fx, k, 80 + f) < 0.4) b.px(fx + ((k + f + i) % 3) - 1, OY + WL + k, md(k < 3 ? '631' : '521')); });
    frames.push(b); }
  return vstack(frames);
}
