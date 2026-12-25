/* ============================================================
   MONSTERS ON PLANET KODIAK - sprite forge
   A small pixel rasteriser with no dependencies. Shapes are
   drawn straight onto the native pixel grid in NES colours:
   no anti-aliasing, no alpha, no gradients.

   Coordinates are relative to a frame's anchor. x grows forward
   (sprites face right), y grows down, and y = 0 is the ground.
   ============================================================ */
'use strict';
const fs = require('fs');
const zlib = require('zlib');

/* ---------- NES master palette (2C02) ---------- */
const NES = (
  '747474 24188C 0000A8 44009C 8C0074 A80010 A40000 7C0800 402C00 004400 005000 003C14 183C5C 000000 000000 000000 ' +
  'BCBCBC 0070EC 2038EC 8000F0 BC00BC E40058 D82800 C84C0C 887000 009400 00A800 009038 008088 000000 000000 000000 ' +
  'FCFCFC 3CBCFC 5C94FC CC88FC F478FC FC74B4 FC7460 FC9838 F0BC3C 80D010 4CDC48 58F898 00E8D8 787878 000000 000000 ' +
  'FCFCFC A8E4FC C4D4FC D4C8FC FCC4FC FCC4D8 FCBCB0 FCD8A8 FCE4A0 E0FCA0 A8F0BC B0FCCC 9CFCF0 C4C4C4 000000 000000'
).split(' ').map(h => parseInt(h, 16));
const BLACK = 0x0F;

/* ---------- PNG (8-bit indexed) ---------- */
const CRC = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
/* px holds NES colour numbers; -1 is transparent. */
function writePNG(file, w, h, px, scale = 1) {
  const used = [...new Set(px)].filter(c => c >= 0).sort((a, b) => a - b);
  const slot = new Map(used.map((c, i) => [c, i + 1]));
  const plte = Buffer.alloc((used.length + 1) * 3);
  used.forEach((c, i) => plte.writeUIntBE(NES[c], (i + 1) * 3, 3));
  const W = w * scale, H = h * scale;
  const raw = Buffer.alloc((W + 1) * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = px[Math.floor(y / scale) * w + Math.floor(x / scale)];
      raw[y * (W + 1) + 1 + x] = c < 0 ? 0 : slot.get(c);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 3;
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('tRNS', Buffer.from([0])),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]));
}

/* ---------- shapes, as signed distance functions ---------- */
const { hypot, min, max, abs, sqrt, sin, cos, floor, round, PI } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const S = {
  circle: (cx, cy, r) => (x, y) => hypot(x - cx, y - cy) - r,
  ell: (cx, cy, rx, ry, rot = 0) => {
    const c = cos(rot), s = sin(rot);
    return (x, y) => {
      const dx = x - cx, dy = y - cy, u = dx * c + dy * s, v = dy * c - dx * s;
      const k0 = hypot(u / rx, v / ry), k1 = hypot(u / (rx * rx), v / (ry * ry));
      return k1 === 0 ? -min(rx, ry) : k0 * (k0 - 1) / k1;
    };
  },
  cap: (ax, ay, ra, bx, by, rb = ra) => {
    const vx = bx - ax, vy = by - ay, q = vx * vx + vy * vy || 1e-6;
    return (x, y) => {
      const t = clamp(((x - ax) * vx + (y - ay) * vy) / q, 0, 1);
      return hypot(x - ax - vx * t, y - ay - vy * t) - mix(ra, rb, t);
    };
  },
  chain: pts => S.U(...pts.slice(1).map((p, i) => S.cap(...pts[i], ...p))),
  poly: pts => (x, y) => {
    let d = Infinity, inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      const ex = xj - xi, ey = yj - yi, wx = x - xi, wy = y - yi;
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-6), 0, 1);
      d = min(d, hypot(wx - ex * t, wy - ey * t));
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside ? -d : d;
  },
  box: (x0, y0, x1, y1) => S.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]),
  U: (...f) => (x, y) => { let d = Infinity; for (const g of f) d = min(d, g(x, y)); return d; },
  I: (...f) => (x, y) => { let d = -Infinity; for (const g of f) d = max(d, g(x, y)); return d; },
  sub: (a, b) => (x, y) => max(a(x, y), -b(x, y)),
  /* smooth union: blends muscles together */
  SU: (k, ...f) => (x, y) => {
    let d = f[0](x, y);
    for (let i = 1; i < f.length; i++) {
      const e = f[i](x, y), h = clamp(0.5 + 0.5 * (e - d) / k, 0, 1);
      d = mix(e, d, h) - k * h * (1 - h);
    }
    return d;
  },
  grow: (f, r) => (x, y) => f(x, y) - r,
};

/* ---------- textures: small repeating tiles that nudge brightness ---------- */
function tile(rows, amp) {
  const h = rows.length, w = rows[0].length;
  return (x, y) => {
    const c = rows[((y % h) + h) % h][((x % w) + w) % w];
    return c === '+' ? amp : c === '-' ? -amp : 0;
  };
}
const TEX = {
  fur: tile([
    '..+..-..+...',
    '.+..-..+...-',
    '+..-......-.',
    '..-...+..-..',
    '.....+..-..+',
    '-...+......+',
    '...+...-....',
    '-......-..+.',
    '.-..+.-..+..',
    '...+.....+.-',
  ], 0.2),
  hide: tile([
    '..+.....-.',
    '...-..+...',
    '.+.....-..',
    '....-...+.',
    '-.....+...',
    '..-.+.....',
  ], 0.16),
  feather: tile([
    '+...+...',
    '.+-+.+-+',
    '..+...+.',
    '+...+...',
    '-+.+-+.+',
    '..+...+.',
  ], 0.22),
};

/* ---------- frames ---------- */
class Frame {
  constructor(w, h, ax = w >> 1, ay = h - 1) {
    Object.assign(this, { w, h, ax, ay });
    this.px = new Int16Array(w * h).fill(-1);
    this.id = new Int16Array(w * h).fill(0);
  }
  at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.px[y * this.w + x]; }
  put(x, y, c, id = 0) {
    if (this.floor && y >= 0) return;
    x += this.ax; y += this.ay;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) { if (c >= 0) this.clipped = true; return; }
    this.px[y * this.w + x] = c;
    this.id[y * this.w + x] = id;
  }

  /* Draw one lit body part.
     mat: { tones: [dark..light], at: [thresholds], tex }
     o:   { id, R (bevel), light, bias(x,y), line (outline colour or null), merge: [ids with no line drawn over them] } */
  part(sdf, mat, o = {}) {
    const { w, h, ax, ay } = this;
    if (this.floor) sdf = S.I(sdf, (x, y) => y + 1);       // nothing shows below the ground
    const id = o.id || 1, R = o.R || 6, line = o.line === undefined ? BLACK : o.line;
    const L = o.light || [0.42, -0.72, 0.55], n = hypot(...L);
    const inside = new Uint8Array(w * h);
    /* Test 8x8 blocks first and skip the ones that are clearly empty. */
    for (let by = 0; by < h; by += 8) for (let bx = 0; bx < w; bx += 8) {
      if (sdf(bx + 4 - ax, by + 4 - ay) > 16) continue;
      for (let y = by; y < min(by + 8, h); y++) for (let x = bx; x < min(bx + 8, w); x++) {
        if (sdf(x + 0.5 - ax, y + 0.5 - ay) < 0) inside[y * w + x] = 1;
      }
    }
    /* Anything poking out of the cell would be sliced off in the sheet, so flag it. */
    for (let x = -1; x <= w && !this.clipped; x++) if (sdf(x + 0.5 - ax, -0.5 - ay) < 0 || sdf(x + 0.5 - ax, h + 0.5 - ay) < 0) this.clipped = true;
    for (let y = -1; y <= h && !this.clipped; y++) if (sdf(-0.5 - ax, y + 0.5 - ay) < 0 || sdf(w + 0.5 - ax, y + 0.5 - ay) < 0) this.clipped = true;
    if (line !== null) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (inside[i]) continue;
        const touch = (x && inside[i - 1]) || (x < w - 1 && inside[i + 1]) || (y && inside[i - w]) || (y < h - 1 && inside[i + w]);
        if (!touch) continue;
        if (o.merge && this.px[i] >= 0 && o.merge.includes(this.id[i])) continue;
        if (o.lineOnly && this.px[i] < 0) continue;
        this.px[i] = line; this.id[i] = id;
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!inside[i]) continue;
      const fx = x + 0.5 - ax, fy = y + 0.5 - ay, e = 0.6;
      const d = sdf(fx, fy);
      let gx = sdf(fx + e, fy) - sdf(fx - e, fy), gy = sdf(fx, fy + e) - sdf(fx, fy - e);
      const g = hypot(gx, gy) || 1; gx /= g; gy /= g;
      const k = 1 - min(-d / R, 1);
      let b = (gx * k * L[0] + gy * k * L[1] + sqrt(1 - k * k) * L[2]) / n;
      if (o.bias) b += o.bias(fx, fy);
      if (mat.tex) b += mat.tex(x - ax + (o.tx || 0), y - ay + (o.ty || 0));
      let t = 0;
      while (t < mat.at.length && b > mat.at[t]) t++;
      this.px[i] = mat.tones[t]; this.id[i] = id;
    }
    return this;
  }

  /* Hand-placed pixels. '.' leaves the pixel alone, '_' erases it. */
  stamp(rows, x, y, map, o = {}) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[o.flip ? row.length - 1 - i : i];
        if (ch === '.' || ch === ' ') continue;
        if (ch !== '_' && map[ch] === undefined) throw new Error(`stamp: no colour for "${ch}"`);
        this.put(x + i, y + (o.flipY ? rows.length - 1 - j : j), ch === '_' ? -1 : map[ch], o.id || 99);
      }
    });
    return this;
  }
  line(x0, y0, x1, y1, c, id = 98) {
    const n = max(abs(x1 - x0), abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.put(round(mix(x0, x1, i / n)), round(mix(y0, y1, i / n)), c, id);
    return this;
  }
  /* Repaint pixels by rule: fn(x, y, colour, id) returns a new colour, or undefined to leave it. */
  paint(fn) {
    const out = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = y * this.w + x, c = fn(x + 0.5 - this.ax, y + 0.5 - this.ay, this.px[i], this.id[i]);
      if (c !== undefined) out.push([i, c]);
    }
    for (const [i, c] of out) this.px[i] = c;
    return this;
  }
  recolor(map) { this.px.forEach((c, i) => { if (c >= 0 && map[c] !== undefined) this.px[i] = map[c]; }); return this; }
  copy() {
    const f = new Frame(this.w, this.h, this.ax, this.ay);
    f.px.set(this.px); f.id.set(this.id); return f;
  }
  shift(dx, dy) {
    const src = this.px.slice(), sid = this.id.slice();
    this.px.fill(-1); this.id.fill(0);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const sx = x - dx, sy = y - dy;
      if (sx < 0 || sy < 0 || sx >= this.w || sy >= this.h) continue;
      this.px[y * this.w + x] = src[sy * this.w + sx]; this.id[y * this.w + x] = sid[sy * this.w + sx];
    }
    return this;
  }
}

/* Rotate hand-drawn pixels cleanly: enlarge with Scale2x three times, rotate, then sample back down. */
function rotateRows(rows, deg) {
  let h = rows.length, w = max(...rows.map(r => r.length));
  let g = rows.map(r => r.padEnd(w, '.').split(''));
  for (let k = 0; k < 3; k++) {
    const G = Array.from({ length: g.length * 2 }, () => new Array(g[0].length * 2));
    const p = (x, y) => y < 0 || x < 0 || y >= g.length || x >= g[0].length ? '.' : g[y][x];
    for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
      const c = p(x, y), a = p(x, y - 1), b = p(x + 1, y), l = p(x - 1, y), d = p(x, y + 1);
      G[y * 2][x * 2] = l === a && l !== d && a !== b ? a : c;
      G[y * 2][x * 2 + 1] = a === b && a !== l && b !== d ? b : c;
      G[y * 2 + 1][x * 2] = d === l && d !== b && l !== a ? l : c;
      G[y * 2 + 1][x * 2 + 1] = b === d && b !== a && d !== l ? b : c;
    }
    g = G;
  }
  const a = deg * PI / 180, ca = cos(a), sa = sin(a);
  const nw = Math.ceil(abs(w * ca) + abs(h * sa)) + 1, nh = Math.ceil(abs(w * sa) + abs(h * ca)) + 1;
  const out = [];
  for (let y = 0; y < nh; y++) {
    let r = '';
    for (let x = 0; x < nw; x++) {
      const dx = x + 0.5 - nw / 2, dy = y + 0.5 - nh / 2;
      const sx = floor((dx * ca + dy * sa + w / 2) * 8), sy = floor((-dx * sa + dy * ca + h / 2) * 8);
      r += sy < 0 || sx < 0 || sy >= g.length || sx >= g[0].length ? '.' : g[sy][sx];
    }
    out.push(r);
  }
  return out;
}

/* ---------- sheets ---------- */
/* Every cell in a sheet is the same size and shares one anchor, so frames can never slip against each other. */
function sheet(cw, ch, ax, ay, cols, anims) {
  const names = Object.keys(anims), frames = [], index = {};
  for (const n of names) {
    index[n] = [];
    for (const f of anims[n]) { index[n].push(frames.length); frames.push(f); }
  }
  const rows = Math.ceil(frames.length / cols), W = cw * cols, H = ch * rows;
  const px = new Int16Array(W * H).fill(-1);
  frames.forEach((f, i) => {
    const ox = (i % cols) * cw, oy = floor(i / cols) * ch;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const c = f.px[y * f.w + x];
      if (c < 0) continue;
      const X = x - f.ax + ax, Y = y - f.ay + ay;
      if (X < 0 || Y < 0 || X >= cw || Y >= ch) { f.clipped = true; continue; }
      px[(oy + Y) * W + ox + X] = c;
    }
  });
  return { cw, ch, ax, ay, cols, W, H, px, index, frames };
}

module.exports = { NES, BLACK, S, TEX, tile, Frame, rotateRows, sheet, writePNG, clamp, mix };
