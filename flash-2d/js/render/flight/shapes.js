// The simple solids everything in the 3D city is put together from. Each is one unit wide and deep around 0 and one unit high from 0 up:
// place (3), direction (3), and for round ones how far round (0..1, plus 10 where the whole surface counts as a side).
const box = ({ bottom = true } = {}) => {
  const o = [], f = (n, a, b, c, d) => { for (const p of [a, b, c, a, c, d]) o.push(...p, ...n, -1); }, h = 0.5;
  f([0, 0, -1], [-h, 0, -h], [-h, 1, -h], [h, 1, -h], [h, 0, -h]); f([0, 0, 1], [h, 0, h], [h, 1, h], [-h, 1, h], [-h, 0, h]); f([1, 0, 0], [h, 0, -h], [h, 1, -h], [h, 1, h], [h, 0, h]); f([-1, 0, 0], [-h, 0, h], [-h, 1, h], [-h, 1, -h], [-h, 0, -h]); f([0, 1, 0], [-h, 1, -h], [-h, 1, h], [h, 1, h], [h, 1, -h]);
  if (bottom) f([0, -1, 0], [-h, 0, h], [-h, 0, -h], [h, 0, -h], [h, 0, h]); return o;
};
/** A box whose roof slants from full height on the left to `low` on the right. */
const wedge = (low = 0.72) => { const o = box(); for (let i = 0; i < o.length; i += 7) if (o[i] > 0 && o[i + 1] > 0.5) o[i + 1] = low; for (let i = 0; i < o.length; i += 7) if (o[i + 4] > 0.5) { o[i + 3] = 0.28; o[i + 4] = 0.96; } return o; };
/** Round solids from an outline [[radius, height], ...] from the bottom up; radius 1 is the full width. */
const lathe = (pts, n = 24, { side = true, cap = true } = {}) => {
  const o = [], at = (r, y, a) => [Math.sin(a) * r / 2, y, Math.cos(a) * r / 2];
  for (let k = 0; k + 1 < pts.length; k++) { const [r0, y0] = pts[k], [r1, y1] = pts[k + 1], nrm = i => { const pr = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], dr = (q[0] - pr[0]) / 2, dy = q[1] - pr[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; }, a0 = nrm(k), a1 = nrm(k + 1);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, V = (r, y, t, nn, u) => o.push(...at(r, y, t), Math.sin(t) * nn[0], nn[1], Math.cos(t) * nn[0], u + (side ? 10 : 0)); V(r0, y0, a, a0, i / n); V(r1, y1, b, a1, (i + 1) / n); V(r1, y1, a, a1, i / n); V(r0, y0, a, a0, i / n); V(r0, y0, b, a0, (i + 1) / n); V(r1, y1, b, a1, (i + 1) / n); } }
  if (cap) for (const [r, y, d] of [[pts.at(-1)[0], pts.at(-1)[1], 1], [pts[0][0], pts[0][1], -1]]) if (r > 0.01) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, [p, q] = d > 0 ? [a, b] : [b, a]; o.push(0, y, 0, 0, d, 0, -1, ...at(r, y, p), 0, d, 0, -1, ...at(r, y, q), 0, d, 0, -1); }
  return o;
};
const arc = (n, a0, a1, rx = 1, cy = 0, ry = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [Math.max(0.0001, Math.cos(a) * rx), cy + Math.sin(a) * ry]; });
/** Six corners round, flat sides. */
const prism = (n, top = 1) => { const o = []; for (let i = 0; i < n; i++) { const a = (i - 0.5) / n * Math.PI * 2, b = (i + 0.5) / n * Math.PI * 2, m = (a + b) / 2, N = [Math.sin(m), 0, Math.cos(m)], P = (t, y) => [Math.sin(t) / 2 * (y ? top : 1), y, Math.cos(t) / 2 * (y ? top : 1)], u = [i / n, (i + 1) / n]; for (const [t, y, w] of [[a, 0, 0], [b, 1, 1], [a, 1, 0], [a, 0, 0], [b, 0, 1], [b, 1, 1]]) o.push(...P(t, y), ...N, u[w]); o.push(0, 1, 0, 0, 1, 0, -1, ...P(a, 1), 0, 1, 0, -1, ...P(b, 1), 0, 1, 0, -1, 0, 0, 0, 0, -1, 0, -1, ...P(b, 0), 0, -1, 0, -1, ...P(a, 0), 0, -1, 0, -1); } return o; };
/** A ring one unit across around its middle, standing upright: you fly through it. thick: of the ring itself. */
const torus = (thick, n = 36, m = 8) => { const o = [], P = (a, b) => { const c = Math.cos(b), r = 0.5 - thick / 2 + c * thick / 2; o.push(Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * thick / 2, Math.cos(a) * c, Math.sin(a) * c, Math.sin(b), 10); }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI, c = j / m * 2 * Math.PI, d = (j + 1) / m * 2 * Math.PI; P(a, c); P(b, d); P(b, c); P(a, c); P(a, d); P(b, d); } return o; };
/** A flat outline with thickness, standing upright. */
const slab = pts => { const o = [], n = pts.length, h = 0.5, tri = (a, b, c, N) => { for (const p of [a, b, c]) o.push(...p, ...N, -1); }, mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n; for (let i = 0; i < n; i++) { const [a, b] = [pts[i], pts[(i + 1) % n]], N = [b[1] - a[1], a[0] - b[0], 0], l = Math.hypot(...N) || 1; N[0] /= l; N[1] /= l; tri([a[0], a[1], -h], [b[0], b[1], h], [a[0], a[1], h], N); tri([a[0], a[1], -h], [b[0], b[1], -h], [b[0], b[1], h], N); } return [o, tri, h]; };
const boltShape = () => { const a = [[0.12, 1], [-0.36, 0.44], [-0.05, 0.44], [-0.22, 0], [0.38, 0.62], [0.06, 0.62], [0.34, 1]], [o, tri, h] = slab(a), T = [[0, 1, 5], [0, 5, 6], [1, 2, 5], [2, 3, 4], [2, 4, 5]]; for (const [i, j, k] of T) { const p = z => [i, j, k].map(q => [...a[q], z]), [A, B, C] = p(-h), s = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0; const f = p(-h), b = p(h); s ? tri(f[0], f[1], f[2], [0, 0, -1]) : tri(f[0], f[2], f[1], [0, 0, -1]); s ? tri(b[0], b[2], b[1], [0, 0, 1]) : tri(b[0], b[1], b[2], [0, 0, 1]); } return o; };
/** The Tower's foot: four pyramids on a square that run into each other, as one skin. Each only shows in its own quarter, so nowhere do two faces lie in
 *  the same place (they would flicker). off: how far their middles are from the centre, half: half their width, both of a foot one unit wide; high: height in the same measure. */
const foot = (off, half, high) => {
  const o = [], cut = (P, f) => { const r = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = f(p), b = f(q); if (a >= 0) r.push(p); if (a * b < 0) { const k = a / (a - b); r.push(p.map((v, j) => v + (q[j] - v) * k)); } }); return r; };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const cx = sx * off, cz = sz * off, top = [cx, 1, cz]; for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const A = [cx + half * (ax || -az), 0, cz + half * (az || ax)], B = [cx + half * (ax || az), 0, cz + half * (az || -ax)], P = cut(cut([A, top, B], p => p[0] * sx), p => p[2] * sz), l = Math.hypot(high, half), N = [ax * high / l, half / l, az * high / l]; if (P.length < 3) continue;
    for (let i = 1; i + 1 < P.length; i++) { const t = [P[0], P[i], P[i + 1]], u = t[1].map((v, j) => v - t[0][j]), w = t[2].map((v, j) => v - t[0][j]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (c[0] * N[0] + c[1] * N[1] + c[2] * N[2] < 0) t.reverse(); for (const p of t) o.push(...p, ...N, -1); } } }
  return o;
};
// ---- parts of bridges. All are one unit wide, high and deep, drawn after a bridge of W x H metres, so that their bars keep a sensible thickness
const steel = (W, H) => {
  const o = [], quad = (a, b, c, d, N) => { for (const p of [a, b, c, a, c, d]) o.push(p[0] / W, p[1] / H, p[2], ...N, -1); };
  /** A bar from a to b (metres, seen from the front), t thick, over the depth z0..z1. */
  const bar = ([x0, y0], [x1, y1], t, z0 = -0.5, z1 = 0.5) => { let u = x1 - x0, v = y1 - y0; const l = Math.hypot(u, v) || 1; u /= l; v /= l; const nx = -v * t / 2, ny = u * t / 2, A = [x0 + nx, y0 + ny], B = [x1 + nx, y1 + ny], C = [x1 - nx, y1 - ny], D = [x0 - nx, y0 - ny], z = (p, q) => [p[0], p[1], q];
    quad(z(D, z0), z(A, z0), z(B, z0), z(C, z0), [0, 0, -1]); quad(z(C, z1), z(B, z1), z(A, z1), z(D, z1), [0, 0, 1]); quad(z(A, z0), z(A, z1), z(B, z1), z(B, z0), [-v, u, 0]); quad(z(D, z1), z(D, z0), z(C, z0), z(C, z1), [v, -u, 0]); };
  return { o, bar, quad };
};
/** Iron lattice: two booms, uprights and crossing diagonals. */
const lattice = () => { const W = 46, H = 5, n = 8, { o, bar } = steel(W, H), X = i => -W / 2 + i * W / n; bar([-W / 2, 0.3], [W / 2, 0.3], 0.6); bar([-W / 2, H - 0.3], [W / 2, H - 0.3], 0.6); for (let i = 0; i <= n; i++) bar([X(i), 0.3], [X(i), H - 0.3], 0.42); for (let i = 0; i < n; i++) { bar([X(i), 0.4], [X(i + 1), H - 0.4], 0.3, -0.35, 0.35); bar([X(i + 1), 0.4], [X(i), H - 0.4], 0.3, -0.2, 0.2); } return o; };
/** A great arch with the deck hung from it. */
const ribs = () => { const W = 46, H = 9, n = 22, { o, bar } = steel(W, H), P = i => { const x = i / n * 2 - 1; return [x * W / 2, (H - 0.5) * (1 - x * x) + 0.1]; }; for (let i = 0; i < n; i++) bar(P(i), P(i + 1), 0.95); for (let i = 2; i < n - 1; i += 2) { const p = P(i); bar([p[0], 0], p, 0.16, -0.12, 0.12); } return o; };
/** Hanging cables: high at the houses, low in the middle. */
const slings = () => { const W = 46, H = 11, n = 24, { o, bar } = steel(W, H), P = i => { const x = i / n * 2 - 1; return [x * W / 2, 0.7 + (H - 0.9) * x * x]; }; for (let i = 0; i < n; i++) bar(P(i), P(i + 1), 0.34); for (let i = 1; i < n; i++) { const p = P(i); bar([p[0], 0], p, 0.11, -0.14, 0.14); } return o; };
/** Railing: posts and two rails. */
const railing = () => { const W = 46, H = 1.2, { o, bar } = steel(W, H); bar([-W / 2, H - 0.07], [W / 2, H - 0.07], 0.14); bar([-W / 2, 0.55], [W / 2, 0.55], 0.07); for (let i = 0; i <= 30; i++) bar([-W / 2 + i * W / 30, 0], [-W / 2 + i * W / 30, H], i % 5 ? 0.07 : 0.2); return o; };
/** What fills the corners under a stone bridge: flat above, a wide low arch below. */
const vault = () => { const W = 46, H = 5, n = 28, { o, quad } = steel(W, H), P = i => { const x = i / n * 2 - 1; return [x * W / 2, H * (1 - Math.abs(x) ** 9)]; }; for (let i = 0; i < n; i++) { const [x0, y0] = P(i), [x1, y1] = P(i + 1), l = Math.hypot(x1 - x0, y1 - y0) || 1, N = [(y1 - y0) / l, -(x1 - x0) / l, 0]; if (Math.max(H - y0, H - y1) < 0.02) continue; quad([x0, y0, -0.5], [x0, H, -0.5], [x1, H, -0.5], [x1, y1, -0.5], [0, 0, -1]); quad([x1, y1, 0.5], [x1, H, 0.5], [x0, H, 0.5], [x0, y0, 0.5], [0, 0, 1]); quad([x0, y0, 0.5], [x0, y0, -0.5], [x1, y1, -0.5], [x1, y1, 0.5], N); } return o; };
export const FOOT = { off: 0.061, half: 0.139, high: 0.296 };      // in heights of the Tower
export const SHAPES = {
  lattice: lattice(), ribs: ribs(), slings: slings(), railing: railing(), vault: vault(),
  foot: foot(FOOT.off / 0.4, FOOT.half / 0.4, FOOT.high / 0.4),
  torus: torus(0.075), bolt: boltShape(),
  box: box(), wedge: wedge(), cyl: lathe([[1, 0], [1, 1]], 24, { side: false }), hex: prism(6), oct: prism(8), dome: lathe(arc(8, 0, 90), 24, { cap: false }), ball: lathe(arc(8, -90, 90, 1, 0.5, 0.5), 14, { cap: false }), puff: lathe(arc(5, -90, 90, 1, 0.5, 0.5), 8, { cap: false }),
  // the Tower: its shaft ends in a point between the pyramids, swells, and narrows again below the saucer
  shaft: lathe([[0.02, 0], [0.34, 0.12], [0.68, 0.26], [0.92, 0.37], [1, 0.46], [0.93, 0.56], [0.80, 0.68], [0.67, 0.80], [0.58, 0.90], [0.55, 1]], 40), saucer: lathe([[0.25, 0], [0.42, 0.10], [0.72, 0.30], [0.93, 0.47], [1, 0.56], [0.985, 0.64], [0.90, 0.72], [0.74, 0.84], [0.60, 1]], 48), cone: lathe([[1, 0], [0.62, 0.30], [0.30, 0.62], [0.10, 0.92], [0.05, 1]], 32), ring: lathe([[0.94, 0], [1, 0.3], [1, 0.7], [0.94, 1]], 40),
};
