// The skins of the 3D city, painted when the level loads: colour, how much of a spot is glass, and the relief that catches the light.
// Each one is a square tile that repeats: `w` x `h` metres, holding `nx` x `ny` windows. Colours are near white: every house brings its own tint.
const T = 512;
export const SKIN = { stone: 0, ribbon: 1, curtain: 2, fins: 3, brace: 4, pods: 5, balcony: 6, panel: 7, shop: 8, roof: 9, gold: 10, pyramid: 11, brick: 12, grid: 13, plain: 14, block: 15 };
export const TILE = {      // metres, windows across and up
  stone: [12.8, 14.4, 4, 4], ribbon: [12.8, 14.4, 4, 4], curtain: [12.8, 14.4, 8, 4], fins: [12.8, 14.4, 8, 4], brace: [12.8, 14.4, 8, 4], pods: [12.8, 14.4, 4, 4], balcony: [12.8, 13.2, 4, 4], panel: [12.8, 14.4, 4, 4],
  shop: [12.8, 7.2, 2, 1], roof: [14, 14, 1, 1], gold: [48, 60, 12, 10], pyramid: [96, 96, 16, 16], brick: [12.8, 13.6, 4, 4], grid: [12.8, 14.4, 4, 4], plain: [8, 8, 1, 1], block: [8, 6, 1, 1],
};
const rnd = seed => () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const g = v => `rgb(${v},${v},${v})`;

class Skin {
  constructor(name) {
    this.name = name; [this.w, this.h, this.nx, this.ny] = TILE[name]; this.r = rnd(SKIN[name] * 977 + 5);
    const mk = c => { const k = document.createElement('canvas'); k.width = k.height = T; const x = k.getContext('2d', { willReadFrequently: true }); x.fillStyle = c; x.fillRect(0, 0, T, T); x.scale(T / this.w, T / this.h); return x; };
    this.c = mk('#e2e0e4'); this.z = mk(g(128)); this.m = mk('#000');      // colour, height, glass
  }
  /** A flat piece in metres, y from the top of the tile: colour, height (128 = the wall), glass or not. */
  box(x, y, w, h, c, z = null, glass = 0) { if (c) { this.c.fillStyle = c; this.c.fillRect(x, y, w, h); } if (z !== null) { this.z.fillStyle = g(z); this.z.fillRect(x, y, w, h); } this.m.fillStyle = glass ? '#fff' : '#000'; this.m.fillRect(x, y, w, h); }
  round(x, y, w, h, r, c, z, glass = 0) { for (const [k, f] of [[this.c, c], [this.z, g(z)], [this.m, glass ? '#fff' : '#000']]) { k.fillStyle = f; k.beginPath(); k.roundRect(x, y, w, h, r); k.fill(); } }
  line(pts, w, c, z) { for (const [k, f] of [[this.c, c], [this.z, g(z)], [this.m, '#000']]) { k.strokeStyle = f; k.lineWidth = w; k.beginPath(); pts.forEach(([x, y], i) => i ? k.lineTo(x, y) : k.moveTo(x, y)); k.stroke(); } }
  /** Soft shade: a strip that fades out downwards (below a ledge) or in any other direction. */
  shade(x, y, w, h, a, dir = 'down', col = '20,16,44') { const G = dir === 'down' ? this.c.createLinearGradient(0, y, 0, y + h) : dir === 'up' ? this.c.createLinearGradient(0, y + h, 0, y) : dir === 'right' ? this.c.createLinearGradient(x, 0, x + w, 0) : this.c.createLinearGradient(x + w, 0, x, 0); G.addColorStop(0, `rgba(${col},${a})`); G.addColorStop(1, `rgba(${col},0)`); this.c.fillStyle = G; this.c.fillRect(x, y, w, h); }
  /** Weather and small differences from slab to slab. */
  worn(a = 0.05, n = 240) { for (let i = 0; i < n; i++) { const x = this.r() * this.w, y = this.r() * this.h, w = 0.2 + this.r() * 1.6, h = 0.3 + this.r() * 2.4; this.c.fillStyle = this.r() < 0.5 ? `rgba(30,24,50,${a * this.r()})` : `rgba(255,255,255,${a * this.r()})`; this.c.fillRect(x, y, w, h); } for (let i = 0; i < 26; i++) { const x = this.r() * this.w, y = this.r() * this.h; this.shade(x, y, 0.12 + this.r() * 0.3, 1.4 + this.r() * 2.6, 0.1 * this.r()); } }
  each(f) { const W = this.w / this.nx, H = this.h / this.ny; for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) f(i * W, j * H, W, H, i, j); }
  /** Colour + glass, and relief as a direction + hollows, as bytes. Rows run from the bottom up, as walls do. */
  data() {
    const read = x => x.getImageData(0, 0, T, T).data, c = read(this.c), z = read(this.z), m = read(this.m), A = new Uint8Array(T * T * 4), B = new Uint8Array(T * T * 4), Z = (x, y) => z[((y + T) % T * T + (x + T) % T) * 4];
    // hollows are darker: compare each spot with its wider surroundings
    const wide = new Float32Array(T * T), R = 7, tmp = new Float32Array(T * T); for (let y = 0; y < T; y++) { let s = 0; for (let i = -R; i <= R; i++) s += Z(i, y); for (let x = 0; x < T; x++) { tmp[y * T + x] = s; s += Z(x + R + 1, y) - Z(x - R, y); } } for (let x = 0; x < T; x++) { let s = 0; for (let i = -R; i <= R; i++) s += tmp[(i + T) % T * T + x]; for (let y = 0; y < T; y++) { wide[y * T + x] = s / (2 * R + 1) ** 2; s += tmp[(y + R + 1) % T * T + x] - tmp[(y - R + T) % T * T + x]; } }
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const i = (y * T + x) * 4, o = ((T - 1 - y) * T + x) * 4; A[o] = c[i]; A[o + 1] = c[i + 1]; A[o + 2] = c[i + 2]; A[o + 3] = m[i];
      const dx = (Z(x + 1, y) - Z(x - 1, y)) * 0.028, dy = (Z(x, y + 1) - Z(x, y - 1)) * 0.028, l = Math.hypot(dx, dy, 1); B[o] = 127.5 - 127.5 * dx / l; B[o + 1] = 127.5 + 127.5 * dy / l; B[o + 2] = Math.max(0, Math.min(255, 255 - Math.max(0, wide[y * T + x] - z[i]) * 2.6)); B[o + 3] = z[i];
    } return [A, B];
  }
}

const GLASS = ['#5d6c8c', '#66769a', '#58678a', '#6b7a9c'], dark = '#3b3a56';
const paint = {
  // cut stone, windows with sills and lintels
  stone(S) { for (let y = 0; y < 14.4; y += 0.9) for (let x = (Math.round(y / 0.9) % 2) * 0.8; x < 13; x += 1.6) { const v = 214 + S.r() * 26 | 0; S.box(x + 0.03, y + 0.03, 1.54, 0.84, `rgb(${v},${v - 4},${v - 2})`, 128); S.box(x - 0.8 + 0.03, y + 0.03, 0.74, 0.84, null, 128); } S.worn();
    S.each((x, y, W, H) => { S.shade(x + 0.6, y + 2.92, W - 1.2, 0.5, 0.35); S.box(x + 0.62, y + 0.42, W - 1.24, 0.3, '#f4f1ee', 176); S.box(x + 0.78, y + 0.72, W - 1.56, 2.1, dark, 60); S.box(x + 0.88, y + 0.82, 0.68, 1.9, GLASS[0], 74, 1); S.box(x + 1.64, y + 0.82, 0.68, 1.9, GLASS[1], 74, 1); S.box(x + 0.88, y + 1.4, 1.44, 0.07, '#d9d5d8', 96); S.box(x + 0.6, y + 2.8, W - 1.2, 0.16, '#fbf8f4', 200); }); for (let j = 0; j < 4; j++) { S.box(0, j * 3.6, 12.8, 0.12, '#f3f0f2', 160); S.shade(0, j * 3.6 + 0.12, 12.8, 0.25, 0.22); } },
  // long bands of windows between smooth parapets, each with its sun shade
  ribbon(S) { S.worn(0.04); S.each((x, y, W, H, i) => { S.box(x, y + 0.7, W, 1.9, dark, 70); for (let k = 0; k < 2; k++) S.box(x + 0.04 + k * W / 2, y + 0.78, W / 2 - 0.08, 1.74, GLASS[(i + k) % 4], 80, 1); }); for (let j = 0; j < 4; j++) { const y = j * 3.6; S.box(0, y + 0.52, 12.8, 0.2, '#fdfbf8', 215); S.shade(0, y + 0.74, 12.8, 0.7, 0.55); S.box(0, y + 2.56, 12.8, 0.09, '#ffffff', 170); for (let x = 0; x < 12.8; x += 1.6) S.box(x, y + 2.7, 0.035, 1.4, '#a9a5b4', 104); } },
  // a wall of glass on slender bars
  curtain(S) { S.box(0, 0, 12.8, 14.4, '#c9ccda', 128); S.each((x, y, W, H, i, j) => { const q = (i * 7 + j * 3) % 4; S.box(x + 0.05, y + 0.06, W - 0.1, 2.62, GLASS[q], 96, 1); S.box(x + 0.05, y + 2.76, W - 0.1, 0.78, '#77829f', 104); S.shade(x + 0.05, y + 2.76, W - 0.1, 0.3, 0.3); }); for (let j = 0; j < 4; j++) S.box(0, j * 3.6 - 0.05, 12.8, 0.1, '#eef0f6', 178); for (let x = 0; x < 12.8; x += 1.6) S.box(x - 0.045, 0, 0.09, 14.4, '#e6e8f1', 190); },
  // tall piers, glass set deep between them
  fins(S) { S.each((x, y, W, H, i, j) => { S.box(x + 0.42, y, W - 0.84, H, dark, 44); S.box(x + 0.46, y + 0.1, W - 0.92, 2.5, GLASS[(i + j) % 4], 56, 1); S.box(x + 0.44, y + 2.66, W - 0.88, 0.84, '#9b97ad', 74); S.shade(x + 0.44, y + 2.66, W - 0.88, 0.3, 0.4); S.shade(x + 0.42, y, 0.3, H, 0.4, 'right'); }); S.worn(0.03, 120); for (let x = 0; x < 12.8; x += 1.6) { S.box(x - 0.4, 0, 0.8, 14.4, null, 176); S.box(x - 0.1, 0, 0.2, 14.4, '#fbf9fb', 224); S.shade(x + 0.1, 0, 0.3, 14.4, 0.18, 'right'); S.box(x + 12.4, 0, 0.4, 14.4, null, 176); } for (let j = 0; j < 4; j++) for (let x = 0; x < 12.8; x += 1.6) S.box(x - 0.4, j * 3.6 + 3.3, 0.8, 0.05, '#bdb8c6', 150); },
  // glass behind great steel crosses
  brace(S) { paint.curtain(S); const X = (a, b) => { S.line([[a[0] + 0.12, a[1] + 0.2], [b[0] + 0.12, b[1] + 0.2]], 0.62, 'rgba(24,22,48,.55)', 100); S.line([a, b], 0.62, '#dfe2ec', 236); S.line([a, b], 0.2, '#ffffff', 248); }; X([0, 0], [12.8, 14.4]); X([12.8, 0], [0, 14.4]); S.box(-0.35, 0, 0.7, 14.4, '#dfe2ec', 236); S.box(12.45, 0, 0.7, 14.4, '#dfe2ec', 236); S.box(0, -0.3, 12.8, 0.6, '#e9ebf3', 236); S.box(0, 14.1, 12.8, 0.4, '#e9ebf3', 236); },
  // smooth shells with rounded windows
  pods(S) { S.box(0, 0, 12.8, 14.4, '#ece8e8', 128); S.each((x, y, W, H, i, j) => { S.box(x, y, 0.05, H, '#b9b2c0', 96); S.box(x, y, W, 0.05, '#b9b2c0', 96); S.round(x + 0.42, y + 0.62, W - 0.84, 2.3, 1.05, '#ffffff', 206); S.round(x + 0.58, y + 0.78, W - 1.16, 1.98, 0.92, dark, 66); S.round(x + 0.66, y + 0.86, W - 1.32, 1.82, 0.86, GLASS[(i * 3 + j) % 4], 78, 1); S.shade(x + 0.9, y + 2.96, W - 1.8, 0.4, 0.3); }); S.worn(0.03, 130); },
  // flats: deep balconies with glass rails and somebody's plants
  balcony(S) { S.box(0, 0, 12.8, 13.2, '#ded8da', 128); S.each((x, y, W, H, i, j) => { S.box(x + 0.3, y + 0.35, W - 0.6, 2.95, '#4a4666', 40); S.box(x + 0.42, y + 0.5, 1.12, 2.5, GLASS[(i + j) % 4], 50, 1); S.box(x + 1.64, y + 0.5, 1.12, 2.5, GLASS[(i + j + 1) % 4], 50, 1); S.shade(x + 0.3, y + 0.35, W - 0.6, 1.1, 0.6); });
    S.each((x, y, W) => { S.box(x + 0.12, y + 2.0, W - 0.24, 1.0, '#a7b6c9', 170, 0); S.box(x + 0.12, y + 1.96, W - 0.24, 0.07, '#ffffff', 226); for (let k = 0; k < 4; k++) S.box(x + 0.12 + k * (W - 0.3) / 3, y + 2, 0.05, 1, '#ece9ef', 200); if (S.r() < 0.6) { const px = x + 0.5 + S.r() * 1.6; for (let k = 0; k < 16; k++) S.box(px + S.r() * 0.8, y + 1.45 + S.r() * 0.6, 0.18, 0.2, ['#4f8a5c', '#3d7350', '#6ba26a', '#c06a86'][S.r() * 4 | 0], 205); } S.box(x, y + 3.0, W, 0.32, '#fbf6f3', 220); S.shade(x, y + 3.32, W, 0.4, 0.4); }); S.worn(0.03, 90); },
  // metal sheets, a few slits
  panel(S) { S.each((x, y, W, H, i, j) => { for (let k = 0; k < 2; k++) for (let q = 0; q < 2; q++) { const v = 198 + S.r() * 34 | 0; S.box(x + k * W / 2 + 0.03, y + q * H / 2 + 0.03, W / 2 - 0.06, H / 2 - 0.06, `rgb(${v},${v},${v + 5})`, 132); } if ((i + j * 2) % 4 === 1) { S.box(x + 0.3, y + 1.2, W - 0.6, 0.72, dark, 60); S.box(x + 0.36, y + 1.27, W - 0.72, 0.58, GLASS[0], 70, 1); } if ((i * 3 + j) % 7 === 2) for (let k = 0; k < 6; k++) S.box(x + 0.4, y + 2.1 + k * 0.17, 1.1, 0.08, '#77738a', 90); }); S.worn(0.05); },
  // the street floor: tall shop windows under awnings, with a strip of light over them
  shop(S) { S.box(0, 0, 12.8, 7.2, '#8f879c', 128); S.each((x, y, W, H, i) => { S.box(x + 0.35, y + 1.9, W - 0.7, 4.9, '#2c2944', 50); S.box(x + 0.5, y + 2.0, 2.4, 4.4, GLASS[1], 62, 1); S.box(x + 3.05, y + 2.0, 2.85, 4.4, GLASS[2], 62, 1); S.box(x + 0.35, y + 6.4, W - 0.7, 0.5, '#6d667f', 150); const a = i ? ['#c8505f', '#f3ebe6'] : ['#3f7d9a', '#eef2f2']; for (let k = 0; k < 10; k++) S.box(x + 0.3 + k * 0.58, y + 1.7, 0.58, 0.95, a[k % 2], 235); S.shade(x + 0.3, y + 2.65, W - 0.6, 1.0, 0.6); S.box(x + 0.6, y + 0.62, W - 1.2, 0.86, '#fff6e0', 190, 1); }); S.box(0, 0, 12.8, 0.4, '#d7d1da', 215); S.shade(0, 0.4, 12.8, 0.4, 0.4); },
  // gravel and slabs, puddles of tar
  roof(S) { S.box(0, 0, 14, 14, '#b9b2b8', 128); for (let i = 0; i < 2600; i++) { const v = 150 + S.r() * 90 | 0; S.box(S.r() * 14, S.r() * 14, 0.1, 0.1, `rgb(${v},${v - 6},${v - 2})`, 120 + S.r() * 20); } for (let k = 0; k < 4; k++) { S.box(k * 3.5, 0, 0.06, 14, '#8d8796', 110); S.box(0, k * 3.5, 14, 0.06, '#8d8796', 110); } S.worn(0.12, 90); },
  // the shaft of the Tower: gold plates in courses, rows of small windows
  gold(S) { S.box(0, 0, 48, 60, '#ead9ba', 128); S.each((x, y, W, H, i, j) => { const v = 0.90 + S.r() * 0.14; S.box(x + 0.1, y + 0.1, W - 0.2, H - 0.2, `rgb(${240 * v | 0},${220 * v | 0},${184 * v | 0})`, 134); if ((i * 5 + j * 3) % 7 < 5) { S.box(x + 0.9, y + 1.6, W - 1.8, 2.9, '#4e4050', 60); S.box(x + 1.05, y + 1.75, W - 2.1, 2.6, GLASS[(i + j) % 4], 74, 1); } }); for (let j = 0; j < 10; j += 5) { S.box(0, j * 6 - 0.5, 48, 1.3, '#fff6e2', 226); S.shade(0, j * 6 + 0.8, 48, 1.9, 0.5); } for (let i = 0; i < 12; i += 4) { S.box(i * 4 - 0.35, 0, 0.7, 60, '#fff3da', 210); S.shade(i * 4 + 0.35, 0, 1.0, 60, 0.3, 'right'); } },
  // the great blue pyramids at its foot: dark blue sheets with bright seams, windows scattered over them
  pyramid(S) { S.box(0, 0, 96, 96, '#7f97c4', 128); S.each((x, y, W, H, i, j) => { const v = 0.86 + S.r() * 0.26 + ((i >> 2) + (j >> 2)) % 2 * 0.09; S.box(x + 0.12, y + 0.12, W - 0.24, H - 0.24, `rgb(${150 * v | 0},${176 * v | 0},${226 * v | 0})`, 126); if (Math.sin(i * 1.3 + 2) + Math.sin(j * 1.1) > 0.5 && S.r() < 0.6 || S.r() < 0.07) S.box(x + 1.5, y + 1.6, W - 3, H - 3.4, GLASS[(i + j) % 4], 90, 1); }); for (let j = 0; j <= 96; j += 24) { S.box(0, j - 0.7, 96, 1.4, '#f2f7ff', 224); S.shade(0, j + 0.7, 96, 2.4, 0.4); } for (let i = 0; i <= 96; i += 24) S.box(i - 0.4, 0, 0.8, 96, '#e4edff', 210); for (const k of [-96, 0]) S.line([[k, 96], [k + 96, 0]], 0.6, '#e4edff', 205); },
  // small bricks, white frames
  brick(S) { S.box(0, 0, 12.8, 13.6, '#c9c0c2', 112); for (let y = 0; y < 13.6; y += 0.34) for (let x = (Math.round(y / 0.34) % 2) * -0.4; x < 12.8; x += 0.8) { const v = 196 + S.r() * 46 | 0; S.box(x + 0.02, y + 0.02, 0.76, 0.3, `rgb(${v},${v * 0.955 | 0},${v * 0.94 | 0})`, 132); } S.worn(0.05, 120); S.each((x, y, W) => { S.box(x + 0.82, y + 0.5, W - 1.64, 2.34, '#fbf8f6', 196); S.box(x + 0.94, y + 0.62, W - 1.88, 2.1, dark, 60); S.box(x + 1.0, y + 0.68, W - 2.0, 0.96, GLASS[2], 76, 1); S.box(x + 1.0, y + 1.72, W - 2.0, 0.94, GLASS[3], 70, 1); S.box(x + 0.7, y + 2.8, W - 1.4, 0.16, '#ffffff', 216); S.shade(x + 0.7, y + 2.96, W - 1.4, 0.45, 0.4); }); },
  // a deep grid of concrete frames
  grid(S) { S.worn(0.04, 100); S.each((x, y, W, H, i, j) => { S.box(x + 0.34, y + 0.34, W - 0.68, H - 0.68, '#55506e', 30); S.box(x + 0.44, y + 0.44, W - 0.88, H - 1.2, GLASS[(i * 5 + j) % 4], 40, 1); S.box(x + W / 2 - 0.04, y + 0.44, 0.08, H - 1.2, '#cfcad6', 70); S.shade(x + 0.34, y + 0.34, W - 0.68, 1.3, 0.55); S.shade(x + 0.34, y + 0.34, 0.6, H - 0.68, 0.35, 'right'); S.box(x + 0.34, y + H - 0.8, W - 0.68, 0.46, '#a9a3b4', 90); }); },
  // rough cut stone without windows, for bridges
  block(S) { S.box(0, 0, 8, 6, '#a59a9c', 96); for (let j = 0; j < 8; j++) for (let i = -1; i < 6; i++) { const w = 8 / 6, x = i * w + (j % 2) * w / 2, v = 196 + S.r() * 50 | 0; S.box(x + 0.05, j * 0.75 + 0.05, w - 0.1, 0.65, `rgb(${v},${v * 0.97 | 0},${v * 0.94 | 0})`, 132 + S.r() * 26); } S.worn(0.09, 160); },
  plain(S) { S.box(0, 0, 8, 8, '#e6e4ea', 128); for (let k = 0; k < 4; k++) { S.box(k * 2, 0, 0.04, 8, '#b7b2c2', 104); S.box(0, k * 2, 8, 0.04, '#b7b2c2', 104); } S.worn(0.05, 90); },
};
export function facades() { const A = [], B = []; for (const n in SKIN) { const S = new Skin(n); paint[n](S); const [a, b] = S.data(); A[SKIN[n]] = a; B[SKIN[n]] = b; } return { size: T, color: A, relief: B }; }

/** What can be seen through lit windows: sixteen rooms, four by four. */
export function rooms() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = rnd(31); 
  for (let k = 0; k < 16; k++) {
    const X = k % 4 * 128, Y = Math.floor(k / 4) * 128; x.save(); x.beginPath(); x.rect(X, Y, 128, 128); x.clip(); x.translate(X, Y); const warm = k % 4 !== 3, G = x.createLinearGradient(0, 0, 0, 128); G.addColorStop(0, warm ? '#fff0c4' : '#e8f6ff'); G.addColorStop(0.5, warm ? '#f3bd74' : '#b7d6ea'); G.addColorStop(1, warm ? '#a8653f' : '#6b8bab'); x.fillStyle = G; x.fillRect(0, 0, 128, 128);
    x.fillStyle = warm ? 'rgba(120,60,40,.35)' : 'rgba(30,60,96,.35)'; x.fillRect(0, 84, 128, 44); x.beginPath(); x.moveTo(0, 0); x.lineTo(24, 20); x.lineTo(24, 88); x.lineTo(0, 128); x.fill(); x.beginPath(); x.moveTo(128, 0); x.lineTo(104, 20); x.lineTo(104, 88); x.lineTo(128, 128); x.fill();      // side walls
    x.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) x.fillRect(32 + i * 24, 8 + (k % 2) * 4, 16, 5);
    const ink = warm ? 'rgba(66,30,34,.8)' : 'rgba(18,36,66,.8)'; x.fillStyle = ink; const n = 2 + r() * 3 | 0; for (let i = 0; i < n; i++) { const w = 12 + r() * 26, h = 14 + r() * 42; x.fillRect(12 + r() * 90, 104 - h, w, h + 24); } if (r() < 0.55) { const px = 24 + r() * 76; x.beginPath(); x.arc(px, 62, 7, 0, 7); x.fill(); x.fillRect(px - 9, 70, 18, 44); }
    if (r() < 0.4) { x.fillStyle = warm ? 'rgba(255,236,206,.85)' : 'rgba(230,240,255,.8)'; const w = 20 + r() * 34; x.fillRect(0, 0, w, 128); if (r() < 0.6) x.fillRect(128 - w, 0, w, 128); } if (r() < 0.25) { x.fillStyle = 'rgba(250,232,206,.8)'; for (let i = 0; i < 9; i++) x.fillRect(0, i * 9, 128, 6); } x.restore();
  } return c;
}

/** Boards over the streets, four by four: the first eight lie, the others hang. */
export function signs(drawText) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), at = (k, f, bg, edge) => { const X = k % 4 * 256, Y = Math.floor(k / 4) * 256; x.save(); x.beginPath(); x.rect(X, Y, 256, 256); x.clip(); x.translate(X, Y); const G = x.createLinearGradient(0, 0, 256, 256); G.addColorStop(0, bg[0]); G.addColorStop(1, bg[1]); x.fillStyle = G; x.fillRect(0, 0, 256, 256); f(); if (edge) { x.strokeStyle = edge; x.lineWidth = 12; x.strokeRect(6, 6, 244, 244); } x.fillStyle = 'rgba(0,0,0,.10)'; for (let i = 0; i < 256; i += 6) x.fillRect(0, i, 256, 2); x.restore(); };
  const word = (s, y, size, color, sx = 1) => { x.save(); x.translate(128, y); x.scale(sx, 1.72); drawText(x, s, 0, 0, { size, align: 'center', color, weight: 3 }); x.restore(); };      // lying boards are about half as high as wide
  const bolt = (cx, cy, s, col, sy = 1.7) => { x.save(); x.translate(cx, cy); x.scale(s, s * sy); x.fillStyle = col; x.beginPath(); [[8, -40], [-20, 4], [-2, 4], [-10, 40], [22, -8], [4, -8], [18, -40]].forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.fill(); x.restore(); };
  at(0, () => { word('COSMIC', 118, 50, '#ffffff'); word('CITY', 216, 50, '#ffd93d'); }, ['#3a1470', '#a02a78'], '#ff9ae0'); at(1, () => { x.fillStyle = '#ffd060'; x.beginPath(); x.ellipse(70, 128, 38, 66, 0, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.ellipse(70, 128, 62, 26, -0.4, 0, 7); x.stroke(); word('  ORBIT', 156, 40, '#ffffff'); }, ['#0a2a5a', '#1a7a9a'], null);
  at(2, () => { bolt(60, 128, 2, '#ffe24a'); word('   VOLT', 158, 48, '#0a1430'); }, ['#ffb030', '#ff6a3a'], null); at(3, () => { word('BANNET', 112, 44, '#aef6ff'); word('AIRWAYS', 208, 38, '#ffffff'); }, ['#081a44', '#144a86'], '#5fd6ff');
  at(4, () => { for (let i = 0; i < 7; i++) { x.fillStyle = `hsl(${190 + i * 22} 90% ${50 + i * 4}%)`; x.beginPath(); x.moveTo(0, 256 - i * 30); x.bezierCurveTo(80, 170 - i * 34, 160, 260 - i * 20, 256, 130 - i * 26); x.lineTo(256, 256); x.lineTo(0, 256); x.fill(); } }, ['#1a0a3a', '#5a1a6a'], null); at(5, () => { word('NOVA', 164, 66, '#ffffff'); }, ['#d02a6a', '#6a1a8a'], '#ffc0e0');
  at(6, () => { word('THE', 100, 36, '#ffe8b0'); word('TOWER', 206, 52, '#ffc040'); }, ['#2a1248', '#64285a'], '#ffc040'); at(7, () => { x.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(20 + i * 44, 40); x.lineTo(64 + i * 44, 128); x.lineTo(20 + i * 44, 216); x.lineTo(2 + i * 44, 216); x.lineTo(44 + i * 44, 128); x.lineTo(2 + i * 44, 40); x.fill(); } }, ['#0a6a7a', '#0a3a6a'], null);
  const down = (k, s, bg, col, edge) => at(k, () => { const n = s.length, h = 224 / n; [...s].forEach((q, i) => { x.save(); x.translate(128, 16 + h * (i + 0.84)); x.scale(2.5, 1); drawText(x, q, 0, 0, { size: h * 0.92, align: 'center', color: col, weight: 3 }); x.restore(); }); }, bg, edge);
  down(8, 'HOTEL', ['#7a1040', '#b03050'], '#ffffff', '#ffb0c0'); down(9, 'NOVA', ['#101a5a', '#30409a'], '#8af0ff', '#8af0ff'); down(10, 'CAFE', ['#0a4a4a', '#107a6a'], '#fff0c0', null); down(11, 'KODIAK', ['#3a1060', '#7a2a8a'], '#ffd93d', '#ffd93d');
  at(12, () => bolt(128, 128, 2.6, '#ffe24a', 1), ['#1a3ad0', '#0a1a7a'], '#ffe24a'); down(13, 'LUX', ['#f0a030', '#d05a30'], '#2a0a30', null); at(14, () => { x.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(40, 20 + i * 60); x.lineTo(128, 60 + i * 60); x.lineTo(216, 20 + i * 60); x.lineTo(216, 36 + i * 60); x.lineTo(128, 76 + i * 60); x.lineTo(40, 36 + i * 60); x.fill(); } }, ['#c02a8a', '#5a1a9a'], null); down(15, 'CINE', ['#101018', '#30203a'], '#ff6a5a', '#ff6a5a');
  return c;
}
/** Soft noise that repeats at its edges, for the clouds. */
export function clouds(n = 512) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n), r = rnd(9), out = new Float32Array(n * n); let k = 0.5;
  for (let f = 5; f <= 160; f *= 2) { const g = Float32Array.from({ length: f * f }, r); for (let y = 0; y < n; y++) for (let X = 0; X < n; X++) { const u = X / n * f, v = y / n * f, i = Math.floor(u), j = Math.floor(v); let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const G = (p, q) => g[(q % f) * f + p % f]; out[y * n + X] += k * ((G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b); } k *= 0.52; }
  for (let i = 0; i < n * n; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = Math.min(255, out[i] * 262); d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); return c;
}
