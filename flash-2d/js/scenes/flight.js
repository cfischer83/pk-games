// The second half of level 6: Flash seen from behind, flying through the streets to the Tower. Runs the flight (js/sim/flight.js) and shows it (js/render/flight/).
// Pause, options, game over and results are those of every other level.
import { PlayScene } from './play.js';
import { FlightWorld, FLY } from '../sim/flight.js';
import { Route } from '../sim/route.js';
import { City } from '../render/flight/city.js';
import { FlightView } from '../render/flight/view.js';
import { Stage } from '../render/flight/stage.js';
import { C, drawText, measureText, panel, promptFor } from '../render/ui.js';

const time = f => { const s = Math.floor(f / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Builds the city once and keeps it, so that the change-over from running to flying comes without a wait. */
export function prepareFlight(game, def) {
  return game.flight ??= (async () => {
    const route = new Route(def.route), city = new City({ ...def, route }), [img, meta] = await Promise.all([game.assets.image('img/sprites/heroes/flash_flight.webp'), fetch('img/sprites/heroes/flash_flight.json').then(r => r.json())]), view = new FlightView(game.view.world);
    view.pick(matchMedia('(pointer: coarse)').matches && !window.desktop); await new Promise(r => setTimeout(r)); view.setup(city, img); return { route, city, view, sheet: { img, meta } };
  })().catch(e => { game.flight = null; throw e; });
}

export class FlightScene extends PlayScene {
  constructor(game, o) { super(game, o); Object.assign(this, { fly: this.def.flight, carry: o.carry ?? null, card: 0, smooth: true, marks: [], shotsFired: 0, rolled: 0, slow: 0, seen: 0, lives: o.carry?.lives ?? 3, nextLife: (Math.floor((o.carry?.score ?? 0) / 25000) + 1) * 25000 }); }      // points come faster in the air, so extra lives are further apart
  async load() {
    const a = this.assets = this.game.assets; await Promise.all([a.loadSprites(), a.heroes(['flash'])]); try { Object.assign(this, await prepareFlight(this.game, this.fly)); } catch (e) { console.warn('no 3D on this device', e); this.broken = true; return; } this.stage = new Stage(this.view, this.city, this.sheet); const [land, back] = await Promise.all(['land', 'back'].map(n => a.image(`img/story2/flash_${n}.webp`))); this.end = { land, back };
    for (const m of [this.def.flightMusic, this.def.landMusic]) if (m) this.game.audio.preloadMusic(m); this.spawn(this.from ? { checkpoint: { id: this.from } } : this.carry ? { time: this.carry.time, score: this.carry.score } : null);
  }
  enter() { if (this.broken) return; this.playing = null; this.tune(0.6); this.game.view.world.hidden = false; this.game.input.flying(true); this.last = 0; }
  exit() { super.exit(); this.view?.rest(); this.game.view.world.hidden = true; this.game.input.flying(false); }
  tune(fade = 0.6) { const m = this.def.flightMusic; if (m !== this.playing) this.game.audio.music(m, { fade }); this.playing = m; }
  spawn(keep) { this.w = new FlightWorld(this.fly, { difficulty: this.game.settings.difficulty, from: keep?.checkpoint?.id ?? null, carry: keep ? { time: keep.time ?? 0, score: keep.score ?? 0 } : {}, route: this.route }); this.stage.fx.length = 0; this.stage.tips.length = 0; this.stage.camU = 0; this.stage.camY = 14; this.deadT = 0; this.marks.length = 0; this.cut = null; this.shown = null; }
  respawn() { const w = this.w; this.game.fade = 1; this.game.fadeDir = -0.05; this.spawn({ checkpoint: w.checkpoint, time: w.time, score: w.score }); this.tune(); }

  step() {
    if (this.broken) { if (++this.t === 1) this.t = 1; if (this.t > 240 || this.t > 40 && (this.game.input.pressed('confirm') || this.game.input.pointer.clicked)) this.onExit(); return; }
    const g = this.game, { input, audio } = g; this.t++; input.showTouch(!this.paused && !this.over && !this.results && !this.w?.arriving); if (this.menus()) return;
    const w = this.w, p = w.p, h = input.held, s = g.settings, ax = input.axis; w.assist = input.device === 'keyboard' ? 1 : 1.25;
    const act = this.wait > 0 ? {} : { x: ax.x, y: ax.y * (this.pull() ? -1 : 1), fire: h.shoot || h.jump, roll: h.homing }; if (this.wait > 0) this.wait--;
    this.was = { aimU: w.p.aimU, aimY: w.p.aimY }; w.step(act); for (const e of w.events) this.event(e); w.events.length = 0; this.stage.step(w); if (this.flash > 0) this.flash -= 0.06; for (const m of this.marks) m.t++; this.marks = this.marks.filter(m => m.t < 48); if (this.alert?.t > 0) this.alert.t--;
    this.passing(w, p); const go = clamp((p.v - 30) / 60, 0, 1); audio.loop('wind', p.dead || this.cut ? 0 : 0.28 + go * 0.4, 0.85 + go * 0.5 + p.boost * 0.012); audio.loop('jets', p.dead || this.cut?.still ? 0 : 0.35 + p.boost * 0.018, 0.94 + p.boost * 0.012 + Math.abs(this.stage.bank) * 0.05); audio.loop('beam', this.closeTo(w, p, 'beam') * 0.8);
    if (w.score >= this.nextLife) { this.nextLife += 25000; this.lives++; audio.sfx('oneup'); this.toast = { text: 'Extra life', t: 110 }; } if (this.toast && --this.toast.t <= 0) this.toast = null;
    if (p.dead) { if (p.dead === 70) this.stage.boom(p, false); if (p.dead > 104) { if (--this.lives > 0) this.respawn(); else this.gameOver(); } } if (w.arriving) this.arrive(w);
  }
  /** As in an aeroplane: pull back to climb, push forward to dive. On a touch screen he simply goes where the thumb goes. */
  pull() { return this.game.settings.flyBack && this.game.input.device !== 'touch'; }
  /** How near the closest thing of a kind is, 0 to 1, for its hum. */
  closeTo(w, p, kind) { let k = 0; for (const o of w.around(p.s - 10, p.s + 90)) if (o.kind === kind) k = Math.max(k, 1 - Math.abs(o.s - p.s) / 90); return k; }
  /** The rush of air when a bridge goes by. */
  passing(w, p) { for (const o of w.around(p.s - 3, p.s + 4)) { if (o.past || Math.abs(o.s - p.s) > 3) continue; o.past = true; if (o.kind === 'bridge') this.game.audio.sfx('flyby', { vol: 0.8, gap: 0.12 }); } }

  event(e) {
    const { w, stage: S } = this, a = this.game.audio, p = w.p, i = this.game.input, near = clamp(1 - Math.abs(e.s - p.s) / 260, 0.25, 1), s = (n, o = {}) => a.sfx(n, { pan: clamp((e.u - p.u) / 26, -0.8, 0.8), vol: near, ...o });
    switch (e.type) {
      case 'laser': a.sfx('flylaser', { pan: e.side * 0.12, vol: 0.6, gap: 0.05 }); S.shotT = 5; this.shotsFired++; break; case 'lhit': S.sparks(e, 4); if (!e.wall) s('laserhit', { vol: 0.45 * near, gap: 0.06 }); break;
      case 'hit': s('hit', { vol: 0.6 * near }); break; case 'boom': S.boom(e.src, e.big); s(e.big ? 'bigboom' : 'boom', { vol: Math.max(0.45, near) }); if (e.big) i.rumble(1, 1, 500); break;
      case 'score': this.marks.push({ t: 0, n: e.n, s: e.s, u: e.u, y: e.y + 2 }); break; case 'clear': this.toast = { text: 'Wave cleared  +500', t: 80, size: 32 }; a.sfx('beacon', { vol: 0.5, rate: 1.3 }); break;
      case 'eshot': s('eshot', { vol: 0.6 * near }); break; case 'charge': s('charge', { vol: 0.35 * near, gap: 0.2 }); break; case 'aim': s('gnat_warn', { vol: 0.9 }); break; case 'dart': s('dive', { vol: 0.9 }); break; case 'behind': a.sfx('dive', { pan: e.side * 0.9, rate: 0.7 }); this.alert = { side: e.side, t: 70 }; break; case 'release': s('release', { vol: 0.7 }); break;
      case 'roll': a.sfx('barrel'); this.rolled++; break; case 'throw': a.sfx('clang', { rate: 1.2 }); S.sparks(e, 8, [1, 0.8, 0.3], 0.5, 0.9); i.rumble(0.2, 0.6, 80); break; case 'fizz': S.sparks(e, 3, [1, 0.3, 0.2]); break;
      case 'scrape': { const q = { s: e.s + 0.5, u: p.u + e.side * 2.8, y: p.y }; S.sparks(q, 5, [1, 0.75, 0.35], 0.3, 0.5); a.sfx('skid', { vol: 0.35, gap: 0.12, pan: e.side * 0.5 }); break; }
      case 'hurt': a.sfx('hurt'); S.sparks(p, 14, [1, 0.8, 0.35], 0.6, 1); this.hudShake = 16; this.lastHit = e.why; if (this.game.settings.flashes) { this.flash = 0.45; this.flashC = [1, 0.22, 0.16]; } i.rumble(0.9, 0.7, 220); break; case 'die': a.sfx('die'); a.duckMusic(0.25, 1.4); i.rumble(1, 1, 400); break;
      case 'bolt': a.sfx('bolt'); S.sparks(p, 10, [1, 0.9, 0.3], 0.4, 0.9); this.hudPop = 12; break; case 'heal': a.sfx('bolt', { rate: 1.2 }); this.hudPop = 12; break;
      case 'hoop': a.sfx('hoop', { rate: 0.94 + Math.min(8, e.n) * 0.05, vary: 0 }); S.sparks(p, 8, [0.4, 1, 1], 0.6, 0.9); i.rumble(0.2, 0.5, 90); break;
      case 'open': a.sfx('lock_open'); a.sfx('barrier_down'); i.rumble(0.4, 0.5, 120); break; case 'beacon': a.sfx('beacon'); this.toast = { text: e.c.name, sub: 'Checkpoint', t: 130, size: 46, color: C.yellow }; break;
      case 'arrive': this.tuneArrival?.(); break; case 'win': break;
    }
  }
  tuneArrival() { const m = this.def.landMusic; if (m) { this.game.audio.music(m, { fade: 1.4 }); this.playing = m; } }

  // ---- at the foot of the Tower
  /** Four pictures: he sails over the square; he comes down on the steps; he looks up; and up it goes, all the way. */
  arrive(w) {
    const t = w.arriving, S = this.stage, a = this.game.audio, R = this.route, T = this.city.tower, H = T.size, gate = T.z - H * 0.2; this.at = { land: [T.x, 0, gate - 176], back: [T.x, 0, gate - 176] };
    if (!this.shown) { this.shown = this.end.tex ??= { land: this.view.picture(this.end.land), back: this.view.picture(this.end.back) }; } const LAND = 165, BACK = 285, DONE = 560, h = this.at.land;
    if (t === LAND - 26) a.sfx('dive', { rate: 0.8 }); if (t === LAND) { a.sfx('landing'); this.game.input.rumble(1, 0.8, 450); w.shake(9); this.cut = { still: true }; for (let i = 0; i < 46; i++) { const q = i / 46 * Math.PI * 2, v = 0.12 + Math.random() * 0.26; S.add({ x: h[0] + Math.cos(q) * 2, y: h[1] + 0.4, z: h[2] + Math.sin(q) * 2, vx: Math.cos(q) * v, vy: 0.02 + Math.random() * 0.05, vz: Math.sin(q) * v, kind: 'smoke', size: 1.6 + Math.random() * 2.2, life: 40 + Math.random() * 50, c: [0.62, 0.5, 0.56] }); } S.add({ x: h[0], y: h[1] + 1, z: h[2], kind: 'flash', size: 16, life: 16, c: [0.5, 0.95, 1] }); } if (t === BACK) a.sfx('wingsnap', { vol: 0.4 });
    if ((this.game.input.pressed('confirm') || this.game.input.pressed('jump')) && t > 60 && t < DONE - 90 && !w.won) w.arriving = t < LAND - 30 ? LAND - 30 : t < BACK ? BACK : DONE - 90;
    if (t === DONE && !w.won) { w.win(); a.music('victory', { fade: 0.2 }); this.playing = null; } if (w.won === 100) this.finish();
  }
  /** The camera and figure for each of those pictures. */
  shot(w, lead) {
    const t = w.arriving + (w.won ?? 0) + lead * 60, T = this.city.tower, H = T.size, gate = T.z - H * 0.2, soft = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, h = this.at.land, b = this.at.back, LAND = 165, BACK = 285;
    const stand = (tex, img, [x, y, z], height, o = {}) => ({ hide: true, still: true, blob: [x, z, height * 0.62, 0.6], extra: (C, cards, smoke, heroes) => heroes.push({ x, y, z, tex, frame: [0, 0, img.width, img.height, img.width / 2, img.height], size: height / img.height, roll: 0, ...o }) });
    if (t < LAND) return null;
    if (t < BACK) { const k = (t - LAND) / (BACK - LAND), q = 1 - Math.exp(-k * 9), s = Math.max(0, 1 - (t - LAND) / 9); return { ...stand(this.shown.land, this.end.land, [h[0], h[1] - 0.12 + s * 1.2, h[2]], 3.0, { sy: 1 - Math.sin(Math.min(1, (t - LAND) / 14) * Math.PI) * 0.07 }), cam: { eye: [h[0] - 1.9 + k * 0.9, h[1] + 0.8 + k * 0.3, h[2] + 7.4 - q * 0.6], at: [h[0] - 0.5, h[1] + 2.0, h[2] - 12], roll: 0.035 - k * 0.02, fov: 52, side: 0 } }; }
    const k = soft((t - BACK - 34) / 250), y = b[1] + 1.1 + k * 0.2, dist = 9.5 + soft((t - BACK) / 300) * 2.5, up = 0.03 + k * 0.86; return { ...stand(this.shown.back, this.end.back, [b[0], b[1] - 0.08, b[2]], 3.6), cam: { eye: [b[0] - 1.7, y, b[2] - dist], at: [b[0] - 1.7 + k * 1.7, y + Math.tan(up) * 100, b[2] - dist + 100], roll: 0, fov: 56 + k * 10, side: 0 } };
  }

  // ---- the picture
  draw(view) {
    if (this.broken) { const c = view.beginUI(); c.fillStyle = '#0b0a16'; c.fillRect(0, 0, view.uiW, 720); drawText(c, 'This device cannot show the flight: it needs WebGL 2', view.uiW / 2, 360, { size: 30, align: 'center', color: '#fff' }); return; }
    const V = this.view, w = this.w, st = this.game.settings, now = performance.now(), dpr = view.dpr ?? 1, r = view.rect; this.sharp(now); const px = r.w * dpr * r.h * dpr, cap = Math.min(1, Math.sqrt((V.tier.pixels ?? 3.4e6) / px)); V.scale = cap * V.tier.scale * (this.quality ?? 1); V.resize(r.w * dpr, r.h * dpr);
    if (w.arriving && this.shown) this.cut = this.shot(w, this.lead ?? 0); const lead = this.paused || this.results || this.over || this.options || w.p.dead ? 0 : this.lead ?? 0, tint = this.flash > 0 ? [...this.flashC, this.flash * 0.7] : [0, 0, 0, 0]; this.stage.draw(w, { lead, shake: st.shake ? w.shakeAmt : 0, cut: this.cut, tint, grey: w.p.dead ? clamp(w.p.dead / 60, 0, 0.8) : 0 }); 
    const c = view.beginUI(), W = view.uiW, k = 720 / 224; if (!this.results && !w.arriving && w.p.s > -20) { this.sights(c, W, lead); c.save(); c.scale(k, k); c.imageSmoothingEnabled = false; this.hud(c, W / k); c.restore(); c.imageSmoothingEnabled = true; this.way(c, W); } this.overlay(c, view);
  }
  /** Keeps the picture smooth: when pictures come too slowly it gets a little less sharp. */
  sharp(now) { const d = now - (this.last || now); this.last = now; if (d <= 0 || d > 200 || this.game.manual || this.paused) return; this.pace = (this.pace ?? 16.7) * 0.95 + d * 0.05; this.slow = this.pace > 19.5 ? this.slow + 1 : 0; if (this.slow > 40 && (this.quality ?? 1) > 0.5) { this.quality = (this.quality ?? 1) * 0.84; this.slow = -40; } }
  /** Two sights, one near and one far, just where his shots will go, and brackets round the drone his shots will find. */
  sights(c, W, lead) {
    const w = this.w, q0 = w.p, k60 = lead * 60, on = k => q0[k] + (q0[k] - (this.was?.[k] ?? q0[k])) * k60, p = { dead: q0.dead, v: q0.v, s: q0.s + q0.v * lead, u: q0.u + q0.vu * lead, y: q0.y + q0.vy * lead, aimU: on('aimU'), aimY: on('aimY') }, V = this.view, R = this.route, aim = d => FlightWorld.prototype.aimPoint.call({ p, point: (s, u, y) => R.point(s, u, y, {}) }, d);
    if (p.dead || this.paused) return; const at = (s, u, y) => { const q = R.point(s, u, y, {}), o = V.project(q.x, q.y, q.z, {}); return o.d > 1 ? [W / 2 + o.x * W / 2, 360 - o.y * 360, o.d] : null; }, f = w.lock, col = f ? '#ffd93d' : '#9df5ff';
    for (const [d, r] of [[36, 25], [FLY.aimAt, 15]]) { const B = aim(d), o = V.project(B.x, B.y, B.z, {}), q = o.d > 1 ? [W / 2 + o.x * W / 2, 360 - o.y * 360] : null; if (!q) continue; const [x, y] = q; c.save(); c.translate(x, y); c.lineJoin = 'miter'; for (const [lw, s] of [[6, 'rgba(10,10,30,.55)'], [2.6, col]]) { c.lineWidth = lw; c.strokeStyle = s; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(-r, -r * 0.45); c.lineTo(-r, -r); c.lineTo(-r * 0.45, -r); c.stroke(); } } c.restore(); }
    if (f) { const q = at(f.s + (f.d === null ? 0 : p.v * lead), f.u, f.y); if (q) { const [x, y, d] = q, r = clamp(f.r * 1.5 * 360 * V.camera.fy / d, 15, 150), a = this.t * 0.03; c.save(); c.translate(x, y); c.rotate(a); for (const [lw, s] of [[7, 'rgba(10,10,30,.6)'], [3.4, '#ff4a4a']]) { c.lineWidth = lw; c.strokeStyle = s; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, r, i * 2.094, i * 2.094 + 1.25); c.stroke(); } } c.restore(); } }
    for (const m of this.marks) { const q = at(m.s + (m.s < p.s + 20 ? 26 : 0), m.u, m.y + m.t * 0.05); if (q) drawText(c, String(m.n), q[0], q[1], { size: 26, align: 'center', color: C.yellow, outline: C.ink, outlineWidth: 5, alpha: Math.min(1, (48 - m.t) / 16) }); }
    if (this.alert?.t > 0) { const e = this.alert.side, x = e > 0 ? W - 60 : 60, on = Math.floor(this.alert.t / 6) % 2; drawText(c, e > 0 ? '→' : '←', x, 380, { size: on ? 74 : 60, align: 'center', color: on ? '#ff3048' : '#ffda24', outline: C.ink, outlineWidth: 9 }); }
  }
  hud(g, W) {
    const A = this.assets, w = this.w, hp = w.p.hp, pop = this.hudPop > 0 ? this.hudPop-- : 0, sx = this.hudShake > 0 ? (this.hudShake--, Math.round((Math.random() - 0.5) * 4)) : 0, full = Math.floor(hp / 2);
    for (let i = 0; i < 3; i++) { const x = 8 + i * 19 + sx + this.hx('hud.bolt'), y = 8 + this.hy('hud.bolt') - (pop && i === full - 1 ? 2 : 0), half = i === full && hp % 2; A.draw(g, i < full ? 'hud.bolt' : 'hud.bolt_empty', 0, x, y); if (half) { g.save(); g.beginPath(); g.rect(0, y - this.hy('hud.bolt') + 11, 90, 20); g.clip(); A.draw(g, 'hud.bolt', 0, x, y); g.restore(); } }
    A.text(g, 'Score', 74, 8); A.text(g, String(w.score), 106, 8); A.text(g, 'Time', 74, 19); A.text(g, time(w.time), 106, 19); A.draw(g, 'hud.life', 0, 8 + this.hx('hud.life'), 31 + this.hy('hud.life')); A.text(g, 'x ' + this.lives, 40, 37);
    const b = w.foes.find(f => f.type === 'hauler' && f.t > 90); if (b) { const x = Math.round(W / 2 - 62), y = 10; A.draw(g, 'hud.bossbar', 0, x + this.hx('hud.bossbar'), y + this.hy('hud.bossbar')); g.fillStyle = '#240024'; g.fillRect(x + 4, y + 4, 116, 4); g.fillStyle = b.hp < b.max * 0.45 ? '#ff486d' : '#ff9124'; g.fillRect(x + 4, y + 4, Math.round(116 * b.hp / b.max), 4); }
  }
  /** How far it still is to the Tower. */
  way(c, W) { const w = this.w, k = clamp(w.p.s / this.fly.arrive, 0, 1), x1 = W - (this.game.input.touchRoot.hidden ? 40 : 120), x0 = x1 - 250, y = 52; if (W < 1080) return; c.save(); c.lineCap = 'round'; for (const [l, s, e] of [[12, 'rgba(10,10,30,.6)', 1], [5, 'rgba(230,240,255,.45)', 1], [5, '#ffd93d', k]]) { c.lineWidth = l; c.strokeStyle = s; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + (x1 - x0) * e, y); c.stroke(); } for (const q of this.fly.checkpoints) { const x = x0 + (x1 - x0) * q.s / this.fly.arrive; c.fillStyle = q.s <= w.p.s ? '#ffd93d' : '#dfe8f6'; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); }
    c.translate(x1 + 8, y + 12); c.fillStyle = '#ffc860'; c.strokeStyle = C.ink; c.lineWidth = 4; c.lineJoin = 'round'; const P = new Path2D('M0 -46 L2 -30 L8 -24 L14 -20 L4 -15 L6 -4 L14 4 L-14 4 L-6 -4 L-4 -15 L-14 -20 L-8 -24 L-2 -30 Z'); c.stroke(P); c.fill(P); c.restore(); const x = x0 + (x1 - x0) * k; c.fillStyle = '#fff'; c.strokeStyle = C.ink; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 9, y); c.lineTo(x - 7, y - 9); c.lineTo(x - 3, y); c.lineTo(x - 7, y + 9); c.closePath(); c.stroke(); c.fill(); }

  alerts() {}
  /** What to do, in the words of whatever is in his hands, until he has done it. */
  hint() {
    const w = this.w, p = w.p, P = a => promptFor(this.game, a), { device } = this.game.input; if (!this.game.settings.hints || p.dead || w.arriving) return null;
    if (p.s > -120 && p.s < 430) return device === 'touch' ? 'Slide your thumb to steer' : device === 'gamepad' ? `Left stick to steer: ${this.pull() ? 'pull back to climb, push forward to dive' : 'up climbs, down dives'}` : `← → to steer,  ${this.pull() ? '↓ climbs,  ↑ dives' : '↑ climbs,  ↓ dives'}`;
    if (p.s > 480 && p.s < 1500 && this.shotsFired < 14) return `Hold ${device === 'keyboard' ? P('jump') : P('jump')} to fire`; if (p.s > 1500 && p.s < 1830 && !this.rolled) return `${P('homing')} to roll: it throws their shots back`; if (p.s > 640 && p.s < 1500) return 'Fly under the bridges, or over them. Red edges: you are about to hit it'; return null;
  }
  overlay(c, view) {
    const w = this.w, p = w.p, L = w.obstacles.find(o => o.kind === 'fence' && !o.open && o.s - p.s > 6 && o.s - p.s < 175); w.ask = L && w.foes.some(f => f.type === 'lock' && f.opens === L.id) ? { how: 'flylock' } : null; super.overlay(c, view);
    if (this.toast?.sub) drawText(c, this.toast.sub, view.uiW / 2, 292, { size: 26, align: 'center', color: '#fff', outline: C.ink, outlineWidth: 6, alpha: Math.min(1, this.toast.t / 20) });
  }
}
