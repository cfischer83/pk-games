// How the scenes lead into each other. Every entry takes (game, query); ?scene=<name> opens one directly.
import { LEVELS } from '../levels/index.js';
import { PlayScene } from './play.js';
import { PortalScene } from './portal.js';
import { StoryScene } from './story.js';
import { TitleScene } from './title.js';

const menu = g => g.go(() => SCENES.menu(g)), after = (g, n, white) => n + 1 < LEVELS.length ? g.go(() => SCENES.level(g, n + 1), white ? 1 : undefined, white ? '#fff' : undefined) : menu(g);
export const SCENES = {
  start: (g, q) => new TitleScene(g, { fine: !!q?.has?.('fine') }),
  menu: g => new TitleScene(g, { menu: true }),
  newGame: g => new StoryScene(g, () => { g.save.progress.seenStory = true; g.save.write(); g.go(() => SCENES.level(g, 0)); }),
  storyOnly: g => new StoryScene(g, () => menu(g)),
  story: g => new StoryScene(g, () => menu(g)),
  level: (g, i = 0) => new PlayScene(g, { level: typeof i === 'number' ? i : Number(i.get?.('level') ?? 0), from: typeof i === 'number' ? null : i.get?.('checkpoint'), onExit: () => menu(g), onDone: n => LEVELS[n].after ? g.go(() => SCENES[LEVELS[n].after](g, n)) : after(g, n) }),
  /** After level n: into the portal, fifty years back, and through the white on to the next level. */
  portal: (g, n) => new PortalScene(g, left => after(g, typeof n === 'number' ? n : LEVELS.findIndex(l => l.after === 'portal'), !left)),
};
