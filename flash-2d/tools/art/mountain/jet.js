// The friendly jet that shot the pyramid down: white and teal with a touch of red, drawn nose towards us and seen from a little below,
// at nine sizes: from a glint in the distance to the ones whose underside fills the top of the picture as it passes overhead. Every size is its own drawing of one simple
// solid model: turned further nose-up and banked a little differently each time, then filled in flat tones.
import { Bmp, R, md, polyEach } from './kit.js';

const MAT = { white: R('445 556 667 777'), belly: R('334 445 556 667'), teal: R('032 043 054 165'), red: R('401 601 701'), glass: R('012 023 034 165'), dark: R('112 112 223'), grey: R('334 445 556') };
// width in px, nose-up pitch, bank (degrees)
const SIZES = [[8, 30, -6], [13, 30, -8], [21, 30, -9], [37, 32, -10], [66, 32, -9], [126, 30, -6], [238, 28, -4], [336, 26, -2]];

function model() {
  const P = [], add = (mat, pts, plate = false) => P.push({ mat, pts, plate });
  // fuselage: rings from the nose back
  const rings = [[9, 0.01, 0.01, -0.1], [8.1, 0.28, 0.25, -0.08], [7, 0.55, 0.5, -0.05], [4.5, 1.0, 0.9, 0], [1.5, 1.35, 1.05, 0], [-2.5, 1.5, 1.0, 0], [-6.5, 1.35, 0.9, 0], [-8.5, 1.05, 0.75, 0]], N = 10;
  const ring = ([z, rx, ry, yc]) => Array.from({ length: N }, (_, i) => { const a = (i + 0.5) / N * Math.PI * 2; return [Math.sin(a) * rx, yc + Math.cos(a) * ry, z]; });
  for (let k = 0; k < rings.length - 1; k++) { const A = ring(rings[k]), B = ring(rings[k + 1]);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, top = i === N - 1 || i === 0 || i === N - 2, under = i === 4;
      add(k === 0 ? 'red' : top && (k === 2 || k === 3) ? 'glass' : under && k >= 3 ? 'teal' : i >= 3 && i <= 5 ? 'belly' : 'white', [A[i], A[j], B[j], B[i]]); } }
  add('dark', ring(rings[7]).reverse());
  for (const s of [-1, 1]) {
    // wing, its teal tip, the flap along its trailing edge
    add('white', [[1.3 * s, -0.15, 2.2], [5.7 * s, -0.15, -2.1], [5.7 * s, -0.15, -4.4], [1.3 * s, -0.15, -4.6]], true);
    add('teal', [[5.7 * s, -0.15, -2.1], [7.3 * s, -0.15, -3.6], [7.3 * s, -0.15, -5.2], [5.7 * s, -0.15, -5.2]], true);
    add('grey', [[1.3 * s, -0.15, -4.6], [5.7 * s, -0.15, -4.4], [5.7 * s, -0.15, -5.2], [1.3 * s, -0.15, -5.7]], true);
    add('teal', [[1.2 * s, -0.16, 2.2], [1.9 * s, -0.16, 1.5], [1.9 * s, -0.16, -4.6], [1.2 * s, -0.16, -4.6]], true);
    // tailplane and canted fin with a red tip
    add('white', [[1.2 * s, -0.1, -6.0], [3.7 * s, -0.1, -7.8], [3.7 * s, -0.1, -9.0], [1.2 * s, -0.1, -8.6]], true);
    add('white', [[1.0 * s, 0.8, -4.8], [1.65 * s, 2.7, -6.6], [1.65 * s, 2.7, -8.5], [1.0 * s, 0.8, -8.2]], true);
    add('red', [[1.65 * s, 2.7, -6.6], [1.9 * s, 3.5, -7.3], [1.9 * s, 3.5, -8.7], [1.65 * s, 2.7, -8.5]], true);
    // intake under the wing root: dark mouth, pale box behind it
    add('dark', [[1.1 * s, -0.25, 3.3], [2.1 * s, -0.25, 3.3], [2.1 * s, -1.05, 3.3], [1.1 * s, -1.05, 3.3]], true);
    add('belly', [[1.1 * s, -1.05, 3.3], [2.1 * s, -1.05, 3.3], [2.0 * s, -0.95, -5.5], [1.1 * s, -0.95, -5.5]], true);
    add('grey', [[2.1 * s, -0.25, 3.3], [2.1 * s, -1.05, 3.3], [2.0 * s, -0.95, -5.5], [2.0 * s, -0.25, -5.5]], true);
    // a store under each wing
    add('grey', [[3.5 * s, -0.4, -0.6], [4.0 * s, -0.4, -0.9], [4.0 * s, -0.4, -4.0], [3.5 * s, -0.4, -4.0]], true);
  }
  return P;
}

function render(width, pitchDeg, bankDeg) {
  const P = model(), s = width / 14.6, th = pitchDeg * Math.PI / 180, be = bankDeg * Math.PI / 180, cb = Math.cos(be), sb = Math.sin(be), ct = Math.cos(th), st = Math.sin(th);
  const tf = ([x, y, z]) => { const x1 = x * cb - y * sb, y1 = x * sb + y * cb; return [x1 * s, -(y1 * ct + z * st) * s, -y1 * st + z * ct]; };   // screen x, screen y (down), depth towards us
  const big = width > 50, tail = big ? (width > 200 ? 5.5 : width > 100 ? 6.5 : 4.5) : 0;
  const all = P.map(p => ({ ...p, q: p.pts.map(tf) })), extra = big ? [[7.3, -0.15, -5.2 - tail], [-7.3, -0.15, -5.2 - tail], [0.6, 0, -8.5 - 4], [-0.6, 0, -8.5 - 4]].map(tf) : [];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of [...all.flatMap(p => p.q), ...extra]) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
  const W = Math.ceil(x1 - x0) + 6, H = Math.ceil(y1 - y0) + 6, ox = 3 - x0, oy = 3 - y0, b = new Bmp(W, H), S = q => [q[0] + ox, q[1] + oy];
  if (big) {   // what it leaves behind it: thin vapour off the wingtips, and the glow of two engines
    for (const sgn of [-1, 1]) { const a = S(tf([7.3 * sgn, -0.15, -5.2])), e = S(tf([7.3 * sgn, -0.15, -5.2 - tail])), n = Math.max(6, Math.round(Math.hypot(e[0] - a[0], e[1] - a[1])));
      for (let i = 0; i <= n; i++) { const u = i / n, wd = width > 200 ? (u < 0.4 ? 2 : 1) : 1; if ((u > 0.45 && i % 4 === 0) || (u > 0.75 && i % 2 === 0)) continue; b.rect(Math.round(a[0] + (e[0] - a[0]) * u - wd / 2), Math.round(a[1] + (e[1] - a[1]) * u), wd, 1, md(u < 0.3 ? '556' : u < 0.65 ? '445' : '334')); }
      const c = tf([0.6 * sgn, 0, -8.5]), l = tf([0.6 * sgn - 0.55, 0, -8.5]), r2 = tf([0.6 * sgn + 0.55, 0, -8.5]);
      for (const [len, wd, col] of [[4, 1, '054'], [3, 0.72, '165'], [1.9, 0.42, '577'], [0.9, 0.2, '777']]) { const tip = tf([0.6 * sgn, 0, -8.5 - len]); polyEach(b, [S([c[0] + (l[0] - c[0]) * wd * 1.6, c[1] + (l[1] - c[1]) * wd * 1.6]), S([c[0] + (r2[0] - c[0]) * wd * 1.6, c[1] + (r2[1] - c[1]) * wd * 1.6]), S(tip)], () => md(col)); } }
  }
  const L = [-0.3, -0.35, 0.89];
  all.sort((p, q) => p.q.reduce((a, v) => a + v[2], 0) / p.q.length - q.q.reduce((a, v) => a + v[2], 0) / q.q.length);
  for (const p of all) { const [a, c, d] = p.q, ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const ln = Math.hypot(nx, ny, nz) || 1; nx /= ln; ny /= ln; nz /= ln;
    if (nz < 0) { if (!p.plate) { nx = -nx; ny = -ny; nz = -nz; if (nz < 0.02) continue; } else { nx = -nx; ny = -ny; nz = -nz; } }
    if (!p.plate && nz < 0.02) continue;
    const ramp = MAT[p.mat], lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), col = ramp[Math.min(ramp.length - 1, Math.round((0.25 + 0.75 * lit) * (ramp.length - 1)))];
    polyEach(b, p.q.map(S), () => col); }
  if (width > 30) b.outline(md('112'));
  return b;
}

export function makeJet() {
  const glint = Bmp.map(['..t..', '.tWt.', 'tWWWt', '.tWt.', '..t..'], { t: md('165'), W: md('777') });
  const frames = [glint, ...SIZES.map(([w, p, k]) => { const f = render(w, p, k), bb = f.bounds(); return f.crop(bb.x, bb.y, bb.w, bb.h); })];
  // small ones in a row along the top, the two big ones underneath
  let x = 0, rowH = 0; const cells = []; for (let i = 0; i < 7; i++) { cells.push([x, 0, frames[i].w, frames[i].h]); x += frames[i].w + 1; rowH = Math.max(rowH, frames[i].h); }
  const w7 = frames[7], w8 = frames[8]; cells.push([0, rowH + 1, w7.w, w7.h], [0, rowH + 2 + w7.h, w8.w, w8.h]);
  const b = new Bmp(Math.max(x, w7.w, w8.w), rowH + 2 + w7.h + w8.h); frames.forEach((f, i) => b.blit(f, cells[i][0], cells[i][1]));
  return { bmp: b, cells };
}
