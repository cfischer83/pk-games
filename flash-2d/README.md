# Flash The Raccoon

A fast 2D side-scroller. Runs as an Electron app and, from any web server, in a desktop or phone browser.

    npm install
    npm start            # play
    npm run dev          # dev mode: pick where to start (see below)
    npm run package      # macOS: dist/Flash The Raccoon.app
    npm test             # an automated player checks that every section can be finished

## Dev mode

    npm run dev              # lists every place and asks where to start
    npm run dev story        # or level1, level2, level3, portal, level4, level5, level6, title, title4 (the title once level 4 is finished)
    npm run dev level4 5     # a level from its 5th checkpoint
    npm run dev level6 fly   # level 6 from where the flight begins (g1 to g6: its checkpoints in the air)
    npm run dev list         # the places and their checkpoints

The game carries on from there as usual. Every level is open, and nothing done in dev mode changes the saved progress. New levels in `js/levels/index.js` show up by themselves.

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

In armor (level 6) a second jump opens his wings; keep Jump held to glide. In the flight:

| | Keyboard | Controller | Touch |
|---|---|---|---|
| Steer | Arrows or WASD | Left stick (how far you push it counts) or d-pad | Put a thumb down anywhere on the left and slide |
| Fire, keep it held | Space or V | A or X / Cross or Square | Fire |
| Barrel roll: throws their shots back, dashes to the side | Shift | B, RB, RT / Circle, R1, R2 | Roll |

On keyboard and controller he flies like an aeroplane: Down (or pulling the stick back) climbs, Up dives. This can be swapped under Options, Game. On a touch screen he goes where the thumb goes.

On a Nintendo Switch Pro Controller the buttons sit in the same places: B jumps, A is the homing dash and Y is the laser. In menus A is OK and B is back. The app reads that controller itself (`js/core/switchpad.js`), because Chromium's support for it can fail over Bluetooth on macOS.

Keys and buttons can be changed under Options. The arrow keys, Enter, Esc and Backspace always work and can't be reassigned.

## Where things are

- `js/sim/` the game itself: terrain, Flash, drones, the wizard, the keeper of the cavern (`demon.js`). No drawing in here, so tests run it under Node.
- `js/levels/` one file per level, listed in `index.js`. Add a level by writing a file like `level1.js` and adding it to the list. The pieces a level can use (loops, corkscrews, tubes, collapsing bridges, glass, walls to run up, one-way ledges, cliffs) are in `js/sim/track.js`.
- `js/render/themes.js` how a place looks: its backdrop, ground textures, plants and props. A level names one with `theme` (`city`, `mountain` or `cavern`).
- `js/sim/chase.js` the cloud of smoke and fire that comes after Flash, drawn by `js/render/smoke.js`. A level sets one off with `L.chaseFrom()`, going `up`, `down` or `right`, and can give it its own music with `chaseMusic`.
- Caves (level 3): `L.room()` and `L.tunnel()` cut hollows out of solid rock, and walls, ceilings and missing floors follow from them (`js/sim/cave.js`). `L.via()` marks the way through; the music, light and tests go by it, so keep it in step with the layout. Poison, steam, loose stalactites, crystals, rafts and falling pillars are in `js/sim/cavern.js`, drawn by `js/render/cave.js`.
- Level 4 is level 3's cavern the other way round. The tools both share are in `js/levels/cave.js`. `js/sim/guide.js` is the keeper letting Flash pass, and the rising steam is a chase of `kind: 'steam'` (`js/sim/chase.js`, drawn in `js/render/smoke.js`). Its theme `ascent` joins the cavern to the green coast at `level.mouth`.
- The title screen shows the ruined city until level 4 has been finished, then the same city whole (`ruins()` and `whole()` in `js/render/paintings.js`; the art comes from `city.js` and `sky.js` in `tools/art/comic/env/`, run with `ruin` or `fine`).
- Level 5, City of Light: `js/sim/city.js` holds what is new in it (the swarm drones, traffic, steps of light, awnings, hoops, red locks and barriers, the tram), `js/render/cityparts.js` draws it. A drone hurts only while its eye is red; charged ones and red locks need the laser. Whoever stands in front of a barrier for three and a half seconds is told what to press, named after the keyboard, controller or touch button in use (`ASK` in `cityparts.js`).
- Level 6, Silver Wings, has two halves. The run is an ordinary level (`js/levels/level6.js`); `js/sim/takeoff.js` puts the armor on him and takes him off the last roof. The flight is a game of its own:
  - `js/levels/flight6.js` the way through the streets, the quarters of the city, every obstacle, ring, bolt and wave of drones, by distance along the way
  - `js/sim/route.js` the way itself; `js/sim/flight.js` steering, shots, drones, collisions. No drawing, so `tools/flightbot.mjs` can play it
  - `js/scenes/flight.js` the scene: sights, display, hints, sound, the arrival at the Tower
  - `js/render/flight/` the 3D picture, in WebGL2 without any library: `city.js` fills the grid of streets with houses, `facades.js` paints their fronts, `shaders.js` holds light, sky, glass and haze, `models.js` the drones and cars, `stage.js` turns a moment of the flight into a picture, `view.js` draws it. Slow devices get a slightly softer picture by themselves
- `js/sim/ending.js` the closing scenes: level 3, where Zean, Foxina and Keenara join Flash, and level 4, where the four look out over the coast.
- `js/render/`, `js/scenes/` drawing, menus, options and the opening story.
- `js/scenes/story.js` the story: shots, camera moves, text and timing. `js/render/film.js` draws it, including the fire, smoke and planets, which are live rather than painted. `decode.js` loads its pictures in the background so shot changes stay smooth.
- `js/scenes/portal.js` the scene after level 3 (the portal, and "50 years earlier"), on the same machinery as the story. When level 3 is won it plays and then leads to the next level in `js/levels/index.js`, or to the title after the last one.
- `img/`, `audio/` finished art and sound. Both are made by scripts in `tools/`:
  - Flash, Zean, Foxina and Keenara come from the sprite kits in `references/`: `npm run heroes` brings them in, and [SPRITES.md](SPRITES.md) lists every animation by name, those not used yet as well.
  - `tools/art/flight/` for level 6: `flash.js` enlarges the flying cells of Flash's lineless kit smoothly for the 3D view, `landing.js` cuts the landing pose and the back view out of the reference sheet and takes their outlines out. Run them again after a change to the kit or the sheet: `npx electron tools/canvas.mjs tools/art/flight/flash.js`.
  - `npm run art` rebuilds the other sprites (`tools/art/sprites/`), lettering, planets and icon.
  - `tools/art/comic/` the comic-book art. `heroes/` holds one file per character: outlines placed by eye over the original drawing, plus flat colours. `flat.js` paints them (one colour and one light tone per part, clean ink outlines, no hatching) and `hero.js` saves the picture: `npx electron tools/canvas.mjs tools/art/comic/hero.js zean img/story2/zean_hero.webp`. Add `-` and a folder with the scans to also save a check picture against the drawing. `env/` paints the city, skies, prison and The Tower, `planets.js` the planets, `logo.js` the logo and name lettering.
    `walk/` draws the four heroes walking for the portal scene: `rig.js` is the walk they share, one file per hero draws him or her from the side, looking ahead, `sheet.js` saves the pictures.
  - `tools/art/mountain/` paints the backdrop of level 2 into `img/burning-peak/`; its plants, rocks and ground come from `tools/art/sprites/mountain.js`.
  - Level 5's street, props and background life come from `tools/art/sprites/city.js`, its drones, cars, tram and other moving parts from `tools/art/sprites/rush.js`; `js/render/skyline.js` adds the traffic and lights to Level 1's skyline.
  - `tools/art/coast/` paints the green coast at the end of level 4 into `img/green-coast/`; its trees, flowers and soil come from `tools/art/sprites/coast.js`.
  - `tools/art/cavern/` paints the backdrop of level 3 into `img/temporal-cavern/`; its rock and hazards come from `tools/art/sprites/cavern.js`, the keeper from `demon.js`.
  - `python3 tools/audio/compose.py <orchestra> [track ...]` the score (build `tools/audio/orchestra.swift` first; needs a Mac with GarageBand)
  - `node tools/audio/sfx.mjs` sound effects
- `tools/bot.mjs` the automated player behind `npm test`. `--level 2` tests one level; `fast`, `chase` or `solve` runs one kind of test.
- `tools/flightbot.mjs` plays the flight of level 6 (`node tools/flightbot.mjs 12 normal`) as a sharp, an average and a new player and tells where they get hit.
- `tools/shot.mjs` screenshots of any scene; `tools/map.js` a map of the whole level; `tools/casual.mjs` how hard each section is for an average player.
- `tools/fair.mjs` (`node tools/fair.mjs 4` for level 4) steps, runs and jumps off every edge in the cave and fails if he can land on something harmful that was not on the screen when he left the ground.

## Tuning

- Flash's speed, jump and gravity: `P` at the top of `js/sim/player.js`
- The flight: `FLY` (steering, fire, roll), `LEVELS` (the three difficulties) and `FOES` (what drones take) at the top of `js/sim/flight.js`; how fast he flies and how wide each street is: `speed` and `width` in `js/levels/flight6.js`; how high above the road he stays: `LIFT` there
- Difficulty settings, wizard health and how hard the cloud presses (`chase`): `DIFFICULTY` in `js/sim/world.js`
- How close the cloud stays: `LEASH` in `js/sim/chase.js`; how fast it is: `speed` in each `L.chaseFrom()` of the level. Sideways it never waits, so keep loops out of that stretch
