// Hand-lettered capitals in the manner of the comic's own lettering ("THE ULTIMATE BATTLE STARTS HERE").
// Every glyph is a handful of pen strokes on a 100-unit cap height; the strokes are turned into filled
// brush outlines (round ends, a little thinner on the horizontals) and cached as Path2D.
//   measureText(str, { size, weight, slant })                       -> width
//   drawText(ctx, str, x, y, { size, color, align, outline, outlineWidth, alpha, weight, slant }) -> width
// y is the baseline, size sits like a font size (cap height = size / 1.35).

const CAP = 100, EM = 135, GAP = 12, SPACE = 40, WIDE = 1.13;

// Strokes: 'x,y x,y ...' with y up from the baseline. Prefix '~' = smooth curve through the points,
// 'o' = smooth closed loop, none = straight segments with round corners. A single point is a dot.
const G = {
  A: [62, '0,0 31,100 62,0', '13,33 49,33'],
  B: [50, '0,0 0,100', '~0,100 26,99 43,79 28,56 0,53', '~0,53 34,51 51,28 34,2 0,0'],
  C: [56, '~55,80 41,97 22,97 4,72 2,36 16,7 38,1 57,18'],
  D: [58, '0,0 0,100', '~0,100 26,98 52,76 58,46 48,18 24,2 0,0'],
  E: [48, '0,0 0,100', '0,100 48,100', '0,52 37,52', '0,0 50,0'],
  F: [46, '0,0 0,100', '0,100 48,100', '0,52 36,52'],
  G: [60, '~55,82 40,98 21,96 4,72 2,36 16,7 38,1 56,12 60,30', '60,30 60,47 35,47'],
  H: [56, '0,0 0,100', '56,0 56,100', '0,52 56,52'],
  I: [4, '2,0 2,100'],
  J: [42, '~42,100 42,34 36,10 20,0 5,8 0,28'],
  K: [53, '0,0 0,100', '51,100 0,43', '19,62 54,0'],
  L: [44, '0,100 0,0 46,0'],
  M: [76, '0,0 7,100 38,28 69,100 76,0'],
  N: [58, '0,0 0,100 58,0 58,100'],
  O: [66, 'o33,100 11,91 0,50 11,9 33,0 55,9 66,50 55,91'],
  P: [49, '0,0 0,100', '~0,100 30,99 49,76 32,50 0,47'],
  Q: [66, 'o33,100 11,91 0,50 11,9 33,0 55,9 66,50 55,91', '40,24 68,-9'],
  R: [53, '0,0 0,100', '~0,100 30,99 47,78 31,55 0,52', '21,53 54,0'],
  S: [50, '~47,84 33,98 15,96 3,79 11,60 37,43 49,24 39,5 19,1 0,17'],
  T: [56, '0,100 56,100', '28,100 28,0'],
  U: [56, '~0,100 0,36 8,11 28,0 48,11 56,36 56,100'],
  V: [60, '0,100 30,0 60,100'],
  W: [86, '0,100 21,0 43,70 65,0 86,100'],
  X: [56, '1,100 55,0', '55,100 1,0'],
  Y: [56, '0,100 28,47 56,100', '28,47 28,0'],
  Z: [54, '1,100 53,100 0,0 55,0'],
  0: [50, 'o25,100 7,89 0,50 7,11 25,0 43,11 50,50 43,89'],
  1: [24, '0,77 22,100 22,0'],
  2: [48, '~2,76 11,94 27,100 42,91 45,72 31,46 0,0', '0,0 50,0'],
  3: [48, '~2,85 16,99 33,98 45,80 35,59 17,53', '~17,53 39,47 49,27 38,6 19,0 0,14'],
  4: [52, '39,0 39,100 0,33 54,33'],
  5: [48, '44,100 8,100 4,56', '~4,56 24,63 43,52 49,29 38,7 18,0 0,13'],
  6: [48, '~44,97 22,85 6,58 2,27 13,5 31,0 46,13 47,36 34,52 15,49 3,33'],
  7: [48, '0,100 50,100 17,0'],
  8: [48, 'o24,100 9,92 6,75 24,55 42,75 39,92', 'o24,55 4,41 2,18 24,0 46,18 44,41'],
  9: [48, '~45,67 34,51 15,48 2,64 2,85 16,100 33,98 45,82 47,52 39,21 22,3 4,5'],
  '.': [4, '2,4'], ',': [10, '8,7 6,-3 0,-16'], '!': [4, '2,100 2,30', '2,4'],
  '?': [44, '~1,78 10,95 26,100 41,90 42,71 24,50 22,29', '22,4'],
  "'": [6, '5,102 1,76'], '"': [24, '5,102 1,76', '23,102 19,76'],
  ':': [4, '2,60', '2,8'], ';': [10, '8,60', '8,8 6,-3 0,-16'],
  '-': [34, '0,44 34,44'], '+': [46, '0,46 46,46', '23,23 23,69'], '/': [40, '0,-6 40,106'],
  '(': [20, '~20,110 5,82 0,50 5,18 20,-10'], ')': [20, '~0,110 15,82 20,50 15,18 0,-10'],
  '%': [62, '6,0 56,100', 'o11,100 2,92 2,74 11,66 20,74 20,92', 'o51,34 42,26 42,8 51,0 60,8 60,26'],
  '&': [60, '~60,2 16,68 13,86 24,100 36,91 33,73 7,38 3,15 18,0 37,3 58,42'],
  '#': [64, '14,0 24,100', '40,0 50,100', '4,67 64,67', '0,33 60,33'],
  '=': [42, '0,60 42,60', '0,30 42,30'], '*': [40, '20,96 20,50', '0,84 40,62', '40,84 0,62'],
  '<': [40, '40,84 0,47 40,10'], '>': [40, '0,84 40,47 0,10'], '_': [50, '0,-8 50,-8'],
  '\u2022': [10, '5,46 5,47'],
  '\u2190': [84, '2,48 84,48', '32,78 2,48 32,18'], '\u2192': [84, '0,48 82,48', '52,78 82,48 52,18'],
  '\u2191': [56, '28,0 28,100', '2,70 28,100 54,70'], '\u2193': [56, '28,100 28,0', '2,30 28,0 54,30'],
};
// Second drawings of the commonest letters (same advance), so repeats do not look stamped.
const ALT = {
  E: [48, '2,100 0,0 51,3', '1,99 46,103', '1,50 35,55'],
  T: [56, '0,97 57,103', '30,100 27,0'],
  A: [62, '~1,0 14,46 33,101', '33,101 61,0', '12,31 51,36'],
  O: [66, 'o36,100 13,93 1,56 8,13 30,0 54,6 66,44 58,88'],
  S: [50, '~48,82 32,99 13,94 4,76 14,59 36,46 48,27 41,6 20,0 1,14'],
  N: [58, '1,0 0,99 57,2 59,100'],
};
const UP = { '\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"', '\u2013': '-', '\u2014': '-', '\u2026': '.' };

const strokeWidth = weight => 11 + (Math.max(1, Math.min(3, weight || 1)) - 1) * 5.5;

function parse(s) {
  const kind = s[0] === '~' ? 'smooth' : s[0] === 'o' ? 'loop' : 'line';
  const pts = (kind === 'line' ? s : s.slice(1)).split(' ').map(p => p.split(',').map(Number));
  return { kind, pts };
}
function spline(pts, closed) {
  const n = pts.length, out = [], at = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const steps = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 4));
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(a => .5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
// One brush stroke -> outline appended to `path`. Coordinates are flipped to y-down here.
function brush(path, pts, hw, closed) {
  const n = pts.length;
  if (n === 1) { path.moveTo(pts[0][0] + hw * 1.12, -pts[0][1]); path.arc(pts[0][0], -pts[0][1], hw * 1.12, 0, Math.PI * 2); path.closePath(); return; }
  const L = [], Rr = [], ang = [];
  let len = 0; const acc = [0];
  for (let i = 1; i < n; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(len); }
  for (let i = 0; i < n; i++) {
    const a = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)], b = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
    const th = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); ang.push(th);
    let w = hw * (.84 + .16 * Math.abs(Math.sin(th)));                               // thinner on the horizontals
    if (!closed) { const e = Math.min(acc[i], len - acc[i]) / Math.max(1, Math.min(len * .5, hw * 2.2)); w *= .86 + .14 * Math.min(1, e); }
    const nx = Math.sin(th) * w, ny = -Math.cos(th) * w, x = pts[i][0], y = -pts[i][1];
    L.push([x + nx, y + ny, w]); Rr.push([x - nx, y - ny]);
  }
  path.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) path.lineTo(L[i][0], L[i][1]);
  if (closed) { path.closePath(); path.moveTo(Rr[n - 1][0], Rr[n - 1][1]); for (let i = n - 2; i >= 0; i--) path.lineTo(Rr[i][0], Rr[i][1]); path.closePath(); return; }
  const e = n - 1;
  path.arc(pts[e][0], -pts[e][1], L[e][2], ang[e] - Math.PI / 2, ang[e] + Math.PI / 2, false);
  for (let i = n - 1; i >= 0; i--) path.lineTo(Rr[i][0], Rr[i][1]);
  path.arc(pts[0][0], -pts[0][1], L[0][2], ang[0] + Math.PI / 2, ang[0] + Math.PI * 1.5, false);
  path.closePath();
}

const glyphCache = new Map();
function glyph(def, weight, name) {
  const key = name + '|' + weight;
  let p = glyphCache.get(key);
  if (!p) {
    p = new Path2D(); const hw = strokeWidth(weight) / 2;
    for (let i = 1; i < def.length; i++) {
      const { kind, pts } = parse(def[i]);
      for (const q of pts) q[0] *= WIDE;
      if (kind === 'line') {
        if (pts.length === 1) brush(p, pts, hw);
        else for (let k = 1; k < pts.length; k++) {                                // a hand never draws a dead straight line
          const a = pts[k - 1], b = pts[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const bow = (hash(name.charCodeAt(0) + i * 31, k + name.length * 7) - .5) * Math.min(3.4, len * .05);
          const mid = [(a[0] + b[0]) / 2 - (b[1] - a[1]) / len * bow, (a[1] + b[1]) / 2 + (b[0] - a[0]) / len * bow];
          brush(p, spline([a, mid, b], false), hw);
        }
      } else brush(p, spline(pts, kind === 'loop'), hw, kind === 'loop');
    }
    glyphCache.set(key, p);
  }
  return p;
}
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const lineCache = new Map();
function layout(str, weight) {
  str = String(str);
  const key = weight + '|' + str;
  let L = lineCache.get(key);
  if (L) return L;
  const sw = strokeWidth(weight), path = new Path2D(), seen = {};
  let x = 0, first = true;
  for (let i = 0; i < str.length; i++) {
    let ch = str[i]; ch = UP[ch] || ch.toUpperCase();
    if (ch === ' ' || ch === '\u00a0') { x += SPACE; continue; }
    if (!G[ch]) ch = '?';
    let def = G[ch], name = ch;
    const nth = seen[ch] = (seen[ch] || 0) + 1;
    if (ALT[ch] && nth % 2 === 0) { def = ALT[ch]; name = ch + '2'; }
    const gw = def[0] * WIDE;
    if (!first) x += GAP; first = false;
    const code = ch.charCodeAt(0), r1 = hash(code, i) - .5, r2 = hash(i, code + 7) - .5, r3 = hash(code + 3, i * 5) - .5;
    const wide = def[0] > 12, rot = wide ? r1 * .06 : r1 * .03, sc = 1 + r3 * .05;
    const cx = x + sw / 2 + gw / 2, cos = Math.cos(rot) * sc, sin = Math.sin(rot) * sc;
    // rotate/scale about the middle of the letter at half cap height, then nudge off the baseline
    const m = new DOMMatrix([cos, sin, -sin, cos, cx - cos * (gw / 2) + sin * (-CAP / 2), -CAP / 2 - sin * (gw / 2) - cos * (-CAP / 2) + r2 * 4]);
    path.addPath(glyph(def, weight, name), m);
    x += gw + sw;
  }
  // trailing spaces count, so type-on text does not jitter
  L = { path, width: x };
  if (lineCache.size > 500) { let k = 0; for (const key of lineCache.keys()) { lineCache.delete(key); if (++k >= 120) break; } }
  lineCache.set(key, L);
  return L;
}

export function measureText(str, o = {}) {
  const size = o.size ?? 32;
  return layout(str, Math.round((o.weight || 1) * 4) / 4).width * size / EM;
}

export function drawText(ctx, str, x, y, o = {}) {
  const { size = 32, color = '#fff', align = 'left', outline, outlineWidth = 6, alpha = 1, weight = 1, slant = 0 } = o;
  const L = layout(str, Math.round(weight * 4) / 4), s = size / EM, w = L.width * s;
  if (!w || alpha <= 0) return w;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, y);
  ctx.transform(s, 0, -slant * s, s, 0, 0);
  if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = outlineWidth / s; ctx.lineJoin = 'round'; ctx.stroke(L.path); }
  ctx.fillStyle = color; ctx.fill(L.path, 'nonzero');
  ctx.restore();
  return w;
}
