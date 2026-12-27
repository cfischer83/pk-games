// Small drawing helpers shared by the comic art: tapered brush strokes, smooth curves, blur, distance and seeded randomness.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function distance(mask, W, H, inside = 1) {          // distance to the nearest pixel where mask !== inside (3-4 chamfer / 3)
  const N = W * H, d = new Float32Array(N), INF = 1e6; for (let i = 0; i < N; i++) d[i] = mask[i] === inside ? INF : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!d[i]) continue; let v = d[i]; if (x) v = Math.min(v, d[i - 1] + 1); if (y) { v = Math.min(v, d[i - W] + 1); if (x) v = Math.min(v, d[i - W - 1] + 1.4142); if (x < W - 1) v = Math.min(v, d[i - W + 1] + 1.4142); } d[i] = v; }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!d[i]) continue; let v = d[i]; if (x < W - 1) v = Math.min(v, d[i + 1] + 1); if (y < H - 1) { v = Math.min(v, d[i + W] + 1); if (x < W - 1) v = Math.min(v, d[i + W + 1] + 1.4142); if (x) v = Math.min(v, d[i + W - 1] + 1.4142); } d[i] = v; }
  return d;
}
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); export const css = (c, a = 1) => `rgba(${c.map(v => Math.round(v)).join()},${a})`;
export const rng = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function boxBlur(a, W, H, r, n = 3) { r = Math.max(1, Math.round(r)); let s = a, d = new Float32Array(a.length); for (let k = 0; k < n; k++) { for (let y = 0; y < H; y++) { let v = 0; const o = y * W; for (let x = -r; x <= r; x++) v += s[o + clamp(x, 0, W - 1)]; for (let x = 0; x < W; x++) { d[o + x] = v / (2 * r + 1); v += s[o + Math.min(W - 1, x + r + 1)] - s[o + Math.max(0, x - r)]; } } const e = new Float32Array(a.length); for (let x = 0; x < W; x++) { let v = 0; for (let y = -r; y <= r; y++) v += d[clamp(y, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { e[y * W + x] = v / (2 * r + 1); v += d[Math.min(H - 1, y + r + 1) * W + x] - d[Math.max(0, y - r) * W + x]; } } s = e; } return s; }

/** A brush stroke: polyline with a width at every point. */
export function brush(g, P, w) { const n = P.length; if (n < 2) return; const L = [], R = []; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * w[i] / 2, y = (b[0] - a[0]) / l * w[i] / 2; L.push([P[i][0] + x, P[i][1] + y]); R.push([P[i][0] - x, P[i][1] - y]); } g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); R.reverse().forEach(p => g.lineTo(p[0], p[1])); g.closePath(); g.fill(); for (const [p, v] of [[P[0], w[0]], [P[n - 1], w[n - 1]]]) if (v > 1) { g.beginPath(); g.arc(p[0], p[1], v / 2, 0, 7); g.fill(); } }

/** Smooth curve through points, for hand-drawn extras. */
export function curve(pts, closed = false, step = 8) { const P = [], n = pts.length, at = i => closed ? pts[((i % n) + n) % n] : pts[clamp(i, 0, n - 1)]; for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let k = 0; k < step; k++) { const t = k / step, q = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); P.push([q(0), q(1)]); } } if (!closed) P.push(pts[n - 1]); return P; }

export const sharp = p => { p.sharp = true; return p; };
