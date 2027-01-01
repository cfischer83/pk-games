// Keyboard, gamepad and touch, merged into one set of actions sampled once per game step.
import { FIXED_KEYS } from './save.js';
import { SwitchPad, isNintendo } from './switchpad.js';
export const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'homing', 'shoot', 'pause', 'confirm', 'back'];
const MENU_KEYS = { confirm: ['Space'] };
const PREVENT = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab', 'Backspace']);

export class Input {
  constructor(settings, view) {
    this.settings = settings; this.view = view;
    this.keys = new Set(); this.taps = new Set();
    this.touchHeld = new Set(); this.touchTaps = new Set(); this.stick = { x: 0, y: 0 };
    this.held = {}; this.prev = {}; this.repeat = {}; this.axis = { x: 0, y: 0 };      // axis: steering for the flight, -1 to 1, up is plus
    this.capture = null;              // set by the rebind screen: receives the next key or pad button
    this.pointer = { x: 0, y: 0, moved: false, clicked: false, down: false, released: false, wheel: 0 };      // wheel: how far it was turned this step, in screen units
    this.device = 'keyboard'; this.padName = ''; this.pad = null; this.padPrev = [];
    this.anyPressed = false; this._any = false; this.lastDown = {}; this.still = new Set();
    addEventListener('keydown', e => {
      if (PREVENT.has(e.code)) e.preventDefault();
      const gap = e.timeStamp - (this.lastDown[e.code] ?? -1e9); this.lastDown[e.code] = e.timeStamp; if (e.repeat) return;
      if (this.still.has(e.code)) { if (gap < 450) return; this.still.delete(e.code); }      // held since before the window changed: still the same press
      this.device = 'keyboard'; this._any = true;
      if (this.capture) { const c = this.capture; this.capture = null; e.preventDefault(); c('key', e.code); return; }
      this.keys.add(e.code); this.taps.add(e.code);
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); this.still.delete(e.code); });
    addEventListener('blur', () => { this.release(); this.onBlur?.(); });
    for (const [t, e] of [[window, 'focus'], [document, 'visibilitychange'], [document, 'fullscreenchange']]) t.addEventListener(e, () => this.release());
    const at = e => Object.assign(this.pointer, view.toUI(e.clientX, e.clientY));
    let sx, sy; addEventListener('pointermove', e => { at(e); if (sx !== undefined && (e.screenX !== sx || e.screenY !== sy)) this.pointer.moved = true; sx = e.screenX; sy = e.screenY; });   // not when the window moved under a resting mouse
    addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') { this.device = 'touch'; this.sawTouch = true; }
      if (e.target.closest?.('#touch button, #stick') && !document.getElementById('touch').hidden) return;
      at(e); this.pointer.clicked = true; this.pointer.down = true; this._any = true;
    });
    addEventListener('pointerup', () => { this.pointer.down = false; this.pointer.released = true; });
    addEventListener('wheel', e => { this.pointer.wheel += e.deltaMode ? e.deltaY * 40 : e.deltaY; }, { passive: true });
    addEventListener('pointercancel', () => { this.pointer.down = false; });
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('gamepadconnected', e => { this.padName = e.gamepad.id; });
    this.switchPad = new SwitchPad();
    this.setupTouch();
  }
  /** Forget everything that is held. The system can swallow a key's release (full screen, switching apps). */
  release() { for (const k of this.keys) this.still.add(k); this.keys.clear(); this.taps.clear(); this.touchHeld.clear(); this.stick.x = this.stick.y = 0; this.pointer.down = false; this.repeat = {}; }
  setupTouch() {
    const root = this.touchRoot = document.getElementById('touch');
    for (const b of root.querySelectorAll('button')) {
      const a = b.dataset.action, off = () => { this.touchHeld.delete(a); b.classList.remove('on'); };
      b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); this.device = 'touch'; this.touchHeld.add(a); this.touchTaps.add(a); b.classList.add('on'); });
      b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
    }
    const zone = document.getElementById('stick'), knob = zone.querySelector('i');
    let id = null, from = null;
    const move = e => {
      if (e.pointerId !== id) return;
      const r = knob.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; if (from) { x *= 1.35; y *= 1.35; }
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      this.stick.x = x; this.stick.y = y;
      knob.style.setProperty('--sx', x * R * .6); knob.style.setProperty('--sy', y * R * .6);
    };
    const end = e => { if (e.pointerId !== id) return; id = null; from = null; knob.style.translate = ''; this.stick.x = this.stick.y = 0; knob.style.setProperty('--sx', 0); knob.style.setProperty('--sy', 0); };
    zone.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; zone.setPointerCapture(id); this.device = 'touch'; if (this.flight) { const r = knob.getBoundingClientRect(); from = true; knob.style.translate = `${e.clientX - r.left - r.width / 2}px ${e.clientY - r.top - r.height / 2}px`; } move(e); });
    zone.addEventListener('pointermove', move); zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  }
  /** In the flight the touch buttons are Fire and Roll, and the stick starts wherever the thumb comes down. */
  flying(on) { this.flight = on; this.touchRoot.classList.toggle('flight', on); for (const [a, was, now] of [['jump', 'Jump', 'Fire'], ['homing', 'Dash', 'Roll']]) this.touchRoot.querySelector(`[data-action=${a}]`).textContent = on ? now : was; }
  /** Show or hide the on-screen controls (only during play). */
  showTouch(playing) {
    const m = this.settings.touchControls, coarse = matchMedia('(pointer: coarse)').matches;
    this.touchRoot.hidden = !(playing && (m === 'on' || (m === 'auto' && (this.sawTouch || (coarse && !window.desktop)))));
    this.touchRoot.style.setProperty('--touch-size', this.settings.touchSize);
    this.touchRoot.style.setProperty('--touch-alpha', this.settings.touchAlpha);
  }
  pollPad(now) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = this.pad = [...pads].find(p => p && p.connected && p.buttons.length > 3) || this.switchPad.pad;
    if (!pad) return;
    this.padName = pad.id;
    const b = pad.buttons.map(q => q.pressed || q.value > 0.5);
    const fresh = b.findIndex((on, i) => on && !this.padPrev[i]);
    if (fresh >= 0) {
      this.device = 'gamepad'; this._any = true;
      if (this.capture) { const c = this.capture; this.capture = null; this.padPrev = b; c('pad', fresh); return; }
    }
    this.padPrev = b;
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0, dead = 0.38, map = this.settings.pad;
    if (Math.hypot(ax, ay) > dead) this.device = 'gamepad';
    // for flying: how far the stick is pushed, not only which way
    const m = Math.hypot(ax, ay), k = m > 0.14 ? Math.min(1, (m - 0.14) / 0.76) / m : 0, dx = (b[15] ? 1 : 0) - (b[14] ? 1 : 0), dy = (b[12] ? 1 : 0) - (b[13] ? 1 : 0); if (dx || dy) this.axis = { x: dx, y: dy }; else if (k) this.axis = { x: ax * k, y: -ay * k };
    now.left ||= b[14] || ax < -dead; now.right ||= b[15] || ax > dead;
    now.up ||= b[12] || ay < -0.55; now.down ||= b[13] || ay > 0.55;
    for (const a in map) if (map[a].some(i => b[i])) now[a] = true;
    const ok = isNintendo(pad.id) ? 1 : 0; now.confirm ||= !!b[ok]; now.back ||= !!b[1 - ok];      // Nintendo's A, on the right, is the one that means yes
  }
  /** Call once per fixed step. */
  sample() {
    const now = {};
    const km = this.settings.keys, on = c => this.keys.has(c) || this.taps.has(c);
    for (const a in km) now[a] = km[a].some(on);
    for (const a in FIXED_KEYS) now[a] ||= FIXED_KEYS[a].some(on);
    for (const a in MENU_KEYS) now[a] ||= MENU_KEYS[a].some(on);
    const s = this.stick;
    if (s.x < -0.35) now.left = true; if (s.x > 0.35) now.right = true;
    if (s.y < -0.6) now.up = true; if (s.y > 0.55) now.down = true;
    for (const a of this.touchHeld) now[a] = true;
    for (const a of this.touchTaps) now[a] = true;
    this.axis = { x: (now.right ? 1 : 0) - (now.left ? 1 : 0), y: (now.up ? 1 : 0) - (now.down ? 1 : 0) }; if (Math.hypot(s.x, s.y) > 0.12) this.axis = { x: s.x, y: -s.y };
    this.pollPad(now);
    this.taps.clear(); this.touchTaps.clear();
    this.prev = this.held; this.held = now;
    for (const d of ['left', 'right', 'up', 'down']) this.repeat[d] = now[d] ? (this.repeat[d] || 0) + 1 : 0;
    this.anyPressed = this._any; this._any = false;
  }
  endFrame() { this.pointer.clicked = this.pointer.moved = this.pointer.released = false; this.pointer.wheel = 0; }
  is(a) { return !!this.held[a]; }
  pressed(a) { return !!this.held[a] && !this.prev[a]; }
  /** Menu navigation: true on press and then repeating while held. */
  nav(d) { const n = this.repeat[d]; return n === 1 || (n > 22 && (n - 22) % 5 === 0); }
  rumble(strong = 0.5, weak = 0.5, ms = 120) {
    if (this.settings.rumble && this.device === 'gamepad') this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
  }
}
