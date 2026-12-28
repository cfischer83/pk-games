// The smoke: a heavy pall hanging from the top of the sky, long ash bands over the horizon, and the sea of smoke seen from the peak.
// Flat-toned shapes: a dark body, and an underside that catches the red of the fires below.
import { Bmp, R, md, rng, smooth, puffs, fbm1, noise1, noise2 } from './kit.js';

/** Fill a mask from blobs, then colour each column by how far a pixel is above the cloud's underside there. */
function lumps(b, blobs, wrap) {
  const W = b.w, H = b.h, m = new Uint8Array(W * H);
  for (const [cx, cy, rx, ry] of blobs) for (const ox of wrap ? [0, -W, W] : [0]) for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(H - 1, Math.ceil(cy + ry)); y++) for (let x = Math.max(0, Math.floor(cx + ox - rx)); x <= Math.min(W - 1, Math.ceil(cx + ox + rx)); x++) { const u = (x - cx - ox) / rx, v = (y - cy) / ry; if (u * u + v * v <= 1) m[y * W + x] = 1; }
  return m;
}
function shade(b, m, tones, depths) {   // tones from the underside up; depths = how many rows each of the lower tones takes
  const W = b.w, H = b.h;
  for (let x = 0; x < W; x++) { let run = 0; for (let y = H - 1; y >= 0; y--) { if (!m[y * W + x]) { run = 0; continue; } run++; let i = 0, acc = 0; while (i < depths.length && run > (acc += depths[i])) i++; b.d[y * W + x] = tones[i]; } }
}

/** The pall: drawn hanging from the top of the picture. Ragged underside lit dull red, body near black. */
export function makePall() {
  const W = 768, H = 120, b = new Bmp(W, H), r = rng(4242), blobs = [];
  const sag = fbm1(31, W, 4, 3);
  blobs.push([W / 2, -40, W, 78]);                                       // solid ceiling
  for (let x = 0; x < W;) { const depth = 44 + 34 * (0.5 + 0.5 * sag(x)), rx = 16 + r() * 30, ry = 8 + r() * 12; blobs.push([x, depth - ry * 0.5 + (r() - 0.5) * 8, rx, ry]); blobs.push([x + rx * 0.4, depth * 0.6, rx * 1.3, ry * 1.5]); x += rx * (0.7 + r() * 0.5); }
  for (let i = 0; i < 9; i++) { const x = r() * W, rx = 26 + r() * 40; blobs.push([x, 82 + r() * 20 + 10 * sag(x), rx, 5 + r() * 5]); }   // loose rags below
  const m = lumps(b, blobs, true);
  shade(b, m, R('411 311 301 201 101'), [1, 2, 5, 16]);
  return b;
}
/** Long ash bands lying over the horizon, far off. Transparent between them. */
export function makeBands() {
  const W = 512, H = 44, b = new Bmp(W, H), r = rng(977), blobs = [];
  for (const [x0, y, len, th] of [[20, 30, 150, 5], [120, 16, 110, 4], [250, 34, 190, 6], [300, 22, 90, 3], [430, 12, 120, 5], [470, 36, 70, 4], [40, 6, 70, 3]]) {
    for (let x = 0; x < len;) { const e = Math.sin(Math.PI * x / len), rx = 8 + r() * 14, ry = Math.max(1.5, th * (0.4 + 0.8 * e) * (0.7 + r() * 0.5)); blobs.push([x0 + x, y + (r() - 0.5) * 2, rx, ry]); x += rx * 0.8; } }
  const m = lumps(b, blobs, true);
  shade(b, m, R('521 411 311 301'), [1, 1, 3]);
  return b;
}

/** Deck of smoke seen from above: rows of dark billows catching a little of the sky on top; in places the fire underneath glows red in the gaps between them. */
export function makeSmokeSea(kind) {
  const front = kind === 'front', W = front ? 1024 : 768, H = front ? 88 : 96, b = new Bmp(W, H), r = rng(front ? 606 : 303);
  const tones = front ? R('100 101 201 211') : R('101 201 211 311');
  const roll = fbm1(front ? 11 : 12, W, front ? 5 : 4, 3), heap = noise1(front ? 13 : 14, W, front ? 9 : 7), glow = noise2(front ? 15 : 16, W, 150, 26);
  let y = front ? 16 : 14; const rows = front ? 5 : 6;
  b.rect(0, 34, W, H - 34, tones[1]);
  for (let k = 0; k < rows; k++) {
    const g = k / (rows - 1), rad = (front ? 10 : 6) + g * (front ? 15 : 11), amp = (front ? 7 : 6) * (1 - g * 0.4), list = [];
    for (let x = r() * rad; x < W;) { const big = k === 0 ? 1 + 1.7 * smooth((heap(x) - 0.5) / 0.3) : k === 1 ? 1 + 0.6 * smooth((heap(x + 40) - 0.5) / 0.3) : 1, rr = rad * (0.7 + r() * 0.6) * big;
      list.push({ x, y: y + roll(x + k * 37) * amp + rr * 0.45 - (big - 1) * rad * 0.8 + (r() - 0.5) * rad * 0.4, r: rr, ry: rr * 0.66 }); x += rr * (0.8 + r() * 0.5); }
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    puffs(b, list, tones, { L: [-0.3, -0.9, 0.3], amp: 1.7, base: 1.6, soft: 0, wrap: W });
    y += rad * 0.74;
  }
  // the fire below: where it burns, the deepest tone between the billows turns to embers
  b.each((x, y, c) => { if (c !== tones[0] || y < 12) return; const gl = glow(x, y); return gl > 0.6 ? md('521') : gl > 0.52 ? md('411') : gl > 0.46 ? md('301') : undefined; });
  return b;
}
