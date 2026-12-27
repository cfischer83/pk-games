// Playing a level: runs the simulation and turns it into picture and sound.
import { LEVELS } from '../levels/index.js';
import { World, buildLevel } from '../sim/world.js';
import { Backdrop } from '../render/background.js';
import { TerrainArt, scatterProps } from '../render/terrain.js';
import { Fx } from '../render/fx.js';
import { C, List, drawText, measureText, panel, promptFor } from '../render/ui.js';
import { Options } from './options.js';

const time = f => { const s = Math.floor(f / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const time2 = f => `${time(f)}.${String(Math.floor((f % 60) / 0.6)).padStart(2, '0')}`;
const FIRE = ['#fff2a0', '#ffb624', '#ff6d00', '#b62400'], STEEL = ['#dadada', '#9191b6', '#48486d', '#ff9100'], CYAN = ['#ffffff', '#b6ffff', '#48dada', '#4891ff'], VIOLET = ['#ffffff', '#b6ffff', '#b66dff', '#6d24b6'];

export class PlayScene {
  constructor(game, { level = 0, onExit, onDone }) { Object.assign(this, { game, index: level, def: LEVELS[level], onExit, onDone, lives: 3, t: 0, paused: null, over: null, results: null, card: 210, flash: 0, trail: [], nextLife: 10000 }); }
  async load() {
    const a = this.assets = this.game.assets; await a.loadSprites(); this.level = buildLevel(this.def); this.back = new Backdrop(this.def.backdrop); await this.back.load(a);
    this.art = new TerrainArt(this.level, a); this.props = scatterProps(this.level, a); const n = this.level.bottom.length; this.base = Array.from({ length: n }, (_, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - 50); j <= Math.min(n - 1, i + 50); j += 4) { s += this.level.bottom[j]; k++; } return s / k - 224; });
    this.pyr = await a.image('img/enemy/pyramid_large.png'); this.wide = document.createElement('canvas'); this.wctx = this.wide.getContext('2d');
    this.game.audio.preloadMusic(this.def.music); this.game.audio.preloadMusic(this.def.bossMusic); this.spawn();
  }
  enter() { this.game.audio.music(this.def.music, { fade: 1 }); }
  exit() { this.game.audio.stopLoops(); this.game.input.showTouch(false); }
  spawn(keep) { this.w = new World(this.def, this.level, { difficulty: this.game.settings.difficulty, viewW: this.game.view.w, checkpoint: keep?.checkpoint, carry: keep ? { time: keep.time, score: keep.score } : {} }); this.fx = new Fx(this.assets); this.trail = []; this.deadT = 0; }
  onBlur() { if (!this.paused && !this.over && !this.results && !this.w?.won) this.pause(); }

  pause() {
    this.game.audio.sfx('pause'); this.game.audio.stopLoops(); this.game.audio.duckMusic(0.3, 9999); const close = () => { this.paused = null; this.wait = 6; this.game.audio.duckMusic(1, 0, 0.3); };
    const menu = sel => { this.paused = new List(this.game, [{ label: 'Resume', ok: close }, { label: 'Restart from checkpoint', ok: () => { close(); this.respawn(); } }, { label: 'Options', ok: () => { this.options = new Options(this.game, () => { this.options = null; menu(2); }); } }, { label: 'Quit to menu', ok: () => { this.game.audio.duckMusic(1, 0, 0.3); this.onExit(); } }], { x: this.game.view.uiW / 2, y: 330, sel, onBack: close }); }; menu(0);
  }
  respawn() { const w = this.w; this.game.fade = 1; this.game.fadeDir = -0.05; const boss = !!w.boss; this.spawn({ checkpoint: w.checkpoint, time: w.time, score: w.score }); if (boss) this.game.audio.music(this.def.music); this.card = Math.min(this.card, 0); }

  step() {
    const g = this.game, { input, audio } = g; this.t++; input.showTouch(!this.paused && !this.over && !this.results);
    if (this.options) { this.options.step(); return; }
    if (this.paused) { if (input.pressed('pause') && this.pausedFor > 5 && !input.pressed('back')) { this.paused.onBack(); return; } this.pausedFor = (this.pausedFor || 0) + 1; this.paused.x = g.view.uiW / 2; this.paused.update(); return; } this.pausedFor = 0;
    if (this.over) { this.over.x = g.view.uiW / 2; this.over.update(); return; }
    if (this.results) { this.stepResults(); return; }
    if (this.wait > 0) this.wait--; else if (input.pressed('pause') && !this.w.player.dead && !this.w.won) { this.pause(); return; }
    const w = this.w, p = w.player, h = input.held; w.viewW = g.view.w; if (this.card > 0) this.card--;
    const act = this.wait > 0 || this.card > 150 ? {} : { left: h.left, right: h.right, up: h.up, down: h.down, jump: h.jump, homing: h.homing, shoot: h.shoot }; if (act.left && act.right) act.left = act.right = false;
    if (w.boss?.state === 'intro' && w.boss.t > 45 && w.boss.t < 185 && input.pressed('jump')) w.boss.t = 185;
    w.step(act); for (const e of w.events) this.event(e); w.events.length = 0; this.fx.step(); if (this.bossCard > 0) this.bossCard--; if (this.flash > 0) this.flash -= 0.08;
    // speed lines and sound of the wind
    const v = p.speed; if (v > 9 && !p.dead) this.trail.push({ x: p.x, y: p.y, a: this.pose() }); while (this.trail.length > 5 || (this.trail.length && v <= 9)) this.trail.shift();
    audio.loop('wind', p.dead ? 0 : Math.max(0, Math.min(1, (v - 5) / 9)) * 0.6, 0.8 + v * 0.035); const fire = this.props.find(q => q.fire && Math.abs(q.x - p.x) < 180 && Math.abs(q.y - p.y) < 160); const st = w.objs.find(o => o.on); audio.loop('beam', st?.fy ? 0.8 : 0); audio.loop('tube', p.ride ? 0.8 : 0, 0.8 + (p.ride?.v || 0) * 0.02); audio.loop('fire', fire ? 0.5 * (1 - Math.abs(fire.x - p.x) / 180) : 0);
    if (w.score >= this.nextLife) { this.nextLife += 10000; this.lives++; audio.sfx('oneup'); this.toast = { text: 'Extra life', t: 110 }; } if (this.toast && --this.toast.t <= 0) this.toast = null;
    this.art.prefetch(w.cam, w.viewW, p.vx || p.gs);
    if (p.dead) { if (p.dead > 100) { if (--this.lives > 0) this.respawn(); else this.gameOver(); } }
    if (w.won === 170) this.finish();
  }
  gameOver() {
    const g = this.game; g.audio.stopLoops(); g.audio.music('gameover', { fade: 0.4 }); const w = this.w;
    this.over = new List(g, [{ label: 'Try again from checkpoint', ok: () => { this.over = null; this.lives = 3; this.nextLife = 10000; const cp = w.checkpoint; w.score = 0; w.checkpoint = cp; g.audio.music(this.def.music); this.respawn(); } }, { label: 'Quit to menu', ok: () => this.onExit() }], { x: g.view.uiW / 2, y: 420, width: 640 });
  }
  finish() {
    const g = this.game, w = this.w, par = 60 * 60 * 6, tb = Math.max(0, Math.round((par - w.time) / 60) * 20), bb = w.player.bolts * 1000; g.audio.stopLoops();
    this.results = { t: 0, rows: [['Time', time2(w.time), tb], ['Bolts', `${w.player.bolts} of 3`, bb], ['Score', '', w.score]], total: w.score + tb + bb, best: g.save.progress.best[this.def.id] };
    g.save.finishLevel(this.index, this.def.id, w.time, this.results.total);
  }
  stepResults() { const r = this.results, i = this.game.input; r.t++; if (r.t < 130 && r.t > 30 && r.t % 25 === 0) this.game.audio.sfx('tally'); if (r.t === 140) this.game.audio.sfx('beacon'); if (r.t > 40 && (i.pressed('confirm') || i.pressed('jump') || i.pointer.clicked)) { if (r.t < 140) r.t = 139; else if (!r.left) { r.left = true; this.onDone(this.index); } } }

  // ---- what happened this step ----------------------------------------------------------
  event(e) {
    const { fx, w } = this, a = this.game.audio, p = w.player, f = p.face, pan = (e.x - w.cam.x - w.viewW / 2) / w.viewW * 1.2, s = (n, o = {}) => a.sfx(n, { pan, ...o }); if (Math.abs(pan) > 1.3 && !['beacon', 'win', 'say', 'bossintro'].includes(e.type)) return; const feet = p.y + p.h;
    switch (e.type) {
      case 'jump': s('jump'); fx.add('fx.dust', p.x, feet, { flip: f < 0 }); break;
      case 'double': s('double'); fx.add('fx.jumpring', p.x, feet); break;
      case 'land': if (e.hard) { s('land'); fx.add('fx.dust', p.x - 8, feet, { vx: -1 }); fx.add('fx.dust', p.x + 8, feet, { vx: 1, flip: true }); if (this.game.settings.shake) w.shake(1); } break;
      case 'launch': s('launch', { vol: 0.8 }); break;
      case 'rev': s('rev', { rate: 0.9 + p.rev * 0.06, gap: 0.01, vary: 0.01 }); fx.add('fx.spindust', p.x - f * 10, feet, { flip: f < 0 }); break;
      case 'spindash': s('spindash'); fx.add('fx.spindust', p.x - f * 6, feet, { flip: f < 0 }); this.game.input.rumble(0.3, 0.7, 120); break;
      case 'roll': s('roll'); break; case 'skid': s('skid'); fx.add('fx.dust', p.x + f * 6, feet); break;
      case 'homing': s('homing'); break; case 'airdash': s('airdash'); break;
      case 'laser': s('laser'); fx.add('laser.muzzle', e.src === p ? p.x + Math.cos(p.ground ? p.angle : 0) * 26 * f : e.x, e.src.y - 2 + (p.crouch ? 14 : 0) + Math.sin(p.ground ? p.angle : 0) * 26 * f, { flip: f < 0 }); break;
      case 'lhit': fx.add('laser.hit', e.x, e.y); s('laserhit', { vol: 0.7 }); break;
      case 'clang': s('clang'); fx.spray(e.x, e.y, 8, CYAN); fx.add('fx.spark', e.x, e.y); break;
      case 'clink': s('hit', { vol: 0.6 }); fx.add('fx.spark', e.x, e.y); break;
      case 'hit': s('hit'); fx.add('fx.spark', e.x, e.y); this.game.input.rumble(0.3, 0.4, 70); w.shake(1.5); break;
      case 'boom': s(e.big ? 'bigboom' : 'boom'); fx.add('fx.explosion', e.x, e.y); fx.spray(e.x, e.y, 12, STEEL, { v: 3.4, up: 1.6 }); fx.add('fx.smoke', e.x, e.y - 6, { vy: -0.5 }); break;
      case 'score': fx.number(e.n, e.x, e.y - 14); break;
      case 'hurt': s('hurt'); fx.spray(p.x, p.y, 10, ['#fff2a0', '#ffda00', '#ff9100'], { v: 4, up: 2, g: 0.2, life: 50 }); this.hudShake = 14; if (this.game.settings.flashes) this.flash = 0.45; this.flashC = '#ff4030'; this.game.input.rumble(0.9, 0.7, 220); break;
      case 'die': a.sfx('die'); a.duckMusic(0.25, 1.2); fx.spray(p.x, p.y, 22, CYAN, { v: 4 }); this.game.input.rumble(1, 1, 400); break;
      case 'bolt': a.sfx('bolt'); fx.add('fx.pickup', e.x, e.y); fx.spray(e.x, e.y, 6, ['#fff', '#ffff48', '#ffda00']); this.hudPop = 12; break;
      case 'beacon': a.sfx('beacon'); this.toast = { text: 'Checkpoint', t: 100 }; break;
      case 'collapse': a.sfx('collapse'); w.shake(5); this.game.input.rumble(0.6, 0.4, 500); break;
      case 'slab': s('crack', { vol: 0.7, gap: 0.12 }); fx.add('fx.smoke', e.x, e.y + 14, { vy: 0.4 }); fx.spray(e.x, e.y + 10, 5, STEEL, { v: 2, up: 0.5 }); w.shake(1.6); break;
      case 'shatter': s(e.kind === 'fence' ? 'smash' : 'shatter', { gap: 0.02 }); fx.shatter(e.x, e.y, e.h, e.dir, e.kind === 'fence' ? STEEL : ['#ffffff', '#b6ffff', '#91b6da', '#48dada', '#6d91b6']); this.game.input.rumble(0.5, 0.8, 90); break;
      case 'tubein': s('tubein'); break; case 'tubeout': s('spindash'); s('boost', { vol: 0.7 }); fx.add('fx.teleport', e.x, e.y); fx.spray(e.x, e.y, 14, CYAN, { v: 5 }); break;
      case 'strafe': a.sfx('strafe'); break; case 'raze': s('boom', { vol: 0.55, gap: 0.16 }); fx.add('fx.explosion', e.x, e.y - 8); fx.spray(e.x, e.y - 4, 6, FIRE, { v: 3.5, up: 2 }); break;
      case 'overdrive': s('overdrive', { gap: 0.8 }); this.burst = { x: e.x, y: e.y, t: 0 }; break;
      case 'spring': s('spring'); break; case 'boost': s('boost'); fx.add('fx.spindust', p.x - f * 8, feet, { flip: f < 0 }); break;
      case 'gateon': s('gate', { vol: 0.5 }); break; case 'zapon': s('zap', { vol: 0.5 }); break; case 'crack': s('crack'); break;
      case 'crumble': s('crumble'); for (let i = 0; i < 6; i++) fx.chunk('platform.debris', i % 4, e.x - 26 + i * 10, e.y + 6, (Math.random() - 0.5) * 1.6, -Math.random()); break;
      case 'smash': s('smash'); fx.spray(e.x, e.y, 16, ['#b66d24', '#916d48', '#6d4824', '#dab691'], { v: 3.2, up: 2 }); fx.add('fx.smoke', e.x, e.y); break;
      case 'aim': s('aim', { vol: 0.6 }); break; case 'eshot': s('eshot', { vol: 0.7 }); break; case 'dive': s('dive', { vol: 0.7 }); break; case 'drop': s('drop', { vol: 0.6 }); break;
      case 'bomb': s('bomb'); fx.add('fx.explosion', e.x, e.y - 6); fx.spray(e.x, e.y, 10, FIRE); break;
      case 'pop': s('pop', { vol: 0.6 }); fx.spray(e.x, e.y, 7, VIOLET, { v: 2.4 }); break;
      case 'burst': s('burst'); fx.spray(e.x, e.y, 18, VIOLET, { v: 4, up: 2 }); break; case 'lance': s('lance', { gap: 0.08, vol: 0.7 }); fx.spray(e.x, e.y, 3, CYAN, { v: 2, up: 2 }); break;
      case 'wizin': s('wizin'); fx.add('fx.teleport', e.x, e.y, { layer: 'back' }); break; case 'wizout': s('wizout'); fx.add('fx.teleport', e.x, e.y); break; case 'laugh': s('laugh'); break;
      case 'charge': s('charge', { vol: 0.7 }); break; case 'orb': s('orb', { vol: 0.8 }); break; case 'rain': s('rain'); break; case 'tired': s('tired', { vol: 0.8 }); break;
      case 'bosshit': a.sfx('bosshit'); fx.spray(e.x, e.y, 16, CYAN, { v: 4 }); fx.add('fx.explosion', e.x, e.y); if (this.game.settings.flashes) this.flash = 0.35; this.flashC = '#ffffff'; this.game.input.rumble(0.8, 0.6, 160); break;
      case 'bossdown': a.sfx('bossdown'); a.stopMusic(1.6); if (this.game.settings.flashes) this.flash = 0.9; this.flashC = '#d8ffff'; break;
      case 'bossintro': a.stopMusic(0.8); this.bossCard = 190; break; case 'fight': a.music(this.def.bossMusic, { fade: 0.3 }); break;
      case 'win': a.music('victory', { fade: 0.2 }); break;
    }
  }

  // ---- drawing ----------------------------------------------------------------------------
  pose() { const p = this.w.player; return { n: 'flash.' + (this.w.won > 30 && p.ground ? 'victory' : p.anim), t: p.animT, f: p.face, r: p.ground && !p.ball && !p.charging ? p.angle : p.ground ? 0 : p.angle }; }
  draw(view) {
    const { w, fx, assets: A, art } = this, G = view.px, VW = view.w, p = w.player, t = this.t / 60, st = this.game.settings;
    const sh = st.shake ? w.shakeAmt : 0, zoom = w.cam.zoom > 0.992 ? 1 : w.cam.zoom ?? 1, W = Math.ceil(VW / zoom), H = Math.ceil(224 / zoom), cam = { x: Math.round(w.cam.x - (W - VW) / 2 + (Math.random() - 0.5) * sh), y: Math.round(w.cam.y - (H - 224) * 0.55 + (Math.random() - 0.5) * sh) };
    let g = G; if (zoom < 1) { if (this.wide.width < W || this.wide.height < H) { this.wide.width = W + 40; this.wide.height = H + 30; } g = this.wctx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H); }
    const k = Math.max(0, Math.min(this.base.length - 1.001, (cam.x + W / 2) / 64)), i = Math.floor(k), base = this.base[i] + (this.base[i + 1] - this.base[i]) * (k - i);
    this.back.draw(G, VW, w.cam.x, 170 + (base - w.cam.y) * 0.62, w.cam.x / this.level.width, t);
    art.drawInteriors(g, cam, W, H); const vis = (x, y, m) => x > cam.x - m && x < cam.x + W + m && y > cam.y - m && y < cam.y + H + m;
    for (const q of this.props) if (vis(q.x, q.y, 100)) A.draw(g, q.name, t * (A.anims[q.name]?.fps || 0) + q.ph * (A.length(q.name) > 1 ? 1 : 0), q.x - cam.x, q.y - cam.y + (q.hang ? 0 : 2), { flip: q.flip });
    art.draw(g, cam, W, H, 'back'); art.drawBridges(g, cam, W, H, w);
    const at = (o, n, o2) => A.draw(g, n, o.animT * (A.anims[n]?.fps || 8) / 60, o.x - cam.x, o.y - cam.y, o2);
    for (const o of w.objs) if (vis(o.x, o.y, 90)) this.object(g, o, cam, at);
    for (const o of w.solids) if (o.pane && vis(o.x, o.y, 140)) this.panel(g, o, cam);
    for (const o of w.solids) if (!o.gone && !o.pane && vis(o.x, o.y, 90)) { const jig = o.shakeT ? Math.round(Math.sin(o.shakeT * 2) * 1.5) : 0; A.draw(g, o.anim, o.animT * 0.12, o.x - cam.x + jig, o.y - cam.y + (o.box ? 28 : 0)); }
    fx.draw(g, cam, 'back');
    for (const e of w.enemies) if (!e.dead && vis(e.x, e.y, 70)) { const ground = !!e.run; A.draw(g, e.anim, e.animT * (A.anims[e.anim]?.fps || 8) / 60, e.x - cam.x, e.y - cam.y + (ground ? e.hh : 0), { flip: e.face < 0, white: e.flash > 2 }); }
    for (const v of w.visits) if (!v.hidden && vis(v.x, v.y, 80)) this.wizard(g, v, cam);
    if (w.boss && !w.boss.hidden && !w.boss.dead) this.wizard(g, w.boss, cam);
    if (w.boss) for (const x of w.boss.marks) A.draw(g, 'rain.mark', this.t * 0.15, x - cam.x, w.boss.floor - cam.y - 2);
    this.player(g, cam); art.draw(g, cam, W, H, 'front'); for (const o of w.objs) if (o.type === 'strafe' && (o.on || o.leave > 0)) this.strafe(g, o, cam);
    for (const s of w.pshots) A.draw(g, 'laser.beam', this.t * 0.4, s.x - cam.x, s.y - cam.y, { flip: s.face < 0, rot: s.angle });
    for (const s of w.eshots) A.draw(g, { shot: 'drone.shot', orb: 'orb.fly', big: 'orb.big', rain: 'rain.fall', bomb: 'bomb.fall', roller: 'orb.fly' }[s.kind], s.t * 0.25, s.x - cam.x, s.y - cam.y, { flip: s.vx < 0 });
    if (p.lockOn && !p.dead && !w.won) A.draw(g, 'fx.reticle', this.t * 0.2, p.lockOn.x - cam.x, p.lockOn.y - cam.y);
    fx.draw(g, cam); if (this.burst) { const b = this.burst, k = ++b.t / 16; if (k >= 1) this.burst = null; else { g.strokeStyle = `rgba(182,255,255,${(1 - k) * 0.9})`; g.lineWidth = 3 * (1 - k) + 0.5; g.beginPath(); g.ellipse(b.x - cam.x, b.y - cam.y, 8 + 34 * k, 14 + 56 * k, p.ground ? p.angle : 0, 0, 7); g.stroke(); } }
    if (zoom < 1) { G.imageSmoothingEnabled = false; G.drawImage(this.wide, 0, 0, W, H, 0, 0, W * zoom, H * zoom); }
    this.rush(G, VW, w, p); fx.drawAsh(G, w.cam, VW, t);
    if (this.flash > 0) { G.save(); G.globalAlpha = this.flash; G.fillStyle = this.flashC; G.fillRect(0, 0, VW, 224); G.restore(); }
    this.hud(G, VW); this.overlay(view.beginUI(), view);
  }
  /** Things rushing past the lens at speed: dark girders close to us, streaks of light. */
  rush(g, W, w, p) {
    const v = p.speed, a = Math.max(0, Math.min(1, (v - 8.5) / 3)); this.rushA = (this.rushA || 0) + (a - (this.rushA || 0)) * 0.08; if (this.rushA < 0.03 || w.lock) return; g.save();
    const f = 1.7, off = w.cam.x * f, gap = 760; for (let k = Math.floor(off / gap) - 1; k * gap < off + W + 200; k++) { const h = Math.abs(Math.sin(k * 127.1) * 43758.5) % 1, x = Math.round(k * gap + h * 300 - off); g.globalAlpha = 0.85 * this.rushA; g.fillStyle = '#0a0713'; if (h < 0.4) { g.fillRect(x, 0, 13, 224); g.fillRect(x + 34, 0, 9, 224); for (let y = -20; y < 230; y += 46) { g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + 36, y + 40); g.lineTo(x + 36, y + 46); g.lineTo(x + 10, y + 6); g.fill(); } } else if (h < 0.7) { g.fillRect(x, 60, 7, 164); g.fillRect(x, 60, 74, 6); g.fillRect(x + 60, 60, 16, 12); g.fillRect(x + 7, 96, 26, 4); } else { g.fillRect(x - 40, 0, 210, 9); g.fillRect(x, 0, 8, 34); g.fillRect(x + 96, 0, 6, 52); } }
    g.fillStyle = '#d8f4ff'; const n = Math.round(9 * this.rushA), dx = (p.ground ? p.gs * p.tx : p.vx) < 0 ? -1 : 1; for (let i = 0; i < n; i++) { const s = (Math.sin(i * 91.7 + Math.floor(this.t / 5) * 13.3) * 43758.5) % 1, r = Math.abs(s); g.globalAlpha = 0.1 + 0.2 * r; g.fillRect(((r * 977 + i * 61 - dx * (this.t % 5) * 60) % (W + 80) + W + 80) % (W + 80) - 40, (r * 5417) % 224, 26 + v * 3, 1); } g.restore();
  }
  /** The pyramid overhead and its beam. */
  strafe(g, o, cam) {
    const p = this.w.player, im = this.pyr; if (!im) return; if (o.on) { const n = Math.min(30, Math.max(0, o.st - (o.seen ?? o.st))); o.seen = o.st; o.dip = Math.max(0, 260 - 7 * o.st); o.gy = (o.gy ?? p.y) + ((o.fy ?? p.y) - (o.gy ?? p.y)) * (1 - 0.88 ** n); } else { o.leave--; o.dip += 6; }
    const x = Math.round(o.bx - cam.x), y = Math.round(Math.max(-8, o.gy - 236 - cam.y) - o.dip + Math.sin(this.t * 0.05) * 4); if (o.fy && o.on) { const h = o.fy - cam.y - y - 90, w0 = 9 + (this.t % 4 < 2 ? 3 : 0); g.globalAlpha = 0.28; g.fillStyle = '#ff6d00'; g.fillRect(x - w0 - 7, y + 90, w0 * 2 + 14, h); g.globalAlpha = 0.8; g.fillStyle = '#ffb624'; g.fillRect(x - w0, y + 90, w0 * 2, h); g.globalAlpha = 1; g.fillStyle = '#fffbd8'; g.fillRect(x - w0 / 2, y + 90, w0, h); }
    g.drawImage(im, (Math.floor(this.t / 8) % 4) * 128, 0, 128, 100, x - 64, y, 128, 100);
  }
  panel(g, o, cam) {
    const x = Math.round(o.x - cam.x), y = Math.round(o.y - cam.y), h = o.hh; g.fillStyle = '#24244a'; g.fillRect(x - 7, y - 4, 14, 5); g.fillRect(x - 7, y + h - 3, 14, 4); if (o.gone) { g.fillStyle = '#91b6da'; g.fillRect(x - 3, y + 1, 2, 7); g.fillRect(x + 1, y + 1, 2, 4); g.fillRect(x - 1, y + h - 9, 2, 6); return; }
    if (o.kind === 'fence') { g.fillStyle = '#6d6d91'; for (let k = 0; k < h; k += 8) { g.fillRect(x - 3, y + k, 6, 1); g.fillRect(x - 3 + (k / 8 % 2) * 4, y + k, 2, 8); } return; }
    g.globalAlpha = 0.42; g.fillStyle = '#91dada'; g.fillRect(x - 4, y, 8, h); g.globalAlpha = 1; g.fillStyle = '#dbffff'; g.fillRect(x - 4, y, 1, h); g.fillRect(x + 3, y, 1, h); for (let k = 14; k < h; k += 38) { g.fillRect(x - 2, y + k, 1, 14); g.fillRect(x, y + k + 4, 1, 14); }
  }
  object(g, o, cam, at) {
    if (o.type === 'strafe') return; const A = this.assets, x = o.x - cam.x, y = o.y - cam.y;
    if (o.type === 'gate') {
      const em = 'gate.emitter'; if (o.on) for (let k = 12; k < o.h - 8; k += 32) { const a = A.anims['gate.beam'], f = A.frame('gate.beam', this.t * 0.4); if (!f) break; const im = A.images[a.img], hh = Math.min(32, o.h - 12 - k); g.drawImage(im, f[0], f[1], f[2], hh, Math.round(x - f[4]), Math.round(y - o.h + k), f[2], hh); }
      else if (o.warn && this.t % 6 < 3) { g.fillStyle = '#ff4848'; g.fillRect(Math.round(x), Math.round(y - o.h + 12), 1, o.h - 24); }
      A.draw(g, em, 0, x, y - o.h); A.draw(g, em, 0, x, y, { sy: -1 }); return;
    }
    if (o.type === 'spikes') { for (let i = 0; i < o.n; i++) A.draw(g, 'spikes.up', 0, x + (i - (o.n - 1) / 2) * 32, y); return; }
    if (o.type === 'booster') { if (o.o.on) { const q = o.o.run.at(o.o.s, {}); A.draw(g, o.anim, o.animT * 0.2, q.x - cam.x, q.y - cam.y, { rot: Math.atan2(q.ty, q.tx) }); } else at(o, o.anim, { flip: o.dir < 0, rot: o.angle }); return; }
    if (o.type === 'bolt' && o.o.drop && o.o.drop < 120 && this.t % 6 < 3) return; at(o, o.anim);
  }
  wizard(g, v, cam) {
    const A = this.assets, n = v.anim, len = A.length(n), rate = (A.anims[n]?.fps || 8) / 60; let f = v.animT * rate; if (n === 'wizard.vanish') { f = Math.min(len - 1, v.t / 24 * len); if (v.rev) f = Math.max(0, len - 1 - f); } else if (v.state === 'defeat') { const d = Math.min(A.length('wizard.defeat') - 1, v.t / 200 * A.length('wizard.defeat')); A.draw(g, 'wizard.defeat', d, v.x - cam.x, v.y - cam.y, { flip: v.face < 0, white: v.t % 10 < 2 && v.t < 90 }); return; } else if (n === 'wizard.cast' || n === 'wizard.castup') f = Math.min(len - 1, f);
    A.draw(g, n, f, v.x - cam.x, v.y - cam.y, { flip: v.face < 0, white: v.flash > 4 }); if (v.vulnerable && this.t % 40 < 28) A.text(g, '!', v.x - cam.x, v.y - cam.y - 48, { font: 'big', align: 'center' });
  }
  player(g, cam) {
    const p = this.w.player, A = this.assets; if (p.dead) { A.draw(g, 'flash.dead', 0, p.x - cam.x, p.y - cam.y); return; }
    this.trail.forEach((q, i) => A.draw(g, q.a.n, q.a.t, q.x - cam.x, q.y - cam.y, { flip: q.a.f < 0, rot: q.a.r, alpha: (p.over ? 0.1 : 0.07) + i * 0.06, white: p.over > 0 && i % 2 === 0 }));
    if (p.invuln > 0 && p.invuln < 1000 && !p.hurtT && Math.floor(p.invuln / 4) % 2) return; const a = this.pose(); A.draw(g, a.n, a.t, p.x - cam.x, p.y - cam.y, { flip: a.f < 0, rot: a.r });
  }
  hud(g, W) {
    const A = this.assets, w = this.w; if (this.results) return; const pop = this.hudPop > 0 ? this.hudPop-- : 0, sx = this.hudShake > 0 ? (this.hudShake--, Math.round((Math.random() - 0.5) * 4)) : 0;
    for (let i = 0; i < 3; i++) A.draw(g, i < w.player.bolts ? 'hud.bolt' : 'hud.bolt_empty', 0, 8 + i * 19 + sx + this.hx('hud.bolt'), 8 + this.hy('hud.bolt') - (pop && i === w.player.bolts - 1 ? 2 : 0));
    A.text(g, 'Score', 74, 8); A.text(g, String(w.score), 106, 8); A.text(g, 'Time', 74, 19); A.text(g, time(w.time), 106, 19);
    A.draw(g, 'hud.life', 0, 8 + this.hx('hud.life'), 31 + this.hy('hud.life')); A.text(g, 'x ' + this.lives, 40, 37);
    const b = w.boss; if (b && b.state !== 'intro' && !b.dead) { const x = Math.round(W / 2 - 52), y = W < 420 ? 32 : 9; A.draw(g, 'hud.bossbar', 0, x + this.hx('hud.bossbar'), y + this.hy('hud.bossbar')); g.fillStyle = '#240024'; g.fillRect(x + 4, y + 4, 116, 4); g.fillStyle = b.half ? '#ff486d' : '#48dada'; g.fillRect(x + 4, y + 4, Math.round(116 * b.hp / b.max), 4); A.draw(g, 'hud.wizard', 0, x - 20 + this.hx('hud.wizard'), y - 3 + this.hy('hud.wizard')); }
  }
  hx(n) { return this.assets.frame(n, 0)?.[4] ?? 0; } hy(n) { return this.assets.frame(n, 0)?.[5] ?? 0; }

  overlay(c, view) {
    const W = view.uiW, w = this.w, big = (s, x, y, o) => drawText(c, s, x, y, { outline: C.ink, outlineWidth: 9, weight: 3, ...o });
    if (this.card > 0 && !this.results) {
      const t = 210 - this.card, inn = Math.min(1, t / 26), o = Math.max(0, (t - 170) / 26), e = 1 - (1 - inn) ** 3, x = -W * (1 - e) - W * o ** 2;
      panel(c, x + W * 0.5 - 520, 280, 1040, 150, 'rgba(16,26,66,.9)', C.yellow); big(`Level ${this.def.number}`, -x + W / 2, 328, { size: 36, align: 'center', color: C.yellow }); big(this.def.name, x + W / 2, 400, { size: 62, align: 'center', color: '#fff' });
    }
    if (this.def.bossName && !this.wizAsk) { this.wizAsk = true; this.assets.image('img/story2/wizard.webp').then(i => { this.wizImg = i; }); }
    if (this.bossCard > 0) { const e = Math.min(1, (190 - this.bossCard) / 20, this.bossCard / 20), img = this.wizImg;
      c.save(); c.globalAlpha = e; panel(c, W * 0.5 - 560, 440, 1120, 170, 'rgba(12,30,44,.92)', '#48dada'); c.globalAlpha = 1; if (img) { const h = 450, iw = img.width * h / img.height; c.globalAlpha = e; c.drawImage(img, W / 2 - 700 - (1 - e) * 200, 610 - h, iw, h); } big(this.def.bossName, W / 2 + 270, 526, { size: 56, align: 'center', color: '#b8fff8', alpha: e }); c.restore(); }
    const h = this.hint(); if (h && !this.paused) { this.hintA = Math.min(1, (this.hintA || 0) + 0.06); this.hintT = h; } else this.hintA = Math.max(0, (this.hintA || 0) - 0.06);
    if (this.hintA > 0 && this.hintT && !this.results) drawText(c, this.hintT, W / 2, 676, { size: 27, align: 'center', color: '#fff', outline: C.ink, outlineWidth: 6, alpha: this.hintA });
    if (this.toast) big(this.toast.text, W / 2, 250, { size: 38, align: 'center', color: C.teal, alpha: Math.min(1, this.toast.t / 20) });
    if (this.over) { c.fillStyle = 'rgba(4,2,10,.78)'; c.fillRect(0, 0, W, 720); big('Game over', W / 2, 280, { size: 96, align: 'center', color: C.red }); this.over.draw(c); }
    if (this.results) this.drawResults(c, W);
    if (this.options) this.options.draw(c); else if (this.paused) { c.fillStyle = 'rgba(6,5,16,.62)'; c.fillRect(0, 0, W, 720); big('Paused', W / 2, 210, { size: 80, align: 'center', color: C.blue }); this.paused.draw(c); }
  }
  /** Short how-to lines over the first stretch, worded for whatever controls are in use. */
  hint() {
    const x = this.w.player.x, P = a => promptFor(this.game, a); if (!this.game.settings.hints || this.w.boss || this.w.player.dead) return null;
    for (const [a, b, s] of [[60, 470, () => `Press ${P('jump')}, then press it again in the air to go higher`], [520, 1130, () => 'Pick up lightning bolts. Each one saves you from a hit'], [1160, 1480, () => `Hold ${P('down')} while running to roll through drones`], [1500, 1900, () => `Hold ${P('down')}, tap ${P('jump')} to charge, let go to spin dash`], [1960, 2560, () => `${P('shoot')} fires your arm laser`], [11780, 12250, () => `In the air, ${P('homing')} dashes at the nearest drone. Hold a direction to aim it`]]) if (x > a && x < b) return s(); return null;
  }
  drawResults(c, W) {
    const r = this.results, k = Math.min(1, r.t / 20); c.fillStyle = `rgba(6,5,16,${0.66 * k})`; c.fillRect(0, 0, W, 720); const big = (s, x, y, o) => drawText(c, s, x, y, { outline: C.ink, outlineWidth: 9, weight: 3, ...o });
    big('Level clear', W / 2, 170, { size: 88, align: 'center', color: C.yellow, alpha: k }); r.rows.forEach(([a, b, n], i) => { if (r.t < 30 + i * 25) return; const y = 280 + i * 62; big(a, W / 2 - 330, y, { size: 38, color: C.text }); big(b, W / 2 + 40, y, { size: 34, align: 'center', color: C.dim }); big(String(n), W / 2 + 330, y, { size: 38, align: 'right', color: C.blue }); });
    if (r.t > 125) { c.fillStyle = C.blue; c.fillRect(W / 2 - 330, 434, 660, 4); big('Total', W / 2 - 330, 500, { size: 52, color: C.yellow }); big(String(r.total), W / 2 + 330, 500, { size: 52, align: 'right', color: C.yellow }); if (r.best && r.total > r.best.score) big('New best score', W / 2, 556, { size: 28, align: 'center', color: C.teal }); }
    if (r.t > 150 && r.t % 60 < 42) drawText(c, `${promptFor(this.game, 'confirm')} to go on`, W / 2, 640, { size: 28, align: 'center', color: C.text, outline: C.ink });
  }
}
