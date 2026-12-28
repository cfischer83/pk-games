// Level 2: the Burning Peak. Through burnt woods, up a mountain with a cloud of smoke and fire coming up underneath, over
// the top, down a gorge on the far side with the cloud pouring in from above, then flat out along dead creepers to the sea.
//   start > FAST A (the canopy) > careful A (loose rock) > the pyramid comes down; its shockwave brings the fire > CLIMB 1
//   > FAST B (the ravine) > careful B (the caves) > CLIMB 2 (to the peak) > DESCENT (the gorge) > CHASE (the long run) > the beach
// After the crash there are no more enemies: only fire, holes, spikes and loose rock.
// Units are pixels, y grows downward. A jump clears about 90, a double jump about 155, a dash straight up about 180 more.

/** A curtain of creepers across the road. */
const leaves = (r, dx = 0) => r.put('pane', dx, 0, { h: 96, kind: 'leaf' });
/** Three drones in a row to plough through. */
const row = (r, dx, n = 3) => { for (let i = 0; i < n; i++) r.put('crawler', dx + i * 55, 0, { range: 0 }); return r; };
/** Take a low road down (never up) until it runs well clear of the tracks above it for the next `len` px. */
function dip(g, above, len, dx = 420, clear = 230, least = 40) {
  let m = -1e9; for (const r of above) for (let i = 0; i < r.px.length; i++) if (r.px[i] > g.x - 40 && r.px[i] < g.x + dx * 1.6 + len) m = Math.max(m, r.py[i]);
  const dy = Math.max(least, m + clear - g.y); return g.to(Math.max(dx, dy * 1.9), dy);
}
/** A scorched post: something is coming up. */
const sign = r => r.put('prop', 0, 0, { n: 'm.sign' });
/** For the run from the cloud: a post, then a bed of fire 310 px on, then room to land. */
const blaze = (r, after = 700, o = {}) => sign(r).flat(310).put('flame', 0, 0, o).flat(after);
/** For the same run: a post, then the road has burnt through and goes on w px further, dy lower. Returns the next piece. */
function burnt(L, r, w, dy = 0) {
  sign(r).flat(310); const vine = r.style === 'rail'; if (vine) r.put('prop', -2, 0, { n: 'm.vine_end' });
  const q = vine ? L.rail(r.x + w, r.y + dy) : L.run(r.x + w, r.y + dy, { style: r.style }); if (vine) q.put('prop', 2, 0, { n: 'm.vine_end_r' }); return q;
}
/** A creeper that runs up a sheer face at x and over the top on to level ground. Returns the track; its end is the edge of the plateau. */
function wallVine(L, x, y, foot, top, base) {
  const v = L.rail(x, y, { joinL: true }); v.pad(15, 24).flat(foot).arc(96, 34).pad(14.5, 0).arc(96, 56); const up = v.y - top - 74, wx = v.x;
  for (let k = up; k > 0; k -= 200) v.pad(14.5, 0).ahead(Math.min(200, k)); v.pad(13, 0).arc(74, -90);
  L.cliff(wx + 4, top + 82, base + 60); return v;
}

function build(L) {
  // ------------------------------------------------------------------ start: a clearing in the woods
  let g = L.run(0, 6200);
  g.flat(150).put('start').flat(330).to(260, -56).flat(170).put('bolt', -80, 36).to(280, 70).flat(300).put('crawler', -130, 0, { range: 60 })
    .to(240, -64).flat(240).put('crate', -150).put('crate', -122, 0, { bolt: true }).to(260, 40).flat(300).put('crawler', -170, 0, { range: 50 }).put('hornet', -60, 70)
    .put('beacon', 0, 0, { id: 'a0' });
  let a = g.x;

  // ------------------------------------------------------------------ FAST A: up into the canopy
  g.look('deck2', 'bottom').flat(170).put('booster', -30, 0, { power: 11 }).to(600, 280).flat(160).loop(106, 40).flat(130).pad(12.5).flat(430); row(g, -220).waves(980, 2, 104).put('bolt', -490, 40).flat(130);
  const eA = { x: g.x, y: g.y };
  // High line: the first creeper, a hollow log, a leap between the treetops
  let v = L.rail(eA.x, eA.y); v.pad(12.5, 40).flat(60).to(460, -130).waves(820, 2, 58).put('bolt', -410, 34).flat(90).loop(104, 38).flat(150).pad(12.5).to(420, 110).flat(60).twist(700).flat(120).pad(12.5).to(300, -60).flat(60);
  const hA = [v], lg = L.tube(v.x + 26, v.y - 22, 14); lg.flat(160).arc(260, -50).ahead(150).arc(240, 88).ahead(120).arc(230, -76).ahead(170).arc(280, 38).flat(120);
  v = L.rail(lg.x + 110, lg.y + 66); v.flat(330).put('bolt', -150, 34).waves(860, 2, 84).flat(90).loop(118, 42).flat(150).pad(12.5).to(400, -90).flat(50).ramp(270, -128); let u = v; hA.push(lg, v);
  // Low road: the forest floor
  g = L.run(eA.x - 60, eA.y + 270, { style: 'deck2' });
  g.flat(470).pad(11.5).to(560, 110).flat(150).loop(100, 38).flat(230).put('bolt', -60, 34).waves(1150, 2, 90); leaves(g.flat(160), -60); dip(g, hA, 900, 480, 330).flat(150).pad(12.5).flat(360); row(g, -190, 2).loop(124, 44).flat(220); dip(g, hA, 1300, 560, 240).waves(1000, 2, 96).flat(140); dip(g, hA, 700, 420, 330).flat(100).pad(12).loop(110, 40).flat(200);
  while (g.y < u.y + 250) g.to(420, 120).flat(50);
  while (g.x < u.x + 1000) g.to(460, 90).to(460, -90);
  g.flat(320);
  L.zone('fast A', a, g.x - 120, 'fast');

  // ------------------------------------------------------------------ careful A: loose rock
  let y = g.y; a = g.x;
  g.look('deck', 'bottom').flat(260).put('beacon', -200, 0, { id: 'a1' }).flat(250).put('sentry', -90, 0, { range: 24 }).to(200, -70).flat(230).put('rocks', -130, 0, { h: 220, period: 130 }).put('spikes', -20).flat(220).put('rocks', -60, 0, { h: 220, period: 150, phase: 0.5 }).to(180, -60).flat(120);
  y = g.y; let x = g.x;
  // A gap with a waterfall behind it: crumbling ledges low, drones and a long shelf high
  L.put('crumble', x + 84, y - 10); L.put('crumble', x + 212, y - 42); L.put('crumble', x + 340, y - 74);
  L.put('hornet', x - 50, y - 108); L.put('hornet', x + 66, y - 152); L.put('hornet', x + 180, y - 190); L.put('diver', x + 300, y - 216);
  L.slab(x + 280, y - 232, 250, 44).put('bolt', -170, 26).put('bolt', -110, 26).put('mine', -30, 50);
  g = L.run(x + 390, y - 96); g.flat(350).put('bulwark', -110, 0, { range: 60 }).flat(160).put('rocks', -70, 0, { h: 200, period: 140 });
  x = g.x; y = g.y;
  L.put('platform', x + 160, y - 4, { ax: 86, period: 250 });
  L.put('wizard', x + 400, y - 130, { at: x - 60, shots: 3 });
  L.run(x - 2, y + 170, { joinL: true, joinR: true }).flat(90).put('spikes', 0, 0, { n: 2 }).flat(236).put('spring', -20, 0, { power: 11.4, vx: 2.2 });      // a way back up
  g = L.run(x + 320, y - 40); g.flat(280).put('crawler', -120, 0, { range: 60 }).to(240, -80).flat(200).put('rocks', -100, 0, { h: 210, period: 120 }).flat(120).put('beacon', -40, 0, { id: 'b0' });
  L.crash = g.x + 40;                                                  // from here on the sky has something to show you
  g.flat(420).put('crate', -160).put('crate', -132).put('crate', -146, 28, { bolt: true }).flat(330).put('flame', -170).flat(120).put('beacon', -60, 0, { id: 'b2' });
  L.zone('careful A', a, g.x, 'careful');

  // ------------------------------------------------------------------ CLIMB 1: the woods are burning
  a = g.x; y = g.y; x = g.x; g.flat(840);
  let top = y - 1010;
  L.chaseFrom({ dir: 'up', at: L.crash, y0: y + 330, y1: top + 60, end: x + 1250, speed: 0.95, shock: true, say: 'Climb!' });
  L.facade(x + 330, top - 6, 660, y - top + 300);
  L.shelf(x + 240, y - 80, 190); L.shelf(x - 30, y - 162, 300).put('bolt', -80, 26);
  L.put('spring', x + 470, y, { power: 10.8, vx: 0 });
  L.shelf(x + 270, y - 244, 190); L.shelf(x + 480, y - 206, 130);
  L.put('crumble', x + 270, y - 332); L.shelf(x - 30, y - 326, 260);
  L.shelf(x + 310, y - 414, 220).put('flame', -140).put('spring', -30, 0, { power: 9.6, vx: 0 });
  L.shelf(x + 140, y - 498, 190).put('bolt', -60, 26);
  { const f = L.shelf(x + 330, y - 584, 270, { joinR: true }); v = wallVine(L, f.x, f.y, 60, top, y); }
  // ------------------------------------------------------------------ FAST B: over the ravine
  g = L.run(v.x, v.y, { joinL: true }); g.flat(330).put('beacon', -120, 0, { id: 'b1', over: 900 }); a = g.x - 60;
  g.look('deck2', 'bottom').flat(160).put('booster', -30, 0, { power: 11.5 }).to(620, 230).flat(150).loop(112, 42).flat(230).pad(13).flat(330); leaves(g, -200).to(520, -90).flat(120);
  const eB = { x: g.x, y: g.y };
  v = L.rail(eB.x, eB.y); v.pad(13, 40).flat(60).to(420, -140).flat(40).twist(720, 1).flat(120).pad(13).waves(900, 1, 150).put('bolt', -450, 44).flat(100).loop(112, 40).flat(130).pad(13).to(460, -150).flat(60).ramp(250, -110); u = v;
  v = L.rail(u.x + 320, u.y + 30); v.land(380, 130).flat(90).pad(13).loop(96, 36).flat(90).loop(126, 44).flat(150).pad(13.5).to(520, -170).flat(60).waves(820, 2, 74).put('bolt', -410, 34).pad(13).to(420, -110).flat(60).ramp(250, -120); u = v;
  g = L.run(eB.x - 60, eB.y + 270, { style: 'deck2' });
  g.flat(520).pad(12).to(560, 120).flat(150).loop(120, 42).flat(250).put('bolt', -90, 34).waves(1200, 2, 100).flat(130).pad(12.5); leaves(g.flat(200), -70).to(620, -160).flat(140).pad(12.5).flat(380); leaves(g, -190).loop(104, 40).flat(200).pad(12.5).to(640, -170).flat(150).pad(12.5).waves(900, 2, 84).flat(120).pad(12.5).to(560, -150);
  while (g.y > u.y + 330) g.flat(120).pad(12.5).to(560, -150);
  while (g.x < u.x + 1000) g.to(440, 80).to(440, -80);
  g.flat(300);
  L.zone('fast B', a, g.x - 120, 'fast');

  // ------------------------------------------------------------------ careful B: through the rock or over it
  a = g.x; y = g.y;
  g.look('deck', 'bottom').flat(260).put('beacon', -180, 0, { id: 'c0' }).flat(200).put('flame', -60).flat(150).put('spikes', -40);
  x = g.x;
  L.put('spring', x - 110, y, { power: 11.4, vx: 2 });
  // Over the top: vents, thorns and burning rock coming down
  L.slab(x + 60, y - 196, 1330, 66, {}).put('vent', -1130, 0, { period: 170 }).put('spikes', -960).put('bolt', -960, 60).put('rocks', -800, 0, { h: 200, period: 130, hot: true }).put('vent', -620, 0, { period: 170, phase: 0.5 }).put('rocks', -420, 0, { h: 200, period: 120, phase: 0.4, hot: true }).put('bolt', -330, 26).put('spikes', -170);
  L.put('crumble', x + 1480, y - 176); L.put('bolt', x + 1480, y - 206);
  // Through the cave
  L.interior(x + 60, y - 132, 1330, 420);
  g.flat(330).put('flame', -130).flat(170).put('spikes', -120);
  { const c = g.x; L.put('crumble', c + 70, y + 6); L.put('crumble', c + 186, y - 12); L.put('platform', c + 330, y + 6, { ay: 44, period: 220 }); L.put('spikes', c + 200, y + 190, { n: 3 });
    const pit = L.run(c - 2, y + 190); pit.flat(100).put('bolt', -20, 26).flat(344).put('spring', -22, 0, { power: 11.6, vx: 2.6 });
    g = L.run(c + 440, y); }
  g.flat(230).put('vent', -100, 0, { h: 112, period: 180 }).flat(220).put('spikes', -140).flat(300).put('vent', -90, 0, { h: 112, period: 160, phase: 0.4 }).put('bolt', -170, 30).flat(150).to(260, -70).flat(170).put('beacon', -60, 0, { id: 'c1' });
  L.zone('careful B', a, g.x, 'careful');

  // ------------------------------------------------------------------ CLIMB 2: to the peak
  a = g.x; y = g.y; x = g.x; g.flat(800); top = y - 1960;
  L.chaseFrom({ dir: 'up', at: x + 40, y0: y + 330, y1: top + 80, end: x + 2700, speed: 1.1, say: 'Climb!' });
  L.facade(x + 300, y - 806, 640, 1100);
  // up to the first plateau
  L.shelf(x + 200, y - 80, 190); L.shelf(x + 360, y - 158, 200); L.shelf(x + 90, y - 166, 150).put('bolt', -80, 26);
  L.shelf(x + 200, y - 246, 180); L.shelf(x + 340, y - 330, 220).put('spring', -60, 0, { power: 9.4, vx: 0 }); L.put('crumble', x + 230, y - 416);
  { const f = L.shelf(x + 330, y - 506, 240, { joinR: true }); v = wallVine(L, f.x, f.y, 60, y - 800, y); }
  g = L.run(v.x, v.y, { style: 'deck3', joinL: true, joinR: true, cliff: 60 }); g.flat(330).put('spikes', -170).put('bolt', -170, 76).flat(160);
  // the second face
  const p1 = { x: g.x, y: g.y }; g.flat(860); x = p1.x; y = p1.y;
  L.facade(x + 220, top - 6, 760, y - top + 200);
  L.shelf(x + 130, y - 84, 190); L.shelf(x + 280, y - 166, 200).put('flame', -120); L.shelf(x + 440, y - 248, 200).put('bolt', -70, 26); L.put('crumble', x + 330, y - 262);
  L.put('platform', x + 400, y - 330, { ax: 60, period: 200 }); L.shelf(x + 200, y - 336, 110); L.shelf(x + 90, y - 412, 190).put('spring', -120, 0, { power: 10.6, vx: 0 });
  L.shelf(x + 270, y - 494, 160);
  L.shelf(x + 80, y - 590, 190).put('vent', -60, 0, { h: 70, period: 160 }); L.shelf(x + 250, y - 672, 110);
  { const f = L.shelf(x + 340, y - 752, 300, { style: 'deck3', joinR: true }); v = wallVine(L, f.x, f.y, 60, top, y); }
  // ------------------------------------------------------------------ the peak
  g = L.run(v.x, v.y, { style: 'deck3', joinL: true, cliff: 4300 }); g.flat(300).put('beacon', -60, 0, { id: 'd0', over: 900 }).to(260, -70).flat(330).put('bolt', -200, 34).put('bolt', -150, 34).to(240, 60).flat(140);
  L.zone('climb', a, g.x, 'climb');

  // ------------------------------------------------------------------ DESCENT: a gorge down the far side, the cloud pouring in overhead.
  // Nothing in the way here, only speed: down the first creeper, then a zigzag of slides from wall to wall, and out at the foot.
  a = g.x; const E = { x: g.x, y: g.y }, W = 480, far = E.x + W, B = E.y + 4080; L.peak = E.x - 200;
  L.chaseFrom({ dir: 'down', at: E.x - 560, y0: E.y - 300, y1: B - 190, end: far + 210, speed: 2.7, say: 'Get down!' });
  L.slab(far, E.y - 430, 560, B - 126 - (E.y - 430), { style: 'deck3' });                                       // the other wall of it
  // a slide drops 260 px: 24 degrees across the gorge, then over a curve and straight down beside the wall on to the next one.
  // Only some have pads: on the others he has to steer down the slope himself to keep his speed.
  const right = (y, pad = 0) => { const q = L.rail(E.x + 6, y).face(24).ahead(200); if (pad) q.pad(13.5, 0); return q.ahead(212).put('bolt', -150, 40).arc(64, -66).pad(12, 0).ahead(34); };
  const left = (y, pad = 0) => { const q = L.rail(E.x + 60, y + 260).face(-90).ahead(34).pad(12, 0, -1).arc(64, -66).ahead(212); if (pad) q.pad(13.5, 0, -1); return q.ahead(200); };
  // a plunge: a short slide, then down a creeper with nothing underneath, and flat out to the right at y1
  const plunge = (y, y1) => { const q = L.rail(E.x + 6, y).face(24).ahead(60).pad(13.5, 0).ahead(40).arc(80, -66).pad(14.5, 0), d = y1 - 150 - q.y; return q.ahead(d / 2).pad(15, 0).ahead(d / 2).arc(150, 90); };
  v = L.rail(E.x, E.y, { joinL: true }); v.pad(13, 16).flat(56).arc(80, -90).pad(14, 0).ahead(170);
  right(E.y + 290, 1); left(E.y + 610, 1); right(E.y + 930); left(E.y + 1250, 1);
  plunge(E.y + 1570, E.y + 2290).flat(40);
  left(E.y + 2400, 1); right(E.y + 2720, 1); left(E.y + 3040);
  plunge(E.y + 3360, B - 2).flat(120);
  g = L.run(E.x - 2, B, { style: 'deck', joinL: true }); g.flat(W + 2).flat(200).put('beacon', -40, 0, { id: 'dt', over: 900 }).pad(13.5, 30).flat(360).flat(120);
  L.interior(far, B - 190, 560, 196);
  L.zone('descent', a, g.x, 'down');

  // ------------------------------------------------------------------ THE LONG RUN: flat out, with the cloud at his heels. No loops: it never waits. Gaps only in the
  // upper road: whoever does not jump them drops on to the lower one, which has none
  a = g.x; L.chaseFrom({ dir: 'right', at: far + 260, x0: far - 330, x1: 1e9, speed: 10.6, say: 'Run!' }); const flight = L.chases.at(-1);
  // 1: off the shoulder of the mountain
  g.pad(14).to(560, 150).flat(60); const s1 = { x: g.x, y: g.y };
  v = L.rail(s1.x, s1.y); v.pad(14, 30).flat(80).to(460, -110).flat(120); blaze(v).pad(14).waves(900, 2, 92).put('bolt', -450, 36).flat(100); const h1 = [v];
  v = burnt(L, v, 230, 16); h1.push(v); v.flat(560).pad(14.5).to(520, 190).flat(60).twist(760, 1).flat(120).pad(14).to(420, -120).flat(50).ramp(240, -80);
  v = L.rail(v.x + 300, v.y + 60); h1.push(v); v.land(460, 200).flat(640).pad(14.5).flat(200); blaze(v, 700, { wide: true }).pad(14).waves(1000, 2, 112).put('bolt', -500, 38).flat(60).pad(14.5).to(520, 210).flat(60).ramp(240, -90); u = v;
  // under it, a ledge road for whoever comes off
  g = L.run(s1.x - 60, s1.y + 290, { style: 'deck' }); g.flat(420).pad(13.5); dip(g, h1, 1500, 600).flat(120); blaze(g).pad(14).waves(1100, 2, 90).flat(120); sign(g).flat(310).put('spikes', 0).flat(700).pad(14); dip(g, h1, 1300, 600).flat(100); blaze(g).pad(14); dip(g, h1, 1200, 600).flat(100).pad(14);
  while (g.x < u.x - 300) dip(g, h1, 500, 460, 250, 60).flat(80).pad(14);
  while (g.x < u.x + 900) g.to(460, 90).pad(14).to(440, -50);
  // 2: the burnt woods. A log, a bridge that will not last
  g.flat(260).put('beacon', -120, 0, { id: 'd1', over: 900 }).look('deck2', 'bottom').flat(120).pad(14).to(640, 220).flat(120); blaze(g); leaves(g, 0).flat(160).pad(14.5).to(520, 120).flat(120);
  const m = { x: g.x, y: g.y };
  v = L.rail(m.x, m.y); v.pad(14, 40).flat(60).to(380, -90).flat(50); const l2 = L.tube(v.x + 26, v.y - 22, 15.5); l2.flat(120).arc(230, -46).ahead(260).arc(220, 92).ahead(80).arc(200, -100).ahead(220).arc(260, 54).flat(140);
  const br = L.bridge(l2.x + 120, l2.y + 70); br.pad(14, 60).flat(260).to(500, 110).waves(860, 2, 50).put('bolt', -430, 34).pad(14).to(420, 80).flat(80).ramp(240, -96); u = br; const h2 = [v, l2, br];
  v = L.rail(u.x + 340, u.y + 60); h2.push(v); v.land(440, 180).flat(420).pad(14.5).twist(900, 2).flat(110).pad(14.5).flat(130); blaze(v).pad(14); v = burnt(L, v, 250, 10); h2.push(v); v.flat(560).pad(14.5).to(480, -60).pad(14.5).flat(60).ramp(240, -46); u = v;
  g = L.run(m.x - 60, m.y + 280, { style: 'deck2' }); g.flat(420).pad(14); dip(g, h2, 1600, 700).flat(150).pad(14); blaze(g).waves(1200, 2, 100).put('bolt', -600, 36).flat(120).pad(14); sign(g).flat(310).put('spikes', 0).flat(700).pad(14); dip(g, h2, 1100, 700, 340).flat(140); blaze(g, 700, { wide: true }).pad(14); dip(g, h2, 1500, 500).waves(1300, 2, 104).pad(14); dip(g, h2, 700, 500).pad(14).flat(200);
  while (g.x < u.x - 200) dip(g, h2, 500, 460, 240, 50).pad(14).flat(80);
  while (g.x < u.x + 900) g.pad(14).to(440, 90).to(440, -60);
  // 3: down the great cliff on one long slide, and out along the shore on one last run of creepers
  g.flat(260).put('beacon', -120, 0, { id: 'd2', over: 900 }).pad(13).flat(160); const cl = { x: g.x, y: g.y };
  v = L.rail(cl.x, cl.y, { joinL: true }); v.pad(14, 30).flat(120).arc(260, -41).pad(15.5, 0).ahead(760).arc(320, 41).pad(15, 0).flat(120); L.facade(cl.x - 40, cl.y - 4, 330, v.y - cl.y + 500);
  v.waves(980, 2, 110).put('bolt', -490, 40).flat(520).pad(14.5).flat(120); blaze(v).pad(14.5).to(520, -120).flat(60).twist(860, 1).flat(120).pad(14.5); const h3 = [v];
  v = burnt(L, v, 260, 20); h3.push(v); v.flat(560).pad(14.5).waves(1000, 1, 170).put('bolt', -500, 44).flat(120); blaze(v, 700, { wide: true }).pad(14.5).to(560, 160).flat(60).pad(14.5).ramp(280, -120); u = v;
  g = L.run(cl.x + 300, h3[0].y + 400, { style: 'deck4' }); g.flat(700).pad(14).waves(1200, 2, 90).flat(150); blaze(g).pad(14).waves(1100, 2, 96).flat(120).pad(14); sign(g).flat(310).put('spikes', 0).flat(700).pad(14).waves(1300, 2, 104).flat(120).pad(14).flat(120); blaze(g).pad(14);
  while (g.x < u.x + 300) g.to(440, 70).to(440, -70).pad(14);
  while (g.x < u.x + 1000) g.to(440, 70).pad(14).to(440, -70).pad(14);
  g.flat(500);
  flight.end = g.x - 60; flight.x1 = g.x - 420;
  L.zone('chase', a, g.x - 60, 'chase'); L.burn(L.crash + 480, g.x - 900);

  // ------------------------------------------------------------------ the beach
  a = g.x; y = g.y;
  g.look('deck4', 'bottom').flat(200).put('beacon', 0, 0, { id: 'e0', over: 900 }).flat(330).put('flame', -90).put('vent', 60, 0, { period: 170 }).to(220, -50).flat(220).put('spikes', -90, 0, { n: 2 });
  x = g.x; y = g.y; L.put('crumble', x + 80, y); L.put('platform', x + 230, y - 6, { ax: 70, period: 220 }); L.run(x - 2, y + 150, { style: 'deck4' }).flat(384).put('spring', -22, 0, { power: 10.4, vx: 2.4 });
  g = L.run(x + 380, y, { style: 'deck4' }); g.flat(500).put('vent', -210, 0, { period: 150 }).put('flame', -60).flat(200).put('rocks', -90, 0, { h: 210, period: 130, hot: true }).to(260, 50).flat(420).put('bolt', -260, 34).put('bolt', -210, 34).put('goal', 0).flat(720);
  L.zone('beach', a, g.x - 720, 'careful');
}

export default {
  id: 'burning-peak', number: 2, name: 'The Burning Peak', theme: 'mountain', music: 'level2', chaseMusic: 'chase', par: 6, climb: [6500, 3300, 11200], build,
  hints: [[60, 420, P => `In the air, hold ${P('up')} and press ${P('homing')} to dash straight up`]],
};
