# AI Office v31.1 QA Report

## Changes in this patch
- Rain particles are disabled by default.
- The rain effect remains opt-in by setting `window.__AI_OFFICE_RAIN = true` before `initCitySky()` runs.
- This avoids creating and updating 10,000 rain points and 800 rain-line segments during normal startup.

## Validation
- `node --check` passed for all 24 JavaScript files.
- ZIP integrity check passed after packaging.

## Not yet verified
- Browser rendering and real-device loading performance.
- Holly and Hailey seating alignment.
- Character animation playback and desk interaction.
- Full visual redesign of Hazel, Hailey2 and Hannah against the approved concept art.

These items require a live browser QA pass. This package does not claim they are fixed.
