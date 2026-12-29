// Zean, Foxina and Keenara for the closing scene of level 3, plus Flash's nod and walk -> img/sprites/team.png
// Each of the three is the standing design Cory chose (round 4, 28 December 2026), kept pixel for pixel and cut into parts: tail,
// legs, body, arms and head. Standing still they only breathe and blink; to walk, legs and arms are drawn fresh.
// Flash's frames are cut from his own sheet.
import { Bmp, Sheet, md, snap, C } from './lib.js';
import { G, rows, patch } from './grid.js';

const W = 104, H = 84, AX = 54, AY = 46, FLOOR = 19;      // working frame; anchor; lowest sprite row below the anchor (the ground is at +20)
const L = () => new Bmp(W, H), TAU = Math.PI * 2, rad = d => d * Math.PI / 180;
const GX = 32, GY = 57;                                // where the anchor's column and the lowest row are in the designs
const surface = () => new G(76, 60);

// ------------------------------------------------------------------------------------------------ walk cycle shared by all four
// per phase of one leg: ankle x, lift, tilt (px the toe is raised; negative = px the heel is raised). Phase 0 = heel strike, 4 = toe-off. On the ground the foot goes back
// 4 px per frame: at 20 fps (3 ticks a frame) that is 1.33 px per 1/60 s, the speed the team walks at in the closing scene.
const STEP = [[8, 0, 3], [4, 0, 0], [0, 0, 0], [-4, 0, 0], [-8, 0, -4], [-6, 3, -5], [0, 4, -2], [6, 2, 2]];
const BOB = [1, 1, 0, -1, 1, 1, 0, -1];
const WALK_FPS = 20;
// The three have short legs and take shorter steps: 3 px a frame, so they run their walk a little faster than Flash does (see js/sim/ending.js)
const SHORT = [[6, 0, 2], [3, 0, 0], [0, 0, 0], [-3, 0, 0], [-6, 0, -2], [-4, 1, -2], [1, 2, -1], [5, 1, 1]];

/** Shoe rows with the toe or the heel raised: columns slide up from the end that stays down, which keeps the pixels crisp. */
function tilted(src, heel, toe, tilt) {
  const r = rows(src), w = Math.max(...r.map(q => q.length)), n = Math.ceil(Math.abs(tilt)), out = Array.from({ length: r.length + n }, () => Array(w).fill('.')), k = Math.abs(tilt) / (toe - heel);
  const rise = c => tilt > 0 ? Math.max(0, Math.round((c - heel) * k)) : tilt < 0 ? Math.max(0, Math.round((toe - c) * k)) : 0;
  for (let c = 0; c < w; c++) for (let y = 0; y < r.length; y++) if (r[y][c] && r[y][c] !== '.') { const Y = y + n - Math.min(n, rise(c)); out[Y][c] = r[y][c]; }
  return { rows: out.map(q => q.join('')), up: n, rise };
}
const bend = (a, b, len) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, h = Math.sqrt(Math.max(0, len * len / 4 - d * d / 4)); return [Math.round((a[0] + b[0]) / 2 + dy / d * h), Math.round((a[1] + b[1]) / 2 - dx / d * h)]; };      // the knee points forward
const turn = (p, deg, len) => [Math.round(p[0] + Math.sin(rad(deg)) * len), Math.round(p[1] + Math.cos(rad(deg)) * len)];      // 0 = straight down, + = forward
/** a limb a few pixels wide: one letter per column */
const limb = (g, pts, letters) => { [...letters].forEach((c, i) => g.line(pts.map(([x, y]) => [x + i, y]), c)); return g; };
const move = (pts, f) => pts.map(p => { const [x, y] = f(p); return p[2] ? [x, y, 1] : [x, y]; });
/** sway of a tail that is held at (x0, y0): the farther a point, the more it moves */
const swing = (x0, y0, a, dy = 0) => ([x, y]) => { const k = Math.min(1, Math.hypot(x - x0, y - y0) / 26); return [x + a * k, y + dy - Math.abs(a) * k * 0.3]; };

// ------------------------------------------------------------------------------------------------ Zean, the flying squirrel
const ZEAN = (() => {
  const P = { K: '#0c0a14', n: '#26284a', L: '#6f86e0', O: '#e08a54', o: '#c4683a', d: '#8e4022', D: '#52200f', m: '#a04226', W: '#ffffff', w: '#b6c0da', g: '#7c86a8', B: '#2c44c4', b: '#141c78', c: '#7090f0', R: '#f01c1c', r: '#8c0c10', C: '#f4cca0' };
  const HK = { O: 'D', o: 'D', d: 'D', m: 'D', W: 'g', w: 'g' }, DK = { O: 'd', o: 'd', d: 'D', m: 'D', W: 'g', w: 'g', B: 'b', c: 'b' };
  const HEAD = `
........n.nK.nKn.n.....
......nKKKKKKKKKKKn....
.....nKKLKKLKLKKLKKn...
.o..nKKKLKKLKLKLKKKKn..
.oo.KKKKKKKKKKKKKLLKK..
.odKKKKKKKKKKKKKKKKKKn.
.odmoKKKKKKKKKKKKKKLLK.
..odmoOOOOoKKKKKKKKKKKn
..oodoOmmmoOKKKKKKKLKK.
..KoooOmmmmmoOKKKKKKKn.
.KKdoOmmmmmmmOoKKKKK...
.KKdoOmKKmmmmOommKK....
.KKdoOmWKKKmmOoKKo.....
.KKdomWWWWKKmOKKWm.....
..KddmWWWKKWmOWKKm.....
...ddmmWWKKWmOWKKm.....
.m.dmmmmWWWmmoOWWm.....
..mmmmmmmmmmmoOoKKK....
...mmmmmmmmmmmmoKKK....
....DmmmmmmKmmmmmK.....
......DDmmmmKKKmD......
.........DDDDDD........`;
  const BLINK = patch(HEAD, [11, 7, 'mmmmm'], [12, 7, 'mmmmm'], [13, 6, 'mmmmmmm'], [14, 6, 'mKKKKKm'], [15, 6, 'mmmmmmm'], [16, 8, 'mmm'], [11, 15, 'mm'], [12, 15, 'mm'], [13, 14, 'mmm'], [14, 14, 'KKK'], [15, 14, 'mmm'], [16, 15, 'mm']);
  const GRIN = patch(HEAD, [18, 10, 'K'], [19, 11, 'KWWWWK'], [20, 11, 'KKKKK']);
  const SHOE = `
..bBBBBb.......
.bBBccBBb......
.bBRBBBccBb....
bBRRRBBBBcBBb..
bBRRRRBBBBBBBBb
bbbbbbbbbbbbbbb`, FAR = `
..bbbbb.......
.bbBBBBbb.....
.bbrBBBBBbb...
bbrrBBBBBBBbb.
bbrrrBBBBBBBBb
bbbbbbbbbbbbbb`, CUFF = `
.WWWW.
WWWWWw
wWWWwg`;
  const fur = g => g.edge('o', 'd', 0, 1).edge('o', 'd', -1, 0).edge('o', 'd', 0, 2, 'odD');
  const TORSO = `
....doOOo...
...doOOOOoo.
..ddoOOOOooo
..ddoOOOOdoo
..dddoOOodo.
...dddooood.
...dddoodd..
....ddddd...`, NEAR = `
..oo
.ooo
ooo.
ooo.
.WWWW
WWWWw
WWWww
.www.`, FARARM = `
oo..
doo.
.do.
WWWW
WWWWw
wWWww
.www.`;

  const tail = (g, a, dy) => { const f = swing(27, 48, a, dy); return fur(g.shape(move([[28, 52], [19, 51], [12, 46], [10, 39], [11, 33], [8, 32, 1], [10, 30.5, 1], [7, 28, 1], [12, 26], [17, 28], [19, 34], [20, 40], [28, 46]], f), 'o')).line(move([[13, 29], [15, 31]], f).map(q => q.map(Math.round)), 'O', 'o').line(move([[14, 36], [14, 41], [17, 45]], f).map(q => q.map(Math.round)), 'd', 'o'); };
  const GLOVE = rows(NEAR).slice(4), arm = (g, sh, a, b) => { const el = turn(sh, a, 3), ha = turn(el, a + b, 3); const s = surface(); limb(s, [sh, el, ha], 'oo'); g.over(s.rows(), 0, 0, DK).over(GLOVE, ha[0] - 1, ha[1], DK); };
  const FIST = rows(`
...WWW.
..WWWWw
..WWWWw
..wWWw.
..oo...
.ood...
.oo....
ood....`);
  return { P, pose(q) {
    const g = surface(), dy = q.dy || 0; tail(g, q.tail || 0, dy);
    const leg = (far, [fx, lift, tilt]) => { const s = tilted(far ? FAR : SHOE, 2, 13, tilt), x = (far ? 32 : 23) + fx + (q.walk ? (far ? -2 : 2) : 0), an = 3, up = lift + s.rise(5), hip = far ? 33 : 28; limb(g, [[hip, 44 + dy], [x + an + (far ? 0 : 1), 50 - up]], far ? 'Ddd' : 'doo'); g.over(s.rows, x, 52 - s.up - lift, DK).over(CUFF, x + (far ? 2 : 3), 49 - up, DK); };
    leg(1, q.far || [0, 0, 0]); if (q.walk) arm(g, [35, 39 + dy], q.armF, 22); if (!q.walk) leg(0, [0, 0, 0]);
    g.over(TORSO, 25, 37 + dy, DK); if (q.walk) { leg(0, q.near); arm(g, [26, 39 + dy], q.armN, 22); } else { g.over(NEAR, 23, 38 + dy, DK); if (!q.fist) g.over(FARARM, 35, 38 + dy, DK); }
    g.over({ blink: BLINK, grin: GRIN }[q.face] ?? HEAD, 20 + (q.walk ? 1 : 0), 16 + dy + (q.nod || 0), HK); if (q.fist) g.over(FIST, 37 + (q.fist > 1 ? 1 : 0), q.fist > 1 ? 31 : 34, DK); return g; } };
})();

// ------------------------------------------------------------------------------------------------ Foxina
const FOXINA = (() => {
  const P = { K: '#120818', H: '#7430b0', h: '#4c1a78', D: '#2a0c48', l: '#a868ec', p: '#ae80ec', q: '#7e50c0', P: '#fcb0c0', Q: '#d87894', W: '#ffffff', w: '#c4c0e4', b: '#2c90f0', B: '#1450a0', G: '#f4a860', g: '#c07030', y: '#ffd040', E: '#2c5ce0', e: '#2044ac', F: '#8cb4ff', J: '#0e2060' };
  const HK = { H: 'h', h: 'D', l: 'h', p: 'q', q: 'h', P: 'h', Q: 'h' }, DK = { H: 'h', h: 'D', l: 'h', p: 'q', q: 'h', P: 'Q', Q: 'h', E: 'e', F: 'e' };
  const HEAD = `
........HHHHHH..........
...HHHHhHHlHHhHHH.......
..HHHHHhHlHHHhHllHH.....
.HHllHHhHHHHHhHlHHhHH...
.HlHHHHHhHHHHhHHHHhHHH..
HHlHGGHHhHHHHHhHHHHhhH..
HHHyGWGhHHHHHHHHHHHh.hH.
HHHHGGGphhHHHHHHHhHh..h.
HHHHHgGpppphHHHHhhHH....
HHHHhqppqqpphHHpp.hHh...
HHHHhqpPPPPpphppPP..h...
HHHHhqpPPPPPpppPPP......
HHHHhKKKKKKKppPKKKK.....
HHHHhqpKWbbKPppPWbK.....
HHHHhqppWWBWPpppWBP.....
.HHHhqPppPPPPPppppp.....
.HHhPPPPPPPPPPPPppKK....
.HHhhPPQPPPKPPPPPPK.....
.hHHhh.QQPPPKKKPP.......
.hHHHhh..QQQQQ..........`;
  const WINK = patch(HEAD, [12, 5, 'qppPPPPP'], [13, 5, 'KqPPPPKP'], [14, 5, 'qKKKKKpp']);
  const BLINK = patch(WINK, [12, 14, 'pPPPP'], [13, 14, 'pPPPP'], [14, 14, 'pKKKK']);
  const BODY = `
....qpp.....
....qpp.....
....qpp.....
....qppp....
..pppPPppp..
.ppppPPPppp.
.qppPPPPppp.
..qpPPPPpq..
...qpPPPq...
....qPPPp...
....qPPPp...
....qPPpp...
...qppPpp...
...qpppppp..
...qpppppp..
...qppqqpp..
...qpp.qppq.
...qpp..qpq.
...qpp..qppq
...qpp...qpq
...qpp...qpq`;
const BOOT = `
.EEFEE...
eEEEEEe..
.eeeee...
.EFEEEe..
.EEEEEEEe
.eeeeeeee`, FARBOOT = `
.eeEee...
eeeeeee..
.JJJJJ...
.eEeeeJ..
.eeeeeeeJ
.JJJJJJJJ`;
  const HIP = `
....pp
...ppq
..ppq.
.ppq..
.pp...
.ppq..
..ppq.
...ppp
...qpp`, DOWN = `
pp...
ppq..
.pp..
.ppq.
..pp.
..ppq
...pp
...pp
..ppp
..ppp
..qp.`;
  const WAVE = `
....p.p.p
....ppppp
....pppp.
.....ppq.
....ppq..
...ppq...
.pppq....
ppqq.....`;
  const tail = (g, a, dy) => { const f = swing(30, 45, a, dy), s = surface(), tip = [[0, 24, 1], [19, 24, 1], [17, 38, 1], [14, 39, 1], [15, 43, 1], [12, 42, 1], [10, 47, 1], [0, 47, 1]].map(([x, y, c]) => [x + a * 0.8, y + dy, c]); s.shape(move([[32, 46], [24, 50], [16, 49], [11, 44], [8, 37], [5, 31, 1], [11, 33], [16, 38], [23, 42], [32, 42]], f), 'p').edge('p', 'q', 0, 1, 'pq').edge('p', 'q', -1, 0, 'pq').edge('p', 'q', 0, 2, 'pq').shape(tip, 'P', { over: 'p' }).shape(tip, 'Q', { over: 'q' }).line([[20, 45 + dy], [26, 46 + dy]], 'q', 'p'); g.over(s.rows(), 0, 0, DK); };
  const hair = (g, a, dy) => { const f = ([x, y]) => [x - a * Math.max(0, y - 30) / 12, y + dy], s = surface(); s.shape(move([[20, 22], [27, 22], [28, 32], [27, 39], [24, 46, 1], [23, 40], [19, 45, 1], [19, 38], [15, 42, 1], [18, 32]], f), 'H').edge('H', 'h', 0, 1, 'Hh').edge('H', 'h', 1, 0, 'Hh').line(move([[24, 31], [23, 40]], f).map(q => q.map(Math.round)), 'h', 'H').line([[21, 27 + dy], [21, 35 + dy]], 'l', 'H'); g.over(s.rows(), 0, 0, DK); };
  const TOP = rows(BODY).slice(0, 14), LEGS = rows(BODY).slice(14);
  const arm = (g, sh, a, b, far) => { const el = turn(sh, a, 5), ha = turn(el, a + b, 4), s = surface(); limb(s, [sh, el, ha], far ? 'qq' : 'pp'); if (!far) s.edge('p', 'q', 1, 0, 'pq'); s.put(far ? ['pq', 'pp', 'q.'] : ['pp', 'ppp', '.pq'], ha[0], ha[1]); g.over(s.rows(), 0, 0, DK); };
  return { P, pose(q) {
    const g = surface(), dy = q.dy || 0; tail(g, q.tail || 0, dy); hair(g, q.hair || 0, dy);
    const leg = (far, [fx, lift, tilt]) => { const s = tilted(far ? FARBOOT : BOOT, 1, 8, tilt), x = (far ? 31 : 29) + fx, up = lift + s.rise(3), hip = [far ? 33 : 29, 44 + dy], an = [x + 2, 51 - up]; limb(g, [hip, bend(hip, an, 9), an], far ? 'qpq' : 'qpp'); g.over(s.rows, x, 52 - s.up - lift, DK); };
    if (q.walk) { arm(g, [36, 36 + dy], q.armF, 24, 1); leg(1, q.far); g.over(TOP, 26, 31 + dy, DK); leg(0, q.near); arm(g, [27, 36 + dy], q.armN, 24, 0); }
    else { const s = surface().put(LEGS, 26, 45).put(TOP, 26, 31 + dy); g.over(s.rows(), 0, 0, DK); g.put(FARBOOT, 33, 52).over(BOOT, 27, 52, DK); if (q.wave) g.over(q.wave > 1 ? WAVE.split('\n').map((r, i) => i > 0 && i < 5 ? '.' + r : r).join('\n') : WAVE, 36, 29 + dy, DK); else g.over(DOWN, 36, 35 + dy, DK); g.over(HIP, 23, 35 + dy, DK); }
    g.over({ blink: BLINK, wink: WINK }[q.face] ?? HEAD, 20, 12 + dy + (q.nod || 0), HK); return g; } };
})();

// ------------------------------------------------------------------------------------------------ Keenara
const KEENARA = (() => {
  const P = { K: '#0a0c18', W: '#ffffff', w: '#c2cfec', g: '#8496c4', D: '#3a4672', T: '#22b8a4', t: '#12827c', d: '#0a4c52', c: '#90f4e0', R: '#f0305c', y: '#ffc830', o: '#b87818', e: '#5ce8cc', S: '#c6d2de', s: '#8a9aae', x: '#4c5a70', z: '#f4f8fc' };
  const HK = { W: 'g', w: 'g', g: 'D', T: 'd', t: 'd', c: 't', y: 'o' }, DK = { W: 'g', w: 'g', g: 'D', T: 'd', t: 'd', c: 't', S: 's', s: 'x', z: 's' };
  const HEAD = `
.............WW...W.......
.........W..WWW.WWWW......
.......WWWWWWWWWWWWWWWW...
T......WWWWWWWWWWWWWWWWWW.
TTT..WWWWWWwWWWWWwWWWWWWWW
yTcT.WWWWWwWWWWWwWWWwWWw..
.TcTtWWWWWwWWWWWwWWWWwWWW.
.yTWtwWWWWWWWWWWWWWWWWWWWW
..TTTtwWWWWWWWWWWWWWWWWw..
..yTTtwwWWWwWWWWwWWWwWWWW.
...TTtgwwWwgwwWwwgwwWgwWWW
...tTtwwRRggwwWwggwRRg.wW.
....tTWRRKKKKgWWKKKKRRg.w.
....tKKRRTcKTgWgTcKTRRw...
.....WWRRTKKTgWgTKKTRR....
.....WWRRgeegWWWgeegRR....
...WWWWWRWWWWWWWWWKKRWW...
....WWgwWWWWWWWWWgKWWW....
...WWwwwWWWWWWWWWWwwWWW...
.....w.wwWKKWWKWWwwW......
........wwWWKKWWWw........
...........wwwww..........`;
  const chin = r => [...r.slice(0, 2), ...r.slice(3, 18), '....WWwwwWWKKKWWWwwWWW...', '.....w.wwWWWWWWWwww......', '........wwwwwwwww........'];
const BASE = patch(HEAD, [11, 8, 'wRg'], [11, 18, 'gRwg'], [12, 5, 'TKWR'], [12, 20, 'RWg'], [13, 5, 'KKRR'], [13, 20, 'RRw'], [14, 7, 'RR'], [14, 20, 'RR'], [15, 7, 'WR'], [15, 20, 'RW'], [16, 8, 'WW'], [16, 15, 'KKWWWW'], [17, 15, 'KWWW']);
const FACE = chin(BASE), SOFT = patch(FACE, [16, 10, 'K'], [17, 11, 'KKKW']);
  const BLINK = patch(FACE, [11, 9, 'ggggg'], [12, 9, 'WWWWW'], [13, 9, 'KKKKK'], [14, 9, 'WWWWW'], [11, 15, 'ggggg'], [12, 15, 'WWWWW'], [13, 15, 'KKKKK'], [14, 15, 'WWWWW']);
  // from the waist down she is metal: belt, hip plates, thighs, knee joints, shins and boots
const BODY = `
....gWWw....
....gWWw....
...wWWWWw...
..WWWWWWWWw.
.dTcTTtcTTt.
.tTTTTtTTTt.
.dTTTTdTTtd.
..dttddttd..
...gWWWWg...
....gWWw....
...dccccd...
..dtTTTTtd..
..tcTTTTTtd.
.dtcTTdTTttd
.dtTTtdtTttd
..dtTTd.dttd
..dtcTd.dttd
...dddd..dddd
...dcTd..dTtd
...dddd..dddd
...tcTd..dttd
..dtcTTd.dttd
..dtTTTd.dttd`;
const BOOT = `
.tcTTTd....
.tcTTTd....
.tTTTTTTd..
tTcTTTTTTd.
tTTTTTTTTTd
ddddddddddd`, FARBOOT = `
.dttttd....
.dttttd....
.dtttttdd..
dtTttttttd.
dtttttttttd
ddddddddddd`;
// a square pyramid seen from the side: lit face, dark face, corners turned down
const PAD = `
...c....
..cTt...
.cTTtt..
cTTTtttd
.dddddd.`, FARPAD = `
...c...
..cTt..
.cTTtt.
cTTttdd
.ddddd.`;
// steel arms as on the cover of issue 16: a chain of ball joints, a barrel forearm, a steel fist
const NEAR = `
...cT..
...Td..
..cT...
.cTd...
.ddd...
cTTt...
cTTTt..
.cTTTd.
..tTTtd
...dddd
...cTTt
...TtTt
....dd.`, FAR = `
cT...
Td...
.cT..
.Td..
..cT.
..ddd
.cTTt
.cTTt
.tTtd
..ddd
.cTTt
.TtTt
..dd.`, UP = `
.....cTt
....cTTT
....tTtT
.....ddd
....cTTd
...cTTt.
...cTTd.
...tTd..
...dd...
..cT....
..Td....
cT......
Td......`;
  const TOP = rows(BODY).slice(0, 14), LEGS = rows(BODY).slice(14);
  const tail = (g, a, dy) => { const f = swing(28, 45, a, dy), s = surface(), r = l => move(l, f).map(q => q.map(Math.round)); s.shape(move([[29, 47], [21, 50], [13, 49], [8, 43], [6, 36], [3, 30, 1], [9, 32], [15, 38], [21, 42], [29, 42]], f), 'W').edge('W', 'w', 0, 1, 'Ww').edge('W', 'w', -1, 0, 'Ww').edge('W', 'w', 0, 2, 'Ww').edge('w', 'g', 0, 1, 'Wwg').line(r([[10, 36], [14, 42]]), 'w', 'W').line(r([[16, 45], [22, 46]]), 'w', 'W'); g.over(s.rows(), 0, 0, DK); };
  /** upper arm of ball joints, barrel forearm, fist */
  const arm = (g, sh, a, b, far) => { const el = turn(sh, a, 5), wr = turn(el, a + b, 4), s = surface(); for (let i = 0; i <= 2; i++) { const x = Math.round(sh[0] + (el[0] - sh[0]) * i / 2), y = Math.round(sh[1] + (el[1] - sh[1]) * i / 2); s.put(far ? ['Tt', 'td'] : ['cT', 'Td'], x, y); }
    limb(s, [[el[0] - 1, el[1]], [wr[0] - 1, wr[1]]], far ? 'Tttd' : 'cTTt'); s.put(far ? ['.ddd', '.Ttt', 'tTtd', '.dd.'] : ['.ddd', 'cTTt', 'TtTt', '.dd.'], wr[0] - 1, wr[1] + 1); g.over(s.rows(), 0, 0, DK); };
  return { P, pose(q) {
    const g = surface(), dy = q.dy || 0; tail(g, q.tail || 0, dy);
    const leg = (far, [fx, lift, tilt]) => { const s = tilted(far ? FARBOOT : BOOT, 1, 10, tilt), x = (far ? 32 : 29) + fx, up = lift + s.rise(3), hip = [far ? 34 : 29, 45 + dy], an = [x + 2, 51 - up], kn = bend(hip, an, 9); limb(g, [hip, kn, an], far ? 'dttd' : 'tcTd'); g.put(far ? ['dddd', 'dTtd', 'dddd'] : ['dddd', 'dcTd', 'dddd'], kn[0], kn[1] - 1); g.over(s.rows, x, 52 - s.up - lift, DK); };
    if (q.walk) { arm(g, [39, 37 + dy], q.armF, 26, 1); leg(1, q.far); g.over(TOP, 27, 32 + dy, DK); leg(0, q.near); g.over(FARPAD, 36, 32 + dy, DK); arm(g, [25, 37 + dy], q.armN, 26, 0); }
    else { const s = surface().put(LEGS, 27, 46).put(TOP, 27, 32 + dy); g.over(s.rows(), 0, 0, DK); g.put(FARBOOT, 34, 52).over(BOOT, 28, 52, DK); if (q.fist) g.over(UP, 39 + (q.fist > 1 ? 0 : -1), 25 + dy + (q.fist > 1 ? 0 : 2), DK); else g.over(FAR, 38, 37 + dy, DK); g.over(FARPAD, 36, 32 + dy, DK).over(NEAR, 22, 37 + dy, DK); }
    g.over(PAD, 21, 32 + dy, DK).over({ blink: BLINK, smile: SOFT }[q.face] ?? FACE, 18 + (q.walk ? 1 : 0), 12 + dy + (q.nod || 0), HK); return g; } };
})();

// ------------------------------------------------------------------------------------------------ the moves
/** three breaths, and a blink in the last */
const idle = ch => Array.from({ length: 12 }, (_, i) => ch.pose({ dy: [0, 0, 1, 1][i % 4], tail: [0, 0.6, 1.2, 0.6][i % 4], hair: [0, 0, 0.5, 0.5][i % 4], face: i === 9 ? 'blink' : null }));
const walk = ch => Array.from({ length: 8 }, (_, i) => { const a = -Math.cos(TAU * i / 8) * 34; return ch.pose({ walk: 1, dy: BOB[i], near: SHORT[i], far: SHORT[(i + 4) % 8], armN: a, armF: -a, tail: Math.sin(TAU * (i - 1.5) / 8) * 1.6, hair: [0.6, 1, 0.8, 0.4][i % 4] }); });
/** played once; the last frame stays */
const GREET = {
  zean: [{ face: 'grin' }, { face: 'grin', fist: 1, dy: 1 }, { face: 'grin', fist: 2, tail: 1 }, { face: 'grin', fist: 2, tail: 1, nod: 1 }, { face: 'grin', fist: 2, tail: 0.5 }],
  foxina: [{ nod: 1 }, { wave: 1, face: 'wink', tail: 1 }, { wave: 2, face: 'wink', tail: 1.5 }, { wave: 1, face: 'wink', tail: 1 }, { wave: 2, face: 'wink', tail: 0.5 }, { wave: 1, face: 'wink' }],
  keenara: [{ face: 'smile', dy: 1 }, { face: 'smile', fist: 1, tail: 1 }, { face: 'smile', fist: 2, tail: 1.5 }, { face: 'smile', fist: 2, nod: 1, tail: 1 }, { face: 'smile', fist: 2 }],
};
export const TEAM = { zean: ZEAN, foxina: FOXINA, keenara: KEENARA };
export const moves = n => ({ idle: idle(TEAM[n]), walk: walk(TEAM[n]), greet: GREET[n].map(q => TEAM[n].pose(q)) });
/** letters to a bitmap in the game's colours, standing on the anchor */
const bitmap = (g, P) => { const b = L(); g.a.forEach((r, y) => r.forEach((c, x) => { if (c !== '.') b.px(AX + x - GX, AY + FLOOR + y - GY, snap(C(P[c]))); })); return b; };

/** shoe on the ground line at ankle x, lifted and tilted (columns slide up from the planted heel or toe, which keeps the pixels crisp).
 *  Returns the layer and where the leg meets it */
function shoeAt(m, pal, x, lift, tilt) {
  const src = Bmp.map(m.rows, pal), b = L(), ox = x - m.ax, top = FLOOR + (m.sole ? 1 : 0) - m.rows.length - lift, k = Math.abs(tilt) / (m.toe - m.heel);
  const rise = c => (tilt > 0 ? Math.max(0, Math.round((c - m.heel) * k)) : tilt < 0 ? Math.max(0, Math.round((m.toe - c) * k)) : 0);
  for (let c = 0; c < src.w; c++) for (let r = 0; r < src.h; r++) { const v = src.d[r * src.w + c]; if (v) b.px(AX + ox + c, AY + top + r - rise(c), v); }
  return { b, ank: [x, top - rise(m.ax)] };
}

// ------------------------------------------------------------------------------------------------ Flash: nod and walk, cut from his own sprite
const FP = { W: '#000000', w: '#919191', g: '#b6b6b6', '#': '#ffffff', d: '#000091', D: '#2424da', b: '#484848', S: '#000048', R: '#ff0000', k: '#910000' };
const FSHOE = [0, 1].map(far => ({ ax: 3, heel: 1, toe: 14, sole: 1, rows: [
  far ? '..wg###........' : '...bwww........',
  far ? '..wwwgg........' : '..bbbww........',
  'Wddkdd.........',
  'WdddRRkDD......',
  'WdddkRDDDDSSd..',
  'WdddkDDDDDDDSSd',
  'WWWWWWWWWWWWWWW'] }));
async function flash(loadImage) {
  // the same cut flash.js makes for flash.idle: source rect [17, 34, 37, 45], anchor (23, 25)
  const src = Bmp.from(await loadImage('img/flash-sprite.png')), id = L(); id.blit(src.crop(17, 34, 37, 45), AX - 23, AY - 25); id.snapMD(); id.despeckle(1);
  const part = fn => { const b = L(); b.each((x, y) => (id.get(x, y) && fn(x - AX, y - AY) ? id.get(x, y) : undefined)); return b; };
  const isHead = (x, y) => y <= -2 && x >= -12, isTail = (x, y) => x <= -7 && y >= -6 && y <= 12, isLeg = (x, y) => (y >= 13 && x >= -8) || (y >= 10 && x >= -5) || (y === 9 && x >= 1 && x <= 4);
  const headB = part(isHead), body = part((x, y) => !isHead(x, y));
  const nod = [[0, 1], [1, 2], [0, 1], [0, 0]].map(([dx, dy]) => body.clone().blit(headB, dx, dy));
  const upper = part((x, y) => !isLeg(x, y) && !isTail(x, y)), tailB = part(isTail);
  const walkF = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const o = L(), by = BOB[i], k = Math.sin(TAU * (i - 1.5) / 4);
    const leg = far => { const q = STEP[(i + far * 4) % 8], hip = [far ? -3 : 2, 9 + by], s = shoeAt(FSHOE[far], FP, hip[0] + q[0], q[1], q[2]);
      const l = L(); for (const dx of [0, 1]) l.line(AX + hip[0] + dx, AY + hip[1], AX + s.ank[0] + dx, AY + s.ank[1], dx && far ? FP.g : FP.b); o.blit(l); o.blit(s.b); };
    leg(1);
    const t = L(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = tailB.d[y * W + x]; if (c) t.px(x, y + by + Math.round(k * (AX - 7 - x) / 12), c); } o.blit(t);
    o.blit(upper, 0, by); leg(0); return o; });
  return { nod, walk: walkF };
}

// ------------------------------------------------------------------------------------------------ sheet
export async function build({ loadImage }) {
  const sh = new Sheet('team', 512); sh.marks = 20; sh.scale = 5; sh.maxW = 420; sh.bg = '#5f6f7e';
  const add = (name, frames, fps, loop = true) => sh.add(name, frames.map(b => [b, AX, AY]), { fps, loop });
  for (const n of Object.keys(TEAM)) { const m = moves(n), f = l => l.map(g => bitmap(g, TEAM[n].P)); add(n + '.idle', f(m.idle), 5); add(n + '.walk', f(m.walk), WALK_FPS); add(n + '.greet', f(m.greet), 8, false); }
  const f = await flash(loadImage); add('flash.nod', f.nod, 8, false); add('flash.walk', f.walk, WALK_FPS);
  return sh;
}
