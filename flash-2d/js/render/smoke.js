// The cloud of smoke and fire that chases Flash. Billows are made once as pixel art (heaped-up lobes in flat tones, lit
// from the upper left, glowing from the fire underneath), then rolled along the front in layers.
const LV = [0, 36, 72, 109, 145, 182, 218, 255], hex = s => [...s].map(c => LV[+c]);
const RAMPS = {                        // shadow to light; `glow` is the fire showing on the under side
  dark: { tone: ['101', '102', '212', '323'], glow: ['200', '410'] },
  lit: { tone: ['102', '212', '323', '434', '545'], glow: ['400', '610', '730'] },
  pale: { tone: ['212', '323', '434', '545', '656'], glow: ['323', '433'] },
  fire: { tone: ['500', '610', '730', '750', '763', '776'], glow: null },
  mist: { tone: ['445', '556', '667', '777', '777'], glow: ['445'] }, haze: { tone: ['334', '445', '556', '667'], glow: ['334'] },
};
for (const r of Object.values(RAMPS)) { r.tone = r.tone.map(hex); r.glow = r.glow?.map(hex); }
const SIZES = [7, 12, 19, 28, 40, 54];
const frac = v => v - Math.floor(v), h1 = (a, b = 0) => frac(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);

function billow(kind, R, seed) {
  const N = R * 2 + 6, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), id = g.createImageData(N, N), { tone, glow } = RAMPS[kind];
  // Lobes heaped from the back (top) to the front (bottom): each one is a clean round shape with its own light and shadow
  const L = []; const ring = R < 16 ? 5 : 7; for (let i = 0; i < ring; i++) { const a = -1.2 + i / ring * 6.283 + h1(seed, i) * 0.5, q = 0.36 + h1(seed, i + 20) * 0.16; L.push([Math.cos(a) * (0.97 - q), Math.sin(a) * (0.97 - q), q]); }
  L.push([0, 0, 0.6]); if (R > 16) for (let i = 0; i < 3; i++) L.push([(h1(seed, i + 40) - 0.5) * 0.7, (h1(seed, i + 50) - 0.45) * 0.7, 0.3 + h1(seed, i + 60) * 0.12]); L.sort((a, b) => a[1] - b[1]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5 - N / 2) / R, v = (y + 0.5 - N / 2) / R; let hit = null; for (const l of L) if ((u - l[0]) ** 2 + (v - l[1]) ** 2 <= l[2] ** 2) hit = l; if (!hit) continue;
    const nx = (u - hit[0]) / hit[2], ny = (v - hit[1]) / hit[2], nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); let col;
    if (kind === 'fire') { const hot = 1.02 - Math.hypot(u * 0.95, v * 0.95 - 0.12) * 0.86 - (1 - nz) * 0.3; col = tone[Math.max(0, Math.min(tone.length - 1, Math.floor(hot * tone.length)))]; }
    else { const under = ny * 0.72 + nx * 0.2 + v * 0.5; if (under > 0.72) col = glow[Math.min(glow.length - 1, Math.floor((under - 0.72) * 6))]; else { const light = -nx * 0.45 - ny * 0.7 + nz * 0.42 - v * 0.18; col = tone[Math.max(0, Math.min(tone.length - 1, Math.floor((light * 0.56 + 0.4) * tone.length)))]; } }
    const o = (y * N + x) * 4; id.data[o] = col[0]; id.data[o + 1] = col[1]; id.data[o + 2] = col[2]; id.data[o + 3] = 255;
  }
  g.putImageData(id, 0, 0); return c;
}

export class Smoke {
  /** steam: what rises here is steam, not smoke and fire. */
  constructor(steam = false) { this.steamy = steam; this.set = {}; for (const k in RAMPS) if (/^(mist|haze)$/.test(k) === steam) this.set[k] = SIZES.map((R, i) => [0, 1, 2, 3].map(s => billow(k, R, s * 7 + i * 3 + 1)));
    if (steam) return; const g = document.createElement('canvas').getContext('2d'); for (const dir of ['up', 'down', 'right']) this.deep(g, dir, 200, 8, 8, 0, 0);   // paint the big sheets now, not when the cloud turns up
  }
  /** The inside of the cloud, far behind the front: two sheets of billows made once, sliding slowly over each other. */
  deep(g, dir, F, W, H, base, t) {
    const up = dir !== 'right', down = dir === 'down';
    const L = 464, D = 420; this.sheets ??= {}; const mk = rows => { const c = document.createElement('canvas'); c.width = up ? L : D; c.height = up ? D : L; const x = c.getContext('2d');
      for (const [out, kind, r, n, seed] of rows) for (let i = 0; i < n; i++) for (const w of [-L, 0, L]) { const a = (i + h1(i, seed) * 0.6) * L / n + w, d = out + (h1(i, seed + 1) - 0.5) * 26; this.ball(x, kind, r, i + seed, up ? a : D - d, up ? (down ? D - d : d) : a); } return c; };
    const S = this.sheets[dir] ??= [mk([[300, 'dark', 54, 8, 1], [246, 'lit', 54, 7, 2], [196, 'dark', 54, 8, 3], [146, 'lit', 54, 8, 4]]), mk([[118, 'fire', 34, 4, 7], [106, 'dark', 54, 6, 5], [92, 'lit', 40, 5, 6]])];
    // far inside it: billows that repeat both ways, so there is never an end to see, however far it has gone past
    const M = 348, mass = this.sheets.mass ??= (() => { const c = document.createElement('canvas'); c.width = c.height = M; const x = c.getContext('2d'); x.fillStyle = '#480024'; x.fillRect(0, 0, M, M);
      for (let n = 0; n < 64; n++) { const i = n * 37 % 64, kind = h1(i, 81) < 0.55 ? 'dark' : 'lit', bx = (i % 8 + h1(i, 82) * 0.8) * M / 8, by = (Math.floor(i / 8) + h1(i, 83) * 0.8) * M / 8; for (const ox of [-M, 0, M]) for (const oy of [-M, 0, M]) this.ball(x, kind, 54, i, bx + ox, by + oy); } return c; })();
    const back = up ? (down ? F - 170 : H - F - 170) : F - 170;                       // how much of the picture lies that deep
    if (back > 0) { g.save(); g.beginPath(); if (down) g.rect(0, 0, W, back); else if (up) g.rect(0, F + 170, W, back); else g.rect(0, 0, back, H); g.clip();
      const slide = t * 7, ox = -((((up ? base + slide : -F) % M) + M) % M), oy = -((((up ? (down ? -F : -F) : base + slide) % M) + M) % M); for (let a = ox; a < W; a += M) for (let b = oy; b < H; b += M) g.drawImage(mass, Math.round(a), Math.round(b)); g.restore(); }
    S.forEach((im, i) => { const slide = (i ? 9 : -5) * t, off = -((((base + slide) % L) + L) % L), out = 74 - i * 10 + Math.sin(t * (0.7 + i * 0.4)) * 5; for (let a = off; a < (up ? W : H); a += L) if (up) g.drawImage(im, Math.round(a), Math.round(down ? F - out + 60 - D : F + out - 60)); else g.drawImage(im, Math.round(F - out + 60 - D), Math.round(a)); });
  }
  ball(g, kind, r, v, x, y) { let i = 0; while (i < SIZES.length - 1 && (SIZES[i] + SIZES[i + 1]) / 2 < r) i++; const im = this.set[kind][i][v & 3]; g.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height / 2)); }
  /** c: a Chase. Its front is where it starts to burn; what is drawn ahead of that is loose smoke. */
  draw(g, cam, W, H, c, t, assets, rock) {
    if (!c.on || c.power <= 0) return; if (c.kind === 'steam') { this.steam(g, cam, W, H, c, t, rock); return; } const down = c.dir === 'down', up = c.dir !== 'right', k = down ? 1 : -1, off = (1 - c.power) * 170, F = (up ? c.front - cam.y : c.front - cam.x) + (c.dir === 'up' ? off : -off);      // up: it lies along the picture; k: which way is out of it
    const reach = c.dir === 'up' ? H - F : F; if (reach < -100) return;                 // still out of sight
    const len = up ? W : H, base = up ? cam.x : cam.y, place = (along, out) => up ? [along - cam.x, F + k * out] : [F + out, along - cam.y], o = { len, base, place, t, up };
    // the light it throws ahead of itself
    g.save(); { const G = up ? g.createLinearGradient(0, F, 0, F + k * 170) : g.createLinearGradient(F, 0, F + 170, 0); for (let i = 0; i <= 6; i++) G.addColorStop(i / 6, `rgba(255,109,20,${(0.26 * c.power * (1 - i / 6) ** 1.7).toFixed(3)})`); g.fillStyle = G; if (down) g.fillRect(0, F - 60, W, 230); else if (up) g.fillRect(0, F - 170, W, 230); else g.fillRect(F - 60, 0, 230, H); } g.restore();
    // loose smoke running ahead
    this.row(g, 'pale', { ...o, step: 52, rate: 0.4, from: -8, to: 84, r0: 19, r1: 5, seed: 1, drift: 30 });
    this.row(g, 'lit', { ...o, step: 44, rate: 0.34, from: -26, to: 52, r0: 28, r1: 10, seed: 2, drift: 22 });
    // the body, far billows first
    g.fillStyle = '#240024'; if (down) g.fillRect(0, 0, W, F - 40); else if (up) g.fillRect(0, F + 40, W, H); else g.fillRect(0, 0, F - 40, H);
    if (reach > 60) this.deep(g, c.dir, F, W, H, base, t);
    this.churn(g, 'lit', { ...o, step: 50, out: -88, r: 54, rate: 0.17, seed: 12 });
    this.churn(g, 'fire', { ...o, step: 34, out: -38, r: 34, rate: 0.42, seed: 14 });
    if (up && assets?.has('fx.firebig')) for (let k = Math.floor((base - 40) / 37); k * 37 < base + len + 40; k++) { const [x, y] = place(k * 37 + h1(k, 5) * 18, -20 + Math.sin(t * 4 + k) * 6); assets.draw(g, 'fx.firebig', t * 10 + h1(k) * 4, x, down ? y - 14 : y + 14, { flip: h1(k, 3) < 0.5, ...(down ? { sy: -1 } : {}) }); }
    this.churn(g, 'lit', { ...o, step: 58, out: -34, r: 40, rate: 0.26, seed: 15, gaps: 0.3 });
    this.churn(g, 'dark', { ...o, step: 74, out: -22, r: 28, rate: 0.36, seed: 16, gaps: 0.35 });
    // sparks
    for (let i = 0; i < 26; i++) { const q = frac(t * (0.5 + h1(i, 7) * 0.5) + h1(i)), [x, y] = place(base + h1(i, 2) * len + Math.sin(t * 3 + i) * 8, q * 130 - 16); g.fillStyle = q < 0.4 ? '#ffff91' : q < 0.75 ? '#ff9124' : '#b62400'; g.fillRect(Math.round(x), Math.round(y), q < 0.6 ? 2 : 1, q < 0.6 ? 2 : 1); }
  }
  /** Steam filling a cave from below: white billows heaving up through the rooms, never over the rock. */
  steam(g, cam, W, H, c, t, rock) {
    const off = (1 - c.power) * 190, F = c.front - cam.y + off; if (F > H + 130) return; const base = cam.x, len = W, place = (along, out) => [along - cam.x, F - out], o = { len, base, place, t, up: true };
    const out = g, q = this.sheet ||= document.createElement('canvas'); if (q.width !== W || q.height !== H) { q.width = W; q.height = H; } g = q.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
    // the damp glow it pushes ahead of itself
    { const G = g.createLinearGradient(0, F, 0, F - 190); for (let i = 0; i <= 6; i++) G.addColorStop(i / 6, `rgba(214,232,255,${(0.30 * c.power * (1 - i / 6) ** 1.6).toFixed(3)})`); g.fillStyle = G; g.fillRect(0, F - 190, W, 260); }
    this.row(g, 'haze', { ...o, step: 46, rate: 0.36, from: -10, to: 96, r0: 20, r1: 4, seed: 1 }); this.row(g, 'mist', { ...o, step: 58, rate: 0.30, from: -20, to: 60, r0: 26, r1: 8, seed: 2 });
    g.fillStyle = '#9191b6'; g.fillRect(0, F + 34, W, H + 200);
    for (const [kind, step, out, r, rate, seed, gaps] of [['haze', 62, -190, 54, 0.10, 21, 0], ['mist', 70, -168, 48, 0.12, 22, 0.25], ['haze', 58, -124, 54, 0.13, 23, 0], ['mist', 66, -100, 46, 0.15, 24, 0.2], ['haze', 52, -66, 54, 0.17, 12, 0], ['mist', 44, -40, 42, 0.24, 14, 0.1], ['haze', 58, -26, 34, 0.26, 15, 0.35], ['mist', 50, -12, 28, 0.32, 16, 0.25]]) this.churn(g, kind, { ...o, step, out, r, rate, seed, gaps });
    // drops thrown up and lost again
    for (let i = 0; i < 22; i++) { const q = frac(t * (0.45 + h1(i, 7) * 0.45) + h1(i)), [x, y] = place(base + h1(i, 2) * len + Math.sin(t * 2.4 + i) * 7, q * 120 - 10); g.fillStyle = q < 0.5 ? '#ffffff' : '#b6daff'; g.fillRect(Math.round(x), Math.round(y), q < 0.5 ? 2 : 1, q < 0.5 ? 2 : 1); }
    // rock and ledges stay in front of it
    g.globalCompositeOperation = 'destination-out'; rock?.(g); out.drawImage(q, 0, 0);
  }
  /** The shockwave from the crash, rolling out of the distance towards the lens. Called between the layers of the backdrop:
   *  layer 0 lies behind the far woods, 1 behind the near ones, 2 in front of them. `at`: where the pyramid struck, on screen.
   *  u: 0 at the impact, 1 when it reaches us; it goes on a little beyond that while it washes over. */
  shock(g, W, layer, at, hills, u, t) {
    if (u < 0 || u > 1.5 || !at) return; const H = 224, q = Math.min(1, u), cx = Math.max(-60, Math.min(W + 60, at.sx)), foot = Math.max(at.cy + 8, hills[0] + 14), fell = Math.min(1, u / 0.2), y0 = at.cy + 8 + (foot - at.cy - 8) * fell * fell, yc = y0 + (H - 14 - y0) * (0.24 * q + 0.3 * q * q + 0.46 * q ** 4);   // the ground line of its front, faster and faster as it nears
    const mine = yc < hills[0] + 12 ? 0 : yc < hills[1] + 14 ? 1 : 2; if (layer !== mine) return;
    const k = Math.max(0, Math.min(1, (yc - y0) / (H - y0))), R = W * (0.06 + 0.34 * q * fell + 2.8 * q * q), tall = 16 + 118 * k ** 0.8 + 70 * Math.max(0, q - 0.8) * 5, r = 9 + 45 * k ** 0.85, fade = u > 1 ? (u - 1) / 0.5 : 0; if (fade >= 1) return;
    const lift = fade * 120, line = x => { const e = 1 - ((x - cx) / R) ** 2; return e <= 0 ? null : y0 + (yc - y0) * Math.sqrt(e) + lift; };
    // the blast itself: a thin bright ring racing ahead over the hills
    if (u < 0.42) { const b = u / 0.42, rx = W * (0.05 + 1.15 * b), ry = rx * 0.22; g.save(); g.globalAlpha = 1 - b; g.strokeStyle = '#ffffda'; g.lineWidth = 3.5 * (1 - b) + 1; g.beginPath(); g.ellipse(cx, y0, rx, ry, 0, 0, 7); g.stroke(); g.strokeStyle = '#ff9124'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(cx, y0, rx * 0.93, ry * 0.93, 0, 0, 7); g.stroke(); g.restore(); }
    // it struck high up: fire and smoke pour down the rock face to the foot of the mountain
    const drop = foot - at.cy - 8; if (drop > 20 && u < 0.75) { const n = Math.ceil(drop / 9), thin = u < 0.4 ? 1 : 1 - (u - 0.4) / 0.35; for (let i = 0; i <= n; i++) { const d = i / n; if (d > fell * fell + 0.02) break; for (const [kind, r, k] of [['dark', 17, 1], ['lit', 14, 2], ['fire', 12, 3]]) { if (kind === 'fire' && u > 0.36) continue; const a = t * 2 + h1(i, 60 + k) * 6.283; this.ball(g, kind, Math.max(5, r * (0.7 + 0.5 * d) * thin), i + k, cx + (h1(i, 63 + k) - 0.5) * (22 + 34 * d) + Math.cos(a) * 3, at.cy + 8 + drop * d + Math.sin(a) * 3 - (1 - thin) * 20); } } }
    // glow on everything it is about to reach
    g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { g.fillStyle = `rgba(182,60,8,${0.09 * (1 - fade) * (0.4 + k)})`; g.fillRect(0, Math.round(yc - tall * (0.4 + i * 0.4)), W, H); } g.restore();
    const row = (kind, up, size, step, seed, wob) => { const s = Math.max(5, r * step); for (let i = Math.floor((cx - R) / s); i * s < cx + R; i++) { const x = i * s + (h1(i, seed) - 0.5) * s * 0.8; if (x < -60 || x > W + 60) continue; const y = line(x); if (y === null) continue; const edge = Math.min(1, (1 - Math.abs(x - cx) / R) * 3.2), a = t * (1.6 + h1(i, seed + 1)) + h1(i, seed + 2) * 6.283; this.ball(g, kind, Math.max(5, r * size * (0.55 + 0.45 * edge) * (0.85 + 0.3 * h1(i, seed + 3))), i, x + Math.cos(a) * r * wob, y - tall * up * (0.45 + 0.55 * edge) + Math.sin(a) * r * wob); } };
    // the body behind the front, so nothing shows through a big one
    if (k > 0.12) { g.fillStyle = '#480024'; for (let x = 0; x < W; x += 4) { const y = line(x + 2); if (y !== null) g.fillRect(x, Math.round(y - tall * 0.7 * Math.min(1, (1 - Math.abs(x - cx) / R) * 3)), 4, H); } }
    row('dark', 1, 1, 0.95, 31, 0.16); row('lit', 0.8, 0.95, 0.9, 32, 0.2); row('dark', 0.58, 0.8, 1.3, 33, 0.2); row('fire', 0.42, 0.86, 0.72, 34, 0.24); row('lit', 0.22, 0.6, 1.25, 35, 0.3); row('fire', 0.06, 0.62, 0.6, 36, 0.26); row('pale', -0.1, 0.36, 0.7, 37, 0.5);
    for (let i = 0; i < 30; i++) { const f = frac(t * (0.7 + h1(i, 7) * 0.6) + h1(i)), x = cx + (h1(i, 2) * 2 - 1) * Math.min(R, W), y = line(x); if (y === null) continue; g.fillStyle = f < 0.4 ? '#ffff91' : f < 0.75 ? '#ff9124' : '#b62400'; const s = k > 0.4 ? 2 : 1; g.fillRect(Math.round(x + Math.sin(t * 4 + i) * 6), Math.round(y - tall * (0.3 + f * 1.1)), s, s); }
  }
  /** The moment it hits: a surge of smoke and fire up past the lens, from below, over the ground and Flash's feet. s: 0 to 1. */
  surge(g, W, s, t) {
    if (s <= 0 || s >= 1) return; const up = Math.sin(Math.PI * Math.min(1, s * 1.08) ** 0.85) ** 1.3 * 122, F = 262 - up;
    for (const [kind, out, r, step, seed] of [['dark', 14, 54, 46, 51], ['fire', -6, 40, 30, 52], ['lit', 20, 34, 52, 53], ['pale', 44, 15, 40, 54], ['fire', -30, 54, 40, 55]]) for (let i = -1; i * step < W + step; i++) { const a = t * 3 + h1(i, seed) * 6.283; this.ball(g, kind, r * (0.75 + 0.4 * h1(i, seed + 1)), i, i * step + h1(i, seed + 2) * step + Math.cos(a) * 7, F - out - h1(i, seed + 3) * 34 + Math.sin(a) * 6); }
  }
  /** Billows that boil in place along the front. */
  churn(g, kind, { step, len, base, place, t, out, r, rate, seed, up, gaps = 0 }) {
    for (let k = Math.floor(base / step) - 2; k * step < base + len + step * 2; k++) { if (h1(k, seed) < gaps) continue; const a = t * rate * 6.283 * (h1(k, seed + 1) < 0.5 ? 1 : 0.8) + h1(k, seed + 2) * 6.283, o = out + Math.sin(a) * 11 + (h1(k, seed + 3) - 0.5) * 18, along = k * step + Math.cos(a) * 9 + h1(k, seed + 4) * step * 0.6; const [x, y] = place(along, o); this.ball(g, kind, r * (0.88 + 0.16 * h1(k, seed + 6)), k, x, y); }
  }
  /** Puffs that break away from the front, shrink and drift upward. */
  row(g, kind, { step, len, base, place, t, rate, from, to, r0, r1, seed, up, drift }) {
    for (let k = Math.floor(base / step) - 1; k * step < base + len + step; k++) { const q = frac(t * rate * (0.7 + h1(k, seed) * 0.6) + h1(k, seed + 9)), e = 1 - (1 - q) ** 2; let [x, y] = place(k * step + h1(k, seed + 5) * step + (up ? Math.sin(q * 4 + k) * 9 : 0), from + (to - from) * e * (0.6 + h1(k, seed + 6) * 0.5)); if (!up) y -= q * drift; const r = r0 + (r1 - r0) * q; this.ball(g, kind, r, k, x, y); }
  }
}
