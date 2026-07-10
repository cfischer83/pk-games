/* ============================================================================
   cards.js — window.CardsUI
   Programmatic SVG playing cards. No images, no fonts beyond system serif.
   API:
     CardsUI.el(code, opts)  -> HTMLElement `.card`
                                opts: { faceDown:bool, small:bool }
     CardsUI.flip(el, code)  -> Promise; 3D flip that swaps face at 90deg
   Card element: <div class="card [small] [face-down] suit-h" data-card="Ah"><svg/></div>
   ========================================================================== */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  var RED = '#c0392b';
  var INK = '#232a33';
  var GOLD = '#c9a227';
  var FACE_BG = '#fdfcf7';
  var BACK_RED = '#7e1f2d';
  var BACK_RED_DK = '#5c141f';

  var RANKS = { '2': 1, '3': 1, '4': 1, '5': 1, '6': 1, '7': 1, '8': 1, '9': 1, 'T': 1, 'J': 1, 'Q': 1, 'K': 1, 'A': 1 };
  var SUITS = { s: 1, h: 1, d: 1, c: 1 };

  var RANK_NAMES = {
    'A': 'Ace', 'K': 'King', 'Q': 'Queen', 'J': 'Jack', 'T': 'Ten', '9': 'Nine',
    '8': 'Eight', '7': 'Seven', '6': 'Six', '5': 'Five', '4': 'Four', '3': 'Three', '2': 'Two'
  };
  var SUIT_NAMES = { s: 'Spades', h: 'Hearts', d: 'Diamonds', c: 'Clubs' };

  var SERIF = 'Georgia, "Times New Roman", "Palatino", serif';

  var uidCounter = 0;

  /* --- Suit glyphs, drawn centered on (0,0), extent roughly -48..48 -------- */

  var SUIT_PATHS = {
    s: 'M0 -46 C 8 -31 21 -18 32 -7 C 45 6 41 25 26 27.5 C 16.5 29 8.5 23.5 4 16.5 ' +
       'C 5 28 9.5 35 16 42 L -16 42 C -9.5 35 -5 28 -4 16.5 C -8.5 23.5 -16.5 29 -26 27.5 ' +
       'C -41 25 -45 6 -32 -7 C -21 -18 -8 -31 0 -46 Z',
    h: 'M0 42 C -5 29.5 -21 18 -32.5 6 C -45 -7 -44.5 -26.5 -29.5 -34.5 ' +
       'C -17.5 -41 -5 -34.5 0 -22.5 C 5 -34.5 17.5 -41 29.5 -34.5 ' +
       'C 44.5 -26.5 45 -7 32.5 6 C 21 18 5 29.5 0 42 Z',
    d: 'M0 -47 C 8 -30.5 19 -15 33 0 C 19 15 8 30.5 0 47 C -8 30.5 -19 15 -33 0 C -19 -15 -8 -30.5 0 -47 Z'
  };
  var CLUB_STEM = 'M -13 42 C -6.5 33.5 -4.5 25 -4.5 13 L 4.5 13 C 4.5 25 6.5 33.5 13 42 Z';

  function svgEl(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) {
          n.setAttribute(k, String(attrs[k]));
        }
      }
    }
    return n;
  }

  function suitColor(suit) {
    return (suit === 'h' || suit === 'd') ? RED : INK;
  }

  /* Returns a <g> containing the suit glyph, centered on (0,0). */
  function pip(suit, color) {
    var g = svgEl('g', { fill: color });
    if (suit === 'c') {
      g.appendChild(svgEl('circle', { cx: 0, cy: -21.5, r: 17.5 }));
      g.appendChild(svgEl('circle', { cx: -17, cy: 4.5, r: 17.5 }));
      g.appendChild(svgEl('circle', { cx: 17, cy: 4.5, r: 17.5 }));
      g.appendChild(svgEl('path', { d: CLUB_STEM }));
    } else {
      g.appendChild(svgEl('path', { d: SUIT_PATHS[suit] }));
    }
    return g;
  }

  function placePip(parent, suit, color, x, y, scale, rotated) {
    var g = pip(suit, color);
    var t = 'translate(' + x + ' ' + y + ') scale(' + scale + ')';
    if (rotated) t += ' rotate(180)';
    g.setAttribute('transform', t);
    parent.appendChild(g);
  }

  /* --- Pip layouts for 2..10 (authentic arrangements, bottom half mirrored) */

  var XL = 32, XC = 50, XR = 68;
  var PIP_LAYOUTS = {
    '2': [[XC, 32], [XC, 108]],
    '3': [[XC, 32], [XC, 70], [XC, 108]],
    '4': [[XL, 32], [XR, 32], [XL, 108], [XR, 108]],
    '5': [[XL, 32], [XR, 32], [XC, 70], [XL, 108], [XR, 108]],
    '6': [[XL, 32], [XR, 32], [XL, 70], [XR, 70], [XL, 108], [XR, 108]],
    '7': [[XL, 32], [XR, 32], [XC, 51], [XL, 70], [XR, 70], [XL, 108], [XR, 108]],
    '8': [[XL, 32], [XR, 32], [XC, 51], [XL, 70], [XR, 70], [XC, 89], [XL, 108], [XR, 108]],
    '9': [[XL, 32], [XR, 32], [XL, 57.3], [XR, 57.3], [XC, 70], [XL, 82.7], [XR, 82.7], [XL, 108], [XR, 108]],
    'T': [[XL, 32], [XR, 32], [XC, 44.6], [XL, 57.3], [XR, 57.3], [XL, 82.7], [XR, 82.7], [XC, 95.4], [XL, 108], [XR, 108]]
  };

  /* --- Corner indices ------------------------------------------------------ */

  function cornerGroup(rank, suit, color) {
    var g = svgEl('g');
    var label = rank === 'T' ? '10' : rank;
    var text = svgEl('text', {
      x: 11.5, y: 23,
      'text-anchor': 'middle',
      'font-family': SERIF,
      'font-weight': '700',
      'font-size': label === '10' ? 15.5 : 20,
      fill: color
    });
    if (label === '10') text.setAttribute('letter-spacing', '-1.5');
    text.textContent = label;
    g.appendChild(text);
    placePip(g, suit, color, 11.5, 34, 0.115, false);
    return g;
  }

  /* --- Court card ornaments ------------------------------------------------ */

  function courtOrnament(rank, color) {
    var g = svgEl('g');
    if (rank === 'K') {
      /* Crown */
      g.appendChild(svgEl('path', {
        d: 'M38.5 45 L37.5 34 L44 39.5 L50 31 L56 39.5 L62.5 34 L61.5 45 Z',
        fill: GOLD, stroke: color, 'stroke-width': 0.9, 'stroke-linejoin': 'round'
      }));
      g.appendChild(svgEl('rect', { x: 38, y: 44.4, width: 24, height: 2.4, rx: 1.2, fill: GOLD, stroke: color, 'stroke-width': 0.7 }));
      g.appendChild(svgEl('circle', { cx: 50, cy: 30.2, r: 1.7, fill: GOLD, stroke: color, 'stroke-width': 0.7 }));
    } else if (rank === 'Q') {
      /* Tiara with jewels */
      g.appendChild(svgEl('path', {
        d: 'M39 45.5 Q 50 31.5 61 45.5 Z',
        fill: GOLD, stroke: color, 'stroke-width': 0.9, 'stroke-linejoin': 'round'
      }));
      g.appendChild(svgEl('circle', { cx: 39.4, cy: 44.4, r: 2, fill: GOLD, stroke: color, 'stroke-width': 0.7 }));
      g.appendChild(svgEl('circle', { cx: 60.6, cy: 44.4, r: 2, fill: GOLD, stroke: color, 'stroke-width': 0.7 }));
      g.appendChild(svgEl('path', {
        d: 'M50 32.5 L53 36.5 L50 40.5 L47 36.5 Z',
        fill: color, stroke: GOLD, 'stroke-width': 0.8
      }));
    } else {
      /* Jack: plume/leaf */
      g.appendChild(svgEl('path', {
        d: 'M50 31.5 C 42.5 37 42 45 50 47.5 C 58 45 57.5 37 50 31.5 Z',
        fill: GOLD, stroke: color, 'stroke-width': 0.9, 'stroke-linejoin': 'round'
      }));
      g.appendChild(svgEl('path', {
        d: 'M50 34.5 L50 45.5', stroke: color, 'stroke-width': 0.9, fill: 'none', 'stroke-linecap': 'round'
      }));
    }
    return g;
  }

  function buildCourt(svg, rank, suit, color) {
    var pid = 'pk-hatch-' + (++uidCounter);
    var defs = svgEl('defs');
    var pat = svgEl('pattern', {
      id: pid, patternUnits: 'userSpaceOnUse', width: 7, height: 7, patternTransform: 'rotate(45)'
    });
    pat.appendChild(svgEl('rect', { x: 0, y: 0, width: 7, height: 1.3, fill: color, 'fill-opacity': 0.06 }));
    defs.appendChild(pat);
    svg.appendChild(defs);

    var tint = (suit === 'h' || suit === 'd') ? 'rgba(192,57,43,0.05)' : 'rgba(35,42,51,0.045)';

    /* Framed panel */
    svg.appendChild(svgEl('rect', {
      x: 18, y: 24, width: 64, height: 92, rx: 6, fill: tint, stroke: color, 'stroke-width': 1.3
    }));
    svg.appendChild(svgEl('rect', {
      x: 18, y: 24, width: 64, height: 92, rx: 6, fill: 'url(#' + pid + ')'
    }));
    svg.appendChild(svgEl('rect', {
      x: 21.5, y: 27.5, width: 57, height: 85, rx: 4, fill: 'none',
      stroke: GOLD, 'stroke-width': 0.9, 'stroke-opacity': 0.85
    }));

    /* Medallion */
    svg.appendChild(svgEl('circle', {
      cx: 50, cy: 72, r: 24, fill: 'none', stroke: GOLD, 'stroke-width': 1.1,
      'stroke-dasharray': '2.6 3.1'
    }));
    svg.appendChild(svgEl('circle', {
      cx: 50, cy: 72, r: 20.5, fill: FACE_BG, stroke: color, 'stroke-width': 1.4
    }));
    var letter = svgEl('text', {
      x: 50, y: 72, dy: '0.36em', 'text-anchor': 'middle',
      'font-family': SERIF, 'font-weight': '700', 'font-size': 27, fill: color
    });
    letter.textContent = rank;
    svg.appendChild(letter);

    /* Rank ornament above medallion */
    svg.appendChild(courtOrnament(rank, color));

    /* Small suit pips inside frame, top-left upright / bottom-right rotated */
    placePip(svg, suit, color, 27.5, 35, 0.085, false);
    placePip(svg, suit, color, 72.5, 105, 0.085, true);

    /* Tiny suit pip below the medallion */
    placePip(svg, suit, color, 50, 104.5, 0.07, false);
  }

  /* --- Face + back builders ------------------------------------------------ */

  function baseSvg() {
    var svg = svgEl('svg', {
      viewBox: '0 0 100 140',
      preserveAspectRatio: 'xMidYMid meet',
      'aria-hidden': 'true',
      focusable: 'false'
    });
    return svg;
  }

  function buildFace(rank, suit) {
    var color = suitColor(suit);
    var svg = baseSvg();

    svg.appendChild(svgEl('rect', {
      x: 0.75, y: 0.75, width: 98.5, height: 138.5, rx: 8.5,
      fill: FACE_BG, stroke: 'rgba(30,36,44,0.22)', 'stroke-width': 1.2
    }));

    /* Corner indices: top-left, and rotated copy bottom-right */
    svg.appendChild(cornerGroup(rank, suit, color));
    var br = cornerGroup(rank, suit, color);
    br.setAttribute('transform', 'rotate(180 50 70)');
    svg.appendChild(br);

    if (rank === 'A') {
      placePip(svg, suit, color, 50, 70, 0.62, false);
      if (suit === 's') {
        /* Ace of spades gets the traditional flourish ring */
        svg.appendChild(svgEl('circle', {
          cx: 50, cy: 70, r: 36, fill: 'none', stroke: GOLD,
          'stroke-width': 1, 'stroke-dasharray': '1.6 4.2', 'stroke-opacity': 0.9
        }));
      }
    } else if (rank === 'K' || rank === 'Q' || rank === 'J') {
      buildCourt(svg, rank, suit, color);
    } else {
      var layout = PIP_LAYOUTS[rank];
      for (var i = 0; i < layout.length; i++) {
        var x = layout[i][0], y = layout[i][1];
        placePip(svg, suit, color, x, y, 0.155, y > 70);
      }
    }
    return svg;
  }

  function buildBack() {
    var svg = baseSvg();
    var pid = 'pk-lattice-' + (++uidCounter);

    var defs = svgEl('defs');
    var pat = svgEl('pattern', {
      id: pid, patternUnits: 'userSpaceOnUse', width: 11, height: 11, patternTransform: 'rotate(45)'
    });
    pat.appendChild(svgEl('rect', { x: 0, y: 0, width: 11, height: 11, fill: BACK_RED }));
    pat.appendChild(svgEl('rect', { x: 0, y: 0, width: 11, height: 1.4, fill: '#a24250' }));
    pat.appendChild(svgEl('rect', { x: 0, y: 0, width: 1.4, height: 11, fill: '#a24250' }));
    pat.appendChild(svgEl('circle', { cx: 6.2, cy: 6.2, r: 1.1, fill: BACK_RED_DK }));
    defs.appendChild(pat);
    svg.appendChild(defs);

    /* Cream border card */
    svg.appendChild(svgEl('rect', {
      x: 0.75, y: 0.75, width: 98.5, height: 138.5, rx: 8.5,
      fill: FACE_BG, stroke: 'rgba(30,36,44,0.25)', 'stroke-width': 1.2
    }));
    /* Deep red field with lattice */
    svg.appendChild(svgEl('rect', { x: 5.5, y: 5.5, width: 89, height: 129, rx: 5, fill: BACK_RED }));
    svg.appendChild(svgEl('rect', { x: 5.5, y: 5.5, width: 89, height: 129, rx: 5, fill: 'url(#' + pid + ')' }));
    /* Gold inner frame */
    svg.appendChild(svgEl('rect', {
      x: 9, y: 9, width: 82, height: 122, rx: 3.5, fill: 'none',
      stroke: GOLD, 'stroke-width': 1.1, 'stroke-opacity': 0.9
    }));
    svg.appendChild(svgEl('rect', {
      x: 12, y: 12, width: 76, height: 116, rx: 2.5, fill: 'none',
      stroke: GOLD, 'stroke-width': 0.5, 'stroke-opacity': 0.55
    }));

    /* Central medallion: ellipse + sunburst */
    svg.appendChild(svgEl('ellipse', {
      cx: 50, cy: 70, rx: 25, ry: 37, fill: BACK_RED_DK, 'fill-opacity': 0.85,
      stroke: GOLD, 'stroke-width': 1.3
    }));
    var rays = svgEl('g', { stroke: GOLD, 'stroke-width': 1, 'stroke-opacity': 0.55, 'stroke-linecap': 'round' });
    for (var i = 0; i < 12; i++) {
      var a = (i * 30) * Math.PI / 180;
      rays.appendChild(svgEl('line', {
        x1: 50 + Math.cos(a) * 7, y1: 70 + Math.sin(a) * 7,
        x2: 50 + Math.cos(a) * 19, y2: 70 + Math.sin(a) * 19
      }));
    }
    svg.appendChild(rays);
    svg.appendChild(svgEl('circle', { cx: 50, cy: 70, r: 3.4, fill: GOLD }));
    svg.appendChild(svgEl('ellipse', {
      cx: 50, cy: 70, rx: 29.5, ry: 42, fill: 'none',
      stroke: GOLD, 'stroke-width': 0.7, 'stroke-opacity': 0.6, 'stroke-dasharray': '1.4 3.4'
    }));

    /* Corner dots */
    var corners = [[14.5, 14.5], [85.5, 14.5], [14.5, 125.5], [85.5, 125.5]];
    for (var j = 0; j < corners.length; j++) {
      svg.appendChild(svgEl('circle', { cx: corners[j][0], cy: corners[j][1], r: 1.6, fill: GOLD, 'fill-opacity': 0.85 }));
    }
    return svg;
  }

  /* --- Code parsing / element assembly ------------------------------------- */

  function parseCode(code) {
    if (typeof code !== 'string') return null;
    var c = code.trim();
    if (c.length === 3 && c.slice(0, 2) === '10') c = 'T' + c.charAt(2); /* tolerate "10h" */
    if (c.length !== 2) return null;
    var rank = c.charAt(0).toUpperCase();
    var suit = c.charAt(1).toLowerCase();
    if (!RANKS[rank] || !SUITS[suit]) return null;
    return { rank: rank, suit: suit, code: rank + suit };
  }

  function clearFaceClasses(el) {
    el.classList.remove('face-down', 'suit-s', 'suit-h', 'suit-d', 'suit-c');
  }

  /* Renders face or back into an existing .card element. */
  function setFace(el, code, faceDown) {
    var parsed = parseCode(code);
    while (el.firstChild) el.removeChild(el.firstChild);
    clearFaceClasses(el);
    if (faceDown || !parsed) {
      el.classList.add('face-down');
      el.removeAttribute('data-card');
      el.setAttribute('aria-label', 'Face-down card');
      el.appendChild(buildBack());
    } else {
      el.classList.add('suit-' + parsed.suit);
      el.setAttribute('data-card', parsed.code);
      el.setAttribute('aria-label', RANK_NAMES[parsed.rank] + ' of ' + SUIT_NAMES[parsed.suit]);
      el.appendChild(buildFace(parsed.rank, parsed.suit));
    }
  }

  function el(code, opts) {
    opts = opts || {};
    var div = document.createElement('div');
    div.className = 'card' + (opts.small ? ' small' : '');
    div.setAttribute('role', 'img');
    var parsed = parseCode(code);
    setFace(div, code, !!opts.faceDown || !parsed);
    return div;
  }

  function prefersReduced() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  /* Flip a face-down card over to show `code`. Returns a Promise. */
  function flip(cardEl, code) {
    return new Promise(function (resolve) {
      if (!cardEl || !cardEl.classList) { resolve(); return; }
      var settled = false;
      var finish = function () {
        if (settled) return;
        settled = true;
        resolve();
      };
      if (prefersReduced() || typeof cardEl.animate !== 'function') {
        setFace(cardEl, code, false);
        finish();
        return;
      }
      var half = 150;
      var easeIn = 'cubic-bezier(0.55, 0, 0.85, 0.55)';
      var easeOut = 'cubic-bezier(0.15, 0.45, 0.45, 1)';
      try {
        var a1 = cardEl.animate(
          [
            { transform: 'perspective(700px) rotateY(0deg)' },
            { transform: 'perspective(700px) rotateY(90deg)' }
          ],
          { duration: half, easing: easeIn, fill: 'forwards' }
        );
        var swapped = false;
        var secondHalf = function () {
          if (swapped) return;
          swapped = true;
          setFace(cardEl, code, false);
          try {
            var a2 = cardEl.animate(
              [
                { transform: 'perspective(700px) rotateY(-90deg)' },
                { transform: 'perspective(700px) rotateY(0deg)' }
              ],
              { duration: half, easing: easeOut }
            );
            a2.onfinish = function () {
              try { a1.cancel(); } catch (e) { /* noop */ }
              finish();
            };
            a2.oncancel = a2.onfinish;
          } catch (e) {
            try { a1.cancel(); } catch (e2) { /* noop */ }
            finish();
          }
        };
        a1.onfinish = secondHalf;
        a1.oncancel = secondHalf;
        /* Safety net: never leave the caller hanging. */
        setTimeout(function () {
          secondHalf();
          finish();
        }, half * 2 + 250);
      } catch (e) {
        setFace(cardEl, code, false);
        finish();
      }
    });
  }

  window.CardsUI = {
    el: el,
    flip: flip
  };
})();
