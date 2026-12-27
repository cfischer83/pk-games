// Effects -> img/sprites/fx.png. Glows carry no outline; everything is still hard-edged (alpha 0 or 255).
import { Bmp, C, R, Sheet, md, rng } from './lib.js';
import { OL } from './items.js';

const WH = C('#ffffff');
const FIRE = R('300 500 710 730 750 771 775');          // dark red -> white-yellow
const SMOKE = R('111 212 323 434 545');                 // plum-grey smoke
const CYN = R('013 036 057 277 577');                   // Flash's laser
const DUST = R('432 543 654 665 776');
const VI = [md('204'), md('415'), md('536'), md('757')];

const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) >>> 0; h = ((h ^ (h >> 13)) * 1274126177) >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
/** value noise, smooth */
const vnoise = (x, y, s = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sm = t => t * t * (3 - 2 * t);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * sm(fx) + (c - a) * sm(fy) + (a - b - c + d) * sm(fx) * sm(fy); };
/** union of circles; returns signed depth inside (>0 inside) */
const field = (blobs, x, y) => { let best = -99; for (const [bx, by, br] of blobs) { const d = br - Math.hypot(x - bx, y - by); if (d > best) best = d; } return best; };
const star = (b, x, y, r, cols) => { x = Math.round(x); y = Math.round(y); for (let i = 0; i <= r; i++) { const c = cols[Math.min(cols.length - 1, Math.floor(i * cols.length / (r + 1)))]; b.px(x + i, y, c); b.px(x - i, y, c); b.px(x, y + i, c); b.px(x, y - i, c); } if (r > 2) { b.px(x + 1, y + 1, cols[1] || cols[0]); b.px(x - 1, y - 1, cols[1] || cols[0]); b.px(x + 1, y - 1, cols[1] || cols[0]); b.px(x - 1, y + 1, cols[1] || cols[0]); } };

function explosion(f) {
  const S = 48, b = new Bmp(S, S), c = S / 2, r = rng(40);
  const blobs = []; const n = 9; const grow = [0.28, 0.55, 0.8, 1, 1.06, 1.1, 1.13, 1.15][f];
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 0.6, d = (i === 0 ? 0 : 7 + r() * 6) * grow, br = (i === 0 ? 11 : 5 + r() * 5) * Math.min(1, grow + 0.1); blobs.push([c + Math.cos(a) * d, c + Math.sin(a) * d - f * 0.6, br]); }
  const holes = []; if (f >= 4) for (let i = 0; i < 7; i++) { const a = r() * 6.283, d = r() * 12; holes.push([c + Math.cos(a) * d, c + Math.sin(a) * d - f * 0.5, (f - 3) * (1.2 + r() * 0.9)]); }
  b.each((x, y) => { const d = field(blobs, x + 0.5, y + 0.5); if (d < 0) return; if (holes.length && field(holes, x + 0.5, y + 0.5) > 0) return;
    const nn = vnoise(x * 0.35, y * 0.35, f) * 2.5; const e = d + nn;
    if (f === 0) return e > 3 ? WH : FIRE[6];
    if (f === 1) return e > 5 ? WH : e > 2.5 ? FIRE[6] : FIRE[5];
    if (f === 2) return e > 8 ? WH : e > 5.5 ? FIRE[6] : e > 3.2 ? FIRE[5] : e > 1.4 ? FIRE[4] : FIRE[3];
    if (f === 3) return e > 9.5 ? FIRE[6] : e > 7 ? FIRE[5] : e > 4.6 ? FIRE[4] : e > 2.4 ? FIRE[3] : e > 1 ? FIRE[2] : FIRE[1];
    if (f === 4) return e > 9 ? FIRE[5] : e > 6.5 ? FIRE[4] : e > 4 ? FIRE[3] : e > 2.2 ? FIRE[1] : SMOKE[2];
    if (f === 5) return e > 8 ? FIRE[3] : e > 5.5 ? FIRE[1] : e > 3 ? SMOKE[3] : e > 1.2 ? SMOKE[2] : SMOKE[1];
    if (f === 6) return e > 7 ? SMOKE[4] : e > 4.5 ? SMOKE[3] : e > 2 ? SMOKE[2] : SMOKE[1];
    return e > 6 ? SMOKE[3] : e > 3 ? SMOKE[2] : (((x + y) & 1) ? SMOKE[1] : undefined); });
  // flying sparks
  if (f >= 1 && f <= 6) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.3, d = 9 + f * 2.6 + (i % 3) * 2; const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d - 1; if (f < 5) { b.px(x, y, f < 3 ? WH : FIRE[5]); b.px(x - Math.cos(a), y - Math.sin(a), FIRE[4]); } else if (i % 2) b.px(x, y, FIRE[3]); }
  return [b, c, c];
}
function spark(f) {
  const S = 26, b = new Bmp(S, S), c = S / 2 - 0.5; const n = 8;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + (i % 2) * 0.2, r0 = [0, 2, 5, 8, 10][f], r1 = [4, 8, 11, 12, 12][f] * (i % 2 ? 0.75 : 1);
    for (let s = r0; s <= r1; s++) { const t = (s - r0) / Math.max(1, r1 - r0); b.px(c + Math.cos(a) * s, c + Math.sin(a) * s, f < 2 ? (t < 0.6 ? WH : FIRE[6]) : f < 4 ? (t < 0.4 ? FIRE[6] : FIRE[4]) : FIRE[3]); } }
  if (f < 2) { b.ellipse(c, c, 3 - f, 3 - f, WH); } if (f === 0) b.ellipse(c, c, 4, 4, FIRE[6]), b.ellipse(c, c, 2.6, 2.6, WH);
  return [b, 13, 13];
}
function puff(b, x, y, r, cols, holes = 0, seed = 1) {      // a soft-looking cloud ball with 3 tones
  const t = new Bmp(b.w, b.h); t.ellipse(x, y, r, r * 0.85, cols[1]); if (r > 2) { t.ellipse(x - r * 0.25, y - r * 0.28, r * 0.6, r * 0.5, cols[2]); }
  const s = t.clone(); t.each((px, py, c) => { if (!c) return; if (!s.get(px + 1, py) || !s.get(px, py + 1)) return cols[0]; if (holes && hash(px >> 1, py >> 1, seed) < holes) return 0; });
  b.blit(t, 0, 0);
}
function dust(f) {
  const b = new Bmp(16, 14); const gy = 12; const cols = [DUST[1], DUST[2], DUST[4]];
  const sp = [1, 3, 5, 6, 7][f], rr = [2.6, 3, 2.8, 2.2, 1.4][f], up = [0, 1, 3, 5, 7][f];
  puff(b, 8 - sp, gy - rr - up * 0.5, rr, cols, f > 2 ? 0.3 : 0, f); puff(b, 8 + sp, gy - rr - up * 0.5, rr, cols, f > 2 ? 0.3 : 0, f + 5); if (f < 4) puff(b, 8, gy - rr - up, rr + (f < 2 ? 0.6 : -0.4), cols, f > 2 ? 0.25 : 0, f + 9);
  return [b, 8, 13];
}
function spindust(f) {
  const b = new Bmp(36, 22); const gy = 20; const cols = [DUST[1], DUST[2], DUST[4]]; const r = rng(7 + f * 13);
  // puffs thrown back (left) along the ground, biggest furthest back
  for (let i = 0; i < 5; i++) { const t = (i + (f % 2) * 0.5) / 5; const x = 32 - t * 27, rr = 1.6 + t * 3.4 + (r() - 0.5), y = gy - rr - t * (2 + (f % 3)); puff(b, x, y, rr, cols, t > 0.75 ? 0.25 : 0, i + f); }
  // grit streaks
  for (let i = 0; i < 6; i++) { const x = 6 + r() * 26, y = gy - 1 - r() * 12 * ((34 - x) / 30), len = 2 + r() * 4; for (let s = 0; s < len; s++) b.pxOff(x - s, y - s * 0.3, s === 0 ? DUST[4] : DUST[3]); }
  for (let x = 20 + f; x < 35; x += 3) b.px(x, gy, DUST[3]);
  return [b, 35, 21];
}
function jumpring(f) {
  const b = new Bmp(36, 14); const cx = 17.5, cy = 6.5; const rx = [5, 9, 13, 16, 17][f], ry = [2, 3.2, 4.4, 5.2, 5.6][f], th = [9, 2.2, 1.6, 1.1, 0.8][f];
  b.each((x, y) => { const u = (x - cx) / rx, v = (y - cy) / ry, q = Math.sqrt(u * u + v * v); if (q > 1) return; const d = (1 - q) * Math.min(rx, ry * 2.4); if (d > th) return;
    if (f >= 3 && hash(x >> 1, y, f) < (f === 3 ? 0.3 : 0.6)) return; return d < 0.9 ? (f < 3 ? CYN[3] : CYN[2]) : f < 2 ? WH : CYN[4]; });
  if (f === 0) b.ellipse(cx, cy, 3, 1.2, WH);
  if (f >= 2) for (const [x, y] of [[3, 3], [32, 9], [8, 11], [28, 2]]) b.px(x + (f - 2), y, CYN[4]);
  return [b, 18, 7];
}
function reticle(f) {
  const S = 36, b = new Bmp(S, S), c = S / 2; const half = [16, 14, 12, 12][f], len = [5, 5, 5, 6][f]; const col = f === 3 ? WH : CYN[4], col2 = f === 3 ? CYN[4] : CYN[3];
  const t = new Bmp(S, S);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x0 = c + sx * half - (sx > 0 ? 1 : 0), y0 = c + sy * half - (sy > 0 ? 1 : 0);
    for (let i = 0; i < len; i++) { t.px(x0 - sx * i, y0, col); t.px(x0, y0 - sy * i, col); t.px(x0 - sx * i, y0 - sy, col2); t.px(x0 - sx, y0 - sy * i, col2); } t.px(x0, y0, WH); }
  // centre pips
  if (f >= 1) { for (const [dx, dy] of [[-4, 0], [3, 0], [0, -4], [0, 3]]) { t.px(c + dx, c + dy, col); if (f >= 2) t.px(c + dx + Math.sign(dx) * 1 - (dx > 0 ? 0 : 0), c + dy + Math.sign(dy), col2); } }
  if (f === 3) { t.px(c - 1, c - 1, WH); t.px(c, c - 1, WH); t.px(c - 1, c, WH); t.px(c, c, WH); }
  t.outline(OL); b.blit(t, 0, 0);
  return [b, c, c];
}
function teleport(f) {
  const b = new Bmp(58, 66), cx = 29, gy = 62; const r = rng(60 + f);
  const w = [1.5, 5, 10, 7, 3, 0][f];
  if (w > 0) for (let y = 2; y <= gy; y++) { const taper = y < 10 ? (y - 1) / 9 : 1; const jit = Math.sin(y * 0.9 + f * 2) * (f >= 3 ? 2 : 0.6); const hw = w * taper + jit * (w > 3 ? 1 : 0.3);
    for (let x = Math.floor(cx - hw - 2); x <= Math.ceil(cx + hw + 2); x++) { const d = Math.abs(x + 0.5 - cx); if (d > hw + 1.5) continue;
      if (f >= 3 && hash(x >> 1, (y + f * 3) >> 2, f) < 0.35 + (f - 3) * 0.2) continue;
      b.px(x, y, d > hw + 0.5 ? VI[0] : d > hw - 0.7 ? VI[1] : d > hw - 2 ? VI[2] : d > hw * 0.45 ? CYN[3] : d > hw * 0.2 ? CYN[4] : WH); } }
  // base rings
  const rings = f === 0 ? [[6, 1.6]] : f === 1 ? [[12, 2.6]] : f === 2 ? [[20, 3.6], [10, 2]] : f === 3 ? [[25, 4.2], [16, 3]] : f === 4 ? [[27, 4.6]] : [];
  for (const [rx, ry] of rings) b.each((x, y) => { const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - gy) / ry, q = Math.sqrt(u * u + v * v); if (q > 1 || q < 1 - 1.4 / ry) return; if (f >= 3 && hash(x >> 1, y, f + 9) < 0.35) return; return q > 0.9 ? VI[2] : (f < 3 ? WH : CYN[4]); });
  // rising motes
  const n = [3, 6, 10, 12, 10, 6][f];
  for (let i = 0; i < n; i++) { const x = cx + (r() - 0.5) * (12 + f * 7), y = gy - 4 - r() * (20 + f * 8); if (r() < 0.4) star(b, x, y, 1, [WH, CYN[4]]); else { b.px(x, y, r() < 0.5 ? CYN[4] : VI[3]); b.px(x, y + 1, VI[2]); } }
  return [b, cx, 33];
}
function pickup(f) {
  const S = 26, b = new Bmp(S, S), c = 13; const Y = [WH, md('775'), md('770'), md('740')];
  if (f === 0) star(b, c, c, 5, [WH, Y[1], Y[2]]);
  if (f === 1) { star(b, c, c, 8, [WH, WH, Y[1], Y[2]]); b.ring(c, c, 4, 1, Y[1]); }
  if (f >= 2) { const d = [0, 0, 6, 9, 11][f]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + f * 0.25; star(b, c + Math.cos(a) * d, c + Math.sin(a) * d, f === 2 ? 2 : f === 3 ? 1 : 0, f < 4 ? [WH, Y[2]] : [Y[2]]); }
    if (f === 2) star(b, c, c, 3, [Y[1], Y[2]]); if (f === 3) b.px(c, c, Y[1]); }
  return [b, c, c];
}
function flameShape(Wd, Hd, f, seed) {
  const b = new Bmp(Wd, Hd), cx = Wd / 2, base = Hd - 1;
  // tongues: height per column from a few lobes that wave with the frame
  const lobes = Wd > 30 ? [[-0.55, 0.55], [-0.2, 0.9], [0.18, 1], [0.5, 0.62], [0, 0.75]] : [[-0.42, 0.6], [0.0, 1], [0.4, 0.68]];
  const hAt = x => { const u = (x + 0.5 - cx) / (Wd / 2); let h = 0; lobes.forEach(([lu, lh], i) => { const sway = Math.sin(f * 1.57 + i * 2.1 + seed) * 0.09, wdt = 0.26 + 0.05 * Math.sin(f * 1.57 + i); const d = (u - lu - sway * (1)) / wdt; const hh = lh * (0.82 + 0.18 * Math.sin(f * 1.57 + i * 1.3 + seed * 2)) * Math.max(0, 1 - d * d); if (hh > h) h = hh; });
    const bell = Math.max(0, 1 - Math.pow(Math.abs(u), 2.4)); return Math.max(h, bell * 0.3) * (Hd - 3); };
  for (let x = 0; x < Wd; x++) { const h = hAt(x); const u = Math.abs((x + 0.5 - cx) / (Wd / 2));
    for (let k = 0; k < h; k++) { const y = base - k, t = k / Math.max(1, h); // t: 0 base .. 1 tip
      const lean = Math.round(Math.sin(k * 0.25 + f * 1.57 + seed) * (k / Hd) * 2.2); const depth = (1 - t) * (1 - u * 0.9) * (h / (Hd - 3));
      const c = depth > 0.62 ? FIRE[6] : depth > 0.44 ? FIRE[5] : depth > 0.28 ? FIRE[4] : depth > 0.14 ? FIRE[3] : depth > 0.06 ? FIRE[2] : FIRE[1];
      b.px(x + lean, y, c); } }
  // loose licks and sparks above
  const r = rng(seed * 31 + f * 7 + 1); const n = Wd > 30 ? 5 : 3;
  for (let i = 0; i < n; i++) { const x = cx + (r() - 0.5) * Wd * 0.6, y = 2 + r() * Hd * 0.35; b.pxOff(x, y, FIRE[3]); b.pxOff(x, y + 1, FIRE[4]); if (r() < 0.5) b.pxOff(x + 1, y + 1, FIRE[2]); }
  // a dark-red rim so the fire separates from bright backdrops
  b.outline(FIRE[0]);
  return b;
}
function smoke(f) {
  const b = new Bmp(22, 22); const cols = [SMOKE[1], SMOKE[2], SMOKE[4]];
  const rr = [3, 4.5, 6, 7, 7.5][f], y = 15 - f * 1.5, hl = [0, 0, 0.06, 0.15, 0.3][f];
  puff(b, 11 - f * 0.6, y, rr, cols, hl, f); puff(b, 11 + rr * 0.6, y + rr * 0.35 - f * 0.3, rr * 0.7, cols, hl, f + 3); if (f > 0) puff(b, 11 - rr * 0.5, y + rr * 0.5, rr * 0.6, cols, hl, f + 7);
  return [b, 11, 11];
}
function ember(f) { const b = new Bmp(4, 4); if (f === 0) { b.rect(1, 1, 2, 2, WH); b.px(0, 1, FIRE[5]); b.px(3, 2, FIRE[5]); b.px(1, 0, FIRE[5]); b.px(2, 3, FIRE[5]); } if (f === 1) { b.rect(1, 1, 2, 2, FIRE[5]); b.px(2, 1, FIRE[4]); b.px(1, 2, FIRE[4]); } if (f === 2) { b.px(1, 1, FIRE[3]); b.px(2, 2, FIRE[2]); } return [b, 2, 2]; }

function beam(f) {
  const b = new Bmp(28, 8); const P = { o: CYN[1], c: CYN[3], C: CYN[4], w: WH, d: CYN[2] };
  const rows = f === 0 ? [
    '......oooooooooooooooooo....',
    '...oooccccccccccccccccccoo..',
    '.ooccCCCCCwwwwwwwwwwwwwwCco.',
    'occCCwwwwwwwwwwwwwwwwwwwwCco',
    'occCCwwwwwwwwwwwwwwwwwwwwCco',
    '.ooccCCCCCwwwwwwwwwwwwwwCco.',
    '...oooccccccccccccccccccoo..',
    '......oooooooooooooooooo....'] : [
    '.........ooooooooooooooo....',
    '.....ooooccccccccccccccoo...',
    '..ooocccCCCCCCwwwwwwwwwCco..',
    'oodccCCCwwwwwwwwwwwwwwwwwCco',
    'oodccCCCwwwwwwwwwwwwwwwwwCco',
    '..ooocccCCCCCCwwwwwwwwwCco..',
    '.....ooooccccccccccccccoo...',
    '.........ooooooooooooooo....'];
  return [Bmp.map(rows, P), 14, 4];
}
function muzzle(f) {
  const b = new Bmp(16, 16), c = 7.5;
  if (f === 0) { b.ellipse(c, c, 5, 5, CYN[3]); b.ellipse(c, c, 3.6, 3.6, CYN[4]); b.ellipse(c, c, 2.2, 2.2, WH); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 5; i < 8; i++) b.px(c + dx * i, c + dy * i, i < 7 ? CYN[4] : CYN[3]); }
  if (f === 1) { b.ring(c, c, 6, 1.6, CYN[3]); b.ring(c, c, 5, 1, CYN[4]); b.ellipse(c, c, 1.6, 1.6, WH); for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.px(c + dx * 6, c + dy * 6, WH); }
  if (f === 2) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.4; b.px(c + Math.cos(a) * 6.5, c + Math.sin(a) * 6.5, i % 2 ? CYN[4] : CYN[3]); } b.px(c, c, CYN[4]); }
  return [b, 8, 8];
}
function hit(f) {
  const S = 20, b = new Bmp(S, S), c = 9.5;
  if (f === 0) { b.ellipse(c, c, 4.5, 4.5, CYN[4]); b.ellipse(c, c, 3, 3, WH); }
  if (f === 1) { b.ellipse(c, c, 6.5, 6.5, CYN[3]); b.ellipse(c, c, 5.2, 5.2, CYN[4]); b.ellipse(c, c, 3.4, 3.4, WH); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.px(c + Math.cos(a) * 8.5, c + Math.sin(a) * 8.5, WH); } }
  if (f === 2) { b.ring(c, c, 8, 1.8, CYN[3]); b.ring(c, c, 7, 1, CYN[4]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.5; b.px(c + Math.cos(a) * 4, c + Math.sin(a) * 4, WH); } }
  if (f === 3) { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + 0.2; b.px(c + Math.cos(a) * 8.6, c + Math.sin(a) * 8.6, i % 2 ? CYN[3] : CYN[2]); } }
  return [b, 10, 10];
}

export async function build() {
  const sh = new Sheet('fx', 512); sh.scale = 4; sh.maxW = 320;
  sh.add('laser.beam', [0, 1].map(beam), { fps: 20, trim: false });
  sh.add('laser.muzzle', [0, 1, 2].map(muzzle), { fps: 24, loop: false, trim: false });
  sh.add('laser.hit', [0, 1, 2, 3].map(hit), { fps: 20, loop: false, trim: false });
  sh.add('fx.explosion', [0, 1, 2, 3, 4, 5, 6, 7].map(explosion), { fps: 16, loop: false, trim: false });
  sh.add('fx.spark', [0, 1, 2, 3, 4].map(spark), { fps: 20, loop: false, trim: false });
  sh.add('fx.dust', [0, 1, 2, 3, 4].map(dust), { fps: 16, loop: false, trim: false });
  sh.add('fx.spindust', [0, 1, 2, 3].map(spindust), { fps: 16, trim: false });
  sh.add('fx.jumpring', [0, 1, 2, 3, 4].map(jumpring), { fps: 18, loop: false, trim: false });
  sh.add('fx.reticle', [0, 1, 2, 3].map(reticle), { fps: 14, loop: false, trim: false });
  sh.add('fx.teleport', [0, 1, 2, 3, 4, 5].map(teleport), { fps: 14, loop: false, trim: false });
  sh.add('fx.pickup', [0, 1, 2, 3, 4].map(pickup), { fps: 18, loop: false, trim: false });
  sh.add('fx.fire', [0, 1, 2, 3].map(f => [flameShape(22, 30, f, 1), 11, 30]), { fps: 10, trim: false });
  sh.add('fx.firebig', [0, 1, 2, 3].map(f => [flameShape(42, 54, f, 2), 21, 54]), { fps: 10, trim: false });
  sh.add('fx.smoke', [0, 1, 2, 3, 4].map(smoke), { fps: 8, loop: false, trim: false });
  sh.add('fx.ember', [0, 1, 2].map(ember), { fps: 8, loop: false, trim: false });
  return sh;
}
