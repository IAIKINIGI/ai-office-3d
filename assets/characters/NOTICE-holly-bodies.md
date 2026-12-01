# Holly body previews — flower and prince

Two separate body-only files. They are not in the office roster, `data.js`, or the live scene. No outfits are fitted. `hailey.glb` was not modified.

## Credit

Both files are based on "Japan young woman" (https://sketchfab.com/3d-models/japan-young-woman-1c7f142755b24de99ed75d530549d19a) by YØD (https://sketchfab.com/YOD3DD), licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).

The v3 unitard, head, and hands are the starting point. A second gray unitard was added over the v3 shell and skinned from its weights. The v3 shell is hidden in the export, not deleted. The face mesh was not split or repainted. New dark-brown hair objects are parented to the head bone.

Idle, Walk, and Sit are the Quaternius woman clips, CC0 1.0 (https://quaternius.com), retargeted onto each file's own copy of the skeleton. Walk, Idle, and Sit were height-corrected so the lowest sole sits on the floor.

## What I checked in the stills

I looked at front, three-quarter, side, back, walk, sit, and a low seated view for both bodies, plus a close-up of each face. This pass is not showable.

- The cover unitard is closed. Zero open boundary edges. Feet meet the floor. Arms are attached. The face mesh is the licensed one: both eyes, the nose, and the mouth are visible. Head triangle count is unchanged from v3 (26172).
- The prince bust still projects further (front Y -0.271) than the flower bust (-0.213). Flower hips are 0.365 m and prince hips are 0.329 m.
- The pelvis block is still visible from the front and the back. Clamping that band did not turn it into a smooth hip. Horizontal ridges remain across the lower abdomen, and a vertical crotch line is still there.
- The new hair does not cover the blonde. On flower it reads as a flat brown visor above the eyes, with blonde bangs underneath and a block of hair down the back. On prince the fringe is a row of short tubes, the blonde shows under it, and the tail does not read as the low ponytail in the photo. A small tortoiseshell piece sits on the flower back. It does not read as a claw in a half-up.

Sculpt measures on the unitard, excluding the arms:

| | Flower | Prince |
| --- | --- | --- |
| Bust width | 0.400 m | 0.400 m |
| Bust front (Y, more negative is further forward) | -0.213 m | -0.271 m |
| Waist width | 0.274 m | 0.258 m |
| Hip width | 0.365 m | 0.329 m |
| Open boundary edges | 0 | 0 |

Covered full-body stills, including a side view of each, are in `preview/`.
