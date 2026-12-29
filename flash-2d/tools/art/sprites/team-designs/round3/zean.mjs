import { G } from './grid.mjs';
export const P = { K: '#0c0a14', n: '#26284a', L: '#6f86e0', O: '#e08a54', o: '#c4683a', d: '#8e4022', D: '#52200f', m: '#a04226', W: '#ffffff', w: '#b6c0da', g: '#7c86a8', B: '#2c44c4', b: '#141c78', c: '#7090f0', R: '#f01c1c', r: '#8c0c10', C: '#f4cca0' };
const HK = { O: 'D', o: 'D', d: 'D', m: 'D', W: 'g', w: 'g' }, DK = { O: 'd', o: 'd', d: 'D', m: 'D', W: 'g', w: 'g', B: 'b', c: 'b' };
const rows = s => s.split('\n').filter(r => r.length), patch = (s, ...p) => { const r = (Array.isArray(s) ? s : rows(s)).slice(); for (const [y, x, t] of p) r[y] = r[y].slice(0, x) + [...t].map((c, i) => c === ' ' ? r[y][x + i] : c).join('') + r[y].slice(x + t.length); return r; };
export const HEAD = `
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
.mmmmmmmmmmmmmmoKKK....
...DmmmmmmmmKmmmmmK....
....DDmmmmmmmKKKmm.....
......DDDmmmmmmmD......
.........DDDDDD........`;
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
const leg = (g, x, y, x2, c = 'o', s = 'd') => g.line([[x, y], [x2, 50]], s).line([[x + 1, y], [x2 + 1, 50]], c).line([[x + 2, y], [x2 + 2, 50]], c);
const T = {
  up: g => fur(g.shape([[28, 52], [20, 50], [15, 44], [15, 36], [14, 30], [9, 29.5, 1], [11, 28, 1], [7, 25.5, 1], [12, 22.5], [18, 21.5], [23, 25], [24, 32], [23, 39], [28, 46]], 'o')).line([[14, 24], [18, 23]], 'O', 'o').line([[18, 27], [19, 32]], 'd', 'o').line([[18, 37], [18, 42], [20, 45]], 'd', 'o').line([[22, 38], [24, 43]], 'O', 'o'),
  slim: g => fur(g.shape([[28, 52], [19, 51], [12, 46], [10, 39], [11, 33], [8, 32, 1], [10, 30.5, 1], [7, 28, 1], [12, 26], [17, 28], [19, 34], [20, 40], [28, 46]], 'o')).line([[13, 29], [15, 31]], 'O', 'o').line([[14, 36], [14, 41], [17, 45]], 'd', 'o'),
  curl: g => fur(g.shape([[28, 52], [19, 51], [14, 45], [14, 37], [14, 31], [11, 31], [10, 34, 1], [7, 33.5, 1], [7, 27], [12, 23], [19, 24], [23, 30], [22, 39], [28, 46]], 'o')).line([[10, 27], [14, 25], [17, 26]], 'O', 'o').line([[18, 31], [18, 40], [20, 45]], 'd', 'o') };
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
export const v = {};
const make = (tail, head, { hx = 20, stance = 0 } = {}) => { const g = new G(); T[tail](g); leg(g, 33, 44, 34 + stance, 'd', 'D'); g.over(FAR, 31 + stance, 52, DK).over(CUFF, 33 + stance, 49, DK); leg(g, 28, 44, 28 - stance); g.over(SHOE, 24 - stance, 52, DK).over(CUFF, 27 - stance, 49, DK);
  g.over(TORSO, 25, 37, DK).over(NEAR, 23, 38, DK).over(FARARM, 35, 38, DK); g.over(head, hx, 16, HK); return g; };
v.a = make('up', HEAD); v.b = make('slim', HEAD, { stance: 1 }); v.c = make('curl', HEAD);
