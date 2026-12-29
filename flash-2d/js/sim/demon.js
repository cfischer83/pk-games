// The winged keeper of the cavern, at the end of level 3. He cannot be killed: once his strength is gone he lies down.
import { Ending } from './ending.js';
const sign = v => v < 0 ? -1 : 1, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Where his cannon's mouth is, from the middle of his chest, facing right. */
export const MUZZLE = { x: 40, y: 4 };
const TIRED = 34, DOWN = 20;      // how far above the ground his chest is when he sinks, and when he lies there

export class DemonBoss {
  constructor(w, cx, floor) {
    Object.assign(this, { boss: true, x: cx + w.viewW * 0.22, y: floor - 300, cx, floor, hw: 22, hh: 28, face: -1, t: 0, state: 'intro', anim: 'demon.fly', animT: 0, hidden: false, dead: false, down: false, flash: 0, cycle: 0, hits: 0, windows: 0, marks: [], vx: 0, vy: 0, b: 0 });
    this.max = this.hp = w.d.bossHp;
  }
  get vulnerable() { return this.state === 'tired'; }
  get half() { return this.hp <= this.max / 2; }
  /** Nothing can touch him now, nor he anyone. */
  get ghost() { return this.state === 'intro' || this.state === 'fall' || this.state === 'down'; }
  go(s, a) { this.state = s; this.t = 0; if (a) this.pose(a); }
  pose(a) { if (this.anim !== a) { this.anim = a; this.animT = 0; } }
  /** Fly towards a point; true once there. */
  fly(x, y, v = 4) { const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy) || 1, s = Math.min(v, d * 0.09 + 0.2); this.vx += (dx / d * s - this.vx) * 0.16; this.vy += (dy / d * s - this.vy) * 0.16; this.x += this.vx; this.y += this.vy; return d < 7; }
  update(w) {
    const low = this.state === 'tired' || this.state === 'hurt'; this.hw = low ? 30 : 22; this.hh = low ? 30 : this.state === 'swoop' ? 22 : 28;      // head to waist; wings and tentacles do not count
    const p = w.player, L = w.lock.x, R = L + w.viewW, F = this.floor, quick = this.half ? 0.8 : 1; this.t++; this.animT++; this.b++; if (this.flash) this.flash--; w.wind = 0;
    if (this.state !== 'down' && !this.drop && this.state !== 'tired' && this.b % 45 === 1) w.emit('flap', this);
    switch (this.state) {
      case 'intro':
        this.face = sign(p.x - this.x); this.fly(this.cx + w.viewW * 0.16, F - 104 + Math.sin(this.b * 0.05) * 4, 3.4);
        if (this.t === 84) { this.pose('demon.roar'); w.emit('roar', this); w.shake(6); } if (this.t === 134) this.pose('demon.fly');
        if (this.t > 190) { w.emit('fight', this); this.choose(w); } break;
      case 'aim': this.aim(w, p, L, R, quick); break;
      case 'swoop': this.swoop(w, p, L, R, quick); break;
      case 'gust': this.gust(w, p, L, R, quick); break;
      case 'sink': { const x = clamp(this.x, L + 78, R - 78); this.face = sign(p.x - this.x); if (this.fly(x, F - TIRED, 4) || this.t > 80) { this.y = F - TIRED; this.vx = this.vy = 0; this.go('tired', 'demon.tired'); this.hits = 0; this.windows++; w.emit('tired', this); } break; }
      case 'tired': this.y += (F - TIRED - this.y) * 0.2; if (this.t > (this.half ? 110 : 136) * w.d.rest) this.rise(w); break;
      case 'hurt':
        this.x = clamp(this.x + this.kb, L + 40, R - 40); this.kb *= 0.86;
        if (this.t > 26) { if (this.hits >= 2) { if (this.windows % 2 === 0) w.dropBolt(this.cx, F - 60); this.rise(w); } else { this.go('tired', 'demon.tired'); this.t = 60; } } break;
      case 'rise': this.face = sign(p.x - this.x); if (this.fly(clamp(this.x, L + 60, R - 60), F - 110, 4.4) || this.t > 60) this.choose(w); break;
      case 'fall': {      // his strength is gone: he struggles over to his resting place, then his wings give out
        const x = L + w.viewW * 0.2; if (this.t > 24 && !this.drop) { this.pose('demon.fly'); this.face = sign(x - this.x); if (this.fly(x, F - 74 + Math.sin(this.b * 0.3) * 5, 4) || this.t > 190) { this.drop = true; this.vy = 0; this.face = 1; this.pose('demon.fall'); } break; }
        if (!this.drop) { this.y += (F - 74 - this.y) * 0.04; break; }
        this.x += clamp(x - this.x, -0.8, 0.8); this.vy = Math.min(4.5, this.vy + 0.09); this.y += this.vy;
        if (this.y >= F - DOWN) { this.y = F - DOWN; this.down = true; this.go('down', 'demon.down'); w.shake(8); w.emit('thud', { x: this.x, y: F }); w.emit('subdued', this); } break;
      }
      case 'down': if (this.t === 70 && !w.player.dead) w.ending = new Ending(w); break;
    }
  }
  rise(w) { this.marks = []; this.go('rise', 'demon.fly'); w.emit('flap', this); }
  choose(w) {
    const order = this.half ? ['swoop', 'aim', 'gust', 'swoop', 'aim'] : ['aim', 'swoop', 'gust']; this.vx = this.vy = 0; this.step = 0; this.go(order[this.cycle++ % order.length], 'demon.fly'); this.side = w.player.x > this.cx ? -1 : 1;
  }
  /** Shells lobbed at where Flash stands. The ground glows there first: keep moving. */
  aim(w, p, L, R, quick) {
    const n = this.half ? 5 : 3, X = this.side < 0 ? L + 96 : R - 62, Y = this.floor - 112 + Math.sin(this.b * 0.05) * 5; this.face = -this.side;
    if (this.step === 0) { if (this.fly(X, Y, 5) || this.t > 110) { this.step = 1; this.k = 0; this.c = 0; this.pose('demon.aim'); w.emit('charge', this); } return; }
    this.fly(X, Y, 2); const T = Math.round(62 * quick); this.c++;
    if (this.k < n && this.c === Math.round(20 * quick)) { this.to = clamp(p.x + p.vx * 10, L + 20, R - 20); this.marks = [this.to]; }
    if (this.k < n && this.c === Math.round(38 * quick)) {
      this.pose('demon.fire'); const x = this.x + this.face * MUZZLE.x, y = this.y + MUZZLE.y, g = 0.075, t = Math.sqrt(2 * (this.floor - 6 - y) / g) / Math.sqrt(w.d.shot), G = 2 * (this.floor - 6 - y) / (t * t);
      w.enemyFire({ x, y, vx: (this.to - x) / t, vy: 0, g: G, kind: 'shell' }); w.emit('cannon', { x, y, face: this.face }); this.k++; w.shake(2);
    }
    if (this.c > Math.round(52 * quick) && this.k <= n) this.pose('demon.aim');
    if (this.c >= T) { this.c = 0; if (this.k >= n) { this.marks = []; this.go('sink', 'demon.fly'); } }
  }
  /** Up into a corner, a screech, then right across the hall and up again. The corners are safe; so is a well-timed double jump. */
  swoop(w, p, L, R, quick) {
    const n = this.half ? 2 : 1, W = R - L, X = this.side < 0 ? L + 16 : R - 16, top = this.floor - 158, low = this.floor - 46;
    if (this.step === 0) { this.face = -this.side; if (this.fly(X, top, 5.5) || this.t > 110) { this.step = 1; this.c = 0; this.k ||= 0; w.emit('screech', this); this.pose('demon.roar'); } return; }
    if (this.step === 1) { this.y += Math.sin(this.b * 0.9) * 0.6; if (++this.c > 36 * quick) { this.step = 2; this.x0 = this.x; this.pose('demon.swoop'); w.emit('swoop', this); } return; }
    const v = (this.half ? 5.4 : 4.7) * w.d.shot, dir = -this.side; this.x += dir * v; const u = clamp((this.x - (L + R) / 2) / (W / 2 - 16), -1, 1); this.y = low - (low - top) * u * u; this.face = dir;
    if ((this.x - (L + R) / 2) * dir > W / 2 - 18) { this.k++; if (this.k < n) { this.side = -this.side; this.step = 1; this.c = 0; this.pose('demon.roar'); w.emit('screech', this); } else { this.k = 0; this.vx = dir * 2; this.vy = -1; this.go('sink', 'demon.fly'); } }
  }
  /** Beats up a gale that pushes Flash away while loose rock comes down. The floor shows where: stand in the gap. */
  gust(w, p, L, R, quick) {
    const waves = this.half ? 4 : 3, T = Math.round(104 * quick), W = R - L; if (this.step === 0) { this.face = -this.side; if (this.fly(this.side < 0 ? L + 96 : R - 62, this.floor - 124, 5) || this.t > 110) { this.step = 1; this.c = 0; this.k = 0; this.gap = undefined; this.pose('demon.gust'); w.emit('gale', this); } return; }
    this.fly(this.side < 0 ? L + 96 : R - 62, this.floor - 124 + Math.sin(this.b * 0.2) * 5, 2); w.wind = -this.side * (this.half ? 0.05 : 0.036); if (this.c % 34 === 0) w.emit('gale', this);
    if (this.c === 8) { const room = this.half ? 80 : 92; let g, n = 0; do g = L + 46 + w.rand() * (W - 92); while (n++ < 30 && this.gap !== undefined && (Math.abs(g - this.gap) < 54 || Math.abs(g - this.gap) > 115)); this.gap = g; this.marks = []; for (let x = L + 20; x < R - 10; x += 42) if (Math.abs(x - g) > room / 2) this.marks.push(x); w.emit('rumble', this); w.shake(3); }
    if (this.c === Math.round(58 * quick)) { for (const x of this.marks) w.enemyFire({ x, y: this.floor - 250 - w.rand() * 24, vx: 0, vy: 3.4, g: 0.16, kind: 'stal' }); this.marks = []; }
    if (++this.c >= T) { this.c = 0; if (++this.k >= waves) { this.marks = []; this.gap = undefined; this.go('sink', 'demon.fly'); } }
  }
  damage(w, n) {
    if (!this.vulnerable) return false; this.hp = Math.max(0, this.hp - n); this.flash = 10; w.addScore(500, this);
    if (this.hp <= 0) { this.marks = []; this.vy = 0; this.go('fall', 'demon.hurt'); w.eshots.length = 0; w.emit('bossdown', this); w.shake(6); return true; }
    if (n >= 1) { this.hits++; this.kb = sign(this.x - w.player.x) * 3; this.go('hurt', 'demon.hurt'); w.emit('bosshit', this); w.shake(4); } else { this.chip = (this.chip || 0) + 1; w.emit('clink', this); if (this.chip % 2 === 0 && ++this.hits >= 2) { this.go('hurt', 'demon.hurt'); this.kb = 0; } }
    return true;
  }
}
