// Playing with no connection: the service worker, and the list of files it saves. See "Offline" in AGENTS.md.
//   GET /sw.js                  the worker (server/offline-worker.js), or, when switched off, one that removes itself
//   GET /offline.json           {version, pages, files, heavy}: everything the saved pages need, or {off: true}
//   GET /offline/rules.json     the official rules, /offline/puzzles.json the positions (no answers): the same for everybody
//   GET /offline/judge.js?v=    judges a try at a puzzle on the player's device, made from the server's own files
// The switch is a file, looked at on every request, so no restart is needed: node tools/offline.js off | on | status
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const { TIERS } = require('../engine/puzzles.js');
const { getOfficial } = require('./rules.js');
const { publicList } = require('./puzzles.js');

const SWITCH = path.join(__dirname, '..', 'data', 'offline-off');
// address -> file. /offline is what every other page turns into without a connection.
const PAGES = { '/chess-two/': 'chess-two/index.html', '/chess': 'site/chess.html', '/puzzles': 'site/puzzles.html', '/offline': 'site/offline.html' };
// big, and needed only for 3D and clips (or, for the weekly boss, of no use without a connection): saved once the player's own visits have loaded them, never up front
const HEAVY = /^\/(?:vendor\/|board3d|pieces3d|arena3d|fight3d|motion3d|landing3d|clip-video|mp4|boss)/;
const NEVER = 'no-store, no-cache, max-age=0'; // the worker and the list must reach a browser fresh, through any proxy

const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);
const REMOVE = `// Offline play is switched off: forget everything saved here and go away.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('squareless-')) await caches.delete(k);
  await self.registration.unregister();
})()));
`;

// The puzzle judge for browsers: server/puzzle-solver.js and server/puzzle-judge.js as they are, on top of the engine files
// the page already has. Neither holds an answer; those are in puzzle-data.js and puzzle-proof.js, which never leave the server.
let judge = null;
function judgeScript(){
  if (judge) return judge;
  const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
  const body = `(() => {
const have = { '../engine/engine.js': window.ChessTwoEngine, '../engine/puzzles.js': window.ChessTwoPuzzles }, code = {
'./puzzle-solver.js': (module, exports, require) => {${read('puzzle-solver.js')}
},
'./puzzle-judge.js': (module, exports, require) => {${read('puzzle-judge.js')}
} };
const require = n => { if (!have[n]){ const m = { exports: {} }; code[n](m, m.exports, require); have[n] = m.exports; } return have[n]; };
window.SquarelessPuzzleJudge = require('./puzzle-judge.js');
})();
`;
  return judge = { body, hash: sha(body) };
}

// Every versioned file a page or script names. The game page and site.js load scripts by name, so quoted names count too.
function named(text, v){
  const out = new Set();
  for (const m of text.matchAll(/(?:src|href)="(?:\.\.)?(\/[^"?]+)\?v=/g)) if (v[m[1]]) out.add(m[1]);
  for (const m of text.matchAll(/url\((\/fonts\/chakra-petch-latin-\d+\.woff2)\?v=/g)) out.add(m[1]); // other alphabets fall back to the system's font
  for (const m of text.matchAll(/'\/?([\w/-]+\.js)'/g)) if (v['/' + m[1]]) out.add('/' + m[1]);
  return out;
}

function offlineRouter(root, assets, db, opts = {}){
  const flag = opts.offlineSwitch || SWITCH, off = () => fs.existsSync(flag);
  const r = express.Router();
  const rules = () => JSON.stringify({ turns: getOfficial(db, 'turns'), realtime: getOfficial(db, 'realtime') });
  const puzzles = () => JSON.stringify({ tiers: TIERS, puzzles: publicList() });

  let made = 0, list = null;
  function pack(){
    if (list && Date.now() - made < 2000) return list;
    const v = assets.versions(), files = new Set(), pages = {};
    const add = names => { for (const n of names) if (!HEAVY.test(n)) files.add(n); };
    for (const [url, file] of Object.entries(PAGES)){
      const p = assets.page(path.join(root, file)); pages[url] = p.hash;
      add(named(p.html.replace(/window\.C2V=[^\n]*/, ''), v)); // not the page's list of every script there is
    }
    add(named(fs.readFileSync(path.join(root, 'site', 'site.js'), 'utf8'), v));
    add(['/sounds/index.js', '/music/index.js', '/voices/index.js'].filter(u => v[u]));
    // what the scripts load by themselves (avatar3d.js its clothes, say) is kept once used, like the big ones
    const more = new Set(Object.keys(v).filter(u => HEAVY.test(u)));
    for (const set of [files, more]) for (const u of set) if (/\.js$/.test(u)) for (const n of named(fs.readFileSync(assets.fileOf(u), 'utf8'), v)) if (!files.has(n)) more.add(n);
    const later = [...more].sort();
    const out = { pages, files: [...files].sort().map(u => `${u}?v=${v[u]}`), heavy: later.map(u => `${u}?v=${v[u]}`),
      data: { '/offline/rules.json': sha(rules()), '/offline/puzzles.json': sha(puzzles()) } };
    out.files.push('/offline/judge.js?v=' + judgeScript().hash);
    made = Date.now();
    return list = Object.assign({ version: sha(JSON.stringify(out)) }, out);
  }

  const js = (res, body) => res.set({ 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': NEVER }).send(body);
  r.get('/sw.js', (req, res) => js(res, off() ? REMOVE : fs.readFileSync(path.join(__dirname, 'offline-worker.js'), 'utf8')));
  r.get('/offline.json', (req, res) => res.set('Cache-Control', NEVER).json(off() ? { off: true } : pack()));
  const json = make => (req, res) => res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' }).send(make());
  r.get('/offline/rules.json', json(rules));
  r.get('/offline/puzzles.json', json(puzzles));
  r.get('/offline/judge.js', (req, res) => { const j = judgeScript();
    res.set({ 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': req.query.v === j.hash ? 'public, max-age=31536000, immutable' : 'no-cache' }).send(j.body); });
  return r;
}

module.exports = { offlineRouter, judgeScript, SWITCH };
