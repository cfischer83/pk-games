AMANDA PANDA     /     LINELESS 2× GAME SPRITES

Open Preview.html to play all 74 clips offline. Choose Play showcase for
a tour of Amanda’s moves. Space toggles playback, the arrow keys step
through the frames and R reverses playback. You can change the zoom,
background and speed, or click any thumbnail to pause on that pose.

Amanda_Style_Comparison.gif shows the original and lineless sprites
side by side. The player, animation preview, atlas, and individual
frames use the lineless style. For a closer look at her hair in motion,
choose Windswept in the Signature section of the player.

Both editions use the same frame positions, timing, and pivots. To
switch styles in your game, use this version of Amanda_Atlas.png with
your existing Amanda animation data.

IMPORT

Amanda_Atlas.png is a transparent 3072 × 3456 RGBA texture, with 16 columns
and 24 rows of 192 × 144 pixels. There is no spacing or outer border. For
a zero-based cell n, the top left corner is at x = (n mod 16) × 192 and
y = floor(n / 16) × 144. Use the same origin (96, 120) for all cells,
measured from each cell’s top left corner. Use nearest-neighbor filtering
and preserve the origin if your engine trims transparent pixels.

Amanda_Atlas.json gives each frame’s rectangle and pivot. animations.json
lists frame numbers, durations in milliseconds and loop flags for each
animation. frame_map.csv connects cell numbers with the individual files
in frames/. Control travel, gravity and collision in your game. The scenery
and camera movement in Amanda_Sequence.gif belong to the preview only.

MATCHING FOXINA

Amanda uses the same 72 clips, cell numbers, frame timing, and loop
settings as Foxina. The character showcase is called amanda_showcase.
Use the two textures with the same frame map through cell 367. If your
engine uses normalized UV coordinates, allow for Amanda’s extra row.

The windswept and windswept_armored loops occupy cells 368–383. Amanda
faces left in these two loops, as in her reference pose. Flip them
horizontally about the origin to face right. They show her bracing
against the wind with no wings deployed.

CELL GUIDE

    Unarmored    Armored
    000–007      008–015     Stand
    016–023      024–031     Walk
    032–039      040–047     Run
    048–055      056–063     Look up
    064–071      072–079     Look down

    080–095     Put on the silver suit
    096–111     Remove the suit
    112–127     Deploy wings while standing, reverse for retraction
    128–135     Stand with wings spread
    136–143     Hover
    144–151     Side flight, level
    152–159     Rear flight, level
    160–167     Side climb
    168–175     Rear left bank
    176–183     Side dive
    184–191     Rear right bank
    192–231     Classic moves without armor
    232–239     Arms crossed without armor
    240–247     Arms crossed in armor
    248–249     Staff ready, first without armor and then in armor
    250–255     Lift and landing in-between frames
    256–295     Classic moves in armor
    296–303     Staff jump without armor
    304–311     Staff jump in armor
    312–319     Sprint without armor
    320–327     Sprint in armor
    328–335     Forward flight
    336–343     Wings attached to arms
    344–351     Independent wings
    352–359     Banked dive
    360–367     Takeoff, rear three-quarter view
    368–375     Windswept in the green outfit
    376–383     Windswept in silver armor

CLASSIC MOVES

    Unarmored    Armored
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

LINKING CLIPS

Play armor_on to switch from the green outfit to silver armor. The wings
stay retracted for armored ground moves.
Use wings_out, lift and hover_armored to take off. Change to the desired
flight angle, return to hover_armored, then use land and wings_in to touch
down and fold the wings. Play armor_off from stand_armored.

Use staff_leap for a single jump with a ready pose at both ends. For
variable-height jumps, hold frame 248 before and after the staff_jump
loop. Use frame 249 and staff_jump_armored when suited.

Several transitions share endpoint art with the next animation. Skip one
copy of that pose for continuous playback. The amanda_showcase clip
demonstrates the shared sequence. The GIF also shows both windswept
loops. Use Preview.html to inspect individual clips and pause on any cell.
