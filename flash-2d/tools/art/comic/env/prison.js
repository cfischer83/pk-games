// The prisoners' march.   npx electron tools/canvas.mjs tools/art/comic/env/prison.js bg|people|front [draft]
//   -> prison_bg (wall, emblem, searchlights), prisoners (the chained file, transparent), prison_front (fence and a gripping hand, transparent)
import { setup, done, mix, hex, css, clamp, lerp, sstep, rng, noise2, hash2, rule, poly, brush, grain, spatter, atop, vgrad, rgrad, INK, curve } from './kit.js';
import { draw as drawPerson } from './folk.js';
import { fromShapes, finish } from '../ink.js';
import { heap, streak, field, paint } from './cloud.js';

const CAST = [
  { kind: 'wolf', s: 1.05, lean: 0.9, phase: 0.9, cloth: ['#4a4c5a', '#1d1e28'], hem: 190 }, { kind: 'rabbit', s: 0.88, lean: 1.45, phase: -0.5, scarf: 1, cloth: ['#5a5248', '#24201c'], hem: 120 },
  { kind: 'bear', s: 1.12, bulk: 1.35, lean: 0.8, phase: 0.4, cloth: ['#3e4652', '#181c22'], hem: 110 }, { kind: 'fox', s: 0.95, lean: 1.0, phase: 1.1, hood: 1, hoodC: ['#5c4a46', '#261c1c'], cloth: ['#5c4a46', '#261c1c'], hem: 230 },
  { kind: 'fox', s: 0.56, lean: 0.35, phase: -0.8, front: 1, cloth: ['#566070', '#222830'], hem: 150, black: 0.12 }, { kind: 'mouse', s: 0.78, lean: 1.1, phase: 0.7, cap: 1, cloth: ['#4c463e', '#1e1b18'], hem: 100 },
  { kind: 'badger', s: 1.0, bulk: 1.18, lean: 1.0, phase: -0.9, pack: 1, cloth: ['#464a44', '#1b1d1a'], hem: 140 }, { kind: 'cat', s: 0.92, lean: 1.15, phase: 0.3, scarf: 1, scarfC: ['#3e4a5e', '#161c26'], cloth: ['#54484e', '#221c20'], hem: 200 },
  { kind: 'deer', s: 1.08, lean: 0.7, phase: 1.2, cloth: ['#4a4438', '#1e1b16'], hem: 130 },
  { kind: 'wolf', s: 0.98, lean: 1.5, phase: 0.6, hood: 1, cloth: ['#44403c', '#1b1917'], hem: 240, fur: ['#9a9aa2', '#3a3a46'] },
  { kind: 'fox', s: 0.97, lean: 0.85, phase: 1.0, cap: 1, cloth: ['#3e4a4c', '#171d1e'], hem: 150, fur: ['#7e5a48', '#33221e'] }, { kind: 'mouse', s: 0.74, lean: 1.25, phase: 0.2, cloth: ['#585048', '#24201c'], hem: 170 },
];
const chain = (g, a, b, sag, w = 1) => { const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1] + sag) / (13 * w))); let prev = a; for (let i = 1; i <= n; i++) { const t = i / n, q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + sag * 4 * t * (1 - t)], ang = Math.atan2(q[1] - prev[1], q[0] - prev[0]), m = [(q[0] + prev[0]) / 2, (q[1] + prev[1]) / 2]; g.save(); g.translate(m[0], m[1]); g.rotate(ang); g.lineWidth = 3.6 * w; g.strokeStyle = '#07070c'; g.beginPath(); g.ellipse(0, 0, 9.5 * w, i % 2 ? 5.5 * w : 2.6 * w, 0, 0, 7); g.stroke(); g.lineWidth = 1.3 * w; g.strokeStyle = 'rgba(170,210,245,0.85)'; g.beginPath(); g.ellipse(0, -0.8 * w, 9.5 * w, i % 2 ? 5.5 * w : 2.6 * w, 0, Math.PI * 1.05, Math.PI * 1.75); g.stroke(); g.restore(); prev = q; } };

async function people(env) { const p = setup(env, 3600, 1200), { g } = p, K = 1.22, G = 1150, list = [];
  CAST.forEach((o, i) => { const f = drawPerson({ ...o, seed: i * 7 + 3 }, env.canvas), x0 = 110 + (i > 4 ? i - 1 : i) * 318 + (o.front ? 150 : 0), ox = x0 - 250 * K + 130, oy = G - 950 * K, M = q => [ox + q[0] * K, oy + q[1] * K]; list.push({ f, ox, oy, M, o }); });
  // far-side chains first, then the figures from the far end of the overlap, then the near chains
  const order = list.map((_, i) => i).sort((a, b) => (list[a].o.front ? 1 : 0) - (list[b].o.front ? 1 : 0));
  for (const i of order) { const { f, ox, oy } = list[i]; g.fillStyle = 'rgba(4,4,8,0.5)'; g.beginPath(); g.ellipse(ox + 250 * K, G + 4, 150 * K * (list[i].o.s ?? 1), 16, 0, 0, 7); g.fill(); g.imageSmoothingQuality = 'high'; g.drawImage(f.canvas, ox, oy, 560 * K, 1000 * K); }
  for (let i = 0; i < list.length; i++) { const a = list[i]; chain(g, a.M(a.f.ankF), a.M(a.f.ankN), 26, 1.1); const b = list[i + 1]; if (b) chain(g, a.M(a.f.wrist), b.M(b.f.back), 46 + 20 * (i % 3), 1.25); }
  atop(p, q => { q.fillStyle = vgrad(q, 820, 1200, [[0, 'rgba(6,6,12,0)'], [1, 'rgba(6,6,12,0.55)']]); q.fillRect(0, 0, 3600, 1200); });
  grain(p, 0.05, 8); done(env, p, 'prisoners', { ground: G, child: [Math.round(list[4].M([264, 300])[0]), Math.round(list[4].M([264, 560])[1])] }); }

export default async env => { const which = env.args[0]; if (which === 'people') return people(env); if (which === 'front') return front(env); return bg(env); };

async function bg(env) { const p = setup(env, 3400, 1700), { g, c } = p, R = rng(17), nz = noise2(5), TH = 16 * Math.PI / 180, F = 1700, CX = 1700, CY = 900, ct = Math.cos(TH), st = Math.sin(TH), EYE = 1.3;
  const P = (x, y, z) => { const zc = y * st + z * ct, yc = y * ct - z * st; return [CX + F * x / zc, CY - F * yc / zc]; }, A = [-40, 10], B = [70, 80], LEN = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / LEN, (B[1] - A[1]) / LEN], n = [d[1], -d[0]], HW = 30;
  const Wp = (u, h, off = 0) => P(A[0] + d[0] * u + n[0] * off, h - EYE, A[1] + d[1] * u + n[1] * off), far = u => sstep(10, LEN, u), hazeC = hex('#2a1c2a'), col = (cc, u) => css(mix(hex(cc), hazeC, far(u) * 0.55));
  // sky: ash dark, a dull red seam low on the right, smoke
  g.fillStyle = vgrad(g, 0, 1500, [[0, '#040409'], [0.45, '#0e0c16'], [0.75, '#24121a'], [0.9, '#5a1c14'], [1, '#2a1014']]); g.fillRect(0, 0, 3400, 1700);
  { const raw = c.getContext('2d'), k = p.S, W = c.width, Hh = c.height, along = (a, b) => fy => mix(hex(a), hex(b), sstep(0.3, 0.85, fy)); let pf = []; for (let i = 0; i < 6; i++) pf.push(...heap(R, 1500 + i * 420 + R() * 200, 500 + R() * 500, 700 + R() * 500, 260 + R() * 160, { depth: 3, up: 0.5 })); for (let i = 0; i < 8; i++) pf.push(...streak(R, 1400 + R() * 2000, 900 + R() * 350, 600 + R() * 800, 18 + R() * 22));
    raw.save(); raw.setTransform(1, 0, 0, 1, 0, 0); paint(raw, W, Hh, field(W, Hh, pf, k, { seed: 5, warp: 34 }), { k, R, L: [-0.3, -0.85, 0.42], black: 0.3, seed: 6, line: 1.2, feather: 1.3, featherStep: 8, cuts: [0.7, 0.5, 0.38], broad: 40, broadW: 0.62, cols: { hi: along('#3a3446', '#6a2c22'), base: along('#262232', '#40181a'), shade: along('#18151f', '#220e12'), deep: along('#0d0b12', '#120708') }, under: { col: [150, 44, 24], from: 0.45, to: 0.85, w: 8 } }); raw.restore(); }
  // a far watchtower and the sweep of its beam
  { const x = 3190, y = 1290; g.fillStyle = 'rgba(190,215,255,0.13)'; poly(g, [[x, y - 250], [1500, 60], [2050, 0]]); g.fill(); g.fillStyle = 'rgba(190,215,255,0.1)'; poly(g, [[x, y - 250], [1650, 40], [1900, 10]]); g.fill(); g.fillStyle = '#07070c'; g.fillRect(x - 40, y - 280, 80, 70); poly(g, [[x - 56, y - 292], [x + 56, y - 292], [x + 40, y - 276], [x - 40, y - 276]], '#07070c'); for (const dx of [-34, 34]) rule(g, [x + dx, y - 210], [x + dx * 1.5, y + 150], 7, 9, '#07070c'); for (let k = 0; k < 4; k++) rule(g, [x - 34 - k * 4, y - 210 + k * 80], [x + 34 + (k + 1) * 4, y - 130 + k * 80], 4, 4); g.fillStyle = '#eaf4ff'; g.beginPath(); g.arc(x - 20, y - 250, 9, 0, 7); g.fill(); }
  // ground
  const gp = (u, off) => Wp(u, 0, off); g.fillStyle = vgrad(g, 1380, 1700, [[0, '#1a1418'], [0.3, '#100f16'], [1, '#06060a']]); g.fillRect(0, 1380, 3400, 320);
  // the wall
  const wall = [Wp(0, 0), Wp(LEN, 0), Wp(LEN, HW), Wp(0, HW)]; { const gr = g.createLinearGradient(0, 0, 3300, 0); gr.addColorStop(0, '#08080e'); gr.addColorStop(0.6, '#0e0e18'); gr.addColorStop(1, '#221a26'); poly(g, wall, gr); }
  const lamps = [16, 36, 58, 82, 108].map((u, i) => ({ u, on: i !== 3 }));
  // cold light thrown down the wall under each lamp: a hard-edged second tone
  const patch = (u, w, h) => { const q = []; for (let k = 0; k <= 24; k++) { const a = Math.PI * k / 24; q.push(Wp(u + Math.cos(a) * w * (1 - 0.25 * Math.sin(a)), Math.sin(a) * h)); } return q; }, lit = new Path2D();
  for (const L of lamps) if (L.on) { const w = L.u === 36 ? 11 : 6, h = L.u === 36 ? 24 : 12, q = patch(L.u + 4, w, h); q.forEach((v, k) => k ? lit.lineTo(v[0], v[1]) : lit.moveTo(v[0], v[1])); lit.closePath(); const gr = g.createLinearGradient(0, Wp(L.u, h)[1], 0, Wp(L.u, 0)[1]); gr.addColorStop(0, col('#1c2338', L.u)); gr.addColorStop(1, col('#46557a', L.u)); poly(g, q, gr); const q2 = patch(L.u + 4, w * 0.5, h * 0.45); poly(g, q2, col('#7484a8', L.u)); }
  // the emblem: orange pyramid, red disc, blue foot; dim, and burning bright only where the light falls on it
  const E0 = 26, EH = 7, emblem = bright => { const tri = [Wp(E0, EH), Wp(E0 + 18, EH), Wp(E0 + 9, EH + 15.5)], f = h2 => [Wp(E0 + 9 * (h2 / 15.5), EH + h2), Wp(E0 + 18 - 9 * (h2 / 15.5), EH + h2)]; poly(g, tri, bright ? '#d87a1e' : '#4a2812'); const [a, b] = f(3.6); poly(g, [tri[0], tri[1], b, a], bright ? '#2f4fae' : '#121c40'); const dc = []; for (let k = 0; k < 28; k++) dc.push(Wp(E0 + 9 + Math.cos(k / 28 * 6.283) * 2.3, EH + 8.6 + Math.sin(k / 28 * 6.283) * 2.3)); poly(g, dc, bright ? '#b82414' : '#480e0c');
    if (bright) { poly(g, [tri[2], f(3.6)[1], tri[1]].map((v, k) => k === 0 ? v : v), 'rgba(120,40,10,0.0)'); const m = Wp(E0 + 9, EH + 3.6); poly(g, [tri[2], Wp(E0 + 9, EH + 3.6), f(3.6)[1]], 'rgba(150,50,10,0.45)'); }
    g.fillStyle = INK; rule(g, tri[0], tri[2], 5, 4); rule(g, tri[2], tri[1], 6, 5); rule(g, tri[0], tri[1], 6, 5); rule(g, a, b, 3.5, 3); rule(g, tri[2], Wp(E0 + 9, EH + 3.6), 2.2, 2.2); };
  emblem(false); g.save(); g.clip(lit); emblem(true); g.restore();
  // weathering on the emblem: runs of soot, scratches
  g.fillStyle = 'rgba(6,6,10,0.75)'; for (let k = 0; k < 40; k++) { const u = E0 + 0.5 + 17 * R(), h = EH + R() * 14 * (1 - Math.abs(u - E0 - 9) / 9), q = Wp(u, h), e = Wp(u, h - 1.5 - 5 * R()); rule(g, q, e, 2.5 + 5 * R(), 0.3); }
  // plating: seams in ink, heavier near; fins every 20 m with lamp housings on top
  g.fillStyle = INK; for (let u = 0; u < LEN; u += 5) { const w = clamp(60 / (Math.abs(u - 28) + 14), 0.7, 3.2); rule(g, Wp(u, 0), Wp(u, HW), w, w * 0.7, col('#050508', u)); } for (let h = 6; h < HW; h += 6) rule(g, Wp(0, h), Wp(LEN, h), 3.2, 0.8, '#050508');
  // feathering where the black meets the light
  g.save(); g.clip(lit); g.fillStyle = '#08080e'; for (const L of lamps) if (L.on) { const w = L.u === 36 ? 11 : 6, h = L.u === 36 ? 24 : 12, q = patch(L.u + 4, w, h), c0 = Wp(L.u + 4, h * 0.3); for (let k = 0; k < q.length - 1; k++) for (let m = 0; m < 9; m++) { const t = m / 9, a = [lerp(q[k][0], q[k + 1][0], t), lerp(q[k][1], q[k + 1][1], t)], len = 0.06 + 0.22 * nz(k * 0.8 + t, L.u) ** 1.5; rule(g, a, [lerp(a[0], c0[0], len), lerp(a[1], c0[1], len)], 7 * clamp(30 / (L.u + 10), 0.35, 1.3), 0.2); } } g.restore();
  const fins = []; for (let u = 16; u < LEN; u += 20) fins.push(u); fins.push(2); fins.sort((a, b) => b - a);
  for (const u of fins) { const nearSide = u > 28.3 ? u : u + 2.4, fw = 2.4, off = 2.6, side = [Wp(nearSide, 0), Wp(nearSide, 0, off), Wp(nearSide, HW, off), Wp(nearSide, HW)], front = [Wp(u, 0, off), Wp(u + fw, 0, off), Wp(u + fw, HW, off), Wp(u, HW, off)], lw = clamp(50 / (Math.abs(u - 28) + 12), 0.8, 4);
    poly(g, side, col(u > 28.3 ? '#1c2030' : '#06060a', u)); poly(g, front, col('#0b0b12', u)); g.fillStyle = col('#9fc4f0', u); const e0 = u > 28.3 ? front[0] : front[1], e1 = u > 28.3 ? front[3] : front[2]; let v = 0.02; while (v < 0.97) { const l = 0.04 + 0.2 * R(); rule(g, [lerp(e0[0], e1[0], v), lerp(e0[1], e1[1], v)], [lerp(e0[0], e1[0], Math.min(1, v + l)), lerp(e0[1], e1[1], Math.min(1, v + l))], lw * 1.1, lw * 0.5); v += l + 0.03 + 0.1 * R(); }
    g.fillStyle = INK; rule(g, front[0], front[3], lw * 1.3, lw); rule(g, front[1], front[2], lw * 1.3, lw); rule(g, side[0], side[3], lw * 0.8, lw * 0.6); for (let h = 3; h < HW; h += 3) rule(g, Wp(u, h, off), Wp(u + fw, h, off), lw * 0.6); }
  // wire along the top
  g.strokeStyle = '#050508'; for (let u = 0.5; u < LEN; u += 0.55) { const q = Wp(u, HW + 0.7, 0.4), r = clamp(700 / (Math.abs(u - 20) * 10 + 60), 1.4, 12); g.lineWidth = clamp(r * 0.14, 0.6, 2); g.beginPath(); g.ellipse(q[0], q[1], r * 0.7, r, 0.3, 0, 7); g.stroke(); }
  // lamps, their cones and the pools they make on the ground
  for (const L of lamps) { const lp = Wp(L.u + 1.2, HW + 0.2, 4.2), lw = clamp(50 / (Math.abs(L.u - 28) + 12), 0.8, 4), hb = [Wp(L.u, HW - 1.6, 2.6), Wp(L.u + 2.4, HW - 1.6, 2.6), Wp(L.u + 2.4, HW + 1, 5), Wp(L.u, HW + 1, 5)]; poly(g, hb, '#06060a'); if (!L.on) continue;
    const gc = [], w = L.u === 36 ? 8 : 5; for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283; gc.push(Wp(L.u + 4 + Math.cos(a) * w, 0, 5.5 + Math.sin(a) * 4.2)); } const xs = gc.map(q => q[0]), l = gc[xs.indexOf(Math.min(...xs))], r = gc[xs.indexOf(Math.max(...xs))], gr = g.createLinearGradient(lp[0], lp[1], (l[0] + r[0]) / 2, (l[1] + r[1]) / 2); gr.addColorStop(0, 'rgba(215,232,255,0.2)'); gr.addColorStop(1, 'rgba(190,215,255,0.015)'); poly(g, [lp, [lerp(l[0], r[0], 0.34), lerp(l[1], r[1], 0.34)], [lerp(l[0], r[0], 0.66), lerp(l[1], r[1], 0.66)]], gr);
    poly(g, gc, col('#7f8fb2', L.u)); const gi = gc.map(q => { const m = Wp(L.u + 4, 0, 5.5); return [lerp(m[0], q[0], 0.62), lerp(m[1], q[1], 0.62)]; }); poly(g, gi, col('#c2d0ea', L.u));
    g.fillStyle = rgrad(g, lp[0], lp[1], 90 * lw / 2, [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(210,230,255,0.8)'], [1, 'rgba(180,210,255,0)']]); g.fillRect(lp[0] - 200, lp[1] - 200, 400, 400); }
  // ruts and stones on the ground, hatching into the pools
  g.fillStyle = '#050508'; for (let k = 0; k < 9; k++) { const off = 2.5 + k * 1.3 + R(), pts = []; for (let u = 1; u < LEN + 60; u += 6) pts.push(gp(u, off + 0.5 * Math.sin(u / 9 + k))); brush(g, pts, pts.map((_, i) => clamp(9 - i * 0.35, 1, 9) * (0.6 + 0.6 * R()))); }
  for (let k = 0; k < 900; k++) { const u = 1 + R() * (LEN + 40), off = 1 + R() * 16, q = gp(u, off), s2 = clamp(40 / (Math.hypot(u - 20, off) + 4), 0.6, 9); if (q[1] > 1700 || q[0] < 0) continue; g.fillStyle = R() < 0.75 ? '#050508' : 'rgba(150,170,205,0.5)'; g.beginPath(); g.ellipse(q[0], q[1], s2 * (1 + R()), s2 * 0.4, 0, 0, 7); g.fill(); }
  // light spilling across the near ground in hard-edged pools
  for (const [x, y, rx, ry] of [[700, 1560, 620, 40], [1650, 1530, 520, 30], [2500, 1500, 380, 20], [1150, 1650, 700, 46]]) { g.fillStyle = '#232b44'; g.beginPath(); g.ellipse(x, y, rx, ry, -0.02, 0, 7); g.fill(); g.fillStyle = '#4d5b80'; g.beginPath(); g.ellipse(x + rx * 0.08, y, rx * 0.6, ry * 0.55, -0.02, 0, 7); g.fill(); g.fillStyle = '#07070c'; for (let k = 0; k < rx / 5; k++) { const a = R() * 6.283, ex = x + Math.cos(a) * rx, ey = y + Math.sin(a) * ry; rule(g, [ex, ey], [lerp(ex, x, 0.1 + 0.25 * R()), lerp(ey, y, 0.3)], 4, 0.3); } for (let k = 0; k < 30; k++) { const px = x + (R() - 0.5) * rx * 1.6, py = y + (R() - 0.5) * ry * 1.4; g.beginPath(); g.ellipse(px, py, 5 + 14 * R(), 2 + 3 * R(), 0, 0, 7); g.fill(); } }
  // the foot of the wall sinks into black; grit
  g.fillStyle = vgrad(g, 1500, 1700, [[0, 'rgba(4,4,8,0)'], [1, 'rgba(4,4,8,0.5)']]); g.fillRect(0, 1450, 3400, 250);
  spatter(g, R, 0, 0, 3400, 1700, 700, 'rgba(4,4,8,0.6)', 2.4); grain(p, 0.05, 9, 120);
  done(env, p, 'prison_bg', { opaque: true, ground: Math.round(gp(30, 7)[1]), emblem: Wp(E0 + 9, EH + 8).map(Math.round) }); }

async function front(env) { const p = setup(env, 3400, 1500), { g } = p, R = rng(23), nz = noise2(4);
  // chain-link close to the eye: dark, a little out of focus, bent as wire is
  const warp = (x, y) => [x + 26 * Math.sin(y / 420 + 1) + 14 * (nz(x / 500, y / 500) - 0.5), y + 22 * Math.sin(x / 520) + 14 * (nz(x / 500 + 9, y / 500) - 0.5)], PX = 168, PY = 150;
  g.save(); g.filter = `blur(${3 * p.S}px)`; g.lineJoin = 'round'; g.lineCap = 'round';
  const DW = 176, DH = 196; for (const pass of [0, 1]) for (const dir of [1, -1]) for (let i = -12; i < 3400 / DW + 12; i++) { g.beginPath(); for (let j = -1; j <= 1500 / (DH / 2) + 1; j++) { const q = warp(i * DW + dir * j * DW / 2 - (pass ? 3 : 0), j * DH / 2 - (pass ? 3 : 0)); j === -1 ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); } g.lineWidth = pass ? 2.6 : 13; g.strokeStyle = pass ? 'rgba(120,150,190,0.45)' : '#06060a'; g.stroke(); }
  // post and rails, barbed strands
  g.fillStyle = '#050509'; g.fillRect(250, -20, 120, 1560); g.fillStyle = 'rgba(130,160,200,0.45)'; g.fillRect(256, -20, 10, 1560); g.fillStyle = '#050509'; poly(g, [[-20, 60], [3420, 20], [3420, 78], [-20, 122]], '#050509'); g.fillStyle = 'rgba(130,160,200,0.4)'; poly(g, [[-20, 60], [3420, 20], [3420, 28], [-20, 68]], g.fillStyle);
  g.restore();
  // a hand on the wire, lower right: someone watching them go
  { const fin = (pts, ws) => { const L = [], Rr = []; for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; L.push([pts[i][0] + nx * ws[i], pts[i][1] + ny * ws[i]]); Rr.push([pts[i][0] - nx * ws[i], pts[i][1] - ny * ws[i]]); } const e = pts.at(-1), q = pts.at(-2), l = Math.hypot(e[0] - q[0], e[1] - q[1]); return [...L, [e[0] + (e[0] - q[0]) / l * ws.at(-1), e[1] + (e[1] - q[1]) / l * ws.at(-1)], ...Rr.reverse()]; }, sh = {};
    // fingers come up from the knuckles and hook down over the wire toward us
    [[150, 300, 96], [262, 262, 110], [380, 270, 104], [490, 316, 88]].forEach(([x, y, l], i) => { sh['f' + i] = fin([[x, y + 150], [x - 6, y + 40], [x - 2, y - l * 0.5], [x + 10, y - l], [x + 34, y - l * 0.86], [x + 40, y - l * 0.3]], [50, 46, 42, 40, 36, 30]); sh['c' + i] = fin([[x + 30, y - l * 0.5], [x + 44, y - l * 0.02], [x + 52, y + 30]], [14, 12, 3]); });
    sh.palm = [[80, 400], [120, 330], [330, 290], [540, 350], [590, 520], [560, 740], [420, 830], [220, 820], [110, 700], [70, 540]]; sh.thumb = fin([[130, 640], [40, 560], [-10, 440], [10, 350]], [60, 54, 46, 34]);
    sh.arm = [[200, 780], [470, 800], [640, 960], [900, 1240], [540, 1240], [330, 1000]]; sh.cuff = fin([[230, 880], [520, 800]], [70, 70]).filter((_, i) => i !== 2);
    const data = fromShapes('hand', 900, 1250, sh, [Object.assign([[250, 480], [330, 600], [330, 720]], { area: 'palm' }), Object.assign([[420, 470], [440, 600], [400, 730]], { area: 'palm' })]), r = finish(data, { K: 1, light: [-0.4, -0.8, 0.4], rim: { dir: [-0.85, -0.5], color: '#b8dcff', width: 9 }, line: 2.6, ink: '#05050a', ambient: '#2c3a60', seed: 5, forms: [
      { areas: ['c0', 'c1', 'c2', 'c3'], z: 9, R: 10, base: '#2a2a30', shade: '#0a0a0e', black: 0.5 }, { areas: ['f0', 'f1', 'f2', 'f3'], z: 8, R: 44, base: '#5a4c48', shade: '#201a1c', black: 0.3 }, { areas: ['thumb'], z: 7, R: 50, base: '#5a4c48', shade: '#201a1c', black: 0.3 },
      { areas: ['cuff'], z: 6.5, R: 30, base: '#525a74', shade: '#16182a', black: 0.2, spec: 0.7 }, { areas: ['palm'], z: 6, R: 120, base: '#544642', shade: '#1c1718', black: 0.3, groove: 0.6 }, { areas: ['arm'], z: 5, R: 110, base: '#3c3e4c', shade: '#131420', black: 0.32 }] }, env.canvas);
    g.save(); g.filter = `blur(${1.6 * p.S}px)`; g.drawImage(r.canvas, 2380, 420, 900 * 0.92, 1250 * 0.92); g.restore();
    // the wire the fingers hold, in front of the knuckles
    g.save(); g.filter = `blur(${2 * p.S}px)`; g.strokeStyle = '#06060a'; g.lineWidth = 17; g.lineCap = 'round'; g.beginPath(); g.moveTo(2330, 720); g.lineTo(2520, 640); g.lineTo(2700, 610); g.lineTo(2880, 640); g.lineTo(3060, 730); g.stroke(); g.restore(); }
  atop(p, q => { q.fillStyle = vgrad(q, 0, 1500, [[0, 'rgba(4,4,8,0.35)'], [0.5, 'rgba(4,4,8,0)'], [1, 'rgba(4,4,8,0.5)']]); q.fillRect(0, 0, 3400, 1500); });
  done(env, p, 'prison_front', { hand: [2700, 800] }); }
