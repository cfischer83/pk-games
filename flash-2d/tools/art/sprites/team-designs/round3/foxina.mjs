import { G } from './grid.mjs';
export const P = { K: '#120818', H: '#7430b0', h: '#4c1a78', D: '#2a0c48', l: '#a868ec', p: '#ae80ec', q: '#7e50c0', P: '#fcb0c0', Q: '#d87894', W: '#ffffff', w: '#c4c0e4', b: '#2c90f0', B: '#1450a0', G: '#f4a860', g: '#c07030', y: '#ffd040', E: '#2c5ce0', e: '#2044ac', F: '#8cb4ff', J: '#0e2060' };
const HK = { H: 'h', h: 'D', l: 'h', p: 'q', q: 'h', P: 'h', Q: 'h' }, DK = { H: 'h', h: 'D', l: 'h', p: 'q', q: 'h', P: 'Q', Q: 'h', E: 'e', F: 'e' };
const rows = s => s.split('\n').filter(r => r.length), patch = (s, ...p) => { const r = (Array.isArray(s) ? s : rows(s)).slice(); for (const [y, x, t] of p) r[y] = r[y].slice(0, x) + [...t].map((c, i) => c === ' ' ? r[y][x + i] : c).join('') + r[y].slice(x + t.length); return r; };
export const HEAD = `
...........HHHHH............
.....HHHH.HHHlHHHh.HHH......
...HHHHHHhHHlHHHHhHHllHH....
..HHllHHHhHlHHHHhHHlHHHHh...
.HHlHHHHHhHHHHHHhHlHHHHhHHH.
.HlHHGHHHhHHHHHhHHHHHHhHHllH
HHlHGGhHHHhHHHHhHHHHHhHHlHHH
HHHyGWGhHHHHHHHHHHHHhHHHhhHH
HHHHGGGphhHHHHHHHHHHHHh...hH
HHHHHgGpppphHHHHHhhhHHHh...h
HHHHhqppqqpphHHhp...hhHH....
HHHHhqpPPPPpphppPP....hH....
HHHHhqpPPPPPpppPPP.....h....
HHHHhKKKKKKKPppKKKK.........
HHHHhqpKWbbKPppWbbK.........
HHHHhqppWWBWppPWBWP.........
.HHHhqPppPPPPpPPPPP.........
.HHhPPPPPPPPPPPPKKP.........
.HHhhPPQPPKPPPPPKP..........
.hHHhh.QQPPKKKPPP...........
.hHHHhh..QQQQQ..............`;
const WINK = patch(HEAD, [13, 5, 'qppPPPPP'], [14, 5, 'KqPPPPKP'], [15, 5, 'qKKKKKpp']);
const FIRM = patch(HEAD, [12, 6, 'KKKKPP'], [13, 5, 'qqPKKKKP'], [14, 6, 'KPWWbbP'], [18, 10, 'PPPP'], [19, 10, 'KKKK']);
// neck, chest, waist, slim hips and legs: 26 rows from the chin to the boots
const BODY = `
....qpp.....
....qpp.....
....qpp.....
....qppp....
..pppPPppp..
.ppppPPPppp.
.qpppPPPppp.
..qppPPPPpq.
...qpPPPPq..
....qPPPp...
....qPPPp...
...qppPPpp..
...qppPPppp.
..qppppPppp.
..qppppppppq
..qppppqpppq
..qpppq.qppq
...qppq.qppq
...qppq..qpq
...qppq..qpq
....qpq..qpq
....qpq..qpq
....qpq..qpq`;
const BOOT = `
.EEFEE...
eEEEEEe..
.eeeee...
.EFEEEe..
.EFEEEEe.
.EEEEEEEe
.eeeeeeee`, FARBOOT = `
.eeEee...
eeeeeee..
.JJJJJ...
.eEeeeJ..
.eEeeeeJ.
.eeeeeeeJ
.JJJJJJJJ`;
const tail = (g, p, tip, hi) => { const s = new G(g.w, g.h); s.shape(p, 'p').edge('p', 'q', 0, 1, 'pq').edge('p', 'q', -1, 0, 'pq').edge('p', 'q', 0, 2, 'pq').shape(tip, 'P', { over: 'p' }).shape(tip, 'Q', { over: 'q' }); for (const [l, c = 'q'] of hi || []) s.line(l, c, 'p'); g.over(s.rows(), 0, 0, DK); return g; };
const locks = (g, p, hi) => { const s = new G(g.w, g.h); s.shape(p, 'H').edge('H', 'h', 0, 1, 'Hh').edge('H', 'h', 1, 0, 'Hh'); for (const [l, c = 'h'] of hi || []) s.line(l, c, 'H'); g.over(s.rows(), 0, 0, DK); return g; };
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
..qp.`, FOLD = `
..pppppppp...
.pplpppppppp.
.ppqqqqqqqppp
..ppppppplpq.
...ppqqqqqq..`;
const T = { up: g => tail(g, [[32, 46], [24, 50], [16, 49], [11, 44], [8, 37], [5, 31, 1], [11, 33], [16, 38], [23, 42], [32, 42]], [[0, 24, 1], [19, 24, 1], [17, 38, 1], [14, 39, 1], [15, 43, 1], [12, 42, 1], [10, 47, 1], [0, 47, 1]], [[[[20, 45], [26, 46]]]]),
  low: g => tail(g, [[32, 45], [24, 44], [16, 44], [9, 46], [4, 50], [0, 55, 1], [6, 54], [4, 58, 1], [12, 57], [20, 55], [27, 52], [33, 49]], [[-4, 40, 1], [11, 40, 1], [14, 46, 1], [11, 49, 1], [15, 52, 1], [12, 54, 1], [14, 60, 1], [-4, 60, 1]], [[[[17, 50], [24, 48]]]]) };
// the long hair behind her: two points at the back
const back = g => locks(g, [[20, 22], [27, 22], [28, 32], [27, 39], [24, 46, 1], [23, 40], [19, 45, 1], [19, 38], [15, 42, 1], [18, 32]], [[[[24, 31], [23, 40]]], [[[21, 27], [21, 35]], 'l']]);
export const v = {};
const make = (head, arms, t = 'up') => { const g = new G(66, 60); T[t](g); back(g); g.over(BODY, 26, 29, DK); g.put(FARBOOT, 35, 51).over(BOOT, 28, 51, DK); arms(g); g.over(head, 20, 9, HK); return g; };
const mir = s => rows(s).map(r => [...r].reverse().join(''));
v.a = make(HEAD, g => g.over(DOWN, 36, 33, DK).over(HIP, 23, 32, DK));
v.b = make(WINK, g => g.over(mir(HIP), 35, 33, DK).over(HIP, 23, 32, DK));
v.c = make(FIRM, g => g.over(FOLD, 25, 35, DK), 'low');
