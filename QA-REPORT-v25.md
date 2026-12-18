# AI Office v25 QA Report

## Scope

Based on v24. This release adds a ground-floor storefront detail pass to the existing procedural facade dressing. Existing city geometry, road network, sidewalks, street lamps, assets, LOD, animation systems and QA dashboard are retained. No new InstancedMesh optimization was introduced; the storefront additions use the project's existing instanced-detail pattern.

## Changes

- Added facade-anchored shop entrance frames and tinted glass door panels.
- Added illuminated storefront fascia panels with alternating cyan/magenta accents.
- Added slim vertical entrance light strips.
- Storefront pieces are positioned from the existing facade raycast samples, rather than guessed building bounds.
- Added a cap of 54 storefront kits to bound geometry and instance count.
- Updated facade telemetry to report storefront and door counts.

## Checks

- JavaScript syntax check: passed for all project JavaScript files.
- ZIP integrity: passed.
- Existing project files and asset packages retained.
- Browser-rendered visual QA: not run; Playwright Chromium executable is unavailable in this environment.
- Existing city overlap script: not completed for the same reason; it requires a local Playwright Chromium installation.

## Limitations

The storefront placement is generated from facade raycast samples and has not been visually confirmed in a live browser. Please inspect the scene after deployment, especially dense/irregular facades, for any local overlaps or clipping. No FPS or GPU improvement is claimed.
