// The walk shared by the four heroes in the portal scene. A figure is drawn facing LEFT, like the pictures it is made from, and is
// turned round when it is saved. Units: Flash is about 1000 high; the ground is y = 0, up is negative, x = 0 is under the hips.
// p is how far through the walk he is, 0..1: the near foot lands at 0, the far foot at 0.5. Angles in radians, + is clockwise.
import { place, cap } from '../heroes/kit.js';
export { place, cap };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
export const wave = (p, off = 0) => Math.sin((p + off) * 2 * Math.PI), mod = v => v - Math.floor(v);
const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/** Smooth closed or open curve through [time, value] keys; loops over 0..1 when loop is set. */
export const keys = (ks, p) => { const n = ks.length; p = mod(p); let i = 0; while (i < n - 1 && ks[i + 1][0] <= p) i++; const at = j => { const w = Math.floor(j / n), k = ks[((j % n) + n) % n]; return [k[0] + w, k[1]]; }; const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], u = (p - b[0]) / (c[0] - b[0] || 1), m1 = (c[1] - a[1]) / (c[0] - a[0] || 1) * (c[0] - b[0]), m2 = (d[1] - b[1]) / (d[0] - b[0] || 1) * (c[0] - b[0]), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[1] + (u3 - u2) * m2; };

export const DEFAULT = {
  hip: 348, thigh: 131, shin: 131, ankle: 92,          // hip height, leg bones, ankle height above the sole
  heel: 62, ball: 88,                                  // sole: heel behind and ball of the foot in front of the ankle
  hipGap: 12,                                          // how far the two hips are apart (near one a little behind and lower)
  stride: 420, stance: 0.58, reach: 118, lift: 40,     // ground covered per whole walk; part of it a foot is down; how far ahead it lands; how high it swings
  roll: 0.85, toeUp: 0.32,                             // heel-off angle, toe-up angle on landing
  bob: 11, lean: -0.05,                                // rise and fall of the hips; lean of the body (negative = into the walk)
  chest: [-8, -216], neck: [-14, -248],                // from the hips, when upright
  head: [-16, -262], nod: 0.022,                       // where the head is hung on, from the hips
  arm: 96, forearm: 96, shoulder: [10, -206], shoulderFar: [-34, -204],
  // Every hero has a manner of his own here; each of these may be one number or [near arm, far arm].
  swing: 0.52, swingAt: 0.06, elbow: 0.42, pump: 0.32, // arm swing either side of swingAt; bend of the elbow and how much more when the arm is in front
  after: 0.04, follow: 0.06, hold: 0, wrist: 0,        // how late the arm answers the legs, and the forearm the arm (parts of a walk); how much it lingers at each end; how far the hand trails
};

/** Every joint at moment p. Points are [x, y]. */
export function pose(o, p) {
  const R = { ...DEFAULT, ...o }, J = { p, R };
  const y = -R.hip + R.bob * keys([[0, 0.35], [0.1, 1], [0.27, -0.75], [0.4, -0.75], [0.5, 0.35], [0.6, 1], [0.77, -0.75], [0.9, -0.75]], p);
  J.hip = [0, y]; J.lean = R.lean + 0.012 * Math.cos(p * 4 * Math.PI); J.twist = Math.cos(p * 2 * Math.PI);          // twist: +1 near hip forward, near shoulder back
  const up = v => { const q = rot(v, J.lean); return [J.hip[0] + q[0], J.hip[1] + q[1]]; }; J.up = up;
  J.chest = up(R.chest); J.neck = up(R.neck); J.head = up(R.head); J.headTurn = R.nod * Math.cos((p - 0.09) * 4 * Math.PI);
  const leg = (q, side) => {                            // q: this leg's own time, 0 = landing. side: +1 near, -1 far
    q = mod(q); const S = R.stance, D = R.stride, ground = -R.reach + q * D; let pitch, A;               // pitch + = heel up
    const flat = [0, -R.ankle], about = (px, a, at) => { const v = rot([-px, -R.ankle], -a); return [at + px + v[0], v[1]]; };     // turn the foot about a point px of its sole
    const off = -R.reach + S * D, aOff = R.roll, landing = -R.toeUp;
    if (q < S) { const k = q / S; pitch = k < 0.16 ? landing * (1 - ease(k / 0.16)) : k > 0.52 ? aOff * ((k - 0.52) / 0.48) ** 1.5 : 0; A = pitch < 0 ? about(R.heel, pitch, ground) : pitch > 0 ? about(-R.ball, pitch, ground) : [ground, flat[1]]; }
    else { const k = (q - S) / (1 - S), a = about(-R.ball, aOff, off), b = about(R.heel, landing, -R.reach), v0 = D * (1 - S), h = (x, y, m0, m1) => { const k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * x + (k3 - 2 * k2 + k) * m0 + (-2 * k3 + 3 * k2) * y + (k3 - k2) * m1; };
      A = [h(a[0], b[0], v0 * 0.15, v0 * 0.55), h(a[1], b[1], -30, 26) - R.lift * Math.sin(Math.PI * k) ** 1.2 * (1 - 0.35 * k)]; pitch = keys([[0, aOff], [0.14, aOff * 1.08], [0.42, aOff * 0.42], [0.72, landing * 0.7], [0.94, landing]].map(([t, v]) => [t, v]), Math.min(k, 0.94)); }
    const hip = [J.hip[0] + (side > 0 ? 6 : -6) - side * 0 - J.twist * side * 7, J.hip[1] + (side > 0 ? R.hipGap / 2 : -R.hipGap / 2)];
    const dx = A[0] - hip[0], dy = A[1] - hip[1], L = Math.hypot(dx, dy), T = R.thigh, B = R.shin, d = Math.min(L, (T + B) * 0.9985), c = clamp((T * T + d * d - B * B) / (2 * T * d), -1, 1), a = Math.atan2(dy, dx) + Math.acos(c), knee = [hip[0] + Math.cos(a) * T, hip[1] + Math.sin(a) * T];
    const toe = q < S ? Math.max(0, Math.min(pitch, 0.75)) * 0.8 : Math.min(R.roll, 0.75) * 0.8 * (1 - ease((q - S) / (1 - S) / 0.36));
    return { hip, knee, ankle: A, pitch: -pitch * -1, foot: -pitch, toe, bend: Math.PI - 2 * Math.asin(clamp(d / (T + B))), down: q < S };
  };
  J.near = leg(p, 1); J.far = leg(p + 0.5, -1);
  const arm = (q, side) => { const own = v => Array.isArray(v) ? v[side > 0 ? 0 : 1] : v, s = up(side > 0 ? R.shoulder : R.shoulderFar), hold = own(R.hold), late = own(R.after), at = d => { const c = Math.cos((q - d) * 2 * Math.PI); return c + hold * (Math.tanh(c * 2.6) / Math.tanh(2.6) - c); }; s[0] += J.twist * side * 9;
    const f = at(late), g = at(late + own(R.follow)), a = own(R.swingAt) - own(R.swing) * f, e = own(R.elbow) + own(R.pump) * (0.5 - 0.5 * g), dir = v => [-Math.sin(v), Math.cos(v)];                       // f +1: this arm is furthest back; a, e: forward is +
    const el = [s[0] + dir(a)[0] * R.arm, s[1] + dir(a)[1] * R.arm], w = a + e, wr = [el[0] + dir(w)[0] * R.forearm, el[1] + dir(w)[1] * R.forearm], hand = w - own(R.wrist) * Math.sin((q - late - own(R.follow)) * 2 * Math.PI); return { shoulder: s, elbow: el, wrist: wr, upper: a, lower: w, hand, bend: e, front: -f }; };
  J.nearArm = arm(p, 1); J.farArm = arm(p + 0.5, -1);
  return J;
}
/** Points given round a joint (origin at the joint, drawn upright), put where the joint is now. */
export const on = (pts, [x, y], a = 0, k = 1) => place(pts, x, y, a, k);
/** A limb hanging down from its joint: angle v is its swing, + forward (to the left). */
export const hang = (pts, [x, y], v, k = 1) => place(pts, x, y, v, k);
/** Bends the front of a foot: everything ahead of the ball turns up by a, smoothly. Points round the ankle, facing left, sole at y = ankle. */
export const flex = (pts, ball, ankle, a, soft = 40) => a ? pts.map(([x, y, c]) => { const k = ease((-ball - x + soft * 0.4) / soft); if (k <= 0) return c ? [x, y, 1] : [x, y]; const q = rot([x + ball, y - ankle], a * k); return c ? [q[0] - ball, q[1] + ankle, 1] : [q[0] - ball, q[1] + ankle]; }) : pts;
/** A tapering tail or lock of hair: a spine that waves from the root on. n points of [x, y]; amp grows along it; lag = how late the tip follows. */
export const sway = (spine, p, amp = 14, lag = 0.35, beat = 1, axis = [0.3, 1]) => { const n = spine.length - 1; return spine.map(([x, y, c], i) => { const u = i / n, d = amp * u ** 1.4 * wave(p * beat, -lag * u); const q = [x + axis[0] * d, y + axis[1] * d]; return c ? [...q, 1] : q; }); };
/** Bends an outline drawn along a spine to follow the same spine after it has moved (both lists the same length). */
export const follow = (pts, from, to) => { const L = [0]; for (let i = 1; i < from.length; i++) L.push(L[i - 1] + Math.hypot(from[i][0] - from[i - 1][0], from[i][1] - from[i - 1][1])); return pts.map(([x, y, c]) => { let best = 1e9, at = 0, off = 0; for (let i = 0; i < from.length - 1; i++) { const a = from[i], b = from[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2, i ? 0 : -9, i < from.length - 2 ? 1 : 9), px = a[0] + dx * u, py = a[1] + dy * u, d = Math.hypot(x - px, y - py); if (d < best) { best = d; at = i + u; off = ((x - a[0]) * dy - (y - a[1]) * dx) / Math.sqrt(l2); } } const N = v => { const i = clamp(Math.floor(v), 0, to.length - 2), u = v - i, a = to[i], b = to[i + 1]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }, P = N(at), T = (() => { const a = N(clamp(at - 0.35, 0, to.length - 1)), b = N(clamp(at + 0.35, 0, to.length - 1)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; })(), q = [P[0] + T[1] * off, P[1] - T[0] * off]; return c ? [...q, 1] : q; }); };

/** The big side-on shoe with its sock, from Zean's approved picture: points round the ankle, facing left, sole at y = 92. c = { shoe, flash, sock } as [fill, tone]; hi = highlight colour. */
export function shoe(J, leg, c, { hi = '#6f8ffb', k = 1, near = true } = {}) {
  const Z = ([x, y, s]) => { const q = [(x - 176) * 0.86, (y - 936) * 0.86 + 1]; return s ? [...q, 1] : q; }, A = J.R.ankle, m = (pts, bend = true) => { let q = pts.map(Z); if (bend && leg.toe) q = q.map(([x, y, s]) => { const k = ease((14 - x) / 120) * (0.62 + 0.38 * clamp((y + 10) / 90)), v = rot([x + J.R.ball * 0.8, y - 92], leg.toe * k), w = [v[0] - J.R.ball * 0.8, v[1] + 92]; return s ? [...w, 1] : w; }); return place(q, leg.ankle[0], leg.ankle[1], leg.foot, A / 92 * k); }, D = near ? 1 : 0.8;
  const sole = [[130, 920], [102, 929], [79, 943], [60, 960], [46, 981], [38, 1005], [39, 1026], [54, 1037], [84, 1042], [134, 1042], [190, 1041], [230, 1038], [246, 1022], [253, 996], [254, 970], [249, 946], [241, 926], [230, 914], [180, 926]];
  return [{ p: m(sole), f: c.shoe[0], s: c.shoe[1], d: 13 * D, hi: [[m([[72, 968], [94, 948], [122, 938], [104, 954], [84, 974]]), hi]] },
    { p: m([[118, 1012, 1], [140, 996], [162, 986], [187, 981, 1], [184, 1012, 1], [150, 1013]]), f: c.flash[0], s: c.flash[1], w: 0.75 },
    { p: m([[146, 846], [130, 850], [118, 865], [114, 886], [118, 906], [130, 922], [148, 932], [170, 936], [196, 932], [220, 924], [234, 913], [238, 894], [236, 874], [228, 858], [214, 847], [196, 843]], false), f: c.sock[0], s: c.sock[1], d: 10 * D }];
}
