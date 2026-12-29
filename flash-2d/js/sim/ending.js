// The closing scene of level 3. Nobody has the controls: the keeper sleeps, a blue light comes up from the right, Zean, Foxina
// and Keenara walk up to Flash, he greets them, and the four of them go on into the light.
const WALK = 1.08, PACE = WALK * 0.75, sign = v => v < 0 ? -1 : 1;
const TEAM = ['zean', 'foxina', 'keenara'];

export class Ending {
  constructor(w) { Object.assign(this, { t: 0, glow: 0, phase: 'wait', n: 0, floor: w.boss.floor, actors: [], flash: { n: 'flash.idle', t: 0 } }); w.player.frozen = true; w.pshots.length = 0; w.emit('ending', w.player); }
  go(ph) { this.phase = ph; this.n = 0; }
  say(a, anim) { if (a.anim !== anim) { a.anim = anim; a.animT = 0; } }
  /** Flash himself. */
  act(n) { if (this.flash.n !== n) this.flash = { n, t: 0 }; }
  step(w) {
    const p = w.player, L = w.lock.x, W = w.viewW, at = L + W * (W < 380 ? 0.8 : 0.75), gap = W < 380 ? 46 : 50; this.t++; this.n++; const tick = n => n === 'flash.walk' ? PACE : n.endsWith('.walk') ? WALK : 1;      // at 20 frames a second Flash's walk is drawn for 4 px a frame, the others' for 3
    this.flash.t += tick(this.flash.n); for (const a of this.actors) a.animT += tick(a.anim);
    const glow = this.phase === 'go' ? 1 : this.phase === 'wait' ? (this.n > 90 ? 0.4 : 0.1) : 0.65; this.glow += Math.max(-0.004, Math.min(0.004, glow - this.glow));
    p.y = this.floor - p.h; p.ball = false; p.angle = 0; p.gs = p.vx = p.vy = 0;
    const walk = (x, v = WALK) => { const d = x - p.x; if (Math.abs(d) < v) { p.x = x; return true; } p.x += sign(d) * v; p.face = sign(d); this.act('flash.walk'); return false; };
    switch (this.phase) {
      case 'wait': if (walk(at)) { p.face = this.n < 150 ? sign(w.boss.x - p.x) : 1; this.act('flash.idle'); if (this.n > 250) { this.go('arrive'); this.actors = TEAM.map((name, i) => ({ name, x: L - 40 - i * gap, y: this.floor - 20, face: 1, stop: at - gap - i * gap, anim: name + '.walk', animT: i * 9 })); } } break;
      case 'arrive': { let all = true; for (const a of this.actors) { const d = a.stop - a.x; if (d > WALK) { a.x += WALK; all = false; } else { a.x = a.stop; this.say(a, a.name + '.idle'); } } if (this.actors[0].x > at - 150) p.face = -1; if (all) this.go('greet'); break; }
      case 'greet':
        if (this.n === 24) this.say(this.actors[0], 'zean.greet'); if (this.n === 58) { this.act('flash.nod'); w.emit('nod', p); } if (this.n === 84) this.say(this.actors[1], 'foxina.greet'); if (this.n === 104) this.say(this.actors[2], 'keenara.greet');
        if (this.n === 150) { this.act('flash.idle'); p.face = 1; } if (this.n > 186) this.go('go'); break;
      case 'go':
        if (this.n > 6) { p.x += WALK; p.face = 1; this.act('flash.walk'); } this.actors.forEach((a, i) => { if (this.n > 22 + i * 13) { a.x += WALK; this.say(a, a.name + '.walk'); } });
        if (this.actors.at(-1).x > L + W + 40 && !w.won) { w.win(); w.won = 90; } break;
    }
  }
}
