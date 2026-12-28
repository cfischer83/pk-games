// Flash's robot arm thrust up at us: the arm from Cory's close-up, growing towards us as it rises, with the hand shut in a fist.
// His right hand, palm side to us and square on the end of the arm: four fingers folded down, thumb closed across them from our right.
import { place } from './kit.js';
import { robotArm } from './robot_arm.js';
const A = [93, 200], B = [575, 143], LEN = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / LEN, uy = (B[1] - A[1]) / LEN;
const K0 = 0.82, K1 = 1.9, FROM = [136, 1026], DIR = -1.0;                         // size at the shoulder and at the wrist, where it starts (below the picture), which way it points
const m = ([x, y]) => { const s = (x - A[0]) * ux + (y - A[1]) * uy, v = -(x - A[0]) * uy + (y - A[1]) * ux, k = K0 + (K1 - K0) * s / LEN, l = K0 * s + (K1 - K0) * s * s / LEN / 2; return [FROM[0] + Math.cos(DIR) * l - Math.sin(DIR) * v * k, FROM[1] + Math.sin(DIR) * l + Math.cos(DIR) * v * k]; };
// the hand is drawn upright (x across, the wrist collar at y = 0 to 30, knuckles up at y = -220) and then set on the end of the arm, in front of it
const wrist = m([549, 121]), f = pts => place(pts.map(p => [p[0] - 13, ...p.slice(1)]), wrist[0], wrist[1], Math.PI / 2 + DIR, 1.4), W = ['#eef2f9', '#bcc7dc'];
const part = (p, d, more = {}) => ({ p: f(p), f: W[0], s: W[1], d, ...more }), pen = (pts, w = 5.4, e = [1, 1]) => [f(pts), w, e];
// a small round bolt on the hand, like the one on the forearm
const bolt = (x, y, r) => (g, t) => { const [[a, b]] = f([[x, y]]), R = r * 1.4; t.dot(a, b, R + 4, R + 4, t.ink); t.dot(a, b, R, R, W[1]); t.dot(a - R * 0.12, b - R * 0.16, R * 0.72, R * 0.72, W[0]); t.dot(a - R * 0.3, b - R * 0.34, R * 0.26, R * 0.2, '#ffffff'); };
export default { view: [0, 0, 1100, 860], K: 2, line: 8, light: [-0.55, -0.83], parts: [
  ...robotArm(m, { size: 1.5, line: 5.6 }),
  // the palm: one taper from the little finger into the wrist, in shadow where the fingertips and the thumb press into it
  part([[-56, 14, 1], [-57, 4], [-61, -9], [-74, -28], [-90, -50], [-103, -73], [-111, -91], [-115, -102, 1], [112, -96, 1], [112, -60], [92, -10], [84, 14, 1]], 0, { ink: [[0, 7]],
    sh: [f([[-120, -100], [-105, -66], [-84, -61], [-40, -59], [-10, -53], [22, -50], [50, -52], [80, -50], [90, -60], [90, -100]])],
    hi: [[f([[-81, -57, 1], [-75, -44], [-66, -29], [-56, -15, 1], [-59, -28], [-67, -42]]), '#ffffff']] }),
  // the four fingers as one mass, little finger on our left: squared knuckles on top, tips turned in against the palm
  part([[40, -98, 1], [0, -97], [-4, -91], [-10, -84], [-30, -79], [-48, -83], [-58, -91], [-66, -85], [-84, -81], [-100, -83], [-108, -88], [-116, -104], [-118, -132], [-119, -168], [-117, -186], [-109, -196], [-97, -200], [-80, -200], [-69, -196], [-63, -188], [-60, -180],
    [-58, -205], [-51, -215], [-38, -219], [-20, -219], [-8, -214], [-2, -205], [-1, -197], [1, -212], [8, -222], [21, -226], [40, -226], [52, -221], [58, -211], [60, -202],
    [63, -206], [70, -212], [82, -214], [98, -212], [110, -205], [116, -192], [119, -168], [118, -130], [115, -110], [100, -102]], 9, {
    sh: [f([[-120, -100], [-88, -92], [-60, -99], [-59, -98], [-30, -90], [-1, -97], [10, -70], [-124, -70]])],
    hi: [[-112, -192], [-54, -212], [6, -218], [66, -204]].map(([x, y]) => [f([[x + 5, y + 30], [x + 9, y + 13], [x + 22, y + 5], [x + 16, y + 17], [x + 10, y + 40]]), '#ffffff']),
    lines: [pen([[-60, -178], [-60, -140], [-58, -91]], 5.4, [0, 0]), pen([[-1, -195], [-1, -150], [-3, -92]], 5.4, [0, 0]), pen([[60, -199], [60, -160], [59, -120]], 5.4, [0, 0]),
      pen([[-117, -125], [-88, -117], [-63, -121]], 5, [0, 1]), pen([[-57, -120], [-30, -113], [-8, -117]], 5, [0, 1])] }),
  // the thumb, a little thicker than a finger: its mound grows out of the wrist (with the bolt it turns on), the first joint at the edge of the fist, then the two segments bending in across the first and middle fingers
  part([[84, 14, 1], [89, -1], [101, -11], [115, -23], [128, -36], [138, -49], [143, -59], [142, -72], [139, -88], [137, -106], [136, -120], [130, -132], [119, -140], [104, -143], [88, -142], [64, -138.5], [40, -134], [20, -129], [8, -125], [-3, -118.5], [-9, -109], [-11, -96], [-8, -83], [0, -74], [14, -69], [32, -68], [52, -71], [66, -75], [76, -80, 1],
    [79, -58], [74, -38], [62, -17], [50, 0], [44, 14, 1]], 15, { ink: [[0, 33]],
    hi: [[f([[98, -134], [82, -136], [54, -131], [72, -128], [92, -124]]), '#ffffff'], [f([[116, -17], [127, -28], [134, -42], [128, -36], [118, -24]]), '#ffffff']],
    lines: [pen([[76, -80], [85, -93], [92, -108]], 5, [0, 1]), pen([[79, -57], [98, -61], [120, -62]], 5, [0, 1]), pen([[9, -118], [3, -104], [4, -90]], 3.6)] }),
  bolt(94, -30, 9),
  // the wrist: a rounded steel ring over the end of the forearm, like the ribs of the upper arm; the palm and the thumb's mound both run down into it
  { p: f([[-62, -8], [-30, -1], [14, 2], [58, -1], [90, -8], [97, -1], [98, 11], [93, 23], [58, 29.5], [14, 31], [-30, 30.5], [-63, 27], [-69, 14], [-68, 0]]), f: '#d5dbe6', s: '#a4aec4', d: 10,
    hi: [[f([[-58, 3], [-40, 8], [-20, 11], [-22, 18], [-42, 16], [-60, 11]]), '#ffffff']] },
] };
