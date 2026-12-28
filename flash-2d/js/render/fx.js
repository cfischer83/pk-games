// Short-lived effects: sprite bursts, sparks, chunks, floating numbers, drifting ash.
export class Fx {
  constructor(assets) { this.a = assets; this.list = []; this.bits = []; this.nums = []; this.ash = Array.from({ length: 34 }, () => ({ x: Math.random() * 480, y: Math.random() * 224, z: 0.3 + Math.random() * 1.1, p: Math.random() * 9 })); }
  add(anim, x, y, o = {}) { if (this.a.has(anim)) this.list.push({ anim, x, y, t: 0, fps: this.a.anims[anim].fps || 14, life: this.a.length(anim), vx: 0, vy: 0, ...o }); }
  spray(x, y, n, cols, { v = 3, up = 1, g = 0.15, life = 28, size = 2 } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = v * (0.3 + Math.random()); this.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, g, t: 0, life: life * (0.6 + Math.random() * 0.8), c: cols[Math.floor(Math.random() * cols.length)], s: Math.random() < 0.4 ? size + 1 : size }); } }
  chunk(anim, frame, x, y, vx, vy) { this.list.push({ anim, frame, x, y, vx, vy, g: 0.22, t: 0, fps: 0, life: 70, rot: 0, spin: (Math.random() - 0.5) * 0.3 }); }
  /** Glass or brick flying out of a broken panel. */
  shatter(x, y, h, dir, cols) { for (let i = 0; i < 46; i++) { const b = { x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * h, vx: dir * (2 + Math.random() * 7), vy: (Math.random() - 0.65) * 5, g: 0.2, t: 0, life: 34 + Math.random() * 40, c: cols[i % cols.length], s: 1 + Math.floor(Math.random() * 3) }; this.bits.push(b); } }
  /** A burst of leaves from a curtain of creepers. */
  leaves(x, y, h, dir) { for (let i = 0; i < 22; i++) this.list.push({ anim: 'm.leaf', x: x + (Math.random() - 0.5) * 16, y: y + (Math.random() - 0.5) * h, vx: dir * (1 + Math.random() * 5.5), vy: (Math.random() - 0.7) * 3, g: 0.06, t: Math.floor(Math.random() * 20), fps: 12, life: 12 + Math.random() * 8, loop: true, rot: 0, spin: (Math.random() - 0.5) * 0.3 }); }
  number(n, x, y) { this.nums.push({ n, x, y, t: 0 }); }
  step() {
    for (const f of this.list) { f.t++; f.x += f.vx; f.y += f.vy; if (f.g) f.vy += f.g; if (f.spin) f.rot += f.spin; f.dead = f.fps ? f.t * f.fps / 60 >= f.life : f.t > f.life; } this.list = this.list.filter(f => !f.dead);
    for (const b of this.bits) { b.t++; b.x += b.vx; b.y += b.vy; b.vy += b.g; b.vx *= 0.98; } this.bits = this.bits.filter(b => b.t < b.life); if (this.bits.length > 420) this.bits.splice(0, this.bits.length - 420);
    for (const n of this.nums) { n.t++; n.y -= n.t < 14 ? 1.6 : 0.2; } this.nums = this.nums.filter(n => n.t < 44);
  }
  draw(ctx, cam, layer = 'front') {
    for (const f of this.list) if ((f.layer || 'front') === layer) this.a.draw(ctx, f.anim, f.frame ?? f.t * f.fps / 60, f.x - cam.x, f.y - cam.y, { flip: f.flip, rot: f.rot || 0, alpha: f.alpha ?? 1 });
    if (layer !== 'front') return;
    for (const b of this.bits) { ctx.fillStyle = b.c; const s = b.t > b.life * 0.6 ? 1 : b.s; ctx.fillRect(Math.round(b.x - cam.x), Math.round(b.y - cam.y), s, s); }
    for (const n of this.nums) this.a.text(ctx, n.n, n.x - cam.x, n.y - cam.y, { align: 'center' });
  }
  /** Ash and embers on the wind, in screen space. */
  drawAsh(ctx, cam, w, t, ash = 1) { for (const p of this.ash) { const x = (((p.x - cam.x * p.z * 0.8 - t * 26 * p.z) % (w + 20)) + w + 20) % (w + 20) - 10, y = (((p.y - cam.y * p.z * 0.8 + t * 9 * p.z + Math.sin(t * 1.3 + p.p) * 6) % 234) + 234) % 234 - 5; ctx.fillStyle = !ash ? (p.p > 6 ? '#ffffb6' : p.z > 0.9 ? '#dbffb6' : '#91b66d') : p.p > 7 ? '#ff9124' : p.z > 0.9 ? '#b6b6b6' : '#6d6d6d'; ctx.fillRect(Math.round(x), Math.round(y), p.z > 1.1 ? 2 : 1, 1); } }
}
