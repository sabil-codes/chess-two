// Continuous Chess Two puzzles (all using default radius 0.45).
//
// Browser: <script src="../engine/puzzles.js"></script> -> window.ChessTwoPuzzles
// Node:    const P = require('./engine/puzzles.js');
(function (root, factory){
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ChessTwoPuzzles = api;
})(typeof self !== 'undefined' ? self : this, function (){
"use strict";

function normPiece(spec){
  if (Array.isArray(spec)){
    return { type: spec[0], side: spec[1], x: spec[2], y: spec[3], moved: !!spec[4] };
  }
  return { type: spec.type, side: spec.side, x: spec.x, y: spec.y, moved: !!spec.moved };
}

function puzzleParams(E, puzzle){
  return E.cleanParams(Object.assign({}, E.DEFAULTS, puzzle.params || {}, { timing: 'turns', radius: 0.45 }));
}

function setupPuzzleGame(E, puzzle, seed = 1){
  const params = puzzleParams(E, puzzle);
  const g = E.createGame({ params, seed });
  g.setup();
  g.pieces.length = 0;
  for (const raw of puzzle.pieces){
    const spec = normPiece(raw);
    g.add(spec.type, spec.side, spec.x, spec.y);
    const p = g.pieces[g.pieces.length - 1];
    p.moved = !!spec.moved;
  }
  g.st.running = true;
  g.st.count = 0;
  g.st.turn = puzzle.turn || 'w';
  g.st.phase = 'aim';
  g.st.left = params.launchesPerTurn || 1;
  g.st.over = null;
  g.st.reason = '';
  g.st.check = { w: g.kingThreat('w'), b: g.kingThreat('b') };
  return g;
}

function findInitialOverlap(g){
  const alive = g.pieces.filter(p => p.alive);
  for (let i = 0; i < alive.length; i++){
    const a = alive[i], ra = g.rad(a);
    if (a.x < ra - 1e-6 || a.x > 8 - ra + 1e-6 || a.y < ra - 1e-6 || a.y > 8 - ra + 1e-6){
      return `Piece ${i} (${a.side}${a.type}) out of board bounds at (${a.x}, ${a.y})`;
    }
    for (let j = i + 1; j < alive.length; j++){
      const b = alive[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const minD = ra + g.rad(b);
      if (d < minD - 1e-6){
        return `Pieces ${i} and ${j} overlap (${d.toFixed(3)} < ${minD.toFixed(3)})`;
      }
    }
  }
  return null;
}

function evaluatePuzzleLaunch(E, puzzle, launch){
  if (!puzzle) return { solved: false, captures: [], reason: 'Unknown puzzle.', error: 'Unknown puzzle.', launchError: 'Unknown puzzle.' };
  if (!launch || typeof launch !== 'object' || !Number.isInteger(launch.i) || !isFinite(launch.x) || !isFinite(launch.y)){
    return { solved: false, captures: [], reason: 'Invalid launch payload.', error: 'Invalid launch payload.', launchError: 'Invalid launch payload.' };
  }
  const g = setupPuzzleGame(E, puzzle);
  const overlap = findInitialOverlap(g);
  if (overlap){
    return { solved: false, captures: [], reason: overlap, error: overlap, launchError: overlap };
  }
  const turn = puzzle.turn || 'w';
  const p = g.pieces[launch.i];
  if (!p || !p.alive || p.side !== turn){
    const msg = 'Not a movable piece for your side.';
    return { solved: false, captures: [], reason: msg, error: msg, launchError: msg };
  }
  const aim = g.aimAt(p, +launch.x, +launch.y);
  const err = g.launchError(p, aim);
  if (err){
    return { solved: false, captures: [], reason: err.text, error: err.text, launchError: err.text };
  }
  const req = g.request(turn, { k: 'l', i: launch.i, x: +launch.x, y: +launch.y, b: +launch.b || 1 });
  if (!req.ok){
    return { solved: false, captures: [], reason: req.error, error: req.error, launchError: req.error };
  }
  const beforeCaps = g.captured[turn].slice();
  for (let tick = 0; tick < 600 && !g.st.over && (g.st.phase === 'moving' || g.anyMoving()); tick++){
    g.update(E.TICK);
  }
  const captures = g.captured[turn].slice(beforeCaps.length);
  const solved = !!puzzle.winCheck(E, g, { captures, beforeCaps });
  return {
    solved,
    captures,
    reason: solved ? (puzzle.successText || 'Solved!') : (g.st.over ? g.st.reason : 'Not the winning continuation.'),
    error: null,
    launchError: null,
    over: g.st.over,
  };
}

const PUZZLES = [
  {
    id: 'grazing-corridor',
    title: 'Thread the Grazing Corridor',
    difficulty: 'easy',
    points: 20,
    prompt: 'Two enemy guards flank file 3.5 within touch distance, yet leave enough room to brush past. Launch the right piece to take Black’s king.',
    hint: 'At radius 0.45 with passBy on, enemies offset more than 0.495 squares from your path only brush your side.',
    params: { timing: 'turns', radius: 0.45 },
    turn: 'w',
    pieces: [
      { type: 'k', side: 'w', x: 7.2, y: 7.3 },
      { type: 'r', side: 'w', x: 3.5, y: 6.5 },
      { type: 'b', side: 'w', x: 5.5, y: 6.5 },
      { type: 'k', side: 'b', x: 3.5, y: 0.6 },
      { type: 'p', side: 'b', x: 2.94, y: 3.5 },
      { type: 'q', side: 'b', x: 4.08, y: 4.5 },
      { type: 'r', side: 'b', x: 4.5, y: 5.5 },
    ],
    solution: { k: 'l', i: 1, x: 3.5, y: 0.6 },
    decoys: [
      { k: 'l', i: 2, x: 4.5, y: 5.5 },
      { k: 'l', i: 1, x: 4.08, y: 4.5 },
    ],
    successText: 'Glided cleanly between both guards to take the king!',
    winCheck: (E, g) => g.st.over === 'w',
  },
  {
    id: 'continuous-angle-sniper',
    title: 'Continuous Angle Sniper',
    difficulty: 'easy',
    points: 20,
    prompt: 'A pawn blocks the classic 45° diagonal, but Black’s king sits slightly off-grid. Bend your bishop shot past the screen.',
    hint: 'With aimSpread = 18°, drag slightly below the pawn toward (6.9, 2.4).',
    params: { timing: 'turns', radius: 0.45, aimSpread: 18 },
    turn: 'w',
    pieces: [
      { type: 'k', side: 'w', x: 0.6, y: 7.4 },
      { type: 'b', side: 'w', x: 1.5, y: 6.5 },
      { type: 'k', side: 'b', x: 6.9, y: 2.4 },
      { type: 'p', side: 'b', x: 5.5, y: 2.5 },
    ],
    solution: { k: 'l', i: 1, x: 6.9, y: 2.4 },
    decoys: [
      { k: 'l', i: 1, x: 5.5, y: 2.5 },
      { k: 'l', i: 0, x: 1.6, y: 7.4 },
    ],
    successText: 'Off-grid continuous bishop sniper cleared the blocker!',
    winCheck: (E, g) => g.st.over === 'w',
  },
  {
    id: 'knight-corner-pick',
    title: 'Edge-Clamped Knight Selection',
    difficulty: 'easy',
    points: 25,
    prompt: 'Both the enemy king and queen overlap your knight’s corner-clamped L-jump landing zone. Aim accurately to pick the king!',
    hint: 'Because knightPicks is active, dragging onto the king itself selects the king out of multiple landing targets.',
    params: { timing: 'turns', radius: 0.45, knightStaysOn: false, knightPicks: true },
    turn: 'w',
    pieces: [
      { type: 'k', side: 'w', x: 1.0, y: 7.2 },
      { type: 'n', side: 'w', x: 6.4, y: 2.3 },
      { type: 'k', side: 'b', x: 7.5, y: 1.25 },
      { type: 'q', side: 'b', x: 6.55, y: 0.65 },
    ],
    solution: { k: 'l', i: 1, x: 7.5, y: 1.25 },
    decoys: [
      { k: 'l', i: 1, x: 6.55, y: 0.65 },
      { k: 'l', i: 0, x: 2.0, y: 7.2 },
    ],
    successText: 'Exact target selection chose the king at the cushion rim!',
    winCheck: (E, g) => g.st.over === 'w',
  },
  {
    id: 'linear-double-pierce',
    title: 'Linear Double Pierce',
    difficulty: 'medium',
    points: 35,
    prompt: 'Black’s king hides behind a pawn shield, while an exposed rook sits down the file. Use pierce = 2 to punch straight through the stronger target.',
    hint: 'With pierce = 2, your queen keeps moving after capturing the blocking pawn.',
    params: { timing: 'turns', radius: 0.45, pierce: 2 },
    turn: 'w',
    pieces: [
      { type: 'k', side: 'w', x: 0.6, y: 7.4 },
      { type: 'q', side: 'w', x: 1.5, y: 6.5 },
      { type: 'p', side: 'b', x: 3.5, y: 4.5 },
      { type: 'k', side: 'b', x: 5.5, y: 2.5 },
      { type: 'r', side: 'b', x: 1.5, y: 2.5 },
    ],
    solution: { k: 'l', i: 1, x: 5.5, y: 2.5 },
    decoys: [
      { k: 'l', i: 1, x: 1.5, y: 2.5 },
      { k: 'l', i: 1, x: 6.5, y: 6.5 },
    ],
    successText: 'Pierced the pawn shield to capture the king behind it!',
    winCheck: (E, g) => g.st.over === 'w',
  },
  {
    id: 'pin-escape-precision',
    title: 'Pin Escape Under Check-Safety',
    difficulty: 'medium',
    points: 35,
    prompt: 'Black’s queen pins your rook to your king, tempting you with an undefended rook on the flank. Respect noSelfCheck and strike along the pin.',
    hint: 'Sideways captures expose your king; only launching directly along the pinning ray stays legal.',
    params: { timing: 'turns', radius: 0.45, noSelfCheck: true },
    turn: 'w',
    pieces: [
      { type: 'k', side: 'w', x: 4.0, y: 7.4 },
      { type: 'r', side: 'w', x: 4.0, y: 5.2 },
      { type: 'q', side: 'b', x: 4.0, y: 1.8 },
      { type: 'r', side: 'b', x: 7.0, y: 5.2 },
      { type: 'k', side: 'b', x: 0.8, y: 0.8 },
    ],
    solution: { k: 'l', i: 1, x: 4.0, y: 1.8 },
    decoys: [
      { k: 'l', i: 1, x: 7.0, y: 5.2 },
      { k: 'l', i: 0, x: 4.0, y: 6.4 },
    ],
    successText: 'Captured the pinning queen cleanly without exposing your king!',
    winCheck: (E, g, info) => info.captures.includes('q') && !g.kingThreat('w'),
  },
  {
    id: 'wall-ricochet-snipe',
    title: 'Single-Bounce Bank Shot',
    difficulty: 'medium',
    points: 40,
    prompt: 'A wall of defenders blocks direct diagonals, yet wallBounces = 1 lets your bishop bank off the right cushion to hit the king.',
    hint: 'Aim full strength northeast into the right wall near (7.55, 3.45) to reflect northwest toward (4.8, 0.7).',
    params: { timing: 'turns', radius: 0.45, wallBounces: 1, sliderRange: 12, passBy: false },
    turn: 'w',
    pieces: [
      { type: 'k', side: 'w', x: 1.0, y: 7.2 },
      { type: 'b', side: 'w', x: 5.5, y: 5.5 },
      { type: 'k', side: 'b', x: 4.8, y: 0.7 },
      { type: 'p', side: 'b', x: 3.5, y: 3.5 },
      { type: 'p', side: 'b', x: 5.5, y: 2.8 },
    ],
    solution: { k: 'l', i: 1, x: 7.6, y: 3.4 },
    decoys: [
      { k: 'l', i: 1, x: 3.5, y: 3.5 },
      { k: 'l', i: 1, x: 1.5, y: 1.5 },
    ],
    successText: 'Banked cleanly off the cushion right into Black’s king!',
    winCheck: (E, g) => g.st.over === 'w',
  },
  {
    id: 'mating-net-closure',
    title: 'Continuous Back-Rank Mate',
    difficulty: 'hard',
    points: 45,
    prompt: 'Black’s king still has room to slip forward if you attack from the wrong rank. Seal every continuous escape ray for mate in one.',
    hint: 'One rook already guards rank 1.49; drive the second rook all the way onto Black’s back line (7.4, 0.5).',
    params: { timing: 'turns', radius: 0.45, noSelfCheck: true },
    turn: 'w',
    pieces: [
      { type: 'k', side: 'w', x: 0.7, y: 7.3 },
      { type: 'r', side: 'w', x: 6.2, y: 1.49 },
      { type: 'r', side: 'w', x: 7.4, y: 6.2 },
      { type: 'k', side: 'b', x: 2.2, y: 0.46 },
      { type: 'p', side: 'b', x: 1.0, y: 2.6 },
    ],
    solution: { k: 'l', i: 2, x: 7.4, y: 0.5 },
    decoys: [
      { k: 'l', i: 1, x: 2.2, y: 1.55 },
      { k: 'l', i: 2, x: 5.0, y: 6.2 },
    ],
    successText: 'No continuous launch left for Black—Checkmate!',
    winCheck: (E, g) => g.st.over === 'w' && /Checkmate/i.test(g.st.reason),
  },
  {
    id: 'steep-pawn-strike',
    title: 'Steep Continuous Pawn Strike',
    difficulty: 'hard',
    points: 50,
    prompt: 'A decoy pawn sits nearly straight ahead inside the forbidden narrow cone, while Black’s king lurks wide enough for a legal pawn strike.',
    hint: 'With aimSpread = 18°, angle well wide of the front decoy onto the king at (5.05, 1.15).',
    params: { timing: 'turns', radius: 0.45, aimSpread: 18 },
    turn: 'w',
    pieces: [
      { type: 'k', side: 'w', x: 1.0, y: 7.4 },
      { type: 'p', side: 'w', x: 4.0, y: 2.0, moved: true },
      { type: 'k', side: 'b', x: 5.05, y: 1.15 },
      { type: 'p', side: 'b', x: 4.0, y: 0.8 },
    ],
    solution: { k: 'l', i: 1, x: 5.05, y: 1.15 },
    decoys: [
      { k: 'l', i: 1, x: 4.0, y: 0.95 },
      { k: 'l', i: 0, x: 2.0, y: 7.4 },
    ],
    successText: 'Steep diagonal pawn strike cleared the minimum strike angle!',
    winCheck: (E, g) => g.st.over === 'w',
  },
  {
    id: 'flyover-knight-leap',
    title: 'Flyover Siege Jump',
    difficulty: 'hard',
    points: 60,
    prompt: 'Black’s king is sealed inside a double pawn-and-bishop fortress that stops sliders cold. Leap straight over the wall.',
    hint: 'Knights fly above blocking pucks while airborne; aim the knight onto (5.5, 1.5).',
    params: { timing: 'turns', radius: 0.45, knightFlies: true },
    turn: 'w',
    pieces: [
      { type: 'k', side: 'w', x: 2.4, y: 7.3 },
      { type: 'n', side: 'w', x: 3.5, y: 2.5 },
      { type: 'q', side: 'w', x: 2.0, y: 5.0 },
      { type: 'k', side: 'b', x: 5.5, y: 1.5 },
      { type: 'p', side: 'b', x: 4.4, y: 2.6 },
      { type: 'p', side: 'b', x: 4.5, y: 1.5 },
      { type: 'b', side: 'b', x: 5.5, y: 2.6 },
    ],
    solution: { k: 'l', i: 1, x: 5.5, y: 1.5 },
    decoys: [
      { k: 'l', i: 2, x: 5.5, y: 1.5 },
      { k: 'l', i: 1, x: 4.5, y: 0.5 },
    ],
    successText: 'Airborne knight soared over the ring to win!',
    winCheck: (E, g) => g.st.over === 'w',
  },
  {
    id: 'check-clearance-pierce',
    title: 'Check-Clearance Pierce Finale',
    difficulty: 'master',
    points: 80,
    prompt: 'White’s king is under horizontal rook check! Your queen must neutralize the check AND pierce through to capture Black’s king behind it.',
    hint: 'With pierce = 2 and aimSpread = 15°, fire from (1.5, 3.8) straight through the checking rook at (3.6, 5.4) toward Black’s king at (5.7, 7.0).',
    params: { timing: 'turns', radius: 0.45, pierce: 2, aimSpread: 15, noSelfCheck: true },
    turn: 'w',
    pieces: [
      { type: 'k', side: 'w', x: 0.8, y: 5.4 },
      { type: 'q', side: 'w', x: 1.5, y: 3.8 },
      { type: 'r', side: 'b', x: 3.6, y: 5.4 },
      { type: 'k', side: 'b', x: 5.7, y: 7.0 },
      { type: 'p', side: 'b', x: 4.4, y: 3.8 },
    ],
    solution: { k: 'l', i: 1, x: 5.7, y: 7.0 },
    decoys: [
      { k: 'l', i: 1, x: 4.4, y: 3.8 },
      { k: 'l', i: 0, x: 0.8, y: 6.6 },
    ],
    successText: 'Removed the check and pierced straight into Black’s king!',
    winCheck: (E, g) => g.st.over === 'w',
  },
];

function getPuzzle(id){
  return PUZZLES.find(p => p.id === id) || null;
}

return {
  PUZZLES,
  getPuzzle,
  puzzleParams,
  setupPuzzleGame,
  findInitialOverlap,
  evaluatePuzzleLaunch,
};
});
