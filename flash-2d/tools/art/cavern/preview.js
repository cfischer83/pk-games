// Composes the cavern backdrop with the game's own CavernBackdrop and saves contact sheets for checking by eye, Flash pasted in for scale.
//   npx electron tools/canvas.mjs tools/art/cavern/preview.js <outDir> [moods | hall | check | "w,camX,camY,mood,glow,boss,t" name]
import { CavernBackdrop } from '../../../js/render/cavern.js';

export default async ({ loadImage, save, canvas, args, log, fs }) => {
  const out = args[0] || 'preview', set = args[1] || 'moods';
  const flash = await loadImage('img/sprites/heroes/flash.png'), [fx, fy, fw, fh] = JSON.parse(fs.readFileSync('img/sprites/heroes/flash.json')).frames[0];
  const fresh = async () => { const b = new CavernBackdrop(); await b.load({ image: src => loadImage(src).catch(() => null) }); return b; };
  let back = await fresh();
  const shot = (w, s, floor = 190) => { const c = canvas(w, 224), g = c.getContext('2d'); g.imageSmoothingEnabled = false; back.draw(g, w, s);
    g.fillStyle = '#120808'; g.fillRect(0, floor, w, 224 - floor); g.fillStyle = '#6d2400'; g.fillRect(0, floor, w, 2); g.drawImage(flash, fx, fy, fw, fh, Math.round(w * 0.45), floor - fh / 2, fw / 2, fh / 2);
    back.front(g, w, s); return c; };
  const sheet = (name, shots, cols, w, S = 2, floor = 190) => { const rows = Math.ceil(shots.length / cols), c = canvas(cols * (w * S + 6), rows * (224 * S + 6)), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#333'; g.fillRect(0, 0, c.width, c.height);
    shots.forEach((s, i) => { const im = shot(w, s, floor), x = (i % cols) * (w * S + 6), y = Math.floor(i / cols) * (224 * S + 6); g.drawImage(im, x, y, w * S, 224 * S); g.fillStyle = '#000'; g.fillRect(x, y, 230, 12); g.fillStyle = '#ff0'; g.font = '10px monospace'; g.fillText(`mood ${s.mood} cam ${s.camX},${s.camY} glow ${s.glow} boss ${s.boss}`, x + 2, y + 9); });
    save(c, `${out}/${name}.png`); log(':: ' + name, c.width, c.height); };
  const st = (mood, camX, camY, glow = 0, boss = false, t = 3.3) => ({ mood, camX, camY, glow, boss, t });
  if (set === 'moods') {
    sheet('moods_a', [st(0, 300, 0), st(0, 2600, 900), st(0.25, 1400, 400), st(0.25, 4200, -600)], 2, 400, 1.5);
    sheet('moods_b', [st(0.5, 700, 1500), st(0.5, 5200, 2300), st(0.75, 3000, 2900), st(0.75, 6400, 800)], 2, 400, 1.5);
    sheet('moods_c', [st(1, 100, 2000), st(1, 7300, -300), st(1, 4000, 1200, 0.6), st(0.5, 2000, 2600)], 2, 400, 1.5);
  } else if (set === 'hall') {
    back = await fresh(); sheet('hall', [st(0.1, 6000, 500, 0, true), st(0.1, 6000, 470, 0.5, true), st(0.1, 6010, 500, 1, true), st(1, 6000, 500, 1, false)], 2, 400, 1.5, 178);
    back = await fresh(); sheet('hall_big', [st(0.1, 6000, 500, 0, true)], 1, 400, 3, 178);
    back = await fresh(); sheet('hall_wide', [st(0.1, 6000, 500, 0, true), st(0.1, 6000, 500, 1, true)], 1, 480, 2, 178);
  } else if (set === 'check') {
    // nothing uncovered at any camera position, mood or width; and the time a frame takes at 480 wide
    const c = canvas(480, 224), g = c.getContext('2d', { willReadFrequently: true }); let seed = 7, holes = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 400; i++) { const w = [320, 400, 480][i % 3], s = st(rnd(), rnd() * 7500, -900 + rnd() * 3900, i % 5 ? 0 : rnd(), false, rnd() * 300); g.fillStyle = '#ff00ff'; g.fillRect(0, 0, 480, 224); back.draw(g, w, s);
      const d = g.getImageData(0, 0, w, 224).data; let h = 0; for (let p = 0; p < d.length; p += 4) if (d[p] === 255 && d[p + 1] === 0 && d[p + 2] === 255) h++; if (h) { holes += h; log(':: holes', h, JSON.stringify(s)); } }
    const time = (label, mk, n = 3000) => { for (let i = 0; i < 200; i++) { const s = mk(i); back.draw(g, 480, s); back.front(g, 480, s); } const t0 = performance.now(); for (let i = 0; i < n; i++) { const s = mk(i); back.draw(g, 480, s); back.front(g, 480, s); } g.getImageData(0, 0, 1, 1); log(`:: ${label}: ${((performance.now() - t0) / n).toFixed(3)} ms a frame at 480 wide`); };
    time('one mood', i => st(0.5, i * 2.1, 400 + i, 0, false, i / 60)); time('between moods', i => st(0.3, i * 2.1, 400 + i, 0, false, i / 60)); time('deepest with glints', i => st(0.93, i * 2.1, 400 + i, 0, false, i / 60));
    time('between moods with glow', i => st(0.8, i * 2.1, 400 + i, 0.7, false, i / 60)); back = await fresh(); time('boss hall with glow', i => st(0.1, 6000, 500 + (i % 30), 0.7, true, i / 60));
    log(`:: check done: ${holes} uncovered pixels`);
  } else { const [w, camX, camY, mood, glow, boss, t] = set.split(',').map(Number); sheet(args[2] || 'one', [{ camX, camY, mood, glow, boss: !!boss, t: t || 0 }], 1, w, 3); }
};
