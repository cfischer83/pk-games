// The levels, in play order. To add one: write a file like level1.js and put it in this list.
// The menu, level select, saving and "next level" all work from here.
import level1 from './level1.js';
import level2 from './level2.js';
import level3 from './level3.js';
import level4 from './level4.js';
import level5 from './level5.js';
import level6 from './level6.js';
export const LEVELS = [level1, level2, level3, level4, level5, level6];
