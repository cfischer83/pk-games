// The pyramid that falls out of the sky: the tilted ship, its trail, the burst, the fire and smoke it leaves.
import { Bmp, R, md, rng, bayer, clamp, smooth, hash, puffs, plume, flame, hstack, polyEach, FLAME } from './kit.js';

// smoke in the dusk: near black where it is thick, dirty grey-mauve where the light gets in, orange at its foot where the fire is
const BLACK = R('101 111 211 322'), GREY = R('211 212 323 433 434'), DARK = R('101 201 212 322 323'), PALE = R('211 311 312'), FOOT = R('411 521 631 322'), FARFOOT = R('411 521 631');
// sizes and anchors the renderer relies on

// the pyramid is drawn at these sizes for its approach (the last is the one that stays in the mountain); every cell is CELL square with the buried corner at ANCHOR
export const PYR = { cell: 126, ax: 30, ay: 113, k: [0.46, 0.55, 0.64, 0.73, 0.82, 0.91, 1] };
/** The big pyramid, tilted as on the cover: apex up-left, its lower corner (the anchor) buried in the mountain. k scales the drawing, not the pixels. */
export function makePyramid(k = 1) {
  const S = 1.02 * k, q = S / 1.2, th = -48 * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th), b = new Bmp(PYR.cell, PYR.cell), r = rng(12);
  const raw = (x, y) => [(x * cs - y * sn) * S, (x * sn + y * cs) * S], o = raw(-62, 22), P = (x, y) => { const p = raw(x, y); return [PYR.ax + p[0] - o[0], PYR.ay + p[1] - o[1]]; };
  const A = P(0, -70), FL = P(-62, 22), FM = P(8, 34), FR = P(60, 20), FL2 = P(-62, 37), FM2 = P(8, 49), FR2 = P(60, 35), bandW = 18 * q;
  const along = (p, a, c) => { const dx = c[0] - a[0], dy = c[1] - a[1]; return ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy); };
  const dist = (p, a, c) => { const dx = c[0] - a[0], dy = c[1] - a[1]; return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / Math.hypot(dx, dy); };
  const seam = t => Math.abs(t - 0.58) < 0.014 / Math.max(0.6, k) || Math.abs(t - 0.84) < 0.014 / Math.max(0.6, k);
  // lit face
  polyEach(b, [A, FL, FM], (x, y) => { const p = [x, y], dBase = dist(p, FL, FM), dEdge = dist(p, A, FL), hgt = dist(A, FL, FM);
    if (dEdge < 2.2 * q + 0.4) return md('750'); const t = 1 - dBase / hgt; if (seam(t)) return md('630');
    return t > 0.84 ? (bayer(x, y) < 0.5 ? md('730') : md('740')) : t < 0.3 && bayer(x, y) < 0.25 ? md('750') : md('740'); });
  // shadow face
  polyEach(b, [A, FM, FR], (x, y) => { const p = [x, y], dBase = dist(p, FM, FR), hgt = dist(A, FM, FR), dOut = dist(p, A, FR), t = 1 - dBase / hgt;
    if (seam(t)) return md('520'); const g = clamp(1 - dOut / (46 * q)) * 0.8 + (t > 0.84 ? 0.3 : 0); return g > bayer(x, y) ? md('520') : md('630'); });
  // the red discs
  const disc = (B1, B2, col, hi) => { const m = [(B1[0] + B2[0]) / 2, (B1[1] + B2[1]) / 2], c = [A[0] + (m[0] - A[0]) * 0.45, A[1] + (m[1] - A[1]) * 0.45], e1 = [(B2[0] - B1[0]) * 0.115, (B2[1] - B1[1]) * 0.115], e2 = [(m[0] - A[0]) * 0.12, (m[1] - A[1]) * 0.12], det = e1[0] * e2[1] - e1[1] * e2[0];
    b.each((x, y) => { const dx = x - c[0], dy = y - c[1], u = (dx * e2[1] - dy * e2[0]) / det, v = (dy * e1[0] - dx * e1[1]) / det, qq = u * u + v * v; return qq <= 1 ? (hi && qq > 0.55 && u + v < -0.3 ? hi : col) : undefined; }, c[0] - 24, c[1] - 24, c[0] + 24, c[1] + 24); };
  disc(FL, FM, md('701'), k > 0.7 ? md('733') : 0); disc(FM, FR, md('501'), 0);
  // base band
  polyEach(b, [FL, FM, FM2, FL2], (x, y) => { const p = [x, y], d = dist(p, FL, FM), s = along(p, FL, FM); if (d < 1.6 * q + 0.3) return md('246'); if (d > bandW - 2.2 * q) return md('013');
    if (Math.abs(d - bandW * 0.5) < 1.1 * q + 0.2 && Math.abs((s * 9) % 1 - 0.5) < 0.09 / Math.max(0.6, k)) return md('762'); return d < bandW * 0.3 ? md('135') : md('124'); });
  polyEach(b, [FM, FR, FR2, FM2], (x, y) => { const p = [x, y], d = dist(p, FM, FR), s = along(p, FM, FR); if (d < 1.4 * q + 0.3) return md('124'); if (d > bandW - 2.2 * q) return md('002');
    if (Math.abs(d - bandW * 0.5) < 1.1 * q + 0.2 && Math.abs((s * 7) % 1 - 0.5) < 0.1 / Math.max(0.6, k)) return md('740'); return md('013'); });
  b.line(A[0], A[1], FM[0], FM[1], md('762')); b.line(FM[0], FM[1], FM2[0], FM2[1], md('246'));
  // pale tip
  b.each((x, y, c) => (c && Math.hypot(x - A[0], y - A[1]) < 5 * q + 0.5 ? md(Math.hypot(x - A[0], y - A[1]) < 2.5 * q + 0.3 ? '777' : '577') : undefined), A[0] - 6, A[1] - 6, A[0] + 8, A[1] + 8);
  // cracks spreading from the buried corner, and chips out of its edge
  for (const [ang, len0] of [[-1.15, 44], [-0.55, 36], [-1.75, 30], [-0.9, 24], [-0.2, 22]]) { let x = FL[0] + 2, y = FL[1] - 3, a = ang; const len = Math.round(len0 * q);
    for (let i = 0; i < len; i++) { a += (r() - 0.5) * 0.9; a = clamp(a, ang - 0.7, ang + 0.7); x += Math.cos(a); y += Math.sin(a); if (!b.get(Math.round(x), Math.round(y))) break; b.px(x, y, md(i < len * 0.6 ? '200' : '410')); if (i === (len >> 1) && r() < 0.8) { let bx = x, by = y; const ba = a + (r() < 0.5 ? 0.9 : -0.9); for (let j = 0; j < 9 * q; j++) { bx += Math.cos(ba); by += Math.sin(ba); b.pxOn(Math.round(bx), Math.round(by), md('410')); } } } }
  for (const [cx, cy, rr] of [[FL[0] - 2, FL[1] - 14 * q, 4 * q], [FL[0] + 10 * q, FL[1] + 2, 4 * q], [FL[0] - 8 * q, FL[1] - 30 * q, 3 * q]]) b.each((x, y) => (Math.abs(x - cx) + Math.abs(y - cy) < rr ? 0x1000000 : undefined), cx - 6, cy - 6, cx + 7, cy + 7);
  for (let i = 0; i < b.d.length; i++) if (b.d[i] === 0x1000000) b.d[i] = 0;
  b.outline(md('200'));
  return b;
}
export const makePyramids = () => hstack(PYR.k.map(k => makePyramid(k)));

/** Fire and black smoke streaming away to the upper right behind the falling pyramid. 4 frames of 210k x 120k; it leaves the ship at (20k,100k). */
export function makeTrail(k = 1) {
  const frames = [], W = Math.round(210 * k), H = Math.round(120 * k), ax = 20 * k, ay = 100 * k, dx = 0.9, dy = -0.44;
  for (let f = 0; f < 4; f++) { const b = new Bmp(W, H);
    plume(b, f, 4, { N: 12, twin: 0.45, ramp: BLACK, opts: { amp: 1.1, soft: 0 }, path: s => [ax + (dx * (34 + s * 146) - dy * Math.sin(s * 17) * 5) * k, ay + (dy * (34 + s * 146) + dx * Math.sin(s * 17) * 5) * k], rad: s => (9 + 11 * s) * k, tone: s => 0.5 + 1.9 * s, alpha: s => 1 - smooth((s - 0.5) / 0.5) });
    plume(b, f, 4, { N: 13, twin: 0.5, ramp: FLAME, opts: { amp: 0.55, soft: 0, L: [-0.9, 0.44, 0.3] }, path: s => [ax + (dx * (2 + s * 100) - dy * Math.sin(s * 23 + 2) * 3) * k, ay + (dy * (2 + s * 100) + dx * Math.sin(s * 23 + 2) * 3) * k], rad: s => (11 - 7.5 * s) * k, tone: s => 4.3 - 4.6 * s, alpha: s => 1 - smooth((s - 0.75) / 0.25) * 0.7 });
    frames.push(b); }
  return hstack(frames);
}
/** One knot of the smoke it leaves hanging in the sky, in 8 stages of thinning out. */
export function makePuff() {
  const frames = [];
  for (let k = 0; k < 8; k++) { const b = new Bmp(40, 40), g = k / 7, list = [];
    for (let i = 0; i < 5; i++) { const a = i * 2.4 + 0.5, d = (3 + g * 7) * (i ? 1 : 0); list.push({ x: 20 + Math.cos(a) * d, y: 19 + Math.sin(a) * d * 0.8 - g * 3, r: (9 - i) * (0.75 + g * 0.5) * (1 - smooth((g - 0.3) / 0.7) * 0.8) }); }
    puffs(b, list, R('101 111 211 322 323'), { amp: 1.1, base: 0.6 + g * 2.4, soft: 0 }); frames.push(b); }
  return hstack(frames);
}
function star(b, cx, cy, r0, r1, n, rot, col, seed) { const pts = []; for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i & 1 ? r0 : r1 * (0.7 + 0.6 * hash(i, seed)); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.85]); } b.poly(pts, col); }
/** The moment it hits: a white flash, tongues of flame, then grey smoke rolling up. 8 frames of 200x150, impact at (100,110). */
export function makeBurst() {
  const frames = [], red = R('510 720 740 760 774');
  for (let f = 0; f < 8; f++) { const b = new Bmp(200, 150), g = f / 7;
    if (f >= 2) { const list = []; for (let i = 0; i < 14; i++) { const a = Math.PI * (1.02 + 0.96 * (i + 0.5) / 14) + (hash(i, 1) - 0.5) * 0.3, d = (14 + g * 54) * (0.5 + 0.6 * hash(i, 2)), rr = (7 + g * 10) * (0.7 + 0.5 * hash(i, 3));
        list.push({ x: 100 + Math.cos(a) * d * 1.3, y: 104 + Math.sin(a) * d * 0.8 - g * 14, r: rr * (f < 6 ? 1 : f < 7 ? 0.7 : 0.4), t: 1.2 + g * 1.4 + hash(i, 4) }); }
      list.sort((p, q) => p.y - q.y); puffs(b, list, GREY, { amp: 1.3, soft: 0 }); }
    if (f === 0) { star(b, 100, 106, 12, 40, 9, 0.3, md('774'), 1); star(b, 100, 106, 8, 27, 9, 0.3, md('777'), 1); }
    else if (f === 1) { star(b, 100, 104, 22, 70, 11, 0.1, md('740'), 2); star(b, 100, 104, 18, 54, 11, 0.1, md('760'), 2); star(b, 100, 104, 13, 38, 11, 0.1, md('774'), 2); star(b, 100, 104, 9, 22, 9, 0.5, md('777'), 3); }
    else { const hgt = [0, 0, 64, 70, 54, 38, 24, 12][f];
      flame(b, 66, 112, 16, hgt * 0.62, f, 8, 21, { lean: -0.7, ramp: red }); flame(b, 134, 112, 16, hgt * 0.6, f, 8, 22, { lean: 0.7, ramp: red });
      flame(b, 84, 114, 15, hgt * 0.85, f, 8, 23, { lean: -0.25, ramp: red }); flame(b, 118, 114, 15, hgt * 0.8, f, 8, 24, { lean: 0.3, ramp: red }); flame(b, 100, 116, 20, hgt, f, 8, 25, { ramp: red });
      if (f === 2) star(b, 100, 108, 10, 26, 8, 0.2, md('777'), 4); }
    frames.push(b); }
  return hstack(frames);
}
/** What burns where it went in: churning grey smoke with red flame licking out. 8 looping frames of 128x100, corner at (64,80). */
export function makeSite() {
  const frames = [], seeds = [[-22, -12, 13], [-4, -20, 15], [16, -14, 13], [-34, -2, 10], [30, -4, 10], [-14, -2, 14], [10, -2, 13], [-24, -22, 9], [22, -24, 8], [0, -30, 10]];
  for (let f = 0; f < 8; f++) { const b = new Bmp(128, 100), ph = f / 8 * Math.PI * 2;
    flame(b, 30, 80, 8, 20, f, 8, 3, { lean: -0.5, ramp: R('400 700 720 740 762') }); flame(b, 52, 84, 9, 26, f, 8, 4, { lean: -0.2, ramp: R('400 700 720 740 762') }); flame(b, 92, 82, 7, 18, f, 8, 5, { lean: 0.35, ramp: R('400 700 720 740 762') });
    const list = seeds.map(([x, y, rr], i) => ({ x: 64 + x + Math.cos(ph + i * 1.7) * 2.2, y: 78 + y + Math.sin(ph + i * 2.3) * 1.8, r: rr * (0.92 + 0.1 * Math.sin(ph + i)), t: 2.1 + (i % 3) * 0.35 }));
    list.sort((p, q) => p.y - q.y); puffs(b, list, GREY, { amp: 1.35, soft: 0 });
    flame(b, 22, 86, 6, 17, f, 8, 8, { lean: -0.8, ramp: R('400 700 720 740 762') }); flame(b, 40, 90, 8, 18, f, 8, 6, { lean: -0.4, ramp: R('400 700 720 740 762') }); flame(b, 78, 92, 6, 14, f, 8, 7, { lean: 0.25, ramp: R('400 700 720 740 762') });
    frames.push(b); }
  return hstack(frames);
}
/** Smoke climbing from the wreck and leaning off to the left. 8 looping frames of 128x190, foot at (100,184). */
export function makeColumn() {
  const frames = [];
  for (let f = 0; f < 8; f++) { const b = new Bmp(128, 190);
    plume(b, f, 8, { N: 17, twin: 0.5, ramp: DARK, pick: s => (s < 0.1 ? FOOT : DARK), opts: { amp: 1.25, soft: 0 }, path: s => [100 - 70 * Math.pow(s, 1.25) + Math.sin(s * 14 + 1) * 4 * s, 182 - 168 * s], rad: s => (8 + 15 * Math.pow(s, 0.8)), tone: s => 0.8 + 2.4 * s, alpha: s => 1 - smooth((s - 0.6) / 0.4) });
    frames.push(b); }
  return hstack(frames);
}
/** The same column long after, far off on the horizon: slim and hazy, about 66 px tall. 8 frames of 64x128, foot at (48,128). */
export function makeFarColumn() {
  const frames = [];
  for (let f = 0; f < 8; f++) { const b = new Bmp(64, 128);
    plume(b, f, 8, { N: 20, twin: 0.4, ramp: PALE, pick: s => (s < 0.12 ? FARFOOT : PALE), opts: { amp: 0.8, soft: 0 }, path: s => [48 - 16 * Math.pow(s, 1.6) + Math.sin(s * 12) * 1.2 * s, 129 - 66 * s], rad: s => (1.6 + 5 * Math.pow(s, 0.8)), tone: s => 0.3 + 1.4 * s, alpha: s => 1 - smooth((s - 0.55) / 0.45) });
    frames.push(b); }
  return hstack(frames);
}
/** Four tumbling lumps of pink rock, 12x12 each. */
export function makeRocks() {
  const b = new Bmp(48, 12), shapes = [[[2, 3], [7, 1], [10, 5], [8, 10], [3, 9]], [[3, 2], [9, 3], [9, 8], [5, 10], [1, 6]], [[4, 1], [10, 4], [7, 10], [2, 8]], [[2, 4], [6, 2], [10, 6], [6, 9], [3, 8]]];
  shapes.forEach((sh, i) => { const t = new Bmp(12, 12); t.poly(sh, md('423')); t.each((x, y, c) => (c ? (x + y < 9 ? md('434') : x + y > 13 ? md('312') : undefined) : undefined)); t.rim(() => md('201'), { sides: [[1, 0], [0, 1]] }); b.blit(t, i * 12, 0); });
  return b;
}
