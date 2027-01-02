// The way through the streets for the flight of level 6. The city is a grid of blocks; the route runs along its streets from crossing to
// crossing and rounds the corners. Everything in the flight is placed by three numbers:
//   s = how far along the way,  u = left (-) or right (+) of its middle,  y = height above the street.
// In the world x is to the right, y up and z ahead, towards the Tower. No drawing here: the tests use it too.
export const BLOCK = 130, STREET = 23;      // from crossing to crossing; half the width of a street, wall to wall
const TURN = 176;                           // length of a corner
/** How far before the crossing a corner starts (and behind it ends). */
const REACH = (() => { let d = 0, h = 0; for (let i = 0; i < TURN; i++) { const k = Math.PI / 2 / TURN * (1 - Math.cos(2 * Math.PI * (i + 0.5) / TURN)); h += k / 2; d += Math.cos(h); h += k / 2; } return d; })();
const lerp = (a, b, k) => a + (b - a) * k, soft = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

export class Route {
  /** from: { col, row } the crossing to start at, heading for the Tower. legs: ['ahead', n] or ['left', n] / ['right', n]: turn, then n blocks on. */
  constructor({ from, legs, width = [], height = [], speed = [] }) {
    const X = [], Z = [], H = []; let x = from.col * BLOCK, z = from.row * BLOCK, h = 0; this.corners = []; this.nodes = [];
    const add = (n, turn) => { for (let i = 0; i < n; i++) { X.push(x); Z.push(z); H.push(h); const k = turn ? turn * Math.PI / 2 / n * (1 - Math.cos(2 * Math.PI * (i + 0.5) / n)) : 0; h += k / 2; x += Math.sin(h); z += Math.cos(h); h += k / 2; } };
    legs.forEach(([way, n], i) => {
      const next = legs[i + 1], turn = way === 'left' ? -1 : way === 'right' ? 1 : 0;
      if (turn) { this.corners.push({ s: X.length, len: TURN, turn }); add(TURN, turn); h = Math.round(h / (Math.PI / 2)) * Math.PI / 2; }
      let L = n * BLOCK - (turn ? REACH : 0) - (next ? REACH : 0), whole = Math.max(0, Math.floor(L)); this.nodes.push({ s: X.length, way, n }); add(whole, 0);
      x += Math.sin(h) * (L - whole); z += Math.cos(h) * (L - whole);      // the fraction of a step left over: too small to see
    });
    this.X = Float32Array.from(X); this.Z = Float32Array.from(Z); this.H = Float32Array.from(H); this.len = X.length - 1; this.end = { x, z, h };
    this.width = width; this.height = height; this.speed = speed;
  }
  /** Place and direction at s. Left of the start and past the end the way goes on straight. */
  at(s, o = {}) {
    const n = this.len; if (s < 0 || s >= n) { const i = s < 0 ? 0 : n, h = this.H[i], d = s - i; o.x = this.X[i] + Math.sin(h) * d; o.z = this.Z[i] + Math.cos(h) * d; o.h = h; }
    else { const i = Math.floor(s), k = s - i; o.x = lerp(this.X[i], this.X[i + 1], k); o.z = lerp(this.Z[i], this.Z[i + 1], k); o.h = lerp(this.H[i], this.H[i + 1], k); }
    o.y = this.alt(s); return o;
  }
  /** A point beside the way, in the world: writes x, y, z. */
  point(s, u, y, o = {}) { this.at(s, o); const c = Math.cos(o.h), n = Math.sin(o.h); o.x += c * u; o.z -= n * u; o.y += y; return o; }
  /** The other way round: where a point of the world lies along the way, close to s. Writes s and u. */
  local(x, z, s, o = {}) { for (let i = 0; i < 4; i++) { const q = this.at(s, o), a = x - q.x, b = z - q.z, n = Math.sin(q.h), c = Math.cos(q.h); s += Math.max(-12, Math.min(12, a * n + b * c)); o.u = a * c - b * n; } o.s = s; return o; }
  /** [[s, value], ...] with soft steps in between. */
  curve(list, s, none) { if (!list.length) return none; let a = list[0]; for (const b of list) { if (b[0] > s) return b === a ? b[1] : lerp(a[1], b[1], soft((s - a[0]) / (b[0] - a[0]))); a = b; } return a[1]; }
  /** Half the free width at s, the height of the way over the street, and the cruising speed. */
  half(s) { return this.curve(this.width, s, STREET); }
  alt(s) { return this.curve(this.height, s, 0); }
  pace(s) { return this.curve(this.speed, s, 60); }
  turning(s) { return this.corners.find(c => s > c.s - 20 && s < c.s + c.len + 10) ?? null; }
  /** Distance from a point on the ground to the way, and where along it. Coarse: good to about two metres. */
  near(x, z, from = 0, to = this.len) { let best = 1e9, at = 0; for (let i = from; i <= to; i += 4) { const d = (this.X[i] - x) ** 2 + (this.Z[i] - z) ** 2; if (d < best) { best = d; at = i; } } return { d: Math.sqrt(best), s: at }; }
}
