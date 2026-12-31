// Zeatoe's drones. x, y is the centre of the body; hw, hh are half the hit box.
const sign = v => v < 0 ? -1 : 1;

export class Enemy {
  constructor(x, y, o, hw, hh, hp, score) { Object.assign(this, { x, y, x0: x, y0: y, o, hw, hh, hp, score, face: -1, t: Math.floor((o.phase ?? 0) * 60), dead: false, hidden: false, flash: 0, anim: '', animT: 0, vx: 0, vy: 0 }); }
  play(a) { if (a !== this.anim) { this.anim = a; this.animT = 0; } }
  /** Standing on the ground: follow the surface under it. */
  settle(w) { const y = this.run?.yAt(this.x); if (y != null) this.y = y - this.hh; }
  update(w) { this.t++; this.animT++; if (this.flash) this.flash--; this.think(w); }
  /** Can Flash's spin hurt it right now? 'clang' = bounces off, 'zap' = hurts Flash. */
  guard() { return 'open'; }
  laserGuard() { return 'open'; }
  damage(w, n, from) {
    if (this.dead) return; this.hp -= n; this.flash = 6;
    if (this.hp <= 0) { this.dead = true; w.addScore(this.score * Math.min(8, 1 + w.player.combo++), this); w.emit('boom', this, { big: this.hh > 16 }); } else w.emit('clink', this);
  }
}

/** Ground patrol with a rounded top. Easy prey. */
export class Crawler extends Enemy {
  constructor(x, y, o) { super(x, y, o, 15, 12, 1, 100); this.range = o.range ?? 70; }
  think(w) { this.x += this.face * 0.7; if ((this.x - this.x0) * this.face > this.range) this.face *= -1; this.settle(w); this.play('crawler.move'); }
}

/** Two-legged turret. Stops, aims, fires straight ahead. */
export class Sentry extends Enemy {
  constructor(x, y, o) { super(x, y, o, 13, 18, 2, 200); this.state = 'walk'; this.st = 0; this.range = o.range ?? 36; }
  think(w) {
    const p = w.player, dx = p.x - this.x; this.st++; this.settle(w);
    if (this.state === 'walk') {
      this.play('sentry.walk'); this.x += this.face * 0.45; if ((this.x - this.x0) * this.face > this.range) this.face *= -1;
      if (Math.abs(dx) < 205 && Math.abs(p.y - this.y) < 70 && this.st > 50 && !p.dead) { this.face = sign(dx); this.state = 'aim'; this.st = 0; w.emit('aim', this); }
    } else if (this.state === 'aim') { this.play('sentry.aim'); if (this.st > w.d.tell) { this.state = 'fire'; this.st = 0; this.left = 2; } }
    else if (this.state === 'fire') {
      if (this.st === 1) { this.animT = 0; this.anim = ''; this.play('sentry.fire'); w.enemyFire({ x: this.x + this.face * 18, y: this.y - 3, vx: this.face * 3 * w.d.shot, vy: 0, kind: 'shot' }); w.emit('eshot', this); }
      if (this.st > 26) { if (--this.left > 0) this.st = 0; else { this.state = 'walk'; this.st = -40; } }
    }
  }
}

/** Heavy with an energy shield in front: spinning into the shield just bounces Flash off. */
export class Bulwark extends Enemy {
  constructor(x, y, o) { super(x, y, o, 18, 18, 2, 300); this.range = o.range ?? 50; this.turnT = 0; this.stun = 0; }
  think(w) {
    const p = w.player, dx = p.x - this.x; this.settle(w);
    if (this.stun > 0) { this.stun--; this.play('bulwark.stun'); return; }
    if (Math.abs(dx) < 240 && sign(dx) !== this.face) { if (++this.turnT > 46) { this.face *= -1; this.turnT = 0; } this.play(this.turnT > 34 ? 'bulwark.turn' : 'bulwark.move'); return; }
    this.turnT = 0; this.play('bulwark.move'); const nx = this.x + this.face * 0.5; if (Math.abs(nx - this.x0) < this.range) this.x = nx;
  }
  guard(p) { if (this.stun > 0) return 'open'; const front = (p.x - this.x) * this.face > 0, above = p.y < this.y - 20; return front && !above ? 'clang' : 'open'; }
  laserGuard(s) { return this.stun <= 0 && s.vx * this.face < 0 ? 'clang' : 'open'; }
}

/** Floating mine: harmless, then charged. Never spin into it while it is live. */
export class Mine extends Enemy {
  constructor(x, y, o) { super(x, y, o, 13, 13, 2, 250); }
  get live() { return this.phase === 'on'; }
  think(w) {
    const c = this.t % 230; const was = this.phase;
    this.phase = c < 110 ? 'off' : c < 145 ? 'warn' : 'on'; this.play('mine.' + this.phase);
    if (this.phase === 'on' && was !== 'on') w.emit('zapon', this);
    this.y = this.y0 + Math.sin(this.t * 0.035) * (this.o.bob ?? 6); if (this.o.ax) this.x = this.x0 + Math.sin(this.t * 0.02) * this.o.ax;
  }
  guard() { return this.live ? 'zap' : 'open'; }
}

/** Small hoverer. Placed in chains for the homing attack. */
export class Hornet extends Enemy {
  constructor(x, y, o) { super(x, y, o, 13, 11, 1, 100); }
  think(w) { this.x = this.x0 + Math.sin(this.t * 0.018) * (this.o.ax ?? 0); this.y = this.y0 + Math.sin(this.t * 0.06) * (this.o.bob ?? 5); if (Math.abs(w.player.x - this.x) < 260) this.face = sign(w.player.x - this.x); this.play('hornet.fly'); }
}

/** Hangs in the air, marks Flash, then dives at where he is. */
export class Diver extends Enemy {
  constructor(x, y, o) { super(x, y, o, 14, 13, 1, 150); this.state = 'hover'; this.st = 0; }
  think(w) {
    const p = w.player, dx = p.x - this.x, dy = p.y - this.y; this.st++;
    if (this.state === 'hover') {
      this.play('diver.hover'); this.y += (this.y0 + Math.sin(this.t * 0.05) * 4 - this.y) * 0.06; this.x += (this.x0 - this.x) * 0.03; this.face = sign(dx);
      if (this.st > 60 && Math.abs(dx) < 150 && dy > 10 && dy < 210 && !p.dead) { this.state = 'mark'; this.st = 0; w.emit('aim', this); }
    } else if (this.state === 'mark') {
      this.play('diver.dive'); this.y -= 0.5; this.x += Math.sin(this.st * 1.4) * 0.8;
      if (this.st > w.d.tell - 6) { const d = Math.hypot(dx, dy) || 1, v = 4.6 * w.d.shot; this.vx = dx / d * v; this.vy = Math.max(1.5, dy / d * v); this.state = 'dive'; this.st = 0; w.emit('dive', this); }
    } else if (this.state === 'dive') {
      this.x += this.vx; this.y += this.vy; this.face = sign(this.vx);
      const f = w.terrain.floorBelow(this.x, this.y - 30, 60); if (this.st > 60 || (f && this.y > f.y - 16)) { this.state = 'rise'; this.st = 0; }
    } else { this.play('diver.hover'); this.y -= 1.5; this.x += this.vx * 0.3; if (this.y <= this.y0 || this.st > 150) { this.state = 'hover'; this.st = 0; } }
  }
}

/** Flies a beat and drops bombs when Flash is under it. */
export class Bomber extends Enemy {
  constructor(x, y, o) { super(x, y, o, 18, 13, 2, 200); this.range = o.range ?? 110; this.cd = 40; }
  think(w) {
    this.x += this.face * 1.3; if ((this.x - this.x0) * this.face > this.range) this.face *= -1; this.y = this.y0 + Math.sin(this.t * 0.04) * 4;
    if (this.cd > 0) this.cd--;
    const p = w.player; if (!this.cd && Math.abs(p.x - this.x) < 46 && p.y > this.y + 30 && !p.dead) { this.cd = 96; this.dropT = 18; w.enemyFire({ x: this.x, y: this.y + 14, vx: this.face * 0.5, vy: 0.5, g: 0.12, kind: 'bomb' }); w.emit('drop', this); }
    if (this.dropT > 0) { this.dropT--; this.play('bomber.drop'); } else this.play('bomber.fly');
  }
}

export const ENEMIES = { crawler: Crawler, sentry: Sentry, bulwark: Bulwark, mine: Mine, hornet: Hornet, diver: Diver, bomber: Bomber };
export const GROUNDED = new Set(['crawler', 'sentry', 'bulwark']);
