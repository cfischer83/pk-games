// Flash. Grounded, he rides a run by arc length `s` at signed speed `gs`; airborne he has vx, vy.
export const P = {
  acc: 0.06, dec: 0.5, fric: 0.055, top: 6.4, max: 16, airAcc: 0.12, grav: 0.23, fall: 13,
  jump: 6.6, jump2: 5.9, cut: 3.1, slope: 0.13, rollDown: 0.24, rollUp: 0.085, rollFric: 0.024, rollDec: 0.13,
  stick: 2.4, dashSpeed: 9.5, dashTime: 15, homeRange: 168, coyote: 6, buffer: 7,
};
const STAND = 20, BALL = 14, HALF = 6, SIDE = 10;
const GAIT = { walk: 8, run: 8, shoot_run: 6 };      // frames of a full step, left and right
const sign = v => v < 0 ? -1 : 1, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tmp = {};

export class Player {
  constructor(x, y, bolts) {
    Object.assign(this, { x, y, vx: 0, vy: 0, gs: 0, run: null, s: 0, ground: false, plat: null, face: 1, angle: 0, tx: 1, ty: 0,
      ball: false, charging: false, rev: 0, crouch: false, lookup: false, skid: 0, push: 0, lock: 0, bolts, invuln: 0, hurtT: 0, dead: 0,
      dashT: 0, dashBuf: 0, dashAge: 0, aimX: 0, aimY: 0, dashX: 0, dashY: 0, target: null, lockOn: null, canDouble: false, canDash: false, jumping: false, sprung: 0, shootT: 0, shootCd: 0, air: 0, coyoteT: 0, bufferT: 0,
      ignore: null, ignoreT: 0, done: null, over: 0, ride: null, hoop: false, anim: 'idle', animT: 0, idleT: 0, held: {}, frozen: false, combo: 0, suit: false, wings: false });      // suit: in his winged armor; wings: open, after a double jump
  }
  get h() { return this.ball || this.charging ? BALL : STAND; }
  /** True while touching an enemy hurts it instead of Flash. */
  get attacking() { return this.ball || this.charging || this.dashT > 0 || this.over > 0 || !!this.ride; }
  get speed() { return this.ground ? Math.abs(this.gs) : Math.hypot(this.vx, this.vy); }

  update(w, input) {
    const was = this.held, hit = a => input[a] && !was[a];
    const press = { jump: hit('jump'), homing: hit('homing'), shoot: hit('shoot'), down: hit('down') };
    this.held = { ...input };
    if (this.dead) { this.dead++; this.vy += 0.23; this.y += this.vy; return; }
    if (this.frozen) input = {};
    if (this.invuln > 0) this.invuln--;
    if (this.shootT > 0) this.shootT--; if (this.shootCd > 0) this.shootCd--;
    if (this.lock > 0) this.lock--;
    if (this.ignoreT > 0 && --this.ignoreT === 0) this.ignore = null;
    if (this.bufferT > 0) this.bufferT--; if (press.jump) this.bufferT = P.buffer;
    if (this.coyoteT > 0) this.coyoteT--;
    if (this.sprung > 0) this.sprung--;
    this.lockOn = null;
    // Flat out, he goes through small drones like a cannonball
    if (this.over > 0) this.over--; if (this.speed > 10.4 && !(w.winds && Math.abs(this.vx) < 9)) { if (!this.over) w.emit('overdrive', this); this.over = 26; }
    if (this.ride) { this.stepRide(w); this.setAnim(input); return; }

    if (this.ground) this.stepGround(w, input, press); else this.stepAir(w, input, press);
    if (press.shoot && !this.frozen) this.shoot(w);
    this.setAnim(input);
  }

  // ---- on the ground -------------------------------------------------------------------
  stepGround(w, input, press) {
    if (press.homing) this.dashBuf = 7; else if (this.dashBuf > 0) this.dashBuf--;
    this.air = 0; this.canDouble = true; this.canDash = true; this.dashT = 0; this.target = null; this.combo = 0;
    const r = this.run, dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (r) r.at(this.s, tmp); else Object.assign(tmp, { tx: 1, ty: 0, nx: 0, ny: -1 });
    const roll0 = r?.twists.length ? r.rollAt(this.s) : null; if (roll0 !== null && Math.cos(roll0) < 0.2 && Math.abs(this.gs) < 4) { this.leave(tmp, w); this.ignore = r; this.ignoreT = 30; return; }   // too slow for the corkscrew
    const ty = tmp.ty, climb = !!dir && !this.ball && !this.charging && ty * dir < -0.06 && tmp.ny < -0.42 && this.gs * dir >= 0 && !(r && r.loopAt(this.s)), steep = tmp.ny > -0.72 && !climb;
    this.lookup = this.crouch = false;

    if (this.charging) {
      if (press.jump) { this.rev = Math.min(6, this.rev + 1.5); w.emit('rev', this); }
      this.rev = Math.max(0, this.rev - this.rev * 0.012);
      this.bufferT = 0; this.gs = 0;
      if (!input.down) {
        this.charging = false; this.ball = true; this.gs = this.face * (8.6 + this.rev * 0.65); this.lock = 0;
        w.emit('spindash', this); w.shake(1.5);
      }
    } else if (input.down && !this.ball && Math.abs(this.gs) < 0.7 && !steep) {
      this.crouch = true; this.gs *= 0.6;
      if (dir) this.face = dir;
      if (press.jump) { this.charging = true; this.rev = 1.5; this.bufferT = 0; w.emit('rev', this); }
    } else if (input.down && !this.ball && Math.abs(this.gs) >= 0.7) { this.ball = true; w.emit('roll', this); }
    if (input.up && Math.abs(this.gs) < 0.2 && !this.ball && !this.charging) this.lookup = true;

    if (!this.charging) {
      if (this.ball) {
        this.gs += ty * (ty * this.gs > 0 ? P.rollDown : P.rollUp);
        if (dir && !this.lock && dir !== sign(this.gs)) this.gs += dir * P.rollDec;
        this.gs -= clamp(this.gs, -P.rollFric, P.rollFric);
        if (Math.abs(this.gs) < 0.5 && Math.abs(ty) < 0.2) this.ball = false;
      } else {
        // Pushing up a hill at walking pace: always make headway, so nobody gets stuck at the bottom of one
        if (climb && Math.abs(this.gs) < 2.8) this.gs += dir * 0.02; else if (Math.abs(ty) > 0.06) this.gs += P.slope * ty;
        if (dir && !this.lock && !this.crouch) {
          if (this.gs * dir < 0) {
            if (Math.abs(this.gs) > 3.5 && !this.skid) { this.skid = 16; w.emit('skid', this); }
            this.gs += dir * P.dec; if (this.gs * dir > 0) this.gs = dir * P.dec;
          } else {
            this.face = dir; this.skid = 0;
            if (Math.abs(this.gs) < P.top) this.gs = dir * Math.min(P.top, Math.abs(this.gs) + P.acc);
            else if (Math.abs(ty) < 0.1) this.gs -= sign(this.gs) * 0.012;     // extra speed fades only slowly
          }
        } else if (!this.lock) this.gs -= clamp(this.gs, -P.fric, P.fric);
        if (this.skid > 0) this.skid--;
      }
      this.gs = clamp(this.gs, -P.max, P.max);
    }
    // Too slow for a steep slope: slide back, or drop off if it is overhead
    if (steep && Math.abs(this.gs) < P.stick) {
      if (tmp.ny > -0.1) { this.leave(tmp, w); this.x += tmp.nx * 2; this.y += tmp.ny * 2; this.lock = 20; return; }
      if (!this.lock) this.lock = 24;
    }
    if (this.bufferT > 0 && !this.charging && !this.crouch) { this.jump(w, tmp); return; }

    if (this.plat) return this.ridePlat(w);
    if (r.opts.bridge && w.fallen(r, this.s)) { this.leave(tmp, w); this.ignore = r; this.ignoreT = 60; this.vy = 1; return; }
    const px = this.x, py = this.y, inside = r.loopAt(this.s);
    this.s += this.gs;
    if (inside && !r.loopAt(this.s)) this.done = inside;                  // out of the loop: it no longer catches him
    const over = 4;
    if (this.s > r.len + (r.next ? 0 : over)) {
      if (r.next) { this.s -= r.len; this.run = r.next; } else return this.leave(r.at(r.len, tmp), w, r, px, py);
    } else if (this.s < (r.prev ? 0 : -over)) {
      if (r.prev) { this.s += r.prev.len; this.run = r.prev; } else return this.leave(r.at(0, tmp), w, r, px, py);
    }
    this.place();
    this.wallCheck(w, px);
    this.vx = this.tx * this.gs; this.vy = this.ty * this.gs;
  }
  place() {
    const q = this.run.at(this.s, tmp), h = this.h, roll = this.run.twists.length ? this.run.rollAt(this.s) : null;
    if (roll !== null) { q.nx = Math.sin(roll) * 0.7; q.ny = -Math.cos(roll); }
    this.x = q.x + q.nx * h; this.y = q.y + q.ny * h; this.tx = q.tx; this.ty = q.ty; this.angle = roll !== null ? roll : Math.atan2(q.ty, q.tx); this.roll = roll;
  }
  /** Inside a transit tube: no control, just speed. */
  stepRide(w) {
    const { tube } = this.ride; this.ride.v = Math.min(tube.speed, this.ride.v + 0.5); this.ride.s += this.ride.v; const q = tube.at(Math.min(this.ride.s, tube.len), tmp); this.x = q.x; this.y = q.y; this.vx = q.tx * this.ride.v; this.vy = q.ty * this.ride.v; this.ball = true; this.angle = 0; if (Math.abs(q.tx) > 0.2) this.face = sign(q.tx);
    if (this.ride.s >= tube.len) { this.ride = null; this.launch(this.vx, this.vy); this.ball = true; this.lock = 14; this.airLock = 14; this.over = 60; w.emit('tubeout', this); w.shake(3); }
  }
  wallCheck(w, px) {
    const d = sign(this.gs); this.push = Math.max(0, this.push - 1);
    if (!this.gs) return;
    for (const g of w.terrain.near(this.x + d * SIDE, this.y)) {
      if (!g.wall || g.nx * d >= 0) continue;
      const top = Math.min(g.ay, g.ay + g.ty * g.l), bot = Math.max(g.ay, g.ay + g.ty * g.l);
      if (this.y + 4 < top || this.y - 8 > bot) continue;
      const pen = (this.x + d * SIDE - g.ax) * d;
      if (pen > 0 && (px + d * SIDE - g.ax) * d <= 7) { this.block(d, pen); return; }
    }
    for (const o of w.solids) {
      if (!o.box || o.gone) continue;
      const pen = d > 0 ? this.x + SIDE - (o.x - o.w / 2) : o.x + o.w / 2 - (this.x - SIDE);
      if (pen > 0 && pen < 16 + Math.abs(this.gs) && this.y + 8 > o.y && this.y - 8 < o.y + o.hh) {
        if ((this.attacking || (o.pane && (Math.abs(this.gs) > 0.4 || (o.lean = (o.lean || 0) + 1) > 8))) && o.smash) { o.smash(w, this); return; }
        this.block(d, pen); return;
      }
    }
  }
  block(d, pen) { this.gs = 0; if (this.run) { this.s -= d * pen; this.s = clamp(this.s, 0, this.run.len); this.place(); } else this.x -= d * pen; this.push = 4; if (this.ball) this.ball = false; }
  ridePlat(w) {
    const o = this.plat, px = this.x;
    if (o.gone || o.falling || o.off) { this.plat = null; this.ground = false; this.vx = this.gs; this.vy = o.vy || 0; this.coyoteT = P.coyote; return; }
    this.x += this.gs + (o.dx || 0); this.y = o.y - this.h; this.tx = 1; this.ty = 0; this.angle = 0; this.vx = this.gs; this.vy = 0;
    this.wallCheck(w, px);
    if (Math.abs(this.x - o.x) > o.w / 2 + 6) { this.plat = null; this.ground = false; this.vx = this.gs + (o.dx || 0); this.vy = 0; this.coyoteT = P.coyote; }
  }
  leave(q, w, run, px, py) {
    this.vx = q.tx * this.gs; this.vy = q.ty * this.gs;
    if (run) { this.x = q.x + q.nx * this.h + q.tx * 4 * sign(this.gs); this.y = q.y + q.ny * this.h; this.ignore = run; this.ignoreT = 14; }
    this.ground = false; this.run = null; this.coyoteT = P.coyote; this.jumping = false;
    if (this.vy < -4) { w.emit('launch', this); this.sprung = 0; }
  }
  jump(w, q) {
    this.bufferT = 0; this.coyoteT = 0;
    // Push off along the surface normal, but always mostly upward on ordinary slopes
    const nx = q.nx, ny = q.ny, onPlat = this.plat;
    this.vx = q.tx * this.gs + nx * P.jump + (onPlat?.dx || 0); this.vy = q.ty * this.gs + ny * P.jump;
    if (ny < -0.72 && Math.abs(this.gs) > P.top && nx * this.gs < 0) this.vx = q.tx * this.gs;                     // at a run, a jump off a rise costs no speed
    if (ny < -0.6) this.vy = Math.min(this.vy, -P.jump * 0.92);
    this.x += nx * 2; this.y += ny * 2;
    this.y += this.h - BALL; this.ground = false; this.run = null; this.plat = null; this.ball = true; this.jumping = true; this.canDouble = true; this.canDash = true; this.skid = 0;
    w.emit('jump', this);
  }

  // ---- in the air ----------------------------------------------------------------------
  stepAir(w, input, press) {
    this.air++; this.crouch = this.lookup = false; this.push = 0; this.charging = false;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0), up = input.up ? 1 : 0, down = input.down ? 1 : 0;
    if (this.hurtT > 0) this.hurtT--;
    const free = this.hurtT <= 0 && !this.frozen;
    if (free) this.lockOn = this.canDash ? this.findTarget(w, dir, down - up) : null;

    if (free && this.bufferT > 0) {
      if (this.coyoteT > 0) { this.jump(w, { tx: 1, ty: 0, nx: 0, ny: -1, gs: 0 }); this.vx = this.vx || this.gs; return; }
      if (press.jump && this.canDouble) {
        this.canDouble = false; this.canDash = true; this.jumping = true; this.dashT = 0; this.target = null; this.vy = -P.jump2; this.setBall(!this.suit); this.bufferT = 0; w.emit('double', this); if (this.suit) { this.wings = true; w.emit('wings', this); }
        if (dir && this.vx * dir < 2.5) this.vx = dir * 2.5;
      }
    }
    if (press.homing) this.dashBuf = 7; else if (this.dashBuf > 0) this.dashBuf--;
    if (free && this.dashBuf > 0 && this.canDash) {
      this.dashBuf = 0; this.canDash = false; this.wings = false; this.setBall(true); this.jumping = false; this.sprung = 0; this.dashAge = 0;
      this.dashV = Math.max(P.dashSpeed, Math.min(12, Math.abs(this.vx) * (dir && dir === sign(this.vx) ? 1 : 0)));
      this.aimDash(w, dir, down - up); w.emit(this.target ? 'homing' : 'airdash', this);
    } else if (this.dashT > 0 && ++this.dashAge <= 8 && (dir || down - up) && (dir !== this.aimX || down - up !== this.aimY)) this.aimDash(w, dir, down - up);   // arrow pressed a moment after Shift
    if (this.dashT > 0) {
      this.dashT--;
      if (this.target) {
        const t = this.target; if (t.dead || t.hidden) { this.target = null; this.dashT = 0; } else {
          const dx = t.x - this.x, dy = t.y - this.y, d = Math.hypot(dx, dy) || 1, v = Math.max(10.5, this.dashV); this.vx = dx / d * Math.min(v, d + 2); this.vy = dy / d * Math.min(v, d + 2); if (Math.abs(dx) > 4) this.face = sign(dx);
        }
      } else { this.vx = this.dashX * this.dashV; this.vy = this.dashY * this.dashV; }
      if (this.dashT === 0) { this.vx = clamp(this.vx, -7.5, 7.5); this.vy = clamp(this.vy, -4.5, 7); }
    } else {
      if (this.airLock > 0) { if (!--this.airLock) this.hoop = false; }                       // thrown by a launcher: let the arc play out
      else if (dir && free) {
        if (this.vx * dir < P.top) this.vx = this.vx * dir + P.airAcc * (this.vx * dir < 0 ? 2 : 1) > P.top ? dir * P.top : this.vx + dir * P.airAcc * (this.vx * dir < 0 ? 2 : 1);
        this.face = dir;
      }
      if (this.jumping && !input.jump && this.vy < -P.cut) this.vy = -P.cut;
      this.vy = Math.min(P.fall, this.vy + P.grav);
      if (this.wings && input.jump && this.vy > 0.95) { this.vy += (0.95 - this.vy) * 0.25; if (dir && this.vx * dir < 7.4) this.vx += dir * 0.05; }      // on his wings he sinks slowly for as long as Jump is held
    }
    this.angle *= 0.86; if (Math.abs(this.angle) < 0.02) this.angle = 0;
    this.move(w);
  }
  /** Point the dash. A held direction always wins: a drone is only homed in on if it lies that way. */
  aimDash(w, dx, dy) {
    this.aimX = dx; this.aimY = dy; this.target = this.findTarget(w, dx, dy); this.dashT = this.target ? 26 : P.dashTime;
    if (!dx && !dy) dx = this.face; const m = Math.hypot(dx, dy); this.dashX = dx / m; this.dashY = dy / m; if (dx) this.face = sign(dx);
  }
  setBall(on) { if (this.ball !== on) { this.y += on ? STAND - BALL : BALL - STAND; this.ball = on; } }

  /** Best enemy in range. With a direction held it has to lie that way; otherwise the nearest, preferring ahead. */
  findTarget(w, dx, dy) {
    let best = null, score = 1e9; const m = Math.hypot(dx, dy);
    for (const e of w.targets()) {
      const ex = e.x - this.x, ey = e.y - this.y, d = Math.hypot(ex, ey);
      if (d > P.homeRange || d < 4) continue;
      let q = d;
      if (m) { const c = (ex * dx + ey * dy) / (d * m); if (c < 0.83) continue; q = d * (2 - c); }
      else if (ex * this.face < -8) q = d * 1.8;
      if (q < score && w.clear(this.x, this.y, e.x, e.y)) { score = q; best = e; }
    }
    return best;
  }

  move(w) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(this.vx), Math.abs(this.vy)) / 5));
    for (let i = 0; i < n; i++) {
      const px = this.x, py = this.y;
      this.x += this.vx / n; this.y += this.vy / n;
      if (this.collide(w, px, py)) return;
    }
  }
  collide(w, px, py) {
    if (this.done && Math.abs(this.x - this.done.x) > this.done.r + 40) this.done = null;
    const h = this.h, x = this.x, y = this.y, near = this.done ? w.terrain.near(x, y).filter(g => !g.lp || g.lp !== this.done) : w.terrain.near(x, y);
    // walls and ceilings
    for (const g of near) {
      if (!g.full || this.vx * g.nx + this.vy * g.ny >= 0) continue;
      if (g.ny < -0.5) continue;
      const wallish = Math.abs(g.nx) > 0.6, pts = wallish ? [[-g.nx * SIDE, 0], [-g.nx * SIDE, -h + 6], [-g.nx * SIDE, h - 6]] : [[-HALF, -h], [HALF, -h]];
      for (const [ox, oy] of pts) {
        const d0 = (px + ox - g.ax) * g.nx + (py + oy - g.ay) * g.ny, d1 = (x + ox - g.ax) * g.nx + (y + oy - g.ay) * g.ny;
        if (d0 < -7 || d1 >= 0 || d1 < -16) continue;
        const u = (x + ox - g.ax) * g.tx + (y + oy - g.ay) * g.ty; if (u < -0.5 || u > g.l + 0.5) continue;
        const along = this.vx * g.tx + this.vy * g.ty;
        if (g.loop) { const q = this.intoLoop(g, along); if (Math.abs(q) > 3.2) { this.attach(w, g, g.s + u, q); return true; } }
        this.x -= g.nx * d1; this.y -= g.ny * d1;
        const into = this.vx * g.nx + this.vy * g.ny; this.vx -= g.nx * into; this.vy -= g.ny * into;
        if (this.dashT && wallish) this.dashT = 0;
        break;
      }
    }
    // floors
    let hit = null, top = 1e9, hu = 0;
    for (const g of near) {
      if (g.ny > -0.3 || (g.ny > -0.5 && !g.loop) || g.wall || g.ceil || g.roll < 0.6 || (g.run === this.ignore && this.ignore) || (g.run?.opts.bridge && w.fallen(g.run, g.s))) continue;
      if (this.vx * g.nx + this.vy * g.ny >= 0) continue;
      for (const ox of [0, -HALF, HALF]) {
        const d0 = (px + ox - g.ax) * g.nx + (py + h - g.ay) * g.ny, d1 = (this.x + ox - g.ax) * g.nx + (this.y + h - g.ay) * g.ny;
        if (d0 < -5 || d1 >= 0 || d1 < -18) continue;
        const u = (this.x + ox - g.ax) * g.tx + (this.y + h - g.ay) * g.ty; if (u < -1 || u > g.l + 1) continue;
        const sy = g.ay + g.ty * u; if (sy < top) { top = sy; hit = g; hu = u - ox * g.tx; }
      }
    }
    for (const o of w.solids) {
      if (o.gone || o.off || o.pane || this.vy < 0 || Math.abs(this.x - o.x) > o.w / 2 + HALF) continue;
      if (py + h <= o.y + 5 + Math.max(0, o.dy || 0) && this.y + h >= o.y && o.y < top) {
        if (this.ball && o.smash && this.vy > 1) { o.smash(w, this); this.vy = -4.2; return false; }
        return this.landPlat(w, o);
      }
    }
    for (const o of w.solids) if (o.box && !o.gone && this.y + h > o.y + 6 && this.y - h < o.y + o.hh) {
      const pen = o.w / 2 + SIDE - Math.abs(this.x - o.x); if (pen <= 0) continue;
      if ((this.attacking || (o.pane && Math.abs(this.vx) > 0.4)) && o.smash) { o.smash(w, this); continue; }
      const side = sign(this.x - o.x); this.x += side * pen; if (this.vx * side < 0) this.vx = 0;
    }
    if (hit) { let along = this.vx * hit.tx + this.vy * hit.ty; if (!hit.loop && hit.ny < -0.72 && Math.abs(this.vx) > P.top && along * this.vx > 0 && Math.abs(along) < Math.abs(this.vx)) along = this.vx;   // nor does coming down on one
      this.attach(w, hit, hit.s + hu, hit.loop ? this.intoLoop(hit, along) : along); return true; }
    return false;
  }
  /** Jumping into the far side of a loop carries your speed up the wall instead of killing it. */
  intoLoop(g, along) { const v = Math.hypot(this.vx, this.vy); return Math.abs(this.vx) > 2.5 && this.vx * g.nx < 0 && this.vx * along <= Math.abs(this.vx) * v * 0.92 ? sign(this.vx) * Math.max(v, 7.5) : along; }
  attach(w, g, s, along) {
    const fall = this.vy, keepBall = this.held.down && Math.abs(along) > 0.7;
    this.run = g.run; this.s = clamp(s, 0, g.run.len); this.gs = clamp(along, -P.max, P.max); this.plat = null;
    this.landed(w, fall, keepBall); this.place();
  }
  landPlat(w, o) { const fall = this.vy; this.run = null; this.plat = o; this.gs = this.vx - (o.dx || 0); this.landed(w, fall, false); this.y = o.y - this.h; this.angle = 0; o.step?.(w); return true; }
  landed(w, fall, keepBall) {
    this.ground = true; this.wings = false; this.hoop = false; this.ball = keepBall; this.jumping = false; this.dashT = 0; this.target = null; this.sprung = 0; this.hurtT = 0; this.coyoteT = 0; this.ignore = null;
    if (fall > 3) w.emit('land', this, { hard: fall > 9 });
  }

  // ---- everything else -----------------------------------------------------------------
  shoot(w) {
    if (this.shootCd || this.hurtT > 0 || this.charging || (this.ball && this.ground) || this.dashT) return;
    if (!this.ground) this.setBall(false);
    this.shootCd = 13; this.shootT = 22;
    const a = this.ground ? this.angle : 0, c = Math.cos(a), s = Math.sin(a), f = this.face, up = this.crouch ? -10 : 2, reach = this.crouch ? 20 : 22;
    const x = this.x + c * reach * f + s * up, y = this.y + s * reach * f - c * up;
    const v = 10.5 + Math.max(0, (this.ground ? this.gs : this.vx) * f) * 0.7;
    w.fire({ x, y, vx: c * v * f, vy: s * v * f, angle: a, face: f });
    w.emit('laser', this, { x, y });
  }
  bounce(v) { this.wings = false; this.vy = -v; this.dashT = 0; this.target = null; this.canDash = true; this.canDouble = true; this.jumping = v > 5 && this.held.jump; this.ground = false; this.run = null; this.plat = null; this.setBall(true); }
  repel(dx) { this.leaveGround(); this.vx = dx * 5; this.vy = -3.6; this.ball = false; this.dashT = 0; this.target = null; this.lock = 10; this.canDash = true; }
  /** Drawn into a transit tube. */
  enter(w, tube) { this.leaveGround(); this.ride = { tube, s: 0, v: Math.max(8, this.speed) }; this.ball = true; this.charging = false; this.dashT = 0; this.target = null; this.hurtT = 0; w.emit('tubein', this); }
  leaveGround() { if (this.ground) { this.ground = false; this.run = null; this.plat = null; this.y -= 2; } }
  launch(vx, vy) { this.leaveGround(); if (vx !== null) { this.vx = vx; if (vx) this.face = sign(vx); } this.vy = vy; this.ball = false; this.wings = false; this.charging = false; this.jumping = false; this.sprung = 60; this.dashT = 0; this.target = null; this.canDash = this.canDouble = true; this.coyoteT = 0; this.bufferT = 0; this.hurtT = 0; this.ignore = null; }
  hurt(w, fromX) {
    if (this.invuln || this.dead || this.frozen) return false;
    if (this.bolts <= 0) { this.die(w); return true; }
    this.bolts--; this.invuln = 150; this.hurtT = 34; this.wings = false; this.charging = false; this.leaveGround(); this.ball = false; this.dashT = 0; this.target = null;
    const run = w.chase?.dir === 'right' ? Math.max(0, this.vx) : 0;      // running from the cloud: a stumble, not a stop
    if (run > 4) { this.vx = Math.max(6, run * 0.7); this.vy = -3.2; this.hurtT = 14; } else { this.vx = (this.x < fromX ? -1 : 1) * 2.4; this.vy = -4; }
    this.jumping = false; w.emit('hurt', this); w.shake(4);
    return true;
  }
  die(w) { if (this.dead) return; this.dead = 1; this.ground = false; this.run = null; this.plat = null; this.ball = this.charging = false; this.vy = -6.5; this.vx = 0; this.angle = 0; w.emit('die', this); w.shake(6); }

  setAnim(input) {
    const v = Math.abs(this.gs), aim = this.shootT > 0; let a;
    if (this.hurtT > 0) a = 'hurt';
    else if (this.charging) a = 'spindash';
    else if (this.dashT > 0) a = 'homing';
    else if (this.ball) a = 'ball';
    else if (this.wings && !this.ground && !aim) a = this.vy < -1 ? 'climb' : input.jump ? 'glide' : 'fall';
    else if (!this.ground) a = aim ? 'shoot_air' : this.sprung && this.vy < 1 ? 'spring' : Math.hypot(this.vx, this.vy) > 7 && this.vy < 4 ? 'sprint' : 'fall';
    else if (this.crouch) a = aim ? 'shoot_crouch' : 'crouch';
    else if (this.skid > 0 && v > 0.5) a = 'skid';
    else if (this.push > 0) a = 'push';
    else if (v > 5.7) a = aim ? 'shoot_sprint' : 'sprint';
    else if (v > 0.25) a = aim ? 'shoot_run' : v < 1.5 ? 'walk' : 'run';
    else if (aim) a = 'shoot_stand';
    else if (this.lookup) a = 'lookup';
    else if (this.edge()) a = 'balance';
    else a = this.idleT > 300 ? 'bored' : 'idle';
    this.idleT = a === 'idle' || a === 'bored' ? this.idleT + 1 : 0;
    if (a !== this.anim) { const from = GAIT[this.anim], to = GAIT[a]; this.animT = from && to ? this.animT % from * to / from : 0; this.anim = a; }      // from one gait to another: the same foot stays in front
    // Legs and spin follow the actual speed
    this.animT += a === 'walk' ? v / 3.5 : a === 'run' ? 0.08 + v * 0.06 : a === 'shoot_run' ? 0.06 + v * 0.045 : a === 'sprint' || a === 'shoot_sprint' ? 0.34 : a === 'ball' ? 0.16 + Math.min(0.4, this.speed * 0.035) : a === 'spindash' ? 0.45 : a === 'idle' ? 0.104 : 0.12;
  }
  edge() { if (this.plat) return Math.abs(this.x - this.plat.x) > this.plat.w / 2 - 3; const r = this.run; return !!r && ((!r.next && this.s > r.len - 3) || (!r.prev && this.s < 3)); }
}
