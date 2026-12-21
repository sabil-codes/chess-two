# Lifelike players: how the 3D models are made

The players in `site/avatars3d/*.glb` are built offline with MakeHuman's Blender tools (MPFB 2) running headless
in Blender's Python module, then exported as small glTF files. Nothing here runs on the site.

## What is used, and the licences
- **MPFB 2** (github.com/makehumancommunity/mpfb2): the code is GPL-3.0 and is only run as a tool here; it is not
  shipped with the site. Its bundled data (base mesh, shape targets, expression units, rigs) is **CC0**.
- **MakeHuman asset packs** (static.makehumancommunity.org/assets/assetpacks.html), all **CC0**: makehuman_system_assets,
  skins02, shirts01, pants01, shoes01, hair01, eyebrows01, eyelashes01, hats01, bodyparts05 (beards).
- Eyes from github.com/makehumancommunity/makehuman (CC0).
- The horse and knight emblems (`horse.png`, `knight.png`), the crown, headset, top hat, fake moustache and
  "totally normal" glasses are drawn here in code (`mh_props.py`).
- Three.js r188 GLTFLoader and SkeletonUtils in `site/vendor/` (MIT).

## Rules for the cast
- Everyone starts from the same neutral MakeHuman base (the race blend is left at its default for every model).
  Characters differ by build, face shape, hair, clothes, props and expression, never by picking a race.
- Parody characters are caricatures of public looks with invented names; see `site/characters.js` PARODY_NOTE.
- No piercings.

## Rebuilding
1. `pip install bpy==5.2.6 pillow` in a Python 3.13 environment; copy `mpfb2/src/mpfb` to Blender's
   `extensions/user_default/mpfb` and unzip the asset packs into MPFB's user data folder
   (`extensions/.user/user_default/mpfb/data`).
2. `python export_all.py [name ...]` builds every look in `export-cast.json` into `glb/` (or just the named ones).
   Each model is about 13k-22k triangles and 1-2 MB, with WebP textures at 1024 px at most.
3. `mh_build2.py` with `shots` renders preview stills instead (used for the approval renders); `cast.json` has the
   posed versions.
4. `ad_scene.py` renders the stills of the first ad (two people from `ad-cast.json` at a normal board).

## Skeleton notes (MakeHuman "game engine" rig)
Local Euler axes, relative to the rest A-pose: upperarm X swings forward, Z raises the left arm / lowers the right;
lowerarm and calf X bend; thigh X swings back; spine and neck X lean forward; the models face +z in Three.js.
`site/avatar3d.js` maps the pose library onto these bones.
