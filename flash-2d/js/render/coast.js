// The green coast at the end of Level 4: the very shore where Level 2 ends, fifty years before the fire. A clear sky with the sun in it,
// a bright sea, Cosmic City whole and gleaming on its island, the same crags with grass on them, the same hills thick with trees.
// Art comes from tools/art/coast/backdrop.js; the numbers here (sizes, anchors, scroll) are the ones it was painted for, and are Level 2's.
const DIR = 'img/green-coast/';
const NAMES = ['sky', 'clouds', 'clouds_far', 'birds', 'ocean', 'islets', 'boats', 'city', 'city_fx', 'mid', 'forest_far', 'forest_near'];
const H = 224;
// horizontal scroll per camera pixel (as in js/render/mountain.js)
const F = { clouds: 0.008, cloudsFar: 0.003, far: 0.004, mid: 0.1, forestFar: 0.19, forestNear: 0.3 };
// ocean rows scroll faster the nearer they are: [first row, last row, factor]
const OCEAN = [[0, 4, 0.004], [4, 10, 0.007], [10, 20, 0.012], [20, 36, 0.02], [36, 60, 0.032], [60, 92, 0.048], [92, 128, 0.07]];
const BELOW = { ocean: '#0048da', mid: '#246d48', forest_far: '#004824', forest_near: '#002400' };
// the city on its island: one picture 672 wide (the island is 640), waterline at row 48, The Tower's axis at x 336; its glints are 8 frames of 672x60
const CITY = { tx: 336, wl: 48, fh: 60, frames: 8 };
// the sun is painted into the sky picture at (320, 124) of 640x320
const SUN = { x: 320, y: 124, at: 0.45 };
// the two islets: cells of 56x24 in islets.png, waterline at row 19
const ISLET = { w: 56, h: 24, wl: 19 };
// Where this stretch of shore lies along Level 2: camX 0 here is camX ORIGIN there, so the same crags and hills stand in the same places
// as in the last 1600 px before Level 2's goal.
const ORIGIN = 76962;
// sailing boats: [which cell of boats.png (9x9, waterline at row 6), x at t 0, rows below the horizon, speed px/s]
const BOATS = [[1, 300, 7, 0.9], [0, 120, 15, -1.6], [1, 520, 10, 1.2]];
// gulls: [x at t 0, y, speed px/s, bob, small]
const GULLS = [[40, 34, 7, 3, 0], [58, 41, 7, 2, 0], [250, 58, 4.5, 2, 1], [262, 54, 4.5, 2, 1], [280, 60, 4.5, 1, 1], [420, 24, 9, 4, 0]];
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mod = (a, n) => ((a % n) + n) % n;
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export class CoastBackdrop {
  constructor() { this.img = {}; }
  async load(assets) { await Promise.all(NAMES.map(async n => { this.img[n] = await assets.image(DIR + n + '.png'); })); }
  /** s: { camX (0 at the far left end of the shore, about 1600 at the cave mouth), camY (not used: pass alt), alt 0 at the beach .. 1 (rises about 0.15 here),
   *       along 0..1 (1, or left out: The Tower stands where it does at the end of Level 2; less moves it a hair to the right), t seconds } */
  draw(ctx, w, s) {
    const I = this.img, a = clamp(s.alt || 0), along = clamp(s.along ?? 1), t = s.t || 0, camX = s.camX || 0, far = ORIGIN + camX;
    const hz = Math.round(100 + 32 * a);
    const strip = (im, off, y, sy = 0, sh = im.height) => { const W = im.width; for (let x = -mod(Math.round(off), W); x < w; x += W) ctx.drawImage(im, 0, sy, W, sh, x, y, W, sh); };
    const below = (k, y) => { if (y < H) { ctx.fillStyle = BELOW[k]; ctx.fillRect(0, Math.max(0, y), w, H - Math.max(0, y)); } };

    // sky with the sun in it, far clouds low down, a few crisp ones higher up, gulls
    const sunX = Math.round(w * SUN.at - (camX - 800) * 0.002), skyY = Math.round(-96 + 72 * a);
    if (I.sky) strip(I.sky, SUN.x - sunX, skyY); else { ctx.fillStyle = '#48b6ff'; ctx.fillRect(0, 0, w, H); }
    if (I.clouds_far) strip(I.clouds_far, far * F.cloudsFar + t * 0.5, hz - 30 - I.clouds_far.height);
    if (I.clouds) strip(I.clouds, far * F.clouds + t * 1.4, Math.round(6 + 52 * a));
    if (I.birds) for (const [x0, y0, v, bob, small] of GULLS) { const span = w + 80, x = mod(x0 + t * v - camX * 0.01, span) - 20, y = y0 + 40 * a + Math.sin(t * 0.7 + x0) * bob;
      ctx.drawImage(I.birds, (Math.floor(t * (small ? 5 : 4) + x0) % 4) * 9, small ? 5 : 0, small ? 5 : 9, small ? 3 : 5, Math.round(x), Math.round(y), small ? 5 : 9, small ? 3 : 5); }

    // ocean, with the sun's path glittering on it
    if (I.ocean) { const f = Math.floor(t * 3) % 4; for (const [y0, y1, k] of OCEAN) strip(I.ocean, far * k, hz + y0, f * 128 + y0, y1 - y0); below('ocean', hz + 128); } else { ctx.fillStyle = BELOW.ocean; ctx.fillRect(0, hz, w, H - hz); }
    for (let i = 0; i < 26; i++) { const k = Math.floor(t * 5 + hash(i) * 7), r1 = hash(i * 13 + k * 7), r2 = hash(i * 29 + k * 3 + 5); if (r1 < 0.45) continue;
      const y = 1 + Math.floor(r2 * r2 * 34), half = 5 + y * 0.55, x = sunX + Math.round((hash(i * 7 + k) - 0.5) * 2 * half), len = y < 6 ? 2 : 3;
      ctx.fillStyle = r1 > 0.8 ? '#ffffff' : '#b6ffff'; ctx.fillRect(x - (len >> 1), hz + y, len, 1); }

    // the city, whole; islets nearer
    if (I.city) { const x = Math.round(w * (0.34 + 0.02 * (1 - along)) - (camX - 800) * 0.0016) - CITY.tx, y = hz + 2 + Math.round(2 * a) - CITY.wl; ctx.drawImage(I.city, x, y);
      if (I.city_fx) ctx.drawImage(I.city_fx, 0, (Math.floor(t * 5) % CITY.frames) * CITY.fh, I.city_fx.width, CITY.fh, x, y, I.city_fx.width, CITY.fh); }
    if (I.islets) { const { w: iw, h: ih, wl } = ISLET;
      ctx.drawImage(I.islets, 0, ih, iw, ih, Math.round(w * 0.8 - (camX - 800) * 0.012) - (iw >> 1), hz + 13 + Math.round(14 * a) - wl, iw, ih);
      ctx.drawImage(I.islets, 0, 0, iw, ih, Math.round(w * 0.6 - (camX - 800) * 0.03) - (iw >> 1), hz + 25 + Math.round(34 * a) - wl, iw, ih); }

    if (I.boats) for (const [cell, x0, dy, v] of BOATS) { const x = mod(x0 + t * v - camX * (0.006 + dy * 0.001), w + 60) - 30, bob = Math.sin(t * 1.3 + x0) > 0.6 ? 1 : 0;
      ctx.drawImage(I.boats, cell * 9, 0, 9, 9, Math.round(x), hz + dy + Math.round(dy * a) - 6 + bob, 9, 9); }

    // the crags, then the wooded hills
    const midY = Math.round(28 + 96 * a);
    if (I.mid) { strip(I.mid, far * F.mid, midY); below('mid', midY + I.mid.height); }
    const hills = [Math.round(112 + 150 * a), Math.round(130 + 210 * a)];
    if (I.forest_far) { const y = hills[0]; if (y < H) { strip(I.forest_far, far * F.forestFar, y); below('forest_far', y + I.forest_far.height); } }
    if (I.forest_near) { const y = hills[1]; if (y < H) { strip(I.forest_near, far * F.forestNear, y); below('forest_near', y + I.forest_near.height); } }
  }
}
