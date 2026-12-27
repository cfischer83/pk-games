// Shared tools for the story backgrounds (img/story2). Every picture is one script in this folder:
//   npx electron tools/canvas.mjs tools/art/comic/env/<script>.js [which] [draft]
// 'draft' renders at half size into the work folder only; without it the webp and env.json are written.
import { brush, curve, rng, boxBlur, hex, css } from '../ink.js';
export { brush, curve, rng, boxBlur, hex, css };
export const OUT = 'img/story2', WORK = '/private/tmp/claude-501/s/047931224288/scratchpad/comic/env';
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const C = (c, a = 1) => typeof c === 'string' ? c : css(c, a), H = c => typeof c === 'string' ? hex(c) : c, mixc = (a, b, k) => css(mix(H(a), H(b), k));
export const INK = '#0b0a12';
export const hash2 = seed => (x, y) => { let n = (x * 374761393 + y * 668265263 + seed * 69069) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const noise2 = seed => { const h = hash2(seed); return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(X, Y) * (1 - a) + h(X + 1, Y) * a) * (1 - b) + (h(X, Y + 1) * (1 - a) + h(X + 1, Y + 1) * a) * b; }; };
export const fbm = (seed, oct = 4) => { const n = noise2(seed); return (x, y) => { let v = 0, a = 0.5, s = 0; for (let i = 0; i < oct; i++) { v += a * n(x, y); s += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return v / s; }; };

/** Canvas for one picture; draw in full-size pixels, the context is scaled for drafts. */
export function setup(env, w, h, opaque) { const draft = env.args.includes('draft'), S = draft ? 0.5 : 1, c = env.canvas(Math.round(w * S), Math.round(h * S)), g = c.getContext('2d', { willReadFrequently: true }); g.scale(S, S); g.lineCap = g.lineJoin = 'round'; if (opaque) { g.fillStyle = opaque; g.fillRect(0, 0, w, h); } return { c, g, S, w, h, draft }; }
export function layer(p) { const c = document.createElement('canvas'); c.width = p.c.width; c.height = p.c.height; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(p.S, p.S); g.lineCap = g.lineJoin = 'round'; return { ...p, c, g }; }
/** Save: webp + env.json entry (full size), or a draft PNG. A small preview always goes to the work folder. */
export function done(env, p, name, anchors = {}) {
  const { fs, path } = env; fs.mkdirSync(WORK, { recursive: true });
  const pw = Math.min(p.c.width, 1700), pc = env.canvas(pw, Math.round(p.c.height * pw / p.c.width)), q = pc.getContext('2d'); q.imageSmoothingQuality = 'high';
  if (!anchors.opaque) { for (let y = 0; y < pc.height; y += 16) for (let x = 0; x < pc.width; x += 16) { q.fillStyle = ((x + y) / 16) & 1 ? '#8a8f98' : '#a2a7b0'; q.fillRect(x, y, 16, 16); } } delete anchors.opaque;
  q.drawImage(p.c, 0, 0, pc.width, pc.height); fs.writeFileSync(path.join(WORK, name + '.jpg'), Buffer.from(pc.toDataURL('image/jpeg', 0.88).split(',')[1], 'base64'));
  if (p.draft) { env.log(name, 'draft', p.c.width + 'x' + p.c.height); return; }
  fs.mkdirSync(OUT, { recursive: true }); const b = Buffer.from(p.c.toDataURL('image/webp', 0.9).split(',')[1], 'base64'); fs.writeFileSync(path.join(OUT, name + '.webp'), b);
  const jf = path.join(OUT, 'env.json'), j = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf)) : {}; j[name] = { w: p.c.width, h: p.c.height, ...anchors }; fs.writeFileSync(jf, JSON.stringify(Object.fromEntries(Object.entries(j).sort()), null, 1).replace(/\[\s+([^\]]*?)\s+\]/gs, (m, a) => '[' + a.replace(/\s+/g, ' ') + ']'));
  env.log(name, p.c.width + 'x' + p.c.height, Math.round(b.length / 1024) + ' KB');
}

// ---- ink ----------------------------------------------------------------------------------------
export const poly = (g, P, fill) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } };
/** Ruled ink line whose weight swells from w0 to w1 (and tapers at an end when that width is 0). */
export function rule(g, a, b, w0, w1 = w0, col) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 0.3) return; const nx = -dy / l / 2, ny = dx / l / 2; if (col) g.fillStyle = col; g.beginPath(); g.moveTo(a[0] + nx * w0, a[1] + ny * w0); g.lineTo(b[0] + nx * w1, b[1] + ny * w1); g.lineTo(b[0] - nx * w1, b[1] - ny * w1); g.lineTo(a[0] - nx * w0, a[1] - ny * w0); g.closePath(); g.fill(); }
/** Brush stroke through points, widest in the middle (or at the start when 'from'). */
export function stroke(g, P, w, col, from = false) { if (col) g.fillStyle = col; const n = P.length; brush(g, P, P.map((_, i) => from ? w * (1 - i / (n - 1)) ** 1.2 + 0.15 : w * Math.sin(Math.PI * clamp((i + 0.6) / (n + 0.2))) ** 0.7)); }
/** Feathering: tapered strokes pulled from the line a-b in direction d; length follows a slow wave so neighbours grow and shrink together. */
export function feather(g, a, b, d, len, R, opt = {}) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), gap = opt.gap ?? 5, n = Math.max(1, Math.floor(L / gap)), ph = R() * 9, f = opt.freq ?? 0.045; if (opt.col) g.fillStyle = opt.col; for (let i = 0; i <= n; i++) { const t = (i + (R() - 0.5) * 0.3) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, wv = 0.5 + 0.5 * Math.sin(i * gap * f + ph) * Math.sin(i * gap * f * 0.37 + ph * 2), l = len * (0.25 + 0.75 * wv * wv) * (0.8 + 0.4 * R()) * (opt.fade ? opt.fade(t) : 1); if (l < 2) continue; const w = (opt.w ?? gap * 0.62) * (0.8 + 0.4 * R()); g.beginPath(); g.moveTo(x - d[1] * w / 2, y + d[0] * w / 2); g.lineTo(x + d[0] * l, y + d[1] * l); g.lineTo(x + d[1] * w / 2, y - d[0] * w / 2); g.closePath(); g.fill(); } }
/** Parallel hatch lines inside the current clip: from a-b, stepping by 'step' along it, drawn in direction d for a length given by lenAt(t). */
export function hatch(g, a, b, d, lenAt, R, step = 6, w = 1.3, col) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / step); if (col) g.fillStyle = col; for (let i = 0; i <= n; i++) { const t = (i + R() * 0.25) / Math.max(1, n), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, l = lenAt(t) * (0.75 + 0.5 * R()); if (l > 2) rule(g, [x, y], [x + d[0] * l, y + d[1] * l], w * (0.8 + 0.5 * R()), 0.2); } }
/** Ink spatter and dry-brush specks. */
export function spatter(g, R, x0, y0, x1, y1, n, col = INK, max = 2.2) { g.fillStyle = col; for (let i = 0; i < n; i++) { const r = max * R() ** 3 + 0.35; g.beginPath(); g.arc(lerp(x0, x1, R()), lerp(y0, y1, R()), r, 0, 7); g.fill(); } }

// ---- pixel passes -------------------------------------------------------------------------------
/** Airbrush mottling and print grain, kept inside the painted area. amount ~ 0.05. */
export function grain(p, amount = 0.05, seed = 5, scale = 90) { const { c } = p, g = c.getContext('2d'), W = c.width, Hh = c.height, im = g.getImageData(0, 0, W, Hh), D = im.data, f = fbm(seed, 3), h = hash2(seed + 3), k = 1 / (scale * p.S); for (let y = 0, i = 0; y < Hh; y++) for (let x = 0; x < W; x++, i += 4) { if (!D[i + 3]) continue; const m = 1 + (f(x * k, y * k) - 0.5) * amount * 4 + (h(x, y) - 0.5) * amount * 1.1; D[i] = clamp(D[i] * m, 0, 255); D[i + 1] = clamp(D[i + 1] * m, 0, 255); D[i + 2] = clamp(D[i + 2] * m, 0, 255); } g.putImageData(im, 0, 0); }
/** Paint over what is already there only (keeps the layer's transparency): fn(g) draws the haze or glow. */
export function atop(p, fn, op = 'source-atop') { p.g.save(); p.g.globalCompositeOperation = op; fn(p.g); p.g.restore(); }
export const vgrad = (g, y0, y1, stops) => { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([t, c]) => gr.addColorStop(t, C(c))); return gr; };
export const rgrad = (g, x, y, r, stops) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([t, c]) => gr.addColorStop(t, C(c))); return gr; };

/**
 * Feathering for pixel-shaded forms: tapered strokes pulled out of the solid blacks toward the light.
 * g is an unscaled context over the same W x H buffers; tone = light per pixel, own = form id (0 none), black = 1 where solid black.
 */
export function featherTone(g, W, Hh, tone, own, black, K, R, opt = {}) {
  const gap = (opt.step ?? 5) * K, cell = new Map(), key = (x, y) => Math.floor(x / gap) * 100003 + Math.floor(y / gap), wave = noise2(opt.seed ?? 3), ok = opt.ok;
  const near = (x, y) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of cell.get(key(x + a * gap, y + b * gap)) || []) if ((q[0] - x) ** 2 + (q[1] - y) ** 2 < gap * gap) return true; return false; };
  g.fillStyle = opt.col ?? INK;
  for (let y = 2; y < Hh - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; if (!black[i] || (black[i - 1] && black[i + 1] && black[i - W] && black[i + W])) continue; const f = own[i]; if (ok && !ok(f, x, y)) continue; if (near(x, y)) continue;
    const at = (X, Y) => { const j = clamp(Y, 0, Hh - 1) * W + clamp(X, 0, W - 1); return own[j] === f ? tone[j] : tone[i]; }; let gx = 0, gy = 0; for (const r of [4, 8, 13]) { const q = Math.round(r * K); gx += at(x + q, y) - at(x - q, y); gy += at(x, y + q) - at(x, y - q); } const gl = Math.hypot(gx, gy); if (gl < 0.03) continue; gx /= gl; gy /= gl; if (opt.dir) { const d = opt.dir(i, x, y, gx, gy); if (!d) continue; gx = d[0]; gy = d[1]; }
    const k0 = key(x, y); if (!cell.has(k0)) cell.set(k0, []); cell.get(k0).push([x, y]);
    const wv = wave(x / (26 * K) + 40, y / (26 * K)), len = (opt.len ?? 1) * K * (5 + 34 * wv ** 1.8) * (0.85 + 0.3 * R()), w0 = gap * (0.9 + 0.3 * R()); if (len < 3 * K) continue;
    let n = 0; for (; n < 10; n++) { const X = Math.round(x + gx * len * (n + 1) / 10), Y = Math.round(y + gy * len * (n + 1) / 10); if (X < 0 || Y < 0 || X >= W || Y >= Hh || own[Y * W + X] !== f) break; } if (n < 3) continue; const l = len * n / 10;
    g.beginPath(); g.moveTo(x - gx * 2 * K - gy * w0 / 2, y - gy * 2 * K + gx * w0 / 2); g.lineTo(x + gx * l, y + gy * l); g.lineTo(x - gx * 2 * K + gy * w0 / 2, y - gy * 2 * K - gx * w0 / 2); g.closePath(); g.fill(); }
}
/** Comic tone ramp: deep shade, shade, a hard cut to the base colour, then a glow toward the highlight. */
export function ramp(t, base, shade, deep, hi, cut = 0.36, glow = 0.35) { let c = mix(deep, shade, sstep(-0.35, 0.12, t)); c = mix(c, base, sstep(0.1, 0.52, t) * 0.5 + sstep(cut - 0.012, cut + 0.012, t) * 0.5); return mix(c, hi, sstep(0.72, 1, t) * glow); }
