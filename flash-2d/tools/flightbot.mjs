// Plays the flight of level 6 without a screen, to check that it is fair.   node tools/flightbot.mjs [runs] [normal|easy|hard] [from checkpoint]
// Two kinds of player: one who sees everything and never tires (every stretch must be possible without a hit), and ordinary ones, who react late,
// aim roughly and look only at what is close. Prints where the hits happen.
import { FLIGHT } from '../js/levels/flight6.js';
import { FlightWorld } from '../js/sim/flight.js';
import { Route } from '../js/sim/route.js';
import { pilot } from './pilot.mjs';
const route = new Route(FLIGHT.route), [runs = 12, difficulty = 'normal', from = null] = process.argv.slice(2);

export function fly(player, { difficulty = 'normal', from = null, seed = 1, immortal = true } = {}) {
  const w = new FlightWorld(FLIGHT, { difficulty, from, seed, route }), hits = []; let low = 6, kills = 0, foes = 0; for (let i = 0; i < 60 * 330 && !w.arriving; i++) { w.step(player(w)); for (const e of w.events) { if (e.type === 'hurt' || e.type === 'die') { hits.push([Math.round(w.p.s), e.why ?? 'end']); } if (e.type === 'boom') kills++; } w.events.length = 0; low = Math.min(low, w.p.hp); if (immortal && w.p.hp < 3) { w.p.hp = 6; w.p.dead = 0; hits.push([Math.round(w.p.s), 'OUT']); } } return { w, hits, low, kills, t: w.clock / 60 };
}
if (process.argv[1]?.endsWith('flightbot.mjs')) {
  const L = FLIGHT.checkpoints, name = s => (L.filter(c => c.s <= s).at(-1)?.name ?? 'Gardens'), zones = ['Gardens', ...L.map(c => c.name)], out = {}, t0 = Date.now();
  const show = (title, o, n) => { const by = {}, why = {}, at = {}; let lives = 0, all = 0, t = 0, kills = 0, score = 0; for (let i = 0; i < n; i++) { const r = fly(pilot({ ...o, seed: i + 1 }), { difficulty, from, seed: i * 3 + 1 }); if (!r.w.arriving) console.log('  did not arrive:', Math.round(r.w.p.s)); t += r.t; kills += r.kills; score += r.w.score; for (const [s, q] of r.hits) { if (q === 'OUT') { lives++; continue; } all++; by[name(s)] = (by[name(s)] ?? 0) + 1; why[q] = (why[q] ?? 0) + 1; const k = Math.round(s / 40) * 40; at[k] = (at[k] ?? 0) + 1; } }
    console.log(`${title}: ${(t / n).toFixed(0)} s, ${(all / n).toFixed(1)} hits, ${(lives / n).toFixed(1)} lives, ${(kills / n).toFixed(0)} drones, score ${(score / n) | 0}`); console.log('   by quarter:', zones.map(z => `${z} ${((by[z] ?? 0) / n).toFixed(1)}`).join(' | ')); console.log('   by cause:', Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', ')); console.log('   worst places:', Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `${k}m ${(v / n).toFixed(1)}`).join(', ')); };
  show('sharp player ', { late: 3, blur: 0, roll: 1 }, Math.min(6, +runs)); show('average player', { late: 15, blur: 3.2, far: 1.15, roll: 0.4 }, +runs); show('beginner      ', { late: 22, blur: 5.5, far: 0.85, roll: 0.15 }, +runs); console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
