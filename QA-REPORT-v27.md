# AI Office v27 QA Report

## Scope

Based on v26. This release extends the existing street network with a restrained city-infrastructure pass. Existing buildings, storefronts, road/sidewalk geometry, planters, benches, bus shelters, zebra crossings, 3D assets, characters, animations, LOD, GLB streaming and QA dashboard are retained. No InstancedMesh optimization was added.

## Changes

- Added up to 8 curbside parking-bay markings, kept within the existing road ribbon.
- Added up to 3 traffic-signal poles with red/amber/green signal heads, positioned at selected longer crossing approaches.
- Added up to 5 compact illuminated wayfinding blades on suitable sidewalk runs.
- Added up to 2 glass phone kiosks with roof caps and illuminated terminal panels.
- Added up to 4 paired waste/recycling bin points.
- Added small interior counters, shelves and illuminated display panels behind selected storefront glass doors, limited to 12 shopfronts.
- All new objects use the existing street/building clearance checks, avoid the central tower exclusion area where applicable, and disable shadow casting/receiving.
- New geometry is procedural and uses shared materials/geometries within the new street-detail group where practical.

## Static checks

- All project JavaScript files passed `node --check`.
- HTML parser check passed.
- ZIP integrity test passed.
- Original project assets and source files retained; only `js/city.js` and this QA report added/updated.

## Not verified

- Live browser rendering, final placement counts, intersections/overlaps, visual readability, actual FPS/GPU impact and mobile performance remain unverified. The current execution environment has not provided a successful live Chromium scene validation.
- Placement totals are upper limits; actual counts depend on the street graph and runtime clearance checks.

## Conclusion

v27 adds parking markings, traffic signals, wayfinding, phone kiosks and recycling/waste points without changing the existing city layout or adding new InstancedMesh optimization. Treat this as a static-code QA pass, not a live visual/performance sign-off.
