# Godzilla 2 — Lunar Siege

Open `index.html` in a browser or use the card on the Planet Kodiak Games homepage. The game runs from static files. It draws to a 320 × 240 canvas and advances game logic at 60 ticks per second.

## How to play

Head right and knock out each gun. Destroying a gun restores life and power. A boss guards the far end of each stage. Watch the attack name at the bottom when the boss winds up. Guard shots from the front, jump over charges and ground waves, and get out of marked impact zones.

| Move | Keyboard | Touch |
| --- | --- | --- |
| Choose and start | Arrows and Enter | Tap a choice or use Select and Start |
| Walk | Left / Right or A / D | Left / Right |
| Jump | Up or W | Up |
| Duck and guard | Hold Down, S or C | Hold Down |
| Punch high | Z or J | Punch |
| Kick low | X or K | Kick |
| Tail spin | Hold Down, S or C and press Space or L | Spin or Down + Beam |
| Atomic breath | Space or L | Beam |
| Pause | P or Escape | Pause icon |
| Sound | M | Speaker icon or Mute |

On a phone, jump with Up and tap Spin with your other thumb. Hold Spin to keep spinning. On a keyboard, jump, then hold Down and press Space before landing. Hold both keys to keep spinning. You can also jump during a spin.

Hold punch or kick to repeat. Atomic breath costs half the power meter. Melee hits and blocks recharge it faster. Tail spins cost no power.

Every third regular enemy you defeat drops a spinning life capsule at chest height. Touch it within five seconds to recover up to six life points. It blinks for the last second. Collecting one at full health shows “LIFE FULL.” Guns restore health directly.

After Tokyo Bay, choose the order of the three outer worlds. Thalassa adds eight life points, Viridia accelerates beam recharge and Pyros adds one damage point to melee hits. Clear all three to open the Lunar Citadel.

Continue and Retry use the last checkpoint. The game saves on world selection, at stage entry, after every second gun if any guns remain, and before each boss. The browser stores the checkpoint, sound setting and high score locally when storage is available. Ending the campaign clears its checkpoint.

The ending plays automatically after the last stage. Tap the screen or press Enter during the scene to skip to the final score.

## Analytics

The hosted game uses the site's GA4 property. Filter for `PlayGodzilla2` to see `game_action` values of `start`, `win` and `lose`. A new attempt starts when a player enters a world or restores a playable checkpoint. Pausing, resuming and walking into the boss arena do not count as additional starts.

`game_level` identifies the world regardless of play order. Tokyo is 1, Thalassa is 2, Viridia is 3, Pyros is 4 and Luna is 5. A win on level 5 means the player completed the campaign. `game_difficulty` is `normal` and `game_details` follows the original game's format, such as `normal:level5:win`.

Opening a local file or playing on localhost or a loopback address skips the Google tag.

## Artwork and sound

The playable character uses `img/dragon.png` directly. The other monster sheets come from the supplied `img` folder. The title portrait, vehicles, gun, explosion and terrain pieces in `art` are local copies from the original Godzilla project. Sprite reference and credits are available in the [Monster of Monsters catalog at The Spriters Resource](https://www.spriters-resource.com/nes/godzillamom/). No game assets are loaded from that site at runtime.

The title lettering, bitmap type, parallax scenes and star map are drawn in JavaScript. Most sprite rectangles in `js/sprites.js` use doubled coordinates with pivots in game pixels. The ships, plant, explosions, machinery and life capsule in `img/nes-misc.png` use native resolution. The local effects bank contains original sounds generated with Sound, trimmed and mixed to mono.

## Optional regression test

With Playwright Core and its Chromium browser installed, run `node godzilla2/tests/campaign.cjs` from the repository root. It plays all six routes with simulated inputs and checks boss entrances, stage completion, the ending, defeat and retry, checkpoints, alternate keys, life drops and airborne spins with keyboard and touch controls.
