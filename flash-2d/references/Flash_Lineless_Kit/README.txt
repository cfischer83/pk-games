FLASH    /    Lineless 2× animation sheet

Open Preview.html for a frame player with a full showcase, speed controls,
and selectable backgrounds. It works offline. Use Space to pause, the
left and right arrow keys to step, or R to reverse the current clip.

IMPORT

Flash_Atlas.png is the only sheet. It contains 256 transparent cells.
The sheet measures 3072 × 2304 pixels. Slice into 16 columns and 16 rows
of 192 × 144 pixels. There are no gutters or margins between cells.
Use nearest-neighbor filtering, whole-pixel placement and no mipmaps.
For a single moving actor keep the same origin in every cell, including
transitions. The supplied origin is (96, 120) pixels from the upper left.
The actor moves in place. Control world position and flight height in-game.

Flash stands 104 pixels tall in the first frame of both standing poses.
The white hair, fur, shoes and silver plates have colored highlights
and shadows. His mask, nose, armored ear covers and dark tail rings
remain black. The outlines have been removed from all 256 cells.

This edition keeps the filenames, transparent silhouettes, pivots and
timing of the original unified sheet. You can swap in the PNG without remapping cells.

CELL GUIDE

Counting starts at 0 in all data files. Each row below starts at the left.
For any cell n, x = (n mod 16) × 192 and y = floor(n / 16) × 144.

    No suit      Wingless silver armor
    000–007      008–015     Stand
    016–023      024–031     Walk
    032–039      040–047     Run
    048–055      056–063     Look up
    064–071      072–079     Look down

    080–095     Suit on, ending in a wingless stance
    096–111     Suit off, ending in an unarmored stance
    112–127     Deploy wings while standing
    127–112     Retract wings by reversing deployment
    128–135     Stand with wings open
    136–143     Hover with relaxed arms
    144–151     Side flight, level
    152–159     Rear flight, level
    160–167     Side flight, climb
    168–175     Rear flight, bank left
    176–183     Side flight, dive
    184–191     Rear flight, bank right
    192–249     Classic sprites 01–58 in original order
    250–255     Lift-off in-betweens

For a lift-off, play 128, then 250 through 255, then 136. The land clip
uses the reverse order. Raise the actor above the ground as the boots
clear the surface. Use the animation keys wings_out and wings_in to play
the same wing frames in either direction.

METAL FIST

Cells 232–249 use Flash’s rounded silver forearm and clenched metal fist.
Import keys and filenames retain "cannon" for compatibility. Frame indices,
pivots and timing are unchanged. The player opens on the showcase. Select
Metal fist in the Classic group to review the punches together.

FILES

animations.json gives zero-based cell lists, frame durations in milliseconds
and looping flags. The timings are suggested starting points. The showcase
and power_flight entries combine existing actions. Flash_Atlas.json provides
TexturePacker-style rectangles and pivots. The frames folder has 256
individual PNGs, including held poses and shared transition endpoints.
Flash_Sequence.gif adds scenery and travel for playback only.
Flash_Metal_Fist.gif previews the metal fist in motion.
Flash_Style_Comparison.gif shows the same moves in both art styles.
