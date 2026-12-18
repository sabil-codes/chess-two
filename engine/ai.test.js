// AI tactical, positional, and real-time tests: node --test engine/
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');
const AI = require('./ai.js');

function place(list, over = {}){
  const g = E.createGame({ params: E.cleanParams(Object.assign({ timing: 'turns' }, over)), seed: 1 });
  g.setup(); g.pieces.length = 0;
  for (const [t, s, x, y] of list) g.add(t, s, x, y);
  g.st.running = true; g.st.turn = 'w'; g.st.phase = 'aim';
  return g;
}

test('AI SEE & defended pieces: refuses trading a queen for a defended pawn', () => {
  const g = place([
    ['k', 'w', 0.5, 7.5], ['k', 'b', 7.5, 0.5],
    ['q', 'w', 3.5, 5.5], ['p', 'b', 3.5, 2.5], ['r', 'b', 6.5, 2.5],
    ['b', 'b', 1.5, 6.5],
  ]);
  const res = AI.chooseBestTurnMove(E, g, 'w', 'hard', { recent: [] });
  assert.ok(res.best, 'finds a legal move');
  assert.ok(!(res.best.p.type === 'q' && res.best.caps.some(c => c.type === 'p')),
    'must not capture pawn defended by black rook with the white queen');
});

test('AI factors defended friendly pieces: moves to defend or rescue a hanging teammate', () => {
  // White knight at (4.5, 4.5) is attacked by black rook at (4.5, 1.5) and unguarded;
  // White rook at (1.5, 4.5) or bishop at (2.5, 6.5) can cover (4.5, 4.5) while keeping pieces safe.
  const g = place([
    ['k', 'w', 0.5, 7.5], ['k', 'b', 7.5, 0.5],
    ['n', 'w', 4.5, 4.5], ['p', 'w', 3.5, 6.5],
    ['r', 'w', 0.5, 6.5],
    ['r', 'b', 4.5, 1.5],
  ]);
  g.pieces.forEach(p => { p.moved = true; });
  const wr = g.pieces[4], wn = g.pieces[2];
  const rescue = g.aimAt(wr, 0.5, 4.5); // lines up along rank 4.5 to guard knight (4.5, 4.5)
  const passive = g.aimAt(wr, 1.5, 6.5);
  const ctx = AI.analyzePosition(E, g, 'w');
  assert.ok(ctx.hanging.has(wn), 'white knight is identified as hanging');
  const sRescue = AI.scoreMove(E, g, rescue, 'w', AI.levelConfig('hard'), ctx);
  const sPassive = AI.scoreMove(E, g, passive, 'w', AI.levelConfig('hard'), ctx);
  assert.ok(sRescue > sPassive + 0.5, `guarding hanging knight (${sRescue.toFixed(2)}) scores above passive move (${sPassive.toFixed(2)})`);
});

test('AI spots checkmate-in-1 on the board edge and does not throw phantom mate scores', () => {
  const g = place([
    ['k', 'w', 7.5, 7.5], ['k', 'b', 0.5, 0.5],
    ['r', 'w', 7.5, 1.5], ['r', 'w', 6.5, 3.5],
  ], { captureLine: 1 });
  const res = AI.chooseBestTurnMove(E, g, 'w', 'hard', { recent: [] });
  assert.ok(res.best, 'finds mating move');
  assert.ok(res.bs > 5000, `hard AI recognizes back-rank checkmate (${res.bs})`);
  g.launch(res.best.p, res.best);
  for (let i = 0; i < 300 && !g.st.over; i++) g.update(E.TICK);
  assert.equal(g.st.over, 'w');
});

test('AI real-time mode dodges incoming projectiles and escapes check countdowns', () => {
  const g = place([
    ['k', 'w', 7.5, 7.5], ['k', 'b', 0.5, 0.5],
    ['r', 'w', 4.5, 6.5], ['q', 'b', 4.5, 2.5],
  ], { timing: 'realtime', energyStart: 10, checkTime: 3.0 });
  g.st.count = 0;
  // White rook fires straight at Black queen!
  const wr = g.pieces[2], bq = g.pieces[3];
  const shot = g.aimAt(wr, bq.x, bq.y);
  g.launch(wr, shot);
  g.update(E.TICK);
  const dodge = AI.decideRealtime(E, g, 'b', 'hard', { recent: [], idle: 0 });
  assert.ok(dodge && dodge.p === bq && Math.abs(dodge.ex - 4.5) > 0.6, 'black queen dodges off the incoming rook file');
});

test('AI runs within responsive per-turn latency across all 4 levels', () => {
  for (const mode of ['easy', 'normal', 'hard', 'master']) {
    const g = E.createGame({ params: E.cleanParams({ timing: 'turns' }), seed: 3 });
    g.setup(); g.st.running = true; g.beginTurn('b');
    const t0 = performance.now();
    const res = AI.chooseBestTurnMove(E, g, 'b', mode, { recent: [] });
    const dt = performance.now() - t0;
    assert.ok(res.best, `${mode} selects a valid opening move`);
    assert.ok(dt < 450, `${mode} opening search finished in ${dt.toFixed(1)} ms`);
  }
});

test('chooseBestTurnMove with master level does not mutate game state', () => {
  const g = place([
    ['k', 'w', 0.5, 7.5], ['k', 'b', 7.5, 0.5],
    ['q', 'w', 3.5, 5.5], ['p', 'b', 3.5, 2.5],
  ]);
  const before = {
    pieces: g.pieces.map(p => ({ type: p.type, side: p.side, x: p.x, y: p.y, alive: p.alive })),
    turn: g.st.turn,
    tick: g.st.tick,
  };
  const res = AI.chooseBestTurnMove(E, g, 'w', 'master', { recent: [] });
  assert.deepStrictEqual(g.pieces.map(p => ({ type: p.type, side: p.side, x: p.x, y: p.y, alive: p.alive })), before.pieces, 'pieces coordinates and alive flags unchanged');
  assert.equal(g.st.turn, before.turn, 'turn unchanged');
  assert.equal(g.st.tick, before.tick, 'tick unchanged');
});

test('chooseBestTurnMove with noSelfCheck rejects unsafe king capture', () => {
  // White king at (0.5, 7.5), Black rook at (0.5, 1.5) attacks file 0.5.
  // White queen at (0.5, 5.5) can capture black pawn at (0.5, 2.5), exposing king.
  // White rook at (1.5, 5.5) can move safely.
  const g = place([
    ['k', 'w', 0.5, 7.5], ['k', 'b', 7.5, 0.5],
    ['q', 'w', 0.5, 5.5], ['p', 'b', 0.5, 2.5],
    ['r', 'w', 1.5, 5.5],
  ]);
  const res = AI.chooseBestTurnMove(E, g, 'w', 'hard', { recent: [], noSelfCheck: true });
  assert.ok(res.best, 'finds a legal move');
  const unsafeQueenCap = g.pieces.find(p => p.type === 'q' && p.side === 'w');
  assert.notEqual(res.best.p, unsafeQueenCap, 'AI rejects queen capture that exposes king');
});

test('LEVELS config enforces monotonic depth and budgetMs', () => {
  const levels = ['easy', 'normal', 'hard', 'master'];
  let prevDepth = -1, prevBudget = -1;
  for (const name of levels) {
    const cfg = AI.levelConfig(name);
    assert.ok(cfg.depth >= prevDepth, `${name} depth (${cfg.depth}) >= previous (${prevDepth})`);
    assert.ok(cfg.budgetMs >= prevBudget, `${name} budgetMs (${cfg.budgetMs}) >= previous (${prevBudget})`);
    prevDepth = cfg.depth;
    prevBudget = cfg.budgetMs;
  }
});
