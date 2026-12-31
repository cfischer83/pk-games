// Composes the green coast with the game's own CoastBackdrop, lays ground, plants and Flash over it, and saves enlarged stills for checking by eye.
//   npx electron tools/canvas.mjs tools/art/coast/preview.js <outDir> [set]
//   set: shots (default: w 400 at camX 1500, 800, 0 and w 520) | back (the backdrop alone, more places and heights) | seams | check | "w,camX,alt,t" [name]
import { CoastBackdrop } from '../../../js/render/coast.js';

export default async ({ loadImage, save, canvas, args, log, fs }) => {
  const out = args[0] || 'preview', set = args[1] || 'shots', H = 224;
  const back = new CoastBackdrop(); await back.load({ image: src => loadImage(src).catch(() => null) });
  const atlas = JSON.parse(fs.readFileSync('img/sprites/atlas.json', 'utf8')), imgs = {}, tex = {};
  { const f = JSON.parse(fs.readFileSync('img/sprites/heroes/flash.json')).frames[0]; atlas.images.flash = 'heroes/flash.png'; atlas.anims['flash.idle'] = { img: 'flash', scale: 0.5, frames: [[...f.slice(0, 5), f[5] - 40]] }; }
  for (const k of ['coast', 'flash']) if (atlas.images[k]) imgs[k] = await loadImage('img/sprites/' + atlas.images[k]).catch(() => null);
  for (const k of ['g_deck', 'g_fill', 'g_side', 'g_under', 'c_fill']) tex[k] = await loadImage(`img/sprites/terrain/${k}.png`).catch(() => null);
  const mod = (a, n) => ((a % n) + n) % n;
  const spr = (g, name, x, y, f = 0, flip = false) => { const a = atlas.anims[name]; if (!a || !imgs[a.img]) return; const [sx, sy, w, h, ax, ay] = a.frames[f % a.frames.length];
    g.save(); g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1); g.drawImage(imgs[a.img], sx, sy, w, h, -ax * (a.scale ?? 1), -ay * (a.scale ?? 1), w * (a.scale ?? 1), h * (a.scale ?? 1)); g.restore(); };
  // a stretch of shore as the game would lay it: world x 0..2000, ground at G with a rise and a step in it; the cave mouth is off to the right
  const G = 150, top = x => (x < 520 ? G : x < 640 ? G - Math.round((x - 520) * 26 / 120) : x < 1040 ? G - 26 : x < 1160 ? G - 26 + Math.round((x - 1040) * 26 / 120) : G);
  const ground = (g, w, camX) => { const D = tex.g_deck, Fl = tex.g_fill; if (!D || !Fl) return;
    for (let sx = 0; sx < w; sx++) { const wx = Math.floor(camX) + sx, y = top(wx); g.drawImage(D, mod(wx, D.width), 0, 1, D.height, sx, y, 1, D.height);
      for (let yy = y + D.height; yy < H; ) { const v = mod(yy, Fl.height), n = Math.min(Fl.height - v, H - yy); g.drawImage(Fl, mod(wx, Fl.width), v, 1, n, sx, yy, 1, n); yy += n; } } };
  const PROPS = [[40, 'g.palm'], [96, 'g.fern'], [130, 'g.flowers'], [170, 'g.rock_big'], [214, 'g.grass'], [246, 'g.bush_flower'], [300, 'g.pine_small'], [338, 'g.flowers2'], [372, 'g.tree_round'], [440, 'g.grass'], [470, 'g.shell'], [500, 'g.palm_small'],
    [700, 'g.pine_big'], [752, 'g.bush'], [800, 'g.reeds'], [836, 'g.driftwood'], [876, 'g.flowers'], [900, 'g.grass'], [1010, 'g.rock_small'], [1086, 'g.palm', 1], [1180, 'g.fern'], [1216, 'g.shell'], [1250, 'g.tree_round', 1], [1318, 'g.flowers2'], [1350, 'g.grass'],
    [1400, 'g.bush_flower', 1], [1560, 'g.palm'], [1610, 'g.rock_big', 1], [1660, 'g.reeds'], [1700, 'g.flowers'], [1736, 'g.driftwood', 1], [1790, 'g.palm_small', 1], [1850, 'g.bush'], [1900, 'g.pine_small'], [1960, 'g.grass'], [1990, 'g.tree_round']];
  // a stand-in for the cave mouth he comes out of, at the right-hand end, so the creepers can be judged where they will hang
  const CAVE = 1850, roof = x => Math.round(x < CAVE + 56 ? 56 + (x - CAVE) * 0.62 : 91) + ((x * 7) % 5 < 2 ? 1 : 0);
  const cave = (g, w, camX) => { const Fl = tex.c_fill; if (!Fl) return; for (let sx = 0; sx < w; sx++) { const wx = Math.floor(camX) + sx; if (wx < CAVE) continue; const y1 = roof(wx), e = wx - CAVE < 3 + ((wx * 3) % 2);
      if (wx > CAVE + 22) { g.fillStyle = '#240024'; g.fillRect(sx, y1, 1, top(wx) - y1); }
      for (let yy = 0; yy < y1; ) { const v = mod(yy, Fl.height), n = Math.min(Fl.height - v, y1 - yy); g.drawImage(Fl, mod(wx, Fl.width), v, 1, n, sx, yy, 1, n); yy += n; }
      g.fillStyle = '#240024'; g.fillRect(sx, y1 - 1, 1, 1); if (e) g.fillRect(sx, 0, 1, y1); }
    for (const [x, n, flip] of [[CAVE + 10, 'g.vine_hang'], [CAVE + 34, 'g.moss_hang'], [CAVE + 70, 'g.vine_hang', 1], [CAVE + 104, 'g.moss_hang', 1], [CAVE + 136, 'g.vine_hang']]) spr(g, n, x - camX, roof(x) - 2, 0, !!flip); };
  const FLY = [[150, 110], [420, 96], [840, 86], [1280, 120], [1640, 104], [1930, 92]];
  let worst = 0;
  const shot = (w, s, full = true) => { const c = canvas(w, H), g = c.getContext('2d'); g.imageSmoothingEnabled = false; const t0 = performance.now(); back.draw(g, w, s); worst = Math.max(worst, performance.now() - t0);
    if (full) { const cx = s.camX; for (const [x, n, flip] of PROPS) if (x > cx - 60 && x < cx + w + 60 && !/grass|flowers|shell/.test(n)) spr(g, n, x - cx, top(x), 0, !!flip);
      cave(g, w, cx); ground(g, w, cx);
      for (const [x, n, flip] of PROPS) if (x > cx - 60 && x < cx + w + 60 && /grass|flowers|shell/.test(n)) spr(g, n, x - cx, top(x), 0, !!flip);
      for (const [x, y] of FLY) spr(g, 'g.butterfly', x - cx + Math.sin(s.t + x) * 6, y, Math.floor(s.t * 8 + x), x % 2 > 0);
      const fx = Math.round(cx + w * 0.42); spr(g, 'flash.idle', fx - cx, top(fx) - (atlas.meta?.groundBelowFlashAnchor ?? 20), 0, true); }
    return c; };
  const sheet = (name, shots, cols, w, S = 4, full = true) => { const rows = Math.ceil(shots.length / cols), c = canvas(cols * (w * S + 6), rows * (H * S + 6)), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#222'; g.fillRect(0, 0, c.width, c.height);
    shots.forEach((s, i) => { const im = shot(w, s, full), x = (i % cols) * (w * S + 6), y = Math.floor(i / cols) * (H * S + 6); g.drawImage(im, x, y, w * S, H * S); });
    save(c, `${out}/${name}.png`); log(':: ' + name, c.width, c.height, 'slowest draw ms', worst.toFixed(2)); };
  const st = (camX, alt = 0, t = 3.3, along = 1) => ({ camX, camY: 0, alt, along, t });
  if (set === 'shots') { sheet('coast_400_cam1500', [st(1500)], 1, 400); sheet('coast_400_cam1600', [st(1600, 0, 9.4)], 1, 400); sheet('coast_400_cam800', [st(800, 0, 7.1)], 1, 400); sheet('coast_400_cam0', [st(0, 0, 12.6)], 1, 400); sheet('coast_520_cam800', [st(800, 0, 5.2)], 1, 520, 3); }
  else if (set === 'back') { sheet('back_a', [st(1600), st(800, 0, 4.4)], 1, 400, 3, false); sheet('back_b', [st(0, 0, 9), st(1200, 0.15, 6)], 1, 400, 3, false); sheet('back_wide', [st(400, 0.05, 2), st(1300, 0.6, 2)], 1, 560, 2, false); sheet('back_narrow', [st(1600), st(0, 0.1, 8)], 2, 300, 2, false); }
  else if (set === 'seams') {
    const names = ['clouds', 'clouds_far', 'ocean', 'mid', 'forest_far', 'forest_near', 'sky'], S = 3, cw = 240;
    const c = canvas(cw * S, names.length * 84 * S), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#246dda'; g.fillRect(0, 0, c.width, c.height);
    names.forEach((n, i) => { const im = back.img[n]; if (!im) return; const hh = Math.min(82, im.height), y = i * 84 * S;
      g.drawImage(im, im.width - cw / 2, 0, cw / 2, hh, 0, y, cw / 2 * S, hh * S); g.drawImage(im, 0, 0, cw / 2, hh, cw / 2 * S, y, cw / 2 * S, hh * S); g.fillStyle = '#f00'; g.fillRect(cw / 2 * S, y, 1, 4); });
    save(c, `${out}/seams.png`); log(':: seams', c.width, c.height);
  } else if (set === 'check') {
    // no uncovered pixel at any height, width or moment; every colour a Mega Drive colour; time per frame
    const md = new Set([0, 36, 72, 109, 145, 182, 218, 255]); let bad = 0, holes = 0, off2 = 0, n = 0, ms = 0;
    for (const [k, im] of Object.entries(back.img)) { if (!im) { log(':: missing picture', k); bad++; continue; } const c = canvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data; let off = 0;
      for (let i = 0; i < d.length; i += 4) if ((d[i + 3] !== 0 && d[i + 3] !== 255) || (d[i + 3] && !(md.has(d[i]) && md.has(d[i + 1]) && md.has(d[i + 2])))) off++; if (off) { bad += off; log(':: off-palette pixels in', k, off); } }
    const c = canvas(560, H), g = c.getContext('2d', { willReadFrequently: true }); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 600; i++) { const w = [300, 400, 480, 560][i % 4], s = { alt: i % 5 === 0 ? rnd() : -0.05 + 0.3 * rnd(), camX: -300 + rnd() * 2400, camY: 0, along: rnd(), t: rnd() * 900 };
      g.fillStyle = '#ff00ff'; g.fillRect(0, 0, 560, H); const t0 = performance.now(); back.draw(g, w, s); ms += performance.now() - t0; n++;
      const d = g.getImageData(0, 0, w, H).data; let h = 0, o = 0; for (let p = 0; p < d.length; p += 4) { if (d[p] === 255 && d[p + 1] === 0 && d[p + 2] === 255) h++; else if (!(md.has(d[p]) && md.has(d[p + 1]) && md.has(d[p + 2]))) o++; } if (h) { holes += h; log(':: holes', h, JSON.stringify(s), w); } off2 += o; }
    log(`:: check done: ${n} frames, ${holes} uncovered pixels, ${bad} off-palette pixels in the pictures, ${off2} on screen, mean draw ${(ms / n).toFixed(3)} ms`);
  } else { const [w, camX, alt, t] = set.split(',').map(Number); sheet(args[2] || 'one', [st(camX, alt || 0, t || 0)], 1, w, 4, args[3] !== 'back'); }
};
