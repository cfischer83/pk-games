/* audio.js - two pulse channels, a triangle and a noise channel, like the old hardware. Every tune here was written for this game. */
(function () {
  'use strict';
  const PK = window.PK;
  let ctx = null, master, musicBus, sfxBus, noise, waves = {}, muted = false;

  /* ---------- sound chip ---------- */
  function boot() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC || ctx) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
    const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 5; master.connect(squash);
    /* A soft ceiling: when five explosions land at once the peaks round off instead of crackling. */
    const half = ctx.createGain(), lid = ctx.createWaveShaper(), bend = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i - 512) / 256, a = Math.abs(x); bend[i] = a < 0.6 ? x : Math.sign(x) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); }
    half.gain.value = 0.5; lid.curve = bend; squash.connect(half); half.connect(lid); lid.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.62; musicBus.connect(master); sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    for (const d of [0.125, 0.25, 0.5]) { const n = 40, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = 2 / (k * Math.PI) * Math.sin(Math.PI * k * d); waves[d] = ctx.createPeriodicWave(re, im); }
    noise = ctx.createBuffer(1, 32768, ctx.sampleRate); const data = noise.getChannelData(0); let hold = 0; for (let i = 0; i < data.length; i++) { if (i % 3 === 0) hold = Math.random() < 0.5 ? -1 : 1; data[i] = hold; }
  }
  function env(bus, at, dur, vol, flat) { const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.003); g.gain.linearRampToValueAtTime(vol * (flat || 0.05), at + dur * (flat ? 0.4 : 0.98)); g.gain.linearRampToValueAtTime(0, at + dur); g.connect(bus); return g; }
  function tone(bus, wave, f0, f1, at, dur, vol, flat, wobble) {
    const o = ctx.createOscillator(); if (wave === 'tri') o.type = 'triangle'; else o.setPeriodicWave(waves[wave]);
    o.frequency.setValueAtTime(f0, at); if (f1 !== f0) { const n = Math.max(2, Math.round(dur * 60)); for (let i = 1; i <= n; i++) o.frequency.setValueAtTime(f0 * Math.pow(f1 / f0, i / n), at + dur * i / n); }      // pitch moves in steps
    if (wobble) for (let i = 0; i < dur * 40; i++) o.detune.setValueAtTime(i % 2 ? wobble : -wobble, at + i / 40);
    o.connect(env(bus, at, dur, vol, flat)); o.start(at); o.stop(at + dur + 0.02);
  }
  function hiss(bus, r0, r1, at, dur, vol, flat) { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.setValueAtTime(r0, at); s.playbackRate.linearRampToValueAtTime(r1, at + dur); s.connect(env(bus, at, dur, vol, flat)); s.start(at, Math.random() * 0.5); s.stop(at + dur + 0.02); }

  /* ---------- effects ----------  t: tone [wave, from, to, length, volume, delay, wobble]   n: noise [from, to, length, volume, delay] */
  const run = (notes, len, wave = 0.25, vol = 0.13) => ({ t: notes.map((f, i) => [wave, f, f, len, vol, i * len]) });
  const FX = PK.FX = {
    step: { n: [[0.22, 0.16, 0.035, 0.05]] }, jump: { t: [[0.25, 170, 430, 0.13, 0.11]] }, land: { n: [[0.26, 0.1, 0.07, 0.12]], t: [['tri', 95, 48, 0.07, 0.2]] },
    swing: { n: [[1.3, 0.6, 0.055, 0.09]] }, swing2: { n: [[0.9, 0.3, 0.1, 0.13]] }, spin: { n: [[0.5, 1.4, 0.16, 0.12]] }, dash: { n: [[0.3, 1.1, 0.2, 0.15]] },
    inhale: { n: [[0.25, 1.1, 0.22, 0.08]] }, breath: { n: [[0.42, 0.3, 0.7, 0.24]], t: [['tri', 72, 58, 0.7, 0.26, 0, 90]] }, roar: { t: [[0.5, 122, 58, 0.72, 0.17, 0, 160], [0.125, 183, 80, 0.66, 0.1, 0.02, 210]], n: [[0.3, 0.12, 0.6, 0.16]] },
    hit: { t: [[0.5, 230, 90, 0.05, 0.14]], n: [[0.9, 0.5, 0.05, 0.15]] }, hit2: { t: [[0.5, 165, 48, 0.1, 0.18]], n: [[0.7, 0.2, 0.12, 0.2]] }, bat: { t: [[0.25, 480, 980, 0.08, 0.14]], n: [[1, 0.6, 0.04, 0.12]] }, bonk: { t: [[0.5, 340, 120, 0.12, 0.2]], n: [[0.8, 0.4, 0.05, 0.12]] },
    tick: { t: [[0.25, 880, 880, 0.022, 0.06]] }, clang: { t: [[0.125, 1240, 1180, 0.09, 0.12], [0.125, 1730, 1650, 0.07, 0.08]], n: [[1.6, 1.2, 0.03, 0.09]] },
    boom: { n: [[0.45, 0.08, 0.32, 0.27]], t: [['tri', 110, 40, 0.2, 0.3]] }, bigboom: { n: [[0.36, 0.04, 0.72, 0.36]], t: [['tri', 90, 27, 0.5, 0.42]] }, crunch: { n: [[1.1, 0.4, 0.06, 0.19], [0.6, 0.2, 0.08, 0.16, 0.05]] }, thud: { t: [['tri', 120, 34, 0.18, 0.42]], n: [[0.14, 0.07, 0.12, 0.2]] },
    splat: { n: [[0.5, 0.16, 0.11, 0.17]], t: [['tri', 300, 90, 0.1, 0.16]] }, splash: { n: [[1.4, 0.4, 0.34, 0.18]] }, chomp: { n: [[0.7, 0.3, 0.05, 0.2], [0.5, 0.2, 0.07, 0.2, 0.08]] },
    ouch: { t: [[0.5, 420, 150, 0.17, 0.14]] }, down: { t: [[0.25, 330, 55, 0.72, 0.16]] }, grunt: { t: [[0.5, 150, 74, 0.2, 0.18, 0, 120]] }, squeak: { t: [[0.25, 900, 1300, 0.05, 0.08], [0.25, 1250, 860, 0.06, 0.08, 0.06]] }, laugh: { t: [0, 1, 2].map(i => [0.25, 330 - i * 22, 250 - i * 22, 0.07, 0.11, i * 0.095]) }, hoot: { t: [['tri', 390, 340, 0.16, 0.28], ['tri', 360, 300, 0.3, 0.3, 0.22]] },
    snare: { t: [[0.125, 620, 300, 0.08, 0.13], [0.125, 520, 240, 0.1, 0.13, 0.08]] }, fizzle: { n: [[1.4, 0.4, 0.13, 0.08]], t: [[0.25, 190, 130, 0.07, 0.08]] }, salute: run([392, 392, 523, 659], 0.085, 0.25, 0.1),
    heart: run([523, 659, 784], 0.055), ember: run([330, 440, 554, 880], 0.045), check: run([392, 494, 587, 784], 0.08), free: run([523, 784, 659, 1047], 0.07), collar: { n: [[1.7, 0.2, 0.3, 0.25]], t: [[0.125, 1500, 300, 0.24, 0.15], [0.25, 784, 1568, 0.2, 0.1, 0.24]] }, fix: run([660, 880], 0.04, 0.125, 0.07),
    alarm: { t: [0, 1, 2].flatMap(i => [[0.25, 740, 740, 0.08, 0.1, i * 0.17], [0.25, 555, 555, 0.08, 0.1, i * 0.17 + 0.085]]) }, scan: { t: [[0.125, 1500, 700, 0.09, 0.05]] }, dark: { t: [['tri', 300, 40, 0.6, 0.3]], n: [[0.3, 0.05, 0.4, 0.1]] },
    rev: { t: [[0.5, 62, 120, 0.3, 0.13, 0, 80]], n: [[0.12, 0.3, 0.3, 0.1]] }, shot: { n: [[0.8, 0.15, 0.13, 0.2]], t: [['tri', 160, 60, 0.09, 0.22]] }, cannon: { n: [[0.5, 0.06, 0.4, 0.3]], t: [['tri', 130, 34, 0.3, 0.42]] }, dive: { t: [[0.25, 880, 240, 0.34, 0.08]] }, drill: { n: [[0.3, 0.7, 0.14, 0.17]], t: [[0.5, 90, 210, 0.13, 0.12, 0, 140]] }, jet: { n: [[0.5, 1.5, 0.3, 0.1], [1.5, 0.3, 0.6, 0.12, 0.3]] }, buzz: { t: [[0.5, 105, 118, 0.08, 0.07]] }, flap: { n: [[0.3, 0.12, 0.09, 0.1]] },
    move: { t: [[0.25, 440, 440, 0.03, 0.08]] }, pick: run([523, 784], 0.05), pause: run([784, 523, 784], 0.05), talk: { t: [[0.25, 300, 300, 0.018, 0.045]] }, count: { t: [[0.25, 660, 660, 0.02, 0.06]] },
  };
  const last = {};
  PK.sfx = name => {
    const d = FX[name]; if (!d || !ctx || muted || ctx.state !== 'running') return;
    const now = ctx.currentTime + 0.004; if (last[name] && now - last[name] < 0.045) return; last[name] = now;
    for (const [w, f0, f1, len, vol, wait = 0, wob = 0] of d.t || []) tone(sfxBus, w, f0, f1, now + wait, len, vol, 0, wob);
    for (const [r0, r1, len, vol, wait = 0] of d.n || []) hiss(sfxBus, r0, r1, now + wait, len, vol);
  };

  /* ---------- tunes ----------
     Chords last a bar ("A/B" is half and half). arp and bass are 16-step patterns over the chord: 1 3 5 8 = root third fifth octave, "-" holds.
     lead is written note by note: o octave, < > down and up, + sharp, - flat, number = length, r rest. */
  const TUNES = PK.TUNES = {
    title: { bpm: 132, duty: 0.25, chords: 'Am F C G Am F Dm/E Am', arp: '1.5.8.5.1.5.8.5.', bass: '1---1.1.5---8.5.', drum: 'k.h.s.hkk.h.s.hh',
      lead: 'o4 a4. e8 a4 b4 | >c4. <b8 a4 f4 | g4. e8 g4 >c4 | <b4. a8 g4 d4 | e4. a8 >c4 e4 | f4. e8 d4 c4 | d4 c4 <b4 g+4 | a2 r2' },
    card: { bpm: 140, once: true, duty: 0.25, chords: 'Am E', arp: '1.5.8.5.1.5.8.5.', bass: '1---1---5---5---', drum: 'k...s...k.k.s.ss', lead: 'o4 a8 r8 a8 >c8 e4 d8 c8 | <b4 g+4 e4 r4' },
    harbor: { bpm: 126, duty: 0.25, chords: 'G F C G G F D G Em C G D Em C D G', arp: '..58..58..58..58', bass: '1-..5-..1-..5-8.', drum: 'k.hhs.h.k.hhs.hh',
      lead: 'o4 g4 b8 >d4 <b8 g8 r8 | f4 a8 >c4 <a8 f8 r8 | e8 g8 >c8 e8 d8 c8 <b8 a8 | b4. a8 g4 r4 | g4 b8 >d4 g8 f8 d8 | c4 <a8 >c4 <a8 f8 a8 | f+8 a8 >d8 c8 <b8 a8 f+8 a8 | g4. r8 g8 a8 b8 >d8 | e4. d8 <b4 g4 | >c4. <b8 a8 g8 e8 g8 | b4 >d8 <b8 g4 b4 | a4. f+8 d4 r4 | e8 g8 b8 >e8 d8 <b8 g8 b8 | >c8 e8 d8 c8 <b8 a8 g8 e8 | f+8 a8 >d8 f+8 e8 d8 c8 <a8 | g2 r2' },
    swamp: { bpm: 98, duty: 0.5, chords: 'Em Em F Em Em Em F B Am Em F Em Am Em B Em', arp: '1..5..8...5.3...', bass: '1-----1.8---5-3-', drum: 'k..h..s...kh..s.',
      lead: 'o3 b4. >c8 <b8 r8 g4 | e2 r4 f8 g8 | a4. b8 >c4 <a4 | b2. r4 | b4. >c8 <b8 r8 g4 | e4 g4 b4 >e4 | f4. e8 d4 c4 | <b2 r2 | >e4. d8 c4 <a4 | b4 g4 e4 r4 | a8 >c8 f8 e8 d8 c8 <b8 a8 | b2. r4 | >e4. g8 f4 e4 | d4 <b4 g4 b4 | >d+4. c8 <b4 f+4 | e2 r2' },
    canyon: { bpm: 144, duty: 0.125, chords: 'Dm Dm C Dm Bb C A Dm F C Bb A Dm Bb A Dm', arp: '1.55 1.55 8.55 1.55', bass: '1.111.111.115.58', drum: 'k.hhk.hhk.hhs.hh',
      lead: 'o4 d4 a8 g16 a16 f4 e8 d8 | d4 a8 g16 a16 >c4 <a4 | g4 e8 f16 g16 e4 c4 | d2 r8 d8 e8 f8 | f4 >d8 c16 d16 <b-4 f4 | g4 >e8 d16 e16 c4 <g4 | a4. b-8 a8 g8 e8 c+8 | d2. r4 | a4. g8 f4 a4 | g4. f8 e4 g4 | f4. e8 d4 f4 | e2 r8 a8 b8 >c+8 | d4 c8 <a8 f4 a4 | b-4 a8 g8 f4 d4 | e8 a8 >c+8 e8 d8 c+8 <b8 a8 | >d2 r2' },
    snow: { bpm: 118, duty: 0.125, chords: 'F G Am F Dm G C C F Em Dm C F G Am G', arp: '1358535813585358', bass: '1---..1.5---..5.', drum: 'k...h.h.s...h.h.',
      lead: 'o5 c8 r8 <a8 r8 f8 a8 >c8 e8 | d8 r8 <b8 r8 g4 r4 | >c8 r8 e8 r8 <a8 b8 >c8 d8 | <a2 r4 g8 a8 | f8 a8 >d8 f8 e8 d8 <a8 f8 | g8 b8 >d8 g8 f8 d8 <b8 g8 | >e4. d8 c4 <g4 | >c2 r2 | f4 e8 d8 c4 <a4 | >e4 d8 c8 <b4 g4 | >d4 c8 <b8 a4 f4 | g4. e8 c4 r4 | f8 a8 >c8 f8 c8 <a8 f8 a8 | g8 b8 >d8 g8 d8 <b8 g8 b8 | >c8 e8 a8 g8 e8 d8 c8 <b8 | >d4. <b8 g4 r4' },
    city: { bpm: 110, duty: 0.25, chords: 'Cm Cm Fm Cm Ab G Cm G Fm Cm Ab Eb Fm Cm G Cm', arp: '....5.8.....8.5.', bass: '1-..3-..5-..8-5.', drum: 'k..hs..hk.khs..h',
      lead: 'o4 r8 g8 a-8 g8 e-4 c4 | r8 e-8 f8 e-8 c4 <g4 | >f4. g8 a-4 >c4 | <g2. r4 | r8 >c8 d8 c8 <a-4 e-4 | d4. f8 e-4 d4 | c4 e-8 g8 >c4 <b-8 g8 | b2 r2 | >c4. <b-8 a-8 g8 f4 | g4. f8 e-8 d8 c4 | a-4 b-8 >c8 <b-8 a-8 e-4 | g4. b-8 >e-4 r4 | f4 e-8 c8 <a-4 >c4 | e-4 d8 c8 <g4 e-4 | d8 g8 b8 >d8 f8 e-8 d8 <b8 | >c2 r2' },
    factory: { bpm: 138, duty: 0.5, chords: 'Em Em C D Em Em C B Am Em Am B Am Em F B', arp: '1.1.5.1.1.1.8.5.', bass: '11.111.111.11.58', drum: 'k.hks.h.k.kks.hs',
      lead: 'o4 e8 e16 e16 g8 e8 b-8 a8 g8 e8 | e8 e16 e16 g8 e8 d8 e8 r4 | e8 e16 e16 g8 e8 >c8 <b8 g8 e8 | f+8 f+16 f+16 a8 f+8 d8 f+8 r4 | e8 e16 e16 g8 e8 b-8 a8 g8 e8 | e8 g8 b8 >e8 d8 <b8 g8 b8 | >c4. <b8 a8 g8 f+8 e8 | d+4 f+4 b4 r4 | >c4 <a8 >c8 e4 d8 c8 | <b4 g8 b8 >d4 c8 <b8 | a4 e8 a8 >c4 <b8 a8 | b4. a8 f+4 d+4 | >c8 c8 <a8 >c8 e8 e8 d8 c8 | <b8 b8 g8 b8 >e8 e8 d8 <b8 | >c8 c8 <a8 >c8 f8 e8 d8 c8 | <b8 >d+8 f+8 d+8 <b4 r4' },
    boss: { bpm: 156, duty: 0.25, chords: 'Dm Dm Eb Dm Gm Dm A A Bb C Dm Dm Bb C A A', arp: '1.5.1.5.8.5.1.5.', bass: '1.1.1.1.1.1.5.8.', drum: 'k.hks.hkk.hks.ss',
      lead: 'o4 d8 d8 f8 d8 a-8 g8 f8 d8 | d8 d8 f8 d8 c8 d8 r4 | e-8 e-8 g8 e-8 b-8 a8 g8 e-8 | d4 f4 a4 r4 | g8 b-8 >d8 <b-8 g8 b-8 >d8 g8 | f8 e8 d8 <a8 f8 a8 >d4 | c+8 <a8 >c+8 e8 g8 e8 c+8 <a8 | >c+4 e4 <a4 r4 | >d4. c8 <b-4 f4 | >e4. d8 c4 <g4 | >f4 e8 d8 <a4 >d4 | d2 r4 <a4 | >d8 f8 d8 <b-8 >d8 f8 b-8 f8 | e8 g8 e8 c8 e8 g8 >c8 <g8 | >c+4 <b-8 a8 g8 e8 c+8 <a8 | a8 >c+8 e8 g8 a4 r4' },
    final: { bpm: 164, duty: 0.125, chords: 'Em F Em F Em G F# B Am B Em C Am B Em B', arp: '1.5.8.5.3.5.8.5.', bass: '1.111.1.1.111.58', drum: 'k.ks.hk.k.ks.sss',
      lead: 'o4 e8 b8 g8 e8 f8 e8 g8 b8 | f8 >c8 <a8 f8 g8 f8 a8 >c8 | e8 d8 <b8 g8 b8 a8 g8 f+8 | f4 a4 >c4 r4 | e4 e8 d8 e8 r8 <b8 g8 | >d4 d8 c8 d8 r8 <b8 g8 | >c+8 <a+8 f+8 a+8 >c+8 f+8 e8 c+8 | <b4 >d+4 f+4 r4 | e4. c8 <a4 >c4 | f+4. d+8 <b4 >d+4 | g4. f+8 e4 <b4 | >c4 e8 g8 e4 c4 | a4 g8 e8 c4 e4 | f+4 e8 d+8 <b4 >d+4 | e8 <b8 g8 b8 >e8 g8 f+8 e8 | d+4 f+8 a8 b4 r4' },
    clear: { bpm: 150, once: true, duty: 0.25, chords: 'C F/G C', arp: '1.3.5.8.5.3.5.8.', bass: '1-1.5-5.1-1.8-5.', drum: 'k.hhs.hhk.hhs.ss', lead: 'o4 g8 g16 g16 >c8 e8 g4. e8 | f8 a8 g8 f8 e8 d8 <b8 >d8 | c2 r2' },
    over: { bpm: 84, once: true, duty: 0.5, chords: 'Am Dm/E Am', arp: '1...5...8...5...', bass: '1-------5-------', drum: '................', lead: 'o4 e4. d8 c4 <a4 | >f8 e8 d4 <b4 g+4 | a2 r2' },
    ending: { bpm: 104, duty: 0.25, chords: 'G D Em C G D C/D G', arp: '1.5.8.5.3.5.8.5.', bass: '1-----5.8---5---', drum: 'k..hs..hk.khs..h',
      lead: 'o4 b4. a8 g4 >d4 | d4. c8 <b8 a8 f+4 | g4. a8 b4 >e4 | e4 d8 c8 <g2 | b4. >c8 d4 g4 | f+4. e8 d4 <a4 | >c4 e8 g8 f+4 d4 | g2 r2' },
  };
  const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function chord(name) { const r = SEMI[name[0].toLowerCase()] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0), third = /m$/.test(name) ? 3 : 4; return { 1: r, 3: r + third, 5: r + 7, 8: r + 12 }; }
  /* Turn the written tune into one list of notes per 16th step. */
  PK.arrange = tune => {
    const bars = tune.chords.split(' '), n = bars.length * 16, out = Array.from({ length: n }, () => []);
    const at = i => { const b = bars[Math.floor(i / 16)].split('/'); return chord(b[Math.floor(i % 16 / (16 / b.length))]); };
    const pat = s => s.replace(/ /g, '').padEnd(16, '.');
    const line = (p, base, ch) => { p = pat(p); for (let i = 0; i < n; i++) { const c = p[i % 16]; if (c === '.' || c === '-') continue; let len = 1; while (i % 16 + len < 16 && p[i % 16 + len] === '-') len++; out[i].push([ch, base + at(i)[c], len]); } };
    line(tune.arp, 48, 'arp'); line(tune.bass, 36, 'bass');
    const d = pat(tune.drum); for (let i = 0; i < n; i++) if (d[i % 16] !== '.') out[i].push(['drum', d[i % 16], 1]);
    let oct = 4, pos = 0;
    for (const m of tune.lead.matchAll(/o(\d)|([<>])|([a-gr])([+-]?)(\d+)(\.?)/g)) {
      if (m[1]) oct = +m[1]; else if (m[2]) oct += m[2] === '>' ? 1 : -1;
      else { const len = 16 / m[5] * (m[6] ? 1.5 : 1); if (m[3] !== 'r') out[pos].push(['lead', 12 * (oct + 1) + SEMI[m[3]] + (m[4] === '+' ? 1 : m[4] === '-' ? -1 : 0), len]); pos += len; }
    }
    if (pos !== n) throw new Error('Lead is ' + pos / 16 + ' bars, chords are ' + n / 16);
    return out;
  };
  let song = null, wanted = null;
  function play(at, notes, step, duty) {
    for (const [ch, v, len] of notes) {
      const d = len * step;
      if (ch === 'lead') tone(musicBus, duty, hz(v), hz(v), at, d * 0.92, 0.15, 0.55);
      else if (ch === 'arp') tone(musicBus, 0.5, hz(v), hz(v), at, d * 0.85, 0.05, 0.4);
      else if (ch === 'bass') tone(musicBus, 'tri', hz(v), hz(v), at, d * 0.9, 0.3, 0.9);
      else if (v === 'k') { tone(musicBus, 'tri', 150, 45, at, 0.09, 0.34); hiss(musicBus, 0.2, 0.1, at, 0.03, 0.08); } else if (v === 's') hiss(musicBus, 0.75, 0.35, at, 0.1, 0.13); else hiss(musicBus, 1.7, 1.6, at, 0.028, 0.05);
    }
  }
  function pump() {
    if (!ctx || !song || ctx.state !== 'running') return;
    if (song.at < ctx.currentTime - 0.3) song.at = ctx.currentTime + 0.05;                    // woke up late: carry on from now, do not catch up
    while (song && song.at < ctx.currentTime + 0.16) { play(song.at, song.steps[song.i], song.step, song.duty); song.at += song.step; if (++song.i >= song.steps.length) { if (song.once) { song = null; break; } song.i = 0; } }
  }
  setInterval(pump, 40);
  PK.music = name => {
    if (wanted === name) return; wanted = name; song = null; if (!name || !ctx) return;
    const t = TUNES[name]; if (t) song = { steps: t.steps || (t.steps = PK.arrange(t)), i: 0, at: ctx.currentTime + 0.06, step: 60 / t.bpm / 4, duty: t.duty, once: t.once };
  };
  PK.audio = {
    /* Browsers only allow sound after a tap or key press. */
    wake() { boot(); if (!ctx) return; if (ctx.state !== 'running') ctx.resume(); if (!song && wanted && !(TUNES[wanted] && TUNES[wanted].once)) { const n = wanted; wanted = null; PK.music(n); } },
    mute(on) { muted = on; if (master) master.gain.value = on ? 0 : 0.8; },
    get muted() { return muted; },
    sleep(on) { if (ctx) { if (on) ctx.suspend(); else ctx.resume(); } },
  };
})();
