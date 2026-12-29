// Zean walking, for the portal scene. The head is the approved story drawing (heroes/zean.js); everything below it is drawn here,
// side-on, facing left: slim brown body, big bushy tail rising behind his back and curling over, white gloves, rolled socks, big shoes.
import { C } from '../heroes/palette.js';
import story from '../heroes/zean.js';
import { outline, draw } from '../flat.js';
import { shoe, place, wave, clamp } from './rig.js';
const FUR = ['#c0623a', '#9a4727'], FAR = ['#a6502d', '#863c20'], WHITE = C.white, FARW = ['#e3e9f5', '#bcc7df'];
const SHOE = { shoe: ['#4557a8', '#313f80'], flash: C.red, sock: WHITE }, SHOEF = { shoe: ['#3b4b95', '#2a366f'], flash: ['#cf2229', '#9c121a'], sock: FARW };
const mk = (p, c, d = 0, more = {}) => ({ p, f: c[0], s: c[1], d, ...more });
const LIGHT = [-0.55, -0.83];
/** A tone that runs along part of an outline (points i0..i1) and tapers out at both ends. */
const band = (P, i0, i1, d) => { const seg = P.slice(i0, i1 + 1), n = seg.length - 1; return [...seg, ...seg.map((q, i) => { const k = Math.sin(Math.PI * i / n) ** 0.5; return [q[0] + LIGHT[0] * d * k, q[1] + LIGHT[1] * d * k]; }).reverse()]; };
/** A limb through three joints, as one clean outline: straight bones, a rounded outside to the knee or elbow and a soft crease inside it.
 *  Points: 0..5 one side from the top, 6..8 round the end, 9..14 back up the other side, 15..17 round the top. */
const bone = (A, K, B, [wa, wk, wb]) => { const U = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }, d1 = U(A, K), d2 = U(K, B), n1 = [-d1[1], d1[0]], n2 = [-d2[1], d2[0]];
  const m = [n1[0] + n2[0], n1[1] + n2[1]], ml = Math.hypot(...m) || 1, c = ml / 2, out = d1[0] * d2[1] - d1[1] * d2[0] < 0 ? 1 : -1, off = (p, n, r) => [p[0] + n[0] * r, p[1] + n[1] * r], mix = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  const side = s => { const a = off(A, n1, s * wa / 2), k = off(K, [m[0] / ml, m[1] / ml], s * wk / 2 * (s === out ? 1 + (1 - c) * 0.5 : Math.min(1.7, 1 / c))), b = off(B, n2, s * wb / 2); return [a, mix(a, k, 0.25), mix(a, k, 0.62), k, mix(k, b, 0.42), b]; };
  const round = (p, d, n, r, s) => [0.25, 0.5, 0.75].map(u => { const t = Math.PI * u; return [p[0] + (n[0] * Math.cos(t) + d[0] * Math.sin(t)) * r * s, p[1] + (n[1] * Math.cos(t) + d[1] * Math.sin(t)) * r * s]; });
  return [...side(1), ...round(B, d2, n2, wb / 2, 1), ...side(-1).reverse(), ...round(A, d1, n1, wa / 2, -1)]; };

// ---- legs: thin and straight
/** Draws parts only where they are outside a shape: the near leg's outline starts exactly at the edge of the hips. */
const outside = (shape, parts) => (g, t) => { g.beginPath(); g.rect(-3000, -3000, 6000, 6000); outline(shape).P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.clip('evenodd'); draw(g, { parts, view: [-3000, -3000, 3000, 3000], line: t.lw }); };
const leg = (J, l, near, body) => { const P = bone(l.hip, l.knee, [l.ankle[0], l.ankle[1] - 26], [58, 54, 50]), boot = shoe(J, l, near ? SHOE : SHOEF, { hi: near ? '#8494dc' : '#6f80c8', near });
  return near ? [mk(P, FUR, 0, { ink: false, sh: [band(P, 9, 13, 9)] }), outside(body, [{ p: P, ink: [[0, 14]] }]), ...boot] : [mk(P, FAR, 7), ...boot]; };

// ---- the glove: a loosely closed fist. Wrist at 0,0, knuckles towards +y, forward is -x. The back of the hand faces forward and a little towards us;
// the fingers are curled in, so their first joints show as a stepped row along the bottom, and the thumb lies across the first finger.
const CUFF = [[-37, -2], [-35, -15], [-20, -23], [2, -25], [24, -21], [36, -11], [38, 3], [30, 14], [10, 19], [-12, 18], [-30, 12]];
const FIST = [[-25, 6, 1], [-32, 20], [-37, 34], [-39, 48], [-36, 62], [-30, 73], [-21, 80], [-12, 78], [-8, 72, 1], [-2, 74], [6, 71], [10, 65, 1], [15, 67], [22, 63], [25, 57, 1], [30, 58], [36, 52], [39, 41], [38, 26], [31, 6, 1]];
const SPLITS = [[[-8, 71.4], [-13, 61], [-16, 51]], [[10, 64.4], [5, 55], [2, 47]], [[25, 56.4], [21, 49], [19, 43]]];
const KNUCKLES = [[[-14, 48], [-7, 44], [0, 46]], [[4, 45], [10, 41], [17, 43]], [[21, 41], [26, 38], [32, 40]]];
const THUMB = [[-18, 12, 1], [-31, 14], [-41, 23], [-46, 34], [-46, 44], [-41, 52], [-32, 58], [-22, 61], [-14, 59], [-11, 53], [-15, 47], [-23, 44], [-29, 39], [-30, 31], [-26, 24], [-21, 19, 1]];
const CREASE = [[-46, 39], [-40, 39], [-35, 42]];
const GK = 1.1, turn = (pts, k, dx) => pts.map(([x, y, c]) => c ? [x * k + dx, y, 1] : [x * k + dx, y]);                         // the far fist is turned a little: we see more of its thumb side
const FAR_FIST = { fist: turn(FIST, 0.88, 3), splits: SPLITS.slice(0, 2).map(l => turn(l, 0.88, 3)), knuckles: KNUCKLES.slice(0, 2).map(l => turn(l, 0.88, 3)), thumb: turn(THUMB, 1, 7), crease: turn(CREASE, 1, 7), cuff: CUFF };
const NEAR_FIST = { fist: FIST, splits: SPLITS, knuckles: KNUCKLES, thumb: THUMB, crease: CREASE, cuff: CUFF };
const glove = (a, near) => { const c = near ? WHITE : FARW, F = near ? NEAR_FIST : FAR_FIST, T = pts => place(pts, a.wrist[0], a.wrist[1], a.lower, GK);
  return [mk(T(F.fist), c, 6, { lines: [...F.splits.map(l => [T(l), 3, [0, 1]]), ...F.knuckles.map(l => [T(l), 2.6])] }),
    mk(T(F.thumb), c, 4, { ink: [[0, 15]], w: 0.95, lines: [[T(F.crease), 2.6]] }),
    mk(T(F.cuff), c, 8)]; };
/** Arms hang from a round shoulder and keep their whole outline, with a slim tone along the rear edge, so brown reads on brown. */
const arm = (a, near, shade = []) => { const P = bone(a.shoulder, a.elbow, a.wrist, [58, 48, 42]); return [near ? mk(P, FUR, 0, { sh: [band(P, 9, 14, 8), ...shade] }) : mk(P, FAR, 6), ...glove(a, near)]; };

// ---- body and tail, round the hips (0,0), upright
const TORSO = [[-50, -196], [-70, -172], [-80, -142], [-80, -110], [-72, -78], [-62, -46], [-54, -16], [-48, 14], [-30, 40], [0, 50], [30, 40], [46, 20], [56, -4], [62, -34], [56, -66], [50, -98], [52, -132], [58, -164], [50, -196], [0, -204]];
// the tail was drawn a little taller and its curl a little wider than they may be: low and sq bring them in
const TY = 0.96, low = pts => pts.map(([x, y, c]) => c ? [x, y * TY, 1] : [x, y * TY]), sx = x => x >= 286 ? 288 + (x - 286) * 0.86 : 62 + (x - 62) * 226 / 224, sq = pts => pts.map(([x, y, c]) => c ? [sx(x), y, 1] : [sx(x), y]);
const TAIL = low([[46, -36, 1], [40, 6], [66, 16], [104, 12], [146, -8], [184, -44], [214, -92], [234, -146], [244, -204], [248, -262], [250, -320], [254, -374], [266, -420], [288, -460, 1],
  ...sq([[296, -440], [302, -420], [304, -402, 1], [312, -414], [318, -422, 1], [322, -408], [327, -394, 1], [336, -412], [344, -434, 1], [350, -422], [354, -410, 1], [360, -422], [364, -432, 1], [368, -418], [370, -402, 1], [386, -432], [400, -470], [404, -502, 1], [409, -494, 1],
    [414, -518], [410, -545], [400, -570], [382, -595], [358, -614], [330, -628], [296, -636], [258, -638, 1], [278, -642], [292, -649, 1], [262, -655], [224, -654], [184, -646], [146, -632], [114, -612], [88, -585], [70, -550], [62, -505]]),
  [64, -445], [74, -378], [88, -314], [98, -255], [104, -200], [102, -145], [96, -100], [84, -66], [66, -44]]);
// the head from the story drawing, with the step where the old neck began taken out of the jaw: one smooth curve from the cheek fur to the chin
const JAW = { '264,503': [262, 495], '240,513': [240, 497.5], '206,512': [218, 497], '203,502': [203, 495] }, HEAD = story.parts.slice(20).map(q => Array.isArray(q.p) ? { ...q, p: q.p.map(v => JAW[v[0] + ',' + v[1]] || v) } : q);
const NECK = [[-90, -212], [70, -212], [70, -176], [44, -160], [8, -151], [-28, -153], [-60, -163], [-90, -180]];                 // the head's shadow on the chest
const TAIL_SH = [low(sq([[286, -462], [320, -488], [370, -496], [416, -524], [424, -470], [404, -380], [320, -370], [286, -400]]))];
const TAIL_LINES = [[sq([[150, -604], [206, -622], [262, -618]]), 4], [sq([[124, -572], [188, -586], [250, -578]]), 3.6], [sq([[344, -594], [374, -560], [386, -520]]), 4], [[[196, -130], [212, -190], [216, -250]], 4]].map(([l, w]) => [low(l), w]);

export default {
  rig: { hip: 372, thigh: 143, shin: 143, stride: 440, reach: 126, bob: 11, lean: 0, head: [-5, -175], nod: 0.015, arm: 92, forearm: 88, shoulder: [30, -150], shoulderFar: [2, -150], swing: 0.52, swingAt: -0.08, elbow: 0.66, pump: 0.1 },
  line: 5,
  body(J) {
    const up = pts => pts.map(q => q[2] ? [...J.up(q), 1] : J.up(q));
    const sw = pts => up(pts.map(([x, y, c]) => { const u = clamp(-y / 650), s = 13 * u ** 1.6 * wave(J.p * 2, -0.14 - 0.24 * u), tip = 7 * clamp((x - 240) / 150) ** 1.3 * wave(J.p * 2, -0.42), q = [x + s, y + 0.2 * s + tip]; return c ? [...q, 1] : q; }));   // the whole tail leans a little with each step, the hanging tip follows late
    const tail = mk(sw(TAIL), FUR, 14, { sh: TAIL_SH.map(sw), lines: TAIL_LINES.map(([l, w]) => [sw(l), w]) });
    const tp = up(TORSO), neck = up(NECK), torso = mk(tp, FUR, 0, { sh: [band(outline(tp).P, 115, 185, 12), neck] });
    return [{ parts: [...arm(J.farArm, false), tail, ...leg(J, J.far, false), torso, ...leg(J, J.near, true, tp.map(([x, y]) => { const dx = J.hip[0] - x, dy = J.hip[1] - y, l = Math.hypot(dx, dy) || 1; return [x + dx / l * 3.2, y + dy / l * 3.2]; })), ...arm(J.nearArm, true, [neck])] }];
  },
  back: null,
  // the approved head from the story drawing, unchanged: parts 20 on are the hair, ear, mask, eyes, nose and smirk. Turned up a touch, so his chin is level.
  head: [{ parts: HEAD, ox: 238, oy: 503, k: 0.97, x: 0, y: 0, a: 0.1 }],
};
