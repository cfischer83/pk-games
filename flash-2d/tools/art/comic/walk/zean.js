// Zean walking, for the portal scene. The head is the approved story drawing (heroes/zean.js); everything below it is drawn here,
// side-on, facing left: slim brown body, big bushy tail rising behind his back and curling over, white gloves, rolled socks, big shoes.
import { C } from '../heroes/palette.js';
import { outline, draw } from '../flat.js';
import { teeth } from '../heroes/kit.js';
import { rng } from '../ink.js';
import { shoe, place, wave, clamp } from './rig.js';
const FUR = ['#a94b2b', '#84351d'], FACE = ['#cb7048', '#a8532f'], FAR = ['#8f3d22', '#732f19'], WHITE = C.white, FARW = ['#e3e9f5', '#bcc7df'];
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

// ---- the gloves: loosely closed fists. Wrist at 0,0, knuckles towards +y, forward is -x. Both hands hang thumb forward, palm towards the body.
const CUFF = [[-37, -2], [-35, -15], [-20, -23], [2, -25], [24, -21], [36, -11], [38, 3], [30, 14], [10, 19], [-12, 18], [-30, 12]], GK = 1.1;
// NEAR hand: we see the BACK of the glove. Knuckle row, the first joints of the curled fingers as a stepped row below it, fingertips turned away under the hand.
// The thumb is on the far side of the front edge: it runs down from the wrist and rests against the side of the first finger, half hidden behind the hand.
const BACK = { fist: [[-25, 6, 1], [-32, 20], [-37, 34], [-39, 48], [-36, 62], [-30, 73], [-21, 80], [-12, 78], [-8, 72, 1], [-2, 74], [6, 71], [10, 65, 1], [15, 67], [22, 63], [25, 57, 1], [30, 58], [36, 52], [39, 41], [38, 26], [31, 6, 1]],
  splits: [[[-8, 71.4], [-13, 61], [-16, 51]], [[10, 64.4], [5, 55], [2, 47]], [[25, 56.4], [21, 49], [19, 43]]],
  knuckles: [[[-33, 51], [-26, 46], [-19, 49]], [[-14, 48], [-7, 44], [0, 46]], [[4, 45], [10, 41], [17, 43]], [[21, 41], [26, 38], [32, 40]]],
  thumb: [[-22, 8, 1], [-36, 13], [-46, 23], [-52, 35], [-54, 46], [-52, 57], [-46, 65], [-39, 67], [-33, 61], [-28, 44], [-24, 24]], crease: [[-54, 43], [-48, 45], [-42, 44]] };
// FAR hand: we see its PALM side. The fingers curl towards us: folded middle joints along the bottom, fingertips tucked into the palm, and the thumb, nearest to us, lying across the first and second finger.
const PALM = { fist: [[-25, 6, 1], [-33, 20], [-38, 36], [-39, 52], [-35, 66], [-27, 76], [-17, 79], [-9, 75], [-7, 71, 1], [-1, 77], [8, 78], [13, 73], [14, 69, 1], [19, 74], [27, 74], [31, 68], [31, 64, 1], [36, 67], [42, 62], [44, 52], [43, 38], [39, 22], [31, 6, 1]],
  splits: [[[-7, 70.4], [-8, 60], [-7, 50]], [[14, 68.4], [13, 57], [13, 47]], [[31, 63.4], [30, 54], [29, 46]]],
  tips: [[[13, 47], [21, 42], [29, 45]], [[30, 45], [36, 41], [41, 44]]],
  thumb: [[-18, 10, 1], [-32, 12], [-42, 20], [-46, 32], [-42, 44], [-32, 54], [-18, 62], [-4, 66], [6, 64], [11, 57], [8, 49], [-2, 44], [-12, 36], [-18, 26], [-18, 17, 1]], crease: [[-31, 52], [-24, 45], [-17, 40]], heel: [[20, 14], [30, 22], [34, 34]] };
const glove = (a, near) => { const c = near ? WHITE : FARW, T = pts => place(pts, a.wrist[0], a.wrist[1], a.lower, GK);
  return near ? [mk(T(BACK.thumb), c, 4, { w: 0.95, lines: [[T(BACK.crease), 2.6]] }),
      mk(T(BACK.fist), c, 6, { lines: [...BACK.splits.map(l => [T(l), 3, [0, 1]]), ...BACK.knuckles.map(l => [T(l), 2.6])] }), mk(T(CUFF), c, 8)]
    : [mk(T(PALM.fist), c, 6, { lines: [...PALM.splits.map(l => [T(l), 3, [0, 1]]), ...PALM.tips.map(l => [T(l), 2.6]), [T(PALM.heel), 2.6]] }),
      mk(T(PALM.thumb), c, 4, { ink: [[0, 14]], w: 0.95, lines: [[T(PALM.crease), 2.6]] }), mk(T(CUFF), c, 8)]; };
/** Arms hang from a round shoulder and keep their whole outline, with a slim tone along the rear edge, so brown reads on brown. */
const arm = (a, near, shade = []) => { const P = bone(a.shoulder, a.elbow, a.wrist, [58, 48, 42]); return [near ? mk(P, FUR, 0, { sh: [band(P, 9, 14, 8), ...shade] }) : mk(P, FAR, 6), ...glove(a, near)]; };

// ---- body and tail, round the hips (0,0), upright
const TORSO = [[-52, -194], [-70, -172], [-82, -142], [-86, -108], [-81, -74], [-70, -42], [-57, -14], [-48, 14], [-30, 40], [0, 50], [30, 40], [46, 20], [56, -4], [62, -34], [56, -66], [50, -98], [52, -132], [58, -166], [46, -190], [33, -202], [30, -216], [30, -244, 1], [-36, -244, 1], [-37, -214], [-42, -202]];
const BELLY = [[-62, -166], [-38, -158], [-18, -134], [-8, -100], [-10, -64], [-24, -34], [-48, -18], [-76, -22], [-100, -50], [-108, -92], [-104, -132], [-86, -158]];                 // the round light patch, seen from the side: its front half lies on the edge of the body
// the tail was drawn a little taller and its curl a little wider than they may be: low and sq bring them in
const TY = 0.96, low = pts => pts.map(([x, y, c]) => c ? [x, y * TY, 1] : [x, y * TY]), sx = x => x >= 286 ? 288 + (x - 286) * 0.86 : 62 + (x - 62) * 226 / 224, sq = pts => pts.map(([x, y, c]) => c ? [sx(x), y, 1] : [sx(x), y]);
const TAIL = low([[46, -36, 1], [40, 6], [66, 16], [104, 12], [146, -8], [184, -44], [214, -92], [234, -146], [244, -204], [248, -262], [250, -320], [254, -374], [266, -420], [288, -460, 1],
  ...sq([[296, -440], [302, -420], [304, -402, 1], [312, -414], [318, -422, 1], [322, -408], [327, -394, 1], [336, -412], [344, -434, 1], [350, -422], [354, -410, 1], [360, -422], [364, -432, 1], [368, -418], [370, -402, 1], [386, -432], [400, -470], [404, -502, 1], [409, -494, 1],
    [414, -518], [410, -545], [400, -570], [382, -595], [358, -614], [330, -628], [296, -636], [258, -638, 1], [278, -642], [292, -649, 1], [262, -655], [224, -654], [184, -646], [146, -632], [114, -612], [88, -585], [70, -550], [62, -505]]),
  [64, -445], [74, -378], [88, -314], [98, -255], [104, -200], [102, -145], [96, -100], [84, -66], [66, -44]]);
// ---- the head in true side view, looking where he walks. Drawn after the owner's own side view of him (refs2/zean_left), in that picture's pixels,
// with the colours, mohawk, ear, mask and finish of the Story head. One eye, a short snout, a short straight closed mouth.
const HK = 0.468, hr = rng(5);
const BACKHAIR = [[684, 150, 1], [726, 170], [778, 236], [814, 330], [830, 440], [828, 540], [814, 622], [804, 682, 1], [808, 714], [796, 750, 1], [780, 724], [764, 690], [740, 640], [716, 560], [690, 400], [676, 250]];
const SKULL = [[300, 352], [250, 398], [224, 458], [215, 530], [219, 600], [230, 660], [241, 702], [236, 718], [205, 734], [172, 740], [150, 742, 1],
  [176, 790], [205, 812], [240, 832], [290, 852], [350, 868], [420, 880], [480, 884], [535, 880], [592, 862], [640, 838], [688, 800], [726, 756], [748, 700], [752, 640], [744, 580], [730, 500], [716, 400], [694, 310], [640, 282], [560, 268], [470, 274], [390, 296], [340, 322]];
const HAIR_EDGE = [[221, 466], [196, 502], [138, 516], [82, 500], [42, 456], [22, 392], [26, 322], [52, 250], [98, 186], [158, 132], [230, 92], [310, 66], [392, 56], [470, 62], [540, 86], [592, 126], [618, 172]];
const MOHAWK = [[221, 466, 1], ...teeth(HAIR_EDGE, 27, 25, -0.4, hr), [624, 200], [612, 250], [600, 288, 1], [540, 274], [452, 286], [364, 318], [294, 364], [250, 416]];
const glints = (g, t) => { const q = rng(8), cx = 372, cy = 420; for (let k = 0; k < 15; k++) { const u = k / 14, a = Math.PI * (1.02 + u * 0.78), R = 232 + 26 * Math.sin(u * Math.PI), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.98;
  for (let i = 0; i < 4; i++) { const l = 54 + q() * 54, X = x + (q() - 0.5) * 46, Y = y + (q() - 0.5) * 42, n = Math.atan2(Y - cy, X - cx) + 0.1, c = Math.cos(n), s = Math.sin(n); t.pen([[X - c * l * 0.55, Y - s * l * 0.55], [X - s * 2.4, Y + c * 2.4], [X + c * l * 0.5, Y + s * l * 0.5]], 4.6 + q() * 4, q() < 0.35 ? '#7f9be8' : '#46528a'); } } };
const EAR = [[585, 292, 1], [600, 235], [640, 165], [685, 112], [708, 92, 1], [718, 150], [722, 215], [712, 270], [696, 310, 1], [640, 318]];
const EAR_IN = [[628, 276, 1], [648, 215], [690, 148, 1], [697, 215], [686, 286, 1], [656, 286]];
const MASK = [[150, 742, 1], [172, 740], [205, 734], [236, 718], [241, 702, 1], [254, 686], [266, 640], [270, 575], [269, 505], [280, 445], [308, 398], [350, 368], [400, 353], [450, 358], [495, 384], [528, 430], [550, 490], [564, 548], [574, 604, 1],
  [612, 596], [662, 590], [702, 598, 1], [748, 612], [790, 650, 1], [752, 660], [722, 672, 1], [748, 698], [776, 742, 1], [740, 762], [700, 800], [646, 826], [592, 862], [535, 880], [480, 884], [420, 880], [350, 868], [290, 852], [240, 832], [205, 812], [176, 790, 1]];
const EYE = [[462, 500, 1], [338, 584, 1], [330, 640], [334, 690], [348, 712], [382, 720], [430, 713], [468, 692, 1], [478, 640], [477, 580], [471, 532]];
const LID = '#a5502c';
/** The eye. lid: 0 open, 1 half closed, 2 closed. */
const eye = lid => lid === 2 ? [mk(EYE, [LID, LID], 0, { w: 0.45, in: (g, t) => t.fill([[322, 654], [354, 688], [396, 701], [440, 690], [484, 650, 1], [490, 740, 1], [320, 740, 1]], FACE[0]) }), (g, t) => t.pen([[331, 652], [354, 684], [396, 697], [440, 686], [476, 650]], 17, undefined, [1, 1])]
  : [mk(EYE, WHITE, 0, { w: 0.55, in: (g, t) => { t.fill([[470, 492], [400, 540], [330, 586], [330, 612], [404, 564], [480, 516]], WHITE[1]); t.dot(360, 652, 15, 35, t.ink, 0.05); t.dot(357, 637, 6, 13, '#fff', 0.05); if (lid) { t.fill([[316, 572, 1], [466, 480, 1], [500, 540, 1], [492, 622, 1], [410, 646], [318, 658, 1]], LID); t.pen([[318, 657], [410, 645], [492, 621]], 13, undefined, [0, 0]); } } })];
const HEAD = lid => [
  mk(BACKHAIR, C.black, 0, { w: 0.6 }),
  mk(SKULL, FUR, 0, { sh: [[[700, 320], [730, 480], [756, 600], [760, 700], [722, 700], [710, 560], [692, 420], [672, 330]]] }),
  mk(MOHAWK, C.black, 0, { w: 0.5, in: glints }),
  mk(EAR, FUR, 12, { ink: [[0, 8]] }),
  mk(EAR_IN, FACE, 0, { w: 0.85 }),
  mk(MASK, FACE, 0, { w: 0.95, sh: [[[160, 792], [226, 826], [300, 846], [420, 858], [530, 850], [610, 828], [684, 786], [740, 730], [820, 770], [700, 900], [400, 930], [170, 860]]] }),
  (g, t) => t.pen([[152, 748], [166, 782], [204, 812], [250, 838], [310, 860]], 17),
  ...eye(lid),
  (g, t) => { t.pen([[480, 486], [404, 541], [334, 588]], 19, undefined, [1, 0]); t.pen([[352, 470], [376, 444], [406, 432], [430, 442]], 10);
    t.fill([[128, 738, 1], [148, 730], [172, 738, 1], [172, 758], [158, 774, 1], [136, 762]], t.ink); t.dot(146, 742, 8, 3.4, '#fff', -0.1); t.pen([[238, 809], [280, 813.5], [322, 817]], 10); },
];
const NECK = [[-90, -246], [70, -246], [70, -212], [44, -202], [8, -196], [-28, -197], [-60, -203], [-90, -214]];                 // the head's shadow on the chest
const TAIL_SH = [low(sq([[286, -462], [320, -488], [370, -496], [416, -524], [424, -470], [404, -380], [320, -370], [286, -400]]))];
const TAIL_LINES = [[sq([[150, -604], [206, -622], [262, -618]]), 4], [sq([[124, -572], [188, -586], [250, -578]]), 3.6], [sq([[344, -594], [374, -560], [386, -520]]), 4], [[[196, -130], [212, -190], [216, -250]], 4]].map(([l, w]) => [low(l), w]);

const head = lid => [{ parts: HEAD(lid), ox: 540, oy: 880, k: HK, x: 0, y: 0, a: 0.11 }];
export default {
  rig: { hip: 372, thigh: 143, shin: 143, stride: 396, reach: 114, bob: 11, lean: 0, head: [-3, -219], nod: 0.015, arm: 92, forearm: 88, shoulder: [30, -150], shoulderFar: [2, -150],
    // quiet: loose fists, the near one by his hip and the far one a little ahead, hardly a swing at all
    swing: 0.04, swingAt: [-0.24, 0.06], elbow: [0.62, 0.62], pump: 0.03, after: 0, follow: 0.02, hold: 0.25 },
  line: 5,
  body(J) {
    const up = pts => pts.map(q => q[2] ? [...J.up(q), 1] : J.up(q));
    const sw = pts => up(pts.map(([x, y, c]) => { const u = clamp(-y / 650), s = 13 * u ** 1.6 * wave(J.p * 2, -0.14 - 0.24 * u), tip = 7 * clamp((x - 240) / 150) ** 1.3 * wave(J.p * 2, -0.42), q = [x + s, y + 0.2 * s + tip]; return c ? [...q, 1] : q; }));   // the whole tail leans a little with each step, the hanging tip follows late
    const tail = mk(sw(TAIL), FUR, 14, { sh: TAIL_SH.map(sw), lines: TAIL_LINES.map(([l, w]) => [sw(l), w]) });
    const tp = up(TORSO), neck = up(NECK), torso = mk(tp, FUR, 0, { sh: [band(outline(tp).P, 115, 185, 12), neck], in: (g, t) => t.solid(outline(up(BELLY)).P, FACE[0], 0.8) });
    return [{ parts: [...arm(J.farArm, false), tail, ...leg(J, J.far, false), torso, ...leg(J, J.near, true, tp.map(([x, y]) => { const dx = J.hip[0] - x, dy = J.hip[1] - y, l = Math.hypot(dx, dy) || 1; return [x + dx / l * 3.2, y + dy / l * 3.2]; })), ...arm(J.nearArm, true, [neck])] }];
  },
  back: null,
  head: head(0), half: head(1), shut: head(2),
};
