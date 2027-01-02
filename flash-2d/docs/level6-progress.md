# Level 6 "Silver Wings": plan and progress

Working notes, so that the job can be picked up again at any point. Nothing here is needed by the game.

## What was asked for
- Starts in the city: Flash transforms into his winged armor, then a short stretch of ordinary side-scrolling.
- Then the level changes over into a 3D flight seen from behind Flash, in the spirit of Star Fox 64: towards the Tower, down long
  streets with buildings left and right, between skyscrapers, a few turns through side streets on to another street. Some buildings can be
  flown over, most cannot. Drones to fight on the way. It ends at the base of the Tower.
- Buildings look decently real: not cartoony, not pixelated. Same style and colours as the rest otherwise.
- Starts easy, gets steadily harder. Flying is intuitive, very responsive, never frustrating.
- Phone, keyboard and controller. Nothing is committed unless Cory asks.

## Decisions
- Era: fifty years earlier, right after Level 5; the same sunset. Zeatoe's scouts are heading for the Tower, and so is Flash.
- No new library: a small WebGL2 renderer of our own (the game has no dependencies).
- Flash is Cory's kit (`armor_on`, `wings_out`, `flight_rear_*`, `flight_side_*`, `lift`, `land`), never redrawn; for the big 3D view the same
  cells are enlarged smoothly.
- Flight is on rails along the streets. Move = arrows / WASD / stick; fire = Space or V (hold); roll = Shift (throws shots back).
  Same buttons as the rest of the game on pad and touch. Up is up; can be inverted under Options.
- Three bolts as always, but in the armor each one takes two hits.
- Checkpoints at every new street.

## Files
| | |
|---|---|
| `js/levels/level6.js` | the side-scrolling opening, and the route and waves of the flight |
| `js/sim/flight.js`, `js/sim/route.js` | the flight itself, no drawing (runs under Node for tests) |
| `js/render/flight/` | the 3D city: WebGL helpers, shaders, buildings, drones |
| `js/scenes/flight.js` | the scene: camera, HUD, hints, sound |
| `tools/flightbot.mjs` | plays the flight without a screen, to check that it is fair |

## Status: finished, playable from start to end
- opening: suit-up, short run with gliding wings, takeoff, change-over into 3D (`js/levels/level6.js`, `js/sim/takeoff.js`)
- flight: seven quarters, six checkpoints in the air, seven kinds of drones, obstacles, rings, bolts (`js/levels/flight6.js`, `js/sim/flight.js`)
- arrival at the Tower, results, saving, back to the menu (`js/scenes/flight.js`)
- keyboard, touch and controller, hints for each, up/down can be swapped under Options, Game, Flying
- music `level6` and `tower`, eleven new sounds (`tools/audio/compose.py`, `tools/audio/sfx.mjs`)
- README.md, SPRITES.md, dev mode (`npm run dev level6`, `npm run dev level6 fly`, `g1` to `g6`), app built

## Changed after Cory's first run
- no buildings on the road any more: only bridges, flying traffic, beams and barriers. Low houses to fly over lie at the corners, where the way rises over them
- 43 bridges in six kinds (road, stone, truss, arch, cable, rail with a moving train), undersides from 12 to 31 m; `bridge(s, style, y)` in `js/levels/flight6.js`, looks in `City.bridge()`
- flying under a bridge: only its front hurts, a near miss is helped past the edge, the camera goes the same way as Flash, edges turn red before a crash (`help()`, `gap()`, `meets()` in `js/sim/flight.js`)
- keyboard and controller: Down climbs, Up dives (Options, Game, Flying); touch follows the thumb
- the Tower's flicker: its four pyramids had faces in the same plane; they are one shape now (`foot` in `js/render/flight/shapes.js`)

- no black lines in 3D: Flash comes from Cory's `references/Flash_Lineless_Kit/`, the two landing drawings had their lines taken out (`landing.js`), outlines of drones are off (`LINES` in `js/render/flight/models.js`)
- shots fly straight through the city and stop at walls (`straight()`, `shoot()`, `house()` in `js/sim/flight.js`); sights and lock follow the same line, nothing round a corner can be hit, drones only fire with a clear view
- the whole way lies 5.6 m higher (`LIFT` in `js/levels/flight6.js`): lowest 8 m above the road instead of 2.4, same room to move; trees, lamps and hanging signs keep out of it

## Tested
- Levels 1 to 6 with the automated player (`npm test`); the flight with `node tools/flightbot.mjs 12 normal` (also easy and hard)
- real key presses, real touches at phone size, a pretend controller; dying, game over, retry; the whole flight in the real scene

## Not tested, or up to taste
- on a real phone, and with a real controller
- how it feels: speed, difficulty and loudness are Cory's call. Where to change them: README.md, "Tuning"
