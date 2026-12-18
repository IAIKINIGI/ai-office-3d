# AI Office v30 Character Appearance Update

## Scope
- Based on the supplied AI Office v29 archive.
- Applied the approved Style A direction to the three redesignable adult female procedural bots identified by `assets/characters/cast.json`: Hazel, Hailey2, and Hannah.
- Added modest, fuller clothed chest shaping using the existing jacket fabric material and procedural character rig.
- No body/face/hair/outfit colour redesign, no model replacement, and no change to character identity or role.

## Protected characters
- Holly, Hailey, Mandy, and Penny remain excluded from the new shaping.
- Their look entries and dedicated GLB model assets were not edited.

## Other bots
- Male bots were not changed. The roster file identifies Routinizer, Crypto, Risk, Market, VTuber, Idea, AI Content, Side, and Andrew as male.

## Static QA
- `node --check js/characters.js`: PASS.
- Source archive extracted and repackaged successfully.
- Archive integrity: checked after packaging.

## Not verified
- Live browser rendering, visual seams/overlap, and actual device performance were not verified in this environment.
