// Turns the level's curves into pixels, in 256 px chunks made just before they are needed.
import { RGB } from './textures.js';
const S = 256, RAIL = 16;
const mod = (a, n) => ((a % n) + n) % n;

export class TerrainArt {
  constructor(level, assets) { this.level = level; this.tex = assets.tex; this.chunks = new Map(); this.order = []; this.pattern = null; this.interior = assets.tex.interior; }
  chunk(cx, cy) {
    const k = cx + ',' + cy; let c = this.chunks.get(k); if (c === undefined) { c = this.build(cx, cy); this.chunks.set(k, c); this.order.push(k); if (this.order.length > 72) this.chunks.delete(this.order.shift()); } return c;
  }
  /** Make chunks a little ahead of the camera, at most one per frame. */
  prefetch(cam, w, dir) { const cx = Math.floor((cam.x + (dir > 0 ? w + 200 : -200)) / S); for (const cy of [Math.floor((cam.y + 112) / S), Math.floor(cam.y / S), Math.floor((cam.y + 224) / S), Math.floor((cam.y + 380) / S)]) if (!this.chunks.has(cx + ',' + cy)) { this.chunk(cx, cy); return; } }
  draw(ctx, cam, w, h, layer) {
    for (let cy = Math.floor(cam.y / S); cy * S < cam.y + h; cy++) for (let cx = Math.floor(cam.x / S); cx * S < cam.x + w; cx++) { const c = this.chunk(cx, cy)?.[layer]; if (c) ctx.drawImage(c, cx * S - cam.x, cy * S - cam.y); }
  }
  drawInteriors(ctx, cam, w, h) {
    if (!this.interior) return; this.pattern ||= ctx.createPattern(this.interior.img, 'repeat');
    for (const r of this.level.interiors) { if (r.x > cam.x + w || r.x + r.w < cam.x || r.y > cam.y + h || r.y + r.h < cam.y) continue; ctx.save(); ctx.translate(-cam.x, -cam.y); ctx.fillStyle = this.pattern; ctx.fillRect(r.x, r.y, r.w, r.h);
      const e = this.tex.side; if (e) for (let y = r.y; y < r.y + r.h; y += e.h) { const h = Math.min(e.h, r.y + r.h - y); ctx.drawImage(e.img, 0, 0, e.w, h, r.x, y, e.w, h); ctx.save(); ctx.translate(r.x + r.w, y); ctx.scale(-1, 1); ctx.drawImage(e.img, 0, 0, e.w, h, 0, 0, e.w, h); ctx.restore(); }   // door frames
      ctx.restore(); }
  }
  build(cx, cy) {
    const X = cx * S, Y = cy * S, L = this.level; let back = null, front = null; const get = f => f ? (front ||= new Uint32Array(S * S)) : (back ||= new Uint32Array(S * S));
    for (const r of L.runs) { if (r.maxX < X - 20 || r.minX > X + S + 20 || r.minY > Y + S) continue; for (const q of r.sections) if (q.style === 'rail' || q.style === 'pyr') this.rail(r, q, X, Y, get, this.tex[q.style === 'pyr' ? 'pyr' : 'rail']); else if (q.style === 'twist') this.ribbon(r, q, X, Y, get); }
    for (const t of L.tubes) if (t.maxX > X - 40 && t.minX < X + S + 40 && t.maxY > Y - 40 && t.minY < Y + S + 40) this.tube(t, X, Y, get);
    for (const r of L.runs) { if (r.opts.bridge || r.maxX < X || r.minX > X + S || r.minY > Y + S) continue; this.fill(r, X, Y, get); }
    for (const q of L.giants) this.giant(q, X, Y, get); for (const f of L.facades) this.facade(f, X, Y, get);
    const make = a => { if (!a) return null; const c = document.createElement('canvas'); c.width = c.height = S; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(a.buffer), S, S), 0, 0); return c; };
    return back || front ? { back: make(back), front: make(front) } : null;
  }
  fill(r, X, Y, get) {
    const secs = r.sections, n = r.px.length - 1;
    for (let i = 0; i < S; i++) {
      const x = X + i + 0.5; let q = null, y = null, s = 0;
      for (let k = 0; k < secs.length; k++) { const c = secs[k]; if (c.loop) { const lp = r.loops.find(l => l.i === c.i); if (x >= lp.x && x <= lp.x + lp.drift) { q = secs[k - 1] || secs[k + 1]; y = lp.y; s = r.s[lp.i] + (x - lp.x); break; } continue; } if (x >= r.px[c.i] && x <= r.px[c.j]) { q = c; break; } }
      if (!q || !q.fill) continue;
      if (y === null) { let a = q.i, b = q.j; while (b - a > 1) { const m = (a + b) >> 1; if (r.px[m] <= x) a = m; else b = m; } const f = (x - r.px[a]) / (r.px[b] - r.px[a] || 1); y = r.py[a] + (r.py[b] - r.py[a]) * f; s = r.s[a] + (r.s[b] - r.s[a]) * f; }
      const top = Math.round(y), depth = q.fill === 'bottom' ? 1e6 : q.fill, metal = q.style === 'deck2', deck = this.tex[metal ? 'deck2' : 'deck'], fill = this.tex[metal ? 'fill2' : 'fill'], side = this.tex.side, under = this.tex.under;
      const y0 = Math.max(Y, top), y1 = Math.min(Y + S, top + depth); if (y0 >= y1 || !deck) continue;
      const wx = X + i, dl = wx - Math.floor(r.px[0]), dr = Math.ceil(r.px[n]) - 1 - wx, cliffL = r.opts.joinL || r.prev ? 99 : dl, cliffR = r.opts.joinR || r.next ? 99 : dr;
      // where a solid road turns into a thin ramp, its flank shows
      const nq = secs[secs.indexOf(q) + 1], step = q.fill === 'bottom' && nq && typeof nq.fill === 'number' && !nq.loop ? Math.ceil(r.px[q.j]) - 1 - wx : 99;
      const px = get(false), du = mod(Math.floor(s), deck.w), fu = mod(wx, fill.w), uu = mod(wx, under.w);
      for (let yy = y0; yy < y1; yy++) {
        const o = (yy - Y) * S + i; if (px[o]) continue; const v = yy - top; let c = 0; const vb = depth - 1 - v;
        if (vb < under.h && depth < 1e6) c = under.px[(under.h - 1 - vb) * under.w + uu];
        else if (v < deck.h) c = deck.px[v * deck.w + du];
        else c = fill.px[mod(yy, fill.h) * fill.w + fu];
        if (v >= 4 && vb >= under.h) { const e = cliffL < side.w ? cliffL : cliffR < side.w ? cliffR : step < side.w && v > (nq.fill || 0) ? step : 99; if (e < side.w) { const z = side.px[mod(yy, side.h) * side.w + e]; if (z) c = z; } }
        px[o] = c;
      }
    }
  }
  /** Behind everything else in the chunk, so tracks and floors stay on top. */
  facade(f, X, Y, get) { const T = this.tex.facade, x0 = Math.max(X, f.x), x1 = Math.min(X + S, f.x + f.w), y0 = Math.max(Y, Math.floor(f.y)), y1 = Math.min(Y + S, Math.floor(f.y + f.h)); if (x0 >= x1 || y0 >= y1) return; const px = get(false); for (let y = y0; y < y1; y++) for (let x = Math.floor(x0); x < x1; x++) { const o = (y - Y) * S + x - X; if (px[o]) continue; const l = x - Math.floor(f.x), r = Math.floor(f.x + f.w) - 1 - x; px[o] = l < 3 || r < 3 ? (l === 0 || r === 0 ? RGB(0, 0, 1) : RGB(3, 4, 5)) : y - f.y < 6 ? RGB(2, 2, 3) : T.px[mod(y - Math.floor(f.y), T.h) * T.w + mod(l, T.w)]; } }
  /** The parked pyramid: orange hull, a red disc, the blue band, and the plated underside it stands on. */
  giant(q, X, Y, get) { const H = q.bottom - q.top, T = this.tex.hull; if (q.x + H < X || q.x - H > X + S || q.bottom < Y || q.top > Y + S) return; const px = get(false), band = q.bottom - 74, cy = q.top + H * 0.46, R = H * 0.16;
    for (let y = Math.max(Y, Math.floor(q.cut)); y < Math.min(Y + S, q.bottom); y++) { const half = y - q.top; for (let x = Math.max(X, Math.ceil(q.x - half)); x < Math.min(X + S, q.x + half); x++) { const o = (y - Y) * S + x - X; if (px[o]) continue; const e = half - Math.abs(x - q.x), dark = x > q.x; let c; if (y > band) c = y - band < 2 ? RGB(2, 4, 7) : (Math.floor(x) % 26 < 3 && y - band > 26 && y - band < 30) ? RGB(7, 6, 2) : dark ? RGB(0, 1, 3) : RGB(1, 2, 5); else if (Math.hypot(x - q.x + H * 0.02, y - cy) < R) c = Math.hypot(x - q.x + H * 0.02, y - cy) > R - 3 ? RGB(3, 0, 0) : dark ? RGB(4, 0, 1) : RGB(6, 0, 1); else { c = T.px[mod(y, T.h) * T.w + mod(Math.floor(x), T.w)]; if (dark && (x + y) % 2 < 1) c = RGB(3, 1, 0); } if (e < 2) c = RGB(2, 0, 0); px[o] = c; } } }
  /** Corkscrew road: a flat ribbon seen edge-on, then from above, then from below. */
  ribbon(r, q, X, Y, get) { const T = r.twists.find(t => t.i === q.i), px = get(false), pf = get(true), w0 = 17; for (let x = Math.max(X, Math.floor(r.px[q.i])); x < Math.min(X + S, r.px[q.j]); x++) { let a = q.i, b = q.j; while (b - a > 1) { const m = (a + b) >> 1; if (r.px[m] <= x) a = m; else b = m; } const s = r.s[a] + (x - r.px[a]), y = r.py[a] + (r.py[b] - r.py[a]) * (x - r.px[a]) / (r.px[b] - r.px[a] || 1), f = 2 * Math.PI * T.n * (s - T.s0) / (T.s1 - T.s0), c = Math.cos(f), sn = Math.sin(f), h = Math.max(3, Math.abs(sn) * w0), top = c >= 0; const cut = Math.floor(s) % 24 < 2;
      for (let v = -Math.ceil(h); v <= h; v++) { const yy = Math.round(y + v + 3), oy = yy - Y; if (oy < 0 || oy >= S) continue; const e = h - Math.abs(v), k = (v / h) * Math.sign(sn || 1); let col = e < 1 ? RGB(0, 0, 1) : e < 2.6 ? RGB(2, 6, 6) : cut ? RGB(2, 2, 3) : top ? (Math.abs(k) < 0.12 ? RGB(3, 7, 7) : k < 0 ? RGB(5, 5, 6) : RGB(4, 4, 5)) : (Math.abs(k) < 0.2 ? RGB(1, 1, 2) : RGB(2, 2, 3)); (top || v < 0 ? px : pf)[oy * S + x - X] = col; } } }
  /** Transit tube: dark glass behind Flash, highlights and steel hoops in front of him. */
  tube(t, X, Y, get) { const R = 25, D = new Float32Array(S * S).fill(1e9), U = new Float32Array(S * S), V = new Float32Array(S * S); for (let i = 0; i < t.px.length - 1; i++) { const ax = t.px[i], ay = t.py[i], bx = t.px[i + 1], by = t.py[i + 1]; if (Math.max(ax, bx) < X - R || Math.min(ax, bx) > X + S + R || Math.max(ay, by) < Y - R || Math.min(ay, by) > Y + S + R) continue; const l = Math.hypot(bx - ax, by - ay) || 1, tx = (bx - ax) / l, ty = (by - ay) / l; for (let y = Math.max(Y, Math.floor(Math.min(ay, by) - R)); y < Math.min(Y + S, Math.max(ay, by) + R); y++) for (let x = Math.max(X, Math.floor(Math.min(ax, bx) - R)); x < Math.min(X + S, Math.max(ax, bx) + R); x++) { const dx = x + 0.5 - ax, dy = y + 0.5 - ay, u = dx * tx + dy * ty, v = dx * ty - dy * tx, c = Math.max(0, Math.min(l, u)), d = Math.hypot(u - c, v); if ((i === 0 && u < 0) || (i === t.px.length - 2 && u > l) || d > R) continue; const o = (y - Y) * S + x - X; if (d < D[o]) { D[o] = d; U[o] = t.s[i] + c; V[o] = v; } } }
    const px = get(false), pf = get(true); for (let o = 0; o < S * S; o++) { if (D[o] > R) continue; const d = D[o], v = V[o], s = U[o], hoop = mod(s, 74); px[o] = d > R - 2 ? RGB(0, 0, 1) : d > R - 5 ? RGB(2, 5, 6) : hoop < 5 ? RGB(1, 1, 2) : (Math.floor(s / 3) + Math.floor(v / 3)) % 2 ? RGB(0, 1, 2) : RGB(0, 1, 1); if (d > R - 2) pf[o] = RGB(0, 0, 1); else if (d > R - 4) pf[o] = RGB(4, 7, 7); else if (hoop < 5) pf[o] = hoop < 1 || hoop > 4 ? RGB(0, 0, 1) : v > 8 ? RGB(6, 6, 7) : v > -8 ? RGB(4, 4, 5) : RGB(2, 2, 3); else if (v > 12 && v < 16 && mod(s, 37) < 26) pf[o] = RGB(5, 7, 7); } }
  /** The bridge that breaks up: drawn slab by slab, each falling once the collapse has reached it. */
  drawBridges(ctx, cam, w, h, world) { const deck = this.tex.deck2, fill = this.tex.fill2; if (!deck) return; for (const b of world.bridges) { const r = b.run; if (r.maxX < cam.x - 60 || r.minX > cam.x + w + 60) continue; this.slabs ||= new Map(); for (let k = 0; k < b.n; k++) { const s0 = k * 40, q = r.at(Math.min(r.len, s0 + 20)); if (q.x < cam.x - 60 || q.x > cam.x + w + 60) continue; const d = b.drop[k]; let y = q.y, a = Math.atan2(q.ty, q.tx), x = q.x; const near = b.on && !d && s0 - b.e < 130 ? Math.sin(world.clock * 1.3 + k) * 1.2 : 0; if (d) { const t = world.clock - d.t; y += 1.4 * t + 0.2 * t * t; a += t * 0.02 * (k % 2 ? 1 : -1.4); x += Math.sin(k * 7) * t * 0.25; if (y > cam.y + h + 80) continue; }
      ctx.save(); ctx.translate(Math.round(x - cam.x), Math.round(y - cam.y + near)); ctx.rotate(a); const u = mod(s0, deck.w - 42); ctx.drawImage(deck.img, u, 0, 42, deck.h, -21, 0, 42, deck.h); ctx.fillStyle = '#242448'; ctx.fillRect(-21, 0, 1, 26); ctx.fillStyle = '#48486d'; ctx.fillRect(-14, 28, 28, 3); if (k % 4 === 0) { ctx.fillStyle = '#6d6d91'; ctx.fillRect(-3, 26, 6, 12); } ctx.restore(); } } }
  /** Thin track: every pixel within 16 px of the curve, on its under side, textured by distance along and depth. */
  rail(r, q, X, Y, get, T = this.tex.rail) {
    if (!T) return; let best = null; const lp = q.loop ? r.loops.find(l => l.i === q.i) : null, mid = lp ? (r.s[q.i] + r.s[q.j]) / 2 : Infinity;
    for (let i = q.i; i < q.j; i++) {
      const ax = r.px[i], ay = r.py[i], bx = r.px[i + 1], by = r.py[i + 1]; if (Math.max(ax, bx) < X - RAIL - 1 || Math.min(ax, bx) > X + S + RAIL || Math.max(ay, by) < Y - RAIL - 1 || Math.min(ay, by) > Y + S + RAIL) continue;
      const l = Math.hypot(bx - ax, by - ay) || 1, tx = (bx - ax) / l, ty = (by - ay) / l, onFront = r.s[i] > mid; const px = get(onFront); best ||= [new Float32Array(S * S).fill(1e9), new Float32Array(S * S).fill(1e9)]; const D = best[onFront ? 1 : 0];
      const x0 = Math.max(X, Math.floor(Math.min(ax, bx) - RAIL)), x1 = Math.min(X + S - 1, Math.ceil(Math.max(ax, bx) + RAIL)), y0 = Math.max(Y, Math.floor(Math.min(ay, by) - RAIL)), y1 = Math.min(Y + S - 1, Math.ceil(Math.max(ay, by) + RAIL));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - ax, dy = y + 0.5 - ay, u = dx * tx + dy * ty, v = -dx * ty + dy * tx; if (v < -0.5 || v >= RAIL - 0.5 || u < -5 || u > l + 5) continue;
        const cl = Math.max(0, Math.min(l, u)), e = (u - cl) * (u - cl) + v * v; const o = (y - Y) * S + x - X; if (e >= D[o]) continue; if (Math.abs(u - cl) > 0.6 && i > q.i && i < q.j - 1 && Math.abs(u - cl) > v * 0.3 + 0.6) continue; if ((i === q.i && u < 0) || (i === q.j - 1 && u > l)) continue;
        D[o] = e; const c = T.px[Math.min(T.h - 1, Math.max(0, Math.round(v))) * T.w + mod(Math.floor(r.s[i] + cl), T.w)]; if (c) px[o] = c;
      }
    }
  }
}

/** Scenery scattered along the ground: wrecks, lamps, rubble, fires. Same every time. */
export function scatterProps(level, assets) {
  const out = [], rnd = (n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; })(977);
  const busy = level.things.filter(t => !['hornet', 'diver', 'bomber', 'wizard', 'prop'].includes(t.type));
  const pick = a => { const ok = a.filter(n => assets.has(n)); return ok.length ? ok[Math.floor(rnd() * ok.length)] : null; };
  const deck = ['prop.lamp_broken', 'prop.car_wreck', 'prop.rubble_small', 'prop.rubble_big', 'prop.rebar', 'prop.sign_bent', 'prop.tree_burnt', 'prop.pillar_broken', 'prop.statue_broken', 'prop.barricade', 'prop.poster_wall', 'prop.rubble_small', 'fire', 'prop.billboard'];
  const metal = ['prop.lamp', 'prop.lamp_broken', 'prop.antenna', 'prop.pipe_stack', 'prop.hovercar_wreck', 'prop.sign_bent', 'prop.billboard', 'prop.rubble_small', 'prop.lamp', 'fire'];
  let last = '';
  for (const r of level.runs) for (const q of r.sections) {
    if (!q.fill || q.loop) continue; const fast = q.style === 'deck2', x0 = r.px[q.i] + 26, x1 = r.px[q.j] - 26;
    for (let x = x0 + rnd() * 80; x < x1; x += (fast ? 130 : 80) + rnd() * (fast ? 260 : 150)) {
      const y = r.yAt(x), slope = Math.abs((r.yAt(Math.min(x1, x + 8)) ?? y) - (r.yAt(Math.max(x0, x - 8)) ?? y)) / 16; if (y === null || slope > 0.16) continue;
      if (busy.some(t => Math.abs(t.x - x) < 46 && Math.abs(t.y - y) < 90) || r.loops.some(l => Math.abs(l.x + l.drift / 2 - x) < l.r + 30)) continue;
      const list = fast ? metal : deck; let name = list[Math.floor(rnd() * list.length)]; if (name === last) name = list[Math.floor(rnd() * list.length)]; last = name;
      if (name === 'fire') { if (assets.has('fx.fire')) out.push({ name: rnd() < 0.25 ? 'fx.firebig' : 'fx.fire', x, y, fire: true, ph: rnd() * 9 }); continue; }
      name = assets.has(name) ? name : pick(list.filter(n => n !== 'fire')); if (name) out.push({ name, x, y, flip: rnd() < 0.5 && !/billboard|poster/.test(name), ph: rnd() * 9, slope });
    }
  }
  for (const i of level.interiors) for (let x = i.x + 40 + rnd() * 60; x < i.x + i.w - 30; x += 90 + rnd() * 160) { const n = pick(['prop.cable_hang', 'prop.chain_hang']); if (n) out.push({ name: n, x, y: i.y + (i.h < 400 ? 62 : 0), hang: true, ph: rnd() * 9 }); }
  return out.sort((a, b) => a.x - b.x);
}
