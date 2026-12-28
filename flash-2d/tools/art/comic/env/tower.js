// The Tower, as a lit solid: a lathe (spire, cone roof, saucer, bottle-shaped gold shaft) seen from below, and the two blue peaks.
//   npx electron tools/canvas.mjs tools/art/comic/env/tower.js day|ruin [draft]      -> tower_day / tower_ruin
//   ... tower.js above   -> a work sprite seen from above, used by above.js (city_above)
import { WORK, setup, done, featherTone, ramp, mix, hex, clamp, lerp, sstep, rng, noise2, fbm, hash2, brush, rule, INK, grain, spatter, poly, rgrad, css } from './kit.js';

const CX = 550, EYE = 2750, TILT = 0.34;
const PROF = [[40, 1.2], [200, 3], [300, 4.5], [300.01, 10], [316, 10], [316.01, 5.5], [430, 7], [430.01, 13], [452, 13], [452.01, 8], [540, 10], [560, 16], [640, 60], [720, 116], [800, 186], [806, 204], [822, 204], [826, 192], [880, 198], [900, 230], [960, 318], [1000, 350], [1010, 357], [1046, 357], [1056, 348], [1075, 300], [1100, 235], [1130, 170], [1165, 115], [1200, 84], [1204, 92], [1228, 92], [1232, 70], [1232.01, 64], [1500, 80], [1700, 104], [1800, 128], [1880, 160], [1960, 200], [2040, 228], [2200, 246], [2600, 262]];
const profile = v => { if (v <= PROF[0][0]) return 0; for (let i = 1; i < PROF.length; i++) if (v <= PROF[i][0]) { const a = PROF[i - 1], b = PROF[i]; return lerp(a[1], b[1], (v - a[0]) / (b[0] - a[0])); } return PROF.at(-1)[1]; };
// From above, how far each ring opens is worked out for the camera in above.js (2500 m up, looking 30 degrees down, The Tower 10 km off):
// edge-on at the spire, which is level with the eye, and opening slowly towards the ground, like the roofs around it.
let ABOVE = false; const tilt = v => { if (!ABOVE) return TILT * (EYE - v) / EYE; const drop = 2500 * clamp((v - 40) / 2560, 0, 1); return -drop / (10000 * Math.cos(Math.PI / 6) + drop * Math.sin(Math.PI / 6)); };
// peaks: tip, outer base, ridge base, inner knee, bottom centre (x from the axis)
const PK = { T: [150, 1830], O: [520, 2600], R: [262, 2600], K: [0, 2360], B: [0, 2600] };
const side = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);

const PAL = {
  day: { L: [-0.85, -0.3, 0.42], black: -0.02, rim: '#8fd0ff', light: [1.06, 1, 0.9], amber: '#ffd27a',
    steel: ['#d7deee', '#5d6c98'], roof: ['#93a9d6', '#34437a'], trim: ['#f4c24e', '#9a5a22'], cream: ['#fbeccb', '#b88d82'], pink: ['#f090a2', '#964468'], under: ['#cdb9b4', '#4a4470'], gold: ['#f6b93a', '#a65c1c'], glass: ['#27406f', '#0d1530'], peak: ['#6fa4ea', '#3562b4', '#1c2f6e'], peakDark: '#141c44' },
  ruin: { L: [-0.8, -0.2, 0.5], black: 0.24, rim: '#ff6a26', light: [1, 0.95, 0.96], amber: '#ff7a2a',
    steel: ['#777', '#333'], roof: ['#555', '#222'], trim: ['#5e4a30', '#2a1e18'], cream: ['#6f666e', '#2e2834'], pink: ['#633a46', '#2c1822'], under: ['#3a3440', '#1a1622'], gold: ['#6a5232', '#2e2018'], glass: ['#15161f', '#0a0a10'], peak: ['#35435f', '#212b46', '#101526'], peakDark: '#0a0d1e' },
};

export default async env => {
  ABOVE = env.args[0] === 'above'; const ruin = env.args[0] !== 'day' && !ABOVE, Y0 = ruin ? 200 : 0, p = setup(env, 1100, 2600 - Y0), pal = PAL[ruin ? 'ruin' : 'day'], k = p.S * 2, W = Math.round(1100 * k), Hh = Math.round((2600 - Y0) * k), N = W * Hh, R = rng(ruin ? 77 : 31);
  const Q = 4, NV = 2600 * Q + 8, rr = new Float32Array(NV), dr = new Float32Array(NV), ee = new Float32Array(NV); for (let i = 0; i < NV; i++) { rr[i] = profile(i / Q); ee[i] = tilt(i / Q); } for (let i = 0; i < NV; i++) { const a = Math.max(0, i - 6 * Q), b = Math.min(NV - 1, i + 6 * Q); dr[i] = (rr[b] - rr[a]) / ((b - a) / Q); if (Math.abs(rr[Math.min(NV - 1, i + 2)] - rr[Math.max(0, i - 2)]) > 3) dr[i] = Math.sign(dr[i]) * 9; }
  const nz1 = noise2(9), fb = fbm(21, 4), hs = hash2(5);
  // damage (ruin): the roof is gone, the saucer wall is bitten open, holes in the shaft
  const topCut = phi => 826 + 14 + 150 * Math.max(0, fb(phi * 1.7 + 7, 3) - 0.3) ** 1.2 * 2.2 + 26 * Math.max(0, nz1(phi * 9, 1) - 0.55) * -4;
  const holes = [{ phi: -0.5, v: 915, ru: 165, rv: 100 }, { phi: 0.62, v: 1036, ru: 70, rv: 44 }, { phi: -0.25, v: 1575, ru: 36, rv: 70 }, { phi: 0.25, v: 1985, ru: 60, rv: 50 }, { phi: -0.9, v: 2230, ru: 50, rv: 60 }];
  const gone = (phi, v, r) => { if (!ruin) return false; if (v < topCut(phi)) return true; for (const h of holes) { let d = phi - h.phi; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (Math.hypot(d * r / h.ru, (v - h.v) / h.rv) + (fb(phi * 7 + h.v, v * 0.016) - 0.5) * 1.1 < 1) return true; } return false; };

  // ---- rasterise: which surface each pixel shows ----
  const part = new Uint8Array(N), va = new Float32Array(N), sa = new Float32Array(N), zb = new Float32Array(N).fill(1e9), step = 0.42 / k;
  for (let v = ruin ? 826 : 40; v < 2600; v += step) { const li = Math.round(v * Q), r = rr[li], e = ee[li]; if (r < 0.4) continue; const x0 = Math.max(0, Math.ceil((CX - r) * k)), x1 = Math.min(W - 1, Math.floor((CX + r) * k));
    for (let px = x0; px <= x1; px++) { const x = px / k - CX, c = Math.sqrt(Math.max(0, r * r - x * x)), s = x / r, phi = Math.asin(clamp(s, -1, 1));
      if (!gone(phi, v, r)) { const y = Math.round((v - Y0 - e * c) * k); if (y >= 0 && y < Hh) { const i = y * W + px; if (-c < zb[i]) { zb[i] = -c; part[i] = 1; va[i] = v; sa[i] = s; } } }
      if (ruin && v < 2300 && !gone(Math.PI - phi, v, r)) { const y = Math.round((v - Y0 + e * c) * k); if (y >= 0 && y < Hh) { const i = y * W + px; if (c < zb[i]) { zb[i] = c; part[i] = 2; va[i] = v; sa[i] = s; } } } } }
  // peaks in front of the shaft: 3 left lit, 4 left dark, 5 right lit, 6 right dark
  for (let py = Math.floor((PK.T[1] - Y0) * k); py < Hh; py++) for (let px = 0; px < W; px++) { const x = px / k - CX, y = py / k + Y0, ax = Math.abs(x); if (side(PK.T, PK.O, ax, y) < 0 || (y < PK.K[1] && side(PK.T, PK.K, ax, y) > 0)) continue; const outer = side(PK.T, PK.R, ax, y) > 0 === false; const i = py * W + px; part[i] = x < 0 ? (side(PK.T, PK.R, ax, y) < 0 ? 3 : 4) : (side(PK.T, PK.R, ax, y) < 0 ? 6 : 5); va[i] = y; sa[i] = x; }

  // ---- colour ----
  const c2 = env.canvas(W, Hh), g = c2.getContext('2d', { willReadFrequently: true }), im = g.createImageData(W, Hh), D = im.data, tone = new Float32Array(N), black = new Uint8Array(N), own = new Uint8Array(N);
  const L = (l => { const m = Math.hypot(...l); return l.map(v => v / m); })(pal.L), Hv = (h => { const m = Math.hypot(...h); return h.map(v => v / m); })([L[0], L[1], L[2] + 1]), ink = hex(INK), rimC = hex(pal.rim), amber = hex(pal.amber), M = n => pal[n].map(hex), mats = Object.fromEntries(['steel', 'roof', 'trim', 'cream', 'pink', 'under', 'gold', 'glass', 'peak'].map(n => [n, M(n)])), white = [255, 255, 255], peakDark = hex(pal.peakDark);
  const fire = hex('#ff8f34'), ember = hex('#c8320c');
  for (let i = 0; i < N; i++) { const pt = part[i]; if (!pt) continue; const v = va[i], s = sa[i], px = i % W, py = (i / W) | 0, o = i * 4; let col;
    if (pt === 1) { const li = Math.round(v * Q), r = rr[li], d = dr[li], nzv = Math.sqrt(Math.max(0, 1 - s * s)), nl = Math.sqrt(1 + d * d), nx = s / nl, ny = -d / nl, nzz = nzv / nl, phi = Math.asin(clamp(s, -1, 1));
      let t = nx * L[0] + ny * L[1] + nzz * L[2] + (nz1(px / (11 * k), py / (11 * k)) - 0.5) * 0.07, m, gloss = 0, cast = false, win = 0, lamp = 0;
      if (v < 560) { m = mats.steel; gloss = 0.5; } else if (v < 800) { m = mats.roof; gloss = 0.7; } else if (v < 826) m = mats.trim;
      else if (v < 1056) { m = mats.cream; if ((v > 902 && v < 932) || (v > 962 && v < 990)) m = mats.pink; const strip = (v > 838 && v < 868) ? 72 : (v > 1017 && v < 1043) ? 132 : 0; if (strip) { const u = phi / (2 * Math.PI) * strip, fu = u - Math.floor(u); if (fu > 0.14) win = 1 + Math.floor(u) + 1000; } }
      else if (v < 1200) { m = mats.under; t = -0.62 * s - 1.0 * (v - 1056) / 144 + 0.5 + (nz1(px / (16 * k), py / (16 * k)) - 0.5) * 0.12; const u = phi / (2 * Math.PI) * 44, fu = u - Math.floor(u), ring = Math.abs(v - 1081); if (Math.hypot((fu - 0.5) * 2 * Math.PI * r / 44, ring) < 5.5) lamp = 1; }
      else if (v < 1232) m = mats.trim;
      else { m = mats.gold; gloss = 0.85; const row = (v - 1240) / 13, j = Math.floor(row), fv = row - j, grp = Math.floor(j / 11), nW = Math.round(2 * Math.PI * rr[Math.round(Math.min(2599, 1240 + grp * 143 + 70) * Q)] / 9.5), u = phi / (2 * Math.PI) * nW, fu = u - Math.floor(u); if (row > 0 && j % 11 < 9 && fv > 0.22 && fv < 0.78 && fu > 0.2 && fu < 0.74 && hs(Math.floor(u) + 500, j) > 0.12) win = 2000 + Math.floor(u) * 131 + j; if (v < 1494 + 52 * s - 30 * nzv) cast = true; }
      if (ruin) { const up = sstep(1120, 800, v) * sstep(0.2, -0.9, ny - 0.25); t += 0; var glowTop = up; } else glowTop = 0;
      tone[i] = t; own[i] = 1;
      const base = m[0], shade = m[1], deep = mix(shade, ink, 0.5);
      col = ramp(t, base, shade, deep, white, 0.36, ruin ? 0.1 : 0.42); if (t > 0.36) col = [col[0] * pal.light[0], col[1] * pal.light[1], col[2] * pal.light[2]];
      if (gloss && !cast) { const sp = Math.max(0, nx * Hv[0] + ny * Hv[1] + nzz * Hv[2]) ** 16; if (sp > 0.84) col = mix(col, white, gloss * (ruin ? 0.25 : 0.9)); else col = mix(col, white, sstep(0.4, 0.84, sp) * 0.22 * gloss); }
      if (cast) col = mix(deep, ink, t < 0.3 ? 1 : 0.25);
      const isBlack = t < pal.black; if (isBlack && !cast) { col = ink; black[i] = 1; }
            if (win) { const h = hs(win, 7); if (win < 2000) { const gl = mats.glass; col = t < pal.black ? (h > (ruin ? 0.93 : 0.45) ? mix(amber, white, ruin ? 0 : 0.25) : mix(ink, gl[0], 0.3)) : (ruin ? gl[1] : mix(gl[0], h > 0.55 ? [150, 200, 255] : gl[1], h > 0.55 ? 0.75 : 0.5 * h)); }
        else if (isBlack || cast) { if (h > (ruin ? 0.975 : 0.8)) col = mix(amber, white, ruin ? 0 : 0.2 + 0.3 * hs(win, 9)); }
        else col = mix(col, ruin ? ink : [52, 30, 34], ruin ? (h > 0.5 ? 0.9 : 0.35) : 0.78); }
      if (lamp) col = ruin ? mix(ink, ember, hs(Math.floor(phi * 7), 3) > 0.7 ? 0.9 : 0.1) : [255, 244, 210];
      if (glowTop > 0.02 && !win) { const q = glowTop > 0.62 ? 0.75 : glowTop > 0.3 ? 0.42 : 0.16; col = mix(col, fire, q * (isBlack ? 0.6 : 1)); if (glowTop > 0.3) black[i] = 0; }
      // edge light on the side away from the key light
      const rw = 9 * (0.7 + 0.6 * nz1(v / 40, 3)) + (r > 150 ? 5 : 0); if (r > 14 && s > 0 && (1 - s) * r < rw && (1 - s) * r > 1.6) { col = mix(rimC, white, 0.15); black[i] = 0; }
    } else if (pt === 2) { // inside of the far wall, lit by the fire in the crown
      const phi = Math.asin(clamp(s, -1, 1)), gl = sstep(1180, 820, v) * (0.75 + 0.5 * nz1(px / (30 * k), py / (30 * k))), q = v > 1232 ? 0.1 : gl > 0.72 ? 1 : gl > 0.45 ? 0.62 : gl > 0.2 ? 0.3 : 0.1; col = mix(mix(ink, ember, q), [255, 190, 90], q > 0.9 ? 0.6 : q > 0.5 ? 0.2 : 0);
      const fl = (v - 830) / 46, ff = fl - Math.floor(fl), cu = phi * 9 / Math.PI, cf = cu - Math.floor(cu); if (ff < 0.16 || cf < 0.09) col = mix(col, ink, 0.86); own[i] = 2; tone[i] = 1;
      for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [4, 3], [-4, 3]]) { const j = i + Math.round(dx * k) + Math.round(dy * k) * W; if (j > 0 && j < N && part[j] === 1) { col = ink; break; } }
    } else { // peaks: plated faces in rows that fall away from the ridge, tiers every 15 rows, fins every 7 columns
      const x = s, ax = Math.abs(x), y = v, h = (y - PK.T[1]) / 770, xr = lerp(PK.T[0], PK.R[0], h), du = ax - xr, slope = 0.17 * (1 - 0.6 * h), w = y + slope * Math.abs(du), row = w / 12, j = Math.floor(row), fr = row - j, cu = Math.abs(du) / 9.5, ci = Math.floor(cu), fc = cu - ci, lit = pt === 3 || pt === 5, hsh = hs(ci + pt * 97, j), tier = j % 15, fin = ci % 7 === 3, rowLit = hs(j, pt * 13) , blk = hs(Math.floor(ci / 5) + 40, Math.floor(j / 4) + pt);
      own[i] = pt; const pk = mats.peak; let t = lit ? 0.7 - 0.5 * h + (nz1(px / (14 * k), py / (14 * k)) - 0.5) * 0.1 + (pt === 5 ? -0.08 : 0.05) - 0.12 * sstep(0, 220, Math.abs(du)) : -0.5; tone[i] = t;
      if (lit) { col = mix(pk[1], pk[0], sstep(0.2, 0.62, t)); if (t > 0.5 && !ruin) col = mix(col, [255, 240, 205], 0.22); if (!ruin) col = mix(col, [255, 236, 190], sstep(0.5, 0.8, t) * 0.25);
        const sh0 = pt === 5 ? 2330 - 0.95 * x : 2640 + 0.42 * x, shadowed = y > sh0; if (shadowed) col = mix(pk[2], ink, 0.3 + 0.35 * sstep(0, 260, y - sh0));
        if (tier === 0) col = mix(col, ink, fr < 0.75 ? 0.85 : 0.3); else if (tier === 14 && fr > 0.5 && !shadowed) col = mix(col, white, ruin ? 0.1 : 0.5);
        else if (fr < 0.12) col = mix(col, pk[2], shadowed ? 0.3 : 0.55); else if (fin) col = mix(col, fc < 0.3 ? ink : pk[2], fc < 0.3 ? 0.7 : 0.45);
        else if (fr > 0.36 && fr < 0.8 && fc > 0.22 && fc < 0.72 && hsh > 0.25) col = shadowed ? (hsh > 0.93 && !ruin ? amber : mix(col, ink, 0.4)) : mix(col, blk > 0.8 && !ruin ? [190, 225, 255] : mix(pk[2], ink, 0.4), ruin ? 0.9 : 0.82);
        if (Math.abs(du) < 5 && !shadowed) col = mix(col, white, ruin ? 0.12 : 0.6);
      } else { const edge = pt === 6 ? side(PK.T, PK.O, ax, y) / 792 : 99; col = mix(ink, peakDark, 0.3 + 0.6 * sstep(0.15, 1, h) * sstep(90, 0, Math.abs(du) - 150 * h)); if (tier === 0 || fr < 0.1) col = mix(col, ink, 0.7);
        else if (!fin && fr > 0.36 && fr < 0.8 && fc > 0.22 && fc < 0.72 && hsh > (ruin ? 0.985 : rowLit > 0.75 ? 0.55 : blk > 0.7 ? 0.7 : 0.965)) col = mix(amber, white, ruin ? 0 : 0.15 + 0.3 * hs(ci, j + 9));
        if (edge < 11 * (0.6 + 0.8 * nz1(y / 50, 8)) && edge > 1.5) col = mix(rimC, white, 0.12); }
    }
    D[o] = clamp(col[0], 0, 255); D[o + 1] = clamp(col[1], 0, 255); D[o + 2] = clamp(col[2], 0, 255); D[o + 3] = 255; }
  g.putImageData(im, 0, 0);
  featherTone(g, W, Hh, tone, own, black, k, R, { step: 4.6, len: 1.25, ok: f => f === 1, dir: (i, x, y, gx) => { const s = sa[i], e = ee[Math.round(va[i] * Q)], sg = gx < 0 ? -1 : 1, dy = sg * e * s / Math.sqrt(Math.max(0.05, 1 - s * s)), l = Math.hypot(1, dy); return [sg / l, dy / l]; } });

  // ---- ink ----
  g.save(); g.scale(k, k); g.translate(CX, -Y0); g.fillStyle = INK; g.lineCap = g.lineJoin = 'round';
  const at = (v, s) => { const li = Math.round(clamp(v, 0, 2600) * Q), r = rr[li]; return [r * s, v - ee[li] * r * Math.sqrt(Math.max(0, 1 - s * s))]; }, vTop = ruin ? 826 : 40;
  const hid = q => { const X = Math.round((q[0] + CX) * k), Y = Math.round((q[1] - Y0) * k); return X >= 0 && Y >= 0 && X < W && Y < Hh && part[Y * W + X] > 2; };
  const arc = (v, s0, s1, w, n = 56) => { let P = [], ws = []; const flush = () => { if (P.length > 2) brush(g, P, ws); P = []; ws = []; }; for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), li = Math.round(v * Q); if (gone(Math.asin(s), v, rr[li]) || hid(at(v, s))) { flush(); continue; } P.push(at(v, s)); ws.push(w * (0.75 + 0.7 * sstep(-0.3, 0.8, s)) * (0.85 + 0.3 * nz1(i / 6, v))); } flush(); };
  const seam = (phi, v0, v1, w) => { let P = [], ws = []; const s = Math.sin(phi), flush = () => { if (P.length > 2) brush(g, P, ws); P = []; ws = []; }; for (let v = v0; v <= v1; v += 6) { if (gone(phi, v, rr[Math.round(v * Q)]) || hid(at(v, s))) { flush(); continue; } P.push(at(v, s)); ws.push(w * (0.8 + 0.4 * nz1(v / 60, phi * 5))); } flush(); };
  for (const [v, w] of [[300, 1.6], [316, 1.6], [430, 1.8], [452, 1.8], [560, 2.2], [640, 1.3], [720, 1.3], [800, 3], [806, 2], [822, 2.2], [826, 2.6], [838, 1.4], [868, 1.4], [880, 2.2], [902, 1.6], [932, 1.6], [962, 1.6], [990, 1.6], [1000, 2.4], [1010, 2.2], [1017, 1.4], [1043, 1.4], [1050, 2.6], [1056, 3.4], [1100, 1.4], [1150, 1.4], [1200, 3], [1204, 2], [1228, 2.4], [1232, 3]]) if (v >= vTop) arc(v, -0.999, 0.999, w);
  for (let j = 0; j < 9; j++) { const v = 1240 + (j * 11 + 9.6) * 13; arc(v, -0.999, 0.999, 2); arc(v + 13, -0.999, 0.999, 1.5); }
  if (!ruin) for (let a = -7; a <= 7; a++) seam(a * Math.PI / 16 + 0.07, 566, 800, 1.5);
  for (let a = -15; a <= 15; a++) seam(a * Math.PI / 32 + 0.04, 1060, 1198, a % 2 ? 1.1 : 1.7);
  for (let a = -5; a <= 5; a++) { seam(a * Math.PI / 11 + 0.1, 1236, 2600, 2.2); seam(a * Math.PI / 11 + 0.1 + 0.035 / 1, 1236, 2600, 1); }
  for (let a = -9; a <= 9; a++) seam(a * Math.PI / 20 + 0.02, 884, 998, 1.1);
  // silhouette, heavier on the shadow side
  for (const sgn of [-1, 1]) { let P = [], ws = []; const flush = () => { if (P.length > 2) brush(g, P, ws); P = []; ws = []; }; for (let v = vTop; v <= 2600; v += 2) { const r = rr[Math.round(v * Q)]; if (gone(sgn * Math.PI / 2, v, r) || (v > 1840 && r > lerp(PK.T[0], PK.K[0], (v - PK.T[1]) / 530) - 0)) { flush(); continue; } P.push([sgn * r, v]); ws.push((sgn > 0 ? 4.6 : 2.8) * (0.85 + 0.3 * nz1(v / 50, sgn))); } flush(); }
  // peaks
  for (const sgn of [-1, 1]) { const q = pt => [pt[0] * sgn, pt[1]], ln = (a, b, w0, w1) => rule(g, q(a), q(b), w0, w1, INK); ln(PK.T, PK.O, 3, sgn > 0 ? 7 : 4.5); ln(PK.T, PK.R, 2, 3.4); ln(PK.T, PK.K, 3, 5); ln(PK.K, PK.B, 5, 6);
    // hatching rising out of the dark at the base of the lit faces, and along the ridge
    const lit0 = sgn < 0 ? PK.O : PK.B, lit1 = PK.R; for (let i = 0; i < 46; i++) { const t = (i + R() * 0.5) / 46, x = lerp(lit0[0], lit1[0], t) * sgn, l = (60 + 190 * nz1(i / 7, sgn + 3) ** 1.5) * (ruin ? 1.6 : 1); const dx = (PK.T[0] * sgn - x) / 770; rule(g, [x, 2600], [x + dx * l, 2600 - l], 4.2, 0.3); }
    for (let i = 0; i < 90; i++) { const t = 0.03 + 0.95 * i / 90, a = [lerp(PK.T[0], PK.R[0], t) * sgn, lerp(PK.T[1], PK.R[1], t)], l = (8 + 46 * nz1(i / 9, sgn * 5 + 9) ** 2) * (0.3 + t), d = sgn < 0 ? -1 : -1; rule(g, a, [a[0] - l, a[1] + l * 0.17], 2.6, 0.2); } }
  // dark at the foot of the shaft, between the peaks
  for (let i = 0; i < 60; i++) { const x = (R() - 0.5) * 2 * 70, y = 2360 - Math.abs(x) * 2.2; rule(g, [x * 0.6, 2362], [x, y - 40 - 120 * R()], 3.5, 0.3); }
  if (ruin) {
    // cracks and scars
    const crack = (x, y, a, len, w) => { let P = [[x, y]], ws = [w]; for (let i = 0; i < len / 14; i++) { a += (R() - 0.5) * 1.3; x += Math.cos(a) * 14; y += Math.sin(a) * 14; P.push([x, y]); ws.push(w * (1 - i / (len / 14)) + 0.4); if (R() < 0.16 && w > 1.6) crack(x, y, a + (R() < 0.5 ? 0.9 : -0.9), len * 0.4, w * 0.6); } brush(g, P, ws); };
    g.globalCompositeOperation = 'source-atop';
    for (const h of holes) { const r = rr[Math.round(h.v * Q)], [x, y] = at(h.v, Math.sin(h.phi)); for (let i = 0; i < 7; i++) { const a = R() * 6.28; crack(x + Math.cos(a) * h.ru * 0.8 * Math.cos(h.phi), y + Math.sin(a) * h.rv * 0.8, a, 60 + 160 * R(), 4); }
      // soot rising from the wound
      for (let i = 0; i < 14; i++) { const bx = x + (R() - 0.5) * h.ru * 1.5, by = y - h.rv * (0.6 + R()), rad = 30 + 70 * R(); g.fillStyle = rgrad(g, bx, by, rad, [[0, 'rgba(8,7,12,0.5)'], [1, 'rgba(8,7,12,0)']]); g.fillRect(bx - rad, by - rad, rad * 2, rad * 2); } g.fillStyle = INK; }
    for (let i = 0; i < 16; i++) { const y = 1260 + R() * 1300, x = (R() - 0.5) * 2 * (y > 1850 ? 480 * (y - 1830) / 770 : rr[Math.round(y * Q)] * 0.8); crack(x, y, R() * 6.28, 50 + 150 * R(), 2.5 + 2 * R()); }
    g.globalCompositeOperation = 'source-over';
  } else {
    // beacon and small masts
    for (const [s, hgt] of [[-0.8, 46], [-0.3, 30], [0.45, 60], [0.86, 36]]) { const [x, y] = at(1010, s); rule(g, [x, y], [x, y - hgt], 2.2, 0.8, INK); }
    g.fillStyle = rgrad(g, 0, 44, 26, [[0, 'rgba(255,90,60,0.95)'], [0.25, 'rgba(255,70,50,0.5)'], [1, 'rgba(255,60,40,0)']]); g.fillRect(-30, 14, 60, 60);
  }
  g.restore();
  // fire light on the crown and ash on the lower body (ruin), or warm sun and a cool foot (day); all kept inside the silhouette
  g.save(); g.scale(k, k); g.translate(CX, -Y0); g.globalCompositeOperation = 'source-atop';
  if (ruin) { g.fillStyle = rgrad(g, 0, 800, 520, [[0, 'rgba(255,120,40,0.42)'], [0.5, 'rgba(255,80,20,0.14)'], [1, 'rgba(255,80,20,0)']]); g.globalCompositeOperation = 'lighter'; g.globalCompositeOperation = 'source-atop'; g.fillRect(-550, 280, 1100, 1100); const gr = g.createLinearGradient(0, 1900, 0, 2600); gr.addColorStop(0, 'rgba(10,8,14,0)'); gr.addColorStop(1, 'rgba(10,8,14,0.55)'); g.fillStyle = gr; g.fillRect(-550, 1900, 1100, 700); }
  else { const gr = g.createLinearGradient(0, 2100, 0, 2600); gr.addColorStop(0, 'rgba(30,20,60,0)'); gr.addColorStop(1, 'rgba(30,20,60,0.4)'); g.fillStyle = gr; g.fillRect(-550, 2100, 1100, 500); }
  g.restore();
  if (ruin) { // girders left standing in the broken crown: rooted on the wall top, black against the fire, one edge lit
    g.save(); g.scale(k, k); g.translate(CX, -Y0);
    for (let i = 0; i < 17; i++) { const x = -185 + 370 * (i + R() * 0.7) / 17, X = Math.round((x + CX) * k); let Y = 0; while (Y < Hh && !part[Y * W + X]) Y++; if (Y >= Hh) continue; const y = Y / k + Y0 + 8, hgt = 40 + 150 * R() ** 1.6, lean = (R() - 0.5) * 0.36, w = 6 + 5 * R(), top = [x + lean * hgt, y - hgt];
      rule(g, [x, y], top, w, w * 0.55, INK); rule(g, [x + w * 0.32, y], [top[0] + w * 0.2, top[1]], 1.6, 1, '#ff7a2c'); if (R() < 0.55) { const q = 0.35 + 0.5 * R(), a = [x + lean * hgt * q, y - hgt * q], b = [a[0] + (R() < 0.5 ? -1 : 1) * (30 + 60 * R()), a[1] + 14 - 40 * R()]; rule(g, a, b, w * 0.6, w * 0.35, INK); } }
    g.restore(); }
  const o = p.c.getContext('2d'); o.setTransform(1, 0, 0, 1, 0, 0); o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.drawImage(c2, 0, 0, p.c.width, p.c.height); grain(p, 0.05, 4);
  if (ABOVE) { env.fs.mkdirSync(WORK, { recursive: true }); env.save(p.c, WORK + '/tower_above.png'); env.log('tower_above (work sprite for city_above)'); return; }
  done(env, p, ruin ? 'tower_ruin' : 'tower_day', { crown: [CX, Math.round(826 - Y0 - tilt(826) * 192), 396] });
};
