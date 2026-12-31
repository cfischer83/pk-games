// The clear sky over the coast, fifty years before the fire: deep blue overhead paling to the horizon, the sun with a soft halo,
// a few small clean clouds, and gulls. Flat tones only: bands change through a few thin stripes, never through a mesh of dither.
import { Bmp, R, md, rng, puffs } from '../mountain/kit.js';

// deep blue at the top of the picture, through azure to a pale band along the horizon
export const SKY = R('025 136 147 257 367 477 577');
const EDGES = [66, 116, 140, 160, 176, 188];                 // rows where one band gives way to the next
// around an edge: one thin line of the lower colour three rows early, one of the upper colour two rows late
const band = y => { let i = 0; for (const e of EDGES) { const d = y - e; if (d === -3 || (d >= 0 && d !== 2)) i++; else break; } return i; };
// the sun sits in the picture at (SUN.x, SUN.y); the renderer slides the whole sky sideways to put it where it wants
export const SUN = { W: 640, x: 320, y: 124 };

export function makeSky() {
  const W = SUN.W, H = 320, b = new Bmp(W, H), top = SKY.length - 1;
  for (let y = 0; y < H; y++) { const i = band(y), plain = EDGES.filter(e => y >= e).length;
    for (let x = 0; x < W; x++) { const d = Math.hypot(x + 0.5 - SUN.x, (y + 0.5 - SUN.y) * 1.04);
      // the halo lifts the sky a band at a time (and has no stripes in it); the disc itself is white with a warm rim
      b.d[y * W + x] = d < 6.6 ? md('777') : d < 8.2 ? md('776') : d < 31 ? SKY[Math.min(top, plain + (d < 13 ? 3 : d < 21 ? 2 : 1))] : SKY[i]; } }
  return b;
}

const NEAR = R('467 577 677 777'), FAR = R('367 477 577 677');
/** One fair-weather cloud: a row of lit billows on a flat base. */
function cloud(b, r, cx, base, wd, ht, ramp, W) {
  const n = Math.max(3, Math.round(wd / 9)), list = [];
  for (let i = 0; i < n; i++) { const u = i / (n - 1), e = Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * u)), 0.8), rr = Math.max(2, ht * (0.34 + 0.5 * e) * (0.8 + 0.4 * r()));
    list.push({ x: cx + (u - 0.5) * wd * 0.86 + (r() - 0.5) * 2, y: base - rr * 0.5, r: rr * 1.25, ry: rr }); }
  for (let i = 0; i < Math.round(n * 0.7); i++) { const u = 0.2 + 0.6 * r(), rr = ht * (0.3 + 0.25 * r()); list.push({ x: cx + (u - 0.5) * wd * 0.8, y: base - ht * (0.5 + 0.35 * Math.sin(Math.PI * u)) - rr * 0.1, r: rr * 1.2, ry: rr }); }
  puffs(b, list, ramp, { L: [-0.45, -0.85, 0.3], amp: 1.5, base: 2.15, soft: 0, wrap: W, clipY: base });
  // the base: one shaded row, its ends rounded off
  for (const ox of [0, -W, W]) for (let x = Math.floor(cx - wd) + ox; x <= cx + wd + ox; x++) { if (x < 0 || x >= W || !b.get(x, base)) continue; if (!b.get(x - 1, base - 1) || !b.get(x + 1, base - 1) || !b.get(x, base - 1)) b.d[base * W + x] = 0; else b.px(x, base, ramp[0]); }
}
/** A few small clouds on a strip that tiles. kind 'near': crisp white cumulus high up; 'far': low pale ones well off. */
export function makeClouds(kind) {
  const near = kind === 'near', W = near ? 640 : 512, H = near ? 52 : 26, b = new Bmp(W, H), r = rng(near ? 4171 : 992);
  const list = near ? [[70, 30, 46, 13], [232, 46, 30, 8], [318, 20, 22, 7], [452, 38, 58, 15], [566, 14, 26, 7]]
    : [[40, 16, 26, 5], [128, 22, 40, 6], [230, 10, 18, 4], [318, 20, 30, 5], [404, 14, 22, 4], [470, 23, 34, 6]];
  for (const [cx, base, wd, ht] of list) cloud(b, r, cx, base, wd, ht, near ? NEAR : FAR, W);
  return b;
}

/** A gull seen far off: four frames of a slow wingbeat, 9x5 each; and a smaller, farther one below. */
export function makeBirds() {
  const c = md('124'), big = [['#.......#', '.#.....#.', '..##.##..', '....#....', '.........'], ['.........', '.##...##.', '#..###..#', '....#....', '.........'], ['.........', '.........', '.#######.', '#...#...#', '.........'], ['.........', '.##...##.', '#..###..#', '....#....', '.........']];
  const small = [['#...#', '.#.#.', '..#..'], ['.....', '##.##', '..#..'], ['.....', '.###.', '#...#'], ['.....', '##.##', '..#..']];
  const b = new Bmp(36, 8);
  big.forEach((rows, f) => rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') b.px(f * 9 + x, y, c); }));
  small.forEach((rows, f) => rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') b.px(f * 9 + x, 5 + y, c); }));
  return b;
}
