// Draws the whole level as a strip map:  npx electron tools/canvas.mjs tools/map.js <level index> <out.png> [trace.json] [x0 x1]
export default async ({ canvas, save, args, log, fs, path }) => {
  const root = path.resolve('js'), imp = p => import('file://' + path.join(root, p));
  const { LEVELS } = await imp('levels/index.js'), { buildLevel } = await imp('sim/world.js');
  const L = buildLevel(LEVELS[+args[0] || 0]), out = args[1] || 'map.png', trace = args[2] && args[2] !== '-' ? JSON.parse(fs.readFileSync(args[2])) : [];
  const X0 = +(args[3] ?? 0), X1 = +(args[4] ?? L.width), k = L.cave ? 0.16 : 0.2, rowW = 1900, rows = Math.ceil((X1 - X0) * k / rowW), H = Math.round((L.low - L.top) * k) + 14;
  const c = canvas(rowW, rows * H), g = c.getContext('2d'); g.fillStyle = '#1b1524'; g.fillRect(0, 0, c.width, c.height);
  const col = { gnat: '#ff8c1a', car: '#ffb0c0', holo: '#6ff', awning: '#fff', hoop: '#0ff', lock: '#f22', barrier: '#f4a', tram: '#fe9', crawler: '#ff9a3c', sentry: '#ff5a3c', bulwark: '#ff3c8a', mine: '#c050ff', hornet: '#ffd23c', diver: '#ff7ad0', bomber: '#ff4040', poison: '#2fd02f', steam: '#e8f4ff', stal: '#a8a040', pillar: '#a8a040', crystal: '#40a0ff', raft: '#e0d0b0', bolt: '#fff200', spring: '#36f0c0', booster: '#20c8ff', spikes: '#ffffff', gate: '#ff2020', beacon: '#40ff70', platform: '#9ad0ff', crumble: '#c0a080', crate: '#b08040', wizard: '#00ffff', start: '#fff', arena: '#f0f' };
  for (let r = 0; r < rows; r++) {
    g.save(); g.beginPath(); g.rect(0, r * H, rowW, H - 2); g.clip(); g.translate(-r * rowW - X0 * k, r * H - L.top * k + 4); g.scale(k, k);
    for (const z of L.zones) { g.fillStyle = z.kind === 'fast' ? '#16303a' : '#3a2030'; g.fillRect(z.x0, L.top, z.x1 - z.x0, L.low - L.top); g.fillStyle = '#fff'; g.font = '70px sans-serif'; g.fillText(z.name, z.x0 + 20, L.top + 70); }
    if (L.cave) { g.fillStyle = '#4a2c2a'; for (const q of L.rooms) g.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); g.fillStyle = '#1b1524'; for (const c of L.cave.corners) { for (const [x, s, n] of [[c.x0, 1, c.cl], [c.x1, -1, c.cr]]) { g.beginPath(); g.moveTo(x, c.y); g.lineTo(x + s * n, c.y); g.lineTo(x, c.y + n); g.fill(); } } g.fillStyle = '#2fd02f'; for (const t of L.things) if (t.type === 'poison') g.fillRect(t.x - t.o.w / 2, t.y, t.o.w, t.o.d - 8); }
    for (const i of L.interiors) { g.fillStyle = '#2a2438'; g.fillRect(i.x, i.y, i.w, i.h); }
    for (const f of L.facades) { g.fillStyle = '#26364a'; g.fillRect(f.x, f.y, f.w, f.h); }
    for (const q of L.giants) { g.fillStyle = '#7a3c10'; const h = q.bottom - q.top; g.beginPath(); g.moveTo(q.x, q.top); g.lineTo(q.x + h, q.bottom); g.lineTo(q.x - h, q.bottom); g.fill(); }
    for (const b of L.blocks) { g.fillStyle = '#665a70'; g.fillRect(b.x, b.y, b.w, b.h); }
    for (const run of L.runs) for (const q of run.sections) {
      if (q.fill && q.fill !== 'mass') { g.fillStyle = q.style === 'deck2' ? '#37535c' : '#5a4a58'; g.beginPath(); g.moveTo(run.px[q.i], run.py[q.i]); for (let i = q.i; i <= q.j; i++) g.lineTo(run.px[i], run.py[i]); const d = q.fill === 'bottom' ? null : q.fill; if (d) for (let i = q.j; i >= q.i; i--) g.lineTo(run.px[i], run.py[i] + d); else { g.lineTo(run.px[q.j], L.low); g.lineTo(run.px[q.i], L.low); } g.fill(); }
      g.strokeStyle = { rail: '#7ff', twist: '#f0f', bridge: '#fa0', pyr: '#f80' }[q.style] || '#fff'; g.lineWidth = 8; g.beginPath(); for (let i = q.i; i <= q.j; i++) g.lineTo(run.px[i], run.py[i]); g.stroke();
    }
    for (const t of L.tubes) { g.strokeStyle = '#5f9'; g.lineWidth = 34; g.globalAlpha = .5; g.beginPath(); for (let i = 0; i < t.px.length; i++) g.lineTo(t.px[i], t.py[i]); g.stroke(); g.globalAlpha = 1; }
    for (const t of L.things) { g.fillStyle = col[t.type] || '#888'; const s = { platform: 70, crumble: 70, car: 76, holo: 72, awning: 76, tram: 320 }[t.type] ?? 26; g.fillRect(t.x - s / 2, t.y - 20, s, 20); }
    for (const tr of trace) { g.strokeStyle = tr.color || '#0f0'; g.lineWidth = 6; g.beginPath(); tr.pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); for (const m of tr.marks || []) { g.strokeStyle = '#f00'; g.strokeRect(m[0] - 30, m[1] - 30, 60, 60); } }
    g.restore();
  }
  save(c, out); log('level', L.width, 'wide, y', Math.round(L.top), 'to', Math.round(L.low), 'runs', L.runs.length, 'things', L.things.length, 'map', c.width + 'x' + c.height);
};
