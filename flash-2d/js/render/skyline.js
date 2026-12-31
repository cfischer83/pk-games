// Cosmic City alive, fifty years before the war (Level 5): the peaceful skyline of background.js with life drawn between its
// layers. Streams of hover cars in lanes at three depths, lamps winking on the spires, a light running round the Tower's
// saucer, two airships, a monorail far off, birds going home. All of it small, slow and behind the play: nothing here
// may draw the eye from the track or look like something to shoot. Sprites are the n.bg_* frames of img/sprites/city.png
// (tools/art/sprites/city.js); if that sheet is missing only the lamps and the far traffic are drawn.
import { Backdrop } from './background.js';

const SPRITES = ['bg_cara', 'bg_carb', 'bg_carc', 'bg_card', 'bg_carmida', 'bg_carmidb', 'bg_carmidc', 'bg_blimp', 'bg_blimp_far', 'bg_bird', 'bg_mono'];
const NEAR = ['bg_cara', 'bg_carb', 'bg_cara', 'bg_carc', 'bg_card', 'bg_carb'], MID = ['bg_carmida', 'bg_carmidb', 'bg_carmida', 'bg_carmidc'];
/** Traffic lanes: drawn after this layer, cars, row in the layer's picture, the layer's scroll factor, speed in px/s (minus = leftward), spacing. */
const LANES = [
  ['city_far', null, 25, 0.08, 8, 26], ['city_far', null, 29, 0.08, -6, 34],
  ['city_mid_back', MID, 47, 0.16, 20, 92], ['city_mid_back', MID, 54, 0.16, -16, 118],
  ['city_mid_front', NEAR, 50, 0.24, 38, 168], ['city_mid_front', NEAR, 60, 0.24, -31, 214],
];
/** Lamps on the spires: x, y in the layer's picture, when in the cycle each winks, 0 warm or 1 teal. */
const LAMPS = {
  city_mid_back: [[92, 30, 0.1, 0], [312, 24, 0.55, 1], [399, 0, 0.3, 0], [541, 8, 0.8, 1], [705, 23, 0.45, 0], [997, 15, 0, 1]],
  city_mid_front: [[97, 3, 0.65, 1], [476, 12, 0.2, 0], [670, 0, 0.9, 1], [811, 15, 0.35, 0], [862, 20, 0.7, 0]],
  city_near_back: [[13, 0, 0.5, 0], [324, 35, 0.15, 1], [790, 24, 0.75, 0]],
  city_near_front: [[87, 40, 0.4, 1], [648, 62, 0.05, 0], [952, 7, 0.6, 1]],
};
const LIT = ['#ffffb6', '#b6ffff'], HALO = ['#ffb691', '#48b6da'];
const FLOCK = [[0, 0], [-7, 3], [-8, -4], [-15, 6], [-17, -7], [-24, 9], [-26, -10]];
const mod = (a, n) => ((a % n) + n) % n, hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

export class Skyline {
  constructor() { this.back = new Backdrop('cosmic-city'); this.spr = {}; this.after = (name, x, y, rep) => this.life(name, x, y, rep); }
  async load(assets) {
    await this.back.load(assets);
    const sheet = assets.images?.city ?? await assets.image?.('img/sprites/city.png'), anims = assets.anims || {}; if (!sheet) return;
    // each small sprite once facing right, once facing left
    for (const n of SPRITES) { const a = anims['n.' + n]; if (!a) continue;
      this.spr[n] = a.frames.map(([sx, sy, w, h, ax, ay]) => { const cut = flip => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (flip) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(sheet, sx, sy, w, h, 0, 0, w, h); return c; }; return { r: cut(false), l: cut(true), w, h, ax, ay }; }); }
  }
  /** Same call as Backdrop.draw. camX: distance travelled. camUp: 0 (lowest) to 640. along: 0..1 through the level. t: seconds. */
  draw(ctx, w, camX, camUp, along, t) {
    this.ctx = ctx; this.w = w; this.camX = camX; this.up = Math.max(0, Math.min(640, camUp)); this.t = t;
    this.back.draw(ctx, w, camX, camUp, along, t, this.after);
  }
  put(name, f, x, y, left = false) { const s = this.spr[name]?.[f]; if (s) this.ctx.drawImage(left ? s.l : s.r, Math.round(x) - (left ? s.w - s.ax : s.ax), Math.round(y) - s.ay); }
  /** Called by the backdrop once each of its layers is down: x, y is where the layer was drawn, rep its width if it repeats. */
  life(name, x, y, rep) {
    const g = this.ctx, w = this.w, t = this.t, camX = this.camX, up = this.up;
    if (name === 'clouds') {
      // a small airship a long way off, and birds crossing the evening sky
      this.put('bg_blimp_far', 0, w + 40 - mod(t * 3.2 + 150 + camX * 0.02, w + 330), 47 + up * 0.055 + Math.sin(t * 0.5) * 1.5, true);
      const bx = mod(t * 11 + 40 - camX * 0.03, w + 520) - 40, by = 92 + up * 0.05;
      if (bx < w + 40) for (let i = 0; i < FLOCK.length; i++) this.put('bg_bird', Math.floor(t * 5 + i * 1.3) % 4, bx + FLOCK[i][0], by + FLOCK[i][1] + Math.sin(t * 1.1 + i * 2.1) * 1.2);
    } else if (name === 'tower') {
      // the beacon on the mast, and a light that runs round the saucer's windows
      const p = mod(t * 0.55, 1); if (p < 0.3) { g.fillStyle = LIT[1]; g.fillRect(x + 48, y, 1, 1); if (p < 0.1) { g.fillStyle = HALO[1]; g.fillRect(x + 47, y, 1, 1); g.fillRect(x + 49, y, 1, 1); g.fillRect(x + 48, y - 1, 1, 1); g.fillRect(x + 48, y + 1, 1, 1); g.fillStyle = '#ffffff'; g.fillRect(x + 48, y, 1, 1); } }
      const k = Math.floor(mod(t * 9, 60)); if (k < 20) { g.fillStyle = '#ffffff'; g.fillRect(x + 24 + k * 2, y + 32, 2, 2); }
    } else if (name === 'city_far') {
      // the monorail on its beam across the far city
      const my = y + 37; g.fillStyle = '#b64891'; g.fillRect(0, my, w, 1); g.fillStyle = '#912466'; for (let px = mod(-camX * 0.08, 56) - 56; px < w; px += 56) g.fillRect(Math.round(px), my + 1, 2, 7);
      this.put('bg_mono', 0, mod(t * 13 - camX * 0.08 + 260, w + 460) - 60, my);
      // the big airship, slow, in front of the Tower
      const ax = mod(t * 4.6 + 90 - camX * 0.06, w + 440) - 70, ay = 66 + up * 0.06 + Math.sin(t * 0.4) * 2; this.put('bg_blimp', 0, ax, ay);
      if (this.spr.bg_blimp && mod(t, 1.4) < 0.5) { g.fillStyle = '#b6ffff'; g.fillRect(Math.round(ax) + 23, Math.round(ay) - 1, 1, 1); }
    }
    for (const L of LANES) if (L[0] === name) this.lane(L, y);
    const lamps = LAMPS[name]; if (lamps && rep) for (const [ix, iy, ph, c] of lamps) { const p = mod(t * 0.6 + ph, 1); if (p > 0.34) continue;
      for (let X = x + ix; X < w + 2; X += rep) { if (X < -2) continue; g.fillStyle = LIT[c]; g.fillRect(X, y + iy - 1, 1, 1); if (p < 0.1) { g.fillStyle = HALO[c]; g.fillRect(X - 1, y + iy - 1, 1, 1); g.fillRect(X + 1, y + iy - 1, 1, 1); g.fillRect(X, y + iy - 2, 1, 1); } } }
  }
  /** One stream of traffic. Far ones are a pair of pixels: a pale head lamp leading, a rose tail lamp behind. */
  lane([, set, row, fx, v, gap], ly) {
    const g = this.ctx, w = this.w, n = Math.ceil((w + 80) / gap), span = n * gap, y = ly + row, base = this.t * v - this.camX * fx, left = v < 0;
    if (!set) { g.fillStyle = '#ffffb6'; for (let i = 0; i < n; i++) { const x = Math.round(mod(i * gap + hash(i, row) * gap * 0.7 + base, span)) - 20; g.fillRect(x + (left ? 0 : 1), y, 1, 1); }
      g.fillStyle = '#ff91b6'; for (let i = 0; i < n; i++) { const x = Math.round(mod(i * gap + hash(i, row) * gap * 0.7 + base, span)) - 20; g.fillRect(x + (left ? 1 : 0), y, 1, 1); } return; }
    for (let i = 0; i < n; i++) { const x = mod(i * gap + hash(i, row) * gap * 0.6 + base, span) - 30; if (x < w + 12) this.put(set[Math.floor(hash(i, row + 7) * set.length)], 0, x, y, left); }
  }
}
