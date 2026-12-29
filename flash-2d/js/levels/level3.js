// Level 3: Temporal Cavern. Slower than the two before it: down, left, right and up through rock, over poison, past steam and
// under loose stalactites. Nobody lives here but the keeper at the bottom.
//   the mouth (right) > the shaft (down) > the green lake (left, by raft) > the well (down) > the long gallery (right) >
//   the needles (right) > the chimney (up) > the upper gallery (right) > the drop (down, left, down) > the slide (right) >
//   the last lake > the keeper's hall
// Units are pixels, y grows downward. A jump clears about 90, a double jump about 155. Loose stalactites are olive, the rest are rock.
// The rule for going down: shelves reach out from the walls by turns, so every drop ends on the clear strip beside the wall. What can
// hurt him stands farther along the shelf, where he sees it coming. tools/fair.mjs steps off every edge and checks this.

const WAVE = 0.86;     // the second of two jets stops a moment after the first: good timing takes him past both
const HALL = 176;      // usual height of a passage: the roof stays in the picture

function build(L) {
  /** A stretch of cave floor with a passage dug along it. */
  const road = (x, y, fn, h = HALL, o = {}) => { const r = L.run(x, y, { fill: 'mass', style: deep }); fn(r); L.tunnel(r, h, o); return r; };
  /** Poison in a hollow, w wide, level with a floor at y. */
  const pool = (x, y, w, h = HALL, d = 44) => { L.room(x, y - h, x + w, y + d); L.put('poison', x + w / 2, y + 8, { w, d }); };
  /** The same with a roof that comes down to `low` around some points: [x, half width] each, or [x, half width, how low]. */
  const lowpool = (x, y, w, h, low, spots) => { L.room(x, y - Math.min(110, low), x + w, y + 44); L.put('poison', x + w / 2, y + 8, { w, d: 44 }); let a = x; for (const [c, r, l = low] of spots) { if (c - r > a) L.room(a, y - h, c - r, y); L.room(c - r, y - l, c + r, y); a = c + r; } if (a < x + w) L.room(a, y - h, x + w, y); };
  const stal = (x, y, o = {}) => L.put('stal', x, y - 60, { roof: true, ...o });
  /** Steam out of the floor, or down from the roof. */
  const jet = (x, y, o = {}) => L.put('steam', x, y - 40, o.dir === 'down' ? { roof: true, ...o } : { floor: true, ...o });
  const on = (type, x, y, o = {}) => L.put(type, x, y - 30, { floor: true, ...o });
  const mark = (n, x, y, flip = false) => L.put('prop', x, y, { n: 'c.' + n, flip });
  const bolt = (x, y) => L.put('bolt', x, y - 30);
  const ledge = (x, y, w, h = 40) => L.slab(x, y, w, h, { style: deep });
  let deep = 'deck', r;

  // ------------------------------------------------------------------ the mouth: daylight, one thing at a time
  r = road(0, 0, q => q.flat(90).put('start').flat(470));
  pool(560, 0, 74); bolt(420, 0);
  road(634, 0, q => q.flat(230).to(150, -34).flat(150).to(150, 34).flat(170)); stal(880, 0, { lead: 18 }); stal(1120, 0, { lead: 26 }); jet(1330, 0, { period: 200 });
  pool(1484, 0, 110);
  road(1594, 0, q => q.flat(330)); bolt(1716, 0); stal(1786, 0); on('spikes', 1852, 0, { n: 1 });
  L.zone('the mouth', 0, 1924, 'careful'); L.via([90, -20], [1924, -20]);

  // a step down to the first lake
  L.below(1754, -200, 1984, 30, 92, 0.94); road(1924, 92, q => q.flat(170), HALL + 60); pool(2094, 92, 340);
  L.put('crumble', 2160, 88); L.put('crumble', 2264, 78); L.put('crumble', 2368, 88); stal(2264, 60, { lead: 10, wait: 40 });
  road(2434, 92, q => q.flat(330)); on('beacon', 2530, 92, { id: 'a0', over: 200 }); bolt(2620, 92); mark('arrow_down', 2726, 40);
  L.via([1960, 60], [2764, 72]);

  // ------------------------------------------------------------------ the shaft: down
  const B = 2764, down = (x, y) => mark('arrow_down', x, y - 66); L.room(B, -110, B + 560, 1000); L.room(B + 60, -190, B + 420, -110);
  ledge(B, 236, 410); down(B + 470, 236);
  ledge(B + 130, 386, 430); jet(B + 368, 386, { period: 210 }); on('spikes', B + 306, 386); jet(B + 196, 386, { period: 210, phase: WAVE }); down(B + 72, 386);
  ledge(B, 536, 430); stal(B + 196, 536, { lead: 20 }); on('spikes', B + 276, 536); stal(B + 366, 536, { lead: 16 }); bolt(B + 400, 536); down(B + 490, 536);
  ledge(B + 130, 686, 430); jet(B + 360, 686, { period: 220 }); stal(B + 296, 686, { big: true, lead: 24, wait: 44 }); jet(B + 226, 686, { period: 220, phase: WAVE }); down(B + 72, 686);
  L.via([B + 90, 216], [B + 440, 216], [B + 490, 366], [B + 90, 366], [B + 60, 516], [B + 460, 516], [B + 490, 666], [B + 90, 666], [B + 60, 975]);
  L.below(B - 170, -200, B + 560, 940);
  // its floor: out to the left; something for the curious on the right
  on('beacon', B + 50, 1000, { id: 'b0', over: 240 }); mark('arrow', B + 116, 940, true); on('spikes', B + 330, 1000, { n: 2 }); jet(B + 440, 1000, { period: 210 }); bolt(B + 520, 1000);

  // ------------------------------------------------------------------ the green lake: left, by raft
  r = road(B - 210, 1000, q => q.flat(210), HALL + 20);
  lowpool(B - 1010, 1000, 800, HALL, 134, [[B - 780, 44], [B - 630, 44]]); L.put('raft', B - 272, 998, { to: -676 });
  for (const [dx, o] of [[-430, { lead: 30 }], [-560, { lead: 50, big: true }], [-690, { lead: 40 }], [-850, { lead: 50 }]]) stal(B + dx, 970, o);
  jet(B - 630, 970, { dir: 'down', period: 260, blow: 44 }); jet(B - 780, 970, { dir: 'down', period: 260, blow: 44, phase: 0.5 });
  road(B - 1430, 1000, q => q.flat(420)); on('beacon', B - 1090, 1000, { id: 'c0', over: 200 }); jet(B - 1160, 1000, { period: 170 }); bolt(B - 1330, 1000); stal(B - 1296, 1000, { lead: 34 });
  jet(B - 1392, 1000, { period: 210 }); pool(B - 1540, 1000, 110);
  road(B - 1900, 1000, q => q.flat(60).to(110, -46).flat(60).to(80, 46).flat(50)); stal(B - 1700, 960); stal(B - 1790, 950, { lead: 30 }); mark('arrow_down', B - 1870, 940);
  L.via([B - 100, 975], [B - 1900, 975]);

  // ------------------------------------------------------------------ the well: down again
  const D = B - 1900 - 420; L.room(D, 780, D + 420, 1640); L.room(D + 70, 700, D + 330, 780);
  ledge(D + 110, 1144, 310); down(D + 58, 1144);
  ledge(D, 1290, 310); stal(D + 134, 1290, { lead: 16 }); on('spikes', D + 192, 1290); stal(D + 256, 1290, { lead: 18 }); bolt(D + 292, 1290); down(D + 366, 1290);
  ledge(D + 110, 1436, 310); jet(D + 292, 1436, { period: 210 }); on('spikes', D + 244, 1436); jet(D + 156, 1436, { period: 210, phase: WAVE }); down(D + 58, 1436);
  L.below(D, 780, D + 590, 1580);
  on('beacon', D + 56, 1640, { id: 'd0', over: 200 }); mark('arrow', D + 130, 1580); pool(D + 262, 1640, 96, 150);
  L.via([D + 380, 1000], [D + 370, 1124], [D + 90, 1124], [D + 60, 1270], [D + 330, 1270], [D + 364, 1416], [D + 90, 1416], [D + 60, 1615]);

  // ------------------------------------------------------------------ the long gallery: a slide, then crystals over a lake
  const E = D + 420;
  r = road(E, 1640, q => q.flat(130).to(420, 150).waves(560, 2, 44).to(270, -76).flat(190).put('bolt', -150, 34), HALL + 14); stal(E + 1480, 1690, { lead: 24 });
  let x = r.x, y = r.y; pool(x, y, 104);
  road(x + 104, y, q => q.flat(210)); jet(x + 210, y, { period: 170 }); bolt(x + 262, y); x += 314;
  pool(x, y, 660, HALL + 66); for (const [i, dy] of [-74, -96, -82, -100].entries()) L.put('crystal', x + 126 + i * 136, y + dy);
  for (let i = 0; i < 5; i++) L.put('crumble', x + 82 + i * 124, y - 2);
  L.via([E + 60, 1615], [E + 560, 1760], [E + 1120, 1760], [E + 1400, y - 25], [x + 660, y - 25]);
  x += 660; r = road(x, y, q => q.flat(330)); on('beacon', x + 110, y, { id: 'e0', over: 220 }); bolt(x + 220, y);

  // ------------------------------------------------------------------ the needles: a low passage full of loose rock
  x = r.x; r = road(x, y, q => q.to(200, 30).flat(150).to(160, -30).flat(130).to(180, 26).flat(200), 146, { vary: 18, step: 120 });
  for (const [dx, o] of [[90, {}], [190, { lead: 34 }], [300, { lead: 14 }], [440, { lead: 44 }], [520, {}], [640, { lead: 34 }], [760, { lead: 16 }], [850, { lead: 40 }]]) stal(x + dx, y - 20, o);
  on('spikes', x + 365, y - 20, { n: 1 }); jet(x + 590, y - 30, { period: 160 }); on('spikes', x + 930, y - 20, { n: 1 });
  L.via([x, y - 25], [r.x, r.y - 25]); x = r.x; y = r.y;

  // ------------------------------------------------------------------ the chimney: up
  const F = x, G = y - 860; L.room(F, G - 200, F + 460, y); L.room(F + 60, G - 280, F + 330, G - 200); L.room(F - 36, G + 330, F, G + 480); L.room(F + 460, G + 420, F + 500, G + 560);
  on('beacon', F + 90, y, { id: 'f0', over: 220 }); mark('arrow_up', F + 180, y - 70); on('spring', F + 262, y, { power: 9.6 });
  ledge(F + 280, y - 150, 180); L.put('platform', F + 196, y - 262, { ay: 58, period: 260 });
  ledge(F, y - 396, 172); bolt(F + 20, y - 396); L.put('platform', F + 270, y - 470, { ax: 62, period: 250 });
  ledge(F + 342, y - 560, 118); L.put('crumble', F + 220, y - 648); ledge(F, y - 720, 150); on('spring', F + 40, y - 720, { power: 9.4, vx: 1.6 }); L.put('platform', F + 270, y - 800, { ax: 60, period: 240 });
  L.via([F + 262, y - 25], [F + 336, y - 175], [F + 196, y - 280], [F + 90, y - 420], [F + 262, y - 495], [F + 290, y - 600], [F + 370, y - 590], [F + 300, y - 640], [F + 220, y - 670], [F + 70, y - 745], [F + 270, y - 830], [F + 480, G - 25]);

  // ------------------------------------------------------------------ the upper gallery: right, across fallen pillars
  x = F + 460; y = G; road(x, y, q => q.flat(330), HALL + 20); on('beacon', x + 110, y, { id: 'g0', over: 220 }); bolt(x + 210, y); x += 330;
  pool(x, y, 520, HALL + 60); for (let i = 0; i < 3; i++) L.put('pillar', x + 98 + i * 162, y - 90, { roof: true, rest: y - 4 - (i % 2) * 10, near: 185 }); x += 520;
  r = road(x, y, q => q.flat(170).to(140, -40).flat(190).to(120, 40).flat(130)); stal(x + 120, y, { lead: 24 }); jet(x + 346, y - 40, { period: 210 }); jet(x + 440, y - 40, { period: 210, phase: 1 - WAVE }); stal(x + 580, y - 10, { lead: 24 }); stal(x + 694, y, { lead: 24 }); x = r.x;
  lowpool(x, y, 320, HALL, 134, [[x + 160, 40]]); L.put('crumble', x + 98, y - 4); L.put('crumble', x + 222, y - 4); jet(x + 160, y - 20, { dir: 'down', period: 200, blow: 44 }); x += 320;
  r = road(x, y, q => q.flat(200)); mark('arrow_down', x + 160, y - 52); x = r.x; L.via([x, y - 25]);

  // ------------------------------------------------------------------ the drop: down, back to the left, and down again
  const H = x, h1 = y + 500; L.room(H, y - 230, H + 440, h1); L.room(H + 60, y - 300, H + 300, y - 230);
  ledge(H, y + 146, 320); down(H + 380, y + 146);
  ledge(H + 120, y + 292, 320); jet(H + 226, y + 292, { period: 210 }); on('spikes', H + 164, y + 292); down(H + 62, y + 292);
  L.below(H - 170, y - 230, H + 440, h1 - 60);
  on('beacon', H + 50, h1, { id: 'h0', over: 200 }); mark('arrow', H + 116, h1 - 60, true); on('spikes', H + 300, h1); stal(H + 356, h1 - 60, { lead: 20 }); bolt(H + 400, h1);
  L.via([H + 60, y + 126], [H + 340, y + 126], [H + 384, y + 272], [H + 100, y + 272], [H + 60, h1 - 25]);
  r = road(H - 250, h1, q => q.flat(250), 156, { vary: 20 }); jet(H - 110, h1, { period: 150 }); stal(H - 190, h1, { lead: 30 }); pool(H - 350, h1, 100, 156);
  r = road(H - 640, h1, q => q.flat(70).to(80, -30).flat(60).to(80, 30), 156, { vary: 20 }); stal(H - 400, h1 - 4, { lead: 36 }); stal(H - 520, h1 - 20, {}); on('spikes', H - 460, h1 - 30, { n: 1 }); jet(H - 592, h1, { period: 210 }); mark('arrow_down', H - 610, h1 - 54);
  const K = H - 640 - 420, k1 = h1 + 600; L.room(K, h1 - 210, K + 420, k1); L.room(K + 80, h1 - 280, K + 340, h1 - 210);
  ledge(K + 110, h1 + 146, 310); down(K + 58, h1 + 146);
  ledge(K, h1 + 292, 310); stal(K + 150, h1 + 292, { big: true, lead: 18 }); jet(K + 196, h1 + 292, { period: 210 }); on('spikes', K + 246, h1 + 292); bolt(K + 286, h1 + 292); down(K + 366, h1 + 292);
  ledge(K + 110, h1 + 438, 310); jet(K + 272, h1 + 438, { period: 210 }); on('spikes', K + 204, h1 + 438); down(K + 58, h1 + 438);
  L.below(K, h1 - 210, K + 590, k1 - 60);
  deep = 'deck2'; on('beacon', K + 56, k1, { id: 'i0', over: 150 }); mark('arrow', K + 130, k1 - 60); pool(K + 250, k1, 96, 150);
  L.via([H - 600, h1 - 25], [K + 370, h1 + 126], [K + 90, h1 + 126], [K + 60, h1 + 272], [K + 330, h1 + 272], [K + 364, h1 + 418], [K + 90, h1 + 418], [K + 60, k1 - 25]);

  // ------------------------------------------------------------------ the slide: down among the blue crystals
  x = K + 420; y = k1; r = road(x, y, q => q.flat(110).to(560, 190).flat(70), HALL + 30); L.via([x, y - 25], [r.x, r.y - 25]); x = r.x; y = r.y; pool(x, y, 120, HALL + 40);
  r = road(x + 120, y, q => q.flat(90).to(460, 160).waves(420, 2, 38).flat(60), HALL + 30); L.put('crystal', x + 60, y - 84); bolt(x + 480, y + 80); L.via([r.x, r.y - 25]); x = r.x; y = r.y; pool(x, y, 130, HALL + 40); L.put('crystal', x + 65, y - 86);
  r = road(x + 130, y, q => q.flat(120).to(300, 70).flat(300)); jet(x + 200, y, { period: 210 }); on('spikes', x + 612, y + 70); on('beacon', r.x - 130, r.y, { id: 'j0', over: 220 }); bolt(r.x - 40, r.y); x = r.x; y = r.y; L.via([x, y - 25]);
  L.strata = [{ x0: K - 80, y0: h1 + 330, x1: 1e6, y1: 1e6 }];

  // ------------------------------------------------------------------ the last lake: by raft through the steam, or from crystal to crystal
  lowpool(x, y, 860, HALL + 50, 136, [[x + 230, 40], [x + 320, 32, 175], [x + 420, 40], [x + 515, 34, 194], [x + 610, 40], [x + 700, 32, 175]]); L.put('raft', x + 62, y - 2, { to: 736, v: 1.4 });
  for (const [dx, ph] of [[230, 0], [420, 0.5], [610, 0]]) jet(x + dx, y - 40, { dir: 'down', period: 250, blow: 44, phase: ph }); for (const [dx, o] of [[320, { lead: 60 }], [515, { lead: 60, big: true }], [700, { lead: 60 }]]) stal(x + dx, y - 40, o);
  for (const [i, dy] of [-70, -80, -72, -82, -72].entries()) L.put('crystal', x + 140 + i * 142, y + dy);
  x += 860; r = road(x, y, q => q.flat(360)); on('beacon', x + 120, y, { id: 'k0', over: 220 }); bolt(x + 210, y); bolt(x + 250, y); L.via([x, y - 25]); x = r.x;

  // ------------------------------------------------------------------ the keeper's hall
  r = L.run(x, y, { fill: 'mass', style: 'deck2' }); r.flat(420).put('arena', 0, 0, { offset: 60 }).flat(900); L.room(x, y - 250, x + 160, y); L.room(x + 160, y - 420, x + 860, y); L.room(x + 260, y - 480, x + 700, y - 420); L.room(x + 860, y - 330, x + 1320, y);
  L.hall = { x0: x + 100, x1: x + 1320 }; L.via([x + 480, y - 25]); L.width = x + 1320;
}

export default {
  id: 'temporal-cavern', number: 3, name: 'Temporal Cavern', theme: 'cavern', music: 'level3', bossMusic: 'keeper', endMusic: 'reunion', par: 7, build, boss: 'demon', after: 'portal',
  bossName: 'The Keeper', bossArt: 'img/story2/demon.webp', bossIcon: 'hud.demon',
  /** From x, to x, words, and from y, to y where passages lie one above the other. */
  hints: [[430, 640, () => 'The green pools are poison. Jump over them', -300, 60], [760, 1130, () => 'Brown stalactites are loose. Keep moving, or wait for them to drop', -300, 60], [1200, 1420, () => 'Steam spits before it blows. Wait for it to stop', -300, 60]],
};
