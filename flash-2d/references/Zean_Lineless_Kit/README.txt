ZEAN THE FLYING SQUIRREL    /    LINELESS 2× GAME SPRITES

Open Preview.html in a browser to play the animations offline. Start with
Front · Glide or press Play showcase for a tour of both forms. Space pauses
playback. The arrow keys step through the frames and R reverses direction.
The player uses the same sheet and frame data as the individual PNGs.

Zean_Style_Comparison.gif shows the two styles side by side. The player
and all game assets use the lineless sprites. The atlas has the same
name, frame positions, pivots, silhouettes, and timings as the outlined
edition. To switch styles, use the Zean_Atlas.png in this folder with
your existing animation data.

GAME IMPORT

Use Zean_Atlas.png as one 3072 × 3456 transparent RGBA texture. The grid
has 16 columns and 24 rows. Every cell measures 192 × 144 pixels with no
extra gutter or outer border. Count from zero across each row. For cell n,
the top left corner is x = (n mod 16) × 192 and y = floor(n / 16) × 144.

Keep a common origin at (96, 120) from the top left of each cell. Use
nearest-neighbor filtering and an integer render scale. Keep trimming
disabled unless your importer also preserves the original origin.
Control travel, height, speed and collision in your game. The scenery in
Zean_Sequence.gif appears only in the preview.

Zean_Atlas.json gives a rectangle and pivot for each PNG in frames/.
animations.json lists the 73 clips by key, frame indices, durations in
milliseconds and loop flags. Some clips reuse cells, including transitions
and the longer showcase sequences. frame_map.csv maps every cell to a file.

The 42 shared clips keep Flash's animation keys, cell IDs and timings.
Zean's glide frames occupy slots 232–249. Omit Flash's six arm-action
keys when switching characters. Rows 17–24 hold extra Zean animations.
Use the new sheet height when calculating normalized texture coordinates.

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
    144–151     Armored side flight, level
    152–159     Armored rear flight, level
    160–167     Armored side climb
    168–175     Armored rear left bank
    176–183     Armored side dive
    184–191     Armored rear right bank
    192–231     Classic moves without armor
    232–239     Natural glide, front three-quarter view
    240–247     Natural glide, rear view
    248–249     Prepare to leap
    250–255     Armored lift-off and landing in-betweens
    256–263     Natural side glide, level
    264–271     Natural side climb
    272–279     Natural side dive
    280–287     Natural rear left bank
    288–295     Natural rear right bank
    296–303     Armored flight toward the camera
    304–311     Armored flight with wings attached to the arms
    312–319     Leap into a glide
    320–359     Classic moves in wingless armor
    360–367     Brake, land and fold the glide membranes
    368–375     Armored banked dive, front three-quarter view
    376–383     Armored takeoff, rear three-quarter view

CLASSIC MOVES

    Unarmored    Armored
    192          320         Idle
    193–196      321–324     Look forward
    197          325         Look up
    198          326         Crouch
    199–204      327–332     Run
    205–208      333–336     Dash
    209–212      337–340     Spin
    213–214      341–342     Brake
    215–218      343–346     Push
    219–220      347–348     Balance
    221–222      349–350     Hurt
    223          351         Arms raised
    224          352         Rise
    225          353         Jump
    226–229      354–357     Roll
    230–231      358–359     Spin dash

LINKING CLIPS

Natural flight uses the membranes between Zean's arms and legs. Start
with glide_launch, continue in glide_side_level, switch to a bank, climb
or dive, then play glide_land. The free_glide clip previews the sequence.

For armored flight, play armor_on, wings_out, lift and hover_armored.
Use flight_side_level or flight_forward for the two-fist flight pose.
To return to the ground, use land and wings_in. Zean can stay in his
suit during the ground moves. Play armor_off to remove it.

The last pose of several transitions matches the first pose of the next
clip. Skip a duplicated endpoint when chaining them for continuous motion.
The power_flight and zean_showcase clips demonstrate this timing.
