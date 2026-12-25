/* Stage art: ground tiles, breakable obstacles, props and scrolling backdrops. */
'use strict';
const { S, Frame, BLACK, tile } = require('./forge');
const { rng } = require('./effects');
const { GLYPH } = require('./font');
const { cos, sin, round, hypot, abs, atan2, min, max, PI, floor } = Math;
const K = BLACK, W = 0x30;
const SW = 512, SH = 208;                              // a backdrop strip; it repeats sideways
const mod = (a, b) => ((a % b) + b) % b;

/* ---------- drawing helpers ---------- */
class Strip extends Frame {
  constructor(w = SW, h = SH) { super(w, h, 0, 0); this.wrap = true; }
  put(x, y, c, id) { if (y < 0 || y >= this.h) return; super.put(mod(floor(x), this.w), floor(y), c, id); }
  part(sdf, mat, o) { for (const k of [-this.w, 0, this.w]) super.part((x, y) => sdf(x - k, y), mat, o); this.clipped = false; return this; }
}
const rect = (f, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) f.put(x + i, y + j, typeof c === 'function' ? c(i, j) : c); };
const flat = c => ({ tones: [c, c], at: [2] });
/* Skies are banded with thinning scanlines, the way tile hardware fakes a gradient. */
const FADE = [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1];
function sky(f, stops, bottom = f.h) {
  for (let y = 0; y < bottom; y++) {
    let i = 0; while (i < stops.length - 1 && y >= stops[i + 1][0]) i++;
    const next = stops[i + 1], d = next ? next[0] - y : 99;
    const c = next && d <= 16 && FADE[16 - d] ? next[1] : stops[i][1];
    for (let x = 0; x < f.w; x++) f.px[y * f.w + x] = c;
  }
}
/* A skyline that joins up with itself: sums of whole-number waves. */
function ridge(seed, base, parts, w = SW) { const r = rng(seed), p = parts.map(([n, a]) => [n, a, r() * 2 * PI]); return x => base + p.reduce((t, [n, a, o]) => t + a * sin(x / w * 2 * PI * n + o), 0); }
function mass(f, top, tones, o = {}) {                 // fill below a skyline, lit along its upper edge
  for (let x = 0; x < f.w; x++) { const t = round(top(x)), s = top(x + 2) - top(x - 2); for (let y = max(0, t); y < (o.bottom || f.h); y++) { const d = y - t; let c = tones[0]; if (tones[1] !== undefined && d < (s < 0 ? o.lit || 5 : (o.lit || 5) * 0.5) + ((x * 7 + y * 3) % 5 < 2 ? 2 : 0)) c = tones[1]; if (d === 0 && tones[2] !== undefined) c = tones[2]; if (o.tex) { const q = o.tex(x, y, d, c); if (q !== undefined) c = q; } f.put(x, y, c); } }
}
const cloud = (f, x, y, s, tones, seed = 1) => { const r = rng(seed), g = []; for (let i = 0; i < 6; i++) g.push(S.circle(x + (i - 2.5) * 8 * s, y - (i % 2 ? 4 : 0) * s - r() * 5 * s, (6 + r() * 4 - abs(i - 2.5)) * s)); f.part(S.I(S.U(...g), (a, b) => b - y - 3 * s), { tones, at: [-0.05, 0.62] }, { R: 8 * s, line: null }); };
const stars = (f, n, seed, h, cs = [W, 0x10, 0x31]) => { const r = rng(seed); for (let i = 0; i < n; i++) f.put(floor(r() * f.w), floor(r() * h), cs[floor(r() * cs.length)]); };
const windows = (f, x, y, nx, ny, dx, dy, w, h, on, off, r, p = 0.5) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) rect(f, x + i * dx, y + j * dy, w, h, r() < p ? on : off); };
const box3 = (f, x, y, w, h, [d, m, l], line = K) => { rect(f, x, y, w, h, (i, j) => i === 0 || j === 0 || i === w - 1 || j === h - 1 ? line : j === 1 || i === w - 2 ? l : i === 1 || j === h - 2 ? d : m); };
const seg = (f, x0, y0, x1, y1, w, c) => { for (let k = 0; k < w; k++) f.line(round(x0) + k, round(y0), round(x1) + k, round(y1), c); };
/* Cobbles and cracked rock: nearest-point cells with a lit top edge. Repeats every pw x ph. */
function stone(pw, ph, n, seed, [dark, mid, light], o = {}) {
  const r = rng(seed), pts = []; for (let i = 0; i < n; i++) pts.push([((i + 0.5) / n * pw * 2.6 + r() * 9) % pw, r() * ph, r()]);
  const cell = (x, y) => { let a = 1e9, b = 1e9, k = 0; pts.forEach(([px, py], i) => { const dx = abs(mod(x - px + pw / 2, pw) - pw / 2), dy = abs(mod(y - py + ph / 2, ph) - ph / 2) * (o.squash || 1.25), d = hypot(dx, dy); if (d < a) { b = a; a = d; k = i; } else if (d < b) b = d; }); return [k, b - a]; };
  return (x, y) => { const [k, e] = cell(x, y); if (e < (o.gap || 1.5)) return o.line === undefined ? K : o.line; const [u, v] = [cell(x, y - 2), cell(x + 2, y)], [q, p] = [cell(x, y + 2), cell(x - 2, y)]; if (u[0] !== k || u[1] < 1.5 || v[0] !== k) return light; if (q[0] !== k || p[0] !== k) return dark; return pts[k][2] > 0.72 && (x + y) % 2 === 0 ? dark : mid; };
}

/* ---------- ground tiles ----------
   Each stage gets a 128 x 96 sheet of 16-pixel tiles:
   row 0-1  the walking surface, four columns wide, two tiles deep; then left and right edge overlays
   row 2-3  the rock below, four columns by two rows; then edge overlays for it
   row 4    pit liquid: four animation frames of surface, then its body
   row 5    ledges you can jump up through: left, middle, right */
function groundSheet(g) {
  const f = new Frame(128, 96, 0, 0);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) f.put(x, y, g.top(x, y));
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) f.put(x, 32 + y, g.fill(x, y + 32));
  for (let y = 0; y < 64; y++) { const w = g.edge ? g.edge(y) : 0; for (let i = 0; i <= w; i++) { const c = i === w ? K : -1; if (i < w) continue; f.put(64 + i, y, c); f.put(95 - i, y, c); f.put(64 + i + 1, y, g.shade[0]); f.put(95 - i - 1, y, g.shade[1]); } }
  for (let k = 0; k < 4; k++) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) f.put(k * 16 + x, 64 + y, g.fluid(x, y, k));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) f.put(64 + x, 64 + y, g.deep(x, y));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 48; x++) { const c = g.ledge(x, y); if (c >= 0) f.put(x, 80 + y, c); }
  return f;
}
const surf = (a, b, c, amp = 2) => (x, y, k) => { const t = round(3 + amp * sin((x / 16 + k / 4) * 2 * PI)); return y < t ? -1 : y === t ? c : y < t + 2 ? b : (y + x * 2 + k * 3) % 13 === 0 ? b : a; };
const plankLedge = ([d, m, l]) => (x, y) => { if (y > 7) return (x % 24 === 10 || x % 24 === 11) && y < 12 ? d : -1; if ((x === 0 || x === 47) || y === 0 || y === 7) return K; if (x % 12 === 0) return K; return y === 1 ? l : y > 5 ? d : (x + y * 5) % 11 === 0 ? d : m; };

const G = {};
{ // harbour: concrete quay on timber piles
  const slab = (x, y) => x % 32 === 0 && y > 2 && y < 12 ? 0x00 : y === 0 ? K : y < 3 ? W : y === 3 ? 0x10 : y < 10 ? ((x * 5 + y * 11) % 37 === 0 ? 0x00 : 0x10) : y < 12 ? 0x00 : y === 12 ? K : null;
  const piles = (x, y) => { const p = x % 32; if (y % 32 > 20 && y % 32 < 26) return y % 32 === 21 || y % 32 === 25 ? K : 0x07; if (p > 5 && p < 17) return p === 6 || p === 16 ? K : p < 9 ? 0x07 : p > 13 ? 0x27 : (x * 3 + y) % 9 === 0 ? 0x07 : 0x17; return (x + y * 2) % 7 === 0 && y % 3 === 0 ? 0x01 : K; };
  G.harbor = { top: (x, y) => { const c = slab(x, y); return c === null ? piles(x, y) : c; }, fill: piles, shade: [0x00, W], fluid: surf(0x01, 0x11, W), deep: (x, y) => (x * 3 + y * 5) % 23 === 0 ? 0x11 : 0x01, ledge: plankLedge([0x07, 0x17, 0x27]) };
}
{ // swamp: mossy bank over packed roots
  const mud = stone(64, 64, 15, 11, [0x08, 0x07, 0x17], { squash: 1.7 }), blade = [3, 5, 2, 6, 4, 7, 3, 5, 6, 2, 4, 6, 3, 7, 5, 4];
  G.swamp = { top: (x, y) => { const d = 6 + blade[(x * 5) % 16]; if (y === 0) return x % 5 === 2 ? -1 : K; if (y === 1 && x % 5 === 2) return K; if (y < 3) return 0x2A; if (y < d) return (x + y) % 3 === 0 ? 0x2A : 0x1A; if (y === d) return K; if (y < d + 3) return 0x0A; return mud(x, y); }, fill: mud, shade: [0x08, 0x17], fluid: (x, y, k) => { const t = 3 + (((x >> 2) + k) % 4 === 0 ? 1 : 0); if (y < t) return ((x === 5 && k === 1) || (x === 11 && k === 3)) && y === t - 1 ? 0x29 : -1; return y === t ? 0x39 : y < t + 3 ? 0x29 : (x * 3 + y * 7 + k * 5) % 19 === 0 ? 0x29 : 0x19; }, deep: (x, y) => (x * 5 + y * 3) % 17 === 0 ? 0x19 : 0x09, ledge: plankLedge([0x07, 0x08, 0x18]) };
}
{ // canyon: banded red rock
  const rock = stone(64, 64, 13, 23, [0x07, 0x17, 0x27], { squash: 1.9 });
  G.canyon = { top: (x, y) => { const lip = 5 + [0, 1, 1, 2, 1, 0, 0, 1][(x >> 1) % 8]; return y === 0 ? K : y < 3 ? 0x37 : y < lip ? 0x27 : y === lip ? K : rock(x, y); }, fill: rock, shade: [0x07, 0x37], fluid: (x, y) => { const p = abs(x % 8 - 4); return y < p * 3 ? -1 : y < p * 3 + 2 ? K : p < 2 ? 0x37 : 0x17; }, deep: () => 0x07, ledge: (x, y) => { const b = 9 - abs((x % 16) - 8) * 0.5; return y === 0 && x > 0 && x < 47 ? K : y > b ? -1 : y > b - 1 || x === 0 || x === 47 ? K : y < 3 ? 0x37 : y < 5 ? 0x27 : 0x17; } };
}
{ // snowfield over blue ice
  const ice = stone(64, 64, 12, 37, [0x01, 0x11, 0x21], { squash: 1.1, gap: 1.2, line: 0x01 }), cap = x => 7 + round(2.6 * sin(x / 64 * 2 * PI * 3) + 1.6 * sin(x / 64 * 2 * PI * 5 + 1));
  G.snow = { top: (x, y) => y === 0 ? 0x31 : y < cap(x) - 2 ? W : y < cap(x) ? 0x31 : y === cap(x) ? 0x21 : ice(x, y), fill: ice, shade: [0x01, 0x31], fluid: surf(0x0C, 0x1C, 0x3C, 1.4), deep: (x, y) => (x * 3 + y * 5) % 29 === 0 ? 0x1C : 0x0C, ledge: (x, y) => { const b = 8 + ((x * 7) % 5 < 2 ? 3 : 0) - (x % 12 < 2 ? 2 : 0); return y > b ? -1 : y === b || x === 0 || x === 47 ? K : y < 4 ? W : y < 6 ? 0x31 : 0x21; } };
}
{ // city: street, kerb and brick sewer
  const brick = (x, y) => { const r = floor(y / 8), u = (x + (r % 2) * 8) % 16; return y % 8 === 7 || u === 15 ? K : y % 8 === 0 ? 0x14 : (x * 7 + y * 13) % 31 === 0 ? K : u < 2 ? 0x04 : 0x04; };
  G.city = { top: (x, y) => y === 0 ? K : y < 2 ? W : y < 6 ? (x % 16 === 0 ? 0x00 : 0x10) : y === 6 ? K : y < 14 ? (y === 9 || y === 10 ? (x % 32 < 18 ? 0x28 : 0x00) : (x * 5 + y * 3) % 29 === 0 ? 0x10 : 0x00) : y === 14 ? K : brick(x, y), fill: brick, shade: [0x04, 0x14], fluid: surf(0x0C, 0x1B, 0x2B, 1.4), deep: (x, y) => (x * 3 + y * 5) % 23 === 0 ? 0x1B : 0x0C, ledge: (x, y) => y > 6 ? ((x + y) % 16 === 8 || (x - y + 48) % 16 === 8) && y < 13 ? 0x00 : -1 : x === 0 || x === 47 || y === 0 || y === 6 ? K : y < 3 ? 0x25 : 0x15 };
}
{ // factory: riveted deck plate
  const plate = (x, y) => { const u = x % 32, v = y % 32; return u === 0 || v === 0 ? K : u === 31 || v === 1 ? 0x10 : u === 1 || v === 31 ? 0x07 : (u === 4 || u === 28) && (v === 4 || v === 28) ? 0x10 : (u === 5 || u === 29) && (v === 5 || v === 29) ? K : (u + v) % 16 === 0 && u > 8 && u < 24 && v > 8 && v < 24 ? 0x07 : 0x00; };
  G.factory = { top: (x, y) => y === 0 ? K : y < 3 ? W : y < 8 ? ((x + y) % 16 < 8 ? 0x28 : K) : y === 8 ? K : y === 9 ? 0x10 : plate(x, y), fill: plate, shade: [0x07, 0x10], fluid: (x, y, k) => { const t = round(3 + 1.6 * sin((x / 16 + k / 4) * 2 * PI)); return y < t ? -1 : y < t + 2 ? 0x38 : y < t + 5 ? 0x27 : (x * 3 + y * 5 + k * 7) % 11 < 2 ? 0x27 : 0x16; }, deep: (x, y) => (x * 3 + y * 5) % 13 === 0 ? 0x27 : 0x16, ledge: (x, y) => y > 6 ? (x % 16 > 5 && x % 16 < 10 && y < 14 ? (x % 16 === 6 || x % 16 === 9 ? K : 0x00) : -1) : x === 0 || x === 47 || y === 0 || y === 6 ? K : y === 1 ? W : (x + y) % 8 < 4 ? 0x00 : 0x10 };
}

/* ---------- obstacles: whole, cracked, rubble ---------- */
const stone3 = { tones: [0x07, 0x17, 0x37], at: [-0.05, 0.7], tex: tile(['+..-..+.', '..-...-.', '.+...+..', '-...-...'], 0.16) };
const grey3 = { tones: [0x00, 0x10, W], at: [-0.05, 0.72], tex: tile(['+..-..+.', '..-...-.', '.+...+..'], 0.12) };
const ice3 = { tones: [0x11, 0x21, W], at: [0, 0.7], tex: tile(['+.......', '.+....-.', '..+..-..', '.....-..'], 0.3) };
const wood3 = { tones: [0x07, 0x17, 0x27], at: [-0.05, 0.7], tex: tile(['++--..', '......', '.--++.', '......'], 0.14) };
const crack = (g, x, y, seed, len = 5) => { const r = rng(seed), f = { line: (a, b, c, d) => { const n = max(abs(c - a), abs(d - b), 1); for (let i = 0; i <= n; i++) { const X = round(a + (c - a) * i / n), Y = round(b + (d - b) * i / n); if (g.at(X + g.ax, Y + g.ay) >= 0) g.put(X, Y, K); } } }; let a = PI / 2 + r() - 0.5; for (let i = 0; i < len; i++) { const nx = x + cos(a) * 6, ny = y + sin(a) * 6; f.line(round(x), round(y), round(nx), round(ny), K); if (r() < 0.6) f.line(round(nx), round(ny), round(nx + (r() - 0.5) * 9), round(ny + r() * 6), K); x = nx; y = ny; a += (r() - 0.5) * 1.8; } };
function rubble(f, w, mat, seed) { const r = rng(seed); for (let i = 0; i < 7; i++) { const x = -w / 2 + 4 + r() * (w - 8), q = 3 + r() * 4; f.part(S.I(S.poly([[x - q, 0], [x - q * 0.7, -q * 1.1], [x + q * 0.3, -q * 1.5], [x + q, -q * 0.4], [x + q, 0]]), (a, b) => b + 1), mat, { R: 4 }); } }
const three = (w, h, draw, mat, seed) => [0, 1, 2].map(i => { const f = new Frame(w + 4, h + 4, (w + 4) >> 1, h + 2); f.floor = true; if (i === 2) rubble(f, w, mat, seed); else { draw(f, i); if (i) { crack(f, -w * 0.16, -h + 5, seed, floor(h / 7)); crack(f, w * 0.22, -h * 0.7, seed + 5, floor(h / 9)); } } f.clipped = false; return f; });
const container = (c, w = 56, h = 28) => (f) => { box3(f, -w / 2, -h, w, h, c); for (let x = -w / 2 + 5; x < w / 2 - 4; x += 4) { rect(f, x, -h + 4, 1, h - 8, K); rect(f, x + 1, -h + 4, 1, h - 8, c[2]); } rect(f, -w / 2 + 2, -h + 2, w - 4, 1, c[2]); };
const OB = {
  crate: three(32, 32, f => { box3(f, -16, -32, 32, 32, [0x07, 0x17, 0x27]); for (const y of [-31, -8]) rect(f, -15, y, 30, 7, (i, j) => j === 0 ? 0x27 : j === 6 ? K : (i * 3 + j * 5) % 13 === 0 ? 0x07 : 0x17); seg(f, -13, -10, 10, -24, 4, 0x27); seg(f, -13, -10, 10, -24, 1, K); seg(f, -9, -10, 14, -24, 1, K); for (const [x, y] of [[-13, -29], [12, -29], [-13, -5], [12, -5]]) f.put(x, y, K); }, wood3, 3),
  containerA: three(56, 28, container([0x0C, 0x1C, 0x2C]), grey3, 5),
  containerB: three(56, 28, container([0x17, 0x27, 0x38]), grey3, 6),
  stack: three(56, 56, f => { container([0x04, 0x14, 0x25])(f); const g = new Frame(60, 60, 30, 58); container([0x0C, 0x1C, 0x2C])(g); for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) { const c = g.px[y * 60 + x]; if (c >= 0) f.put(x - 30, y - 58 - 28, c); } }, grey3, 7),
  boulder: three(40, 34, f => f.part(S.SU(5, S.circle(-6, -13, 14), S.circle(9, -11, 11), S.ell(0, -22, 10, 9)), stone3, { R: 13 }), stone3, 9),
  mossrock: three(44, 36, f => { f.part(S.SU(5, S.circle(-7, -14, 15), S.circle(10, -11, 11), S.ell(1, -24, 11, 9)), { ...grey3, tones: [0x00, 0x00, 0x10] }, { R: 13 }); f.paint((x, y, c) => c >= 0 && c !== K && y < -25 + 4 * sin(x * 0.7) + abs(x) * 0.35 ? ((x + y) & 1 ? 0x2A : 0x1A) : undefined); }, grey3, 10),
  log: three(64, 26, f => { f.part(S.cap(-20, -13, 11, 20, -13, 11), wood3, { R: 10 }); f.part(S.ell(25, -13, 6, 11.5), { tones: [0x17, 0x27, 0x37], at: [-0.3, 0.6] }, { R: 6 }); f.part(S.sub(S.ell(25, -13, 3.6, 7), S.ell(25, -13, 2.4, 5)), flat(0x07), { line: null }); f.part(S.cap(-10, -23, 3, -14, -26, 2), wood3, { R: 3 }); f.paint((x, y, c) => c >= 0 && c !== K && y < -20 + 2 * sin(x) && x < 14 ? 0x1A : undefined); }, wood3, 11),
  hut: three(48, 48, f => { box3(f, -19, -30, 38, 30, [0x07, 0x18, 0x28]); for (let y = -26; y < -2; y += 5) rect(f, -18, y, 36, 1, 0x07); rect(f, -4, -20, 11, 20, K); rect(f, -3, -19, 9, 19, 0x07); rect(f, -14, -23, 7, 7, (i, j) => i % 6 === 0 || j % 6 === 0 ? K : 0x28); f.part(S.poly([[-24, -27], [0, -47], [24, -27], [20, -24], [-20, -24]]), { tones: [0x08, 0x18, 0x28], at: [-0.1, 0.6], tex: tile(['+-', '+-', '-+'], 0.25) }, { R: 8 }); }, wood3, 12),
  pillar: three(32, 56, f => f.part(S.SU(4, S.ell(0, -48, 14, 8), S.ell(1, -34, 9, 14), S.ell(-1, -18, 11, 13), S.ell(0, -4, 15, 9)), { ...stone3, tex: (x, y) => (y % 9 === 0 ? -0.5 : 0) + stone3.tex(x, y) }, { R: 10 }), stone3, 13),
  hive: three(44, 48, f => { f.part(S.SU(4, S.ell(0, -36, 12, 11), S.ell(1, -20, 17, 13), S.ell(0, -5, 20, 10)), { tones: [0x07, 0x28, 0x38], at: [-0.05, 0.72], tex: (x, y) => mod(y, 6) === 0 ? -0.55 : 0 }, { R: 12 }); for (const [x, y, r] of [[3, -20, 5], [-9, -9, 3], [-3, -36, 3]]) f.part(S.ell(x, y, r, r * 0.8), flat(K)); }, stone3, 14),
  iceblock: three(36, 36, f => { f.part(S.poly([[-17, 0], [-18, -30], [-12, -36], [14, -35], [18, -28], [17, 0]]), ice3, { R: 8 }); seg(f, -10, -28, -2, -32, 1, W); seg(f, 2, -12, 10, -20, 1, W); seg(f, 4, -12, 12, -20, 1, W); }, ice3, 15),
  snowman: three(36, 48, f => { const sn = { tones: [0x21, 0x31, W], at: [-0.05, 0.45] }; f.part(S.circle(0, -12, 14), sn, { R: 13 }); f.part(S.circle(0, -29, 10), sn, { R: 9 }); f.part(S.box(-8, -38, 8, -36), flat(K)); f.part(S.box(-5, -47, 5, -38), { tones: [K, 0x03, 0x13], at: [0, 0.8] }, { R: 4 }); f.stamp(['#..#'], 0, -31, { '#': K }); f.stamp(['#ooo', '.#oo', '...#'], 4, -29, { '#': 0x17, o: 0x27 }); f.stamp(['#....#', '.####.'], -1, -25, { '#': K }); for (const y of [-17, -11]) f.stamp(['##', '##'], 3, y, { '#': K }); seg(f, -13, -16, -17, -24, 1, 0x07); seg(f, 12, -17, 16, -23, 1, 0x07); }, ice3, 16),
  house: three(48, 44, f => { box3(f, -21, -27, 42, 27, [0x04, 0x14, 0x25]); rect(f, -4, -15, 9, 15, K); rect(f, -3, -14, 7, 14, 0x04); for (const x of [-17, 9]) rect(f, x, -21, 9, 9, (i, j) => i % 4 === 0 || j % 4 === 0 ? K : 0x38); f.part(S.poly([[-24, -25], [-17, -42], [17, -42], [24, -25]]), { tones: [0x03, 0x13, 0x23], at: [-0.1, 0.7], tex: tile(['+-..', '..+-'], 0.3) }, { R: 6 }); rect(f, 8, -44, 6, 9, (i, j) => i === 0 || i === 5 || j === 0 ? K : 0x14); }, grey3, 17),
  tower: three(44, 80, f => { box3(f, -20, -74, 40, 74, [0x0C, 0x1C, 0x2C]); const r = rng(4); for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) rect(f, -16 + i * 9, -68 + j * 10, 6, 6, (a, b) => a === 5 || b === 5 ? K : (i * 3 + j * 5) % 4 ? 0x38 : 0x0C); rect(f, -6, -9, 13, 9, (i, j) => i === 0 || i === 12 || j === 0 || i === 6 ? K : 0x28); seg(f, 10, -80, 10, -74, 1, 0x10); rect(f, -14, -79, 12, 5, (i, j) => j === 0 || i === 0 || i === 11 ? K : 0x10); }, grey3, 18),
  billboard: three(56, 58, f => { for (const x of [-16, 13]) rect(f, x, -26, 5, 26, (i) => i === 0 || i === 4 ? K : 0x10); box3(f, -28, -58, 56, 34, [0x00, 0x10, W]); rect(f, -25, -55, 50, 28, 0x02); f.part(S.sub(S.circle(-1, -47, 6.5), S.circle(2.5, -49, 5.5)), { tones: [0x28, 0x28, 0x38], at: [0, 0.6] }, { R: 3 }); for (const [x, y] of [[-18, -51], [16, -46], [12, -52], [-14, -44]]) f.put(x, y, W); [...'CURFEW'].forEach((c, i) => f.stamp(GLYPH[c], -24 + i * 8, -37, { '#': W })); }, grey3, 19),
  barrel: three(24, 32, f => { f.part(S.box(-10, -30, 10, 0), { tones: [0x06, 0x16, 0x26], at: [-0.1, 0.72] }, { R: 9 }); for (const y of [-31, -21, -11]) rect(f, -11, y, 22, 2, (i, j) => j ? K : 0x26); f.stamp(['...#...', '..#y#..', '.#yyy#.', '.#y#y#.', '#yy#yy#', '#######'], -4, -19, { '#': K, y: 0x28 }); }, grey3, 20),
  cage: three(36, 42, f => { f.part(S.poly([[-18, -32], [0, -42], [18, -32]]), { tones: [0x00, 0x10, W], at: [0, 0.75] }, { R: 4 }); rect(f, -17, -32, 34, 32, (i, j) => i === 0 || i === 33 || j === 0 || j === 31 ? K : j < 3 || j > 28 ? 0x10 : i % 6 === 3 ? 0x10 : i % 6 === 4 ? 0x00 : -1); rect(f, 9, -20, 7, 8, (i, j) => i === 0 || j === 0 || i === 6 || j === 7 ? K : 0x28); }, grey3, 22),
  pipes: three(40, 52, f => { const p = { tones: [0x07, 0x17, 0x37], at: [-0.1, 0.72] }; f.part(S.cap(-10, 4, 8, -10, -40, 8), p, { R: 7 }); f.part(S.cap(9, 4, 8, 9, -28, 8), p, { R: 7 }); for (const [x, y] of [[-10, -34], [-10, -12], [9, -22], [9, -8]]) box3(f, x - 10, y - 3, 20, 6, [0x07, 0x17, 0x37]); f.part(S.circle(-10, -44, 6), { tones: [0x06, 0x16, 0x26], at: [0, 0.7] }, { R: 4 }); f.part(S.circle(-10, -44, 2), flat(K)); }, grey3, 21),
};
/* ---------- fixtures ---------- */
/* A conveyor: dark rubber with bright arrows pointing the way it drags you, over turning rollers. */
const belt = (k, left) => { const f = new Frame(16, 16, 0, 0); rect(f, 0, 0, 16, 16, (i, j) => {
  const a = left ? 15 - i : i, d = Math.abs(j - 4), x = a - 7.5, y = j - 11, r = Math.hypot(x, y);
  if (j === 0 || j === 7 || j === 15) return K;
  if (j === 1) return 0x10;
  if (j < 7) return (a + d - k * 4 + 32) % 16 < 5 ? 0x30 : 0x00;
  if (r > 4.2) return 0x07;
  if (r > 3.2) return K;
  const turn = k * Math.PI / 4; return Math.abs(x * Math.sin(turn) - y * Math.cos(turn)) < 0.9 ? 0x00 : 0x10;
}); f.clipped = false; return f; };
const FIX = {
  totem: [0, 1, 2].map(i => { const f = new Frame(40, 72, 20, 70); f.floor = true; const w = i ? wood3 : { ...wood3, tones: [K, 0x07, 0x17] };
    f.part(S.box(-9, -38, 9, 2), w, { R: 7 }); f.part(S.poly([[-17, -34], [-9, -38], [-9, -26]]), w, { R: 4 }); f.part(S.poly([[17, -34], [9, -38], [9, -26]]), w, { R: 4 });
    const e = i ? '#' : 'd'; f.stamp(['.####....####.', '#yyyy#..#yyyy#', '#yy#y#..#y#yy#', '.####....####.', '......##......', '.....#dd#.....', '.############.', '#w#ww#ww#ww#w#', '#ww#ww#ww#ww##', '.############.'].map(r => i ? r : r.replace(/y/g, 'k')), -7, -33, { '#': K, y: i === 1 ? 0x28 : 0x38, k: 0x07, d: 0x07, w: 0x37 }); rect(f, -8, -14, 16, 2, K); rect(f, -8, -8, 16, 2, K);
    f.part(S.poly([[-11, -39], [11, -39], [8, -45], [-8, -45]]), { tones: [0x00, 0x10, W], at: [0, 0.7] }, { R: 4 });
    if (i) { const h = i === 1 ? 20 : 17, s = i === 1 ? 2 : -2; f.part(S.poly([[-7, -46], [-6 - s, -53], [-2, -52], [s, -46 - h], [4, -53], [7 - s, -56], [7, -46]]), { tones: [0x16, 0x27, 0x38], at: [-0.2, 0.55] }, { R: 6, line: 0x06 }); } f.clipped = false; return f; }),
  crusher: [(() => { const f = new Frame(52, 180, 26, 178); rect(f, -8, -178, 16, 146, (i, j) => i === 0 || i === 15 ? K : i < 5 ? 0x00 : i > 11 ? W : 0x10); for (let y = -170; y < -36; y += 14) rect(f, -8, y, 16, 1, K); box3(f, -24, -34, 48, 32, [0x00, 0x10, W]); rect(f, -23, -14, 46, 9, (i, j) => (i + j) % 12 < 6 ? 0x28 : K); for (const x of [-19, 16]) rect(f, x, -28, 3, 3, K); for (let x = -24; x < 24; x += 8) for (let j = 0; j < 5; j++) for (let q = j; q < 8 - j; q++) f.put(x + q, -3 + j, j === 4 || q === j || q === 7 - j ? K : 0x10); f.clipped = false; return f; })()],
  belt: [0, 1, 2, 3].map(k => belt(k, false)), beltl: [0, 1, 2, 3].map(k => belt(k, true)),
};
/* The little fuzzies everybody keeps locking up. */
const fuzz = (c, pose) => { const f = new Frame(24, 24, 12, 22), y = pose === 1 ? -4 : 0, t = [[0x04, 0x14, 0x25], [0x0C, 0x1C, 0x2C], [0x17, 0x27, 0x38]][c]; f.part(S.SU(2, S.circle(0, -8 + y, 7), S.circle(-4, -14 + y, 2.6), S.circle(4, -14 + y, 2.6)), { tones: t, at: [-0.05, 0.7], tex: tile(['+.-', '.+.', '-.+'], 0.24) }, { R: 7 }); f.stamp(['##..##', 'w#..w#', '##..##'], -2, -11 + y, { '#': K, w: W }); f.stamp(pose === 2 ? ['.####.', '..##..'] : ['..##..'], -2, -6 + y, { '#': K }); for (const s of [-4, 3]) { f.line(s, -2 + y, s + (pose ? s / 3 : 0), 0 + y, K); f.line(s + 1, -2 + y, s + 1 + (pose ? s / 3 : 0), 0 + y, K); } if (pose === 2) { f.line(-8, -10, -10, -15, K); f.line(8, -10, 10, -15, K); } f.clipped = false; return f; };
const FUZZY = Object.fromEntries(['pink', 'teal', 'gold'].map((n, c) => [n, [0, 1, 2].map(p => fuzz(c, p))]));
module.exports = { FIX, FUZZY, Strip, rect, flat, sky, ridge, mass, cloud, stars, windows, box3, seg, stone, groundSheet, G, OB, SW, SH, mod, stone3, grey3, ice3, wood3 };
if (require.main === module) {
  const { writePNG } = require('./forge');
  const w = 560, h = 780, px = new Int16Array(w * h).fill(0x02), blit = (f, X, Y) => { for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const c = f.px[y * f.w + x]; if (c >= 0 && X + x < w && Y + y < h) px[(Y + y) * w + X + x] = c; } };
  Object.values(G).forEach((g, i) => blit(groundSheet(g), 4 + (i % 4) * 136, 4 + floor(i / 4) * 102));
  let X = 4, Y = 214, H = 0; for (const [n, fr] of Object.entries({ ...OB, ...FIX, ...FUZZY })) { if (X + fr[0].w * fr.length > w) { X = 4; Y += H + 4; H = 0; } for (const f of fr) { blit(f, X, Y); X += f.w; } X += 6; H = max(H, fr[0].h); }
  writePNG(process.argv[2], w, h, px, 2); console.log('to', Y + H);
}
