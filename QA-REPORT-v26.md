# AI Office v26 QA Report

## Scope

Based on v25. This release adds public-realm details to the existing street map: planted tree planters, benches, compact bus shelters and zebra crossings. Existing road/sidewalk generation, storefronts, buildings, 3D assets, LOD, GLB streaming, character animation and QA dashboard are retained. No new InstancedMesh optimization was introduced.

## Changes

- Added up to 18 planted street planters with low-poly trees.
- Added up to 10 benches with metal supports and backrests.
- Added up to 3 compact bus shelters with roof, rear panel, supports, bench and illuminated stop fascia.
- Added up to 4 zebra crossings on longer lane segments, avoiding the central tower core.
- Street furniture is positioned from existing sidewalk lane samples and checked against the existing foot-clearance function.
- New meshes do not cast or receive shadows to limit additional shadow cost.

## Static checks

- JavaScript syntax checks: PASS for 24 JavaScript files.
- ZIP integrity: checked after packaging.
- Source archive: v25; original assets and project structure retained.

## Not verified

- Live browser visual QA, geometry overlap/clipping and actual FPS/GPU impact remain unverified because Chromium runtime validation is unavailable in this environment.
- Placement counts depend on the runtime street graph and clearance checks; the stated counts are upper limits, not guaranteed placed totals.

## Conclusion

v26 adds street-level public-space details while preserving the existing map and runtime architecture. It is a static-code pass, not a live-rendering sign-off.
