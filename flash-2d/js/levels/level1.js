// Level 1: the ruins of Cosmic City. Fast stretches and careful ones take turns:
//   start > FAST A > careful A (broken overpass) > FAST B > careful B (inside the fallen tower)
//   > FAST C (the long drop) > careful C (crane yards) > FAST D > careful D (gauntlet) > wizard
// In the fast stretches there is always ground under you and nothing hostile on the main line.
// Units are pixels, y grows downward. A jump clears about 90, a double jump about 155.

/** A gutted office floor in mid-air: glass at both ends, desks long gone. */
function office(L, x, y, w) { L.interior(x, y - 150, w, 152); L.slab(x, y, w, 56, { style: 'deck' }).put('pane', -w / 2, 0, { h: 124 }); L.put('pane', x + 10, y, { h: 124 }); L.put('pane', x + w - 10, y, { h: 124 }); L.slab(x - 16, y - 150, w + 32, 26); }

function build(L) {
  // ------------------------------------------------------------------ start
  let g = L.run(0, 1500);
  g.flat(150).put('start').flat(330).to(260, -56).flat(150).put('bolt', -70, 36).to(300, 76).flat(300).put('crawler', -120, 0, { range: 60 })
    .to(220, -40).flat(260).put('crate', -150).put('crate', -122, 0, { bolt: true }).to(260, 40).flat(320).put('crawler', -190, 0, { range: 50 }).put('crawler', -90, 0, { range: 40 })
    .put('beacon', 0, 0, { id: 'a0' });
  let a = g.x;

  // ------------------------------------------------------------------ FAST A: the highway comes down
  g.look('deck2', 'bottom').flat(170).put('booster', -30, 0, { power: 11 }).to(560, 300).flat(170).loop(104, 40).flat(120).pad(12.5).flat(420)
    .put('crawler', -210, 0, { range: 0 }).put('crawler', -160, 0, { range: 0 }).put('crawler', -110, 0, { range: 0 }).waves(1050, 2, 112).put('bolt', -525, 40).flat(120);
  const eA = { x: g.x, y: g.y };
  // High line: a bridge that breaks up behind you, a leap through an office block, the corkscrew
  L.bridge(eA.x, eA.y).pad(12, 60).to(460, 70).waves(820, 2, 46).to(380, -80).pad(12.5).ramp(220, -50);
  let u = L.runs.at(-1); const officeA = { x: u.x + 250, y: u.y - 6, w: 760 };
  office(L, officeA.x, officeA.y, officeA.w);
  L.rail(officeA.x + officeA.w + 90, officeA.y + 34).land(420, 170).flat(90).twist(700).flat(150).loop(108, 38).flat(170).pad(12).waves(820, 1, 110).put('bolt', -410, 128).ramp(280, -130); u = L.runs.at(-1);
  // Low road, all the way underneath
  g = L.run(eA.x - 60, eA.y + 260, { style: 'deck2' });
  g.flat(480).pad(11.5).to(560, 110).flat(150).loop(100, 38).flat(240).put('bolt', -60, 34).waves(1200, 2, 92).to(520, -90).flat(150).pad(12.5).flat(360).put('crawler', -190, 0, { range: 0 }).put('crawler', -130, 0, { range: 0 }).loop(124, 44).flat(220)
    .put('spring', -40, 0, { power: 12, vx: 8 }).to(620, 150);
  while (g.x < u.x + 1000) g.to(460, 90).to(460, -90);
  g.flat(320);
  L.zone('fast A', a, g.x - 120, 'fast');

  // ------------------------------------------------------------------ careful A: the broken overpass
  let y = g.y; a = g.x;
  g.look('deck', 'bottom').flat(260).put('beacon', -200, 0, { id: 'a1' }).flat(330).put('sentry', -90).put('crate', -230).flat(60);
  L.put('crumble', g.x + 78, y + 4);
  g = L.run(g.x + 156, y); g.flat(200).put('spikes', -20, 0, { n: 2 }).flat(170).put('hornet', -160, 74).put('bolt', -20, 30);
  // A long hole: crumbling slabs low, a chain of hornets high
  let x = g.x;
  L.put('crumble', x + 84, y - 8); L.put('crumble', x + 214, y - 34); L.put('crumble', x + 344, y - 8);
  L.put('diver', x + 214, y - 168);
  L.put('hornet', x - 60, y - 112); L.put('hornet', x + 60, y - 150); L.put('hornet', x + 180, y - 176); L.put('hornet', x + 300, y - 190);
  L.slab(x + 380, y - 178, 260, 44).put('bolt', -170, 26).put('bolt', -110, 26).put('sentry', -40, 0, { range: 20 });
  L.slab(x + 740, y - 210, 220, 44).put('mine', -110, 46).put('bolt', -30, 26);
  g = L.run(x + 430, y); g.flat(420).put('bulwark', -170, 0, { range: 60 }).flat(140);
  L.run(g.x, y - 74).flat(300).put('sentry', -120).put('crate', -30, 0, { bolt: true }).flat(80);
  g = L.runs.at(-1); x = g.x; const y2 = g.y;
  L.put('platform', x + 170, y2 + 6, { ax: 92, period: 270 });
  L.put('wizard', x + 420, y2 - 104, { at: x - 60, shots: 3 });
  g = L.run(x + 340, y2 + 20); g.flat(300).put('spikes', -190).put('crawler', -80, 0, { range: 50 }).to(280, 54).flat(220).put('beacon', -110, 0, { id: 'b0' });
  L.zone('careful A', a, g.x, 'careful');

  // ------------------------------------------------------------------ FAST B: up the wall, into the tubes
  a = g.x;
  g.look('deck2', 'bottom').flat(160).put('booster', -30, 0, { power: 11.5 }).to(760, 380).flat(160).loop(108, 40).flat(250).loop(130, 46).flat(280).put('bolt', -110, 34).pad(12.5).flat(380).put('crawler', -200, 0, { range: 0 }).put('crawler', -145, 0, { range: 0 }).put('crawler', -90, 0, { range: 0 })
    .waves(1250, 2, 120).flat(200);
  const foot = { x: g.x, y: g.y };
  // Straight up the face of a tower block, across its roof and into the transit tube
  const wall = L.rail(foot.x - 2, foot.y - 1, { joinL: true }); wall.pad(14.5, 20).flat(60).arc(150, 90).pad(13.5, 0).ahead(230).pad(13.5, 0).ahead(230).pad(13, 0).ahead(120).arc(74, -90).flat(560).put('bolt', -330, 34).put('pane', -430, 0, { h: 88, kind: 'fence' }).pad(13).flat(80);
  L.facade(foot.x + 208, wall.y, 640, foot.y - wall.y + 500);
  const t1 = L.tube(wall.x + 26, wall.y - 26, 14.5); t1.flat(120).arc(190, -62).ahead(260).arc(170, 118).ahead(120).arc(150, -100).ahead(200).arc(130, -330).ahead(60).arc(190, 44).flat(260);
  const out = L.rail(t1.x + 130, t1.y + 70); out.flat(420).put('bolt', -190, 34).to(460, 120).pad(12).flat(60).twist(760, 1).flat(140).loop(96, 36).flat(160).to(420, -120).pad(12.5).flat(70).ramp(280, -140);
  // Low road: starts under the foot of the wall
  g = L.run(foot.x - 40, foot.y + 12, { style: 'deck2' });
  g.flat(700).pad(12).to(560, 160).flat(150).loop(112, 42).flat(260).put('bolt', -90, 34).waves(1400, 2, 110).flat(140).pad(12.5).loop(136, 48).flat(300).to(700, -130).flat(160).pad(12).flat(400).put('crawler', -210, 0, { range: 0 }).put('crawler', -150, 0, { range: 0 }).waves(1100, 2, 90);
  while (g.y < out.y + 190) g.to(420, 130).flat(60);
  while (g.x < out.x + 1000) g.to(440, 80).to(440, -80);
  g.flat(300);
  L.zone('fast B', a, g.x - 120, 'fast');

  // ------------------------------------------------------------------ careful B: inside the fallen tower
  a = g.x; y = g.y;
  g.look('deck', 'bottom').flat(240).put('beacon', -160, 0, { id: 'b1' });
  const tx = g.x; // the tower lies on its side: a corridor, then its lift shaft
  g.flat(300).put('gate', -60, 0, { h: 128, period: 150 }).flat(200).put('spikes', -90).flat(240).put('bulwark', -90, 0, { range: 70 }).flat(200).put('gate', -20, 0, { h: 128, period: 140, phase: 0.5 })
    .flat(90).put('gate', 0, 0, { h: 128, period: 140, phase: 0 }).flat(190).put('sentry', -40, 0, { range: 20 }).flat(70);
  const shaft = { x: g.x, w: 460 };
  L.slab(tx + 60, y - 192, shaft.x - tx - 60, 64);                       // roof of the corridor
  L.interior(tx + 60, y - 192, shaft.x + shaft.w - tx - 60, 200);
  g.flat(shaft.w);
  // Low way out (the crates stand a little proud of the wall, so a jump meets them too): smash the crates in the far wall and take the service tunnel
  const topB = y - 640;
  L.interior(shaft.x, topB - 40, shaft.w, 660);
  L.slab(shaft.x - 90, topB + 90, 90, y - 192 - topB - 90 + 16);              // left wall of the shaft
  L.slab(shaft.x + shaft.w, topB, 340, y - 122 - topB);                  // right wall, with a gap at the foot
  L.put('crate', shaft.x + shaft.w + 8, y); L.put('crate', shaft.x + shaft.w + 8, y - 28); L.put('crate', shaft.x + shaft.w + 8, y - 56); L.put('crate', shaft.x + shaft.w + 8, y - 84);
  // The climb
  L.put('spring', shaft.x + 70, y, { power: 9.4, vx: 0 });
  L.slab(shaft.x + 150, y - 126, 130, 26, {}).put('mine', 70, 52);
  L.slab(shaft.x + 350, y - 200, 110, 26, {}).put('bolt', -56, 26);
  L.put('platform', shaft.x + 190, y - 262, { ax: 80, period: 300 });
  L.slab(shaft.x, y - 330, 120, 26, {}).put('sentry', -80, 0, { range: 14 });
  L.put('hornet', shaft.x + 210, y - 390, { ax: 20 });
  L.slab(shaft.x + 250, y - 404, 120, 26, {});
  L.put('mine', shaft.x + 160, y - 452, { ax: 50 });
  L.put('platform', shaft.x + 80, y - 470, { ay: 50, period: 230 });
  L.slab(shaft.x + 190, y - 560, 110, 26, {}).put('bolt', -56, 26);
  L.put('platform', shaft.x + 385, y - 590, { ay: 44, period: 210 });
  const topRun = L.runs.find(r => r.x === shaft.x + shaft.w + 340 && Math.abs(r.y - topB) < 1);
  topRun.put('beacon', -250, 0, { id: 'c0' });
  L.put('wizard', topRun.x + 90, topB - 96, { at: shaft.x + shaft.w + 20, shots: 3 });
  // Tunnel: a short roll in the dark that meets the big drop further on
  g.flat(340);
  L.interior(shaft.x + shaft.w, y - 122, 340, 130);
  L.zone('careful B', a, g.x, 'careful');

  // ------------------------------------------------------------------ FAST C: the long drop
  a = g.x;
  const low = g; // the tunnel road
  low.look('deck2', 'bottom').flat(200).pad(11).to(560, 90);
  // Off the roof and straight down the side of the building, faster and faster
  const hi = L.rail(topRun.x, topB, { joinL: true }); hi.flat(330).pad(10.5, -60).arc(110, -90); const fall = low.y - 5 - hi.y - 230; hi.pad(12.5, 0).ahead(fall / 2).pad(14, 0).ahead(fall / 2).arc(230, 90).flat(40);
  L.facade(topRun.x - 20, topB, 460, low.y - topB + 500);
  // and straight into the valley
  low.flat(620).pad(15).waves(900, 2, 90).put('bolt', -450, 38).flat(120).loop(140, 48).flat(180).pad(14).flat(420).put('crawler', -230, 0, { range: 0 }).put('crawler', -175, 0, { range: 0 }).put('crawler', -120, 0, { range: 0 }).to(700, 210).flat(150).loop(112, 40).flat(240).to(520, -110).flat(120).pad(14);
  g = low; const eC = { x: g.x, y: g.y };
  g.look('deck2', 46).ramp(280, -70);
  // High line: two office blocks back to back, then the coaster
  const o1 = { x: g.x + 260, y: g.y - 40 }; office(L, o1.x, o1.y, 620); L.rail(o1.x + 700, o1.y + 26).to(240, 60).pad(12.5).ramp(220, -52); u = L.runs.at(-1); office(L, u.x + 220, u.y - 10, 700);
  L.rail(u.x + 1010, u.y + 40).land(420, 190).waves(900, 2, 90).put('bolt', -450, 40).flat(100).twist(640).flat(120).loop(100, 38).flat(160).to(420, -120).pad(12).ramp(260, -120); u = L.runs.at(-1);
  g = L.run(eC.x - 50, eC.y + 250, { style: 'deck2' });
  g.flat(640).pad(12).waves(1300, 2, 104).put('bolt', -650, 36).to(560, 150).flat(150).loop(128, 44).flat(240).pad(12.5).flat(400).put('crawler', -210, 0, { range: 0 }).put('crawler', -150, 0, { range: 0 }).to(700, -140).flat(180).loop(104, 40).flat(260);
  while (g.x < u.x + 1000) g.to(440, 80).to(440, -80);
  g.flat(280);
  L.zone('fast C', a, g.x - 120, 'fast');

  // ------------------------------------------------------------------ careful C: the crane yards
  a = g.x; y = g.y;
  g.look('deck', 'bottom').flat(300).put('beacon', -200, 0, { id: 'c1' }).flat(260).put('bomber', -60, 150, { range: 130 }).flat(120).put('spikes', -60).flat(150).put('crawler', -80, 0, { range: 40 });
  x = g.x;
  // Upper way: cranes and hornets. Lower way: a catwalk with company
  L.put('spring', x - 24, y, { power: 11, vx: 2 });
  L.slab(x + 90, y - 176, 170, 30, {}).put('bolt', -90, 26);
  L.put('hornet', x + 350, y - 214); L.put('hornet', x + 462, y - 232); L.put('hornet', x + 574, y - 222); L.put('hornet', x + 686, y - 236);
  L.slab(x + 770, y - 206, 190, 30, {}).put('mine', -100, 40).put('bolt', -26, 26);
  L.put('platform', x + 1070, y - 196, { ax: 80, period: 260 });
  L.slab(x + 1190, y - 214, 200, 30, {}).put('sentry', -60, 0, { range: 20 });
  L.put('platform', x + 110, y + 26, { ay: 46, period: 220 });
  const cat = L.run(x + 200, y + 60, { fill: 'bottom' });
  cat.flat(300).put('sentry', -70, 0, { range: 24 }).put('spikes', -190).flat(120);
  L.put('crumble', cat.x + 74, y + 52); L.put('diver', cat.x + 110, y - 90); L.put('crumble', cat.x + 196, y + 30);
  const cat2 = L.run(cat.x + 272, y + 60, { fill: 'bottom' });
  cat2.flat(360).put('bulwark', -130, 0, { range: 60 }).put('spikes', -260).flat(110).put('diver', 0, 150);
  L.put('platform', cat2.x + 120, y + 40, { ax: 60, period: 200 });
  L.put('wizard', cat2.x + 470, y - 116, { at: cat2.x - 40, shots: 4 });
  g = L.run(cat2.x + 240, y);
  g.flat(330).put('bomber', -120, 150, { range: 120 }).put('gate', -60, 0, { h: 116, period: 150 }).flat(260).put('bulwark', -110, 0, { range: 40 }).flat(200).put('beacon', -90, 0, { id: 'd0' }).put('bolt', -30, 34);
  L.zone('careful C', a, g.x, 'careful');

  // ------------------------------------------------------------------ FAST D: over the pyramid
  a = g.x;
  g.look('deck2', 'bottom').flat(180).put('booster', -40, 0, { power: 12.5 }).to(700, 340).flat(140).loop(112, 42).flat(230).pad(13).flat(400).put('crawler', -220, 0, { range: 0 }).put('crawler', -165, 0, { range: 0 }).put('crawler', -110, 0, { range: 0 }).waves(900, 1, 130).put('bolt', -450, 150).flat(160);
  const base = { x: g.x, y: g.y };
  // A pyramid is parked across the road. Run up one side and down the other
  const pyr = L.rail(base.x - 2, base.y - 1, { style: 'pyr', joinL: true }); pyr.pad(14.5, 20).flat(70).arc(210, 45).pad(14, 0).ahead(260).pad(14, 0).ahead(260).pad(13.5, 0).ahead(140).arc(96, -90).pad(13, 0).ahead(330).ahead(330).arc(230, 72).ahead(70);
  { const top = pyr.minXY().top, k = pyr.py.indexOf(top); L.pyramid(pyr.px[k], top - 16, base.y - 56, top + 9); }
  const t2 = L.tube(pyr.x + 300, pyr.y - 150, 15); t2.flat(100).arc(150, 60).ahead(120).arc(170, -120).ahead(200).arc(150, 150).ahead(40).arc(140, -90).flat(240);
  const fly = L.rail(t2.x + 120, t2.y + 60); fly.flat(360).put('bolt', -150, 34).to(420, 110).pad(12).flat(50).twist(820, 1).flat(120); 
  const last = L.bridge(fly.x, fly.y); last.pad(12.5, 60).to(420, 60).waves(900, 2, 52).to(360, -70).ramp(220, -110);
  g = L.run(base.x - 40, base.y + 12, { style: 'deck2' });
  g.flat(1500).pad(12).to(620, 170).flat(150).loop(100, 38).flat(220).loop(100, 38).flat(220).loop(100, 38).flat(280).put('bolt', -90, 34).pad(12.5).flat(420).put('crawler', -210, 0, { range: 0 }).put('crawler', -150, 0, { range: 0 }).waves(1400, 2, 116).to(620, -120).flat(150).pad(12.5).loop(140, 48).flat(260).waves(1000, 2, 88);
  while (g.x < last.x + 1000) g.to(440, 80).to(440, -80);
  g.flat(300);
  L.zone('fast D', a, g.x - 120, 'fast');

  // ------------------------------------------------------------------ careful D: the gauntlet
  a = g.x; y = g.y;
  g.look('deck', 'bottom').flat(260).put('beacon', -160, 0, { id: 'd1' }).flat(300).put('sentry', -150).put('bulwark', -50, 0, { range: 40 }).flat(120).put('spikes', -30);
  x = g.x;
  L.put('crumble', x + 80, y - 20); L.put('crumble', x + 196, y - 74); L.put('mine', x + 196, y - 156, { ax: 40 }); L.put('crumble', x + 312, y - 128);
  L.put('hornet', x + 90, y - 112); L.put('hornet', x + 330, y - 224);
  g = L.run(x + 384, y - 150);
  g.flat(280).put('gate', -120, 0, { h: 120, period: 130 }).put('bolt', -30, 34).flat(120).put('spikes', -20);
  L.put('platform', g.x + 120, g.y + 10, { ay: 60, period: 210 }); L.put('platform', g.x + 260, g.y - 10, { ay: 60, period: 210, phase: 0.5 });
  L.put('diver', g.x + 190, g.y - 160);
  L.put('wizard', g.x + 560, g.y - 100, { at: g.x - 60, shots: 4 });
  g = L.run(g.x + 340, g.y);
  g.flat(300).put('crawler', -200, 0, { range: 40 }).put('mine', -80, 44).flat(260).put('bulwark', -110, 0, { range: 50 }).put('sentry', -30, 0, { range: 14 }).flat(160).to(420, 120).flat(260).put('beacon', -120, 0, { id: 'e0' });
  L.zone('careful D', a, g.x, 'careful');

  // ------------------------------------------------------------------ the wizard
  g.put('bolt', -40, 34).put('bolt', 10, 34).flat(260).to(300, 60).flat(420).put('arena', 0, 0, { offset: 100 }).flat(700);
}

export default {
  id: 'cosmic-ruins', number: 1, name: 'Ruins of Cosmic City', backdrop: 'cosmic-city-attacked', music: 'level1', bossMusic: 'boss', build,
  bossName: "Zeatoe's Wizard",
  /** Short how-to lines: from x, to x, words for whatever controls are in use. */
  hints: [[60, 470, P => `Press ${P('jump')}, then press it again in the air to go higher`],
    [520, 1130, () => 'Pick up lightning bolts. Each one saves you from a hit'],
    [1160, 1480, P => `Hold ${P('down')} while running to roll through drones`],
    [1500, 1900, P => `Hold ${P('down')}, tap ${P('jump')} to charge, let go to spin dash`],
    [1960, 2560, P => `${P('shoot')} fires your arm laser`],
    [11780, 12250, P => `In the air, ${P('homing')} dashes at the nearest drone. Hold a direction to aim it`]],
};
