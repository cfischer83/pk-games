// Makes a double-clickable app from the installed Electron, with nothing to download:  npm run package
// Result: dist/Flash The Raccoon.app (macOS). On Windows and Linux, `npm start` runs the game.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), src = path.join(root, 'node_modules/electron/dist/Electron.app');
if (process.platform !== 'darwin' || !fs.existsSync(src)) { console.error('This script packages for macOS and needs `npm install` first.'); process.exit(1); }
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'))), out = path.join(root, 'dist', pkg.productName + '.app'), res = path.join(out, 'Contents/Resources'), plist = path.join(out, 'Contents/Info.plist');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.dirname(out), { recursive: true });
execFileSync('ditto', [src, out]);
const app = path.join(res, 'app'); fs.mkdirSync(app);
for (const f of ['electron', 'js', 'img', 'audio', 'index.html', 'style.css']) fs.cpSync(path.join(root, f), path.join(app, f), { recursive: true, filter: s => !s.endsWith('.DS_Store') });
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, type: 'module', main: pkg.main }));
const set = (k, v) => execFileSync('plutil', ['-replace', k, '-string', v, plist]);
set('CFBundleName', pkg.productName); set('CFBundleDisplayName', pkg.productName); set('CFBundleIdentifier', 'games.planetkodiak.flash-the-raccoon'); set('CFBundleShortVersionString', pkg.version); set('CFBundleVersion', pkg.version);
const icon = path.join(root, 'img/ui/icon.png');
if (fs.existsSync(icon)) {
  const set_ = path.join(root, 'dist/icon.iconset'); fs.mkdirSync(set_, { recursive: true });
  for (const n of [16, 32, 128, 256, 512]) for (const k of [1, 2]) execFileSync('sips', ['-z', String(n * k), String(n * k), icon, '--out', path.join(set_, `icon_${n}x${n}${k === 2 ? '@2x' : ''}.png`)], { stdio: 'ignore' });
  execFileSync('iconutil', ['-c', 'icns', set_, '-o', path.join(res, 'electron.icns')]); fs.rmSync(set_, { recursive: true });
}
fs.rmSync(path.join(res, 'default_app.asar'), { force: true });
execFileSync('codesign', ['--force', '--deep', '--sign', '-', out], { stdio: 'ignore' });      // signed for this Mac only
console.log('made', path.relative(root, out));
