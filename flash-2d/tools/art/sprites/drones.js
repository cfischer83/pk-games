// Zeatoe's drones -> img/sprites/drones.png. One family: orange shells, navy/steel mechanics, a red eye-disc,
// and the blue light-band of the pyramid ships.
import { Bmp, C, R, Sheet, md, rng } from './lib.js';
import { GUN } from './terrain.js';
import { OL, RED } from './items.js';

export const O = R('410 620 730 740 751 764');           // orange: dark -> light
export const NV = R('002 013 024 125 136 247');          // navy / band blue
const [k0, k, d1, d2, m1, m2, l1, hi] = GUN;
const WH = C('#ffffff'), YL = md('770'), YL2 = md('774');
const FLAME = [md('700'), md('730'), md('760'), md('774'), WH];

function eye(b, cx, cy, r, mode = 'on') {
  b.ellipse(cx, cy, r + 1, r + 1, OL);
  if (mode === 'dim') { b.ellipse(cx, cy, r, r, RED[0]); b.px(Math.round(cx - r * 0.4), Math.round(cy - r * 0.4), RED[1]); return; }
  b.ball(cx, cy, r, r, mode === 'hot' ? [RED[2], RED[3], RED[3], RED[4], RED[5]] : [RED[1], RED[2], RED[3], RED[3], RED[4]]);
  b.px(Math.round(cx - r * 0.45), Math.round(cy - r * 0.45), mode === 'hot' ? WH : RED[5]);
}
/** the pyramid ships' blue band with little lights */
function band(b, x0, x1, y, h, ph = 0) {
  for (let x = x0; x <= x1; x++) for (let j = 0; j < h; j++) b.pxOn(x, y + j, j === 0 ? NV[4] : j === h - 1 ? NV[1] : NV[3]);
  for (let x = x0 + 2; x <= x1 - 1; x += 4) b.pxOn(x, y + (h >> 1), ((x >> 2) + ph) % 3 === 0 ? WH : YL);
}
/** fill a polygon and shade it: lit along upper-left edges, dark along lower-right */
function facet(b, pts, [dark, mid, light], { hiTop = true, loBot = true } = {}) {
  const t = new Bmp(b.w, b.h); t.poly(pts, mid);
  t.each((x, y, c) => { if (!c) return; if (hiTop && (!t.get(x, y - 1) || !t.get(x - 1, y))) return light; });
  const s = t.clone(); t.each((x, y, c) => { if (!c) return; if (loBot && (!s.get(x, y + 1) || !s.get(x + 1, y))) return dark; });
  b.blit(t, 0, 0); return b;
}
function flame(b, x, y, len, dir, wide = 3) {     // dir: [dx,dy] unit, drawn as a tapering jet
  for (let i = 0; i < len; i++) { const w = Math.max(1, Math.round(wide * (1 - i / len))); const c = i === 0 ? WH : i < len * 0.35 ? FLAME[3] : i < len * 0.7 ? FLAME[2] : FLAME[1];
    for (let j = -(w >> 1); j <= (w - 1) >> 1; j++) b.px(x + dir[0] * i + (dir[0] ? 0 : j), y + dir[1] * i + (dir[1] ? 0 : j), c); }
}

// ---------------------------------------------------------------- crawler (34 x 24)
function crawler(f) {
  const b = new Bmp(40, 30); const bob = f % 2;
  // treads
  const ty = 19;
  for (let y = ty; y < ty + 8; y++) { const inset = y === ty || y === ty + 7 ? 2 : (y === ty + 1 || y === ty + 6 ? 1 : 0); for (let x = 3 + inset; x <= 35 - inset; x++) b.px(x, y, NV[1]); }
  for (let x = 5; x <= 33; x++) { b.px(x, ty, NV[3]); b.px(x, ty + 7, NV[0]); }
  for (let x = 4; x <= 34; x++) if (((x + f) % 4) === 0) { b.pxOn(x, ty, NV[5]); b.pxOn(x, ty + 1, NV[2]); b.pxOn(x, ty + 7, NV[2]); b.pxOn(x, ty + 6, NV[2]); }
  for (const cx of [8, 19, 30]) { b.ellipse(cx, ty + 3.5, 2.6, 2.6, d1); b.ball(cx, ty + 3.5, 2.2, 2.2, [d2, m1, m2, l1]); b.px(cx + (f % 2), ty + 3 + ((f >> 1) % 2), k0); }
  b.px(13, ty + 4, d2); b.px(14, ty + 4, d2); b.px(24, ty + 4, d2); b.px(25, ty + 4, d2);
  // shell: low dome
  const sy = 17 - bob;
  const dome = new Bmp(40, 30); dome.ball(19, sy, 14, 11.5, [O[0], O[1], O[1], O[2], O[2], O[3], O[3], O[4]], { bias: -0.02 }); dome.px(12, sy - 8, O[5]); dome.px(13, sy - 9, O[5]); dome.px(14, sy - 9, O[5]); dome.px(11, sy - 7, O[5]);
  dome.each((x, y, c) => (y > sy ? 0 : undefined)); b.blit(dome, 0, 0);
  // seam + rivets
  for (let x = 8; x <= 30; x++) { const y = Math.round(sy - 6.4 * Math.sqrt(Math.max(0, 1 - ((x - 19) / 13) ** 2))); if (x % 2 === 0 || x > 22) b.pxOn(x, y + 3, O[1]); }
  b.rect(5, sy, 29, 3, NV[3]); band(b, 5, 33, sy, 3, f);
  b.px(4, sy + 1, NV[1]); b.px(34, sy + 1, NV[1]);
  // eye, looking right
  eye(b, 27, sy - 5, 3, 'on');
  // antenna at the back
  b.line(10, sy - 8, 8 - bob, sy - 14, d2); b.px(8 - bob, sy - 15, f % 2 ? RED[3] : RED[1]); b.px(8 - bob, sy - 14, m2);
  b.outline(OL);
  return [b, 19, 'bottom'];
}

// ---------------------------------------------------------------- sentry (32 x 38)
function limb(b, pts, th, [dark, mid, light]) {
  const t = new Bmp(b.w, b.h);
  for (let i = 0; i + 1 < pts.length; i++) t.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], mid, th);
  const s = t.clone(); t.each((x, y, c) => { if (!c) return; if (!s.get(x - 1, y) && !s.get(x, y - 1)) return light; if (!s.get(x + 1, y) || !s.get(x, y + 1)) return dark; });
  b.blit(t, 0, 0);
}
function sentry(mode, f) {
  const b = new Bmp(48, 46); const gy = 44;                      // feet rest on row gy
  const crouch = mode === 'aim' ? 2 : mode === 'fire' ? 3 : (f % 2);
  const hipx = 17, hipy = 28 + crouch;
  // legs: [knee, foot] for the far then the near leg
  const walk = [[[-5, 7, -6], [5, 6, 5]], [[-2, 6, -1], [3, 7, 1]], [[5, 6, 5], [-5, 7, -6]], [[3, 7, 1], [-2, 6, -1]]];
  const stance = [[-6, 7, -7], [6, 7, 7]];
  const legs = mode === 'walk' ? walk[f] : stance;
  legs.forEach(([kx, ky, fx], i) => { const far = i === 0; const cols = far ? [k, d1, d2] : [d1, m1, l1]; const lift = mode === 'walk' && ((f === 1 && i === 0) || (f === 3 && i === 1)) ? 2 : 0;
    const knee = [hipx + kx - 3, hipy + ky - (mode === 'walk' ? 0 : crouch)], foot = [hipx + fx, gy - 2 - lift];
    limb(b, [[hipx, hipy], knee, foot], 3, cols);
    b.rect(foot[0] - 2, gy - 2 - lift, 8, 3, far ? d1 : m1); b.rect(foot[0] - 2, gy - 2 - lift, 8, 1, far ? d2 : l1); b.rect(foot[0] - 2, gy - lift, 8, 1, k);
    b.ellipse(knee[0] + 1, knee[1] + 1, 2, 2, far ? d1 : NV[3]); if (!far) b.px(knee[0], knee[1], NV[5]); });
  // barrel
  const by = gy - 22, rec = mode === 'fire' ? (f === 0 ? -3 : -1) : 0;
  b.rect(26 + rec, by - 2, 12, 5, NV[2]); b.rect(26 + rec, by - 2, 12, 1, NV[4]); b.rect(26 + rec, by - 1, 12, 1, NV[3]); b.rect(26 + rec, by + 2, 12, 1, NV[0]);
  b.rect(36 + rec, by - 3, 3, 7, m1); b.rect(36 + rec, by - 3, 3, 1, hi); b.rect(36 + rec, by + 3, 3, 1, d1); b.rect(38 + rec, by - 2, 1, 5, d2);
  b.rect(29 + rec, by - 3, 2, 7, d2); b.px(29 + rec, by - 3, l1);
  // body: an angular pod, taller at the back
  const dy = crouch;
  facet(b, [[7, 12 + dy], [20, 8 + dy], [30, 15 + dy], [30, 25 + dy], [24, 31 + dy], [9, 30 + dy], [5, 21 + dy]], [O[1], O[2], O[4]]);
  facet(b, [[8, 12 + dy], [20, 9 + dy], [29, 15 + dy], [14, 17 + dy]], [O[3], O[4], O[5]], { loBot: false });          // lit top plate
  facet(b, [[24, 30 + dy], [29, 25 + dy], [29, 17 + dy], [25, 20 + dy]], [O[0], O[1], O[1]], { hiTop: false });       // shaded front chin
  b.rect(6, 26 + dy, 20, 3, NV[3]); band(b, 7, 24, 26 + dy, 3, f);
  eye(b, 22, 21 + dy, 3, mode === 'walk' ? 'on' : 'hot');
  // back fin / exhaust
  b.rect(3, 15 + dy, 4, 5, d2); b.rect(3, 15 + dy, 4, 1, l1); b.rect(3, 19 + dy, 4, 1, k); b.px(2, 17 + dy, mode === 'walk' ? RED[1] : RED[3]);
  b.line(12, 10 + dy, 11, 5 + dy, d2); b.px(11, 4 + dy, mode === 'aim' && f ? WH : YL);
  // hip joint
  b.ellipse(hipx, hipy, 3, 3, NV[2]); b.px(hipx - 1, hipy - 1, NV[5]); b.px(hipx, hipy - 1, NV[4]);
  b.outline(OL);
  // muzzle effects (no outline)
  const mx = 39 + rec, my = by;
  if (mode === 'aim') { b.px(mx, my, f ? WH : YL2); b.px(mx, my - 1, f ? YL2 : FLAME[1]); b.px(mx, my + 1, f ? YL2 : FLAME[1]); if (f) { b.px(mx + 1, my, YL2); b.px(mx + 2, my - 2, FLAME[2]); b.px(mx + 2, my + 2, FLAME[2]); } }
  if (mode === 'fire') { const n = f === 0 ? 4 : 2; for (let i = 0; i <= n; i++) { b.px(mx + i, my, i < n - 1 ? WH : YL2); if (i < n) { b.px(mx + i, my - 1, i < 2 ? YL2 : FLAME[2]); b.px(mx + i, my + 1, i < 2 ? YL2 : FLAME[2]); } }
    if (f === 0) { for (const [dx, dy2] of [[1, -3], [2, -4], [1, 3], [2, 4], [0, -2], [0, 2]]) b.px(mx + dx, my + dy2, FLAME[2]); b.px(mx + 3, my - 2, FLAME[1]); b.px(mx + 3, my + 2, FLAME[1]); b.px(mx + 5, my, FLAME[2]); } }
  return [b, 18, 46];
}

// ---------------------------------------------------------------- bulwark (40 x 38)
function shieldCol(y, f) { const p = ((y * 2 + f * 5) % 16 + 16) % 16; return p < 2 ? WH : p < 7 ? NV[5] : NV[4]; }
function bulwark(mode, f) {
  const b = new Bmp(54, 46); const gy = 44; const bob = mode === 'move' ? (f === 1 || f === 2 ? 1 : 0) : 0;
  // treads (long, heavy)
  const ty = gy - 9;
  for (let y = ty; y <= gy; y++) { const inset = y === ty || y === gy ? 3 : (y === ty + 1 || y === gy - 1 ? 1 : 0); for (let x = 3 + inset; x <= 33 - inset; x++) b.px(x, y, NV[1]); }
  for (let x = 6; x <= 30; x++) { b.px(x, ty, NV[3]); b.px(x, gy, NV[0]); }
  for (let x = 4; x <= 32; x++) if (((x + (mode === 'move' ? f : 0)) % 4) === 0) { b.pxOn(x, ty, NV[5]); b.pxOn(x, ty + 1, NV[2]); b.pxOn(x, gy, NV[2]); b.pxOn(x, gy - 1, NV[2]); }
  for (const cx of [8, 15, 22, 29]) { b.ellipse(cx, ty + 4.5, 2.8, 2.8, d1); b.ball(cx, ty + 4.5, 2.3, 2.3, [d2, m1, m2, l1]); b.px(cx, ty + 4, k0); }
  // hull
  const hy = 12 + bob;
  facet(b, [[6, hy + 2], [24, hy], [31, hy + 7], [32, ty], [5, ty]], [O[1], O[2], O[4]]);
  facet(b, [[7, hy + 2], [24, hy + 1], [30, hy + 7], [12, hy + 8]], [O[3], O[4], O[5]], { loBot: false });
  facet(b, [[26, hy + 9], [31, hy + 8], [31, ty - 1], [27, ty - 1]], [O[0], O[1], O[1]], { hiTop: false });
  b.rect(6, ty - 4, 26, 3, NV[3]); band(b, 13, 31, ty - 4, 3, f);
  // exposed back: vent block with glowing slats, exhaust stubs
  b.rect(4, hy + 6, 9, ty - hy - 7, NV[1]); b.rect(4, hy + 6, 9, 1, NV[3]); b.rect(4, hy + 6, 1, ty - hy - 7, NV[2]);
  for (let i = 0; i < 4; i++) { const y = hy + 9 + i * 3; b.rect(5, y, 7, 2, k0); b.rect(5, y + 1, 6, 1, mode === 'stun' ? RED[1] : ((i + f) % 2 ? RED[3] : RED[2])); if (mode !== 'stun' && (i + f) % 4 === 0) b.px(6, y + 1, YL); }
  b.rect(1, hy + 8, 3, 3, d2); b.rect(1, hy + 8, 3, 1, l1); b.rect(1, hy + 15, 3, 3, d2); b.rect(1, hy + 15, 3, 1, l1); b.px(1, hy + 10, k); b.px(1, hy + 17, k);
  // sensor head with the eye
  facet(b, [[15, hy - 5], [25, hy - 6], [28, hy + 1], [13, hy + 2]], [NV[1], NV[2], NV[4]]);
  eye(b, 22, hy - 2, 2.6, mode === 'stun' ? 'dim' : 'on');
  // projector arm + emitters
  b.rect(31, hy + 10, 7, 4, d2); b.rect(31, hy + 10, 7, 1, l1); b.rect(31, hy + 13, 7, 1, k);
  b.rect(36, hy - 4, 3, 30, m1); b.rect(36, hy - 4, 1, 30, hi); b.rect(38, hy - 4, 1, 30, d1);
  for (const y of [hy - 6, hy + 25]) { b.rect(35, y, 6, 4, NV[2]); b.rect(35, y, 6, 1, NV[4]); b.rect(35, y + 3, 6, 1, NV[0]); b.px(40, y + 1, mode === 'stun' ? NV[1] : WH); b.px(40, y + 2, mode === 'stun' ? NV[1] : NV[5]); }
  b.outline(OL);
  // energy shield: a tall bowed pane in front
  const sx = y => 43 + Math.round(3.2 * Math.sin(Math.PI * (y - (hy - 8)) / (gy - 1 - (hy - 8))));
  if (mode !== 'stun') for (let y = hy - 9; y <= gy - 1; y++) { const x = sx(y); const end = y < hy - 7 || y > gy - 3;
    b.px(x - 1, y, ((y + f) % 2) ? NV[3] : 0); b.px(x, y, NV[4]); b.px(x + 1, y, shieldCol(y, f)); b.px(x + 2, y, end ? NV[4] : WH); b.px(x + 3, y, end ? 0 : NV[5]); if (!end && (y + f) % 3 === 0) b.px(x + 4, y, NV[4]);
    if ((y + f * 2) % 8 === 0 && !end) { b.px(x - 2, y, NV[3]); b.px(x - 1, y, NV[4]); b.px(x, y, WH); } }
  else { const r = rng(9 + f); for (let y = hy - 8; y <= gy - 1; y++) { const x = sx(y); if (f === 0 && ((y >> 2) % 3 === 0)) { b.px(x + 2, y, NV[3]); if (y % 2) b.px(x + 1, y, NV[2]); } }
    for (const [ex, ey] of [[41, hy - 5], [41, hy + 27]]) { for (let i = 0; i < 4; i++) { const a = r() * 6.28, d = 2 + r() * 3; b.px(ex + Math.cos(a) * d, ey + Math.sin(a) * d, i % 2 ? YL : WH); } }
    // stun stars over the head
    for (let i = 0; i < 3; i++) { const a = (f * 0.9 + i * 2.1); const x = 20 + Math.cos(a) * 8, y = hy - 10 + Math.sin(a) * 2; b.px(x, y, YL); b.px(x - 1, y, YL2); b.px(x + 1, y, YL2); b.px(x, y - 1, YL2); b.px(x, y + 1, YL2); } }
  return [b, 20, 46];
}
function bulwarkTurn() {
  const b = new Bmp(52, 46); const gy = 44, cx = 22, ty = gy - 9, hy = 12;
  // front view: two tread ends, narrow hull, shield seen face-on as a dithered oval
  for (const x0 of [cx - 12, cx + 6]) { b.rect(x0, ty, 7, 10, NV[1]); b.rect(x0, ty, 7, 1, NV[3]); for (let y = ty + 1; y < gy; y += 2) b.rect(x0 + 1, y, 5, 1, NV[2]); b.rect(x0, gy, 7, 1, NV[0]); }
  facet(b, [[cx - 9, hy + 3], [cx + 9, hy + 3], [cx + 11, ty + 1], [cx - 11, ty + 1]], [O[1], O[2], O[4]]);
  facet(b, [[cx - 8, hy + 3], [cx + 8, hy + 3], [cx + 6, hy + 9], [cx - 6, hy + 9]], [O[3], O[4], O[5]], { loBot: false });
  b.rect(cx - 10, ty - 4, 21, 3, NV[3]); band(b, cx - 10, cx + 10, ty - 4, 3, 0);
  facet(b, [[cx - 6, hy - 5], [cx + 6, hy - 5], [cx + 8, hy + 2], [cx - 8, hy + 2]], [NV[1], NV[2], NV[4]]);
  eye(b, cx, hy - 1, 3, 'on');
  b.rect(cx - 3, hy + 12, 7, 6, d2); b.rect(cx - 3, hy + 12, 7, 1, l1); b.px(cx, hy + 15, WH);
  b.outline(OL);
  for (let y = 3; y < gy; y++) for (let x = 4; x < 41; x++) { const u = (x - cx) / 17, v = (y - 23.5) / 20.5, q = u * u + v * v; if (q > 1) continue; if (q > 0.86) b.px(x, y, q > 0.93 ? NV[5] : NV[4]); else if ((x + y) % 4 === 0 && y % 2 === 0) b.px(x, y, NV[4]); }
  b.px(cx - 8, 9, WH); b.px(cx - 9, 10, WH); b.px(cx - 10, 12, WH);
  return [b, cx, 46];
}

// ---------------------------------------------------------------- mine (30 x 30, arcs reach further)
function mine(mode, f) {
  const b = new Bmp(48, 48), cx = 24, cy = 24;
  // prongs on the diagonals
  const tips = [];
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, ux = Math.cos(a), uy = Math.sin(a);
    b.line(cx + ux * 8, cy + uy * 8, cx + ux * 13, cy + uy * 13, m1, 2); const tx = Math.round(cx + ux * 13.5), ty = Math.round(cy + uy * 13.5); tips.push([tx, ty]);
    const lit = mode === 'on' || (mode === 'warn' && f === 1);
    b.rect(tx - 1, ty - 1, 3, 3, lit ? YL : mode === 'warn' ? O[3] : NV[2]); b.px(tx - 1, ty - 1, lit ? WH : mode === 'warn' ? O[5] : NV[4]); }
  // shell
  b.ball(cx, cy, 10.5, 10.5, mode === 'off' ? [O[0], O[1], O[1], O[2], O[2], O[3], O[3], O[4]] : [O[1], O[1], O[2], O[2], O[3], O[3], O[4], O[5]], { bias: -0.02 }); b.px(cx - 5, cy - 6, O[5]); b.px(cx - 4, cy - 7, O[5]); b.px(cx - 6, cy - 5, O[5]);
  for (let x = cx - 11; x <= cx + 11; x++) for (let j = -1; j <= 1; j++) { const y = cy + 2 + j + Math.round(1.6 * Math.sqrt(Math.max(0, 1 - ((x - cx) / 10.5) ** 2))) - 1; b.pxOn(x, y, j === -1 ? NV[4] : j === 1 ? NV[1] : NV[3]); }
  for (let x = cx - 8; x <= cx + 8; x += 4) { const y = cy + 2 + Math.round(1.6 * Math.sqrt(Math.max(0, 1 - ((x - cx) / 10.5) ** 2))) - 1; b.pxOn(x, y, mode === 'off' ? (((x >> 2) + f) % 2 ? YL : NV[5]) : WH); }
  eye(b, cx + 3, cy - 4, 3, mode === 'off' ? 'on' : 'hot');
  b.px(cx - 6, cy + 7, O[0]); b.px(cx - 4, cy + 8, O[0]);
  b.outline(OL);
  if (mode === 'warn') { const r = rng(3 + f); for (const [tx, ty] of tips) { const a = Math.atan2(ty - cy, tx - cx); for (let i = 0; i < 2; i++) { const d = 2 + i * 2 + f; b.px(tx + Math.cos(a + (r() - 0.5)) * d, ty + Math.sin(a + (r() - 0.5)) * d, i ? YL : WH); } } }
  if (mode === 'on') { const r = rng(17 + f * 7);
    const zap = (x0, y0, x1, y1, bulge) => { const n = 5; let px = x0, py = y0; for (let s = 1; s <= n; s++) { const t = s / n; const mx = (x0 + x1) / 2 - cx, my = (y0 + y1) / 2 - cy, ml = Math.hypot(mx, my) || 1;
        let x = x0 + (x1 - x0) * t + (mx / ml) * bulge * Math.sin(Math.PI * t) + (s < n ? (r() - 0.5) * 5 : 0), y = y0 + (y1 - y0) * t + (my / ml) * bulge * Math.sin(Math.PI * t) + (s < n ? (r() - 0.5) * 5 : 0);
        const t2 = new Bmp(48, 48); t2.line(px, py, x, y, WH); t2.outline(YL2); b.blit(t2, 0, 0, { under: true }); b.line(px, py, x, y, WH); px = x; py = y; } };
    for (let i = 0; i < 4; i++) { if ((i + f) % 4 === 3) continue; const [x0, y0] = tips[i], [x1, y1] = tips[(i + 1) % 4]; zap(x0, y0, x1, y1, 5 + r() * 3); }
    // outward forks
    for (let i = 0; i < 4; i++) { if ((i + f) % 2) continue; const [tx, ty] = tips[i]; const a = Math.atan2(ty - cy, tx - cx) + (r() - 0.5); zap(tx, ty, tx + Math.cos(a) * 7, ty + Math.sin(a) * 7, 0); }
    // corona pixels on the shell
    for (let i = 0; i < 6; i++) { const a = r() * 6.28; b.px(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, i % 2 ? WH : YL2); } }
  return [b, cx, cy];
}

// ---------------------------------------------------------------- hornet (30 x 24): inverted little pyramid under a rotor
function hornet(f) {
  const b = new Bmp(38, 32), cx = 18;
  // rotor mast + hub
  b.rect(cx - 1, 6, 2, 4, d2); b.px(cx - 1, 6, l1); b.rect(cx - 2, 5, 4, 2, NV[2]); b.px(cx - 2, 5, NV[4]);
  // shell: apex down
  facet(b, [[5, 10], [31, 10], [cx + 1, 26], [cx - 1, 26]], [O[1], O[2], O[4]]);
  facet(b, [[cx + 3, 13], [30, 11], [cx + 1, 25]], [O[0], O[1], O[1]], { hiTop: false });             // shaded right face
  facet(b, [[6, 10], [cx + 2, 10], [cx - 1, 24], [cx - 2, 24]], [O[2], O[3], O[5]], { loBot: false });   // lit left face
  b.line(cx + 2, 12, cx, 25, O[5]);                                                                   // ridge
  // band along the top
  b.rect(4, 9, 29, 3, NV[3]); band(b, 4, 32, 9, 3, f); b.px(3, 10, NV[1]); b.px(33, 10, NV[1]);
  eye(b, cx + 6, 16, 2.6, 'on');
  // stubby nose gun, pointing right
  b.rect(30, 13, 5, 2, d2); b.px(30, 13, l1); b.px(31, 13, l1); b.px(34, 14, k);
  // thruster at the apex
  b.rect(cx - 1, 27, 2, 1, d2);
  b.outline(OL);
  const fl = [3, 4, 2, 4][f]; for (let i = 0; i < fl; i++) { b.px(cx - 1, 29 + i, i === 0 ? WH : i < 2 ? FLAME[3] : FLAME[1]); b.px(cx, 29 + i, i === 0 ? WH : i < 2 ? FLAME[2] : FLAME[1]); }
  // rotor blur (drawn last, no outline): alternates long/short
  const half = [14, 9, 4, 9][f];
  for (let x = cx - half; x < cx + half; x++) { const edge = Math.abs(x - cx + 0.5) > half - 3; b.px(x, 3, edge ? m1 : hi); if (f % 2 === 0 || edge) b.px(x, 4, edge ? d1 : l1); }
  b.px(cx - half - 1, 3, d2); b.px(cx + half, 3, d2);
  if (f === 2) { b.rect(cx - 13, 3, 6, 1, m1); b.rect(cx + 7, 3, 6, 1, m1); }
  return [b, cx, 16];
}

// ---------------------------------------------------------------- diver (34 x 30): a dart
function diver(mode, f) {
  const b = new Bmp(48, 48), cx = 24, cy = 24; const ang = mode === 'hover' ? 12 + [0, 2, 0, -2][f] : 58; const a = ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const T = pts => pts.map(([x, y]) => [cx + x * ca - y * sa, cy + x * sa + y * ca]);
  const flap = mode === 'hover' ? [0, 1, 2, 1][f] : -1;
  // far wing
  facet(b, T([[-4, -2], [-13, -11 - flap], [-9, -1]]), [NV[0], NV[1], NV[2]]);
  // hull: long dart, nose at +x
  facet(b, T([[17, 1], [4, -6], [-12, -5], [-9, 0], [-13, 5], [3, 6]]), [O[1], O[2], O[4]]);
  facet(b, T([[15, 0], [4, -5], [-11, -4], [-8, -1], [6, -1]]), [O[3], O[4], O[5]], { loBot: false });
  facet(b, T([[14, 2], [3, 5], [-11, 4], [-8, 1], [5, 2]]), [O[0], O[1], O[1]], { hiTop: false });
  // near wing, swept
  facet(b, T([[2, 1], [-15, 11 + flap], [-8, 1]]), [NV[1], NV[3], NV[5]]);
  // band stripe + tail lights
  const p = T([[-6, -4], [-5, 4]]); b.line(p[0][0], p[0][1], p[1][0], p[1][1], NV[3], 2);
  const e = T([[7, 0]])[0]; eye(b, e[0], e[1], 2.4, mode === 'dive' ? 'hot' : 'on');
  const n = T([[17, 1]])[0]; b.px(n[0], n[1], hi);
  b.outline(OL);
  // engine flame from the tail
  const t0 = T([[-11, 0]])[0], len = mode === 'dive' ? 9 + f * 3 : [3, 5, 4, 6][f];
  for (let i = 0; i < len; i++) { const x = t0[0] - ca * (i + 1), y = t0[1] - sa * (i + 1); const c = i < 1 ? WH : i < len * 0.4 ? FLAME[3] : i < len * 0.75 ? FLAME[2] : FLAME[1]; b.pxOff(x, y, c); if (i < len * 0.6) { b.pxOff(x - sa, y + ca, i < 2 ? FLAME[3] : FLAME[1]); b.pxOff(x + sa, y - ca, i < 2 ? FLAME[3] : FLAME[1]); } }
  if (mode === 'dive') for (const [d, o] of [[14, 6], [18, -5], [22, 3]]) { const x = t0[0] - ca * (d + f * 2) - sa * o, y = t0[1] - sa * (d + f * 2) + ca * o; b.pxOff(x, y, hi); b.pxOff(x - ca, y - sa, l1); b.pxOff(x - ca * 2, y - sa * 2, m1); }
  return [b, cx, cy];
}

// ---------------------------------------------------------------- bomber (42 x 30) and its bomb
function bombShape(blink) {
  const b = new Bmp(14, 16);
  b.rect(5, 1, 4, 2, d2); b.px(5, 1, l1); b.rect(3, 2, 2, 2, d1); b.rect(9, 2, 2, 2, d1); b.px(3, 2, m2); b.px(9, 2, m2);
  b.ball(7, 9, 4.6, 5.6, [NV[0], NV[1], NV[2], NV[3], NV[4], NV[5]]);
  for (let x = 2; x <= 11; x++) { b.pxOn(x, 6, O[3]); b.pxOn(x, 7, O[1]); } b.pxOn(4, 6, O[5]); b.pxOn(5, 6, O[5]);
  b.px(7, 11, blink ? WH : RED[3]); b.px(6, 11, blink ? RED[4] : RED[1]); b.px(8, 11, blink ? RED[4] : RED[1]); b.px(7, 10, blink ? RED[4] : RED[1]); b.px(7, 12, blink ? RED[4] : RED[1]);
  b.outline(OL); return b;
}
function bomber(mode, f) {
  const b = new Bmp(52, 40), cx = 25; const bob = mode === 'fly' ? [0, 0, 1, 1][f] : 0; const y0 = 6 + bob;
  // bombs under the belly (drawn first so the rack overlaps them)
  const bomb = bombShape(f % 2 === 1);
  const have = mode === 'fly' ? [1, 1] : f === 0 ? [1, 1] : [1, 0];
  const drop = mode === 'drop' && f === 0 ? 3 : 0;
  if (have[0]) b.blit(bomb, cx - 14, y0 + 15);
  if (have[1]) b.blit(bomb, cx + 2, y0 + 15 + drop);
  // belly: navy keel
  facet(b, [[6, y0 + 10], [44, y0 + 10], [40, y0 + 16], [10, y0 + 16]], [NV[0], NV[1], NV[3]]);
  for (const x of [cx - 8, cx + 8]) { b.rect(x - 2, y0 + 15, 5, 3, d2); b.rect(x - 2, y0 + 15, 5, 1, l1); if (mode === 'drop' && x > cx) { b.px(x - 3, y0 + 18, m1); b.px(x + 3, y0 + 18, m1); } }
  // shell: wide flattened pyramid
  facet(b, [[4, y0 + 10], [17, y0 + 1], [34, y0 + 1], [47, y0 + 10]], [O[1], O[2], O[4]]);
  facet(b, [[6, y0 + 9], [18, y0 + 2], [27, y0 + 2], [22, y0 + 9]], [O[3], O[4], O[5]], { loBot: false });
  facet(b, [[30, y0 + 9], [33, y0 + 2], [34, y0 + 2], [45, y0 + 9]], [O[0], O[1], O[1]], { hiTop: false });
  b.rect(4, y0 + 9, 44, 3, NV[3]); band(b, 4, 47, y0 + 9, 3, f); b.px(3, y0 + 10, NV[1]); b.px(48, y0 + 10, NV[1]);
  eye(b, cx + 9, y0 + 5, 2.6, mode === 'drop' ? 'hot' : 'on');
  // top hatch + rear engine pods
  b.rect(cx - 5, y0 - 1, 9, 2, NV[2]); b.rect(cx - 5, y0 - 1, 9, 1, NV[4]);
  b.rect(1, y0 + 5, 6, 4, d2); b.rect(1, y0 + 5, 6, 1, l1); b.rect(1, y0 + 8, 6, 1, k); b.px(1, y0 + 6, k0); b.px(1, y0 + 7, k0);
  b.outline(OL);
  const fl = [4, 6, 5, 7][f % 4]; for (let i = 0; i < fl; i++) { const c = i === 0 ? WH : i < 2 ? FLAME[3] : i < 4 ? FLAME[2] : FLAME[1]; b.pxOff(-i, y0 + 6, c); b.pxOff(-i, y0 + 7, c); if (i < 3) { b.pxOff(-i, y0 + 5, FLAME[1]); b.pxOff(-i, y0 + 8, FLAME[1]); } }
  return [b, cx, y0 + 9];
}
function shot(f) {
  const b = new Bmp(12, 12);
  b.ellipse(5.5, 5.5, 4.4, 4.4, FLAME[0]); b.ellipse(5.5, 5.5, 3.4, 3.4, FLAME[1]); b.ellipse(5.5, 5.5, 2.4, 2.4, FLAME[2]); b.ellipse(5.5, 5.5, 1.3, 1.3, WH);
  if (f) { for (const [x, y] of [[5, 0], [6, 11], [0, 6], [11, 5]]) b.px(x, y, FLAME[1]); b.px(5, 5, FLAME[3]); } else { for (const [x, y] of [[1, 1], [10, 10], [1, 10], [10, 1]]) b.px(x, y, FLAME[0]); }
  return [b, 6, 6];
}

export async function build() {
  const sh = new Sheet('drones', 512); sh.scale = 4; sh.maxW = 320;
  sh.add('crawler.move', [0, 1, 2, 3].map(crawler), { fps: 10 });
  sh.add('sentry.walk', [0, 1, 2, 3].map(f => sentry('walk', f)), { fps: 8 });
  sh.add('sentry.aim', [0, 1].map(f => sentry('aim', f)), { fps: 10 });
  sh.add('sentry.fire', [0, 1].map(f => sentry('fire', f)), { fps: 12, loop: false });
  sh.add('bulwark.move', [0, 1, 2, 3].map(f => bulwark('move', f)), { fps: 8 });
  sh.add('bulwark.turn', [bulwarkTurn()], { fps: 1 });
  sh.add('bulwark.stun', [0, 1].map(f => bulwark('stun', f)), { fps: 8 });
  sh.add('mine.off', [0, 1].map(f => mine('off', f)), { fps: 3 });
  sh.add('mine.warn', [0, 1].map(f => mine('warn', f)), { fps: 12 });
  sh.add('mine.on', [0, 1, 2, 3].map(f => mine('on', f)), { fps: 16 });
  sh.add('hornet.fly', [0, 1, 2, 3].map(hornet), { fps: 16 });
  sh.add('diver.hover', [0, 1, 2, 3].map(f => diver('hover', f)), { fps: 10 });
  sh.add('diver.dive', [0, 1].map(f => diver('dive', f)), { fps: 14 });
  sh.add('bomber.fly', [0, 1, 2, 3].map(f => bomber('fly', f)), { fps: 10 });
  sh.add('bomber.drop', [0, 1].map(f => bomber('drop', f)), { fps: 8, loop: false });
  sh.add('bomb.fall', [0, 1].map(f => [bombShape(f === 1), 7, 8]), { fps: 10 });
  sh.add('drone.shot', [0, 1].map(shot), { fps: 14 });
  return sh;
}
