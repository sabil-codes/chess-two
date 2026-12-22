# The players' recorded moves

`site/avatars3d/motion.bin` holds every recorded move of the boxing match and of the single-player poses (42 moves at
30 frames a second, about 360 KB). It is built offline; the site only reads it. Rebuild:

    node tools/motion/build.mjs <folder with npm packages> <folder with the CMU .bvh files> <folder with the Mesh2Motion .glb files>

`clips.json` says which seconds of which recording each move comes from, when its punches land and with which hand.
`retarget.mjs` moves a recording onto the MakeHuman "game engine" skeleton all our models share, keeping the feet on the
floor; `bvh.mjs` and `gltf.mjs` read the two sources; `sources.mjs` names them.

## Sources and licences

- **CMU Graphics Lab Motion Capture Database** (mocap.cs.cmu.edu): the boxing (trials 13_17, 13_18, 13_28, 14_01, 14_02,
  14_03), read from B. Hahne's BVH conversion as kept at github.com/Shriinivas/cmubvh. Its notes say: "This data is free
  for use in research and commercial projects worldwide." CMU asks for this acknowledgement, which is on the About page.
  **Keep it there**: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with
  funding from NSF EIA-0196217." Do not offer the recordings themselves for download or sale as motion data.
- **Mesh2Motion** animations (github.com/Mesh2Motion/mesh2motion-app, commit 342da14): falls, getting up, dances, cheers,
  runs. **CC0** (LICENSE-CC0.MD there); no credit needed, given anyway.
- **Three.js** r188 (MIT), bundled into `site/vendor/` by `tools/vendor3d/build.mjs`; the licence line stays in the files.
- The ring, gloves, effects, cape and match logic are our own code.

No recording is of, or made to look like, a particular person.
