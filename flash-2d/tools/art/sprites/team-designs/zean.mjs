import { G, sheet } from './grid.mjs';
export const P = { K: '#0c0a14', n: '#26284a', L: '#6f86e0', O: '#e08a54', o: '#c4683a', d: '#8e4022', D: '#52200f', m: '#a04226', W: '#ffffff', w: '#b6c0da', g: '#7c86a8', B: '#2c44c4', b: '#141c78', c: '#7090f0', R: '#f01c1c', r: '#8c0c10', C: '#f4cca0' };
const HK = { O: 'D', o: 'D', d: 'D', m: 'D', W: 'g', w: 'g' };      // round the head: a firm dark line
const DK = { O: 'd', o: 'd', d: 'D', m: 'D', W: 'g', w: 'g', B: 'b', c: 'b' };
const rows = s => s.split('\n').filter(r => r.length), patch = (s, ...p) => { const r = (Array.isArray(s) ? s : rows(s)).slice(); for (const [y, x, t] of p) r[y] = r[y].slice(0, x) + [...t].map((c, i) => c === ' ' ? r[y][x + i] : c).join('') + r[y].slice(x + t.length); return r; };
// facing right as in the approved drawing: brush mohawk, ear laid back, patch round the eyes, wide muzzle, cheek tuft
export const HEAD = `
............n.nK.nKn.n........
.........n.KKKKKKKKKKKn.n.....
.......n.KKKKLKKKLKKKKKKK.....
.o......KKKKKKLKKLKKLKKLKKn...
.oo...nKKKKKKKLKKLKLKKLKKKK...
.odo.nKKKKKKKKKKKKKKLKKKKKLKn.
.odmoKKKKKKKKKKKKKKKKKKKLLKKK.
.oodmoKKKKKKKKKKKKKKKKKKKKKKKn
..odmmoKoOOOOOoKKKKKKKKKKKLLK.
..oodmooOOOOOOOOoKKKKKKKKKKKKn
...oodooOOommmoOOKKKKKKKLLKK..
...KooooOommmmmmoOKKKKKKKKKKn.
..KKKdoOmmmmmmmmmoOKKKKKKLKK..
..KKKdoOmKKmmmmmmoOoKKKKKKK...
..KKKdoOmWKKKmmmmoOoomKKKn....
..KKKdoOmWWWKKKmmoOomKKK......
...KKddomWWWWWKKmoOomWKK......
...KKddomWWWKKWWmoOomWWm......
....KdddmmWWKKWWmoOomWKm......
..m..mmmmmWWWWWmmoOoomWm......
...mmmmmmmmmmmmmmmoOoooKK.....
.mmmmmmmmmmmmmmmmmmoOooKKK....
...DmmmmmmmmmmmmKmmmmmmmKm....
.....DDmmmmmmmmmmKKKmmmmmm....
.......DDDmmmmmmmmmmmmmmD.....
..........DDDDDDmmmmDDD.......
...............DDDDD..........`;
// more towards us, as in the line-up: taller brush, ear up, both eyes open to us
const FRONT = `
..............n.n.n.nn........
..........n.nKKnKKnKKKn.n.....
...o.......nKKLKKKLKKLKKnn....
...oo....nKKKKLKKLKKLKKLKKn...
...odo..KKKKKKKLKKLKLKKLKKKn..
...odmoKKKKKKKKLKKLKKLKKLKKKn.
...odmmoKKKKKKKKKKKKKKLKKKLKK.
...oodmmoKKKKKKKKKKKKKKKKLKKKn
....oodmoooKKKKKKKKKKKKKKKKLKn
..KKooodoOOooKKKKKKKKKKKKKKKn.
.KKKooooOOOOOooKKKKKKKKKKKKK..
.KKKdooOOmmmmOOooKKKKKKKKKKn..
.KKKdooOmmmmmmmOOoKKKKKKKKK...
.KKKdoOmmmmmmmmmOOoKKKKKKK....
..KKdoOmKKmmmmmmmOOooKmmo.....
..KKdoOmWKKKmmmmmOOommKKo.....
...KdoOmWWWWKKmmmOOomKKWm.....
...KddomWWWWWWKmmmOomWWWm.....
....ddomWWWKKWWmmmOomWKKm.....
..m.dddmmWWKKWWmmmOomWKKm.....
...mmmmmmWWWWWmmmmOoomWWmm.m..
.mmmmmmmmmmmmmmmmmoOKKmmmmm...
...mmmmmmmmmmmmmmmmmKmmmmmmm..
....DmmmmmmmmmmmmmKmmmKmmmD...
......DDmmmmmmmmmmmKKKmmDD....
.........DDDmmmmmmmmmDDD......
.............DDDDDDDD.........`;
const COOL = patch(HEAD, [13, 8, 'mmmmmmm'], [14, 8, 'KKKKKKmm'], [15, 8, 'mKKKKKKK'], [16, 8, 'mWWWKKWm'], [17, 8, 'mWWWKKWm'], [18, 8, 'mmWWWWmm'], [19, 8, 'mmmmmmmm'], [15, 21, 'KKK'], [16, 21, 'WKm'], [17, 21, 'WWm'], [18, 21, 'mmm'], [22, 15, 'mmmmm'], [23, 15, 'mKKKKm'], [24, 15, 'Kmmmm']);
const GRIN = patch(HEAD, [21, 13, 'Kmmmmm'], [22, 13, 'KWWWWWWKmm'], [23, 14, 'KWWWWKKmm'], [24, 15, 'KKKKmmm']);
const SHOE = `
...bBBBBB.......
..bBBccBBB......
.bBBRBBBccBBb...
.bBRRRBBBBcBBBb.
.bBRRRRBBBBBBBBb
.bbbbbbbbbbbbbbb`, FAR = `
...bbbbb.......
..bbBBBBbb.....
.bbrBBBBBBbb...
.bbrrBBBBBBBbb.
.bbrrrBBBBBBBBb
.bbbbbbbbbbbbbb`, CUFF = `
.WWWWW.
WWWWWWw
wWWWWwg`, TOE = `
......bBBBb
....bBBcBBb
..bBBccBRBb
.bBBBBBRRb.
bBBBBBRRBb.
bbbbbbbbb..`;
const fur = g => g.edge('o', 'd', 0, 1).edge('o', 'd', -1, 0).edge('o', 'd', 0, 2, 'odD');
const T = {
  up: g => fur(g.shape([[26, 53], [16, 50], [10, 41], [11, 29], [9, 20], [3, 18, 1], [6, 16.5, 1], [0, 13, 1], [6, 9], [14, 7], [21, 10], [24, 18], [23, 30], [22, 38], [28, 47]], 'o')).line([[16, 13], [18, 19], [17, 26]], 'd', 'o').line([[13, 31], [13, 38], [16, 44]], 'd', 'o').line([[9, 11], [15, 9], [19, 11]], 'O', 'o').line([[20, 36], [22, 42], [25, 46]], 'O', 'o'),
  over: g => fur(g.shape([[28, 53], [19, 51], [14, 43], [14, 33], [13, 29], [10, 34], [9, 42], [6, 47, 1], [5.5, 41, 1], [2, 45, 1], [2, 34], [5, 22], [13, 14], [21, 14], [24, 24], [23, 36], [29, 48]], 'o')).line([[6, 28], [10, 21], [16, 18]], 'O', 'o').line([[18, 24], [18, 34], [20, 42]], 'd', 'o').line([[5, 35], [7, 30]], 'd', 'o'),
  curl: g => fur(g.shape([[27, 54], [16, 52], [9, 44], [8, 34], [10, 26], [7, 24], [3, 27], [5, 30, 1], [0, 29.5, 1], [-1, 21], [4, 14], [12, 12], [19, 17], [20, 27], [18, 36], [21, 42], [29, 47]], 'o')).line([[3, 19], [8, 16], [13, 17]], 'O', 'o').line([[14, 24], [13, 33], [14, 41]], 'd', 'o').line([[16, 40], [20, 46]], 'O', 'o'),
  back: g => fur(g.shape([[31, 47], [23, 44], [15, 42], [8, 36], [4, 28], [1, 30, 1], [1, 25, 1], [-1, 22, 1], [4, 18], [10, 20], [14, 28], [20, 34], [27, 37], [33, 41]], 'o')).line([[5, 22], [9, 27], [14, 33]], 'O', 'o').line([[10, 33], [17, 38]], 'd', 'o') };
const leg = (g, x, y, x2, c = 'o', s = 'd') => g.line([[x, y], [x2, 50]], s).line([[x + 1, y], [x2 + 1, 50]], c).line([[x + 2, y], [x2 + 2, 50]], c);
export const v = {};
{ // on guard, the way Flash stands
  const g = new G(); T.up(g); leg(g, 33, 43, 34, 'd', 'D'); g.over(FAR, 30, 52, DK).over(CUFF, 32, 49, DK); leg(g, 28, 43, 28); g.over(SHOE, 23, 52, DK).over(CUFF, 26, 49, DK);
  g.over(`
.....doOOo....
....doOOOOoo..
...ddoOOOOooo.
...ddoOOOOdoo.
...dddoOOodoo.
....dddoood...
....dddoodd...
.....ddddd....`, 25, 36, DK).over(`
..oo.
.ooo.
ooo..
oooo.
.ooWW
..WWWW
..WWWw
...ww.`, 24, 37, DK).over(`
.WWW
WWWWw
WWWww
.ww..`, 35, 41, DK);
  g.over(HEAD, 17, 10, HK); v.a = g; }
{ // the pose of the drawing: pointing at the ground, one leg crossed behind
  const g = new G(); T.up(g); g.line([[29, 43], [25, 49]], 'D').line([[30, 43], [26, 49]], 'd').line([[31, 43], [27, 49]], 'd'); g.over(FAR, 17, 52, DK).over(CUFF, 21, 49, DK); leg(g, 31, 43, 32); g.over(SHOE, 28, 52, DK).over(CUFF, 30, 49, DK);
  g.over(`
.....doOOoo...
...oodOOOOoo..
..oooodOOOOoo.
..ooooodOOOoo.
..oooooooOOo..
...ooooooooo..
....ooooood...
......ddddo...
......dddoo...`, 25, 36, DK).over(`
...wWWWWw...
..gWWWWWWwWW
..WWWWWWWWWW
.WWgWWgWWww.
.WWgWWgWWW..
.WWgWWgWWWw.
.wwgwwggWWW.
.........wWW
..........WW`, 28, 39, DK);
  g.over(HEAD, 17, 10, HK); v.b = g; }
{ // hands on hips, as in the line-up
  const g = new G(); T.over(g); leg(g, 33, 43, 36, 'd', 'D'); g.over(FAR, 33, 52, DK).over(CUFF, 34, 49, DK); leg(g, 29, 43, 27); g.over(SHOE, 20, 52, DK).over(CUFF, 25, 49, DK);
  g.over(`
....ddoOOOood....
..ooodoOOOOdooo..
.ooo.doOCCOo.doo.
ooo..doCCCCo..doo
ooo..doCCCCo..doo
.ooo.doCCCCo.doo.
..oWWdoOCCOoWWo..
..WWWWdoOOdWWWW..
..wWWwddooddWWw..
...ww.dddddd.w...`, 23, 36, DK);
  g.over(FRONT, 17, 10, HK); v.c = g; }
{ // arms folded, not impressed
  const g = new G(); T.curl(g); leg(g, 33, 43, 36, 'd', 'D'); g.over(FAR, 32, 52, DK).over(CUFF, 34, 49, DK); leg(g, 29, 43, 28); g.over(SHOE, 21, 52, DK).over(CUFF, 25, 49, DK);
  g.over(`
....doOOOood..
...ooOOOOOooo.
..oooOOOOOooo.
..ooodOOOOdoo.
...ooooOOooo..
....dddooodd..
....ddoOOOod..
....dddooodd..`, 25, 36, DK).over(`
..ooooooooood..
.oOOOOOOoooWWW.
ooodddddddWWWWW
.WWWoooooodwWw.
WWWWWOOOOOood..
.wWWwdddddd....
......dddd.....`, 25, 38, DK);
  g.over(COOL, 17, 10, HK); v.d = g; }
{ // about to take off: arms out, gliding skin spread
  const g = new G(66, 60); T.back(g); g.line([[35, 43], [39, 49]], 'd').line([[36, 43], [40, 49]], 'd'); g.over(FAR, 36, 52, DK).over(CUFF, 37, 49, DK); g.line([[29, 43], [26, 48]], 'd').line([[30, 43], [27, 49]], 'o').line([[31, 43], [28, 50]], 'o'); g.over(TOE, 19, 52, DK).over(CUFF, 24, 49, DK);
  const s = new G(66, 60); s.shape([[31, 39, 1], [22, 40], [13, 38, 1], [17, 44], [24, 46], [30, 50, 1]], 'O').shape([[34, 39, 1], [44, 39], [53, 36, 1], [49, 43], [42, 46], [36, 50, 1]], 'O').edge('O', 'o', 0, 1, 'Oo').edge('O', 'o', 0, 2, 'Oo').edge('o', 'd', 0, 1, 'Ood').line([[31, 38], [22, 39], [14, 37]], 'o').line([[31, 39], [22, 40], [14, 38]], 'o').line([[34, 38], [44, 38], [52, 35]], 'o').line([[34, 39], [44, 39], [52, 36]], 'o').line([[20, 42], [28, 44]], 'o', 'O').line([[46, 42], [38, 45]], 'o', 'O');
  g.over(s.rows(), 0, -2, DK); g.over(`
.WWW.
WWWWW
WWWWw
.www.`, 9, 34, DK).over(`
.WWWW
WWWWW
wWWWw
.www.`, 51, 31, DK).over(`
.doOOOod.
doOOOOOod
doOCCCOod
doOCCCOod
doOCCCOod
ddoCCCood
.ddoOoodd
..ddoodd.
..ddodd..`, 28, 36, DK);
  g.over(GRIN, 18, 10, HK); v.e = g; }
if (process.argv[1]?.endsWith('zean.mjs')) sheet('zean.png', Object.values(v), P, 5);
