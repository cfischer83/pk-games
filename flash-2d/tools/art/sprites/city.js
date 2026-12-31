// Cosmic City fifty years before the war (Level 5): the same streets as Level 1, whole, at sunset. Ground textures
// (img/sprites/terrain/n_*.png) and street furniture (img/sprites/city.png, names n.*). Each thing is what its ruined twin in
// terrain.js and props.js once was: pale stone and white metal, teal light lines, brass trim, glass, trees and flowers.
// Light: a low warm sun from the upper left: cream on the left and top, violet shadow on the right and below.
import { Bmp, C, R, md, rng, Sheet } from './lib.js';

const PO = md('101');                                   // prop outline: dark plum (as prop.* and g.*)
const WH = C('#ffffff');
//                 dark ............................ light
const SN = R('213 324 435 546 655 765 776 777');        // pale stone in the evening sun: violet shade, cream light
const WM = R('113 224 335 446 557 667 777');            // white metal
const BR = R('210 320 431 542 653 764 775');            // brass
const TL = R('011 022 033 055 077 477 677');            // teal light lines
const BV = R('102 113 213 224 325 336 447');            // the deep blue-violet of a wall in shade
const NV = R('001 012 113 124 235 346');                // dark blue steel
const GL = R('012 023 034 145 256 367 577');            // glass
const LW = R('420 531 642 753 764 775');                // lamp and window light: warm, never electric
const LF = R('011 021 131 241 352 463 574');            // leaves in the sun
const CF = R('011 021 032 142 253 364');                // cypress and creepers: cooler
const BK = R('100 210 321 432 543');                    // bark
const PINK = R('523 634 745 756 767'), VIO = R('314 425 536 647'), GOLD = R('531 642 763 775');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** wrap-around pixel writer (as terrain.js) */
function wrapper(b) {
  const W = b.w, H = b.h, m = (v, n) => ((Math.round(v) % n) + n) % n;
  const o = {
    px: (x, y, c) => { b.d[m(y, H) * W + m(x, W)] = C(c); },
    pxc: (x, y, c) => { y = Math.round(y); if (y >= 0 && y < H) b.d[y * W + m(x, W)] = C(c); },
    get: (x, y) => b.d[m(y, H) * W + m(x, W)],
    rect: (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.px(x + i, y + j, c); },
    rectc: (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.pxc(x + i, y + j, c); },
  };
  return o;
}

// ====================================================================== A. terrain textures
/** PROMENADE: a kerb of pale stone slabs with brass studs, a teal light line under its nose, a dentilled cornice, and
 *  window boxes hung along it. Rows 0-2 are kept clean: they are the edge the player reads. */
function deck() {
  const W = 192, b = new Bmp(W, 28), w = wrapper(b);
  const col = [SN[7], SN[7], SN[6], SN[6], SN[5], SN[5], SN[5], SN[4], SN[3],      // 0-8 the slab: lit top, rounded nose
    BV[0], WM[4], TL[5], TL[4], WM[1],                                                // 9-13 the light channel
    SN[4], SN[3], SN[3], SN[2], BV[1],                                                // 14-18 cornice, in the slab's shade
    BV[2], BV[2], BV[2], BV[2], BV[2], BV[2], BV[2], BV[2], BV[2]];                   // 19-27 the wall below (as n_fill)
  for (let x = 0; x < W; x++) for (let y = 0; y < 28; y++) b.px(x, y, col[y]);
  // the light line glows brighter in long pulses
  for (let x = 0; x < W; x++) { const s = x % 48; if (s > 8 && s < 22) w.pxc(x, 11, TL[6]); if (s > 11 && s < 19) w.pxc(x, 11, WH); if (s > 9 && s < 21) w.pxc(x, 12, TL[5]); }
  // slab joints every 48, a brass stud in the middle of each slab, a brass clip over the light line at each joint
  for (let x = 0; x < W; x += 48) {
    for (let y = 1; y <= 8; y++) w.pxc(x, y, y < 3 ? SN[4] : SN[3]); for (let y = 2; y <= 7; y++) w.pxc(x + 1, y, SN[7]); w.pxc(x - 1, 7, SN[3]); w.pxc(x - 1, 6, SN[4]);
    for (const sx of [x + 16, x + 32]) { w.pxc(sx, 4, BR[6]); w.pxc(sx + 1, 4, BR[4]); w.pxc(sx, 5, BR[4]); w.pxc(sx + 1, 5, BR[2]); w.pxc(sx + 2, 5, SN[4]); w.pxc(sx + 1, 6, SN[4]); }
    for (let y = 9; y <= 13; y++) { w.pxc(x - 1, y, y === 9 ? BR[5] : BR[4]); w.pxc(x, y, y === 9 ? BR[6] : BR[5]); w.pxc(x + 1, y, y === 13 ? BR[1] : BR[3]); w.pxc(x + 2, y, BR[1]); }
  }
  // dentils under the cornice
  for (let x = 0; x < W; x += 6) { w.rectc(x + 1, 18, 3, 1, SN[2]); w.rectc(x + 1, 19, 3, 2, SN[1]); w.pxc(x + 1, 19, SN[2]); w.pxc(x + 4, 19, BV[0]); w.pxc(x + 4, 20, BV[0]); w.rectc(x + 1, 21, 4, 1, BV[1]); }
  for (let x = 0; x < W; x++) w.pxc(x, 14, x % 48 < 2 ? SN[4] : SN[5]);
  // window boxes: a brass trough on the kerb, a mound of leaves and flowers above it, creepers trailing below
  const boxes = [[18, 22, PINK, 0], [122, 14, VIO, 1]];
  for (const [x0, n, F, k] of boxes) {
    for (let i = 0; i < n; i++) { const e = Math.min(i, n - 1 - i); w.pxc(x0 + i, 8, e === 0 ? BR[3] : BR[6]); w.pxc(x0 + i, 9, e === 0 ? BR[2] : i < n / 2 ? BR[5] : BR[4]); w.pxc(x0 + i, 10, e === 0 ? BR[2] : BR[4]); w.pxc(x0 + i, 11, e === 0 ? BR[1] : BR[3]); if (e > 0) w.pxc(x0 + i, 12, BR[1]); }
    w.pxc(x0 + 2, 10, BR[6]); w.pxc(x0 + n - 3, 10, BR[2]); for (let i = 1; i < n - 1; i++) w.pxc(x0 + i, 13, BV[0]);
    // the mound: rows 3-7, rounded, lit from the left
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, top = Math.round(7 - 4.4 * Math.sin(Math.PI * u) - ((i * 7 + k * 3) % 5 === 0 ? 1 : 0)); for (let y = Math.max(3, top); y <= 7; y++) { const d = y - top; w.pxc(x0 + i, y, d === 0 ? (u < 0.6 ? LF[5] : LF[4]) : d < 2 ? (u < 0.5 ? LF[4] : LF[3]) : u > 0.75 ? LF[2] : LF[3]); } }
    for (let i = 2; i < n - 2; i += 3) { const y = 5 + ((i + k) % 2); w.pxc(x0 + i, y, F[3]); w.pxc(x0 + i + 1, y, F[2]); w.pxc(x0 + i, y + 1, F[2]); if ((i + k) % 3 === 0) w.pxc(x0 + i + 1, y - 1, WH); }
    // creepers over the trough's lip and down across the cornice
    for (let j = 0; j < Math.ceil(n / 8); j++) { const sx = x0 + 2 + j * 9 + ((j + k) % 2) * 2, len = 5 + ((j * 5 + k * 3) % 6); let x = sx;
      for (let i = 0; i < len; i++) { const y = 8 + i; if (i % 3 === 2) x += (j + i) % 2 ? 1 : -1; w.pxc(x, y, i % 2 ? LF[3] : LF[4]); if (i % 3 === 1) w.pxc(x + ((j + i) % 2 ? 1 : -1), y, i < 3 ? LF[5] : LF[3]); }
      w.pxc(x, 8 + len, LF[2]); if (j % 2 === 0) w.pxc(x, 8 + len - 2, F[3]); }
  }
  return b;
}
/** SKYWAY: a white steel edge for running fast, a bright cyan guide line with pulses running along it, a slim box girder below. */
function deck2() {
  const W = 192, b = new Bmp(W, 28), w = wrapper(b);
  const col = [WH, WH, WM[5], WM[4], WM[4], WM[4], WM[3], WM[2], NV[1],             // 0-8 the plating
    TL[6], TL[4], TL[3], NV[0],                                                       // 9-12 the guide line
    NV[4], NV[3], NV[3], NV[3], NV[3], NV[3], NV[3], NV[2], NV[1],                    // 13-21 girder
    NV[2], NV[2], NV[2], NV[2], NV[2], NV[2]];                                        // 22-27 as n_fill2
  for (let x = 0; x < W; x++) for (let y = 0; y < 28; y++) b.px(x, y, col[y]);
  // plate joints and countersunk bolts
  for (let x = 0; x < W; x += 32) { for (let y = 2; y <= 7; y++) w.pxc(x, y, WM[2]); for (let y = 2; y <= 6; y++) w.pxc(x + 1, y, WH); for (const bx of [x + 5, x + 27]) { w.pxc(bx, 4, WM[2]); w.pxc(bx, 5, WM[6]); } }
  for (let x = 0; x < W; x++) if (x % 32 > 8 && x % 32 < 24) w.pxc(x, 5, WM[5]);
  // pulses on the guide line: a white head with a fading tail, pointing the way
  for (let x0 = 0; x0 < W; x0 += 24) { w.pxc(x0 + 14, 9, WH); w.pxc(x0 + 13, 9, WH); w.pxc(x0 + 12, 9, WH); w.pxc(x0 + 15, 10, WH); w.pxc(x0 + 14, 10, TL[6]); w.pxc(x0 + 13, 10, TL[6]); w.pxc(x0 + 12, 10, TL[5]); w.pxc(x0 + 11, 10, TL[5]); w.pxc(x0 + 14, 11, TL[4]); w.pxc(x0 + 13, 11, TL[4]);
    w.pxc(x0 + 2, 9, TL[5]); w.pxc(x0 + 3, 9, TL[5]); w.pxc(x0 + 4, 9, TL[5]); }
  // girder: ribs, long lightening slots, a small teal lamp on every other rib
  for (let x = 0; x < W; x += 48) { for (let y = 13; y <= 21; y++) { w.pxc(x, y, y === 13 ? NV[5] : NV[4]); w.pxc(x + 1, y, NV[1]); w.pxc(x - 1, y, y === 13 ? NV[4] : NV[2]); }
    for (let i = 9; i < 40; i++) { const e = Math.min(i - 9, 39 - i); for (let y = 15; y <= 18; y++) { if (e === 0 && (y === 15 || y === 18)) continue; w.pxc(x + i, y, y === 15 ? NV[0] : NV[1]); } if (e > 0) w.pxc(x + i, 19, NV[4]); }
    if ((x / 48) % 2 === 0) { w.pxc(x + 3, 16, TL[4]); w.pxc(x + 4, 16, TL[6]); w.pxc(x + 5, 16, TL[4]); w.pxc(x + 3, 17, TL[2]); w.pxc(x + 4, 17, TL[3]); w.pxc(x + 5, 17, TL[2]); } }
  for (let x = 0; x < W; x++) w.pxc(x, 22, x % 48 < 2 ? NV[2] : NV[3]);
  return b;
}
/** Under the promenade: the wall of a handsome house in the evening shade. Two storeys to a tile: tall arched windows above,
 *  square ones with a balcony below; some lit, most dark with the sky in them. Calmer and darker than the kerb. */
function fill() {
  const W = 128, H = 128, b = new Bmp(W, H), w = wrapper(b);
  b.rect(0, 0, W, H, BV[2]);
  // ashlar joints, very faint
  for (let y = 8; y < H; y += 8) for (let x = ((y / 8) % 2) * 8; x < W; x += 16) { if ((x * 3 + y) % 5 === 0) continue; w.rect(x + 3, y, 6, 1, BV[1]); }
  const glass = (x, y, wd, ht, lit, arch, seed) => {
    const inside = (i, j) => { if (!arch || j >= 6) return true; const u = (i + 0.5 - wd / 2) / (wd / 2), v = (6 - j - 0.5) / 6; return u * u + v * v <= 1.02; };
    for (let j = -2; j < ht + 2; j++) for (let i = -2; i < wd + 2; i++) { const inn = i >= 0 && i < wd && j >= 0 && j < ht && inside(i, j); if (inn) continue;
      // the frame: wherever a pane is next door
      let near = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const a = i + dx, c = j + dy; if (a >= 0 && a < wd && c >= 0 && c < ht && inside(a, c)) near = true; }
      if (near) w.px(x + i, y + j, i < 0 || j < (arch ? 3 : 0) ? BV[5] : i >= wd ? BV[1] : BV[4]); }
    for (let j = 0; j < ht; j++) for (let i = 0; i < wd; i++) { if (!inside(i, j)) continue; let c;
      if (lit) { const d = Math.hypot((i - wd / 2) / wd, (j - ht * 0.45) / ht); c = d < 0.22 ? LW[4] : d < 0.42 ? LW[3] : LW[2]; if (j > ht - 4) c = LW[1]; }
      else { const g = (i + j + seed * 5) % 22; c = g < 3 ? BV[3] : g < 5 ? BV[1] : j < ht * 0.3 ? BV[1] : BV[0]; }
      w.px(x + i, y + j, c); }
    // glazing bars
    const bar = lit ? LW[0] : BV[2]; for (let j = arch ? 1 : 0; j < ht; j++) w.px(x + (wd >> 1), y + j, bar); for (let i = 0; i < wd; i++) { if (inside(i, arch ? 7 : Math.round(ht * 0.4))) w.px(x + i, y + (arch ? 7 : Math.round(ht * 0.4)), bar); }
    if (lit) { // a curtain drawn to one side, something on the sill
      for (let j = arch ? 3 : 1; j < ht - 1; j++) { const cw = 2 + (j > ht * 0.55 ? 0 : 1) + (seed % 2 && j % 9 > 6 ? 1 : 0); for (let i = 0; i < cw; i++) w.px(x + (seed % 2 ? i : wd - 1 - i), y + j, i === cw - 1 ? LW[1] : LW[2]); }
      const px0 = x + (seed % 2 ? wd - 5 : 3); w.px(px0, y + ht - 2, LW[0]); w.px(px0 + 1, y + ht - 2, LW[0]); w.px(px0, y + ht - 3, LF[2]); w.px(px0 + 1, y + ht - 4, LF[2]); w.px(px0 - 1, y + ht - 4, LF[2]); w.px(px0, y + ht - 5, LF[1]); }
    else { w.px(x + 2, y + (arch ? 9 : 3), BV[4]); w.px(x + 3, y + (arch ? 9 : 3), BV[3]); w.px(x + 2, y + (arch ? 10 : 4), BV[3]); }
    // sill
    w.rect(x - 2, y + ht + 1, wd + 4, 1, BV[5]); w.rect(x - 2, y + ht + 2, wd + 4, 1, BV[3]); w.rect(x - 1, y + ht + 3, wd + 3, 1, BV[0]);
  };
  // upper storey (rows 0-63): arched windows; lower (64-127): square windows
  const LIT = [[0, 1, 0, 0], [0, 0, 1, 0]];
  for (let s = 0; s < 2; s++) for (let k = 0; k < 4; k++) { const x = 13 + (k >> 1) * 64 + (k & 1) * 28, y = s * 64 + (s ? 17 : 14); glass(x, y, 14, s ? 30 : 34, LIT[s][k], !s, k + s * 3); }
  // keystones over the arches
  for (let k = 0; k < 4; k++) { const x = 13 + (k >> 1) * 64 + (k & 1) * 28 + 6; w.rect(x, 11, 2, 3, BV[5]); w.px(x + 1, 13, BV[3]); w.px(x - 1, 11, BV[5]); w.px(x + 2, 11, BV[4]); }
  // panels under the upper windows
  for (let k = 0; k < 4; k++) { const x = 13 + (k >> 1) * 64 + (k & 1) * 28; w.rect(x, 55, 14, 1, BV[1]); w.rect(x, 56, 1, 4, BV[1]); w.rect(x + 1, 59, 13, 1, BV[3]); w.rect(x + 13, 56, 1, 3, BV[3]); }
  // string courses between the storeys: a lit top, a shadow thrown below
  for (const y of [0, 64]) for (let x = 0; x < W; x++) { w.px(x, y, BV[6]); w.px(x, y + 1, BV[5]); w.px(x, y + 2, BV[4]); w.px(x, y + 3, BV[3]); w.px(x, y + 4, BV[0]); w.px(x, y + 5, x % 2 ? BV[1] : BV[0]); }
  // pilasters between the bays, with a small capital under each course
  for (const x0 of [0, 64]) { for (let y = 0; y < H; y++) { const cap = y % 64; if (cap < 5) continue; w.px(x0, y, BV[5]); w.px(x0 + 1, y, BV[4]); w.px(x0 + 2, y, BV[4]); w.px(x0 + 3, y, BV[3]); w.px(x0 + 4, y, BV[3]); w.px(x0 + 5, y, BV[1]); w.px(x0 + 6, y, BV[0]); }
    for (const y0 of [0, 64]) { w.rect(x0 - 1, y0 + 5, 8, 1, BV[5]); w.rect(x0 - 1, y0 + 6, 8, 1, BV[4]); w.rect(x0, y0 + 7, 7, 1, BV[1]); w.rect(x0 - 1, y0 + 58, 8, 1, BV[5]); w.rect(x0 - 1, y0 + 59, 8, 5, BV[4]); w.rect(x0 + 6, y0 + 59, 1, 5, BV[1]); w.rect(x0 - 1, y0 + 59, 1, 5, BV[5]); } }
  // a balcony across the second bay of the lower storey: stone slab on brackets, white railing with brass ends, a plant in a pot
  { const x0 = 72, x1 = 124, y = 114;
    w.rect(x0, y, x1 - x0, 1, BV[6]); w.rect(x0, y + 1, x1 - x0, 2, BV[4]); w.rect(x0 + 1, y + 3, x1 - x0 - 1, 1, BV[0]); w.rect(x0 + 2, y + 4, x1 - x0 - 2, 1, BV[1]);
    for (const bx of [x0 + 3, x1 - 7]) { w.rect(bx, y + 3, 4, 2, BV[4]); w.rect(bx + 1, y + 5, 3, 2, BV[3]); w.px(bx + 2, y + 7, BV[3]); w.px(bx + 3, y + 5, BV[1]); w.px(bx + 3, y + 6, BV[1]); }
    for (let x = x0; x < x1; x++) { w.px(x, y - 11, WM[4]); w.px(x, y - 10, WM[2]); if ((x - x0) % 4 === 1) for (let j = y - 9; j < y; j++) w.px(x, j, j === y - 9 ? WM[4] : WM[3]); w.px(x, y - 1, WM[2]); }
    for (const px of [x0, x1 - 2]) { for (let j = y - 13; j < y; j++) { w.px(px, j, j < y - 11 ? BR[5] : BR[4]); w.px(px + 1, j, BR[2]); } w.px(px, y - 13, BR[6]); }
    // the pot plant, in front of the railing
    const px = x0 + 22; w.rect(px, y - 4, 5, 4, BR[3]); w.rect(px, y - 4, 5, 1, BR[5]); w.rect(px + 4, y - 3, 1, 3, BR[1]);
    for (const [i, j, c] of [[0, -5, LF[3]], [1, -6, LF[4]], [2, -7, LF[5]], [3, -6, LF[3]], [4, -5, LF[2]], [2, -5, LF[3]], [1, -5, LF[4]], [3, -5, LF[2]], [-1, -6, LF[4]], [5, -6, LF[2]], [2, -8, LF[4]], [0, -8, LF[4]], [4, -8, LF[3]], [1, -7, LF[3]], [3, -7, LF[3]], [-1, -8, PINK[3]], [3, -9, PINK[3]], [5, -7, PINK[2]]]) w.px(px + i, y + j, c); }
  return b;
}
/** Under the skyway: clean dark blue steel. Plates in a brick bond between ribs, a rivet at each corner, a few small teal lamps. */
function fill2() {
  const W = 128, H = 128, b = new Bmp(W, H), w = wrapper(b);
  b.rect(0, 0, W, H, NV[2]);
  for (let band = 0; band < 4; band++) { const y0 = band * 32, off = (band % 2) * 32;
    for (let x = 0; x < W; x++) { w.px(x, y0, NV[3]); w.px(x, y0 + 1, NV[2]); w.px(x, y0 + 2, NV[1]); w.px(x, y0 + 31, NV[1]); }
    for (const sx of [off, off + 64]) { for (let y = y0 + 3; y < y0 + 31; y++) { w.px(sx, y, NV[1]); w.px(sx + 1, y, NV[3]); }
      for (const [dx, dy] of [[5, 7], [59, 7], [5, 27], [59, 27]]) { w.px(sx + dx, y0 + dy, NV[3]); w.px(sx + dx, y0 + dy + 1, NV[0]); } }
    // a pressed panel in each plate
    for (const sx of [off, off + 64]) { w.rect(sx + 12, y0 + 10, 41, 1, NV[1]); w.rect(sx + 12, y0 + 11, 1, 13, NV[1]); w.rect(sx + 13, y0 + 24, 41, 1, NV[3]); w.rect(sx + 53, y0 + 11, 1, 13, NV[3]); } }
  // lamps: a short teal bar in a dark slot
  for (const [x, y] of [[26, 16], [90, 80], [122, 48], [58, 112]]) { w.rect(x - 1, y - 1, 9, 4, NV[0]); w.rect(x, y, 7, 2, TL[3]); w.rect(x + 1, y, 5, 1, TL[4]); w.px(x + 2, y, TL[6]); w.px(x + 3, y, TL[5]); w.rect(x - 1, y + 3, 9, 1, NV[3]); }
  // a round inspection port
  { const cx = 96, cy = 17; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const d = Math.hypot(x, y); if (d <= 6.2 && d > 4.6) w.px(cx + x, cy + y, x + y < 0 ? NV[1] : NV[4]); else if (d <= 4.6) w.px(cx + x, cy + y, d > 3.4 ? NV[0] : x + y < -2 ? NV[3] : NV[1]); } }
  return b;
}
/** Thin track seen from the side: white top, a cyan line, a slim web, hangers below (rows 13-15 are clear between them). */
function rail() {
  const b = new Bmp(96, 16); const O = NV[1];
  for (let x = 0; x < 96; x++) { const col = [WH, WH, WM[5], WM[3], O, TL[6], TL[4], O, WM[3], WM[2], WM[1], O, 0, 0, 0, 0]; for (let y = 0; y < 16; y++) if (col[y]) b.px(x, y, col[y]); }
  for (let x = 0; x < 96; x++) { const s = x % 12; if (s === 0) { b.px(x, 5, O); b.px(x, 6, O); } else if (s > 4 && s < 9) { b.px(x, 5, WH); b.px(x, 6, TL[5]); } }
  for (let x = 6; x < 96; x += 12) { b.px(x, 8, WM[5]); b.px(x, 9, WM[1]); }
  for (let x0 = 8; x0 < 96; x0 += 24) { for (let i = 0; i < 8; i++) { const d = i < 1 || i > 6 ? 0 : i < 2 || i > 5 ? 1 : 2; for (let yy = 11; yy <= 11 + d; yy++) b.px(x0 + i, yy, i < 4 ? WM[2] : WM[1]); b.px(x0 + i, 12 + d, O); }
    b.px(x0 + 3, 12, TL[4]); b.px(x0 + 4, 12, TL[5]); }
  return b;
}
/** The corner of a block: pale quoins, long and short by turns, lit on the open side (x = 0); the wall shows past them. */
function side() {
  const b = new Bmp(14, 128);
  for (let y = 0; y < 128; y++) { const k = Math.floor(y / 16), v = y % 16, n = k % 2 ? 7 : 10;
    for (let x = 0; x < n; x++) b.px(x, y, v === 15 ? SN[2] : v === 0 ? (x < 3 ? SN[7] : SN[5]) : x === 0 ? SN[6] : x === 1 ? SN[5] : x >= n - 1 ? SN[2] : x >= n - 3 ? SN[3] : SN[4]);
    b.px(n, y, v === 15 ? BV[1] : BV[0]); if (v > 0) b.px(n + 1, y, BV[1]); }
  return b;
}
/** Underside of a floating slab: a white soffit in shade with brass studs, and a hover emitter glowing teal every 32 px. */
function under() {
  const W = 128, b = new Bmp(W, 14);
  for (let x = 0; x < W; x++) { const col = [BV[6], WM[3], WM[2], WM[2], WM[2], WM[1], WM[0], PO]; for (let y = 0; y < 8; y++) b.px(x, y, col[y]); if (x % 32 === 0) { b.px(x, 3, BR[4]); b.px(x, 4, BR[2]); } if (x % 32 === 1) b.px(x, 3, BR[5]); }
  for (let x0 = 12; x0 < W; x0 += 32) { for (let i = 0; i < 9; i++) { const e = Math.min(i, 8 - i); b.px(x0 + i, 7, i < 3 ? WM[3] : WM[2]); b.px(x0 + i, 8, e === 0 ? PO : i < 4 ? WM[2] : WM[1]); if (e > 0) { b.px(x0 + i, 9, e === 1 ? PO : TL[4]); b.px(x0 + i, 10, e === 1 ? 0 : e === 2 ? TL[4] : TL[6]); } if (e > 2) b.px(x0 + i, 11, TL[5]); if (e > 1 && i % 2 === 0) b.px(x0 + i, 12, TL[3]); }
    b.px(x0 + 4, 13, TL[3]); }
  return b;
}
/** The back wall of an indoor arcade: a row of round arches on slim columns, dark and calm, a soft lamp on every column. */
function interior() {
  const W = 128, H = 128, b = new Bmp(W, H), w = wrapper(b); const A = md('001'), B0 = BV[0], B1 = md('112'), B2 = BV[2], B3 = BV[3];
  b.rect(0, 0, W, H, B0);
  // the arches: centre at every 64, springing at row 46; inside them the wall is recessed and darker
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = ((x + 32) % 64) - 32, v = y - 46, d = Math.hypot(u, v);
    if (y >= 12 && ((v <= 0 && d < 23) || (v > 0 && Math.abs(u) < 23))) b.px(x, y, A);
    if (v <= 0 && d >= 23 && d < 27) b.px(x, y, d < 24 ? B3 : d > 26 ? A : u < 0 && v < -8 ? B2 : B1); }
  // entablature along the top
  for (let x = 0; x < W; x++) { w.px(x, 0, B3); w.px(x, 1, B2); w.px(x, 2, B1); for (let y = 3; y < 9; y++) w.px(x, y, B1); w.px(x, 9, B2); w.px(x, 10, A); w.px(x, 127, A); }
  // columns: capital, shaft lit on the left, base
  for (const cx of [32, 96]) {
    for (let y = 46; y < 127; y++) { const row = [B3, B2, B2, B1, B1, A]; for (let i = 0; i < 6; i++) w.px(cx - 3 + i, y, row[i]); w.px(cx + 3, y, A); }
    w.rect(cx - 6, 44, 12, 1, B3); w.rect(cx - 6, 45, 12, 1, B2); w.rect(cx - 5, 46, 10, 1, B2); w.rect(cx - 4, 47, 8, 1, B1); w.rect(cx - 5, 48, 11, 1, A);
    w.rect(cx - 4, 118, 8, 1, B3); w.rect(cx - 5, 119, 10, 3, B2); w.rect(cx - 5, 119, 10, 1, B3); w.rect(cx - 6, 122, 12, 5, B2); w.rect(cx - 6, 122, 12, 1, B3); w.rect(cx + 5, 123, 1, 4, B1); w.rect(cx + 4, 120, 1, 2, B1);
    // the lamp: a brass bracket and a small warm globe, its light soft on the shaft
    const ly = 66; w.rect(cx - 1, ly + 3, 2, 3, BR[2]); w.px(cx - 1, ly + 3, BR[3]); w.rect(cx - 2, ly + 2, 4, 1, BR[3]);
    for (const [i, j, c] of [[-1, -1, LW[3]], [0, -1, LW[3]], [-2, 0, LW[3]], [-1, 0, LW[5]], [0, 0, LW[4]], [1, 0, LW[2]], [-2, 1, LW[3]], [-1, 1, LW[4]], [0, 1, LW[3]], [1, 1, LW[2]], [-1, -2, LW[2]], [0, -2, LW[1]]]) w.px(cx + i, ly + j, c);
    for (const [i, j] of [[-4, 0], [-3, -2], [3, -1], [-4, 2], [3, 1], [-2, -4], [1, -4], [-3, 4], [2, 4], [-5, -2], [4, -3], [-1, -5]]) w.px(cx + i, ly + j, LW[0]);
    for (let y = ly - 6; y < ly + 14; y++) if (w.get(cx - 3, y) === B3) w.px(cx - 3, y, Math.abs(y - ly) < 5 ? BV[5] : BV[4]);
  }
  // a dado rail low on the recessed wall
  for (let x = 0; x < W; x++) if (w.get(x, 104) === A) { w.px(x, 104, B0); w.px(x, 105, B1); }
  return b;
}
/** Glass curtain wall of a tower, close up: tall teal panes between thin pale mullions, evening clouds in the glass.
 *  Lower in contrast than any track: the player runs up in front of it. */
function facade() {
  const W = 128, H = 128, b = new Bmp(W, H), w = wrapper(b); const G0 = md('023'), G1 = md('123'), G2 = md('134'), G3 = md('234'), G4 = md('245');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const px = x % 32, py = y % 64, X = x >> 5, Y = y >> 6;
    // each pane leans a little differently, so the same sky breaks at every mullion
    const k = (X * 3 + Y * 5) % 4, g = (px + py * 1 + k * 9) % 44; let c = py > 50 ? G0 : py > 46 ? ((px + py) % 2 ? G0 : G1) : G1;
    if (g < 5) c = G2; if (g === 1 || g === 2) c = (X + Y) % 2 ? G3 : G4; if (py < 14 && g >= 5) c = (py > 10 && (px + py) % 2) ? G1 : G2;
    b.px(x, y, c); }
  // clouds in the glass: soft violet and rose, shifted a step from pane to pane
  const cloud = (cx, cy, rx, ry, c1, c2) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const X = Math.floor((((cx + x) % W) + W) % W / 32), sh = (X % 2) * 2, u = x / rx, v = y / ry, q = u * u + v * v; if (q > 1) continue; w.px(cx + x, cy + y + sh, v < -0.2 && q < 0.6 ? c2 : c1); } };
  cloud(30, 30, 22, 4, md('324'), md('435')); cloud(50, 36, 12, 3, md('324'), md('435')); cloud(98, 88, 24, 4, md('324'), md('435')); cloud(76, 95, 10, 2, md('324'), md('324')); cloud(110, 24, 9, 2, md('324'), md('324')); cloud(14, 100, 11, 3, md('324'), md('435'));
  for (const [x, y, n] of [[22, 27, 10], [92, 85, 12], [46, 34, 5]]) w.rect(x, y, n, 1, md('534'));
  // mullions and transoms: thin, pale, each with its shadow
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const px = x % 32, py = y % 64; if (py === 0) b.px(x, y, md('345')); else if (py === 1) b.px(x, y, md('012')); else if (py === 63) b.px(x, y, G2);
    if (px === 0) b.px(x, y, py === 0 ? md('456') : md('345')); else if (px === 1 && py > 0) b.px(x, y, md('012')); }
  return b;
}
export const TEX = { n_deck: deck, n_deck2: deck2, n_fill: fill, n_fill2: fill2, n_rail: rail, n_side: side, n_under: under, n_interior: interior, n_facade: facade };

// ====================================================================== B. sprites
const done = (b, ax = 'center', ay = 'bottom') => { glow(b); b.outline(PO); return [b, ax, ay]; };
/** lamps and light lines throw a thin rim of their own colour before the plum outline closes round them */
const WARM = new Set([LW[3], LW[4], LW[5]]), COOL = new Set([TL[5], TL[6]]);
function glow(b) { b.outline(LW[2], { only: n => WARM.has(n) }); return b; }
const STONE = [SN[2], SN[4], SN[6]], METAL = [WM[2], WM[4], WM[6]], BRASS = [BR[2], BR[4], BR[6]];
const WD = R('321 432 543 654 765');                    // pale wood
const box = (b, x, y, w, h, [d, m, l]) => { b.rect(x, y, w, h, m); b.rect(x, y, w, 1, l); b.rect(x, y, 1, h, l); b.rect(x, y + h - 1, w, 1, d); b.rect(x + w - 1, y, 1, h, d); };
const pole = (b, x, y0, y1, w, [d, m, l]) => { for (let y = y0; y <= y1; y++) for (let i = 0; i < w; i++) b.px(x + i, y, i === 0 ? l : i === w - 1 ? d : m); };
/** flat-shaded polygon with a light upper-left edge and a dark lower-right edge (as props.js) */
function facet(b, pts, [dark, mid, light], { hiTop = true, loBot = true } = {}) {
  const t = new Bmp(b.w, b.h); t.poly(pts, mid);
  t.each((x, y, c) => { if (!c) return; if (hiTop && (!t.get(x, y - 1) || !t.get(x - 1, y))) return light; });
  const s = t.clone(); t.each((x, y, c) => { if (!c) return; if (loBot && (!s.get(x, y + 1) || !s.get(x + 1, y))) return dark; });
  b.blit(t, 0, 0); return b;
}
function bez(p0, p1, p2, n = 12) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, a = (1 - t) * (1 - t), c = 2 * t * (1 - t), d = t * t; o.push([p0[0] * a + p1[0] * c + p2[0] * d, p0[1] * a + p1[1] * c + p2[1] * d]); } return o; }
/** tapered, tube-shaded limb along a polyline (as coast.js): trunks, arms, pipes */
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
/** a thin line of pixels along a curve: a = colour on top, c = colour of the pixel under it (or null) */
function wire(b, pts, a, c = null) { for (let i = 0; i < pts.length - 1; i++) { const n = Math.ceil(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) * 2) || 1; for (let k = 0; k <= n; k++) { const x = Math.round(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / n), y = Math.round(pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / n); if (c && b.get(x, y) !== C(a)) b.px(x, y + 1, c); b.px(x, y, a); } } return b; }
/** one mass of foliage: a shaded ball with small leaf dabs (as coast.js) */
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
/** draw something as its own layer: where it overlaps what is already there, a dark line parts the two */
function layer(b, sep, draw) { const t = new Bmp(b.w, b.h); draw(t); const o = t.clone().outline(sep);
  for (let i = 0; i < t.d.length; i++) { if (t.d[i]) b.d[i] = t.d[i]; else if (o.d[i] && b.d[i]) b.d[i] = C(sep); } return b; }
const F_DARK = [LF[0], LF[1], LF[2], LF[3]], F_MID = [LF[1], LF[2], LF[3], LF[4]], F_LIT = [LF[2], LF[3], LF[4], LF[5]];
const TRUNK = [BK[1], BK[2], BK[3], BK[4]];
const blossom = (b, x, y, P, heart = GOLD[2]) => { b.px(x, y - 1, P[2]); b.px(x - 1, y, P[2]); b.px(x + 1, y, P[1]); b.px(x, y + 1, P[1]); b.px(x, y, heart); };
const PK = [PINK[1], PINK[2], PINK[3]], WT = [md('556'), md('667'), WH], VI = [VIO[1], VIO[2], VIO[3]], GD = [GOLD[0], GOLD[1], GOLD[2]];
/** a glass globe with the lamp lit inside it: brightest at the heart */
function globe(b, cx, cy, r) { return b.each((x, y) => { const d = Math.hypot(x - cx, y - cy); if (d > r) return; const e = Math.hypot(x - cx + r * 0.2, y - cy + r * 0.25) / r; return e < 0.42 ? WH : e < 0.8 ? LW[5] : e < 1.02 ? LW[4] : LW[3]; }, cx - r - 1, cy - r - 1, cx + r + 2, cy + r + 2); }
/** a brass band round a shaft */
const band = (b, x, y, w, h = 2) => { b.rect(x, y, w, h, BR[4]); b.rect(x, y, w, 1, BR[6]); b.px(x, y + h - 1, BR[5]); b.px(x + w - 1, y, BR[4]); b.px(x + w - 1, y + h - 1, BR[2]); };
/** a stone tub for a tree: rim, panelled face, a little green over the lip */
function tub(b, x, y, w, h) {
  box(b, x, y + 2, w, h - 2, STONE); b.rect(x - 1, y, w + 2, 2, SN[5]); b.rect(x - 1, y, w + 2, 1, SN[7]); b.px(x + w, y + 1, SN[3]); b.rect(x + 1, y + 2, w - 2, 1, SN[3]);
  b.rect(x + 3, y + 4, w - 6, 1, SN[3]); b.rect(x + 3, y + 4, 1, h - 8, SN[3]); b.rect(x + 3, y + h - 4, w - 6, 1, SN[6]); b.rect(x + w - 4, y + 4, 1, h - 7, SN[6]);
  b.rect(x, y + h - 2, w, 1, SN[3]); b.rect(x - 1, y + h - 1, w + 2, 1, SN[3]); b.px(x - 1, y + h - 1, SN[5]);
  const m = x + (w >> 1); b.px(m - 1, y + ((h + 1) >> 1), BR[6]); b.px(m, y + ((h + 1) >> 1), BR[4]); b.px(m - 1, y + ((h + 1) >> 1) + 1, BR[4]); b.px(m, y + ((h + 1) >> 1) + 1, BR[2]);
}

/** The tall street lamp: a slim white post on a stone foot, a swan neck with the lantern hanging lit from it, and a basket of flowers on the other side. */
function lamp() {
  const b = new Bmp(46, 96), gy = 94, cx = 17, top = 14;
  box(b, cx - 5, gy - 3, 11, 4, STONE); box(b, cx - 4, gy - 8, 9, 5, STONE); band(b, cx - 3, gy - 10, 7);
  pole(b, cx - 1, top, gy - 11, 3, METAL);
  band(b, cx - 2, gy - 26, 5); band(b, cx - 2, gy - 60, 5);
  b.rect(cx - 1, gy - 44, 3, 4, TL[4]); b.rect(cx - 1, gy - 44, 1, 4, TL[6]); b.px(cx + 1, gy - 41, TL[3]); b.rect(cx - 1, gy - 45, 3, 1, WM[2]); b.rect(cx - 1, gy - 40, 3, 1, WM[2]);
  // the swan neck
  for (let a = 180; a <= 360; a += 2) { const ca = Math.cos(a * Math.PI / 180), sa = Math.sin(a * Math.PI / 180); b.px(cx + 8 + ca * 8.4, top + sa * 8.4, a < 300 ? WM[6] : WM[4]); b.px(cx + 8 + ca * 7.4, top + sa * 7.4, a < 250 ? WM[4] : WM[2]); }
  b.px(cx + 16, top + 1, WM[4]);
  wire(b, [[cx + 2, top + 2], [cx + 4, top - 1], [cx + 7, top - 2], [cx + 9, top], [cx + 8, top + 2], [cx + 6, top + 1]], BR[5]); b.px(cx + 7, top, BR[3]);
  // the lantern
  b.rect(cx + 15, top + 2, 3, 1, BR[4]); b.rect(cx + 13, top + 3, 7, 1, BR[6]); b.rect(cx + 12, top + 4, 9, 1, BR[4]); b.px(cx + 20, top + 4, BR[2]);
  globe(b, cx + 16, top + 10, 5.3); b.rect(cx + 14, top + 16, 5, 1, BR[4]); b.px(cx + 18, top + 16, BR[2]); b.px(cx + 16, top + 17, BR[5]); b.px(cx + 16, top + 18, BR[3]);
  // the flower basket on its bracket
  const by = gy - 60; wire(b, [[cx - 2, by + 1], [cx - 5, by - 1], [cx - 9, by - 1], [cx - 11, by + 1]], BR[5]); wire(b, [[cx - 2, by + 4], [cx - 5, by + 2], [cx - 7, by + 2]], BR[3]); b.px(cx - 8, by + 1, BR[4]);
  for (const x of [cx - 14, cx - 8]) { b.px(x, by + 3, BR[5]); b.px(x + (x < cx - 11 ? 1 : -1), by + 2, BR[3]); b.px(x, by + 4, BR[3]); }
  b.blit(Bmp.map([
    '....gLg.w....',
    '..gLLpLgWwg..',
    '.gLpPpLLwgGg.',
    'gLLLpLGpGGGGg',
    'LGgGGGpPpGgGg',
    '.BBBBBbbbbbd.',
    '..BBbbbbbdd..',
    '...bbbbddd...',
    'g...bddd....g',
    'L..........Gg',
    'g...........g',
    '.g..........L'], { g: LF[3], G: LF[2], L: LF[5], p: PINK[3], P: PINK[2], w: md('667'), W: WH, B: BR[6], b: BR[4], d: BR[2] }), cx - 17, by + 5);
  return done(b, cx, 'bottom');
}
/** The short lamp of the squares: two globes held up on brass scrolls. */
function lamp2() {
  const b = new Bmp(44, 66), gy = 64, cx = 22;
  box(b, cx - 5, gy - 3, 11, 4, STONE); box(b, cx - 4, gy - 7, 9, 4, STONE); band(b, cx - 3, gy - 9, 7);
  pole(b, cx - 1, 15, gy - 10, 3, METAL); band(b, cx - 2, gy - 30, 5); band(b, cx - 2, 26, 5);
  b.px(cx, 14, BR[6]); b.px(cx, 13, BR[4]); b.rect(cx - 1, 11, 3, 2, BR[4]); b.px(cx - 1, 11, BR[6]); b.px(cx, 10, BR[5]); b.px(cx, 9, BR[5]);
  for (const s of [-1, 1]) {
    wire(b, bez([cx + s * 2, 27], [cx + s * 9, 29], [cx + s * 11, 21], 14), BR[5], BR[3]);
    wire(b, bez([cx + s * 2, 22], [cx + s * 6, 21], [cx + s * 7, 25], 8), BR[4]);
    b.rect(cx + s * 11 - 3, 19, 7, 1, BR[6]); b.rect(cx + s * 11 - 2, 20, 5, 1, BR[4]); b.px(cx + s * 11 + 3, 19, BR[4]); b.px(cx + s * 11 + 2, 20, BR[2]);
    globe(b, cx + s * 11, 13, 5.3);
  }
  return done(b, cx, 'bottom');
}
/** A round-crowned tree in a stone tub. */
function tree() {
  const b = new Bmp(64, 86), gy = 84, cx = 32, r = rng(131);
  limb(b, bez([cx, gy - 10], [cx - 1, gy - 26], [cx + 1, gy - 44], 12), 3.2, 2.2, TRUNK);
  limb(b, bez([cx, gy - 32], [cx - 7, gy - 40], [cx - 14, gy - 46], 8), 1.8, 1.1, TRUNK); limb(b, bez([cx + 1, gy - 34], [cx + 8, gy - 41], [cx + 15, gy - 45], 8), 1.8, 1.1, TRUNK);
  for (const [x, y] of [[cx - 1, gy - 16], [cx, gy - 17], [cx + 1, gy - 24], [cx, gy - 30]]) b.pxOn(x, y, BK[0]);
  const f = new Bmp(64, 86), Y = gy - 58;
  for (const [x, y, rx, ry, P] of [[-14, 13, 11, 7, F_DARK], [14, 13, 11, 7, F_DARK], [0, 15, 12, 6, F_DARK], [-21, 5, 7, 7, F_DARK], [21, 5, 7, 7, F_DARK],
    [-15, 1, 11, 9, F_MID], [16, 1, 11, 9, F_MID], [0, 5, 14, 9, F_MID], [-8, -9, 12, 8, F_MID], [10, -8, 12, 8, F_MID], [0, -15, 11, 6, F_MID],
    [-14, -7, 9, 6, F_LIT], [-2, -16, 9, 5, F_LIT], [12, -11, 7, 5, F_LIT], [-6, 1, 8, 5, F_LIT], [-21, 1, 5, 4, F_LIT], [9, 3, 6, 4, F_LIT]]) clump(f, cx + x, Y + y, rx, ry, P, r, 1.3);
  ragged(f, r, 0.22); b.blit(f);
  tub(b, cx - 11, gy - 12, 22, 13);
  for (const [x, y, c] of [[cx - 9, gy - 13, LF[4]], [cx - 8, gy - 14, LF[5]], [cx - 7, gy - 13, LF[3]], [cx - 5, gy - 13, LF[4]], [cx + 4, gy - 13, LF[4]], [cx + 6, gy - 14, LF[4]], [cx + 7, gy - 13, LF[3]], [cx + 9, gy - 13, LF[2]], [cx - 10, gy - 11, LF[4]], [cx - 10, gy - 10, LF[3]], [cx + 10, gy - 11, LF[3]], [cx - 6, gy - 14, PINK[3]], [cx + 8, gy - 14, WH], [cx - 3, gy - 13, WH]]) b.px(x, y, c);
  return done(b);
}
/** A slim cypress in a brass-bound pot. */
function cypress() {
  const b = new Bmp(30, 78), gy = 76, cx = 15, r = rng(137), y0 = 3, y1 = gy - 12;
  b.rect(cx - 1, gy - 14, 2, 5, BK[2]); b.rect(cx, gy - 14, 1, 5, BK[1]);
  const f = new Bmp(30, 78), P = CF;
  for (let y = y0; y <= y1; y++) { const t = (y - y0) / (y1 - y0), hw = (5.9 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.78 + 0.02)), 0.6) * (t > 0.9 ? 1 - (t - 0.9) * 3.4 : 1) + 0.5) * (t < 0.12 ? 0.55 + t * 3.7 : 1);
    for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) { const u = (x + 0.5 - cx) / hw, a = Math.abs(x + 0.5 - cx);
      // the foliage lies in locks that sweep upward: a shadow under each, light along its top
      const v = ((y + a * 1.5 + (x < cx ? 0 : 3)) % 7 + 7) % 7; let k = u < -0.5 ? 4 : u < 0 ? 3 : u < 0.55 ? 2 : 1; if (v < 1.5) k -= 1; else if (v < 3 && u < 0.3) k += 1;
      f.px(x, y, P[clamp(k, 0, 5)]); }
    if (y % 7 === 3 && t > 0.1 && t < 0.92) { f.px(Math.round(cx - hw) - 1, y, P[4]); f.px(Math.round(cx + hw), y + 2, P[1]); } }
  b.blit(f);
  // the pot
  for (let j = 0; j < 9; j++) { const hw = [6, 6, 5, 5, 5, 4, 4, 4, 5][j]; for (let i = -hw; i < hw; i++) b.px(cx + i, gy - 8 + j, j === 0 ? SN[7] : j === 8 ? SN[3] : i < -hw + 2 ? SN[6] : i >= hw - 2 ? SN[3] : SN[5]); }
  b.rect(cx - 5, gy - 5, 10, 1, BR[5]); b.px(cx + 4, gy - 5, BR[2]); b.px(cx - 5, gy - 5, BR[6]); b.rect(cx - 6, gy - 7, 12, 1, SN[4]); b.px(cx - 6, gy - 7, SN[6]);
  return done(b);
}
/** A clipped hedge in a long stone trough, in flower. */
function hedge() {
  const b = new Bmp(54, 26), gy = 24, r = rng(149), f = new Bmp(54, 26), x0 = 4, x1 = 49, yt = gy - 19, yb = gy - 5;
  for (let y = yt; y <= yb; y++) for (let x = x0; x <= x1; x++) { const ex = Math.min(x - x0, x1 - x), ey = y - yt; if (ex + ey < 3 || (ex === 0 && ey < 5)) continue;
    f.px(x, y, ey < 2 ? (x < 36 ? LF[5] : LF[4]) : ex < 2 && x < 20 ? LF[5] : x - x0 < 5 ? LF[4] : x1 - x < 4 ? LF[2] : y > yb - 3 ? LF[2] : LF[3]); }
  for (let i = 0; i < 90; i++) { const x = x0 + 1 + ((r() * (x1 - x0 - 1)) | 0), y = yt + 2 + ((r() * (yb - yt - 2)) | 0), k = LF.indexOf(f.get(x, y)); if (k < 2) continue; const c = LF[clamp(k + (r() < 0.5 ? 1 : -1), 1, 5)]; f.px(x, y, c); if (r() < 0.6 && f.get(x + 1, y + 1)) f.px(x + 1, y + 1, c); }
  ragged(f, r, 0.12); b.blit(f);
  for (const [x, y, P] of [[9, gy - 15, PK], [17, gy - 11, WT], [24, gy - 16, PK], [31, gy - 10, PK], [38, gy - 15, WT], [45, gy - 11, PK], [12, gy - 8, PK], [27, gy - 7, WT], [41, gy - 7, PK]]) blossom(b, x, y, P);
  box(b, 3, gy - 4, 48, 5, STONE); b.rect(2, gy - 5, 50, 1, SN[6]); b.rect(2, gy - 5, 7, 1, SN[7]); b.rect(34, gy - 5, 18, 1, SN[5]); b.rect(3, gy - 4, 48, 1, SN[4]);
  for (const x of [14, 27, 40]) { b.px(x, gy - 2, BR[6]); b.px(x + 1, gy - 2, BR[4]); b.px(x + 1, gy - 1, SN[3]); }
  return done(b);
}
/** A stone bowl on a foot, heaped with flowers. */
function planter() {
  const b = new Bmp(42, 32), gy = 30, cx = 21, r = rng(157);
  clump(b, cx - 6, gy - 19, 9, 6, F_MID, r, 1.4); clump(b, cx + 7, gy - 18, 8, 5, F_DARK, r, 1.4); clump(b, cx, gy - 22, 8, 5, F_LIT, r, 1.4); clump(b, cx - 11, gy - 16, 5, 3, F_LIT, r, 1.2); clump(b, cx + 12, gy - 16, 4, 3, F_MID, r, 1.2);
  ragged(b, r, 0.2);
  for (const [x, y, P] of [[cx - 9, gy - 21, PK], [cx - 2, gy - 25, WT], [cx + 5, gy - 22, PK], [cx - 13, gy - 17, VI], [cx + 11, gy - 18, WT], [cx - 4, gy - 19, VI], [cx + 2, gy - 18, PK], [cx + 8, gy - 16, VI], [cx - 8, gy - 16, WT]]) blossom(b, x, y, P);
  // the bowl
  for (let j = 0; j < 8; j++) { const hw = Math.round(16 * Math.sqrt(1 - Math.pow(j / 8.6, 2))); for (let i = -hw; i < hw; i++) { const u = i / hw; b.px(cx + i, gy - 14 + j, j === 7 ? SN[3] : u < -0.55 ? SN[6] : u < 0.25 ? SN[5] : u < 0.7 ? SN[4] : SN[3]); } }
  b.rect(cx - 17, gy - 15, 34, 1, SN[7]); b.rect(cx - 17, gy - 14, 34, 1, SN[5]); b.px(cx + 16, gy - 14, SN[3]); b.rect(cx - 15, gy - 13, 30, 1, SN[3]);
  for (let i = -13; i < 13; i++) b.px(cx + i, gy - 10, i < -6 ? BR[6] : i < 5 ? BR[5] : BR[3]);
  b.rect(cx - 3, gy - 6, 6, 3, SN[4]); b.rect(cx - 3, gy - 6, 1, 3, SN[6]); b.rect(cx + 2, gy - 6, 1, 3, SN[3]); box(b, cx - 7, gy - 3, 14, 4, STONE);
  // leaves over the lip
  for (const [x, n] of [[cx - 14, 3], [cx - 5, 2], [cx + 9, 4], [cx + 13, 2]]) for (let i = 0; i < n; i++) b.px(x + (i === 2 ? 1 : 0), gy - 15 + i, i === n - 1 ? LF[3] : LF[4]);
  b.px(cx + 9, gy - 11, PINK[3]); b.px(cx - 14, gy - 12, WH);
  return done(b);
}
/** A park bench: pale wooden slats on brass ends. */
function bench() {
  const b = new Bmp(46, 24), gy = 22;
  for (const y of [gy - 18, gy - 15, gy - 12]) { b.rect(5, y, 36, 1, WD[4]); b.rect(5, y + 1, 36, 1, WD[2]); b.rect(5, y, 8, 1, SN[6]); }
  b.rect(3, gy - 8, 40, 1, WD[4]); b.rect(3, gy - 8, 9, 1, SN[6]); b.rect(3, gy - 7, 40, 1, WD[3]); b.rect(3, gy - 6, 40, 1, WD[1]);
  for (const s of [0, 1]) { const x = s ? 40 : 4, o = s ? 1 : -1;
    for (let y = gy - 19; y <= gy - 9; y++) { b.px(x, y, BR[5]); b.px(x + 1, y, BR[3]); } b.px(x, gy - 20, BR[6]); b.px(x + 1, gy - 20, BR[4]);
    // the arm: out from the back, round to the seat
    wire(b, [[x + (s ? 1 : 0), gy - 13], [x + o * 2 + (s ? 1 : 0), gy - 13], [x + o * 3 + (s ? 1 : 0), gy - 11], [x + o * 2 + (s ? 1 : 0), gy - 9]], BR[5]);
    for (let y = gy - 5; y <= gy; y++) { b.px(x, y, BR[5]); b.px(x + 1, y, BR[2]); } b.px(x - 1, gy, BR[4]); b.px(x + 2, gy, BR[2]); b.px(x + o, gy - 5, BR[3]); }
  b.rect(6, gy - 5, 34, 1, WD[0]);
  return done(b);
}
/** The fountain of the square: a wide stone basin, two bowls on a stem, a jet at the top; the water falls from bowl to bowl. */
function fountain(f) {
  const b = new Bmp(92, 68), gy = 66, cx = 46, W1 = TL[6], W2 = TL[5], W3 = TL[4];
  // basin: a wide shallow bowl of fluted stone on a low foot. Rounded and shaded, so that it never reads as a step to stand on
  for (let j = 0; j < 12; j++) { const hw = Math.round(30 + 11 * Math.pow(1 - j / 11.5, 0.45)); for (let i = -hw; i < hw; i++) { const u = i / hw; let k = u < -0.62 ? 6 : u < 0.05 ? 5 : u < 0.6 ? 4 : 3; if (j === 0 || j === 11) k = 3; else if (((i + 600) % 7) === 0) k -= 1; else if (((i + 600) % 7) === 1 && u < 0.3) k += 1; b.px(cx + i, gy - 12 + j, SN[clamp(k, 2, 7)]); } }
  b.rect(cx - 41, gy - 14, 82, 1, SN[6]); b.rect(cx - 41, gy - 14, 9, 1, SN[7]); b.rect(cx - 42, gy - 13, 84, 1, SN[5]); b.rect(cx + 28, gy - 14, 13, 1, SN[5]); b.rect(cx + 34, gy - 13, 8, 1, SN[4]);
  b.rect(cx - 30, gy, 60, 1, SN[3]); b.rect(cx - 31, gy - 1, 62, 1, SN[4]); b.rect(cx - 31, gy - 1, 20, 1, SN[5]);
  b.rect(cx - 3, gy - 9, 6, 6, BR[4]); b.rect(cx - 3, gy - 9, 6, 1, BR[6]); b.rect(cx - 3, gy - 9, 1, 6, BR[6]); b.rect(cx + 2, gy - 8, 1, 5, BR[2]); b.rect(cx - 2, gy - 4, 5, 1, BR[2]); b.px(cx - 1, gy - 7, BR[6]); b.px(cx, gy - 7, BR[2]); b.px(cx - 1, gy - 6, BR[2]); b.px(cx, gy - 6, BR[5]);
  // stem and upper bowl
  for (let y = gy - 28; y <= gy - 15; y++) { const hw = y > gy - 19 ? 5 : y > gy - 21 ? 4 : y < gy - 26 ? 4 : 3; for (let i = -hw; i < hw; i++) b.px(cx + i, y, i < -hw + 2 ? SN[6] : i >= hw - 2 ? SN[3] : SN[5]); } b.rect(cx - 4, gy - 22, 8, 1, BR[5]); b.px(cx + 3, gy - 22, BR[2]);
  for (let j = 0; j < 5; j++) { const hw = Math.round(19 * Math.sqrt(1 - Math.pow(j / 5.4, 2))); for (let i = -hw; i < hw; i++) { const u = i / hw; b.px(cx + i, gy - 32 + j, j === 4 ? SN[3] : u < -0.5 ? SN[6] : u < 0.3 ? SN[5] : u < 0.72 ? SN[4] : SN[3]); } }
  b.rect(cx - 20, gy - 33, 40, 1, SN[7]); b.px(cx + 19, gy - 33, SN[5]);
  // upper stem and top bowl
  for (let y = gy - 43; y <= gy - 34; y++) { const hw = y > gy - 37 ? 3 : 2; for (let i = -hw; i < hw; i++) b.px(cx + i, y, i === -hw ? SN[6] : i === hw - 1 ? SN[3] : SN[5]); }
  for (let j = 0; j < 3; j++) { const hw = [8, 7, 4][j]; for (let i = -hw; i < hw; i++) b.px(cx + i, gy - 46 + j, j === 2 ? SN[3] : i < -3 ? SN[6] : i < 4 ? SN[5] : SN[3]); }
  b.rect(cx - 9, gy - 47, 18, 1, SN[7]); b.px(cx + 8, gy - 47, SN[5]);
  b.rect(cx - 1, gy - 50, 2, 3, BR[4]); b.px(cx - 1, gy - 50, BR[6]);
  b.outline(PO);
  // ---- the water, laid over the finished stone with no outline of its own, so that it stays light
  const wet = (x, y, c) => { x = Math.round(x); y = Math.round(y); const g = b.get(x, y); if (!g || g === PO) b.px(x, y, c); };
  // brimming in the three bowls
  for (let x = cx - 39; x < cx + 39; x++) { const k = ((x * 3 + f * 5) % 13 + 13) % 13; b.px(x, gy - 15, k < 2 ? WH : k < 6 ? W1 : W2); }
  for (let x = cx - 18; x < cx + 18; x++) { const k = ((x * 5 - f * 3) % 11 + 11) % 11; b.px(x, gy - 34, k < 2 ? WH : k < 5 ? W1 : W2); }
  for (let x = cx - 7; x < cx + 7; x++) b.px(x, gy - 48, ((x + f * 2) % 5 + 5) % 5 < 2 ? WH : W1);
  // falling from bowl to bowl: thin threads, brighter beads running down them
  const fall = (x, ya, yb, ph) => { for (let y = ya; y <= yb; y++) { const k = ((y - f * 2 + ph) % 8 + 8) % 8; wet(x, y, k < 2 ? WH : k < 5 ? W1 : W2); } };
  for (const [x, ph] of [[-19, 0], [-13, 3], [-7, 6], [6, 1], [12, 4], [18, 7]]) fall(cx + x, gy - 32, gy - 16, ph);
  for (const [x, ph] of [[-8, 2], [7, 5]]) fall(cx + x, gy - 46, gy - 35, ph);
  // the jet, and the drops it throws out to either side
  for (let y = gy - 59 + (f % 2); y <= gy - 51; y++) wet(cx - 1 + (y > gy - 55 ? 0 : (y + f) % 2), y, (y + f) % 3 === 0 ? W1 : WH); for (let y = gy - 54; y <= gy - 51; y++) wet(cx, y, W1);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const t = (i + ((f * 0.25 + (s > 0 ? 0.5 : 0)) % 1)) / 4, x = cx - 0.5 + s * (1.5 + t * 6), y = gy - 58 + t * t * 14 - t * 5; wet(x, y, i % 2 ? W1 : WH); }
  // where the falls strike: a little foam that comes and goes
  for (const [x, y, n] of [[-19, 16, 0], [-13, 16, 1], [-7, 16, 2], [6, 16, 3], [12, 16, 0], [18, 16, 2], [-8, 35, 1], [7, 35, 3]]) { if ((f + n) % 2 === 0) { wet(cx + x - 1, gy - y, WH); wet(cx + x + 1, gy - y, WH); } else { wet(cx + x - 2, gy - y - 1, W1); wet(cx + x + 2, gy - y - 1, WH); } }
  return [b, cx, gy + 2];
}
/** The statue of the square, whole: a citizen in a long coat holding a golden sphere up to the sky (prop.statue_broken is what is left of it). */
function statue() {
  const b = new Bmp(48, 92), gy = 90, cx = 22, T = gy - 26, P = [SN[2], SN[3], SN[4], SN[5], SN[6]];
  // the cloak, falling behind and blown a little to the left
  facet(b, [[cx - 5, T - 40], [cx + 3, T - 40], [cx + 5, T - 18], [cx - 13, T - 2], [cx - 14, T - 7], [cx - 9, T - 22]], [SN[2], SN[3], SN[4]]);
  wire(b, [[cx - 7, T - 26], [cx - 12, T - 5]], SN[2]); wire(b, [[cx - 6, T - 18], [cx - 9, T - 5]], SN[2]);
  // the coat: skirts flaring to the hem, the folds told by a few long lines
  facet(b, [[cx - 4, T - 27], [cx + 5, T - 27], [cx + 8, T - 1], [cx - 8, T - 1]], [SN[3], SN[5], SN[6]]);
  for (let y = T - 26; y < T - 1; y++) { const t = (y - T + 27) / 26; for (let x = cx + 2; x < cx + 8; x++) if (b.get(x, y) === SN[5] && x > cx + 1.5 + t * 2.5) b.px(x, y, SN[4]); }
  wire(b, [[cx - 1, T - 25], [cx - 3, T - 2]], SN[3]); wire(b, [[cx, T - 25], [cx - 2, T - 2]], SN[6]); wire(b, [[cx + 3, T - 20], [cx + 5, T - 2]], SN[3]); wire(b, [[cx - 4, T - 15], [cx - 6, T - 2]], SN[4]);
  b.rect(cx - 6, T - 1, 5, 2, SN[4]); b.rect(cx + 1, T - 1, 6, 2, SN[4]); b.px(cx - 6, T - 1, SN[6]); b.px(cx + 1, T - 1, SN[6]); b.px(cx + 6, T, SN[3]); b.px(cx - 2, T, SN[3]);
  // body, belted
  facet(b, [[cx - 6, T - 40], [cx + 6, T - 40], [cx + 5, T - 27], [cx - 4, T - 27]], [SN[3], SN[5], SN[6]]);
  for (let y = T - 39; y < T - 27; y++) for (let x = cx + 2; x < cx + 5; x++) b.px(x, y, SN[4]);
  wire(b, [[cx - 1, T - 39], [cx, T - 34], [cx, T - 30]], SN[3]); wire(b, [[cx - 4, T - 39], [cx - 1, T - 35]], SN[6]);
  b.rect(cx - 4, T - 29, 9, 1, SN[6]); b.rect(cx - 4, T - 28, 9, 1, SN[3]); b.px(cx, T - 29, BR[6]); b.px(cx, T - 28, BR[3]); b.px(cx + 1, T - 29, BR[4]);
  // the arm at the side holds a book against the hip
  limb(b, [[cx - 6, T - 38], [cx - 8, T - 32], [cx - 6, T - 27]], 2.1, 1.6, P); box(b, cx - 9, T - 28, 5, 6, [SN[2], SN[4], SN[7]]); b.px(cx - 8, T - 26, BR[5]); b.px(cx - 7, T - 26, BR[3]);
  // head, lifted toward the sphere: hair swept back, the face in the light
  b.rect(cx - 1, T - 43, 3, 3, SN[4]); b.px(cx - 1, T - 43, SN[5]); b.px(cx + 1, T - 41, SN[3]);
  b.ball(cx + 0.5, T - 47, 3.4, 3.8, P, { bias: 0.08 });
  for (const [x, y, c] of [[cx - 3, T - 49, SN[3]], [cx - 2, T - 50, SN[3]], [cx - 1, T - 51, SN[4]], [cx, T - 51, SN[4]], [cx + 1, T - 51, SN[3]], [cx - 3, T - 48, SN[3]], [cx - 3, T - 47, SN[2]], [cx - 3, T - 46, SN[2]], [cx - 2, T - 45, SN[2]], [cx - 2, T - 49, SN[4]], [cx + 3, T - 47, SN[4]], [cx + 4, T - 47, SN[4]], [cx + 2, T - 45, SN[3]], [cx + 3, T - 45, SN[3]]]) b.px(x, y, c);
  // the raised arm and the sphere
  limb(b, [[cx + 5, T - 38], [cx + 9, T - 43], [cx + 10, T - 51]], 2.2, 1.5, P); b.rect(cx + 9, T - 54, 3, 3, SN[5]); b.px(cx + 9, T - 54, SN[6]); b.px(cx + 11, T - 52, SN[3]); b.px(cx + 12, T - 53, SN[4]); b.px(cx + 8, T - 53, SN[5]);
  b.ball(cx + 10.5, T - 58.5, 4.6, 4.6, [BR[1], BR[2], BR[3], BR[4], BR[5], BR[6]], { bias: 0.06, spec: WH });
  // plinth
  box(b, cx - 15, T, 30, 4, STONE); b.rect(cx - 15, T, 30, 1, SN[7]); box(b, cx - 12, T + 4, 24, 15, STONE); b.rect(cx - 12, T + 4, 24, 1, SN[3]);
  box(b, cx - 14, T + 19, 28, 3, STONE); box(b, cx - 17, T + 22, 34, 4, STONE); b.rect(cx - 17, T + 25, 34, 1, SN[3]);
  for (let y = T + 5; y < T + 19; y++) for (let x = cx + 6; x < cx + 11; x++) b.px(x, y, SN[3]);
  b.rect(cx - 8, T + 7, 14, 8, BR[4]); b.rect(cx - 8, T + 7, 14, 1, BR[6]); b.rect(cx - 8, T + 7, 1, 8, BR[6]); b.rect(cx - 7, T + 14, 13, 1, BR[2]); b.rect(cx + 5, T + 8, 1, 7, BR[2]);
  b.rect(cx - 5, T + 9, 8, 1, BR[2]); b.rect(cx - 5, T + 11, 6, 1, BR[2]); b.px(cx + 3, T + 12, BR[6]); b.px(cx + 2, T + 11, BR[6]); b.px(cx + 4, T + 11, BR[6]); b.px(cx + 3, T + 10, BR[6]);
  return done(b, cx, 'bottom');
}
/** A whole column (prop.pillar_broken as it was), carrying a light globe. */
function pillar() {
  const b = new Bmp(30, 78), gy = 76, cx = 15, F = [SN[7], SN[6], SN[4], SN[6], SN[5], SN[3], SN[5], SN[4], SN[2], SN[3]];
  box(b, cx - 9, gy - 3, 18, 4, STONE); box(b, cx - 7, gy - 7, 14, 4, STONE); b.rect(cx - 6, gy - 9, 12, 2, SN[5]); b.rect(cx - 6, gy - 9, 4, 1, SN[7]); b.rect(cx + 3, gy - 9, 3, 2, SN[3]); b.rect(cx - 6, gy - 8, 9, 1, SN[4]);
  for (let y = 23; y <= gy - 10; y++) for (let i = 0; i < 10; i++) b.px(cx - 5 + i, y, F[i]);
  b.rect(cx - 5, 22, 10, 1, BR[5]); b.px(cx + 4, 22, BR[2]); b.px(cx - 5, 22, BR[6]); b.rect(cx - 5, 23, 10, 1, SN[3]);
  for (let j = 0; j < 3; j++) { const hw = 8 - j; for (let i = -hw; i < hw; i++) b.px(cx + i, 19 + j, i < -hw + 3 ? SN[6] : i >= hw - 3 ? SN[3] : SN[5]); }
  box(b, cx - 9, 16, 18, 3, STONE); b.rect(cx - 9, 16, 18, 1, SN[7]);
  for (const s of [-1, 1]) { b.px(cx + s * 7 - (s < 0 ? 0 : 1), 20, SN[3]); b.px(cx + s * 6 - (s < 0 ? 0 : 1), 20, SN[7]); }
  b.rect(cx - 3, 14, 6, 2, BR[4]); b.rect(cx - 3, 14, 6, 1, BR[6]); b.px(cx + 2, 15, BR[2]); b.rect(cx - 2, 13, 4, 1, BR[3]);
  globe(b, cx - 0.5, 7, 6.2);
  return done(b);
}
/** The cafe stand: a white counter under a striped awning, cups and bottles on its shelves, a brass coffee machine. */
function kiosk() {
  const b = new Bmp(72, 72), gy = 70, cx = 36, T0 = md('044'), CR = [SN[4], SN[6], SN[7]], TE = [TL[3], TL[4], TL[5]];
  // the hatch: a dark inside with two shelves
  b.rect(10, gy - 43, 52, 19, BV[1]); b.rect(10, gy - 43, 52, 3, BV[0]);
  for (const y of [gy - 35, gy - 29]) { b.rect(24, y, 36, 1, BV[5]); b.rect(24, y + 1, 36, 1, BV[0]); }
  for (const [x, y, c, h] of [[27, gy - 36, PINK[3], 3], [30, gy - 36, TL[5], 4], [33, gy - 36, SN[6], 3], [37, gy - 36, GOLD[2], 4], [41, gy - 36, TL[4], 3], [44, gy - 36, SN[7], 2], [47, gy - 36, PINK[2], 4], [51, gy - 36, SN[6], 3], [55, gy - 36, VIO[2], 3],
    [26, gy - 30, SN[7], 2], [29, gy - 30, SN[7], 2], [32, gy - 30, SN[7], 2], [38, gy - 30, VIO[3], 3], [42, gy - 30, GOLD[2], 3], [46, gy - 30, SN[7], 2], [49, gy - 30, SN[7], 2], [54, gy - 30, TL[5], 4]]) { b.rect(x, y - h + 1, 2, h, c); b.px(x + 1, y, BV[3]); }
  // the coffee machine
  box(b, 12, gy - 35, 10, 11, BRASS); b.rect(13, gy - 37, 8, 2, BR[5]); b.rect(13, gy - 37, 8, 1, BR[6]); b.px(20, gy - 36, BR[3]); b.rect(14, gy - 31, 6, 3, BV[0]); b.px(15, gy - 33, WH); b.px(17, gy - 33, TL[5]); b.px(19, gy - 33, PINK[3]); b.px(16, gy - 29, WH); b.px(18, gy - 29, WH); b.px(17, gy - 27, SN[7]); b.px(16, gy - 27, SN[6]);
  // a vase on the counter
  b.rect(56, gy - 27, 3, 3, TL[4]); b.px(56, gy - 27, TL[6]); b.px(57, gy - 28, LF[3]); b.px(57, gy - 29, LF[4]); b.px(56, gy - 30, PINK[3]); b.px(58, gy - 30, WH); b.px(57, gy - 31, PINK[3]); b.px(58, gy - 29, LF[3]);
  // corner posts
  for (const x of [8, 62]) pole(b, x, gy - 43, gy - 25, 2, BRASS);
  // counter: slab and panelled front with a teal light line
  b.rect(5, gy - 24, 62, 1, SN[6]); b.rect(5, gy - 24, 8, 1, SN[7]); b.rect(40, gy - 24, 27, 1, SN[5]); b.rect(5, gy - 23, 62, 1, SN[4]); b.rect(6, gy - 22, 61, 1, SN[3]); b.px(66, gy - 23, SN[3]);
  box(b, 8, gy - 21, 56, 22, METAL); b.rect(8, gy - 21, 56, 1, WM[2]); b.rect(8, gy - 20, 56, 1, WM[3]);
  for (const x of [26, 45]) { b.rect(x, gy - 19, 1, 15, WM[2]); b.rect(x + 1, gy - 19, 1, 15, WM[6]); }
  for (const x of [12, 30, 49]) { b.rect(x, gy - 17, 11, 1, WM[2]); b.rect(x, gy - 17, 1, 9, WM[2]); b.rect(x + 1, gy - 8, 11, 1, WM[6]); b.rect(x + 11, gy - 16, 1, 8, WM[6]); }
  b.rect(9, gy - 5, 54, 1, BR[5]); b.rect(9, gy - 4, 54, 1, BR[3]); b.rect(9, gy - 5, 12, 1, BR[6]);
  b.rect(8, gy - 3, 56, 4, WM[2]); b.rect(8, gy - 3, 56, 1, WM[1]); b.rect(8, gy, 56, 1, WM[1]);
  // the awning: stripes running down a slope to a scalloped edge
  const ya = gy - 56, yb = gy - 46;
  for (let y = ya; y <= yb + 4; y++) { const t = Math.min(1, (y - ya) / (yb - ya)), hw = 27 + t * 7; for (let x = Math.ceil(cx - hw); x < cx + hw; x++) { const u = (x + 0.5 - cx) / hw, s = Math.floor((u + 1) * 5.5), teal = s % 2 === 0, v = y > yb;
      if (v) { const e = ((u + 1) * 5.5) % 1; if (y - yb === 4 && (e < 0.22 || e > 0.78)) continue; if (y - yb === 3 && (e < 0.08 || e > 0.92)) continue; }
      b.px(x, y, v ? (teal ? (y === yb + 1 ? TE[1] : T0) : (y === yb + 1 ? CR[1] : CR[0])) : teal ? (y === ya ? TE[2] : TE[1]) : (y === ya ? CR[2] : CR[1])); } }
  for (let x = 3; x < 69; x++) if (b.get(x, yb + 1)) b.px(x, yb + 1, b.get(x, yb + 1) === TE[1] ? TE[0] : SN[5]);
  for (let x = 10; x < 62; x++) if (b.get(x, yb + 5) === BV[0] || b.get(x, yb + 5) === BV[1]) b.px(x, yb + 5, BV[0]);
  // roof edge and the sign of the house: a steaming cup
  b.rect(9, ya - 2, 54, 1, WM[5]); b.rect(9, ya - 2, 10, 1, WM[6]); b.rect(9, ya - 1, 54, 1, WM[3]);
  box(b, cx - 6, ya - 12, 12, 10, [BR[2], SN[6], BR[6]]); b.rect(cx - 5, ya - 11, 10, 8, TL[2]);
  b.rect(cx - 3, ya - 8, 5, 3, WH); b.rect(cx - 2, ya - 5, 3, 1, SN[5]); b.px(cx + 2, ya - 7, WH); b.px(cx + 3, ya - 7, SN[5]); b.px(cx - 2, ya - 10, TL[5]); b.px(cx - 1, ya - 9, TL[5]); b.px(cx + 1, ya - 10, TL[5]);
  return done(b);
}
/** A cafe table under a parasol, a cup left on it, two chairs. */
function umbrella() {
  const b = new Bmp(48, 52), gy = 50, cx = 24, ya = gy - 45;
  // chairs
  for (const s of [-1, 1]) { const x = cx + s * 14; for (let y = gy - 18; y <= gy; y++) b.px(x + s * 3, y, s < 0 ? WM[6] : WM[3]); b.px(x + s * 3, gy - 19, BR[5]);
    b.rect(x - 3, gy - 9, 7, 1, WM[6]); b.rect(x - 3, gy - 8, 7, 1, WM[3]); for (let y = gy - 7; y <= gy; y++) b.px(x - s * 3, y, WM[3]); for (const y of [gy - 16, gy - 13]) b.px(x + s * 2, y, WM[4]); b.px(x + s * 2, gy - 4, WM[3]); b.px(x + s, gy - 4, WM[3]); b.px(x, gy - 4, WM[3]); b.px(x - s, gy - 4, WM[3]); b.px(x - s * 2, gy - 4, WM[3]);
    for (const y of [gy - 15, gy - 12]) { b.px(x + s * 2, y, PINK[3]); b.px(x + s * 2, y - 2, PINK[2]); } }
  // pole, table
  pole(b, cx - 1, ya + 8, gy - 14, 2, [WM[3], WM[3], WM[6]]);
  b.rect(cx - 9, gy - 13, 18, 1, SN[7]); b.rect(cx - 9, gy - 12, 18, 1, SN[4]); b.px(cx + 8, gy - 13, SN[5]); b.rect(cx - 8, gy - 11, 16, 1, SN[2]);
  pole(b, cx - 1, gy - 10, gy - 2, 2, [WM[2], WM[2], WM[5]]); b.rect(cx - 5, gy - 1, 10, 1, WM[5]); b.rect(cx - 5, gy, 10, 1, WM[2]); b.rect(cx - 2, gy - 2, 4, 1, WM[4]);
  b.rect(cx - 6, gy - 15, 3, 2, WH); b.px(cx - 4, gy - 14, SN[4]); b.px(cx - 3, gy - 15, SN[5]); b.rect(cx + 4, gy - 16, 2, 3, TL[4]); b.px(cx + 4, gy - 16, TL[6]); b.px(cx + 4, gy - 17, LF[4]); b.px(cx + 5, gy - 18, PINK[3]); b.px(cx + 4, gy - 19, PINK[3]); b.px(cx + 5, gy - 17, LF[3]);
  // the parasol: six gores, rose and cream
  const RO = [PINK[1], PINK[2], PINK[3]], CR = [SN[4], SN[6], SN[7]];
  for (let j = 0; j <= 10; j++) { const hw = 2.5 + 19.5 * Math.pow(j / 9, 0.8) * (j > 9 ? 1 : 1); for (let x = Math.ceil(cx - Math.min(hw, 22)); x < cx + Math.min(hw, 22); x++) { const u = (x + 0.5 - cx) / Math.min(hw, 22), g = Math.min(5, Math.floor((u + 1) * 3)), rose = g % 2 === 0, e = ((u + 1) * 3) % 1;
      if (j === 10 && (e < 0.2 || e > 0.8)) continue;
      const P = rose ? RO : CR, k = j >= 9 ? 0 : g >= 4 ? (rose ? 1 : 1) : g <= 1 && j < 7 ? 2 : 1; b.px(x, ya + j, g === 5 && j < 9 ? P[0] : P[k]); } }
  b.px(cx, ya - 1, BR[6]); b.px(cx, ya - 2, BR[5]); b.px(cx - 1, ya - 1, BR[4]);
  return done(b);
}
/** A hover car set down at the kerb: pearl white, a teal band, a glass canopy. Faces right. */
function parked() {
  const b = new Bmp(76, 32), gy = 30, G = [GL[1], GL[3], GL[5]];
  facet(b, [[9, gy - 14], [5, gy - 21], [11, gy - 21], [19, gy - 15]], [WM[2], WM[4], WM[6]]);                                        // tail fin
  facet(b, [[21, gy - 15], [29, gy - 22], [43, gy - 23], [55, gy - 16]], G); b.rect(37, gy - 22, 2, 7, WM[4]); b.rect(37, gy - 22, 1, 7, WM[6]);  // canopy
  wire(b, [[25, gy - 17], [29, gy - 21]], GL[6]); wire(b, [[27, gy - 17], [30, gy - 20]], GL[4]); wire(b, [[42, gy - 17], [45, gy - 20]], GL[4]); b.rect(40, gy - 16, 14, 1, GL[1]); b.rect(22, gy - 16, 14, 1, GL[1]);
  facet(b, [[4, gy - 10], [10, gy - 14], [24, gy - 16], [52, gy - 16], [64, gy - 14], [72, gy - 11], [73, gy - 8], [66, gy - 5], [10, gy - 5], [4, gy - 7]], [WM[2], WM[5], WM[6]]);
  for (let x = 6; x < 70; x++) if (b.get(x, gy - 6)) b.px(x, gy - 6, WM[3]); for (let x = 8; x < 68; x++) if (b.get(x, gy - 7) === WM[5]) b.px(x, gy - 7, WM[4]);
  for (let x = 12; x < 62; x++) b.px(x, gy - 15, WM[6]);
  b.rect(6, gy - 10, 66, 1, TL[4]); b.rect(6, gy - 9, 66, 1, TL[3]); b.rect(44, gy - 10, 26, 1, TL[5]); b.rect(60, gy - 10, 8, 1, TL[6]);
  b.rect(38, gy - 14, 1, 4, WM[3]); b.rect(38, gy - 8, 1, 2, WM[3]); b.rect(41, gy - 13, 3, 1, BR[5]);
  b.rect(70, gy - 12, 2, 2, LW[5]); b.px(72, gy - 11, WH); b.rect(4, gy - 9, 2, 2, PINK[2]); b.px(4, gy - 9, PINK[3]);
  // lift pods, dim while it rests on its skids
  for (const x of [14, 50]) { b.rect(x, gy - 5, 12, 2, NV[3]); b.rect(x, gy - 5, 12, 1, NV[4]); b.rect(x + 1, gy - 3, 10, 1, TL[3]); b.rect(x + 3, gy - 3, 4, 1, TL[4]); b.px(x + 2, gy - 2, WM[3]); b.px(x + 9, gy - 2, WM[3]); b.rect(x + 1, gy - 1, 3, 1, WM[4]); b.rect(x + 8, gy - 1, 3, 1, WM[4]); }
  return done(b);
}
/** Another model: a small round runabout in mint green under a bubble of glass. Faces right. */
function parked2() {
  const b = new Bmp(60, 32), gy = 30, MT = R('022 033 144 255 366 577'), G = [GL[1], GL[3], GL[5]];
  for (let y = gy - 25; y <= gy - 13; y++) for (let x = 12; x < 46; x++) { const u = (x - 28.5) / 16, v = (y - (gy - 13)) / 12.5; if (u * u + v * v > 1) continue; b.px(x, y, u * 0.6 + v * 0.8 < -0.72 ? G[2] : u > 0.55 ? G[0] : G[1]); }
  wire(b, [[19, gy - 17], [24, gy - 23]], GL[6]); wire(b, [[21, gy - 17], [25, gy - 22]], GL[5]); b.rect(29, gy - 25, 2, 12, MT[3]); b.rect(29, gy - 25, 1, 12, MT[5]); b.px(33, gy - 21, GL[5]); b.px(34, gy - 22, GL[5]);
  for (let y = gy - 14; y <= gy - 5; y++) for (let x = 3; x < 57; x++) { const u = (x - 29.5) / 27, v = (y - (gy - 10)) / 5.6; if (Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(v), 2.2) > 1) continue; b.px(x, y, v < -0.55 ? MT[5] : v < 0 ? (u < 0.5 ? MT[4] : MT[3]) : v < 0.6 ? MT[3] : MT[2]); }
  b.rect(8, gy - 9, 44, 1, SN[7]); b.rect(8, gy - 8, 44, 1, BR[5]); b.rect(40, gy - 8, 12, 1, BR[3]);
  b.rect(30, gy - 13, 1, 4, MT[2]); b.rect(33, gy - 12, 3, 1, BR[6]);
  b.rect(54, gy - 11, 2, 2, LW[5]); b.px(55, gy - 12, WH); b.rect(3, gy - 11, 2, 2, PINK[2]); b.px(3, gy - 11, PINK[3]);
  for (const x of [11, 38]) { b.rect(x, gy - 5, 11, 2, NV[3]); b.rect(x, gy - 5, 11, 1, NV[4]); b.rect(x + 1, gy - 3, 9, 1, TL[3]); b.rect(x + 3, gy - 3, 4, 1, TL[4]); b.px(x + 2, gy - 2, WM[3]); b.px(x + 8, gy - 2, WM[3]); b.rect(x + 1, gy - 1, 3, 1, WM[4]); b.rect(x + 7, gy - 1, 3, 1, WM[4]); }
  return done(b);
}
/** A hologram billboard on slim legs: The Tower at evening under a ringed planet. A soft band of light passes down the picture. */
function board(f) {
  const b = new Bmp(90, 76), gy = 74, cx = 45, X0 = cx - 39, Y0 = 5, PW = 78, PH = 43, SKY = [md('023'), md('034'), md('045'), md('156'), md('267'), md('477')];
  for (const x of [cx - 29, cx + 27]) { pole(b, x, Y0 + PH + 2, gy - 2, 2, [WM[3], WM[3], WM[6]]); b.rect(x - 2, gy - 1, 6, 2, SN[4]); b.rect(x - 2, gy - 1, 6, 1, SN[6]); b.rect(x - 1, Y0 + PH + 3, 4, 2, WM[4]); b.px(x, Y0 + PH + 5, TL[5]); b.px(x + 1, Y0 + PH + 5, TL[3]); }
  b.rect(cx - 29, gy - 16, 58, 1, WM[5]); b.rect(cx - 29, gy - 15, 58, 1, WM[2]);
  box(b, X0 - 2, Y0 - 2, PW + 4, PH + 4, METAL); b.rect(X0 - 1, Y0 - 1, PW + 2, PH + 2, NV[1]);
  const p = new Bmp(PW, PH);
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const t = y / PH * 5.2 + ((x + y) % 2 ? 0.22 : -0.22); p.px(x, y, SKY[clamp(Math.floor(t), 0, 5)]); }
  // stars, the ringed planet
  for (const [x, y, k] of [[6, 30, 0], [30, 6, 1], [40, 15, 2], [70, 5, 0], [63, 17, 1], [74, 24, 2], [8, 5, 1], [33, 24, 0]]) p.px(x, y, (k + f) % 3 === 0 ? WH : TL[5]);
  p.ball(17, 13, 7, 7, [VIO[0], VIO[1], PINK[1], PINK[2], PINK[3]], { bias: 0.02 }); for (let a = 0; a < 360; a += 4) { const x = 17 + Math.cos(a * Math.PI / 180) * 12, y = 13 + Math.sin(a * Math.PI / 180) * 3 - Math.cos(a * Math.PI / 180) * 2.2; if (a > 200 && a < 340 && Math.hypot(x - 17, y - 13) < 7) continue; p.px(x, y, a < 180 ? WH : PINK[4]); }
  // The Tower: flared foot, slender shaft, the wide saucer, a mast
  const TW = [BR[3], BR[5], SN[6], SN[7]], tx = 50;
  for (let y = 12; y < PH; y++) { const t = (y - 12) / (PH - 12), hw = 1.2 + 7 * Math.pow(t, 2.4); for (let x = Math.round(tx - hw); x <= Math.round(tx + hw); x++) p.px(x, y, x < tx - hw * 0.3 ? TW[3] : x <= tx + hw * 0.35 ? TW[2] : TW[1]); }
  for (let j = -3; j <= 3; j++) { const hw = Math.round(13 * Math.sqrt(1 - (j / 3.6) ** 2)); for (let x = tx - hw; x <= tx + hw; x++) p.px(x, 10 + j, j < -1 ? TW[3] : j < 1 ? (x < tx + 4 ? TW[2] : TW[1]) : j === 3 ? TW[0] : TW[1]); }
  for (let x = tx - 9; x <= tx + 9; x += 3) p.px(x, 10, (x + f) % 2 ? TL[6] : WH); for (let y = 1; y < 7; y++) p.px(tx, y, TW[2]); p.px(tx, 0, (f % 2) ? WH : TL[6]); p.rect(tx - 2, 5, 5, 1, TW[2]);
  // the city at its foot, lights coming on
  for (let x = 0; x < PW; x++) { const h = [5, 5, 8, 8, 8, 4, 4, 10, 10, 6, 6, 6, 3, 9, 9, 9, 5, 5, 7, 7, 12, 12, 6, 6, 4, 4][(x >> 1) % 26]; if (Math.abs(x - tx) < 9) continue; for (let y = PH - h; y < PH; y++) p.px(x, y, y === PH - h ? md('145') : md('034')); }
  for (const [x, y, k] of [[5, 39, 0], [15, 37, 1], [27, 39, 2], [31, 41, 0], [66, 39, 1], [72, 40, 2], [76, 38, 0], [20, 41, 1], [61, 41, 2], [9, 41, 2]]) p.px(x, y, (k + f) % 3 ? LW[5] : LW[3]);
  // the band of light
  const sy = [6, 20, 34][f]; for (let y = sy; y < sy + 3; y++) for (let x = 0; x < PW; x++) { const c = p.get(x, y), k = SKY.indexOf(c); if (k >= 0 && k < 5) p.px(x, y, SKY[k + 1]); }
  b.blit(p, X0, Y0);
  for (const [x, y] of [[X0 - 2, Y0 - 2], [X0 + PW + 1, Y0 - 2], [X0 - 2, Y0 + PH + 1], [X0 + PW + 1, Y0 + PH + 1]]) b.px(x, y, BR[5]);
  b.rect(X0 + 6, Y0 + PH + 1, 10, 1, TL[5]); b.rect(X0 + PW - 16, Y0 + PH + 1, 10, 1, TL[5]);
  return done(b, cx, 'bottom');
}
/** A street sign: an arrow on a teal plate, a smaller plate under it. */
function sign() {
  const b = new Bmp(30, 50), gy = 48, cx = 14;
  pole(b, cx - 1, 15, gy - 2, 2, [WM[3], WM[3], WM[6]]); b.rect(cx - 3, gy - 1, 6, 2, SN[4]); b.rect(cx - 3, gy - 1, 6, 1, SN[6]); b.px(cx + 2, gy, SN[3]);
  // plate
  for (let y = 2; y <= 14; y++) for (let x = 2; x <= 26; x++) { const ex = Math.min(x - 2, 26 - x), ey = Math.min(y - 2, 14 - y); if (ex + ey < 2) continue; const edge = ex === 0 || ey === 0 || ex + ey === 2; b.px(x, y, edge ? (x < 14 && y < 12 || y === 2 ? BR[6] : BR[3]) : y < 5 ? TL[4] : TL[3]); }
  b.rect(7, 8, 11, 2, WH); for (let i = 0; i < 4; i++) b.rect(18 + i, 5 + i, 1, 8 - i * 2, WH); b.rect(7, 9, 11, 1, md('577')); b.px(22, 8, md('577'));
  // small plate
  for (let y = 18; y <= 24; y++) for (let x = 6; x <= 22; x++) { const ex = Math.min(x - 6, 22 - x), ey = Math.min(y - 18, 24 - y); if (ex + ey < 1) continue; b.px(x, y, ex === 0 || ey === 0 ? (y === 18 || x === 6 ? WM[6] : WM[3]) : SN[6]); }
  for (let j = 0; j < 4; j++) b.rect(11 - (j > 1 ? 1 : 0), 20 + j, j > 1 ? 3 : 1, 1, TL[3]); b.rect(9, 20, 5, 1, TL[3]); b.rect(15, 21, 5, 1, VIO[2]); b.rect(15, 23, 3, 1, VIO[1]);
  b.rect(cx - 1, 15, 2, 3, WM[3]); b.rect(cx - 1, 25, 2, 1, WM[2]);
  return done(b, cx, 'bottom');
}
/** A clean mast: dish, two small arrays, a lamp at the tip that winks. */
function antenna(f) {
  const b = new Bmp(34, 96), gy = 94, cx = 13;
  box(b, cx - 5, gy - 3, 11, 4, STONE); box(b, cx - 3, gy - 6, 7, 3, STONE);
  pole(b, cx - 1, 42, gy - 7, 3, METAL); pole(b, cx - 1, 14, 41, 2, [WM[3], WM[3], WM[6]]); for (let y = 6; y < 14; y++) b.px(cx - 1, y, WM[5]);
  band(b, cx - 2, 42, 5); band(b, cx - 2, gy - 20, 5); b.rect(cx - 2, 14, 4, 1, BR[5]);
  // cross arms with small panels
  for (const [y, w] of [[50, 7], [60, 5]]) { b.rect(cx - w, y, w * 2 + 1, 1, WM[5]); b.rect(cx - w, y + 1, w * 2 + 1, 1, WM[2]); for (const s of [-1, 1]) { b.rect(cx + s * w - 1, y - 3, 3, 3, TL[3]); b.px(cx + s * w - 1, y - 3, TL[5]); b.px(cx + s * w, y - 3, TL[4]); } }
  // the dish, turned up to the right
  for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const u = (x * 0.8 + y * 0.6) / 8.6, v = (-x * 0.6 + y * 0.8) / 4.2; if (u * u + v * v > 1) continue; const X = cx + 9 + x, Y = 28 + y; b.px(X, Y, v < -0.45 ? WM[2] : v < 0.1 ? WM[3] : v < 0.6 ? WM[5] : WM[6]); }
  wire(b, [[cx + 1, 30], [cx + 5, 29]], WM[4]); wire(b, [[cx + 10, 27], [cx + 14, 21]], WM[5]); b.px(cx + 14, 20, BR[6]); b.px(cx + 15, 20, BR[4]); b.px(cx + 14, 19, BR[5]);
  // the lamp
  if (f === 0) { b.px(cx - 1, 5, WH); b.px(cx - 1, 4, TL[6]); b.px(cx - 2, 5, TL[6]); b.px(cx, 5, TL[6]); b.px(cx - 1, 3, TL[4]); b.px(cx - 3, 5, TL[4]); b.px(cx + 1, 5, TL[4]); }
  else { b.px(cx - 1, 5, TL[4]); }
  return done(b, cx, 'bottom');
}
/** A tall banner on a pole, stirring in the evening air: teal, bordered in gold, the Tower's star on it. */
function flag(f) {
  const b = new Bmp(32, 86), gy = 84, px = 5, x0 = 9, wd = 16, y0 = 10, ht = 50;
  // the cloth, row by row: fixed to the rod at the top, freer the lower it hangs
  const t = new Bmp(32, 86);
  for (let j = 0; j < ht + 6; j++) { const am = 2.4 * Math.pow(j / ht, 0.9), ph = j * 0.21 - f * Math.PI / 2, dx = Math.round(am * Math.sin(ph)), sl = Math.cos(ph) * am;
    for (let i = 0; i < wd; i++) { if (j >= ht && Math.abs(i - (wd - 1) / 2) < (j - ht + 1) * 1.3) continue;
      let c = i === 0 || i === wd - 1 ? BR[5] : i === 1 || i === wd - 2 ? TL[2] : TL[3];
      // the star
      const u = i - (wd - 1) / 2, v = j - 22; if (Math.abs(u) + Math.abs(v) * 0.55 < 4.2 || Math.abs(u) * 0.55 + Math.abs(v) < 3.2 && Math.abs(v) < 7) c = Math.abs(u) + Math.abs(v) < 2 ? WH : BR[6];
      if (j > 34 && j < 44 && Math.abs(u) < 1) c = BR[5]; if ((j === 38 || j === 46) && Math.abs(u) < 5) c = BR[5]; if (j === 4 || j === 5) c = c === BR[5] ? BR[5] : SN[6];
      // light on the swell, shade in the hollow
      if (sl > 0.9) c = c === TL[3] ? TL[4] : c === BR[5] ? BR[6] : c === TL[2] ? TL[3] : c; else if (sl < -0.9) c = c === TL[3] ? TL[2] : c === BR[5] ? BR[3] : c === BR[6] ? BR[5] : c === TL[2] ? TL[1] : c === SN[6] ? SN[4] : c;
      t.px(x0 + i + dx, y0 + j, c); } }
  b.blit(t);
  pole(b, px, 5, gy - 3, 2, [WM[3], WM[3], WM[6]]); b.rect(px - 2, gy - 2, 6, 3, SN[4]); b.rect(px - 2, gy - 2, 6, 1, SN[6]); b.rect(px + 3, gy - 1, 1, 2, SN[3]);
  b.rect(px - 1, 2, 4, 3, BR[4]); b.px(px - 1, 2, BR[6]); b.px(px, 2, BR[6]); b.px(px + 2, 4, BR[2]); b.px(px, 1, BR[5]);
  b.rect(px + 2, 8, 22, 1, BR[6]); b.rect(px + 2, 9, 22, 1, BR[3]); b.px(px + 24, 8, BR[5]); b.px(px + 24, 9, BR[5]); b.px(px + 24, 7, BR[6]);
  return done(b, px + 1, 'bottom');
}
/** A length of glass balustrade, 64 wide: white rail, brass posts at the ends (half a post each, so lengths join), the glass told by its glints. */
function railGlass() {
  const b = new Bmp(64, 22);
  b.rect(0, 3, 64, 1, WM[6]); b.rect(0, 4, 64, 1, WM[4]); b.rect(0, 5, 64, 1, WM[2]); b.rect(0, 19, 64, 1, WM[5]); b.rect(0, 20, 64, 2, WM[2]);
  for (let y = 1; y < 22; y++) { b.px(62, y, BR[6]); b.px(63, y, BR[5]); b.px(0, y, BR[4]); b.px(1, y, BR[2]); } b.px(62, 1, BR[5]); b.px(1, 1, BR[3]);
  b.px(31, 6, WM[2]); for (let y = 6; y < 19; y++) { b.px(31, y, WM[5]); b.px(32, y, WM[2]); }
  b.outline(PO);
  for (let y = 0; y < 22; y++) for (const x of [0, 63]) if (b.get(x, y) === PO) b.px(x, y, 0);
  for (let y = 6; y < 19; y++) for (let x = 3; x < 61; x++) if (b.get(x, y) === PO && x !== 30 && x !== 33) b.px(x, y, 0);
  b.px(0, 0, PO); b.px(1, 0, PO); b.px(62, 0, PO); b.px(63, 0, PO);
  // the glass: a faint edge all round each pane, two glints across it
  for (const x0 of [3, 34]) { for (let x = x0; x < x0 + 27; x++) { if (x % 2) b.px(x, 7, GL[5]); if (x % 2 === 0) b.px(x, 17, GL[3]); }
    wire(b, [[x0 + 5, 15], [x0 + 12, 8]], GL[6]); wire(b, [[x0 + 8, 15], [x0 + 13, 10]], GL[5]); wire(b, [[x0 + 18, 16], [x0 + 22, 12]], GL[5]); b.px(x0 + 12, 8, WH); }
  return [b, 32, 22];
}
/** A small light post at the kerb. */
function bollard() {
  const b = new Bmp(12, 22), gy = 20, col = [SN[7], SN[6], SN[5], SN[5], SN[4], SN[3]];
  for (let y = gy - 13; y <= gy; y++) for (let i = 0; i < 6; i++) b.px(3 + i, y, col[i]);
  b.rect(2, gy - 1, 8, 2, SN[4]); b.rect(2, gy - 1, 3, 1, SN[6]); b.px(9, gy, SN[3]);
  b.rect(3, gy - 11, 6, 3, TL[4]); b.rect(3, gy - 11, 2, 3, TL[6]); b.px(3, gy - 10, WH); b.px(8, gy - 9, TL[3]); b.rect(3, gy - 12, 6, 1, WM[2]); b.rect(3, gy - 8, 6, 1, WM[2]);
  b.rect(3, gy - 15, 6, 2, BR[4]); b.rect(3, gy - 15, 6, 1, BR[6]); b.px(8, gy - 14, BR[2]); b.rect(4, gy - 16, 4, 1, BR[5]); b.px(7, gy - 16, BR[3]);
  return done(b);
}
function grassTuft() {
  const b = new Bmp(26, 12), gy = 10;
  for (const [x, h, lean, c] of [[3, 3, -1, LF[3]], [5, 5, -1, LF[4]], [7, 4, 0, LF[3]], [9, 7, -0.4, LF[5]], [11, 5, 1, LF[4]], [12, 4, 0, LF[3]], [14, 7, 0.6, LF[5]], [16, 5, 1, LF[3]], [18, 6, 1, LF[4]], [20, 3, 1, LF[3]], [22, 4, 1.4, LF[4]]]) for (let j = 0; j < h; j++) b.px(x + Math.round(lean * j * j / (h * 2.2)), gy - j, j === h - 1 ? LF[6] : j < 2 ? LF[2] : c);
  return done(b);
}
/** flowers standing in a little grass. kind 0: rose and white; 1: violet and gold */
function flowers(kind) {
  const b = new Bmp(30, 18), gy = 16, A = kind ? VI : PK, B = kind ? [GOLD[1], GOLD[2], GOLD[3]] : WT, H = kind ? WH : GOLD[2];
  for (let x = 2; x < 28; x++) { const h = 2 + ((x * 7) % 3); if (x % 2) for (let j = 0; j < h; j++) b.px(x + (j > 2 ? 1 : 0), gy - j, j === h - 1 ? LF[5] : j === 0 ? LF[2] : LF[4]); else b.px(x, gy, LF[3]); }
  const stem = (x, h, lean) => { let tx = x; for (let j = 0; j < h; j++) { tx = x + Math.round(lean * j * j / (h * 3)); b.px(tx, gy - j, j % 3 === 2 ? LF[4] : LF[3]); } if (h > 6) { b.px(tx + (lean < 0 ? 1 : -1), gy - Math.floor(h / 2), LF[5]); b.px(tx + (lean < 0 ? 2 : -2), gy - Math.floor(h / 2) - 1, LF[4]); } return [tx, gy - h]; };
  const cup = (x, h, lean, P) => { const [tx, ty] = stem(x, h, lean); b.px(tx - 1, ty, P[1]); b.px(tx, ty, P[1]); b.px(tx + 1, ty, P[0]); b.px(tx - 1, ty - 1, P[2]); b.px(tx, ty - 1, P[1]); b.px(tx + 1, ty - 1, P[1]); b.px(tx - 1, ty - 2, P[2]); b.px(tx + 1, ty - 2, P[1]); };
  const daisy = (x, h, lean, P, heart) => { const [tx, ty] = stem(x, h, lean); b.px(tx, ty - 2, P[2]); b.px(tx - 1, ty - 1, P[2]); b.px(tx + 1, ty - 1, P[1]); b.px(tx, ty, P[1]); b.px(tx, ty - 1, heart); };
  cup(6, 8, -1, A); daisy(11, 6, 0, B, H); cup(16, 10, 0.4, A); daisy(21, 7, 1, B, H); cup(25, 6, 1.4, A); daisy(3, 5, -1, B, H);
  return done(b);
}
/** A banner hung from a brass rod: violet, a golden sun on it, a tassel at the point. Hangs from its top centre. */
function bannerHang() {
  const b = new Bmp(26, 52), cx = 13, V = [VIO[0], VIO[1], VIO[2], VIO[3]];
  b.rect(1, 1, 24, 1, BR[6]); b.rect(1, 2, 24, 1, BR[3]); b.px(0, 1, BR[5]); b.px(0, 2, BR[4]); b.px(25, 1, BR[5]); b.px(25, 2, BR[2]); b.px(cx - 1, 0, BR[5]); b.px(cx, 0, BR[3]);
  for (let y = 3; y < 46; y++) { const hw = y < 37 ? 9 : 9 - (y - 36); if (hw < 1) break; for (let x = cx - hw; x < cx + hw; x++) { const e = Math.min(x - (cx - hw), cx + hw - 1 - x), i = x - (cx - 9);
      b.px(x, y, e === 0 ? (x < cx ? BR[6] : BR[4]) : y === 3 ? V[1] : i < 5 ? V[3] : i < 7 ? V[2] : i < 12 ? V[2] : i < 14 ? V[1] : V[2]); } }
  for (let y = 4; y < 44; y++) { if (b.get(cx - 4, y) === V[3]) b.px(cx - 4, y, V[2]); if (b.get(cx + 6, y) === V[2]) b.px(cx + 6, y, V[1]); }
  b.rect(cx - 8, 6, 16, 1, BR[5]); b.rect(cx - 8, 8, 16, 1, SN[6]);
  // the sun
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.hypot(x + 0.5, y); if (d < 3.3) b.px(cx + x, 21 + y, d < 1.6 ? WH : x + y < 0 ? BR[6] : BR[5]); }
  for (const [x, y] of [[0, -6], [-1, -6], [0, 6], [-1, 6], [-6, 0], [5, 0], [-5, -4], [4, -4], [-5, 4], [4, 4]]) b.px(cx + x, 21 + y, BR[6]);
  b.rect(cx - 5, 31, 10, 1, BR[5]); b.rect(cx - 3, 33, 6, 1, BR[4]);
  b.px(cx - 1, 45, BR[6]); b.px(cx, 45, BR[4]); for (let y = 46; y < 51; y++) { b.px(cx - 1, y, y % 2 ? BR[5] : BR[6]); b.px(cx, y, BR[3]); } b.px(cx - 2, 49, BR[5]); b.px(cx + 1, 49, BR[3]); b.px(cx - 2, 50, BR[5]); b.px(cx + 1, 50, BR[3]);
  return done(b, cx, 'top');
}
/** A lantern on a chain, lit. Hangs from its top centre. */
function lanternHang() {
  const b = new Bmp(20, 44), cx = 10;
  for (let y = 0; y < 14; y++) { if (y % 4 < 2) { b.px(cx - 1, y, BR[5]); b.px(cx, y, BR[3]); } else b.px(y % 4 === 2 ? cx - 1 : cx, y, BR[4]); }
  b.rect(cx - 1, 14, 2, 1, BR[6]); b.rect(cx - 3, 15, 6, 1, BR[5]); b.rect(cx - 5, 16, 10, 1, BR[6]); b.rect(cx - 6, 17, 12, 1, BR[4]); b.px(cx + 5, 17, BR[2]); b.px(cx + 4, 16, BR[4]); b.px(cx + 2, 15, BR[3]);
  for (let y = 18; y < 30; y++) { const hw = y < 20 ? 4 : y > 27 ? 4 : 5; for (let x = cx - hw; x < cx + hw; x++) { const d = Math.hypot((x + 0.5 - cx) / 5.5, (y - 23.5) / 7); b.px(x, y, d < 0.36 ? WH : d < 0.72 ? LW[5] : d < 0.96 ? LW[4] : LW[3]); } }
  for (let y = 18; y < 30; y++) { b.px(cx - 2, y, y % 6 === 0 ? BR[4] : b.get(cx - 2, y)); }
  for (const y of [18, 29]) for (let x = cx - 4; x < cx + 4; x++) b.px(x, y, x < cx ? BR[5] : BR[3]);
  for (let y = 19; y < 29; y++) { const hw = y < 20 || y > 27 ? 4 : 5; b.px(cx - hw, y, BR[5]); b.px(cx + hw - 1, y, BR[3]); }
  b.rect(cx - 3, 30, 6, 1, BR[4]); b.px(cx - 3, 30, BR[6]); b.rect(cx - 1, 31, 2, 1, BR[3]); b.px(cx - 1, 32, BR[5]); b.px(cx - 1, 33, BR[5]); b.px(cx, 33, BR[3]); b.px(cx - 1, 34, BR[6]); b.px(cx, 34, BR[4]); b.px(cx - 1, 35, BR[4]);
  return done(b, cx, 'top');
}
/** A basket of trailing plants on three chains. Hangs from its top centre. */
function plantHang() {
  const b = new Bmp(40, 40), cx = 20, r = rng(173);
  b.px(cx - 1, 0, BR[5]); b.px(cx, 0, BR[3]); b.px(cx - 1, 1, BR[6]); b.px(cx, 1, BR[4]);
  for (const s of [-1, 0, 1]) for (let i = 0; i <= 13; i++) { const x = Math.round(cx - 0.5 + s * i * 0.78), y = 2 + i; if (i % 2 === 0 || s === 0) b.px(x, y, i % 3 === 0 ? BR[6] : BR[4]); }
  // the plant
  const f = new Bmp(40, 40);
  clump(f, cx - 6, 13, 7, 4.5, F_MID, r, 1.4); clump(f, cx + 6, 13, 7, 4.5, F_DARK, r, 1.4); clump(f, cx - 1, 10, 7, 4.5, F_LIT, r, 1.4); clump(f, cx - 11, 15, 4, 3, F_LIT, r, 1.2); clump(f, cx + 11, 15, 4, 3, F_MID, r, 1.2);
  ragged(f, r, 0.22); b.blit(f);
  // basket
  for (let j = 0; j < 7; j++) { const hw = Math.round(11 * Math.sqrt(1 - Math.pow(j / 7.4, 2))); for (let i = -hw; i < hw; i++) { const u = i / hw; b.px(cx + i, 17 + j, j === 0 ? BR[6] : j === 6 ? BR[1] : (i + j) % 4 === 0 ? BR[2] : u < -0.4 ? BR[5] : u < 0.4 ? BR[4] : BR[3]); } }
  b.rect(cx - 12, 16, 24, 1, BR[6]); b.px(cx + 11, 16, BR[4]); b.px(cx - 1, 24, BR[4]); b.px(cx, 24, BR[2]);
  // trailers
  const strand = (x0, len, P, ph) => { let x = x0; for (let y = 0; y < len; y++) { x = Math.round(x0 + Math.sin(y * 0.3 + ph) * 1.2 + (x0 < cx ? -1 : 1) * y * 0.12); const Y = 15 + y; b.px(x, Y, P[0]); if ((y + ph * 2 | 0) % 4 === 1) { const d = ((y >> 2) + (ph | 0)) % 2 ? 1 : -1; b.px(x + d, Y, P[2]); b.px(x + d * 2, Y + 1, P[1]); b.px(x + d, Y + 1, P[1]); } } b.px(x, 15 + len, P[2]); return [x, 15 + len]; };
  const A = [CF[2], CF[3], CF[4]], Bq = [LF[3], LF[4], LF[5]];
  const e1 = strand(cx - 12, 19, Bq, 0.5), e2 = strand(cx + 12, 16, A, 2), e3 = strand(cx - 7, 12, A, 3.4), e4 = strand(cx + 7, 21, Bq, 1.3), e5 = strand(cx + 1, 14, A, 5);
  blossom(b, e1[0], e1[1] - 3, PK); blossom(b, e4[0], e4[1] - 4, PK); blossom(b, e2[0], e2[1] - 6, WT); blossom(b, cx - 5, 10, PK); blossom(b, cx + 4, 12, WT); blossom(b, cx - 10, 14, WT); blossom(b, cx + 10, 13, PK);
  return done(b, cx, 'top');
}

// ---- small things for the living skyline (js/render/skyline.js). Outlines are part of each drawing: at this size every pixel is placed.
/** tiny hover cars, facing right. size 0: near lane (11x5), 1: middle (7x3), 2: far (4x2) */
function bgCar(size, body) {
  const [d, m, l] = body, H = LW[5], Tl = PINK[2], G = md('102');
  if (size === 0) return [Bmp.map(['...llll....', '.lGGGGGml..', 'TmmmmmmmmmH', '.ddddddddd.'], { l, m, d, G, T: Tl, H }), 5, 3];
  return [Bmp.map(['..lll..', 'TmmmmmH', '.ddddd.'], { l, m, d, T: Tl, H }), 3, 2];
}
/** An airship: pearl hull, teal fins, a long lit panel glowing softly on its side, a gondola with windows. Faces right. */
function blimp(k) {
  const Wd = k ? 26 : 50, Hd = k ? 13 : 24, b = new Bmp(Wd, Hd), cx = Wd / 2 + (k ? 1 : 2), cy = k ? 5 : 9, rx = k ? 11 : 21, ry = k ? 4.4 : 8.2, P = [md('324'), md('435'), md('546'), md('657'), md('667'), WH];
  // fins
  const fin = (pts, c) => facet(b, pts, c, { hiTop: true });
  if (k) { fin([[2, 1], [6, 2], [8, 5], [3, 5]], [VIO[0], TL[2], TL[3]]); fin([[2, 9], [6, 8], [8, 5], [3, 5]], [VIO[0], TL[1], TL[2]]); }
  else { fin([[2, 1], [9, 3], [13, 9], [4, 8]], [TL[1], TL[3], TL[4]]); fin([[2, 17], [9, 15], [13, 9], [4, 10]], [TL[0], TL[2], TL[3]]); b.rect(1, 8, 9, 2, TL[3]); b.rect(1, 8, 9, 1, TL[5]); }
  b.each((x, y) => { const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, q = Math.pow(Math.abs(u), 2.2) + v * v; if (q > 1) return; const l = -v * 0.8 - u * 0.25; return l > 0.55 ? P[5] : l > 0.25 ? P[4] : l > -0.1 ? P[3] : l > -0.5 ? P[2] : P[1]; });
  if (k) { b.rect(9, 5, 11, 2, LW[4]); b.rect(10, 5, 8, 1, LW[5]); b.rect(11, 10, 6, 2, P[2]); b.rect(11, 10, 6, 1, P[3]); b.px(12, 11, LW[5]); b.px(14, 11, LW[5]); b.px(23, 5, WH); }
  else { // the lit panel, soft at its edges
    for (let y = 7; y <= 12; y++) for (let x = 15; x <= 38; x++) { const e = Math.min(x - 15, 38 - x, y - 7, 12 - y); if (e === 0 && (x + y) % 2) continue; b.px(x, y, e === 0 ? LW[3] : e === 1 ? LW[4] : LW[5]); }
    for (const [x, y, n] of [[19, 9, 5], [26, 10, 7], [21, 11, 3], [34, 9, 2]]) b.rect(x, y, n, 1, WH);
    for (const x of [14, 24, 34, 43]) for (let y = 2; y < 17; y++) { const c = b.get(x, y), i = P.indexOf(c); if (i > 1) b.px(x, y, P[i - 1]); }
    b.rect(19, 18, 14, 4, P[2]); b.rect(19, 18, 14, 1, P[4]); b.rect(20, 21, 12, 1, P[1]); for (const x of [21, 24, 27, 30]) { b.px(x, 19, LW[5]); b.px(x, 20, LW[3]); } b.px(22, 17, P[1]); b.px(29, 17, P[1]);
    b.px(46, 9, WH); b.px(47, 9, LW[5]); b.px(2, 0, TL[6]); }
  b.outline(md('213')); return [b, 'center', k ? 6 : 10];
}
/** birds going home, far off: wings up, level, down */
function bird(f) { const c = md('213'), rows = [['c.....c', '.c...c.', '..ccc..', '...c...'], ['.......', 'cc...cc', '..ccc..', '...c...'], ['.......', '..ccc..', '.c.c.c.', 'c.....c']][f]; return [Bmp.map(rows, { c }), 3, 2]; }
/** a monorail train a long way off: three white cars, a line of lit windows */
function mono() {
  const b = new Bmp(44, 4);
  for (let k = 0; k < 3; k++) { const x = k * 15; b.rect(x, 0, 14, 1, md('657')); b.rect(x, 1, 14, 1, md('324')); b.rect(x, 2, 14, 1, md('546')); b.rect(x, 3, 14, 1, md('435')); for (let i = 1; i < 13; i += 2) b.px(x + i, 1, i % 4 === 1 ? LW[5] : LW[3]); }
  b.px(43, 0, 0); b.px(43, 3, 0); b.px(0, 0, 0); b.px(43, 1, LW[5]);
  return [b, 22, 4];
}

function sprites(sh) {
  const one = (name, f, o = {}) => sh.add('n.' + name, [f], { fps: 1, ...o });
  one('lamp', lamp()); one('lamp2', lamp2()); one('tree', tree()); one('cypress', cypress()); one('hedge', hedge()); one('planter', planter()); one('bench', bench());
  sh.add('n.fountain', [0, 1, 2, 3].map(fountain), { fps: 8, trim: false });
  one('statue', statue()); one('pillar', pillar()); one('kiosk', kiosk()); one('umbrella', umbrella()); one('parked', parked()); one('parked2', parked2());
  sh.add('n.board', [0, 1, 2].map(board), { fps: 4, trim: false });
  one('sign', sign()); sh.add('n.antenna', [0, 1].map(antenna), { fps: 2, trim: false }); sh.add('n.flag', [0, 1, 2, 3].map(flag), { fps: 6, trim: false });
  one('rail_glass', railGlass(), { trim: false }); one('bollard', bollard()); one('grass', grassTuft()); one('flowers', flowers(0)); one('flowers2', flowers(1));
  one('banner_hang', bannerHang()); one('lantern_hang', lanternHang()); one('plant_hang', plantHang());
  const CARS = [[md('324'), md('546'), md('657')], [md('033'), md('155'), md('266')], [md('423'), md('645'), md('756')], [BR[2], md('654'), md('765')]];
  CARS.forEach((c, i) => one('bg_car' + 'abcd'[i], bgCar(0, c), { trim: false })); CARS.slice(0, 3).forEach((c, i) => one('bg_carmid' + 'abc'[i], bgCar(1, c), { trim: false }));
  one('bg_blimp', blimp(0), { trim: false }); one('bg_blimp_far', blimp(1), { trim: false }); sh.add('n.bg_bird', [0, 1, 2, 1].map(bird), { fps: 6, trim: false }); one('bg_mono', mono(), { trim: false });
}

export async function build() {
  const sh = new Sheet('city', 512); sh.scale = 4; sh.maxW = 330; sh.bg = '#6d4891';
  sprites(sh);
  return [{ custom: async (atlas, { save, path }) => {
    const out = {}; for (const [k, f] of Object.entries(TEX)) { out[k] = f(); save(out[k].toCanvas(), path.join('img/sprites/terrain', k + '.png')); }
    atlas.city = Object.fromEntries(Object.entries(out).map(([k, b]) => [k, { file: 'terrain/' + k + '.png', w: b.w, h: b.h }]));
  } }, sh];
}
