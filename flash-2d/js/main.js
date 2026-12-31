import { Assets } from './core/assets.js';
import { Audio } from './core/audio.js';
import { Input } from './core/input.js';
import { Save } from './core/save.js';
import { View } from './core/view.js';
import { SCENES } from './scenes/index.js';

const STEP = 1000 / 60;

class Game {
  constructor() {
    this.save = new Save(); this.settings = this.save.settings;
    this.view = new View(this.settings);
    this.input = new Input(this.settings, this.view);
    this.audio = new Audio(this.settings);
    this.assets = new Assets();
    this.scene = null; this.fade = 1; this.fadeDir = 0; this.next = null; this.manual = false; this.frame = 0;
    this.input.onBlur = () => this.scene?.onBlur?.();
  }
  /** Full screen on or off. Does nothing while a change is under way: macOS takes most of a second to animate one. */
  setFullscreen(on) {
    if (this.fsBusy || on === this.full) return; this.fsBusy = setTimeout(() => { this.fsBusy = 0; }, 2500);
    if (window.desktop) window.desktop.setFullscreen(on); else if (on) document.documentElement.requestFullscreen?.().catch(() => { clearTimeout(this.fsBusy); this.fsBusy = 0; }); else document.exitFullscreen?.();
  }
  onFullscreen(on) { this.full = on; clearTimeout(this.fsBusy); this.fsBusy = 0; this.input.release(); }
  /** Change scene with a short fade through black. `make` returns the new scene. */
  go(make, speed = 0.07, color = '#000') { if (this.next) return; this.next = make; this.fadeDir = speed; this.fadeC = color; }
  async swap() {
    const make = this.next; this.busy = true;
    this.scene?.exit?.();
    const s = make(this);
    try { await s.load?.(); } catch (e) { console.error('scene failed to load', e); }
    this.scene = s; this.next = null; s.enter?.();
    this.busy = false; this.fadeDir = -0.06;
  }
  step() {
    this.input.sample();
    if (this.fadeDir > 0) { this.fade = Math.min(1, this.fade + this.fadeDir); if (this.fade >= 1 && this.next && !this.busy) this.swap(); }
    else if (this.fadeDir < 0) { this.fade = Math.max(0, this.fade + this.fadeDir); if (this.fade <= 0) { this.fadeDir = 0; this.fadeC = '#000'; } }
    if (this.scene && !this.next) this.scene.step(1 / 60);
    this.input.endFrame(); this.frame++;
  }
  draw() {
    if (this.scene && !this.busy) this.scene.draw(this.view);   // while busy, the old scene has already let go of its pictures
    if (this.fade > 0) {
      const c = this.view.ui; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = this.fade; c.fillStyle = this.fadeC ?? '#000';
      c.fillRect(0, 0, this.view.uiCanvas.width, this.view.uiCanvas.height); c.restore();
    }
  }
  run() {
    let last = performance.now(), acc = 0;
    const tick = now => {
      requestAnimationFrame(tick);
      if (this.manual) { last = now; return; }
      acc += Math.min(100, now - last); last = now;
      // Displays that run at (about) 60 Hz get exactly one step per frame, so motion never stutters.
      if (Math.abs(acc - STEP) < 2.5) acc = STEP;
      let n = 0;
      while (acc >= STEP - 0.01 && n < 5) { this.step(); acc -= STEP; n++; }
      if (n >= 5) acc = 0;
      const smooth = this.scene?.smooth && !this.next; if (n || smooth) { if (smooth) this.scene.lead = Math.min(1, acc / STEP) / 60; this.draw(); }
    };
    requestAnimationFrame(tick);
  }
}

const q = new URLSearchParams(location.search);
const game = window.game = new Game();
if (q.has('dev')) game.save.sandbox();
await game.audio.load();
document.getElementById('boot').remove();
const first = SCENES[q.get('scene')] || SCENES.start;
game.fadeDir = 1; game.next = g => first(g, q);
if (q.has('manual')) game.manual = true;
game.run();
game.full = window.desktop ? await window.desktop.isFullscreen() : !!document.fullscreenElement;
window.desktop?.onFullscreen(on => game.onFullscreen(on));
if (!window.desktop) document.addEventListener('fullscreenchange', () => game.onFullscreen(!!document.fullscreenElement));
window.gameReady = true;
