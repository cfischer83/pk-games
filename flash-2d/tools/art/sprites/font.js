// Pixel fonts -> img/sprites/font.png, described by atlas.json "font" and "fontbig".
import { Bmp, C, md } from './lib.js';

// 7 rows = cap height; an 8th row holds descenders. '/' separates rows.
const G = {
  A: '.XXX./X...X/X...X/XXXXX/X...X/X...X/X...X', B: 'XXXX./X...X/X...X/XXXX./X...X/X...X/XXXX.', C: '.XXX./X...X/X..../X..../X..../X...X/.XXX.',
  D: 'XXXX./X...X/X...X/X...X/X...X/X...X/XXXX.', E: 'XXXXX/X..../X..../XXXX./X..../X..../XXXXX', F: 'XXXXX/X..../X..../XXXX./X..../X..../X....',
  G: '.XXX./X...X/X..../X.XXX/X...X/X...X/.XXXX', H: 'X...X/X...X/X...X/XXXXX/X...X/X...X/X...X', I: 'XXX/.X./.X./.X./.X./.X./XXX',
  J: '..XXX/...X./...X./...X./...X./X..X./.XX..', K: 'X...X/X..X./X.X../XX.../X.X../X..X./X...X', L: 'X..../X..../X..../X..../X..../X..../XXXXX',
  M: 'X...X/XX.XX/X.X.X/X.X.X/X...X/X...X/X...X', N: 'X...X/XX..X/X.X.X/X..XX/X...X/X...X/X...X', O: '.XXX./X...X/X...X/X...X/X...X/X...X/.XXX.',
  P: 'XXXX./X...X/X...X/XXXX./X..../X..../X....', Q: '.XXX./X...X/X...X/X...X/X.X.X/X..X./.XX.X', R: 'XXXX./X...X/X...X/XXXX./X.X../X..X./X...X',
  S: '.XXXX/X..../X..../.XXX./....X/....X/XXXX.', T: 'XXXXX/..X../..X../..X../..X../..X../..X..', U: 'X...X/X...X/X...X/X...X/X...X/X...X/.XXX.',
  V: 'X...X/X...X/X...X/X...X/X...X/.X.X./..X..', W: 'X...X/X...X/X...X/X.X.X/X.X.X/XX.XX/X...X', X: 'X...X/X...X/.X.X./..X../.X.X./X...X/X...X',
  Y: 'X...X/X...X/.X.X./..X../..X../..X../..X..', Z: 'XXXXX/....X/...X./..X../.X.../X..../XXXXX',
  0: '.XXX./X...X/X..XX/X.X.X/XX..X/X...X/.XXX.', 1: '.X./XX./.X./.X./.X./.X./XXX', 2: '.XXX./X...X/....X/...X./..X../.X.../XXXXX',
  3: 'XXXX./....X/....X/.XXX./....X/....X/XXXX.', 4: '...X./..XX./.X.X./X..X./XXXXX/...X./...X.', 5: 'XXXXX/X..../XXXX./....X/....X/X...X/.XXX.',
  6: '.XXX./X..../X..../XXXX./X...X/X...X/.XXX.', 7: 'XXXXX/....X/...X./..X../..X../..X../..X..', 8: '.XXX./X...X/X...X/.XXX./X...X/X...X/.XXX.',
  9: '.XXX./X...X/X...X/.XXXX/....X/....X/.XXX.',
  a: '..../..../.XX./...X/.XXX/X..X/.XXX', b: 'X.../X.../XXX./X..X/X..X/X..X/XXX.', c: '.../.../.XX/X../X../X../.XX', d: '...X/...X/.XXX/X..X/X..X/X..X/.XXX',
  e: '..../..../.XX./X..X/XXXX/X.../.XX.', f: '.XX/X../XXX/X../X../X../X..', g: '..../..../.XXX/X..X/X..X/.XXX/...X/.XX.', h: 'X.../X.../XXX./X..X/X..X/X..X/X..X',
  i: 'X/./X/X/X/X/X', j: '.X/../.X/.X/.X/.X/.X/X.', k: 'X.../X.../X..X/X.X./XX../X.X./X..X', l: 'X/X/X/X/X/X/X',
  m: '...../...../XX.X./X.X.X/X.X.X/X.X.X/X.X.X', n: '..../..../XXX./X..X/X..X/X..X/X..X', o: '..../..../.XX./X..X/X..X/X..X/.XX.',
  p: '..../..../XXX./X..X/X..X/XXX./X.../X...', q: '..../..../.XXX/X..X/X..X/.XXX/...X/...X', r: '.../.../X.X/XX./X../X../X..',
  s: '..../..../.XXX/X.../.XX./...X/XXX.', t: '.X./.X./XXX/.X./.X./.X./..X', u: '..../..../X..X/X..X/X..X/X..X/.XXX',
  v: '.../.../X.X/X.X/X.X/X.X/.X.', w: '...../...../X...X/X.X.X/X.X.X/X.X.X/.X.X.', x: '.../.../X.X/X.X/.X./X.X/X.X',
  y: '..../..../X..X/X..X/X..X/.XXX/...X/.XX.', z: '..../..../XXXX/...X/.XX./X.../XXXX',
  '.': './././././././X'.slice(2), ',': '../../../../../.X/.X/X.', '!': 'X/X/X/X/X/./X', '?': '.XXX./X...X/....X/...X./..X../...../..X..',
  "'": 'X/X/././././.', '"': 'X.X/X.X/.../.../.../.../...', ':': './X/././X/./.'.replace(/^/, './').slice(0, 13), ';': '../../.X/../../.X/.X/X.',
  '-': '.../.../.../XXX/.../.../...', '+': '.../.../.X./XXX/.X./.../...', '/': '..X/..X/.X./.X./.X./X../X..', '(': '.X/X./X./X./X./X./.X', ')': 'X./.X/.X/.X/.X/.X/X.',
  '%': 'XX..X/XX.X./...X./..X../.X.../.X.XX/X..XX', '&': '.XX../X..X./X.X../.X.../X.X.X/X..X./.XX.X', '#': '.X.X./.X.X./XXXXX/.X.X./XXXXX/.X.X./.X.X.',
  '*': '.../X.X/.X./X.X/.../.../...', '=': '.../.../XXX/.../XXX/.../...', '<': '..X/.X./X../.X./..X/.../...'.replace(/^/, '.../').slice(0, 27), '>': '.../X../.X./..X/.X./X../...',
  '_': '..../..../..../..../..../..../XXXX', '[': 'XX/X./X./X./X./X./XX', ']': 'XX/.X/.X/.X/.X/.X/XX',
  '←': '...../..X../.X.../XXXXX/.X.../..X../.....', '→': '...../..X../...X./XXXXX/...X./..X../.....',
  '↑': '..X../.XXX./X.X.X/..X../..X../..X../..X..', '↓': '..X../..X../..X../..X../X.X.X/.XXX./..X..',
};
G['.'] = './././././././X'.split('/').slice(1).join('/');          // 7 rows, dot on the last
G[':'] = '././X/././X/.';
G['<'] = '.../..X/.X./X../.X./..X/...';

const mask = s => { const rows = s.split('/'); const w = Math.max(...rows.map(r => r.length)); return { w, h: rows.length, on: (x, y) => y >= 0 && y < rows.length && x >= 0 && rows[y][x] === 'X' }; };

function smallFont() {
  const H = 9, glyphs = {}, list = [];
  for (const [ch, s] of Object.entries(G)) { const m = mask(s); const b = new Bmp(m.w + 1, H);
    for (let y = 0; y < 8; y++) for (let x = 0; x < m.w; x++) if (m.on(x, y)) b.px(x + 1, y + 1, md('102'));
    for (let y = 0; y < 8; y++) for (let x = 0; x < m.w; x++) if (m.on(x, y)) b.px(x, y, '#ffffff');
    list.push([ch, b]); }
  const sp = new Bmp(3, H); list.push([' ', sp]);
  return { H, list };
}

/** scale2x on a boolean mask */
function scale2x(m) {
  const W = m.w * 2, Hh = m.h * 2, d = new Uint8Array(W * Hh);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const P = m.on(x, y), A = m.on(x, y - 1), B = m.on(x + 1, y), Cc = m.on(x - 1, y), D = m.on(x, y + 1);
    let e1 = P, e2 = P, e3 = P, e4 = P;
    if (Cc === A && Cc !== D && A !== B) e1 = A; if (A === B && A !== Cc && B !== D) e2 = B; if (D === Cc && D !== B && Cc !== A) e3 = Cc; if (B === D && B !== A && D !== Cc) e4 = D;
    d[(y * 2) * W + x * 2] = e1; d[(y * 2) * W + x * 2 + 1] = e2; d[(y * 2 + 1) * W + x * 2] = e3; d[(y * 2 + 1) * W + x * 2 + 1] = e4; }
  return { w: W, h: Hh, on: (x, y) => x >= 0 && y >= 0 && x < W && y < Hh && !!d[y * W + x] };
}
function bigFont() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?\':-+/%&';
  const grad = ['777', '777', '677', '577', '477', '367', '267', '257', '157', '147', '137', '036', '026', '025'].map(md);
  const OLc = md('003'), list = [], H = 18;
  const BIG = { D: 'XXXX./.X..X/.X..X/.X..X/.X..X/.X..X/XXXX.', '+': '...../..X../..X../XXXXX/..X../..X../.....', '-': '..../..../..../XXXX/..../..../....' };
  for (const ch of chars) { const m0 = mask((BIG[ch] || G[ch]).split('/').slice(0, 7).join('/')); const m = scale2x(m0);
    const sl = y => Math.floor((13 - y) / 4);                       // slant to the right at the top
    const b = new Bmp(m.w + 1 + 3 + 4, H);
    for (let y = 0; y < 14; y++) for (let x = 0; x < m.w + 1; x++) if (m.on(x, y) || m.on(x - 1, y)) b.px(x + sl(y) + 1, y + 1, grad[y]);
    // inner highlight on the left edge of each stroke
    const s = b.clone(); b.each((x, y, c) => { if (!c) return; if (!s.get(x - 1, y) && y > 3 && y < 12) return md('577'); });
    b.outline(OLc, { diag: true });
    // yellow accent: a hard drop shadow down-right
    const o = b.clone(); b.each((x, y, c) => { if (c) return; if (o.get(x - 1, y - 1)) return md('760'); });
    const o2 = b.clone(); b.each((x, y, c) => { if (c) return; if (o2.get(x - 1, y - 1) === md('760') && !o.get(x - 1, y - 1)) return md('530'); });
    const bb = b.bounds(); const w = ch === '.' || ch === ',' || ch === ':' || ch === '!' || ch === "'" ? bb.x + bb.w : bb.x + bb.w;
    list.push([ch, b.crop(0, 0, Math.min(b.w, w), H)]); }
  list.push([' ', new Bmp(7, H)]);
  return { H, list };
}

export async function build() {
  return [{ custom: async (atlas, { save, path, canvas }, contactDir) => {
    const small = smallFont(), big = bigFont(); const W = 256;
    const place = (f, y0) => { let x = 1, y = y0; const g = {}; const items = []; for (const [ch, b] of f.list) { if (x + b.w + 1 > W) { x = 1; y += f.H + 1; } items.push([b, x, y]); g[ch] = [x, y, b.w]; x += b.w + 1; } return { g, items, bottom: y + f.H + 1 }; };
    const a = place(small, 1), b2 = place(big, a.bottom + 1);
    const sheet = new Bmp(W, b2.bottom); for (const [b, x, y] of [...a.items, ...b2.items]) sheet.blit(b, x, y);
    save(sheet.toCanvas(), 'img/sprites/font.png');
    atlas.images.font = 'font.png';
    atlas.font = { img: 'font', h: small.H, shadow: true, glyphs: a.g };
    atlas.fontbig = { img: 'font', h: big.H, overlap: 2, glyphs: b2.g };
    if (!contactDir) return;
    const S = 3, c = canvas(330 * S, 190 * S), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#6d4858'; g.fillRect(0, 0, c.width, c.height);
    const im = sheet.toCanvas();
    const text = (f, s, x, y, adv = 0) => { for (const ch of s) { const q = f.glyphs[ch] || f.glyphs['?']; g.drawImage(im, q[0], q[1], q[2], f.h, x * S, y * S, q[2] * S, f.h * S); x += q[2] + adv; } };
    g.fillStyle = '#243048'; g.fillRect(0, 60 * S, c.width, 44 * S);
    text(atlas.font, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789', 4, 4); text(atlas.font, 'abcdefghijklmnopqrstuvwxyz .,!?\'":;-+/()%&#*=<>_[]', 4, 16);
    text(atlas.font, 'Fifty years ago, Planet Bannet was at peace. ← → ↑ ↓', 4, 28); text(atlas.font, 'Press SPACE to jump! Hold ↓ + SPACE, then let go: spin dash (100%).', 4, 40);
    text(atlas.font, 'The quick brown fox jumps over the lazy dog. "Quiet," she said; it wasn\'t.', 4, 64); text(atlas.font, 'OPTIONS  Music: 80%  Sound: 100%  [Gamepad #1]', 4, 76); text(atlas.font, 'x3  00:42  SCORE 12500', 4, 88);
    text(atlas.fontbig, 'COSMIC CITY ACT 1', 4, 108, -2); text(atlas.fontbig, 'SCORE 0123456789', 4, 128, -2); text(atlas.fontbig, 'THE WIZARD! TIME: 1\'23 +50%', 4, 148, -2); text(atlas.fontbig, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ?', 4, 168, -2);
    save(c, path.join(contactDir, 'font.png'));
  } }];
}
