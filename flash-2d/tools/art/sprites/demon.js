// The winged keeper of the Temporal Cavern (boss of level 3), after the cover of issue 34 -> img/sprites/demon.png
// Crimson skin, horned shield-shaped head with white slanted eyes, huge bat wings with a white upper edge, no legs but
// eight tentacles, and a grey-teal tube cannon. He is drawn from parts on a small rig so every pose keeps his proportions.
// He cannot be killed: the last animations show him worn out and asleep, never dead.
import { Bmp, Sheet, md, lerp } from './lib.js';
import { OL } from './items.js';

const SK = { k: md('201'), s: md('401'), b: md('612'), l: md('723') };      // skin: line, shade, flat, light
const SKB = { k: md('201'), s: md('301'), b: md('501'), l: md('612') };     // tentacles at the back
const WG = { k: md('301'), s: md('523'), b: md('733'), l: md('755') };      // wing membrane
const WH = md('777'), WHS = md('656');
const GUN = { k: md('122'), s: md('233'), b: md('344'), l: md('566') };
const W = 230, H = 180, AX = 115, AY = 88, D = Math.PI / 180;               // anchor = middle of the chest

/** local -> canvas: turn by a degrees (clockwise on screen), then move to o */
const xf = (o, a = 0) => { const c = Math.cos(a * D), s = Math.sin(a * D); const f = p => [o[0] + p[0] * c - p[1] * s, o[1] + p[0] * s + p[1] * c];
  f.inv = q => { const x = q[0] - o[0], y = q[1] - o[1]; return [x * c + y * s, -x * s + y * c]; }; f.a = a; f.o = o; return f; };
const mir = pts => pts.map(([x, y]) => [-x, y]);
const sym = half => [...half, ...mir(half).reverse()];
const unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const pol = (r, a) => [r * Math.cos(a * D), r * Math.sin(a * D)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];

function lineOn(b, p, q, c) { let x0 = Math.round(p[0]), y0 = Math.round(p[1]); const x1 = Math.round(q[0]), y1 = Math.round(q[1]);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (;;) { b.pxOn(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } }
const pathOn = (b, f, pts, c) => { for (let i = 0; i + 1 < pts.length; i++) lineOn(b, f(pts[i]), f(pts[i + 1]), c); };
const disc = (b, x, y, r, c = 1) => { b.each((i, j) => ((i - x) ** 2 + (j - y) ** 2 <= r * r ? c : undefined), x - r - 1, y - r - 1, x + r + 2, y + r + 2); b.px(x, y, c); };
/** light on the edges facing up-left, shade on the edges facing down-right */
function shade(t, pal, lw = 1, dw = 1) { const s = t.clone();
  t.each((x, y, c) => { if (!c) return; let li = false, da = false;
    for (let k = 1; k <= dw; k++) if (!s.get(x + k, y) || !s.get(x, y + k)) da = true;
    for (let k = 1; k <= lw; k++) if (!s.get(x - k, y) || !s.get(x, y - k)) li = true;
    return da && !li ? pal.s : li && !da ? pal.l : pal.b; }); return t; }
/** lay a part over the frame, with a dark line only where it crosses what is already there */
function put(fr, part, halo = OL) { const s = part.clone().outline(halo);
  for (let i = 0; i < s.d.length; i++) { if (part.d[i]) fr.d[i] = part.d[i]; else if (s.d[i] && fr.d[i]) fr.d[i] = s.d[i]; } return fr; }
const prof = table => u => { for (let i = 1; i < table.length; i++) if (u <= table[i][0]) { const [a, ra] = table[i - 1], [b, rb] = table[i]; return lerp(ra, rb, (u - a) / (b - a || 1)); } return table.at(-1)[1]; };
/** a rounded limb along canvas points, radius by position 0..1 */
function limb(pts, rad, t = new Bmp(W, H)) { const L = []; let tot = 0; for (let i = 0; i + 1 < pts.length; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); L.push(l); tot += l; }
  let acc = 0; for (let i = 0; i < L.length; i++) { const n = Math.max(1, Math.ceil(L[i] * 2)); for (let k = 0; k <= n; k++) { const q = k / n; disc(t, lerp(pts[i][0], pts[i + 1][0], q), lerp(pts[i][1], pts[i + 1][1], q), rad((acc + L[i] * q) / (tot || 1))); } acc += L[i]; }
  return t; }

// ---------------------------------------------------------------- wings
/** One wing. side: 1 opens to screen right, -1 to screen left. a: arm angle (0 = straight out, negative = up; turns with the
 *  body) or phi: the same as a plain screen angle. b: bend at the wrist, fan: angle between the fingers, k: size,
 *  ground: canvas y the tips may not pass. */
function wing(B, side, o = {}) {
  const { a = -45, b = 75, fan = 27, k = 1, la = 44, lt = 36, lf = [34, 40, 35], root = [15, -11], att = [7, 7], pull = 0.26, pal = WG, rootSide = side, phi = null, ground = null } = o;
  const f0 = phi ?? (side > 0 ? a + B.a : 180 - a + B.a), cl = p => (ground != null && p[1] > ground ? [p[0], ground] : p);
  const R = B([rootSide * root[0], root[1]]), A = cl(add(R, pol(la * k, f0))), T = cl(add(A, pol(lt * k, f0 + side * b))), F = lf.map((l, i) => cl(add(A, pol(l * k, f0 + side * (b + (i + 1) * fan))))), Bt = B([rootSide * att[0], att[1]]);
  const edge = [T, ...F, Bt], low = [];
  for (let i = 0; i + 1 < edge.length; i++) { const p = edge[i], q = edge[i + 1], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], c = cl([lerp(m[0], A[0], pull * 2), lerp(m[1], A[1], pull * 2)]);
    for (let n = 0; n < 8; n++) { const u = n / 8, v = 1 - u; low.push([v * v * p[0] + 2 * u * v * c[0] + u * u * q[0], v * v * p[1] + 2 * u * v * c[1] + u * u * q[1]]); } }
  const t = new Bmp(W, H); t.poly([R, A, ...low, Bt], 1); limb([R, A, T], () => 1.2, t);
  const s = t.clone(), dseg = (x, y, p, q) => { const vx = q[0] - p[0], vy = q[1] - p[1], l2 = vx * vx + vy * vy || 1, u = Math.max(0, Math.min(1, ((x - p[0]) * vx + (y - p[1]) * vy) / l2)); return Math.hypot(x - p[0] - vx * u, y - p[1] - vy * u); };
  t.each((x, y, c) => { if (!c) return; const d = Math.min(dseg(x, y, R, A), dseg(x, y, A, T)); if (d < 3.6) return pal.l;
    for (let q = 1; q <= 3; q++) if (!s.get(x, y + q) || !s.get(x + side * q, y + q)) return pal.s; return pal.b; });
  for (const f of F) lineOn(t, A, f, pal.k);
  t.each((x, y, c) => { if (!c) return; const d = Math.min(dseg(x, y, R, A), dseg(x, y, A, T)); if (d < 1.7) return WH; });
  t.outline(OL); return { t, A, T };
}

// ---------------------------------------------------------------- tentacles
const TENT = [
  { x: -9, th: -76, len: 50, amp: 24, k: 1.0, ph: 0.4, curl: 170, w: 6.6, z: 0 },
  { x: -4, th: -40, len: 47, amp: 22, k: 1.0, ph: 2.0, curl: -150, w: 6.6, z: 0 },
  { x: 3, th: -14, len: 44, amp: 22, k: 1.1, ph: 3.4, curl: 150, w: 6.6, z: 0 },
  { x: 9, th: 10, len: 42, amp: 22, k: 1.0, ph: 4.6, curl: -170, w: 6.6, z: 0 },
  { x: -7, th: -56, len: 50, amp: 22, k: 1.1, ph: 2.9, curl: 160, w: 7.2, z: 1 },
  { x: -3, th: -27, len: 46, amp: 20, k: 0.9, ph: 5.4, curl: 150, w: 7.2, z: 1 },
  { x: 2, th: -4, len: 43, amp: 22, k: 1.1, ph: 1.1, curl: -150, w: 7.2, z: 1 },
  { x: 7, th: 18, len: 44, amp: 20, k: 1.0, ph: 3.9, curl: 160, w: 7.2, z: 1 },
];
/** o: t (0..1 loop), dir (deg, 90 = down), spread, amp, len, curl, y (root), ground (canvas y they rest on), flat (direction along
 *  the ground: 180, 0 or null = each to its own side), grav (how much they sag), slack (ripple along the ground) */
function tentacles(layer, B, o = {}) { const { t = 0, dir = 90, spread = 1, amp = 1, len = 1, curl = 1, ground = null, y = 19, slack = 0, flat = null, grav = 0, xs = 1, depth = 0 } = o;
  for (const z of [0, 1]) for (const [i, q] of TENT.entries()) { if (q.z !== z) continue; const pal = z ? SK : SKB, m = new Bmp(W, H);
    let [px, py] = B([q.x * xs, y]); const gnd = ground == null ? null : ground - Math.round(depth * (z ? (i % 4) * 0.6 : 2.4 + (i % 4) * 0.7)), L = q.len * len, n = Math.ceil(L * 2), fl = flat ?? (q.th + (i % 2 ? 9 : -9) < 0 ? 180 : 0), sg = fl ? -1 : 1; let on = false;
    for (let s = 0; s <= n; s++) { const u = s / n, r = lerp(q.w / 2, 0.9, Math.pow(u, 1.5));
      let ang = dir - q.th * spread * (1 - 0.62 * u) + q.amp * amp * Math.sin(2 * Math.PI * (q.k * u - t) + q.ph) * (0.25 + 0.75 * u) + q.curl * curl * u ** 3 + sg * grav * 70 * u;
      if (gnd != null && (on || py + r >= gnd)) { on = true; ang = fl + sg * slack * 22 * Math.sin(u * 8 + q.ph + t * 6.283) - sg * Math.abs(q.curl) * curl * 1.5 * Math.max(0, u - 0.6) ** 2 * (i % 3 ? 1 : 0); }
      disc(m, px, py, r); px += Math.cos(ang * D) * 0.5; py += Math.sin(ang * D) * 0.5; if (gnd != null && py > gnd - r) py = gnd - r; }
    shade(m, pal); put(layer, m, SK.k); }
}

// ---------------------------------------------------------------- body parts
const TORSO = sym([[5, -16], [10, -14.5], [16, -12], [19, -8], [18.5, -2], [16, 3], [13, 8], [10.5, 12], [9, 16], [10, 20], [8, 23], [4, 25]]);
function torso(layer, B, { breath = 0 } = {}) { const t = new Bmp(W, H); t.poly(TORSO.map(([x, y]) => [x * (1 + breath * 0.03 * (y < 6 ? 1 : 0)), y]).map(B), 1); shade(t, SK, 1, 2);
  const fill = (pts, c) => { const m = new Bmp(W, H); m.poly(pts.map(B), 1); m.each((x, y, v) => { if (v && t.get(x, y)) t.px(x, y, c); }); };
  const e = breath * 0.5;
  // the light sits on top of each chest muscle, the shade under them and down the far side of the belly
  fill([[-15, -10], [-4, -11], [-3, -5], [-14, -3]], SK.l); fill([[3, -10], [12, -11], [13, -6], [3, -5]], SK.l);
  fill([[-17, 2 + e], [-9, 6.5 + e], [-2, 5.5 + e], [0, 4 + e], [2, 5.5 + e], [9, 6.5 + e], [17, 2 + e], [15, 7 + e], [9, 9 + e], [2, 8 + e], [0, 7 + e], [-2, 8 + e], [-9, 9 + e], [-14, 7 + e]], SK.s);
  fill([[7, 8], [14, 8], [10.5, 12], [9, 16], [10, 20], [8, 23], [5, 25], [6.5, 16]], SK.s);
  pathOn(t, B, [[-17, 1 + e], [-13, 5 + e], [-8, 6.5 + e], [-3, 6 + e], [0, 4 + e], [3, 6 + e], [8, 6.5 + e], [13, 5 + e], [17, 1 + e]], SK.k);
  pathOn(t, B, [[0, -9], [0, 4 + e]], SK.k); pathOn(t, B, [[-8, -14], [0, -9], [8, -14]], SK.k);
  pathOn(t, B, [[0, 9], [0, 16]], SK.k); pathOn(t, B, [[-4, 11], [-2, 11]], SK.k); pathOn(t, B, [[2, 11], [4, 11]], SK.k); pathOn(t, B, [[-4, 15], [-2, 15]], SK.k); pathOn(t, B, [[2, 15], [4, 15]], SK.k);
  { const [x, y] = B([0, 19]); t.pxOn(Math.round(x), Math.round(y), SK.k); }
  layer.blit(t, 0, 0); }

const TORSO_S = [[-5, -16], [5, -16], [12, -13], [16, -8], [16.5, -2], [13, 3.5], [9.5, 9], [8.5, 16], [8.5, 21], [5, 25], [-5, 25], [-8.5, 21], [-9, 14], [-11, 6], [-12.5, -3], [-11.5, -10], [-8, -14]];
/** the trunk seen from his side (chest towards +x), for the dive and the fall */
function torsoSide(layer, B) { const t = new Bmp(W, H); t.poly(TORSO_S.map(B), 1); shade(t, SK, 1, 2);
  const fill = (pts, c) => { const m = new Bmp(W, H); m.poly(pts.map(B), 1); m.each((x, y, v) => { if (v && t.get(x, y)) t.px(x, y, c); }); };
  fill([[5, -14], [12, -12.5], [15, -8], [6, -7]], SK.l); fill([[16.5, -2], [13, 3.5], [6, 5.5], [2, 3.5], [3, 7], [10, 7.5], [13, 6]], SK.s); fill([[-12, -6], [-7, -8], [-5, 12], [-9, 14]], SK.s);
  pathOn(t, B, [[16.5, -2], [13, 3.5], [6, 5.5], [2, 3.5], [1, -4]], SK.k); for (const y of [10, 15, 20]) pathOn(t, B, [[5, y], [8.5, y]], SK.k); pathOn(t, B, [[3, 8], [3, 23]], SK.k);
  layer.blit(t, 0, 0); }

const ARM = prof([[0, 7.4], [0.14, 6.9], [0.3, 6.2], [0.46, 5.2], [0.6, 5.8], [0.82, 4.7], [1, 3.9]]);
/** S shoulder, E elbow, Wr wrist: body coordinates. Returns the limb bitmap (not yet placed). */
function arm(B, S, E, Wr, { pal = SK, grip = null, open = false } = {}) { const p = [S, E, Wr].map(B), t = limb(p, ARM); shade(t, pal, 1, 2);
  const d = unit(p[0], p[1]), a0 = Math.atan2(d[1], d[0]) / D; for (let a = -20; a <= 62; a += 4) { const [x, y] = add(p[0], pol(7.4, a0 + a * (p[1][0] < p[0][0] ? 1 : -1))); t.pxOn(Math.round(x), Math.round(y), pal.k); }
  const f = unit(p[1], p[2]); for (let s = 3; s < 8; s++) t.pxOn(Math.round(p[1][0] + f[0] * s - f[1] * 1), Math.round(p[1][1] + f[1] * s + f[0] * 1), pal.s);
  // hand
  const h = new Bmp(W, H), hc = [p[2][0] + f[0] * 3, p[2][1] + f[1] * 3];
  if (open) { limb([hc, add(hc, [f[0] * 3, f[1] * 3])], () => 3, h); for (const a of [-35, 0, 35]) { const g = pol(6.5, Math.atan2(f[1], f[0]) / D + a); limb([hc, add(hc, g)], () => 1.1, h); } }
  else { disc(h, hc[0], hc[1], 4.4); disc(h, hc[0] + f[0] * 1.5, hc[1] + f[1] * 1.5, 4); }
  shade(h, pal, 1, 1);
  if (!open) for (const k of [0.2, 2.4]) { const q = [hc[0] + f[0] * k + f[1] * 0.2, hc[1] + f[1] * k - f[0] * 0.2]; lineOn(h, q, [q[0] - f[1] * 1.8 * (grip ?? 1), q[1] + f[0] * 1.8 * (grip ?? 1)], pal.k); }
  put(t, h, pal.k); return t; }

function gun(G0, k = 1) { const t = new Bmp(W, H), G = p => G0([p[0] * k, p[1]]); G.inv = q => { const [u, v] = G0.inv(q); return [u / k, v]; };
  t.poly([[-24, -2.5], [28, -2.5], [28, 2.5], [-24, 2.5]].map(G), 1); t.poly([[28, -3.5], [31.4, -3.5], [31.4, 3.5], [28, 3.5]].map(G), 1); t.poly([[-26.4, -3.5], [-23, -3.5], [-23, 3.5], [-26.4, 3.5]].map(G), 1);
  t.each((x, y, c) => { if (!c) return; const [u, v] = G.inv([x, y]); if (u > 30.2) return Math.abs(v) < 2.6 ? GUN.k : GUN.l; if (u > 27.5) return v < -1.6 ? GUN.l : v > 2 ? GUN.s : GUN.b; if (u < -23) return v < -1.6 ? GUN.b : GUN.s;
    if (Math.abs(u - 22) < 0.6 || Math.abs(u + 17) < 0.6) return GUN.s; return v < -1.2 ? GUN.l : v > 1.2 ? GUN.s : GUN.b; });
  return t; }

/** Hd: head transform, origin at the chin, up is -y. eyes: glare | narrow | shut. mouth: 0..2 open */
function head(Hd, { eyes = 'glare', mouth = 0, pal = SK } = {}) { const t = new Bmp(W, H);
  t.poly([[-9.6, -16], [-12.4, -26.5], [-6, -19]].map(Hd), 1); t.poly([[6.4, -19], [12.6, -24.5], [9.6, -16]].map(Hd), 1);        // horns
  t.poly([[-9, -12], [-12.6, -7.5], [-8, -6.5]].map(Hd), 1); t.poly([[9, -12.5], [14, -7], [8, -6]].map(Hd), 1);          // pointed corners
  t.poly([[-9.6, -18.5], [-6, -20], [6, -20], [9.6, -18.5], [10, -9], [5.4, -1.5], [4.4, 0 + mouth], [-3.6, 0 + mouth], [-4.8, -1.5], [-10, -9]].map(Hd), 1);
  shade(t, pal, 1, 2);
  const fill = (pts, c) => { const m = new Bmp(W, H); m.poly(pts.map(Hd), 1); m.each((x, y, v) => { if (v && t.get(x, y)) t.px(x, y, c); }); };
  fill([[-8.5, -18.5], [2, -19], [0, -16], [-8.5, -16]], pal.l);                                                                  // brow catches the light
  fill([[6, -8], [10, -9], [5.4, -1.5], [4.4, 0 + mouth], [1.6, 0 + mouth], [3.4, -3]], pal.s);                                     // far cheek
  pathOn(t, Hd, [[-9, -11], [-9.4, -7.5]], pal.k); pathOn(t, Hd, [[9, -11], [9.4, -7.5]], pal.k);
  // eyes: slanted, white, no pupils, under a hard brow
  const eye = s => { const o = s > 0 ? 1.2 : 0.6;
    if (eyes === 'shut') { pathOn(t, Hd, [[s * 7 + o, -11.6], [s * 4.5 + o, -10.6], [s * 2 + o, -9.4]], WH); pathOn(t, Hd, [[s * 7 + o, -12.6], [s * 4.5 + o, -11.6], [s * 2 + o, -10.4]], pal.k); return; }
    const up = eyes === 'narrow' ? 1.1 : 0;
    pathOn(t, Hd, [[s * 8 + o, -14.2 + up], [s * 5 + o, -13.4 + up], [s * 1.5 + o, -10.6 + up * 0.5]], pal.k);
    fill([[s * 7.6 + o, -13.4 + up], [s * 5 + o, -12.6 + up], [s * 1.6 + o, -9.6], [s * 3.6 + o, -9], [s * 6.9 + o, -10.2]], WH); };
  eye(-1); eye(1);
  pathOn(t, Hd, [[1, -12], [1, -10.4]], pal.k); pathOn(t, Hd, [[-0.4, -8.6], [1, -9.6], [2.4, -8.6]], pal.s);                 // creased brow
  if (mouth) fill([[-2.8, -5.4], [3.6, -5.4], [3, -3.4 + mouth * 0.5], [-2.4, -3.4 + mouth * 0.5]], SK.k);
  for (const x of [-2, 0, 2]) pathOn(t, Hd, [[x + 0.4, (mouth ? -2 + mouth * 0.5 : -3.2)], [x + 0.4, -1 + mouth]], pal.k);                 // lines on the chin
  return t; }

// ---------------------------------------------------------------- the whole figure
/** p: lean, dx, dy, hd {tilt, dx, dy, eyes, mouth}, gn {at | abs, a, hide, behind, gf}, armL/armR {e | ec, w | wc, open, back}, wingL/wingR, tent, breath.
 *  side: true draws him from his side (chest to the right): armR is then the near arm, armL the far one.
 *  e/w are body coordinates, ec/wc are pixels from the anchor. */
function demon(p = {}) {
  const { lean = 0, dx = 0, dy = 0, hd = {}, gn = {}, armL = {}, armR = {}, wingL = {}, wingR = {}, tent = {}, breath = 0, side = false } = p;
  const fr = new Bmp(W, H), B = xf([AX + dx, AY + dy], lean), loc = (o, k, d) => (o[k + 'c'] ? B.inv([AX + o[k + 'c'][0], AY + o[k + 'c'][1]]) : o[k] ?? d);
  const wl = wingL.hide ? null : wing(B, wingL.side ?? -1, side ? { rootSide: -1, root: [5, -12], att: [5, 4], ...wingL } : wingL), wr = wingR.hide ? null : wing(B, wingR.side ?? 1, side ? { rootSide: -1, root: [8, -10], att: [6, 7], ...wingR } : wingR);
  if (wl) fr.blit(wl.t, 0, 0); if (wr) put(fr, wr.t);
  const G = xf(gn.abs ? [AX + gn.abs[0], AY + gn.abs[1]] : B(gn.at ?? [4, 12]), gn.a ?? -2), gb = gn.hide ? null : gun(G);
  const gripR = B.inv(G([-17, 0.5])), gripF = B.inv(G([gn.gf ?? 15, 1])), sh = breath * 0.5;
  const sL = side ? [8, -9] : [-20, -8 - sh], sR = side ? [-2, -9] : [20, -8 - sh];
  const wL = loc(armL, 'w', side ? gripF : gripR), wR = loc(armR, 'w', side ? gripR : gripF), holdR = !side && !armR.w && !armR.wc && !gn.hide;
  const aL = arm(B, sL, loc(armL, 'e', [-28, 4]), wL, armL), aR = arm(B, sR, loc(armR, 'e', [29, 3]), wR, armR);
  if (side) put(fr, aL);
  // tentacles and trunk are one mass, as in the drawing
  const body = new Bmp(W, H); if (!tent.hide) tentacles(body, B, side ? { xs: 0.7, ...tent } : tent); if (side) torsoSide(body, B); else torso(body, B, { breath }); put(fr, body);
  if (gb && gn.behind) put(fr, gb);
  if (!side && (armL.back)) put(fr, aL); if (holdR || armR.back) put(fr, aR);
  if (gb && !gn.behind) put(fr, gb);
  if (holdR) { const f = limb([G([12.4, 2.4]), G([17.6, 2.4])], () => 1.9); shade(f, SK); for (const u of [14, 16]) { const q = G([u, 3.4]); f.pxOn(Math.round(q[0]), Math.round(q[1]), SK.k); } put(fr, f, SK.k); }   // his fingers come round the barrel
  if (!side && !armL.back) put(fr, aL); if (!(holdR || armR.back)) put(fr, aR);
  const Hd = xf(B([(side ? 4 : 1) + (hd.dx ?? 0), -8 + (hd.dy ?? 0)]), lean + (hd.tilt ?? 0)); put(fr, head(Hd, hd));
  if (p.extra) p.extra(fr, B, Hd);
  fr.outline(OL);
  const m = G([32, 0]); return { b: fr, muzzle: [Math.round(m[0] - AX), Math.round(m[1] - AY)], B, Hd };
}
const F = b => [b, AX, AY];
const GREY = [md('333'), md('555'), md('666')];
const puff = (b, x, y, n) => { const P = [[[0, 0, 1], [1, -1, 1]], [[2, -1, 2], [3, -2, 2], [3, 0, 1], [5, -2, 0]], [[5, -3, 1], [7, -2, 0], [8, -4, 0]]][n] || []; for (const [i, j, c] of P) b.px(x + i, y + j, GREY[c]); };

/** Lying on his front, asleep: head turned to us on the stretched-out arm, wings over his back like a blanket. Ground 20 below the anchor. */
function lying({ br = 0, lift = 0, eyes = 'shut', gunAt = [-20, 15.5], gunA = -3, headUp = 0, headA = 50, wingPhi = 188, wingB = 62, t = 0, puffN = -1 } = {}) {
  const fr = new Bmp(W, H), I = xf([AX, AY], 0), gy = AY + 18, up = br + lift;
  // tentacles slack along the ground behind him
  const body = new Bmp(W, H); tentacles(body, xf([AX - 24, AY + 9], 90), { dir: 180, spread: 0.3, amp: 0.4, curl: 0.6, ground: gy, flat: 180, grav: 0.6, slack: 0.7, y: 0, len: 1.0, xs: 0.8, depth: 2, t });
  // the far wing shows as a second fold behind the near one
  fr.blit(wing(I, -1, { rootSide: 1, root: [8, -5 - up], phi: wingPhi + 10 + lift * 6, b: wingB - 8, fan: 20, k: 0.8, la: 36, att: [0, 4], ground: gy }).t, 0, 0);
  // far arm stretched out along the ground, under the head
  put(fr, arm(I, [13, 10], [30, 14], [44, 14.5], { open: true }));
  // the trunk: a low mound that rises and falls
  const tr = new Bmp(W, H); tr.poly([[20, 6], [15, -1 - up * 0.5], [7, -5 - up], [-4, -4 - up], [-14, -up * 0.5], [-24, 5], [-31, 11], [-31, 18], [20, 18]].map(I), 1); shade(tr, SK, 1, 2); body.blit(tr, 0, 0); put(fr, body);
  // near wing draped over his back
  put(fr, wing(I, -1, { rootSide: 1, root: [13, -4 - up], phi: wingPhi + lift * 8, b: wingB, fan: 24, k: 1, la: 34, lt: 34, lf: [29, 28, 25], att: [10, 6], ground: gy }).t);
  // cannon on the ground in front of him
  put(fr, gun(xf([AX + gunAt[0], AY + gunAt[1]], gunA), 0.8));
  // near arm folded in front of the chest, fist by the chin
  put(fr, arm(I, [10, 2 - up * 0.5], [1, 11], [15, 14.5], {}));
  const Hd = xf([AX + 18, AY + 13 - headUp], headA - headUp * 4); put(fr, head(Hd, { eyes }));
  if (puffN >= 0) puff(fr, AX + 31, AY + 14, puffN);
  fr.outline(OL); fr.each((x, y, c) => (y > AY + 19 ? 0 : undefined)); return fr;
}

// ---------------------------------------------------------------- his shot, the muzzle flash and the gale
const HOT = [md('200'), md('500'), md('720'), md('751'), md('774'), md('777')];
function shell(f) { const S = 18, b = new Bmp(S, S), c = 8.5, a0 = f * Math.PI / 2;
  b.each((x, y) => { const dx = x - c, dy = y - c, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx) - a0, r = 7 + Math.sin(th * 3) * 0.35; if (d > r) return; if (d > r - 1.3) return HOT[0]; if (d > r - 2.5) return HOT[1];
    const hx = dx + 1.6 * Math.cos(a0 + 2.4), hy = dy + 1.6 * Math.sin(a0 + 2.4), h = Math.hypot(hx, hy); return h < 1.3 ? HOT[5] : h < 2.6 ? HOT[4] : h < 4 ? HOT[3] : HOT[2]; });
  for (let k = 0; k < 3; k++) { const th = a0 + k * 2.1 + 0.4; b.pxOn(c + Math.cos(th) * 4.6, c + Math.sin(th) * 4.6, HOT[1]); }
  return [b, 9, 9]; }
function muzzle(f) { const b = new Bmp(40, 30), cy = 15;
  if (f === 0) { b.poly([[2, cy], [9, cy - 7], [12, cy - 3], [22, cy - 9], [19, cy - 2], [30, cy], [19, cy + 2], [22, cy + 9], [12, cy + 3], [9, cy + 7]], HOT[3]); b.poly([[3, cy], [9, cy - 4], [14, cy - 2], [24, cy], [14, cy + 2], [9, cy + 4]], HOT[5]); b.outline(HOT[2]); }
  else if (f === 1) { b.poly([[3, cy - 2], [10, cy - 6], [16, cy - 4], [26, cy - 7], [23, cy - 1], [34, cy], [23, cy + 1], [26, cy + 7], [16, cy + 4], [10, cy + 6], [3, cy + 2]], HOT[2]); b.poly([[4, cy], [10, cy - 3], [18, cy - 1], [18, cy + 1], [10, cy + 3]], HOT[4]); b.outline(HOT[1]);
    for (const [x, y] of [[30, cy - 9], [33, cy + 8], [37, cy - 4]]) b.px(x, y, HOT[3]); }
  else { for (const [x, y, r, c] of [[8, cy - 2, 3.2, 1], [15, cy + 2, 3.6, 1], [22, cy - 3, 3, 0], [28, cy + 1, 2.2, 0]]) disc(b, x, y, r, GREY[c]); const s = b.clone(); b.each((x, y, c) => (c && (!s.get(x - 1, y) || !s.get(x, y - 1)) ? GREY[2] : undefined)); for (const [x, y] of [[34, cy - 6], [36, cy + 5]]) b.px(x, y, HOT[2]); }
  return [b, 2, cy]; }
const DUST = [md('432'), md('654'), md('765'), md('777')];
function gale(f) { const b = new Bmp(50, 18);
  // streaks that run with the wind and roll up into a curl of dust at the front; a darker underside keeps them visible on any ground
  const dash = (y, x0, x1, off, c, th = 1) => { for (let x = x0; x <= x1; x++) { const k = (((x - off - f * 4) % 16) + 16) % 16; if (k >= 10) continue; const yy = y + Math.round(Math.sin(x * 0.2 + off) * 1); b.px(x, yy, k < 2 ? DUST[2] : c); if (th > 1) b.px(x, yy + 1, DUST[1]); } };
  dash(2, 4, 30, 0, DUST[3], 2); dash(6, 13, 28, 5, DUST[2]); dash(8, 0, 33, 8, DUST[3], 2); dash(12, 9, 27, 13, DUST[2]); dash(14, 4, 31, 3, DUST[3], 2);
  const curl = (cx, cy, r0, turns, big) => { const n = Math.round(turns * 60); for (let s = 0; s <= n; s++) { const th = Math.PI + s / 60 * 2 * Math.PI + f * 0.5, r = r0 * (1 - 0.75 * s / n), x = cx + Math.cos(th) * r * 1.25, y = cy + Math.sin(th) * r; if (big) b.pxOff(Math.round(x), Math.round(y) + 1, DUST[1]); b.px(x, y, s < n * 0.6 ? DUST[3] : DUST[2]); } };
  curl(40, 8, 6, 1.4, true); curl(34 + (f % 2), 3, 2.4, 0.9); curl(36 - (f % 2), 14, 2.4, 0.9);
  for (const [x, y] of [[(7 + f * 9) % 46, 0], [(22 + f * 7) % 46, 17], [47, 4 + f * 3], [(15 + f * 11) % 44, 11]]) b.px(x, y, DUST[1]);
  const s = b.clone(); b.each((x, y, c) => (!c && (s.get(x, y - 1) === DUST[1] || (s.get(x, y - 1) && !s.get(x, y + 1) && s.get(x - 1, y - 1) && s.get(x + 1, y - 1))) ? DUST[0] : undefined));
  return [b, 25, 9]; }
function hud() { const P = { K: OL, k: SK.k, s: SK.s, b: SK.b, l: SK.l, w: WH };
  return [Bmp.map([
    '.K...........K..',
    'KbK.........KbK.',
    'KlbK.......KbsK.',
    '.KlbKKKKKKKbsK..',
    '.KllllbbbbbbsK..',
    '.KlbbbbbbbbbsK..',
    '.KkkbbbbbbkksK..',
    '.KwwkkbbkkwwsKK.',
    'KKbwwwkkwwwbssbK',
    'KbKbbbkkbbbbsKK.',
    '.KKbbbbbbbbssK..',
    '..KbbbbbbbbsK...',
    '...KbbbbbbsK....',
    '...KbkbkbksK....',
    '....KbkbksK.....',
    '.....KKKKK......'], P), 8, 15]; }

export async function build({ log }) {
  const sh = new Sheet('demon', 1024); sh.scale = 3; sh.maxW = 700; sh.bg = '#4a2118';
  const both = w => ({ wingL: w, wingR: w });
  // hovering: slow heavy wing beat (down in two frames, up in four)
  const BEAT = [[-56, 80, 26], [-30, 70, 28], [4, 62, 29], [14, 70, 27], [-10, 86, 24], [-38, 90, 23]];
  sh.add('demon.fly', BEAT.map(([a, b, fan], i) => F(demon({ ...both({ a, b, fan }), tent: { t: i / 6 }, hd: { dy: [0, 0, 1, 1, 0, 0][i] } }).b)), { fps: 8 });
  // entrance: gathers himself, rears up with the wings wide, then thrusts the head forward
  const flex = { armL: { e: [-31, -3], w: [-34, -17] }, armR: { e: [31, -2], w: [36, -14] } };
  sh.add('demon.roar', [
    demon({ lean: 5, dy: 1, hd: { tilt: 12, dy: 1 }, ...both({ a: -12, b: 100, fan: 18, k: 0.82 }), tent: { t: 0, spread: 0.8 } }),
    demon({ lean: -9, dy: -2, hd: { tilt: -20, dy: -1 }, ...both({ a: -54, b: 72, fan: 29, k: 1.02 }), ...flex, gn: { at: [38, -22], a: -62 }, tent: { t: 0.2, spread: 1.1 } }),
    demon({ lean: 3, dy: -1, hd: { tilt: 6, dy: 2, mouth: 2 }, ...both({ a: -46, b: 70, fan: 30, k: 1.05 }), ...flex, gn: { at: [39, -21], a: -58 }, tent: { t: 0.45, spread: 1.2 } }),
    demon({ lean: 2, dy: -1, hd: { tilt: 3, dy: 2, mouth: 2, dx: 1 }, ...both({ a: -50, b: 73, fan: 29, k: 1.04 }), ...flex, gn: { at: [39, -22], a: -60 }, tent: { t: 0.7, spread: 1.15 } }),
  ].map(q => F(q.b)), { fps: 8, loop: false });
  // level 4, fifty years earlier. On guard: hanging quite still, wings round him like a cloak, the cannon upright in his fist
  const watch = { gn: { at: [27, 4], a: -86, gf: 0 }, armL: { e: [-29, 6], w: [-22, 20] }, armR: { e: [31, 5], w: [25, 14] } };
  sh.add('demon.guard', [[34, 0, 0], [31, 0, 1], [28, 1, 2], [31, 1, 1]].map(([a, dy, br], i) => F(demon({ breath: br, ...watch, hd: { tilt: 0, dy: dy * 0.5, eyes: 'narrow' }, ...both({ a, b: 68, fan: 16, k: 0.86 }), tent: { t: i / 4, spread: 0.72, amp: 0.55 } }).b)), { fps: 4 });
  // he sees who is there, and what is on him: the head comes up, the wings lift a little
  sh.add('demon.notice', [
    demon({ ...watch, hd: { tilt: -6, dy: -1, eyes: 'glare' }, ...both({ a: 14, b: 74, fan: 20, k: 0.9 }), tent: { t: 0.1, spread: 0.85 } }),
    demon({ lean: -3, dy: -1, ...watch, hd: { tilt: -8, dy: -1, eyes: 'glare' }, ...both({ a: -14, b: 78, fan: 24, k: 0.95 }), tent: { t: 0.3, spread: 0.95 } }),
    demon({ lean: -2, dy: -1, ...watch, hd: { tilt: -4, dy: 0, eyes: 'glare' }, ...both({ a: -10, b: 80, fan: 23, k: 0.95 }), tent: { t: 0.5, spread: 0.95 } }),
  ].map(q => F(q.b)), { fps: 6, loop: false });
  // and he bows: fist to the chest, head down, wings folding forward
  const vow = { armL: { e: [-27, 8], w: [-4, 3] }, gn: { at: [29, 8], a: -80, gf: 0 }, armR: { e: [31, 8], w: [27, 17] } };
  sh.add('demon.bow', [
    demon({ lean: 4, ...vow, hd: { tilt: 8, dy: 1, eyes: 'narrow' }, ...both({ a: 8, b: 76, fan: 20, k: 0.9 }), tent: { t: 0.6, spread: 0.85 } }),
    demon({ lean: 10, dy: 1, ...vow, hd: { tilt: 14, dy: 4, eyes: 'narrow' }, ...both({ a: 24, b: 72, fan: 18, k: 0.88 }), tent: { t: 0.75, spread: 0.8 } }),
    demon({ lean: 13, dy: 2, ...vow, hd: { tilt: 18, dy: 6, eyes: 'shut' }, ...both({ a: 32, b: 70, fan: 17, k: 0.87 }), tent: { t: 0.9, spread: 0.78 } }),
  ].map(q => F(q.b)), { fps: 7, loop: false });
  // cannon levelled: the muzzle sits at MUZZLE from the anchor in both frames
  const aimArms = { armL: { e: [-27, 3] }, armR: { e: [31, 0] } };
  const aim = i => demon({ lean: 3, hd: { tilt: 3, dy: 1 }, gn: { abs: [8, 4], a: 0 }, ...aimArms, ...both({ a: [-26, -20][i], b: 96, fan: 20, k: 0.86 }), tent: { t: i / 2, spread: 0.9 } });
  const a0 = aim(0); log('muzzle from anchor', a0.muzzle);
  sh.add('demon.aim', [a0, aim(1)].map(q => F(q.b)), { fps: 6 });
  sh.add('demon.fire', [[-5, -1, -7, -6, -34], [-3, 0, -3, -3, -30], [-1, 0, 0, 0, -26]].map(([gx, gy, ga, ln, wa], i) => F(demon({ lean: 3 + ln, hd: { tilt: 3 + ln, dy: 1 }, gn: { abs: [8 + gx, 4 + gy], a: ga }, ...aimArms, ...both({ a: wa, b: 90, fan: 22, k: 0.9 }), tent: { t: 0.25 + i / 6, spread: 0.9 } }).b)), { fps: 14, loop: false });
  // the dive: body thrown forward, wings swept back, tentacles streaming
  sh.add('demon.swoop', [0, 1, 2, 3].map(i => { const fl = [0, 5, 0, -5][i];
    return F(demon({ side: true, lean: 50, hd: { tilt: -30 }, gn: { abs: [30, 20], a: 18, gf: 3 }, armR: { ec: [-3, 9] }, armL: { ec: [23, 8] },
      wingR: { side: -1, phi: 200 + fl, b: 34, fan: 15, k: 1 }, wingL: { side: -1, phi: 224 + fl * 0.6, b: 36, fan: 15, k: 0.9 },
      tent: { t: i / 4, dir: 172, spread: 0.25, amp: 0.55, curl: 0.25, len: 1.05 } }).b); }), { fps: 12 });
  // the gale: chest out, both wings thrown hard forward
  const back = { armL: { e: [-31, 1], w: [-30, 14] }, armR: { e: [32, 0], w: [31, 12] }, gn: { at: [36, 20], a: 62 } };
  sh.add('demon.gust', [[-66, 72, 24, 1], [-38, 68, 27, 1], [20, 50, 31, 1.08], [-4, 68, 27, 1.02]].map(([a, b, fan, k], i) =>
    F(demon({ lean: [-5, 0, 4, 1][i], dy: [-1, 0, 1, 0][i], hd: { tilt: [-8, 0, 6, 2][i], mouth: i === 2 ? 1 : 0 }, ...back, ...both({ a, b, fan, k }), tent: { t: i / 4, spread: [1, 1, 0.8, 0.9][i] } }).b)), { fps: 10 });
  // worn out: sunk onto his tentacles, wings and head hanging, cannon lowered, breathing hard (ground 34 below the anchor)
  const G34 = AY + 32;
  sh.add('demon.tired', [0, 1, 2, 1].map((br, i) => { const q = demon({ lean: 3, breath: br, hd: { tilt: 14 - br, dy: 5 - br * 0.7, dx: 1, eyes: 'narrow' }, gn: { abs: [24, 28.5], a: 0, behind: true },
      armL: { e: [-28, 7 - br * 0.5], wc: [-27, 23], open: true }, armR: { e: [29, 7 - br * 0.5], wc: [27, 21] },
      ...both({ a: 32 - br * 2, b: 74, fan: 19, k: 0.82, ground: G34 }), tent: { t: i / 4, ground: G34, slack: 0.5, amp: 0.5, len: 0.9, curl: 0.8, spread: 1.3, depth: 1.6 },
      extra: fr => { if (i > 0) puff(fr, AX + 14, AY - 2, i - 1); } }); q.b.each((x, y) => (y > AY + 33 ? 0 : undefined)); return F(q.b); }), { fps: 5 });
  // struck
  sh.add('demon.hurt', [[-15, -3, -20], [-9, -2, -12]].map(([ln, x, tl], i) => F(demon({ lean: ln, hd: { tilt: tl, eyes: 'narrow' }, gn: { at: [3, 9], a: -14 + i * 6 }, ...both({ a: [-64, -50][i], b: [96, 88][i], fan: 22, k: 0.96 }), tent: { t: 0.3 + i * 0.2, dir: 90 - ln * 1.5, spread: 1.1 } }).b)), { fps: 8 });
  // his strength goes: wings crumple, the cannon slips away, he sinks onto his side
  const limp = { armL: { e: [-26, 6], w: [-25, 21], open: true }, armR: { e: [27, 6], w: [27, 21], open: true } };
  sh.add('demon.fall', [
    F(demon({ lean: -5, hd: { tilt: 10, eyes: 'narrow' }, gn: { abs: [12, 17], a: 22 }, armL: limp.armL, ...both({ a: -18, b: 108, fan: 16, k: 0.86 }), tent: { t: 0.1, amp: 0.6 } }).b),
    F(demon({ lean: 20, dy: 1, hd: { tilt: 16, dy: 3, eyes: 'shut' }, gn: { abs: [28, 30], a: 52, behind: true }, ...limp, wingL: { a: -30, b: 112, fan: 14, k: 0.8 }, wingR: { a: 8, b: 116, fan: 13, k: 0.76 }, tent: { t: 0.3, amp: 0.5, dir: 100 } }).b),
    F(demon({ side: true, lean: 62, hd: { tilt: -6, dy: 1, eyes: 'shut' }, gn: { abs: [40, 34], a: 96 }, armR: { ec: [14, 10], wc: [26, 17], open: true }, armL: { ec: [24, 4], wc: [36, 10], open: true },
      wingR: { side: -1, phi: 214, b: 74, fan: 15, k: 0.82 }, wingL: { side: -1, phi: 236, b: 64, fan: 14, k: 0.7 }, tent: { t: 0.5, amp: 0.5, dir: 150, spread: 0.4, grav: 0.3 } }).b),
    F(lying({ lift: 2, eyes: 'narrow', headUp: 2, gunAt: [-13, 13], gunA: -16, wingPhi: 198, wingB: 54, t: 0.7 })),
  ], { fps: 8, loop: false });
  // subdued: asleep on the ground, breathing slowly (ground 20 below the anchor)
  sh.add('demon.down', [0, 1, 2, 1].map((br, i) => F(lying({ br, t: 0, puffN: i === 2 ? 0 : i === 3 ? 1 : -1 }))), { fps: 3 });
  sh.add('demon.shell', [0, 1, 2, 3].map(shell), { fps: 14 });
  sh.add('demon.muzzle', [0, 1, 2].map(muzzle), { fps: 16, loop: false });
  sh.add('demon.gale', [0, 1, 2, 3].map(gale), { fps: 12, trim: false });
  sh.add('hud.demon', [hud()], { fps: 1, trim: false });
  return sh;
}
