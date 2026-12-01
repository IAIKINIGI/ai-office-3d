# Holly body previews — flower and prince

Two separate body-only files. They are not in the office roster, `data.js`, or the live scene. No outfits are fitted yet.

## Credit

Both files are based on "Japan young woman" (https://sketchfab.com/3d-models/japan-young-woman-1c7f142755b24de99ed75d530549d19a) by YØD (https://sketchfab.com/YOD3DD), licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).

The mesh used is the one already in `hailey.glb`. That file was not modified. Changes here: the torso was reshaped (fuller bust, narrower waist), the legs and arms were rebuilt as a featureless shell around the same 22-bone mixamorig rest pose, and the source hair cards were recolored dark brown. A claw clip was added on the flower body. A simple ponytail and bow were added on the prince body.

Idle, Walk, and Sit are the Quaternius woman clips, CC0 1.0 (https://quaternius.com), retargeted onto each file's own copy of that skeleton. They are not Mandy's clips. Walk was height-corrected so the planted foot meets the floor. Idle and Sit were already within about a centimetre of the floor and were left on that retarget.

## What is in the files

Each GLB is one adult body under an opaque matte shell (no transparency, no nipple geometry, no groin detail) plus the licensed head. The shell is the surface later clothes would be fitted onto.

| File | Bytes | Triangles |
| --- | --- | --- |
| `holly-flower-body.glb` | 4636784 | 91831 |
| `holly-prince-body.glb` | 4641884 | 91390 |

Covered full-body stills are in `preview/`. Side diagnostics were not committed.

## Proportion notes (honest)

Standing height is about 1.65–1.66 m. Chin-to-skull over that height is about 7.9 heads. That is not the oversized head rejected on earlier passes. The face itself is still the stylized YØD sculpt: large eyes, small nose and mouth, pale skin. It does not match the softer face in either photo.

Sculpt targets on the torso, measured on the shell and excluding the arms:

| | Flower | Prince |
| --- | --- | --- |
| Bust width | 0.366 m | 0.370 m |
| Bust front (Y, more negative is further forward) | -0.249 m | -0.264 m |
| Waist width | 0.205 m | 0.188 m |
| Hip width | 0.355 m | 0.340 m |

The bust is very full and projects well clear of the ribcage. It is still a bit smoother and slightly less extreme than either photo, and there is a seam under the bust where the licensed torso shell was open. The waist is narrower than the bust and hips on both bodies. It is still thicker than the photos. On the prince photo that waist is the corset, which is not on this body. Thighs read as tubes more than the soft legs in the flower photo.

Hair is the source bob, mostly recolored dark brown, with blonde left in the fringe. The flower claw is a simple amber form on the crown, not a half-up. The prince ponytail is a tube with a crude bow, and the fringe is still there, so it is not the photo's bare forehead and low ponytail.

The shell is about 60k triangles before the head. Together with the head, each file is near 92k triangles. That is heavy for a realtime character and is acceptable only as a preview.
