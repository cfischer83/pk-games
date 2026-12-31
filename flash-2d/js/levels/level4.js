// Level 4: The Way Out. Fifty years earlier, the same cavern the other way round: from the keeper's hall at the bottom back up to
// daylight. The keeper lets Flash pass, nobody else is here, and time has not yet worn the place into the shape he knows. Half way up
// steam starts to rise from below: from there he has to be quick. Outside, Bannet is green and Cosmic City stands.
//   the keeper's hall (left) > the last lake (left, by raft) > the crystal slope (up, left) > the well (up) > the needles (right) >
//   the fallen pillars (right) > the chimney (up) > the half way passage (left) >
//   STEAM: first shaft (up) > gallery (left) > second shaft (up) > gallery (left) > last shaft (up) > the mouth (left) > daylight
// Units are pixels, y grows downward. A jump clears about 90, a double jump about 155, a homing dash straight up more.
// The rules for going up: there is always a next step within one jump (75 to 80), thin ledges can be jumped through from below, whoever
// falls lands on clear ground (no poison, spikes or vents where he cannot see them) and can start again, and in a shaft the picture shows more of what is above. The level is written the way it is walked.
import { HALL, caveTools } from './cave.js';

const W = 440;             // how wide a shaft is
const X1 = 8540, Y1 = 3000;  // the right wall and the floor of the keeper's hall
const MOUTH = 1760;        // where the cave ends and the coast begins

function build(L) {
  const C = caveTools(L), { road, pool, lowpool, stal, jet, sidejet, on, mark, bolt, ledge, shelf, left } = C; C.deep = 'deck2';
  /** Something to stand on that hangs in a shaft; o.ax, o.ay: how far it swings. */
  const step = (x, y, o = {}) => L.put('platform', x, y, o), up = (x, y) => mark('arrow_up', x, y - 62);
  /** The space of a shaft, with a place to show more of what is above. */
  const shaft = (x, y0, y1, w = W) => { L.room(x, y1 - 190, x + w, y0); L.room(x + 70, y1 - 260, x + w - 90, y1 - 190); L.above(x - 30, y1 - 190, x + w + 30, y0 + 30); };
  let x, y, r;

  // ------------------------------------------------------------------ the keeper's hall: the portal is behind him, the keeper in his way
  x = X1 - 1320; y = Y1; L.run(x, y, { fill: 'mass', style: 'deck2' }).flat(1320); L.room(x, y - 250, x + 160, y); L.room(x + 160, y - 420, x + 860, y); L.room(x + 260, y - 480, x + 700, y - 420); L.room(x + 860, y - 330, X1, y);
  L.hall = { x0: x + 60, x1: X1 }; L.put('start', X1 - 120, y, { face: -1 }); L.put('guide', x + 480, y); L.via([X1 - 120, y - 25], [x, y - 25]);
  r = left(x, y, [[320, 0]], HALL + 40); on('beacon', x - 150, y, { id: 'a0', over: 220 }); bolt(x - 220, y); x = r.x;

  // ------------------------------------------------------------------ the last lake: back across it, by raft or from crystal to crystal
  { const a = x - 860; lowpool(a, y, 860, HALL + 50, 136, [[a + 200, 40], [a + 340, 32, 175], [a + 470, 40], [a + 620, 40]]); L.put('raft', x - 62, y - 2, { to: -736, v: 1.4 });
    for (const [dx, ph] of [[200, 0.5], [470, 0], [620, 0.5]]) jet(a + dx, y - 40, { dir: 'down', period: 250, blow: 44, phase: ph }); stal(a + 340, y - 40, { lead: 60, big: true });
    for (const [i, dy] of [-72, -82, -72, -80, -70].entries()) L.put('crystal', a + 720 - i * 142, y + dy); x = a; L.via([x, y - 25]); }

  // ------------------------------------------------------------------ the crystal slope: up and to the left
  r = left(x, y, [[130, 0], [440, 150], [80, 0]], HALL + 30); on('beacon', x - 70, y, { id: 'b0', over: 220 }); jet(x - 610, y - 150, { period: 210 }); stal(x - 330, y - 70, { lead: 26 }); bolt(x - 590, y - 150); L.via([r.x, r.y - 25]); x = r.x; y = r.y;
  pool(x - 110, y, 110, HALL + 40); L.put('crystal', x - 55, y - 84); x -= 110;
  r = left(x, y, [[90, 0], [420, 140], [90, 0]], HALL + 30); stal(x - 260, y - 50, { lead: 28 }); jet(x - 60, y, { period: 220 }); on('spikes', x - 540, y - 140); L.via([r.x, r.y - 25]); x = r.x; y = r.y;
  pool(x - 110, y, 110, HALL + 40); L.put('crystal', x - 55, y - 84); x -= 110;
  r = left(x, y, [[90, 0], [360, 110], [110, 0]], HALL + 30); stal(x - 200, y - 40, { lead: 24, big: true, wait: 40 }); stal(x - 400, y - 100, { lead: 30 }); bolt(x - 500, y - 110); L.via([r.x, r.y - 25]); x = r.x; y = r.y;

  // ------------------------------------------------------------------ the well: up, from wall to wall
  C.deep = 'deck'; { const a = x - 420, b = y, t = y - 580; shaft(a, b, t, 420); on('beacon', a + 360, b, { id: 'c0', over: 200 }); up(a + 250, b);
    shelf(a + 150, b - 76, 130); ledge(a, b - 152, 150, 34); bolt(a + 26, b - 152); shelf(a + 196, b - 228, 110); ledge(a + 290, b - 304, 130, 34); step(a + 190, b - 376, { ax: 62, period: 260 });
    ledge(a, b - 446, 140, 34); jet(a + 112, b - 410, { dir: 'down', period: 230 }); shelf(a + 176, b - 516, 120); stal(a + 236, t - 60, { lead: 20, big: true, wait: 44 });
    L.via([a + 300, b - 25], [a + 215, b - 100], [a + 80, b - 176], [a + 250, b - 252], [a + 340, b - 328], [a + 190, b - 400], [a + 80, b - 470], [a + 236, b - 540], [a + 420, t - 25]); x = a + 420; y = t; }

  // ------------------------------------------------------------------ the needles: a low passage full of loose rock, to the right
  r = road(x, y, q => q.flat(130).to(180, -30).flat(150).to(160, 30).flat(120).to(180, -40).flat(100), 146, { vary: 18, step: 120 }); on('beacon', x + 70, y, { id: 'd0', over: 140 }); mark('arrow', x + 118, y - 52);
  for (const [dx, o] of [[210, { lead: 34 }], [330, {}], [420, { lead: 40 }], [590, { lead: 16 }], [700, { lead: 36 }], [790, {}], [880, { lead: 40 }]]) stal(x + dx, y - 20, o); on('spikes', x + 384, y - 30, { n: 1 }); jet(x + 672, y - 4, { period: 190 }); bolt(x + 960, y - 40); L.via([x, y - 25], [r.x, r.y - 25]); x = r.x; y = r.y;

  // ------------------------------------------------------------------ the pillars: they come down as he gets there, and then he can cross
  pool(x, y, 580, HALL + 66); for (let i = 0; i < 3; i++) L.put('pillar', x + 98 + i * 162, y - 90, { roof: true, rest: y - 4 - (i % 2) * 10, near: 185 }); for (const dx of [180, 342, 500]) L.put('crystal', x + dx, y - 92); x += 580;
  // the long gallery: a rolling floor, then stones over a lake that give way under him
  r = road(x, y, q => q.flat(170).to(260, 60).waves(520, 2, 44).to(290, -60).flat(120), HALL + 16); on('beacon', x + 90, y, { id: 'd1', over: 220 }); stal(x + 330, y + 20, { lead: 28 }); jet(x + 560, y + 30, { period: 220 }); stal(x + 760, y + 40, { lead: 24, big: true, wait: 40 }); stal(x + 1010, y + 10, { lead: 30 }); bolt(x + 690, y + 30); on('spikes', x + 1200, y); L.via([x, y - 25], [x + 430, y + 35], [x + 950, y + 35], [r.x, r.y - 25]); x = r.x; y = r.y;
  pool(x, y, 560, HALL + 60); for (let i = 0; i < 4; i++) L.put('crumble', x + 86 + i * 130, y - 2 - (i % 2) * 8); for (const [i, dy] of [-78, -92, -80].entries()) L.put('crystal', x + 150 + i * 130, y + dy); x += 560;
  r = road(x, y, q => q.flat(230), HALL + 40); L.via([r.x, y - 25]); x = r.x;

  // ------------------------------------------------------------------ the chimney: up
  { const a = x, b = y, t = y - 480; shaft(a, b, t); L.room(a + W, b - 190, a + W + 40, b - 60); on('beacon', a + 60, b, { id: 'e0', over: 220 }); up(a + 150, b); on('spring', a + 236, b, { power: 9.4 });
    shelf(a + 180, b - 76, 90); ledge(a + 290, b - 150, 150, 36); bolt(a + 400, b - 150); step(a + 170, b - 214, { ay: 34, period: 250 }); ledge(a, b - 290, 140, 34); jet(a + 108, b - 254, { dir: 'down', period: 220 });
    shelf(a + 176, b - 344, 96); ledge(a + 310, b - 396, 130, 34); stal(a + 270, t - 60, { lead: 20, big: true, wait: 44 }); step(a + 170, b - 424, { ax: 60, period: 240 }); L.put('crystal', a + 250, b - 250);
    L.via([a + 230, b - 100], [a + 340, b - 174], [a + 170, b - 240], [a + 80, b - 314], [a + 224, b - 368], [a + 350, b - 420], [a + 170, b - 450], [a, t - 25]); x = a; y = t; }

  // ------------------------------------------------------------------ half way: a passage to the left, still quiet. At its end it starts to rumble
  r = left(x, y, [[330, 0]]); jet(x - 130, y, { period: 210 }); stal(x - 250, y, { lead: 26 }); x = r.x; pool(x - 100, y, 100); x -= 100;
  r = left(x, y, [[130, 0], [160, 40], [90, 0], [150, -40], [70, 0]]); on('beacon', x - 70, y, { id: 'e1', over: 200 }); stal(x - 220, y - 30, { lead: 26 }); on('spikes', x - 335, y - 40); stal(x - 470, y - 20, { lead: 28 }); x = r.x;
  lowpool(x - 320, y, 320, HALL, 134, [[x - 160, 40]]); L.put('crumble', x - 98, y - 4); L.put('crumble', x - 222, y - 4); jet(x - 160, y - 20, { dir: 'down', period: 260, blow: 44 }); x -= 320;
  r = left(x, y, [[480, 0]]); jet(x - 150, y, { period: 210 }); jet(x - 246, y, { period: 210, phase: 0.86 }); stal(x - 370, y, { lead: 24, big: true, wait: 40 }); bolt(x - 430, y); x = r.x; pool(x - 110, y, 110); L.put('crystal', x - 55, y - 84); x -= 110;
  r = left(x, y, [[680, 0]]); stal(x - 150, y, { lead: 28 }); on('beacon', x - 420, y, { id: 'f0', over: 200 }); bolt(x - 520, y); const half = { x: x - 560, y }; x = r.x; L.via([x, y - 25]);
  const S0 = y;      // steam comes up from here

  // ------------------------------------------------------------------ first shaft: up, and quickly
  { const a = x - W, b = y, t = y - 490; shaft(a, b, t); up(a + 330, b); shelf(a + 236, b - 78, 130); shelf(a + 70, b - 154, 130); step(a + 262, b - 226, {}); ledge(a + 320, b - 300, 120, 30); shelf(a + 150, b - 352, 110); L.put('crumble', a + 292, b - 408); ledge(a, b - 418, 118, 30);
    jet(a + 372, b - 268, { dir: 'down', period: 230 }); L.put('crystal', a + 170, b - 262); on('beacon', a - 90, t, { id: 'g0', over: 220 });
    L.via([a + 300, b - 102], [a + 140, b - 178], [a + 262, b - 252], [a + 370, b - 324], [a + 205, b - 376], [a + 80, b - 442], [a, t - 25]); x = a; y = t; }

  // ------------------------------------------------------------------ the gallery: a rising road to the left
  r = left(x, y, [[190, 0], [230, 64], [60, 0]], HALL + 10); stal(x - 250, y - 20, { lead: 26 }); x = r.x; y = r.y; pool(x - 90, y, 90, HALL + 10); x -= 90;
  r = left(x, y, [[60, 0], [220, 46], [50, 0]], HALL + 10); stal(x - 150, y - 30, { lead: 28 }); L.put('crystal', x + 45, y - 80); L.via([r.x, r.y - 25]); x = r.x; y = r.y;

  // ------------------------------------------------------------------ second shaft
  { const a = x - W, b = y, t = y - 480; shaft(a, b, t); up(a + 350, b); on('spring', a + 70, b, { power: 9.2 }); shelf(a + 210, b - 76, 120); shelf(a + 20, b - 150, 130); step(a + 224, b - 218, { ax: 50, period: 230 }); ledge(a + 316, b - 290, 124, 30); jet(a + 366, b - 258, { dir: 'down', period: 230 });
    L.put('crumble', a + 226, b - 352); ledge(a, b - 404, 130, 30); bolt(a + 60, b - 404); on('beacon', a - 90, t, { id: 'h0', over: 220 });
    L.via([a + 270, b - 100], [a + 85, b - 174], [a + 224, b - 244], [a + 366, b - 314], [a + 226, b - 378], [a + 80, b - 428], [a, t - 25]); x = a; y = t; }
  r = left(x, y, [[170, 0], [230, 72], [130, 0]], HALL + 10); stal(x - 260, y - 30, { lead: 28 }); L.via([r.x, r.y - 25]); x = r.x; y = r.y;

  // ------------------------------------------------------------------ the last shaft: daylight at the top
  { const a = x - W, b = y, t = 0; shaft(a, b, t); up(a + 350, b); shelf(a + 220, b - 76, 130); ledge(a, b - 150, 140, 30); on('spring', a + 44, b - 150, { power: 10.6, vx: 0.5 }); shelf(a + 196, b - 222, 120); step(a + 90, b - 280, { ax: 44, period: 230 });
    L.via([a + 280, b - 100], [a + 90, b - 174], [a + 250, b - 246], [a + 90, b - 306], [a, t - 25]); x = a; y = t; }
  r = left(x, y, [[x - MOUTH, 0]], 138, { vary: 14, step: 120 }); on('beacon', x - 70, y, { id: 'i0', over: 130 }); L.via([MOUTH, y - 25]);
  L.chaseFrom({ dir: 'up', kind: 'steam', y0: S0 + 250, y1: 12, speed: 0.78, pause: 80, say: 'Steam! Get to the top!', begins: p => p.x < half.x && p.y < S0 + 40 && p.y > S0 - 300, begun: at => at.y < S0 - 60 || at.x < half.x + 60 && at.y < S0 + 40, out: p => p.x < MOUTH - 6 });

  // ------------------------------------------------------------------ outside: the coast where level 2 ended, fifty years younger
  L.room(0, -1000, MOUTH, 170); L.run(0, 96, { fill: 'mass', style: 'deck4' }).flat(760).to(300, -52).flat(180).to(260, -44).flat(MOUTH - 1500); L.above(0, -900, MOUTH - 40, 190, 164, 0.94);
  L.put('home', 1010, 96, { stand: 560, door: MOUTH - 40 }); L.via([1500, -25], [1240, 18], [760, 70], [560, 70]); L.mouth = MOUTH; L.width = X1; L.strata = [{ x0: -4000, x1: MOUTH - 6, y0: -4000, y1: 1400, kind: 2 }];
  // green creeps in at the mouth
  for (const [dx, n, flip] of [[14, 'g.vine_hang'], [46, 'g.moss_hang', true], [84, 'g.vine_hang', true], [152, 'g.moss_hang']]) L.put('prop', MOUTH + dx, 0, { n, flip, hang: true, roof: true });
  L.zone('steam', MOUTH, half.x, 'steam');
}

export default {
  id: 'the-way-out', number: 4, name: 'The Way Out', theme: 'ascent', cast: ['zean', 'foxina', 'keenara'], music: 'level4', chaseMusic: 'steam', homeMusic: 'story_peace', par: 6, build,
  hints: [[7860, 8540, () => 'You are fifty years in the past. Find the way out', 2700, 3100], [4020, 4460, () => 'Thin ledges: jump up through them', 2300, 2640]],
};
