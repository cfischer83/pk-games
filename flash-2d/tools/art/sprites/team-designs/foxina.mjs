import { G, sheet } from './grid.mjs';
export const P = { K: '#120818', H: '#7430b0', h: '#4c1a78', D: '#2a0c48', l: '#a868ec', p: '#ae80ec', q: '#7e50c0', P: '#fcb0c0', Q: '#d87894', W: '#ffffff', w: '#c4c0e4', b: '#2c90f0', B: '#1450a0', G: '#f4a860', g: '#c07030', y: '#ffd040', V: '#fff0f4', X: '#f070a0', x: '#a83868', Z: '#8a8098' };
const HK = { H: 'h', h: 'D', l: 'h', p: 'h', q: 'D', P: 'x', Q: 'x', V: 'Q', W: 'Z', w: 'Z', X: 'x' }, DK = { H: 'h', h: 'D', l: 'H', p: 'q', q: 'h', P: 'Q', Q: 'x', V: 'Q', W: 'w', w: 'Z', X: 'x', G: 'g' };
const rows = s => s.split('\n').filter(r => r.length), patch = (s, ...p) => { const r = (Array.isArray(s) ? s : rows(s)).slice(); for (const [y, x, t] of p) r[y] = r[y].slice(0, x) + [...t].map((c, i) => c === ' ' ? r[y][x + i] : c).join('') + r[y].slice(x + t.length); return r; };
// facing right as in the approved drawing: high swept hair with two points over the brow, gold-ringed ear, pink mask, slim snout
export const HEAD = `
...........HHHHHHH............
........HHHlHHHHHHHHH.........
......HHHlHHHHhHHHHllHH.......
.....HHllHHHHhHHHHllHHHHH.....
....HHlHHHHHhHHHHHlHHHHHHH....
...HHlHHHHHHHHHHHHHHHHHlHHHH..
...HlHHGHHHHHHHHHHHHHHHHllHHH.
..HHlHHGGHHHHHHHHHHHHHHHHHHHHH
..HlHHHGVGHHHHHHHHHHHHHHhhhhhH
.HHlHHyGVGGhHHHHHHHHHHhhhh...h
.HHHHHHyGGGhhhHHHHHHhhhhhh....
.HHHHHHhgGhpppphhhhhhhhHhhh...
.HHHHHHhhqppqqqpphhhhhqphhh...
.HHHHHHhqqpqPPPPqpphhqPq..hh..
.hHHHHHhKqpPPPPPPppppqPP...h..
.hHHHHHhKKKKKKKKPPppppPKKK....
.hhHHHHhqKKWWbbKKPppppKWbK....
..hHHHHhqppWWBKbPPppppWBbP....
..hhHHhqqppPWbbWPPpppPWWWP....
...hHHhqpPPPPPPPPPpppPPPPPP...
....hhPPPPPPPPPPPPPpppPPPP....
...PPPPPPPPPPPPPPPPPppKKPPP...
.....PPQPPPPPPPPPPPPPPKKKP....
...PPPQPPPPPPKPPPPPPPPPKP.....
.....PPQQPPPPPKKKKPPPKKP......
.......hhQQQPPPPPPKKKPP.......
..........hhQQQQQPPPPQ........
...............QQQQQ..........`;
const LOOK = patch(HEAD, [16, 8, 'KKKKKKKKK'], [17, 8, 'qpKWBbWP'], [18, 10, 'pPWBbWPP'], [15, 8, 'qqpPPPPPP'], [15, 23, 'PP'], [16, 22, 'KKKK'], [17, 22, 'WBbP']);
const FIRM = patch(HEAD, [14, 8, 'KKKKPPPPPP'], [15, 8, 'qKPKKKKPPP'], [16, 8, 'qKPWWWKKKP'], [17, 8, 'qqPWWBbWPP'], [18, 9, 'qpPWWbWPPP'], [15, 22, 'PKK'], [16, 21, 'pKWbP'], [23, 13, 'P'], [24, 13, 'PPPKKKKK'], [25, 13, 'PPKPPPPP']);
const WINK = patch(HEAD, [14, 8, 'q'], [15, 8, 'qqpPPPPPPP'], [16, 8, 'KqpPPPPPPP'], [17, 8, 'qKKPPPPKKP'], [18, 8, 'KqpKKKKPPP'], [22, 12, 'K'], [23, 12, 'KKPPPPPP'], [24, 13, 'KKWWWWKKK'], [25, 14, 'QKKKKPPP']);
const locks = (g, p, hi) => { const s = new G(g.w, g.h); s.shape(p, 'H').edge('H', 'h', 0, 1).edge('H', 'h', -1, 0); for (const l of hi || []) s.line(l[0], l[1] || 'h', 'H'); g.over(s.rows(), 0, 0, DK); return g; };
/** a bushy tail: purple, then pink from the ragged line on */
const tail = (g, p, tip, hi) => { const s = new G(g.w, g.h); s.shape(p, 'p'); s.shape(tip, 'P', { over: 'p' }); s.edge('p', 'q', 0, 1, 'pPqQ').edge('P', 'Q', 0, 1, 'pPqQ').edge('p', 'q', 0, 2, 'pPqQ').edge('P', 'Q', 0, 2, 'pPqQ'); for (const [l, c, o] of hi || []) s.line(l, c, o); g.over(s.rows(), 0, 0, DK); return g; };
const boot = (A, a, c, C, L = A) => rows(`
.cccccc.....
cccccccC....
CcccccCC....
.AAAAAa.....
.ALAAAAAa...
.ALAAALLAAa.
.AAAAAAAAAAa
.aaaaaaaaaa.`).map(r => r.replace(/A/g, '1').replace(/a/g, '2').replace(/L/g, '3').replace(/c/g, c).replace(/C/g, C).replace(/1/g, A).replace(/2/g, a).replace(/3/g, L));
const leg = (g, x, y, x2, y2, c = 'p', s = 'q') => g.line([[x, y], [x2, y2]], s).line([[x + 1, y], [x2 + 1, y2]], c).line([[x + 2, y], [x2 + 2, y2]], c);
const TORSO = `
....qpPPp....
...qpPPPPp...
...qpPPPPPp..
...qppPPPPp..
....qpPPPp...
....qpPPp....
....qppPpp...
...qpppPppp..
..qppppppppp.
..qqpppppppp.
...qqpp.ppp..`;
export const v = {};
{ // on guard, the way Flash stands; hand on hip, hair down to the hip
  const g = new G(); tail(g, [[28, 47], [20, 50], [12, 48], [7, 41], [4, 34], [3, 28, 1], [9, 31], [14, 37], [20, 41], [28, 42]], [[0, 24, 1], [16, 24, 1], [13, 38, 1], [10, 38, 1], [11, 42, 1], [7, 41, 1], [6, 46, 1], [0, 46, 1]], [[[[16, 45], [22, 46]], 'q', 'p']]);
  locks(g, [[17, 22], [28, 22], [27, 34], [25, 42], [24, 48, 1], [22, 43], [20, 46, 1], [18, 40], [16, 43, 1], [15, 34], [15, 26]], [[[[21, 30], [20, 40]]], [[[18, 26], [17, 34]], 'l']]);
  leg(g, 33, 44, 34, 50, 'q', 'h'); g.over(boot('H', 'h', 'P', 'Q', 'l'), 33, 50, DK); leg(g, 29, 45, 28, 50); g.over(boot('H', 'h', 'P', 'Q', 'l'), 26, 50, DK);
  g.over(TORSO, 25, 35, DK).over(`
..pp
.ppq
pp..
pp..
.pp.
..pp
..pp`, 24, 37, DK).over(`
p..
pp.
.p.
.pp
.pp`, 35, 37, DK); g.over(HEAD, 16, 10, HK); v.a = g; }
{ // the pose of the drawing: shoulder up in front of her jaw, hand on hip, hair over the other arm, tail round in front
  const g = new G();
  tail(g, [[31, 42], [22, 43], [14, 48], [14, 54], [24, 57], [38, 56.5], [50, 54], [60, 47, 1], [54, 47.5], [57, 41, 1], [49, 44], [40, 48], [32, 50], [27, 49], [32, 46]], [[47, 36, 1], [64, 36, 1], [64, 60, 1], [46, 60, 1], [49, 54, 1], [45, 51, 1], [49, 48, 1], [46, 44, 1]], [[[[17, 49], [23, 46]], 'l', 'p']]);
  leg(g, 34, 45, 35, 50, 'q', 'h'); g.over(boot('V', 'Q', 'V', 'Q'), 34, 50, DK); leg(g, 28, 45, 27, 50); g.over(boot('V', 'Q', 'V', 'Q'), 25, 50, DK);
  g.over(TORSO, 27, 35, DK).over(`
pp...
.ppp.
...pp
..pp.
.pp..
pp...`, 37, 37, DK);
  g.over(HEAD, 16, 10, HK);
  g.over(`
...ppppp....
..ppllppp...
.pplpppppp..
.pppppppppq.
pppppppppqq.
pppppppppqq.
pppppppppq..
.ppppppppq..
..pppppppq..
...ppppppp..
....pppppp..
.....ppppp..`, 23, 31, { ...DK, P: 'h', Q: 'h', K: 'K', p: 'h' });
  locks(g, [[17, 28], [22, 32], [25, 37], [30, 41], [31, 46], [28, 52, 1], [26, 46], [24, 49, 1], [21, 42], [18, 46, 1], [16, 36], [15, 30]], [[[[20, 34], [24, 42]]], [[[18, 32], [19, 40]], 'l']]);
  v.b = g; }
{ // arms folded, as in the line-up
  const g = new G(); tail(g, [[29, 44], [22, 41], [15, 42], [8, 45], [3, 50], [0, 56, 1], [6, 54], [5, 58, 1], [13, 56], [21, 54], [29, 49]], [[0, 38, 1], [11, 38, 1], [15, 44, 1], [11, 46, 1], [16, 49, 1], [12, 51, 1], [14, 58, 1], [0, 58, 1]], []);
  locks(g, [[17, 22], [28, 22], [27, 34], [25, 41], [22, 45, 1], [21, 41], [17, 46, 1], [17, 40], [13, 43, 1], [15, 34], [15, 26]], [[[[21, 30], [20, 40]]], [[[18, 26], [17, 36]], 'l']]);
  leg(g, 33, 44, 36, 50, 'q', 'h'); g.over(boot('X', 'x', 'V', 'Q', 'P'), 35, 50, DK); leg(g, 29, 45, 28, 50); g.over(boot('X', 'x', 'V', 'Q', 'P'), 26, 50, DK);
  g.over(TORSO, 25, 35, DK).over(`
..pppppppppp..
.pllllppppppp.
pppphhhhhhpppp
.pppppppppplq.
..pppphhhhhqq.
...qqqppPq....`, 24, 37, DK); g.over(FIRM, 16, 10, HK); v.c = g; }
{ // hair in the wind, a wink
  const g = new G(66, 60); tail(g, [[31, 46], [24, 49], [15, 50], [7, 46], [3, 40], [-1, 38, 1], [4, 37, 1], [2, 33, 1], [9, 36], [15, 41], [23, 42], [31, 41]], [[-2, 30, 1], [10, 30, 1], [14, 38, 1], [10, 41, 1], [13, 44, 1], [9, 46, 1], [8, 52, 1], [-2, 52, 1]], [[[[17, 47], [25, 46]], 'q', 'p']]);
  locks(g, [[21, 10], [28, 20], [27, 31], [20, 32], [13, 30], [6, 33, 1], [9, 28], [0, 28, 1], [8, 23], [3, 19, 1], [12, 18], [16, 13]], [[[[7, 27], [18, 26]]], [[[9, 21], [18, 20]], 'l'], [[[12, 30], [20, 29]]], [[[12, 24], [19, 23]], 'l']]);
  leg(g, 34, 44, 38, 50, 'q', 'h'); g.over(boot('G', 'g', 'V', 'Q', 'V'), 37, 50, DK); leg(g, 29, 45, 28, 50); g.over(boot('G', 'g', 'V', 'Q', 'V'), 26, 50, DK);
  g.over(TORSO, 25, 35, DK).over(`
..pp
.ppq
pp..
pp..
.pp.
..pp
..pp`, 24, 37, DK).over(`
pp...
.pppp
...pp
...pp
..pp.
.pp..`, 35, 37, DK); g.over(WINK, 16, 10, HK); v.d = g; }
{ // ready for a fight: low, fists up
  const g = new G(); tail(g, [[27, 46], [19, 45], [12, 40], [9, 32], [11, 24], [9, 18, 1], [4, 22], [0, 30], [1, 40], [7, 48], [16, 52], [27, 51]], [[0, 10, 1], [16, 10, 1], [16, 27, 1], [10, 29, 1], [8, 26, 1], [5, 30, 1], [0, 27, 1]], [[[[5, 40], [12, 47]], 'q', 'p']]);
  locks(g, [[17, 22], [28, 22], [27, 33], [21, 39], [16, 45, 1], [15, 39], [11, 42, 1], [12, 34], [14, 26]], [[[[21, 30], [17, 39]]], [[[18, 26], [15, 34]], 'l']]);
  leg(g, 34, 44, 39, 50, 'q', 'h'); g.over(boot('h', 'D', 'X', 'x', 'H'), 38, 50, DK); leg(g, 29, 45, 24, 50); g.over(boot('h', 'D', 'X', 'x', 'H'), 22, 50, DK);
  g.over(TORSO, 25, 35, DK).over(`
......lpp.
.....lpppp
pp...ppppq
.ppp.qppq.
..qpppqq..
....qq....`, 35, 35, DK).over(`
..ppp.....
.pppq.....
.ppq.lpp..
.pppplppp.
..qppppppq
.....qppq.`, 23, 37, DK); g.over(FIRM, 16, 10, HK); v.e = g; }
if (process.argv[1]?.endsWith('foxina.mjs')) sheet('foxina.png', Object.values(v), P, 5);
