/* ============================================================================
   anim.js — window.Anim
   Table animation toolkit: FLIP flights, deal staggering, chip sprites,
   pulses, shakes and confetti. Every method returns a Promise and resolves
   immediately (skipping visuals) under prefers-reduced-motion or when the
   Web Animations API is unavailable. Nothing here ever throws.
   ========================================================================== */
(function () {
  'use strict';

  var mq = null;
  try {
    mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  } catch (e) { mq = null; }

  function reduced() {
    return !!(mq && mq.matches);
  }

  function canAnimate(el) {
    return !!(el && typeof el.animate === 'function');
  }

  function rectOf(el) {
    if (!el || typeof el.getBoundingClientRect !== 'function') return null;
    try {
      var r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0 && r.top === 0 && r.left === 0) return null;
      return r;
    } catch (e) {
      return null;
    }
  }

  function cx(r) { return r.left + r.width / 2; }
  function cy(r) { return r.top + r.height / 2; }

  var EASE_FLY = 'cubic-bezier(0.22, 0.72, 0.28, 1)';
  var EASE_CHIP = 'cubic-bezier(0.32, 0.08, 0.28, 1)';

  /* Run a WAAPI animation; resolve on finish/cancel, with a safety timer. */
  /*
   * Seats (and other centred elements) carry a base CSS transform such as
   * translate(-50%, -50%). A WAAPI keyframe that sets `transform` REPLACES the
   * whole property, which would drop that centring and make the element jump
   * by half its own size. Prefix every animated transform with the element's
   * current computed transform so it composes instead of clobbering.
   */
  function baseTransform(el) {
    try {
      var t = window.getComputedStyle(el).transform;
      return (!t || t === 'none') ? '' : t + ' ';
    } catch (e) {
      return '';
    }
  }

  function run(el, frames, timing) {
    return new Promise(function (resolve) {
      var settled = false;
      var done = function () {
        if (settled) return;
        settled = true;
        resolve();
      };
      try {
        var anim = el.animate(frames, timing);
        anim.onfinish = done;
        anim.oncancel = done;
        var total = (timing.duration || 0) + (timing.delay || 0);
        setTimeout(done, total + 150);
      } catch (e) {
        done();
      }
    });
  }

  /* ----------------------------------------------------------------------- */

  /* FLIP-style flight: `el` sits at its final position in the DOM; it appears
     to travel from `fromEl` to `toEl` (or to its own resting spot).
     opts: { duration, delay, easing, rotate, scale, fade } */
  function fly(el, fromEl, toEl, opts) {
    opts = opts || {};
    try {
      if (!el) return Promise.resolve();
      if (reduced() || !canAnimate(el)) return Promise.resolve();
      var to = toEl ? rectOf(toEl) : rectOf(el);
      var from = rectOf(fromEl);
      if (!from || !to) return Promise.resolve();
      var dx = cx(from) - cx(to);
      var dy = cy(from) - cy(to);
      var start = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
      if (opts.rotate) start += ' rotate(' + opts.rotate + 'deg)';
      if (opts.scale && opts.scale !== 1) start += ' scale(' + opts.scale + ')';
      var frames = [
        { transform: start, opacity: opts.fade ? 0.25 : 1 },
        { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', opacity: 1 }
      ];
      return run(el, frames, {
        duration: opts.duration || 380,
        delay: opts.delay || 0,
        easing: opts.easing || EASE_FLY,
        fill: 'backwards'
      });
    } catch (e) {
      return Promise.resolve();
    }
  }

  /* Deal a card from #deck-spot into a seat / board slot. If the card is not
     yet in the DOM it is appended to the target's .seat-cards (or the target
     itself). `delayMs` staggers multi-card deals. */
  function dealTo(seatEl, cardEl, delayMs) {
    try {
      if (!cardEl) return Promise.resolve();
      if (seatEl && !cardEl.parentNode) {
        var holder = (typeof seatEl.querySelector === 'function' &&
          seatEl.querySelector('.seat-cards')) || seatEl;
        holder.appendChild(cardEl);
      }
      var deck = document.getElementById('deck-spot');
      if (!rectOf(deck)) deck = document.getElementById('poker-table'); /* deck hidden on small screens */
      return fly(cardEl, deck, null, {
        delay: delayMs || 0,
        duration: 340,
        rotate: Math.random() * 14 - 7,
        scale: 0.88,
        fade: true
      });
    } catch (e) {
      return Promise.resolve();
    }
  }

  /* --- Temporary flying chip sprites --------------------------------------- */

  function makeSprite(className, text) {
    var d = document.createElement('div');
    d.className = className;
    if (text) d.textContent = text;
    return d;
  }

  /* Fly one fixed-position sprite from the center of fromR to the center of
     toR (with optional jitter), then remove it. */
  function flySprite(sprite, fromR, toR, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var settled = false;
      var done = function () {
        if (settled) return;
        settled = true;
        if (sprite.parentNode) sprite.parentNode.removeChild(sprite);
        resolve();
      };
      try {
        document.body.appendChild(sprite);
        var w = sprite.offsetWidth || 20;
        var h = sprite.offsetHeight || 20;
        var sx = cx(fromR) - w / 2 + (opts.jx || 0);
        var sy = cy(fromR) - h / 2 + (opts.jy || 0);
        var dx = (cx(toR) - w / 2 + (opts.tx || 0)) - sx;
        var dy = (cy(toR) - h / 2 + (opts.ty || 0)) - sy;
        sprite.style.left = sx.toFixed(1) + 'px';
        sprite.style.top = sy.toFixed(1) + 'px';
        if (!canAnimate(sprite)) { done(); return; }
        var duration = opts.duration || 460;
        var anim = sprite.animate([
          { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
          { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' +
            (opts.endScale || 0.85) + ')', opacity: 0.95 }
        ], {
          duration: duration,
          delay: opts.delay || 0,
          easing: opts.easing || EASE_CHIP,
          fill: 'both'
        });
        anim.onfinish = done;
        anim.oncancel = done;
        setTimeout(done, duration + (opts.delay || 0) + 150);
      } catch (e) {
        done();
      }
    });
  }

  /* A seat's street bet slides into the pot. */
  function chipsToPot(seatEl) {
    try {
      if (reduced() || !seatEl) return Promise.resolve();
      var from = rectOf(
        (typeof seatEl.querySelector === 'function' && seatEl.querySelector('.seat-bet')) || seatEl
      );
      var pot = document.getElementById('pot-area') || document.getElementById('pot-chips');
      var to = rectOf(pot);
      if (!from || !to) return Promise.resolve();
      var jobs = [];
      for (var i = 0; i < 3; i++) {
        jobs.push(flySprite(makeSprite('fly-chip'), from, to, {
          delay: i * 55,
          duration: 430,
          jx: Math.random() * 14 - 7,
          jy: Math.random() * 10 - 5,
          tx: Math.random() * 16 - 8,
          ty: Math.random() * 8 - 4
        }));
      }
      return Promise.all(jobs).then(function () { /* uniform void */ });
    } catch (e) {
      return Promise.resolve();
    }
  }

  /* The pot flies out to a winning seat; optionally trails a +amount label. */
  function potToSeat(seatEl, amount) {
    try {
      if (reduced() || !seatEl) return Promise.resolve();
      var pot = document.getElementById('pot-area') || document.getElementById('pot-chips');
      var from = rectOf(pot);
      var to = rectOf(
        (typeof seatEl.querySelector === 'function' && seatEl.querySelector('.seat-info')) || seatEl
      );
      if (!from || !to) return Promise.resolve();
      var jobs = [];
      for (var i = 0; i < 4; i++) {
        jobs.push(flySprite(makeSprite('fly-chip'), from, to, {
          delay: i * 65,
          duration: 520,
          jx: Math.random() * 18 - 9,
          jy: Math.random() * 10 - 5,
          tx: Math.random() * 20 - 10,
          ty: Math.random() * 10 - 5
        }));
      }
      var amt = parseInt(amount, 10);
      if (amt > 0) {
        var label = '+' + String(amt).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        jobs.push(flySprite(makeSprite('fly-label', label), from, to, {
          delay: 120,
          duration: 620,
          endScale: 1,
          ty: -26
        }));
      }
      return Promise.all(jobs).then(function () { /* uniform void */ });
    } catch (e) {
      return Promise.resolve();
    }
  }

  /* --- Attention effects ---------------------------------------------------- */

  function pulse(el) {
    try {
      if (!el || reduced() || !canAnimate(el)) return Promise.resolve();
      var b = baseTransform(el);
      return run(el, [
        { transform: b + 'scale(1)' },
        { transform: b + 'scale(1.09)', offset: 0.35 },
        { transform: b + 'scale(1)' }
      ], { duration: 320, easing: 'ease-out' });
    } catch (e) {
      return Promise.resolve();
    }
  }

  function shake(el) {
    try {
      if (!el || reduced() || !canAnimate(el)) return Promise.resolve();
      var b = baseTransform(el);
      return run(el, [
        { transform: b + 'translateX(0)' },
        { transform: b + 'translateX(-7px)', offset: 0.15 },
        { transform: b + 'translateX(6px)', offset: 0.35 },
        { transform: b + 'translateX(-4px)', offset: 0.55 },
        { transform: b + 'translateX(3px)', offset: 0.75 },
        { transform: b + 'translateX(0)' }
      ], { duration: 360, easing: 'ease-in-out' });
    } catch (e) {
      return Promise.resolve();
    }
  }

  /* --- Confetti -------------------------------------------------------------- */

  var CONFETTI_COLORS = ['#d4af37', '#c0392b', '#2ecc71', '#3498db', '#ecf0f1', '#9b59b6', '#e67e22', '#f5d76e'];

  function confetti(containerEl) {
    return new Promise(function (resolve) {
      try {
        if (reduced()) { resolve(); return; }
        var host = containerEl || document.body;
        var layer = document.createElement('div');
        layer.className = 'confetti-layer';
        host.appendChild(layer);
        var height = layer.clientHeight || window.innerHeight || 600;
        var count = 60;
        for (var i = 0; i < count; i++) {
          var p = document.createElement('div');
          p.className = 'confetti-piece';
          var w = 5 + Math.random() * 6;
          p.style.width = w.toFixed(1) + 'px';
          p.style.height = (w * (1.1 + Math.random() * 0.9)).toFixed(1) + 'px';
          p.style.left = (Math.random() * 100).toFixed(2) + '%';
          p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
          if (Math.random() < 0.3) p.style.borderRadius = '50%';
          layer.appendChild(p);
          if (canAnimate(p)) {
            var spin = (360 + Math.random() * 720) * (Math.random() < 0.5 ? -1 : 1);
            var drift = Math.random() * 170 - 85;
            p.animate([
              { transform: 'translate(0, -12px) rotate(0deg)', opacity: 1 },
              { opacity: 1, offset: 0.75 },
              {
                transform: 'translate(' + drift.toFixed(0) + 'px, ' +
                  (height * 1.08).toFixed(0) + 'px) rotate(' + spin.toFixed(0) + 'deg)',
                opacity: 0
              }
            ], {
              duration: 1300 + Math.random() * 800,
              delay: Math.random() * 350,
              easing: 'cubic-bezier(0.25, 0.35, 0.65, 1)',
              fill: 'forwards'
            });
          }
        }
        setTimeout(function () {
          if (layer.parentNode) layer.parentNode.removeChild(layer);
        }, 2600);
        setTimeout(resolve, 1800);
      } catch (e) {
        resolve();
      }
    });
  }

  window.Anim = {
    fly: fly,
    dealTo: dealTo,
    chipsToPot: chipsToPot,
    potToSeat: potToSeat,
    pulse: pulse,
    shake: shake,
    confetti: confetti
  };
})();
