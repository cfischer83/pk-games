/* Draws everything and writes ../sprites/*.png plus ../js/atlas.js.   Run: node art/build.js */
'use strict';
const fs = require('fs'), path = require('path');
const { sheet, writePNG, NES, BLACK } = require('./forge');
const OUT = path.join(__dirname, '../sprites'), hex = c => '#' + NES[c].toString(16).padStart(6, '0');
const only = process.argv[2] ? process.argv[2].split(',') : null, want = n => !only || only.includes(n);
const PARTS = {
  heroes: () => { const d = require('./dragon'), k = require('./kodiak'); return [grid('brimstoke', d.P, d.CELL, 6), grid('kodiak', k.P, k.CELL, 8)]; },
  beasts: () => { const b = require('./beasts'); return [grid('waldrok', b.WALDROK, b.WC, 6), grid('brambull', b.BRAMBULL, b.BC, 5), grid('strixa', b.STRIXA, b.SC, 5), grid('niptuck', b.NIPTUCK, b.EC, 8)]; },
  monsters: () => { const m = require('./monsters'); return [grid('ink', m.INK, m.KC, 5), grid('mudge', m.MUDGE, m.MC, 6), grid('clack', m.CLACK, m.LC, 5)]; },
  machines: () => { const m = require('./machines'); return [grid('warden', m.WARDEN, m.WC2, 5), pack('fleet', { ...pre('tank', m.TANK), ...pre('dozer', m.DOZER), ...pre('chopper', m.CHOPPER), ...pre('gnat', m.GNAT), ...pre('pillbox', m.PILLBOX), ...pre('sentry', m.SENTRY), ...pre('lasso', m.LASSO), ...pre('mole', m.MOLE), ...pre('fixit', m.FIXIT), ...pre('jet', m.JET), ...pre('boat', m.BOAT) }, 512)]; },
  bits: () => { const e = require('./effects'), s = require('./scenery'), t = require('./font'), { Frame } = require('./forge');
    const title = t.logo(); title.ax = 0; title.ay = 0;
    return [pack('fx', { ...e.FX, ...pre('mood', e.MOOD), ...pre('item', e.ITEM), ...pre('bit', e.BIT), ...pre('icon', e.ICON), ...pre('fuzzy', s.FUZZY) }, 512), pack('things', { ...s.OB, ...s.FIX }, 512), single('logo', title), single('font', t.fontSheet(0x30, BLACK), { order: t.ORDER, cw: 9 })]; },
  ground: () => { const s = require('./scenery'); return Object.entries(s.G).map(([n, g]) => single('ground-' + n, s.groundSheet(g))); },
};
for (const n of ['harbor', 'swamp', 'canyon', 'snow', 'city', 'factory']) PARTS[n] = () => { const b = require('./backdrops'); return [single('far-' + n, b[n]()), single('near-' + n, b[n + '2']())]; };
const pre = (p, set) => Object.fromEntries(Object.entries(set).map(([k, v]) => [p + '.' + k, v]));
const save = (n, w, h, px) => writePNG(path.join(OUT, n + '.png'), w, h, px);
const bad = [];
/* Clipping one shape by another can leave a pixel or two hanging in the air next to a character. Sweep them up. */
function tidy(f) {
  const { w, h, px } = f, seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (px[s] < 0 || seen[s]) continue;
    const blob = [s]; seen[s] = 1;
    for (let i = 0; i < blob.length; i++) { const x = blob[i] % w, y = Math.floor(blob[i] / w); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b, k = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && px[k] >= 0 && !seen[k]) { seen[k] = 1; blob.push(k); } } }
    if (blob.length < 4) for (const k of blob) px[k] = -1;
  }
}
function grid(name, anims, c, cols) {
  for (const [a, fr] of Object.entries(anims)) fr.forEach((f, i) => { tidy(f); if (f.clipped) bad.push(`${name}.${a}[${i}]`); });
  const s = sheet(c.w, c.h, c.ax, c.ay, cols, anims); save(name, s.W, s.H, s.px);
  return [name, { w: s.W, h: s.H, cell: [c.w, c.h, c.ax, c.ay, cols], a: s.index }];
}
/* Shelf-pack sprites of different sizes. Each frame is [x, y, w, h, anchor x, anchor y]. */
function pack(name, anims, W) {
  const all = Object.entries(anims).flatMap(([a, fr]) => fr.map((f, i) => ({ a, i, f }))).sort((p, q) => q.f.h - p.f.h), out = {};
  let x = 0, y = 0, row = 0; const spots = [];
  for (const s of all) { if (name === 'fleet') tidy(s.f); if (s.f.clipped && !s.f.hangs) bad.push(`${name}.${s.a}[${s.i}]`); if (x + s.f.w > W) { x = 0; y += row + 1; row = 0; } spots.push([s, x, y]); (out[s.a] = out[s.a] || [])[s.i] = [x, y, s.f.w, s.f.h, s.f.ax, s.f.ay]; x += s.f.w + 1; row = Math.max(row, s.f.h); }
  const H = y + row, px = new Int16Array(W * H).fill(-1);
  for (const [s, X, Y] of spots) for (let j = 0; j < s.f.h; j++) for (let i = 0; i < s.f.w; i++) { const c = s.f.px[j * s.f.w + i]; if (c >= 0) px[(Y + j) * W + X + i] = c; }
  save(name, W, H, px); return [name, { w: W, h: H, a: out }];
}
function single(name, f, extra) { save(name, f.w, f.h, f.px); return [name, { w: f.w, h: f.h, ...extra }]; }

/* Each part can be drawn on its own, so `--all` runs them side by side and stitches the atlas together. */
const cache = path.join(__dirname, '.cache'); fs.mkdirSync(OUT, { recursive: true });
if (only) {
  fs.mkdirSync(cache, { recursive: true });
  for (const p of only) fs.writeFileSync(path.join(cache, p + '.json'), JSON.stringify({ sheets: PARTS[p](), bad: bad.splice(0) }));
} else {
  const { spawn } = require('child_process'), names = Object.keys(PARTS);
  Promise.all(names.map(p => new Promise((ok, no) => spawn(process.execPath, [__filename, p], { stdio: 'inherit' }).on('exit', c => c ? no(new Error(p)) : ok())))).then(() => {
    const sheets = {}, cut = []; for (const p of names) { const j = JSON.parse(fs.readFileSync(path.join(cache, p + '.json'))); Object.assign(sheets, Object.fromEntries(j.sheets)); cut.push(...j.bad); }
    fs.rmSync(cache, { recursive: true });
    /* The stamp changes whenever a sheet does, so a browser can never pair old pictures with new coordinates. */
    const stamp = require('crypto').createHash('md5'); for (const n of Object.keys(sheets).sort()) stamp.update(fs.readFileSync(path.join(OUT, n + '.png')));
    fs.writeFileSync(path.join(__dirname, '../js/atlas.js'), `/* Generated by art/build.js - do not edit by hand. */\nwindow.PK = window.PK || {};\nPK.STAMP = '${stamp.digest('hex').slice(0, 8)}';\nPK.ATLAS = {\n` + Object.entries(sheets).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n};\nPK.NES = ' + JSON.stringify(NES.map((_, i) => hex(i))) + ';\n');
    const bytes = Object.keys(sheets).reduce((t, n) => t + fs.statSync(path.join(OUT, n + '.png')).size, 0);
    console.log(Object.keys(sheets).length, 'sheets,', (bytes / 1024).toFixed(0), 'KB', cut.length ? 'CUT OFF: ' + cut.join(' ') : 'nothing cut off');
  }).catch(e => { console.error('failed:', e.message); process.exit(1); });
}
