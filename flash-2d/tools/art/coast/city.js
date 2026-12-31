// Cosmic City whole, on its island, very far off: the same low skyline some 640 px across as in Level 2, with The Tower standing out of the
// middle of it, but every building in one piece and catching the sun. Its ends run out into low green points, a beach and surf.
// Painted small and in the blues of distance: two tones of building with sunlit edges, gold for The Tower, glints of a pixel or two.
import { Bmp, R, md, rng, smooth, hash, vstack, noise1, fbm1 } from '../mountain/kit.js';
import { CITY } from '../mountain/city.js';
export { CITY };      // picture W x H, waterline at row WL, The Tower's axis at TX (the same numbers as the burning one)

// far row: [sunlit side, face, shaded side]; near row a step deeper; a few buildings of white stone among the glass
const BACK = R('567 346 235'), FRONT = R('457 235 124'), STONE = R('777 667 456'), WHITE = md('777'), SKYLIT = md('677');
const GOLD = R('542 653 764 775'), BLUE = R('125 236 347 467'), GREEN = R('132 142 253'), SAND = md('765');
export const FX_FRAMES = 8;

/** One whole building, w 1..5 wide: its left side takes the sun, its right is in shade; its top is flat, pointed, stepped, sloped or domed, some with a spire. Returns where it could glint. */
function building(b, r, x, w, top, base, [lit, face, dark]) {
  const k = r(), slope = w >= 2 && k < 0.16, point = w >= 3 && k >= 0.16 && k < 0.34, dome = w >= 4 && k >= 0.34 && k < 0.44, mid = x + ((w - 1) >> 1);
  for (let i = 0; i < w; i++) { const e = Math.min(i, w - 1 - i), cut = slope ? (k < 0.08 ? i : w - 1 - i) : point ? Math.max(0, ((w - 1) >> 1) - e) * (w > 3 ? 1 : 2) : dome && e === 0 ? 1 : 0;
    b.rect(x + i, top + cut, 1, base - top - cut, w >= 2 && i === 0 ? lit : w >= 3 && i === w - 1 ? dark : face); }
  if (k >= 0.44 && k < 0.66) b.vline(mid, top - 1 - Math.floor(r() * 3), top - 1, w === 1 ? face : lit);                                           // spire
  else if (k >= 0.66 && k < 0.84 && w >= 3) { b.rect(x + 1, top - 2, w - 2, 2, face); b.px(x + 1, top - 2, lit); if (w >= 4 && r() < 0.5) b.px(mid, top - 3, lit); }   // stepped top
  if (point && w % 2 === 0) b.px(mid + 1, top, face);
  return [x, top + (slope && k >= 0.08 ? w - 1 : point ? ((w - 1) >> 1) * (w > 3 ? 1 : 2) : dome ? 1 : 0) + 1];
}
function row(b, r, x0, x1, base, hFn, pal, gapFn, wide, glints, alt = null) {
  for (let x = x0; x < x1;) { if (r() < gapFn(x)) { x += 1 + Math.floor(r() * 3); continue; } const w = 1 + Math.floor(r() * wide), h = hFn(x + w / 2) * (0.5 + 0.65 * r());
    if (h >= 1.5) { const g = building(b, r, x, w, base - Math.round(h), base, alt && w >= 2 && r() < 0.16 ? alt : pal); if (w >= 2 && r() < 0.16) glints.push(g); } x += w + (r() < 0.3 ? 1 : 0); }
}

/** The Tower, unharmed: the gold shaft between its two blue peaks, the saucer, and the mast with its light on top. */
function tower(b) {
  const { TX, WL } = CITY, G = GOLD;
  // shaft: narrow neck (row 15) flaring to its widest at row 31, then tapering to a point between the peaks
  const hw = y => (y < 31 ? 1 + Math.pow((y - 15) / 16, 1.5) * 4.4 : 5.4 * Math.pow(Math.max(0, 1 - (y - 31) / 16), 0.85));
  const span = (y, w, fn) => { for (let x = Math.ceil(TX - w); x <= Math.floor(TX + w); x++) b.px(x, y, fn((x - TX) / Math.max(1, w), x)); };
  for (let y = 15; y <= WL - 3; y++) span(y, hw(y), u => (u < -0.45 ? G[3] : u < 0.5 ? G[2] : G[1]));
  for (let y = 21; y <= 43; y += 3) b.pxOn(TX + 1, y, G[0]);
  // the mast and the dome over the saucer
  b.vline(TX, 1, 5, G[2]); b.px(TX, 0, WHITE); b.px(TX - 1, 3, G[1]); b.px(TX + 1, 3, G[1]);
  span(5, 1.5, u => (u < 0 ? G[3] : G[1])); span(6, 3.5, u => (u < -0.3 ? G[3] : u < 0.4 ? G[2] : G[1]));
  // saucer (rim rows 8-9), neck and collar
  span(7, 6.5, u => (u < -0.4 ? G[3] : G[2]));
  span(8, 8, (u, x) => (u < -0.7 ? WHITE : x % 3 === 0 ? G[2] : G[3])); span(9, 8, (u, x) => (x % 3 === 1 ? G[0] : G[1]));
  span(10, 5, u => (u < -0.2 ? G[2] : G[1])); span(11, 2.5, u => (u < 0 ? G[3] : G[1])); span(12, 1, u => (u < 0 ? G[3] : G[2])); span(13, 1, u => (u < 0 ? G[3] : G[2]));
  span(14, 2.5, u => (u < -0.3 ? G[3] : u < 0.4 ? G[2] : G[1]));
  // the two blue peaks at its foot, glassy: the left faces bright with sky
  const peak = (ax, ay, xl, xr, by, seed) => { for (let y = ay; y <= by; y++) { const t = (y - ay) / (by - ay), l = ax + (xl - ax) * t, rr = ax + (xr - ax) * t, rd = ax + (xr - ax) * 0.3 * t + Math.round(Math.sin(y * 1.1 + seed) * 0.6 * t);
      for (let x = Math.ceil(l); x <= Math.floor(rr); x++) b.px(x, y, x <= rd ? (x - l < 1.1 ? BLUE[3] : BLUE[2]) : BLUE[1]); } };
  peak(TX - 9, 29, TX - 20, TX - 1, WL - 2, 1); peak(TX + 9, 27, TX + 1, TX + 22, WL - 2, 2);
}

export function makeCity() {
  const { W, H, WL, TX } = CITY, b = new Bmp(W, H), r = rng(2027), X0 = 16, X1 = W - 16, glints = [];
  // districts differ all the way along (the same lie of the land as the burning city); the ends thin out into parkland
  const lump = fbm1(71, 1024, 12, 3), gap = noise1(72, 1024, 18), dist = x => Math.abs(x - TX), taper = x => smooth((x - X0 - 8) / 80) * smooth((X1 - 8 - x) / 80);
  const env = x => { const open = gap(x + 300) > 0.76 && dist(x) > 30 ? 0.5 : 1; return (0.5 + 0.5 * lump(x) + 0.35 * Math.max(0, 1 - dist(x) / 120)) * open * (0.15 + 0.85 * taper(x)); };
  const sparse = k => x => k + 0.75 * (1 - taper(x));
  row(b, r, X0 + 10, X1 - 10, WL - 2, x => 4 + 10 * env(x), BACK, sparse(0.02), 4.4, glints);
  // the tall ones, where they always stood: slim towers with a mast
  for (const [x, h] of [[306, 18], [316, 14], [360, 20], [372, 15], [262, 17], [414, 17], [196, 19], [226, 13], [140, 15], [92, 12], [470, 20], [492, 14], [546, 16], [588, 13], [60, 9], [622, 10]]) { const w = 3 + (r() < 0.4 ? 1 : 0), top = WL - 2 - h, P = r() < 0.3 ? STONE : BACK;
    for (let i = 0; i < w; i++) { const e = Math.min(i, w - 1 - i); b.rect(x + i, top + (e === 0 ? 2 : 0), 1, h - (e === 0 ? 2 : 0), i === 0 ? SKYLIT : i === w - 1 ? P[2] : P[1]); }
    const m = 2 + Math.floor(r() * 3); b.vline(x + 1, top - m, top - 1, P[1]); glints.push([x, top + 3 + Math.floor(r() * 3)], [x + 1, top - m]); }
  tower(b);
  row(b, r, X0 + 4, X1 - 4, WL - 1, x => (2.5 + 6 * env(x + 40)) * (dist(x) < 18 ? 0.6 : 1), FRONT, sparse(0.06), 3.6, glints, STONE);
  // windows that catch the sun
  for (let i = 0; i < 90; i++) { const x = X0 + 20 + Math.floor(r() * (X1 - X0 - 40)), y = WL - 4 - Math.floor(r() * 9); if (dist(x) < 24) continue; const c = b.get(x, y); if (c === FRONT[1] || c === BACK[1]) b.px(x, y, c === FRONT[1] ? FRONT[0] : BACK[0]); }
  // the shore: grass and trees at the foot of the buildings, running out past the last of them as low green points; a line of sand; surf
  const n = noise1(9, 1024, 160), land = x => x >= X0 && x < X1;
  for (let x = 0; x < W; x++) { const e = Math.min(1, (x - X0) / 14, (X1 - x) / 14), far = x < X0 || x >= X1, lone = (x > 2 && x < 9) || (x > W - 11 && x < W - 4);
    const h = far ? (lone ? 1 : 0) : Math.max(1, Math.round((1 + 1.6 * n(x * 2)) * Math.min(1, 0.4 + e) + (1 - taper(x)) * 1.2 * hash(x >> 2, 3, 5)));
    for (let j = 0; j < h; j++) b.px(x, WL - 1 - j, j === h - 1 ? GREEN[hash(x >> 1, 0, 3) < 0.5 ? 2 : 1] : GREEN[j === 0 ? 0 : 1]);
    if (land(x) || lone) b.px(x, WL, hash(x >> 1, 1, 2) < 0.3 ? WHITE : SAND); }
  // trees in the parks at each end, and one on each of the lone rocks
  for (let x = X0 + 3; x < X1 - 3; x += 2 + Math.floor(r() * 5)) { const t = 1 - taper(x); if (r() > t * 0.9) continue; let y = WL - 2; while (y > WL - 6 && GREEN.includes(b.get(x, y))) y--; if (b.get(x, y) && !GREEN.includes(b.get(x, y))) continue;
    b.px(x, y, GREEN[1]); b.px(x, y - 1, GREEN[2]); b.px(x - 1, y - 1, GREEN[2]); b.px(x + 1, y - 1, GREEN[1]); if (r() < 0.5) b.px(x, y - 2, GREEN[2]); }
  for (const x of [5, W - 8]) { b.px(x, WL - 2, md('432')); b.px(x, WL - 3, md('432')); for (const [dx, dy] of [[-1, -4], [0, -4], [1, -4], [-2, -3], [2, -3]]) b.px(x + dx, WL + dy, GREEN[dy === -4 ? 2 : 1]); }
  // sandbars and rocks off the shore
  for (const [x0, len, dy] of [[52, 12, 3], [214, 7, 4], [296, 16, 3], [404, 6, 3], [470, 11, 4], [600, 14, 3], [640, 5, 2], [150, 5, 4]]) for (let i = 0; i < len; i++) { b.px(x0 + i, WL + dy, i % 5 === 4 ? WHITE : SAND); if (len > 8 && i > 2 && i < len - 3) b.px(x0 + i, WL + dy - 1, GREEN[hash(i, x0, 4) < 0.5 ? 2 : 1]); if (hash(i, x0, 5) < 0.4) b.px(x0 + i, WL + dy + 1, WHITE); }
  // a short broken reflection: the buildings a shade deeper than the water, The Tower in gold, the sunlit edges in light
  for (let k = 1; k <= 7; k++) { const sy = WL - 1 - Math.floor((k - 1) / 0.24);
    for (let x = 0; x < W; x++) { if (b.get(x, WL + k)) continue; const c = b.get(x, sy); if (!c) continue; if (hash(x >> 1, k, 5) > 0.6 - k * 0.07) continue;
      b.px(x, WL + k, GOLD.includes(c) ? GOLD[2] : c === SKYLIT || c === WHITE ? md('577') : md('147')); } }
  return { bmp: b, glints };
}

/** The life in it: windows and spires that flash in the sun, the lights going round the saucer's rim, the light on the mast. 8 frames, W x H each, drawn straight over the city. */
export function makeCityFx({ glints }) {
  const { W, H, TX, WL } = CITY, frames = [];
  for (let f = 0; f < FX_FRAMES; f++) { const b = new Bmp(W, H);
    glints.forEach(([x, y], i) => { const p = Math.floor(hash(i, 1, 77) * FX_FRAMES * 2.5), d = (f - p + FX_FRAMES * 4) % FX_FRAMES; if (p >= FX_FRAMES * 2 && i % 3) return;
      if (d === 0) { b.px(x, y, WHITE); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) b.px(x + dx, y + dy, md('677')); if (hash(i, 2, 77) < 0.35) { b.px(x - 2, y, md('677')); b.px(x + 2, y, md('677')); b.px(x, y - 2, md('677')); } }
      else if (d === 1 || d === FX_FRAMES - 1) b.px(x, y, WHITE); });
    // the saucer: a light running along the rim, and the mast light winking
    const rx = TX - 8 + ((f * 2) % 17); b.px(rx, 8, WHITE); b.px(TX - 8 + ((f * 2 + 9) % 17), 9, md('775'));
    if (f < 3) { b.px(TX, 0, md('722')); if (f === 1) { b.px(TX - 1, 0, md('733')); b.px(TX + 1, 0, md('733')); } }
    // sun on the water under The Tower
    for (let k = 2; k <= 8; k++) for (let x = TX - 3; x <= TX + 3; x += 2) if (hash(x, k, 70 + f) < 0.28 - Math.abs(x - TX) * 0.04) b.rect(x, WL + k, 2, 1, md(k < 5 ? '775' : '764'));
    frames.push(b); }
  return vstack(frames);
}
