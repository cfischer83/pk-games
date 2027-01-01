// Draws what moves in level 5: traffic, steps of light, awnings, hoops, red locks, barriers and the tram (js/sim/city.js). Art: tools/art/sprites/rush.js
const mod = (a, n) => ((a % n) + n) % n;
const at = (A, n, t) => t * (A.anims[n]?.fps || 8) / 60;

/** Behind the ground: cars come out from behind the quay walls. The tram's rail as well. */
export function cityBack(g, A, w, cam, W, H, t) {
  const R = w.level.track; if (R && R.x1 > cam.x && R.x0 < cam.x + W && Math.abs(R.y + 60 - cam.y - H / 2) < H) for (let x = Math.max(R.x0 - 40, Math.floor((cam.x - R.x0) / 64) * 64 + R.x0); x < Math.min(R.x1 + 40, cam.x + W); x += 64) A.draw(g, 'tram.rail', 0, x - cam.x, R.y + 54 - cam.y);
  for (const o of w.solids) if (o.type === 'car' && o.x > cam.x - 60 && o.x < cam.x + W + 60 && o.y > cam.y - 40 && o.y < cam.y + H + 40) A.draw(g, o.anim, at(A, o.anim, t * 60 + o.o.ph), o.x - cam.x, o.y - cam.y, { flip: o.face < 0 });
}
/** Solids that are not simply one sprite. Returns true if it was one of them. */
export function citySolid(g, A, o, cam, t) {
  const x = o.x - cam.x, y = o.y - cam.y;
  if (o.type === 'car') return true;
  if (o.type === 'holo') { A.draw(g, o.anim, at(A, o.anim, o.animT), x, y); return true; }
  if (o.type === 'tram') { A.draw(g, 'tram', at(A, 'tram', Math.abs(o.v) > 0.1 ? t * 60 : 0), x, y + (Math.abs(o.v) > 1 && Math.floor(t * 9) % 7 === 0 ? 1 : 0)); return true; }
  if (o.type === 'barrier') {
    const n = o.open ? 'barrier.fall' : 'barrier.beam', f = o.open ? o.open / 18 * (A.length(n) - 1) : at(A, n, t * 60), a = A.anims[n], q = A.frame(n, f); A.draw(g, 'barrier.cap', 0, x, y + 2); A.draw(g, 'barrier.cap', 0, x, y + o.hh - 14, { sy: -1 });
    if (q) for (let k = 6; k < o.hh - 16; k += 32) { const h = Math.min(32, o.hh - 16 - k); g.drawImage(A.images[a.img], q[0], q[1], q[2], Math.min(q[3], h), Math.round(x) - q[4], Math.round(y) + k - q[5], q[2], Math.min(q[3], h)); }
    return true;
  }
  return false;
}
export function cityThing(g, A, o, cam, t) {
  const x = o.x - cam.x, y = o.y - cam.y;
  if (o.type === 'hoop') { A.draw(g, 'hoop.back', at(A, 'hoop.back', t * 60), x, y); return true; }
  if (o.type === 'awning') { A.draw(g, o.anim, at(A, o.anim, o.animT), x, y); return true; }
  return o.type === 'lock';
}
/** In front of Flash: the near half of each hoop, and the locks on their barriers. */
export function cityFront(g, A, w, cam, W, H, t) {
  for (const o of w.objs) { if (o.type !== 'hoop' && o.type !== 'lock' || o.x < cam.x - 60 || o.x > cam.x + W + 60 || o.y < cam.y - 60 || o.y > cam.y + H + 60) continue; const n = o.type === 'hoop' ? 'hoop.front' : o.anim; A.draw(g, n, at(A, n, o.type === 'hoop' ? t * 60 : o.animT), o.x - cam.x, o.y - cam.y); }
}
/** A swarm drone; in a dart it points where it flies. */
export function gnat(g, A, e, cam, t) { const flick = e.state === 'warn' && Math.floor(e.st / 4) % 3 === 0; A.draw(g, e.anim, at(A, e.anim, e.animT + e.slot * 7), e.x - cam.x, e.y - cam.y, { flip: e.face < 0, rot: e.rot || 0, white: flick }); }

/** What to press at a red lock, in words and keys. `P(action)` names the key or button of whatever is being used right now. */
export const ASK = {
  flylock: P => ['The red lock holds the barrier', ['Hold', P('jump'), 'and shoot it']],
  charged: P => ['Never touch a drone that sparks: shoot it', ['Press', P('shoot')]],
  stand: P => ['The red lock only opens for your laser', ['Press', P('shoot')]],
  jump: P => ['The red lock is up high', ['Jump with', P('jump'), 'and fire with', P('shoot')]],
  duck: P => ['The red lock is down low', ['Hold', P('down'), 'and fire with', P('shoot')]],
};
