// Level 2 "The Burning Peak": ground textures (img/sprites/terrain/m_*.png), the vine track, plants and
// level objects (img/sprites/mountain.png). After the pyramid's crash the mountain is burnt: pale ash over scorched
// crust, the cover's pink-lavender rock gone dusky, dead vines, charred snags. Greens are all but gone.
import { Bmp, C, R, Sheet, md, rng } from './lib.js';

const OL = md('001');                                   // outline of foreground objects (as items.js)
const PO = md('101');                                   // prop outline: dark plum, softer
const WH = C('#ffffff');
//                 dark ............................ light
const PK = R('100 101 201 312 423 534 645');            // cliff rock: the cover's pink, dusky and sooty
const LV = R('102 213 324 435 546');                    // lavender stones / shaded rock
const GR = R('100 100 211 211 322 544 665 776');        // scorched crust under pale ash (where the turf was)
const MS = R('000 100 100 211 433 665 776');            // charred moss: black to ash
const NV = R('000 100 101 201 212 323');                // forest earth, burnt black
const GY = R('112 223 334 445 556 667 777');            // grey stone of objects (crate, boulder, pillar)
const GS = R('001 112 223 334 445 556 667');            // summit ground: the same stone, a step darker
const SD = R('100 210 321 432 543 665 776');            // shore: dark sand, ash on top
const BR = R('000 100 210 321 432 543 654');            // scorched bark and wood
const VN = R('100 100 210 321 432 543 654 665 776');    // the dead vine: dark underside to ash-tan and bone
const RD = R('200 400 600 700 733 755');
const CR = R('432 543 654 765 776 777');                // cream
const YL = R('310 520 740 760 770 775 777');
const FI = R('300 500 710 730 750 770 775');
const TL = R('011 033 055 077 477 677');                // glow: crystals, mushrooms
// muted ramps for scenery
const FL = R('100 201 211 322 433');                    // burnt scenery: charcoal
const FY = R('100 211 322 433 544');                    // dry brush, ash tufts
const BK = R('100 201 311 422 533');                    // charred trunks
const RK = R('101 212 323 434 545 656');                // sooty lavender rock
const WD = R('101 212 323 434 545');                    // weathered dead wood
const CH = R('100 211 322 433');                        // charred

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** wrap-around pixel writer (as terrain.js) */
function wrapper(b) {
  const W = b.w, H = b.h, m = (v, n) => ((Math.round(v) % n) + n) % n;
  const o = {
    px: (x, y, c) => { b.d[m(y, H) * W + m(x, W)] = C(c); },
    pxc: (x, y, c) => { y = Math.round(y); if (y >= 0 && y < H) b.d[y * W + m(x, W)] = C(c); },
    get: (x, y) => b.d[m(y, H) * W + m(x, W)],
    getc: (x, y) => (y >= 0 && y < H ? b.d[Math.round(y) * W + m(x, W)] : 0),
    rect: (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.px(x + i, y + j, c); },
    rectc: (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.pxc(x + i, y + j, c); },
    /** replace only pixels that currently have colour `from` (or any of an array) */
    on: (x, y, from, c) => { const g = o.get(x, y); if (Array.isArray(from) ? from.includes(g) : g === from) o.px(x, y, c); },
  };
  return o;
}
/** jittered grid of points, for periodic cell patterns */
function jitter(W, H, nx, ny, r, j = 0.8) { const out = []; for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) out.push([(a + 0.5 + (r() - 0.5) * j + (b % 2) * 0.5) * W / nx, (b + 0.5 + (r() - 0.5) * j) * H / ny]); return out; }
/** periodic nearest-site map. blocky = 0 (round cells) .. 1 (cells with straight and 45 degree edges) */
function cellMap(W, H, sites, kx = 1, ky = 1, blocky = 1) {
  const id = new Int16Array(W * H), ux = new Float32Array(W * H), uy = new Float32Array(W * H), gap = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let b1 = 1e9, b2 = 1e9, bi = 0, bx = 0, by = 0;
    for (let i = 0; i < sites.length; i++) { let dx = x - sites[i][0], dy = y - sites[i][1]; dx -= Math.round(dx / W) * W; dy -= Math.round(dy / H) * H;
      const ax = Math.abs(dx) * kx, ay = Math.abs(dy) * ky, d = blocky * (Math.max(ax, ay) * 0.6 + (ax + ay) * 0.4) + (1 - blocky) * Math.hypot(ax, ay);
      if (d < b1) { b2 = b1; b1 = d; bi = i; bx = dx; by = dy; } else if (d < b2) b2 = d; }
    const o = y * W + x; id[o] = bi; ux[o] = bx; uy[o] = by; gap[o] = b2 - b1; }
  const m = (v, n) => ((v % n) + n) % n;
  return { id, ux, uy, gap, at: (x, y) => id[m(y, H) * W + m(x, W)] };
}
/** cracked, faceted rock over a whole bitmap. pal = { lit, shade, hi, crack, deep } */
function facets(b, cm, r, pal, n, { pLit = 0.6, pCrack = 0.8, hatch = 0 } = {}) {
  const W = b.w, H = b.h, tone = [], w = wrapper(b); for (let i = 0; i < n; i++) tone.push(r() < pLit);
  const pair = (a, c) => (((Math.min(a, c) * 31 + Math.max(a, c) * 17) % 10) / 10) < pCrack;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = cm.id[y * W + x], rt = cm.at(x + 1, y), dn = cm.at(x, y + 1), lf = cm.at(x - 1, y), up = cm.at(x, y - 1);
    let c = tone[i] ? pal.lit : pal.shade;
    if (rt !== i && pair(i, rt)) c = pal.crack; else if (dn !== i && pair(i, dn)) c = pal.crack;
    else if ((lf !== i && pair(i, lf)) || (up !== i && pair(i, up))) c = tone[i] ? pal.hi : pal.lit;
    b.d[y * W + x] = C(c); }
  // short strokes along the strata so that large facets are not flat
  for (let k = 0; k < hatch; k++) { const x = (r() * W) | 0, y = (r() * H) | 0, len = 2 + ((r() * 5) | 0), from = w.get(x, y); if (from !== pal.lit && from !== pal.shade) continue; const to = from === pal.lit ? pal.shade : pal.deep || pal.crack;
    for (let i = 0; i < len; i++) w.on(x + i, y, from, to); if (r() < 0.4) for (let i = 1; i < len - 1; i++) w.on(x + i + 1, y + 1, from, to); }
}
/** small embedded stone (wraps) */
function stone(w, cx, cy, rx, ry, [dark, mid, light, hi]) {
  for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) { const u = (x - cx) / rx, v = (y - cy) / ry, q = u * u + v * v; if (q > 1) continue;
    const l = -u * 0.55 - v * 0.7; w.px(x, y, q > 0.62 && l < -0.25 ? dark : l > 0.45 ? light : mid); }
  if (hi) w.px(Math.round(cx - rx * 0.4), Math.round(cy - ry * 0.5), hi);
}
/** meandering root or crack (wraps). th 1 or 2 */
function root(w, r, x, y, len, dx, dy, cols, th = 1, clampY = false) {
  const P = clampY ? w.pxc : w.px;
  for (let i = 0; i < len; i++) { P(x, y, cols[0]); if (th > 1) P(x, y + 1, cols[1] || cols[0]); const t = r(); x += dx; if (t < Math.abs(dy)) y += Math.sign(dy); else if (t > 0.86) y -= Math.sign(dy) || 1; if (r() < 0.1) x -= dx; }
  return [x, y];
}

// ====================================================================== A. terrain textures
const PINK = { lit: PK[4], shade: PK[3], hi: PK[5], crack: PK[2], deep: PK[2] };

/** CLIFF deck: a turf lip over pale pink cap rock */
function deck() {
  const W = 192, b = new Bmp(W, 28), w = wrapper(b), r = rng(101);
  b.rect(0, 0, W, 28, PK[4]);
  // recessed rock below the cap, in the fill's tones
  for (let i = 0; i < 22; i++) { const x = (r() * W) | 0, y = 20 + ((r() * 8) | 0), len = 5 + ((r() * 12) | 0); w.rectc(x, y, len, 1, md('323')); if (r() < 0.6) w.rectc(x + 2, y + 1, len - 3, 1, md('323')); }
  // cap stratum: slabs of pale rock split by slanting cracks, ragged lower edge
  let x = 0; const blocks = [];
  while (x < W) { let bw = 13 + ((r() * 22) | 0); if (W - (x + bw) < 12) bw = W - x; blocks.push([x, bw, 14 + ((r() * 7) | 0), (r() - 0.5) * 0.9]); x += bw; }
  blocks.forEach(([x0, bw, yb, sl], k) => { const sl2 = blocks[(k + 1) % blocks.length][3];
    for (let y = 3; y <= yb + 1; y++) { const xa = x0 + Math.round((y - 9) * sl), xb = x0 + bw + Math.round((y - 9) * sl2);
      for (let xx = xa; xx < xb; xx++) { const i = xx - xa, e = Math.min(i, xb - 1 - xx);
        if (y === yb + 1) { if (e >= 2) w.pxc(xx, y, PK[2]); continue; } if (y === yb && e < 2) { w.pxc(xx, y, PK[2]); continue; }
        let c = PK[5]; if (y >= yb - 1) c = PK[4]; if (i === 0 && y < yb - 1) c = PK[6]; if (xx === xb - 1) c = PK[2]; else if (xx === xb - 2 && y > 6) c = PK[4]; w.pxc(xx, y, c); } }
    for (let i = 3; i < bw - 3; i++) if (r() < 0.7) w.pxc(x0 + i + Math.round((yb - 7) * sl), yb + 2, PK[3]);
    // a split across the bigger slabs, short strata strokes
    if (bw > 22) { const sy = 9 + ((r() * 3) | 0), a = x0 + 2 + ((r() * 4) | 0), len = bw - 6 - ((r() * 6) | 0); for (let i = 0; i < len; i++) { const yy = sy + (i > len * 0.5 ? 1 : 0); if (w.getc(a + i, yy) === PK[5]) { w.pxc(a + i, yy, PK[3]); if (w.getc(a + i, yy + 1) === PK[5]) w.pxc(a + i, yy + 1, PK[6]); } } }
    for (let j = 0; j < bw / 8; j++) { const sx = x0 + 3 + ((r() * (bw - 8)) | 0), sy = 8 + ((r() * Math.max(1, yb - 11)) | 0), len = 2 + ((r() * 4) | 0), c = r() < 0.5 ? PK[6] : PK[4]; for (let i = 0; i < len; i++) if (w.getc(sx + i, sy) === PK[5]) w.pxc(sx + i, sy, c); } });
  // soot run down from the burnt crust
  for (const sx of [10, 37, 58, 90, 122, 150, 181]) { const len = 4 + ((sx * 3) % 4); for (let j = 0; j < len; j++) { if (w.getc(sx, 6 + j) === PK[5]) w.pxc(sx, 6 + j, PK[4]); if (j < len - 2 && w.getc(sx + 1, 6 + j) === PK[5]) w.pxc(sx + 1, 6 + j, PK[4]); } }
  // crust: ash on rows 0..2, scorched crust below it with a short ragged edge
  const tb = new Array(W), sh = new Array(W); x = 0; let n = 0;
  while (x < W) { const bw = 2 + ((r() * 4) | 0), len = 1 + ((r() * 4) | 0), lean = r() < 0.5; for (let i = 0; i < bw && x + i < W; i++) { const k = lean ? i : bw - 1 - i; tb[x + i] = 4 + Math.max(1, len - k * 2); sh[x + i] = (n % 3 === 0 ? 2 : n % 3 === 1 ? 0 : 1) + (i === bw - 1 ? 10 : 0); } x += bw; n++; }
  for (x = 0; x < W; x++) { for (let y = 0; y <= tb[x]; y++) { let c = y === 0 ? GR[7] : y === 1 ? GR[6] : y === 2 ? GR[5] : y < 5 ? GR[4] : [GR[4], GR[3], GR[5]][sh[x] % 10]; if (y >= 5 && sh[x] >= 10) c = GR[2]; if (y === tb[x] && y > 5) c = sh[x] >= 10 ? GR[2] : GR[3]; b.px(x, y, c); }
    if (b.get(x, tb[x] + 1) !== PK[2]) b.px(x, tb[x] + 1, PK[3]); }
  // tufts in the turf: light ticks and darker roots of blades
  for (let i = 0; i < 44; i++) { const tx = (r() * W) | 0; if (r() < 0.5) { w.pxc(tx, 2, GR[6]); w.pxc(tx + 1, 3, GR[5]); } else { w.pxc(tx, 3, GR[3]); w.pxc(tx, 4, GR[3]); if (r() < 0.5) w.pxc(tx + 1, 4, GR[3]); } }
  for (let i = 0; i < 9; i++) { const tx = (r() * W) | 0; w.rectc(tx, 1, 2 + ((r() * 3) | 0), 1, GR[7]); }
  // little flowers on the lip
  for (const sx of [23, 77, 131, 168]) { w.pxc(sx, 2, md('100')); w.pxc(sx, 3, md('100')); w.pxc(sx + 1, 4, md('100')); w.pxc(sx - 1, 3, md('211')); }
  w.pxc(104, 3, md('352')); w.pxc(105, 2, md('473')); w.pxc(105, 3, md('241'));
  return b;
}

/** CLIFF fill: big blocky facets of pink rock, plum cracks, a few ledges and stones */
function fill() {
  const W = 256, H = 256, b = new Bmp(W, H), w = wrapper(b), r = rng(211), LVP = md('323');
  // large calm facets: pink, some turned a little toward lavender; soft cracks, only a few deep
  const sites = jitter(W, H, 6, 7, r, 0.9), cm = cellMap(W, H, sites, 1, 1.2), n = sites.length, tone = sites.map(() => r());
  const deep = (a, c) => ((Math.min(a, c) * 13 + Math.max(a, c) * 7) % 10) < 3, seam = (a, c) => ((Math.min(a, c) * 31 + Math.max(a, c) * 17) % 10) < 8;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = cm.id[y * W + x], rt = cm.at(x + 1, y), dn = cm.at(x, y + 1), lf = cm.at(x - 1, y), up = cm.at(x, y - 1), lit = tone[i] > 0.4;
    let c = lit ? PK[4] : tone[i] > 0.12 ? LVP : PK[3]; const o = rt !== i ? rt : dn !== i ? dn : -1;
    if (o >= 0 && seam(i, o)) c = deep(i, o) ? PK[2] : PK[3]; else if (lit && ((lf !== i && deep(i, lf)) || (up !== i && deep(i, up)))) c = PK[5];
    b.d[y * W + x] = C(c); }
  // strata strokes
  for (let k = 0; k < 150; k++) { const x = (r() * W) | 0, y = (r() * H) | 0, len = 3 + ((r() * 7) | 0), from = w.get(x, y); if (from !== PK[4] && from !== LVP) continue; const to = from === PK[4] ? LVP : PK[3]; for (let i = 0; i < len; i++) w.on(x + i, y, from, to); if (r() < 0.4) for (let i = 1; i < len - 1; i++) w.on(x + i + 1, y + 1, from, to); }
  // ledges: a lit lip with shadow under it
  for (const [x0, y0, len] of [[14, 36, 40], [150, 22, 30], [96, 84, 52], [208, 110, 36], [30, 150, 34], [140, 176, 46], [66, 226, 30], [222, 214, 28]]) { for (let i = 0; i < len; i++) { const e = Math.min(i, len - 1 - i), dy = e < 3 ? 1 : 0; w.px(x0 + i, y0 + dy, PK[5]); w.px(x0 + i, y0 + 1 + dy, PK[2]); if (e > 2) w.px(x0 + i, y0 + 2, e > 5 && r() < 0.8 ? PK[2] : PK[3]); if (e > 6 && r() < 0.6) w.px(x0 + i, y0 + 3, PK[3]); if (e > 9 && r() < 0.4) w.px(x0 + i, y0 + 4, PK[3]); }
    if (len > 32) { const tx = x0 + 5 + ((r() * (len - 10)) | 0); w.px(tx, y0 - 1, GR[3]); w.px(tx + 1, y0 - 2, GR[4]); w.px(tx + 2, y0 - 1, GR[3]); w.px(tx + 1, y0 - 1, GR[3]); } }
  // embedded stones: lavender and pale pink, different sizes, some in pairs
  for (const [sx, sy, rx, ry, k] of [[52, 18, 5, 3.4, 0], [60, 22, 2.4, 1.8, 1], [196, 62, 4, 3, 1], [22, 96, 6, 3.6, 1], [118, 128, 3, 2.2, 0], [182, 150, 7, 4, 0], [190, 157, 2.6, 2, 1], [84, 196, 4.4, 3, 1], [240, 240, 3.4, 2.4, 0], [12, 222, 3, 2, 0]]) { stone(w, sx, sy, rx, ry, k ? [PK[2], PK[3], PK[5], PK[6]] : [LV[1], LV[2], LV[3], LV[4]]); for (let i = -rx; i <= rx; i++) w.on(sx + i, sy + Math.ceil(ry) + 1, [PK[4], PK[3], PK[5], LVP], PK[2]); }
  return b;
}

/** FOREST FLOOR deck: thick moss with a smooth running line, over navy earth with roots and stones */
function deck2() {
  const W = 192, b = new Bmp(W, 28), w = wrapper(b), r = rng(307);
  b.rect(0, 0, W, 28, NV[2]);
  for (let i = 0; i < 40; i++) { const x = (r() * W) | 0, y = 12 + ((r() * 16) | 0), len = 4 + ((r() * 10) | 0), c = y < 18 && r() < 0.6 ? NV[3] : NV[1]; w.rectc(x, y, len, 1, c); if (r() < 0.6) w.rectc(x + 1, y + 1, len - 2, 1, c); }
  // buried stones
  for (const [sx, sy, rx, ry] of [[20, 20, 4, 2.6], [66, 23, 5, 3], [101, 18, 3, 2.2], [143, 22, 4.5, 2.8], [178, 19, 3, 2]]) { stone(w, sx, sy, rx, ry, [NV[1], NV[4], NV[5], md('345')]); for (let i = -rx + 1; i < rx; i++) w.pxc(sx + i, sy + Math.ceil(ry) + 1, NV[0]); }
  // moss: lumps along the lower edge
  const e = new Array(W).fill(8), lum = []; let x = 0;
  while (x < W) { let lw = 9 + ((r() * 12) | 0); if (W - (x + lw) < 9) lw = W - x; const h = 2 + r() * 3.4; lum.push([x, lw, h]); for (let i = 0; i < lw; i++) { const u = (i + 0.5 - lw / 2) / (lw / 2); e[x + i] = Math.round(8 + h * Math.sqrt(Math.max(0, 1 - u * u))); } x += lw; }
  for (x = 0; x < W; x++) { for (let y = 0; y <= e[x]; y++) b.px(x, y, y === 0 ? MS[6] : y === 1 ? MS[5] : y < 4 ? MS[4] : y === e[x] ? MS[1] : y >= e[x] - 1 ? MS[2] : MS[3]);
    b.px(x, e[x] + 1, NV[0]); if (e[x] > 10 || x % 5 < 2) b.px(x, e[x] + 2, NV[1]); }
  // soft shading on each lump: a light dab upper left, dark crease between lumps
  for (const [x0, lw, h] of lum) { for (let y = 5; y < 9; y++) w.pxc(x0, y, MS[2]); w.pxc(x0 + 1, 8, MS[2]);
    if (lw > 11) { const hx = x0 + 3 + ((r() * 3) | 0); w.rectc(hx, 5, 3 + ((r() * 3) | 0), 1, MS[4]); w.rectc(hx + 1, 6, 2, 1, MS[4]); w.pxc(x0 + lw - 4, 6 + Math.round(h / 2), MS[2]); w.pxc(x0 + lw - 5, 7 + Math.round(h / 2), MS[2]); } }
  // the running line: one clean darker seam under the bright edge, broken now and then
  for (x = 0; x < W; x++) if (x % 37 > 3) b.px(x, 4, MS[4]);
  for (let i = 0; i < 12; i++) { const tx = (r() * W) | 0; w.rectc(tx, 1, 3 + ((r() * 4) | 0), 1, MS[6]); }
  // flowers in the moss
  for (const [ex, ey, len] of [[28, 23, 5], [112, 25, 6], [160, 22, 4]]) for (let i = 0; i < len; i++) { const yy = ey + (i > len / 2 ? 1 : 0), e = Math.min(i, len - 1 - i); w.pxc(ex + i, yy, e === 0 ? md('300') : e === 1 ? FI[2] : FI[4]); w.pxc(ex + i, yy - 1, NV[0]); }
  w.pxc(74, 6, md('352')); w.pxc(75, 5, md('473')); w.pxc(75, 6, md('241'));
  // roots: out of the moss, down into the earth
  for (const [rx, dir, len] of [[8, 1, 16], [40, -1, 12], [52, 1, 20], [86, 1, 13], [117, -1, 18], [150, 1, 15], [171, -1, 11]]) { let px = rx, py = e[rx] + 1; for (let i = 0; i < len; i++) { w.pxc(px, py, i < len - 3 ? BR[3] : BR[2]); w.pxc(px, py + 1, BR[1]); px += dir; if (r() < 0.55) py++; if (py > 26) break; } }
  return b;
}

/** FOREST FLOOR fill: quiet navy earth, roots, buried stones, a hint of glowing mushrooms */
function fill2() {
  const W = 256, H = 256, b = new Bmp(W, H), w = wrapper(b), r = rng(331), RT = [md('211'), md('100')];
  b.rect(0, 0, W, H, NV[2]);
  // soft horizontal blotches: darker pockets and teal seams
  for (let i = 0; i < 130; i++) { const x = (r() * W) | 0, y = (r() * H) | 0, rx = 5 + r() * 13, ry = 1.5 + r() * 2.8, c = i % 3 === 0 ? NV[3] : NV[1];
    for (let j = -Math.ceil(ry); j <= ry; j++) { const hw = rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)); for (let k = -hw; k <= hw; k++) w.px(x + k, y + j, c); } }
  // roots, dull so that they do not draw the eye
  for (const [x0, y0, len, dx, dy] of [[5, 14, 70, 1, 0.22], [150, 30, 90, -1, 0.3], [40, 76, 60, 1, 0.16], [230, 96, 64, 1, 0.3], [120, 140, 84, -1, 0.2], [10, 180, 50, 1, 0.34], [170, 204, 76, 1, 0.18], [90, 236, 44, -1, 0.26]]) { const [ex, ey] = root(w, r, x0, y0, len, dx, dy, RT, 2); root(w, r, x0 + dx * (len >> 1), y0 + Math.round(len * dy / 2) + 2, 10 + ((r() * 10) | 0), dx, 0.6, [RT[1]]); w.px(ex, ey, RT[1]); }
  for (let i = 0; i < 16; i++) root(w, r, (r() * W) | 0, (r() * H) | 0, 10 + ((r() * 12) | 0), r() < 0.5 ? 1 : -1, 0.5, [NV[0]]);
  // stones
  for (let i = 0; i < 22; i++) { const sx = (r() * W) | 0, sy = (r() * H) | 0, rx = 2.6 + r() * 4.6, ry = rx * (0.55 + r() * 0.15); stone(w, sx, sy, rx, ry, [NV[1], NV[4], i % 4 ? NV[4] : NV[5], null]); for (let k = -rx + 1; k < rx; k++) w.px(sx + k, sy + Math.ceil(ry) + 1, NV[0]); }
  // glowing mushrooms: tiny, in a few pockets
  for (const [ex, ey, len, dy] of [[80, 34, 12, 0.4], [20, 62, 8, -0.3], [190, 110, 14, 0.3], [46, 212, 9, 0.5], [136, 168, 11, -0.4], [226, 22, 7, 0.3], [104, 98, 6, 0]]) for (let i = 0; i < len; i++) { const yy = ey + Math.round(i * dy), e = Math.min(i, len - 1 - i); w.px(ex + i, yy, e === 0 ? md('300') : e < 3 ? FI[2] : e < 5 ? FI[3] : FI[5]); w.px(ex + i, yy - 1, NV[0]); if (e > 1) w.px(ex + i, yy + 1, md('300')); }
  return b;
}

/** SUMMIT deck: bare weathered boulder tops, bright worn edge, lichen and thin snow */
function deck3() {
  const W = 192, b = new Bmp(W, 28), w = wrapper(b), r = rng(401);
  b.rect(0, 0, W, 28, GS[2]);
  for (let i = 0; i < 24; i++) { const x = (r() * W) | 0, y = 20 + ((r() * 8) | 0), len = 4 + ((r() * 10) | 0); w.rectc(x, y, len, 1, r() < 0.5 ? GS[3] : GS[1]); }
  // weathered slabs: leaning joints, rounded lower corners, no two alike
  let x = 0; const blocks = [];
  while (x < W) { let bw = 16 + ((r() * 30) | 0); if (W - (x + bw) < 16) bw = W - x; blocks.push([x, bw, 12 + ((r() * 10) | 0), (r() - 0.5) * 0.8]); x += bw; }
  blocks.forEach(([x0, bw, yb, sl], k) => { const sl2 = blocks[(k + 1) % blocks.length][3];
    for (let y = 0; y <= yb; y++) { const xa = x0 + Math.round((y - 6) * sl), xb = x0 + bw + Math.round((y - 6) * sl2), cut = y > yb - 4 ? [4, 2, 1, 0][yb - y] : 0;
      for (let xx = xa; xx < xb; xx++) { const i = xx - xa, e = Math.min(i, xb - 1 - xx); if (e < cut) continue;
        let c = y === 0 ? md('776') : y === 1 ? md('665') : y < yb - 2 ? GS[4] : GS[3]; if (i <= cut && y > 1) c = GS[5]; if (xx >= xb - 1 - cut && y > 1) c = GS[1]; else if (xx === xb - 2 - cut && y > 2) c = GS[3]; if (y === yb) c = GS[1];
        w.pxc(xx, y, c); } }
    for (let i = 3; i < bw - 3; i++) w.pxc(x0 + i + Math.round((yb - 5) * sl), yb + 1, GS[0]);
    // weathering: soft patches on the slab, a crack
    for (let j = 0; j < bw / 8; j++) { const sx = x0 + 3 + ((r() * (bw - 9)) | 0), sy = 6 + ((r() * Math.max(1, yb - 9)) | 0), len = 3 + ((r() * 5) | 0), c = r() < 0.5 ? GS[3] : GS[5]; for (let i = 0; i < len; i++) if (w.getc(sx + i, sy) === GS[4]) w.pxc(sx + i, sy, c); }
    if (bw > 24) { let cx = x0 + 7 + ((r() * (bw - 14)) | 0); const dir = r() < 0.5 ? -1 : 1; for (let y = 2; y < yb; y++) { w.pxc(cx, y, y < 4 ? GS[3] : GS[1]); if (y > 3) w.pxc(cx + 1, y, GS[5]); if (r() < 0.55) cx += r() < 0.75 ? dir : -dir; } } });
  // lichen
  for (const [lx, ly, c1, c2] of [[12, 7, GS[2], GS[1]], [70, 9, GS[2], GS[1]], [118, 6, GS[2], GS[1]], [160, 10, GS[2], GS[1]], [96, 12, GS[2], GS[1]]]) { w.rectc(lx, ly, 3, 2, c1); w.pxc(lx + 1, ly - 1, c1); w.pxc(lx + 3, ly + 1, c1); w.pxc(lx, ly, c2); w.pxc(lx + 1, ly, c2); }
  // thin snow lying on the edge (keeps rows 0..1 bright)
  for (const [sx, len] of [[28, 22], [84, 14], [136, 30]]) for (let i = 0; i < len; i++) { const e = Math.min(i, len - 1 - i), d = e < 2 ? 1 : e < 5 ? 2 : 3 + ((i * 7) % 3 === 0 ? 1 : 0); for (let y = 0; y < d; y++) w.pxc(sx + i, y, y === 0 ? md('777') : md('776')); w.pxc(sx + i, d, md('665')); }
  // a few dry grass tufts in the joints
  for (const [bx] of blocks.filter((q, i) => i % 2 === 0)) { w.pxc(bx, 2, FY[3]); w.pxc(bx - 1, 3, FY[2]); w.pxc(bx + 1, 3, FY[3]); w.pxc(bx, 4, FY[2]); w.pxc(bx + 2, 4, FY[2]); w.pxc(bx - 2, 4, FY[1]); }
  return b;
}

/** SUMMIT fill: stacked grey boulders with dark crevices */
function fill3() {
  const W = 128, H = 128, b = new Bmp(W, H), w = wrapper(b), r = rng(431);
  const sites = jitter(W, H, 4, 5, r, 0.8), cm = cellMap(W, H, sites, 1, 1.3, 0.35);
  const tone = sites.map(() => r());
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, i = cm.id[o], g = cm.gap[o], l = (-cm.ux[o] * 0.5 - cm.uy[o] * 0.8) / 11 + (tone[i] - 0.5) * 0.5;
    b.d[o] = g < 1.3 ? GS[0] : g < 2.6 ? (l > 0 ? GS[4] : GS[1]) : l > 0.75 ? GS[4] : l > -0.2 ? GS[3] : GS[2]; }
  for (let k = 0; k < 46; k++) { const x = (r() * W) | 0, y = (r() * H) | 0, len = 2 + ((r() * 5) | 0), from = w.get(x, y), to = r() < 0.3 ? GS[4] : GS[2]; if (from !== GS[3]) continue; for (let i = 0; i < len; i++) w.on(x + i, y, GS[3], to); }
  for (let i = 0; i < 6; i++) root(w, r, (r() * W) | 0, (r() * H) | 0, 8 + ((r() * 9) | 0), r() < 0.5 ? 1 : -1, 0.7, [GS[1]]);
  for (const [lx, ly] of [[20, 44], [90, 20], [60, 100]]) { w.px(lx, ly, md('665')); w.px(lx + 1, ly, md('665')); w.px(lx + 2, ly, md('544')); }
  return b;
}

/** BEACH deck: pale sand with a bright damp edge, shells, pebbles and dune grass, over packed sand */
function deck4() {
  const W = 192, b = new Bmp(W, 28), w = wrapper(b), r = rng(811);
  // packed sand below, lighter loose sand above with a wavy boundary
  for (let x = 0; x < W; x++) { const e = Math.round(15 + 2.2 * Math.sin(x / 96 * Math.PI * 2) + 1.4 * Math.sin(x / 32 * Math.PI * 2 + 1));
    for (let y = 0; y < 28; y++) b.px(x, y, y === 0 ? SD[6] : y === 1 ? SD[5] : y < 4 ? SD[3] : y < e ? SD[4] : y === e ? SD[1] : y === e + 1 ? SD[2] : SD[2]); }
  // damp band under the edge: darker, with glints
  for (let x = 0; x < W; x++) { if ((x * 7) % 13 < 2) b.px(x, 2, SD[5]); if ((x * 5) % 17 < 3) b.px(x, 3, SD[4]); if ((x * 3) % 29 < 4) b.px(x, 4, SD[3]); }
  // wind ripples in the loose sand
  for (let i = 0; i < 26; i++) { const x = (r() * W) | 0, y = 6 + ((r() * 8) | 0), len = 5 + ((r() * 10) | 0); for (let k = 0; k < len; k++) if (w.getc(x + k, y) === SD[4]) w.pxc(x + k, y, k < len - 2 ? SD[5] : SD[3]); if (r() < 0.6) for (let k = 2; k < len; k++) if (w.getc(x + k, y + 1) === SD[4]) w.pxc(x + k, y + 1, SD[3]); }
  // packed sand: strata streaks
  for (let i = 0; i < 30; i++) { const x = (r() * W) | 0, y = 18 + ((r() * 10) | 0), len = 4 + ((r() * 12) | 0), c = r() < 0.6 ? SD[1] : SD[3]; for (let k = 0; k < len; k++) if (w.getc(x + k, y) === SD[2]) w.pxc(x + k, y, c); }
  // pebbles and buried stones
  for (const [sx, sy, rx, ry, k] of [[18, 10, 2.4, 1.6, 0], [61, 22, 4, 2.6, 0], [104, 9, 2, 1.4, 1], [139, 23, 3.4, 2.2, 0], [171, 11, 2.6, 1.6, 0], [35, 24, 2.6, 1.8, 0]]) { stone(w, sx, sy, rx, ry, k ? [LV[1], LV[2], LV[3], LV[4]] : [GY[1], GY[3], GY[4], GY[5]]); for (let i = -rx + 1; i < rx; i++) w.pxc(sx + i, sy + Math.ceil(ry) + 1, SD[1]); }
  // shells: a scallop, a spiral, fragments
  for (const [sx, sy] of [[44, 8], [150, 9]]) { for (const [i, j, c] of [[0, 0, WH], [1, 0, md('766')], [2, 0, WH], [-1, 1, md('766')], [0, 1, md('755')], [1, 1, WH], [2, 1, md('755')], [3, 1, md('766')], [0, 2, md('644')], [1, 2, md('755')], [2, 2, md('644')], [1, 3, SD[1]]]) w.pxc(sx + i, sy + j, c); }
  for (const [sx, sy] of [[83, 11], [122, 7], [9, 13], [186, 8]]) { w.pxc(sx, sy, WH); w.pxc(sx + 1, sy, md('756')); w.pxc(sx, sy + 1, SD[2]); }
  // dune grass at the lip
  for (const gx of [28, 95, 132, 176]) for (const [i, j, c] of [[0, 0, FY[4]], [1, 0, FY[4]], [-1, 1, FY[3]], [0, 1, FY[4]], [2, 1, FY[3]], [-2, 2, FY[3]], [0, 2, FY[3]], [3, 2, FY[2]], [-3, 3, FY[2]], [1, 3, FY[2]], [4, 3, FY[2]], [-3, 4, FY[1]], [1, 4, FY[2]], [5, 4, FY[1]]]) w.pxc(gx + i, 1 + j, c);
  return b;
}
/** BEACH fill: darker packed sand in soft strata, buried stones and shell bits */
function fill4() {
  const W = 256, H = 256, b = new Bmp(W, H), w = wrapper(b), r = rng(839);
  b.rect(0, 0, W, H, SD[2]);
  for (let i = 0; i < 150; i++) { const x = (r() * W) | 0, y = (r() * H) | 0, rx = 6 + r() * 16, ry = 1 + r() * 2, c = i % 3 === 0 ? SD[3] : SD[1];
    for (let j = -Math.ceil(ry); j <= ry; j++) { const hw = rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)); for (let k = -hw; k <= hw; k++) w.px(x + k, y + j, c); } }
  // long bedding lines
  for (const y0 of [22, 57, 90, 119, 148, 187, 216, 243]) { let y = y0; const gap = 23 + (y0 % 17); for (let x = 0; x < W; x++) { if (x % gap > 5) { w.px(x, y, SD[0]); if (x % 3) w.px(x, y - 1, SD[3]); } if (x < W - 8 && r() < 0.12) y += r() < 0.5 ? -1 : 1; if (x >= W - 8) y += Math.sign(y0 - y); } }
  for (let i = 0; i < 20; i++) { const sx = (r() * W) | 0, sy = (r() * H) | 0, rx = 2.4 + r() * 4, ry = rx * (0.55 + r() * 0.15), k = i % 6 === 0; stone(w, sx, sy, rx, ry, k ? [LV[0], LV[1], LV[2], LV[3]] : i % 2 ? [GY[0], GY[2], GY[3], GY[4]] : [SD[0], SD[1], SD[3], SD[4]]); for (let q = -rx + 1; q < rx; q++) w.px(sx + q, sy + Math.ceil(ry) + 1, SD[0]); }
  for (let i = 0; i < 16; i++) { const sx = (r() * W) | 0, sy = (r() * H) | 0; w.px(sx, sy, SD[5]); w.px(sx + 1, sy, md('755')); w.px(sx + 1, sy + 1, SD[0]); }
  return b;
}

/** THE VINE: a thick stem with a creeper wound round it, nodes, paired leaves and tendrils below */
function rail() {
  const W = 96, b = new Bmp(W, 16), w = wrapper(b), D1 = md('321'), D2 = md('210'), K = md('100');
  const col = [VN[1], VN[8], VN[7], VN[6], VN[5], VN[5], VN[4], VN[4], VN[3], VN[2], VN[0]];
  for (let x = 0; x < W; x++) for (let y = 0; y < 11; y++) b.px(x, y, col[y]);
  // twisted dry stems: long shallow grooves winding down to the right, each strand lit along its upper side
  for (const [x0, run] of [[2, 21], [26, 23], [51, 20], [73, 22]]) for (let k = 0; k <= run; k++) { const t = k / run, yy = Math.round(2 + 7 * t * t * (3 - 2 * t)), x = x0 + k;
    if (yy >= 3 && yy <= 9) w.pxc(x, yy - 1, col[Math.min(9, yy + 1)]); w.pxc(x, yy, yy < 3 ? VN[5] : VN[2]); if (yy + 1 <= 9) w.pxc(x, yy + 1, col[Math.max(2, yy - 2)]); }
  // split, dried fibres
  for (const [x, y, len, d] of [[10, 4, 6, -1], [36, 7, 7, 1], [44, 3, 5, 1], [61, 6, 6, -1], [84, 4, 6, -1], [18, 8, 6, -1], [92, 7, 5, 1]]) for (let i = 0; i < len; i++) if (w.getc(x + i, y) === col[y]) w.pxc(x + i, y, col[clamp(y + d, 2, 9)]);
  // the pale top is scuffed in places, never broken
  for (const [x, len] of [[14, 5], [40, 3], [63, 6], [88, 4]]) w.rectc(x, 1, len, 1, VN[7]);
  // a thin dead creeper still wound round the stem
  for (const x0 of [15, 62]) { for (let k = 0; k <= 7; k++) { const y = 10 - k, x = x0 + Math.round(k * 0.6 + Math.sin(k / 8 * Math.PI) * 1.2); w.pxc(x, y, D1); w.pxc(x + 1, y, D2); if (k < 7) w.pxc(x - 1, y, col[Math.max(1, y - 1)]); }
    for (const [i, j, c] of [[-1, 11, K], [0, 11, D1], [1, 11, D2], [2, 11, K], [0, 12, K], [1, 12, K]]) w.pxc(x0 + i, j, c); }
  // dry curled leaves under it
  const leaf = (sx, d, P) => { for (const [i, j, c] of [[1, 0, P[2]], [2, 0, P[2]], [1, 1, P[3]], [2, 1, P[2]], [3, 1, P[1]], [2, 2, P[2]], [3, 2, P[1]], [4, 2, P[1]], [4, 3, P[0]], [5, 3, P[0]], [0, 0, K], [0, 1, K], [1, 2, K], [3, 3, K], [5, 2, K], [4, 1, K], [3, 0, K], [6, 3, K]]) w.pxc(sx + i * d, 12 + j, c); };
  const DRY = [md('310'), md('420'), md('531'), md('642')]; leaf(17, 1, DRY); leaf(61, -1, DRY);
  // thorns: dark at the root, bone at the point
  for (const [x0, d] of [[5, 1], [27, -1], [36, 1], [49, 1], [75, -1], [86, 1], [93, -1]]) { w.pxc(x0, 11, md('432')); w.pxc(x0 + d, 11, D1); w.pxc(x0 - d, 11, K); w.pxc(x0 + d * 2, 11, K); w.pxc(x0 + d, 12, VN[6]); w.pxc(x0 + d, 13, VN[8]); w.pxc(x0, 12, K); w.pxc(x0 + d * 2, 12, K); w.pxc(x0 + d * 2, 13, K); w.pxc(x0, 13, K); w.pxc(x0 + d, 14, K); }
  // dry tendril curls
  for (const x0 of [42, 80]) for (const [i, j] of [[2, 0], [2, 1], [1, 2], [3, 2], [4, 2], [1, 3], [4, 3], [2, 4], [3, 4]]) w.pxc(x0 + i, 11 + j, D1);
  // an ember deep in a crack, low on the stem
  for (const [x0, y0] of [[69, 8]]) { for (let i = -1; i <= 4; i++) { w.pxc(x0 + i, y0 - 1, D2); w.pxc(x0 + i, y0 + 1, K); } w.pxc(x0 - 1, y0, D2); w.pxc(x0, y0, FI[2]); w.pxc(x0 + 1, y0, FI[4]); w.pxc(x0 + 2, y0, FI[3]); w.pxc(x0 + 3, y0, FI[1]); w.pxc(x0 + 4, y0, D2); }
  return b;
}

/** cliff face edge: column 0 is the lit open-air face; ragged inner side lets the fill show through */
function side([crack, shade, body, light, edge], seed = 503) {
  const b = new Bmp(14, 128), r = rng(seed), D = [], L = []; let d = 9, lw = 2;
  for (let y = 0; y < 128; y++) { if (r() < 0.32) d += r() < 0.5 ? -1 : 1; d = clamp(d, 5, 13); if (r() < 0.22) lw += r() < 0.5 ? -1 : 1; lw = clamp(lw, 1, 4); D.push(d); L.push(lw); }
  for (let i = 0; i < 6; i++) { D[127 - i] = Math.round(D[127 - i] + (D[0] - D[127 - i]) * (6 - i) / 7); L[127 - i] = Math.round(L[127 - i] + (L[0] - L[127 - i]) * (6 - i) / 7); }
  for (let y = 0; y < 128; y++) for (let x = 0; x < D[y]; x++) b.px(x, y, x === 0 ? edge : x <= L[y] ? light : body);
  // ledges: a crack running in from the open face, shadow under it, the next slab lit on top
  let y = 5 + ((r() * 8) | 0);
  while (y < 122) { const len = 4 + ((r() * 7) | 0); for (let x = 0; x < Math.min(len, D[y]); x++) { b.px(x, y, x < len - 2 ? crack : shade); if (x < len - 3) b.px(x, y + 1, shade); if (x < len - 1 && x > 0) b.px(x, y - 1, x < 3 ? edge : light); }
    b.px(0, y + 1, shade); b.px(0, y + 2, light); y += 10 + ((r() * 18) | 0); }
  // nicks in the lit edge, short strokes in the body
  for (let i = 0; i < 9; i++) { const n = (r() * 126) | 0; if (b.get(0, n) === edge) { b.px(0, n, light); if (r() < 0.5) b.px(0, n + 1, light); } }
  for (let i = 0; i < 12; i++) { const yy = (r() * 128) | 0, x0 = 4 + ((r() * 4) | 0); for (let x = x0; x < x0 + 3 && x < D[yy] - 1; x++) if (b.get(x, yy) === body) b.px(x, yy, shade); }
  return b;
}
/** ragged underside of floating slabs with hanging roots (the bottom rows are partly transparent) */
function under() {
  const W = 128, b = new Bmp(W, 14), w = wrapper(b), r = rng(541); const D = [md('101'), PK[0], PK[1], PK[2]];
  const edge = []; let e = 9; for (let x = 0; x < W; x++) { if (r() < 0.4) e += r() < 0.5 ? -1 : 1; e = clamp(e, 6, 11); edge.push(e); }
  for (let i = 0; i < 6; i++) edge[W - 1 - i] = Math.round(edge[W - 1 - i] + (edge[0] - edge[W - 1 - i]) * (6 - i) / 7);
  for (let x = 0; x < W; x++) for (let y = 0; y <= edge[x]; y++) { const t = y / edge[x]; b.px(x, y, y === edge[x] ? D[0] : t < 0.3 ? D[3] : t < 0.75 ? D[2] : D[1]); }
  for (let i = 0; i < 26; i++) { const x = (r() * W) | 0, y = (r() * 5) | 0, n = 3 + ((r() * 6) | 0); w.rectc(x, y, n, 1, r() < 0.5 ? D[2] : PK[3]); }
  for (let i = 0; i < 8; i++) { let x = (r() * W) | 0; for (let y = 1; y < 7; y++) { w.pxc(x, y, D[1]); if (r() < 0.5) x += r() < 0.5 ? -1 : 1; } }
  // hanging roots, some with a leaf
  for (const x0 of [7, 22, 31, 49, 63, 70, 88, 104, 111, 123]) { let x = x0, y = edge[x0]; const n = 13 - y - (x0 % 3); for (let i = 0; i < n; i++) { y++; if (r() < 0.35) x += r() < 0.5 ? -1 : 1; if (y < 14) w.pxc(x, y, i < 2 ? BR[3] : BR[2]); } if (x0 % 2) { w.pxc(x + 1, y - 1, VN[4]); w.pxc(x + 2, y, VN[4]); w.pxc(x + 1, y, VN[3]); } }
  return b;
}
/** cave wall: dark navy-plum rock, faint crystals and glow-moss */
function interior() {
  const W = 128, H = 128, b = new Bmp(W, H), w = wrapper(b), r = rng(577); const a = md('001'), bb = md('102'), c = md('112'), d = md('213');
  const sites = jitter(W, H, 4, 4, r, 0.85), cm = cellMap(W, H, sites, 1, 1.1);
  facets(b, cm, r, { lit: c, shade: bb, hi: d, crack: a, deep: a }, sites.length, { pLit: 0.4, pCrack: 0.75, hatch: 40 });
  // crystals: a few shards growing from the cracks, each cluster different
  const shard = (x0, y0, h, hw, lean) => { for (let k = 0; k < h; k++) { const t = k / h, half = t > 0.6 ? hw * (1 - t) / 0.4 : hw, cx = x0 + lean * k; for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) w.px(x, y0 - k, x < cx - half * 0.2 ? TL[2] : x > cx + half * 0.4 ? TL[0] : TL[1]); } w.px(Math.round(x0 + lean * (h - 1)), y0 - h + 1, TL[4]); };
  shard(30, 42, 9, 1.6, -0.2); shard(35, 43, 13, 2, 0.1); shard(40, 42, 6, 1.2, 0.4);
  shard(99, 88, 7, 1.4, 0.3); shard(94, 89, 5, 1.2, -0.4);
  shard(70, 14, 8, 1.8, 0);
  // glow-moss
  for (const [x0, y0, n] of [[10, 100, 9], [84, 36, 7], [50, 70, 6], [114, 118, 5]]) for (let k = 0; k < n; k++) { const x = x0 + ((r() * 14) | 0), y = y0 + ((r() * 5) | 0); w.px(x, y, md('300')); if (r() < 0.4) w.px(x + 1, y, FI[2]); if (r() < 0.15) w.px(x + 1, y, FI[4]); }
  return b;
}
/** sheer pink cliff face: tall facets, ledge tufts, hanging vines. Mid contrast: it sits behind a climbing vine */
function facade() {
  const W = 192, H = 224, b = new Bmp(W, H), w = wrapper(b), r = rng(601), A = md('423'), B = md('323'), K = md('312'), Hh = md('434');
  // far wall of the cliff: mauve, close-toned so that pink ledges and the vine stand out in front of it
  const sites = jitter(W, H, 4, 5, r, 0.85), cm = cellMap(W, H, sites, 1.35, 0.8), tone = sites.map(() => r() < 0.55);
  const seam = (a, c) => ((Math.min(a, c) * 31 + Math.max(a, c) * 17) % 10) < 6;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = cm.id[y * W + x], rt = cm.at(x + 1, y), dn = cm.at(x, y + 1), o = rt !== i ? rt : dn !== i ? dn : -1; b.d[y * W + x] = C(o >= 0 && seam(i, o) ? K : tone[i] ? A : B); }
  for (let k = 0; k < 70; k++) { const x = (r() * W) | 0, y = (r() * H) | 0, len = 3 + ((r() * 7) | 0), from = w.get(x, y); if (from !== A && from !== B) continue; for (let i = 0; i < len; i++) w.on(x + i, y, from, from === A ? B : K); }
  // ledges, dull tufts, a few dark creepers
  const ledges = [[18, 40, 34], [118, 96, 44], [50, 150, 30], [150, 196, 32]];
  for (const [x0, y0, len] of ledges) { for (let i = 0; i < len; i++) { const e = Math.min(i, len - 1 - i), dy = e < 3 ? 1 : 0; w.px(x0 + i, y0 + dy, Hh); w.px(x0 + i, y0 + 1 + dy, K); if (e > 3) w.px(x0 + i, y0 + 2, K); if (e > 7 && r() < 0.6) w.px(x0 + i, y0 + 3, K); }
    const tx = x0 + 5 + ((r() * (len - 12)) | 0); for (const [i, j, c] of [[0, -1, md('211')], [1, -2, md('322')], [1, -1, md('211')], [2, -1, md('211')], [3, -2, md('211')], [3, -1, md('100')]]) w.px(tx + i, y0 + j, c); }
  for (const [k, len] of [[0, 34], [1, 46], [3, 24]]) { const [x0, y0, ll] = ledges[k]; let x = x0 + 6 + ((r() * (ll - 12)) | 0), y = y0 + 1; for (let i = 0; i < len; i++) { w.px(x, y, md('201')); if (i % 7 === 3) { const d = ((i / 7) | 0) % 2 ? 1 : -1; w.px(x + d, y, md('201')); w.px(x + d * 2, y + 1, md('312')); } y++; if (r() < 0.22) x += r() < 0.5 ? -1 : 1; } }
  return b;
}
/** one segment of a rope-and-plank bridge, from the side */
function plank() {
  const t = new Bmp(42, 29), r = rng(641);
  // three scorched plank ends: the top stays pale so that the walk line reads
  for (const [x0, k] of [[1, 0], [15, 1], [29, 2]]) { for (let y = 0; y < 5; y++) for (let i = 0; i < 12; i++) t.px(x0 + i, 1 + y, y === 0 ? md('776') : y === 1 ? md('654') : y < 4 ? BR[4] : BR[2]);
    for (let y = 1; y < 5; y++) { t.px(x0, 1 + y, BR[5]); t.px(x0 + 11, 1 + y, BR[2]); }
    t.px(x0 + 3 + k, 3, BR[3]); t.px(x0 + 4 + k, 3, BR[3]); t.px(x0 + 8 - k, 4, BR[3]);
    for (const [i, j] of k === 0 ? [[9, 3], [10, 3], [10, 4], [9, 4], [8, 4]] : k === 1 ? [[1, 4], [2, 4], [1, 3]] : [[5, 4], [6, 4], [7, 4], [6, 3]]) t.px(x0 + i, 1 + j, md('100')); if (k === 1) { t.px(x0 + 3, 4, FI[3]); t.px(x0 + 2, 3, FI[4]); } }
  // the dry creeper the planks are lashed to
  for (let x = 0; x < 42; x++) { const p = x % 4; t.px(x, 6, [VN[6], VN[5], VN[5], VN[4]][p]); t.px(x, 7, [VN[5], VN[6], VN[4], VN[4]][p]); t.px(x, 8, [VN[2], VN[3], VN[3], VN[2]][p]); }
  for (const x0 of [6, 20, 34]) { for (let y = 2; y < 10; y++) { t.px(x0, y, y % 2 ? VN[6] : VN[5]); t.px(x0 + 1, y, y % 2 ? VN[3] : VN[4]); } t.px(x0 - 1, 9, VN[3]); t.px(x0 + 2, 9, VN[3]); t.px(x0, 10, VN[4]); t.px(x0 + 1, 10, VN[2]); }
  // a lower creeper sagging between the knots, and frayed ends
  for (let x = 0; x < 42; x++) { const y = 10 + Math.round(Math.sin(x / 41 * Math.PI) * 5); t.px(x, y, x % 3 ? VN[4] : VN[3]); t.px(x, y + 1, VN[2]); }
  for (const [x0, len] of [[20, 9], [7, 4], [35, 5]]) { let x = x0; for (let i = 0; i < len; i++) { t.px(x, 11 + i, i % 2 ? VN[3] : VN[4]); if (r() < 0.3) x += r() < 0.5 ? -1 : 1; } t.px(x - 1, 11 + len, VN[3]); t.px(x + 1, 11 + len, x0 === 20 ? FI[4] : VN[4]); }
  t.outline(OL);
  return t.crop(0, 1, 42, 28);
}
/** corkscrew ribbon: a giant leaf. rows 0..19 upper face, rows 20..39 underside with ribs */
function ribbon() {
  const W = 192, b = new Bmp(W, 40), w = wrapper(b);
  for (let x = 0; x < W; x++) { const p = x % 16;
    for (let v = 0; v < 20; v++) { const k = Math.abs(v - 9.5), up = v < 9.5; let c = up ? VN[6] : VN[5];
      if (v === 0 || v === 19) c = VN[1]; else if (v === 1) c = VN[8]; else if (v === 18) c = VN[3]; else if (k < 1) c = VN[8];
      else { const q = (p + Math.round(k * 1.1)) % 16; if (q === 0) c = VN[7]; else if (q === 1) c = up ? VN[4] : VN[3]; else if (k < 2) c = VN[7]; else if (up && v < 4 && (x + v) % 9 < 5) c = VN[7]; }
      b.px(x, v, c); }
    for (let v = 0; v < 20; v++) { const k = Math.abs(v - 9.5); let c = v < 9.5 ? VN[3] : VN[2];
      if (v === 0 || v === 19) c = VN[0]; else if (k < 1.5) c = k < 1 ? VN[5] : VN[1]; else { const q = (p + Math.round(k * 1.1)) % 16; if (q === 0) c = VN[4]; else if (q === 1) c = VN[5]; else if (q === 2) c = VN[1]; }
      b.px(x, 20 + v, c); } }
  // a dead leaf: scorched brown patches, holes burnt along the far edge with a glowing rim, sparks of ember underneath
  for (const [x0, y0, rx, ry] of [[22, 13, 9, 3], [70, 6, 7, 2.4], [118, 14, 10, 3], [160, 5, 6, 2], [96, 4, 5, 1.6]]) for (let y = -4; y <= 4; y++) for (let x = -11; x <= 11; x++) if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) { const g = w.getc(x0 + x, y0 + y); if (g === VN[6] || g === VN[5] || g === VN[7]) w.pxc(x0 + x, y0 + y, (x / rx) ** 2 + (y / ry) ** 2 > 0.55 ? VN[5] : VN[4]); }
  for (const [x0, len] of [[40, 7], [134, 9]]) for (let i = 0; i < len; i++) { const e = Math.min(i, len - 1 - i), d = Math.min(3, e + 1); for (let j = 0; j < d; j++) w.pxc(x0 + i, 18 - j, j === d - 1 ? (e > 1 ? FI[4] : FI[2]) : md('100')); w.pxc(x0 + i, 19, md('100')); }
  for (const [x0, y0] of [[30, 27], [88, 33], [150, 25], [176, 34]]) { w.pxc(x0, y0, FI[3]); w.pxc(x0 + 1, y0, FI[5]); w.pxc(x0 + 2, y0, FI[2]); }
  return b;
}
/** hollow log, inside: bark at both edges, the dark hollow with faint grain between */
function log() {
  const W = 96, H = 54, b = new Bmp(W, H), w = wrapper(b), r = rng(701), K0 = md('000');
  const top = [BR[0], BR[5], BR[4], BR[3], BR[2], BR[1], BR[0]], bot = [BR[0], BR[1], BR[2], BR[3], BR[2], BR[1], BR[0]];
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) b.px(x, y, y < 7 ? top[y] : y >= H - 7 ? bot[y - (H - 7)] : y < 14 ? K0 : BR[0]);
  // hollow: darker toward the top (in shadow), warm grain lower down
  for (let i = 0; i < 46; i++) { const x = (r() * W) | 0, y = 15 + ((r() * 30) | 0), len = 5 + ((r() * 16) | 0); w.rectc(x, y, len, 1, y > 34 ? BR[1] : r() < 0.5 ? BR[1] : K0); }
  for (let i = 0; i < 9; i++) { const x = (r() * W) | 0, y = 36 + ((r() * 9) | 0), len = 4 + ((r() * 8) | 0); w.rectc(x, y, len, 1, BR[2]); }
  for (let x = 0; x < W; x++) { if (x % 7 < 4) b.px(x, 14, K0); }
  // bark furrows on both rims
  for (let x = 0; x < W; x += 5 + ((r() * 4) | 0)) { w.pxc(x, 2, BR[2]); w.pxc(x, 3, BR[1]); w.pxc(x + 1, 4, BR[1]); w.pxc(x + 2, H - 4, BR[1]); w.pxc(x + 2, H - 5, BR[1]); w.pxc(x + 3, H - 3, BR[3]); }
  return b;
}
/** hollow log, front overlay: what is left of the near wall - bark hoops, rims, moss */
function logf() {
  const W = 96, H = 54, b = new Bmp(W, H), w = wrapper(b);
  const shade = v => v < 3 ? BR[4] : v < 9 ? BR[5] : v < 18 ? BR[4] : v < 34 ? BR[3] : v < 46 ? BR[2] : BR[1];
  for (let x = 0; x < W; x++) { const a = 6 + ((x * 7) % 5 === 0 ? 1 : 0) + (x % 23 < 3 ? 1 : 0), c = 6 + ((x * 3) % 4 === 0 ? 1 : 0);
    for (let y = 0; y < a; y++) b.px(x, y, y === 0 ? BR[0] : y === a - 1 ? BR[1] : shade(y)); for (let y = H - c; y < H; y++) b.px(x, y, y === H - 1 ? BR[0] : y === H - c ? BR[3] : shade(y)); }
  // hoops: two broken bands of the near wall, charred along their torn edges
  for (const [x0, bw, s] of [[8, 13, 1], [56, 10, 2]]) for (let y = 1; y < H - 1; y++) { const l = Math.round(Math.sin(y * 0.31 + s) * 1.6 + Math.sin(y * 0.9 + s * 3) * 0.8), rr = Math.round(Math.sin(y * 0.27 + s * 2) * 1.8 + Math.sin(y * 1.1 + s) * 0.7);
    for (let x = x0 + l; x < x0 + bw + rr; x++) { let c = shade(y); if (x === x0 + l) c = BR[5]; if (x >= x0 + bw + rr - 2) c = BR[0]; else if (x === x0 + bw + rr - 3) c = BR[1]; if ((x * 5 + y) % 11 === 0 && y % 3) c = BR[2]; w.pxc(x, y, c); } w.pxc(x0 + l - 1, y, BR[0]); }
  for (const [i, j, c] of [[0, 0, BR[1]], [1, 0, BR[1]], [2, 0, BR[1]], [-1, 1, BR[1]], [0, 1, BR[0]], [1, 1, BR[0]], [2, 1, BR[2]], [3, 1, BR[5]], [0, 2, BR[0]], [1, 2, BR[2]], [2, 2, BR[5]], [0, 3, BR[5]], [1, 3, BR[5]]]) w.pxc(13 + i, 24 + j, c);
  // embers along one torn edge
  for (const [x, y, c] of [[65, 14, FI[3]], [65, 15, FI[5]], [66, 16, FI[4]], [66, 17, FI[2]], [64, 36, FI[3]], [64, 37, FI[4]], [19, 40, FI[3]], [20, 41, FI[5]], [20, 42, FI[2]]]) w.pxc(x, y, c);
  // ash and charred tatters on the upper rim
  for (const [x0, len, hang] of [[0, 20, 5], [30, 16, 8], [52, 22, 4], [80, 16, 6]]) for (let i = 0; i < len; i++) { const e = Math.min(i, len - 1 - i), d = Math.min(e + 1, 2 + ((i * 5) % 3)) + (i % 5 === 2 ? hang : 0); for (let y = 0; y <= d; y++) w.pxc(x0 + i, y, y === 0 ? md('665') : y === 1 ? md('544') : y >= d ? md('100') : y > 4 ? md('100') : md('211')); }
  return b;
}

function pineFire(f) {
  // a tall burnt pine, tattered, ember-lit in its cracks, a thread of smoke: it only glows, it does not burn
  const P = [md('100'), md('201'), md('311'), md('422'), md('533')], tr = pine(56, 92, 6, 3, P), b = new Bmp(62, 110), ox = 3, oy = 16, cx = 31, r = rng(77);
  tr.each((x, y, c) => { if (!c) return; const u = Math.abs(x - 28), k = (x * 7 + y * 13) % 11; if (y < 84 && u > 3 && (k < 3 || ((x >> 2) + (y >> 3)) % 4 === 0)) return 0; });
  tr.despeckle(3); ragged(tr, r, 0.3);
  for (let y = 8; y < 90; y++) { tr.px(27, y, md('311')); tr.px(28, y, md('100')); if (y > 20) tr.px(26, y, md('422')); if (y > 50) tr.px(29, y, md('100')); }
  b.blit(tr, ox, oy); b.outline(PO);
  const A = f % 2 ? [FI[2], FI[4], FI[5]] : [FI[1], FI[3], FI[4]], B = f % 2 ? [FI[1], FI[3], FI[4]] : [FI[2], FI[4], FI[5]];
  for (const [x, y, len, H] of [[30, 34, 6, A], [31, 56, 8, B], [30, 78, 7, A], [31, 96, 5, B], [22, 52, 3, B], [40, 66, 4, A], [17, 80, 3, A], [45, 88, 3, B], [25, 70, 3, A], [37, 44, 3, B]]) for (let j = 0; j < len; j++) { const e = Math.min(j, len - 1 - j), xx = x + (j % 3 === 2 ? 1 : 0); if (b.get(xx, y + j)) { b.px(xx, y + j, H[Math.min(2, e)]); if (e > 1 && b.get(xx + 1, y + j)) b.px(xx + 1, y + j, H[0]); } }
  wisp(b, cx - 1, oy + 4, 18, f * 1.57); wisp(b, cx + 9, oy + 30, 12, f * 1.57 + 2);
  return [b, cx, 'bottom'];
}
function fire(b, cx, base, Wd, Hd, ph, seed, n = Math.max(2, Math.round(Wd / 11))) {
  // tongues of flame from a row of lobes; ph is the phase in radians (a whole turn loops)
  const q = rng(seed * 97 + 3), lobes = []; for (let i = 0; i < n; i++) lobes.push([n === 1 ? 0 : -0.78 + 1.56 * i / (n - 1) + (q() - 0.5) * 0.12, 0.62 + 0.38 * q(), q() * 6.283]);
  lobes[n >> 1][1] = 1;
  for (let x = Math.floor(cx - Wd / 2); x < cx + Wd / 2; x++) { const u = (x + 0.5 - cx) / (Wd / 2); let h = 0, dn = 1;
    for (const [lu, lh, lp] of lobes) { const sway = Math.sin(ph + lp) * 0.07, wd = (1.25 / n) * (1 + 0.18 * Math.sin(ph * 2 + lp)), d = (u - lu - sway) / wd, hh = lh * (0.78 + 0.22 * Math.sin(ph + lp * 1.7)) * Math.max(0, 1 - d * d); if (hh > h) { h = hh; dn = Math.abs(d); } }
    const bell = Math.max(0, 1 - Math.pow(Math.abs(u), 4)) * 0.28; if (bell > h) { h = bell; dn = 0.9; } h *= Hd;
    for (let k = 0; k < h; k++) { const t = k / Math.max(1, h), lean = Math.round(Math.sin(k * 0.3 + ph + seed) * (k / Hd) * 1.6), depth = (1 - t) * (1 - dn * dn * 0.75) * (0.45 + 0.55 * h / Hd);
      b.px(x + lean, base - k, depth > 0.5 ? FI[6] : depth > 0.34 ? FI[5] : depth > 0.2 ? FI[4] : depth > 0.09 ? FI[3] : FI[2]); } }
}
function coals(b, x0, x1, base, f, seed) {
  // a bed of dark lumps with seams that glow and flicker
  const q = rng(seed * 13 + 1); let x = x0;
  while (x <= x1) { const w2 = Math.min(x1 - x + 1, 4 + ((q() * 4) | 0)), h = 3 + ((q() * 3) | 0), hot = (((x * 7 + f) % 3) === 0);
    for (let i = 0; i < w2; i++) { const e = Math.min(i, w2 - 1 - i), hh = h - (e === 0 ? 1 : 0); for (let j = 0; j < hh; j++) b.px(x + i, base - j, j === hh - 1 ? (i < w2 / 2 ? md('322') : md('211')) : md('100')); }
    b.px(x + w2 - 1, base, hot ? FI[5] : FI[3]); b.px(x + w2 - 1, base - 1, hot ? FI[4] : FI[2]); if (w2 > 5) b.px(x + 2, base - 1, hot ? FI[3] : FI[1]); x += w2; }
}
function flameBed(Wd, Hd, f, seed) {
  const b = new Bmp(Wd + 2, Hd + 2), cx = (Wd + 2) / 2, base = Hd, ph = f * Math.PI / 3, fl = new Bmp(b.w, b.h);
  fire(fl, cx, base - 2, Wd - 4, Hd - 4, ph, seed); fl.outline(FI[1]); fl.outline(FI[0]); b.blit(fl);
  const c = new Bmp(b.w, b.h); coals(c, 1, Wd, base, f, seed); c.outline(OL, { only: v => v === md('100') || v === md('211') || v === md('322') }); b.blit(c);
  // sparks
  const q = rng(seed * 5 + f * 11 + 2); for (let i = 0; i < Math.round(Wd / 14); i++) { const x = 3 + q() * (Wd - 4), y = 1 + q() * Hd * 0.3; b.pxOff(x, y, FI[5]); if (q() < 0.5) b.pxOff(x, y + 1, FI[3]); }
  return [b, b.w >> 1, 'bottom'];
}
function vent(mode, f) {
  const Hd = mode === 2 ? 108 : mode === 1 ? 20 : 10, b = new Bmp(32, Hd), base = Hd - 2, cx = 16, K = [md('100'), md('211'), md('322'), md('433')];
  const rim = new Bmp(32, Hd);
  // broken crust heaped round the hole
  for (const [x0, w2, h] of [[1, 4, 2], [4, 5, 4], [8, 4, 5], [20, 4, 5], [23, 5, 4], [27, 4, 2]]) for (let i = 0; i < w2; i++) { const hh = h - (i === 0 || i === w2 - 1 ? 1 : 0); for (let j = 0; j < hh; j++) rim.px(x0 + i, base - j, j === hh - 1 ? (x0 < 16 ? K[3] : K[2]) : j === 0 ? K[0] : K[1]); }
  rim.outline(OL);
  if (mode === 2) { const ph = f * Math.PI / 3, fl = new Bmp(32, Hd), top = 24, H = base - top;
    // the column: a roaring, ragged-edged wall of flame; tongues climb its sides, a white-hot core pulses up the middle
    for (let k = 0; k <= H; k++) { const y = base - k, t = k / H, wob = 1.2 * Math.sin(k * 0.23 - ph) + 0.7 * Math.sin(k * 0.52 - ph * 2 + 1), mL = ((k - f * 3 + 180) % 18), mR = ((k - f * 3 + 189) % 18), flare = k < 7 ? (7 - k) * 0.45 : 0;
      const hl = 9.4 + wob * 0.5 + (mL < 9 ? 3.4 * mL / 9 : 0) + flare, hr = 9.4 - wob * 0.5 + (mR < 9 ? 3.4 * mR / 9 : 0) + flare, mid = cx + wob * 0.5, mc = ((k - f * 4 + 240) % 24), core = 0.34 * (mc < 16 ? 1 - mc / 16 * 0.65 : 0.35 + (mc - 16) / 8 * 0.65);
      for (let x = 0; x < 32; x++) { const dx = x + 0.5 - mid, d = Math.abs(dx) / (dx < 0 ? hl : hr); if (d > 1) continue; fl.px(x, y, d < core ? FI[6] : d < 0.56 ? FI[5] : d < 0.78 ? FI[4] : d < 0.92 ? FI[3] : FI[2]); } }
    fire(fl, cx, top + 2, 26, 22, ph, 3, 3);
    fl.outline(FI[1]); fl.outline(FI[0]); b.blit(fl);
    const q = rng(41 + f * 3); for (let i = 0; i < 4; i++) b.pxOff(cx + (q() - 0.5) * 26, 1 + q() * 16, FI[5]); }
  else { // the glow in the hole
    const hot = mode === 1 ? 1 + (f % 2) : f; for (let x = 11; x <= 20; x++) { const e = Math.min(x - 11, 20 - x); for (let j = 0; j < 2 + Math.min(e, mode === 1 ? 3 : 2); j++) b.px(x, base - j, j === 0 ? (e > 1 ? (hot ? FI[6] : FI[5]) : FI[4]) : j === 1 ? (e > 1 && hot ? FI[5] : FI[3]) : hot > 1 ? FI[4] : FI[2]); }
    if (mode === 1) { const fl = new Bmp(32, Hd); fire(fl, cx, base - 2, 10, 5 + f * 2, f * 1.57, 4, 2); b.blit(fl);
      const q = rng(31 + f * 7); for (let i = 0; i < 5 + f; i++) { const a = -Math.PI / 2 + (q() - 0.5) * 1.5, d = 5 + q() * (5 + f * 2.5), x = cx + Math.cos(a) * d * 0.9, y = base - 3 + Math.sin(a) * d; b.pxOff(x, y, q() < 0.4 ? FI[6] : FI[5]); if (q() < 0.5) b.pxOff(x, y + 1, FI[3]); } } }
  b.blit(rim);
  return [b, cx, 'bottom'];
}
function fireball(f) {
  const b = new Bmp(28, 40), cx = 14, cy = 27, ph = f * Math.PI / 2, fl = new Bmp(28, 40);
  fl.each((x, y) => { const dx = x + 0.5 - cx, dy = y + 0.5 - cy; let r;
    if (dy >= 0) r = Math.hypot(dx, dy) / 10.6; else { const t = -dy / 24; if (t > 1) return; const hw = 10.6 * Math.pow(1 - t, 0.75) + Math.sin(dy * 0.5 + ph) * 1.1 * t; r = Math.abs(dx - Math.sin(dy * 0.28 + ph) * 2.2 * t) / Math.max(0.6, hw); }
    if (r > 1) return; return r > 0.82 ? FI[2] : r > 0.62 ? FI[3] : r > 0.42 ? FI[4] : FI[5]; });
  fl.outline(FI[0]); b.blit(fl);
  // the rock: dark, cracked, the cracks white hot; it tumbles
  const rk = new Bmp(28, 40); rk.each((x, y) => { const dx = x + 0.5 - cx, dy = y + 0.5 - cy - 1, a = Math.atan2(dy, dx) - ph, R0 = 6.6 + 0.9 * Math.sin(3 * a + 1), d = Math.hypot(dx, dy); if (d > R0) return; return -dx * 0.5 - dy * 0.6 > 2 ? md('422') : d > R0 - 1.6 && dx + dy > 0 ? md('100') : md('211'); });
  for (let k = -5; k <= 5; k++) { const a = 0.6 + ph, x = Math.round(cx - 0.5 + Math.cos(a) * k * 1.1 + Math.sin(k) * 0.8), y = Math.round(cy + 0.5 + Math.sin(a) * k * 1.1); rk.pxOn(x, y, Math.abs(k) < 2 ? FI[6] : FI[5]); }
  const [x2, y2] = [Math.round(cx + Math.cos(2.4 + ph) * 3.5), Math.round(cy + 1 + Math.sin(2.4 + ph) * 3.5)]; rk.pxOn(x2, y2, FI[5]); rk.pxOn(x2 + 1, y2, FI[4]);
  rk.outline(md('100')); b.blit(rk);
  const q = rng(f * 5 + 3); for (let i = 0; i < 3; i++) b.pxOff(cx + (q() - 0.5) * 16, 1 + q() * 8, FI[5]);
  return [b, cx, cy + 1];
}
function vineEnd() {
  const b = new Bmp(30, 18), col = [VN[1], VN[8], VN[7], VN[6], VN[5], VN[5], VN[4], VN[4], VN[3], VN[2], VN[0]];
  for (let x = 0; x < 18; x++) { const cut = x > 14 ? [0, 1, 1][x - 15] : 0; for (let y = 0; y < 11; y++) { if (x === 17 && (y < 1 || y > 9)) continue; let c = col[y]; if (x >= 11 && y > 0 && y < 10) c = x >= 15 ? md('100') : x >= 13 ? (y < 5 ? md('321') : md('210')) : y > 2 ? col[Math.min(9, y + 1)] : c; b.px(x, y, c); } }
  // the charred break, glowing where it parted
  for (const [x, y, c] of [[17, 2, FI[3]], [17, 3, FI[5]], [17, 4, FI[6]], [17, 5, FI[5]], [17, 6, FI[4]], [17, 7, FI[3]], [17, 8, FI[2]], [16, 3, FI[3]], [16, 4, FI[4]], [16, 5, FI[4]], [16, 6, FI[2]], [15, 5, FI[2]], [18, 4, FI[4]], [18, 5, FI[3]]]) b.px(x, y, c);
  // frayed fibres hanging off the end
  for (const [x0, y0, len, drop, c] of [[18, 1, 6, 0.25, md('432')], [18, 3, 9, 0.5, md('321')], [18, 6, 7, 0.9, md('321')], [17, 9, 6, 1.3, md('210')], [18, 8, 4, 0.4, md('432')]]) { let x = x0, y = y0; for (let i = 0; i < len; i++) { b.px(x, Math.round(y), i === len - 1 ? FI[4] : c); x++; y += drop * (0.5 + i / len); } }
  b.px(12, 6, FI[3]); b.px(13, 6, FI[5]); b.px(14, 7, FI[3]);
  // a thorn and a dry curl under it
  for (const [x, y, c] of [[4, 11, md('432')], [5, 11, md('321')], [4, 12, md('654')], [4, 13, VN[8]], [9, 11, md('321')], [9, 12, md('321')], [10, 13, md('321')], [8, 13, md('321')], [9, 14, md('321')]]) b.px(x, y, c);
  const o = b.clone(); b.outline(md('100')); for (let y = 0; y < 18; y++) if (!o.get(0, y)) b.d[y * 30] = 0;
  return b;
}
function sign() {
  const b = new Bmp(20, 28), gy = 26;
  for (let y = 15; y <= gy; y++) { b.px(9, y, md('432')); b.px(10, y, md('210')); } b.px(8, gy, md('321')); b.px(11, gy, md('210')); b.px(9, 20, md('210')); b.px(9, 23, md('321'));
  b.poly([[9.5, 0.5], [18.6, 15], [0.4, 15]], YL[4]); const s = b.clone();
  b.each((x, y, c) => { if (c !== YL[4]) return; if (!s.get(x - 1, y) || !s.get(x + 1, y) || !s.get(x, y + 1) || !s.get(x, y - 1) || y === 15 || y === 14) return md('200'); if (y < 15 && (!s.get(x - 2, y) )) return YL[5]; });
  for (const [x, y, c] of [[9, 5, md('600')], [9, 6, md('600')], [10, 6, md('600')], [8, 7, md('600')], [9, 7, md('700')], [10, 7, md('600')], [8, 8, md('600')], [9, 8, md('700')], [10, 8, md('700')], [11, 8, md('600')], [7, 9, md('600')], [8, 9, md('700')], [9, 9, YL[6]], [10, 9, md('700')], [11, 9, md('600')], [7, 10, md('600')], [8, 10, md('700')], [9, 10, YL[6]], [10, 10, YL[6]], [11, 10, md('700')], [12, 10, md('600')], [7, 11, md('600')], [8, 11, md('700')], [9, 11, YL[6]], [10, 11, md('700')], [11, 11, md('600')], [8, 12, md('600')], [9, 12, md('600')], [10, 12, md('600')], [11, 7, md('600')]]) b.px(x, y, c);
  // scorched corner
  for (const [x, y] of [[15, 13], [16, 13], [16, 12], [14, 13], [3, 13]]) b.px(x, y, md('210'));
  b.outline(OL);
  return [b, 10, 'bottom'];
}
function wisp(b, x, y, h, ph) {
  // a thin thread of smoke, drawn only on empty pixels
  for (let k = 0; k < h; k++) { const t = k / h; if (t > 0.6 && (k + Math.round(ph * 2)) % 3 === 0) continue; const xx = x + Math.round(Math.sin(k * 0.33 + ph) * (0.6 + t * 2.2)); b.pxOff(xx, y - k, t < 0.45 ? md('544') : md('433')); if (t > 0.2 && t < 0.7 && k % 4 < 2) b.pxOff(xx + 1, y - k, md('433')); }
}
function snag(Wd, Hd, seed, { n = 6, r0 = 3.4, lean = 0, broken = false, droop = 1, P = CH } = {}) {
  // a burnt conifer: a charred mast with what is left of its boughs
  const b = new Bmp(Wd, Hd), gy = Hd - 2, cx = (Wd >> 1) - Math.round(lean * (Hd - 6) / 2), r = rng(seed), top = broken ? Math.round(Hd * 0.2) : 3, xAt = y => cx + lean * (gy - y);
  limb(b, [[cx, gy], [xAt((gy + top) / 2), (gy + top) / 2], [xAt(top + 4), top + 4]], r0, broken ? r0 * 0.62 : 1.1, P);
  if (broken) { const tx = Math.round(xAt(top + 4)); for (const [i, h] of [[-2, 2], [-1, 5], [0, 3], [1, 7], [2, 4]]) for (let j = 0; j < h; j++) b.px(tx + i, top + 3 - j, i < 0 ? P[3] : j > h - 2 ? P[2] : P[1]); }
  for (const s of [-1, 1]) { b.px(cx + s * (Math.round(r0) + 1), gy, P[s < 0 ? 2 : 0]); b.px(cx + s * (Math.round(r0) + 2), gy, P[s < 0 ? 1 : 0]); b.px(cx + s * Math.round(r0), gy - 1, P[s < 0 ? 2 : 1]); }
  for (let k = 0; k < n; k++) { const y = top + 10 + k * (gy - top - 24) / Math.max(1, n - 1), len = (4 + k * 2.3) * Wd / 40;
    for (const s of [-1, 1]) { if (r() < 0.18) continue; const L = len * (0.45 + r() * 0.65), x = xAt(y), pts = bez([x, y], [x + s * L * 0.6, y - 1 + droop], [x + s * L, y + (3 + k * 0.8) * droop], 8); limb(b, pts, 1.7, 0.6, P);
      if (r() < 0.55) { const [ex, ey] = pts[5]; for (let j = 0; j < 3 + ((r() * 3) | 0); j++) b.px(ex, ey + 1 + j, j < 2 ? P[1] : P[0]); } } }
  return b;
}
function splitTrunk() {
  // a short trunk burst open into two jagged prongs
  const b = new Bmp(38, 60), gy = 58, cx = 18, P = [CH[0], CH[1], CH[2], CH[3]];
  limb(b, [[cx + 3, gy - 20], [cx + 7, gy - 30], [cx + 9, gy - 38]], 3, 2, P); limb(b, [[cx, gy], [cx, gy - 12], [cx - 1, gy - 22]], 4.6, 3.8, P); limb(b, [[cx - 2, gy - 20], [cx - 6, gy - 34], [cx - 7, gy - 48]], 3, 1.2, P);
  for (const [x, y, h, c] of [[cx - 9, gy - 49, 4, P[3]], [cx - 8, gy - 51, 6, P[2]], [cx - 7, gy - 53, 8, P[3]], [cx - 6, gy - 50, 5, P[1]], [cx + 7, gy - 40, 3, P[3]], [cx + 8, gy - 43, 6, P[2]], [cx + 9, gy - 41, 4, P[1]], [cx + 10, gy - 44, 7, P[2]], [cx + 11, gy - 40, 3, P[0]]]) for (let j = 0; j < h; j++) b.px(x, y + j, c);
  // the pale split wood inside the fork, an ember in it
  for (const [x, y, c] of [[cx, gy - 22, md('543')], [cx + 1, gy - 23, md('654')], [cx + 1, gy - 21, md('432')], [cx + 2, gy - 22, md('543')], [cx + 1, gy - 20, FI[3]], [cx + 1, gy - 19, FI[5]], [cx, gy - 18, FI[2]]]) b.px(x, y, c);
  limb(b, [[cx - 4, gy - 10], [cx - 10, gy - 14], [cx - 13, gy - 12]], 1.4, 0.6, P); limb(b, [[cx - 4, gy - 2], [cx - 9, gy]], 2.2, 1.2, P); limb(b, [[cx + 4, gy - 2], [cx + 10, gy]], 2.2, 1.2, P);
  for (const y of [gy - 6, gy - 13]) { b.pxOn(cx - 1, y, P[0]); b.pxOn(cx, y + 1, P[0]); }
  return b;
}
export const TEX = { m_deck: deck, m_fill: fill, m_deck2: deck2, m_fill2: fill2, m_deck3: deck3, m_fill3: fill3, m_deck4: deck4, m_fill4: fill4, m_rail: rail,
  m_side: () => side([PK[2], PK[3], PK[4], PK[5], PK[6]], 503), m_side2: () => side([NV[0], NV[1], NV[2], NV[3], NV[4]], 517), m_side3: () => side([GS[0], GS[2], GS[3], GS[4], GS[5]], 523), m_side4: () => side([SD[0], SD[1], SD[2], SD[3], SD[4]], 541),
  m_under: under, m_interior: interior, m_facade: facade, m_plank: plank, m_ribbon: ribbon, m_log: log, m_logf: logf };

// ====================================================================== B. sprites
const done = (b, ax = 'center', ay = 'bottom', o = PO) => { b.outline(o); return [b, ax, ay]; };
/** flat-shaded polygon with a light upper-left edge and a dark lower-right edge (as props.js) */
function facet(b, pts, [dark, mid, light], { hiTop = true, loBot = true } = {}) {
  const t = new Bmp(b.w, b.h); t.poly(pts, mid);
  t.each((x, y, c) => { if (!c) return; if (hiTop && (!t.get(x, y - 1) || !t.get(x - 1, y))) return light; });
  const s = t.clone(); t.each((x, y, c) => { if (!c) return; if (loBot && (!s.get(x, y + 1) || !s.get(x + 1, y))) return dark; });
  b.blit(t, 0, 0); return b;
}
const box = (b, x, y, w, h, [d, m, l]) => { b.rect(x, y, w, h, m); b.rect(x, y, w, 1, l); b.rect(x, y, 1, h, l); b.rect(x, y + h - 1, w, 1, d); b.rect(x + w - 1, y, 1, h, d); };
function bez(p0, p1, p2, n = 12) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, a = (1 - t) * (1 - t), c = 2 * t * (1 - t), d = t * t; o.push([p0[0] * a + p1[0] * c + p2[0] * d, p0[1] * a + p1[1] * c + p2[1] * d]); } return o; }
/** tapered, tube-shaded limb along a polyline: trunks, roots, thick vines */
function limb(b, pts, r0, r1, ramp) {
  const seg = []; let L = 0, acc = 0; for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(l); L += l; }
  const n = ramp.length;
  for (let i = 0; i < seg.length; i++) { const steps = Math.max(1, Math.ceil(seg[i] * 2));
    for (let k = 0; k <= steps; k++) { const t = k / steps, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t, rad = Math.max(0.5, r0 + (r1 - r0) * ((acc + seg[i] * t) / (L || 1)));
      for (let yy = Math.floor(y - rad); yy <= Math.ceil(y + rad); yy++) for (let xx = Math.floor(x - rad); xx <= Math.ceil(x + rad); xx++) { const dx = xx - x, dy = yy - y; if (dx * dx + dy * dy > rad * rad) continue;
        const l = (-dx * 0.55 - dy * 0.75) / rad * 0.5 + 0.5; b.px(xx, yy, ramp[clamp(Math.floor(l * n), 0, n - 1)]); } }
    acc += seg[i]; }
  return b;
}
/** one mass of foliage: a shaded ball with small leaf dabs, lighter toward the light and darker away from it */
function clump(b, cx, cy, rx, ry, ramp, r, dabs = 1) {
  b.ball(cx, cy, rx, ry, ramp, { lx: -0.5, ly: -0.75, bias: 0.04 });
  const n = Math.round(rx * ry / 6 * dabs);
  for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.85, x = Math.round(cx + Math.cos(a) * d * rx), y = Math.round(cy + Math.sin(a) * d * ry), k = ramp.indexOf(b.get(x, y)); if (k < 0) continue;
    const up = -(x - cx) / rx * 0.5 - (y - cy) / ry * 0.75 > -0.15, c = ramp[clamp(k + (up ? 1 : -1), 0, ramp.length - 1)];
    b.px(x, y, c); if (b.get(x + 1, y)) b.px(x + 1, y, c); if (r() < 0.5) { if (b.get(x + 1, y + 1)) b.px(x + 1, y + 1, c); } else if (b.get(x - 1, y + 1)) b.px(x - 1, y + 1, c); }
}
/** leafy silhouette: sprout and nibble pixels along the edge */
function ragged(b, r, p = 0.25) { const s = b.clone();
  for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) { const c = s.get(x, y); if (!c) continue;
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (!s.get(x + dx, y + dy) && r() < p) { if (r() < 0.6) { b.px(x + dx, y + dy, c); if (r() < 0.4) b.px(x + dx + (dy ? 1 : 0), y + dy + (dx ? 1 : 0), c); } else if (s.get(x - dx, y - dy)) b.d[y * b.w + x] = 0; break; } }
  return b; }
/** flame tongues drawn straight onto a bitmap (after fx.js) */
function flame(b, cx, base, Wd, Hd, f, seed) {
  const lobes = Wd > 16 ? [[-0.45, 0.6], [0, 1], [0.42, 0.7]] : [[-0.25, 0.7], [0.2, 1]];
  const hAt = u => { let h = 0; lobes.forEach(([lu, lh], i) => { const sway = Math.sin(f * 1.57 + i * 2.1 + seed) * 0.12, wd = 0.34 + 0.06 * Math.sin(f * 1.57 + i), d = (u - lu - sway) / wd, hh = lh * (0.8 + 0.2 * Math.sin(f * 1.57 + i * 1.3 + seed * 2)) * Math.max(0, 1 - d * d); if (hh > h) h = hh; }); return Math.max(h, Math.max(0, 1 - Math.pow(Math.abs(u), 2.4)) * 0.3) * Hd; };
  for (let x = Math.floor(cx - Wd / 2); x < cx + Wd / 2; x++) { const u = (x + 0.5 - cx) / (Wd / 2), h = hAt(u);
    for (let k = 0; k < h; k++) { const t = k / Math.max(1, h), lean = Math.round(Math.sin(k * 0.3 + f * 1.57 + seed) * (k / Hd) * 1.8), depth = (1 - t) * (1 - Math.abs(u) * 0.9) * (h / Hd);
      b.px(x + lean, base - k, depth > 0.55 ? FI[6] : depth > 0.38 ? FI[5] : depth > 0.22 ? FI[4] : depth > 0.1 ? FI[3] : FI[2]); } }
}

// ---------------------------------------------------------------- objects with level 1 counterparts
/** spring: a red-and-cream toadstool. ext = how far the cap has shot up */
function toadstool(ext) {
  const TQ = R('012 034 056 077 477 677'), b = new Bmp(36, 32), by = 30, top = by - 12 - ext, cap = new Bmp(36, 32);
  const hw = ext > 6 ? [7, 10, 12, 13, 14, 14, 13] : ext > 3 ? [8, 11, 13, 15, 16, 16, 15] : [10, 13, 15, 16, 17, 17, 16], k = hw[5] / 17;
  // stalk: bellows rings show when it stretches
  for (let y = top + 7; y < by; y++) { const d = by - 1 - y, w2 = d === 0 ? 8 : d === 1 ? 7 : 6, ring = ext > 0 && d > 1 && (y - top) % 3 === 0;
    for (let x = 18 - w2; x <= 17 + w2; x++) b.px(x, y, ring ? (x > 20 ? CR[0] : CR[2]) : x < 18 - w2 + 2 ? CR[5] : x < 20 ? CR[4] : x < 22 ? CR[3] : CR[1]); }
  // gills
  for (let x = 18 - hw[6] + 3; x <= 17 + hw[6] - 3; x++) b.px(x, top + 7, x % 2 ? CR[2] : CR[1]);
  // cap
  for (let j = 0; j < 7; j++) for (let x = 18 - hw[j]; x <= 17 + hw[j]; x++) { const u = (x - 17.5) / hw[j]; let c = TQ[3];
    if (j === 0 || (j === 1 && u < 0.3)) c = TQ[4]; if (j === 1 && u > -0.65 && u < -0.2) c = TQ[5]; if (j === 2 && u > -0.8 && u < -0.55) c = TQ[5];
    if (u > 0.6 || j === 6) c = TQ[2]; if ((j === 6 && u > 0.3) || (j >= 4 && u > 0.82)) c = TQ[1]; cap.px(x, top + j, c); }
  for (const [sx, sy, rx, ry] of [[-9.5, 3.3, 2.7, 1.8], [1.5, 2.1, 3.6, 2], [11, 3.6, 2.5, 1.6], [-3.5, 5.6, 1.7, 1], [6.5, 5.5, 1.5, 0.9], [-14.5, 5.3, 1.2, 0.9]])
    cap.each((x, y, c) => { if (!c) return; const u = (x - 17.5 - sx * k) / rx, v = (y - top - sy) / ry, q = u * u + v * v; if (q > 1) return; return u + v > 0.75 ? CR[2] : CR[4]; });
  b.blit(cap); b.outline(OL);
  return [b, 18, 'bottom'];
}
/** booster: a mat of leaves with light running to the right, petals of light above */
function mBooster(f) {
  const b = new Bmp(58, 12), mat = [VN[0], VN[2], VN[3], VN[4], VN[5]];
  b.rect(1, 7, 56, 4, VN[2]); b.rect(1, 7, 56, 1, VN[5]); b.rect(1, 10, 56, 1, VN[0]); b.rect(2, 8, 54, 2, VN[0]); b.px(1, 7, VN[3]); b.px(56, 7, VN[3]);
  // leaf tips along the mat, all leaning right
  for (let x = 5; x < 54; x += 8) { b.px(x, 7, VN[8]); b.px(x + 1, 7, VN[8]); b.px(x + 2, 7, VN[3]); }
  // running chevrons in the channel, and as petals of light above it
  for (let x = 0; x < 54; x++) { const p = ((x - f * 2) % 8 + 8) % 8; if (p < 3) { b.px(2 + x, 8, p === 2 ? TL[5] : TL[3]); b.px(2 + x, 9, p === 2 ? TL[4] : TL[1]); } }
  for (let cx = -12 + f * 4; cx < 56; cx += 16) for (let j = 0; j < 5; j++) { const x = cx + (j < 3 ? j : 4 - j) * 2 + 2, y = 1 + j; for (let i = 0; i < 4; i++) { const xx = x + i; if (xx > 2 && xx < 55) b.px(xx, y, i === 3 ? WH : i === 2 ? TL[5] : i === 1 ? TL[3] : TL[2]); } }
  b.outline(OL, { only: c => mat.includes(c) });
  return [b, 29, 12];
}
/** moving platform: a floating slab of rock, turf on top, roots and a glowing crystal below */
function mPlatform(f) {
  const b = new Bmp(74, 24), r = rng(5), ox = 1, dep = [];
  for (let x = 0; x < 72; x++) { const u = (x - 35.5) / 36; dep.push(Math.round(4 + 7 * Math.sqrt(1 - u * u) + (x % 9 === 4 ? 1 : 0) - (x % 13 === 7 ? 1 : 0))); }
  for (let x = 0; x < 72; x++) for (let y = 0; y <= dep[x]; y++) { const k = dep[x] - y; b.px(ox + x, y, y === 0 ? GR[7] : y === 1 ? GR[6] : y === 2 ? GR[4] : k === 0 ? PK[2] : k < 2 ? PK[3] : y < 6 ? PK[5] : PK[4]); }
  for (let x = 1; x < 71; x++) { const l = [0, 2, 1, 3, 0, 1, 2][(x * 5) % 7]; for (let j = 0; j < l; j++) if (3 + j < dep[x] - 1) b.px(ox + x, 3 + j, j === l - 1 ? GR[3] : GR[4]); }
  for (const x0 of [16, 34, 55]) { let x = x0; for (let y = 6; y < dep[x0] - 1; y++) { b.px(ox + x, y, PK[3]); b.px(ox + x + 1, y, PK[6]); if (r() < 0.5) x += r() < 0.5 ? -1 : 1; } }
  for (const [x, y, len] of [[6, 6, 5], [22, 8, 7], [41, 7, 6], [60, 6, 5], [27, 6, 4], [47, 9, 5]]) b.rect(ox + x, y, len, 1, PK[6]);
  for (const [x0, len, s] of [[9, 4, 1], [20, 7, -1], [29, 5, 1], [44, 8, 1], [53, 5, -1], [63, 3, 1]]) { let x = x0; for (let i = 0; i < len; i++) { b.px(ox + x + (i > 2 && f ? s : 0), dep[x0] + 1 + i, i < 2 ? BR[3] : BR[2]); if (i === 2 || i === 5) x += s; } }
  for (let j = 0; j < 6; j++) { const w2 = j < 1 ? 1 : j < 3 ? 2 : j < 5 ? 1 : 0; for (let i = -w2; i <= w2; i++) b.px(ox + 36 + i, dep[36] + 1 + j, i < 0 ? (f ? TL[4] : TL[3]) : i === 0 ? (f ? WH : TL[4]) : TL[2]); }
  b.outline(OL); b.rect(1, 0, 72, 1, GR[7]);
  return [b, 37, 0];
}
function mCrumble() {
  const b = new Bmp(66, 20), r = rng(77), ox = 1; const edge = []; let e = 13;
  for (let x = 0; x < 64; x++) { if (r() < 0.4) e += r() < 0.5 ? -1 : 1; e = clamp(e, 10, 15); edge.push(x < 2 || x > 61 ? Math.min(e, 11) : e); }
  for (let x = 0; x < 64; x++) for (let y = 0; y <= edge[x]; y++) b.px(ox + x, y, y === 0 ? GR[7] : y === 1 ? GR[5] : y === 2 ? ((x * 7) % 5 < 3 ? GR[4] : PK[6]) : y === 3 && (x * 3) % 7 < 2 ? GR[3] : y < 7 ? PK[5] : y < 11 ? PK[4] : PK[3]);
  for (let i = 0; i < 14; i++) { const x = 2 + ((r() * 56) | 0), y = 4 + ((r() * 6) | 0); b.rect(ox + x, y, 2 + ((r() * 3) | 0), 1, r() < 0.5 ? PK[4] : PK[6]); }
  for (const x0 of [14, 33, 49]) { let x = x0, y = 0; while (y <= edge[clamp(x, 0, 63)]) { b.px(ox + x, y, y < 2 ? GR[2] : PK[2]); if (y > 1) b.px(ox + x + 1, y, PK[6]); y++; if (r() < 0.45) x += r() < 0.5 ? -1 : 1; } }
  for (const [x, y] of [[21, 5], [22, 6], [23, 6], [42, 4], [41, 5], [40, 6], [40, 7]]) b.px(ox + x, y, PK[2]);
  for (const x of [6, 26, 44, 58]) { b.px(ox + x, edge[x] + 1, BR[3]); b.px(ox + x, edge[x] + 2, BR[2]); if (x !== 26) b.px(ox + x + 1, edge[x] + 3, BR[2]); }
  b.outline(OL); b.rect(1, 0, 64, 1, GR[7]); b.d[0] = 0; b.d[65] = 0;
  return [b, 33, 0];
}
function mDebris() {
  const shapes = [[[1, 3], [6, 0], [11, 2], [10, 9], [4, 11], [0, 8]], [[2, 0], [9, 1], [11, 6], [6, 10], [0, 6]], [[0, 2], [7, 0], [9, 5], [5, 8], [1, 7]], [[3, 0], [8, 2], [7, 7], [2, 8], [0, 4]]];
  return shapes.map((pts, k) => { const b = new Bmp(14, 14); b.poly(pts.map(([x, y]) => [x + 1, y + 1]), PK[4]); const src = b.clone();
    b.each((x, y, c) => { if (!c) return; if (!src.get(x, y - 1) || !src.get(x - 1, y)) return k % 2 ? PK[6] : GR[5]; if (!src.get(x + 1, y) || !src.get(x, y + 1)) return PK[3]; if (!src.get(x + 2, y + 1)) return PK[3]; if (!src.get(x - 2, y - 1)) return PK[5]; });
    b.px(5, 5, PK[2]); b.px(6, 6, PK[2]); b.outline(OL); return [b, 7, 7]; });
}
/** spikes: bramble thorns, pale and sharp, out of a dark tangle */
function brambles() {
  const b = new Bmp(34, 18), base = 16; const K = md('100'), K2 = md('321');
  // the tangle: arching canes
  for (const [x0, x1, h] of [[1, 14, 6], [8, 24, 8], [18, 32, 6], [3, 30, 3], [12, 20, 4]]) for (let x = x0; x <= x1; x++) { const y = base - Math.round(Math.sin((x - x0) / (x1 - x0) * Math.PI) * h); b.px(x, y, K2); b.px(x, y + 1, K); }
  for (let x = 1; x < 33; x++) { b.px(x, base, K); if (x % 3 === 0) b.px(x, base - 1, K2); }
  // thorns: [baseL, baseR, tipX, tipY]
  const th = [[1, 4, 2, 7], [5, 9, 8, 1], [10, 13, 12, 8], [13, 17, 15, 3], [18, 22, 21, 0], [23, 26, 24, 7], [27, 31, 30, 4]];
  for (const [l, r, tx, ty] of th) { for (let y = ty; y <= base - 2; y++) { const t = (y - ty) / (base - 2 - ty), xl = Math.round(tx + (l - tx) * t), xr = Math.round(tx + (r - tx) * t), xm = Math.round(tx + ((l + r) / 2 - tx) * t);
      for (let x = xl; x <= xr; x++) b.px(x, y, t > 0.78 ? (x < xm ? md('420') : md('310')) : x < xm ? CR[4] : x === xm ? WH : CR[1]); if (xr > xm + 1 && t <= 0.78) b.px(xr, y, CR[0]); }
    b.px(tx, ty, WH); b.px(tx, ty + 1, RD[4]); b.px(tx + (tx > (l + r) / 2 ? -1 : 1), ty + 2, RD[3]); }
  // small side thorns on the canes, berries
  for (const [x, y] of [[6, 11], [16, 9], [26, 11], [11, 13]]) { b.px(x, y, CR[4]); b.px(x + 1, y + 1, CR[1]); }
  for (const [x, y] of [[4, 14], [29, 13]]) { b.px(x, y, FI[3]); b.px(x + 1, y, FI[1]); }
  b.outline(OL);
  return [b, 17, 'bottom'];
}
/** crate: a cracked block of grey stone bound with vines */
function mCrate() {
  const b = new Bmp(30, 30);
  b.rect(1, 1, 28, 28, GY[3]);
  b.rect(1, 1, 28, 1, GY[6]); b.rect(1, 2, 28, 1, GY[5]); b.rect(1, 1, 1, 28, GY[5]); b.rect(2, 3, 1, 25, GY[4]); b.rect(28, 2, 1, 27, GY[1]); b.rect(27, 4, 1, 24, GY[2]); b.rect(1, 28, 28, 1, GY[0]); b.rect(2, 27, 26, 1, GY[1]);
  for (const [x, y, w2] of [[5, 5, 7], [6, 6, 4], [15, 8, 5], [5, 20, 5], [6, 21, 3], [10, 24, 6]]) b.rect(x, y, w2, 1, GY[4]);
  for (const [x, y, w2] of [[9, 10, 4], [14, 21, 4], [6, 25, 4], [16, 5, 3], [24, 22, 2]]) b.rect(x, y, w2, 1, GY[2]);
  // the crack: from the top, forking
  const path = (pts) => { for (let i = 0; i < pts.length - 1; i++) { b.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], GY[0]); } for (const [x, y] of pts) b.px(x + 1, y + 1, GY[5]); };
  path([[13, 1], [12, 4], [14, 6], [12, 9], [13, 11]]); path([[13, 11], [10, 16], [11, 19], [8, 22], [9, 27]]); path([[13, 11], [16, 17], [15, 20], [18, 24], [17, 27]]);
  b.px(12, 2, GY[0]); b.px(13, 2, GY[0]); b.px(14, 1, GY[0]);
  // vines: one across, one down, knotted where they cross
  for (let x = 1; x < 29; x++) { const y = 13 + Math.round(Math.sin(x * 0.5) * 0.8); b.px(x, y - 1, VN[7]); b.px(x, y, VN[5]); b.px(x, y + 1, VN[3]); b.px(x, y + 2, GY[1]); }
  for (let y = 1; y < 29; y++) { const x = 22 + Math.round(Math.sin(y * 0.45 + 1) * 0.8); b.px(x - 1, y, VN[7]); b.px(x, y, VN[5]); b.px(x + 1, y, VN[3]); b.px(x + 2, y, GY[1]); }
  b.ball(22, 13.5, 3, 3, [VN[2], VN[3], VN[5], VN[6], VN[7]]);
  for (const [x, y, c] of [[17, 10, VN[6]], [18, 10, VN[6]], [16, 9, VN[7]], [17, 9, VN[6]], [15, 8, VN[6]], [16, 8, VN[4]], [18, 11, VN[3]], [25, 17, VN[6]], [26, 18, VN[6]], [26, 17, VN[7]], [27, 19, VN[4]], [25, 18, VN[3]], [6, 16, VN[6]], [5, 17, VN[6]], [6, 17, VN[4]], [4, 18, VN[4]]]) b.px(x, y, c);
  // moss on the top edge
  for (const [x, len] of [[3, 7], [16, 4]]) for (let i = 0; i < len; i++) { b.px(x + i, 1, GR[6]); b.px(x + i, 2, GR[4]); if (i % 3 !== 1) b.px(x + i, 3, GR[3]); if (i % 4 === 2) b.px(x + i, 4, GR[3]); }
  for (const [x, y] of [[1, 1], [28, 1], [1, 28], [28, 28]]) b.d[y * 30 + x] = 0;
  b.outline(OL);
  return [b, 15, 'bottom'];
}
/** rolling boulder: a lumpy rock whose bumps, pits and cracks turn while the light stays put */
function mBoulder(f) {
  const S = 28, b = new Bmp(S, S), c = 14, a0 = f * Math.PI / 2;
  const rad = t => 11.6 + 1.1 * Math.sin(3 * (t - a0) + 1) + 0.7 * Math.sin(5 * (t - a0) + 2);
  b.each((x, y) => { const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy), t = Math.atan2(dy, dx), R0 = rad(t); if (d > R0) return;
    const z = Math.sqrt(Math.max(0, 1 - (d / R0) ** 2)), l = (-dx * 0.5 - dy * 0.62) / R0 * 0.75 + z * 0.35; return l > 0.62 ? GY[6] : l > 0.36 ? GY[5] : l > 0.05 ? GY[4] : l > -0.3 ? GY[3] : l > -0.55 ? GY[2] : GY[1]; });
  const at = (ang, rr) => [Math.round(c - 0.5 + Math.cos(ang + a0) * rr), Math.round(c - 0.5 + Math.sin(ang + a0) * rr)];
  const dk = (x, y) => { const g = b.get(x, y), i = GY.indexOf(g); if (i > 0) b.px(x, y, GY[Math.max(0, i - 2)]); }, lt = (x, y) => { const g = b.get(x, y), i = GY.indexOf(g); if (i >= 0) b.px(x, y, GY[Math.min(6, i + 1)]); };
  // a crack across, off-centre, and three pits
  for (let k = -8; k <= 7; k++) { const [x2, y2] = at(0.5 + Math.PI * (k < 0 ? 1 : 0) + k * 0.03, Math.abs(k) * 1.1); dk(x2, y2); lt(x2 + 1, y2 + 1); }
  for (const [ang, rr] of [[2.2, 7], [4.1, 6.5], [5.6, 8]]) { const [x, y] = at(ang, rr); dk(x, y); dk(x + 1, y); dk(x, y + 1); lt(x + 1, y + 1); lt(x + 2, y + 1); }
  for (const [ang, rr] of [[1.2, 5], [3.3, 3]]) { const [x, y] = at(ang, rr); lt(x, y); lt(x + 1, y); }
  b.outline(OL);
  return [b, 14, 14];
}
/** a hanging curtain of leaves and thin vines */
function leafwall() {
  const b = new Bmp(30, 100), K = md('100'), BACK = [md('210'), md('321')], FRONT = [md('321'), md('543'), md('654')], DRY = [md('310'), md('420'), md('531')];
  // a curtain of dry dead creepers: thin twisted stems, thorns, a few curled leaves
  const strand = (x0, len, P, ph, front) => { let x = x0; for (let y = 4; y < len; y++) { x = Math.round(x0 + Math.sin(y * 0.13 + ph) * 2 + Math.sin(y * 0.41 + ph * 2) * 0.7); b.px(x, y, P[front ? 1 : 0]); if (front) { b.px(x + 1, y, P[0]); if (y % 9 < 3) b.px(x, y, P[2]); }
      const k = y + ((ph * 5) | 0); if (k % 11 === 0 && y > 8) { const d = ((k / 11) | 0) % 2 ? 1 : -1, bx = x + (d > 0 ? (front ? 2 : 1) : -1); b.px(bx, y, front ? md('432') : P[0]); b.px(bx + d, y + 1, front ? VN[7] : P[1]); if (front) b.px(bx + d * 2, y + 2, VN[8]); }
      if (front && k % 23 === 7 && y > 10) { const d = ((k / 23) | 0) % 2 ? 1 : -1, bx = x + (d > 0 ? 2 : -1); for (const [i, j, c] of [[0, 0, DRY[1]], [1, 0, DRY[2]], [1, 1, DRY[1]], [2, 1, DRY[2]], [2, 2, DRY[0]], [3, 2, DRY[1]], [3, 3, DRY[0]]]) b.px(bx + i * d, y + j, c); } }
    b.px(x, len, P[0]); b.px(x + (ph > 3 ? 1 : -1), len + 1, P[0]); b.px(x + (ph > 3 ? 2 : -2), len + 1, P[0]); };
  strand(8, 82, BACK, 1, false); strand(15, 93, BACK, 4, false); strand(22, 76, BACK, 2.4, false); strand(26, 60, BACK, 5.5, false);
  strand(5, 89, FRONT, 0.5, true); strand(12, 71, FRONT, 3, true); strand(18, 95, FRONT, 5.2, true); strand(24, 85, FRONT, 2, true);
  // the charred bough they hang from, an ember in it, one last green leaf
  limb(b, [[2, 4], [9, 3], [20, 5], [28, 3]], 3.2, 2.6, [md('100'), md('210'), md('321'), md('543')]);
  b.px(13, 5, FI[3]); b.px(14, 5, FI[5]); b.px(15, 6, FI[3]); b.px(21, 4, md('210')); b.px(22, 5, md('210'));
  for (const [i, j, c] of [[0, 0, md('241')], [1, 0, md('352')], [1, 1, md('241')], [2, 1, md('473')], [2, 2, md('241')]]) b.px(19 + i, 52 + j, c);
  b.outline(K);
  return [b, 15, 'top'];
}
function leafFx(f) {
  const b = new Bmp(10, 10), a = f * Math.PI / 3 + 0.3, ry = [2.3, 1.5, 0.8, 1.7, 2.3, 1.1][f], ca = Math.cos(a), sa = Math.sin(a);
  b.each((x, y) => { const dx = x - 4.5, dy = y - 4.5, u = dx * ca + dy * sa, v = -dx * sa + dy * ca, w2 = ry * (1 - (u / 3.9) ** 2); if (Math.abs(u) > 3.9 || Math.abs(v) > w2) return; return Math.abs(v) < 0.5 ? VN[8] : v < 0 ? VN[6] : VN[4]; });
  b.outline(VN[1]);
  return [b, 5, 5];
}
/** the open end of the hollow log, seen at a slant */
function logend() {
  const b = new Bmp(22, 56);
  b.each((x, y) => { const dx = x + 0.5 - 11, dy = y + 0.5 - 28, q = Math.hypot(dx / 9.6, dy / 26.6); if (q > 1) return;
    const qb = Math.hypot(dx / 8.4, dy / 25.4), qr = Math.hypot(dx / 7, dy / 24), qh = Math.hypot(dx / 5.4, dy / 22.4);
    if (qb > 1) return dx + dy * 0.4 < 0 ? BR[3] : BR[1];
    if (qh > 1) return qr > 0.96 && qr < 1.06 ? BR[4] : dx + dy * 0.5 < -3 ? BR[6] : dx + dy * 0.5 > 4 ? BR[4] : BR[5];
    return qh > 0.86 && dx > 0 ? BR[2] : dx > 1 ? BR[1] : dy < -8 ? OL : BR[0]; });
  for (const y of [14, 30, 43]) { b.pxOn(3, y, BR[2]); b.pxOn(4, y + 1, BR[2]); }
  b.outline(OL);
  return [b, 11, 28];
}
/** goal: a weathered stone pillar with the resistance's banner, a yellow bolt on blue */
function goal(f, win) {
  const b = new Bmp(60, 84), gy = 82, cx = 30, NB = R('012 013 024 135 246');
  box(b, cx - 15, gy - 4, 30, 5, [GY[1], GY[3], GY[5]]); box(b, cx - 11, gy - 9, 22, 5, [GY[2], GY[4], GY[6]]);
  for (let y = 13; y < gy - 9; y++) for (let i = -6; i <= 6; i++) b.px(cx + i, y, i === -6 ? GY[6] : i < -2 ? GY[5] : i < 2 ? GY[4] : i < 5 ? GY[3] : GY[2]);
  for (let y = 15; y < gy - 10; y++) { b.px(cx - 3, y, GY[4]); b.px(cx + 1, y, GY[3]); }
  // weathering and moss low on the pillar
  for (const [x, y] of [[-6, 56], [-6, 57], [-5, 57], [6, 62], [5, 63], [6, 63], [-6, 67], [3, 54], [3, 55], [4, 56], [4, 57], [3, 58], [3, 59], [2, 60]]) b.px(cx + x, y, GY[1]);
  for (const [x, y, c] of [[-6, 68, GR[4]], [-5, 69, GR[4]], [-6, 69, GR[5]], [-6, 70, GR[3]], [-5, 70, GR[4]], [-4, 71, GR[3]], [-6, 71, GR[4]], [-5, 71, GR[3]], [-11, gy - 10, GR[5]], [-10, gy - 10, GR[4]], [-9, gy - 10, GR[5]], [-8, gy - 10, GR[3]], [8, gy - 5, GR[4]], [9, gy - 5, GR[5]], [10, gy - 5, GR[4]], [12, gy - 5, GR[3]], [-14, gy - 5, GR[4]], [-13, gy - 5, GR[5]]]) b.px(cx + x, y, c);
  // capital and a gilt ball
  box(b, cx - 8, 9, 17, 4, [GY[2], GY[4], GY[6]]); box(b, cx - 5, 6, 11, 3, [GY[2], GY[4], GY[6]]);
  b.ball(cx + 0.5, 3.5, 2.6, 2.6, win ? [YL[3], YL[4], YL[5], YL[6]] : [YL[1], YL[2], YL[3], YL[5]]);
  // crossbar with rope ties
  for (let x = cx - 23; x <= cx + 23; x++) { b.px(x, 15, BR[5]); b.px(x, 16, BR[3]); b.px(x, 17, BR[1]); }
  for (const x of [cx - 24, cx + 24]) { b.rect(x - 1, 14, 2, 5, BR[4]); b.px(x - 1, 14, BR[6]); b.px(x, 18, BR[1]); }
  for (const x of [cx - 7, cx + 6]) { b.rect(x, 14, 2, 5, CR[3]); b.px(x + 1, 15, CR[1]); b.px(x + 1, 17, CR[1]); }
  // the banner: flat cloth first, then each column is stretched by the wave
  const BW = 40, BH = 36, cl = new Bmp(BW, BH + 4);
  const bolt = [[8, 0], [13, 0], [8, 7], [12, 7], [3, 18], [5, 10], [1, 10]].map(([x, y]) => [(x - 7) * 1.5 + 19.5, (y - 9) * 1.45 + 15.5]);
  for (let i = 0; i < BW; i++) { const bot = BH - Math.round(Math.max(0, 8 - Math.abs(i - 19.5) * 0.8)); for (let j = 0; j < bot; j++) cl.px(i, j, i < 2 || i > BW - 3 || j < 2 || j >= bot - 2 ? NB[4] : NB[2]); }
  const bb = new Bmp(BW, BH + 4); bb.poly(bolt, win ? YL[5] : YL[4]); const s0 = bb.clone();
  bb.each((x, y, c) => { if (!c) return; if (!s0.get(x - 1, y) || !s0.get(x - 1, y - 1)) return win ? WH : YL[5]; if (!s0.get(x + 1, y) || !s0.get(x + 1, y + 1)) return win ? YL[4] : YL[2]; if (win && s0.get(x - 2, y) && s0.get(x + 2, y)) return f % 2 ? YL[6] : WH; });
  bb.outline(win ? (f % 2 ? YL[4] : YL[3]) : NB[0]); if (win) bb.outline(f % 2 ? YL[2] : NB[3], { diag: true });
  cl.blit(bb, 0, 0, { mask: true });
  for (let i = 0; i < BW; i++) { const ph = i * 0.36 - f * 1.5708, s = Math.sin(ph), cs = Math.cos(ph), k = 1 + s * 2 / BH;
    for (let yy = 0; yy < BH + 4; yy++) { const j = Math.floor(yy / k); let c = cl.get(i, j); if (!c) continue; const ni = NB.indexOf(c);
      if (ni >= 0 && j > 3) c = NB[clamp(ni + (cs > 0.55 ? 1 : cs < -0.55 ? -1 : 0), 0, 4)]; else if (ni < 0 && cs < -0.7 && !win) c = c === YL[5] ? YL[4] : c === YL[4] ? YL[3] : c;
      b.px(cx - 20 + i, 18 + yy, c); } }
  b.outline(OL);
  if (win) for (let k = 0; k < 5; k++) { const a = k * 1.257 + f * 0.6, x = Math.round(cx + Math.cos(a) * 25), y = Math.round(34 + Math.sin(a) * 22); b.pxOff(x, y, WH); if ((k + f) % 2) { b.pxOff(x - 1, y, YL[5]); b.pxOff(x + 1, y, YL[5]); b.pxOff(x, y - 1, YL[5]); b.pxOff(x, y + 1, YL[5]); } }
  return [b, cx, 'bottom'];
}
/** a knot of roots where a vine leaves the ground */
function vineroot() {
  const b = new Bmp(46, 40), gy = 38, A = [VN[2], VN[3], VN[4], VN[5], VN[6], VN[7]], Wd = [md('100'), md('210'), md('321'), md('432')], Wb = [md('100'), md('100'), md('210'), md('321')];
  limb(b, bez([24, gy - 17], [40, gy - 19], [43, gy], 16), 2.4, 1.1, Wb); limb(b, bez([16, gy - 14], [3, gy - 16], [2, gy], 16), 2.2, 1.1, Wb);
  limb(b, bez([19, gy], [15, gy - 16], [24, gy - 26], 18).concat(bez([24, gy - 26], [28, gy - 31], [36, gy - 33], 8)), 5.4, 4.6, A);
  limb(b, bez([21, gy - 11], [31, gy - 12], [33, gy], 14), 2.8, 1.3, Wd); limb(b, bez([17, gy - 9], [9, gy - 10], [8, gy], 14), 2.6, 1.3, Wd); limb(b, bez([20, gy - 5], [25, gy - 5], [26, gy], 8), 1.8, 1, Wd);
  for (const [x0, y0, n] of [[14, gy - 8, 9], [14, gy - 17, 10], [18, gy - 25, 10], [26, gy - 33, 8]]) for (let k = 0; k < n; k++) { const x = x0 + k, y = y0 - Math.round(k * 0.55 + Math.sin(k / n * Math.PI) * 1.2); if (A.includes(b.get(x, y))) { b.px(x, y, VN[2]); if (A.includes(b.get(x, y + 1))) b.px(x, y + 1, VN[7]); } }
  b.ball(19, gy - 11, 3, 2.6, [VN[2], VN[3], VN[5], VN[6]]);
  // an ember in the split of the stem, thorns, one dry leaf
  for (const [x, y, c] of [[17, gy - 21, md('210')], [18, gy - 21, FI[3]], [19, gy - 22, FI[5]], [20, gy - 22, FI[4]], [21, gy - 23, FI[2]], [18, gy - 22, md('210')], [19, gy - 23, md('210')], [20, gy - 23, md('210')], [19, gy - 21, md('100')], [20, gy - 21, md('100')]]) b.px(x, y, c);
  for (const [x, y, d] of [[26, gy - 20, 1], [11, gy - 18, -1], [30, gy - 30, 1]]) { b.px(x, y, md('432')); b.px(x + d, y - 1, VN[7]); b.px(x + d * 2, y - 2, VN[8]); }
  for (const [i, j, c] of [[0, 0, md('420')], [1, -1, md('531')], [2, -1, md('531')], [2, -2, md('642')], [3, -2, md('531')], [3, -3, md('420')]]) b.px(30 + i, gy - 33 + j, c);
  for (const [x, c] of [[5, GR[4]], [6, GR[3]], [12, GR[4]], [29, GR[3]], [36, GR[4]], [37, GR[3]], [22, GR[4]]]) { b.pxOff(x, gy, c); b.pxOff(x, gy - 1, c); }
  b.outline(OL);
  return [b, 21, 'bottom'];
}

// ---------------------------------------------------------------- scenery (muted, plum outline)
function pine(Wd, Hd, tiers, seed, P = FL) {
  const b = new Bmp(Wd, Hd), gy = Hd - 2, cx = Wd >> 1, r = rng(seed), top = 2, th = Math.max(4, Math.round(Wd / 10));
  for (let y = gy - Math.round(Hd * 0.16); y <= gy; y++) for (let i = 0; i < th; i++) b.px(cx - (th >> 1) + i, y, i === 0 ? BK[3] : i === th - 1 ? BK[0] : i < th / 2 ? BK[2] : BK[1]);
  b.px(cx - (th >> 1) - 1, gy, BK[2]); b.px(cx - (th >> 1) + th, gy, BK[1]);
  const span = gy - Math.round(Hd * 0.1) - top, f = new Bmp(Wd, Hd);
  for (let k = tiers - 1; k >= 0; k--) { const ya = top + span * k / tiers * 0.92, yb = top + span * (k + 1) / tiers + 3, hw = (Wd / 2 - 2) * (0.3 + 0.7 * (k + 1) / tiers), t = new Bmp(Wd, Hd);
    for (let y = Math.floor(ya); y <= yb + 4; y++) for (let x = 0; x < Wd; x++) { const u0 = Math.abs(x + 0.5 - cx), tt = clamp((y - ya) / (yb - ya), 0, 1.3), half = hw * Math.pow(tt, 0.85); if (u0 > half) continue;
      const tooth = [0, 1, 2, 3, 2, 1][(x + k * 2) % 6], bottom = yb - tooth + (u0 / hw) * 3; if (y > bottom) continue;
      const u = (x + 0.5 - cx) / Math.max(1, half); let c = u < -0.3 ? P[3] : u < 0.35 ? P[2] : P[1]; if (y > bottom - 2) c = u < 0.1 ? P[2] : P[1]; if (y > bottom - 2 && u > 0.35) c = P[0];
      t.px(x, y, c); }
    f.blit(t, 0, 3, { mask: true, tint: () => P[0] }); f.blit(t, 0, 0); }
  for (let i = 0; i < Wd * Hd / 50; i++) { const x = (r() * Wd) | 0, y = (r() * Hd) | 0, c = f.get(x, y); if (c === P[3]) { f.px(x, y, P[4]); if (f.get(x - 1, y + 1) === P[3]) f.px(x - 1, y + 1, P[4]); } else if (c === P[2]) { f.px(x, y, P[1]); if (f.get(x + 1, y + 1) === P[2]) f.px(x + 1, y + 1, P[1]); } }
  b.blit(f); return b;
}
const TRUNK = [BK[0], BK[1], BK[2], BK[3]], F_DARK = [FL[0], FL[0], FL[1], FL[2]], F_MID = [FL[0], FL[1], FL[2], FL[3]], F_LIT = [FL[1], FL[2], FL[3], FL[4]];
function treeRound() {
  // what is left of a big broad tree: a thick trunk and a wide crown of bare limbs, a few dead leaves clinging
  const b = bareTree(72, 86, 5, [CH[0], CH[1], CH[2], CH[3]], 1.3), r = rng(31), s = b.clone();
  for (let i = 0; i < 60; i++) { const x = 4 + ((r() * 64) | 0), y = 3 + ((r() * 40) | 0); if (s.get(x, y) && !s.get(x, y - 1) && !s.get(x + 1, y - 1) && r() < 0.5) { b.px(x, y - 1, md('201')); b.px(x + 1, y - 1, md('311')); b.px(x + 1, y - 2, md('201')); if (r() < 0.5) b.px(x - 1, y - 1, md('201')); } }
  for (const [x, y] of [[34, 60], [35, 59], [36, 58]]) b.pxOn(x, y, md('100'));
  b.pxOn(36, 50, FI[2]); b.pxOn(36, 49, FI[4]); b.pxOn(37, 48, FI[2]);
  return done(b);
}
function treeWind() {
  // a leaning snag, its bare limbs all swept one way
  const b = new Bmp(68, 64), gy = 62;
  limb(b, bez([14, gy], [16, gy - 26], [36, gy - 38], 16), 4.4, 2.2, TRUNK); limb(b, [[12, gy - 2], [6, gy]], 2.2, 1.2, TRUNK); limb(b, [[16, gy - 2], [23, gy]], 2.2, 1.2, TRUNK);
  for (const [p0, p1, p2, r0] of [[[36, gy - 38], [50, gy - 46], [64, gy - 42], 2], [[30, gy - 34], [42, gy - 52], [58, gy - 54], 1.8], [[24, gy - 28], [30, gy - 46], [44, gy - 58], 1.6], [[34, gy - 36], [48, gy - 36], [60, gy - 30], 1.5], [[20, gy - 22], [30, gy - 26], [38, gy - 22], 1.3]]) { const pts = bez(p0, p1, p2, 14); limb(b, pts, r0, 0.6, TRUNK);
    for (const k of [6, 10]) { const [x, y] = pts[k]; limb(b, [[x, y], [x + 5, y - 4], [x + 9, y - 4]], 0.9, 0.5, TRUNK); } }
  return done(b);
}
/** bare branching tree; P = 4 tones dark->light */
function bareTree(Wd, Hd, seed, P, spread = 1) {
  const b = new Bmp(Wd, Hd), gy = Hd - 2, r = rng(seed), cx = Wd >> 1;
  const branch = (x, y, a, len, th) => { for (let i = 0; i < len; i++) { const w = Math.max(1, Math.round(th * (1 - i / len))); for (let j = 0; j < w; j++) b.px(x + j - (w >> 1), y, j === 0 && w > 1 ? P[3] : j === w - 1 && w > 2 ? P[0] : P[1]); x += Math.cos(a); y += Math.sin(a); a += (r() - 0.5) * 0.25;
      if (th > 1.6 && i > len * 0.3 && r() < 0.16) branch(x, y, a + (r() < 0.5 ? -0.8 : 0.8) * spread, len * 0.5, th * 0.55); } };
  branch(cx, gy, -Math.PI / 2 - 0.05, Hd * 0.5, 6);
  branch(cx, gy - Hd * 0.42, -Math.PI / 2 - 0.7 * spread, Hd * 0.36, 3.4); branch(cx, gy - Hd * 0.46, -Math.PI / 2 + 0.6 * spread, Hd * 0.4, 3.4); branch(cx - 1, gy - Hd * 0.3, -Math.PI / 2 - 1.1 * spread, Hd * 0.2, 2.4); branch(cx + 1, gy - Hd * 0.5, -Math.PI / 2 + 0.05, Hd * 0.36, 3);
  for (const [x0, d] of [[cx - 4, -1], [cx + 4, 1]]) for (let i = 0; i < 5; i++) { b.px(x0 + d * i, gy - 2 + Math.min(2, i), P[1]); b.px(x0 + d * i, gy - 1 + Math.min(1, i), P[0]); }
  b.px(cx - 1, gy - 12, P[3]); b.px(cx, gy - 20, P[3]); b.px(cx + 1, gy - 7, P[2]);
  return b;
}
function fern() {
  // charcoal scrub: burnt stalks, a few tipped with pale ash
  const b = new Bmp(36, 24), gy = 22;
  for (const [x, h, lean, tip] of [[4, 6, -1, 0], [7, 10, -0.6, 1], [10, 7, -0.2, 0], [13, 14, -0.3, 1], [16, 9, 0.1, 0], [18, 17, 0, 1], [21, 11, 0.3, 0], [24, 14, 0.5, 1], [27, 7, 0.4, 0], [30, 9, 0.9, 1], [32, 5, 1, 0]]) for (let j = 0; j < h; j++) { const xx = x + Math.round(lean * j * j / (h * 2.5)); b.px(xx, gy - j, j > h - 3 && tip ? md('544') : j % 5 === 4 ? md('433') : md('322')); if (j < h * 0.5) b.px(xx + 1, gy - j, md('211'));
    if (j === Math.floor(h * 0.6) && h > 8) { const s = lean <= 0 ? -1 : 1; b.px(xx + s, gy - j - 1, md('322')); b.px(xx + s * 2, gy - j - 2, md('322')); } }
  for (let x = 6; x < 31; x++) if (x % 3) b.px(x, gy, md('211'));
  return done(b);
}
function bush() {
  // dry brush: a dome of bare twigs
  const b = new Bmp(44, 26), gy = 24, r = rng(43), cx = 22;
  for (let i = 0; i < 13; i++) { const a = -Math.PI * (0.06 + 0.88 * (i + r() * 0.6) / 13.6), L = 12 + r() * 8, ex = cx + Math.cos(a) * L * 1.2, ey = gy + Math.sin(a) * L, pts = bez([cx + (r() - 0.5) * 8, gy], [cx + Math.cos(a) * L * 0.4 + (r() - 0.5) * 6, gy + Math.sin(a) * L * 0.8], [ex, ey], 10), c = i % 3 === 0 ? FY[3] : i % 3 === 1 ? FY[2] : FY[1];
    pts.forEach(([x, y], k) => { b.px(x, y, c); if (k === 5 || k === 8) { const s = r() < 0.5 ? -1 : 1; b.px(x + s, y - 1, c); b.px(x + s * 2, y - 2, c); if (r() < 0.5) b.px(x + s * 3, y - 2, c); } }); }
  for (const x of [17, 19, 22, 24, 27]) b.px(x, gy, FY[0]);
  return done(b);
}
function flowers() {
  // dead stalks, heads hanging; one pale flower has come through
  const b = new Bmp(28, 16), gy = 14;
  for (let x = 2; x < 26; x++) { const h = 2 + ((x * 7) % 4); if (x % 2) for (let j = 0; j < h; j++) b.px(x + (j > 2 ? 1 : 0), gy - j, j === h - 1 ? FY[3] : FY[2]); else b.px(x, gy, FY[1]); }
  for (const [x, h, d] of [[4, 8, 1], [14, 7, -1], [19, 10, 1], [23, 6, -1]]) { for (let j = 0; j < h; j++) b.px(x, gy - j, FY[1]); const y = gy - h; b.px(x + d, y, FY[1]); b.px(x + d * 2, y + 1, md('211')); b.px(x + d * 2, y + 2, md('100')); b.px(x + d * 3, y + 2, md('211')); }
  for (let j = 0; j < 11; j++) b.px(9, gy - j, FY[2]); b.px(9, gy - 12, WH); b.px(8, gy - 11, WH); b.px(10, gy - 11, WH); b.px(9, gy - 10, md('766')); b.px(9, gy - 11, YL[4]); b.px(10, gy - 8, md('241'));
  return done(b);
}
function mushrooms() {
  const b = new Bmp(26, 18), gy = 16;
  const m = (cx, h, w2, P) => { for (let y = gy - h; y <= gy; y++) { b.px(cx - 1, y, CR[4]); b.px(cx, y, CR[3]); b.px(cx + 1, y, CR[1]); }
    const ch = Math.max(2, Math.round(w2 * 0.8)); for (let j = 0; j < ch; j++) { const half = Math.round(w2 * Math.sqrt(1 - ((ch - 1 - j) / ch) ** 2)); for (let x = cx - half; x <= cx + half; x++) b.px(x, gy - h - ch + j, j === ch - 1 ? P[0] : x < cx - half * 0.3 && j < ch - 2 ? P[3] : x > cx + half * 0.5 ? P[1] : P[2]); }
    b.px(cx - 1, gy - h - ch + 1, CR[4]); if (w2 > 3) { b.px(cx + 2, gy - h - 2, CR[4]); b.px(cx - 3, gy - h - 2, CR[3]); } };
  m(7, 8, 5, [LV[0], LV[1], LV[2], LV[3]]); m(17, 5, 4, [CR[1], CR[2], CR[4], CR[5]]); m(22, 2, 2, [LV[0], LV[1], LV[2], LV[3]]);
  for (const x of [2, 3, 11, 12, 13, 20, 24]) { b.px(x, gy, FY[2]); if (x % 2) b.px(x, gy - 1, FY[3]); }
  return done(b);
}
function rock(big) {
  const Wd = big ? 50 : 24, Hd = big ? 32 : 14, b = new Bmp(Wd, Hd), gy = Hd - 2, s = big ? 1 : 0.44, P = (x, y) => [1 + x * s, gy - y * (big ? 1 : 0.4)];
  const A = P(2, 0), B = P(5, 13), Cc = P(15, 25), D = P(30, 27), E = P(42, 17), F = P(46, 0), G = P(13, 11), H = P(28, 15), I = P(37, 7), J = P(11, 0), K = P(34, 0), M = P(22, 26), N = P(20, 13);
  facet(b, [A, B, G, J], [RK[1], RK[3], RK[4]]); facet(b, [J, G, N, P(21, 0)], [RK[0], RK[2], RK[3]]); facet(b, [P(21, 0), N, H, I, K], [RK[0], RK[1], RK[3]]); facet(b, [K, I, H, E, F], [RK[0], RK[1], RK[2]]);
  facet(b, [B, Cc, M, N, G], [RK[2], RK[4], RK[5]]); facet(b, [M, D, E, H, N], [RK[1], RK[3], RK[5]]);
  if (big) { for (const [x, y] of [[9, gy - 5], [10, gy - 4], [10, gy - 3], [28, gy - 8], [29, gy - 7], [29, gy - 6], [30, gy - 5], [40, gy - 9], [40, gy - 8], [41, gy - 7]]) b.px(x, y, RK[0]);
    for (const [x, y, len] of [[10, gy - 20, 4], [17, gy - 17, 5], [31, gy - 21, 4], [26, gy - 24, 3], [5, gy - 7, 3], [15, gy - 5, 3], [35, gy - 14, 3]]) for (let i = 0; i < len; i++) { const g = b.get(x + i, y), k = RK.indexOf(g); if (k > 0 && k < 5) b.px(x + i, y, RK[k - 1]); }
    for (const [x, y] of [[8, gy - 12], [9, gy - 13], [10, gy - 13], [9, gy - 12], [33, gy - 22], [34, gy - 22], [35, gy - 21], [22, gy - 1], [23, gy - 2], [24, gy - 1]]) b.px(x, y, FY[2]); b.px(9, gy - 14, FY[3]); b.px(34, gy - 23, FY[3]); b.px(23, gy - 3, FY[3]); }
  return done(b);
}
function logProp() {
  const b = new Bmp(56, 22), gy = 20;
  for (let x = 8; x < 52; x++) for (let j = 0; j < 12; j++) { if (x > 48 && (j < x - 48 || j > 11 - (x - 48))) continue; b.px(x, gy - 12 + j, j === 0 ? BK[3] : j < 3 ? BK[4] : j < 6 ? BK[3] : j < 9 ? BK[2] : j < 11 ? BK[1] : BK[0]); }
  for (let x = 12; x < 50; x += 5) { const j = 3 + ((x * 3) % 5); b.rect(x, gy - 12 + j, 3 + (x % 3), 1, BK[1]); }
  b.ellipse(8, gy - 6.5, 4.6, 6, BK[2]); b.ellipse(8, gy - 6.5, 3.6, 5, md('322')); b.ellipse(8, gy - 6.5, 2.2, 3.2, md('211')); b.ellipse(8, gy - 6.5, 1, 1.6, md('100')); b.px(7, gy - 10, md('433')); b.px(6, gy - 9, md('433'));
  b.rect(34, gy - 15, 3, 4, BK[2]); b.rect(34, gy - 15, 1, 4, BK[4]); b.rect(34, gy - 16, 3, 1, md('322'));
  // ash lying along the top, a crack still glowing
  for (const [x0, len] of [[16, 11], [39, 8]]) for (let i = 0; i < len; i++) { const e = Math.min(i, len - 1 - i); b.px(x0 + i, gy - 13, md('665')); if (e > 0) b.px(x0 + i, gy - 12, md('544')); }
  for (const [x, y, c] of [[24, gy - 6, md('100')], [25, gy - 6, FI[2]], [26, gy - 6, FI[4]], [27, gy - 5, FI[5]], [28, gy - 5, FI[3]], [29, gy - 5, FI[2]], [30, gy - 5, md('100')], [25, gy - 7, md('100')], [26, gy - 7, md('100')], [27, gy - 6, md('100')], [28, gy - 6, md('100')]]) b.px(x, y, c);
  return done(b);
}
function stump() {
  const b = new Bmp(28, 34), gy = 32;
  for (let y = gy - 11; y <= gy; y++) { const fl = y > gy - 3 ? gy - y < 1 ? 3 : gy - y < 2 ? 2 : 1 : 0; for (let x = 7 - fl; x <= 20 + fl; x++) b.px(x, y, x < 9 ? BK[4] : x < 13 ? BK[3] : x < 18 ? BK[2] : BK[1]); }
  for (const x of [10, 14, 17]) for (let y = gy - 9; y < gy - 1; y += 3) b.px(x, y + (x % 2), BK[0]);
  // the burnt top: charcoal with a glowing heart, a splinter standing
  b.ellipse(13.5, gy - 12, 7, 2.6, md('211')); b.ellipse(13.5, gy - 12, 4.4, 1.5, md('100')); b.px(12, gy - 12, FI[3]); b.px(13, gy - 12, FI[5]); b.px(14, gy - 12, FI[4]); b.px(15, gy - 12, FI[2]); b.px(8, gy - 13, md('322')); b.px(9, gy - 14, md('322')); b.px(10, gy - 14, md('322'));
  b.px(19, gy - 14, BK[2]); b.px(20, gy - 15, BK[3]); b.px(20, gy - 16, BK[3]); b.px(20, gy - 17, BK[4]);
  for (const [x, y, c] of [[6, gy - 3, md('433')], [7, gy - 4, md('544')], [8, gy - 3, md('433')], [16, gy - 5, FI[2]], [16, gy - 4, FI[3]]]) b.px(x, y, c);
  const o = done(b); wisp(b, 13, gy - 15, 14, 1); return o;
}
function grassTuft() {
  const b = new Bmp(24, 12), gy = 10;
  for (const [x, h, lean, c] of [[3, 4, -1, FY[2]], [5, 6, -1, FY[3]], [7, 5, 0, FY[2]], [9, 8, 0, FY[4]], [11, 6, 1, FY[3]], [12, 4, 0, FY[2]], [14, 7, 1, FY[3]], [16, 5, 1, FY[2]], [18, 6, 1, FY[3]], [20, 3, 1, FY[2]]]) for (let j = 0; j < h; j++) b.px(x + Math.round(lean * j * j / (h * 2.2)), gy - j, j === h - 1 ? FY[4] : c);
  return done(b);
}
function reeds() {
  const b = new Bmp(26, 30), gy = 28;
  for (const [x, h, lean, head] of [[4, 14, -1, 0], [7, 22, -0.4, 1], [10, 17, 0, 0], [13, 25, 0.2, 1], [16, 13, 0.6, 0], [19, 20, 0.7, 1], [22, 10, 1, 0]]) { let tx = x; for (let j = 0; j < h; j++) { tx = x + Math.round(lean * j * j / (h * 4)); b.px(tx, gy - j, j % 7 === 6 ? FY[3] : FY[2]); }
    if (head) { for (let j = 0; j < 6; j++) { b.px(tx, gy - h - j, BK[2]); b.px(tx + 1, gy - h - j, BK[1]); if (j > 0 && j < 5) b.px(tx - 1, gy - h - j, BK[3]); } b.px(tx, gy - h - 6, FY[3]); b.px(tx, gy - h - 7, FY[3]); }
    else { b.px(tx + (lean < 0 ? -1 : 1), gy - h, FY[3]); b.px(tx + (lean < 0 ? -2 : 2), gy - h + 1, FY[2]); } }
  for (const x of [5, 9, 12, 15, 18, 21]) { b.px(x, gy, FY[1]); b.px(x, gy - 1, FY[1]); }
  return done(b);
}
function cairn() {
  const b = new Bmp(22, 30), gy = 28; let y = gy;
  for (const [w2, h, dx, P] of [[16, 6, 0, [GY[1], GY[2], GY[3], GY[4], GY[5]]], [13, 5, 1, [RK[0], RK[1], RK[2], RK[3], RK[4]]], [11, 5, -1, [GY[1], GY[2], GY[3], GY[4], GY[5]]], [8, 4, 1, [RK[0], RK[1], RK[2], RK[3], RK[4]]], [5, 4, 0, [GY[1], GY[2], GY[4], GY[5], GY[6]]]]) { b.ball(11 + dx, y - h / 2, w2 / 2, h / 2 + 0.3, P); y -= h - 1; }
  return done(b);
}
function snowrock() {
  // a grey rock with ash lying on it
  const b = new Bmp(44, 24), gy = 22, G3 = [GS[1], GS[3], GS[5]];
  facet(b, [[2, gy], [5, gy - 9], [14, gy - 12], [12, gy]], [GS[1], GS[3], GS[4]]); facet(b, [[12, gy], [14, gy - 12], [30, gy - 10], [32, gy]], [GS[0], GS[2], GS[3]]); facet(b, [[32, gy], [30, gy - 10], [38, gy - 8], [41, gy]], [GS[0], GS[1], GS[2]]);
  facet(b, [[5, gy - 9], [12, gy - 17], [28, gy - 18], [38, gy - 8], [30, gy - 10], [14, gy - 12]], G3);
  for (let x = 6; x < 38; x++) { let top = 0; while (top < 24 && !b.get(x, top)) top++; const d = 2 + ((x * 5) % 3) + (x % 7 === 3 ? 1 : 0); for (let j = -1; j < d; j++) if (j < 0 ? x > 8 && x < 35 : b.get(x, top + j)) b.px(x, top + j, j === d - 1 ? md('544') : x > 30 ? md('665') : md('776')); }
  return done(b);
}
/** an overgrown, broken stone arch */
function ruin() {
  const b = new Bmp(50, 48), gy = 46, S3 = [RK[0], RK[2], RK[4]], r = rng(53);
  for (let k = 0; k < 3; k++) box(b, 33, gy - 7 - k * 7, 11 - (k === 2 ? 3 : 0), 8, S3);
  for (let k = 0; k < 5; k++) box(b, 5 + (k % 2), gy - 7 - k * 7, 11, 8, S3);
  b.each((x, y) => { const dx = x + 0.5 - 28, dy = y + 0.5 - (gy - 30), d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (d > 19 || d < 12 || a > -0.95 || a < -Math.PI) return; const blk = Math.floor((a + Math.PI) / 0.36); if (((a + Math.PI) % 0.36) < 0.05) return RK[0]; return d > 18 ? RK[4] : d < 13 ? RK[0] : blk % 2 ? RK[2] : RK[3]; });
  box(b, 3, gy - 2, 15, 3, S3); box(b, 31, gy - 2, 15, 3, S3);
  for (const [x, y] of [[9, gy - 20], [10, gy - 19], [10, gy - 18], [11, gy - 17], [37, gy - 10], [38, gy - 9], [38, gy - 8]]) b.px(x, y, RK[0]);
  facet(b, [[20, gy], [21, gy - 5], [27, gy - 6], [29, gy]], S3);
  // ivy over the top and down one side
  const iv = new Bmp(50, 48);
  for (const [x, y, rx, ry, P] of [[9, gy - 38, 6, 4, F_MID], [17, gy - 44, 6, 3.4, F_MID], [6, gy - 30, 4, 4, F_DARK], [26, gy - 46, 5, 3, F_LIT], [12, gy - 41, 4, 3, F_LIT], [38, gy - 22, 5, 3, F_MID], [36, gy - 24, 3, 2.4, F_LIT]]) clump(iv, x, y, rx, ry, P, r);
  ragged(iv, r, 0.3); b.blit(iv);
  for (const [x0, y0, len] of [[5, gy - 27, 12], [13, gy - 36, 8], [40, gy - 20, 7]]) for (let i = 0; i < len; i++) { b.px(x0 + (i % 5 === 4 ? 1 : 0), y0 + i, FL[2]); if (i % 4 === 1) b.px(x0 + 1, y0 + i, FL[3]); }
  return done(b);
}
function palm() {
  // a burnt palm: the trunk charred, the fronds down to their ribs
  const b = new Bmp(64, 78), gy = 76, tp = bez([22, gy], [25, gy - 34], [35, gy - 55], 22), crown = [36, gy - 57];
  const BACK = [md('100'), md('100'), md('201'), md('210')], MID = [md('100'), md('210'), md('321'), md('432')];
  const frond = (ex, ey, bend, P, bare) => { const pts = bez(crown, [crown[0] + ex * 0.5, crown[1] + ey - bend], [crown[0] + ex, crown[1] + ey], 26), s = ex < 0 ? -1 : 1;
    pts.forEach(([x, y], i) => { const t = i / 26; let len = bare ? (i % 5 === 2 && t > 0.25 ? 2 : 0) : Math.round(1 + 3 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.08))); if (!bare && i % 3 !== 0) len = Math.max(0, len - 3); for (let j = len; j >= 0; j--) b.px(x + s * Math.round(j * 0.5), y + j, j === 0 ? P[3] : j < len ? P[2] : P[1]); }); };
  frond(-25, 12, 14, BACK, false); frond(24, 14, 14, BACK, true); frond(6, -8, 8, BACK, true);
  limb(b, tp, 3.6, 2.2, [BK[0], BK[1], BK[2], BK[3], BK[4]]);
  tp.forEach(([x, y], i) => { if (i % 2 === 1) for (let k = -4; k <= 4; k++) { const X = Math.round(x + k), Y = Math.round(y + Math.abs(k) * 0.25); if (b.get(X, Y) && BK.includes(b.get(X, Y))) b.px(X, Y, k < -1 ? BK[2] : BK[0]); } });
  limb(b, [[20, gy - 1], [15, gy]], 2, 1, TRUNK); limb(b, [[24, gy - 1], [29, gy]], 2, 1, TRUNK);
  frond(-27, 22, 20, MID, false); frond(25, 26, 20, MID, true); frond(-21, -2, 12, MID, true); frond(23, 1, 12, MID, false); frond(13, -10, 6, MID, true);
  b.pxOn(28, gy - 30, FI[2]); b.pxOn(28, gy - 31, FI[4]); b.pxOn(29, gy - 32, FI[2]);
  return done(b);
}
function shell() {
  const b = new Bmp(14, 9), P = [md('533'), md('644'), md('755'), md('766'), WH];
  for (let y = 1; y < 7; y++) { const half = [2, 4, 5, 5, 4, 2][y - 1]; for (let x = 7 - half; x <= 6 + half; x++) b.px(x, y, y < 3 ? P[3] : y < 5 ? P[2] : P[1]); }
  for (const x of [3, 5, 7, 9]) for (let y = 2; y < 6; y++) b.pxOn(x + (y > 3 ? (x < 6 ? 1 : 0) : 0), y, x === 5 ? P[4] : P[1]);
  b.px(6, 7, P[1]); b.px(7, 7, P[0]); b.px(4, 1, P[4]); b.px(5, 1, P[4]);
  return done(b);
}
function driftwood() {
  const b = new Bmp(44, 16), gy = 14, P = [WD[0], WD[1], WD[2], WD[3], WD[4]];
  limb(b, bez([3, gy - 3], [20, gy - 8], [40, gy - 3], 20), 2.8, 1.6, P); limb(b, [[24, gy - 6], [31, gy - 12]], 1.6, 0.8, P); limb(b, [[13, gy - 5], [9, gy - 10]], 1.4, 0.7, P);
  for (const [x, y] of [[8, gy - 4], [9, gy - 4], [16, gy - 6], [17, gy - 6], [18, gy - 6], [28, gy - 5], [29, gy - 5], [35, gy - 4]]) b.pxOn(x, y, WD[1]);
  b.ellipse(3.5, gy - 3, 1.6, 2.4, WD[4]); b.px(3, gy - 3, WD[2]);
  return done(b);
}
function vineHang() {
  const b = new Bmp(20, 56);
  const strand = (x0, len, P, ph) => { let x = x0; for (let y = 0; y < len; y++) { x = Math.round(x0 + Math.sin(y * 0.17 + ph) * 1.5); b.px(x, y, P[0]); if ((y + ((ph * 3) | 0)) % 6 === 0 && y > 2) { const d = (((y + ((ph * 3) | 0)) / 6) | 0) % 2 ? 1 : -1; b.px(x + d, y, P[2]); b.px(x + d * 2, y, P[3]); b.px(x + d, y + 1, P[1]); b.px(x + d * 2, y + 1, P[2]); b.px(x + d * 3, y + 1, P[2]); b.px(x + d * 2, y + 2, P[1]); } } b.px(x, len, P[2]); b.px(x, len + 1, P[1]); };
  strand(6, 38, [FL[1], FL[1], FL[2], FL[2]], 2); strand(13, 50, [FL[1], FL[2], FL[3], FL[4]], 0.4); strand(9, 28, [FL[1], FL[2], FL[3], FL[4]], 4);
  return done(b, 'center', 'top');
}
function mossHang() {
  // dead tatters hanging in locks
  const b = new Bmp(38, 34);
  for (const [x0, w2, len] of [[2, 5, 10], [6, 6, 22], [11, 5, 14], [15, 7, 27], [21, 5, 17], [25, 6, 23], [30, 5, 12]]) for (let i = 0; i < w2; i++) { const e = Math.min(i, w2 - 1 - i), l = Math.round(len * (0.5 + 0.5 * (e + 1) / Math.ceil(w2 / 2))); for (let y = 0; y < l; y++) b.px(x0 + i, y, y < 2 ? md('544') : i < w2 / 2 ? md('433') : y > l - 3 ? md('211') : md('322')); }
  for (let x = 1; x < 36; x++) b.px(x, 0, md('544'));
  return done(b, 'center', 'top');
}
function crystalHang() {
  const b = new Bmp(26, 32), P = [md('113'), md('224'), md('335'), md('457'), md('677')];
  for (let x = 3; x < 23; x++) for (let y = 0; y < 3 + ((x * 5) % 3); y++) b.px(x, y, y === 0 ? md('213') : md('102'));
  for (const [x0, w2, len, lean] of [[5, 4, 12, -0.15], [16, 5, 17, 0.12], [10, 6, 25, 0], [20, 3, 9, 0.25]]) for (let j = 0; j < len; j++) { const t = j / len, hw = t > 0.75 ? w2 * (1 - t) * 2 : w2 / 2, cxx = x0 + w2 / 2 + lean * j;
    for (let x = Math.round(cxx - hw); x <= Math.round(cxx + hw); x++) { const u = (x - cxx) / Math.max(0.5, hw); b.px(x, 2 + j, u < -0.5 ? P[3] : u < 0 ? P[2] : u < 0.5 ? P[1] : P[0]); } if (j === 3 || j === 9) b.px(Math.round(cxx - hw * 0.4), 2 + j, P[4]); if (j === len - 1) b.px(Math.round(cxx), 2 + j, P[4]); }
  return done(b, 'center', 'top');
}
/** what the fire leaves of a pine: a charred mast with stubs; with f >= 0 it is still burning */
function pineBurnt(f = -1) {
  const Wd = f < 0 ? 48 : 60, Hd = f < 0 ? 88 : 108, b = new Bmp(Wd, Hd), gy = Hd - 2, cx = Wd >> 1, r = rng(71), top = f < 0 ? 3 : 20, P = f < 0 ? CH : [md('100'), md('200'), md('310'), md('420')];
  limb(b, [[cx, gy], [cx + 1, top + 6]], 3.4, 1.2, P); b.px(cx - 4, gy, P[1]); b.px(cx + 4, gy, P[0]); b.px(cx - 3, gy - 1, P[2]);
  const n = 6; for (let k = 0; k < n; k++) { const y = top + 12 + k * (gy - top - 26) / (n - 1), len = 5 + k * 2.6;
    for (const s of [-1, 1]) { const L = len * (0.6 + r() * 0.5); const pts = bez([cx, y], [cx + s * L * 0.6, y + 1], [cx + s * L, y + 4 + k], 8); limb(b, pts, 1.6, 0.6, P);
      if (r() < 0.6) { const [ex, ey] = pts[6]; for (let j = 0; j < 4; j++) b.px(ex, ey + 1 + j, j < 2 ? P[1] : P[0]); }
      if (f < 0 && r() < 0.5) { const [ex, ey] = pts[4]; b.px(ex, ey + 2, md('011')); b.px(ex + s, ey + 3, md('011')); b.px(ex, ey + 3, md('021')); } } }
  b.outline(PO);
  if (f < 0) { for (const [x, y] of [[cx - 6, top + 30], [cx + 8, top + 48], [cx + 1, top + 14]]) { b.px(x, y, FI[3]); b.px(x, y - 1, FI[1]); } }
  else { const fl = new Bmp(Wd, Hd);
    flame(fl, cx + 1, top + 12, 16, 26, f, 1); flame(fl, cx - 9, top + 34, 14, 20, f + 1, 2); flame(fl, cx + 11, top + 44, 16, 22, f + 2, 3); flame(fl, cx - 14, top + 62, 16, 22, f + 3, 4); flame(fl, cx + 16, top + 70, 14, 20, f, 5); flame(fl, cx - 2, top + 56, 12, 16, f + 2, 6); flame(fl, cx + 2, gy - 6, 20, 14, f + 1, 7);
    fl.outline(FI[0]); b.blit(fl);
    const q = rng(90 + f); for (let i = 0; i < 6; i++) { const x = cx + (q() - 0.5) * 30, y = 2 + q() * 22; b.pxOff(x, y, FI[4]); if (q() < 0.5) b.pxOff(x, y + 1, FI[2]); } }
  return [b, cx, 'bottom'];
}

function sprites(sh) {
  const one = (name, f, o = {}) => sh.add('m.' + name, [f], { fps: 1, ...o });
  sh.add('m.spring.idle', [toadstool(0)], { fps: 1 });
  sh.add('m.spring.fire', [toadstool(8), toadstool(5), toadstool(2)], { fps: 14, loop: false });
  sh.add('m.booster.on', [0, 1, 2, 3].map(mBooster), { fps: 16, trim: false });
  sh.add('m.platform.move', [mPlatform(0), mPlatform(1)], { fps: 4 });
  one('platform.crumble', mCrumble()); sh.add('m.platform.debris', mDebris(), { fps: 1, loop: false });
  sh.add('m.spikes.up', [brambles()], { fps: 1 }); one('crate', mCrate());
  sh.add('m.boulder', [0, 1, 2, 3].map(mBoulder), { fps: 12 });
  sh.add('m.leaf', [0, 1, 2, 3, 4, 5].map(leafFx), { fps: 12 });
  one('vineroot', vineroot()); one('logend', logend()); one('leafwall', leafwall());
  sh.add('m.goal', [0, 1, 2, 3].map(f => goal(f, false)), { fps: 8 }); sh.add('m.goal.win', [0, 1, 2, 3].map(f => goal(f, true)), { fps: 10 });
  one('pine_big', done(snag(56, 102, 71, { n: 7, r0: 4.4 }))); sh.add('m.pine_fire', [0, 1, 2, 3].map(pineFire), { fps: 10 }); one('pine_burnt', pineBurnt());
  one('tree_round', treeRound()); one('palm', palm()); one('tree_wind', treeWind()); one('tree_dead', done(bareTree(46, 62, 12, WD)));
  one('pine_small', done(splitTrunk())); one('ruin', ruin()); one('rock_big', rock(true)); one('moss_hang', mossHang()); one('vine_hang', vineHang()); one('crystal_hang', crystalHang());
  one('reeds', reeds()); one('cairn', cairn()); one('bush', bush()); one('snowrock', snowrock()); one('log', logProp()); one('stump', stump()); one('fern', fern());
  // fire obstacles
  sh.add('m.flame', [0, 1, 2, 3, 4, 5].map(f => flameBed(36, 30, f, 1)), { fps: 12, trim: false }); sh.add('m.flame_wide', [0, 1, 2, 3, 4, 5].map(f => flameBed(72, 34, f, 2)), { fps: 12, trim: false });
  sh.add('m.vent.idle', [0, 1].map(f => vent(0, f)), { fps: 4 }); sh.add('m.vent.warn', [0, 1, 2, 3].map(f => vent(1, f)), { fps: 12 }); sh.add('m.vent.fire', [0, 1, 2, 3, 4, 5].map(f => vent(2, f)), { fps: 14 });
  sh.add('m.fireball', [0, 1, 2, 3].map(fireball), { fps: 12 }); one('vine_end', [vineEnd(), 18, 0]); one('vine_end_r', [vineEnd().flipX(), 12, 0]); one('sign', sign());
  one('mushrooms', mushrooms()); one('flowers', flowers()); one('rock_small', rock(false)); one('driftwood', driftwood()); one('grass', grassTuft()); one('shell', shell());
}

export async function build() {
  const sh = new Sheet('mountain', 512); sh.scale = 3; sh.maxW = 420;
  sprites(sh);
  return [{ custom: async (atlas, { save, path }) => {
    const out = {}; for (const [k, f] of Object.entries(TEX)) { out[k] = f(); save(out[k].toCanvas(), path.join('img/sprites/terrain', k + '.png')); }
    atlas.mountain = Object.fromEntries(Object.entries(out).map(([k, b]) => [k, { file: 'terrain/' + k + '.png', w: b.w, h: b.h }]));
  } }, sh];
}
