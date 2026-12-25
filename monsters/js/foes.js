/* foes.js - the Harvest Bureau's fleet. Every machine has a temperament, and it shows. */
(function () {
  'use strict';
  const PK = window.PK, { clamp, touching, range, chance, W, H, FLOOR, T } = PK;

  class Foe {
    constructor(w, x, y, o = {}) {
      Object.assign(this, { w, x, y, vx: 0, vy: 0, dir: -1, hw: 14, h: 28, hp: 2, touch: 1, pts: 200, t: 0, st: 'idle', flash: 0, ground: true, fly: false, dead: false, ghost: false, big: false, o, drop: o.item });
      this.pose = ''; this.frame = 0; this.init && this.init(o); this.max = this.hp;
    }
    get hero() { return this.w.hero; }
    get gap() { return this.hero.x - this.x; }                       // + when the hero is to the right
    get far() { return Math.abs(this.gap); }
    go(st) { this.st = st; this.t = 0; }
    face() { this.dir = this.gap >= 0 ? 1 : -1; }
    box() { return [this.x - this.hw, this.y - this.h, this.x + this.hw, this.y]; }
    boxes() { return [this.box()]; }
    headY() { return this.y - this.h; }
    mood(m, t) { this.w.mood(m, this, t); }
    seen(m = 20) { return this.x > this.w.cam - m && this.x < this.w.cam + W + m; }
    tick() {
      this.t++; if (this.flash > 0) this.flash--;
      this.think();
      if (this.dead) return;
      if (!this.fly) { if (this.vx) this.stopped = this.w.slide(this, this.vx, true); this.w.fall(this); if (this.y > H + 30) this.dead = true; }
      if (this.touch && !this.ghost && touching(this.bite ? this.bite() : this.box(), this.hero.box())) this.hero.hurt(this.touch, this.x);
      if (this.x < this.w.cam - 170 || this.x > this.w.cam + W + 220) this.dead = true;
    }
    hurt(hit) {
      this.hp -= hit.dmg; this.flash = 6; this.x += hit.dir * (hit.push || 1) * (this.fly ? 2 : 1); this.w.lastHit = this.w.t;
      if (this.hp <= 0) this.die(hit); else this.ouch && this.ouch(hit);
      return true;
    }
    die(hit) { if (this.dead) return; this.dead = true; const y = this.y - this.h / 2; this.w.boom(this.x, y, this.h > 34); this.w.bits('metal', this.x, y, 7, this.hw * 0.7); this.w.addScore(this.pts, this.x, this.y - this.h); if (this.drop) this.w.drop(this.drop, this.x, y); else if (chance(0.09)) this.w.drop(this.hero.hp < this.hero.max * 0.5 ? 'heart' : 'ember', this.x, y); }
    roll(v) { this.vx = v; if (this.w.edge(this, Math.sign(v)) || this.stopped && this.stopped !== 'climb') { this.vx = 0; this.stopped = null; return false; } return true; }
    draw(g) { if (this.pose) PK.sprite(g, this.pose, this.frame, this.x, this.y + (this.lift || 0), this.dir < 0, this.flash > 3 ? PK.C.white : null); }   // no pose until its first tick
  }
  PK.Foe = Foe;

  /* THE WORRIER. Shells you from a distance and falls apart when you walk up to it. */
  class Tank extends Foe {
    init() { this.hw = 18; this.h = 28; this.hp = 3; this.st = 'drive'; this.load = 60; }
    think() {
      const d = this.far; this.vx = 0; this.load--;
      if (this.st === 'drive') {
        if (d < 84) { this.mood('sweat', 60); this.go('panic'); return; }
        this.face(); if (d > 150) this.roll(this.dir * 0.5);
        this.pose = 'tank.roll'; this.frame = this.vx ? this.t >> 3 : 0;
        if (this.load <= 0 && this.seen()) this.go('aim');
      } else if (this.st === 'aim') { this.face(); this.pose = this.t < 34 ? 'tank.aim' : 'tank.fire'; this.frame = 0; if (this.t === 34) { PK.sfx('shot'); this.w.addFx('dust', this.x + this.dir * 18, this.y - 30); this.w.lob('shell', this.x + this.dir * 16, this.y - 34, this.hero.x + range(-14, 14) + this.hero.vx * 18, this.hero.y - 18, 52 + d * 0.12); } if (this.t > 48) { this.load = 95 + range(0, 50); this.go('drive'); } }
      else { this.dir = this.gap > 0 ? -1 : 1; const ok = this.roll(this.dir * 1.05); this.pose = 'tank.panic'; this.frame = this.t >> 2; if (d > 130 || (!ok && this.t > 30)) { this.load = Math.min(this.load, 24); this.go('drive'); this.face(); if (!ok) this.go('aim'); } }
    }
  }
  /* THE HOTHEAD. Revs, charges, misses, and is even angrier about it. */
  class Dozer extends Foe {
    init() { this.hw = 20; this.h = 36; this.hp = 5; this.touch = 2; this.pts = 300; this.st = 'drive'; this.temper = 0; }
    think() {
      if (this.st === 'drive') { this.face(); this.roll(this.dir * 0.55); this.pose = 'dozer.drive'; this.frame = this.t >> 3; if (this.far < 150 && this.t > 24 && Math.abs(this.hero.y - this.y) < 70) { this.go('rev'); this.mood('mad', 40); PK.sfx('rev'); } }
      else if (this.st === 'rev') { this.vx = 0; this.pose = 'dozer.rev'; this.frame = this.t >> 1; if (this.t % 7 === 0) this.w.addFx('dust', this.x - this.dir * 20, this.y); if (this.t > Math.max(18, 40 - this.temper * 8)) { this.face(); this.go('charge'); } }
      else if (this.st === 'charge') {
        const ok = this.roll(this.dir * 2.9); this.pose = 'dozer.charge'; this.frame = this.t >> 1;
        if (!ok) { const b = this.w.blocks.find(k => k.solid && Math.abs(k.x - this.x) < k.w / 2 + this.hw + 6); if (b) b.hurt({ dmg: 3, kind: 'ram', dir: this.dir }); this.w.shake = 9; PK.sfx('thud'); this.go('stall'); this.vx = 0; }
        else if (this.gap * this.dir < -74) { this.temper++; this.go('drive'); this.t = 10; }
      } else { this.vx = 0; this.pose = 'dozer.stall'; this.frame = this.t >> 3; if (this.t === 4) this.mood('what', 60); if (this.t > 84) { this.temper++; this.go('drive'); } }
    }
    hurt(hit) {
      const front = hit.dir === -this.dir;
      if (this.st === 'charge' && front && !hit.heavy) { PK.sfx('clang'); this.flash = 3; return 'block'; }     // the blade shrugs off jabs
      if (this.st === 'charge' && hit.heavy) this.go('stall');
      if (this.st === 'stall') hit = { ...hit, dmg: hit.dmg * 2 };
      return super.hurt(hit);
    }
    jolt() { if (this.st !== 'stall') this.go('stall'); }
  }
  /* THE SHOW-OFF. Swoops in, then hangs around to be admired. */
  class Chopper extends Foe {
    init() { this.fly = true; this.hw = 18; this.h = 18; this.hp = 3; this.pts = 300; this.y = 86; this.st = 'hover'; this.side = 1; this.drops = 0; }
    think() {
      const hx = this.hero.x, w = this.w;
      if (this.st === 'hover') {
        const tx = hx + this.side * 104; this.x += clamp((tx - this.x) * 0.045, -2.2, 2.2); this.y += clamp((88 + Math.sin(this.t / 12) * 5 - this.y) * 0.06, -2, 2); this.face(); this.pose = 'chopper.fly'; this.frame = this.t >> 1;
        if (this.t > 66 && this.seen(-10)) { this.go('dive'); this.from = this.x; this.aim = clamp(hx, w.cam + 40, w.cam + W - 40); this.dir = Math.sign(this.aim - this.x) || 1; PK.sfx('dive'); }
      } else if (this.st === 'dive') {
        const k = this.t / 62, tx = this.aim + this.dir * 104; this.x = this.from + (tx - this.from) * k; this.y = 88 + Math.sin(k * Math.PI) * (this.hero.y - 128); this.pose = k < 0.5 ? 'chopper.dive' : 'chopper.back'; this.frame = this.t >> 1;
        if (k >= 1) { this.side = this.dir; this.go('pose'); this.mood('note', 60); this.dir = -this.dir; }
      } else if (this.st === 'pose') {
        this.y += (this.hero.y > 0 ? clamp(this.w.hero.y - 58 - this.y, -1.1, 1.1) : 0); this.x += Math.sin(this.t / 5) * 0.7 + clamp((hx + this.side * 74 - this.x) * 0.03, -0.9, 0.9); this.pose = this.t % 24 < 12 ? 'chopper.back' : 'chopper.fly'; this.frame = this.t >> 1;
        if (this.t > 92) { this.go('hover'); if (chance(0.6)) this.bombs = 2; }
      } else { this.pose = 'chopper.hurt'; this.frame = this.t >> 2; this.y += 0.6; if (this.t > 26) this.go('hover'); }
      if (this.bombs && this.st === 'hover' && this.t % 26 === 20) { this.bombs--; w.shoot('bomb', this.x, this.y + 14, this.dir * 0.6, 0); PK.sfx('tick'); }
    }
    ouch() { this.go('hurt'); }
  }
  /* THE FOLLOWERS. Four gnats doing exactly what the red one does. */
  class Gnat extends Foe {
    init(o) { this.fly = true; this.hw = 7; this.h = 14; this.hp = 1; this.pts = 100; this.st = o.stray ? 'lost' : 'pass'; this.lead = o.lead; this.i = o.i || 0; if (!o.lead && !o.stray) { this.trail = []; this.pals = []; this.y0 = this.o.h ? FLOOR - this.o.h : 120; this.vx = -1.7; for (let i = 1; i <= (o.n || 4); i++) { const p = new Gnat(this.w, this.x + i * 16, this.y0, { lead: this, i }); this.pals.push(p); this.w.foes.push(p); } } }
    think() {
      const lost = () => { if (this.st !== 'lost') { this.go('lost'); this.mood('what', 70); } };
      if (this.trail) { this.x += this.vx; this.y = this.y0 + Math.sin(this.t / 19) * 30; this.dir = Math.sign(this.vx); this.trail.unshift([this.x, this.y, this.dir]); if (this.trail.length > 60) this.trail.pop(); if (this.x < this.w.cam - 90 && this.vx < 0) { this.passes = (this.passes || 0) + 1; if (this.passes > 2) { this.dead = true; return; } this.vx = 1.7; this.y0 = clamp(this.hero.y - 34, 80, 180); } else if (this.x > this.w.cam + W + 90 && this.vx > 0) { this.vx = -1.7; this.y0 = clamp(this.hero.y - 34, 80, 180); } this.pose = 'gnat.lead'; }
      else if (this.st === 'pass') { if (this.lead.dead) return lost(); const p = this.lead.trail[Math.min(this.lead.trail.length - 1, this.i * 10)]; if (p) { this.x = p[0]; this.y = p[1]; this.dir = p[2]; } this.pose = 'gnat.fly'; }
      else { this.pose = 'gnat.lost'; if (this.t % 34 === 1) { this.wx = range(-0.9, 0.9) + clamp(this.gap * 0.006, -0.5, 0.5); this.wy = range(-0.6, 0.5); } this.x += this.wx; this.y = clamp(this.y + this.wy, 70, this.hero.y - 8); this.dir = Math.sign(this.wx) || 1; if (this.t > 420) this.y -= 2; if (this.t > 500) this.dead = true; }
      this.frame = (this.t + this.i * 3) >> 2;
    }
  }
  /* THE PARANOID. Slams shut when you lay a claw on it. Stop hitting, and curiosity wins. */
  class Pillbox extends Foe {
    init() { this.hw = 18; this.h = 32; this.hp = 4; this.pts = 400; this.st = 'shut'; this.calm = 0; }
    think() {
      this.calm++; this.vx = 0;
      if (this.st === 'shut') { this.pose = 'pillbox.shut'; if (this.calm > (this.far < 70 ? 46 : 60) && this.seen()) { this.go('peek'); this.face(); } }
      else if (this.st === 'peek') { this.pose = 'pillbox.peek'; if (this.t > 26) this.go(this.far < 46 ? 'stare' : 'open'); }
      else if (this.st === 'stare') { this.pose = 'pillbox.peek'; if (this.t === 1) this.mood('what', 40); if (this.t > 50) this.go('open'); }
      else { const k = this.t % 24; this.pose = 'pillbox.open'; this.frame = k < 5 && this.t > 24 ? 1 : 0; if (k === 0 && this.t >= 24 && this.t <= 72) { PK.sfx('shot'); const a = Math.atan2(this.hero.y - 30 - (this.y - 16), this.gap); this.w.shoot('bullet', this.x + this.dir * 22, this.y - 16, Math.cos(a) * 2.3, clamp(Math.sin(a) * 2.3, -1.2, 0.4)); } if (this.t > 104) { this.calm = 0; this.go('shut'); } }
    }
    hurt(hit) {
      this.calm = 0;
      if (this.st === 'shut' && hit.kind !== 'breath' && hit.kind !== 'blast') { PK.sfx('clang'); this.mood('sweat', 30); return 'block'; }
      const r = super.hurt(hit); if (!this.dead && this.hp <= this.max / 2 && this.st !== 'shut') { this.go('shut'); this.mood('sweat', 50); } return r;
    }
  }
  /* THE ROOKIE. Brave as anything, for exactly as long as he has the shield. */
  class Sentry extends Foe {
    init() { this.hw = 12; this.h = 44; this.hp = 3; this.shield = 2; this.st = 'walk'; }
    think() {
      this.vx = 0;
      if (this.st === 'walk') { this.face(); this.roll(this.dir * 0.5); this.pose = 'sentry.walk'; this.frame = this.vx ? this.t >> 3 : 0; if (this.far < 50 && this.t > 34 && Math.abs(this.hero.y - this.y) < 30) this.go('wind'); }
      else if (this.st === 'wind') { this.pose = 'sentry.bash'; this.frame = 0; if (this.t === 1) this.mood('alert', 24); if (this.t > 24) { this.go('bash'); PK.sfx('swing2'); } }
      else if (this.st === 'bash') { this.pose = 'sentry.bash'; this.frame = 1; if (this.t < 9) this.roll(this.dir * 2.4); if (this.t < 12 && touching([this.x + (this.dir > 0 ? 6 : -36), this.y - 44, this.x + (this.dir > 0 ? 36 : -6), this.y], this.hero.box())) this.hero.hurt(2, this.x); if (this.t > 30) this.go('walk'); }
      else if (this.st === 'stagger') { this.pose = 'sentry.stagger'; if (this.t > 50) this.go('walk'); }
      else { this.dir = this.gap > 0 ? -1 : 1; this.roll(this.dir * 1.25); this.pose = 'sentry.bare'; this.frame = this.t >> 2; if (this.t % 60 === 1) this.mood('sweat', 40); }
    }
    hurt(hit) {
      if (this.shield > 0 && hit.dir === -this.dir && this.st !== 'stagger') {
        if (!hit.heavy && hit.kind !== 'shot') { PK.sfx('clang'); this.hero.vx = -hit.dir * 1.4; return 'block'; }
        if (--this.shield > 0) { this.go('stagger'); PK.sfx('clang'); this.x += hit.dir * 6; return 'block'; }
        this.w.bits('metal', this.x + this.dir * 14, this.y - 24, 7); PK.sfx('crunch'); this.go('bare'); return true;
      }
      return super.hurt(hit);
    }
    ouch() { if (this.shield > 0) this.go('stagger'); }
    jolt() { if (this.shield > 0) this.go('stagger'); }
  }
  /* THE DOG-CATCHER. Not interested in fighting. Extremely interested in your neck. */
  class Lasso extends Foe {
    init() { this.fly = true; this.hw = 12; this.h = 28; this.hp = 2; this.touch = 0; this.y = 60; this.st = 'stalk'; this.lined = 0; }
    boxes() { return [[this.x - 13, this.y - 14, this.x + 13, this.y + 22]]; }
    headY() { return this.y - 14; }
    think() {
      const h = this.hero, over = h.y - 128; this.pose = 'lasso.fly'; this.frame = this.t >> 1;
      if (this.st === 'stalk') { this.x += clamp(this.gap * 0.05, -1.5, 1.5); this.y += clamp((over + Math.sin(this.t / 14) * 6 - this.y) * 0.06, -1.6, 1.6); this.lined = this.far < 12 ? this.lined + 1 : 0; if (this.lined > 26 && !h.snare) { this.lined = 0; this.go('dive'); this.mood('alert', 24); } }
      else if (this.st === 'dive') { this.pose = 'lasso.dive'; if (this.t > 16) { this.y += 3.6; if (this.t === 17) PK.sfx('dive'); } if (this.t > 16 && touching([this.x - 12, this.y, this.x + 12, this.y + 24], h.box()) && h.snag(this)) { this.go('grab'); return; } const f = this.w.floorAt(this.x); if (this.y > (f || FLOOR) - 26) this.go('miss'); }
      else if (this.st === 'grab') { this.pose = 'lasso.grab'; this.ghost = true; this.x = h.x; this.y = h.y - h.k.tall - 14; if (this.t % 60 === 1) this.mood('heart', 40); }
      else { this.pose = 'lasso.dive'; if (this.t === 1) this.mood('what', 50); if (this.t > 56) this.go('stalk'); }
    }
    shaken() { this.ghost = false; this.die(); }
    letGo() { this.ghost = false; this.go('miss'); this.y -= 30; }
  }
  /* THE PRANKSTER. Under your feet, behind your back, and very pleased about it. */
  class Mole extends Foe {
    init() { this.hw = 14; this.h = 34; this.hp = 3; this.touch = 0; this.pts = 300; this.st = 'dig'; this.ghost = true; }
    bite() { return [this.x - 10, this.y - 36, this.x + 10, this.y]; }
    think() {
      const h = this.hero; this.vx = 0;
      if (this.st === 'dig') { this.ghost = true; this.touch = 0; const goal = h.x - h.dir * 26, d = goal - this.x; if (this.far < 190) this.roll(clamp(d * 0.09, -1.9, 1.9)); this.pose = 'mole.dig'; this.frame = this.t >> 3; if (this.t % 12 === 0 && this.vx) this.w.addFx('bit.rock', this.x, this.y - 4, { vx: range(-0.8, 0.8), vy: -1.8, g: 0.14, life: 26 }); if (this.t > 50 && Math.abs(d) < 16 && h.ground) { this.go('rumble'); PK.sfx('tick'); } }
      else if (this.st === 'rumble') { this.pose = 'mole.dig'; this.frame = this.t >> 1; if (this.t > 24) { this.go('rise'); PK.sfx('drill'); this.w.bits('rock', this.x, this.y - 6, 6); } }
      else if (this.st === 'rise') { this.ghost = false; this.touch = this.t < 14 ? 2 : 0; this.pose = this.t < 5 ? 'mole.rise' : 'mole.up'; this.frame = this.t >> 1; this.face(); if (this.t > 24) { this.go('laugh'); this.mood('note', 60); PK.sfx('laugh'); } }
      else { this.pose = 'mole.giggle'; this.frame = this.t >> 3; if (this.t > 62) { this.go('dig'); this.w.bits('rock', this.x, this.y - 6, 5); } }
    }
    ouch() { if (this.st === 'laugh' && this.t < 40) this.t = 40; }
  }
  /* THE CARETAKER. Would never hurt a fly. Will absolutely fix that tank you just dented. */
  class Fixit extends Foe {
    init() { this.hw = 9; this.h = 34; this.hp = 2; this.touch = 0; this.pts = 500; this.drop = this.drop || 'heart'; this.st = 'run'; }
    think() {
      this.vx = 0; const pal = this.w.foes.find(f => f !== this && !f.dead && !f.fly && !f.big && f.hp < f.max && Math.abs(f.x - this.x) < 220);
      if (this.far < 64) { this.dir = this.gap > 0 ? -1 : 1; const ok = this.roll(this.dir * 1.3); this.pose = 'fixit.flee'; this.frame = this.t >> 2; if (this.t % 50 === 1 || !ok) this.mood('sweat', 30); return; }
      if (pal) { const d = pal.x - this.x; this.dir = Math.sign(d) || 1; if (Math.abs(d) > 34) { this.roll(this.dir * 1.15); this.pose = 'fixit.run'; this.frame = this.t >> 2; } else { this.pose = 'fixit.fix'; this.frame = this.t >> 3; if (this.t % 44 === 0) { pal.hp++; pal.mood('heart', 40); PK.sfx('fix'); if (pal.st === 'bare') { pal.shield = 2; pal.go('walk'); } } } return; }
      if (this.t % 90 === 1) this.wander = PK.pick([-1, 1, 0]); if (this.wander) { this.dir = this.wander; if (!this.roll(this.dir * 0.7)) this.wander = -this.wander; } this.pose = 'fixit.run'; this.frame = this.vx ? this.t >> 3 : 0;
    }
  }
  /* THE ACE. One perfect pass, and he would like you to know it was perfect. */
  class Jet extends Foe {
    init(o) { this.fly = true; this.hw = 24; this.h = 14; this.hp = 2; this.pts = 400; this.dir = o.alarm && this.x < this.w.cam ? 1 : -1; this.x = this.dir < 0 ? this.w.cam + W + 60 : this.w.cam - 60; this.y = 76 + range(0, 22); this.st = 'warn'; this.pass = 0; }
    think() {
      const w = this.w;
      if (this.st === 'warn') { this.x = this.dir < 0 ? w.cam + W + 60 : w.cam - 60; if (this.t % 12 === 1) PK.sfx('tick'); if (this.t > 34) { this.go('run'); PK.sfx('jet'); } this.pose = 'jet.fly'; return; }
      if (this.st === 'run') {
        this.x += this.dir * 3.7; this.pose = 'jet.fly'; this.frame = this.t >> 1; const lead = (this.hero.x - this.x) * this.dir;
        if (!this.fired && lead < 118 && lead > 0) { this.fired = 1; const s = w.shoot(this.pass % 2 ? 'missile' : 'bomb', this.x, this.y + 10, this.dir * (this.pass % 2 ? 3.3 : 2.3), this.pass % 2 ? 0.7 : 0.4); if (this.pass % 2) s.home = 40; }
        if (this.fired === 1 && lead < 40) { this.fired = 2; w.shoot('bomb', this.x, this.y + 10, this.dir * 1.4, 0.2); }
        if ((this.dir < 0 && this.x < w.cam - 90) || (this.dir > 0 && this.x > w.cam + W + 90)) { this.pass++; if (this.pass > 2) { this.dead = true; return; } this.dir = -this.dir; this.fired = 0; this.y = 70 + range(0, 40); this.go('warn'); }
      } else { this.pose = 'jet.chute'; this.frame = this.t >> 3; this.y += 0.55; this.x += Math.sin(this.t / 16) * 0.5; const f = w.floorAt(this.x); if (this.y > (f || FLOOR) - 14 || this.t > 300) { this.dead = true; w.addFx('dust', this.x, this.y + 12); } }
    }
    boxes() { return [[this.x - 26, this.y - 12, this.x + 26, this.y + 10]]; }
    bite() { return [this.x - 22, this.y - 6, this.x + 22, this.y + 7]; }
    headY() { return this.y - 18; }
    die(hit) { if (this.st === 'eject') return; this.w.boom(this.x, this.y, true); this.w.bits('metal', this.x, this.y, 9, 16); this.w.addScore(this.pts, this.x, this.y); if (this.drop) this.w.drop(this.drop, this.x, this.y); this.ghost = true; this.touch = 0; this.go('eject'); this.mood('sweat', 80); }
    draw(g) { if (this.st === 'warn') { const x = this.dir < 0 ? this.w.cam + W - 12 : this.w.cam + 12; if (this.t & 4) PK.sprite(g, 'mood.alert', 0, x, this.y); return; } super.draw(g); }
  }
  /* THE GUNBOAT. Bobs about in the harbour, lobbing things over the wall. */
  class Boat extends Foe {
    init() { this.fly = true; this.hw = 24; this.h = 26; this.hp = 3; this.y = FLOOR + 10; this.st = 'float'; this.touch = 1; }
    think() {
      this.y = FLOOR + 12 + Math.sin(this.t / 22) * 2; this.face(); this.pose = 'boat.float'; this.frame = this.t >> 4;
      if (this.st === 'float') { if (this.t > 88 && this.far < 200 && this.seen()) this.go('fire'); }
      else { this.pose = this.t > 16 ? 'boat.fire' : 'boat.float'; if (this.t === 16 || this.t === 34) { PK.sfx('shot'); this.w.addFx('dust', this.x - this.dir * 6, this.y - 36); this.w.lob('bomb', this.x - this.dir * 4, this.y - 34, this.hero.x + (this.t === 34 ? this.hero.vx * 30 : 0), this.hero.y - 10, 70); } if (this.t > 60) this.go('float'); }
    }
  }
  /* A critter you just let out of a cage. Hands over a heart and leaves town. */
  class Fuzzy extends Foe {
    init() { this.ghost = true; this.touch = 0; this.big = true; this.hw = 6; this.h = 16; this.c = ['pink', 'teal', 'gold'][Math.floor(this.x / T) % 3]; this.st = 'cheer'; }
    think() {
      this.vx = 0; this.pose = 'fuzzy.' + this.c;
      if (this.st === 'cheer') { this.frame = this.t % 20 < 10 ? 2 : 0; if (this.t === 6) this.mood('heart', 60); if (this.t === 34) this.w.drop('heart', this.x, this.y - 14); if (this.t > 60) { this.go('leave'); this.dir = -1; } }
      else { this.dir = -1; this.x += this.dir * 1.5; const f = this.w.floorAt(this.x); this.frame = this.t % 16 < 8 ? 1 : 0; if (f !== null) this.y = PK.near(this.y, f, 3); if (this.t > 200) this.dead = true; }
    }
    tick() { this.t++; this.think(); }
  }
  PK.Fuzzy = Fuzzy;

  const KIND = PK.KIND = { tank: Tank, dozer: Dozer, chopper: Chopper, gnats: Gnat, gnat: Gnat, pillbox: Pillbox, sentry: Sentry, lasso: Lasso, mole: Mole, fixit: Fixit, jet: Jet, boat: Boat };
  PK.spawn = (w, type, x, y, o = {}) => { const C = KIND[type]; if (!C) throw new Error('Nobody called ' + type); const f = new C(w, x, y, o); w.foes.push(f); return f; };
})();
