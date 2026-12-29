import { G, sheet } from './grid.mjs';
export const P = { K: '#0a0c18', W: '#ffffff', w: '#c2cfec', g: '#8496c4', D: '#3a4672', T: '#22b8a4', t: '#12827c', d: '#0a4c52', c: '#90f4e0', R: '#f0305c', y: '#ffc830', o: '#b87818', G: '#1c9c88', e: '#5ce8cc' };
const HK = { W: 'g', w: 'g', g: 'D', T: 'd', t: 'd', c: 't', y: 'o' }, DK = { W: 'g', w: 'g', g: 'D', T: 'd', t: 'd', c: 't' };
const rows = s => s.split('\n').filter(r => r.length), patch = (s, ...p) => { const r = (Array.isArray(s) ? s : rows(s)).slice(); for (const [y, x, t] of p) r[y] = r[y].slice(0, x) + [...t].map((c, i) => c === ' ' ? r[y][x + i] : c).join('') + r[y].slice(x + t.length); return r; };
// facing right as in the approved drawing: big swept white hair, teal metal ear with four rings, a red stripe through each eye, ruffed muzzle
export const HEAD = `
..............WW................
.............WWW....WW..........
..........W.WWWWWWWWWW..........
.........WWWWWWWWWWWWWWWW.......
........WWWWWWwWWWWWWwWWWWWW....
.T.....WWWWWWwWWWWWwWWWwWWWWWW..
.TTT...WWWWWwWWWWWwWWWWWwWWWWWWW
yTTTTT.WWWWWwWWWWWwWWWWWWWWWww..
.TTcTTtWWWWWwWWWWWWWWWWWWWWWWW..
.yTWcTtWWWWWWWWWWWWWWWWWWWWWWWWW
..TTWTTtWWWWWWWWWWWWWWWWWWWWWww.
..yTTTTtwWWWWWWWWWWWWWWWWWWWWW..
...TTTTtwWWWWWWWWWWWWWWWWWWWWWWW.
...yTTTtwwWWWWwWWWWWWWwWWWwWWWWW.
....tTTtgwwwWwwwwWWWwwwwWwwwwWWW.
....tTTtWggwwWgwwwwwWggwwwgww.WW.
.....TTtKWWgRWWggwgWWWWRgwwgw..W.
......tWKKKKRKKKKWWKKKKRKgww.....
......WWWKKWRTcKTgWgcKTRWggw.....
......WWWWWWRTKKTgWgTKTRWW.w.....
......WWWWWWRTKKTgWgTKTRWWW......
......WWWWWWRgeegWWWgegRWWWW.....
....WWWWWWWWRWWWWWWWWWWRWWW......
...WWWwWWWWWRWWWWWWKKWWWgwWWW....
.....WWgwwwWWWWWWWgKWWwwWWW......
...WWWwwWWWwwwWWWwWgWWWWWW.......
.....ww.wwWWWWKKKKWWWWWw.........
.........wwwWWWWWWWWWww..........
.............wwwwwww.............`;
const HARD = patch(HEAD, [16, 8, 'KKWWRKWggw'], [17, 8, 'WWKKRKKKKWKKKKKR'], [18, 8, 'WWWWRTcKKKKKcKTR'], [26, 12, 'WWKKKKWW'], [27, 12, 'wKWWWWWW']);
const SOFT = patch(HEAD, [25, 11, 'KKWWWWWgW'], [26, 12, 'KKWWWKWW'], [27, 13, 'wKKKWWWW']);
const CALM = patch(HEAD, [17, 8, 'KKWWRWWWWWWWWWWR'], [18, 8, 'WWKKRKKKKWWKKKKR'], [19, 8, 'WWWWRTcKTgWgcKTR'], [26, 14, 'WWKKK']);
const TORSO = `
....cTTTTt...
...wWWWWWw...
...gWWWWWWw..
...gwWWWWWw..
....gwWWWw...
....gwWWw....
...tTTTTTT...
..tTTcTTTTt..
..tTTTTTTTT..
..tTTTtTTTt..
..dttt.dttt..`;
const boot = far => rows(`
.WWWWWw.....
.WWWWWw.....
.TTTTTt.....
.WWWWWw.....
.WWWwTTTt...
.WWWTcTTTTt.
.wwwTTTTTTTt
.tttttttttt.`).map(r => far ? r.replace(/W/g, 'w').replace(/T/g, 't').replace(/c/g, 'T') : r);
const leg = (g, x, y, x2, y2, c = 'W', s = 'g') => g.line([[x, y], [x2, y2]], s).line([[x + 1, y], [x2 + 1, y2]], c).line([[x + 2, y], [x2 + 2, y2]], c);
const tail = (g, p, hi) => { const s = new G(g.w, g.h); s.shape(p, 'W').edge('W', 'w', 0, 1, 'Ww').edge('W', 'w', -1, 0, 'Ww').edge('W', 'w', 0, 2, 'Ww').edge('w', 'g', 0, 1, 'Wwg'); for (const [l, c = 'w'] of hi || []) s.line(l, c, 'W'); g.over(s.rows(), 0, 0, DK); return g; };
export const v = {};
{ // on guard, the way Flash stands: the claw at her hip
  const g = new G(66, 60); tail(g, [[30, 46], [22, 50], [13, 48], [7, 41], [5, 33], [3, 27, 1], [9, 28], [15, 34], [21, 40], [30, 41]], [[[[9, 32], [13, 39]]], [[[14, 43], [21, 46]]]]);
  leg(g, 34, 45, 35, 50, 'w', 'g'); g.over(boot(1), 34, 50, DK); leg(g, 30, 45, 29, 50); g.over(boot(), 27, 50, DK);
  g.over(TORSO, 26, 35, DK).over(`
...TTt.
..TcTt.
.TTTt..
.TTt...
.TcTTt.
..TTTTt
..tTTcT
...tTTT
....t.T`, 22, 37, DK).over(`
W...
WW..
.WW.
.cTT
.WWW
.WWw`, 36, 37, DK); g.over(HEAD, 15, 8, HK); v.a = g; }
{ // the pose of the drawing: claw arm across to the front, fist with the red stone, tail up and over
  const g = new G(66, 60); tail(g, [[30, 44], [26, 50], [20, 50], [18, 44], [18, 37], [15, 33], [12, 37], [11, 44], [7, 51, 1], [6, 47, 1], [4, 49, 1], [3, 39], [6, 30], [13, 26], [20, 28], [24, 34], [25, 41], [29, 41]], [[[[8, 33], [7, 40]]], [[[13, 30], [11, 34]]], [[[21, 34], [22, 42]]]]);
  leg(g, 35, 45, 37, 50, 'w', 'g'); g.over(boot(1), 36, 50, DK); leg(g, 30, 45, 29, 50); g.over(boot(), 27, 50, DK);
  g.over(TORSO, 27, 35, DK).over(`
..TT.TT.TT......
.TcTTcTTcTT.....
tTTTTTTTTTTTTT..
tTcdTTcccccTTTTc
tTTTTTTTTT...tTT
tTTTTTtt......tt
.tTTTTcTTTT.....
..ttTTTTTTTTc...
....tttttt......`, 34, 35, DK).over(`
.cTTTt..
TTcTTTt.
.WWRwww.
.WWWWWWw
WWgWgWWw
WWgWgWwg
.wwwwwg.`, 26, 37, DK); g.over(HEAD, 15, 8, HK); v.b = g; }
{ // side-on with a hand on her hip and the tail round in front, as in the line-up
  const g = new G(66, 60); leg(g, 27, 45, 24, 50, 'w', 'g'); g.over(boot(1), 21, 50, DK); leg(g, 32, 45, 33, 50); g.over(boot(), 31, 50, DK);
  g.over(TORSO, 27, 35, DK).over(`
.gg.
.TT.
.gg.
.TT.`, 32, 36, {}).over(`
..WWw
.WWw.
WWw..
cTTt.
.TTTt
..tTT`, 23, 37, DK).over(`
Ww...
.WWw.
..cTt
.TTTt
TTcTt
TTTt.
.tt..`, 36, 37, DK);
  tail(g, [[27, 44], [23, 46], [24, 50], [32, 52], [42, 52], [51, 54], [56, 58, 1], [55.5, 53.5], [61, 54, 1], [56, 47.5], [47, 44], [38, 45], [31, 47], [29, 45]], [[[[40, 48], [50, 50]]], [[[29, 49], [36, 50]]]]);
  g.over(CALM, 15, 8, HK); v.c = g; }
{ // claw up and open, ready to strike
  const g = new G(68, 60); tail(g, [[29, 46], [20, 49], [11, 46], [5, 39], [0, 38, 1], [4, 35.5, 1], [1, 31, 1], [9, 32], [16, 37], [22, 41], [30, 41]], [[[[9, 37], [15, 42]]]]);
  leg(g, 35, 44, 39, 50, 'w', 'g'); g.over(boot(1), 38, 50, DK); leg(g, 30, 45, 26, 50); g.over(boot(), 24, 50, DK);
  g.over(TORSO, 27, 35, DK).over(`
..WWw..
.WWw...
.Ww....
.cTTt..
..WWWW.
..WWWWw
...www.`, 22, 37, DK);
  g.over(HARD, 15, 8, HK).over(`
.....T....T..
....TT...TT.T
....Tc..TTt.T
....tTT.TT.TT
.....TTTTcTTt
......TcTTTt.
......TTTTt..
.....WTTTt...
....WWwtt....
...WWw.......
.WWWw........
WWWw.........`, 38, 26, DK); v.d = g; }
{ // at ease: claw resting on her shoulder side, a smile
  const g = new G(66, 60); tail(g, [[30, 47], [21, 50], [12, 46], [9, 38], [11, 29], [8, 23], [3, 22, 1], [7, 20, 1], [4, 16.5, 1], [12, 17], [18, 23], [19, 32], [20, 38], [30, 41]], [[[[14, 26], [14, 34]]], [[[13, 40], [19, 45]]]]);
  leg(g, 34, 45, 36, 50, 'w', 'g'); g.over(boot(1), 35, 50, DK); leg(g, 30, 45, 28, 50); g.over(boot(), 26, 50, DK);
  g.over(TORSO, 26, 35, DK).over(`
..WWw
.WWw.
WWw..
.cTt.
..WWW
..WWw`, 23, 37, DK).over(`
Ww......
WWw.....
.WWTTt..
..TcTTt.
..TTTTTt
..tTTcTT
...tTTTT
....tT.T
.....T.T`, 36, 37, DK); g.over(SOFT, 15, 8, HK); v.e = g; }
if (process.argv[1]?.endsWith('keenara.mjs')) sheet('keenara.png', Object.values(v), P, 5);
