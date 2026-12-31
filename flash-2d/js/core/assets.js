// Images and the sprite atlas. Missing art is drawn as a coloured box, so the game always runs.
const img = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { console.warn('missing image', src); ok(null); }; i.src = src; });

import { setPieceTextures } from '../render/textures.js';
import { loadHero } from '../render/heroes.js';
export class Assets {
  constructor() { this.images = {}; this.anims = {}; this.fonts = {}; this.tex = {}; this.shots = {}; this.cache = new Map(); this.cast = new Map(); }
  async loadSprites() {
    if (this.ready) return;
    let a = { images: {}, anims: {} }; try { a = await (await fetch('img/sprites/atlas.json')).json(); } catch { console.warn('no sprite atlas'); }
    this.anims = a.anims; this.fonts = { small: a.font, big: a.fontbig };
    await Promise.all(Object.entries(a.images).map(async ([k, f]) => { this.images[k] = await img('img/sprites/' + f); }));
    await Promise.all(['deck', 'deck2', 'fill', 'fill2', 'rail', 'side', 'under', 'interior'].map(async k => { this.tex[k] = this.pixels(await img(`img/sprites/terrain/${k}.png`)); }));
    Object.assign(this.tex, setPieceTextures()); await this.heroes(['flash']);
    this.ready = true;
  }
  /** Characters by name: flash, zean, foxina, keenara. Flash is always there; a level names the others it needs in its `cast`. */
  heroes(names = []) { return Promise.all(names.map(n => { if (!this.cast.has(n)) this.cast.set(n, loadHero(this, n)); return this.cast.get(n); })); }
  /** Ground textures of one theme: { deck: 'm_deck', ... } -> pixels. */
  async textures(names) { const o = {}; await Promise.all(Object.entries(names).map(async ([k, f]) => { if (typeof f !== 'string') { o[k] = f; return; } o[k] = this.pixels(await this.image(`img/sprites/terrain/${f}.png`)); })); return o; }
  image(src) { let p = this.cache.get(src); if (!p) this.cache.set(src, p = img(src)); return p; }
  pixels(i) {
    if (!i) return null; const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0);
    return { w: i.width, h: i.height, px: new Uint32Array(x.getImageData(0, 0, i.width, i.height).data.buffer), img: i };
  }
  has(name) { return !!this.anims[name]; }
  length(name) { return this.anims[name]?.frames.length ?? 1; }
  frame(name, t) { const a = this.anims[name]; if (!a) return null; const n = a.frames.length; let i = Math.floor(t); if (a.ends) { const u = a.loop === false ? Math.min(t, n - 0.001) : (t % n + n) % n; i = Math.max(0, a.ends.findIndex(e => u < e)); } const k = a.loopStart || 0; i = a.loop === false ? Math.min(n - 1, i) : i < n ? Math.max(0, i) : k + (i - k) % (n - k); return a.frames[Math.max(0, i)]; }
  /** Draw a frame with its anchor at x, y. opts: flip, rot, scale, alpha, white (flash). */
  draw(ctx, name, t, x, y, { flip = false, rot = 0, sx = 1, sy = 1, alpha = 1, white = false } = {}) {
    const f = this.frame(name, t), a = this.anims[name], im = a && this.images[a.img];
    if (!f || !im) { ctx.fillStyle = '#f0f'; ctx.fillRect(Math.round(x) - 5, Math.round(y) - 5, 10, 10); return; }
    let src = im; if (white) src = this.whiten(a.img, im);
    x = Math.round(x); y = Math.round(y); const k = a.scale ?? 1;      // the characters' sheets have twice the resolution
    if (alpha !== 1) { ctx.save(); ctx.globalAlpha *= alpha; }
    if (!flip && !rot && sx === 1 && sy === 1) ctx.drawImage(src, f[0], f[1], f[2], f[3], x - f[4] * k, y - f[5] * k, f[2] * k, f[3] * k);
    else { ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(flip ? -sx : sx, sy); ctx.drawImage(src, f[0], f[1], f[2], f[3], -f[4] * k, -f[5] * k, f[2] * k, f[3] * k); ctx.restore(); }
    if (alpha !== 1) ctx.restore();
  }
  whiten(key, im) { const k = key + ':w'; if (!this.images[k]) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); this.images[k] = c; } return this.images[k]; }
  /** Pixel-font text. Returns its width. */
  text(ctx, str, x, y, { font = 'small', align = 'left', tint = null } = {}) {
    const F = this.fonts[font]; str = String(str);
    if (!F) { ctx.fillStyle = tint || '#fff'; ctx.font = font === 'big' ? 'bold 14px sans-serif' : '8px sans-serif'; ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillText(str, x, y); return ctx.measureText(str).width; }
    const glyph = c => F.glyphs[c] ?? F.glyphs[c.toUpperCase()], gap = -(F.overlap || 0), sp = font === 'big' ? 8 : 4; let w = 0; for (const c of str) { const q = glyph(c); w += (q ? q[2] : sp) + gap; } w -= gap;
    let X = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x); y = Math.round(y);
    const im = tint ? this.tinted(F.img, tint) : this.images[F.img]; for (const c of str) { const q = glyph(c); if (q) ctx.drawImage(im, q[0], q[1], q[2], F.h, X, y, q[2], F.h); X += (q ? q[2] : sp) + gap; }
    return w;
  }
  tinted(key, color) { const k = key + ':' + color; if (!this.images[k]) { const im = this.images[key], c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0); this.images[k] = c; } return this.images[k]; }
}
