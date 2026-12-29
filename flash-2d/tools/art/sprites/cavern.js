// Level 3 "Temporal Cavern": rock textures (img/sprites/terrain/c_*.png), the poison lake, steam, falling stalactites,
// platforms and cave scenery (img/sprites/cavern.png). Colours follow the Issue 34 cover: red-brown rock with long dark cracks,
// olive-brown stalactites (those are the loose ones), a bright green lake. Deeper in, the rock turns plum with veins of blue crystal.
import { Bmp, C, R, Sheet, md, rng } from './lib.js';

const OL = md('001');                                   // outline of gameplay objects (as items.js)
const PO = md('100');                                   // outline of scenery: dark and warm, so that it stays part of the cave
const WH = C('#ffffff');
//                 dark ............................ light
const RB = R('100 200 310 410 521 632 743 764');        // red-brown rock
const DP = R('000 101 212 312 423 534 645 766');        // the deeper, colder rock: plum and maroon
const OV = R('210 321 431 542 653 764');                // olive-brown: every loose stalactite
const PZ = R('030 040 150 260 360 470 573 775');        // poison
const BL = R('012 024 036 147 357 577 777');            // blue crystal
const ST = R('334 445 556 667 777');                    // steam
const BO = R('434 545 667 777');                        // bone: spikes, and only spikes
const CR = R('432 543 654 765 776 777');                // cream (mushroom stalks)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const done = (b, ax = 'center', ay = 'bottom', o = PO) => { b.outline(o); return [b, ax, ay]; };
// ---- helpers shared in spirit with mountain.js (copied, so that each level's art stands alone)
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
function jitter(W, H, nx, ny, r, j = 0.8) { const out = []; for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) out.push([(a + 0.5 + (r() - 0.5) * j + (b % 2) * 0.5) * W / nx, (b + 0.5 + (r() - 0.5) * j) * H / ny]); return out; }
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
function facet(b, pts, [dark, mid, light], { hiTop = true, loBot = true } = {}) {
  const t = new Bmp(b.w, b.h); t.poly(pts, mid);
  t.each((x, y, c) => { if (!c) return; if (hiTop && (!t.get(x, y - 1) || !t.get(x - 1, y))) return light; });
  const s = t.clone(); t.each((x, y, c) => { if (!c) return; if (loBot && (!s.get(x, y + 1) || !s.get(x + 1, y))) return dark; });
  b.blit(t, 0, 0); return b;
}
/** a long crack as on the cover: wanders about one direction, may fork */
function crackLine(w, r, x, y, len, ang, cols, fork = 0.5) {
  let a = ang; for (let i = 0; i < len; i++) { w.px(x, y, cols[0]); if (cols[1] && i % 3 !== 2) w.px(x + 1, y, cols[1]); x += Math.cos(a); y += Math.sin(a); a += (r() - 0.5) * 0.7; a += (ang - a) * 0.25;
    if (fork && i > len * 0.3 && i < len * 0.7 && r() < 0.04) { crackLine(w, r, x, y, len * 0.35, ang + (r() < 0.5 ? -0.7 : 0.7), [cols[0], null], 0); fork = 0; } }
}

// ====================================================================== A. terrain textures
const ROCK = { edge: RB[7], light: RB[6], mid: RB[4], body: RB[3], shade: RB[2], dark: RB[1], crack: RB[0], lit: RB[4], rim: RB[5] };
const DEEP = { edge: DP[7], light: DP[6], mid: DP[4], body: DP[3], shade: DP[2], dark: DP[1], crack: DP[0], lit: DP[4], rim: DP[5] };

/** walkable surface: row 0 is the foot line, pale and unbroken; worn lumps of rock under it, then the fill's tones */
function deckTex(P, seed) {
  const W = 128, b = new Bmp(W, 18), w = wrapper(b), r = rng(seed);
  b.rect(0, 0, W, 18, P.body);
  for (let i = 0; i < 14; i++) { const x = (r() * W) | 0, y = 11 + ((r() * 7) | 0), len = 5 + ((r() * 12) | 0); w.rectc(x, y, len, 1, P.shade); if (r() < 0.5) w.rectc(x + 2, y + 1, len - 3, 1, P.shade); }
  let x = 0; const lum = [];
  while (x < W) { let lw = 9 + ((r() * 15) | 0); if (W - (x + lw) < 9) lw = W - x; lum.push([x, lw, 2.5 + r() * 4]); x += lw; }
  for (const [x0, lw, h] of lum) { for (let i = 0; i < lw; i++) { const u = (i + 0.5 - lw / 2) / (lw / 2), d = Math.round(2 + h * Math.sqrt(Math.max(0, 1 - u * u)));
      for (let y = 2; y <= d; y++) w.pxc(x0 + i, y, y === d ? P.shade : P.mid); w.pxc(x0 + i, d + 1, i > lw * 0.4 ? P.dark : P.shade); }
    // the joint between two lumps runs down as a crack
    let cx = x0; for (let y = 2; y < 6 + ((r() * 6) | 0); y++) { w.pxc(cx, y, y < 4 ? P.shade : P.crack); if (r() < 0.4) cx += r() < 0.5 ? -1 : 1; }
    if (lw > 12) { const hx = x0 + 3 + ((r() * 3) | 0); w.rectc(hx, 3, 3 + ((r() * 3) | 0), 1, P.light); } }
  for (x = 0; x < W; x++) { b.px(x, 0, P.edge); b.px(x, 1, P.light); }
  for (let i = 0; i < 7; i++) { const tx = (r() * W) | 0; w.rectc(tx, 1, 3 + ((r() * 5) | 0), 1, P.edge); }
  for (let i = 0; i < 5; i++) { const tx = (r() * W) | 0, ty = 8 + ((r() * 5) | 0); w.pxc(tx, ty, P.crack); w.pxc(tx + 1, ty, P.crack); w.pxc(tx + 2, ty + 1, P.crack); }
  return b;
}
/** solid rock: big calm facets, long dark cracks as on the cover. veins = thin veins of blue crystal (the deeper rock) */
function fillTex(P, seed, veins) {
  const W = 128, H = 128, b = new Bmp(W, H), w = wrapper(b), r = rng(seed);
  const sites = jitter(W, H, 3, 4, r, 0.9), cm = cellMap(W, H, sites, 1, 1.15), tone = sites.map(() => r());
  const seam = (a, c) => ((Math.min(a, c) * 31 + Math.max(a, c) * 17) % 10) < 6;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = cm.id[y * W + x], rt = cm.at(x + 1, y), dn = cm.at(x, y + 1), o = rt !== i ? rt : dn !== i ? dn : -1; b.d[y * W + x] = C(o >= 0 && seam(i, o) ? P.dark : tone[i] > 0.42 ? P.body : P.shade); }
  for (let k = 0; k < 26; k++) { const x = (r() * W) | 0, y = (r() * H) | 0, len = 3 + ((r() * 7) | 0), from = w.get(x, y); if (from !== P.body && from !== P.shade && from !== P.lit) continue; for (let i = 0; i < len; i++) w.on(x + i, y, from, from === P.lit ? P.body : from === P.body ? P.shade : P.dark); }
  for (const [x0, y0, len, ang] of [[18, 4, 84, 1.15], [92, 30, 70, 1.9], [56, 90, 58, 1.0]]) crackLine(w, r, x0, y0, len, ang, [P.crack, P.dark]);
  if (veins) for (const [x0, y0, len, ang] of [[30, 20, 34, 0.5], [84, 64, 40, 2.5], [14, 104, 26, 0.9]]) { let x = x0, y = y0, a = ang; for (let i = 0; i < len; i++) { w.px(x, y, i % 7 === 3 ? BL[4] : BL[2]); if (i % 5 < 2) w.px(x, y + 1, BL[1]); if (i % 11 === 5) { w.px(x + 1, y - 1, BL[3]); w.px(x + 2, y - 2, BL[5]); } x += Math.cos(a); y += Math.sin(a); a += (r() - 0.5) * 0.6; a += (ang - a) * 0.2; } }
  return b;
}
/** ceiling edge. Row 6 is the ceiling line: rock above it, short ragged points below (none past row 29), air between */
function roofTex(P, seed) {
  const W = 128, b = new Bmp(W, 30), r = rng(seed), len = new Array(W).fill(0), rel = new Array(W).fill(0); let x = 0;
  while (x < W) { let tw = 5 + ((r() * 9) | 0); if (W - (x + tw) < 5) tw = W - x; const L = r() < 0.22 ? 11 + r() * 11 : 2 + r() * 6, peak = 0.3 + r() * 0.4;
    for (let i = 0; i < tw; i++) { const u = (i + 0.5) / tw, d = u < peak ? u / peak : (1 - u) / (1 - peak); len[x + i] = Math.max(1, Math.round(L * Math.pow(d, 0.8))); rel[x + i] = u - peak; } x += tw; }
  for (x = 0; x < W; x++) { const bot = Math.min(30, 7 + len[x]); for (let y = 0; y < bot; y++) b.px(x, y, y < 2 ? P.body : y < 4 ? ((x * 5 + y * 3) % 11 < 6 ? P.body : P.shade) : y < 7 ? P.shade : rel[x] < -0.05 ? P.body : P.dark);
    b.px(x, bot - 1, P.crack); }
  // each point: a lit left flank, a dark outline where it meets the air
  for (x = 0; x < W; x++) { const bot = Math.min(30, 7 + len[x]), L0 = 7 + len[(x + W - 1) % W], R0 = 7 + len[(x + 1) % W]; for (let y = 7; y < bot - 1; y++) { if (y >= L0 - 1) b.px(x, y, len[x] > 4 ? P.mid : P.body); if (y >= R0 - 1) b.px(x, y, P.crack); } }
  for (let i = 0; i < 9; i++) { const sx = (r() * W) | 0; b.px(sx, 5, P.dark); b.px((sx + 1) % W, 5, P.dark); b.px((sx + 2) % W, 4, P.dark); }
  return b;
}
/** wall edge, rock on the left. Column 8 is the wall line: solid rock left of it, rough bumps up to 13 px out into the air */
function wallTex(P, seed) {
  // the rock face: an irregular stepped profile (up to 13 px out), each step lit on top and along its outer edge, undercut in shadow
  const b = new Bmp(22, 128), r = rng(seed), dep = []; let d = 4, y = 0;
  while (y < 128) { let h = 3 + ((r() * 11) | 0); if (128 - (y + h) < 3) h = 128 - y; const t = r(); d = clamp(t < 0.15 ? 10 + ((r() * 4) | 0) : t < 0.5 ? d + 1 + ((r() * 3) | 0) : d - 2 - ((r() * 4) | 0), 1, 13); for (let j = 0; j < h; j++) dep.push(d); y += h; }
  for (let i = 0; i < 4; i++) dep[127 - i] = Math.round(dep[127 - i] + (dep[0] - dep[127 - i]) * (4 - i) / 5);
  for (y = 0; y < 128; y++) { const n = 8 + dep[y], up = dep[(y + 127) % 128], dn = dep[(y + 1) % 128];
    for (let x = 0; x < n; x++) { let c = x < 5 ? ((x * 3 + y * 7) % 13 < 7 ? P.body : P.shade) : P.body;
      if (x >= 8 + up) c = P.rim;                       // top of a step that juts out further than the one above
      else if (x >= 8 + dn) c = x >= 8 + dn + 1 ? P.dark : P.shade;       // its underside
      if (x === n - 1) c = x >= 8 + dn && dn < dep[y] ? P.dark : P.rim; else if (x === n - 2 && x >= 8 + up) c = P.light;
      b.px(x, y, c); }
    if (dn < dep[y] - 2) for (let x = 8 + dn - 3; x < 8 + dn; x++) if (x > 2) b.px(x, (y + 1) % 128, P.dark); }
  for (let i = 0; i < 10; i++) { const yy = (r() * 128) | 0, x0 = 1 + ((r() * 4) | 0); for (let x = x0; x < x0 + 3; x++) if (b.get(x, yy) === P.body) b.px(x, yy, P.shade); }
  for (let i = 0; i < 4; i++) { let x = 3 + ((r() * 5) | 0), yy = (r() * 128) | 0; for (let k = 0; k < 7; k++) { if (b.get(x, yy % 128)) b.px(x, yy % 128, P.dark); yy++; if (r() < 0.4) x += r() < 0.5 ? -1 : 1; } }
  return b;
}
/** underside of a floating ledge: shadowed rock, a ragged lower edge with small points (the bottom rows are partly transparent) */
function underTex(P, seed) {
  const W = 128, b = new Bmp(W, 12), w = wrapper(b), r = rng(seed), D = [RB[0], P.crack, P.dark, P.shade];
  const edge = []; let e = 7; for (let x = 0; x < W; x++) { if (r() < 0.45) e += r() < 0.5 ? -1 : 1; e = clamp(e, 5, 9); edge.push(e); }
  for (let i = 0; i < 6; i++) edge[W - 1 - i] = Math.round(edge[W - 1 - i] + (edge[0] - edge[W - 1 - i]) * (6 - i) / 7);
  for (const px of [9, 30, 47, 70, 88, 109, 121]) { edge[px] = 11; edge[px - 1] = Math.max(edge[px - 1], 9); edge[px + 1] = Math.max(edge[px + 1], 10); }
  for (let x = 0; x < W; x++) for (let y = 0; y <= edge[x]; y++) { const t = y / edge[x]; b.px(x, y, y === edge[x] ? D[0] : t < 0.3 ? D[3] : t < 0.75 ? D[2] : D[1]); }
  for (let i = 0; i < 22; i++) { const x = (r() * W) | 0, y = (r() * 4) | 0, n = 3 + ((r() * 6) | 0); w.rectc(x, y, n, 1, r() < 0.5 ? D[2] : P.body); }
  return b;
}

export const TEX = { c_deck: () => deckTex(ROCK, 11), c_deck2: () => deckTex(DEEP, 12), c_fill: () => fillTex(ROCK, 21, false), c_fill2: () => fillTex(DEEP, 22, true),
  c_roof: () => roofTex(ROCK, 31), c_roof2: () => roofTex(DEEP, 32), c_wall: () => wallTex(ROCK, 41), c_wall2: () => wallTex(DEEP, 42),
  c_under: () => underTex(ROCK, 51), c_under2: () => underTex(DEEP, 52), c_side: () => side([RB[1], RB[2], RB[3], RB[4], RB[5]], 61), c_side2: () => side([DP[1], DP[2], DP[3], DP[4], DP[5]], 62) };

// ====================================================================== B. sprites
/** a tapering point of rock from (cx, y0), dir = 1 hanging, -1 standing. pal = [dark, shade, body, lit] */
function spike(b, cx, y0, W, L, pal, seed, { dir = 1, blunt = 0.85, rings = 6, tip = null, sway = 0.1 } = {}) {
  const r = rng(seed), ph = r() * 6;
  for (let k = 0; k < L; k++) { const t = k / L, hw = (W / 2) * Math.pow(1 - t, blunt) + 0.4 + Math.sin(k * 0.9 + ph) * 0.35 * (1 - t), mid = cx + Math.sin(k * 0.13 + ph) * W * sway * t, y = y0 + dir * k;
    for (let x = Math.floor(mid - hw); x <= Math.ceil(mid + hw); x++) { const u = (x + 0.5 - mid) / Math.max(0.5, hw); if (Math.abs(u) > 1) continue; let c = u < -0.45 ? pal[3] : u < 0.3 ? pal[2] : u < 0.75 ? pal[1] : pal[0];
      if (rings && ((k * 7 + seed) % (rings * 2) < 2) && k > 2 && u > -0.75) c = u < 0.3 ? pal[1] : pal[0];
      if (tip && t > 0.78) c = u < 0.1 ? tip[1] : tip[0];
      b.px(x, y, c); } }
  return b;
}
const ZIG = [0, 1, 0, -1, 0, 1, 1, 0];
/** loose stalactite, olive-brown, cracked at the root. part 0 = all of it, 1 = the stub that stays on the ceiling */
function stal(W, L, seed, part) {
  const b = new Bmp(W + 8, L + 8), cx = (W + 8) >> 1, pal = [OV[0], OV[1], OV[2], OV[3]], rt = 4, cy = rt + Math.round(W * 0.28) + 2;
  spike(b, cx, rt, W, L, pal, seed, { tip: [OV[0], OV[1]] });
  for (let y = 0; y < rt; y++) for (let x = cx - (W >> 1) - 1; x <= cx + (W >> 1) + 1; x++) b.px(x, y, x < cx - W * 0.2 ? OV[3] : x < cx + W * 0.15 ? OV[2] : OV[1]);
  b.px(cx - (W >> 1) - 2, 0, OV[2]); b.px(cx + (W >> 1) + 2, 0, OV[1]); b.px(cx - (W >> 1) - 2, 1, OV[2]);
  // light catches the left flank; the crack that will let it go
  for (let y = rt + 2; y < rt + L * 0.6; y++) { let x = 0; while (x < b.w && !b.get(x, y)) x++; if (b.get(x, y) && y % 5) b.px(x, y, OV[4]); }
  for (let x = 0; x < b.w; x++) { const yy = cy + ZIG[x % 8]; if (b.get(x, yy)) { b.px(x, yy, md('100')); if (b.get(x, yy + 1) && x % 3) b.px(x, yy + 1, OV[4]); } }
  if (part === 1) b.each((x, y, c) => (c && y >= cy + ZIG[x % 8] ? 0 : undefined));
  b.outline(OL);
  return [b, cx, rt];
}
/** the giant one that drops into a lake: flat broken top to stand on, 68 wide, about 110 long */
function pillar() {
  const b = new Bmp(70, 114), cx = 35, pal = [OV[0], OV[1], OV[2], OV[3]];
  spike(b, cx, 0, 66, 111, pal, 7, { blunt: 1.05, rings: 5, tip: [OV[0], OV[1]], sway: 0.02 });
  for (let y = 0; y < 9; y++) for (let x = 1; x <= 68; x++) { const e = Math.min(x - 1, 68 - x); if (y > 5 && e < y - 5) continue; b.px(x, y, y === 0 ? OV[5] : y === 1 ? OV[4] : x < 22 ? OV[3] : x < 46 ? OV[2] : OV[1]); }
  // the broken top: chips out of the edge below the walk line, cracks running down from it
  for (const [x0, len, s] of [[16, 26, 1], [40, 34, -1], [54, 18, 1], [28, 14, -1]]) { let x = x0; for (let y = 2; y < 2 + len; y++) { if (b.get(x, y)) b.px(x, y, OV[0]); if (b.get(x + 1, y) && y % 3) b.px(x + 1, y, OV[4]); if ((y * 7 + x0) % 5 < 2) x += s; } }
  for (let y = 6; y < 80; y++) { let x = 0; while (x < 70 && !b.get(x, y)) x++; if (b.get(x, y) && y % 6) b.px(x, y, OV[4]); }
  for (const [x, y, n] of [[8, 3, 4], [30, 2, 6], [50, 3, 5], [60, 2, 3]]) for (let i = 0; i < n; i++) b.px(x + i, y, OV[1]);
  b.outline(OL); for (let x = 1; x <= 68; x++) b.px(x, 0, OV[5]);
  return [b, cx, 0];
}
/** fixed hazard: spikes of bare bone with blood-red points. Nothing else in the cave has these colours, so they never pass for scenery */
function spikesUp() {
  const b = new Bmp(34, 26), base = 24, pal = [BO[0], BO[1], BO[2], BO[3]];
  for (let x = 1; x <= 32; x++) { const h = 2 + ((x * 7) % 3 === 0 ? 1 : 0) + ((x * 5) % 7 === 0 ? 1 : 0); for (let j = 0; j < h; j++) b.px(x, base - j, j === h - 1 ? BO[2] : BO[0]); }
  for (const [cx, h, w2, s] of [[4, 11, 6, 1], [28, 13, 6, 2], [16, 15, 7, 3], [10, 22, 7, 4], [22, 19, 7, 5]]) spike(b, cx + 1, base - 1, w2, h, pal, s, { dir: -1, blunt: 1.15, rings: 0, tip: [BO[2], BO[3]] });
  for (const [cx, h] of [[4, 11], [28, 13], [16, 15], [10, 22], [22, 19]]) for (let j = 0; j < Math.round(h * 0.42); j++) for (let x = cx - 4; x <= cx + 6; x++) if (b.get(x, base - 1 - h + j) && !b.get(x, base - 1 - h - 30)) b.px(x, base - 1 - h + j, b.get(x - 1, base - 1 - h + j) ? md('601') : md('723'));
  for (const [x, y] of [[11, base - 22], [23, base - 19], [17, base - 15], [5, base - 11], [29, base - 13]]) { b.px(x, y, md('745')); b.px(x, y + 1, md('723')); }
  b.outline(OL);
  return [b, 17, 'bottom'];
}
/** a blue crystal shard: a long diamond, one facet lit. pal = [dark, shade, body, lit, glint] */
function shard(b, x0, y0, ang, len, w2, pal) {
  const ca = Math.cos(ang), sa = Math.sin(ang), T = [x0 + ca * len, y0 + sa * len], m = [x0 + ca * len * 0.38, y0 + sa * len * 0.38], px = -sa * w2 / 2, py = ca * w2 / 2;
  const A = [m[0] + px, m[1] + py], Bq = [m[0] - px, m[1] - py], aLit = px * -0.6 + py * -0.7 > 0;
  b.poly([[x0, y0], A, T], aLit ? pal[3] : pal[1]); b.poly([[x0, y0], Bq, T], aLit ? pal[1] : pal[3]); b.line(x0, y0, T[0], T[1], pal[2]);
  const L = aLit ? A : Bq; b.line(L[0], L[1], T[0], T[1], pal[4]); b.px(T[0], T[1], pal[4]);
}
/** the crystal Flash dashes at: a floating cluster. g = growth 0..1, f = glow frame */
function crystal(f, g = 1) {
  const b = new Bmp(30, 34), cx = 14, cy = 20, hot = f % 2 === 1, P = hot ? [BL[2], BL[3], BL[4], BL[5], BL[6]] : [BL[1], BL[2], BL[3], BL[5], BL[6]];
  // a cluster grown from one point: one tall shard, two leaning out, short ones below
  for (const [a, len, w2] of [[2.5, 7, 6], [0.55, 8, 6], [1.57, 8, 7], [-2.75, 9, 6], [-0.3, 10, 6], [-2.1, 13, 7], [-0.95, 15, 7], [-1.5, 19, 9]]) shard(b, cx, cy, a, Math.max(2, len * g), Math.max(2, w2 * g), P);
  b.outline(hot ? BL[1] : BL[0]);
  if (g >= 1) { const sp = [[cx + 1, cy - 19], [cx + 9, cy - 12], [cx - 7, cy - 11], [cx + 8, cy + 4]][f % 4]; b.px(sp[0], sp[1], WH); b.pxOff(sp[0] - 1, sp[1], BL[5]); b.pxOff(sp[0] + 1, sp[1], BL[5]); b.pxOff(sp[0], sp[1] - 1, BL[5]); b.pxOff(sp[0], sp[1] + 1, BL[5]); }
  return [b, cx, cy - 4];
}
function crystalBits() { return [[0.4, 9, 5], [2.0, 7, 4], [-1.0, 8, 5], [3.0, 6, 4]].map(([a, len, w2]) => { const b = new Bmp(14, 14); shard(b, 7 - Math.cos(a) * len / 2, 7 - Math.sin(a) * len / 2, a, len, w2, [BL[1], BL[2], BL[3], BL[5], BL[6]]); b.outline(BL[0]); return [b, 7, 7]; }); }
function crystalDecor(big, hang) {
  const b = new Bmp(big ? 34 : 20, big ? 40 : 20), gy = hang ? 2 : b.h - 2, cx = b.w >> 1, s = big ? 1 : 0.5, d = hang ? 1 : -1, P = [BL[0], BL[0], BL[1], BL[2], BL[3]];
  for (const [dx, a, len, w2] of [[-9, -2.0, 16, 7], [8, -1.15, 18, 7], [-3, -1.7, 30, 10], [4, -1.4, 22, 8], [-12, -2.5, 9, 5], [12, -0.7, 10, 5]]) shard(b, cx + dx * s, gy, hang ? -a : a, len * s + 3, w2 * s + 2, P);
  if (!hang) for (let x = cx - Math.round(14 * s) - 1; x <= cx + Math.round(14 * s) + 1; x++) { b.px(x, gy, RB[2]); if (x % 3) b.px(x, gy - 1, RB[3]); } else for (let x = cx - Math.round(13 * s); x <= cx + Math.round(13 * s); x++) { b.px(x, 0, RB[3]); b.px(x, 1, RB[2]); if (x % 3) b.px(x, 2, RB[2]); }
  b.outline(PO);
  return [b, cx, hang ? 'top' : 'bottom'];
}

// ---------------------------------------------------------------- poison
const PO_G = PZ[0];
/** lake surface, seen slightly from above. Row 3 is the level of the liquid. 6-frame loop, tiles sideways */
function poisonTop(f) {
  const W = 64, b = new Bmp(W, 14), ph = f * Math.PI / 3, m = v => ((Math.round(v) % W) + W) % W;
  for (let x = 0; x < W; x++) for (let y = 3; y < 14; y++) b.px(x, y, y === 3 ? PZ[6] : y === 4 ? PZ[5] : y < 8 ? PZ[4] : y < 11 ? PZ[3] : PZ[2]);
  // the rim swells a little as the ripples pass
  for (let x = 0; x < W; x++) { const s = Math.sin(x / W * Math.PI * 4 + ph); if (s > 0.55) b.px(x, 2, PZ[6]); if (s > 0.2) b.px(x, 3, PZ[7]); if (s < -0.5) { b.px(x, 3, PZ[5]); b.px(x, 4, PZ[4]); } }
  // ripple lines: light above, dark below, swaying
  for (const [x, y, len, p, c] of [[4, 5, 11, 0, PZ[6]], [30, 6, 14, 2, PZ[5]], [50, 5, 8, 4, PZ[6]], [14, 8, 16, 1, PZ[4]], [42, 9, 12, 3, PZ[4]], [0, 10, 9, 5, PZ[2]], [24, 11, 13, 2.5, PZ[2]], [54, 12, 8, 0.5, PZ[1]], [8, 12, 7, 3.5, PZ[1]], [36, 7, 6, 5, PZ[2]]]) { const sx = x + Math.round(2.5 * Math.sin(ph + p)), l2 = len + Math.round(1.5 * Math.sin(ph * 2 + p)); for (let i = 0; i < l2; i++) b.px(m(sx + i), y, c); if (y > 6 && l2 > 8) for (let i = 2; i < l2 - 3; i++) b.px(m(sx + i + 2), y + 1, c === PZ[4] ? PZ[4] : c); }
  return [b, 0, 3];
}
/** the body of the lake: darker, calm. Tiles both ways */
function poisonBody(f) {
  const W = 64, H = 32, b = new Bmp(W, H), w = wrapper(b), r = rng(5);
  b.rect(0, 0, W, H, PZ[2]);
  for (let i = 0; i < 12; i++) { const x = ((r() * W) | 0) + f * 2, y = (r() * H) | 0, rx = 5 + r() * 9, ry = 1 + r() * 1.6, c = i % 4 === 0 ? PZ[3] : PZ[1]; for (let j = -Math.ceil(ry); j <= ry; j++) { const hw = rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)); for (let k = -hw; k <= hw; k++) w.px(x + k, y + j, c); } }
  for (const [x, y] of [[10, 6], [40, 20], [54, 10], [24, 28]]) { w.px(x + f, y - f, PZ[4]); w.px(x + f + 1, y - f, PZ[3]); }
  return [b, 0, 0];
}
function poisonBubble(f) {
  const b = new Bmp(14, 12), cx = 7, by = 10, rr = [1.6, 2.6, 3.6][f];
  if (f < 3) { b.ellipse(cx, by - rr + 0.5, rr, rr, PZ[5]); b.px(cx - Math.round(rr * 0.4), by - Math.round(rr * 1.3), PZ[7]); if (f > 0) b.px(cx + Math.round(rr * 0.5), by - Math.round(rr * 0.5), PZ[3]); b.rect(cx - Math.round(rr), by, Math.round(rr) * 2 + 1, 1, PZ[6]); }
  else if (f === 3) { for (const [x, y, c] of [[-4, -4, PZ[6]], [-3, -6, PZ[6]], [0, -7, PZ[7]], [3, -6, PZ[6]], [4, -4, PZ[5]], [-5, -1, PZ[6]], [5, -1, PZ[5]], [-2, 0, PZ[6]], [-1, 0, PZ[6]], [1, 0, PZ[6]], [2, 0, PZ[6]]]) b.px(cx + x, by + y, c); }
  else for (const [x, y, c] of [[-5, -7, PZ[5]], [0, -9, PZ[6]], [5, -7, PZ[5]], [-6, -2, PZ[4]], [6, -2, PZ[4]], [-3, 0, PZ[5]], [3, 0, PZ[5]]]) b.px(cx + x, by + y, c);
  b.outline(PO_G);
  return [b, cx, by + 1];
}
function poisonSplash(f) {
  const b = new Bmp(44, 34), cx = 22, by = 31, g = 1.1;
  // a crown thrown up: a column in the middle, jets arching out to both sides, breaking into drops as they fall back
  const H = [8, 17, 21, 15, 6, 0][f], hw = [3.4, 3, 2.4, 2, 1.4, 0][f];
  for (let k = 0; k < H; k++) { const q = k / H, w2 = hw * (1 - q * q) + 0.5; for (let x = Math.floor(cx - w2); x <= Math.ceil(cx + w2 - 1); x++) b.px(x, by - k, x < cx - w2 * 0.3 ? PZ[6] : x < cx + w2 * 0.4 ? PZ[5] : PZ[3]); }
  for (const [vx, vy, th] of [[-1.5, 6.4, 2], [1.4, 6.6, 2], [-2.6, 4.9, 1.6], [2.7, 4.7, 1.6]]) { const t0 = Math.max(0, (f - 2) * 2.4), t1 = (f + 1) * 2;
    for (let t = t0; t <= t1; t += 0.15) { const x = cx + Math.sign(vx) * 2 + vx * t, y = by - (vy * t - 0.5 * g * t * t); if (y > by) continue; const broken = f > 2 && Math.floor(t * 1.4) % 2 === 0; if (broken) continue; const rr = th * (f > 3 ? 0.6 : 0.5 + 0.5 * (t - t0) / Math.max(1, t1 - t0)); b.ellipse(x, y, rr, rr, PZ[5]); b.px(Math.round(x - 0.5), Math.round(y - rr * 0.5), PZ[6]); } }
  // where it hit: a spreading rim
  const rw = 4 + f * 2.8; for (let x = Math.round(cx - rw); x <= cx + rw; x++) { const e = Math.min(x - (cx - rw), cx + rw - x); b.px(x, by + 1, e < 2 ? PZ[5] : PZ[6]); if (e > 1 && f < 4) b.px(x, by, PZ[6]); }
  b.outline(PO_G);
  return [b, cx, by + 2];
}
/** rings spreading on the surface, as on the cover */
function ring(f) {
  const b = new Bmp(48, 11), cx = 24, cy = 5;
  // inked rings as on the cover: dark on the far and near arcs, a glint riding the near one
  const one = (rx, strong, gaps) => { if (rx < 2.5) return; const ry = Math.max(1, rx * 0.18); let lx = 1e9, ly = 1e9; for (let a = 0; a < 6.283; a += 0.03) { const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry); if (x === lx && y === ly) continue; lx = x; ly = y; if (gaps && ((x >> 1) % gaps === 0)) continue; b.px(x, y, PZ[strong ? 0 : 1]); if (Math.sin(a) > 0.2 && strong) b.px(x, y - 1, PZ[7]); else if (Math.sin(a) < -0.2 && strong && !b.get(x, y + 1)) b.px(x, y + 1, PZ[5]); } };
  const r0 = 4 + f * 3.5; one(r0, f < 4, f > 3 ? 3 : 0); one(r0 - 7, f < 5, f > 4 ? 3 : 0); if (f < 2) { b.px(cx, cy, PZ[7]); b.px(cx - 1, cy, PZ[6]); b.px(cx + 1, cy, PZ[6]); }
  return [b, cx, cy];
}
function drip(f) {
  const b = new Bmp(10, 16), cx = 5, L = [2, 4, 7, 10][f], W2 = [1, 1.6, 2.2, 2.2][f];
  for (let k = 0; k < L; k++) { const t = k / Math.max(1, L - 1), w2 = f === 3 ? (t < 0.5 ? 0.7 : W2 * Math.sin((t - 0.5) * 2 * Math.PI * 0.5 + 0.6)) : W2 * (0.5 + 0.5 * t); for (let x = Math.round(cx - w2); x <= Math.round(cx + w2 - 0.4); x++) b.px(x, 1 + k, x < cx ? PZ[6] : PZ[4]); }
  b.px(cx - 1, L - 1, PZ[7]); b.rect(cx - 2, 0, 5, 1, PZ[3]);
  b.outline(PO_G);
  return [b, cx, 1];
}
function drop() { const b = new Bmp(8, 12); for (const [y, x0, x1] of [[1, 3, 3], [2, 3, 3], [3, 3, 4], [4, 2, 4], [5, 2, 5], [6, 2, 5], [7, 2, 5], [8, 3, 4]]) for (let x = x0; x <= x1; x++) b.px(x, y, x < 4 ? PZ[6] : PZ[4]); b.px(3, 5, PZ[7]); b.outline(PO_G); return [b, 4, 6]; }

// ---------------------------------------------------------------- steam
/** the cracked mouth the steam comes from: no light direction, it is turned for walls and ceilings */
function mouth(b, cx, base) {
  for (const [x0, w2, h] of [[-12, 4, 2], [-9, 5, 4], [-5, 3, 5], [3, 3, 5], [5, 5, 4], [9, 4, 2]]) for (let i = 0; i < w2; i++) { const hh = h - (i === 0 || i === w2 - 1 ? 1 : 0); for (let j = 0; j < hh; j++) b.px(cx + x0 + i, base - j, j === hh - 1 ? ST[2] : j === 0 ? md('323') : ST[0]); }      // a pale crust, left by the steam
  for (let x = -2; x <= 2; x++) for (let j = 0; j < 4 - Math.abs(x); j++) b.px(cx + x, base - j, md('000'));
}
function steam(mode, f) {
  const Hd = mode === 2 ? 106 : mode === 3 ? 52 : mode === 1 ? 30 : 12, b = new Bmp(40, Hd), cx = 20, base = Hd - 2, jet = new Bmp(40, Hd), rim = new Bmp(40, Hd);
  mouth(rim, cx, base); rim.outline(OL);
  if (mode === 2) {
    // a hard jet under pressure: it bursts from the crack to full width at once, its edges torn into barbs that race outward,
    // long speed lines in the white, and it ends ragged, not in a soft cloud
    for (let k = 3; k <= 98; k++) { const y = base - k, mL = (k - f * 3 + 180) % 18, mR = (k - f * 3 + 189) % 18, grow = k < 11 ? 2.5 + k * 0.8 : 11.4, endt = k > 82 ? Math.max(0, 1 - Math.pow((k - 82) / 17, 1.6)) : 1;
      const hl = (grow + (mL < 11 ? 4 * mL / 11 : 0)) * endt, hr = (grow + (mR < 11 ? 4 * mR / 11 : 0)) * endt;
      for (let x = 0; x < 40; x++) { const dx = x + 0.5 - cx, d = Math.abs(dx) / Math.max(0.6, dx < 0 ? hl : hr); if (d > 1) continue; let c = d < 0.46 ? ST[4] : d < 0.74 ? ST[3] : d < 0.9 ? ST[2] : ST[1];
        const ix = Math.round(dx); if (k > 6 && d < 0.8 && [-8, -4, 1, 5, 9].includes(ix) && ((k - f * 8 + 240 + ix * 7) % 24) < 13) c = d < 0.46 ? ST[2] : ST[1];
        jet.px(x, y, c); } }
    // torn scraps flying off the end
    for (const [dx, k0, s] of [[-9, 92, 0], [8, 95, 2], [-2, 100, 4], [12, 88, 1]]) { const k = k0 + ((f * 2 + s) % 6), x = cx + dx, y = base - k; if (y > 1) { jet.px(x, y, ST[4]); jet.px(x + 1, y, ST[3]); jet.px(x, y + 1, ST[3]); jet.px(x + 1, y + 1, ST[2]); if (s % 2 === 0) jet.px(x - 1, y + 1, ST[2]); } }
    jet.outline(ST[0]); b.blit(jet);
    // the white-hot root of it, forcing the crack
    for (const [x, k] of [[-4, 3], [4, 3], [-6, 5], [6, 5], [-7, 2], [7, 2]]) b.pxOff(cx + x + (f % 2 && Math.abs(x) > 5 ? Math.sign(x) : 0), base - k, ST[4]); }
  else if (mode === 3) { // about to blow: a thin jet that comes and goes, half as high as the real one, and scraps of steam shaken loose
    const top = [30, 42, 24, 46][f % 4]; for (let k = 3; k <= top; k++) { const hw = (k < 10 ? 1.6 + k * 0.12 : 2.8) * (k > top - 9 ? (top - k + 1) / 9 : 1) + ((k + f * 5) % 7 < 3 ? 0.7 : 0); for (let x = -5; x <= 5; x++) if (Math.abs(x + 0.5) <= hw) jet.px(cx + x, base - k, Math.abs(x + 0.5) < hw * 0.55 ? ST[4] : ST[2]); }
    for (const [dx, k, s] of [[-7, 12, 0], [6, 18, 1], [-6, 27, 2], [7, 34, 3], [-8, 6, 1], [8, 7, 0]]) if ((f + s) % 2 === 0) { jet.px(cx + dx, base - k - f, ST[4]); jet.px(cx + dx + 1, base - k - f, ST[3]); jet.px(cx + dx, base - k - f + 1, ST[3]); }
    jet.outline(ST[0]); b.blit(jet); }
  else if (mode === 1) { // spitting: small hard puffs leaving the crack
    for (const [k0, rr, dx] of [[4, 3, 0], [11, 4, -2], [19, 3.4, 2]]) { const k = k0 + f * 2, r2 = rr * (k > 20 ? 0.7 : 1); if (k > 24 || (f < 1 && k0 > 4) || (f < 2 && k0 > 11)) continue; jet.each((x, y) => { const q = Math.hypot(x + 0.5 - cx - dx, y + 0.5 - (base - k)) / r2; if (q > 1) return; return q < 0.6 ? ST[4] : ST[3]; }); }
    for (let k = 3; k < 6 + f; k++) { jet.px(cx - 1, base - k, ST[4]); jet.px(cx, base - k, ST[3]); }
    jet.outline(ST[0]); b.blit(jet); }
  else { b.px(cx - 1 + f, base - 6, ST[3]); b.px(cx - f, base - 8, ST[2]); b.px(cx, base - 5, ST[4]); }
  b.blit(rim);
  return [b, cx, base + 1];
}

// ---------------------------------------------------------------- falling rock, platforms
function stalBits() {
  const shapes = [[[1, 2], [6, 0], [10, 3], [8, 10], [3, 11], [0, 7]], [[2, 0], [8, 1], [10, 6], [5, 9], [0, 5]], [[0, 2], [6, 0], [8, 5], [4, 8], [1, 6]], [[2, 0], [6, 1], [5, 9], [3, 11], [0, 4]]];
  return shapes.map(pts => { const b = new Bmp(14, 14); b.poly(pts.map(([x, y]) => [x + 1, y + 1]), OV[2]); const s = b.clone(); b.each((x, y, c) => { if (!c) return; if (!s.get(x, y - 1) || !s.get(x - 1, y)) return OV[4]; if (!s.get(x + 1, y) || !s.get(x, y + 1)) return OV[1]; }); b.px(5, 5, OV[0]); b.px(6, 6, OV[0]); b.outline(OL); return [b, 7, 7]; });
}
function stalBurst(f) {
  const b = new Bmp(56, 26), cx = 28, by = 24, sp = [4, 9, 14, 19, 23][f], rr = [3, 4, 4.4, 3.6, 2.6][f];
  // dust thrown out along the ground: soft puffs, pale on top, thinning as they roll away. No outline: it is not solid
  for (const [s, k, up] of [[-1, 1, 0], [1, 1, 0], [-1, 0.5, 1], [1, 0.55, 1], [0, 0, 1.6]]) { if (f === 4 && s === 0) continue; const r2 = rr * (k === 1 ? 1 : s === 0 ? 1.1 : 0.85), x = cx + s * sp * k, y = by - r2 * 0.8 - up * (2 + f * 1.6);
    b.each((px, py) => { const q = Math.hypot((px + 0.5 - x) / r2, (py + 0.5 - y) / (r2 * 0.9)); if (q > 1) return; if (f > 1 && ((px * 3 + py * 5 + f) % (f > 2 ? 3 : 5) === 0)) return; return (py + 0.5 - y) / r2 < -0.25 ? OV[5] : (py + 0.5 - y) / r2 > 0.4 ? OV[2] : OV[4]; }); }
  b.despeckle(1);
  for (const [vx, vy] of [[-3, 4], [2.4, 5], [-1.2, 6], [3.6, 3]]) { const t = f + 0.6, x = Math.round(cx + vx * t), y = Math.round(by - (vy * t - 0.8 * t * t)); if (y < by && f < 4) { b.px(x, y, OV[2]); b.px(x + 1, y, OV[1]); b.px(x, y - 1, OV[4]); b.px(x + 1, y - 1, OV[3]); } }
  return [b, cx, by + 1];
}
/** moving platform: a slab of rock gripped by blue crystals that hold it up; they glow */
function platformMove(f) {
  const b = new Bmp(74, 26), ox = 1, dep = []; const CP = f ? [BL[2], BL[3], BL[4], BL[5], BL[6]] : [BL[1], BL[2], BL[3], BL[4], BL[5]];
  for (let x = 0; x < 72; x++) { const u = (x - 35.5) / 36; dep.push(Math.round(5 + 5 * Math.sqrt(1 - u * u) + (x % 9 === 4 ? 1 : 0) - (x % 13 === 7 ? 1 : 0))); }
  const cr = new Bmp(74, 26); for (const [x0, a, len, w2] of [[12, 1.9, 11, 6], [22, 1.4, 14, 7], [36, 1.57, 17, 8], [50, 1.75, 13, 7], [60, 1.25, 10, 6], [30, 1.9, 9, 5], [44, 1.2, 9, 5]]) shard(cr, ox + x0, dep[x0] - 3, a, len, w2, CP);
  cr.outline(f ? BL[1] : BL[0]); b.blit(cr);
  const rk = new Bmp(74, 26); for (let x = 0; x < 72; x++) for (let y = 0; y <= dep[x]; y++) { const k = dep[x] - y; rk.px(ox + x, y, y === 0 ? RB[7] : y === 1 ? RB[6] : k === 0 ? RB[1] : k < 2 ? RB[3] : y < 4 ? RB[5] : RB[4]); }
  for (const x0 of [15, 33, 54]) { let x = x0; for (let y = 3; y < dep[x0] - 1; y++) { rk.px(ox + x, y, RB[2]); if (y % 2) rk.px(ox + x + 1, y, RB[6]); if ((y + x0) % 3 === 0) x += x0 % 2 ? 1 : -1; } }
  for (const [x, y, len] of [[5, 5, 5], [21, 6, 7], [41, 5, 6], [59, 5, 5], [47, 7, 5]]) rk.rect(ox + x, y, len, 1, RB[3]);
  rk.outline(OL); b.blit(rk); b.rect(1, 0, 72, 1, RB[7]);
  if (f) for (const [x, y] of [[37, 24], [23, 20], [51, 19]]) b.pxOff(x, y, BL[5]);
  return [b, 37, 0];
}
function platformCrumble() {
  const b = new Bmp(66, 20), r = rng(77), ox = 1; const edge = []; let e = 12;
  for (let x = 0; x < 64; x++) { if (r() < 0.4) e += r() < 0.5 ? -1 : 1; e = clamp(e, 9, 14); edge.push(x < 2 || x > 61 ? Math.min(e, 10) : e); }
  for (let x = 0; x < 64; x++) for (let y = 0; y <= edge[x]; y++) b.px(ox + x, y, y === 0 ? RB[7] : y === 1 ? RB[6] : y < 5 ? RB[5] : y < 9 ? RB[4] : RB[3]);
  for (let i = 0; i < 10; i++) { const x = 2 + ((r() * 56) | 0), y = 3 + ((r() * 6) | 0); b.rect(ox + x, y, 2 + ((r() * 3) | 0), 1, r() < 0.5 ? RB[4] : RB[6]); }
  for (const x0 of [13, 31, 48]) { let x = x0, y = 0; while (y <= edge[clamp(x, 0, 63)]) { b.px(ox + x, y, y < 1 ? RB[4] : RB[1]); if (y > 1) b.px(ox + x + 1, y, RB[6]); y++; if (r() < 0.45) x += r() < 0.5 ? -1 : 1; } }
  for (const [x, y] of [[20, 4], [21, 5], [22, 5], [41, 3], [40, 4], [39, 5], [39, 6], [56, 6], [57, 7]]) b.px(ox + x, y, RB[1]);
  b.outline(OL); b.rect(1, 0, 64, 1, RB[7]); b.d[0] = 0; b.d[65] = 0;
  return [b, 33, 0];
}
function platformDebris() {
  const shapes = [[[1, 3], [6, 0], [11, 2], [10, 9], [4, 11], [0, 8]], [[2, 0], [9, 1], [11, 6], [6, 10], [0, 6]], [[0, 2], [7, 0], [9, 5], [5, 8], [1, 7]], [[3, 0], [8, 2], [7, 7], [2, 8], [0, 4]]];
  return shapes.map(pts => { const b = new Bmp(14, 14); b.poly(pts.map(([x, y]) => [x + 1, y + 1]), RB[4]); const s = b.clone(); b.each((x, y, c) => { if (!c) return; if (!s.get(x, y - 1) || !s.get(x - 1, y)) return RB[6]; if (!s.get(x + 1, y) || !s.get(x, y + 1)) return RB[3]; }); b.px(5, 5, RB[1]); b.px(6, 6, RB[1]); b.outline(OL); return [b, 7, 7]; });
}
/** a flat slab of pale pumice afloat on the poison */
function raft(f) {
  const b = new Bmp(106, 20), PU = R('433 544 655 766 777');
  for (let x = 0; x < 104; x++) { const e = Math.min(x, 103 - x), d = 12 - (e < 3 ? 3 - e : 0) + ((x * 5) % 11 === 0 ? 1 : 0) - ((x * 3) % 17 === 0 ? 1 : 0), cut = e < 2 ? 2 - e : 0; for (let y = cut; y <= d; y++) b.px(1 + x, y, y === cut ? PU[4] : y === cut + 1 ? PU[3] : y < 7 ? PU[2] : y < d - 1 ? PU[1] : PU[0]); }
  // pores
  for (const [x, y, n] of [[8, 4, 2], [19, 6, 3], [31, 3, 2], [40, 7, 2], [52, 5, 3], [63, 3, 2], [70, 8, 2], [81, 5, 3], [93, 4, 2], [25, 9, 2], [58, 9, 2], [88, 9, 2], [14, 8, 1], [46, 3, 1], [76, 3, 1], [99, 7, 1]]) { b.rect(1 + x, y, n, 1, PU[0]); b.rect(1 + x, y + 1, n, 1, PU[3]); }
  b.outline(OL);
  // the poison laps at its sides
  for (let x = 1; x < 105; x++) { const s = Math.sin(x * 0.5 + f * Math.PI), y = 11 + (s > 0.3 ? 0 : 1); if (b.get(x, y + 3) || true) { for (let j = y; j < 20; j++) if (j >= y) b.px(x, j, j === y ? PZ[6] : j === y + 1 ? PZ[4] : 0); } }
  b.each((x, y, c) => (y > 12 ? 0 : undefined)); for (let x = 2; x <= 104; x++) b.px(x, 0, b.get(x, 0) ? PU[4] : 0);
  return [b, 53, 0];
}
/** spring: a tough cave mushroom, pale cyan so that it is found in the dark. ext = how far the cap has shot up */
function shroomSpring(ext) {
  const TQ = R('012 034 056 077 477 677'), b = new Bmp(36, 32), by = 30, top = by - 12 - ext, cap = new Bmp(36, 32);
  const hw = ext > 6 ? [7, 10, 12, 13, 14, 14, 13] : ext > 3 ? [8, 11, 13, 15, 16, 16, 15] : [10, 13, 15, 16, 17, 17, 16], k = hw[5] / 17;
  for (let y = top + 7; y < by; y++) { const d = by - 1 - y, w2 = d === 0 ? 8 : d === 1 ? 7 : 6, rg = ext > 0 && d > 1 && (y - top) % 3 === 0;
    for (let x = 18 - w2; x <= 17 + w2; x++) b.px(x, y, rg ? (x > 20 ? CR[0] : CR[2]) : x < 18 - w2 + 2 ? CR[5] : x < 20 ? CR[4] : x < 22 ? CR[3] : CR[1]); }
  for (let x = 18 - hw[6] + 3; x <= 17 + hw[6] - 3; x++) b.px(x, top + 7, x % 2 ? CR[2] : CR[1]);
  for (let j = 0; j < 7; j++) for (let x = 18 - hw[j]; x <= 17 + hw[j]; x++) { const u = (x - 17.5) / hw[j]; let c = TQ[3];
    if (j === 0 || (j === 1 && u < 0.3)) c = TQ[4]; if (j === 1 && u > -0.65 && u < -0.2) c = TQ[5]; if (j === 2 && u > -0.8 && u < -0.55) c = TQ[5];
    if (u > 0.6 || j === 6) c = TQ[2]; if ((j === 6 && u > 0.3) || (j >= 4 && u > 0.82)) c = TQ[1]; cap.px(x, top + j, c); }
  // ridges instead of spots: it is leathery
  for (const sx of [-11, -5, 2, 9]) cap.each((x, y, c) => { if (!c || y < top + 2) return; if (x === Math.round(17.5 + sx * k + (y - top - 2) * (sx < 0 ? -0.5 : 0.5))) return TQ[1]; });
  b.blit(cap); b.outline(OL);
  return [b, 18, 'bottom'];
}

// ---------------------------------------------------------------- decoration (dark warm outline, duller than the hazards)
/** stalagmites that are only scenery: rounder and duller than the spikes */
function stag(Wd, Hd, list, seed) {
  const b = new Bmp(Wd, Hd), gy = Hd - 2, pal = [RB[0], RB[1], RB[2], RB[3]];
  for (let x = 2; x < Wd - 2; x++) { const h = 1 + ((x * 7) % 3 === 0 ? 1 : 0); for (let j = 0; j < h; j++) b.px(x, gy - j, RB[2]); }
  list.forEach(([cx, h, w2], i) => { spike(b, cx, gy, w2, h, pal, seed + i, { dir: -1, blunt: 0.62, rings: 5 }); });
  return done(b);
}
function hang(Wd, L, list, seed) {
  const b = new Bmp(Wd, L + 6), pal = [RB[1], RB[2], RB[3], RB[4]];
  for (let x = 1; x < Wd - 1; x++) for (let y = 0; y < 3 + ((x * 5) % 3 === 0 ? 1 : 0); y++) b.px(x, y, y === 0 ? RB[3] : RB[2]);
  list.forEach(([cx, len, w2], i) => { spike(b, cx, 2, w2, len, pal, seed + i, { blunt: 0.8, rings: 6 }); });
  return done(b, 'center', 'top');
}
function rockDecor(big) {
  const Wd = big ? 46 : 22, Hd = big ? 28 : 13, b = new Bmp(Wd, Hd), gy = Hd - 2, s = big ? 1 : 0.46, P = (x, y) => [1 + x * s, gy - y * (big ? 0.92 : 0.4)];
  const A = P(1, 0), B = P(4, 12), Cc = P(13, 23), D = P(27, 25), E = P(38, 15), F = P(42, 0), G = P(12, 10), H = P(25, 14), I = P(33, 6), M = P(20, 24), N = P(18, 12);
  facet(b, [A, B, G, P(10, 0)], [RB[1], RB[3], RB[4]]); facet(b, [P(10, 0), G, N, P(19, 0)], [RB[1], RB[2], RB[3]]); facet(b, [P(19, 0), N, H, I, P(31, 0)], [RB[1], RB[2], RB[3]]); facet(b, [P(31, 0), I, H, E, F], [RB[0], RB[1], RB[2]]);
  facet(b, [B, Cc, M, N, G], [RB[2], RB[4], RB[5]]); facet(b, [M, D, E, H, N], [RB[1], RB[3], RB[4]]);
  if (big) for (const [x, y] of [[8, gy - 5], [9, gy - 4], [9, gy - 3], [26, gy - 8], [27, gy - 7], [27, gy - 6], [28, gy - 5]]) b.px(x, y, RB[1]);
  return done(b);
}
function shrooms(f) {
  const b = new Bmp(26, 18), gy = 16, P = [md('324'), md('435'), md('546'), md('657')];
  const m = (cx, h, w2) => { for (let y = gy - h; y <= gy; y++) { b.px(cx, y, CR[3]); b.px(cx + 1, y, CR[1]); }
    const ch = Math.max(2, Math.round(w2 * 0.8)); for (let j = 0; j < ch; j++) { const half = Math.round(w2 * Math.sqrt(1 - ((ch - 1 - j) / ch) ** 2)); for (let x = cx - half; x <= cx + half; x++) b.px(x, gy - h - ch + j, j === ch - 1 ? P[0] : x < cx - half * 0.3 && j < ch - 2 ? P[3] : x > cx + half * 0.5 ? P[1] : P[2]); }
    b.px(cx - 1, gy - h - ch + 1, f ? WH : md('677')); if (w2 > 3) b.px(cx + 2, gy - h - 2, f ? md('677') : md('477')); };
  m(7, 8, 5); m(17, 5, 4); m(22, 2, 2);
  const o = done(b); if (f) { b.pxOff(7, gy - 15, md('477')); b.pxOff(13, gy - 10, md('256')); b.pxOff(21, gy - 9, md('256')); } else { b.pxOff(3, gy - 12, md('256')); b.pxOff(18, gy - 11, md('477')); }
  return o;
}
function fossil() {
  const b = new Bmp(30, 22), gy = 20;
  facet(b, [[2, gy], [4, gy - 12], [12, gy - 17], [24, gy - 15], [28, gy - 6], [27, gy]], [RB[1], RB[3], RB[4]]);
  // the spiral shell, worn into the face of the slab
  for (let a = 1.2; a < 13.2; a += 0.05) { const rr = 0.3 + a * 0.5, x = Math.round(15 + Math.cos(a) * rr), y = Math.round(gy - 8 + Math.sin(a) * rr * 0.86); b.pxOn(x, y, a > 7 ? OV[4] : OV[3]); }
  for (let k = 0; k < 9; k++) { const a = 7.2 + k * 0.66, r1 = 0.3 + a * 0.5 - 1.6; b.pxOn(Math.round(15 + Math.cos(a) * r1), Math.round(gy - 8 + Math.sin(a) * r1 * 0.86), OV[2]); }
  return done(b);
}
function pebbles() { const b = new Bmp(24, 9), gy = 7; for (const [x, y, rx, ry, P] of [[5, gy - 1, 3.4, 2.2, [RB[1], RB[3], RB[4]]], [12, gy - 2, 4, 2.8, [RB[1], RB[2], RB[3]]], [19, gy - 1, 2.6, 1.8, [OV[0], OV[1], OV[2]]], [9, gy, 1.6, 1.2, [RB[1], RB[3], RB[4]]]]) b.ball(x, y, rx, ry, P); return done(b); }
function moss() { const b = new Bmp(28, 8), gy = 6, P = [md('110'), md('220'), md('331'), md('442')]; for (const [x0, w2, h] of [[1, 7, 2], [6, 9, 4], [13, 6, 3], [17, 9, 4], [23, 4, 2]]) for (let i = 0; i < w2; i++) { const e = Math.min(i, w2 - 1 - i), hh = Math.min(h, e + 1); for (let j = 0; j < hh; j++) b.px(x0 + i, gy - j, j === hh - 1 ? (i < w2 / 2 ? P[3] : P[2]) : j === 0 ? P[0] : P[1]); } return done(b); }
/** a column from floor to ceiling, set behind Flash: dark, narrow at the waist */
function column() {
  const b = new Bmp(44, 152), cx = 22, r = rng(9);
  for (let y = 1; y < 151; y++) { const t = (y - 1) / 149, hw = 6.5 + 13 * Math.pow(Math.abs(2 * t - 1), 1.7) + Math.sin(y * 0.5) * 0.5, mid = cx + Math.sin(y * 0.045 + 1) * 1.6;
    for (let x = Math.floor(mid - hw); x <= Math.ceil(mid + hw); x++) { const u = (x + 0.5 - mid) / hw; if (Math.abs(u) > 1) continue; let c = u < -0.6 ? RB[3] : u < 0.25 ? RB[2] : RB[1]; if ((y * 7) % 19 < 2 && u > -0.7) c = u < 0.25 ? RB[1] : RB[0]; b.px(x, y, c); } }
  for (let i = 0; i < 5; i++) { let x = cx - 6 + ((r() * 12) | 0), y = 8 + ((r() * 120) | 0); for (let k = 0; k < 10 + ((r() * 14) | 0); k++) { b.pxOn(x, y, RB[0]); y++; if (r() < 0.35) x += r() < 0.5 ? -1 : 1; } }
  return done(b);
}
function rootHang() {
  const b = new Bmp(26, 44), P = [md('210'), md('321'), md('432')];
  for (const [x0, len, s, k] of [[5, 26, 0.3, 1], [10, 40, -0.2, 2], [14, 30, 0.5, 2], [19, 36, -0.4, 1], [22, 18, 0.2, 0], [8, 14, -0.6, 0]]) { let x = x0; for (let y = 0; y < len; y++) { x = x0 + Math.sin(y * 0.16 + x0) * 1.6 + s * y * 0.12; b.px(x, y, P[k]); if (k === 2 && y < len * 0.5) b.px(x + 1, y, P[0]); if (y === Math.floor(len * 0.6)) { b.px(x + 1, y + 1, P[1]); b.px(x + 2, y + 2, P[1]); b.px(x + 2, y + 3, P[0]); } } }
  for (let x = 3; x < 24; x++) { b.px(x, 0, RB[3]); if (x % 3) b.px(x, 1, RB[2]); }
  return done(b, 'center', 'top');
}
/** way markers scratched on the rock in pale chalk. dir: 0 right, 1 down, 2 up */
function chalk(dir) {
  const t = new Bmp(30, 20), A = md('765'), B = md('654');
  const stroke = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n), k = (x * 7 + y * 13 + i) % 9; if (k === 0) continue; t.px(x, y, k < 3 ? B : A); if (k % 2) t.px(x, y + 1, k < 5 ? B : A); } };
  stroke(3, 9, 23, 10); stroke(4, 11, 20, 11); stroke(26, 10, 18, 3); stroke(26, 10, 19, 16); stroke(25, 10, 20, 5);
  if (dir === 0) return [t, 15, 10];
  const b = new Bmp(22, 30); for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) { const c = t.get(x, y); if (c) b.px(dir === 1 ? 20 - y : 1 + y, dir === 1 ? x : 29 - x, c); }
  return [b, 11, 15];
}
/** an old miner's lantern left standing on the ground: marks a side path */
function lamp(f) {
  const b = new Bmp(22, 28), cx = 11, gy = 26, BRS = [md('320'), md('531'), md('752')], G = [[md('750'), md('771'), WH], [md('740'), md('760'), md('774')], [md('760'), md('774'), WH]][f];
  b.rect(cx - 4, gy - 1, 9, 2, BRS[1]); b.rect(cx - 4, gy - 1, 9, 1, BRS[2]); b.rect(cx - 3, gy - 3, 7, 2, BRS[0]); b.rect(cx - 3, gy - 3, 2, 2, BRS[1]);
  b.rect(cx - 3, gy - 11, 7, 8, G[0]); b.rect(cx - 2, gy - 10, 5, 6, G[1]); b.rect(cx - 1, gy - 8 - (f === 1 ? 0 : 1), 2, 3 + (f === 1 ? 0 : 1), G[2]); b.px(cx, gy - 10 - (f === 2 ? 1 : 0), G[2]);
  b.rect(cx - 4, gy - 11, 1, 8, BRS[1]); b.rect(cx + 4, gy - 11, 1, 8, BRS[0]); b.rect(cx, gy - 11, 1, 8, f === 1 ? BRS[0] : G[1]);
  b.rect(cx - 4, gy - 13, 9, 2, BRS[1]); b.rect(cx - 4, gy - 13, 9, 1, BRS[2]); b.rect(cx - 2, gy - 15, 5, 2, BRS[0]); b.px(cx - 2, gy - 15, BRS[1]);
  for (const [x, y] of [[-3, -16], [-4, -17], [-4, -18], [-3, -19], [-2, -20], [-1, -20], [0, -20], [1, -20], [2, -20], [3, -19], [4, -18], [4, -17], [3, -16]]) b.px(cx + x, gy + y, BRS[x < 0 ? 1 : 0]);
  b.outline(OL);
  // warm light thrown round it
  const rays = [[-7, -7], [7, -7], [-6, -12], [6, -12], [-8, -2], [8, -2], [0, -23]]; rays.forEach(([x, y], i) => { if ((i + f) % 3 !== 0) b.pxOff(cx + x, gy + y, (i + f) % 2 ? md('742') : md('631')); });
  return [b, cx, 'bottom'];
}

function sprites(sh) {
  const one = (name, f, o = {}) => sh.add('c.' + name, [f], { fps: 1, ...o }), six = [0, 1, 2, 3, 4, 5];
  sh.add('c.poison_top', six.map(poisonTop), { fps: 8, trim: false }); sh.add('c.poison_body', [0, 1].map(poisonBody), { fps: 2, trim: false });
  sh.add('c.poison_bubble', [0, 1, 2, 3, 4].map(poisonBubble), { fps: 10, loop: false }); sh.add('c.poison_splash', six.map(poisonSplash), { fps: 14, loop: false });
  sh.add('c.ring', six.map(ring), { fps: 8, loop: false, trim: false }); sh.add('c.drip', [0, 1, 2, 3].map(drip), { fps: 6, loop: false }); one('drop', drop());
  sh.add('c.steam.idle', [0, 1].map(f => steam(0, f)), { fps: 4 }); sh.add('c.steam.warn', [0, 1, 2, 3].map(f => steam(1, f)), { fps: 12 }); sh.add('c.steam.near', [0, 1, 2, 3].map(f => steam(3, f)), { fps: 15 }); sh.add('c.steam.fire', six.map(f => steam(2, f)), { fps: 14 });
  one('stal', stal(14, 34, 3, 0)); one('stal_stub', stal(14, 34, 3, 1)); one('stal_big', stal(24, 54, 5, 0)); one('stal_big_stub', stal(24, 54, 5, 1));
  sh.add('c.stal_bits', stalBits(), { fps: 1, loop: false }); sh.add('c.stal_burst', [0, 1, 2, 3, 4].map(stalBurst), { fps: 14, loop: false }); one('pillar', pillar());
  sh.add('c.spikes.up', [spikesUp()], { fps: 1 });
  sh.add('c.platform.move', [platformMove(0), platformMove(1)], { fps: 4 }); one('platform.crumble', platformCrumble()); sh.add('c.platform.debris', platformDebris(), { fps: 1, loop: false });
  sh.add('c.raft', [raft(0), raft(1)], { fps: 2, trim: false });
  sh.add('c.spring.idle', [shroomSpring(0)], { fps: 1 }); sh.add('c.spring.fire', [shroomSpring(8), shroomSpring(5), shroomSpring(2)], { fps: 14, loop: false });
  sh.add('c.crystal', [0, 1, 2, 3].map(f => crystal(f)), { fps: 6 }); sh.add('c.crystal_bits', crystalBits(), { fps: 1, loop: false }); sh.add('c.crystal_grow', [0.3, 0.55, 0.8, 1].map((g, i) => crystal(i === 3 ? 1 : 0, g)), { fps: 10, loop: false });
  one('stag_small', stag(16, 16, [[8, 11, 8]], 1)); one('stag_mid', stag(28, 36, [[9, 18, 10], [18, 31, 13]], 4)); one('stag_big', stag(44, 72, [[10, 30, 13], [33, 42, 15], [21, 67, 20]], 8));
  one('rock_small', rockDecor(false)); one('rock_big', rockDecor(true)); sh.add('c.shrooms', [shrooms(0), shrooms(1)], { fps: 2 });
  one('crystal_small', crystalDecor(false, false)); one('crystal_big', crystalDecor(true, false)); one('fossil', fossil()); one('pebbles', pebbles()); one('moss', moss()); one('column', column());
  one('hang_small', hang(16, 14, [[8, 13, 8]], 2)); one('hang_mid', hang(26, 34, [[8, 20, 9], [17, 33, 12]], 6)); one('hang_big', hang(40, 60, [[9, 26, 11], [30, 38, 13], [19, 59, 17]], 9)); one('root', rootHang()); one('hang_crystal', crystalDecor(true, true));
  one('arrow', chalk(0)); one('arrow_down', chalk(1)); one('arrow_up', chalk(2));
  sh.add('c.lamp', [0, 1, 2].map(lamp), { fps: 6 });
}

export async function build() {
  const sh = new Sheet('cavern', 512); sh.scale = 3; sh.maxW = 420; sh.bg = '#482412';
  sprites(sh);
  return [{ custom: async (atlas, { save, path }) => {
    const out = {}; for (const [k, f] of Object.entries(TEX)) { out[k] = f(); save(out[k].toCanvas(), path.join('img/sprites/terrain', k + '.png')); }
    atlas.cavern = Object.fromEntries(Object.entries(out).map(([k, b]) => [k, { file: 'terrain/' + k + '.png', w: b.w, h: b.h }]));
  } }, sh];
}
