// Flash's face in close-up: the head of the "red sky" stance (see flash_stand.js), traced again at a finer scale.
import stand from './flash_stand.js';
const crop = [350, 1075, 640, 400], inside = ([x, y]) => x > crop[0] + 2 && y > crop[1] + 2 && x < crop[0] + crop[2] - 2 && y < crop[1] + crop[3] - 2;
export default { ...stand, name: 'flash_close', crop, scale: 3, add: stand.add.slice(-2), wipe: [[[690, 1364], [706, 1364], [706, 1374], [700, 1375], [690, 1373]]],   // a stray hook inside the far eye
  areas: stand.areas.map(([n, ...s]) => [n, ...s.filter(inside)]).filter(a => a.length > 1) };
