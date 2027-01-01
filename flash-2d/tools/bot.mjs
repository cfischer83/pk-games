// Plays the level without graphics.
//   node tools/bot.mjs fast            every fast stretch with simple play styles: nobody may die or be hurt
//   node tools/bot.mjs chase           the same for running from the cloud
//   node tools/bot.mjs solve [out]     searches for a way through the whole level, wizard included
//   node tools/bot.mjs                 both
// Add --level 1 or --level 2 for just that level; otherwise every level is played.
import fs from 'node:fs';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS } from '../js/levels/index.js';
import { World, buildLevel } from '../js/sim/world.js';
import { runner } from './runner.mjs';

const NONE = {}, argv = process.argv.slice(2), li = argv.indexOf('--level'), ONLY = li < 0 ? null : +argv.splice(li, 2)[1] - 1;
const mode = argv[0] ?? 'all', out = argv[1];
let failed = false, def, level, zones, tag = '';
function use(n) { def = LEVELS[n]; level = buildLevel(def); zones = level.zones; tag = `L${n + 1} `; }
if (workerData?.job) use(workerData.level);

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
      console.log(`${ok ? 'ok  ' : must ? 'FAIL' : 'miss'} ${tag}${z.name} | ${name.padEnd(14)} ${(t / 60).toFixed(1)}s avg ${(sum / t).toFixed(1)} px/f, slow ${(slow / 60).toFixed(1)}s, air ${Math.round(air / t * 100)}%${hurt ? ' HURT at ' + where : ''}${w.player.dead ? ' DIED at ' + Math.round(w.player.x) + ',' + Math.round(w.player.y) : ''}${!ok && t >= 5400 ? ' STUCK at ' + Math.round(w.player.x) + ',' + Math.round(w.player.y) : ''}`);
    }
  }
}

/** Kept to one of two routes: through the cave, or over the top of it. */
const wrongWay = (p, cave) => level.interiors.some(i => p.x > i.x + 20 && p.x < i.x + i.w - 20 && (cave ? p.y < i.y : p.y > i.y)) ? 4000 : 0;
/** Running from the cloud: whoever runs flat out and jumps in time gets away, whoever stops is caught; jogging and strolling are a gamble. */
function runChase() {
  const styles = { 'runs and jumps': () => runner(), 'jumps early': () => runner({ react: 13 }), 'jumps late': () => runner({ react: 5 }), 'low road': () => { const f = runner(); return (w, t) => { const p = w.player; return p.run?.style === 'rail' && p.run.fill === 0 && t % 900 > 60 ? { left: false } : f(w); }; }, 'misses a few': () => runner({ miss: 0.15, seed: 4 }), 'only holds right': () => () => ({ right: true }),
    'stops half way': () => { const f = runner(); return (w, t) => t < 1500 ? f(w) : { left: w.player.ground && w.player.gs > 0.6 }; }, 'jogs': () => { const f = runner(); return w => w.player.gs > 6.6 && w.player.ground ? { ...f(w), right: false } : f(w); }, 'strolls': () => { const f = runner(); return w => w.player.gs > 4.5 && w.player.ground ? { ...f(w), right: false } : f(w); } };
  delete styles['low road'];
  for (const z of zones.filter(q => q.kind === 'chase')) { const cp = level.things.filter(t => t.type === 'beacon' && t.x <= z.x0).sort((a, b) => b.x - a.x)[0];
    for (const [name, make] of Object.entries(styles)) {
      const w = new World(def, level, { checkpoint: { id: cp.o.id, x: cp.x } }), fn = make(); let t = 0, hurt = 0, where = [], near = 1e9, at = 0, sum = 0, gaps = 0; const each = [];
      while (w.player.x < z.x1 && t < 9000 && !w.player.dead) { const b = w.player.bolts; w.step(fn(w, t)); w.events.length = 0; t++; const c = w.chase; if (c && c.dir === 'right') { if (t > 240 && c.gap < near) { near = c.gap; at = w.player.x; } gaps += Math.min(600, c.gap); sum++; const k = Math.floor((w.player.x - z.x0) / 2000); each[k] = Math.min(each[k] ?? 999, Math.round(c.gap)); } if (w.player.bolts < b) { hurt++; where.push(Math.round(w.player.x)); } }
      const away = w.player.x >= z.x1, lose = /^stops/.test(name), must = /^(runs|jumps|stops)/.test(name), ok = lose ? !!w.player.dead : away && !hurt; if (!ok && must) failed = true;
      console.log(`${ok ? 'ok  ' : must ? 'FAIL' : 'miss'} ${tag}${z.name} | ${name.padEnd(16)} ${(t / 60).toFixed(1)}s, cloud ${Math.round(gaps / sum)} px behind on average, ${Math.round(near)} at its closest (x ${Math.round(at)})${hurt ? ', HURT at ' + where : ''}${w.player.dead ? `, ${lose ? 'caught' : 'DIED'} at ` + Math.round(w.player.x) + ',' + Math.round(w.player.y) : ''}${!away && !w.player.dead ? ' STUCK at ' + Math.round(w.player.x) + ',' + Math.round(w.player.y) : ''}${argv.includes('-v') ? '\n       closest in each 2000 px: ' + each.join(' ') : ''}`);
    } }
}

// ---- search ---------------------------------------------------------------------------
/** Copy everything that changes. Terrain and level data are shared. */
export function clone(w) {
  const px = w.player.x, map = new Map(), keep = new Set([w.def, w.level, w.terrain, w.d, w.start, w.arena]);
  const cp = v => {
    if (v === null || typeof v !== 'object' || keep.has(v) || v.sections || v.runs || v.drift !== undefined) return v;
    if (map.has(v)) return map.get(v);
    if (Array.isArray(v)) { const a = new Array(v.length); map.set(v, a); for (let i = 0; i < v.length; i++) { const e = v[i]; a[i] = e && typeof e === 'object' && e.x !== undefined && Math.abs(e.x - px) > 1100 ? e : cp(e); } return a; }
    const o = Object.create(Object.getPrototypeOf(v)); map.set(v, o); for (const k in v) o[k] = k === 'o' || k === 'def' || k === 'events' ? v[k] : cp(v[k]); return o;
  };
  const o = Object.create(World.prototype); map.set(w, o); for (const k in w) o[k] = k === 'events' ? [] : cp(w[k]); return o;
}
const N = 12, R = { right: true }, L = { left: true };
const MOVES = {
  right: () => R, wait: () => NONE, left: () => L,
  hop: i => ({ right: true, jump: i < 5 }), leap: () => ({ right: true, jump: true }), up: () => ({ jump: true }), back: () => ({ left: true, jump: true }),
  dash: i => ({ right: true, homing: i === 1 }), home: i => ({ homing: i === 1 }), roll: i => ({ right: true, down: true }), shoot: i => ({ right: true, shoot: i === 1 }), aim: i => ({ shoot: i === 1 }),
  again: i => ({ right: true, jump: i > 1 }), duck: () => ({ down: true }),  backup: i => ({ left: true, jump: i > 1 }),
};
/** Where red locks have to be shot: from a crouch too, and at what comes from behind. */
const GUNS = { ...MOVES, low: i => ({ down: true, shoot: i === 6 }), turn: i => ({ left: i < 2, shoot: i === 4 }) };
/** Where a level winds, everything can be done to the left as well. */
const BOTH = { ...MOVES }; for (const m of ['hop', 'leap', 'dash', 'again', 'roll']) BOTH[m + '<'] = i => { const o = MOVES[m](i); return { ...o, right: false, left: !!o.right }; };
function solve(w0, { goal, score, beam = 36, maxLayers = 1500, key, moves = MOVES }, t0 = Date.now()) {
  let front = [{ w: w0, q: score(w0), path: null, act: null }];
  for (let layer = 0; layer < maxLayers; layer++) {
    if (Date.now() - t0 > BUDGET) return { stuck: front[0], layer };
    const next = [];
    for (const n of front) for (const m in moves) {
      const w = clone(n.w), f = moves[m]; let done = false;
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
const JOBS = [() => ({
  start: { from: null, to: 'a0' }, 'careful A': { from: 'a1', to: 'b0' }, 'careful B, climb': { from: 'b1', to: 'c0', climb: true }, 'careful B, tunnel': { from: 'b1', goalX: thing('c0').x + 500, tunnel: true },
  'careful C': { from: 'c1', to: 'd0' }, 'careful D': { from: 'd1', to: 'e0' }, wizard: { from: 'e0', boss: true },
}), () => ({
  start: { from: null, to: 'a0' }, 'careful A': { from: 'a1', to: 'b0' }, 'climb 1': { from: 'b2', to: 'b1', rise: true }, 'careful B, cave': { from: 'c0', to: 'c1', cave: true }, 'careful B, over the top': { from: 'c0', to: 'c1', high: true }, 'climb 2': { from: 'c1', to: 'd0', rise: true }, descent: { from: 'd0', to: 'dt', sink: true }, beach: { from: 'e0', won: true },
}), () => ({
  ...Object.fromEntries([null, ...level.things.filter(t => t.type === 'beacon').map(t => t.o.id)].flatMap((a, i, l) => i < l.length - 1 ? [[`${a ?? 'start'} to ${l[i + 1]}`, { from: a, to: l[i + 1], way: true }]] : [])), keeper: { from: 'k0', boss: true },
}), () => ({
  ...Object.fromEntries([null, ...level.things.filter(t => t.type === 'beacon').map(t => t.o.id)].flatMap((a, i, l) => i < l.length - 1 ? [[`${a ?? 'start'} to ${l[i + 1]}`, { from: a, to: l[i + 1], way: true }]] : [])), 'i0 to the coast': { from: 'i0', home: true, way: true },
}), () => ({
  start: { from: null, to: 'a0' }, 'rush hour': { from: 'b0', to: 'b1' }, 'the climb': { from: 'c0', to: 'd0', rise: true }, 'the arcade': { from: 'd0', to: 'd1', beam: 14, guns: true }, 'the tram': { from: 'd1', to: 'e0', guns: true, beam: 20 }, 'gardens 1': { from: 'e0', to: 'e1' }, 'gardens 2': { from: 'e1', to: 'f0' }, 'to the gate': { from: 'f0', won: true },
}), () => ({
  // the side-scrolling half of level 6; the flight has its own test: tools/flightbot.mjs
  start: { from: null, to: 'a0' }, 'up the tower': { from: 'a0', to: 'b0' }, 'to the takeoff': { from: 'b0', home: true },
})];
/** Red locks shot so far. */
const opened = w => w.opened;
/** How far his aim is from the next red lock ahead: it draws the search towards the right height. */
const offAim = w => { const p = w.player; let d = 0, near = 340; for (const o of w.objs) if (o.mark && o.x > p.x && o.x - p.x < near) { near = o.x - p.x; d = Math.abs(p.y + (p.crouch ? 10 : -2) - o.y); } return d; };
/** On a ledge in the gorge: how far it is to the nearest end that is not against a wall. */
function toHole(p) { const r = p.run, k = level.chases.find(c => c.dir === 'down'); if (!r || !k || r.next || r.style === 'rail') return 0; const a = r.minX - (k.at + 300) > 24 ? Math.abs(p.x - r.minX) : 1e9, b = k.end - 210 - r.maxX > 24 ? Math.abs(p.x - r.maxX) : 1e9, d = Math.min(a, b); return d > 1e8 ? 0 : d; }
const BUDGET = 40e3;
function runJob(name) {
  const J = JOBS[LEVELS.indexOf(def)]()[name], t0 = Date.now(), cp = J.from && { id: J.from, x: thing(J.from).x }, start = new World(def, level, { checkpoint: cp });
  let r, w = start; const script = [];
  if (J.boss) for (let i = 0; i < 420 && w.boss?.state !== 'out'; i++) { const go = w.boss ? '.' : '.r'; w.step(go === '.r' ? R : NONE); script.push(go); }
  if (J.boss) r = solve(w, { goal: v => v.boss?.state === 'defeat' || v.boss?.down, beam: 30, moves: level.path ? BOTH : MOVES, maxLayers: 700, key: v => `${v.boss?.hp},${Math.round(v.player.x / 24)},${Math.round(v.player.y / 30)},${v.player.bolts}`,
    score: v => -v.boss.hp * 400 - (v.boss.vulnerable ? Math.abs(v.boss.x - v.player.x) * 0.6 : Math.abs(v.lock.x + v.viewW / 2 - v.player.x) * 0.1) + v.player.bolts * 260 }, t0);
  else {
    const goal = J.won ? v => v.won : J.home ? v => !!v.ending : J.to ? v => v.checkpoint?.id === J.to : v => v.player.x > J.goalX, floorY = thing(J.from ?? 'a0').y;
    if (J.way) { const P = level.path, s0 = P.along(w.player.x, w.player.y); r = solve(w, { goal, beam: 34, maxLayers: 700, moves: BOTH, key: v => `${Math.round(v.player.x / 16)},${Math.round(v.player.y / 16)},${Math.sign(Math.round(v.player.vx))},${v.player.ground}`,
      score: v => { const p = v.player; v.prog = P.along(p.x, p.y, v.prog ?? s0, 420); return v.prog - P.off * 0.8 + p.bolts * 110 + (p.ground ? 30 : 0) - (p.hurtT > 0 ? 60 : 0); } }, t0); }
    else r = solve(w, { goal, beam: J.beam ?? 30, maxLayers: 700, moves: J.guns ? GUNS : MOVES, key: v => `${Math.round(v.player.x / 16)},${Math.round(v.player.y / 16)},${Math.round(v.player.speed / 2)},${v.player.ground},${opened(v)}`,
      score: v => opened(v) * 170 - offAim(v) * 0.5 + (v => { const p = v.player, foot = (thing('c0')?.x ?? 0) - 540; if (J.sink) { const k = v.chase; return (p.y - floorY) * 1.6 + (p.y > floorY + 150 ? 700 - toHole(p) * 0.35 : p.x - thing('d0').x) + (p.y > thing('dt').y - 200 ? p.x : 0) + p.bolts * 70 + (p.ground ? 40 : 0) + (k ? Math.min(0, k.gap - 60) : 0); } if (J.rise) { const k = v.chases.find(c => c.dir === 'up' && c.on); return (floorY - p.y) * 1.6 + p.x * (p.run?.style === 'rail' ? 1 : 0.12) + p.bolts * 70 + (p.ground ? 60 : 0) + (k ? Math.min(0, k.gap - 60) : 0); } return (J.climb ? Math.min(p.x, foot) + (p.x > foot ? (floorY - p.y) * 2.2 : 0) : p.x) + p.bolts * 70 + (p.ground ? 15 : 0) - (J.cave || J.high ? wrongWay(p, J.cave) : 0) - (J.tunnel ? Math.max(0, floorY - 200 - p.y) : 0) - (J.high && p.x > cp.x + 420 && p.x < cp.x + 1500 ? Math.max(0, p.y - floorY + 150) * 3 : 0); })(v) }, t0);
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  if (r.stuck) { const p = r.stuck.w.player; return { ok: false, moves: unwind(r.stuck), text: `FAIL ${tag}${name}: got to ${Math.round(p.x)},${Math.round(p.y)}${J.boss ? ` boss hp ${r.stuck.w.boss?.hp}` : ''} (${secs}s search${Date.now() - t0 > BUDGET ? ', out of time' : ''})` }; }
  // Play the moves back from the checkpoint: the same input has to give the same result
  const moves = [...script, ...unwind(r.s)], q = new World(def, level, { checkpoint: cp }), pts = []; let k = 0, hits = 0;
  for (const m of moves) { const one = m[0] === '.'; for (let i = 0; i < (one ? 1 : N); i++) { const b = q.player.bolts; q.step(one ? (m === '.r' ? R : NONE) : (BOTH[m] ?? GUNS[m])(i)); if (q.player.bolts < b) hits++; q.events.length = 0; if (k++ % 6 === 0) pts.push([Math.round(q.player.x), Math.round(q.player.y)]); } }
  return { ok: !q.player.dead, text: `ok   ${tag}${name}: done in ${(q.clock / 60).toFixed(1)}s of play, hits taken ${hits}, bolts left ${q.player.bolts} (${secs}s search)`, pts, moves };
}
async function solveAll() {
  const names = Object.keys(JOBS[LEVELS.indexOf(def)]()).filter(n => !argv[2] || n.includes(argv[2])), res = {}; let next = 0;
  const pool = Math.min(names.length, 7, Math.max(2, os.cpus().length - 2));
  await Promise.all(Array.from({ length: pool }, async () => { while (next < names.length) { const n = names[next++]; res[n] = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { job: n, level: LEVELS.indexOf(def) } }).on('message', ok).on('error', no)); console.log(res[n].text); if (!res[n].ok) failed = true; } }));
  if (out && out !== '-') { { const o = LEVELS.indexOf(def) ? out.replace('.json', `.${def.number}.json`) : out; fs.writeFileSync(o, JSON.stringify(Object.values(res).filter(r => r.pts).map(r => ({ color: '#0f0', pts: r.pts })))); fs.writeFileSync(o.replace('.json', '.moves.json'), JSON.stringify(Object.fromEntries(Object.entries(res).map(([n, r]) => [n, r.moves])))); } }
}
if (!isMainThread) { if (workerData?.job) parentPort.postMessage(runJob(workerData.job)); } else if (process.argv[1].endsWith('bot.mjs')) {
  for (let n = 0; n < LEVELS.length; n++) { if (ONLY !== null && n !== ONLY) continue; use(n); if (mode === 'fast' || mode === 'all') runFast(); if (mode === 'chase' || mode === 'all') runChase(); if (mode === 'solve' || mode === 'all') await solveAll(); }
  process.exit(failed ? 1 : 0);
}
