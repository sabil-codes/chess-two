# AGENTS.md: working on Squareless Chess

Read this before every task. It is the repo's standing instructions for AI coding agents.

## What this is

Squareless Chess is chess with no squares: pieces are round pucks at continuous positions on an 8x8 board.
You drag a piece and launch it along a direction its chess move allows; it travels at finite speed,
stops at the first piece it touches, and captures it if it is an enemy. Capture the king to win.
Full design notes (rules, every tunable parameter, AI heuristics, metrics): `reference/kinetic-chess-export/HANDOFF.md`.

| Path | What it is |
|---|---|
| `engine/engine.js` | **The rules engine**: the only copy of Squareless Chess's rules (both modes), with no DOM. Loaded by the game page with a plain `<script src="../engine/engine.js">` and by Node with `require`. |
| `engine/engine.test.js` | Engine unit tests (`node --test engine/`). |
| `chess-two/index.html` | The main game page (~1,800 lines): screen, input, sound, computer player and friend play on top of the engine. HTML, CSS, and one `<script>` wrapped in an IIFE. |
| `jellybrawl/index.html` | A real-time card-battler variant. Same single-file style (~1,270 lines). |
| `reference/kinetic-chess-export/` | The original v1 game, the Lab, the optimizer and `HANDOFF.md`. **Read-only reference: do not edit.** |
| `server/` | The website's Node server (Express, Node's built-in `node:sqlite`, `ws`). See "The website" below. |
| `site/` | The website's pages: plain HTML + `site.css` (the design system) + `site.js` (top bar, helpers). |
| `test/` | Server and page tests (`node --test test/`). |
| `tools/check.mjs` | Smoke test (no npm install): syntax-checks every inline script, then loads each game in headless Chrome for 5 s and fails on any uncaught exception or `console.error`. |

## Commands

```bash
node tools/check.mjs              # test everything: engine unit tests, both pages load, chess-two plays a turn and a real-time game. Must print only "ok" lines.
node --test engine/               # engine unit tests only
node tools/check.mjs chess-two    # test one game
FOREMAN_SHOT=out.png node tools/check.mjs chess-two   # also save a 1280x900 screenshot
open chess-two/index.html         # play it (macOS)
```

```bash
npm install                       # once
npm test                          # everything: server tests, then tools/check.mjs. Run this before you finish.
npm start                         # the website on http://localhost:3000 (PORT, DB_PATH, ADMIN_USERNAME)
```

There is no build step and no bundler. Vanilla JS, Canvas 2D, no frameworks. No native npm packages.

## Attack lines and hitboxes (engine helpers for the page)

- `G.influence(p, x?, y?)` → `{attacks, guards, threats, covers}`: the enemy pieces piece `p` could take next if it stood at (x, y) (default: where it is), its own pieces that cover that spot, the enemies that could take it there, and its own pieces it would defend from there. Pure: it does not move anything.
- `passBy` (default on): a moving piece ignores pieces that only brush its side (centre further than `captureLine` of a full touch from its line), and a capture flies straight from piece to piece. This keeps the aim preview exact and captures symmetric; engine tests check both on random positions.
- `turnsEvents` (default off): turn-based games have no check countdown, slow motion or en passant window. The clock only runs while a side is aiming, never while pieces move.
- `G.reaches(e, x, y, ign, tr)`: tr is the target's hitbox radius; pass `G.rad(target)`.
- `G.rad(p)` is a piece's hitbox radius. Bishops and queens are `P.slimHitbox` (default 0.86) times `G.R`. Always draw a piece at `rad(p)`, never at a fixed size, so pictures match collisions.
- Throw speed (fast flicks) only counts in real-time games; in turn games `applyBoost` ignores it.

## Friends, challenges, rated and unrated games

- server/social.js: friends (table `friends`, request then accept), player search (`GET /api/users?q=`), and challenges (in memory, 10 minutes). A challenge is accepted over the API; then both players open `/chess-two/?challenge=<id>`, the page sends `{t:'join'}` on /ws, and live.js starts the game when both are there.
- A game is rated when it was asked for rated. `games.rated` records it; unrated games keep both ratings and game counts unchanged.
- Simulated players (`server/community.js`): a fixed, generated pool of ~1,800 players. Their database rows are made on first use and marked `users.is_bot = 1` internally only: never send `is_bot` to the browser or label them in the UI. The only disclosure is the footer asterisk in `site/site.js` `footer()` (and the same line on the game page). The live server plays their side in-process (`server/live.js` `driver`), with every AI call guarded. Their chat (`server/botChat.js`) never claims to be human: a sincere "are you a bot?" always gets the fixed honest line; keep that and its tests. `SIMULATED_PLAYERS=off` in the server's environment turns the whole simulated community off (no matches, online list, search or leaderboard entries); `community.enabled()` is the one switch.
- On the site, the game page always starts from the official rules for the chosen mode, and only the admin sees House rules. Off the site (saved file, Claude) House rules stay open.

## The website (server/ and site/)

- `server/app.js` `createApp({dbPath})` builds the Express app; `attach(httpServer)` starts live ranked games on `/ws`. Tests use `dbPath: ':memory:'`.
- `server/db.js`: migrations are `server/migrations/NNN-name.sql`, applied once each in order. **Never edit an existing migration; add a new numbered one.**
- `server/auth.js`: accounts and cookie sessions. `req.user` is set on every request (or null). Use `requireUser` / `requireAdmin`. `GET /api/session` → `{user}` (never 401), `GET /api/me` → user or 401. Never return `pass_hash`.
- `server/signin.js`: Google (`server/google.js`) and phone (`server/phone.js`) sign-in, tied to accounts by the `identities` table (`provider`, `subject`). Never match accounts by email or name, and never store an email address or a phone number. Connecting, disconnecting or removing a password needs `sessions.auth_at` within 10 minutes. State-changing account routes use `sameOrigin`. Passwords are hashed in a worker (`server/passwords.js`), limits count by `server/throttle.js`, and `sessions.token` holds a hash (use `sessionRow`). Settings are read only from the environment; without keys the site offers passwords, with Google on it takes no new ones. Pages: `site/signin.js` fills `[data-signin]`, `site/finish.html` asks for a username. Tests: `test/signin.test.js` runs a made-up Google and text service.
- `server/rules.js`: official rule sets per mode (`GET /api/rules/official`, admin `POST /api/rules/official/:mode`).
- `server/ratings.js`: Elo per mode, game records, `GET /api/leaderboard?mode=turns|realtime`, `GET /api/users/:name`, `GET /api/games/:id` (turn games include `params, seed, countdown, ticks, moves` for replay).
- `server/live.js`: matchmaking and server-run games. The server is the referee; `replay(record)` rebuilds a finished game exactly.
- Puzzles: see "Puzzles, rebuilt" at the end. Positions and answers live in `server/puzzle-data.js` (server only, never served); `engine/puzzles.js` is the runtime both sides share.
- API errors are JSON `{"error": "A sentence the player can read."}`.
- **Site pages** (`site/*.html`) are served without the `.html` (`/play`, `/login`). Every page: the same `<head>` as `site/play.html` (font, `/site.css`, `/site.js` deferred), content inside `<main class="container">`. Page scripts run in `addEventListener('DOMContentLoaded', () => C2.ready(user => { ... }))`. Use `C2.api(url, body?)`, `C2.esc(text)` (always escape user names), `C2.ago(ms)`, `C2.toast(text)`.
- **Design system**: only use the classes and CSS variables in `site/site.css` (`card`, `btn primary|ghost|sm|lg`, `table`, `seg`, `pill win|loss`, `stat`, `eyebrow`, `muted`, `rise d1..d3`, `grid-2`, `stack` with `--gap`). Add to `site.css` rather than inline styles when something is reusable. Dark theme, brass accent, Geist. Calm, spacious, no clutter.

## Daily puzzle, ladder, quests (Dec 21): reasons to come back
- One **site day** for everyone, starting 05:00 UTC: `siteDay()` in server/quests.js. Use it for anything daily; never `Date` days.
- server/daily.js: the day's puzzle (saved in `daily_puzzles` on first use), five tries, marks r/y/g, the board, `/api/daily...`.
  While a puzzle is the daily, `/api/puzzles/:id/try` and `/solution` answer 409 until the player has finished it.
- server/ladder.js: six tiers named after pieces, seasons of two months, points per rated game (`change()` is pure and tested).
  Elo does the matchmaking and is never reset. A new mode needs its `elo_<mode>` column and an entry in `MODES`.
- server/quests.js: `track(db, uid, [[kind, ref]])` records what a player did and pays finished quests; call it (or
  `trackSafe` outside a transaction) from any new feature that should count for quests and streaks. `onGame()` runs once per live game.
- Pages: site/daily.html (site/daily-board.js), site/ladder.html, site/today.js (`<div data-today="full|strip">`), site/after-game.js.
- Boards, standings and rivals list accounts only, never simulated players. Keep it that way.
- House rules for these features: losing counts, nothing has to be claimed, freezes are earned and never sold, no countdowns on
  offers, no random paid rewards, no guilt for a missed day, no made-up activity, and a break suggestion after 75 minutes.

## Perks, Board Buddies, intros and parody characters (v4)

- `site/perks.js`: perks sold for Coins: emote packs, game-start intros, boards (`board-<id>`), avatar skins (`skin-<id>`), gear (`gear-<id>`) and bundles (`items`: perk ids or `kit:<id>`; the price shrinks by what you own). Server: `server/shop.js` (`/api/shop/perks`, `/api/shop/perks/buy`, `/api/shop/intro`, `/api/shop/board`, `/api/me/buddy`), migrations 009 (`owned_perks`, `users.buddy`, `users.equipped_intro`) and 010 (`users.equipped_board`).
- `site/avatars.js`: the avatar data (bodies, tones, hair, tiers, skins, gear) and `sanitize()`; everyone starts as a Novice and tiers unlock by online wins (`tierFor(wins)`). Every skin tone is open. See "Avatar tiers and the character creator" at the end. `site/avatar3d.js` builds the 3D avatar (`build(THREE, spec, avatars)`, `pose(name, t, time)`) and `createStage()` draws one into a 2D canvas. `site/boards.js`: board themes (2D felt and decor, 3D `b3` colours).
- `site/characters.js`: the emotes (`EMOTES`, `allowedEmotes`), the parody characters (`COSTUMES`, `PARODY_NOTE`) and the older 2D character drawing. Simulated players get an avatar from `avatars.js specFor(username, tier)` and the basic emotes, never a parody skin. No piercings or earrings anywhere (Yasseen's rule).
- `site/parody-lines.js`: what Magnum Carlton, Checkcaru Nikimura and Danny Hammer say. They are comic parody: invented names, cartoon looks drawn in code, jokes about public personas only, nothing stated as real misconduct, never a claim to be human. `test/parody-lines.test.js` checks every line; the in-game note is `PARODY_NOTE`.
- `site/intros.js`: game-start intros; each ends (k = 1) on the board with every piece in place. `node tools/v4-smoke.js` checks every intro and the 2D character drawing without a browser; `test/avatars3d.test.js` builds every 3D avatar and pose.
- Live games: `{t:'emote', id}` (allowed emotes only, one per 2 s); `start` carries `game.buddies`.

## Regular chess (/chess): a separate game beside Squareless Chess
- Normal chess with the standard rules. It shares accounts, friends, challenges and the design system with the rest of the site, and nothing else:
  its own rules, computer, socket, tables and rating. Never mix the two; `engine/engine.js` and `engine/ai.js` know nothing about it.
- `engine/chess.js`: the rules (`Position` for speed, `Game` for the page and server: `move`, `moves(sq)`, `status()`, `pgn()`). `engine/chess.test.js`
  checks the published perft counts; if one is off, a rule is wrong. Draws are automatic: stalemate, dead position, third repetition, fifty moves.
- `engine/chess-ai.js`: the computer. Eight `LEVELS` set by positions searched and slips, never by time. `forRating(elo)` is a simulated player's strength.
  After changing it run `node tools/chess-ladder.js` (each level must beat the one below).
- `server/chess.js`: `/chess-ws` (protocol at the top of the file), `/api/chess/...`, friend links, matchmaking, clocks, `recordGame`. Migration 020: `chess_ratings`,
  `chess_games`. Simulated players think in `server/chess-worker.js`. They follow the same rules as everywhere: `SIMULATED_PLAYERS=off` turns them off, `is_bot` is
  never sent, and the footer line on every page discloses them.
- Challenges use `server/social.js` with `mode: 'chess'` and a time control `tc`; `C2.gameUrl(c)` says which page a challenge opens; `live.js` ignores them.
- Page: `site/chess.html`, `chess.css`, `chess-page.js`, `chess-board.js` (board and original piece drawings).
- Licences: the rules, computer, opening lines and piece drawings were all written for this repo. No outside chess library, engine, or piece set is used, so there
  is nothing to credit or pay. Keep it that way: Stockfish and most well-known piece sets carry conditions.

## Watching live games (/watch, /stream)
- `server/watch.js`: `/watch-ws` (protocol at the top of the file), `/api/watch`, `/api/watch/settings`; migration 060 `watch_prefs`. `server/live.js`
  only reports to it through `watched(...)`; a fault in watching must never touch a game.
- Fair play: everything is 20 s late, and in turn games what follows a launch is held until the next launch. Never send watchers anything newer,
  the players' chat, or a result before they have seen the end; never send players the crowd's reactions.
- Games from the queue between two people are listed when both allow it. Friend games, and games against simulated players, are private until a
  player shares them, and are never listed. The invented games on the world map have no `watch` id. Every count shown is counted: keep it so.
- Watchers get changes, not snapshots (`view`, `diff`, `patch`): about 5 kbit/s each. A new thing they should see goes into `view()`.
- `site/watch-view.js` is the connection, board and ring for both pages; `site/watch.html` (list, one game, the stream link builder),
  `site/stream.html` (broadcast view, no top bar, sizes from the window), `site/watch-share.js` (the box on the game page).

## The engine (engine/engine.js)

- Module exports: `SCHEMA` (every rule: key, label, range, "next game" or live), `PRESETS`, `DEFAULTS`, `cleanParams(obj)` (sanitise params from anywhere), constants (`N`, `TICK` = 1/60, `VAL`, lane vectors), `mulberry32(seed)`, and `createGame({params, seed, hooks})`.
- A game instance holds `pieces`, `energy`, `clock`, `captured`, `st`. **These objects are created once and only mutated in place**: the page keeps references to them, so never reassign them.
- Main calls: `setup()`, `update(dt)` (advance the game; the computer player is NOT in here), `request(side, {k:'l', i, x, y, b})` (a player's launch of piece `i` toward `(x, y)` with flick boost `b`; `{k:'e', i}` takes en passant) which validates and returns `{ok}` or `{ok:false, error}`, `launchError(p, a)`, `aimAt(p, x, y)`, `candidates(p)`, `attackedBy(...)`, `snapshot()` (the whole visible game as JSON), `resign(side)`, `setParams(P)`.
- Hooks (all optional): `sfx(name)`, `burst(x, y, colorKey, n)`, `over(winner, reason)`, `turn(more)`, `qte(Q)`, `isCpu(side)`.
- **Determinism**: same params + same seed + same requests at the same `st.tick`, stepped with `update(TICK)`, gives the identical game in both modes. The tests check this. Never use `Math.random()`, `Date` or `performance.now()` in the engine (use the seeded `rng`).

## Map of chess-two/index.html

The script is split by banner comments `// ================= NAME =================`. Search for the banner
instead of trusting line numbers. In order:

- **TUNABLE PARAMETERS**: loads `P` from `localStorage` key `chess-two-params`. `setP(p)` is the only way to swap the whole params object (it tells the engine).
- **constants**: glyphs `GL`, AI difficulty table `DIFF`, colours `C`, then `const G = E.createGame(...)` with the page's hooks.
- **state**: `pieces`, `energy`, `clock`, `captured`, `st` come from `G`; the page adds UI fields to `st` (`sel`, `aim`, `mouse`, `mode`, `running`, `paused`...). Engine functions are destructured from `G` so the rest of the file calls them by their plain names.
- **simulation**: only the drag-speed measurement for fast flicks, and `update(dt)` = `G.update(dt)` then the computer player.
- **computer opponent**: `scoreMove`, `lookahead`, `bestMove`, `aiTurn`, `aiTick` (the computer plays black).
- **input**: pointer handling, `pickPiece`, `tryLaunch`. Board flips for the online guest (`FLIP`).
- **drawing**: `drawBoard`, `drawPiece`, `drawAim`, check effects, `draw()`.
- **intro**, **sound** (WebAudio tones, `sfx`), **UI** (side panel, clock text, parameter panel `buildParams`).
- **online play**: host-authoritative. The host page runs the game and broadcasts `snapshot()`; the guest sends launch requests. Uses `window.claude.use('room')` inside claude.ai, else PeerJS (loaded from jsDelivr) over WebRTC with 5-character room codes.
- **FX LAYER BEGIN ... FX LAYER END**: visual-only effects. It reads game state and never changes it. Keep it that way.
- **loop**: `frame()` with `requestAnimationFrame`, then the boot code at the bottom.

Piece record: `{type, side, x, y, mv, cd, rest, moved, alive, air, h, trail}`; `type` is one of `p n b r q k`, `side` is `w` or `b`.
Board units are squares: 0..8 on both axes, white at the bottom (y 6.5 / 7.5).

## Rules for agents

1. **Edit, don't rewrite.** These files are big. Change only the lines the task needs, with targeted search/replace edits.
   Never regenerate or reformat a whole file, never reorder sections, never "tidy up" code you were not asked to touch.
2. **Run `node tools/check.mjs` before finishing.** A missing bracket in one place breaks the whole game.
3. **Keep each game one self-contained HTML file** that works when opened straight from disk, unless the task explicitly
   says to split code out. No build steps, no npm packages in the games.
4. **Rules changes go in `engine/engine.js`, never in the page.** New rules go through `SCHEMA` so they show in the House rules tab and save with the other params. Keep the existing defaults unless the task says to change them. Add or update a test in `engine/engine.test.js`.
5. **Keep the engine deterministic and DOM-free** (see above). Drawing and FX must never change game state.
6. **Don't break online play.** If you add state that both players must see, add it to the engine's `snapshot()` and the page's `applySnap()`.
   The page exposes `window.ChessTwo = {G, startGame, P, setP, mode}` for tests and the console.
7. Style: 2-space indent, short functions, terse names that match the surrounding code, `const` by default. Comments explain *why*, in plain sentences.
8. Do not edit anything under `reference/`.
9. Never commit secrets, API keys or tokens. The repo may be shared.

## v4.2 (Dec 20): Squareless Chess
- The site's name is Squareless Chess (code identifiers like `window.ChessTwo` and the `/chess-two/` path stay).
- Rules (engine/engine.js): `captureLine` 0.6, so a piece whose centre is within about half a square (0.54) of a slider's line is in its way (it blocks, or it is the one taken); pieces on the next squares over are still passed, as in chess. Wider values let pieces wiggle into lines and break chess mates (engine/mates.test.js). A king also reaches anything on the eight squares around it (`KING_BOX` 1.15 across and along), so a drifted diagonal neighbour can be taken.
- Pieces differ at a glance by their own shapes: see "Pieces (v4.7)" at the end.
- Avatars have ink outlines (inverted hull in avatar3d.js `toonKit().ink`); tiers start at Chud (shivering) and the first online win makes a Normie. The game page keeps an avatar column left of the board (`body.avs`).
- Puzzles: `POST /api/puzzles/:id/solution` plays the catalog line; solving after looking earns no points (migration 011, `puzzle_reveals`).
- site/avatar-dock.js: your avatar at the side of the home page. Magnum's first-visit welcome was taken out on Dec 22 at the owner's request; don't bring an introduction back.

## v4.3 (Dec 20): better 3D players
- site/avatar3d.js: faces drawn at 512 px (irises, lids, lashes, brows in the hair colour, nose, mouths, stubble, a sweat bead when scared), a small 3D nose and cheeks, hair built from locks (styles messy, short, swept, spiky, long, ponytail, buzz, curly, bob), hands with thumbs, cuffs, shoes on soles. Outfit fields `expr`, `stubble`, `thickBrow`, `iris`, `hood`. No caps on the tier outfits.
- Poses `walk`, `run`, `stance` (fighting stance; the Chud's shakes) loop while asked for. The game page runs both avatars on at each game start, then holds the stance (`avEnter`, `ENTER`); board3d does the same with `o.enter`.
- Everyone wears the Chud's clothes until they pick an outfit they've earned; most simulated players do too.
- No outside character packs were used (this environment can't reach the asset sites).


## v4.4 (work branch claude/v4.4-work): lifelike players, sounds, voices
- Players are MakeHuman (CC0) glTF models in site/avatars3d/ (see tools/avatars/README.md): chud_m/f/nb,
  normie_m/f/nb, magnum, checkcaru, danny, ray, skin_paleo/labcoat/astro/knight/racer. site/avatar3d.js keeps
  the same API (build, createStage, POSES) but loads the model (vendor/GLTFLoader.js, SkeletonUtils.js) and turns
  the skeleton's bones; av.ready / av.whenReady say when it has loaded, and stage.draw redraws once it has.
  The tiers' own clothes, faces and hair come from site/avatar-looks.js (see the end); TIER_DYE is only the fallback when that file does not load.
- New parody: Ray Bans-Niemann (skin 'ray', rival 'ray'): huge glasses he swears are totally normal; never admits
  anything (Yasseen's rule).
- site/sfx.js: Web Audio sound effects; the game page's Sound setting (and localStorage 'squareless-sound') mutes
  them and the voices. site/voices.js: browser text-to-speech with stock voices; Magnum asks for a Swedish voice
  on purpose (the joke), others get their own pitch and speed. No recordings, no cloned voices.
- The first ad: tools/avatars/ad_scene.py renders the stills.

## v4.5 look (branch claude/v4.5-look)
- Battle column/strip: createStage().drawBattle(ctx,w,h,{near,far}); BATTLE (tall column beside the board) and
  BATTLE_WIDE (phones, a strip above the board). pictureStage() draws site/avatars3d/pics/*.webp where WebGL is off.
- Arm bends: ELBOW=.55 scales pose elbow numbers to the real skeleton; fingers curl with pose.fist.
- Previews that match the game exactly: tools/avatars/dumpskin.js (three.js skinned vertices) + skinview.py (Blender).
- Phones: welcome canvases have CSS sizes (3x pixel canvases used to push Next off screen); bottom tab bar (site.js);
  tools/check.mjs checks a 390x844 phone at 3x.

## Share clips
- `site/clip.js` keeps a tape of each game (positions as numbers, no pictures), picks the moments and plans the clip; `site/clip-video.js` draws it with
  board3d.js and the players and makes the file; `site/mp4.js` writes the MP4; `site/clip-ui.js` is the button and the sheet. All visual only.
- Everything happens on the player's device: never upload a clip or post it from the site. The other player's name can be hidden.
- Hooks: one `CLIPS.tick(dt)` in the game page's `frame()`, `clipInfo()` beside it, and a button on `site/review.html`. board3d.js `create()` takes `size`,
  and its `render()` takes `dt` and `cam`; keep those when changing it (`ChessTwoBoard3D.clips` says they are there, else clips use the flat board).
- The boxing match comes from arena3d.js, fight3d.js and motion3d.js when the page has loaded them, else from `createStage().drawBattle` with poses.
- What each browser makes: see `ways()` in clip-video.js. `test/clip.test.js` covers the tape, the plan, the MP4 file and that choice.

## Site pictures (site/art/)
- `site/art/<folder>/<id>.webp`, listed in `site/art/index.js` (generated). Pages ask with `C2.art('chapters/rivals', ...)` and
  `C2.rewardArt(reward)`; both return '' when there is no picture, so a page still works without one.
- Drawn by `tools/art/render/render.py` from models written in code (Blender's Python module, Cycles): `kit.py` materials, lights and
  shapes, `gear.py` shop gear, `season1.py` and `later.py` battle pass rewards, `basics.py` coins, emotes, intros and boards, `scenes.py`
  chapter banners and page backdrops. `--draft --out /tmp/x <id>` for a quick look. No outside models or textures.
- `tools/art/studio-art.py` (Imagination Studio) can still replace any id; it leaves pictures it did not make alone.
- Menu icons, chess silhouettes (`C2.GLYPH`), player emblems (`C2.avatar`) and flags (`site/icons/flags.webp`, order of `C2.COUNTRIES`: add a
  country and the sheet must be made again) are in site.js. Licences: `site/art/LICENSES.md`.

## content/ (Dec 20): creative content jobs
- `content/` holds story-mode opponents, bits (short jokes), idea lists, piece kits, intros and the battle pass as one file per job, in the formats in `content/README.md`. Nothing there is wired into the site yet, and the server does not serve it.
- Every content task changes only its own file and passes `node tools/content-check.mjs <file>` (Node built-ins only, no browser). Copy the shape of the examples: `content/story/opponents/nimzowitsch.json`, `content/kits/_example.js`, `content/intros/_example.js`.
- Story-mode opponents are comic parodies of chess players from history who have died: made-up names, the real surname nowhere in the name or lines, a parody note, jokes about chess style and harmless famous quirks only.
- Review page: `node tools/content-gallery.mjs gallery.html` draws everything (kits, intros playing, lines, the battle pass) with each file's check result.
- New batches go in `factory/queue/`; the factory queues each new file there by itself (Foreman `intake:`).

## v4.6 catch-up (branch claude/v4.6-catchup)
- site/content-pack.js (and content-items.js, the same without the story) is GENERATED from content/ by `node tools/content-pack.mjs` (only files that pass
  content-check go in; test/progress.test.js fails if it is stale). content/site.json is the hand-written wiring:
  kit names and prices, intro prices, chapter rewards, story looks (Normie dyed + gear, or a skin) and voices.
- kits.js, intros.js and perks.js adopt the pack (Node: require; browser: window.SquarelessContent or
  SquarelessContentHooks, whichever loads first).
- Story mode: site/story.html, site/story.js, the game page's ?story=<id>, server/progress.js (/api/story...).
  Wins are reported by the page with a one-use ticket from /start (at least 20 s old).
- Battle pass: site/battlepass.html, /api/battlepass (XP: online win/game, puzzle 5 a day, story win). Rewards the
  factory only imagined show "Being made" until an item with that id exists. Pass-only gear: avatars.js GEAR pass:'s1'.
- avatar3d.js: spec.dye (story opponents), back gear fitted flat to the real back, held items 1.8x past the knuckles.

## Speed: how files are sent (server/assets.js)
- Pages name every script and style as `?v=<hash of the file>` and browsers keep those for a year; a changed file gets a new address by itself. Nothing to bump by hand, no build step.
- A page script that loads another script itself must ask for `window.C2V('/file.js')` (site.js `V`, the game page's `ASSET`), or browsers check it with the server on every visit. `C2V` knows every .js and .css in site/ and engine/, vendor/ and the index.js lists; everything in site/avatars3d/ shares one version for the folder (ask with `C2V('/avatars3d/...')`, avatar3d.js `fileUrl`), sounds and pictures are kept for a day.
- Scripts, styles, pages, models and big API answers go out as brotli or gzip, made in memory on first use.
- The site font is served from site/fonts (SIL OFL); the server swaps Google's link for it, so pages keep the standard `<head>`.
- Load 3D models only when they are about to be seen (the Shop's cards are still pictures; only its sheet is 3D): each is about half a megabyte.
- **A page shows before its 3D.** Scripts a page is usable without are written `<script type="c2/later" src="...">`: the browser skips them, and site.js loads them in order once the page has filled in. Code that needs them waits for `C2.later` and reads `window.THREE` and friends after it, not at the top. Buttons must work or wait while they load (shop.js `later`, story/page.js `tapped`).
- Pages without the story load `content-items.js`, a quarter the size of `content-pack.js`; `node tools/content-pack.mjs` writes both. The game takes the big one only for `?story=`.
- site.js builds the top bar as soon as it runs; `C2.ready` still waits for the page's other scripts. `/api/presence?brief=1` is the online number alone, for pages that show no map or player list.
- The game's drawing (chess-two/index.html): `boardStamp()` counts changes to the pieces, and `allAttackPairs()` works attacks out again only when it moves. **A new thing that changes who attacks whom goes into the stamp.** `boardLayer()` keeps the empty board as a picture. `boardAtRest()` says nothing is happening, and then the board is drawn every other frame (3D: its markings every third); a new effect that moves on a waiting board must make it false. `ui()` writes to the page through `text()` and `css()`, which skip values that are already there.
- Questions about one player's games go to the `games_white` and `games_black` indexes one side at a time, then UNION; `white_id = ? OR black_id = ?` with a sort reads every game they ever played.
- After exporting chud_* or normie_* models again, run `python3 tools/avatars/slim_hair.py`.
- test/speed.test.js checks these.
## Music and sound (Dec 22): quiet
- Yasseen asked for relaxed, mature music and no annoying or high-pitched noise. Keep it: no square, saw or triangle waves, no sweeps up, no hiss, nothing strong above 1 kHz.
- Music: seven slow piano pieces and three endings, written as notes in `tools/music/calm.py` (its docstring says how to run it and where the piano recordings
  come from; the credit on the About page has to stay). `THEMES` there says which pieces each part of the site draws from. site/music.js plays one to its end, then
  16 to 30 s of nothing, then the next, and carries on across pages. A new piece goes into calm.py, never straight into site/music/.
- Board and menu sounds: `tools/music/soft-sounds.py` makes them all and refuses a sharp one. A page never makes its own tones: it calls `SquarelessSfx.play(name)`.
  `notify` (somebody challenges you) and `turn` (your move) are there to use.
- Music, sounds and voices each have a switch and a level (site/sound-panel.js: the Sound button in the top bar, and the game page's side panel). They say
  `squareless-audio` when changed. A film's one Sound button silences all three for that film (`.hush()`), without touching the settings.
- Phones allow sound only from the end of a touch: keep the pointerup/touchend/click listeners in music.js and sfx.js.
- Speaking (`squareless-say`) lowers the music; `d.last === false` marks the end of a line that a newer one replaced.
- Pictures listed in site/art/index.js that fail to load must fall back (icon, 3D portrait or the lit stage), never a broken image.

## Shop preview (site/shop-preview.js)
- Nothing in the Shop starts a game to try something. A card (`data-item="<kind>:<id>"`) opens a sheet: each piece, the
  whole board, an intro or your avatar with the item on, 2D or 3D, any set on any board, and a bar that buys or equips it.
- It draws nothing itself: kits.js, boards.js, intros.js and board3d.js do, so new kits and boards appear by themselves.
  The avatar is drawn by shop.js `drawOutfit`.
- shop.js keeps the Coins and the buying: `offer(kind, id)` says what an item costs and what can be done with it, and `act()`
  does it, for the cards and the sheet alike.
- board3d.js `render({orbit})` is the preview's free camera; the game never passes it. The 3D view is made on first use
  and disposed when the sheet closes, so there is never more than one.
## Pieces (v4.7): figures, not pucks (Yasseen's ask)
- A piece is its own shape. Never put a filled disc, a badge or a pool of light behind it. A faint see-through ring at the
  true hitbox (`G.rad(p)`) is the only circle; it brightens when the piece can move and turns brass when selected.
- site/kits.js draws every kit in 2D: `drawKitPiece(ctx, p, x, y, r, kitId, opts)` with the same inputs as before, and new
  `opts.hit`, `opts.ready` (documented at the top of the file). Live engine pieces get the ring by themselves; shop
  pictures ({type, side}) get none. Figures stand about 1.3 r tall each way, so leave 2.7 r between rows.
- In every kit: pawn small with a round top, knight a head on an arched neck facing left, bishop a tall slit mitre, rook
  wide with battlements, queen a spread coronet, king tallest with a cross. White is light with a dark outline, Black dark
  with a bright outline, so the sides also differ in greyscale. test/kits2d.test.js checks this.
- site/pieces3d.js turns the same 2D figures into solids for the 3D board, so a new kit needs only its 2D drawing.
  board3d.js loads it by itself if the page did not. Figures face the viewer and lean back by `LEAN`; picking leans too.
- A new factory kit (content/kits) works at once with a plain look; give it a drawing in kits.js `FACTORY` for a real one.

## Story mode: the history of chess (Yasseen's ask, Dec 21)
- A 3D map of the world (site/story/map.js) with 56 stops from India about 625 to today, a panel for each stop
  (page.js) and a short film before each match (film.js) on miniature sets (sets.js) with carved figures (figures.js) and
  the chess set of its time (pieces.js). kit.js is the workshop they share, stage.js the camera's finishing pass, land.js
  the coastlines (GENERATED by tools/story-land.mjs from Natural Earth, public domain).
- Everything is made in code: no picture files except site/story/faces/ (portraits rendered from the figures). If the
  Studio makes `portraits/<id>` or `chapters/<id>`, those show instead. All of it runs on Three.js r147 and on r188.
- No WebGL: a drawn map and the comic-strip cutscenes (site/cutscene.js). Reduced motion: still shots, no camera moves.
- The road forks: a chapter opens when any chapter in its `after` list is finished, or once one of its own opponents was
  beaten. One rule, `openOf` in site/story.js, for the server and the page. Never reorder so that an old save loses its
  place (test/progress.test.js walks the old ladder).
- A match can start from its own position and settings (`match` in content/story/places.json), only with settings the
  engine already has. The house note says what the old rules had that ours does not. Never change the engine for a story.
- History: every fact needs a source in places.json and is tagged fact, legend or debated. Never put invented words in a
  real person's mouth as a quote. SOURCES.md is the list.
- A scene line may name a camera (`cam`), a gesture (`act`), a mood and a `demo` on the board; content-check knows the names.
- New lines: `node tools/voices/collect.mjs /tmp/lines.json`, then tools/voices/add.py records only the missing ones.
- To look at it without waiting for frames: `/story?hold=1`, then `SqStoryPage.draw(.5)`; `/story?flat=1` is the no-3D page.
## Puzzles, rebuilt (Dec 21)
- 57 puzzles in server/puzzle-data.js (32 from Dec 21, 25 from Dec 22), each with exactly ONE answer. That is proven by `node tools/puzzle-prove.js` (a minute; rewrites
  server/puzzle-proof.js, never edit that by hand). The top of tools/puzzle-prove.js says what "one answer" means, how it is shown and what the
  sweep could miss. Change a position, or any default rule, and it has to be proven again: the tests fail until it is.
- server/puzzle-solver.js is a second, fast copy of the DEFAULT rules, only for proving and judging. engine/engine.js stays the one source of
  the rules; test/puzzle-solver.test.js plays both side by side (SOLVER_ROUNDS=5000 SOLVER_SEED=n for a long run).
- server/puzzle-judge.js judges a try: first launch against the proof, launches in between with the solver, the last one by the engine's own
  checkmate. A wrong try comes back with the Black reply that refutes it. Goals: `mate` (in 1 to 3) and `hold` (stop Black's mate).
- New puzzles: `node tools/puzzle-search.js 2 60` prints drafts with tags for what is special about them; write the texts by hand
  (prompt, two hints, why, two or three tempting tries), add the entry, prove it. No two puzzles should share a trick.
- The page is site/puzzles.html on top of site/puzzle-board.js (drawing, aiming, playing out). Aim, then press Launch; the arrows or -/+
  move the landing spot by a hair. "Try things out" moves both sides without judging.
- Solves of the 37 older puzzles stay in puzzle_solves with their points; GET /api/puzzles counts them as `retired`.
- Known engine quirk: about once in 7,000 random mates the engine calls checkmate although a capture past another piece would save the king
  (hasContinuousLegalMove only aims along lines). The proof refuses any puzzle where that happens.
## v5 fighters: the boxing match (branch fighters)
- Three.js is r188 now (was r147). `site/vendor/three.min.js`, `GLTFLoader.js`, `SkeletonUtils.js`, `RoomEnvironment.js` are
  GENERATED by `node tools/vendor3d/build.mjs <folder with three@0.188.0 and esbuild>`; they still set `window.THREE` and
  still work from file://. Light numbers are the old ones times PI. Colours: textures and `new T.Color('#hex')` are
  converted now; board3d.js and the shirt dyes pass colours through as written (`raw`, `RAW`, `C`).
  `material.envMapIntensity` only works through `ownShine()` in avatar3d.js.
- `site/motion3d.js` (ChessTwoMotion3D): plays the recorded moves on a model: blending, planted feet, reaching fists,
  knock-backs. `site/avatars3d/motion.bin`: see tools/motion/README.md (sources, licences, the credit CMU asks for).
- `site/fight3d.js` (ChessTwoFight3D): the match as logic, no graphics. `createFight(motion)` then `event(type, data)`:
  `start`; `launch {by, eta?, power?}`; `capture {by, power 1-5, streak}`; `check {by}`; `emote {by, name, dur}`;
  `over {winner}`. `by` is 'near' (you) or 'far'. It has its own dice and its own clock (hit-stop and slow motion slow
  the fighters only).
- `site/arena3d.js` (ChessTwoArena3D): the ring, gloves, effects, camera, picture finish. `setQuality(0-3)`.
- `site/avatar3d.js`: the old calls are unchanged (`build`, `createStage`, `stage.draw`, `stage.drawBattle`, `POSES`). New:
  `loadMotion()`; `roomEnv(T, renderer, scene)` (the room's reflected light, a promise); `stage.fightEvent(type, data)`; `stage.fight`, `stage.arena`, `stage.quality`, `stage.halfRate`. `drawBattle`
  draws the ring once the moves and both models are in, and the old stage before that or if anything fails
  (`createStage(T, {ring: false})` always gives the old stage). Frames that come late make it drop shadows, sharpness and
  effects step by step, then draw every other frame.
- Sounds: `window` gets a `squareless-fight` event for each `hit`, `block`, `whiff`, `swing`, `step` and `fall`
  (`detail: {type, by, power, kind, x, y, z}`), and for `start`, `check` and `over`. See "Fight sounds" below.
- chess-two/index.html: `fightTick()` watches the pieces and tells the match; `fightGuess()` guesses what a flying piece will
  take so that the punch lands with the capture. They only read the game: never let the match change or delay a move.
- Tests: `test/fight3d.test.js`. Phones start one quality step lower.
## Fight sounds (site/fight-sfx.js)
- Plays on the `squareless-fight` events and only listens. `window.SquarelessFightOpts` on the game page says when a game is on (`live`).
  Levels are in `LEVEL`: keep every one under a capture on the board.
- All sounds (gloves, swings, steps, falls; no crowd, no bell, no squeaks, on purpose) are slices of site/sounds/fight.mp3, made in code by `node tools/music/fight-sounds.mjs` (needs ffmpeg; `--wav <dir>`
  to hear them one by one). The tool also rewrites the `SHEET` line in fight-sfx.js, never edit that by hand. No recordings, nothing to credit.
- It uses the sound context of site/sfx.js through `SquarelessSfx.audio()`, which is null while muted or before the first tap. So the
  Sound button and the phone unlock work by themselves: do not give it a context or a switch of its own.
- The file loads when the ring first moves with sound on, never before. Speaking (`squareless-say`) lowers them.
- Tests: `test/fight-sfx.test.js`.
## Offline: the installed app and playing with no connection
- `server/offline-worker.js` is the service worker (served as /sw.js), `server/offline.js` lists what it saves, `site/offline.js` is the page's part.
  The five rules at the top of the worker are what keeps players off old versions. Keep them: pages come from the site first, scripts are used
  only by their exact `?v=` hash, a saved set is whole or not used, nothing under /api or from an account is saved, and /sw.js is never cached.
- Saved pages: `/chess-two/`, `/chess`, `/puzzles` and `/offline` (`PAGES` in server/offline.js). Their scripts are found by reading the pages, so a new
  `<script src>` or a quoted file name in the game page or site.js is saved by itself. Big 3D or video scripts go in `HEAVY`: those, models, music and
  sounds are saved only after a visit has used them. Nothing to bump after a change.
- A saved page has `window.C2SAVED`, and `html.c2away` is set while the site can't be reached: hide what needs the server with it.
  `C2.api` asks `SquarelessOffline.answer` when there is no answer; anything it doesn't know gets a sentence for the player.
- Offline computer games earn nothing. Offline puzzle solves wait in localStorage and count only once the server has judged the same launches.
  The judge in /offline/judge.js is puzzle-solver.js and puzzle-judge.js as they are; never put an answer in either file.
- `node tools/offline.js off | on | status` switches it for everybody at once, without a restart. Off makes browsers delete the worker and everything saved.

## Avatar tiers and the character creator (Dec 22)
- Seven tiers by online wins, kept forever: Novice 0, Club Player 1 (Chud and Normie until Dec 22; model and picture files keep those names), Challenger 5, Master 15, Grandmaster 40, Legend 100, Immortal 250, each with
  divisions III, II, I (`STEPS`, `rankOf(wins)` in site/avatars.js). Each division opens a colour set. Never sold and never lost. It is a
  different thing from the seasonal ladder (server/ladder.js, tiers named after pieces): do not mix the names.
- server/tiers.js: `winsOf` (at most 3 counted wins a day against the same opponent, from the day migration 030 ran), the 12 titles and
  their feats, `/api/me/rank`, `/api/me/rank/seen`, `/api/titles`, `/api/users/:name/look`. The server checks every saved look again (server/shop.js).
- site/avatar-looks.js (ChessTwoLooks; avatar3d.js loads it by itself): the clothes are made on the real body. It measures the model at rest,
  builds shells, sleeves, skirts and capes on the same skeleton, and draws the cloth in shaders (`LOOKS`). So every garment fits every body and
  build and follows any motion, the ring included. Skirts give way to the legs (`KNEES`), capes fall flat on the floor. Also: stances (`IDLES`),
  face shapes, builds, skin tones, irises, beards, hair. A new garment is a branch in `dress()` plus its cloth in `LOOKS`; no model files.
- Hair files site/avatars3d/hair/*.bin and .webp come from the CC0 models: `node tools/avatars/hair.js`.
- site/avatars3d/pics holds a still of every tier, hairstyle, face, beard and build (lists, and browsers without 3D). Draw them again after a
  change to the clothes.
- site/rankup.js: the promotion screen (`SquarelessRankUp.check()`), shown once per step: 3 seconds after a ranked game, or on the next page.
- A player who never saved an avatar, or saved with "wear my newest outfit" on (`follow`), wears each new outfit as it is earned. Saves from
  before keep the hair they showed.
- Tests: test/tiers.test.js, test/avatars3d.test.js.

## Tournaments (server/tournaments.js, migration 050)
- Timed arenas: a win 2, a draw 1, a win after two in a row 4. The rules, limits and API are in the comment at the top of the file; `pointsFor`, `pairUp`
  and `scheduleFrom` are pure and tested. Public ones come from a fixed schedule; private ones from a player, by link only.
- Being there means having the game page open on `/chess-two/?arena=<id>`: it sends `{t:'arena', id}` on /ws, `live.js` calls `arena.tick()` twice a second, and
  games start with `arena` on them. In those games a first move not made in 40 s loses, unrated. The engine knows nothing about any of this.
- Entrants are accounts only, never simulated players; an empty tournament says it is empty. No entry fees, no Coins or money to win, only a medal on the profile.
- Pages: site/tournaments.js (both pages), site/tournament-play.js (waiting and result screens on the board), site/tournament-alert.js (the card when yours starts).
- `test/tournaments.test.js` plays two whole tournaments of 24 people with failing connections.

## First visit (Dec 22): site/coach.js
- Someone new (no `chess-two-games-started`, no `squareless-coach` in localStorage) learns by throwing, not reading. "Play now" goes straight
  into an easy first game. `tryBoard()`, two throws by the real engine, is on How to play.
- `/chess-two/?first=1` goes straight into an easy turn game: no start card, countdown or VS splash. `FIRST` in the game page decides who gets
  tips; `SquarelessCoach.game()` only reads the game and draws the hand. It is never on online, in story mode, or in real-time games.

## Weekly boss: one opponent against the whole site (Dec 22)
- One boss a week, Monday 05:00 UTC to Monday, `/boss`. Six take turns: Granny Thicket, Old Portcullis, Merrigold, Lady Leadlight, Madame Encore, Dame Ding. All invented here; keep it so (no real people, no characters from elsewhere).
- `site/bosses.js` is the data for server and pages: three rounds each (line-up, one of the computer's existing levels), look, voice, lines, board. A boss changes nothing else: no rules, no engine code. White always has the normal army.
- `server/boss.js` has the week, the health bar and the rewards (the rules are written at its top; tables in migration 070). Health is worked out from the rows of real finished games, never from a stored or invented number. It grows with the people who have hurt the boss (`winsFor`), about one and a half wins each, so a small site can win.
- Games: `{t:'boss'}` over /ws; `server/live.js` runs the board and plays the boss, and hands the finished record to `boss.finish`. No page can report a result. Unrated, not on the ladder, not in `games`. At most `MAX_GAMES` at once.
- Rewards: Coins and the boss's board theme (`boss:` in `site/boards.js`, price 0). Never sell one: the Shop refuses (`boss_reward`) and shows it only to owners.
- Drawing: `site/boss-art.js` (pictures, rounds 0 to 2, 3 is beaten), `site/boss3d.js` (heads in the 3D ring), `site/boss-strip.js` (the card on Play).
- To add a boss: an entry in `bosses.js`, a picture, a head, a board theme. `test/boss.test.js` checks all of it and plays whole simulated weeks with 1 to 400 people; run it after changing any number in `server/boss.js`.

## Low graphics (Dec 22, Yasseen's ask): the whole site on a weak computer, at once
- One choice for every page and every kind of game, kept in the cookie `c2_lite` on the device, not in the account. Guests have it too. The switch is part of the page the server sends (`addSwitch` in server/lite.js): a thin line at the top, or where the page has `<!--lite-switch-->` (the board's top bar). Any element with `data-lite-switch` is a switch: footer, Play, account and the board's panel have one too. `?lite=1` / `?lite=0` work on any page.
- **It changes in place, with no reload.** `site/lite-head.js` is put inside every page before its scripts: it decides, answers the switch, sets `window.C2LITE` and `html.lite`, and sends `c2lite` on window. So read `C2LITE` (or `matchMedia('(prefers-reduced-motion: reduce)').matches`) when it matters, never once into a constant, and listen for `c2lite` if you draw 3D or keep a loop going. Only turning it off on the story page reloads.
- A device that says it is weak (2 GB or less, 2 cores or fewer except Apple's, data saver, 2G) starts with it on and is told so once (`note` in site/lite.js), with the way back. Others that draw slowly or have no real WebGL get one offer. "No thanks" and "Full graphics" are remembered.
- **A new script that only draws 3D or scenery goes in `HEAVY` in server/lite.js**, and the page must work without it. Load it as `c2/later`, or with `heavyScript()` on the board or `C2Lite.get(url)` first: that is what lets a press end the download. `C2.more()` fetches what was left out. Avatars: `await C2Lite.a3()`, then `window.ChessTwoAvatar3D` is the 3D script or `site/lite-avatars.js` (still pictures, same calls).
- No single-quoted script addresses in lite-head.js: the offline list would read them.
- The board: `liteTurn()` in chess-two/index.html. Turning it on drops the 3D view, the fighters and the effects in the same moment; only what changes the board's size waits, and only while a piece is being aimed. Turning it off brings the effects at once, and the fighters and 3D at a quiet moment of a turn game or after a real-time one. Rules, clocks, sockets and input are not touched.
- `test/lite.test.js` checks pages, switch and pictures; `liteCheck` in tools/check.mjs looks in a real browser and only warns.

## Shared page pieces (Dec 22)
- One look, few effects: nothing moves or glows behind words, one typeface (Geist, see "The look" at the end), solid panels. When unsure, take away.
- `site/site.js`: `SECTIONS` is the one list behind the More menu, the phone Menu sheet and the footer. The phone bar has Play, Daily, Puzzles, Story and Menu; `tools/check.mjs` opens the Menu and checks its links.
- `site/site.css`: `.title` for a page's one h1, `.empty` for "nothing here yet", `.hs` hides a table cell on phones and `.ss` shows it only there, `.jump` for links inside a long page.
- Keep every page within 360 px. The world map is only on the home page.
- `site/story/page.js` lists chapters as `<details>`; all opponents stay in the page, and only the current chapter starts open.
- The game page's callouts use the site font. The rules in its side panel fold away.
## Study tools (Dec 22): record, review, analysis, strategy guide, training, statistics
- `site/record.js` (`SquarelessRecord`, browser and Node) is the base: notation (a cell plus two digits for tenths across and up, `e4.73`; the plain cell within .06 of its middle), positions as text (`posText`), a game rebuilt from the server's launches or from this device, the `.sgn` file, and `study()`.
- `study()` reports only what the engine can show: a checkmate in one, a capture that wins material, how near an attack line came. Never call a launch "best"; nothing here can prove that.
- `/review` (`?id=`, `?local=n`, `&m=` launch), `/analysis` (`?pos=`), `/learn` (`site/lessons.js`), `/train` (`site/train.js`), `/stats?name=` (`server/stats.js`). They share `site/review.css`. `PuzzleBoard` has `B.flip` for Black's side.
- `/train` keeps its positions on the device (`squareless-train:<name>`). A solved one returns after 1, 3, 7 and 21 days.
- `site/game-record.js` keeps the last 20 finished turn-based games played on this device (`squareless-games`). Real-time games on the server keep their launches from Dec 22 on, so they can be reviewed; older ones can't.
- `site/game-setup.js` is the options for unrated games on this device: `?clock=`, `?side=b`, `?start=`, take back. In `chess-two/index.html`, `ME` is the person's side and `CPU()` the computer's: never write 'w' for the person.
- Clocks other than the official one exist only for unrated turn-based challenges (`CLOCKS` in `server/social.js`). Rated games always use the official clock.
- Changing a lesson's position or the engine: run `test/lessons.test.js`, `test/record.test.js` and `test/study.test.js`.

## Calls on the board (site/calls.js, Dec 22): check, checkmate, promoted, streaks, how it ended
- One rule: a call sits in the half of the player it is ABOUT, as the viewer sees the board, upright, and says who. Check and checkmate: the side whose
  king it is, with "You win" or the winner's name. Promotion: the pawn's owner, though it happens at the other end. Streaks: the side that takes.
- Never write words inside `drawField()` or `FX.over()`: that canvas is turned round for Black (and lies flat in 3D). Use `call(kind, side, ...)` in the
  game page; it draws in `drawScreen()`, in 2D and 3D, with effects off too. `txt()` is only for small marks tied to a spot on the board.
- `seat()` is the side of the person looking: null with two players on one screen or when watching. Nobody's own win or loss is assumed then.
- The engine's notices (`st.msg`) go to the edge of the player they are about: `SquarelessCalls.notice()`. A new engine text about a side needs a line there.
- The same file serves /watch, /stream (site/watch-view.js) and regular chess (`call()` in site/chess-page.js, `.rc-call`).
- Tests: test/calls.test.js, and "every call is upright" in test/game-page.test.js, which reads the canvas as White and as Black.

## Challenge cards (site/challenge.js, Dec 22)
- One file draws them everywhere: site.js feeds it on every page, `chPoll()` on the game page. `C2.inGame()` and `C2.waitingFor()` let a page with a board say so.
- In a game against someone there is no Accept, only "After this game" (`later`); in a game on this device Accept asks twice. A card never covers or moves the
  board: over the side panel when it is wide, else a 56 px strip on top of the page's bar. Keep both.
- One soft low note (196 Hz) per challenge over all tabs, through the site's sound switch, and not twice a minute for one player. No other sounds here.
- server/social.js: `elo`, `expires_at`, `seen`, `later`, `busy` on a challenge; GET /api/challenges also has `answered` (yours that ended in the last minute),
  `now` and `busy`. Nothing is stored in the database. Tests: test/challenge.test.js.

## The homecoming scene (site/homecoming): the prologue of story mode
- Two high school classmates on a hill after homecoming, about two and a quarter minutes. Yasseen's own words are the script: change no line without asking.
  Quiet on purpose: long shots, silences, one soft piano. No interface but Subtitles, Sound and Skip, which hide themselves.
- `film.js` draws any second of it on a 2D canvas and knows nothing about the page, so `tools/homecoming/video.mjs` can film it without a browser. All
  times are in `LINES`, `CUT` and `blink()`; the music (`tools/homecoming/music.py`) is written to those seconds, so move them together.
- `player.js` is the overlay. The pictures lead and the two sound files follow. The Sound button silences both; music and voices also follow their own switches.
- `wantsStill()` in player.js is the one place that picks held pictures (`STILLS`) over the film: low graphics, reduced motion. A film that runs too slowly becomes still by itself.
- The story page loads it only on a press of `[data-homecoming=play]`, or at `/story#homecoming`. It never starts by itself for anyone.
- The sky (asked for by Yasseen): no drawn clouds, no lines between stars. The chessmen are only ever stars (`men.js`, 3,000 each, made by tools/homecoming/men.py),
  added straight into the pixels (`put`, `men`, `shine`). The position hangs there loose and askew from the first wide shot; it moves only after he has noticed it.
- Voices: `python3 tools/homecoming/studio_voices.py` on the Mac records them with Imagination Studio and commits; it rewrites `LINES` times, `TURN`, `VOICES` and
  `MOUTH` in film.js, so keep those on one line each in the same form. Its seconds come from tools/homecoming/lines.json.
- The smothered mate is real (Qg8+ Rxg8 Nf7#) and `test/homecoming.test.js` plays it. How the pictures were made: tools/homecoming/README.md.

## The origins film (site/origins): "Without End", a legend
- Yasseen's story, Dec 22: a king, two rival brothers, two kinds of chess, fifty years in hiding, the secret societies, the digital realm, peace. It is fiction, beside a story mode that
  tells the real history with sources, so the title card, the last card and the button all say legend. Keep that.
- Vidhan ("rule"): indigo, turban, square feet on his chessmen. Anant ("without end"): saffron, hair in a knot, round ones. The film never says who left the cell door open; it shows
  Vidhan walking away, his square pawn on the threshold, and plays his four notes. That pawn stands by the lamp for fifty years and is dug up with the board.
- `film.js` draws any second on a 2D canvas (`SHOTS`: one entry per shot, with no gaps). `player.js` is homecoming's player with other names: change both. `places.js` is written by tools/origins/grade.py.
- The two games are shown truthfully: on the squares men land on whole squares, without them they go the same ways but stop anywhere. test/origins.test.js reads the moves from tools/origins/shots.py.
- It loads only on a press of `[data-origins=play]`, or at `/story#origins`. It never starts by itself.
- Voices on the Mac: `python3 tools/origins/studio_voices.py`; it rewrites `LINES` times and `VOICES` in film.js, so keep those on one line each in the same form. The rest: tools/origins/README.md.

## Deep Fried Chess (site/deep-fried, Dec 22, Yasseen's ask): the ironic mode at /deep-fried
Squareless chess with eras, mobs, kits, grapples and cutscenes on top. Not rated, offline or on one screen only, and nothing of it reaches the other modes.
- `rules.js` is all the rules, with no DOM. It uses `engine/engine.js` and `engine/ai.js` as they are and touches pieces only through `safe()`, so a mammoth can't put a king in check. Kings can't be shot. Each king has one extra life. A game still going after 200 launches goes to the side with more material.
- Order: dinosaurs, asteroid, ice age, middle ages (the duck beside the board opens the hidden trial; so does a bishop taking a witch), present day (pundit scene, motorcade, alien invasion), heat death with every mob. Progress is launches plus a bit for time.
- `world.js` board and eras, `mobs.js`, `hands.js`, `side.js` + `moves.js` (the two fighters and their seven activities), `scenes.js`, `fry.js` (the last pass over the picture: a soft grade and a little grain), `sound.js`, `lore.js` (every line), `flat.js` (low graphics), `page.js` (page, prompts, input). `site/deep-fried/README.md` has the contract between them.
- **Keep it calm** (Yasseen, Dec 22, after seeing the first version): the storylines, mobs, weapons and dry jokes stay; meme pictures, internet slang, colour splitting, lens bulges, hard saturation, neon, big words over the board and constant noises are gone. A line over the board is only for what changes the game (`call`), the rest goes in the list beside it (`feed`). At most three sounds start within a third of a second. The announcer's voice is off until someone turns it on.
- Limits, keep them: everything drawn and synthesized here, no real people, brands, known memes or sampled sound. The motorcade is cartoon slapstick: a made-up car on a chessboard, nobody is hurt, no guns pointed at it, no real place. The pundit (Dexter Fianchetto) is invented, he is the joke, and he only ever talks about chess pieces. No blood. No more than three full-screen flashes a second, the warning on the menu stays, and Reduced effects follows the device's setting. Sound can't pass `DFSound.CEILING`.
- To look at it: `/deep-fried?era=2` starts there from the menu. In the console `DFPage.film = true` stops the clock and the speakers; then `DFPage.step(1/30)` moves it one frame, `DFPage.D` is the game, and `DFPage.log` lists the sounds with their times, which is how the video was made.
- Checks: `test/deep-fried.test.js`, and `deepFriedCheck` in `tools/check.mjs` (warns only).

## The look (v4.15, Dec 22, Yasseen's ask: smooth, modern, clear what to do)
- **Type and color**: Geist everywhere (site/fonts, OFL, inlined by server/assets.js). Neutrals are ink blue, never green-black or brown; `--brass` is the one accent. Colors, `--bar` (height of the top bar) and radii are the variables at the top of `site/site.css`; the game page repeats them, since it also runs alone.
- **One gold button (`btn primary`) per screen**, on the next thing to do. Everything else is a plain button. Labels in sentence case, no letter-spaced capitals.
- **Settings fold away**: `<details class="fold">` in the game's side panel, `.more` on /rules. What is needed during play stays out: Pause, Take back, New game.
- **The Classic pieces are pictures**: `tools/art/render/pieces.py` renders `site/art/pieces/classic.webp` (two rows, White and Black, of p n b r q k). `sprite()` in site/kits.js uses it; the drawn figures stay for Low graphics, saved copies, the shape tests and pieces3d.js. When the sheet arrives `c2-pieces` fires on window: a page with a still board draws again then.
- **Home**: `pages/hero` and `pages/hero-tall` are rendered by tools/art/render/scenes.py; `hero_film.py` makes the four-second film (`site/media/hero.mp4`), which comes after the page and never on phones, with Low graphics, less motion or a data saver. No 3D is downloaded on the home page.
- **The top bar** is built at once by `shell()` in site/site.js and the account fills in later, so nothing jumps.
## Security rules (Dec 22): what every new feature has to keep
- **Scripts:** a page runs only the site's own files and the inline scripts it was sent with. `csp()` in server/assets.js lists their hashes by itself,
  so a new inline `<script>` in a page just works. What doesn't: a script from another site (put it in site/vendor), `eval`, a `<script>` with text made at
  run time, and `onclick=`-style handlers written by a .js file (use addEventListener). A fixed handler in a page, such as `onerror="this.remove()"`, is fine.
- **Limits:** apiLimits and pageLimits (server/limits.js) count by player or address. Work that takes more than about 5 ms on the server needs its own
  limit or a kept answer (see server/stats.js), because every live game shares that thread. Anything that pops up on another player's screen needs one too.
- **Requests:** check the type of everything from a body, query or socket message. Post routes that change an account use `sameOrigin` from signin.js.
  Names in `BUILT_IN` (server/app.js) are taken out of every body.
- **Answers:** nothing under /api may be kept by anything in between. Never send `pass_hash`, a session, an identity or `is_bot`.
- **Rewards:** pay inside `tx()`, with a row that can exist only once per reward. A page can be made to say anything, so the server decides who won.
- **Files:** server/index.js writes files only the owner can read. server/backup.js makes the nightly copy.
- Don't write how to abuse something that isn't fixed yet in a commit, a comment or an issue: the repo is public.
- Tests: test/security.test.js and test/safety.test.js.
## Friends and people (server/people.js, site/social.js, Dec 22)
- `server/people.js` is the one place for who may do what to whom: blocks, mutes, reports, privacy choices, invite links, messages between friends, who is here. Anything that
  lets one player reach another asks it: `challengeProblem`, `requestProblem`, `messageProblem`, `apart` (pairing), `hushed` (chat and emotes), `showsFriends`, `playing`. Don't check blocks anywhere else.
- `site/social.js` (window.C2Social) draws every row, ⋯ menu, dialog, message window and notice about people, on every page. New pages use its `data-so` buttons; no `onclick=` in HTML written by a script (the security headers stop it).
- A block is silent. The blocked player sees "not taking challenges right now", the same words as for a privacy choice. Never tell anyone that they were blocked, muted, declined or reported.
- Someone who chose to be hidden looks exactly like someone who is away, and like a simulated player: no dot, no "last here". Simulated players get no status, no activity, no message
  box, no suggestion and no place in a table of friends. Never send `is_bot`; leave the field out for them and for hidden people alike.
- Nothing about a friend is made up or padded: "What friends did this week" is counted from games, medals and dailies that happened, and is left out when there is nothing.
- "Here" means that a page of theirs asked GET /api/challenges in the last 75 seconds. Low graphics changes only pictures and motion here.
- What players write is shown as text only (`C2.esc` or textContent), never turned into links. Limits: 500 characters, 20 messages a minute, 240 an hour, 10 reports a day, 500 friends. Messages last 180 days, 300 a pair.
- A report keeps what the reported player wrote to the reporter lately, and nothing else happens by itself. An admin reads them at /reports or with `node tools/admin.js reports`.
- One tap on Challenge sends what the player last picked on the Friends page, and until they pick, unrated turn-based. It is kept in the browser (`squareless-quick`).
- New columns or tables about people: also remove them in `delete-account` (tools/admin.js) and say so in site/privacy.html. Tests: test/people.test.js.
## Tone and Extras (Dec 22, Yasseen's ask): plain words in plain view, jokes behind one door
- Anything ironic, satirical or slangy is either rewritten, removed, or an extra. `/extras` (site/extras.html) is the only page that offers it, linked once,
  in the footer. Never mention an extra on the home, Play or Shop front pages or in the menus (test/extras.test.js). Direct links keep working.
- Three choices, kept on the device in localStorage `squareless-extras`: `rivals` (the parody characters on Play, in the Shop, and their story round), `jokes`
  (joke lines after a game, while waiting, under Shop items) and `tiers` (Chud and Normie as names). Ask with `C2.extra(k)`; the game page has its own `extra(k)`.
- A parody skin that a player already owns always shows for them. `?rival=<id>` works without the choice, and is then not remembered.
- Tier names: site/avatars.js TIERS. A label from the server goes through `ChessTwoAvatars.tierLabel()` before it is shown.
- `bits/tips.json` holds plain, true tips and shows for everyone; the other `bits` are jokes. The inside of Deep Fried Chess keeps its own tone.
- New words: say the plain thing, no slang, no shouting, no joke at the player's expense. A character may be dry or warm, never sneering.
- Simulated players never wear a parody skin, and their canned chat has no slang. The honest answer to "are you a bot?" stays exactly as it is.
## The Shop and the Battle Pass (Dec 23): site/shop.js, site/shop.css, site/battlepass.html
- shop.html is markup only. shop.js has the one list (`ITEMS`, from kits.js and perks.js), so a new kit, board, skin, gear, pack, intro or bundle shows
  up by itself: a new *kind* needs a line in `KINDS`. The tab is the part after # (`#boards`, `#yours`, `#coins`, `#item=<key>`); old addresses are in `OLD`.
- **A card never buys.** It opens the sheet, whose bar says the price, what you have and what is left, with one Buy button. After buying, the same bar offers Equip.
  Things you own can be equipped from the card. A visitor is asked to log in, never turned into a guest by pressing Buy.
- Cards are still pictures: sets, boards and intros drawn once with your own pieces and board, gear and emotes from site/art/items, skins from site/avatars3d/pics.
  Draw those again when the skins change. No animation runs unless the pointer is on an intro.
- No rarity names, scarcity, countdowns or "popular" tags: a price is a price. test/shop-page.test.js refuses them. Parody skins (`parody: true`) sit in a closed
  group at the end of Skins; search and Yours still show them. The factory's joke lines (`flavor`) are not shown.
- Every amount under Earn Coins comes from `GET /api/shop/earn`, which reads the code that pays. A new way to earn Coins goes there and in `WAYS` in shop.js, and
  its ledger reason in `reasonText` (server/shop.js), which words the Coin history. `also` on an item says when playing gives it for nothing (`FREE_WAYS`).
- `POST /api/shop/wear {perkId, on}` puts a skin or gear on the avatar and leaves everything else about it alone.
- Battle Pass: one row per tier, Free left, Premium right. It counts honestly (rewards not made yet, ones you already own) and asks once before it takes Coins.
## Speed, round three (Dec 22): online games, the top of a page, the next page
- **Online games are sent as changes.** The game page connects to `/ws?d=1` and gets the whole position once, then only what changed (`server/snapdiff.js`, `sendSnap` in server/live.js): about 1 to 2 KB a second for each player instead of 25. A new part of `snapshot()` is covered by itself. Whatever sends a position on its own (`{t:'snap'}`) goes through `send()`, which makes the next regular one whole again. Old pages and tools/bot.js connect without `?d=1` and get whole positions.
- **Our scripts are sent without comments and indents** (`server/lean.js`), so write as many comments as you like. Line numbers in errors still match the files. `test/lean.test.js` compares every script before and after with a real parser; if it names your file, write that line another way (a regular expression right after `)` or `}` is the usual reason). site/vendor is sent as it is.
- **The top of a page asks early.** server/assets.js adds, after site.js, the two main font files, `/api/session`, and the page's own first answers from the table `FIRST`. When a page's script starts asking the API for something else first, change its line there: only public GETs that every visitor's page makes, with the same address to the letter.
- **The next page is fetched while its link is pressed or pointed at** (`AHEAD`, speculation rules, pages only). So opening a page must never change anything on the server; a link that does something is a POST or lives under /api. `data-no-ahead` on a link leaves it out. If a Content-Security-Policy ever limits scripts, it needs `'inline-speculation-rules'`.
- `db.prepare` keeps every statement (server/db.js), so preparing inside a request costs nothing. Don't build SQL with values in it, and don't use `iterate()`.
- `server/tiers.js` keeps what a player's games add up to until they play another one.
- After a start, `warm()` packs every page and script tightly in the background (about 7 s of one core).
- **Nothing on a page moves while it loads.** The phone's top bar has its place before site.js draws it, the footer shows only once the page has filled in (`footer()` in site.js), and what stands under or beside a list stays hidden until the list is there (shop.css, ladder, watch, the avatar page). Something new that comes in late needs its room kept the same way.
- **The fade between pages** (`@view-transition`): every page that people go to from the site has the rule, since going to one without it logs an error. `FADE` in server/assets.js, sent with every page, keeps a fade that is cut short out of the error log; low graphics and "less motion" go without it.
- Never put a Three.js texture or material through `JSON.stringify`, not even with a replacer: its `toJSON` runs first and turns the picture into text (over a second on the Story map).
- A view that draws in 3D calls `renderer.compileAsync` before its first picture (`warm` in site/board3d.js), so the page doesn't stop while the shaders are built.

## The players, redrawn (round 4.15, Dec 22): site/avatar3d.js, avatar-looks.js, arena3d.js, fight3d.js
Where this differs from older notes above, this holds.
- **Six body files do everything.** Outfit skins (paleo, labcoat, astro, knight, racer) and tier 0 are now clothes made on `normie_m/f/nb` (`SKIN` and `outfit()` in avatar-looks.js), so they follow the player's own body, face and hair. `chud_*` is only for the ragged set (`COLORS[0][1]`, "Gutter", earned with the first win). The parody characters keep their own files. `skin_*.glb` and `avatars3d/hair/*` are no longer asked for by any page; they are kept only because the tools and one test name them.
- **Hair** is grown in code, lock by lock, on the measured skull (`STYLES`, `hair()`, `locks()`). A style is: how many locks, how long, which way combed, how far it lifts, how much it hangs. `hairline()` in JS and the scalp paint in the skin's GLSL are the same formula: change both.
- **Gear** (`gearKit`, `addGear`, `petMesh` in avatar3d.js) is built from lathes, tubes, soft slabs and lofts, then `K.join` makes one mesh per material. `av.grip` closes the left hand round a thing and `av.carry` holds that forearm up. Draw for a head .175 across with the eyes at .1.
- **Proportions**: `PROPORTION` moves the shoulders in and makes head and hands a little larger; the poses' arm numbers assume it. To re-pose an arm, solve for where the hand should be; don't guess the angles.
- **Walking** is drawn from the curves of a measured stride (`case 'walk'`), with the hips riding on the standing foot. The other recorded moves are unchanged.
- **Light**: one key light with a soft shadow map (1024, 512 on phones), a rim light and little sky; `catcher` takes the floor shadow. `shadowed(av, on)` sets who throws one.
- **The ring is calm on purpose**: grey floor, dim hall, a small soft flash on a hit, little shake, no stars or comic bursts. Only power 5 lifts anyone off the floor (`FINISH`). `GUARD` (how far apart they stand) follows the arms' reach; test/fight3d.test.js measures it.
- **What nobody sees isn't drawn**: closed clothes (`shell()`, `tube()`) and skin show only their outside, with a narrow lining at open edges (`frontOnly`, `lining`); hands fully inside gloves are left out (`handsLast`); small rigid parts of one plain material are one mesh (`onePart`). A garment that is open at the front stays double-sided. Hair that hangs is double-sided, the rest isn't.
- **Beside the board** a player is built with `{ light: true }`: fewer, wider locks of hair. Use it wherever players are small, never where they are looked at closely.
- **First picture**: `prepare()` in avatar3d.js builds the shaders and sends the pictures in small pieces, then draws once unseen; until then the canvas keeps its last picture or shows the player's still. The ring does the same for its first picture, for a new player and at every drop in quality (`govern`). A tool or a clip that draws and reads at once must ask for `createStage(T, { now: true })`.
- **Pictures**: `node tools/avatars/stills/pics.cjs site /tmp/pics` then `python3 tools/avatars/stills/pics.py /tmp/pics site/avatars3d/pics` draws every still with the site's own code (needs puppeteer-core and a Chromium in `$CHROMIUM`). Draw them again after any change to a look. `one.cjs` draws any list of players close up, `ring.cjs` the ring, `cost.cjs` prints triangles, draws, build time and download sizes.
- No piercings and no earrings, on anyone. Low graphics loads none of this and shows the stills.

## Duet B's graphics and pages, joined in v4.16 (Dec 24)
Where this differs from the notes above, this holds. The 4.15 rules for the players and the ring still stand.
- **Eyes and skin** (avatar3d.js): `eyeRig()` blinks and moves the eyes in the vertex shader after skinning (no eye bones); `eyeTick()` runs from `face()` and `fightFace()`. `DETAIL` and `SQNOISE` add pores, an uneven shine, wet eyes and hair strands in the shaders, faded with distance. Program keys are `sq2-*`.
- **Devices**: `WEAK` (4 GB or less, 4 cores or fewer, or data saver) picks the light models in `avatars3d/m/` and starts the ring at quality 2. Other phones get the full models and start at 3; `govern()` still steps down a slow one.
- **The ring floor** (arena3d.js) is cloth: the 4.15 grey and stone squares printed inside the ropes, a dark border, a bump map from quality 2 up. Contact spots under feet, hips and a fallen head replace the single blob. A faint fog and the far stands give depth; the hall's lamps stay as dim as 4.15 made them. `toBuild()` builds the floor's bump and the spots too.
- **Checkcaru** always wears an aloha shirt: his sweater is measured, hidden and replaced at runtime (`alohaShirt`, `alohaPrint` in avatar-looks.js). His stills were shifted to the 4.15 framing by hand; draw them again with tools/avatars/stills when a Chromium is at hand.
- **New pages**: /trophies (server/trophies.js, migration 100; titles still come from server/tiers.js) and /board-designer (server/board-designs.js, migration 119; the Shop's Boards shelf links to it from shop.js). The profile page puts the trophy shelf at the top of its right column.
- **Films**: the origins film and the story scenes come from duet-b/history-scenes (site/origins, site/story); the homecoming prologue and the sounds were already in 4.15.

## The films play from video (v4.17, Dec 24, Yasseen's ask: smooth, high frame rate, loaded first, the game a cut)
- **One framework for both films**: `site/film-video.js` (`SqFilmVideo`) picks the cut, loads the whole video before the film starts (the player shows the share loaded) and sizes the game. `site/origins/player.js` and `site/homecoming/player.js` use it the same way; Story mode and the Films page load it before either film.
- **Three cuts of each film**, made ahead of time from its own film.js by `tools/films/video.mjs`, 60 pictures a second, H.264, no sound, no words, no grain: `film-wide.mp4` (1920 by 1080, big screens), `film-small.mp4` (1280 by 720: phones on their side, weak devices, data saver) and `film-tall.mp4` (720 by 1280: phones held upright).
- The video is the clock; the words and the two sound files are laid over it. The games are a cut to the live canvas and back: the origins court and the homecoming sky game pause the video. After a homecoming game with moves, the sky that holds your position is live until `LIVE_END` (91.4 s), then the video goes on. The game is drawn at most 60 times a second, and `gameFit` lowers its pixels when a picture takes longer than 13 ms.
- A browser without H.264, a video that fails, a load with nothing new for 20 seconds, or one that stalls 6 seconds while playing get the live canvas from the same second, drawn on a steady grid of 30 a second. No grain over the video: that layer cost more than the video.
- **The Films section**: `/films` (site/films.html, films.js, films.css, posters in site/films/) shows both films as the centre of their own cards, and the menu has a Films group. Story mode keeps its two buttons on the map.
- **After any change to a film** (film.js, places.js, men.js or its art), make its three videos again: `npm i --prefix /tmp/fv @napi-rs/canvas`, then for each cut `node tools/films/video.mjs /tmp/fv <film> site/<film>/film-wide.mp4 1920 1080 60 26 4M` (small: `1280 720 60 27 2M`, tall: `720 1280 60 27 2M`); ffmpeg is needed. It writes `film-video.json`; test/films-video.test.js fails while a video is older than its film.

## Private zoo (zoo/, server/zoo.js)
- A side game only the admin and the accounts in zoo_access can see; everyone else gets the site's own 404. Nothing public may mention it, and test/zoo.test.js checks that it stays invisible.
- No animal ever dies or fades (the owner, Dec 28): however long nobody looks in, they get hungry, muddy and sad, and one good meal and one game put it right. Hunger and sadness never touch health, health is never below 60 (`HALE` in zoo/sim.js; `upgrade` lifts older saves), a cold takes it to 70 at most, and a long absence brings no more colds than one day does. No word anywhere may say or hint that an animal can be lost, or blame the player for being away. Whoever an older version had let go (s.memorial) comes home by itself the first time this code moves the zoo on (`comeHome` in zoo/sim.js, the owner, Dec 29): name, looks and age, a new nature, only into free places; the list is emptied as they come and nothing adds to it. test/zoo-safe.test.js and test/zoo-home.test.js hold all of this.
- Calm screens (the owner, Dec 29: tapping an animal was "visually overstimulating"). An animal's sheet is zoo/card.js as a whole: picture, name, how it feels, ONE button for what helps most now (`ZooCard.main`), and four tabs that never move (Care, Games, Talk, About). No file adds to it by itself: a new thing for animals gets a place in Care or About. In the yard every button that is not in the dock lies in the drawer Things to do (zoo/side.js; a `body > button.home-only` joins it by itself). Pink is for the one thing to press; prices, tabs and lists are plain (zoo/calm.css, loaded last). A long list nobody needs at first goes into `<details class="quiet">`.
- Rules in zoo/sim.js (pure, seeded, every action through `act`, old saves brought up to date by `upgrade`), art in code (zoo/sprites.js, keeper.js; the keeper's painted portrait in keeper-face.js), sine-only music (zoo/music*.js), painted portraits by look (zoo/portraits.js, tools/zoo/).
- Story chapters 7 to 12: rules in the marked block STORY, PART TWO in zoo/sim.js; people, letter drawings, cutscenes and panels in zoo/story-*.js. A step may never get stuck: test/zoo-story.test.js plays them all.
- Places (zoo/places.js, pure, shared by server and page): areas and the chapter that opens each, the maps in letters, outdoor things and where they fit, season, weather and holidays from a time that is always an input. The yard in sprites.js and its map in places.js must agree (a test compares them). Drawings in places-things.js and places-art.js, films in places-scenes.js, the page's side in places-page.js. An animal's `where` is yard, house or an area; use PL.indoors(where) for "under our roof". Every place, season and holiday tune goes through placeTune in game.js.
- Two zoos together: gifts, visits and photos are the marked block `together` in zoo/sim.js, the routes in server/zoo.js and zoo/gifts.js, visit.js, photo.js; tables in migration 085. The admin is joined to each account let in, and those accounts must never learn of each other. Every new field of a save or an animal needs a line in SAVE_FIELDS or PET_FIELDS (a visitor sees it, a photo keeps it, or it is private): test/zoo-together.test.js fails without one. Photos are drawn by `still` in zoo/game.js through the game's own `draw`, so draw from `S`, on `g`, and keep hints for the player out while `shot` is set.
- Title, settings, need pictures, home screen: zoo/title.js, settings.js (.css), needs.js, home.js (server only: icons drawn in code, sent inside the page and the manifest, never at an address of their own). Anything that moves for show asks ZooSettings.calm(), never the browser; text on a canvas is multiplied by ZooSettings.big(); a need is always drawn by ZooNeeds. /zoo#play skips the title, for scripts.
- The first day (zoo/first.js, first-how.js, first.css; block FIRST DAY in zoo/sim.js; test/zoo-first.test.js): a new player starts with no animals, meets the five one at a time from a basket (each is made at that moment), and gets the buttons one by one. s.first = {on, met, seen}; on is false for every older zoo, which has everything. A button that a new player should not have yet: hide it in first.css behind body.fd:not(.fd-<name>) and hand it over in a lesson's `gives`. A new minigame needs its picture and lines in GAMES in first-how.js.
- One zoo per account: newState(at, name, {first: true}) in server/zoo.js. The page says who it belongs to with x-zoo-who (409 when somebody else is signed in now), and what a browser remembers is kept under the account's id. /zoo#try is the admin's practice zoo (x-zoo-try), in memory only.
- Hearts are spent through zoo/things.js (lists and rules: the keeper's wardrobe, animal accessories in genes.wear, the pantry, the vet's illnesses; actions start with things-), drawn in zoo/things-art.js, shown by zoo/things-ui.js. Nothing there may make hunger or illness faster than sim.js has it.
- Drawing cost (zoo/layers.js): what stands still (P.base, the room) goes into ZooLayers.still under a key that names all it depends on, only what moves is drawn each frame (P.draw). Night is mixed into the paint by ZooLayers.night(g, dark), never a sheet over the screen, so a picture drawn through it may not change after it is made: make a new one. Lights are drawn after. Every loop stops while the page is hidden, and only one film loop may run.
- The page is sent as zoo/index.html with its scripts and styles replaced by /zoo/all.js and /zoo/all.css, joined by the server in that file's order. index.html stays the one list. The player's own browser may keep these two but asks the server before each use (`ASK` in server/zoo.js: 304 to who is let in, the usual 404 to anybody else); everything else of the zoo is still `no-store`. They are squeezed on another thread, because the chess games run on this one.
- **Quick on a phone (test/zoo-speed.test.js, tools/zoo/check-speed.mjs):** one new picture of an animal takes 5 to 10 ms on a computer and several times that on a phone, and each animal needs dozens. So where animals live ask `ZooHD.soon(genes, stage, opts, the one it had)`: it gives what there is (null when nothing yet: draw nothing) and `ZooHD.work()`, once a frame, makes one that was asked for, resting three times as long as one takes. `ZooHD.canvas` makes it on the spot: only for one large picture. In a panel use `ZooHD.pic`, or `ZooHD.later(ready, f)` for your own: a full page is filled in slices. A face, a blink and a mood reuse the body (`faceless` in hd.js): anything new that shapes a body before H.face must be in its key `same`. New shapes in hd-parts.js should set `path.box`, how far they reach, or the whole paper is read for them. An option of ZooHD.canvas that changes no dot must not be in keyOf. Pictures of a place that can be made ahead go into ZooPlacesArt.jobs or ZooBuild.jobs (ZooLayers.idle makes them while she stands still).
- Saves made by older versions are kept in test/fixtures/zoo-old-saves.json; test/zoo-whole.test.js plays them on, robot and all. Add one when the save changes shape.
- ZooArt.keeper() gives a picture larger than its old 16 x 24, so hats fit: draw it with ZooKeeper.put, never drawImage. On a phone the buttons at the left keep one row each; check 320 wide, sideways and the largest text.
- An update may never cost a player anything: ids of animals, food, decor, clothes and places are only ever added, a field never changes its meaning, new fields get defaults in `upgrade`. server/zoo.js copies each save to zoo_kept (migration 086) before new code touches it, and answers 503 for a save it cannot read instead of replacing it. test/zoo-progress.test.js plays an update on every save in test/fixtures/zoo-old-saves.json: add saves there for each version, never remove one.
- Recorded voices (sounds a person made for the animals) are private: they lie in data/zoo-voices/ on the machine the site runs on, never in the repository, and go out behind the zoo's gate (server/zoo.js, zoo/voices.js, test/zoo-own-voices.test.js). A kind without them keeps its made voice.
- The zoo's look is fine pixel art on ONE grid, two pixels to a unit (zoo/crisp.js, read its head first). draw() in game.js paints a small picture of the screen, `low`, and lays it down enlarged a whole number of times, so cam.s is always even, and text or anything smooth must not be drawn in there. New art: shapes in units inside ZooCrisp.kept or .stamp (they are turned into clean pixels); what moves is a few kept frames, never a shape drawn live, turned or stretched. The brushes are ZooWorldArt.kit.
- The world (zoo/world-*.js): ground and seasons in world-art.js, the areas and weather in world-places.js, outdoor things in world-things.js, the keeper in world-keeper.js, what lives there and answers a tap in world-life.js. They take the place of the older drawings in places-art.js, things and keeper.js under the same names. The map does not know the 72 units of country above it and the 92 below (the railway). The well and the day's three finds are decided in zoo/world.js (s.world), 14 hearts a day at most.
- **The zoo is set in Algeria (zoo/alg-*.js, music-algeria.js; the owner, Dec 29: "mostly Algerian not as much Islamic"; test/zoo-algeria.test.js, tools/zoo/check-algeria.mjs):** alg-art.js holds the palette and the patterns (window.ZooAlg), alg-places.js the country round the areas, alg-house.js the shelf `dar`, alg-out.js outdoor things and the holidays' decorations. Lived in, not a theme: nothing explains itself. No writing in a drawing, no scripture, call to prayer or name of God anywhere, no prayer as a game, no genies and no camels. Holidays by the moon come from a table in places.js (`moonDay`, a day off at most); `PL.mood(at)` is 'ramadan', 'eid', 'adha' or '': evenings to look at, with no step and no prize. New tunes use mandole, gasba and imzad (tones.js) and stay below 1 kHz for the most part.
- **iPhone and iPad (zoo/phone.js, phone.css; test/zoo-phone.test.js):** made for iOS 15.4 and newer. All scripts go out as one file, so a single thing an older Safari can not read (a look behind in a pattern, before 16.4) keeps the whole zoo shut: the test looks for these. A canvas that is played on calls `ZooPhone.hold(cv)` (no magnifier, no swipe back). Under larger text (CSS zoom) measure with `ZooPhone.box(el)`, never getBoundingClientRect, when it is compared with a finger or the screen; a full-screen canvas belongs on the list of things settings.css does not zoom. More than half a screen in height is never vh alone (dvh beside it), and what scrolls needs its touch-action. Sound that stays away after a call comes back by `M.wake` in music.js, with each tap. After four hours asleep an idle page loads itself afresh.
- Every new zoo file needs its line in FILES in server/zoo.js and in zoo/index.html. The title says Hanan's Zoo (the owner, Dec 24: the first name may be in the code) unless zoo_access.keeper_name holds another name. Keep anything else personal out of the repo.
- Sound: every note, effect and beep is stacked sine tones worked out as numbers by zoo/tones.js (pure; the tests measure what the page plays). Tunes are notes in zoo/*music*.js, read by zoo/music.js, which says how to write one; effects are zoo/sounds.js, played with ZooMusic.sfx(name). The rule: sines only, no hiss, nothing strong above 1 kHz, all tunes about equally loud. After changing a tune or an instrument run `node tools/zoo/hear.mjs level` (writes LEVEL in music.js), then look at the table from `node tools/zoo/hear.mjs` and `... sfx`; test/zoo-music.test.js and test/zoo-sound.test.js hold the limits, and no two tunes may share seven notes in a row.
- Talking beeps: zoo/chatter.js. Words that type themselves get small notes, each character with a voice in CAST (a new one needs a line there and its name in NAMES; anybody else gets a steady voice made from the name, an animal one from its kind). Films do it by themselves (scenes.js); for words on the page use ZooChat.say(el, text, who), for words drawn in a game ZooChat.mutter(who, text). They obey mute, the Sounds slider, their own switch and the calm setting.
- The animals' voices are zoo/voices.js: each kind is one line of syllables in SOUND (note, mouth shape, growl, bleat), rendered to numbers in the browser by the same pure function the tests measure. A new kind needs a line there. Ask for one with ZooVoice.play(animal, 'hello' | 'happy' | 'need'); they have their own slider and go in through ZooMusic.voices().
- The house (zoo/build*.js, build.css; test/zoo-build.test.js): rules in build-rules.js (window.ZooRooms, Z.HB: rooms, doors, what fits where, paint, the outside, undo), called by `act` for place, shift, stow, wall, floor and every home-* action. s.decor stays the one list of things; a thing not in the first room has r (room), and may have f (turns), c (colour), pic, off. s.home has the rooms on one map of tiles, the first at 0,0, 12 x 9 as it always was. Everything about places indoors goes through ZooBuild (things, walk, dims, exit), never Z.ROOM.
- Indoor art and the house outside are drawn as sketches in build-art.js and build-out.js and set on the animals' grid by ZooBuildArt.pixels (2 dots to a unit, flat colours, one-dot outline); the camera indoors only takes even sizes, so every dot is whole. A new piece: one line in DECOR (build-rules.js) and one drawing in D, FLAT or WALL_ (build-art.js).
- The animals' minds: zoo/talk.js (pure, loaded by sim.js) decides how one feels (from its real state), what it remembers (animal.mem, a fixed set of small drawers; only what happened, or what the keeper told it) and what it says (zoo/talk-words.js). server/zoo-brain.js may have a small model on the same machine (data/zoo-brain.json, made by tools/zoo/brain.sh, loopback only) find other words for that line; `check` there decides what may be shown, and the written line is used for everything else. A model never decides or changes anything. What a keeper types that shows trouble (RX in talk.js) gets a line from FIXED and never reaches a model, a log or the save. New inputs to try go into test/fixtures/zoo-talk-inputs.json. The page's side is zoo/talk-ui.js: ZooTalk.button(pet), .feeling(pet), .open(id).
- The owner's wish (Dec 26): the animals always tell the keeper that she is doing a great job at life and with her goals, and sometimes to take a break and smell the roses. CHEER and ROSES in talk-words.js, `cheer` and `rest` in talk.js: each chat opens with one, at least every second answer has one, none comes again soon; on a heavy day only the gentle ones. A goal is only ever one she told that animal. The quiet moment itself is zoo/talk-roses.js.
- Talking out loud: zoo/talk-ear.js records (a small wave file, made in the page, so no sound format matters) and server/zoo-ears.js has it heard by whisper.cpp on the same machine (data/zoo-ears.json, made by tools/zoo/brain.sh). The words then go the way typed ones go. No recording or words are ever written down or logged. /zoo alone has microphone=(self) in its Permissions-Policy.
- How the animals live is in zoo/living.js (rules: friends, naps, daily wishes, favourite surroundings, the grown-up looks; loaded by sim.js) and zoo/living-view.js (what they do on the page, and the night). Nothing in it may make neglect harsher: test/zoo-living.test.js compares every need, hour by hour, with it switched off.
- **Animals up close (zoo/hd*.js, zoo/album.js, round 4.22):** pixel art on a true grid, about 64 dots in the zoo and 112 on an animal's page, made in code from the genes. hd.js says where shapes go, hd-pixel.js turns them into whole flat dots with a one-dot outline, hd-parts.js holds ears, noses and faces (faces are set dot by dot), hd-wear.js the clothes, hd-live.js the living picture. Draw an animal with `ZooArt.look` and `ZooArt.put` (or `ZooHD.pic`, `ZooHD.portrait` in a panel), never smoothed, turned or stretched; never paint on a kept canvas. A new ear, snout, tail, mark, extra or thing to wear needs its case there: test/zoo-hd.test.js says so. ZooAlbum is the animals menu, each animal's page and the book of kinds.
- **Feelings (zoo/feel.js, feel-view.js, hd-face.js):** `Z.feels.of(state, animal, at)` says what an animal feels and why, from real things (needs, a cuddle, a friend, the sky); it is pure, and changes no save. On the page `ZooFeel.of(pet)` adds passing feelings, which any part may set with `ZooFeel.set(pet, mood, seconds, why)`. Every mood in feel.js needs a face in hd-parts.js or hd-face.js, a talk id with lines in talk-words.js, and the other way round. In a film or a game pass the mood as the sixth argument of `ZooArt.look`, or `mood` to `api.animal`; never draw a face by hand. The reasons never blame the keeper. test/zoo-feel.test.js, tools/zoo/check-feel.mjs.
- Word games (4.22; server/zoo-words.js, server/zoo-words/, zoo/words*.js): the server makes and checks every puzzle and `hide` strips answers from each reply, so nothing on the page can be read out. All puzzles share thirty hearts a day through `puzPay` in zoo/sim.js. Another puzzle joins the Puzzles shelf with ZooPuzzles.add and plays on ZooPuzzles.stage. Lists, their source and their rules are in server/zoo-words/README.md; a board of baskets must keep exactly one answer (test/zoo-words.test.js counts it a second way). Pictures are set dot by dot in words-art.js. zooWordsCheck in tools/check.mjs plays all six in Chrome.
- **Little puzzles (4.22; zoo/puz-*.js, test/zoo-puz.test.js):** six kinds, endless, easy, normal and hard, and one of the day. puz-make.js is pure and shared: the server makes each puzzle from a seed and checks the answer (`act`: puz-new, puz-keep, puz-done; s.puzzles; hearts from the same thirty a day). A puzzle that calls for one answer must have exactly one, counted by code, and be solvable by reasoning at its level; the test counts a second way. Boards are puz-<kind>.js on ZooPuzUI (canvas, undo, hint, keeping, how-to-play); a new kind needs its maker, checker, demo and lines there. puz-yarns.js is a list made by `node tools/zoo/make-yarns.js` (minutes long), because those boards are too slow to prove while she waits. Hidden pictures are shape lists in puz-pics.js. Colour never carries meaning alone.
- **The six animal games (zoo/mini*.js), made anew for 4.23, for an adult:** bath = bubbles that merge in a tub (circles worked out in mini-bath.js), dinner = a restaurant with a stove, three sittings and helpers to pick, fetch = golf with an animal that catches, medicine = a clinic to reason through, lullaby = a rhythm game on any tune in ZooMusic.PIECES, hide = sneaking past seekers. Ids, rewards and care are the old ones (sim.js, block minigames). Each has 99 levels, one to three stars and a best score (s.play, `playOf`; the page's word, so hearts never look at it). A round can be lost: it costs nothing, pays the same hearts, and the next try is kinder (api.ease); the Easy-going switch (s.play.gentle) takes losing away. `plan(level)` at the top of each file is the whole difficulty. Anything that has to be possible is tried out by the game itself: fetch solves each hole to set par, hide walks each garden in secret, the clinic works out each patient; keep it so. aid() is a player for each game (a third value true: keep the finger down); test/zoo-mini-play.test.js plays them at every size and tools/zoo/check-puzzles.mjs in Chrome. A new sound: name it in NEAR in mini.js with the old sound that stands in until ZooMusic.knows it. Small pictures are shape lists in mini-art.js, put down with `kit.put`, or `kit.artAt(name, dots)` at another size.
- **The listening room (zoo/mind*.js, mind.css; test/zoo-mind.test.js):** Dr. Hanan talks to visitors with troubles of the mind and names them after the DSM-5-TR. mind-dsm.js (`Mind.D`) has the conditions in our own words: slots (what may be pinned), rules (how many of which), look-alikes, first steps in care, and the sources; mind.js (pure, `Z.Mind`, loaded by sim.js through mind-all.js) has the 45 questions, trust, the mental state, the board, the marks and `act` (type `mind`, saved in `s.mind`); mind-cases*.js the patients; mind-night.js the ten letters; mind-ui.js the screens, one page (#mind) over the zoo and over the office. The server replays the list of moves and gives the marks, so a move that `move` refuses spoils a visit. `Mind.wrong(case)` says what a case lacks, and the tests want it empty: the board of the right name can be filled from the key questions, no other board can, two sources at least. RULES for new cases: check every sign, count and length of time against two good sources and let somebody else read it again; our own words, never the manual's; no doses; no method, scene or note of suicide or self-harm; no weights or calories; the joke is never the illness; patients are visitors, and the zoo's own animals only play a part. mind-deep.js holds what the written patients say when she stays with an answer, the hints, life tokens and safety steps; mind-people*.js the words and mind-make.js the maker of new patients (id g{level}n{number}: the same number gives the same person for ever, so never reorder a list there without a new letter in the id once people have played); mind-back.js the two later visits. A visit saves the version of its rules (`open.v`): change what a move does only behind a new version. After a change run the test: it plays 700 made patients and every return visit. What is said here never goes into the animals' Talk, whose caring reply stays its own. Tests come from the office's list (doc.js).
- **test/zoo-page.test.js runs the zoo's whole page** (every script of index.html, frame by frame, on a pretend browser): each place by day and by night, animals in every mood, every card, the main panels. Run it after any change to what the page draws, and add new places and panels to its lists.
- **The monkey's side story (zoo/monkey*.js, monkey.css; test/zoo-monkey.test.js, zoo-monkey-play.test.js, zoo-monkey-wins.test.js, zoo-monkey-drift.test.js; node gives each test file 3 minutes, so keep each file well under that):** a path to find, never one to walk. monkey.js (pure, `Z.Tale`, loaded by sim.js) has the phases (quiet, clue, pace, debt, why, help, test, done), the money (made-up Ethereum, whole hundredths of one, 300 is the debt: no price, wallet or chain anywhere, and the crystal coin is our own drawing; it only counts toward the debt; hearts are given at four fixed moments and only spent when she says so) and the `monkey` action; a finished game's stars are taken at its word, since they move this story and nothing else. s.monkey is the save. `rise`, sent once by the page after the first day, makes the monkey furthest along a grown-up (or brings one with a suitcase), so the story starts at once; ages in chapters and goals go by `Tale.ageOf`. After one star a game can be played after dark: harder, a little more pay. The way to the end is short on purpose (the owner, Dec 28): a round counts however badly it goes (no stars only pays less), about three rounds pay the debt, two sessions and any two of the three thrills are enough, and every game the story waits for has a Skip for every player (`pass`, `Tale.passable`; s.monkey.skips), which leaves out no scene. Never put a gate back that needs stars; test/zoo-monkey.test.js walks a player who fails everything to the end. monkey-view.js: what the zoo page shows (bolting, pacing, the keeper's thoughts, the panels). monkey-art.js and monkey-films.js: brushes that only make whole dots, the cast (Gus the loan narwhal, Tiny, The Duchess, Fingers, Nana Spikes, Dr. Slowe the turtle) and the films for scenes.js; the gang's guns are cartoon props that threaten and never hit anybody. monkey-stage.js runs the nine games in monkey-games.js, monkey-thrills.js and monkey-trip.js: each has `aid()`, which says what a finger should do now; the tests win every game with it, so keep it true. monkey-talk.js: the heart-to-hearts, where a lecture gets a joke and nothing can fail. The odd door (LSD) is a cartoon with the therapist beside them: no amounts, nothing real to copy, never needed for the good ending. Why it gambles has one answer, and nothing in the story may give another: when it was small it was taken from the trees and from its mother to a lab run by people (Ruth, Ines and Weir, all made up: tired, ordinary, never cruel for show), where a square gave a monkey smoothie every time, then only sometimes, then with lights and wheels; its mother used to tap it twice before each jump, and the second before a card turns over is the only thing that still feels like that jump. So it taps the card twice. The two taps come back all through the films, are always seen and heard together, and nobody in the game ever explains them. The lamp post comes after that. The film 'origin' tells it (after the last session with Dr. Slowe, or `nine` for the asking, also in zoos that were done before); the bottom of the trip gets there too, and pictures for both are in monkey-origin.js. Sad but gentle: no hurt is shown. The leaf that came in with it is the one thing it kept. monkey-people.js draws the people, monkey-paint.js the painted places (wide brushes, soft light, rain, breath). In monkey-films.js a shot may be `quiet` (words on a dark strip, no box), `auto` seconds long with no words at all, and says in `heard` what can be heard; cues.js puts each sound on the second it is seen, so move both when a shot changes. TELLING in monkey.js is the version of the story: s.monkey.tale and .told say which one she saw, and someone who saw an older one is offered the new one once, with nothing of hers changed. The trip is about the gambling: a machine that is nearly fair, a debt that grows when it is fed, a dealer who is the monkey, and under the card table the lab; pictures carry it and the words stay few. Tone of the whole story: quiet and dry, everybody taking it seriously, more left out than said; no marks over heads, no explained jokes, no line that says what a scene means, no crypto slang, no speeches. Each line in monkey-films.js says beside it what everybody feels ('hero:guilty gus:smug', names from ZooHDParts.MOODS). monkey-trip.js has its pictures, its game (drift: the machine, the card, the gold doors, the table, and a seat where nothing can be won; it comes before New Paths the first time) and the afterglow: for twelve minutes `ZooMonkey.odd` lays colours and talking flowers over the finished zoo picture, looks only, and her card for the monkey can end it. Colours turn slowly and nothing may flash; `X.lite` leaves out the costly parts when frames come late. Admin, in the menu: Monkey story: no waiting; in the practice zoo it makes a monkey if there is none.
- **Dr. Hanan's office (zoo/doc*.js, doc.css; test/zoo-doctor.test.js, tools/zoo/check-doctor.mjs):** when an animal is sick the keeper, a doctor here, can find out what it has; walk-in patients come any time. doc.js is the engine (pure, `Z.Doc`, on the server by doc-all.js): the banks of questions, looks and tests (the same in every case, so the list gives nothing away; what a case leaves out shows the healthy answer), a visit as a list of moves (`start`, `move`, `replay`), the marks (`grade`), and s.doc (action `doc`: start, keep, end, all, drill). The page plays by itself and sends the moves; the server replays them, grades, pays (four visits a day) and cures. **The medicine is real human medicine and she learns from it:** a case (doc-cases-*.js) needs two reputable sources in `src` that somebody read, a second reader in `checked`, no drug dose, and `D.wrong(case)` empty; when a guideline changes, change the case. **The patient lives while she works:** every move costs minutes (`pass`), an untreated illness with `late` runs from `w` 0 to 1 (a warning, then worse), the acts in `tx` change numbers and words, tests come back when they are due; after the diagnosis come the plan (a poor one shows what it does, one second thought) and the follow-up. `vary` and `mix` make many patients of one illness, and `D.wrong` and the tests check each pair; `lean` and `prior` say what a finding did to each candidate (`odds`); `near` is half of the truth and costs no try, `also` is right too; `quick` makes a test fast once the right people are called. The right answer to a question must not be the longest one. The page loads only doc-index.js (after a change in a case: `node tools/zoo/doc-index.js`, a test asks for it) and fetches a whole case from `/zoo/case/<id>` when somebody walks in; doc-facts.js says what each test is good for. doc-names.js holds one name per diagnosis. doc-pics.js lists what pictures and sounds show, doc-art.js draws them (ECG, X-ray, CT, smear, skin), doc-sound.js makes heart and lung sounds from sines; screens never name one before she has. Another kind of case joins with D.kind and ZooDocUI.tab and goes into doc-all.js, FILES and index.html (or stays on the server like the doc-cases files). The quick way (medicine, the vet corner) stays, and no answer ever harms an animal.
- **From day to day (zoo/days.js, days-words.js, days-ui.js, days.css, way.js; test/zoo-days.test.js, tools/zoo/check-days.mjs):** what makes her want to look in tomorrow (the owner, Dec 29: as fun as Animal Crossing). Three animals a day, and one more later in the day, have something of their own: a tell, a talk between two, an errand, a part of a story, a step of friendship (`W.CLOSER`, at `STEPS`), a party. A mark over its head says so, and the first tap lets it speak before its sheet opens. Three promises, all tested: nothing is missed by staying away, nothing costs her what she can not get again, and every meeting can be finished in the zoo as it is. days.js is pure (`Z.days`, actions days-*, saved in `s.days` and in fond, near, saying, calls and fd on an animal). days-words.js holds only words; an id there is never used again for something else. The daily gift counts gifts and never a streak that can break. Grown-ups need half as much (`GROWN_NEEDS`), and days-round washes or plays with everybody at once. In the yard: the soft patch (a treasure planted turns into something by the next day), Wren's barrow (Wednesday, Saturday), Olive (Sunday), the fire (Friday and Saturday evening by her own clock); each takes the nearest free place, so it never stands on a thing of hers. Nothing opens by itself but the morning, once a day.
- **The exchange, the shelf and the pantry (zoo/share.js, share-ui.js; test/zoo-share.test.js):** hearts are a thank-you, never a wall (the owner, Dec 29). What used to be the shop is The exchange (the panel id is still `shop`): anything with a price can be hers for hearts, or borrowed for nothing, three at a time, with no date and no reminder (`s.share.loans`; a loan is never hers to give away: `Z.canGive`). On The neighbours' shelf (panel `shelf`) she leaves food, a dish, a treasure or a spare thing; all the hearts in a thing come back, the rest brings `DAY_MAX` a day at most, and once a day something lies there for her. Staples and recipes cost nothing (`was` in zoo/things.js is the old price, given back once by `upgrade`). Whoever is short at Wren's barrow may take one thing each market day. In the monkey's story `twiza` lets everybody put in once. A new rule here may never lend at interest, set a date, reward having the most, or take back a thing or a heart that is hers.
- **The voice of the place:** the neighbourhood has roots in Algeria: warmth, dry humour, grandmothers, food, shared work. Dr. Moss (Kabylia: azul, tanemmirt), Wren (the Casbah of Algiers: saha), Olive's grandmother Lalla Zohra (letters `ZOHRA` in zoo/sim.js, voice `zohra`), Dr. Slowe (near Ghardaia: chwiya b chwiya). At most one borrowed word in a line, in Latin letters, clear from what stands around it, and always spelled the same: twiza, saha, bsaha, yaatik saha, marhba, chwiya b chwiya, azul, tanemmirt, youyou, labas, sbah el khir (a test looks for other spellings). A saying is called a saying only when it has a source. Faith is only ever there as manners. Jokes are about profit, bosses and fences, never about a people, a real company or a party, and never on her.
- **Where things are going (zoo/way.js; the owner, Dec 29: "make it clearer when the game is progressing"):** read only. `ZooWay.chapter` and `ZooWay.along` say how far each thing is and what it leads to; the bar at the top is written by `ZooWay.sync` and nowhere else (it fills, says Done where the step stood, then Next), and the story page lists at most four things on their way. Anything new that takes several days gets a line in `along`, not a button or a counter of its own.
- **The livelier zoo (4.30, the owner, Dec 29: "Keep the animals walking around and stuff, in fact make that even more vibrant"; test/zoo-alive.test.js, tools/zoo/check-alive.mjs):** all of it is for show, on the page alone: no hearts, no save field, no server action, no button, nothing on a card. zoo/world-play.js (`ZooPlay`) has the corners that answer a touch in each area, the ball, footprints, bubbles and small guests; WANT lists where each would like to stand, and `corners(id)` moves it aside for the map and for whatever she has put there, so anything new that stands in a place should ask it (`ZooPlay.corners`) as well. zoo/living-play.js (`ZooLivingPlay`) has what the animals do: SOLO, BAND (together), USE (the corners); a new one is an act with some of `run`, `look`, `top`, `came`, `mood` (head of the file), and needs `fun: 1` so that a tap on the animal ends it. `most` (3) keeps few things going at once: lively, not noisy. `tend` brings somebody over when fewer than three can be seen. A touch calls the nearest animals with `ZooLivingView.live.invite`. Pictures are ZooCrisp stamps with keys from a small set. With less movement only the quiet ones happen.
- **The mess hall (4.29; zoo/hall.js, hall-art.js, hall-ui.js, hall.css; test/zoo-hall.test.js, tools/zoo/check-hall.mjs):** a hall at the top of the yard (its door is ZooHall.DOOR; also the pot button and the first card on the map) where one pot feeds every animal at once, wherever it lives, and nobody is moved. hall.js is pure (`Z.Hall`, actions hall-start, hall-end, hall-quick, saved in `s.hall`): everybody eats however the cooking went, the server works out the stars, and hearts never look at them (half a heart for each hungry one, twice a day, ten at most), so feeding by hand and the kitchen pay more; a supper grants no wish and counts as no favourite. hall-ui.js has the steps (pick, chop, stir, pour, bell, meal), each a part with size, update, draw, down, move, up, key and `aid` (how the tests play it). No step can be lost or get stuck: a wrong tap only costs a star. Its tunes are hall and hall-table in music-minis.js.
- **The inventor (4.31; zoo/inventor*.js, inventor.css; test/zoo-inventor.test.js, tools/zoo/check-inventor.mjs):** somebody who mends things comes in and out of the story for good. inventor.js is pure (`Z.Inventor`, actions `inventor` with do: open, answer, tone, leg; saved in `s.inventor`): visits in the order of `W.VISITS` in inventor-words.js, each some days after the last, waiting in the yard as long as she likes, then the drop-bys of `W.SMALL` for ever. To add a visit, put it at the END of VISITS (`n` in a save counts them) or in SMALL. **His shown name is private:** one line in `data/zoo-inventor.txt` beside the database, read by server/zoo.js, sent only behind the gate; the code, tests and commits call him the inventor. **He is courting the keeper, and a real person plays her:** never write what she feels or says beyond the answers she picks, every answer gives the same hearts and present, `tone` (warm, friends, later) is set only by her, he asks once, and he never sulks, presses or counts. No proposal, no kissing. The fennec is a new animal born with three legs, glad with or without the leg; `genes.leg` is 'three' or a paint (brass, sea, poppy) and hd.js draws it at every age and in every pose; an egg never takes it. What he brings is given, never sold (price 0). Films in inventor-films.js, their sounds in cues.js, his tunes in inventor-music.js. He is Algerian: Darja words as spelled in inventor-words.js, no other dialect, and nothing sacred as a joke or a prize.
- **The train journeys (zoo/trains*.js, trains.css; test/zoo-trains.test.js, the last test of zoo-page.test.js, tools/zoo/check-trains.mjs):** the little train behind the yard's fence stops at a halt; the keeper and up to three animals ride to Algiers, Constantine, Kabylia, Timimoun or Tassili n'Ajjer. trains.js (`Z.Trains`) has the rules: `trains-go {to, who}`, `trains-done {round, work}`; the save is `s.trains`. No tickets, no hearts, nothing to lose: a trip broken off costs nothing, the first two visits to a place bring a thing home (DECOR, OUTDOOR; price 0, never sold) and every visit a treat for the whole zoo. trains-words.js has every word (three visits' worth of talk per person, two lights per place), trains-land.js the land and the places, trains-art.js the people and small things (X.B brushes of monkey-art.js, so it loads after that file), trains-play.js the five gentle things (no clock, no score, `aid()` for tests), trains-ui.js the way from the map to the way home. A new place needs an entry in PLACES, RIDE, PLACE, THERE, SPOTS, PAINT, MOVE, the play, a tune and a bed. Facts and sources are in the job's notes; ids never change.
- **The mountain (zoo/wild*.js, wild.css; test/zoo-wild.test.js, three tests of zoo-page.test.js, tools/zoo/check-wild.mjs):** wild animals of Algeria, most of all of Kabylia, on the mountain behind the zoo's forest, and a story in twelve parts against French colonial rule. wild.js (`Z.Wild`) has the rules: `wild-go`, `wild-done {round, work}`, `wild-leave {who}`; the save is `s.wild`. Nobody up there is ever hers: no adoption, no hunger, no hearts, no price, nothing to lose; whoever is set free grows up by itself and, fed five times, comes down to the zoo's forest of an evening. wild-kinds.js the twelve kinds and their genes (`sp: 'wild-<kind>'`, never in `SPECIES`), wild-beasts.js their looks inside hd-parts.js, wild-words.js every word, wild-land.js the place in four lights, wild-play.js the things to do (no clock, no score, `aid()` for tests), wild-films.js three films, wild-things.js what stands outdoors. Rules for new words: history only with a source in the job's notes and on the ledger page; it takes sides against colonial rule and those who ran it, by name, and never against a people; cruelty is said, not shown, and never a joke, a game or a prize; no animal dies. Tasadit, Hectare, his Company and the statue are made up. ids never change.

## More films on the Films page (v4.18, Dec 24, Yasseen's ask: "the full update ... with all the new features and the new films and the better framerates")
- Why We Play (site/films/why-we-play) and six short films (site/films/<name>: crosswalk, going-up, opposite-colors, floor-rules, end-of-the-line, sliders) are video only. They play on site/film-play.js, which uses the same framework as Homecoming and Without End (site/film-video.js): 60 pictures a second, a 1920 by 1080 cut for big screens and a 1280 by 720 cut for phones, weak devices and data saver (an upright phone gets the 1280 by 720 cut fitted to its width), every part loaded whole before the Play button shows (SqFilmVideo.preloadAll).
- Why We Play is four parts with a game after each of the first three. Its games are site/films/why-we-play/game.js on engine/engine.js and engine/ai.js (the film's own page had a stand-in copy of the rules; that copy is not used). Positions are the film's, turned to the engine's board (White at the bottom). Lesson easy, tournament hard with 75 s on White's clock, hospital normal. The backdrops are softened ahead of time, not in the browser.
- The masters are in Duet B's project folder (chess-two-duet-b), not in the repo. To remake the videos: sh tools/films/encode-v418.sh <that folder>. It writes site/films/films-video.json, and test/films-v418.test.js checks each file against it (size, length, 60 a second, under 95 MB). Why We Play has lower ceilings (3.5 and 1.45 Mbit/s) so its 3 min part stays under GitHub's 100 MB limit.
- Hanan's Zoo is a separate task and is not on the Films page.
