// A player for the flight of level 6, for tests and pictures: looks ahead, picks the calmest place, reacts `late` steps late and aims with `blur`.
import { FLY, solids } from '../js/sim/flight.js';

/** What to steer towards: tries many places and takes the one with the least trouble in the next moments. */
export function pilot({ late = 0, blur = 0, far = 1.5, roll = 0.5, seed = 1 } = {}) {
  let r = seed * 7919; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; }, q = []; let goal = { u: 0, y: 14 }, wait = 0, ask = 0;
  return w => {
    const p = w.p; if (--wait <= 0) { wait = 5; const R = w.room(p.s), top = Math.min(w.ceiling(p.s), 34), T = [0.12, 0.25, 0.4, 0.6, 0.85, 1.15, 1.5].filter(t => t <= far); let best = 1e9;
      const obs = [...w.around(p.s - 1, p.s + p.v * far + 6)], danger = (u, y, t) => { const s = p.s + p.v * t; let c = 0; for (const o of obs) if (s > o.s0 - 3 && s < o.s1 + 3) for (const b of solids(o, w.clock + t * 60, w.route.half(o.s))) { const du = Math.max(b[0] - u, 0, u - b[1]) - FLY.hw, dy = Math.max(b[2] - y, 0, y - b[3]) - FLY.hh, d = Math.max(du, dy); if (d < 2.2) c += d < 0.4 ? 900 : (2.2 - d) * 40; }
        for (const f of w.foes) { const fs = f.s + (f.d === null ? 0 : f.state === 'rush' ? p.v * t - 117 * t : p.v * t), ds = Math.abs(fs - s), fu = f.u + (f.state === 'rush' ? f.vu * 60 * t : 0), fy = f.y + (f.state === 'rush' ? f.vy * 60 * t : 0), d = Math.hypot(fu - u, fy - y); if (ds < 6 && d < f.r + 3) c += (f.r + 3 - d) * 90; }
        for (const e of w.eshots) { const n = t * 60, ds = e.s + (e.vs + p.v / 60) * n - s, d = Math.hypot(e.u + e.vu * n - u, e.y + e.vy * n - y); if (Math.abs(ds) < 7 && d < 5) c += (5 - d) * 110; } return c; };
      for (let i = 0; i < 90; i++) { const u = i === 0 ? p.u : -R + rnd() * 2 * R, y = i === 0 ? p.y : FLY.low + rnd() * (top - FLY.low); let c = Math.hypot(u - p.u, y - p.y) * 0.25 + Math.abs(y - 14) * 0.1; for (const t of T) { const k = 1 - Math.exp(-t * 7), mu = Math.max(-FLY.side * t, Math.min(FLY.side * t, u - p.u)), my = Math.max(-FLY.rise * t, Math.min(FLY.rise * t, y - p.y)); c += danger(p.u + mu * k, p.y + my * k, t) / (0.5 + t); if (c > best) break; }
        if (c > best) continue; const it = w.items.find(k => !k.got && k.s > p.s + 8 && k.s < p.s + 90); if (it) c += Math.min(40, Math.hypot(it.u - u, it.y - y)) * 0.7; else { const f = w.foes.filter(f => f.s > p.s + 15).sort((a, b) => a.s - b.s)[0]; if (f) c += Math.min(20, Math.hypot(f.u - u, f.y - y)) * 0.35; } if (c < best) { best = c; goal = { u: u + (rnd() - 0.5) * blur, y: y + (rnd() - 0.5) * blur }; } }
      ask = w.eshots.some(e => e.s - p.s < 16 && e.s > p.s && Math.hypot(e.u - p.u, e.y - p.y) < 5) && rnd() < roll ? 1 : 0; }
    const du = goal.u - p.u, dy = goal.y - p.y, now = { x: Math.abs(du) < 0.5 ? 0 : Math.max(-1, Math.min(1, du / 3)), y: Math.abs(dy) < 0.5 ? 0 : Math.max(-1, Math.min(1, dy / 3)), fire: true, roll: !!ask }; ask = 0; q.push(now); return q.length > late ? q.shift() : { x: 0, y: 0, fire: false, roll: false };
  };
}
