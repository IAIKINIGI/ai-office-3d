# AI Office v28 QA Report

## Scope
Based on v27. This release focuses on character animation quality and stability while preserving the city map, cast assets, animation clips, office routines, LOD, GLB streaming, and QA dashboard.

## Character improvements
- Reworked proof-character clip transitions to use a single Three.js cross-fade from the previous action to the next, with a 0.30-second transition. This reduces pose pops and avoids separately fading both actions with potentially inconsistent weights.
- Reset incoming actions to normal time scale and full effective weight before playback.
- Changed foot-contact settling from a fixed per-frame interpolation factor to an exponential time-based factor. Contact settling is now substantially less dependent on display refresh rate and remains clamped against downward floor penetration.
- No character models, skeletons, source animations, cast roster, proportions, or asset licenses were changed.

## Validation
- All project JavaScript files passed `node --check`.
- HTML parser check passed.
- ZIP integrity test passed.
- Existing archive entries retained; only `js/characters.js` and this QA report were added/updated.

## Not verified
- Live browser animation appearance, foot sliding, skeleton-specific transition quality, FPS/GPU impact, and mobile performance remain unverified because a live Three.js browser scene was not available in the build environment.

## Conclusion
v28 improves proof-character animation transitions and frame-rate-independent foot settling. This is a static-code QA pass, not a live visual/performance sign-off.

## Interactive city details
- Added staggered red/amber/green traffic-signal cycles to the existing traffic lights.
- Signal lamps use per-signal cloned materials so each junction can run an independent phase without changing other lights.
- Signal updates are delta-time based and clamped to avoid large tab-resume jumps; no point lights or shadows are added.
