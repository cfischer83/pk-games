// Web Audio playback. Music loops between two points inside the file, so the repeat is seamless
// whatever delay the decoder adds.
export class Audio {
  constructor(settings) {
    this.settings = settings; this.sfxBuf = new Map(); this.musicBuf = new Map(); this.missing = new Set();
    this.meta = { music: {}, sfx: {} }; this.current = null; this.last = new Map(); this.loops = new Map();
    this.muted = new URLSearchParams(location.search).has('mute');
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || this.muted) return;
    this.ctx = new AC({ latencyHint: 'interactive' });
    this.master = this.ctx.createDynamicsCompressor();
    Object.assign(this.master.threshold, { value: -6 }); this.master.ratio.value = 6; this.master.attack.value = 0.003; this.master.release.value = 0.2;
    this.master.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain(); this.duck = this.ctx.createGain(); this.sfxBus = this.ctx.createGain();
    this.musicBus.connect(this.duck).connect(this.master); this.sfxBus.connect(this.master);
    this.applyVolume();
    const wake = () => { if (this.ctx.state !== 'running') this.ctx.resume(); };
    for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake);
  }
  applyVolume() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.settings.music ** 1.6, t, 0.03);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx ** 1.6, t, 0.03);
  }
  async load() {
    try { this.meta = await (await fetch('audio/audio.json')).json(); } catch { console.warn('no audio/audio.json yet'); return; }
    if (!this.ctx) return;
    await Promise.all(Object.entries(this.meta.sfx).map(async ([name, m]) => {
      const b = await this.fetchBuffer(m.file); if (b) this.sfxBuf.set(name, b);
    }));
  }
  async fetchBuffer(file) {
    try { return await this.ctx.decodeAudioData(await (await fetch('audio/' + file)).arrayBuffer()); }
    catch (e) { console.warn('audio failed:', file, String(e)); return null; }
  }
  preloadMusic(name) {
    if (!this.ctx || this.musicBuf.has(name) || !this.meta.music[name]) return this.musicBuf.get(name);
    const p = this.fetchBuffer(this.meta.music[name].file);
    this.musicBuf.set(name, p);
    return p;
  }
  /** Start a track, cross-fading from whatever plays now. Asking for the current track does nothing. */
  async music(name, { fade = 1.2, restart = false } = {}) {
    if (this.current?.name === name && !restart) return;
    this.stopMusic(fade);
    if (!this.ctx) { this.current = { name }; return; }
    if (!this.meta.music[name]) { this.warn(name); return; }
    const me = this.current = { name };
    const buf = await this.preloadMusic(name);
    if (!buf || this.current !== me) return;
    const m = this.meta.music[name], src = this.ctx.createBufferSource(), gain = this.ctx.createGain(), t = this.ctx.currentTime;
    src.buffer = buf;
    if (m.loopEnd) { src.loop = true; src.loopStart = m.loopStart; src.loopEnd = m.loopEnd; }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(m.gain ?? 1, t + Math.min(fade, m.fadeIn ?? 0.05));
    src.connect(gain).connect(this.musicBus); src.start(t + 0.02);
    Object.assign(me, { src, gain });
    // Keep only what is playing and the last few tracks decoded; each minute is about 20 MB.
    for (const k of [...this.musicBuf.keys()].slice(0, -4)) if (k !== name) this.musicBuf.delete(k);
  }
  stopMusic(fade = 0.8) {
    const c = this.current; this.current = null;
    if (!c?.src) return;
    const t = this.ctx.currentTime;
    c.gain.gain.cancelScheduledValues(t); c.gain.gain.setValueAtTime(c.gain.gain.value, t);
    c.gain.gain.linearRampToValueAtTime(0.0001, t + fade); c.src.stop(t + fade + 0.05);
  }
  duckMusic(level = 0.35, hold = 0.5, back = 0.8) {
    if (!this.ctx) return;
    const g = this.duck.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(level, t, 0.05); g.setTargetAtTime(1, t + hold, back / 3);
  }
  sfx(name, { vol = 1, rate = 1, pan = 0, gap = 0.04, vary = 0.04 } = {}) {
    if (!this.ctx) return;
    const buf = this.sfxBuf.get(name);
    if (!buf) { this.warn(name); return; }
    const t = this.ctx.currentTime;
    if (t - (this.last.get(name) ?? -9) < gap) return;
    this.last.set(name, t);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buf; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    g.gain.value = vol * (this.meta.sfx[name].gain ?? 1);
    s.connect(g);
    if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(this.sfxBus); }
    else g.connect(this.sfxBus);
    s.start();
    return s;
  }
  /** A sustained sound whose volume and pitch follow the game (wind at speed, fire near by). */
  loop(name, vol, rate = 1) {
    if (!this.ctx) return;
    let l = this.loops.get(name);
    if (!l) {
      const buf = this.sfxBuf.get(name); if (!buf || vol <= 0.001) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = buf; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.sfxBus); s.start();
      this.loops.set(name, l = { s, g });
    }
    const t = this.ctx.currentTime;
    l.g.gain.setTargetAtTime(vol * (this.meta.sfx[name].gain ?? 1), t, 0.08); l.s.playbackRate.setTargetAtTime(rate, t, 0.08);
  }
  stopLoops() { for (const l of this.loops.values()) { l.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06); l.s.stop(this.ctx.currentTime + 0.4); } this.loops.clear(); }
  suspend() { this.ctx?.suspend(); }
  resume() { this.ctx?.resume(); }
  warn(name) { if (!this.missing.has(name)) { this.missing.add(name); console.warn('no sound called', name); } }
}
