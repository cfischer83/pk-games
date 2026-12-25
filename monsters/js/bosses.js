/* bosses.js - the collared monsters, and the machine that collared them.
   Nobody here is evil except the last one. Break the collar and they are free. */
(function () {
  'use strict';
  const PK = window.PK, { clamp, touching, range, chance, pick, W, FLOOR } = PK;

  /* What a blow is worth: double when they have left themselves open, full while they recover, half through their guard. */
  const worth = (open, tired) => open ? 2 : tired ? 1 : 0.5;

  class Boss extends PK.Foe {
    init(o) { Object.assign(this, { big: true, touch: 2, poise: 0, limit: 7, st: 'wait', set: '', name: '', core: 0.62, braced: 0, jar: 0, lit: -99, said: -99, gifts: ['heart', 'ember'] }); this.setup(o); }
    show(a, i = 0) { this.pose = this.set + '.' + a; this.frame = i; }
    at([x0, y0, x1, y1]) { const d = this.dir; return [this.x + (d > 0 ? x0 : -x1), this.y + y0, this.x + (d > 0 ? x1 : -x0), this.y + y1]; }
    /* contact only hurts near the middle of the body, so you can stand toe to toe */
    bite() { return [this.x - this.hw * this.core, this.y - this.h * 0.8, this.x + this.hw * this.core, this.y]; }
    swipe(box, dmg, o) { const hit = touching(this.at(box), this.hero.box()) && this.hero.hurt(dmg, this.x - this.dir * 6, o); if (hit) this.landed = true; return hit; }
    get low() { return this.hp / this.max; }
    begin() { this.go('idle'); }
    tick() { if (this.poise > 0) this.poise -= 0.025; if (this.braced > 0) this.braced--; if (this.jar > 0) this.jar--; super.tick(); }
    draw(g) { const x = this.x; if (this.jar > 0) this.x += this.jar & 2 ? 1 : -1; super.draw(g); this.x = x; }
    walk(v) { this.vx = v; }
    hurt(hit) {
      if (this.st === 'wait' || this.st === 'over') return false;
      const g = this.guard(hit); if (g === 'block') { PK.sfx('clang'); this.flash = 2; return 'block'; }
      const dmg = hit.dmg * g; this.hp -= dmg; if (!this.braced) this.poise += dmg; this.w.lastHit = this.w.t; this.unhit = 0;
      this.jar = 6; if (!PK.calm && this.w.t - this.lit > 24) { this.lit = this.w.t; this.flash = 6; }                // somebody this big flashing white on every jab is hard on the eyes
      if (g > 1) { PK.sfx('crunch'); if (this.w.t - this.said > 34) { this.said = this.w.t; this.w.addFx('mood.heart', this.x, this.headY() + 8, { say: 'X' + g, vy: -0.6, life: 30 }); } }
      if (this.hp <= 0) { this.lose(); return true; }
      if (this.gifts.length && this.low < this.gifts.length / 3) this.w.drop(this.gifts.pop(), this.x, this.y - this.h * 0.7);      // something shakes loose at two thirds, and again at one third
      if (this.poise >= this.limit && !this.armor) { this.poise = 0; this.braced = 170; this.stagger(); }
      return true;
    }
    stagger() { this.go('hurt'); this.x = clamp(this.x + this.hero.dir * 5, this.w.lock ? this.w.lock[0] + this.hw : 0, this.w.lock ? this.w.lock[1] - this.hw : this.w.width); PK.sfx('grunt'); }
    lose() {
      const w = this.w; this.hp = 0; this.go('over'); this.vx = 0; this.touch = 0; this.ghost = true; this.fly = false; w.stop = 16; w.shake = 30; w.wind = 0; w.dark = Math.min(w.dark, 29);
      w.bits('collar', this.x, this.y - this.h * 0.6, 12, 14); w.boom(this.x, this.y - this.h * 0.6, true); w.addScore(this.pts, this.x, this.y - this.h); PK.sfx('collar'); this.done();
    }
    done() { this.w.bossDown(this); }
    over() { this.vx = 0; this.face(); this.show('free', this.t >> 5 & 1); if (this.t === 50) this.mood('heart', 120); }
    /* You get one stagger, then an answer. Mashing through it is a mistake. */
    reel() { this.show('hurt'); if (this.t > 26) this.counter(); }
    counter() { this.go('idle'); }
    think() { this.vx = 0; if (this.st === 'wait') { this.face(); this.show(this.calm || 'idle', this.t >> 5 & 1); } else if (this.st === 'hurt') this.reel(); else this[this.st](); }
  }
  PK.Boss = Boss;

  /* ---------- ADMIRAL INK, the blowhard ----------
     Can't land a punch without boasting about it. Hides under his hat the moment he is hurt. */
  class Ink extends Boss {
    setup() { this.set = 'ink'; this.name = 'ADMIRAL INK'; this.hw = 30; this.h = 62; this.hp = 73; this.pts = 5000; this.touch = 1; this.wait = 50; this.limit = 6; }
    boxes() { return this.st === 'hide' ? [this.at([-38, -50, 44, 0])] : [this.at([-28, -62, 32, 0]), this.at([-36, -92, 42, -56])]; }
    headY() { return this.y - (this.st === 'hide' ? 66 : 122); }
    guard(hit) {
      if (this.st !== 'hide') return worth(this.st === 'laugh' || this.st === 'dizzy', this.st === 'slam' && this.t > 9 || this.st === 'aim');
      if (!hit.heavy && hit.kind !== 'shot') return 'block';
      this.knocks++; this.w.shake = 5; if (this.knocks >= 3) { this.go('dizzy'); this.poise = 0; } return 0.3;
    }
    idle() {
      const scared = this.low < 0.35; this.face(); const d = this.far;
      if (scared) this.walk(d < 120 ? -this.dir * 0.5 : 0); else this.walk(d > 92 ? this.dir * 0.45 : d < 50 ? -this.dir * 0.35 : 0);
      if (scared) this.show('scared', this.t >> 3 & 1); else this.show('idle', this.t >> 3 & 3);
      if (scared && this.t === 1) this.mood('sweat', 50);
      if (this.t > this.wait) { this.wait = scared ? 34 : 52 + range(0, 26); this.again = scared ? 1 : 0; this.go(d < 108 && chance(0.72) ? 'windup' : 'aim'); }
    }
    windup() { this.show('windup', this.t < 15 ? 0 : 1); if (this.t < 8) this.face(); if (this.t === 1) PK.sfx('rev'); if (this.t > (this.again === 2 ? 18 : 32)) { this.go('slam'); this.landed = false; } }
    slam() {
      this.show('slam', this.t < 12 ? 0 : 1);
      if (this.t === 1) { this.w.shake = 12; PK.sfx('thud'); for (const x of [44, 74, 102]) this.w.addFx('dust', this.x + this.dir * x, this.y); }
      if (this.t < 9) this.swipe([20, -24, 108, 0], 3);
      if (this.t > 36) { if (this.landed) this.go('laugh'); else if (this.again === 1) { this.again = 2; this.go('windup'); } else this.go('idle'); }
    }
    aim() {
      this.show('aim', this.t < 28 ? 0 : 1); if (this.t < 22) this.face();
      if (this.t === 28) { PK.sfx('cannon'); const x = this.x + this.dir * 50, y = this.y - 74; this.w.addFx('boom', x, y); this.w.shake = 6; this.w.lob('cannon', x, y, this.hero.x + this.hero.vx * 20, this.hero.y - 30, 46 + this.far * 0.1); }
      if (this.t > 50) { if (this.again === 1) { this.again = 2; this.t = 12; } else this.go('idle'); }
    }
    laugh() { this.show('laugh', this.t >> 3 & 1); if (this.t % 26 === 1) PK.sfx('laugh'); if (this.t === 1) this.mood('note', 80); if (this.t > 88) this.go('idle'); }
    hurt(hit) { const r = super.hurt(hit); if (r === true && hit.kind === 'shot' && this.st !== 'over') { this.mood('alert', 40); if (this.st !== 'hide') this.stagger(); } return r; }
    reel() { this.show('hurt'); if (this.t > 24) { this.knocks = 0; this.go('hide'); PK.sfx('clang'); } }
    hide() { this.touch = this.t > 24 ? 1 : 0; this.show('hide', this.t >> 4 & 1); if (this.t > 26) { this.face(); this.walk(this.dir * 0.95); } if (this.t > 124) { this.touch = 1; PK.sfx('splat'); for (let i = -2; i <= 2; i++) this.w.shoot('ink', this.x + i * 8, this.y - 50, i * 0.95, -3.4 + Math.abs(i) * 0.4); this.go('idle'); } }
    dizzy() { this.touch = 0; this.show('hurt'); if (this.t === 1) this.mood('what', 90); if (this.t > 84) { this.touch = 1; this.go('idle'); } }
  }

  /* ---------- OLD MUDGE, the grouch ----------
     Wants one thing: a nap. Leave him alone long enough and he will take one mid-fight. */
  class Mudge extends Boss {
    setup() { this.set = 'mudge'; this.name = 'OLD MUDGE'; this.hw = 34; this.h = 82; this.hp = 60; this.pts = 6000; this.calm = 'sleep'; this.limit = 7; this.unhit = 0; }
    boxes() { return [this.at([-38, -78, 38, 0]), this.at([-6, -92, 42, -40])]; }
    headY() { return this.y - 96; }
    begin() { this.go('sleep'); }
    guard(hit) {
      if (this.st === 'sleep') { this.mood('mad', 70); this.w.shake = 8; this.go('idle'); this.t = 30; PK.sfx('grunt'); return 3; }
      if (this.st === 'gulp' && this.t > 14 && hit.dir === -this.dir) { this.cough = (this.cough || 0) + 1; if (this.cough > 2 || hit.kind === 'shot') { this.cough = 0; this.poise = 99; } return 2; }
      return worth(this.st === 'slam' && this.t > 10, this.st === 'chew');      // fists sunk in the mud: his one honest opening
    }
    think() { this.w.wind = 0; this.unhit++; super.think(); }
    sleep() { this.show('sleep', this.t >> 5 & 1); if (this.t % 110 === 1) this.mood('zzz', 100); if (this.t % 44 === 0 && this.t > 100) this.hp = Math.min(this.max, this.hp + 1); if (this.t > 330) this.go('idle'); }
    idle() {
      this.face(); const d = this.far, cross = this.low < 0.45;
      if (this.unhit > 460) { this.unhit = 0; this.go('sleep'); return; }
      if (this.crowding) { this.walk(-this.dir * 0.9); this.show('walk', 3 - (this.t / 9 & 3)); }                       // he wants you gone, not trapped
      else if (d > 66) { this.walk(this.dir * (cross ? 0.75 : 0.55)); this.show('walk', this.t / 9 & 3); } else this.show('idle', this.t >> 4 & 1);
      if (this.t > (cross ? 52 : 74)) { this.again = cross ? 1 : 0; this.go(d > 44 && d < 150 && chance(0.42) ? 'gulp' : 'raise'); }
    }
    get crowding() { const L = this.w.lock, h = this.hero.x; return L && this.far < 118 && (this.dir > 0 ? L[1] - h : h - L[0]) < 56; }
    raise() { this.show('raise'); if (this.t < 10) this.face(); if (this.t === 1) PK.sfx('grunt'); if (this.t > (this.again === 2 ? 20 : 35)) this.go('slam'); }
    slam() {
      this.show('slam', this.t < 14 ? 0 : 1); const w = this.w;
      if (this.t === 1) { w.shake = 16; PK.sfx('thud'); w.shoot('wave', this.x + this.dir * 48, this.y, this.dir * 2.3, 0); w.shoot('wave', this.x - this.dir * 40, this.y, -this.dir * 2.3, 0); const n = this.low < 0.45 ? 3 : 2; for (let i = 0; i < n; i++) w.lob('mud', this.x + this.dir * 40, this.y - 24, this.hero.x + (i - (n - 1) / 2) * 58 + this.hero.vx * 26, FLOOR, 72 + i * 11); }
      if (this.t < 8) this.swipe([16, -54, 68, 0], 3);
      if (this.t > (this.again === 1 ? 42 : 56)) { if (this.again === 1) { this.again = 2; this.go('raise'); } else this.go('idle'); }
    }
    gulp() {
      this.show('gulp', this.t >> 3 & 1); if (this.t < 12) this.face();
      if (this.t === 14) PK.sfx('inhale');
      if (this.t > 14 && this.t < 100) { if (this.gap * this.dir > 0) this.w.wind = -this.dir * 0.82; if (this.t % 9 === 0) { const x = this.x + this.dir * range(90, 150); this.w.addFx('bit.mudd', x, this.y - range(8, 60), { vx: -this.dir * 2.6, vy: -0.1, life: 34 }); } if (this.swipe([22, -58, 50, -4], 3, { up: -3.8 })) { PK.sfx('chomp'); this.go('chew'); } }
      if (this.t > 106) this.go('idle');
    }
    chew() { this.show('idle', this.t >> 2 & 1); if (this.t > 46) this.go('idle'); }
    stagger() { this.w.wind = 0; super.stagger(); }
    counter() { this.again = 2; this.go('raise'); }
    over() { this.w.wind = 0; this.vx = 0; this.show('free', this.t < 170 ? this.t >> 5 & 1 : 2); if (this.t === 40) this.mood('heart', 100); if (this.t === 180) this.mood('zzz', 200); }
  }

  /* ---------- SIR CLACK, the duellist ----------
     Salutes first, and waits while you get up. Hit him during the salute and all that stops. */
  class Clack extends Boss {
    setup() { this.set = 'clack'; this.name = 'SIR CLACK'; this.hw = 18; this.h = 74; this.hp = 62; this.pts = 7000; this.calm = 'stand'; this.honour = true; this.limit = 5; this.core = 0.8; this.wait = 40; this.flights = 0; }
    boxes() { return [this.at([-27, -74, 20, 0]), this.at([-2, -84, 30, -50])]; }
    headY() { return this.y - 96; }
    begin() { this.go('salute'); PK.sfx('salute'); }
    guard(hit) {
      if (this.st === 'salute' && this.honour) { this.honour = false; this.mood('mad', 90); PK.sfx('alarm'); this.w.notice('YOU HIT HIM DURING THE SALUTE!'); return 1; }
      const front = hit.dir === -this.dir;
      if (this.st === 'guard' && front && !hit.low && hit.kind !== 'breath') { this.t = Math.min(this.t, 10); return 'block'; }
      if (this.st === 'idle' && front && !hit.low && hit.kind !== 'breath' && hit.kind !== 'shot' && chance(this.honour ? 0.45 : 0.55)) { this.go('guard'); return 'block'; }
      return worth(this.st === 'rest', !front || hit.low || this.st === 'scoop' && this.t > 32);
    }
    salute() { this.face(); this.show('salute', this.t >> 4 & 1); if (this.t > (this.honour ? 92 : 30)) this.go('idle'); }
    idle() {
      this.face(); const d = this.far, quick = this.honour ? 1 : 1.3;
      if (this.honour && this.hero.state === 'hurt') { this.go('mercy'); return; }
      if (d > 74) { this.walk(this.dir * 0.95 * quick); this.show('walk', this.t / 7 & 3); } else if (d < 40) { this.walk(-this.dir * 0.7); this.show('walk', 3 - (this.t / 7 & 3)); } else this.show('stand', this.t >> 4 & 1);
      if (this.t > this.wait / quick) { this.wait = range(34, 62); if (d < 52) this.go('scoop'); else if (d > 150 || (this.low < 0.6 && this.flights < 1 && chance(0.5))) this.go('rise'); else this.go('ready'); }
    }
    mercy() { this.vx = 0; this.show('stand', this.t >> 4 & 1); if (this.t > 54) this.go('idle'); }
    ready() { this.show('ready'); if (this.t < 12) this.face(); if (this.t === 1) this.mood('alert', 26); if (this.t > (this.honour ? 30 : 23)) { this.go('lunge'); PK.sfx('dash'); } }
    lunge() {
      this.show('lunge', this.t < 20 ? 0 : 1); this.touch = 0;
      if (this.t < 24 && !(this.gap * this.dir > 0 && this.far < 46)) this.walk(this.dir * 4.5);
      if (this.t < 26) this.swipe([14, -66, 86, -43], 3);
      if (this.t > 26) { this.touch = 2; this.go('rest'); }
    }
    rest() { this.show(this.t < 22 ? 'lunge' : 'stand', 1); if (this.t > 52) this.go('idle'); }
    scoop() { this.show('toss', this.t < 25 ? 0 : 1); if (this.t === 25) PK.sfx('swing2'); if (this.t >= 25 && this.t < 32) this.swipe([4, -58, 54, 0], 2, { up: -4.6 }); if (this.t > 54) this.go('idle'); }
    rise() { this.fly = true; this.flights++; this.face(); this.show('fly', this.t >> 1 & 1); if (this.t % 6 === 1) PK.sfx('buzz'); this.y += (FLOOR - 78 - this.y) * 0.07; this.x += clamp((this.hero.x - this.dir * 96 - this.x) * 0.04, -1.6, 1.6); if (this.t > 62) { const dx = this.hero.x - this.x, dy = this.hero.y - 12 - this.y, n = Math.hypot(dx, dy) || 1; this.dx = dx / n * 4.6; this.dy = Math.max(1.4, dy / n * 4.6); this.go('stoop'); this.mood('alert', 20); PK.sfx('dive'); } }
    stoop() { this.show('fly', this.t & 1); this.x += this.dx; this.y += this.dy; this.swipe([-20, -78, 66, 0], 3); const f = this.w.floorAt(this.x) || FLOOR, L = this.w.lock || [0, this.w.width]; this.x = clamp(this.x, L[0] + 18, L[1] - 18); if (this.y >= f) { this.y = f; this.fly = false; this.ground = true; this.w.shake = 9; this.w.addFx('dust', this.x, this.y); PK.sfx('thud'); this.go('rest'); this.flights = 0; } }
    think() { if (this.st === 'guard') { this.vx = 0; this.face(); this.show('guard'); if (this.t > 30) this.go(this.far < 60 ? 'scoop' : 'ready'); return; } super.think(); }
    stagger() { this.fly = false; this.touch = 2; super.stagger(); }
    counter() { this.face(); this.go(this.far < 64 ? 'scoop' : 'ready'); }
  }

  /* ---------- NIP & TUCK, the trouble ----------
     Sisters. Dodge their pincer and they crash into each other, and then it is somebody's fault. */
  class Ermine extends Boss {
    setup(o) { this.set = 'niptuck'; this.who = o.who; this.pair = o.pair; this.name = o.who; this.hw = 14; this.h = 26; this.hp = 42; this.pts = 1500; this.limit = 4; this.calm = 'stand'; this.keen = o.who === 'NIP'; this.gifts = [this.keen ? 'ember' : 'heart']; this.wait = 30; this.core = 0.9; }
    get tallNow() { return ['wait', 'idle', 'argue', 'hurt', 'dizzy', 'over'].includes(this.st); }
    boxes() { return this.tallNow ? [[this.x - 15, this.y - 44, this.x + 15, this.y]] : [[this.x - 26, this.y - 30, this.x + 26, this.y]]; }
    bite() { return this.tallNow ? [this.x - 7, this.y - 38, this.x + 7, this.y] : [this.x - 18, this.y - 24, this.x + 18, this.y]; }
    headY() { return this.y - 48; }
    guard() { return this.st === 'argue' ? 2 : 1; }
    counter() { this.go(this.keen ? 'jumping' : 'burrow'); }
    get alone() { return this.pair.other(this).st === 'dizzy'; }
    /* Out of reach only while she really is under the snow, or out cold. Worked out afresh every tick, so it can never stick. */
    think() { super.think(); this.ghost = this.st === 'dizzy' || this.st === 'over' || this.st === 'burrow' && this.t >= 20 && this.t < 120; }
    idle() { this.face(); this.touch = 0; this.show('stand', this.t >> 3 & 1); if (this.alone && this.t === 1) this.mood('sweat', 40); if (this.t > this.wait + (this.alone ? 24 : 0)) { this.touch = 1; this.pair.choose(this); } }
    sprint() { this.touch = 2; if (this.t === 1) this.goal = this.gap > 0 ? 1 : -1; this.dir = this.goal; this.show('run', this.t >> 2 & 3); if (this.t < 12) return; this.walk(this.goal * (this.keen ? 3 : 2.6)); const L = this.w.lock; if (this.x < L[0] + 26 || this.x > L[1] - 26 || this.t > 110) { this.wait = range(10, 28); this.go('idle'); } }
    toEdge() { const L = this.w.lock, gx = this.side < 0 ? L[0] + 26 : L[1] - 26, d = gx - this.x; this.touch = 0; if (Math.abs(d) > 5) { this.dir = Math.sign(d); this.walk(this.dir * 2.8); this.show('run', this.t >> 2 & 3); } else { this.face(); this.show('stand', this.t >> 2 & 1); } if (this.t > 140) this.pair.both('jumping'); }
    jumping() {
      if (this.t === 1) { this.face(); this.mood('alert', 20); } this.touch = this.t > 18 ? 2 : 0;
      if (this.t < 18) { this.show('run', 0); return; }
      if (this.t === 18) { this.vy = -3.9; this.jx = clamp(this.gap / 46, -3, 3) || this.dir; this.ground = false; PK.sfx('jump'); }
      this.walk(this.jx); this.show('leap'); if (this.ground && this.t > 22) { this.w.addFx('dust', this.x, this.y); this.wait = this.keen ? 18 : 40; this.go('idle'); }
    }
    burrow() {
      if (this.t < 20) { this.touch = 0; this.show('dig', this.t < 10 ? 0 : 1); if (this.t % 5 === 0) this.w.bits('ice', this.x, this.y - 4, 2, 6); return; }
      if (this.t < 96) { this.walk(clamp(this.gap * 0.1, -1.9, 1.9)); if (this.t % 7 === 0) this.w.addFx('bit.ice', this.x, this.y - 3, { vx: range(-0.7, 0.7), vy: -1.6, g: 0.14, life: 22 }); if (this.t > 44 && this.far < 6) this.t = 96; return; }
      if (this.t === 97) PK.sfx('tick'); if (this.t < 120) { if (this.t % 3 === 0) this.w.addFx('dust', this.x + range(-8, 8), this.y); return; }
      if (this.t === 120) { this.touch = 2; this.vy = -4.4; this.ground = false; this.face(); this.w.bits('ice', this.x, this.y - 6, 7); PK.sfx('drill'); }
      this.show('leap'); if (this.ground && this.t > 126) { this.wait = 46; this.go('idle'); }
    }
    argue() { this.touch = 0; this.dir = this.pair.other(this).x > this.x ? 1 : -1; this.show('argue', (this.t + (this.keen ? 8 : 0)) >> 3 & 1); if (this.t % 40 === (this.keen ? 1 : 20)) { this.mood('mad', 30); PK.sfx('squeak'); } if (this.t > 130) { this.wait = 10; this.go('idle'); } }
    dizzy() { this.touch = 0; this.show('dizzy', this.t >> 4 & 1); if (this.t % 90 === 1) this.mood('what', 70); }
    lose() { const w = this.w; this.hp = 0; this.go('dizzy'); this.ghost = true; w.stop = 10; w.shake = 14; w.boom(this.x, this.y - 24); w.addScore(this.pts, this.x, this.y - 50); PK.sfx('collar'); this.pair.fell(this); }
    draw(g) { if (this.st === 'burrow' && this.t >= 20 && this.t < 120) { PK.sprite(g, 'drift', this.t >> 3, this.x, this.y); return; } super.draw(g); }
    over() { this.show('free', this.t >> 4 & 1); this.dir = this.pair.other(this).x > this.x ? 1 : -1; if (this.t === 30) this.mood('heart', 90); }
  }
  /* The pair share one health bar and one bad idea at a time. */
  class Pair {
    constructor(w, x, y) { this.w = w; this.name = 'NIP & TUCK'; this.big = true; this.dead = false; this.hits = 0; const mk = (who, dx) => { const e = new Ermine(w, x + dx, y, { who, pair: this }); w.foes.push(e); return e; }; this.a = mk('NIP', 0); this.b = mk('TUCK', -34); this.max = this.a.max + this.b.max; }
    get hp() { return this.a.hp + this.b.hp; }
    get x() { return (this.a.x + this.b.x) / 2; }
    other(e) { return e === this.a ? this.b : this.a; }
    begin() { this.a.go('idle'); this.b.go('idle'); this.b.wait = 70; }
    both(st) { for (const e of [this.a, this.b]) if (e.st !== 'dizzy') e.go(st); }
    choose(e) {
      const o = this.other(e), alone = o.st === 'dizzy'; this.hits++;
      if (!alone && this.hits % 3 === 0 && o.st === 'idle') { e.side = e.x < o.x ? -1 : 1; o.side = -e.side; this.both('toEdge'); return; }
      e.go(chance(alone && !e.keen ? 0.25 : 0.6) ? (e.keen ? 'jumping' : 'burrow') : alone && chance(0.5) ? 'jumping' : 'sprint');      // a sister on her own forgets to hide
    }
    /* two sisters, one spot */
    watch() { const { a, b } = this; if (a.st === 'jumping' && b.st === 'jumping' && a.t > 24 && Math.abs(a.x - b.x) < 24 && Math.abs(a.y - b.y) < 26) { this.w.spark((a.x + b.x) / 2, a.y - 20, 'hit'); this.w.shake = 8; PK.sfx('bonk'); a.vy = b.vy = -1.5; const s = a.x < b.x ? -1 : 1; a.x += s * 12; b.x -= s * 12; this.both('argue'); } }
    fell() { if (this.a.st === 'dizzy' && this.b.st === 'dizzy') { for (const e of [this.a, this.b]) { e.st = 'over'; e.t = 0; } this.w.bits('collar', this.x, this.a.y - 30, 12, 20); this.w.bossDown(this); } }
  }

  /* ---------- BRAMBULL, the bully ----------
     Charges at everything. Get above him and he meets the wall instead. */
  class Brambull extends Boss {
    setup() { this.set = 'brambull'; this.name = 'BRAMBULL'; this.hw = 38; this.h = 72; this.hp = 96; this.pts = 8000; this.limit = 7; this.wait = 40; this.core = 0.72; }
    boxes() { return this.st === 'stuck' ? [this.at([-42, -62, 46, 0]), this.at([30, -40, 84, 0])] : this.st === 'charge' ? [this.at([-44, -64, 70, 0])] : [this.at([-42, -70, 42, 0]), this.at([24, -78, 68, -28])]; }
    bite() { return this.at([-28, -44, 40, 0]); }
    headY() { return this.y - 98; }
    guard(hit) { if (this.st === 'charge' && hit.dir === -this.dir && hit.kind !== 'breath') return 'block'; return worth(this.st === 'stuck', this.st === 'stomp' && this.t > 34 || this.st === 'throwing' && this.t > 28 || hit.dir === this.dir); }
    idle() {
      this.touch = 0; this.face(); this.show('idle', this.t >> 4 & 1); const mad = this.low < 0.4;
      if (this.hero.state === 'hurt' && this.t === 6) { this.mood('note', 50); PK.sfx('laugh'); }
      if (this.t > this.wait) { this.wait = mad ? 22 : range(32, 54); this.turns = mad ? 1 : 0; this.touch = 2; this.go(this.far < 74 && chance(0.6) ? 'throwing' : chance(0.3) ? 'stomp' : 'paw'); }
    }
    paw() { this.touch = 0; this.show('paw', this.t >> 3 & 1); if (this.t < 30) this.face(); if (this.t === 1) { this.mood('mad', 50); PK.sfx('rev'); } if (this.t % 8 === 0) this.w.addFx('dust', this.x - this.dir * 20, this.y); if (this.t > (this.turns === 2 ? 20 : 48)) { this.go('charge'); PK.sfx('dash'); } }
    charge() {
      this.touch = 0; this.show('charge', this.t >> 2 & 3); this.walk(this.dir * (this.low < 0.4 ? 4.8 : 4.3)); if (this.t % 9 === 0) { this.w.addFx('dust', this.x - this.dir * 34, this.y); PK.sfx('step'); }
      this.swipe([-26, -44, 74, 0], 3, { up: -3.6 });
      if (this.t > 4 && this.stopped === 'wall') { this.stopped = null; this.w.shake = 22; PK.sfx('bigboom'); if (this.turns === 1) { this.turns = 2; this.dir = -this.dir; this.go('paw'); this.t = 1; } else { this.go('stuck'); this.mood('what', 90); } }
    }
    stuck() { this.touch = 0; this.show('stuck', this.t >> 4 & 1); if (this.t % 30 === 0) this.w.bits('ice', this.x + this.dir * 50, this.y - 8, 2, 6); if (this.t > 105) { this.dir = -this.dir; this.go('idle'); } }
    throwing() { this.show('toss', this.t < 20 ? 0 : 1); if (this.t < 10) this.face(); if (this.t === 20) { PK.sfx('swing2'); this.w.lob('snow', this.x + this.dir * 70, this.y - 70, this.hero.x + this.dir * 30, this.hero.y - 20, 54); } if (this.t >= 20 && this.t < 28) this.swipe([10, -96, 86, -8], 2, { up: -4.4 }); if (this.t > 54) this.go('idle'); }
    stomp() {
      this.touch = 0; this.show('stomp', this.t < 32 ? 0 : 1); if (this.t < 14) this.face();
      if (this.t === 32) { this.w.shake = 24; PK.sfx('thud'); const L = this.w.lock, n = this.low < 0.5 ? 6 : 4; for (let i = 0; i < n; i++) { const x = i === 0 ? this.hero.x : range(L[0] + 24, L[1] - 24); const s = this.w.shoot('icicle', x, 26, 0, 0.4); s.delay = 12 + i * 13; } this.w.shoot('wave', this.x + this.dir * 44, this.y, this.dir * 2.5, 0); }
      if (this.t > 74) this.go('idle');
    }
    stagger() { if (this.st === 'stuck') return; super.stagger(); }
    counter() { this.face(); this.touch = 2; this.go(this.far < 90 ? 'throwing' : 'paw'); }
  }

  /* ---------- WALDROK, asleep ----------
     Not a boss. Not even in your way. Entirely your fault if he wakes up. */
  class Waldrok extends Boss {
    setup() { this.set = 'waldrok'; this.name = 'WALDROK'; this.hw = 40; this.h = 52; this.hp = 40; this.pts = 5000; this.st = 'nap'; this.touch = 0; this.limit = 7; this.wait = 40; }
    boxes() { return [this.at([-52, -56, 40, 0])]; }
    headY() { return this.y - (this.st === 'nap' ? 54 : 68); }
    guard() { if (this.st === 'nap') { this.go('roar'); this.mood('mad', 60); this.w.mini = this; this.w.woke = true; this.touch = 2; this.w.notice('YOU WOKE WALDROK'); return 1; } return worth(this.st === 'rear', this.st === 'slam' && this.t > 8); }
    nap() { this.dir = -1; this.show('sleep', this.t >> 5 & 1); if (this.t % 120 === 1) this.mood('zzz', 110); }
    roar() { this.show('yell', this.t >> 2 & 1); this.face(); if (this.t === 2) { PK.sfx('roar'); this.w.shake = 18; } if (this.t === 30) for (let i = 0; i < 3; i++) this.w.lob('snow', this.x + this.dir * 34, this.y - 50, this.hero.x + (i - 1) * 44, FLOOR, 50 + i * 10); if (this.t > 60) this.go('idle'); }
    idle() { this.face(); this.walk(this.far > 56 ? this.dir * 0.8 : 0); this.show('crawl', this.t >> 3 & 3); if (this.t > this.wait) { this.wait = range(40, 70); this.go(this.far < 130 && chance(0.65) ? 'rear' : 'roar'); } }
    rear() { this.show('rear', this.t < 16 ? 0 : 1); if (this.t > 34) this.go('slam'); }
    slam() { this.show('slam', this.t < 14 ? 0 : 1); if (this.t === 1) { this.w.shake = 16; PK.sfx('thud'); for (const s of [-1, 1]) this.w.shoot('wave', this.x + s * 44, this.y, s * 2.2, 0); } if (this.t < 8) this.swipe([10, -50, 56, 0], 3); if (this.t > 44) this.go('idle'); }
    counter() { this.go('rear'); }
    done() { this.w.mini = null; this.w.drop('ember', this.x - 20, this.y - 40); this.w.drop('heart', this.x + 20, this.y - 40); }
    over() { this.show('free', this.t < 160 ? this.t >> 5 & 1 : 2); if (this.t === 40) this.mood('heart', 90); if (this.t % 200 === 199) this.mood('zzz', 150); }
  }

  /* ---------- STRIXA, the sneak ----------
     Always trying to get behind you. Look her in the eye and she loses her nerve. */
  class Strixa extends Boss {
    setup() { this.set = 'strixa'; this.name = 'STRIXA'; this.hw = 18; this.h = 60; this.hp = 66; this.pts = 9000; this.fly = true; this.calm = 'perch'; this.limit = 5; this.wait = 70; this.moves = 0; this.lamps = 2; }
    boxes() { return [this.at([-20, -74, 20, -2])]; }
    bite() { return this.at([-14, -56, 14, -4]); }
    headY() { return this.y - 80; }
    begin() { this.go('idle'); }
    guard() { return worth(this.st === 'roost', true); }
    get watched() { return Math.sign(this.x - this.hero.x) === this.hero.dir; }
    hover(tx, ty, v = 2.1) { this.x += clamp((tx - this.x) * 0.06, -v, v); this.y += clamp((ty + Math.sin(this.t / 11) * 4 - this.y) * 0.07, -2.4, 2.4); const L = this.w.lock || [this.w.cam, this.w.cam + W]; this.x = clamp(this.x, L[0] + 20, L[1] - 20); }
    idle() {
      this.touch = 0; const h = this.hero; this.hover(h.x - h.dir * 104, FLOOR - 74); this.face(); this.show('fly', this.t >> 2 & 3); if (this.t % 26 === 1) PK.sfx('flap');
      if (this.lamps === 2 && this.low < 0.75 || this.lamps === 1 && this.low < 0.4) { this.lamps--; this.go('hoot'); return; }
      if (this.t > this.wait) { this.wait = this.low < 0.4 ? range(28, 50) : range(46, 78); this.moves++; if (this.moves > 2) { this.moves = 0; this.go('settle'); } else this.go(this.watched && !this.w.dark ? 'blow' : 'lean'); }
    }
    hoot() { this.hover(this.w.lock[0] + W / 2, FLOOR - 96); this.show('tilt', this.t >> 4 & 1); if (this.t === 20 || this.t === 44) PK.sfx('hoot'); if (this.t === 50) { this.w.dark = this.w.darkFull = 460; PK.sfx('dark'); } if (this.t > 80) this.go('idle'); }
    lean() { this.face(); this.show('gust', 0); this.hover(this.x, FLOOR - 84); if (this.t === 1) { PK.sfx('hoot'); this.mood('alert', 28); } if (this.t > 35) { this.fx = this.x; this.fy = this.y; this.tx = clamp(this.hero.x + this.hero.vx * 14, this.w.lock[0] + 30, this.w.lock[1] - 30); this.dir = Math.sign(this.tx - this.x) || 1; this.go('swoop'); PK.sfx('dive'); } }
    swoop() {
      const k = this.t / 48, end = clamp(this.tx + this.dir * 110, this.w.lock[0] + 22, this.w.lock[1] - 22); this.x = this.fx + (end - this.fx) * k; this.y = this.fy + Math.sin(Math.min(1, k) * Math.PI) * (FLOOR + 2 - this.fy); this.show(k < 0.62 ? 'dive' : 'fly', k < 0.62 ? 0 : this.t >> 2);
      if (k > 0.2 && k < 0.85) this.swipe([-22, -56, 28, 4], this.low < 0.5 ? 3 : 2); if (k >= 1) this.go('idle');
    }
    blow() { this.face(); this.hover(this.x, FLOOR - 66); this.show('gust', this.t % 20 < 10 ? 0 : 1); if (this.t > 16) this.w.wind = this.dir * 0.62; if (this.t % 20 === 10 && this.t > 16) { PK.sfx('flap'); this.w.addFx('gust', this.x + this.dir * 40, this.y - 30, { vx: this.dir * 3, flip: this.dir < 0, life: 22 }); const a = Math.atan2(this.hero.y - 26 - (this.y - 34), this.gap); for (const s of this.low < 0.5 ? [-0.28, 0, 0.28] : [-0.16, 0.16]) this.w.shoot('feather', this.x + this.dir * 18, this.y - 34, Math.cos(a + s) * 2.4, Math.sin(a + s) * 2.4); } if (this.t > 84) { this.w.wind = 0; this.go('idle'); } }
    settle() { const L = this.w.lock, tx = this.hero.x > L[0] + W / 2 ? L[0] + 62 : L[1] - 62; if (this.t < 200 && (Math.abs(tx - this.x) > 6 || this.y < FLOOR - 3)) { this.hover(tx, Math.abs(tx - this.x) > 40 ? FLOOR - 60 : FLOOR + 2, 2.6); this.show('fly', this.t >> 2 & 3); return; } this.y = FLOOR; this.go('roost'); }
    roost() { this.y = FLOOR; this.dir = this.gap > 0 ? 1 : -1; this.show(this.t % 60 < 40 ? 'perch' : 'tilt', this.t >> 4 & 1); if (this.t === 1) this.mood(this.watched ? 'sweat' : 'note', 60); if (this.t > 110) this.go('idle'); }
    reel() { this.show('hurt'); this.y = Math.min(FLOOR, this.y + 1); if (this.t > 26) { this.moves = 0; this.go('idle'); } }
    think() { this.w.wind = 0; if (this.st === 'wait') this.y = PK.near(this.y, FLOOR, 2); super.think(); }
    over() { this.y = PK.near(this.y, FLOOR, 1.6); this.face(); if (this.y < FLOOR) this.show('fly', this.t >> 2 & 3); else this.show('free', this.t % 90 < 60 ? 0 : 1); if (this.t === 70) this.mood('heart', 100); }
    lose() { super.lose(); this.fly = true; }
    /* two lamps in the dark */
    eyes(g, cam) { if (this.st === 'over' || this.ghost) return; const x = Math.round(this.x) - cam, y = Math.round(this.y) - 53, blink = this.w.t % 130 < 6; if (Math.abs(this.x - this.hero.x) < 40) return; g.fillStyle = this.st === 'lean' ? PK.C.red : PK.C.gold; for (const d of [-9, 5]) g.fillRect(x + d, y + (blink ? 2 : 0), 6, blink ? 1 : 5); g.fillStyle = PK.C.black; if (!blink) for (const d of [-9, 5]) g.fillRect(x + d + (this.dir > 0 ? 3 : 1), y + 1, 2, 3); }
  }

  /* ---------- THE WARDEN ----------
     Watches what you do most, and builds a plate for it. So do something else. */
  const HABIT = { punch: 'PUNCHES', kick: 'KICKS', tail: 'LOW HITS', air: 'JUMP HITS', breath: 'BREATH' };
  class Warden extends Boss {
    setup() { this.set = 'warden'; this.name = 'THE WARDEN'; this.hw = 30; this.h = 104; this.hp = 88; this.pts = 20000; this.limit = 8; this.wait = 40; this.nextScan = 260; this.plate = null; this.broken = false; this.help = 0; this.core = 0.75; this.touch = 1; }
    boxes() { return [this.at([-34, -96, 30, 0]), this.at([-10, -124, 28, -92])]; }
    headY() { return this.y - 128; }
    kindOf(hit) { return hit.kind.replace(/\d/, '').replace('claw', 'punch').replace('airpunch', 'air').replace('airkick', 'air').replace('rush', 'tail'); }
    guard(hit) { const k = this.kindOf(hit); if (this.plate && k === this.plate) { this.w.mood('note', this, 30); return 'block'; } return worth(this.st === 'clamp' && this.t > 9 || this.broken && (k === 'air' || k === 'breath'), this.st === 'pole' && this.t > 14 || this.st === 'crack'); }
    pace() { return this.broken ? 0.84 : 1; }
    counter() { this.face(); this.go(this.far < 70 ? 'stomp' : 'poleUp'); }
    think() {
      if (this.st !== 'wait' && this.st !== 'over') {
        if (this.plate && --this.plateT <= 0) this.plate = null; if (this.nextScan > 0) this.nextScan--;
        if (!this.broken && this.low < 0.46) { this.broken = true; this.plate = null; this.go('crack'); }
        if (this.broken && ++this.help % 330 === 0) PK.sendFriend(this.w, this);
      }
      super.think();
    }
    idle() {
      this.face(); const d = this.far, b = this.broken; if (d > 76) { this.walk(this.dir * (b ? 1 : 0.7)); this.show(b ? 'bwalk' : 'walk', this.t / (b ? 6 : 8) & 3); } else this.show(b ? 'broken' : 'idle', this.t >> 4 & 1);
      if (this.vx && this.t % 16 === 0) PK.sfx('step');
      if (this.t > this.wait * this.pace()) {
        this.wait = range(44, 70); if (!b && this.nextScan <= 0) return this.go('scan');
        if (this.w.foes.filter(f => !f.big).length < 1 && chance(b ? 0.14 : 0.24)) return this.go('release');
        this.go(d < 52 ? (chance(0.6) ? 'stomp' : 'clampUp') : d < 112 ? pick(['clampUp', 'poleUp', 'poleUp', 'stomp']) : pick(['poleUp', 'stomp', 'dash']));
      }
    }
    scan() {
      this.face(); this.show('scan', this.t >> 2 & 1); if (this.t % 8 === 1) PK.sfx('scan'); this.beam = true;
      if (this.t === 56) { const u = this.hero.used, k = Object.keys(u).sort((p, q) => u[q] - u[p])[0] || 'punch'; this.plate = k; this.plateT = 430; this.nextScan = 640; this.hero.used = {}; this.w.notice('HABIT LOGGED: ' + HABIT[k] + ' BLOCKED'); PK.sfx('alarm'); }
      if (this.t > 72) { this.beam = false; this.go('idle'); }
    }
    poleUp() { this.show('snare', 0); if (this.t < 16) this.face(); if (this.t === 1) PK.sfx('rev'); if (this.t > 40 * this.pace()) this.go('pole'); }
    pole() { this.show('snare', 1); if (this.t === 1) PK.sfx('swing2'); if (this.t < 14) { if (this.t < 7) this.walk(this.dir * 2.6); if (this.swipe([34, -70, 112, -45], 2) && !this.hero.snare && this.hero.hp > 0) { this.hero.inv = 0; this.hero.snag(null); this.hero.inv = 60; } } if (this.t > 50 * this.pace()) this.go('idle'); }
    clampUp() { this.show('clamp', 0); if (this.t < 16) this.face(); if (this.t === 1) PK.sfx('rev'); if (this.t > 42 * this.pace()) this.go('clamp'); }
    clamp() { this.show('clamp', 1); if (this.t === 1) { PK.sfx('clang'); this.w.shake = 12; this.w.addFx('dust', this.x + this.dir * 72, this.y); } if (this.t < 9) this.swipe([26, -66, 96, 0], 3); if (this.t > 60 * this.pace()) this.go('idle'); }
    stomp() { this.show('stomp', this.t < 28 * this.pace() ? 0 : 1); if (this.t < 10) this.face(); const k = Math.round(28 * this.pace()); if (this.t === k) { this.w.shake = 20; PK.sfx('thud'); for (const s of [-1, 1]) this.w.shoot('wave', this.x + s * 40, this.y, s * (this.broken ? 2.9 : 2.4), 0); } if (this.t > k && this.t < k + 6) this.swipe([4, -40, 46, 0], 3); if (this.t > k + 36 * this.pace()) this.go('idle'); }
    dash() { this.show(this.broken ? 'bwalk' : 'walk', this.t >> 2 & 3); if (this.t < 16) { this.face(); if (this.t === 1) this.mood('alert', 20); return; } this.walk(this.dir * 3); if (this.t % 7 === 0) PK.sfx('step'); if (this.far < 50 || this.t > 60) this.go(chance(0.5) ? 'stomp' : 'clampUp'); }
    release() { this.show('scan', this.t >> 3 & 1); if (this.t === 24) { PK.sfx('alarm'); PK.spawn(this.w, chance(0.7) ? 'lasso' : 'sentry', chance(0.5) ? this.w.lock[0] + 20 : this.w.lock[1] - 20, FLOOR, {}); } if (this.t > 46) this.go('idle'); }
    crack() { this.armor = true; this.show('hurt'); if (this.t % 9 === 1) { this.w.boom(this.x + range(-26, 26), this.y - range(30, 110)); this.w.bits('metal', this.x, this.y - 74, 4, 14); this.w.shake = 10; } if (this.t === 40) this.w.notice('THE HATCH IS OPEN! JUMP HITS X2'); if (this.t > 76) { this.armor = false; this.poise = 0; this.go('idle'); } }
    over() { this.show('dead'); if (this.t < 150 && this.t % 10 === 1) { this.w.boom(this.x + range(-34, 34), this.y - range(8, 90), this.t % 30 === 1); this.w.shake = 10; } if (this.t === 60) { this.chute = { x: this.x, y: this.y - 80 }; } if (this.chute) { this.chute.x += 0.7; this.chute.y -= 0.8; } }
    draw(g) {
      super.draw(g);
      if (this.beam && this.st === 'scan') { g.fillStyle = PK.C.red; const x = this.x + this.dir * 22, y = this.y - 106, hx = this.hero.x, hy = this.hero.y - 62 * ((this.t % 28) / 28); for (let i = 0; i < 40; i++) if ((i + this.t) % 3) g.fillRect(Math.round(x + (hx - x) * i / 40), Math.round(y + (hy - y) * i / 40), 1, 1); g.fillRect(Math.round(hx - 18), Math.round(hy), 36, 1); }
      if (this.chute) PK.sprite(g, 'jet.chute', this.t >> 3, this.chute.x, this.chute.y);
    }
  }

  /* Everybody you set free comes back for the last fight, one at a time. */
  const CREW = [
    ['strixa.fly', 4, 116, (w) => w.drop('heart', w.hero.x + w.hero.dir * 30, 40)],
    ['clack.fly', 2, 150, null], ['brambull.charge', 4, FLOOR, null], ['ink.aim', 2, FLOOR, 'cannon'], ['mudge.walk', 4, FLOOR, 'mud'],
  ];
  class Friend extends PK.Foe {
    init(o) { const [a, n, y, act] = CREW[o.i % CREW.length]; Object.assign(this, { a, n, act, y, ghost: true, big: true, fly: true, touch: 0, boss: o.boss, dir: o.boss.x > this.w.hero.x ? 1 : -1, shy: act === 'cannon' || act === 'mud' }); const L = this.w.lock; this.x = this.dir > 0 ? L[0] - 90 : L[1] + 90; this.pose = a; }
    tick() {
      this.t++; const w = this.w, b = this.boss, L = w.lock; this.frame = this.t >> 2;
      if (this.t === 4) { PK.sfx('free'); w.notice('A FRIEND JOINS IN!'); }
      if (this.shy) { const stop = this.dir > 0 ? L[0] + 4 : L[1] - 4; if (!this.shot) { this.x = PK.near(this.x, stop, 2); if (this.x === stop) this.shot = this.t; } else if (this.t === this.shot + 26) { PK.sfx('cannon'); for (let i = 0; i < 2; i++) { const s = w.lob(this.act, this.x + this.dir * 44, this.y - 76, b.x, b.y - 40, 50 + i * 12); s.team = 'hero'; s.dmg = 2; } } else if (this.t > this.shot + 60) { this.x -= this.dir * 2; if (this.t > this.shot + 140) this.dead = true; } if (this.act === 'cannon') this.frame = this.shot && this.t > this.shot + 26 ? 1 : 0; return; }
      this.x += this.dir * (this.act ? 2.6 : 4.2);
      if (!this.shot && Math.abs(this.x - b.x) < 40) { this.shot = 1; if (this.act) this.act(w); else if (b.st !== 'over') { b.hurt({ dmg: 4, kind: 'friend', dir: this.dir }); w.shake = 12; w.spark(b.x, b.y - 60, 'hit'); PK.sfx('hit2'); } }
      if (this.x < L[0] - 130 || this.x > L[1] + 130) this.dead = true;
    }
    draw(g) { PK.sprite(g, this.pose, this.frame, this.x, this.y, this.dir < 0); }
  }
  PK.sendFriend = (w, boss) => { w.friends = (w.friends || 0) + 1; w.foes.push(new Friend(w, 0, FLOOR, { i: w.friends - 1, boss })); };

  Object.assign(PK.KIND, { ink: Ink, mudge: Mudge, clack: Clack, brambull: Brambull, waldrok: Waldrok, strixa: Strixa, warden: Warden });
  const plain = PK.spawn;
  PK.spawn = (w, type, x, y, o) => type === 'niptuck' ? new Pair(w, x, y) : plain(w, type, x, y, o);
})();
