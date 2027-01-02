// Flash for levels that are flown in 3D.   npx electron tools/canvas.mjs tools/art/flight/flash.js
// Comes from his lineless kit: nothing else in the 3D city has outlines. The side-scrolling levels keep the kit with lines (tools/art/heroes.js).
// Takes the cells of his kit as they are and enlarges them three times with smooth contours: nothing is redrawn. Every spot of the big picture
// gets the kit colour that has the most say around it, so lines stay lines and steps become slopes.
// Writes img/sprites/heroes/flash_flight.webp + .json.
const CW = 192, CH = 144, OX = 96, UP = 3, SUB = 3, R = 2, GAP = 4, WIDE = 4096, SIG = 0.62;
const CLIPS = { rear: [152, 160], left: [168, 176], right: [184, 192], side: [144, 152], climb: [160, 168], dive: [176, 184], hover: [136, 144] };
const DARK = 1.12;      // small dark things (eyes, nose) would lose against the areas around them

export default async ({ loadImage, canvas, log, fs }) => {
  const im = await loadImage('references/Flash_Lineless_Kit/Flash_Atlas.png'), src = canvas(im.width, im.height), sg = src.getContext('2d', { willReadFrequently: true }); sg.drawImage(im, 0, 0);
  const frames = [], names = {};
  for (const [k, [a, b]] of Object.entries(CLIPS)) { names[k] = []; for (let n = a; n < b; n++) { names[k].push(frames.length); frames.push(big(sg.getImageData(n % 16 * CW, Math.floor(n / 16) * CH, CW, CH).data)); } }
  let x = GAP, y = GAP, row = 0; for (const f of [...frames].sort((p, q) => q.h - p.h)) { if (x + f.w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } f.x = x; f.y = y; x += f.w + GAP; row = Math.max(row, f.h); }
  const sheet = canvas(WIDE, Math.ceil((y + row + GAP) / 4) * 4), g = sheet.getContext('2d'); for (const f of frames) g.putImageData(f.img, f.x, f.y);
  fs.writeFileSync('img/sprites/heroes/flash_flight.webp', Buffer.from(sheet.toDataURL('image/webp', 0.94).split(',')[1], 'base64'));
  fs.writeFileSync('img/sprites/heroes/flash_flight.json', JSON.stringify({ up: UP, w: sheet.width, h: sheet.height, frames: frames.map(f => [f.x, f.y, f.w, f.h, f.ax, f.ay]), clips: names }) + '\n');
  log('sheet', `${sheet.width}x${sheet.height}, ${frames.length} frames, ${Math.round(fs.statSync('img/sprites/heroes/flash_flight.webp').size / 1024)} KB`);

  function big(d) {
    const ids = new Map([[-1, 0]]), cols = [[0, 0, 0, 0]], at = new Uint8Array(CW * CH); let x0 = CW, y0 = CH, x1 = -1, y1 = -1;
    for (let i = 0; i < CW * CH; i++) { const p = i * 4; if (d[p + 3] < 128) continue; const c = d[p] << 16 | d[p + 1] << 8 | d[p + 2]; if (!ids.has(c)) { ids.set(c, cols.length); cols.push([d[p], d[p + 1], d[p + 2], 255]); } at[i] = ids.get(c); const X = i % CW, Y = i / CW | 0; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
    x0 -= 2; y0 -= 2; x1 += 2; y1 += 2; const w = (x1 - x0 + 1) * UP, h = (y1 - y0 + 1) * UP, n = cols.length, lum = cols.map(c => c[0] * .3 + c[1] * .59 + c[2] * .11), bias = cols.map((c, i) => i && lum[i] < 60 ? DARK : 1);
    // shades that lie close together stand by each other
    const near = cols.map((c, i) => cols.map((q, j) => i === j ? 1 : !i || !j ? 0 : Math.max(0, 1 - Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]) / 70) * 0.75));
    const img = new ImageData(w, h), o = img.data, N = UP * SUB, W = new Float64Array(n), V = new Float64Array(n), list = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, gg = 0, b = 0, a = 0; const mx = x0 + Math.floor(x / UP), my = y0 + Math.floor(y / UP), m = mx < 0 || my < 0 || mx >= CW || my >= CH ? 0 : at[my * CW + mx]; let same = true;
      for (let j = -2; j <= 2 && same; j++) for (let i = -2; i <= 2; i++) { const X = mx + i, Y = my + j; if ((X < 0 || Y < 0 || X >= CW || Y >= CH ? 0 : at[Y * CW + X]) !== m) { same = false; break; } }
      if (same) { if (m) { const p = (y * w + x) * 4; o[p] = cols[m][0]; o[p + 1] = cols[m][1]; o[p + 2] = cols[m][2]; o[p + 3] = 255; } continue; }
      for (let v = 0; v < SUB; v++) for (let u = 0; u < SUB; u++) {
        const fx = x0 + (x * SUB + u + .5) / N - .5, fy = y0 + (y * SUB + v + .5) / N - .5, cx = Math.round(fx), cy = Math.round(fy); list.length = 0;
        for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = cx + i, Y = cy + j, c = X < 0 || Y < 0 || X >= CW || Y >= CH ? 0 : at[Y * CW + X], k = Math.exp(-((X - fx) ** 2 + (Y - fy) ** 2) / (2 * SIG * SIG)); if (!W[c]) list.push(c); W[c] += k; }
        let best = 0, top = -1; for (const c of list) { let s = 0; for (const q of list) s += W[q] * near[c][q]; s *= bias[c]; if (s > top) { top = s; best = c; } } for (const c of list) W[c] = 0;
        const c = cols[best]; if (best) { r += c[0]; gg += c[1]; b += c[2]; a++; }
      }
      const p = (y * w + x) * 4; if (a) { o[p] = r / a; o[p + 1] = gg / a; o[p + 2] = b / a; o[p + 3] = Math.round(255 * a / (SUB * SUB)); }
    }
    return { img, w, h, ax: (OX + .5 - x0) * UP, ay: (72 - y0) * UP };
  }
};
