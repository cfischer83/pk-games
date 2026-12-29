// Foxina walking. Her head is the approved story drawing (heroes/foxina.js) without what belonged to the sitting pose; the long hair
// that hung over her shoulder there falls down her back here. Body, hands, boots and tail are drawn for the walk: slim, light purple
// with a pink front, soft blue ankle boots with a rolled top (Issue 64 and the line-up).
import src from '../heroes/foxina.js';
import { C } from '../heroes/palette.js';
import { outline } from '../flat.js';
import { cap, place, flex, sway, follow, wave, clamp } from './rig.js';

const HAIR = ['#6e2f9e', '#542080'], FUR = ['#9a63d2', '#7845b0'], PINK = ['#f3a0b4', '#d87a96'], FAR = ['#8350be', '#6a3aa3'], BOOT = C.blue, BOOTFAR = ['#1c3fbe', '#142c8c'];
const mk = (p, c, d = 0, more = {}) => ({ p, f: c[0], s: c[1], d, ...more });
const K = 1.64, OX = 256, OY = 262;                                    // the story drawing: units per pixel, and the pixel that sits on the neck

// ---- which points of an outline lie outside other shapes: the ink stops where a limb runs into the body
const inside = (P, [x, y]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const smooth = pts => outline(pts, 4).P;
const inkOut = (pts, polys, keep) => { const n = pts.length, out = pts.map((q, i) => (keep && keep(i)) || !polys.some(P => inside(P, q))); if (out.every(v => v)) return undefined; if (!out.some(v => v)) return false; const runs = []; let s = out.findIndex((v, i) => v && !out[(i + n - 1) % n]); for (let k = 0, i = s; k < n; k++, i = (i + 1) % n) { if (out[i] && !out[(i + n - 1) % n]) s = i; if (out[i] && !out[(i + 1) % n]) runs.push([(s + n - 1) % n, (i + 1) % n]); } return runs; };

// ---- an arm or leg: two straight bones with a rounded bend, never a kink; w = seven widths from top to tip; calf = how far the lower half swells to the back
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const limb = (a, b, c, r, w, calf = 0) => { const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), d1 = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], d2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], th = Math.acos(clamp(d1[0] * d2[0] + d1[1] * d2[1], -1, 1)), t = clamp(r * Math.tan(th / 2), 16, 0.42 * Math.min(l1, l2)), p1 = [b[0] - d1[0] * t, b[1] - d1[1] * t], p2 = [b[0] + d2[0] * t, b[1] + d2[1] * t], m = [(p1[0] + 2 * b[0] + p2[0]) / 4, (p1[1] + 2 * b[1] + p2[1]) / 4]; const q = mix(p2, c, 0.42), P = cap([a, mix(a, p1, 0.5), p1, m, p2, [q[0] + d2[1] * calf, q[1] - d2[0] * calf], c], w), n = 36, L = P.slice(0, n + 1), e = P.slice(n + 1, n + 6), Rr = P.slice(n + 6, 2 * n + 7), st = P.slice(2 * n + 7), few = q => q.filter((_, i) => i % 3 === 0); return [...few(L), ...e, ...few(Rr), ...st]; };   // 13 points a side: 0-12 down the front, 18-30 back up

// ---- head: the approved parts, less the lower hair and the shoulder that hid her jaw
const S = src.parts, h8 = S[8];
const STREAK = [[382, 192], [385.5, 220], [384, 250], [381, 278], [378.5, 304], [376.5, 280], [378, 250], [379, 220]];                 // the shine of the crown, carried on down the back
const HAIR_TONE = [[314, 188], [328, 204], [338, 224], [342, 246], [341, 268], [336, 292], [328, 316], [318, 340], [306, 362], [296, 380], [262, 380], [250, 300], [252, 250], [290, 222]];   // the inner side, next to her neck and back
const HAIR_LINES = [[[376.1, 331.5], [378.5, 310], [378, 290], [376, 266], [373, 242], [367, 222]], [[358.1, 337.5], [361.5, 316], [361, 296], [358, 272], [353, 252]], [[340.1, 329.5], [343.5, 310], [343, 294]]];
const hairTop = { ...h8, p: [...h8.p.slice(0, 22), [392, 195], [390, 222], [387, 248], [383.3, 268, 1], [360, 273], [335, 271], [316, 266], ...h8.p.slice(60)], ink: [[0, 25], [32, 45]],
  sh: [HAIR_TONE, h8.sh[2]], hi: [...h8.hi, [STREAK, '#9a5bcc']], lines: [h8.lines[0], h8.lines[1], h8.lines[2]], in: (g, t) => { for (const l of HAIR_LINES) t.pen(l, 2.8, undefined, [1, 1]); } };
const face = { ...S[11], p: [...S[11].p.slice(0, 17), [299, 253], [262, 252], [236, 243], [200, 254], [160, 248, 1], ...S[11].p.slice(21)], ink: [[0, 17], [22, 29]] };
const muzzle = { ...S[12], p: [...S[12].p.slice(0, 26), [258, 263], [239, 257], [223, 258], ...S[12].p.slice(29)],
  sh: [[[306, 250], [284, 262], [256, 263], [238, 257], [208, 264], [184, 271], [162, 260], [184, 262], [206, 254], [226, 246], [252, 252], [282, 248]], S[12].sh[1]] };
const HEAD = [hairTop, S[9], S[10], face, muzzle, S[13], S[14], S[16], S[17]];

// ---- the long hair down her back, in the drawing's pixels; it hangs from the head and waves below the nape
const MANE = [[300, 238], [360, 150], [392, 150], [393, 171], [392, 195], [390, 222], [387, 248], [385, 268], [382.5, 288], [382, 308], [384, 326], [387, 341], [389, 354], [397, 374, 1],
  [383, 358], [376, 332, 1], [378, 358], [377, 387, 1], [365, 364], [358, 338, 1], [358.5, 358], [354, 378, 1], [344.5, 356], [340, 330, 1], [339.5, 356], [334, 384, 1], [325.5, 360], [322, 338, 1], [319, 352], [312, 369, 1], [302, 350], [289, 326], [276, 300], [262, 276], [264, 248]];

// ---- a bare hand from the side, hanging loose: the back of the hand runs on into the first finger, which is nearly straight; the other three
// curl one behind the other towards the palm, and the thumb lies a little in front. Round the wrist, the arm pointing down, front to the left.
const CURLED = [[2, 30], [9, 27], [13.6, 32], [18.4, 36.4], [22.4, 38.2], [24.4, 41.2], [22, 44.6], [17.6, 44.4, 1], [20.4, 47.6], [20.8, 51.2], [17.8, 54], [13.4, 53, 1], [15.8, 56.6], [15.2, 60.2], [11.6, 62.2], [6.6, 60.6], [2, 56]];
const CURLED_LINES = [[[17.6, 44.4], [13.2, 39.4], [9.6, 33]], [[13.4, 53], [9, 46.4], [5.6, 38.4]]];
const HAND = [[-6.5, -5], [-8.8, 2], [-11, 9], [-12.6, 18], [-12.9, 26], [-11.8, 36], [-10.6, 44.5], [-8.6, 52.5], [-5.6, 59.4], [-1.6, 63.6], [1.8, 62.4], [2.4, 58], [-0.2, 52], [-2, 45], [-2.4, 38.6], [0.6, 33.4], [5, 32], [9.4, 28.4], [12.2, 21], [11.4, 9], [8.8, 2], [6.5, -5]];
const THUMB = [[-8, 2], [-13.2, 9], [-17.6, 17], [-21, 25], [-23, 32], [-22.2, 36.6], [-19.4, 37.2], [-16.6, 32], [-14, 27], [-12.4, 23], [-9, 19], [-5, 11]];

// ---- boot: the foot turns with the sole, the shaft stays on the shin; one outline, so the ankle bends without a seam
const FOOT = [[34, 20], [40, 42], [39, 58], [33, 65.5], [14, 66], [-20, 66], [-50, 66], [-69, 65], [-81, 59], [-86, 47.5], [-83, 35], [-72, 25], [-55, 16.5], [-39, 8]];
const CUFF = [[-29, -45], [-28, -54], [-19, -60], [-2, -62], [15, -61], [26, -56], [29, -47], [27, -38], [17, -33], [7, -36], [-4, -32], [-15, -35], [-24, -33]];

// ---- tail, drawn straight along x and bent on to its spine
const TAIL = [[0, -15], [40, -27], [95, -42], [160, -52], [225, -52], [285, -43], [330, -33], [358, -32], [386, -31, 1], [366, -14, 1], [408, -2, 1], [368, 9, 1], [386, 27, 1], [352, 25], [320, 31], [285, 40], [225, 52], [160, 56], [95, 48], [40, 30], [0, 15]].map(([x, y, c]) => c ? [x, y * 1.15, 1] : [x, y * 1.15]);
const TAIL_JAG = [[222, -70, 1], [226, -44], [250, -30, 1], [226, -22, 1], [242, -10], [268, 0, 1], [234, 8, 1], [248, 20], [264, 32, 1], [232, 36, 1], [238, 52], [246, 72, 1]];
const TAIL_FROM = Array.from({ length: 9 }, (_, i) => [i * 53, 0]);
const TAIL_SPINE = [[34, -364], [86, -362], [138, -348], [188, -326], [238, -302], [290, -284], [343, -276], [395, -284], [444, -306]];

export default {
  rig: { hip: 326, thigh: 132, shin: 132, ankle: 66, heel: 38, ball: 54, hipGap: 8, stride: 370, reach: 106, lift: 34, roll: 0.78, toeUp: 0.26, bob: 9, lean: -0.05,
    chest: [-8, -212], neck: [-12, -246], head: [-13, -262], nod: 0.016, arm: 78, forearm: 74, shoulder: [9, -204], shoulderFar: [-8, -203], swing: 0.3, swingAt: 0.03, elbow: 0.2, pump: 0.14 },
  line: 5,
  body(J) {
    const R = J.R, p = J.p, T = q => { const v = J.up([q[0], q[1] + 344]); return q[2] ? [...v, 1] : v; }, Hd = pts => place(pts.map(([x, y, c]) => c ? [(x - OX) * K, (y - OY) * K, 1] : [(x - OX) * K, (y - OY) * K]), J.head[0], J.head[1], J.headTurn);
    // torso with the neck; the pink front is painted inside it
    const torso = [[-28, -616], [-27, -590], [-35, -573], [-44, -554], [-51, -533], [-52, -511], [-46, -485], [-37, -458], [-37, -432], [-42, -404], [-45, -376], [-41, -347], [-26, -324], [-3, -311], [22, -314], [42, -329], [51, -353], [49, -380], [38, -409], [29, -437], [29, -464], [36, -496], [43, -527], [42, -554], [32, -572], [16, -581], [6, -590], [3, -616]].map(T), TP = smooth(torso);
    const front = [[-90, -600, 1], [-42, -561, 1], [-27, -573, 1], [-26, -558, 1], [-14, -564, 1], [-15, -549, 1], [-3, -550, 1], [-10, -532], [-15, -503], [-12, -475], [-9, -451], [-11, -423], [-15, -393], [-18, -363], [-21, -335], [-19, -300, 1], [-90, -300, 1]].map(T);
    // arms: the near one keeps its own outline up to the shoulder and throws a thin tone on the body behind it
    const arm = (a, near) => { const c = near ? FUR : FAR, pts = limb(a.shoulder, a.elbow, a.wrist, 30, [40, 37, 32, 31, 30, 27, 23]), ha = a.lower * 0.85 - 0.04, hp = q => place(q, a.wrist[0], a.wrist[1], ha, 1.33);
      return { pts, parts: [mk(pts, c, near ? 5 : 0, { w: 0.88, ink: near ? inkOut(pts, [TP], i => i <= 30) : undefined }),
        mk(hp(CURLED), c, 0, { w: 0.56, ink: [[1, 15]], lines: CURLED_LINES.map(l => [hp(l), 2.3, [0, 1]]) }), mk(hp(HAND), c, near ? 3 : 0, { w: 0.66, ink: [[0, 21]] }), mk(hp(THUMB), c, 0, { w: 0.62, ink: [[1, 10]] })] }; };
    const farArm = arm(J.farArm, false), nearArm = arm(J.nearArm, true), shade = nearArm.pts.map(([x, y]) => [x + 7, y + 4]);
    const body = mk(torso, FUR, 8, { in: (g, t) => { t.fill(shade, FUR[1]); t.fill(front, PINK[0]); t.clip(front, () => t.fill(shade, PINK[1])); t.pen(front.slice(1, 16), t.lw * 0.85, undefined, [0, 1]); } });
    // legs
    const leg = (l, near) => { const c = near ? FUR : FAR, pts = limb(l.hip, l.knee, l.ankle, 58, [66, 60, 51, 49, 48, 47, 37], 3), a = l.foot, u = [l.knee[0] - l.ankle[0], l.knee[1] - l.ankle[1]], sa = Math.atan2(u[0], -u[1]), b = near ? BOOT : BOOTFAR;
      const Fp = q => place(flex(q, R.ball, R.ankle, l.toe), l.ankle[0], l.ankle[1], a), Sp = q => place(q, l.ankle[0], l.ankle[1], sa);
      const boot = [...Sp([[20, -48], [21, -28]]), ...Fp(FOOT), ...Sp([[-22, -12], [-21, -30], [-20, -48]])];
      const dp = pts.map((q, i) => { const k = i >= 18 && i <= 30 ? clamp((i - 23) / 4) : i > 30 ? 1 : 0, v = [q[0] - l.hip[0], q[1] - l.hip[1]], m = Math.hypot(v[0], v[1]) || 1; return [q[0] + v[0] / m * 16 * k, q[1] + v[1] / m * 16 * k]; });      // no tone round the top of the thigh
      return [mk(pts, c, near ? 6 : 0, { ink: near ? inkOut(pts, [TP]) : undefined, dp }),
        mk(boot, b, near ? 9 : 6, { hi: near ? [[Fp([[-76, 44], [-69, 35], [-56, 28], [-62, 35], [-70, 44]]), '#6f8ffb']] : [], lines: [[Fp([[-37, 12], [-26, 19], [-13, 19]]), 2.6]] }),
        mk(Sp(CUFF), b, near ? 5 : 3, { lines: [[Sp([[-12, -53], [-10, -46], [-12, -40]]), 2.6], [Sp([[10, -54], [12, -47], [10, -41]]), 2.6]] })]; };
    // hair down the back
    const hs = ([x, y, c]) => { const u = clamp((y - 300) / 80), d = 5 * u ** 1.5 * wave(p * 2, -0.3 * u - (x - 350) / 260) + 2.4 * u * u * wave(p, 0.15 - 0.2 * u); return c ? [x + d, y + 0.1 * d, 1] : [x + d, y + 0.1 * d]; };
    const mane = mk(Hd(MANE.map(hs)), HAIR, 0, { ink: [[3, 33]], sh: [Hd(HAIR_TONE.map(hs))], hi: [[Hd(STREAK), '#9a5bcc']], lines: HAIR_LINES.map(l => [Hd(l.map(hs)), 2.8 * K, [1, 1]]) });
    // tail
    const spine = sway(TAIL_SPINE, p, 21, 0.36, 2, [0.25, 1]).map(([x, y], i) => [x + 5 * (i / 8) ** 1.3 * wave(p, 0.2), y]).map(T), tw = pts => follow(pts, TAIL_FROM, spine), tip = [...TAIL_JAG, [423, 140, 1], [423, -140, 1]];
    const tail = mk(tw(TAIL), FUR, 11, { in: (g, t) => { const tp = tw(tip); t.fill(tp, PINK[0]); t.clip(tp, () => t.fill(tw([[236, 34], [300, 30], [350, 18], [408, 2], [420, 60], [300, 90], [236, 80]]), PINK[1])); t.pen(tw(TAIL_JAG), t.lw * 0.9, undefined, [0, 0]); } });
    return [{ parts: [...farArm.parts, ...leg(J.far, false), tail, mane, body, ...leg(J.near, true), ...nearArm.parts] }];
  },
  back: null,
  head: [{ parts: HEAD, ox: OX, oy: OY, k: K, x: 0, y: 0 }],
};
