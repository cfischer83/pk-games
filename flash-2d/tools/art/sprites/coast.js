// The green coast at the end of Level 4 (the shore of Level 2, fifty years before the fire): ground textures
// (img/sprites/terrain/g_*.png) and living scenery (img/sprites/coast.png, names g.*). Each plant stands where its burnt
// twin in mountain.js stands: same scale, same plum outline, same light from the upper left; only alive.
import { Bmp, C, R, md, rng, Sheet } from './lib.js';

const PO = md('101');                                   // prop outline: dark plum (as the m. scenery)
const WH = C('#ffffff');
//                 dark ............................ light
const SD = R('100 210 321 432 543 665 776');            // the beach's sand (the same ramp as mountain.js)
const GY = R('112 223 334 445 556 667 777');            // grey pebbles
const LV = R('102 213 324 435 546');                    // lavender pebbles
const LF = R('011 021 131 241 352 463 574');            // leaves in the sun: deep shade to yellow-green
const CF = R('011 021 032 142 253 364');                // conifers and creepers: cooler
const TF = R('020 131 241 352 463 574');                // turf
const BK = R('100 210 321 432 543');                    // bark
const PT = R('210 321 432 543 654');                    // palm trunk
const RK = R('212 323 434 545 656 767');                // lavender rock, clean
const WD = R('321 432 543 654 765');                    // sun-bleached wood
const PINK = R('523 734 756 767'), RED = R('500 711 733'), YEL = R('640 760 774'), VIO = R('314 526 647');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** wrap-around pixel writer (as mountain.js) */
function wrapper(b) {
  const W = b.w, H = b.h, m = (v, n) => ((Math.round(v) % n) + n) % n;
  const o = {
    px: (x, y, c) => { b.d[m(y, H) * W + m(x, W)] = C(c); },
    pxc: (x, y, c) => { y = Math.round(y); if (y >= 0 && y < H) b.d[y * W + m(x, W)] = C(c); },
    get: (x, y) => b.d[m(y, H) * W + m(x, W)],
    getc: (x, y) => (y >= 0 && y < H ? b.d[Math.round(y) * W + m(x, W)] : 0),
    rectc: (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.pxc(x + i, y + j, c); },
  };
  return o;
}
/** small embedded stone (wraps) */
function stone(w, cx, cy, rx, ry, [dark, mid, light, hi]) {
  for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) { const u = (x - cx) / rx, v = (y - cy) / ry, q = u * u + v * v; if (q > 1) continue;
    const l = -u * 0.55 - v * 0.7; w.px(x, y, q > 0.62 && l < -0.25 ? dark : l > 0.45 ? light : mid); }
  if (hi) w.px(Math.round(cx - rx * 0.4), Math.round(cy - ry * 0.5), hi);
}
/** a small flower lying in the turf: four petals round a centre */
const bloom = (P, x, y, petal, heart) => { P(x, y - 1, petal); P(x - 1, y, petal); P(x + 1, y, petal); P(x, y + 1, petal); P(x, y, heart); };

// ====================================================================== A. terrain textures
/** SHORE deck: the beach's sandy soil with a thick lip of grass over it; here and there the sand shows through, and small flowers grow in the turf. */
function deck() {
  const W = 192, b = new Bmp(W, 28), w = wrapper(b), r = rng(811);
  // packed sand below, lighter loose sand above with a wavy boundary (as the beach, so that it runs on into the same fill)
  const sand = x => Math.round(18 + 2.2 * Math.sin(x / 96 * Math.PI * 2) + 1.4 * Math.sin(x / 32 * Math.PI * 2 + 1));
  for (let x = 0; x < W; x++) { const e = sand(x); for (let y = 0; y < 28; y++) b.px(x, y, y < e ? SD[4] : y === e ? SD[1] : SD[2]); }
  for (let i = 0; i < 22; i++) { const x = (r() * W) | 0, y = 9 + ((r() * 7) | 0), len = 5 + ((r() * 10) | 0); for (let k = 0; k < len; k++) if (w.getc(x + k, y) === SD[4]) w.pxc(x + k, y, k < len - 2 ? SD[5] : SD[3]); if (r() < 0.6) for (let k = 2; k < len; k++) if (w.getc(x + k, y + 1) === SD[4]) w.pxc(x + k, y + 1, SD[3]); }
  for (let i = 0; i < 26; i++) { const x = (r() * W) | 0, y = 21 + ((r() * 7) | 0), len = 4 + ((r() * 12) | 0), c = r() < 0.6 ? SD[1] : SD[3]; for (let k = 0; k < len; k++) if (w.getc(x + k, y) === SD[2]) w.pxc(x + k, y, c); }
  // pebbles, buried stones, a shell or two
  for (const [sx, sy, rx, ry, k] of [[20, 15, 2.4, 1.6, 0], [61, 24, 4, 2.6, 0], [107, 14, 2, 1.4, 1], [139, 24, 3.4, 2.2, 0], [171, 15, 2.6, 1.6, 0], [35, 25, 2.6, 1.8, 0]]) { stone(w, sx, sy, rx, ry, k ? [LV[1], LV[2], LV[3], LV[4]] : [GY[1], GY[3], GY[4], GY[5]]); for (let i = -rx + 1; i < rx; i++) w.pxc(sx + i, sy + Math.ceil(ry) + 1, SD[1]); }
  for (const [sx, sy] of [[48, 14], [150, 9]]) { for (const [i, j, c] of [[0, 0, WH], [1, 0, md('766')], [2, 0, WH], [-1, 1, md('766')], [0, 1, md('755')], [1, 1, WH], [2, 1, md('755')], [3, 1, md('766')], [0, 2, md('644')], [1, 2, md('755')], [2, 2, md('644')], [1, 3, SD[1]]]) w.pxc(sx + i, sy + j, c); }
  for (const [sx, sy] of [[86, 15], [124, 14], [9, 16], [184, 14], [72, 6]]) { w.pxc(sx, sy, WH); w.pxc(sx + 1, sy, md('756')); w.pxc(sx, sy + 1, SD[2]); }
  // the turf: how deep it lies on each column. Mostly 6 or 7 rows; it thins to a row or two at the bare patches
  const lump = x => 8.4 + 1.3 * Math.sin(x / 96 * Math.PI * 2 + 0.6) + 0.9 * Math.sin(x / 24 * Math.PI * 2) + 0.6 * Math.sin(x / 16 * Math.PI * 2 + 2);
  const bare = x => { let t = 0; for (const [c, hw] of [[70, 9], [158, 7]]) { const d = Math.abs(x - c); if (d < hw) t = Math.max(t, 1 - Math.pow(d / hw, 2)); } return t; };
  const depth = []; for (let x = 0; x < W; x++) depth.push(Math.max(1, Math.round(lump(x) * (1 - 0.82 * bare(x)) + (r() < 0.25 ? 1 : 0))));
  for (let x = 0; x < W; x++) { const d = depth[x];
    for (let y = 0; y < d; y++) b.px(x, y, y === 0 ? TF[4] : y < 3 ? TF[3] : y < d - 2 ? TF[2] : TF[1]);
    // blades hanging over the sand, and their shadow on it
    const hang = d >= 4 && (x * 7 + ((x * x) % 5)) % 4 === 0 ? 2 + ((x * 3) % 3) : d >= 4 && x % 3 === 1 ? 1 : 0;
    for (let j = 0; j < hang; j++) b.px(x, d + j, j === hang - 1 ? TF[1] : TF[2]);
    b.px(x, d + hang, SD[3]); if (hang === 0 || x % 2) b.px(x, d + hang + 1, w.getc(x, d + hang + 1) === SD[4] ? SD[3] : w.getc(x, d + hang + 1)); }
  // sunlit tips along the top, darker tussocks inside
  for (let x = 0; x < W; x++) { if (depth[x] < 3) continue; if ((x * 5) % 11 < 3) b.px(x, 0, TF[5]); if ((x * 3) % 7 === 0) b.px(x, 1, TF[4]); if ((x * 7) % 13 < 2 && depth[x] > 5) { b.px(x, 3, TF[3]); b.px(x, 4, TF[3]); } if ((x * 11) % 17 < 2 && depth[x] > 6) { b.px(x, 1, TF[2]); b.px(x, 2, TF[2]); } }
  for (let i = 0; i < 34; i++) { const x = (r() * W) | 0, y = 3 + ((r() * 4) | 0), len = 2 + ((r() * 3) | 0); for (let k = 0; k < len; k++) if (depth[(x + k) % W] > y + 2 && w.getc(x + k, y) === TF[2]) w.pxc(x + k, y, TF[1]); }
  // a few blades of dune grass still stand where the sand shows
  for (const gx of [66, 75, 155, 162]) for (const [i, j, c] of [[0, 0, TF[4]], [-1, 1, TF[3]], [1, 1, TF[3]], [0, 1, TF[2]], [0, 2, TF[2]]]) w.pxc(gx + i, j, c);
  // flowers in the turf
  const P = (x, y, c) => w.pxc(x, y, c);
  bloom(P, 14, 3, WH, YEL[1]); bloom(P, 41, 5, PINK[2], YEL[2]); bloom(P, 96, 3, YEL[1], RED[1]); bloom(P, 119, 5, WH, YEL[1]); bloom(P, 137, 3, VIO[2], YEL[2]); bloom(P, 180, 4, PINK[2], WH);
  for (const [x, y, c] of [[27, 4, WH], [55, 3, YEL[1]], [103, 5, WH], [128, 2, PINK[2]], [171, 3, YEL[1]], [188, 5, WH], [6, 5, VIO[2]], [33, 2, YEL[1]], [146, 5, WH]]) w.pxc(x, y, c);
  return b;
}
/** SHORE fill: the beach's packed sand in soft strata, buried stones and shell bits; fine roots run through it. */
function fill() {
  const W = 256, H = 256, b = new Bmp(W, H), w = wrapper(b), r = rng(839);
  b.rect(0, 0, W, H, SD[2]);
  for (let i = 0; i < 150; i++) { const x = (r() * W) | 0, y = (r() * H) | 0, rx = 6 + r() * 16, ry = 1 + r() * 2, c = i % 3 === 0 ? SD[3] : SD[1];
    for (let j = -Math.ceil(ry); j <= ry; j++) { const hw = rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)); for (let k = -hw; k <= hw; k++) w.px(x + k, y + j, c); } }
  // long bedding lines
  for (const y0 of [22, 57, 90, 119, 148, 187, 216, 243]) { let y = y0; const gap = 23 + (y0 % 17); for (let x = 0; x < W; x++) { if (x % gap > 5) { w.px(x, y, SD[0]); if (x % 3) w.px(x, y - 1, SD[3]); } if (x < W - 8 && r() < 0.12) y += r() < 0.5 ? -1 : 1; if (x >= W - 8) y += Math.sign(y0 - y); } }
  for (let i = 0; i < 20; i++) { const sx = (r() * W) | 0, sy = (r() * H) | 0, rx = 2.4 + r() * 4, ry = rx * (0.55 + r() * 0.15), k = i % 6 === 0; stone(w, sx, sy, rx, ry, k ? [LV[0], LV[1], LV[2], LV[3]] : i % 2 ? [GY[0], GY[2], GY[3], GY[4]] : [SD[0], SD[1], SD[3], SD[4]]); for (let q = -rx + 1; q < rx; q++) w.px(sx + q, sy + Math.ceil(ry) + 1, SD[0]); }
  for (let i = 0; i < 16; i++) { const sx = (r() * W) | 0, sy = (r() * H) | 0; w.px(sx, sy, SD[5]); w.px(sx + 1, sy, md('755')); w.px(sx + 1, sy + 1, SD[0]); }
  // fine roots
  for (let i = 0; i < 9; i++) { let x = (r() * W) | 0, y = (r() * H) | 0; const dx = r() < 0.5 ? -1 : 1; for (let k = 0; k < 9 + ((r() * 12) | 0); k++) { w.px(x, y, SD[4]); w.px(x, y + 1, SD[0]); x += dx; if (r() < 0.4) y++; } }
  return b;
}
/** exposed flank of the ground (as mountain.js); a little moss on its ledges */
function side([crack, shade, body, light, edge], seed = 503) {
  const b = new Bmp(14, 128), r = rng(seed), D = [], L = []; let d = 9, lw = 2;
  for (let y = 0; y < 128; y++) { if (r() < 0.32) d += r() < 0.5 ? -1 : 1; d = clamp(d, 5, 13); if (r() < 0.22) lw += r() < 0.5 ? -1 : 1; lw = clamp(lw, 1, 4); D.push(d); L.push(lw); }
  for (let i = 0; i < 6; i++) { D[127 - i] = Math.round(D[127 - i] + (D[0] - D[127 - i]) * (6 - i) / 7); L[127 - i] = Math.round(L[127 - i] + (L[0] - L[127 - i]) * (6 - i) / 7); }
  for (let y = 0; y < 128; y++) for (let x = 0; x < D[y]; x++) b.px(x, y, x === 0 ? edge : x <= L[y] ? light : body);
  let y = 5 + ((r() * 8) | 0), n = 0;
  while (y < 122) { const len = 4 + ((r() * 7) | 0); for (let x = 0; x < Math.min(len, D[y]); x++) { b.px(x, y, x < len - 2 ? crack : shade); if (x < len - 3) b.px(x, y + 1, shade); if (x < len - 1 && x > 0) b.px(x, y - 1, x < 3 ? edge : light); }
    b.px(0, y + 1, shade); b.px(0, y + 2, light);
    if (n++ % 2 === 0) { b.px(0, y - 1, TF[4]); b.px(1, y - 1, TF[3]); b.px(2, y - 1, TF[2]); b.px(0, y, TF[2]); b.px(0, y + 1, TF[2]); if (len > 6) { b.px(3, y - 1, TF[3]); b.px(1, y - 2, TF[4]); } }
    y += 10 + ((r() * 18) | 0); }
  for (let i = 0; i < 9; i++) { const k = (r() * 126) | 0; if (b.get(0, k) === edge) { b.px(0, k, light); if (r() < 0.5) b.px(0, k + 1, light); } }
  for (let i = 0; i < 12; i++) { const yy = (r() * 128) | 0, x0 = 4 + ((r() * 4) | 0); for (let x = x0; x < x0 + 3 && x < D[yy] - 1; x++) if (b.get(x, yy) === body) b.px(x, yy, shade); }
  return b;
}
/** ragged underside of floating slabs of the shore, with hanging roots and leaves (the bottom rows are partly transparent) */
function under() {
  const W = 128, b = new Bmp(W, 14), w = wrapper(b), r = rng(541); const D = [md('100'), SD[0], SD[1], SD[2]];
  const edge = []; let e = 9; for (let x = 0; x < W; x++) { if (r() < 0.4) e += r() < 0.5 ? -1 : 1; e = clamp(e, 6, 11); edge.push(e); }
  for (let i = 0; i < 6; i++) edge[W - 1 - i] = Math.round(edge[W - 1 - i] + (edge[0] - edge[W - 1 - i]) * (6 - i) / 7);
  for (let x = 0; x < W; x++) for (let y = 0; y <= edge[x]; y++) { const t = y / edge[x]; b.px(x, y, y === edge[x] ? D[0] : t < 0.3 ? D[3] : t < 0.75 ? D[2] : D[1]); }
  for (let i = 0; i < 26; i++) { const x = (r() * W) | 0, y = (r() * 5) | 0, n = 3 + ((r() * 6) | 0); w.rectc(x, y, n, 1, r() < 0.5 ? D[2] : SD[3]); }
  for (let i = 0; i < 8; i++) { let x = (r() * W) | 0; for (let y = 1; y < 7; y++) { w.pxc(x, y, D[1]); if (r() < 0.5) x += r() < 0.5 ? -1 : 1; } }
  for (const x0 of [7, 22, 31, 49, 63, 70, 88, 104, 111, 123]) { let x = x0, y = edge[x0]; const n = 13 - y - (x0 % 3); for (let i = 0; i < n; i++) { y++; if (r() < 0.35) x += r() < 0.5 ? -1 : 1; if (y < 14) w.pxc(x, y, i < 2 ? BK[3] : BK[2]); } if (x0 % 2) { w.pxc(x + 1, y - 1, TF[4]); w.pxc(x + 2, y, TF[3]); w.pxc(x + 1, y, TF[2]); } }
  return b;
}
export const TEX = { g_deck: deck, g_fill: fill, g_side: () => side([SD[0], SD[1], SD[2], SD[3], SD[4]], 541), g_under: under };

// ====================================================================== B. sprites
const done = (b, ax = 'center', ay = 'bottom', o = PO) => { b.outline(o); return [b, ax, ay]; };
/** flat-shaded polygon with a light upper-left edge and a dark lower-right edge (as mountain.js) */
function facet(b, pts, [dark, mid, light], { hiTop = true, loBot = true } = {}) {
  const t = new Bmp(b.w, b.h); t.poly(pts, mid);
  t.each((x, y, c) => { if (!c) return; if (hiTop && (!t.get(x, y - 1) || !t.get(x - 1, y))) return light; });
  const s = t.clone(); t.each((x, y, c) => { if (!c) return; if (loBot && (!s.get(x, y + 1) || !s.get(x + 1, y))) return dark; });
  b.blit(t, 0, 0); return b;
}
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
/** draw something as its own layer: where it overlaps what is already there, a dark line parts the two (the outer silhouette does not grow) */
function layer(b, sep, draw) { const t = new Bmp(b.w, b.h); draw(t); const o = t.clone().outline(sep);
  for (let i = 0; i < t.d.length; i++) { if (t.d[i]) b.d[i] = t.d[i]; else if (o.d[i] && b.d[i]) b.d[i] = C(sep); } return b; }
const F_DARK = [LF[0], LF[1], LF[2], LF[3]], F_MID = [LF[1], LF[2], LF[3], LF[4]], F_LIT = [LF[2], LF[3], LF[4], LF[5]];
const TRUNK = [BK[1], BK[2], BK[3], BK[4]];
/** a blossom on a bush or in the grass: 3x3, petals round a heart */
const blossom = (b, x, y, P, heart = YEL[1]) => { b.px(x, y - 1, P[2]); b.px(x - 1, y, P[2]); b.px(x + 1, y, P[1]); b.px(x, y + 1, P[1]); b.px(x, y, heart); };
/** blades of grass about the foot of something, so that it stands in the turf */
function tuft(b, x0, x1, gy, r, P = TF) { for (let x = x0; x <= x1; x++) { const h = 1 + ((r() * 3) | 0); if (r() < 0.3) continue; for (let j = 0; j < h; j++) b.px(x, gy - j, j === h - 1 ? P[4] : j === 0 ? P[1] : P[3]); } }

/** A coconut palm in full leaf. k = 1 the tall one (where m.palm stands), about 0.62 the young one. */
function palm(k = 1) {
  const S = v => Math.round(v * k), Wd = S(78) + 4, Hd = S(86) + 2, b = new Bmp(Wd, Hd), gy = Hd - 2, x0 = S(27) + 1;
  const tp = bez([x0, gy], [x0 + S(3), gy - S(38)], [x0 + S(14), gy - S(61)], 24), crown = [x0 + S(15), gy - S(63)];
  const BACK = [LF[1], LF[2], LF[3], LF[3]], MID = [LF[2], LF[3], LF[4], LF[5]], n = 30;
  // one frond: a rib that arches out and droops, with leaflets hanging from it like a comb; a dark line parts it from the fronds behind
  const frond = (ex, ey, bend, P, L) => layer(b, LF[0], t => { ex *= k; ey *= k; bend *= k; L = Math.max(2, L * (0.5 + 0.5 * k)); const pts = bez(crown, [crown[0] + ex * 0.5, crown[1] + ey - bend], [crown[0] + ex, crown[1] + ey], n), s = ex < 0 ? -1 : 1;
    pts.forEach(([x, y], i) => { const u = i / n, len = Math.round(L * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)), 0.8) * (i % 3 === 1 ? 0.6 : 1));
      for (let j = len; j >= 1; j--) t.px(x + s * Math.round(j * 0.36), y + j, j >= len - 1 && len > 2 ? P[0] : i % 3 === 1 ? P[0] : j <= 2 ? P[2] : P[1]);
      if (u > 0.1 && u < 0.94) { t.px(x, y - 1, P[2]); if (i % 3 !== 1 && u > 0.2 && u < 0.8) t.px(x - s, y - 2, P[1]); } });
    pts.forEach(([x, y]) => t.px(x, y, P[3])); });
  frond(-28, 9, 15, BACK, 6); frond(28, 11, 15, BACK, 6); frond(7, -12, 9, BACK, 4); frond(-14, -11, 8, BACK, 4);
  layer(b, LF[0], t => { limb(t, tp, 3.3 * k + 0.4, 2.1 * k + 0.3, PT);
    // rings round the trunk
    tp.forEach(([x, y], i) => { if (i % 2 === 1) for (let q = -4; q <= 4; q++) { const X = Math.round(x + q), Y = Math.round(y + Math.abs(q) * 0.25); if (PT.includes(t.get(X, Y))) t.px(X, Y, q < -1 ? PT[2] : PT[0]); } });
    limb(t, [[x0 - 2, gy - 1], [x0 - S(7), gy]], 2, 1, PT); limb(t, [[x0 + 2, gy - 1], [x0 + S(7), gy]], 2, 1, PT); });
  frond(-17, 30, 12, BACK, 5); frond(16, 32, 12, BACK, 5);
  frond(-31, 22, 24, MID, 8); frond(30, 25, 24, MID, 8);
  frond(-25, -2, 15, MID, 7); frond(27, 0, 15, MID, 7); frond(14, -14, 7, MID, 5); frond(-7, -15, 7, MID, 5);
  // the heart of the crown, and coconuts under it
  for (const [dx, dy, c] of [[0, 0, LF[5]], [-1, 0, LF[4]], [1, 0, LF[3]], [0, 1, LF[2]], [-1, 1, LF[3]], [1, 1, LF[2]]]) b.px(crown[0] + dx, crown[1] + dy, c);
  for (const [dx, dy] of k > 0.8 ? [[-4, 3], [0, 4], [3, 3]] : [[-2, 2], [1, 3]]) { const cx = crown[0] + dx, cy = crown[1] + dy; b.px(cx + 1, cy, BK[1]); b.px(cx, cy + 1, BK[1]); b.px(cx + 1, cy + 1, BK[0]); b.px(cx, cy, BK[3]); }
  tuft(b, x0 - S(9), x0 + S(9), gy, rng(7 + S(10)));
  return done(b, x0, 'bottom');
}

/** A big broad tree in full leaf (where the bare m.tree_round stands). */
function treeRound() {
  const b = new Bmp(76, 90), gy = 88, cx = 38, r = rng(31);
  limb(b, bez([cx, gy], [cx - 1, gy - 20], [cx + 1, gy - 40], 14), 5, 3.4, TRUNK);
  limb(b, bez([cx, gy - 30], [cx - 10, gy - 40], [cx - 20, gy - 48], 10), 2.6, 1.4, TRUNK); limb(b, bez([cx + 1, gy - 32], [cx + 10, gy - 42], [cx + 21, gy - 46], 10), 2.6, 1.4, TRUNK);
  limb(b, [[cx - 3, gy - 2], [cx - 9, gy]], 2.4, 1.2, TRUNK); limb(b, [[cx + 3, gy - 2], [cx + 10, gy]], 2.4, 1.2, TRUNK);
  for (const [x, y] of [[cx - 2, gy - 8], [cx - 1, gy - 9], [cx + 1, gy - 16], [cx + 2, gy - 17], [cx - 1, gy - 24]]) b.pxOn(x, y, BK[0]);
  const f = new Bmp(76, 90);
  for (const [x, y, rx, ry, P] of [[18, 50, 13, 9, F_DARK], [58, 51, 13, 9, F_DARK], [38, 53, 14, 8, F_DARK], [10, 40, 9, 8, F_DARK], [66, 41, 9, 8, F_DARK],
    [14, 36, 12, 10, F_MID], [62, 36, 12, 10, F_MID], [38, 40, 17, 11, F_MID], [26, 26, 14, 10, F_MID], [51, 27, 14, 10, F_MID], [38, 16, 15, 9, F_MID],
    [20, 22, 11, 8, F_LIT], [38, 12, 12, 7, F_LIT], [54, 20, 9, 7, F_LIT], [30, 34, 10, 6, F_LIT], [11, 33, 7, 5, F_LIT], [50, 38, 8, 5, F_LIT]]) clump(f, x, y, rx, ry, P, r, 1.3);
  ragged(f, r, 0.3); b.blit(f);
  tuft(b, cx - 12, cx + 12, gy, r);
  return done(b);
}
/** A conifer in tiers (as the pine of mountain.js), green. */
function pine(Wd, Hd, tiers, seed, P = CF) {
  const b = new Bmp(Wd, Hd), gy = Hd - 2, cx = Wd >> 1, r = rng(seed), top = 2, th = Math.max(4, Math.round(Wd / 10));
  for (let y = gy - Math.round(Hd * 0.16); y <= gy; y++) for (let i = 0; i < th; i++) b.px(cx - (th >> 1) + i, y, i === 0 ? BK[3] : i === th - 1 ? BK[0] : i < th / 2 ? BK[2] : BK[1]);
  b.px(cx - (th >> 1) - 1, gy, BK[2]); b.px(cx - (th >> 1) + th, gy, BK[1]);
  const span = gy - Math.round(Hd * 0.1) - top, f = new Bmp(Wd, Hd);
  for (let k = tiers - 1; k >= 0; k--) { const ya = top + span * k / tiers * 0.92, yb = top + span * (k + 1) / tiers + 3, hw = (Wd / 2 - 2) * (0.3 + 0.7 * (k + 1) / tiers), t = new Bmp(Wd, Hd);
    for (let y = Math.floor(ya); y <= yb + 4; y++) for (let x = 0; x < Wd; x++) { const u0 = Math.abs(x + 0.5 - cx), tt = clamp((y - ya) / (yb - ya), 0, 1.3), half = hw * Math.pow(tt, 0.85); if (u0 > half) continue;
      const tooth = [0, 1, 2, 3, 2, 1][(x + k * 2) % 6], bottom = yb - tooth + (u0 / hw) * 3; if (y > bottom) continue;
      const u = (x + 0.5 - cx) / Math.max(1, half); let c = u < -0.3 ? P[4] : u < 0.35 ? P[3] : P[2]; if (y > bottom - 2) c = u < 0.1 ? P[2] : P[1]; if (y > bottom - 2 && u > 0.35) c = P[0];
      t.px(x, y, c); }
    f.blit(t, 0, 3, { mask: true, tint: () => P[0] }); f.blit(t, 0, 0); }
  for (let i = 0; i < Wd * Hd / 36; i++) { const x = (r() * Wd) | 0, y = (r() * Hd) | 0, c = f.get(x, y); if (c === P[4]) { f.px(x, y, P[5]); if (f.get(x - 1, y + 1) === P[4]) f.px(x - 1, y + 1, P[5]); } else if (c === P[3]) { f.px(x, y, P[2]); if (f.get(x + 1, y + 1) === P[3]) f.px(x + 1, y + 1, P[2]); } }
  b.blit(f); tuft(b, cx - th - 3, cx + th + 3, gy, r);
  return b;
}
function bush(flowers) {
  const b = new Bmp(46, 28), gy = 26, r = rng(flowers ? 47 : 43), f = new Bmp(46, 28);
  for (const [x, y, rx, ry, P] of [[12, gy - 6, 9, 6, F_DARK], [34, gy - 6, 9, 6, F_DARK], [23, gy - 8, 12, 8, F_MID], [13, gy - 10, 8, 6, F_MID], [33, gy - 11, 8, 6, F_MID], [22, gy - 15, 9, 6, F_LIT], [11, gy - 12, 5, 4, F_LIT], [31, gy - 14, 6, 4, F_LIT]]) clump(f, x, y, rx, ry, P, r, 1.3);
  f.each((x, y, c) => (c && y > gy ? 0 : undefined)); for (let x = 0; x < 46; x++) for (let y = gy + 1; y < 28; y++) f.d[y * 46 + x] = 0;
  ragged(f, r, 0.3); for (let x = 0; x < 46; x++) for (let y = gy + 1; y < 28; y++) f.d[y * 46 + x] = 0; b.blit(f);
  for (const x of [18, 23, 28]) { b.pxOn(x, gy, BK[1]); b.pxOn(x, gy - 1, BK[2]); }
  if (flowers) for (const [x, y, P] of [[9, gy - 12, PINK], [17, gy - 17, PINK], [26, gy - 19, PINK], [34, gy - 14, PINK], [22, gy - 10, PINK], [38, gy - 8, PINK], [13, gy - 5, PINK], [30, gy - 6, PINK]]) blossom(b, x, y, [P[0], P[2], P[3]], YEL[2]);
  tuft(b, 4, 41, gy, r);
  return done(b);
}
function fern() {
  // a crown of arching fronds: each a long pointed blade with a pale rib and a saw-toothed edge, the nearer ones lighter
  const b = new Bmp(44, 28), gy = 26, cx = 22, n = 26;
  const fr = (ex, ey, bend, P, Wm = 2.7) => layer(b, LF[0], t => { const pts = bez([cx, gy], [cx + ex * 0.45, gy + ey - bend], [cx + ex, gy + ey], n);
    pts.forEach(([x, y], i) => { const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(n, i + 1)], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l, up = ny < 0 ? 1 : -1;
      const u = i / n, hw = Wm * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)), 0.75) - (i % 3 === 0 ? 1 : 0);
      for (let j = -hw; j <= hw; j += 0.5) t.px(x + nx * j, y + ny * j, j * up > 0.4 ? P[2] : P[1]); });
    pts.forEach(([x, y], i) => { if (i > 1) t.px(x, y, P[3]); }); });
  const D = [LF[1], LF[2], LF[3], LF[3]], M = [LF[2], LF[3], LF[4], LF[5]], Lt = [LF[2], LF[4], LF[5], LF[6]];
  fr(-8, -20, 4, D); fr(10, -19, 4, D); fr(-19, -9, 9, D); fr(19, -8, 9, D);
  fr(1, -23, 1, M, 2.4); fr(-15, -15, 8, M); fr(16, -14, 8, M);
  fr(-19, -2, 9, Lt); fr(19, -1, 9, Lt); fr(-9, -11, 8, Lt, 2.2); fr(10, -10, 8, Lt, 2.2);
  for (const x of [19, 20, 21, 22, 23, 24, 25]) b.px(x, gy, LF[2]);
  return done(b);
}
function grassTuft() {
  const b = new Bmp(26, 14), gy = 12;
  for (const [x, h, lean, c] of [[3, 4, -1, TF[2]], [5, 7, -1, TF[3]], [7, 5, 0, TF[2]], [9, 10, -0.4, TF[4]], [11, 7, 1, TF[3]], [12, 5, 0, TF[2]], [14, 9, 0.6, TF[4]], [16, 6, 1, TF[2]], [18, 8, 1, TF[3]], [20, 4, 1, TF[2]], [22, 5, 1.4, TF[3]]]) for (let j = 0; j < h; j++) b.px(x + Math.round(lean * j * j / (h * 2.2)), gy - j, j === h - 1 ? TF[5] : j < 2 ? TF[1] : c);
  return done(b);
}
/** flowers standing in a little grass. kind 0: red and white; 1: yellow and violet */
function flowers(kind) {
  const b = new Bmp(30, 18), gy = 16, A = kind ? YEL : RED, B = kind ? VIO : [md('556'), md('777'), md('777')];
  for (let x = 2; x < 28; x++) { const h = 2 + ((x * 7) % 4); if (x % 2) for (let j = 0; j < h; j++) b.px(x + (j > 2 ? 1 : 0), gy - j, j === h - 1 ? TF[4] : j === 0 ? TF[1] : TF[3]); else b.px(x, gy, TF[2]); }
  const stem = (x, h, lean) => { let tx = x; for (let j = 0; j < h; j++) { tx = x + Math.round(lean * j * j / (h * 3)); b.px(tx, gy - j, j % 3 === 2 ? TF[3] : TF[2]); } if (h > 6) { b.px(tx + (lean < 0 ? 1 : -1), gy - Math.floor(h / 2), TF[4]); b.px(tx + (lean < 0 ? 2 : -2), gy - Math.floor(h / 2) - 1, TF[3]); } return [tx, gy - h]; };
  const cup = (x, h, lean, P) => { const [tx, ty] = stem(x, h, lean); b.px(tx - 1, ty, P[1]); b.px(tx, ty, P[1]); b.px(tx + 1, ty, P[0]); b.px(tx - 1, ty - 1, P[2]); b.px(tx, ty - 1, P[1]); b.px(tx + 1, ty - 1, P[1]); b.px(tx - 1, ty - 2, P[2]); b.px(tx + 1, ty - 2, P[1]); };
  const daisy = (x, h, lean, P, heart) => { const [tx, ty] = stem(x, h, lean); b.px(tx, ty - 2, P[2]); b.px(tx - 1, ty - 1, P[2]); b.px(tx + 1, ty - 1, P[1]); b.px(tx, ty, P[1]); b.px(tx, ty - 1, heart); };
  cup(6, 9, -1, A); daisy(11, 6, 0, B, kind ? YEL[2] : YEL[1]); cup(16, 12, 0.4, A); daisy(21, 8, 1, B, kind ? YEL[2] : YEL[1]); cup(25, 7, 1.4, A); daisy(3, 5, -1, B, kind ? YEL[2] : YEL[1]);
  return done(b);
}
function reeds() {
  // green bulrushes: long blades and brown heads
  const b = new Bmp(28, 32), gy = 30;
  for (const [x, h, lean, head, c] of [[4, 14, -1.2, 0, 3], [7, 22, -0.4, 1, 2], [10, 17, 0, 0, 4], [13, 25, 0.2, 1, 3], [16, 13, 0.6, 0, 2], [19, 20, 0.7, 1, 3], [22, 11, 1.2, 0, 4], [12, 9, -0.8, 0, 4], [17, 8, 1, 0, 3]]) { let tx = x; for (let j = 0; j < h; j++) { tx = x + Math.round(lean * j * j / (h * 4)); b.px(tx, gy - j, j < 2 ? LF[2] : j % 7 === 6 ? LF[c + 2] : LF[c + 1]); }
    if (head) { for (let j = 0; j < 6; j++) { b.px(tx, gy - h - j, BK[2]); b.px(tx + 1, gy - h - j, BK[1]); if (j > 0 && j < 5) b.px(tx - 1, gy - h - j, BK[3]); } b.px(tx, gy - h - 6, LF[4]); b.px(tx, gy - h - 7, LF[4]); }
    else { b.px(tx + (lean < 0 ? -1 : 1), gy - h, LF[c + 2]); b.px(tx + (lean < 0 ? -2 : 2), gy - h + 1, LF[c + 1]); } }
  for (const x of [5, 9, 12, 15, 18, 21]) { b.px(x, gy, LF[2]); b.px(x, gy - 1, LF[3]); }
  return done(b);
}
/** the lavender rock of the shore, clean, with moss on its shoulders and grass at its foot */
function rock(big) {
  const Wd = big ? 50 : 24, Hd = big ? 32 : 14, b = new Bmp(Wd, Hd), gy = Hd - 2, s = big ? 1 : 0.44, P = (x, y) => [1 + x * s, gy - y * (big ? 1 : 0.4)], r = rng(big ? 61 : 67);
  const A = P(2, 0), B = P(5, 13), Cc = P(15, 25), D = P(30, 27), E = P(42, 17), F = P(46, 0), G = P(13, 11), H = P(28, 15), I = P(37, 7), J = P(11, 0), K = P(34, 0), M = P(22, 26), N = P(20, 13);
  facet(b, [A, B, G, J], [RK[1], RK[3], RK[4]]); facet(b, [J, G, N, P(21, 0)], [RK[0], RK[2], RK[3]]); facet(b, [P(21, 0), N, H, I, K], [RK[0], RK[1], RK[3]]); facet(b, [K, I, H, E, F], [RK[0], RK[1], RK[2]]);
  facet(b, [B, Cc, M, N, G], [RK[2], RK[4], RK[5]]); facet(b, [M, D, E, H, N], [RK[1], RK[3], RK[5]]);
  if (big) { for (const [x, y] of [[9, gy - 5], [10, gy - 4], [10, gy - 3], [28, gy - 8], [29, gy - 7], [29, gy - 6], [30, gy - 5], [40, gy - 9], [40, gy - 8], [41, gy - 7]]) b.px(x, y, RK[0]);
    for (const [x, y, len] of [[10, gy - 20, 4], [17, gy - 17, 5], [5, gy - 7, 3], [15, gy - 5, 3], [35, gy - 14, 3]]) for (let i = 0; i < len; i++) { const g = b.get(x + i, y), k = RK.indexOf(g); if (k > 0 && k < 5) b.px(x + i, y, RK[k - 1]); } }
  // moss lying on the top and running a little way down the cracks
  const mossy = big ? [[8, 36, 3.6]] : [[5, 17, 1.6]];
  for (const [xa, xb, dep] of mossy) for (let x = xa; x <= xb; x++) { let top = 0; while (top < Hd && !b.get(x, top)) top++; const e = Math.min(x - xa, xb - x), d = Math.max(1, Math.round(dep * Math.min(1, (e + 1) / 4) + (r() < 0.3 ? 1 : 0) - (r() < 0.2 ? 1 : 0)));
    for (let j = 0; j < d; j++) if (b.get(x, top + j)) b.px(x, top + j, j === 0 ? TF[4] : j === d - 1 ? TF[1] : x < (xa + xb) / 2 ? TF[3] : TF[2]); }
  if (big) { for (const [x, y, n] of [[8, gy - 12, 3], [34, gy - 22, 2]]) for (let j = 0; j < n; j++) { b.pxOn(x + j, y + j, TF[2]); b.pxOn(x + j, y + j - 1, TF[3]); } blossom(b, 24, gy - 26, [PINK[0], PINK[2], PINK[3]], YEL[2]); }
  tuft(b, 1, Wd - 2, gy, r);
  return done(b);
}
function driftwood() {
  // the same bleached branch, with a shoot growing from it
  const b = new Bmp(44, 18), gy = 16, P = [WD[0], WD[1], WD[2], WD[3], WD[4]];
  limb(b, bez([3, gy - 3], [20, gy - 8], [40, gy - 3], 20), 2.8, 1.6, P); limb(b, [[24, gy - 6], [31, gy - 12]], 1.6, 0.8, P); limb(b, [[13, gy - 5], [9, gy - 10]], 1.4, 0.7, P);
  for (const [x, y] of [[8, gy - 4], [9, gy - 4], [16, gy - 6], [17, gy - 6], [18, gy - 6], [28, gy - 5], [29, gy - 5], [35, gy - 4]]) b.pxOn(x, y, WD[1]);
  b.ellipse(3.5, gy - 3, 1.6, 2.4, WD[4]); b.px(3, gy - 3, WD[2]);
  for (const [x, y, c] of [[31, gy - 13, LF[3]], [32, gy - 14, LF[4]], [33, gy - 15, LF[5]], [30, gy - 14, LF[4]], [29, gy - 15, LF[4]], [33, gy - 13, LF[3]], [34, gy - 13, LF[4]]]) b.px(x, y, c);
  tuft(b, 5, 12, gy, rng(5)); tuft(b, 30, 38, gy, rng(6));
  return done(b);
}
function shell() {
  const b = new Bmp(14, 9), P = [md('633'), md('744'), md('755'), md('766'), WH];
  for (let y = 1; y < 7; y++) { const half = [2, 4, 5, 5, 4, 2][y - 1]; for (let x = 7 - half; x <= 6 + half; x++) b.px(x, y, y < 3 ? P[3] : y < 5 ? P[2] : P[1]); }
  for (const x of [3, 5, 7, 9]) for (let y = 2; y < 6; y++) b.pxOn(x + (y > 3 ? (x < 6 ? 1 : 0) : 0), y, x === 5 ? P[4] : P[1]);
  b.px(6, 7, P[1]); b.px(7, 7, P[0]); b.px(4, 1, P[4]); b.px(5, 1, P[4]);
  return done(b);
}
/** A butterfly seen from the side: wings wide, half, shut, half. Anchor at its body. */
function butterfly(f) {
  const b = new Bmp(13, 11), cx = 6, cy = 6, Wg = [md('740'), md('760'), md('774')], spot = md('777');
  const rows = [
    ['.ab...ba.', 'abbc.cbba', 'abbbcbbba', '.abbcbba.', '..abcba..', '.abb.bba.', '.aa...aa.'],
    ['..ab.ba..', '.abbcbba.', '.abbcbba.', '..abcba..', '..abcba..', '..ab.ba..', '.........'],
    ['....a....', '...aba...', '...abc...', '...abc...', '...ab....', '...a.....', '.........'],
  ][f === 3 ? 1 : f];
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const ch = row[x]; if (ch === '.') continue; b.px(cx - 4 + x, cy - 4 + y, ch === 'a' ? Wg[0] : ch === 'b' ? Wg[1] : PO); } });
  if (f === 0) { b.px(cx - 3, cy - 3, Wg[2]); b.px(cx + 3, cy - 3, Wg[2]); b.px(cx - 2, cy - 2, spot); b.px(cx + 2, cy - 2, spot); } else if (f !== 2) { b.px(cx - 2, cy - 3, Wg[2]); b.px(cx + 2, cy - 3, Wg[2]); } else b.px(cx, cy - 2, Wg[2]);
  b.outline(PO); return [b, cx, cy];
}
function vineHang() {
  // living creepers: paired leaves all the way down, a flower or two
  const b = new Bmp(22, 58);
  const strand = (x0, len, P, ph) => { let x = x0; for (let y = 0; y < len; y++) { x = Math.round(x0 + Math.sin(y * 0.17 + ph) * 1.5); b.px(x, y, P[0]); if ((y + ((ph * 3) | 0)) % 5 === 0 && y > 1) { const d = (((y + ((ph * 3) | 0)) / 5) | 0) % 2 ? 1 : -1; b.px(x + d, y, P[2]); b.px(x + d * 2, y, P[3]); b.px(x + d, y + 1, P[1]); b.px(x + d * 2, y + 1, P[2]); b.px(x + d * 3, y + 1, P[3]); b.px(x + d * 2, y + 2, P[1]); } } b.px(x, len, P[2]); b.px(x - 1, len + 1, P[3]); b.px(x, len + 1, P[1]); return [x, len]; };
  strand(7, 38, [CF[1], CF[2], CF[3], CF[3]], 2); const [ex, ey] = strand(14, 50, [CF[2], CF[3], CF[4], CF[5]], 0.4); strand(10, 28, [CF[2], CF[3], CF[4], CF[5]], 4);
  blossom(b, ex + 1, ey - 12, [PINK[0], PINK[2], PINK[3]], YEL[2]); blossom(b, 8, 22, [VIO[0], VIO[1], VIO[2]], YEL[2]);
  return done(b, 'center', 'top');
}
function mossHang() {
  // green moss hanging in soft locks, each rounded at its tip, lit down its left side
  const b = new Bmp(40, 36), P = [CF[1], CF[2], CF[3], CF[4], CF[5]];
  const lock = (x0, w2, len, k) => { for (let y = 0; y < len; y++) { const hw = (w2 / 2) * Math.pow(1 - Math.pow(y / len, 2.4), 0.6), sway = Math.sin(y * 0.2 + x0) * 0.9 * (y / len), cxx = x0 + w2 / 2 + sway;
    for (let x = Math.round(cxx - hw); x <= Math.round(cxx + hw); x++) { const u = (x - cxx) / Math.max(0.6, hw); b.px(x, y, y > len - 3 ? P[k] : u < -0.45 ? P[k + 2] : u < 0.35 ? P[k + 1] : P[k]); } } };
  lock(1, 5, 11, 0); lock(12, 5, 15, 0); lock(22, 6, 19, 0); lock(32, 5, 12, 0);
  lock(4, 7, 23, 1); lock(15, 8, 29, 1); lock(26, 7, 24, 1); lock(9, 5, 14, 2); lock(21, 5, 16, 2);
  for (let x = 1; x < 39; x++) { b.px(x, 0, x % 4 === 1 ? P[3] : P[4]); if ((x * 3) % 5 < 3) b.px(x, 1, P[4]); }
  for (const [x, y] of [[7, 9], [18, 14], [29, 10], [19, 22], [8, 17], [30, 18]]) { b.pxOn(x, y, P[4]); b.pxOn(x + 1, y + 1, P[4]); }
  return done(b, 'center', 'top');
}

function sprites(sh) {
  const one = (name, f, o = {}) => sh.add('g.' + name, [f], { fps: 1, ...o });
  one('palm', palm(1)); one('palm_small', palm(0.62)); one('tree_round', treeRound());
  one('pine_big', done(pine(56, 102, 7, 71))); one('pine_small', done(pine(34, 58, 5, 73)));
  one('bush', bush(false)); one('bush_flower', bush(true)); one('fern', fern()); one('grass', grassTuft()); one('flowers', flowers(0)); one('flowers2', flowers(1));
  one('reeds', reeds()); one('rock_big', rock(true)); one('rock_small', rock(false)); one('driftwood', driftwood()); one('shell', shell());
  sh.add('g.butterfly', [0, 1, 2, 3].map(butterfly), { fps: 10, trim: false });
  one('vine_hang', vineHang()); one('moss_hang', mossHang());
}

export async function build() {
  const sh = new Sheet('coast', 512); sh.scale = 4; sh.maxW = 330; sh.bg = '#48b6ff';
  sprites(sh);
  return [{ custom: async (atlas, { save, path }) => {
    const out = {}; for (const [k, f] of Object.entries(TEX)) { out[k] = f(); save(out[k].toCanvas(), path.join('img/sprites/terrain', k + '.png')); }
    atlas.coast = Object.fromEntries(Object.entries(out).map(([k, b]) => [k, { file: 'terrain/' + k + '.png', w: b.w, h: b.h }]));
  } }, sh];
}
