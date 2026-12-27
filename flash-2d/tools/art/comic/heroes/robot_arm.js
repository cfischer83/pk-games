// Flash's robot arm, traced from Cory's close-up of it (752 x 306): ball shoulder with a stepped seam, ribbed upper arm, and
// a tapered forearm with two stepped seams and a round bolt. Each drawing of Flash passes its own way of placing the points.
import { C } from './palette.js';
const ball = [[92, 133], [122, 139], [146, 160], [156, 192], [150, 226], [128, 254], [96, 269], [62, 264], [38, 240], [29, 206], [37, 170], [60, 143]];
const upper = [[136, 160, 1], [200, 153], [262, 144], [345, 140, 1], [345, 194, 1], [275, 209], [215, 216], [146, 226, 1], [139, 192]];
const forearm = [[327, 168], [331, 142], [348, 119], [378, 101], [420, 87], [470, 75], [520, 66, 1], [545, 70], [558, 86], [566, 112], [575, 143, 1], [562, 166], [524, 189], [476, 205], [424, 212], [378, 207], [345, 193]];
const ribs = [180, 214, 248, 282].map(x => { const k = (x - 146) / 190, top = 159 - 22 * k, low = 225 - 17 * k; return [[x + 8, top - 8], [x - 5, (top + low) / 2 - 8], [x - 2, (top + low) / 2 + 10], [x + 18, low + 8]]; });
const seams = [[[428, 80], [414, 110], [419, 139, 1], [384, 144], [330, 160]], [[334, 176], [386, 166], [408, 190, 1], [440, 180, 1], [457, 214]]];
const M = m => pts => pts.map(p => p[2] ? [...m(p), 1] : m(p));
const inside = (ls, w) => (g, t) => ls.forEach(l => t.pen(l, w, undefined, [0, 0]));      // drawn within the part, so they stop at its edge
/** m places one point of the close-up. size: how many of the drawing's pixels one pixel of the close-up covers, near the forearm. */
export function robotArm(m, { size = 1, shoulder = true, thin = 1, line = 3, steel = C.steel } = {}) {
  const q = M(m), part = (p, d, more) => ({ p: q(p), f: steel[0], s: steel[1], d: d * size, ...more }), at = m([507, 130]), r = 14 * size;
  const slim = pts => pts.map(([x, y, c]) => { const mid = 188 - 18 * (x - 146) / 194, v = mid + (y - mid) * thin; return c ? [x, v, 1] : [x, v]; });
  return [part(slim(upper), 13, { in: inside(ribs.map(l => q(slim(l))), line) }), ...(shoulder ? [part(ball, 24, { hi: [[q([[52, 166], [66, 152], [86, 146], [74, 164], [58, 184]]), '#ffffff']], in: inside([q([[88, 128], [70, 160], [70, 196, 1], [101, 199, 1], [108, 232], [132, 262]])], line) })] : []),
    part(forearm, 26, { hi: [[q([[440, 92], [478, 82], [520, 76], [530, 84], [488, 94], [452, 104]]), '#ffffff']], in: inside(seams.map(q), line) }),
    (g, t) => { t.dot(at[0], at[1], r + line * 0.9, r + line * 0.9, t.ink); t.dot(at[0], at[1], r, r, steel[1]); t.dot(at[0] - r * 0.12, at[1] - r * 0.16, r * 0.72, r * 0.72, steel[0]); t.dot(at[0] - r * 0.3, at[1] - r * 0.34, r * 0.26, r * 0.2, '#ffffff'); }];
}
