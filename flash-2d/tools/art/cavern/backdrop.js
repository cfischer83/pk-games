// Paints the Temporal Cavern backdrop into img/temporal-cavern/.
//   npx electron tools/canvas.mjs tools/art/cavern/backdrop.js [part ...]     parts: tiles hall glow
// Three rock layers that tile both ways, each in three moods (0 by the mouth, 1 deep with green light from below, 2 deepest with blue
// crystals); the boss's hall; the blue glow of the end. It keeps GLINTS and STEAM in js/render/cavern.js in step with what it painted.
import { Bmp, md, rng, hash, mod, noise2, noise1, fbm1, hstack, vstack } from '../mountain/kit.js';
import { rockMap, edges, crystals, opening, hollows, paint, P, V, A, B, UB, CR, LIT, UND, X1, X2, X3, OC, OR, OI, RA, RB, VL, VR, isRock } from './rock.js';

const OUT = 'img/temporal-cavern/';
const PAL = {
  // by the mouth: warm red-brown, lit from above; the hollows beyond are a dusty haze, one or two open to daylight
  // deep: gloomy brown, the undersides catching green light from the lakes below
  // deepest: plum-dark, with blue crystals
  far: [P({ [V]: '422', [VR]: '533', [A]: '311', [B]: '411', [CR]: '211', [LIT]: '421', [UND]: '211', [RA]: '411', [RB]: '421', [OC]: '654', [OR]: '543', [OI]: '765' }),
    P({ [V]: '121', [VL]: '131', [A]: '110', [UB]: '120', [CR]: '100', [UND]: '021' }),
    P({ [V]: '213', [A]: '102', [B]: '103', [CR]: '001', [UND]: '001', [X1]: '124', [X2]: '136', [X3]: '357' })],
  mid: [P({ [V]: null, [A]: '200', [B]: '300', [CR]: '100', [LIT]: '410', [UND]: '100' }),
    P({ [V]: null, [A]: '100', [UB]: '110', [CR]: '000', [UND]: '021' }),
    P({ [V]: null, [A]: '101', [B]: '201', [CR]: '000', [LIT]: '212', [UND]: '000', [X1]: '013', [X2]: '125', [X3]: '247' })],
  near: [P({ [V]: null, [A]: '100', [B]: '200', [CR]: '000', [UND]: '000' }),
    P({ [V]: null, [A]: '000', [UB]: '100', [CR]: '000', [UND]: '010' }),
    P({ [V]: null, [A]: '001', [B]: '101', [CR]: '000', [UND]: '000' })],
};

function tiles(put, consts) {
  // far: the back wall, with paler caverns opening beyond it
  const far = rockMap({ W: 512, H: 384, seed: 11, cells: [[64, 48, 1]], down: [0.12, 4, 18], up: [0.06, 3, 11], cracks: 30, facet: [64, 48], block: [6, 5], strata: 16,
    shape: hollows({ W: 512, H: 384, cw: 128, ch: 96, rx: [0.3, 0.42], ry: [0.26, 0.36], seed: 4 }) });
  { const { m, W, H, at, set } = far; const src = m.slice(), g = (x, y) => src[mod(y, H) * W + mod(x, W)];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!src[y * W + x]) { for (let k = 1; k <= 6; k++) if (g(x, y + k)) { set(x, y, VL); break; } }
    // the two roomiest hollows get an opening to daylight
    const room = (x, y) => { let c = 99; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { let k = 0; while (k < 60 && !isRock(at(x + dx * k, y + dy * k))) k++; c = Math.min(c, k); } return c; };
    const cand = []; for (let y = 8; y < H; y += 12) for (let x = 8; x < W; x += 12) if (!isRock(at(x, y))) cand.push([room(x, y), x, y]); cand.sort((p, q) => q[0] - p[0]);
    const picked = []; for (const c of cand) { if (picked.every(p => Math.hypot(Math.min(Math.abs(p[1] - c[1]), W - Math.abs(p[1] - c[1])), Math.min(Math.abs(p[2] - c[2]), H - Math.abs(p[2] - c[2]))) > 170)) picked.push(c); if (picked.length === 2) break; }
    consts.glintsFar = crystals(far, 12, [4, 9], 5);
    picked.forEach(([c, x, y], i) => opening(far, x, y, Math.min(22, Math.round(c * 0.8)), Math.min(15, Math.round(c * 0.6)), i + 1, [[-6, 5, 120], [3, 7, 170], [15, 5, 140], [24, 6, 100]]));
    edges(far);
    // places where a thread of steam rises
    const r = rng(8), steam = []; for (let t = 0; steam.length < 5 && t < 5000; t++) { const x = Math.floor(r() * W), y = Math.floor(r() * H); if (isRock(at(x, y)) && !isRock(at(x, y - 1)) && !isRock(at(x, y - 40)) && steam.every(s => Math.abs(s[0] - x) > 50)) steam.push([x, y]); }
    consts.steam = steam; }
  const mid = rockMap({ W: 640, H: 448, seed: 23, cells: [[80, 56, 1]], down: [0.15, 6, 40], up: [0.07, 5, 24], cracks: 50, facet: [80, 56], block: [10, 8], strata: 22,
    shape: hollows({ W: 640, H: 448, cw: 213, ch: 149, rx: [0.36, 0.44], ry: [0.32, 0.4], seed: 5, linkH: 0.5, linkV: 0.3 }) });
  consts.glintsMid = crystals(mid, 16, [7, 16], 6); edges(mid, 6);
  const near = rockMap({ W: 768, H: 512, seed: 37, cells: [[128, 64, 1]], down: [0.09, 8, 56], up: [0.04, 6, 28], cracks: 24, facet: [128, 64], block: [14, 10], strata: 30,
    shape: hollows({ W: 768, H: 512, cw: 256, ch: 256, rx: [0.46, 0.49], ry: [0.455, 0.49], seed: 6, linkH: 0.8, linkV: 0.7 }) });
  edges(near, 7);
  for (const [name, map] of [['far', far], ['mid', mid], ['near', near]]) for (let k = 0; k < 3; k++) put(`${name}_${k}`, paint(map, PAL[name][k]));
  // a thread of steam: 4 looping frames, 12x72, foot at (6,71)
  const fr = []; for (let f = 0; f < 4; f++) { const b = new Bmp(12, 72); for (let j = 0; j < 70; j++) { if ((j + f * 3) % 12 > 8 && j > 10) continue; const x = 6 + Math.sin(j * 0.21 - f * Math.PI / 2) * (0.6 + j * 0.035) + Math.sin(j * 0.07 + 1) * 1.5; b.px(Math.round(x), 71 - j, md(j < 40 ? '232' : '121')); } fr.push(b); }
  put('steam', hstack(fr));
}

function hall(put) {
  // the back wall of the hall: a great hollow beyond it at the back left with the pale opening in it, light slanting across
  const W = 512, H = 256, edge = fbm1(3, 1024, 14, 3);
  const inEl = (x, y, cx, cy, rx, ry) => Math.hypot((x - cx) / rx, (y - cy) / ry) < 1 + 0.12 * edge(x * 3 + y * 5);
  const back = rockMap({ W, H, seed: 71, thr: 0.5, cells: [[128, 64, 1]], down: [0.2, 6, 46], up: [0.1, 4, 22], cracks: 80, facet: [64, 64],
    strata: 18,
    shape: (x, y) => !(inEl(x, y, 150, 84, 126, 60) || inEl(x, y, 268, 104, 96, 40) || inEl(x, y, 430, 70, 64, 30)) });
  opening(back, 112, 80, 36, 25, 3, [[-12, 8, 200], [5, 10, 250], [24, 7, 220], [39, 9, 190]]);
  edges(back);
  const b = paint(back, P({ [V]: '422', [VR]: '533', [A]: '311', [B]: '411', [CR]: '211', [LIT]: '421', [UND]: '211', [RA]: '411', [RB]: '421', [OC]: '654', [OR]: '543', [OI]: '765' }));
  // rocks and stalagmites standing along the far shore, dark against the wall; under them only shadow (the lake covers it)
  const r = rng(9), line = fbm1(5, 1024, 10, 2), top = x => 150 + line(x) * 7;
  for (let x = 0; x < W; x++) for (let y = Math.round(top(x)); y < H; y++) b.px(x, y, y === Math.round(top(x)) ? md('310') : y > 176 ? md('100') : md('200'));
  for (let x = 4; x < W; x += 5 + Math.floor(r() * 16)) { const L = Math.round(6 + 34 * Math.pow(r(), 2.2)), hw = Math.max(1.5, L * 0.2), y0 = Math.round(top(x)), lean = (r() - 0.5) * 0.2;
    for (let j = 0; j < L; j++) { const w = hw * Math.pow(1 - j / L, 0.85), cx = x + lean * j; for (let i = Math.floor(cx - w); i <= Math.ceil(cx + w); i++) if (Math.abs(i - cx) <= w + 0.3) b.px(i, y0 - j, i < cx - w * 0.35 ? md('310') : md('200')); } }
  put('hall_back', b);
  // stalactites hanging overhead, nearer than the wall
  const st = rockMap({ W, H: 112, seed: 83, thr: 0.5, cells: [[128, 56, 1]], down: [0.22, 6, 84], up: null, cracks: 12, facet: [64, 56], shape: (x, y) => y < 12 + 9 * (0.5 + 0.5 * edge(x * 2)) });
  edges(st); put('hall_stal', paint(st, P({ [V]: null, [A]: '200', [B]: '300', [CR]: '100', [LIT]: '410', [UND]: '100' })));
  // the lake: 4 frames of 512x64. Row 0 is the far shore; rings spread slowly from three places
  const frames = [], shore = fbm1(7, 1024, 16, 2), wave = noise2(31, 512, 32, 3), bank = fbm1(9, 1024, 9, 2), rings = [[150, 34, 1], [332, 22, 0.7], [432, 40, 0.85]];
  for (let f = 0; f < 4; f++) { const l = new Bmp(W, 64);
    for (let x = 0; x < W; x++) { const y0 = Math.round(5 + shore(x) * 3), yn = Math.round(57 + bank(x) * 5 - 20 * Math.max(0, 1 - Math.abs(x - 478) / 60) - 8 * Math.max(0, 1 - Math.abs(x - 40) / 46));
      for (let y = 0; y < 64; y++) { if (y < y0 - 2) continue; if (y < y0) { l.px(x, y, md('100')); continue; }
        if (y >= yn) { l.px(x, y, y === yn ? md('310') : y < yn + 3 ? md('200') : md('100')); continue; }
        let c = y - y0 < 2 || yn - y < 2 ? '021' : wave(x + f * 2, y) > 0.74 ? '041' : wave(x - f * 3 + 200, y + 40) < 0.14 ? '021' : '031';
        for (const [cx, cy, sz] of rings) for (let k = 0; k < 4; k++) { const rr = (k + f / 4) * 9 * sz + 2, d = Math.hypot(x - cx, (y - cy) / 0.3); if (Math.abs(d - rr) < 0.9 && (k < 2 || hash(x >> 1, k, cx) < 0.7 - k * 0.12)) c = k < 2 ? '152' : '041'; }
        l.px(x, y, md(c)); } }
    frames.push(l); }
  put('hall_lake', vstack(frames));
}

function glow(save, canvas, log) {
  const rgb = s => [0, 36, 72, 109, 145, 182, 218, 255].filter(() => true) && [...s].map(d => [0, 36, 72, 109, 145, 182, 218, 255][+d]);
  const make = (name, W, H, fn) => { const c = canvas(W, H), g = c.getContext('2d'), id = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = fn(x, y); if (!p) continue; const [r, gg, b] = rgb(p[0]), i = (y * W + x) * 4; id.data[i] = r; id.data[i + 1] = gg; id.data[i + 2] = b; id.data[i + 3] = Math.round(p[1] * 255); } g.putImageData(id, 0, 0); save(c, OUT + name + '.png'); log(':: ' + name, W, H); };
  // light on the back wall from the right: broad soft bands, bowed
  const back = [['013', 0.06], ['014', 0.11], ['024', 0.16], ['025', 0.22], ['125', 0.28], ['136', 0.34], ['136', 0.4], ['247', 0.46]];
  make('glow_back', 256, 224, (x, y) => { const d = Math.hypot(x - 330, (y - 112) * 0.6), k = Math.floor((340 - d) / 34); return k < 0 ? null : back[Math.min(7, k)]; });
  // the light itself, in front of everything: bands closing in on blue-white at the edge
  const front = [['025', 0.05], ['136', 0.08], ['136', 0.12], ['247', 0.17], ['247', 0.23], ['357', 0.3], ['467', 0.38], ['577', 0.48], ['677', 0.6], ['777', 0.74]];
  make('glow_front', 280, 224, (x, y) => { const d = Math.hypot(x - 322, (y - 112) * 0.72), k = Math.floor((330 - d) / 30); return k < 0 ? null : front[Math.min(9, k)]; });
  // three long rays, 280x40 each, thick at the right and running out to a point on the left
  make('glow_rays', 280, 120, (x, y) => { const n = Math.floor(y / 40), yy = y - n * 40 - 20, u = x / 279, hw = 1 + u * u * (12 + n * 3), tilt = (n - 1) * 5 * (1 - u); const d = Math.abs(yy - tilt); return d > hw ? null : d < hw * 0.4 ? ['677', 0.2] : ['357', 0.12]; });
}

export default async ({ save, canvas, args, log, fs }) => {
  const want = p => !args.length || args.includes(p), put = (name, bmp) => { save(bmp.toCanvas(), OUT + name + '.png'); log(':: ' + name, bmp.w, bmp.h); }, consts = {};
  if (want('tiles')) tiles(put, consts);
  if (want('hall')) hall(put);
  if (want('glow')) glow(save, canvas, log);
  if (consts.steam) { const p = 'js/render/cavern.js'; let src = fs.readFileSync(p, 'utf8'); const was = src;
    src = src.replace(/const GLINTS = .*;/, `const GLINTS = { far: ${JSON.stringify(consts.glintsFar)}, mid: ${JSON.stringify(consts.glintsMid)} };`).replace(/const STEAM = .*;/, `const STEAM = ${JSON.stringify(consts.steam)};`);
    if (src !== was) { fs.writeFileSync(p, src); log(':: updated GLINTS and STEAM in ' + p); } log(':: glints', consts.glintsFar.length, consts.glintsMid.length, 'steam', consts.steam.length); }
};
