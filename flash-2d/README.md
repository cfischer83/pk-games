# Flash The Raccoon

A fast 2D side-scroller. Runs as an Electron app and, from any web server, in a desktop or phone browser.

    npm install
    npm start            # play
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

- `js/sim/` the game itself: terrain, Flash, drones, the wizard. No drawing in here, so tests run it under Node.
- `js/levels/` one file per level, listed in `index.js`. Add a level by writing a file like `level1.js` and adding it to the list. The pieces a level can use (loops, corkscrews, tubes, collapsing bridges, glass, walls to run up) are in `js/sim/track.js`.
- `js/render/`, `js/scenes/` drawing, menus, options and the opening story.
- `js/scenes/story.js` the story: shots, camera moves, text and timing. `js/render/film.js` draws it, including the fire, smoke and planets, which are live rather than painted. `decode.js` loads its pictures in the background so shot changes stay smooth.
- `img/`, `audio/` finished art and sound. Both are made by scripts in `tools/`:
  - `npm run art` rebuilds the sprites (`tools/art/sprites/`), lettering, planets and icon.
  - `tools/art/comic/` the comic-book art. `heroes/` holds one file per character: outlines placed by eye over the original drawing, plus flat colours. `flat.js` paints them (one colour and one light tone per part, clean ink outlines, no hatching) and `hero.js` saves the picture: `npx electron tools/canvas.mjs tools/art/comic/hero.js zean img/story2/zean_hero.webp`. Add `-` and a folder with the scans to also save a check picture against the drawing. `env/` paints the city, skies, prison and The Tower, `planets.js` the planets, `logo.js` the logo and name lettering.
  - `python3 tools/audio/compose.py <orchestra>` the score (build `tools/audio/orchestra.swift` first; needs a Mac with GarageBand)
  - `node tools/audio/sfx.mjs` sound effects
- `tools/shot.mjs` screenshots of any scene; `tools/map.js` a map of the whole level; `tools/casual.mjs` how hard each section is for an average player.

## Tuning

- Flash's speed, jump and gravity: `P` at the top of `js/sim/player.js`
- Difficulty settings and wizard health: `DIFFICULTY` in `js/sim/world.js`
