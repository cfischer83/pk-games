/* hero.js - the two monsters you can play. */
(function () {
  'use strict';
  const PK = window.PK, { clamp, touching } = PK;

  /* A move is a list of beats: [animation, frame, ticks, hit box or null].
     Hit boxes are measured from the sprites, facing right, relative to the feet. */
  const HERO = PK.HERO = {
    brimstoke: {
      name: 'BRIMSTOKE', blurb: 'DRAGON', icon: 'icon.dragon', set: 'brimstoke', hp: 22, speed: 1.35, jump: 4.6, glide: 46, tall: 60, low: 40, meter: 'FIRE',
      moves: {
        punch:  { beats: [['punch1', 0, 4], ['punch1', 1, 7, [4, -48, 42, -16]], ['punch1', 2, 5]], dmg: 1, next: 'punch2', push: 1, sfx: 'swing' },
        punch2: { beats: [['punch2', 0, 3], ['punch2', 1, 8, [4, -52, 45, -18]], ['punch2', 2, 7]], dmg: 1.5, next: 'punch', push: 2, sfx: 'swing' },
        kick:   { beats: [['kick', 0, 7], ['kick', 1, 9, [2, -44, 44, -4]], ['kick', 2, 8]], dmg: 2.5, push: 3.4, heavy: true, sfx: 'swing2' },
        tail:   { beats: [['tail', 0, 6, [-70, -22, -8, -1]], ['tail', 1, 5, [-10, -24, 40, -1]], ['tail', 2, 7, [8, -22, 70, -1]], ['tail', 3, 5, [-40, -24, 10, -1]], ['crouch', 0, 7]], dmg: 3, push: 3, heavy: true, low: true, spin: true, sfx: 'spin' },
        airpunch: { beats: [['airpunch', 0, 4], ['airpunch', 1, 11, [2, -48, 42, -8]]], dmg: 2, push: 2, air: true, sfx: 'swing' },
        airkick:  { beats: [['airkick', 0, 3], ['airkick', 1, 60, [0, -28, 32, 4]]], dmg: 2, push: 2, air: true, pogo: true, sfx: 'swing2' },
        breath: { beats: [['breath', 0, 14], ['breath', 1, 6], ['breath', 2, 6], ['breath', 1, 6], ['breath', 2, 6], ['breath', 1, 6], ['breath', 2, 6], ['breath', 1, 6], ['punch1', 2, 6]], breath: true, cost: 50, sfx: 'inhale' },
      },
    },
    kodiak: {
      name: 'KODIAK', blurb: 'BEAR', icon: 'icon.bear', set: 'kodiak', hp: 22, speed: 1.2, jump: 4.35, glide: 0, tall: 49, low: 32, meter: 'ROAR',
      moves: {
        punch:  { beats: [['claw1', 0, 3], ['claw1', 1, 6, [2, -48, 41, -14]], ['claw1', 2, 4]], dmg: 1, next: 'claw2', push: 1, sfx: 'swing' },
        claw2:  { beats: [['claw2', 0, 3], ['claw2', 1, 6, [2, -52, 45, -16]], ['claw2', 2, 4]], dmg: 1, next: 'claw3', push: 1, sfx: 'swing' },
        claw3:  { beats: [['claw3', 0, 6], ['claw3', 1, 8, [2, -50, 44, -2]], ['claw3', 2, 10]], dmg: 2, push: 3, heavy: true, sfx: 'swing2' },
        kick:   { beats: [['air', 0, 9], ['pound', 0, 4, [-26, -40, 40, 0]], ['pound', 1, 7, [-44, -26, 54, 0]], ['pound', 2, 16]], dmg: 3, push: 3, heavy: true, quake: 1, low: true, sfx: 'swing2' },
        tail:   { beats: [['low', 0, 4], ['low', 1, 7, [0, -30, 44, -1]], ['low', 0, 5]], dmg: 2, push: 2, low: true, heavy: true, sfx: 'swing' },
        rush:   { beats: [['rush', 0, 5], ['rush', 1, 6, [0, -42, 42, -2]], ['rush', 2, 6, [0, -42, 42, -2]], ['rush', 3, 6, [0, -42, 42, -2]], ['rush', 1, 6, [0, -42, 42, -2]], ['crouch', 0, 9]], dmg: 2, push: 3, low: true, heavy: true, dash: 3.1, guard: true, sfx: 'spin' },
        airpunch: { beats: [['air', 0, 4], ['air', 1, 12, [0, -52, 42, -6]]], dmg: 2, push: 2, air: true, sfx: 'swing' },
        airkick:  { beats: [['air', 0, 4], ['pound', 0, 90, [-12, -36, 38, 4]]], dmg: 2, push: 2, air: true, slam: true, sfx: 'swing2' },
        breath: { beats: [['roar', 0, 16], ['roar', 1, 7], ['roar', 2, 7], ['roar', 1, 7], ['roar', 2, 7], ['roar', 1, 7], ['roar', 0, 8]], roar: true, cost: 50, sfx: 'inhale' },
      },
    },
  };

  /* which method runs in which state */
  const DO = { free: 'free', move: 'attack', hurt: 'hurting', down: 'fainting', asleep: 'dozing', win: 'cheering' };
  const LAND = { beats: [['pound', 1, 6], ['pound', 2, 10]], dmg: 0 };

  class Hero {
    constructor(world, kind, x, y) {
      const k = HERO[kind];
      Object.assign(this, { w: world, kind, k, x, y, vx: 0, vy: 0, dir: 1, hw: 12, h: k.tall, hp: k.hp, max: k.hp, heat: 100, ground: true, on: null, state: 'free', pose: 'idle', frame: 0, t: 0, walk: 0,
        move: null, beat: 0, bt: 0, seen: new Set(), inv: 60, coyote: 0, drop: 0, glide: 0, chain: 0, wait: { up: 0, punch: 0, kick: 0, fire: 0 }, snare: 0, shakes: 0, ward: false, used: {} });
    }
    box() { const d = this.pose === 'crouch' || (this.move && this.move.low) ? this.k.low : this.state === 'asleep' ? 20 : this.k.tall; return [this.x - 13, this.y - d, this.x + 13, this.y - 1]; }
    headY() { return this.y - (this.pose === 'crouch' ? this.k.low + 8 : this.k.tall + 6); }
    heal(n) { this.hp = Math.min(this.max, this.hp + n); this.w.mood('heart', this, 40); }
    say(m, t) { this.w.mood(m, this, t); }

    /* ---------- being hit ---------- */
    hurt(dmg, from, o = {}) {
      if (this.inv > 0 || this.ward || this.state === 'asleep' || this.state === 'win' || this.w.won) return false;      // ward: nobody gets hit during a speech
      if (this.move && this.move.guard && !o.pierce) dmg = Math.max(1, dmg - 1);
      this.hp -= dmg; this.move = null; this.state = 'hurt'; this.t = 0; this.inv = 84; this.stunned = 22 + (dmg > 2 ? 8 : 0); this.w.lastHurt = this.w.t;
      const d = Math.sign(this.x - from) || -this.dir; this.dir = -d; this.vx = d * (dmg > 2 ? 2.4 : 1.7) * (this.kind === 'kodiak' ? 0.75 : 1); this.vy = o.up || (dmg > 2 ? -3 : -1.8); this.ground = false;
      this.w.stop = 5; this.w.shake = Math.max(this.w.shake, dmg > 2 ? 12 : 7); this.w.addFx('spark', this.x - d * 8, this.y - 36, { rate: 3 }); PK.sfx('ouch');
      if (this.hp <= 0) { this.hp = 0; this.state = 'down'; this.vy = -3; PK.sfx('down'); }
      return true;
    }
    /* A dog-catcher got hold of us: slow, no breath, until it is shaken off. */
    snag(by) { if (this.snare > 0 || this.inv > 0 || this.state === 'asleep' || this.w.won) return false; this.snare = 240; this.shakes = 6; this.snagBy = by; this.say('mad', 40); PK.sfx('snare'); return true; }

    start(name) {
      const m = this.k.moves[name]; if (!m) return false;
      if (m.cost) { if (this.heat < m.cost || this.snare) { PK.sfx('fizzle'); this.w.addFx('dust', this.x + this.dir * 34, this.y - 40); this.wait.fire = 0; return false; } this.heat -= m.cost; }
      this.move = m; this.moveName = name; this.beat = 0; this.bt = 0; this.seen = new Set(); this.state = 'move'; this.wait.punch = this.wait.kick = this.wait.fire = 0;
      if (this.ground && !m.dash) this.vx = 0;
      PK.sfx(m.sfx); return true;
    }
    reach([x0, y0, x1, y1]) { const d = this.dir; return [this.x + (d > 0 ? x0 : -x1), this.y + y0, this.x + (d > 0 ? x1 : -x0), this.y + y1]; }

    /* ---------- one tick ---------- */
    update() {
      const I = PK.input, wait = this.wait; this.t++;
      if (this.inv > 0 && this.state !== 'hurt') this.inv--;
      if (this.drop > 0) this.drop--;
      for (const n in wait) if (wait[n] > 0) wait[n]--;
      this.remember();
      this.heat = Math.min(100, this.heat + 0.075); this.fire = 0;
      if (this.snare > 0) this.struggle(I);
      this[DO[this.state]](I);
      this.physics();
    }
    /* A press is good for a few ticks, so a slightly early one still works. */
    remember() { for (const n in this.wait) if (PK.input.hit[n]) this.wait[n] = 9; }
    struggle(I) {
      this.snare--;
      if (I.hit.punch || I.hit.kick || I.hit.fire || I.hit.left || I.hit.right) { this.shakes--; this.w.shake = 3; PK.sfx('tick'); }
      if (this.shakes <= 0 || this.snare === 0) { const off = this.shakes <= 0; this.snare = 0; if (this.snagBy) { if (off) this.snagBy.shaken(); else { this.snagBy.letGo(); this.hurt(2, this.x + this.dir); } } this.snagBy = null; if (off) { this.w.boom(this.x, this.y - this.k.tall); this.inv = Math.max(this.inv, 40); } }
    }
    free(I) {
      const wait = this.wait, w = this.w, sp = this.k.speed * (this.snare ? 0.55 : 1);
      const dx = (I.down.right ? 1 : 0) - (I.down.left ? 1 : 0), duck = this.ground && I.down.down;
      this.coyote = this.ground ? 8 : Math.max(0, this.coyote - 1);
      if (dx) this.dir = dx;
      /* attacks first, so a held direction never eats a button */
      if (this.ground) {
        if (wait.fire > 0) { if (duck) { if (this.start(this.k.moves.rush ? 'rush' : 'tail')) return; } else if (this.start('breath')) return; }
        if (wait.kick > 0) { if (this.start(duck ? 'tail' : 'kick')) return; }
        if (wait.punch > 0) { if (this.start(duck ? 'tail' : this.chain > 0 && this.nextPunch ? this.nextPunch : 'punch')) return; }
      } else {
        if (wait.kick > 0) { if (this.start('airkick')) return; }
        if (wait.punch > 0 || wait.fire > 0) { if (this.start('airpunch')) return; }
      }
      if (this.chain > 0) this.chain--;
      if (wait.up > 0 && this.coyote > 0) {
        if (duck && this.on === 'ledge') { this.drop = 12; this.ground = false; this.y += 2; this.coyote = 0; wait.up = 0; }
        else { this.vy = -this.k.jump; this.ground = false; this.coyote = 0; wait.up = 0; this.glide = this.k.glide; this.rising = true; w.addFx('dust', this.x, this.y); PK.sfx('jump'); }
      }
      if (duck && this.ground) { this.vx = this.slip(0); this.pose = 'crouch'; this.frame = 0; return; }
      if (this.ground) {
        this.vx = this.slip(dx * sp);
        if (dx) { this.walk += Math.abs(this.vx) * 0.105; if (Math.floor(this.walk) % 3 === 0 && Math.floor(this.walk - Math.abs(this.vx) * 0.105) % 3 !== 0) { PK.sfx('step'); } this.pose = 'walk'; this.frame = Math.floor(this.walk) % 6; }
        else { this.pose = 'idle'; this.frame = this.t >> 4 & 1; }
      } else { this.vx = PK.near(this.vx, dx * sp * 1.12, 0.13); this.air(I); this.pose = 'jump'; this.frame = this.vy < 0.4 ? 0 : 1; }
    }
    /* Snowfields are slippery. */
    slip(want) { return this.w.ice && this.on === 'land' ? PK.near(this.vx, want, want ? 0.07 : 0.035) : want; }
    air(I) {
      if (this.rising && !I.down.up && this.vy < -1.7) this.vy = -1.7;
      if (this.vy >= 0) this.rising = false;
      if (this.vy > 0.9 && I.down.up && this.glide > 0) { this.glide--; this.vy = 0.9; this.gliding = true; } else this.gliding = false;
    }
    physics() {
      const w = this.w; if (this.state === 'asleep') return;
      for (const b of w.belts) if (this.ground && this.on === 'land' && this.x > b.x0 && this.x < b.x1) w.slide(this, b.v, false);
      if (w.wind && this.state !== 'win') w.slide(this, w.wind, false);
      const stop = w.slide(this, this.vx, this.ground);
      if (stop && stop !== 'climb' && !this.ground && this.state === 'hurt') this.vx = 0;
      if (stop && stop !== 'climb' && w.ice) this.vx = 0;
      const vy = this.vy, was = this.ground; w.fall(this, this.state === 'move' && this.move.slam && this.beat > 0 ? 0.4 : PK.GRAV, this.state === 'move' && this.move.slam ? 6.5 : 4.6);
      if (this.ground && !was && vy > 1.5) { w.addFx('dust', this.x, this.y); PK.sfx('land'); }
      this.x = clamp(this.x, 14, w.width - 14); if (!w.lock) this.x = Math.max(this.x, w.cam + 12);
      if (this.ground && this.on === 'land' && w.floorAt(this.x - 14) !== null && w.floorAt(this.x + 14) !== null) this.safe = { x: this.x, y: this.y };
      if (this.y > PK.H + 26) this.splash();
    }
    splash() {
      const w = this.w; w.addFx('splash', this.x, PK.FLOOR + 14, { rate: 6 }); PK.sfx('splash');
      this.inv = 0; const s = this.safe; this.x = s.x; this.y = s.y; this.ground = true; this.vx = this.vy = 0; const alive = this.state !== 'down';
      this.move = null; this.state = 'free'; if (alive) { this.hurt(4, this.x + this.dir); if (this.state === 'hurt') { this.vx = 0; this.vy = -2.4; } } else { this.hp = 0; this.state = 'down'; }
    }

    /* running an attack */
    attack(I) {
      const m = this.move, w = this.w, b = m.beats[this.beat]; this.pose = b[0]; this.frame = b[1]; this.bt++;
      const dx = (I.down.right ? 1 : 0) - (I.down.left ? 1 : 0);
      if (m.air) { this.vx = PK.near(this.vx, dx * this.k.speed * 1.12, 0.09); this.air(I); if (this.ground) { if (m.slam) { this.quake(2); this.state = 'move'; this.move = LAND; this.beat = 0; this.bt = 0; } else this.finish(); return; } }
      else if (m.dash && this.beat > 0 && this.beat < m.beats.length - 1) { this.vx = this.dir * m.dash; if (w.edge(this, this.dir)) this.vx = 0; }
      else this.vx = this.slip(this.beat === 1 && !m.breath && !m.roar && !m.spin && !m.quake ? this.dir * 0.5 : 0);
      if (b[3]) {
        const n = w.strike(this.reach(b[3]), { dmg: m.dmg, kind: this.moveName, dir: m.spin ? Math.sign((b[3][0] + b[3][2]) * this.dir) : this.dir, push: m.push, heavy: m.heavy, low: m.low }, this.seen);
        if (n) { w.stop = Math.max(w.stop, m.heavy ? 5 : 3); PK.sfx(m.heavy ? 'hit2' : 'hit'); this.heat = Math.min(100, this.heat + 3 * n); this.landed = true; this.count(); if (m.pogo && this.vy > 0) { this.vy = -2.7; this.glide = this.k.glide; } if (m.heavy) w.shake = Math.max(w.shake, 5); }
      }
      if (m.breath) this.flame(); if (m.roar) this.bellow();
      if (this.bt >= b[2]) {
        this.bt = 0; this.beat++;
        if (m.quake && this.beat === 2) this.quake(m.quake);
        if (this.beat >= m.beats.length) return this.finish();
      }
      /* cancel the tail end of a jab into the next one */
      if (m.next && this.beat === 2 && this.bt > 1 && (this.wait.punch > 0 || this.wait.kick > 0) && this.ground) { if (dx) this.dir = dx; const n = this.wait.kick > 0 ? 'kick' : m.next; this.start(n); }
    }
    finish() { const m = this.move; if (m && m.next) { this.nextPunch = m.next; this.chain = 14; } this.move = null; this.state = 'free'; }
    count() { const k = this.moveName.replace(/\d/, '').replace('claw', 'punch').replace('airpunch', 'air').replace('airkick', 'air').replace('rush', 'tail'); this.used[k] = (this.used[k] || 0) + 1; this.lastUsed = k; }
    /* dragon fire */
    flame() {
      if (this.beat < 1 || this.beat > 7) return; const T = (this.beat - 1) * 6 + this.bt, w = this.w;
      if (T === 1) { PK.sfx('breath'); w.shake = 6; }
      this.fire = T;
      if (T % 7 === 4) { const n = w.strike(this.reach([34, -60, 134, -12]), { dmg: 1.5, kind: 'breath', dir: this.dir, push: 0.8, heavy: true, burn: true }, new Set()); if (n) { w.stop = 1; this.count(); } }
    }
    /* bear roar: shoves everything back and swats shots out of the air */
    bellow() {
      if (this.beat < 1 || this.beat > 5) return; const T = (this.beat - 1) * 7 + this.bt, w = this.w;
      if (T === 1) { PK.sfx('roar'); w.shake = 20; }
      this.fire = T;
      for (const s of w.shots) if (s.team !== 'hero' && touching(this.reach([6, -90, 124, 0]), s.box())) s.pop(true);
      if (T % 9 === 5) { const n = w.strike(this.reach([10, -84, 122, 0]), { dmg: 2, kind: 'breath', dir: this.dir, push: 3.4, heavy: true }, new Set()); if (n) { w.stop = 2; this.count(); } }
    }
    quake(p) { const w = this.w; w.shake = 14; PK.sfx('thud'); for (const s of [-1, 1]) { w.addFx('dust', this.x + s * 34, this.y); w.bits('rock', this.x + s * 30, this.y - 4, 3, 6); } if (p > 1) w.strike([this.x - 48, this.y - 26, this.x + 48, this.y], { dmg: 2, kind: 'kick', dir: this.dir, push: 3, heavy: true, low: true }, new Set()); for (const f of w.foes) if (f.ground && !f.big && Math.abs(f.x - this.x) < 90) f.jolt && f.jolt(); }
    hurting(I) { this.pose = 'hurt'; this.frame = 0; if (this.ground) this.vx = PK.near(this.vx, 0, 0.12); if (this.t > this.stunned && this.ground) { this.state = 'free'; } else if (this.t > 70) this.state = 'free'; }
    fainting() { this.pose = 'hurt'; this.frame = 0; if (this.ground) { this.vx = PK.near(this.vx, 0, 0.1); if (this.t > 34) { this.state = 'asleep'; this.t = 0; } } }
    dozing() { this.pose = 'sleep'; this.frame = this.t >> 5 & 1; if (this.t === 30) this.say('zzz', 200); if (this.t === 130) this.w.over = true; }
    cheering() { this.vx = 0; this.pose = this.ground ? 'win' : 'jump'; this.frame = this.ground ? this.t >> 4 & 1 : 1; }
    draw(g) {
      if (this.inv > 0 && this.state !== 'asleep' && this.state !== 'down' && (this.w.t >> 1) & 1) return;
      const f = this.dir < 0, x = this.x, y = this.y + (this.lift || 0);
      PK.sprite(g, this.k.set + '.' + this.pose, this.frame, x, y, f);
      if (this.snare > 0) PK.sprite(g, 'net', 1, x + (this.snare & 2 ? 1 : -1), y - this.k.tall * 0.55);
      if (this.fire > 0) {
        if (this.kind === 'brimstoke') PK.sprite(g, 'flame', this.fire < 5 ? 0 : this.fire > 38 ? 4 : 1 + (this.fire >> 2) % 3, x + this.dir * 37, y - 47, f);
        else PK.sprite(g, 'roar', this.fire >> 2, x + this.dir * 24, y - 44, f);
      }
    }
  }
  PK.Hero = Hero;
})();
