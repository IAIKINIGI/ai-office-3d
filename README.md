# AI Office 3D (v16)

Interactive Three.js office scene. Open `index.html` (or this GitHub Pages site).

## Credits

- This work is based on "CyberPunk Girl" (https://sketchfab.com/3d-models/cyberpunk-girl-3844ffc78a214f479079b82605336f12) by Toni García Vilche (https://sketchfab.com/zul_gv), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/). Street pedestrians only. The added dress mesh is not shown. See `assets/props/cyberpunk-girl/NOTICE.txt`.
- This work is based on "Cyberpunk Desk" (https://sketchfab.com/3d-models/cyberpunk-desk-8bc4ca48b2e244ff8b5ba714a2ec1963) by Cisco (https://sketchfab.com/Ciscow), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/). See `assets/props/cyberpunk-desk/NOTICE.txt`.
- 3F 訂車部 interior furniture (neon strips, signage, nameplates, plants, shelves, server racks, windowed back wall and a procedural city backdrop) is original procedural geometry in `js/hb-interior.js`. It reuses the existing Cyberpunk Desk already on the floor and does not add the CC-BY-SA Cyberpunk Assets pack. See `NOTICE.md`.
- This work is based on "Cyberpunk Assets" (https://sketchfab.com/3d-models/cyberpunk-assets-6f93fcda4eec47aab52eb90de81c22fa) by panda.vc (https://sketchfab.com/panda.vc), licensed under CC-BY-SA-4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Modified versions of this pack stay CC BY-SA 4.0. See `assets/props/cyberpunk-assets/NOTICE.txt`.
- This work is based on "Cyberpunk Diner Sign (Japanese)" (https://sketchfab.com/3d-models/cyberpunk-diner-sign-japanese-6ffce0f168534501bdd9199847d57831) by LukeMarsh201 (https://sketchfab.com/LukeMarsh201), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/). The lettering plate is swappable. See `assets/signs/NOTICE.txt`.
- This work is based on "(FREE) Cyberpunk Hovercar" (https://sketchfab.com/3d-models/free-cyberpunk-hovercar-3205b1075bb44ffc826bce0c2a04d74c) by Karol Miklas (https://sketchfab.com/karolmiklas), licensed under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Modified: wheels removed, hover pads added. The modified file stays under CC BY-SA 4.0. See `assets/vehicles/NOTICE.txt`.
- This work is based on "Cyberpunk City - #1" (https://sketchfab.com/3d-models/cyberpunk-city-1-14d2eaa145ee42938e004115871adf6c) by born2012 (https://sketchfab.com/born2012), licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). Rebuilt from the original scene without mesh simplification, compressed with meshopt. Flat roof caps were added where the source buildings are open on top. See `assets/city/license.txt`.
- This work is based on "Cyberpunk skyscraper" (https://sketchfab.com/3d-models/cyberpunk-skyscraper-f0af05e128284feba38a1611edba3dff) by Artemis (https://sketchfab.com/ArtemMaksi) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). Mid-grey facade darkened slightly for the night city. Compressed with Draco and WebP. See `assets/city/atom-license.txt`.

- Rocketbox Andrew: MIT, Microsoft Rocketbox. See `assets/characters/NOTICE.md`.
- This work is based on "Mai Shiranui | Anime Hot GIrl | Street fighter" (https://sketchfab.com/3d-models/mai-shiranui-anime-hot-girl-street-fighter-2bdc3c3111ea492bba9a33eac0a6dfc7) by lawlietrecluze (https://sketchfab.com/lawlietrecluze), licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). Modified: decimated, arms separated, rigged and animated. Used as Mandy.
- "Wuthering Waves Lucy (downloadable)" by Spessartite, https://sketchfab.com/3d-models/wuthering-waves-lucy-downloadable-4e5ee86e11e8470a8f621f6cc754bc40, Sketchfab Standard license. Used as Penny. Gold cables and whips are not in this file. The GLB was not re-exported through Blender.
- This work is based on "Japan young woman" (https://sketchfab.com/3d-models/japan-young-woman-1c7f142755b24de99ed75d530549d19a) by YØD (https://sketchfab.com/YOD3DD), licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). Used as Hailey v3.6. Decimated, re-rigged, and dressed with a procedural cyberpunk outfit. Idle, Walk, and Sit are retargeted from Quaternius woman_casual, CC0 1.0. See `assets/characters/NOTICE.md`.
- Universal Animation Library (Standard) by Quaternius, CC0 1.0. Idle, walk, and sit clips retargeted onto Penny. See `assets/characters/quaternius/LICENSE.txt`.

## Live

After Pages is enabled from `main`/`/`:
https://iaikinigi.github.io/ai-office-3d/

## Update hourly data

```bash
cd /path/to/checkout && git add data.js && git commit -m "chore: refresh data.js" && git push origin main
```

## v24 map detail update

The inner district now generates clipped pedestrian sidewalk sections and compact alternating neon street lamps along clear street edges. These details reuse the existing road graph and building-clearance checks. Lamps avoid point lights and shadow casting to keep the added detail lightweight. See `QA-REPORT-v24.md`.
