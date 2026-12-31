// Paints every layer of the green coast (the end of Level 4: the shore of Level 2, fifty years before the fire) into img/green-coast/.
//   npx electron tools/canvas.mjs tools/art/coast/backdrop.js [part ...]     parts: sky city land ocean
// It reuses the skylines, ridges and the city's plan from tools/art/mountain, so the place is the same; js/render/coast.js draws it.
import { makeSky, makeClouds, makeBirds } from './sky.js';
import { makeCity, makeCityFx } from './city.js';
import { makeMid, makeForest } from './land.js';
import { makeOcean, makeIslets, makeBoats } from './ocean.js';

const OUT = 'img/green-coast/';
export default async ({ save, args, log }) => {
  const want = p => !args.length || args.includes(p), put = (name, bmp) => { save(bmp.toCanvas(), OUT + name + '.png'); log(':: ' + name, bmp.w, bmp.h); };
  if (want('sky')) { put('sky', makeSky()); put('clouds', makeClouds('near')); put('clouds_far', makeClouds('far')); put('birds', makeBirds()); }
  if (want('city')) { const c = makeCity(); put('city', c.bmp); put('city_fx', makeCityFx(c)); }
  if (want('land')) { put('mid', makeMid().bmp); put('forest_far', makeForest('far').bmp); put('forest_near', makeForest('near').bmp); }
  if (want('ocean')) { put('ocean', makeOcean()); put('islets', makeIslets()); put('boats', makeBoats()); }
};
