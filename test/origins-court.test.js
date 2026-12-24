// The playable court in "Without End" (site/origins/court.js): the film holds on Anant's board, you play his game as the king with
// the real rules and the real computer, a finger on the picture lands where it should on the board, and after a few moves the king
// sweeps the men off the table and the film goes on. Watching instead does the same at once.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../engine/engine.js'), AI = require('../engine/ai.js'), C = require('../site/origins/court.js'), AT = require('../site/origins/places.js'), F = require('../site/origins/film.js');
const W = 1280, H = 720;
const film = { place: () => ({ x: 0, y: 0, w: W, h: H, band: false }), pic(c, name){ c.drawImage({ id: name }, 0, 0, 1, 1); }, glow(){}, shade(){}, wash(){}, motes(){}, vignette(){}, grain(){}, edges(){} };
function ctx(log){ return new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { if (k === 'drawImage'){ log.push(a[0].id); a.slice(1).forEach(v => assert.ok(Number.isFinite(v), 'drawImage got ' + v)); } }, set: (o, k, v) => { o[k] = v; return true; } }); }
const images = { court2_empty: { id: 'empty' } }; for (const s of 'wb') for (const t of 'kqrbnp') images['courtmen_' + t + s] = { id: t + s };
const make = o => C.create(Object.assign({ film, images, places: AT, E, AI }, o));
function run(G, c, sec, until){ for (let i = 0; i < sec * 20; i++){ G.draw(c, W, H, .05); if (until && until()) return true; } return false; }

test('the film knows the court: its pictures are listed, and it starts after Anant answers the king', () => {
  for (const n of ['court2_empty'].concat(Object.keys(images).filter(n => n !== 'court2_empty'))) assert.ok(F.ART.includes(n), n);
  const a1 = F.LINES.find(l => l.id === 'a1'), k3 = F.LINES.find(l => l.id === 'k3'); assert.ok(C.AT > a1.t + a1.d && C.AT < k3.t, 'between "Wherever you stop" and "It is too complicated"');
  assert.ok(AT.court2 && AT.court2.board && AT.courtmen && AT.courtmen.men, 'where the board and the men are on the pictures');
});

test('a finger on the picture finds the same place on the board', () => {
  const pl = C.plane(AT.court2.board);
  for (const [x, y] of [[.5, .5], [4, 4], [7.5, 7.5], [1.2, 6.3], [6.8, 2.1]]){ const s = pl.to(x, y), b = pl.from(s[0], s[1]); assert.ok(Math.hypot(b[0] - x, b[1] - y) < 1e-6, [x, y, b]); assert.ok(s[2] > 0); }
  const near = pl.to(4, 7.5), far = pl.to(4, .5); assert.ok(near[1] > far[1] && near[2] < far[2], 'White sits nearest the camera');
});

test('you play three moves as the king, Anant answers each, then the king loses his temper and the film goes on', () => {
  let ended = 0; const G = make({ onEnd: () => ended++ }), log = [], c = ctx(log), pl = C.plane(AT.court2.board), px = (x, y) => { const s = pl.to(x, y); return [s[0] * W, s[1] * H]; };
  assert.ok(G, 'the court starts'); assert.ok(run(G, c, 3, () => G.state === 'play'));
  const ready = () => G.game.st.turn === 'w' && G.game.st.phase === 'aim' && !G.game.anyMoving();
  for (let m = 0; m < C.MOVES; m++){
    assert.ok(run(G, c, 20, ready) || ready(), 'your turn ' + m);
    const pawn = G.game.pieces.find(p => p.alive && p.side === 'w' && p.type === 'p' && !p.moved && p.rest === 0), from = px(pawn.x, pawn.y), to = px(pawn.x, pawn.y - 1.6);
    assert.equal(G.down(...from), true, 'picks up a pawn'); G.move(...to); assert.equal(G.up(...to), true, 'throws it'); assert.equal(G.moves, m + 1);
    if (m < C.MOVES - 1) assert.ok(run(G, c, 20, () => G.game.st.turn === 'b') && run(G, c, 20, ready), 'Anant answers');
  }
  assert.ok(run(G, c, 25, () => G.state === 'crash'), 'the king sweeps the board'); assert.equal(ended, 0);
  assert.ok(run(G, c, 4, () => ended === 1)); assert.equal(G.state, 'out'); assert.ok(log.some(n => /^[kqrbnp][wb]$/.test(n)) && log.includes('court2_empty'));
  assert.equal(G.down(...px(4, 6.5)), false, 'nothing to pick up once it is over');
});

test('watching instead, or doing nothing, ends it too; and without its pictures the film simply goes on', () => {
  let ended = 0; const G = make({ onEnd: () => ended++ }), c = ctx([]); run(G, c, 2); G.skip(); assert.ok(run(G, c, 4, () => ended === 1));
  let e2 = 0; const G2 = make({ onEnd: () => e2++ }); assert.ok(run(G2, c, 40, () => e2 === 1), 'an idle king loses patience');
  assert.equal(make({ images: {} }), null); assert.equal(make({ AI: null }), null);
});
