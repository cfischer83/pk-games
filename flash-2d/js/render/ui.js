// Menu building blocks: a list that works the same with keys, a pad, a mouse or a finger.
import { FIXED_KEYS } from '../core/save.js';
import { isNintendo } from '../core/switchpad.js';
import { drawText, measureText } from './lettering.js';
export { drawText, measureText };
export const C = { ink: '#0b0a16', panel: 'rgba(12,10,26,.82)', text: '#f3ecff', dim: '#a79bc4', blue: '#7fd4f7', yellow: '#ffd93d', red: '#ff5a4d', teal: '#4fe0c8' };

const KEY = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'SPACE', ShiftLeft: 'L SHIFT', ShiftRight: 'R SHIFT', ControlLeft: 'L CTRL', ControlRight: 'R CTRL', AltLeft: 'L ALT', AltRight: 'R ALT', MetaLeft: 'L CMD', MetaRight: 'R CMD', Escape: 'ESC', Enter: 'ENTER', Backspace: 'BACKSPACE', Tab: 'TAB', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", Minus: '-', Equal: '+' };
export const keyName = c => KEY[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'NUM ').toUpperCase();
const XB = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'LS', 'RS'], PS = ['CROSS', 'CIRCLE', 'SQUARE', 'TRIANGLE', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPTIONS', 'L3', 'R3'], NS = ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '-', '+', 'LS', 'RS'];
export const padName = (i, id = '') => (/054c|dual(shock|sense)|playstation/i.test(id) ? PS : isNintendo(id) ? NS : XB)[i] ?? 'BUTTON ' + i;
/** What to press for an action, on whatever is being used right now. */
export function promptFor(game, action) {
  const { device, padName: id } = game.input, s = game.settings;
  if (device === 'touch' && game.input.flight && { jump: 1, shoot: 1, homing: 1 }[action]) return action === 'homing' ? 'ROLL' : 'FIRE';
  if (device === 'touch') return { jump: 'JUMP', homing: 'DASH', shoot: 'LASER', down: 'STICK ↓', pause: 'PAUSE', confirm: 'TAP' }[action] ?? action.toUpperCase();
  if (device === 'gamepad') return action === 'down' ? '↓' : action === 'confirm' || action === 'back' ? padName((action === 'back') !== isNintendo(id) ? 1 : 0, id) : (s.pad[action] || []).slice(0, 1).map(b => padName(b, id)).join('');
  return keyName(FIXED_KEYS[action]?.[0] ?? s.keys[action]?.[0] ?? '?');
}

export function panel(c, x, y, w, h, fill = C.panel, line = null) { c.save(); c.beginPath(); c.moveTo(x + 14, y); c.lineTo(x + w, y); c.lineTo(x + w - 14, y + h); c.lineTo(x, y + h); c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = 3; c.stroke(); } c.restore(); }

/** A list that is too long for the screen scrolls: it follows the chosen line, and takes the mouse wheel, a finger that drags it, or a click on its arrows.
 *  items: { label, ok, value: () => text, left, right, slider: () => 0..1, set: v => {}, dim, note } */
export class List {
  constructor(game, items, { x = 640, y = 260, step = 56, size = 34, width = 560, align = 'center', sel = 0, onBack = null } = {}) { Object.assign(this, { game, items, x, y, step, size, width, align, sel, onBack, t: 0, top: 0, pos: 0, turned: 0 }); const room = 700 - y - (items.some(m => m.note) ? step * 0.95 : 0); this.fit = Math.min(items.length, Math.max(3, Math.floor(room / step) + 1)); if (this.items[sel]?.dim) this.move(1); this.show(); this.pos = this.top; }
  get long() { return this.fit < this.items.length; }
  scroll(n) { const was = this.top; this.top = Math.max(0, Math.min(this.items.length - this.fit, this.top + n)); return this.top !== was; }
  /** Scrolls just far enough to see the chosen line. */
  show() { if (this.sel < this.top) this.scroll(this.sel - this.top); else if (this.sel >= this.top + this.fit) this.scroll(this.sel - this.top - this.fit + 1); }
  move(d) { const n = this.items.length; for (let k = 0; k < n; k++) { this.sel = (this.sel + d + n) % n; if (!this.items[this.sel].dim) break; } this.show(); this.game.audio.sfx('menu_move'); }
  row(i) { return this.y + (i - this.pos) * this.step; }
  /** Wheel, dragging finger, arrows. True if this press was for scrolling and not for a line. */
  drag(p) {
    if (!this.long) return false; const touch = this.game.input.device === 'touch', end = this.y + (this.fit - 1) * this.step, inside = p.y > this.y - this.step * 0.8 && p.y < end + this.step * 0.4; this.turned += p.wheel; while (Math.abs(this.turned) >= 45) { const d = Math.sign(this.turned); this.turned -= d * 45; this.scroll(d); } if (!p.wheel) this.turned *= 0.9;
    if (p.clicked && Math.abs(p.x - this.barX) < 34) { if (p.y < this.y + this.step * 0.3) { this.scroll(-1); return true; } if (p.y > end - this.step * 0.9) { this.scroll(1); return true; } return inside; }
    if (touch && p.clicked && inside) { this.held = { y: p.y, top: this.top, went: 0 }; } if (this.held && touch) { const h = this.held, d = p.y - h.y; h.went = Math.max(h.went, Math.abs(d)); if (h.went > 16) { this.top = h.top; this.scroll(Math.round(-d / this.step)); } if (p.released) { this.held = null; this.tapped = h.went <= 16; } else if (!p.down) this.held = null; return true; } return false;
  }
  get barX() { return this.x + this.width / 2 + 34; }
  update() {
    this.t++; const { input, audio } = this.game, p = input.pointer, it = () => this.items[this.sel];
    if (input.nav('down')) this.move(1); if (input.nav('up')) this.move(-1);
    this.tapped = false; const busy = this.drag(p), press = this.tapped || p.clicked && !busy; this.pos += (this.top - this.pos) * 0.35; if (Math.abs(this.top - this.pos) < 0.01) this.pos = this.top;
    const over = this.items.findIndex((_, i) => i >= this.top && i < this.top + this.fit && Math.abs(p.x - this.x) < this.width / 2 + 20 && p.y > this.row(i) - this.step * 0.68 && p.y < this.row(i) + this.step * 0.32);
    if ((p.moved && !this.held || press) && over >= 0 && !this.items[over].dim && over !== this.sel) { this.sel = over; audio.sfx('menu_move'); }
    const cur = it();
    if (cur?.slider && p.down && over === this.sel) { const a = this.x + 20, b = this.x + this.width / 2 - 70; if (p.x > a - 20) { cur.set(Math.max(0, Math.min(1, (p.x - a) / (b - a)))); return; } }
    // Sliders move while a key is held; switches change once per press
    const side = d => cur?.slider ? input.nav(d) : input.pressed(d);
    if (side('left') && (cur.left || cur.slider)) { cur.slider ? cur.set(Math.max(0, cur.slider() - 0.05)) : cur.left(); audio.sfx('menu_move'); }
    else if (side('right') && (cur.right || cur.slider)) { cur.slider ? cur.set(Math.min(1, cur.slider() + 0.05)) : cur.right(); audio.sfx('menu_move'); }
    else if (input.pressed('confirm') || (press && over === this.sel && over >= 0)) { const f = cur.ok || cur.right; if (f && !cur.dim) { audio.sfx('menu_ok'); f(); } }
    else if (input.pressed('back') && this.onBack) { audio.sfx('menu_back'); this.onBack(); }
  }
  draw(c) {
    const end = this.y + (this.fit - 1) * this.step; if (this.long) { c.save(); c.beginPath(); c.rect(this.x - this.width / 2 - 40, this.y - this.step * 0.8, this.width + 62, this.fit * this.step + this.step * 0.1); c.clip(); }
    this.items.forEach((m, i) => {
      if (i < this.pos - 1 || i > this.pos + this.fit) return; const y = this.row(i), on = i === this.sel && !m.dim, col = m.dim ? '#5d5575' : on ? C.yellow : C.text, L = this.x - this.width / 2, R = this.x + this.width / 2;
      if (on) panel(c, L - 16, y - this.step * 0.72, this.width + 32, this.step * 0.96, 'rgba(38,66,120,.78)', 'rgba(127,212,247,.9)');
      const split = m.value || m.slider; const o = { size: this.size, color: col, outline: C.ink, outlineWidth: 6 };
      if (!split) { drawText(c, m.label, this.align === 'center' ? this.x : L + 8, y, { ...o, align: this.align, weight: 2 }); return; }
      drawText(c, m.label, L + 8, y, { ...o, weight: 2 });
      if (m.slider) { const a = this.x + 20, b = R - 70, v = m.slider(); c.fillStyle = C.ink; c.fillRect(a - 3, y - 18, b - a + 6, 14); c.fillStyle = '#3a3558'; c.fillRect(a, y - 15, b - a, 8); c.fillStyle = on ? C.yellow : C.blue; c.fillRect(a, y - 15, (b - a) * v, 8); c.beginPath(); c.arc(a + (b - a) * v, y - 11, 11, 0, 7); c.fill(); drawText(c, String(Math.round(v * 100)), R - 4, y, { ...o, align: 'right', size: this.size * 0.8 }); }
      else { let v = m.value(); if (m.fixed) { drawText(c, m.fixed, this.x + 40, y, { ...o, size: this.size * 0.9, align: 'center', color: '#6f6790' }); } if (m.left && on) v = '← ' + v + ' →'; let s = this.size * 0.9; const w = measureText(v, { size: s }), room = this.width - measureText(m.label, { size: this.size, weight: 2 }) - 40; if (w > room) s *= room / w; drawText(c, v, R - 8, y, { ...o, size: s, align: 'right', color: on ? C.yellow : C.blue }); }
    });
    if (this.long) { c.restore(); this.bar(c, end); }
    const n = this.items[this.sel]?.note; if (n) drawText(c, typeof n === 'function' ? n() : n, this.x, end + this.step * 0.95, { size: 21, color: this.noteColor ?? C.dim, align: 'center', outline: C.ink, outlineWidth: 4 });
  }
  /** At the side of a long list: where you are in it, and an arrow for each way there is more. */
  bar(c, end) {
    const x = this.barX, a = this.y - this.step * 0.42, b = end, h = b - a - 44, k = this.fit / this.items.length, at = a + 22 + h * (1 - k) * this.pos / (this.items.length - this.fit), beat = Math.sin(this.t * 0.1) * 2; c.save(); c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = C.ink;
    for (const [y, d, on] of [[a, -1, this.top > 0], [b, 1, this.top < this.items.length - this.fit]]) { c.globalAlpha = on ? 1 : 0.28; c.fillStyle = on ? C.yellow : C.text; const z = y + (on ? d * beat : 0); c.beginPath(); c.moveTo(x - 12, z - d * 7); c.lineTo(x + 12, z - d * 7); c.lineTo(x, z + d * 8); c.closePath(); c.stroke(); c.fill(); }
    c.globalAlpha = 1; c.fillStyle = C.ink; c.beginPath(); c.roundRect(x - 6, a + 19, 12, h + 6, 6); c.fill(); c.fillStyle = C.blue; c.beginPath(); c.roundRect(x - 4, at, 8, h * k, 4); c.fill(); c.restore();
  }
}
