// One play-through of a level. No drawing, sound or browser here: the same code runs under Node for the bot tests.
import { Player } from './player.js';
import { ENEMIES, GROUNDED } from './enemies.js';
import { Bolt, OBJECTS, SOLIDS } from './objects.js';
import { Visit, WizardBoss } from './wizard.js';
import { Chase, IMPACT, SHOCK } from './chase.js';
import { LevelBuilder } from './track.js';
import { rockAt } from './cave.js';
import { CAVE_OBJECTS, CAVE_SOLIDS } from './cavern.js';
import { DemonBoss } from './demon.js';
import { Guide } from './guide.js';
import { Homecoming } from './ending.js';
import { SuitUp, Takeoff } from './takeoff.js';
import { CITY_ENEMIES, CITY_OBJECTS, CITY_SOLIDS } from './city.js';

const FOES = { ...ENEMIES, ...CITY_ENEMIES }, THINGS = { ...OBJECTS, ...CAVE_OBJECTS, ...CITY_OBJECTS }, STANDS = { ...SOLIDS, ...CAVE_SOLIDS, ...CITY_SOLIDS };

export const DIFFICULTY = {
  easy: { bolts: 3, chase: 0.8, shot: 0.85, tell: 44, bossHp: 6, rest: 1.25 },
  normal: { bolts: 2, chase: 1, shot: 1, tell: 34, bossHp: 8, rest: 1 },
  hard: { bolts: 1, chase: 1.07, shot: 1.15, tell: 26, bossHp: 10, rest: 0.85 },
};
export const VIEW_H = 224;
const COL = 64;
/** One step towards `to`, starting and stopping softly; about `n` steps to get most of the way. Returns the new place and speed. */
const ease = (x, v, to, n) => { const o = 2 / n, e = Math.exp(-o), d = x - to, q = v + o * d; return [to + (d + q) * e, (v - o * q) * e]; };

export function buildLevel(def) {
  const L = new LevelBuilder(); def.build(L); L.finish();
  L.width ??= def.width ?? Math.max(...L.runs.map(r => r.maxX));
  // Lowest the camera may go at each x: a little under the lowest ground near by
  const n = Math.ceil(L.width / COL) + 1, low = new Float64Array(n).fill(-1e9);
  for (const r of L.runs) for (let i = 0; i < r.px.length; i++) { const c = Math.floor(r.px[i] / COL); if (c >= 0 && c < n && r.py[i] > low[c]) low[c] = r.py[i]; }
  const wide = low.map((_, i) => { let m = -1e9; for (let k = -5; k <= 5; k++) m = Math.max(m, low[Math.max(0, Math.min(n - 1, i + k))]); return m; });
  L.bottom = wide.map((_, i) => { let s = 0; for (let k = -3; k <= 3; k++) s += wide[Math.max(0, Math.min(n - 1, i + k))]; return s / 7 + 92; });
  L.top = Math.min(...L.runs.map(r => r.minY)) - 190; L.low = Math.max(...L.bottom);
  return L;
}

export class World {
  constructor(def, level, { difficulty = 'normal', viewW = 400, checkpoint = null, carry = {}, seed = 7 } = {}) {
    Object.assign(this, { def, level, terrain: level.terrain, d: DIFFICULTY[difficulty], viewW, events: [], enemies: [], objs: [], solids: [], visits: [], pshots: [], eshots: [], blasts: [], boss: null, lock: null,
      clock: 0, time: carry.time ?? 0, score: carry.score ?? 0, checkpoint, shakeAmt: 0, won: 0, seed: seed >>> 0, look: 0, wind: 0, ending: null, swarm: difficulty, nextDart: 0, ask: null, opened: 0 });
    for (const q of level.things) {
      const o = { ...q.o, run: q.run, s: q.s };
      if (FOES[q.type]) { const e = new FOES[q.type](q.x, q.y, o); if (GROUNDED.has(q.type)) { e.run = q.run; e.y = q.y - e.hh; } e.type = q.type; this.enemies.push(e); }
      else if (THINGS[q.type]) { const t = new THINGS[q.type](q.x, q.y, o); t.type = q.type; this.objs.push(t); }
      else if (STANDS[q.type]) { const t = new STANDS[q.type](q.x, q.y, o); t.type = q.type; this.solids.push(t); }
      else if (q.type === 'wizard') this.visits.push(new Visit(q.x, q.y, o));
      else if (q.type === 'start') this.start = q; else if (q.type === 'arena') this.arena = q; else if (q.type === 'guide') this.guide = q; else if (q.type === 'home') this.home = q; else if (q.type === 'pad') this.pad = q;
      else if (q.type !== 'prop') throw new Error('unknown thing in level: ' + q.type);
    }
    this.bridges = level.runs.filter(r => r.opts.bridge).map(r => ({ run: r, e: 0, on: false, v: 0, n: Math.ceil(r.len / 40), drop: [] }));
    this.chases = level.chases.map(c => new Chase(c)); this.crashT = level.crash === null ? null : checkpoint && checkpoint.x > level.crash ? 9999 : null;
    let at = { x: this.start.x, y: this.start.y };
    // Checkpoints count in the order the level lists them where the way winds, from left to right elsewhere
    this.winds = !!level.path; const posts = this.objs.filter(b => b.type === 'beacon'); posts.forEach((b, i) => { b.no = i; }); const last = checkpoint ? posts.findIndex(b => b.id === checkpoint.id) : -1;
    if (checkpoint) for (const b of posts) if (this.winds ? b.no <= last : b.x <= checkpoint.x + 1) { b.light(true); if (b.id === checkpoint.id) at = { x: b.x, y: b.y }; }
    if (checkpoint) for (const v of this.visits) if (v.x < at.x) v.gone = true;
    this.player = new Player(at.x, at.y - 40, carry.bolts ?? this.d.bolts); this.player.face = this.start.o.face ?? 1; if (this.guide) this.guide = new Guide(this.guide.x, this.guide.y, !!checkpoint);
    this.dress = null; if (def.suit) { if (checkpoint) this.player.suit = true; else this.dress = new SuitUp(); }      // level 6: he puts his armor on first
    // Restarting from a checkpoint in the middle of a chase: it is already on its way, a good way back
    if (checkpoint) for (const c of this.chases) { if (c.past(at)) c.done = true; else if (c.begun ? c.begun(at) : at.x > c.at) c.start(this, c.behind(at), 50); }
    this.cam = { x: 0, y: 0 }; this.camTo(true);
  }
  /** Has this part of a collapsing bridge gone already? */
  fallen(run, s) { for (const b of this.bridges) if (b.run === run) return b.on && s < b.e; return false; }
  stepBridges(p) {
    for (const b of this.bridges) {
      if (!b.on) { if (p.run === b.run && p.s > 90) { b.on = true; b.e = 0; b.v = 2; this.emit('collapse', p); } continue; }
      if (b.e >= b.run.len) { if (b.drop.length && this.clock - b.drop.at(-1).t > 200) continue; continue; }
      const lead = p.run === b.run ? p.s - b.e : 900; b.v = lead > 118 && lead < 900 ? Math.max(b.v, Math.min(17, Math.abs(p.gs) + (lead - 118) * 0.06)) : p.run === b.run ? Math.max(3.6, Math.min(b.v, lead < 90 ? 4.4 : Math.abs(p.gs))) : Math.min(13, b.v + 0.1); b.e = Math.min(b.run.len, b.e + b.v);
      while (b.drop.length < Math.floor(b.e / 40) || (b.e >= b.run.len && b.drop.length < b.n)) { const k = b.drop.length, q = b.run.at(k * 40 + 20); b.drop.push({ t: this.clock }); if (k % 2 === 0) this.emit('slab', { x: q.x, y: q.y }); }
    }
  }
  rand() { this.seed = (this.seed + 0x6D2B79F5) >>> 0; let t = this.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  emit(type, at, extra) { this.events.push({ type, x: at.x, y: at.y, src: at, ...extra }); }
  /** The chase under way, if any. */
  get chase() { return this.chases.find(c => c.on && !c.done) ?? null; }
  shake(n) { this.shakeAmt = Math.max(this.shakeAmt, n); }
  addScore(n, at) { this.score += n; if (n >= 100) this.emit('score', at, { n }); }
  reach(b) { if (this.winds && this.checkpoint && this.objs.some(q => q.id === this.checkpoint.id && q.no > b.no)) return; this.checkpoint = { id: b.id, x: b.x }; this.emit('beacon', b); if (this.player.bolts < 1) this.player.bolts = 1; }
  active(e, pad = 220) { return e.x > this.cam.x - pad && e.x < this.cam.x + this.viewW + pad && e.y > this.cam.y - pad && e.y < this.cam.y + VIEW_H + pad; }
  *targets() { for (const e of this.enemies) if (!e.dead && this.active(e, 30) && !(e.type === 'gnat' && e.live)) yield e; if (this.boss?.vulnerable) yield this.boss; if (this.winds) for (const o of this.objs) if (o.lure && !o.off && this.active(o, 30)) yield o; for (const o of this.solids) if (o.type === 'crate' && !o.gone && o.o.target) yield o; }
  /** No solid ground between two points. */
  clear(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14); for (let i = 1; i < n; i++) if (this.solidAt(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false; return true; }
  solidAt(x, y) {
    if (this.level.cave) return rockAt(this.level, x, y);
    for (const r of this.terrain.runs) { if (x < r.minX || x > r.maxX || y < r.minY) continue; for (const q of r.sections) if (q.fill && !q.loop && x >= r.px[q.i] && x <= r.px[q.j]) { const s = r.yAt(x); if (s !== null && y > s + 2 && (q.fill === 'bottom' || y < s + q.fill)) return true; } }
    return false;
  }
  fire(s) { if (this.pshots.length < 4) this.pshots.push({ t: 0, ...s }); }
  enemyFire(s) { this.eshots.push({ t: 0, r: { shot: 5, orb: 7, big: 12, rain: 6, bomb: 6, roller: 8, shell: 7, stal: 8 }[s.kind], life: 200, ...s }); }
  dropBolt(x, y) { const b = new Bolt(x, y, { drop: 600 }); b.type = 'bolt'; this.objs.push(b); this.emit('pop', b); }
  win() { this.won = 1; this.player.invuln = 9999; this.emit('win', this.player); }

  step(input) {
    this.clock++; const p = this.player; if (!p.dead && !this.won && !(this.ending && !this.boss) && !(this.boss && (this.boss.state === 'intro' || this.boss.down))) this.time++;
    if (this.won) this.won++;
    if (this.ending) { for (const o of this.objs) if (this.active(o, 260)) o.update(this); if (this.boss) { this.boss.t++; this.boss.animT++; } for (const c of this.chases) c.step(this); this.ending.step(this); this.shakeAmt = 0; this.camTo(false); return; }
    for (const s of this.solids) if (s.lane || this.active(s, 500)) s.update(this);
    if (p.plat?.dy) p.y += p.plat.dy;
    p.frozen = !!(this.boss && this.boss.state === 'intro' && this.boss.t < 190) || (this.won > 30) || !!this.boss?.down || !!this.guide?.holds || !!this.dress; if (this.dress) { this.dress.step(this); if (this.dress.done) this.dress = null; }
    p.update(this, input); this.stepBridges(p);
    if (this.wind && !p.dead && !p.frozen) { if (p.ground) { if (!p.charging) p.gs += this.wind * 1.4; } else p.vx += this.wind; }
    if (!p.ride && !p.dead) for (const t of this.level.tubes) if (Math.abs(p.x - t.px[0]) < 30 && Math.abs(p.y - t.py[0]) < 34 && (p.ground ? p.gs * p.tx : p.vx) * (t.tx[0] || 1) > -0.5) { p.enter(this, t); break; }
    if (!p.dead) {
      if (this.lock) { const a = this.lock.a ?? this.lock.x + 12, b = this.lock.b ?? this.lock.x + this.viewW - 12; if (p.x < a) { p.x = a; this.stopSide(p, 1); } if (p.x > b) { p.x = b; this.stopSide(p, -1); } } else if (p.x < 14) { p.x = 14; this.stopSide(p, 1); }
      if (p.y > this.bottomAt(p.x) + 40) p.die(this);
    }
    for (const e of this.enemies) if (!e.dead && this.active(e)) { e.update(this); this.contact(e, p); }
    for (const v of this.visits) if (!v.gone) v.update(this);
    this.guide?.update(this); if (this.home && !p.dead && p.ground && p.x < this.home.x) { this.ending = new Homecoming(this, this.home); return; } if (this.pad && !p.dead && p.ground && p.x > this.pad.x - 130) { this.ending = new Takeoff(this, this.pad); return; }
    if (this.boss && !this.boss.dead) { this.boss.update(this); this.contactBoss(this.boss, p); }
    for (const o of this.objs) if (!o.gone && (o.on || o.o.over || this.active(o, 260))) { o.update(this); if (!p.dead) o.touch(this, p); }
    this.shots(p); for (const c of this.chases) c.step(this);
    if (this.level.crash !== null) { if (this.crashT !== null) { const t = ++this.crashT; if (t === IMPACT) { this.shake(9); this.emit('impact', p); } else if (t === IMPACT + 14) this.emit('jet', p); else if (t === SHOCK) { this.shake(11); this.emit('shock', p); } else if (t > IMPACT && t < SHOCK) this.shake(1 + 4 * (t - IMPACT) / (SHOCK - IMPACT)); } else if (p.x > this.level.crash) { this.crashT = 0; this.emit('falling', p); } }
    if (this.objs.some(o => o.gone)) this.objs = this.objs.filter(o => !o.gone);
    if (this.arena && !this.boss && !p.dead && p.x > this.arena.x - 10 && p.ground) this.startBoss();
    this.shakeAmt = this.shakeAmt > 0.2 ? this.shakeAmt * 0.88 : 0;
    this.camTo(false);
  }
  stopSide(p, dir) { if (p.ground) { if (p.gs * dir < 0) p.gs = 0; if (p.run) { const f = p.run.px[0]; p.s = Math.max(0, p.run.len * 0 + this.sAt(p.run, p.x)); p.place(); } } else if (p.vx * dir < 0) p.vx = 0; }
  sAt(r, x) { let lo = 0, hi = r.px.length - 1; for (const q of r.sections) if (!q.loop && x >= r.px[q.i] && x <= r.px[q.j]) { lo = q.i; hi = q.j; break; } while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.px[m] <= x) lo = m; else hi = m; } return r.s[lo] + (x - r.px[lo]); }
  startBoss() { const cx = this.arena.x + (this.arena.o.offset ?? 60); this.lock = { x: cx - this.viewW / 2 }; this.boss = new (this.def.boss === 'demon' ? DemonBoss : WizardBoss)(this, cx, this.arena.y); this.eshots.length = 0; this.emit('bossintro', this.boss); }

  overlap(p, e) { return Math.abs(p.x - e.x) < e.hw + (p.attacking ? 11 : 8) && Math.abs(p.y - e.y) < e.hh + p.h - 3; }
  contact(e, p) {
    if (p.dead || p.ride || !this.overlap(p, e) || e.dead) return;
    if (p.attacking) {
      const g = e.guard(p);
      if (g === 'open') {
        const air = !p.ground, homed = p.dashT > 0; e.damage(this, 3, p); this.emit('hit', e);
        if (air && !p.hoop) p.bounce(homed ? 6.1 : Math.max(4.4, Math.min(7, p.held.jump ? Math.abs(p.vy) : 4.4))); if (homed) p.vx = Math.max(-5, Math.min(5, p.vx * 0.45));
        return;
      }
      if (g === 'clang') { if (!p.clang) { p.repel(p.x < e.x ? -1 : 1); this.emit('clang', { x: (p.x + e.x) / 2, y: p.y }); } p.clang = 12; return; }
    }
    if (e.meek) return;
    if (p.clang) { p.clang--; return; }
    p.hurt(this, e.x);
  }
  contactBoss(b, p) {
    if (p.dead || b.hidden || b.ghost || b.state === 'out' || b.state === 'in' || b.state === 'intro' || b.state === 'defeat' || !this.overlap(p, b)) return;
    if (p.attacking) {
      if (b.vulnerable) { b.damage(this, 1); const air = !p.ground; p.bounce(air ? 5.6 : 4.5); p.vx = (p.x < b.x ? -1 : 1) * 3; p.invuln = Math.max(p.invuln, 14); return; }
      if (b.state !== 'hurt' && !p.clang) { p.repel(p.x < b.x ? -1 : 1); p.invuln = Math.max(p.invuln, 20); this.emit('clang', { x: (p.x + b.x) / 2, y: p.y }); p.clang = 10; } return;
    }
    if (p.clang) { p.clang--; return; }
    if (b.state !== 'tired' && b.state !== 'hurt' && b.state !== 'sink') p.hurt(this, b.x);
  }
  shots(p) {
    for (const s of this.pshots) {
      s.t++; const n = 2;
      for (let i = 0; i < n && !s.gone; i++) {
        s.x += s.vx / n; s.y += s.vy / n;
        if (s.t > 38 || s.x < this.cam.x - 20 || s.x > this.cam.x + this.viewW + 20) { s.gone = true; break; }
        if (this.solidAt(s.x, s.y)) { s.gone = true; this.emit('lhit', s); break; }
        for (const e of this.enemies) if (!e.dead && Math.abs(s.x - e.x) < e.hw + 8 && Math.abs(s.y - e.y) < e.hh + 3 && this.active(e, 0)) { s.gone = true; if (e.laserGuard(s) === 'open') { e.damage(this, 1, s); this.emit('lhit', s); } else this.emit('clang', s); break; }
        if (s.gone) break;
        for (const o of this.eshots) if ((o.kind === 'orb' || o.kind === 'bomb') && Math.hypot(o.x - s.x, o.y - s.y) < o.r + 8) { o.gone = s.gone = true; this.emit('pop', o); this.addScore(50, o); break; }
        if (s.gone) break;
        for (const o of this.objs) if (o.mark && Math.abs(s.x - o.x) < 20 && Math.abs(s.y - o.y) < o.r) { s.gone = true; o.shot(this, s); break; }
        if (s.gone) break;
        const b = this.boss; if (b && !b.hidden && !b.dead && !b.ghost && b.state !== 'out' && b.state !== 'in' && b.state !== 'defeat' && Math.abs(s.x - b.x) < b.hw + 6 && Math.abs(s.y - b.y) < b.hh) { s.gone = true; if (b.damage(this, 0.5)) this.emit('lhit', s); else this.emit('clang', s); break; }
        for (const c of this.solids) if (c.box && !c.gone && Math.abs(s.x - c.x) < c.w / 2 + 4 && s.y > c.y - 2 && s.y < c.y + c.hh) { if (c.smash) c.smash(this); else this.emit('clang', s); s.gone = true; break; }
      }
    }
    for (const s of this.eshots) {
      s.t++; if (s.g) s.vy += s.g; s.x += s.vx; s.y += s.vy;
      if (s.t > s.life || !this.active(s, 120)) { s.gone = true; continue; }
      if (s.kind !== 'roller' && s.t > 2 && this.solidAt(s.x, s.y + s.r * 0.5)) {
        s.gone = true;
        if (s.kind === 'shell') { this.emit('shell', s); this.blasts.push({ x: s.x, y: s.y - 6, r: 15, t: 0 }); this.shake(3); }
        else if (s.kind === 'stal') { this.emit('stalhit', { x: s.x, y: s.y + 8, small: true }); this.shake(1.6); }
        else if (s.kind === 'bomb') { this.emit('bomb', s); this.blasts.push({ x: s.x, y: s.y - 6, r: 24, t: 0 }); this.shake(2); }
        else if (s.kind === 'big') { const y = (this.terrain.floorBelow(s.x, s.y - 40)?.y ?? s.y) - 11; for (const d of [-1, 1]) this.enemyFire({ x: s.x + d * 8, y, vx: d * 2.8 * this.d.shot, vy: 0, kind: 'roller', life: 170 }); this.emit('burst', s); this.shake(3); }
        else this.emit(s.kind === 'rain' ? 'lance' : 'pop', s); continue;
      }
      const hh = s.kind === 'rain' ? 12 : s.kind === 'stal' ? 15 : s.r;
      if (!p.dead && Math.abs(p.x - s.x) < s.r + 7 && Math.abs(p.y + (p.crouch ? 9 : 0) - s.y) < hh + (p.crouch ? 9 : p.h - 4)) {
        if (p.dashT && (s.kind === 'orb')) { s.gone = true; this.emit('pop', s); continue; }
        if (p.hurt(this, s.x)) { s.gone = true; if (s.kind === 'bomb') this.emit('bomb', s); else if (s.kind === 'shell') this.emit('shell', s); }
      }
    }
    for (const b of this.blasts) { b.t++; if (b.t < 8 && !p.dead && Math.hypot(p.x - b.x, p.y - b.y) < b.r + 12) p.hurt(this, b.x); }
    if (this.pshots.some(s => s.gone)) this.pshots = this.pshots.filter(s => !s.gone);
    if (this.eshots.some(s => s.gone)) this.eshots = this.eshots.filter(s => !s.gone);
    if (this.blasts.length) this.blasts = this.blasts.filter(b => b.t < 10);
  }
  bottomAt(x) { const b = this.level.bottom, k = Math.max(0, Math.min(b.length - 1.001, x / COL)), i = Math.floor(k); return b[i] + (b[i + 1] - b[i]) * (k - i); }
  /** The camera in a cave. How high Flash stands in the picture depends on the place alone, never on what he is doing: it changes once,
   *  slowly, on the way into a shaft and once on the way out (level.views). Jumps leave the picture where it is. */
  caveCam(snap) {
    const p = this.player, c = this.cam, V = this.level.views;
    // Which view holds? He has to stand somewhere to get into one, so that jumping near its rim changes nothing.
    if (this.view && (p.y > this.view.y1 || p.ground && (p.x < this.view.x0 - 50 || p.x > this.view.x1 + 50 || p.y < this.view.y0))) this.view = null;
    if (!this.view && (p.ground || snap)) this.view = V.find(v => p.x > v.x0 && p.x < v.x1 && p.y > v.y0 && p.y < v.y1 - 30) ?? null;
    const at = this.view?.at ?? 139, wide = this.view?.zoom ?? 1; if (snap) { this.at = at; this.atV = 0; this.camV = 0; this.baseY = this.leftY = p.y; this.wide = wide; this.soft = 15; }
    [this.at, this.atV] = ease(this.at, this.atV, at, 34); this.wide += (wide - this.wide) * 0.03;
    const slack = this.at > 150 ? 2 : 22;      // where he stands low in the picture there is no room to wait: follow a fall at once
    // The height that counts is that of the ground he left. It only follows him in the air when he drops below it or a spring throws him.
    const stands = p.ground || !!p.ride; if (stands || p.sprung) this.baseY = this.leftY = p.y; else { const deep = p.y - this.leftY; if (deep > slack) this.baseY = Math.max(this.baseY, p.y - Math.max(0, slack - (deep - slack) * 0.4)); }
    const falls = !stands && !p.sprung && p.y > this.leftY + slack && p.vy > 0, lead = p.ground && !p.plat ? p.gs * p.ty * 12 : falls ? p.vy * (slack < 22 ? 7 : 4) : 0;      // down a slope or in a long fall: keep pace with him
    let ty = Math.min(this.baseY + lead - this.at, p.y - 48) + this.look; if (this.lock) ty = (this.arena ?? this.home).y - 178;
    const maxY = this.bottomAt(c.x + this.viewW / 2) - VIEW_H; ty = Math.min(ty, maxY); if (snap) { c.y = ty; return; }
    this.soft = falls ? 8 : stands ? (this.air0 ? Math.max(8, Math.min(15, 15 - this.camV)) : Math.min(15, this.soft + 0.3)) : 10; this.air0 = !stands;      // after a fall it stops quickly but not at once
    [c.y, this.camV] = ease(c.y, this.camV, ty, this.soft);
    if (c.y > maxY) { c.y = maxY; this.camV = Math.min(0, this.camV); } if (p.y - c.y < 26) c.y = p.y - 26; if (p.y - c.y > 186 && c.y < maxY) c.y = Math.min(maxY, p.y - 186);
  }
  camTo(snap) {
    const p = this.player, c = this.cam; if (p.dead) return;
    const v = p.ground ? p.gs * p.tx : p.vx; const chased = p.run && this.bridges.some(b => b.on && b.run === p.run), chase = this.chase, flee = chase?.dir === 'right', rise = chase?.dir === 'up', sink = chase?.dir === 'down'; this.ahead = (this.ahead ?? 0) + (Math.max(-78, Math.min(chased && !flee ? -24 : flee ? 74 : 78, v * 9)) - (this.ahead ?? 0)) * 0.05;
    const wantLook = p.lookup ? -64 : p.crouch && !p.charging ? 56 : 0; this.lookT = wantLook ? (this.lookT || 0) + 1 : 0; this.look += ((this.lookT > 45 ? wantLook : 0) - this.look) * 0.08;
    let tx = p.x + this.ahead - this.viewW / 2, ty = p.y + (p.ball ? -6 : 0) - VIEW_H * (rise ? 0.6 : sink ? 0.58 : 0.56) + this.look;
    if (this.lock) tx = this.lock.x;
    const maxY = this.bottomAt(tx + this.viewW / 2) - VIEW_H; tx = Math.max(0, Math.min(this.level.width - this.viewW, tx));
    const fast = Math.max(0, Math.min(1, (p.speed - 7.5) / 6.5)), high = p.ground || p.ride || this.winds ? 0 : Math.min(1, p.air / 40) * 0.6; c.zoom = (c.zoom ?? 1) + ((this.lock ? 1 : 1 - Math.max(0.2 * Math.max(fast, high), rise || sink ? 0.15 : flee ? 0.18 : this.winds ? 1 - (this.wide ?? 1) : 0)) - (c.zoom ?? 1)) * (snap ? 1 : 0.035);
    if (snap) { c.x = tx; c.y = Math.min(maxY, ty); if (this.winds) { this.caveCam(true); c.zoom = this.wide; } return; }
    const dx = tx - c.x, lim = this.lock ? 5 : 20; c.x += Math.max(-lim, Math.min(lim, this.lock ? dx * 0.08 : dx * 0.32));
    if (this.winds) { this.caveCam(false); return; }
    if (this.lock?.y !== undefined) { c.y += (this.lock.y - 178 - c.y) * 0.12; return; }      // on the tram the picture does not hop along
    // Up and down: follow the ground closely, but let short hops happen without moving the picture
    let dy = ty - c.y; if (!p.ground) dy = dy < -34 ? dy + 34 : dy > 20 ? dy - 20 : 0;
    c.y += Math.max(-18, Math.min(18, dy * (p.ground ? 0.16 : 0.24))); c.y = Math.min(c.y, maxY);
    const sy = p.y - c.y; if (sy < 26) c.y = p.y - 26; if (sy > 186 && c.y < maxY) c.y = Math.min(maxY, p.y - 186);
    if (this.lock) c.y += ((this.lock.y ?? this.arena.y) - 178 - c.y) * 0.3;
  }
}
