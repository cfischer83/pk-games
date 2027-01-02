// Fills the grid of streets with houses. Everything is a list of simple solids ("parts") with a skin, a colour and a seed; the shader does the rest.
import { BLOCK, STREET } from '../../sim/route.js';
import { SKIN, TILE } from './facades.js';
import { FOOT, SHAPES } from './shapes.js';
export const KIND = { facade: 0, plain: 1, light: 2, leaves: 3, sign: 4, shell: 5, metal: 6 };
const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const memo = new Map(); export const rgb = h => { let c = memo.get(h); if (!c) memo.set(h, c = [lin(parseInt(h.slice(1, 3), 16)), lin(parseInt(h.slice(3, 5), 16)), lin(parseInt(h.slice(5, 7), 16))]); return c; };
export const PART = 16;      // floats per part
/** One part as numbers, ready for the graphics card. */
export function part(out, x, y, z, w, h, d, { yaw = 0, taper = 1, skin = 'plain', seed = 0, kind = 0, tint = '#ffffff', glow = 0.16, v = 0 } = {}) { const c = typeof tint === 'string' ? rgb(tint) : tint; out.push(x, y, z, yaw, w, h, d, taper, typeof skin === 'number' ? skin : SKIN[skin], seed, kind, v, c[0], c[1], c[2], glow); }

const rand = seed => () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const CELL = 260;

export class City {
  /** def: { route, tower: { x, z, size }, river: { z, half }, districts: [{ s, ... }] } */
  constructor(def) { Object.assign(this, def); this.groups = new Map(); this.count = 0; this.build(); }
  add(shape, x, y, z, w, h, d, o = {}) {
    const key = `${shape}|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}|${o.fine ? 1 : 0}`; let g = this.groups.get(key); if (!g) this.groups.set(key, g = { shape, fine: !!o.fine, data: [], x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, top: 0 });
    part(g.data, x, y, z, w, h, d, o); const r = Math.max(w, d) * 0.72; g.x0 = Math.min(g.x0, x - r); g.x1 = Math.max(g.x1, x + r); g.z0 = Math.min(g.z0, z - r); g.z1 = Math.max(g.z1, z + r); g.top = Math.max(g.top, y + h); this.count++;
  }
  district(s) { let d = this.districts[0]; for (const q of this.districts) if (s >= q.s) d = q; return d; }

  build() {
    const { route, tower: T, river: R } = this, rowT = Math.round(T.z / BLOCK), colT = Math.round(T.x / BLOCK), far = 13;
    // the way as points every eight metres, to keep houses off it
    this.pts = []; for (let s = -260; s <= route.len + 40; s += 8) { const q = route.at(s, {}); this.pts.push({ s, x: q.x, z: q.z, h: q.h, u: route.half(s) }); }
    for (let row = -4; row < rowT + 12; row++) for (let col = colT - far; col < colT + far; col++) {
      const x0 = col * BLOCK + STREET, z0 = row * BLOCK + STREET, w = BLOCK - 2 * STREET, x = x0 + w / 2, z = z0 + w / 2; if (Math.max(Math.abs(x - T.x), Math.abs(z - T.z)) < T.size * 0.29 + 90) continue; if (R && Math.abs(z - R.z) < R.half + 4) continue;
      const near = this.nearest(x0, z0, x0 + w, z0 + w); this.block(x0, z0, w, near, rand((col + 900) * 7919 + row * 104729));
    }
    this.bridges(); this.street(); this.theTower(); for (const o of this.obstacles ?? []) this.obstacle(o);
  }
  /** Closest point of the way to a rectangle on the ground. */
  nearest(x0, z0, x1, z1) { let best = 1e9, p = null; for (const q of this.pts) { const dx = Math.max(x0 - q.x, 0, q.x - x1), dz = Math.max(z0 - q.z, 0, q.z - z1), d = dx * dx + dz * dz; if (d < best) { best = d; p = q; } } return { d: Math.sqrt(best), p, s: p.s }; }

  block(x0, z0, w, near, r) {
    const D = this.district(near.s), front = near.d < 74, n = front ? 2 : near.d < 420 ? 2 : r() < 0.5 ? 1 : 2, cut = 0.42 + r() * 0.16, cut2 = 0.42 + r() * 0.16, xs = n === 1 ? [0, 1] : [0, cut, 1], zs = n === 1 ? [0, 1] : [0, cut2, 1];
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
      let a = x0 + xs[i] * w, b = x0 + xs[i + 1] * w, c = z0 + zs[j] * w, d = z0 + zs[j + 1] * w; const q = this.nearest(a, c, b, d), free = q.p.u, along = Math.abs(Math.sin(q.p.h)) < 0.05 ? 'z' : Math.abs(Math.cos(q.p.h)) < 0.05 ? 'x' : null, E = this.district(q.s);
      // narrow streets: the front row steps forward; where the way crosses the plot there is a little park
      if (along === 'z' && q.d < 40 && q.d > 1) { if (a > q.p.x) a = q.p.x + free; else b = q.p.x - free; } if (along === 'x' && q.d < 40 && q.d > 1) { if (c > q.p.z) c = q.p.z + free; else d = q.p.z - free; }
      const now = this.nearest(a, c, b, d); if (now.d < free - 0.6) { if (this.route.alt(now.s) > 13) this.low(a, c, b, d, E, r); else this.park(a, c, b, d, r); continue; }
      const gap = i ? 0.7 : 0, side = q.p && along === 'z' ? (a > q.p.x ? 'right' : 'left') : along === 'x' ? ((c > q.p.z) === (q.p.h < 0) ? 'right' : 'left') : null;
      let [lo, hi] = q.d < 74 ? (side === 'right' ? E.right : side === 'left' ? E.left : E.right) : E.back, h = lo + (hi - lo) * r() ** 1.3; if (q.d > 74) h *= 0.7 + 0.75 * this.hill((a + b) / 2, (c + d) / 2);
      this.house(a + gap, c + (j ? 0.7 : 0), b, d, h, q.d, E, r, side);
    }
  }
  /** Some quarters stand taller than others, and all of them lower right around the Tower. */
  hill(x, z) { const s = Math.sin(x * 0.0061 + 1.7) * Math.sin(z * 0.0047 + 0.4) + 0.5 * Math.sin(x * 0.013 - z * 0.009); return Math.max(0.35, 0.95 + s * 0.55) * Math.min(1, Math.hypot(x - this.tower.x, z - this.tower.z) / 1500 + 0.25); }

  house(x0, z0, x1, z1, h, dist, D, r, side) {
    const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, seed = r() * 97, pick = a => a[Math.floor(r() * a.length)], skin = pick(D.skins), tint = pick(D.tints), tall = h > 62, close = dist < 74, lit = D.lit ?? 0.2, o = { skin, tint, seed, glow: lit }, pale = '#e9e2ec';
    const snap = (v, k = skin) => { const b = TILE[k][0] / TILE[k][2]; return Math.max(2, Math.round(v / b)) * b; }, floor = (v, k = skin) => { const f = TILE[k][1] / TILE[k][3]; return Math.max(1, Math.round(v / f)) * f; }, slim = { skin: 'plain', kind: KIND.plain, tint: pale };
    if (!close) {      // seen from afar: the outline is what counts
      h = floor(h); const kind = r(); if (dist > 420 || kind < 0.42) { this.add('box', x, 0, z, snap(w - 2), h, snap(d - 2), o); if (dist < 420) this.roof(x, h, z, w - 4, d - 4, r, false); }
      else if (kind < 0.62) { const k = 0.66; this.add('box', x, 0, z, snap(w - 2), floor(h * k), snap(d - 2), o); this.add('box', x, floor(h * k), z, snap(w * 0.62), floor(h * (1 - k)), snap(d * 0.62), { ...o, v: floor(h * k) }); }
      else if (kind < 0.74) { this.add('box', x, 0, z, snap(w - 4), h, snap(d - 4), o); this.add('box', x, h, z, w - 4, Math.min(w, d) * 0.7, d - 4, { skin: 'plain', kind: KIND.plain, tint: pick(D.caps), taper: 0.02, seed }); }
      else if (kind < 0.86) { const m = Math.min(w, d) - 4; this.add('cyl', x, 0, z, m, h, m, o); this.add('dome', x, h, z, m, m * 0.42, m, { skin: 'curtain', kind: KIND.shell, tint: pick(D.caps), seed }); }
      else this.add('box', x, 0, z, snap(w - 2), h, snap(d - 2), { ...o, skin: 'brace', taper: 0.72 }); return;
    }
    // ---- the front row. First the street floor: shops all along the plot
    const base = 7.2, fw = snap(w, 'shop'), fd = snap(d, 'shop'); this.add('box', x, 0, z, w - 0.2, base, d - 0.2, { skin: 'shop', tint: D.shops ?? '#cfc6d8', seed, glow: 0.86 }); this.add('box', x, base, z, w + 0.5, 0.55, d + 0.5, { ...slim, tint: D.trim ?? pale });
    const y0 = base + 0.55, H = Math.max(12, h - y0); let kind = r(), top = y0, tw = w - 1.2, td = d - 1.2;
    const cap = (yy, a, b) => { this.add('box', x, yy, z, a + 0.9, 0.9, b + 0.9, { ...slim, skin: 'plain', tint: D.trim ?? pale, kind: KIND.facade, glow: 0 }); };
    const body = (yy, hh, a, b, q = o) => { const s = snap(a, q.skin), t = snap(b, q.skin), f = floor(hh, q.skin); this.add(q.shape ?? 'box', x, yy, z, s, f, t, { ...q, v: yy }); return [yy + f, s, t]; };
    if (H < 34 || kind < 0.24) { let a, b; [top, a, b] = body(y0, H, tw, td); if (H > 40) for (let k = 1; k < Math.floor(H / 29); k++) this.add('box', x, y0 + k * 28.8 - 0.3, z, a + 0.7, 0.6, b + 0.7, { ...slim, tint: D.trim ?? pale }); cap(top, a, b); top += 0.9; this.roof(x, top, z, a, b, r, true, D); }
    else if (kind < 0.48) {      // stepped, each storey block smaller than the one below, with a needle
      let yy = y0, a = tw, b = td; const n = 3 + (r() < 0.5 ? 1 : 0), part_ = [0.44, 0.27, 0.18, 0.11]; for (let k = 0; k < n; k++) { const [t, s, q] = body(yy, H * part_[k] * (n === 3 ? 1.12 : 1), a, b); this.add('box', x, t, z, s + 0.9, 0.7, q + 0.9, { ...slim, tint: D.trim ?? pale, kind: KIND.facade, glow: 0 }); if (k === 0) this.roof(x, t + 0.7, z, s, q, r, false, D, 0.72); yy = t + 0.7; a *= 0.74; b *= 0.74; } this.needle(x, yy, z, Math.min(a, b) * 0.5, 14 + r() * 26); }
    else if (kind < 0.62 && Math.min(w, d) > 22) {      // round, glass, with rings
      const m = Math.min(tw, td), bay = 12.8 / 8, dia = Math.round(m * Math.PI / (bay * 8)) * bay * 8 / Math.PI, f = floor(H, 'curtain'); this.add('cyl', x, y0, z, dia, f, dia, { ...o, skin: pick(['curtain', 'ribbon', 'pods']), v: y0 }); for (let k = 1; k <= Math.floor(f / 21.6); k++) this.add('ring', x, y0 + k * 21.6 - 0.4, z, dia + 1.5, 0.8, dia + 1.5, { ...slim, tint: D.trim ?? pale }); this.add('box', x, y0 - 0.1, z, tw, 0.5, td, { skin: 'plain', tint: '#a9a2b2', kind: KIND.facade }); top = y0 + f; if (r() < 0.6) this.add('dome', x, top, z, dia * 0.96, dia * 0.42, dia * 0.96, { skin: 'curtain', kind: KIND.shell, tint: pick(D.caps), seed }); else { this.add('ring', x, top, z, dia + 1.4, 1.6, dia + 1.4, { ...slim, tint: D.trim ?? pale }); this.needle(x, top + 1, z, dia * 0.3, 20); } }
    else if (kind < 0.74) { const [t, a, b] = body(y0, H, tw, td); this.add('box', x, t, z, a + 0.8, 0.8, b + 0.8, { ...slim, tint: D.trim ?? pale }); this.add('box', x, t + 0.8, z, a * 0.98, Math.min(a, b) * 0.85, b * 0.98, { skin: 'panel', kind: KIND.metal, tint: pick(D.caps), taper: 0.03, seed }); this.needle(x, t + Math.min(a, b) * 0.8, z, 1.4, 9); }      // a pyramid for a roof
    else if (kind < 0.86) { const s = snap(tw, 'brace'), q = snap(td, 'brace'), f = floor(H, 'brace'); this.add('box', x, y0, z, s, f, q, { ...o, skin: 'brace', taper: 0.72, v: y0 }); const t = y0 + f; this.add('box', x, t, z, s * 0.72 + 0.8, 2.2, q * 0.72 + 0.8, { ...slim, tint: D.trim ?? pale }); for (const e of [-1, 1]) this.mast(x + e * s * 0.2, t + 2, z, 16 + r() * 22); }
    else { const s = snap(tw), q = snap(td), f = floor(H); this.add('wedge', x, y0, z, s, f * 1.12, q, { ...o, v: y0, yaw: r() < 0.5 ? 0 : Math.PI }); this.add('box', x, y0, z, s + 0.8, 0.8, q + 0.8, { ...slim, tint: D.trim ?? pale }); }
    if (side && r() < (D.signs ?? 0.3)) this.sign(x0, z0, x1, z1, side, h, D, r);
  }
  mast(x, y, z, h) { this.add('cyl', x, y, z, 0.5, h, 0.5, { skin: 'plain', kind: KIND.metal, tint: '#c9c6d8', taper: 0.3, fine: true }); this.add('ball', x, y + h, z, 0.9, 0.9, 0.9, { kind: KIND.light, tint: '#ff4838', glow: 3, fine: true }); }
  needle(x, y, z, w, h) { this.add('cyl', x, y, z, w, h * 0.4, w, { skin: 'plain', kind: KIND.metal, tint: '#d9cfd8', taper: 0.35 }); this.mast(x, y + h * 0.38, z, h * 0.7); }
  /** What stands about on roofs. */
  roof(x, y, z, w, d, r, fine, D, ring = 0) {
    const n = 2 + (r() * 4 | 0), spot = () => { let a, b; do { a = (r() - 0.5) * 0.76; b = (r() - 0.5) * 0.76; } while (Math.max(Math.abs(a), Math.abs(b)) < ring / 2); return [x + a * w, z + b * d]; };
    for (let i = 0; i < n; i++) { const [a, b] = spot(), s = 2.4 + r() * 6, h = 1.6 + r() * 3.6; this.add('box', a, y, b, s, h, 2.4 + r() * 5, { skin: 'panel', kind: KIND.plain, tint: ['#cfc8d2', '#b9b3c4', '#a7b3c6', '#d8cfc8'][r() * 4 | 0], seed: r() * 50, fine: true }); if (fine && r() < 0.5) this.add('cyl', a, y + h, b, 1.7, 0.6, 1.7, { skin: 'plain', kind: KIND.metal, tint: '#9a97a8', fine: true }); }
    if (!fine) return; if (r() < 0.45) { const [a, b] = spot(); this.add('cyl', a, y + 1.8, b, 3.2, 3.6, 3.2, { skin: 'panel', kind: KIND.plain, tint: '#b98f7c', fine: true }); this.add('cyl', a, y + 5.4, b, 3.5, 1.1, 3.5, { skin: 'plain', kind: KIND.plain, tint: '#8d6f74', taper: 0.1, fine: true }); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.add('box', a + p, y, b + q, 0.25, 1.8, 0.25, { kind: KIND.metal, tint: '#8c889a', fine: true }); }
    if (D?.green && r() < 0.6) for (let i = 0; i < 9; i++) { const [a, b] = spot(), s = 1.6 + r() * 2.4; this.add('puff', a, y - 0.3, b, s, s, s, { kind: KIND.leaves, tint: ['#3f7d52', '#5a9a58', '#2f6650'][r() * 3 | 0], seed: r() * 60, fine: true }); } if (r() < 0.5) { const [a, b] = spot(); this.mast(a, y, b, 6 + r() * 12); }
  }
  /** Bright boards on the house fronts. */
  sign(x0, z0, x1, z1, side, h, D, r) {
    const q = this.nearest(x0, z0, x1, z1).p, along = Math.abs(Math.sin(q.h)) < 0.05, k = Math.floor(r() * 16), tint = ['#ffffff', '#ffe2c0', '#c8f4ff', '#ffd0ea'][r() * 4 | 0], hh = Math.min(26, h * 0.36), y = 12 + r() * Math.max(2, Math.min(40, h - hh - 16)), o = { kind: KIND.sign, skin: k, tint, glow: 1.5, seed: r() * 9 };
    if (r() < 0.55) {      // hung out over the street: big ones above the height he can fly at, low ones close to the wall, so that he never flies through one
      const big = h > 84, tall = big ? Math.min(hh, h - 60) : 9.5, w = tall * (big ? 0.42 : 0.3), at = big ? 57 + Math.max(0, this.route.alt(q.s) - 6) + r() * Math.max(0, Math.min(34, h - tall - 59)) : y; if (along) { const X = side === 'right' ? x0 - w / 2 - 0.3 : x1 + w / 2 + 0.3, Z = z0 + 2 + r() * (z1 - z0 - 6); this.add('box', X, at, Z, w, tall, 0.7, { ...o, skin: 8 + k % 8 }); this.add('box', X, at - 0.4, Z, w + 0.5, 0.4, 1.1, { kind: KIND.metal, tint: '#6d6a80' }); } }
    else { const w = Math.min(along ? z1 - z0 - 3 : x1 - x0 - 3, hh * 1.7); if (along) this.add('box', side === 'right' ? x0 - 0.25 : x1 + 0.25, y, (z0 + z1) / 2, 0.8, w * 0.55, w, { ...o, skin: k % 8 }); else this.add('box', (x0 + x1) / 2, y, z0 > q.z ? z0 - 0.25 : z1 + 0.25, w, w * 0.55, 0.8, { ...o, skin: k % 8 }); }
  }
  tree(x, z, r, s = 1) { const h = (3.2 + r() * 2) * s, c = ['#3f7d52', '#5a9a58', '#2f6650', '#7a9a4a', '#b0687a'][r() * 5 | 0]; this.add('cyl', x, 0, z, 0.5 * s, h, 0.5 * s, { kind: KIND.plain, tint: '#6d5560', fine: true }); for (let i = 0; i < 7; i++) { const q = (1.9 + r() * 1.9) * s; this.add('puff', x + (r() - 0.5) * 2.7 * s, h - 1.4 + r() * 2.6 * s, z + (r() - 0.5) * 2.7 * s, q, q * 0.9, q, { kind: KIND.leaves, tint: c, seed: r() * 60, fine: true }); } }
  /** Low houses with gardens on their roofs, where the way rises and cuts a corner over them. */
  low(x0, z0, x1, z1, D, r) { const w = x1 - x0 - 1.2, d = z1 - z0 - 1.2, x = (x0 + x1) / 2, z = (z0 + z1) / 2, h = 7.6 + r() * 2.4, pick = a => a[Math.floor(r() * a.length)]; this.add('box', x, 0, z, w, h, d, { skin: 'shop', tint: D.shops ?? '#cfc6d8', seed: r() * 90, glow: 0.8 }); this.add('box', x, h, z, w + 0.8, 0.7, d + 0.8, { skin: 'plain', kind: KIND.facade, tint: D.trim ?? '#e9e2ec', glow: 0 });
    const spot = () => [x + (r() - 0.5) * w * 0.8, z + (r() - 0.5) * d * 0.8]; for (let i = 0; i < 3; i++) { const [a, b] = spot(); this.add('box', a, h + 0.6, b, 7, 0.9, 5, { skin: 'curtain', kind: KIND.shell, tint: pick(D.caps), taper: 0.6 }); } for (let i = 0; i < 16; i++) { const [a, b] = spot(), s = 1.4 + r() * 1.7; this.add('puff', a, h + 0.4, b, s, s, s, { kind: KIND.leaves, tint: ['#3f7d52', '#5a9a58', '#2f6650', '#b0687a'][r() * 4 | 0], seed: r() * 60, fine: true }); } for (let i = 0; i < 4; i++) { const [a, b] = spot(); this.add('box', a, h + 0.6, b, 2.6, 1.4, 2.2, { skin: 'panel', kind: KIND.plain, tint: '#cfc8d2', fine: true }); } }
  park(x0, z0, x1, z1, r) { for (let i = 0; i < 9; i++) this.tree(x0 + 3 + r() * (x1 - x0 - 6), z0 + 3 + r() * (z1 - z0 - 6), r, 0.9 + r() * 0.7); }
  /** Along the way itself: trees and lamps with their light, all lower than he can fly. */
  street() {
    const { route } = this, r = rand(77), o = {}; for (let s = 10; s < route.len; s += 26) { const q = route.point(s, 0, 0, o), D = this.district(s), h = route.half(s); if (route.turning(s) || this.river && Math.abs(q.z - this.river.z) < this.river.half + 12) continue; const step = Math.abs(Math.sin(q.h)) > 0.5; const m = Math.abs(((step ? q.x : q.z) % BLOCK + BLOCK) % BLOCK - BLOCK / 2); if (m > BLOCK / 2 - 27) continue;
      for (const e of [-1, 1]) { const p = route.point(s, e * (h - 5.2), -q.y, {}), k = route.point(s + 13, e * (h - 5.2), -q.y, {}); p.y = 0; if (D.trees !== 0) this.tree(k.x, k.z, r, 0.68); this.add('cyl', p.x, 0, p.z, 0.32, 5.5, 0.32, { kind: KIND.metal, tint: '#5d5a72', fine: true }); const a = route.point(s, e * (h - 6.8), 0, {}); this.add('box', (p.x + a.x) / 2, 5.4, (p.z + a.z) / 2, step ? 0.24 : 1.9, 0.2, step ? 1.9 : 0.24, { kind: KIND.metal, tint: '#5d5a72', fine: true }); this.add('box', a.x, 5.16, a.z, 1.1, 0.26, 1.1, { kind: KIND.light, tint: D.lamp ?? '#ffd9a0', glow: 2.6, fine: true }); } }
  }
  /** The avenues go on over the river. */
  bridges() {
    const R = this.river; if (!R) return; const col = Math.round(this.tower.x / BLOCK), len = R.half * 2 + 30; for (let c = col - 9; c <= col + 9; c++) { const x = c * BLOCK, near = this.nearest(x - 1, R.z - 1, x + 1, R.z + 1).d < 40; if (near) {      // the avenue itself: a wide low bridge, level with the street
        const long = R.half * 2 + 6, w2 = 23; this.add('box', x, -0.6, R.z, w2 * 2, 1.35, long, { skin: 'plain', kind: KIND.plain, tint: '#b9b0c0' }); this.add('box', x, 0.75, R.z, 33, 0.05, long, { skin: 'plain', kind: KIND.plain, tint: '#4b4559' }); for (const e of [-1, 1]) { this.add('box', x + e * 0.35, 0.8, R.z, 0.2, 0.03, long, { kind: KIND.plain, tint: '#f2e0b0' }); for (let z = -long / 2 + 3; z < long / 2; z += 9) for (const u of [5.6, 11]) this.add('box', x + e * u, 0.8, R.z + z, 0.2, 0.03, 4.4, { kind: KIND.plain, tint: '#e8e2ec', fine: true });
          this.add('box', x + e * (w2 - 0.4), 0.75, R.z, 0.9, 1.5, long, { skin: 'block', kind: KIND.plain, tint: '#e4d4c8' }); this.add('box', x + e * (w2 - 0.4), 2.25, R.z, 1.3, 0.3, long, { kind: KIND.plain, tint: '#f4e8dc' }); for (let k = -4; k <= 4; k++) { const z = R.z + k * long / 9.2; this.add('box', x + e * (w2 - 0.4), 0.75, z, 1.7, 2.5, 1.7, { skin: 'block', kind: KIND.plain, tint: '#e4d4c8' }); this.add('cyl', x + e * (w2 - 0.4), 3.2, z, 0.3, 4.6, 0.3, { kind: KIND.metal, tint: '#5d5a72' }); this.add('ball', x + e * (w2 - 0.4), 7.6, z, 1, 1, 1, { kind: KIND.light, tint: '#ffd9a0', glow: 2.4 }); } } continue; } this.add('box', x, 5, R.z, 24, 2.4, len, { skin: 'plain', kind: KIND.plain, tint: '#cfc6d8' }); for (const e of [-1, 1]) { this.add('box', x + e * 12, 7.4, R.z, 0.6, 1.4, len, { kind: KIND.plain, tint: '#efe8f0' }); for (const k of [-0.5, 0.5]) { this.add('box', x + e * 12, 0, R.z + k * R.half, 3, 46, 4, { skin: 'plain', kind: KIND.plain, tint: '#e4dcea', taper: 0.7 }); } } }
    for (const e of [-1, 1]) this.add('box', this.tower.x, -0.2, R.z + e * (R.half + 1.5), 26 * BLOCK, 2.2, 3, { skin: 'plain', kind: KIND.plain, tint: '#c9bfd0' });
  }

  /** What spans the street in his way: bridges, and the posts of beams and barriers. An amber line marks the edges he must not touch. */
  obstacle(o) {
    const { route } = this, r = rand((o.i ?? 0) * 131 + Math.round(o.s)), H = route.half(o.s), h = route.at(o.s, {}).h, d = o.d ?? 6, f = -d / 2, amber = { kind: KIND.light, tint: '#ffc04a', glow: 1.5 };
    const box = (u0, u1, y0, y1, dd, q = {}, ds = 0) => { const p = route.point(o.s + ds, (u0 + u1) / 2, y0, {}); this.add(q.shape ?? 'box', p.x, p.y, p.z, u1 - u0, y1 - y0, dd, { yaw: h, ...q }); }, plain = (tint, q = {}) => ({ skin: 'plain', kind: KIND.plain, tint, seed: r() * 9, ...q }), metal = (tint, q = {}) => ({ skin: 'plain', kind: KIND.metal, tint, ...q });
    if (o.kind === 'bridge') { this.bridge(o, { r, H, d, f, box, plain, metal, amber }); return; } const g = -route.alt(o.s);      // posts stand on the street, below the way
    if (o.kind === 'fence') for (const e of [-1, 1]) { box(e * H - 1.2, e * H + 1.2, g, 46, 2.4, metal('#4a4668')); for (let y = g + 2; y < 44; y += 4) box(e * (H - 1.4) - 0.3, e * (H - 1.4) + 0.3, y, y + 0.8, 1.2, { kind: KIND.light, tint: '#ff5a6e', glow: 1.6 }); }
    else if (o.kind === 'beam') { if (o.up) box(-H, H, 46, 47.6, 1.6, metal('#4a4668')); else for (const e of [-1, 1]) box(e * H - 0.8, e * H + 0.8, Math.max(g, o.y - (o.sway ?? 0) - 1.5), o.y + (o.sway ?? 0) + 1.5, 1.6, metal('#4a4668')); }
  }
  bridge(o, { r, H, d, f, box, plain, metal, amber }) {
    const y = o.y, W = H + 1, D = this.district(o.s), pick = a => a[Math.floor(r() * a.length)], both = g => { g(-1); g(1); }, pale = '#e6dfe8', road = plain('#453f55'), lamp = { kind: KIND.light, tint: D.lamp ?? '#ffd9a0', glow: 2.4, shape: 'ball' };
    // the way across: girders below, a deck, the roadway on it, kerbs; and where it leaves the houses, a gateway on brackets
    const deck = (tint, thick = 1.3) => { box(-W, W, y + 0.35, y + thick, d, plain(tint)); for (let u = -H + 2; u < H - 1; u += 4.2) box(u, u + 0.5, y, y + 0.36, d - 0.7, plain('#8d8799')); for (const k of [-0.32, 0.32]) box(-W, W, y, y + 0.36, 0.6, plain('#a49eb0'), k * d); box(-W, W, y + thick, y + thick + 0.06, d - 2.6, road); for (let u = -H + 3; u < H - 2; u += 5) box(u, u + 2.2, y + thick + 0.05, y + thick + 0.09, 0.22, plain('#f4e6b8')); both(e => box(-W, W, y + thick, y + thick + 0.22, 1.2, plain('#c4bccb'), e * (d / 2 - 0.65))); };
    const gate = (tint, top, wide = 2.6) => both(e => { const a = e * (H - wide / 2 + 0.6); both(k => { box(a - wide / 2, a + wide / 2, y - 3.4, top, 1.7, plain(tint), k * (d / 2 - 0.4)); box(a - wide / 2 - 0.25, a + wide / 2 + 0.25, top, top + 0.5, 2.2, plain(pale), k * (d / 2 - 0.4)); }); box(a - wide / 2, a + wide / 2, top - 1.3, top, d - 0.8, plain(tint)); });
    const rails = (at, tint = '#d7dbe8') => both(e => box(-H, H, at, at + 1.25, 0.22, metal(tint, { shape: 'railing' }), e * (d / 2 - 0.25))), lamps = (at, n = 3) => { for (let i = 0; i < n; i++) both(e => { const u = (i - (n - 1) / 2) * H * 1.3 / n * 1.15; box(u - 0.11, u + 0.11, at, at + 1.7, 0.22, metal('#4c4a60'), e * (d / 2 - 0.5)); box(u - 0.3, u + 0.3, at + 1.6, at + 2.2, 0.6, lamp, e * (d / 2 - 0.5)); }); };
    const edges = top => { for (const e of [f - 0.06, -f + 0.06]) { box(-H, H, y - 0.08, y + 0.2, 0.2, amber, e); if (top) box(-H, H, top - 0.1, top + 0.14, 0.2, amber, e); } };
    if (o.style === 'road') { deck(D.trim ?? pale); rails(y + 1.35); lamps(y + 1.3); gate(pick(['#b9b2c4', '#a9b4cc', '#c7b6b0']), y + 4.4); edges(y + 2.6); }
    else if (o.style === 'stone') { const s = { skin: 'block', kind: KIND.plain, tint: pick(['#e0bfa2', '#d4b6aa', '#e4caa6']), seed: 3 }; box(-W, W, y, y + 1.9, d, s); box(-H, H, y - 4.4, y + 0.02, d - 0.6, { ...s, shape: 'vault' }); box(-W, W, y + 1.9, y + 1.96, d - 2.6, road); both(e => { box(-W, W, y + 1.7, y + 2.05, 1.6, plain('#efdcc6'), e * (d / 2 - 0.3)); box(-W, W, y + 2.05, y + 3.1, 0.7, s, e * (d / 2 - 0.4)); box(-W, W, y + 3.1, y + 3.4, 1.0, plain('#efdcc6'), e * (d / 2 - 0.4)); for (let i = -3; i <= 3; i++) { const u = i * (H - 2) / 3; box(u - 0.7, u + 0.7, y + 1.4, y + 3.75, 1.3, s, e * (d / 2 - 0.35)); if (i % 2) box(u - 0.35, u + 0.35, y + 3.8, y + 4.5, 0.7, lamp, e * (d / 2 - 0.35)); } }); gate(s.tint, y + 6.2, 3.6); edges(y + 3.4); }
    else if (o.style === 'truss') { const c = pick(['#c8584a', '#3f8f8a', '#c8584a', '#4a6cae']); deck('#b9b3c4', 1.1); both(e => box(-H, H, y + 0.5, y + 6.2, 0.8, metal(c, { shape: 'lattice' }), e * (d / 2 - 0.4))); for (let i = 0; i <= 8; i++) { const u = -H + i * H / 4; box(u - 0.25, u + 0.25, y + 5.6, y + 6.1, d - 0.8, metal(c)); } gate(c, y + 7.4, 1.8); edges(y + 6.2); }
    else if (o.style === 'arch') { const c = pick(['#f4f1f8', '#e9edf8', '#f6e6d2']); deck('#d3cbd9'); rails(y + 1.35, '#f0f2fa'); both(e => box(-H, H, y + 1.2, y + 10.6, 1.0, metal(c, { shape: 'ribs' }), e * (d / 2 - 0.2))); for (const k of [-0.42, -0.21, 0, 0.21, 0.42]) { const u = k * H * 2 * 0.72, top = y + 1.3 + 8.5 * (1 - (u / H) ** 2); box(u - 0.35, u + 0.35, top - 0.2, top + 0.5, d - 0.4, metal(c)); } gate('#b9b2c4', y + 3.6); edges(0); }
    else if (o.style === 'cable') { const c = pick(['#e8c070', '#dfe3f0', '#d8705c']); deck('#d8d2dc'); rails(y + 1.35); lamps(y + 1.3); both(k => { box(-H + 0.8, H - 0.8, y + 1.2, y + 12.6, 0.8, metal(c, { shape: 'slings' }), k * (d / 2 - 0.2)); both(e => { const a = e * (H - 0.9); box(a - 0.8, a + 0.8, y - 3, y + 14, 1.5, metal(c, { taper: 0.75 }), k * (d / 2 - 0.2)); box(a - 0.5, a + 0.5, y + 14, y + 15, 1, { ...lamp, tint: '#ff5a48', glow: 2.6 }, k * (d / 2 - 0.2)); }); }); both(e => { const a = e * (H - 0.9); for (const q of [5.5, 12.4]) box(a - 0.5, a + 0.5, y + q, y + q + 0.9, d - 0.4, metal(c)); }); edges(0); }
    else if (o.style === 'rail') { const c = '#c9cfe2'; box(-W, W, y, y + 1.7, 2.6, plain(c)); box(-W, W, y + 0.2, y + 0.5, d - 0.6, plain('#a7aec6')); for (let u = -H + 4; u < H; u += 7) box(u - 0.5, u + 0.5, y - 0.02, y + 1.72, 3.0, plain('#aab0c6')); both(e => { box(-W, W, y + 1.7, y + 2.0, 0.25, metal('#e6ebf8'), e * 0.9); box(-W, W, y + 0.75, y + 0.95, 0.12, { kind: KIND.light, tint: '#6fe8ff', glow: 1.5 }, e * 1.34); }); both(e => { const a = e * (H - 0.8); box(a - 1.8, a + 1.8, y - 3, y + 7, 5.6, plain('#8f97b4')); box(a - 2, a + 2, y + 7, y + 7.6, 6.2, plain(pale)); }); for (const e of [-1.36, 1.36]) box(-H, H, y - 0.08, y + 0.2, 0.2, amber, e); }
  }

  theTower() {
    const { x, z, size: H } = this.tower, g = '#f0b45a', o = { seed: 3 }, A = (shape, y, w, h, q) => this.add(shape, x, y * H, z, w * H, h * H, w * H, { ...o, ...q });
    this.add('foot', x, 0, z, H * 0.4, H * FOOT.high, H * 0.4, { skin: 'pyramid', tint: '#5f8ce6', seed: 11, glow: 0.5 });
    A('shaft', 0.095, 0.112, 0.435, { skin: 'gold', tint: '#ffd48a', glow: 0.5 }); for (const [y, r] of [[0.265, 0.104], [0.333, 0.105], [0.395, 0.090], [0.452, 0.074]]) { A('ring', y, r * 1.02, 0.007, { skin: 'plain', kind: KIND.metal, tint: '#fff0c8' }); A('ring', y + 0.0075, r * 1.004, 0.0022, { kind: KIND.light, tint: '#ffdf9a', glow: 1.6 }); } for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.26; this.add('box', x + Math.sin(a) * H * 0.0405, H * 0.40, z + Math.cos(a) * H * 0.0405, H * 0.004, H * 0.128, H * 0.004, { skin: 'plain', kind: KIND.metal, tint: '#ffe6b0', yaw: a }); } A('ring', 0.524, 0.076, 0.013, { skin: 'plain', kind: KIND.metal, tint: '#ffc860' }); A('saucer', 0.535, 0.276, 0.125, { skin: 'fins', tint: '#e8a8b0', glow: 0.34 }); A('ring', 0.602, 0.279, 0.012, { skin: 'curtain', kind: KIND.light, tint: '#ffd890', glow: 1.5 });
    A('ring', 0.66, 0.166, 0.010, { skin: 'plain', kind: KIND.metal, tint: '#ffc860' }); A('cyl', 0.667, 0.146, 0.018, { skin: 'curtain', tint: '#8fb4f0', glow: 0.6 }); A('ring', 0.684, 0.158, 0.008, { skin: 'plain', kind: KIND.metal, tint: '#ffc860' }); A('cone', 0.691, 0.15, 0.105, { skin: 'panel', kind: KIND.metal, tint: '#b8c4ea' }); A('cyl', 0.79, 0.009, 0.1, { skin: 'plain', kind: KIND.metal, tint: '#d8d4e8', taper: 0.7 }); A('ring', 0.86, 0.014, 0.006, { kind: KIND.metal, tint: '#ffc860' }); A('cyl', 0.885, 0.005, 0.115, { skin: 'plain', kind: KIND.metal, tint: '#d8d4e8', taper: 0.3 }); A('ball', 0.998, 0.007, 0.007, { kind: KIND.light, tint: '#ff4838', glow: 5 });
    // its foot: steps, and the gate in front of the glass, with light behind it
    const f = z - H * 0.2, G = { skin: 'stone', tint: '#f6d9a4', glow: 0.3 }, gilt = { skin: 'plain', kind: KIND.metal, tint: '#ffcf70' }, pale = { skin: 'plain', kind: KIND.plain, tint: '#c9bccb' };
    this.add('box', x, 0, f - 30, 110, 1.4, 84, pale); this.add('box', x, 1.4, f - 22, 84, 1.4, 66, { ...pale, tint: '#d6c9d6' });
    for (const e of [-1, 1]) { this.add('box', x + e * 26, 2.8, f - 14, 11, 62, 26, { ...G, taper: 0.86 }); this.add('box', x + e * 26, 64.8, f - 14, 11.5, 2.4, 25, gilt); this.add('box', x + e * 26, 67.2, f - 14, 7, 12, 14, { ...gilt, taper: 0.05 }); this.add('box', x + e * 20.2, 2.8, f - 26.6, 0.9, 48, 0.9, { kind: KIND.light, tint: '#8ff4ff', glow: 1.8 }); for (let k = 0; k < 6; k++) { this.add('cyl', x + e * (66 + k * 34), 0, f - 74, 1.1, 24, 1.1, { kind: KIND.metal, tint: '#d8d4e8' }); this.add('ball', x + e * (66 + k * 34), 24, f - 74, 2.2, 2.2, 2.2, { kind: KIND.light, tint: '#9cf0ff', glow: 2.4 }); } }
    this.add('box', x, 46, f - 14, 44, 14, 20, G); this.add('box', x, 60, f - 14, 45, 1.8, 21, gilt); this.add('box', x, 45.2, f - 14, 43, 0.9, 20.6, gilt); this.add('box', x, 2.8, f - 9, 42, 43, 1.5, { kind: KIND.light, tint: '#ffc878', glow: 1.0 }); for (let k = -3; k <= 3; k++) this.add('box', x + k * 6, 2.8, f - 10.4, 0.7, 42.6, 0.8, { skin: 'plain', kind: KIND.metal, tint: '#8a5a3a' });
  }

  /** Everything in one block of memory, and where each group starts. */
  pack() { const list = [...this.groups.values()], data = new Float32Array(this.count * PART); let n = 0; for (const g of list) { g.start = n / PART; g.n = g.data.length / PART; data.set(g.data, n); n += g.data.length; delete g.data; } return { data, groups: list }; }
}
export { SHAPES };
