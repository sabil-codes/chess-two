# AGENTS.md: working on Chess Two

Read this before every task. It is the repo's standing instructions for AI coding agents.

## What this is

Chess Two is chess with no squares: pieces are round pucks at continuous positions on an 8x8 board.
You drag a piece and launch it along a direction its chess move allows; it travels at finite speed,
stops at the first piece it touches, and captures it if it is an enemy. Capture the king to win.
Full design notes (rules, every tunable parameter, AI heuristics, metrics): `reference/kinetic-chess-export/HANDOFF.md`.

| Path | What it is |
|---|---|
| `chess-two/index.html` | The main game. One self-contained file (~2,350 lines): HTML, CSS, and one `<script>` wrapped in an IIFE `(() => { "use strict"; ... })();`. |
| `jellybrawl/index.html` | A real-time card-battler variant. Same single-file style (~1,270 lines). |
| `reference/kinetic-chess-export/` | The original v1 game, the Lab, the optimizer and `HANDOFF.md`. **Read-only reference: do not edit.** |
| `tools/check.mjs` | Smoke test (no npm install): syntax-checks every inline script, then loads each game in headless Chrome for 5 s and fails on any uncaught exception or `console.error`. |

## Commands

```bash
node tools/check.mjs              # test everything. Run this before you finish. Must print only "ok" lines.
node tools/check.mjs chess-two    # test one game
FOREMAN_SHOT=out.png node tools/check.mjs chess-two   # also save a 1280x900 screenshot
open chess-two/index.html         # play it (macOS)
```

There is no build step, no bundler and no package.json yet. Vanilla JS, Canvas 2D, no frameworks.

## Map of chess-two/index.html

The script is split by banner comments `// ================= NAME =================`. Search for the banner
instead of trusting line numbers. In order:

- **TUNABLE PARAMETERS**: `SCHEMA` (every rule: key, label, range, "next game" or live), `PRESETS`, `DEFAULTS`, the `P` params object, saved in `localStorage` key `chess-two-params`.
- **constants**: piece values `VAL`, glyphs `GL`, lane vectors `ORTHO`/`DIAG`/`KN`, AI difficulty table `DIFF`.
- **state**: `pieces` array, `st` game state, `add`, `setup`.
- **geometry**: `lanes`, `wallDist`, `reflect`, `castRay`, `trace` (full prediction of a launch; drives the aim preview and the AI), `resolveLine`, `resolveJump`, castling `castleFor`, `aimAt`.
- **simulation**: fast flicks (`boostOf`, `applyBoost`), `launch`, `stop`, en passant QTE (`qte*`), `capture`, `land`, `collide`, `physics(dt)` (sub-stepped), check QTE (`scanCheck`, `check*`), turns (`beginTurn`, `afterLaunch`), `update(dt)`.
- **computer opponent**: `attackedBy`, `candidates`, `scoreMove`, `lookahead`, `bestMove`, `aiTurn`, `aiTick`.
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
4. **New rules go through `SCHEMA`** so they show in the House rules tab and save with the other params. Keep the existing defaults unless the task says to change them.
5. **Keep the engine deterministic in turn mode.** Simulation code (geometry, simulation) must not read the DOM, the clock or `Math.random()` except where it already does (AI noise). Drawing and FX must never change game state.
6. **Don't break online play.** If you add state that both players must see, add it to `snapshot()` / `applySnap()`.
7. Style: 2-space indent, short functions, terse names that match the surrounding code, `const` by default. Comments explain *why*, in plain sentences.
8. Do not edit anything under `reference/`.
9. Never commit secrets, API keys or tokens. The repo may be shared.
