/* ============================================================================
   sound.js — window.Sound
   WebAudio-synthesized table sounds. No audio files.
   API:
     Sound.play(name)  names: 'deal','flip','chip','check','fold','turn',
                              'win','click','allin'
     Sound.muted       get/set, persisted to localStorage 'poker.muted'
   AudioContext is created lazily and resumed on first user gesture; every
   play() is a safe no-op while locked, muted, or unsupported.
   ========================================================================== */
(function () {
  'use strict';

  var LS_KEY = 'poker.muted';
  var ctx = null;
  var master = null;
  var noiseBuf = null;
  var muted = false;

  try {
    muted = window.localStorage && localStorage.getItem(LS_KEY) === '1';
  } catch (e) { muted = false; }

  function ensureCtx() {
    if (ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    } catch (e) {
      ctx = null;
      master = null;
    }
  }

  function getNoiseBuffer() {
    if (noiseBuf || !ctx) return noiseBuf;
    try {
      var len = Math.floor(ctx.sampleRate * 1.2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { noiseBuf = null; }
    return noiseBuf;
  }

  /* --- Gesture unlock ------------------------------------------------------ */

  var GESTURES = ['pointerdown', 'touchstart', 'mousedown', 'keydown'];

  function removeGestureListeners() {
    for (var i = 0; i < GESTURES.length; i++) {
      document.removeEventListener(GESTURES[i], onGesture, true);
    }
  }

  function onGesture() {
    try {
      ensureCtx();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().then(null, function () { /* noop */ });
      }
      if (ctx && ctx.state === 'running') removeGestureListeners();
    } catch (e) { /* noop */ }
  }

  for (var gi = 0; gi < GESTURES.length; gi++) {
    document.addEventListener(GESTURES[gi], onGesture, { capture: true, passive: true });
  }

  /* --- Synth building blocks ------------------------------------------------ */

  function envGain(t0, attack, peak, decay) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(peak, 0.0002), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
    g.connect(master);
    return g;
  }

  /* opts: { type, freq, slideTo, slideTime, attack, peak, decay, detune } */
  function tone(t0, opts) {
    var osc = ctx.createOscillator();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(opts.slideTo, 1), t0 + (opts.slideTime || (opts.attack || 0.005) + opts.decay)
      );
    }
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, t0);
    var g = envGain(t0, opts.attack || 0.005, opts.peak, opts.decay);
    osc.connect(g);
    osc.start(t0);
    osc.stop(t0 + (opts.attack || 0.005) + opts.decay + 0.06);
  }

  /* opts: { filter, freq, slideTo, q, attack, peak, decay } */
  function noiseBurst(t0, opts) {
    var buf = getNoiseBuffer();
    if (!buf) return;
    var src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    var flt = ctx.createBiquadFilter();
    flt.type = opts.filter || 'bandpass';
    flt.frequency.setValueAtTime(opts.freq, t0);
    if (opts.slideTo) {
      flt.frequency.exponentialRampToValueAtTime(
        Math.max(opts.slideTo, 1), t0 + (opts.attack || 0.004) + opts.decay
      );
    }
    flt.Q.value = opts.q || 1;
    var g = envGain(t0, opts.attack || 0.004, opts.peak, opts.decay);
    src.connect(flt);
    flt.connect(g);
    src.start(t0, Math.random() * 0.8);
    src.stop(t0 + (opts.attack || 0.004) + opts.decay + 0.06);
  }

  function rnd(lo, hi) {
    return lo + Math.random() * (hi - lo);
  }

  /* --- Effects -------------------------------------------------------------- */

  var SFX = {
    /* Card leaves the deck: short filtered-noise swish. */
    deal: function (t) {
      noiseBurst(t, { filter: 'bandpass', freq: 2600, slideTo: 850, q: 1.1, attack: 0.006, peak: 0.22, decay: 0.11 });
    },

    /* Card flip: snappier, brighter tick + tiny swish. */
    flip: function (t) {
      noiseBurst(t, { filter: 'highpass', freq: 2600, attack: 0.003, peak: 0.15, decay: 0.05 });
      tone(t + 0.015, { type: 'triangle', freq: 1900, slideTo: 1200, attack: 0.003, peak: 0.07, decay: 0.05 });
    },

    /* Chips: cluster of short metallic pings. */
    chip: function (t) {
      var base = [2794, 3520, 4699];
      for (var i = 0; i < base.length; i++) {
        tone(t + i * 0.014 + rnd(0, 0.008), {
          type: 'sine',
          freq: base[i] * rnd(0.97, 1.03),
          attack: 0.002,
          peak: 0.1 - i * 0.02,
          decay: rnd(0.07, 0.11)
        });
      }
      noiseBurst(t, { filter: 'highpass', freq: 5200, attack: 0.002, peak: 0.06, decay: 0.03 });
    },

    /* Check: double knuckle knock on wood. */
    check: function (t) {
      var knock = function (kt) {
        tone(kt, { type: 'sine', freq: 165, slideTo: 72, slideTime: 0.09, attack: 0.003, peak: 0.5, decay: 0.1 });
        noiseBurst(kt, { filter: 'lowpass', freq: 420, attack: 0.002, peak: 0.25, decay: 0.045 });
      };
      knock(t);
      knock(t + 0.15);
    },

    /* Fold: soft downward whoosh. */
    fold: function (t) {
      noiseBurst(t, { filter: 'lowpass', freq: 1100, slideTo: 240, q: 0.7, attack: 0.03, peak: 0.13, decay: 0.24 });
    },

    /* Your turn: gentle two-tone ding. */
    turn: function (t) {
      tone(t, { type: 'sine', freq: 784, attack: 0.006, peak: 0.16, decay: 0.16 });
      tone(t, { type: 'triangle', freq: 1568, attack: 0.006, peak: 0.04, decay: 0.12 });
      tone(t + 0.14, { type: 'sine', freq: 1174.7, attack: 0.006, peak: 0.16, decay: 0.26 });
      tone(t + 0.14, { type: 'triangle', freq: 2349.3, attack: 0.006, peak: 0.04, decay: 0.18 });
    },

    /* Win: ascending arpeggio with a soft octave shimmer. */
    win: function (t) {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        var nt = t + i * 0.095;
        tone(nt, { type: 'triangle', freq: notes[i], attack: 0.008, peak: 0.17, decay: 0.34 });
        tone(nt, { type: 'sine', freq: notes[i] * 2, attack: 0.008, peak: 0.045, decay: 0.26 });
      }
    },

    /* All-in: dramatic low hit. */
    allin: function (t) {
      tone(t, { type: 'sawtooth', freq: 130, slideTo: 46, slideTime: 0.5, attack: 0.01, peak: 0.22, decay: 0.55 });
      tone(t, { type: 'sine', freq: 58, slideTo: 40, slideTime: 0.45, attack: 0.01, peak: 0.34, decay: 0.5 });
      noiseBurst(t, { filter: 'bandpass', freq: 320, slideTo: 120, q: 0.8, attack: 0.005, peak: 0.16, decay: 0.3 });
      tone(t + 0.05, { type: 'triangle', freq: 220, slideTo: 110, slideTime: 0.3, attack: 0.005, peak: 0.08, decay: 0.3 });
    },

    /* UI click: tiny neutral blip. */
    click: function (t) {
      tone(t, { type: 'triangle', freq: 720, slideTo: 480, slideTime: 0.04, attack: 0.002, peak: 0.09, decay: 0.045 });
    }
  };

  /* --- Public API ------------------------------------------------------------ */

  function play(name) {
    if (muted) return;
    try {
      ensureCtx();
      if (!ctx || !master) return;
      if (ctx.state !== 'running') {
        /* Locked (pre-gesture) — try to unlock for next time, skip this one. */
        try { ctx.resume().then(null, function () { /* noop */ }); } catch (e) { /* noop */ }
        return;
      }
      var fn = SFX[name];
      if (!fn) return;
      fn(ctx.currentTime + 0.001);
    } catch (e) { /* never throw from a sound */ }
  }

  var api = { play: play };
  Object.defineProperty(api, 'muted', {
    get: function () { return muted; },
    set: function (v) {
      muted = !!v;
      try {
        if (window.localStorage) localStorage.setItem(LS_KEY, muted ? '1' : '0');
      } catch (e) { /* noop */ }
    }
  });

  window.Sound = api;
})();
