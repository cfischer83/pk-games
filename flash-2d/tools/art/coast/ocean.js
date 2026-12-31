// The ocean on a clear day (four shimmer frames stacked): pale and glittering along the horizon, deepening to a rich blue near the shore,
// with lighter strokes where the swell catches the sky and pinpoints of sun; and two small green islets.
import { Bmp, R, md, rng, clamp, hash, noise2, vstack } from '../mountain/kit.js';

// bands: [first row, last row, cell width, cell height]; must match the scroll slices in js/render/coast.js (the same as Level 2's)
const BANDS = [[0, 4, 4, 1], [4, 10, 8, 1.4], [10, 20, 8, 2], [20, 36, 16, 2.6], [36, 60, 16, 3.4], [60, 92, 32, 4.4], [92, 128, 32, 6]];
const SEA = R('015 026 037 147 257 367');     // deep water ... far, pale water
const BASE = [[0, 4.5], [3, 4], [8, 3.2], [18, 2.5], [40, 1.9], [80, 1.3], [128, 1]];
const baseTone = y => { for (let i = 0; i < BASE.length - 1; i++) if (y <= BASE[i + 1][0]) { const [y0, v0] = BASE[i], [y1, v1] = BASE[i + 1]; return v0 + (v1 - v0) * (y - y0) / (y1 - y0); } return 1; };

export function makeOcean() {
  const W = 512, H = 128, frames = [];
  const layers = BANDS.map(([, , cw, ch], i) => [noise2(100 + i, W, cw, ch), noise2(200 + i, W, cw, ch), noise2(300 + i, W, cw * 2, ch * 1.5), noise2(400 + i, W, cw, ch * 0.8), noise2(500 + i, W, cw, ch * 0.8)]);
  for (let f = 0; f < 4; f++) { const b = new Bmp(W, H), ph = f * Math.PI / 2, cs = Math.cos(ph), sn = Math.sin(ph);
    BANDS.forEach(([y0, y1], i) => { const [A, B, Cc, D, E] = layers[i];
      for (let y = y0; y < y1; y++) { const t = baseTone(y), k = y < 4 ? 1.2 : 2.3, glint = y < 2 ? 0.5 : y < 6 ? 0.3 : y < 14 ? 0.17 : y < 30 ? 0.1 : y < 60 ? 0.06 : 0.035;   // how much of the row sparkles
        for (let x = 0; x < W; x++) { const n = (A(x, y) - 0.5) * cs + (B(x, y) - 0.5) * sn + (Cc(x, y) - 0.5) * 0.7, m = (D(x, y) - 0.5) * sn + (E(x, y) - 0.5) * cs + 0.5;
          const v = clamp(Math.round(t + n * k), Math.max(0, Math.floor(t) - 1), Math.min(5, Math.floor(t) + 1));
          // sun on the water where the second pattern crests: white pinpoints with a pale edge
          const q = m - (1 - glint * 0.9) + 0.42;
          b.d[y * W + x] = q > 0.47 ? md('777') : q > 0.4 ? (y < 20 ? md('577') : y < 60 ? md('367') : md('257')) : SEA[v]; } } });
    frames.push(b); }
  return vstack(frames);
}

export const ISLET = { w: 56, h: 24, wl: 19 };
/** Two green islets standing in the water, each in a 56x24 cell, waterline at row 19: sand at the foot, grass and a palm or two on top. */
export function makeIslets() {
  const { w, h, wl } = ISLET, b = new Bmp(w, h * 2), r = rng(5);
  const G = R('132 142 253 364'), SAND = md('765'), ROCK = R('434 545 656');
  const palm = (x, y, ht, lean) => { let tx = x; for (let j = 0; j <= ht; j++) { tx = Math.round(x + lean * j * j / ht); b.px(tx, y - j, md(j % 2 ? '432' : '321')); }
    const ty = y - ht; for (const [dx, dy, c] of [[-1, -1, 3], [-2, -1, 2], [-3, 0, 2], [-4, 1, 1], [1, -1, 3], [2, -1, 2], [3, 0, 2], [4, 1, 1], [0, -2, 3], [-1, 0, 1], [1, 0, 1], [-2, 1, 1], [2, 1, 1]]) b.px(tx + dx, ty + dy, G[c]); };
  const one = (oy, cx, hw, ht, palms) => { const y0 = oy + wl;
    for (let x = -hw - 3; x <= hw + 3; x++) { const u = x / hw, e = Math.abs(u) >= 1 ? 0 : Math.round(ht * Math.pow(1 - u * u, 0.55) * (0.72 + 0.28 * Math.sin(x * 0.7 + oy)));
      if (e <= 0) { if (Math.abs(x) <= hw + 2) b.px(cx + x, y0, SAND); }
      else for (let j = 0; j <= e; j++) b.px(cx + x, y0 - j, j === 0 ? SAND : j === 1 && e > 2 && hash(x, oy, 3) < 0.4 ? ROCK[u < 0 ? 2 : 1] : j === e ? G[u < 0.2 ? 3 : 2] : u < -0.25 ? G[2] : j < e * 0.45 ? G[0] : G[1]);
      // surf and a dark edge of reflection under it
      if (Math.abs(x) <= hw + 3 && hash(x, oy, 9) < 0.55) b.px(cx + x, y0 + 1, md('777')); if (Math.abs(x) <= hw && hash(x, oy, 11) < 0.5) b.px(cx + x + (r() < 0.5 ? 1 : -1), y0 + 2 + (r() < 0.4 ? 1 : 0), md('026')); }
    for (const [px, ph, lean] of palms) palm(cx + px, y0 - Math.round(ht * 0.8), ph, lean); };
  one(0, 28, 21, 5, [[-8, 8, -0.3], [2, 11, 0.25], [10, 7, 0.4]]); one(h, 28, 11, 3, [[-1, 8, 0.3]]);
  return b;
}

/** Two sailing boats far out, each in a 9x9 cell with its waterline at row 6: a white sail, and a gold one; a stroke of reflection under each. */
export function makeBoats() {
  const b = new Bmp(18, 9), put = (ox, rows, pal) => rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] !== '.') b.px(ox + x, y, pal[row[x]]); });
  put(0, ['....w....', '...ww....', '...wws...', '..www.s..', '..wwwss..', '.hhhhhhh.', '..ddddd..', '...r.r...', '....r....'], { w: md('777'), s: md('567'), h: md('643'), d: md('321'), r: md('577') });
  put(9, ['.........', '.........', '....g....', '...gg....', '...ggo...', '..hhhhh..', '...ddd...', '....r....', '.........'], { g: md('775'), o: md('753'), h: md('777'), d: md('235'), r: md('577') });
  return b;
}
