# Deep Fried Chess: how the parts fit

`rules.js` decides everything and has no graphics. `page.js` owns the page, the renderer, the loop and the HUD. The other
files only draw what they are told, and each exports `create(ctx)` on its own global.

ctx = { T: THREE, D: the game (rules.js), R: DFRules, q: 0|1|2 quality, calm: true when effects are reduced (no shake, no strobing),
        sfx(name, {k, pan}), say(text, {side, big}), rnd() }        create(ctx) -> { on(ev), update(dt), ... }

- Space: 1 unit = 1 square. Three x = board x - 4, z = board y - 4, y is up and the board's top is y = 0. White is near +z.
- Time comes only from update(dt), never from Date, performance.now or setTimeout: the video is filmed frame by frame.
- Mobs' angle m.a: they face (sin a, cos a) in (x, z). A piece is about 1.05 (pawn) to 1.75 (king) tall and .34 in radius.
- Output is linear HDR; page.js does the tone mapping (ACES) and the deep frying after it. So: MeshStandardMaterial, light by
  physical units as elsewhere on the site, emissive above 1 glows.
- Everything is drawn in code. No outside files, no known characters, no brands, no real people's pictures.
- No more than three full-screen flashes a second, ever. No blood.

| file | global | what it gives |
|---|---|---|
| world.js | DFWorld | { scene, camera, on, update, pick(ndcX, ndcY) -> {x, y}, project(x, y, h) -> ndc, resize(aspect), shake(k) } the board, eras, pieces, attacks, shots |
| mobs.js | DFMobs | make(T, kind) -> { root, update(dt, m, D) } for each kind in R.MOBS, plus 'car' (the motorcade), 'duck', 'flag', 'poster' |
| hands.js | DFHands | create(ctx, world): the players' arms that move the pieces and hold the weapons |
| side.js | DFSide | { scene, camera, on, update, resize(aspect), title, info: [lines of numbers], big: true while a grapple needs the room } |
| scenes.js | DFScenes | { active, scene, camera, on, update, resize, press(dir), skip(), line: {who, text} } the witch trial and the pundit |
