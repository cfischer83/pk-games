// A cloud of smoke and fire that comes after Flash. It climbs ('up'), pours down from above ('down') or rolls along
// behind him ('right'). Up and down it closes in on whoever dawdles. To the right it keeps its own pace, close to a flat-out
// run, and never waits: only real speed stays ahead of it. Touching it costs a bolt; with none left it is the end.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Steps from the first sight of the falling pyramid to its impact, and to the moment the shockwave gets here. */
export const IMPACT = 156, SHOCK = 372;
/** How far it hangs back at most. */
const LEASH = { up: 150, down: 118, right: 205 };

export class Chase {
  /** Levels that wind say for themselves when it starts and ends: begins(p), begun(checkpoint), out(p). kind: 'steam' looks and burns white.
   *  def: { dir, at: x that sets it off, x0/y0: where the front starts, x1/y1: where it stops, end: x past which he is safe, speed, shock: comes with the shockwave } */
  constructor(def) { const down = def.dir === 'down'; Object.assign(this, def, { def, on: false, done: false, t: 0, v: 0, hold: 0, front: def.dir === 'right' ? def.x0 : def.y0, gap: 9e9, power: 0, sign: down ? 1 : -1 }); }
  start(w, front, hold = 0) { this.on = true; this.t = 0; this.hold = hold; this.v = 0; if (front !== undefined) this.front = front; w.emit('chase', w.player ?? { x: this.at, y: 0 }, { chase: this }); }
  /** Where the front starts for someone who sets out again from a checkpoint at `at`. */
  behind(at) { return this.dir === 'up' ? Math.min(this.y0, at.y + 330) : this.dir === 'down' ? Math.max(this.y0, at.y - 420) : at.x - 480; }
  /** Is a checkpoint at `at` past it? */
  past(at) { return this.out ? this.out({ ...at, y: at.y - 20 }) : at.x > this.end || this.dir === 'up' && at.y < this.y1 - 40 || this.dir === 'down' && at.y > this.y1 + 40; }
  step(w) {
    const p = w.player;
    if (!this.on) {
      if (this.done || p.dead || (this.begins ? !this.begins(p) : p.x < this.at || p.x > this.end) || this.shock && !(w.crashT >= SHOCK)) return;
      if (this.shock) { this.start(w, Math.min(this.y0, w.cam.y + 224 / (w.cam.zoom ?? 1) + 26)); this.power = 1; } else this.start(w, undefined, this.pause ?? 0);
    }
    this.t++; if (this.hold > 0) this.hold--;
    const out = this.out ? this.out(p) : p.x > this.end || this.dir === 'up' && p.y < this.y1 - 60 && p.ground || this.dir === 'down' && p.y > this.y1 + 30 && p.ground;
    if (this.done || out) { this.fade(w); return; }
    this.power = Math.min(1, this.power + (this.dir === 'down' ? 0.025 : 0.012));
    if (p.dead) { this.move(this.dir === 'right' ? 3 : 1.2); return; }
    if (this.dir === 'right') return this.run(w, p);
    const up = this.dir === 'up', edge = up ? p.y + p.h : p.y - p.h; this.gap = up ? this.front - edge : edge - this.front;
    if (p.ground) this.foot = edge;                                      // measured from the ledge he last stood on, so a high jump does not bring it up faster
    const lead = up ? Math.min(this.gap, this.front - (this.foot ?? 1e9)) : this.gap, ease = Math.min(1, 0.3 + this.t / 300); let v = this.speed * w.d.chase;
    if (lead > LEASH[this.dir]) v += up ? Math.min(7, (lead - LEASH.up) * 0.024) : Math.min(16, (lead - LEASH.down) * 0.3); else if (this.gap < 80) v *= 0.7 + 0.3 * Math.max(0, this.gap) / 80;
    this.v += ((this.hold ? 0.15 : v * ease) - this.v) * (up ? 0.12 : 0.3); this.move(this.v);
    if (this.gap < -6) this.burn(w, p);
  }
  /** Sideways: its own pace. It only speeds up, when he is about to run out of its sight. */
  run(w, p) {
    this.gap = p.x - this.front; const vx = p.ground ? p.gs * p.tx : p.vx; this.pv = (this.pv ?? vx) + (vx - (this.pv ?? vx)) * 0.12;
    let v = this.speed * (1 + (w.d.chase - 1) * 0.45) * Math.min(1, 0.3 + this.t / 230) + Math.sin(this.t * 0.021) * 0.35;
    if (this.gap > LEASH.right) v = Math.max(v, this.pv + Math.min(6, (this.gap - LEASH.right) * 0.03)); if (this.hold) v *= 0.3;
    this.v += (clamp(v, 0, 18) - this.v) * 0.14; this.move(this.v);
    if (this.gap < 4) this.burn(w, p);
  }
  move(v) { if (this.dir === 'up') this.front = Math.max(this.y1, this.front - v); else if (this.dir === 'down') this.front = Math.min(this.y1, this.front + v); else this.front = Math.min(this.x1, this.front + v); }
  /** He got away: it stops, thins out and draws back. */
  fade(w) { if (!this.done) { this.done = true; w.emit('chaseend', w.player); } this.power -= 0.006; this.gap = 9e9; if (this.dir === 'right') this.front = Math.min(this.x1, this.front + this.v * Math.max(0, this.power)); else this.front -= 0.8 * this.sign; if (this.power <= 0) { this.on = false; this.power = 0; } }
  burn(w, p) {
    if (this.gap < (this.dir === 'right' ? -190 : -200)) { p.die(w); return; }
    if (p.invuln || p.frozen) return;
    if (!p.hurt(w, this.dir === 'right' ? this.front - 50 : p.x) || p.dead) return;
    w.emit('burn', p); this.hold = this.dir === 'right' ? 26 : 74; p.leaveGround(); p.ride = null; p.hurtT = 12; p.canDouble = p.canDash = true;
    if (this.dir === 'up') { p.vy = -10.4; p.vx *= 0.4; } else if (this.dir === 'down') { p.vy = 3; p.vx = 0; } else { p.vy = -5.2; p.vx = 10.5; p.face = 1; }
  }
  /** 0 (far off) to 1 (at his heels), for light and sound. */
  get heat() { return this.on && !this.done ? clamp(1 - (this.gap - 50) / 300, 0, 1) * this.power : 0; }
}
