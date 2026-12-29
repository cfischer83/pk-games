import { G } from './grid.mjs';
export const P = { K: '#0a0c18', W: '#ffffff', w: '#c2cfec', g: '#8496c4', D: '#3a4672', T: '#22b8a4', t: '#12827c', d: '#0a4c52', c: '#90f4e0', R: '#f0305c', y: '#ffc830', o: '#b87818', e: '#5ce8cc', S: '#c6d2de', s: '#8a9aae', x: '#4c5a70', z: '#f4f8fc' };
const HK = { W: 'g', w: 'g', g: 'D', T: 'd', t: 'd', c: 't', y: 'o' }, DK = { W: 'g', w: 'g', g: 'D', T: 'd', t: 'd', c: 't', S: 's', s: 'x', z: 's' };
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
const chin = r => [...r.slice(0, 18), '....WWwwwWWKKKWWWwwWWW...', '.....w.wwWWWWWWWwww......', '........wwwwwwwww........'];
const BASE = patch(HEAD, [11, 8, 'wRg'], [11, 18, 'gRwg'], [12, 5, 'TKWR'], [12, 20, 'RWg'], [13, 5, 'KKRR'], [13, 20, 'RRw'], [14, 7, 'RR'], [14, 20, 'RR'], [15, 7, 'WR'], [15, 20, 'RW'], [16, 8, 'WR'], [16, 15, 'KKWWRW'], [17, 15, 'KWWW']);
const FACE = chin(BASE), SOFT = patch(FACE, [17, 10, 'K'], [18, 11, 'KKKW']);
const HARD = patch(FACE, [12, 9, 'ggggg'], [12, 15, 'ggggg'], [13, 9, 'KKKKK'], [13, 15, 'KKKKK'], [14, 9, 'TcKKg'], [14, 15, 'gTcKK'], [18, 10, 'KKKKW']);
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
....gWWw....
...dccccd...
..dtTTTTtd..
..tcTTTTTtd.
.dtcTTdTTttd
.dtTTTdtTttd
.dtTTtdtTttd
..dtTTd.dttd
..dtcTd.dttd
...dddd.dddd
...dcTd.dTtd
...dddd.dddd
..dtcTTd.dttd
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
..Td...
.cT....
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
const steel = a => rows(a).map(r => r.replace(/c/g, 'z').replace(/T/g, 'S').replace(/t/g, 's').replace(/d/g, 'x'));
const tail = (g, p, hi) => { const s = new G(g.w, g.h); s.shape(p, 'W').edge('W', 'w', 0, 1, 'Ww').edge('W', 'w', -1, 0, 'Ww').edge('W', 'w', 0, 2, 'Ww').edge('w', 'g', 0, 1, 'Wwg'); for (const [l, c = 'w'] of hi || []) s.line(l, c, 'W'); g.over(s.rows(), 0, 0, DK); return g; };
const T = {
  up: g => tail(g, [[29, 47], [21, 50], [13, 49], [8, 43], [6, 36], [3, 30, 1], [9, 32], [15, 38], [21, 42], [29, 42]], [[[[10, 36], [14, 42]]], [[[16, 45], [22, 46]]]]),
  fold: g => tail(g, [[30, 47], [24, 50], [18, 49], [16, 42], [15, 37], [12, 37], [10, 43], [8, 49, 1], [6.5, 46, 1], [4, 48, 1], [3, 40], [6, 32], [13, 29], [20, 33], [22, 40], [29, 43]], [[[[7, 37], [7, 42]]], [[[13, 32], [10, 35]]], [[[18, 36], [20, 43]]]]) };
export const v = {};
const make = (head, near, far, t = 'up') => { const g = new G(66, 60); T[t](g); g.over(BODY, 27, 30, DK); g.put(FARBOOT, 35, 52).over(BOOT, 27, 52, DK); far(g); g.over(FARPAD, 37, 30, DK); near(g); g.over(PAD, 20, 30, DK).over(head, 18, 9, HK); return g; };
v.a = make(FACE, g => g.over(NEAR, 22, 35, DK), g => g.over(FAR, 38, 35, DK));
v.b = make(SOFT, g => g.over(steel(NEAR), 22, 35, DK), g => g.over(steel(FAR), 38, 35, DK), 'fold');
v.c = make(HARD, g => g.over(NEAR, 22, 35, DK), g => g.over(UP, 40, 23, DK));
