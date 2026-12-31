// A so-so human player: sees what is ahead, reacts late, sometimes misjudges. Plays every section many times and
// reports hits and deaths, which shows where the level is too hard or too easy.
//   node tools/casual.mjs [tries] [easy|normal|hard] [level number] [from these checkpoints only, e.g. b0,c1]
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS } from '../js/levels/index.js';
import { World, buildLevel } from '../js/sim/world.js';

const def = LEVELS[(workerData?.level ?? +(process.argv[4] ?? 1)) - 1], level = buildLevel(def), T = level.terrain;
const beacons = level.things.filter(t => t.type === 'beacon'); if (!level.path) beacons.sort((a, b) => a.x - b.x);
function player(seed) {
  const cave = { prog: null, best: 0, idle: 0 }; let r = seed * 7919 + 13; const rnd = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296; let wait = 0, plan = null, delay = 0, idle = 0, bestX = 0;
  return w => {
    const p = w.player, x = p.x, y = p.y, foot = y + p.h, f = 1, out = { right: true }; if (x > bestX + 4) { bestX = x; idle = 0; } else idle++;
    if (plan) { const o = plan.f(plan.t++); if (plan.t >= plan.n) plan = null; return o; }
    const go = (n, fn) => { plan = { n, f: fn, t: 0 }; return fn(0); };
    const floorAt = dx => { let b = null; for (const s of w.solids) if (!s.gone && Math.abs(s.x - (x + dx)) < s.w / 2 && s.y > y - 100 && s.y < y + 190) b = s.y; const q = T.floorBelow(x + dx, y - 70, 260); return q ? (b === null ? q.y : Math.min(b, q.y)) : b; };
    const v = Math.max(2.5, Math.abs(p.gs || p.vx)), look = 26 + v * 9 * (0.7 + rnd() * 0.6);
    const foe = w.enemies.filter(e => !e.dead && e.x > x - 10 && e.x < x + 130 && Math.abs(e.y - y) < 90).sort((a, b) => a.x - b.x)[0];
    if (def.theme === 'light') { const o = cityPlay(w, p, rnd, go, cave); if (o) return o; }
    const boss = w.boss;
    if (boss) return level.path ? keeperPlay(w, p, rnd, go) : bossPlay(w, p, rnd, go); if (level.path) return cavePlay(w, p, rnd, go, cave);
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
const sg = v => v < 0 ? -1 : 1, to = (d, o = {}) => ({ right: d > 0, left: d < 0, ...o });
/** Finding the way through a cave: follows the path, waits for steam, hops pools and spikes, rides rafts, climbs from ledge to ledge. */
function cavePlay(w, p, rnd, go, st) {
  const P = level.path, foot = p.y + p.h; st.prog = P.along(p.x, p.y, st.prog, 420); if (st.prog > st.best + 5) { st.best = st.prog; st.idle = 0; } else st.idle++;
  const sure = st.best - st.prog < 160 ? st.best : st.prog;      // round a bend once is round it
  let i = P.s.findIndex(s => s > sure + 16); if (i < 0) i = P.pts.length - 1; if (st.i === i + 1 && P.s[i] - sure < 40) i = st.i; st.i = i; const [nx, ny] = P.pts[i], rise = foot - 20 - ny, dir = Math.abs(nx - p.x) > 16 ? sg(nx - p.x) : sg((P.pts[i + 1]?.[0] ?? nx + 1) - p.x), v = Math.abs(p.gs);
  const ends = level.ends ??= level.runs.flatMap(r => { const n = r.px.length - 1; return [{ a: r.px[0], b: r.px[0] + 70, y: r.py[0] }, { a: r.px[n] - 70, b: r.px[n], y: r.py[n] }]; });
  const tops = [...ends, ...level.blocks.map(b => ({ a: b.x, b: b.x + b.w, y: b.y })), ...w.solids.filter(s => !s.gone && !s.off).map(s => ({ a: s.x - s.w / 2, b: s.x + s.w / 2, y: s.y, s }))].filter(t => t.a < p.x + 420 && t.b > p.x - 420).map(t => {      // only the part of a ledge that is neither spiked nor under a jet
    for (const o of w.objs) { const [a, b] = o.type === 'spikes' && Math.abs(o.y - t.y) < 6 ? [o.x - o.w / 2 - 8, o.x + o.w / 2 + 8] : o.steam && (o.dir === 'left' || o.dir === 'right') && o.y > t.y - 60 && o.y < t.y ? (o.dir === 'left' ? [o.x - 104, o.x] : [o.x, o.x + 104]) : o.steam && o.dir === 'up' && Math.abs(o.y - t.y) < 6 ? [o.x - 20, o.x + 20] : [0, 0]; if (b > t.a && a < t.b) t = a - t.a > t.b - b ? { ...t, b: a } : { ...t, a: b }; } return t; });
  const pools = w.objs.filter(o => o.type === 'poison'), poolAt = x => pools.find(o => Math.abs(o.x - x) < o.w / 2 && o.y > p.y && o.y < foot + 200);
  const loose = w.objs.find(o => o.type === 'stal' && (o.state === 'shake' || o.state === 'fall') && Math.abs(o.x - p.x) < 26 && o.y < p.y);
  if (st.idle > 420) { st.idle = 0; st.prog = null; st.best = 0; const d = rnd() < 0.5 ? 1 : -1; return go(46, t => to(d, { jump: t < 16 || (t > 24 && t < 38) })); }
  const steer = (tx, slack = 6) => { const at = p.x + p.vx * 11; return Math.abs(tx - at) < slack ? {} : to(tx - at); };
  if (!p.ground) {      // in the air: make for what was aimed at, else for safe ground near the path
    if (p.hurtT > 0) return to(dir);
    if (!st.aim && p.sprung && p.vy < -1) { const apex = foot - p.vy * p.vy / 0.46, [ax, ay] = P.at ? (q => Array.isArray(q) ? q : [q.x, q.y])(P.at(Math.min(P.len, st.prog + 190))) : [nx, ny]; let q = 1e9; for (const t of tops) if (t.y > apex + 12 && t.y < foot - 40) { const c = Math.hypot(Math.max(0, t.a - p.x, p.x - t.b), 0) * 0.6 + Math.hypot((t.a + t.b) / 2 - ax, t.y - 20 - ay); if (c < q) { q = c; st.aim = { ...t, tx: (t.a + t.b) / 2 }; } } }      // thrown up by a spring: pick where to come down
    if (st.aim) { const t = st.aim.s ? { ...st.aim, a: st.aim.s.x - st.aim.s.w / 2, b: st.aim.s.x + st.aim.s.w / 2, y: st.aim.s.y } : st.aim, tx = Math.max(t.a + 14, Math.min(t.b - 14, st.aim.tx ?? p.x)); if (p.vy > 0.5 && p.canDouble && !p.sprung && foot > t.y - 34 && Math.abs(tx - p.x) > 20 && foot < t.y + 60) return go(12, () => to(tx - p.x, { jump: true })); return steer(tx); }
    const pl = p.vy > 0 && poolAt(p.x + p.vx * 8); if (pl) { const tx = Math.abs(pl.x - pl.w / 2 - p.x) < Math.abs(pl.x + pl.w / 2 - p.x) ? pl.x - pl.w / 2 - 20 : pl.x + pl.w / 2 + 20; if (p.canDouble && p.vy > 2 && foot > pl.y - 50) return go(12, () => to(tx - p.x, { jump: true })); return steer(tx); }
    const hot = w.objs.find(o => o.type === 'spikes' && o.y > p.y && o.y < p.y + 200 && Math.abs(o.x - p.x) < o.w / 2 + 16); if (hot && rnd() < 0.8) return to(hot.x < p.x ? 1 : -1); return rise < -60 ? steer(nx, 14) : to(dir);
  }
  st.aim = null;
  const hop = (t, n = 0) => { const top = t.s ? { ...t } : t, tx = Math.max(t.a + 16, Math.min(t.b - 16, p.x + sg((t.a + t.b) / 2 - p.x) * 30)), high = foot - t.y, far = Math.max(0, Math.max(t.a - p.x, p.x - t.b)), dbl = high > 70 || far > 120, slip = Math.floor(rnd() * 8) + n; st.aim = { ...top, tx: tx + (rnd() - 0.5) * 16 }; const d = sg(tx - p.x); return go(slip + (dbl ? 44 : 22), k => k < slip ? {} : ({ ...(Math.abs(tx - p.x) > 8 ? to(d) : {}), jump: k < slip + (far > 60 || high > 50 ? 18 : 11) || (dbl && k > slip + 26) })); };
  const pit = pools.find(o => Math.abs(o.x - p.x) < o.w / 2 && foot > o.y + 10 && foot < o.y + 60); if (pit) return go(24, t => to(pit.w < 200 ? dir : pit.x - p.x, { jump: t < 17 }));      // out of the poison
  // ---- down from ledge to ledge: off whichever end is open and clear
  const nerve = st.nerve ??= new Map(), brave = o => { const k = o.x + ',' + o.y + ',' + Math.floor((w.clock + o.ph) / o.period); if (!nerve.has(k)) nerve.set(k, rnd() < 0.1); return nerve.get(k); };      // once per burst: now and then he chances it
  const jets = w.objs.filter(o => o.steam && (o.on || o.warn) && Math.abs(o.x - p.x) < 300 && Math.abs(o.y - p.y) < 300 && !brave(o)).map(o => o.dir === 'up' ? [o.x - 14, o.y - 96, o.x + 14, o.y] : o.dir === 'down' ? [o.x - 14, o.y, o.x + 14, o.y + 96] : o.dir === 'left' ? [o.x - 96, o.y - 12, o.x, o.y + 12] : [o.x, o.y - 12, o.x + 96, o.y + 12]).filter(a => a[3] > p.y - 20 && a[1] < foot);
  const inside = jets.find(a => p.x > a[0] - 9 && p.x < a[2] + 9), ahead = d => jets.find(a => d > 0 ? a[0] > p.x && a[0] - p.x < 34 + v * 11 : a[2] < p.x && p.x - a[2] < 34 + v * 11);
  const blk = rise < -60 && level.blocks.find(b => Math.abs(b.y - foot) < 5 && p.x > b.x - 8 && p.x < b.x + b.w + 8);
  if (blk) { const cost = d => { const e = d < 0 ? blk.x : blk.x + blk.w; if (!level.cave.open(e + d * 16, blk.y - 10)) return 1e6; return Math.abs(e - p.x) + (w.objs.some(o => o.type === 'spikes' && Math.abs(o.y - blk.y) < 6 && (o.x - p.x) * d > 0) ? 500 : 0) + Math.abs(e - nx) * 0.3; }, d = cost(-1) < cost(1) ? -1 : 1; if (!inside && ahead(d)) return v > 0.5 ? to(-sg(p.gs)) : {}; if (v > 3.4) return {}; return to(d); }
  if (inside && rnd() < 0.8) return to(p.x < (inside[0] + inside[2]) / 2 ? (inside[2] - inside[0] > 40 && !level.cave.open(inside[0] - 4, p.y) ? 1 : -1) : (inside[2] - inside[0] > 40 && !level.cave.open(inside[2] + 4, p.y) ? -1 : 1));
  if (loose && rnd() < 0.5) return loose.state === 'fall' || rnd() < 0.5 ? to(dir) : to(-dir);
  // ---- up from ledge to ledge
  globalThis.__trace?.({ prog: Math.round(st.prog), best: Math.round(st.best), i, nx: Math.round(nx), rise: Math.round(rise), dir, idle: st.idle }); if (rise > 34 && !(P.at(st.prog + 4).steep === false && rise < 60 && !tops.length)) {
    const sp = w.objs.find(o => o.type === 'spring' && Math.abs(o.y - foot) < 12 && Math.abs(o.x - p.x) < 300); if (sp) { const next = tops.filter(t => t.y < foot - 60 && t.y > foot - 260).sort((a, b) => b.y - a.y)[0]; st.aim = next && { ...next, tx: (next.a + next.b) / 2 }; return Math.abs(sp.x - p.x) < 7 ? {} : v > 2.4 && Math.abs(sp.x - p.x) < 50 ? to(-sg(p.gs)) : to(sp.x - p.x); }
    let best = null, q = -1e9; for (const t of tops) { const up = foot - t.y; if (t.s && t.s === p.plat || up < 18 || up > 146) continue; const d = Math.max(0, t.a - p.x, p.x - t.b); if (d > 175) continue; const val = up * 0.5 - d * 0.5 - Math.hypot((t.a + t.b) / 2 - nx, t.y - 20 - ny) * 0.8; if (val > q) { q = val; best = { t, d }; } }
    if (best) { const under = p.x > best.t.a - 12 && p.x < best.t.b + 12, solid = !best.t.s; if (under && solid) { const out = Math.abs(p.x - best.t.a) < Math.abs(best.t.b - p.x) ? -1 : 1; const edge = p.plat ? p.plat.x + out * p.plat.w / 2 : p.run ? (out < 0 ? p.run.minX : p.run.maxX) : 0; if (p.plat && (edge - p.x) * out < 22) return {}; return to(out); }
      if (p.plat?.dy && !best.t.s && foot - best.t.y > 104) return Math.abs(p.x - p.plat.x) > 12 ? to(p.plat.x - p.x) : {};      // on a lift: ride it up first
      const lift = best.t.s, bad = w.objs.find(o => o.steam && (o.on || o.warn) && Math.abs(o.y - best.t.y) < 70 && (o.dir === 'left' || o.dir === 'right' ? o.x > best.t.a - 110 && o.x < best.t.b + 110 : o.x > best.t.a - 16 && o.x < best.t.b + 16)); if (bad && rnd() < 0.9) return v > 0.6 ? to(-sg(p.gs)) : {}; if (lift && lift.dx && Math.abs(best.d) > 90) { const d = sg((best.t.a + best.t.b) / 2 - p.x), e = p.plat ? p.plat.x + d * p.plat.w / 2 : p.run ? (d < 0 ? p.run.minX : p.run.maxX) : p.x; return (e - p.x) * d > 18 ? v > 1.6 ? {} : to(d) : v > 0.5 ? to(-sg(p.gs)) : {}; } if (v > 3) return to(-sg(p.gs)); if (best.d > 58) { const e = p.plat ? p.plat.x + sg((best.t.a + best.t.b) / 2 - p.x) * (p.plat.w / 2 - 12) : null; if (e !== null && Math.abs(e - p.x) < 8) return hop(best.t); return p.run && Math.min(p.x - p.run.minX, p.run.maxX - p.x) < 20 ? hop(best.t) : to((best.t.a + best.t.b) / 2 - p.x); } return hop(best.t); }
  }
  // ---- riding
  if (p.plat?.type === 'raft') { const f = p.plat; if (f.aim !== null && Math.abs(f.aim - f.x) < 22 || st.idle > 340) return go(34, t => to(dir, { jump: t < 15 })); const jetDown = w.objs.find(o => o.steam && (o.on || o.warn) && o.dir === 'down' && (o.x - p.x) * dir > -20 && Math.abs(o.x - p.x) < 60); if (jetDown && rnd() < 0.85) return (p.x - f.x) * -dir < 36 ? to(-dir) : {}; return Math.abs(p.x - f.x) > 20 ? to(f.x - p.x) : {}; }
  // ---- hazards on the road
  if (ahead(dir)) return v > 0.5 ? to(-sg(p.gs)) : {};
  const drop = w.objs.find(o => o.type === 'stal' && o.state !== 'hang' && o.state !== 'done' && (o.x - p.x) * dir > 14 && Math.abs(o.x - p.x) < 40 + v * 8); if (drop && rnd() < 0.7) return v > 0.8 ? to(-dir) : {};
  const look = 24 + v * 9 * (0.7 + rnd() * 0.6), spike = w.objs.find(o => o.type === 'spikes' && (o.x - p.x) * dir > 0 && (o.x - p.x) * dir - o.w / 2 < look && Math.abs(o.y - foot) < 30); if (spike) return go(34, t => to(dir, { jump: t < 18 }));
  const wet = pools.find(o => Math.abs(o.y - 8 - foot) < 40 && (o.x - p.x) * dir > 0 && (o.x - p.x) * dir - o.w / 2 < look + 12 || p.plat && Math.abs(o.x - p.x) < o.w / 2 && o.y > foot && o.y < foot + 60);
  if (wet) {
    const end = wet.x + dir * wet.w / 2, left = (end - p.x) * dir; if (left < 170) { if (left < 26) return to(dir); return go(left > 100 ? 40 : 24, t => to(dir, { jump: t < 17 || (left > 130 && t > 25) })); }
    const step = tops.filter(t => t.s && t.s !== p.plat && ((t.a + t.b) / 2 - p.x) * dir > 20 && Math.abs(t.y - foot) < 80).sort((a, b) => ((a.a + a.b) - (b.a + b.b)) * dir)[0], gap = step && Math.max(0, dir > 0 ? step.a - p.x : p.x - step.b);
    if (step && gap < 150) { if (v > 4.5) return to(-dir); return hop(step); } if (wet.x && (wet.x - p.x) * dir - wet.w / 2 < 16 || p.plat) return v > 0.4 ? to(-sg(p.gs)) : {}; return to(dir);
  }
  if (rnd() < 0.002) return go(14, () => ({}));
  return v > 4.6 && rnd() < 0.8 ? {} : to(dir);      // it is a cave: nobody runs flat out
}
/** Level 5: watches for red eyes, shoots what is charged, works out the red locks, and goes from roof to roof, light to light, awning to awning. */
function cityPlay(w, p, rnd, go, st) {
  const foot = p.y + p.h, v = Math.abs(p.gs), ride = p.plat, zone = level.zones.find(z => p.x >= z.x0 && p.x < z.x1), brake = () => (v > 0.7 ? to(-sg(p.gs)) : {}); if (zone?.kind === 'fast') return p.run?.style === 'rail' || p.hoop ? { right: true } : null;
  const once = (k, chance) => { const m = st.once ??= new Map(); if (!m.has(k)) m.set(k, rnd() < chance); return m.get(k); };
  if (p.hurtT > 0) return {};
  // ---- a red eye close by: jumps in time, or does not notice
  const red = w.enemies.find(e => !e.dead && e.type === 'gnat' && !e.live && (e.state === 'dart' && Math.hypot(e.x - p.x, e.y - p.y) < 74 && (p.x - e.x) * e.vx > 0));
  if (red && p.ground && once('d' + red.slot + red.x0 + ',' + (w.clock - red.st), 0.6)) return go(18, t => ({ ...(ride || w.lock ? {} : { right: true }), jump: t < 10 }));
  const mine0 = w.enemies.find(e => !e.dead && e.type === 'mine' && Math.abs(e.x - p.x) < 90 + v * 8 && Math.abs(e.y - p.y) < 60); if (mine0 && p.ground && !ride) { if (mine0.phase !== 'off') { if (once('m' + Math.floor(mine0.t / 230), 0.85)) return Math.abs(mine0.x - p.x) < 60 ? to(p.x - mine0.x) : brake(); } else if (Math.abs(mine0.x - p.x) < 70) return go(24, t => ({ right: true, jump: t < 9 })); }
  // ---- charged ones: turns to them and fires when they are in line, hops at the last moment if he missed
  const hot = w.enemies.filter(e => !e.dead && e.live && Math.abs(e.x - p.x) < 215 && w.active(e, -6)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  if (hot && p.ground) { const d = sg(hot.x - p.x), near = Math.abs(hot.x - p.x), line = Math.abs(p.y - 2 - hot.y) < 11; if (near < 52 && Math.abs(hot.y - p.y) < 34 && once('h' + hot.st + hot.x0, 0.5)) return go(16, t => ({ jump: t < 10 })); if (p.face !== d) return rnd() < 0.2 ? go(3, () => to(d)) : brake(); if (line && !p.shootCd) return rnd() < 0.13 ? go(4, t => ({ shoot: t === 1 })) : brake(); if (!line && near < 170 && hot.y < p.y - 14 && hot.o.still && rnd() < 0.05) return go(30, t => ({ jump: t < 12, shoot: Math.abs(p.y - 2 - hot.y) < 9 && t % 6 === 1 })); if (near < 120 || w.lock) return brake(); }
  // ---- a barrier: goes up to it, wonders for a while, then does what the lock asks for, not always well
  const bar = w.solids.find(s => s.type === 'barrier' && !s.gone && !s.open && s.x > p.x && s.x - p.x < 330 && Math.abs(s.y + s.hh - foot) < 60);
  if (bar && p.ground && !(ride && Math.abs(ride.v) > 0.2)) {
    const lock = w.objs.filter(o => o.mark && bar.o.locks.includes(o.id))[0], d = bar.x - p.x; st.seen = st.bar === bar.id ? (st.seen || 0) + 1 : 0; st.bar = bar.id; if (d > 120) return v > 3 ? {} : to(1); if (v > 0.5) return brake(); if (p.face < 0) return go(2, () => to(1));
    if (st.seen < 40 + 170 * (bar.id === 'p' ? 1 : 0.3) || !lock) return {}; if (rnd() > 0.06) return {}; const how = lock.o.how, off = (rnd() - 0.5) * 20;
    if (how === 'stand') return go(20, t => ({ shoot: t === 1 })); if (how === 'duck') return go(24, t => ({ down: true, shoot: t === 9 })); let shot = false; return go(46, t => { const f = !shot && t > 3 && Math.abs(p.y - 2 - lock.y - off) < 7; if (f) shot = true; return { jump: t < 14, shoot: f }; });
  }
  if (ride?.type === 'tram' && ride.state !== 'done' || w.lock) { const T = ride ?? w.solids.find(s => s.type === 'tram'); return Math.abs(p.x - T.x) > 40 && p.ground ? to(T.x - p.x) : p.ground ? brake() : {}; }
  // ---- everything that can be stood on near by, and where it will be in a moment
  const holo = (s, t) => { const c = ((w.clock + t + (s.o.phase ?? 0) * s.period) % s.period + s.period) % s.period; return c < s.duty * s.period - 6; };
  const list = [...T.runs.filter(r => r.style !== 'rail' && r.minX < p.x + 460 && r.maxX > p.x - 300).map(r => { const e = Math.max(r.minX, Math.min(r.maxX, p.x)); return { a: r.minX, b: r.maxX, y: r.yAt(e) ?? r.minY, dx: 0, r }; }),
    ...w.solids.filter(s => !s.gone && !s.box && Math.abs(s.x - p.x) < 420).map(s => ({ a: s.x - s.w / 2, b: s.x + s.w / 2, y: s.y, dx: s.dx || 0, s, ok: s.type === 'holo' ? holo(s, 36) && holo(s, 60) : s.type === 'car' ? !s.off && s.x - s.x0 > 60 : true })), ...w.objs.filter(o => o.type === 'awning' && Math.abs(o.x - p.x) < 320).map(o => ({ a: o.x - 34, b: o.x + 34, y: o.y, dx: 0, aw: o }))];
  const gates = w.objs.filter(o => o.type === 'gate' && Math.abs(o.x - p.x) < 260);
  if (!p.ground) {
    if (p.vy < -5 && !p.jumping && st.aim?.aw) { const n = list.filter(q => (q.a + q.b) / 2 > p.x + 60).sort((a, b) => a.a - b.a)[0]; if (n) st.aim = n; } const k = st.aim; if (k) { const s = k.s, x = s ? s.x : (k.a + k.b) / 2, y = s ? s.y : k.y, half = (k.b - k.a) / 2, tx = Math.max(x - half + 14, Math.min(x + half - 14, p.x)) + (s?.dx || 0) * 14, d = tx - p.x - p.vx * 9; if (p.vy > 1.4 && p.canDouble && !p.hoop && (foot > y - 22 && Math.abs(x - p.x) > half - 4 && foot < y + 70)) return go(12, () => to(x - p.x, { jump: true })); return Math.abs(d) < 5 ? {} : to(d); }
    const under = list.find(q => p.x > q.a && p.x < q.b && q.y > foot && q.y < foot + 260); if (!under && p.vy > 2 && p.canDouble) return go(14, () => ({ right: true, jump: true })); return under ? { right: p.vx < 1 } : { right: true };
  }
  st.aim = null; st.still = Math.abs(p.x - (st.lx ?? 0)) > 30 ? 0 : (st.still || 0) + 1; if (!st.still) st.lx = p.x; if (st.still > 700) { st.still = 0; return go(50, t => ({ [rnd() < 0.5 ? 'left' : 'right']: true, jump: t < 14 })); }
  const leap = (q, high, far) => { st.aim = q; const slip = Math.floor(rnd() * 7), dbl = high > 82 || far > 118, d = sg((q.a + q.b) / 2 - p.x); return go(slip + (dbl ? 40 : 20), t => t < slip ? {} : ({ ...(far > 2 || Math.abs((q.a + q.b) / 2 - p.x) > 26 ? to(d) : {}), jump: t < slip + (high > 40 || far > 60 ? 17 : 11) || dbl && t > slip + 25 })); };
  const mine = ride ? { a: ride.x - ride.w / 2, b: ride.x + ride.w / 2 } : { a: p.run?.minX ?? -1e9, b: p.run?.maxX ?? 1e9 };
  // ---- the climb: the next thing up within a jump, if it will still be there
  if (zone?.name === 'the climb' && p.x > thing('c0').x + 200 && p.x < thing('d0').x - 100 && foot > thing('d0').y + 20) {
    let best = null, q = -1e9; for (const t of list) { const up = foot - t.y, x = (t.a + t.b) / 2; if (up < 26 || up > 136 || t.r && t.r.fill === 'bottom' && up > 110) continue; const far = Math.max(0, t.a - p.x, p.x - t.b); if (far > 170) continue; const val = up * 0.4 - far * 0.35 + (t.r?.fill === 'bottom' ? 60 : 0) - (st.last === t.s ? 40 : 0); if (val > q) { q = val; best = { ...t, up, far, x }; } }
    if (!best) return ride ? {} : to(thing('c0').x + 330 - p.x); if (best.s && !best.ok && rnd() < 0.93) return brake(); const edge = best.x > p.x ? mine.b : mine.a; if (best.far > 110 && Math.abs(edge - p.x) > 16) return v > 2.2 ? brake() : to(edge - p.x); if (v > 2.6) return brake(); if (rnd() < 0.9) return brake(); return leap(best, best.up, best.far);
  }
  // ---- the way on to the right: runs, and at an edge picks the next thing to land on
  const beam = gates.find(o => o.x > p.x && o.x - p.x < 120 + (ride?.dx || 0) * 20 && foot > o.y - o.h - 4 && foot - 40 < o.y); const over = gates.find(o => o.x > p.x && o.x - p.x < 60 + v * 9 && Math.abs(o.y - foot) < 12 && !ride); if (over && (over.on || over.warn)) return v > 0.8 ? to(-1) : {};
  const edge = mine.b - p.x, end = edge < 30 + v * 5 || ride; if (!end) return v > 5 && rnd() < 0.5 ? {} : { right: true };
  let best = null, q = -1e9; for (const t of list) { if (t.s && t.s === ride || t.r && t.r === p.run) continue; const up = foot - t.y, T0 = 30, a = t.a + t.dx * T0, b = t.b + t.dx * T0, x = (a + b) / 2, far = Math.max(0, a - p.x - (ride?.dx || 0) * 6, p.x - b); if (up > 128 || up < -190 || far > (up > 60 ? 120 : 165) || x < p.x - 60 || t.ok === false) continue; if (gates.some(o => o.o.duty > 1 && foot > o.y - o.h - 30 && (o.x - p.x) * (o.x - x) < 0 && t.y > o.y - o.h - 6 && t.y - 50 < o.y)) continue;
    const hit = gates.some(o => o.o.duty > 1 && o.x > x && o.x - x < 150 && t.y > o.y - o.h - 4 && t.y - 40 < o.y), val = (x - p.x) * 0.5 + (t.r && t.r.fill === 'bottom' ? 90 : 0) + (t.dx > 0 ? 40 * t.dx : t.dx * 30) - Math.max(0, up - 60) * 0.5 - (up < -60 ? 80 : 0) - (hit ? 90 : 0) - far * 0.3; if (val > q) { q = val; best = { ...t, up, far }; } }
  if (ride && ride.type === 'car' && !beam && ride.dx > 0 && (!best || best.r === undefined && q < 90)) return Math.abs(p.x - ride.x) > 22 ? to(ride.x - p.x) : brake();
  if (!best) return edge < 24 || ride && ride.w < 100 ? brake() : { right: true }; if (rnd() < 0.86 && v < 2) return ride && ride.w < 100 ? (Math.abs(p.x - ride.x) > 26 ? to(ride.x - p.x) : brake()) : edge > 20 ? to(1) : brake(); return leap(best, Math.max(0, best.up), best.far);
}
const thing = id => beacons.find(b => b.o.id === id);
/** The keeper: away from where shells land, into a corner when he dives, into the gap when rock comes down, at him when he tires. */
function keeperPlay(w, p, rnd, go) {
  const b = w.boss, L = w.lock.x, R = L + w.viewW, dx = b.x - p.x, goTo = x => Math.abs(x - p.x) > 9 ? to(x - p.x) : {}; if (b.state === 'intro' || b.ghost) return {};
  if (b.vulnerable && b.t > 14) { if (!p.ground) return p.lockOn && rnd() < 0.2 ? go(6, t => ({ homing: t < 3 })) : to(dx); if (Math.abs(dx) < 90) return go(22, t => to(dx, { jump: t < 9 })); return to(dx); }
  if (b.state === 'aim') { const m = b.marks[0]; if (m !== undefined && Math.abs(m - p.x) < 44) return rnd() < 0.75 ? to(m > p.x && p.x > L + 50 || m <= p.x && p.x > R - 50 ? -1 : 1) : {}; return Math.abs(p.x - (L + R) / 2) > 60 ? to((L + R) / 2 - p.x) : {}; }
  if (b.state === 'swoop') return rnd() < 0.06 ? {} : goTo(p.x < (L + R) / 2 ? L + 22 : R - 22);
  if (b.state === 'gust' && b.gap !== undefined) return goTo(b.gap);
  return Math.abs(dx) < 70 && b.state !== 'sink' ? to(-dx) : {};
}
export { player };
function run(i, tries, diff) {
  const from = beacons[i], to = beacons[i + 1]; let hits = 0, deaths = 0, stuck = 0, time = 0, at = {};
  for (let k = 0; k < tries; k++) {
    const w = new World(def, level, { checkpoint: { id: from.o.id, x: from.x }, difficulty: diff, seed: k + 1 }), bot = player(k + 1); let t = 0;
    const limit = to ? 60 * 100 : 60 * 170; while (t < limit) { const b = w.player.bolts; w.step(bot(w)); w.events.length = 0; t++; if (w.player.bolts < b) { hits++; const c = Math.round(w.player.x / 100) * 100; at[c] = (at[c] || 0) + 1; } if (w.player.dead) { deaths++; const c = 'D' + Math.round(w.player.x / 100) * 100; at[c] = (at[c] || 0) + 1; break; } if (to ? w.checkpoint && (level.path ? w.checkpoint.id === to.o.id : w.checkpoint.x >= to.x - 1) : w.won) break; } if (t >= limit) { stuck++; const c = 'S' + Math.round(w.player.x / 100) * 100; at[c] = (at[c] || 0) + 1; } time += t;
  }
  return `${from.o.id} to ${to ? to.o.id : 'win'}: hits ${(hits / tries).toFixed(1)}, dies ${Math.round(100 * deaths / tries)}%, stuck ${Math.round(100 * stuck / tries)}%, ${(time / tries / 60).toFixed(0)}s | ${Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([x, n]) => x + ':' + n).join(' ')}`;
}
if (isMainThread && process.argv[1].endsWith('casual.mjs')) {
  const tries = +(process.argv[2] ?? 30), diff = process.argv[3] ?? 'normal', out = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(7, os.cpus().length - 2) }, async () => { while (next < beacons.length) { const i = next++; if (process.argv[5] && !process.argv[5].split(',').includes(beacons[i].o.id)) continue; out[i] = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { i, tries, diff, level: +(process.argv[4] ?? 1) } }).on('message', ok).on('error', no)); } })); console.log(out.filter(Boolean).join('\n'));
} else if (workerData?.tries) parentPort.postMessage(run(workerData.i, workerData.tries, workerData.diff));
