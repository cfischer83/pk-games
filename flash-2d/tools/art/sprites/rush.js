// Level 5, Cosmic City fifty years before the war: everything that moves, or that Flash uses or fights -> img/sprites/rush.png.
// The swarm drone (gnat.*) belongs to Zeatoe's family in drones.js: orange hull, blue band, one eye. Everything else is the
// city's own: white metal, pale stone, brass, teal light, cheerful paint (the ramps are the ones of city.js).
// Meaning of colours: red and electric yellow = danger, teal = helps you. Light from the upper left. Everything faces right.
import { Bmp, C, R, Sheet, md, rng } from './lib.js';

const OL = md('001');                                   // the drones' outline
const PO = md('101');                                   // the city's outline: dark plum
const WH = C('#ffffff');
//                 dark ............................ light
const O = R('410 620 730 740 751 764');                 // drone orange (as drones.js)
const NV = R('002 013 024 125 136 247');                // drone navy and band blue
const RED = R('200 400 600 700 733 766');
const YL = md('770'), YL2 = md('774');
const FLAME = [md('700'), md('730'), md('760'), md('774'), WH];
const SN = R('213 324 435 546 655 765 776 777');        // pale stone in the evening sun
const WM = R('113 224 335 446 557 667 777');            // white metal
const BR = R('210 320 431 542 653 764 775');            // brass
const TL = R('011 022 033 055 077 477 677');            // teal light
const GL = R('012 023 034 145 256 367 577');            // glass
const LW = R('420 531 642 753 764 775');                // window light: warm
const CORAL = R('301 512 623 734 745 766');
const TURQ = R('013 024 046 057 267 577');
const CREAM = R('322 433 654 765 776 777');
const GOLD = R('520 740 760 771 774 776');
const HOT = R('402 602 713 724 746 767');               // the barrier's red-pink
const SIL = md('201');                                  // people against the light
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- helpers
/** fill a polygon; fn(x, y, mask) gives each pixel's colour. Returns the mask */
function fillPoly(b, pts, fn) {
  const m = new Bmp(b.w, b.h); m.poly(pts, 1);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (m.d[y * b.w + x]) { const c = typeof fn === 'function' ? fn(x, y, m) : fn; if (c) b.d[y * b.w + x] = C(c); }
  return m;
}
/** flat polygon, lit along its upper-left edges and dark along its lower-right ones (as drones.js) */
function facet(b, pts, [dark, mid, light], { hiTop = true, loBot = true } = {}) {
  const t = new Bmp(b.w, b.h); t.poly(pts, mid);
  t.each((x, y, c) => { if (!c) return; if (hiTop && (!t.get(x, y - 1) || !t.get(x - 1, y))) return light; });
  const s = t.clone(); t.each((x, y, c) => { if (!c) return; if (loBot && (!s.get(x, y + 1) || !s.get(x + 1, y))) return dark; });
  b.blit(t, 0, 0); return b;
}
/** a crackling line of light: white core, coloured halo (the halo never covers what is drawn already) */
function spark(b, pts, core = WH, halo = YL2) {
  const t = new Bmp(b.w, b.h); for (let i = 0; i + 1 < pts.length; i++) t.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], core);
  b.blit(t.clone().outline(halo), 0, 0, { under: true }); b.blit(t, 0, 0);
}
/** a glint: size 0 a dot, 1 a small cross, 2 a star */
function twinkle(b, x, y, size, core = WH, halo = YL2) {
  x = Math.round(x); y = Math.round(y);
  if (size >= 1) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.px(x + dx, y + dy, halo);
  if (size >= 2) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) b.px(x + dx, y + dy, halo);
  if (size >= 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.px(x + dx, y + dy, core);
  b.px(x, y, core);
}
/** take the outline away above a surface Flash stands on: the pale edge is the top row */
const bare = (b, x0, x1, y) => { for (let x = x0; x <= x1; x++) b.d[y * b.w + x] = 0; };
const rot = (pts, a, cx = 0, cy = 0) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };

// ================================================================ the gnat: the smallest of Zeatoe's drones
const EYES = {
  calm: [OL, [TL[2], TL[3], TL[4], TL[4], TL[5]], WH], red: [OL, [RED[2], RED[3], RED[3], RED[4], RED[5]], WH],
  white: [RED[3], [YL, YL2, WH, WH, WH], WH], yellow: [RED[3], [md('730'), YL, YL, YL2, WH], WH],
};
function gnatBody(b, cx, cy, o = {}) {
  const { tilt = 0, rx = 7.4, ry = 6.8, eye = 'calm', er = 2.6, ex = 3, ey = -1.3, wings = [[-0.62, -0.78, 6], [0.45, -0.89, 5]], sting = 2, lights = 0, brow = true } = o;
  const ca = Math.cos(tilt), sa = Math.sin(tilt), T = (x, y) => [cx + x * ca - y * sa, cy + x * sa + y * ca];
  // tail fin
  facet(b, [T(-rx + 2, -3), T(-rx - 3, -5), T(-rx - 2, 1), T(-rx + 2, 2)], [NV[1], NV[3], NV[5]]);
  // two wing blades on a hub
  const [hx, hy] = T(-1.5, -ry + 1.5);
  for (const [dx, dy, len] of wings) { const X = hx + (dx * ca - dy * sa) * len, Y = hy + (dx * sa + dy * ca) * len; b.line(hx, hy + 1, X, Y + 1, md('457')); b.line(hx + 1, hy, X + 1, Y, md('457')); b.line(hx, hy, X, Y, WH); }
  // sting
  { const [x0, y0] = T(rx - 1, 2.2), [x1, y1] = T(rx + sting, 3); b.line(x0, y0, x1, y1, WM[4]); b.line(x0, y0 + 1, x1 - 1, y1 + 1, WM[2]); b.px(x1, y1, WH); }
  // hull
  const h = new Bmp(b.w, b.h); h.ball(cx, cy, rx, ry, [O[0], O[1], O[1], O[2], O[2], O[3], O[3], O[4]], { bias: -0.02 });
  { const [x, y] = T(-rx * 0.45, -ry * 0.62); h.pxOn(Math.round(x), Math.round(y), O[5]); h.pxOn(Math.round(x) + 1, Math.round(y) - 1, O[5]); h.pxOn(Math.round(x) + 2, Math.round(y) - 1, O[5]); }
  // the blue band, lying round the lower half
  h.each((x, y, c) => { if (!c) return; const dx = x - cx, dy = y - cy, u = dx * ca + dy * sa, v = -dx * sa + dy * ca, k = v - 1.2 * Math.sqrt(Math.max(0, 1 - (u / rx) ** 2));
    if (k >= 1.2 && k < 3.4) return k < 1.9 ? NV[4] : k < 2.7 ? NV[3] : NV[1]; });
  for (const u of [-4, 0, 4]) { const [x, y] = T(u, 2.3 + 1.2 * Math.sqrt(Math.max(0, 1 - (u / rx) ** 2))); h.pxOn(Math.round(x), Math.round(y), ((u >> 2) + lights) % 2 ? WH : YL); }
  b.blit(h, 0, 0);
  b.rect(Math.round(hx) - 1, Math.round(hy), 3, 2, NV[2]); b.px(Math.round(hx) - 1, Math.round(hy), NV[4]);
  // the eye
  const [X, Y] = T(ex, ey), [ring, ramp, glint] = EYES[eye];
  b.ellipse(X, Y, er + 1, er + 1, ring); b.ball(X, Y, er, er, ramp); b.px(Math.round(X - er * 0.45), Math.round(Y - er * 0.45), glint);
  if (eye === 'calm') b.px(Math.round(X + er * 0.3), Math.round(Y + er * 0.3), TL[2]);
  // a heavy brow over it
  if (brow) { const p = rot([[-er - 1.6, -er - 0.4], [er * 0.2, -er - 0.9]], tilt + 0.32, 0, 0); b.line(X + p[0][0], Y + p[0][1], X + p[1][0], Y + p[1][1], O[0]); }
  return T;
}
function gnat(mode, f) {
  const b = new Bmp(44, 44), cx = 22, cy = 23;
  if (mode === 'fly') {
    const w = [[[-0.62, -0.78, 6], [0.45, -0.89, 5]], [[-0.9, -0.44, 6], [0.8, -0.6, 5]], [[-0.99, -0.1, 6], [0.97, -0.24, 5]], [[-0.9, -0.44, 6], [0.8, -0.6, 5]]][f];
    gnatBody(b, cx, cy + [0, 0, 1, 1][f], { wings: w, lights: f >> 1 }); b.outline(OL);
  } else if (mode === 'warn') {
    const sh = [0, -1, 0, -1][f], w = f % 2 ? [[-0.99, -0.1, 6], [0.97, -0.24, 5]] : [[-0.62, -0.78, 6], [0.45, -0.89, 5]];
    gnatBody(b, cx - 1 + sh, cy, { tilt: -0.5, eye: ['red', 'white', 'red', 'yellow'][f], er: 3.5, ex: 2.4, ey: -1.2, wings: w, sting: 3, lights: f, brow: false }); b.outline(OL);
    // alarm ticks
    for (const [a, k] of [[-2.75, 0], [-2.05, 1], [-1.35, 0], [-0.65, 1], [0.1, 0]]) { const r0 = 11.5 + ((f + k) % 2) * 2, c = (f + k) % 2 ? RED[3] : YL;
      const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0 * 0.95; b.line(x0, y0, x0 + Math.cos(a) * 2.6, y0 + Math.sin(a) * 2.6, c); b.line(x0 + 1, y0, x0 + 1 + Math.cos(a) * 2.6, y0 + Math.sin(a) * 2.6, c); if ((f + k) % 2 === 0) b.px(x0, y0, WH); }
  } else if (mode === 'dart') {
    gnatBody(b, cx, cy, { rx: 9.6, ry: 4.9, eye: 'red', er: 2.5, ex: 5, ey: -0.6, wings: [[-0.96, -0.28, 8], [-0.99, 0.05, 6]], sting: 4, lights: f }); b.outline(OL);
    // a short hot streak behind
    const len = f ? 11 : 8;
    for (let i = 0; i < len; i++) { const x = cx - 13 - i, c = i < 1 ? WH : i < len * 0.35 ? FLAME[3] : i < len * 0.7 ? FLAME[2] : FLAME[1]; b.pxOff(x, cy, c); if (i < len * 0.55) { b.pxOff(x, cy - 1, i < 2 ? FLAME[3] : FLAME[1]); b.pxOff(x, cy + 1, i < 2 ? FLAME[3] : FLAME[1]); } }
    for (const [d, oy] of [[12, -5], [15, 4], [18, -2]]) { const x = cx - d - f * 3; b.pxOff(x, cy + oy, WH); b.pxOff(x - 1, cy + oy, YL2); b.pxOff(x - 2, cy + oy, FLAME[1]); }
  } else if (mode === 'live') {
    const w = f % 2 ? [[-0.9, -0.44, 6], [0.8, -0.6, 5]] : [[-0.62, -0.78, 6], [0.45, -0.89, 5]];
    gnatBody(b, cx, cy, { eye: f % 2 ? 'white' : 'red', er: 2.8, wings: w, lights: f, brow: false }); b.outline(OL);
    const r = rng(41 + f * 17);
    for (let k = 0; k < 3; k++) { const a0 = f * 0.8 + k * 2.09 + r() * 0.4, pts = [];
      for (let i = 0; i <= 4; i++) { const a = a0 + i * 0.36, d = 11.2 + (i % 2 ? 2 : -0.6) + r() * 1.2; pts.push([cx + Math.cos(a) * d * 1.08, cy - 1 + Math.sin(a) * d]); } spark(b, pts); }
    for (let k = 0; k < 2; k++) { const a = f * 1.7 + k * 3.1 + r(), x = cx + Math.cos(a) * 9.5, y = cy - 1 + Math.sin(a) * 8.5; spark(b, [[x, y], [x + Math.cos(a + 0.5) * 3, y + Math.sin(a + 0.5) * 3], [x + Math.cos(a - 0.2) * 5.5, y + Math.sin(a - 0.2) * 5.5]]); }
    for (let i = 0; i < 4; i++) { const a = r() * 6.283; b.pxOff(cx + Math.cos(a) * 13.5, cy - 1 + Math.sin(a) * 12.5, i % 2 ? WH : YL); }
  }
  return [b, cx, cy];
}
/** the pop: a flash, the two halves of the shell, a spring, bolts, and a puff */
function gnatBurst(f) {
  const b = new Bmp(48, 48), cx = 24, cy = 24, SM = [md('545'), md('656'), md('766'), WH];
  const puff = (x, y, r, k = 0) => { b.ball(x, y, r, r, k ? [SM[1], SM[2], SM[2], SM[3], SM[3]] : [SM[0], SM[1], SM[1], SM[2], SM[3]], { bias: 0.06 }); };
  const shell = (x, y, a) => { const t = new Bmp(48, 48); t.ball(x, y, 4.4, 4.4, [O[0], O[1], O[2], O[3], O[4]]); const ca = Math.cos(a), sa = Math.sin(a);
    t.each((px, py, c) => { if (!c) return; const v = -(px - x) * sa + (py - y) * ca; if (v > 0.5) return 0; if (v > -1) return NV[3]; }); t.outline(OL); b.blit(t, 0, 0); };
  const coil = (x, y, a, n) => { const t = new Bmp(48, 48); let p = [x, y]; const ux = Math.cos(a), uy = Math.sin(a);
    for (let i = 0; i < n; i++) { const s = i % 2 ? 2.5 : -2.5, q = [x + ux * (i + 1) * 2.2 - uy * s, y + uy * (i + 1) * 2.2 + ux * s]; t.line(p[0], p[1], q[0], q[1], i % 2 ? WM[6] : WM[4]); p = q; } t.outline(OL); b.blit(t, 0, 0); };
  const bolt = (x, y) => { x = Math.round(x); y = Math.round(y); b.rect(x - 1, y - 1, 4, 4, OL); b.px(x, y, WM[6]); b.px(x + 1, y, WM[4]); b.px(x, y + 1, WM[4]); b.px(x + 1, y + 1, WM[2]); };
  if (f === 0) {
    b.ellipse(cx, cy, 9, 8, YL); b.ellipse(cx, cy, 7.4, 6.4, YL2); b.ellipse(cx, cy, 5.4, 4.6, WH);
    for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3; b.line(cx + Math.cos(a) * 10, cy + Math.sin(a) * 9, cx + Math.cos(a) * (k % 2 ? 12 : 14), cy + Math.sin(a) * (k % 2 ? 11 : 13), k % 2 ? FLAME[2] : YL2); }
  } else if (f === 1) {
    for (const [a, d, r] of [[0.4, 7, 4.6], [1.9, 7, 4], [3.3, 7.5, 4.6], [4.8, 6.5, 4]]) puff(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 1);
    b.ellipse(cx, cy, 4.5, 4, WH); b.outline(SM[0]);
    shell(cx - 9, cy - 5, -0.6); shell(cx + 9, cy + 3, 2.4); coil(cx - 1, cy - 2, -1.2, 3); bolt(cx + 6, cy - 8); bolt(cx - 6, cy + 8);
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.2; twinkle(b, cx + Math.cos(a) * 13, cy + Math.sin(a) * 12, k % 2, k % 2 ? WH : YL2, FLAME[2]); }
  } else if (f === 2) {
    const t = b; for (const [a, d, r] of [[0.2, 10.5, 4.4], [1.6, 10, 3.6], [2.9, 11, 4.2], [4.3, 10, 3.8], [5.4, 10.5, 3]]) puff(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0);
    t.outline(SM[0]);
    shell(cx - 13, cy - 8, -0.9); shell(cx + 13, cy + 6, 2.7); coil(cx - 2, cy - 5, -1.35, 4); bolt(cx + 9, cy - 12); bolt(cx - 9, cy + 11); bolt(cx + 3, cy + 5);
    b.px(cx, cy, WH); b.px(cx + 1, cy + 1, YL2);
  } else if (f === 3) {
    for (const [a, d, r] of [[0.1, 13.5, 3], [1.5, 13, 2.4], [2.8, 14, 2.8], [4.2, 13, 2.4]]) b.ball(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, r, [SM[0], SM[0], SM[1], SM[2]]);
    shell(cx - 16, cy - 7, -1.3); shell(cx + 16, cy + 11, 3.1); coil(cx - 3, cy - 10, -1.5, 4); bolt(cx + 12, cy - 13); bolt(cx - 11, cy + 15); bolt(cx + 5, cy + 10);
  } else {
    for (const [a, d] of [[0, 16], [1.4, 15], [2.7, 16.5], [4.1, 15]]) { const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; b.px(x, y, SM[1]); b.px(x + 1, y, SM[0]); b.px(x, y - 1, SM[1]); }
    coil(cx - 4, cy - 14, -1.6, 3); bolt(cx + 14, cy - 11); bolt(cx - 12, cy + 19); bolt(cx + 6, cy + 16);
    b.px(cx - 18, cy - 3, O[3]); b.px(cx - 17, cy - 3, O[1]); b.px(cx + 18, cy + 17, O[3]); b.px(cx + 18, cy + 18, O[1]);
  }
  return [b, cx, cy];
}

// ================================================================ flying cars: Flash rides on the roof
/** glass with a streak of evening sky in it */
function glass(b, pts) {
  return fillPoly(b, pts, (x, y, m) => { if (!m.get(x, y - 1)) return GL[4]; if (!m.get(x - 1, y)) return GL[3]; const d = (((x + y * 2) % 23) + 23) % 23;
    if (d < 2) return GL[6]; if (d < 5) return GL[4]; return !m.get(x, y + 1) ? GL[1] : GL[2]; });
}
/** paint with a gloss: light along the top, then bands growing darker to the belly */
const gloss = (P, y0, y1) => (x, y, m) => { if (!m.get(x, y - 1)) return P[5]; if (!m.get(x, y + 1)) return P[0]; const t = (y - y0) / (y1 - y0); let k = t < 0.3 ? 4 : t < 0.6 ? 3 : t < 0.85 ? 2 : 1;
  if (!m.get(x + 1, y) || !m.get(x + 2, y)) k = Math.max(0, k - 1); return P[k]; };
function pod(b, x, y, w) {
  b.rect(x, y, w, 2, WM[3]); b.rect(x, y, w, 1, WM[5]); b.px(x, y, WM[6]); b.rect(x + 1, y + 2, w - 2, 2, WM[1]); b.rect(x + 1, y + 2, w - 2, 1, WM[2]); b.rect(x + 3, y + 3, w - 6, 1, TL[2]);
  b.px(x + 2, y + 1, BR[5]); b.px(x + w - 3, y + 1, BR[3]);
}
function podGlow(b, x, y, w, h) {
  for (let j = 0; j < h; j++) { const ww = Math.max(1, w - 4 - j * 3), x0 = x + ((w - ww) >> 1); for (let i = 0; i < ww; i++) { if (j >= 3 && (i + j) % 2) continue; b.pxOff(x0 + i, y + j, j === 0 ? WH : j === 1 ? TL[5] : j === 2 ? TL[4] : TL[3]); } }
}
function head(b, x, y, c = GL[0]) { b.rect(x - 1, y - 2, 3, 3, c); b.px(x, y - 3, c); b.rect(x - 2, y + 1, 5, 2, c); }
function car(kind, f) {
  const b = new Bmp(108, 36), ox = 7, oy = 1, L = pts => pts.map(([x, y]) => [x + ox, y + oy]), px = (x, y, c) => b.px(x + ox, y + oy, c), rc = (x, y, w, h, c) => b.rect(x + ox, y + oy, w, h, c), has = (x, y) => b.get(x + ox, y + oy);
  const r0 = 13, r1 = 80;                                 // the roof is flat from r0 to r1
  const roof = (c1, c2, c3) => { rc(r0, 0, r1 - r0 + 1, 1, WH); rc(r0, 1, r1 - r0 + 1, 1, c1); rc(r0 + 1, 2, r1 - r0 - 1, 1, c2); if (c3) rc(r0 + 2, 3, r1 - r0 - 3, 1, c3); };
  const seam = (x, y0, y1, c) => { for (let y = y0; y <= y1; y++) if (has(x, y)) px(x, y, typeof c === 'function' ? c(y) : c); };
  let pods;
  if (kind === 'a') {                                    // the coral cruiser: white roof, tail fins, a sweep of chrome
    const P = CORAL; pods = [[13, 17], [64, 17]];
    fillPoly(b, L([[14, 2], [27, 2], [27, 10], [6, 10]]), (x, y, m) => (!m.get(x - 1, y) ? WM[6] : !m.get(x + 1, y) ? WM[4] : WM[5]));
    rc(27, 3, 53, 7, WM[4]);
    glass(b, L([[29, 4], [52, 4], [52, 9], [29, 9]])); glass(b, L([[56, 4], [78, 4], [84, 9], [56, 9]]));
    rc(53, 3, 3, 7, WM[5]); rc(53, 3, 1, 7, WM[6]); rc(55, 3, 1, 7, WM[3]);
    b.line(ox + 79, oy + 3, ox + 86, oy + 10, WM[6]); b.line(ox + 80, oy + 3, ox + 87, oy + 10, WM[4]);
    b.ellipse(ox + 18, oy + 6, 2.7, 2.7, WM[2]); b.ellipse(ox + 18, oy + 6, 1.8, 1.8, GL[3]); px(17, 5, GL[6]); px(19, 7, GL[1]);
    head(b, ox + 66, oy + 7); px(72, 8, GL[0]); px(73, 7, GL[0]); px(73, 6, GL[0]); head(b, ox + 40, oy + 7);
    roof(WM[5], WM[3], WM[2]);
    facet(b, L([[-5, 3], [-2, 3], [15, 10], [2, 13], [-5, 9]]), [P[1], P[3], P[5]]);
    const hull = [[3, 10], [88, 10], [93, 13], [94, 16], [92, 19], [86, 22], [78, 23], [16, 23], [8, 22], [2, 19], [0, 15], [0, 11]];
    fillPoly(b, L(hull), gloss(P, oy + 10, oy + 23));
    for (let x = 16; x < 86; x++) if (x % 23 < 16) px(x, 12, P[5]);                                    // shine along the shoulder
    // the white cove behind the sweep of chrome
    for (let y = 16; y <= 21; y++) { const xe = Math.round(46 - (y - 15) * 2.6); for (let x = 1; x <= xe; x++) if (has(x, y) && has(x, y + 1) && has(x - 1, y) && has(x, y + 2)) px(x, y, y < 18 ? WM[6] : y < 20 ? WM[5] : WM[4]); if (has(xe + 2, y + 1)) { px(xe + 1, y, WH); px(xe + 2, y, P[1]); } }
    for (let x = 1; x <= 92; x++) if (has(x, 15)) { px(x, 14, x < 47 ? WH : WH); px(x, 15, x < 47 ? WM[3] : P[1]); }
    seam(28, 10, 21, y => (y === 14 ? WM[4] : y > 15 ? WM[3] : P[1])); seam(54, 10, 21, y => (y === 14 ? WM[4] : P[1])); rc(31, 12, 3, 1, WM[6]); rc(57, 12, 3, 1, WM[6]); px(33, 13, P[1]); px(59, 13, P[1]);
    b.ellipse(ox - 4, oy + 6, 1.7, 2.4, RED[3]); px(-5, 5, RED[5]); px(-4, 8, RED[1]);                 // tail light in the fin
    b.ellipse(ox + 91, oy + 12, 2.6, 2.6, WM[4]); b.ellipse(ox + 91.5, oy + 12, 1.7, 1.7, YL2); px(91, 11, WH); px(89, 10, WM[6]); px(90, 10, WM[6]);
    for (let y = 16; y <= 18; y++) { px(93, y, y % 2 ? WM[2] : WM[6]); px(92, y, y % 2 ? WM[1] : WM[5]); }
    rc(87, 19, 7, 2, WM[6]); rc(88, 20, 6, 1, WM[3]); rc(-1, 18, 7, 2, WM[6]); rc(-1, 19, 6, 1, WM[3]);
  } else if (kind === 'b') {                             // the turquoise bubble: one long canopy, a white belly, a brass belt
    const P = TURQ; pods = [[13, 19], [62, 19]];
    glass(b, L([[13, 1], [79, 1], [84, 4], [88, 9], [5, 9], [9, 4]]));
    for (const x of [33, 57]) for (let y = 3; y <= 9; y++) { px(x, y, WM[6]); px(x + 1, y, WM[3]); }
    head(b, ox + 72, oy + 6); px(78, 7, GL[0]); px(79, 6, GL[0]); head(b, ox + 46, oy + 6); head(b, ox + 22, oy + 7);
    roof(P[5], P[3]);
    facet(b, L([[-5, 4], [-2, 4], [12, 9], [2, 12], [-4, 9]]), [P[1], P[3], P[5]]);
    const hull = [[6, 9], [83, 9], [89, 11], [93, 14], [94, 17], [91, 20], [85, 22], [76, 23], [16, 23], [7, 22], [2, 20], [0, 17], [0, 13], [2, 11]];
    fillPoly(b, L(hull), (x, y, m) => { const yy = y - oy; if (yy <= 15) return gloss(P, oy + 9, oy + 19)(x, y, m); if (yy === 16) return BR[5]; if (yy === 17) return BR[2];
      if (!m.get(x, y + 1)) return WM[1]; return yy < 20 ? (!m.get(x + 2, y) ? WM[4] : WM[6]) : yy < 22 ? WM[5] : WM[3]; });
    for (let x = 10; x < 82; x++) if (x % 19 < 13) px(x, 11, P[5]);
    for (const x of [18, 32, 46, 60, 74]) { rc(x, 19, 3, 2, TL[4]); px(x, 19, WH); px(x + 2, 20, TL[3]); px(x - 1, 19, WM[3]); px(x - 1, 20, WM[3]); px(x + 3, 19, WM[3]); px(x + 3, 20, WM[3]); }      // porthole lamps
    seam(34, 10, 21, y => (y < 16 ? P[1] : y < 18 ? BR[1] : WM[3])); seam(58, 10, 21, y => (y < 16 ? P[1] : y < 18 ? BR[1] : WM[3])); rc(37, 13, 3, 1, WM[6]); rc(61, 13, 3, 1, WM[6]);
    b.ellipse(ox + 90, oy + 14, 2.7, 2.7, BR[4]); b.ellipse(ox + 90.4, oy + 14, 1.8, 1.8, YL2); px(90, 13, WH); px(88, 12, BR[6]); px(89, 12, BR[6]);
    for (const x of [88, 90, 92]) if (has(x, 19)) px(x, 19, WM[2]);
    b.ellipse(ox - 4, oy + 6.5, 1.6, 2, RED[3]); px(-5, 6, RED[5]); px(-4, 8, RED[1]);
    rc(-3, 15, 4, 4, BR[3]); rc(-3, 15, 4, 1, BR[6]); rc(-3, 18, 4, 1, BR[1]); rc(-3, 16, 1, 2, md('100'));
  } else {                                                // the cream cab: brass below, a chequered band, coach lamps
    const P = CREAM; pods = [[13, 17], [64, 17]];
    fillPoly(b, L([[12, 2], [80, 2], [85, 11], [9, 11]]), (x, y, m) => (!m.get(x - 1, y) ? P[5] : !m.get(x + 1, y) ? P[2] : P[3]));
    for (const w of [[[15, 4], [31, 4], [31, 9], [13, 9]], [[35, 4], [55, 4], [55, 9], [35, 9]], [[59, 4], [78, 4], [82, 9], [59, 9]]]) glass(b, L(w));
    for (const x of [32, 56]) { rc(x, 4, 3, 6, P[3]); rc(x, 4, 1, 6, P[5]); rc(x + 2, 4, 1, 6, P[1]); }
    head(b, ox + 70, oy + 7); px(76, 8, GL[0]); px(77, 7, GL[0]); head(b, ox + 41, oy + 7); head(b, ox + 48, oy + 8); head(b, ox + 22, oy + 7);
    roof(P[4], BR[5], BR[2]);
    const hull = [[3, 11], [83, 11], [88, 12], [92, 15], [94, 18], [92, 21], [86, 23], [10, 23], [4, 21], [1, 18], [1, 13]];
    fillPoly(b, L(hull), (x, y, m) => { const yy = y - oy; if (!m.get(x, y - 1)) return P[5]; if (yy < 15) return !m.get(x + 2, y) ? P[3] : P[4];
      if (yy < 17) return ((x - ox) >> 1) % 2 === (yy - 15) % 2 ? TL[3] : WH; if (yy === 17) return BR[6]; if (!m.get(x, y + 1)) return BR[0]; return yy < 20 ? (!m.get(x + 2, y) ? BR[3] : BR[4]) : yy < 22 ? BR[3] : BR[2]; });
    seam(33, 11, 21, y => (y < 15 ? P[1] : y < 17 ? 0 : BR[1])); seam(57, 11, 21, y => (y < 15 ? P[1] : y < 17 ? 0 : BR[1])); rc(36, 13, 3, 1, BR[5]); rc(60, 13, 3, 1, BR[5]); px(38, 14, P[2]); px(62, 14, P[2]);
    for (const x of [10, 84]) { rc(x, 5, 2, 4, YL2); px(x, 5, WH); px(x, 6, WH); rc(x - 1, 4, 4, 1, BR[5]); rc(x - 1, 9, 4, 1, BR[3]); px(x + 2, 6, BR[4]); px(x - 1, 6, BR[4]); px(x + 2, 7, BR[4]); px(x - 1, 7, BR[4]); }
    rc(90, 14, 3, 3, YL2); px(90, 14, WH); px(91, 15, WH); rc(89, 13, 4, 1, BR[6]); px(89, 14, BR[5]); px(89, 15, BR[4]); px(89, 16, BR[3]);
    rc(88, 20, 6, 2, BR[6]); rc(89, 21, 5, 1, BR[3]);
    b.ellipse(ox - 1, oy + 16, 3.8, 4.6, BR[4]); b.ellipse(ox - 1.4, oy + 15.6, 2.6, 3.4, BR[6]); b.ellipse(ox - 1, oy + 16, 2.2, 3, BR[3]); b.ellipse(ox - 1, oy + 16, 1.2, 2, BR[1]); px(2, 13, RED[3]); px(2, 14, RED[1]);
  }
  for (const [x, w] of pods) pod(b, ox + x, oy + 23, w);
  b.outline(PO); bare(b, ox + r0, ox + r1, 0);
  // what glows, drawn over the outline
  pods.forEach(([x, w], i) => podGlow(b, ox + x, oy + 27, w, (f + i) % 2 ? 5 : 3));
  const hx = 96, hy = kind === 'a' ? 12 : kind === 'b' ? 14 : 15; b.pxOff(ox + hx, oy + hy, f ? WH : YL2); if (f) { b.pxOff(ox + hx + 1, oy + hy, YL2); b.pxOff(ox + hx, oy + hy - 1, YL2); b.pxOff(ox + hx, oy + hy + 1, YL2); }
  return [b, ox + 46, oy];
}

// ================================================================ the tram
const PEOPLE = {
  cat: ['.#.....#.', '.##...##.', '.#######.', '#########', '#########', '#########', '.#######.', '..#####..', '.#######.', '#########', '#########'],
  bear: ['.##...##.', '.#######.', '#########', '#########', '#########', '.#######.', '..#####..', '.#######.', '#########', '#########'],
  hare: ['..#...#..', '..#...#..', '..#...#..', '..##.##..', '.#######.', '.#######.', '.#######.', '..#####..', '.#######.', '#########', '#########'],
  hat: ['...###...', '..#####..', '#########', '..#####..', '..#####..', '..#####..', '...###...', '.#######.', '#########', '#########'],
  kid: ['.#...#.', '.#####.', '#######', '#######', '.#####.', '..###..', '#######'],
  tall: ['..###..', '.#####.', '.#####.', '.#####.', '..###..', '.#####.', '#######', '#######', '#######', '#######', '#######', '#######', '#######', '#######'],
  fox: ['#.....#', '##...##', '#######', '#######', '.#####.', '..###..', '.#####.', '#######', '#######'],
};
function tram(f) {
  const b = new Bmp(326, 68), ox = 3, oy = 1, L = pts => pts.map(([x, y]) => [x + ox, y + oy]), px = (x, y, c) => b.px(x + ox, y + oy, c), rc = (x, y, w, h, c) => b.rect(x + ox, y + oy, w, h, c);
  // undercarriage first: skirt, and the two magnet shoes that grip the rail (the rail lies 54 below the roof, 5 thick)
  rc(12, 51, 296, 3, WM[0]); rc(12, 51, 296, 1, WM[1]);
  for (const x of [40, 232]) {
    rc(x + 8, 50, 32, 4, WM[2]); rc(x + 8, 50, 32, 1, WM[3]);
    rc(x, 53, 48, 9, WM[3]); rc(x, 53, 48, 1, WM[5]); rc(x, 54, 48, 1, WM[4]); rc(x, 60, 48, 1, WM[2]); rc(x, 61, 48, 1, WM[1]); rc(x + 47, 54, 1, 8, WM[1]);
    for (const e of [x, x + 42]) { rc(e, 53, 6, 9, BR[3]); rc(e, 53, 6, 1, BR[6]); rc(e, 54, 1, 7, BR[5]); rc(e + 5, 54, 1, 8, BR[1]); rc(e, 61, 6, 1, BR[1]); rc(e, 56, 6, 3, md('102')); rc(e, 56, 6, 1, PO); }
    for (let i = 0; i < 3; i++) { const lit = (i + f) % 2; rc(x + 12 + i * 9, 56, 6, 3, lit ? TL[4] : TL[3]); rc(x + 12 + i * 9, 56, 6, 1, lit ? WH : TL[5]); rc(x + 12 + i * 9, 58, 6, 1, TL[2]); }
    px(x + 8, 55, WM[6]); px(x + 39, 55, WM[6]); px(x + 8, 59, WM[1]); px(x + 39, 59, WM[1]);
  }
  // the body
  const body = [[5, 3], [308, 3], [315, 9], [319, 24], [319, 42], [316, 48], [311, 51], [8, 51], [3, 48], [0, 42], [0, 13], [2, 7]];
  const bm = fillPoly(b, L(body), (x, y, m) => { const yy = y - oy, xx = x - ox; let c;
    if (yy === 3) c = WM[2]; else if (yy === 4) c = WM[5]; else if (yy === 5) c = BR[5]; else if (yy === 6) c = BR[2]; else if (yy === 7) c = xx % 8 === 3 ? BR[3] : WM[4];
    else if (yy < 11) c = yy === 8 ? WM[6] : WM[5]; else if (yy === 11) c = WM[3]; else if (yy < 34) c = WM[5]; else if (yy === 34) c = WM[6];
    else if (yy === 35) c = TL[5]; else if (yy < 38) c = TL[4]; else if (yy === 38) c = TL[2]; else if (yy === 39) c = WM[6]; else if (yy < 47) c = WM[5];
    else if (yy === 47) c = BR[5]; else if (yy === 48) c = BR[2]; else if (yy === 49) c = WM[4]; else if (yy === 50) c = WM[3]; else c = WM[1];
    if (yy > 7 && yy < 47 && !(yy >= 35 && yy <= 38)) { if (!m.get(x + 1, y) || !m.get(x + 2, y)) c = WM[3]; else if (!m.get(x + 4, y)) c = WM[4]; }
    return c; });
  // running lights in the teal stripe
  for (let x = 4; x < 316; x++) { const p = ((x - f * 4) % 8 + 8) % 8; if (p < 3 && b.get(x + ox, oy + 36) === TL[4]) { px(x, 36, p === 2 ? WH : TL[6]); px(x, 37, TL[5]); } }
  // panel seams and the city's roundel on the lower panel
  for (const x of [57, 96, 134, 172, 210, 241, 281]) for (let y = 40; y < 47; y++) px(x, y, WM[4]);
  for (const x of [115, 191]) { b.ellipse(ox + x, oy + 43, 3, 3, BR[4]); b.ellipse(ox + x, oy + 43, 2, 2, TL[4]); px(x - 1, 42, WH); px(x - 2, 41, BR[6]); }
  // windows: warm light inside, a rail, seats and the people of the city
  const lit = new Bmp(b.w, b.h);
  const win = (x0, y0, x1, y1, pts) => {
    const m = pts ? new Bmp(b.w, b.h).poly(L(pts), 1) : null; const inside = (x, y) => (m ? m.get(x + ox, y + oy) : x >= x0 && x <= x1 && y >= y0 && y <= y1 && !((x === x0 || x === x1) && (y === y0 || y === y1)));
    for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 8; x++) { if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      if (edge) { px(x, y, !inside(x, y - 1) || !inside(x - 1, y) ? WM[1] : WM[2]); continue; }
      const t = (y - y0) / (y1 - y0); px(x, y, t < 0.12 ? LW[5] : t < 0.62 ? LW[4] : t < 0.84 ? LW[3] : LW[2]); lit.px(x + ox, y + oy, 1); } };
  const WIN = [[60, 93], [98, 131], [136, 169], [174, 207], [244, 277]];
  win(6, 13, 23, 33); for (const [a, c] of WIN) win(a, 12, c, 33);
  win(284, 12, 310, 33, [[284, 12], [306, 12], [313, 21], [316, 33], [284, 33]]);
  // doors: teal leaves with tall panes
  for (const x of [30, 214]) {
    rc(x - 1, 9, 26, 41, WM[2]); rc(x, 10, 24, 39, TL[3]); rc(x, 10, 24, 1, TL[5]); rc(x, 10, 1, 39, TL[4]); rc(x + 23, 11, 1, 38, TL[2]); rc(x, 48, 24, 1, TL[1]); rc(x + 11, 10, 2, 39, TL[1]); rc(x + 12, 10, 1, 39, TL[5]);
    win(x + 2, 13, x + 9, 38); win(x + 14, 13, x + 21, 38); rc(x + 9, 30, 1, 3, BR[6]); rc(x + 14, 30, 1, 3, BR[6]); rc(x + 2, 42, 8, 4, TL[2]); rc(x + 14, 42, 8, 4, TL[2]); rc(x + 2, 42, 8, 1, TL[1]); rc(x + 14, 42, 8, 1, TL[1]);
  }
  const inLit = (x, y) => lit.get(x + ox, y + oy);
  const lpx = (x, y, c) => { if (inLit(x, y)) px(x, y, c); };
  for (let x = 0; x < 320; x++) { lpx(x, 16, LW[2]); if (x % 9 === 4) { lpx(x, 17, LW[2]); lpx(x, 18, LW[2]); lpx(x - 1, 19, LW[1]); lpx(x, 19, LW[1]); lpx(x + 1, 19, LW[1]); } }
  for (const [a, c] of WIN) for (let x = a + 3; x < c - 6; x += 11) { for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { if ((i === 0 || i === 7) && j === 0) continue; lpx(x + i, 28 + j, j === 0 ? CORAL[3] : i === 0 ? CORAL[2] : CORAL[1]); } }
  // a streak of sky across the glass
  for (const [a] of [WIN[1], WIN[3]]) for (let y = 13; y < 33; y++) { const x = a + 27 - Math.round((y - 13) * 0.7); lpx(x, y, WH); lpx(x + 1, y, LW[5]); lpx(x + 5, y, LW[5]); }
  for (let y = 14; y < 32; y++) { const x = 311 - Math.round((32 - y) * 0.45); lpx(x - 4, y, LW[5]); lpx(x - 5, y, WH); }
  const who = (name, x, base) => { const rows = PEOPLE[name]; rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') lpx(x + i, base - rows.length + 1 + j, SIL); }); };
  who('cat', 66, 33); who('hat', 81, 33); who('tall', 104, 33); who('kid', 118, 33); who('bear', 141, 33); who('hare', 158, 33); who('fox', 181, 33); who('hat', 195, 33); who('bear', 250, 33); who('kid', 266, 33);
  who('tall', 33, 38); who('fox', 229, 38); who('cat', 293, 33); who('hat', 9, 33);
  // destination board over the cab, brass handle bars, rivets
  rc(288, 6, 18, 4, md('102')); for (let i = 0; i < 7; i++) if (i !== 3) { px(290 + i * 2, 7, TL[5]); if ((i + f) % 3) px(290 + i * 2, 8, TL[4]); }
  // the roof: flat, with a pale edge
  rc(5, 0, 305, 1, WH); rc(4, 1, 308, 1, WM[6]); rc(4, 2, 310, 1, WM[4]); px(4, 1, WM[5]); px(311, 1, WM[4]);
  for (let x = 20; x < 300; x += 40) { px(x, 1, WM[4]); px(x, 2, WM[3]); }
  // lights at the ends
  rc(317, 37, 3, 5, YL2); px(317, 37, WH); px(318, 38, WH); rc(316, 36, 1, 7, BR[5]); rc(317, 36, 3, 1, BR[6]); rc(317, 42, 3, 1, BR[2]);
  rc(0, 37, 2, 5, RED[3]); px(0, 37, RED[5]); px(1, 41, RED[1]); rc(2, 36, 1, 7, BR[3]);
  b.outline(PO); bare(b, ox + 5, ox + 309, 0);
  b.px(ox + 321, oy + 39, f ? WH : YL2); b.px(ox + 322, oy + 39, f ? YL2 : 0); if (f) { b.px(ox + 321, oy + 38, YL2); b.px(ox + 321, oy + 40, YL2); }
  return [b, ox + 160, oy];
}
/** the rail: a white beam with a teal line, and a slim hanger every 64 with a little lamp */
function tramRail() {
  const b = new Bmp(64, 12);
  b.rect(0, 0, 64, 1, WM[6]); b.rect(0, 1, 64, 1, WM[5]); b.rect(0, 2, 64, 1, TL[4]); b.rect(0, 3, 64, 1, WM[3]); b.rect(0, 4, 64, 1, WM[1]); b.rect(0, 5, 64, 1, PO);
  for (let x = 4; x < 64; x += 8) b.px(x, 2, TL[6]); for (const x of [15, 47]) { b.px(x, 1, WM[3]); b.px(x, 3, WM[1]); }
  // hanger
  const x = 29; b.rect(x, 0, 6, 5, BR[3]); b.rect(x, 0, 6, 1, BR[6]); b.rect(x, 1, 1, 4, BR[5]); b.rect(x + 5, 1, 1, 4, BR[1]); b.rect(x - 1, 0, 1, 6, PO); b.rect(x + 6, 0, 1, 6, PO); b.px(x + 2, 2, BR[6]); b.px(x + 3, 2, BR[1]);
  b.rect(x + 1, 5, 4, 2, BR[2]); b.rect(x + 1, 5, 4, 1, BR[4]); b.rect(x, 5, 1, 3, PO); b.rect(x + 5, 5, 1, 3, PO);
  b.rect(x + 2, 7, 2, 2, WM[4]); b.px(x + 2, 7, WM[6]); b.px(x + 1, 7, PO); b.px(x + 4, 7, PO); b.px(x + 1, 8, PO); b.px(x + 4, 8, PO);
  b.rect(x + 1, 9, 4, 2, TL[4]); b.px(x + 1, 9, WH); b.px(x + 4, 10, TL[3]); b.px(x, 9, PO); b.px(x + 5, 9, PO); b.px(x, 10, PO); b.px(x + 5, 10, PO); b.rect(x + 1, 11, 4, 1, PO);
  return [b, 0, 0];
}

// ================================================================ the step of light
function holo(mode, f) {
  const b = new Bmp(78, 18), ox = 3, W = 72, cx = ox + 36, EDGE = md('023');
  const on = mode === 'on' || mode === 'warn' || mode === 'form';
  // the projector: a small brass lamp under the middle
  b.rect(cx - 5, 11, 10, 3, BR[3]); b.rect(cx - 5, 11, 10, 1, BR[6]); b.rect(cx - 5, 12, 1, 2, BR[5]); b.rect(cx + 4, 12, 1, 2, BR[1]); b.rect(cx - 3, 14, 6, 1, BR[2]); b.rect(cx - 1, 15, 2, 1, BR[1]);
  b.rect(cx - 7, 12, 2, 1, BR[4]); b.rect(cx + 5, 12, 2, 1, BR[2]); b.rect(cx - 3, 10, 6, 1, BR[4]); b.px(cx - 3, 10, BR[6]);
  const lamp = mode === 'off' ? TL[1] : mode === 'warn' ? (f % 2 ? YL : md('740')) : TL[5];
  b.rect(cx - 2, 9, 4, 1, mode === 'off' ? TL[2] : mode === 'warn' ? (f % 2 ? WH : YL) : WH); b.px(cx - 1, 12, lamp); b.px(cx, 12, lamp);
  { const t = new Bmp(b.w, b.h); t.blit(b, 0, 0); t.outline(PO); b.blit(t, 0, 0); }
  // the slab: rows 0..5. keep(x) says which columns are there
  const slab = (keep, pale = 0, dy = () => 0) => {
    for (let x = 0; x < W; x++) { if (!keep(x)) continue; const o = dy(x), end = x === 0 || x === W - 1 || !keep(x - 1) || !keep(x + 1), sweep = (((x - f * 18) % 72) + 72) % 72;
      for (let y = 0; y < 6; y++) { let c;
        if (y === 0) c = WH; else if (y === 1) c = TL[6]; else if (y === 2) c = x % 6 === 0 ? TL[6] : TL[4]; else if (y === 3) c = x % 6 === 0 ? TL[5] : TL[3]; else if (y === 4) c = (x + f) % 2 ? TL[3] : TL[2]; else c = (x + f) % 2 ? EDGE : TL[2];
        if (sweep < 6 && y > 0 && y < 5) c = y < 3 || sweep > 1 && sweep < 4 ? WH : TL[6];
        if (end && y > 0) c = y < 4 ? WH : TL[5];
        if (pale && y > 1 && c !== WH) c = pale === 2 ? (y < 4 ? WH : TL[6]) : c === TL[3] ? TL[5] : c === TL[4] ? TL[6] : c;
        b.px(ox + x, y + o, c); }
      if (end) for (let y = 1; y < 6; y++) { const xx = ox + x + (x === 0 || !keep(x - 1) ? -1 : 1); if (!b.get(xx, y + o)) b.px(xx, y + o, EDGE); } }
  };
  const cone = (bright) => { for (let y = 6; y < 9; y++) { const hw = (9 - y) * 3; for (let x = -hw; x < hw; x++) if ((x + y + f) % 2 === 0) b.pxOff(cx + x, y, bright ? TL[6] : TL[4]); } };
  if (mode === 'on') { cone(f % 2); slab(() => true); }
  if (mode === 'off') { for (let x = 0; x < W; x += 3) { b.px(ox + x, 0, TL[3]); b.px(ox + x, 5, TL[2]); } for (const x of [0, W - 1]) { b.px(ox + x, 2, TL[3]); b.px(ox + x, 4, TL[2]); b.px(ox + x, 0, TL[5]); b.px(ox + x, 5, TL[3]); } }
  if (mode === 'warn') {
    const r = rng(9 + f * 5), gaps = []; for (let i = 0; i < (f === 2 ? 2 : 5); i++) gaps.push([2 + Math.floor(r() * 62), 2 + Math.floor(r() * 6)]);
    const keep = x => !gaps.some(([g, n]) => x >= g && x < g + n);
    if (f === 1) { for (let x = 0; x < W; x++) if (keep(x)) { b.px(ox + x, 0, x % 2 ? WH : TL[5]); if (x % 4 < 2) b.px(ox + x, 3, TL[3]); } for (const x of [0, W - 1]) for (let y = 0; y < 6; y++) b.px(ox + x, y, TL[5]); }
    else { if (f !== 3) cone(1); slab(keep, f === 2 ? 1 : 0, x => (f === 3 && x > 24 && x < 50 ? 1 : 0)); }
    for (const [g, n] of gaps) if (f !== 1) { b.pxOff(ox + g + (n >> 1), 7 + (g % 3), TL[5]); b.pxOff(ox + g + 1, 9 + (g % 2), TL[4]); }
  }
  if (mode === 'form') {
    const hw = [8, 24, 36][f]; cone(1); slab(x => Math.abs(x - 35.5) < hw, f === 2 ? 2 : 1);
    if (f < 2) for (const s of [-1, 1]) { const x = cx + s * (hw + 3); twinkle(b, x, 2, 1, WH, TL[5]); b.pxOff(x + s * 4, 1, TL[4]); b.pxOff(x + s * 6, 4, TL[3]); }
  }
  return [b, cx, 0];
}

// ================================================================ the cafe awning: a trampoline
/** d: how far the middle of the cloth has sunk (below zero: it swells upward) */
function awning(d) {
  const b = new Bmp(84, 48), ox = 4, y0 = 13, W = 76, P = CORAL;
  const sag = x => Math.round(d * Math.pow(Math.max(0, Math.sin(Math.PI * (x + 0.5) / W)), 0.85));
  // the arms that hold it off the wall, and their brackets (these do not move)
  for (const s of [0, 1]) { const X = x => ox + (s ? W - 1 - x : x);
    for (let i = 0; i < 9; i++) { b.px(X(2 + i), y0 + 14 + i, s ? BR[3] : BR[5]); b.px(X(3 + i), y0 + 14 + i, BR[4]); b.px(X(4 + i), y0 + 14 + i, s ? BR[5] : BR[2]); }
    const bx = Math.min(X(10), X(14)); b.rect(bx, y0 + 20, 5, 4, BR[3]); b.rect(bx, y0 + 20, 5, 1, BR[6]); b.rect(bx, y0 + 23, 5, 1, BR[1]); b.px(bx + 2, y0 + 22, BR[6]); }
  // the cloth: it slopes toward us, so the stripes spread; then the front bar and a scalloped valance
  for (let x = 0; x < W; x++) { const o = y0 + sag(x), dip = d > 0 ? sag(x) / d : 0, up = d < 0 ? sag(x) / d : 0;
    for (let y = 0; y < 12; y++) { const inset = Math.round((11 - y) * 5 / 11); if (x < inset || x > W - 1 - inset) continue;
      const u = (x + 0.5 - 38) / (38 - inset), s13 = Math.min(12.999, (u + 1) * 6.5), cor = Math.floor(s13) % 2 === 1, last = s13 % 1 > 0.8;
      let c = cor ? (y < 3 ? P[4] : y < 8 ? P[3] : P[2]) : (y < 7 ? WH : y < 10 ? WM[5] : WM[4]);
      if (last && y > 0) c = cor ? P[2] : WM[5];                                                       // a fold between stripes
      if (dip > 0.5 && y > 0 && y < 10) c = cor ? (last ? P[1] : P[2]) : (last ? WM[3] : WM[4]);       // the hollow is in shade
      if (up > 0.5 && y > 0 && y < 5) c = cor ? P[5] : WH;                                             // the swell catches the light
      if (y === 0) c = WH;
      b.px(ox + x, o + y, c); }
    b.px(ox + x, o + 12, BR[6]); b.px(ox + x, o + 13, x > W - 5 ? BR[2] : BR[4]);
    const s13 = x / W * 13, cor = Math.floor(s13) % 2 === 1, sc = [2, 3, 4, 4, 3, 2][Math.floor((s13 % 1) * 6)];
    for (let y = 0; y < sc; y++) b.px(ox + x, o + 14 + y, cor ? (y === 0 ? P[1] : y === sc - 1 ? P[2] : P[3]) : (y === 0 ? WM[3] : y === sc - 1 ? WM[4] : WH)); }
  b.rect(ox - 1, y0 + 11, 1, 4, BR[6]); b.rect(ox + W, y0 + 11, 1, 4, BR[2]); b.px(ox - 1, y0 + 14, BR[3]);
  b.outline(PO); if (d === 0) bare(b, ox + 6, ox + W - 7, y0 - 1);
  return [b, ox + 38, y0];
}

// ================================================================ the ring of light
/** half 0 = the far half (left arc, drawn behind Flash), 1 = the near half (right arc, drawn before him) */
function hoop(half, f) {
  const b = new Bmp(48, 92), cx = 24, cy = 46, A = 14.5, B = 35.5, EDGE = md('023');
  const arc = (r, col, t0, t1) => { for (let t = t0; t <= t1; t += 0.01) b.ellipse(cx + Math.cos(t) * A, cy + Math.sin(t) * B, r, r, typeof col === 'function' ? col(t) : col); };
  if (half === 0) {
    const t0 = Math.PI / 2, t1 = Math.PI * 1.5;
    arc(2.4, EDGE, t0, t1); arc(1.5, TL[3], t0, t1); arc(0.6, TL[4], t0, t1);
    for (let k = 0; k < 6; k++) { const t = t0 + ((k + f / 4) / 6) * Math.PI; b.px(cx + Math.cos(t) * A, cy + Math.sin(t) * B, WH); }
    // arrows of light through the middle
    for (const [oy, ph] of [[-15, 0], [0, 2], [15, 0]]) { const x = cx - 7 + ((f + ph) % 4) * 3, c = (f + ph) % 4 === 3 ? TL[3] : (f + ph) % 4 === 0 ? TL[3] : TL[5];
      for (let j = -3; j <= 3; j++) { b.px(x - Math.abs(j), cy + oy + j, c); b.px(x - Math.abs(j) - 1, cy + oy + j, (f + ph) % 4 === 1 || (f + ph) % 4 === 2 ? TL[4] : TL[2]); } if ((f + ph) % 4 === 1 || (f + ph) % 4 === 2) b.px(x, cy + oy, WH); }
  } else {
    const t0 = -Math.PI / 2, t1 = Math.PI / 2;
    arc(3.5, EDGE, t0, t1); arc(2.6, TL[3], t0, t1); arc(1.7, TL[4], t0, t1); arc(0.8, WH, t0, t1);
    for (let k = 0; k < 6; k++) { const t = t1 - ((k + f / 4) / 6) * Math.PI, x = Math.round(cx + Math.cos(t) * A), y = Math.round(cy + Math.sin(t) * B); b.rect(x - 1, y - 1, 3, 3, WH); b.px(x - 2, y, TL[6]); b.px(x + 2, y, TL[6]); b.px(x, y - 2, TL[6]); b.px(x, y + 2, TL[6]); }
    // brass emitters where the halves meet
    for (const s of [-1, 1]) { const y = Math.round(cy + s * B), t = new Bmp(b.w, b.h); t.rect(cx - 4, y - 2, 9, 5, BR[3]); t.rect(cx - 4, y - 2, 9, 1, BR[6]); t.rect(cx - 4, y - 1, 1, 4, BR[5]); t.rect(cx + 4, y - 1, 1, 4, BR[1]); t.rect(cx - 4, y + 2, 9, 1, BR[1]);
      t.rect(cx - 2, y + s * 3, 5, 1, BR[2]); t.rect(cx - 1, y - 1, 3, 3, f % 2 ? TL[5] : TL[4]); t.px(cx - 1, y - 1, WH); t.outline(PO); b.blit(t, 0, 0); }
  }
  return [b, cx, cy];
}
function hoopFlash(f) {
  const b = new Bmp(84, 112), cx = 34, cy = 56, A = 14.5, B = 35.5;
  const ring = (g, r, col, dash = 0) => { for (let t = 0; t < 6.283; t += 0.008) { if (dash && Math.floor(t * dash) % 2) continue; b.ellipse(cx + Math.cos(t) * (A + g), cy + Math.sin(t) * (B + g * 1.4), r, r, col); } };
  if (f === 0) { ring(0, 4.5, TL[4]); ring(0, 3.4, TL[6]); ring(0, 2.2, WH); for (let k = 0; k < 8; k++) { const t = k * 0.785 + 0.39; twinkle(b, cx + Math.cos(t) * (A + 7), cy + Math.sin(t) * (B + 8), 2, WH, TL[5]); } }
  if (f === 1) { ring(4, 2.6, TL[4]); ring(4, 1.6, WH); ring(-4, 1, TL[5], 5); for (let k = 0; k < 10; k++) { const t = k * 0.628 + 0.2; twinkle(b, cx + Math.cos(t) * (A + 11) + 3, cy + Math.sin(t) * (B + 12), k % 2 ? 2 : 1, WH, TL[5]); } }
  if (f === 2) { ring(9, 1.5, TL[4], 6); ring(9, 0.7, WH, 6); for (let k = 0; k < 10; k++) { const t = k * 0.628 + 0.5; twinkle(b, cx + Math.cos(t) * (A + 15) + 8, cy + Math.sin(t) * (B + 15), k % 3 ? 1 : 2, WH, TL[4]); } }
  if (f === 3) { ring(13, 0.6, TL[4], 9); for (let k = 0; k < 9; k++) { const t = k * 0.698 + 0.8; twinkle(b, cx + Math.cos(t) * (A + 18) + 13, cy + Math.sin(t) * (B + 17), k % 3 ? 0 : 1, WH, TL[4]); } }
  // streaks: the push to the right
  if (f > 0) for (const [oy, len, x0] of [[-22, 10, 6], [-8, 16, 10], [6, 14, 8], [20, 9, 6]]) { const x = cx + x0 + f * 9; for (let i = 0; i < len - f * 2; i++) b.px(x - i, cy + oy, i < 2 ? WH : i < len / 2 ? TL[6] : TL[4]); }
  return [b, cx, cy];
}

// ================================================================ the lock: shoot it
/** open: 0 shut .. 1 sprung. core: 'red' | 'flash' | 'gone' | 'teal' */
function lockBody(b, cx, cy, open, core, pulse = 0) {
  const out = Math.round(open * 3);
  // the rods the clamps ride on, seen when they spring back
  if (out > 0) for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) for (let i = 8; i < 10 + out; i++) { b.px(cx + dx * i, cy + dy * i, BR[5]); b.px(cx + dx * i + (dy ? 1 : 0), cy + dy * i + (dx ? 1 : 0), BR[2]); b.px(cx + dx * i - (dy ? 1 : 0), cy + dy * i - (dx ? 1 : 0), BR[4]); }
  // housing: a steel ring with a brass seat
  const h = new Bmp(b.w, b.h); h.ball(cx, cy, 9.6, 9.6, [WM[1], WM[2], WM[3], WM[4], WM[5], WM[6]], { bias: 0.02 });
  h.each((x, y, c) => { if (!c) return; const dd = Math.hypot(x - cx, y - cy); if (dd < 6.4) return 0; if (dd < 7.5) return x - cx + (y - cy) < 0 ? BR[2] : BR[5]; });
  b.blit(h, 0, 0);
  for (const a of [0.785, 2.356, 3.927, 5.498]) b.px(cx + Math.cos(a) * 8.5, cy + Math.sin(a) * 8.5, a < 2 ? WM[1] : WM[6]);
  // core
  if (core === 'red') { b.ellipse(cx, cy, 6.4, 6.4, RED[0]); b.ball(cx, cy, 5.6, 5.6, pulse === 2 ? [RED[2], RED[3], RED[3], RED[4], RED[5], WH] : pulse === 1 || pulse === 3 ? [RED[2], RED[3], RED[3], RED[4], RED[5]] : [RED[1], RED[2], RED[3], RED[3], RED[4]], { bias: 0.05 });
    b.px(cx - 3, cy - 3, WH); b.px(cx - 2, cy - 3, RED[5]); b.px(cx - 3, cy - 2, RED[5]); if (pulse >= 1) { b.rect(cx - 1, cy - 1, 3, 3, pulse === 2 ? YL2 : RED[4]); b.px(cx, cy, pulse === 2 ? WH : RED[5]); } }
  else if (core === 'flash') { b.ellipse(cx, cy, 6.4, 6.4, YL); b.ellipse(cx, cy, 5, 5, YL2); b.ellipse(cx, cy, 3.4, 3.4, WH); }
  else { b.ellipse(cx, cy, 6.4, 6.4, md('012')); b.ball(cx, cy, 5.4, 5.4, core === 'teal' ? [TL[1], TL[2], TL[3], TL[3], TL[4], TL[5]] : [md('012'), TL[0], TL[1], TL[1], TL[2]]); if (core === 'teal') { b.px(cx - 2, cy - 2, WH); b.px(cx - 1, cy - 2, TL[6]); b.px(cx - 2, cy - 1, TL[6]); }
    for (const [x, y] of [[-3, 1], [-1, 3], [2, -1], [3, 2], [0, -3], [1, 1]]) b.px(cx + x, cy + y, core === 'teal' ? TL[1] : md('012')); }
  // four clamps: a block with a tooth that bites over the core's rim
  const t = new Bmp(b.w, b.h);
  for (let k = 0; k < 4; k++) { const Q = (x, y) => (k === 0 ? [x, y] : k === 1 ? [-y, x] : k === 2 ? [-x, -y] : [y, -x]);
    for (let x = -3; x <= 3; x++) for (let y = -12 - out; y <= -10 - out; y++) { if (Math.abs(x) === 3 && y === -12 - out) continue; const [X, Y] = Q(x, y); t.px(cx + X, cy + Y, WM[4]); }
    for (let x = -1; x <= 1; x++) for (let y = -9 - out; y <= -6 - out; y++) { if (Math.abs(x) === 1 && y === -6 - out) continue; const [X, Y] = Q(x, y); t.px(cx + X, cy + Y, WM[5]); } }
  const s = t.clone(); t.each((x, y, c) => { if (!c) return; if (!s.get(x, y - 1) || !s.get(x - 1, y)) return WM[6]; if (!s.get(x, y + 1) || !s.get(x + 1, y)) return WM[2]; });
  for (let k = 0; k < 4; k++) { const Q = (x, y) => (k === 0 ? [x, y] : k === 1 ? [-y, x] : k === 2 ? [-x, -y] : [y, -x]); const [X, Y] = Q(0, -11 - out); t.px(cx + X, cy + Y, BR[5]); const [X2, Y2] = Q(0, -6 - out); t.px(cx + X2, cy + Y2, core === 'red' ? RED[5] : BR[4]); }
  const o = t.clone().outline(PO); for (let i = 0; i < t.d.length; i++) { if (t.d[i]) b.d[i] = t.d[i]; else if (o.d[i] && b.d[i]) b.d[i] = PO; }
}
function lock(mode, f) {
  const b = new Bmp(56, 56), cx = 28, cy = 28;
  if (mode === 'on') {
    lockBody(b, cx, cy, 0, 'red', f); b.outline(PO);
    // the target ring: four arcs that close in on it, and four darts pointing at the core
    const R0 = [15, 14, 13, 14][f], col = f === 2 ? WH : f % 2 ? RED[4] : RED[3];
    for (let t = 0; t < 6.283; t += 0.02) { const k = t % 1.5708; if (Math.abs(k - 0.785) > 0.52) continue; b.pxOff(cx + Math.cos(t) * R0, cy + Math.sin(t) * R0, col); }
    for (const a of [0.785, 2.356, 3.927, 5.498]) { const ux = Math.sign(Math.cos(a)), uy = Math.sign(Math.sin(a)), d = Math.round((R0 - 2.6) * 0.707); const x = cx + ux * d, y = cy + uy * d;
      b.pxOff(x, y, f === 2 ? WH : YL); b.pxOff(x + ux, y, YL); b.pxOff(x, y + uy, YL); b.pxOff(x + ux, y + uy, f === 2 ? YL : md('740')); }
  } else if (mode === 'done') { lockBody(b, cx, cy, 1, 'teal'); b.outline(PO); }
  else {
    const open = [0.34, 0.7, 1.3, 1, 1][f]; lockBody(b, cx, cy, open, f === 0 ? 'flash' : f < 3 ? 'gone' : 'teal'); b.outline(PO);
    const r = rng(5 + f);
    if (f === 0) { for (let k = 0; k < 8; k++) { const a = k * 0.785; b.line(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, cx + Math.cos(a) * (k % 2 ? 11 : 17), cy + Math.sin(a) * (k % 2 ? 11 : 17), k % 2 ? YL2 : WH); } b.ellipse(cx, cy, 5, 5, WH); }
    if (f === 1) { for (let t = 0; t < 6.283; t += 0.02) { b.px(cx + Math.cos(t) * 8, cy + Math.sin(t) * 8, YL2); b.px(cx + Math.cos(t) * 9, cy + Math.sin(t) * 9, FLAME[2]); } b.ellipse(cx, cy, 3, 3, YL2); b.px(cx, cy, WH);
      for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.3, d = 13 + r() * 3; b.rect(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), 2, 2, k % 2 ? RED[3] : RED[4]); b.px(cx + Math.cos(a) * d, cy + Math.sin(a) * d, RED[5]); } }
    if (f === 2) { for (let t = 0; t < 6.283; t += 0.02) if (Math.floor(t * 5) % 2) b.pxOff(cx + Math.cos(t) * 15, cy + Math.sin(t) * 15, FLAME[2]);
      for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.3, d = 18 + r() * 3; b.pxOff(cx + Math.cos(a) * d, cy + Math.sin(a) * d + 1, k % 2 ? RED[3] : RED[4]); if (k % 2) twinkle(b, cx + Math.cos(a + 0.45) * 17, cy + Math.sin(a + 0.45) * 17, 1, WH, YL2); } }
    if (f === 3) { for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.6, d = 19 + r() * 4; twinkle(b, cx + Math.cos(a) * d, cy + Math.sin(a) * d + 2, k % 3 ? 0 : 1, k % 2 ? WH : YL2, FLAME[2]); } twinkle(b, cx - 2, cy - 2, 2, WH, TL[5]); }
    if (f === 4) { for (let k = 0; k < 4; k++) { const a = k * 1.57 + 1, d = 22; b.pxOff(cx + Math.cos(a) * d, cy + Math.sin(a) * d + 3, FLAME[2]); } twinkle(b, cx - 2, cy - 2, 1, WH, TL[5]); }
  }
  return [b, cx, cy];
}

// ================================================================ the barrier: a wall of red light
/** honeycomb: 0 inside a cell, 1 on a line, 2 where three cells meet */
function comb(x, y) {
  const ds = []; for (let j = -2; j <= 6; j++) for (let i = -1; i <= 3; i++) { const px = i * 8 + (j & 1 ? 4 : 0), py = j * 8 - 4; ds.push(Math.hypot(x + 0.5 - px, (y + 0.5 - py) * 0.92)); }
  ds.sort((a, c) => a - c); return ds[2] - ds[0] < 1.5 ? 2 : ds[1] - ds[0] < 1.25 ? 1 : 0;
}
function barrierBeam(f) {
  const b = new Bmp(16, 32);
  for (let y = 0; y < 32; y++) { const yy = (y + 16 - f * 4) % 16, ph = (y + f * 8) % 32;
    for (let x = 0; x < 16; x++) { const e = Math.min(x, 15 - x); let c;
      if (e === 0) c = (y + f * 3) % 6 < 3 ? HOT[2] : HOT[1]; else if (e === 1) c = WH; else if (e === 2) c = HOT[4];
      else { const k = comb(x, yy); c = k === 2 ? WH : k === 1 ? HOT[4] : (e === 3 ? HOT[3] : HOT[2]); if (k === 0 && ph < 3) c = HOT[3]; if (k === 1 && ph < 3) c = HOT[5]; }
      b.px(x, y, c); } }
  return [b, 8, 0];
}
function barrierFall(f) {
  const b = new Bmp(16, 32), r = rng(71 + f * 9);
  for (let y = 0; y < 32; y++) { const yy = (y + 16) % 16; for (let x = 0; x < 16; x++) { const e = Math.min(x, 15 - x), k = e > 2 ? comb(x, yy) : 0, v = r();
    if (f === 0) { if (e === 1 && v < 0.75) b.px(x, y, WH); else if (e === 0 && v < 0.5) b.px(x, y, HOT[3]); else if (k === 2) b.px(x, y, WH); else if (k === 1) b.px(x, y, v < 0.5 ? HOT[5] : HOT[4]); else if (e > 2 && (x + y) % 2 === 0 && v < 0.7) b.px(x, y, HOT[2]); }
    if (f === 1) { if (k === 2 && v < 0.8) { b.px(x, y + 2, WH); b.px(x, y + 3, YL2); } else if (k === 1 && v < 0.3) b.px(x, y + 2, HOT[4]); else if (e === 1 && v < 0.25) b.px(x, y + 1, HOT[5]); }
    if (f === 2) { if (k === 2 && v < 0.4) { b.px(x + (v < 0.2 ? -1 : 1), y + 6, YL2); b.px(x + (v < 0.2 ? -1 : 1), y + 7, HOT[4]); } else if (k === 1 && v < 0.06) b.px(x, y + 5, HOT[3]); }
    if (f === 3) { if (k === 2 && v < 0.18) b.px(x, y + 11, HOT[4]); else if (v < 0.006) b.px(x, y, HOT[3]); } } }
  return [b, 8, 0];
}
function barrierCap() {
  const b = new Bmp(30, 18), ox = 2;
  b.rect(ox + 7, 0, 12, 3, WM[3]); b.rect(ox + 7, 0, 12, 1, WM[5]); b.rect(ox + 18, 1, 1, 2, WM[1]);
  b.rect(ox, 3, 26, 8, WM[4]); b.rect(ox, 3, 26, 1, WM[6]); b.rect(ox, 4, 1, 7, WM[6]); b.rect(ox + 25, 4, 1, 7, WM[2]); b.rect(ox, 10, 26, 1, WM[2]);
  b.rect(ox, 6, 26, 2, BR[4]); b.rect(ox, 6, 26, 1, BR[6]); b.rect(ox + 24, 6, 2, 2, BR[2]);
  for (const x of [3, 22]) { b.px(ox + x, 4, WM[2]); b.px(ox + x, 9, WM[2]); } b.rect(ox + 10, 4, 6, 1, md('102')); b.px(ox + 11, 4, RED[3]); b.px(ox + 13, 4, YL); b.px(ox + 14, 4, RED[1]);
  b.rect(ox + 3, 11, 20, 4, md('102')); b.rect(ox + 3, 11, 20, 1, WM[1]); b.rect(ox + 3, 11, 1, 4, WM[3]); b.rect(ox + 22, 11, 1, 4, WM[0]);
  b.rect(ox + 5, 13, 16, 2, HOT[2]); b.rect(ox + 5, 14, 16, 1, HOT[4]); b.px(ox + 6, 14, WH); b.px(ox + 19, 14, WH); b.rect(ox + 4, 12, 18, 1, HOT[0]);
  b.outline(PO); bare(b, ox + 5, ox + 20, 15);
  return [b, ox + 13, 15];
}

// ================================================================ the gate at the end
/** win: 0 waiting, 1 the white flash as Flash reaches it, 2 gold */
function goal(f, win = 0) {
  const b = new Bmp(128, 134), cx = 64, gy = 130, cy = 76, RO = 41, RI = 27, ey = cy - RO - 3;
  const gold = win >= 2, LT = gold ? [GOLD[1], GOLD[2], GOLD[4], GOLD[5], WH] : win === 1 ? [TL[5], TL[6], WH, WH, WH] : [TL[2], TL[3], TL[4], TL[5], WH];
  const G = gold ? [GOLD[0], GOLD[0], GOLD[1], GOLD[2], GOLD[3], GOLD[4], GOLD[5]] : BR;               // brass; in a blaze of gold when won
  // lamps on the shoulders
  for (const s of [-1, 1]) { const x = cx + s * 42 - (s > 0 ? 1 : 0); for (let y = cy - 9; y < cy; y++) { b.px(x, y, G[5]); b.px(x + 1, y, G[2]); } b.rect(x - 1, cy - 10, 4, 1, G[4]); b.px(x - 1, cy - 10, G[6]);
    b.ball(x + 0.5, cy - 14, 3.5, 3.5, [LT[0], LT[1], LT[2], LT[2], LT[3], LT[4]], { bias: 0.12 }); b.px(x - 1, cy - 16, WH); }
  for (const s of [-1, 1]) {
    // plinth: two steps
    const X = d => cx + s * d, span = (d0, d1, y, h, c) => b.rect(Math.min(X(d0), X(d1)), y, d1 - d0 + 1, h, c);
    span(23, 46, gy - 3, 4, SN[4]); span(23, 46, gy - 3, 1, SN[7]); span(23, 46, gy, 1, SN[1]); span(25, 44, gy - 7, 4, SN[5]); span(25, 44, gy - 7, 1, SN[7]); span(25, 44, gy - 4, 1, SN[3]);
    b.rect(cx + 46 * s - (s < 0 ? 0 : 0), gy - 2, 1, 3, s < 0 ? SN[6] : SN[2]); b.rect(X(44), gy - 6, 1, 3, s < 0 ? SN[6] : SN[3]); b.rect(X(23), gy - 2, 1, 3, s < 0 ? SN[2] : SN[6]); b.rect(X(25), gy - 6, 1, 2, s < 0 ? SN[3] : SN[6]);
    // pillar: stone, fluted; the line of light runs down its inner edge
    for (let y = cy + 1; y < gy - 7; y++) for (let d = 27; d <= 41; d++) { let c;
      if (d === 27) c = LT[1]; else if (d < 30) c = LT[3]; else if (d === 30) c = LT[2]; else if (d === 31) c = SN[2];
      else if (s < 0) c = d === 41 ? SN[7] : d > 37 ? SN[6] : d > 34 ? SN[5] : SN[4]; else c = d === 32 ? SN[6] : d < 36 ? SN[5] : d < 39 ? SN[4] : d < 41 ? SN[3] : SN[2];
      b.px(X(d), y, c); }
    for (let y = cy + 8; y < gy - 13; y++) { b.px(X(s < 0 ? 39 : 34), y, s < 0 ? SN[7] : SN[6]); b.px(X(s < 0 ? 35 : 38), y, s < 0 ? SN[4] : SN[3]); }
    // brass: capital, foot ring, and a shoe under the light
    span(31, 43, cy + 1, 4, G[4]); span(31, 43, cy + 1, 1, G[6]); span(31, 43, cy + 4, 1, G[2]); span(31, 42, cy + 5, 1, SN[2]); b.px(X(43), cy + 2, s < 0 ? G[6] : G[2]); b.px(X(43), cy + 3, s < 0 ? G[5] : G[1]);
    span(31, 42, gy - 11, 3, G[3]); span(31, 42, gy - 11, 1, G[6]); span(31, 42, gy - 9, 1, G[1]); span(27, 30, gy - 9, 2, G[4]); span(27, 30, gy - 9, 1, G[6]);
  }
  // the arch: brass rim, stone, and the light along its inner edge
  b.each((x, y) => { if (y > cy) return; const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy); if (d > RO + 0.3 || d < RI - 0.3) return; const a = Math.atan2(-dy, dx) * 180 / Math.PI, lit = dx * -0.6 + dy * -0.8;      // lit > 0 faces the light
    if (d > RO - 0.9) return lit > 6 ? G[6] : lit > -14 ? G[5] : G[3]; if (d > RO - 2.1) return lit > -10 ? G[3] : G[1];
    if (d < RI + 0.6) return LT[1]; if (d < RI + 2.6) return LT[3]; if (d < RI + 3.6) return LT[2]; if (d < RI + 4.6) return SN[2];
    const j = ((a + 7.5) % 15 + 15) % 15; if (j < 1.5 && d > RI + 5.4) return lit > 0 ? SN[4] : SN[2];
    if (d > RO - 3.4) return lit > 2 ? SN[7] : lit > -16 ? SN[6] : SN[4];
    return lit > 12 ? SN[6] : lit > -12 ? SN[5] : lit > -26 ? SN[4] : SN[3]; });
  // lights running along the whole line: up one pillar, over the arch, down the other
  const leg = gy - 9 - cy, arcL = Math.PI * 28.5, total = leg * 2 + arcL, shift = win ? f * 3.75 : f * 7.5;
  for (let k = 0; k < 12; k++) { const sPos = (k * 15 + shift) % total; let x, y;
    if (sPos < leg) { x = cx - 28; y = gy - 10 - sPos; } else if (sPos < leg + arcL) { const a = (sPos - leg) / 28.5; x = cx - Math.cos(a) * 28.5; y = cy - Math.sin(a) * 28.5; } else { x = cx + 28; y = cy + (sPos - leg - arcL); }
    x = Math.round(x); y = Math.round(y); if (y >= gy - 9) continue; b.rect(x, y, 2, 2, LT[4]); if (sPos < leg || sPos >= leg + arcL) b.px(x + (x < cx ? 0 : 0), y - 1, LT[4]); }
  // keystone, and the city's star on it
  facet(b, [[cx - 6, cy - RO - 1], [cx + 6, cy - RO - 1], [cx + 4, cy - RI + 4], [cx - 4, cy - RI + 4]], [SN[3], SN[6], SN[7]]);
  b.rect(cx - 1, ey - 12, 2, 7, G[4]); b.rect(cx - 1, ey - 12, 1, 7, G[6]); b.px(cx - 2, ey - 7, G[5]); b.px(cx + 1, ey - 7, G[2]); b.rect(cx - 1, ey - 14, 2, 2, LT[4]);
  for (const s of [-1, 1]) { b.rect(Math.min(cx + s * 6, cx + s * 9), ey - 1, 4, 2, G[4]); b.rect(Math.min(cx + s * 6, cx + s * 9), ey - 1, 4, 1, G[6]); b.px(cx + s * 10 - (s > 0 ? 0 : 0), ey - (s > 0 ? 0 : 1), s > 0 ? G[2] : G[6]);
    b.px(cx + s * 5, ey - 5, G[5]); b.px(cx + s * 6, ey - 6, G[4]); b.px(cx + s * 5, ey + 5, G[3]); b.px(cx + s * 6, ey + 6, G[2]); }
  b.ball(cx, ey, 6.4, 6.4, [G[1], G[2], G[3], G[4], G[5], G[6]], { bias: 0.04 }); b.ellipse(cx, ey, 3.4, 3.4, G[1]); b.ball(cx, ey, 2.6, 2.6, gold ? [GOLD[4], GOLD[5], WH, WH] : [LT[0], LT[1], LT[2], LT[3], LT[4]], { bias: 0.1 }); b.px(cx - 1, ey - 1, WH);
  // a lantern hanging in the arch
  { const top = cy - RI + 4, ly = top + 6; for (let y = top; y < ly; y++) b.px(cx, y, y % 2 ? G[5] : G[2]);
    b.rect(cx - 2, ly, 5, 1, G[5]); b.px(cx - 2, ly, G[6]); b.rect(cx - 3, ly + 1, 7, 6, gold ? YL2 : LW[4]); b.rect(cx - 2, ly + 2, 3, 3, WH); b.rect(cx - 3, ly + 1, 1, 6, G[5]); b.rect(cx + 3, ly + 1, 1, 6, G[2]); b.rect(cx, ly + 1, 1, 6, gold ? YL : LW[2]);
    b.rect(cx - 2, ly + 7, 5, 1, G[3]); b.px(cx, ly + 8, G[5]); if (f % 2) b.px(cx - 1, ly + 3, LW[5]); }
  b.outline(PO);
  // light, drawn over the outline: glints in the opening; when won: rays, a glow inside the arch, motes and confetti
  if (!win) { for (const [x, y, k] of [[-14, 30, 0], [9, 12, 1], [-6, -8, 1], [16, 38, 0], [2, 26, 0], [-18, 4, 1], [19, -2, 0]]) if ((k + f) % 2) b.pxOff(cx + x, cy + y, TL[4]); else b.pxOff(cx + x, cy + y + 2, TL[3]); }
  if (win) {
    const n = win === 1 ? 4 : 8;
    for (let k = 0; k < n * 2; k++) { const a = k * Math.PI / n + (gold ? f * Math.PI / 16 : 0.2), long = k % 2 === 0, l = long ? (win === 1 ? 10 : 15 + (f % 2) * 2) : (win === 1 ? 6 : 8); for (let d = 8; d < 8 + l; d++) b.pxOff(cx + Math.cos(a) * d, ey + Math.sin(a) * d, d < 11 ? WH : long ? GOLD[4] : GOLD[3]); }
    for (let y = cy - RI; y < gy - 9; y++) for (let x = cx - RI; x <= cx + RI; x++) { const dx = x - cx, dy = y - cy, e = RI - (y <= cy ? Math.hypot(dx, dy) : Math.abs(dx)); if (e > 0.3 && e <= 3.3 && (x + y + f) % 2 === 0 && (e <= 1.4 || (x + y * 3 + f) % 4 === 0)) b.pxOff(x, y, e <= 1.4 ? (gold ? GOLD[4] : WH) : (gold ? GOLD[3] : TL[6])); }
  }
  if (gold) {
    const r2 = rng(77); for (let i = 0; i < 30; i++) { const x = cx - 22 + r2() * 44, y0 = cy - 8 + r2() * 56, ph = (i + f) % 4; if (ph === 3) continue; b.pxOff(Math.round(x), Math.round(y0 - ph * 3), ph === 1 ? WH : GOLD[4]); }
    const r = rng(1234), COL = [GOLD[4], WH, TL[5], CORAL[4], GOLD[3], md('757'), TL[4]];
    for (let i = 0; i < 54; i++) { const x0 = 5 + r() * 116, y0 = 10 + r() * 104, ph = (i + f) % 4, c = COL[i % COL.length], kind = i % 3; if (ph === 0) continue;
      const x = Math.round(x0 + ((i % 5) - 2) * 0.7 * ph), y = Math.round(y0 + ph * 3);
      if (kind === 0) { b.pxOff(x, y, ph === 2 ? WH : c); if (ph === 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.pxOff(x + dx, y + dy, c); }
      else if (kind === 1) { b.pxOff(x, y, c); b.pxOff(x + 1, y, ph === 2 ? WH : c); if (ph !== 3) { b.pxOff(x, y + 1, c); b.pxOff(x + 1, y + 1, c); } }
      else { const s = ph % 2 ? 1 : -1; b.pxOff(x, y, c); b.pxOff(x + s, y + 1, c); b.pxOff(x + s * 2, y + 2, ph === 2 ? WH : c); } }
  }
  return [b, cx, gy + 2];
}

export async function build() {
  const sh = new Sheet('rush', 512); sh.scale = 3; sh.maxW = 340; sh.bg = '#4a2a5c';
  sh.add('gnat.fly', [0, 1, 2, 3].map(f => gnat('fly', f)), { fps: 14 });
  sh.add('gnat.warn', [0, 1, 2, 3].map(f => gnat('warn', f)), { fps: 16 });
  sh.add('gnat.dart', [0, 1].map(f => gnat('dart', f)), { fps: 16 });
  sh.add('gnat.live', [0, 1, 2, 3].map(f => gnat('live', f)), { fps: 14 });
  sh.add('gnat.burst', [0, 1, 2, 3, 4].map(gnatBurst), { fps: 20, loop: false });
  for (const k of ['a', 'b', 'c']) sh.add('car.' + k, [0, 1].map(f => car(k, f)), { fps: 8 });
  sh.add('tram', [0, 1].map(tram), { fps: 6 });
  sh.add('tram.rail', [tramRail()], { fps: 1, trim: false });
  sh.add('holo.on', [0, 1, 2, 3].map(f => holo('on', f)), { fps: 10 });
  sh.add('holo.warn', [0, 1, 2, 3].map(f => holo('warn', f)), { fps: 14 });
  sh.add('holo.off', [holo('off', 0)], { fps: 1 });
  sh.add('holo.form', [0, 1, 2].map(f => holo('form', f)), { fps: 14, loop: false });
  sh.add('awning', [awning(0)], { fps: 1 });
  sh.add('awning.bounce', [8, -6, 3, -1].map(awning), { fps: 18, loop: false });
  sh.add('hoop.back', [0, 1, 2, 3].map(f => hoop(0, f)), { fps: 12 });
  sh.add('hoop.front', [0, 1, 2, 3].map(f => hoop(1, f)), { fps: 12 });
  sh.add('hoop.flash', [0, 1, 2, 3].map(hoopFlash), { fps: 20, loop: false });
  sh.add('lock.on', [0, 1, 2, 3].map(f => lock('on', f)), { fps: 8 });
  sh.add('lock.hit', [0, 1, 2, 3, 4].map(f => lock('hit', f)), { fps: 16, loop: false });
  sh.add('lock.done', [lock('done', 0)], { fps: 1 });
  sh.add('barrier.beam', [0, 1, 2, 3].map(barrierBeam), { fps: 14, trim: false });
  sh.add('barrier.cap', [barrierCap()], { fps: 1 });
  sh.add('barrier.fall', [0, 1, 2, 3].map(barrierFall), { fps: 16, loop: false, trim: false });
  sh.add('goal', [0, 1].map(f => goal(f, 0)), { fps: 4 });
  sh.add('goal.win', [goal(0, 1), goal(3, 2), goal(0, 2), goal(1, 2), goal(2, 2), goal(3, 2)], { fps: 10, extra: { loopStart: 2 } });
  return sh;
}
