// Terrain. Ground is made of "runs": smooth curves that Flash rides by arc length, so hills, ramps
// and loops are all the same thing. A run goes left to right with its surface normal on the upper
// side; inside a loop the normal points at the middle, and airborne collisions only count from
// the side the normal faces.
import { Cave, Way } from './cave.js';
const STEP = 6;

export class Run {
  constructor(x, y, opts = {}) {
    this.x = x; this.y = y; this.px = [x]; this.py = [y];
    this.sections = []; this.loops = []; this.twists = []; this.puts = []; this.opts = opts;
    this.style = opts.style ?? 'deck'; this.fill = opts.fill ?? 'bottom'; this.solid = opts.solid ?? (this.fill !== 0);
    this.open = { i: 0, style: this.style, fill: this.fill, loop: false };
  }
  add(x, y) { this.px.push(x); this.py.push(y); this.x = x; this.y = y; }
  sample(len, fn) { const n = Math.max(1, Math.ceil(len / STEP)); for (let i = 1; i <= n; i++) { const p = fn(i / n); this.add(p[0], p[1]); } return this; }
  split(style, fill, loop = false) {
    const i = this.px.length - 1;
    if (i > this.open.i) this.sections.push({ ...this.open, j: i });
    this.open = { i, style, fill, loop };
    return this;
  }
  /** Change the look from here on. fill: 0 = thin track, number = depth in px, 'bottom' = solid all the way down. */
  look(style, fill) { this.style = style; this.fill = fill; return this.split(style, fill); }
  flat(len) { this.turnTo = undefined; const { x, y } = this; return this.sample(len, t => [x + len * t, y]); }
  /** Smooth hill: level at both ends. */
  to(dx, dy) { this.turnTo = undefined; const { x, y } = this; return this.sample(Math.hypot(dx, dy) * 1.1, t => [x + dx * t, y + dy * (1 - Math.cos(Math.PI * t)) / 2]); }
  /** Straight slope. */
  line(dx, dy) { this.turnTo = undefined; const { x, y } = this; return this.sample(Math.hypot(dx, dy), t => [x + dx * t, y + dy * t]); }
  /** Starts level and gets steeper: a launch ramp (dy < 0) or the lip of a drop (dy > 0). */
  ramp(dx, dy, p = 2) { this.turnTo = undefined; const { x, y } = this; return this.sample(Math.hypot(dx, dy) * 1.05, t => [x + dx * t, y + dy * t ** p]); }
  /** Starts steep and ends level: a landing slope. */
  land(dx, dy, p = 2) { this.turnTo = undefined; const { x, y } = this; return this.sample(Math.hypot(dx, dy) * 1.05, t => [x + dx * t, y + dy * (1 - (1 - t) ** p)]); }
  /** Keep going the way the track points. */
  minXY() { return { x0: Math.min(...this.px), x1: Math.max(...this.px), top: Math.min(...this.py) }; }
  /** The way the next `ahead` or `arc` sets off, in degrees: 0 right, 90 down, -90 up. */
  face(deg) { this.turnTo = deg * Math.PI / 180; return this; }
  heading() { const n = this.px.length - 1; return n ? Math.atan2(this.py[n] - this.py[n - 1], this.px[n] - this.px[n - 1]) : 0; }
  ahead(len) { const { x, y } = this, a = this.turnTo ?? this.heading(); return this.sample(len, t => [x + Math.cos(a) * len * t, y + Math.sin(a) * len * t]); }
  /** Turn along a circle. deg > 0 curves up (left of travel), deg < 0 curves over and down. */
  arc(r, deg) { const { x, y } = this, a = this.turnTo ?? this.heading(), d = -deg * Math.PI / 180, s = Math.sign(d) || 1, cx = x - Math.sin(a) * r * s, cy = y + Math.cos(a) * r * s; this.turnTo = a + d; this.sample(Math.abs(d) * r, t => { const b = a + d * t; return [cx + Math.sin(b) * r * s, cy - Math.cos(b) * r * s]; }); return this; }
  /** Corkscrew: the road itself rolls over n times. Needs speed. */
  twist(len, n = 1) { const keep = [this.style, this.fill], { x, y } = this; this.put('booster', -32, 0, { power: 10.5 }); this.split('twist', 0); const i = this.px.length - 1; this.sample(len, t => [x + len * t, y - Math.sin(Math.PI * t) * 26]); this.twists.push({ i, j: this.px.length - 1, n }); this.turnTo = undefined; return this.split(...keep); }
  /** Rolling waves: n humps of height h. Starts and ends level. */
  waves(len, n, h) { this.turnTo = undefined; const { x, y } = this; return this.sample(len * 1.15, t => [x + len * t, y - h * (1 - Math.cos(2 * Math.PI * n * t)) / 2]); }
  /** Full loop. drift = how far the exit is to the right of the entrance. */
  loop(r, drift = 36) {
    this.turnTo = undefined; const { x, y } = this, keep = [this.style, this.fill];
    this.put('booster', -32, 0, { power: Math.sqrt(0.58 * r + 16) });      // just enough to make it round from a standstill
    this.split('rail', 0, true);
    const i = this.px.length - 1;
    this.sample(2 * Math.PI * r, t => { const a = 2 * Math.PI * t; return [x + r * Math.sin(a) + drift * (t - Math.sin(a) / (2 * Math.PI)), y - r * (1 - Math.cos(a))]; });
    this.loops.push({ i, j: this.px.length - 1, x, y, r, drift });
    // The ground carries on underneath the loop
    return this.split(...keep);
  }
  /** Ground of a cave: how far down it goes at x before the rock proper. */
  deepAt(x) { let lo = 0, hi = this.px.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.px[m] <= x) lo = m; else hi = m; } return this.deep[lo] + (this.deep[hi] - this.deep[lo]) * Math.max(0, Math.min(1, (x - this.px[lo]) / (this.px[hi] - this.px[lo] || 1))); }
  /** Place something at the cursor. dx moves it along x, up lifts it off the surface. */
  put(type, dx = 0, up = 0, o = {}) { this.puts.push({ type, x: this.x + dx, up, y: this.y, o, i: this.px.length - 1, dx }); return this; }
  /** Speed pad fixed to the track itself, so it works on walls and curves too. dir -1 sends him back towards the start of the track. */
  pad(power, dx = -30, dir = 1) { this.puts.push({ type: 'booster', x: this.x + dx, up: 0, y: this.y, o: { power, on: true, dir }, i: this.px.length - 1, dx }); return this; }
  finish() {
    this.split(this.style, this.fill);
    const n = this.px.length, s = this.s = new Float64Array(n);
    for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(this.px[i] - this.px[i - 1], this.py[i] - this.py[i - 1]);
    this.len = s[n - 1];
    const tx = this.tx = new Float64Array(n), ty = this.ty = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = this.px[b] - this.px[a], dy = this.py[b] - this.py[a], l = Math.hypot(dx, dy) || 1;
      tx[i] = dx / l; ty[i] = dy / l;
    }
    this.hint = 0;
    this.minX = Math.min(...this.px); this.maxX = Math.max(...this.px); this.minY = Math.min(...this.py); this.maxY = Math.max(...this.py);
    for (const L of [...this.loops, ...this.twists]) { L.s0 = s[L.i]; L.s1 = s[L.j]; }
    return this;
  }
  index(d) {
    const s = this.s; let i = Math.min(this.hint, s.length - 2);
    while (i > 0 && s[i] > d) i--;
    while (i < s.length - 2 && s[i + 1] < d) i++;
    return this.hint = i;
  }
  /** Surface point and unit tangent at arc length d (runs on in a straight line past either end). */
  at(d, out = {}) {
    const i = this.index(d), l = this.s[i + 1] - this.s[i] || 1, k = (d - this.s[i]) / l, c = Math.max(0, Math.min(1, k));
    out.x = this.px[i] + (this.px[i + 1] - this.px[i]) * k; out.y = this.py[i] + (this.py[i + 1] - this.py[i]) * k;
    let x = this.tx[i] + (this.tx[i + 1] - this.tx[i]) * c, y = this.ty[i] + (this.ty[i + 1] - this.ty[i]) * c; const m = Math.hypot(x, y) || 1;
    out.tx = x / m; out.ty = y / m; out.nx = out.ty; out.ny = -out.tx;
    return out;
  }
  /** How far the road has rolled over at d, in radians (0 when level), or null off a corkscrew. */
  rollAt(d) { for (const T of this.twists) if (d > T.s0 && d < T.s1) return 2 * Math.PI * T.n * (d - T.s0) / (T.s1 - T.s0); return null; }
  loopAt(d) { return this.loops.find(L => d >= L.s0 && d <= L.s1) || null; }
  /** Surface height at x, ignoring loops. */
  yAt(x) {
    for (const L of this.loops) if (x >= L.x - 0.01 && x <= L.x + L.drift + 0.01) return L.y;
    for (let k = 0; k < this.sections.length; k++) { const q = this.sections[k]; if (q.loop) continue;
      if (x < this.px[q.i] - 0.01 || x > this.px[q.j] + 0.01) continue;
      let a = q.i, b = q.j; while (b - a > 1) { const m = (a + b) >> 1; if (this.px[m] <= x) a = m; else b = m; }
      const w = this.px[b] - this.px[a] || 1; return this.py[a] + (this.py[b] - this.py[a]) * (x - this.px[a]) / w;
    }
    return null;
  }
}

const CELL = 96, key = (cx, cy) => cx * 4096 + cy;

/** Everything solid in a level, in a grid for quick lookups. */
export class Terrain {
  constructor(runs, blocks, cliffs = [], cave = null) {
    this.runs = runs; this.blocks = blocks; this.grid = new Map(); this.walls = [];
    // Runs that meet end to end become one road
    for (const a of runs) for (const b of runs) {
      if (a === b) continue;
      const n = a.px.length - 1;
      if (Math.hypot(a.px[n] - b.px[0], a.py[n] - b.py[0]) < 4 && a.tx[n] * b.tx[0] + a.ty[n] * b.ty[0] > 0.6) { a.next = b; b.prev = a; }
    }
    for (const r of runs) {
      for (const q of r.sections) for (let i = q.i; i < q.j; i++)
        this.seg(r.px[i], r.py[i], r.px[i + 1], r.py[i + 1], { run: r, i, s: r.s[i], loop: q.loop, full: q.loop, roll: q.style === 'twist' ? Math.cos(r.rollAt((r.s[i] + r.s[i + 1]) / 2) ?? 0) : 1, lp: q.loop ? r.loops.find(l => l.i === q.i) : null });
      r.sections.forEach((q, k) => { const n = r.sections[k + 1], x = r.px[q.j], y = r.py[q.j];   // a hillside under the start or end of a thin ramp
        if (!n || q.loop || n.loop) return; if (q.fill === 'bottom' && typeof n.fill === 'number') this.wall(x, y + n.fill, x, y + 900); else if (n.fill === 'bottom' && typeof q.fill === 'number') this.wall(x, y + 900, x, y + q.fill); });
      if (r.solid) {               // cliff faces at both ends
        const q0 = r.sections[0], q1 = r.sections.at(-1), n = r.px.length - 1;
        if (r.deep) { if (r.deep[0] > 6 && !r.prev) this.wall(r.px[0], r.py[0] + r.deep[0], r.px[0], r.py[0]); if (r.deep[n] > 6 && !r.next) this.wall(r.px[n], r.py[n], r.px[n], r.py[n] + r.deep[n]); continue; }
        const deep = r.opts.cliff ?? 900, d0 = q0.fill === 'bottom' ? deep : q0.fill, d1 = q1.fill === 'bottom' ? deep : q1.fill;
        if (d0 && !r.opts.joinL) this.wall(r.px[0], r.py[0] + d0, r.px[0], r.py[0]);
        if (d1 && !r.opts.joinR) this.wall(r.px[n], r.py[n], r.px[n], r.py[n] + d1);
      }
    }
    for (const c of cliffs) this.wall(c.x, c.y1, c.x, c.y0);        // sheer rock faces, met from the left
    for (const b of blocks) {
      this.wall(b.x, b.y + b.h, b.x, b.y); this.wall(b.x + b.w, b.y, b.x + b.w, b.y + b.h);
      this.seg(b.x + b.w, b.y + b.h, b.x, b.y + b.h, { ceil: true, full: true });
    }
    if (cave) {
      for (const w of cave.walls) { if (w.side > 0) this.wall(w.x, w.y0, w.x, w.y1); else this.wall(w.x, w.y1, w.x, w.y0); }
      for (const c of cave.ceils) { this.seg(c.x1 - c.cr, c.y, c.x0 + c.cl, c.y, { ceil: true, full: true }); if (c.cl) this.seg(c.x0 + c.cl, c.y, c.x0, c.y + c.cl, { ceil: true, full: true }); if (c.cr) this.seg(c.x1, c.y + c.cr, c.x1 - c.cr, c.y, { ceil: true, full: true }); }
    }
  }
  wall(x0, y0, x1, y1) { this.walls.push({ x: x0, y0: Math.min(y0, y1), y1: Math.max(y0, y1), dir: y1 < y0 ? -1 : 1 }); this.seg(x0, y0, x1, y1, { wall: true, full: true }); }
  seg(ax, ay, bx, by, o) {
    const l = Math.hypot(bx - ax, by - ay); if (l < 1e-6) return;
    const tx = (bx - ax) / l, ty = (by - ay) / l, g = { ax, ay, l, tx, ty, nx: ty, ny: -tx, run: null, i: 0, s: 0, wall: false, ceil: false, loop: false, full: false, lp: null, roll: 1, ...o };
    const pad = 14, x0 = Math.floor((Math.min(ax, bx) - pad) / CELL), x1 = Math.floor((Math.max(ax, bx) + pad) / CELL), y0 = Math.floor((Math.min(ay, by) - 24) / CELL), y1 = Math.floor((Math.max(ay, by) + 24) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) { const k = key(cx, cy); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(g); }
  }
  near(x, y) { return this.grid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || []; }
  /** First floor below a point, or null. */
  floorBelow(x, y, max = 600) {
    let best = null;
    for (const r of this.runs) { if (x < r.minX || x > r.maxX || r.maxY < y - 2) continue; const f = r.yAt(x); if (f !== null && f >= y - 2 && f - y < max && (!best || f < best.y)) best = { y: f, run: r }; }
    return best;
  }
}

/** Collects what a level file describes. */
export class LevelBuilder {
  constructor() { this.runs = []; this.blocks = []; this.things = []; this.interiors = []; this.triggers = []; this.marks = {}; this.zones = []; this.tubes = []; this.facades = []; this.giants = []; this.chases = []; this.burns = []; this.cliffs = []; this.crash = null; this.rooms = []; this.way = []; this.views = []; }
  run(x, y, o) { const r = new Run(x, y, o); this.runs.push(r); return r; }
  /** Thin one-way track. */
  rail(x, y, o = {}) { return this.run(x, y, { style: 'rail', fill: 0, ...o }); }
  /** Floating solid slab. */
  slab(x, y, w, h = 48, o = {}) { const r = this.run(x, y, { style: 'deck', fill: h, solid: false, ...o }).flat(w); this.blocks.push({ x, y, w, h }); return r; }
  /** Transit tube: Flash is drawn in at the start and shot out of the end. Shape it like a run. */
  tube(x, y, speed = 13) { const r = new Run(x, y, { fill: 0, solid: false }); r.speed = speed; this.tubes.push(r); return r; }
  /** A one-way ledge: jump up through it, stand on it. */
  shelf(x, y, w, o = {}) { return this.run(x, y, { style: 'deck', fill: 30, solid: false, ...o }).flat(w); }
  /** A cloud of smoke and fire that comes after Flash (see chase.js). */
  chaseFrom(def) { this.chases.push({ speed: 1.2, end: 1e9, ...def }); return this; }
  /** Sheer rock face at x, solid from the left, between y0 (top) and y1. */
  cliff(x, y0, y1) { this.cliffs.push({ x, y0, y1 }); return this; }
  /** Woods here have already burnt. */
  burn(x0, x1) { this.burns.push({ x0, x1 }); return this; }
  /** A bridge that breaks up behind whoever crosses it. */
  bridge(x, y) { return this.run(x, y, { style: 'bridge', fill: 40, solid: false, bridge: true }); }
  put(type, x, y, o = {}) { this.things.push({ type, x, y, o }); return this; }
  /** Outside wall of a tall building, behind a track that climbs it. */
  facade(x, y, w, h) { this.facades.push({ x, y, w, h }); return this; }
  /** A parked pyramid under a track that crosses it. */
  pyramid(x, top, bottom, cut = top) { this.giants.push({ x, top, bottom, cut }); return this; }
  /** Open space in solid rock (cave levels). */
  /** Where the picture shows more of what lies above. */
  above(x0, y0, x1, y1, at = 170, zoom = 0.86) { this.views.push({ x0, y0, x1, y1, at, zoom }); return this; }
  /** Where the picture shows more of what lies below: Flash stands `at` pixels from the top, everything drawn at `zoom`. */
  below(x0, y0, x1, y1, at = 70, zoom = 0.85) { this.views.push({ x0, y0, x1, y1, at, zoom }); return this; }
  room(x0, y0, x1, y1) { this.rooms.push({ x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1) }); return this; }
  /** Rooms along a road: h high, the ceiling a little uneven. */
  tunnel(r, h, { step = 170, vary = 40 } = {}) {
    const x0 = Math.min(...r.px), x1 = Math.max(...r.px), n = Math.max(1, Math.round((x1 - x0) / step)); let k = 0;
    for (let i = 0; i < n; i++) { const a = Math.round(x0 + (x1 - x0) * i / n), b = Math.round(x0 + (x1 - x0) * (i + 1) / n); let lo = 1e9, hi = -1e9; for (; k < r.px.length && r.px[k] <= b + 0.5; k++) { lo = Math.min(lo, r.py[k]); hi = Math.max(hi, r.py[k]); } k = Math.max(0, k - 2); const v = Math.abs(Math.sin(a * 12.9898 + r.py[0] * 3.1) * 43758.5) % 1; this.room(a, lo - h - Math.round(v * vary), b, hi); this.rooms.at(-1).road = r; }
    return r;
  }
  /** The way through a level that winds: corner points, for the light, the automatic players and the order of checkpoints. */
  via(...pts) { this.way.push(...pts); return this; }
  interior(x, y, w, h) { this.interiors.push({ x, y, w, h }); return this; }
  zone(name, x0, x1, kind) { this.zones.push({ name, x0, x1, kind }); return this; }
  /** Loose rock and roof vents must hang low enough to be in the picture: the roof of a passage comes down to them. */
  lowerRoofs() { for (const t of this.things) if (t.o.roof && (t.type === 'stal' || t.type === 'steam')) for (const q of this.rooms) if (q.road && t.x >= q.x0 - 8 && t.x <= q.x1 + 8 && t.y > q.y0 - 20 && t.y < q.y1 + 60) q.y0 = Math.max(q.y0, Math.round(Math.min(q.y1, q.road.yAt(t.x) ?? q.y1) - (t.type === 'steam' ? 138 : t.o.big ? 194 : 175))); }
  finish() {
    for (const r of this.runs) r.finish();
    this.lowerRoofs(); if (this.rooms.length) this.carve();
    for (const r of this.runs) { for (const p of r.puts) { const y = p.o.on ? p.y : r.yAt(p.x) ?? p.y; this.things.push({ type: p.type, x: p.x, y: y - p.up, o: p.o, run: r, s: r.s[p.i] + p.dx }); } }
    for (const t of this.tubes) t.finish();
    this.terrain = new Terrain(this.runs, this.blocks, this.cliffs, this.cave);
    // Things given only roughly: `floor` puts them on the ground below, `roof` on the ceiling above
    for (const t of this.things) { if (t.o.floor) { const f = this.terrain.floorBelow(t.x, t.y, 1200); t.y = f.y; t.run ??= f.run; } if (t.o.roof) { const s = this.blocks.filter(b => t.x > b.x && t.x < b.x + b.w && b.y + b.h <= t.y).map(b => b.y + b.h); t.y = Math.max(this.cave.above(t.x, t.y), ...s); } }      // under a shelf: from the shelf
    return this;
  }
  /** Turn the rooms into walls and ceilings, and lay a floor wherever none was drawn. */
  carve() {
    const cave = this.cave = new Cave(this.rooms); this.path = this.way.length > 1 ? new Way(this.way) : null;
    for (const r of this.runs) if (r.opts.fill === 'mass') r.deep = r.px.map((x, i) => Math.max(0, (cave.below(Math.max(r.minX + 1, Math.min(r.maxX - 1, x)), r.py[i]) ?? r.py[i]) - r.py[i]));
    const own = this.runs.filter(r => r.deep);
    for (const f of cave.floors) {
      let free = [[f.x0, f.x1]];
      for (const r of own) { const a = Math.max(f.x0, r.minX), b = Math.min(f.x1, r.maxX); if (b - a < 1) continue; const m = (a + b) / 2, y = r.yAt(m); if (y === null || Math.abs(y + r.deepAt(m) - f.y) > 3) continue; free = free.flatMap(([p, q]) => b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([u, v]) => v - u > 2)); }
      for (const [a, b] of free) { const deep = this.strata?.some(z => !z.kind && a >= z.x0 && b <= z.x1 && f.y >= z.y0 && f.y <= z.y1), r = new Run(a, f.y, { fill: 'mass', auto: true, style: deep ? 'deck2' : 'deck' }); r.flat(b - a); r.finish(); r.deep = r.px.map(() => 0); this.runs.push(r); }
    }
  }
}
