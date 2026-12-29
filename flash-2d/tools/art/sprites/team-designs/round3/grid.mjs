import { save, img, put, rgb } from './lib.mjs'; import fs from 'node:fs';
export class G { constructor(w = 64, h = 60) { this.w = w; this.h = h; this.a = Array.from({ length: h }, () => Array(w).fill('.')); }
  get(x, y) { return this.a[y]?.[x] ?? '.'; } set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.a[y][x] = c; }
  /** letters over the grid; '.' leaves what is there, '_' rubs it out */
  put(rows, x, y, flip) { (Array.isArray(rows) ? rows : rows.split('\n').filter(r => r.length)).forEach((r, j) => { r = flip ? [...r].reverse() : [...r]; r.forEach((c, i) => { if (c !== '.' && c !== ' ') this.set(x + i, y + j, c === '_' ? '.' : c); }); }); return this; }
  /** like put, but whatever lies behind gets darker right beside the new layer, so the two read apart */
  over(rows, x, y, dark, flip) { rows = (Array.isArray(rows) ? rows : rows.split('\n').filter(r => r.length)).map(r => flip ? [...r].reverse().join('') : r); const on = (i, j) => rows[j]?.[i] && rows[j][i] !== '.' && rows[j][i] !== ' ', hit = new Set();
    rows.forEach((r, j) => [...r].forEach((c, i) => { if (on(i, j)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!on(i + a, j + b)) hit.add((x + i + a) + ',' + (y + j + b)); }));
    for (const h of hit) { const [a, b] = h.split(',').map(Number), c = this.get(a, b); if (c !== '.' && dark[c]) this.set(a, b, dark[c]); } return this.put(rows, x, y); }
  inside(P, x, y) { let n = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) n = !n; } return n; }
  /** closed curve through the points (sharp corners where a point has a third value) */
  curve(p, n = 8) { const o = [], N = p.length; for (let i = 0; i < N; i++) { const b = p[i], c = p[(i + 1) % N], a = b[2] ? b : p[(i - 1 + N) % N], d = c[2] ? c : p[(i + 2) % N]; for (let k = 0; k < n; k++) { const t = k / n, f = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([f(0), f(1)]); } } return o; }
  shape(p, c, { over, under } = {}) { const P = this.curve(p); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.inside(P, x + 0.5, y + 0.5)) { const g = this.get(x, y); if (over && !over.includes(g)) continue; if (under && g !== '.') continue; this.set(x, y, c); } return this; }
  line(p, c, over) { for (let i = 0; i + 1 < p.length; i++) { const [a, b] = p[i], [d, e] = p[i + 1], n = Math.max(Math.abs(d - a), Math.abs(e - b), 1); for (let k = 0; k <= n; k++) { const x = Math.round(a + (d - a) * k / n), y = Math.round(b + (e - b) * k / n); if (!over || over.includes(this.get(x, y))) this.set(x, y, c); } } return this; }
  /** letters `from` whose neighbour at (dx, dy) is not one of `mat` become `to` */
  edge(from, to, dx, dy, mat = from + to) { const s = this.a.map(r => r.slice()), g = (x, y) => s[y]?.[x] ?? '.'; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (from.includes(s[y][x]) && !mat.includes(g(x + dx, y + dy))) this.a[y][x] = to; return this; }
  rows() { return this.a.map(r => r.join('')); }
  box() { let x0 = 99, x1 = 0, y0 = 99, y1 = 0; this.a.forEach((r, y) => r.forEach((c, x) => { if (c !== '.') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } })); return { x0, x1, y0, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 }; } }
const F = JSON.parse(fs.readFileSync(new URL('flash.json', import.meta.url)));
/** a row of designs beside Flash, enlarged, all standing on one line; and the same at game size (x2) under it */
export function sheet(file, list, pal, S = 8, bg = '#4a2a26') { const cw = 60, W = (cw * list.length + 46) * S, H = 62 * S, im = img(W, H + 140, bg); const base = H - 4 * S; for (let x = 0; x < W; x++) for (let y = base; y < H; y++) { const q = (y * W + x) * 4; [im.d[q], im.d[q + 1], im.d[q + 2]] = [106, 62, 50]; }
  put(im, F.rows, F.pal, 4 * S, base - 45 * S, S); put(im, F.rows, F.pal, 40, H + 20, 2);
  list.forEach((g, i) => { const b = g.box(), rows = g.rows().slice(b.y0, b.y1 + 1).map(r => r.slice(b.x0, b.x1 + 1)); const x = (44 + i * cw + Math.floor((cw - b.w) / 2)) * S; put(im, rows, pal, x, base - b.h * S, S); put(im, rows, pal, 40 + (i + 1) * 130, H + 20 + 90 - b.h * 2, 2); });
  save(file, im); }
