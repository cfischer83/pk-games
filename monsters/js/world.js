/* world.js - terrain, collisions, camera, shots, pickups, breakables and particles. */
(function () {
  'use strict';
  const PK = window.PK, { T, W, H, FLOOR, clamp, touching, rand, range, pick } = PK;

  /* ---------- shots ---------- */
  const SHOT = PK.SHOT = {
    shell:   { r: 3, dmg: 2, g: 0.075, boom: 'boom', back: true },
    cannon:  { r: 6, dmg: 3, g: 0.05, boom: 'boom', back: true },
    bullet:  { r: 2, dmg: 1, g: 0 },
    bomb:    { r: 5, dmg: 2, g: 0.09, boom: 'boom', back: true },
    missile: { r: 5, dmg: 2, g: 0, boom: 'boom', back: true },
    mud:     { r: 7, dmg: 2, g: 0.11, splat: 'mudd', anim: 2 },
    ink:     { r: 5, dmg: 1, g: 0.05, splat: 'fuzz', anim: 2 },
    snow:    { r: 6, dmg: 2, g: 0.09, splat: 'ice', back: true, anim: 2 },
    rock:    { r: 8, dmg: 2, g: 0.12, splat: 'rock', anim: 2 },
    feather: { r: 4, dmg: 1, g: 0, splat: 'fuzz', anim: 2 },
    icicle:  { r: 5, dmg: 2, g: 0.14, splat: 'ice', tall: 30 },
    spit:    { r: 4, dmg: 1, g: 0.06, anim: 2 },
    wave:    { r: 12, dmg: 2, g: 0, ground: true, anim: 3, tall: 15 },
    net:     { r: 9, dmg: 0, g: 0.02, anim: 2, snare: true },
  };

  /* ---------- breakables ---------- */
  const BLOCK = PK.BLOCK = {
    crate: { w: 32, h: 32, hp: 2, bit: 'wood' }, containerA: { w: 56, h: 28, hp: 4, bit: 'metal' }, containerB: { w: 56, h: 28, hp: 4, bit: 'metal' }, stack: { w: 56, h: 56, hp: 6, bit: 'metal' },
    boulder: { w: 36, h: 32, hp: 4, bit: 'rock' }, mossrock: { w: 40, h: 34, hp: 4, bit: 'rock' }, log: { w: 58, h: 24, hp: 3, bit: 'wood' }, hut: { w: 40, h: 44, hp: 4, bit: 'wood' },
    pillar: { w: 26, h: 54, hp: 5, bit: 'rock' }, hive: { w: 38, h: 46, hp: 4, bit: 'mudd', bees: 3 }, iceblock: { w: 34, h: 34, hp: 4, bit: 'ice' }, snowman: { w: 26, h: 44, hp: 2, bit: 'ice' },
    house: { w: 42, h: 42, hp: 4, bit: 'glass' }, tower: { w: 40, h: 74, hp: 8, bit: 'glass' }, billboard: { w: 52, h: 56, hp: 3, bit: 'metal' }, barrel: { w: 22, h: 30, hp: 1, bit: 'metal', blast: true },
    pipes: { w: 36, h: 50, hp: 5, bit: 'metal' }, cage: { w: 34, h: 40, hp: 3, bit: 'metal', cage: true },
  };

  class World {
    constructor(stage, kind, from, opened) {
      this.opened = opened || new Set();
      this.stage = stage; this.t = 0; this.cam = 0; this.shake = 0; this.stop = 0; this.score = 0; this.freed = this.opened.size; this.wind = 0; this.dark = 0;
      this.foes = []; this.shots = []; this.fx = []; this.items = []; this.blocks = []; this.ledges = []; this.hazards = []; this.totems = []; this.belts = []; this.ice = !!stage.ice;
      this.lock = null; this.boss = null; this.mini = null; this.won = false; this.over = false; this.events = []; this.note = null; this.darkFull = 0;
      this.mid = stage.mid ? { x: stage.mid[0] * T, type: stage.mid[1], done: from >= stage.mid[0] * T } : null;
      /* land: "level*columns" runs; "-" is a pit */
      this.top = [];
      for (const run of stage.land.split(' ')) { const [lv, n] = run.split('*'); for (let i = 0; i < +n; i++) this.top.push(lv === '-' ? null : FLOOR - lv * T); }
      this.width = this.top.length * T;
      this.arena = this.width - W;
      this.queue = [];
      this.cages = 0;
      for (const [col, type, o = {}] of stage.put) this.place(col * T + 8, type, o);
      this.queue.sort((a, b) => a.x - b.x);
      this.check = from || 0;
      const x = this.check || 56;
      this.hero = new PK.Hero(this, kind, x, this.floorAt(x) || FLOOR);
      this.hero.safe = { x, y: this.hero.y };
      this.totems.forEach(t => { if (t.x <= this.check) t.lit = 1; });
      this.queue = this.queue.filter(q => q.x > x - 40);
      this.cam = clamp(x - 110, 0, this.width - W);
    }
    place(x, type, o) {
      const y = o.y !== undefined ? FLOOR - o.y : this.floorAt(x) === null ? FLOOR + 10 : this.floorAt(x);
      if (type === 'cage') { this.cages++; if (this.opened.has(x)) return; }
      if (BLOCK[type]) this.blocks.push(new Block(this, type, x, y, o));
      else if (type === 'ledge') this.ledges.push({ x: x - 8, y: FLOOR - (o.h || 56), w: (o.w || 6) * T });
      else if (type === 'totem') this.totems.push({ x, y, lit: 0 });
      else if (type === 'belt') this.belts.push({ x0: x - 8, x1: x - 8 + o.w * T, v: o.v });
      else if (type === 'icicle' || type === 'crusher' || type === 'geyser' || type === 'beam') this.hazards.push(new Hazard(this, type, x, y, o));
      else if (type === 'heart' || type === 'ember') this.items.push(new Item(this, type, x, y - (o.up || 0), true));
      else this.queue.push({ x, y, type, o });
    }

    /* ---------- ground ---------- */
    colTop(c) { if (c < 0 || c >= this.top.length) return -999; const t = this.top[c]; return t === null ? 999 : t; }
    floorAt(x) { const c = Math.floor(x / T); return c < 0 || c >= this.top.length ? FLOOR : this.top[c]; }
    /* Highest thing to stand on between y0 and y1 under a body of half-width hw. */
    support(x, hw, y0, y1, drop) {
      let best = null;
      const take = (y, kind) => { if (y >= y0 - 1 && y <= y1 && (best === null || y < best.y)) best = { y, kind }; };
      for (let c = Math.floor((x - hw) / T); c <= Math.floor((x + hw - 0.01) / T); c++) take(this.colTop(c), 'land');
      for (const b of this.blocks) if (b.solid && x + hw > b.x - b.w / 2 && x - hw < b.x + b.w / 2) take(b.y - b.h, b);
      if (!drop) for (const l of this.ledges) if (x + hw > l.x && x - hw < l.x + l.w) take(l.y, 'ledge');
      return best;
    }
    /* Slide a body sideways. Returns what stopped it: null, 'wall', 'climb' or a Block. */
    slide(e, dx, climb) {
      if (!dx) return null;
      const s = Math.sign(dx), lead = e.x + dx + s * e.hw, t = this.colTop(Math.floor((lead - (s > 0 ? 0.01 : 0)) / T));
      const step = climb && e.ground && t < e.y - 0.5 && e.y - t <= T + 1, nx = e.x + dx + (step ? s * 3 : 0), ny = step ? t : e.y;      // one tile up is a stride, not a wall
      if (this.lock) { const lo = this.lock[0] + e.hw, hi = this.lock[1] - e.hw; if (nx < lo || nx > hi) { e.x = clamp(nx, lo, hi); return 'wall'; } }
      if (t < e.y - 0.5 && !step) {
        e.x = s > 0 ? Math.floor(lead / T) * T - e.hw : (Math.floor(lead / T) + 1) * T + e.hw;
        return 'wall';
      }
      for (const b of this.blocks) {
        if (!b.solid || ny <= b.y - b.h + 1 || ny - e.h >= b.y) continue;
        const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2;
        if (nx + e.hw > x0 && nx - e.hw < x1 && (s > 0 ? e.x < b.x : e.x > b.x)) { e.x = s > 0 ? Math.min(nx, Math.max(e.x - 2, x0 - e.hw)) : Math.max(nx, Math.min(e.x + 2, x1 + e.hw)); return b; }
      }
      e.x = nx; if (step) { e.lift = (e.lift || 0) + e.y - t; e.y = t; return 'climb'; }                  // lift: drawn lower for a moment, so the stride looks smooth
      return null;
    }
    fall(e, g = PK.GRAV, max = 5) {
      if (e.lift > 0) e.lift = Math.max(0, e.lift - 3);
      const was = e.ground; e.vy = Math.min(e.vy + g, max);
      const y0 = e.y, y1 = y0 + e.vy;
      if (e.vy >= 0) {
        const s = this.support(e.x, e.hw - 3, y0, Math.max(y1, was ? y0 + T + 1 : y1), e.drop > 0);
        if (s) { if (s.y > y1 && was) { e.y = Math.min(s.y, y0 + 4); } else e.y = s.y; e.vy = 0; e.ground = true; e.on = s.kind; return; }
      }
      e.ground = false; e.on = null; e.y = y1;
    }
    /* Would a step in this direction walk a ground machine off an edge? */
    edge(e, dir) { const a = this.floorAt(e.x + dir * (e.hw + 6)); return a === null || a > e.y + T + 2; }

    /* ---------- combat ---------- */
    /* The hero's blow: hits foes, breakables and incoming shots once each. */
    strike(box, hit, seen) {
      let n = 0;
      const mark = o => { if (seen.has(o)) return false; seen.add(o); return true; };
      for (const f of this.foes) if (!f.dead && !f.ghost && f.boxes().some(b => touching(box, b)) && mark(f)) { const r = f.hurt(hit); if (r !== false) { n++; const b = f.box(); this.spark(clamp((box[0] + box[2]) / 2, b[0], b[2]), clamp((box[1] + box[3]) / 2, b[1], b[3]), r === 'block' ? 'block' : 'hit'); } }
      for (const b of this.blocks) if (b.solid && touching(box, b.box()) && mark(b)) { b.hurt(hit); n++; }
      for (const s of this.shots) {
        if (s.team === 'hero' || !touching(box, s.box()) || !mark(s)) continue;
        if (s.def.ground) continue;
        if (s.def.back && hit.kind !== 'breath') { s.team = 'hero'; s.vx = hit.dir * Math.max(3.4, Math.abs(s.vx) * 1.4); s.vy = -1.2; s.dmg = s.def.dmg * 2; s.life = 200; PK.sfx('bat'); this.spark(s.x, s.y, 'hit'); this.stop = 3; this.addScore(50, s.x, s.y); }
        else { s.pop(); PK.sfx('tick'); }
        n++;
      }
      return n;
    }
    shoot(type, x, y, vx, vy, o) { const s = new Shot(this, type, x, y, vx, vy, o); this.shots.push(s); return s; }
    /* Aim an arcing shot so it lands on the target. */
    lob(type, x, y, tx, ty, time, o) { const g = SHOT[type].g; return this.shoot(type, x, y, (tx - x) / time, (ty - y - 0.5 * g * time * time) / time, o); }
    blast(x, y, r, dmg, o = {}) {
      this.boom(x, y, r > 30); this.shake = Math.max(this.shake, r > 30 ? 12 : 6);
      const box = [x - r, y - r, x + r, y + r], hero = this.hero;
      if (o.hero !== false && touching(box, hero.box())) hero.hurt(dmg, x);
      for (const f of this.foes) if (!f.dead && !f.ghost && f !== o.by && f.boxes().some(b => touching(box, b))) f.hurt({ dmg: dmg + 1, kind: 'blast', dir: Math.sign(f.x - x) || 1 });
      for (const b of this.blocks) if (b.solid && touching(box, b.box())) b.hurt({ dmg: 3, kind: 'blast', dir: 1 });
    }

    /* ---------- show business ---------- */
    addFx(anim, x, y, o = {}) { const f = { anim, x, y, vx: 0, vy: 0, g: 0, t: 0, rate: 4, n: PK.frames(anim), ...o }; f.life = o.life || f.rate * f.n; if (this.fx.length < 160) this.fx.push(f); return f; }
    spark(x, y, kind) { this.addFx('spark', x, y, { rate: 3 }); if (kind === 'block') this.addFx('bit.metal', x, y, { vx: range(-1, 1), vy: -1.6, g: 0.12, life: 24 }); }
    boom(x, y, big) { this.addFx(big ? 'bigboom' : 'boom', x, y, { rate: big ? 5 : 4 }); PK.sfx(big ? 'bigboom' : 'boom'); }
    bits(kind, x, y, n, spread = 12) { for (let i = 0; i < n; i++) this.addFx('bit.' + kind, x + range(-spread, spread), y + range(-spread, spread) * 0.8, { hold: i % PK.frames('bit.' + kind), vx: range(-1.8, 1.8), vy: range(-3.4, -1), g: 0.14, life: 46 + (i % 5) * 4 }); }
    mood(kind, who, life = 50) { const old = this.fx.find(f => f.who === who && f.mood); if (old) { if (old.mood === kind) { old.life = Math.max(old.life, old.t + life); return; } old.life = 0; } this.addFx('mood.' + kind, who.x, 0, { mood: kind, who, life, rate: 14, n: PK.frames('mood.' + kind) }); }
    addScore(n, x, y) { this.score += n; if (x !== undefined) this.addFx('mood.heart', x, y, { say: n, vy: -0.5, life: 34 }); }
    drop(type, x, y) { this.items.push(new Item(this, type, x, y)); }

    /* ---------- one tick ---------- */
    update() {
      this.t++;
      if (this.stop > 0) { this.stop--; this.hero.remember(); return; }      // hit-stop: the world holds its breath, the buttons still count
      if (this.shake > 0) this.shake--;
      const hero = this.hero;
      while (this.queue.length && this.queue[0].x < this.cam + W + 26) { const q = this.queue.shift(); PK.spawn(this, q.type, q.x, q.y, q.o); }
      hero.update();
      for (const f of this.foes) if (!f.dead) f.tick();
      for (const b of this.blocks) b.update();
      for (const h of this.hazards) h.update();
      for (const s of this.shots) s.update();
      for (const i of this.items) i.update();
      for (const f of this.fx) { f.t++; f.x += f.vx; f.y += f.vy; f.vy += f.g; }
      const live = o => !o.dead;
      this.foes = this.foes.filter(live); this.shots = this.shots.filter(live); this.items = this.items.filter(live); this.blocks = this.blocks.filter(live); this.fx = this.fx.filter(f => f.t < f.life);
      for (const t of this.totems) if (!t.lit && hero.x > t.x - 12 && hero.state !== 'asleep') { t.lit = 1; this.check = t.x; this.addFx('boom', t.x, t.y - 52); this.addScore(500, t.x, t.y - 70); hero.heal(4); PK.sfx('check'); this.events.push('check'); }
      if (this.dark > 0) this.dark--;
      this.follow();
      if (this.note && --this.note.t <= 0) this.note = null;
      const mid = this.mid; if (mid && !mid.done && !this.boss && hero.x > mid.x + 70) this.meet(mid.type, mid.x);
      if (!this.boss && !this.won && hero.x > this.arena + 70 && this.stage.boss) this.meet(this.stage.boss, this.arena);
    }
    follow() {
      const hero = this.hero;
      let lo = 0, hi = this.width - W; if (this.lock) lo = hi = this.lock[0];
      const want = clamp(hero.x - W * (hero.dir > 0 ? 0.36 : 0.56), lo, hi), d = want - this.cam;
      this.cam = Math.abs(d) < 0.6 ? want : this.cam + clamp(d * 0.08, -3.4, 3.4);
    }
    /* Shut the arena and bring somebody big in. The game shows their speech, then calls begin(). */
    meet(type, x) {
      this.lock = [x, x + W]; this.sweep(); this.mini = null;
      const bx = x + W - 64; this.boss = PK.spawn(this, type, bx, this.floorAt(bx), {});
      this.check = Math.max(this.check, x === this.arena ? x + 30 : this.check);
      this.events.push('boss');
    }
    sweep() { this.shots = []; for (const f of this.foes) if (!f.big) { f.dead = true; this.boom(f.x, f.y - 14); } }
    bossDown() {
      this.sweep(); this.wind = 0;
      if (this.lock[0] === this.arena) { this.won = true; this.events.push('won'); return; }
      this.mid.done = true; this.boss = null; this.lock = null; this.check = Math.max(this.check, this.mid.x + 60); this.events.push('mid'); this.drop('heart', this.hero.x, 60); this.drop('ember', this.hero.x + 30, 60);
    }
    notice(text) { this.note = { text, t: 150 }; }

    /* ---------- drawing ---------- */
    draw(g) {
      const sh = this.shake > 0 && !PK.calm ? [Math.round(Math.sin(this.t * 2.3) * Math.min(3, this.shake / 3)), Math.round(Math.cos(this.t * 3.1) * Math.min(3, this.shake / 3))] : [0, 0];
      const cam = Math.round(this.cam) + sh[0], S = PK.sheets, th = this.stage.theme;
      g.save(); g.translate(0, sh[1]);
      for (const [sheet, k] of [['far-' + th, 0.18], ['near-' + th, 0.45]]) { const img = S[sheet].img, w = S[sheet].w, o = (Math.floor(cam * k) % w + w) % w; for (let x = -o; x < W; x += w) g.drawImage(img, x, 0); }
      g.fillStyle = PK.C.black; g.fillRect(0, FLOOR, W, H - FLOOR + 4);                              // the shadowed back wall of every pit
      g.translate(-cam, 0);
      this.drawGround(g, cam);
      for (const t of this.totems) if (t.x > cam - 40 && t.x < cam + W + 40) PK.sprite(g, 'totem', t.lit ? 1 + (this.t >> 3 & 1) : 0, t.x, t.y);
      for (const h of this.hazards) if (h.back) h.draw(g);
      for (const b of this.blocks) if (b.x > cam - 60 && b.x < cam + W + 60) b.draw(g);
      for (const i of this.items) i.draw(g);
      for (const f of this.foes) f.draw(g);
      this.hero.draw(g);
      for (const h of this.hazards) if (!h.back) h.draw(g);
      for (const s of this.shots) s.draw(g);
      for (const f of this.fx) this.drawFx(g, f);
      g.restore();
      if (this.stage.snowfall) this.drawSnow(g);
      if (this.dark > 0) this.drawDark(g, cam);
    }
    drawFx(g, f) {
      if (f.say) { PK.text(g, f.say, f.x, f.y, PK.C.cream, 'center'); return; }
      let { x, y } = f; if (f.who) { x = f.who.x; y = f.who.headY() - 12 - (f.t < 6 ? f.t : 6); }
      PK.sprite(g, f.anim, f.hold !== undefined ? f.hold : Math.floor(f.t / f.rate), x, y, f.flip);
    }
    drawGround(g, cam) {
      const img = PK.sheets['ground-' + this.stage.theme].img, c0 = Math.max(0, Math.floor(cam / T)), c1 = Math.min(this.top.length - 1, Math.floor((cam + W) / T));
      for (let c = c0; c <= c1; c++) {
        const t = this.top[c], x = c * T, u = (c % 4) * T;
        if (t === null) { const y = FLOOR + 6; g.drawImage(img, ((this.t >> 3) + c) % 4 * T, 64, T, T, x, y, T, T); g.drawImage(img, 64, 64, T, T, x, y + T, T, T); continue; }
        g.drawImage(img, u, 0, T, 32, x, t, T, 32);
        for (let y = t + 32, r = 0; y < H + 4; y += T, r++) g.drawImage(img, u, 32 + (r % 2) * T, T, T, x, y, T, T);
        for (const [n, sx, dx] of [[c - 1, 64, 0], [c + 1, 80, 0]]) { const o = n < 0 || n >= this.top.length ? t : this.top[n], low = o === null ? H : o; if (low > t) for (let y = t; y < Math.min(low, H); y += T) g.drawImage(img, sx, Math.min(48, y - t), T, Math.min(T, low - y), x + dx, y, T, Math.min(T, low - y)); }
      }
      for (const l of this.ledges) if (l.x < cam + W && l.x + l.w > cam) for (let x = 0; x < l.w; x += T) g.drawImage(img, x === 0 ? 0 : x + T >= l.w ? 32 : 16, 80, T, T, l.x + x, l.y, T, T);
      for (const b of this.belts) for (let x = Math.max(b.x0, Math.floor(cam / T) * T); x < Math.min(b.x1, cam + W); x += T) PK.sprite(g, b.v > 0 ? 'belt' : 'beltl', this.t >> 3, x, this.floorAt(x + 4) || FLOOR);
    }
    drawSnow(g) { g.fillStyle = PK.C.white; for (let i = 0; i < 46; i++) { const s = 0.4 + (i % 4) * 0.25, x = ((i * 71 - this.t * s * 0.7 - this.cam * (0.5 + s * 0.4) + Math.sin((this.t + i * 30) / 40) * 6) % W + W) % W, y = (i * 53 + this.t * s) % (H - 24) + 24; g.fillRect(Math.floor(x), Math.floor(y), i % 4 === 3 ? 2 : 1, i % 4 === 3 ? 2 : 1); } }
    /* Lights out: a ragged ring of light around the hero, drawn in whole pixels. */
    drawDark(g, cam) {
      const cx = Math.round(this.hero.x) - cam, cy = Math.round(this.hero.y) - 32, d0 = this.dark;
      const r = 54 + Math.max(0, 30 - d0) * 9 + Math.max(0, d0 - this.darkFull + 20) * 14;      // closes in, holds, opens again
      g.fillStyle = PK.C.black;
      for (let y = PK.HUD; y < H; y += 2) { const d = y - cy, h = r * r - d * d; if (h <= 0) { g.fillRect(0, y, W, 2); continue; } const w = Math.round(Math.sqrt(h) / 2) * 2 + ((y >> 1) + (this.t >> 3)) % 2 * 2; g.fillRect(0, y, cx - w, 2); g.fillRect(cx + w, y, W, 2); }
      for (const f of this.foes) if (f.eyes) f.eyes(g, cam);
    }
  }

  class Shot {
    constructor(w, type, x, y, vx, vy, o = {}) { Object.assign(this, { w, type, def: SHOT[type], x, y, vx, vy, t: 0, life: 260, team: 'foe', dead: false }, o); this.dmg = o.dmg === undefined ? this.def.dmg : o.dmg; }
    box() { const r = this.def.r; return this.def.tall ? [this.x - r, this.y - (this.def.ground ? this.def.tall : 0), this.x + r, this.y + (this.def.ground ? 0 : this.def.tall)] : [this.x - r, this.y - r, this.x + r, this.y + r]; }
    pop(quiet) { if (this.dead) return; this.dead = true; if (this.def.boom) this.w.boom(this.x, this.y); else if (this.def.splat) { this.w.bits(this.def.splat, this.x, this.y, 5, 5); if (!quiet) PK.sfx('splat'); } else this.w.addFx('spark', this.x, this.y, { rate: 2 }); }
    update() {
      const w = this.w; this.t++; if (this.delay > 0) { this.delay--; return; }
      if (this.home && this.t < this.home) this.vy += clamp((w.hero.y - 34 - this.y) * 0.002, -0.05, 0.05);
      this.vy += this.def.g; this.x += this.vx; this.y += this.vy;
      if (--this.life <= 0 || this.x < w.cam - 60 || this.x > w.cam + W + 60 || this.y > H + 20) { this.dead = true; return; }
      const f = w.floorAt(this.x);
      if (this.def.ground) { if (f === null || Math.abs(f - this.y) > T + 1 || (w.lock && (this.x < w.lock[0] + 4 || this.x > w.lock[1] - 4))) { this.pop(true); w.addFx('dust', this.x, this.y); return; } this.y = f; }
      else if (!this.fly && ((f !== null && this.y + this.def.r * 0.4 + (this.def.tall || 0) > f) || (f === null && this.y > FLOOR + 12))) { if (f === null) { w.addFx('splash', this.x, FLOOR + 10); this.dead = true; } else { this.y = Math.min(this.y, f - 2); if (this.def.tall) this.y += this.def.tall * 0.5; this.pop(); if (this.quake) { w.shake = 6; } } return; }
      if (!this.fly) for (const b of w.blocks) if (b.solid && touching(this.box(), b.box())) { if (this.def.boom || this.team === 'hero') b.hurt({ dmg: this.team === 'hero' ? 2 : 1, kind: 'shot', dir: Math.sign(this.vx) || 1 }); this.pop(); return; }
      if (this.team === 'hero') { for (const e of w.foes) if (!e.dead && !e.ghost && e.boxes().some(b => touching(this.box(), b))) { e.hurt({ dmg: this.dmg, kind: 'shot', dir: Math.sign(this.vx) || 1 }); this.pop(); w.stop = 3; return; } }
      else if (touching(this.box(), w.hero.box())) { if (this.def.snare) { if (w.hero.snag(null)) this.dead = true; } else if (w.hero.hurt(this.dmg, this.x - this.vx * 4)) { if (!this.def.ground) this.pop(); } }
    }
    draw(g) { if (this.delay > 0) return; PK.sprite(g, this.type, this.def.anim ? this.t >> 3 : 0, this.x, this.y, this.vx < 0); }
  }

  class Block {
    constructor(world, type, x, y, o) { const def = BLOCK[type]; Object.assign(this, { world, type, def, x, y, w: def.w, h: def.h, hp: def.hp, max: def.hp, item: o.item, t: 0, flash: 0, solid: true, dead: false, rubble: 0 }); }
    box() { return [this.x - this.w / 2, this.y - this.h, this.x + this.w / 2, this.y]; }
    hurt(hit) {
      const w = this.world; this.hp -= hit.dmg; this.flash = 5; w.bits(this.def.bit, this.x - hit.dir * this.w * 0.3, this.y - this.h * 0.6, 2, 6); PK.sfx('crunch');
      if (this.hp > 0) return true;
      this.solid = false; this.rubble = 1; w.shake = Math.max(w.shake, 6); w.bits(this.def.bit, this.x, this.y - this.h / 2, 9, this.w / 2.6); w.boom(this.x, this.y - this.h / 2, this.h > 50); w.addScore(this.def.cage ? 1000 : 100, this.x, this.y - this.h);
      if (this.def.blast) w.blast(this.x, this.y - 14, 40, 2);
      if (this.def.bees) for (let i = 0; i < this.def.bees; i++) PK.spawn(w, 'gnat', this.x + (i - 1) * 14, this.y - 30 - i * 8, { stray: true });
      if (this.def.cage) { w.freed++; w.opened.add(this.x); w.foes.push(new PK.Fuzzy(w, this.x, this.y)); PK.sfx('free'); }
      if (this.item) w.drop(this.item, this.x, this.y - this.h / 2);
      return true;
    }
    update() { this.t++; if (this.flash > 0) this.flash--; if (this.def.cage && this.solid && this.t % 90 === 40 && Math.abs(this.x - this.world.hero.x) < 150) this.world.mood('sweat', { x: this.x, headY: () => this.y - 44 }, 40); }
    draw(g) {
      const f = this.rubble ? 2 : this.hp <= this.max / 2 ? 1 : 0, dx = this.flash ? (this.flash & 2 ? 1 : -1) : 0;
      if (this.def.cage && this.solid) PK.sprite(g, 'fuzzy.' + ['pink', 'teal', 'gold'][Math.floor(this.x / T) % 3], this.t % 40 < 8 ? 1 : 0, this.x + dx, this.y - 3);
      PK.sprite(g, this.type, f, this.x + dx, this.y, false, this.flash > 3 && !this.rubble ? PK.C.white : null);
    }
  }

  class Item {
    constructor(w, type, x, y, still) { Object.assign(this, { w, type, x, y, vy: still ? 0 : -3, still, t: 0, dead: false, ground: false }); }
    update() {
      this.t++; const w = this.w;
      if (!this.still) { const f = w.support(this.x, 4, this.y, this.y + Math.max(0, this.vy) + 1); this.vy = Math.min(this.vy + 0.14, 3); if (this.vy > 0 && f) { this.y = f.y; this.vy = 0; } else this.y += this.vy; if (this.t > 720 || this.y > H + 20) this.dead = true; }
      if (this.t > 12 && touching([this.x - 9, this.y - 20, this.x + 9, this.y], w.hero.box()) && w.hero.state !== 'asleep') { this.dead = true; if (this.type === 'heart') w.hero.heal(6); else w.hero.heat = Math.min(100, w.hero.heat + 60); w.addScore(200, this.x, this.y - 20); PK.sfx(this.type === 'heart' ? 'heart' : 'ember'); }
    }
    draw(g) { if (this.t > 600 && this.t & 2) return; PK.sprite(g, 'item.' + this.type, this.t >> 4, this.x, this.y); }
  }

  /* Things in the scenery that want you flat. */
  class Hazard {
    constructor(w, type, x, y, o) { Object.assign(this, { w, type, x, y, o, t: o.phase || 0, state: 'wait', back: type === 'beam', fall: 0 }); if (type === 'icicle') this.y = 37; }
    update() {
      const w = this.w, hero = w.hero; this.t++;
      if (this.x < w.cam - 80 || this.x > w.cam + W + 80) return;
      if (this.type === 'icicle' && this.state === 'wait' && Math.abs(hero.x + hero.vx * 26 - this.x) < 20) { this.state = 'shake'; this.t = 0; PK.sfx('tick'); }
      if (this.type === 'icicle' && this.state === 'shake' && this.t > 24) { this.state = 'gone'; w.shoot('icicle', this.x, this.y, 0, 1); }
      if (this.type === 'crusher') {
        const T0 = this.t % 170; if (T0 === 84) PK.sfx('tick');
        this.fall = T0 < 84 ? 0 : T0 < 100 ? ((T0 - 84) >> 1) % 2 * 2 : T0 < 110 ? Math.min(1, (T0 - 100) / 9) * 110 : T0 < 132 ? 110 : Math.max(0, 110 - (T0 - 132) * 3);
        if (T0 === 109) { w.shake = 8; PK.sfx('thud'); w.addFx('dust', this.x - 20, this.y); w.addFx('dust', this.x + 20, this.y); }
        const yb = this.y - 112 + this.fall, box = [this.x - 21, yb - 30, this.x + 21, yb];
        if (T0 >= 100 && T0 < 126 && touching(box, hero.box())) hero.hurt(4, this.x);
        if (T0 >= 100 && T0 < 112) for (const f of w.foes) if (!f.big && !f.ghost && touching(box, f.box())) f.hurt({ dmg: 9, kind: 'blast', dir: 1 });
      }
      if (this.type === 'geyser') { const T0 = this.t % 150; if (T0 === 60) PK.sfx('tick'); if (T0 > 40 && T0 < 78 && T0 % 6 === 0) w.addFx('bubble', this.x + range(-9, 9), this.y - 2, { vy: -0.7, life: 24, rate: 9 }); if (T0 === 80) { PK.sfx('splash'); for (let i = 0; i < 5; i++) w.shoot('spit', this.x + (i - 2) * 5, this.y - 8, (i - 2) * 0.34, -3.9 - (i % 2) * 0.7); w.addFx('splash', this.x, this.y + 2, { rate: 7 }); } }
      if (this.type === 'beam') {
        this.lx = this.x + Math.sin(this.t / 70) * (this.o.sweep || 70);
        const seen = Math.abs(hero.x - this.lx) < 17 && hero.y > FLOOR - 40 && hero.state !== 'asleep' && hero.pose !== 'crouch';
        this.fall = seen ? this.fall + 1 : Math.max(0, this.fall - 2);
        if (this.fall === 24 && w.t > (w.alarm || 0)) { w.alarm = w.t + 420; PK.sfx('alarm'); w.mood('alert', hero, 60); PK.spawn(w, 'jet', hero.x > w.cam + W / 2 ? w.cam - 40 : w.cam + W + 40, 0, { alarm: true }); }
      }
    }
    draw(g) {
      if (this.type === 'icicle') PK.sprite(g, 'overhang', 0, this.x, PK.HUD);
      if (this.type === 'icicle' && this.state !== 'gone') PK.sprite(g, 'icicle', this.state === 'shake' ? 1 : 0, this.x + (this.state === 'shake' ? (this.t >> 1) % 2 : 0), this.y);
      if (this.type === 'crusher') PK.sprite(g, 'crusher', 0, this.x + 1, this.y - 112 + this.fall);
      if (this.type === 'beam' && this.lx) { const hot = this.fall > 6; g.fillStyle = hot ? PK.C.red : PK.C.cream; const x0 = this.x, y1 = this.y; for (let y = 24; y < y1; y++) { if ((y + (this.w.t >> 2)) % 2) continue; const k = (y - 24) / (y1 - 24), c = x0 + (this.lx - x0) * k, h = 2 + 15 * k; g.fillRect(Math.round(c - h), y, 1, 1); g.fillRect(Math.round(c + h), y, 1, 1); for (let q = -h + (y % 4); q < h; q += 4) g.fillRect(Math.round(c + q), y, 1, 1); } g.fillRect(Math.round(this.lx - 17), y1 - 1, 34, 2); }
    }
  }
  Object.assign(PK, { World, Shot, Block, Item, Hazard });
})();
