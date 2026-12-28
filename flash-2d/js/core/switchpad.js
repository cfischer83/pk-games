// Reads a Nintendo Switch Pro Controller directly over WebHID.
// On macOS over Bluetooth, Chromium's own support for it can get stuck on its first setup message (it sends "set the
// player lights", gets the answer, and sends it again for ever), so the pad never turns up in navigator.getGamepads().
// This gives the same shape as a standard gamepad, with buttons numbered by position: 0 is the bottom one (B).
// The desktop app lets the page use this one controller (electron/main.js); elsewhere nothing is found and nothing happens.
const VENDOR = 0x057e, PRO = 0x2009, REST = [0x00, 0x01, 0x40, 0x40];
export const isNintendo = id => /057e/i.test(id);

// [byte, bit] in an input report for standard buttons 0 to 17
const BITS = [[2, 0x04], [2, 0x08], [2, 0x01], [2, 0x02], [4, 0x40], [2, 0x40], [4, 0x80], [2, 0x80], [3, 0x01], [3, 0x02], [3, 0x08], [3, 0x04], [4, 0x02], [4, 0x01], [4, 0x08], [4, 0x04], [3, 0x10], [3, 0x20]];
const stick = v => Math.max(-1, Math.min(1, (v - 2048) / 1400));

/** An input report (0x30, or 0x21 which starts the same way) as { buttons, axes }. */
export function parse(d) {
  const axis = i => [stick(d[i] | (d[i + 1] & 15) << 8), -stick(d[i + 1] >> 4 | d[i + 2] << 4)];
  return { buttons: BITS.map(([i, bit]) => { const on = !!(d[i] & bit); return { pressed: on, touched: on, value: on ? 1 : 0 }; }), axes: [...axis(5), ...axis(8)] };
}
/** Four bytes of vibration for one side, at the usual 320 and 160 Hz. Strength 0 to 1. */
export function buzz(strength) {
  if (!(strength > 0.02)) return REST;
  const n = Math.max(1, Math.min(90, Math.round(100 + 32 * Math.log2(strength))));      // the pad's scale is logarithmic; 100 is its safe limit
  return [0x00, 0x01 + n * 2, 0x40 + (n & 1 ? 0x80 : 0), 0x40 + (n >> 1)];
}

export class SwitchPad {
  constructor(hid = navigator.hid) {
    this.hid = hid; this.device = null; this.state = null; this.count = 0; if (!hid) return;
    hid.addEventListener('connect', () => this.find());
    hid.addEventListener('disconnect', e => { if (e.device === this.device) this.device = this.state = null; });
    this.find(); setInterval(() => this.find(), 3000);
  }
  async find() {
    if (this.device || this.finding) return; this.finding = true;
    try {
      const d = (await this.hid.getDevices()).find(q => q.vendorId === VENDOR && q.productId === PRO);
      if (d) {
        d.oninputreport = e => this.read(e.reportId, new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength));
        if (!d.opened) await d.open();
        this.device = d; await this.command(0x48, 1);      // allow vibration
      }
    } catch { /* gone again, or in use: the next look will find it */ }
    this.finding = false;
  }
  read(id, d) {
    if ((id === 0x30 || id === 0x21) && d.length >= 11) this.state = parse(d);
    else if (id === 0x3f && !this.asked) { this.asked = true; this.command(0x03, 0x30).finally(() => setTimeout(() => { this.asked = false; }, 1000)); }      // still sending its short reports: ask for full ones
  }
  send(id, bytes) { const out = new Uint8Array(48); out.set([this.count++ & 15, ...bytes]); return this.device ? this.device.sendReport(id, out).catch(() => {}) : Promise.resolve(); }
  command(what, value) { return this.send(0x01, [...REST, ...REST, what, value]); }
  rumble(strong, weak, ms) {
    this.send(0x10, [...buzz(strong), ...buzz(Math.max(weak, strong * 0.6))]);
    clearTimeout(this.quiet); this.quiet = setTimeout(() => this.send(0x10, [...REST, ...REST]), ms);
  }
  /** The controller as a standard gamepad, or null. Unlike the browser's own, it would also hear presses meant for another app. */
  get pad() {
    if (!this.device || !this.state) return null;
    const s = document.hasFocus() ? this.state : (this.idle ??= parse([0, 0, 0, 0, 0, 0, 8, 128, 0, 8, 128]));
    return { id: 'Pro Controller (Vendor: 057e Product: 2009)', connected: true, mapping: 'standard', ...s, vibrationActuator: { playEffect: async (_, o) => this.rumble(o.strongMagnitude, o.weakMagnitude, o.duration) } };
  }
}
