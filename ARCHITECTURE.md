# Architecture

The page is a static site. `index.html` is the shell: CSS, the HUD nodes, the Three.js import map, and the classic scripts that hourly tooling and offline embeds depend on. The scene itself lives in `js/` as ES modules. They share one binding object, `js/scope.js`, so the split keeps the original order and the original closures.

GitHub Pages and a local `file://` open both work. Modules use relative imports, and the import map still points `three` at the inlined build.

## What stays put

- `data.js` is still a classic script. `sync_from_page.py` rewrites that file hourly and pushes it to `main`. It must keep setting `window.OFFICE_DATA`. The filename and the shape of that object do not change.
- `assets/glb-embeds-*.js`, `assets/tex-embeds.js`, and `assets/inline-0a754ce43265.js` still load as classic scripts and still fill `window.__GLB` and `window.OFFICE_TEX`.

## Which file owns what

| File | Owns |
| --- | --- |
| `index.html` | Document shell, CSS, import map, classic script tags. |
| `js/scope.js` | The shared binding object `S`. |
| `js/shared.js` | `OFFICE_DATA` checks, floor roster patch, textures, materials, `box` / `glow` helpers. |
| `js/main.js` | Renderer, camera, controls, global lights, bloom, quality tiers, the frame loop. Boots the other modules in the original order. |
| `js/city.js` | Skyline and megatowers, the corporate tower, rain, koi and dancer sprites, vehicles, Kenney props, the cyberpunk city GLB, ATOM, street poles, and facade dressing. |
| `js/highway.js` | The orange ring, the ramp decks, and the ring piers. |
| `js/office.js` | The six office floors, rooms, desks, the lift, interior lights, and the roof hologram H. |
| `js/characters.js` | Procedural staff, the life director, street pedestrians, GLB loading, animation, and name tags. |
| `js/ui.js` | HUD: weather, usage, floor list, and the report panel. |

## Startup

Facade raycasts in `dressCityFacades` run a few milliseconds per frame instead of one long block on the main thread. Highway piers and street poles still all have a glowing head. A real `PointLight` is kept on every 6th highway pier and every 4th street pole.


## v18 runtime notes

- The render loop suspends while the document is hidden and resumes on visibility change, avoiding a background-tab animation loop.
- Resize handling updates camera projection, renderer, composer and bloom dimensions together.
- Touch devices start with a conservative pixel-ratio/quality tier. OrbitControls keeps native one-finger orbit and two-finger pinch zoom.
- Camera inspection blends use time-based exponential easing to reduce frame-rate-dependent movement.


## v19 asset streaming

- GLB requests for the city shell, ATOM tower, street props and crowd assets pass through a priority queue in `city.js`. The queue ranks `assets/characters/` first if a caller uses it, but Holly, Hailey, Mandy, Penny and the male proof models still load through the existing direct `gltfLoader` path, so their load timing and animation setup stay as on main.
- Concurrent queued GLB download/decode work is capped at two requests on coarse-pointer devices and three on desktop-class inputs. Direct proof-character loads are outside that cap.
- The queue exposes read-only diagnostics at `window.__assetStreaming` (`queued`, `active`, `concurrency`).
- Texture anisotropy is reduced on touch devices and clamped to the renderer's reported hardware maximum.
- No asset paths, model files, generated data, floor roster values, highway geometry, or GitHub Pages workflow are changed.


## v20 distance LOD and GPU submission

- Static, small GLB meshes in the city shell and ATOM landmark are registered for distance-based visibility LOD. Large architectural meshes remain visible; tiny detail meshes are skipped at longer distances and restored with hysteresis as the camera approaches.
- LOD checks are throttled to 450 ms rather than running every frame. Diagnostics are exposed at `window.__assetLOD` (`tracked`, `hidden`, `updatedAt`).
- Existing city clutter geometry merging and InstancedMesh paths are retained. No source GLB, generated data, floor roster, or deployment workflow is changed.
- This is visibility LOD, not multi-resolution replacement geometry, and it does not yet defer GLB downloads based on viewport visibility. Runtime visual and FPS validation is still required on target devices.


## v21 runtime QA telemetry

- `window.__AI_OFFICE_QA.snapshot()` reports one-second rolling FPS, average/P50/P95 frame time, renderer draw calls, triangles, geometry/texture counts, asset queue state, LOD state, and loaded proof-character animation clips.
- `window.__AI_OFFICE_QA.setLODEnabled(false)` disables distance visibility LOD and restores previously hidden detail meshes for A/B comparison; pass `true` to re-enable it.
- Renderer info counters are reset once per complete EffectComposer frame so draw-call and triangle counts include the post-processing passes.
- Telemetry is diagnostic only; no automatic quality changes or character animation behavior are altered by the QA hooks.


## v30.3 selective character update

- Hazel, Hailey2 and Hannah `LOOKS` entries gain `bust: 1.18`, signature tailoring colours, and small suit/shirt/trim colour refinements. Bust and signature meshes are built only when those look fields are set.
- Holly, Hailey, Mandy, Penny and every male character keep their main `LOOKS` entries. Idle head/arm secondary motion, GLB clip cross-fade, queued proof/Penny loading, and the frame-rate-independent foot-contact settle from the v30.3 package are not in this tree. Those paths still use the main behavior.


## v31.1 selective tailoring and rain default

- Hazel, Hailey2 and Hannah gain opt-in `v31Style` garment detailing: metallic lapel edging, cuff bars, double-button detailing and a waist buckle. Hazel and Hannah also get long open-coat front panels with illuminated edge piping. Hailey2 keeps the shorter blazer. These meshes are built only when `look.v31Style` is set.
- Rain stays off unless `window.__AI_OFFICE_RAIN === true` before `initCitySky()`.
- The shared v31 package paths — idle head/arm secondary motion, GLB clip cross-fade, queued proof/Penny loading, and frame-rate-independent foot-contact settling — are not in this tree. Holly, Hailey, Mandy, Penny and every male character still use the main behavior.
