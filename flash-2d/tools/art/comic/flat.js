// Clean comic finish: flat colour, one light cel tone, and ink outlines that swell on the shadow side and taper at the ends.
// A figure is a list of parts painted back to front, so whatever is in front covers the lines behind it.
//   { p: points, f: fill, s: tone colour, d: tone depth (px, falls on the side away from the light), sh: [tone shapes], hi: [[shape, colour]],
//     ink: false | [[from, to], ...] point ranges to outline (default: all round), w: line weight, lines: [[points, width?], ...] drawn inside the part }
//   or a function (g, t) for anything else. Points are pixels of the original scan; a third value of 1 marks a sharp corner.
import { brush } from './ink.js';
const cr = (a, b, c, d, n, out) => { const t = (p, q) => Math.max(1e-3, Math.hypot(q[0] - p[0], q[1] - p[1]) ** 0.5), t1 = t(a, b), t2 = t1 + t(b, c), t3 = t2 + t(c, d), L = (p, q, u, v, x) => [p[0] * (v - x) / (v - u) + q[0] * (x - u) / (v - u), p[1] * (v - x) / (v - u) + q[1] * (x - u) / (v - u)]; for (let i = 0; i < n; i++) { const x = t1 + (t2 - t1) * i / n, A1 = L(a, b, 0, t1, x), A2 = L(b, c, t1, t2, x), A3 = L(c, d, t2, t3, x); out.push(L(L(A1, A2, 0, t2, x), L(A2, A3, t1, t3, x), t1, t2, x)); } };
const ghost = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
/** Smooth open curve (evenly rounded whatever the spacing of the points); corners stay sharp. */
export function line(pts, n = 10) { const out = []; let seg = [pts[0]]; const flush = () => { if (seg.length < 2) return; const s = [ghost(seg[0], seg[1]), ...seg, ghost(seg.at(-1), seg.at(-2))]; for (let i = 1; i < s.length - 2; i++) cr(s[i - 1], s[i], s[i + 1], s[i + 2], n, out); }; for (let i = 1; i < pts.length; i++) { seg.push(pts[i]); if (pts[i][2]) { flush(); seg = [pts[i]]; } } flush(); out.push(pts.at(-1).slice(0, 2)); return out; }
/** Closed outline; returns the points and where each given point landed. */
export function outline(pts, n = 10) { const N = pts.length, c = pts.findIndex(p => p[2]); if (c < 0) { const out = []; for (let i = 0; i < N; i++) cr(pts[(i + N - 1) % N], pts[i], pts[(i + 1) % N], pts[(i + 2) % N], n, out); return { P: out, at: i => i * n }; } const r = [...pts.slice(c), ...pts.slice(0, c), pts[c]], P = line(r, n); P.pop(); return { P, at: i => ((i - c + N) % N) * n }; }
export const trace = (g, P, close = true) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); };

export function paint(fig, K, canvas) {
  const [x0, y0, x1, y1] = fig.view, SS = 2, c = canvas(Math.round((x1 - x0) * K * SS), Math.round((y1 - y0) * K * SS)), g = c.getContext('2d');
  g.scale(K * SS, K * SS); g.translate(-x0, -y0); draw(g, fig, K);
  const o = canvas(Math.round((x1 - x0) * K), Math.round((y1 - y0) * K)), h = o.getContext('2d'); h.imageSmoothingEnabled = true; h.imageSmoothingQuality = 'high'; h.drawImage(c, 0, 0, o.width, o.height); return o;
}
/** Paints a figure's parts on a context that is already in the figure's own coordinates. */
export function draw(g, fig, K = 1) {
  const [x0, y0, x1, y1] = fig.view, INK = fig.ink ?? '#15121d', lw = fig.line ?? 3, L = (l => { const m = Math.hypot(...l); return l.map(v => v / m); })(fig.light ?? [-0.55, -0.83]); g.lineJoin = g.lineCap = 'round';
  const t = { ink: INK, lw, line, K, brush: (P, w, col) => { g.fillStyle = col ?? INK; brush(g, P, w); },
    /** A pen stroke: full in the middle, tapering at both ends (or only one: ends = [a, b]). */
    pen: (pts, w = lw, col, ends = [1, 1]) => { const P = line(pts), n = P.length - 1; t.brush(P, P.map((_, i) => { const a = Math.min(1, i / n / 0.35), b = Math.min(1, (n - i) / n / 0.35); return Math.max(0.35, w * (ends[0] ? a ** 0.7 : 1) * (ends[1] ? b ** 0.7 : 1)); }), col); },
    fill: (pts, col) => { trace(g, outline(pts).P); g.fillStyle = col; g.fill(); }, clip: (pts, fn) => { g.save(); trace(g, outline(pts).P); g.clip(); fn(); g.restore(); },
    dot: (x, y, a, b, col, r = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); } };
  // outline weight: heavier away from the light
  const inkRun = (P, w, closed) => { const n = P.length; let area = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } return P.map((p, i) => { const a = P[closed ? (i + n - 2) % n : Math.max(0, i - 2)], b = P[closed ? (i + 2) % n : Math.min(n - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }); };
  /** Fills and outlines a ready-made polygon. */
  t.solid = (P, col, w = 1) => { if (col) { trace(g, P); g.fillStyle = col; g.fill(); } if (!w) return; let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } const sg = A > 0 ? 1 : -1, N = inkRun(P, w, true), Q = [...P, P[0], P[1]]; t.brush(Q, Q.map((_, i) => { const n = N[i % P.length]; return lw * w * (0.92 + 0.42 * Math.max(-0.45, -(n[0] * sg * L[0] + n[1] * sg * L[1]))); })); };
  for (const q of fig.parts) { if (typeof q === 'function') { g.save(); q(g, t); g.restore(); continue; }
    const { P, at } = outline(q.p); let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } const sg = A > 0 ? 1 : -1;
    if (q.f) { trace(g, P); g.fillStyle = q.f; g.fill(); g.save(); trace(g, P); g.clip(); if (q.d) { const v = Array.isArray(q.d) ? q.d : [L[0] * q.d, L[1] * q.d]; g.fillStyle = q.s; g.fillRect(x0, y0, x1 - x0, y1 - y0); trace(g, (q.dp ? outline(q.dp).P : P).map(p => [p[0] + v[0], p[1] + v[1]])); g.fillStyle = q.f; g.fill(); }
      for (const s of q.sh || []) t.fill(s, q.s); for (const [s, col] of q.hi || []) t.fill(s, col); if (q.in) q.in(g, t); g.restore(); }
    if (q.ink !== false) { const w = lw * (q.w ?? 1), N = inkRun(P, w, true), W = i => w * (0.92 + 0.42 * Math.max(-0.45, -(N[i][0] * sg * L[0] + N[i][1] * sg * L[1])));
      if (!q.ink) { const Q = [...P, P[0], P[1]]; t.brush(Q, Q.map((_, i) => W(i % P.length))); } else for (const [a, b] of q.ink) { let i = at(a), e = at(b); if (e <= i) e += P.length; const Q = [], ws = []; for (; i <= e; i++) { Q.push(P[i % P.length]); ws.push(W(i % P.length)); } const n = Q.length - 1; t.brush(Q, ws.map((v, k) => v * Math.min(1, 0.25 + Math.min(k, n - k) / 9))); } }
    for (const [pts, w, ends] of q.lines || []) t.pen(pts, w ?? lw * 0.8, undefined, ends); }
}
