// Draws a walking hero:  npx electron tools/canvas.mjs tools/art/comic/walk/sheet.js <name> <preview|save> [work folder]
//   preview: <work>/<name>_big.png (one moment, large), <name>_strip.png (eight moments), <name>_face.png (the head close up)
//   save:    img/story2/walk_<name>.webp (24 moments of the body, 6 x 4), walk_<name>_head.webp, walk_<name>_back.webp and walk.json
import { draw } from '../flat.js';
import { pose } from './rig.js';
export const N = 24, COLS = 6, KB = 0.8, KH = 1.15;                     // picture pixels per unit: body, head
const BIG = [-3000, -3000, 3000, 3000];
/** Draws groups on a context in the figure's units. A group may carry its own place: { parts, x, y, a, k }: k = units per pixel of the picture it was traced from. */
export function put(g, groups, line) { for (const q of groups || []) { g.save(); if (q.x !== undefined) g.translate(q.x, q.y); if (q.a) g.rotate(q.a); const k = q.k ?? 1; g.scale(k, k); if (q.ox !== undefined) g.translate(-q.ox, -q.oy); draw(g, { parts: q.parts, view: BIG, line: (q.line ?? line) / k, light: q.light }); g.restore(); } }
export function whole(g, fig, p) { const J = pose(fig.rig, p); const head = L => { if (!L) return; g.save(); g.translate(J.head[0], J.head[1]); g.rotate(J.headTurn); put(g, L, fig.line); g.restore(); }; head(fig.back); put(g, fig.body(J), fig.line); head(fig.head); return J; }
const SS = 2;
export default async ({ canvas, save, args, log, fs, path }) => {
  const [name, mode = 'preview', work = '.'] = args, { default: fig } = await import('file://' + path.resolve(`tools/art/comic/walk/${name}.js`)); fs.mkdirSync(work, { recursive: true });
  const shot = (w, h, K, x, y, fn, bg) => { const c = canvas(Math.round(w * K * SS), Math.round(h * K * SS)), g = c.getContext('2d'); g.scale(K * SS, K * SS); g.translate(x, y); fn(g); const o = canvas(Math.round(w * K), Math.round(h * K)), q = o.getContext('2d'); if (bg) { q.fillStyle = bg; q.fillRect(0, 0, o.width, o.height); } q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, o.width, o.height); return o; };
  if (mode === 'preview') { const BG = '#5b7fb8', floor = g => { g.fillStyle = '#33476e'; g.fillRect(-2000, 0, 4000, 200); }, turn = g => g.scale(-1, 1);
    save(shot(1250, 1190, 1.15, 640, 1110, g => { floor(g); turn(g); whole(g, fig, 0.03); }, BG), path.join(work, name + '_big.png'));
    save(shot(920 * 4, 1150 * 2, 0.55, 460, 1080, g => { for (let i = 0; i < 8; i++) { g.save(); g.translate((i % 4) * 920, Math.floor(i / 4) * 1150); floor(g); g.beginPath(); g.rect(-460, -1080, 920, 1150); g.clip(); turn(g); whole(g, fig, i / 8); g.restore(); } }, BG), path.join(work, name + '_strip.png'));
    const J = pose(fig.rig, 0.03); save(shot(760, 640, 1.6, -(-J.head[0]) + 380, -J.head[1] + 520, g => { turn(g); whole(g, fig, 0.03); }, BG), path.join(work, name + '_face.png')); log(name, 'previews in', path.resolve(work)); return; }
  // save: find the box each layer needs, then draw it
  const bounds = (fn, times) => { const K = 0.25, W = 3200, H = 2400, c = canvas(W * K, H * K), g = c.getContext('2d', { willReadFrequently: true }); g.scale(K, K); g.translate(W / 2, 1900); for (const t of times) { g.save(); g.scale(-1, 1); fn(g, t); g.restore(); } const D = g.getImageData(0, 0, c.width, c.height).data; let a = 1e9, b = 1e9, d = -1, e = -1; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (D[(y * c.width + x) * 4 + 3]) { a = Math.min(a, x); d = Math.max(d, x); b = Math.min(b, y); e = Math.max(e, y); } if (d < 0) return null; return [a / K - W / 2 - 8, b / K - 1900 - 8, (d + 1) / K - W / 2 + 8, (e + 1) / K - 1900 + 8]; };
  const out = {}, webp = (c, f, q = 0.93) => { const b = Buffer.from(c.toDataURL('image/webp', q).split(',')[1], 'base64'); fs.writeFileSync(`img/story2/${f}.webp`, b); log(f, c.width + 'x' + c.height, Math.round(b.length / 1024) + ' kB'); };
  const T = Array.from({ length: N }, (_, i) => i / N), body = (g, t) => put(g, fig.body(pose(fig.rig, t)), fig.line), B = bounds(body, T), cw = Math.ceil((B[2] - B[0]) * KB), ch = Math.ceil((B[3] - B[1]) * KB), rows = Math.ceil(N / COLS), sheet = canvas(cw * COLS, ch * rows), sg = sheet.getContext('2d');
  T.forEach((t, i) => sg.drawImage(shot(cw / KB, ch / KB, KB, -B[0], -B[1], g => { g.scale(-1, 1); body(g, t); }), (i % COLS) * cw, Math.floor(i / COLS) * ch)); webp(sheet, 'walk_' + name); out.body = { cell: [cw, ch], at: [-B[0] * KB, -B[1] * KB], k: KB, n: N, cols: COLS };
  for (const L of ['head', 'back']) if (fig[L]) { const fn = g => put(g, fig[L], fig.line), b = bounds(fn, [0]), w = Math.ceil((b[2] - b[0]) * KH), h = Math.ceil((b[3] - b[1]) * KH); webp(shot(w / KH, h / KH, KH, -b[0], -b[1], g => { g.scale(-1, 1); fn(g); }), `walk_${name}_${L}`); out[L] = { size: [w, h], at: [-b[0] * KH, -b[1] * KH], k: KH }; }
  out.stride = pose(fig.rig, 0).R.stride; out.path = T.map(t => { const J = pose(fig.rig, t); return [-J.head[0], J.head[1], -J.headTurn].map(v => +v.toFixed(3)); });
  const jf = 'img/story2/walk.json', j = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf)) : {}; j[name] = out; fs.writeFileSync(jf, JSON.stringify(Object.fromEntries(Object.entries(j).sort())));
};
