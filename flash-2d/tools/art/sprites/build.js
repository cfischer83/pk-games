// Rebuilds every sprite sheet + img/sprites/atlas.json.
//   npx electron tools/canvas.mjs tools/art/sprites/build.js [contactDir] [only,groups]
import { Bmp } from './lib.js';
// Flash, Zean, Foxina and Keenara are not made here: they come from the sprite kits (npm run heroes). flash.js and team.js drew their first versions.
const GROUPS = ['terrain', 'items', 'font', 'drones', 'wizard', 'fx', 'props', 'mountain', 'cavern', 'demon', 'coast', 'city', 'rush'];
const OUT = 'img/sprites';
export default async (ctx) => {
  const { save, log, fs, path, args } = ctx; const contactDir = args[0]; const only = args[1] ? args[1].split(',') : null;
  const atlasPath = path.join(OUT, 'atlas.json');
  let atlas = { images: {}, anims: {} }; const made = { sheets: new Set(), keys: new Set() };
  if (only && fs.existsSync(atlasPath)) atlas = JSON.parse(fs.readFileSync(atlasPath, 'utf8'));
  for (const g of GROUPS) {
    if (only && !only.includes(g)) continue;
    if (!fs.existsSync(path.join('tools/art/sprites', g + '.js'))) continue;
    const mod = await import('./' + g + '.js?' + Date.now());
    const res = await mod.build(ctx);
    for (const sh of [].concat(res)) {
      if (sh.custom) { const was = new Map(Object.entries(atlas)); await sh.custom(atlas, ctx, contactDir); for (const k of Object.keys(atlas)) if (atlas[k] !== was.get(k)) made.keys.add(k); continue; }
      const { bmp, anims } = sh.pack();
      save(bmp.toCanvas(), path.join(OUT, sh.name + '.png'));
      atlas.images[sh.name] = sh.name + '.png'; made.sheets.add(sh.name);
      for (const k of Object.keys(atlas.anims)) if (atlas.anims[k].img === sh.name) delete atlas.anims[k];
      Object.assign(atlas.anims, anims);
      if (contactDir) save(sh.contact(sh.scale || 4, sh.bg || '#6d4858', sh.maxW || 330, sh.marks || 0), path.join(contactDir, sh.name + '.png'));
      log(g, sh.name, bmp.w + 'x' + bmp.h, Object.keys(anims).length + ' anims');
    }
  }
  // building only some groups: take in what others may have written meanwhile, and replace just what was made here
  if (only && fs.existsSync(atlasPath)) { const now = JSON.parse(fs.readFileSync(atlasPath, 'utf8')); for (const k of Object.keys(now.anims)) if (made.sheets.has(now.anims[k].img)) delete now.anims[k]; for (const [k, v] of Object.entries(atlas.anims)) if (made.sheets.has(v.img)) now.anims[k] = v;
    for (const k of made.sheets) now.images[k] = atlas.images[k]; for (const k of made.keys) now[k] = atlas[k]; atlas = now; }
  // points the engine may want (relative to the frame anchor, sprite facing right)
  atlas.meta = { palette: 'Mega Drive channel levels 0,36,72,109,145,182,218,255', sentryMuzzle: [22, -23], groundBelowFlashAnchor: 20 };
  // compact but readable json: one anim per line
  const lines = Object.entries(atlas.anims).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  let out = `{\n  "images": ${JSON.stringify(atlas.images)},\n`;
  for (const k of Object.keys(atlas)) if (k !== 'images' && k !== 'anims') out += `  ${JSON.stringify(k)}: ${JSON.stringify(atlas[k])},\n`;
  out += `  "anims": {\n${lines.join(',\n')}\n  }\n}\n`;
  fs.writeFileSync(atlasPath, out);
  log('atlas written', Object.keys(atlas.anims).length, 'anims');
};
