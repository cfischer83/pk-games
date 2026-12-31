// The keeper of the cavern as he was fifty years earlier (level 4). He hangs in his hall and guards the portal. When Flash comes
// out of it he takes notice, flies up to him, sees the portal's light still on him, bows and clears the way. Nobody can hurt anybody.
const sign = v => v < 0 ? -1 : 1;
const SEES = 210, HOVER = 62;      // how near Flash gets before he is noticed; how far above the ground his chest is

export class Guide {
  /** done: he has let Flash pass before (starting again from a checkpoint). */
  constructor(x, floor, done = false) { Object.assign(this, { x, y: floor - HOVER - 10, home: x, floor, t: 0, b: 0, animT: 0, anim: 'demon.guard', face: -1, state: 'guard', holds: false, spark: 0, vx: 0, vy: 0 }); if (done) { this.state = 'watch'; this.y = floor - 196; this.x = this.home + 70; } }
  go(s, a) { this.state = s; this.t = 0; if (a) this.pose(a); }
  pose(a) { if (this.anim !== a) { this.anim = a; this.animT = 0; } }
  fly(x, y, v) { const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy) || 1, s = Math.min(v, d * 0.06 + 0.15); this.vx += (dx / d * s - this.vx) * 0.12; this.vy += (dy / d * s - this.vy) * 0.12; this.x += this.vx; this.y += this.vy; return d < 6; }
  update(w) {
    const p = w.player; this.t++; this.b++; this.animT++; const sway = Math.sin(this.b * 0.045) * 3, to = sign(p.x - this.x); if (this.state !== 'guard' && this.state !== 'watch' && this.b % 48 === 1) w.emit('flap', this);
    const skip = this.holds && p.held?.jump && this.t > 20;      // a press of the jump button hurries things along
    if (this.holds && p.ground) p.gs *= 0.9;
    switch (this.state) {
      case 'guard': this.y = this.floor - HOVER - 10 + sway; if (!p.dead && Math.abs(p.x - this.x) < SEES && Math.abs(p.y - this.y) < 140) { this.holds = true; this.face = to; this.go('notice', 'demon.notice'); w.emit('noticed', this); } break;
      case 'notice': this.y += (this.floor - HOVER - 16 + sway - this.y) * 0.1; if (this.t > 56 || skip) this.go('come', 'demon.fly'); break;
      case 'come': this.face = to; if (this.fly(p.x - this.face * 84, this.floor - HOVER + sway, 2.6) || this.t > 130 || skip) { this.vx = this.vy = 0; this.go('look', 'demon.guard'); } break;
      case 'look': this.y += (this.floor - HOVER + sway - this.y) * 0.08; if (this.t > 24 && this.t < 100 && this.t % 6 === 0) w.emit('glint', { x: p.x + (w.rand() - 0.5) * 26, y: p.y + (w.rand() - 0.6) * 40 }); if (this.t === 26) w.emit('portallight', p); if (this.t > 112 || skip) { this.go('bow', 'demon.bow'); w.emit('bows', this); } break;
      case 'bow': this.y += (this.floor - HOVER + 4 - this.y) * 0.06; if (this.t > 104 || skip) { this.holds = false; this.go('rise', 'demon.fly'); w.emit('passes', this); } break;
      case 'rise': if (this.fly(this.home + 70, this.floor - 196, 2.4) || this.t > 260) this.go('watch', 'demon.guard'); if (this.t > 60) this.face = to; break;
      case 'watch': this.y += (this.floor - 196 + sway - this.y) * 0.06; if (Math.abs(p.x - this.x) > 24) this.face = to; break;
    }
  }
}
