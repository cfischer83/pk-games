import { app, BrowserWindow, Menu, ipcMain, session, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOME, registerScheme, serveGame } from './protocol.js';

registerScheme();
// Keep settings in a folder of our own. The default one is named after the app, and another game called
// "Flash the Raccoon" would share it. A save from before that is copied over once.
{
  const old = app.getPath('userData'), mine = path.join(app.getPath('appData'), 'Flash The Raccoon (Planet Kodiak 2D)'), from = path.join(old, 'Local Storage'), to = path.join(mine, 'Local Storage');
  if (!process.argv.some(a => a.startsWith('--user-data-dir')) && old !== mine) {
    try { if (!fs.existsSync(to) && fs.existsSync(from)) fs.cpSync(from, to, { recursive: true, filter: f => path.basename(f) !== 'LOCK' }); } catch { /* start fresh */ }
    app.setPath('userData', mine);
  }
}
// Music should start with the title screen, without waiting for a click.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const here = path.dirname(fileURLToPath(import.meta.url));

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 748, minWidth: 640, minHeight: 380,
    backgroundColor: '#000000', title: 'Flash The Raccoon', show: false,
    webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('enter-full-screen', () => { win.changing = false; win.webContents.send('fullscreen', true); });
  win.on('leave-full-screen', () => { win.changing = false; win.webContents.send('fullscreen', false); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://game/')) e.preventDefault(); });
  // `npm run dev` starts anywhere (see tools/dev.mjs). `npm start -- --level 2` and `npm start -- --scene portal` do the same for one level or cut scene
  const after = name => { const n = process.argv.indexOf(name); return n < 0 ? '' : process.argv[n + 1] ?? ''; }, level = Number(after('--level')), scene = after('--scene'), dev = process.argv.includes('--dev'), at = after('--start'), spot = after('--checkpoint');
  if (dev) { win.loadURL(`${HOME}?dev=1&scene=${{ story: 'newGame', portal: 'portal', level: 'level' }[at] ?? 'start'}${at === 'title4' ? '&fine=1' : ''}${at === 'level' ? `&level=${level - 1}` : ''}${/^\w+$/.test(spot) ? `&checkpoint=${spot}` : ''}`); return; }
  win.loadURL(level > 0 ? `${HOME}?scene=level&level=${level - 1}` : ['story', 'portal'].includes(scene) ? `${HOME}?scene=${scene}` : HOME);
}

ipcMain.handle('set-fullscreen', (e, on) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (!win || win.changing || win.isFullScreen() === !!on) return;          // never start one change on top of another
  win.changing = true; setTimeout(() => { win.changing = false; }, 2500); win.setFullScreen(!!on);
});
ipcMain.handle('is-fullscreen', e => BrowserWindow.fromWebContents(e.sender)?.isFullScreen() ?? false);
ipcMain.on('quit', () => app.quit());

app.whenReady().then(() => {
  serveGame();
  // Lets the game read a Switch Pro Controller directly, and no other device (see js/core/switchpad.js).
  session.defaultSession.setDevicePermissionHandler(({ deviceType, origin, device }) => deviceType === 'hid' && origin.replace(/\/$/, '') === 'app://game' && device.vendorId === 0x057e && device.productId === 0x2009);
  // A short menu: the standard one binds keys the game wants.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, { role: 'toggleDevTools' }] },
    { role: 'windowMenu' },
  ]));
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
