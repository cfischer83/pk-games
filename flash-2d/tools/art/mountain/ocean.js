// The ocean at dusk (four shimmer frames stacked): dark ink-blue water with the red sky and the burning city lying on it in broken strokes; and two burnt rocks.
import { Bmp, R, md, rng, clamp, hash, noise2, vstack } from './kit.js';
import { snag } from './land.js';

// bands: [first row, last row, cell width, cell height]; must match the scroll slices in js/render/mountain.js
const BANDS = [[0, 4, 4, 1], [4, 10, 8, 1.4], [10, 20, 8, 2], [20, 36, 16, 2.6], [36, 60, 16, 3.4], [60, 92, 32, 4.4], [92, 128, 32, 6]];
const INK = R('001 012 112 123'), FIRE = R('311 411 521 631');
const BASE = [[0, 2.2], [4, 1.9], [12, 1.6], [30, 1.3], [70, 1.0], [128, 0.7]];
const baseTone = y => { for (let i = 0; i < BASE.length - 1; i++) if (y <= BASE[i + 1][0]) { const [y0, v0] = BASE[i], [y1, v1] = BASE[i + 1]; return v0 + (v1 - v0) * (y - y0) / (y1 - y0); } return 0.7; };

export function makeOcean() {
  const W = 512, H = 128, frames = [];
  const layers = BANDS.map(([, , cw, ch], i) => [noise2(100 + i, W, cw, ch), noise2(200 + i, W, cw, ch), noise2(300 + i, W, cw * 2, ch * 1.5), noise2(400 + i, W, cw, ch * 0.8), noise2(500 + i, W, cw, ch * 0.8)]);
  for (let f = 0; f < 4; f++) { const b = new Bmp(W, H), ph = f * Math.PI / 2, cs = Math.cos(ph), sn = Math.sin(ph);
    BANDS.forEach(([y0, y1], i) => { const [A, B, Cc, D, E] = layers[i];
      for (let y = y0; y < y1; y++) { const t = baseTone(y), k = y < 4 ? 1.4 : 2.4, glow = y < 3 ? 0.62 : y < 10 ? 0.42 : y < 24 ? 0.26 : y < 50 ? 0.15 : y < 80 ? 0.07 : 0.03;   // how much of the row is firelight
        for (let x = 0; x < W; x++) { const n = (A(x, y) - 0.5) * cs + (B(x, y) - 0.5) * sn + (Cc(x, y) - 0.5) * 0.7, m = (D(x, y) - 0.5) * sn + (E(x, y) - 0.5) * cs + 0.5;
          const v = clamp(Math.round(t + n * k), Math.max(0, Math.floor(t) - 1), Math.min(3, Math.floor(t) + 1));
          // strokes of reflected fire where the second pattern crests: orange by the far shore, dull red out here
          const q = m - (1 - glow * 0.9) + 0.42;
          b.d[y * W + x] = q > 0.4 ? FIRE[clamp(Math.round((q - 0.4) * 9 + (y < 4 ? 2 : y < 14 ? 1 : 0)), 0, y < 30 ? 3 : y < 70 ? 1 : 0)] : INK[v]; } } });
    frames.push(b); }
  return vstack(frames);
}

/** Two burnt rocks standing in the water, each in a 48x14 cell, waterline at row 10. */
export function makeIslets() {
  const b = new Bmp(48, 28), r = rng(5);
  const one = (oy, cx, hw, ht) => { const wl = oy + 10;
    for (let x = -hw; x <= hw; x++) { const u = x / hw, e = Math.round(ht * Math.pow(1 - u * u, 0.6) * (0.7 + 0.3 * Math.sin(x * 0.9 + oy))); if (e <= 0) { b.px(cx + x, wl, md('322')); continue; }
      for (let j = 0; j < e; j++) b.px(cx + x, wl - 1 - j, j === e - 1 ? md(u < 0.1 ? '322' : '211') : md(u < -0.3 ? '211' : '101'));
      b.px(cx + x, wl, md(x & 1 ? '433' : '322')); if (r() < 0.6) b.px(cx + x + (r() < 0.5 ? 1 : -1), wl + 1 + (r() < 0.4 ? 1 : 0), md('001')); }
    for (const [tx, th] of hw > 12 ? [[-7, 5], [1, 7], [8, 4]] : [[-1, 5]]) snag(b, r, cx + tx, wl - Math.round(ht * 0.7), th, md('101')); };
  one(0, 24, 19, 4); one(14, 24, 9, 3);
  return b;
}
