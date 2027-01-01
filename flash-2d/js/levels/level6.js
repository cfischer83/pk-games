// Level 6: Silver Wings. Still fifty years back. The scouts gather round the Tower, and running will not get Flash there in time.
//   on a roof: he puts on his winged armor > THE ROOFS: a short run in it, flat out through the drones > the first glide > up the front of a tower in S-bends
//   > the long glide > the last roof: wings out, and away.
// From there on the level is flown, seen from behind: flight6.js, js/sim/flight.js, js/scenes/flight.js.
// Rules here: this half is short and does not kill anybody: under every glide lies another roof. In his armor a second jump opens the wings;
// they carry him for as long as Jump is held.
import { FLIGHT } from './flight6.js';

const swarm = (L, x, y, n, o = {}) => { for (let i = 0; i < n; i++) L.put('gnat', x + (i - (n - 1) / 2) * 27, y - (i % 2) * 17, { slot: i, n, ...o }); };
const formation = (L, x, y, spots, o = {}) => spots.forEach(([dx, dy], i) => L.put('gnat', x + dx, y + dy, { slot: i, still: true, ...o }));
const rows = (dx, up, n, gap = 26) => Array.from({ length: n }, (_, i) => [dx + i * gap, -up]), col = (dx, n, from = 18, gap = 24) => Array.from({ length: n }, (_, i) => [dx, -from - i * gap]);
/** Bolts along the way his wings take him. */
const trail = (L, x, y, dx, dy, n) => { for (let i = 1; i <= n; i++) L.put('bolt', x + dx * i / n, y + dy * (i / n) ** 1.4); };

function build(L) {
  // ------------------------------------------------------------------ the roof where he puts his armor on; two small groups to try it on
  let g = L.run(0, 1500), a, x, y; g.flat(190).put('start').flat(560).to(260, -52).flat(240).to(280, 60).flat(230); swarm(L, 640, 1376, 2); swarm(L, 1160, 1318, 3); L.shelf(1090, 1352, 140).put('bolt', -70, 26);

  // ------------------------------------------------------------------ flat out over the roofs, and off the end of one: the first glide
  a = g.x; g.look('deck2', 'bottom').flat(170).put('booster', -30, 0, { power: 12.5 }).to(620, 260).flat(130).pad(13.5).waves(1000, 2, 92).put('bolt', -500, 36); formation(L, g.x - 760, g.y, rows(0, 18, 4)); g.pad(13.5).flat(230); formation(L, g.x - 90, g.y, [...col(0, 3), ...col(34, 3)]);
  g.flat(150).pad(13.5); x = g.x; y = g.y; const R = L.rail(x - 2, y - 1, { joinL: true }); R.pad(13.5, 20).flat(150).ramp(300, -128); trail(L, R.x + 190, R.y - 96, 520, 130, 3); const far = L.run(R.x + 900, R.y + 118, { style: 'deck2', fill: 46, solid: false }); far.flat(420).put('bolt', -200, 34).to(420, 90).flat(80); swarm(L, far.x - 380, far.y - 110, 3);
  g = L.run(x - 40, y + 12, { style: 'deck2' }); g.flat(560).pad(12.5).to(560, 110).waves(900, 2, 84).put('bolt', -450, 36); while (g.x < far.x - 60) g.flat(120).pad(12.5).to(360, 20); g.to(420, Math.max(-60, far.y + 190 - g.y)).flat(180);
  L.zone('the roofs', a, g.x - 120, 'fast');

  // ------------------------------------------------------------------ up the front of a tower in S-bends
  a = g.x; g.look('deck2', 'bottom').flat(300).put('beacon', -170, 0, { id: 'a0' }).put('bolt', -60, 34).flat(120).put('booster', -30, 0, { power: 12.5 }).to(600, 250).flat(220).pad(14); x = g.x; y = g.y;
  const S = L.rail(x - 2, y - 1, { joinL: true }); S.pad(15.5, 20).flat(150).pad(15.5, -70).pad(15.5, -12).arc(110, 180).pad(14.5, 0).ahead(230).pad(14.5, 0).arc(92, -180).pad(15, 0).ahead(300).pad(15, 0).arc(104, 180).pad(14.5, 0).ahead(170).pad(14.5, 0).arc(92, -180).pad(14, 0).flat(420).put('bolt', -200, 34).pad(13.5).ramp(300, -120);
  L.facade(x + 40, S.y - 60, 480, y - S.y + 700); const top = { x: S.x, y: S.y }; trail(L, top.x + 220, top.y - 120, 900, 300, 5); formation(L, top.x + 520, top.y - 40, [[0, 0], [30, 12], [60, 26]]);
  g = L.run(x - 40, y + 12, { style: 'deck2' }); g.flat(560).pad(12.5).waves(1100, 2, 90).put('bolt', -550, 36).flat(140).pad(12.5); while (g.x < top.x + 900) g.to(420, -60).to(420, 44); g.to(700, 90).flat(200);
  L.zone('the climb', a, g.x - 120, 'fast');

  // ------------------------------------------------------------------ the last roof
  g.look('deck', 'bottom').flat(420).put('beacon', -300, 0, { id: 'b0' }).to(320, -60).flat(620).put('pad', -300).flat(900); swarm(L, g.x - 1430, g.y - 130, 3); L.width = g.x - 60;
}

export default {
  id: 'silver-wings', number: 6, name: 'Silver Wings', theme: 'light', backdrop: 'cosmic-city', music: 'level5', flightMusic: 'level6', landMusic: 'tower', par: 6, build, flight: FLIGHT, suit: true,
  hints: [[330, 980, P => `Jump, then press ${P('jump')} again and hold it: his wings carry him`]],
};
