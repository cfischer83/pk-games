import { G } from './grid.mjs';
export const P = { K: '#0a0c18', W: '#ffffff', w: '#c2cfec', g: '#8496c4', D: '#3a4672', T: '#22b8a4', t: '#12827c', d: '#0a4c52', c: '#90f4e0', R: '#f0305c', y: '#ffc830', o: '#b87818', e: '#5ce8cc' };
const HK = { W: 'g', w: 'g', g: 'D', T: 'd', t: 'd', c: 't', y: 'o' }, DK = { W: 'g', w: 'g', g: 'D', T: 'd', t: 'd', c: 't' };
const rows = s => s.split('\n').filter(r => r.length), patch = (s, ...p) => { const r = (Array.isArray(s) ? s : rows(s)).slice(); for (const [y, x, t] of p) r[y] = r[y].slice(0, x) + [...t].map((c, i) => c === ' ' ? r[y][x + i] : c).join('') + r[y].slice(x + t.length); return r; };
const mir = s => rows(s).map(r => [...r].reverse().join(''));
export const HEAD = `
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
const FACE = patch(HEAD, [11, 8, 'wRg'], [11, 18, 'gRwg'], [12, 5, 'TKWR'], [12, 20, 'RWg'], [13, 5, 'KKRR'], [13, 20, 'RRw'], [14, 7, 'RR'], [14, 20, 'RR'], [15, 7, 'WR'], [15, 20, 'RW'], [16, 8, 'WR'], [16, 15, 'KKWWRW'], [17, 15, 'gKWW'], [19, 9, 'WWWWWK'], [20, 9, 'WKKKKW']);
const SOFT = patch(FACE, [19, 9, 'KWWWWK'], [20, 9, 'WKKKKW']);
const HARD = patch(FACE, [12, 9, 'ggggg'], [12, 15, 'ggggg'], [13, 9, 'KKKKK'], [13, 15, 'KKKKK'], [14, 9, 'TcKKg'], [14, 15, 'gTcKK'], [19, 9, 'WWWWWW'], [20, 9, 'WKKKKW'], [21, 9, 'KWWWWw']);
// from the waist down she is metal: belt, hip plates, thighs, knee joints, shins and boots
const BODY = `
......wwww......
...WWWWWWWWW....
..wWWWWWWWWWw...
..wWWWWWWWWWWw..
..gWWWWWWWWWWw..
..ggWWWwgWWWgg..
...ggwWWWWwgg...
....ggWWWWg.....
.....gWWWw......
.....gWWWw......
....dccccct.....
...dtTTTTTtdd...
..dtcTTTTTTTtd..
.dtcTTTTdTTTttd.
.dtcTTTTdTTTttd.
.dtTTTTddtTTttd.
.ddtTTTt.dtttdd.
..dtTTTt.ddttd..
..dtcTTt..dttd..
..dtcTTt..dttd..
...ddddd..dddd..
...dcTtd..dTtd..
...ddddd..dddd..
...tcTtd..dttd..
...tcTTd..dttd..`;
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
.....c.....
....ccT....
...ccTTt...
..ccTTTtt..
.ccTTTTttt.
ccTTTTTtttd
Tdddtttdddd
d........d.`, FARPAD = `
....c....
...cTt...
..cTTtt..
.cTTTttt.
cTTTTtttd
dddtttddd
.......d.`;
const CLAW = `
...tT..
..tTct.
.tTTt..
.tTTd..
.ddddd.
.tTcTTt
tTcTTTTt
tTTTTTTt
.tTtTtTt
..Tt.Tt.
..c...c.`, FISTARM = `
WWw...
gWWw..
.gWWw.
..gWw.
..WWw.
.cTTTt
.tTTtd
.WWRWw
WWWWWWw
WWgWgWw
.wwwww.`, CLAWUP = `
...c....c..
..cT...cT.c
..TT..tTt.T
..tTt.TTt.T
...TTTTTtTt
...tTTcTTTt
....TTcTTt.
....tTTTt..
...ddddd...
...tTTt....
..tTTt.....
.tTTt......
tTTt.......`;
const tail = (g, p, hi) => { const s = new G(g.w, g.h); s.shape(p, 'W').edge('W', 'w', 0, 1, 'Ww').edge('W', 'w', -1, 0, 'Ww').edge('W', 'w', 0, 2, 'Ww').edge('w', 'g', 0, 1, 'Wwg'); for (const [l, c = 'w'] of hi || []) s.line(l, c, 'W'); g.over(s.rows(), 0, 0, DK); return g; };
const T = {
  up: g => tail(g, [[29, 47], [21, 50], [13, 49], [8, 43], [6, 36], [3, 30, 1], [9, 32], [15, 38], [21, 42], [29, 42]], [[[[10, 36], [14, 42]]], [[[16, 45], [22, 46]]]]),
  fold: g => tail(g, [[30, 47], [24, 50], [18, 49], [16, 42], [15, 37], [12, 37], [10, 43], [8, 49, 1], [6.5, 46, 1], [4, 48, 1], [3, 40], [6, 32], [13, 29], [20, 33], [22, 40], [29, 43]], [[[[7, 37], [7, 42]]], [[[13, 32], [10, 35]]], [[[18, 36], [20, 43]]]]) };
export const v = {};
const make = (head, near, far, t = 'up') => { const g = new G(66, 60); T[t](g); g.over(BODY, 25, 32, DK); g.put(FARBOOT, 34, 52).over(BOOT, 26, 52, DK); far(g); g.over(FARPAD, 35, 31, DK); near(g); g.over(PAD, 18, 31, DK).over(head, 16, 10, HK); return g; };
const claw = g => g.over(CLAW, 19, 37, DK), fist = g => g.over(FISTARM, 37, 36, DK);
v.a = make(FACE, claw, fist);
v.b = make(SOFT, g => g.over(mir(FISTARM), 20, 36, DK), g => g.over(mir(CLAW), 38, 37, DK), 'fold');
v.c = make(HARD, g => g.over(mir(FISTARM), 20, 36, DK), g => g.over(CLAWUP, 39, 25, DK));
