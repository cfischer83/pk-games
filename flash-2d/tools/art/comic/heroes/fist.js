// Flash's robot arm thrust up at us: the arm from Cory's close-up, growing towards us as it rises, with the hand shut in a fist.
// His right hand, palm side to us and square on the end of the arm: four fingers folded down, thumb closed across them from our right.
import { cap, place } from './kit.js';
import { robotArm } from './robot_arm.js';
const A = [93, 200], B = [575, 143], LEN = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / LEN, uy = (B[1] - A[1]) / LEN;
const K0 = 0.82, K1 = 1.9, FROM = [136, 1026], DIR = -1.0;                         // size at the shoulder and at the wrist, where it starts (below the picture), which way it points
const m = ([x, y]) => { const s = (x - A[0]) * ux + (y - A[1]) * uy, v = -(x - A[0]) * uy + (y - A[1]) * ux, k = K0 + (K1 - K0) * s / LEN, l = K0 * s + (K1 - K0) * s * s / LEN / 2; return [FROM[0] + Math.cos(DIR) * l - Math.sin(DIR) * v * k, FROM[1] + Math.sin(DIR) * l + Math.cos(DIR) * v * k]; };
const wrist = m([549, 121]), f = pts => place(pts.map(p => [p[0] - 13, ...p.slice(1)]), wrist[0], wrist[1], Math.PI / 2 + DIR, 1.4), W = ['#eef2f9', '#bcc7dc'];
const part = (p, d, more = {}) => ({ p: f(p), f: W[0], s: W[1], d, ...more }), pen = (pts, w = 5.4, e = [1, 1]) => [f(pts), w, e];
// [left, right, knuckle, tip]: little finger on our left, first finger on our right; they sit side by side without gaps
const finger = ([a, b, top, tip]) => { const w = b - a, c = (a + b) / 2; return part([[a, tip - 26], [a, (top + tip) / 2], [a + 1, top + 24], [a + w * 0.18, top + 6], [c, top], [b - w * 0.18, top + 6], [b - 1, top + 24], [b, (top + tip) / 2], [b, tip - 26], [b - w * 0.2, tip - 5], [c, tip], [a + w * 0.2, tip - 5]], 10, { hi: [[f([[a + w * 0.2, top + 34], [a + w * 0.3, top + 17], [c, top + 12], [c - w * 0.06, top + 26], [a + w * 0.3, top + 52]]), '#ffffff']], lines: [pen([[a + 5, top + 63], [c, top + 70], [b - 5, top + 63]], 5.4)] }); };
export default { view: [0, 0, 1100, 860], K: 2, line: 8, light: [-0.55, -0.83], parts: [
  // the heel of the hand, the folded fingers, then the thumb from its base by the wrist round to the front
  part([[-60, 46, 1], [-64, 12], [-84, -16], [-106, -46], [-117, -86], [-114, -130, 1], [112, -130, 1], [112, -60], [80, 0], [62, 46, 1]], 0, { ink: [[0, 5]], sh: [f([[-120, -96], [-60, -74], [0, -68], [60, -60], [50, -34], [10, -46], [-50, -52], [-96, -62]])] }),
  ...[[-116, -61, -196, -86], [-61, -1, -217, -80], [-1, 60, -222, -80], [60, 117, -207, -86]].map(finger),
  part([[62, 46, 1], [70, 16], [92, -8], [116, -38], [130, -74], [127, -106], [106, -126], [72, -134], [30, -134], [-12, -130], [-44, -118], [-54, -99], [-44, -81], [-16, -73], [16, -70], [38, -60], [42, -44], [32, -24], [14, -8]], 16, { ink: [[0, 18]], hi: [[f([[106, -100], [90, -117], [54, -122], [74, -109], [94, -92]]), '#ffffff']], lines: [pen([[74, -128], [64, -110], [68, -90]], 5.4)] }),
  ...robotArm(m, { size: 1.5, line: 5.6 }),
] };
