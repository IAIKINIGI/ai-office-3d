# Holly body previews — flower and prince

Two separate body-only files. They are not in the office roster, `data.js`, or the live scene. No outfits are fitted. `hailey.glb` was not modified.

## Credit

Both files are based on "Japan young woman" (https://sketchfab.com/3d-models/japan-young-woman-1c7f142755b24de99ed75d530549d19a) by YØD (https://sketchfab.com/YOD3DD), licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).

The review surface is a new closed gray unitard built around the licensed skeleton. The head and the hands are the licensed mesh. The face polygons were not deleted. Hair cards that were not part of the face were recolored dark brown, and a separate dark hair shell was added outside the head. Legs, feet, and arms were rebuilt so the unitard is one watertight shell (no open boundary edges).

Idle, Walk, and Sit are the Quaternius woman clips, CC0 1.0 (https://quaternius.com), retargeted onto each file's own copy of the skeleton. Walk, Idle, and Sit were height-corrected so the lowest sole sits on the floor.

## What I checked in the stills

I looked at front, three-quarter, side, back, walk, and sit for both bodies, plus a close-up of each face.

- The back of the torso is closed. There is no hole into the mesh. The unitard reports zero open boundary edges.
- The shell is a matte gray unitard and it stays on through Idle, Walk, and Sit. Feet meet the floor. Sit is not floating. Arms and hands stay attached.
- The two bodies are not the same shape. The prince bust projects further (front Y -0.261) than the flower bust (-0.203). The prince waist is narrower (0.194 m) than the flower waist (0.227 m). The flower hips are wider (0.354 m) than the prince hips (0.312 m). The prince bust is still rounder than the photo, and from the side it reads as a full projected chest rather than the corseted torso in the reference.
- The face mesh is still there. Both eyes, the nose, and the mouth are visible. It is not the gold card that was covering the whole face in the previous stills. It is still the licensed stylized sculpt. I did not retopologize it into the softer adult face in the photos. There are dark facets in the eyes and around the nose.

## What these stills still do not match

- The source blonde bangs are still on the forehead of both bodies. Those cards are part of the same mesh as the face. Recoloring that region also painted the forehead, and covering it with a new sheet put a brown rectangle across the eyes, so both of those were taken back out. The crown and the back of the hair are dark brown. It is not a half-up with a tortoiseshell claw, and it is not a low ponytail with a black ribbon and a bare forehead. The prince file has a thin dark tail down the back. It does not read as the hairstyle in the photo.
- The hip still steps out from the waist as a block, on both bodies, from the front and the three-quarter view. Smoothing that band did not remove the step.
- The flower body still shows a vertical crease at the crotch from the front. The back is closed and smoother. The prince front is smoother there than the flower front, and the crease is less obvious when seated.

Sculpt measures on the unitard, excluding the arms:

| | Flower | Prince |
| --- | --- | --- |
| Bust width | 0.400 m | 0.400 m |
| Bust front (Y, more negative is further forward) | -0.203 m | -0.261 m |
| Waist width | 0.227 m | 0.194 m |
| Hip width | 0.354 m | 0.312 m |
| Open boundary edges | 0 | 0 |

Covered full-body stills, including a side view of each, are in `preview/`.
