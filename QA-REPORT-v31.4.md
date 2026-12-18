# AI Office 3D v31.4 UI / UX Pass

## Scope

This offline pass refines the interface layer and its microcopy. It does not modify the 3D map, building geometry, character models, animations, or the underlying office dataset.

## Changes

- Reworked the HUD visual hierarchy with a compact brand mark, calmer navy/cyan/gold palette, clearer type scale, and more consistent glass panels.
- Rebalanced the top status bar and right-side controls for desktop widths, tablets, and narrow mobile screens.
- Restyled floor tags, selected states, status dots, team-member chips, task rows, and the floor information panel.
- Added a built-in 操作指南 dialog describing the existing mouse, touch, floor-selection, day/night, quality, and return controls.
- Added accessible labels and states to the HUD, floor controls, help dialog, and floor details panel. Escape closes the help dialog before it triggers the existing return-to-overview behavior.
- Standardised interface wording around floor data, team members, operational status, recent updates, tasks, and empty states. Source dataset values were intentionally left unchanged.
- Kept all existing controls and quality modes. No new network/font dependencies were introduced.

## Validation

- All 24 project JavaScript files passed `node --check`.
- Inline CSS parsed with zero top-level or declaration errors using `tinycss2`.
- `index.html` parsed successfully with Python's HTML parser.
- ZIP archive integrity passed `unzip -t` after packaging.
- Browser visual testing could not be completed in this environment, so desktop/mobile visual alignment and in-browser interaction should still be checked locally.

## Deployment

Offline package only. No GitHub changes, branch, pull request, or live deployment were made.
