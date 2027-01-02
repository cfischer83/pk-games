# Characters and their animations

Flash, Zean, Foxina and Keenara come from the sprite kits in `references/`. Every clip of every kit is in the game and can be used by name, whether or not a level shows it yet. To plan something new, pick a name from the tables below: "Zean uses `zean.glide_side_level` when he falls".

The kits' own players are the best way to see a clip move: open `Preview.html` in the kit's folder.

## How it fits together

| | |
|---|---|
| `references/<Kit>/` | the kits as delivered; never changed by the game |
| `npm run heroes` | brings them in: trims and packs the cells into `img/sprites/heroes/` and rewrites the tables and pictures of this document. `npm run heroes zean` does one |
| `js/render/heroes.js` | which clip the game plays for which pose (`POSES`). To swap an animation, change one line there |
| `SPRITES.md`, `docs/sprites/` | this document |

**A new version of a kit:** put it in its folder under `references/` and run `npm run heroes`. As long as clip names stay the same, nothing else changes.

**A new character:** add the kit's folder to `KITS` in `tools/art/heroes.js`, a line to `POSES`, two markers here, and name the character in the `cast` of the levels that need it (`cast: ['zean', 'foxina', 'keenara']`). Flash is always loaded. Amanda's kit is in `references/` but not in the game yet.

## Rules

- **Names** are `<character>.<clip>`, for example `flash.armor_on`. The clip name is the kit's own.
- **Size:** the kits have twice the game's resolution and are drawn at half size, so Flash stands 52 game pixels tall. His hit box did not change.
- **Origin:** cells are 192x144 with the origin at (96, 120), between the feet. The game places characters by their middle, 20 game pixels above the ground (14 for a ball); `POSES` can give a pose another point with `at`.
- **Direction:** everything faces right. Draw with `flip: true` to face left.
- **Time:** clips keep the kit's timing, also where frames differ in length. Only `walk` goes by distance (see `stride`).
- **`_armored`** is the silver suit without open wings. For Keenara, who is metal already, it means wings folded on her back.
- **`silver_…`** clips are not in the kit: they are the kit's own spin, roll, spin dash, hurt, brake and arms-raised cells in the colours of the armor, made by `npm run heroes`, because the kit has no armored versions of them. If a new kit brings its own, put those names in `POSES` instead.
- **Two Flash kits.** Side-scrolling levels use `references/Flash_Unified_Kit/`, with outlines. Levels flown in 3D use `references/Flash_Lineless_Kit/`, the same cells without outlines, because nothing else in the 3D world has any. Cells, clips, timing and origins are the same in both.
- **In 3D** (level 6) the game uses `flight_rear_level`, `flight_rear_left`, `flight_rear_right` and `flight_side_level` of the lineless kit, enlarged three times. After a change to that kit run `npx electron tools/canvas.mjs tools/art/flight/flash.js`. For another clip add its cells to `CLIPS` at the top of that file.
- **Movement** is the game's job: clips play on the spot. A pose with a `stride` in `POSES` is timed by distance, so the feet do not slide.

Drawing a clip, `t` in seconds:

```js
const a = A.anims['zean.glide_front'];
A.draw(g, 'zean.glide_front', t * a.fps, x, y, { flip: face < 0 });
```

## What the game plays now

<!-- poses -->
| Name in the game | When | Plays |
|---|---|---|
| `flash.idle` | standing | `stand` |
| `flash.bored` | standing for five seconds: taps his foot | `original_look_front` |
| `flash.lookup` | Up held | `look_up` |
| `flash.crouch` | Down held | `original_crouch` |
| `flash.walk` | setting off, and in the closing scenes | `walk` |
| `flash.run` | running | `run` |
| `flash.sprint` | top speed, also in the air | `original_dash` |
| `flash.skid` | braking | `original_brake` |
| `flash.push` | against a wall | `original_push` |
| `flash.balance` | at an edge | `original_balance` |
| `flash.ball` | jumping and rolling | `original_spin` |
| `flash.spindash` | charging a spin dash | `original_roll` |
| `flash.homing` | homing dash | `original_spin_dash` |
| `flash.spring` | thrown up by a spring | `original_rise` |
| `flash.fall` | falling | `original_jump` |
| `flash.hurt` | hit | `original_hurt` |
| `flash.dead` | life lost | `original_arms_raised` |
| `flash.shoot_stand` | laser, standing | `original_cannon_fire` |
| `flash.shoot_run` | laser, running | `original_cannon_run` |
| `flash.shoot_sprint` | laser, at top speed | `original_cannon_dash` |
| `flash.shoot_air` | laser, in the air | `original_cannon_stride` |
| `flash.shoot_crouch` | laser, crouching | `original_cannon_crouch` |
| `flash.victory` | level finished | `original_cannon_raise` |
| `flash.nod` | closing scenes: nods to his friends | cells 0, 64, 65, 66, 67, 0 |
| `flash.a_idle` | in armor: standing | `stand_armored` |
| `flash.a_bored` | in armor: standing for five seconds: taps his foot | `stand_armored` |
| `flash.a_lookup` | in armor: Up held | `look_up_armored` |
| `flash.a_crouch` | in armor: Down held | `look_down_armored` |
| `flash.a_walk` | in armor: setting off, and in the closing scenes | `walk_armored` |
| `flash.a_run` | in armor: running | `run_armored` |
| `flash.a_sprint` | in armor: top speed, also in the air | `run_armored` |
| `flash.a_skid` | in armor: braking | `silver_brake` |
| `flash.a_push` | in armor: against a wall | `walk_armored` |
| `flash.a_balance` | in armor: at an edge | `stand_armored` |
| `flash.a_ball` | in armor: jumping and rolling | `silver_spin` |
| `flash.a_spindash` | in armor: charging a spin dash | `silver_roll` |
| `flash.a_homing` | in armor: homing dash | `silver_spin_dash` |
| `flash.a_spring` | in armor: thrown up by a spring | `flight_side_climb` |
| `flash.a_fall` | in armor: falling | `hover_armored` |
| `flash.a_climb` | in armor: double jump, on the way up | `flight_side_climb` |
| `flash.a_glide` | in armor: wings open after a double jump, Jump held | `flight_side_level` |
| `flash.a_hurt` | in armor: hit | `silver_hurt` |
| `flash.a_dead` | in armor: life lost | `silver_arms_raised` |
| `flash.a_shoot_stand` | in armor: laser, standing | cells 24 |
| `flash.a_shoot_run` | in armor: laser, running | `run_armored` |
| `flash.a_shoot_sprint` | in armor: laser, at top speed | `run_armored` |
| `flash.a_shoot_air` | in armor: laser, in the air | `flight_side_level` |
| `flash.a_shoot_crouch` | in armor: laser, crouching | cells 24 |
| `flash.a_victory` | in armor: level finished | `look_up_armored` |
| `zean.idle` | closing scenes: standing | `stand` |
| `zean.walk` | closing scenes: walking | `walk` |
| `zean.greet` | closing scenes: nods back | cells 0, 64, 65, 66, 67, 0 |
| `foxina.idle` | closing scenes: standing | `stand` |
| `foxina.walk` | closing scenes: walking | `walk` |
| `foxina.greet` | closing scenes: crosses her arms | `arms_crossed` |
| `keenara.idle` | closing scenes: standing | `stand` |
| `keenara.walk` | closing scenes: walking | `walk` |
| `keenara.greet` | closing scenes: takes her ready stance | `ready_stance` |
<!-- /poses -->

Flash's laser leaves his metal fist. The kit still calls those clips `cannon`.

## Joining clips

Many clips begin or end on the same picture as their neighbour. Skip one of the two when playing them in a row.

| To do this | Play |
|---|---|
| put the suit on, take it off | `stand` > `armor_on` > `stand_armored` ... `armor_off` > `stand` |
| take off and fly (all four) | `stand_armored` > `wings_out` > `stand_winged` > `lift` > `hover_armored` > any `flight_...` |
| land again | `hover_armored` > `land` > `stand_winged` > `wings_in` > `stand_armored` |
| the whole take-off in one clip | `power_flight` |
| Zean glides without the suit | `glide_launch` > `glide_side_level` (or `_climb`, `_dive`, `glide_rear_...`, `glide_front`) > `glide_land`; `free_glide` shows it in one piece |
| Foxina's or Keenara's staff jump | `staff_leap` for a jump of fixed length; for any other, hold its first frame, loop `staff_jump`, hold the first frame again |
| Keenara swings on a rope | `rope_swing`; the rope runs on from (132, 6) in the cell to wherever it is tied |
| Keenara fires | `original_cannon_raise`, then `original_cannon_fire` or `blaster_burst` (three shots) |

**Keenara's shots.** `A.shots.keenara[cell]` gives `[x, y, angle, release]` for every firing cell, in kit pixels from the origin at her feet (halve them for game pixels, mirror x when she faces left). When a frame with `release` 1 begins, send off one bolt: loop `keenara.plasma_bolt` while it flies and play `keenara.plasma_impact` once where it hits. The cell being shown is `A.anims[name].cells[frame]`.

**Only some have them.** Foxina and Zean have no `original_cannon_...` clips, only Zean glides, and the staff belongs to Foxina and Keenara.

## Flash

![Flash's clips](docs/sprites/flash.png)

<!-- clips:flash -->
| Name in the game | What it is | Group | Frames | Length | | Kit cells |
|---|---|---|---|---|---|---|
| `flash.stand` | Stand · No suit | Ground | 8 | 1.28 s | loops | 0–7 |
| `flash.stand_armored` | Stand · Metal | Ground | 8 | 1.28 s | loops | 8–15 |
| `flash.walk` | Walk · No suit | Ground | 8 | 0.8 s | loops | 16–23 |
| `flash.walk_armored` | Walk · Metal | Ground | 8 | 0.8 s | loops | 24–31 |
| `flash.run` | Run · No suit | Ground | 8 | 0.48 s | loops | 32–39 |
| `flash.run_armored` | Run · Metal | Ground | 8 | 0.48 s | loops | 40–47 |
| `flash.look_up` | Look up · No suit | Ground | 8 | 1.2 s | loops | 48–55 |
| `flash.look_up_armored` | Look up · Metal | Ground | 8 | 1.2 s | loops | 56–63 |
| `flash.look_down` | Look down · No suit | Ground | 8 | 1.2 s | loops | 64–71 |
| `flash.look_down_armored` | Look down · Metal | Ground | 8 | 1.2 s | loops | 72–79 |
| `flash.armor_on` | Suit on | Armor | 16 | 1.14 s | once | 80–95 |
| `flash.armor_off` | Suit off | Armor | 16 | 1.08 s | once | 96–111 |
| `flash.wings_out` | Deploy wings | Armor | 16 | 0.97 s | once | 112–127 |
| `flash.wings_in` | Retract wings | Armor | 16 | 0.97 s | once | 127 … 112 |
| `flash.stand_winged` | Stand · Wings open | Armor | 8 | 1.16 s | loops | 128–135 |
| `flash.hover_armored` | Armored hover | Flight | 8 | 1.08 s | loops | 136–143 |
| `flash.flight_side_level` | Side · Level | Flight | 8 | 0.8 s | loops | 144–151 |
| `flash.flight_rear_level` | Rear · Level | Flight | 8 | 0.8 s | loops | 152–159 |
| `flash.flight_side_climb` | Side · Climb | Flight | 8 | 0.8 s | loops | 160–167 |
| `flash.flight_rear_left` | Rear · Left bank | Flight | 8 | 0.8 s | loops | 168–175 |
| `flash.flight_side_dive` | Side · Dive | Flight | 8 | 0.8 s | loops | 176–183 |
| `flash.flight_rear_right` | Rear · Right bank | Flight | 8 | 0.8 s | loops | 184–191 |
| `flash.original_idle` | Idle | Classic | 1 | 0.14 s | once | 192 |
| `flash.original_look_front` | Look front | Classic | 4 | 0.54 s | loops | 193–196 |
| `flash.original_look_up` | Look up | Classic | 1 | 0.14 s | once | 197 |
| `flash.original_crouch` | Crouch | Classic | 1 | 0.14 s | once | 198 |
| `flash.original_run` | Run | Classic | 6 | 0.54 s | loops | 199–204 |
| `flash.original_dash` | Dash | Classic | 4 | 0.26 s | loops | 205–208 |
| `flash.original_spin` | Spin | Classic | 4 | 0.36 s | loops | 209–212 |
| `flash.original_brake` | Brake | Classic | 2 | 0.27 s | loops | 213–214 |
| `flash.original_push` | Push | Classic | 4 | 0.54 s | loops | 215–218 |
| `flash.original_balance` | Balance | Classic | 2 | 0.27 s | loops | 219–220 |
| `flash.original_hurt` | Hurt | Classic | 2 | 0.27 s | once | 221–222 |
| `flash.original_arms_raised` | Arms raised | Classic | 1 | 0.14 s | once | 223 |
| `flash.original_rise` | Rise | Classic | 1 | 0.14 s | once | 224 |
| `flash.original_jump` | Jump | Classic | 1 | 0.14 s | once | 225 |
| `flash.original_roll` | Roll | Classic | 4 | 0.26 s | loops | 226–229 |
| `flash.original_spin_dash` | Spin dash | Classic | 2 | 0.13 s | loops | 230–231 |
| `flash.original_cannon_raise` | Fist wind-up | Classic | 3 | 0.41 s | once | 232–234 |
| `flash.original_cannon_fire` | Metal punch | Classic | 2 | 0.27 s | loops | 235–236 |
| `flash.original_cannon_run` | Run · Fist forward | Classic | 6 | 0.54 s | loops | 237–242 |
| `flash.original_cannon_dash` | Dash · Fist forward | Classic | 4 | 0.26 s | loops | 243–246 |
| `flash.original_cannon_stride` | Punch stride | Classic | 2 | 0.27 s | loops | 247–248 |
| `flash.original_cannon_crouch` | Crouching punch | Classic | 1 | 0.14 s | once | 249 |
| `flash.lift` | Lift off | Flight | 8 | 0.51 s | once | 128, 250–255, 136 |
| `flash.land` | Touch down | Flight | 8 | 0.51 s | once | 136 … 128 |
| `flash.power_flight` | Suit up and lift off | Armor | 47 | 3.84 s | once | 80–95, 112–128, 250–255, 136–143 |
| `flash.silver_spin` | Spin · Metal | Armor, recoloured | 4 | 0.36 s | loops | 256–259 |
| `flash.silver_roll` | Roll · Metal | Armor, recoloured | 4 | 0.26 s | loops | 260–263 |
| `flash.silver_spin_dash` | Spin dash · Metal | Armor, recoloured | 2 | 0.13 s | loops | 264–265 |
| `flash.silver_hurt` | Hurt · Metal | Armor, recoloured | 2 | 0.27 s | once | 266–267 |
| `flash.silver_brake` | Brake · Metal | Armor, recoloured | 2 | 0.27 s | loops | 268–269 |
| `flash.silver_arms_raised` | Arms raised · Metal | Armor, recoloured | 1 | 0.14 s | once | 270 |
<!-- /clips:flash -->

## Zean

![Zean's clips](docs/sprites/zean.png)

<!-- clips:zean -->
| Name in the game | What it is | Group | Frames | Length | | Kit cells |
|---|---|---|---|---|---|---|
| `zean.stand` | Stand · No suit | Ground | 8 | 1.28 s | loops | 0–7 |
| `zean.stand_armored` | Stand · Metal | Ground | 8 | 1.28 s | loops | 8–15 |
| `zean.walk` | Walk · No suit | Ground | 8 | 0.8 s | loops | 16–23 |
| `zean.walk_armored` | Walk · Metal | Ground | 8 | 0.8 s | loops | 24–31 |
| `zean.run` | Run · No suit | Ground | 8 | 0.48 s | loops | 32–39 |
| `zean.run_armored` | Run · Metal | Ground | 8 | 0.48 s | loops | 40–47 |
| `zean.look_up` | Look up · No suit | Ground | 8 | 1.2 s | loops | 48–55 |
| `zean.look_up_armored` | Look up · Metal | Ground | 8 | 1.2 s | loops | 56–63 |
| `zean.look_down` | Look down · No suit | Ground | 8 | 1.2 s | loops | 64–71 |
| `zean.look_down_armored` | Look down · Metal | Ground | 8 | 1.2 s | loops | 72–79 |
| `zean.armor_on` | Suit on | Armor | 16 | 1.14 s | once | 80–95 |
| `zean.armor_off` | Suit off | Armor | 16 | 1.08 s | once | 96–111 |
| `zean.wings_out` | Deploy wings | Armor | 16 | 0.97 s | once | 112–127 |
| `zean.wings_in` | Retract wings | Armor | 16 | 0.97 s | once | 127 … 112 |
| `zean.stand_winged` | Stand · Wings open | Armor | 8 | 1.16 s | loops | 128–135 |
| `zean.hover_armored` | Armored hover | Flight | 8 | 1.08 s | loops | 136–143 |
| `zean.flight_side_level` | Side · Level | Flight | 8 | 0.8 s | loops | 144–151 |
| `zean.flight_rear_level` | Rear · Level | Flight | 8 | 0.8 s | loops | 152–159 |
| `zean.flight_side_climb` | Side · Climb | Flight | 8 | 0.8 s | loops | 160–167 |
| `zean.flight_rear_left` | Rear · Left bank | Flight | 8 | 0.8 s | loops | 168–175 |
| `zean.flight_side_dive` | Side · Dive | Flight | 8 | 0.8 s | loops | 176–183 |
| `zean.flight_rear_right` | Rear · Right bank | Flight | 8 | 0.8 s | loops | 184–191 |
| `zean.original_idle` | Idle | Classic | 1 | 0.14 s | once | 192 |
| `zean.original_look_front` | Look front | Classic | 4 | 0.54 s | loops | 193–196 |
| `zean.original_look_up` | Look up | Classic | 1 | 0.14 s | once | 197 |
| `zean.original_crouch` | Crouch | Classic | 1 | 0.14 s | once | 198 |
| `zean.original_run` | Run | Classic | 6 | 0.54 s | loops | 199–204 |
| `zean.original_dash` | Dash | Classic | 4 | 0.26 s | loops | 205–208 |
| `zean.original_spin` | Spin | Classic | 4 | 0.36 s | loops | 209–212 |
| `zean.original_brake` | Brake | Classic | 2 | 0.27 s | loops | 213–214 |
| `zean.original_push` | Push | Classic | 4 | 0.54 s | loops | 215–218 |
| `zean.original_balance` | Balance | Classic | 2 | 0.27 s | loops | 219–220 |
| `zean.original_hurt` | Hurt | Classic | 2 | 0.27 s | once | 221–222 |
| `zean.original_arms_raised` | Arms raised | Classic | 1 | 0.14 s | once | 223 |
| `zean.original_rise` | Rise | Classic | 1 | 0.14 s | once | 224 |
| `zean.original_jump` | Jump | Classic | 1 | 0.14 s | once | 225 |
| `zean.original_roll` | Roll | Classic | 4 | 0.26 s | loops | 226–229 |
| `zean.original_spin_dash` | Spin dash | Classic | 2 | 0.13 s | loops | 230–231 |
| `zean.glide_front` | Front · Glide | Glide | 8 | 0.8 s | loops | 232–239 |
| `zean.glide_rear_level` | Rear · Level | Glide | 8 | 0.8 s | loops | 240–247 |
| `zean.lift` | Lift off | Flight | 8 | 0.51 s | once | 128, 250–255, 136 |
| `zean.land` | Touch down | Flight | 8 | 0.51 s | once | 136 … 128 |
| `zean.power_flight` | Suit up and lift off | Armor | 47 | 3.84 s | once | 80–95, 112–128, 250–255, 136–143 |
| `zean.glide_side_level` | Side · Level | Glide | 8 | 0.8 s | loops | 256–263 |
| `zean.glide_side_climb` | Side · Climb | Glide | 8 | 0.8 s | loops | 264–271 |
| `zean.glide_side_dive` | Side · Dive | Glide | 8 | 0.8 s | loops | 272–279 |
| `zean.glide_rear_left` | Rear · Left bank | Glide | 8 | 0.8 s | loops | 280–287 |
| `zean.glide_rear_right` | Rear · Right bank | Glide | 8 | 0.8 s | loops | 288–295 |
| `zean.flight_forward` | Forward · Fists out | Flight | 8 | 0.8 s | loops | 296–303 |
| `zean.flight_attached` | Arm-mounted wings | Flight | 8 | 0.92 s | loops | 304–311 |
| `zean.original_idle_armored` | Idle · Metal | Classic armor | 1 | 0.14 s | once | 320 |
| `zean.original_look_front_armored` | Look front · Metal | Classic armor | 4 | 0.54 s | loops | 321–324 |
| `zean.original_look_up_armored` | Look up · Metal | Classic armor | 1 | 0.14 s | once | 325 |
| `zean.original_crouch_armored` | Crouch · Metal | Classic armor | 1 | 0.14 s | once | 326 |
| `zean.original_run_armored` | Run · Metal | Classic armor | 6 | 0.54 s | loops | 327–332 |
| `zean.original_dash_armored` | Dash · Metal | Classic armor | 4 | 0.26 s | loops | 333–336 |
| `zean.original_spin_armored` | Spin · Metal | Classic armor | 4 | 0.36 s | loops | 337–340 |
| `zean.original_brake_armored` | Brake · Metal | Classic armor | 2 | 0.27 s | loops | 341–342 |
| `zean.original_push_armored` | Push · Metal | Classic armor | 4 | 0.54 s | loops | 343–346 |
| `zean.original_balance_armored` | Balance · Metal | Classic armor | 2 | 0.27 s | loops | 347–348 |
| `zean.original_hurt_armored` | Hurt · Metal | Classic armor | 2 | 0.27 s | once | 349–350 |
| `zean.original_arms_raised_armored` | Arms raised · Metal | Classic armor | 1 | 0.14 s | once | 351 |
| `zean.original_rise_armored` | Rise · Metal | Classic armor | 1 | 0.14 s | once | 352 |
| `zean.original_jump_armored` | Jump · Metal | Classic armor | 1 | 0.14 s | once | 353 |
| `zean.original_roll_armored` | Roll · Metal | Classic armor | 4 | 0.26 s | loops | 354–357 |
| `zean.original_spin_dash_armored` | Spin dash · Metal | Classic armor | 2 | 0.13 s | loops | 358–359 |
| `zean.glide_launch` | Leap into glide | Glide | 12 | 0.95 s | once | 0, 248–249, 312–319, 256 |
| `zean.glide_land` | Glide landing | Glide | 10 | 0.88 s | once | 256, 360–367, 0 |
| `zean.free_glide` | Glide sequence | Glide | 85 | 8.13 s | once | 0 … 0 |
| `zean.flight_banked_dive` | Banked dive | Flight | 8 | 0.8 s | loops | 368–375 |
| `zean.flight_takeoff` | Takeoff · Rear ¾ | Flight | 8 | 0.8 s | loops | 376–383 |
<!-- /clips:zean -->

## Foxina

![Foxina's clips](docs/sprites/foxina.png)

<!-- clips:foxina -->
| Name in the game | What it is | Group | Frames | Length | | Kit cells |
|---|---|---|---|---|---|---|
| `foxina.stand` | Stand · No suit | Ground | 8 | 1.28 s | loops | 0–7 |
| `foxina.stand_armored` | Stand · Metal | Ground | 8 | 1.28 s | loops | 8–15 |
| `foxina.walk` | Walk · No suit | Ground | 8 | 0.8 s | loops | 16–23 |
| `foxina.walk_armored` | Walk · Metal | Ground | 8 | 0.8 s | loops | 24–31 |
| `foxina.run` | Run · No suit | Ground | 8 | 0.48 s | loops | 32–39 |
| `foxina.run_armored` | Run · Metal | Ground | 8 | 0.48 s | loops | 40–47 |
| `foxina.look_up` | Look up · No suit | Ground | 8 | 1.2 s | loops | 48–55 |
| `foxina.look_up_armored` | Look up · Metal | Ground | 8 | 1.2 s | loops | 56–63 |
| `foxina.look_down` | Look down · No suit | Ground | 8 | 1.2 s | loops | 64–71 |
| `foxina.look_down_armored` | Look down · Metal | Ground | 8 | 1.2 s | loops | 72–79 |
| `foxina.armor_on` | Suit on | Armor | 16 | 1.14 s | once | 80–95 |
| `foxina.armor_off` | Suit off | Armor | 16 | 1.08 s | once | 96–111 |
| `foxina.wings_out` | Deploy wings | Armor | 16 | 0.97 s | once | 112–127 |
| `foxina.wings_in` | Retract wings | Armor | 16 | 0.97 s | once | 127 … 112 |
| `foxina.stand_winged` | Stand · Wings open | Armor | 8 | 1.16 s | loops | 128–135 |
| `foxina.hover_armored` | Armored hover | Flight | 8 | 1.08 s | loops | 136–143 |
| `foxina.flight_side_level` | Side · Level | Flight | 8 | 0.8 s | loops | 144–151 |
| `foxina.flight_rear_level` | Rear · Level | Flight | 8 | 0.8 s | loops | 152–159 |
| `foxina.flight_side_climb` | Side · Climb | Flight | 8 | 0.8 s | loops | 160–167 |
| `foxina.flight_rear_left` | Rear · Left bank | Flight | 8 | 0.8 s | loops | 168–175 |
| `foxina.flight_side_dive` | Side · Dive | Flight | 8 | 0.8 s | loops | 176–183 |
| `foxina.flight_rear_right` | Rear · Right bank | Flight | 8 | 0.8 s | loops | 184–191 |
| `foxina.original_idle` | Idle | Classic | 1 | 0.14 s | once | 192 |
| `foxina.original_look_front` | Look front | Classic | 4 | 0.54 s | loops | 193–196 |
| `foxina.original_look_up` | Look up | Classic | 1 | 0.14 s | once | 197 |
| `foxina.original_crouch` | Crouch | Classic | 1 | 0.14 s | once | 198 |
| `foxina.original_run` | Run | Classic | 6 | 0.54 s | loops | 199–204 |
| `foxina.original_dash` | Dash | Classic | 4 | 0.26 s | loops | 205–208 |
| `foxina.original_spin` | Spin | Classic | 4 | 0.36 s | loops | 209–212 |
| `foxina.original_brake` | Brake | Classic | 2 | 0.27 s | loops | 213–214 |
| `foxina.original_push` | Push | Classic | 4 | 0.54 s | loops | 215–218 |
| `foxina.original_balance` | Balance | Classic | 2 | 0.27 s | loops | 219–220 |
| `foxina.original_hurt` | Hurt | Classic | 2 | 0.27 s | once | 221–222 |
| `foxina.original_arms_raised` | Arms raised | Classic | 1 | 0.14 s | once | 223 |
| `foxina.original_rise` | Rise | Classic | 1 | 0.14 s | once | 224 |
| `foxina.original_jump` | Jump | Classic | 1 | 0.14 s | once | 225 |
| `foxina.original_roll` | Roll | Classic | 4 | 0.26 s | loops | 226–229 |
| `foxina.original_spin_dash` | Spin dash | Classic | 2 | 0.13 s | loops | 230–231 |
| `foxina.arms_crossed` | Arms crossed · No suit | Signature | 8 | 1.38 s | loops | 232–239 |
| `foxina.arms_crossed_armored` | Arms crossed · Metal | Signature | 8 | 1.38 s | loops | 240–247 |
| `foxina.lift` | Lift off | Flight | 8 | 0.51 s | once | 128, 250–255, 136 |
| `foxina.land` | Touch down | Flight | 8 | 0.51 s | once | 136 … 128 |
| `foxina.power_flight` | Suit up and lift off | Armor | 47 | 3.84 s | once | 80–95, 112–128, 250–255, 136–143 |
| `foxina.original_idle_armored` | Idle · Metal | Classic armor | 1 | 0.14 s | once | 256 |
| `foxina.original_look_front_armored` | Look front · Metal | Classic armor | 4 | 0.54 s | loops | 257–260 |
| `foxina.original_look_up_armored` | Look up · Metal | Classic armor | 1 | 0.14 s | once | 261 |
| `foxina.original_crouch_armored` | Crouch · Metal | Classic armor | 1 | 0.14 s | once | 262 |
| `foxina.original_run_armored` | Run · Metal | Classic armor | 6 | 0.54 s | loops | 263–268 |
| `foxina.original_dash_armored` | Dash · Metal | Classic armor | 4 | 0.26 s | loops | 269–272 |
| `foxina.original_spin_armored` | Spin · Metal | Classic armor | 4 | 0.36 s | loops | 273–276 |
| `foxina.original_brake_armored` | Brake · Metal | Classic armor | 2 | 0.27 s | loops | 277–278 |
| `foxina.original_push_armored` | Push · Metal | Classic armor | 4 | 0.54 s | loops | 279–282 |
| `foxina.original_balance_armored` | Balance · Metal | Classic armor | 2 | 0.27 s | loops | 283–284 |
| `foxina.original_hurt_armored` | Hurt · Metal | Classic armor | 2 | 0.27 s | once | 285–286 |
| `foxina.original_arms_raised_armored` | Arms raised · Metal | Classic armor | 1 | 0.14 s | once | 287 |
| `foxina.original_rise_armored` | Rise · Metal | Classic armor | 1 | 0.14 s | once | 288 |
| `foxina.original_jump_armored` | Jump · Metal | Classic armor | 1 | 0.14 s | once | 289 |
| `foxina.original_roll_armored` | Roll · Metal | Classic armor | 4 | 0.26 s | loops | 290–293 |
| `foxina.original_spin_dash_armored` | Spin dash · Metal | Classic armor | 2 | 0.13 s | loops | 294–295 |
| `foxina.staff_jump` | Staff jump · No suit | Signature | 8 | 0.72 s | loops | 296–303 |
| `foxina.staff_jump_armored` | Staff jump · Metal | Signature | 8 | 0.72 s | loops | 304–311 |
| `foxina.sprint` | Sprint · No suit | Signature | 8 | 0.52 s | loops | 312–319 |
| `foxina.sprint_armored` | Sprint · Metal | Signature | 8 | 0.52 s | loops | 320–327 |
| `foxina.staff_leap` | Staff leap · No suit | Signature | 10 | 0.83 s | once | 248, 296–303, 248 |
| `foxina.staff_leap_armored` | Staff leap · Metal | Signature | 10 | 0.83 s | once | 249, 304–311, 249 |
| `foxina.flight_forward` | Forward · Fists out | Flight | 8 | 0.8 s | loops | 328–335 |
| `foxina.flight_attached` | Wings attached to arms | Flight | 8 | 0.92 s | loops | 336–343 |
| `foxina.flight_independent` | Independent wings | Flight | 8 | 0.84 s | loops | 344–351 |
| `foxina.flight_banked_dive` | Banked dive | Flight | 8 | 0.8 s | loops | 352–359 |
| `foxina.flight_takeoff` | Takeoff · Rear ¾ | Flight | 8 | 0.8 s | loops | 360–367 |
<!-- /clips:foxina -->

## Keenara

![Keenara's clips](docs/sprites/keenara.png)

<!-- clips:keenara -->
| Name in the game | What it is | Group | Frames | Length | | Kit cells |
|---|---|---|---|---|---|---|
| `keenara.stand` | Stand · Wingless | Ground | 8 | 1.28 s | loops | 0–7 |
| `keenara.stand_armored` | Stand · Tucked wings | Ground | 8 | 1.28 s | loops | 8–15 |
| `keenara.walk` | Walk · Wingless | Ground | 8 | 0.8 s | loops | 16–23 |
| `keenara.walk_armored` | Walk · Tucked wings | Ground | 8 | 0.8 s | loops | 24–31 |
| `keenara.run` | Run · Wingless | Ground | 8 | 0.48 s | loops | 32–39 |
| `keenara.run_armored` | Run · Tucked wings | Ground | 8 | 0.48 s | loops | 40–47 |
| `keenara.look_up` | Look up · Wingless | Ground | 8 | 1.2 s | loops | 48–55 |
| `keenara.look_up_armored` | Look up · Tucked wings | Ground | 8 | 1.2 s | loops | 56–63 |
| `keenara.look_down` | Look down · Wingless | Ground | 8 | 1.2 s | loops | 64–71 |
| `keenara.look_down_armored` | Look down · Tucked wings | Ground | 8 | 1.2 s | loops | 72–79 |
| `keenara.armor_on` | Equip silver wings | Armor | 16 | 1.14 s | once | 80–95 |
| `keenara.armor_off` | Dismiss silver wings | Armor | 16 | 1.08 s | once | 96–111 |
| `keenara.wings_out` | Spread wings | Armor | 16 | 0.97 s | once | 112–127 |
| `keenara.wings_in` | Fold wings | Armor | 16 | 0.97 s | once | 127 … 112 |
| `keenara.stand_winged` | Stand · Wings open | Armor | 8 | 1.16 s | loops | 128–135 |
| `keenara.hover_armored` | Hover | Flight | 8 | 1.08 s | loops | 136–143 |
| `keenara.flight_side_level` | Side · Level | Flight | 8 | 0.8 s | loops | 144–151 |
| `keenara.flight_rear_level` | Rear · Level | Flight | 8 | 0.8 s | loops | 152–159 |
| `keenara.flight_side_climb` | Side · Climb | Flight | 8 | 0.8 s | loops | 160–167 |
| `keenara.flight_rear_left` | Rear · Left bank | Flight | 8 | 0.8 s | loops | 168–175 |
| `keenara.flight_side_dive` | Side · Dive | Flight | 8 | 0.8 s | loops | 176–183 |
| `keenara.flight_rear_right` | Rear · Right bank | Flight | 8 | 0.8 s | loops | 184–191 |
| `keenara.original_idle` | Idle | Classic | 1 | 0.14 s | once | 192 |
| `keenara.original_look_front` | Look front | Classic | 4 | 0.54 s | loops | 193–196 |
| `keenara.original_look_up` | Look up | Classic | 1 | 0.14 s | once | 197 |
| `keenara.original_crouch` | Crouch | Classic | 1 | 0.14 s | once | 198 |
| `keenara.original_run` | Run | Classic | 6 | 0.54 s | loops | 199–204 |
| `keenara.original_dash` | Dash | Classic | 4 | 0.26 s | loops | 205–208 |
| `keenara.original_spin` | Spin | Classic | 4 | 0.36 s | loops | 209–212 |
| `keenara.original_brake` | Brake | Classic | 2 | 0.27 s | loops | 213–214 |
| `keenara.original_push` | Push | Classic | 4 | 0.54 s | loops | 215–218 |
| `keenara.original_balance` | Balance | Classic | 2 | 0.27 s | loops | 219–220 |
| `keenara.original_hurt` | Hurt | Classic | 2 | 0.27 s | once | 221–222 |
| `keenara.original_arms_raised` | Arms raised | Classic | 1 | 0.14 s | once | 223 |
| `keenara.original_rise` | Rise | Classic | 1 | 0.14 s | once | 224 |
| `keenara.original_jump` | Jump | Classic | 1 | 0.14 s | once | 225 |
| `keenara.original_roll` | Roll | Classic | 4 | 0.26 s | loops | 226–229 |
| `keenara.original_spin_dash` | Spin dash | Classic | 2 | 0.13 s | loops | 230–231 |
| `keenara.original_cannon_raise` | Raise arm · Wingless | Arm blaster | 3 | 0.41 s | once | 232–234 |
| `keenara.original_cannon_fire` | Fire · Wingless | Arm blaster | 2 | 0.27 s | loops | 235–236 |
| `keenara.original_cannon_run` | Run and shoot · Wingless | Arm blaster | 6 | 0.54 s | loops | 237–242 |
| `keenara.original_cannon_dash` | Dash and shoot · Wingless | Arm blaster | 4 | 0.26 s | loops | 243–246 |
| `keenara.original_cannon_stride` | Firing stride · Wingless | Arm blaster | 2 | 0.27 s | loops | 247–248 |
| `keenara.original_cannon_crouch` | Crouch and shoot · Wingless | Arm blaster | 1 | 0.14 s | once | 249 |
| `keenara.blaster_burst` | Triple burst · Wingless | Arm blaster | 12 | 1.02 s | once | 232–236, 235–236, 235–236, 234, 233, 232 |
| `keenara.lift` | Lift off | Flight | 8 | 0.51 s | once | 128, 250–255, 136 |
| `keenara.land` | Touch down | Flight | 8 | 0.51 s | once | 136 … 128 |
| `keenara.power_flight` | Equip wings and take off | Armor | 47 | 3.84 s | once | 80–95, 112–128, 250–255, 136–143 |
| `keenara.original_idle_armored` | Idle · Tucked wings | Classic armor | 1 | 0.14 s | once | 256 |
| `keenara.original_look_front_armored` | Look front · Tucked wings | Classic armor | 4 | 0.54 s | loops | 257–260 |
| `keenara.original_look_up_armored` | Look up · Tucked wings | Classic armor | 1 | 0.14 s | once | 261 |
| `keenara.original_crouch_armored` | Crouch · Tucked wings | Classic armor | 1 | 0.14 s | once | 262 |
| `keenara.original_run_armored` | Run · Tucked wings | Classic armor | 6 | 0.54 s | loops | 263–268 |
| `keenara.original_dash_armored` | Dash · Tucked wings | Classic armor | 4 | 0.26 s | loops | 269–272 |
| `keenara.original_spin_armored` | Spin · Tucked wings | Classic armor | 4 | 0.36 s | loops | 273–276 |
| `keenara.original_brake_armored` | Brake · Tucked wings | Classic armor | 2 | 0.27 s | loops | 277–278 |
| `keenara.original_push_armored` | Push · Tucked wings | Classic armor | 4 | 0.54 s | loops | 279–282 |
| `keenara.original_balance_armored` | Balance · Tucked wings | Classic armor | 2 | 0.27 s | loops | 283–284 |
| `keenara.original_hurt_armored` | Hurt · Tucked wings | Classic armor | 2 | 0.27 s | once | 285–286 |
| `keenara.original_arms_raised_armored` | Arms raised · Tucked wings | Classic armor | 1 | 0.14 s | once | 287 |
| `keenara.original_rise_armored` | Rise · Tucked wings | Classic armor | 1 | 0.14 s | once | 288 |
| `keenara.original_jump_armored` | Jump · Tucked wings | Classic armor | 1 | 0.14 s | once | 289 |
| `keenara.original_roll_armored` | Roll · Tucked wings | Classic armor | 4 | 0.26 s | loops | 290–293 |
| `keenara.original_spin_dash_armored` | Spin dash · Tucked wings | Classic armor | 2 | 0.13 s | loops | 294–295 |
| `keenara.staff_jump` | Staff jump · Wingless | Signature | 8 | 0.72 s | loops | 296–303 |
| `keenara.staff_jump_armored` | Staff jump · Tucked wings | Signature | 8 | 0.72 s | loops | 304–311 |
| `keenara.sprint` | Sprint · Wingless | Signature | 8 | 0.52 s | loops | 312–319 |
| `keenara.sprint_armored` | Sprint · Tucked wings | Signature | 8 | 0.52 s | loops | 320–327 |
| `keenara.staff_leap` | Staff leap · Wingless | Signature | 10 | 0.83 s | once | 384, 296–303, 384 |
| `keenara.staff_leap_armored` | Staff leap · Tucked wings | Signature | 10 | 0.83 s | once | 385, 304–311, 385 |
| `keenara.flight_forward` | Forward · Fists out | Flight | 8 | 0.8 s | loops | 328–335 |
| `keenara.flight_attached` | Wings attached to arms | Flight | 8 | 0.92 s | loops | 336–343 |
| `keenara.flight_independent` | Independent wings | Flight | 8 | 0.84 s | loops | 344–351 |
| `keenara.flight_banked_dive` | Banked dive | Flight | 8 | 0.8 s | loops | 352–359 |
| `keenara.flight_takeoff` | Takeoff · Rear ¾ | Flight | 8 | 0.8 s | loops | 360–367 |
| `keenara.arms_crossed` | Arms crossed · Wingless | Signature | 8 | 1.38 s | loops | 368–375 |
| `keenara.arms_crossed_armored` | Arms crossed · Tucked wings | Signature | 8 | 1.38 s | loops | 376–383 |
| `keenara.original_cannon_raise_armored` | Raise arm · Tucked wings | Arm blaster | 3 | 0.41 s | once | 386–388 |
| `keenara.original_cannon_fire_armored` | Fire · Tucked wings | Arm blaster | 2 | 0.27 s | loops | 389–390 |
| `keenara.original_cannon_run_armored` | Run and shoot · Tucked wings | Arm blaster | 6 | 0.54 s | loops | 391–396 |
| `keenara.original_cannon_dash_armored` | Dash and shoot · Tucked wings | Arm blaster | 4 | 0.26 s | loops | 397–400 |
| `keenara.original_cannon_stride_armored` | Firing stride · Tucked wings | Arm blaster | 2 | 0.27 s | loops | 401–402 |
| `keenara.original_cannon_crouch_armored` | Crouch and shoot · Tucked wings | Arm blaster | 1 | 0.14 s | once | 403 |
| `keenara.blaster_burst_armored` | Triple burst · Tucked wings | Arm blaster | 12 | 1.02 s | once | 386–390, 389–390, 389–390, 388, 387, 386 |
| `keenara.rope_swing` | Rope swing · Wingless | Signature | 8 | 0.8 s | loops | 404–411 |
| `keenara.rope_swing_armored` | Rope swing · Tucked wings | Signature | 8 | 0.8 s | loops | 412–419 |
| `keenara.ready_stance` | Ready stance · Wingless | Signature | 8 | 0.88 s | loops | 420–427 |
| `keenara.ready_stance_armored` | Ready stance · Tucked wings | Signature | 8 | 0.88 s | loops | 428–435 |
| `keenara.plasma_bolt` | Plasma bolt | Effects | 4 | 0.22 s | loops | 436–439 |
| `keenara.plasma_impact` | Plasma impact | Effects | 8 | 0.36 s | once | 440–447 |
<!-- /clips:keenara -->
