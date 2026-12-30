// The underside of a pyramid ship from below: a plane of hanging plates and deep channels running to a far edge near the horizon,
// the low sun catching only the walls that face it; along the right edge the blue band and a sliver of the orange face.
//   npx electron tools/canvas.mjs tools/art/comic/env/pyramid.js [draft]      -> pyramid_under
import { setup, done, mix, hex, css, clamp, lerp, sstep, rng, noise2, hash2, rule, poly, brush, grain, spatter, atop, vgrad, rgrad, INK } from './kit.js';

export default async env => {
  const p = setup(env, 4000, 1700), { g } = p, R = rng(41), nz = noise2(6), hs = hash2(9);
  const TH = 30 * Math.PI / 180, F = 1500, CX = 2700, CY = 850, Y = 1, ct = Math.cos(TH), st = Math.sin(TH), XE = 1.75, ZF = 12, ZN = 0.3, X0 = -22;
  const P = (x, y, z) => { const zc = y * st + z * ct, yc = y * ct - z * st; return [CX + F * x / zc, CY - F * yc / zc]; };
  const TIP = -0.025; g.save(); g.translate(2000, 850); g.rotate(TIP); g.translate(-2000, -850);
  // plates: the plane is cut again and again; early cuts leave wide trenches, later ones narrow seams
  const plates = [], cut = (x0, z0, x1, z1, d) => { const w = x1 - x0, l = z1 - z0, big = Math.max(w, l), near = (z0 + z1) / 2 < 3; if (d > 13 || big < (near ? 0.22 : 0.5) * (1 + (z0 + z1) / 14) || (d > 3 && R() < 0.1)) { plates.push({ x0, z0, x1, z1, th: 0.03 + 0.1 * R() ** 2, tone: Math.floor(R() * 4), k: R() }); return; }
    const gap = Math.max(0.012, (d < 2 ? 0.3 : d < 4 ? 0.1 : 0.03) * (0.6 + 0.8 * R())), t = 0.3 + 0.4 * R(); if ((w > l * (0.7 + 0.6 * R()))) { const m = x0 + w * t; cut(x0, z0, m - gap / 2, z1, d + 1); cut(m + gap / 2, z0, x1, z1, d + 1); } else { const m = z0 + l * t; cut(x0, z0, x1, m - gap / 2, d + 1); cut(x0, m + gap / 2, x1, z1, d + 1); } };
  // the black of the channels first
  poly(g, [P(X0, Y, ZN), P(XE, Y, ZN), P(XE + 0.3, Y, ZN), P(XE + 0.3, Y, ZF * 0.98), P(XE, Y - 0.03, ZF), P(X0, Y - 0.03, ZF)], '#06060b'); cut(X0, ZN, XE, ZF, 0); plates.sort((a, b) => b.z0 - a.z0);
  const far = z => sstep(1.5, 11, z), steel = ['#454a62', '#383d54', '#525670', '#2c3046'].map(hex), hazeC = hex('#8e8cb8'), sunC = hex('#ffc47c'), lights = [];
  for (const q of plates) { const zc = (q.z0 + q.z1) / 2, xc = (q.x0 + q.x1) / 2, f = far(zc), dim = 0.42 + 0.58 * sstep(0.4, 3.5, zc), lw = clamp(2.6 / (zc * 0.55 + 0.5), 0.5, 3.4), yb = Y - q.th, a = P(q.x0, yb, q.z0), b = P(q.x1, yb, q.z0), c = P(q.x1, yb, q.z1), d = P(q.x0, yb, q.z1), ink = css(mix(hex(INK), hazeC, f * 0.5));
    if (Math.max(a[0], b[0], c[0], d[0]) < -300 || Math.min(a[0], b[0], c[0], d[0]) > 4300 || Math.min(a[1], b[1]) > 2000 || Math.max(c[1], d[1]) < -300) continue;
    const base = mix(steel[q.tone].map(v => v * dim), hazeC, f * 0.62), black = q.k < 0.13;
    // walls: toward the sun (left) bright, toward us dull, away from the sun black
    if (q.x0 > 0.05) { const a2 = P(q.x0, Y + 0.012, q.z0), d2 = P(q.x0, Y + 0.012, q.z1), wg = g.createLinearGradient(a[0], a[1], a2[0], a2[1]); wg.addColorStop(0, css(mix(mix(sunC, [255, 255, 255], 0.25 * (1 - f)), hazeC, f * 0.45))); wg.addColorStop(1, css(mix([226, 120, 50], hazeC, f * 0.45))); poly(g, [a, d, d2, a2], wg);
      const len = Math.hypot(d[0] - a[0], d[1] - a[1]), n = Math.round(len / (5.5 * lw)); g.fillStyle = ink; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, top = [lerp(a2[0], d2[0], t), lerp(a2[1], d2[1], t)], bot = [lerp(a[0], d[0], t), lerp(a[1], d[1], t)], l = 0.25 + 0.6 * nz(i / 5 + q.k * 30, 5) ** 1.3; rule(g, top, [lerp(top[0], bot[0], l), lerp(top[1], bot[1], l)], lw * 1.5, 0.15); } if (len > 160) for (let i = 1; i < 4; i++) rule(g, [lerp(a[0], d[0], i / 4), lerp(a[1], d[1], i / 4)], [lerp(a2[0], d2[0], i / 4), lerp(a2[1], d2[1], i / 4)], lw * 0.7); }
    if (q.x1 < -0.05) { poly(g, [b, c, P(q.x1, Y + 0.012, q.z1), P(q.x1, Y + 0.012, q.z0)], css(mix([14, 14, 26], hazeC, f * 0.5))); }
    poly(g, [a, b, P(q.x1, Y + 0.012, q.z0), P(q.x0, Y + 0.012, q.z0)], css(mix(mix([30, 33, 54], base, 0.35), hazeC, f * 0.3)));
    const gr = g.createLinearGradient(0, a[1], 0, d[1]); gr.addColorStop(0, css(black ? mix([10, 10, 18], hazeC, f * 0.4) : mix(base, [8, 8, 16], 0.28))); gr.addColorStop(1, css(black ? mix([14, 14, 26], hazeC, f * 0.5) : mix(base, hazeC, 0.12))); poly(g, [a, b, c, d], gr);
    const at = (u, v) => P(lerp(q.x0, q.x1, u), yb, lerp(q.z0, q.z1, v)), pw = Math.abs(b[0] - a[0]), ph = Math.abs(d[1] - a[1]), W = q.x1 - q.x0, Lz = q.z1 - q.z0;
    if (!black && pw > 26 && ph > 12) {
      // a hard second tone: the half of the plate away from the sun, and inset panels
      if (q.k > 0.45) { const u = 0.35 + 0.4 * hs(q.k * 1e4 | 0, 1); poly(g, [at(u, 0), at(1, 0), at(1, 1), at(u + 0.12, 1)], css(mix([12, 12, 24], hazeC, f * 0.5), 0.42)); }
      const np = Math.floor(q.k * 37) % 4; for (let i = 0; i < np; i++) { const u0 = 0.08 + 0.6 * hs(i, q.k * 1e4 | 0), v0 = 0.08 + 0.6 * hs(i + 7, q.k * 1e4 | 0), u1 = Math.min(0.94, u0 + 0.1 + 0.3 * hs(i + 3, q.k * 1e4 | 0)), v1 = Math.min(0.94, v0 + 0.1 + 0.3 * hs(i + 5, q.k * 1e4 | 0)); poly(g, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], css(mix(i % 2 ? [16, 17, 30] : base.map(v => v * 1.18), hazeC, f * 0.5), i % 2 ? 0.8 : 0.9)); g.fillStyle = ink; rule(g, at(u0, v0), at(u1, v0), lw * 0.9); rule(g, at(u1, v0), at(u1, v1), lw * 1.3); rule(g, at(u1, v1), at(u0, v1), lw * 0.6); rule(g, at(u0, v1), at(u0, v0), lw * 0.6); }
      // hatching: out of the channel on the side away from the sun, and along the near edge
      g.fillStyle = ink; const n1 = Math.round(ph / (4.2 * lw)); for (let i = 0; i < n1; i++) { const v = (i + 0.5) / n1, len = (0.05 + 0.3 * nz(i / 6 + q.k * 40, 3) ** 1.5); rule(g, at(1, v), at(1 - len, v), lw * 1.5, 0.15); }
      const n2 = Math.round(pw / (5 * lw)); for (let i = 0; i < n2; i++) { const u = (i + 0.5) / n2, len = (0.04 + 0.22 * nz(i / 7 + q.k * 70, 9) ** 1.6); rule(g, at(u, 0), at(u, len), lw * 1.3, 0.15); }
      // seams and rivets
      g.fillStyle = css(mix(hex(INK), hazeC, f * 0.5), 0.75); const ns = 1 + Math.floor(q.k * 53) % 3; for (let i = 1; i <= ns; i++) (W > Lz ? rule(g, at(i / (ns + 1), 0), at(i / (ns + 1), 1), lw * 0.55) : rule(g, at(0, i / (ns + 1)), at(1, i / (ns + 1)), lw * 0.55));
      if (pw > 120) for (let i = 0; i < 14; i++) { const q2 = at(0.04, (i + 0.5) / 14); g.fillRect(q2[0], q2[1], lw * 1.2, lw * 0.9); }
    }
    g.fillStyle = ink; rule(g, a, b, lw * 1.5); rule(g, b, c, lw * 1.7); rule(g, c, d, lw * 0.7); rule(g, d, a, lw * 0.8);
    // rows of small cold lights along some edges
    if (hs(q.k * 9999 | 0, 4) < 0.3 && Lz > 0.3) { const n = Math.floor(Lz / 0.07), e = hs(q.k * 9999 | 0, 5) < 0.5 ? 0.03 : 0.97, red = hs(q.k * 9999 | 0, 6) < 0.12; for (let i = 0; i < n; i++) lights.push([at(e, (i + 0.5) / n), clamp(5 / (lerp(q.z0, q.z1, (i + 0.5) / n) + 0.4), 0.7, 6), red]); }
    else if (hs(q.k * 9999 | 0, 7) < 0.14 && W > 0.3) { const n = Math.floor(W / 0.07); for (let i = 0; i < n; i++) lights.push([at((i + 0.5) / n, 0.05), clamp(5 / (q.z0 + 0.4), 0.7, 6), false]); }
  }
  for (const [q, r, red] of lights) { g.fillStyle = rgrad(g, q[0], q[1], r * 3.2, [[0, red ? 'rgba(255,90,60,0.55)' : 'rgba(150,225,255,0.5)'], [1, red ? 'rgba(255,90,60,0)' : 'rgba(150,225,255,0)']]); g.fillRect(q[0] - r * 3.2, q[1] - r * 3.2, r * 6.4, r * 6.4); g.fillStyle = red ? '#ffb0a0' : '#eafcff'; g.beginPath(); g.ellipse(q[0], q[1], r, r * 0.55, 0, 0, 7); g.fill(); }
  // the blue band along the right edge (it leans out, so it is seen from below), with its row of lamps, and the orange face beyond
  const D = 0.75, HB = 0.1, N = 60, A = [], B = [], C = []; for (let i = 0; i <= N; i++) { const z = ZN * (ZF / ZN) ** (i / N); A.push(P(XE, Y - 0.03, z)); B.push(P(XE + D, Y + HB, z)); C.push(P(XE + D + 0.22 + 0.03 * z, Y + HB + 0.05 + 0.012 * z, z)); }
  { const gr = g.createLinearGradient(A[0][0], A[0][1], A[N][0], A[N][1]); gr.addColorStop(0, '#ff9a1a'); gr.addColorStop(0.5, '#f27a14'); gr.addColorStop(1, '#f6a560'); poly(g, [...B, ...C.slice().reverse()], gr); g.fillStyle = INK; brush(g, C, C.map((_, i) => lerp(4, 1, i / N))); for (let i = 3; i < N; i += 3) rule(g, B[i], [lerp(B[i][0], C[i][0], 0.7), lerp(B[i][1], C[i][1], 0.7)], lerp(2.2, 0.6, i / N), 0.2); }
  { const gr = g.createLinearGradient(A[0][0], A[0][1], A[N][0], A[N][1]); gr.addColorStop(0, '#16296e'); gr.addColorStop(0.45, '#2748a8'); gr.addColorStop(1, '#6f82c8'); poly(g, [...A, ...B.slice().reverse()], gr);
    const M = A.map((q, i) => [lerp(q[0], B[i][0], 0.42), lerp(q[1], B[i][1], 0.42)]); poly(g, [...A, ...M.slice().reverse()], 'rgba(8,10,34,0.62)'); g.fillStyle = INK; for (let i = 0; i < N; i++) { const t = i / N; if (i % 2 === 0) rule(g, A[i], B[i], lerp(2.6, 0.7, t), lerp(1.4, 0.5, t)); const len = 0.25 + 0.5 * nz(i / 4, 2); rule(g, M[i], [lerp(M[i][0], B[i][0], len), lerp(M[i][1], B[i][1], len)], lerp(5, 1.2, t), 0.2); rule(g, [lerp(M[i][0], M[i + 1][0], 0.5), lerp(M[i][1], M[i + 1][1], 0.5)], [lerp(M[i][0], B[i][0], len * 0.7), lerp(M[i][1], B[i][1], len * 0.7)], lerp(4, 1, t), 0.2); }
    brush(g, A, A.map((_, i) => lerp(7, 1.6, i / N))); brush(g, B, B.map((_, i) => lerp(4, 1.2, i / N)));
    for (let i = 0; i < 150; i++) { const z = ZN * (ZF / ZN) ** ((i + 0.5) / 150), q = P(XE + D * 0.72, Y + HB * 0.72, z), r = clamp(9 / (z + 0.5), 1, 9); g.fillStyle = rgrad(g, q[0], q[1], r * 2.6, [[0, 'rgba(255,190,90,0.6)'], [1, 'rgba(255,170,70,0)']]); g.fillRect(q[0] - r * 3, q[1] - r * 3, r * 6, r * 6); g.fillStyle = '#ffe9b0'; g.beginPath(); g.ellipse(q[0], q[1], r, r * 0.6, -0.5, 0, 7); g.fill(); } }
  // ---- the gun chambers: an eight-sided armoured well in the hull, a ring of red lamps, and a heavy barrel that hangs out of it, already turned on its target.
  // [where on the picture, where it shoots (both in picture pixels), size of the barrel on the picture]
  const GUNS = [[621, 905, 700, 1720, 62], [995, 1060, 975, 1760, 50], [1905, 905, 2080, 1690, 60], [2235, 1130, 2380, 1710, 50], [470, 1235, 545, 1690, 42], [1700, 1190, 1850, 1725, 44], [1262, 1330, 1235, 1770, 34], [2085, 1335, 2140, 1765, 36], [800, 1330, 835, 1710, 36]];
  const un = q => { const c = Math.cos(TIP), s = Math.sin(TIP), x = q[0] - 2000, y = q[1] - 850; return [2000 + x * c + y * s, 850 - x * s + y * c]; }, muzzles = [];
  const onHull = q => { const [X, V] = un(q), b = (CY - V) / F, z = (ct - b * st) / (st + b * ct), zc = st + z * ct; return [(X - CX) / F * zc, z, zc]; };
  const hull = pts => { const Q = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = L => { const h = []; for (const p of L) { while (h.length > 1 && x(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return [...half(Q), ...half(Q.slice().reverse())]; };
  const outlineOf = (P2, w) => { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); P2.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.stroke(); };
  for (const G of GUNS.map(q => [q, onHull(q)]).sort((a, b) => b[1][1] - a[1][1])) {
    const [[gx, gy, tx, ty, size], [x0, z0, zc]] = G, r = size / 2 * zc / F, f = far(z0) * 0.7, lw = clamp(size / 17, 1.6, 4), tone = c => css(mix(hex(c), hazeC, f)), oct = (R0, y) => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * Math.PI * 2; return P(x0 + Math.cos(a) * R0, y, z0 + Math.sin(a) * R0); });
    // the well: a thick frame standing out of the hull, the dark inside it
    const A = oct(r * 5.2, 1), B = oct(r * 4.9, 1 - r * 1.1), I = oct(r * 3.7, 1 - r * 1.1), J = oct(r * 3.2, 1 + r * 0.6); poly(g, hull([...A, ...B]), tone('#1c2036')); outlineOf(hull([...A, ...B]), lw * 1.2);
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; poly(g, [B[i], B[j], I[j], I[i]], tone(['#7b80a6', '#8a8fb6', '#6a6f94', '#4a4e6e', '#3b3f5c', '#434765', '#5a5e80', '#6d7298'][(i + 2) % 8])); g.fillStyle = INK; rule(g, B[i], I[i], lw * 0.8); } outlineOf(B, lw); poly(g, I, tone('#23263c')); poly(g, J, tone('#07070e')); for (let i = 0; i < 8; i++) { g.fillStyle = INK; rule(g, I[i], J[i], lw * 0.7); } outlineOf(I, lw);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8 + 0.39, q = P(x0 + Math.cos(a) * r * 4.3, 1 - r * 1.12, z0 + Math.sin(a) * r * 4.3), rr = size * 0.06; g.fillStyle = rgrad(g, q[0], q[1], rr * 4.5, [[0, 'rgba(255,70,40,0.75)'], [1, 'rgba(255,60,30,0)']]); g.fillRect(q[0] - rr * 5, q[1] - rr * 5, rr * 10, rr * 10); g.fillStyle = '#ffb08a'; g.beginPath(); g.ellipse(q[0], q[1], rr * 1.25, rr * 0.75, 0, 0, 7); g.fill(); }
    // which way the barrel has to point in space so that it points at its target on the picture
    const o = P(x0, 1, z0), want = Math.atan2(...un([tx, ty]).map((v, i) => v - o[i]).reverse()), dirAt = dx => { const q = P(x0 + dx * 0.2, 0.8, z0); return Math.atan2(q[1] - o[1], q[0] - o[0]); }; let lo = -3, hi = 3; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (dirAt(m) > want) lo = m; else hi = m; } const dl = Math.hypot(lo, 1), D = [lo / dl, -1 / dl, 0], U = [-D[1], D[0], 0], Vv = [0, 0, 1];
    const ring = (d, rad, n = 44) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, c = Math.cos(a) * rad, e = Math.sin(a) * rad; return P(x0 + D[0] * d + U[0] * c + Vv[0] * e, 1 + D[1] * d + U[1] * c + Vv[1] * e, z0 + D[2] * d + U[2] * c + Vv[2] * e); });
    // one length of barrel: flat bands of light from the sun's side to the dark side, then its lip
    const tube = (d0, r0, d1, r1, cols) => { const a = ring(d0, r0), b = ring(d1, r1), H = hull([...a, ...b]); g.save(); poly(g, H); g.clip(); g.fillStyle = tone(cols[2]); g.fill(); const ca = P(x0 + D[0] * d0, 1 + D[1] * d0, z0), cb = P(x0 + D[0] * d1, 1 + D[1] * d1, z0), L = Math.hypot(cb[0] - ca[0], cb[1] - ca[1]) || 1, n = [-(cb[1] - ca[1]) / L, (cb[0] - ca[0]) / L], w0 = Math.max(...a.map(q => (q[0] - ca[0]) * n[0] + (q[1] - ca[1]) * n[1])), w1 = Math.max(...b.map(q => (q[0] - cb[0]) * n[0] + (q[1] - cb[1]) * n[1])), e = 60;
      const strip = (u0, u1, c) => { const at = (q, w, u, s) => [q[0] + n[0] * w * u + (cb[0] - ca[0]) / L * s, q[1] + n[1] * w * u + (cb[1] - ca[1]) / L * s]; poly(g, [at(ca, w0, u0, -e), at(ca, w0, u1, -e), at(cb, w1, u1, e), at(cb, w1, u0, e)], tone(c)); }; strip(-1.3, -0.35, cols[3]); strip(0.25, 1.3, cols[1]); strip(0.5, 0.8, cols[0]); g.restore(); outlineOf(H, lw); return b; };
    const steelLit = ['#c3c7e2', '#8f94ba', '#5d628a', '#30344f'], dark = ['#8b90b4', '#5b6086', '#3a3e5c', '#1d2036'];
    tube(-r * 0.6, r * 2.1, r * 0.9, r * 2.0, dark); tube(r * 0.9, r * 1.55, r * 2.7, r * 1.42, dark); tube(r * 2.7, r * 1.0, r * 6.6, r * 0.86, steelLit); tube(r * 3.5, r * 1.18, r * 4.0, r * 1.18, dark); tube(r * 4.5, r * 1.12, r * 4.8, r * 1.12, dark); tube(r * 6.6, r * 1.2, r * 7.9, r * 1.28, steelLit); const lip = ring(r * 7.9, r * 1.28); poly(g, lip, tone('#777ca2')); outlineOf(lip, lw); const bore = ring(r * 7.9, r * 0.92), c = P(x0 + D[0] * r * 7.9, 1 + D[1] * r * 7.9, z0);
    poly(g, bore, '#12060a'); g.save(); poly(g, bore); g.clip(); g.fillStyle = rgrad(g, c[0], c[1], size * 0.5, [[0, '#b8401c'], [0.5, '#6a1510'], [1, 'rgba(40,6,8,0)']]); g.fillRect(c[0] - size, c[1] - size, size * 2, size * 2); g.restore(); outlineOf(bore, lw * 0.9);
    muzzles.push([GUNS.indexOf(G[0]), c, size]); }
  // the far edge, heavy, and the weight of the dark overhead
  g.fillStyle = INK; rule(g, P(X0, Y - 0.03, ZF), P(XE, Y - 0.03, ZF), 5, 4);
  g.restore();
  atop(p, q => { q.fillStyle = vgrad(q, 0, 1700, [[0, 'rgba(4,4,10,0.72)'], [0.42, 'rgba(6,6,14,0.3)'], [0.8, 'rgba(10,10,24,0)']]); q.fillRect(0, 0, 4000, 1700); q.fillStyle = rgrad(q, 300, 1500, 1500, [[0, 'rgba(255,190,120,0.2)'], [1, 'rgba(255,190,120,0)']]); q.fillRect(0, 0, 4000, 1700); });
  grain(p, 0.055, 3, 110);
  const rot = (q) => { const c = Math.cos(TIP), s = Math.sin(TIP), x = q[0] - 2000, y = q[1] - 850; return [Math.round(2000 + x * c - y * s), Math.round(850 + x * s + y * c)]; };
  done(env, p, 'pyramid_under', { guns: muzzles.sort((a, b) => a[0] - b[0]).map(([, c, size]) => [...rot(c), size]), farEdge: [rot(P(-3.2, Y, ZF)), rot(P(XE, Y, ZF))], sideEdge: [rot(P(XE, Y, ZF)), rot(P(XE, Y, 0.9))] });
};
