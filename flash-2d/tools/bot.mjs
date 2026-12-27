// Plays the level without graphics.
//   node tools/bot.mjs fast            every fast stretch with simple play styles: nobody may die or be hurt
//   node tools/bot.mjs solve [out]     searches for a way through the whole level, wizard included
//   node tools/bot.mjs                 both
import fs from 'node:fs';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS } from '../js/levels/index.js';
import { World, buildLevel } from '../js/sim/world.js';

const def = LEVELS[0], level = buildLevel(def), NONE = {};
const mode = process.argv[2] ?? 'all', out = process.argv[3];
const zones = level.zones;
let failed = false;

/** Put Flash on the main road at x, already moving. */
function placeAt(w, x, y0, gs = 0) {
  const f = level.terrain.floorBelow(x, y0, 1e6), p = w.player; p.run = f.run; p.s = w.sAt(f.run, x); p.ground = true; p.gs = gs; p.ball = false; p.place(); w.camTo(true); w.events.length = 0;
}

function runFast() {
  const styles = {
    'hold right': () => ({ right: true }),
    'roll downhill': w => ({ right: true, down: w.player.ground && w.player.ty > 0.2 && w.player.gs > 3 }),
    'jumpy': (w, t) => ({ right: true, jump: t % 95 < 18 }),
    'double jumper': (w, t) => ({ right: true, jump: t % 130 < 14 || (t % 130 > 30 && t % 130 < 44) }),
    'dasher': (w, t) => ({ right: true, jump: t % 150 < 16, homing: t % 150 === 34 }),
    'late starter': (w, t) => ({ right: t > 90 }),
    'spin only': (w, t) => { const p = w.player; if (p.ground && Math.abs(p.gs) < 0.6) return t % 30 < 24 ? { down: true, jump: t % 6 < 3 } : {}; return {}; },
  };
  const list = zones.filter(z => z.kind === 'fast').flatMap(z => { const hi = level.terrain.floorBelow(z.x0 + 10, -1e5, 1e6).y, lo = level.terrain.floorBelow(z.x0 + 10, hi + 80, 1e6)?.y; return lo ? [{ ...z, y: -1e5 }, { ...z, name: z.name + ' (low)', y: hi + 80 }] : [{ ...z, y: -1e5 }]; });
  for (const z of list) {
    for (const [name, fn] of Object.entries(styles)) {
      const w = new World(def, level, {}); placeAt(w, z.x0 + 10, z.y); let t = 0, slow = 0, hurt = 0, sum = 0, air = 0, where = [];
      while (w.player.x < z.x1 && t < 5400 && !w.player.dead) { const bx = w.player.bolts; w.step(fn(w, t)); t++; if (w.player.invuln > 148) { hurt++; where.push(Math.round(w.player.x)); } const v = w.player.speed; sum += v; if (v < 3) slow++; if (!w.player.ground) air++; }
      const ok = w.player.x >= z.x1 && !hurt && !w.player.dead; const must = name === 'hold right' || name === 'roll downhill' || name === 'late starter';
      if (!ok && must) failed = true;
      console.log(`${ok ? 'ok  ' : must ? 'FAIL' : 'miss'} ${z.name} | ${name.padEnd(14)} ${(t / 60).toFixed(1)}s avg ${(sum / t).toFixed(1)} px/f, slow ${(slow / 60).toFixed(1)}s, air ${Math.round(air / t * 100)}%${hurt ? ' HURT at ' + where : ''}${w.player.dead ? ' DIED at ' + Math.round(w.player.x) + ',' + Math.round(w.player.y) : ''}${!ok && t >= 5400 ? ' STUCK at ' + Math.round(w.player.x) + ',' + Math.round(w.player.y) : ''}`);
    }
  }
}

// ---- search ---------------------------------------------------------------------------
/** Copy everything that changes. Terrain and level data are shared. */
export function clone(w) {
  const px = w.player.x, map = new Map(), keep = new Set([w.def, w.level, w.terrain, w.d, w.start, w.arena]);
  const cp = v => {
    if (v === null || typeof v !== 'object' || keep.has(v) || v.sections || v.runs || v.drift !== undefined) return v;
    if (map.has(v)) return map.get(v);
    if (Array.isArray(v)) { const a = new Array(v.length); map.set(v, a); for (let i = 0; i < v.length; i++) { const e = v[i]; a[i] = e && typeof e === 'object' && e.x !== undefined && Math.abs(e.x - px) > 1100 ? e : cp(e); } return a; }
    const o = Object.create(Object.getPrototypeOf(v)); map.set(v, o); for (const k in v) o[k] = k === 'o' || k === 'events' ? v[k] : cp(v[k]); return o;
  };
  const o = Object.create(World.prototype); map.set(w, o); for (const k in w) o[k] = k === 'events' ? [] : cp(w[k]); return o;
}
const N = 12, R = { right: true }, L = { left: true };
const MOVES = {
  right: () => R, wait: () => NONE, left: () => L,
  hop: i => ({ right: true, jump: i < 5 }), leap: () => ({ right: true, jump: true }), up: () => ({ jump: true }), back: () => ({ left: true, jump: true }),
  dash: i => ({ right: true, homing: i === 1 }), home: i => ({ homing: i === 1 }), roll: i => ({ right: true, down: true }), shoot: i => ({ right: true, shoot: i === 1 }), aim: i => ({ shoot: i === 1 }),
  again: i => ({ right: true, jump: i > 1 }), duck: () => ({ down: true }), backup: i => ({ left: true, jump: i > 1 }),
};
function solve(w0, { goal, score, beam = 36, maxLayers = 1500, key }, t0 = Date.now()) {
  let front = [{ w: w0, q: score(w0), path: null, act: null }];
  for (let layer = 0; layer < maxLayers; layer++) {
    if (Date.now() - t0 > BUDGET) return { stuck: front[0], layer };
    const next = [];
    for (const n of front) for (const m in MOVES) {
      const w = clone(n.w), f = MOVES[m]; let done = false;
      for (let i = 0; i < N; i++) { w.step(f(i)); w.events.length = 0; if (w.player.dead) break; if (goal(w)) { done = true; break; } }
      if (w.player.dead) continue;
      const s = { w, q: score(w), path: n, act: m }; if (done) return { s, layer }; next.push(s);
    }
    if (!next.length) return { stuck: front[0], layer };
    next.sort((a, b) => b.q - a.q); const seen = new Set(); front = [];
    for (const s of next) { const k = key(s.w); if (seen.has(k)) continue; seen.add(k); front.push(s); if (front.length >= beam) break; }
  }
  return { stuck: front[0], layer: maxLayers };
}
const unwind = s => { const a = []; for (let n = s; n && n.act; n = n.path) a.push(n.act); return a.reverse(); };

// Each careful section and the wizard, from the checkpoint a player would restart at.
const thing = id => level.things.find(t => t.o?.id === id);
const JOBS = {
  start: { from: null, to: 'a0' }, 'careful A': { from: 'a1', to: 'b0' }, 'careful B, climb': { from: 'b1', to: 'c0', climb: true }, 'careful B, tunnel': { from: 'b1', goalX: thing('c0').x + 500, tunnel: true },
  'careful C': { from: 'c1', to: 'd0' }, 'careful D': { from: 'd1', to: 'e0' }, wizard: { from: 'e0', boss: true },
};
const BUDGET = 45e3;
function runJob(name) {
  const J = JOBS[name], t0 = Date.now(), cp = J.from && { id: J.from, x: thing(J.from).x }, start = new World(def, level, { checkpoint: cp });
  let r, w = start; const script = [];
  if (J.boss) for (let i = 0; i < 420 && w.boss?.state !== 'out'; i++) { const go = w.boss ? '.' : '.r'; w.step(go === '.r' ? R : NONE); script.push(go); }
  if (J.boss) r = solve(w, { goal: v => v.boss?.state === 'defeat', beam: 30, maxLayers: 700, key: v => `${v.boss?.hp},${Math.round(v.player.x / 24)},${Math.round(v.player.y / 30)},${v.player.bolts}`,
    score: v => -v.boss.hp * 400 - (v.boss.vulnerable ? Math.abs(v.boss.x - v.player.x) * 0.6 : Math.abs(v.lock.x + v.viewW / 2 - v.player.x) * 0.1) + v.player.bolts * 260 }, t0);
  else {
    const goal = J.to ? v => v.checkpoint?.id === J.to : v => v.player.x > J.goalX, floorY = thing(J.from ?? 'a0').y;
    r = solve(w, { goal, beam: 30, maxLayers: 700, key: v => `${Math.round(v.player.x / 16)},${Math.round(v.player.y / 16)},${Math.round(v.player.speed / 2)},${v.player.ground}`,
      score: v => { const p = v.player, foot = thing('c0').x - 540; return (J.climb ? Math.min(p.x, foot) + (p.x > foot ? (floorY - p.y) * 2.2 : 0) : p.x) + p.bolts * 70 + (p.ground ? 15 : 0) - (J.tunnel ? Math.max(0, floorY - 200 - p.y) : 0); } }, t0);
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  if (r.stuck) { const p = r.stuck.w.player; return { ok: false, text: `FAIL ${name}: got to ${Math.round(p.x)},${Math.round(p.y)}${J.boss ? ` boss hp ${r.stuck.w.boss?.hp}` : ''} (${secs}s search${Date.now() - t0 > BUDGET ? ', out of time' : ''})` }; }
  // Play the moves back from the checkpoint: the same input has to give the same result
  const moves = [...script, ...unwind(r.s)], q = new World(def, level, { checkpoint: cp }), pts = []; let k = 0, hits = 0;
  for (const m of moves) { const one = m[0] === '.'; for (let i = 0; i < (one ? 1 : N); i++) { const b = q.player.bolts; q.step(one ? (m === '.r' ? R : NONE) : MOVES[m](i)); if (q.player.bolts < b) hits++; q.events.length = 0; if (k++ % 6 === 0) pts.push([Math.round(q.player.x), Math.round(q.player.y)]); } }
  return { ok: !q.player.dead, text: `ok   ${name}: done in ${(q.clock / 60).toFixed(1)}s of play, hits taken ${hits}, bolts left ${q.player.bolts} (${secs}s search)`, pts, moves };
}
async function solveAll() {
  const names = Object.keys(JOBS).filter(n => !process.argv[4] || n.includes(process.argv[4])), res = {}; let next = 0;
  const pool = Math.min(names.length, 7, Math.max(2, os.cpus().length - 2));
  await Promise.all(Array.from({ length: pool }, async () => { while (next < names.length) { const n = names[next++]; res[n] = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { job: n } }).on('message', ok).on('error', no)); console.log(res[n].text); if (!res[n].ok) failed = true; } }));
  if (out && out !== '-') { fs.writeFileSync(out, JSON.stringify(Object.values(res).filter(r => r.pts).map(r => ({ color: '#0f0', pts: r.pts })))); fs.writeFileSync(out.replace('.json', '.moves.json'), JSON.stringify(Object.fromEntries(Object.entries(res).map(([n, r]) => [n, r.moves])))); }
}
if (!isMainThread) { if (workerData?.job) parentPort.postMessage(runJob(workerData.job)); } else if (process.argv[1].endsWith('bot.mjs')) {
  if (mode === 'fast' || mode === 'all') runFast();
  if (mode === 'solve' || mode === 'all') await solveAll();
  process.exit(failed ? 1 : 0);
}
