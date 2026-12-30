// Keenara walking to the portal, seen from the side and looking where she goes: her head in profile (built from the approved Story head in
// heroes/keenara.js, see HEAD below) on the body the covers and the game sprite give her: white fur, a small teal metal top, both arms and everything
// from the waist down teal metal, the big plated boots, long white fox tail. Metal is rigid: every plate is drawn once round its own joint and only turned and moved.
import story from '../heroes/keenara.js';
import { part } from '../heroes/palette.js';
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
const THUMB = [[-22, 8], [-38, 28], [-38, 52]], THUMB_FAR = [[-27, 12], [-25, 34], [-7, 50]];
// near hand: its back is to us, so the thumb lies along the front edge, behind the hand and the first finger. Far hand: the palm is to us, the fingers
// curl towards us and the thumb, nearest of all, lies across the first two.
function hand(a, near) {
  const c = near ? TEAL : FAR, D = near ? 1 : 0.7, H = pts => hang(pts, a.wrist, a.lower + 0.1, HK);
  const tips = [-24, -9, 5, 19].map(x => [H([[x - 6.5, 50], [x - 4.5, 43], [x, 40], [x + 4.5, 43], [x + 6.5, 50]]), 2.6, [0, 0]]);                     // far hand: the fingertips, folded into the palm
  const fist = mk(H(FIST), c, 8 * D, { w: 0.9, lines: near ? [[H(KNUCKLES), 2.8], ...FINGERS.map(l => [H(l), 2.6, [0, 1]])] : [...tips, ...FINGERS.map(l => [H([l[0], l[1], [l[2][0], 50]]), 2.6, [0, 0]])], hi: near ? [[H([[-21, 8], [-27, 24], [-26, 35], [-20, 34], [-19, 22], [-14, 9]]), HI]] : [] });
  const thumb = near ? mk(H(cap(THUMB, [17, 17, 13])), c, 4 * D, { w: 0.85 }) : mk(H(cap(THUMB_FAR, [18, 17, 13])), c, 4 * D, { w: 0.85, lines: [[H([[-34, 31], [-25, 35], [-17, 31]]), 2.6]] });
  return [...(near ? [thumb, fist] : [fist, thumb]), mk(ball(a.wrist, 12), near ? C.steel : C.steelDark, 4 * D, { w: 0.85 })];
}
// The swing of the arms, as rig.js does it, but each arm with its own measures: less reach in front and more bend there; the far arm swings a little
// later and further back, so that the fists do not sit side by side at the hip: they cross quickly, the far one behind the near one, and are apart again.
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
const pad = (q, near) => { const s = near ? [q[0] + 13, q[1] + 11] : [q[0] + 4, q[1] + 15], P = pts => place(pts, s[0], s[1], near ? 0 : -0.12, near ? 0.98 : 0.78);
  return near ? [mk(P(PAD_R), [TEAL[1], TEAL[1]], 0), mk(P(PAD_L), TEAL, 0, { hi: [[P([[24, -28], [-18, -6], [-5, 1]]), HI]] })]
    : [mk(P([[-54, -22, 1], [6, -4, 1], [-4, 18, 1]]), [FAR[1], FAR[1]], 0), mk(P([[-54, -22, 1], [8, -32, 1], [6, -4, 1]]), FAR, 0)]; };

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

// ---------------------------------------------------------------- head, in true profile, looking where she walks: her Story head (heroes/keenara.js,
// same pixel space) turned to the side. Hair, ear and rings are the Story's. A round skull; a short snout; the muzzle is a piece of its own that ends in
// fur points on the cheek, as in the Story and as Cory draws Flash from the side; the red eye shadow lies right against the back of the eye.
const EAR = -16, back = q => q && q.map(p => p[2] ? [p[0] + EAR, p[1], 1] : [p[0] + EAR, p[1]]), moved = P => ({ ...P, p: back(P.p), sh: P.sh && P.sh.map(back) });
const HAIR = [[485, 1030, 1], [481, 1010], [473, 990, 1], [468, 1012, 1], [457, 974], [436, 949], [405, 931, 1], [402, 958, 1], [382, 937], [352, 919], [326, 911], [296, 911, 1], [312, 929, 1], [268, 925], [220, 934], [180, 950, 1], [204, 960, 1], [160, 990], [130, 1010], [112, 1032], [103, 1055], [98, 1084, 1], [118, 1072], [139, 1067, 1], [131, 1092], [111, 1123, 1], [142, 1121], [171, 1110, 1], [159, 1130], [150, 1156], [147, 1182], [153, 1207, 1], [162, 1186], [180, 1168], [212, 1153], [262, 1148, 1], [300, 1200], [430, 1200], [462, 1150], [478, 1090]];
const HAIR_SH = [[[153, 1207], [146, 1184], [158, 1150], [190, 1120], [240, 1130], [300, 1140], [360, 1130], [420, 1120], [452, 1090], [470, 1030], [490, 1030], [470, 1110], [456, 1180], [388, 1182], [322, 1170], [262, 1160], [212, 1155], [172, 1184]], [[98, 1084], [112, 1060], [150, 1054], [184, 1064], [140, 1072]], [[110, 1123], [142, 1104], [180, 1094], [172, 1112], [142, 1124]]];
const HAIR_LINES = [[[226, 975], [200, 1000], [182, 1038], [178, 1076]], [[262, 952], [232, 992], [218, 1040], [216, 1092]], [[345, 940], [352, 985], [346, 1040]], [[402, 958], [414, 1000], [416, 1052]], [[468, 1012], [466, 1036], [456, 1062]], [[171, 1110], [184, 1096], [190, 1078]]];
const SKULL = [[237, 1146, 1], [232.5, 1172], [231, 1198], [232, 1222], [236, 1248], [246, 1270], [300, 1306], [400, 1326], [440, 1326], [456, 1322, 1], [472, 1350, 1], [482, 1326, 1], [500, 1342, 1], [500, 1312, 1], [521, 1313, 1], [513, 1290], [517, 1262], [514, 1232], [500, 1203], [476, 1179], [442, 1164], [396, 1157], [346, 1151], [290, 1147]];
const MUZZLE = [[194, 1267], [206, 1262], [218, 1258], [229, 1256], [238, 1257.5], [248, 1263.5], [260, 1273.5], [280, 1280], [300, 1276], [322, 1265], [350, 1255], [382, 1251], [410, 1252], [438, 1254, 1], [424, 1268, 1], [460, 1270, 1], [442, 1283, 1], [474, 1298, 1], [443, 1303, 1], [458, 1324, 1], [430, 1316, 1], [432, 1337, 1], [406, 1328], [370, 1334], [326, 1333.5], [284, 1326.5], [250, 1317], [227, 1307], [211, 1297], [199, 1286], [192.5, 1275.5]];
const EYE = [[240, 1226, 1], [253, 1204], [272, 1191], [295, 1187], [316, 1190, 1], [315, 1220], [307, 1252], [298, 1284], [276, 1284], [256, 1276], [245, 1262], [240, 1246]];
const STRIPE = [[308, 1160, 1], [321, 1158], [332, 1170], [337, 1194], [334, 1228], [324, 1261], [313, 1286, 1], [298, 1286, 1], [307, 1254], [314, 1222], [316, 1190]];
const iris = (g, t, x, y, a, b) => { t.dot(x, y, a + 1.6, b + 1.6, t.ink); t.dot(x, y, a, b, '#12827c'); t.dot(x, y + b * 0.36, a * 0.82, b * 0.58, '#3fd0b4'); t.dot(x - a * 0.08, y - b * 0.04, a * 0.5, b * 0.54, t.ink); t.dot(x + a * 0.36, y - b * 0.44, a * 0.34, b * 0.25, '#fff'); };
const LID = '#bccae6';
/** The eye. lid: 0 open, 1 half closed, 2 closed. */
const eye = lid => lid === 2 ? [part(EYE, 'white', 0, { w: 0.4, f: LID, in: (g, t) => t.fill([[232, 1236], [252, 1259], [271, 1267], [291, 1263], [316, 1240, 1], [320, 1300, 1], [230, 1300, 1]], C.white[0]) })]
  : [part(EYE, 'white', 0, { w: 0.55, in: (g, t) => { iris(g, t, 267, 1240, 15, 30); t.fill([[232, 1232], [246, 1203], [269, 1185], [296, 1179], [322, 1183], [322, 1198], [297, 1198], [275, 1202], [257, 1213], [243, 1234]], C.white[1]); if (lid) t.fill([[230, 1190, 1], [330, 1170, 1], [326, 1222, 1], [282, 1228], [234, 1244, 1]], LID); } })];
const LASHES = [[[309, 1194], [334, 1183], [354, 1164]], [[313, 1195], [342, 1188], [366, 1174]], [[315, 1196], [344, 1195], [370, 1187]]], DOWN = [[[304, 1249], [326, 1254], [348, 1250]], [[300, 1254], [320, 1263], [340, 1264]], [[294, 1259], [310, 1270], [327, 1275]]];
const lashes = lid => (g, t) => { if (lid === 2) t.pen([[240, 1240], [252, 1257], [271, 1265], [291, 1261], [312, 1243]], 9.4, undefined, [1, 1]); else if (lid) t.pen([[237, 1243], [254, 1232], [276, 1227], [298, 1225], [321, 1220]], 8.8, undefined, [1, 0]); else t.pen([[239, 1233], [250, 1211], [269, 1199], [293, 1195], [320, 1194]], 8.8, undefined, [1, 0]);      // the lid: up from the front corner, then level
  (lid === 2 ? DOWN : LASHES).forEach((l, i) => t.pen(lid === 1 ? l.map(([x, y]) => [x + 2, y + 27]) : l, 3.8 - i * 0.2, undefined, [0, 1])); t.pen([[240, 1174], [260, 1163], [282, 1159], [302, 1163]], 3.2); };                                          // brow
const HEAD = lid => [
  part(HAIR, 'white', 0, { ink: [[0, 35]], sh: HAIR_SH, lines: HAIR_LINES.map(l => [l, 3.6]) }),
  moved(story.parts[10]), moved(story.parts[11]),
  part(SKULL, 'white', 0, { ink: [[0, 19]], sh: [[[236, 1144], [290, 1146], [350, 1151], [400, 1158], [440, 1166], [474, 1178], [496, 1198], [456, 1190], [400, 1178], [350, 1172], [296, 1168], [232, 1170]],
    [[526, 1220], [498, 1206], [503, 1240], [498, 1278], [484, 1304], [452, 1316], [456, 1352], [532, 1352]]] }),
  ...eye(lid),
  part(STRIPE, 'pink', 0, { w: 0.7 }),
  lashes(lid),
  part(MUZZLE, 'white', 0, { w: 0.92, sh: [[[196, 1280], [212, 1291], [230, 1300.5], [254, 1309.5], [288, 1318], [328, 1324.5], [370, 1324], [404, 1318], [430, 1312], [440, 1336], [400, 1346], [320, 1352], [230, 1336], [176, 1300]]] }),
  (g, t) => { t.dot(189, 1266, 11.4, 9.4, t.ink, -0.12); t.dot(185.4, 1262.2, 3.8, 2.1, '#fff', -0.3);       // nose
    t.pen([[246, 1298.5], [262, 1301.4], [280, 1304.6]], 4.6); },                                                                       // mouth: closed, quiet
  (g, t) => { g.translate(EAR, 0); story.parts[30](g, t); },
];

// ---------------------------------------------------------------- body
const PELVIS = [[-42, -64, 1], [-51, -38], [-55, -8], [-44, 20], [-17, 36], [14, 34], [43, 14], [54, -14], [50, -42], [37, -66, 1], [-2, -58]];
// the white body from the hips to the neck; on it the small metal top: a cup plate with a scooped neckline, a slim band round to the back and a slim strap over the shoulder
const TORSO = [[-43, -48], [-35, -92], [-44, -126], [-60, -146], [-60, -166], [-53, -181], [-44, -194], [-34, -208], [-26, -222, 1], [15, -223, 1], [31, -209], [44, -186], [44, -150], [29, -96], [37, -48]];
const CUP = [[-20, -185, 1], [-32, -181], [-44, -180], [-53, -182, 1], [-62, -173.5], [-69.5, -163], [-72.5, -151], [-70, -139], [-62.5, -129], [-51, -122.5], [-36, -120.5], [-14, -125.5], [9, -140, 1], [5, -160], [-6, -175]], BAND = [[-8, -151, 1], [45, -160, 1], [46, -146, 1], [-8, -136, 1]], STRAP = [[-23, -182, 1], [-17, -178, 1], [10, -193], [26, -197, 1], [23, -203, 1], [4, -199]];
const head = lid => [{ parts: HEAD(lid), ox: 326, oy: 1326, k: 0.95, x: 0, y: 0 }];
export default {
  rig: { shoulder: [16, -205], shoulderFar: [-38, -204], ball: BALL, heel: 64, roll: 0.6, toeUp: 0.25, bob: 9, lift: 34, stride: 436, reach: 122,
    // machine-like: the arms are nearly still, move a short way all at once and rest at each end
    swing: [0.15, 0.13], swingAt: [0.02, 0.06], elbow: [0.32, 0.36], pump: 0.05, after: 0.03, follow: 0, hold: 0.8 },
  line: 5,
  body(J) {
    const T = q => [...J.up(q), ...(q[2] ? [1] : [])], M = pts => pts.map(T), p = J.p, nearArm = J.nearArm, farArm = J.farArm;
    return [{ parts: [
      ...arm(J, farArm, false), ...pad(farArm.shoulder, false),
      ...leg(J, J.far, false, mod(p + 0.5)),
      tail(J, T),
      mk(cap([T([-5, -204]), T([-14, -258])], 54, 48), W, 8, { sh: [M([[-50, -270], [30, -270], [30, -246], [4, -237], [-22, -234], [-50, -240]])] }),
      mk(M(TORSO), W, 9, { ink: [[0, 8], [9, 14]], sh: [M([[-50, -136], [48, -148], [46, -128], [10, -119], [-20, -118], [-46, -122]])] }),
      mk(M(PELVIS), TEAL, 10, { lines: [[M([[-45, -50], [-4, -44], [43, -52]]), 3]] }),
      mk(M(BAND), TEAL, 5), mk(M(STRAP), TEAL, 0, { w: 0.8 }),
      mk(M(CUP), TEAL, 9, { lines: [[M([[-67.5, -141], [-60, -132.5], [-49, -127.5], [-35, -126], [-14, -131], [5, -144.5]]), 2.8]], hi: [[M([[-54, -173], [-62, -164], [-66.5, -151], [-59, -152], [-52, -162]]), HI]] }), bolt(T([-8, -166]), 4.2),
      ...leg(J, J.near, true, mod(p)),
      ...arm(J, nearArm, true), ...pad(nearArm.shoulder, true),
    ] }];
  },
  back: null,
  head: head(0), half: head(1), shut: head(2),
};
