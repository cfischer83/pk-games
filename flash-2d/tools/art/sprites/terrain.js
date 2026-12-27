// Terrain textures. Each is its own PNG in img/sprites/terrain/ and tiles left-right (fills tile both ways).
import { Bmp, C, R, md, rng } from './lib.js';

// warm, sun-bleached concrete (main deck)            dark ............................ light
export const TAN = R('111 211 322 432 543 654 665 776');
// neutral gunmetal (fast sections)
export const GUN = R('001 111 222 333 444 555 666 777');
export const TEAL = R('011 033 055 077 477 677');       // inlay lights
export const RUST = R('200 410 520 631');
export const STEEL = R('012 123 234 345 456');

/** wrap-around pixel writer */
function wrapper(b) {
  const W = b.w, H = b.h, m = (v, n) => ((Math.round(v) % n) + n) % n;
  const o = {
    px: (x, y, c) => { b.d[m(y, H) * W + m(x, W)] = C(c); },
    pxc: (x, y, c) => { if (y >= 0 && y < H) b.d[Math.round(y) * W + m(x, W)] = C(c); },     // wraps x only
    get: (x, y) => b.d[m(y, H) * W + m(x, W)],
    rect: (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.px(x + i, y + j, c); },
    rectc: (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.pxc(x + i, y + j, c); },
    line: (x0, y0, x1, y1, c, clampY = false) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
      for (let i = 0; i <= n; i++) (clampY ? o.pxc : o.px)(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); },
  };
  return o;
}
/** jagged crack going generally downward */
function crack(w, r, x, y, len, cols, clampY = true) {
  let dx = r() < 0.5 ? -1 : 1;
  for (let i = 0; i < len; i++) { (clampY ? w.pxc : w.px)(x, y, cols[0]); if (cols[1] && r() < 0.5) (clampY ? w.pxc : w.px)(x + 1, y, cols[1]);
    const t = r(); if (t < 0.55) y++; else if (t < 0.85) { x += dx; } else { x += dx; y++; } if (r() < 0.25) dx = -dx; }
}

function deck() {
  const b = new Bmp(192, 28), w = wrapper(b), r = rng(11); const [k, d1, d2, m1, m2, l1, l2, hi] = TAN;
  // --- substructure, rows 14..27: broken concrete getting darker toward the fill
  for (let y = 9; y < 28; y++) for (let x = 0; x < 192; x++) { const t = (y - 14) / 13; b.px(x, y, t < 0.18 ? d2 : t < 0.62 ? d1 : d1); }
  // blotches so that the bands do not read as stripes
  for (let i = 0; i < 70; i++) { const x = (r() * 192) | 0, y = 14 + ((r() * 14) | 0), len = 2 + ((r() * 5) | 0); const t = (y - 14) / 13;
    const c = t < 0.3 ? (r() < 0.5 ? m1 : d1) : t < 0.7 ? (r() < 0.45 ? d2 : k) : (r() < 0.3 ? d2 : k);
    w.rectc(x, y, len, 1, c); if (r() < 0.4) w.rectc(x + 1, y + 1, Math.max(1, len - 2), 1, c); }
  // support ribs under the slab
  for (const x of [8, 40, 72, 104, 136, 168]) { for (let y = 14; y < 25; y++) { const fade = y > 21; w.pxc(x, y, fade ? d2 : m1); w.pxc(x + 1, y, fade ? d1 : d2); w.pxc(x + 2, y, fade ? d1 : d2); w.pxc(x + 3, y, k); }
    w.rectc(x - 1, 14, 6, 1, m1); w.rectc(x - 1, 15, 6, 1, d1); }
  // a run of conduit pipe, broken at one end
  for (let x = 112; x < 164; x++) { w.pxc(x, 18, STEEL[3]); w.pxc(x, 19, STEEL[2]); w.pxc(x, 20, STEEL[1]); w.pxc(x, 21, STEEL[0]); }
  for (const x of [118, 135, 152]) { w.rectc(x, 17, 2, 6, STEEL[1]); w.rectc(x, 17, 1, 5, STEEL[3]); w.pxc(x, 17, STEEL[4]); }
  w.pxc(164, 19, STEEL[1]); w.pxc(165, 20, STEEL[0]); w.pxc(111, 19, k); w.pxc(111, 20, k);
  // exposed rebar where the concrete has fallen away
  for (const [x0, y0] of [[22, 15], [27, 15], [58, 16], [88, 15], [93, 15], [178, 16]]) { let x = x0, y = y0; for (let i = 0; i < 6 + ((r() * 4) | 0); i++) { w.pxc(x, y, i < 2 ? RUST[2] : RUST[1]); y++; if (r() < 0.35) x += r() < 0.5 ? -1 : 1; } w.pxc(x, y, RUST[0]); }
  // --- trim band rows 10..13: steel strip with dead light strips, torn away in places
  for (let x = 0; x < 192; x++) { w.pxc(x, 9, k); w.pxc(x, 10, STEEL[3]); w.pxc(x, 11, STEEL[2]); w.pxc(x, 12, STEEL[2]); w.pxc(x, 13, STEEL[0]); }
  for (let x = 4; x < 192; x += 16) { w.pxc(x, 11, STEEL[4]); w.pxc(x, 12, STEEL[0]); }
  for (const [x, on] of [[14, 1], [62, 0], [110, 1], [158, 0]]) { w.rectc(x, 11, 9, 2, on ? TEAL[2] : TEAL[0]); if (on) { w.rectc(x + 1, 11, 7, 1, TEAL[4]); w.pxc(x + 2, 11, TEAL[5]); } w.pxc(x - 1, 11, STEEL[0]); w.pxc(x - 1, 12, STEEL[0]); w.pxc(x + 9, 11, STEEL[0]); w.pxc(x + 9, 12, STEEL[0]); }
  // torn sections of the strip
  for (const [x0, x1] of [[76, 96], [172, 186]]) { for (let x = x0; x < x1; x++) { const e = Math.min(x - x0, x1 - 1 - x); for (let y = 10; y <= 13; y++) { if (e === 0 && (y === 10 || y === 13)) continue; w.pxc(x, y, y === 10 ? d1 : (r() < 0.3 ? d1 : d2)); } }
    w.pxc(x0 - 1, 11, STEEL[4]); w.pxc(x1, 12, STEEL[4]); w.pxc(x0 + 3, 12, RUST[2]); w.pxc(x0 + 4, 13, RUST[1]); w.pxc(x1 - 5, 11, RUST[2]); w.pxc(x1 - 5, 12, RUST[1]); }
  // --- slab rows 0..8
  for (let x = 0; x < 192; x++) { w.pxc(x, 0, hi); w.pxc(x, 1, l2); w.pxc(x, 2, l1); for (let y = 3; y < 8; y++) w.pxc(x, y, m2); w.pxc(x, 8, m1); }
  // worn patches and grit, in short horizontal runs
  for (let i = 0; i < 46; i++) { const x = (r() * 192) | 0, y = 3 + ((r() * 5) | 0), len = 2 + ((r() * 6) | 0); w.rectc(x, y, len, 1, r() < 0.6 ? m1 : l1); }
  for (let i = 0; i < 12; i++) { const x = (r() * 192) | 0, y = 4 + ((r() * 4) | 0); w.pxc(x, y, d2); }
  // expansion joints (uneven spacing so the repeat is less obvious)
  for (const x of [0, 45, 99, 147]) { for (let y = 1; y <= 8; y++) w.pxc(x, y, y < 3 ? m1 : d2); for (let y = 2; y <= 7; y++) w.pxc(x + 1, y, l1); w.pxc(x, 0, l2); }
  // lane marking: a faded painted line, mostly worn off
  for (let x = 0; x < 192; x++) if ((x % 24) < 13 && r() < 0.8) w.pxc(x, 5, l2);
  // cracks from the surface
  crack(w, r, 20, 1, 9, [d2, null]); crack(w, r, 70, 1, 12, [d1, l1]); crack(w, r, 71, 6, 5, [d2, null]); crack(w, r, 125, 1, 8, [d2, null]); crack(w, r, 170, 2, 11, [d1, l1]);
  // chipped lip: bites out of the bright edge (the surface stays solid at v=0)
  for (const [x, n] of [[31, 3], [84, 5], [120, 2], [160, 4]]) { w.rectc(x, 0, n, 1, l1); w.rectc(x, 1, n, 1, m2); w.rectc(x + 1, 2, Math.max(1, n - 2), 1, m1); }
  return b;
}

function deck2() {
  const b = new Bmp(192, 28), w = wrapper(b), r = rng(5); const [k0, k, d1, d2, m1, m2, l1, hi] = GUN;
  // truss girder, rows 15..27
  for (let y = 9; y < 28; y++) for (let x = 0; x < 192; x++) b.px(x, y, y < 26 ? k : k);
  for (let x = 0; x < 192; x++) { w.pxc(x, 15, d2); w.pxc(x, 16, d1); w.pxc(x, 24, d1); w.pxc(x, 25, k0); }
  for (let cx = 0; cx < 192; cx += 24) { for (let i = 0; i < 7; i++) { w.pxc(cx + i * 1.6, 17 + i, d1); w.pxc(cx + i * 1.6 + 1, 17 + i, d1); w.pxc(cx + 23 - i * 1.6, 17 + i, d1); w.pxc(cx + 22 - i * 1.6, 17 + i, d1); }
    w.rectc(cx - 1, 15, 3, 11, d1); w.rectc(cx - 1, 15, 1, 10, d2); w.pxc(cx, 17, m2); w.pxc(cx, 23, m1); }
  for (let x = 0; x < 192; x++) if (((x + 5) % 3) === 0 && r() < 0.5) { w.pxc(x, 26, d1); }
  // vent band rows 10..14
  for (let x = 0; x < 192; x++) { w.pxc(x, 9, k0); w.pxc(x, 10, m1); w.pxc(x, 11, d2); w.pxc(x, 12, d2); w.pxc(x, 13, d2); w.pxc(x, 14, k0); }
  for (let x0 = 6; x0 < 192; x0 += 48) for (let i = 0; i < 6; i++) { w.rectc(x0 + i * 4, 11, 2, 3, k0); w.pxc(x0 + i * 4 + 2, 11, m1); }
  for (let x0 = 36; x0 < 192; x0 += 48) { w.rectc(x0, 11, 10, 3, d1); w.rectc(x0 + 1, 12, 8, 1, TEAL[1]); w.rectc(x0 + 2, 12, 3, 1, TEAL[3]); w.pxc(x0 + 2, 12, TEAL[5]); }
  // plating rows 0..8
  for (let x = 0; x < 192; x++) { w.pxc(x, 0, hi); w.pxc(x, 1, l1); w.pxc(x, 2, m2); for (let y = 3; y < 8; y++) w.pxc(x, y, m1); w.pxc(x, 8, d2); }
  for (let x = 0; x < 192; x += 32) { for (let y = 1; y <= 8; y++) w.pxc(x, y, d1); for (let y = 2; y <= 7; y++) w.pxc(x + 1, y, m2); w.pxc(x + 3, 3, d1); w.pxc(x + 3, 7, d1); w.pxc(x + 29, 3, d1); w.pxc(x + 29, 7, d1); w.pxc(x + 3, 2, l1); w.pxc(x + 29, 2, l1); }
  // teal inlay: a light channel with direction ticks
  for (let x = 0; x < 192; x++) { if (x % 32 === 0 || x % 32 === 1) continue; w.pxc(x, 4, k); w.pxc(x, 5, TEAL[3]); w.pxc(x, 6, d1); }
  for (let x = 8; x < 192; x += 32) { for (let i = 0; i < 3; i++) { w.pxc(x + i * 6, 5, TEAL[5]); w.pxc(x + i * 6 + 1, 5, TEAL[5]); w.pxc(x + i * 6 + 2, 5, TEAL[4]); } }
  // scuffs
  for (let i = 0; i < 14; i++) { const x = (r() * 192) | 0, y = r() < 0.5 ? 3 : 7, len = 2 + ((r() * 5) | 0); w.rectc(x, y, len, 1, r() < 0.5 ? m2 : d2); }
  return b;
}

function fill() {
  const b = new Bmp(128, 128), w = wrapper(b), r = rng(23); const [k, d1, d2, m1, m2] = TAN; const navy = md('012'), navy2 = md('123'), k0 = md('100');
  b.rect(0, 0, 128, 128, d1);
  // large soft blotches of shadow
  for (let i = 0; i < 26; i++) { const x = (r() * 128) | 0, y = (r() * 128) | 0, rx = 5 + r() * 10, ry = 1.5 + r() * 2.5; for (let j = -ry; j <= ry; j++) { const hw = rx * Math.sqrt(1 - (j / ry) ** 2); for (let i2 = -hw; i2 <= hw; i2++) w.px(x + i2, y + j, k); } }
  // floor slabs: lit top edge, shadow under, with collapsed gaps
  const floors = [9, 41, 77, 106];
  for (const [fi, y] of floors.entries()) { let gapS = (r() * 128) | 0, gapL = 14 + ((r() * 18) | 0);
    for (let x = 0; x < 128; x++) { const g = ((x - gapS + 128) % 128); if (g < gapL) { if (g === 0 || g === gapL - 1) { w.px(x, y + 1, d2); } continue; }
      w.px(x, y, d2); w.px(x, y + 1, d2); w.px(x, y + 2, d1); w.px(x, y + 3, k); w.px(x, y + 4, k); if (r() < 0.2) w.px(x, y, m1); if (r() < 0.08) w.px(x, y + 2, k); }
    // sagging broken slab end
    for (let i = 0; i < 7; i++) { w.px(gapS + i, y + 1 + i * 0.8, d2); w.px(gapS + i, y + 2 + i * 0.8, k); }
    // rebar from the break
    for (let i = 0; i < 5; i++) { w.px(gapS + gapL - 2 - i * 0.6, y + 3 + i, RUST[1]); } w.px(gapS + gapL - 5, y + 8, RUST[0]);
  }
  // columns between some floors
  for (const [x, f0, f1] of [[18, 0, 1], [18, 1, 2], [64, 0, 1], [97, 1, 2], [97, 2, 3], [40, 2, 3], [112, 3, 4], [58, 3, 4]]) { const y0 = floors[f0] + 3, y1 = (f1 < 4 ? floors[f1] : floors[0] + 128);
    for (let y = y0; y < y1; y++) { w.px(x, y, d2); w.px(x + 1, y, d1); w.px(x + 2, y, d1); w.px(x + 3, y, k); w.px(x + 4, y, k); } w.px(x, y0 + 4, m1); w.px(x, y0 + 5, m1); }
  // window rows (dead, a few with a dull glint)
  for (const [x0, y0, n] of [[28, 18, 4], [74, 20, 2], [4, 52, 1], [28, 53, 3], [72, 87, 2], [108, 86, 2], [4, 116, 4], [70, 117, 3]]) for (let i = 0; i < n; i++) { const x = x0 + i * 9, y = y0;
    w.rect(x, y, 6, 9, navy); w.rect(x, y, 6, 1, k0); w.rect(x, y, 1, 9, k0); if (r() < 0.45) { w.px(x + 4, y + 2, navy2); w.px(x + 3, y + 3, navy2); } if (r() < 0.3) { w.px(x + 2, y + 8, d1); w.px(x + 3, y + 7, d1); w.px(x + 3, y + 8, d1); } w.rect(x + 1, y + 9, 6, 1, d2); }
  // a fallen girder
  for (let i = 0; i < 44; i++) { const x = 52 + i, y = 44 + i * 0.52; w.px(x, y, m1); w.px(x, y + 1, d2); w.px(x, y + 2, d2); w.px(x, y + 3, k); if (i % 5 === 2) { w.px(x, y + 1, k); w.px(x, y + 2, k); } }
  // pipes
  for (let x = 0; x < 76; x++) { w.px(x + 100, 98, navy2); w.px(x + 100, 99, navy); w.px(x + 100, 100, k0); } for (const x of [108, 140, 168]) { w.rect(x, 97, 2, 5, navy); w.px(x, 97, navy2); }
  for (let y = 0; y < 30; y++) { w.px(121, 12 + y, navy2); w.px(122, 12 + y, navy); w.px(123, 12 + y, k0); }
  // rubble heaps on the floors
  for (let i = 0; i < 26; i++) { const f = floors[(r() * 4) | 0], x = (r() * 128) | 0, s = 1 + ((r() * 3) | 0); if (w.get(x, f) !== d2) continue; w.rect(x, f - s, s + 1, s, r() < 0.5 ? d2 : m1); w.px(x + s, f - 1, k); }
  // cracks and grit
  for (let i = 0; i < 9; i++) crack(w, r, (r() * 128) | 0, (r() * 128) | 0, 6 + ((r() * 8) | 0), [k, null], false);
  for (let i = 0; i < 90; i++) { const x = (r() * 128) | 0, y = (r() * 128) | 0; const c = w.get(x, y); if (c === d1) w.px(x, y, r() < 0.5 ? d2 : k); }
  return b;
}

function fill2() {
  const b = new Bmp(128, 128), w = wrapper(b), r = rng(31); const [k0, k, d1, d2, m1] = GUN; const nv = md('112'), nv2 = md('223');
  b.rect(0, 0, 128, 128, k);
  // panel grid, staggered
  const rows = [0, 26, 58, 84, 110];
  for (const [ri, y] of rows.entries()) { const y1 = ri < rows.length - 1 ? rows[ri + 1] : 128; const off = (ri * 23) % 64;
    for (let x = 0; x < 128; x++) { w.px(x, y, k0); w.px(x, y + 1, d1); w.px(x, y1 - 1, k0); }
    for (let x = off; x < 128 + off; x += [40, 48, 40][ri % 3]) { for (let yy = y; yy < y1; yy++) { w.px(x, yy, k0); w.px(x + 1, yy, d1); } w.px(x + 3, y + 3, d1); w.px(x - 2, y + 3, d1); w.px(x + 3, y1 - 3, d1); w.px(x - 2, y1 - 3, d1); }
    // tinted panels
    if (ri % 2 === 1) for (let x = off + 2; x < off + 38; x++) for (let yy = y + 2; yy < y1 - 1; yy++) if (w.get(x, yy) === k) w.px(x, yy, nv); }
  // vent grilles
  for (const [x0, y0] of [[10, 8], [86, 66], [50, 92]]) { w.rect(x0 - 1, y0 - 1, 22, 12, d1); w.rect(x0, y0, 20, 10, k0); for (let i = 0; i < 5; i++) { w.rect(x0 + 1, y0 + 1 + i * 2, 18, 1, d1); } w.rect(x0 - 1, y0 - 1, 22, 1, d2); }
  // conduits
  for (let x = 0; x < 128; x++) { w.px(x, 44, d2); w.px(x, 45, d1); w.px(x, 46, k0); if (x % 16 === 3) { w.rect(x, 43, 2, 5, d1); w.px(x, 43, d2); } }
  for (let y = 58; y < 110; y++) { w.px(30, y, d2); w.px(31, y, d1); w.px(32, y, k0); }
  // dim status lights
  for (const [x, y, on] of [[70, 12, 1], [74, 12, 0], [78, 12, 0], [110, 100, 1], [14, 70, 0], [18, 70, 1]]) { w.rect(x, y, 2, 2, on ? TEAL[1] : k0); if (on) w.px(x, y, TEAL[2]); }
  // truss diagonal
  for (let i = 0; i < 26; i++) { w.px(96 + i, 26 + i, d1); w.px(97 + i, 26 + i, k0); w.px(122 - i, 26 + i, d1); w.px(123 - i, 26 + i, k0); }
  for (let i = 0; i < 60; i++) { const x = (r() * 128) | 0, y = (r() * 128) | 0; if (w.get(x, y) === k) w.px(x, y, r() < 0.5 ? k0 : nv); }
  for (let i = 0; i < 5; i++) crack(w, r, (r() * 128) | 0, (r() * 128) | 0, 5 + ((r() * 5) | 0), [k0, null], false);
  return b;
}

function rail() {
  const b = new Bmp(96, 16), w = wrapper(b); const [k0, k, d1, d2, m1, m2, l1, hi] = GUN; const O = md('012');
  for (let x = 0; x < 96; x++) { const col = [O, hi, l1, m2, O, TEAL[3], TEAL[2], O, m1, d2, d2, d1, O, 0, 0, 0];
    for (let y = 0; y < 16; y++) if (col[y]) b.px(x, y, col[y]); }
  // light line: pulses broken into segments
  for (let x = 0; x < 96; x++) { const s = x % 12; if (s === 0) { b.px(x, 5, O); b.px(x, 6, O); } else if (s < 4) { b.px(x, 5, TEAL[5]); b.px(x, 6, TEAL[3]); } else if (s < 7) b.px(x, 5, TEAL[4]); }
  // rivets on the lower web
  for (let x = 6; x < 96; x += 12) { b.px(x, 9, l1); b.px(x, 10, k); }
  // hanger brackets on the underside every 24px, outlined
  for (let x0 = 4; x0 < 96; x0 += 24) { for (let i = 0; i < 9; i++) { const y = 12 + (i < 2 || i > 6 ? 0 : i < 3 || i > 5 ? 1 : 2); for (let yy = 12; yy <= y; yy++) b.px(x0 + i, yy, d2); b.px(x0 + i, y + 1, O); }
    b.px(x0 - 1, 12, O); b.px(x0 + 9, 12, O); b.px(x0 + 4, 13, TEAL[3]); b.px(x0 + 1, 12, m1); b.px(x0 + 2, 12, m1); }
  // underside outline of the rail between the brackets
  for (let x = 0; x < 96; x++) if (!b.get(x, 13)) b.px(x, 12, O);
  return b;
}

function side() {
  const b = new Bmp(14, 128), r = rng(7); const [k, d1, d2, m1, m2, l1, l2, hi] = TAN; const w = wrapper(b);
  // x = 0 is the open-air face (lit); alpha stays 255 everywhere
  for (let y = 0; y < 128; y++) { const row = [l1, m2, m1, m1, d2, d2, d2, d2, d1, d1, d1, d1, d1, d1]; for (let x = 0; x < 14; x++) b.px(x, y, row[x]); }
  // strata: slab ends poke out as lighter bands, dark gaps between
  for (const y0 of [10, 42, 78, 107]) { for (let y = y0; y < y0 + 5; y++) { const m = (y + 128) % 128; b.px(0, m, l2); b.px(1, m, l1); b.px(2, m, m2); b.px(3, m, m2); b.px(4, m, m1); b.px(5, m, m1); b.px(6, m, d2); }
    for (let x = 0; x < 9; x++) { b.px(x, (y0 + 5) % 128, x < 3 ? d2 : d1); b.px(x, (y0 + 6) % 128, x < 5 ? d1 : k); } b.px(0, (y0 + 7) % 128, m1); }
  // chips out of the lit edge and grit
  for (let i = 0; i < 16; i++) { const y = (r() * 128) | 0, n = 1 + ((r() * 3) | 0); for (let j = 0; j < n; j++) { const m = (y + j) % 128; b.px(0, m, m2); b.px(1, m, m1); } }
  for (let i = 0; i < 40; i++) { const x = 2 + ((r() * 11) | 0), y = (r() * 128) | 0; b.px(x, y, x < 6 ? (r() < 0.5 ? m1 : l1) : (r() < 0.5 ? k : d2)); if (r() < 0.5) b.px(x, (y + 1) % 128, b.get(x, y)); }
  // rebar stubs
  for (const y of [25, 60, 95, 120]) { b.px(1, y, RUST[2]); b.px(2, y, RUST[1]); b.px(3, y + 1, RUST[1]); b.px(0, y, RUST[3]); }
  for (let i = 0; i < 3; i++) crack(w, r, 3 + ((r() * 6) | 0), (r() * 128) | 0, 10, [d1, null], false);
  return b;
}

function under() {
  const b = new Bmp(128, 14), w = wrapper(b), r = rng(41); const [k, d1, d2, m1] = TAN;
  // rows 0..7 solid shadowed concrete, 8..13 ragged with hanging rebar and cable
  const edge = []; let e = 9; for (let x = 0; x < 128; x++) { if (r() < 0.35) e += r() < 0.5 ? -1 : 1; e = Math.max(7, Math.min(11, e)); edge.push(e); }
  for (let i = 0; i < 6; i++) edge[127 - i] = Math.round(edge[127 - i] + (edge[0] - edge[127 - i]) * (6 - i) / 7);
  for (let x = 0; x < 128; x++) for (let y = 0; y <= edge[x]; y++) { const t = y / edge[x]; b.px(x, y, t < 0.25 ? d1 : t < 0.8 ? k : md('100')); }
  for (let x = 0; x < 128; x++) { b.px(x, edge[x], md('000')); if (edge[x] > 8) b.px(x, edge[x] - 1, k); }
  for (let i = 0; i < 30; i++) { const x = (r() * 128) | 0, y = (r() * 5) | 0, n = 2 + ((r() * 5) | 0); w.rectc(x, y, n, 1, r() < 0.5 ? d2 : d1); }
  for (let x = 0; x < 128; x++) if (x % 32 < 2) { for (let y = 0; y < 6; y++) w.pxc(x, y, x % 32 === 0 ? md('100') : d2); }
  // hanging rebar (rust) and a sagging cable
  for (const x0 of [9, 30, 37, 66, 90, 97, 118]) { let x = x0, y = edge[x0]; const n = 13 - y; for (let i = 0; i < n; i++) { y++; if (r() < 0.3) x += r() < 0.5 ? -1 : 1; if (y < 14) w.pxc(x, y, i < 1 ? RUST[2] : RUST[1]); } }
  for (let i = 0; i <= 22; i++) { const x = 44 + i, t = i / 22, y = Math.round(9 + Math.sin(t * Math.PI) * 4); if (y > edge[x] && y < 14) b.px(x, y, md('012')); }
  return b;
}

function interior() {
  const b = new Bmp(128, 128), w = wrapper(b), r = rng(57); const a = md('001'), bb = md('102'), c = md('112'), d = md('213'), e = md('223');
  b.rect(0, 0, 128, 128, bb);
  // wall panels 32 wide x 64 tall, offset per column
  for (let px = 0; px < 4; px++) for (let py = 0; py < 2; py++) { const x = px * 32, y = py * 64 + (px % 2) * 32;
    for (let i = 0; i < 32; i++) { w.px(x + i, y, a); w.px(x + i, y + 1, c); } for (let j = 0; j < 64; j++) { w.px(x, y + j, a); w.px(x + 1, y + j, c); }
    // recessed centre
    for (let j = 8; j < 56; j++) for (let i = 6; i < 27; i++) w.px(x + i, y + j, a); for (let i = 6; i < 27; i++) w.px(x + i, y + 56, c); for (let j = 8; j < 57; j++) w.px(x + 27, y + j, c);
    if ((px + py) % 2 === 0) { for (let j = 12; j < 52; j += 4) { w.rect(x + 9, y + j, 15, 1, bb); } } else { w.rect(x + 14, y + 14, 5, 36, bb); w.rect(x + 15, y + 15, 1, 34, c); }
    w.px(x + 3, y + 4, d); w.px(x + 29, y + 4, d); w.px(x + 3, y + 60, d); w.px(x + 29, y + 60, d); }
  // conduit run and a few dead/dim indicator lights
  for (let x = 0; x < 128; x++) { w.px(x, 100, d); w.px(x, 101, c); w.px(x, 102, a); if (x % 32 === 12) { w.rect(x, 99, 2, 5, c); w.px(x, 99, e); } }
  for (const [x, y, on] of [[20, 36, 1], [84, 68, 0], [116, 4, 1], [52, 100, 0]]) { w.rect(x, y, 3, 2, on ? md('033') : a); if (on) w.px(x, y, md('055')); }
  for (let i = 0; i < 6; i++) crack(w, r, (r() * 128) | 0, (r() * 128) | 0, 8 + ((r() * 8) | 0), [a, null], false);
  for (let i = 0; i < 50; i++) { const x = (r() * 128) | 0, y = (r() * 128) | 0; if (w.get(x, y) === bb) w.px(x, y, r() < 0.5 ? c : a); }
  return b;
}

export const TEX = { deck, deck2, fill, fill2, rail, side, under, interior };

export async function build() {
  return [{ custom: async (atlas, { save, path, loadImage, canvas }, contactDir) => {
    const out = {}; for (const [k, f] of Object.entries(TEX)) { out[k] = f(); save(out[k].toCanvas(), path.join('img/sprites/terrain', k + '.png')); }
    atlas.terrain = Object.fromEntries(Object.entries(out).map(([k, b]) => [k, { file: 'terrain/' + k + '.png', w: b.w, h: b.h }]));
    if (!contactDir) return;
    // preview: a mock slice of level over the real backdrop, x3, plus each texture tiled
    const S = 3, VW = 400, VH = 224, c = canvas(VW * S, (VH + 150) * S), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const bg = await loadImage('cosmic-city/assets/mockup_attacked_low.png'); g.drawImage(bg, 0, 0, bg.width, bg.height, 0, 0, VW * S, VW * S * bg.height / bg.width);
    const cv = Object.fromEntries(Object.entries(out).map(([k, b]) => [k, b.toCanvas()]));
    const tile = (im, x, y, w, h) => { g.save(); g.beginPath(); g.rect(x * S, y * S, w * S, h * S); g.clip(); for (let j = y; j < y + h; j += im.height) for (let i = x; i < x + w; i += im.width) g.drawImage(im, i * S, j * S, im.width * S, im.height * S); g.restore(); };
    const flip = im => { const f = canvas(im.width, im.height), fg = f.getContext('2d'); fg.translate(im.width, 0); fg.scale(-1, 1); fg.drawImage(im, 0, 0); return f; };
    // ground block left: deck over fill, with a pit wall on its right side
    tile(cv.fill, 0, 150, 150, 80); tile(cv.deck, 0, 150, 150, 28); tile(flip(cv.side), 136, 178, 14, 60);
    // right block
    tile(cv.fill, 200, 170, 200, 60); tile(cv.deck, 200, 170, 200, 28); tile(cv.side, 200, 198, 14, 40);
    // floating chunk with underside, metal variant
    tile(cv.fill2, 220, 70, 150, 40); tile(cv.deck2, 220, 70, 150, 28); tile(cv.under, 220, 110, 150, 14);
    // rail
    tile(cv.rail, 30, 100, 170, 16);
    // textures tiled 3x
    let x = 4; const y0 = VH + 6;
    g.fillStyle = '#6d4858'; g.fillRect(0, VH * S, c.width, 150 * S);
    tile(cv.interior, 4, y0, 128, 128); tile(cv.fill, 136, y0, 128, 128); tile(cv.fill2, 268, y0, 128, 128);
    save(c, path.join(contactDir, 'terrain.png'));
    const c2 = canvas(192 * 3 * 2, 400), g2 = c2.getContext('2d'); g2.imageSmoothingEnabled = false; g2.fillStyle = '#6d4858'; g2.fillRect(0, 0, c2.width, c2.height);
    let yy = 4; for (const k of ['deck', 'deck2', 'rail', 'under']) { const im = cv[k]; for (let i = 0; i < 3; i++) g2.drawImage(im, i * im.width * 2, yy, im.width * 2, im.height * 2); yy += im.height * 2 + 8; }
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) g2.drawImage(cv.side, 800 + i * 40, 4 + j * 128, 14, 128);
    for (let j = 0; j < 1; j++) for (let i = 0; i < 2; i++) g2.drawImage(cv.side, 950 + i * 60, 4, 28, 256);
    save(c2, path.join(contactDir, 'terrain_strips.png'));
  } }];
}
