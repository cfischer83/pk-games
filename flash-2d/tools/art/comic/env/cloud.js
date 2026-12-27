// Ink clouds: billows built from ellipsoid puffs, lit as solids with hard-edged tones, black bellies, feathering and a brush outline
// that is heavy under the cloud and lost on the lit side.
import { featherTone, mix, hex, clamp, lerp, sstep, noise2, fbm, boxBlur, INK } from './kit.js';
import { distance } from '../trace.js';

/** A heap of puffs: big ones along the base, smaller ones budding on top. Returns [x, y, rx, ry, rz] in pixels. */
export function heap(R, x, y, w, h, opt = {}) { const out = [], n = Math.max(2, Math.round(w / (h * 0.6))), st = opt.stretch ?? 0.2; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, env = Math.sin(Math.PI * t) ** 0.6 * (0.5 + 0.5 * R()), r = h * (0.3 + 0.32 * env) * (0.75 + 0.5 * R()), cx = x + (t - 0.5) * w + (R() - 0.5) * r * 0.6, cy = y - r * 0.55 - h * 0.4 * env * R(); out.push([cx, cy, r * (1 + st * R()), r, r]); bud(R, out, cx, cy, r, opt.depth ?? 3, opt.up ?? 1); } return out; }
function bud(R, out, x, y, r, depth, up) { if (depth <= 0 || r < 12) return; const n = 2 + Math.floor(R() * 4); for (let i = 0; i < n; i++) { const a = up >= 1 ? -Math.PI * (0.04 + 0.92 * R()) : R() * 6.283, q = r * (0.38 + 0.36 * R()), cx = x + Math.cos(a) * r * 0.85, cy = y + Math.sin(a) * r * (a > 0 && a < Math.PI ? 0.55 : 0.8); out.push([cx, cy, q * (1 + 0.15 * R()), q, q]); bud(R, out, cx, cy, q, depth - 1, up); } }
/** A column of smoke or cloud along a path of [x, y, radius]. */
export function plume(R, path, opt = {}) { const out = []; for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / ((a[2] + b[2]) * 0.42))); for (let j = 0; j < n; j++) { const t = (j + R() * 0.6) / n, r = lerp(a[2], b[2], t) * (0.7 + 0.5 * R()), x = lerp(a[0], b[0], t) + (R() - 0.5) * r * 0.9, y = lerp(a[1], b[1], t) + (R() - 0.5) * r * 0.6; out.push([x, y, r, r, r]); bud(R, out, x, y, r, opt.depth ?? 2, 0.5); } } return out; }
/** Long streak of cloud. */
export function streak(R, x, y, w, t) { const out = [], n = Math.round(w / (t * 2.2)); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, e = Math.sin(Math.PI * u) ** 0.8, r = t * (0.35 + 0.65 * e) * (0.7 + 0.6 * R()); out.push([x + (u - 0.5) * w + (R() - 0.5) * t, y + (R() - 0.5) * t * 0.7 + Math.sin(u * 9 + x) * t * 0.4, r * (2.2 + 2 * R()), r, r * 0.8]); } return out; }

/** Height field of all puffs (pixels of the target canvas). base: optional y below which a cloud is cut flat (function of x). */
export function field(W, Hh, puffs, k, opt = {}) { const h = new Float32Array(W * Hh), nz = fbm(opt.seed ?? 4, 3);
  for (const [cx, cy, rx, ry, rz, by] of puffs) { const X = cx * k, Y = cy * k, ax = rx * k, ay = ry * k, az = rz * k, x0 = Math.max(0, Math.floor(X - ax)), x1 = Math.min(W - 1, Math.ceil(X + ax)), y0 = Math.max(0, Math.floor(Y - ay)), y1 = Math.min(Hh - 1, Math.ceil(Y + ay)); for (let y = y0; y <= y1; y++) { const dy = (y - Y) / ay, o = y * W; for (let x = x0; x <= x1; x++) { const dx = (x - X) / ax, q = 1 - dx * dx - dy * dy; if (q <= 0) continue; let v = az * Math.sqrt(q); if (by !== undefined) v *= sstep(by * k + 4 * k, by * k - ay * 0.5, y); if (v > h[o + x]) h[o + x] = v; } } }
  if (opt.rough) for (let i = 0; i < h.length; i++) if (h[i] > 0) { const x = i % W, y = (i / W) | 0; h[i] = Math.max(0, h[i] + (nz(x / (opt.rough * k), y / (opt.rough * k)) - 0.55) * (opt.roughAmp ?? 14) * k); }
  if (opt.billow) { const [sc, amp] = opt.billow, n1 = noise2((opt.seed ?? 4) + 21), n2 = noise2((opt.seed ?? 4) + 22), bl = (n, x, y) => 1 - Math.abs(2 * n(x, y) - 1); for (let i = 0; i < h.length; i++) if (h[i] > 0) { const x = i % W / k, y = ((i / W) | 0) / k, e = Math.min(1, h[i] / (amp * k * 0.8)); h[i] = Math.max(0, h[i] + e * amp * k * ((bl(n1, x / sc, y / sc) - 0.6) + 0.5 * (bl(n2, x / sc * 2.3, y / sc * 2.3) - 0.6))); } }
  if (opt.warp) { const a1 = opt.warp * k, n1 = noise2((opt.seed ?? 4) + 11), n2 = noise2((opt.seed ?? 4) + 12), o = new Float32Array(h.length), s1 = 150 * k, s2 = 46 * k; for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const wx = (n1(x / s1, y / s1) - 0.5) * a1 * 2 + (n2(x / s2, y / s2) - 0.5) * a1 * 0.7, wy = (n1(x / s1 + 31, y / s1 + 17) - 0.5) * a1 * 2 + (n2(x / s2 + 5, y / s2 + 23) - 0.5) * a1 * 0.7, X = Math.round(x + wx), Y = Math.round(y + wy); o[y * W + x] = X >= 0 && Y >= 0 && X < W && Y < Hh ? h[Y * W + X] : 0; } return o; }
  return h; }

/**
 * Paint a height field onto g (unscaled context of a W x Hh canvas).
 * opt: L [x,y,z] toward the light, cols { hi, base, shade, deep } (each may be a function of y in 0..1), black (tone below which it is solid ink), k, R, feather, line
 */
export function paint(g, W, Hh, h, opt) { const k = opt.k, N = W * Hh, L = (l => { const m = Math.hypot(...l); return l.map(v => v / m); })(opt.L), hs = boxBlur(h, W, Hh, (opt.fine ?? 1.6) * k, 2), hb = boxBlur(h, W, Hh, (opt.broad ?? 16) * k, 2), tone = new Float32Array(N), own = new Uint8Array(N), black = new Uint8Array(N), mask = new Uint8Array(N), nz = noise2(opt.seed ?? 8), fb = fbm((opt.seed ?? 8) + 1, 3);
  for (let i = 0; i < N; i++) mask[i] = h[i] > 0.6 * k ? 1 : 0; const d = distance(mask, W, Hh, 1), s = Math.max(1, Math.round(2 * k)), bw = opt.broadW ?? 0.45;
  for (let y = s; y < Hh - s; y++) for (let x = s; x < W - s; x++) { const i = y * W + x; if (!mask[i]) continue; const gx = (hs[i + s] - hs[i - s]) / (2 * s), gy = (hs[i + s * W] - hs[i - s * W]) / (2 * s), l = Math.hypot(gx, gy, 1), bx = (hb[i + s] - hb[i - s]) / (2 * s) * 2.2, by = (hb[i + s * W] - hb[i - s * W]) / (2 * s) * 2.2, bl = Math.hypot(bx, by, 1);
    tone[i] = (1 - bw) * (-gx * L[0] - gy * L[1] + L[2]) / l + bw * (-bx * L[0] - by * L[1] + L[2]) / bl + (fb(x / (60 * k), y / (60 * k)) - 0.5) * (opt.mottle ?? 0.16); own[i] = 1; }
  const im = g.getImageData(0, 0, W, Hh), D = im.data, ink = hex(opt.ink ?? INK), cols = ['hi', 'base', 'shade', 'deep'].map(n => { const c = opt.cols[n]; return typeof c === 'function' ? c : (v => () => v)(hex(c)); }), bt = opt.black ?? -0.35, cuts = opt.cuts ?? [0.5, 0.16, -0.14], lineW = opt.line ?? 1, glow = opt.glow, under = opt.under;
  for (let y = 0; y < Hh; y++) { const fy = y / Hh, [hi, base, shade, deep] = cols.map(f => f(fy)); for (let x = 0; x < W; x++) { const i = y * W + x; if (!mask[i]) continue; const t = tone[i], o = i * 4; let c;
    if (t > cuts[0]) c = mix(base, hi, 0.55 + 0.45 * sstep(cuts[0], 0.95, t)); else if (t > cuts[1]) c = mix(shade, base, 0.7 + 0.3 * sstep(cuts[1], cuts[0], t)); else if (t > cuts[2]) c = mix(deep, shade, 0.6 + 0.4 * sstep(cuts[2], cuts[1], t)); else c = mix(ink, deep, 0.55 + 0.45 * sstep(bt, cuts[2], t));
    if (t < bt) { c = ink; black[i] = 1; }
    if (glow) { const q = glow(x / k, y / k, t); if (q) c = mix(c, q[0], q[1]); }
    if (under && fy > under.from && t < cuts[1]) { const s2 = Math.max(1, Math.round(3 * k)), gy = hs[Math.min(N - 1, i + s2 * W)] - hs[Math.max(0, i - s2 * W)], gx = hs[i + s2] - hs[i - s2]; if (gy < -Math.abs(gx) * 0.7 && d[i] < under.w * k * (0.4 + 1.2 * nz(x / (50 * k), y / (50 * k) + 7)) * sstep(under.from, under.to ?? 1, fy)) { c = under.col; black[i] = 0; } }
    // brush outline: heavy where the edge turns from the light, lost where it faces it; creases between billows
    const sh = sstep(0.45, -0.25, t), lw = k * lineW * (0.5 + 3.2 * sh) * (0.7 + 0.6 * nz(x / (40 * k), y / (40 * k))); if (d[i] < lw && sh > 0.12) c = ink;
    else if (sh > 0.25) { const q = Math.round(2.5 * k), lap = hs[i - q] + hs[i + q] + hs[i - q * W] + hs[i + q * W] - 4 * hs[i]; if (lap > (opt.crease ?? 1.5) * k * (1.6 - sh)) c = ink; }
    const a = clamp(d[i] / (1.2 * k)) * (opt.alpha ? opt.alpha(x / k, y / k, h[i] / k) : 1), ia = D[o + 3] / 255, oa = a + ia * (1 - a); if (oa <= 0) continue; D[o] = (c[0] * a + D[o] * ia * (1 - a)) / oa; D[o + 1] = (c[1] * a + D[o + 1] * ia * (1 - a)) / oa; D[o + 2] = (c[2] * a + D[o + 2] * ia * (1 - a)) / oa; D[o + 3] = oa * 255; } }
  g.putImageData(im, 0, 0);
  if (opt.feather !== 0) { if (opt.alpha) g.globalCompositeOperation = 'source-atop'; const lx = L[0] / (Math.hypot(L[0], L[1]) || 1), ly = L[1] / (Math.hypot(L[0], L[1]) || 1), fd = opt.featherDir ?? 0.65; featherTone(g, W, Hh, tone, own, black, k, opt.R, { step: opt.featherStep ?? 5, len: opt.feather ?? 1, col: opt.ink ?? INK, seed: opt.seed, dir: (i, x, y, gx, gy) => { const dx = gx * (1 - fd) + lx * fd, dy = gy * (1 - fd) + ly * fd, l = Math.hypot(dx, dy); return l < 0.25 ? null : [dx / l, dy / l]; } }); g.globalCompositeOperation = 'source-over'; }
  return { tone, mask };
}
