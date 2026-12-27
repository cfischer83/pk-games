// Debug viewer: npx electron tools/canvas.mjs tools/art/sprites/view.js <in.png> <out.png> [scale] [x y w h] [bg] [grid]
export default async ({ loadImage, save, canvas, args, log }) => {
  const [inp, out, sc = '4', x = '0', y = '0', w, h, bg = '#6d4858', grid = '0'] = args;
  const im = await loadImage(inp);
  const X = +x, Y = +y, W = w ? +w : im.width - X, H = h ? +h : im.height - Y, S = +sc;
  const c = canvas(W * S, H * S), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(im, X, Y, W, H, 0, 0, W * S, H * S);
  if (+grid) { g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i <= W; i += +grid) g.fillRect(i * S, 0, 1, H * S);
    for (let j = 0; j <= H; j += +grid) g.fillRect(0, j * S, W * S, 1); }
  save(c, out);
  log('saved', out, c.width, c.height);
};
