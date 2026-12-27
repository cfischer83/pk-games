// The cloaked wizard: he heckles Flash through the level and is waiting at the end of it.
const sign = v => v < 0 ? -1 : 1;

/** A visit during the level. He appears, taunts, throws a few orbs and is gone before Flash can reach him. */
export class Visit {
  constructor(x, y, o) { Object.assign(this, { x, y, o, at: o.at ?? x - 170, state: 'wait', t: 0, face: -1, hidden: true, gone: false, anim: 'wizard.idle', animT: 0, shots: o.shots ?? 3, hops: 0, hw: 18, hh: 26 }); }
  go(s, a) { this.state = s; this.t = 0; this.animT = 0; if (a) this.anim = a; }
  update(w) {
    const p = w.player; this.t++; this.animT++;
    if (this.state === 'wait') { if (p.x > this.at && p.x < this.x + 200 && !p.dead) { this.hidden = false; this.face = sign(p.x - this.x); this.go('in', 'wizard.vanish'); this.rev = true; w.emit('wizin', this); } return; }
    const bob = Math.sin((this.bobT = (this.bobT || 0) + 1) * 0.05) * 0.25; this.y += bob;
    const close = Math.hypot(p.x - this.x, p.y - this.y) < 96 || p.x > this.x + 130;
    if (this.state !== 'out' && this.state !== 'hop') {
      this.face = sign(p.x - this.x);
      if (this.state !== 'in' && close) { if (this.shots > 0 && this.hops < 3 && this.ahead(w, p)) { this.hops++; this.rev = false; this.go('hop', 'wizard.vanish'); w.emit('wizout', this); } else this.leave(w); return; }
    }
    if (this.state === 'in' && this.t > 24) { this.rev = false; if (this.hops) this.go('cast', 'wizard.idle'); else { this.go('taunt', 'wizard.taunt'); w.emit('laugh', this); } }
    else if (this.state === 'taunt' && this.t > 34) { if (this.shots > 0) this.go('cast', 'wizard.idle'); else this.leave(w); }
    else if (this.state === 'hop' && this.t > 24) { Object.assign(this, this.next); this.face = -1; this.rev = true; this.go('in', 'wizard.vanish'); w.emit('wizin', this); }
    else if (this.state === 'cast') {
      if (this.t === 6) { this.anim = 'wizard.cast'; this.animT = 0; w.emit('charge', this); }
      if (this.t === 26) { const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1, v = 2.7 * w.d.shot; w.enemyFire({ x: this.x + this.face * 24, y: this.y - 4, vx: dx / d * v, vy: dy / d * v, kind: 'orb' }); w.emit('orb', this); }
      if (this.t > 58) { if (--this.shots > 0) this.go('cast', 'wizard.idle'); else this.leave(w); }
    } else if (this.state === 'out' && this.t > 24) { this.gone = this.hidden = true; }
  }
  /** Somewhere further on to blink to, over open ground and still inside this section. */
  ahead(w, p) {
    const zone = w.level.zones.find(z => this.x >= z.x0 && this.x <= z.x1), x = Math.max(p.x, this.x) + 250 + Math.max(0, p.vx) * 14; if (!zone || zone.kind === 'fast' || x > zone.x1 - 80) return false;
    const f = w.terrain.floorBelow(x, p.y - 160, 420), y = (f ? f.y : p.y + 20) - 104; if (w.solidAt(x, y) || w.solidAt(x, y - 30) || w.solidAt(x, y + 30)) return false;
    this.next = { x, y }; return true;
  }
  leave(w) { this.rev = false; this.go('out', 'wizard.vanish'); w.emit('wizout', this); }
}

/** The fight at the end of level 1. He can only be hurt while he is catching his breath. */
export class WizardBoss {
  constructor(w, cx, floor) {
    Object.assign(this, { boss: true, x: cx + 60, y: floor - 96, cx, floor, hw: 17, hh: 26, face: -1, t: 0, state: 'intro', anim: 'wizard.idle', animT: 0, hidden: false, dead: false, flash: 0, cycle: 0, hits: 0, windows: 0, marks: [] });
    this.max = this.hp = w.d.bossHp;
  }
  get vulnerable() { return this.state === 'tired'; }
  get half() { return this.hp <= this.max / 2; }
  go(s, a) { this.state = s; this.t = 0; if (a) { this.anim = a; this.animT = 0; } }
  update(w) {
    const p = w.player, L = w.lock.x, R = w.lock.x + w.viewW; this.t++; this.animT++; if (this.flash) this.flash--;
    const hover = Math.sin((this.b = (this.b || 0) + 1) * 0.06) * 0.35; const quick = this.half ? 0.78 : 1;
    switch (this.state) {
      case 'intro':
        this.y += hover; this.face = sign(p.x - this.x);
        if (this.t === 30) { this.anim = 'wizard.taunt'; w.emit('laugh', this); }
        if (this.t > 190) { w.emit('fight', this); this.out(w); }
        break;
      case 'out': if (this.t > 24) { this.hidden = true; if (this.t > 24 + 26 * quick) this.choose(w, L, R); } break;
      case 'in': if (this.t > 24) { this.rev = false; this.go(this.plan, 'wizard.idle'); } break;
      case 'straight': this.straight(w, p, quick); break;
      case 'rain': this.rain(w, L, R, quick); break;
      case 'heavy': this.heavy(w, p, L, R, quick); break;
      case 'sink': this.y += (this.floor - 32 - this.y) * 0.12; if (Math.abs(this.floor - 32 - this.y) < 2 || this.t > 50) { this.go('tired', 'wizard.tired'); this.hits = 0; this.windows++; w.emit('tired', this); } break;
      case 'tired':
        if (this.t > (this.half ? 105 : 130) * w.d.rest) this.out(w);
        break;
      case 'hurt':
        this.x += this.kb; this.kb *= 0.86; this.x = Math.max(L + 26, Math.min(R - 26, this.x));
        if (this.t > 26) { if (this.hits >= 2) { this.out(w); if (this.windows % 2 === 0) w.dropBolt(this.cx, this.floor - 60); } else { this.go('tired', 'wizard.tired'); this.t = 60; } }
        break;
      case 'defeat':
        if (this.t % 14 === 1 && this.t < 150) { w.emit('boom', { x: this.x + (w.rand() - 0.5) * 50, y: this.y + (w.rand() - 0.5) * 50 }, { big: this.t % 28 === 1 }); w.shake(3); }
        this.y += this.t < 60 ? -0.35 : this.y < this.floor - 26 ? 0.9 : 0;
        if (this.t === 90) this.go2 = true; if (this.t === 200) { this.dead = true; w.win(); }
        break;
    }
  }
  out(w) { this.rev = false; this.marks = []; this.go('out', 'wizard.vanish'); w.emit('wizout', this); }
  choose(w, L, R) {
    const order = this.half ? ['heavy', 'straight', 'rain', 'straight'] : ['straight', 'rain', 'straight', 'heavy'];
    this.plan = order[this.cycle++ % order.length]; this.step = 0; const p = w.player;
    if (this.plan === 'straight') { const left = p.x > (L + R) / 2; this.x = left ? L + 38 : R - 38; this.y = this.floor - 38; this.face = left ? 1 : -1; } else { this.x = this.plan === 'rain' ? this.cx : p.x; this.y = this.floor - 134; this.face = sign(p.x - this.x); }
    this.hidden = false; this.rev = true; this.go('in', 'wizard.vanish'); w.emit('wizin', this);
  }
  /** Orbs along the floor: jump the low ones, duck or jump the high ones. */
  straight(w, p, quick) {
    if (!this.volley) { const n = this.half ? 5 : 3; this.volley = Array.from({ length: n }, (_, i) => i === 0 ? 'low' : w.rand() < 0.6 ? 'low' : 'high'); this.wait = 40 * quick; this.anim = 'wizard.cast'; this.animT = 0; w.emit('charge', this); }
    if (--this.wait <= 0) {
      if (!this.volley.length) { this.volley = null; this.go('sink', 'wizard.idle'); return; }
      const h = this.volley.shift(), v = (this.half ? 4 : 3.4) * w.d.shot;
      w.enemyFire({ x: this.x + this.face * 26, y: this.floor - (h === 'low' ? 13 : 37), vx: this.face * v, vy: 0, kind: 'orb', life: 260 }); w.emit('orb', this); this.anim = 'wizard.cast'; this.animT = 6; this.wait = (this.half ? 44 : 58) * quick;
    }
  }
  /** Lances from above. The floor glows where they will land; stand in the gap. */
  rain(w, L, R, quick) {
    this.y = this.floor - 134 + Math.sin(this.b * 0.06) * 5; const waves = this.half ? 4 : 3, T = Math.round(96 * quick), c = (this.t - 1) % T, n = Math.floor((this.t - 1) / T);
    if (n >= waves) { this.marks = []; this.go('sink', 'wizard.idle'); this.x = this.cx; return; }
    if (c === 0) {
      this.anim = 'wizard.castup'; this.animT = 0; w.emit('charge', this); const gap = this.half ? 58 : 70, W = R - L; let g; do g = L + 40 + w.rand() * (W - 80); while (this.gap !== undefined && (Math.abs(g - this.gap) < 60 || Math.abs(g - this.gap) > 190)); this.gap = g; this.marks = [];
      for (let x = L + 14; x < R - 8; x += 26) if (Math.abs(x - g) > gap / 2) this.marks.push(x);
    }
    if (c === Math.round(52 * (this.half ? 0.9 : 1))) { for (const x of this.marks) w.enemyFire({ x, y: this.floor - 230, vx: 0, vy: 8.5, kind: 'rain' }); this.marks = []; w.emit('rain', this); }
  }
  /** Hangs over Flash and drops a heavy orb that bursts into two rollers. */
  heavy(w, p, L, R, quick) {
    const n = this.half ? 3 : 2, T = Math.round(112 * quick), c = (this.t - 1) % T, k = Math.floor((this.t - 1) / T);
    if (k >= n) { this.go('sink', 'wizard.idle'); return; }
    if (c < 44) { this.x += Math.max(-4.4, Math.min(4.4, (p.x - this.x) * 0.12)); this.x = Math.max(L + 26, Math.min(R - 26, this.x)); this.face = sign(p.x - this.x); }
    if (c === 40) { this.anim = 'wizard.castup'; this.animT = 0; w.emit('charge', this); this.marks = [this.x]; }
    if (c === 66) { w.enemyFire({ x: this.x, y: this.y + 34, vx: 0, vy: 5.6 * w.d.shot, kind: 'big' }); w.emit('orb', this); this.marks = []; this.anim = 'wizard.idle'; }
  }
  damage(w, n) {
    if (!this.vulnerable) return false;
    this.hp = Math.max(0, this.hp - n); this.flash = 10; w.addScore(500, this);
    if (this.hp <= 0) { this.go('defeat', 'wizard.hurt'); w.eshots.length = 0; w.emit('bossdown', this); w.shake(8); return true; }
    if (n >= 1) { this.hits++; this.kb = sign(this.x - w.player.x) * 4; this.go('hurt', 'wizard.hurt'); w.emit('bosshit', this); w.shake(4); } else { this.chip = (this.chip || 0) + 1; w.emit('clink', this); if (this.chip % 2 === 0) { this.hits++; if (this.hits >= 2) this.go('hurt', 'wizard.hurt'), this.kb = 0; } }
    return true;
  }
}
