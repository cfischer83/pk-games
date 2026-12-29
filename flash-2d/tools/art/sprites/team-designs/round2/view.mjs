// node view.mjs <module> <scale> <out>: the designs beside Flash, one floor, a line at Flash's height
import { save, img, put } from './lib.mjs'; import fs from 'node:fs'; const [mod, S0 = '11', out = 'v.png'] = process.argv.slice(2), S = +S0, F = JSON.parse(fs.readFileSync('flash.json')), m = await import('./' + mod + '.mjs');
const L = [{ r: F.rows, p: F.pal }, ...Object.values(m.v).map(g => { const b = g.box(); return { r: g.rows().slice(b.y0, 58).map(r => r.slice(b.x0, b.x1 + 1)), p: m.P }; })], CW = 52, H = 56, im = img(L.length * CW * S, H * S, '#5f6f7e');
for (let x = 0; x < im.w; x++) for (const [y, c] of [[H - 3, 74], [H - 3 - 45, 120]]) for (let k = 0; k < 2; k++) { const q = ((y * S + (y > 9 ? 0 : -k)) * im.w + x) * 4; if (c === 120 && (x / 8 | 0) % 2) continue; im.d[q] = c; im.d[q + 1] = c + 10; im.d[q + 2] = c + 20; }
L.forEach((d, i) => put(im, d.r, d.p, Math.round((i + 0.5) * CW - d.r[0].length / 2) * S, (H - 3 - d.r.length) * S, S)); save(out, im);
