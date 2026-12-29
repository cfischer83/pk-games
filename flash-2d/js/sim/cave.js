// Caves: rooms cut out of solid rock. A level lists rectangles; where they touch or overlap they are one space. From
// them come the walls, the ceilings (with the corners knocked off) and a floor wherever a room's bottom has rock under it.
const uniq = a => [...new Set(a)].sort((p, q) => p - q);
const find = (a, v) => { let lo = 0, hi = a.length - 1; if (v < a[0] || v >= a[hi]) return -1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= v) lo = m; else hi = m; } return lo; };

export class Cave {
  constructor(rooms) {
    this.rooms = rooms; const X = this.xs = uniq(rooms.flatMap(r => [r.x0, r.x1])), Y = this.ys = uniq(rooms.flatMap(r => [r.y0, r.y1])), nx = this.nx = X.length - 1, ny = Y.length - 1;
    this.cell = new Uint8Array(nx * ny); for (const r of rooms) { const a = X.indexOf(r.x0), b = X.indexOf(r.x1), c = Y.indexOf(r.y0), d = Y.indexOf(r.y1); for (let j = c; j < d; j++) for (let i = a; i < b; i++) this.cell[j * nx + i] = 1; }
    const at = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && this.cell[j * nx + i] === 1;
    this.walls = []; this.ceils = []; this.floors = [];
    // side: which way the open air is (1: to the right of the wall)
    for (let i = 0; i <= nx; i++) { let cur = null; for (let j = 0; j <= ny; j++) { const l = at(i - 1, j), r = at(i, j), k = l === r ? 0 : r ? 1 : -1; if (cur && cur.side !== k) { this.walls.push(cur); cur = null; } if (k) { if (!cur) cur = { x: X[i], y0: Y[j], side: k }; cur.y1 = Y[j + 1]; } } }
    for (let j = 0; j <= ny; j++) { let c = null, f = null; for (let i = 0; i <= nx; i++) { const u = at(i, j - 1), d = at(i, j);
      if (d && !u) { if (!c) c = { y: Y[j], x0: X[i] }; c.x1 = X[i + 1]; } else if (c) { this.ceils.push(c); c = null; }
      if (u && !d) { if (!f) f = { y: Y[j], x0: X[i] }; f.x1 = X[i + 1]; } else if (f) { this.floors.push(f); f = null; } } }
    // Corners under the ceiling, cut off at 45 degrees: cl and cr are how far in from each end
    for (const c of this.ceils) { const wl = this.walls.find(w => w.side === 1 && w.x === c.x0 && w.y0 === c.y), wr = this.walls.find(w => w.side === -1 && w.x === c.x1 && w.y0 === c.y), W = c.x1 - c.x0;
      const cut = w => w ? Math.floor(Math.min(58, W * 0.42, (w.y1 - w.y0) * 0.45)) : 0; c.cl = cut(wl); c.cr = cut(wr); if (wl) wl.cut = c.cl; if (wr) wr.cut = c.cr; }
    this.corners = this.ceils.filter(c => c.cl || c.cr);
  }
  /** How far the ceiling c hangs below its own line at x. */
  static dip(c, x) { return Math.max(0, c.cl - (x - c.x0), c.cr - (c.x1 - x)); }
  open(x, y) {
    const i = find(this.xs, x), j = find(this.ys, y); if (i < 0 || j < 0 || !this.cell[j * this.nx + i]) return false;
    for (const c of this.corners) if (y >= c.y && y < c.y + 58 && x >= c.x0 && x <= c.x1 && y < c.y + Cave.dip(c, x)) return false;
    return true;
  }
  /** First rock below or above an open point. */
  below(x, y) { const i = find(this.xs, x); if (i < 0) return null; let j = find(this.ys, y - 0.01); if (j < 0 || !this.cell[j * this.nx + i]) return null; while (j < this.ys.length - 1 && this.cell[j * this.nx + i]) j++; return this.ys[j]; }
  above(x, y) { const i = find(this.xs, x); if (i < 0) return null; let j = find(this.ys, y - 0.01); if (j < 0 || !this.cell[j * this.nx + i]) return null; while (j >= 0 && this.cell[j * this.nx + i]) j--; const t = this.ys[j + 1], c = this.ceils.find(q => q.y === t && x >= q.x0 && x <= q.x1); return t + (c ? Cave.dip(c, x) : 0); }
}

/** Is x, y inside rock or ground? (Cave levels; the others only have ground.) */
export function rockAt(level, x, y) {
  if (!level.cave.open(x, y)) return true;
  for (const r of level.runs) { if (!r.deep || x < r.minX || x > r.maxX || y < r.minY) continue; const s = r.yAt(x); if (s !== null && y > s + 2 && y < s + r.deepAt(x) + 2) return true; }
  for (const b of level.blocks) if (x > b.x && x < b.x + b.w && y > b.y + 2 && y < b.y + b.h) return true;
  return false;
}

/** How far along the level's path a point is: the nearest place on it, looking a little way either side of `near`. */
export class Way {
  constructor(pts) { this.pts = pts; this.s = [0]; for (let i = 1; i < pts.length; i++) this.s.push(this.s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); this.len = this.s.at(-1); }
  at(s) { let i = 1; while (i < this.s.length - 1 && this.s[i] < s) i++; const k = Math.max(0, Math.min(1, (s - this.s[i - 1]) / (this.s[i] - this.s[i - 1] || 1))), a = this.pts[i - 1], b = this.pts[i]; return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: Math.sign(b[0] - a[0]), dy: Math.sign(b[1] - a[1]), steep: Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) }; }
  along(x, y, near = null, reach = 900) {
    let best = near ?? 0, d = 1e9; for (let i = 1; i < this.pts.length; i++) { if (near !== null && (this.s[i] < near - reach || this.s[i - 1] > near + reach)) continue; const [ax, ay] = this.pts[i - 1], [bx, by] = this.pts[i], l = this.s[i] - this.s[i - 1] || 1, k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (l * l))), q = Math.hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k); if (q < d) { d = q; best = this.s[i - 1] + l * k; } }
    this.off = d; return best;      // off: how far from the path
  }
}
