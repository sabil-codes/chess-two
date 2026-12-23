# How the homecoming scene is made
The scene is `site/homecoming/film.js` (every second of it, drawn on a 2D canvas) with pictures in `site/homecoming/art` and two sound files.
Nothing here runs on the site. Set `HC_WORK` to an empty working folder first; it takes about half an hour on 4 processors.
1. `pip install bpy==5.2.6 numpy scipy pillow opencv-python-headless` (Python 3.13). Put the uncompressed player models in `$HC_WORK/glb`:
   `for n in danny normie_m normie_f; do git show 23c3ff8:site/avatars3d/$n.glb > $HC_WORK/glb/$n.glb; done` (MakeHuman, CC0). Only the body, the suit and
   the plain faces are used, with new hair, dress, bow tie and colours; no parody face is in it.
2. `textures.py`, then `figures.py couple.blend` and `figures.py couple2.blend rest` (run in `$HC_WORK`): the two of them lying in the grass; the skirt is a cloth
   simulation, her knotted hair is strands. The second has his arm down, for the later shot.
   Keep the faces in profile, in shadow, turned away or far off: these models look like mannequins from the front.
3. `render.sh`: the hill, the grass and the moon (`scene.py`), five shots and the small pictures of faces that move. `POSE` turns heads, opens mouths
   and shuts eyes (`gl`, `hl`). Since Dec 23 every shot is two layers (`LAYER`): `<shot>_grass`, the hill with the two of them unseen (their shadows
   and the flattened grass stay), and `<shot>`, the two of them alone, cut by any grass in front of them. The film moves the grass in the wind and
   lays them, breathing, over it. `look.py` gives the skin subsurface light, pores and wet eyes, grows strand hair on both of them, adds a moonlight rim, closes the upper eyelids
   and makes the layers. About forty minutes.
4. `night.py <dir>` paints the Milky Way, `sky.py <dir>` the town, the grass and the film grain, `grade.py out <dir>` colours the Blender pictures.
   Copy `<dir>/*.webp` and `grain.png` to `site/homecoming/art`. `town.py site/homecoming/film.js` writes the town's lights (the same ones `sky.py` paints) into `TOWN`. `men.py site/homecoming/men.js` carves the six chessmen and sprinkles 3,000 stars on each.
   Rules of the sky (asked for): no drawn clouds, no lines between stars. The pieces are only ever stars. The position hangs there, askew, from the first
   wide shot (`omen` in film.js); the stars turn into pieces where they are, and move only after he has seen the pattern.
5. The voices. **On the Mac, with Imagination Studio open:** `python3 tools/homecoming/studio_voices.py`. It records four takes of every line through
   `tools/voices/studio.py`, chooses a voice for each of them, fits the lines into the film (`voicemix.mjs`: times, lips, the turn of his head, the way he
   hears her while he drifts), runs the scene's tests, commits, and opens a page to watch the scene and swap takes. Nothing is recorded twice, nothing is
   deployed. Who they are: `homecoming-him` and `homecoming-her` in `tools/voices/studio-voices.json`. How each line is said, and its second: `lines.json`.
   The voices in the repo until then come from `voices.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin>` (Kokoro, Apache-2.0, blends of stock voices, nobody's own voice).
6. `music.py <piano> voice site/homecoming/film.js <out>`: the music, written for this scene note by note in the file, and the voices as he hears them.
   Piano: npm `@audio-samples/piano-velocity1` to `5` (Salamander Grand Piano, Alexander Holm, CC BY 3.0; credited on /about), one per folder `1` to `5`.
   Copy `music.mp3` and `voices.mp3`; `mouth.json` is the `MOUTH` table in film.js.
7. `video.mjs` makes a video, or single pictures, without a browser.
