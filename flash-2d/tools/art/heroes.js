// Brings the characters' sprite kits into the game.   npm run heroes [flash,zean,...]
// Reads references/<Kit>/<Name>_Atlas.png + animations.json exactly as they are delivered (cells of 192x144, origin at 96,120 = between the feet),
// trims the empty space, packs what is left and writes
//   img/sprites/heroes/<name>.png + .json    what the game loads (js/render/heroes.js)
//   docs/sprites/<name>.png                  one picture of every clip, with its name
//   SPRITES.md                               the tables (only the parts between the markers)
import { POSES } from '../../js/render/heroes.js';
const KITS = {
  flash: { dir: 'Flash_Unified_Kit', file: 'Flash' }, zean: { dir: 'Zean_2x_Kit', file: 'Zean' },
  foxina: { dir: 'Foxina_2x_Kit', file: 'Foxina' }, keenara: { dir: 'Keenara_2x_Kit', file: 'Keenara' },
};
// when the game shows each of its own poses, for the table in SPRITES.md
const WHEN = { 'flash.idle': 'standing', 'flash.bored': 'standing for five seconds: taps his foot', 'flash.lookup': 'Up held', 'flash.crouch': 'Down held', 'flash.walk': 'setting off, and in the closing scenes', 'flash.run': 'running', 'flash.sprint': 'top speed, also in the air', 'flash.skid': 'braking', 'flash.push': 'against a wall', 'flash.balance': 'at an edge',
  'flash.ball': 'jumping and rolling', 'flash.spindash': 'charging a spin dash', 'flash.homing': 'homing dash', 'flash.spring': 'thrown up by a spring', 'flash.fall': 'falling', 'flash.hurt': 'hit', 'flash.dead': 'life lost', 'flash.shoot_stand': 'laser, standing', 'flash.shoot_run': 'laser, running', 'flash.shoot_sprint': 'laser, at top speed', 'flash.shoot_air': 'laser, in the air', 'flash.shoot_crouch': 'laser, crouching', 'flash.victory': 'level finished', 'flash.nod': 'closing scenes: nods to his friends',
  'flash.a_glide': 'in armor: wings open after a double jump, Jump held', 'flash.a_climb': 'in armor: double jump, on the way up',
  'zean.greet': 'closing scenes: nods back', 'foxina.greet': 'closing scenes: crosses her arms', 'keenara.greet': 'closing scenes: takes her ready stance' };
// Frames the kit does not have in armor: its own cells again in the colours of the armor, nothing redrawn. They get numbers after the kit's.
const METAL = { b6b6b6: 'c6d7f6', '8a8993': '90a1cc', 616172: '38578c', dedde1: 'e7efff', '084bff': 'c6d7f6', '072fb9': '90a1cc', '378dff': 'e7efff', '071b68': '38578c', fc3237: '84ade7', ad1333: '5681bd' };
const SILVER = { flash: { silver_spin: [209, 210, 211, 212, 'Spin'], silver_roll: [226, 227, 228, 229, 'Roll'], silver_spin_dash: [230, 231, 'Spin dash'], silver_hurt: [221, 222, 'Hurt'], silver_brake: [213, 214, 'Brake'], silver_arms_raised: [223, 'Arms raised'] } };
const CW = 192, CH = 144, OX = 96, OY = 120, WIDE = 2048, GAP = 2, OUT = 'img/sprites/heroes', DOC = 'docs/sprites';

export default async ({ loadImage, canvas, save, log, fs, path, args }) => {
  const want = args[0] ? args[0].split(',') : Object.keys(KITS); fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(DOC, { recursive: true });
  for (const name of want) {
    const { dir, file } = KITS[name], at = `references/${dir}/`; if (!fs.existsSync(at + 'animations.json')) throw new Error(`${at} is missing: put the kit there first`);
    const kit = JSON.parse(fs.readFileSync(at + 'animations.json')), im = await loadImage(`${at}${file}_Atlas.png`), extra = Object.values(SILVER[name] ?? {}).flatMap(l => l.filter(v => typeof v === 'number')), n = kit.columns * kit.rows + extra.length;
    if (kit.cellSize && [].concat(Object.values(kit.cellSize)).join() !== [CW, CH].join()) throw new Error(`${file}: cells are ${JSON.stringify(kit.cellSize)}, not ${CW}x${CH}`);
    const src = canvas(im.width, im.height + Math.ceil(extra.length / kit.columns) * CH), sg = src.getContext('2d', { willReadFrequently: true }); sg.drawImage(im, 0, 0);
    extra.forEach((c, k) => { const q = sg.getImageData(c % kit.columns * CW, Math.floor(c / kit.columns) * CH, CW, CH), d = q.data, to = kit.columns * kit.rows + k; for (let i = 0; i < d.length; i += 4) { const m = METAL[(d[i] << 16 | d[i + 1] << 8 | d[i + 2]).toString(16).padStart(6, '0')]; if (d[i + 3] && m) { const v = parseInt(m, 16); d[i] = v >> 16; d[i + 1] = v >> 8 & 255; d[i + 2] = v & 255; } } sg.putImageData(q, to % kit.columns * CW, Math.floor(to / kit.columns) * CH); });
    // trim every cell; cells with the same picture share one frame
    const frames = [], seen = new Map(), cells = [];
    for (let i = 0; i < n; i++) {
      const X = i % kit.columns * CW, Y = Math.floor(i / kit.columns) * CH, d = sg.getImageData(X, Y, CW, CH).data; let a = CW, b = CH, e = -1, f = -1;
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (d[(y * CW + x) * 4 + 3]) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; }
      if (e < 0) { cells.push(-1); continue; } let h = 2166136261; for (let k = 0; k < d.length; k += 4) h = Math.imul(h ^ (d[k + 3] ? d[k] | d[k + 1] << 8 | d[k + 2] << 16 : 0), 16777619) >>> 0; const key = [h, a, b, e, f].join();
      if (!seen.has(key)) { seen.set(key, frames.length); frames.push({ sx: X + a, sy: Y + b, w: e - a + 1, h: f - b + 1, ax: OX - a, ay: OY - b }); } cells.push(seen.get(key));
    }
    // shelves, tallest first
    let x = GAP, y = GAP, row = 0; for (const q of [...frames].sort((p, r) => r.h - p.h || r.w - p.w)) { if (x + q.w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } q.x = x; q.y = y; x += q.w + GAP; row = Math.max(row, q.h); }
    const sheet = canvas(WIDE, y + row + GAP), g = sheet.getContext('2d'); for (const q of frames) g.drawImage(src, q.sx, q.sy, q.w, q.h, q.x, q.y, q.w, q.h); save(sheet, `${OUT}/${name}.png`);
    // clips under the names the kit gives them; the kits' own showcase tours stay behind
    const clips = {}; for (const [k, a] of Object.entries(kit.animations)) { if (/showcase$/.test(k)) continue; const ms = a.durations ?? a.durations_ms ?? a.durationsMs, same = ms.every(v => v === ms[0]); clips[k] = { group: a.group, label: a.label, loop: !!a.loop, cells: a.frames, ms: same ? ms[0] : ms }; }
    let next = kit.columns * kit.rows; for (const [k, l] of Object.entries(SILVER[name] ?? {})) { const own = l.filter(v => typeof v === 'number'), was = Object.values(clips).find(c => c.cells[0] === own[0]); clips[k] = { group: 'Armor, recoloured', label: `${l.at(-1)} · Metal`, loop: was?.loop ?? false, cells: own.map(() => next++), ms: was?.ms ?? 130 }; }
    const shots = {}, csv = at + 'shot_origins.csv'; if (fs.existsSync(csv)) for (const l of fs.readFileSync(csv, 'utf8').trim().split('\n').slice(1)) { const [c, sx, sy, angle, release] = l.split(',').map(Number); shots[c] = [sx - OX, sy - OY, angle, release]; }
    const line = (k, v) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`;
    fs.writeFileSync(`${OUT}/${name}.json`, `{\n  "kit": ${JSON.stringify(dir)},\n  "frames": ${JSON.stringify(frames.map(q => [q.x, q.y, q.w, q.h, q.ax, q.ay]))},\n  "cells": ${JSON.stringify(cells)},${Object.keys(shots).length ? `\n  "shots": ${JSON.stringify(shots)},` : ''}\n  "clips": {\n${Object.entries(clips).map(([k, v]) => line(k, v)).join(',\n')}\n  }\n}\n`);
    log(name, `${n} cells, ${frames.length} different frames, sheet ${WIDE}x${sheet.height} (was ${im.width}x${im.height}), ${Object.keys(clips).length} clips`);
    picture(name, clips); table(name, clips);

    function picture(who, all) { const L = Object.entries(all), C = 8, W = 200, H = 172, c = canvas(C * W, Math.ceil(L.length / C) * H), q = c.getContext('2d'); q.fillStyle = '#7f8aa3'; q.fillRect(0, 0, c.width, c.height); q.imageSmoothingEnabled = false; q.textAlign = 'center';
      L.forEach(([k, a], i) => { const X = i % C * W, Y = Math.floor(i / C) * H, m = a.cells[Math.floor(a.cells.length / 2)]; if ((i % C + Math.floor(i / C)) % 2) { q.fillStyle = 'rgba(0,0,0,.09)'; q.fillRect(X, Y, W, H); } q.drawImage(src, m % kit.columns * CW, Math.floor(m / kit.columns) * CH, CW, CH, X + 4, Y + 2, CW, CH); q.fillStyle = '#fff'; q.font = `600 ${k.length > 26 ? 10 : 12}px sans-serif`; q.fillText(k, X + W / 2, Y + H - 14); q.fillStyle = '#dfe6f2'; q.font = '10px sans-serif'; q.fillText(`${a.cells.length} frame${a.cells.length > 1 ? 's' : ''}`, X + W / 2, Y + H - 3); }); save(c, `${DOC}/${who}.png`); }
    function table(who, all) { const doc = 'SPRITES.md'; if (!fs.existsSync(doc)) return; const s = fs.readFileSync(doc, 'utf8'), a = `<!-- clips:${who} -->`, z = `<!-- /clips:${who} -->`, i = s.indexOf(a), j = s.indexOf(z); if (i < 0 || j < 0) return;
      const runs = f => { const o = []; for (const c of f) { const l = o.at(-1); if (l && c === l[1] + 1) l[1] = c; else o.push([c, c]); } return o.length > 6 ? `${f[0]} … ${f.at(-1)}` : o.map(([p, q]) => p === q ? p : `${p}–${q}`).join(', '); }, sec = v => (v / 1000).toFixed(2).replace(/0$/, '') + ' s';
      const rows = Object.entries(all).map(([k, c]) => `| \`${who}.${k}\` | ${c.label} | ${c.group} | ${c.cells.length} | ${sec([].concat(c.ms).length > 1 ? c.ms.reduce((p, q) => p + q, 0) : [].concat(c.ms)[0] * c.cells.length)} | ${c.loop ? 'loops' : 'once'} | ${runs(c.cells)} |`);
      fs.writeFileSync(doc, s.slice(0, i + a.length) + `\n| Name in the game | What it is | Group | Frames | Length | | Kit cells |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n` + s.slice(j)); }
  }
  const doc = 'SPRITES.md', s = fs.existsSync(doc) ? fs.readFileSync(doc, 'utf8') : '', a = '<!-- poses -->', z = '<!-- /poses -->', i = s.indexOf(a), j = s.indexOf(z);
  if (i >= 0 && j > i) fs.writeFileSync(doc, s.slice(0, i + a.length) + `\n| Name in the game | When | Plays |\n|---|---|---|\n${Object.entries(POSES).flatMap(([who, P]) => Object.entries(P).map(([k, p]) => `| \`${who}.${k}\` | ${WHEN[`${who}.${k}`] ?? (/^a_/.test(k) && WHEN[`${who}.${k.slice(2)}`] ? 'in armor: ' + WHEN[`${who}.${k.slice(2)}`] : undefined) ?? { idle: 'closing scenes: standing', walk: 'closing scenes: walking' }[k] ?? ''} | ${p.clip ? `\`${p.clip}\`` : `cells ${p.cells.join(', ')}`} |`)).join('\n')}\n` + s.slice(j));
};
