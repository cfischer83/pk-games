// Skies of the opening: the golden evening and the ash sky fifty years later. And a clear noon for the title screen once the past has been put right.
//   npx electron tools/canvas.mjs tools/art/comic/env/sky.js day|ruin|fine [draft]
//   -> day_sky + day_clouds + day_haze, or ruin_sky + ruin_clouds   (sky: colour, stars and glow only; clouds on their own transparent picture)
import { setup, layer, atop, done, mix, hex, clamp, lerp, sstep, rng, noise2, fbm, vgrad, rgrad, grain, spatter, rule, INK } from './kit.js';
import { heap, streak, plume, field, paint } from './cloud.js';

const along = (a, b) => { const A = hex(a), B = hex(b); return (y0, y1) => fy => mix(A, B, sstep(y0, y1, fy)); };
export default async env => {
  const fine = env.args[0] === 'fine', ruin = !fine && env.args[0] !== 'day', p = setup(env, 3400, 1700), { g } = p, pc = layer(p), k = p.S, W = p.c.width, Hh = p.c.height, R = rng(ruin ? 5 : 12);
  // clouds go on their own transparent picture (the planet is drawn between the sky and the clouds)
  const cloud = (t, puffs, opt) => { const raw = t.c.getContext('2d'); raw.save(); raw.setTransform(1, 0, 0, 1, 0, 0); paint(raw, W, Hh, field(W, Hh, puffs, k, { rough: opt.rough ?? 46, roughAmp: opt.roughAmp ?? 10, seed: opt.seed, warp: opt.warp ?? 26, billow: opt.billow }), { k, R, ...opt }); raw.restore(); };
  if (fine) {
    g.fillStyle = vgrad(g, 0, 1700, [[0, '#0f56c8'], [0.25, '#1f78e4'], [0.5, '#46a2f4'], [0.7, '#86c9fb'], [0.83, '#c6e9fd'], [0.88, '#e8f8ff'], [1, '#bfe2f6']]); g.fillRect(0, 0, 3400, 1700);
    const L = [-0.55, -0.6, 0.55], ink = '#2f62b0', white = { hi: along('#ffffff', '#ffffff')(0, 1), base: along('#e6f3ff', '#f2f9ff')(0.2, 0.8), shade: along('#b4d4f7', '#cfe7fc')(0.2, 0.85), deep: along('#86b2ec', '#a8d0f5')(0.2, 0.85) };
    // low and far: thin bars and small heaps standing on the horizon
    const far = []; for (let i = 0; i < 12; i++) far.push(...streak(R, R() * 3600 - 100, 1190 + R() * 210, 400 + R() * 800, 8 + R() * 14)); for (let i = 0; i < 8; i++) far.push(...heap(R, 120 + i * 450 + R() * 180, 1370 + R() * 40, 320 + R() * 320, 70 + R() * 60, { depth: 3, stretch: 0.6 }));
    cloud(pc, far, { cols: white, L, black: -0.6, ink: '#7fb0e6', seed: 3, rough: 30, roughAmp: 4, line: 0.7, feather: 0.5, mottle: 0.02, warp: 10, fine: 2.4, cuts: [0.58, 0.3, 0.02] });
    // round white heaps with plenty of blue between them
    const mid = []; for (const [x, y, w, h] of [[2860, 1250, 820, 200], [3230, 1090, 560, 210], [2280, 1300, 520, 110], [330, 880, 640, 190], [120, 720, 380, 150], [1560, 640, 520, 120], [1180, 1100, 420, 96], [1730, 330, 330, 74], [3260, 520, 420, 100]]) mid.push(...heap(R, x, y, w, h, { depth: 4, stretch: 0 }));
    mid.push(...streak(R, 1650, 690, 900, 12), ...streak(R, 640, 480, 700, 11), ...streak(R, 2760, 700, 620, 10));
    cloud(pc, mid, { cols: white, L, black: -0.5, ink, seed: 9, line: 0.9, feather: 0.9, featherStep: 6, broad: 100, broadW: 0.92, cuts: [0.6, 0.34, 0.04], mottle: 0.006, warp: 12, fine: 5, rough: 0, crease: 3 });
  } else if (ruin) {
    g.fillStyle = vgrad(g, 0, 1700, [[0, '#07060c'], [0.3, '#130d18'], [0.55, '#2a121c'], [0.7, '#5e1a14'], [0.765, '#c4380f'], [0.8, '#ff7a1e'], [0.83, '#ffb24a'], [0.85, '#e0541a'], [0.9, '#3a1210'], [1, '#120a0e']]); g.fillRect(0, 0, 3400, 1700);
    // the tear of light: a ragged bright gash, brightest left of centre
    g.fillStyle = rgrad(g, 1250, 1390, 1500, [[0, 'rgba(255,214,120,0.85)'], [0.25, 'rgba(255,150,50,0.4)'], [1, 'rgba(255,90,20,0)']]); g.save(); g.translate(0, 1390); g.scale(1, 0.085); g.translate(0, -1390); g.fillRect(-400, -200, 4200, 3200); g.restore();
    const cols = { hi: along('#5c4c66', '#b4522e')(0.45, 0.8), base: along('#3c3048', '#6e2a20')(0.4, 0.8), shade: along('#231c2e', '#3c1618')(0.4, 0.8), deep: along('#130f1a', '#1e0b0e')(0.4, 0.8) }, L = [-0.25, -0.86, 0.45];
    // far: smoke banks lying along the horizon, cut by the light
    let far = []; for (let i = 0; i < 16; i++) far.push(...streak(R, R() * 3600 - 100, 1250 + R() * 120, 500 + R() * 900, 16 + R() * 26)); for (let i = 0; i < 9; i++) far.push(...heap(R, 100 + i * 420 + R() * 200, 1330 + R() * 40, 300 + R() * 380, 110 + R() * 130, { depth: 2 }));
    cloud(pc, far, { cols, L, black: 0.2, seed: 3, rough: 30, roughAmp: 6, line: 0.8, feather: 0.7, featherStep: 7, cuts: [0.66, 0.42, 0.3], warp: 14, under: { col: [255, 170, 60], from: 0.6, to: 0.8, w: 7 } });
    // columns of smoke leaning with the wind, rising into the deck
    let mid = []; for (const [x, r, lean, top] of [[420, 60, 0.5, 520], [2980, 80, 0.4, 470], [1980, 34, 0.62, 610]]) mid.push(...plume(R, [[x, 1340, r], [x + lean * 160, 1160, r * 1.5], [x + lean * 420, 940, r * 2.3], [x + lean * 760, 740, r * 3.2], [x + lean * 1200, top, r * 4]], { depth: 2 }));
    cloud(pc, mid, { cols, L, black: 0.18, seed: 9, line: 1.1, feather: 1.1, featherStep: 7, cuts: [0.64, 0.4, 0.28], broad: 30, broadW: 0.6, under: { col: [226, 78, 22], from: 0.3, to: 0.75, w: 9 } });
    // the deck overhead: enormous, black underneath
    let top = []; for (let i = 0; i < 6; i++) { const x = 100 + i * 640 + R() * 240, y = 300 + R() * 240; top.push(...heap(R, x, y + 230, 900 + R() * 500, 430 + R() * 200, { depth: 3, up: 0.5 })); } for (let i = 0; i < 9; i++) top.push(...streak(R, R() * 3400, 600 + R() * 240, 700 + R() * 900, 26 + R() * 30));
    cloud(pc, top, { cols, L, black: 0.24, seed: 14, line: 1.3, feather: 1.5, featherStep: 8, cuts: [0.66, 0.44, 0.32], broad: 40, broadW: 0.62, warp: 40, under: { col: [150, 40, 22], from: 0.12, to: 0.4, w: 8 } });
    // the dark gathers toward the top of both pictures; ash and sparks drift in front of the smoke
    g.globalCompositeOperation = 'multiply'; g.fillStyle = vgrad(g, 0, 700, [[0, 'rgba(8,6,12,1)'], [1, 'rgba(255,255,255,1)']]); g.fillRect(0, 0, 3400, 700); g.globalCompositeOperation = 'source-over';
    atop(pc, q => { q.fillStyle = vgrad(q, 0, 700, [[0, 'rgba(8,6,12,0.97)'], [1, 'rgba(8,6,12,0)']]); q.fillRect(0, 0, 3400, 700); });
    spatter(pc.g, R, 0, 0, 3400, 1300, 500, 'rgba(10,8,14,0.7)', 2.6); spatter(pc.g, R, 0, 900, 3400, 1500, 160, 'rgba(255,150,60,0.8)', 1.8);
  } else {
    g.fillStyle = vgrad(g, 0, 1700, [[0, '#0f1446'], [0.22, '#27277a'], [0.42, '#51408f'], [0.58, '#93508a'], [0.7, '#dd7a5c'], [0.8, '#ffb561'], [0.87, '#ffe0a0'], [0.93, '#f6a66a'], [1, '#b56c6c']]); g.fillRect(0, 0, 3400, 1700);
    const sun = [880, 1440]; g.fillStyle = rgrad(g, sun[0], sun[1], 1500, [[0, 'rgba(255,250,225,1)'], [0.05, 'rgba(255,238,180,0.95)'], [0.16, 'rgba(255,205,120,0.5)'], [0.5, 'rgba(255,150,90,0.16)'], [1, 'rgba(255,140,90,0)']]); g.save(); g.translate(0, sun[1]); g.scale(1, 0.55); g.translate(0, -sun[1]); g.fillRect(-700, -400, 4800, 3600); g.restore();
    // first stars in the high dark
    for (let i = 0; i < 260; i++) { const x = R() * 3400, y = R() ** 1.6 * 620, r = 0.6 + 1.6 * R() ** 4; g.fillStyle = `rgba(235,235,255,${0.25 + 0.6 * R() * (1 - y / 700)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (r > 1.7) { rule(g, [x - 7, y], [x + 7, y], 0.2, 0.2); rule(g, [x, y - 7], [x, y + 7], 0.2, 0.2); } }
    const L = [-0.74, 0.2, 0.58];
    const colsFar = { hi: along('#f7c9a0', '#fff2c4')(0.55, 0.85), base: along('#d78a8c', '#ffbe72')(0.55, 0.85), shade: along('#9a6a9c', '#d47a62')(0.55, 0.88), deep: along('#6a4a88', '#8e4c6c')(0.55, 0.88) };
    const lowStreaks = () => { const o = []; for (let i = 0; i < 22; i++) o.push(...streak(R, R() * 3600 - 100, 1120 + R() * 300, 500 + R() * 1100, 10 + R() * 20)); return o; };
    let far = lowStreaks(); for (let i = 0; i < 4; i++) far.push(...heap(R, 1500 + i * 520 + R() * 200, 1400 + R() * 30, 700 + R() * 400, 70 + R() * 40, { depth: 2, stretch: 1.6 }));
    const farOpt = { cols: colsFar, L, black: -0.6, ink: '#4a3260', seed: 3, rough: 30, roughAmp: 4, line: 0.7, feather: 0.5, mottle: 0.05, warp: 10, fine: 2.4, cuts: [0.5, 0.22, -0.05] }; cloud(pc, far, farOpt);
    // a great bank climbing on the right, a smaller one high on the left: round, soft masses, the low sun under them
    const cols = { hi: along('#ffdcb0', '#fff2c6')(0.3, 0.8), base: along('#f2a088', '#ffb468')(0.3, 0.8), shade: along('#a8709a', '#c8707c')(0.3, 0.85), deep: along('#5a4688', '#7a4a78')(0.3, 0.85) };
    let mid = []; for (let j = 0; j < 9; j++) { const t = j / 8; mid.push(...heap(R, 2760 - t * 300 + (R() - 0.5) * 160, 1240 - t * 800, 1500 * (1 - 0.66 * t), 250 + 40 * (1 - t), { depth: 4, stretch: 0 })); }
    for (let j = 0; j < 4; j++) { const t = j / 3; mid.push(...heap(R, 230 + t * 140, 760 - t * 330, 900 * (1 - 0.6 * t), 190, { depth: 4, stretch: 0 })); }
    mid.push(...heap(R, 1500, 490, 560, 110, { depth: 3, stretch: 0 }), ...streak(R, 1650, 560, 1300, 18), ...streak(R, 700, 930, 1100, 20), ...streak(R, 2300, 250, 900, 16));
    cloud(pc, mid, { cols, L, black: -0.46, ink: '#2a1c4a', seed: 9, line: 1, feather: 1.1, featherStep: 6, broad: 100, broadW: 0.92, cuts: [0.36, 0.08, -0.2], mottle: 0.015, warp: 12, fine: 5, rough: 0, crease: 3 });
    // the shot where the planet first shows: only thin streaks lying low over the horizon
    const ph = layer(p); let hz = lowStreaks(); for (let i = 0; i < 10; i++) hz.push(...streak(R, R() * 3600 - 100, 1040 + R() * 200, 700 + R() * 1200, 9 + R() * 12)); cloud(ph, hz, farOpt); grain(ph, 0.04, 6, 120); done(env, ph, 'day_haze');
  }
  grain(p, fine ? 0.012 : 0.045, 6, 120); grain(pc, fine ? 0.015 : 0.045, 6, 120); done(env, p, fine ? 'fine_sky' : ruin ? 'ruin_sky' : 'day_sky', { opaque: true, horizon: ruin ? 1390 : 1470 }); done(env, pc, fine ? 'fine_clouds' : ruin ? 'ruin_clouds' : 'day_clouds');
};
