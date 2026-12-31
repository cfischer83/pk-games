// The painted scenes shared by the story and the title screen: which pictures they use, and The Tower on fire.
export const DIR = 'img/story2/';
export const DAY = ['day_sky', 'day_far', 'day_mid', 'day_near', 'tower_day'], RUIN = ['ruin_sky', 'ruin_clouds', 'ruin_far', 'ruin_mid', 'ruin_near', 'tower_ruin'], SKY = ['map_robo', 'map_robo_lights'];
/** The city whole, as it stands behind the title once the past has been put right. */
export const WHOLE = ['fine_sky', 'fine_clouds', 'fine_far', 'fine_mid', 'fine_near', 'tower_day'];
// middle of the deck and its width, in the paintings' own pixels
const DECK = { tower_day: [550, 1010, 690], tower_ruin: [551, 760, 690] };
export async function loadEnv(f) { try { f.env = await (await fetch(DIR + 'env.json')).json(); } catch { f.env = {}; } }
/** Largest picture worth keeping on this screen. Phones and small windows get half size. */
export const bigEnough = () => (screen.height * (devicePixelRatio || 1) < 900 || matchMedia('(pointer: coarse)').matches) ? 2048 : 4096;

/** x, y is the middle of the deck. Returns half the deck's width on screen. */
export function tower(f, name, x, y, s, o = {}) { const [cx, cy, w] = DECK[name], e = f.env[name] || { w: 1100, h: 2600 }; f.img(name, x, y, { ax: cx / e.w, ay: cy / e.h, s, ...o }); return w / 4 * s; }
/** The burning Tower. The fire stands inside the wreck, so the building itself hides its foot and the bare girders show against it. */
export function burning(f, x, y, s, o = {}) {
  const d = o.d ?? 1, a = o.a ?? 1, w = DECK.tower_ruin[2] / 4 * s, u = s / 2; f.glow(x, y - w * 0.5, w * 3, [1, 0.32, 0.06], 0.40 * a * (1 + 0.05 * Math.sin(f.t * 0.7)), { d });
  f.smoke(x, y - w * 0.55, w * 7.2, w * (o.plume ?? 4.6), { seed: 3, wind: o.wind ?? 0.42, base: 0.23, top: 0.62, detail: 2.6, glow: 1.5, d, a, hue: o.hue ?? [0.50, 0.43, 0.50, 1] });
  f.fire(x, y + 50 * u, w * 2.1, w * 1.9, { seed: 2, wind: 0.16, detail: 2.3, d, a }); f.fire(x - w * 0.42, y + 50 * u, w * 1.1, w * 1.1, { seed: 7.7, wind: 0.12, detail: 1.9, d, a }); f.fire(x + w * 0.48, y + 60 * u, w * 0.95, w * 0.95, { seed: 12.1, wind: 0.16, detail: 1.8, d, a });
  tower(f, 'tower_ruin', x, y, s, { d, fog: o.fog }); f.fire(x + 200 * u, y + 66 * u, 150 * u, 210 * u, { seed: 19, wind: 0.2, detail: 1.3, foot: 0.12, d, a });
}
export function ruins(f, t, { cam = [0, 0], z = 1, tx = 60, ty = -108, ts = 0.62, near = true, robo = true } = {}) {
  f.cam = { x: cam[0], y: cam[1], z }; f.img('ruin_sky', 0, -30, { d: 0.12, s: 1 }); if (robo) f.planet(...(([x, y, k]) => [x, y, 150 * k])(f.place(-390, -196, 0.16)), { map: 'map_robo', lamps: 'map_robo_lights', light: [0.75, -0.5, 0.1], rim: [1, 0.4, 0.2, 0.7], spin: 0.2 + t * 0.0012, tilt: 0.25, dark: 0.16, night: 0.9, a: 0.9 }); f.img('ruin_clouds', 0, -30, { d: 0.14, s: 1 });
  f.band(150, 420, [0.9, 0.24, 0.06, 0], [0.9, 0.24, 0.06, 0.34]); f.img('ruin_far', 0, 190, { d: 0.26, fog: [0.45, 0.14, 0.08, 0.22] }); burning(f, tx, ty, ts, { d: 0.36, fog: [0.42, 0.13, 0.08, 0.12] });
  f.smoke(-470, 330, 620, 520, { seed: 21, wind: 0.34, base: 0.12, top: 0.5, d: 0.45, a: 0.9, glow: 0.9, hue: [0.34, 0.28, 0.34, 1] }); f.fire(-470, 340, 170, 170, { seed: 31, d: 0.45, speed: 1.5 }); f.smoke(500, 350, 560, 470, { seed: 44, wind: 0.36, base: 0.12, top: 0.5, d: 0.5, a: 0.9, glow: 0.9, hue: [0.30, 0.25, 0.31, 1] }); f.fire(500, 350, 130, 130, { seed: 37, d: 0.5, speed: 1.6 }); f.img('ruin_mid', 0, 214, { d: 0.5, fog: [0.3, 0.09, 0.07, 0.1] });
  if (near) f.img('ruin_near', 0, 268, { d: 0.95 }); f.embers({ drift: 46, a: 0.9 });
}
/** The same view as ruins(), layer for layer, on a fine day: nothing burns, no Robo Planet, The Tower whole. */
export function whole(f, t, { cam = [0, 0], z = 1, tx = 60, ty = -108, ts = 0.62, near = true } = {}) {
  f.cam = { x: cam[0], y: cam[1], z }; f.img('fine_sky', 0, -30, { d: 0.12, s: 1 }); f.glow(20, -300, 620, [1, 0.97, 0.82], 0.5, { d: 0.12 }); f.img('fine_clouds', Math.sin(t * 0.012) * 70, -30, { d: 0.14, s: 1 }); f.rays(0.52, -0.06, [1, 0.96, 0.78], 0.16);
  f.img('fine_far', 0, 190, { d: 0.26 }); tower(f, 'tower_day', tx, ty, ts, { d: 0.36, fog: [0.72, 0.88, 1, 0.12] }); f.img('fine_mid', 0, 214, { d: 0.5 });
  if (near) f.img('fine_near', 0, 268, { d: 0.95 });
}
