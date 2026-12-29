// The Temporal Cavern's backdrop: the back walls of a huge cave seen through the rooms the level is carved from, further caverns behind.
// Three layers of rock that tile sideways and up and down, each painted in three moods that are cross-faded as the player goes deeper;
// the boss's hall with its lake; and the blue glow of the end. Art comes from tools/art/cavern/backdrop.js.
const DIR = 'img/temporal-cavern/';
const NAMES = ['far_0', 'far_1', 'far_2', 'mid_0', 'mid_1', 'mid_2', 'near_0', 'near_1', 'near_2', 'steam', 'hall_back', 'hall_stal', 'hall_lake', 'glow_back', 'glow_front', 'glow_rays'];
const H = 224, STEPS = 16;
// layer, scroll sideways, scroll up and down (per camera pixel)
const LAYERS = [['far', 0.06, 0.05], ['mid', 0.16, 0.14], ['near', 0.3, 0.26]];
// crystal tips that glint in the deepest part: [x, y] in the far and mid tiles, written by the generator
const GLINTS = { far: [[480,34],[490,33],[494,35],[484,218],[134,307],[144,306],[473,45],[479,43],[486,45],[280,216],[289,214],[250,304],[252,300],[333,30],[465,127],[467,125],[418,331],[419,332],[90,47],[93,51],[96,47],[94,309],[100,311],[334,226],[341,224],[341,223]], mid: [[223,168],[228,169],[363,257],[367,256],[378,257],[558,376],[8,372],[20,373],[28,373],[486,260],[498,261],[38,132],[43,132],[361,255],[365,256],[595,252],[600,251],[630,262],[631,260],[633,264],[634,263],[300,147],[193,74],[198,69],[257,237],[263,240],[328,174],[329,171],[257,196],[259,188],[592,133],[601,135],[606,132],[464,258],[462,262],[472,264]] };
// where threads of steam rise in the far tile: [x, y of the foot], written by the generator
const STEAM = [[506,235],[149,250],[26,186],[435,81],[326,258]];
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mod = (a, n) => ((a % n) + n) % n, step = v => Math.round(clamp(v) * STEPS) / STEPS, ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };

export class CavernBackdrop {
  constructor() { this.img = {}; this.hall = 0; this.at = null; this.t = null; }
  async load(assets) { await Promise.all(NAMES.map(async n => { this.img[n] = await assets.image(DIR + n + '.png'); })); }
  /** s: { camX, camY, t seconds, mood 0 (by the mouth) .. 0.5 (deep, green light) .. 1 (deepest, crystals), glow 0..1, boss } */
  draw(g, W, s) {
    const I = this.img, camX = s.camX || 0, camY = s.camY || 0, t = s.t || 0, mood = clamp(s.mood || 0), glow = clamp(s.glow || 0);
    // the hall fades in over about half a second when the boss's room is reached, and remembers where the camera stood
    const first = this.t === null, dt = first ? 0 : clamp(t - this.t, 0, 0.1); this.t = t;
    if (s.boss) { if (!this.at) this.at = [camX, camY]; this.hall = first ? 1 : Math.min(1, this.hall + dt * 2); } else { this.hall = first ? 0 : Math.max(0, this.hall - dt * 2); if (!this.hall) this.at = null; }
    const hall = step(this.hall);
    if (hall < 1) {
      const m = mood * 2, lo = m >= 1 ? 1 : 0, k = step(m - lo), deep = clamp((mood - 0.6) / 0.3), damp = clamp(1 - Math.abs(mood - 0.5) * 3);
      for (const [name, fx, fy] of LAYERS) { const a = I[`${name}_${lo}`], b = k > 0 ? I[`${name}_${lo + 1}`] : null; if (!a) continue;
        const TW = a.width, TH = a.height, ox = -mod(Math.round(camX * fx), TW), oy = -mod(Math.round(camY * fy), TH);
        for (let y = oy; y < H; y += TH) for (let x = ox; x < W; x += TW) { if (k < 1) g.drawImage(a, x, y); if (b) { g.globalAlpha = k; g.drawImage(b, x, y); g.globalAlpha = 1; } }
        if (name === 'far' && damp > 0 && I.steam) { g.globalAlpha = step(damp * 0.8); const f = Math.floor(t * 3) % 4; for (let y = oy; y < H + 72; y += TH) for (let x = ox; x < W; x += TW) for (const [sx, sy] of STEAM) if (x + sx > -12 && x + sx < W + 12 && y + sy > 0 && y + sy < H + 72) g.drawImage(I.steam, ((f + sx) % 4) * 12, 0, 12, 72, x + sx - 6, y + sy - 71, 12, 72); g.globalAlpha = 1; }
        const gl = name === 'near' ? null : GLINTS[name];
        if (gl && deep > 0) for (let y = oy; y < H; y += TH) for (let x = ox; x < W; x += TW) for (let i = 0; i < gl.length; i++) { const px = x + gl[i][0], py = y + gl[i][1]; if (px < 0 || px >= W || py < 0 || py >= H) continue;
          const v = Math.sin(t * (1.1 + (i % 5) * 0.23) + i * 1.9); if (v < 1 - deep * 0.45) continue; g.fillStyle = '#daffff'; g.fillRect(px, py, 1, 1); if (v > 0.93) { g.fillStyle = '#6db6ff'; g.fillRect(px - 1, py, 3, 1); g.fillRect(px, py - 1, 1, 3); g.fillStyle = '#ffffff'; g.fillRect(px, py, 1, 1); } }
      }
    }
    if (hall > 0 && I.hall_back) { const [x0, y0] = this.at || [camX, camY], dx = clamp(camX - x0, -160, 160), dy = clamp(camY - y0, -90, 90), cx = Math.round((W - 512) / 2);
      g.globalAlpha = hall;
      g.drawImage(I.hall_back, cx - Math.round(dx * 0.08), -16 - Math.round(dy * 0.25));
      if (I.hall_lake) g.drawImage(I.hall_lake, 0, (Math.floor(t * 2.5) % 4) * 64, 512, 64, cx - Math.round(dx * 0.1), 126 - Math.round(dy * 0.8), 512, 64);
      if (I.hall_stal) g.drawImage(I.hall_stal, cx - Math.round(dx * 0.1), -14 - Math.round(dy * 0.5));
      g.globalAlpha = 1; }
    // the blue light of the end lies on the back wall from the right
    if (glow > 0 && I.glow_back) { const dw = Math.round(W * 0.8); g.globalAlpha = step(glow); g.drawImage(I.glow_back, 0, 0, 256, 224, W - dw, 0, dw, H); g.globalAlpha = 1; }
  }
  /** Drawn over everything: the glow itself, coming from beyond the right edge and reaching about half the picture at full strength. */
  front(g, W, s) {
    const I = this.img, glow = clamp(s.glow || 0), t = s.t || 0; if (!glow || !I.glow_front) return;
    const e = ease(glow), dw = Math.round(W * 0.58), x = W - Math.round(dw * (0.25 + 0.75 * e));
    g.globalAlpha = step(Math.min(1, glow * 1.3)); g.drawImage(I.glow_front, 0, 0, 280, 224, x, 0, dw, H);
    // slow rays, each breathing at its own pace
    if (I.glow_rays) for (let i = 0; i < 3; i++) { const a = e * (0.55 + 0.45 * Math.sin(t * (0.5 + i * 0.17) + i * 2.1)), y = [46, 104, 158][i] + Math.sin(t * 0.23 + i * 1.7) * 12; g.globalAlpha = step(a); g.drawImage(I.glow_rays, 0, i * 40, 280, 40, x - 10, Math.round(y) - 20, dw + 10, 40); }
    g.globalAlpha = 1;
  }
}
