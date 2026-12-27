// The wizard (cyan cloak, face lost in the hood, no feet) and his projectiles -> img/sprites/wizard.png
import { Bmp, C, R, Sheet, md, rng, lerp } from './lib.js';
import { OL } from './items.js';

const CL = R('012 023 034 045 156 367 577');           // cloak: dark -> light
const CLT = R('011 012 023 034 045 145 256');          // tired: drained, darker
const HAND = [md('000'), md('102'), md('213'), md('324')];
const ROPE = [md('432'), md('654'), md('776')];
const WH = C('#ffffff'), CY = md('277'), CY2 = md('577'), VI = [md('204'), md('415'), md('536'), md('757')];
const W = 80, H = 84, CX = 40, CY0 = 39;                // anchor = (CX, CY0)

const POSE = {
  idle:   { near: [[-3, 8], [3, 13]],   far: [[3, 8], [9, 11]] },
  cast0:  { near: [[-5, 6], [0, 9]],    far: [[-1, 7], [5, 8]] },
  cast1:  { near: [[7, 3], [16, 1]],    far: [[7, 0], [15, -3]] },
  up0:    { near: [[-7, 0], [-9, -9]],  far: [[7, -1], [11, -9]] },
  up1:    { near: [[-5, -6], [-6, -17]], far: [[5, -6], [9, -17]] },
  tired:  { near: [[-1, 9], [-1, 18]],  far: [[3, 9], [5, 18]] },
  taunt:  { near: [[7, 7], [15, 1]],    far: [[7, 7], [3, 12]] },
  taunt2: { near: [[7, 6], [14, -2]],   far: [[7, 7], [3, 12]] },
  hurt:   { near: [[-8, -3], [-13, -10]], far: [[9, -4], [15, -10]] },
};

function glow(b, x, y, n) {            // n = 1..3
  x = Math.round(x); y = Math.round(y);
  const pts = n >= 3 ? [[0, 0, WH], [1, 0, WH], [-1, 0, WH], [0, 1, WH], [0, -1, WH], [2, 0, CY2], [-2, 0, CY2], [0, 2, CY2], [0, -2, CY2], [1, 1, CY2], [-1, -1, CY2], [1, -1, CY2], [-1, 1, CY2], [3, 0, VI[2]], [-3, 0, VI[2]], [0, 3, VI[2]], [0, -3, VI[2]], [2, 2, VI[1]], [-2, -2, VI[1]], [2, -2, VI[1]], [-2, 2, VI[1]], [4, 0, VI[1]], [0, -4, VI[1]], [0, 4, VI[1]], [-4, 0, VI[1]]]
    : n === 2 ? [[0, 0, WH], [1, 0, CY2], [-1, 0, CY2], [0, 1, CY2], [0, -1, CY2], [2, 0, VI[2]], [-2, 0, VI[2]], [0, 2, VI[2]], [0, -2, VI[2]], [1, 1, VI[1]], [-1, -1, VI[1]], [1, -1, VI[1]], [-1, 1, VI[1]]]
      : [[0, 0, CY2], [1, 0, VI[2]], [-1, 0, VI[2]], [0, 1, VI[2]], [0, -1, VI[2]]];
  for (const [dx, dy, c] of pts) b.px(x + dx, y + dy, c);
}

/** p: pose, ph (cloth phase 0..3), dy, lean, hood:[dx,dy], eyes, glow, ramp, shrug, hem (extra length) */
function wiz(p) {
  const { pose = 'idle', ph = 0, dy = 0, lean = 0, hood = [0, 0], eyes = 'on', glowN = 1, ramp = CL, shrug = 0, breath = 0 } = p;
  const P = POSE[pose]; const b = new Bmp(W, H);
  const shY = 37 + dy - shrug, nearS = [CX - 3 + lean, shY], farS = [CX + 5 + lean, shY - 1];
  const hands = [];
  // ---- sleeve + hand
  const arm = (S, seg, far) => { const t = new Bmp(W, H); const pts = [S, [S[0] + seg[0][0], S[1] + seg[0][1]], [S[0] + seg[1][0], S[1] + seg[1][1]]];
    let tot = 0; const L = []; for (let i = 0; i < 2; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); L.push(l); tot += l; }
    let acc = 0; for (let i = 0; i < 2; i++) { const n = Math.ceil(L[i] * 2); for (let k = 0; k <= n; k++) { const q = k / n, d = (acc + L[i] * q) / tot, r = 2.6 + d * 3.2; t.ellipse(lerp(pts[i][0], pts[i + 1][0], q), lerp(pts[i][1], pts[i + 1][1], q), r, r, 1); } acc += L[i]; }
    // shade the sleeve: light from upper-left, deep fold shadow lower-right
    const s = t.clone(); const base = far ? 2 : 3;
    t.each((x, y, c) => { if (!c) return; let i = base; if (!s.get(x - 1, y) || !s.get(x, y - 1)) i = base + 2; else if (!s.get(x - 2, y) || !s.get(x, y - 2)) i = base + 1; if (!s.get(x + 1, y) || !s.get(x, y + 1)) i = base - 2; else if (!s.get(x + 2, y) || !s.get(x, y + 2)) i = base - 1; return ramp[Math.max(0, Math.min(6, i))]; });
    // cuff opening + hand
    const w = pts[2], e = pts[1], dl = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1, ux = (w[0] - e[0]) / dl, uy = (w[1] - e[1]) / dl;
    const ox = w[0] + ux * 3.5, oy = w[1] + uy * 3.5;
    t.ellipse(ox, oy, 2.2 + Math.abs(uy) * 2.2, 2.2 + Math.abs(ux) * 2.2, ramp[0]);
    t.outline(OL);
    const hx = ox + ux * 2.5, hy = oy + uy * 2.5; t.ellipse(hx, hy, 2, 2, HAND[1]);
    const droop = pose === 'tired';
    for (const a of droop ? [-0.25, 0.1, 0.45] : [-0.6, -0.1, 0.4, 0.85]) { const ca = Math.cos(a), sa = Math.sin(a), fx = ux * ca - uy * sa, fy = ux * sa + uy * ca; const len = droop ? 4 : 5;
      t.line(hx, hy, hx + fx * len, hy + fy * len, HAND[1]); t.px(hx + fx * len, hy + fy * len, HAND[3]); t.px(hx + fx * (len - 2), hy + fy * (len - 2), HAND[2]); }
    t.px(hx, hy, HAND[2]);
    { const s2 = t.clone(); t.each((x, y, c) => { if (c) return; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nb = s2.get(x + ax, y + ay); if (nb === HAND[1] || nb === HAND[2] || nb === HAND[3]) return HAND[0]; } }); }
    hands.push([hx + ux * 5, hy + uy * 5]);
    b.blit(t, 0, 0); };
  arm(farS, P.far, true);
  // ---- robe body
  const robe = new Bmp(W, H); const top = shY - 5, hemY = 59 + dy, cxAt = t => CX + 1 + lean * (1 - t) - 5 * t * t + Math.sin(ph * Math.PI / 2 + t * 2) * 1.2 * t;
  const hwAt = t => (t < 0.42 ? lerp(11.5 + breath, 8.5, Math.pow(t / 0.42, 0.8)) : lerp(8.5, 15, Math.pow((t - 0.42) / 0.58, 1.25)));
  for (let y = top; y <= hemY + 16; y++) { const t = Math.min(1, (y - top) / (hemY - top)), cx = cxAt(t), hw = hwAt(t);
    for (let x = Math.floor(cx - hw - 14); x <= Math.ceil(cx + hw); x++) { const below = Math.max(0, y - hemY); const u = (x + below * 0.75 - (cx - hw)) / (2 * hw); if (u > 1 || u < 0) continue;
      if (below > 0) { // tattered hem, swept back; the rear tatters trail longest
        const tri = v => Math.abs(((v % 1) + 1) % 1 - 0.5) * 2; const tat = 1 + 6 * tri(u * 3.4 + ph * 0.17 + 0.25) + (u < 0.45 ? (0.45 - u) * 15 : 0);
        if (below > tat) continue; }
      const v = 1 - Math.abs(u - 0.27) / 0.73; let l = 1.2 + v * 3.6;
      const fs = Math.max(0, (t - 0.3) / 0.7);
      for (const rg of [0.16, 0.4, 0.62, 0.84]) { const d = (u - rg - Math.sin(ph * Math.PI / 2 + rg * 9) * 0.02) * 2 * hw; if (d >= 0 && d < 1.3) l += 1.3 * fs; else if (d >= 1.3 && d < 3) l -= 1.6 * fs; }
      if (y > hemY - 1) l -= 0.6;
      robe.px(x, y, ramp[Math.max(0, Math.min(6, Math.round(l)))]); } }
  // mantle: a short cape over the shoulders
  for (let y = top - 2; y <= top + 9; y++) { const t = (y - top + 2) / 11, hw = lerp(7, 13.5 + breath, Math.pow(t, 0.6)), cx = CX + 1 + lean;
    for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) { const u = (x - (cx - hw)) / (2 * hw); const zig = y === top + 9 ? ((x + ph) % 4 < 2) : true; if (!zig) continue;
      let l = 5.4 - u * 3.6 - (t > 0.8 ? 1 : 0); robe.px(x, y, ramp[Math.max(1, Math.min(6, Math.round(l)))]); } }
  for (let x = CX - 12 + lean; x <= CX + 14 + lean; x++) if (robe.get(x, top + 10)) robe.px(x, top + 10, ramp[0]);
  b.blit(robe, 0, 0);
  // rope belt with hanging ends
  const wy = top + Math.round((hemY - top) * 0.42); { const cx = cxAt(0.42), hw = hwAt(0.42);
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) { b.pxOn(x, wy, (x % 3) ? ROPE[1] : ROPE[2]); b.pxOn(x, wy + 1, ROPE[0]); }
    const kx = Math.round(cx + 3); b.rect(kx, wy - 1, 3, 3, ROPE[1]); b.px(kx, wy - 1, ROPE[2]); b.px(kx + 2, wy + 1, ROPE[0]);
    for (let i = 0; i < 8; i++) { b.px(kx + Math.round(Math.sin((i + ph) * 0.8) * 0.8), wy + 2 + i, i % 2 ? ROPE[1] : ROPE[0]); if (i < 6) b.px(kx + 2 + Math.round(Math.sin((i + ph + 2) * 0.8) * 0.8), wy + 2 + i, i % 2 ? ROPE[0] : ROPE[1]); } b.px(kx, wy + 10, ROPE[2]); b.px(kx + 2, wy + 8, ROPE[2]); }
  // ---- hood
  const hx = CX + 1 + lean + hood[0], hy = 24 + dy + hood[1];
  const hd = new Bmp(W, H); const HP = pts => pts.map(([x, y]) => [hx + x, hy + y]);
  hd.poly(HP([[-9, 9], [-12, 1], [-10, -8], [-5, -19], [3, -13], [10, -7], [10, 2], [6, 9]]), 1);
  hd.each((x, y, c) => { if (!c) return; const u = (x - (hx - 12)) / 22, v = (y - (hy - 19)) / 28; let l = 5.7 - u * 2.4 - v * 2.6; if (u > 0.8) l -= 1; return ramp[Math.max(1, Math.min(6, Math.round(l)))]; });
  // creases running down from the peak
  for (let i = 0; i < 12; i++) { hd.pxOn(hx - 5 + Math.round(i * 0.45), hy - 17 + i, ramp[2]); if (i > 3) hd.pxOn(hx - 8 + Math.round(i * 0.2), hy - 13 + i * 1.6, ramp[3]); }
  // the opening: a tall dark arch under the overhanging brow
  const ox = hx + 5, oy = hy - 1;
  hd.poly(HP([[5, -10], [10, -6], [10, 2], [6, 8], [1, 8], [-1, 2], [0, -5]]), ramp[1]);
  hd.poly(HP([[5, -8], [9, -5], [9, 2], [6, 7], [2, 7], [0, 2], [1, -4]]), C('#000000'));
  for (let i = 0; i < 5; i++) hd.pxOn(hx + 5 + i, hy - 10 + Math.round(i * 0.8), ramp[5]);                // brow edge catches the light
  hd.pxOn(hx + 4, hy - 10, ramp[6]); hd.pxOn(hx + 10, hy - 5, ramp[4]); hd.pxOn(hx + 10, hy - 4, ramp[3]);
  if (eyes === 'on') { hd.px(ox - 2, oy - 1, CY2); hd.px(ox + 2, oy - 1, CY2); hd.px(ox - 2, oy, CL[4]); hd.px(ox + 2, oy, CL[4]); }
  if (eyes === 'hot') { hd.px(ox - 2, oy - 1, WH); hd.px(ox + 2, oy - 1, WH); hd.px(ox - 2, oy, CY2); hd.px(ox + 2, oy, CY2); hd.px(ox - 3, oy - 2, CL[4]); hd.px(ox + 3, oy - 2, CL[4]); }
  if (eyes === 'squint') { hd.px(ox - 3, oy - 1, CY2); hd.px(ox - 2, oy - 2, CY2); hd.px(ox - 1, oy - 1, CY2); hd.px(ox + 1, oy - 1, CY2); hd.px(ox + 2, oy - 2, CY2); hd.px(ox + 3, oy - 1, CY2); }
  if (eyes === 'dim') { hd.px(ox - 2, oy, CL[2]); hd.px(ox + 2, oy, CL[2]); }
  if (eyes === 'wide') { hd.rect(ox - 3, oy - 2, 2, 2, WH); hd.rect(ox + 2, oy - 2, 2, 2, WH); }
  hd.outline(OL); b.blit(hd, 0, 0);
  arm(nearS, P.near, false);
  b.outline(OL);
  if (glowN) for (const [gx, gy] of hands) glow(b, gx, gy, glowN);
  return { b, hands };
}

const fr = b => [b, CX, CY0];

function vanish(src, i) {
  const b = src.clone(), r = rng(99), thr = (i + 1) / 6.2;
  const noise = (x, y) => { let h = ((x >> 1) * 374761393 + (y >> 1) * 668265263) >>> 0; h = ((h ^ (h >> 13)) * 1274126177) >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
  b.each((x, y, c) => { if (!c) return; const n = noise(x, y) * 0.75 + (1 - (y - 12) / 70) * 0.25 + (i === 5 ? -0.2 : 0); if (n < thr - 0.12) return 0; if (n < thr) return c === OL ? CL[4] : (noise(x + 7, y) < 0.5 ? CY2 : WH); });
  if (i >= 2) b.each((x, y, c) => (c === OL ? (noise(x + 3, y + 5) < 0.6 ? VI[1] : CL[3]) : undefined));
  // wisps curling upward
  for (let k = 0; k < 4 + i * 2; k++) { const x0 = 22 + r() * 34, y0 = 70 - r() * 50 - i * 5, len = 4 + r() * 5, dir = r() < 0.5 ? -1 : 1;
    for (let s = 0; s < len; s++) { const x = x0 + Math.sin(s * 0.9) * 2 * dir, y = y0 - s; b.px(x, y, s < 1 ? WH : s < len * 0.5 ? CY2 : s < len * 0.8 ? CL[4] : VI[2]); } }
  if (i === 5) for (let k = 0; k < 6; k++) glow(b, 26 + r() * 28, 20 + r() * 40, 1);
  return b;
}

function burst(b, cx, cy, n, len, seed) { const r = rng(seed);
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + r() * 0.5, l = len * (0.5 + r() * 0.5); for (let s = 3; s < l; s++) { const x = cx + Math.cos(a) * s, y = cy + Math.sin(a) * s; const c = s < l * 0.35 ? WH : s < l * 0.6 ? CY2 : s < l * 0.85 ? CY : VI[2]; b.px(x, y, c); if (s < l * 0.5) b.px(x + 1, y, c); } }
  glow(b, cx, cy, 3); }

function heap() {          // the empty cloak, crumpled on the floor
  const b = new Bmp(W, H); const gy = CY0 + 33;
  const t = new Bmp(W, H);
  for (let x = 18; x <= 62; x++) { const u = (x - 18) / 44; const h = 3 + 7 * Math.sin(Math.PI * u) + 2.5 * Math.sin(u * 17) + (u > 0.5 && u < 0.8 ? 4 : 0);
    for (let y = gy - Math.round(h); y <= gy; y++) { let l = 3.6 - u * 1.8 - (gy - y < 2 ? 1.5 : 0) + Math.sin(u * 17 + 1.2) * 1.3; t.px(x, y, CL[Math.max(1, Math.min(6, Math.round(l)))]); } }
  // the hood lying on top, opening empty
  t.poly([[42, gy - 13], [52, gy - 15], [58, gy - 8], [54, gy - 3], [44, gy - 4]], CL[3]); t.poly([[43, gy - 12], [51, gy - 14], [50, gy - 9], [45, gy - 8]], CL[4]);
  t.ellipse(53, gy - 8, 3, 3.6, C('#000000')); t.px(50, gy - 10, CL[6]); t.px(51, gy - 12, CL[6]);
  // rope
  for (let i = 0; i < 9; i++) t.pxOn(26 + i, gy - 4 - Math.round(Math.sin(i * 0.7) * 1.5), i % 2 ? ROPE[1] : ROPE[2]);
  t.outline(OL); b.blit(t, 0, 0); return b;
}
function squash(src, sy, extraY = 0) { const b = new Bmp(W, H), base = CY0 + 33; b.each((x, y) => { const yy = Math.round(base - (base - y) / sy) ; return src.get(x, yy) || undefined; }); return b; }

// ---------------------------------------------------------------- projectiles
function orb(f, big) {
  const S = big ? 28 : 18, r0 = big ? 11 : 6.5, b = new Bmp(S, S), c = S / 2 - 0.5; const a0 = f * Math.PI / 2;
  b.each((x, y) => { const dx = x - c, dy = y - c, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx) + a0; const wob = Math.sin(th * 5) * (big ? 0.9 : 0.5); const rr = r0 + wob;
    if (d > rr + 1) return; if (d > rr) return VI[0]; if (d > rr - (big ? 2 : 1.2)) return VI[1]; if (d > rr - (big ? 4 : 2.4)) return VI[2]; if (d > rr - (big ? 6.5 : 4)) return CY; if (d > rr - (big ? 9 : 5.2)) return CY2; return WH; });
  // swirl inside
  for (let s = 0; s < (big ? 16 : 8); s++) { const th = a0 + s * 0.45, d = (big ? 1 : 0.5) + s * (big ? 0.5 : 0.42); b.pxOn(c + Math.cos(th) * d, c + Math.sin(th) * d, s < 3 ? WH : s < (big ? 10 : 5) ? CY2 : VI[3]); }
  // sparks thrown off
  for (let k = 0; k < (big ? 4 : 2); k++) { const th = a0 * 1.3 + k * (big ? 1.57 : 3.14) + 0.6, d = r0 + (big ? 2.2 : 1.6); b.px(c + Math.cos(th) * d, c + Math.sin(th) * d, k % 2 ? CY2 : VI[3]); }
  return [b, S >> 1, S >> 1];
}
function rain(f) {
  const b = new Bmp(14, 28);
  // falling lance: bright tip at the bottom, tail breaking up above
  for (let y = 0; y < 26; y++) { const t = y / 25, hw = t > 0.85 ? (1 - t) / 0.15 * 2.6 : 0.6 + t * 2.4; const gap = y < 12 && ((y + f * 2) % 5) === 0; if (gap) continue;
    for (let x = 0; x < 14; x++) { const d = Math.abs(x - 6.5); if (d > hw + 1.2) continue; b.px(x, y + 1, d > hw + 0.2 ? (t < 0.3 ? VI[0] : VI[1]) : d > hw - 0.9 ? (t < 0.3 ? VI[1] : VI[2]) : d > hw - 1.9 ? CY : t > 0.5 ? WH : CY2); } }
  for (const [x, y] of [[2, 6 + f * 2], [11, 2 + f * 3], [1, 15 + f], [12, 12 + ((f * 3) % 5)]]) b.px(x, y, VI[3]);
  b.px(6, 26, WH); b.px(7, 26, WH); b.px(6, 27, CY2); b.px(7, 27, CY2);
  return [b, 7, 14];
}
function mark(f) {
  const b = new Bmp(26, 10);
  b.each((x, y) => { const u = (x - 12.5) / 12, v = (y - 5.5) / 3.6, q = u * u + v * v; if (q > 1) return; if (q > 0.72) return f ? WH : CY2; if (q > 0.45) return ((x + f) % 2) ? VI[2] : 0; if (q < 0.1) return f ? CY2 : VI[3]; });
  for (const x of [1, 24]) b.px(x, 5, VI[2]); if (f) { b.px(12, 1, WH); b.px(13, 1, WH); }
  return [b, 13, 'bottom'];
}

export async function build() {
  const sh = new Sheet('wizard', 512); sh.scale = 4; sh.maxW = 330;
  const base = wiz({}).b;
  sh.add('wizard.idle', [0, 1, 2, 3].map(i => fr(wiz({ ph: i, dy: [0, 0, 1, 1][i], glowN: 1 + (i % 2) }).b)), { fps: 6 });
  sh.add('wizard.taunt', [0, 1, 2, 3].map(i => fr(wiz({ pose: i % 2 ? 'taunt2' : 'taunt', ph: i, shrug: i % 2 ? 2 : 0, hood: [-1, i % 2 ? -2 : -1], eyes: 'squint', glowN: 0 }).b)), { fps: 10 });
  sh.add('wizard.cast', [fr(wiz({ pose: 'cast0', ph: 1, lean: -2, glowN: 2, eyes: 'hot' }).b), fr(wiz({ pose: 'cast1', ph: 2, lean: 3, glowN: 3, eyes: 'hot', hood: [1, 0] }).b), fr(wiz({ pose: 'cast1', ph: 3, lean: 2, glowN: 1, hood: [1, 0] }).b)], { fps: 10, loop: false });
  sh.add('wizard.castup', [fr(wiz({ pose: 'up0', ph: 1, glowN: 2, eyes: 'hot' }).b), fr(wiz({ pose: 'up1', ph: 2, dy: -1, glowN: 3, eyes: 'hot', hood: [-1, -1] }).b), fr(wiz({ pose: 'up1', ph: 3, glowN: 2, hood: [-1, -1] }).b)], { fps: 10, loop: false });
  sh.add('wizard.tired', [0, 1, 2, 3].map(i => { const up = [0, 1, 1, 0][i]; const { b } = wiz({ pose: 'tired', ph: 0, dy: 4 - up, hood: [3, 4 + up], eyes: 'dim', glowN: 0, ramp: CLT, breath: up, lean: 2 });
    // breath puffs + sweat
    const px = CX + 13, py = 30 + 4; if (i === 1) { b.px(px, py, md('555')); b.px(px + 1, py - 1, md('555')); } if (i === 2) { b.px(px + 2, py - 1, md('666')); b.px(px + 3, py - 2, md('666')); b.px(px + 3, py, md('555')); b.px(px + 5, py - 2, md('444')); } if (i === 3) { b.px(px + 5, py - 3, md('444')); b.px(px + 7, py - 2, md('333')); }
    return fr(b); }), { fps: 5 });
  const hurt = wiz({ pose: 'hurt', ph: 2, lean: -4, hood: [-3, -1], eyes: 'wide', glowN: 0 }).b;
  { const s = hurt.clone(); hurt.each((x, y, c) => { if (c) return; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (s.get(x + ax, y + ay) === OL) return WH; }); }
  for (const [x, y] of [[58, 26], [61, 30], [19, 22], [16, 27]]) { hurt.px(x, y, WH); hurt.px(x + 1, y - 1, WH); hurt.px(x + 2, y - 2, md('770')); }
  sh.add('wizard.hurt', [fr(hurt)], { fps: 1 });
  sh.add('wizard.vanish', [0, 1, 2, 3, 4, 5].map(i => fr(vanish(base, i))), { fps: 12, loop: false });
  // defeat
  const plain = wiz({ pose: 'hurt', ph: 1, lean: -3, hood: [-3, -1], eyes: 'wide', glowN: 0 }).b;
  const d0 = plain.clone(); burst(d0, CX + 2, 42, 7, 14, 5);
  const d1 = wiz({ pose: 'hurt', ph: 3, lean: -2, hood: [-2, -2], eyes: 'off', glowN: 3 }).b; burst(d1, CX + 4, 23, 9, 22, 8); burst(d1, CX, 46, 10, 26, 3);
  const d2 = squash(wiz({ pose: 'tired', ph: 2, hood: [2, 4], eyes: 'off', glowN: 0 }).b, 0.8); burst(d2, CX + 2, 40, 12, 30, 12); burst(d2, CX + 6, 30, 6, 14, 2);
  const d3 = squash(wiz({ pose: 'tired', ph: 0, hood: [3, 6], eyes: 'off', glowN: 0, ramp: CLT }).b, 0.55); burst(d3, CX + 3, 52, 8, 18, 21);
  const d4 = squash(wiz({ pose: 'tired', ph: 1, hood: [4, 8], eyes: 'off', glowN: 0, ramp: CLT }).b, 0.32); for (const [x, y] of [[30, 50], [48, 44], [40, 38]]) glow(d4, x, y, 1);
  sh.add('wizard.defeat', [d0, d1, d2, d3, d4, heap()].map(fr), { fps: 8, loop: false });
  sh.add('orb.fly', [0, 1, 2, 3].map(f => orb(f, false)), { fps: 14 });
  sh.add('orb.big', [0, 1, 2, 3].map(f => orb(f, true)), { fps: 14 });
  sh.add('rain.fall', [0, 1, 2, 3].map(rain), { fps: 14, trim: false });
  sh.add('rain.mark', [0, 1].map(mark), { fps: 10 });
  return sh;
}
