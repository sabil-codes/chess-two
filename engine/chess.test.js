// Regular chess rules (engine/chess.js). The perft counts are the standard published ones: the number of ways the first
// few moves can go from six well-known positions, which come out wrong if any rule is wrong.
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./chess.js');

const PERFT = [
  ['the starting position', C.START, [20, 400, 8902, 197281]],
  ['castling, pins and en passant', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['en passant that uncovers check', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238, 674624]],
  ['promotions under fire', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467, 422333]],
  ['promotion with castling rights lost', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ['a crowded middlegame', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890]],
];
for (const [what, fen, counts] of PERFT) test('perft: ' + what, () => {
  counts.forEach((n, i) => assert.equal(C.perft(fen, i + 1), n, 'depth ' + (i + 1)));
});

const play = (moves, fen) => { const g = C.create(fen); for (const m of moves.split(' ')) assert.ok(g.move(m), m + ' is legal in ' + g.fen()); return g; };

test('checkmate, stalemate and check', () => {
  const g = play('f3 e5 g4 Qh4');
  assert.deepEqual([g.status().winner, g.status().code], ['b', 'checkmate']);
  assert.equal(g.list[3].san, 'Qh4#');
  assert.equal(g.move('a3'), null, 'no moves after the end');
  assert.deepEqual(g.moves(), []);
  const s = C.create('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.deepEqual([s.status().winner, s.status().code], ['draw', 'stalemate']);
  assert.equal(play('e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7').list[6].san, 'Qxf7#');
});

test('castling: not through check, not in check, not after the king or rook moved', () => {
  const can = (fen, m) => C.create(fen).moves('e1').some(x => x.uci === m);
  assert.ok(can('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1') && can('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1c1'));
  assert.ok(!can('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1g1'), 'through an attacked square');
  assert.ok(can('1r2k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1c1'), 'the rook may cross an attacked square');
  assert.ok(!can('4r1k1/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1g1'), 'out of check');
  assert.ok(!can('4k3/8/8/8/8/8/8/RN2K2R w KQ - 0 1', 'e1c1'), 'past a piece');
  const g = play('Rh2 Kd7 Rh1 Ke7', '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  assert.ok(!g.moves('e1').some(x => x.uci === 'e1g1') && g.moves('e1').some(x => x.uci === 'e1c1'));
  const c = play('O-O', '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  assert.equal(c.get('f1').type + c.get('g1').type, 'rk');
});

test('en passant only on the very next move; promotion to any piece', () => {
  const g = play('e4 a6 e5 d5');
  assert.ok(g.moves('e5').some(m => m.uci === 'e5d6'));
  const r = g.move('exd6'); assert.ok(r.ep); assert.equal(g.get('d5'), null);
  assert.ok(!play('e4 a6 e5 d5 a3 a5').moves('e5').some(m => m.uci === 'e5d6'), 'too late');
  const p = C.create('8/P6k/8/8/8/8/7K/8 w - - 0 1');
  assert.deepEqual(p.moves('a7').map(m => m.promo).sort(), ['b', 'n', 'q', 'r']);
  assert.equal(p.move('a7a8'), null, 'a promotion needs a piece');
  assert.equal(p.move('a8=N').san, 'a8=N');
  assert.equal(p.get('a8').type, 'n');
});

test('draws: third repetition, fifty moves, not enough pieces', () => {
  const g = play('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1'); assert.equal(g.status().over, false);
  g.move('Ng8'); assert.equal(g.status().code, 'repetition');
  // the first time round the king could still castle, so it is not the same position
  const k = play('Kf1 Kf8 Ke1 Ke8 Kf1 Kf8 Ke1 Ke8', 'r3k3/8/8/8/8/8/8/4K2R w K - 0 1'); assert.equal(k.status().over, false);
  const f = C.create('4k3/8/8/8/8/8/4P3/4K2R w - - 99 80'); f.move('Rh2'); assert.equal(f.status().code, 'fifty');
  const m = C.create('6k1/5ppp/8/8/8/8/8/R3K3 w - - 99 80'); m.move('Ra8'); assert.equal(m.status().code, 'checkmate', 'mate on the fiftieth move wins');
  const dead = fen => C.create(fen).status().code;
  assert.equal(dead('4k3/8/8/8/8/8/8/4K3 w - - 0 1'), 'material');
  assert.equal(dead('4k3/8/8/8/8/8/8/4KN2 w - - 0 1'), 'material');
  assert.equal(dead('4kb2/8/8/8/8/8/8/2B1K3 w - - 0 1'), 'material', 'bishops on the same colour');
  assert.equal(dead('2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1'), '');
  assert.equal(dead('4k3/8/8/8/8/8/8/4KNN1 w - - 0 1'), '');
  assert.equal(dead('4k3/p7/8/8/8/8/8/4KN2 w - - 0 1'), '');
});

test('who can still win on time', () => {
  const g = C.create('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1');
  assert.equal(g.canMate('w'), true); assert.equal(g.canMate('b'), false);
  assert.equal(C.create('3qk3/8/8/8/8/8/8/4KN2 w - - 0 1').canMate('w'), false);
  assert.equal(C.create('3rk3/8/8/8/8/8/8/4KN2 w - - 0 1').canMate('w'), true);
});

test('notation: twins, loose input, FEN, undo and PGN', () => {
  assert.equal(C.create('4k3/8/8/8/8/8/4K3/R6R w - - 0 1').move('a1d1').san, 'Rad1');
  assert.equal(C.create('R3k3/8/8/8/8/8/4K3/R7 w - - 0 1').move('a1a4').san, 'R1a4');
  assert.equal(C.create('4k3/8/8/8/Q6Q/8/4K3/7Q w - - 0 1').move('h4e4').san, 'Qh4e4+');
  const g = play('e4 E5 nf3 Nc6 Bb5 a6 bxc6 dxc6 0-0');
  assert.equal(g.list.map(m => m.san).join(' '), 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O');
  assert.equal(g.fen(), 'r1bqkbnr/1pp2ppp/p1p5/4p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 1 5');
  assert.match(g.pgn({ White: 'A "quoted" name' }), /\[White "A \\"quoted\\" name"\][\s\S]*1\. e4 e5 2\. Nf3 Nc6 3\. Bb5 a6 4\. Bxc6 dxc6 5\. O-O \*/);
  while (g.undo());
  assert.equal(g.fen(), C.START);
  for (const bad of ['', 'x', 'e5', 'Ke2', 'e2e5', null, undefined, {}, 'O-O']) assert.equal(g.move(bad), null, String(bad));
  for (const fen of ['', 'nope', '8/8/8/8/8/8/8/8 w - - 0 1', '4k3/8/8/8/8/8/8/4K2P w - - 0 1', '4k3/8/8/8/8/8/8/K3R3 w - - 0 1']) assert.throws(() => C.create(fen), /Bad position/);
});
