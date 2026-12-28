// A so-so human player: sees what is ahead, reacts late, sometimes misjudges. Plays every section many times and
// reports hits and deaths, which shows where the level is too hard or too easy.
//   node tools/casual.mjs [tries] [easy|normal|hard] [level number] [from these checkpoints only, e.g. b0,c1]
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS } from '../js/levels/index.js';
import { World, buildLevel } from '../js/sim/world.js';

const def = LEVELS[(workerData?.level ?? +(process.argv[4] ?? 1)) - 1], level = buildLevel(def), T = level.terrain;
const beacons = level.things.filter(t => t.type === 'beacon').sort((a, b) => a.x - b.x);
function player(seed) {
  let r = seed * 7919 + 13; const rnd = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296; let wait = 0, plan = null, delay = 0, idle = 0, bestX = 0;
  return w => {
    const p = w.player, x = p.x, y = p.y, foot = y + p.h, f = 1, out = { right: true }; if (x > bestX + 4) { bestX = x; idle = 0; } else idle++;
    if (plan) { const o = plan.f(plan.t++); if (plan.t >= plan.n) plan = null; return o; }
    const go = (n, fn) => { plan = { n, f: fn, t: 0 }; return fn(0); };
    const floorAt = dx => { let b = null; for (const s of w.solids) if (!s.gone && Math.abs(s.x - (x + dx)) < s.w / 2 && s.y > y - 100 && s.y < y + 190) b = s.y; const q = T.floorBelow(x + dx, y - 70, 260); return q ? (b === null ? q.y : Math.min(b, q.y)) : b; };
    const v = Math.max(2.5, Math.abs(p.gs || p.vx)), look = 26 + v * 9 * (0.7 + rnd() * 0.6);
    const foe = w.enemies.filter(e => !e.dead && e.x > x - 10 && e.x < x + 130 && Math.abs(e.y - y) < 90).sort((a, b) => a.x - b.x)[0];
    const boss = w.boss;
    if (boss) return bossPlay(w, p, rnd, go);
    const vent = p.ground && w.objs.find(o => o.type === 'vent' && Math.abs(o.x - x) < 26 + Math.abs(p.gs) * 9 && Math.abs(o.x - x) > 18 && (o.x > x) === (p.gs >= 0) && Math.abs(o.y - foot) < 30); if (vent && (vent.on || vent.warn) && rnd() < 0.93 && w.chase?.dir !== 'up') return p.gs > 0.5 ? { left: true } : p.gs < -0.5 ? { right: true } : {};
    if (w.chase?.dir === 'down') { const o = sinkPlay(w, p, rnd, go, () => idle > 260 && !(idle = 0)); if (o) return o; }
    if (w.chase?.dir === 'up' || w.crashT > 0 && w.crashT < 400 && x > level.crash + 1000) { const o = climbPlay(w, p, rnd, go, () => idle > 260 && !(idle = 0)); if (o) return o; }
    if (p.ground) {
      const gate = w.objs.find(o => o.type === 'gate' && o.x > x + 8 && o.x < x + 46 + v * 7 && foot > o.y - o.h && y - 20 < o.y); if (gate && (gate.on || gate.warn)) return p.gs > 1 ? { left: true } : {};
      if (idle > 200) { idle = 0; return rnd() < 0.5 ? go(70, t => t < 40 ? { left: true } : { right: true, jump: t > 44 }) : go(60, t => t < 40 ? { down: true, jump: t % 8 < 4 } : { right: true }); }
      if (foe && foe.x - x < look + 26 && foe.x > x) {
        const live = foe.live || foe.phase === 'warn'; if (live) return p.gs > 0.6 ? { left: true } : {};
        if (foe.type === 'bulwark') return foe.x - x < 90 ? go(44, t => ({ right: true, jump: t < 14 || (t > 22 && t < 34) })) : out; if (rnd() < 0.35 && foe.hh > 11 && Math.abs(foe.y - y) < 26 && foe.x - x > 40) return go(16, t => ({ shoot: t % 15 < 3 })); if (Math.abs(p.gs) > 2.5 && Math.abs(foe.y - y) < 28 && rnd() < 0.6) return go(34, () => ({ right: true, down: true })); if (foe.y > y - 70) return go(26, t => ({ right: true, jump: t < 10 + rnd() * 6 }));
      }
      const spike = w.objs.find(o => (o.type === 'spikes' || o.type === 'flame') && o.x - o.w / 2 > x && o.x - o.w / 2 < x + look && Math.abs(o.y - foot) < 30); if (spike) return go(34, t => ({ right: true, jump: t < 18 }));
      const shot = w.eshots.find(s => Math.abs(s.x - x) < 80 && (s.vx < 0 ? s.x > x : s.x < x) && Math.abs(s.y - y) < 40); if (shot && rnd() < 0.25) return go(24, t => ({ right: true, jump: t < 10 }));
      const ride = w.solids.find(q => q.type === 'platform' && q.x > x && q.x - 36 < x + 330 && Math.abs(q.y - foot) < 130); if (ride && floorAt(30) === null && T.floorBelow(x + 34, y - 70, 260) === null) { const gap = ride.x - 36 - x; if (gap > 95) return p.gs > 0.5 ? { left: true } : {}; return go(24, t => ({ right: true, jump: t < (gap > 40 ? 15 : 9) })); }
      const box = w.solids.find(q => q.box && !q.gone && q.x > x && q.x < x + 60 && q.y > y - 40); if (box && rnd() < 0.5) return go(30, t => ({ right: true, shoot: t % 14 < 3 }));
      if (floorAt(look) === null || floorAt(look * 0.6) === null) return go(16 + Math.floor(rnd() * 10), t => ({ right: true, jump: true }));
      const wall = T.walls.find(q => q.dir < 0 && q.x > x && q.x < x + 40 && q.y0 < foot - 6 && q.y1 > y) || w.solids.find(s => s.box && !s.gone && s.x > x && s.x < x + 50 && Math.abs(s.y + 14 - y) < 40); if (wall) return go(40, t => ({ right: true, jump: t < 16 || (t > 22 && t < 38) }));
    } else {
      if (p.lockOn && rnd() < 0.09) return go(8, t => ({ homing: t < 3 })); const down = floorAt(10 + p.vx * 6), here = floorAt(0);
      if (p.vy > 2.2 && p.canDouble && down === null && here === null) return go(20, t => ({ right: true, jump: t > 1 })); if (here !== null && down === null && p.vy > 0) return { left: p.vx > 1.5 };
    }
    if (rnd() < 0.002) return go(14, () => ({})); return out;
  };
}
function bossPlay(w, p, rnd, go) {
  const b = w.boss, dx = b.x - p.x, mid = w.lock.x + w.viewW / 2; if (b.state === 'intro') return {};
  if (b.vulnerable && b.t > 14) { if (!p.ground) return p.lockOn && rnd() < 0.2 ? go(6, t => ({ homing: t < 3 })) : { right: dx > 0, left: dx < 0 }; if (Math.abs(dx) < 90) return go(22, t => ({ right: dx > 0, left: dx < 0, jump: t < 9 })); return { right: dx > 0, left: dx < 0 }; }
  const s = w.eshots.find(q => q.vx && Math.abs(q.x - p.x) < 62 + rnd() * 26 && (q.x - p.x) * q.vx < 0 && Math.abs(q.y - p.y) < 40); if (s && p.ground) return rnd() < 0.55 ? go(16, t => ({ jump: t < 12 })) : {};
  if (b.marks.length > 2 && b.gap) return Math.abs(b.gap - p.x) > 8 ? { right: b.gap > p.x, left: b.gap < p.x } : {}; if (b.marks.length === 1) return { right: p.x >= b.x, left: p.x < b.x };
  return Math.abs(mid - p.x) > 50 ? { right: mid > p.x, left: mid < p.x } : {};
}
/** Going up with something hot underneath: looks for the next ledge, gets under it, jumps, sometimes misjudges. */
function climbPlay(w, p, rnd, go, stuck) {
  const foot = p.y + p.h, tops = [];
  if (p.run?.style === 'rail' || p.run?.next?.style === 'rail') return { right: true };
  if (stuck()) return go(30, t => ({ [rnd() < 0.5 ? 'left' : 'right']: true, jump: t < 14 }));
  for (const r of T.runs) if (r.fill === 30 && r.minX < p.x + 330 && r.maxX > p.x - 330) tops.push({ a: r.minX, b: r.maxX, y: r.minY, vine: !!r.next, spring: w.objs.find(o => o.type === 'spring' && o.o.run === r) });
  for (const s of w.solids) if (!s.gone && !s.box && Math.abs(s.x - p.x) < 330) tops.push({ a: s.x - s.w / 2, b: s.x + s.w / 2, y: s.y });
  const sp = w.objs.find(o => o.type === 'spring' && Math.abs(o.y - foot) < 12 && Math.abs(o.x - p.x) < 260); if (p.ground && sp) return Math.abs(sp.x - p.x) < 9 ? {} : { right: sp.x > p.x, left: sp.x < p.x };
  let best = null, q = -1e9; for (const s of tops) { const up = foot - s.y; if (up < (p.ground ? 24 : -30) || up > (p.ground ? 148 : p.canDouble ? 120 : 60)) continue; const tx = Math.max(s.a + 16, Math.min(s.b - 16, p.x)), d = Math.abs(tx - p.x), v = Math.min(up, 100) - d * 0.55 + (s.vine ? 40 : 0) + (s.spring ? 25 : 0); if (v > q) { q = v; best = { tx, d, up }; } }
  if (!best) return p.ground ? null : { right: p.vx < -0.5, left: p.vx > 0.5 };
  const at = p.x + (p.ground ? p.gs * 6 : p.vx * 12), side = { right: best.tx > at + 5, left: best.tx < at - 5 };
  if (p.ground) { if (best.d > 60 + rnd() * 30 || Math.abs(p.gs) > 3.4) return Math.abs(p.gs) > 3.4 && best.d < 60 ? { right: p.gs < 0, left: p.gs > 0 } : side; const slip = Math.floor(rnd() * 9), dbl = best.up > 80; return go(slip + (dbl ? 46 : 30), t => t < slip ? {} : ({ ...side, jump: t < slip + 19 || (dbl && t > slip + 26) })); }
  return side;
}
/** Going down with something hot overhead: runs for the nearest way off the ledge, hops what burns, sometimes misjudges. */
function sinkPlay(w, p, rnd, go, stuck) {
  const foot = p.y + p.h, r = p.run; if (r && r.fill === 'bottom') return null; if (r && r.style === 'rail') { const q = r.at(p.s, {}); if (Math.abs(q.ty) < 0.12) return { right: true }; const d = q.ty > 0 ? 1 : -1; return rnd() < 0.02 ? {} : { right: d > 0, left: d < 0 }; }
  const wall = side => T.walls.some(q => q.dir === -side && q.y0 < foot - 10 && q.y1 > foot - 10 && (side > 0 ? q.x > p.x - 4 && q.x < p.x + 520 && Math.abs(q.x - edge(side)) < 26 : q.x < p.x + 4 && Math.abs(q.x - edge(side)) < 26)), edge = side => p.plat ? p.plat.x + side * p.plat.w / 2 : side > 0 ? r.maxX : r.minX;
  if (!p.ground) { const hot = w.objs.find(o => (o.type === 'flame' || o.type === 'spikes' || o.type === 'vent' && o.on) && o.y > p.y && o.y < p.y + 130 && Math.abs(o.x - p.x) < 30); if (hot && rnd() < 0.8) return { right: hot.x <= p.x, left: hot.x > p.x }; return { right: p.vx < -0.6, left: p.vx > 0.6 }; }
  if (p.plat) return rnd() < 0.02 ? go(30, t => ({ [rnd() < 0.5 ? 'left' : 'right']: true })) : {};
  if (r.next) return { right: true };
  if (stuck()) return go(34, t => ({ [rnd() < 0.5 ? 'left' : 'right']: true, jump: t < 16 }));
  const L = wall(-1) ? 1e9 : p.x - r.minX, R = wall(1) ? 1e9 : r.maxX - p.x, dir = w.sinkRun === r ? w.sinkDir : (L < R ? -1 : 1) * (rnd() < 0.06 && L < 1e8 && R < 1e8 ? -1 : 1); w.sinkRun = r; w.sinkDir = dir;
  const bad = w.objs.find(o => (o.type === 'flame' || o.type === 'spikes') && o.o.run === r && (o.x - p.x) * dir > 0 && Math.abs(o.x - p.x) < o.w / 2 + 26 + Math.abs(p.gs) * 5); if (bad && rnd() < 0.85) return go(24, t => ({ right: dir > 0, left: dir < 0, jump: t < 15 }));
  return { right: dir > 0, left: dir < 0 };
}
export { player };
function run(i, tries, diff) {
  const from = beacons[i], to = beacons[i + 1]; let hits = 0, deaths = 0, stuck = 0, time = 0, at = {};
  for (let k = 0; k < tries; k++) {
    const w = new World(def, level, { checkpoint: { id: from.o.id, x: from.x }, difficulty: diff, seed: k + 1 }), bot = player(k + 1); let t = 0;
    const limit = to ? 60 * 100 : 60 * 170; while (t < limit) { const b = w.player.bolts; w.step(bot(w)); w.events.length = 0; t++; if (w.player.bolts < b) { hits++; const c = Math.round(w.player.x / 100) * 100; at[c] = (at[c] || 0) + 1; } if (w.player.dead) { deaths++; const c = 'D' + Math.round(w.player.x / 100) * 100; at[c] = (at[c] || 0) + 1; break; } if (to ? w.checkpoint && w.checkpoint.x >= to.x - 1 : w.won) break; } if (t >= limit) { stuck++; const c = 'S' + Math.round(w.player.x / 100) * 100; at[c] = (at[c] || 0) + 1; } time += t;
  }
  return `${from.o.id} to ${to ? to.o.id : 'win'}: hits ${(hits / tries).toFixed(1)}, dies ${Math.round(100 * deaths / tries)}%, stuck ${Math.round(100 * stuck / tries)}%, ${(time / tries / 60).toFixed(0)}s | ${Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([x, n]) => x + ':' + n).join(' ')}`;
}
if (isMainThread && process.argv[1].endsWith('casual.mjs')) {
  const tries = +(process.argv[2] ?? 30), diff = process.argv[3] ?? 'normal', out = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(7, os.cpus().length - 2) }, async () => { while (next < beacons.length) { const i = next++; if (process.argv[5] && !process.argv[5].split(',').includes(beacons[i].o.id)) continue; out[i] = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { i, tries, diff, level: +(process.argv[4] ?? 1) } }).on('message', ok).on('error', no)); } })); console.log(out.filter(Boolean).join('\n'));
} else if (workerData?.tries) parentPort.postMessage(run(workerData.i, workerData.tries, workerData.diff));
