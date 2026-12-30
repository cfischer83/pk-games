// The hiding place in the old forest (the story's group shot): flat tones with hard edges, tapered ink on the nearer forms,
// everything far losing itself in pale mist. One light: the mist glowing in the middle.
//   npx electron tools/canvas.mjs tools/art/comic/env/camp.js bg|mid|near|ledge|all [draft]
//   -> camp_bg (far forest, opaque), camp_mid (trunks, boulders, undergrowth), camp_near (a dark frame of leaves), camp_ledge (the rock they stand on)
// camp_ledge keeps the outlines of ledge.webp (tools/art/comic/heroes/ledge.js): the heroes' feet stand on those tops.
import { setup, done, mix, hex, css, clamp, lerp, sstep, rng, noise2, curve, grain, atop, vgrad, rgrad } from './kit.js';

const TAU = Math.PI * 2;
const V = c => typeof c === 'string' ? hex(c) : c, K = (c, a = 1) => typeof c === 'string' && a === 1 ? c : css(V(c), a), tone = (a, b, k) => mix(V(a), V(b), k);
const mixP = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const trace = (g, P, close = true) => { g.beginPath(); for (let i = 0; i < P.length; i++) i ? g.lineTo(P[i][0], P[i][1]) : g.moveTo(P[i][0], P[i][1]); if (close) g.closePath(); };
const fill = (g, P, c) => { trace(g, P); g.fillStyle = K(c); g.fill(); };
const fillAll = (g, S, c) => { g.fillStyle = K(c); for (const P of S) { trace(g, P); g.fill(); } };
const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
const orient = P => area(P) < 0 ? P.slice().reverse() : P;
const clipTo = (g, S) => { g.beginPath(); for (const P of S) { P.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); } g.clip(); };
/** Ink laid under a group of shapes, so their union gets one outline; 'off' pushes it to the shadow side, where the line grows heavy. */
function under(g, S, ink, w, off) { if (!w || !ink) return; g.save(); g.strokeStyle = g.fillStyle = K(ink); g.lineWidth = w * 2; g.lineJoin = 'round'; for (const P of S) { trace(g, P); g.stroke(); } if (off) { g.translate(off[0], off[1]); for (const P of S) { trace(g, P); g.stroke(); g.fill(); } } g.restore(); }
/** A band along a line, with a width at every point (a number list or a function of 0..1). */
function ribbon(P, W) { const n = P.length, A = [], B = []; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (typeof W === 'function' ? W(i / (n - 1)) : W[i]) / 2, x = -(b[1] - a[1]) / l * w, y = (b[0] - a[0]) / l * w; A.push([P[i][0] + x, P[i][1] + y]); B.push([P[i][0] - x, P[i][1] - y]); } return [...A, ...B.reverse()]; }
/** Pen line: swells in the middle (mode 0) or starts heavy and runs out to nothing (mode 1). */
function pen(g, P, w, c, mode = 0) { fill(g, ribbon(P, t => mode ? w * Math.pow(1 - t, 0.9) + 0.4 : w * Math.pow(Math.sin(Math.PI * clamp(t * 0.94 + 0.03)), 0.6) + 0.3), c); }
/** One leaf: from (x, y) along angle a; widest two fifths of the way, pointed. */
function leafP(x, y, a, len, wid, bend = 0, n = 7) { const P = [], Q = [], ca = Math.cos(a), sa = Math.sin(a); for (let i = 0; i <= n; i++) { const s = i / n, u = s * len, hw = wid / 2 * Math.sin(Math.PI * Math.pow(s, 0.75)), off = bend * len * s * s; P.push([x + u * ca - (off + hw) * sa, y + u * sa + (off + hw) * ca]); Q.push([x + u * ca - (off - hw) * sa, y + u * sa + (off - hw) * ca]); } return [...P, ...Q.reverse()]; }
function chamfer(P, F, R) { const out = [], n = P.length; for (let i = 0; i < n; i++) { const f = F[i]; if (!f) { out.push(P[i]); continue; } const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; out.push(mixP(P[i], a, f * (0.7 + 0.6 * R())), mixP(P[i], b, f * (0.7 + 0.6 * R()))); } return out; }
const glowAt = (g, x, y, r, sy, stops) => { g.save(); g.translate(x, y); g.scale(1, sy); g.fillStyle = rgrad(g, 0, 0, r, stops); g.fillRect(-r, -r, r * 2, r * 2); g.restore(); };

// ---- colour ---------------------------------------------------------------------------------------
const MIST = hex('#7c9f97'), GLOW = hex('#98b9a8'), DEEP = hex('#172a30'), INK = '#0a1317';
/** The same paint seen through more mist. */
const hazed = (c, k, to = MIST) => Object.fromEntries(Object.entries(c).map(([n, v]) => [n, v ? tone(v, to, k) : v]));
const BARK = { base: '#22383b', lite: '#3f5f58', shade: '#162a2e', deep: '#0e1c20', ink: INK, moss: '#3a5c42', mossL: '#5d7c4d', mossD: '#233f37' };
const ROCK = { top: '#8c9c95', base: '#5d6c6f', alt: '#6b7b7a', shade: '#3f4e55', deep: '#28363d', ink: INK, moss: '#3f5d43', mossL: '#587850', mossD: '#2a4439' };
const FERN = { dark: '#1b3a35', base: '#2e5a49', lite: '#4f8260', ink: INK };
const LEAF = { dark: '#10232a', base: '#1a3438', lite: '#284a48' };

// ---- growing things -------------------------------------------------------------------------------
/** One tier of leaves: a smooth back and a fringe hanging from its lower edge, the leaves swelling and shrinking in groups. */
function tier(R, x, y, rx, ry, o = {}) { const rot = o.rot ?? 0, cr = Math.cos(rot), sr = Math.sin(rot), at = (a, k = 1) => { const ex = Math.cos(a) * rx * k, ey = Math.sin(a) * ry * k; return [x + ex * cr - ey * sr, y + ex * sr + ey * cr]; }, ph = R() * 9, lf = o.leaf ?? ry * 0.7, body = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; body.push(at(a, 1 + 0.08 * Math.sin(i * 2.3 + ph) - (Math.sin(a) > 0 ? 0.14 : 0))); } const polys = [curve(body, true, 4)];
  const m = Math.max(5, Math.round(rx * 2.3 / (lf * 0.4))), per = 3.2 + 2.2 * R();
  for (let i = 0; i < m; i++) { const a = Math.PI * (-0.06 + 1.12 * (i + 0.5) / m), ln = lf * (0.45 + 0.85 * Math.abs(Math.sin(i * Math.PI / per + ph)) ** 0.8) * (0.85 + 0.3 * R()), d = Math.atan2(Math.sin(a) * 0.55 + (o.hang ?? 0.85), Math.cos(a) * 0.95) + rot * 0.5 + (R() - 0.5) * 0.22, b = at(a, 0.78);
    polys.push(leafP(b[0], b[1], d, ln, ln * (0.5 + 0.12 * R()), (R() - 0.5) * 0.22, 6)); }
  for (let i = 0, k = 1 + (R() * 2 | 0); i < k; i++) { const a = -Math.PI * (0.18 + 0.64 * (i + R()) / k), b = at(a, 0.86), nl = 2 + (R() * 2 | 0); for (let q = 0; q < nl; q++) { const ln = lf * (0.5 + 0.4 * R()); polys.push(leafP(b[0] + (q - nl / 2) * lf * 0.3, b[1], a + (q - (nl - 1) / 2) * 0.5 + rot, ln, ln * 0.5, 0, 6)); } }
  return polys; }
/**
 * A bough of leaves: tiers stepping along a line, the upper lying over the lower; each has its dark underside showing below and
 * its lit top. c: dark, base, lite (optional), ink (optional). lit = which way the light lies (-1 left, 1 right).
 */
function bough(g, R, x, y, len, ang, size, c, o = {}) { const n = o.n ?? Math.max(2, Math.round(len / (size * 0.85)) + 1), T = [], lit = o.lit ?? 0;
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5, s = size * (0.72 + 0.45 * Math.sin(Math.PI * (0.12 + 0.76 * t))) * (0.82 + 0.36 * R()); T.push([x + Math.cos(ang) * len * t + (R() - 0.5) * size * 0.45, y + Math.sin(ang) * len * t + (R() - 0.5) * size * 0.5, s, s * (0.46 + 0.2 * R()), (R() - 0.5) * 0.36 + Math.sin(ang) * 0.2, (R() * 1e6) | 0]); }
  T.sort((a, b) => b[1] - a[1]);
  if (c.ink) { const all = []; for (const [tx, ty, rx, ry, rot, sd] of T) all.push(...tier(rng(sd), tx, ty + ry * 0.34, rx, ry, { rot, leaf: o.leaf }), ...tier(rng(sd), tx, ty, rx, ry, { rot, leaf: o.leaf })); under(g, all, c.ink, o.lw ?? 3); }
  for (const [tx, ty, rx, ry, rot, sd] of T) { fillAll(g, tier(rng(sd), tx, ty + ry * 0.34, rx, ry, { rot, leaf: o.leaf }), c.dark); fillAll(g, tier(rng(sd), tx, ty, rx, ry, { rot, leaf: o.leaf }), c.base);
    if (c.lite) fillAll(g, tier(rng(sd + 7), tx + lit * rx * 0.16, ty - ry * 0.3, rx * 0.7, ry * 0.48, { rot, leaf: (o.leaf ?? ry * 0.7) * 0.8 }), c.lite); } }
/** A branch that bends at its joints and throws smaller ones to alternate sides. Returns the shapes and where the twigs end. */
function limb(R, x, y, ang, len, w, o = {}, out = { polys: [], tips: [] }, depth = 0) { const pts = [[x, y]], n = o.n ?? 6; let a = ang, px = x, py = y;
  for (let i = 0; i < n; i++) { const sl = len / n * (0.7 + 0.6 * R()); a += (R() - 0.5) * (o.kink ?? 0.5) + (o.curl ?? 0); px += Math.cos(a) * sl; py += Math.sin(a) * sl; pts.push([px, py]); }
  const P = curve(pts, false, 5), m = P.length; out.polys.push(ribbon(P, t => w * Math.pow(1 - t, 0.75) + (o.tip ?? 1.5))); out.tips.push(P[m - 1]);
  if (depth < (o.depth ?? 2)) { const k = (o.twigs ?? 2) + (R() * 2 | 0); for (let j = 0; j < k; j++) { const t = 0.28 + 0.62 * (j + R() * 0.7) / k, i = Math.min(m - 2, Math.floor(t * (m - 1))), p = P[i], dir = Math.atan2(P[i + 1][1] - p[1], P[i + 1][0] - p[0]), sgn = (j + depth) % 2 ? 1 : -1;
      limb(R, p[0], p[1], dir + sgn * (0.5 + 0.5 * R()), len * (0.42 + 0.25 * R()) * (1 - t * 0.35), w * Math.pow(1 - t, 0.75) * 0.7 + 1, o, out, depth + 1); } }
  return out; }
/** One fern frond: a rib that rises and droops, leaflets longest low down and running out to a point. */
function frond(R, x, y, ang, len, o = {}) { const n = 14, P = [[x, y]], droop = (o.droop ?? 0.9) * (ang >= 0 ? 1 : -1); let px = x, py = y;
  for (let i = 1; i <= n; i++) { const a = ang + droop * Math.pow(i / n, 1.6) * (0.6 + Math.abs(ang) * 0.5); px += Math.sin(a) * len / n; py -= Math.cos(a) * len / n; P.push([px, py]); }
  const polys = [ribbon(P, t => (len * 0.022 + 1) * (1 - t) + 0.6)], m = Math.max(8, Math.round(len / (o.gap ?? (len * 0.036 + 5)))), maxL = len * (o.wide ?? 0.24);
  for (let k = 1; k < m; k++) { const s = 0.1 + 0.9 * k / m, f = s * n, i = Math.min(n - 1, Math.floor(f)), q = f - i, bx = lerp(P[i][0], P[i + 1][0], q), by = lerp(P[i][1], P[i + 1][1], q), dir = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]),
      pl = maxL * (s < 0.24 ? lerp(0.5, 1, (s - 0.1) / 0.14) : Math.pow(1 - (s - 0.24) / 0.76, 0.8)) * (0.9 + 0.2 * R()) + 2, sp = lerp(1.25, 0.62, s);
    for (const sd of [-1, 1]) polys.push(leafP(bx, by, dir + sd * sp, pl, pl * 0.36 + 1.5, -sd * 0.18, 5)); }
  return { polys, P }; }
/** A fern: fronds from one crown, the outer ones low and dark, the inner ones upright and catching the light. */
function fern(g, R, x, y, size, c, o = {}) { const n = o.n ?? 7, spread = o.spread ?? 1.25, list = [];
  for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; list.push({ ang: u * spread + (R() - 0.5) * 0.24 + (o.turn ?? 0), len: size * (1 - 0.3 * Math.abs(u) ** 1.5) * (0.72 + 0.36 * R()), back: Math.abs(u) + R() * 0.25 }); }
  list.sort((a, b) => b.back - a.back);
  list.forEach((f, i) => { const fr = frond(R, x + f.ang * size * 0.05, y, f.ang, f.len, o), k = i / (list.length - 1 || 1), col = k < 0.36 ? c.dark : k < 0.74 ? c.base : c.lite; under(g, fr.polys, c.ink, o.lw ?? 0); fillAll(g, fr.polys, col); pen(g, fr.P, size * 0.016 + 1.2, k < 0.36 ? c.base : c.dark, 1); }); }
/** A low plant of broad leaves. */
function broad(g, R, x, y, size, c, o = {}) { const n = o.n ?? 7, L = []; for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1; L.push({ a: -Math.PI / 2 + u * 1.25 + (R() - 0.5) * 0.2, len: size * (0.62 + 0.42 * R()) * (1 - 0.22 * Math.abs(u)), u }); }
  L.sort((a, b) => Math.abs(b.u) - Math.abs(a.u)); for (const l of L) { const bend = l.u * 0.3, P = leafP(x + l.u * size * 0.06, y, l.a, l.len, l.len * 0.44, bend, 9); under(g, [P], c.ink, o.lw ?? 0); fill(g, P, Math.abs(l.u) > 0.6 ? c.dark : c.base);
    g.save(); trace(g, P); g.clip(); fill(g, leafP(x + l.u * size * 0.06, y, l.a + (o.lit ?? 1) * 0.2, l.len * 0.97, l.len * 0.3, bend, 9), Math.abs(l.u) > 0.6 ? c.base : c.lite); g.restore(); pen(g, leafP(x + l.u * size * 0.06, y, l.a, l.len * 0.8, 0, bend, 9).slice(0, 10), size * 0.02 + 1, c.dark, 1); } }
/** A tuft of grass blades. */
function grass(g, R, x, y, size, c, o = {}) { const n = o.n ?? 7; for (let i = 0; i < n; i++) { const u = (i + R() * 0.6) / n * 2 - 1, len = size * (0.5 + 0.6 * R()), P = [[x + u * size * 0.14, y]]; let px = P[0][0], py = y; for (let k = 1; k <= 6; k++) { const a = u * 0.8 + u * 1.0 * (k / 6) ** 2; px += Math.sin(a) * len / 6; py -= Math.cos(a) * len / 6; P.push([px, py]); }
    const poly = ribbon(P, t => (size * 0.07 + 1.5) * (1 - t) ** 0.8 + 0.3); under(g, [poly], c.ink, o.lw ?? 0); fill(g, poly, i % 3 === 0 ? c.lite : i % 3 === 1 ? c.base : c.dark); } }

/**
 * A tree trunk from the ground (o.y) up out of the picture. o: x, w, lean, bow, taper, flare, roots [[side, reach, drop]], stubs [[t, side, len]],
 * knots [[t, u]], limbs (shapes joined to it), lit (+1 light from the right), detail 0 silhouette, 1 two tones, 2 bark; moss = how high it climbs.
 */
function trunk(g, R, o) { const c = o.c, y0 = o.y, y1 = o.top ?? -60, H = y0 - y1, n = Math.max(10, Math.ceil(H / 34)), nz = noise2(o.seed ?? 1), w = o.w, lit = o.lit ?? 1, det = o.detail ?? 2, lw = o.lw ?? 0, L = [], Rr = [], C = [];
  const flL = (o.flare ?? 0.4) * (0.6 + 0.8 * R()), flR = (o.flare ?? 0.4) * (0.6 + 0.8 * R()), bump = o.bump ?? 0.17;
  for (let i = 0; i <= n; i++) { const t = i / n, y = lerp(y0, y1, t), cx = o.x + (o.lean ?? 0) * t + (o.bow ?? 0) * Math.sin(Math.PI * t) + (nz(t * 2.3, 0.5) - 0.5) * w * (o.wob ?? 0.3), h = w / 2 * lerp(1, o.taper ?? 0.72, Math.pow(t, 0.8)), e = Math.exp(-(y0 - y) / (w * 0.75));
    C.push([cx, y, h]); L.push([cx - h - (nz(t * 7.1 + 3, 2.5) - 0.5) * w * bump - (nz(t * 19 + 1, 8.5) - 0.5) * w * bump * 0.35 - w * flL * e, y]); Rr.push([cx + h + (nz(t * 6.3 + 9, 6.5) - 0.5) * w * bump + (nz(t * 17 + 4, 3.5) - 0.5) * w * bump * 0.35 + w * flR * e, y]); }
  const extra = [];
  for (const [sd, reach, drop] of o.roots ?? []) { const h0 = w / 2, wig = (R() - 0.5) * w * 0.16, P = curve([[o.x + sd * h0 * 0.5, y0 - w * (0.4 + 0.2 * R())], [o.x + sd * (h0 + w * reach * 0.3), y0 - w * 0.2 + wig], [o.x + sd * (h0 + w * reach * 0.68), y0 - w * 0.07 + drop * 0.35 - wig], [o.x + sd * (h0 + w * reach), y0 + drop]], false, 6); extra.push(ribbon(P, t => w * 0.34 * Math.pow(1 - t, 0.9) + w * 0.035)); }
  for (const [t, sd, len] of o.stubs ?? []) { const i = Math.round(t * n), e = sd < 0 ? L[i] : Rr[i], a = -Math.PI / 2 + sd * (0.8 + 0.3 * R()), th = w * 0.2, dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx, bx = e[0] - sd * w * 0.14, by = e[1], at = (u, v) => [bx + dx * u + px * v, by + dy * u + py * v];
    extra.push([at(-th * 0.2, -th * 1.2), at(len * 0.6, -th * 0.6), at(len * 0.98, -th * 0.5), at(len * 1.1, -th * 0.16), at(len * 0.98, th * 0.02), at(len * 1.04, th * 0.34), at(len * 0.9, th * 0.46), at(len * 0.5, th * 0.62), at(-th * 0.2, th * 1.3)]); }
  const shapes = [[...L, ...Rr.slice().reverse()], ...extra, ...(o.limbs ?? [])].map(orient), dir = lit > 0 ? 1 : -1, E2 = lit > 0 ? Rr : L;
  under(g, shapes, c.ink, lw, [-dir * lw * 0.55, lw * 0.3]); fillAll(g, shapes, c.base); if (det < 1) return { L, Rr, C };
  g.save(); clipTo(g, shapes);
  // the shade side and the lit edge both step along the bark plates
  const sh = []; let step = 0; for (let i = 0; i <= n; i++) { if (R() < 0.32) step = (R() - 0.45) * 0.22; sh.push([C[i][0] - dir * (C[i][2] - w * ((o.shade ?? 0.3) + step) * lerp(1.2, 0.85, i / n)), C[i][1]]); }
  fill(g, [[sh[0][0], y0 + 300], ...sh, [C[n][0] - dir * w * 4, y1], [C[0][0] - dir * w * 4, y0 + 300]], c.shade);
  { const Q = []; let ww = 0, run = 1 + (R() * 3 | 0); for (let i = 0; i <= n; i++) { if (run-- <= 0) { ww = ww ? 0 : w * (0.06 + 0.08 * R()); run = ww ? 4 + (R() * 11 | 0) : (R() * 2.4 | 0); } Q.push([E2[i][0] - dir * ww * lerp(1.35, 0.9, i / n), E2[i][1]]); } fill(g, [...Q, ...E2.map(q => [q[0] + dir * 8, q[1]]).reverse()], c.lite); }
  if (det > 1) { const nb = o.bark ?? Math.round(H * w / 30000);
    for (let b = 0; b < nb; b++) { const ln = 2 + (R() * 7 | 0), i0 = Math.floor(R() * 0.92 * n), u = lerp(-0.2, 0.62, (b + R()) / nb), P = []; if (i0 + ln > n) continue; for (let k = 0; k <= ln; k++) { const q = C[i0 + k]; P.push([q[0] + dir * u * q[2] + Math.sin(k * 1.3 + b) * w * 0.012, q[1]]); } pen(g, P, w * 0.03 + 2.5, c.shade, 0); }
    for (let b = 0; b < nb * 0.5; b++) { const ln = 2 + (R() * 5 | 0), i0 = Math.floor(R() * 0.92 * n), u = lerp(-0.95, -0.45, R()), P = []; if (i0 + ln > n) continue; for (let k = 0; k <= ln; k++) { const q = C[i0 + k]; P.push([q[0] + dir * u * q[2], q[1]]); } pen(g, P, w * 0.03 + 2.5, c.deep, 0); }
    for (const [t, u] of o.knots ?? []) { const q = C[Math.round(t * n)], kx = q[0] + dir * u * q[2], ky = q[1], r = w * 0.085; g.fillStyle = K(c.deep); g.beginPath(); g.ellipse(kx, ky, r * 0.8, r * 1.25, 0.15, 0, TAU); g.fill();
      for (const sd of [-1, 1]) pen(g, curve([[kx + sd * r * 0.5, ky - r * 3.4], [kx + sd * r * 1.7, ky - r * 0.4], [kx + sd * r * 1.5, ky + r * 1.2], [kx + sd * r * 0.4, ky + r * 3.6]], false, 6), r * 0.42, sd * dir > 0 ? c.shade : c.deep, 0); } }
  if (o.moss) { const x0 = o.x - w * 2.6, x1 = o.x + w * 2.6, lob = [], N = 220, B = []; for (let u = 0; u < 1;) { const wl = 0.05 + 0.08 * R(); lob.push([u, wl, 0.3 + 0.7 * R()]); u += wl * (0.8 + 0.4 * R()); }
    for (let i = 0; i <= N; i++) { const u = i / N, xx = lerp(x0, x1, u), sd = (xx - o.x) / w * -dir, ev = w * o.moss * clamp(0.55 + 0.5 * sd - 0.25 * sd * sd, 0.12, 1); let d = 0.15; for (const [uc, wl, hh] of lob) { const q = (u - uc) / (wl / 2); if (Math.abs(q) < 1) d = Math.max(d, hh * Math.sqrt(1 - q * q)); } B.push([xx, y0 - ev * d]); }
    const M = [[x0, y0 + 300], ...B, [x1, y0 + 300]]; fill(g, M, c.mossL); g.save(); g.translate(0, w * 0.04 + 5); fill(g, M, c.moss); g.translate(0, w * o.moss * 0.4); fill(g, M, c.mossD); g.restore(); }
  g.restore(); return { L, Rr, C }; }

/**
 * A boulder seen a little from above: a top face that takes the light, a front, a side in shade, worn corners; moss lies on the top
 * and hangs over the front in cushions much wider than they are deep. o: x, y (foot), w, h, lit (-1 light from the left), tilt, skew,
 * moss 0..1 (how far along the top it reaches), cracks, soft (corners worn twice)
 */
function rock(g, R, o) { const { w, h, c } = o, lw = o.lw ?? 5, j = (a, b) => lerp(a, b, R()), f = (o.round ?? 0.26) * j(0.75, 1.25), big = Math.max(w, h) * 3, sk = o.skew ?? j(-0.6, 0.6);
  const B0 = [-w / 2 - w * j(0, 0.05), 50], LK = [-w / 2 + w * j(0, 0.1), -h * j(0.3, 0.55)], TL = [-w / 2 + w * j(0.12, 0.26), -h + Math.min(h * 0.28, w * j(0.04, 0.2))], T1 = [w * (sk * 0.24 + j(-0.05, 0.05)), -h - Math.min(h, w) * j(-0.03, 0.04)], TR = [w / 2 - w * j(0.1, 0.22), -h + Math.min(h * 0.2, w * j(0.03, 0.14))], RK = [w / 2 - w * j(-0.03, 0.05), -h * j(0.36, 0.6)], B1 = [w / 2 + w * j(0, 0.05), 50];
  let sil = chamfer([B0, LK, TL, T1, TR, RK, B1], [0, f, f, f * 0.5, f, f, 0], R); if (o.soft) sil = chamfer(sil, sil.map((q, i) => i && i < sil.length - 1 ? 0.2 : 0), R);
  const Cc = [TR[0] - w * j(0.15, 0.25), TR[1] + Math.min(h * j(0.15, 0.26), w * j(0.1, 0.2))], RS = mixP(LK, TL, j(0.4, 0.75)), TRx = mixP(Cc, TR, 1.8);
  const ridge = [RS, [lerp(RS[0], Cc[0], 0.3 + j(-0.06, 0.06)), lerp(RS[1], Cc[1], 0.3) + h * j(-0.01, 0.05)], [lerp(RS[0], Cc[0], 0.68 + j(-0.06, 0.06)), lerp(RS[1], Cc[1], 0.68) + h * j(-0.02, 0.045)], Cc];
  const K1 = [Cc[0] + w * j(-0.03, 0.05), -h * j(0.28, 0.44)], SB = [K1[0] + w * j(-0.05, 0.03), 50];
  g.save(); g.translate(o.x, o.y); if (o.tilt) g.rotate(o.tilt); if ((o.lit ?? -1) > 0) g.scale(-1, 1);
  under(g, [sil], c.ink, lw, [lw * 0.5, lw * 0.5]); g.save(); trace(g, sil); g.clip();
  g.fillStyle = K(c.base); g.fillRect(-big, -big, big * 2, big * 2);
  let facet = null; if (R() < (o.facet ?? 0.75)) { const q = ridge[1], k1 = [q[0] - w * j(0.02, 0.1), -h * j(0.22, 0.36)], k2 = [k1[0] - w * j(-0.03, 0.1), 50]; fill(g, [[-big, RS[1]], RS, q, k1, k2, [-big, 50]], c.alt); facet = [q, k1, k2]; }
  fill(g, [Cc, TRx, [big, TRx[1]], [big, 50], SB, K1], c.shade);
  fill(g, [[SB[0] - w * 0.06, 50], [K1[0] + w * 0.05, -h * j(0.07, 0.13)], [big, -h * j(0.14, 0.22)], [big, 50]], c.deep);
  fill(g, [[-big, RS[1]], ...ridge, TRx, [TRx[0], -big], [-big, -big]], c.top);
  if (lw) { pen(g, ridge, lw * 0.85, c.ink, 0); pen(g, [Cc, K1, SB], lw * 0.9, c.ink, 1); pen(g, [Cc, TR], lw * 0.6, c.ink, 0); if (facet) pen(g, facet, lw * 0.6, c.ink, 1); } else pen(g, [Cc, K1, SB], 3, c.deep, 1);
  for (let i = 0, nc = o.cracks ?? 2; i < nc; i++) { const u = (i + j(0.2, 0.8)) / nc * 0.9, fq = u * 3, k = Math.min(2, Math.floor(fq)), S = mixP(ridge[k], ridge[k + 1], fq - k), P = [S]; let px = S[0], py = S[1]; for (let q = 0, nk = 2 + (R() * 2 | 0); q < nk; q++) { px += w * j(-0.05, 0.05); py += h * j(0.08, 0.17); P.push([px, py]); } pen(g, P, (lw || 3) * 1.1, lw ? c.ink : c.shade, 1); if (R() < 0.6) pen(g, [P[1], [P[1][0] + w * j(0.03, 0.07) * (R() < 0.5 ? -1 : 1), P[1][1] + h * j(0.04, 0.09)]], (lw || 3) * 0.7, lw ? c.ink : c.shade, 1); }
  if (o.moss) { const N = 200, lob = [], ext = 1.3, nzm = noise2((R() * 1e5) | 0), rp = u => { if (u <= 1) { const fq = clamp(u) * 3, k = Math.min(2, Math.floor(fq)); return mixP(ridge[k], ridge[k + 1], fq - k); } return mixP(Cc, TRx, (u - 1) / (ext - 1) * 0.6); };
    for (let u = -0.08; u < ext;) { const wl = j(0.16, 0.46); lob.push([u + wl / 2, wl, R() < 0.35 ? 0 : Math.min(h * j(0.04, 0.15), wl * w * 0.11)]); u += wl * j(0.95, 1.5); }
    const B = [], B2 = []; for (let i = 0; i <= N; i++) { const u = i / N * ext; let d = -h * 0.035; for (const [uc, wl, dl] of lob) { const q = (u - uc) / (wl / 2); if (Math.abs(q) < 1) d = Math.max(d, (dl + h * 0.035) * Math.sqrt(1 - q * q) - h * 0.035); } d += (nzm(u * 5.1, 7) - 0.5) * Math.min(h, w) * 0.03; const fade = o.moss < 1 ? sstep(o.moss, o.moss - 0.16, u / ext) : 1, q = rp(u); B.push([q[0], q[1] + d * fade - (1 - fade) * h * 0.5]); B2.push([q[0], q[1] - h * (0.085 + 0.11 * (nzm(u * 2.4, 1) - 0.5)) - (1 - fade) * h * 0.5]); }
    const M = [[-big, B[0][1]], ...B, [big, B[N][1]], [big, -big], [-big, -big]]; g.save(); g.translate(0, (lw || 3) * 0.8 + 3); fill(g, M, c.mossD); g.restore(); fill(g, M, c.moss); fill(g, [[-big, B2[0][1]], ...B2, [big, B2[N][1]], [big, -big], [-big, -big]], c.mossL); }
  g.restore(); g.restore(); }

// ---- camp_bg: the far forest ----------------------------------------------------------------------
function paintBg(env) { const W = 3400, Hh = 1700, p = setup(env, W, Hh, '#4a6f6a'), g = p.g, GX = 1880, GY = 740;
  g.fillStyle = vgrad(g, 0, Hh, [[0, '#2a4848'], [0.2, '#4a726d'], [0.46, '#71968e'], [0.7, '#5d847c'], [1, '#34524e']]); g.fillRect(0, 0, W, Hh);
  glowAt(g, GX, GY, 1300, 0.78, [[0, K(GLOW, 0.95)], [0.4, K(GLOW, 0.55)], [1, K(GLOW, 0)]]);
  const far = k => tone(MIST, DEEP, k), side = x => x < GX ? 1 : -1;
  const veil = (y0, y1, a) => { g.fillStyle = vgrad(g, y0, y1, [[0, K(MIST, 0)], [1, K(MIST, a)]]); g.fillRect(0, y0, W, Hh - y0); glowAt(g, GX, y1 - 60, 1200, 0.3, [[0, K(GLOW, a * 0.7)], [1, K(GLOW, 0)]]); };
  // the far rock faces
  const cliff = { top: far(0.1), base: far(0.3), alt: far(0.22), shade: far(0.42), deep: far(0.5), moss: far(0.34), mossL: far(0.2), mossD: far(0.44) };
  rock(g, rng(41), { x: 250, y: 1200, w: 1000, h: 900, lit: 1, c: cliff, lw: 0, moss: 0.8, cracks: 3, round: 0.2 }); rock(g, rng(42), { x: 1150, y: 1200, w: 640, h: 640, lit: 1, c: cliff, lw: 0, moss: 0.8, cracks: 3, skew: 0.4 });
  rock(g, rng(43), { x: 3120, y: 1200, w: 980, h: 960, lit: -1, c: cliff, lw: 0, moss: 0.8, cracks: 3, round: 0.2 }); rock(g, rng(47), { x: 1990, y: 1200, w: 560, h: 520, lit: -1, c: cliff, lw: 0, moss: 0.8, cracks: 2, skew: -0.3 }); rock(g, rng(48), { x: 2560, y: 1200, w: 520, h: 560, lit: -1, c: cliff, lw: 0, moss: 0.7, cracks: 2 });
  veil(700, 1260, 0.42);
  // the farthest trunks: only shapes
  { const R = rng(5); for (const [x, w, lean] of [[60, 46, 20], [215, 30, -14], [338, 56, 30], [585, 34, 12], [742, 62, -26], [985, 40, 18], [1120, 30, -8], [1395, 54, 22], [1545, 32, -16], [1700, 44, 8], [1880, 30, 14], [2045, 58, -20], [2300, 36, 10], [2452, 48, -24], [2690, 30, 16], [2800, 60, -10], [3015, 38, 22], [3200, 52, -18], [3345, 34, 8]]) {
      const c = { base: far(0.2 + 0.1 * R()) }, lm = []; for (let k = 0, nk = 1 + (R() * 2 | 0); k < nk; k++) { const sd = R() < 0.5 ? -1 : 1, yy = 180 + R() * 620; lm.push(...limb(R, x + lean * (1 - yy / 1300), yy, -Math.PI / 2 + sd * (0.7 + 0.5 * R()), 180 + 220 * R(), w * 0.34, { depth: 1, kink: 0.6, curl: -sd * 0.05 }).polys); }
      trunk(g, R, { x, y: 1180, w, lean, c, detail: 0, seed: x, flare: 0.25, limbs: lm, wob: 0.5 }); } }
  // shafts of early light
  const shaft = (x, wd, a, len = 1350) => { const dx = -0.5 * len, gr = g.createLinearGradient(x, -40, x + dx, len); gr.addColorStop(0, K('#d6e6c4', 0)); gr.addColorStop(0.18, K('#d6e6c4', a)); gr.addColorStop(0.62, K('#d6e6c4', a * 0.7)); gr.addColorStop(1, K('#d6e6c4', 0)); g.fillStyle = gr; trace(g, [[x, -40], [x + wd, -40], [x + wd * 1.5 + dx, len], [x + dx - wd * 0.2, len]]); g.fill(); };
  shaft(1700, 150, 0.17); shaft(2040, 90, 0.2); shaft(2290, 240, 0.13); shaft(2700, 110, 0.11);
  // far crowns
  { const R = rng(8), c = { dark: far(0.36), base: far(0.29), lite: far(0.21) }; for (const [x, y, len, ang, size] of [[-60, 150, 520, 0.12, 200], [520, 40, 420, -0.1, 170], [1010, 150, 330, 0.25, 150], [1380, 30, 300, -0.05, 130], [2300, 40, 360, 0.1, 140], [2640, 170, 380, -0.2, 160], [3080, 120, 460, -0.1, 200]]) bough(g, R, x, y, len, ang, size, c, { lit: side(x) }); }
  veil(640, 1260, 0.42);
  // the second rank: two tones, bare limbs with leaves at their ends
  { const R = rng(6); for (const [x, w, lean, bow] of [[150, 118, 34, -20], [505, 84, -22, 14], [760, 100, 30, 10], [985, 70, -12, -8], [1500, 124, 26, 18], [2140, 92, -30, 12], [2575, 130, 18, -16], [2930, 80, -26, 10], [3285, 112, 20, 14]]) {
      const k = 0.5 + 0.1 * R(), c = { base: far(k), lite: tone(far(k), GLOW, 0.4), shade: far(k + 0.14) }, lf = { dark: far(k + 0.08), base: far(k - 0.03), lite: far(k - 0.14) }, tips = [], lm = [];
      for (let q = 0, nq = 2 + (R() * 2 | 0); q < nq; q++) { const sd = (q + (x | 0)) % 2 ? 1 : -1, yy = 150 + 520 * (q + R()) / nq, o = limb(R, x + lean * (1 - yy / 1250) + sd * w * 0.3, yy, -Math.PI / 2 + sd * (0.75 + 0.45 * R()), 240 + 260 * R(), w * 0.36, { depth: 2, kink: 0.6, curl: -sd * 0.04 }); lm.push(...o.polys); tips.push(o.tips[0], ...o.tips.slice(1).filter(() => R() < 0.5)); }
      trunk(g, R, { x, y: 1200, w, lean, bow, c, detail: 1, lit: side(x), seed: x + 3, flare: 0.3, limbs: lm, stubs: R() < 0.35 ? [[0.3 + 0.3 * R(), R() < 0.5 ? -1 : 1, w * 0.5]] : [] });
      for (const t of tips) if (t[1] < 640) bough(g, R, t[0] - 60, t[1], 120 + 120 * R(), (R() - 0.5) * 0.5, 80 + 40 * R(), lf, { lit: side(t[0]) }); } }
  shaft(1870, 120, 0.14, 1250); shaft(2480, 70, 0.12, 1200); shaft(1410, 80, 0.1, 1150);
  veil(780, 1290, 0.46);
  // the far floor: low growth standing out of the mist
  { const R = rng(9), nz = noise2(31), P = [[0, Hh]]; for (let x = 0; x <= W; x += 20) P.push([x, 1130 + (nz(x / 260, 1) - 0.5) * 70 + (nz(x / 60, 4) - 0.5) * 18]); P.push([W, Hh]); fill(g, P, far(0.62));
    const fc = { dark: far(0.7), base: far(0.6), lite: far(0.48) }; for (let x = 60; x < W; x += 150 + 190 * R()) fern(g, R, x, 1150 + 40 * R(), 90 + 70 * R(), fc, { n: 6 }); }
  // the third rank: dark, with bark, the nearest thing in this picture
  { const R = rng(7); for (const [x, w, lean, bow, stubs, knots] of [[-20, 250, 70, -30, [[0.42, 1, 110]], [[0.3, 0.1]]], [2060, 150, -44, 20, [], [[0.36, 0.2]]], [2710, 215, 36, -22, [[0.36, -1, 100]], [[0.55, 0]]], [3360, 240, -50, 24, [], [[0.4, -0.1]]]]) {
      const k = 0.8, c = { base: far(k), lite: tone(far(k), GLOW, 0.3), shade: far(k + 0.12), deep: far(k + 0.2), ink: far(1) }, lf = { dark: far(0.92), base: far(0.8), lite: far(0.64) }, tips = [], lm = [];
      for (let q = 0; q < 2; q++) { const sd = q ? side(x) : -side(x), yy = 210 + 330 * q + 80 * R(), o = limb(R, x + lean * (1 - yy / 1250) + sd * w * 0.3, yy, -Math.PI / 2 + sd * (0.9 + 0.35 * R()), 330 + 260 * R(), w * 0.3, { depth: 2, kink: 0.55, curl: -sd * 0.03 }); lm.push(...o.polys); tips.push(o.tips[0], ...o.tips.slice(1).filter(() => R() < 0.5)); }
      trunk(g, R, { x, y: 1230, w, lean, bow, c, detail: 2, lw: 2.5, lit: side(x), seed: x + 5, flare: 0.36, roots: [[-1, 0.8, 20], [1, 0.9, 26]], limbs: lm, stubs, knots, bark: 7 });
      for (const t of tips) if (t[1] < 700) bough(g, R, t[0] - 80, t[1], 160 + 140 * R(), (R() - 0.5) * 0.5, 100 + 50 * R(), lf, { lit: side(t[0]) }); } }
  veil(960, 1420, 0.4);
  // the crowns overhead, dark, open where the light comes down
  { const R = rng(12), c = { dark: far(1), base: far(0.88), lite: far(0.72) }; for (const [x, y, len, ang, size] of [[-120, 120, 620, 0.16, 260], [470, 30, 520, 0.05, 210], [1040, 30, 360, -0.16, 150], [2600, 40, 400, 0.14, 170], [3000, 170, 560, -0.14, 250]]) bough(g, R, x, y, len, ang, size, c, { lit: side(x) }); }
  // quiet corners
  { const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, K(DEEP, 0.42)); gr.addColorStop(0.2, K(DEEP, 0)); gr.addColorStop(0.8, K(DEEP, 0)); gr.addColorStop(1, K(DEEP, 0.42)); g.fillStyle = gr; g.fillRect(0, 0, W, Hh); }
  grain(p, 0.04, 5); done(env, p, 'camp_bg', { opaque: true }); }

// ---- camp_mid: trunks, boulders and undergrowth, heavy at the sides and open in the middle -------------
function paintMid(env) { const W = 3400, Hh = 1700, p = setup(env, W, Hh), g = p.g, lw = 5, FLOOR = { dark: '#213a39', base: '#2f4d44', lite: '#48694f', ink: INK };
  const floorY = x => 1118 - 95 * sstep(1150, 250, x) - 120 * sstep(2250, 3150, x) + (noise2(77)(x / 230, 2) - 0.5) * 36;
  // the rock wall on the right, the standing slabs on the left
  rock(g, rng(61), { x: 3130, y: 1180, w: 780, h: 900, lit: -1, c: hazed(ROCK, 0.14), lw, moss: 0.8, cracks: 4, round: 0.2, skew: 0.5 });
  rock(g, rng(69), { x: 2700, y: 1190, w: 320, h: 720, lit: -1, tilt: 0.13, c: hazed(ROCK, 0.1), lw, moss: 0.6, cracks: 2, round: 0.18 });
  rock(g, rng(62), { x: 2500, y: 1190, w: 640, h: 500, lit: -1, c: hazed(ROCK, 0.06), lw, moss: 0.9, cracks: 3, skew: -0.4 });
  rock(g, rng(63), { x: 110, y: 1180, w: 330, h: 660, lit: 1, tilt: -0.16, c: hazed(ROCK, 0.1), lw, moss: 0.7, cracks: 2, round: 0.18 });
  rock(g, rng(64), { x: 760, y: 1200, w: 600, h: 320, lit: 1, c: hazed(ROCK, 0.05), lw, moss: 0.85, cracks: 3, soft: 1, skew: 0.5 });
  // trunks: one at each edge, one in the gap left of the middle
  const tA = (() => { const R = rng(71), o = limb(R, 470, 250, -0.3, 470, 70, { depth: 1, kink: 0.45, curl: 0.05 }); trunk(g, R, { x: 350, y: 1160, w: 330, lean: -70, bow: 30, c: BARK, lw: 6, lit: 1, seed: 21, flare: 0.42, roots: [[-1, 0.9, 30], [1, 1.1, 46], [1, 0.5, 60]], stubs: [[0.5, 1, 120]], knots: [[0.36, 0.1], [0.72, -0.2]], moss: 0.75, limbs: o.polys, bark: 11 }); return o; })();
  const tC = (() => { const R = rng(72), o = limb(R, 2790, 270, Math.PI + 0.3, 540, 64, { depth: 2, kink: 0.45, curl: -0.04 }); trunk(g, R, { x: 2860, y: 1180, w: 230, lean: 60, bow: -26, c: BARK, lw: 6, lit: -1, seed: 22, flare: 0.4, roots: [[-1, 1.0, 40], [1, 0.8, 30]], stubs: [[0.42, -1, 100]], knots: [[0.5, 0.1]], moss: 0.7, limbs: o.polys, bark: 9 }); return o; })();
  { const R = rng(73), fk = limb(R, 1128, 560, -Math.PI / 2 - 0.5, 640, 86, { depth: 1, kink: 0.4, curl: 0.03 }); trunk(g, R, { x: 1105, y: 1150, w: 160, lean: 70, bow: -46, wob: 0.7, taper: 0.62, c: hazed(BARK, 0.12), lw: 5, lit: 1, seed: 23, flare: 0.5, roots: [[-1, 1.2, 36], [1, 1.3, 44]], knots: [[0.34, 0.15]], moss: 0.8, bark: 7, limbs: fk.polys }); }
  for (const [o, s] of [[tA, 1], [tC, -1]]) { const R = rng(74 + s); for (const t of [o.tips[0], ...o.tips.slice(1).filter((q, i) => i % 2 === 0)]) bough(g, R, t[0] - 90, t[1] - 30, (s > 0 ? 150 : 230) + 110 * R(), (R() - 0.5) * 0.5, (s > 0 ? 112 : 136) + 36 * R(), { ...LEAF, ink: INK }, { lit: s, lw: 3, leaf: 74 }); }
  // the floor
  { const P = [[0, Hh]], Q = [[0, Hh]]; for (let x = 0; x <= W; x += 16) { const y = floorY(x); P.push([x, y]); Q.push([x, y + 26 + 20 * noise2(78)(x / 90, 3)]); } P.push([W, Hh]); Q.push([W, Hh]); under(g, [P], INK, 3); fill(g, P, FLOOR.lite); fill(g, Q, FLOOR.base);
    g.save(); trace(g, P); g.clip(); glowAt(g, 1800, 1130, 700, 0.12, [[0, K('#7b9a70', 1)], [0.6, K('#7b9a70', 1)], [0.61, K('#7b9a70', 0)], [1, K('#7b9a70', 0)]]); g.fillStyle = vgrad(g, 1180, 1500, [[0, K('#1d3236', 0)], [1, K('#1d3236', 1)]]); g.fillRect(0, 1180, W, Hh); g.restore(); }
  // boulders in front, growth at their feet
  rock(g, rng(60), { x: 1345, y: 1215, w: 250, h: 440, lit: 1, tilt: 0.14, c: hazed(ROCK, 0.08), lw, moss: 0.7, cracks: 2, round: 0.2 });
  for (const [seed, x, y, w, h, lit, moss, skew] of [[65, 1235, 1212, 340, 190, 1, 0.9, 0.4], [66, 2230, 1215, 300, 160, -1, 0.8, -0.3], [59, 1905, 1205, 290, 170, -1, 0.9, 0.3], [67, 470, 1250, 400, 230, 1, 0.9, -0.5], [68, 3150, 1260, 440, 270, -1, 0.9, 0.3]]) { rock(g, rng(seed), { x, y, w, h, lit, c: ROCK, lw, moss, cracks: 2, soft: 1, skew }); }
  // the nearer ground rises in front of their feet
  { const P = [[0, Hh]], nz = noise2(79), R = rng(82); for (let x = 0; x <= W; x += 16) P.push([x, 1232 - 16 * sstep(900, 200, x) - 10 * sstep(2500, 3200, x) + (nz(x / 150, 2) - 0.5) * 30 + (nz(x / 37, 6) - 0.5) * 8]); P.push([W, Hh]); under(g, [P], INK, 3); fill(g, P, FLOOR.base);
    g.save(); trace(g, P); g.clip(); g.fillStyle = vgrad(g, 1240, 1480, [[0, K('#1b3034', 0)], [1, K('#1b3034', 1)]]); g.fillRect(0, 1240, W, Hh); g.restore();
    for (let x = 40; x < W; x += 110 + 170 * R()) grass(g, R, x, 1240 + 8 * R(), 44 + 40 * R(), FLOOR, { lw: 1.5 }); }
  { const R = rng(81), F = { ...FERN }; for (const [x, y, s, kind] of [[230, 1230, 230, 'f'], [690, 1245, 170, 'b'], [930, 1215, 200, 'f'], [1060, 1200, 120, 'g'], [1470, 1195, 150, 'f'], [1600, 1175, 90, 'g'], [1770, 1180, 120, 'b'], [1930, 1172, 100, 'g'], [2050, 1195, 170, 'f'], [2420, 1215, 150, 'b'], [2680, 1235, 220, 'f'], [2960, 1240, 190, 'f'], [3330, 1250, 180, 'b'], [60, 1250, 150, 'g'], [2540, 1225, 110, 'g']])
      kind === 'f' ? fern(g, R, x, y, s, F, { lw: 2 }) : kind === 'b' ? broad(g, R, x, y, s * 0.8, F, { lw: 2.5, lit: x < 1750 ? 1 : -1 }) : grass(g, R, x, y, s, F, { lw: 1.5 }); }
  // the middle sinks into the mist a little; the sides stay dark
  atop(p, q => glowAt(q, 1800, 900, 1300, 0.8, [[0, K(MIST, 0.24)], [0.5, K(MIST, 0.12)], [1, K(MIST, 0)]]));
  grain(p, 0.04, 7); done(env, p, 'camp_mid'); }

// ---- camp_near: a few dark leaves close to the eye, in the corners only ---------------------------------
function paintNear(env) { const W = 3400, Hh = 1700, p = setup(env, W, Hh), g = p.g, C0 = '#0b171a', C1 = '#16302f', C2 = '#22443e';
  const leaf2 = (x, y, a, ln, R, back) => { const sd = R() < 0.5 ? -1 : 1, bend = (R() - 0.5) * 0.24, wd = ln * (0.36 + 0.08 * R()), P = leafP(x, y, a, ln, wd, bend, 12); fill(g, P, back ? C1 : C0); g.save(); trace(g, P); g.clip(); fill(g, leafP(x, y, a + sd * 0.15, ln * 0.98, wd * 0.5, bend, 12), back ? C2 : C1); g.restore(); };
  /** A spray: a twig that sags, leaves leaving it to alternate sides and pointing along it, largest in the middle, one at the end. */
  const spray = (R, x, y, ang, len, lf, back = 0) => { const n = Math.max(4, Math.round(len / (lf * 0.42))), T = [[x, y]]; let a = ang, px = x, py = y; for (let i = 1; i <= 10; i++) { a += (Math.PI / 2 - a) * 0.06; px += Math.cos(a) * len / 10; py += Math.sin(a) * len / 10; T.push([px, py]); }
    const at = t => { const f = t * 10, i = Math.min(9, Math.floor(f)); return [mixP(T[i], T[i + 1], f - i), Math.atan2(T[i + 1][1] - T[i][1], T[i + 1][0] - T[i][0])]; };
    pen(g, T, lf * 0.09 + 4, back ? C1 : C0, 1);
    for (let k = 0; k < n; k++) { const t = 0.14 + 0.8 * k / n, [q, d] = at(t), sd = k % 2 ? 1 : -1; leaf2(q[0], q[1], d + sd * (0.62 + 0.25 * R()), lf * (0.62 + 0.5 * Math.sin(Math.PI * (0.15 + 0.75 * t))) * (0.9 + 0.2 * R()), R, back); }
    const [q, d] = at(1); leaf2(q[0], q[1], d + (R() - 0.5) * 0.3, lf * 0.82, R, back); };
  { const R = rng(91); pen(g, curve([[-80, -20], [300, 6], [620, 22], [860, 34]], false, 8), 44, C0, 1); pen(g, curve([[3480, -20], [3100, 6], [2800, 26], [2580, 44]], false, 8), 44, C0, 1);
    for (const [x, y, a, len, lf] of [[450, 10, 1.4, 330, 140], [220, 0, 1.9, 420, 150], [2980, 20, 1.45, 380, 140], [3200, 5, 1.9, 450, 150]]) spray(R, x, y, a, len, lf, 1);
    for (const [x, y, a, len, lf] of [[790, 30, 1.45, 230, 120], [560, 20, 1.8, 380, 150], [330, 10, 1.5, 480, 170], [120, 0, 1.7, 560, 180], [-60, 330, 0.9, 380, 160],
      [2650, 40, 1.5, 270, 128], [2880, 30, 1.8, 350, 148], [3080, 15, 1.5, 470, 170], [3290, 0, 1.75, 560, 180], [3460, 350, Math.PI - 0.9, 380, 160]]) spray(R, x, y, a, len, lf, 0); }
  // fern tips from below, in the corners
  const F = { dark: C0, base: C1, lite: C2 }; fern(g, rng(95), 110, 1840, 560, F, { n: 6, spread: 0.75, turn: 0.1, wide: 0.3, gap: 34 }); fern(g, rng(96), 3300, 1840, 560, F, { n: 6, spread: 0.75, turn: -0.1, wide: 0.3, gap: 34 });
  done(env, p, 'camp_near'); }

// ---- camp_ledge: the rock they stand on. Units are screen units; y = 0 is the top of the middle block --------
const SLABS = [
  { top: [[-1040, 34], [-700, 10], [-300, 16], [-214, 40], [-330, 66], [-1040, 84]], front: [[-1040, 84], [-330, 66], [-214, 40], [-196, 130], [-226, 210], [-200, 420], [-1040, 420]], cracks: [[[-780, 78], [-762, 128], [-790, 176]], [[-560, 72], [-586, 110], [-566, 150]], [[-420, 69], [-400, 120], [-424, 190], [-410, 240]]], tone: [[-330, 66], [-214, 40], [-190, 130], [-220, 210], [-196, 420], [-350, 420], [-326, 230], [-352, 150]] },
  { top: [[220, 30], [420, 14], [820, 6], [1040, 20], [1040, 70], [360, 74], [250, 56]], front: [[1040, 70], [360, 74], [250, 56], [232, 140], [262, 220], [240, 420], [1040, 420]], cracks: [[[520, 74], [540, 122], [518, 170]], [[720, 73], [700, 118], [724, 150], [712, 200]], [[900, 72], [914, 110], [900, 150]]], tone: [[250, 56], [360, 74], [340, 160], [372, 240], [350, 420], [220, 420], [250, 220], [224, 140]] },
  { top: [[-262, 6], [-150, -10], [200, -14], [284, 8], [206, 38], [-190, 44]], front: [[-262, 6], [-190, 44], [206, 38], [284, 8], [296, 110], [262, 190], [290, 420], [-290, 420], [-250, 200], [-284, 100]], cracks: [[[-60, 42], [-40, 92], [-66, 140], [-54, 180]], [[90, 40], [76, 80], [92, 112]]], tone: [[206, 38], [284, 8], [310, 110], [270, 190], [300, 420], [170, 420], [196, 220], [176, 130]] }];
function paintLedge(env) { const p = setup(env, 4000, 880), g = p.g, LINE = 4.4, ST = { front: '#465458', lite: '#5d6c6c', tone: '#333f47', deep: '#252f37', top: '#7d8b86', moss: '#45624a', mossL: '#5a7850', mossD: '#304a3c', ink: '#0c1418' }, GR = { dark: '#2c4a3a', base: '#44664a', lite: '#63834f', ink: ST.ink };
  g.save(); g.translate(2000, 120); g.scale(2, 2);
  const edge = (P, close = true) => { g.strokeStyle = ST.ink; g.lineWidth = LINE; g.lineJoin = 'round'; trace(g, P, close); g.stroke(); };
  /** Where a face's outline crosses x: its lowest (front) or highest (back) edge. */
  const edgeY = (T, x, low) => { let y = null; for (let i = 0; i < T.length; i++) { const a = T[i], b = T[(i + 1) % T.length]; if (a[0] === b[0] || (a[0] - x) * (b[0] - x) > 0) continue; const yy = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); if (y === null || (low ? yy > y : yy < y)) y = yy; } return y ?? 0; };
  SLABS.forEach((s, si) => { const R = rng(101 + si), j = (a, b) => lerp(a, b, R()), nz = noise2(120 + si), xs = s.top.map(q => q[0]), x0 = Math.max(-1040, Math.min(...xs)), x1 = Math.min(1040, Math.max(...xs)), lipY = x => edgeY(s.top, clamp(x, x0 + 1, x1 - 1), true), backY = x => edgeY(s.top, clamp(x, x0 + 1, x1 - 1), false);
    // the front: stone in flat tones, a lighter course under the lip broken into blocks, a darker foot
    fill(g, s.front, ST.front); g.save(); trace(g, s.front); g.clip(); fill(g, s.tone, ST.tone);
    for (let x = x0 + j(0, 30); x < x1 - 20;) { const xe = Math.min(x1, x + j(50, 150)), d0 = j(10, 26), P = []; if (R() < 0.75) { for (let q = 0; q <= 6; q++) { const xx = lerp(x, xe, q / 6); P.push([xx, lipY(xx) - 2]); } P.push([xe - j(2, 10), lipY(xe) + d0 * j(0.7, 1.1)], [lerp(x, xe, 0.5) + j(-10, 10), lipY(lerp(x, xe, 0.5)) + d0 * j(0.9, 1.3)], [x + j(2, 10), lipY(x) + d0 * j(0.6, 1)]); fill(g, P, ST.lite); } x = xe + j(6, 30); }
    { const P = [[x0 - 10, 430]]; for (let x = x0 - 10, y = j(280, 320); x <= x1 + 10;) { P.push([x, y]); const run = j(70, 190); x += run; P.push([x, y + j(-8, 8)]); x += j(8, 22); y = clamp(y + j(-34, 34), 262, 330); } P.push([x1 + 10, 430]); fill(g, P, ST.tone); g.save(); trace(g, s.tone); g.clip(); const xm = (s.tone[0][0] + s.tone[1][0]) / 2; fill(g, [[xm - 300, 250 + j(-14, 14)], [xm + 300, 262 + j(-14, 14)], [xm + 300, 430], [xm - 300, 430]], ST.deep); g.restore(); }
    for (let k = 0; k < 2; k++) { const x = lerp(x0 + 50, x1 - 320, (k + R()) / 2), y = j(165, 235), wd = j(200, 330), J = [[x, y], [x + wd * 0.3, y + j(-7, 3)], [x + wd * 0.62, y + j(2, 10)], [x + wd, y + j(-4, 6)]], dp = j(8, 13); fill(g, [...J, [J[3][0] - wd * 0.12, J[3][1] + dp * 0.5], [J[2][0], J[2][1] + dp], [J[1][0] + wd * 0.06, J[1][1] + dp * 0.8]], ST.tone); pen(g, J, 3, ST.ink, 0);
      // a cushion of moss sits on the joint
      if (si < 2) { const mx = x + wd * j(0.18, 0.5), mw = j(22, 40), mh = j(8, 13), my = lerp(J[1][1], J[2][1], 0.3) + 1, D = []; for (let q = 0; q <= 12; q++) { const a = Math.PI * q / 12; D.push([mx - Math.cos(a) * mw, my - Math.sin(a) ** 0.7 * mh]); } under(g, [D], ST.ink, 1.3); fill(g, D, ST.moss); g.save(); trace(g, D); g.clip(); fill(g, D.map(q => [q[0] - mw * 0.14, q[1] - mh * 0.42]), ST.mossL); g.restore(); } }
    for (const c of s.cracks) { pen(g, curve(c, false, 6), 4.6, ST.ink, 1); const a = c[1]; pen(g, [a, [a[0] + j(14, 30) * (R() < 0.5 ? -1 : 1), a[1] + j(14, 30)]], 3, ST.ink, 1); }
    g.restore(); edge(s.front);
    // the top: worn stone at the front edge, a carpet of moss behind it that spills over in a few places
    const lobes = []; for (let x = x0 + j(50, 130); x < x1 - 70; x += j(170, 340)) lobes.push([x, j(26, 60), j(7, 14)]);
    fill(g, s.top, ST.top); g.save(); trace(g, s.top); g.clip();
    { const MB = [], ML = []; for (let x = x0 - 8; x <= x1 + 8; x += 4) { const yb = backY(x), yf = lipY(x); let fr = 0.72 + 0.34 * (nz(x / 120, 7) - 0.5) + 0.1 * (nz(x / 33, 2) - 0.5); for (const [xc, hw] of lobes) { const q = (x - xc) / (hw * 1.7); if (Math.abs(q) < 1) fr = Math.max(fr, 1.6 * Math.sqrt(1 - q * q)); } MB.push([x, lerp(yb, yf, fr)]); ML.push([x, lerp(yb, yf, 0.36 + 0.4 * (nz(x / 150, 11) - 0.5) + 0.1 * (nz(x / 41, 13) - 0.5))]); }
      fill(g, [[x0 - 8, -300], ...MB, [x1 + 8, -300]], ST.moss); fill(g, [[x0 - 8, -300], ...ML, [x1 + 8, -300]], ST.mossL); }
    g.restore(); edge(s.top);
    for (const [xc, hw, dp] of lobes) { const A = [], B = []; for (let q = -1; q <= 1.001; q += 0.1) { const x = clamp(xc + q * hw, x0 + 2, x1 - 2), yf = lipY(x); A.push([x, yf + dp * Math.sqrt(Math.max(0, 1 - q * q))]); B.push([x, yf - LINE * 0.9]); } B.reverse(); fill(g, [...A, ...B], ST.mossD); fill(g, [...A.map(q => [q[0], q[1] - 3.4]), ...B], ST.moss); pen(g, A, LINE * 0.8, ST.ink, 0); } });
  // growth: grass and small ferns at the ends and in the gaps between the blocks, clear of where anybody stands
  { const R = rng(140); for (const [x, y, s, kind] of [[-985, 40, 58, 'f'], [-930, 30, 46, 'g'], [-880, 24, 34, 'g'], [-770, 16, 28, 'g'], [-648, 13, 24, 'g'], [-262, 52, 38, 'g'], [-240, 62, 26, 'g'], [282, 40, 38, 'g'], [262, 54, 26, 'g'], [640, 11, 26, 'g'], [772, 9, 30, 'g'], [905, 13, 44, 'g'], [958, 17, 34, 'g'], [1004, 22, 56, 'f']]) kind === 'f' ? fern(g, R, x, y, s, GR, { lw: 1.2, n: 5, gap: 5 }) : grass(g, R, x, y, s, GR, { lw: 1.2, n: 6 }); }
  g.restore(); grain(p, 0.035, 9); done(env, p, 'camp_ledge'); }

const PICS = { bg: paintBg, mid: paintMid, near: paintNear, ledge: paintLedge };
export default async env => { const which = env.args.find(a => a in PICS || a === 'all') ?? 'all'; for (const k of which === 'all' ? Object.keys(PICS) : [which]) PICS[k](env); };
