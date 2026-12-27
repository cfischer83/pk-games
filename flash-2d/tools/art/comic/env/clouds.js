// Clouds to fly through, seen from above and inside in the evening light (transparent).
//   npx electron tools/canvas.mjs tools/art/comic/env/clouds.js a|b|c [draft]      -> clouds_a, clouds_b, clouds_c
import { setup, done, mix, hex, sstep, rng, grain } from './kit.js';
import { heap, streak, plume, field, paint } from './cloud.js';

export default async env => { const w = ['a', 'b', 'c'].find(n => env.args.includes(n)) ?? 'a', p = setup(env, 1800, 800), { c } = p, k = p.S, W = c.width, Hh = c.height, R = rng({ a: 4, b: 19, c: 33 }[w]), raw = c.getContext('2d'); let pf = [];
  if (w === 'a') { pf = heap(R, 900, 640, 1350, 330, { depth: 4 }); pf.push(...heap(R, 520, 430, 560, 220, { depth: 3 }), ...heap(R, 1250, 400, 480, 200, { depth: 3 }), ...streak(R, 900, 690, 1500, 26)); }
  else if (w === 'b') { pf = plume(R, [[140, 600, 90], [520, 470, 150], [900, 420, 190], [1300, 380, 150], [1650, 300, 90]], { depth: 3 }); pf.push(...streak(R, 700, 700, 1200, 22), ...streak(R, 1200, 180, 900, 18)); }
  else { for (let i = 0; i < 5; i++) pf.push(...heap(R, 220 + i * 340 + R() * 80, 420 + R() * 260, 420 + R() * 200, 150 + R() * 110, { depth: 3 })); pf.push(...streak(R, 900, 250, 1500, 24), ...streak(R, 800, 720, 1400, 20)); }
  const cols = { hi: '#fff0c8', base: '#f6a66a', shade: '#8a5a94', deep: '#3a2a66' };
  raw.save(); raw.setTransform(1, 0, 0, 1, 0, 0); paint(raw, W, Hh, field(W, Hh, pf, k, { seed: 7, warp: 18 }), { k, R, L: [-0.7, -0.45, 0.5], black: -0.14, ink: '#120d2c', seed: 5, line: 1.4, feather: 1.4, featherStep: 6, broad: 60, broadW: 0.72, cuts: [0.5, 0.26, 0.02], mottle: 0.05, fine: 2, crease: 1.1, cols, alpha: (x, y) => sstep(0, 60, x) * sstep(1800, 1740, x) * sstep(0, 40, y) * sstep(800, 770, y) }); raw.restore();
  grain(p, 0.04, 6, 120); done(env, p, 'clouds_' + w); };
