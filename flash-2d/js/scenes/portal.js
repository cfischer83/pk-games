// The scene after level 3: what the portal is, told on black; the portal itself; the four walking up to it and in; and "50 years earlier" on white.
// It runs on the opening story's machinery (story.js): same pictures-in-layers, same skipping, same printed look.
import { StoryScene } from './story.js';
import { DIR } from '../render/paintings.js';
import { drawText, measureText } from '../render/ui.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = k => k * k * k * (k * (k * 6 - 15) + 10), out = k => 1 - (1 - k) ** 3, inn = k => k * k * k;
const TOLD = ['Hidden deep within this cavern, a portal has stood open for centuries.', 'It is anchored to this place, moving with the Bannet rather than remaining fixed among the stars.', 'Travelers can choose any moment since the portal first awakened, but they will always emerge here, in the cave as it existed at that point in time.'];
const LATER = ['50', 'years', 'earlier'];
const HERO = n => [`walk_${n}`, `walk_${n}_head`, `walk_${n}_back`], LIDS = n => [`walk_${n}_half`, `walk_${n}_shut`], TEAM = ['flash', 'zean', 'foxina', 'keenara'];
const LIGHT = [0.50, 0.86, 1], BEAT = 0.54, STEP = 2 * BEAT;             // a beat of the music is one of their steps
const APART = [0, 262, 534, 778];                                // how far behind Flash each one walks, so that no hair or tail hides a face
const THROUGH = [5, 8, 11, 14].map(b => b * BEAT);              // when each of them goes through
const SHUT = 292;                                               // this far from the portal they close their eyes, just before its light is on their faces
const spin = t => [0.05 * Math.sin(t * 0.31), 0.13 + 0.035 * Math.cos(t * 0.23)];

export class PortalScene extends StoryScene {
  async load() { const w = fetch(DIR + 'walk.json').then(r => r.json()).catch(() => ({})); const job = super.load(); if (this.film?.ok) this.film.walk = this.walk = await w; await job; }
  /** Only the pictures that exist: not every hero has hair hanging down behind. */
  fetch(i) { if (this.walk) for (const s of this.shots) s.art = s.art.filter(n => { const m = /^walk_(\w+?)_(back|head|half|shut)$/.exec(n); return !m || this.walk[m[1]]?.[m[2] === 'half' || m[2] === 'shut' ? 'lids' : m[2]]; }); else return; super.fetch(i); }
  /** The walk of one of them after he has covered `way` units of ground at size h. */
  pace(n, way, h) { return way / ((this.walk?.[n]?.stride ?? 420) * h / 1000); }

  words(c, view) {
    const s = this.shots[this.index()]; if (s.page) this.page(c, view, s); else if (s.count) this.count(c, view, s); super.words(c, view);
  }
  cueMusic() { const s = this.shots[this.index()]; if (s.music && s.music !== this.cue) { this.cue = s.music; this.game.audio.music(s.music, { fade: s.at ?? 1.2 }); } }
  line() { const s = this.shots[this.index()]; return s.page || s.count ? null : super.line(); }
  /** The telling: each sentence comes up whole and stays, set out from the start so nothing moves when the next one arrives. */
  page(c, view, s) {
    const W = view.uiW, size = Math.min(34, 34 * W / 1180), h = size * 1.42, gap = size * 0.95, t = this.T - s.start, rows = TOLD.map(q => this.wrap(q, Math.min(W - 150, 960), size)), all = rows.reduce((a, r) => a + r.length * h, 0) + gap * (rows.length - 1); let y = 360 - all / 2 + size * 0.86; const gone = 1 - seg(t, s.dur - 0.5, s.dur - 0.05);
    rows.forEach((r, i) => { const k = ease(seg(t, s.lines[i][0], s.lines[i][0] + 0.9)), older = i < rows.length - 1 ? seg(t, s.lines[i + 1][0], s.lines[i + 1][0] + 1.2) : 0; for (const q of r) { if (k > 0) drawText(c, q, W / 2 - measureText(q, { size, weight: 2 }) / 2, y, { size, weight: 2, color: '#f6f0e4', alpha: k * gone * (1 - 0.32 * older) }); y += h; } y += gap; });
  }
  /** "50 years earlier", a word at a time, each in the place it will have in the finished line. */
  count(c, view, s) {
    const W = view.uiW, t = this.T - s.start, size = Math.min(76, 76 * W / 1100), o = { size, weight: 3 }, sp = size * 0.42, w = LATER.map(q => measureText(q, o)), all = w.reduce((a, b) => a + b, 0) + sp * (w.length - 1); let x = W / 2 - all / 2;
    LATER.forEach((q, i) => { const k = seg(t, s.lines[i][0], s.lines[i][0] + 0.5); if (k > 0) drawText(c, q, x, 384 + (1 - out(k)) * 10, { ...o, color: '#14224f', alpha: ease(k) }); x += w[i] + sp; });
  }

  build() {
    const cave = ['portal_cave', 'portal_frame'], side = ['portal_side', 'portal_side_near'], hall = ['cave_walk', 'cave_walk_floor', 'cave_walk_near'], team = TEAM.flatMap(HERO), blue = (a, o = {}) => ({ hue: [0.42, 0.80, 1, 1], a, ...o });
    return [
      { name: 'told', page: true, dur: 18.6, over: 0, music: 'portal_told', art: [], lines: [[0.9, TOLD[0]], [5.3, TOLD[1]], [9.6, TOLD[2]]], vign: 0, draw(f) { f.fill([0, 0, 0]); } },
      { name: 'portal', dur: 10 * BEAT, over: 0, music: 'portal', at: 0.12, art: cave, lines: [], from: [[0.62, 0.88, 1], 0.35], sfx: [[0, 'portal_open', { vol: 1 }]], vign: 0.5,
        draw(f, t, k, o) {
          const e = ease(clamp(k * 0.94 + 0.03)); f.cam = { x: 0, y: lerp(-4, -22, e), z: lerp(1.0, 1.34, e) }; const beat = 0.5 + 0.5 * Math.sin(t * 1.7), lit = 0.60 + 0.07 * beat + 0.4 * (1 - out(seg(t, 0, 1.2))); f.img('portal_cave', 0, 0, { d: 0.9, tint: [lit * 0.86, lit * 0.92, lit * 1.06] }); for (const q of [-1, 1]) f.glow(q * 900, 0, 640, [0.01, 0.01, 0.05], 0.75, { d: 0.9, add: false });
          f.glow(0, -25, 560, [0.14, 0.40, 0.95], 0.20 + 0.08 * beat, { d: 0.9 }); f.rays(0.5, 0.5, [0.32, 0.66, 1], 0.26 + 0.08 * beat); f.vortex(0, -25, 330, 340, { d: 0.9, at: spin(t + 3), n: 7, rim: 0.8, pen: 1.7 }); const m = spin(t + 3), cx = m[0] * 330, cy = -25 + m[1] * 340;
          f.glow(cx, cy, 210 + 14 * beat, [0.75, 0.95, 1], 0.32, { d: 0.9 }); f.rays(0.5, 0.5 + 0.1 * e, [0.32, 0.66, 1], 0.10 + 0.05 * beat); f.embers(blue(0.55, { drift: 14 })); f.img('portal_frame', 0, 0, { d: 1.7 }); f.embers(blue(0.4, { n: 0.6, scale: 2.4, drift: 30 }));
        } },
      { name: 'walk', dur: 12 * BEAT, over: 0, from: [[0.62, 0.88, 1], 0.7], music: 'portal', art: [...hall, ...team], lines: [], vign: 0.5,
        draw(f, t, k, o) {
          const H = 442 * Math.min(1, f.W / 1240), v = 0.42 * H / STEP, way = v * t, e = ease(k), G = 262, tile = (n, w, y, d, x0 = 0, tint) => { const x = ((x0 - way * d) % w + w) % w; for (let i = -1; i <= 1; i++) f.img(n, x + (i - 0.5) * w, y, { d: 1, ay: 0, tint }); };
          f.cam = { x: 0, y: 0, z: 1 + 0.05 * e }; f.img('cave_walk', 200 - way * 0.34, 16, { d: 0.6 }); f.glow(f.W * 0.52, 30, 900, [0.14, 0.42, 0.95], 0.12 + 0.22 * e, { d: 0.6 }); f.rays(1.06, 0.48, [0.32, 0.68, 1], 0.16 + 0.22 * e); tile('cave_walk_floor', 1300, G - 65, 1, 0, [0.74, 0.80, 0.94]);
          f.glow(f.W * 0.5, G + 10, 700, [0.22, 0.6, 1], 0.14 + 0.18 * e, { sy: 0.14 }); this.troop(f, t, H, G, i => (382 - APART[i] + 14 * e) * (H / 442), 0.75 + 0.25 * e); f.embers(blue(0.55, { drift: -70 })); tile('cave_walk_near', 1500, -425, 1.7, 700); f.glow(f.W * 0.56, 0, 560, [0.45, 0.82, 1], 0.04 + 0.26 * e); f.embers(blue(0.45, { n: 0.6, scale: 2.4, drift: -160 }));
        } },
      { name: 'enter', dur: 19.5 * BEAT, over: 0, music: 'portal', art: [...side, ...team, ...TEAM.flatMap(LIDS)], lines: [], to: [[1, 1, 1], 1.1], vign: 0.45,
        sfx: [...THROUGH.map(h => [h - 0.34, 'portal_pass', { vol: 0.8 }]), [19.5 * BEAT - 3.05, 'portal_white', { vol: 1 }]],
        draw(f, t, k, o) {
          const m = Math.min(1, f.W / 1240), H = 430, v = 0.42 * H / STEP, gx = 330, G = 260, e = ease(k), hits = THROUGH, hurt = hits.reduce((a, h) => a + (t > h - 0.25 ? Math.min(1, (t - h + 0.25) / 0.25) * Math.exp(-Math.max(0, t - h) * 2.6) : 0), 0), swell = inn(seg(t, 14.6 * BEAT, 19.4 * BEAT)); o.vign = 0.45 * (1 - Math.min(1, swell * 2.2));
          f.cam = { x: lerp(40, 150, e) * (1 + (1 - m) * 0.6), y: lerp(6, 20, e), z: lerp(1.0, 1.12, e) + 0.5 * swell }; const beat = 0.5 + 0.5 * Math.sin(t * 1.9), lit = 0.80 + 0.05 * beat + 0.22 * hurt + 0.4 * swell; f.img('portal_side', 0, 0, { d: 1, tint: [lit * 0.90, lit * 0.94, lit * 1.02] });
          // the far side of the cave lies in shadow, the light sits round the portal and on the floor in front of it
          f.glow(gx - 1010, -40, 760, [0.01, 0.01, 0.06], 0.55, { add: false }); f.glow(gx, -25, 520, [0.14, 0.42, 0.98], 0.16 + 0.05 * beat + 0.3 * hurt + swell); f.rays((f.place(gx, 0)[0] / f.W) + 0.5, 0.5, [0.34, 0.7, 1], 0.14 + 0.25 * hurt + swell);
          f.vortex(gx, -25, 200, 302, { at: [0.10 + 0.4 * spin(t)[0], spin(t)[1] + 0.06], n: 6.2, rim: 0.8, pen: 1.4, hurt: Math.min(1, hurt), open: 0.5 + 0.7 * hurt + 9 * swell, speed: 0.22 }); f.glow(gx + 16, 26, 180 + 60 * hurt, [0.75, 0.95, 1], 0.32 + 0.4 * hurt); f.glow(gx - 160, G + 14, 560, [0.24, 0.62, 1], 0.16 + 0.2 * hurt, { sy: 0.13 });
          this.troop(f, t, H, G, i => gx - v * (hits[i] - t), 1, gx); hits.forEach((h, i) => { const q = t - h; if (q > -0.12 && q < 0.9) { const a = q < 0 ? 1 + q / 0.12 : (1 - q / 0.9) ** 2; f.glow(gx + 6, G - H * 0.42, 150 + 260 * Math.max(0, q), [0.7, 0.94, 1], 0.95 * a, { sy: 1.5 }); } });
          f.rays((f.place(gx, 0)[0] / f.W) + 0.5, 0.5, [0.34, 0.7, 1], 0.07 + 0.18 * hurt + swell); f.embers(blue(0.5, { drift: -40 })); f.img('portal_side_near', 0, 0, { d: 1.45 }); f.embers(blue(0.35, { n: 0.6, scale: 2.4, drift: -90 })); if (swell > 0) { f.glow(gx, -10, 300 + 1900 * swell, [1, 1, 1], Math.min(1, swell * 2.4)); f.glow(gx, -10, 200 + 1200 * swell, [1, 1, 1], Math.min(1, swell * 2)); }
        } },
      { name: 'later', count: true, light: true, dur: 5.6, over: 0, music: 'portal', art: [], to: ['black', 0.9], lines: LATER.map((w, i) => [(1.5 + 1.5 * i) * BEAT, w]), sfx: LATER.map((w, i) => [(1.5 + 1.5 * i) * BEAT, 'portal_word', { vol: 0.8 }]), vign: 0, draw(f, t, k, o) { f.fill([1, 1, 1]); o.flash = 1; o.flashc = [1, 1, 1]; } },
    ];
  }
  /** The four of them, Flash in front. at(i) = where each one is; the light comes from the right. With gate they vanish into the portal there, and it draws in what trails behind them. */
  troop(f, t, H, G, at, lit, gate) {
    const v = 0.42 * H / STEP, size = { flash: 0.97, zean: 0.92, foxina: 1.02, keenara: 1 }, back = { flash: 0, zean: -7, foxina: 3, keenara: -4 }, late = { flash: 0, zean: 0.37, foxina: 0.71, keenara: 0.18 };
    for (const i of [3, 1, 2, 0]) { const n = TEAM[i], x = at(i), y = G + back[n], p = this.pace(n, v * t, H * size[n]) + late[n]; const past = gate === undefined ? 0 : Math.max(0, x - gate); if (past > 80) continue; const near = gate === undefined ? 0 : seg(x, gate - 330, gate), eyes = gate === undefined || x < gate - SHUT ? 'head' : x < gate - SHUT + 26 ? 'half' : 'shut'; f.glow(x + 14, y + 2, 120, [0, 0, 0.02], 0.55 * (1 - seg(past, 0, 40)), { sy: 0.13, add: false });
      f.hero(n, x, y, H * size[n], p, { tint: [lerp(0.86, 0.94, lit), lerp(0.90, 0.98, lit), 1.04], rim: [...LIGHT, 0.95 * lit], edge: 15 + 10 * near, wash: [0.80, 0.95, 1, 0.30 * near * near + 0.7 * seg(past, 10, 80)], a: 1 - seg(past, 42, 78), eyes, seam: n === 'foxina' ? [0.45, 0.78] : [0, 0], gate: gate === undefined ? [0, 0, 0] : [f.place(gate - past * 1.9, 0)[0], 70, i * 7.3] }); }
  }
}
