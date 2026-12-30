// Foxina walking, seen from the side and looking where she walks. The hair and ear are the approved story drawing's (heroes/foxina.js); the face
// is placed over Cory's own side view of her. The long hair that hung over her shoulder in the story falls down her back here. Body, hands, boots
// and tail are drawn for the walk: slim, light purple with a pink front, soft blue ankle boots with a rolled top (Issue 64 and the line-up).
import src from '../heroes/foxina.js';
import { C } from '../heroes/palette.js';
import { outline } from '../flat.js';
import { cap, place, flex, sway, follow, wave, clamp } from './rig.js';

const HAIR = ['#6e2f9e', '#542080'], FUR = ['#9a63d2', '#7845b0'], PINK = ['#f3a0b4', '#d87a96'], FAR = ['#8350be', '#6a3aa3'], BOOT = C.blue, BOOTFAR = ['#1c3fbe', '#142c8c'], SOLEC = ['#16307f', '#16307f'], SOLEFAR = ['#10245f', '#10245f'];
const mk = (p, c, d = 0, more = {}) => ({ p, f: c[0], s: c[1], d, ...more });
const K = 1.47, OX = 220, OY = 279;                                    // the story drawing: units per pixel, and the pixel that sits on the neck

// ---- which points of an outline lie outside other shapes: the ink stops where a limb runs into the body
const inside = (P, [x, y]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const smooth = pts => outline(pts, 4).P;
const inkOut = (pts, polys, keep) => { const n = pts.length, out = pts.map((q, i) => (keep && keep(i)) || !polys.some(P => inside(P, q))); if (out.every(v => v)) return undefined; if (!out.some(v => v)) return false; const runs = []; let s = out.findIndex((v, i) => v && !out[(i + n - 1) % n]); for (let k = 0, i = s; k < n; k++, i = (i + 1) % n) { if (out[i] && !out[(i + n - 1) % n]) s = i; if (out[i] && !out[(i + 1) % n]) runs.push([(s + n - 1) % n, (i + 1) % n]); } return runs; };

// ---- an arm or leg: two straight bones with a rounded bend, never a kink; w = seven widths from top to tip; calf = how far the lower half swells to the back, at = how far down it does; bow = how far the upper half curves to the front
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const limb = (a, b, c, r, w, calf = 0, at = 0.42, bow = 0) => { const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), d1 = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], d2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], th = Math.acos(clamp(d1[0] * d2[0] + d1[1] * d2[1], -1, 1)), t = clamp(r * Math.tan(th / 2), 16, 0.42 * Math.min(l1, l2)), p1 = [b[0] - d1[0] * t, b[1] - d1[1] * t], p2 = [b[0] + d2[0] * t, b[1] + d2[1] * t], m = [(p1[0] + 2 * b[0] + p2[0]) / 4, (p1[1] + 2 * b[1] + p2[1]) / 4]; const q = mix(p2, c, at), o = mix(a, p1, 0.5), P = cap([a, [o[0] - d1[1] * bow, o[1] + d1[0] * bow], p1, m, p2, [q[0] + d2[1] * calf, q[1] - d2[0] * calf], c], w), n = 36, L = P.slice(0, n + 1), e = P.slice(n + 1, n + 6), Rr = P.slice(n + 6, 2 * n + 7), st = P.slice(2 * n + 7), few = q => q.filter((_, i) => i % 3 === 0); return [...few(L), ...e, ...few(Rr), ...st]; };   // 13 points a side: 0-12 down the front, 18-30 back up

// ---- head: the approved parts, less the lower hair and the shoulder that hid her jaw
const S = src.parts, h8 = S[8];
const STREAK = [[388, 190], [392, 222], [389, 250], [380, 278], [367, 306], [373, 278], [381, 250], [383, 220]];                    // the shine of the crown, carried on down the back
const HAIR_TONE = [[314, 188], [328, 206], [335, 232], [332, 260], [320, 290], [307, 318], [301, 344], [305, 368], [318, 392], [326, 424], [250, 424], [250, 300], [252, 250], [290, 222]];   // the inner side, next to her neck and back
const HAIR_LINES = [[[370, 401], [359, 389], [347, 368], [343, 344], [350, 318], [362, 288], [367, 252]], [[350, 432], [335, 404], [324, 376], [321, 346], [328, 314], [339, 282], [343, 250]]];
const hairTop = { ...h8, p: [...h8.p.slice(0, 22), [397, 196], [399.4, 222], [395.6, 246], [386, 266, 1], [364, 273], [337, 271], [316, 266], ...h8.p.slice(60)], ink: [[0, 24], [32, 45]],
  sh: [HAIR_TONE, h8.sh[2]], hi: [...h8.hi, [STREAK, '#9a5bcc']], lines: [h8.lines[0], h8.lines[1], h8.lines[2]], in: (g, t) => { for (const l of HAIR_LINES) t.pen(l, 2.8, undefined, [1, 1]); } };
// The face in true side view, looking ahead (left) at the portal: placed point by point over Cory's own side view of her, in the Story drawing's
// pixels. The far eye that shows there is left out, the mouth is closed. The ear moves back with the turn of the head.
const WHITE = C.white, BACK = [34, 24];
const face = { ...S[11], p: [[192, 157, 1], [203, 138], [218, 124], [238, 114.6], [262, 112], [288, 117], [308, 128], [322, 146], [328, 166], [327, 188], [325, 208], [333, 230], [353, 252, 1], [331, 251], [319, 250], [324, 270], [336, 294, 1], [311, 284], [297, 272], [289, 287, 1], [277, 272], [240, 262], [190, 240], [146, 216, 1],
  [133.6, 211], [151, 206.4], [161.6, 201.4], [167, 192], [169, 178], [170.4, 163], [171.4, 148], [175, 140, 1], [184, 146]], ink: [[5, 20], [23, 30]], sh: [[[300, 108], [318, 130], [321, 162], [317, 190], [314, 212], [318, 234], [306, 242], [306, 262], [290, 264], [282, 296], [360, 300], [360, 200], [334, 130]], [[160, 138], [192, 150], [214, 126], [240, 112], [276, 110], [278, 121], [246, 125], [222, 136], [205, 152], [195, 168, 1], [182, 158], [160, 152]]] };
const cheek = mk([[130, 215.4, 1], [150, 213.8], [168, 212], [177, 203], [182.4, 186], [192.8, 167], [206.6, 154.4], [222, 145.4], [239.5, 138], [258.5, 138], [277, 145], [286.6, 157], [288, 171], [281, 189.6], [271.4, 209], [257.6, 234.6, 1],
  [267, 238], [276, 244], [283, 255, 1], [272, 254], [275, 265], [272.6, 280, 1], [264, 274], [257, 284], [246, 302, 1], [242.6, 288], [237, 279], [228, 290, 1], [222.6, 275], [208, 264.6], [191, 258.4], [173, 253], [157, 248.4], [146, 244.8], [136, 239.6], [133.2, 234.9, 1], [129.8, 231.8], [126.8, 226.6], [125.6, 221]], PINK, 0, { w: 0.9,
  sh: [[[277, 250], [264, 264], [250, 276], [238, 270], [226, 266], [212, 257.6], [188, 251], [162, 244.4], [142, 238.6], [138, 246], [160, 262], [196, 272], [222, 296], [250, 308], [290, 290]], [[186, 190], [196, 169], [210, 155], [224, 146], [242, 138.6], [260, 139], [280, 148], [288, 166], [276, 156], [258, 148.6], [240, 149], [222, 156], [208, 167], [196, 183]]] });
// a tall iris right at the front of a wide, open eye; the upper lid is a calm, almost level line that runs out into the lashes
const eyeball = (g, t, x, y, a, b) => { t.dot(x, y, a + 1.2, b + 1.2, t.ink); t.dot(x, y, a, b, '#2f7fc4'); t.dot(x, y + b * 0.3, a * 0.82, b * 0.62, '#69c0ee'); t.dot(x - a * 0.12, y - b * 0.06, a * 0.52, b * 0.56, t.ink); t.dot(x + a * 0.32, y - b * 0.4, a * 0.32, b * 0.22, '#fff'); t.dot(x - a * 0.2, y + b * 0.52, a * 0.16, b * 0.1, '#dff4ff'); };
const LID = '#c6d2ec', EYE = [[192, 211.6, 1], [196.4, 200], [204, 191.4], [218, 185], [236, 183], [250, 186.4], [258, 194, 1], [251.6, 205], [246, 214.4], [239, 223], [226, 228], [209.6, 228], [200, 224.6]];
const EX = -3.6, EY = -0.9, there = pts => pts.map(([x, y, c]) => c ? [x + EX, y + EY, 1] : [x + EX, y + EY]);            // the eye sits this much farther forward and higher than first drawn: Cory's own placing
/** The eye. lid: 0 open, 1 half closed, 2 closed. */
const shifted = f => (g, t) => { g.save(); g.translate(EX, EY); f(g, t); g.restore(); };
const eye = lid => lid === 2 ? mk(there(EYE), [LID, LID], 0, { w: 0.5, in: shifted((g, t) => t.fill([[186, 208], [199, 220], [211, 224.6], [226, 224], [240, 217.6], [262, 200, 1], [262, 236, 1], [184, 236, 1]], PINK[0])) }) : mk(there(EYE), WHITE, 0, { w: 0.62, in: shifted((g, t) => { eyeball(g, t, 205.4, 210, 9.8, 15); t.fill([[186, 212], [192, 196], [206, 182], [236, 178], [262, 188], [262, 195.6], [250, 195.4], [232, 195], [213, 195.6], [200, 201]], WHITE[1]); if (lid) t.fill([[184, 180, 1], [266, 176, 1], [264, 204, 1], [240, 207], [214, 209], [188, 216, 1]], LID); }) });
const LASHES = [[[250, 194.6], [265, 189.6], [280, 181.4]], [[252, 194.6], [272, 191.4], [292, 186.4]], [[250, 195.6], [272, 195.4], [298, 192.4]]], DOWN = [[[250, 208], [266, 211], [282, 209]], [[246, 212], [262, 217], [277, 217.6]], [[241, 216.4], [254, 224], [267, 227]]];
const marks = lid => (g, t) => { t.pen([[174, 208], [181, 194], [187, 176], [197.4, 162.4], [211.6, 150.8], [228, 142.4], [246, 137.4]], 5.4, undefined, [1, 1]);                  // the arch over the eye
  t.pen(there(lid === 2 ? [[191.6, 212], [199, 219], [211, 223.4], [226, 223], [240, 216.6], [256, 202]] : lid ? [[190.6, 213.4], [200, 210.4], [214, 208.6], [230, 207.4], [246, 205.8], [259, 202.6]] : [[191.4, 212], [197, 201.6], [207, 196], [222, 194.4], [238, 194.6], [254, 194.4], [262, 193]]), 5.4);
  (lid === 2 ? DOWN : LASHES).map(l => l.map(([x, y], i) => [x + EX * (1 - i / 2), y + EY * (1 - i / 2)])).forEach((l, i) => t.pen(lid === 1 ? l.map(([x, y]) => [x - 1, y + 10]) : l, 2.8 - i * 0.2, undefined, [0, 1]));
  t.fill([[141, 212.6, 1], [133.6, 208.8], [127, 208.4], [122.9, 211.6], [122.8, 217], [125.6, 222.8, 1], [128.8, 218.4], [133, 216]], t.ink);                                    // nose: a small wedge on the corner of the snout, not a ball
  t.pen([[205, 240.6], [212, 243.8], [220, 250.4]], 2.5, undefined, [1, 1]); t.pen([[232, 244.6], [240, 247.6], [248.6, 255]], 2.5, undefined, [1, 1]); t.pen([[239, 243.6], [245, 245.8], [251.4, 250.6]], 2, undefined, [1, 1]);     // small tufts of fur on the muzzle
  t.pen([[132.4, 234.2], [141, 236], [150, 237.2], [159, 237.6]], 2.9, undefined, [0, 1]); };                                                         // mouth: closed, quiet
const move = q => q && q.map(p => p[2] ? [p[0] + BACK[0], p[1] + BACK[1], 1] : [p[0] + BACK[0], p[1] + BACK[1]]), ear = { ...S[16], p: move(S[16].p), hi: S[16].hi.map(([q, c]) => [move(q), c]) }, ring = (g, t) => { g.save(); g.translate(...BACK); S[17](g, t); g.restore(); };
const HEAD = lid => [hairTop, face, cheek, eye(lid), marks(lid), ear, ring], head = lid => [{ parts: HEAD(lid), ox: OX, oy: OY, k: K, x: 0, y: 0 }];

// ---- the long hair down her back, in the drawing's pixels; it hangs from the head and waves below the nape
const MANE = [[300, 238], [360, 150], [392, 150], [393, 171], [397, 196], [400, 222], [398, 246], [391, 266], [380, 286], [368, 306], [360, 326], [358, 346], [363, 366], [377, 385], [402, 399, 1],
  [383, 402], [368, 400], [374, 415], [389, 432, 1], [366, 426], [349, 414], [349, 429], [355, 447, 1], [335, 432], [321, 412], [312, 428, 1], [300, 406], [285, 388], [270, 362], [256, 334], [234, 308], [219, 282], [221, 252], [262, 238]];


// ---- bare hands, hanging loose. Round the wrist, the arm pointing down, front to the left.
// NEAR hand: we see the BACK of it. First finger in front, little finger behind, the fingers curl away from us (short, rounded ends);
// the thumb lies on the far side along the front edge, half hidden, its end against the side of the first finger.
const NEAR_THUMB = [[-7, 3], [-12.6, 10], [-17, 19], [-19.8, 28], [-19.6, 35], [-16.8, 38.8], [-13.4, 37], [-11, 28], [-8, 14]];
const NEAR_FINGERS = [[[[8.2, 26], [10, 35], [12.4, 41.6]], [8, 7.4, 6.2]], [[[2.9, 28], [4.2, 40], [6.6, 49.6]], [8.4, 7.8, 6.6]], [[[-2.8, 29], [-2, 42], [0.2, 53.2]], [8.6, 8, 6.8]], [[[-8.6, 28], [-8.6, 40], [-7, 49.2]], [8.6, 8, 6.8]]];   // little finger first, first finger last
const NEAR_HAND = [[-6.5, -5], [-8.8, 2], [-11.2, 10], [-12.6, 19], [-13, 29], [-8.6, 33.4], [-2.8, 34.8], [3, 33.8], [8.4, 31], [12.4, 26.4], [12.6, 19], [11.4, 10], [8.8, 2], [6.5, -5]];
// FAR hand: the same relaxed hand from its other side: we look into the palm, so the thumb is nearest to us and lies down across it.
const FAR_THUMB = [[-6.6, 1], [-11.4, 8], [-15, 17], [-15, 26], [-11.4, 33.6], [-5.6, 38.6], [-1.4, 37.8], [-1.6, 32.4], [-5, 25.6], [-5.4, 18], [-2.4, 11], [1.6, 6]];
// ---- boot: the foot turns with the sole, the shaft stays on the shin; one outline, so the ankle bends without a seam
const FOOT = [[28, 18], [35, 35], [37, 50], [36, 61], [10, 61], [-30, 61], [-54, 61], [-70, 60.5], [-82, 56], [-87, 45], [-82, 33], [-69, 26.5], [-53, 22.5], [-39, 14.5]];
const SOLE = [[41, 54, 1], [40.5, 67, 1], [12, 67, 1], [7, 62], [-5, 61], [-15, 63], [-24, 67], [-54, 67], [-72, 66], [-83, 62], [-88, 55.5], [-86, 53.5], [-79, 57], [-66, 58.6], [-54, 58.6], [-30, 58.2], [0, 57], [22, 56]];        // a flat sole with a low heel
const CUFF = [[-29, -84, 1], [-15, -87.5], [0, -88.5], [15, -87.5], [29, -84, 1], [31, -74], [29.5, -63, 1], [15, -59.5], [0, -58.5], [-15, -59.5], [-29.5, -63, 1], [-31, -74]].map(([x, y, c]) => c ? [x + 4.3, y, 1] : [x + 4.3, y]);                 // the turned-down top

// ---- tail, drawn straight along x and bent on to its spine
const TAIL = [[0, -15], [40, -27], [95, -42], [160, -52], [225, -52], [285, -43], [330, -33], [358, -32], [386, -31, 1], [366, -14, 1], [408, -2, 1], [368, 9, 1], [386, 27, 1], [352, 25], [320, 31], [285, 40], [225, 52], [160, 56], [95, 48], [40, 30], [0, 15]].map(([x, y, c]) => c ? [x, y * 1.32, 1] : [x, y * 1.32]);
const TAIL_JAG = [[222, -70, 1], [226, -44], [250, -30, 1], [226, -22, 1], [242, -10], [268, 0, 1], [234, 8, 1], [248, 20], [264, 32, 1], [232, 36, 1], [238, 52], [246, 72, 1]];
const TAIL_FROM = Array.from({ length: 9 }, (_, i) => [i * 53, 0]);
// ---- the collarbone: a fine line from the shoulder to the foot of the neck, the hollow above it, and the cord of the neck that runs down to it
const CLAVICLE = [[-32.5, -582.5], [-26, -579.5], [-17, -580.5], [-7, -587]], BONE = [[-30, -588], [-24, -586.5], [-16, -588], [-6, -594.5], [-6, -588.5], [-17, -582.5], [-26, -581.5], [-31.5, -584]],
  HOLLOW = [[-25, -595], [-17, -591.5], [-8, -597], [0, -605], [-9, -610], [-17, -607], [-23, -601]], TENDON = [[-8, -656], [-12, -636], [-17.5, -617], [-24.5, -598]];
const TAIL_SPINE = [[34, -364], [84, -317], [142, -278], [208, -261], [272, -283], [308, -340], [309, -408], [289, -474], [254, -534]];       // down from the hips, then up in a curl behind her hair

export default {
  rig: { hip: 364, thigh: 145, shin: 161, ankle: 66, heel: 38, ball: 54, hipGap: 8, stride: 370, reach: 106, lift: 34, roll: 0.78, toeUp: 0.26, bob: 9, lean: -0.05,
    chest: [-8, -186], neck: [-12, -216], head: [-13, -252], nod: 0.016, arm: 77, forearm: 73, shoulder: [10, -189], shoulderFar: [-8, -187], 
    // flowing: long, easy arms, the forearm follows late and the hand trails behind it
    swing: 0.19, swingAt: 0.05, elbow: 0.16, pump: 0.2, after: 0.07, follow: 0.12, wrist: 0.26 },
  line: 5,
  body(J) {
    const R = J.R, p = J.p, T = q => { const h = q[1] + 344, v = J.up([q[0], h < 0 ? h * 0.875 : h]); return q[2] ? [...v, 1] : v; }, Hd = pts => place(pts.map(([x, y, c]) => c ? [(x - OX) * K, (y - OY) * K, 1] : [(x - OX) * K, (y - OY) * K]), J.head[0], J.head[1], J.headTurn);
    // torso with the neck; the pink front is painted inside it. The front from the neck to the waist follows Cory's own edited picture (2026-12-29), read off it row by row
    const torso = [[-30, -705, 1], [-28, -642], [-28, -620], [-28.5, -604.5], [-30, -595], [-33.5, -586.5], [-38, -577], [-42.5, -567.5], [-48, -558.5], [-53.5, -549.5], [-58.5, -539.5], [-61.5, -530], [-62.5, -520], [-61.5, -510], [-57.5, -501], [-51.5, -494.5], [-43.5, -490, 1], [-39.5, -476], [-35, -457], [-32, -435], [-42, -404], [-45, -376], [-41, -347], [-26, -324], [-3, -311], [22, -314], [42, -329], [57, -352], [54, -380], [40, -410], [25, -438], [25, -465], [33, -496], [39, -527], [39, -556], [33, -579], [23, -591], [14, -602], [7, -620], [5, -644], [5, -705, 1]].map(T), TP = smooth(torso);
    const front = [[-90, -600, 1], [-45, -560, 1], [-28.5, -571.5, 1], [-28, -559, 1], [-15.5, -564, 1], [-15, -549, 1], [-4, -551, 1], [-9.5, -533], [-16, -506], [-14, -478], [-9, -452], [-11, -423], [-15, -393], [-18, -363], [-21, -335], [-19, -300, 1], [-90, -300, 1]].map(T);
    // arms: the near one keeps its own outline up to the shoulder and throws a thin tone on the body behind it
    const arm = (a, near) => { const c = near ? FUR : FAR, pts = limb(a.shoulder, a.elbow, a.wrist, 30, [46, 40, 33, 31, 30, 27, 23]), ha = a.hand * 0.85 - 0.04, hp = q => place(q, a.wrist[0], a.wrist[1], ha, 1.33);
      const hand = near ? [mk(hp(NEAR_THUMB), c, 0, { w: 0.62, ink: [[1, 7]] }), ...NEAR_FINGERS.map(([q, w]) => mk(hp(cap(q, w)), c, 0, { w: 0.56 })), mk(hp(NEAR_HAND), c, 0, { w: 0.66, ink: [[0, 4], [9, 13]] })]
        : [...NEAR_FINGERS.map(([q, w]) => mk(hp(cap(q, w)), c, 0, { w: 0.56 })), mk(hp(NEAR_HAND), c, 0, { w: 0.66, ink: [[0, 4], [9, 13]] }), mk(hp(FAR_THUMB), c, 0, { w: 0.62, ink: [[1, 10]] })];
      return { pts, parts: [mk(pts, c, near ? 5 : 0, { w: 0.88, ink: near ? inkOut(pts, [TP], i => i <= 30) : undefined }), ...hand] }; };
    const farArm = arm(J.farArm, false), nearArm = arm(J.nearArm, true), shade = nearArm.pts.map(([x, y]) => [x + 7, y + 4]);
    const body = mk(torso, FUR, 8, { in: (g, t) => { t.fill(shade, FUR[1]); t.fill(front, PINK[0]); t.clip(front, () => t.fill(shade, PINK[1])); t.pen(front.slice(1, 16), t.lw * 0.85, undefined, [0, 1]);
      t.fill(HOLLOW.map(T), FUR[1]); t.fill(BONE.map(T), '#a56edb'); t.pen(CLAVICLE.map(T), 3.1, undefined, [1, 1]); t.pen(TENDON.map(T), 2.4, undefined, [1, 1]); } });
    // legs
    const leg = (l, near) => { const c = near ? FUR : FAR, pts = limb(l.hip, l.knee, l.ankle, 58, [76, 74, 60, 50, 46, 46, 24], 5, 0.26, 4), a = l.foot, u = [l.knee[0] - l.ankle[0], l.knee[1] - l.ankle[1]], sa = Math.atan2(u[0], -u[1]), b = near ? BOOT : BOOTFAR;
      const Fp = q => place(flex(q, R.ball, R.ankle, l.toe), l.ankle[0], l.ankle[1], a), Sp = q => place(q, l.ankle[0], l.ankle[1], sa);
      const boot = [...Sp([[29.5, -72], [26.5, -46], [23, -20]]), ...Fp(FOOT), ...Sp([[-24, -10], [-22.5, -30], [-22, -50], [-21.5, -72]])], S2 = near ? SOLEC : SOLEFAR;
      const dp = pts.map((q, i) => { const k = i >= 18 && i <= 30 ? clamp((i - 23) / 4) : i > 30 ? 1 : 0, v = [q[0] - l.hip[0], q[1] - l.hip[1]], m = Math.hypot(v[0], v[1]) || 1; return [q[0] + v[0] / m * 16 * k, q[1] + v[1] / m * 16 * k]; });      // no tone round the top of the thigh
      return [mk(pts, c, near ? 6 : 0, { ink: near ? inkOut(pts, [TP]) : undefined, dp }),
        mk(boot, b, near ? 9 : 6, { hi: near ? [[Fp([[-78, 44], [-72, 36], [-58, 31], [-64, 37], [-72, 45]]), '#6f8ffb'], [Sp([[-14, -50], [-14.5, -24], [-8.5, -24], [-8, -50]]), '#6f8ffb']] : [], lines: [[Fp([[-36, 12], [-24, 17], [-9, 15]]), 2.8], [Fp([[-27, 1], [-16, 5], [-5, 3]]), 2.4]] }),
        mk(Fp(SOLE), S2, 0, { w: 0.8 }),
        mk(Sp(CUFF), b, near ? 6 : 4, { hi: near ? [[Sp([[-16, -80], [-16, -68], [-8, -67], [-8, -81]]), '#6f8ffb']] : [] })]; };
    // hair down the back
    function hs([x, y0, c]) { const y = y0 + 14 * clamp((y0 - 270) / 130), u = clamp((y - 290) / 150), d = 7 * u ** 1.5 * wave(p * 2, -0.3 * u - (x - 350) / 260) + 2.4 * u * u * wave(p, 0.15 - 0.2 * u); return c ? [x + d, y + 0.1 * d, 1] : [x + d, y + 0.1 * d]; }
    const mane = mk(Hd(MANE.map(hs)), HAIR, 0, { ink: [[3, 29]], sh: [Hd(HAIR_TONE.map(hs))], hi: [[Hd(STREAK), '#9a5bcc']], lines: HAIR_LINES.map(l => [Hd(l.map(hs)), 2.8 * K, [1, 1]]) });
    // tail
    const spine = sway(TAIL_SPINE, p, 15, 0.36, 2, [1, 0.35]).map(([x, y], i) => [x + 5 * (i / 8) ** 1.3 * wave(p, 0.2), y]).map(T), tw = pts => follow(pts, TAIL_FROM, spine), tip = [...TAIL_JAG, [423, 140, 1], [423, -140, 1]];
    const tail = mk(tw(TAIL), FUR, 11, { in: (g, t) => { const tp = tw(tip); t.fill(tp, PINK[0]); t.clip(tp, () => t.fill(tw([[236, 34], [300, 30], [350, 18], [408, 2], [420, 60], [300, 90], [236, 80]]), PINK[1])); t.pen(tw(TAIL_JAG), t.lw * 0.9, undefined, [0, 0]); } });
    return [{ parts: [...farArm.parts, ...leg(J.far, false), tail, mane, body, ...leg(J.near, true), ...nearArm.parts] }];
  },
  back: null,
  head: head(0), half: head(1), shut: head(2),
};
