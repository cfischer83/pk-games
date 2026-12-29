// Keenara walking: the approved head from the story (heroes/keenara.js) on the body the covers and the game sprite give her: white fur,
// teal metal chest top, both arms and everything from the waist down teal metal, shin and boot in one armoured piece, long white fox tail.
// Metal is rigid: every plate is drawn once round its own joint and only turned and moved.
import story from '../heroes/keenara.js';
import { C } from '../heroes/palette.js';
import { cap, place, hang, sway, clamp, ease, mod } from './rig.js';
import { line } from '../flat.js';

const TEAL = C.teal, FAR = ['#16827f', '#0e5d60'], HI = '#7fe0cf', HIF = '#2aa79b', W = C.white, SOLE = ['#8fe6d6', '#4fbfae'], SOLEF = ['#4fb5a8', '#2f8f88'], DARK = '#0f5f60';
const mk = (p, c, d = 0, more = {}) => ({ p, f: c[0], s: c[1], d, ...more });
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2;
const ball = ([x, y], r, n = 12) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y + Math.sin(i / n * 2 * Math.PI) * r]);
const bolt = ([x, y], r, near = true) => (g, t) => { t.dot(x, y, r + 1.7, r + 1.7, t.ink); t.dot(x, y, r, r, near ? DARK : '#0b4a4d'); t.dot(x - r * 0.28, y - r * 0.3, r * 0.42, r * 0.34, near ? '#c9fff4' : '#6fd0c0'); };

// ---------------------------------------------------------------- legs: thigh plate, knee ball, and the big plated boot of the Issue 149 cover and
// the line-up: a stiff shin that widens down to the ankle with ruled plate lines fanning out, a rim round the foot that runs along with the sole, a rounded
// toe cap (it is hinged) and a thick flat sole with a lighter edge. The shin ends in a circle round the ankle, so it can turn inside the rim
// without either piece bending. Points round the ankle, sole at y = 92.
const THIGH = [[-30, -18], [-38, 12], [-38, 46], [-31, 82], [-22, 114], [-12, 134], [11, 134], [21, 114], [29, 82], [37, 46], [38, 12], [30, -18], [0, -30]];
const SHIN = [[-26, -136, 1], [-54, -8, 1], [-55, 12], [-46, 32], [-26, 48], [0, 54], [26, 48], [46, 32], [55, 12], [54, -8, 1], [26, -136, 1]];
const S_LINES = [[[-9, -106], [-27, 40]], [[4, -106], [4, 44]], [[14, -106], [36, 36]]], S_RING = [[-32, -106], [-14, -99], [12, -99], [32, -107]];
const S_HI = [[-21, -92, 1], [-14, -91, 1], [-30, -10, 1], [-42, -12, 1]], S_SH = [[-40, -146], [40, -146], [34, -108], [12, -101], [-14, -101], [-34, -108]];
const RIM = [[-60, 0, 1], [-42, 15], [-16, 24], [12, 25], [40, 17], [64, -2, 1], [70, 32], [71, 71, 1], [-58, 71, 1], [-61, 34]], RIM_LINE = [[-60, 38], [-20, 48], [24, 49], [70, 40]];
const BALL = 76, TOE_UP = [[31, -20, 1], [35, -42], [27, -63], [5, -76], [-23, -74], [-47, -60], [-63, -40], [-70, -20, 1]], TOE_SOLE = [[31, -22, 1], [-70, -22, 1], [-77, -19.5], [-80.5, -11], [-77, -2.5], [-70, 0, 1], [31, 0, 1]];
const FOOT_SOLE = [[65, 68, 1], [72, 70.5], [75.5, 80], [72, 89.5], [65, 92, 1], [-78, 92, 1], [-78, 68, 1]];
function leg(J, l, near, q) {
  const c = near ? TEAL : FAR, sc = near ? SOLE : SOLEF, D = near ? 1 : 0.7, A = J.R.ankle, S = J.R.stance, k = (q - S) / (1 - S), w = q < S ? (l.foot < 0 ? 1 : 0) : ease(clamp(1 - k / 0.4));
  const F = pts => place(pts, l.ankle[0], l.ankle[1], l.foot), bp = F([[-BALL, A]])[0], Tp = pts => place(pts, bp[0], bp[1], l.foot * (1 - w));
  const vt = ang(l.hip, l.knee), vs = ang(l.knee, l.ankle), Th = pts => hang(pts, l.hip, vt);
  const Sh = pts => hang(pts, l.ankle, vs);
  return [
    mk(Th(THIGH), c, 9 * D, { hi: near ? [[Th([[-22, 6], [-28, 34], [-27, 66], [-20, 64], [-21, 34], [-16, 8]]), HI]] : [] }),
    bolt(Th([[1, 4]])[0], 8.5, near),
    mk(Sh(SHIN), c, 13 * D, { sh: [Sh(S_SH)], hi: [[Sh(S_HI), near ? HI : HIF]], lines: [[Sh(S_RING), 3.4, [0, 0]], ...S_LINES.map(L => [Sh(L), 3.4, [0, 0]])] }),
    mk(F(FOOT_SOLE), sc, 6 * D), mk(F(RIM), c, 9 * D, { lines: [[F(RIM_LINE), 3.2, [0, 0]]] }),
    mk(Tp(TOE_SOLE), sc, 6 * D), mk(Tp(TOE_UP), c, 10 * D, { hi: near ? [[Tp([[-50, -47], [-32, -62], [-8, -66], [-26, -55], [-43, -40]]), HI]] : [] }),
    mk(ball(l.knee, 23), c, 7 * D, { hi: near ? [[ball([l.knee[0] - 7, l.knee[1] - 8], 6, 8), HI]] : [] }),
  ];
}

// ---------------------------------------------------------------- arms: three ball joints, barrel forearm with its bolt, metal fist
const FOREARM = [[-13, -14], [-23, 4], [-29, 32], [-28, 62], [-21, 86], [-12, 99], [12, 99], [21, 86], [27, 62], [28, 32], [23, 4], [13, -14], [0, -18]];
const HK = 1.14;
const FIST = [[-16, -2], [-28, 12], [-34, 32], [-34, 52], [-28, 65], [-20, 69], [-13, 66], [-6, 71], [2, 67], [9, 70], [15, 65], [22, 63], [28, 52], [29, 32], [26, 14], [16, -2]];
const KNUCKLES = [[-33, 37], [-18, 44], [0, 46], [16, 44], [29, 37]], FINGERS = [[[-13, 67], [-12, 56], [-11, 45]], [[2, 68], [3, 57], [3, 46]], [[15, 66], [16, 55], [16, 45]]];
const THUMB = [[-18, 12], [-35, 30], [-33, 53]];
function hand(a, near) {
  const c = near ? TEAL : FAR, D = near ? 1 : 0.7, H = pts => hang(pts, a.wrist, a.lower + 0.1, HK);
  return [
    mk(H(FIST), c, 8 * D, { w: 0.9, lines: [[H(KNUCKLES), 2.8], ...FINGERS.map(l => [H(l), 2.6, [0, 1]])], hi: near ? [[H([[-21, 8], [-27, 24], [-26, 35], [-20, 34], [-19, 22], [-14, 9]]), HI]] : [] }),
    mk(H(cap(THUMB, [18, 17, 13])), c, 4 * D, { w: 0.85, lines: [[H([[-43, 27], [-35, 32], [-27, 31]]), 2.6]] }),
    mk(ball(a.wrist, 12), near ? C.steel : C.steelDark, 4 * D, { w: 0.85 }),
  ];
}
// The swing of the arms, as rig.js does it, but each arm with its own measures: less reach in front and more bend there; the far arm swings a little
// later and further back, so that the fists do not sit side by side at the hip: they cross quickly, the far one behind the near one, and are apart again.
const SWING = { near: { fwd: 0.4, back: 0.48, elbow: 0.2, pump: 0.5, lead: 0, at: 0 }, far: { fwd: 0.33, back: 0.41, elbow: 0.24, pump: 0.47, lead: -0.03, at: -0.16 } };
function swing(J, base, q, o) {
  const R = J.R, s = base.shoulder, f = Math.cos((q + o.lead - 0.04) * 2 * Math.PI), late = Math.cos((q + o.lead - 0.10) * 2 * Math.PI), a = R.swingAt + o.at - (o.back + o.fwd) / 2 * f - (o.back - o.fwd) / 2 * f * f, e = o.elbow + o.pump * (0.5 - 0.5 * late), dir = v => [-Math.sin(v), Math.cos(v)];
  const el = [s[0] + dir(a)[0] * R.arm, s[1] + dir(a)[1] * R.arm], w = a + e; return { shoulder: s, elbow: el, wrist: [el[0] + dir(w)[0] * R.forearm, el[1] + dir(w)[1] * R.forearm], upper: a, lower: w };
}
const PAD_L = [[36, -36, 1], [-32, -6, 1], [4, 22, 1]], PAD_R = [[36, -36, 1], [4, 22, 1], [46, 6, 1]];
function arm(J, a, near) {
  const c = near ? TEAL : FAR, D = near ? 1 : 0.7, dir = [-Math.sin(a.upper), Math.cos(a.upper)], at = d => [a.shoulder[0] + dir[0] * d, a.shoulder[1] + dir[1] * d], Fa = pts => hang(pts, a.elbow, a.lower);
  return [
    ...[[23, 18], [50, 16], [73, 14.5]].map(([d, r]) => mk(ball(at(d), r), c, 5 * D, { w: 0.9, hi: near ? [[ball([at(d)[0] - r * 0.32, at(d)[1] - r * 0.36], r * 0.3, 8), HI]] : [] })),
    ...hand(a, near),
    mk(Fa(FOREARM), c, 10 * D, { lines: [[Fa([[-24, 8], [0, 15], [23, 7]]), 3], [Fa([[-23, 82], [0, 89], [22, 81]]), 3]], hi: near ? [[Fa([[-18, 20], [-24, 40], [-23, 62], [-17, 60], [-18, 40], [-13, 22]]), HI]] : [] }),
    bolt(Fa([[3, 46]])[0], 7.5, near),
  ];
}
const pad = (s, near) => near ? [mk(place(PAD_R, s[0], s[1]), [TEAL[1], TEAL[1]], 0), mk(place(PAD_L, s[0], s[1]), TEAL, 0, { hi: [[place([[24, -28], [-18, -6], [-5, 1]], s[0], s[1]), HI]] })]
  : [mk(place([[-54, -22, 1], [6, -4, 1], [-4, 18, 1]], s[0], s[1]), [FAR[1], FAR[1]], 0), mk(place([[-54, -22, 1], [8, -32, 1], [6, -4, 1]], s[0], s[1]), FAR, 0)];

// ---------------------------------------------------------------- tail: drawn round its own spine, which sways
const SPINE = [[6, -44], [66, -14], [136, 16], [206, 24], [276, 8], [336, -32], [378, -90], [396, -158]];
const TAIL = [[0, 16], [0.1, 30], [0.25, 50], [0.42, 66], [0.56, 72], [0.64, 75], [0.7, 80, 1], [0.685, 66, 1], [0.76, 61], [0.84, 50], [0.91, 40], [0.96, 36], [1.01, 38, 1], [0.965, 24], [0.945, 12, 1], [1.0, 6], [1.07, -8, 1], [0.985, -11], [0.925, -20, 1], [0.97, -34], [1.005, -54, 1], [0.935, -48], [0.865, -47, 1], [0.895, -62], [0.905, -82, 1], [0.84, -74], [0.76, -68], [0.66, -73], [0.6, -70, 1], [0.635, -88, 1], [0.56, -80], [0.46, -70], [0.36, -62], [0.22, -46], [0.1, -28], [0, -16]];
const TAIL_LINES = [[[0.52, 40], [0.68, 34], [0.82, 16]], [[0.56, -36], [0.7, -38], [0.8, -30]], [[0.28, 26], [0.4, 36], [0.5, 39]]];
function tail(J, T) {
  let sp = SPINE.map(T); sp = sway(sp, J.p, 19, 0.4, 2); sp = sway(sp, J.p, 12, 0.5, 1, [0.4, -1]);
  const P = line(sp, 14), L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const at = ([u, off, c]) => { const s = clamp(u, 0, 1) * L.at(-1); let i = 1; while (i < L.length - 1 && L[i] < s) i++; const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], f = (s - L[i - 1]) / (L[i] - L[i - 1] || 1) + (u > 1 ? (u - 1) * L.at(-1) / l : 0), q = [a[0] + (b[0] - a[0]) * f + d[1] * off, a[1] + (b[1] - a[1]) * f - d[0] * off]; return c ? [...q, 1] : q; };
  return mk(TAIL.map(at), W, 13, { sh: [[[0, 20], [0.1, 36], [0.15, 30], [0.13, 0], [0.16, -30], [0.1, -34], [0, -20]].map(at)], lines: TAIL_LINES.map(l => [l.map(at), 3.2]) });
}

// ---------------------------------------------------------------- body
const PELVIS = [[-42, -64, 1], [-51, -38], [-55, -8], [-44, 20], [-17, 36], [14, 34], [43, 14], [54, -14], [50, -42], [37, -66, 1], [-2, -58]];
const MIDRIFF = [[-43, -48], [-35, -92], [-46, -142], [40, -142], [29, -96], [37, -48]];
const CHEST = [[-31, -222, 1], [-51, -207], [-62, -185], [-62, -160], [-51, -140, 1], [-8, -133], [44, -141, 1], [50, -166], [47, -192], [37, -211], [20, -224, 1], [-4, -216]];
export default {
  rig: { shoulder: [16, -205], shoulderFar: [-38, -204], ball: BALL, heel: 64, roll: 0.6, toeUp: 0.25, bob: 9, lift: 34 },
  line: 5,
  body(J) {
    const T = q => [...J.up(q), ...(q[2] ? [1] : [])], M = pts => pts.map(T), p = J.p, nearArm = swing(J, J.nearArm, p, SWING.near), farArm = swing(J, J.farArm, p + 0.5, SWING.far);
    return [{ parts: [
      ...arm(J, farArm, false), ...pad(farArm.shoulder, false),
      ...leg(J, J.far, false, mod(p + 0.5)),
      tail(J, T),
      mk(cap([T([-5, -198]), T([-14, -252])], 54, 46), W, 8, { sh: [M([[-50, -262], [30, -262], [30, -238], [4, -228], [-22, -224], [-50, -230]])] }),
      mk(M(MIDRIFF), W, 9, { ink: [[0, 2], [3, 5]], sh: [M([[-50, -146], [44, -146], [42, -129], [10, -122], [-20, -123], [-46, -131]])] }),
      mk(M(PELVIS), TEAL, 10, { lines: [[M([[-45, -50], [-4, -44], [43, -52]]), 3]] }),
      mk(M(CHEST), TEAL, 11, { lines: [[M([[-58, -153], [-8, -147], [47, -154]]), 3]], hi: [[M([[-44, -203], [-54, -186], [-55, -170], [-47, -182], [-37, -199]]), HI]] }),
      ...leg(J, J.near, true, mod(p)),
      ...arm(J, nearArm, true), ...pad(nearArm.shoulder, true),
    ] }];
  },
  back: null,
  head: [{ parts: [...story.parts.slice(9, 19), story.parts[30]], ox: 374, oy: 1304, k: 0.98, x: 0, y: 0 }],
};
