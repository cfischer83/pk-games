// Shared helpers for the Burning Peak backdrop painters: ordered dither, tileable noise, puffy clouds and smoke, flames.
import { Bmp, C, md, R, rng, mix, step, lerp } from '../sprites/lib.js';
export { Bmp, C, md, R, rng, mix, step, lerp };

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (B4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const mod = (a, n) => ((a % n) + n) % n;
export function hash(a, b = 0, s = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
/** ramp[v] with ordered dither between neighbours. soft 1 = dither the whole step, 0 = hard bands */
export function dpick(ramp, v, x, y, soft = 1) {
  const n = ramp.length; if (v <= 0) return ramp[0]; if (v >= n - 1) return ramp[n - 1];
  const i = Math.floor(v); let f = v - i; if (soft < 1) f = soft <= 0 ? (f >= 0.5 ? 1 : 0) : clamp((f - 0.5) / soft + 0.5);
  return f > bayer(x, y) ? ramp[i + 1] : ramp[i];
}
/** periodic value noise, 0..1 */
export function noise1(seed, period, cells) {
  return x => { const t = mod(x, period) / period * cells, i = Math.floor(t), f = smooth(t - i); return lerp(hash(i % cells, 0, seed), hash((i + 1) % cells, 0, seed), f); };
}
/** periodic fractal noise, about -1..1 */
export function fbm1(seed, period, cells, oct = 3) {
  const ns = []; for (let o = 0; o < oct; o++) ns.push(noise1(seed + o * 17, period, cells << o));
  return x => { let v = 0, a = 1, s = 0; for (const n of ns) { v += (n(x) - 0.5) * a; s += a; a *= 0.5; } return v / s * 2; };
}
/** value noise periodic in x (period px), cells cw x ch px, 0..1. py: also periodic in y after py cells */
export function noise2(seed, period, cw, ch, py = 0) {
  const nx = Math.max(1, Math.round(period / cw)), wy = i => (py ? mod(i, py) : i);
  return (x, y) => { const tx = mod(x, period) / period * nx, ty = y / ch, ix = Math.floor(tx), iy = Math.floor(ty), fx = smooth(tx - ix), fy = smooth(ty - iy);
    const a = hash(ix % nx, wy(iy), seed), b = hash((ix + 1) % nx, wy(iy), seed), c = hash(ix % nx, wy(iy + 1), seed), d = hash((ix + 1) % nx, wy(iy + 1), seed);
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy); };
}
/** Billows: each puff {x, y, r, [ry], [t] tone, [a] coverage 0..1, [ramp]} is a little lit ball; later puffs cover earlier ones. */
export function puffs(b, list, ramp, { L = [-0.5, -0.8, 0.45], amp = 1.4, base = 1.5, bias = null, soft = 0.3, wrap = 0, clipY = 1e9 } = {}) {
  const ll = Math.hypot(...L), lx = L[0] / ll, ly = L[1] / ll, lz = L[2] / ll;
  for (const p of list) for (const ox of wrap ? [0, -wrap, wrap] : [0]) {
    const cx = p.x + ox, r = p.r, ry = p.ry ?? r; if (cx + r < 0 || cx - r > b.w || r <= 0.3) continue;
    const y1 = Math.min(b.h - 1, clipY, Math.ceil(p.y + ry)), x1 = Math.min(b.w - 1, Math.ceil(cx + r)), rp = p.ramp || ramp;
    for (let y = Math.max(0, Math.floor(p.y - ry)); y <= y1; y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= x1; x++) {
      const u = (x - cx) / r, v = (y - p.y) / ry, q = u * u + v * v; if (q > 1) continue;
      if (p.a !== undefined && p.a < 1 && p.a <= bayer(x, y)) continue;
      const l = u * lx + v * ly + Math.sqrt(1 - q) * lz;
      b.d[y * b.w + x] = dpick(rp, (p.t ?? base) + l * amp + (bias ? bias(x, y, p) : 0), x, y, soft);
    }
  }
  return b;
}
/** A looping column or streak of smoke. path(s), rad(s), tone(s), alpha(s) for s 0 (source) .. 1 (gone); frame f of F.
 *  It thins out by its billows shrinking (alpha scales them), never by dither. twin > 0 sets two billows side by side at each step so the outline is lumpy. */
export function plume(b, f, F, { N, path, rad, tone, alpha = () => 1, ramp, pick = null, opts = {}, twin = 0 }) {
  const list = [];
  for (let i = N - 1; i >= 0; i--) { const s = (i + f / F) / N, [x, y] = path(s), a = alpha(s); if (a < 0.12) continue;
    const r = rad(s) * Math.min(1, 0.25 + 0.75 * a), rp = pick ? pick(s) : ramp, t = tone(s);
    if (twin) { const g = s * 43 + 1, ox = Math.cos(g) * r * twin, oy = Math.sin(g) * r * twin * 0.7; list.push({ x: x + ox, y: y + oy, r: r * 0.78, t: t + 0.25, ramp: rp }, { x: x - ox, y: y - oy, r: r * 0.9, t, ramp: rp }); }
    else list.push({ x, y, r, t, ramp: rp }); }
  return puffs(b, list, ramp, opts);
}
export const FLAME = R('510 720 740 760 774');
/** Slow tongues of fire rising from baseY; loops over F frames. */
export function flame(b, cx, baseY, halfW, height, f, F, seed, { ramp = FLAME, lean = 0, cut = 0.16 } = {}) {
  const P = 4, n = noise2(seed, 4096, 3, 4, P);
  for (let x = Math.floor(cx - halfW - height * Math.abs(lean)); x <= cx + halfW + height * Math.abs(lean); x++) for (let yr = 0; yr < height * 1.35; yr++) {
    const xs = x - lean * yr, e = height * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(xs - cx) / halfW, 2)), 0.7) * (0.75 + 0.5 * hash(Math.round(xs / 3), 9, seed)); if (e <= 0) continue;
    const v = 1 - yr / e, I = v * 1.25 + (n(xs + 2000, yr + f * (P * 4) / F) - 0.5) * 1.3 * (1.1 - v * 0.6); if (I < cut) continue;
    b.px(x, baseY - yr, I > 1.02 ? ramp[4] : I > 0.76 ? ramp[3] : I > 0.5 ? ramp[2] : I > 0.3 ? ramp[1] : ramp[0]);
  }
}
export function hstack(frames) { const w = Math.max(...frames.map(f => f.w)), h = Math.max(...frames.map(f => f.h)), b = new Bmp(w * frames.length, h); frames.forEach((f, i) => b.blit(f, i * w, 0)); return b; }
export function vstack(frames) { const w = Math.max(...frames.map(f => f.w)), h = Math.max(...frames.map(f => f.h)), b = new Bmp(w, h * frames.length); frames.forEach((f, i) => b.blit(f, 0, i * h)); return b; }
/** fill a polygon, calling fn(x, y) for the colour */
export function polyEach(b, pts, fn) {
  const ys = pts.map(p => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++) { const xs = [], yy = y + 0.001;
    for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= yy && by > yy) || (by <= yy && ay > yy)) xs.push(ax + (yy - ay) / (by - ay) * (bx - ax)); }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) { const c = fn(x, y); if (c) b.px(x, y, c); } }
  return b;
}
