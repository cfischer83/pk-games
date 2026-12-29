// How a level looks: its backdrop, ground, plants or wreckage, and what rushes past the lens at speed.
import { Backdrop } from './background.js';
import { MountainBackdrop } from './mountain.js';
import { CavernBackdrop } from './cavern.js';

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
export const THEMES = { city, mountain, cavern };
