// What the two cave levels (3 and 4) are built with.
export const HALL = 176;      // usual height of a passage: the roof stays in the picture

/** Tools for a level dug out of rock. `deep` on what is returned is the style of the ground from here on ('deck2': the blue depths). */
export function caveTools(L) {
  const C = { deep: 'deck' };
  /** A stretch of cave floor with a passage dug along it. */
  C.road = (x, y, fn, h = HALL, o = {}) => { const r = L.run(x, y, { fill: 'mass', style: C.deep }); fn(r); L.tunnel(r, h, o); return r; };
  /** Poison in a hollow, w wide, level with a floor at y. */
  C.pool = (x, y, w, h = HALL, d = 44) => { L.room(x, y - h, x + w, y + d); L.put('poison', x + w / 2, y + 8, { w, d }); };
  /** The same with a roof that comes down to `low` around some points: [x, half width] each, or [x, half width, how low]. */
  C.lowpool = (x, y, w, h, low, spots) => { L.room(x, y - Math.min(110, low), x + w, y + 44); L.put('poison', x + w / 2, y + 8, { w, d: 44 }); let a = x; for (const [c, r, l = low] of spots) { if (c - r > a) L.room(a, y - h, c - r, y); L.room(c - r, y - l, c + r, y); a = c + r; } if (a < x + w) L.room(a, y - h, x + w, y); };
  C.stal = (x, y, o = {}) => L.put('stal', x, y - 60, { roof: true, ...o });
  /** Steam out of the floor, or down from the roof. */
  C.jet = (x, y, o = {}) => L.put('steam', x, y - 40, o.dir === 'down' ? { roof: true, ...o } : { floor: true, ...o });
  /** Steam out of a wall, across a shaft. dir: which way it blows. */
  C.sidejet = (x, y, dir, o = {}) => L.put('steam', x, y, { dir, ...o });
  C.on = (type, x, y, o = {}) => L.put(type, x, y - 30, { floor: true, ...o });
  C.mark = (n, x, y, flip = false) => L.put('prop', x, y, { n: 'c.' + n, flip });
  C.bolt = (x, y) => L.put('bolt', x, y - 30);
  C.ledge = (x, y, w, h = 40) => L.slab(x, y, w, h, { style: C.deep });
  /** A thin ledge: it can be jumped through from below. */
  C.shelf = (x, y, w) => L.shelf(x, y, w, { style: C.deep, fill: 22 });
  /** A passage towards the left, given the way it is walked: x, y is its right end, steps are [how far, how much higher]. Returns the left end. */
  C.left = (x, y, steps, h = HALL, o = {}) => { const w = steps.reduce((a, s) => a + s[0], 0), up = steps.reduce((a, s) => a + s[1], 0), r = C.road(x - w, y - up, q => { for (const [dx, dy] of [...steps].reverse()) if (dy) q.to(dx, dy); else q.flat(dx); }, h, o); return { x: x - w, y: y - up, run: r }; };
  return C;
}
