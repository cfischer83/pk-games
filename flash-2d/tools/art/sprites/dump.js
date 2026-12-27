// text dump of a region: dump.js <png> x y w h
import { Bmp } from './lib.js';
export default async ({ loadImage, args, log }) => {
  const im = await loadImage(args[0]); const [x, y, w, h] = args.slice(1).map(Number);
  const b = Bmp.from(im, x || 0, y || 0, w || im.width, h || im.height);
  // global palette order for stable chars
  const all = Bmp.from(im); const cnt = new Map(); for (const v of all.d) if (v) cnt.set(v, (cnt.get(v) || 0) + 1);
  const chars = '#WwgGdDbBnNsSrRkKyYoOpPqQ'; const pal = new Map([...cnt].sort((a, b) => b[1] - a[1]).map(([v], i) => [v, chars[i]]));
  if (args[5] === 'pal') log([...pal].map(([v, ch]) => ch + '=' + (v & 0xffffff).toString(16).padStart(6, '0') + ' x' + cnt.get(v)).join('\n'));
  const rows = []; let hdr = '   '; for (let i = 0; i < b.w; i++) hdr += (i % 10 === 0 ? (i / 10) % 10 : ' '); rows.push(hdr);
  for (let j = 0; j < b.h; j++) { let r = ''; for (let i = 0; i < b.w; i++) { const v = b.d[j * b.w + i]; r += v ? pal.get(v) : '.'; } rows.push(String(j).padStart(2) + ' ' + r); }
  log(rows.join('\n'));
};
