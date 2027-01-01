// Playing a level: runs the simulation and turns it into picture and sound.
import { LEVELS } from '../levels/index.js';
import { World, buildLevel } from '../sim/world.js';
import { IMPACT, SHOCK } from '../sim/chase.js';
import { THEMES } from '../render/themes.js';
import { Smoke } from '../render/smoke.js';
import { TerrainArt, scatterProps } from '../render/terrain.js';
import { Fx } from '../render/fx.js';
import { drawPoison } from '../render/cave.js';
import { C, List, drawText, measureText, panel, promptFor } from '../render/ui.js';
import { Options } from './options.js';
import { FINE } from '../core/view.js';
import { ASK, cityBack, cityFront, citySolid, cityThing, gnat } from '../render/cityparts.js';

const time = f => { const s = Math.floor(f / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const time2 = f => `${time(f)}.${String(Math.floor((f % 60) / 0.6)).padStart(2, '0')}`;
const FIRE = ['#fff2a0', '#ffb624', '#ff6d00', '#b62400'], STEEL = ['#dadada', '#9191b6', '#48486d', '#ff9100'], CYAN = ['#ffffff', '#b6ffff', '#48dada', '#4891ff'], VIOLET = ['#ffffff', '#b6ffff', '#b66dff', '#6d24b6'];

const WIDE = FINE, SOFT = true;      // the picture is drawn this fine before it is pulled back

export class PlayScene {
  constructor(game, { level = 0, from = null, onExit, onDone, onFly }) { Object.assign(this, { game, index: level, def: LEVELS[level], from, onExit, onDone, onFly, lives: 3, t: 0, paused: null, over: null, results: null, card: 210, flash: 0, trail: [], nextLife: 10000 }); }
  async load() {
    const a = this.assets = this.game.assets; await Promise.all([a.loadSprites(), a.heroes(this.def.cast)]); this.level = buildLevel(this.def); this.theme = THEMES[this.def.theme ?? 'city']; const tex = await this.theme.load(a, this.def);
    this.art = new TerrainArt(this.level, tex); this.props = scatterProps(this.level, a, this.theme.props); const hall = this.level.hall; if (hall) this.props = this.props.filter(q => q.hang || q.x < hall.x0 + 60 || q.x > hall.x1 - 20); /* nothing tall where they stand at the end */ const home = this.level.things.find(q => q.type === 'home'); if (home) this.props = this.props.filter(q => q.x < home.o.stand - 34 || q.x > home.o.stand + 186 || /grass|flower|shell/.test(q.name)); const pad = this.level.things.find(q => q.type === 'pad'); if (pad) this.props = this.props.filter(q => q.x < pad.x - 90 || q.x > pad.x + 130); if (this.def.suit) this.props = this.props.filter(q => q.x < 60 || q.x > 330); this.swarm = this.level.things.some(q => q.type === 'gnat'); this.smoke = this.level.chases.length ? new Smoke(this.level.chases.some(c => c.kind === 'steam')) : null; const n = this.level.bottom.length; this.base = Array.from({ length: n }, (_, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - 50); j <= Math.min(n - 1, i + 50); j += 4) { s += this.level.bottom[j]; k++; } return s / k - 224; });
    this.wide = document.createElement('canvas'); this.wctx = this.wide.getContext('2d');
    if (this.def.flight) { const { prepareFlight } = await import('./flight.js'); await prepareFlight(this.game, this.def.flight).catch(e => console.error('the flight cannot be shown', e)); }      // ready before he runs, so that the change-over has no wait
    for (const m of [this.def.flightMusic, this.def.music, this.def.bossMusic, this.def.chaseMusic, this.def.endMusic, this.def.homeMusic]) if (m) this.game.audio.preloadMusic(m); const b = this.from && this.level.things.find(q => q.type === 'beacon' && q.o.id === this.from); this.spawn(b && { checkpoint: { id: b.o.id, x: b.x } });
  }
  enter() { this.playing = null; this.tune(1); }
  exit() { this.game.audio.stopLoops(); this.game.input.showTouch(false); }
  /** The tune for where he is: some levels have their own for a chase. */
  tune(fade = 0.6) { const m = this.def.homeMusic && this.w.player.x < this.level.mouth ? this.def.homeMusic : this.def.chaseMusic && this.w.chase ? this.def.chaseMusic : this.def.music; if (m !== this.playing) this.game.audio.music(m, { fade }); this.playing = m; }
  name(n) { return this.theme.names[n] ?? n; }
  spawn(keep) { this.w = new World(this.def, this.level, { difficulty: this.game.settings.difficulty, viewW: this.game.view.w, checkpoint: keep?.checkpoint, carry: keep ? { time: keep.time, score: keep.score } : {} }); this.fx = new Fx(this.assets); this.trail = []; this.deadT = 0; }
  onBlur() { if (!this.paused && !this.over && !this.results && !this.w?.won) this.pause(); }

  pause() {
    this.game.audio.sfx('pause'); this.game.audio.stopLoops(); this.game.audio.duckMusic(0.3, 9999); const close = () => { this.paused = null; this.wait = 6; this.game.audio.duckMusic(1, 0, 0.3); };
    const menu = sel => { this.paused = new List(this.game, [{ label: 'Resume', ok: close }, { label: 'Restart from checkpoint', ok: () => { close(); this.respawn(); } }, { label: 'Options', ok: () => { this.options = new Options(this.game, () => { this.options = null; menu(2); }); } }, { label: 'Quit to menu', ok: () => { this.game.audio.duckMusic(1, 0, 0.3); this.onExit(); } }], { x: this.game.view.uiW / 2, y: 330, sel, onBack: close }); }; menu(0);
  }
  respawn() { const w = this.w; this.game.fade = 1; this.game.fadeDir = -0.05; const boss = !!w.boss; this.spawn({ checkpoint: w.checkpoint, time: w.time, score: w.score }); if (boss) this.playing = null; this.tune(); this.card = Math.min(this.card, 0); }

  step() {
    const g = this.game, { input, audio } = g; this.t++; input.showTouch(!this.paused && !this.over && !this.results && !this.w?.ending);
    if (this.menus()) return;
    const w = this.w, p = w.player, h = input.held; w.viewW = g.view.w; if (this.card > 0) this.card--;
    const act = this.wait > 0 || this.card > 150 ? {} : { left: h.left, right: h.right, up: h.up, down: h.down, jump: h.jump, homing: h.homing, shoot: h.shoot }; if (act.left && act.right) act.left = act.right = false;
    if (w.boss?.state === 'intro' && w.boss.t > 45 && w.boss.t < 185 && input.pressed('jump')) w.boss.t = 185;
    w.step(act); for (const e of w.events) this.event(e); w.events.length = 0; this.fx.step(); if (this.bossCard > 0) this.bossCard--; if (this.flash > 0) this.flash -= 0.08;
    // speed lines and sound of the wind
    const v = p.speed; if (v > 9 && !p.dead) this.trail.push({ x: p.x, y: p.y, a: this.pose() }); while (this.trail.length > 5 || (this.trail.length && v <= 9)) this.trail.shift();
    audio.loop('wind', p.dead ? 0 : Math.max(0, Math.min(1, (v - 5) / 9)) * 0.6, 0.8 + v * 0.035); const fire = this.props.find(q => q.fire && Math.abs(q.x - p.x) < 180 && Math.abs(q.y - p.y) < 160); const st = w.objs.find(o => o.on); audio.loop('beam', st?.fy ? 0.8 : 0); audio.loop('tube', p.ride ? 0.8 : 0, 0.8 + (p.ride?.v || 0) * 0.02); const heat = w.chase?.heat ?? 0; audio.loop('fire', Math.max(this.smoke?.steamy ? 0 : heat * 0.9, fire ? 0.5 * (1 - Math.abs(fire.x - p.x) / 180) : 0)); if (this.swarm) { const tr = w.solids.find(o => o.type === 'tram'); audio.loop('tram', tr && !p.dead && Math.abs(tr.x - p.x) < 500 ? Math.min(1, Math.abs(tr.v) / 2.3) : 0, 0.8 + Math.abs(tr?.v ?? 0) * 0.1); } if (this.smoke) audio.loop(this.smoke.steamy ? 'boil' : 'roar', p.dead ? 0 : w.chase ? 0.25 + heat * 0.75 : 0, 0.9 + heat * 0.25); if (heat > 0.55 && this.t % 3 === 0) w.shake((heat - 0.5) * 3);
    if (w.score >= this.nextLife) { this.nextLife += 10000; this.lives++; audio.sfx('oneup'); this.toast = { text: 'Extra life', t: 110 }; } if (this.toast && --this.toast.t <= 0) this.toast = null;
    this.art.prefetch(w.cam, w.viewW, p.vx || p.gs);
    if (p.dead) { if (p.dead > 100) { if (--this.lives > 0) this.respawn(); else this.gameOver(); } }
    if (w.won === 170) this.finish();
  }
  /** Pause, options, game over and results. True while one of them has the controls. */
  menus() {
    const g = this.game, { input } = g; if (this.options) { this.options.step(); return true; }
    if (this.paused) { if (input.pressed('pause') && this.pausedFor > 5 && !input.pressed('back')) { this.paused.onBack(); return true; } this.pausedFor = (this.pausedFor || 0) + 1; this.paused.x = g.view.uiW / 2; this.paused.update(); return true; } this.pausedFor = 0;
    if (this.over) { this.over.x = g.view.uiW / 2; this.over.update(); return true; }
    if (this.results) { this.stepResults(); return true; }
    if (this.wait > 0) this.wait--; else if (input.pressed('pause') && !this.w.player.dead && !this.w.won) { this.pause(); return true; } return false;
  }
  gameOver() {
    const g = this.game; g.audio.stopLoops(); g.audio.music('gameover', { fade: 0.4 }); this.playing = null; const w = this.w;
    this.over = new List(g, [{ label: 'Try again from checkpoint', ok: () => { this.over = null; this.lives = 3; this.nextLife = 10000; const cp = w.checkpoint; w.score = 0; w.checkpoint = cp; this.respawn(); } }, { label: 'Quit to menu', ok: () => this.onExit() }], { x: g.view.uiW / 2, y: 420, width: 640 });
  }
  finish() {
    const g = this.game, w = this.w, par = 60 * 60 * (this.def.par ?? 6), tb = Math.max(0, Math.round((par - w.time) / 60) * 20), bb = w.player.bolts * 1000; g.audio.stopLoops();
    this.results = { t: 0, rows: [['Time', time2(w.time), tb], ['Bolts', `${w.player.bolts} of 3`, bb], ['Score', '', w.score]], total: w.score + tb + bb, best: g.save.progress.best[this.def.id] };
    g.save.finishLevel(this.index, this.def.id, w.time, this.results.total);
  }
  stepResults() { const r = this.results, i = this.game.input; r.t++; if (r.t < 130 && r.t > 30 && r.t % 25 === 0) this.game.audio.sfx('tally'); if (r.t === 140) this.game.audio.sfx('beacon'); if (r.t > 40 && (i.pressed('confirm') || i.pressed('jump') || i.pointer.clicked)) { if (r.t < 140) r.t = 139; else if (!r.left) { r.left = true; this.onDone(this.index); } } }

  // ---- what happened this step ----------------------------------------------------------
  event(e) {
    const { fx, w } = this, a = this.game.audio, p = w.player, f = p.face, pan = (e.x - w.cam.x - w.viewW / 2) / w.viewW * 1.2, s = (n, o = {}) => a.sfx(n, { pan, ...o }); if (Math.abs(pan) > 1.3 && !['beacon', 'win', 'say', 'bossintro', 'chase', 'chaseend', 'subdued', 'ending', 'suitup', 'suited', 'wingsout', 'liftoff', 'away', 'fly', 'impact', 'falling', 'jet', 'shock'].includes(e.type)) return; const feet = p.y + p.h;
    switch (e.type) {
      case 'jump': s('jump'); fx.add('fx.dust', p.x, feet, { flip: f < 0 }); break;
      case 'double': s('double'); fx.add('fx.jumpring', p.x, feet); break;
      case 'land': if (e.hard) { s('land'); fx.add('fx.dust', p.x - 8, feet, { vx: -1 }); fx.add('fx.dust', p.x + 8, feet, { vx: 1, flip: true }); if (this.game.settings.shake) w.shake(1); } break;
      case 'launch': s('launch', { vol: 0.8 }); break;
      case 'rev': s('rev', { rate: 0.9 + p.rev * 0.06, gap: 0.01, vary: 0.01 }); fx.add('fx.spindust', p.x - f * 10, feet, { flip: f < 0 }); break;
      case 'spindash': s('spindash'); fx.add('fx.spindust', p.x - f * 6, feet, { flip: f < 0 }); this.game.input.rumble(0.3, 0.7, 120); break;
      case 'roll': s('roll'); break; case 'skid': s('skid'); fx.add('fx.dust', p.x + f * 6, feet); break;
      case 'homing': s('homing'); break; case 'airdash': s('airdash'); break;
      case 'laser': s('laser'); fx.add('laser.muzzle', e.src === p ? p.x + Math.cos(p.ground ? p.angle : 0) * 26 * f : e.x, e.src.y - 2 + (p.crouch ? 12 : 0) + Math.sin(p.ground ? p.angle : 0) * 26 * f, { flip: f < 0 }); break;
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
      case 'shatter': if (e.kind === 'leaf') { s('leaves', { gap: 0.02 }); fx.leaves(e.x, e.y, e.h, e.dir); this.game.input.rumble(0.3, 0.4, 70); break; } s(e.kind === 'fence' ? 'smash' : 'shatter', { gap: 0.02 }); fx.shatter(e.x, e.y, e.h, e.dir, e.kind === 'fence' ? STEEL : ['#ffffff', '#b6ffff', '#91b6da', '#48dada', '#6d91b6']); this.game.input.rumble(0.5, 0.8, 90); break;
      case 'tubein': s('tubein'); break; case 'tubeout': s('spindash'); s('boost', { vol: 0.7 }); fx.add('fx.teleport', e.x, e.y); fx.spray(e.x, e.y, 14, CYAN, { v: 5 }); break;
      case 'overdrive': s('overdrive', { gap: 0.8 }); this.burst = { x: e.x, y: e.y, t: 0 }; break;
      case 'spring': s('spring'); break; case 'boost': s('boost'); fx.add('fx.spindust', p.x - f * 8, feet, { flip: f < 0 }); break;
      case 'gateon': s('gate', { vol: 0.5 }); break; case 'zapon': s('zap', { vol: 0.5 }); break; case 'crack': s('crack'); break;
      case 'crumble': s('crumble'); for (let i = 0; i < 6; i++) fx.chunk(this.name('platform.debris'), i % 4, e.x - 26 + i * 10, e.y + 6, (Math.random() - 0.5) * 1.6, -Math.random()); break;
      case 'smash': s('smash'); fx.spray(e.x, e.y, 16, this.theme.smash, { v: 3.2, up: 2 }); fx.add('fx.smoke', e.x, e.y); break;
      case 'aim': s('aim', { vol: 0.6 }); break; case 'eshot': s('eshot', { vol: 0.7 }); break; case 'dive': s('dive', { vol: 0.7 }); break; case 'drop': s('drop', { vol: 0.6 }); break;
      case 'bomb': s('bomb'); fx.add('fx.explosion', e.x, e.y - 6); fx.spray(e.x, e.y, 10, FIRE); break;
      case 'pop': s('pop', { vol: 0.6 }); fx.spray(e.x, e.y, 7, VIOLET, { v: 2.4 }); break;
      case 'burst': s('burst'); fx.spray(e.x, e.y, 18, VIOLET, { v: 4, up: 2 }); break; case 'lance': s('lance', { gap: 0.08, vol: 0.7 }); fx.spray(e.x, e.y, 3, CYAN, { v: 2, up: 2 }); break;
      case 'wizin': s('wizin'); fx.add('fx.teleport', e.x, e.y, { layer: 'back' }); break; case 'wizout': s('wizout'); fx.add('fx.teleport', e.x, e.y); break; case 'laugh': s('laugh'); break;
      case 'charge': s('charge', { vol: 0.7 }); break; case 'orb': s('orb', { vol: 0.8 }); break; case 'rain': s('rain'); break; case 'tired': s('tired', { vol: 0.8 }); break;
      case 'bosshit': a.sfx('bosshit'); fx.spray(e.x, e.y, 16, CYAN, { v: 4 }); fx.add('fx.explosion', e.x, e.y); if (this.game.settings.flashes) this.flash = 0.35; this.flashC = '#ffffff'; this.game.input.rumble(0.8, 0.6, 160); break;
      case 'bossdown': a.sfx(this.def.boss === 'demon' ? 'roar1' : 'bossdown'); a.stopMusic(1.6); if (this.game.settings.flashes) this.flash = 0.9; this.flashC = '#d8ffff'; break;
      case 'bossintro': a.stopMusic(0.8); this.playing = null; this.bossCard = 190; break; case 'fight': a.music(this.def.bossMusic, { fade: 0.3 }); break;
      case 'win': a.music('victory', { fade: 0.2 }); this.playing = null; break;
      case 'chase': this.tune(0.25); a.sfx(this.smoke?.steamy ? 'steamrise' : 'avalanche'); w.shake(7); this.toast = { text: e.chase.def.say ?? 'Run!', t: 120, size: 60, color: C.yellow }; this.game.input.rumble(0.8, 0.5, 600); break;
      case 'chaseend': this.tune(1.6); break;
      case 'burn': if (this.smoke?.steamy) { fx.spray(p.x, p.y, 20, ['#ffffff', '#dadaff', '#b6b6da'], { v: 4, up: 2.4 }); fx.add('fx.smoke', p.x, p.y, { vy: -0.6 }); s('steam'); break; } fx.spray(p.x, p.y, 18, FIRE, { v: 4, up: 2 }); fx.add('fx.smoke', p.x, p.y, { vy: -0.6 }); s('burn'); break;
      case 'falling': a.sfx('falling'); break;
      case 'impact': a.sfx('impact'); if (this.game.settings.flashes) this.flash = 0.7; this.flashC = '#ffda91'; this.game.input.rumble(1, 1, 700); break;
      case 'jet': a.sfx('jet'); break;
      case 'shock': a.sfx('shock'); a.sfx('impact', { vol: 0.6 }); if (this.game.settings.flashes) this.flash = 0.5; this.flashC = '#ff9124'; for (let i = 0; i < 40; i++) fx.spray(w.cam.x + Math.random() * w.viewW, w.cam.y + 224 - Math.random() * 90, 1, FIRE, { v: 5, up: 5, life: 60 }); this.game.input.rumble(1, 1, 900); break;
      case 'splash': s('splash'); fx.add(this.name('poison_splash'), e.x, e.y + 2); fx.spray(e.x, e.y, 12, ['#b6ff48', '#48da24', '#249124'], { v: 3, up: 2.6 }); break;
      case 'hiss': s('hiss', { vol: e.hard ? 0.7 : 0.4, ...(e.hard ? { rate: 1.25 } : {}) }); break; case 'steam': s('steam', { vol: 0.7 }); break;
      case 'grit': fx.spray(e.x, e.y, 2, ['#b69148', '#916d24', '#dab66d'], { v: 0.5, up: 0, life: 60 }); break;
      case 'stalcrack': s('stalcrack'); break; case 'stalfall': s('stalfall', { vol: 0.7 }); break;
      case 'stalhit': s('stalhit', { gap: 0.05, vol: e.small ? 0.7 : 1 }); fx.add(this.name('stal_burst'), e.x, e.y); fx.spray(e.x, e.y - 6, 9, ['#dab66d', '#b69148', '#6d4824'], { v: 2.8, up: 2 }); for (let i = 0; i < 4; i++) fx.chunk(this.name('stal_bits'), i, e.x, e.y - 8, (Math.random() - 0.5) * 4, -2 - Math.random() * 2); break;
      case 'pillar': s('pillar'); for (const d of [-26, 0, 26]) fx.add(this.name('poison_splash'), e.x + d, e.y); fx.spray(e.x, e.y, 30, ['#b6ff48', '#48da24', '#249124'], { v: 5, up: 4, life: 46 }); this.game.input.rumble(0.7, 0.4, 200); break;
      case 'crystal': s('crystal'); fx.spray(e.x, e.y, 14, ['#ffffff', '#91dbff', '#4891ff', '#2448da'], { v: 3.6, up: 1.4 }); for (let i = 0; i < 4; i++) fx.chunk(this.name('crystal_bits'), i, e.x, e.y, (Math.random() - 0.5) * 5, -1.5 - Math.random() * 2); this.game.input.rumble(0.3, 0.4, 70); break;
      case 'flap': s('flap', { vol: 0.5 }); break; case 'roar': s('roar1'); this.game.input.rumble(0.9, 0.5, 700); break; case 'screech': s('screech'); break; case 'swoop': s('swoop'); break;
      case 'cannon': s('cannon'); fx.add('demon.muzzle', e.x, e.y, { flip: e.face < 0 }); break; case 'shell': s('shell'); fx.add('fx.explosion', e.x, e.y - 6); fx.spray(e.x, e.y, 12, FIRE, { v: 3.6, up: 2 }); break;
      case 'gale': s('gale', { vol: 0.8 }); for (let i = 0; i < 6; i++) fx.add('demon.gale', w.cam.x + Math.random() * w.viewW, w.cam.y + 60 + Math.random() * 120, { vx: -w.boss.side * (5 + Math.random() * 3), flip: w.boss.side > 0 }); break; case 'rumble': s('rumble'); break;
      case 'thud': a.sfx('thud'); this.game.input.rumble(1, 0.6, 400); for (const d of [-40, -14, 14, 40]) fx.add('fx.dust', e.x + d, e.y, { vx: d * 0.04, flip: d > 0 }); break;
      case 'subdued': this.toast = { text: 'The Keeper rests', t: 130 }; break;
      case 'ending': a.music(this.def.endMusic, { fade: 1.2 }); this.playing = null; this.flash = 0; break; case 'nod': break;
      case 'noticed': s('keeper_hm'); this.game.input.rumble(0.3, 0.2, 260); break; case 'portallight': a.sfx('glimmer'); break; case 'glint': fx.spray(e.x, e.y, 2, ['#ffffff', '#b6ffff', '#6dc8ff', '#4891ff'], { v: 0.7, up: 0.5, g: -0.01, life: 40 }); break; case 'bows': s('keeper_hm', { rate: 0.84, vol: 0.8 }); break; case 'passes': this.toast = { text: 'The Keeper lets you pass', t: 150 }; s('swoop', { vol: 0.35 }); break;
      case 'homecoming': this.tune(2); break;
      case 'suitup': a.sfx('armor'); this.game.input.rumble(0.3, 0.5, 900); break; case 'suited': a.sfx('armored'); if (this.game.settings.flashes) this.flash = 0.7; this.flashC = '#d8ffff'; fx.spray(p.x, p.y, 26, CYAN, { v: 5, up: 1.6 }); fx.add('fx.teleport', p.x, p.y); this.game.input.rumble(0.8, 0.8, 200); break;
      case 'wings': s('wingsnap', { vol: 0.55 }); break; case 'wingsout': a.sfx('wings'); this.game.input.rumble(0.3, 0.4, 400); break; case 'liftoff': a.sfx('liftoff'); a.duckMusic(0.5, 1.4); for (const d2 of [-34, -14, 14, 34]) fx.add('fx.dust', p.x + d2, feet, { vx: d2 * 0.06, flip: d2 > 0 }); break; case 'away': a.sfx('jet'); this.burst = { x: p.x, y: p.y, t: 0 }; for (const d2 of [-40, -16, 16, 40]) fx.add('fx.dust', p.x + d2, this.w.ending.floor + 20, { vx: d2 * 0.08, flip: d2 > 0 }); this.game.input.rumble(0.9, 0.7, 500); break;
      case 'fly': this.onFly?.({ time: w.time, score: w.score, lives: this.lives }); break;
      case 'buzz': s('gnat_buzz', { gap: 0.4 }); break; case 'gnatwarn': s('gnat_warn', { gap: 0.05 }); break; case 'gnatdart': s('gnat_dart', { gap: 0.05 }); break;
      case 'gnat': s('gnat_pop', { gap: 0.03, rate: 0.94 + Math.random() * 0.16 }); fx.add('gnat.burst', e.x, e.y, { flip: Math.random() < 0.5 }); fx.spray(e.x, e.y, 6, e.live ? ['#ffff91', '#ffffff', '#ffda24'] : STEEL, { v: 3, up: 1.4 }); if (e.live) fx.add('fx.spark', e.x, e.y); break;
      case 'holoon': s('holo_on', { gap: 0.1 }); break; case 'holooff': s('holo_off', { gap: 0.1 }); break; case 'awning': s('awning'); this.game.input.rumble(0.2, 0.3, 60); break;
      case 'hoop': s('hoop'); fx.add('hoop.flash', e.x, e.y); fx.spray(e.x, e.y, 10, CYAN, { v: 4 }); this.game.input.rumble(0.2, 0.5, 90); break;
      case 'lockhit': s('lock_open'); fx.spray(e.x, e.y, 14, ['#ffffff', '#ff486d', '#ff9191', '#ffda91'], { v: 4, up: 1.4 }); w.shake(1.5); this.game.input.rumble(0.4, 0.5, 90); break;
      case 'barrier': s('barrier_down'); for (let k = 10; k < e.src.hh; k += 14) fx.spray(e.x, e.y + k, 2, ['#ff91b6', '#ff486d', '#ffffff'], { v: 2.4 }); break;
      case 'tramgo': s('tram_go'); this.toast = { text: 'All aboard', t: 90 }; break; case 'tramstop': s('tram_stop'); break; case 'wave': a.sfx('gnat_wave', { pan: e.dir * 0.9, gap: 0.3 }); break;
      case 'sizzle': s('sizzle', { vol: 0.5 }); break; case 'vent': s('vent', { vol: 0.75 }); fx.spray(e.x, e.y - 8, 7, FIRE, { v: 2.4, up: 3 }); break;
      case 'pebble': fx.spray(e.x, e.y, 2, ['#b691b6', '#916d91', '#6d486d'], { v: 0.6, up: 0, life: 60 }); break;
      case 'rockfall': s('rockfall', { vol: 0.7 }); break;
      case 'rockhit': s('rockhit'); fx.add('fx.smoke', e.x, e.y, { vy: -0.4 }); fx.spray(e.x, e.y, 9, ['#dab6da', '#b691b6', '#916d91', '#6d486d'], { v: 2.8, up: 1.8 }); for (let i = 0; i < 4; i++) fx.chunk(this.name('platform.debris'), i, e.x, e.y - 4, (Math.random() - 0.5) * 4, -2 - Math.random() * 2); break;
    }
  }

  // ---- drawing ----------------------------------------------------------------------------
  pose() { const p = this.w.player, E = this.w.ending, d = this.w.dress; if (d) { const q = d.pose(p); return { n: q.n, t: q.time === undefined ? q.t : q.time * (this.assets.anims[q.n]?.fps || 8) / 60, f: p.face, r: 0 }; } if (E) return { n: E.flash.n, t: E.flash.t * (this.assets.anims[E.flash.n]?.fps || 8) / 60, f: p.face, r: 0 }; return { n: 'flash.' + (p.suit ? 'a_' : '') + (this.w.won > 30 && p.ground ? 'victory' : p.anim), t: p.animT, f: p.face, r: p.ground && !p.ball && !p.charging ? p.angle : p.ground ? 0 : p.angle }; }
  draw(view) {
    const { w, fx, assets: A, art } = this, G = view.px, VW = view.w, p = w.player, t = this.t / 60, st = this.game.settings;
    const sh = st.shake ? w.shakeAmt : 0, zoom = w.cam.zoom > 0.992 ? 1 : w.cam.zoom ?? 1, W = Math.ceil(VW / zoom), H = Math.ceil(224 / zoom), cam = { x: Math.round(w.cam.x - (W - VW) / 2 + (Math.random() - 0.5) * sh), y: Math.round(w.cam.y - (H - 224) * 0.55 + (Math.random() - 0.5) * sh) };
    let g = G; if (zoom < 1) { if (this.wide.width < W * WIDE || this.wide.height < H * WIDE) { this.wide.width = (W + 40) * WIDE; this.wide.height = (H + 30) * WIDE; } g = this.wctx; g.setTransform(WIDE, 0, 0, WIDE, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H); }
    const k = Math.max(0, Math.min(this.base.length - 1.001, (cam.x + W / 2) / 64)), i = Math.floor(k), base = this.base[i] + (this.base[i + 1] - this.base[i]) * (k - i);
    const sky = { view: { x: w.cam.x - (W - VW) / 2, y: w.cam.y - (H - 224) * 0.55, zoom: VW / W }, camX: w.cam.x, camY: w.cam.y, base, along: w.cam.x / this.level.width, t, crash: w.crashT === null ? null : w.crashT / 60, heat: w.chase?.heat ?? 0, world: w, past: this.level.peak && w.cam.x > this.level.peak, after: this.level.crash && (w.crashT > IMPACT || w.crashT === null && w.cam.x > this.level.crash), layer: this.smoke && w.crashT !== null && w.crashT < SHOCK * 2 ? (k, c, W, at, hills) => this.smoke.shock(c, W, k, at, hills, (w.crashT - IMPACT) / (SHOCK - IMPACT), t) : null }; this.theme.sky(G, VW, sky);
    art.drawInteriors(g, cam, W, H); const vis = (x, y, m) => x > cam.x - m && x < cam.x + W + m && y > cam.y - m && y < cam.y + H + m;
    for (const q of this.props) if (!q.front && vis(q.x, q.y, 130)) A.draw(g, q.name, t * (A.anims[q.name]?.fps || 0) + q.ph * (A.length(q.name) > 1 ? 1 : 0), q.x - cam.x, q.y - cam.y + (q.hang ? 0 : 2), { flip: q.flip });
    if (this.swarm) cityBack(g, A, w, cam, W, H, t); art.draw(g, cam, W, H, 'back'); art.drawBridges(g, cam, W, H, w);
    const at = (o, n, o2) => A.draw(g, n = this.name(n), o.animT * (A.anims[n]?.fps || 8) / 60, o.x - cam.x, o.y - cam.y, o2);
    for (const o of w.objs) if (vis(o.x, o.y, 90)) this.object(g, o, cam, at);
    for (const o of w.solids) if (o.pane && vis(o.x, o.y, 140)) this.panel(g, o, cam);
    for (const o of w.solids) if (!o.gone && !o.pane && vis(o.x, o.y, o.w > 200 ? 260 : 210) && !(this.swarm && citySolid(g, A, o, cam, t))) { const jig = o.jig ? Math.round(o.jig) : o.shakeT ? Math.round(Math.sin(o.shakeT * 2) * 1.5) : 0; A.draw(g, this.name(o.anim), o.animT * 0.12, o.x - cam.x + jig, o.y - cam.y + (o.box ? 28 : 0)); }
    fx.draw(g, cam, 'back');
    for (const e of w.enemies) if (!e.dead && vis(e.x, e.y, 70)) { if (e.type === 'gnat') { gnat(g, A, e, cam, t); continue; } const ground = !!e.run; A.draw(g, e.anim, e.animT * (A.anims[e.anim]?.fps || 8) / 60, e.x - cam.x, e.y - cam.y + (ground ? e.hh : 0), { flip: e.face < 0, white: e.flash > 2 }); }
    for (const v of w.visits) if (!v.hidden && vis(v.x, v.y, 80)) this.wizard(g, v, cam);
    if (w.boss && !w.boss.hidden && !w.boss.dead) this.wizard(g, w.boss, cam); if (w.guide && vis(w.guide.x, w.guide.y, 120)) this.wizard(g, w.guide, cam);
    if (w.boss?.marks.length && this.def.boss) this.warnings(g, w.boss, cam); else if (w.boss) for (const x of w.boss.marks) A.draw(g, 'rain.mark', this.t * 0.15, x - cam.x, w.boss.floor - cam.y - 2);
    if (w.ending) for (const a of w.ending.actors) A.draw(g, a.anim, a.animT * (A.anims[a.anim]?.fps || 8) / 60, a.x - cam.x, a.y - cam.y, { flip: a.face < 0 });
    this.player(g, cam); if (this.swarm) cityFront(g, A, w, cam, W, H, t); for (const o of w.objs) if (o.type === 'poison' && o.x - o.w / 2 < cam.x + W && o.x + o.w / 2 > cam.x && o.y < cam.y + H && o.y + o.d > cam.y) { drawPoison(g, A, o, cam, W, t, n => this.name(n)); this.bubbles(o, cam, W); } if ((this.def.theme === 'cavern' || this.def.theme === 'ascent' && p.x > this.level.mouth) && !w.ending && Math.random() < 0.005) this.game.audio.sfx('drip', { vol: 0.4 + Math.random() * 0.6, pan: Math.random() * 1.6 - 0.8, gap: 0.5 }); art.draw(g, cam, W, H, 'front');
    for (const q of this.props) if (q.front && vis(q.x, q.y, 60)) A.draw(g, q.name, 0, q.x - cam.x, q.y - cam.y + 4, { flip: q.flip });
    for (const s of w.pshots) A.draw(g, 'laser.beam', this.t * 0.4, s.x - cam.x, s.y - cam.y, { flip: s.face < 0, rot: s.angle });
    for (const s of w.eshots) A.draw(g, { shot: 'drone.shot', orb: 'orb.fly', big: 'orb.big', rain: 'rain.fall', bomb: 'bomb.fall', roller: 'orb.fly', shell: 'demon.shell', stal: 'c.stal' }[s.kind], s.t * 0.25, s.x - cam.x, s.y - cam.y - (s.kind === 'stal' ? 19 : 0), { flip: s.vx < 0 });
    if (p.lockOn && !p.dead && !w.won) A.draw(g, 'fx.reticle', this.t * 0.2, p.lockOn.x - cam.x, p.lockOn.y - cam.y);
    if (this.smoke) for (const c of w.chases) this.smoke.draw(g, cam, W, H, c, t, A, q => this.art.draw(q, cam, W, H, 'back'));
    fx.draw(g, cam); if (this.burst) { const b = this.burst, k = ++b.t / 16; if (k >= 1) this.burst = null; else { g.strokeStyle = `rgba(182,255,255,${(1 - k) * 0.9})`; g.lineWidth = 3 * (1 - k) + 0.5; g.beginPath(); g.ellipse(b.x - cam.x, b.y - cam.y, 8 + 34 * k, 14 + 56 * k, p.ground ? p.angle : 0, 0, 7); g.stroke(); } }
    if (zoom < 1) { G.imageSmoothingEnabled = SOFT; G.drawImage(this.wide, 0, 0, W * WIDE, H * WIDE, 0, 0, W * zoom, H * zoom); G.imageSmoothingEnabled = false; }
    if (this.smoke && w.crashT > SHOCK - 16 && w.crashT < SHOCK + 36) this.smoke.surge(G, VW, (w.crashT - SHOCK + 16) / 52, t);
    this.theme.front?.(G, VW, sky); this.rush(G, VW, w, p); fx.drawAsh(G, w.cam, VW, t, this.theme.motes(w));
    if (this.flash > 0) { G.save(); G.globalAlpha = this.flash; G.fillStyle = this.flashC; G.fillRect(0, 0, VW, 224); G.restore(); }
    if (w.dress) this.closer(G, VW, w.dress.close); this.hud(G, VW); this.overlay(view.beginUI(), view);
  }
  /** Things rushing past the lens at speed: dark shapes close to us, streaks of light. */
  rush(g, W, w, p) {
    const v = p.speed, a = Math.max(0, Math.min(1, (v - 8.5) / 3)); this.rushA = (this.rushA || 0) + (a - (this.rushA || 0)) * 0.08; if (this.rushA < 0.03 || w.lock) return; g.save();
    const f = 1.7, off = w.cam.x * f, gap = 760; for (let k = Math.floor(off / gap) - 1; k * gap < off + W + 200; k++) { const h = Math.abs(Math.sin(k * 127.1) * 43758.5) % 1; g.globalAlpha = 0.85 * this.rushA; this.theme.near?.(g, Math.round(k * gap + h * 300 - off), h, this.rushA); }
    g.fillStyle = '#d8f4ff'; const n = Math.round(9 * this.rushA), dx = (p.ground ? p.gs * p.tx : p.vx) < 0 ? -1 : 1; for (let i = 0; i < n; i++) { const s = (Math.sin(i * 91.7 + Math.floor(this.t / 5) * 13.3) * 43758.5) % 1, r = Math.abs(s); g.globalAlpha = 0.1 + 0.2 * r; g.fillRect(((r * 977 + i * 61 - dx * (this.t % 5) * 60) % (W + 80) + W + 80) % (W + 80) - 40, (r * 5417) % 224, 26 + v * 3, 1); } g.restore();
  }
  panel(g, o, cam) {
    if (o.kind === 'leaf') { if (!o.gone) for (let k = 0; k < o.hh; k += 90) this.assets.draw(g, 'm.leafwall', 0, o.x - cam.x, o.y - cam.y + k - 4); return; }
    const x = Math.round(o.x - cam.x), y = Math.round(o.y - cam.y), h = o.hh; g.fillStyle = '#24244a'; g.fillRect(x - 7, y - 4, 14, 5); g.fillRect(x - 7, y + h - 3, 14, 4); if (o.gone) { g.fillStyle = '#91b6da'; g.fillRect(x - 3, y + 1, 2, 7); g.fillRect(x + 1, y + 1, 2, 4); g.fillRect(x - 1, y + h - 9, 2, 6); return; }
    if (o.kind === 'fence') { g.fillStyle = '#6d6d91'; for (let k = 0; k < h; k += 8) { g.fillRect(x - 3, y + k, 6, 1); g.fillRect(x - 3 + (k / 8 % 2) * 4, y + k, 2, 8); } return; }
    g.globalAlpha = 0.42; g.fillStyle = '#91dada'; g.fillRect(x - 4, y, 8, h); g.globalAlpha = 1; g.fillStyle = '#dbffff'; g.fillRect(x - 4, y, 1, h); g.fillRect(x + 3, y, 1, h); for (let k = 14; k < h; k += 38) { g.fillRect(x - 2, y + k, 1, 14); g.fillRect(x, y + k + 4, 1, 14); }
  }
  object(g, o, cam, at) {
    const A = this.assets, x = o.x - cam.x, y = o.y - cam.y;
    if (o.type === 'gate') {
      const em = 'gate.emitter'; if (o.on) for (let k = 12; k < o.h - 8; k += 32) { const a = A.anims['gate.beam'], f = A.frame('gate.beam', this.t * 0.4); if (!f) break; const im = A.images[a.img], hh = Math.min(32, o.h - 12 - k); g.drawImage(im, f[0], f[1], f[2], hh, Math.round(x - f[4]), Math.round(y - o.h + k), f[2], hh); }
      else if (o.warn && this.t % 6 < 3) { g.fillStyle = '#ff4848'; g.fillRect(Math.round(x), Math.round(y - o.h + 12), 1, o.h - 24); }
      A.draw(g, em, 0, x, y - o.h); A.draw(g, em, 0, x, y, { sy: -1 }); return;
    }
    if (o.type === 'poison' || this.swarm && cityThing(g, A, o, cam, this.t / 60)) return;
    if (o.steam) { const n = this.name(o.anim); A.draw(g, n, o.animT * (A.anims[n]?.fps || 12) / 60, x, y, { rot: { up: 0, down: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[o.dir] }); return; }
    if (o.type === 'stal') { const n = this.name(o.anim); if (o.state === 'fall' || o.state === 'done') A.draw(g, n + '_stub', 0, x, o.y0 - cam.y - 4); if (o.state !== 'done') A.draw(g, n, 0, x + Math.round(o.jig), y - 4); return; }
    if (o.type === 'crystal') { if (!o.off) at(o, 'crystal'); else if (o.off < 24) A.draw(g, this.name('crystal_grow'), (24 - o.off) / 6, x, y); return; }
    if (o.type === 'spikes') { for (let i = 0; i < o.n; i++) A.draw(g, this.name('spikes.up'), 0, x + (i - (o.n - 1) / 2) * 32, y); return; }
    if (o.type === 'rocks') { if (o.rock) A.draw(g, o.o.hot ? 'm.fireball' : this.name('boulder'), o.rock.a * 2.5, x, o.rock.y - cam.y); return; }
    if (o.fire === true) { const n = this.name(o.anim); A.draw(g, n, (o.animT + (o.x % 37)) * (A.anims[n]?.fps || 12) / 60, x, y + 2); return; }
    if (o.type === 'booster') { if (o.o.on) { const q = o.o.run.at(o.o.s, {}); A.draw(g, this.name(o.anim), o.animT * 0.2, q.x - cam.x, q.y - cam.y, { rot: Math.atan2(q.ty, q.tx), flip: o.dir < 0 }); } else at(o, o.anim, { flip: o.dir < 0, rot: o.angle }); return; }
    if (o.type === 'bolt' && o.o.drop && o.o.drop < 120 && this.t % 6 < 3) return; at(o, o.anim);
  }
  /** Where the keeper's shells and rocks are about to land. */
  warnings(g, b, cam) { const k = this.t % 12 < 6; for (const x of b.marks) { const X = Math.round(x - cam.x), Y = Math.round(b.floor - cam.y); g.fillStyle = k ? '#ffda48' : '#ff4800'; g.fillRect(X - 13, Y - 1, 26, 2); g.fillRect(X - 9, Y - 3, 18, 1); for (let i = 0; i < 3; i++) g.fillRect(X - 3 + i, Y - 13 + i * 2 + (k ? 1 : 0), 7 - i * 2, 2); } }
  /** The poison is never quite still. */
  bubbles(o, cam, W) { if (Math.random() > 0.02 + o.w * 0.00009) return; const a = Math.max(o.x - o.w / 2 + 14, cam.x), b = Math.min(o.x + o.w / 2 - 14, cam.x + W); if (b <= a) return; const x = a + Math.random() * (b - a); if (Math.random() < 0.6) this.fx.add('c.ring', x, o.y + 2); else { this.fx.add('c.poison_bubble', x, o.y + 3); if (Math.random() < 0.4) this.game.audio.sfx('bubble', { pan: (x - this.w.cam.x - W / 2) / W, vol: 0.35, gap: 0.3 }); } }
  wizard(g, v, cam) {
    const A = this.assets, n = v.anim, len = A.length(n), rate = (A.anims[n]?.fps || 8) / 60; let f = v.animT * rate; if (n === 'wizard.vanish') { f = Math.min(len - 1, v.t / 24 * len); if (v.rev) f = Math.max(0, len - 1 - f); } else if (v.state === 'defeat') { const d = Math.min(A.length('wizard.defeat') - 1, v.t / 200 * A.length('wizard.defeat')); A.draw(g, 'wizard.defeat', d, v.x - cam.x, v.y - cam.y, { flip: v.face < 0, white: v.t % 10 < 2 && v.t < 90 }); return; } else if (n === 'wizard.cast' || n === 'wizard.castup') f = Math.min(len - 1, f);
    A.draw(g, n, f, v.x - cam.x, v.y - cam.y, { flip: v.face < 0, white: v.flash > 4 }); if (v.vulnerable && this.t % 40 < 28) A.text(g, '!', v.x - cam.x, v.y - cam.y - 48, { font: 'big', align: 'center' });
  }
  player(g, cam) {
    const p = this.w.player, A = this.assets; if (p.dead) { A.draw(g, p.suit ? 'flash.a_dead' : 'flash.dead', 0, p.x - cam.x, p.y - cam.y); return; } this.suitLight(g, p.x - cam.x, p.y - cam.y, false);
    this.trail.forEach((q, i) => A.draw(g, q.a.n, q.a.t, q.x - cam.x, q.y - cam.y, { flip: q.a.f < 0, rot: q.a.r, alpha: (p.over ? 0.1 : 0.07) + i * 0.06, white: p.over > 0 && i % 2 === 0 }));
    if (p.invuln > 0 && p.invuln < 1000 && !p.hurtT && Math.floor(p.invuln / 4) % 2) return; const a = this.pose(); A.draw(g, a.n, a.t, p.x - cam.x, p.y - cam.y, { flip: a.f < 0, rot: a.r });
  }
  /** The light in which his armor appears, and the lights of the pad he takes off from. */
  suitLight(g, x, y) {
    const w = this.w, d = w.dress, t = this.t; if (w.pad) { const X = Math.round(w.pad.x - w.player.x + x), Y = Math.round((w.terrain.floorBelow(w.pad.x, w.pad.y - 40)?.y ?? w.pad.y) - w.player.y + y); if (X > -120 && X < 620) for (let i = -4; i <= 4; i++) { const on = Math.floor(t / 7) % 5 === 4 - Math.abs(i); g.fillStyle = '#24246d'; g.fillRect(X + i * 17 - 5, Y - 3, 10, 3); g.fillStyle = on ? '#ffffff' : '#48dada'; g.fillRect(X + i * 17 - 4, Y - 3, 8, 2); if (on) { g.globalAlpha = 0.35; g.fillStyle = '#91ffff'; g.fillRect(X + i * 17 - 4, Y - 16, 8, 13); g.globalAlpha = 1; } } }
    const k = d?.glow ?? 0; if (k <= 0) return; g.save(); g.globalAlpha = 0.42 * k; g.fillStyle = '#120a3a'; g.fillRect(0, 0, 900, 500); for (const [r, a, c] of [[62, 0.20, '#4891ff'], [44, 0.30, '#48dada'], [28, 0.45, '#b6ffff']]) { g.globalAlpha = a * k * (0.85 + 0.15 * Math.sin(t * 0.5 + r)); g.fillStyle = c; g.fillRect(Math.round(x - r / 2), 0, r, Math.round(y + 20)); }
    g.globalAlpha = 0.8 * k; for (let i = 0; i < 16; i++) { const h = Math.abs(Math.sin(i * 91.7) * 43758.5) % 1, s = 1.6 + h * 2.6, q = (t * s + h * 260) % 170; g.fillStyle = i % 3 ? '#b6ffff' : '#ffffff'; g.fillRect(Math.round(x - 34 + h * 68), Math.round(y + 20 - q), 1, 5 + Math.round(h * 12)); } g.globalAlpha = 0.9 * k; g.strokeStyle = '#91ffff'; g.lineWidth = 1; for (let i = 0; i < 2; i++) { const q = (t * 0.022 + i / 2) % 1; g.globalAlpha = (1 - q) * k; g.beginPath(); g.ellipse(x, y + 19, 12 + q * 58, 3 + q * 10, 0, 0, 7); g.stroke(); } g.restore();
  }
  /** A closer look: the picture round him, enlarged. */
  closer(G, VW, k) { if (k <= 0.01) return; const w = this.w, z = 1 + k * k * (3 - 2 * k) * 0.95, W = VW / z, H = 224 / z, x = Math.max(0, Math.min(VW - W, w.player.x - w.cam.x - W / 2)), y = Math.max(0, Math.min(224 - H, w.player.y - w.cam.y - H * 0.56)), c = this.near ??= document.createElement('canvas'), P = G.canvas; if (c.width !== P.width || c.height !== P.height) { c.width = P.width; c.height = P.height; } const n = c.getContext('2d'); n.drawImage(P, 0, 0); G.drawImage(c, x * FINE, y * FINE, W * FINE, H * FINE, 0, 0, VW, 224); }
  hud(g, W) {
    const A = this.assets, w = this.w; if (this.results || w.ending || w.dress) return; const pop = this.hudPop > 0 ? this.hudPop-- : 0, sx = this.hudShake > 0 ? (this.hudShake--, Math.round((Math.random() - 0.5) * 4)) : 0;
    for (let i = 0; i < 3; i++) A.draw(g, i < w.player.bolts ? 'hud.bolt' : 'hud.bolt_empty', 0, 8 + i * 19 + sx + this.hx('hud.bolt'), 8 + this.hy('hud.bolt') - (pop && i === w.player.bolts - 1 ? 2 : 0));
    A.text(g, 'Score', 74, 8); A.text(g, String(w.score), 106, 8); A.text(g, 'Time', 74, 19); A.text(g, time(w.time), 106, 19);
    A.draw(g, 'hud.life', 0, 8 + this.hx('hud.life'), 31 + this.hy('hud.life')); A.text(g, 'x ' + this.lives, 40, 37);
    const b = w.boss; if (b && b.state !== 'intro' && !b.dead && !b.down) { const x = Math.round(W / 2 - 52), y = W < 420 ? 32 : 9; A.draw(g, 'hud.bossbar', 0, x + this.hx('hud.bossbar'), y + this.hy('hud.bossbar')); g.fillStyle = '#240024'; g.fillRect(x + 4, y + 4, 116, 4); g.fillStyle = b.half ? '#ff486d' : '#48dada'; g.fillRect(x + 4, y + 4, Math.round(116 * b.hp / b.max), 4); const icon = this.def.bossIcon ?? 'hud.wizard'; A.draw(g, icon, 0, x - 20 + this.hx(icon), y - 3 + this.hy(icon)); }
  }
  hx(n) { return (this.assets.frame(n, 0)?.[4] ?? 0) * (this.assets.anims[n]?.scale ?? 1); } hy(n) { return (this.assets.frame(n, 0)?.[5] ?? 0) * (this.assets.anims[n]?.scale ?? 1); }

  overlay(c, view) {
    const W = view.uiW, w = this.w, big = (s, x, y, o) => drawText(c, s, x, y, { outline: C.ink, outlineWidth: 9, weight: 3, ...o });
    if (this.card > 0 && !this.results) {
      const t = 210 - this.card, inn = Math.min(1, t / 26), o = Math.max(0, (t - 170) / 26), e = 1 - (1 - inn) ** 3, x = -W * (1 - e) - W * o ** 2;
      panel(c, x + W * 0.5 - 520, 280, 1040, 150, 'rgba(16,26,66,.9)', C.yellow); big(`Level ${this.def.number}`, -x + W / 2, 328, { size: 36, align: 'center', color: C.yellow }); big(this.def.name, x + W / 2, 400, { size: 62, align: 'center', color: '#fff' });
    }
    if (this.def.bossName && !this.wizAsk) { this.wizAsk = true; this.assets.image(this.def.bossArt ?? 'img/story2/wizard.webp').then(i => { this.wizImg = i; }); }
    if (this.bossCard > 0) { const e = Math.min(1, (190 - this.bossCard) / 20, this.bossCard / 20), img = this.wizImg;
      c.save(); c.globalAlpha = e; panel(c, W * 0.5 - 560, 440, 1120, 170, 'rgba(12,30,44,.92)', '#48dada'); c.globalAlpha = 1; if (img) { const h = 450, iw = img.width * h / img.height; c.globalAlpha = e; c.drawImage(img, W / 2 - 700 - (1 - e) * 200, 610 - h, iw, h); } big(this.def.bossName, W / 2 + 270, 526, { size: 56, align: 'center', color: '#b8fff8', alpha: e }); c.restore(); }
    const h = this.hint(); if (h && !this.paused) { this.hintA = Math.min(1, (this.hintA || 0) + 0.06); this.hintT = h; } else this.hintA = Math.max(0, (this.hintA || 0) - 0.06);
    if (this.hintA > 0 && this.hintT && !this.results) drawText(c, this.hintT, W / 2, 676, { size: Math.min(27, 27 * (W - 40) / measureText(this.hintT, { size: 27 })), align: 'center', color: '#fff', outline: C.ink, outlineWidth: 6, alpha: this.hintA });
    this.ask(c, W); this.alerts(c, W);
    if (this.toast) big(this.toast.text, W / 2, 250, { size: this.toast.size ?? 38, align: 'center', color: this.toast.color ?? C.teal, alpha: Math.min(1, this.toast.t / 20) });
    if (this.over) { c.fillStyle = 'rgba(4,2,10,.78)'; c.fillRect(0, 0, W, 720); big('Game over', W / 2, 280, { size: 96, align: 'center', color: C.red }); this.over.draw(c); }
    if (this.results) this.drawResults(c, W);
    if (this.options) this.options.draw(c); else if (this.paused) { c.fillStyle = 'rgba(6,5,16,.62)'; c.fillRect(0, 0, W, 720); big('Paused', W / 2, 210, { size: 80, align: 'center', color: C.blue }); this.paused.draw(c); }
  }
  /** Short how-to lines over the first stretch, worded for whatever controls are in use. */
  hint() {
    const { x, y } = this.w.player, P = a => promptFor(this.game, a); if (!this.game.settings.hints || this.w.boss || this.w.player.dead) return null;
    for (const [a, b, s, c = -1e9, d = 1e9] of this.def.hints ?? []) if (x > a && x < b && y > c && y < d) return s(P); return null;
  }
  /** Where the tram's next wave comes from: a red marker at the edge of the picture, at the height it will fly. */
  alerts(c, W) { const tr = this.w.solids.find(o => o.type === 'tram'); if (!tr?.due.length || this.results) return; const k = 720 / 224; for (const q of tr.due) for (const up of new Set(q.y)) { const x = q.dir > 0 ? W - 46 : 46, y = (tr.y - up - this.w.cam.y) * k, on = Math.floor(q.t / 6) % 2; c.save(); c.translate(x, y); c.scale(q.dir * (on ? 1.15 : 1), on ? 1.15 : 1); c.beginPath(); c.moveTo(26, 0); c.lineTo(-20, -28); c.lineTo(-20, 28); c.closePath(); c.fillStyle = on ? '#ff3048' : '#ffda24'; c.strokeStyle = C.ink; c.lineWidth = 7; c.stroke(); c.fill(); c.restore(); drawText(c, '!', x - q.dir * 6, y + 13, { size: 36, align: 'center', color: C.ink, weight: 3 }); } }
  /** He stands before a red lock and does not get on: says what to press, with the key or button of whatever is in his hands. */
  ask(c, W) {
    const w = this.w, q = !this.paused && !this.results && !w.player.dead && this.game.settings.hints ? w.ask : null; if (q) this.askQ = q.how; this.askA = Math.max(0, Math.min(1, (this.askA || 0) + (q ? 0.07 : -0.09))); if (!this.askA || !this.askQ) return;
    const [line, parts] = ASK[this.askQ](a => promptFor(this.game, a)), size = 38, key = i => i % 2 === 1, pad = 20, gap = 16, ws = parts.map((s, i) => measureText(s, { size }) + (key(i) ? pad * 2 : 0)), all = ws.reduce((a, b) => a + b, 0) + gap * (parts.length - 1), pw = Math.max(all, measureText(line, { size: 28 })) + 90, y = 168, beat = 1 + 0.05 * Math.sin(this.t * 0.16);
    c.save(); c.globalAlpha = this.askA; panel(c, W / 2 - pw / 2, y, pw, 132, 'rgba(10,18,52,.88)', '#ff5a6e'); drawText(c, line, W / 2, y + 42, { size: 28, align: 'center', color: '#fff', outline: C.ink, outlineWidth: 6 }); let x = W / 2 - all / 2;
    parts.forEach((s, i) => { if (key(i)) { const h = 54 * beat, kw = ws[i] * beat, cx = x + ws[i] / 2, cy = y + 88; c.beginPath(); c.roundRect(cx - kw / 2, cy - h / 2 + 5, kw, h, 11); c.fillStyle = '#7a1c34'; c.fill(); c.beginPath(); c.roundRect(cx - kw / 2, cy - h / 2, kw, h, 11); c.fillStyle = '#fff'; c.fill(); drawText(c, s, cx, cy + size * 0.35, { size, align: 'center', color: '#c81e3c', weight: 2 }); } else drawText(c, s, x, y + 88 + size * 0.35, { size, color: C.yellow, outline: C.ink, outlineWidth: 7 }); x += ws[i] + gap; }); c.restore();
  }
  drawResults(c, W) {
    const r = this.results, k = Math.min(1, r.t / 20); c.fillStyle = `rgba(6,5,16,${0.66 * k})`; c.fillRect(0, 0, W, 720); const big = (s, x, y, o) => drawText(c, s, x, y, { outline: C.ink, outlineWidth: 9, weight: 3, ...o });
    big('Level clear', W / 2, 170, { size: 88, align: 'center', color: C.yellow, alpha: k }); r.rows.forEach(([a, b, n], i) => { if (r.t < 30 + i * 25) return; const y = 280 + i * 62; big(a, W / 2 - 330, y, { size: 38, color: C.text }); big(b, W / 2 + 40, y, { size: 34, align: 'center', color: C.dim }); big(String(n), W / 2 + 330, y, { size: 38, align: 'right', color: C.blue }); });
    if (r.t > 125) { c.fillStyle = C.blue; c.fillRect(W / 2 - 330, 434, 660, 4); big('Total', W / 2 - 330, 500, { size: 52, color: C.yellow }); big(String(r.total), W / 2 + 330, 500, { size: 52, align: 'right', color: C.yellow }); if (r.best && r.total > r.best.score) big('New best score', W / 2, 556, { size: 28, align: 'center', color: C.teal }); }
    if (r.t > 150 && r.t % 60 < 42) drawText(c, `${promptFor(this.game, 'confirm')} to go on`, W / 2, 640, { size: 28, align: 'center', color: C.text, outline: C.ink });
  }
}
