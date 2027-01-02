// The flight of level 6. No drawing, sound or browser here: the same code runs under Node for the tests.
// Everything is placed by s (how far along the way), u (left - / right +) and y (height above the way); see route.js. Only shots are different: they fly
// straight through the city (X, Y, Z and VX, VY, VZ in the world), and s, u, y just say where along the way they happen to be. Units are metres, times are steps of 1/60 s.
import { BLOCK, Route, STREET } from './route.js';
export const FLY = {
  side: 37, rise: 31, quick: 0.24, slow: 0.17,          // top speed across and up; how fast he answers when pushed and when let go
  hw: 1.3, hh: 1.1, wing: 3.1, low: 2.4, high: 45,    // his body (the wings never count), room for the wings along the walls, floor and ceiling
  fire: 6, shot: 5.6, reach: 165, aimAt: 72, lead: 0.32, // steps between shots, metres per step, range; where the sight sits
  roll: 34, rollPush: 44, rollWait: 14, safe: 100,       // a roll: length, push to the side, pause after it; steps without harm after a hit
};
export const LEVELS = {      // rest: longer or shorter pauses between their shots; shot: speed; tell: warning before a dart or shot; tough: hits they take
  easy: { rest: 1.45, shot: 0.8, tell: 1.4, tough: 0.7, heal: 3, bump: 1 }, normal: { rest: 1, shot: 1, tell: 1, tough: 1, heal: 2, bump: 1 }, hard: { rest: 0.72, shot: 1.2, tell: 0.8, tough: 1.25, heal: 2, bump: 2 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
/** hp: hits they take, r: size for shots, big: how much larger than the model they are drawn. */
export const FOES = { scout: { hp: 1, r: 2.4, pts: 100, big: 1.4 }, dart: { hp: 2, r: 2.4, pts: 200, big: 1.3 }, gunner: { hp: 5, r: 3.0, pts: 300, big: 1.35 }, turret: { hp: 3, r: 2.7, pts: 250, big: 1.3 }, mine: { hp: 1, r: 2.4, pts: 50, big: 1.3 }, lock: { hp: 3, r: 2.7, pts: 300, big: 1.2 }, hauler: { hp: 38, r: 7, pts: 2000, big: 1.15 } };

/** The bridges over the streets. h: from the underside to the highest point, d: how long he is under it. */
export const BRIDGES = { road: { h: 3.2, d: 11 }, stone: { h: 3.6, d: 12 }, truss: { h: 6.4, d: 10 }, arch: { h: 11, d: 11 }, cable: { h: 13, d: 10 }, rail: { h: 5.8, d: 5 } };
const CLEAR = 2.1;      // from his middle to the edge of a bridge when he only just fits
/** How high a bridge stands at u: arches rise in the middle, hanging cables at the sides. */
export const topOf = (o, u, half) => { const k = Math.min(1, Math.abs(u) / half); return o.y + (o.style === 'arch' ? 3.2 + 7.8 * (1 - k * k) : o.style === 'cable' ? 3 + 10 * k * k : o.h); };
/** The solid parts of an obstacle at a given moment, as [u0, u1, y0, y1]. Nothing stands on the road: everything here spans it, crosses it or is light. */
export function solids(o, clock, half) {
  const H = half + 14;
  switch (o.kind) {
    case 'bridge': if (o.style !== 'arch' && o.style !== 'cable') return [[-H, H, o.y, o.y + o.h]]; return Array.from({ length: 8 }, (_, i) => { const a = -half + i * half / 4, b = a + half / 4; return [i ? a : -H, i < 7 ? b : H, o.y, Math.max(topOf(o, a, half), topOf(o, b, half))]; });
    case 'fence': return o.open ? [] : [[-H, H, o.y0 ?? -9, o.y1]];
    case 'beam': { const k = Math.sin(clock * (o.pace ?? 0.03) + (o.phase ?? 0)) * (o.sway ?? 0), q = 0.45; return o.up ? [[o.u + k - q, o.u + k + q, -9, 200]] : [[-H, H, o.y + k - q, o.y + k + q]]; }
    case 'traffic': { const span = 2 * half + 60, n = Math.floor(span / o.gap), L = []; for (let i = 0; i < n; i++) { const u = (((clock * o.v + i * o.gap) % (n * o.gap)) + n * o.gap) % (n * o.gap) - n * o.gap / 2; L.push([u - 2.5, u + 2.5, o.y - 0.85, o.y + 0.95]); } return L; }
  } return [];
}

export class Drone {
  constructor(w, type, o) {
    const F = FOES[type]; Object.assign(this, { type, t: 0, u: 0, y: 12, s: 0, d: null, r: F.r, hp: Math.max(1, Math.round(F.hp * (F.hp > 1 ? w.d.tough : 1))), pts: F.pts, eye: 0, flash: 0, bank: 0, gone: false, cool: 60, vu: 0, vy: 0, vd: 0, i: 0, n: 1, spin: 0, state: 'come', shots: 0, dodge: 0 }, o); this.max = this.hp; this.u0 = this.u; this.y0 = this.y; if (this.d !== null) this.s = w.p.s + this.d;
  }
  step(w) {
    const p = w.p, D = w.d, u = this.u, y = this.y; this.t++; if (this.flash > 0) this.flash--; if (this.eye > 0) this.eye -= 0.02; this[this.type](w, p, D);
    if (this.d !== null) this.s = p.s + this.d; this.dodge += (w.around_(this) - this.dodge) * 0.14; if (this.dodge && this.state !== 'rush' && this.path !== 'burst') this.y += this.dodge; this.bank += (clamp((this.u - u) * 1.6, -0.9, 0.9) - this.bank) * 0.14; this.pitch = (this.y - y) * 0.6;
    if (this.s < p.s - 26 || this.t > 60 * 60 || Math.abs(this.u) > 120 || this.y > 130) this.gone = true;
  }
  get near() { return this.s - 0; }
  /** Fires at where he is now: whoever keeps moving is not hit. `lead` aims a little ahead of him. False if a house is in the way. */
  shoot(w, { lead = 0, u = 0, y = 0, big = false } = {}) {
    const p = w.p, ds = this.s - p.s; if (ds < 20) return true; const close = 0.86 * w.d.shot * (big ? 0.88 : 1), T = ds / close, go = (to, from) => from + clamp(to - from, -T, T), A = w.point(this.s - 1, this.u, this.y), B = w.point(p.s + p.v / 60 * T, go(p.u + p.vu / 60 * T * lead + u, this.u), go(p.y + p.vy / 60 * T * lead + y, this.y));
    if (w.blocked(A, B)) return false; w.eshots.push(w.straight({ s: this.s - 1, r: big ? 1.7 : 1.1, t: 0, big }, A, (B.x - A.x) / T, (B.y - A.y) / T, (B.z - A.z) / T)); w.emit('eshot', this); this.shots++; this.eye = 0; return true;
  }
  /** A warning glow, then the shot. */
  gun(w, every, o) { this.cool -= 1; const tell = 30 * w.d.tell; if (this.cool < tell && this.cool > 0) { if (this.cool >= tell - 1) w.emit('charge', this); this.eye = 1 - this.cool / tell; } if (this.cool <= 0) this.cool = this.shoot(w, o) ? every * w.d.rest * (0.85 + w.rand() * 0.3) : 9; }      // a house in between: wait for a clear view

  scout(w, p) {
    const i = this.i, t = this.t;
    if (this.path === 'hang') { this.u = this.u0 + Math.sin(t * 0.03 + i * 1.3) * (this.sway ?? 0.8); this.y = this.y0 + Math.sin(t * 0.05 + i * 0.9) * 0.6; }      // waits in the street
    else if (this.path === 'swoop') {      // from the side into line ahead of him, stays a while, off and up
      const k = soft(t / 62 - i * 0.12), out = Math.max(0, t - (this.stay ?? 420) - i * 10) / 60, side = this.side ?? 1; this.u = side * 52 * (1 - k) + this.u0 * k + Math.sin(t * 0.028 + i * 0.5) * 3 * k; this.y = this.y0 + 22 * (1 - k) + Math.sin(t * 0.045 + i) * 1.4 + out * out * 40; this.d = (this.far ?? 48) + 60 * (1 - k) + out * 34;
    } else if (this.path === 'snake') {      // one behind the other in a long wave that comes closer
      const q = t - i * 9, k = Math.max(0, q); this.u = Math.sin(k * 0.034 + (this.phase ?? 0)) * (this.wide ?? 13); this.y = this.y0 + Math.sin(k * 0.021 + 1) * 5 + Math.max(0, k - 430) ** 2 * 0.004; this.d = Math.max(this.to ?? 36, 160 - k * 0.55) + i * 1.5; 
    } else if (this.path === 'burst') { this.u += this.vu; this.y += this.vy; this.vu *= 0.97; this.vy *= 0.97; if (t > 50) { this.d += (60 - this.d) * 0.01; this.u += Math.sin(t * 0.05 + i) * 0.12; this.y += Math.cos(t * 0.04 + i * 2) * 0.08; } if (t > 520) this.y += (t - 520) * 0.02; }      // thrown out by a hauler
    if (this.fire && this.s - p.s < 150) this.gun(w, this.fire, { lead: this.lead ?? 0 });
  }
  dart(w, p, D) {      // hangs back, its eye turns red, then it comes straight at where he is
    const t = this.t, wait = 46 + this.i * 24, tell = 42 * D.tell; if (this.state === 'come') { const k = soft(t / 46); this.u = this.u0 + (this.side ?? (this.u0 < 0 ? -1 : 1)) * 40 * (1 - k); this.y = this.y0 + 26 * (1 - k) + Math.sin(t * 0.08) * 0.6; this.d = 78 + 40 * (1 - k); if (t > wait) { this.state = 'aim'; this.t0 = t; w.emit('aim', this); } }
    else if (this.state === 'aim') { this.eye = (t - this.t0) / tell; this.d += 0.12; if (t - this.t0 >= tell) { this.state = 'rush'; const T = this.d / (1.95 * D.shot); this.vu = (p.u - this.u) / T; this.vy = (p.y - this.y) / T; w.emit('dart', this); } }
    else { this.eye = 1; this.d -= 1.95 * D.shot; this.u += this.vu; this.y += this.vy; this.spin += 0.3; }
  }
  gunner(w, p) {
    const t = this.t, stay = this.stay ?? 620, k = soft(t / 70), out = Math.max(0, t - stay) / 60; this.d = (this.far ?? 56) + 74 * (1 - k) + out * 50; this.u = (this.u0 + Math.sin(t * 0.017 + this.i * 2) * (this.wide ?? 7)) * k + (this.u0 < 0 ? -1 : 1) * 44 * (1 - k); this.y = this.y0 + Math.sin(t * 0.026 + this.i) * 2.4 + 14 * (1 - k) + out * out * 50;
    if (this.behind) { const b = soft(t / 100), e = this.u0 < 0 ? -1 : 1; if (t === 1) w.emit('behind', this, { side: e }); this.d = -18 + ((this.far ?? 56) + 18) * b + out * 50; this.u = b < 0.5 ? e * Math.min(w.room(p.s), 13) : this.u; if (b < 1) return; }      // overtakes him from behind, then turns round
    if (k >= 1 && !out) this.gun(w, this.fire ?? 96, { lead: this.lead ?? 0 });
  }
  turret(w, p) { const ds = this.s - p.s; this.aim = Math.atan2(p.u - this.u, ds); if (ds < 165 && ds > 44 && this.shots < (this.most ?? 3)) this.gun(w, this.fire ?? 74, { lead: this.lead ?? 0 }); else this.eye *= 0.9; }
  mine(w) { this.y = this.y0 + Math.sin(this.t * 0.04 + this.i) * (this.sway ?? 0.7); this.spin += 0.015; }
  lock() { this.eye = 0.5 + 0.5 * Math.sin(this.t * 0.12); }
  hauler(w, p, D) {      // the big one: fans of three, then it lets scouts out of its belly
    const t = this.t, k = soft(t / 130), stay = this.stay ?? 1300, out = Math.max(0, t - stay) / 60; this.d = 66 + 110 * (1 - k) + out * 60; this.u = Math.sin(t * 0.011) * 9; this.y = this.y0 + Math.sin(t * 0.017) * 3 + 34 * (1 - k) + out * out * 40; if (k < 1 || out) return;
    const c = t % 330; if (c === 40) w.emit('charge', this); if (c > 40 && c < 86) this.eye = (c - 40) / 46; if (c === 86 || c === 128) for (const u of [-9, 0, 9]) this.shoot(w, { u, y: 0, big: true }); if (c === 230 && w.foes.filter(f => f.path === 'burst').length < 4) { for (let i = 0; i < 3; i++) w.foes.push(new Drone(w, 'scout', { path: 'burst', d: this.d - 6, u: this.u, y: this.y - 3, vu: (i - 1) * 0.42, vy: -0.12 + (i % 2) * 0.3, i, fire: 170 })); w.emit('release', this); }
  }
}

export class FlightWorld {
  constructor(def, { difficulty = 'normal', from = null, carry = {}, seed = 11, route = null } = {}) {
    Object.assign(this, { def, route: route ?? new Route(def.route), d: LEVELS[difficulty], time: carry.time ?? 0, score: carry.score ?? 0, events: [], foes: [], shots: [], eshots: [], clock: 0, seed, won: 0, shakeAmt: 0, chain: 0, chainT: 0, hits: 0, lock: null, waves: new Map() });
    const c = from ? def.checkpoints.find(q => q.id === from) : null; this.checkpoint = c ? { id: c.id } : null; const s = c ? c.s : -(def.runup ?? 170);      // from the start he comes in from the roof, and the player takes over at 0
    const w = this; this.p = this.player = { s, u: 0, y: c?.y ?? 12, vu: 0, vy: 0, v: this.route.pace(s), hp: 6, invuln: c ? 60 : 0, dead: 0, rollT: 0, rollDir: 1, rollWait: 0, fireT: 0, side: 1, boost: 0, aimU: 0, aimY: 12, hurtT: 0, push: 0, wall: 0, held: {}, get bolts() { return Math.ceil(w.p.hp / 2); }, set bolts(v) { w.p.hp = v * 2; } };
    this.obstacles = def.obstacles.map((o, i) => ({ i, d: 6, ...o, s0: o.s - (o.d ?? 6) / 2, s1: o.s + (o.d ?? 6) / 2 })).sort((a, b) => a.s0 - b.s0); this.items = def.items.map((o, i) => ({ i, ...o, got: o.s < s })).sort((a, b) => a.s - b.s); this.queue = def.waves.filter(q => q.at >= s - 4).sort((a, b) => a.at - b.at); this.first = 0; this.firstItem = 0;
    this.free = !c; if (this.free) this.hold = 0;
  }
  rand() { this.seed = (this.seed + 0x6D2B79F5) >>> 0; let t = this.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  emit(type, at, extra) { this.events.push({ type, s: at.s, u: at.u, y: at.y, src: at, ...(at.X === undefined ? {} : { X: at.X, Y: at.Y, Z: at.Z }), ...extra }); }
  point(s, u, y) { return this.route.point(s, u, y, {}); }
  /** Gives a shot its place and its direction in the city. It keeps both. */
  straight(q, A, VX, VY, VZ) { Object.assign(q, { X: A.x, Y: A.y, Z: A.z, VX, VY, VZ, vs: 0, vu: 0, vy: 0 }); this.locate(q); q.vs = q.vu = q.vy = 0; return q; }
  /** Where a shot is along the way, and how fast that changes. */
  locate(q) { const s = q.s, u = q.u ?? 0, y = q.y ?? 0, L = this.route.local(q.X, q.Z, q.s + (q.vs || 0) + (q.VS || 0), this.tmp ??= {}); q.s = L.s; q.u = L.u; q.y = q.Y - this.route.alt(q.s); q.vs = q.s - s; q.vu = q.u - u; q.vy = q.y - y; }
  /** Is this spot inside a house? Between the streets of the grid stand houses; along the way they keep its width; where it cuts a corner they are low. */
  house(x, y, z, s, u) {
    if (y < 0) return true; const H = this.route.half(s), T = this.def.tower, R = this.def.river; if (Math.abs(u) < H) return false; if (T && Math.max(Math.abs(x - T.x), Math.abs(z - T.z)) < T.size * 0.29 + 25 || R && Math.abs(z - R.z) < R.half) return false;
    const off = v => Math.abs(((v + BLOCK / 2) % BLOCK + BLOCK) % BLOCK - BLOCK / 2), turn = this.route.turning(s); if (off(x) < STREET || off(z) < STREET) return !turn && Math.abs(u) < STREET + 1 && off(x) < STREET !== off(z) < STREET; return turn && Math.abs(u) < 75 ? y < 11 : y < 62;
  }
  /** Does a house stand between two points of the city? */
  blocked(A, B) { const d = Math.hypot(B.x - A.x, B.z - A.z), n = Math.ceil(d / 6), L = {}; let s = A.s ?? this.p.s; this.route.local(A.x, A.z, s, L); for (let i = 1; i < n; i++) { const k = i / n, x = A.x + (B.x - A.x) * k, z = A.z + (B.z - A.z) * k; this.route.local(x, z, L.s, L); if (this.house(x, A.y + (B.y - A.y) * k, z, L.s, L.u)) return true; } return false; }
  /** The line his shots take when nothing is locked: from him towards where he is heading, moved by the stick. d: how far out. */
  aimPoint(d) {
    const p = this.p, A = this.point(p.s, p.u, p.y + 0.3), C = this.point(p.s + 30, p.u, p.y + 0.3), l = Math.hypot(C.x - A.x, C.y - A.y, C.z - A.z), k = d / FLY.aimAt, du = (p.aimU - p.u) * k, dy = (p.aimY - p.y) * k, fx = (C.x - A.x) / l, fz = (C.z - A.z) / l, f = Math.hypot(fx, fz); return { x: A.x + fx * d + fz / f * du, y: A.y + (C.y - A.y) / l * d + dy, z: A.z + fz * d - fx / f * du };
  }
  shake(n) { this.shakeAmt = Math.max(this.shakeAmt, n); }
  addScore(n, at) { this.score += n; if (at) this.emit('score', at, { n }); }
  ceiling(s) { return this.route.curve(this.def.ceiling ?? [], s, FLY.high); }
  room(s) { return this.route.half(s) - FLY.wing; }
  /** Where he may be at a bridge: no higher than `under`, or no lower than `over`. */
  gap(o, u = this.p.u) { return { under: o.y - CLEAR, over: topOf(o, u, this.route.half(o.s)) + CLEAR }; }
  /** Will he meet this bridge if he goes on as he does now? */
  meets(o) { const p = this.p, n = (o.s0 - 1.2 - p.s) / p.v, y = p.y + p.vy * Math.min(n, 0.35), g = this.gap(o); return y > g.under + 0.25 && y < g.over - 0.25; }
  /** How far up or down a drone has to go to pass the next bridge. */
  around_(f) { if (f.d === null) return 0; for (const o of this.around(f.s - 9, f.s + 20)) if (o.kind === 'bridge') { const a = o.y - f.r - 0.6, b = topOf(o, f.u, this.route.half(o.s)) + f.r + 0.6, y = f.y; if (y > a && y < b) return y - a < b - y && a > 4 ? a - y : b - y; } return 0; }
  /** Obstacles that reach into a stretch of the way. */
  *around(a, b) { for (let i = this.first; i < this.obstacles.length; i++) { const o = this.obstacles[i]; if (o.s0 > b) return; if (o.s1 >= a) yield o; } }

  step(input) {
    this.clock++; const p = this.p; this.shakeAmt = this.shakeAmt > 0.2 ? this.shakeAmt * 0.88 : 0; if (this.won) { this.won++; return; } if (!p.dead && !this.arriving) this.time++;
    if (p.dead) { p.dead++; p.v *= 0.985; p.s += p.v / 60; p.vy -= 0.75; p.y = Math.max(1.4, p.y + p.vy / 60); p.u = clamp(p.u + p.vu / 60, -this.room(p.s), this.room(p.s)); this.others(); return; }
    this.fly(p, input); while (this.first < this.obstacles.length && this.obstacles[this.first].s1 < p.s - 40) this.first++;
    this.spawn(p); this.crash(p); this.collect(p); this.fire(p, input); this.others();
    for (const c of this.def.checkpoints) if (p.s >= c.s && (!this.checkpoint || c.s > this.at(this.checkpoint.id))) { this.checkpoint = { id: c.id }; if (p.hp < 3) p.hp = 3; this.emit('beacon', p, { c }); }
    if (!this.arriving && p.s > this.def.arrive) { this.arriving = 1; this.eshots.length = 0; for (const f of this.foes) f.gone = true; this.emit('arrive', p); } if (this.arriving) this.arriving++;
  }
  at(id) { return this.def.checkpoints.find(c => c.id === id)?.s ?? -1; }

  // ---- steering: the stick sets a speed, and he has it at once
  fly(p, input) {
    const was = p.held; if (p.s < 0) input = {}; p.held = input; let x = clamp(input.x || 0, -1, 1), y = clamp(input.y || 0, -1, 1); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } const R = this.room(p.s), top = this.ceiling(p.s);
    if (this.arriving) { x = clamp(-p.u * 0.12, -1, 1); y = clamp(((this.def.land?.y ?? 8) - p.y) * 0.12, -1, 1); }
    if (p.rollWait > 0) p.rollWait--; if (input.roll && !was.roll) p.rollAsk = 9; else if (p.rollAsk > 0) p.rollAsk--;      // pressed a moment too early counts too
    if (p.rollAsk > 0 && !p.rollT && !p.rollWait && !this.arriving) { p.rollAsk = 0; p.rollT = FLY.roll; p.rollDir = x ? Math.sign(x) : p.vu ? Math.sign(p.vu) : p.rollDir; p.rollGo = Math.abs(x) > 0.25 ? 1 : 0; this.emit('roll', p); }
    let tu = x * FLY.side, tv = y * FLY.rise; tv = this.help(p, y, tv, top); if (p.rollT) { const k = p.rollT / FLY.roll; tu += p.rollDir * p.rollGo * FLY.rollPush * k; if (--p.rollT === 0) p.rollWait = FLY.rollWait; }
    const go = (v, t) => v + (t - v) * (Math.abs(t) > Math.abs(v) || t * v < 0 ? FLY.quick : FLY.slow); p.vu = go(p.vu, tu); p.vy = go(p.vy, tv); p.u += p.vu / 60; p.y += p.vy / 60;
    p.wall = 0; if (Math.abs(p.u) > R) { const e = Math.sign(p.u); if (p.vu * e > 14) p.wall = e; p.u = e * R; if (p.vu * e > 0) p.vu = 0; } if (p.y < FLY.low) { p.y = FLY.low; p.vy = Math.max(0, p.vy); } if (p.y > top) { p.y += Math.max(-0.7, top - p.y); if (p.vy > 0) p.vy = 0; }
    if (p.wall && this.clock % 5 === 0) this.emit('scrape', p, { side: p.wall });
    p.boost *= 0.985; if (p.boost < 0.5) p.boost = 0; const want = this.arriving ? this.landing(p.s) : this.route.pace(p.s) + p.boost; p.v += (want - p.v) * (want > p.v ? 0.05 : 0.03); p.s += p.v / 60; if (p.invuln > 0) p.invuln--; if (p.hurtT > 0) p.hurtT--;
    // the sight runs ahead of him in the direction he moves
    p.aimU += (p.u + p.vu * FLY.lead - p.aimU) * 0.3; p.aimY += (p.y + p.vy * FLY.lead - p.aimY) * 0.3; p.aimY = Math.max(1, p.aimY);
  }
  /** Bridges. Ahead of one: if he is about to clip its edge by a little, a gentle hand carries him past it, the way he is already going. At one: from below its
   *  underside is just a ceiling, from above its top is just a floor. Only flying into its front hurts. */
  help(p, y, tv, top) {
    for (const o of this.around(p.s - 2, p.s + p.v * 0.62)) {
      if (o.kind !== 'bridge') continue; const g = this.gap(o), n = (o.s0 - 1.2 - p.s) / p.v; if (n <= 0) { if (o.way === 'under' && p.y >= g.under - 0.05 && tv > 0 || o.way === 'over' && p.y <= g.over + 0.05 && tv < 0) tv = 0; continue; }
      const end = clamp(p.y + (tv * 0.75 + p.vy * 0.25) * n, FLY.low, top); if (end <= g.under || end >= g.over) continue; const down = { by: end - g.under, v: (g.under - 0.15 - p.y) / n }, up = { by: g.over - end, v: (g.over + 0.15 - p.y) / n, no: g.over > top };
      const list = y < -0.2 || !(y > 0.2) && down.by < up.by ? [down, up] : [up, down]; for (const [i, q] of list.entries()) if (!q.no && q.by < (i || Math.abs(y) < 0.2 ? 2.3 : 4.4) && Math.abs(q.v) < FLY.rise * 1.5) { tv = q.v; break; } break;
    } return tv;
  }
  landing(s) { const left = this.def.stop - s; return clamp(left * 0.62, 0, this.route.pace(s)); }

  hurt(p, n = 1, why = 'shot') {
    if (p.invuln || p.dead || this.arriving || this.won) return false; p.hp -= n; this.hits++; this.chain = 0; p.boost = 0;
    if (p.hp <= 0) { p.hp = 0; p.dead = 1; p.vy = 14; this.lock = null; this.emit('die', p); this.shake(6); return true; } p.invuln = FLY.safe; p.hurtT = 26; this.emit('hurt', p, { why }); this.shake(4); return true;
  }
  /** Flying into something: a knock, and out past the nearest edge, so that he never sticks to it. */
  crash(p) {
    for (const o of this.around(p.s - 1, p.s + 1.2)) if (o.kind === 'bridge') {
      const g = this.gap(o), low = g.under >= FLY.low; if (!o.way) { if (p.y <= g.under + 0.9) o.way = 'under'; else if (p.y >= g.over - 0.9) o.way = 'over'; else { const want = p.vy < -4 ? 'under' : p.vy > 4 ? 'over' : p.y - g.under < g.over - p.y ? 'under' : 'over'; o.way = want === 'under' || g.over > this.ceiling(p.s) ? 'under' : 'over'; if (!low) o.way = 'over'; this.hurt(p, this.d.bump, 'bridge'); if (p.dead) return; p.v = Math.max(40, p.v - 14); } }
      if (o.way === 'under' && p.y > g.under) { p.y = Math.max(g.under, p.y - 0.85); if (p.vy > 0) p.vy = 0; } else if (o.way === 'over' && p.y < g.over) { p.y = Math.min(g.over, p.y + 0.85); if (p.vy < 0) p.vy = 0; }
    } else for (const b of solids(o, this.clock, this.route.half(o.s))) {
      if (p.u + FLY.hw < b[0] || p.u - FLY.hw > b[1] || p.y + FLY.hh < b[2] || p.y - FLY.hh > b[3]) continue; const light = o.kind === 'beam' || o.kind === 'fence';
      this.hurt(p, light ? 1 : this.d.bump, o.kind); if (p.dead) return; p.boost = 0; if (light) continue;
      const R = this.room(p.s), T = this.ceiling(p.s), ways = [[b[0] - FLY.hw - p.u, 0], [b[1] + FLY.hw - p.u, 0], [0, b[3] + FLY.hh - p.y], [0, b[2] - FLY.hh - p.y]].filter(([a, c]) => Math.abs(p.u + a) <= R + 0.2 && p.y + c >= FLY.low - 0.2 && p.y + c <= T + 0.2).sort((a, c) => Math.hypot(...a) - Math.hypot(...c)); if (!ways.length) continue;
      const [a, c] = ways[0], step = 1.15; p.u += clamp(a, -step, step); p.y += clamp(c, -step, step); if (a) p.vu = Math.sign(a) * 26; if (c) p.vy = Math.sign(c) * 24; p.v = Math.max(38, p.v - 1.2); if (o.kind !== 'traffic' && this.clock % 6 === 0) this.emit('scrape', p, { side: Math.sign(-a) || 1 });
    }
  }
  collect(p) {
    while (this.firstItem < this.items.length && this.items[this.firstItem].s < p.s - 12) { const q = this.items[this.firstItem++]; if (q.kind === 'ring' && !q.got) this.chain = 0; }
    for (let i = this.firstItem; i < this.items.length; i++) { const q = this.items[i], ds = q.s - p.s; if (ds > 40) break; if (q.got) continue; const du = p.u - q.u, dy = p.y - q.y, d = Math.hypot(du, dy);
      if (q.kind === 'bolt') { if (ds < 30 && d < 7) { q.u += du * 0.12; q.y += dy * 0.12; } if (Math.abs(ds) < 2.2 && d < 3.6) { q.got = true; p.hp = Math.min(6, p.hp + this.d.heal); this.addScore(100, q); this.emit('bolt', q); } }
      else if (Math.abs(ds) < 1.2 && d < 5) { q.got = true; this.chain++; p.boost = Math.min(30, p.boost + 15); this.addScore(100 * Math.min(8, this.chain), q); this.emit('hoop', q, { n: this.chain }); if (this.chain % 5 === 0 && p.hp < 6) { p.hp++; this.emit('heal', p); } } }
  }

  // ---- shooting: two hands in turn, towards the sight or the drone nearest to it
  sight(p) {
    const A = this.point(p.s, p.u, p.y + 0.3), ray = d => { const B = this.aimPoint(d), v = [B.x - A.x, B.y - A.y, B.z - A.z], l = Math.hypot(...v); return v.map(q => q / l); }, R = ray(FLY.aimAt), au = p.aimU, ay = p.aimY; p.aimU = p.u; p.aimY = p.y; const N = ray(FLY.aimAt); p.aimU = au; p.aimY = ay;
    let best = null, top = 1; for (const f of this.foes) { if (f.gone) continue; const W = this.point(f.s, f.u, f.y), v = [W.x - A.x, W.y - A.y, W.z - A.z], far = v[0] * R[0] + v[1] * R[1] + v[2] * R[2]; if (far < 9 || far > FLY.reach) continue; const off = D => { const k = v[0] * D[0] + v[1] * D[1] + v[2] * D[2]; return Math.hypot(v[0] - D[0] * k, v[1] - D[1] * k, v[2] - D[2] * k); }, cone = (3.4 + far * 0.062) * (this.assist ?? 1) + f.r, q = Math.min(off(R), off(N) * 1.15) / cone + far * 0.0012; if (q < top && !this.hidden(p, f) && !this.blocked(A, W)) { top = q; best = f; } } return best;
  }
  hidden(p, f) { for (const o of this.around(p.s + 3, f.s - 3)) { if (o.kind === 'beam' || o.kind === 'traffic' || o.kind === 'fence') continue; const k = (o.s - p.s) / (f.s - p.s), u = p.u + (f.u - p.u) * k, y = p.y + (f.y - p.y) * k; for (const b of solids(o, this.clock, this.route.half(o.s))) if (u > b[0] && u < b[1] && y > b[2] && y < b[3]) return true; } return false; }
  fire(p, input) {
    this.lock = this.arriving ? null : this.sight(p); if (p.fireT > 0) p.fireT--; if (!input.fire || p.fireT || this.arriving) return; p.fireT = FLY.fire; p.side = -p.side; this.shoot(p.s + 2, p.u + p.side * 1.15, p.y + 0.45, this.lock); this.emit('laser', p, { side: p.side });
  }

  /** One shot, dead straight: at the drone f, where it will be when the shot gets there, or along the line of the sights. */
  shoot(s, u, y, f, o = {}) {
    const A = this.point(s, u, y); let B = this.aimPoint(FLY.aimAt), T = 0; if (f) for (let i = 0; i < 4; i++) { B = this.point(f.s + (f.d === null ? 0 : this.p.v / 60) * T, f.u + (f.goU ?? 0) * T, f.y + (f.goY ?? 0) * T); T = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) / FLY.shot; }
    const d = [B.x - A.x, B.y - A.y, B.z - A.z], l = Math.hypot(...d) || 1, k = FLY.shot / l; this.shots.push(this.straight({ s, t: 0, VS: 0, ...o }, A, d[0] * k, d[1] * k, d[2] * k));
  }
  spawn(p) { while (this.queue.length && this.queue[0].at <= p.s) this.wave(this.queue.shift()); }
  /** A wave: { at, type, n, ... } with u and y as numbers or as functions of the drone's number. */
  wave({ at, type = 'scout', n = 1, u = 0, y = 12, s = null, ds = 0, ...o }) { const id = this.waves.size + 1, W = { left: n, all: n, s: at, type }; this.waves.set(id, W); const val = (v, i) => typeof v === 'function' ? v(i, n) : v; for (let i = 0; i < n; i++) this.foes.push(new Drone(this, type, { ...o, wave: id, i, n, u: val(u, i), y: val(y, i), ...(s !== null ? { s: val(s, i) + ds * i, d: null } : { d: 160 }) })); }
  hit(f, n, by) {
    if (f.gone) return; f.hp -= n; f.flash = 5; if (f.hp > 0) { this.emit('hit', f); return; } f.gone = true; this.addScore(f.pts, f); this.emit('boom', f, { big: f.type === 'hauler' });
    if (f.type === 'lock') { const o = this.obstacles.find(q => q.id === f.opens); if (o && !this.foes.some(q => q.type === 'lock' && q.opens === f.opens && !q.gone)) { o.open = true; this.emit('open', o, { u: 0, y: 12 }); } }
    const W = this.waves.get(f.wave); if (W && --W.left === 0 && W.all > 2) { this.addScore(500, { s: f.s, u: f.u, y: f.y + 3 }); this.emit('clear', f); if (f.drop) this.items.splice(this.items.findIndex(q => q.s > f.s) >>> 0, 0, { kind: 'bolt', s: f.s + 30, u: clamp(f.u, -14, 14), y: clamp(f.y, 4, 30) }); }
    if (f.type === 'hauler') { this.shake(6); const a = this.items.findIndex(q => q.s > f.s + 40); this.items.splice(a < 0 ? this.items.length : a, 0, { kind: 'bolt', s: f.s + 40, u: clamp(f.u, -14, 14), y: clamp(f.y, 4, 30) }); }
  }
  others() {
    const p = this.p, P = this.point(p.s, p.u, p.y), thin = o => o.kind === 'beam' || o.kind === 'traffic' || o.kind === 'fence', walls = (q, a, b) => { for (const o of this.around(Math.min(a, b) - 0.5, Math.max(a, b) + 0.5)) if (!thin(o) && Math.abs(q.u) < this.route.half(o.s) && solids(o, this.clock, this.route.half(o.s)).some(c => q.u > c[0] && q.u < c[1] && q.y > c[2] && q.y < c[3])) return true; return this.house(q.X, q.Y, q.Z, q.s, q.u); };
    for (const f of this.foes) { const u = f.u, y = f.y; f.step(this); f.goU = clamp(f.u - u, -0.8, 0.8); f.goY = clamp(f.y - y, -0.8, 0.8); if (f.gone || p.dead) continue; const ds = Math.abs(f.s - p.s); if (ds < f.r + 0.9 && Math.hypot(f.u - p.u, (f.y - p.y) * 1.1) < f.r * 0.62 + 1.1) { if (f.type === 'mine' || f.type === 'scout' || f.type === 'dart') { f.gone = true; this.emit('boom', f, {}); } if (!p.rollT || f.type === 'mine') this.hurt(p, 1, f.type); } }
    if (this.shots.length) for (const f of this.foes) f.at = this.point(f.s, f.u, f.y);
    for (const q of this.shots) {
      const x = q.X, y = q.Y, z = q.Z, s0 = q.s; q.t++; q.X += q.VX; q.Y += q.VY; q.Z += q.VZ; this.locate(q); if (q.t * FLY.shot > FLY.reach) { q.gone = true; continue; }
      // the nearest it comes to each drone on this stretch
      for (const f of this.foes) { if (f.gone) continue; const a = f.at, k = clamp(((a.x - x) * q.VX + (a.y - y) * q.VY + (a.z - z) * q.VZ) / FLY.shot ** 2, 0, 1); if (Math.hypot(x + q.VX * k - a.x, y + q.VY * k - a.y, z + q.VZ * k - a.z) < f.r + 1.0) { q.gone = true; Object.assign(q, { X: x + q.VX * k, Y: y + q.VY * k, Z: z + q.VZ * k }); this.emit('lhit', q); this.hit(f, q.back ? 3 : 1, q); break; } } if (q.gone) continue;
      if (walls(q, s0, q.s)) { q.gone = true; Object.assign(q, { X: x, Y: Math.max(0.3, y), Z: z }); this.emit('lhit', q, { wall: true }); }
    }
    for (const q of this.eshots) {
      q.t++; const s0 = q.s; q.X += q.VX; q.Y += q.VY; q.Z += q.VZ; this.locate(q); const dx = q.X - P.x, dy = q.Y - P.y, dz = q.Z - P.z, d = Math.hypot(dx, dy, dz); if (q.s < p.s - 14 || q.t > 400 || d > 260) { q.gone = true; continue; }
      if (q.t > 3 && walls(q, s0, q.s)) { q.gone = true; this.emit('fizz', q); } q.vs -= p.v / 60; if (q.gone || p.dead) continue;
      if (p.rollT && d < 5.4) { q.gone = true; const f = this.foes.filter(e => !e.gone && e.s > p.s + 10 && e.type !== 'mine').sort((a, b) => Math.hypot(a.u - p.u, a.y - p.y) - Math.hypot(b.u - p.u, b.y - p.y))[0] ?? null; this.shoot(p.s + 2, q.u, q.y, f, { back: true }); this.addScore(50, q); this.emit('throw', q); continue; }
      if (d < q.r + 1.15 && this.hurt(p, 1, 'shot')) q.gone = true;
    }
    for (const k of ['foes', 'shots', 'eshots']) if (this[k].some(q => q.gone)) this[k] = this[k].filter(q => !q.gone);
  }
  win() { this.won = 1; this.emit('win', this.p); }
}
