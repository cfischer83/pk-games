// Flash walking into the portal, seen from the side and looking where he walks: head and body are drawn for this view, in the finish of the Story pictures.
// Drawn facing LEFT. The robot arm is the one nearest to us (after the picture is turned round it is his right arm).
import { robotArm } from '../heroes/robot_arm.js';
import { C } from '../heroes/palette.js';
import { line as curve } from '../flat.js';
import { cap, shoe, place, sway, lerp } from './rig.js';

const G = C.grey, W = C.white, K = C.black[0], HAND = ['#eef2f9', '#bcc7dc'];
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');
const FAR = [mix(G[0], G[1], 0.75), mix(G[1], '#6c7286', 0.7)];                       // limbs on the far side: a step darker
const COL = { shoe: C.blue, flash: C.red, sock: C.white }, COLF = { shoe: [mix(C.blue[0], C.blue[1], 0.55), C.blue[1]], flash: [mix(C.red[0], C.red[1], 0.5), C.red[1]], sock: [mix(W[0], W[1], 0.6), mix(W[1], '#a9b4cf', 0.6)] };
const mk = (p, c, d = 0, more = {}) => ({ p, f: c[0], s: c[1], d, ...more });

// ---- legs: thin, the thigh growing out of the body (its outline starts where it leaves the body)
const within = ([x, y], P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/** A tapered limb along a curve, like kit's cap (same order of points), but the inside of a sharp bend is held back to the bend's own radius, so a knee leaves no loop or notch. */
const limb = (pts, ws, ease = 2) => { const P = curve(pts, 6), n = P.length - 1, W = k => { const x = k * (ws.length - 1), i = Math.min(ws.length - 2, Math.floor(x)); return lerp(ws[i], ws[i + 1], x - i); }, dir = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const soft = S => S.map((p, i) => i && i < n ? (Array.isArray(p) ? [(S[i - 1][0] + 2 * p[0] + S[i + 1][0]) / 4, (S[i - 1][1] + 2 * p[1] + S[i + 1][1]) / 4] : (S[i - 1] + 2 * p + S[i + 1]) / 4) : p);
  let bend = P.map((p, i) => { if (!i || i === n) return 0; const a = dir(i - 1), b = dir(i + 1), d = Math.hypot(P[i + 1][0] - P[i - 1][0], P[i + 1][1] - P[i - 1][1]) || 1, t = dir(i); return ((b[0] - a[0]) * -t[1] + (b[1] - a[1]) * t[0]) / d; }); bend = soft(soft(bend));        // + : bends towards the L side
  let L = [], R = []; P.forEach((p, i) => { const [x, y] = dir(i), r = W(i / n) / 2, k = bend[i], rl = k > 0 ? Math.min(r, 0.64 / k) : r, rr = k < 0 ? Math.min(r, -0.64 / k) : r; L.push([p[0] - y * rl, p[1] + x * rl]); R.push([p[0] + y * rr, p[1] - x * rr]); });
  for (let k = 0; k < ease; k++) { L = soft(L); R = soft(R); }
  const round = (i, s) => { const [x, y] = dir(i), r = W(i / n) / 2, o = []; for (let k = 1; k < 6; k++) { const a = Math.PI * k / 6, c = Math.cos(a) * r, d = Math.sin(a) * r * s; o.push([P[i][0] - y * c * s + x * d, P[i][1] + x * c * s + y * d]); } return o; };
  return [...L, ...round(n, 1), ...R.reverse(), ...round(0, -1)]; };
const mid = (a, b, k = 0.5) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
/** The near leg and the hips are one shape: down the belly into the front of the thigh, round the ankle, up the back of the thigh and over the seat to the small of the back. */
const leg = (J, l, near, T) => { const h = [l.hip[0] + (near ? 5 : -16), l.hip[1] + (near ? 0 : -4)], a = [l.ankle[0], l.ankle[1] - 22], p = limb([h, mid(h, l.knee, 0.36), l.knee, mid(l.knee, a, 0.64), a], [66, 57, 45, 36]), n = 24, F = i => p[i], B = i => p[2 * n + 6 - i];       // F, B: points down its front and its back
  const foot = shoe(J, l, near ? COL : COLF, near ? { near } : { near, hi: '#5674e0' }), run = [9, 12, 15, 18, 21, 24]; if (!near) return [mk(p, FAR, 5), ...foot];
  const P = [[...T([-60.5, -66]), 1], T([-59, -34]), mid(T([-53, 4]), F(5), 0.38), ...run.map(F), p[26], p[28], ...[...run].reverse().map(B), mid(T([57, 16]), B(5), 0.38), T([60.5, -12]), T([59, -40]), [...T([57, -70]), 1]];
  return [mk(P, G, 7, { ink: [[0, P.length - 1]], in: white(T) }), ...foot]; };

// one folded finger: a squared block, t0 wide at the top and t1 at the bottom, with the crease of its joint
const block = (w, l, t0 = 1, t1 = 0.8) => { const a = w / 2 * t0, b = w / 2 * t1, m = (a + b) / 2 * 1.05; return [[-a, 0.22 * l], [-a * 0.86, 0.07 * l], [-a * 0.45, 0], [a * 0.45, 0], [a * 0.86, 0.07 * l], [a, 0.22 * l], [m, 0.55 * l], [b, 0.8 * l], [b * 0.8, 0.94 * l], [b * 0.35, l], [-b * 0.35, l], [-b * 0.8, 0.94 * l], [-b, 0.8 * l], [-m, 0.55 * l]]; };
const digit = (f, c, [x, y, w, l, r], t0, t1, crease, hi) => ({ p: f(place(block(w, l, t0, t1), x, y, r)), f: c[0], s: c[1], d: 3, w: 0.8,
  lines: [[f(place([[-w * 0.32, crease * l + 1.4], [0, crease * l - 1.8], [w * 0.32, crease * l + 1.4]], x, y, r)), 2.2]], hi: hi ? [[f(place([[-w * 0.26, l * 0.34], [-w * 0.2, l * 0.14], [w * 0.05, l * 0.09], [-w * 0.08, l * 0.2], [-w * 0.16, l * 0.4]], x, y, r)), '#ffffff']] : [] });
// ---- the far arm: grey fur, white glove with a rolled cuff, the hand softly closed (we see its palm side, thumb in front)
const glove = (a, c) => { const f = pts => place(pts, a.wrist[0], a.wrist[1], a.lower + 0.1 * a.front, 1.2), q = (p, d, more = {}) => ({ p: f(p), f: c[0], s: c[1], d, w: 0.85, ...more });
  return [
    // palm
    q([[-18, 4, 1], [18, 4, 1], [24, 14], [27, 28], [26, 46, 1], [-26, 48, 1], [-27, 30], [-25, 16]], 4),
    // the fingers, loosely curled towards us: tips lying back on the palm, bends at the bottom
    ...[[21.5, 37, 13, 22, -0.1], [8, 34, 14.5, 28, -0.04], [-6, 33, 15, 30, 0.02], [-20, 35, 15, 27, 0.07]].map(d => digit(f, c, d, 0.82, 1, 0.42, false)),
    // thumb, nearest to us: from its mound at the front of the wrist it lies across the first and second finger
    q([[-20, 9, 1], [-29, 12], [-34.5, 20], [-34, 30], [-28, 36.5], [-20, 40.5], [-12, 45], [-5.5, 47], [-0.5, 44], [-0.5, 38], [-6.5, 33], [-13.5, 28.5], [-17.5, 23], [-18, 16], [-14, 10, 1]], 3, { w: 0.78, ink: [[0, 14]], lines: [[f([[-22.5, 37.5], [-18.5, 32], [-17, 26.5]]), 2.1]] }),
    // rolled cuff
    q([[-22, -10], [-8, -14], [9, -13], [23, -8], [27, 2], [23, 11], [8, 15], [-9, 15], [-23, 11], [-27, 1]], 5),
  ]; };
const farArm = a0 => { const up = a0.upper, lo = a0.lower, s = a0.shoulder, d = v => [-Math.sin(v), Math.cos(v)], L1 = 84, L2 = 88,
  el = [s[0] + d(up)[0] * L1, s[1] + d(up)[1] * L1], a = { ...a0, elbow: el, wrist: [el[0] + d(lo)[0] * L2, el[1] + d(lo)[1] * L2], upper: up, lower: lo };
  return [mk(cap([a.shoulder, a.elbow, a.wrist], [38, 32, 27]), FAR, 5), ...glove(a, COLF.sock)]; };

// ---- the robot arm: three rigid pieces of Cory's close-up (ball, ribbed upper arm, big forearm), each turning on its own joint
const SH = [93, 200], EL = [338, 168], WR = [562, 117], SIZE = 0.62;
// puts a point of the close-up on a limb: A -> the joint, B -> len further along it. squeeze: beyond that much of the close-up (the ball), the rest is squeezed to fit, so all four ribs show between ball and forearm
const frame = (A, B, len, joint, ang, squeeze = 0) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, ka = squeeze ? (len - squeeze * SIZE) / (L - squeeze) : len / L, c = Math.cos(ang), s = Math.sin(ang);
  return ([x, y]) => { const d = (x - A[0]) * ux + (y - A[1]) * uy, al = squeeze ? (d < squeeze ? d * SIZE : squeeze * SIZE + (d - squeeze) * ka) : d * ka, ac = (-(x - A[0]) * uy + (y - A[1]) * ux) * SIZE; return [joint[0] + ac * c - al * s, joint[1] + ac * s + al * c]; }; };
/** The steel fist, seen from the back of the hand as the arm hangs: plate towards us, four finger blocks curling away under it, the thumb on the front edge behind the first finger. Round the wrist, y along the arm, -x forwards. */
const fist = (a) => { const f = pts => place(pts.map(p => [p[0], p[1] + 7, ...p.slice(2)]), a.wrist[0], a.wrist[1], a.lower + 0.08 * a.front, 1.26), q = (p, d, more = {}) => ({ p: f(p), f: HAND[0], s: HAND[1], d, w: 0.85, ...more });
  return [
    // thumb: on the front edge, on the far side of the hand. It leaves the wrist, runs down the front, and its end rests against the first finger; plate and finger cover the rest of it
    q([[-18, -2, 1], [-30, 6], [-40, 19], [-45.5, 32], [-48.5, 39], [-48.5, 46], [-46, 52.5], [-41.5, 56], [-35.5, 56], [-31, 52.5], [-28, 46], [-27, 40], [-23, 24], [-15, 10, 1]], 4, { ink: [[0, 13]], lines: [[f([[-48.5, 38], [-42.5, 40], [-37.5, 38.5]]), 2.4, [0, 1]]] }),
    // back of the hand
    q([[-19, -22, 1], [19, -22, 1], [20, -8], [24, 6], [28, 20], [28.5, 30], [26.5, 44, 1], [-30, 48, 1], [-31, 36], [-30, 22], [-26, 8], [-21, -6]], 5, { hi: [[f([[-25, 18], [-21, 10], [-13, 7], [-18, 14], [-24, 30]]), '#ffffff']] }),
    // the fingers, folded: knuckles on top, tips turned under. The little finger is nearest to us.
    ...[[-25.5, 39, 16, 23, 0.08], [-11, 37.5, 16, 25, 0.03], [3.5, 38, 15, 23, -0.04], [19, 40, 14.5, 18.5, -0.1]].map(d => digit(f, HAND, d, 1, 0.8, 0.52, true)),
  ]; };
const nearArm = a => { const o = { size: SIZE, line: 3.8 }, ball = robotArm(frame(SH, EL, Math.hypot(EL[0] - SH[0], EL[1] - SH[1]) * SIZE, a.shoulder, a.upper), o),
  up = robotArm(frame(SH, EL, Math.hypot(a.elbow[0] - a.shoulder[0], a.elbow[1] - a.shoulder[1]), a.shoulder, a.upper, 58), { ...o, thin: 0.9, line: 3.3 }),
  lo = robotArm(frame(EL, WR, Math.hypot(a.wrist[0] - a.elbow[0], a.wrist[1] - a.elbow[1]), a.elbow, a.lower), o);
  return [up[0], ball[1], ...fist(a), lo[2], lo[3]]; };

// ---- tail: thick, ringed, black tip with fur points; it sways from the root
const SPINE = [[24, 5], [102, 17], [185, 11], [260, -21], [317, -71], [351, -131]], WIDE = [42, 58, 84, 110, 127, 120, 62];
const tail = (J, T) => { const sp = curve(sway(SPINE.map(T), J.p, 15, 0.3, 2), 6), n = sp.length - 1, wd = u => { const x = u * (WIDE.length - 1), i = Math.min(WIDE.length - 2, Math.floor(x)); return lerp(WIDE[i], WIDE[i + 1], x - i); };
  const at = (u, v, m = 1) => { const x = u * n, i = Math.max(0, Math.min(n - 1, Math.floor(x))), k = x - i, a = sp[i], b = sp[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, r = wd(Math.max(0, Math.min(1, u))) / 2 * v * m; return [lerp(a[0], b[0], k) - ty * r, lerp(a[1], b[1], k) + tx * r]; };
  const N = 14, low = [], top = []; for (let i = 0; i <= N; i++) { low.push(at(i / N, 1)); top.push(at(i / N, -1)); }
  const tip = [[...at(1.0, 1), 1], at(1.04, 0.92), [...at(1.09, 0.9), 1], [...at(1.05, 0.3), 1], at(1.12, 0.15), [...at(1.2, -0.05), 1], [...at(1.08, -0.45), 1], at(1.1, -0.8), [...at(1.12, -1.05), 1], at(1.02, -1.0)];
  const band = (u0, u1, b = 0.035) => [[...at(u0, 1.5), 1], at(u0 + b * 0.6, 0.7), at(u0 + b, 0), at(u0 + b * 0.6, -0.7), [...at(u0, -1.5), 1], [...at(u1, -1.5), 1], at(u1 + b * 0.6, -0.7), at(u1 + b, 0), at(u1 + b * 0.6, 0.7), [...at(u1, 1.5), 1]];
  return mk([...low.slice(0, N), ...tip, ...top.slice(0, N).reverse()], G, 11, { in: (g, t) => { for (const [a, b] of [[0.2, 0.3], [0.42, 0.52], [0.64, 0.74]]) t.fill(band(a, b), K); t.fill([[...at(0.86, 1.6), 1], at(0.88, 0.7), at(0.895, 0), at(0.88, -0.7), [...at(0.86, -1.6), 1], [...at(1.4, -2), 1], [...at(1.4, 2), 1]], K); t.fill([at(0.93, 0.25), at(1.0, 0.0), at(1.1, -0.1), at(1.0, 0.3)], '#383548'); } }); };

// ---- body: slim, three-quarter side view, the white chest patch on the front with its jagged upper edge
const TORSO = [[-62, -197], [-49, -209], [-43, -222], [-41, -262, 1], [17, -262, 1], [20, -224], [31, -208], [51, -194], [66, -168], [66, -128], [60, -92], [57, -66], [52, -30], [34, -8], [0, 0], [-34, -8], [-52, -28], [-59, -58], [-66, -82], [-76, -104], [-84, -130], [-85, -157], [-77, -182]];                 // a full, rounded chest that draws in to the belly
const PATCH = [[-112, -196, 1], [-112, -30], [-64, 0, 1], [-57, -26], [-48, -60], [-40, -96], [-33, -128], [-29, -146, 1], [-37, -167, 1], [-43, -148, 1], [-52, -174, 1], [-59, -154, 1], [-69, -180, 1], [-75, -160, 1], [-92, -184, 1]];
const white = T => (g, t) => { const P = PATCH.map(T); t.fill(P, W[0]); t.clip(P, () => t.fill([[-52, -14], [-42, -56], [-34, -94], [-27, -128], [-22, -168], [-36, -168], [-42, -128], [-49, -92], [-57, -56], [-64, -22], [-66, 4]].map(T), W[1])); t.pen(P.slice(2), t.lw * 0.85, undefined, [0, 0]); };
const body = (J, T) => mk(TORSO.map(T), G, 9, { ink: [[17, 11]], in: white(T) });

// ---- head: true side view, looking where he walks. Placed point by point over Cory's own side view of him (points are that drawing's pixels, enlarged
// 2.4 times and turned to the left), finished like the Story head. He grins there; here his mouth is a short, quiet line.
const SKULL = [[732, 192, 1], [788, 146], [838, 121], [888, 109], [942, 114, 1], [914, 180], [876, 246], [860, 312], [855, 380], [853, 450], [846, 516], [832, 574], [812, 618, 1], [848, 652], [886, 702], [910, 752], [922, 818, 1], [886, 788], [858, 768, 1], [868, 806], [858, 850, 1], [826, 812], [790, 790], [700, 730], [560, 660], [470, 420], [520, 262], [660, 200]];
const HAIR = [[736, 196, 1], [728, 150], [702, 116], [648, 84, 1], [656, 126], [654, 170, 1], [618, 130], [566, 92], [502, 60], [432, 44, 1], [458, 72], [470, 106, 1], [418, 74], [350, 54], [276, 48], [200, 64, 1], [246, 84], [306, 106, 1], [246, 108], [190, 122], [124, 164], [78, 210], [44, 262, 1], [106, 250], [178, 246, 1], [116, 288], [76, 346], [54, 398], [40, 456, 1], [94, 428], [160, 416, 1], [146, 456], [142, 520, 1], [198, 492], [256, 470, 1], [246, 520], [258, 592, 1], [286, 540], [326, 478, 1],
  [350, 462], [356, 508], [368, 580, 1], [398, 534], [434, 484], [457, 430], [457, 372], [432, 302, 1], [476, 300], [530, 304], [580, 286], [624, 254], [672, 222]];
const RIM = [[430, 292], [500, 302], [562, 336], [610, 390], [638, 460], [646, 536], [630, 604], [592, 652], [510, 680], [440, 560]];
const MASK = [[432, 304, 1], [490, 324], [543, 360], [585, 412], [609, 474], [614, 538], [600, 596], [566, 640], [505, 668], [434, 696], [376, 676, 1], [352, 612], [332, 544], [316, 470, 1], [360, 440], [404, 418], [428, 372]];
const EYE = [[384, 592, 1], [428, 562], [476, 520, 1], [490, 566], [494, 616], [486, 662], [466, 692], [434, 702], [408, 692], [392, 656], [386, 622]];
const low = pts => pts.map(([x, y, c]) => { const v = y > 676 ? 676 + (y - 676) * 0.76 : y; return c ? [x, v, 1] : [x, v]; });       // the muzzle is only about three quarters as tall as in the sketch, where he bares his teeth
const MUZZLE = low([[282, 687], [326, 671], [372, 667], [402, 689], [434, 699], [472, 687], [512, 665], [560, 645], [610, 636], [680, 641], [744, 650], [804, 676, 1], [764, 704], [806, 718], [854, 750, 1], [800, 758], [768, 766], [804, 818, 1], [748, 806], [694, 802, 1], [702, 842, 1], [640, 836], [560, 844], [470, 844], [392, 833], [336, 809], [304, 780], [282, 748], [266, 716]]);
const LID = '#9a98ab';
/** The eye, narrow and upright behind the bridge of the nose, cut off above by the slanting brow, looking ahead. lid: 0 open, 1 half closed, 2 closed. */
const eye = lid => lid === 2 ? [mk(EYE, [LID, LID], 0, { w: 0.5 }), (g, t) => t.pen([[385, 616], [405, 645], [436, 657], [466, 647], [492, 614]], 15, undefined, [1, 1])]
  : [mk(EYE, W, 0, { w: 0.5, in: (g, t) => { t.fill([[376, 590, 1], [478, 512, 1], [496, 566, 1], [446, 590], [390, 622, 1]], W[1]); t.dot(412, 645, 12, 29, t.ink, 0.03); t.dot(409, 631, 4.4, 9.6, '#fff', 0.03); if (lid) { t.fill([[370, 580, 1], [480, 500, 1], [510, 560, 1], [506, 622, 1], [440, 640], [374, 650, 1]], LID); t.pen([[374, 648], [440, 638], [506, 620]], 9, undefined, [0, 0]); } } })];
const HEAD = lid => [
  mk(SKULL, G, 0, { ink: [[0, 21]], sh: [[[944, 112], [898, 176], [854, 240], [836, 306], [830, 372], [828, 450], [818, 520], [800, 580], [778, 622], [830, 668], [864, 716], [884, 770], [900, 830], [960, 830], [960, 640], [880, 560], [884, 300]], [[784, 690], [826, 730], [846, 770], [860, 850], [820, 816], [780, 790]]] }),
  mk([[752, 232, 1], [788, 198], [832, 164, 1], [820, 234], [802, 304, 1], [776, 266]], W, 0, { w: 0.85, sh: [[[832, 162], [792, 208], [762, 236], [782, 230], [812, 200]]] }),
  mk(RIM, W, 0, { ink: false }), mk(MASK, [K, K], 0, { w: 0.6 }),
  // the eye, narrow and upright behind the bridge of the nose, cut off above by the slanting brow, looking ahead
  ...eye(lid),
  mk(MUZZLE, W, 0, { w: 0.95, sh: [low([[300, 774], [340, 801], [394, 821], [470, 831], [560, 830], [640, 821], [690, 803], [706, 844], [640, 856], [470, 870], [330, 830]])] }),
  (g, t) => { t.dot(263, 693, 24, 19, t.ink, -0.12); t.dot(256, 686, 8, 4.4, '#fff', -0.3); t.pen(low([[296, 767], [324, 778], [354, 785], [386, 790]]), 6.4, undefined, [0, 1]); },
  mk(HAIR, W, 0, { ink: [[0, 38]], sh: [
    [[654, 172], [656, 126], [646, 82], [634, 122], [620, 134]], [[470, 108], [458, 72], [430, 44], [442, 84], [420, 78]], [[200, 64], [246, 86], [306, 107], [330, 104], [290, 92], [246, 76]], [[44, 262], [106, 252], [178, 247], [204, 238], [150, 236], [100, 242]], [[40, 456], [94, 430], [160, 418], [182, 404], [130, 410], [86, 422]],
    [[142, 520], [200, 494], [256, 472], [246, 520], [258, 592], [288, 540], [326, 478], [350, 462], [356, 508], [368, 580], [400, 536], [437, 485], [461, 430], [461, 372], [434, 300], [422, 318], [438, 374], [437, 424], [414, 472], [386, 516], [368, 512], [352, 424], [310, 440], [276, 494], [270, 440], [206, 462], [158, 492]]] }),
];

const head = lid => [{ parts: HEAD(lid), ox: 528, oy: 778, k: 0.53, x: 0, y: 0 }];
export default {
  rig: { hip: 390, thigh: 152, shin: 152, stride: 430, reach: 118, roll: 0.62, chest: [-8, -186], neck: [-14, -200], head: [-12, -254], shoulder: [32, -177], shoulderFar: [-36, -168], arm: 82, forearm: 126, lean: -0.02,
    // the robot arm (near) is heavy: a small swing that answers late; the other arm goes a little further
    swing: [0.14, 0.24], swingAt: [0, 0.13], elbow: [0.44, 0.46], pump: [0.08, 0.16], after: [0.10, 0.04], follow: [0.02, 0.08] },
  line: 5,
  body(J) { const T = q => { const v = J.up(q); return q[2] ? [...v, 1] : v; };
    return [{ parts: [...farArm(J.farArm), ...leg(J, J.far, false), tail(J, T), body(J, T), ...leg(J, J.near, true, T), ...nearArm(J.nearArm)] }]; },
  back: null,
  head: head(0), half: head(1), shut: head(2),
};
