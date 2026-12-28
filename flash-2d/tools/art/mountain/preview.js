// Composes the backdrop with the game's own MountainBackdrop and saves enlarged stills for checking by eye.
//   npx electron tools/canvas.mjs tools/art/mountain/preview.js <outDir> [set]
//   set: tour (default) | crash | seams | check | "w,alt,camX,along,crash,heat,t" [name]
import { MountainBackdrop } from '../../../js/render/mountain.js';

export default async ({ loadImage, save, canvas, args, log }) => {
  const out = args[0] || 'preview', set = args[1] || 'tour';
  const back = new MountainBackdrop(); await back.load({ image: src => loadImage(src).catch(() => null) });
  let worst = 0;
  const shot = (w, s) => { const c = canvas(w, 224), g = c.getContext('2d'); g.imageSmoothingEnabled = false; const t0 = performance.now(); back.draw(g, w, s); back.front(g, w, s); worst = Math.max(worst, performance.now() - t0); return c; };
  const sheet = (name, shots, cols, w, S = 3, prep = null) => { const rows = Math.ceil(shots.length / cols), c = canvas(cols * (w * S + 6), rows * (224 * S + 6)), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#222'; g.fillRect(0, 0, c.width, c.height);
    shots.forEach((s, i) => { if (prep) prep(s, i); const im = shot(w, s), x = (i % cols) * (w * S + 6), y = Math.floor(i / cols) * (224 * S + 6); g.drawImage(im, x, y, w * S, 224 * S); g.fillStyle = '#000'; g.fillRect(x, y, 210, 12); g.fillStyle = '#ff0'; g.font = '10px monospace'; g.fillText(`alt ${s.alt} cam ${Math.round(s.camX)} al ${s.along} cr ${s.crash} h ${s.heat}`, x + 2, y + 9); });
    save(c, `${out}/${name}.png`); log(':: ' + name, c.width, c.height, 'slowest draw ms', worst.toFixed(2)); };
  const st = (alt, camX, along, crash = null, heat = 0, t = 3.3) => ({ alt, camX, along, crash, heat, t });
  if (set === 'tour') {
    sheet('tour_a', [st(0, 0, 0), st(0.15, 5200, 0.1)], 1, 400);
    sheet('tour_b', [st(0.3, 11000, 0.2), st(0.5, 17300, 0.3)], 1, 400);
    sheet('tour_c', [st(0.75, 23800, 0.4), st(1, 30500, 0.5)], 1, 400);
    sheet('tour_d', [st(0, 2600, 0.04), st(1, 28000, 0.47, null, 1)], 1, 480);
    sheet('tour_e', [st(0.6, 41000, 0.7, 60, 0.5), st(0.05, 58000, 0.97, 200)], 1, 400);
  } else if (set === 'city') {
    // the far city at the foot, half way up and at the peak, at the three widths
    for (const w of [320, 400, 480]) sheet('city_' + w, [st(0, 1500, 0.02), st(0.5, 30000, 0.33), st(1, 45000, 0.5), st(0.1, 85000, 0.98, null, 0, 7)], w === 480 ? 1 : 2, w, w === 480 ? 2 : w === 400 ? 1.5 : 1.8);
  } else if (set === 'crash') {
    // the fall, the jet and the impact, moment by moment: standing still at 400 and 320 wide, running at 400 px/s at 480 wide, low and at the peak
    const seq = [0.5, 0.9, 1.3, 1.7, 2.1, 2.45, 2.65, 2.8, 2.95, 3.1, 3.3, 3.42, 3.55, 4.6, 7];
    for (const [name, w, alt, speed] of [['crash_still400', 400, 0.25, 0], ['crash_still320', 320, 0.25, 0], ['crash_run480', 480, 0.55, 400], ['crash_low400', 400, 0.02, 0], ['crash_peak400', 400, 0.95, 0]]) {
      back.site = null; back.last = null; shot(w, st(alt, 9000 - speed * 0.02, 0.2, null, 0, 9.98));
      sheet(name, seq.map(c => st(alt, 9000 + c * speed, 0.2, c, 0.2, 10 + c)), 3, w, 1); }
    for (const c of [1.2, 2.4, 3.05, 3.4, 5]) { back.site = null; back.last = null; shot(400, st(0.25, 9000, 0.2, null, 0, 9.98)); shot(400, st(0.25, 9000, 0.2, 0.02, 0.2, 10)); sheet('crash_big_' + c, [st(0.25, 9000, 0.2, c, 0.2, 10 + c)], 1, 400); }
  } else if (set === 'seams') {
    // every tiling strip, wrapped so its seam is in the middle of the picture
    const names = ['bands', 'pall', 'glow', 'ocean', 'mid', 'forest_far', 'forest_near', 'sea_rear', 'sea_front', 'heat', 'sky'], S = 3, cw = 200;
    const c = canvas(cw * S * 2 + 6, names.length * 70 * S), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#6d91b6'; g.fillRect(0, 0, c.width, c.height);
    names.forEach((n, i) => { const im = back.img[n]; if (!im) return; const hh = Math.min(68, im.height), y = (i % 6) * 70 * S, x = i < 6 ? 0 : cw * S + 6;
      g.drawImage(im, im.width - cw / 2, 0, cw / 2, hh, x, y, cw / 2 * S, hh * S); g.drawImage(im, 0, 0, cw / 2, hh, x + cw / 2 * S, y, cw / 2 * S, hh * S); g.fillStyle = '#f00'; g.fillRect(x + cw / 2 * S, y, 1, 4); g.fillStyle = '#6d91b6'; });
    save(c, `${out}/seams.png`); log(':: seams', c.width, c.height);
  } else if (set === 'check') {
    // no uncovered pixel at any height, width or moment; every colour a Mega Drive colour; time per frame
    const md = new Set([0, 36, 72, 109, 145, 182, 218, 255]); let bad = 0, holes = 0, n = 0, ms = 0;
    for (const [k, im] of Object.entries(back.img)) { if (!im || k.startsWith('pyramid_')) continue; const c = canvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data; let off = 0;
      for (let i = 0; i < d.length; i += 4) if ((d[i + 3] !== 0 && d[i + 3] !== 255) || (d[i + 3] && !(md.has(d[i]) && md.has(d[i + 1]) && md.has(d[i + 2])))) off++; if (off) { bad += off; log(':: off-palette pixels in', k, off); } }
    const c = canvas(480, 224), g = c.getContext('2d', { willReadFrequently: true }); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 600; i++) { const w = [320, 400, 480][i % 3], alt = -0.1 + 1.2 * rnd(), s = { alt, camX: rnd() * 90000, along: rnd(), t: rnd() * 500, crash: i % 4 === 0 ? null : rnd() * (i % 4 === 1 ? 3 : 40), heat: rnd() };
      if (i % 4 !== 3) back.site = null; g.fillStyle = '#ff00ff'; g.fillRect(0, 0, 480, 224); const t0 = performance.now(); back.draw(g, w, s); back.front(g, w, s); ms += performance.now() - t0; n++;
      const d = g.getImageData(0, 0, w, 224).data; let h = 0; for (let p = 0; p < d.length; p += 4) if (d[p] === 255 && d[p + 1] === 0 && d[p + 2] === 255) h++; if (h) { holes += h; log(':: holes', h, JSON.stringify(s), w); } }
    log(`:: check done: ${n} frames, ${holes} uncovered pixels, ${bad} off-palette pixels, mean draw ${(ms / n).toFixed(3)} ms`);
  } else { const [w, alt, camX, along, crash, heat, t] = set.split(',').map(v => (v === 'null' ? null : +v)); sheet(args[2] || 'one', [{ alt, camX, along, crash, heat: heat || 0, t: t || 0 }], 1, w); }
};
