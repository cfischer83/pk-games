// Is the cave fair on the way down?   Steps, runs and jumps off every edge in the cave, in every way a player might, and reports every hazard he comes down on:
// was it on the screen when he left the ground, and for how long before it hit him?   node tools/fair.mjs
import { LEVELS } from '../js/levels/index.js';
import { World, buildLevel, VIEW_H } from '../js/sim/world.js';
const def = LEVELS[2], L = buildLevel(def), T = L.terrain, VW = 400, blind = new Map(), seen = new Map(); let falls = 0;
const beacons = L.things.filter(t => t.type === 'beacon');
const parts = [];      // every edge: x, y, which way it is left
for (const r of L.runs) { const n = r.px.length - 1; if (!r.prev) parts.push([r.px[0], r.py[0], -1]); if (!r.next) parts.push([r.px[n], r.py[n], 1]); }
const uniq = [...new Map(parts.map(p => [p.map(Math.round).join(), p])).values()].filter(([x, y, d]) => L.cave.open(x + d * 14, y - 12) && (T.floorBelow(x + d * 16, y - 6, 2000)?.y ?? 1e9) > y + 40);
const wells = L.things.filter(t => ['spikes', 'poison', 'steam'].includes(t.type));
const styles = [['step', 1.3, 0], ['walk', 2.4, 0], ['run', 4.6, 0], ['hop', 2.4, 10], ['jump', 3.4, 18]], after = { on: d => ({ [d > 0 ? 'right' : 'left']: true }), let: () => ({}), back: d => ({ [d > 0 ? 'left' : 'right']: true }) };
const inView = (c, o, w) => { const b = o.type === 'poison' ? [o.x - o.w / 2, o.y, o.x + o.w / 2, o.y + 10] : o.type === 'spikes' ? [o.x - o.w / 2, o.y - 14, o.x + o.w / 2, o.y] : [o.x - 6, o.y - 6, o.x + 6, o.y + 6], W = VW / c.zoom, H = VIEW_H / c.zoom, ox = c.x - (W - VW) / 2, oy = c.y - (H - VIEW_H) / 2; return b[2] > ox + 6 && b[0] < ox + W - 6 && b[3] > oy + 4 && b[1] < oy + H - 8; };
for (const [ex, ey, d] of uniq) for (const [sn, gs, hold] of styles) for (const [an, keep] of Object.entries(after)) for (const ph of [0, 60, 120]) {
  const w = new World(def, L, { viewW: VW, checkpoint: null }); w.clock = ph; const p = w.player, x0 = ex - d * (gs > 2 ? [150, 90, 26].find(q => Math.abs((T.floorBelow(ex - d * q, ey - 40, 200)?.y ?? 1e9) - ey) < 24 && !wells.some(o => Math.abs(o.y - ey) < 12 && (o.x - ex + d * (q + 30)) * d > 0 && (ex - o.x) * d > 0)) ?? 26 : 26), f = T.floorBelow(x0, ey - 40, 200); if (!f) continue; w.lock = null; w.boss = null; w.arena = null;
  p.run = f.run; p.s = w.sAt(f.run, x0); p.ground = true; p.gs = 0; p.place(); w.prog = null; w.camTo(true); let hit = null; for (const o of w.objs) if (['spikes', 'poison', 'steam'].includes(o.type)) { const t = o.touch.bind(o); o.touch = (W, P) => { const b = P.hurtT; t(W, P); if (P.hurtT > b && !hit) hit = o; }; } for (const o of w.objs) if (o.type === 'stal') o.gone = true;
  p.bolts = 9; for (let i = 0; i < 70 && p.ground; i++) { p.gs = 0; w.step({}); } if (hit || !p.ground) continue; p.gs = d * gs; p.face = d; const first = new Map(); let cam = null, t = 0, from = p.y;
  for (; t < 400; t++) { const near = (ex - p.x) * d < (hold ? 12 : -1e9); const k = p.ground && !cam ? { ...after.on(d), jump: hold && near } : cam && t - cam.t < hold ? { ...after.on(d), jump: true } : keep(d); if (p.ground && !cam) p.gs = d * Math.min(gs, Math.abs(p.gs) + 0.4); w.step(k); if (!p.ground && !cam) cam = { ...w.cam, t }; for (const o of w.objs) if (wells.length && !first.has(o) && ['spikes', 'poison', 'steam'].includes(o.type) && inView(w.cam, o, w)) first.set(o, t); if (hit || cam && p.ground) break; if (p.dead) break; }
  if (!cam) continue; falls++; if (!hit || p.y - from < 40 && hit.type !== 'spikes') continue; const vis = inView(cam, hit, w), warn = t - (first.get(hit) ?? t), key = `${hit.type} at ${Math.round(hit.x)},${Math.round(hit.y)}`, m = vis ? seen : blind, e = m.get(key) ?? { n: 0, warn: 999, from: new Set() }; e.n++; e.warn = Math.min(e.warn, warn); e.from.add(`${Math.round(ex)},${Math.round(ey)}${d > 0 ? '>' : '<'}`); m.set(key, e);
}
console.log(uniq.length, 'edges,', falls, 'falls'); const show = m => [...m].sort((a, b) => b[1].n - a[1].n).map(([k, e]) => `  ${k}: ${e.n} times, least notice ${(e.warn / 60).toFixed(2)} s, from ${[...e.from].join(' ')}`).join('\n');
console.log('NOT ON SCREEN when he left the ground:', [...blind.values()].reduce((a, e) => a + e.n, 0)); console.log(show(blind)); console.log('on screen when he left:', [...seen.values()].reduce((a, e) => a + e.n, 0)); console.log(show(seen));
if (blind.size) process.exitCode = 1;
