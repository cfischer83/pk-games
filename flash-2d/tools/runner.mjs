// Someone who runs flat out and jumps what is in the way: fire, thorns and holes. `react` is how many steps before
// reaching a thing he jumps; `miss` (0 to 1) is how often he does not see it in time.
export function runner({ react = 9, miss = 0, seed = 1 } = {}) {
  let hold = 0, r = seed * 7919 + 13; const rnd = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296, blind = new Map();
  const seen = k => { if (!blind.has(k)) blind.set(k, rnd() < miss); return !blind.get(k); };
  return w => {
    const p = w.player; if (hold > 0) { hold--; return { right: true, jump: true }; } if (!p.ground || !p.run) return { right: true };
    const v = Math.max(3, p.gs), near = v * react, foot = p.y + p.h, r = p.run;
    for (const o of w.objs) if ((o.type === 'flame' || o.type === 'spikes') && o.o.run === r) { const d = o.x - o.w / 2 - p.x; if (d > 0 && d < near + 6 && Math.abs(o.y - foot) < 60 && seen(o)) { hold = 20; return { right: true, jump: true }; } }
    const end = r.len - p.s; if (!r.next && end < v * 4 && end > 0 && r.ty[r.ty.length - 1] > -0.25 && !w.level.tubes.some(t => Math.abs(t.px[0] - r.px.at(-1)) < 60) && seen(r)) { hold = 20; return { right: true, jump: true }; }
    return { right: true };
  };
}
