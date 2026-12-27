// Enlarged crops with a coordinate grid, for reading points off a drawing:
//   npx electron tools/canvas.mjs tools/art/comic/grid.js <image> <out.png> <x> <y> <w> <h> [zoom] [step]
export default async ({ loadImage, save, canvas, args }) => {
  const [src, out, ...n] = args, [x, y, w, h, k = 3, st = 20] = n.map(Number), im = await loadImage(src), c = canvas(w * k, h * k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, w * k, h * k); g.font = '13px sans-serif';
  for (let X = Math.ceil(x / st) * st; X < x + w; X += st) { const b = X % (st * 5) === 0; g.fillStyle = b ? 'rgba(255,0,80,.75)' : 'rgba(0,120,255,.35)'; g.fillRect((X - x) * k, 0, b ? 1.5 : 1, h * k); g.fillStyle = '#d00040'; g.fillText(X, (X - x) * k + 2, 12); }
  for (let Y = Math.ceil(y / st) * st; Y < y + h; Y += st) { const b = Y % (st * 5) === 0; g.fillStyle = b ? 'rgba(255,0,80,.75)' : 'rgba(0,120,255,.35)'; g.fillRect(0, (Y - y) * k, w * k, b ? 1.5 : 1); g.fillStyle = '#d00040'; g.fillText(Y, 2, (Y - y) * k - 2); }
  save(c, out); };
