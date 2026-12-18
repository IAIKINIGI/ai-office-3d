# AI Office 3D v31.2 Offline Modification Report

## Included changes

- Retained the v31.1 performance defaults: rain remains off by default and automatic graphics quality starts at Balanced on desktop and mobile. High and Smooth remain selectable.
- Added a character-specific body/tailoring profile to Hazel, Hailey2 and Hannah only. Their jacket geometry is cloned per character before scaling, with subtle depth, shoulder, bust and hip shaping. This does not modify Holly, Hailey, Mandy, Penny or any male character look definitions.
- Improved Holly and Hailey seated animation handling: their authored GLB clips are explicitly configured to repeat, and the extra foot-flattening correction is no longer applied to their seated pose because it was fighting the authored ankle/toe animation. Mandy's separate foot correction is unchanged.
- Added very small, non-accumulating head/neck/spine idle motion for Holly and Hailey while seated/typing. Motion is applied relative to cached bone rotations.

## Validation

- JavaScript syntax checks: run against all project JavaScript files before packaging.
- ZIP integrity: checked after packaging.
- Source-level scope check: only Hazel, Hailey2 and Hannah receive the new procedural shape profile; Holly/Hailey receive animation handling only; Mandy, Penny and male character look definitions remain unchanged.

## Not yet verified

- No live deployment, GitHub upload, or browser visual test was performed.
- Exact chair-to-pelvis alignment and the final visual appearance of the three redesigned characters still require a local browser review in the actual 3D scene. The seated clip/floor contact logic is preserved, but this package does not claim a pixel-perfect chair calibration.
