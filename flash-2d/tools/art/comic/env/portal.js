// The cave of the portal (the cut scene after level 3), painted the way the story's cities are: real forms in real perspective,
// flat tones with hard edges, ink lines of varying weight, one light: the portal.
//   npx electron tools/canvas.mjs tools/art/comic/env/portal.js cave|frame|side|side_near|walk|walk_floor|walk_near|all [draft]
//   -> portal_cave, portal_frame (seen straight on), portal_side, portal_side_near (from the side), cave_walk, cave_walk_floor, cave_walk_near
// Every run also writes a preview with stand-ins for the vortex and the heroes to the work folder below (never into the pictures);
// 'shots' puts the saved pictures together roughly as the game shows them.
import { setup, layer, done, mix, hex, css, clamp, lerp, sstep, rng, noise2, hash2, rule, poly, brush, grain, atop, vgrad, rgrad } from './kit.js';

const CAVE = '/private/tmp/claude-501/s/047931224288/scratchpad/portal/cave';
const INK = [7, 8, 22];

// ---- vectors ------------------------------------------------------------------------------------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const centroid = P => { let c = [0, 0, 0]; for (const p of P) c = add(c, p); return mul(c, 1 / P.length); };
const newell = P => { let n = [0, 0, 0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } return n; };

// ---- camera: looks along +z, no tilt (uprights stay upright); hy is the horizon ----------------------
const camera = (f, cx, hy, eye) => ({ f, cx, hy, eye, near: 0.12, p: P => { const z = P[2] - eye[2]; return [cx + f * (P[0] - eye[0]) / z, hy - f * (P[1] - eye[1]) / z, z]; }, ray: (sx, sy, z) => [eye[0] + (sx - cx) / f * z, eye[1] - (sy - hy) / f * z, eye[2] + z], px: z => f / z });
/** Straight-on camera for pictures that must tile: x maps to x, depth slides up the picture. */
const ortho = (k, x0, y0, rise) => ({ ortho: true, eye: [0, 1e4, -1e4], near: -1e9, p: P => [x0 + P[0] * k, y0 - P[1] * k - P[2] * k * rise, 10 + P[2]], px: () => k });
const clipNear = (P, zn) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = a[2] >= zn, ib = b[2] >= zn; if (ia) out.push(a); if (ia !== ib) out.push(lerp3(a, b, (zn - a[2]) / (b[2] - a[2]))); } return out; };

// ---- meshes ---------------------------------------------------------------------------------------
class Mesh {
  constructor() { this.V = []; this.F = []; this.map = new Map(); }
  v(P) { const k = Math.round(P[0] * 4000) + ',' + Math.round(P[1] * 4000) + ',' + Math.round(P[2] * 4000); let i = this.map.get(k); if (i === undefined) { i = this.V.length; this.V.push(P); this.map.set(k, i); } return i; }
  /** A flat face whose outside is away from 'inside'. */
  face(P, inside, tag) { let idx = P.map(p => this.v(p)); idx = idx.filter((v, i) => v !== idx[(i + idx.length - 1) % idx.length]); if (idx.length < 3) return; const Q = idx.map(i => this.V[i]), n = newell(Q); if (len(n) < 1e-9) return; if (dot(n, sub(centroid(Q), inside)) < 0) idx.reverse(); this.F.push({ v: idx, tag }); }
  /** Four corners that need not lie flat: split along one diagonal. */
  quad(a, b, c, d, inside, flip, tag) { const n = nrm(newell([a, b, c])), off = Math.abs(dot(n, sub(d, a))), size = Math.max(len(sub(c, a)), len(sub(d, b))); if (off < size * 0.004) return this.face([a, b, c, d], inside, tag); if (flip) { this.face([a, b, d], inside, tag); this.face([b, c, d], inside, tag); } else { this.face([a, b, c], inside, tag); this.face([a, c, d], inside, tag); } }
  add(M) { for (const f of M.F) this.F.push({ v: f.v.map(i => this.v(M.V[i])), tag: f.tag }); return this; }
}

/**
 * Turned rock: rings [y, r, dx, dz] round an axis at (x, z), with n uneven sides. A ring of radius 0 is a point.
 * o: n, jit (radius), yjit, squash [sx, sz], capTop, capBottom, phase
 */
function lathe(R, x, z, rings, o = {}) { const M = new Mesh(), n = o.n ?? 6, ang = [], jit = o.jit ?? 0.14, [sx, sz] = o.squash ?? [1, 1]; let a = 0; for (let i = 0; i < n; i++) { ang.push(a); a += 0.55 + 0.9 * R(); } const ph = (o.phase ?? R()) * 6.283; for (let i = 0; i < n; i++) ang[i] = ang[i] / a * 6.283 + ph;
  const ring = rings.map(([y, r, dx = 0, dz = 0], k) => ang.map((t, i) => { const rr = r * (1 + jit * (R() - 0.5) * 2); return [x + dx + Math.cos(t) * rr * sx, y + (r > 0 ? (o.yjit ?? 0) * (R() - 0.5) * 2 : 0), z + dz + Math.sin(t) * rr * sz]; }));
  for (let k = 0; k < rings.length - 1; k++) { const mid = [x + ((rings[k][2] ?? 0) + (rings[k + 1][2] ?? 0)) / 2, (rings[k][0] + rings[k + 1][0]) / 2, z + ((rings[k][3] ?? 0) + (rings[k + 1][3] ?? 0)) / 2]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; M.quad(ring[k][i], ring[k][j], ring[k + 1][j], ring[k + 1][i], mid, R() < 0.5); } }
  for (const [on, k, dy] of [[o.capBottom, 0, 1], [o.capTop, rings.length - 1, -1]]) if (on) { const c = [x + (rings[k][2] ?? 0), rings[k][0], z + (rings[k][3] ?? 0)], ins = add(c, [0, dy * 0.05, 0]); M.face(ring[k], ins); }
  return M; }

/** A block standing proud of a wall: base outline on the wall, a smaller flat front 'off' out along N (tilted by tilt), sloping sides. */
function block(M, base, N, off, inset, tilt = [0, 0], tag) { const c = centroid(base), U = nrm(sub(base[1], base[0])), W = cross(N, U), front = base.map(p => { const d = sub(c, p), l = len(d), q = add(p, mul(d, Math.min(0.42, inset / l))), r = sub(q, c); return add(q, mul(N, Math.max(0.002, off + (tilt.length === 3 ? dot(r, tilt) : tilt[0] * dot(r, U) + tilt[1] * dot(r, W))))); }), ins = add(c, mul(N, Math.min(off * 0.4, 0.001)));
  M.face(front, ins, tag ?? 'front'); for (let i = 0; i < base.length; i++) { const j = (i + 1) % base.length; M.quad(base[i], base[j], front[j], front[i], ins, false, 'side'); } }

/**
 * A wall of bedded rock: courses between straight, slightly dipping bedding lines, each split by slanted joints into blocks.
 * at(u, v) -> point on the wall, N its normal. o: w, h, rowH(v, R) -> course height, blockW(v, R), amp(u, v) -> how far a block may stand out, inset, dip
 */
function bedded(R, at, N, o) { const M = new Mesh(), lines = []; let v = o.v0 ?? 0; while (v < o.h) { lines.push([v, (R() - 0.5) * 2 * (o.dip ?? 0.03)]); v += o.rowH(v, R); } lines.push([o.h, 0]); lines[0][1] = 0;
  const lv = (k, u) => lines[k][0] + lines[k][1] * (u - o.w / 2);
  for (let k = 0; k < lines.length - 1; k++) { const vm = (lines[k][0] + lines[k + 1][0]) / 2; let u = (o.u0 ?? 0) - R() * o.blockW(vm, R) * 0.6, jb = u, jt = u; while (u < o.w) { const wd = o.blockW(vm, R), slant = (R() - 0.5) * (o.slant ?? 0.25) * (lines[k + 1][0] - lines[k][0]), nb = u + wd, b0 = Math.max(o.u0 ?? 0, jb), t0 = Math.max(o.u0 ?? 0, jt), b1 = Math.min(o.w, nb - slant), t1 = Math.min(o.w, nb + slant);
      if (b1 - b0 > 0.01 && t1 - t0 > 0.01 && !(o.skip && o.skip((b0 + b1) / 2, vm))) { const um = (b0 + b1) / 2, a = o.amp(um, vm), hgt = lines[k + 1][0] - lines[k][0]; let base = [at(b0, lv(k, b0)), at(b1, lv(k, b1)), at(t1, lv(k + 1, t1)), at(t0, lv(k + 1, t0))]; if (o.cut && R() < o.cut) { const i = Math.floor(R() * 4), A = base[i], P0 = base[(i + 3) % 4], P1 = base[(i + 1) % 4], ca = 0.12 + 0.3 * R(), cb = 0.12 + 0.3 * R(); base.splice(i, 1, lerp3(A, P0, ca), lerp3(A, P1, cb)); } block(M, base, N, a * (0.25 + 0.75 * R()), Math.min(o.inset ?? 0.03, hgt * 0.3) * (0.6 + 0.8 * R()), [(R() - 0.5) * (o.tilt ?? 0.1), (R() - 0.5) * (o.tilt ?? 0.1)]); }
      jb = nb - slant; jt = nb + slant; u = nb; } }
  return M; }

/**
 * A face of broken rock: irregular many-sided blocks (the cells round scattered points, wider than high), each standing out a little
 * differently. at(u, v) -> point on the wall, N its normal. o: w, h, size(u, v) -> block size, amp(u, v), inset, tilt, wide (cells' width to height), skip(u, v)
 */
function fractured(R, at, N, o) { const M = new Mesh(), seeds = [], wide = o.wide ?? 1.5; for (let i = 0, miss = 0; i < 6000 && miss < 400; i++) { const u = (o.u0 ?? 0) - 0.3 + R() * (o.w - (o.u0 ?? 0) + 0.6), v = (o.v0 ?? 0) - 0.1 + R() * (o.h - (o.v0 ?? 0) + 0.2), r = o.size(u, v) * (0.62 + 0.76 * R()); if (o.period && (u < 0 || u >= o.period)) continue; if (seeds.some(q => { let du = Math.abs(q[0] - u); if (o.period) du = Math.min(du, o.period - du); return Math.hypot(du, (q[1] - v) * wide) < (r + q[2]) * 0.5; })) { miss++; continue; } miss = 0; seeds.push([u, v, r]); }
  const own = seeds.length; if (o.period) for (let i = 0; i < own; i++) seeds.push([seeds[i][0] - o.period, seeds[i][1], 0], [seeds[i][0] + o.period, seeds[i][1], 0]);
  const clip = (P, a, b, c) => { const out = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c; if (dp <= 0) out.push(p); if ((dp <= 0) !== (dq <= 0)) { const k = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); } } return out; };
  for (const sd of seeds.slice(0, own)) { let P = o.period ? [[-o.period, (o.v0 ?? 0) * wide], [2 * o.period, (o.v0 ?? 0) * wide], [2 * o.period, o.h * wide], [-o.period, o.h * wide]] : [[o.u0 ?? 0, (o.v0 ?? 0) * wide], [o.w, (o.v0 ?? 0) * wide], [o.w, o.h * wide], [o.u0 ?? 0, o.h * wide]]; const sx = sd[0], sy = sd[1] * wide; for (const t of seeds) { if (t === sd) continue; const tx = t[0], ty = t[1] * wide, dx = tx - sx, dy = ty - sy; if (dx * dx + dy * dy > 16) continue; P = clip(P, dx, dy, (dx * (sx + tx) + dy * (sy + ty)) / 2); if (P.length < 3) break; }
    if (P.length < 3) continue; let Q = P.map(([x, y]) => [x, y / wide]); const cu = Q.reduce((a, q) => a + q[0], 0) / Q.length, cv = Q.reduce((a, q) => a + q[1], 0) / Q.length; if (o.skip && o.skip(cu, cv)) continue;
    Q = Q.filter((q, i) => { const r = Q[(i + 1) % Q.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 0.02; }); if (Q.length < 3) continue; const a = o.amp(cu, cv), size = Math.sqrt(Math.abs(Q.reduce((s, q, i) => { const r = Q[(i + 1) % Q.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2);
    block(M, Q.map(([x, y]) => at(x, y)), N, a * (0.2 + 0.8 * R()), Math.min(o.inset ?? 0.03, size * 0.2) * (0.6 + 0.8 * R()), [(R() - 0.5) * (o.tilt ?? 0.1), (R() - 0.5) * (o.tilt ?? 0.1)]); }
  return M; }

/**
 * A wall in slanting beds: the bedding lines run right across it, dipping and gently bending; leaning joints split each bed into
 * long blocks; 'clefts' are left open down through the beds. at(u, v) -> point on the wall.
 * o: w, h, beds [v at the middle, ...], slope, lean, jointW(k, R), step(k) -> how far bed k stands out, amp, inset, tilt, clefts [[u, width]], skip(u, v)
 */
function strata(R, at, N, o) { const M = new Mesh(), kn = 0.3, nk = Math.ceil(o.w / kn) + 1, wob = noise2(o.seed ?? 7), lines = o.beds.map((v0, k) => Array.from({ length: nk + 1 }, (_, i) => v0 + (o.slope ?? 0) * (i * kn - o.w / 2) + (k && k < o.beds.length - 1 ? (wob(i * 0.37 + k * 5.1, k * 3.3) - 0.5) * (o.bend ?? 0.12) + (wob(i * 1.3 + k, 9 + k) - 0.5) * 0.04 : 0)));
  const lv = (k, u) => { const x = clamp(u / kn, 0, nk - 1e-6), i = Math.floor(x); return lerp(lines[k][i], lines[k][i + 1], x - i); }, lean = o.lean ?? 0.2;
  for (let k = 0; k < lines.length - 1; k++) { const hm = o.beds[k + 1] - o.beds[k], joints = []; let u = -R() * o.jointW(k, R); while (u < o.w + 1) { joints.push({ b: u - lean * hm / 2 + (R() - 0.5) * 0.1, t: u + lean * hm / 2 + (R() - 0.5) * 0.1, kink: (R() - 0.5) * 0.08 }); u += o.jointW(k, R); }
    for (const [cu, cw] of o.clefts ?? []) { const c = cu + lean * (o.beds[k] + hm / 2 - o.h / 2) + (R() - 0.5) * 0.05, w = cw * (0.6 + 0.8 * R()); for (let j = joints.length - 1; j >= 0; j--) if (Math.abs((joints[j].b + joints[j].t) / 2 - c) < 0.22) joints.splice(j, 1); joints.push({ b: c - w / 2 - lean * hm / 2, t: c - w / 2 + lean * hm / 2, kink: 0.02, gap: true }, { b: c + w / 2 - lean * hm / 2, t: c + w / 2 + lean * hm / 2, kink: -0.02 }); }
    joints.sort((a, b) => a.b - b.b);
    for (let j = 0; j < joints.length - 1; j++) { const A = joints[j], B = joints[j + 1]; if (A.gap) continue; const b0 = clamp(A.b, 0, o.w), b1 = clamp(B.b, 0, o.w), t0 = clamp(A.t, 0, o.w), t1 = clamp(B.t, 0, o.w); if (b1 - b0 < 0.03 || t1 - t0 < 0.03) continue; const um = (b0 + b1 + t0 + t1) / 4, vm = (lv(k, um) + lv(k + 1, um)) / 2; if (o.skip && o.skip(um, vm)) continue;
      const P = [[b0, lv(k, b0)]]; for (let i = Math.ceil(b0 / kn + 0.2); i * kn < b1 - 0.06; i++) P.push([i * kn, lines[k][i]]); P.push([b1, lv(k, b1)]); const mr = [(b1 + t1) / 2 + B.kink, (lv(k, b1) + lv(k + 1, t1)) / 2]; if (B.b > 0 && B.b < o.w) P.push(mr); P.push([t1, lv(k + 1, t1)]); for (let i = Math.floor(t1 / kn - 0.2); i * kn > t0 + 0.06; i--) P.push([i * kn, lines[k + 1][i]]); P.push([t0, lv(k + 1, t0)]); if (A.b > 0 && A.b < o.w) P.push([(b0 + t0) / 2 + A.kink, (lv(k, b0) + lv(k + 1, t0)) / 2]);
      const a = o.amp ? o.amp(um, vm) : 0.05; block(M, P.map(([x, y]) => at(x, y)), N, (o.step ? o.step(k, um) : 0) + a * R(), Math.min(o.inset ?? 0.03, hm * 0.22) * (0.6 + 0.8 * R()), [(R() - 0.5) * (o.tilt ?? 0.08), (R() - 0.5) * (o.tilt ?? 0.08)]); } }
  return M; }
/** A long hooked point of rock lying on a wall: a blade with a ridge, from a broad root to a fine tip. pt(tau) -> [inner, outer] on the wall, N the wall's normal. */
function hook(pt, N, hgt, n = 8) { const M = new Mesh(), I = [], O = [], G = []; for (let i = 0; i <= n; i++) { const tau = i / n, [a, b] = pt(tau); I.push(a); O.push(b); G.push(add(lerp3(a, b, 0.42), mul(N, hgt * (1 - tau) ** 0.8 + 0.004))); }
  for (let i = 0; i < n; i++) { const ins = lerp3(lerp3(I[i], O[i], 0.5), lerp3(I[i + 1], O[i + 1], 0.5), 0.5); M.quad(I[i], I[i + 1], G[i + 1], G[i], ins, false, 'in'); M.quad(G[i], G[i + 1], O[i + 1], O[i], ins, true, 'out'); } M.face([I[0], G[0], O[0]], lerp3(lerp3(I[0], O[0], 0.5), lerp3(I[1], O[1], 0.5), 0.5)); return M; }

// ---- light and tone ---------------------------------------------------------------------------------
/** The portal as a lamp: C its place, n the way it faces (null: all round). Returns light(P, N) -> strength. */
const lamp = (C, n, o = {}) => { const P0 = o.plane ?? C; return (P, N) => { const L = sub(C, P), d = len(L), nl = dot(N, L) / d, w = o.wrap ?? 0.12, q = sub(P, P0), e = n ? lerp(o.back ?? 0.03, 1, sstep(-0.3, 0.05, dot(n, q) / (len(q) || 1))) : 1; return (o.power ?? 1) * e * Math.max(0, (nl + w) / (1 + w)) / (d * d + (o.soft ?? 0.12)) + (o.amb ?? 0.008) / (1 + (o.ambFall ?? 0.12) * d * d) * (0.72 + 0.28 * N[1]); }; };
const ROCK = { cols: ['#0a0a1e', '#16143a', '#242456', '#333e7e', '#4a70b6', '#86c9ef', '#e2f8ff'].map(hex), T: [0.004, 0.012, 0.035, 0.12, 0.45, 1.6] };
const bandOf = (T, v) => { let k = 0; while (k < T.length && v >= T[k]) k++; return k; };

/**
 * Draw a mesh: faces far to near, each in flat tones cut where the light falls off; then its lines.
 * S: cam, light, pal { cols, T }, haze(z) -> 0..1, hazeC, tint(P, col) -> col, ink { sil, crease, min }, lw (line weight at 1 unit = 1000 px), fine (px)
 */
function drawMesh(g, M, S) { const { cam, light, pal } = S, V = M.V, eye = cam.eye, zn = eye[2] + cam.near, nzw = noise2(S.seed ?? 3);
  const F = M.F.map((f, i) => { const P = f.v.map(k => V[k]), N = nrm(newell(P)), c = centroid(P), toEye = cam.ortho ? [0, 0.6, -0.8] : sub(eye, c); return { i, f, P, N, c, front: dot(N, toEye) > 0, depth: cam.ortho ? c[2] - c[1] * 0.5 : len(sub(c, eye)), done: false, I: light(c, N) }; });
  const edges = new Map(); for (const q of F) { const v = q.f.v; for (let k = 0; k < v.length; k++) { const a = v[k], b = v[(k + 1) % v.length], key = a < b ? a * 1e6 + b : b * 1e6 + a; if (!edges.has(key)) edges.set(key, []); edges.get(key).push(q); } }
  const colour = (k, P) => { let c = pal.cols[Math.min(k, pal.cols.length - 1)]; if (S.tint) c = S.tint(P, c, k); if (S.haze) c = mix(c, S.hazeC, S.haze(cam.ortho ? P[2] : P[2] - eye[2])); return c; };
  const path = polys => { g.beginPath(); for (const Q of polys) { if (Q.length < 3) continue; let ar = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; ar += a[0] * b[1] - b[0] * a[1]; } const q = ar < 0 ? [...Q].reverse() : Q; q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); } };
  const lwAt = P => { const s = cam.p(P); return [s, clamp(cam.px(s[2]) / 1000, 0.25, 2.2) * (S.lw ?? 4) * (0.55 + 0.9 * nzw(P[0] * 3.1 + P[2] * 1.7, P[1] * 3.1 - P[2] * 0.9))]; };
  const line = (a, b, w, col) => { if (a[2] < zn && b[2] < zn) return; if (a[2] < zn) a = lerp3(a, b, (zn - a[2]) / (b[2] - a[2])); else if (b[2] < zn) b = lerp3(b, a, (zn - b[2]) / (a[2] - b[2])); const [pa, wa] = lwAt(a), [pb, wb] = lwAt(b); g.fillStyle = col; rule(g, pa, pb, wa * w, wb * w); for (const [q, r] of [[pa, wa * w], [pb, wb * w]]) if (r > 1.2) { g.beginPath(); g.arc(q[0], q[1], r / 2, 0, 7); g.fill(); } };
  const fine = S.fine ?? 46, T = pal.T;
  if (S.keep) for (const q of F) if (!S.keep(q)) q.front = false;
  for (const q of F.filter(q => q.front).sort((a, b) => b.depth - a.depth)) { const P3 = clipNear(q.P, zn); if (P3.length < 3) { q.done = true; continue; } const P2 = P3.map(cam.p); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const s of P2) { x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); }
    if (x1 < -80 || y1 < -80 || x0 > S.W + 80 || y0 > S.H + 80) { q.done = true; continue; }
    const size = Math.max(x1 - x0, y1 - y0), Iv = P3.map(p => light(p, q.N)), kmin = Math.min(...Iv.map(v => bandOf(T, v)), bandOf(T, q.I)), kmax = Math.max(...Iv.map(v => bandOf(T, v)), bandOf(T, q.I));
    q.band = bandOf(T, q.I);
    if (S.flat || (size < fine && kmin === kmax) || size < 14) { const c = css(colour(q.band, q.c)); path([P2]); g.fillStyle = c; g.fill(); g.strokeStyle = c; g.lineWidth = 0.9; g.stroke(); }
    else { // cut the face where the light crosses a threshold
      const cum = []; let lo = 99; const tri = (a, b, c, Ia, Ib, Ic, d) => { const sa = cam.p(a), sb = cam.p(b), sc = cam.p(c), sz = Math.max(Math.hypot(sa[0] - sb[0], sa[1] - sb[1]), Math.hypot(sb[0] - sc[0], sb[1] - sc[1]), Math.hypot(sc[0] - sa[0], sc[1] - sa[1]));
        if (sz > fine && d < 7) { const ab = lerp3(a, b, 0.5), bc = lerp3(b, c, 0.5), ca = lerp3(c, a, 0.5), Iab = light(ab, q.N), Ibc = light(bc, q.N), Ica = light(ca, q.N); tri(a, ab, ca, Ia, Iab, Ica, d + 1); tri(ab, b, bc, Iab, Ib, Ibc, d + 1); tri(ca, bc, c, Ica, Ibc, Ic, d + 1); tri(ab, bc, ca, Iab, Ibc, Ica, d + 1); return; }
        const ka = bandOf(T, Ia), kb = bandOf(T, Ib), kc = bandOf(T, Ic), k0 = Math.min(ka, kb, kc), k1 = Math.max(ka, kb, kc); lo = Math.min(lo, k0); for (let k = 1; k <= k1; k++) { if (k <= k0) { (cum[k] ??= []).push([sa, sb, sc]); continue; } const t = T[k - 1], pts = [[sa, Ia], [sb, Ib], [sc, Ic]], out = []; for (let i = 0; i < 3; i++) { const [p, ip] = pts[i], [r, ir] = pts[(i + 1) % 3]; if (ip >= t) out.push(p); if ((ip >= t) !== (ir >= t)) { const u = (t - ip) / (ir - ip); out.push([p[0] + (r[0] - p[0]) * u, p[1] + (r[1] - p[1]) * u]); } } if (out.length > 2) (cum[k] ??= []).push(out); } };
      for (let i = 1; i < P3.length - 1; i++) tri(P3[0], P3[i], P3[i + 1], Iv[0], Iv[i], Iv[i + 1], 0);
      const c0 = css(colour(lo, q.c)); path([P2]); g.fillStyle = c0; g.fill(); g.strokeStyle = c0; g.lineWidth = 0.9; g.stroke(); g.save(); path([P2]); g.clip(); for (let k = lo + 1; k < cum.length; k++) if (cum[k]) { path(cum[k]); g.fillStyle = css(colour(k, q.c)); g.fill(); } g.restore(); }
    q.done = true; if (S.ink === null) continue;
    // lines: outline where the form turns away, creases where two planes meet
    const ink = S.ink ?? {}, v = q.f.v, inkC = ink.col ? ink.col : S.haze ? mix(INK, S.hazeC, S.haze(cam.ortho ? q.c[2] : q.c[2] - eye[2]) * 0.8) : INK;
    for (let k = 0; k < v.length; k++) { const a = v[k], b = v[(k + 1) % v.length], key = a < b ? a * 1e6 + b : b * 1e6 + a, others = edges.get(key).filter(o => o !== q), o = others[0];
      if (!o || !o.front) { if ((S.open === false && !o) || ink.sil === 0) continue; const w = (ink.sil ?? 1) * (1.2 - 0.55 * sstep(T[2], T[4], q.I)); line(V[a], V[b], w, css(inkC)); }
      else if (o.done) { const ang = Math.acos(clamp(dot(q.N, o.N), -1, 1)), concave = dot(q.N, sub(o.c, q.c)) > 1e-5, kk = Math.max(q.band, o.band ?? 0); if (ang < (ink.min ?? 0.3)) continue; let w = (ink.crease ?? 0.5) * sstep(ink.min ?? 0.3, 1.3, ang) * (concave ? 1.5 : 0.8); if (w < 0.08) continue; const dark = kk <= 1 ? 0.45 : 1; line(V[a], V[b], w, css(mix(colour(Math.min(q.band, o.band ?? 0), q.c), inkC, dark))); } } } }

/** Hard-edged shadows thrown from C by meshes onto the flat piece 'onto' (points in space, in order), filled with col. */
function shadows(g, cam, C, meshes, onto, col) { const N = nrm(newell(onto)), P0 = onto[0], side = Math.sign(dot(N, sub(C, P0))) || 1, zn = cam.eye[2] + cam.near; g.save(); g.beginPath(); clipNear(onto, zn).map(cam.p).forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.clip(); g.beginPath();
  for (const M of meshes) for (const f of M.F) { const Q = []; let ok = true; for (const i of f.v) { const p = M.V[i], d = sub(p, C); let den = dot(N, d) * side; if (dot(N, sub(p, P0)) * side < 0.004) { ok = false; break; } if (den > -1e-3) den = -1e-3; const t = dot(N, sub(P0, C)) * side / den; Q.push(add(C, mul(d, Math.min(t, 400)))); } if (!ok) continue; const S2 = clipNear(Q, zn).map(cam.p); if (S2.length < 3) continue; let ar = 0; for (let i = 0; i < S2.length; i++) { const a = S2[i], b = S2[(i + 1) % S2.length]; ar += a[0] * b[1] - b[0] * a[1]; } if (Math.abs(ar) < 2) continue; if (ar < 0) S2.reverse(); S2.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }
  g.fillStyle = col; g.fill(); g.restore(); }

// ---- rock forms -----------------------------------------------------------------------------------
const turn = (M, c, ax, az) => { const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(az), sb = Math.sin(az); M.V = M.V.map(p => { let x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2]; [y, z] = [y * ca - z * sa, y * sa + z * ca]; [x, y] = [x * cb - y * sb, x * sb + y * cb]; return [x + c[0], y + c[1], z + c[2]]; }); M.map = new Map(); return M; };
/** A stalactite hanging from (x, top, z): thick root, uneven taper with a shoulder or two, a slight bend, sometimes a broken tip. */
function stalactite(R, x, z, top, length, r, o = {}) { const n = o.n ?? 5 + Math.floor(R() * 3), rings = [], bend = (R() - 0.5) * r * 1.2, blunt = !o.sharp && R() < 0.18, s1 = 0.14 + 0.22 * R(), s2 = 0.5 + 0.22 * R(), pw = 0.95 + 0.6 * R(), ts = [0, 0.05, s1, s1 + 0.08, (s1 + s2) / 2 + 0.03, s2, s2 + 0.08, 0.88, 1];
  for (let i = 0; i < ts.length; i++) { const t = ts[i] * (blunt ? 0.8 : 1), last = i === ts.length - 1, rr = last ? (blunt ? r * 0.1 : 0) : r * (0.05 + 0.95 * (1 - t) ** pw) * (ts[i] > s1 ? 0.7 : 1) * (ts[i] > s2 ? 0.68 : 1) * (i === 0 ? 1.45 : 1) * (0.92 + 0.16 * R()); rings.push([top - length * t, rr, bend * t * t, bend * 0.5 * t]); } return lathe(R, x, z, rings.reverse(), { n, jit: 0.13, yjit: length * 0.022, capBottom: blunt, ...o }); }
/** A stalactite with smaller points beside its root. Returns the meshes, far ones first. */
function stalCluster(R, x, z, top, length, r, more = 1 + Math.floor(R() * 3)) { const out = [{ M: stalactite(R, x, z, top, length, r, { sharp: true }), z }]; for (let i = 0; i < more; i++) { const a = R() * 6.283, d = r * (0.8 + 0.5 * R()), zz = z + Math.sin(a) * d * 0.5; out.push({ M: stalactite(R, x + Math.cos(a) * d, zz, top, length * (0.22 + 0.4 * R()), r * (0.38 + 0.25 * R()), { sharp: true }), z: zz }); } return out.sort((p, q) => q.z - p.z); }
/** A spire standing on y0: built like a stalactite turned over, with a spreading foot, shoulders and a fine point. */
function spire(R, x, z, y0, height, r, o = {}) { const M = stalactite(R, x, z, 0, height, r, { sharp: true, ...o }); M.V = M.V.map(q => [q[0], y0 - q[1], q[2]]); M.F.forEach(q => q.v.reverse()); M.map = new Map(); return M; }
/** A stalagmite standing on y0: a blunt cone with ledges. */
function stalagmite(R, x, z, y0, height, r, o = {}) { const n = 5 + Math.floor(R() * 3), rings = [[y0 - 0.03, r * 1.25]], bend = (R() - 0.5) * r * 0.7, ts = [0.08, 0.26, 0.46, 0.66, 0.84, 1]; for (let i = 0; i < ts.length; i++) { const t = ts[i], last = i === ts.length - 1; rings.push([y0 + height * t, last ? 0 : r * (1 - t ** 1.5) * (i % 2 ? 0.9 : 1.08), bend * t, 0]); } return lathe(R, x, z, rings, { n, jit: 0.14, ...o }); }
/** A column from floor to roof: wide foot, narrow waist, wide head, with a ledge or two. */
function column(R, x, z, y0, y1, r, o = {}) { const n = o.n ?? 6 + Math.floor(R() * 2), h = y1 - y0, waist = o.waist ?? 0.35 + 0.2 * R(), rings = [], prof = t => { const d = Math.abs(t - waist) / (t < waist ? waist : 1 - waist); return r * (0.55 + 0.75 * d ** 1.7); }; for (const t of [-0.02, 0.05, 0.14, 0.26, waist, 0.55, 0.7, 0.82, 0.93, 1.02]) rings.push([y0 + h * t, prof(clamp(t)) * (R() < 0.3 ? 1.12 : 1), (R() - 0.5) * r * 0.12, (R() - 0.5) * r * 0.12]); return lathe(R, x, z, rings, { n, jit: 0.1, ...o }); }
/** A buttress of the wall: a broad, flattened pier with ledges, a spreading foot, and a head that widens into the overhang above. */
function buttress(R, x, z, r, top, o = {}) { const rings = [[-0.03, r * 1.3], [0.07 + 0.08 * R(), r * 1.2]]; let y = 0.2 + 0.2 * R(), rr = r, dx = 0; while (y < top) { rr = r * (0.88 + 0.24 * R()) * (1 + (o.flare ?? 0.9) * sstep(o.from ?? 1.15, top, y) ** 1.5); dx += (R() - 0.5) * r * 0.12; rings.push([y, rr, dx, 0]); if (R() < 0.6) rings.push([y + 0.03 + 0.03 * R(), rr * (R() < 0.5 ? 0.8 : 1.2), dx, 0]); y += 0.2 + 0.5 * R(); } rings.push([top, r * (1 + (o.flare ?? 0.9)), 0, 0]); return lathe(R, x, z, rings, { n: o.n ?? 9, jit: 0.08, squash: [1, o.deep ?? 0.42], phase: o.phase ?? R(), ...o }); }
/** A flowstone column: uneven tiers of rounded steps, narrow in the middle. */
function flowstone(R, x, z, y0, y1, r, o = {}) { const rings = [], h = y1 - y0, waist = 0.42 + 0.12 * R(); let tt = -0.02; while (tt < 1.02) { const d = Math.abs(clamp(tt) - waist) / (tt < waist ? waist : 1 - waist), rr = r * (0.6 + 0.95 * d ** 1.8); rings.push([y0 + h * tt, rr * (0.94 + 0.12 * R()), (R() - 0.5) * r * 0.14, 0]); if (R() < 0.6) { tt += 0.012 + 0.015 * R(); rings.push([y0 + h * tt, rr * (1.16 + 0.14 * R()), 0, 0]); } tt += 0.08 + 0.16 * R(); } rings.push([y0 + h * 1.03, r * 1.7, 0, 0]); return lathe(R, x, z, rings, { n: o.n ?? 8, jit: 0.07, squash: [1, 0.75], ...o }); }
/** A boulder sitting on y0: broken planes, a flattish top. */
function boulder(R, x, z, y0, r, o = {}) { const n = 6 + Math.floor(R() * 3), hgt = r * (0.75 + 0.5 * R()), dx = (R() - 0.5) * r * 0.3, dx2 = dx + (R() - 0.5) * r * 0.3; return lathe(R, x, z, [[y0 - 0.02, r * 1.02], [y0 + hgt * 0.3, r * (1.0 + 0.15 * R())], [y0 + hgt * 0.62, r * (0.78 + 0.2 * R()), dx, 0], [y0 + hgt * 0.9, r * (0.4 + 0.25 * R()), dx2, 0], [y0 + hgt, 0, dx2, 0]], { n, jit: 0.2, squash: [1, 0.8], ...o }); }
/** A flat plate of the floor: a low slab with a broken outline. */
function plate(R, x, z, rx, rz, y0, hgt) { const M = new Mesh(), n = 5 + Math.floor(R() * 3), base = []; let a = R() * 6.283; for (let i = 0; i < n; i++) { const r = 0.7 + 0.5 * R(); base.push([x + Math.cos(a) * rx * r, y0, z + Math.sin(a) * rz * r]); a += 6.283 / n * (0.7 + 0.6 * R()); } base.reverse(); block(M, base, [0, 1, 0], hgt, Math.min(rx, rz) * 0.12, [(R() - 0.5) * 0.04, (R() - 0.5) * 0.04], 'top'); return M; }
/** A cluster of crystals at P: slim six-sided shafts with a point, leaning apart. */
function crystals(R, P, size, count = 3) { const out = []; for (let i = 0; i < count; i++) { const hgt = size * (i ? 0.45 + 0.4 * R() : 1), r = hgt * (0.1 + 0.05 * R()), M = lathe(R, P[0], P[2], [[P[1] - 0.01, r], [P[1] + hgt * 0.78, r * 0.95], [P[1] + hgt, 0]], { n: 5, jit: 0.05 }); out.push(turn(M, P, (R() - 0.5) * 0.5, (i ? (R() - 0.5) * 1.5 : (R() - 0.5) * 0.4))); } return out; }
const CRYSTAL = { cols: ['#1c3f96', '#2f6fd0', '#58aaf0', '#9be4fa', '#eafcff'].map(hex), T: [0.25, 0.5, 0.72, 0.9] };
const crystalLight = dir => (P, N) => 0.5 + 0.5 * dot(N, dir);

// ---- the forms as they were when portal_side and portal_cave were approved: those two pictures keep using them, unchanged ----
function stalactite0(R, x, z, top, length, r, o = {}) { const n = 5 + Math.floor(R() * 3), rings = [], bend = (R() - 0.5) * r * 0.9, blunt = R() < 0.18, ts = [0, 0.1, 0.24, 0.42, 0.6, 0.78, 0.92, 1]; for (let i = 0; i < ts.length; i++) { const t = ts[i] * (blunt ? 0.8 : 1), last = i === ts.length - 1, rr = last ? (blunt ? r * 0.1 : 0) : r * (0.1 + 0.9 * (1 - t) ** (1.35 + 0.5 * R())) * (i % 2 ? 1.1 : 0.94) * (i === 0 ? 1.25 : 1); rings.push([top - length * t, rr, bend * t * t, bend * 0.5 * t]); } return lathe(R, x, z, rings.reverse(), { n, jit: 0.13, capBottom: blunt, ...o }); }
function buttress0(R, x, z, r, top, o = {}) { const rings = [[-0.03, r * 1.12]]; let y = 0.1 + 0.25 * R(), rr = r; while (y < top) { const step = R() < 0.45; rr = r * (0.9 + 0.2 * R()) * (1 + (o.flare ?? 0.9) * sstep(o.from ?? 1.15, top, y) ** 1.5); rings.push([y, rr, (R() - 0.5) * r * 0.08, 0]); if (step) rings.push([y + 0.035, rr * (R() < 0.5 ? 0.9 : 1.1), 0, 0]); y += 0.22 + 0.5 * R(); } rings.push([top, r * (1 + (o.flare ?? 0.9)), 0, 0]); return lathe(R, x, z, rings, { n: o.n ?? 9, jit: 0.07, squash: [1, o.deep ?? 0.42], phase: o.phase ?? R(), ...o }); }
function flowstone0(R, x, z, y0, y1, r, o = {}) { const rings = [], h = y1 - y0, waist = 0.42 + 0.12 * R(); let tt = -0.02; while (tt < 1.02) { const d = Math.abs(clamp(tt) - waist) / (tt < waist ? waist : 1 - waist), rr = r * (0.6 + 0.95 * d ** 1.8); rings.push([y0 + h * tt, rr * (0.94 + 0.12 * R()), (R() - 0.5) * r * 0.14, 0]); if (R() < 0.5) { tt += 0.012 + 0.015 * R(); rings.push([y0 + h * tt, rr * (1.1 + 0.08 * R()), 0, 0]); } tt += 0.08 + 0.16 * R(); } rings.push([y0 + h * 1.03, r * 1.7, 0, 0]); return lathe(R, x, z, rings, { n: o.n ?? 8, jit: 0.07, squash: [1, 0.75], ...o }); }

// ---- stand-ins for the previews ---------------------------------------------------------------------
function vortexStandIn(g, cx, cy, rx, ry, seed = 5) { const R = rng(seed), cols = ['#1c2f7a', '#3f6cb6', '#78b0ea', '#96e6f4', '#ffffff']; cols.forEach((c, k) => { const f = 1 - k * 0.19, n = 46, P = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k * 0.5, j = 1 + (i % 3 === 0 ? 0.09 : -0.03) * (0.5 + R()); P.push([cx + Math.cos(a) * rx * f * j, cy + Math.sin(a) * ry * f * j]); } poly(g, P, c); }); }
function heroStandIn(g, x, sole, kind, Hh = 860) { const body = { flash: '#b9bcc8', zean: '#a55a36', foxina: '#8a4fc0', keenara: '#e9eef6' }[kind], hair = { flash: '#f4f6fb', zean: '#141218', foxina: '#6a2fa2', keenara: '#f4f6fb' }[kind], shoe = { flash: '#2c50d8', zean: '#3c58b0', foxina: '#8a4fc0', keenara: '#2aa493' }[kind], top = sole - Hh, e = (cx, cy, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#0b0a12'; g.stroke(); };
  e(x - 40, sole - 40, 80, 42, shoe); e(x + 70, sole - 40, 80, 42, shoe); g.fillStyle = body; g.strokeStyle = '#0b0a12'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 60, sole - 70); g.lineTo(x - 75, sole - 430); g.lineTo(x + 75, sole - 430); g.lineTo(x + 70, sole - 70); g.closePath(); g.fill(); g.stroke(); e(x + 10, top + 300, 190, 170, body); e(x - 20, top + 150, 210, 150, hair); if (kind === 'flash') e(x + 60, top + 300, 110, 60, '#101016'); if (kind === 'keenara') e(x, sole - 330, 90, 60, '#2aa493'); }
function savePreview(env, c, name, maxW = 1700) { const { fs, path } = env; fs.mkdirSync(CAVE, { recursive: true }); const w = Math.min(c.width, maxW), pc = env.canvas(w, Math.round(c.height * w / c.width)), q = pc.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, pc.width, pc.height); fs.writeFileSync(path.join(CAVE, name + '.jpg'), Buffer.from(pc.toDataURL('image/jpeg', 0.9).split(',')[1], 'base64')); }
/** A copy of a picture to draw stand-ins on. */
function copyOf(env, p, under) { const c = env.canvas(p.c.width, p.c.height), g = c.getContext('2d'); if (under) { g.fillStyle = under; g.fillRect(0, 0, c.width, c.height); } g.drawImage(p.c, 0, 0); g.scale(p.S, p.S); return { c, g }; }
function cropOf(env, c, S, x, y, w, h, name) { const o = env.canvas(Math.round(w * S), Math.round(h * S)); o.getContext('2d').drawImage(c, -Math.round(x * S), -Math.round(y * S)); savePreview(env, o, name, 1700); }

// =====================================================================================================
// B. From the side: the gallery ends at the wall of the portal; the heroes walk in from the left.
// =====================================================================================================
const SIDE = (() => { const f = 3000, cx = 1700, hy = 1000, h = 0.43, cam = camera(f, cx, hy, [0, h, 0]), zs = f / 860, zb = f * h / 270, zf = f * h / 520, E = [2360, 800, 400, 600], zc = 3.45, C = cam.ray(E[0], E[1], zc), Rr = E[3] * zc / f;
  let lo = 0.5, hi = 1.5, n, t; const hitWith = (n, sx, sy) => { const d = [(sx - cx) / f, -(sy - hy) / f, 1], tau = dot(n, sub(C, cam.eye)) / dot(n, d); return add(cam.eye, mul(d, tau)); };
  for (let i = 0; i < 40; i++) { const ph = (lo + hi) / 2; n = [-Math.sin(ph), 0, -Math.cos(ph)]; t = [Math.cos(ph), 0, -Math.sin(ph)]; const w = dot(sub(hitWith(n, E[0] + E[2], E[1]), hitWith(n, E[0] - E[2], E[1])), t); if (w > 2 * Rr) lo = ph; else hi = ph; }
  return { f, cx, hy, h, cam, zs, zb, zf, E, C, R: Rr, n, t, hit: (sx, sy) => hitWith(n, sx, sy) }; })();

/** A hall seen far off through an opening: flat and hazy, lighter the farther. items: [kind, x, z, size, radius] with kind c(olumn), t (stalactite), m (stalagmite). */
function farHall(g, cam, R, S0, o) { const { W, H: Hh } = S0, hz = hex(o.haze ?? '#3d5798'), dim = (P, N) => 0.014 + 0.05 * Math.max(0, N[0] * 0.8 - N[2] * 0.4), top = o.top ?? 3.4;
  g.fillStyle = vgrad(g, cam.hy - 800, cam.hy + 30, [[0, '#141a44'], [0.55, '#253472'], [1, '#4f74bc']]); g.fillRect(0, 0, W, Hh);
  const fl = [cam.p([-60, 0, 40]), cam.p([60, 0, 40]), cam.p([60, 0, o.z0]), cam.p([-60, 0, o.z0])]; g.fillStyle = vgrad(g, cam.hy, fl[2][1], [[0, '#4f74bc'], [0.35, '#35509a'], [1, '#222e66']]); poly(g, fl); g.fill();
  let last = 1e9; for (const [kind, x, z, size, r] of [...o.items].sort((a, b) => b[2] - a[2])) { const k = 0.9 * sstep(o.z0, o.z1 ?? 14, z) ** 0.7, S = { ...S0, cam, light: dim, hazeC: hz, haze: () => k, tint: null, lw: 3.4, ink: { sil: 0.8, crease: 0.3, min: 0.7 }, flat: true };
    if (last - z > 1.2) { g.fillStyle = css(hz, 0.14); g.fillRect(0, 0, W, Hh); } last = z; drawMesh(g, kind === 'c' ? column(R, x, z, 0, top, r, { n: 6 }) : kind === 't' ? stalactite0(R, x, z, top, size, r) : stalagmite(R, x, z, 0, size, r), S); } }

function paintSide(env, p) { const { g } = p, R = rng(149), { cam, zs, zb, zf, E, C, n, t } = SIDE, Rr = SIDE.R, W = 3400, Hh = 1700;
  const LC = add(C, mul(n, Rr * 0.2)), light = lamp(LC, n, { power: 0.75, amb: 0.021, ambFall: 0.08, plane: C, wrap: 0.02 }), warm = ['#10081a', '#1e0e2a', '#32183c', '#4a2450', '#5a3a70', '#86c9ef', '#e2f8ff'].map(hex);
  const S = { cam, light, pal: ROCK, W, H: Hh, lw: 4.2, ink: { sil: 1, crease: 0.55, min: 0.3 }, tint: (P, c, k) => mix(c, warm[k], 0.6 * sstep(-1.3, -3.4, P[0])) };
  g.fillStyle = '#070918'; g.fillRect(0, 0, W, Hh);
  const things = [], put = (M, z, o = {}) => things.push({ M, z, ...o }); // what stands on the floor and hangs from the roof
  // the back wall: slanting beds of rock right across it, heavier and overhanging toward the roof, with a cleft or two
  const xL = -3.4, xR = 0.5, wallAt = (u, v) => [xL + u, v, zb];
  const beds = strata(R, wallAt, [0, 0, -1], { w: xR - xL, h: 2.6, beds: [-0.04, 0.36, 0.9, 1.3, 1.58, 1.9, 2.6], slope: -0.13, bend: 0.16, lean: 0.2, jointW: (k, R) => k < 3 ? 0.9 + 1.1 * R() : 0.45 + 0.7 * R(), step: k => [0.15, 0.05, 0.15, 0.1, 0.3, 0.5][k], amp: () => 0.05, inset: 0.024, tilt: 0.07, clefts: [[2.86, 0.15], [0.55, 0.14]], seed: 11 });
  drawMesh(g, beds, { ...S, flat: true, seed: 4, ink: { sil: 0.9, crease: 0.45, min: 0.3 } });
  // an opening into a farther hall
  { const hole = [[-2.3, 0], [-2.36, 0.3], [-2.26, 0.62], [-2.3, 0.88], [-2.16, 1.14], [-2.0, 1.36], [-1.82, 1.5], [-1.64, 1.46], [-1.5, 1.28], [-1.44, 1.02], [-1.34, 0.8], [-1.38, 0.5], [-1.3, 0.24], [-1.33, 0]], fr = hole.map(([x, y]) => cam.p([x, y, zb - 0.1])), bk = hole.map(([x, y]) => cam.p([x, y, zb + 0.5]));
    g.save(); poly(g, fr); g.clip(); g.fillStyle = vgrad(g, 300, 1270, [[0, '#0d0e28'], [0.35, '#1c1e4c'], [1, '#3a4f92']]); g.fillRect(0, 0, W, Hh); g.save(); poly(g, bk); g.clip();
    farHall(g, cam, rng(31), S, { z0: zb + 0.5, items: [['c', -4.15, 10.6, 0, 0.55], ['t', -3.45, 9.6, 2.0, 0.4], ['t', -5.0, 11.5, 2.3, 0.5], ['c', -2.32, 6.9, 0, 0.3], ['m', -2.82, 6.3, 0.75, 0.24], ['t', -2.85, 7.4, 1.9, 0.3], ['t', -2.0, 6.4, 1.5, 0.22], ['m', -3.7, 8.6, 1.0, 0.3]] });
    g.restore(); g.fillStyle = css(INK); for (let i = 0; i < bk.length - 1; i++) rule(g, bk[i], bk[i + 1], 2.5, 3.5); g.restore(); for (let i = 0; i < fr.length - 1; i++) rule(g, fr[i], fr[i + 1], 5.5, 4, css(INK)); }
  // a leaning buttress and a flowstone column against the wall
  put(turn(buttress0(R, -2.78, zb - 0.02, 0.34, 2.6, { deep: 0.6, flare: 0.5 }), [-2.78, 0, zb], 0, -0.07), zb - 0.2, { shadow: true });
  put(turn(flowstone0(R, -1.0, zb - 0.24, 0, 2.6, 0.2), [-1.0, 0, zb], 0, 0.05), zb - 0.24, { shadow: true });
  // the wall of the portal: plates of rock lying round the opening like layers, splintered at its rim, large farther out; on the far
  // side they climb toward us like the side of a funnel, on the near side they lie flat and fall into shade
  const sOf = P => dot(sub(P, C), t), dimR = (P, N) => light(P, N) * lerp(1, 0.12, sstep(Rr * 1.12, Rr * 1.72, sOf(P))), sweep = 0.1;
  const Eat = th => SIDE.hit(E[0] + E[2] * Math.cos(th), E[1] - E[3] * Math.sin(th)), at0 = (rho, th) => add(C, mul(sub(Eat(th), C), rho)), at = (rho, th) => at0(rho, th + sweep * (rho - 1)), rings = [0.955, 1.11, 1.36, 1.8, 2.5, 3.6];
  const rj = (k, th) => rings[k] * (1 + (k ? 0.06 : 0.03) * Math.sin(th * (3 + k) + k * 1.9) + (k ? 0.045 : 0.025) * Math.sin(th * (7 + 2 * k) + k));
  for (let k = 0; k < rings.length - 1; k++) { const wall = new Mesh(), nSec = [14, 10, 8, 6, 5][k]; let th = R() * 6.283; const th0 = th; while (th < th0 + 6.283 - 0.08) { let dth = 6.283 / nSec * (0.6 + 0.8 * R()); if (th0 + 6.283 - th - dth < 0.25) dth = th0 + 6.283 - th; const a = th, b = th + dth, steps = Math.max(1, Math.round(dth / 0.14)), base = [];
      for (let i = 0; i <= steps; i++) { const q = lerp(a, b, i / steps); base.push(at(rj(k, q) * (k ? 0.95 : i % 2 ? 1.035 : 1), q)); } for (let i = steps; i >= 0; i--) { const q = lerp(a, b, i / steps); base.push(at(rj(k + 1, q) * 1.02, q)); }
      const B = base.map(q => [q[0], Math.max(-0.02, q[1]), q[2]]), ok = base.filter(q => q[1] > -0.02).length > 2 && Math.max(...B.map(q => q[2])) < zb + 0.25, mid = (a + b) / 2, far = 0.5 - 0.5 * Math.cos(mid + sweep * (rings[k] - 1)), c = centroid(B), er = nrm(sub(c, C));
      const out = [0.03 + 0.06 * far, 0.07 + 0.2 * far, 0.05 + 0.13 * far, 0.04 + 0.05 * far, 0.04][k] * (0.75 + 0.5 * R()), rise = [0.04, 0.1, 0.08, 0.03, 0.02][k] * (0.15 + 0.85 * far) * (0.4 + 1.2 * R());
      if (ok) block(wall, B, n, out, (k < 2 ? 0.02 : 0.035) + 0.02 * R() + out * 0.2, add(mul(er, rise), mul(cross(n, er), (R() - 0.5) * 0.12))); th = b; }
    drawMesh(g, wall, { ...S, flat: true, light: dimR, seed: 6 + k }); }
  // long hooked points over the rim, curling the way the vortex turns
  for (const [th0, dth, r0, wd] of [[0.25, 0.42, 1.3, 0.3], [1.3, 0.46, 1.34, 0.32], [2.35, 0.48, 1.38, 0.34], [3.35, 0.42, 1.32, 0.3]]) { const far = 0.5 - 0.5 * Math.cos(th0 + dth / 2), M = hook(tau => { const th = th0 + dth * tau, rc = lerp(r0, 1.0, tau ** 0.75), w = wd * (1 - tau) ** 1.15; return [at0(rc - w * 0.45, th), at0(rc + w * 0.55, th)]; }, n, 0.1 + 0.2 * far); drawMesh(g, M, { ...S, light: dimR, seed: 21, ink: { sil: 1.1, crease: 0.6, min: 0.3 } }); }
  // a pilaster on the near side: its edge takes the light, its flank is in shade
  { const P = add(C, mul(t, Rr * 1.58)); put(turn(buttress0(R, P[0], P[2], 0.17, 2.6, { deep: 1, flare: 0.5, n: 7 }), [P[0], 0, P[2]], 0, 0.06), P[2] - 0.1, { light: (Q, N) => light(Q, N) * 0.55, shadow: true }); }
  // the floor: a shelf of rock from the back wall to its broken front edge
  const floorP = [[-4.2, 0, zf], [4, 0, zf], [4, 0, zb + 0.01], [-4.2, 0, zb + 0.01]], floor = new Mesh(); floor.face(floorP, [0, -1, 0]);
  g.save(); g.beginPath(); // the floor stops where the walls stand
  { const q = [cam.p([-4.2, 0, zf]), cam.p([4, 0, zf])]; g.moveTo(q[0][0], q[0][1]); g.lineTo(q[1][0], q[1][1]); const foot = []; for (let s = 2.2; s >= -2.4; s -= 0.1) { const P = add(C, mul(t, s)); foot.push(cam.p([P[0], 0, Math.min(P[2], zb)])); } foot.forEach(q => g.lineTo(q[0], q[1])); const b = cam.p([-4.2, 0, zb]); g.lineTo(b[0], b[1]); g.closePath(); g.clip(); }
  drawMesh(g, floor, { ...S, ink: null, fine: 30 });
  const plates = []; for (let i = 0; i < 80; i++) { const z = lerp(zf + 0.05, zb - 0.05, R()), x = lerp(-3.4, 1.6, R()), offPath = Math.abs(z - zs) / 0.3; if (offPath < 1) continue; plates.push(plate(R, x, z, 0.18 + 0.3 * R(), 0.1 + 0.16 * R(), 0, 0.012 + 0.02 * R())); }
  for (const M of plates) drawMesh(g, M, { ...S, lw: 2.6, ink: { sil: 0.9, crease: 0.4, min: 0.5 }, seed: 9 });
  g.restore();
  for (const [x, z, hgt, r] of [[-2.5, zb - 0.34, 0.46, 0.14], [-2.36, zb - 0.22, 0.26, 0.1], [-0.6, zb - 0.2, 0.3, 0.1], [-0.42, zb - 0.14, 0.16, 0.07], [1.0, zf + 0.22, 0.3, 0.11]]) put(stalagmite(R, x, z, 0, hgt, r), z, { shadow: true });
  for (const [cx, cnt] of [[-2.75, 5], [-1.5, 4], [-0.5, 6], [0.2, 3]]) for (let i = 0; i < cnt; i++) { const x = cx + (i - cnt / 2) * 0.27 + (R() - 0.5) * 0.14, z = lerp(zs + 0.5, zb - 0.25, R()), top = 2.15, big = i === 1 || i === 3, length = Math.min(top - 1.3, (big ? 0.76 : 0.4) + 0.22 * R()); put(stalactite0(R, x, z, top, length, (big ? 0.2 : 0.12) + 0.05 * R()), z); }
  const gems = []; for (const [x, z, y, sz] of [[-1.05, zb - 0.16, 0, 0.2], [-2.75, zb - 0.5, 0, 0.16], [0.32, zb - 0.62, 0, 0.14]]) gems.push(...crystals(R, [x, y, z], sz, 3).map(M => ({ M, z, gem: true })));
  things.push(...gems);
  // shadows on the floor, then everything far to near
  shadows(g, cam, LC, things.filter(q => q.shadow).map(q => q.M), floorP, css(ROCK.cols[1]));
  things.sort((a, b) => b.z - a.z); for (const q of things) drawMesh(g, q.M, q.light ? { ...S, light: q.light, seed: 12 } : q.gem ? { ...S, pal: CRYSTAL, light: crystalLight(nrm([0.8, 0.5, -0.4])), tint: null, lw: 2.4, ink: { sil: 0.8, crease: 0.35, min: 0.3 } } : { ...S, seed: 12 });
  // the front of the shelf, falling into the dark
  const front = bedded(R, (u, v) => [-4.2 + u, v - 0.6, zf], [0, 0, -1], { w: 8.4, h: 0.6, dip: 0.04, slant: 0.8, rowH: (v, R) => 0.05 + 0.1 * R(), blockW: (v, R) => 0.15 + 0.5 * R(), amp: () => 0.05, inset: 0.012, tilt: 0.3 });
  drawMesh(g, front, { ...S, lw: 3, light: (P, N) => 0.006 * (0.4 + N[1] + 0.6 * N[0]) * sstep(-0.3, 0, P[1]), seed: 15 });
  g.fillStyle = vgrad(g, 1540, 1700, [[0, 'rgba(5,6,16,0)'], [1, 'rgba(5,6,16,0.9)']]); g.fillRect(0, 1540, W, 160);
  { const gr = g.createLinearGradient(2950, 0, 3400, 0); gr.addColorStop(0, 'rgba(7,8,24,0)'); gr.addColorStop(0.6, 'rgba(7,8,24,0.55)'); gr.addColorStop(1, 'rgba(7,8,24,0.86)'); g.fillStyle = gr; g.fillRect(2950, 0, 450, Hh); }
  // inside the opening: plain dark navy for the vortex
  g.fillStyle = '#0c1436'; g.beginPath(); g.ellipse(E[0], E[1], E[2] * 0.92, E[3] * 0.92, 0, 0, 7); g.fill();
  grain(p, 0.03, 3, 120); }

// =====================================================================================================
// A. Straight on: the chamber from the floor, the portal in the hollow of the far wall.
// =====================================================================================================
const FRONT = (() => { const f = 2600, cx = 1700, Rw = 0.69, zw = f * Rw / 620, h = 0.12, hy = 800 + (0.66 - h) * f / zw, cam = camera(f, cx, hy, [0, h, 0]); return { f, cx, hy, h, cam, zw, R: Rw, C: [0, 0.66, zw], E: [1700, 800, 620] }; })();

function paintCave(env, p) { const { g } = p, R = rng(251), { cam, zw, C, E } = FRONT, Rr = FRONT.R, W = 3400, Hh = 1700, n = [0, 0, -1];
  const LC = add(C, mul(n, Rr * 0.45)), light = lamp(LC, n, { power: 0.8, amb: 0.02, ambFall: 0.1, plane: C, wrap: 0.02, soft: 0.2 }), hazeC = hex('#2c4288');
  const S = { cam, light, pal: ROCK, W, H: Hh, lw: 4.2, ink: { sil: 1, crease: 0.55, min: 0.3 } };
  g.fillStyle = '#070918'; g.fillRect(0, 0, W, Hh);
  // the far wall: plates of rock in rings round the opening, climbing toward us ring by ring like the sides of a hollow
  const at = (rho, th) => [C[0] + rho * Rr * Math.cos(th), C[1] + rho * Rr * Math.sin(th), zw], rings = [0.925, 1.06, 1.24, 1.48, 1.8, 2.2, 2.7, 3.4, 4.4], rj = (k, th) => rings[k] * (1 + (k ? 0.035 : 0.03) * Math.sin(th * (3 + k) + k * 1.9) + (k ? 0.03 : 0.025) * Math.sin(th * (7 + 2 * k) + k)), sweep = 0.1;
  // on this wall the light dies away fast: bright at the rim, deep shade at the borders; a plate's edge toward the vortex is a step brighter, the edge away a step darker
  const wallLight = (P, N) => { const L = sub(LC, P), d = len(sub(P, C)), nl = dot(N, L) / len(L); return 0.15 / d ** 4.6 * (0.4 + 1.1 * Math.max(0, nl + 0.12)) + 0.006; };
  for (let k = 0; k < rings.length - 1; k++) { const wall = new Mesh(), nSec = [22, 16, 14, 12, 11, 10, 9, 8][k]; let th = R() * 6.283; const th0 = th; while (th < th0 + 6.283 - 0.08) { let dth = 6.283 / nSec * (0.6 + 0.8 * R()); if (th0 + 6.283 - th - dth < 0.25) dth = th0 + 6.283 - th; const a = th, b = th + dth, steps = Math.max(1, Math.round(dth / 0.12)), base = [], sw = q => q + sweep * (rings[k] - 1);
      for (let i = 0; i <= steps; i++) { const q = lerp(a, b, i / steps); base.push(at(rj(k, q) * (k ? 0.96 : i % 2 ? 1.04 : 1), sw(q))); } for (let i = steps; i >= 0; i--) { const q = lerp(a, b, i / steps); base.push(at(rj(k + 1, q) * 1.02, sw(q))); }
      const B = base.map(q => [q[0], Math.max(-0.02, q[1]), q[2]]), ok = base.filter(q => q[1] > -0.02).length > 2, c = centroid(B), er = nrm(sub(c, C)), out = [0.02, 0.06, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6][k] * (0.75 + 0.5 * R()), rise = [0.05, 0.1, 0.08, 0.05, 0.03, 0.02, 0.02, 0.02][k] * (0.3 + 1.4 * R());
      if (ok) block(wall, B, n, out, (k < 2 ? 0.02 : 0.035) + 0.02 * R() + out * 0.12, add(mul(er, rise), mul(cross(n, er), (R() - 0.5) * 0.1))); th = b; }
    drawMesh(g, wall, { ...S, light: wallLight, flat: true, seed: 6 + k }); }
  for (const [th0, dth, r0, wd] of [[0.5, 0.4, 1.26, 0.2], [1.72, 0.4, 1.24, 0.19], [2.8, 0.42, 1.28, 0.22], [5.55, 0.38, 1.24, 0.19]]) drawMesh(g, hook(tau => { const th = th0 + dth * tau, rc = lerp(r0, 0.99, tau ** 0.75), w = wd * (1 - tau) ** 1.15; return [at(rc - w * 0.45, th), at(rc + w * 0.55, th)]; }, n, 0.16), { ...S, light: wallLight, seed: 21, ink: { sil: 1.1, crease: 0.6, min: 0.3 } });
  // the floor, the worn path up the middle
  const z0 = 0.42, floorP = [[-6, 0, z0], [6, 0, z0], [6, 0, zw], [-6, 0, zw]], floor = new Mesh(), nzp = noise2(8), pathW = z => 0.2 + 0.15 * (zw - z) + 0.05 * (nzp(z * 3, 1) - 0.5), onPath = P => sstep(1.25, 0.85, Math.abs(P[0] - 0.04 * Math.sin(P[2] * 2)) / pathW(P[2])), foot = [0, 0, zw - 0.25], floorLight = (P, N) => 0.5 / (len(sub(P, foot)) ** 3 + 0.25) * Math.max(0, N[1]) + 0.012 * Math.max(0, -N[2] * 0.6 + N[1] * 0.2); floor.face(floorP, [0, -1, 0]); drawMesh(g, floor, { ...S, light: (P, N) => floorLight(P, N) * 0.3, ink: null, fine: 30 });
  const things = [], put = (M, z, o = {}) => things.push({ M, z, ...o });
  // the path: broad worn slabs that take the light in flat shapes; rougher plates and rubble beside it
  { const slabs = fractured(rng(77), (u, v) => [u - 1.3, 0.004, z0 + v], [0, 1, 0], { w: 2.6, h: zw - z0, wide: 0.6, size: (u, v) => 0.2 + 0.1 * v / zw, amp: () => 0.012, inset: 0.01, tilt: 0.02, skip: (u, v) => onPath([u - 1.3, 0, z0 + v]) < 0.5 }); drawMesh(g, slabs, { ...S, light: (P, N) => floorLight(P, N) * 1.5, lw: 2.8, ink: { sil: 0.9, crease: 0.4, min: 0.5 }, seed: 9, fine: 30 }); }
  for (let i = 0; i < 170; i++) { const z = lerp(z0 + 0.1, zw - 0.06, R() ** 0.8), half = 0.66 * z + 0.3, x = (R() - 0.5) * 2 * half; if (onPath([x, 0, z]) > 0.05) continue; drawMesh(g, plate(R, x, z, 0.1 + 0.22 * R(), 0.07 + 0.12 * R(), 0, 0.012 + 0.03 * R()), { ...S, light: (P, N) => floorLight(P, N) * 0.5, lw: 2.6, ink: { sil: 0.9, crease: 0.4, min: 0.5 }, seed: 9 }); }
  // columns and stalagmites either side, stalactites above them
  for (const [x, z, r] of [[-1.3, 2.62, 0.2], [1.36, 2.55, 0.22], [-1.04, 1.72, 0.15], [1.0, 1.58, 0.14]]) put(turn(flowstone0(R, x, z, 0, 2.4, r), [x, 0, z], 0, (R() - 0.5) * 0.1), z, { shadow: true });
  for (const [x, z, hgt, r] of [[-0.95, 2.66, 0.34, 0.1], [-1.72, 2.5, 0.5, 0.14], [-0.74, 2.2, 0.22, 0.08], [0.9, 2.7, 0.3, 0.1], [1.08, 2.3, 0.44, 0.12], [1.8, 2.6, 0.4, 0.12], [-1.25, 2.1, 0.36, 0.11], [0.7, 1.9, 0.2, 0.07], [-0.62, 1.5, 0.18, 0.06], [0.72, 1.25, 0.22, 0.07]]) put(stalagmite(R, x, z, 0, hgt, r), z, { shadow: true });
  for (const [cx, z0, cnt] of [[-1.55, 2.66, 6], [1.6, 2.62, 6], [-1.12, 2.3, 4], [1.2, 2.22, 4], [-0.86, 1.9, 2], [0.9, 1.8, 2]]) for (let i = 0; i < cnt; i++) { const x = cx + (i - cnt / 2) * 0.17 + (R() - 0.5) * 0.1, z = z0 + (R() - 0.5) * 0.2, top = 2.3, big = i % 2 === 1, tip = (big ? 0.84 : 1.12) + 0.2 * R() + 0.25 * sstep(1.0, 0.5, Math.abs(x)); put(stalactite0(R, x, z, top, top - tip, (big ? 0.2 : 0.12) + 0.05 * R()), z); }
  shadows(g, cam, LC, things.filter(q => q.shadow).map(q => q.M), floorP, css(ROCK.cols[1]));
  things.sort((a, b) => b.z - a.z); for (const q of things) drawMesh(g, q.M, { ...S, seed: 12, hazeC, haze: z => 0.2 * sstep(1.4, 2.8, z) });
  // deep shade at the borders
  g.fillStyle = rgrad(g, 1700, 820, 2100, [[0, 'rgba(6,7,20,0)'], [0.52, 'rgba(6,7,20,0)'], [0.8, 'rgba(6,7,20,0.5)'], [1, 'rgba(6,7,20,0.88)']]); g.fillRect(0, 0, W, Hh);
  g.fillStyle = '#0c1436'; g.beginPath(); g.arc(E[0], E[1], 566, 0, 7); g.fill();
  grain(p, 0.03, 3, 120); }

// =====================================================================================================
// Near rock, between us and the scene: almost black-blue shapes with a thin edge of light on the side that faces the portal.
// =====================================================================================================
// The light is painted as facets: the few planes that turn toward the portal are lit, the next ones dark blue, the rest nearly black.
const NEAR = { cols: ['#04050d', '#070918', '#0b0e25', '#1a3b82', '#62aaf0', '#c4e8ff'].map(hex), T: [-0.5, -0.08, 0.24, 0.5, 0.82] };
const nearStyle = (cam, W, Hh, L) => ({ cam, W, H: Hh, pal: NEAR, light: (P, N) => dot(N, L), flat: true, lw: 3, ink: { sil: 0, crease: 0.55, min: 0.55, col: [3, 4, 10] }, seed: 3 });
/** The light for one near thing: from behind it, a little from the side where 'target' is, so that only planes on that edge catch it. */
const rimFrom = (cam, M, target, k = 0.9) => { const c = centroid(M.V), view = cam.ortho ? [0, 0, 1] : nrm(sub(c, cam.eye)), d = Array.isArray(target) ? sub(target, c) : target(c), side = nrm(sub(d, mul(view, dot(d, view)))); return nrm(add(mul(view, 0.8), mul(side, k))); }; // lit: planes within about 12 degrees of edge-on, dark blue: to 30
const drawNear = (g, all, S) => { all.sort((a, b) => b.z - a.z); for (const q of all) drawMesh(g, q.M, S(q)); };

function paintFrame(env, p) { const { g } = p, R = rng(367), { cam } = FRONT, W = 3400, Hh = 1700, all = [], wx = (sx, z) => (sx - 1700) * z / 2600, wy = (sy, z) => 0.12 + (1285 - sy) * z / 2600, S = q => nearStyle(cam, W, Hh, rimFrom(cam, q.M, FRONT.C));
  for (const sd of [-1, 1]) { const X = sx => 1700 + sd * (1700 - sx), put = (list, side = sd) => { for (const q of Array.isArray(list) ? list : [list]) all.push({ ...q, side }); };
    // a great flowstone column at the picture's edge, leaning in at the top, a buttress behind it
    { const z = 1.05, x = wx(X(sd < 0 ? 40 : 10), z); put({ M: turn(flowstone(R, x, z, -0.06, 0.82, 0.13, { n: 8 }), [x, 0, z], 0, sd * 0.1), z }); const z2 = 1.25, x2 = wx(X(300), z2); put({ M: turn(buttress(R, x2, z2, 0.09, 0.9, { deep: 0.9, flare: 0.8, from: 0.45, n: 7, jit: 0.16 }), [x2, 0, z2], 0, sd * 0.05), z: z2 }); }
    // stalactites in the top corner: long by the edge, short toward the middle
    for (const [sx, tip, r] of [[110, 640, 0.13], [340, 470, 0.11], [540, 300, 0.085], [730, 170, 0.07], [930, 130, 0.055], [1130, 90, 0.04]]) { const z = 0.95 + 0.25 * R(), top = wy(-120, z); put(stalCluster(R, wx(X(sx + (R() - 0.5) * 60), z), z, top, top - wy(tip * (0.85 + 0.3 * R()), z), r * (0.85 + 0.3 * R()), sx < 600 ? 2 : 1)); }
    // stalagmites and broken rock in the bottom corner
    for (const [sx, topS, kind] of [[60, 1010, 'm'], [250, 1160, 'm'], [140, 1330, 'b'], [430, 1300, 'm'], [520, 1470, 'b'], [760, 1540, 'b'], [960, 1585, 'm'], [1160, 1625, 'b'], [330, 1510, 'b']]) { const z = 0.74 + 0.25 * R(), y0 = wy(1760, z), topY = wy(topS * (0.98 + 0.04 * R()), z), x = wx(X(sx), z); put({ M: kind === 'm' ? spire(R, x, z, y0, topY - y0, (topY - y0) * 0.4 + 0.015) : boulder(R, x, z, y0, (topY - y0) * 0.95), z }); } }
  drawNear(g, all, S); }

function paintSideNear(env, p) { const { g } = p, R = rng(419), { cam } = SIDE, W = 3400, Hh = 1700, all = [], wx = (sx, z) => (sx - 1700) * z / 3000, wy = (sy, z) => 0.43 + (1000 - sy) * z / 3000, S = q => nearStyle(cam, W, Hh, rimFrom(cam, q.M, () => [1, 0.45, 0], 1.15));
  // stalactites along the top in groups, long ones at the corners
  for (const [sx, tip, r] of [[40, 620, 0.19], [300, 400, 0.14], [540, 210, 0.09], [930, 270, 0.12], [1120, 140, 0.07], [1580, 190, 0.09], [1770, 320, 0.13], [2020, 130, 0.07], [2500, 230, 0.1], [2700, 120, 0.07], [3080, 350, 0.14], [3330, 560, 0.19]]) { const z = 1.7 + 0.5 * R(), top = wy(-50, z); all.push(...stalCluster(R, wx(sx + (R() - 0.5) * 70, z), z, top, top - wy(tip * (0.85 + 0.3 * R()), z), r * (0.85 + 0.3 * R()) * z / 1.9)); }
  // a mass of rock in the lower left corner, low rock along the bottom
  for (const [sx, topS, kind] of [[70, 1000, 'm'], [300, 1190, 'm'], [-30, 1290, 'b'], [200, 1400, 'b'], [470, 1440, 'b'], [640, 1530, 'm'], [860, 1570, 'b'], [1120, 1610, 'b'], [1300, 1560, 'm'], [1550, 1600, 'b'], [1800, 1630, 'b'], [2050, 1570, 'b'], [2200, 1520, 'm'], [2420, 1600, 'b'], [2680, 1560, 'b'], [2900, 1540, 'm'], [3250, 1440, 'b'], [3430, 1290, 'b']]) { const z = 1.7 + 0.45 * R(), y0 = wy(1790, z), topY = wy(topS, z), x = wx(sx, z); all.push({ M: kind === 'm' ? spire(R, x, z, y0, topY - y0, (topY - y0) * 0.42 + 0.02) : boulder(R, x, z, y0, (topY - y0) * 0.95), z }); }
  drawNear(g, all, S); }

// =====================================================================================================
// C. The long walk: a tall gallery of the cave, the light coming from the right.
// =====================================================================================================
const WALK = (() => { const f = 4200, cx = 1950, hy = 1000, h = 0.43, cam = camera(f, cx, hy, [0, h, 0]), zb = f * h / 290; return { f, cx, hy, h, cam, zb, k: f / zb }; })();

function paintWalk(env, p) { const { g } = p, R = rng(523), { cam, zb } = WALK, W = 3900, Hh = 1700, Ld = nrm([1, 0.18, -0.42]), amount = x => lerp(0.026, 0.3, sstep(-3.2, 3.2, x) ** 1.3), light = (P, N) => amount(P[0]) * (0.2 + Math.max(0, dot(N, Ld))) * (0.8 + 0.2 * N[1]);
  const warm = ['#10081a', '#1e0e2a', '#32183c', '#4a2450', '#5a3a70', '#86c9ef', '#e2f8ff'].map(hex), S = { cam, light, pal: ROCK, W, H: Hh, lw: 4.2, ink: { sil: 1, crease: 0.5, min: 0.3 }, tint: (P, c, k) => mix(c, warm[k], 0.62 * sstep(0.2, -3.0, P[0])) };
  g.fillStyle = '#070918'; g.fillRect(0, 0, W, Hh);
  const xL = -3.3, wallAt = (u, v) => [xL + u, v, zb], things = [], put = (M, z, o = {}) => things.push({ M, z, ...o }), nzo = noise2(41);
  const holes = [{ x: -1.76, w: 0.54, top: 1.5 }, { x: 0.4, w: 0.36, top: 1.16 }, { x: 2.14, w: 0.5, top: 1.6 }];
  const outline = (hl, i, z, grow = 1) => { const out = []; for (let k = 0; k <= 22; k++) { const a = Math.PI * k / 22, sq = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.62, jag = 1 + 0.16 * (nzo(k * 0.9 + i * 7, i) - 0.5) + (k % 3 === 1 ? 0.035 : 0); out.push(cam.p([hl.x - sq * hl.w * jag * grow + 0.1 * Math.sin(a) * (i - 1), Math.sin(a) ** 0.8 * hl.top * jag * grow, z])); } return out; };
  // the recess of the wall, nearly dark: what shows between the piers reads as deep clefts
  { const wm = new Mesh(); wm.face([[xL, 0, zb], [xL + 6.6, 0, zb], [xL + 6.6, 2.3, zb], [xL, 2.3, zb]], [0, 1, zb + 1]); drawMesh(g, wm, { ...S, light: (P, N) => light(P, N) * 0.12, ink: null, fine: 60 }); }
  // great leaning planes of bedded rock across it
  const beds = strata(R, wallAt, [0, 0, -1], { w: 6.6, h: 2.3, beds: [-0.04, 0.66, 1.34, 1.84, 2.3], slope: -0.1, bend: 0.3, lean: 0.34, jointW: (k, R) => 1.0 + 1.4 * R(), step: k => [0.05, 0.1, 0.24, 0.42][k], amp: () => 0.06, inset: 0.026, tilt: 0.1, clefts: [[1.0, 0.16], [3.05, 0.14], [4.62, 0.17], [5.9, 0.13]], seed: 19 });
  drawMesh(g, beds, { ...S, flat: true, seed: 4, ink: { sil: 0.9, crease: 0.45, min: 0.3 } });
  // arches into farther halls
  for (const [i, hl] of holes.entries()) { const fr = outline(hl, i, zb - 0.12), bk = outline(hl, i, zb + 0.3, 1.02); g.save(); poly(g, fr); g.clip(); g.fillStyle = vgrad(g, 250, 1290, [[0, '#191b44'], [0.4, '#1f2250'], [1, i === 2 ? '#3d5aa4' : '#2c3a78']]); g.fillRect(0, 0, W, Hh); g.save(); poly(g, bk); g.clip();
    farHall(g, cam, rng(31 + i), S, { z0: zb + 0.55, z1: 15, items: [['c', hl.x * 1.9 - 0.9, 11.6, 0, 0.5], ['t', hl.x * 1.75 + 0.3, 10.9, 2.0, 0.36], ['c', hl.x * 1.42 + 0.55, 8.9, 0, 0.3], ['m', hl.x * 1.32 - 0.5, 8.3, 0.8, 0.24], ['t', hl.x * 1.36 - 0.25, 8.5, 1.5, 0.28], ['t', hl.x * 2.2 + 1.2, 13.5, 2.4, 0.5], ['m', hl.x * 2.1 + 0.2, 13, 1.1, 0.4]], haze: i === 2 ? '#4464aa' : '#3a4f92' });
    g.restore(); g.fillStyle = css(INK); for (let k = 0; k < bk.length - 1; k++) rule(g, bk[k], bk[k + 1], 2.5, 3.5); g.restore(); for (let k = 0; k < fr.length - 1; k++) rule(g, fr[k], fr[k + 1], 5.5, 4, css(INK)); }
  // piers from floor to roof: broad leaning buttresses with quiet faces, slimmer columns of flowstone beside the arches
  for (const [x, r, lean, deep] of [[-2.86, 0.4, 0.05, 0.5], [-0.62, 0.5, -0.045, 0.42], [1.2, 0.36, 0.06, 0.5], [3.04, 0.42, -0.04, 0.5]]) put(turn(buttress(R, x, zb - 0.05, r, 2.4, { deep, flare: 0.7, from: 1.3, n: 7, jit: 0.14 }), [x, 0, zb], 0, lean), zb - 0.05 - r * deep * 0.5);
  for (const [x, r, lean] of [[-2.38, 0.17, -0.07], [-1.1, 0.2, 0.06], [-0.04, 0.15, 0.04], [0.86, 0.19, -0.05], [1.6, 0.16, 0.07], [2.68, 0.2, -0.03]]) put(turn(flowstone(R, x, zb - 0.34, 0, 2.4, r, { jit: 0.12 }), [x, 0, zb], 0, lean), zb - 0.34);
  for (const [x, hgt, r] of [[-3.1, 0.3, 0.1], [-2.12, 0.2, 0.08], [-1.4, 0.3, 0.1], [-0.3, 0.2, 0.07], [0.62, 0.16, 0.06], [1.42, 0.24, 0.08], [2.4, 0.3, 0.1], [1.9, 0.14, 0.06], [-0.9, 0.16, 0.06]]) put(spire(R, x, zb - 0.42 - 0.2 * R(), 0, hgt, r * 1.7), zb - 0.5);
  for (let i = 0; i < 22; i++) { const x = lerp(-3.2, 3.2, (i + R()) / 22), z = zb - 0.3 - 0.8 * R(), top = 2.3, big = i % 3 === 1, length = Math.min(top - 1.36, (big ? 0.95 : 0.5) + 0.3 * R()); for (const q of stalCluster(R, x, z, top, length, (big ? 0.26 : 0.15) + 0.06 * R(), big ? 2 : 1)) put(q.M, q.z); }
  for (const [x, sz] of [[-2.05, 0.16], [-0.14, 0.2], [1.82, 0.15], [2.44, 0.2], [0.66, 0.12]]) things.push(...crystals(R, [x, 0, zb - 0.62], sz, 3).map(M => ({ M, z: zb - 0.62, gem: true })));
  things.sort((a, b) => b.z - a.z); for (const q of things) drawMesh(g, q.M, q.gem ? { ...S, pal: CRYSTAL, light: crystalLight(nrm([0.8, 0.5, -0.4])), tint: null, lw: 2.4, ink: { sil: 0.8, crease: 0.35, min: 0.3 } } : { ...S, flat: true, seed: 12 });
  // the ground below the wall: plain and dark
  g.fillStyle = vgrad(g, 1284, 1700, [[0, '#0f1130'], [0.25, '#0a0b22'], [1, '#060714']]); g.fillRect(0, 1288, W, Hh - 1288);
  g.fillStyle = vgrad(g, 0, 300, [[0, 'rgba(6,7,20,0.6)'], [1, 'rgba(6,7,20,0)']]); g.fillRect(0, 0, W, 300);
  grain(p, 0.03, 3, 120); }

const FLOORT = { W: 2600, H: 560, k: 860, rise: 0.116, cam: ortho(860, 0, 300, 0.116), deep: 2.3, sole: 1.7 };
function paintWalkFloor(env, p) { const { g } = p, R = rng(631), { W, H: Hh, k, cam, deep, sole } = FLOORT, per = W / k, Ld = nrm([1, 0.5, -0.3]);
  // the same light as on the shelf before the portal, a few paces from it: tops in a middle blue, edges toward the light bright, edges away dark
  const light = (P, N) => 0.012 + 1.05 * Math.max(0, dot(N, Ld) - 0.36) ** 1.2, S = { cam, light, pal: ROCK, W: W * 3, H: Hh, lw: 2.6, flat: true, ink: { sil: 0.9, crease: 0.4, min: 0.5 }, seed: 9 }, back = u => deep - 0.14 + 0.1 * Math.sin(u * 6.2832 / per * 2 + 1) + 0.06 * Math.sin(u * 6.2832 / per * 5), all = [];
  // the ground, its back edge uneven
  for (const dx of [-W, 0, W]) { g.save(); g.translate(dx, 0); g.beginPath(); for (let i = 0; i <= 80; i++) { const u = per * i / 80, q = cam.p([u, 0, back(u) + (i % 2 ? 0.035 : 0)]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.lineTo(W, 300); g.lineTo(0, 300); g.closePath(); g.fillStyle = css(ROCK.cols[3]); g.fill(); g.restore(); }
  // long light shapes lying on it, as from the portal far to the right
  g.fillStyle = css(ROCK.cols[4]); for (const [u0, z, len, wd] of [[0.2, 0.5, 1.1, 0.16], [1.5, 0.95, 0.9, 0.12], [2.3, 0.3, 0.8, 0.1], [0.9, 1.72, 1.3, 0.2], [2.4, 1.6, 0.7, 0.14]]) for (const dx of [-per, 0, per]) { const P = []; for (let i = 0; i <= 12; i++) { const t = i / 12; P.push(cam.p([u0 + dx + len * t, 0, z + wd * Math.sin(Math.PI * t) ** 0.6 * (0.8 + 0.3 * Math.sin(i * 2.1))])); } for (let i = 12; i >= 0; i--) { const t = i / 12; P.push(cam.p([u0 + dx + len * t + 0.05, 0, z - wd * 0.7 * Math.sin(Math.PI * t) ** 0.6])); } poly(g, P); g.fill(); }
  // slabs: flat plates with broken outlines, off the line the heroes walk on; small stones along the back
  for (let i = 0; i < 46; i++) { const z = lerp(0.06, deep - 0.2, R()), x = R() * per; if (Math.abs(z - sole) < 0.3) continue; all.push({ M: plate(R, x, z, 0.18 + 0.3 * R(), 0.1 + 0.16 * R(), 0, 0.012 + 0.02 * R()), z }); }
  for (const [u, kind, sz] of [[0.12, 'b', 0.045], [0.3, 'm', 0.07], [0.42, 'b', 0.03], [0.95, 'b', 0.05], [1.38, 'b', 0.035], [1.52, 'm', 0.055], [1.6, 'b', 0.045], [2.2, 'b', 0.05], [2.34, 'b', 0.03], [2.75, 'm', 0.06], [2.86, 'b', 0.04]]) { const z = back(u) - 0.04 - 0.05 * R(); all.push({ M: kind === 'm' ? stalagmite(R, u, z, 0, sz * 1.3, sz * 0.5) : boulder(R, u, z, 0, sz), z }); }
  all.sort((a, b) => b.z - a.z); for (const q of all) for (const dx of [-W, 0, W]) { g.save(); g.translate(dx, 0); drawMesh(g, q.M, S); g.restore(); }
  // the front of the shelf, falling into the dark
  const front = fractured(R, (u, v) => [u, v - 0.6, 0], [0, 0, -1], { w: per, h: 0.6, wide: 2.6, period: per, size: (u, v) => 0.34, amp: () => 0.05, inset: 0.012, tilt: 0.3 });
  g.fillStyle = '#080920'; g.fillRect(0, 300, W, Hh - 300); g.save(); g.beginPath(); g.rect(0, 299, W, Hh); g.clip(); for (const dx of [-W, 0, W]) { g.save(); g.translate(dx, 0); drawMesh(g, front, { ...S, lw: 3, light: (P, N) => 0.0085 * (0.5 + N[1] + 0.8 * Math.max(0, N[0])) * sstep(-0.34, 0, P[1]) + 0.002 }); g.restore(); } g.restore();
  g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = vgrad(g, 330, Hh, [[0, 'rgba(4,5,14,0)'], [0.7, 'rgba(4,5,14,0.92)'], [1, 'rgba(4,5,14,1)']]); g.fillRect(0, 330, W, Hh - 330); g.restore(); }

const NEART = { W: 3000, H: 1700, k: 1000, cam: ortho(1000, 0, 1700, 0) };
function paintWalkNear(env, p) { const { g } = p, R = rng(733), { W, H: Hh, cam } = NEART, S = nearStyle(cam, W, Hh, nrm([0.76, 0.3, 0.58])), all = [];
  // (x in thousands of pixels, y up from the picture's bottom edge) two heavy hanging groups at the top, two low heaps of rock with crystals at the bottom
  for (const [x, len, r] of [[0.3, 0.34, 0.13], [0.52, 0.2, 0.085], [0.12, 0.16, 0.07], [1.72, 0.3, 0.12], [1.93, 0.37, 0.14], [2.12, 0.14, 0.06]]) all.push(...stalCluster(R, x, R() * 0.2, 1.78, len + 0.08, r, 2));
  for (const [x, top, kind] of [[0.66, 0.2, 'b'], [0.9, 0.27, 'm'], [1.08, 0.15, 'b'], [0.5, 0.1, 'b'], [1.28, 0.08, 'b'], [2.3, 0.17, 'b'], [2.52, 0.25, 'b'], [2.7, 0.2, 'm'], [2.86, 0.09, 'b']]) { const z = R() * 0.3; all.push({ M: kind === 'm' ? spire(R, x, z, -0.06, top + 0.06, 0.13) : boulder(R, x, z, -0.06, (top + 0.06) * 0.95), z }); }
  all.sort((a, b) => b.z - a.z); for (const q of all) for (const dx of [-W, 0, W]) { g.save(); g.translate(dx, 0); drawMesh(g, q.M, { ...S, W: W * 3 }); g.restore(); }
  // crystals keep their own light
  for (const [x, sz] of [[0.8, 0.12], [2.42, 0.1]]) for (const dx of [-W, 0, W]) for (const M of crystals(rng(Math.round(x * 100)), [x, -0.01, -0.05], sz, 3)) { g.save(); g.translate(dx, 0); drawMesh(g, M, { cam, W: W * 3, H: Hh, pal: CRYSTAL, light: crystalLight(nrm([0.8, 0.5, -0.4])), lw: 2.4, ink: { sil: 0.8, crease: 0.35, min: 0.3 } }); g.restore(); } }

const checker = (env, p) => { const c = env.canvas(p.c.width, p.c.height), g = c.getContext('2d'); g.fillStyle = '#3b4f8c'; g.fillRect(0, 0, c.width, c.height); g.drawImage(p.c, 0, 0); return c; };
const twice = (env, p) => { const c = env.canvas(p.c.width * 2, p.c.height), g = c.getContext('2d'); g.fillStyle = '#3b4f8c'; g.fillRect(0, 0, c.width, c.height); g.drawImage(p.c, 0, 0); g.drawImage(p.c, p.c.width, 0); return c; };
const PICS = {
  frame: { name: 'portal_frame', w: 3400, h: 1700, paint: paintFrame, pre(env, p) { const c = checker(env, p); savePreview(env, c, 'frame'); cropOf(env, c, p.S, 0, 0, 1300, 1700, 'frame_cropL'); } },
  side_near: { name: 'portal_side_near', w: 3400, h: 1700, paint: paintSideNear, pre(env, p) { const c = checker(env, p); savePreview(env, c, 'side_near'); cropOf(env, c, p.S, 0, 0, 1700, 1700, 'side_near_cropL'); } },
  walk: { name: 'cave_walk', w: 3900, h: 1700, bg: '#070918', paint: paintWalk, anchors: () => ({ opaque: true, floor: 1290 }), pre(env, p) { const q = copyOf(env, p); [['keenara', 900], ['foxina', 1500], ['zean', 2100], ['flash', 2700]].forEach(([k, x]) => heroStandIn(q.g, x, 1370, k)); savePreview(env, q.c, 'walk_pre'); savePreview(env, p.c, 'walk'); cropOf(env, p.c, p.S, 0, 0, 1950, 1300, 'walk_cropL'); cropOf(env, p.c, p.S, 1950, 0, 1950, 1300, 'walk_cropR'); } },
  walk_floor: { name: 'cave_walk_floor', w: 2600, h: 560, paint: paintWalkFloor, anchors: () => ({ sole: 130, back: 70, front: 300 }), pre(env, p) { savePreview(env, twice(env, p), 'walk_floor', 2600); } },
  walk_near: { name: 'cave_walk_near', w: 3000, h: 1700, paint: paintWalkNear, pre(env, p) { savePreview(env, twice(env, p), 'walk_near', 2400); } },
  cave: { name: 'portal_cave', w: 3400, h: 1700, bg: '#070918', paint: paintCave, anchors: () => ({ opaque: true, portal: FRONT.E, horizon: Math.round(FRONT.hy) }),
    pre(env, p) { const q = copyOf(env, p); vortexStandIn(q.g, 1700, 800, 620, 620); savePreview(env, q.c, 'cave_pre'); savePreview(env, p.c, 'cave'); } },
  side: { name: 'portal_side', w: 3400, h: 1700, bg: '#070918', paint: paintSide, anchors: () => ({ opaque: true, portal: SIDE.E, floor: [1270, 1370, 1520] }),
    pre(env, p) { const q = copyOf(env, p); vortexStandIn(q.g, ...SIDE.E); [['keenara', 600], ['foxina', 1010], ['zean', 1400], ['flash', 1790]].forEach(([k, x]) => heroStandIn(q.g, x, 1370, k)); savePreview(env, q.c, 'side_pre'); savePreview(env, p.c, 'side'); cropOf(env, p.c, p.S, 1500, 0, 1900, 1700, 'side_cropR'); cropOf(env, p.c, p.S, 0, 0, 1900, 1700, 'side_cropL'); } },
};
async function shots(env) { const im = n => env.loadImage('img/story2/' + n + '.webp'), out = (c, n) => savePreview(env, c, n, 1700), mk = (w, h) => { const c = env.canvas(w, h); return [c, c.getContext('2d')]; };
  { const [c, g] = mk(3400, 1700); g.drawImage(await im('portal_cave'), 0, 0); vortexStandIn(g, 1700, 800, 620, 620); const fr = await im('portal_frame'); g.drawImage(fr, -170, -85, 3740, 1870); out(c, 'shot_cave'); }
  { const [c, g] = mk(3400, 1700); g.drawImage(await im('portal_side'), 0, 0); vortexStandIn(g, ...SIDE.E); [['keenara', 700], ['foxina', 1110], ['zean', 1500], ['flash', 1890]].forEach(([k, x]) => heroStandIn(g, x, 1370, k)); g.drawImage(await im('portal_side_near'), -120, 0); out(c, 'shot_side'); }
  { const [c, g] = mk(2560, 1440); g.drawImage(await im('cave_walk'), -700, -142 + 12); const fl = await im('cave_walk_floor'); for (let i = -1; i < 2; i++) g.drawImage(fl, 300 + i * 2600, 1114); [['keenara', 500], ['foxina', 980], ['zean', 1460], ['flash', 1940]].forEach(([k, x]) => heroStandIn(g, x, 1244, k, 948)); const nr = await im('cave_walk_near'); for (let i = -1; i < 2; i++) g.drawImage(nr, 900 + i * 3000, -130); out(c, 'shot_walk'); } }
export default async env => { if (env.args[0] === 'shots') return shots(env); const which = env.args[0] ?? 'side', list = which === 'all' ? Object.keys(PICS) : [which]; for (const k of list) { const P = PICS[k]; if (!P) { env.log('unknown picture', k); continue; } const t0 = Date.now(), p = setup(env, P.w, P.h, P.bg); await P.paint(env, p); P.pre?.(env, p); done(env, p, P.name, P.anchors?.() ?? {}); env.log(k, 'painted in', Date.now() - t0, 'ms'); } };
