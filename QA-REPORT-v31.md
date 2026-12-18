# AI Office v31 - Character Tailoring Pass

## Scope
A concept-led procedural tailoring update for the three approved adult character targets only:
- Hazel
- Hailey2
- Hannah

## Changes
- Added opt-in v31 garment detailing in `js/characters.js`: metallic lapel edging, cuff bars, double-button detailing and a waist buckle.
- Added long open-coat front panels and illuminated edge piping for Hazel and Hannah.
- Kept Hailey2 in the shorter blazer silhouette.
- Retained the existing character palette, hair type, face settings and `bust: 1.18` values from v30.3.

## Protected characters
Holly, Hailey, Mandy and Penny look definitions were not edited. Male character look definitions were not edited. The v31 additions are gated by `look.v31Style`, which is defined only for Hazel, Hailey2 and Hannah.

## Validation
- `node --check js/characters.js`: passed.
- Full JavaScript syntax sweep: passed (24 files).
- ZIP integrity: will be checked after packaging.
- Browser visual/render QA: not performed in this environment. Geometry proportions and panel fit must be visually checked in the live Three.js scene before merging to `main`.

## Important limitation
This is a procedural in-game styling pass inspired by the supplied v30.3 concept image. It does not reproduce the photorealistic concept image pixel-for-pixel; the existing low-poly/procedural character system remains the rendering foundation.
