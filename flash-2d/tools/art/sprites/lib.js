// Tiny pixel-art toolkit used by all sprite generators. No anti-aliasing anywhere: a Bmp is a grid of
// opaque colours (0 = transparent, otherwise 0x1000000 | rgb).

export const MD = [0, 36, 72, 109, 145, 182, 218, 255];
const cache = new Map();
/** '#rgb' / '#rrggbb' / number / null -> internal colour value */
export function C(c) {
  if (c == null || c === 0 || c === '.') return 0;
  if (typeof c === 'number') return c >= 0x1000000 ? c : 0x1000000 | c;
  let v = cache.get(c);
  if (v === undefined) {
    let s = c.replace('#', '');
    if (s.length === 3) s = s.split('').map(ch => ch + ch).join('');
    v = 0x1000000 | parseInt(s, 16);
    cache.set(c, v);
  }
  return v;
}
export const rgb = v => [(v >> 16) & 255, (v >> 8) & 255, v & 255];
export const fromRGB = (r, g, b) => 0x1000000 | (r << 16) | (g << 8) | b;
const snap1 = v => { let best = 0, bd = 1e9; for (const m of MD) { const d = Math.abs(m - v); if (d < bd) { bd = d; best = m; } } return best; };
/** snap a colour to the Mega Drive channel levels */
export const snap = v => { if (!v) return 0; const [r, g, b] = rgb(C(v)); return fromRGB(snap1(r), snap1(g), snap1(b)); };
/** m = digits 0-7 per channel, e.g. md('730') */
export const md = s => fromRGB(MD[+s[0]], MD[+s[1]], MD[+s[2]]);
/** ramp from a string of md triplets: R('100 210 420 630') dark -> light */
export const R = s => s.trim().split(/\s+/).map(md);

export class Bmp {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  static from(img, sx = 0, sy = 0, sw = img.width - sx, sh = img.height - sy) {
    const c = document.createElement('canvas'); c.width = sw; c.height = sh;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const id = g.getImageData(0, 0, sw, sh).data, b = new Bmp(sw, sh);
    for (let i = 0; i < sw * sh; i++) if (id[i * 4 + 3] >= 128) b.d[i] = fromRGB(id[i * 4], id[i * 4 + 1], id[i * 4 + 2]);
    return b;
  }
  /** rows of characters, pal maps char -> colour; '.' and ' ' are transparent */
  static map(rows, pal) {
    if (typeof rows === 'string') rows = rows.split('\n').filter(r => r.length);
    const w = Math.max(...rows.map(r => r.length)), b = new Bmp(w, rows.length);
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch === '.' || ch === ' ') continue;
      if (!(ch in pal)) throw new Error('unknown palette char ' + ch); b.d[y * w + x] = C(pal[ch]); } });
    return b;
  }
  clone() { const b = new Bmp(this.w, this.h); b.d.set(this.d); return b; }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { return this.in(x, y) ? this.d[y * this.w + x] : 0; }
  px(x, y, c) { x = Math.round(x); y = Math.round(y); if (this.in(x, y)) this.d[y * this.w + x] = C(c); return this; }
  /** set only where something is already drawn */
  pxOn(x, y, c) { if (this.get(x, y)) this.px(x, y, c); return this; }
  /** set only where nothing is drawn */
  pxOff(x, y, c) { if (this.in(x, y) && !this.get(x, y)) this.px(x, y, c); return this; }
  rect(x, y, w, h, c) { c = C(c); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.in(i, j)) this.d[j * this.w + i] = c; return this; }
  hline(x0, x1, y, c) { if (x1 < x0) [x0, x1] = [x1, x0]; return this.rect(x0, y, x1 - x0 + 1, 1, c); }
  vline(x, y0, y1, c) { if (y1 < y0) [y0, y1] = [y1, y0]; return this.rect(x, y0, 1, y1 - y0 + 1, c); }
  line(x0, y0, x1, y1, c, th = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { if (th <= 1) this.px(x0, y0, c); else this.rect(x0 - ((th - 1) >> 1), y0 - ((th - 1) >> 1), th, th, c);
      if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    return this;
  }
  /** fill every pixel where fn(x,y) returns a colour (falsy = leave) */
  each(fn, x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) {
    for (let y = Math.max(0, y0 | 0); y < Math.min(this.h, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(this.w, x1); x++) {
      const c = fn(x, y, this.d[y * this.w + x]); if (c !== undefined && c !== null && c !== false) this.d[y * this.w + x] = C(c); }
    return this;
  }
  ellipse(cx, cy, rx, ry, c) {
    return this.each((x, y) => { const u = (x - cx) / rx, v = (y - cy) / ry; return u * u + v * v <= 1 ? c : undefined; }, cx - rx - 1, cy - ry - 1, cx + rx + 2, cy + ry + 2);
  }
  ring(cx, cy, r, th, c) {
    return this.each((x, y) => { const d = Math.hypot(x - cx, y - cy); return d <= r && d > r - th ? c : undefined; }, cx - r - 1, cy - r - 1, cx + r + 2, cy + r + 2);
  }
  poly(pts, c) {
    const ys = pts.map(p => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) { const xs = []; const yy = y + 0.001;
      for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= yy && by > yy) || (by <= yy && ay > yy)) xs.push(ax + (yy - ay) / (by - ay) * (bx - ax)); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) this.hline(Math.round(xs[i]), Math.round(xs[i + 1]), y, c); }
    return this;
  }
  /** sphere-ish shading of an ellipse. ramp dark->light; light from upper-left */
  ball(cx, cy, rx, ry, ramp, { lx = -0.55, ly = -0.65, bias = 0, spec = null } = {}) {
    const n = ramp.length; const ll = Math.hypot(lx, ly, 0.55); const L = [lx / ll, ly / ll, 0.55 / ll];
    this.each((x, y) => { const u = (x - cx) / rx, v = (y - cy) / ry, q = u * u + v * v; if (q > 1) return;
      const z = Math.sqrt(1 - q); let l = u * L[0] + v * L[1] + z * L[2]; l = l * 0.5 + 0.5 + bias;
      const i = Math.max(0, Math.min(n - 1, Math.floor(l * n))); return ramp[i]; }, cx - rx - 1, cy - ry - 1, cx + rx + 2, cy + ry + 2);
    if (spec) this.px(Math.round(cx + lx * rx * 0.6), Math.round(cy + ly * ry * 0.6), spec);
    return this;
  }
  /** horizontal tube (bands vary with y). t: 0 top .. 1 bottom mapped through ramp light->dark profile */
  tubeH(x, y, w, h, ramp) { const prof = tubeProfile(h, ramp); for (let j = 0; j < h; j++) this.rect(x, y + j, w, 1, prof[j]); return this; }
  tubeV(x, y, w, h, ramp) { const prof = tubeProfile(w, ramp); for (let i = 0; i < w; i++) this.rect(x + i, y, 1, h, prof[i]); return this; }
  /** bevelled plate: light top/left edge, dark bottom/right edge */
  plate(x, y, w, h, [dark, mid, light]) { this.rect(x, y, w, h, mid); this.rect(x, y, w, 1, light); this.rect(x, y, 1, h, light);
    this.rect(x, y + h - 1, w, 1, dark); this.rect(x + w - 1, y, 1, h, dark); return this; }
  /** draw src onto this. opts: flipX, flipY, mask(only where this has pixels), under(only where empty), tint(fn colour->colour) */
  blit(src, dx = 0, dy = 0, { flipX = false, flipY = false, mask = false, under = false, tint = null } = {}) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      let c = src.d[(flipY ? src.h - 1 - y : y) * src.w + (flipX ? src.w - 1 - x : x)]; if (!c) continue;
      const tx = dx + x, ty = dy + y; if (!this.in(tx, ty)) continue; const cur = this.d[ty * this.w + tx];
      if (mask && !cur) continue; if (under && cur) continue; if (tint) c = C(tint(c)); if (c) this.d[ty * this.w + tx] = c; }
    return this;
  }
  crop(x, y, w, h) { const b = new Bmp(w, h); b.blit(this, -x, -y); return b; }
  bounds() { let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.d[y * this.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; }
  flipX() { const b = new Bmp(this.w, this.h); b.blit(this, 0, 0, { flipX: true }); return b; }
  flipY() { const b = new Bmp(this.w, this.h); b.blit(this, 0, 0, { flipY: true }); return b; }
  /** nearest-neighbour rotation about (cx,cy) by deg (clockwise on screen), same canvas size */
  rotate(deg, cx = this.w / 2, cy = this.h / 2) { const b = new Bmp(this.w, this.h), a = -deg * Math.PI / 180, s = Math.sin(a), c = Math.cos(a);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      b.d[y * this.w + x] = this.get(Math.floor(cx + dx * c - dy * s), Math.floor(cy + dx * s + dy * c)); } return b; }
  shift(dx, dy) { const b = new Bmp(this.w, this.h); b.blit(this, dx, dy); return b; }
  /** replace colours: map of from->to (colour values or strings) */
  recolor(map) { const m = new Map(); for (const [k, v] of (map instanceof Map ? map : Object.entries(map))) m.set(C(k), C(v));
    for (let i = 0; i < this.d.length; i++) { const t = m.get(this.d[i]); if (t !== undefined) this.d[i] = t; } return this; }
  tint(fn) { for (let i = 0; i < this.d.length; i++) if (this.d[i]) this.d[i] = C(fn(this.d[i])); return this; }
  /** 1px outline in empty pixels touching drawn pixels. c may be a function (x,y,neighbourColour)->colour. diag adds corner pixels */
  outline(c, { diag = false, only = null } = {}) {
    const src = this.d.slice(), w = this.w, h = this.h, g = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? src[y * w + x] : 0);
    const N = diag ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (src[y * w + x]) continue;
      for (const [dx, dy] of N) { const n = g(x + dx, y + dy); if (n && (!only || only(n))) { this.d[y * w + x] = C(typeof c === 'function' ? c(x, y, n, dx, dy) : c); break; } } }
    return this;
  }
  /** darken the outermost drawn pixels instead of growing (inner outline). fn(colour, x, y) -> colour */
  rim(fn, { sides = [[1, 0], [-1, 0], [0, 1], [0, -1]] } = {}) {
    const src = this.d.slice(), w = this.w, h = this.h, g = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? src[y * w + x] : 0);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = src[y * w + x]; if (!c) continue;
      for (const [dx, dy] of sides) if (!g(x + dx, y + dy)) { const r = fn(c, x, y, dx, dy); if (r !== undefined) this.d[y * w + x] = C(r); break; } }
    return this;
  }
  /** flood fill connected same-coloured region */
  flood(x, y, c) { c = C(c); const t = this.get(x, y); if (t === c) return this; const st = [[x, y]];
    while (st.length) { const [a, b] = st.pop(); if (!this.in(a, b) || this.d[b * this.w + a] !== t) continue; this.d[b * this.w + a] = c;
      st.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } return this; }
  /** remove isolated pixels (no 8-neighbours) or blobs smaller than n pixels */
  despeckle(n = 1) { const w = this.w, h = this.h, seen = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { if (!this.d[i] || seen[i]) continue; const comp = [], st = [i]; seen[i] = 1;
      while (st.length) { const k = st.pop(); comp.push(k); const x = k % w, y = (k / w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= w || b >= h) continue; const q = b * w + a;
          if (this.d[q] && !seen[q]) { seen[q] = 1; st.push(q); } } }
      if (comp.length <= n) for (const k of comp) this.d[k] = 0; }
    return this; }
  snapMD() { for (let i = 0; i < this.d.length; i++) this.d[i] = snap(this.d[i]); return this; }
  count() { let n = 0; for (const v of this.d) if (v) n++; return n; }
  toCanvas(scale = 1) { const c = document.createElement('canvas'); c.width = this.w * scale; c.height = this.h * scale; const g = c.getContext('2d');
    const id = g.createImageData(this.w, this.h); for (let i = 0; i < this.d.length; i++) { const v = this.d[i]; if (!v) continue;
      id.data[i * 4] = (v >> 16) & 255; id.data[i * 4 + 1] = (v >> 8) & 255; id.data[i * 4 + 2] = v & 255; id.data[i * 4 + 3] = 255; }
    if (scale === 1) { g.putImageData(id, 0, 0); return c; }
    const t = document.createElement('canvas'); t.width = this.w; t.height = this.h; t.getContext('2d').putImageData(id, 0, 0);
    g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, c.width, c.height); return c; }
  /** text dump for debugging, with an auto palette legend */
  dump(log) { const chars = '#@%&*+=-:~^ovxzsLTYJCUOQ0123456789abcdefghijklmn'; const pal = new Map(); const rows = [];
    for (let y = 0; y < this.h; y++) { let r = ''; for (let x = 0; x < this.w; x++) { const v = this.d[y * this.w + x]; if (!v) { r += '.'; continue; }
        if (!pal.has(v)) pal.set(v, chars[pal.size % chars.length]); r += pal.get(v); } rows.push(String(y).padStart(2) + ' ' + r); }
    log(rows.join('\n')); log([...pal].map(([v, ch]) => ch + '=' + (v & 0xffffff).toString(16).padStart(6, '0')).join(' ')); }
}

function tubeProfile(n, ramp) {
  // ramp dark->light. highlight near 25%, darkest at the far edge
  const m = ramp.length, out = [];
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; let l = 1 - Math.abs(t - 0.28) / 0.72; l = Math.pow(Math.max(0, l), 0.9);
    out.push(ramp[Math.max(0, Math.min(m - 1, Math.floor(l * m)))]); }
  return out;
}

/** seeded rng */
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/** A frame is { bmp, ax, ay }. Collects named animations and packs them into one sheet. */
export class Sheet {
  constructor(name, width = 512) { this.name = name; this.width = width; this.anims = []; }
  /** frames: array of {bmp, ax, ay} (or [bmp, ax, ay]). trims each frame to its content, keeping the anchor */
  add(name, frames, { fps = 8, loop = true, trim = true, pad = 0, extra = null } = {}) {
    const fr = frames.map(f => { let bmp, ax, ay; if (Array.isArray(f)) [bmp, ax, ay] = f; else ({ bmp, ax, ay } = f);
      if (trim) { const b = bmp.bounds(); if (b) { const x = Math.max(0, b.x - pad), y = Math.max(0, b.y - pad), x1 = Math.min(bmp.w, b.x + b.w + pad), y1 = Math.min(bmp.h, b.y + b.h + pad);
        if (ay === 'bottom') ay = b.y + b.h; if (ay === 'top') ay = b.y; if (ax === 'center') ax = b.x + (b.w >> 1);
        bmp = bmp.crop(x, y, x1 - x, y1 - y); ax -= x; ay -= y; } }
      if (ay === 'bottom') ay = bmp.h; if (ay === 'top') ay = 0; if (ax === 'center') ax = bmp.w >> 1;
      return { bmp, ax, ay }; });
    this.anims.push({ name, frames: fr, fps, loop, extra }); return this;
  }
  pack() {
    let x = 1, y = 1, rowH = 0; const W = this.width;
    for (const a of this.anims) for (const f of a.frames) { if (x + f.bmp.w + 1 > W) { x = 1; y += rowH + 1; rowH = 0; }
      f.x = x; f.y = y; x += f.bmp.w + 1; rowH = Math.max(rowH, f.bmp.h); }
    const H = y + rowH + 1, out = new Bmp(W, H);
    const anims = {};
    for (const a of this.anims) { for (const f of a.frames) out.blit(f.bmp, f.x, f.y);
      anims[a.name] = { img: this.name, fps: a.fps, loop: a.loop, ...(a.extra || {}), frames: a.frames.map(f => [f.x, f.y, f.bmp.w, f.bmp.h, f.ax, f.ay]) }; }
    return { bmp: out, anims };
  }
  /** enlarged preview of every animation (flowing left to right), anchors aligned */
  contact(scale = 4, bg = '#6d4858', maxW = 330, marks = 0) {
    const blocks = []; let x = 0, y = 0, rowH = 0, W = 0;
    for (const a of this.anims) { const l = Math.max(...a.frames.map(f => f.ax)), r = Math.max(...a.frames.map(f => f.bmp.w - f.ax)),
      t = Math.max(...a.frames.map(f => f.ay)), b = Math.max(...a.frames.map(f => f.bmp.h - f.ay)); const cw = l + r + 3, ch = t + b + 3;
      const per = Math.max(1, Math.floor(maxW / cw));
      for (let i = 0; i < a.frames.length; i += per) { const fr = a.frames.slice(i, i + per); const bw = Math.max(fr.length * cw, i === 0 ? a.name.length * 3 + 12 : 0) + 4;
        if (x + bw > maxW && x > 0) { x = 0; y += rowH; rowH = 0; }
        blocks.push({ a, fr, l, t, cw, ch, x, y, first: i === 0 }); x += bw; W = Math.max(W, x); rowH = Math.max(rowH, ch + 8); } }
    const Ht = y + rowH;
    const c = document.createElement('canvas'); c.width = W * scale; c.height = Ht * scale; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    for (const r of blocks) { g.fillStyle = '#fff'; g.font = `${Math.max(9, 2.2 * scale)}px monospace`; if (r.first) g.fillText(`${r.a.name.replace(/^[a-z]+\./, m => m)} ${r.a.frames.length}`, (r.x + 1) * scale, (r.y + 5) * scale);
      r.fr.forEach((f, i) => { const ox = r.x + i * r.cw + 1 + r.l - f.ax, oy = r.y + 7 + r.t - f.ay; g.drawImage(f.bmp.toCanvas(), ox * scale, oy * scale, f.bmp.w * scale, f.bmp.h * scale);
        if (marks) { const X = (ox + f.ax) * scale, Y = (oy + f.ay) * scale; g.fillStyle = 'rgba(0,255,0,0.6)'; g.fillRect(X - 3 * scale, Y, 6 * scale, 1); g.fillRect(X, Y - 3 * scale, 1, 6 * scale);
          g.fillStyle = 'rgba(255,255,0,0.5)'; g.fillRect((r.x + i * r.cw) * scale, Y + marks * scale, r.cw * scale, 1); } }); }
    return c;
  }
}

export const lerp = (a, b, t) => a + (b - a) * t;
/** mix two colours then snap to MD levels */
export function mix(a, b, t) { const [r1, g1, b1] = rgb(C(a)), [r2, g2, b2] = rgb(C(b)); return snap(fromRGB(Math.round(lerp(r1, r2, t)), Math.round(lerp(g1, g2, t)), Math.round(lerp(b1, b2, t)))); }
/** darken/lighten by n MD steps per channel */
export function step(c, n) { const [r, g, b] = rgb(C(c)); const f = v => MD[Math.max(0, Math.min(7, MD.indexOf(snap1(v)) + n))]; return fromRGB(f(r), f(g), f(b)); }
