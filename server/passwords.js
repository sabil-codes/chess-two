// Scrambling and checking passwords in a separate thread: each one takes about a tenth of a second of pure work, and on
// the main thread that would freeze every live game.
'use strict';
const { Worker, isMainThread, parentPort } = require('node:worker_threads');

if (!isMainThread){
  const bcrypt = require('bcryptjs');
  parentPort.on('message', ({ id, password, hash }) => {
    try { parentPort.postMessage({ id, result: hash === undefined ? bcrypt.hashSync(password, 10) : bcrypt.compareSync(password, hash) }); }
    catch (e) { parentPort.postMessage({ id, error: e.message }); }
  });
} else {
  const MAX_WAITING = 200;
  let worker = null, n = 0;
  const waiting = new Map(); // id -> {ok, no}
  function start(){
    const w = worker = new Worker(__filename);
    const fail = e => { if (worker !== w) return; worker = null; for (const p of waiting.values()) p.no(e); waiting.clear(); };
    w.on('message', ({ id, result, error }) => {
      const p = waiting.get(id); if (!p) return;
      waiting.delete(id); if (!waiting.size) w.unref(); // an idle worker never keeps the program running
      if (error) p.no(new Error(error)); else p.ok(result);
    });
    w.on('error', fail); w.on('exit', () => fail(new Error('the password worker stopped')));
  }
  const ask = job => new Promise((ok, no) => {
    if (waiting.size >= MAX_WAITING) return no(new Error('too many passwords waiting'));
    if (!worker) start();
    const id = ++n; waiting.set(id, { ok, no }); worker.ref(); worker.postMessage(Object.assign({ id }, job));
  });
  module.exports = { hash: password => ask({ password }), matches: (password, hash) => ask({ password, hash: String(hash) }) };
}
