// Rebuilds every sprite sheet + img/sprites/atlas.json.
//   npx electron tools/canvas.mjs tools/art/sprites/build.js [contactDir] [only,groups]
import { Bmp } from './lib.js';
const GROUPS = ['flash', 'terrain', 'items', 'font', 'drones', 'wizard', 'fx', 'props', 'mountain'];
const OUT = 'img/sprites';
export default async (ctx) => {
  const { save, log, fs, path, args } = ctx; const contactDir = args[0]; const only = args[1] ? args[1].split(',') : null;
  const atlasPath = path.join(OUT, 'atlas.json');
  let atlas = { images: {}, anims: {} };
  if (only && fs.existsSync(atlasPath)) atlas = JSON.parse(fs.readFileSync(atlasPath, 'utf8'));
  for (const g of GROUPS) {
    if (only && !only.includes(g)) continue;
    if (!fs.existsSync(path.join('tools/art/sprites', g + '.js'))) continue;
    const mod = await import('./' + g + '.js?' + Date.now());
    const res = await mod.build(ctx);
    for (const sh of [].concat(res)) {
      if (sh.custom) { await sh.custom(atlas, ctx, contactDir); continue; }
      const { bmp, anims } = sh.pack();
      save(bmp.toCanvas(), path.join(OUT, sh.name + '.png'));
      atlas.images[sh.name] = sh.name + '.png';
      for (const k of Object.keys(atlas.anims)) if (atlas.anims[k].img === sh.name) delete atlas.anims[k];
      Object.assign(atlas.anims, anims);
      if (contactDir) save(sh.contact(sh.scale || 4, sh.bg || '#6d4858', sh.maxW || 330, sh.marks || 0), path.join(contactDir, sh.name + '.png'));
      log(g, sh.name, bmp.w + 'x' + bmp.h, Object.keys(anims).length + ' anims');
    }
  }
  // points the engine may want (relative to the frame anchor, sprite facing right)
  atlas.meta = { palette: 'Mega Drive channel levels 0,36,72,109,145,182,218,255', flashMuzzle: [25, -2], flashMuzzleCrouch: [25, 12], sentryMuzzle: [22, -23], groundBelowFlashAnchor: 20 };
  // compact but readable json: one anim per line
  const lines = Object.entries(atlas.anims).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  let out = `{\n  "images": ${JSON.stringify(atlas.images)},\n`;
  for (const k of Object.keys(atlas)) if (k !== 'images' && k !== 'anims') out += `  ${JSON.stringify(k)}: ${JSON.stringify(atlas[k])},\n`;
  out += `  "anims": {\n${lines.join(',\n')}\n  }\n}\n`;
  fs.writeFileSync(atlasPath, out);
  log('atlas written', Object.keys(atlas.anims).length, 'anims');
};
