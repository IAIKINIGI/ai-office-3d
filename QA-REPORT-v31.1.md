# AI Office v31.1 Offline Performance Patch

## Changes
- Rain is disabled by default. The optional effect can be enabled before `initCitySky()` with `window.__AI_OFFICE_RAIN = true`.
- Normal startup no longer creates the 10,000 rain points and 800 rain-line segments.
- Default rendering starts in the balanced quality tier on desktop and mobile, rather than forcing desktop users into the heaviest DPR/shadow/bloom tier before auto-quality has measured performance.
- The High quality option remains available in the existing quality control. Smooth mode remains available.

## Validation
- `node --check` passed for all JavaScript files.
- ZIP integrity check passed.

## Not yet verified
- Actual browser FPS, first-load time, GPU/CPU use, and mobile-device behaviour.
- Holly and Hailey seat/chair alignment in the live 3D scene.
- Actual typing and idle animation appearance in-browser.
- Full geometry-level redesign of Hazel, Hailey2 and Hannah against approved concept art.

This is an offline source package. No live repository or website was changed.
