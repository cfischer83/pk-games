// Settings and progress, kept in localStorage.
const KEY = 'flash-the-raccoon';
// These always work and cannot be changed or given to anything else, so the menus can never be locked out.
export const FIXED_KEYS = { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], pause: ['Escape'], confirm: ['Enter', 'NumpadEnter'], back: ['Escape', 'Backspace'] };
export const isReserved = code => Object.values(FIXED_KEYS).flat().includes(code) || /^(Tab|CapsLock|Meta|OS|Context|Fn|F\d+$|Escape)/.test(code);
// The keys that can be changed under Options
export const DEFAULT_KEYS = { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], jump: ['Space'], homing: ['ShiftLeft', 'ShiftRight'], shoot: ['KeyV'], pause: ['KeyP'] };
// Standard Gamepad button numbers
export const DEFAULT_PAD = { jump: [0], shoot: [2], homing: [1, 5, 7], pause: [9] };
export const DEFAULTS = {
  music: 0.7, sfx: 0.85, shake: true, pixelPerfect: false, difficulty: 'normal', flashes: true, hints: true,
  touchControls: 'auto', touchSize: 1, touchAlpha: 0.55, keys: DEFAULT_KEYS, pad: DEFAULT_PAD, rumble: true, flyBack: true,
};
const clone = o => JSON.parse(JSON.stringify(o));

export class Save {
  constructor() {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* first run, or storage is off */ }
    this.settings = { ...clone(DEFAULTS), ...d.settings };
    this.settings.keys = clone(DEFAULT_KEYS);
    for (const a in DEFAULT_KEYS) { const mine = (d.settings?.keys?.[a] || []).filter(c => !isReserved(c)); if (mine.length) this.settings.keys[a] = mine; }   // also cleans up older saves
    this.settings.pad = { ...clone(DEFAULT_PAD), ...d.settings?.pad };
    this.progress = { unlocked: 0, seenStory: false, best: {}, ...d.progress };
  }
  /** Dev mode: every level is open, and what is played now leaves the real progress alone. */
  sandbox() { this.kept = this.progress; this.progress = { ...clone(this.progress), unlocked: 99, seenStory: true }; }
  write() { try { localStorage.setItem(KEY, JSON.stringify({ settings: this.settings, progress: this.kept ?? this.progress })); } catch { /* private mode */ } }
  resetControls() { this.settings.keys = clone(DEFAULT_KEYS); this.settings.pad = clone(DEFAULT_PAD); this.write(); }
  finishLevel(index, id, time, score) {
    const b = this.progress.best[id] || {};
    this.progress.best[id] = { time: Math.min(b.time ?? Infinity, time), score: Math.max(b.score ?? 0, score) };
    this.progress.unlocked = Math.max(this.progress.unlocked, index + 1);
    this.write();
  }
}
