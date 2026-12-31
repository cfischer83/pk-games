// Level 5's street art in real scenes: the living skyline behind, the n_* ground laid as js/render/terrain.js lays it (kerb on
// top, wall below, quoins at the ends of a block, soffit under a floating slab), the n.* furniture standing on it, Flash for scale.
//   npx electron tools/canvas.mjs tools/art/city/preview.js <outDir> [scene numbers, e.g. 1,3] [scale]
import { Skyline } from '../../../js/render/skyline.js';

export default async ({ loadImage, save, canvas, args, log, fs }) => {
  const out = args[0] || 'preview', only = args[1] && args[1] !== 'all' ? args[1].split(',').map(Number) : null, S = +(args[2] || 3);
  const atlas = JSON.parse(fs.readFileSync('img/sprites/atlas.json', 'utf8')), sheet = await loadImage('img/sprites/city.png').catch(() => null);
  const tex = {}; for (const [k, t] of Object.entries(atlas.city)) tex[k.slice(2)] = await loadImage('img/sprites/' + t.file);
  const hero = await loadImage('img/sprites/heroes/flash.png'), hj = JSON.parse(fs.readFileSync('img/sprites/heroes/flash.json', 'utf8'));
  const sky = new Skyline(); await sky.load({ image: src => loadImage(src).catch(() => null), images: { city: sheet }, anims: atlas.anims });
  const flipped = im => { const c = canvas(im.width, im.height), g = c.getContext('2d'); g.translate(im.width, 0); g.scale(-1, 1); g.drawImage(im, 0, 0); return c; };
  const sideR = flipped(tex.side);
  const make = (W, cam, t) => {
    const c = canvas(W, 224), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    /** im tiled over a rectangle, the texture's origin at (ox, oy) */
    const tile = (im, x, y, w, h, ox = 0, oy = 0) => { if (w <= 0 || h <= 0) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const m = (a, n) => ((a % n) + n) % n;
      for (let j = y - m(y - oy, im.height); j < y + h; j += im.height) for (let i = x - m(x - ox, im.width); i < x + w; i += im.width) g.drawImage(im, i, j); g.restore(); };
    const api = {
      g, W,
      sky: (camUp = 170, along = 0.3) => sky.draw(g, W, cam, camUp, along, t),
      /** a block of ground: kind '' promenade, '2' skyway. depth 0 = to the bottom of the screen. L, R: its end shows */
      ground: (x0, x1, top, depth = 0, kind = '', { L = false, R = false } = {}) => { const bot = depth ? top + depth : 224, body = bot - (depth ? 14 : 0);
        tile(tex['fill' + kind], x0, top, x1 - x0, body - top, -cam, 0); tile(tex['deck' + kind], x0, top, x1 - x0, Math.min(28, body - top), x0 - cam, top);
        if (L) tile(tex.side, x0, top + 4, 14, body - top - 4, x0, 0); if (R) tile(sideR, x1 - 14, top + 4, 14, body - top - 4, x1 - 14, 0);
        if (depth) tile(tex.under, x0, bot - 14, x1 - x0, 14, -cam, bot - 14); },
      rail: (x0, x1, y) => tile(tex.rail, x0, y, x1 - x0, 16, -cam, y),
      interior: (x, y, w, h) => { tile(tex.interior, x, y, w, h, -cam, 0); tile(tex.side, x, y, 14, h, x, 0); tile(sideR, x + w - 14, y, 14, h, x + w - 14, 0); },
      facade: (x, y, w, h) => { tile(tex.facade, x, y, w, h, x, y); g.fillStyle = '#48486d'; g.fillRect(x, y, w, 6); g.fillStyle = '#6d91b6'; g.fillRect(x, y, 3, h); g.fillRect(x + w - 3, y, 3, h); g.fillStyle = '#000024'; g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h); },
      spr: (name, x, y, { f = Math.floor(t * 8), flip = false } = {}) => { const a = atlas.anims[name]; if (!a || !sheet) { g.fillStyle = '#f0f'; g.fillRect(x - 3, y - 6, 6, 6); return; } const [sx, sy, w, h, ax, ay] = a.frames[(a.frames.length > 1 ? Math.floor(t * a.fps) : 0) % a.frames.length];
        g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1); g.drawImage(sheet, sx, sy, w, h, -ax, -ay, w, h); g.restore(); },
      row: (name, x0, x1, y, step) => { for (let x = x0; x <= x1; x += step) api.spr(name, x, y); },
      flash: (x, y, clip = 'stand', i = 0, flip = false) => { const cl = hj.clips[clip] || hj.clips.stand, [sx, sy, w, h, ax, ay] = hj.frames[cl.cells[i % cl.cells.length]]; g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1); g.drawImage(hero, sx, sy, w, h, -ax / 2, -ay / 2, w / 2, h / 2); g.restore(); },
    };
    return [c, api];
  };
  const SCENES = {
    // 1. the promenade: a plaza with its fountain and statue, a gap, the next block
    1: a => { a.sky(170, 0.25); const G = 178;
      a.ground(0, 268, G, 0, '', { R: true }); a.ground(318, a.W, G - 14, 0, '', { L: true });
      a.spr('n.tree', 26, G); a.spr('n.lamp', 62, G); a.spr('n.bench', 96, G); a.spr('n.fountain', 160, G); a.spr('n.planter', 222, G); a.spr('n.bollard', 258, G);
      a.spr('n.flowers', 120, G); a.spr('n.grass', 208, G); a.spr('n.statue', 352, G - 14); a.spr('n.hedge', 400, G - 14); a.spr('n.cypress', 440, G - 14); a.spr('n.flowers2', 380, G - 14);
      a.flash(130, G, 'stand'); },
    // 2. the cafe street
    2: a => { a.sky(172, 0.6); const G = 182;
      a.ground(0, a.W, G);
      a.spr('n.kiosk', 44, G); a.spr('n.umbrella', 104, G); a.spr('n.umbrella', 150, G, { flip: true }); a.spr('n.lamp2', 186, G); a.row('n.rail_glass', 232, 360, G, 64); a.spr('n.sign', 214, G);
      a.spr('n.parked', 300, G); a.spr('n.pillar', 386, G); a.spr('n.tree', 430, G); a.spr('n.planter', 80, G); a.spr('n.flag', 462, G);
      a.flash(250, G, 'run', 2); },
    // 3. the skyway: fast road, a rail above, a floating slab, the billboard and the mast
    3: a => { a.sky(230, 0.45); const G = 186;
      a.ground(0, a.W, G, 0, '2'); a.rail(20, 190, 118); a.ground(236, 372, 96, 46, '', { L: true, R: true });
      a.spr('n.board', 70, G); a.spr('n.antenna', 150, G); a.spr('n.parked2', 208, G); a.spr('n.bollard', 250, G); a.spr('n.lamp2', 292, G); a.spr('n.sign', 330, G, { flip: true }); a.spr('n.lamp', 385, G); a.spr('n.parked', 440, G, { flip: true });
      a.spr('n.planter', 270, 96); a.spr('n.bench', 318, 96); a.spr('n.lantern_hang', 160, 118 + 11); a.spr('n.banner_hang', 60, 118 + 11);
      a.flash(110, 118, 'run', 5); a.flash(350, G, 'stand', 0, true); },
    // 4. indoors: the arcade, and out of it up the glass front of a tower
    4: a => { a.sky(200, 0.8); const G = 190;
      a.facade(250, 0, 150, G); a.interior(0, 60, 236, G - 60); a.ground(0, a.W, G); a.ground(0, 236, 32, 28, '', { R: true }); a.rail(262, 380, 110);
      a.spr('n.lantern_hang', 50, 60); a.spr('n.plant_hang', 110, 60); a.spr('n.banner_hang', 170, 60); a.spr('n.lantern_hang', 212, 60); a.spr('n.bench', 60, G); a.spr('n.planter', 150, G); a.spr('n.pillar', 420, G); a.spr('n.cypress', 452, G);
      a.flash(120, G, 'stand'); a.flash(330, 110, 'run', 1); },
    // 5. the skyline alone, high up
    5: a => { a.sky(420, 0.5); a.ground(0, a.W, 204, 0, '2'); a.flash(200, 204, 'run', 3); },
  };
  for (const [k, draw] of Object.entries(SCENES)) { if (only && !only.includes(+k)) continue;
    for (const W of [400, 480]) { const [c, api] = make(W, 500 + k * 730, 2.1 + k * 3.37); draw(api); const big = canvas(W * S, 224 * S), bg = big.getContext('2d'); bg.imageSmoothingEnabled = false; bg.drawImage(c, 0, 0, W * S, 224 * S); save(big, `${out}/scene${k}_${W}.png`); } }
  log('scenes saved to', out);
};
