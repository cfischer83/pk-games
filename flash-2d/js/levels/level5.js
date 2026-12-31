// Level 5: City of Light. Cosmic City fifty years earlier, whole and busy. Only Zeatoe's first scouts are here: small drones, a great many of them.
//   the promenade > FAST A: up a tower in S-bends, half the way upside down > RUSH HOUR: over a canal on the roofs of flying cars
//   > FAST B: through hoops of light over the skyline, and down again in S-bends > THE CLIMB: steps of light that come and go
//   > THE ARCADE and THE TRAM: charged drones and red locks, only the laser helps > THE HANGING GARDENS: awnings, light bridges, swarms
//   > FAST C: downhill, straight through the swarm > the gate
// Rules here: a drone's eye turns red before it darts, and only then can it hurt; whoever falls off the traffic or the climb lands on safe ground
// and can go on from there; holes that kill are only in the gardens, and can be seen from the edge. Units are pixels, y grows downward.

/** n drones waiting together round x, y. */
const swarm = (L, x, y, n, o = {}) => { for (let i = 0; i < n; i++) L.put('gnat', x + (i - (n - 1) / 2) * 27, y - (i % 2) * 17, { slot: i, n, ...o }); };
/** Drones in formation, each { x, y } from the point x, y. */
const formation = (L, x, y, spots, o = {}) => spots.forEach(([dx, dy], i) => L.put('gnat', x + dx, y + dy, { slot: i, still: true, ...o }));
/** Hoops of light from x, y on: [[how far, how high (down is plus), in how many steps], ...]. The last one throws him to where the chain ends; that point is returned. */
function hoops(L, x, y, chain, bolts = []) {
  chain.forEach(([dx, dy, time], i) => { L.put('hoop', x, y, { dx, dy, time }); if (bolts.includes(i)) { const t = time / 2, vy = (dy - 0.23 * time * (time + 1) / 2) / time; L.put('bolt', x + dx / 2, y + vy * t + 0.23 * t * (t + 1) / 2); } x += dx; y += dy; }); return { x, y };
}
/** A lane of flying cars from x0 to x1. */
function lane(L, x0, x1, y, v, every, shift = 0) { const span = x1 - x0, n = Math.round(span / every); for (let i = 0; i < n; i++) L.put('car', x0, y, { span, v, ph: i * span / n + shift, no: i + Math.round(Math.abs(y)) }); }

function build(L) {
  // ------------------------------------------------------------------ the promenade: fountains, trees, and the first few of them
  let g = L.run(0, 1500), a, y, x;
  g.flat(150).put('start').flat(420).put('bolt', -90, 34).to(280, -48).flat(420).to(240, -40).flat(300).to(300, 64).flat(420).put('beacon', -60, 0, { id: 'a0' });
  swarm(L, 900, 1360, 1); swarm(L, 1560, 1316, 3); L.shelf(1470, 1336, 150).put('bolt', -40, 26);

  // ------------------------------------------------------------------ FAST A: S-bends up the side of a tower
  a = g.x; g.look('deck2', 'bottom').flat(170).put('booster', -30, 0, { power: 11.5 }).to(680, 330).flat(260).pad(13);
  const foot = { x: g.x, y: g.y };
  const S = L.rail(foot.x - 2, foot.y - 1, { joinL: true });
  S.pad(15, 20).flat(150).pad(15, -70).pad(15, -12).arc(104, 180).pad(14, 0).ahead(170).pad(14, 0).arc(86, -180).pad(14.5, 0).ahead(330).pad(14.5, 0).arc(104, 180).pad(14, 0).ahead(170).pad(14, 0).arc(86, -180).pad(13.5, 0).flat(420).put('bolt', -200, 34);
  L.facade(foot.x - 10, S.y - 70, 400, foot.y - S.y + 600);
  S.pad(13).to(560, 130).waves(960, 2, 84).put('bolt', -480, 36).pad(13).flat(120).ramp(260, -96);
  const top = { x: S.x, y: S.y };
  g = L.run(foot.x - 40, foot.y + 12, { style: 'deck2' }); g.flat(560).pad(12.5).to(620, -170).flat(160).pad(12.5).waves(1100, 2, 96).put('bolt', -550, 36).to(560, -170).flat(140).pad(12);
  while (g.x < top.x + 820) g.to(420, -70).to(420, 50); g.to(520, -60).flat(260);
  L.zone('fast A', a, g.x - 120, 'fast');

  // ------------------------------------------------------------------ RUSH HOUR: three lanes of traffic over the canal. Beams across a lane: change over in time
  a = g.x; g.look('deck', 'bottom').flat(300).put('beacon', -200, 0, { id: 'b0' }).flat(260); x = g.x; y = g.y; const W = 1920;
  const quay = L.run(x, y + 236, { fill: 'bottom' }); quay.flat(W);
  // whoever falls can bounce back up into the traffic, or take the quay to its end: that is the low road
  for (const [dx, power, vx] of [[150, 11.4, -1.6], [700, 11.4, 1.4], [1240, 11.4, 1.4], [1800, 13.2, 1.7]]) L.put('spring', x + dx, y + 236, { power, vx });
  L.put('gate', x + 480, y + 236, { h: 116, period: 160 }); L.put('gate', x + 1540, y + 236, { h: 116, period: 150 }); L.put('gate', x + 1620, y + 236, { h: 116, period: 150, phase: 0.5 }); swarm(L, x + 1440, y + 120, 3);
  lane(L, x - 90, x + W + 90, y + 6, 1.5, 236); lane(L, x - 90, x + W + 90, y - 74, -1.15, 262, 90); lane(L, x - 90, x + W + 90, y - 154, 2.1, 262, 40);
  L.put('gate', x + 560, y - 2, { h: 62, duty: 1.1 }); L.put('gate', x + 1010, y - 162, { h: 66, duty: 1.1 }); L.put('gate', x + 1430, y - 2, { h: 142, duty: 1.1 });
  swarm(L, x + 420, y - 210, 3); swarm(L, x + 1180, y - 250, 4); L.put('bolt', x + 800, y - 200); L.put('bolt', x + 1240, y + 170); swarm(L, x + 960, y + 130, 2);
  g = L.run(x + W, y - 60); g.flat(420).put('beacon', -300, 0, { id: 'b1' }).put('bolt', -120, 34);
  L.zone('rush hour', a, g.x, 'careful');

  // ------------------------------------------------------------------ FAST B: hoops of light
  a = g.x; g.look('deck2', 'bottom').flat(180).put('booster', -30, 0, { power: 12 }).to(620, 250).flat(140).pad(13).flat(120).ramp(280, -130); y = g.y;
  const end = hoops(L, g.x + 116, g.y - 74, [[270, -150, 36], [310, -20, 38], [300, 120, 36], [250, -170, 36], [330, -60, 40], [330, 130, 38], [300, 150, 36]], [0, 1, 3, 4, 5]), h0 = g.x;
  const T = L.rail(end.x - 60, end.y + 46); T.land(380, 90).pad(13).flat(170).put('bolt', -60, 34).arc(92, -180).pad(13.5, 0).ahead(150).pad(13.5, 0).arc(84, 180).pad(13.5, 0).flat(360).pad(13.5).arc(92, -180).pad(13.5, 0).ahead(150).pad(13.5, 0).arc(84, 180).pad(13.5, 0).flat(60);
  L.facade(end.x + 240, T.py[0] + 20, 420, T.y - T.py[0] + 700);
  g = L.run(h0 + 30, y + 330, { style: 'deck2' }); g.flat(420).pad(12.5).to(560, 90).waves(1000, 2, 90).put('bolt', -500, 36); g.flat(160).pad(12.5);
  const gap = T.y + 12 - g.y; g.to(end.x + 120 - g.x, gap).flat(160).pad(12.5).flat(Math.max(200, T.x - end.x - 280)).to(520, 60).flat(300);      // it is down before the S-bends start, so that these stay clear of it
  L.zone('fast B', a, g.x - 120, 'fast');

  // ------------------------------------------------------------------ THE CLIMB: steps of light up the front of a tower. Two groups take turns; both are there for a moment
  a = g.x; g.look('deck', 'bottom').flat(300).put('beacon', -170, 0, { id: 'c0' }).flat(80); x = g.x; y = g.y; g.flat(560);
  const holo = (dx, up, phase) => L.put('holo', x + dx, y - up, { phase }), B = 0.5;
  L.shelf(x + 40, y - 76, 130); holo(238, 148, 0); holo(352, 222, B); L.shelf(x + 430, y - 298, 130).put('bolt', -40, 26); swarm(L, x + 230, y - 372, 3);
  holo(346, 374, 0); holo(230, 450, B); L.shelf(x + 30, y - 524, 130); swarm(L, x + 330, y - 620, 3); L.put('platform', x + 250, y - 596, { ax: 66, period: 250 }); holo(392, 670, 0); holo(480, 744, B);
  const H = 806; L.facade(x + 20, y - H - 60, 540, H + 500);
  g = L.run(x + 560, y - H); g.flat(320).put('beacon', -200, 0, { id: 'd0' }).put('bolt', -90, 34);
  L.zone('the climb', a, g.x, 'careful');

  // ------------------------------------------------------------------ THE ARCADE: three doors that only open for the laser: straight ahead, from a jump, from a crouch
  a = g.x; y = g.y; const c = g.x; g.flat(1180); L.interior(c, y - 176, 1180, 180); L.slab(c - 20, y - 232, 1220, 56);
  const door = (dx, id, locks) => { L.put('barrier', c + dx, y, { h: 176, id, locks: locks.map((q, i) => id + i) }); locks.forEach(([lx, up, how, o], i) => L.put('lock', c + dx + lx, y - up, { id: id + i, how, ...o })); };
  formation(L, c + 250, y - 24, [[0, 0], [46, 0]], { live: true }); door(420, 'p', [[0, 22, 'stand']]);
  door(720, 'q', [[0, 84, 'jump']]); formation(L, c + 600, y - 82, [[0, 0]], { live: true, bob: 10 });
  door(1010, 'r', [[0, 11, 'duck', { r: 8 }], [0, 92, 'jump']]); g.put('bolt', -110, 34).put('beacon', -70, 0, { id: 'd1' });

  // ------------------------------------------------------------------ THE TRAM: it waits, it stops at every lock, and he cannot fall off
  const t0 = g.x, RIDE = 2900; L.put('tram', t0 + 166, y, {
    to: t0 + 166 + RIDE, v: 2.3, stops: ['s', 't', 'u'], every: 270,
    waves: [{ at: 60, y: [24] }, { at: 250, dir: -1, y: [24] }, { at: 460, y: [24, 24], gap: 96 }, { at: 1080, dir: -1, y: [24, 24], gap: 90 }, { at: 1300, y: [44, 44], bob: 22, gap: 90 }, { at: 1530, y: [24] }, { at: 1570, dir: -1, y: [24] }, { at: 2060, y: [24, 24, 24], gap: 78 }, { at: 2290, dir: -1, y: [24, 24], gap: 70 }, { at: 2440, y: [44, 24], bob: 14, gap: 80 }],
    guard: [{ dir: -1, y: [24] }, { dir: 1, y: [62], bob: 12 }, { dir: -1, y: [24, 24], gap: 100 }],
  });
  const gateAt = (dx, id, locks) => { L.put('barrier', t0 + dx, y, { h: 190, id, locks: locks.map((q, i) => id + i) }); locks.forEach(([lx, up, how, o], i) => L.put('lock', t0 + dx + lx, y - up, { id: id + i, how, ...o })); };
  gateAt(960, 's', [[0, 82, 'jump']]); gateAt(1900, 't', [[0, 22, 'stand'], [0, 96, 'jump']]); gateAt(2780, 'u', [[0, 58, 'jump', { ay: 44, period: 190 }], [0, 11, 'duck', { r: 8 }]]);
  for (const dx of [1000, 1980]) L.put('bolt', t0 + dx, y - 36);
  L.run(t0, y + 330, { style: 'deck2' }).flat(RIDE + 332); L.track = { x0: t0, x1: t0 + RIDE + 332, y };
  g = L.run(t0 + RIDE + 332, y); g.flat(360).put('beacon', -200, 0, { id: 'e0' }).put('bolt', -90, 34);
  L.zone('the tram', a, g.x, 'careful');

  // ------------------------------------------------------------------ THE HANGING GARDENS: here one can fall
  a = g.x; g.flat(240); swarm(L, g.x - 60, y - 120, 4); x = g.x;
  L.put('awning', x + 104, y + 24, { vx: 2.6 }); L.put('awning', x + 252, y + 4, { vx: 2.6 }); L.put('bolt', x + 178, y - 116); L.put('awning', x + 400, y - 16, { vx: 2.6 }); L.put('hornet', x + 330, y - 128);
  g = L.run(x + 480, y - 40, { fill: 'bottom' }); g.flat(340).put('gate', -90, 0, { h: 116, period: 150 }); swarm(L, g.x - 230, g.y - 120, 3); x = g.x; y = g.y;
  for (const [dx, up, phase] of [[80, 0, 0], [192, 20, 0.5], [448, 20, 0], [560, 0, 0.5]]) L.put('holo', x + dx, y - up, { phase }); L.slab(x + 274, y - 26, 92, 40).put('bolt', -46, 30);      // nobody bothers him over the hole: the rhythm of the lights is enough
  g = L.run(x + 640, y); swarm(L, x + 800, y - 130, 4, { wake: 150 }); g.flat(300).put('beacon', -210, 0, { id: 'e1' }).put('mine', -40, 46).flat(160); x = g.x;
  L.put('platform', x + 120, y - 10, { ay: 62, period: 220 }); L.slab(x + 216, y - 96, 170, 40).put('bolt', -80, 26); swarm(L, x + 330, y - 210, 4); L.put('awning', x + 470, y - 40, { vx: 2.8, power: 9 }); L.put('diver', x + 560, y - 210); L.put('platform', x + 612, y - 70, { ax: 44, period: 200 });
  g = L.run(x + 730, y - 20); g.flat(330).put('gate', -170, 0, { h: 116, period: 140 }).put('gate', -70, 0, { h: 116, period: 140, phase: 0.5 }).flat(330).put('beacon', -120, 0, { id: 'f0' }); swarm(L, g.x - 250, g.y - 130, 5);
  L.zone('hanging gardens', a, g.x, 'careful');

  // ------------------------------------------------------------------ FAST C: they try to stop him with sheer numbers. At this speed nothing does
  a = g.x; const rows = (dx, up, n, gap = 26) => Array.from({ length: n }, (_, i) => [dx + i * gap, -up]), col = (dx, n, from = 18, gap = 24) => Array.from({ length: n }, (_, i) => [dx, -from - i * gap]);
  g.look('deck2', 'bottom').flat(180).put('booster', -30, 0, { power: 14 }).to(900, 440).flat(120).pad(14.5).flat(260); formation(L, g.x - 60, g.y, [...col(0, 3), ...col(40, 3)]);
  g.flat(200).pad(14.5).waves(1000, 2, 100).put('bolt', -500, 36); formation(L, g.x - 500, g.y, rows(-52, 18, 5)); g.pad(14.5).flat(260); formation(L, g.x - 80, g.y, [...col(0, 4), ...rows(30, 18, 3), ...col(108, 4)]);
  g.flat(260).pad(15).to(760, 300).flat(160).pad(14.5); const sx = g.x, sy = g.y;
  const U = L.rail(sx - 2, sy - 1, { joinL: true }); U.pad(15, 20).flat(140).pad(15, -60).pad(15, -10).arc(120, 180).pad(14, 0).ahead(260).pad(14, 0).arc(96, -180).pad(14.5, 0).ahead(300).pad(14.5).flat(120).ramp(280, -110);
  L.facade(sx - 140, U.y - 20, 500, sy - U.y + 500);
  const e2 = hoops(L, U.x + 120, U.y - 66, [[300, -60, 36], [330, 90, 38], [330, 110, 36]], [0, 1]); formation(L, U.x + 270, U.y - 150, [[0, 0], [28, -8], [56, -10]]); formation(L, U.x + 600, U.y - 120, [[0, 0], [28, 6], [56, 14]]);
  g = L.run(sx - 40, sy + 12, { style: 'deck2' }); g.flat(500).pad(14).waves(900, 2, 80).put('bolt', -450, 36); while (g.x < e2.x - 300) g.flat(160).pad(14).to(420, -40);
  g.to(760, Math.max(-60, Math.min(320, e2.y + 330 - g.y))).flat(160).pad(14.5).flat(320); formation(L, g.x - 120, g.y, [...col(0, 4), ...col(34, 4), ...col(68, 4)]);
  g.flat(120).pad(14.5).waves(1000, 1, 130).put('bolt', -500, 160).flat(220); formation(L, g.x - 120, g.y, [...rows(0, 18, 6), ...rows(13, 42, 5), ...rows(26, 66, 4)]); g.flat(200).pad(14).to(640, 200).flat(420);
  L.zone('fast C', a, g.x - 120, 'fast');
  g.look('deck', 'bottom').flat(520).put('goal', -120).flat(820); L.width = g.x - 60;
}

export default {
  id: 'city-of-light', number: 5, name: 'City of Light', theme: 'light', backdrop: 'cosmic-city', music: 'level5', par: 6, build,
  hints: [[560, 1240, () => 'A red eye means it is about to dart. The rest of the time it cannot hurt you']],
};
