// How a level looks: its backdrop, ground, plants or wreckage, and what rushes past the lens at speed.
import { Backdrop } from './background.js';
import { MountainBackdrop } from './mountain.js';
import { CavernBackdrop } from './cavern.js';
import { CoastBackdrop } from './coast.js';
import { Skyline } from './skyline.js';

const INK = '#0a0713';

const city = {
  async load(assets, def) { this.back = new Backdrop(def.backdrop); await this.back.load(assets); return assets.tex; },
  sky(g, W, s) { this.back.draw(g, W, s.camX, 170 + (s.base - s.camY) * 0.62, s.along, s.t); },
  names: {},
  props: {
    gap: [80, 150, 130, 260],
    deck: ['prop.lamp_broken', 'prop.car_wreck', 'prop.rubble_small', 'prop.rubble_big', 'prop.rebar', 'prop.sign_bent', 'prop.tree_burnt', 'prop.pillar_broken', 'prop.statue_broken', 'prop.barricade', 'prop.poster_wall', 'prop.rubble_small', 'fire', 'prop.billboard'],
    deck2: ['prop.lamp', 'prop.lamp_broken', 'prop.antenna', 'prop.pipe_stack', 'prop.hovercar_wreck', 'prop.sign_bent', 'prop.billboard', 'prop.rubble_small', 'prop.lamp', 'fire'],
    hang: ['prop.cable_hang', 'prop.chain_hang'],
  },
  smash: ['#b66d24', '#916d48', '#6d4824', '#dab691'],
  motes: () => 1,
  /** Dark girders close to the lens. */
  near(g, x, h) {
    g.fillStyle = INK;
    if (h < 0.4) { g.fillRect(x, 0, 13, 224); g.fillRect(x + 34, 0, 9, 224); for (let y = -20; y < 230; y += 46) { g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + 36, y + 40); g.lineTo(x + 36, y + 46); g.lineTo(x + 10, y + 6); g.fill(); } }
    else if (h < 0.7) { g.fillRect(x, 60, 7, 164); g.fillRect(x, 60, 74, 6); g.fillRect(x + 60, 60, 16, 12); g.fillRect(x + 7, 96, 26, 4); }
    else { g.fillRect(x - 40, 0, 210, 9); g.fillRect(x, 0, 8, 34); g.fillRect(x + 96, 0, 6, 52); }
  },
};

// ---- level 5: the same city fifty years earlier, whole and at its best
const light = {
  ...city,
  async load(assets) { this.back = new Skyline(); const names = ['deck', 'deck2', 'fill', 'fill2', 'rail', 'side', 'under', 'interior', 'facade']; const [, t] = await Promise.all([this.back.load(assets), assets.textures(Object.fromEntries(names.map(n => [n, 'n_' + n])))]); const tex = { ...assets.tex }; for (const k in t) if (t[k]) tex[k] = t[k]; return tex; },
  props: {
    gap: [70, 130, 120, 240],
    deck: ['n.lamp', 'n.tree', 'n.bench', 'n.fountain', 'n.cypress', 'n.kiosk', 'n.statue', 'n.hedge', 'n.lamp2', 'n.umbrella', 'n.parked', 'n.flag', 'n.planter', 'n.tree', 'n.board', 'n.pillar', 'n.parked2'],
    deck2: ['n.lamp', 'n.board', 'n.sign', 'n.antenna', 'n.planter', 'n.lamp', 'n.flag', 'n.pillar', 'n.cypress', 'n.lamp2'],
    small: ['n.flowers', 'n.grass', 'n.bollard', 'n.flowers2', 'n.grass'], deck2small: ['n.bollard'],
    hang: ['n.banner_hang', 'n.lantern_hang', 'n.plant_hang'],
  },
  smash: ['#ffffff', '#dadaff', '#91b6da', '#ffda91'],
  motes: () => 0,
  near: null,      // nothing dark in front of the lens: it is a bright place
};

const mountain = {
  async load(assets, def) {
    this.back = new MountainBackdrop(); this.def = def;
    const [, tex] = await Promise.all([this.back.load(assets), assets.textures({ deck: 'm_deck', fill: 'm_fill', deck2: 'm_deck2', fill2: 'm_fill2', deck3: 'm_deck3', fill3: 'm_fill3', deck4: 'm_deck4', fill4: 'm_fill4', rail: 'm_rail', side: 'm_side', side2: 'm_side2', side3: 'm_side3', side4: 'm_side4', under: 'm_under', interior: 'm_interior', facade: 'm_facade', plank: 'm_plank', ribbon: 'm_ribbon', log: 'm_log', logf: 'm_logf', rocky: true })]);
    for (const k of ['3', '4']) { tex['deck' + k] ??= tex.deck; tex['fill' + k] ??= tex.fill; } return tex;
  },
  view(s) { const [y0, y1, y2] = this.def.climb, foot = s.past ? y2 : y0; return { ...s, alt: Math.max(0, Math.min(1, (foot - s.camY) / (foot - y1))) }; },
  sky(g, W, s) { this.back.draw(g, W, this.view(s)); },
  names: Object.fromEntries(['spring.idle', 'spring.fire', 'booster.on', 'platform.move', 'platform.crumble', 'platform.debris', 'spikes.up', 'crate', 'goal', 'goal.win', 'boulder', 'flame', 'flame_wide', 'vent.idle', 'vent.warn', 'vent.fire'].map(n => [n, 'm.' + n])),
  props: {
    gap: [54, 120, 60, 150],
    deck: ['m.pine_small', 'm.tree_wind', 'm.bush', 'm.rock_big', 'm.fern', 'm.pine_big', 'm.stump', 'm.log', 'm.ruin', 'm.mushrooms', 'm.tree_round', 'm.cairn'],
    deck2: ['m.pine_big', 'm.tree_round', 'm.pine_small', 'm.bush', 'm.fern', 'm.pine_big', 'm.reeds', 'm.log', 'm.tree_round', 'm.ruin'],
    deck3: ['m.tree_wind', 'm.cairn', 'm.snowrock', 'm.rock_big', 'm.tree_dead', 'm.snowrock', 'm.rock_small'],
    deck4: ['m.palm', 'm.driftwood', 'm.palm', 'm.reeds', 'm.rock_big', 'm.shell'],
    small: ['m.grass', 'm.flowers', 'm.fern', 'm.grass', 'm.mushrooms', 'm.rock_small', 'm.grass'], deck3small: ['m.grass', 'm.rock_small', 'm.snowrock'], deck4small: ['m.shell', 'm.driftwood', 'm.reeds', 'm.shell'],
    burnt: { deck: ['m.pine_burnt', 'm.tree_dead', 'm.pine_fire', 'm.stump', 'm.rock_big'], deck2: ['m.pine_burnt', 'm.pine_fire', 'm.pine_burnt', 'm.tree_dead', 'm.log', 'm.pine_fire'], deck3: ['m.tree_dead', 'm.rock_big', 'm.cairn'], deck4: ['m.palm', 'm.driftwood'], small: ['m.grass', 'm.rock_small', 'm.stump'] },
    cave: ['m.rock_big', 'm.mushrooms', 'm.rock_small', 'm.mushrooms', 'm.stump', 'm.rock_big'],
    hang: ['m.vine_hang', 'm.moss_hang', 'm.crystal_hang'], trail: ['m.vine_hang', 'm.moss_hang', 'm.vine_hang'], root: 'm.vineroot',
  },
  smash: ['#916d48', '#6d4824', '#48912a', '#b6916d'],
  /** Ash and embers on the air. */
  motes: () => 1,
  /** Drawn over the ground and Flash: the jet as it passes overhead. */
  front(g, W, s) { this.back.front?.(g, W, this.view(s)); },
};

const CAVE = ['spring.idle', 'spring.fire', 'platform.move', 'platform.crumble', 'platform.debris', 'spikes.up', 'raft', 'pillar', 'crystal', 'crystal_bits', 'crystal_grow', 'stal', 'stal_big', 'stal_stub', 'stal_big_stub', 'stal_bits', 'stal_burst', 'steam.idle', 'steam.warn', 'steam.near', 'steam.fire', 'poison_top', 'poison_body', 'poison_bubble', 'poison_splash', 'ring', 'drip', 'drop'];
const cavern = {
  async load(assets, def) {
    this.back = new CavernBackdrop(); this.def = def; this.mood = null;
    const [, tex] = await Promise.all([this.back.load(assets), assets.textures({ deck: 'c_deck', fill: 'c_fill', deck2: 'c_deck2', fill2: 'c_fill2', roof: 'c_roof', roof2: 'c_roof2', wall: 'c_wall', wall2: 'c_wall2', side: 'c_side', under: 'c_under', rocky: true })]); return tex;
  },
  /** The light follows how far along the way Flash is, not where on the map. */
  view(s) { const w = s.world, P = w.level.path, p = w.player, H = w.level.hall; this.prog = P.along(p.x, p.y, this.last === w ? this.prog : null); this.last = w; const m = Math.max(0, Math.min(1, this.prog / P.len / 0.9)); this.mood = this.mood === null ? m : this.mood + Math.max(-0.004, Math.min(0.004, m - this.mood)); return { ...s, mood: this.mood, glow: w.ending?.glow ?? 0, boss: !!H && s.camX + 200 > H.x0 && p.x > H.x0 }; },
  sky(g, W, s) { this.seen = this.view(s); this.back.draw(g, W, this.seen); },
  names: Object.fromEntries(CAVE.map(n => [n, 'c.' + n])),
  props: {
    gap: [70, 150, 70, 150], dry: true,
    deck: ['c.stag_mid', 'c.rock_big', 'c.stag_big', 'c.shrooms', 'c.rock_small', 'c.stag_small', 'c.fossil', 'c.stag_mid', 'c.lamp', 'c.moss'],
    deck2: ['c.crystal_small', 'c.stag_mid', 'c.crystal_big', 'c.rock_big', 'c.crystal_small', 'c.stag_big', 'c.shrooms', 'c.fossil'],
    small: ['c.pebbles', 'c.moss', 'c.rock_small', 'c.pebbles', 'c.stag_small'], deck2small: ['c.pebbles', 'c.crystal_small', 'c.pebbles', 'c.rock_small'],
    hang: [], roof: ['c.hang_small', 'c.hang_mid', 'c.hang_big', 'c.hang_mid', 'c.root', 'c.hang_crystal'], rooflow: ['c.hang_small', 'c.root', 'c.hang_small', 'c.hang_mid'],
  },
  smash: ['#b66d48', '#91486d', '#6d2424', '#dab691'],
  motes: () => 0.35,
  front(g, W) { if (this.seen) this.back.front?.(g, W, this.seen); },
};

// ---- level 4: the cavern fifty years earlier, and the green coast outside it, in one picture. The mouth is where one gives way to the other
const rough = k => { const v = Math.sin(k * 91.7 + 3.3) * 43758.5; return v - Math.floor(v); }, jagged = y => Math.round(Math.sin(y * 0.041 + 1) * 7 + Math.sin(y * 0.13) * 3 + rough(Math.floor(y / 7)) * 5 + rough(y / 2 | 0) * 2);
const ascent = {
  ...cavern,
  async load(assets, def) { const tex = await cavern.load.call(this, assets, def); this.assets = assets; this.coast = new CoastBackdrop(); const [, g] = await Promise.all([this.coast.load(assets), assets.textures({ deck4: 'g_deck', fill4: 'g_fill', side4: 'g_side' })]); return { ...tex, ...g }; },
  /** From the depths up: the light changes the other way round. By the portal its glow still lies on the walls. */
  view(s) { const v = cavern.view.call(this, s), w = s.world, p = w.player, H = w.level.hall, m = Math.max(0, Math.min(1, 1 - this.prog / w.level.path.len / 0.9)); this.up = this.up === undefined || this.upw !== w ? m : this.up + Math.max(-0.004, Math.min(0.004, m - this.up)); this.upw = w; return { ...v, mood: this.up, boss: p.x > H.x0 && p.y > 2700, glow: Math.max(0, Math.min(0.85, 0.85 - (H.x1 - p.x) / 900)) }; },
  /** Warm light reaching in from the mouth at X, strongest there. */
  daylight(g, W, X, a) { if (a <= 0.01) return; const x0 = Math.max(0, X), G = g.createLinearGradient(x0, 0, x0 + W * 0.8, 70); for (let i = 0; i <= 8; i++) G.addColorStop(i / 8, `rgba(255,228,150,${(a * (1 - i / 8) ** 1.7).toFixed(3)})`); g.fillStyle = G; g.fillRect(x0, 0, W - x0, 224); },
  /** Where the mouth is on the screen, from its middle of the picture outwards. */
  mouth(s) { return Math.round((s.world.level.mouth - s.view.x) * s.view.zoom); },
  sky(g, W, s) {
    const X = this.mouth(s); this.seen = X > W + 30 ? null : this.view(s); this.out = X > -20;
    if (this.out) this.coast.draw(g, W, { ...s, along: 1, alt: 0, camX: s.camX });
    if (!this.seen) return; if (!this.out) { this.back.draw(g, W, this.seen); this.daylight(g, W, X, 0.5 * Math.max(0, 1 + X / 900) * (s.camY < 420 ? 1 : 0)); return; }
    // the cave's back wall ends in a broken edge, with daylight lying on it
    g.save(); g.beginPath(); g.moveTo(W + 2, 0); g.lineTo(X + jagged(0), 0); for (let y = 0; y <= 224; y += 2) { g.lineTo(X + jagged(y), y); g.lineTo(X + jagged(y), y + 2); } g.lineTo(W + 2, 224); g.closePath(); g.clip(); this.back.draw(g, W, this.seen);
this.daylight(g, W, X, 0.5); g.restore();
    for (let y = 0; y < 224; y += 2) { const x = X + jagged(y); g.fillStyle = '#240012'; g.fillRect(x - 1, y, 2, 2); g.fillStyle = '#ffda91'; g.fillRect(x + 1, y, 1, 2); g.fillStyle = '#b6486d'; g.fillRect(x + 2, y, 2, 2); g.fillStyle = '#6d2448'; g.fillRect(x + 4, y, 3 + rough(y) * 3 | 0, 2); }
  },
  names: cavern.names,
  props: { ...cavern.props, deck4: ['g.palm', 'g.bush_flower', 'g.tree_round', 'g.rock_big', 'g.palm', 'g.bush', 'g.driftwood', 'g.fern', 'g.palm_small'], deck4small: ['g.grass', 'g.flowers', 'g.grass', 'g.shell', 'g.flowers2', 'g.grass', 'g.reeds', 'g.rock_small'] },
  motes: w => w.player.x < w.level.mouth ? 0 : 0.35,
  front(g, W, s) {
    if (this.seen) this.back.front?.(g, W, this.seen); const X = this.mouth(s), t = s.t, far = Math.max(0, 1 - Math.max(0, X * -1) / 760);
    // daylight falls in from the left: a glow that can be seen from the last shaft on, and slow beams near the mouth
    if (X < W && far > 0 && s.camY < 360) this.daylight(g, W, X, 0.13 * far * Math.max(0, Math.min(1, (360 - s.camY) / 160)) * (1 + 0.1 * Math.sin(t * 0.7)));
    // butterflies over the grass
    if (this.out && this.assets.has('g.butterfly')) for (let i = 0; i < 7; i++) { const bx = 190 + i * 212 + Math.sin(t * 0.33 + i * 2.1) * 46 + Math.sin(t * 1.7 + i) * 7, by = (s.world.terrain.floorBelow(bx, -200, 600)?.y ?? 90) - 26 - 16 * Math.abs(Math.sin(t * 0.9 + i * 1.3)) + Math.sin(t * 4.3 + i) * 2, x = (bx - s.view.x) * s.view.zoom, y = (by - s.view.y) * s.view.zoom; if (x > -20 && x < W + 20) this.assets.draw(g, 'g.butterfly', t * 9 + i * 3, x, y, { flip: Math.cos(t * 0.33 + i * 2.1) < 0 }); }
  },
};
export const THEMES = { city, mountain, cavern, ascent, light };
