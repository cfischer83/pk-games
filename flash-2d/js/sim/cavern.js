// What the Temporal Cavern has in store: poison, steam, loose stalactites, and ways across. Nobody lives down here.
import { Thing, Platform } from './objects.js';
const box = (p, x, y, hw, hh) => Math.abs(p.x - x) < hw + 7 && Math.abs(p.y - y) < hh + p.h - 3;

/** A puddle or lake of poison between x - w/2 and x + w/2; y is its surface. It throws Flash out towards the nearer bank. */
export class Poison extends Thing {
  constructor(x, y, o) { super(x, y, { ...o, over: true }); this.w = o.w; this.d = o.d ?? 44; this.anim = 'poison'; }
  touch(w, p) {
    if (Math.abs(p.x - this.x) > this.w / 2 + 2 || p.y + p.h < this.y + 3 || p.y - p.h > this.y + this.d) return;
    if (!this.in) { this.in = 1; w.emit('splash', { x: p.x, y: this.y }); } this.in = 8;
    const left = p.x < this.x; if (p.hurt(w, left ? p.x + 1 : p.x - 1) && !p.dead) { p.vy = -5.6; p.vx = left ? -2.6 : 2.6; p.canDouble = true; }
  }
  update(w) { super.update(); if (this.in) this.in--; }
}
/** A crack that spits, spits harder, then blows a jet of steam. dir: up (from the floor), down (from the roof), left or right (from a wall).
 *  It always gives notice for a second and a half, after a spell of quiet. */
const SPIT = 90, HARD = 38, QUIET = 40;
export class Steam extends Thing {
  constructor(x, y, o) { super(x, y, o); this.dir = o.dir ?? 'up'; this.h = 96; this.blow = o.blow ?? 66; this.period = Math.max(o.period ?? 210, this.blow + SPIT + QUIET); this.ph = Math.floor((o.phase ?? 0) * this.period); this.anim = 'steam.idle'; this.on = false; this.reach = 0; this.steam = true; }
  update(w) {
    super.update(); const c = (w.clock + this.ph) % this.period, on = c > this.period - this.blow, left = this.period - this.blow - c, warn = !on && left < SPIT;
    this.reach = on ? Math.min(1, (c - this.period + this.blow) / 8) * this.h : 0; this.warn = warn; const a = on ? 'steam.fire' : warn ? left < HARD ? 'steam.near' : 'steam.warn' : 'steam.idle';
    if (a !== this.anim) { this.anim = a; this.animT = 0; if (on) w.emit('steam', this); else if (warn) w.emit('hiss', this, { hard: a === 'steam.near' }); } this.on = on;
  }
  /** The part of the jet that burns, as x0, y0, x1, y1. */
  area() { const r = this.reach - 6, { x, y } = this; return this.dir === 'up' ? [x - 10, y - r, x + 10, y] : this.dir === 'down' ? [x - 10, y, x + 10, y + r] : this.dir === 'left' ? [x - r, y - 10, x, y + 10] : [x, y - 10, x + r, y + 10]; }
  touch(w, p) { if (!this.on || this.reach < 40) return; const [a, b, c, d] = this.area(); if (p.x + 7 > a && p.x - 7 < c && p.y + p.h - 2 > b && p.y - p.h + 4 < d) p.hurt(w, this.dir === 'left' || this.dir === 'right' ? (this.dir === 'left' ? p.x + 1 : p.x - 1) : this.x); }
}
/** A loose stalactite: it trembles when Flash comes near, then drops. y is where it hangs. */
export class Stalactite extends Thing {
  constructor(x, y, o) { super(x, y, o); this.big = !!o.big; this.len = this.big ? 56 : 37; this.hw = this.big ? 11 : 7; this.y0 = y; this.anim = this.big ? 'stal_big' : 'stal'; this.state = 'hang'; this.v = 0; this.lead = o.lead ?? 22; this.wait = o.wait ?? (this.big ? 34 : 28); this.jig = 0; }
  update(w) {
    super.update(); const p = w.player;
    if (this.state === 'hang') { this.floor ??= w.terrain.floorBelow(this.x, this.y + 20, 900)?.y ?? this.y + 400; if (p.dead || p.y < this.y || p.y > this.floor + 60) return; const ahead = (this.x - p.x) * Math.sign(p.vx || 1), r = 36 + Math.min(150, Math.abs(p.vx) * this.lead); if (ahead < r && ahead > -34 && Math.abs(this.x - p.x) < 200) { this.state = 'shake'; this.n = 0; w.emit('stalcrack', this); } }
    else if (this.state === 'shake') { this.jig = Math.sin(this.n * 1.9) * 1.6; if (this.n % 7 === 0) w.emit('grit', { x: this.x + (w.rand() - 0.5) * 14, y: this.y + 4 }); if (++this.n > this.wait) { this.state = 'fall'; this.jig = 0; this.v = 1; w.emit('stalfall', this); } }
    else if (this.state === 'fall') { this.v = Math.min(8, this.v + 0.27); this.y += this.v; if (this.y + this.len > this.floor + 3) { this.state = 'done'; w.emit('stalhit', { x: this.x, y: this.floor, src: this }); const at = Math.abs(p.x - this.x); if (at < 260) w.shake(this.big ? 4 : 2.2); } }
  }
  touch(w, p) { if (this.state === 'fall' && this.v > 1.4 && box(p, this.x, this.y + this.len * 0.5, this.hw, this.len * 0.5)) p.hurt(w, this.x); }
}
/** Blue crystals hanging in the air. Homing in on one, or spinning into it, breaks it and throws Flash up again. They grow back. */
export class Crystal extends Thing {
  constructor(x, y, o) { super(x, y, o); this.hw = this.hh = 13; this.anim = 'crystal'; this.off = 0; this.lure = true; }
  get dead() { return this.off > 0; }
  update() { super.update(); if (this.off > 0) this.off--; }
  touch(w, p) {
    if (this.off || !p.attacking || p.ground || Math.abs(p.x - this.x) > this.hw + 11 || Math.abs(p.y - this.y) > this.hh + p.h) return;
    const homed = p.dashT > 0; this.off = 170; w.emit('crystal', this); w.addScore(50, this); p.bounce(homed ? 6.3 : 5.8); if (homed) p.vx = Math.max(-5, Math.min(5, p.vx * 0.45));
  }
}
/** A slab of pumice that floats across a lake once he stands on it, and waits at whichever bank he is nearer. */
export class Raft extends Platform {
  constructor(x, y, o) { super(x, y, o); this.w = 100; this.anim = 'raft'; this.x1 = x + (o.to ?? 300); this.v = 0; this.aim = null; this.over = true; this.top = o.v ?? 1.25; }
  update(w) {
    this.t++; this.animT++; const p = w.player, lo = Math.min(this.x0, this.x1), hi = Math.max(this.x0, this.x1), on = p.plat === this, was = this.x, wy = this.y;
    if (on) { if (this.aim === null) this.aim = Math.abs(this.x - lo) < Math.abs(this.x - hi) ? hi : lo; this.idle = 0; }
    else { this.idle = (this.idle || 0) + 1; if (this.idle > 70) { this.aim = null; const near = Math.abs(p.x - lo) < Math.abs(p.x - hi) ? lo : hi; if (Math.abs(this.x - near) > 2) this.v += Math.sign(near - this.x) * 0.05; else { this.x = near; this.v = 0; } this.v = Math.max(-1.9, Math.min(1.9, this.v)); if (Math.abs(near - this.x) < 40) this.v = Math.max(-0.8, Math.min(0.8, this.v)); } }
    if (this.aim !== null) { const d = this.aim - this.x, want = Math.sign(d) * Math.min(this.top, Math.abs(d) * 0.06 + 0.1); this.v += Math.max(-0.03, Math.min(0.03, want - this.v)); if (Math.abs(d) < 0.6) { this.x = this.aim; this.v = 0; } }
    this.x = Math.max(lo, Math.min(hi, this.x + this.v)); this.sink = (this.sink || 0) + ((on ? 3 : 0) - (this.sink || 0)) * 0.08; this.y = this.y0 + Math.sin(this.t * 0.045) * 1.6 + this.sink; this.dx = this.x - was; this.dy = this.y - wy;
  }
}
/** A huge loose stalactite over a lake. It comes down as Flash gets near and stays standing in the poison, to be stepped on. `rest`: how high its top ends up. */
export class Pillar extends Thing {
  constructor(x, y, o) { super(x, y, o); this.w = 66; this.y0 = y; this.anim = 'pillar'; this.state = 'hang'; this.off = true; this.v = 0; this.dx = this.dy = 0; this.over = true; this.jig = 0; }
  update(w) {
    super.update(); this.dy = 0; const p = w.player;
    if (this.state === 'hang') { if (Math.abs(p.x - this.x) < (this.o.near ?? 190) && p.y > this.y0 && Math.abs(p.y - this.o.rest) < 260) { this.state = 'shake'; this.n = 0; w.emit('stalcrack', this); } }
    else if (this.state === 'shake') { this.jig = Math.sin(this.n * 1.7) * 2; if (this.n % 5 === 0) w.emit('grit', { x: this.x + (w.rand() - 0.5) * 50, y: this.y + 6 }); if (++this.n > 40) { this.state = 'fall'; this.jig = 0; w.emit('stalfall', this); } }
    else if (this.state === 'fall') { this.v = Math.min(9, this.v + 0.3); this.y += this.v; if (this.y >= this.o.rest) { this.y = this.o.rest; this.state = 'stand'; this.off = false; w.shake(6); w.emit('pillar', { x: this.x, y: this.o.rest + 26 }); } }
  }
}
export const CAVE_OBJECTS = { poison: Poison, steam: Steam, stal: Stalactite, crystal: Crystal };
export const CAVE_SOLIDS = { raft: Raft, pillar: Pillar };
