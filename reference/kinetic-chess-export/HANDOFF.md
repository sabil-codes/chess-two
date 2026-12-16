# Kinetic Chess — Project Handoff

Exported 15 December 2026. This document is everything needed to pick the project up in a new setup: the concept, every rule and design decision, the code architecture, all tunable parameters, the computer players, the metrics, the optimizer, test results so far, and the open ideas.

Files in this export:

| File | What it is |
|---|---|
| `kinetic-chess.html` | v1: real-time game, energy bars, you vs computer or two players on one screen |
| `kinetic-chess-lab.html` | v2: turn-based with a chess clock (default) plus real-time mode, with a Tune tab exposing every rule |
| `kinetic-chess-optimizer.html` | v3: computer-vs-computer simulation loop with skill/novelty metrics and SPSA gradient ascent over the rules |
| `HANDOFF.md` | this document |

Each HTML file is fully self-contained (vanilla JS + Canvas 2D, one Google Font). Open it in a browser; no build step.

---

## 1. The concept

Chess with no squares and no discrete moves. Pieces are circular hitboxes at continuous positions on an 8×8 board. You select a piece and **launch** it in a direction its chess movement allows; it travels at a finite speed and stops at the first thing it touches. If that thing is an enemy, it's captured.

Original goals from the project owner:

- Continuous chess: no squares, no move grid.
- Each player has a **timer/energy bar**. Launching costs energy. You can't move again immediately, but you can bank energy and fire several moves in a burst.
- Each piece has a hitbox; getting hit means being taken.
- Movement still follows each piece's chess mechanics.
- New strategies should **emerge**. It should be complex, balanced and fun.
- Later: a turn-based version with a normal chess clock that keeps the interesting movement.
- Later: make it **generative** — use computer players of different strengths to measure how much skill matters and how varied games are, then search the rules space automatically to maximize both.

---

## 2. Rules as built

### Shared physics (all versions)

- Board is 8×8 units; piece centres live in `[R, 8−R]` on both axes.
- Each piece is a circle of radius `R` (default 0.34 squares). Two pieces touch when centres are closer than `2R`.
- White starts at the bottom (y = 6.5 pawns, 7.5 back rank), black at the top, in standard chess setup on square centres.
- A launched piece moves in a straight line at `speed` squares/second (default 6.5).
- **First contact rule:** a moving piece stops at the first piece it touches.
  - Enemy → captured (unless the launch is a pawn push, which can't capture by default).
  - Friendly → the mover stops and is pushed back out of overlap.
- Two stationary pieces overlapping are pushed apart equally.
- Pieces are clamped inside the board walls.
- **Win:** capture the enemy king. Both kings lost in the same instant = draw.
- **Promotion:** a pawn that stops within 0.8 of the far edge becomes a queen.

### Piece movement

| Piece | Launch | Default range |
|---|---|---|
| Pawn | Push straight forward (cannot capture). Strike diagonally forward, only valid if it would hit an enemy. | First push 2.05, later pushes 1.05, strike 1.45 |
| Knight | L-shaped leap (8 fixed offsets). Flies over everything (airborne, ignored by collisions), captures any enemy overlapping the landing spot. Landing on a friendly piece is invalid. Jump takes 0.6 s. | √5 |
| Bishop | 4 diagonals | Full board |
| Rook | 4 orthogonals | Full board |
| Queen | 8 directions | Full board |
| King | Any angle (free aim) | 1.5 squares |

Aim snaps to the lane closest to the drag direction; distance is the drag's projection onto that lane, clamped to range and walls.

### Real-time mode (v1, and optional in the Lab)

- Energy regenerates continuously: 0.85/s, cap 10, start 4.
- Launch cost = piece base cost + 0.25 × distance. Base costs: pawn 1, knight 2.5, bishop 2.5, rook 3, queen 4, king 1.5.
- After landing, a piece has a 1.6 s **recovery** (a ring around it refills) before it can launch again. This stops one queen dominating.
- **Head-on rule:** if two enemy pieces collide while both are moving, both are lost (configurable to "both stop").
- Because moves take real time, you can dodge an incoming piece or intercept it.
- 3-second countdown at game start; Space pauses.

### Turn-based mode (Lab default)

- Players alternate. On your turn you launch one piece (configurable).
- Your clock runs only while you are deciding; it stops while pieces are moving. When motion settles, you get the increment and the turn passes.
- Defaults: 5 minutes per side, +3 s increment.
- Lose by having your king captured or your clock reaching zero.
- If a side has no legal launch it passes; if both sides are stuck, draw.
- Optional **rest after launching**: a piece that launched sits out N of your following turns.
- Optional **launches per turn** > 1: each piece can only launch once per turn (enforced by setting `rest`).

### Controls (v1 and Lab)

- Press on your piece, drag toward the target, release to launch. Or click piece then click target.
- While aiming you see: dashed lane hints, ghost circle at the stop point, red X on anything that would be captured, cost label and a striped cost preview on the energy bar (real-time).
- Esc or right-click deselects. Space pauses. N starts a new game.
- Feedback messages: "Not enough energy", "Still recovering", "Pawns strike only at enemies", "Resting for N more turns".

---

## 3. Tunable parameters (the Lab's `P` object)

All gameplay variables live in one object. Settings export/import as JSON with exactly these keys, which is also the format the optimizer emits.

```json
{
 "timing": "turns",
 "clockMin": 5, "increment": 3, "launchesPerTurn": 1, "recoveryTurns": 0,
 "energyMax": 10, "energyRegen": 0.85, "energyStart": 4, "cooldown": 1.6, "distCost": 0.25,
 "costP": 1, "costN": 2.5, "costB": 2.5, "costR": 3, "costQ": 4, "costK": 1.5,
 "headOn": "both",
 "radius": 0.34, "speed": 6.5, "aimSpread": 0, "sliderRange": 12, "slideUntilHit": false,
 "wallBounces": 0, "kingRange": 1.5, "kingFreeAim": true, "knightFlies": true,
 "pawnFirstPush": 2.05, "pawnPush": 1.05, "pawnStrike": 1.45, "pawnPushCaptures": false,
 "pierce": 1, "ownBlock": true
}
```

| Key | Range in Lab | Meaning |
|---|---|---|
| `timing` | `turns` / `realtime` | Rule set |
| `clockMin` | 0.5–30 min | Clock per side (next game) |
| `increment` | 0–30 s | Added after each turn |
| `launchesPerTurn` | 1–3 | Launches per turn, each by a different piece |
| `recoveryTurns` | 0–3 | Turns a piece sits out after launching |
| `energyMax` | 3–20 | Energy cap (real-time) |
| `energyRegen` | 0.1–3 /s | Energy refill rate |
| `energyStart` | 0–20 | Starting energy (next game) |
| `cooldown` | 0–5 s | Recovery after landing (real-time) |
| `distCost` | 0–1 | Energy per square travelled |
| `costP…costK` | 0–8 | Base launch cost per piece type |
| `headOn` | `both` / `stop` | Two moving enemies colliding: both lost, or both stop |
| `radius` | 0.2–0.48 | Hitbox radius in squares (0.5 = adjacent pieces touch) |
| `speed` | 2–16 sq/s | Launch speed |
| `aimSpread` | 0–45° | How far off its chess line a piece may aim |
| `sliderRange` | 1–12 | Max range of rook/bishop/queen |
| `slideUntilHit` | bool | Sliders always launch at full range (no stopping short) |
| `wallBounces` | 0–3 | Reflections off walls; drag to the edge for longer launches |
| `kingRange` | 0.6–3 | King hop distance |
| `kingFreeAim` | bool | King any angle (on) vs 8 directions (off) |
| `knightFlies` | bool | Knights leap (on) vs slide along the L diagonal and can be blocked (off) |
| `pawnFirstPush`, `pawnPush`, `pawnStrike` | see table | Pawn distances |
| `pawnPushCaptures` | bool | Forward push can capture |
| `pierce` | 1–4 | Captures per launch; >1 means the piece keeps going after a capture |
| `ownBlock` | bool | Friendly pieces block (on) or are passed through (off) |

**Presets in the Lab**

| Preset | Overrides |
|---|---|
| Defaults | — |
| Close to chess | radius 0.3, aimSpread 0, bounces 0, pierce 1, king 8-direction, sliders stop where aimed |
| Loose aim, big pieces | radius 0.4, aimSpread 18 |
| Pinball | bounces 2, pierce 2, aimSpread 8, sliders full range |
| Two launches per turn | launchesPerTurn 2, recoveryTurns 1, increment 5 |
| Blitz clock | clockMin 1, increment 1 |

Settings persist in `localStorage` under `kinetic-chess-lab-params`. Changes to values marked "next game" apply on restart; others apply live.

---

## 4. Code architecture

All three files share the same core engine design (copied, not shared modules — a natural first refactor in a new setup).

### Piece record
```js
{type, side, x, y, mv, cd, rest, moved, alive, air, h, trail}
```
- `mv`: null when still; otherwise `{mode:'line'|'push'|'strike', d:[dx,dy], rem, b (bounces left), caps}` or `{mode:'jump', sx, sy, tx, ty, t}`.
- `cd`: real-time cooldown seconds. `rest`: turn-based rest counter. `air`: knight mid-leap. `h`: jump height for drawing.

### Key functions
- `lanes(p)` — legal direction lanes for a piece given parameters. Returns `null` for free-aim king and flying knight, which are handled specially.
- `wallDist`, `reflect` — wall geometry.
- `castRay(x, y, d, dist, ignore, side)` — first hitbox a swept circle hits along a ray (circle-vs-circle via perpendicular distance < 2R).
- `trace(p, d, dist, mode)` — full prediction of a launch: bounces, pierces, blockers, end point, captures. Drives the aim preview and the AI.
- `resolveLine` / `resolveJump` — turn a lane + distance into an action `{p, mode, d, dist, ex, ey, caps, cost, valid}`.
- `aimAt(p, mx, my)` — maps the pointer to the best action (lane snap, aim spread, range).
- `launch`, `stop`, `capture`, `land`, `collide`, `pushOff` — simulation.
- `physics(dt)` — sub-stepped motion (substep ≤ 0.05 squares) so fast pieces don't tunnel.
- `candidates(p)` — enumerates a discrete set of actions for the AI: each lane at 25/50/75/100% range, plus "just past the first enemy", plus aimed directions at enemies within aim spread, plus full-range bounce shots.
- `attackedBy(x, y, side, ignore)` — static threat test: can any enemy piece reach this spot next launch.
- `scoreMove` — heuristic evaluation (below).

### Optimizer specifics
- Headless engine: `settle()` runs physics to rest in fixed 1/40 s steps after each launch (single mover per launch, so head-on doesn't occur in turn mode).
- `playGame` is a **generator** that yields after every move; a scheduler (`pump`) advances it in 30 ms slices with `setTimeout(0)` so the UI stays responsive and a live mini-board can be drawn.
- `evaluate`, `optimize` are generators too (`yield*` chains), so the whole search loop is pausable and resumable.
- State persists in `localStorage` under `kinetic-chess-optimizer-v1` (last 400 evaluations kept).

### Look and feel
Felt-green board with chalk crosshair marks, ivory/ebony disc pieces with Unicode chess glyphs (U+265A–265F with the text variation selector), brass accent, red capture marks, particle bursts on captures, trails on moving pieces, knight leaps drawn with lift and a growing shadow. Font: Chakra Petch. Light/dark themes via CSS tokens.

---

## 5. Computer players

### In the playable games (v1 and Lab)
Easy / Normal / Hard, differing in decision interval (real-time), noise, risk weight, and probability of dodging incoming attacks.

Real-time AI each tick:
1. **Dodge:** look for enemy pieces in flight whose path or landing point hits one of its ready pieces; move the most valuable threatened piece to a safe spot that escapes the path.
2. Otherwise pick the best-scoring affordable move; fire it if it's clearly good, or if energy is near full, or if it's decent and leaves a reserve of 2 energy.

### In the optimizer (strength ladder)

| Level | Behaviour |
|---|---|
| Random | Any legal launch |
| Greedy | Biggest capture available, slight preference for pawn advance, noise 0.4 |
| Careful | Full heuristic with risk 0.9, noise 0.5 |
| Deep | Heuristic with risk 1, noise 0.15, then re-ranks its top 7 moves by a one-move look-ahead: subtracts 0.8 × value of its most valuable piece left attacked, adds 1.5 if the enemy king is under attack |

### Heuristic (`scoreMove`)
- + value of each capture (king ×25). Values: P1 N3 B3 R5 Q9 K40.
- − own value × risk if the landing spot is attacked (×3 for the king).
- + 0.85 × own value if the piece is currently attacked and the move escapes.
- Pawns: +0.3 per square advanced, +6 for promotion.
- Other non-king pieces: +0.1 per square closer to the centre, +0.25 for developing an unmoved piece.
- King: −0.4 (discourage aimless king moves).
- Real-time only: −0.08 × energy cost.
- + uniform noise.

### Verified strength ladder (default rules, 8 games each, colours alternating)

| Matchup | Stronger side's score | Avg half-moves |
|---|---|---|
| Greedy vs Random | 1.00 | 39 |
| Careful vs Greedy | 0.75 | 52 |
| Deep vs Careful | 0.75 | 89 |
| Deep vs Greedy | 1.00 | 36 |
| Deep vs Random | 1.00 | 41 |

Each game takes roughly 0.04–0.12 s. The optimizer defaults to **Careful vs Deep** because pairings already at 100% give the skill metric nothing to improve.

---

## 6. Metrics

**Skill** — the stronger player's score against the weaker: win 1, draw 0.5, loss 0, colours alternating. 0.5 means the rules make it a coin flip; 1 means the better player always wins. Also reported as an Elo gap, `400·log10(s/(1−s))`, clamped to ±800.

**Novelty** — average pairwise dissimilarity across all games in one evaluation, in [0, 1]:
- 50% **move dissimilarity**: each game becomes a set of tokens `pieceType + fromSquare + '>' + toSquare` (positions bucketed to chess squares); Jaccard distance between sets.
- 50% **shape dissimilarity**: mean of three terms — total-variation distance between piece-usage distributions, total-variation distance between captured-type distributions, and absolute difference in normalized length.

**Score (objective)**
```
J = wS·skill + wN·novelty − wL·capRate
```
Defaults wS = 1, wN = 1, wL = 0.3. `capRate` is the share of games that hit the move cap (counted as draws), so the search can't drift into rules where nobody finishes.

Also logged per evaluation: move diff, shape diff, average length, % of games decided by king capture, % hitting the cap.

---

## 7. The optimizer (SPSA)

Simultaneous-perturbation stochastic approximation — gradient ascent that needs only two evaluations per step regardless of dimension, suited to slow noisy simulations.

**Search space (16 rules)**, each mapped to θ ∈ [0, 1]:

| Rule | Type | Range |
|---|---|---|
| radius | num | 0.2–0.48 |
| aimSpread | num | 0–30° |
| sliderRange | num | 2–12 |
| slideUntilHit | bool | θ ≥ 0.5 → on |
| wallBounces | int | 0–2 |
| kingRange | num | 0.8–2.5 |
| kingFreeAim | bool | |
| knightFlies | bool | |
| pawnFirstPush | num | 1–3 |
| pawnPush | num | 0.6–2 |
| pawnStrike | num | 0.8–2.2 |
| pawnPushCaptures | bool | |
| pierce | int | 1–3 |
| ownBlock | bool | |
| launchesPerTurn | int | 1–2 |
| recoveryTurns | int | 0–2 |

Booleans encode as 0.35 / 0.65 so they start near but not at the flip point. Integers round.

**Each step k**
```
c_k = c / (k+1)^0.101          // probe size, default c = 0.2
a_k = a / (k+1+A)^0.602        // step size, default a = 0.3, A = 5
Δ   = random ±1 per active rule (0 for held rules)
J+  = evaluate(θ + c_k·Δ)
J−  = evaluate(θ − c_k·Δ)
θ  ← clamp(θ + a_k · (J+ − J−)/(2c_k) · Δ, 0, 1)
```
Every `centerEvery` steps (default 5) it re-evaluates θ itself as a cleaner progress signal.

**Defaults:** Careful vs Deep, 12 games per evaluation, 160 half-move cap. One step ≈ 24 games ≈ a few seconds.

**UI:** run/pause, evaluate current rules once; player pairing; games per evaluation; move cap; objective weights; step and probe sizes; re-check interval; per-rule checkbox to hold fixed with a bar showing its position; live mini-board; stat tiles (steps, games, recent score/skill/novelty, best score); score chart with rolling average; skill/novelty/cap-rate chart with a 0.5 reference line; heatmap of each rule over the run; recent-evaluation table. Copy current/best rules as Lab JSON, import Lab JSON as the starting point, copy full run log as JSON, clear run.

---

## 8. Test results so far

**v1 real-time, 20 AI-vs-AI games (Normal vs Normal):** 7 white, 7 black, 6 unfinished at 5 minutes; average ~200 s.

**Lab turn-based, 10 games per preset (Normal vs Normal, 30-minute clocks):**

| Preset | Avg half-turns | Result spread |
|---|---|---|
| Defaults | 130 | 4–6 |
| Close to chess | 104 | 7–3 |
| Knights blocked, no own-blocking | 88 | 4–6 |
| Loose aim | 42 | 5–5 |
| Two launches per turn | 35 | 6–4 |
| Pinball | 16 | 4–6 |

Takeaway: aim spread, wall bounces and multi-launch turns open long shots at the king very fast. They likely need a counterweight (smaller king hitbox, a "check" warning, king immunity rules).

**Optimizer smoke test:** 2 SPSA steps at 4 games/eval, 120-move cap ran in ~1 s; scores ~1.0–1.5, novelty ~0.51–0.53.

---

## 9. Known limitations and caveats

- **Novelty can be gamed.** Chaotic rules (big aim spread, bounces) produce dissimilar games that may not feel meaningfully different to a human. Watch whether skill holds when novelty rises.
- **Noise.** 12 games measure skill to roughly ±0.15. Trust rolling averages and re-checks over the single best score.
- **Skill is pairing-specific.** Rules that reward one trick (e.g. a king snipe) can score well while being shallow. Re-test winners with other pairings (Greedy vs Careful, etc.).
- **Optimizer is turn-based only.** Real-time parameters (energy, costs, cooldown, head-on) aren't in the search space yet.
- **Two-player real-time on one screen** shares one pointer — clumsy. Turn mode works fine.
- **Engine is duplicated** across three files; parameter defaults must be kept in sync by hand.
- Long real-time stalemates have no finishing mechanic.
- AI candidate generation is a coarse discretization (four distance fractions per lane), so it misses some precise continuous shots a human can make.
- Browser tabs in the background throttle the optimizer.

---

## 10. Idea backlog

**Game design**
- Energy speed-up over time (sudden death) to finish stalemates.
- "Check" warning or king-specific counterplay when lines on the king open.
- Smaller king hitbox / king immunity while it rests.
- Separate touch zones per player for real-time two-player on one device; or online multiplayer.
- Knight balance — untouchable mid-air may be too strong.
- Tune regen vs cooldown to control burstiness.
- Momentum/elastic collisions (pieces shove instead of stopping), friction, variable launch power.
- Different piece sizes per type; board obstacles; non-square boards.

**Optimizer and research**
- Add real-time parameters to the search space and a real-time headless runner.
- Move the simulation into Web Workers (parallel games, no tab throttling) or to Node/Python for overnight batch runs.
- Use Common Random Numbers (shared seeds for the + and − probes) to cut SPSA noise; add a seeded RNG throughout.
- Stronger AIs: multi-ply search, MCTS, or a learned policy — a deeper ladder makes the skill metric more meaningful.
- Multi-pairing skill (average over several strength gaps), or fit Elo across the whole ladder and use the spread as skill.
- Richer novelty: embed games (spatial heatmaps, trajectory features), diversity across optimizer history, not just within one evaluation.
- Additional objectives: game length target, first-move advantage near 0.5, decisiveness, comeback frequency, "lead changes".
- Pareto front of skill vs novelty instead of a weighted sum; or CMA-ES / Bayesian optimization as alternatives to SPSA.
- Archive of interesting rule sets (quality-diversity / MAP-Elites over rule space).
- Replay viewer for any simulated game; one-click "play these rules" from the optimizer into the Lab.

**Engineering**
- Extract a single shared engine module (rules, physics, AI, metrics) used by game, lab and optimizer.
- Deterministic simulation with seeds for reproducible tests.
- Automated test harness (the headless Node smoke tests used during development stubbed `document`/`canvas` and called exported internals).

---

## 11. Suggested next steps for the new setup

1. Split the engine into a shared module with a seeded RNG; keep the three pages as thin UIs.
2. Port the optimizer loop to Node (or Web Workers) to run thousands of games unattended.
3. Run a first long SPSA search from defaults, Careful vs Deep, and re-test the best rules against other pairings.
4. Hand-play the top rule sets in the Lab to check that metrics match fun.
5. Decide whether real-time or turn-based is the primary game and extend the search space accordingly.
