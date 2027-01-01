// Two of Cory's drawings from the reference sheet for the end of level 6: Flash landing, and Flash from behind.   npx electron tools/canvas.mjs tools/art/flight/landing.js
// Cut out along the paper: everything white that can be reached from the edge goes, the white of his hair stays. Writes img/story2/flash_land.webp and flash_back.webp.
const BOX = { flash_land: [3060, 6870, 1300, 1160], flash_back: [3800, 2510, 660, 1330] };      // x, y, width, height on the sheet
const HOLES = { flash_land: [[416, 758]], flash_back: [[417, 621]] };
export default async ({ loadImage, canvas, log, fs, args }) => {
  const im = await loadImage('references/Flash_Reference_Sheet.png');
  for (const [name, [x, y, w, h]] of Object.entries(BOX)) {
    const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, -x, -y); const D = g.getImageData(0, 0, w, h), d = D.data, out = new Uint8Array(w * h), q = [], light = i => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    const push = i => { if (!out[i] && light(i) > 200) { out[i] = 1; q.push(i); } }; for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i); } for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
    while (q.length) { const i = q.pop(), a = i % w, b = i / w | 0; if (a) push(i - 1); if (a < w - 1) push(i + 1); if (b) push(i - w); if (b < h - 1) push(i + w); }
    // paper enclosed by the figure: between arm and body
    if (args[0] === 'holes') { const id = new Uint8Array(w * h); for (let s = 0; s < w * h; s++) if (!out[s] && !id[s] && light(s) > 244) { const st = [s]; id[s] = 1; let k = 0, X = 0, Y = 0; while (st.length) { const i = st.pop(), a = i % w; k++; X += a; Y += i / w | 0; for (const j of [a ? i - 1 : -1, a < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !out[j] && !id[j] && light(j) > 244) { id[j] = 1; st.push(j); } } if (k > 900) log(name, 'white', k, Math.round(X / k), Math.round(Y / k), 'first', s % w, s / w | 0); } }
    for (const [a, b] of HOLES[name]) { push(b * w + a); while (q.length) { const i = q.pop(), u = i % w; push(i - 1); push(i + 1); push(i - w); push(i + w); } }
    // the soft rim of the ink line: as much ink as it is dark, and ink in colour
    for (let i = 0; i < w * h; i++) { const p = i * 4; if (out[i]) { d[p + 3] = 0; continue; } const a = i % w, b = i / w | 0; let edge = false; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = a + u, Y = b + v; if (X >= 0 && Y >= 0 && X < w && Y < h && out[Y * w + X]) edge = true; } if (edge) { const k = 1 - light(i) / 255; d[p + 3] = Math.round(255 * Math.min(1, k * 1.15)); d[p] = Math.min(d[p], 24); d[p + 1] = Math.min(d[p + 1], 22); d[p + 2] = Math.min(d[p + 2], 40); } }
    // only the biggest piece: no captions, no neighbours
    const id = new Int32Array(w * h), size = [0]; for (let s = 0; s < w * h; s++) if (d[s * 4 + 3] && !id[s]) { const n = size.length, st = [s]; id[s] = n; let k = 0; while (st.length) { const i = st.pop(), a = i % w; k++; for (const j of [a ? i - 1 : -1, a < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && d[j * 4 + 3] && !id[j]) { id[j] = n; st.push(j); } } size.push(k); } const top = size.indexOf(Math.max(...size)); let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let i = 0; i < w * h; i++) if (id[i] !== top) d[i * 4 + 3] = 0; else { const a = i % w, b = i / w | 0; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    g.putImageData(D, 0, 0); const W = x1 - x0 + 1, H = y1 - y0 + 1, o = canvas(W, H); o.getContext('2d').drawImage(c, -x0, -y0); fs.writeFileSync(`img/story2/${name}.webp`, Buffer.from(o.toDataURL('image/webp', 0.94).split(',')[1], 'base64')); log(name, `${W}x${H}`, Math.round(fs.statSync(`img/story2/${name}.webp`).size / 1024) + ' KB');
  }
};
