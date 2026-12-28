// The land after the fire: sooty dusk-lit cliffs with a few tall crags, and burnt forest hills with embers still glowing.
import { Bmp, R, md, rng, clamp, smooth, hash, mod, fbm1, noise1, noise2, hstack, flame, plume } from './kit.js';

/** Craggy skyline: from each peak walk down both ways in cliffs, ledges and slopes. Returns the top row for every column (tileable). */
export function craggy(r, W, peaks, floor) {
  const h = new Float32Array(W).fill(floor), put = (x, y) => { const i = mod(Math.round(x), W); if (y < h[i]) h[i] = y; };
  for (const p of peaks) for (const dir of [-1, 1]) {
    let x = p.x, y = p.y, guard = 0; const st = p.steep ?? 1; put(x, y);
    while (y < floor && guard++ < 500) { const k = r(); let dx, dy;
      if (k < 0.28) { dx = 1 + Math.floor(r() * 2); dy = (5 + r() * 12) * st; }
      else if (k < 0.52) { dx = 4 + Math.floor(r() * 12); dy = r() < 0.3 ? 1 : 0; }
      else if (k < 0.86) { dx = 4 + Math.floor(r() * 12); dy = dx * (0.5 + r() * 1.1) * st; }
      else { dx = 3 + Math.floor(r() * 4); dy = -Math.min(y - p.y - 2, 2 + r() * 6); if (dy > 0) dy = 0; }
      for (let i = 1; i <= dx; i++) put(x + dir * i, y + dy * i / dx);
      x += dir * dx; y += dy; }
  }
  return h;
}
function slopes(h, W, rad, span) {
  const hs = new Float32Array(W), s = new Float32Array(W);
  for (let x = 0; x < W; x++) { let a = 0; for (let k = -rad; k <= rad; k++) a += h[mod(x + k, W)]; hs[x] = a / (rad * 2 + 1); }
  for (let x = 0; x < W; x++) s[x] = (hs[mod(x + span, W)] - hs[mod(x - span, W)]) / (span * 2);
  return s;
}
const tri = (v, p) => Math.abs(mod(v, p) / p * 2 - 1) * 2 - 1;

/** Paint one mountain mass under skyline h. Faces left of each crest catch the light; blocks are split by cracks. */
export function cliffs(b, h, o) {
  const W = b.w, H = b.h, sB = slopes(h, W, o.smoothBig ?? 9, 3), sS = slopes(h, W, 2, 2), lean = fbm1(o.seed, W, 6, 2), ramp = o.ramp, top = ramp.length - 1;
  const gw = o.cell[0], gh = o.cell[1], nx = Math.round(W / gw), cw = W / nx;
  const pt = (ix, iy) => [(ix + 0.5 + (hash(mod(ix, nx), iy, o.seed + 1) - 0.5) * 0.85) * cw, (iy + 0.5 + (hash(mod(ix, nx), iy, o.seed + 2) - 0.5) * 0.85) * gh];
  for (let x = 0; x < W; x++) for (let y = Math.max(0, Math.ceil(h[x])); y < H; y++) {
    const d = y - h[x], xs = x + d * (0.22 + 0.4 * lean(x)) + tri(d + x * 0.3, 22) * 2.5, big = sB[mod(Math.round(xs), W)], small = sS[mod(Math.round(x + d * 0.12), W)];
    let t = o.base + (big < -0.18 ? o.contrast : big > 0.18 ? -o.contrast : 0) + (small < -0.35 ? 0.45 : small > 0.35 ? -0.45 : 0);
    // which block of rock
    const gx = Math.floor(x / cw), gy = Math.floor(y / gh); let f1 = 1e9, f2 = 1e9, id1 = 0, id2 = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const [px, py] = pt(gx + i, gy + j), dd = Math.hypot(x - px, (y - py) * (o.squash ?? 1)), id = mod(gx + i, nx) * 4096 + gy + j;
      if (dd < f1) { f2 = f1; id2 = id1; f1 = dd; id1 = id; } else if (dd < f2) { f2 = dd; id2 = id; } }
    t += (hash(id1, 3, o.seed) - 0.5) * (o.jitter ?? 1.2);
    if (o.haze) t += o.haze(y, d);
    let idx = Math.round(clamp(t, o.min ?? 1, o.max ?? top));
    const crack = o.cracks && f2 - f1 < 1.15 && hash(Math.min(id1, id2), Math.max(id1, id2), o.seed + 5) < o.cracks && d > 1;
    if (crack) idx = Math.max(o.crackMin ?? 0, idx - (o.crackDrop ?? (idx >= top - 1 ? 3 : 2)));
    else if (o.cracks && f2 - f1 < 2.6 && f2 - f1 >= 1.15 && hash(Math.min(id1, id2), Math.max(id1, id2), o.seed + 5) < o.cracks && hash(id1, 7, o.seed) < 0.5 && d > 2) idx = Math.min(o.max ?? top, idx + 1);
    if (d < 1 && big <= 0.18) idx = Math.min(o.rim ?? top, idx + 1);
    if (o.snow) { const sn = o.snow(x, y, d, big); if (sn) { b.d[y * W + x] = sn; continue; } }
    b.d[y * W + x] = o.fade ? o.fade(x, y, ramp[idx], idx) : ramp[idx];
  }
}
/** A charred tree: a bare spike with stubs of branches, or a broken snag. Stands on (x, y). */
export function snag(b, r, x, y, h, col, { lean = 0, green = null } = {}) {
  const kind = r(), top = y - h;
  if (kind < 0.62) {          // spike of a burnt conifer
    for (let j = 0; j <= h; j++) { const xx = Math.round(x + lean * (h - j) / h * (h * 0.25)); b.px(xx, top + j, col); if (h > 12 && j > h * 0.55) b.px(xx + 1, top + j, col); }
    const n = Math.max(2, Math.round(h / 3.2)); for (let k = 0; k < n; k++) { const j = Math.round(h * (0.16 + 0.62 * k / n)), len = Math.max(1, Math.round((1 + (j / h) * h * 0.24) * (0.6 + r() * 0.7))), side = (k + (r() < 0.3 ? 1 : 0)) % 2 ? 1 : -1, bx = Math.round(x + lean * (h - j) / h * (h * 0.25));
      for (let i = 1; i <= len; i++) b.px(bx + side * i, top + j + Math.floor(i / 2), col); }
    if (green && h > 6) { for (let j = 2; j < Math.min(h - 2, 9); j++) { const wd = 1 + Math.floor(j / 3); b.rect(x - wd, top + j, wd * 2 + 1, 1, j % 3 === 2 ? green[1] : green[0]); } }
  } else if (kind < 0.88) {   // snag: thick stump, torn top, one crooked limb
    const hh = Math.max(3, Math.round(h * 0.62)), wd = h > 10 ? 2 : 1; b.rect(x, y - hh, wd, hh + 1, col); b.px(x + (r() < 0.5 ? 0 : wd - 1), y - hh - 1, col); if (r() < 0.6) b.px(x, y - hh - 2, col);
    const j = Math.round(hh * 0.45), side = r() < 0.5 ? 1 : -1, len = 2 + Math.floor(r() * Math.max(1, h * 0.25)); for (let i = 1; i <= len; i++) b.px(x + (side > 0 ? wd - 1 : 0) + side * i, y - j - i + (i > len - 2 ? 1 : 0), col); b.px(x + (side > 0 ? wd - 1 : 0) + side * len, y - j - len - 1, col);
  } else {                    // fallen: a trunk leaning hard over
    const len = Math.max(4, Math.round(h * 0.8)), side = r() < 0.5 ? 1 : -1; for (let i = 0; i <= len; i++) b.px(x + side * i, y - Math.round(i * 0.45), col); b.px(x + side * (len >> 1), y - Math.round(len * 0.22) - 1, col); b.px(x + side * (len >> 1) + side, y - Math.round(len * 0.22) - 2, col);
  }
}
/** Dead trees along the flat steps of a skyline. */
function snagsOn(b, h, r, col, minRun = 5) {
  const W = b.w; let run = 0;
  for (let x = 0; x < W + 40; x++) { const a = h[mod(x, W)], n = h[mod(x + 1, W)];
    if (Math.abs(a - n) < 0.7) { run++; continue; }
    if (run >= minRun) { const x0 = x - run, y = Math.round(h[mod(x0 + 1, W)]); for (let i = 2; i < run - 1; i += 3 + Math.floor(r() * 7)) if (r() < 0.7) snag(b, r, mod(x0 + i, W), y - 1, 4 + Math.floor(r() * 6), col); }
    run = 0; }
}

// sooty, dusk-lit: the cover's pinks and lavenders after the fire
const MID = R('201 212 312 323 423 434');
export function makeMid() {
  const W = 1024, H = 200, b = new Bmp(W, H), r = rng(808);
  // a few tall crags with long low ground between them, so the city shows over most of the width
  const backPeaks = [[150, 16, 2.3], [188, 56, 1.8], [118, 78, 1.5], [560, 30, 2.3], [592, 66, 1.7], [884, 58, 1.8], [912, 24, 2.4], [944, 80, 1.5]].map(([x, y, steep]) => ({ x, y, steep }));
  const frontPeaks = [[30, 100, 0.5], [120, 88, 0.7], [226, 92, 0.6], [330, 98, 0.5], [424, 90, 0.6], [520, 96, 0.5], [610, 86, 0.7], [706, 100, 0.5], [800, 92, 0.6], [900, 88, 0.7], [984, 96, 0.5]].map(([x, y, steep]) => ({ x, y, steep }));
  const hb = craggy(r, W, backPeaks, 122), hf = craggy(r, W, frontPeaks, 116);
  const mist = (x, y, c) => (y > 176 ? MID[0] : c);
  cliffs(b, hb, { seed: 50, ramp: MID, base: 2.9, contrast: 0.7, cell: [15, 12], jitter: 0.8, cracks: 0.5, min: 1, max: 4, rim: 5, crackDrop: 1, crackMin: 0, haze: (y, d) => -Math.min(0.6, d / 200), fade: mist });
  snagsOn(b, hb, r, md('101'));
  cliffs(b, hf, { seed: 60, ramp: MID, base: 2.3, contrast: 0.75, cell: [19, 14], jitter: 0.9, cracks: 0.62, min: 0, max: 3, rim: 4, crackDrop: 1, crackMin: 0, haze: (y, d) => -Math.min(0.8, d / 120), fade: mist });
  snagsOn(b, hf, r, md('101'));
  // ledges inside the faces, a dead tree on some
  const ridge = x => Math.min(hb[mod(x, W)], hf[mod(x, W)]);
  for (let i = 0; i < 40; i++) { const x0 = Math.floor(r() * W), len = 7 + Math.floor(r() * 16), y = Math.floor(ridge(x0) + 8 + r() * 70); if (y > 170) continue; let ok = true; for (let k = -2; k <= len + 2; k++) if (ridge(x0 + k) > y - 5) ok = false; if (!ok) continue;
    for (let k = 0; k < len; k++) { const xx = mod(x0 + k, W), cur = MID.indexOf(b.get(xx, y)); if (cur < 0) continue; b.px(xx, y, MID[Math.min(4, cur + 1)]); b.px(xx, y + 1, MID[Math.max(0, cur - 1)]); }
    if (r() < 0.5) snag(b, r, mod(x0 + 2 + Math.floor(r() * (len - 3)), W), y - 1, 4 + Math.floor(r() * 5), md('101')); }
  const sample = []; for (let x = 0; x < W; x += 4) sample.push(Math.round(Math.min(ridge(x), ridge(x + 1), ridge(x + 2), ridge(x + 3))));
  return { bmp: b, ridge: sample };
}

/** Burnt forest hills: ash ridges one behind another, each with its charred trees against the paler one behind; embers, and places for fires. */
export function makeForest(kind) {
  const near = kind === 'near', W = near ? 1024 : 768, H = near ? 130 : 150, b = new Bmp(W, H), r = rng(near ? 91 : 57);
  // ridge tones from the back row to the front; ash that catches the glow; trunks
  const tones = near ? R('211 201 101 100 100 000') : R('322 312 212 211 201 101'), ash = near ? R('322 211 211 201 101 100') : R('433 322 322 312 211 211'), wood = near ? R('101 100 000 000 000 000') : R('212 211 101 101 100 000');
  const green = near ? R('011 021') : R('021 132'), rows = 6, fires = [];
  const hill = fbm1(near ? 3 : 8, W, near ? 4 : 5, 3), lump = fbm1(near ? 5 : 6, W, 22, 2), patch = noise2(near ? 21 : 22, W, 70, 9);
  const top = near ? 22 : 18, amp = near ? 13 : 11; let yoff = 0;
  for (let k = 0; k < rows; k++) { const g = k / (rows - 1), line = x => top + hill(x + k * 61) * amp * (1 - g * 0.45) + lump(x + k * 97) * (1.5 + g * 1.5) + yoff, th = (near ? 9 : 7) + k * (near ? 5 : 4);
    // the ground of this ridge, with drifts of paler ash near its crest
    for (let x = 0; x < W; x++) { const y0 = Math.round(line(x)); for (let y = Math.max(0, y0); y < H; y++) { const d = y - y0; b.d[y * W + x] = d === 0 && patch(x, k * 20) > 0.42 ? ash[k] : d > 1 && d < 5 + k && patch(x + d * 3, k * 20 + d * 0.9) > 0.68 ? ash[k] : tones[k]; } }
    // its trees, biggest in the nearest rows; a very few still have some green on them
    const hgt = (near ? 9 : 5) + k * (near ? 3.2 : 2), step = (near ? 5 : 4) + k * 1.1;
    for (let x = r() * step; x < W; x += step * (0.5 + r() * 1.1)) { if (patch(x, k * 31 + 5) > 0.74) { x += step * 2; continue; } const xi = Math.round(x), h = Math.round(hgt * (0.55 + r() * 0.8)), keep = r() < 0.022;
      for (const ox of [0, -W, W]) { const rr = rng(1 + xi * 7 + k * 131); snag(b, rr, xi + ox, Math.round(line(xi)) + 1, h, wood[k], { lean: (hash(xi, k) - 0.5) * 0.8, green: keep ? green : null }); } }
    // embers in the ash, and now and then something still burning
    for (let i = 0; i < (near ? 26 : 20); i++) { const x = Math.floor(r() * W), y = Math.round(line(x)) + 1 + Math.floor(r() * (th - 2)); if (y >= H) continue; const c = md(r() < 0.3 ? '740' : r() < 0.6 ? '720' : '510'); b.px(x, y, c); if (r() < 0.35) b.px(mod(x + 1, W), y, md('510')); }
    if (k >= 1 && k <= 4) for (let i = 0; i < 2; i++) { const x = Math.floor(((i + r() * 0.8) / 2) * W + k * 53) % W; if (x > 12 && x < W - 12) { const y = Math.round(line(x)) + 2; fires.push([x, y, k >= 3 ? 1 : 0]); b.rect(x - 2, y, 5, 1, md('510')); b.px(x - 3, y + 1, md('720')); b.px(x + 2, y + 1, md('720')); } }
    yoff += th;
  }
  return { bmp: b, fires };
}
/** A small fire with its thread of smoke: 8 looping frames, two sizes one above the other, cells 24x48 with the foot at (12,46). */
export function makeFire() {
  const frames = [], warm = R('510 720 740 760 774'), smoke = R('101 211 322');
  for (let f = 0; f < 8; f++) { const b = new Bmp(24, 96);
    for (const [oy, sz] of [[0, 0.62], [48, 1]]) {
      plume(b, f, 8, { N: 6, ramp: smoke, opts: { amp: 0.8, soft: 0 }, path: s => [12 - 7 * s * sz + Math.sin(s * 8 + sz) * 1.5, oy + 46 - 9 * sz - 30 * sz * Math.pow(s, 0.85)], rad: s => (1.2 + 2.6 * s * sz) * (1 - 0.6 * smooth((s - 0.55) / 0.45)), tone: s => 0.4 + 1.8 * s, alpha: s => (s > 0.92 ? 0 : 1) });
      flame(b, 12, oy + 46, 4.5 * sz, 11 * sz, f, 8, 5 + oy, { ramp: warm }); flame(b, 12 - 3 * sz, oy + 46, 2.5 * sz, 6 * sz, f, 8, 6 + oy, { ramp: warm, lean: -0.3 }); }
    frames.push(b); }
  return hstack(frames);
}
