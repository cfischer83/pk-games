// Mock screenshot: sprites from the built atlas over the real backdrop. For judging contrast and scale only.
//   npx electron tools/canvas.mjs tools/art/sprites/mock.js <out.png>
export default async ({ loadImage, save, canvas, args, fs }) => {
  const atlas = JSON.parse(fs.readFileSync('img/sprites/atlas.json', 'utf8')); const imgs = {};
  for (const [k, f] of Object.entries(atlas.images)) imgs[k] = await loadImage('img/sprites/' + f);
  const tex = {}; for (const [k, t] of Object.entries(atlas.terrain)) tex[k] = await loadImage('img/sprites/' + t.file);
  const S = 3, VW = 400, VH = 224, c = canvas(VW * S, VH * S * 2), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const spr = (name, f, x, y, flip = false, oy = 0) => { const a = atlas.anims[name]; if (!a) throw new Error('no anim ' + name); const [sx, sy, w, h, ax, ay] = a.frames[f % a.frames.length];
    g.save(); g.translate(x * S, (y + oy) * S); if (flip) g.scale(-1, 1); g.drawImage(imgs[a.img], sx, sy, w, h, -ax * S, -ay * S, w * S, h * S); g.restore(); };
  const tile = (im, x, y, w, h, oy = 0) => { g.save(); g.beginPath(); g.rect(x * S, (y + oy) * S, w * S, h * S); g.clip(); for (let j = y; j < y + h; j += im.height) for (let i = x - (x % im.width); i < x + w; i += im.width) g.drawImage(im, i * S, (j + oy) * S, im.width * S, im.height * S); g.restore(); };
  const text = (f, s, x, y, oy = 0) => { for (const ch of s) { const q = f.glyphs[ch] || f.glyphs['?']; g.drawImage(imgs[f.img], q[0], q[1], q[2], f.h, x * S, (y + oy) * S, q[2] * S, f.h * S); x += q[2] - (f.overlap || 0); } };
  for (const [i, bgf] of ['cosmic-city/assets/mockup_attacked_low.png', 'cosmic-city/assets/mockup_attacked_mid.png'].entries()) {
    const oy = i * VH; const bg = await loadImage(bgf); g.drawImage(bg, 0, 0, bg.width, bg.height, 0, oy * S, VW * S, VW * S * bg.height / bg.width);
    if (i === 0) {
      const G = 176;
      tile(tex.fill, 0, G, 250, 60, oy); tile(tex.deck, 0, G, 250, 28, oy); tile(tex.fill, 290, G + 10, 110, 50, oy); tile(tex.deck, 290, G + 10, 110, 28, oy);
      spr('prop.lamp', 0, 30, G, false, oy); spr('prop.car_wreck', 0, 86, G, false, oy); spr('prop.billboard', 0, 190, G, false, oy); spr('prop.rubble_big', 0, 140, G, false, oy); spr('prop.barricade', 0, 340, G + 10, false, oy);
      spr('beacon.lit', 0, 60, G, false, oy); spr('spikes.up', 0, 232, G, false, oy); spr('spring.idle', 0, 310, G + 10, false, oy); spr('fx.fire', 1, 120, G, false, oy);
      spr('flash.run', 1, 110, G - 20, false, oy); spr('crawler.move', 0, 170, G, true, oy); spr('sentry.aim', 1, 215, G, true, oy); spr('drone.shot', 0, 180, G - 22, false, oy);
      spr('hornet.fly', 0, 150, 110, true, oy); spr('hornet.fly', 2, 200, 90, true, oy); spr('bomber.fly', 0, 300, 60, true, oy); spr('bomb.fall', 0, 296, 100, false, oy); spr('mine.on', 1, 370, 130, false, oy);
      spr('bolt.spin', 0, 130, 130, false, oy); spr('bolt.spin', 1, 150, 124, false, oy); spr('bolt.spin', 2, 170, 124, false, oy); spr('diver.dive', 0, 60, 70, false, oy);
      spr('hud.bolt', 0, 14, 16, false, oy); spr('hud.bolt', 0, 30, 16, false, oy); spr('hud.bolt_empty', 0, 46, 16, false, oy); spr('hud.life', 0, 366, 28, false, oy); text(atlas.font, 'x3', 382, 12, oy); text(atlas.font, 'TIME 1:07', 180, 8, oy);
      spr('flash.shoot_stand', 1, 262, G - 10 - 0 + 0, false, oy); spr('laser.beam', 0, 305, G - 12, false, oy);
    } else {
      const G = 190;
      tile(tex.fill2, 0, G, 400, 40, oy); tile(tex.deck2, 0, G, 400, 28, oy); tile(tex.rail, 40, 120, 150, 16, oy);
      spr('booster.on', 0, 60, G, false, oy); spr('platform.move', 0, 300, 120, false, oy); spr('gate.emitter', 0, 230, 110, false, oy); for (let k = 0; k < 2; k++) spr('gate.beam', 0, 230, 121 + k * 32, false, oy);
      spr('wizard.cast', 1, 300, G - 50, true, oy); spr('orb.fly', 0, 250, G - 50, false, oy); spr('orb.big', 1, 200, G - 60, false, oy); spr('rain.fall', 0, 120, 150, false, oy); spr('rain.mark', 0, 120, G, false, oy); spr('rain.fall', 2, 150, 110, false, oy);
      spr('flash.homing', 0, 90, 100, false, oy); spr('fx.reticle', 2, 140, 80, false, oy); spr('hornet.fly', 1, 140, 80, true, oy); spr('flash.spindash', 0, 40, G - 15, false, oy); spr('fx.spindust', 0, 28, G, false, oy);
      spr('bulwark.move', 0, 350, G, true, oy); spr('wizard.tired', 0, 60, 60, false, oy); spr('fx.explosion', 3, 200, 150, false, oy); spr('crate', 0, 180, G, false, oy); spr('flash.victory', 2, 250, G - 20, false, oy);
      spr('hud.bossbar_back', 0, 138, 10, false, oy); g.fillStyle = '#48daff'; g.fillRect(142 * S, (14 + oy) * S, 70 * S, 4 * S); spr('hud.bossbar', 0, 138, 10, false, oy); spr('hud.wizard', 0, 128, 24, false, oy);
      text(atlas.fontbig, 'COSMIC CITY', 120, 30, oy);
    }
  }
  save(c, args[0]);
};
