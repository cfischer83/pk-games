// Level 6: how Flash gets into his armor at the start, and how he leaves the ground at the end of the run. Nobody has the controls meanwhile.
export const SUIT = { wait: 184, on: 69 };      // steps he stands there first, and how long the armor takes (the kit's clip)
/** Puts the armor on. World.step runs it while it lasts. */
export class SuitUp {
  constructor() { this.t = 0; this.done = false; }
  /** 0 to 1: how much of the light round him shows. */
  get glow() { const t = this.t - SUIT.wait; return t < 0 ? 0 : t < SUIT.on ? Math.min(1, t / 14) : Math.max(0, 1 - (t - SUIT.on) / 26); }
  get close() { return Math.max(0, Math.min(1, (this.t - SUIT.wait + 44) / 42)) * Math.max(0, Math.min(1, (SUIT.wait + SUIT.on + 44 - this.t) / 30)); }      // how close the picture is
  step(w) { const p = w.player; this.t++; p.gs = 0; if (this.t === SUIT.wait) w.emit('suitup', p); if (this.t === SUIT.wait + SUIT.on) { p.suit = true; w.emit('suited', p); w.shake(3); } if (this.t > SUIT.wait + SUIT.on + 34) this.done = true; }
  pose(p) { const t = this.t - SUIT.wait; return t < 0 ? { n: 'flash.idle', t: this.t * 0.104 } : t < SUIT.on ? { n: 'flash.armor_on', time: t } : { n: 'flash.a_idle', t: (t - SUIT.on) * 0.104 }; }
}
/** On the last roof: wings out, off the ground, and away. */
export class Takeoff {
  constructor(w, pad) { Object.assign(this, { x: pad.x, t: 0, n: 0, phase: 'walk', actors: [], flash: { n: 'flash.a_run', t: 0 }, flying: true, done: false }); const p = w.player; p.frozen = true; p.ball = false; p.wings = false; this.floor = p.y; w.pshots.length = 0; w.eshots.length = 0; for (const e of w.enemies) if (w.active(e, 60)) { e.dead = true; w.emit('gnat', e); } }
  go(ph) { this.phase = ph; this.n = 0; }
  act(n) { if (this.flash.n !== n) this.flash = { n, t: 0 }; }
  step(w) {
    const p = w.player; this.t++; this.n++; this.flash.t++; p.angle = 0; p.face = 1; p.ground = this.phase === 'walk' || this.phase === 'wings';
    switch (this.phase) {
      case 'walk': { const d = this.x - p.x, v = Math.max(1.1, Math.min(Math.abs(d) * 0.09, 7)); p.gs = v; if (Math.abs(d) < 2) { p.x = this.x; p.gs = 0; this.act('flash.a_idle'); if (this.n > 20) { this.go('wings'); this.act('flash.wings_out'); w.emit('wingsout', p); } } else { this.act(v > 2.4 ? 'flash.a_run' : 'flash.a_walk'); this.flash.t += v > 2.4 ? v * 0.05 : v - 1; p.x += Math.sign(d) * v; p.y = (w.terrain.floorBelow(p.x, p.y - 30)?.y ?? this.floor + p.h) - p.h; this.floor = p.y; this.n = Math.min(this.n, 12); } break; }
      case 'wings': if (this.n > 74) { this.go('lift'); this.act('flash.lift'); w.emit('liftoff', p); w.shake(3); } break;
      case 'lift': p.y = this.floor - 34 * (1 - Math.cos(Math.min(1, this.n / 46) * Math.PI)) / 2; if (this.n > 30) this.act('flash.hover_armored'); if (this.n > 74) { this.go('away'); this.act('flash.a_climb'); this.v = -1.6; w.emit('away', p); w.shake(5); } break;
      case 'away': this.v = Math.min(19, this.v + (this.n < 9 ? 0 : 0.62)); p.x += this.v; p.y -= Math.max(0, this.v) * 0.42; p.vx = this.v; if (this.n > 48 && !this.done) { this.done = true; w.emit('fly', p); } break;
    }
  }
}
