# AI Office v30.2 QA Report

## Scope
Visual-framing pass based on v30.1. This is a focused 3F booking-floor presentation update.

## Changes
- Reframed the 3F inspection camera to a wider, lower, more distant room overview (local camera position `(0, fy + 4.05, 11.8)`, target `(0, fy + 1.22, -1.55)`).
- Reduced the 3F inspection field of view from 72° to 58° to reduce close-range perspective distortion.
- Reduced the desktop information panel width from 380px to 340px and slightly tightened its padding/title sizing to expose more of the scene.
- No character models, character appearance settings, GLB assets, desk geometry, or operational data were changed.

## Validation
- JavaScript syntax checks: pending in packaging pass.
- ZIP integrity: pending in packaging pass.
- Browser visual validation: not available in this environment; Chromium previously returned `ERR_BLOCKED_BY_ADMINISTRATOR`.
- Character seating/orientation and physical desk alignment are unchanged and still require live visual review.

## Limitations
This update targets the camera and panel composition visible in the supplied screenshot. It does not claim to fix underlying furniture or character placement where those require runtime inspection.
