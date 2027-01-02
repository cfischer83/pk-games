KEENARA THE ARCTIC FOX     /     LINELESS 2× GAME SPRITES

Open Preview.html in your browser to play any of the 93 clips offline.
Play showcase follows her from a standing pose to combat and flight.
Space toggles playback. The arrow keys step through the frames and R
reverses playback. Click any thumbnail to pause on that pose.

Keenara keeps her teal metal body in both forms. The only equipment
change is the pair of silver wings. A clip with an _armored suffix uses
the wings tucked against her upper back during ground moves.

Keenara_Style_Comparison.gif shows both versions in motion. The player,
atlas, and individual frames use the lineless style. To switch styles
in your game, use the included Keenara_Atlas.png with your existing
Keenara animation data. Both editions share the same frame layout.

IMPORT

Keenara_Atlas.png is a transparent 3072 × 4032 RGBA texture. Split the
sheet into 16 columns and 28 rows of 192 × 144 pixels. There is no
spacing or outer border. For zero-based cell n, the top left corner is
at x = (n mod 16) × 192 and y = floor(n / 16) × 144. Keep the common
origin at (96, 120), measured from each cell's top left corner, even
if the engine trims the sprites. Use nearest-neighbor filtering.

Keenara_Atlas.json gives frame rectangles and pivots. animations.json
lists frame numbers, durations in milliseconds and loop flags by clip.
frame_map.csv connects cell numbers with the PNGs in frames/. Control
travel, gravity and collision in the game. The landscape and camera
movement in Keenara_Sequence.gif belong to the preview only.

COMPATIBILITY

All 48 Flash clips retain their keys, frame numbers, timing and loop
flags. The six original_cannon_* clips now fire from Keenara's hand.
All Foxina moves keep their timing. Cells 232–249 on Foxina's sheet
are at 368–385 here to make space for firing. The team_showcase clip
plays in sync with foxina_showcase. The keenara_showcase clip adds her
arm blaster, ready stance and rope swing. Update the texture height if
you use normalized UV coordinates.

WINGS AND FLIGHT

From stand, play armor_on to equip the folded wings. From stand_armored
play wings_out, lift and hover_armored to take off. Switch to the desired
flight clip. To return, use hover_armored, land, wings_in and armor_off.
Skip duplicate endpoint poses when joining two clips.
The wings_in and land clips reuse the opening and lift frames in reverse.

ARM BLASTER

Use original_cannon_raise to prepare a shot. Play original_cannon_fire
for a two-frame firing cycle or blaster_burst for three shots and a
return to rest. Append _armored for the same action with folded wings.
The raised hand emits pink plasma. The flash is part of the character
frame. The traveling bolt and the impact are separate sprites.

shot_origins.csv gives the hand emitter position in pixels from the top
left of each firing cell. The angle is clockwise in degrees, with zero
pointing right. When a frame with release = 1 starts, spawn the bolt
once at (x - 96, y - 120) relative to Keenara's origin. Mirror the
horizontal offset when facing left. Loop plasma_bolt as it travels and
play plasma_impact once on contact. Both effects are centered on the
same (96, 120) pivot as Keenara.

CELL GUIDE

    Wingless     Equipped
    000–007      008–015     Stand
    016–023      024–031     Walk
    032–039      040–047     Run
    048–055      056–063     Look up
    064–071      072–079     Look down

    080–095     Equip folded wings
    096–111     Dismiss folded wings
    112–127     Spread wings while standing, reverse to fold
    128–135     Stand with wings spread
    136–143     Hover
    144–151     Side flight, level
    152–159     Rear flight, level
    160–167     Side climb
    168–175     Rear left bank
    176–183     Side dive
    184–191     Rear right bank
    192–231     Classic moves, wingless
    232–249     Arm blaster, wingless
    250–255     Lift and landing in-between frames
    256–295     Classic moves, wings tucked
    296–303     Staff jump, wingless
    304–311     Staff jump, wings tucked
    312–319     Sprint, wingless
    320–327     Sprint, wings tucked
    328–335     Forward flight
    336–343     Wings attached to arms
    344–351     Independent wings
    352–359     Banked dive
    360–367     Takeoff, rear three-quarter view
    368–375     Arms crossed, wingless
    376–383     Arms crossed, wings tucked
    384–385     Staff ready, wingless then equipped
    386–403     Arm blaster, wings tucked
    404–411     Rope swing, wingless
    412–419     Rope swing, wings tucked
    420–427     Ready stance, wingless
    428–435     Ready stance, wings tucked
    436–439     Plasma bolt
    440–447     Plasma impact

CLASSIC MOVES AND ARM BLASTER

    Wingless     Equipped
    192          256         Idle
    193–196      257–260     Look forward
    197          261         Look up
    198          262         Crouch
    199–204      263–268     Run
    205–208      269–272     Dash
    209–212      273–276     Spin
    213–214      277–278     Brake
    215–218      279–282     Push
    219–220      283–284     Balance
    221–222      285–286     Hurt
    223          287         Arms raised
    224          288         Rise
    225          289         Jump
    226–229      290–293     Roll
    230–231      294–295     Spin dash
    232–234      386–388     Raise arm
    235–236      389–390     Fire
    237–242      391–396     Run and shoot
    243–246      397–400     Dash and shoot
    247–248      401–402     Firing stride
    249          403         Crouch and shoot

STAFF AND ROPE

Play staff_leap for a single jump with a ready pose at both ends. For
variable-height jumps, use cell 384 before and after the staff_jump
loop. Use cell 385 and staff_jump_armored when the wings are equipped.
Extend the rope from cell coordinates (132, 6) to the desired world
anchor in either rope_swing clip.
