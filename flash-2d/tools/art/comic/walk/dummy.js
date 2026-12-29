// A plain figure that shows how a hero is put together on the walk; also the pattern to copy.
import { C } from '../heroes/palette.js';
import { cap, shoe, place, on, sway, follow } from './rig.js';
const G = C.grey, W = C.white, mk = (p, c, d = 0, more = {}) => ({ p, f: c[0], s: c[1], d, ...more }), COL = { shoe: C.blue, flash: C.red, sock: C.white };
const leg = (J, l, near) => [mk(cap([l.hip, l.knee, [l.ankle[0], l.ankle[1] - 20]], [66, 50, 40]), near ? G : [G[1], '#767c8e'], near ? 7 : 0), ...shoe(J, l, COL, { near })];
const hand = (a, near) => [mk(place([[-26, 0], [-34, 26], [-28, 54], [-4, 64], [22, 52], [30, 26], [24, 2]], a.wrist[0], a.wrist[1], a.lower), W, near ? 7 : 5)];
const arm = (a, near) => [mk(cap([a.shoulder, a.elbow, a.wrist], [44, 36, 32]), near ? G : [G[1], '#767c8e'], near ? 6 : 0), ...hand(a, near)];
export default {
  rig: {},                                                                // overrides of DEFAULT in rig.js
  line: 5,                                                                // ink weight in these units (Flash 1000 high)
  /** Everything below the head, back to front, redrawn at every moment of the walk. A list of { parts } in world units. */
  body(J) { const T = q => [...J.up(q), ...(q[2] ? [1] : [])]; const spine = [[40, -60], [130, -50], [210, -110], [250, -200], [240, -290]].map(T); return [{ parts: [...arm(J.farArm, false), ...leg(J, J.far, false), mk(cap(sway(spine, J.p, 26, 0.3, 2), [30, 80, 90, 70, 6]), G, 10), mk([[-60, -230], [-10, -250], [44, -230], [62, -150], [52, -60], [44, 10], [0, 34], [-44, 10], [-56, -80], [-70, -160]].map(T), G, 9), ...leg(J, J.near, true), ...arm(J.nearArm, true)] }]; },
  /** Hair or ears seen BEHIND the body, and the head in front of it: drawn once, round the point J.head, and moved as one piece. */
  back: null,
  head: [{ parts: [mk([[-170, -150], [-120, -300], [40, -340], [170, -240], [180, -90], [100, 10], [-60, 20], [-200, -40]], W, 14), { p: [[-190, -70], [-150, -90], [-150, -50]], f: '#15121d' }] }],
};
void on; void follow;
