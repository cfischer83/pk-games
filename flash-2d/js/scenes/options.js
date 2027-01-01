// Options pages, used from the main menu and from pause. They run inside whichever scene opened them.
import { FIXED_KEYS, isReserved } from '../core/save.js';
import { C, List, drawText, keyName, padName } from '../render/ui.js';

const ACTION = { left: 'Move left', right: 'Move right', up: 'Look up', down: 'Duck, roll, spin', jump: 'Jump', homing: 'Homing dash', shoot: 'Laser', pause: 'Pause' };
const cycle = (list, v, d) => list[(list.indexOf(v) + d + list.length) % list.length];

export class Options {
  constructor(game, onClose) { this.game = game; this.onClose = onClose; this.waiting = null; this.open('main'); }
  open(page, sel = 0) {
    const g = this.game, s = g.settings, W = g.view.uiW / 2, save = () => { g.save.write(); g.audio.applyVolume(); }, back = () => this.open('main', this.last ?? 0);
    const toggle = (label, k, after, note) => { const f = () => { s[k] = !s[k]; save(); after?.(); }; return { label, value: () => s[k] ? 'On' : 'Off', left: f, right: f, note }; };
    const choice = (label, k, list, names, note) => ({ label, value: () => names[list.indexOf(s[k])], left: () => { s[k] = cycle(list, s[k], -1); save(); }, right: () => { s[k] = cycle(list, s[k], 1); save(); }, note });
    const to = (label, p) => ({ label, ok: () => { this.last = this.list.sel; this.open(p); } });
    this.page = page; let items, o = { x: W, y: 268, onBack: back, sel };
    if (page === 'main') { this.title = 'Options'; items = [to('Sound', 'sound'), to('Picture', 'video'), to('Game', 'game'), to('Keyboard', 'keys'), to('Controller', 'pad'), to('Touch controls', 'touch'), { label: 'Back', ok: () => this.onClose() }]; o.onBack = this.onClose; }
    else if (page === 'sound') { this.title = 'Sound'; items = [{ label: 'Music', slider: () => s.music, set: v => { s.music = v; save(); } }, { label: 'Effects', slider: () => s.sfx, set: v => { s.sfx = v; save(); if (g.frame % 6 === 0) g.audio.sfx('bolt', { gap: 0.18 }); } }, { label: 'Back', ok: back }]; o.width = 680; }
    else if (page === 'video') {
      this.title = 'Picture'; const full = () => g.setFullscreen(!g.full);
      items = [{ label: 'Full screen', value: () => g.full ? 'On' : 'Off', left: full, right: full, note: 'Also under View in the menu bar' }, toggle('Whole pixels only', 'pixelPerfect', () => g.view.resize(), 'Sharper picture, with a border around it'), toggle('Screen shake', 'shake'), toggle('Bright flashes', 'flashes', null, 'Turn off to remove full-screen flashes'), { label: 'Back', ok: back }]; o.width = 680;
    } else if (page === 'game') { this.title = 'Game'; items = [choice('Difficulty', 'difficulty', ['easy', 'normal', 'hard'], ['Easy', 'Normal', 'Hard'], () => ({ easy: 'Start with 3 bolts. Slower shots and longer openings.', normal: 'Start with 2 bolts.', hard: 'Start with 1 bolt. Faster shots and a tougher wizard.' })[s.difficulty]), toggle('Controller rumble', 'rumble'), { ...toggle('Flying', 'flyBack', null, 'Level 6, keyboard and controller. On a touch screen he follows your thumb'), value: () => s.flyBack ? 'Down climbs' : 'Up climbs' }, toggle('How-to hints', 'hints', null, 'Short reminders of the controls at the start of level 1'), { label: 'Back', ok: back }]; o.width = 680; }
    else if (page === 'keys') {
      this.title = 'Keyboard'; items = Object.keys(ACTION).map(a => ({ label: ACTION[a], value: () => this.waiting === a ? (this.refused || 'Press a key') : s.keys[a].map(keyName).join('  or  '), fixed: FIXED_KEYS[a]?.map(keyName).join(' ') ?? null, ok: () => this.listen('key', a) }));
      items.push({ label: 'Reset to defaults', ok: () => { g.save.resetControls(); } }, { label: 'Back', ok: back }); Object.assign(o, { y: 222, step: 45, size: 27, width: 760 }); this.sub = () => "The arrow keys, Enter and Esc always work and can't be changed";
    } else if (page === 'pad') {
      this.title = 'Controller'; const id = () => g.input.padName; items = ['jump', 'shoot', 'homing', 'pause'].map(a => ({ label: ACTION[a], value: () => this.waiting === a ? 'Press a button' : s.pad[a].map(b => padName(b, id())).join('  or  '), ok: () => this.listen('pad', a) }));
      items.push({ label: 'Reset to defaults', ok: () => g.save.resetControls() }, { label: 'Back', ok: back }); o.width = 760; this.sub = () => g.input.pad ? 'Move with the left stick or the d-pad' : 'No controller found. Connect one and press any button on it.';
    } else if (page === 'touch') { this.title = 'Touch controls'; items = [choice('Show', 'touchControls', ['auto', 'on', 'off'], ['Automatic', 'Always', 'Never']), { label: 'Size', slider: () => (s.touchSize - 0.7) / 0.7, set: v => { s.touchSize = 0.7 + v * 0.7; save(); } }, { label: 'Opacity', slider: () => (s.touchAlpha - 0.2) / 0.8, set: v => { s.touchAlpha = 0.2 + v * 0.8; save(); } }, { label: 'Back', ok: back }]; o.width = 680; }
    if (page !== 'pad' && page !== 'keys') this.sub = null;
    this.list = new List(g, items, o);
  }
  /** Wait for a key or button and make it the control for this action, taking it away from any other. */
  listen(kind, a) {
    const g = this.game, s = g.settings, map = kind === 'key' ? s.keys : s.pad; this.waiting = a; this.since = g.frame;
    this.refused = null; g.input.capture = (k, code) => {
      if (kind === 'key' && k === 'key' && isReserved(code) && code !== 'Escape') { this.refused = keyName(code) + ' is reserved'; g.audio.sfx('menu_back'); this.listenAgain(kind, a); return; }
      this.waiting = null; this.block = 8; if (k !== kind || code === 'Escape') { g.audio.sfx('menu_back'); return; }
      for (const o in map) if (o !== a && map[o].includes(code)) { const rest = map[o].filter(c => c !== code); map[o] = rest.length ? rest : [map[a][0]]; } map[a] = [code]; g.save.write(); g.audio.sfx('menu_ok');
    };
  }
  listenAgain(kind, a) { const r = this.refused; this.listen(kind, a); this.refused = r; }
  step() { if (this.block > 0) { this.block--; return; } if (this.waiting) { if (this.game.frame - this.since > 420) { this.game.input.capture = null; this.waiting = null; } return; } this.list.x = this.game.view.uiW / 2; this.list.update(); }
  draw(c) { const w = this.game.view.uiW; c.fillStyle = 'rgba(6,5,16,.66)'; c.fillRect(0, 0, w, 720); drawText(c, this.title, w / 2, 124, { size: 64, align: 'center', color: C.blue, outline: C.ink, outlineWidth: 10, weight: 3 }); if (this.sub) drawText(c, this.sub(), w / 2, 180, { size: 23, align: 'center', color: C.dim, outline: C.ink, outlineWidth: 4 }); this.list.draw(c); }
}
