# Godzilla 2 — Lunar Siege

Open `index.html` in a browser or use the card on the Planet Kodiak Games homepage. The game runs from static files. It draws to a 320 × 240 canvas and advances game logic at 60 ticks per second.

## How to play

Head right and knock out each gun. Destroying a gun restores life and power. A boss guards the far end of each stage. Watch the attack name at the bottom when the boss winds up. Guard shots from the front, jump over charges and ground waves, and get out of marked impact zones.

| Move | Keyboard | Touch |
| --- | --- | --- |
| Choose and start | Arrows and Enter | Tap a choice or use Select and Start |
| Walk | Left / Right or A / D | Left / Right |
| Jump | Up or W | Up |
| Guard | Hold Down or S | Hold Down |
| Punch high | Z | Punch |
| Kick low | X | Kick |
| Tail sweep | Down + X | Down + Kick |
| Atomic breath | Space or C | Beam |
| Pause | P or Escape | Pause icon |
| Sound | M | Speaker icon or Mute |

Hold punch or kick to repeat. Atomic breath costs half the power meter. Melee hits and blocks recharge it faster. You can change directions and jump by sliding your thumb across the pad.

After Tokyo Bay, choose the order of the three outer worlds. Thalassa adds eight life points, Viridia accelerates beam recharge and Pyros adds one damage point to melee hits. Clear all three to open the Lunar Citadel.

Continue and Retry use the last checkpoint. The game saves on world selection, at stage entry, after the second gun on longer stages and before each boss. The browser stores the checkpoint, sound setting and high score locally when storage is available. Ending the campaign clears its checkpoint.

## Artwork and sound

The playable character uses `img/dragon.png` directly. The other monster sheets come from the supplied `img` folder. The title portrait, vehicles, gun, explosion and terrain pieces in `art` are local copies from the original Godzilla project. Sprite reference and credits are available in the [Monster of Monsters catalog at The Spriters Resource](https://www.spriters-resource.com/nes/godzillamom/). No game assets are loaded from that site at runtime.

The title lettering, bitmap type, parallax scenes and star map are drawn in JavaScript. Sprite rectangles in `js/sprites.js` use the source sheets' doubled coordinates with pivots in game pixels. The local effects bank contains original sounds generated with Sound, trimmed and mixed to mono.

## Optional regression test

With Playwright Core and its Chromium browser installed, run `node godzilla2/tests/campaign.cjs` from the repository root. It plays all six routes with simulated inputs and checks every boss defeat, stage completion and ending.
