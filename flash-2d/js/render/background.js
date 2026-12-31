// The ruined city behind the level. Layer factors are the ones the art was drawn for.
const LAYERS = [
  ['sky', 0, 0.05], ['robo_planet', 0, 0.05], ['clouds', 0.03, 0.07], ['tower', 0, 0.05], ['city_far', 0.08, 0.06],
  ['city_mid_back', 0.16, 0.12], ['city_mid_front', 0.24, 0.15], ['city_near_back', 0.36, 0.19], ['city_near_front', 0.5, 0.24],
];
const TOP = { sky: -32, robo_planet: -78, clouds: 30, tower: -2 };
const PYRAMIDS = [  // after layer, sheet, frame size, frames, x, y, scroll x, scroll y, bob, row, drift, extra gap between visits
  ['clouds', 'pyramid_far', 39, 30, 1, 104, 64, 0.02, 0.05, 1, 1, 0.03], ['clouds', 'pyramid_far', 39, 30, 1, 250, 82, 0.02, 0.05, 1, 1, -0.02],
  ['city_far', 'pyramid_medium', 64, 50, 4, 330, 40, 0.05, 0.06, 2, 0, 0.05], ['city_mid_back', 'pyramid_large', 128, 100, 4, 760, -16, 0.12, 0.07, 3, 0, -0.08, 2900],
];
export class Backdrop {
  /** set 'cosmic-city' is the city in peace: no fires, no Robo Planet, no pyramids. */
  constructor(set) { this.set = set; this.calm = set === 'cosmic-city'; this.img = {}; }
  async load(assets) {
    const city = n => `img/${this.set}/${n}.png`, get = async (k, src) => { this.img[k] = await assets.image(src); };
    if (this.calm) { await Promise.all(LAYERS.filter(([n]) => n !== 'robo_planet').map(([n]) => get(n, city(n)))); return; }
    await Promise.all([...LAYERS.map(([n]) => get(n, n === 'robo_planet' ? 'img/enemy/robo_planet.png' : city(n))), get('tower_smoke', city('tower_smoke')),
      ...['city_far', 'city_mid_back', 'city_mid_front', 'city_near_back', 'city_near_front'].map(n => get(n + '_fires', city(n + '_fires'))), ...['pyramid_far', 'pyramid_medium', 'pyramid_large'].map(n => get(n, `img/enemy/${n}.png`))]);
  }
  /** camX: distance travelled. camUp: 0 (lowest) to 640. along: 0..1 through the level, moves the Tower slowly across.
   *  after(name, x, y, width): called once each layer is down, with where it was drawn (x of the first copy; width 0 if it does not repeat). */
  draw(ctx, w, camX, camUp, along, t, after) {
    camUp = Math.max(0, Math.min(640, camUp));
    for (const [name, fx, fy] of LAYERS) {
      const im = this.img[name]; if (!im) continue; const y = Math.round((TOP[name] ?? 224 - im.height) + camUp * fy); let at = w - 132, rep = 0;
      if (name === 'robo_planet') ctx.drawImage(im, w - 132, y);
      else if (name === 'tower') {
        const x = at = Math.round(w * (0.6 - 0.42 * along)) - 48; ctx.drawImage(im, x, y); const s = this.img.tower_smoke; if (s) { const f = Math.floor(t * 4) % 8; ctx.drawImage(s, f * 168, 0, 168, 64, x - 96, y - 21, 168, 64); }
      } else {
        const W = im.width, off = ((Math.round(-camX * fx + (name === 'clouds' ? t * 2 : 0)) % W) + W) % W, fires = this.img[name + '_fires']; at = off - W; rep = W;
        for (let x = off - W; x < w; x += W) { ctx.drawImage(im, x, y); if (fires) { const h = im.height, f = Math.floor(t * 10) % 4; ctx.drawImage(fires, 0, f * h, W, h, x, y, W, h); } }
      }
      for (const [after, sheet, fw, fh, n, px, py, sx, sy, bob, row, drift, rare = 0] of PYRAMIDS) if (after === name && this.img[sheet]) {
        const span = w + fw * 2 + 260 + rare, x = (((px - camX * sx + t * 60 * drift + fw) % span) + span) % span - fw, yy = py + camUp * sy + Math.sin(t * 1.4 + px) * bob; ctx.drawImage(this.img[sheet], n > 1 ? (Math.floor(t * 7) % n) * fw : 0, row * fh, fw, fh, Math.round(x), Math.round(yy), fw, fh);
      }
      if (after) after(name, at, y, rep);
    }
  }
}
