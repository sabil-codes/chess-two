# How the origins film is made
"Without End" is `site/origins/film.js` (every second of it, drawn on a 2D canvas) with pictures in `site/origins/art`, `places.js` (where things are on them) and two sound files.
Nothing here runs on the site. Set `OR_WORK` to an empty working folder first. All of it takes about two hours on 4 processors.
1. `pip install bpy==5.2.6 numpy scipy pillow opencv-python-headless` (Python 3.13). Put two uncompressed player models in `$OR_WORK/glb`:
   `for n in normie_m chud_m; do git show 23c3ff8:site/avatars3d/$n.glb > $OR_WORK/glb/$n.glb; done` (MakeHuman, CC0). Only heads, hands and bones are used.
2. `figures.py <name>` bakes one person: a pose, and a robe that is real cloth and falls while they take it. `python -c "import figures; print(*figures.FIGS)"` lists them.
   Their faces are kept in profile, in shadow or far away: these models look like mannequins from the front.
3. `shots.py <shot> [scale] [samples]` builds a place with `kit.py` and takes its picture (`shots.py list`). `.3 12` is a quick look, `.8334 22` the real thing.
   A chessman that moves is left out of the picture and drawn alone, with its shadow, where it starts and where it stops (`movers`).
   `table()` is one camera for sixteen shots. That is the idea of the film: the table stays where it is while fifty years, the sand and the centuries pass. Do not move it for one shot.
4. `sprites.py walk|spear|flag|eleph|run`: the army and the runner, moment by moment.
   Since Dec 23 every shot also gets dust in the air (`HAZE` in shots.py: real light shafts from screens, windows and lamps) and dirt in its corners (`dirt()` in kit.py,
   ambient occlusion on stone, wood and cloth); `OR_PLAIN=1` renders without both. Vidhan, Anant, the king and the nobles wear printed robes (`motif`).
   Shots in `DEEP` are made in three pictures: the whole one, `bg` (the same place with the near things left out of the camera but still casting light and shadow)
   and `near` (a white cut-out of the near things). grade.py turns them into `<shot>_bg` and `<shot>_near` (the whole picture, cut out), and the film
   draws the near layer a little bigger or smaller through the shot, so a slow push looks like a camera moving through the room. `shots.py <shot> .3 12 --depths`
   lists how far every object is from the camera, to choose the cut.
5. `touch $OR_WORK/out/<shot>.ok` for the shots that are good, then `grade.py $OR_WORK/out site/origins`: colour, glow, size, and `places.js`.
6. The voices. **On the Mac, with Imagination Studio open:** `python3 tools/origins/studio_voices.py`. It borrows the recorder of `tools/homecoming/studio_voices.py`: four takes of
   every line, the best voice for each person, the lines fitted into the film (`voicemix.mjs`), the film's tests, a commit, and a page to watch it and swap takes.
   Who they are: `origins-n`, `-k`, `-a`, `-v`, `-p`, `-q`, `-d`, `-e` in `tools/voices/studio-voices.json`. How each line is said, and its second: `lines.json`.
   The voices in the repo until then come from `voices.py <folder with the Kokoro model> <out>` (Kokoro, Apache-2.0, blends of stock voices, nobody's own voice), through the same `voicemix.mjs`.
7. `music.py site/origins/film.js <out>`: the music and every sound, made in code, written to the seconds of the film. No samples, so there is nobody to credit.
8. `video.mjs` makes a video, or single pictures, without a browser.
