// The characters: sheets made from the sprite kits by `npm run heroes`, drawn at half size because the kits have twice the game's resolution.
// Every clip of a kit can be drawn under the kit's own name: 'flash.armor_on', 'zean.glide_front', 'keenara.rope_swing' (all of them: SPRITES.md).
// Below are the names the game itself uses, and which clip each one plays. To give a pose another clip, change it here and nowhere else.
//   clip: a clip of the kit      cells: or single cells of the kit's sheet      fps, loop, loopStart: only where they differ from the kit
//   stride: ground covered per frame in game pixels, so that feet do not slide (a walker that moves v pixels a step adds v to its clock)
//   at: the point of the 192x144 cell that lies on the character's middle; the ground is 20 game pixels below it, 14 for a ball
export const SCALE = 0.5;
const MIDDLE = [96, 80], BALL = [96, 92];
export const POSES = {
  flash: {
    idle: { clip: 'stand' }, bored: { clip: 'original_look_front', fps: 4, loopStart: 2 }, lookup: { clip: 'look_up' }, crouch: { clip: 'original_crouch' },
    walk: { clip: 'walk', stride: 3.5 }, run: { clip: 'run' }, sprint: { clip: 'original_dash' }, skid: { clip: 'original_brake' }, push: { clip: 'original_push' }, balance: { clip: 'original_balance' },
    ball: { clip: 'original_spin', at: BALL }, spindash: { clip: 'original_roll', at: BALL }, homing: { clip: 'original_spin_dash', at: [81, 88] },
    spring: { clip: 'original_rise' }, fall: { clip: 'original_jump' }, hurt: { clip: 'original_hurt', loop: true }, dead: { clip: 'original_arms_raised' },
    shoot_stand: { clip: 'original_cannon_fire', loop: false }, shoot_run: { clip: 'original_cannon_run' }, shoot_sprint: { clip: 'original_cannon_dash' }, shoot_air: { clip: 'original_cannon_stride', loop: false }, shoot_crouch: { clip: 'original_cannon_crouch' },
    victory: { clip: 'original_cannon_raise', fps: 6 }, nod: { cells: [0, 64, 65, 66, 67, 0], fps: 8, loop: false },
    // the same in his winged armor (level 6): the pose's name with a_ in front
    a_idle: { clip: 'stand_armored' }, a_bored: { clip: 'stand_armored' }, a_lookup: { clip: 'look_up_armored' }, a_crouch: { clip: 'look_down_armored' }, a_walk: { clip: 'walk_armored', stride: 3.5 }, a_run: { clip: 'run_armored' }, a_sprint: { clip: 'run_armored', fps: 22 }, a_skid: { clip: 'silver_brake' }, a_push: { clip: 'walk_armored' }, a_balance: { clip: 'stand_armored' },
    a_ball: { clip: 'silver_spin', at: BALL }, a_spindash: { clip: 'silver_roll', at: BALL }, a_homing: { clip: 'silver_spin_dash', at: [81, 88] }, a_spring: { clip: 'flight_side_climb', at: [97, 76] }, a_fall: { clip: 'hover_armored', at: [96, 78] }, a_climb: { clip: 'flight_side_climb', at: [97, 76] }, a_glide: { clip: 'flight_side_level', at: [97, 76] }, a_hurt: { clip: 'silver_hurt', loop: true }, a_dead: { clip: 'silver_arms_raised' },
    a_shoot_stand: { cells: [24], fps: 8 }, a_shoot_run: { clip: 'run_armored' }, a_shoot_sprint: { clip: 'run_armored', fps: 22 }, a_shoot_air: { clip: 'flight_side_level', at: [97, 76] }, a_shoot_crouch: { cells: [24], fps: 8 }, a_victory: { clip: 'look_up_armored' },
  },
  zean: { idle: { clip: 'stand' }, walk: { clip: 'walk', stride: 3.5 }, greet: { cells: [0, 64, 65, 66, 67, 0], fps: 8, loop: false } },
  foxina: { idle: { clip: 'stand' }, walk: { clip: 'walk', stride: 4 }, greet: { clip: 'arms_crossed' } },
  keenara: { idle: { clip: 'stand' }, walk: { clip: 'walk', stride: 4 }, greet: { clip: 'ready_stance' } },
};

/** Adds one character to the game's animations: every clip of the kit, then the game's own poses. */
export async function loadHero(assets, name) {
  const dir = 'img/sprites/heroes/'; let d; try { d = await (await fetch(`${dir}${name}.json`)).json(); } catch { console.warn('no sprites for', name); return; }
  const img = 'hero_' + name; assets.images[img] = await assets.image(`${dir}${name}.png`);
  const frame = (c, [x, y]) => { const f = d.frames[d.cells[c]]; return [f[0], f[1], f[2], f[3], f[4] + x - 96, f[5] + y - 120]; };
  const make = ({ clip, cells, at = MIDDLE, ...o }) => {
    const k = d.clips[clip] ?? { cells, ms: 125, loop: true }, list = cells ?? k.cells, ms = o.stride ? o.stride * 1000 / 60 : o.fps ? 1000 / o.fps : k.ms, a = { img, scale: SCALE, loop: o.loop ?? k.loop, loopStart: o.loopStart, frames: list.map(c => frame(c, at)), cells: list };
    if (Array.isArray(ms)) { let t = 0; const all = ms.reduce((p, q) => p + q, 0); a.fps = ms.length * 1000 / all; a.ends = ms.map(v => (t += v) / 1000 * a.fps); } else a.fps = 1000 / ms;      // frames of uneven length: where each one ends, counted in average frames
    return a;
  };
  for (const k in d.clips) assets.anims[`${name}.${k}`] = make({ clip: k });
  for (const k in POSES[name]) assets.anims[`${name}.${k}`] = make(POSES[name][k]);
  if (d.shots) assets.shots[name] = d.shots;      // where a shot leaves the hand: cell -> [x, y from the origin at the feet, angle, 1 = fires on this frame], in kit pixels
  if (name === 'flash') { const f = frame(0, MIDDLE), x = 96 - 23 - (96 - f[4]), y = 0; assets.anims['hud.life'] = { img, scale: SCALE, fps: 1, loop: true, frames: [[f[0] + x, f[1] + y, 55, 47, 0, 0]] }; }      // his head, for the lives
}
