// Level 5: what moves in Cosmic City while it still stands. The swarm, the traffic, steps of light, light hoops, the tram and its red locks.
import { Enemy } from './enemies.js';
import { Thing } from './objects.js';
import { P } from './player.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mod = (a, n) => ((a % n) + n) % n;
/** Swarm drones attacking at once, and steps between one attack and the next. */
const TURNS = { easy: [1, 64], normal: [2, 40], hard: [3, 26] };

/** Swarm drone. It circles above Flash with the others; now and then one stops, its eye goes red, and it darts at where he is.
 *  Only while it darts can it hurt him, so the eye tells everything. o.live: charged, never safe to touch, only the laser gets rid of it.
 *  o.still: hangs in formation, eye red.   o.vx: flies straight past at that speed (the tram's waves). */
export class Gnat extends Enemy {
  constructor(x, y, o) {
    super(x, y, o, 8, 7, 1, 50); this.live = !!o.live; this.slot = o.slot ?? 0; this.state = o.vx ? 'fly' : o.still ? 'still' : 'idle'; this.st = 0; this.cool = 50 + this.slot * 34; this.vx = o.vx ?? 0; this.rot = 0; this.pale = false;
  }
  get meek() { return !this.live && this.state !== 'dart' && this.state !== 'fly' && this.state !== 'still'; }
  guard() { return this.live ? 'zap' : 'open'; }
  damage(w, n) { if (this.dead) return; this.dead = true; w.addScore(this.score * Math.min(8, 1 + w.player.combo++), this); w.emit('gnat', this, { live: this.live }); }
  go(s) { this.state = s; this.st = 0; }
  think(w) {
    const p = w.player, dx = p.x - this.x, dy = p.y - this.y, far = Math.hypot(dx, dy), [turns, rest] = TURNS[w.swarm] ?? TURNS.normal; this.st++; this.rot = 0;
    switch (this.state) {
      case 'idle': this.x += (this.x0 + Math.sin(this.t * 0.031 + this.slot) * 7 - this.x) * 0.1; this.y += (this.y0 + Math.sin(this.t * 0.053 + this.slot * 2) * 5 - this.y) * 0.1; this.face = dx < 0 ? -1 : 1;
        if (Math.abs(dx) < (this.o.wake ?? 220) && Math.abs(dy) < 190 && !p.dead) { this.go('orbit'); if (!this.slot) w.emit('buzz', this); } break;
      case 'orbit': {
        const n = this.o.n ?? 1, a = this.slot * TAU / n + this.t * 0.021, r = 58 + (this.slot % 3) * 13; this.chase(p.x + Math.cos(a) * r, p.y - 50 + Math.sin(a) * 24, 4.3); this.face = dx < 0 ? -1 : 1; if (this.cool > 0) this.cool--;
        if (far > (this.o.leash ?? 400) || p.dead) { this.go('home'); break; }
        if (!this.cool && far < 165 && !p.ride && p.invuln < 20 && w.clock >= (w.nextDart ?? 0) && w.enemies.filter(e => !e.dead && (e.state === 'warn' || e.state === 'dart') && e.type === 'gnat').length < turns) { this.go('warn'); w.nextDart = w.clock + rest; w.emit('gnatwarn', this); } break; }
      case 'warn': this.vx *= 0.86; this.vy *= 0.86; this.x += this.vx - (dx < 0 ? -1 : 1) * 0.35; this.y += this.vy - 0.25; this.face = dx < 0 ? -1 : 1;
        if (this.st > w.d.tell + 6) { const v = 4.9 * w.d.shot; this.vx = dx / (far || 1) * v; this.vy = dy / (far || 1) * v; this.go('dart'); w.emit('gnatdart', this); } break;
      case 'dart': this.x += this.vx; this.y += this.vy; this.face = this.vx < 0 ? -1 : 1; this.rot = Math.atan2(this.vy, Math.abs(this.vx)) * this.face; if (this.st > 40 || w.solidAt(this.x, this.y + 5)) { this.go('orbit'); this.cool = 110 + Math.floor(w.rand() * 70); this.vx *= 0.4; this.vy = -1.6; } break;
      case 'home': this.chase(this.x0, this.y0, 3.2); if (Math.hypot(this.x - this.x0, this.y - this.y0) < 16) this.go('idle'); else if (far < 170 && !p.dead) this.go('orbit'); break;
      case 'still': this.x = this.x0 + Math.sin(this.t * 0.04 + this.slot) * (this.o.ax ?? 3); this.y = this.y0 + Math.sin(this.t * 0.06 + this.slot * 1.3) * (this.o.bob ?? 3); break;
      case 'fly': this.x += this.vx; this.y = this.y0 + Math.sin(this.st * 0.052 + (this.o.ph ?? 0)) * (this.o.bob ?? 3); this.face = this.vx < 0 ? -1 : 1; if (this.st > 60 && (this.x < w.cam.x - 70 || this.x > w.cam.x + w.viewW + 70)) this.dead = true; break;
    }
    this.play(this.live ? 'gnat.live' : this.state === 'warn' || this.state === 'still' ? 'gnat.warn' : this.state === 'dart' || this.state === 'fly' ? 'gnat.dart' : 'gnat.fly');
  }
  chase(x, y, max) { const ax = clamp((x - this.x) * 0.012, -0.34, 0.34), ay = clamp((y - this.y) * 0.014, -0.34, 0.34); this.vx = clamp((this.vx + ax) * 0.94, -max, max); this.vy = clamp((this.vy + ay) * 0.92, -max, max); this.x += this.vx; this.y += this.vy; }
}

/** One of the flying cars of a lane. They follow each other round for ever; the roof can be stood on, from above only.
 *  x: where the lane begins, o.span: its length, o.v: speed (negative: to the left), o.ph: how far along this one starts. */
export class Car extends Thing {
  constructor(x, y, o) { super(x, y, o); Object.assign(this, { x0: x, y0: y, w: 76, lane: true, dx: 0, dy: 0, sink: 0, off: false, anim: 'car.' + 'abc'[(o.no ?? 0) % 3], face: o.v < 0 ? -1 : 1 }); this.x = this.place(0); }
  place(clock) { return this.x0 + mod(this.o.v * clock + this.o.ph, this.o.span); }
  update(w) { super.update(); const x = this.place(w.clock), jump = Math.abs(x - this.x) > 40, u = x - this.x0; this.dx = jump ? 0 : x - this.x; this.x = x; this.off = jump || u < 46 || u > this.o.span - 46; this.sink += ((w.player.plat === this ? 5 : 0) - this.sink) * 0.14; const y = this.y0 + this.sink + Math.sin(w.clock * 0.045 + this.o.ph) * 1.4; this.dy = y - this.y; this.y = y; }
}

/** A step made of light: there for a while, flickers, gone, and back again. All of them keep the same clock; o.phase 0 or 0.5 makes two groups that take turns. */
export class Holo extends Thing {
  constructor(x, y, o) { super(x, y, o); Object.assign(this, { w: 72, dx: 0, dy: 0, period: o.period ?? 220, duty: o.duty ?? 0.64, off: false, anim: 'holo.on' }); }
  update(w) {
    super.update(); const c = mod(w.clock + (this.o.phase ?? 0) * this.period, this.period), n = this.duty * this.period, was = this.off; this.off = c >= n; const a = this.off ? 'holo.off' : c > n - 40 ? 'holo.warn' : c < 13 ? 'holo.form' : 'holo.on';
    if (a !== this.anim) { this.anim = a; this.animT = 0; } if (was !== this.off && w.active(this, 0)) w.emit(this.off ? 'holooff' : 'holoon', this);
  }
}

/** Awning: whoever drops onto it is thrown up again and keeps going. */
export class Awning extends Thing {
  constructor(x, y, o) { super(x, y, o); this.power = o.power ?? 8.4; this.w = 76; this.anim = 'awning'; this.hot = 0; }
  update() { super.update(); if (this.hot && !--this.hot) this.anim = 'awning'; }
  touch(w, p) {
    const foot = p.y + p.h; if (this.hot > 14 || p.ground || p.vy < 0.3 || Math.abs(p.x - this.x) > this.w / 2 + 5 || foot < this.y - 3 || foot - p.vy > this.y + 9) return;
    p.y = this.y - 21; p.launch(this.o.vx !== undefined ? Math.max(this.o.vx, Math.min(7, p.vx)) : p.vx, -this.power); p.setBall(true); if (this.o.lock) p.airLock = this.o.lock; this.hot = 22; this.anim = 'awning.bounce'; this.animT = 0; w.emit('awning', this);
  }
}

/** A hoop of light: flying through it carries Flash on to the next one (o.dx, o.dy away, in o.time steps), whatever keys are held. */
export class Hoop extends Thing {
  constructor(x, y, o) { super(x, y, o); this.cd = 0; const t = o.time ?? 40; this.vx = (o.dx ?? 300) / t; this.vy = ((o.dy ?? 0) - P.grav * t * (t + 1) / 2) / t; this.anim = 'hoop.back'; }
  update() { super.update(); if (this.cd) this.cd--; }
  touch(w, p) {
    if (this.cd || Math.abs(p.x - this.x) > 20 || Math.abs(p.y - this.y) > 44) return;
    p.x = this.x; p.y = this.y; p.launch(this.vx, this.vy); p.ball = true; p.airLock = (this.o.time ?? 40) + 2; p.hoop = true; p.over = Math.max(p.over, p.airLock + 16); this.cd = 60; w.emit('hoop', this);
  }
}

/** A red lock. Only a shot opens it. */
export class Lock extends Thing {
  constructor(x, y, o) { super(x, y, o); this.id = o.id; this.y0 = y; this.r = o.r ?? 11; this.mark = true; this.hit = false; this.anim = 'lock.on'; this.cd = 0; }
  update(w) { super.update(); if (this.cd) this.cd--; if (this.hit) { if (this.animT > 22) this.anim = 'lock.done'; if (this.leave && !--this.leave) this.gone = true; } else if (this.o.ay) this.y = this.y0 + Math.sin(w.clock * Math.PI * 2 / (this.o.period ?? 200)) * this.o.ay; }
  shot(w) { this.hit = true; this.mark = false; this.anim = 'lock.hit'; this.animT = 0; w.opened++; w.addScore(100, this); w.emit('lockhit', this); }
  /** Spinning into it does nothing but ring: a sign that something else is needed. */
  touch(w, p) { if (this.hit || this.cd || !p.attacking || Math.abs(p.x - this.x) > 20 || Math.abs(p.y - this.y) > 26) return; this.cd = 50; this.rung = true; w.emit('clang', this); }
}

/** A wall of energy across the way until every lock in o.locks has been shot. y: the floor, o.h: its height.
 *  Whoever stands in front of it for three and a half seconds without getting on is told what to do (w.ask). */
export class Barrier extends Thing {
  constructor(x, y, o) { super(x, y - (o.h ?? 150), o); Object.assign(this, { w: 14, hh: o.h ?? 150, box: true, wall: true, dx: 0, dy: 0, open: 0, wait: 0, left: o.locks.length, id: o.id, anim: 'barrier.beam' }); }
  update(w) {
    super.update(); if (this.open) { if (++this.open > 18) this.gone = true; return; }
    const mine = w.objs.filter(q => q.mark !== undefined && this.o.locks.includes(q.id)), left = mine.filter(q => !q.hit); if (left.length < this.left) { this.left = left.length; this.wait = 0; }
    if (!left.length) { this.open = 1; this.box = false; for (const q of mine) q.leave = 34; w.emit('barrier', this); if (w.ask?.by === this.id) w.ask = null; return; }
    const p = w.player, hot = w.enemies.some(e => !e.dead && e.live && e.x > p.x && e.x < this.x && e.x - p.x < 260 && Math.abs(e.y - p.y) < 90), near = this.x - p.x > 0 && this.x - p.x < (hot ? 460 : 300) && Math.abs(p.y - this.y - this.hh) < 170 && !w.solids.some(s => s.type === 'barrier' && s.x > p.x && s.x < this.x && !s.open && !s.gone); if (near) this.wait += left.some(q => q.rung) ? 2 : 1; else this.wait = Math.max(0, this.wait - 2);
    if (near && this.wait > 210) w.ask = { by: this.id, how: hot ? 'charged' : left[0].o.how ?? 'stand', t: w.clock }; else if (w.ask?.by === this.id) w.ask = null;
  }
}

const ALERT = 44;
/** The tram: waits for Flash on its roof, then drives to o.to. It stops in front of every barrier in o.stops until that is open.
 *  o.waves: [{ at: how far it has come, y: heights above the roof, dir: side they come from, live, v, gap }], o.guard: what keeps coming while it stands. */
export class Tram extends Thing {
  constructor(x, y, o) { super(x, y, o); Object.assign(this, { w: 320, x0: x, dx: 0, dy: 0, v: 0, state: 'wait', st: 0, k: 0, wave: 0, anim: 'tram', held: 0, due: [] }); }
  update(w) {
    super.update(); const p = w.player, x = this.x; this.st++; for (const q of this.due) if (--q.t <= 0) this.spawn(w, q); if (this.due.some(q => q.t <= 0)) this.due = this.due.filter(q => q.t > 0);
    if (this.state === 'wait') { if (p.plat !== this || p.x < this.x - 110) this.st = 0; else if (this.st > 16) { this.state = 'go'; this.st = 0; w.emit('tramgo', this); } }
    else if (this.state === 'go') {
      const bar = (this.o.stops ?? []).map(id => w.solids.find(s => s.id === id && !s.gone && !s.open)).find(Boolean), end = bar ? bar.x - this.w / 2 - 26 : this.o.to, left = end - this.x, want = left < 1 ? 0 : Math.min(this.o.v ?? 2.2, 0.3 + Math.sqrt(2 * 0.034 * left));
      this.v += clamp(want - this.v, -0.06, 0.026); this.x = Math.min(end, this.x + this.v); if (left < 1) this.v = 0;
      if (bar && left < 2) { if (this.held++ % (this.o.every ?? 230) === 40) this.send(w, (this.o.guard ?? [])[this.k++ % (this.o.guard ?? []).length]); } else this.held = 0;
      const W = this.o.waves ?? []; while (this.wave < W.length && this.x - this.x0 > W[this.wave].at) this.send(w, W[this.wave++]);
      if (!bar && this.x >= this.o.to - 0.5) { this.state = 'done'; this.v = 0; w.lock = null; w.emit('tramstop', this); }
      else w.lock = { x: this.x - w.viewW / 2 + 34 + this.v * 12, y: this.y + 12, a: this.x - this.w / 2 + 12, b: this.x + this.w / 2 - 12 };
    }
    this.dx = this.x - x;
    // nobody jumps over it before it leaves or steps off its far side once it is there: below is only water
    const l = this.x - this.w / 2 + 12, r = this.x + this.w / 2 - 12, over = !p.dead && p.y < this.y + 40;
    if (over && this.state === 'wait' && p.x > r && p.x < r + 220) { p.x = r; w.stopSide(p, -1); } if (over && this.state === 'done' && p.x < l && p.x > l - 220) { p.x = l; w.stopSide(p, 1); }
    if (!p.dead && p.y > this.y + 130 && p.x > this.x0 - 200 && p.x < this.o.to + 200) p.die(w);
  }
  /** A wave is on its way: a marker at the edge of the picture shows where, well before the first drone gets there. */
  send(w, q) { if (!q) return; this.due.push({ ...q, dir: q.dir ?? 1, t: ALERT }); w.emit('wave', { x: this.x + (q.dir ?? 1) * w.viewW / 2, y: this.y - 40 }, { dir: q.dir ?? 1 }); }
  /** One drone for every height, one after the other, from the right (dir 1) or from behind (-1). */
  spawn(w, q) {
    const dir = q.dir, v = (q.v ?? 2.7) * w.d.shot;
    q.y.forEach((up, i) => { const g = new Gnat((dir > 0 ? w.cam.x + w.viewW + 30 : w.cam.x - 30) + dir * i * (q.gap ?? 74), this.y - up, { vx: this.v * 0.94 - dir * v, live: q.live ?? true, bob: q.bob ?? 3, ph: i * 0.8 }); g.type = 'gnat'; w.enemies.push(g); });
  }
}
export const CITY_ENEMIES = { gnat: Gnat }, CITY_OBJECTS = { awning: Awning, hoop: Hoop, lock: Lock }, CITY_SOLIDS = { car: Car, holo: Holo, tram: Tram, barrier: Barrier };
