// The Burning Peak's backdrop after the fire: a burnt dusk under a pall of smoke, the city burning along the whole far shore,
// sooty crags and charred forest, seen from the shore up to the summit and back down.
// Art comes from tools/art/mountain/backdrop.js; the numbers here (sizes, anchors, RIDGE, FIRES, JET) are the ones it was painted for.
const DIR = 'img/burning-peak/';
const NAMES = ['sky', 'glow', 'heat', 'planet', 'bands', 'pall', 'ocean', 'islets', 'city', 'city_fx', 'mid', 'forest_far', 'forest_near', 'fire',
  'sea_rear', 'sea_front', 'crash_pyramid', 'crash_trail', 'crash_trail_s', 'crash_puff', 'crash_burst', 'crash_site', 'crash_column', 'far_column', 'rocks', 'jet'];
const H = 224, FALL = 2.6;
// horizontal scroll per camera pixel
const F = { bands: 0.003, pall: 0.008, far: 0.004, mid: 0.1, forestFar: 0.19, forestNear: 0.3, seaRear: 0.07, seaFront: 0.15 };
// ocean rows scroll faster the nearer they are: [first row, last row, factor]
const OCEAN = [[0, 4, 0.004], [4, 10, 0.007], [10, 20, 0.012], [20, 36, 0.02], [36, 60, 0.032], [60, 92, 0.048], [92, 128, 0.07]];
const BELOW = { ocean: '#000024', mid: '#482448', forest_far: '#240024', forest_near: '#000000', sea_rear: '#480024', sea_front: '#240024' };
// the city on its island, very far off: one picture 672 wide (the island is 640), waterline at row 48, The Tower's axis at x 336;
// its fire and smoke frames are 672x80, drawn 20 above. It drifts from 0.66 to 0.34 of the width through the level
const CITY = { tx: 336, wl: 48, fh: 80, oy: 20 };
// the crashing pyramid: seven sizes in cells of 126, buried corner at (30,113) in each
const PYR = { cell: 126, ax: 30, ay: 113, k: [0.46, 0.55, 0.64, 0.73, 0.82, 0.91, 1] };
// top of the mid mountains every 4 px across the 1024 px strip (rows of mid.png), written by the generator
const RIDGE = [103, 102, 108, 107, 105, 104, 102, 100, 101, 102, 102, 105, 105, 105, 105, 104, 96, 96, 96, 96, 94, 88, 83, 78, 78, 78, 78, 78, 78, 78, 81, 88, 95, 98, 101, 67, 51, 16, 16, 16, 16, 16, 29, 41, 50, 59, 59, 56, 61, 62, 59, 67, 75, 83, 84, 84, 84, 84, 96, 99, 99, 95, 96, 100, 102, 111, 111, 111, 111, 103, 103, 103, 101, 100, 101, 102, 102, 101, 100, 99, 98, 98, 98, 100, 100, 100, 103, 106, 112, 113, 109, 107, 105, 105, 104, 101, 100, 104, 100, 98, 98, 98, 98, 91, 90, 90, 90, 92, 92, 92, 92, 102, 116, 116, 116, 116, 116, 116, 116, 116, 116, 116, 116, 115, 113, 106, 107, 106, 105, 103, 96, 96, 69, 62, 62, 59, 52, 45, 38, 32, 30, 30, 31, 31, 37, 81, 74, 68, 66, 66, 66, 66, 66, 66, 71, 75, 89, 90, 93, 97, 99, 99, 114, 116, 116, 114, 114, 113, 107, 107, 107, 107, 107, 105, 103, 101, 100, 101, 104, 113, 113, 113, 113, 115, 116, 116, 116, 116, 116, 116, 116, 116, 116, 116, 116, 113, 105, 104, 102, 95, 92, 92, 93, 96, 98, 101, 104, 106, 106, 100, 89, 77, 77, 77, 75, 62, 50, 37, 25, 25, 25, 25, 25, 25, 25, 25, 25, 24, 24, 24, 24, 28, 42, 54, 66, 75, 80, 88, 97, 105, 107, 109, 108, 108, 100, 100, 96, 97, 98, 100, 101, 100, 101, 100, 98, 98];
// fires still burning in the two forest strips: [x, y, size 0 | 1], written by the generator
const FIRES = { far: [[357,30,0],[629,27,0],[161,44,0],[531,42,0],[222,56,1],[648,50,1],[407,76,1],[626,71,1]], near: [[125,30,0],[838,31,0],[442,45,0],[729,45,0],[159,63,1],[860,64,1],[317,87,1]] };
// the jet's nine drawings, from a glint to the ones that fill the top of the picture: [x, y, w, h] in jet.png, written by the generator
const JET = [[0,0,5,5],[6,0,9,6],[16,0,14,9],[31,0,22,14],[54,0,39,28],[94,0,68,54],[163,0,128,97],[0,98,241,166],[0,265,340,218]];
// far enemy pyramids on patrol: x, y, scroll, bob, drift. They all turn and leave the moment the big one starts to fall
const PATROL = [[70, 40, 0.02, 1, 0.03], [300, 62, 0.02, 1, -0.02], [520, 18, 0.03, 1, 0.045]];
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); }, mod = (a, n) => ((a % n) + n) % n;
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const ridge = mx => (RIDGE.length ? RIDGE[mod(Math.round(mx / 4), RIDGE.length)] : 90);

export class MountainBackdrop {
  constructor() { this.img = {}; this.site = null; this.last = null; this.where = null; }
  async load(assets) {
    const get = async (k, src) => { this.img[k] = await assets.image(src); };
    await Promise.all([...NAMES.map(n => get(n, DIR + n + '.png')), get('pyramid_far', 'img/enemy/pyramid_far.png')]);
  }
  /** s: { camX, alt 0..1, along 0..1, t seconds, crash null | seconds since the pyramid began to fall, after: the crash lies behind the player, heat 0..1, layer? } */
  draw(ctx, w, s) {
    const I = this.img, a = clamp(s.alt || 0), along = clamp(s.along || 0), t = s.t || 0, camX = s.camX || 0, crash = s.crash ?? null;
    const hz = Math.round(100 + 32 * a);
    const strip = (im, off, y, sy = 0, sh = im.height) => { const W = im.width; for (let x = -mod(Math.round(off), W); x < w; x += W) ctx.drawImage(im, 0, sy, W, sh, x, y, W, sh); };
    const below = (k, y) => { if (y < H) { ctx.fillStyle = BELOW[k]; ctx.fillRect(0, Math.max(0, y), w, H - Math.max(0, y)); } };
    const frame = (im, fw, fh, f, x, y, row = 0) => ctx.drawImage(im, f * fw, row * fh, fw, fh, Math.round(x), Math.round(y), fw, fh);
    const fires = (list, off, W, y0) => { const im = I.fire; if (!im) return; for (const [fx, fy, big] of list) for (let x = fx - mod(Math.round(off), W); x < w + 12; x += W) if (x > -12) frame(im, 24, 48, (Math.floor(t * 8) + fx) % 8, x - 12, y0 + fy - 46, big); };

    // sky, Robo Planet dim behind the smoke, the glow over the burning horizon
    if (I.sky) { const y = Math.round(-96 + 72 * a); for (let x = 0; x < w; x += I.sky.width) ctx.drawImage(I.sky, x, y); } else { ctx.fillStyle = '#912424'; ctx.fillRect(0, 0, w, H); }
    if (I.planet) ctx.drawImage(I.planet, Math.round(w * 0.3 - 20 * along) - (I.planet.width >> 1), Math.round(-45 + 65 * a) - (I.planet.height >> 1));
    if (I.glow) strip(I.glow, camX * F.far, hz + 1 - I.glow.height);
    const heat = Math.round(clamp(s.heat || 0) * 4); if (heat && I.heat) strip(I.heat, 0, hz + 1 - 64, (heat - 1) * 64, 64);
    if (I.bands) strip(I.bands, camX * F.bands + t * 0.7, hz - 12 - I.bands.height);
    if (I.pyramid_far && !s.after && (crash === null || crash < 2.4)) for (const [px, py, sx, bob, drift] of PATROL) { const span = w + 39 * 2 + 260; let x = mod(px - camX * sx + (t - (crash || 0)) * 60 * drift + 39, span) - 39, y = py + 16 * a + Math.sin(t * 1.4 + px) * bob;
      if (crash !== null) { x += (x > w * 0.5 ? 1 : -1) * crash * crash * 130; y -= crash * crash * 22; }      // off they go
      frame(I.pyramid_far, 39, 30, 0, x, y); }
    if (I.pall) strip(I.pall, camX * F.pall + t * 1.5, Math.round(-70 + 30 * a));

    // the crash: where it is and how far along
    const midY = Math.round(28 + 96 * a), C = this.crashState(crash, camX, t, w, midY);
    const gone = crash === null && !!s.after;      // restarted beyond the crash: nothing is left of it but smoke far behind
    if (I.far_column && ((C && C.hit) || gone)) { const fh = I.far_column.height, fw = I.far_column.width / 8, grow = gone ? fh : Math.round(clamp((crash - FALL - 1) / 5) * fh);
      if (grow > 0) ctx.drawImage(I.far_column, (Math.floor(t * 4) % 8) * fw, fh - grow, fw, grow, Math.round(gone ? w * 0.62 : this.site.farX - camX * F.far) - 48, hz + 1 - grow, fw, grow); }

    // ocean, the burning city along the far shore, a rock or two nearer
    if (I.ocean) { const f = Math.floor(t * 3) % 4; for (const [y0, y1, k] of OCEAN) strip(I.ocean, camX * k, hz + y0, f * 128 + y0, y1 - y0); below('ocean', hz + 128); } else { ctx.fillStyle = BELOW.ocean; ctx.fillRect(0, hz, w, H - hz); }
    if (I.city) { const x = Math.round(w * (0.66 - 0.32 * along)) - CITY.tx, y = hz + 2 + Math.round(2 * a) - CITY.wl; ctx.drawImage(I.city, x, y);
      if (I.city_fx) ctx.drawImage(I.city_fx, 0, (Math.floor(t * 4) % 8) * CITY.fh, I.city_fx.width, CITY.fh, x, y - CITY.oy, I.city_fx.width, CITY.fh); }
    if (I.islets) { ctx.drawImage(I.islets, 0, 0, 48, 14, Math.round(mod(620 - camX * 0.012, w + 520)) - 60, hz + 14 + Math.round(14 * a), 48, 14); ctx.drawImage(I.islets, 0, 14, 48, 14, Math.round(mod(210 - camX * 0.03, w + 900)) - 60, hz + 24 + Math.round(34 * a), 48, 14); }

    // the jet that shot it down, far off at first: behind the pyramid, then in front of it. From 2.9 s it belongs to front()
    const J = C && crash < 2.9 ? this.jetAt(crash, C, w) : null;
    if (J && crash < 1.5) this.jet(ctx, J, crash, C, w);

    // the pyramid on its way down, or stuck in the mountain behind the ridge
    if (C && C.sx > -260 && C.sx < w + 700) { const P = I.crash_pyramid, cell = PYR.cell;
      if (C.hit) { if (P) ctx.drawImage(P, 6 * cell, 0, cell, cell, C.sx - PYR.ax, C.sy - PYR.ay, cell, cell);
        if (I.crash_column) { const grow = Math.round(clamp((crash - FALL) / 2.2) * 190); if (grow > 0) ctx.drawImage(I.crash_column, (Math.floor(t * 5) % 8) * 128, 190 - grow, 128, grow, C.sx - 116, C.cy + 6 - grow, 128, grow); }
        if (crash < FALL + 3 && I.crash_puff) this.puffs(ctx, crash, C, w); }
      else { const p = this.fall(crash, C, w), k = PYR.k[p.i], tr = p.i < 4 ? I.crash_trail_s : I.crash_trail, tk = p.i < 4 ? 0.6 : 1;
        if (I.crash_puff) this.puffs(ctx, crash, C, w);
        if (tr) frame(tr, tr.width / 4, tr.height, Math.floor(t * 12) % 4, p.x + 84 * k - 20 * tk, p.y - 86 * k - 100 * tk);
        if (P) ctx.drawImage(P, p.i * cell, 0, cell, cell, p.x - PYR.ax, p.y - PYR.ay, cell, cell); }
    }
    if (J && crash >= 1.5) this.jet(ctx, J, crash, C, w);

    // mid mountains
    if (I.mid) { strip(I.mid, camX * F.mid, midY); below('mid', midY + I.mid.height); }

    // fire, smoke and flying rock where it hit
    if (C && C.hit && C.sx > -160 && C.sx < w + 160) { const dt = crash - FALL, x = C.sx + 6;
      if (I.crash_site) frame(I.crash_site, 128, 100, Math.floor(t * 7) % 8, x - 64, C.cy - 76);
      if (dt < 8 / 12 && I.crash_burst) frame(I.crash_burst, 200, 150, Math.floor(dt * 12), x - 100, C.cy - 106);
      if (dt < 2 && I.rocks) for (let i = 0; i < 12; i++) { const vx = (hash(i) - 0.5) * 250, vy = -90 - hash(i + 20) * 170; frame(I.rocks, 12, 12, (i + Math.floor(dt * 9)) % 4, x + vx * dt - 6, C.cy - 14 + vy * dt + 210 * dt * dt - 6); } }

    // the shockwave rolls towards us: `layer` draws whatever part of it lies between these hills and the next ones
    this.where = C; const hills = [Math.round(112 + 150 * a), Math.round(130 + 210 * a)]; s.layer?.(0, ctx, w, C, hills);

    // burnt forest hills, then the sea of smoke that rises into view near the top
    if (I.forest_far) { const y = hills[0]; if (y < H) { const off = camX * F.forestFar; strip(I.forest_far, off, y); fires(FIRES.far, off, I.forest_far.width, y); below('forest_far', y + I.forest_far.height); } }
    s.layer?.(1, ctx, w, C, hills);
    if (I.forest_near) { const y = hills[1]; if (y < H) { const off = camX * F.forestNear; strip(I.forest_near, off, y); fires(FIRES.near, off, I.forest_near.width, y); below('forest_near', y + I.forest_near.height); } }
    if (I.sea_rear) { const y = Math.round(236 - 78 * smooth((a - 0.4) / 0.6)); if (y < H) { strip(I.sea_rear, camX * F.seaRear + t * 3, y); below('sea_rear', y + I.sea_rear.height); } }
    if (I.sea_front) { const y = Math.round(240 - 58 * smooth((a - 0.5) / 0.5)); if (y < H) { strip(I.sea_front, camX * F.seaFront + t * 6, y); below('sea_front', y + I.sea_front.height); } }
    s.layer?.(2, ctx, w, C, hills);
    this.last = { camX, t };
  }
  /** Drawn last, over the ground and Flash (same `s` as draw): the jet as it comes at us and passes overhead (crash 2.9 to 3.7 s). It stays above row 85. */
  front(ctx, w, s) {
    const crash = s.crash ?? null, C = this.where; if (crash === null || !C || crash < 2.9 || crash > 3.7) return;
    const J = this.jetAt(crash, C, w); if (J) this.jet(ctx, J, crash, C, w);
  }
  /** Which drawing of the jet and where its middle is: a glint behind the pyramid at 0.4 s, following it in, pulling up at the hit, then straight at us and over the top. */
  jetAt(c, C, w) {
    if (c < 0.4 || c > 3.7 || !JET.length) return null;
    const ax = w - 14, ay = 10, bx = C.sx + 0.2 * w, by = 14, cx = clamp(C.sx + 0.1 * w, 0.3 * w, 0.7 * w), cy = 24; let i, x, y;
    if (c < 2.3) { const u = (c - 0.4) / 1.9; i = c < 0.62 ? 0 : c < 1.05 ? 1 : c < 1.5 ? 2 : c < 1.95 ? 3 : 4; x = ax + (bx - ax) * u; y = ay + (by - ay) * u; }
    else if (c < 2.9) { const u = (c - 2.3) / 0.6; i = c < 2.66 ? 4 : 5; x = bx + (cx - bx) * u; y = by + (cy - by) * u - Math.sin(u * Math.PI) * 7; }
    else if (c < 3.2) { const u = (c - 2.9) / 0.3; i = c < 3.04 ? 5 : 6; x = cx + (0.5 * w - cx) * 0.6 * u; y = cy - 2 * u; }
    else { const u = (c - 3.2) / 0.5; i = c < 3.45 ? 7 : 8; x = cx + (0.5 * w - cx) * (0.6 + 0.4 * u); y = 22 - 110 * u * u; }
    const q = JET[i]; return { i, x: Math.round(x), y: Math.round(Math.min(y, 84 - q[3] / 2)) };
  }
  jet(ctx, J, c, C, w) {
    const im = this.img.jet, q = JET[J.i]; if (!im) return;
    if (J.i === 0 && Math.floor(c * 20) % 3 === 0) return;      // the glint flickers
    ctx.drawImage(im, q[0], q[1], q[2], q[3], J.x - (q[2] >> 1), J.y - (q[3] >> 1), q[2], q[3]);
    // a few thin teal bolts into the pyramid while it is still far
    if (!C.hit) for (let j = 0; j < 3; j++) { const u = (c - 0.75 - j * 0.22) / 0.2; if (u < 0 || u >= 1) continue;
      const p = this.fall(c, C, w), k = PYR.k[p.i], tx = p.x + 34 * k, ty = p.y - 56 * k, dx = tx - J.x, dy = ty - J.y, len = Math.hypot(dx, dy) || 1, x = J.x + dx * u, y = J.y + dy * u;
      for (let n = 0; n < 4; n++) { ctx.fillStyle = n ? '#00dab6' : '#daffff'; ctx.fillRect(Math.round(x - dx / len * n * 2), Math.round(y - dy / len * n * 2), 2, 2); } }
  }
  /** Picks the spot on the mid mountains the pyramid hits and keeps it. Returns where its buried corner (sx, sy) and the wound in the ridge (cy) are on screen. */
  crashState(crash, camX, t, w, midY) {
    if (crash === null) { this.site = null; return null; }
    if (!this.site) {
      if (crash > FALL + 0.6) this.site = { mx: camX * F.mid - 900, row: 100, top: 90, farX: w * 0.6 + camX * F.far };   // joined long after: it has scrolled away, only the far smoke is left
      else { // aim so the corner ends near 44 % of the width (a little further on if the camera is moving), where the most of the pyramid will show above the ridge
        const L = this.last, v = L && t > L.t ? (camX - L.camX) / (t - L.t) : 0, lead = v > 30 ? clamp(v * (FALL - crash) * F.mid, 0, 0.22 * w) + 0.04 * w : 0, base = camX * F.mid + w * 0.44 + lead, need = PYR.ay + 10 - midY;
        let best = 0, bv = 1e9; for (let d = -40; d <= 40; d += 4) { const row = Math.max(ridge(base + d) + 12, need); let hide = Math.abs(d) * 0.3 + 2 * Math.max(0, ridge(base + d - 12) - row + 8); for (let dx = 0; dx <= 80; dx += 16) hide += Math.max(0, row - 0.9 * dx - ridge(base + d + dx)); if (hide < bv) { bv = hide; best = d; } }
        const mx = Math.round(base + best); this.site = { mx, row: Math.max(ridge(mx) + 12, need), top: ridge(mx), farX: null }; }
    }
    const S = this.site, sx = Math.round(S.mx - camX * F.mid), hit = crash >= FALL;
    if (hit && S.farX === null) S.farX = sx + camX * F.far;
    return { sx, sy: midY + S.row, cy: midY + S.top + 4, hit };
  }
  /** Where the falling pyramid's corner is and which size to draw: in from the top right, small and far, steepening and growing as it comes. */
  fall(c, C, w) {
    const u = clamp(c / FALL), x0 = w + 16, y0 = Math.min(62, C.sy - 50), k = 0.46 + 0.54 * Math.pow(u, 1.5);
    return { x: Math.round(x0 + (C.sx - x0) * u), y: Math.round(y0 + (C.sy - y0) * u * u), i: clamp(Math.round((k - 0.46) / 0.09), 0, 6) };
  }
  /** Smoke left hanging along the path it fell. */
  puffs(ctx, crash, C, w) {
    const im = this.img.crash_puff; for (let i = 0; i < 19; i++) { const ti = 0.15 + i * 0.13, age = crash - ti, st = Math.floor(age / 0.24); if (age < 0 || st > 7) continue;
      const p = this.fall(ti, C, w), k = PYR.k[p.i], x = p.x + 104 * k + age * 9 + (hash(i + 7) - 0.5) * 12, y = p.y - 96 * k - age * 5 + (hash(i + 31) - 0.5) * 12;
      ctx.drawImage(im, st * 40, 0, 40, 40, Math.round(x) - 20, Math.round(y) - 20, 40, 40); }
  }
}
