/* core.js - constants, input, sprites and text. Everything hangs off window.PK. */
(function () {
  'use strict';
  const PK = window.PK = window.PK || {};
  Object.assign(PK, { W: 320, H: 240, HUD: 24, FLOOR: 208, T: 16, TICK: 1000 / 60, GRAV: 0.17 });

  /* ---------- numbers ---------- */
  PK.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  PK.near = (v, target, step) => v < target ? Math.min(target, v + step) : Math.max(target, v - step);
  PK.touching = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  let seed = 1;
  PK.seed = n => { seed = n >>> 0; };
  PK.rand = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  PK.range = (a, b) => a + PK.rand() * (b - a);
  PK.pick = list => list[Math.floor(PK.rand() * list.length)];
  PK.chance = p => PK.rand() < p;

  /* ---------- input: keyboard, touch and gamepad all feed the same named buttons ---------- */
  const NAMES = ['left', 'right', 'up', 'down', 'punch', 'kick', 'fire', 'start'];
  PK.input = {
    down: {}, hit: {}, from: {}, latch: {},
    set(source, name, on) {
      const old = this.from[name] || 0, now = on ? old | source : old & ~source;
      if (now && !old) this.latch[name] = true;            // a very quick tap still counts
      this.from[name] = now;
    },
    step() {
      for (const n of NAMES) { const now = !!(this.from[n] || this.latch[n]); this.hit[n] = now && !this.down[n]; this.down[n] = now; this.latch[n] = false; }
    },
    any() { return this.hit.punch || this.hit.kick || this.hit.fire || this.hit.start; },
    clear() { for (const n of NAMES) { this.from[n] = 0; this.latch[n] = this.down[n] = this.hit[n] = false; } },
  };

  /* ---------- sprites ---------- */
  const anims = PK.anims = {}, sheets = PK.sheets = {};
  for (const [name, s] of Object.entries(PK.ATLAS)) {
    const sheet = sheets[name] = { name, w: s.w, h: s.h, img: null, order: s.order };
    if (s.cell) {
      const [cw, ch, ax, ay, cols] = s.cell;
      for (const [a, list] of Object.entries(s.a)) anims[name + '.' + a] = { sheet, f: list.map(i => [i % cols * cw, Math.floor(i / cols) * ch, cw, ch, ax, ay]) };
    } else if (s.a) for (const [a, f] of Object.entries(s.a)) anims[a] = { sheet, f };
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  PK.canvas = canvas;
  PK.load = (base, progress) => {
    const all = Object.values(sheets); let done = 0;
    return Promise.all(all.map(s => new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => { s.img = img; progress && progress(++done / all.length); ok(); };
      img.onerror = () => no(new Error('Could not load ' + s.name));
      img.src = base + s.name + '.png?' + PK.STAMP;
    })));
  };
  /* Mirrored and single-colour copies are made once, the first time they are needed. */
  const variants = {};
  function variant(sheet, flip, tint) {
    if (!flip && !tint) return sheet.img;
    const key = sheet.name + (flip ? '<' : '') + (tint || '');
    if (variants[key]) return variants[key];
    const c = canvas(sheet.w, sheet.h), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (flip) { g.translate(sheet.w, 0); g.scale(-1, 1); }
    g.drawImage(sheet.img, 0, 0);
    if (tint) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, sheet.w, sheet.h); }
    return variants[key] = c;
  }
  PK.sprite = (g, name, i, x, y, flip, tint) => {
    const a = anims[name]; if (!a) throw new Error('No sprite called ' + name);
    const f = a.f[((i | 0) % a.f.length + a.f.length) % a.f.length], img = variant(a.sheet, flip, tint);
    g.drawImage(img, flip ? a.sheet.w - f[0] - f[2] : f[0], f[1], f[2], f[3], Math.round(x) - (flip ? f[2] - f[4] : f[4]), Math.round(y) - f[5], f[2], f[3]);
  };
  /* Make the mirrored and flashing copies ahead of time, so the first punch of a stage does not stutter. */
  PK.warm = names => { for (const n of names) { const s = sheets[n]; if (s) for (const flip of [false, true]) for (const tint of [null, C.white]) variant(s, flip, tint); } };
  PK.frames = name => anims[name].f.length;

  /* ---------- text ---------- */
  const inks = {};
  function ink(colour) {
    if (inks[colour]) return inks[colour];
    const s = sheets.font, c = canvas(s.w, s.h), g = c.getContext('2d');
    g.drawImage(s.img, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = colour; g.fillRect(0, 0, s.w, s.h);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(s.img, 0, 0);
    return inks[colour] = c;
  }
  const C = PK.C = { white: 0x30, grey: 0x10, dim: 0x00, red: 0x16, pink: 0x25, orange: 0x27, gold: 0x28, cream: 0x38, green: 0x2A, teal: 0x2C, blue: 0x21, ice: 0x31, navy: 0x01, black: 0x0F };
  for (const k in C) C[k] = PK.NES[C[k]];
  PK.text = (g, str, x, y, colour = C.white, align = 'left') => {
    str = String(str).toUpperCase();
    if (align !== 'left') x -= align === 'center' ? Math.floor(str.length * 4) : str.length * 8;
    const img = ink(colour), order = sheets.font.order;
    for (let i = 0; i < str.length; i++) { const k = order.indexOf(str[i]); if (k > 0) g.drawImage(img, k % 16 * 9, Math.floor(k / 16) * 9, 9, 9, Math.round(x) + i * 8, Math.round(y), 9, 9); }
  };
  /* Break a line of speech so that no word is split. */
  PK.wrap = (str, width) => { const out = ['']; for (const w of str.split(' ')) { const last = out[out.length - 1]; if (last && (last + ' ' + w).length > width) out.push(w); else out[out.length - 1] = last ? last + ' ' + w : w; } return out; };

  /* People who ask their device for less motion get no screen shake. */
  PK.calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* Filled in by audio.js; silent until then, and in tests. */
  PK.sfx = PK.sfx || (() => {});
  PK.music = PK.music || (() => {});
})();
