// Two of Cory's drawings from the reference sheet for the end of level 6: Flash landing, and Flash from behind.   npx electron tools/canvas.mjs tools/art/flight/landing.js
// Without their outlines, like his lineless kit (which has no landing and no view from behind): an outline takes the colour next to it, a line inside him
// becomes a narrow shade of that colour. Mask, ears, tail rings, nose and pupils stay black. `lines` as an argument keeps the lines.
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
    if (!args.includes('lines')) lineless(d, w, h);
    g.putImageData(D, 0, 0); const W = x1 - x0 + 1, H = y1 - y0 + 1, o = canvas(W, H); o.getContext('2d').drawImage(c, -x0, -y0); fs.writeFileSync(`img/story2/${name}.webp`, Buffer.from(o.toDataURL('image/webp', 0.94).split(',')[1], 'base64')); log(name, `${W}x${H}`, Math.round(fs.statSync(`img/story2/${name}.webp`).size / 1024) + ' KB');
  }
};

/** Takes the ink lines out of a cut-out. */
function lineless(d, w, h) {
  const n = w * h, lum = i => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11, solid = i => d[i * 4 + 3] > 127, dark = new Uint8Array(n), FAR = 1e6;
  for (let i = 0; i < n; i++) dark[i] = d[i * 4 + 3] > 0 && lum(i) < 150 && !(d[i * 4] > d[i * 4 + 2] + 60) ? 1 : 0;
  /** How far every pixel is from the nearest one for which f holds (chamfer, in pixels), and which one that is. */
  const reach = f => { const D = new Float32Array(n).fill(FAR), from = new Int32Array(n).fill(-1); for (let i = 0; i < n; i++) if (f(i)) { D[i] = 0; from[i] = i; } const pass = (i, j, c) => { if (D[j] + c < D[i]) { D[i] = D[j] + c; from[i] = from[j]; } }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x) pass(i, i - 1, 1); if (y) { pass(i, i - w, 1); if (x) pass(i, i - w - 1, 1.414); if (x < w - 1) pass(i, i - w + 1, 1.414); } } for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (x < w - 1) pass(i, i + 1, 1); if (y < h - 1) { pass(i, i + w, 1); if (x < w - 1) pass(i, i + w + 1, 1.414); if (x) pass(i, i + w - 1, 1.414); } } return { D, from }; };
  /** Patches of pixels that hang together: for each pixel the size of its patch and the thickest spot in it. */
  const patches = (f, thick) => { const id = new Int32Array(n), size = [0], most = [0]; for (let s = 0; s < n; s++) if (f(s) && !id[s]) { const k = size.length, st = [s]; id[s] = k; let c = 0, m = 0; while (st.length) { const i = st.pop(), x = i % w; c++; m = Math.max(m, thick[i]); for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && f(j) && !id[j]) { id[j] = k; st.push(j); } } size.push(c); most.push(m); } return { size: i => size[id[i]], most: i => most[id[i]] }; };
  const inside = reach(i => !dark[i]).D, T = 8.5, big = patches(i => inside[i] >= T, inside), alone = patches(i => dark[i] === 1, inside), core = reach(i => inside[i] >= T && big.size(i) > 90).D, red = reach(i => solid(i) && d[i * 4] > 170 && d[i * 4 + 1] < 110 && d[i * 4 + 2] < 110).D, air = reach(i => d[i * 4 + 3] < 20).D;
  // true colour only starts a little way off a line: right beside it, it is mixed with ink
  const clean = reach(i => dark[i] === 1).D, light = reach(i => solid(i) && !dark[i] && clean[i] > 2.8 && air[i] > 2.8), line = new Uint8Array(n);
  for (let i = 0; i < n; i++) line[i] = (dark[i] || clean[i] <= 2.8 && solid(i)) && core[i] > T + 1.5 && red[i] > 15 && light.D[i] < (core[i] < 60 ? 22 : 70) && !(alone.size(i) < 1400 && alone.most(i) > 4 && red[i] < 115) ? 1 : 0;      // a small blob that stands alone below his eyes is his nose; the tips of the black tail stay black
  const src = d.slice(), width = reach(i => solid(i) && !dark[i]).D, fill = new Float32Array(n * 3), tmp = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = (line[i] && light.from[i] >= 0 ? light.from[i] : i) * 4; for (let c = 0; c < 3; c++) fill[i * 3 + c] = src[q + c]; }
  for (let pass = 0; pass < 3; pass++) { tmp.set(fill); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (!line[i]) continue; let k = 0, a = 0, b = 0, c = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const j = i + v * w + u; if (!line[j] && (dark[j] || !solid(j))) continue; k++; a += tmp[j * 3]; b += tmp[j * 3 + 1]; c += tmp[j * 3 + 2]; } fill[i * 3] = a / k; fill[i * 3 + 1] = b / k; fill[i * 3 + 2] = c / k; } }
  for (let i = 0; i < n; i++) if (line[i]) { const p = i * 4, k = air[i] < 13 ? 0.08 : Math.max(0, Math.min(1, (width[i] - 1.2) / 2.6)), s = [0.60, 0.67, 0.86]; for (let c = 0; c < 3; c++) d[p + c] = fill[i * 3 + c] * (1 - k + k * s[c]); }
}
