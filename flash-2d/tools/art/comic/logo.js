// The FLASH lettering: block letters on one grid (height 100, stroke 24) with evenly spaced jags down every
// edge, a jagged yellow surround, black ink and 90s chrome-blue shading. The same alphabet sets the
// character names.   npx electron tools/canvas.mjs tools/art/comic/logo.js
import { brush, rng } from './ink.js';
const T = 25, H = 100;
// outlines, clockwise, y down; a second ring is a hole
const G = {
  F: { w: 66, p: [[[0, 0], [66, 0], [66, T], [T, T], [T, 40], [56, 40], [56, 64], [T, 64], [T, H], [0, H]]] },
  L: { w: 62, p: [[[0, 0], [T, 0], [T, H - T], [62, H - T], [62, H], [0, H]]] },
  A: { w: 82, p: [[[27, 0], [55, 0], [82, H], [55, H], [50, 80], [32, 80], [27, H], [0, H]], [[41, 32], [36.5, 57], [45.5, 57]]] },
  S: { w: 68, p: [[[0, 0], [68, 0], [68, T], [T, T], [T, 38], [68, 38], [68, H], [0, H], [0, H - T], [43, H - T], [43, 62], [0, 62]]] },
  H: { w: 72, p: [[[0, 0], [T, 0], [T, 38], [47, 38], [47, 0], [72, 0], [72, H], [47, H], [47, 63], [T, 63], [T, H], [0, H]]] },
  T: { w: 68, p: [[[0, 0], [68, 0], [68, T], [46.5, T], [46.5, H], [21.5, H], [21.5, T], [0, T]]] },
  E: { w: 64, p: [[[0, 0], [64, 0], [64, T], [T, T], [T, 38], [56, 38], [56, 61], [T, 61], [T, H - T], [64, H - T], [64, H], [0, H]]] },
  R: { w: 72, p: [[[0, 0], [58, 0], [70, 12], [70, 50], [58, 62], [72, H], [45, H], [34, 65], [T, 65], [T, H], [0, H]], [[T, 23], [T, 43], [46, 43], [46, 23]]] },
  C: { w: 66, p: [[[12, 0], [66, 0], [66, T], [T, T], [T, H - T], [66, H - T], [66, H], [12, H], [0, H - 12], [0, 12]]] },
  O: { w: 70, p: [[[12, 0], [58, 0], [70, 12], [70, H - 12], [58, H], [12, H], [0, H - 12], [0, 12]], [[T, T], [T, H - T], [45, H - T], [45, T]]] },
  N: { w: 74, p: [[[0, 0], [28, 0], [49, 50], [49, 0], [74, 0], [74, H], [47, H], [T, 49], [T, H], [0, H]]] },
  Z: { w: 68, p: [[[0, 0], [68, 0], [68, 27], [32, H - T], [68, H - T], [68, H], [0, H], [0, 73], [36, T], [0, T]]] },
  X: { w: 76, p: [[[0, 0], [29, 0], [38, 28], [47, 0], [76, 0], [54, 50], [76, H], [47, H], [38, 72], [29, H], [0, H], [22, 50]]] },
  I: { w: 25, p: [[[0, 0], [T, 0], [T, H], [0, H]]] },
  K: { w: 74, p: [[[0, 0], [T, 0], [T, 36], [45, 0], [74, 0], [45, 48], [74, H], [45, H], [T, 62], [T, H], [0, H]]] },
};
/** Same outline with teeth: every upright or sloping edge gets jags of one size, all leaning the same way. */
function jag(ring, out, pitch, grow) {
  const n = ring.length, area = ring.reduce((a, p, i) => { const q = ring[(i + 1) % n]; return a + p[0] * q[1] - q[0] * p[1]; }, 0), sgn = area > 0 ? 1 : -1, nrm = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l * sgn, -(b[0] - a[0]) / l * sgn]; };
  // move every edge outward by `grow`, keeping corners sharp
  const P = ring.map((p, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], u = nrm(a, p), v = nrm(p, b), d = 1 + u[0] * v[0] + u[1] * v[1], k = Math.min(1.8, 1 / Math.max(0.35, d)); return [p[0] + (u[0] + v[0]) * grow * k, p[1] + (u[1] + v[1]) * grow * k]; }), R = [];
  P.forEach((a, i) => { const b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), v = nrm(a, b); R.push(a); if (Math.abs(dy) < l * 0.35 || l < pitch * 1.5) { return; } const m = Math.max(2, Math.round(l / pitch)), down = dy > 0; for (let k = 0; k < m; k++) { // tooth: runs out to its point, then cuts straight back; points always aim down
      const at = t => [a[0] + dx * t / m, a[1] + dy * t / m], q = at(down ? k + 0.8 : k + 0.2), s = at(down ? k + 1 : k); if (down) { R.push([q[0] + v[0] * out, q[1] + v[1] * out]); if (k < m - 1) R.push(s); } else { if (k > 0) R.push(s); R.push([q[0] + v[0] * out, q[1] + v[1] * out]); } } });
  return R;
}
function word(text, gap = 11) { let x = 0; const L = []; for (const c of text) { if (c === ' ') { x += 34; continue; } const g = G[c]; const kern = L.length && 'LFT'.includes(text[text.indexOf(c) - 1]) && c === 'A' ? -9 : 0; x += kern; L.push({ g, x }); x += g.w + gap; } return { L, w: x - gap }; }
export function lettering(canvas, text, { h = 400, face = ['#dff6ff', '#58bdf5', '#1b62c9', '#0d2f86'], around = ['#fff27a', '#ffc21a', '#e07b00'], jagIn = 3.4, jagOut = 7, pitch = 12.5, border = 13, slant = 0, seed = 5, plugs = [] } = {}) {
  const { L, w } = word(text), m = border + jagOut + 8, k = h / (H + 2 * m), W = Math.round((w + 2 * m + slant * H) * k), c = canvas(W, h), g = c.getContext('2d'), INK = '#0b0a12'; g.setTransform(k, 0, -slant * k, k, (m + slant * (H + m)) * k, m * k); g.lineJoin = 'miter'; g.miterLimit = 6;
  const path = (rings, off, out, grow) => { const p = new Path2D(); rings.forEach((r, i) => { const R = jag(r, i ? out * 0.6 : out, pitch, i ? grow * (grow > 8 ? 1 : 1) : grow); R.forEach((q, j) => j ? p.lineTo(q[0] + off, q[1]) : p.moveTo(q[0] + off, q[1])); p.closePath(); }); return p; };
  const outer = L.map(({ g: q, x }) => path([q.p[0]], x, jagOut, border)), inner = L.map(({ g: q, x }) => path(q.p, x, jagIn, 0)), grad = (st, y0, y1) => { const a = g.createLinearGradient(0, y0, 0, y1); st.forEach((s, i) => a.addColorStop(i / (st.length - 1), s)); return a; };
  g.save(); g.translate(3.2, 4.2); g.fillStyle = g.strokeStyle = INK; g.lineWidth = 7; outer.forEach(p => { g.stroke(p); g.fill(p); }); g.restore();       // ink and drop
  g.strokeStyle = INK; g.lineWidth = 7; outer.forEach(p => g.stroke(p)); g.fillStyle = grad(around, -border, H + border); outer.forEach(p => g.fill(p)); for (const [a, b, x1, y1] of plugs) g.fillRect(a, b, x1 - a, y1 - b);
  // surround: a lit upper edge and a hatched lower shade
  const clip = new Path2D(); outer.forEach(p => clip.addPath(p)); g.save(); g.clip(clip); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-60, -border - 9, w + 160, 8); const r = rng(seed); g.fillStyle = 'rgba(120,45,0,.55)'; for (let x = -40; x < w + 60; x += 3.1) { const y = H + border + 4, l = 9 + 9 * r(); brush(g, [[x, y], [x + l * 0.34, y - l * 0.5], [x + l * 0.6, y - l]], [2.4, 1.5, 0.1]); } g.restore();
  g.strokeStyle = INK; g.lineWidth = 6.4; inner.forEach(p => g.stroke(p)); g.fillStyle = grad(face, 0, H); inner.forEach(p => g.fill(p, 'evenodd'));
  inner.forEach((p, i) => { g.save(); g.clip(p, 'evenodd'); const x0 = L[i].x, gw = L[i].g.w; g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.moveTo(x0 - 8, 44); for (let q = 0; q <= 12; q++) g.lineTo(x0 - 8 + (gw + 16) * q / 12, 44 + Math.sin((x0 + gw * q / 12) / 26) * 3.4); g.lineTo(x0 + gw + 8, 47.5); for (let q = 12; q >= 0; q--) g.lineTo(x0 - 8 + (gw + 16) * q / 12, 47.4 + Math.sin((x0 + gw * q / 12) / 26) * 3.4); g.fill();     // horizon line of the chrome
    g.fillStyle = '#071a52'; for (let x = x0 - 6; x < x0 + gw + 8; x += 2.9) { const l = 13 + 13 * (0.5 + 0.5 * Math.sin(x / 9)) * (0.8 + 0.4 * r()); brush(g, [[x, H + 5], [x + l * 0.3, H + 5 - l * 0.55], [x + l * 0.5, H + 5 - l]], [2.7, 1.8, 0.1]); }      // feathered shadow at the foot
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2.4; g.translate(1.9, 1.9); g.stroke(p); g.translate(-1.9, -1.9); g.strokeStyle = 'rgba(6,20,70,.55)'; g.lineWidth = 3; g.translate(-1.6, -1.6); g.stroke(p); g.restore(); });
  return c;
}
export default async ({ canvas, save, log, fs, path }) => {
  const webp = (c, p) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(c.toDataURL('image/webp', 0.93).split(',')[1], 'base64')); };
  save(lettering(canvas, 'FLASH', { h: 620, plugs: [[212, 6, 236, 72]] }), 'img/ui/logo.png'); const sub = lettering(canvas, 'THE RACCOON', { h: 230, border: 9, jagOut: 4.5, jagIn: 2.2, pitch: 16, plugs: word('THE RACCOON').L.slice(0, -1).flatMap(({ g: q, x }, i, a) => { const n = word('THE RACCOON').L[i + 1].x; return [...(n - x - q.w < 14 ? [[x + q.w - 4, 4, n + 4, 96]] : []), ...(q === G.C ? [[x + 20, 20, x + 70, 80]] : [])]; }) }); save(sub, 'img/ui/logo_sub.png');
  webp(lettering(canvas, 'FLASH', { h: 620, plugs: [[212, 6, 236, 72]] }), 'img/story2/logo.webp'); webp(sub, 'img/story2/logo_sub.webp');
  const steel = ['#ffffff', '#b9c8dc', '#5f7592', '#273650']; const N = { FLASH: [['#dff6ff', '#58bdf5', '#1b62c9', '#0d2f86']], ZEAN: [['#fff0d8', '#f0a050', '#b3441a', '#57170a']], FOXINA: [['#ffe6ff', '#c98af0', '#7a35bd', '#36105f']], KEENARA: [['#e8fffb', '#5fdccb', '#12857f', '#063c40']] }; for (const [n, [face]] of Object.entries(N)) webp(lettering(canvas, n, { h: 300, face, around: ['#2a2c3a', '#14151f', '#07070c'], border: 9, jagOut: 5, slant: 0.12 }), `img/story2/name_${n.toLowerCase()}.webp`); log('lettering done');
};
