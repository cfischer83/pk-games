// Draws rock around the rooms of a cave level, one 256 px chunk at a time. Rock is lit where it meets the open air and falls
// off into the dark; walls, roofs and floors get their own ragged edges.
import { Cave } from '../sim/cave.js';
const S = 256, M = 72, N = S + 2 * M, mod = (a, n) => ((a % n) + n) % n, LV = [0, 36, 72, 109, 145, 182, 218, 255];
/** Colour c, n steps darker on the console's eight levels per channel. */
const DARK = (() => { const near = new Uint8Array(256); for (let v = 0; v < 256; v++) { let b = 0; for (let k = 1; k < 8; k++) if (Math.abs(LV[k] - v) < Math.abs(LV[b] - v)) b = k; near[v] = b; } return (c, n) => { const f = s => LV[Math.max(0, near[(c >>> s) & 255] - n)]; return (0xff000000 | f(0) | f(8) << 8 | f(16) << 16) >>> 0; }; })();
const open = new Uint8Array(N * N), dist = new Uint8Array(N * N), top = new Int16Array(N);

/** Fills `px` (one chunk at X, Y) wherever there is rock and nothing is drawn yet. */
export function caveChunk(level, X, Y, tex, px) {
  const x0 = X - M, y0 = Y - M, cave = level.cave, kind = strataAt(level);
  open.fill(0); const near = (a, b, c, d) => a < x0 + N && b > x0 && c < y0 + N && d > y0;
  for (const r of cave.rooms) if (near(r.x0, r.x1, r.y0, r.y1)) for (let y = Math.max(0, r.y0 - y0); y < Math.min(N, r.y1 - y0); y++) open.fill(1, y * N + Math.max(0, r.x0 - x0), y * N + Math.min(N, r.x1 - x0));
  const ceils = cave.ceils.filter(c => near(c.x0, c.x1, c.y, c.y + 64));
  for (const c of ceils) for (let x = Math.max(0, c.x0 - x0); x < Math.min(N, c.x1 - x0); x++) { const d = Cave.dip(c, x + x0 + 0.5); for (let y = Math.max(0, c.y - y0); y < Math.min(N, c.y + d - y0); y++) open[y * N + x] = 0; }
  // ground laid by hand: everything from its surface down to the rock below
  const runs = level.runs.filter(r => r.deep && near(r.minX, r.maxX, r.minY, r.maxY + 400));
  const decks = [];
  for (const r of runs) { let k = 0; for (let x = Math.max(0, Math.ceil(r.minX - x0)); x < Math.min(N, r.maxX - x0); x++) { const wx = x + x0 + 0.5; while (k < r.px.length - 2 && r.px[k + 1] <= wx) k++; const f = Math.max(0, Math.min(1, (wx - r.px[k]) / (r.px[k + 1] - r.px[k] || 1))), y = r.py[k] + (r.py[k + 1] - r.py[k]) * f, d = r.deep[k] + (r.deep[k + 1] - r.deep[k]) * f, t = Math.round(y) - y0; for (let v = Math.max(0, t); v < Math.min(N, t + d + 1); v++) open[v * N + x] = 0; if (x >= M && x < M + S) decks.push(x - M, t - M, r.style === 'deck2' ? 1 : r.style === 'deck4' ? 2 : 0, Math.floor(r.s[k] + (r.s[k + 1] - r.s[k]) * f)); } }
  // how deep in the rock every pixel lies (two passes, counting 2 per step and 3 per diagonal)
  for (let o = 0; o < N * N; o++) dist[o] = open[o] ? 0 : 200;
  for (let y = 1; y < N; y++) for (let x = 1, o = y * N + 1; x < N - 1; x++, o++) { if (!dist[o]) continue; let d = dist[o]; const a = dist[o - 1] + 2, b = dist[o - N] + 2, c = dist[o - N - 1] + 3, e = dist[o - N + 1] + 3; if (a < d) d = a; if (b < d) d = b; if (c < d) d = c; if (e < d) d = e; dist[o] = d; }
  for (let y = N - 2; y >= 0; y--) for (let x = N - 2, o = y * N + x; x > 0; x--, o--) { if (!dist[o]) continue; let d = dist[o]; const a = dist[o + 1] + 2, b = dist[o + N] + 2, c = dist[o + N + 1] + 3, e = dist[o + N - 1] + 3; if (a < d) d = a; if (b < d) d = b; if (c < d) d = c; if (e < d) d = e; dist[o] = d; }
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < S && y < S) { const o = y * S + x; if (!px[o]) px[o] = c; } };
  // floors first, then walls and roofs
  for (let i = 0; i < decks.length; i += 4) { const T = [tex.deck, tex.deck2, tex.deck4][decks[i + 2]] ?? tex.deck; if (!T) break; for (let v = 0; v < T.h; v++) { const c = T.px[v * T.w + mod(decks[i + 3], T.w)]; if (c) put(decks[i], decks[i + 1] + v, c); } }
  const bare = (x, y) => { const i = x - x0, j = y - y0; return i < 0 || j < 0 || i >= N || j >= N || dist[j * N + i] <= 26; };      // a wall buried under a road is just rock
  const wall = (x, a, b, side) => { if (x < X - 24 || x > X + S + 24) return; for (let y = Math.max(a, Y); y < Math.min(b, Y + S); y++) { const T = kind(x, y) === 1 ? tex.wall2 ?? tex.wall : tex.wall; if (!T) return; for (let i = 0; i < T.w; i++) { const c = T.px[mod(y, T.h) * T.w + i], X1 = side > 0 ? x - 8 + i : x + 7 - i; if (c && bare(X1, y)) put(X1 - X, y - Y, c); } } };
  for (const w of cave.walls) wall(w.x, w.y0 + (w.cut || 0), w.y1, w.side);
  for (const r of runs) { const n = r.px.length - 1; if (!r.prev && r.deep[0] > 6) wall(Math.round(r.px[0]), Math.round(r.py[0]) + 5, Math.round(r.py[0] + r.deep[0]), -1); if (!r.next && r.deep[n] > 6) wall(Math.round(r.px[n]), Math.round(r.py[n]) + 5, Math.round(r.py[n] + r.deep[n]), 1); }
  for (const c of ceils) for (let x = Math.max(c.x0, X); x < Math.min(c.x1, X + S); x++) { const y = c.y + Math.floor(Cave.dip(c, x + 0.5)) - 6, T = kind(x, c.y) === 1 ? tex.roof2 ?? tex.roof : tex.roof; if (!T) break; for (let v = 0; v < T.h; v++) { const p = T.px[v * T.w + mod(x, T.w)]; if (p) put(x - X, y + v - Y, p); } }
  // the rock itself, darker the deeper in
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = y * S + x; if (px[o]) continue; const d = dist[(y + M) * N + x + M]; if (!d) continue; const wx = X + x, wy = Y + y, K = kind(wx, wy), T = [tex.fill, tex.fill2, tex.fill4][K] ?? tex.fill; if (!T) { px[o] = 0xff24246d; continue; } if (K === 2) { px[o] = T.px[mod(wy, T.h) * T.w + mod(wx, T.w)]; continue; }
    const q = d / 2 + (((wx & 1) ^ (wy & 1)) ? 3.5 : -3.5) + (((wx >> 1) & 1) ^ ((wy >> 1) & 1) ? 1.5 : -1.5), n = q < 13 ? 0 : q < 25 ? 1 : q < 37 ? 2 : q < 50 ? 3 : q < 66 ? 4 : 5, c = T.px[mod(wy, T.h) * T.w + mod(wx, T.w)];
    px[o] = n ? (n > 4 ? 0xff000000 | (DARK(c, 5) & 0xffffff) : DARK(c, n)) : c;
  }
}
/** Which kind of rock lies at x, y: 0, 1 (the depths) or 2 (the soil of the coast). They meet along a ragged seam. */
export function strataAt(level) { const S = level.strata ?? []; if (!S.length) return () => 0; return (x, y) => { for (const s of S) { const j = Math.sin(x * 0.043) * 9 + Math.sin(y * 0.071 + x * 0.02) * 11; if (x + j > s.x0 && x < s.x1 + (s.kind ? j * 0.6 : 0) && y + j > s.y0 && y < s.y1) return s.kind ?? 1; } return 0; }; }

/** Poison lies in front of whoever falls into it. */
export function drawPoison(g, A, q, cam, W, t, name) {
  const x0 = Math.round(q.x - q.w / 2), x1 = x0 + q.w, y = Math.round(q.y), T = A.anims[name('poison_top')], B = A.anims[name('poison_body')]; if (!T || !B) { g.fillStyle = 'rgba(40,200,40,.8)'; g.fillRect(x0 - cam.x, y - cam.y, q.w, q.d - 8); return; }
  const f = T.frames[Math.floor(t * T.fps) % T.frames.length], b = B.frames[Math.floor(t * B.fps) % B.frames.length], fw = f[2], a = Math.max(x0, Math.floor(cam.x / fw) * fw - fw), z = Math.min(x1, cam.x + W);
  const row = (im, fr, dy, h, o) => { for (let x = Math.floor(a / fw) * fw; x < z; x += fr[2]) { const l = Math.max(x, x0), r = Math.min(x + fr[2], x1); if (r > l) g.drawImage(im, fr[0] + l - x, fr[1] + o, r - l, h, l - cam.x, y + dy - cam.y, r - l, h); } };
  const ib = A.images[B.img], it = A.images[T.img]; for (let dy = f[3] - 3; dy < q.d - 8; dy += b[3]) row(ib, b, dy, Math.min(b[3], q.d - 8 - dy), 0); row(it, f, -3, Math.min(f[3], q.d - 5), 0);
}
