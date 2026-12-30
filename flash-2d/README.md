# Flash The Raccoon

A fast 2D side-scroller. Runs as an Electron app and, from any web server, in a desktop or phone browser.

    npm install
    npm start            # play
    npm start -- --level 3    # straight to a level, for trying things out
    npm start -- --scene portal    # straight to a cut scene (story, portal)
    npm run package      # macOS: dist/Flash The Raccoon.app
    npm test             # an automated player checks that every section can be finished

## Controls

| | Keyboard | Controller (Xbox / PlayStation) | Touch |
|---|---|---|---|
| Move | Arrows or WASD | Left stick or d-pad | Stick |
| Jump, double jump | Space | A / Cross | Jump |
| Roll, duck | Down | Down | Stick down |
| Spin dash | Hold Down, tap Space, let go of Down | Down + A / Cross | Stick down + Jump |
| Homing dash (in the air, any direction) | Shift | B, RB, RT / Circle, R1, R2 | Dash |
| Arm laser | V | X / Square | Laser |
| Pause | Esc or P | Menu / Options | Pause |

On a Nintendo Switch Pro Controller the buttons sit in the same places: B jumps, A is the homing dash and Y is the laser. In menus A is OK and B is back. The app reads that controller itself (`js/core/switchpad.js`), because Chromium's support for it can fail over Bluetooth on macOS.

Keys and buttons can be changed under Options. The arrow keys, Enter, Esc and Backspace always work and can't be reassigned.

## Where things are

- `js/sim/` the game itself: terrain, Flash, drones, the wizard, the keeper of the cavern (`demon.js`). No drawing in here, so tests run it under Node.
- `js/levels/` one file per level, listed in `index.js`. Add a level by writing a file like `level1.js` and adding it to the list. The pieces a level can use (loops, corkscrews, tubes, collapsing bridges, glass, walls to run up, one-way ledges, cliffs) are in `js/sim/track.js`.
- `js/render/themes.js` how a place looks: its backdrop, ground textures, plants and props. A level names one with `theme` (`city`, `mountain` or `cavern`).
- `js/sim/chase.js` the cloud of smoke and fire that comes after Flash, drawn by `js/render/smoke.js`. A level sets one off with `L.chaseFrom()`, going `up`, `down` or `right`, and can give it its own music with `chaseMusic`.
- Caves (level 3): `L.room()` and `L.tunnel()` cut hollows out of solid rock, and walls, ceilings and missing floors follow from them (`js/sim/cave.js`). `L.via()` marks the way through; the music, light and tests go by it, so keep it in step with the layout. Poison, steam, loose stalactites, crystals, rafts and falling pillars are in `js/sim/cavern.js`, drawn by `js/render/cave.js`.
- `js/sim/ending.js` the closing scene of level 3, where Zean, Foxina and Keenara join Flash.
- `js/render/`, `js/scenes/` drawing, menus, options and the opening story.
- `js/scenes/story.js` the story: shots, camera moves, text and timing. `js/render/film.js` draws it, including the fire, smoke and planets, which are live rather than painted. `decode.js` loads its pictures in the background so shot changes stay smooth.
- `js/scenes/portal.js` the scene after level 3 (the portal, and "50 years earlier"), on the same machinery as the story. When level 3 is won it plays and then leads to the next level in `js/levels/index.js`, or to the title while there is none.
- `img/`, `audio/` finished art and sound. Both are made by scripts in `tools/`:
  - `npm run art` rebuilds the sprites (`tools/art/sprites/`), lettering, planets and icon.
  - `tools/art/comic/` the comic-book art. `heroes/` holds one file per character: outlines placed by eye over the original drawing, plus flat colours. `flat.js` paints them (one colour and one light tone per part, clean ink outlines, no hatching) and `hero.js` saves the picture: `npx electron tools/canvas.mjs tools/art/comic/hero.js zean img/story2/zean_hero.webp`. Add `-` and a folder with the scans to also save a check picture against the drawing. `env/` paints the city, skies, prison and The Tower, `planets.js` the planets, `logo.js` the logo and name lettering.
    `walk/` draws the four heroes walking for the portal scene: `rig.js` is the walk they share, one file per hero draws him or her from the side, looking ahead, `sheet.js` saves the pictures.
  - `tools/art/mountain/` paints the backdrop of level 2 into `img/burning-peak/`; its plants, rocks and ground come from `tools/art/sprites/mountain.js`.
  - `tools/art/cavern/` paints the backdrop of level 3 into `img/temporal-cavern/`; its rock and hazards come from `tools/art/sprites/cavern.js`, the keeper from `demon.js` and the three friends from `team.js`.
  - `python3 tools/audio/compose.py <orchestra> [track ...]` the score (build `tools/audio/orchestra.swift` first; needs a Mac with GarageBand)
  - `node tools/audio/sfx.mjs` sound effects
- `tools/bot.mjs` the automated player behind `npm test`. `--level 2` tests one level; `fast`, `chase` or `solve` runs one kind of test.
- `tools/shot.mjs` screenshots of any scene; `tools/map.js` a map of the whole level; `tools/casual.mjs` how hard each section is for an average player.
- `tools/fair.mjs` steps, runs and jumps off every edge in the cave and fails if he can land on something harmful that was not on the screen when he left the ground.

## Tuning

- Flash's speed, jump and gravity: `P` at the top of `js/sim/player.js`
- Difficulty settings, wizard health and how hard the cloud presses (`chase`): `DIFFICULTY` in `js/sim/world.js`
- How close the cloud stays: `LEASH` in `js/sim/chase.js`; how fast it is: `speed` in each `L.chaseFrom()` of the level. Sideways it never waits, so keep loops out of that stretch
