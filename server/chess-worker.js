// Thinks for simulated players in regular chess, on its own thread, so a long think never holds up anyone's game.
// In: {id, moves, opts}. Out: {id, move, score, ...} (see engine/chess-ai.js).
'use strict';
const { parentPort } = require('node:worker_threads');
const AI = require('../engine/chess-ai.js');
parentPort.on('message', d => {
  let out;
  try { out = AI.think(null, d.moves, d.opts); } catch (e) { out = { move: null, error: String(e && e.message || e) }; }
  parentPort.postMessage(Object.assign({ id: d.id }, out));
});
