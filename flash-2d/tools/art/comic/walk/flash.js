// Flash walking into the portal: the head is the approved one from flash_stand.js; the body is redrawn side-on for the walk.
// Drawn facing LEFT. The robot arm is the one nearest to us (after the picture is turned round it is his right arm).
import stand from '../heroes/flash_stand.js';
import { robotArm } from '../heroes/robot_arm.js';
import { C } from '../heroes/palette.js';
import { line as curve, outline } from '../flat.js';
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
const leg = (J, l, near, hull) => { const h = [l.hip[0] + (near ? 5 : -18), l.hip[1] + (near ? 0 : -4)], a = [l.ankle[0], l.ankle[1] - 22], p = limb([h, mid(h, l.knee, 0.36), l.knee, mid(l.knee, a, 0.64), a], [60, 54, 44, 36]), n = 24, more = {};
  if (near) { let i = 0, j = 0; while (i < n && within(p[i], hull)) i++; while (j < n && within(p[2 * n + 6 - j], hull)) j++; more.ink = [[Math.max(0, i - 1), Math.min(2 * n + 6, 2 * n + 7 - j)]]; }
  return [mk(p, near ? G : FAR, near ? 7 : 5, more), ...shoe(J, l, near ? COL : COLF, near ? { near } : { near, hi: '#5674e0' })]; };

// one folded finger: a squared block, t0 wide at the top and t1 at the bottom, with the crease of its joint
const block = (w, l, t0 = 1, t1 = 0.8) => { const a = w / 2 * t0, b = w / 2 * t1, m = (a + b) / 2 * 1.05; return [[-a, 0.22 * l], [-a * 0.86, 0.07 * l], [-a * 0.45, 0], [a * 0.45, 0], [a * 0.86, 0.07 * l], [a, 0.22 * l], [m, 0.55 * l], [b, 0.8 * l], [b * 0.8, 0.94 * l], [b * 0.35, l], [-b * 0.35, l], [-b * 0.8, 0.94 * l], [-b, 0.8 * l], [-m, 0.55 * l]]; };
const digit = (f, c, [x, y, w, l, r], t0, t1, crease, hi) => ({ p: f(place(block(w, l, t0, t1), x, y, r)), f: c[0], s: c[1], d: 3, w: 0.8,
  lines: [[f(place([[-w * 0.3, crease * l - 1], [0, crease * l + 1.2], [w * 0.3, crease * l - 1]], x, y, r)), 2.2]], hi: hi ? [[f(place([[-w * 0.26, l * 0.34], [-w * 0.2, l * 0.14], [w * 0.05, l * 0.09], [-w * 0.08, l * 0.2], [-w * 0.16, l * 0.4]], x, y, r)), '#ffffff']] : [] });
// ---- the far arm: grey fur, white glove with a rolled cuff, the hand softly closed (we see its palm side, thumb in front)
const glove = (a, c) => { const f = pts => place(pts, a.wrist[0], a.wrist[1], a.lower + 0.1 * a.front, 1.2), q = (p, d, more = {}) => ({ p: f(p), f: c[0], s: c[1], d, w: 0.85, ...more });
  return [
    // palm
    q([[-18, 4, 1], [18, 4, 1], [24, 14], [27, 28], [26, 46, 1], [-26, 48, 1], [-27, 30], [-25, 16]], 4),
    // the fingers, loosely curled towards us: tips lying back on the palm, bends at the bottom
    ...[[21.5, 37, 13, 22, -0.1], [8, 34, 14.5, 28, -0.04], [-6, 33, 15, 30, 0.02], [-20, 35, 15, 27, 0.07]].map(d => digit(f, c, d, 0.82, 1, 0.42, false)),
    // thumb, lying along the first finger
    q([[-17, 5, 1], [-25, 8], [-32, 15], [-37, 26], [-37.5, 37], [-34, 44], [-28.5, 45.5], [-24.5, 41], [-23.5, 32], [-20, 21], [-13, 12, 1]], 3, { ink: [[0, 10]] }),
    // rolled cuff
    q([[-22, -10], [-8, -14], [9, -13], [23, -8], [27, 2], [23, 11], [8, 15], [-9, 15], [-23, 11], [-27, 1]], 5),
  ]; };
// it swings a little further forward than the near one, so the hand never hides behind the hips
const farArm = a0 => { const up = 0.13 + 0.6 * a0.upper, lo = up + 0.8 * a0.bend, s = a0.shoulder, d = v => [-Math.sin(v), Math.cos(v)], L1 = 84, L2 = 88,
  el = [s[0] + d(up)[0] * L1, s[1] + d(up)[1] * L1], a = { ...a0, elbow: el, wrist: [el[0] + d(lo)[0] * L2, el[1] + d(lo)[1] * L2], upper: up, lower: lo };
  return [mk(cap([a.shoulder, a.elbow, a.wrist], [38, 32, 27]), FAR, 5), ...glove(a, COLF.sock)]; };

// ---- the robot arm: three rigid pieces of Cory's close-up (ball, ribbed upper arm, big forearm), each turning on its own joint
const SH = [93, 200], EL = [338, 168], WR = [562, 117], SIZE = 0.62;
// puts a point of the close-up on a limb: A -> the joint, B -> len further along it. squeeze: beyond that much of the close-up (the ball), the rest is squeezed to fit, so all four ribs show between ball and forearm
const frame = (A, B, len, joint, ang, squeeze = 0) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, ka = squeeze ? (len - squeeze * SIZE) / (L - squeeze) : len / L, c = Math.cos(ang), s = Math.sin(ang);
  return ([x, y]) => { const d = (x - A[0]) * ux + (y - A[1]) * uy, al = squeeze ? (d < squeeze ? d * SIZE : squeeze * SIZE + (d - squeeze) * ka) : d * ka, ac = (-(x - A[0]) * uy + (y - A[1]) * ux) * SIZE; return [joint[0] + ac * c - al * s, joint[1] + ac * s + al * c]; }; };
/** The steel fist, seen from the back of the hand as the arm hangs: plate, four folded fingers, and the thumb turned in under the first two. Round the wrist, y along the arm, -x forwards. */
const fist = (a) => { const f = pts => place(pts.map(p => [p[0], p[1] + 7, ...p.slice(2)]), a.wrist[0], a.wrist[1], a.lower + 0.08 * a.front, 1.26), q = (p, d, more = {}) => ({ p: f(p), f: HAND[0], s: HAND[1], d, w: 0.85, ...more });
  return [
    // back of the hand
    q([[-19, -22, 1], [19, -22, 1], [20, -8], [24, 6], [28, 20], [28.5, 30], [26.5, 44, 1], [-30, 48, 1], [-31, 36], [-30, 22], [-26, 8], [-21, -6]], 5, { hi: [[f([[-25, 18], [-21, 10], [-13, 7], [-18, 14], [-24, 30]]), '#ffffff']] }),
    // thumb: its mound on the front of the hand, the joint, then the last piece lying under the first two fingers
    q([[-20, 6, 1], [-30, 12], [-37, 24], [-41, 37], [-42, 49], [-39, 59], [-32, 68], [-22, 74.5], [-10, 77], [0.5, 75], [6, 69], [5, 61], [-2, 56, 1], [-16, 54], [-27, 42], [-24, 22]], 4, { ink: [[0, 12]], lines: [[f([[-42, 49], [-36, 49.5], [-31, 53]]), 2.6, [0, 1]]] }),
    // the fingers, folded: knuckles on top, tips turned under. The little finger is nearest to us.
    ...[[-25.5, 39, 16, 23, 0.08], [-11, 37.5, 16, 25, 0.03], [3.5, 38, 15, 23, -0.04], [19, 40, 14.5, 18.5, -0.1]].map(d => digit(f, HAND, d, 1, 0.8, 0.52, true)),
  ]; };
const nearArm = a => { const o = { size: SIZE, line: 3.8 }, ball = robotArm(frame(SH, EL, Math.hypot(EL[0] - SH[0], EL[1] - SH[1]) * SIZE, a.shoulder, a.upper), o),
  up = robotArm(frame(SH, EL, Math.hypot(a.elbow[0] - a.shoulder[0], a.elbow[1] - a.shoulder[1]), a.shoulder, a.upper, 58), { ...o, thin: 0.9, line: 3.3 }),
  lo = robotArm(frame(EL, WR, Math.hypot(a.wrist[0] - a.elbow[0], a.wrist[1] - a.elbow[1]), a.elbow, a.lower), o);
  return [up[0], ball[1], ...fist(a), lo[2], lo[3]]; };

// ---- tail: thick, ringed, black tip with fur points; it sways from the root
const SPINE = [[30, -32], [108, -22], [188, -30], [260, -62], [316, -112], [350, -172]], WIDE = [84, 112, 126, 124, 110, 84, 40];
const tail = (J, T) => { const sp = curve(sway(SPINE.map(T), J.p, 15, 0.3, 2), 6), n = sp.length - 1, wd = u => { const x = u * (WIDE.length - 1), i = Math.min(WIDE.length - 2, Math.floor(x)); return lerp(WIDE[i], WIDE[i + 1], x - i); };
  const at = (u, v, m = 1) => { const x = u * n, i = Math.max(0, Math.min(n - 1, Math.floor(x))), k = x - i, a = sp[i], b = sp[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, r = wd(Math.max(0, Math.min(1, u))) / 2 * v * m; return [lerp(a[0], b[0], k) - ty * r, lerp(a[1], b[1], k) + tx * r]; };
  const N = 14, low = [], top = []; for (let i = 0; i <= N; i++) { low.push(at(i / N, 1)); top.push(at(i / N, -1)); }
  const tip = [[...at(1.0, 1), 1], at(1.04, 0.92), [...at(1.09, 0.9), 1], [...at(1.05, 0.3), 1], at(1.12, 0.15), [...at(1.2, -0.05), 1], [...at(1.08, -0.45), 1], at(1.1, -0.8), [...at(1.12, -1.05), 1], at(1.02, -1.0)];
  const band = (u0, u1, b = 0.035) => [[...at(u0, 1.5), 1], at(u0 + b * 0.6, 0.7), at(u0 + b, 0), at(u0 + b * 0.6, -0.7), [...at(u0, -1.5), 1], [...at(u1, -1.5), 1], at(u1 + b * 0.6, -0.7), at(u1 + b, 0), at(u1 + b * 0.6, 0.7), [...at(u1, 1.5), 1]];
  return mk([...low.slice(0, N), ...tip, ...top.slice(0, N).reverse()], G, 11, { in: (g, t) => { for (const [a, b] of [[0.2, 0.3], [0.42, 0.52], [0.64, 0.74]]) t.fill(band(a, b), K); t.fill([[...at(0.86, 1.6), 1], at(0.88, 0.7), at(0.895, 0), at(0.88, -0.7), [...at(0.86, -1.6), 1], [...at(1.4, -2), 1], [...at(1.4, 2), 1]], K); t.fill([at(0.93, 0.25), at(1.0, 0.0), at(1.1, -0.1), at(1.0, 0.3)], '#383548'); } }); };

// ---- body: slim, three-quarter side view, the white chest patch on the front with its jagged upper edge
const TORSO = [[-56.5, -196], [-8, -204], [42.5, -194], [64.5, -166], [67, -128], [56, -88], [52.5, -50], [61.5, -14], [53.5, 22], [16, 40], [-28, 32], [-54, 6], [-58.5, -32], [-61, -70], [-78.5, -114], [-88.5, -152], [-79.5, -186]];
const PATCH = [[-100.5, -190, 1], [-100.5, -40], [-65, 6, 1], [-43, -14], [-19, -52], [-1.5, -92], [9.5, -128], [14, -152, 1], [7.5, -162, 1], [3, -144, 1], [-8, -166, 1], [-14.5, -150, 1], [-25.5, -172, 1], [-34.5, -156, 1], [-45.5, -176, 1], [-54, -162, 1], [-65, -180, 1], [-74, -168, 1], [-85, -186, 1]];
const body = (J, T) => mk(TORSO.map(T), G, 9, { in: (g, t) => { const P = PATCH.map(T); t.fill(P, W[0]); t.clip(P, () => t.fill([[-36, -12], [-12, -52], [4, -92], [14, -128], [18, -170], [0, -170], [-2, -128], [-12, -90], [-28, -52], [-52, -10], [-60, 16]].map(T), W[1])); t.pen(P.slice(2), t.lw * 0.85, undefined, [0, 0]); } });

const HEAD = stand.parts.slice(-10);
export default {
  rig: { hip: 390, thigh: 152, shin: 152, stride: 430, reach: 118, roll: 0.62, chest: [-8, -186], neck: [-14, -200], head: [-14, -202], shoulder: [38, -162], shoulderFar: [-50, -168], arm: 82, forearm: 126, swing: 0.40, swingAt: -0.02, elbow: 0.52, pump: 0.26, lean: -0.02 },
  line: 5,
  body(J) { const T = q => { const v = J.up(q); return q[2] ? [...v, 1] : v; };
    return [{ parts: [...farArm(J.farArm), ...leg(J, J.far, false), tail(J, T), body(J, T), ...leg(J, J.near, true, outline(TORSO.map(T), 4).P), ...nearArm(J.nearArm)] }]; },
  back: null,
  head: [{ parts: HEAD, ox: 248, oy: 356, k: 1.16, x: 0, y: 0, light: stand.light }],
};
