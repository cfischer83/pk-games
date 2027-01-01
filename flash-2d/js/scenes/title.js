// Title screen and main menu, over the slowly passing ruins. Once level 4 has been finished the city stands behind it whole.
import { LEVELS } from '../levels/index.js';
import { Backdrop } from '../render/background.js';
import { Fx } from '../render/fx.js';
import { Film } from '../render/film.js';
import { DIR, RUIN, SKY, WHOLE, ruins, whole, loadEnv, bigEnough } from '../render/paintings.js';
import { C, List, drawText, measureText, promptFor } from '../render/ui.js';
import { Options } from './options.js';
import { SCENES } from './index.js';

const PUT_RIGHT = 'the-way-out';      // the level that has to be finished for that

export class TitleScene {
  /** fine: show the whole city whatever has been finished (dev mode). */
  constructor(game, { menu = false, fine = false } = {}) { this.game = game; this.fine = fine || !!game.save.progress.best[PUT_RIGHT]; this.t = 0; this.menuOpen = menu; this.smooth = true; this.lead = 0; }
  async load() { const a = this.a = this.game.assets; await a.loadSprites(); this.back = new Backdrop(this.fine ? 'cosmic-city' : 'cosmic-city-attacked'); await this.back.load(a); [this.logo, this.sub, this.hero] = await Promise.all(['img/ui/logo.png', 'img/ui/logo_sub.png', DIR + 'flash_hero.webp'].map(n => a.image(n))); this.fx = new Fx(a);
    const f = this.film = new Film(this.game.view.film); if (!f.ok) return; f.max = bigEnough(); f.warm(); await loadEnv(f); const want = [...(this.fine ? WHOLE : [...RUIN, ...SKY]), 'flash_hero'].map(n => f.load(n, DIR + n + '.webp', { repeat: n.startsWith('map_') })); let all = false; Promise.all(want).then(() => { all = true; }); const t0 = performance.now(); while (!all && performance.now() - t0 < 12000) { f.pump(8); await new Promise(r => setTimeout(r, 4)); } }
  enter() { this.game.view.film.hidden = !this.film?.ok; this.game.audio.music('menu', { fade: 1.5 }); if (this.menuOpen) this.main(); }
  exit() { this.gone = true; this.game.view.film.hidden = true; this.film?.destroy?.(); }
  main(sel = 0) {
    const g = this.game, items = [{ label: 'Start game', ok: () => g.go(() => SCENES.newGame(g)) }, { label: 'Level select', ok: () => this.levels() }, { label: 'Watch the story', ok: () => g.go(() => SCENES.storyOnly(g)) }, { label: 'How to play', ok: () => { this.help = true; } }, { label: 'Options', ok: () => { this.options = new Options(g, () => { this.options = null; this.main(4); }); } }];
    if (window.desktop) items.push({ label: 'Quit', ok: () => window.desktop.quit() }); this.mode = 'main'; this.list = new List(g, items, { x: this.menuX(), y: 372, step: 54, size: 34, width: 420, sel, onBack: () => { this.menuOpen = false; } }); this.menuOpen = true;
  }
  levels() {
    const g = this.game, pr = g.save.progress, f = v => { const s = Math.floor(v / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    this.mode = 'levels'; this.list = new List(g, [...LEVELS.map((L, i) => { const open = i <= pr.unlocked, b = pr.best[L.id]; return { label: open ? `${L.number}. ${L.name}` : `${L.number}. Locked`, dim: !open, ok: () => g.go(() => SCENES.level(g, i)), note: b ? `Best score ${b.score}   Best time ${f(b.time)}` : 'Not finished yet' }; }), { label: 'Back', ok: () => this.main(1) }], { x: this.menuX(), y: 348, step: 54, size: 32, width: 560, onBack: () => this.main(1) }); if (this.fine) this.list.noteColor = '#fff';
  }
  menuX() { return Math.max(300, this.game.view.uiW * 0.29); }
  step() {
    this.t++; const i = this.game.input; if (this.fx) this.fx.step(); if (this.options) { this.options.step(); return; }
    if (this.help) { if (i.pressed('back') || i.pressed('confirm') || i.pointer.clicked) { this.help = false; this.game.audio.sfx('menu_back'); } return; }
    if (this.menuOpen && this.list) { this.list.x = this.menuX(); this.list.update(); } else if (i.anyPressed && this.t > 20) { this.game.audio.sfx('menu_ok'); this.main(); }
  }
  draw(view) {
    const t = this.t / 60, g = view.px, W = view.w; if (!this.film?.ok) { this.back?.draw(g, W, this.t * 0.9, 250 + Math.sin(t * 0.12) * 110, 0.25, t); if (!this.fine) this.fx?.drawAsh(g, { x: this.t * 0.6, y: 0 }, W, t); }
    const c = view.beginUI(), U = view.uiW; if (!this.film?.ok) { const grad = c.createLinearGradient(0, 0, U * 0.75, 0); grad.addColorStop(0, 'rgba(8,6,22,.72)'); grad.addColorStop(1, 'rgba(8,6,22,0)'); c.fillStyle = grad; c.fillRect(0, 0, U, 720); }
    const cover = this.options || this.help;
    if (this.film?.ok) this.paint(view, cover); else if (this.hero && !cover) this.stand(c, U, t);
    if (cover) { /* the page below gets the whole screen */ } else if (this.logo) { const open = this.menuOpen, x = this.menuX(), w = open ? 500 : Math.min(640, (x - 24) * 2), h = this.logo.height * w / this.logo.width, y = open ? 40 : 130; c.drawImage(this.logo, x - w / 2, y, w, h); if (this.sub) { const sw = w * 0.78, sh = this.sub.height * sw / this.sub.width; c.drawImage(this.sub, x - sw / 2, y + h - 6, sw, sh); } } else drawText(c, 'FLASH THE RACCOON', this.menuX(), 200, { size: 60, align: 'center', color: C.blue, outline: C.yellow, outlineWidth: 12, weight: 3 });
    if (this.options) { this.options.draw(c); return; } if (this.help) { this.drawHelp(c, U); return; }
    if (this.menuOpen) this.list?.draw(c); else if (this.t % 70 < 48) drawText(c, this.game.input.device === 'touch' ? 'Tap to start' : 'Press any button', this.menuX(), 590, { size: 34, align: 'center', color: '#fff', outline: C.ink, weight: 2 });
  }
  /** Without a graphics chip: the still picture over the game's own backdrop. */
  stand(c, U, t) { const h = Math.min(640, (U - this.menuX() - 290) * this.hero.height / this.hero.width), w = this.hero.width * h / this.hero.height, e = 1 - (1 - Math.min(1, this.t / 40)) ** 3; c.drawImage(this.hero, Math.min(U * 0.75 - w / 2, U - w - 16) + (1 - e) * 400, 380 - h / 2 + Math.sin(t * 1.6) * 5, w, h); }
  /** The painted ruins with The Tower burning, and Flash in front of them. */
  paint(view, cover) {
    const f = this.film, U = view.uiW, cap = Math.min(1, 1440 / view.uiCanvas.height), t = this.t / 60 + this.lead, e = 1 - (1 - Math.min(1, t / 0.7)) ** 3, side = U / 2 - 40; f.t = t + 40; f.pump(1); f.size(U, Math.round(view.uiCanvas.width * cap), Math.round(view.uiCanvas.height * cap)); f.target(0);
    const fine = this.fine; (fine ? whole : ruins)(f, t, { cam: [Math.sin(t * 0.07) * 46, Math.sin(t * 0.05) * 12], z: 1.03, tx: Math.min(490, U / 2 - 130), ty: -150, ts: 0.56 }); const x0 = this.menuX() - U / 2; const dim = fine ? [0.02, 0.12, 0.36] : [0.02, 0.012, 0.05]; f.draw('flat', x0, 0, 900, 1100, { a: [...dim, 0], b: [...dim, fine ? 0.62 : 0.86], shape: 2, alpha: 1 });
    if (cover) f.fill([...dim, 0.6]); else if (f.has('flash_hero')) { const T = f.tex.get('flash_hero'), left = this.menuX() + 235 - U / 2, room = U / 2 - left + 40, s = Math.min(690 / T.h, room / T.w), x = left + room / 2; f.glow(x, 60, 470, fine ? [1, 0.95, 0.75] : [1, 0.36, 0.1], (fine ? 0.22 : 0.3) * e); f.img('flash_hero', x + (1 - e) * 420, 22 + Math.sin(t * 1.1) * 5, { s }); if (!fine) f.embers({ n: 0.5, scale: 2.4, drift: 90, a: 0.5 }); }
    f.finish({ vign: fine ? 0.3 : 0.6, fade: Math.min(1, t * 2.5) });
  }
  drawHelp(c, U) {
    c.fillStyle = 'rgba(6,5,16,.84)'; c.fillRect(0, 0, U, 720); const P = a => promptFor(this.game, a), x = U / 2, touch = this.game.input.device === 'touch', pad = this.game.input.device === 'gamepad'; drawText(c, 'How to play', x, 104, { size: 60, align: 'center', color: C.blue, outline: C.ink, outlineWidth: 10, weight: 3 });
    const fit = (s, X, y, size, max, o) => { const w = measureText(s, { size }); drawText(c, s, X, y, { size: w > max ? size * max / w : size, ...o }); };
    const rows = [['Move', touch ? 'STICK' : pad ? 'LEFT STICK' : 'ARROWS or WASD', 'Hold a direction to build up speed'], ['Jump', P('jump'), 'Press again in the air for a double jump'], ['Roll', P('down'), 'While running. Rolling breaks most drones'], ['Spin dash', `${P('down')} + ${P('jump')}`, 'Hold down, tap jump to charge, let go'], ['Homing dash', P('homing'), 'In the air. Hits a drone in range, or goes where you point'], ['Laser', P('shoot'), 'Fires the way Flash is facing'], ['Flying', `${P('jump')},  ${P('homing')}`, 'Level 6. Hold the first to fire. The second rolls']];
    rows.forEach(([a, k, d], i) => { const y = 178 + i * 58; drawText(c, a, x - 500, y, { size: 32, color: C.yellow, weight: 2 }); drawText(c, k, x - 130, y, { size: 26, color: '#fff', align: 'center' }); fit(d, x + 30, y, 23, Math.min(500, U / 2 - 50), { color: C.dim }); });
    drawText(c, 'Bolts protect you. With none left, a hit costs a life.', x, 588, { size: 26, align: 'center', color: C.teal }); drawText(c, 'Shields stop a spin. Go over them. Leave a mine alone while it sparks.', x, 628, { size: 26, align: 'center', color: C.teal }); drawText(c, `${P('confirm')} to go back`, x, 686, { size: 24, align: 'center', color: C.text });
  }
}
