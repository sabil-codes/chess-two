// A private side game: a pixel-art animal rescue the admin made for one person. Only the admin and the accounts the
// admin lets in can see any of it. For everyone else every address here answers exactly as an address that does not
// exist (the 8-bit 404 page, or the API's JSON 404), and no page, menu or script on the site mentions it.
//   GET  /zoo, /zoo/<file>              the game's files (zoo/), never kept by anything in between
//   GET  /api/zoo/state                 {state, board, keeper, admin, now}: the saved zoo, moved on to now
//   POST /api/zoo/act {type, ...}       one thing the keeper does (zoo/sim.js act); answers {ok, error?, said?, state, ...}
//   GET  /api/zoo/access                admin: who else has it {people: [{user_id, username, keeper_name}]}
//   POST /api/zoo/access {username, name}  admin: let an account in; name is what the title calls them
//   POST /api/zoo/access/remove {user_id}  admin: take it away again (their saved zoo is kept)
// The server decides every change: the page only shows what this sends back.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { tx } = require('./db.js');
const { csp } = require('./assets.js');
const Z = require('../zoo/sim.js');

const DIR = path.join(__dirname, '..', 'zoo');
const JS = 'text/javascript; charset=utf-8';
// every file the game loads, one to a line: a name missing here answers 404
const FILES = {
  'index.html': 'text/html; charset=utf-8',
  'zoo.css': 'text/css; charset=utf-8',
  'places.js': JS,
  'places-music.js': JS,
  'places-art.js': JS,
  'places-things.js': JS,
  'places-scenes.js': JS,
  'places-page.js': JS,
  'places.css': 'text/css; charset=utf-8',
  'sim.js': JS,
  'sprites.js': JS,
  'keeper.js': JS,
  'art-list.js': JS,
  'portraits.js': JS,
  'music.js': JS,
  'music-places.js': JS,
  'music-minis.js': JS,
  'music-holidays.js': JS,
  'music-chapters.js': JS,
  'scenes.js': JS,
  'mini.js': JS,
  'mini-bath.js': JS,
  'mini-dinner.js': JS,
  'mini-fetch.js': JS,
  'mini-medicine.js': JS,
  'mini-lullaby.js': JS,
  'mini-hide.js': JS,
  'mini.css': 'text/css; charset=utf-8',
  'story-people.js': JS,
  'story-letters.js': JS,
  'story-scenes.js': JS,
  'story-ui.js': JS,
  'story.css': 'text/css; charset=utf-8',
  'game.js': JS,
};
const TITLE_NAME = 'Hanan'; // whose zoo it is, unless the admin gave this account another name
const PRIVATE = 'private, no-store';

function zooRouter(db, opts = {}){
  const now = opts.now || Date.now;
  const r = express.Router();
  const grant = uid => db.prepare('SELECT keeper_name FROM zoo_access WHERE user_id = ?').get(uid);
  // who may see it: a signed-in account (not a guest, not a simulated player) that is the admin or was let in
  function allowed(req){
    const u = req.user;
    if (!u || u.is_guest || u.is_bot) return false;
    return !!u.is_admin || !!grant(u.id);
  }
  // not allowed: carry on as if this router were not here, so the answer is the site's usual 404
  const gate = (req, res, next) => allowed(req) ? next() : next('router');
  const keeperOf = u => { const row = grant(u.id), n = (row && row.keeper_name) || TITLE_NAME; return n.charAt(0).toUpperCase() + n.slice(1); };

  function load(u, t){
    const row = db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(u.id);
    let s = null;
    if (row) try { s = JSON.parse(row.state); } catch (e) { s = null; }
    if (!Z.valid(s)) s = Z.newState(t, keeperOf(u));
    return s;
  }
  const save = (uid, s, t) => db.prepare('INSERT INTO zoo_saves (user_id, state, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at').run(uid, JSON.stringify(s), t);
  const answer = (req, s, t, extra) => Object.assign({ state: s, board: Z.rescueBoard(s, t), keeper: keeperOf(req.user), admin: !!req.user.is_admin, now: t }, extra);

  // Two things Express answers by itself, before any gate, and only where a route exists: an address it cannot decode
  // (/zoo/%zz, a 400) and OPTIONS (the list of methods). Both go on to the usual 404 instead.
  r.use((req, res, next) => {
    let bad = req.method === 'OPTIONS'; try { decodeURIComponent(req.path); } catch (e) { bad = true; }
    bad ? next('router') : next();
  });

  // ---------- the files ----------
  r.get(['/zoo', '/zoo/', '/zoo/:file'], gate, (req, res, next) => {
    const name = req.params.file || 'index.html';
    if (!Object.prototype.hasOwnProperty.call(FILES, name)) return next('router');
    let body; try { body = fs.readFileSync(path.join(DIR, name)); } catch (e) { return next('router'); }
    res.set({ 'Content-Type': FILES[name], 'Cache-Control': PRIVATE, 'X-Robots-Tag': 'noindex, nofollow' });
    if (name.endsWith('.html')) res.set('Content-Security-Policy', csp(body.toString('utf8')));
    res.send(body);
  });

  // the painted portraits (zoo/portraits.js): only names of this shape, only from zoo/art/
  r.get('/zoo/art/:pic', gate, (req, res, next) => {
    const m = /^(?:[a-z][a-z0-9]{1,23}|mix-[0-9a-f]{8})-[012]\.(webp|jpg)$/.exec(req.params.pic);
    let body; try { body = m && fs.readFileSync(path.join(DIR, 'art', m[0])); } catch (e) { body = null; }
    if (!body) return next('router');
    res.set({ 'Content-Type': m[1] === 'webp' ? 'image/webp' : 'image/jpeg', 'Cache-Control': PRIVATE, 'X-Robots-Tag': 'noindex, nofollow' }).send(body);
  });

  // ---------- the game ----------
  r.get('/api/zoo/state', gate, (req, res) => {
    const t = now();
    const s = tx(db, () => { const s = load(req.user, t); Z.tick(s, t); save(req.user.id, s, t); return s; });
    res.set('Cache-Control', PRIVATE).json(answer(req, s, t));
  });
  r.post('/api/zoo/act', gate, (req, res) => {
    const t = now(), a = req.body;
    if (!a || typeof a !== 'object' || Array.isArray(a) || typeof a.type !== 'string') return res.status(400).json({ error: 'That request could not be read.' });
    const out = tx(db, () => {
      const s = load(req.user, t), result = Z.act(s, a, t, { admin: !!req.user.is_admin });
      save(req.user.id, s, t); // time moved on either way
      return { s, result };
    });
    res.set('Cache-Control', PRIVATE).status(out.result.ok ? 200 : 400).json(answer(req, out.s, t, out.result));
  });

  // ---------- who else may play (the admin only) ----------
  const adminOnly = (req, res, next) => req.user && req.user.is_admin && !req.user.is_guest ? next() : next('router');
  r.get('/api/zoo/access', adminOnly, (req, res) => {
    const people = db.prepare('SELECT a.user_id, u.username, a.keeper_name FROM zoo_access a JOIN users u ON u.id = a.user_id ORDER BY a.granted_at').all();
    res.set('Cache-Control', PRIVATE).json({ people });
  });
  r.post('/api/zoo/access', adminOnly, (req, res) => {
    const b = req.body || {}, name = typeof b.username === 'string' ? b.username.trim() : '';
    const keeper = typeof b.name === 'string' ? b.name.replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 24) : '';
    if (!name || name.length > 40) return res.status(400).json({ error: 'Type their username.' });
    const u = db.prepare('SELECT id, username FROM users WHERE lower(username) = lower(?) AND is_guest = 0 AND is_bot = 0').get(name);
    if (!u) return res.status(404).json({ error: 'No account has that username.' });
    db.prepare('INSERT INTO zoo_access (user_id, keeper_name, granted_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET keeper_name = excluded.keeper_name').run(u.id, keeper, now());
    res.json({ ok: true, user_id: u.id, username: u.username });
  });
  r.post('/api/zoo/access/remove', adminOnly, (req, res) => {
    const id = req.body && req.body.user_id;
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'That request could not be read.' });
    db.prepare('DELETE FROM zoo_access WHERE user_id = ?').run(id);
    res.json({ ok: true });
  });
  return r;
}

module.exports = { zooRouter };
