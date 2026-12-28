// Paints every layer of the Burning Peak backdrop into img/burning-peak/.
//   npx electron tools/canvas.mjs tools/art/mountain/backdrop.js [part ...]     parts: sky city land ocean smoke crash jet
// It keeps RIDGE, FIRES and JET in js/render/mountain.js in step with what it painted.
import { makeSky, makeGlow, makeHeat, makePlanet } from './sky.js';
import { makePall, makeBands, makeSmokeSea } from './clouds.js';
import { makeCity, makeCityFx } from './city.js';
import { makeMid, makeForest, makeFire } from './land.js';

const OUT = 'img/burning-peak/';
export default async ({ save, args, log, fs }) => {
  const want = p => !args.length || args.includes(p), put = (name, bmp) => { save(bmp.toCanvas(), OUT + name + '.png'); log(':: ' + name, bmp.w, bmp.h); };
  const consts = {};
  if (want('sky')) { put('sky', makeSky()); put('glow', makeGlow()); put('heat', makeHeat()); put('planet', makePlanet()); put('pall', makePall()); put('bands', makeBands()); }
  if (want('city')) { const c = makeCity(); put('city', c.bmp); put('city_fx', makeCityFx(c)); }
  if (want('land')) { const mid = makeMid(); put('mid', mid.bmp); const far = makeForest('far'), near = makeForest('near'); put('forest_far', far.bmp); put('forest_near', near.bmp); put('fire', makeFire());
    consts.RIDGE = `[${mid.ridge.join(', ')}]`; consts.FIRES = `{ far: ${JSON.stringify(far.fires)}, near: ${JSON.stringify(near.fires)} }`; }
  if (want('ocean')) { const m = await import('./ocean.js'); put('ocean', m.makeOcean()); put('islets', m.makeIslets()); }
  if (want('smoke')) { put('sea_rear', makeSmokeSea('rear')); put('sea_front', makeSmokeSea('front')); }
  if (want('crash')) { const m = await import('./crash.js'); put('crash_pyramid', m.makePyramids()); put('crash_trail', m.makeTrail(1)); put('crash_trail_s', m.makeTrail(0.6)); put('crash_puff', m.makePuff()); put('crash_burst', m.makeBurst()); put('crash_site', m.makeSite()); put('crash_column', m.makeColumn()); put('far_column', m.makeFarColumn()); put('rocks', m.makeRocks()); }
  if (want('jet')) { const m = await import('./jet.js'); const j = m.makeJet(); put('jet', j.bmp); consts.JET = JSON.stringify(j.cells); }
  // keep js/render/mountain.js in step
  const p = 'js/render/mountain.js'; let src = fs.readFileSync(p, 'utf8'); const was = src;
  for (const [k, v] of Object.entries(consts)) { const re = new RegExp(`const ${k} = .*;`); if (re.test(src)) src = src.replace(re, `const ${k} = ${v};`); else log(':: no line for', k, 'in', p); log(`:: ${k} = ${v.slice(0, 100)}${v.length > 100 ? '...' : ''}`); }
  if (src !== was) { fs.writeFileSync(p, src); log(':: updated constants in ' + p); }
  for (const old of ['haze', 'cloud_far', 'cloud_near', 'far_mtn', 'island', 'island_fx', 'falls']) if (fs.existsSync(OUT + old + '.png')) { fs.unlinkSync(OUT + old + '.png'); log(':: removed old', old); }
};
