// Runs a drawing script in a hidden Chromium page, so art can be made with the Canvas 2D API
// and saved as PNG.   npx electron tools/canvas.mjs <script.js> [args...]
// The script is an ES module that exports `default async ({ loadImage, save, canvas, args, log, fs, path })`.
import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const i = process.argv.findIndex(a => a.endsWith('canvas.mjs'));
const [script, ...args] = process.argv.slice(i + 1);
if (!script) { console.error('usage: electron tools/canvas.mjs <script.js> [args]'); process.exit(2); }
if (app.dock) app.dock.hide();
app.commandLine.appendSwitch('force-color-profile', 'srgb');

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    show: false, width: 800, height: 600,
    webPreferences: { nodeIntegration: true, contextIsolation: false, webSecurity: false, backgroundThrottling: false },
  });
  win.webContents.on('console-message', e => console.log(e.message));
  let code = 0;
  try {
    await win.loadFile(path.join(here, 'canvas.html'));
    await win.webContents.executeJavaScript(`window.__run(${JSON.stringify(path.resolve(script))}, ${JSON.stringify(args)})`);
  } catch (err) { console.error(err?.message || err); code = 1; }
  app.exit(code);
});
