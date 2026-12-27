// Pickups, level objects and HUD pieces -> img/sprites/objects.png
import { Bmp, C, R, Sheet, md, rng, step } from './lib.js';
import { TAN, GUN, TEAL, RUST } from './terrain.js';

export const OL = md('001');                              // outline for all foreground objects
export const YEL = R('310 520 740 760 770 775 777');      // bolt: dark -> light
export const STB = R('012 123 234 345 456 567 677');      // blue steel
export const RED = R('200 400 600 700 733 766');
export const CLOAK = R('012 023 034 156 367 577');        // wizard cyan cloak

/** lightning bolt 13x19 centred in a 17x23 canvas */
function boltShape() {
  const b = new Bmp(17, 23); const ox = 2, oy = 2;
  b.poly([[8, 0], [13, 0], [8, 7], [12, 7], [3, 18], [5, 10], [1, 10]].map(([x, y]) => [x + ox, y + oy]), YEL[4]);
  // shading: light upper-left faces, darker lower-right
  const src = b.clone();
  b.each((x, y, c) => { if (!c) return; if (!src.get(x - 1, y) || !src.get(x - 1, y - 1)) return YEL[5]; if (!src.get(x + 1, y) || !src.get(x + 1, y + 1)) return YEL[2]; if (!src.get(x + 2, y)) return YEL[3]; });
  b.px(ox + 9, oy + 1, YEL[6]); b.px(ox + 8, oy + 2, YEL[6]); b.px(ox + 7, oy + 3, YEL[6]); b.px(ox + 4, oy + 8, YEL[6]); b.px(ox + 5, oy + 8, YEL[6]);
  return b;
}
function boltFrames() {
  const base = boltShape(), out = [];
  const widths = [1, 0.72, 0.12, -0.72, -1, -0.72, 0.12, 0.72];
  widths.forEach((sw, i) => { const b = new Bmp(17, 23); const a = Math.abs(sw), cx = 9.5;
    if (a < 0.2) { for (let y = 2; y < 21; y++) { const row = []; for (let x = 0; x < 17; x++) if (base.get(x, y)) row.push(x); if (!row.length) continue; b.px(9, y, YEL[i === 2 ? 5 : 3]); b.px(10, y, YEL[i === 2 ? 3 : 2]); } }
    else b.each((x, y) => { const sx = Math.floor(cx + (x + 0.5 - cx) / sw); const c = base.get(sx, y); if (!c) return; return sw < 0 ? (c === YEL[5] ? YEL[3] : c === YEL[6] ? YEL[4] : c === YEL[2] ? YEL[4] : YEL[3]) : c; });
    b.outline(YEL[0]);
    // travelling glint
    if (i === 0) { b.px(11, 3, C('#fff')); b.px(12, 3, YEL[6]); b.px(11, 2, YEL[6]); b.px(10, 3, YEL[6]); b.px(11, 4, YEL[6]); }
    if (i === 1) { b.px(7, 10, C('#fff')); b.px(8, 10, YEL[6]); b.px(6, 10, YEL[6]); b.px(7, 9, YEL[6]); b.px(7, 11, YEL[6]); }
    if (i === 7) { b.px(6, 17, C('#fff')); b.px(6, 16, YEL[6]); b.px(5, 17, YEL[6]); }
    out.push([b, 9, 11]); });
  return out;
}

// ---------------------------------------------------------------- checkpoint beacon (26 x 62)
function beacon(armDeg, lit, wave) {
  const b = new Bmp(40, 64); const cx = 19; const [k0, k, d1, d2, m1, m2, l1] = GUN;
  // foot: scrap plate, battery box, strapped
  b.rect(cx - 9, 60, 19, 3, d1); b.rect(cx - 9, 60, 19, 1, m1); b.rect(cx - 9, 62, 19, 1, k); b.px(cx - 7, 61, RUST[2]); b.px(cx + 6, 61, RUST[2]);
  b.rect(cx - 6, 51, 10, 9, RUST[1]); b.rect(cx - 6, 51, 10, 1, RUST[3]); b.rect(cx - 6, 51, 1, 9, RUST[2]); b.rect(cx + 3, 52, 1, 8, RUST[0]); b.rect(cx - 6, 55, 10, 2, d1); b.rect(cx - 6, 55, 10, 1, m1);
  b.px(cx - 4, 53, lit ? TEAL[3] : TEAL[0]); b.px(cx - 2, 53, lit ? TEAL[3] : TEAL[0]);
  // brace
  b.line(cx + 4, 58, cx + 1, 46, d1); b.line(cx + 5, 59, cx + 2, 46, k);
  // pole: scrap pipe with tape bands
  for (let y = 14; y < 51; y++) { b.px(cx - 1, y, m2); b.px(cx, y, m1); b.px(cx + 1, y, d1); }
  for (const y of [22, 36]) { b.rect(cx - 2, y, 5, 3, STB[2]); b.rect(cx - 2, y, 5, 1, STB[4]); b.rect(cx - 2, y + 2, 5, 1, STB[1]); }
  b.rect(cx - 1, 29, 3, 2, TAN[5]); b.px(cx + 1, 29, TAN[3]); b.px(cx + 1, 30, TAN[3]);
  // cable from the box up the pole
  for (let y = 31; y < 51; y++) b.px(cx + 2 + ((y % 7) < 2 ? 1 : 0), y, k0);
  // hinge
  const hx = cx, hy = 13; b.rect(hx - 2, hy - 1, 5, 4, d2); b.rect(hx - 2, hy - 1, 5, 1, l1); b.px(hx, hy + 1, k0);
  // arm with lamp
  const a = armDeg * Math.PI / 180, ex = hx + Math.sin(a) * 9, ey = hy - Math.cos(a) * 9;
  b.line(hx, hy, ex, ey, m1, 2); b.line(hx + 1, hy, ex + 1, ey, d1);
  const lx = Math.round(ex), ly = Math.round(ey);
  // flag: raccoon-tail stripes, hangs from just below the lamp
  if (armDeg < 20) { for (let i = 0; i < 10; i++) { const off = Math.round(Math.sin((i + wave * 2.5) * 0.9) * (i / 6)); for (let j = 0; j < 6 - (i > 7 ? i - 7 : 0); j++) { const stripe = ((i + 1) >> 1) & 1; b.px(hx + 3 + i, 5 + j + off, stripe ? md('111') : md('555')); if (j === 0 && !stripe) b.px(hx + 3 + i, 5 + off, md('777')); } } }
  else if (armDeg > 100) { b.rect(lx - 3, ly - 6, 2, 6, md('444')); b.px(lx - 3, ly - 4, md('111')); b.px(lx - 2, ly - 4, md('111')); b.px(lx - 3, ly - 2, md('111')); b.px(lx - 2, ly - 1, md('111')); }
  else { const n = armDeg > 60 ? 4 : 7; for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) b.px(lx - 2 - (armDeg > 60 ? 0 : 0) + i * (armDeg > 60 ? 0 : 0) + (armDeg > 60 ? j * 0 : 0) + (armDeg > 60 ? 0 : i) - (armDeg > 60 ? 0 : 0), ly + 3 + j + (armDeg > 60 ? i : 0), ((i >> 1) & 1) ? md('111') : md('555')); }
  // lamp
  const lampOn = lit;
  b.ellipse(lx, ly, 3, 3, lampOn ? TEAL[3] : STB[1]);
  if (lampOn) { b.ellipse(lx, ly, 2, 2, TEAL[4]); b.px(lx - 1, ly - 1, C('#fff')); b.px(lx, ly - 1, TEAL[5]); b.px(lx - 1, ly, TEAL[5]); }
  else { b.px(lx - 1, ly - 1, STB[3]); b.px(lx, ly - 1, STB[2]); b.px(lx - 1, ly, STB[2]); }
  b.outline(OL);
  if (lampOn) { // glow rays outside the outline
    const rr = 5 + (wave % 2); for (let k2 = 0; k2 < 8; k2++) { const t = k2 * Math.PI / 4 + (wave % 2) * 0.39; const x = Math.round(lx + Math.cos(t) * rr), y = Math.round(ly + Math.sin(t) * rr); if (!b.get(x, y)) b.px(x, y, wave % 2 ? TEAL[3] : TEAL[4]); if (wave === 0 || wave === 2) { const x2 = Math.round(lx + Math.cos(t) * (rr + 2)), y2 = Math.round(ly + Math.sin(t) * (rr + 2)); if (!b.get(x2, y2) && k2 % 2 === 0) b.px(x2, y2, TEAL[2]); } } }
  return [b, cx, 'bottom'];
}

// ---------------------------------------------------------------- spring pad (34 x ~22)
function spring(ext) {
  const b = new Bmp(36, 28), by = 26; const [k0, k, d1, d2, m1, m2, l1, hi] = GUN;
  // base
  b.rect(2, by - 5, 32, 5, d2); b.rect(2, by - 5, 32, 1, m2); b.rect(2, by - 1, 32, 1, k); b.rect(2, by - 5, 1, 5, m1); b.rect(33, by - 5, 1, 5, d1);
  b.rect(1, by - 2, 34, 2, d1); b.rect(1, by - 2, 34, 1, m1);
  for (const x of [6, 28]) { b.rect(x, by - 4, 2, 2, ext ? TEAL[4] : TEAL[2]); }
  b.rect(13, by - 4, 10, 2, k0); for (let i = 0; i < 3; i++) b.px(15 + i * 3, by - 3, ext ? TEAL[5] : TEAL[3]);
  // pistons / coil
  const top = by - 9 - ext;
  for (const x of [10, 24]) for (let y = top + 3; y < by - 5; y++) { b.px(x, y, l1); b.px(x + 1, y, m1); b.px(x + 2, y, d1); }
  for (let y = top + 3; y < by - 5; y++) { const z = (y - top) % 4; b.px(15 + (z < 2 ? z : 4 - z) * 2, y, TEAL[3]); b.px(16 + (z < 2 ? z : 4 - z) * 2, y, TEAL[1]); }
  // pad
  b.rect(4, top, 28, 4, TEAL[2]); b.rect(4, top, 28, 1, ext ? C('#fff') : TEAL[5]); b.rect(4, top + 1, 28, 1, TEAL[3]); b.rect(4, top + 3, 28, 1, TEAL[1]);
  b.rect(3, top + 1, 1, 2, TEAL[3]); b.rect(32, top + 1, 1, 2, TEAL[1]);
  for (let x = 8; x < 30; x += 6) { b.px(x, top + 2, TEAL[0]); b.px(x + 1, top + 2, TEAL[0]); }
  // up arrow hint in the middle of the pad face
  b.px(17, top + 1, C('#fff')); b.px(18, top + 1, C('#fff')); b.rect(16, top + 2, 4, 1, C('#fff'));
  b.outline(OL);
  return [b, 18, 'bottom'];
}

// ---------------------------------------------------------------- booster strip (56 x 10)
function booster(f) {
  const b = new Bmp(58, 12); const [k0, k, d1, d2, m1, m2] = GUN;
  // plate
  b.rect(1, 7, 56, 4, d1); b.rect(1, 7, 56, 1, m2); b.rect(1, 10, 56, 1, k0); b.rect(2, 8, 54, 2, k0);
  b.px(1, 7, d2); b.px(56, 7, d2);
  // running chevrons, inside the plate and as a faint hologram above it
  for (let x = 0; x < 54; x++) { const p = ((x - f * 2) % 8 + 8) % 8;
    if (p < 3) { b.px(2 + x, 8, p === 2 ? TEAL[5] : TEAL[3]); b.px(2 + x, 9, p === 2 ? TEAL[4] : TEAL[2]); } }
  for (let cx = -12 + f * 4; cx < 56; cx += 16) for (let j = 0; j < 5; j++) { const x = cx + (j < 3 ? j : 4 - j) * 2 + 2, y = 1 + j; for (let i = 0; i < 4; i++) { const xx = x + i; if (xx > 2 && xx < 55) b.px(xx, y, i === 3 ? C('#fff') : i === 2 ? TEAL[5] : i === 1 ? TEAL[3] : TEAL[2]); } }
  b.outline(OL, { only: c => c !== TEAL[2] && c !== TEAL[4] && c !== TEAL[5] || false });
  return [b, 29, 12];
}

// ---------------------------------------------------------------- platforms
function hoverPlatform(f) {
  const b = new Bmp(74, 24); const [k0, k, d1, d2, m1, m2, l1, hi] = GUN;
  const ox = 1;
  for (let y = 0; y < 11; y++) { const inset = y < 5 ? 0 : (y - 4) * 2; for (let x = inset; x < 72 - inset; x++) b.px(ox + x, y, y === 0 ? hi : y === 1 ? l1 : y < 4 ? m2 : y === 4 ? d2 : y < 9 ? d1 : k); }
  // teal trim line + panel seams
  for (let x = 2; x < 70; x++) b.px(ox + x, 3, (x % 12) < 9 ? TEAL[3] : k); for (let x = 5; x < 70; x += 12) b.px(ox + x, 3, TEAL[5]);
  for (const x of [18, 36, 54]) { b.px(ox + x, 1, m2); b.px(ox + x, 2, d2); }
  b.rect(ox + 12, 6, 48, 1, d2); for (let x = 16; x < 58; x += 6) b.px(ox + x, 7, m1);
  // thruster pods
  for (const x of [15, 51]) { b.rect(ox + x, 9, 7, 4, d2); b.rect(ox + x, 9, 7, 1, m2); b.rect(ox + x + 6, 10, 1, 3, k); b.rect(ox + x + 1, 13, 5, 1, TEAL[1]);
    const h = f ? 5 : 3; for (let j = 0; j < h; j++) { const w2 = j < 2 ? 5 : j < 4 ? 3 : 1; for (let i = 0; i < w2; i++) b.px(ox + x + 1 + ((5 - w2) >> 1) + i, 14 + j, j === 0 ? C('#fff') : j < 2 ? TEAL[5] : j < 4 ? TEAL[3] : TEAL[2]); } }
  b.px(ox + 36, 11, f ? TEAL[4] : TEAL[2]); b.rect(ox + 34, 10, 5, 1, d2);
  b.outline(OL, { only: c => !TEAL.includes(c) || false });
  b.rect(1, 0, 72, 1, hi);           // keep the walkable line at y = 0 clean
  return [b, 37, 0];
}
function crumble() {
  const b = new Bmp(66, 20), r = rng(77); const [k, d1, d2, m1, m2, l1, l2, hi] = TAN; const ox = 1;
  const edge = []; let e = 13; for (let x = 0; x < 64; x++) { if (r() < 0.4) e += r() < 0.5 ? -1 : 1; e = Math.max(10, Math.min(15, e)); edge.push(x < 2 || x > 61 ? Math.min(e, 11) : e); }
  for (let x = 0; x < 64; x++) for (let y = 0; y <= edge[x]; y++) b.px(ox + x, y, y === 0 ? hi : y === 1 ? l2 : y < 4 ? l1 : y < 8 ? m2 : y < 11 ? m1 : d2);
  for (let i = 0; i < 16; i++) { const x = 2 + ((r() * 58) | 0), y = 3 + ((r() * 6) | 0); b.rect(ox + x, y, 2 + ((r() * 3) | 0), 1, r() < 0.5 ? m1 : l1); }
  // big cracks all the way through
  for (const x0 of [14, 33, 49]) { let x = x0, y = 0; while (y <= edge[Math.min(63, x)]) { b.px(ox + x, y, y < 2 ? m1 : d1); if (y > 1) b.px(ox + x + 1, y, l1); y++; if (r() < 0.45) x += r() < 0.5 ? -1 : 1; } }
  b.px(ox + 21, 4, d2); b.px(ox + 22, 5, d2); b.px(ox + 23, 5, d2); b.px(ox + 42, 3, d2); b.px(ox + 41, 4, d2); b.px(ox + 40, 5, d2); b.px(ox + 40, 6, d2);
  for (const x of [6, 26, 44, 58]) { b.px(ox + x, edge[x] + 1, RUST[2]); b.px(ox + x, edge[x] + 2, RUST[1]); if (x !== 26) b.px(ox + x + 1, edge[x] + 3, RUST[1]); }
  b.outline(OL); b.rect(1, 0, 64, 1, hi); b.px(0, 0, 0); b.px(65, 0, 0);
  return [b, 33, 0];
}
function debris() {
  const [k, d1, d2, m1, m2, l1, l2, hi] = TAN; const shapes = [
    [[1, 3], [6, 0], [11, 2], [10, 9], [4, 11], [0, 8]], [[2, 0], [9, 1], [11, 6], [6, 10], [0, 6]], [[0, 2], [7, 0], [9, 5], [5, 8], [1, 7]], [[3, 0], [8, 2], [7, 7], [2, 8], [0, 4]]];
  return shapes.map(pts => { const b = new Bmp(14, 14); b.poly(pts.map(([x, y]) => [x + 1, y + 1]), m2); const src = b.clone();
    b.each((x, y, c) => { if (!c) return; if (!src.get(x, y - 1) || !src.get(x - 1, y)) return l2; if (!src.get(x + 1, y) || !src.get(x, y + 1)) return m1; if (!src.get(x + 2, y + 1)) return m1; });
    b.px(5, 5, d2); b.px(6, 6, d2); b.outline(OL); return [b, 7, 7]; });
}

// ---------------------------------------------------------------- hazards
function spikes() {
  const b = new Bmp(34, 18); const base = 16; const [k0, k, d1, d2, m1, m2, l1, hi] = GUN;
  // rubble footing
  for (let x = 1; x < 33; x++) { const h = 2 + ((x * 7) % 3 === 0 ? 1 : 0); for (let j = 0; j < h; j++) b.px(x, base - j, j === h - 1 ? TAN[3] : TAN[2]); }
  // steel shards: [baseL, baseR, tipX, tipY]  (lit left face, dark right face, white cutting edge)
  const sh = [[1, 6, 2, 6], [5, 11, 9, 1], [10, 14, 13, 8], [13, 19, 15, 3], [18, 24, 22, 0], [23, 27, 24, 7], [26, 32, 31, 4]];
  for (const [l, r, tx, ty] of sh) { for (let y = ty; y <= base - 2; y++) { const t = (y - ty) / (base - 2 - ty), xl = Math.round(tx + (l - tx) * t), xr = Math.round(tx + (r - tx) * t), xm = Math.round(tx + ((l + r) / 2 - tx) * t);
      for (let x = xl; x <= xr; x++) b.px(x, y, x < xm ? l1 : x === xm ? hi : d2); if (xr > xm + 1) b.px(xr, y, d1); if (xl < xm - 1 && t > 0.5) b.px(xl, y, m2); }
    b.px(tx, ty, hi); }
  // bent rebar
  b.line(12, base - 2, 11, 10, RUST[2]); b.px(10, 9, RUST[3]); b.line(21, base - 2, 20, 8, RUST[1]); b.px(20, 8, RUST[2]); b.px(19, 7, RUST[3]);
  // red warning glints on the edges
  for (const [x, y] of [[9, 2], [22, 1], [15, 4], [31, 5]]) b.px(x, y + 1, RED[4]);
  b.outline(OL);
  return [b, 17, 'bottom'];
}
function emitter() {
  const b = new Bmp(16, 14); const [k0, k, d1, d2, m1, m2, l1] = GUN;
  b.rect(1, 1, 14, 5, d2); b.rect(1, 1, 14, 1, l1); b.rect(1, 5, 14, 1, k); b.rect(1, 1, 1, 5, m2); b.rect(14, 2, 1, 4, d1);
  b.rect(3, 6, 10, 3, d1); b.rect(3, 6, 10, 1, m1); b.rect(5, 9, 6, 2, d2); b.rect(5, 9, 1, 2, m2);
  b.rect(6, 11, 4, 2, RED[3]); b.px(7, 11, RED[5]); b.px(6, 12, RED[2]); b.px(9, 12, RED[2]);
  b.px(3, 3, RED[3]); b.px(12, 3, RED[1]); b.rect(6, 3, 4, 1, k0);
  b.outline(OL, { only: c => !RED.includes(c) || false }); b.px(5, 13, 0); b.px(10, 13, 0); b.px(6, 13, 0); b.px(7, 13, 0); b.px(8, 13, 0); b.px(9, 13, 0);
  return [b, 8, 0];
}
function gateBeam(f) {
  const b = new Bmp(8, 32);
  for (let y = 0; y < 32; y++) { const ph = (y + f * 4) % 8; const wob = ph < 4 ? 0 : 1;
    const row = wob ? [0, RED[1], RED[3], RED[5], C('#fff'), RED[3], RED[1], 0] : [0, RED[1], RED[3], C('#fff'), RED[5], RED[3], RED[1], 0];
    for (let x = 0; x < 8; x++) if (row[x]) b.px(x, y, row[x]);
    if (ph === 0) { b.px(0, y, RED[2]); b.px(7, y, RED[1]); } if (ph === 4) { b.px(7, y, RED[2]); b.px(0, y, RED[1]); } }
  return [b, 4, 0];
}
function crate() {
  const b = new Bmp(30, 30); const O = R('310 520 730 741 752 764');      // Zeatoe orange
  b.rect(1, 1, 28, 28, O[2]); b.rect(1, 1, 28, 1, O[5]); b.rect(1, 2, 28, 1, O[4]); b.rect(1, 1, 1, 28, O[4]); b.rect(28, 2, 1, 27, O[1]); b.rect(1, 28, 28, 1, O[0]); b.rect(2, 27, 26, 1, O[1]);
  // inner panel
  b.rect(5, 5, 20, 20, O[1]); b.rect(6, 6, 19, 19, O[3]); b.rect(6, 6, 18, 18, O[2]);
  for (let i = 0; i < 18; i++) for (let j = 0; j < 18; j++) if ((i + j) % 6 === 0 && i + j > 5) b.px(6 + i, 6 + j, O[1]);
  // navy bands
  b.rect(1, 12, 28, 6, STB[1]); b.rect(1, 12, 28, 1, STB[3]); b.rect(1, 17, 28, 1, STB[0]);
  // red eye disc
  b.ellipse(14.5, 14.5, 5, 5, OL); b.ellipse(14.5, 14.5, 4, 4, RED[2]); b.ball(14.5, 14.5, 4, 4, [RED[1], RED[2], RED[3], RED[3], RED[4]]); b.px(13, 13, RED[5]);
  // corner bolts
  for (const [x, y] of [[3, 3], [26, 3], [3, 26], [26, 26]]) { b.px(x, y, O[5]); b.px(x + 1, y + 1, O[0]); }
  b.outline(OL);
  return [b, 15, 'bottom'];
}

// ---------------------------------------------------------------- HUD
function hudLife(head) {
  const b = new Bmp(head.w + 2, head.h + 2); b.blit(head, 1, 1); b.outline(OL); return [b, (b.w / 2) | 0, b.h - 1];
}
function hudWizard() {
  const P = { K: OL, a: CLOAK[1], b: CLOAK[2], c: CLOAK[3], d: CLOAK[4], e: CLOAK[5], B: '#000000', v: md('102'), y: md('277'), w: '#ffffff' };
  return [Bmp.map([
    '......KKKK......',
    '....KKdeecKK....',
    '...KdeeddccbK...',
    '..KdeddccccbbK..',
    '..KedcKKKKcbbK..',
    '.KddcKBBBBKcbaK.',
    '.KdcKBBBBBBKbaK.',
    '.KdcKByBBByKbaK.',
    '.KdcKBBBBBBKbaK.',
    '.KdccKBBBBvKbaK.',
    '.KdccKBBBvKbbaK.',
    'KddccbKBvKbbbaaK',
    'KdcccbbKKbbbbaaK',
    'KdccbbbbbbbbaaaK',
    '.KKccbbbbbbaaKK.',
    '...KKKKKKKKKK...'], P), 8, 15];
}
function bossbar(back) {
  const b = new Bmp(124, 12); const [k0, k, d1, d2, m1, m2, l1, hi] = GUN;
  if (back) { b.rect(4, 4, 116, 4, md('101')); return [b, 0, 0]; }
  b.rect(1, 1, 122, 10, d2); b.rect(1, 1, 122, 1, l1); b.rect(1, 2, 122, 1, m2); b.rect(1, 9, 122, 1, d1); b.rect(1, 10, 122, 1, k); b.rect(1, 1, 1, 10, m2); b.rect(122, 2, 1, 9, d1);
  b.rect(3, 3, 118, 6, OL);
  // end caps in the wizard's cyan, tick marks at quarters
  b.rect(1, 3, 2, 6, CLOAK[3]); b.rect(1, 3, 2, 1, CLOAK[5]); b.rect(121, 3, 2, 6, CLOAK[2]); b.rect(121, 3, 2, 1, CLOAK[4]);
  for (const x of [33, 62, 91]) { b.px(x, 2, k0); b.px(x, 9, k0); b.px(x, 1, m1); }
  b.outline(OL);
  for (let x = 4; x < 120; x++) for (let y = 4; y < 8; y++) b.d[y * 124 + x] = 0;      // the bar itself: left empty
  return [b, 0, 0];
}

export async function build({ loadImage }) {
  const src = Bmp.from(await loadImage('img/flash-sprite.png'));
  const head = src.crop(27, 34, 27, 22).snapMD(); head.each((x, y, c) => (y > 18 && x > 23) || (y > 19 && x < 4) ? 0 : undefined);
  const sh = new Sheet('objects', 512); sh.scale = 4; sh.maxW = 300;
  const bolts = boltFrames();
  sh.add('bolt.spin', bolts, { fps: 12 });
  sh.add('beacon.off', [beacon(165, false, 0)], { fps: 1 });
  sh.add('beacon.raise', [beacon(120, false, 0), beacon(75, false, 0), beacon(30, false, 0), beacon(0, true, 0)], { fps: 12, loop: false });
  sh.add('beacon.lit', [0, 1, 2, 3].map(i => beacon(0, true, i)), { fps: 8 });
  sh.add('spring.idle', [spring(0)], { fps: 1 });
  sh.add('spring.fire', [spring(9), spring(5), spring(2)], { fps: 14, loop: false });
  sh.add('booster.on', [0, 1, 2, 3].map(booster), { fps: 16, trim: false });
  sh.add('platform.move', [hoverPlatform(0), hoverPlatform(1)], { fps: 10 });
  sh.add('platform.crumble', [crumble()], { fps: 1 });
  sh.add('platform.debris', debris(), { fps: 1, loop: false });
  sh.add('spikes.up', [spikes()], { fps: 1 });
  sh.add('gate.emitter', [emitter()], { fps: 1 });
  sh.add('gate.beam', [gateBeam(0), gateBeam(1)], { fps: 14, trim: false });
  sh.add('crate', [crate()], { fps: 1 });
  // HUD
  const hb = bolts[0][0].clone();
  const he = bolts[0][0].clone(); he.each((x, y, c) => { if (!c) return; return c === YEL[0] ? OL : md('112'); }); { const s = he.clone(); he.each((x, y, c) => { if (c !== md('112')) return; if (s.get(x - 1, y) === OL || s.get(x, y - 1) === OL) return md('223'); }); }
  sh.add('hud.bolt', [[hb, 9, 11]], { fps: 1 });
  sh.add('hud.bolt_empty', [[he, 9, 11]], { fps: 1 });
  sh.add('hud.life', [hudLife(head)], { fps: 1 });
  sh.add('hud.wizard', [hudWizard()], { fps: 1 });
  sh.add('hud.bossbar', [bossbar(false)], { fps: 1, trim: false });
  sh.add('hud.bossbar_back', [bossbar(true)], { fps: 1, trim: false });
  return sh;
}
