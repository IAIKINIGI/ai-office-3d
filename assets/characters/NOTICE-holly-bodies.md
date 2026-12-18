# Holly body previews — not for the office scene

Preview-only body meshes. They are not in the floor roster, `data.js`, or the live scene.

These are two adult figures, flower and prince, built from the Japan young woman base already in `hailey.glb`. The source file was copied and was not modified.

- Base: "Japan young woman" (https://sketchfab.com/3d-models/japan-young-woman-1c7f142755b24de99ed75d530549d19a) by YØD (https://sketchfab.com/YOD3DD), CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/).
- What was kept: the mixamorig skeleton, Idle / Walk / Sit, and the head, face, neck, and hands from `Hailey_Body`. The face was not split and was not repainted.
- What was removed: every Hailey outfit mesh (armour, hex, latex, leather, rubber, and the rest). Blonde bob vertices on the head were deleted where they were clearly hair. Some temple fragments are still in the head mesh.
- What is new: a closed medium-gray unitard (smooth union of the bust, waist, hips, thighs, arms, and calves on Hailey's skeleton), separate feet, and a separate dark-brown hair mesh skinned mostly to `mixamorig:Head` with a little `mixamorig:Neck`. No Hailey outfit geometry is in these files.
- Animations: the same Idle, Walk, and Sit clips, retargeted from Quaternius woman_casual, CC0.

`Hailey_Body` in the office file is the head, the bob, and the hands. The torso and legs of the office character are the outfit shells. The unitard is a new closed surface on that skeleton, not a reuse of the latex pants or of any earlier Holly body mesh.

## This pass does not pass a showable check

Look at the PNGs in `preview/` before using these files.

- The gray unitard is one closed shell (no open boundary). Shoulders are round, not armour plates. Feet meet the floor in Idle and Sit. The two busts are not the same: prince projects about 0.21 m ahead of the underbust, flower about 0.13 m, and prince's waist is narrower (about 0.15 m versus 0.20 m).
- The busts read as round lobes stuck on the chest, not a chest that blends into the ribs.
- Hip widths came out almost the same. The photos asked for prince's hips to be slightly narrower.
- Blonde pieces still show beside the ears and temples.
- The face is mostly covered. Flower's hair is a smooth cap with a melted tail and holes in the tail. Prince's hair is a cap with one tube of a ponytail, not a low ponytail with a ribbon and face-framing pieces. The black bow sits on the neck and does not read as a ribbon around a real tail.
- Sit and Walk show the whole figure, but several of those frames are from behind, and the sleeve ends leave a dark ring at the wrist.

Do not drop these into the office scene.
