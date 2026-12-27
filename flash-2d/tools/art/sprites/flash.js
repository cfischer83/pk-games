// Flash: frames taken from img/flash-sprite.png (cleaned, snapped to MD levels) plus new poses drawn in the same style.
import { Bmp, C, Sheet, md, snap } from './lib.js';

const W = 96, H = 80, AX = 44, AY = 44;          // every working frame is W x H with the anchor here
// source rects [x, y, w, h, ax, ay]
const SRC = {
  idle: [[17, 34, 37, 45, 23, 25]],
  bored: [[103, 34, 40, 45, 23, 25], [173, 34, 40, 45, 23, 25], [243, 34, 40, 45, 23, 25], [313, 34, 39, 45, 23, 25]],
  lookup: [[399, 34, 37, 45, 23, 25]],
  crouch: [[480, 46, 39, 33, 25, 13]],
  spring: [[574, 30, 29, 52, 15, 27]],
  run: [[16, 127, 41, 43, 27, 23], [84, 125, 45, 43, 30, 23], [154, 126, 43, 44, 29, 24], [225, 127, 43, 43, 29, 23], [293, 125, 48, 43, 31, 23], [366, 126, 45, 44, 29, 24]],
  skid: [[456, 126, 37, 44, 20, 24], [525, 126, 38, 44, 21, 24]],
  balance: [[445, 214, 38, 47, 24, 27], [517, 214, 37, 47, 24, 27]],
  sprint: [[10, 310, 48, 42, 34, 22], [80, 310, 48, 42, 34, 22], [150, 310, 48, 42, 34, 22], [220, 310, 48, 42, 34, 22]],
  ball: [[26, 408, 29, 30, 14, 15], [96, 408, 30, 29, 15, 14], [167, 408, 29, 30, 14, 15], [236, 409, 30, 29, 15, 14], [306, 408, 30, 30, 15, 15]],
  push: [[384, 402, 37, 41, 23, 21], [454, 401, 37, 42, 23, 22], [523, 402, 38, 41, 24, 21], [595, 401, 36, 42, 22, 22]],
  hurt: [[20, 587, 41, 34, 20, 14], [90, 587, 40, 33, 20, 13]],
  dead: [[269, 571, 36, 52, 18, 32]],
  fall: [[539, 485, 41, 47, 20, 24]],
};

export async function build({ loadImage, log, args }) {
  const sheetImg = Bmp.from(await loadImage('img/flash-sprite.png'));
  const F = {};
  for (const [name, list] of Object.entries(SRC)) F[name] = list.map(([x, y, w, h, ax, ay]) => {
    const b = new Bmp(W, H); b.blit(sheetImg.crop(x, y, w, h), AX - ax, AY - ay); b.snapMD(); b.despeckle(1); return b; });

  // ---------------------------------------------------------------- new poses
  const K = md('012'), n = snap(C('#24486c')), N = snap(C('#6c90b4')), Hh = md('567'), cy = md('267'), cy2 = md('577'), wh = md('777');
  const grey = snap(C('#909090')), greyL = snap(C('#b4b4b4')), BLK = C('#000000');
  const blueD = snap(C('#2424d8')), blueL = snap(C('#6c6cfc')), sky = md('567'), blueS = snap(C('#000090'));
  const isSteel = c => c === n || c === N;
  /** take the robot arm off a frame; arm pixels lying over the body become body grey, the rest transparent */
  function removeArm(src) {
    const b = src.clone(), mark = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) if (isSteel(b.d[i])) mark[i] = 1;
    for (let pass = 0; pass < 2; pass++) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (mark[i] || !b.d[i]) continue;
      const k = mark[i - 1] + mark[i + 1] + mark[i - W] + mark[i + W]; if (k >= 3) mark[i] = 1; }
    const hit = (x, y, dx, dy) => { for (let s = 1; s <= 3; s++) { const a = x + dx * s, c = y + dy * s; if (!b.in(a, c)) return 0; const i = c * W + a; if (mark[i]) continue; return b.d[i] ? 1 : 0; } return 0; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!mark[i]) continue;
      const k = hit(x, y, 1, 0) + hit(x, y, -1, 0) + hit(x, y, 0, 1) + hit(x, y, 0, -1); b.d[i] = k >= 3 ? grey : 0; }
    return b.despeckle(8);
  }
  // arm cannon, drawn relative to the anchor. Muzzle centre = anchor + (25, -2)
  const CANNON = [
    '................KKKKKKKKK.KKK..',
    '...............KNHHHNNNNNKHNNK.',
    '..........KKKKKNHNNNNNNNNKNNNKc',
    '......KKKKNHHNKNNcccccnnnKNNnKC',
    '...KKKNHHNNNNnKnnnnnnnnnnKnnnKc',
    '..KNHHNNNnnnnnKnnnnnnnnnnKnnnK.',
    '.KNHNNNnnnKKKKKKKKKKKKKKK.KKK..',
    '.KNNNnnnKK.....................',
    '.KNnnnnK.......................',
    '..KnnnK........................',
    '...KKK.........................'];
  const CPAL = { K, n, N, H: Hh, c: cy, C: cy2, w: wh };
  function cannon(b, { dx = 0, dy = 0, flash = 0 } = {}) {
    const m = Bmp.map(CANNON, CPAL); const ox = AX - 5 + dx, oy = AY - 5 + dy;
    if (flash) m.recolor(new Map([[cy2, wh], [cy, cy2]]));       // idle muzzle: dim glow
    b.blit(m, ox, oy);
    if (flash) { const mx = ox + 31, my = oy + 3; b.px(mx, my, wh); b.px(mx, my - 1, cy2); b.px(mx, my + 1, cy2); b.px(mx + 1, my, cy2); b.px(mx, my - 2, cy); b.px(mx, my + 2, cy); b.px(mx - 1, my - 3, cy); b.px(mx - 1, my + 3, cy); }
    return b;
  }
  const shoot = (src, o) => cannon(removeArm(src), o);
  F.shoot_stand = [shoot(F.idle[0], { flash: 0 }), shoot(F.idle[0], { dx: -2, flash: 1 })];
  F.shoot_run = F.run.map((f, i) => shoot(f, { flash: i % 2 }));
  F.shoot_sprint = F.sprint.map((f, i) => shoot(f, { flash: i % 2 }));
  F.shoot_air = [shoot(F.run[1], { flash: 0 }), shoot(F.run[1], { dx: -2, flash: 1 })];
  F.shoot_crouch = [shoot(F.crouch[0], { dy: 14, flash: 0 })];

  // spindash: the ball smeared along its rotation, squashed a little
  const polar = (src0, fn) => { const o = new Bmp(W, H); o.each((x, y) => { const dx = x - AX + 0.5, dy = y - AY + 0.5; return fn(dx, dy, Math.hypot(dx, dy), Math.atan2(dy, dx), x, y) || undefined; }); return o; };
  const samp = (src, r, th) => src.get(Math.floor(AX + r * Math.cos(th)), Math.floor(AY + r * Math.sin(th)));
  const g48 = md('222'), g6d = md('333'), g91 = md('444'), gb6 = md('555'), gda = md('666'), red = md('700');
  F.spindash = [0, 1, 2, 3].map(i => { const ph = i * 1.75; const TAU = Math.PI * 2;
    const arc = (th, start, len) => { let d = ((th - ph - start) % TAU + TAU) % TAU; return d < len ? d / len : -1; };   // 0 = tail end .. 1 = leading end
    return polar(null, (dx, dy0) => { const dy = (dy0 - 1.5) / 0.9, r = Math.hypot(dx, dy), th = Math.atan2(dy, dx) + r * 0.07; if (r > 13.6) return 0;
      const lit = (-dx - dy) / 14;                                   // upper-left is lit
      if (r > 12.4) { const a = arc(th, 0.3, 1.9); if (a >= 0) return a > 0.82 ? red : a > 0.35 ? blueD : blueS; return lit > 0.25 ? g6d : g48; }
      if (r > 8.6) { for (const s0 of [2.6, 4.4, 0.6]) { const a = arc(th, s0, 0.95); if (a >= 0 && r > 9.3 && r < 11.9) return a > 0.45 ? BLK : a > 0.2 ? g48 : g6d; }
        const a = arc(th, 0.3, 1.9); if (a >= 0.3 && r > 11.2) return blueD;
        return lit > 0.35 ? gda : lit > -0.2 ? gb6 : g91; }
      if (r > 4.2) { const a = arc(th, 1.4, 1.5); if (a >= 0 && r > 5.4 && r < 7.6) return a > 0.4 ? wh : gda; const a2 = arc(th, 4.2, 1.2); if (a2 >= 0 && r > 5.4 && r < 7.6) return a2 > 0.4 ? g6d : g91;
        return lit > 0.3 ? gb6 : g91; }
      const a = arc(th, 1.4, 2.6); return a >= 0 ? gda : gb6; }); });

  // homing: ball inside a sharp wind cone, apex forward
  
  F.homing = [0, 2].map((bi, i) => { const o = new Bmp(W, H);
    const hw = x => x >= 4 ? Math.max(0, (23 - x) * 0.86) : 16.3 - (4 - x) * 0.12;
    for (let x = -30; x <= 23; x++) for (let y = -17; y <= 17; y++) { const h = hw(x); const ay = Math.abs(y + 0.5); if (ay > h) continue; const r = Math.hypot(x, y);
      const e = h - ay;                                   // distance in from the cone edge
      let c = 0;
      if (x >= 2) { if (r < 13) continue; c = e < 1.2 ? wh : e < 2.6 ? sky : ((x + y + i) & 1) ? blueL : (e < 4.5 ? sky : 0); if (x > 17) c = e < 1.2 || x > 20 ? wh : sky; }
      else { // trailing streaks: bands that break up toward the tail
        const band = Math.round((y + 17) / 3.4); const on = Math.abs(((y + 17) / 3.4) - band) < 0.2; if (!on) continue;
        const seed = (band * 7 + i * 5) % 11; const len = 9 + seed * 1.6; if (-x > len) continue; const t = -x / len;
        if (r < 13) continue; c = t < 0.3 ? sky : t < 0.65 ? blueL : (((x + band) & 1) ? blueD : 0); if (e < 1.2 && t < 0.5) c = wh; }
      if (c) o.px(AX + x, AY + y, c); }
    o.blit(F.ball[bi], 0, 0); return o; });

  // victory: the robot fist comes up in front of him
  function limb(pts, rad) { const o = new Bmp(W, H);
    for (let i = 0; i + 1 < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n2 = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let k = 0; k <= n2; k++) { const t = k / n2; o.ellipse(AX + x0 + (x1 - x0) * t, AY + y0 + (y1 - y0) * t, rad, rad, n); } }
    const src = o.clone(); o.each((x, y, c) => { if (!c) return; if (!src.get(x - 1, y) || !src.get(x, y - 1)) return N; });
    return o; }
  const victory = (lift, glint) => { const b = removeArm(F.idle[0]);
    const arm = limb([[-2, 3], [9, 5], [15, -9 - lift]], 1.6);
    const fx = AX + 16, fy = AY - 13 - lift; arm.ellipse(fx, fy, 3.2, 3.2, n); arm.ball(fx, fy, 3.2, 3.2, [n, n, N, N, Hh]);
    arm.hline(fx - 2, fx + 2, fy + 3, n); arm.px(fx + 1, fy + 1, K); arm.px(fx - 1, fy + 1, K);          // knuckle lines
    arm.ellipse(AX + 9, AY + 5, 2, 2, N); arm.px(AX + 9, AY + 4, Hh);                                   // elbow joint
    arm.outline(K); b.blit(arm, 0, 0);
    if (glint) { const gx = fx + 5, gy = fy - 4; for (const [dx, dy, c] of [[0, 0, wh], [1, 0, cy2], [-1, 0, cy2], [0, 1, cy2], [0, -1, cy2], [2, 0, cy], [-2, 0, cy], [0, 2, cy], [0, -2, cy]]) b.px(gx + dx, gy + dy, c); }
    return b; };
  F.victory = [victory(-3, 0), victory(0, 0), victory(1, 1)];

  const sh = new Sheet('flash', 512); sh.marks = 20; sh.scale = 5; sh.maxW = 300;
  const add = (name, frames, fps, loop = true, extra = null) => sh.add('flash.' + name, frames.map(b => [b, AX, AY]), { fps, loop, extra });
  add('idle', F.idle, 1);
  add('bored', F.bored, 4, true, { loopStart: 2 });            // frames 2-3 are the loop marked on the source sheet
  add('lookup', F.lookup, 1);
  add('crouch', F.crouch, 1);
  add('run', F.run, 12);
  add('sprint', F.sprint, 16);
  add('ball', F.ball.slice(0, 4), 16);
  add('skid', F.skid, 8);
  add('push', F.push, 6);
  add('balance', F.balance, 4);
  add('hurt', F.hurt, 8);
  add('dead', F.dead, 1, false);
  add('spring', F.spring, 1);
  add('fall', F.fall, 1);
  add('spindash', F.spindash, 20);
  add('homing', F.homing, 16);
  add('victory', F.victory, 6, false);
  add('shoot_stand', F.shoot_stand, 12, false);
  add('shoot_run', F.shoot_run, 12);
  add('shoot_sprint', F.shoot_sprint, 16);
  add('shoot_air', F.shoot_air, 12, false);
  add('shoot_crouch', F.shoot_crouch, 1);
  if (args && args[2] === 'dbg') { F.dbg = [...F.run, ...F.sprint, F.idle[0], F.crouch[0]].map(removeArm); add('dbg_noarm', F.dbg, 1); }
  return sh;
}
