/* Scrolling backdrops: a far layer with the sky, and a nearer layer in front of it. */
'use strict';
const { S, tile, BLACK } = require('./forge');
const { rng } = require('./effects');
const { Strip, rect, flat, sky, ridge, mass, cloud, stars, windows, box3, seg, SW, SH, mod } = require('./scenery');
const { cos, sin, round, hypot, abs, atan2, min, max, PI, floor } = Math;
const K = BLACK, W = 0x30, none = { line: null };
const lit = (a, b, c, lo = -0.05, hi = 0.7, tex) => ({ tones: [a, b, c], at: [lo, hi], tex });
const B = {};

/* ---------- 1. HARBOUR: a bright working morning ---------- */
B.harbor = () => {
  const f = new Strip(), r = rng(5);
  sky(f, [[0, 0x11], [44, 0x21], [96, 0x31]]);
  for (const [x, y, s, q] of [[74, 60, 1.1, 3], [236, 44, 0.8, 9], [330, 78, 0.7, 4], [446, 58, 1.2, 12]]) cloud(f, x, y, s, [0x31, W, W], q);
  mass(f, ridge(8, 132, [[2, 5], [3, 4], [7, 2]]), [0x1C, 0x2C], { bottom: 142, lit: 3 });
  rect(f, 0, 142, SW, SH - 142, (x, y) => y === 0 ? W : 0x11);
  for (let y = 145; y < SH; y += 2 + ((y - 142) >> 3)) for (let k = 0; k < 15; k++) { const x = floor(r() * SW), l = 3 + ((y - 142) >> 3) + floor(r() * 7); rect(f, x, y, l, 1, r() < 0.3 ? W : r() < 0.6 ? 0x21 : 0x01); }
  /* lighthouse on its rock */
  f.part(S.I(S.ell(392, 144, 27, 11), (x, y) => y - 146), lit(0x0C, 0x1C, 0x2C), { R: 6, line: null });
  f.part(S.poly([[386, 136], [388.5, 96], [396.5, 96], [399, 136]]), lit(0x10, W, W, 0.1), { R: 5, line: 0x0C });
  for (const y of [104, 116, 128]) rect(f, 388 - floor((y - 96) / 16), y, 9 + floor((y - 96) / 9), 5, (i) => i < 3 ? 0x05 : 0x15);
  rect(f, 387, 88, 11, 8, (i, j) => i === 0 || i === 10 || j === 0 || j === 7 ? 0x0C : 0x38); f.part(S.poly([[385, 88], [392.5, 81], [400, 88]]), flat(0x15), { line: 0x0C });
  /* freighter on the horizon */
  f.part(S.poly([[128, 134], [204, 134], [197, 146], [134, 146]]), lit(0x01, 0x02, 0x12, -0.4, 0.8), { R: 4, line: 0x01 });
  ['0C1C', '1727', '0010', '1C2C', '0414'].forEach((c, i) => { rect(f, 146 + i * 10, 127, 9, 7, (x, y) => y === 0 ? parseInt(c.slice(2), 16) : parseInt(c.slice(0, 2), 16)); if (i % 2) rect(f, 146 + i * 10, 120, 9, 7, (x, y) => y === 0 ? 0x27 : 0x17); });
  rect(f, 132, 116, 11, 18, (x, y) => x === 0 || y === 0 ? W : y % 6 === 4 && x % 3 ? 0x01 : 0x10);
  for (const [x, s] of [[280, 1], [314, 0.7], [40, 0.8]]) { f.part(S.poly([[x, 143 - 20 * s], [x, 141], [x + 12 * s, 141]]), flat(W), { line: null }); f.part(S.poly([[x - 2, 143 - 16 * s], [x - 2, 141], [x - 9 * s, 141]]), flat(0x31), { line: null }); rect(f, x - 9 * s, 142, 20 * s, 2, 0x07); }
  return f;
};
B.harbor2 = () => {
  const f = new Strip(), D = 0x0C, M = 0x1C, L = 0x2C;
  const truss = (x0, y0, x1, y1, w) => { const n = hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / n, uy = (y1 - y0) / n, px = -uy * w, py = ux * w; for (let k = 0; k * w * 2 < n; k++) { const a = k * w * 2, b = min(n, a + w * 2), s = k % 2; f.line(round(x0 + ux * a + px * s), round(y0 + uy * a + py * s), round(x0 + ux * b + px * (1 - s)), round(y0 + uy * b + py * (1 - s)), D); } seg(f, x0, y0, x1, y1, 2, D); seg(f, x0 + px, y0 + py, x1 + px, y1 + py, 2, M); };
  const crane = x => {
    for (const dx of [-24, 18]) { rect(f, x + dx, 84, 7, 124, (i) => i === 0 || i === 6 ? D : i === 5 ? L : M); }
    truss(x - 18, 150, x + 18, 112, 5); truss(x - 18, 112, x + 18, 150, 5); rect(f, x - 28, 150, 58, 5, (i, j) => j === 0 ? L : D);
    truss(x - 62, 84, x + 74, 84, 8); seg(f, x - 5, 46, x - 60, 84, 1, D); seg(f, x - 5, 46, x + 70, 84, 1, D); seg(f, x - 5, 46, x - 24, 84, 3, D); seg(f, x - 5, 46, x + 20, 84, 3, D);
    rect(f, x - 14, 92, 20, 13, (i, j) => i === 0 || j === 0 || i === 19 || j === 12 ? D : j < 6 && i > 9 ? L : M);
    f.line(x + 50, 92, x + 50, 126, D); f.line(x + 58, 92, x + 58, 126, D); box3(f, x + 40, 126, 28, 12, [0x07, 0x17, 0x27], D);
  };
  crane(96); crane(366);
  const shed = (x, w, h, n) => { rect(f, x, SH - h, w, h, (i, j) => i === 0 || i === w - 1 ? D : i % 8 === 0 ? D : M); for (let k = 0; k < n; k++) { const q = w / n; f.part(S.poly([[x + k * q, SH - h], [x + k * q + q * 0.3, SH - h - 11], [x + (k + 1) * q, SH - h]]), lit(M, L, L, 0.2), { R: 4, line: D }); } for (let i = 0; i < n * 2; i++) rect(f, x + 7 + i * (w - 10) / (n * 2), SH - h + 8, 8, 6, (a, b) => a === 0 || b === 0 ? D : 0x3C); rect(f, x, SH - h, w, 2, D); };
  shed(150, 116, 52, 4); shed(430, 88, 44, 3);
  const box = (x, y, c) => { rect(f, x, y, 34, 14, (i, j) => i === 0 || j === 0 || i === 33 || j === 13 ? D : i % 4 === 2 ? c[0] : c[1]); };
  const cs = [[0x0C, 0x1C], [0x00, 0x10], [0x07, 0x17]], r = rng(77);
  for (const x of [0, 35, 128, 268, 303, 338, 398, 476]) for (let k = 0; k < 1 + floor(r() * 3); k++) box(x, SH - 14 * (k + 1), cs[floor(r() * 3)]);
  rect(f, 0, SH - 6, SW, 6, (x, y) => y === 0 ? L : D);
  return f;
};

/* ---------- 2. SWAMP: teal murk and drowned trees ---------- */
const deadTree = (f, x, base, h, w, mat, seed, o = {}) => {
  const r = rng(seed), pts = []; let px = x, a = -PI / 2;
  for (let i = 0; i <= 6; i++) { pts.push([px, base - h * i / 6, w * (1 - i * 0.12) * (i === 0 ? 1.7 : 1)]); px += (r() - 0.5) * w * 1.1; }
  const arms = [S.chain(pts)];
  for (let i = 2; i < 6; i++) { const s = i % 2 ? 1 : -1, [ax, ay, aw] = pts[i], l = h * (0.16 + r() * 0.14); arms.push(S.chain([[ax, ay, aw * 0.5], [ax + s * l * 0.6, ay - l * 0.35, aw * 0.34], [ax + s * l, ay - l * (0.3 + r() * 0.5), aw * 0.16]])); }
  for (const s of [-1, 1]) arms.push(S.chain([[x, base - h * 0.08, w], [x + s * w * 1.8, base - 3, w * 0.45], [x + s * w * 2.8, base + 2, w * 0.3]]));
  f.part(S.U(...arms), mat, { R: w * 1.1, line: o.line === undefined ? null : o.line });
  return pts;
};
/* Moss grows from the underside of whatever limbs are already drawn. */
function hangMoss(f, y0, y1, cs, seed, is = () => true) {
  const r = rng(seed), src = f.px.slice(), at = (x, y) => src[y * f.w + mod(x, f.w)], solid = c => c === cs[0] || c === cs[1] || c === K;
  const patch = Array.from({ length: f.w }, (_, x) => sin(x / 9.3 + seed) + sin(x / 23 + seed * 2));
  for (let x = 0; x < f.w; x++) {
    if (patch[x] < 0.1) { r(); continue; }
    for (let y = y0; y < y1; y++) {
      if (!(at(x, y) >= 0 && solid(at(x, y)) && !solid(at(x, y + 1)))) continue;
      let clear = true; for (let j = 2; j < 26; j++) if (y + j < f.h && solid(at(x, y + j))) clear = false;
      if (!clear) continue;
      const l = 4 + patch[x] * 6 + r() * 6; for (let j = 1; j < l; j++) if (j < l * 0.55 || (x + j) % 2) f.put(x, y + j, cs[(x >> 1) & 1]);
      break;
    }
  }
}
B.swamp = () => {
  const f = new Strip(), r = rng(3);
  sky(f, [[0, 0x0C], [58, 0x1C], [122, 0x2C]]);
  f.part(S.circle(372, 84, 25), flat(0x3C), none);
  for (const y of [78, 88, 96, 103]) rect(f, 340 + (y % 7), y, 62, y > 95 ? 3 : 2, 0x2C);
  for (const [x, h, w, s] of [[30, 118, 4, 2], [92, 136, 5, 5], [158, 110, 4, 8], [214, 140, 5, 13], [282, 120, 4, 21], [330, 100, 3, 34], [426, 132, 5, 55], [488, 114, 4, 89]]) { deadTree(f, x, 172, h, w, flat(0x0C), s); }
  hangMoss(f, 60, 140, [0x0C, 0x0C], 5, () => true);
  mass(f, ridge(4, 164, [[3, 4], [5, 3], [11, 2]]), [0x0C, 0x0C], { lit: 0 });
  for (let y = 170; y < SH; y += 5) for (let k = 0; k < 11; k++) rect(f, floor(r() * SW), y, 8 + floor(r() * 26), 1, r() < 0.4 ? 0x2C : 0x1C);
  return f;
};
B.swamp2 = () => {
  const f = new Strip(), r = rng(17), bark = lit(K, 0x0B, 0x0A, -0.05, 0.66, tile(['+.-.', '+.-.', '.+.-', '.+.-', '+-..'], 0.26));
  for (const [x, w, s] of [[62, 15, 4], [226, 19, 9], [414, 16, 23]]) {
    deadTree(f, x, SH + 2, 226, w, bark, s, { line: K });
  }
  hangMoss(f, 52, 150, [0x0A, 0x0B], 7);
  /* canopy */
  for (let x = 0; x < SW; x += 15) { const y = 20 + 9 * sin(x / SW * 2 * PI * 4) + r() * 7; f.part(S.U(S.circle(x, y, 14 + r() * 6), S.rect ? S.rect : S.box(x - 12, -20, x + 12, y)), lit(K, 0x0B, 0x0A, 0.05, 0.92, tile(['+..-', '..+.', '-..+', '.+-.'], 0.34)), { R: 11, line: null }); }
  for (const x of [22, 118, 150, 178, 286, 318, 352, 470]) { const l = 28 + r() * 46; for (let j = 0; j < l; j++) { const X = x + round(2 * sin(j / 11 + x)); f.put(X, 26 + j, 0x0A); if (j % 7 === 3) { f.put(X + 1, 26 + j, 0x1A); f.put(X - 1, 27 + j, 0x0B); f.put(X + 2, 27 + j, 0x0A); } } }
  /* ferns along the bank */
  for (let x = 0; x < SW; x += 9) { const h = 12 + r() * 14; for (let k = -3; k <= 3; k++) { const c = [0x0B, 0x0A, 0x0B, 0x1B, 0x0A, 0x0B, 0x0A][k + 3]; for (let j = 0; j < h; j++) f.put(x + round(k * j * 0.2 * (1 + j / h)), SH - 1 - j, c); } }
  return f;
};

/* ---------- 3. CANYON: mesas, hoodoos and old bones ---------- */
const mesa = (f, x, w, top, base, [d, m, l], seed) => {
  const r = rng(seed), jag = Array.from({ length: 64 }, () => r());
  for (let y = top; y < base; y++) {
    const t = (y - top) / (base - top), ledge = floor(t * 4) * 3 + (t > 0.62 ? (t - 0.62) * 60 : 0), a = x - w / 2 - ledge - jag[(y >> 2) % 64] * 3, b = x + w / 2 + ledge + jag[((y >> 2) + 20) % 64] * 3;
    for (let q = round(a); q < b; q++) { const u = (q - a) / (b - a), g = jag[(q >> 1) & 63]; f.put(q, y, y === top ? l : (y - top) % 13 === 12 ? d : u > 0.8 - g * 0.12 ? l : u < 0.24 + g * 0.16 ? d : g > 0.86 ? d : m); }
  }
};
B.canyon = () => {
  const f = new Strip();
  sky(f, [[0, 0x27], [40, 0x37], [104, 0x38]]);
  f.part(S.circle(118, 84, 19), flat(W), none);
  for (const [x, y, w] of [[60, 52, 70], [210, 40, 90], [300, 66, 54], [430, 48, 80]]) for (let k = 0; k < 4; k++) rect(f, x + k * 9 - (k % 2) * 6, y + k * 2, w - k * 16, 1 + (k === 1), 0x38);
  for (const [x, w, t, s] of [[20, 60, 122, 2], [150, 44, 132, 4], [262, 84, 116, 6], [368, 40, 128, 8], [452, 56, 120, 9]]) mesa(f, x, w, t, 186, [0x26, 0x36, 0x37], s);
  mass(f, ridge(6, 178, [[2, 4], [5, 3]]), [0x26, 0x36], { lit: 3 });
  for (const [x, w, t, s] of [[88, 40, 126, 12], [318, 52, 112, 14], [506, 34, 134, 15]]) mesa(f, x, w, t, SH, [0x17, 0x27, 0x37], s);
  mass(f, ridge(9, 194, [[3, 3], [7, 2]]), [0x17, 0x27], { lit: 3 });
  return f;
};
B.canyon2 = () => {
  const f = new Strip(), rock = lit(0x07, 0x07, 0x17, -0.2, 0.5, (x, y) => (mod(y, 11) === 0 ? -0.7 : 0) + tile(['+..-.', '..+..', '-...+'], 0.16)(x, y));
  /* a great natural arch */
  f.part(S.sub(S.U(S.poly([[40, 214], [48, 92], [66, 70], [150, 62], [186, 76], [200, 104], [208, 214]]), S.ell(120, 72, 74, 14)), S.U(S.ell(124, 150, 48, 52), S.box(76, 150, 172, 230))), rock, { R: 16, line: 0x07 });
  /* low tumbled rocks only: anything pillar-shaped back here looks like something you can break */
  for (const [x, h, w] of [[254, 20, 26], [276, 13, 18], [490, 24, 30], [508, 14, 18]]) f.part(S.ell(x, SH + 2, w, h), rock, { R: 12, line: 0x07 });
  /* ribs of something enormous */
  const bone = lit(0x17, 0x27, 0x37, 0, 0.7);
  for (let i = 0; i < 6; i++) { const x = 318 + i * 21, h = 46 + 20 * sin((i + 1) / 7 * PI); f.part(S.chain([[x, SH + 4, 3.4], [x - 9, SH - h * 0.45, 3.2], [x - 4, SH - h * 0.85, 2.8], [x + 9, SH - h, 1.4]]), bone, { R: 3, line: 0x07 }); }
  f.part(S.SU(3, S.ell(462, SH - 9, 17, 11), S.ell(446, SH - 6, 9, 7)), bone, { R: 8, line: 0x07 }); f.part(S.ell(462, SH - 12, 4.4, 4), flat(K), none); f.part(S.ell(447, SH - 8, 1.6, 1.2), flat(K), none); for (let i = 0; i < 6; i++) f.line(440 + i * 4, SH - 3, 440 + i * 4, SH, K);
  for (const [x, h] of [[226, 38], [298, 30], [14, 44]]) { const c = lit(0x0B, 0x1B, 0x2B, 0, 0.75, (a) => a % 3 === 0 ? -0.4 : 0); f.part(S.U(S.cap(x, SH + 4, 5, x, SH - h, 4.4), S.chain([[x, SH - h * 0.4, 3], [x + 11, SH - h * 0.42, 3], [x + 11, SH - h * 0.75, 2.6]]), S.chain([[x, SH - h * 0.55, 3], [x - 10, SH - h * 0.56, 3], [x - 10, SH - h * 0.86, 2.6]])), c, { R: 4, line: 0x0B }); }
  mass(f, ridge(13, 200, [[4, 3], [9, 2]]), [0x07, 0x17], { lit: 3 });
  return f;
};

/* ---------- 4. SNOWFIELD: aurora over the pines ---------- */
B.snow = () => {
  const f = new Strip(), r = rng(9);
  sky(f, [[0, K], [70, 0x01], [138, 0x11]]); stars(f, 90, 4, 110);
  const band = ridge(21, 62, [[1, 14], [3, 9], [5, 4]]), b2 = ridge(22, 88, [[2, 12], [3, 7]]);
  for (let x = 0; x < SW; x++) { const h = 24 + 10 * sin(x / 9) + 7 * sin(x / 3.1), y0 = round(band(x)), y1 = round(b2(x)); for (let j = 0; j < h; j++) if (j < h * 0.5 || (x + j) % 2 === 0) f.put(x, y0 - j, j < 3 ? 0x2B : j < h * 0.55 ? 0x1B : 0x0B); for (let j = 0; j < h * 0.6; j++) if (x % 2 === 0 || j < 4) f.put(x, y1 - j, j < 2 ? 0x2C : 0x1C); }
  f.part(S.sub(S.circle(420, 54, 12), S.circle(426, 50, 11)), flat(0x38), none);
  /* peaks */
  const peak = (x, h, w, tones) => { const j = rng(x); const jag = Array.from({ length: 80 }, () => j()); for (let y = 0; y < h; y++) { const half = (y / h) * w * (0.9 + 0.12 * jag[y % 80]), snow = y < h * 0.42 + 6 * jag[(y * 3) % 80]; for (let q = -round(half); q <= half; q++) { const side = q > -half * 0.12 + 3 * sin(y / 5); f.put(x + q, 186 - h + y, snow && (y < h * 0.3 || jag[(abs(q) >> 1) % 80] > (y - h * 0.3) / (h * 0.16)) ? (side ? W : 0x31) : side ? tones[1] : tones[0]); } } };
  for (const [x, h, w] of [[40, 74, 60], [196, 86, 74], [330, 66, 58], [470, 80, 66]]) peak(x, h, w, [0x02, 0x12]);
  for (const [x, h, w] of [[112, 56, 54], [268, 58, 50], [398, 52, 52]]) peak(x, h, w, [0x02, 0x12]);
  mass(f, ridge(5, 180, [[3, 4], [4, 3]]), [0x31, W], { lit: 4 });
  return f;
};
const pine = (f, x, base, h, w, [d, m, l], seed) => {
  const r = rng(seed), n = max(4, round(h / 13));
  rect(f, x - 2, base - 8, 5, 9, (i) => i === 0 || i === 4 ? K : 0x07);
  for (let k = 0; k < n; k++) { const y1 = base - 6 - k * (h - 10) / n, hh = (h - 6) / n * 1.7, ww = w * (1 - k / (n + 0.5)); for (let j = 0; j < hh; j++) { const half = ww * (j / hh); for (let q = -round(half); q <= half; q++) { const e = abs(q) > half - 1.4 || j >= hh - 1; const drip = j > hh - 4 && (q + k) % 3 === 0; if (j > hh - 3 && (q + k * 2) % 4 === 0) continue; const heavy = j > hh * 0.42 && j < hh - 3 && abs(q) > half * 0.42 && (q * 3 + j * 5 + k * 7 + 700) % 9 < (q > 0 ? 6 : 3); f.put(x + q, y1 - hh + j + 1, e ? K : heavy ? l : q > 2 + (j % 2) * 2 ? m : d); } } }
};
B.snow2 = () => {
  const f = new Strip(), r = rng(31);
  mass(f, ridge(15, 178, [[2, 5], [5, 3]]), [0x01, 0x11], { lit: 4 });
  for (let i = 0; i < 17; i++) pine(f, i * 30 + floor(r() * 14), 194 + floor(r() * 5), 62 + r() * 34, 15 + r() * 6, [K, 0x01, 0x11], 50 + i);
  for (const [x, h, w] of [[34, 122, 25], [148, 98, 21], [216, 132, 27], [322, 104, 22], [404, 126, 26], [476, 94, 20]]) pine(f, x, SH + 2, h, w, [0x01, 0x0C, 0x31], x);
  mass(f, ridge(25, 200, [[3, 3], [7, 1.5]]), [0x21, 0x31, W], { lit: 3 });
  return f;
};

/* ---------- 5. CITY: curfew, and nobody asleep ---------- */
B.city = () => {
  const f = new Strip(), r = rng(12);
  sky(f, [[0, K], [48, 0x01], [100, 0x03], [146, 0x04]]); stars(f, 80, 8, 90);
  f.part(S.circle(124, 76, 30), lit(0x28, 0x38, 0x38, -0.2, 0.9), { R: 26, line: null });
  for (const [x, y, q] of [[113, 68, 6], [134, 82, 8], [122, 94, 4], [138, 62, 3]]) f.part(S.ell(x, y, q, q * 0.8), flat(0x28), none);
  let x = 0; while (x < SW) { const w = 20 + floor(r() * 24), h = 34 + floor(r() * 66), y = 196 - h; rect(f, x, y, w, SH - y, (i) => i === 0 ? 0x03 : 0x01); if (r() < 0.4) { rect(f, x + (w >> 1), y - 14, 1, 14, 0x01); f.put(x + (w >> 1), y - 15, 0x16); } if (r() < 0.35) rect(f, x + 4, y - 6, w - 8, 6, 0x01); windows(f, x + 4, y + 5, floor((w - 6) / 6), floor((h - 6) / 8), 6, 8, 3, 3, 0x28, 0x02, r, 0.34); x += w + (r() < 0.3 ? 3 : 0); }
  return f;
};
B.city2 = () => {
  const f = new Strip(), r = rng(44), blocks = [[0, 74, 112], [78, 54, 150], [136, 84, 92], [226, 60, 134], [290, 92, 104], [386, 52, 158], [442, 66, 96]];
  for (const [x, w, h] of blocks) {
    const y = SH - h; rect(f, x, y, w, h, (i, j) => i === 0 || i === w - 1 || j === 0 ? K : j < 5 ? 0x1C : i >= w - 4 ? 0x1C : 0x0C); rect(f, x + 1, y + 5, w - 2, 1, K);
    const nx = floor((w - 12) / 12), ny = floor((h - 18) / 16);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const on = r() < 0.42, X = x + 8 + i * 12, Y = y + 12 + j * 16; rect(f, X, Y, 8, 10, (a, b) => a === 0 || b === 0 || a === 7 || b === 9 ? K : b === 5 ? K : on ? 0x28 : 0x01); if (on && r() < 0.2) rect(f, X + 3, Y + 4, 3, 5, K); }
  }
  const tank = (x, y) => { for (const d of [-8, 7]) rect(f, x + d, y, 2, 16, K); f.part(S.box(x - 10, y - 18, x + 11, y), lit(0x07, 0x07, 0x17, 0, 0.7), { R: 9 }); f.part(S.poly([[x - 12, y - 17], [x, y - 28], [x + 13, y - 17]]), lit(K, 0x07, 0x17), { R: 5 }); };
  tank(170, SH - 108); tank(470, SH - 112);
  const sign = (x, y, w, h, c, l) => { rect(f, x, y, w, h, (i, j) => i === 0 || j === 0 || i === w - 1 || j === h - 1 ? K : i === 1 || j === 1 || i === w - 2 || j === h - 2 ? l : c); };
  const { GLYPH } = require('./font'), word = (t, x, y, c, down) => [...t].forEach((ch, i) => GLYPH[ch].forEach((row, j) => [...row].forEach((p, q) => { if (p === '#') f.put(x + (down ? 0 : i * 8) + q, y + (down ? i * 9 : 0) + j, c); })));
  sign(118, SH - 128, 13, 50, 0x04, 0x25); word('HOTEL', 121, SH - 125, 0x35, true);
  sign(302, SH - 96, 44, 15, 0x02, 0x2C); word('CAFE', 308, SH - 92, 0x3C);
  sign(392, SH - 146, 40, 15, 0x06, 0x27); word('BANK', 396, SH - 142, 0x38);
  for (const x of [58, 218, 372]) { rect(f, x, SH - 62, 3, 62, (i) => i ? 0x00 : K); rect(f, x, SH - 64, 16, 3, (i, j) => j ? 0x00 : K); rect(f, x + 9, SH - 61, 9, 4, (i, j) => j === 3 ? W : 0x38); }
  return f;
};

/* ---------- 6. FACTORY: furnaces and cages ---------- */
const gear = (f, x, y, R, n, mat, a0 = 0) => { const teeth = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * 2 * PI, c = cos(a), s = sin(a), w = R * PI / n * 0.62; teeth.push(S.poly([[x + c * R * 0.86 - s * w, y + s * R * 0.86 + c * w], [x + c * R * 1.14 - s * w * 0.7, y + s * R * 1.14 + c * w * 0.7], [x + c * R * 1.14 + s * w * 0.7, y + s * R * 1.14 - c * w * 0.7], [x + c * R * 0.86 + s * w, y + s * R * 0.86 - c * w]])); } f.part(S.sub(S.U(S.circle(x, y, R * 0.92), ...teeth), S.circle(x, y, R * 0.24)), mat, { R: 5, line: K }); for (let i = 0; i < 5; i++) { const a = a0 + i / 5 * 2 * PI + 0.3; f.part(S.circle(x + cos(a) * R * 0.56, y + sin(a) * R * 0.56, R * 0.15), flat(K), none); } };
B.factory = () => {
  const f = new Strip(), r = rng(6);
  rect(f, 0, 0, SW, SH, (x, y) => { const u = x % 64, v = y % 48; return u === 0 || v === 0 ? K : u === 1 || v === 1 ? 0x07 : (u === 6 || u === 58) && (v === 6 || v === 42) ? 0x07 : (x * 7 + y * 5) % 61 === 0 ? 0x08 : K; });
  for (const x of [64, 192, 320, 448]) { // furnace windows
    const inside = S.U(S.ell(x, 116, 25, 26), S.box(x - 25, 116, x + 25, 168)); f.part(S.grow(inside, 5), lit(0x07, 0x08, 0x17), { R: 5, line: K });
    f.paint((a, b, c) => { const d = inside(a, b); if (d >= 0) return; const flame = 128 + 9 * sin(a / 5) + 6 * sin(a / 2.3 + x); return d > -1.6 ? K : b > flame + 24 ? 0x38 : b > flame + 10 ? 0x27 : b > flame ? 0x16 : (floor(a) + floor(b)) % 2 ? 0x06 : K; });
    for (const d of [-13, 0, 13]) rect(f, x + d - 1, 92, 3, 77, K); rect(f, x - 25, 138, 50, 3, K);
  }
  gear(f, 128, 74, 32, 12, lit(K, 0x00, 0x00, 0.1, 0.9)); gear(f, 164, 116, 18, 8, lit(K, 0x07, 0x07, 0.1, 0.9), 0.2); gear(f, 388, 70, 28, 11, lit(K, 0x00, 0x00, 0.1, 0.9), 0.3); gear(f, 256, 60, 24, 10, lit(K, 0x07, 0x07, 0.1, 0.9));
  rect(f, 0, 176, SW, 32, (x, y) => y === 0 ? 0x17 : y === 1 ? K : (x % 16 === 0 || y % 10 === 0) ? K : 0x07);
  return f;
};
B.factory2 = () => {
  const f = new Strip(), r = rng(66), P = lit(K, 0x00, 0x10, -0.02, 0.72), Q = lit(0x07, 0x07, 0x17, -0.1, 0.62);
  const pipeH = (y, w, m) => { for (let x = 0; x < SW; x++) for (let j = -w; j <= w; j++) { const t = -j / w; f.put(x, y + j, abs(j) === w ? K : t > 0.45 ? m.tones[2] : t > -0.35 ? m.tones[1] : m.tones[0]); } for (let x = 24; x < SW; x += 64) rect(f, x, y - w - 2, 7, w * 2 + 5, (i, j) => i === 0 || i === 6 || j === 0 || j === w * 2 + 4 ? K : j < 5 ? m.tones[2] : m.tones[1]); };
  pipeH(36, 7, P); pipeH(53, 4, Q);
  for (const [x, w, m] of [[30, 9, Q], [52, 6, P], [286, 10, P], [310, 5, Q]]) { for (let y = 24; y < SH; y++) for (let j = -w; j <= w; j++) { const t = j / w; f.put(x + j, y, abs(j) === w ? K : t > 0.35 ? m.tones[2] : t > -0.5 ? m.tones[1] : m.tones[0]); } for (const y of [76, 140, 190]) rect(f, x - w - 2, y, w * 2 + 5, 7, (i, j) => i === 0 || j === 0 || j === 6 || i === w * 2 + 4 ? K : i > w * 1.4 ? m.tones[2] : m.tones[1]); }
  /* cages on chains; somebody is home in each of them */
  for (const [x, y, e] of [[106, 112, 0], [176, 88, 1], [236, 124, 2], [362, 96, 1], [424, 120, 0], [486, 90, 2]]) {
    for (let j = 24; j < y - 8; j++) f.put(x + (j % 4 < 2 ? 0 : 1), j, j % 4 === 0 ? K : 0x10);
    f.part(S.poly([[x - 18, y], [x, y - 10], [x + 19, y]]), P, { R: 4 }); rect(f, x - 18, y, 38, 36, (i, j) => i === 0 || j === 0 || i === 37 || j === 35 ? K : j === 1 || j === 34 ? 0x10 : i % 6 === 3 ? 0x00 : i % 6 === 4 ? K : K);
    for (const d of [-4, 5]) rect(f, x + d + e - 1, y + 16 + e * 3, 3, e === 1 ? 1 : 3, W); f.put(x - 4 + e, y + 17 + e * 3, K); f.put(x + 5 + e, y + 17 + e * 3, K);
  }
  rect(f, 0, SH - 22, SW, 22, (x, y) => y === 0 ? K : y === 1 ? 0x10 : y < 5 ? 0x00 : y === 5 ? K : (mod(x + y, 22) < 3 || mod(x - y, 22) < 3) ? 0x00 : -1);
  return f;
};
module.exports = B;
if (require.main === module) {
  const { writePNG } = require('./forge'), name = process.argv[3], far = B[name](), mid = B[name + '2']();
  const px = far.px.slice(); mid.px.forEach((c, i) => { if (c >= 0) px[i] = c; });
  const all = new Int16Array(SW * SH * 2); all.set(far.px, 0); all.set(px, SW * SH);
  writePNG(process.argv[2], SW, SH * 2, all, 2); console.log(name, 'ok');
}
