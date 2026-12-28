// A burnt dusk under a pall of smoke: sky, the glow over the burning horizon, heat stripes, and Robo Planet dim behind it all.
// Flat tones only: bands change through a few thin stripes, never through a mesh of dither.
import { Bmp, R, md, rng, clamp, smooth, hash, mod, fbm1, noise1 } from './kit.js';

// near-black brown-violet at the top, through maroon to dull rust; the amber belongs to the glow strip on the horizon
export const SKY = R('101 201 301 311 411 421');
const EDGES = [40, 84, 120, 150, 180];                       // rows where one band gives way to the next
const STRIPE = new Set([-6, -3, -1, 0, 2, 3, 4, 5, 6]);      // rows around an edge that already take the lower colour
export function skyAt(y) { let i = 0; for (const e of EDGES) { const d = y - e; if (d > 6 || (d >= -6 && STRIPE.has(d))) i++; else break; } return SKY[i]; }

export function makeSky() {
  const W = 512, H = 320, b = new Bmp(W, H);
  for (let y = 0; y < H; y++) b.rect(0, y, W, 1, skyAt(y));
  // a handful of dim stars through the murk, only at the very top
  const r = rng(77); for (let i = 0; i < 26; i++) { const y = Math.floor(Math.pow(r(), 1.5) * 60), x = Math.floor(r() * W); b.px(x, y, md(r() < 0.3 ? '422' : '311')); }
  return b;
}

/** Glowing smoke over the burning horizon: lumpy flat banks, brightest and thinnest right at the horizon. Tiles; bottom row is the horizon. */
export function makeGlow() {
  const W = 640, H = 56, b = new Bmp(W, H);
  const bands = [[md('521'), 16, 16, 5, 11], [md('631'), 6, 6, 7, 12], [md('642'), 2, 3, 9, 13], [md('653'), 1, 1, 11, 14]];   // colour, base height, lump height, lumps, seed
  for (const [c, base, amp, cells, seed] of bands) { const n = fbm1(seed, W, cells, 2), m = noise1(seed + 40, W, cells * 4);
    for (let x = 0; x < W; x++) { const h = Math.round(base + amp * (0.5 + 0.5 * n(x)) + (amp > 3 ? Math.round(m(x) * 2) : 0)); b.rect(x, H - h, 1, h, c); } }
  return b;
}
/** Four strengths of firelight creeping up the sky when the blaze is near: thin warm stripes, closer together towards the horizon. Each 64 high. */
export function makeHeat() {
  const W = 64, H = 64, b = new Bmp(W, H * 4);
  for (let k = 0; k < 4; k++) { let y = H - 1, gap = 1; const reach = 12 + k * 10;
    while (H - 1 - y < reach) { const g = (H - 1 - y) / reach; b.rect(0, k * H + y, W, 1, md(g < 0.3 ? '631' : '521')); gap = 1 + Math.floor(g * (8 - k)); y -= gap + 1; } }
  return b;
}

/** Robo Planet behind the smoke: a dark ball against the red sky, its plates catching a dull light on one side. */
export function makePlanet() {
  const Rr = 100, S = 208, c = S / 2 - 0.5, b = new Bmp(S, S);
  const ln = Math.hypot(-0.62, 0.5, 0.6), L = [-0.62 / ln, 0.5 / ln, 0.6 / ln];    // lit from the burning horizon, low on the left
  const roll = -0.24, pitch = 0.42, cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const id = new Int32Array(S * S).fill(-1), lit = new Float32Array(S * S), tone = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const nx = (x - c) / Rr, ny = (y - c) / Rr, q = nx * nx + ny * ny; if (q > 1) continue; const nz = Math.sqrt(1 - q), i = y * S + x;
    const x1 = nx * cr - ny * sr, y1 = nx * sr + ny * cr, y2 = y1 * cp - nz * sp, z2 = y1 * sp + nz * cp;
    const lat = Math.asin(clamp(y2, -1, 1)) * 180 / Math.PI, lon = Math.atan2(x1, z2) * 180 / Math.PI;
    lit[i] = nx * L[0] + ny * L[1] + nz * L[2];
    if (Math.abs(lat) < 2.6) { id[i] = -2; tone[i] = Math.abs(lat) < 1.3 ? -2 : -1; continue; }
    const band = Math.floor((lat + 90) / 17), cw = band % 2 ? 26 : 20, ci = Math.floor((lon + 180 + band * 7) / cw), u = mod(lon + 180 + band * 7, cw) / cw, v = mod(lat + 90, 17) / 17;
    const h = hash(ci, band, 5), a = 0.3 + 0.4 * hash(ci, band, 6), bb = 0.3 + 0.4 * hash(ci, band, 7);
    let s = h < 0.22 ? 0 : h < 0.5 ? (u < a ? 1 : 2) : h < 0.74 ? (v < bb ? 1 : 2) : (u < a ? 1 : 2) + (v < bb ? 0 : 2);
    const su = h < 0.22 ? u : (h < 0.5 || h >= 0.74) ? (u < a ? u / a : (u - a) / (1 - a)) : u, sv = h < 0.22 ? v : h >= 0.5 ? (v < bb ? v / bb : (v - bb) / (1 - bb)) : v;
    let tn = [-1, -0.5, 0, 0, 0, 0.5, 0.9][Math.floor(hash(ci * 8 + s, band, 8) * 7)];
    if (hash(ci * 8 + s, band, 9) < 0.42 && su > 0.22 && su < 0.78 && sv > 0.25 && sv < 0.75) { s += 8; tn += hash(ci * 8 + s, band, 10) < 0.5 ? 0.8 : -0.8; }
    id[i] = (band * 64 + ci) * 16 + s; tone[i] = tn;
  }
  const P = R('101 101 201 211 312 322'), dark = md('201');
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; if (id[i] === -1) continue;
    const l = lit[i], edge = (x + 1 < S && id[i + 1] !== id[i] && id[i + 1] !== -1) || (y + 1 < S && id[i + S] !== id[i] && id[i + S] !== -1);
    if (l < 0.02) { b.px(x, y, id[i] === -2 && l > -0.5 ? P[0] : dark); continue; }
    let t = 2.6 + l * 2 + tone[i] * 0.8; if (edge) t -= 1.6; b.px(x, y, P[Math.round(clamp(t, edge ? 1 : 2, 5))]);
  }
  return b;
}
