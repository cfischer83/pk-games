/* The picture for the games menu, put together from the game's own frames.   Run: node art/cover.js */
'use strict';
const path = require('path'), { writePNG } = require('./forge');
const { P: D } = require('./dragon'), { P: B } = require('./kodiak'), { WARDEN } = require('./machines'), { FX } = require('./effects'), back = require('./backdrops'), { G, groundSheet } = require('./scenery'), { logo } = require('./font');
const W = 320, H = 240, FLOOR = 208, px = new Int16Array(W * H).fill(0x0F);
function put(f, x, y, flip) {                                                     // x, y is where the frame's feet go
  for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) { const c = f.px[j * f.w + i], X = x + (flip ? f.ax - 1 - i : i - f.ax), Y = y + j - f.ay; if (c >= 0 && X >= 0 && Y >= 0 && X < W && Y < H) px[Y * W + X] = c; }
}
function tile(f, shift, y0, h, sy = 0, sw = f.w) { for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) { const c = f.px[(y + sy) * f.w + (x + shift) % sw]; if (c >= 0) px[(y + y0) * W + x] = c; } }
const far = back.city(), near = back.city2(); tile(far, 60, 0, Math.min(far.h, H)); tile(near, 40, 0, Math.min(near.h, H)); tile(groundSheet(G.city), 0, FLOOR, 32, 0, 64);
const title = logo(); title.ax = title.ay = 0;
put(WARDEN.scan[0], 262, FLOOR, true);
put(D.breath[1], 74, FLOOR);
put(FX.flame[2], 74 + 37, FLOOR - 47);                                            // the same offsets the game uses
put(FX.boom[1], 212, 146);
put(B.rush[1], 206, FLOOR);
put(FX.dust[1], 160, FLOOR); put(title, 24, 6);
writePNG(process.argv[2] || path.join(__dirname, '../cover.png'), W, H, px, 3);
