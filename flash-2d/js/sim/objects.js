// Things in the level that are not enemies. Each has update(w) and touches Flash through touch(w, p).
const box = (p, x, y, hw, hh) => Math.abs(p.x - x) < hw + 8 && Math.abs(p.y - y) < hh + p.h - 2;

export class Thing { constructor(x, y, o = {}) { Object.assign(this, { x, y, o, t: 0, anim: '', animT: 0, gone: false }); } update() { this.t++; this.animT++; } touch() {} }

export class Bolt extends Thing {
  constructor(x, y, o) { super(x, y - (o.up ?? 0), o); this.anim = 'bolt.spin'; this.y0 = this.y; }
  update(w) { super.update(); this.y = this.y0 + Math.sin(this.t * 0.07) * 2.5; if (this.o.drop) { this.o.drop--; if (!this.o.drop) this.gone = true; } }
  touch(w, p) { if (box(p, this.x, this.y, 11, 13)) { this.gone = true; if (p.bolts < 3) p.bolts++; w.addScore(p.bolts < 3 ? 100 : 500, this); w.emit('bolt', this); } }
}
export class Spring extends Thing {
  constructor(x, y, o) { super(x, y, o); this.power = o.power ?? 10; this.vx = o.vx ?? null; this.hot = 0; }
  update() { super.update(); if (this.hot) this.hot--; this.anim = this.hot ? 'spring.fire' : 'spring.idle'; }
  touch(w, p) {
    if (this.hot > 6 || Math.abs(p.x - this.x) > 20 || p.y + p.h < this.y - 18 || p.y > this.y || (!p.ground && p.vy < -0.5)) return;
    p.y = this.y - 18 - 20; p.launch(this.vx ?? (p.ground ? p.gs : p.vx) * 0.6, -this.power); this.hot = 20; this.animT = 0; w.emit('spring', this);
  }
}
export class Booster extends Thing {
  constructor(x, y, o) { super(x, y, o); this.power = o.power ?? 11; this.dir = o.dir ?? 1; this.anim = 'booster.on'; this.cd = 0; const r = o.run; this.angle = 0; if (r) { const a = r.yAt(x - 8), b = r.yAt(x + 8); if (a != null && b != null) this.angle = Math.atan2(b - a, 16); } }
  update() { super.update(); if (this.cd) this.cd--; }
  touch(w, p) {
    if (!p.ground || !p.run || p.charging) return;
    if (this.o.on) { if (p.run === this.o.run && Math.abs(p.s - this.o.s) < 34 && p.gs * this.dir > -3) this.fire(w, p); return; }
    if (Math.abs(p.y + p.h - this.y) > 26) return;
    const L = p.run.loopAt(p.s), dx = p.x - this.x;
    if (L ? !(dx > 0 && dx < 74 && p.s - L.s0 < 48 && Math.abs(p.gs) < 4 && p.held.right) : Math.abs(dx) > 28) return;   // also catches someone stalled in the mouth of a loop
    this.fire(w, p);
  }
  fire(w, p) { if (p.gs * this.dir < this.power) p.gs = this.power * this.dir; p.face = this.dir; p.lock = 12; p.crouch = false; if (!this.cd) w.emit('boost', this); this.cd = 30; }
}
export class Spikes extends Thing {
  constructor(x, y, o) { super(x, y, o); this.n = o.n ?? 1; this.anim = 'spikes.up'; this.w = 32 * this.n; }
  touch(w, p) { if (Math.abs(p.x - this.x) < this.w / 2 - 2 + 5 && p.y + p.h > this.y - 13 && p.y - p.h < this.y) p.hurt(w, this.x); }
}
/** Red laser fence that switches on and off. y is the floor; h its height. */
export class Gate extends Thing {
  constructor(x, y, o) { super(x, y, o); this.h = o.h ?? 90; this.on = true; this.period = o.period ?? 150; this.duty = o.duty ?? 0.55; this.ph = Math.floor((o.phase ?? 0) * this.period); }
  update(w) { super.update(); const c = (this.t + this.ph) % this.period, on = c < this.period * this.duty; this.warn = !on && c > this.period - 22; if (on !== this.on) { this.on = on; w.emit(on ? 'gateon' : 'gateoff', this); } }
  touch(w, p) { if (this.on && Math.abs(p.x - this.x) < 11 && p.y + p.h > this.y - this.h && p.y - p.h < this.y) p.hurt(w, this.x); }
}
export class Beacon extends Thing {
  constructor(x, y, o) { super(x, y, o); this.id = o.id; this.lit = false; this.anim = 'beacon.off'; }
  update() { super.update(); if (this.lit && this.animT > 24) this.anim = 'beacon.lit'; }
  touch(w, p) { if (!this.lit && Math.abs(p.x - this.x) < 34 && p.y < this.y + 10 && p.y > this.y - (this.o.over ?? 260)) { this.light(); w.reach(this); } }   // jumping over it counts; `over`: how high
  light(quiet) { this.lit = true; this.anim = quiet ? 'beacon.lit' : 'beacon.raise'; this.animT = 0; }
}
export class Platform extends Thing {
  constructor(x, y, o) { super(x, y, o); this.x0 = x; this.y0 = y; this.w = 72; this.anim = 'platform.move'; this.dx = this.dy = 0; }
  update(w) {
    super.update(); const a = 2 * Math.PI * (w.clock / (this.o.period ?? 240) + (this.o.phase ?? 0)), x = this.x0 + Math.sin(a) * (this.o.ax ?? 0), y = this.y0 + Math.sin(a) * (this.o.ay ?? 0);
    this.dx = x - this.x; this.dy = y - this.y; this.x = x; this.y = y;
  }
}
export class Crumble extends Thing {
  constructor(x, y, o) { super(x, y, o); this.y0 = y; this.w = 64; this.anim = 'platform.crumble'; this.shakeT = 0; this.dx = this.dy = 0; }
  step(w) { if (!this.shakeT) { this.shakeT = 1; w.emit('crack', this); } }
  update(w) {
    super.update(); this.dy = 0;
    if (this.shakeT && !this.gone && ++this.shakeT > 34) { this.gone = true; this.back = 210; w.emit('crumble', this); }
    if (this.gone && --this.back <= 0) { this.gone = false; this.shakeT = 0; }
  }
}
export class Crate extends Thing {
  constructor(x, y, o) { super(x, y - 28, o); this.w = 28; this.hh = 28; this.box = true; this.anim = 'crate'; this.dx = this.dy = 0; }
  smash(w) { if (this.gone) return; this.gone = true; this.broken = true; w.emit('smash', { x: this.x, y: this.y + 14 }); w.addScore(10, this); if (this.o.bolt) w.objs.push(new Bolt(this.x, this.y + 8, {})); }
}
/** A sheet of glass or a thin wall across the road. Any real speed goes straight through it. */
export class Pane extends Thing {
  constructor(x, y, o) { super(x, y - (o.h ?? 96), o); this.w = 12; this.hh = o.h ?? 96; this.box = this.pane = true; this.kind = o.kind ?? 'glass'; this.dx = this.dy = 0; this.anim = 'pane'; }
  smash(w, p) { if (this.gone) return; this.gone = this.broken = true; this.dir = (p?.gs || p?.vx || 1) < 0 ? -1 : 1; w.emit('shatter', { x: this.x, y: this.y + this.hh / 2 }, { h: this.hh, dir: this.dir, kind: this.kind }); w.shake(2.5); w.addScore(10, this); }
}
/** A bed of flames on the ground: nothing puts it out, so it has to be jumped. o.wide: twice the width. */
export class Flame extends Thing {
  constructor(x, y, o) { super(x, y, o); this.w = o.wide ? 72 : 36; this.anim = o.wide ? 'flame_wide' : 'flame'; this.fire = true; }
  touch(w, p) { if (Math.abs(p.x - this.x) < this.w / 2 + 1 && p.y + p.h > this.y - 17 && p.y - p.h < this.y) p.hurt(w, this.x); }
}
/** A crack in the rock that spits sparks, then throws up a column of flame. */
export class Vent extends Thing {
  constructor(x, y, o) { super(x, y, o); this.h = o.h ?? 96; this.period = o.period ?? 170; this.on = false; this.fire = true; this.ph = Math.floor((o.phase ?? 0) * this.period); this.anim = 'vent.idle'; }
  update(w) {
    super.update(); const c = (w.clock + this.ph) % this.period, on = c > this.period - 62, warn = c > this.period - 104; this.lit = on ? Math.min(1, (c - this.period + 62) / 6) : 0; const a = on ? 'vent.fire' : warn ? 'vent.warn' : 'vent.idle'; this.warn = warn;
    if (a !== this.anim) { this.anim = a; this.animT = 0; if (on) w.emit('vent', this); else if (warn) w.emit('sizzle', this); } this.on = on;
  }
  touch(w, p) { if (this.on && this.lit > 0.6 && Math.abs(p.x - this.x) < 17 && p.y + p.h > this.y - this.h && p.y - p.h < this.y) p.hurt(w, this.x); }
}
/** Loose rock: a trickle of pebbles, then a boulder drops from h above the floor at y and breaks up. */
export class Rocks extends Thing {
  constructor(x, y, o) { super(x, y, o); this.h = o.h ?? 210; this.period = o.period ?? 150; this.t = Math.floor((o.phase ?? 0) * this.period); this.r = 12; this.rock = null; }
  update(w) {
    super.update(); const c = this.t % this.period, k = this.rock; this.warn = c > this.period - 46; if (this.warn && c % 9 === 0) w.emit('pebble', { x: this.x + (w.rand() - 0.5) * 16, y: this.y - this.h });
    if (c === 0) { this.rock = { y: this.y - this.h, v: 1, a: 0 }; w.emit('rockfall', { x: this.x, y: this.y - this.h + 60 }); }
    if (k) { k.v = Math.min(8, k.v + 0.17); k.y += k.v; k.a += 0.09; if (k.y > this.y - this.r) { this.rock = null; w.emit('rockhit', { x: this.x, y: this.y - 8 }); if (Math.abs(w.player.x - this.x) < 260) w.shake(2.5); } }
  }
  touch(w, p) { const k = this.rock; if (!k || !box(p, this.x, k.y, this.r - 1, this.r)) return; if (!this.o.hot && (p.over > 0 || p.ball && p.ground && Math.abs(p.gs) > 6)) { this.rock = null; w.emit('rockhit', { x: this.x, y: k.y }); w.addScore(100, this); } else p.hurt(w, this.x); }
}
/** The end of a level without a boss. */
export class Goal extends Thing {
  constructor(x, y, o) { super(x, y, o); this.anim = 'goal'; }
  update(w) { super.update(); const p = w.player; if (this.hit && p.ground) p.gs *= p.x > this.x + 70 ? 0.86 : 0.95; }
  touch(w, p) { if (!this.hit && p.x > this.x - 14 && !w.won) { this.hit = true; this.anim = 'goal.win'; this.animT = 0; w.win(); } }
}
export const OBJECTS = { bolt: Bolt, spring: Spring, booster: Booster, spikes: Spikes, gate: Gate, beacon: Beacon, rocks: Rocks, flame: Flame, vent: Vent, goal: Goal };
export const SOLIDS = { platform: Platform, crumble: Crumble, crate: Crate, pane: Pane };
