// Background props -> img/sprites/props.png. Deliberately muted (plum-grey outline, mid contrast) so they
// never read as obstacles or enemies.
import { Bmp, C, R, Sheet, md, rng } from './lib.js';
import { TEAL, RUST } from './terrain.js';

const PO = md('101');                                   // prop outline: dark plum, softer than the object outline
const ST = R('212 323 434 545 656');                    // plum-grey stone / metal
const WM = R('211 322 433 544 655');                    // warm concrete
const BL = R('112 123 234 345 456');                    // dull blue steel
const CH = R('100 211 311 322');                        // charred
const WH = C('#ffffff');

function facet(b, pts, [dark, mid, light], { hiTop = true, loBot = true } = {}) {
  const t = new Bmp(b.w, b.h); t.poly(pts, mid);
  t.each((x, y, c) => { if (!c) return; if (hiTop && (!t.get(x, y - 1) || !t.get(x - 1, y))) return light; });
  const s = t.clone(); t.each((x, y, c) => { if (!c) return; if (loBot && (!s.get(x, y + 1) || !s.get(x + 1, y))) return dark; });
  b.blit(t, 0, 0); return b;
}
const box = (b, x, y, w, h, [d, m, l]) => { b.rect(x, y, w, h, m); b.rect(x, y, w, 1, l); b.rect(x, y, 1, h, l); b.rect(x, y + h - 1, w, 1, d); b.rect(x + w - 1, y, 1, h, d); };
const pole = (b, x, y0, y1, w, [d, m, l]) => { for (let y = y0; y <= y1; y++) for (let i = 0; i < w; i++) b.px(x + i, y, i === 0 ? l : i === w - 1 ? d : m); };
const done = (b, ax = 'center', ay = 'bottom') => { b.outline(PO); return [b, ax, ay]; };

function lamp() {
  const b = new Bmp(30, 70); const gy = 68;
  box(b, 9, gy - 5, 8, 6, [ST[0], ST[2], ST[3]]); box(b, 10, gy - 9, 6, 4, [ST[1], ST[2], ST[4]]);
  pole(b, 12, 10, gy - 9, 3, [ST[1], ST[2], ST[4]]);
  for (const y of [gy - 22, gy - 40]) b.rect(11, y, 5, 2, ST[1]), b.rect(11, y, 5, 1, ST[3]);
  // arm curving out to the right, lamp head
  for (let i = 0; i < 12; i++) { const y = 10 - Math.round(Math.sin(i / 11 * Math.PI / 2) * 6), x = 13 + i; b.px(x, y, ST[4]); b.px(x, y + 1, ST[2]); }
  box(b, 20, 3, 9, 4, [ST[1], ST[3], ST[4]]); b.rect(21, 7, 7, 2, TEAL[2]); b.rect(22, 7, 4, 1, TEAL[4]); b.px(22, 7, WH);
  const o = done(b); for (let i = 0; i < 4; i++) { b.px(20 + i * 2 + 1, 10 + i, TEAL[1]); if (i < 3) b.px(27 - i, 10 + i, TEAL[1]); }
  return o;
}
function lampBroken() {
  const b = new Bmp(40, 60); const gy = 58;
  box(b, 9, gy - 5, 8, 6, [ST[0], ST[2], ST[3]]); box(b, 10, gy - 9, 6, 4, [ST[1], ST[2], ST[4]]);
  pole(b, 12, 26, gy - 9, 3, [ST[1], ST[2], ST[4]]);
  // snapped: the upper pole folded over to the right
  for (let i = 0; i < 20; i++) { const x = 14 + i, y = 25 + Math.round(i * 0.55); b.px(x, y - 1, ST[4]); b.px(x, y, ST[2]); b.px(x, y + 1, ST[1]); }
  box(b, 31, 36, 8, 4, [ST[0], ST[2], ST[3]]); b.rect(32, 40, 6, 1, BL[0]);
  b.px(12, 25, ST[4]); b.px(13, 24, ST[3]); b.px(14, 26, ST[0]); b.px(11, 26, ST[1]);
  // dangling wire
  for (let i = 0; i < 9; i++) b.px(15 + Math.round(Math.sin(i * 0.7) * 1.5), 28 + i, md('012'));
  const o = done(b); b.px(16, 38, md('770')); b.px(17, 39, WH); b.px(15, 40, md('740'));
  return o;
}
function carWreck() {
  const b = new Bmp(54, 26); const gy = 24;
  // burnt-out ground car, sagging on one rim
  facet(b, [[3, gy - 9], [10, gy - 11], [16, gy - 18], [34, gy - 18], [41, gy - 11], [50, gy - 9], [51, gy - 3], [3, gy - 3]], [CH[1], ST[1], ST[3]]);
  facet(b, [[17, gy - 17], [33, gy - 17], [38, gy - 11], [13, gy - 11]], [md('001'), md('102'), BL[1]], { hiTop: false });   // windows, smashed
  b.rect(25, gy - 17, 2, 7, ST[1]); b.px(19, gy - 13, BL[3]); b.px(20, gy - 14, BL[3]); b.px(30, gy - 15, BL[2]); b.px(34, gy - 12, BL[3]);
  b.rect(4, gy - 6, 46, 1, CH[1]); b.rect(26, gy - 10, 1, 7, CH[1]); b.px(22, gy - 8, ST[3]); b.px(23, gy - 8, ST[3]);
  // scorch + rust patches
  for (const [x, y, w] of [[6, gy - 8, 5], [30, gy - 9, 7], [42, gy - 7, 5], [14, gy - 5, 6]]) b.rect(x, y, w, 2, CH[2]);
  for (const [x, y] of [[9, gy - 9], [37, gy - 8], [45, gy - 5], [18, gy - 10]]) { b.px(x, y, RUST[1]); b.px(x + 1, y, RUST[2]); }
  // wheels: one rim, one flat tyre
  b.ellipse(12, gy - 3, 4.5, 4.5, md('101')); b.ellipse(12, gy - 3, 2.2, 2.2, ST[2]); b.px(11, gy - 4, ST[4]);
  b.ellipse(40, gy - 2, 5, 3.4, md('101')); b.ellipse(40, gy - 2, 2, 1.6, ST[1]);
  b.rect(49, gy - 8, 2, 2, RUST[1]);
  return done(b);
}
function hovercarWreck() {
  const b = new Bmp(58, 34); const gy = 32;
  // nose buried, tail in the air
  const P = pts => pts.map(([x, y]) => { const a = 0.36, ca = Math.cos(a), sa = Math.sin(a); return [28 + x * ca - y * sa, gy - 13 + x * sa + y * ca]; });
  facet(b, P([[-26, -3], [-14, -9], [6, -10], [22, -4], [26, 2], [20, 6], [-22, 6]]), [BL[0], BL[2], BL[4]]);
  facet(b, P([[-10, -9], [5, -10], [11, -5], [-12, -4]]), [md('001'), md('102'), BL[1]], { hiTop: false });
  facet(b, P([[-26, -3], [-30, -13], [-24, -13], [-18, -6]]), [BL[0], BL[1], BL[3]]);                         // tail fin
  facet(b, P([[-20, 6], [-8, 6], [-9, 10], [-19, 10]]), [ST[0], ST[1], ST[3]]);                               // dead lift pod
  const st = P([[-24, 2], [18, 2]]); b.line(st[0][0], st[0][1], st[1][0], st[1][1], TEAL[1]);
  const w = P([[-4, -8], [2, -6], [-1, -9]]); b.px(w[0][0], w[0][1], BL[3]); b.px(w[1][0], w[1][1], BL[3]); b.px(w[2][0], w[2][1], BL[4]);
  // dirt ploughed up at the nose
  for (let x = 38; x < 56; x++) { const h = Math.round(4 * Math.sin((x - 38) / 18 * Math.PI) + (x % 3 === 0 ? 1 : 0)); for (let j = 0; j <= h; j++) b.px(x, gy - j, j === h ? WM[3] : WM[1 + (j % 2)]); }
  for (const [x, y] of [[20, gy - 20], [8, gy - 14], [34, gy - 8]]) { b.px(x, y, CH[1]); b.px(x + 1, y, CH[2]); b.px(x, y + 1, CH[1]); }
  return done(b);
}
function rubble(big) {
  const Wd = big ? 46 : 22, Hd = big ? 22 : 12, b = new Bmp(Wd, Hd), gy = Hd - 2, r = rng(big ? 15 : 9);
  // a low heap of broken slab: blocky chunks, flat-topped, biggest in the middle
  const n = big ? 9 : 4;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, cx = 4 + t * (Wd - 9) + (r() - 0.5) * 3, hh = ((big ? 9 : 5) * Math.sin(Math.PI * t) + 2) * (pass ? 0.55 : 1) * (0.7 + r() * 0.3), w = (big ? 7 : 4) + r() * (big ? 5 : 2), sk = (r() - 0.5) * 3;
    const y0 = pass ? gy : gy - 1; const pts = [[cx - w / 2, y0], [cx - w / 2 + sk, y0 - hh], [cx + w / 2 + sk - 1, y0 - hh - (r() - 0.5) * 2], [cx + w / 2 + 1, y0]];
    if (pass && i % 2) continue; facet(b, pts, (i + pass) % 3 === 0 ? [ST[0], ST[1], ST[3]] : [WM[0], WM[2], WM[4]]); }
  for (let i = 0; i < (big ? 3 : 1); i++) { let x = 8 + r() * (Wd - 16), y = gy - 4 - r() * (big ? 5 : 1); for (let k = 0; k < (big ? 6 : 4); k++) { b.px(x, y, k < 2 ? RUST[2] : RUST[1]); y--; x += (i % 2 ? 0.7 : -0.6); } }
  for (let x = 1; x < Wd - 1; x++) if (r() < 0.6) b.px(x, gy, r() < 0.5 ? WM[1] : WM[3]);
  return done(b);
}
function rebar() {
  const b = new Bmp(24, 34), gy = 32, r = rng(3);
  facet(b, [[4, gy], [5, gy - 7], [12, gy - 9], [19, gy - 6], [20, gy]], [WM[0], WM[2], WM[4]]);
  for (const [x0, lean, len] of [[7, -0.3, 20], [10, 0.1, 24], [13, 0.5, 17], [16, -0.1, 12], [9, 0.6, 10]]) { let x = x0, y = gy - 7; for (let k = 0; k < len; k++) { b.px(x, y, k % 5 === 4 ? RUST[3] : k < len * 0.5 ? RUST[1] : RUST[2]); y--; x += lean + (k > len * 0.6 ? lean * 1.5 : 0) + (r() - 0.5) * 0.3; } }
  return done(b);
}
function signBent() {
  const b = new Bmp(30, 40), gy = 38;
  for (let i = 0; i < 26; i++) { const x = 10 + Math.round(i * 0.3), y = gy - i; b.px(x, y, ST[4]); b.px(x + 1, y, ST[1]); }
  // hexagonal plate, tilted, with an arrow glyph
  const P = pts => pts.map(([x, y]) => { const a = 0.3, ca = Math.cos(a), sa = Math.sin(a); return [19 + x * ca - y * sa, 9 + x * sa + y * ca]; });
  facet(b, P([[-8, -3], [-4, -8], [4, -8], [8, -3], [8, 3], [4, 8], [-4, 8], [-8, 3]]), [BL[0], BL[2], BL[4]]);
  const l = (x0, y0, x1, y1) => { const p = P([[x0, y0], [x1, y1]]); b.line(p[0][0], p[0][1], p[1][0], p[1][1], md('666')); };
  l(-4, 0, 4, 0); l(1, -3, 4, 0); l(1, 3, 4, 0);
  const d = P([[-5, 5]])[0]; b.px(d[0], d[1], RUST[1]); b.px(d[0] + 1, d[1], RUST[0]);
  box(b, 7, gy - 1, 8, 2, [ST[0], ST[1], ST[2]]);
  return done(b);
}
function billboard(f) {
  const b = new Bmp(64, 62), gy = 60;
  pole(b, 12, 34, gy, 3, [ST[0], ST[2], ST[4]]); pole(b, 48, 34, gy, 3, [ST[0], ST[2], ST[4]]);
  b.line(15, 52, 47, 38, ST[1]); b.line(15, 38, 47, 52, ST[1]);
  box(b, 3, 3, 58, 32, [ST[0], ST[1], ST[3]]);
  // holo panel: an abstract ad - a ringed planet over striped hills - cracked and flickering
  const on = f !== 1, sh = f === 2 ? 2 : 0; const P = on ? [md('013'), md('024'), md('035'), md('146'), md('357')] : [md('012'), md('013'), md('023'), md('034'), md('045')];
  b.rect(5, 5, 54, 28, P[0]);
  for (let y = 5; y < 33; y++) for (let x = 5; x < 59; x++) { const xx = x - ((y >> 2) % 2 ? sh : 0); const dx = xx - 22, dy = y - 16; const d = Math.hypot(dx, dy);
    let c = P[0]; if (y > 25 + Math.sin(xx * 0.25) * 2) c = ((xx + y) % 4 < 2) ? P[1] : P[2]; if (d < 8) c = dx + dy < -3 ? P[4] : P[3]; else if (Math.abs(dy - dx * 0.25) < 1.2 && Math.abs(dx) < 14) c = P[2];
    if (xx > 38 && xx < 55 && y > 9 && y < 22 && ((y - 9) % 4 < 2) && xx < 55 - ((y - 9) >> 2) * 3) c = P[3];
    if (on && y % 2 === 0 && c === P[0]) c = P[1];
    b.px(x, y, c); }
  // dead tile + crack
  b.rect(40, 23, 12, 10, md('001')); b.rect(41, 24, 10, 1, md('102'));
  let x = 30, y = 5; const r = rng(4); for (let i = 0; i < 26; i++) { b.px(x, y, md('001')); if (i % 3 === 0) b.px(x + 1, y, P[4]); y++; if (r() < 0.5) x += r() < 0.6 ? 1 : -1; }
  if (f === 2) { b.rect(5, 12, 54, 1, P[4]); b.rect(5, 27, 30, 1, P[3]); }
  box(b, 26, 35, 12, 3, [ST[0], ST[1], ST[3]]);
  return done(b);
}
function antenna(f) {
  const b = new Bmp(26, 76), gy = 74, cx = 12;
  box(b, cx - 6, gy - 4, 13, 5, [ST[0], ST[2], ST[3]]);
  for (let y = 8; y < gy - 4; y++) { const hw = 1 + Math.round((y - 8) / 22); b.px(cx - hw, y, ST[4]); b.px(cx + hw, y, ST[1]); if ((y % 8) === 0) b.rect(cx - hw, y, hw * 2 + 1, 1, ST[2]); if (hw > 1) { const t = (y % 8) / 8; b.px(cx - hw + Math.round(t * hw * 2), y, ST[1]); } }
  pole(b, cx, 2, 8, 1, [ST[2], ST[2], ST[3]]);
  // dish, knocked askew
  facet(b, [[cx + 2, 22], [cx + 11, 16], [cx + 12, 26], [cx + 6, 28]], [BL[0], BL[2], BL[4]]); b.line(cx + 2, 25, cx + 7, 22, ST[1]);
  b.rect(cx - 6, 34, 4, 5, ST[1]); b.rect(cx - 6, 34, 4, 1, ST[3]);
  const o = done(b);
  b.px(cx, 1, f ? md('700') : md('300')); if (f) { b.px(cx - 1, 1, md('400')); b.px(cx + 1, 1, md('400')); b.px(cx, 0, md('400')); }
  return o;
}
function treeBurnt() {
  const b = new Bmp(44, 62), gy = 60, r = rng(12);
  const branch = (x, y, a, len, th) => { for (let i = 0; i < len; i++) { const w = Math.max(1, Math.round(th * (1 - i / len))); for (let j = 0; j < w; j++) b.px(x + j - (w >> 1), y, j === 0 && w > 1 ? CH[3] : j === w - 1 && w > 2 ? CH[0] : CH[1]); x += Math.cos(a); y += Math.sin(a); a += (r() - 0.5) * 0.25;
      if (th > 1.6 && i > len * 0.3 && r() < 0.16) branch(x, y, a + (r() < 0.5 ? -0.8 : 0.8), len * 0.5, th * 0.55); } };
  branch(21, gy, -Math.PI / 2 - 0.05, 30, 6);
  branch(21, gy - 26, -Math.PI / 2 - 0.7, 22, 3.4); branch(21, gy - 28, -Math.PI / 2 + 0.6, 24, 3.4); branch(20, gy - 18, -Math.PI / 2 - 1.1, 13, 2.4); branch(22, gy - 30, -Math.PI / 2 + 0.05, 22, 3);
  // roots + ash
  for (const [x0, d] of [[17, -1], [25, 1]]) for (let i = 0; i < 5; i++) { b.px(x0 + d * i, gy - 2 + Math.min(2, i), CH[1]); b.px(x0 + d * i, gy - 1 + Math.min(1, i), CH[0]); }
  b.px(20, gy - 12, CH[3]); b.px(21, gy - 20, CH[3]); b.px(22, gy - 7, CH[2]);
  const o = done(b);
  for (const [x, y] of [[14, 16], [30, 12], [25, 30]]) { b.px(x, y, md('730')); b.px(x, y - 1, md('500')); }
  return o;
}
function pipeStack() {
  const b = new Bmp(44, 30), gy = 28;
  const pipe = (x, y) => { b.ellipse(x, y, 5.4, 5.4, BL[1]); b.ball(x, y, 5.4, 5.4, [BL[0], BL[1], BL[2], BL[3], BL[4]]); b.ellipse(x + 0.5, y + 0.5, 3, 3, md('001')); b.ellipse(x + 1, y + 1, 2.2, 2.2, md('102')); };
  // body length hint: pipes seen end-on with a short barrel going back-left
  for (const [x, y] of [[9, gy - 5], [20, gy - 5], [31, gy - 5]]) { b.rect(x - 8, y - 5, 8, 10, BL[1]); b.rect(x - 8, y - 5, 8, 1, BL[3]); b.rect(x - 8, y + 4, 8, 1, BL[0]); }
  for (const [x, y] of [[9, gy - 5], [20, gy - 5], [31, gy - 5], [14.5, gy - 14.5], [25.5, gy - 14.5], [20, gy - 24]]) pipe(x + 4, y);
  b.rect(2, gy - 1, 38, 2, WM[1]); b.rect(2, gy - 1, 38, 1, WM[3]);
  b.px(13, gy - 9, RUST[1]); b.px(29, gy - 18, RUST[1]); b.px(30, gy - 18, RUST[2]);
  return done(b);
}
function barricade() {
  const b = new Bmp(52, 32), gy = 30;
  // scrap sheet wall, patched together
  facet(b, [[4, gy], [5, gy - 17], [20, gy - 19], [21, gy]], [BL[0], BL[1], BL[3]]);
  facet(b, [[19, gy], [20, gy - 22], [36, gy - 20], [35, gy]], [ST[0], ST[2], ST[4]]);
  facet(b, [[34, gy], [35, gy - 15], [47, gy - 16], [48, gy]], [RUST[0], RUST[1], RUST[3]]);
  for (let y = gy - 16; y < gy; y += 3) b.rect(6, y, 13, 1, BL[0]);                 // corrugation
  for (const [x, y] of [[21, gy - 20], [34, gy - 19], [21, gy - 3], [34, gy - 3], [36, gy - 13], [46, gy - 14]]) b.px(x, y, ST[4]);
  // crossed planks
  for (let i = 0; i < 30; i++) { const x = 8 + i, y = gy - 4 - Math.round(i * 0.42); b.px(x, y, WM[4]); b.px(x, y + 1, WM[2]); b.px(x, y + 2, WM[1]); }
  for (let i = 0; i < 26; i++) { const x = 16 + i, y = gy - 15 + Math.round(i * 0.4); b.px(x, y, WM[3]); b.px(x, y + 1, WM[1]); }
  // the resistance mark: tail stripes, painted
  for (let i = 0; i < 4; i++) { b.rect(23 + i * 3, gy - 12 + (i % 2), 2, 5, i % 2 ? md('111') : md('555')); }
  // sandbags
  for (const [x, y] of [[1, gy - 4], [10, gy - 4], [40, gy - 4], [5, gy - 8], [44, gy - 8]]) { b.ellipse(x + 4, y + 2, 4.6, 2.6, WM[2]); b.rect(x + 1, y, 6, 1, WM[4]); b.px(x + 4, y + 2, WM[1]); }
  // spikes of rebar on top
  for (const x of [9, 15, 27, 40]) { b.line(x, gy - 18, x + 1, gy - 25, RUST[1]); b.px(x + 1, gy - 26, RUST[3]); }
  return done(b);
}
function pillarBroken() {
  const b = new Bmp(28, 56), gy = 54;
  box(b, 3, gy - 4, 22, 5, [ST[0], ST[2], ST[4]]); box(b, 5, gy - 8, 18, 4, [ST[1], ST[2], ST[4]]);
  for (let y = 12; y < gy - 8; y++) for (let x = 7; x < 21; x++) { const cut = y < 12 + Math.abs(Math.sin(x * 1.3)) * 5 + (x > 14 ? (x - 14) * 0.9 : 0); if (cut) continue; const fl = (x - 7) % 4; b.px(x, y, fl === 0 ? ST[4] : fl === 3 ? ST[1] : x > 16 ? ST[2] : ST[3]); }
  let x = 12, y = 20; for (let i = 0; i < 14; i++) { b.px(x, y, ST[0]); y++; if (i % 3 === 0) x += i % 2 ? 1 : -1; }
  // fallen capital piece
  facet(b, [[20, gy - 4], [22, gy - 10], [27, gy - 9], [27, gy - 4]], [ST[0], ST[2], ST[4]]);
  return done(b);
}
function statueBroken() {
  const b = new Bmp(38, 64), gy = 62;
  box(b, 4, gy - 6, 30, 7, [ST[0], ST[2], ST[4]]); box(b, 7, gy - 20, 24, 14, [ST[1], ST[2], ST[3]]); box(b, 5, gy - 23, 28, 3, [ST[1], ST[3], ST[4]]);
  b.rect(11, gy - 16, 16, 6, ST[1]); b.rect(12, gy - 15, 14, 1, ST[0]); b.rect(12, gy - 12, 9, 1, ST[0]);       // worn plaque
  // robed figure: legs and torso remain; head and raised arm are gone
  facet(b, [[12, gy - 23], [13, gy - 40], [17, gy - 50], [24, gy - 51], [27, gy - 44], [27, gy - 23]], [ST[1], ST[3], ST[4]]);
  for (const x of [15, 19, 23]) for (let y = gy - 42; y < gy - 24; y++) b.px(x + Math.round(Math.sin(y * 0.3) * 0.6), y, ST[1]);
  facet(b, [[24, gy - 50], [30, gy - 55], [33, gy - 53], [28, gy - 46]], [ST[1], ST[2], ST[4]]);                  // stump of the raised arm
  b.px(31, gy - 56, ST[0]); b.px(33, gy - 54, ST[0]); b.px(18, gy - 51, ST[0]); b.px(20, gy - 52, ST[2]); b.px(22, gy - 52, ST[0]);  // jagged breaks
  facet(b, [[11, gy - 40], [13, gy - 44], [14, gy - 30], [12, gy - 28]], [ST[0], ST[1], ST[3]]);
  // the fallen head lies at the foot
  b.ball(33, gy - 9, 3.4, 3.4, [ST[0], ST[1], ST[2], ST[3], ST[4]]);
  let x = 22, y = gy - 44; for (let i = 0; i < 12; i++) { b.px(x, y, ST[0]); y++; if (i % 2) x--; }
  return done(b);
}
function posterWall() {
  const b = new Bmp(40, 44), gy = 42, r = rng(8);
  // a standing fragment of wall
  const top = x => 6 + Math.round(Math.abs(Math.sin(x * 0.45)) * 4 + (x < 8 ? (8 - x) * 1.5 : 0) + (x > 30 ? (x - 30) * 1.2 : 0));
  for (let x = 2; x < 38; x++) for (let y = top(x); y <= gy; y++) b.px(x, y, ((y >> 3) + (x + ((y >> 3) % 2) * 6) / 12 | 0) % 2 ? WM[2] : WM[2]);
  for (let y = 8; y <= gy; y += 6) for (let x = 2; x < 38; x++) if (b.get(x, y)) b.px(x, y, WM[1]);
  for (let y = 8; y <= gy; y += 6) for (let x = 5 + ((y / 6) % 2) * 6; x < 38; x += 12) for (let j = 0; j < 6; j++) if (b.get(x, y + j)) b.px(x, y + j, WM[1]);
  for (let x = 2; x < 38; x++) { const t = top(x); b.px(x, t, WM[4]); b.px(x, t + 1, WM[3]); }
  // the poster: faded paper with the tail-stripe symbol
  const px = 10, py = 14, pw = 19, ph = 23; const paper = [md('543'), md('654'), md('665')];
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { if (x + y < 3 || (x > pw - 4 && y > ph - 5 && x - (pw - 4) + y - (ph - 5) > 3)) continue; b.px(px + x, py + y, x === 0 || y === 0 ? paper[2] : (x + y * 2) % 11 === 0 ? paper[0] : paper[1]); }
  // symbol: a curled striped tail
  for (let i = 0; i < 26; i++) { const t = i / 25, a = -2.3 + t * 3.6, rad = 7.5 - t * 1.5, cx = px + 9.5 + Math.cos(a) * rad, cy = py + 12 + Math.sin(a) * rad * 0.95; const stripe = Math.floor(t * 7) % 2; const th = 2.2 - t * 0.8; b.ellipse(cx, cy, th, th, stripe ? md('212') : md('434')); }
  b.rect(px + 4, py + ph - 4, 8, 1, md('422')); b.rect(px + 4, py + ph - 2, 5, 1, md('422'));
  b.px(px + pw - 1, py + 2, WM[1]); b.px(px + 1, py + ph - 1, WM[1]);
  return done(b);
}
function cableHang() {
  const b = new Bmp(40, 46); const K = md('012'), K2 = md('123');
  // a slack loop between two fixings, and a dangling live end
  for (let i = 0; i <= 30; i++) { const t = i / 30, x = 4 + i, y = 1 + Math.round(Math.sin(t * Math.PI) * 16); b.px(x, y, K2); b.px(x, y + 1, K); }
  for (let i = 0; i < 34; i++) { const x = 24 + Math.round(Math.sin(i * 0.22) * 2.5), y = 1 + i; b.px(x, y, K2); b.px(x + 1, y, K); }
  b.rect(3, 0, 3, 2, ST[2]); b.rect(33, 0, 3, 2, ST[2]); b.rect(23, 0, 4, 2, ST[2]);
  b.rect(22, 35, 4, 3, md('631')); b.px(22, 35, md('753'));
  const o = done(b, 'center', 'top');
  b.px(23, 40, WH); b.px(25, 41, md('770')); b.px(22, 42, md('740'));
  return o;
}
function chainHang() {
  const b = new Bmp(12, 46);
  b.rect(3, 0, 5, 2, ST[2]);
  for (let i = 0; i < 9; i++) { const y = 2 + i * 4; if (i % 2 === 0) { b.rect(4, y, 3, 5, ST[3]); b.rect(5, y + 1, 1, 3, 0); b.px(4, y, ST[4]); b.px(6, y + 4, ST[1]); } else { b.rect(5, y, 1, 5, ST[2]); b.px(5, y, ST[4]); } }
  // hook
  b.rect(5, 38, 1, 3, ST[3]); b.px(6, 41, ST[3]); b.px(7, 42, ST[3]); b.px(7, 43, ST[2]); b.px(6, 44, ST[2]); b.px(5, 44, ST[2]); b.px(4, 43, ST[1]);
  return done(b, 'center', 'top');
}

export async function build() {
  const sh = new Sheet('props', 512); sh.scale = 4; sh.maxW = 320;
  const one = (name, f) => sh.add('prop.' + name, [f], { fps: 1 });
  one('lamp', lamp()); one('lamp_broken', lampBroken()); one('car_wreck', carWreck()); one('hovercar_wreck', hovercarWreck());
  one('rubble_small', rubble(false)); one('rubble_big', rubble(true)); one('rebar', rebar()); one('sign_bent', signBent());
  sh.add('prop.billboard', [0, 1, 2].map(billboard), { fps: 5 });
  sh.add('prop.antenna', [0, 1].map(antenna), { fps: 2 });
  one('tree_burnt', treeBurnt()); one('pipe_stack', pipeStack()); one('barricade', barricade()); one('pillar_broken', pillarBroken());
  one('statue_broken', statueBroken()); one('poster_wall', posterWall()); one('cable_hang', cableHang()); one('chain_hang', chainHang());
  return sh;
}
