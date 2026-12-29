// A private side game: a pixel-art animal rescue the admin made for one person. Only the admin and the accounts the
// admin lets in can see any of it. For everyone else every address here answers exactly as an address that does not
// exist (the 8-bit 404 page, or the API's JSON 404), and no page, menu or script on the site mentions it.
//   GET  /zoo, /zoo/<file>              the game's files (zoo/), never kept by anything in between
//   GET  /zoo/all.js, /zoo/all.css      all of the page's scripts, and all of its styles, in one go; the browser may keep them, but asks each time
//   GET  /zoo/home.webmanifest         what a phone's home screen needs to know, with its icons inside (zoo/home.js)
//   GET  /zoo/voices/list.json, /zoo/voices/<kind>-<hello|happy|need>-<n>.m4a   sounds somebody recorded for the animals. They are not in
//                                       the code: they lie in zoo-voices/ beside the database, on the machine the site runs on
//   GET  /api/zoo/state                 {state, board, keeper, admin, now}: the saved zoo, moved on to now
//   POST /api/zoo/act {type, ...}       one thing the keeper does (zoo/sim.js act); answers {ok, error?, said?, state, ...}
//   POST /api/zoo/talk {id, ask} or {id, say}   an animal answers: {talk: {line, feeling, mood, ...}, album: what it remembers}
//   POST /api/zoo/hear (a wave file)    what was said in it: {text}, or {none: why}; nothing of it is kept
//   GET  /api/zoo/post                  the postbox: who is at the other end, parcels waiting, parcels opened, own gate
//   POST /api/zoo/post/send {to, kind, item?, n?, note}   a gift: one a day each way, taken from the giver's zoo
//   POST /api/zoo/post/open {id}        opens a parcel, once
//   POST /api/zoo/gate {open}           lets the other keeper look round, or stops it
//   GET  /api/zoo/visit/<user id>       the other zoo, to look at: nothing is saved and its time does not move
//   GET  /api/zoo/photos, POST /api/zoo/photos {place, x, y, frame, caption, pets, me, stickers}, POST /api/zoo/photos/remove {id}
//   Both, for the admin, with the header x-zoo-try: a practice zoo that begins as a new player's does. It lives in memory only;
//   'new' starts it over. The admin's own zoo is not read or written.
//   Any of these with the header x-zoo-who (the account the page was opened by) answers 409 when somebody else is signed in now.
//   GET  /api/zoo/access                admin: who else has it {people: [{user_id, username, keeper_name, chapter, animals}]}; chapter 0: not opened yet
//   POST /api/zoo/access {username, name}  admin: let an account in; name is what the title calls them
//   POST /api/zoo/access/remove {user_id}  admin: take it away again (their saved zoo is kept)
//   POST /api/zoo/access/fresh {user_id}   admin: their zoo and scrapbook go, and they begin as a new player
// The server decides every change: the page only shows what this sends back.
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { createBrain } = require('./zoo-brain.js'); // talk: a small language model on this machine, when there is one
const { createEars, LIMIT: EARS } = require('./zoo-ears.js'); // talk: hearing her, on this machine
const { tx } = require('./db.js');
const { csp } = require('./assets.js');
const zlib = require('node:zlib');
const Z = require('../zoo/sim.js');
const Words = require('./zoo-words.js'); // word games: makes and checks every puzzle; its lists never leave the server
const Puz = require('../zoo/puz-make.js'); // little puzzles: makes them and checks the finished ones
const Home = require('../zoo/home.js'); // polish: the icon and the manifest for a home screen

const DIR = path.join(__dirname, '..', 'zoo');
const JS = 'text/javascript; charset=utf-8';
// every file the game loads, one to a line: a name missing here answers 404
const FILES = {
  'phone.js': JS, 'phone.css': 'text/css; charset=utf-8', // what iPhones do differently
  'index.html': 'text/html; charset=utf-8',
  'zoo.css': 'text/css; charset=utf-8',
  'places.js': JS,
  'mind-dsm.js': JS, 'mind.js': JS, 'mind-cases.js': JS, 'mind-cases2.js': JS, 'mind-cases3.js': JS, 'mind-deep.js': JS, 'mind-back.js': JS, 'mind-people.js': JS, 'mind-people2.js': JS, 'mind-people3.js': JS, 'mind-make.js': JS, 'mind-night.js': JS, 'mind-ui.js': JS, 'mind.css': 'text/css; charset=utf-8', // the listening room
  'monkey.js': JS, 'monkey-art.js': JS, 'monkey-films.js': JS, 'monkey-talk.js': JS, 'monkey-stage.js': JS, 'monkey-games.js': JS, 'monkey-thrills.js': JS, 'monkey-trip.js': JS, 'monkey-origin.js': JS, 'monkey-paint.js': JS, 'monkey-people.js': JS, 'monkey-music.js': JS, 'monkey-view.js': JS, 'monkey.css': 'text/css; charset=utf-8', // the monkey's side story
  'doc.js': JS, 'doc-pics.js': JS, 'doc-index.js': JS, 'doc-art.js': JS, 'doc-sound.js': JS, 'doc-ui.js': JS, 'doc.css': 'text/css; charset=utf-8', // Dr. Hanan's office
  'inventor-words.js': JS, 'inventor.js': JS, 'inventor-things.js': JS, 'inventor-art.js': JS, 'inventor-music.js': JS, 'inventor-films.js': JS, 'inventor-ui.js': JS, 'inventor.css': 'text/css; charset=utf-8', // the inventor
  'days-words.js': JS, 'days.js': JS, 'days-ui.js': JS, 'way.js': JS, 'share.js': JS, 'share-ui.js': JS, 'days.css': 'text/css; charset=utf-8', // what happens from day to day
  'places-music.js': JS,
  'places-art.js': JS,
  'places-things.js': JS,
  'places-scenes.js': JS,
  'places-page.js': JS,
  'places.css': 'text/css; charset=utf-8',
  'living.js': JS,
  'build-rules.js': JS, // house
  'talk-words.js': JS, // talk
  'feel.js': JS, 'feel-view.js': JS, 'feel.css': 'text/css; charset=utf-8', 'talk.js': JS,
  'talk-ear.js': JS,
  'talk-roses.js': JS,
  'talk-ui.js': JS,
  'talk.css': 'text/css; charset=utf-8',
  'sim.js': JS,
  'things.js': JS,
  'things-art.js': JS,
  'things-ui.js': JS,
  'crisp.js': JS, // world
  'world-art.js': JS,
  'world-places.js': JS, 'alg-art.js': JS, 'alg-places.js': JS, 'alg-house.js': JS, 'alg-out.js': JS,
  'world-things.js': JS,
  'world-keeper.js': JS,
  'world.js': JS,
  'world-play.js': JS,
  'world-life.js': JS,
  'layers.js': JS,
  'sprites.js': JS,
  'keeper.js': JS,
  'hd-pixel.js': JS, 'hd-parts.js': JS, 'hd-face.js': JS, 'hd-wear.js': JS, 'hd.js': JS, 'hd-live.js': JS, // the animals up close, in pixels
  'album.js': JS, 'album.css': 'text/css; charset=utf-8',
  'card.js': JS, 'side.js': JS, 'calm.css': 'text/css; charset=utf-8', // the sheet of one animal, the drawer in the yard
  'art-list.js': JS,
  'portraits.js': JS,
  'tones.js': JS, 'sounds.js': JS, 'beds.js': JS, 'cues.js': JS, 'place-sounds.js': JS, 'chatter.js': JS, // sound: instruments, effects, talking beeps
  'music.js': JS,
  'music-places.js': JS,
  'music-minis.js': JS,
  'music-holidays.js': JS, 'music-algeria.js': JS,
  'music-chapters.js': JS,
  'voices.js': JS,
  'scenes.js': JS,
  'keeper-face.js': JS,
  'mini.js': JS,
  'mini-art.js': JS,
  'mini-bath.js': JS,
  'mini-dinner.js': JS,
  'mini-fetch.js': JS,
  'mini-medicine.js': JS,
  'mini-lullaby.js': JS,
  'mini-hide.js': JS,
  'mini.css': 'text/css; charset=utf-8',
  'hall.js': JS, 'hall-art.js': JS, 'hall-ui.js': JS, 'hall.css': 'text/css; charset=utf-8', // the mess hall
  'trains.js': JS, 'trains-words.js': JS, 'trains-art.js': JS, 'trains-land.js': JS, 'trains-play.js': JS, 'trains-ui.js': JS, 'trains-sounds.js': JS, 'trains-music.js': JS, 'trains.css': 'text/css; charset=utf-8', // train journeys
  'wild.js': JS, 'wild-kinds.js': JS, 'wild-beasts.js': JS, 'wild-things.js': JS, 'wild-words.js': JS, 'wild-art.js': JS, 'wild-land.js': JS, 'wild-play.js': JS, 'wild-films.js': JS, 'wild-ui.js': JS, 'wild-sounds.js': JS, 'wild-music.js': JS, 'wild.css': 'text/css; charset=utf-8', // the mountain
  'words-art.js': JS, // pixel pictures for them
  'words.js': JS, // the Puzzles shelf and the word games
  'words-play.js': JS,
  'words-music.js': JS,
  'words.css': 'text/css; charset=utf-8',
  'puz-pics.js': JS, // the little puzzles
  'puz-art.js': JS,
  'puz-yarns.js': JS,
  'puz-make.js': JS,
  'puz-ui.js': JS,
  'puz-pic.js': JS,
  'puz-bed.js': JS,
  'puz-jam.js': JS,
  'puz-yarn.js': JS,
  'puz-quilt.js': JS,
  'puz-bake.js': JS,
  'puz.css': 'text/css; charset=utf-8',
  'story-people.js': JS,
  'story-letters.js': JS,
  'story-scenes.js': JS,
  'story-ui.js': JS,
  'story.css': 'text/css; charset=utf-8',
  'needs.js': JS,
  'first.js': JS, // first day
  'first-how.js': JS,
  'first.css': 'text/css; charset=utf-8',
  'settings.js': JS,
  'settings.css': 'text/css; charset=utf-8',
  'title.js': JS,
  'living-play.js': JS,
  'living-view.js': JS,
  'gifts.js': JS,
  'visit.js': JS,
  'photo.js': JS,
  'together.css': 'text/css; charset=utf-8',
  'build-art.js': JS, 'build.js': JS, 'build-plan.js': JS, 'build-out.js': JS, 'build.css': 'text/css; charset=utf-8', // house
  'game.js': JS,
};
const TITLE_NAME = 'Hanan'; // whose zoo it is, unless the admin gave this account another name
const PRIVATE = 'private, no-store';
// The two big files may stay in the player's own browser, which has to ask here every time before it uses them: 304 to whoever is let
// in, the usual 404 to anybody else, a new copy after an update. So a visit sends 2 KB instead of a megabyte (speed).
const ASK = 'private, no-cache';

// The page as a phone gets it: its fifty scripts and styles in two files, /zoo/all.js and /zoo/all.css, in the page's own order.
// Nothing here may be kept between visits, so without this every visit would wait for each of them again. zoo/index.html stays
// the one list, and every file still answers at its own address.
const TAG = { js: /<script src="\/zoo\/([\w.-]+)" defer><\/script>\n?/g, css: /<link rel="stylesheet" href="\/zoo\/([\w.-]+)">\n?/g };
let made = { stamp: '' };
function whole(){
  const stamp = ['index.html', ...Object.keys(FILES)].map(f => { try { return fs.statSync(path.join(DIR, f)).mtimeMs; } catch (e) { return 0; } }).join();
  if (made.stamp === stamp) return made;
  const html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'), names = kind => [...html.matchAll(TAG[kind])].map(m => m[1]).filter(f => Object.prototype.hasOwnProperty.call(FILES, f));
  const join = (kind, glue) => { const text = names(kind).map(f => fs.readFileSync(path.join(DIR, f), 'utf8')).join(glue); return { text, tag: crypto.createHash('sha1').update(text).digest('base64url').slice(0, 20) }; };
  let first = { js: '<script src="/zoo/all.js" defer></script>\n', css: '<link rel="stylesheet" href="/zoo/all.css">\n' }, page = html;
  for (const kind of ['js', 'css']) page = page.replace(TAG[kind], () => { const x = first[kind]; first[kind] = ''; return x; });
  return made = { stamp, page, js: join('js', '\n;\n'), css: join('css', '\n') };
}
const PACK = { br: t => zlib.brotliCompressSync(t, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: t.length } }), gzip: t => zlib.gzipSync(t) };
// the two big ones: squeezed once, on another thread, for squeezing them holds up every game on the site for half a second
const LATER = { br: (t, f) => zlib.brotliCompress(t, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: t.length } }, f), gzip: (t, f) => zlib.gzip(t, f) };
const squeezed = (all, enc) => all[enc] || (all[enc] = new Promise((ok, no) => LATER[enc](Buffer.from(all.text), (e, b) => e ? no(e) : ok(b))));
async function sendBig(req, res, all){
  const enc = req.acceptsEncodings('br') ? 'br' : req.acceptsEncodings('gzip') ? 'gzip' : null;
  res.vary('Accept-Encoding'); res.set('ETag', `W/"${all.tag}"`); if (req.fresh) return res.status(304).end(); if (!enc) return res.send(all.text);
  const body = await squeezed(all, enc); res.set('Content-Encoding', enc).send(body);
}
// text, squeezed as the browser likes it
function sendText(req, res, text){
  const enc = req.acceptsEncodings('br') ? 'br' : req.acceptsEncodings('gzip') ? 'gzip' : null;
  res.vary('Accept-Encoding'); if (!enc) return res.send(text);
  res.set('Content-Encoding', enc).send(PACK[enc](Buffer.from(text)));
}

function zooRouter(db, opts = {}){
  const now = opts.now || Date.now;
  const brain = opts.brain || createBrain({ file: opts.brainFile, now, key: process.env.CHESS_TWO_CHAT_KEY });
  const ears = opts.ears || createEars({ file: opts.earsFile, now });
  const r = express.Router();
  // The inventor's shown name is private, like the voices: one line of text in a file beside the database, on the machine the site runs on. Read
  // again when the file changes. Without it, or with anything odd in it, he is "the inventor". It leaves only behind the gate, with the zoo's state.
  const inventor = { at: -1, name: '' };
  function inventorName(){
    if (!opts.inventorFile) return ''; try { const at = fs.statSync(opts.inventorFile).mtimeMs; if (at !== inventor.at){ inventor.at = at; const t = fs.readFileSync(opts.inventorFile, 'utf8').slice(0, 200).split('\n')[0].trim(); inventor.name = /^[\p{L}\p{M}][\p{L}\p{M} .'\u2019-]{0,23}$/u.test(t) ? t : ''; } } catch (e) { inventor.at = -1; inventor.name = ''; }
    return inventor.name;
  }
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

  // first day: the admin's practice zoo (x-zoo-try), kept here and nowhere else
  const practice = new Map(), trying = req => !!(req.user.is_admin && req.get('x-zoo-try'));
  // a page left open while somebody else signed in on the same device must not touch the new person's zoo
  const same = (req, res, next) => { const w = req.get('x-zoo-who'); w && w !== String(req.user.id) ? res.status(409).set('Cache-Control', PRIVATE).json({ error: 'Somebody else is signed in now.', other: true })
    : trying(req) && req.method === 'POST' && !/\/(act|send|open|photos|talk|hear)$/.test(req.path) ? res.status(400).json({ error: 'Not in the practice zoo.' }) : next(); };
  // Nobody loses their progress to an update: a copy of the save, as it was, is kept the first time a zoo is opened after the
  // site starts, once a day, and before "Start fresh". A save that cannot be read is NEVER replaced by a new zoo: the page
  // says the zoo is resting, and the save waits as it is for a fix.
  const keptOn = new Map(), KEEP = 40;
  function keep(uid, state, t, why){
    db.prepare('INSERT INTO zoo_kept (user_id, why, state, kept_at) VALUES (?, ?, ?, ?)').run(uid, why, state, t);
    db.prepare('DELETE FROM zoo_kept WHERE user_id = ? AND id NOT IN (SELECT id FROM zoo_kept WHERE user_id = ? ORDER BY id DESC LIMIT ?)').run(uid, uid, KEEP);
  }
  function load(u, t, tr){
    if (tr) return JSON.parse(practice.get(u.id) || JSON.stringify(Z.newState(t, keeperOf(u), { first: true })));
    const row = db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(u.id);
    let s = null;
    if (row) try { s = JSON.parse(row.state); } catch (e) { s = null; }
    if (row){
      if (!Z.valid(s)) throw Object.assign(new Error('unreadable zoo save'), { zooSave: u.id });
      const day = Z.dayOf(t), was = keptOn.get(u.id);
      if (was !== day) keep(u.id, row.state, t, was === undefined ? 'start' : 'day');
      keptOn.set(u.id, day);
    }
    if (!row) s = Z.newState(t, keeperOf(u), { first: true });
    else if (Z.untouched(s)) s = Object.assign(Z.newState(t, keeperOf(u), { first: true }), { created: s.created, hearts: s.hearts });
    return s;
  }
  const save = (uid, s, t, tr) => tr ? practice.set(uid, JSON.stringify(s)) : db.prepare('INSERT INTO zoo_saves (user_id, state, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at').run(uid, JSON.stringify(s), t);
  const answer = (req, s, t, extra) => Object.assign({ state: Words.hide(s), board: Z.rescueBoard(s, t), keeper: keeperOf(req.user), admin: !!req.user.is_admin, now: t, who: req.user.id, inventor: inventorName(), post: trying(req) ? 0 : waiting(req.user.id) }, extra);

  // Two things Express answers by itself, before any gate, and only where a route exists: an address it cannot decode
  // (/zoo/%zz, a 400) and OPTIONS (the list of methods). Both go on to the usual 404 instead.
  r.use((req, res, next) => {
    let bad = req.method === 'OPTIONS'; try { decodeURIComponent(req.path); } catch (e) { bad = true; }
    bad ? next('router') : next();
  });

  // ---------- the files ----------
  // polish: before the files, which send every name they don't know away
  r.get('/zoo/home.webmanifest', gate, (req, res) => {
    res.set({ 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': PRIVATE, 'X-Robots-Tag': 'noindex, nofollow' }).send(JSON.stringify(Home.manifest(keeperOf(req.user))));
  });
  // one of Dr. Hanan's cases, or what is known about the tests ('facts'): the page fetches them when somebody comes in (zoo/doc-ui.js)
  r.get('/zoo/case/:id', gate, (req, res, next) => {
    const D = Z.Doc, id = req.params.id, c = id === 'facts' ? D.FACTS : Object.prototype.hasOwnProperty.call(D.BY, id) ? D.BY[id] : null; if (!c) return next('router');
    res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': PRIVATE, 'X-Robots-Tag': 'noindex, nofollow' }); sendText(req, res, JSON.stringify(c));
  });
  r.get(['/zoo/all.js', '/zoo/all.css'], gate, (req, res, next) => { // speed: kept by the player's own browser, asked for each time (ASK)
    const kind = /\.css/i.test(req.path) ? 'css' : 'js'; let all; try { all = whole()[kind]; } catch (e) { return next('router'); }
    res.set({ 'Content-Type': kind === 'css' ? FILES['zoo.css'] : JS, 'Cache-Control': ASK, 'X-Robots-Tag': 'noindex, nofollow' });
    sendBig(req, res, all).catch(next);
  });
  r.get(['/zoo', '/zoo/', '/zoo/:file'], gate, (req, res, next) => {
    const name = req.params.file || 'index.html';
    if (!Object.prototype.hasOwnProperty.call(FILES, name)) return next('router');
    let body; try { body = name === 'index.html' ? Home.page(whole().page, keeperOf(req.user)) : fs.readFileSync(path.join(DIR, name), 'utf8'); } catch (e) { return next('router'); }
    res.set({ 'Content-Type': FILES[name], 'Cache-Control': PRIVATE, 'X-Robots-Tag': 'noindex, nofollow' });
    if (name === 'index.html') body = body.replace('<html lang="en">', `<html lang="en" data-who="${req.user.id}"${db.prepare('SELECT 1 FROM zoo_saves WHERE user_id = ?').get(req.user.id) ? ' data-back' : ''}>`); // first day: settings are kept per player
    if (name === 'index.html') res.set({ 'Content-Security-Policy': csp(body), 'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()' }); // talk: the microphone, on this page alone
    sendText(req, res, body);
  });

  // the painted portraits (zoo/portraits.js): only names of this shape, only from zoo/art/
  r.get('/zoo/art/:pic', gate, (req, res, next) => {
    const m = /^(?:[a-z][a-z0-9]{1,23}|mix-[0-9a-f]{8})-[012]\.(webp|jpg)$/.exec(req.params.pic);
    let body; try { body = m && fs.readFileSync(path.join(DIR, 'art', m[0])); } catch (e) { body = null; }
    if (!body) return next('router');
    res.set({ 'Content-Type': m[1] === 'webp' ? 'image/webp' : 'image/jpeg', 'Cache-Control': PRIVATE, 'X-Robots-Tag': 'noindex, nofollow' }).send(body);
  });

  // recorded voices (zoo/voices.js plays them): only names of this shape, only from that folder
  const VOICE = /^[a-z][a-z0-9]{1,23}-(?:hello|happy|need)-[0-9]\.m4a$/, own = { 'Cache-Control': PRIVATE, 'X-Robots-Tag': 'noindex, nofollow' };
  r.get('/zoo/voices/:file', gate, (req, res, next) => {
    const f = req.params.file, dir = opts.voices;
    if (f === 'list.json'){ let l = []; if (dir) try { l = fs.readdirSync(dir).filter(x => VOICE.test(x)).sort(); } catch (e) {} return res.set(own).json(l); }
    let body = null; if (dir && VOICE.test(f)) try { body = fs.readFileSync(path.join(dir, f)); } catch (e) {}
    if (!body) return next('router');
    res.set(own).set('Content-Type', 'audio/mp4').send(body);
  });

  // ---------- the game ----------
  r.get('/api/zoo/state', gate, same, (req, res) => {
    const t = now();
    const tr = trying(req); if (tr && req.get('x-zoo-try') === 'new') practice.delete(req.user.id);
    const s = tx(db, () => { const s = load(req.user, t, tr); Z.tick(s, t); save(req.user.id, s, t, tr); return s; });
    res.set('Cache-Control', PRIVATE).json(answer(req, s, t));
  });
  r.post('/api/zoo/act', gate, same, (req, res) => {
    const t = now(), a = req.body;
    if (!a || typeof a !== 'object' || Array.isArray(a) || typeof a.type !== 'string') return res.status(400).json({ error: 'That request could not be read.' });
    const out = tx(db, () => {
      const s = load(req.user, t, trying(req)), result = Z.act(s, a, t, { admin: !!req.user.is_admin, practice: trying(req), words: Words.act, puz: Puz.act, photo: a.type === 'home-hang' && a.k === 'photo' && typeof a.pic === 'string' && db.prepare('SELECT id FROM zoo_photos WHERE id = ? AND user_id = ?').get(a.pic, req.user.id) ? a.pic : undefined }); // house: her own photo in a frame
      save(req.user.id, s, t, trying(req)); // time moved on either way
      return { s, result };
    });
    res.set('Cache-Control', PRIVATE).status(out.result.ok ? 200 : 400).json(answer(req, out.s, t, out.result));
  });

  // talk: the rules answer first and are saved; then the model, if there is one, may put a 'chat' answer in its own words.
  // No state in the answer: it can be seconds old by then, and newer news may already be on the page
  r.post('/api/zoo/talk', gate, same, async (req, res) => {
    const t = now(), a = req.body, tr = trying(req);
    if (!readable(a)) return unread(res);
    const q = { type: 'talk', id: a.id }; if (a.say != null) q.say = a.say; else if (a.open === true) q.open = true; else q.ask = a.ask;
    for (const k of ['mins', 'hour', 'soft']) if (a[k] != null) q[k] = a[k];
    const out = tx(db, () => {
      const s = load(req.user, t, tr), result = Z.act(s, q, t); save(req.user.id, s, t, tr);
      const pet = result.ok && s.animals.find(x => x.id === a.id); return { result, facts: pet ? Object.assign(Z.talk.facts(s, pet, t), { keeper: keeperOf(req.user) }) : null };
    });
    res.set('Cache-Control', PRIVATE);
    if (!out.result.ok) return res.status(400).json({ ok: false, error: out.result.error });
    const { words, ...talk } = out.result.talk, better = await brain.say({ who: req.user.id, facts: out.facts, talk: out.result.talk, heard: typeof q.say === 'string' && !talk.heard ? q.say : null }).catch(() => null);
    res.json({ ok: true, ears: ears.on(), talk: better ? Object.assign(talk, { line: better.line, cheer: better.warm && !talk.soft ? null : talk.cheer }) : talk, album: out.result.album });
  });

  // talk: her voice. The body is only read after the gate, and only this much of it
  r.post('/api/zoo/hear', gate, same, express.raw({ type: 'audio/wav', limit: EARS.bytes }), async (req, res) => {
    const x = Buffer.isBuffer(req.body) ? await ears.hear({ who: req.user.id, wav: req.body }).catch(() => ({ none: 'gone' })) : { none: 'bad' };
    res.set('Cache-Control', PRIVATE).status(x.none === 'bad' ? 400 : 200).json(x.text ? { text: x.text } : { none: x.none });
  });

  // ---------- gifts, visits and photos ----------
  // The admin's zoo is joined to each zoo they let in, and to nothing else: somebody who was let in never sees, reaches or
  // hears of anybody but an admin who plays. An id they may not use gets the same answer whoever it belongs to.
  // Every zoo may carry the same name in its title, so the two ends are told apart by username.
  const PLAYS = 'u.is_guest = 0 AND u.is_bot = 0';
  function others(u){
    return u.is_admin ? db.prepare(`SELECT u.id, u.username FROM zoo_access a JOIN users u ON u.id = a.user_id WHERE u.is_admin = 0 AND ${PLAYS} ORDER BY a.granted_at, u.id`).all()
      : db.prepare(`SELECT u.id, u.username FROM users u JOIN zoo_saves s ON s.user_id = u.id WHERE u.is_admin = 1 AND ${PLAYS} ORDER BY u.id`).all();
  }
  const other = (u, id) => Number.isInteger(id) ? others(u).find(x => x.id === id) : undefined;
  const gateOpen = id => !!(db.prepare('SELECT open FROM zoo_visits WHERE user_id = ?').get(id) || {}).open;
  const waiting = id => db.prepare('SELECT COUNT(*) AS n FROM zoo_gifts WHERE to_id = ? AND opened_at IS NULL').get(id).n;
  const newId = () => crypto.randomBytes(9).toString('hex');
  const nobody = { ok: false, status: 404, error: 'There is nobody there.' };
  const readable = b => b && typeof b === 'object' && !Array.isArray(b);
  const unread = res => res.status(400).json({ error: 'That request could not be read.' });
  // one thing that changes the keeper's own zoo and a table beside it: both or neither
  function together(req, res, fn){
    const t = now();
    if (!readable(req.body)) return unread(res);
    if (trying(req)){ const s = load(req.user, t, true); return res.set('Cache-Control', PRIVATE).status(400).json(answer(req, s, t, { ok: false, error: 'Not in the practice zoo.' })); }
    const out = tx(db, () => { const s = load(req.user, t), result = fn(s, t); save(req.user.id, s, t); return { s, result }; });
    const { status, ...rest } = out.result;
    res.set('Cache-Control', PRIVATE).status(out.result.ok ? 200 : status || 400).json(answer(req, out.s, t, rest));
  }

  r.get('/api/zoo/post', gate, same, (req, res) => {
    const u = req.user, day = Z.dayOf(now()), sent = db.prepare('SELECT kind, item, n FROM zoo_gifts WHERE from_id = ? AND to_id = ? AND day = ?');
    const got = (where, order, most) => db.prepare(`SELECT g.id, g.kind, g.item, g.n, g.note, g.sent_at, g.from_id, u.username FROM zoo_gifts g JOIN users u ON u.id = g.from_id WHERE g.to_id = ? AND ${where} ORDER BY ${order} LIMIT ${most}`).all(u.id);
    res.set('Cache-Control', PRIVATE).json({
      people: others(u).map(x => ({ id: x.id, name: x.username, sent: sent.get(u.id, x.id, day) || null, open: gateOpen(x.id) })),
      // a parcel that is still closed says who it is from and nothing else
      inbox: got('g.opened_at IS NULL', 'g.sent_at, g.id', 30).map(g => ({ id: g.id, from: g.username, at: g.sent_at })),
      opened: got('g.opened_at IS NOT NULL', 'g.opened_at DESC, g.id', 30).map(g => ({ id: g.id, from: g.username, at: g.sent_at, kind: g.kind, item: g.item, n: g.n, note: g.note })),
      open: gateOpen(u.id),
    });
  });
  r.post('/api/zoo/post/send', gate, same, (req, res) => together(req, res, (s, t) => {
    const b = req.body, to = other(req.user, b.to), day = Z.dayOf(t);
    if (!to) return nobody;
    if (db.prepare('SELECT 1 FROM zoo_gifts WHERE from_id = ? AND to_id = ? AND day = ?').get(req.user.id, to.id, day)) return { ok: false, error: 'One parcel a day. The next one can go tomorrow.' };
    const out = Z.act(s, { type: 'desk-give', kind: b.kind, item: b.item, n: b.n, note: b.note }, t, { desk: true });
    if (!out.ok) return out;
    const g = out.gift;
    db.prepare('INSERT INTO zoo_gifts (id, from_id, to_id, day, kind, item, n, note, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(newId(), req.user.id, to.id, day, g.kind, g.item, g.n, g.note, t);
    return { ok: true, sent: g };
  }));
  r.post('/api/zoo/post/open', gate, same, (req, res) => together(req, res, (s, t) => {
    const id = req.body.id, g = typeof id === 'string' && db.prepare('SELECT * FROM zoo_gifts WHERE id = ? AND to_id = ? AND opened_at IS NULL').get(id, req.user.id);
    if (!g) return { ok: false, status: 404, error: 'That parcel is not in the postbox.' };
    const out = Z.act(s, { type: 'desk-open', gift: { kind: g.kind, item: g.item, n: g.n } }, t, { desk: true });
    if (!out.ok) return out;
    db.prepare('UPDATE zoo_gifts SET opened_at = ? WHERE id = ?').run(t, g.id);
    const from = db.prepare('SELECT username FROM users WHERE id = ?').get(g.from_id);
    return { ok: true, parcel: { from: from.username, kind: g.kind, item: g.item, n: g.n, note: g.note, fed: out.fed } };
  }));

  r.post('/api/zoo/gate', gate, same, (req, res) => {
    const b = req.body; if (!readable(b) || typeof b.open !== 'boolean') return unread(res);
    db.prepare('INSERT INTO zoo_visits (user_id, open) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET open = excluded.open').run(req.user.id, b.open ? 1 : 0);
    res.set('Cache-Control', PRIVATE).json({ ok: true, open: b.open });
  });
  // looking round: only reads. The zoo is shown as its keeper left it
  r.get('/api/zoo/visit/:id', gate, same, (req, res) => {
    res.set('Cache-Control', PRIVATE);
    const who = /^[1-9]\d{0,14}$/.test(req.params.id) ? other(req.user, Number(req.params.id)) : undefined;
    if (!who) return res.status(404).json({ error: nobody.error });
    if (!gateOpen(who.id)) return res.status(403).json({ error: 'Their gate is closed just now.' });
    const row = db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(who.id);
    let s = null; if (row) try { s = JSON.parse(row.state); } catch (e) { s = null; }
    if (!Z.valid(s)) return res.status(403).json({ error: 'Their zoo has not opened yet.' });
    const view = Z.visitView(s), hung = {}; // house: the photos on the walls, without what is written under them
    for (const p of view.decor.placed) if (p.pic && p.pic.k === 'photo'){ const q = db.prepare('SELECT data FROM zoo_photos WHERE id = ? AND user_id = ?').get(p.pic.id, who.id); if (q) try { hung[p.pic.id] = Object.assign(JSON.parse(q.data), { caption: '' }); } catch (e) {} }
    if (Object.keys(hung).length) view.home.hung = hung;
    res.json({ state: view, keeper: who.username });
  });

  r.get('/api/zoo/photos', gate, same, (req, res) => {
    const photos = [];
    for (const p of db.prepare('SELECT id, data, taken_at FROM zoo_photos WHERE user_id = ? ORDER BY taken_at DESC, rowid DESC').all(req.user.id)) try { photos.push({ id: p.id, at: p.taken_at, photo: JSON.parse(p.data) }); } catch (e) {}
    res.set('Cache-Control', PRIVATE).json({ photos, max: Z.PHOTO.max });
  });
  r.post('/api/zoo/photos', gate, same, (req, res) => together(req, res, (s, t) => {
    if (db.prepare('SELECT COUNT(*) AS n FROM zoo_photos WHERE user_id = ?').get(req.user.id).n >= Z.PHOTO.max) return { ok: false, error: 'The scrapbook is full. Take a photo out to make room.' };
    const b = req.body, out = Z.act(s, { type: 'desk-photo', place: b.place, x: b.x, y: b.y, frame: b.frame, caption: b.caption, pets: b.pets, me: b.me, stickers: b.stickers, dark: b.dark }, t, { desk: true });
    if (!out.ok) return out;
    const data = JSON.stringify(out.photo), id = newId();
    if (data.length > Z.PHOTO.bytes) return { ok: false, error: 'There is too much in this photo. Try a little closer.' };
    db.prepare('INSERT INTO zoo_photos (id, user_id, data, taken_at) VALUES (?, ?, ?, ?)').run(id, req.user.id, data, t);
    return { ok: true, id };
  }));
  r.post('/api/zoo/photos/remove', gate, same, (req, res) => {
    const id = readable(req.body) && req.body.id; if (typeof id !== 'string') return unread(res);
    const row = db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(req.user.id); let hangs = false; // house
    try { hangs = !!row && JSON.parse(row.state).decor.placed.some(p => p.pic && p.pic.k === 'photo' && p.pic.id === id); } catch (e) {}
    if (hangs) return res.status(400).json({ error: 'This photo hangs in the house. Take it down there first.' });
    const gone = db.prepare('DELETE FROM zoo_photos WHERE id = ? AND user_id = ?').run(id, req.user.id).changes;
    res.set('Cache-Control', PRIVATE).status(gone ? 200 : 404).json(gone ? { ok: true } : { error: 'That photo is not in the scrapbook.' });
  });

  // ---------- who else may play (the admin only) ----------
  const adminOnly = (req, res, next) => req.user && req.user.is_admin && !req.user.is_guest ? next() : next('router');
  r.get('/api/zoo/access', adminOnly, (req, res) => {
    const people = db.prepare('SELECT a.user_id, u.username, a.keeper_name, z.state FROM zoo_access a JOIN users u ON u.id = a.user_id LEFT JOIN zoo_saves z ON z.user_id = a.user_id ORDER BY a.granted_at').all().map(({ state, ...p }) => {
      let s = null; try { s = JSON.parse(state); } catch (e) {} const on = Z.valid(s) && !Z.untouched(s); return Object.assign(p, { chapter: on ? s.story.arc + 1 : 0, animals: on ? s.animals.length : 0 });
    });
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
  // first day: a clean start for somebody whose zoo was already tried out
  r.post('/api/zoo/access/fresh', adminOnly, (req, res) => {
    const id = req.body && req.body.user_id;
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'That request could not be read.' });
    if (id === req.user.id || !grant(id)) return res.status(404).json({ error: 'No account like that has the zoo.' });
    tx(db, () => { const old = db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(id); if (old) keep(id, old.state, now(), 'fresh'); db.prepare('DELETE FROM zoo_saves WHERE user_id = ?').run(id); db.prepare('DELETE FROM zoo_photos WHERE user_id = ?').run(id); });
    res.json({ ok: true });
  });
  r.use((err, req, res, next) => {
    if (!err || !err.zooSave) return next(err);
    console.error('zoo: the save of account ' + err.zooSave + ' could not be read; it was left as it is');
    res.set('Cache-Control', PRIVATE).status(503).json({ error: 'The zoo is resting for a moment. Every animal is safe. Please try again a little later.' });
  });
  return r;
}

module.exports = { zooRouter };
