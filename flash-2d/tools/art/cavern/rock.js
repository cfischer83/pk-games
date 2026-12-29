// Cave rock for the Temporal Cavern backdrop. A layer is first worked out as a map of what each pixel IS (rock face, crack, lit edge,
// underside, cavern beyond, daylight opening, crystal...), tiling both ways; then the same map is coloured once per mood, so the three
// moods of a layer have exactly the same shapes and can be cross-faded.
import { Bmp, md, rng, hash, clamp, mod, noise2 } from '../mountain/kit.js';

// V the cavern beyond, A rock, B rock catching light from above, UB rock catching light from below, CR crack, LIT / UND one-pixel edges,
// X crystal, O opening, R rock in a ray, VL foot of a hollow, VR hollow in a ray
export const V = 0, A = 1, B = 2, CR = 3, LIT = 4, UND = 5, X1 = 6, X2 = 7, X3 = 8, OC = 9, OR = 10, RA = 11, RB = 12, VL = 13, VR = 14, OI = 15, UB = 16;
const isRock = v => v >= A && v <= X3 || v === RA || v === RB || v === UB;

/** o: { W, H, seed, thr, cells: [[cw, ch, weight]...], down: [density, min, max], up: [density, min, max], cracks, facet: [cw, ch], shape?: (x, y, noise) => rock } */
export function rockMap(o) {
  const { W, H, seed } = o, m = new Uint8Array(W * H), r = rng(seed), at = (x, y) => m[mod(y, H) * W + mod(x, W)], set = (x, y, v) => { m[mod(y, H) * W + mod(x, W)] = v; };
  const ns = o.cells.map(([cw, ch, wg], i) => [noise2(seed + i * 7, W, cw, ch, Math.round(H / ch)), wg]), sum = ns.reduce((s, n) => s + n[1], 0);
  // the outline is cut in steps (blocks of bx by by) so the rock breaks in ledges and corners, not in smooth curves
  const [bx, by] = o.block || [1, 1], jog = (x, y) => hash(Math.floor(x / bx), Math.floor(y / by), seed + 60);
  // of uneven size, worn at the corners and nibbled along the faces, so that nothing runs dead straight for long
  const wx = noise2(seed + 61, W, 16, 14, Math.round(H / 14)), wy = noise2(seed + 62, W, 14, 16, Math.round(H / 16)), nx = noise2(seed + 63, W, 4, 4, Math.round(H / 4)), ny = noise2(seed + 64, W, 4, 4, Math.round(H / 4)), wear = bx > 1 ? 1 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = jog(x, y), xs = x - (x % bx) * 0.4 + (j - 0.5) * bx * 0.2 + wear * ((wx(x, y) - 0.5) * 17 + (nx(x, y) - 0.5) * 5), ys = y - (y % by) * 0.4 + (jog(x + 500, y) - 0.5) * by * 0.2 + wear * ((wy(x, y) - 0.5) * 12 + (ny(x, y) - 0.5) * 4); let f = 0; for (const [n, wg] of ns) f += n(xs, ys) * wg; m[y * W + x] = (o.shape ? o.shape(x, y, f / sum, xs, ys) : f / sum > o.thr) ? A : V; }
  // stalactites under every ceiling, stalagmites on every floor: pointed, a little crooked, never touching the other side
  const base = m.slice(), was = (x, y) => base[mod(y, H) * W + mod(x, W)], len = noise2(seed + 90, W, 64, 64, Math.round(H / 64));
  const spike = (x, y, dir, L, hw, lean) => { for (let j = 0; j < L; j++) { const w = hw * Math.pow(1 - j / L, 0.85), cx = x + lean * j; for (let i = Math.floor(cx - w); i <= Math.ceil(cx + w); i++) if (Math.abs(i - cx) <= w + 0.3) set(i, y + dir * j, A); } };
  for (const [dir, cfg] of [[1, o.down], [-1, o.up]]) { if (!cfg) continue; const [dens, lmin, lmax] = cfg;
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { if (!was(x, y) || was(x, y + dir)) continue; if (hash(x, y, seed + (dir > 0 ? 1 : 2)) > dens) continue;
      let room = 0; while (room < lmax + 10 && !was(x, y + dir * (room + 1))) room++;
      let L = Math.round(lmin + (lmax - lmin) * Math.pow(hash(x, y, seed + 3), 1.6) * (0.35 + 1.1 * len(x, y))); L = Math.min(L, room - 8); if (L < 4) continue;
      spike(x, y + dir, dir, L, Math.max(0.8, L * (dir > 0 ? 0.13 : 0.2) * (0.8 + 0.5 * hash(x, y, seed + 4))), (hash(x, y, seed + 5) - 0.5) * 0.24); } }
  // strata: thin broken lines lying across the faces, dipping this way and that; the bands between them take turns in two close tones
  const fc = noise2(seed + 50, W, o.facet[0], o.facet[1], Math.round(H / o.facet[1])), sp = o.strata || 24;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x] === A) { const v = y + fc(x, y) * sp * 1.6, band = Math.floor(v / sp), on = mod(Math.floor(v), sp) === 0;
    if (on && hash(x >> 4, band, seed + 70) < 0.4) m[y * W + x] = CR; }
  // long cracks running down the faces
  for (let i = 0; i < o.cracks; i++) { let x = Math.floor(r() * W), y = Math.floor(r() * H), dx = 0; const L = 30 + Math.floor(r() * 90);
    for (let j = 0; j < L; j++) { const v = at(x, y); if (v !== A && v !== B) break; set(x, y, CR); if (r() < 0.28) dx = r() < 0.5 ? -1 : r() < 0.5 ? 0 : 1; if (r() < 0.55) x += dx; y++;
      if (j === (L >> 1) && r() < 0.5) { let bx = x, by = y; const bd = r() < 0.5 ? -1 : 1; for (let k = 0; k < 8 + r() * 14; k++) { const u = at(bx, by); if (u !== A && u !== B) break; set(bx, by, CR); bx += bd; if (r() < 0.6) by++; } } } }
  return { m, W, H, at, set, r };
}
/** Once everything is in place: a band of rock under every top and beside every left face (lit from above), a band over every underside
 *  (lit from below), and the one-pixel edges themselves. band = how deep the light reaches. */
export function edges({ m, W, H, at, set }, band = 5) {
  const src = m.slice(), g = (x, y) => src[mod(y, H) * W + mod(x, W)], open = v => !isRock(v);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = src[y * W + x]; if (v !== A && v !== CR) continue;
    if (open(g(x, y + 1))) { set(x, y, UND); continue; } if (open(g(x - 1, y)) || open(g(x, y - 1))) { set(x, y, LIT); continue; } if (v === CR) continue;
    let up = 0, dn = 0; for (let k = 2; k <= band; k++) { if (open(g(x, y - k)) || (k < band && open(g(x - k, y - 1)))) up = 1; if (open(g(x, y + k))) dn = 1; }
    if (dn) set(x, y, UB); else if (up) set(x, y, B); }
}
/** Rock as a web of shelves and columns around rows of hollows (a cross-section of a cave system), tiling both ways.
 *  Returns shape(x, y) for rockMap. cw x ch: one hollow's cell; rx, ry: [min, max] of its half-size as a share of the cell. */
export function hollows({ W, H, cw, ch, rx, ry, seed, linkH = 0.35, linkV = 0.2 }) {
  const nx = Math.round(W / cw), ny = Math.round(H / ch), cw2 = W / nx, ch2 = H / ny, list = [], wob = noise2(seed + 5, W, 40, 32, Math.round(H / 32));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const h = k => hash(i, j, seed + k), x = (i + 0.5 + (j % 2) * 0.5 + (h(1) - 0.5) * 0.3) * cw2, y = (j + 0.5 + (h(2) - 0.5) * 0.3) * ch2, a = (rx[0] + (rx[1] - rx[0]) * h(3)) * cw2, b = (ry[0] + (ry[1] - ry[0]) * h(4)) * ch2;
    list.push([x, y, a, b, 2.5 + h(7)]); if (h(5) < linkH) list.push([x + cw2 * 0.5, y + (h(8) - 0.5) * b, cw2 * 0.3, b * (0.35 + 0.3 * h(9)), 2]); if (h(6) < linkV) list.push([x + (h(10) - 0.5) * a, y + ch2 * 0.5, a * (0.25 + 0.2 * h(11)), ch2 * 0.34, 2]); }
  const all = []; for (const e of list) for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { const x = e[0] + ox, y = e[1] + oy; if (x + e[2] * 1.3 > 0 && x - e[2] * 1.3 < W && y + e[3] * 1.3 > 0 && y - e[3] * 1.3 < H) all.push([x, y, e[2], e[3], e[4]]); }
  return (x, y, f, xs = x, ys = y) => { const k = 1 + (wob(xs, ys) - 0.5) * 0.5; for (const [cx, cy, a, b, p] of all) { const dx = Math.abs(xs - cx) / (a * k), dy = (ys - cy) / (b * k * (ys > cy ? 0.82 : 1)); if (dx < 1 && Math.abs(dy) < 1 && Math.pow(dx, p) + Math.pow(Math.abs(dy), p) < 1) return false; } return true; };
}
/** Clusters of crystal shards standing on floors and hanging from ceilings. Returns the points that glint. */
export function crystals(map, n, [lmin, lmax], seed) {
  const { m, W, H, at, set } = map, r = rng(seed), glints = [];
  for (let c = 0, tries = 0; c < n && tries < 4000; tries++) { const x = Math.floor(r() * W), y = Math.floor(r() * H), dir = r() < 0.7 ? -1 : 1;
    if (!isRock(at(x, y)) || at(x, y + dir) !== V || at(x, y + dir * (lmax + 4)) !== V) continue; c++;
    const k = 3 + Math.floor(r() * 4);
    for (let s = 0; s < k; s++) { const bx = x + Math.round((s - (k - 1) / 2) * 2.4 + (r() - 0.5) * 2), L = Math.round(lmin + (lmax - lmin) * r() * (s === (k >> 1) ? 1 : 0.7)), lean = (r() - 0.5) * 0.9 + (s - (k - 1) / 2) * 0.16, hw = L > 8 ? 1.5 : 1;
      for (let j = -2; j < L; j++) { const w = j < L * 0.55 ? hw : hw * (1 - (j - L * 0.55) / (L * 0.45)), cx = bx + lean * j; for (let i = Math.round(cx - w); i <= Math.round(cx + w); i++) set(i, y + dir * (j + 1), j >= L - 2 ? X3 : i < cx ? X2 : X1); }
      if (s === (k >> 1) || r() < 0.3) glints.push([mod(Math.round(bx + lean * (L - 1)), W), mod(y + dir * L, H)]); } }
  return glints;
}
/** A pale opening to daylight with light slanting down from it across whatever lies to its lower right. */
export function opening(map, cx, cy, rx, ry, seed, rays = [[-8, 7, 150], [4, 9, 210], [19, 6, 170], [30, 8, 120]]) {
  const { W, H, at, set } = map, wob = a => 1 + 0.22 * Math.sin(a * 3 + seed) + 0.12 * Math.sin(a * 7 + seed * 2), dx = 0.8, dy = 0.6;
  for (const [off, wd, L] of rays) for (let s = 0; s < L; s++) for (let k = 0; k < wd + s * 0.035; k++) { const x = Math.round(cx + dx * s - dy * (off + k)), y = Math.round(cy + dy * s + dx * (off + k)), v = at(x, y); set(x, y, v === A ? RA : v === B ? RB : v === V || v === VL ? VR : v); }
  for (let y = -ry - 6; y <= ry + 6; y++) for (let x = -rx - 6; x <= rx + 6; x++) { const a = Math.atan2(y / ry, x / rx), d = Math.hypot(x / rx, y / ry) / wob(a); if (d <= 1) set(cx + x, cy + y, d < 0.45 ? OI : d < 0.8 ? OC : OR); }
}
/** Colour a map. pal: index -> md string or null (see through). Indices without an entry fall back: crystals and rays to rock, openings to the cavern beyond. */
export function paint({ m, W, H }, pal) {
  const b = new Bmp(W, H), col = pal.map(c => (c ? md(c) : 0)), fb = { [X1]: A, [X2]: A, [X3]: A, [RA]: A, [RB]: B, [OC]: V, [OR]: V, [OI]: V, [VL]: V, [VR]: V, [B]: A, [UB]: A, [CR]: A, [LIT]: A, [UND]: A };
  for (let i = 0; i < W * H; i++) { let v = m[i]; while (pal[v] === undefined && fb[v] !== undefined) v = fb[v]; b.d[i] = col[v] || 0; }
  return b;
}
export const P = o => { const a = []; for (const [k, v] of Object.entries(o)) a[+k] = v; return a; };
export { isRock, clamp, hash };
