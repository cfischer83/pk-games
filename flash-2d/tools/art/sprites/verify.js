// Checks the built atlas: npx electron tools/canvas.mjs tools/art/sprites/verify.js
export default async ({ loadImage, canvas, log, fs }) => {
  const atlas = JSON.parse(fs.readFileSync('img/sprites/atlas.json', 'utf8')); let bad = 0; const err = m => { bad++; log('FAIL ' + m); };
  const need = { flash: 'idle bored:4 lookup crouch run:6 sprint:4 ball:4 spindash:4 skid:2 push:4 balance:2 hurt:2 dead spring fall homing:2 victory:2 shoot_stand:2 shoot_run:6 shoot_sprint:4 shoot_air:2 shoot_crouch',
    '': 'crawler.move:4 sentry.walk:4 sentry.aim:2 sentry.fire:2 bulwark.move:4 bulwark.turn bulwark.stun:2 mine.off:2 mine.warn:2 mine.on:4 hornet.fly:4 diver.hover:4 diver.dive:2 bomber.fly:4 bomber.drop:2 bomb.fall:2 drone.shot:2 ' +
      'wizard.idle:4 wizard.taunt:4 wizard.cast:3 wizard.castup:3 wizard.tired:4 wizard.hurt wizard.vanish:6 wizard.defeat:6 orb.fly:4 orb.big:4 rain.fall:4 rain.mark:2 ' +
      'laser.beam:2 laser.muzzle:3 laser.hit:4 fx.explosion:8 fx.spark:5 fx.dust:5 fx.spindust:4 fx.jumpring:5 fx.reticle:4 fx.teleport:6 fx.pickup:5 fx.fire:4 fx.firebig:4 fx.smoke:5 fx.ember:3 ' +
      'bolt.spin:8 beacon.off beacon.lit:4 beacon.raise:4 spring.idle spring.fire:3 booster.on:4 platform.move:2 platform.crumble platform.debris:4 spikes.up gate.emitter gate.beam:2 crate ' +
      'hud.bolt hud.bolt_empty hud.life hud.bossbar hud.wizard',
    prop: 'lamp_broken lamp car_wreck hovercar_wreck rubble_small rubble_big rebar sign_bent billboard:2 antenna tree_burnt pipe_stack barricade pillar_broken statue_broken poster_wall cable_hang chain_hang' };
  for (const [pre, list] of Object.entries(need)) for (const it of list.split(' ')) { const [n, c = '1'] = it.split(':'); const name = (pre ? pre + '.' : '') + n; const a = atlas.anims[name];
    if (!a) { err('missing anim ' + name); continue; } if (a.frames.length < +c) err(`${name} has ${a.frames.length} frames, want ${c}`); }
  const MD = new Set([0, 36, 72, 109, 145, 182, 218, 255]); const dims = {};
  const scan = async (file, label) => { const im = await loadImage(file); const c = canvas(im.width, im.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data;
    let pa = 0, off = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] !== 0 && d[i + 3] !== 255) pa++; else if (d[i + 3] && !(MD.has(d[i]) && MD.has(d[i + 1]) && MD.has(d[i + 2]))) off++; }
    if (pa) err(`${label}: ${pa} partially transparent pixels`); if (off) err(`${label}: ${off} pixels off the Mega Drive levels`); dims[label] = [im.width, im.height, d]; return im; };
  for (const [k, f] of Object.entries(atlas.images)) await scan('img/sprites/' + f, k);
  for (const [k, t] of Object.entries(atlas.terrain || {})) { const im = await scan('img/sprites/' + t.file, 'terrain/' + k); if (im.width !== t.w || im.height !== t.h) err('terrain size ' + k); }
  for (const [name, a] of Object.entries(atlas.anims)) { const dm = dims[a.img]; if (!dm) { err(name + ': unknown image ' + a.img); continue; }
    a.frames.forEach(([x, y, w, h, ax, ay], i) => { if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > dm[0] || y + h > dm[1]) err(`${name}[${i}] rect outside sheet`); if (![x, y, w, h, ax, ay].every(Number.isInteger)) err(`${name}[${i}] non-integer`);
      if (ax < -40 || ay < -40 || ax > w + 40 || ay > h + 40) err(`${name}[${i}] anchor far outside rect: ${ax},${ay} in ${w}x${h}`); }); }
  for (const fk of ['font', 'fontbig']) { const f = atlas[fk]; if (!f) { err('no ' + fk); continue; } const dm = dims[f.img]; const want = fk === 'font' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?\'":;-+/()%&#←→↑↓ ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?:- ';
    for (const ch of want) { const q = f.glyphs[ch]; if (!q) { err(`${fk} lacks glyph ${ch}`); continue; } if (q[0] + q[2] > dm[0] || q[1] + f.h > dm[1]) err(`${fk} glyph ${ch} outside sheet`); } }
  // terrain seams: the colour statistics across the wrap edge must look like any other neighbouring column pair
  const seam = (label, vertical) => { const [w, h, d] = dims[label]; const diff = (a, b) => { let n = 0, tot = 0; const len = vertical ? w : h; for (let k = 0; k < len; k++) { const i = vertical ? (a * w + k) * 4 : (k * w + a) * 4, j = vertical ? (b * w + k) * 4 : (k * w + b) * 4; if (!d[i + 3] && !d[j + 3]) continue; tot++; if (d[i] !== d[j] || d[i + 1] !== d[j + 1] || d[i + 2] !== d[j + 2] || d[i + 3] !== d[j + 3]) n++; } return tot ? n / tot : 0; };
    const N = vertical ? h : w; let avg = 0, mx = 0; for (let a = 0; a < N - 1; a++) { const v = diff(a, a + 1); avg += v; mx = Math.max(mx, v); } avg /= N - 1; const s = diff(N - 1, 0); log(`seam ${label}${vertical ? ' (vertical)' : ''}: wrap ${s.toFixed(2)}, inside the tile: typical ${avg.toFixed(2)}, max ${mx.toFixed(2)}`); if (s > mx + 0.08) err('visible seam suspected in ' + label); };
  for (const k of ['deck', 'deck2', 'fill', 'fill2', 'rail', 'under', 'interior']) seam('terrain/' + k, false);
  for (const k of ['fill', 'fill2', 'interior', 'side']) seam('terrain/' + k, true);
  log(bad ? `${bad} problem(s)` : `OK: ${Object.keys(atlas.anims).length} anims, ${Object.keys(atlas.images).length} sheets, ${Object.keys(atlas.terrain).length} terrain textures, fonts ok`);
};
