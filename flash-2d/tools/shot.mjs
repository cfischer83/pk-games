// Steps the real game without a visible window and saves screenshots.
//   npx electron tools/shot.mjs --scene story --at 2,5.5,9 --out /tmp/story [--size 1280x720] [--eval "js"] [--hold right]
// Writes <out>_<seconds>.png for every time in --at. --eval runs once after the scene has loaded;
// --press "3:confirm,5:jump" taps actions at those times.
import { app, BrowserWindow } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { registerScheme, serveGame } from '../electron/protocol.js';

registerScheme();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'flash-shot-')));   // fresh settings every run
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const [W, H] = arg('size', '1280x720').split('x').map(Number);
if (app.dock) app.dock.hide();
app.commandLine.appendSwitch('force-device-scale-factor', '1');
setTimeout(() => { console.error('shot: gave up after ' + arg('limit', '55') + 's'); app.exit(3); }, Number(arg('limit', '55')) * 1000);
app.whenReady().then(async () => {
  serveGame();
  const win = new BrowserWindow({ show: false, width: W, height: H, useContentSize: true, webPreferences: { backgroundThrottling: false, offscreen: true } });
  let errors = 0;
  win.webContents.on('console-message', e => { if (e.level === 'error') errors++; if (e.level !== 'debug' && !/Security Warning/.test(e.message)) console.log(`[${e.level}] ${e.message}`); });
  await win.loadURL(`app://game/index.html?mute=1&manual=1&scene=${arg('scene', 'start')}&${arg('query', '')}`);
  const js = code => win.webContents.executeJavaScript(code);
  const times = arg('at', process.argv.includes('--tour') ? '0.1' : '1').split(',').map(Number), out = path.resolve(arg('out', 'shot')), hold = arg('hold', '');
  const presses = arg('press', '').split(',').filter(Boolean).map(p => { const [t, a] = p.split(':'); return [Math.round(t * 60), a]; });
  await js(`(async () => {
    const until = async f => { for (let i = 0; i < 1500 && !f(); i++) await new Promise(r => setTimeout(r, 20)); };
    await until(() => window.gameReady); game.view.resize(${W}, ${H}); game.step(); game.step();
    await until(() => game.scene && !game.busy); game.fade = 0; game.fadeDir = 0;
    window.__n = 0; window.__press = ${JSON.stringify(presses)}; window.__hold = ${JSON.stringify(hold.split('+').filter(Boolean))};
    window.__to = async n => { for (; __n < n; __n++) {
      for (const a of __hold) game.input.touchTaps.add(a);
      for (const [t, a] of __press) if (t === __n) game.input.touchTaps.add(a);
      game.step(); if (__n % 600 === 599) await new Promise(r => setTimeout(r)); if (game.busy || game.scene?.pending) await until(() => { game.scene?.pump?.(); return !game.busy && !game.scene?.pending; }); } };
  })()`);
  const ev = arg('evalfile', '') ? fs.readFileSync(arg('evalfile'), 'utf8') : arg('eval', ''); if (ev) console.log('eval:', JSON.stringify(await js(`(async () => { ${ev} })()`)));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  for (const t of times) {
    const url = await js(`(async () => { await __to(${Math.round(t * 60)}); game.draw();
      const v = game.view, c = document.createElement('canvas'); c.width = ${W}; c.height = ${H}; const x = c.getContext('2d'), r = v.rect;
      x.fillRect(0, 0, ${W}, ${H}); x.imageSmoothingEnabled = false; x.drawImage(v.pix, r.left, r.top, r.w, r.h); if (!v.world.hidden) { x.imageSmoothingEnabled = true; x.drawImage(v.world, r.left, r.top, r.w, r.h); x.imageSmoothingEnabled = false; } if (getComputedStyle(v.film).display !== 'none') x.drawImage(v.film, r.left, r.top, r.w, r.h);
      x.imageSmoothingEnabled = true; x.drawImage(v.uiCanvas, r.left, r.top, r.w, r.h); return c.toDataURL('image/png'); })()`);
    const f = `${out}_${t}.png`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f);
  }
  // --tour "x,y;x,y;..." drops Flash at each place in a level and tiles the views (3 across) into <out>_tour.png
  const tour = arg('tour', ''); if (tour) {
    const spots = tour.split(';').map(q => q.split(',').map(Number)), settle = Number(arg('settle', '40'));
    const url = await js(`(async () => { const spots = ${JSON.stringify(spots)}, v = game.view, tw = v.w * 2, th = 448, c = document.createElement('canvas'); c.width = tw * 3; c.height = th * Math.ceil(spots.length / 3); const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      for (let i = 0; i < spots.length; i++) { const s = game.scene; s.card = 0; s.spawn(); const w = s.w, p = w.player, [X, Y, gs] = spots[i]; const f = w.terrain.floorBelow(X, Y ?? -1e6, 1e6); if (f) { p.run = f.run; p.s = w.sAt(f.run, X); p.ground = true; p.gs = gs || 0; p.place(); } p.invuln = 1; w.camTo(true);
        for (let k = 0; k < ${settle}; k++) { p.bolts = 3; if (gs) game.input.touchTaps.add(gs > 0 ? 'right' : 'left'); game.step(); } game.fade = 0; game.draw(); x.drawImage(v.pix, (i % 3) * tw, Math.floor(i / 3) * th, tw, th); x.drawImage(v.uiCanvas, (i % 3) * tw, Math.floor(i / 3) * th, tw, th); x.fillStyle = '#fff'; x.font = '20px sans-serif'; x.fillText(spots[i].join(', '), (i % 3) * tw + tw - 190, Math.floor(i / 3) * th + 24); }
      return c.toDataURL('image/png'); })()`);
    const f = `${out}_tour.png`; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f);
  }
  const film = await js('window.__film || null'); if (film) { fs.writeFileSync(out + '_film.png', Buffer.from(film.split(',')[1], 'base64')); console.log('saved', out + '_film.png'); }
  const post = arg('post', ''); if (post) console.log('post:', JSON.stringify(await js(`(async () => { ${post} })()`)));
  app.exit(errors ? 1 : 0);
}).catch(e => { console.error(e); app.exit(1); });
