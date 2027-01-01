// Dev mode: start the game anywhere.
//   npm run dev                    shows every place and asks where to start
//   npm run dev level4             straight to a place: story, level1, level2, level3, portal, level4, title, title4 (as it looks once level 4 is finished)
//   npm run dev level4 5           a level from its 5th checkpoint (its id works too: npm run dev level4 f0)
//   npm run dev level6 fly         level 6 from where the flight begins; g1 to g6 are the checkpoints in the air
//   npm run dev list               shows the places and their checkpoints, nothing else
// The game goes on from there as it always does. Every level is open, and nothing done in dev mode touches the saved progress.
import { spawn } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { LEVELS } from '../js/levels/index.js';
import { buildLevel } from '../js/sim/world.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SCENES = { portal: 'Portal Story' };
const places = [{ key: 'story', name: 'Story' }, ...LEVELS.flatMap((L, i) => [{ key: 'level' + L.number, name: `Level ${L.number}: ${L.name}`, level: i }, ...(L.after && SCENES[L.after] ? [{ key: L.after, name: SCENES[L.after] }] : [])]), { key: 'title', name: 'Title screen' }, { key: 'title4', name: 'Title screen after Level 4' }];
const checkpoints = i => { const L = buildLevel(LEVELS[i]), b = L.things.filter(t => t.type === 'beacon'), F = LEVELS[i].flight; return [...(L.path ? b : b.sort((p, q) => p.x - q.x)).map(t => t.o.id), ...(F ? ['fly', ...F.checkpoints.map(c => c.id)] : [])]; };      // 'fly': the start of the flown half of level 6
const show = () => { console.log('\nWhere to start:\n'); places.forEach((p, i) => { const c = p.level === undefined ? [] : checkpoints(p.level); console.log(`  ${String(i + 1).padStart(2)}. ${p.name.padEnd(34)} npm run dev ${p.key}${c.length ? `\n      checkpoints: ${c.map((id, k) => `${k + 1} (${id})`).join('  ')}` : ''}`); }); console.log(); };
const find = s => { const q = String(s ?? '').toLowerCase().replace(/[\s_-]/g, ''); return places.find(p => p.key === q) ?? places[Number(q) - 1] ?? (q === 'portalstory' ? places.find(p => p.key === 'portal') : q === 'menu' ? places.find(p => p.key === 'title') : null); };

function start(place, spot) {
  const args = [ROOT, '--dev', '--start', place.level === undefined ? place.key : 'level', ...(place.level === undefined ? [] : ['--level', String(place.level + 1)])];
  if (spot !== undefined && place.level !== undefined) { const c = checkpoints(place.level), id = c.includes(spot) ? spot : c[Number(spot) - 1]; if (!id) { console.error(`${place.name} has no checkpoint "${spot}". It has ${c.map((q, k) => `${k + 1} (${q})`).join('  ')}`); process.exit(1); } args.push('--checkpoint', id); console.log(`${place.name}, from checkpoint ${c.indexOf(id) + 1} (${id})`); } else console.log(place.name);
  const bin = path.join(ROOT, 'node_modules', '.bin', process.platform === 'win32' ? 'electron.cmd' : 'electron'); spawn(bin, args, { stdio: 'inherit', cwd: ROOT, shell: process.platform === 'win32' }).on('exit', c => process.exit(c ?? 0)).on('error', () => { console.error('Electron is missing. Run "npm install" first.'); process.exit(1); });
}

let [where, spot] = process.argv.slice(2);
if (where && /^level$/i.test(where)) { where = 'level' + spot; spot = process.argv[4]; }      // "level 4" is as good as "level4"
if (where === 'list') show();
else if (where) { const p = find(where); if (p) start(p, spot); else { console.error(`There is no "${where}".`); show(); process.exitCode = 1; } }
else { show(); if (process.stdin.isTTY) { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); const [a, b] = (await rl.question('Number or name (add a checkpoint after it if you like): ')).trim().split(/\s+/); rl.close(); const p = a && find(a); if (p) start(p, b); else console.log('Nothing started.'); } }
