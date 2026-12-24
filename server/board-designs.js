// Boards that players design themselves: colours, a pattern, a frame and corners (site/board-design.js has the choices).
// Free, private to the player who made them, at most MAX each. They change only how the field looks, never the game.
//   GET  /api/board-designs              signed in: { designs: [{id, key, spec, updatedAt}], max, equipped }
//   GET  /api/board-designs/:id          signed in, your own: { design } (the game page asks for the one you have on)
//   POST /api/board-designs              { spec } save a new one             -> { design, notes }
//   POST /api/board-designs/:id          { spec } save over one of yours     -> { design, notes }
//   POST /api/board-designs/:id/equip    put it on your board (users.equipped_board = 'design-<id>'; the Shop's
//                                        POST /api/shop/board with '' takes it off again)
//   POST /api/board-designs/:id/delete   delete it (and take it off your board if it was on)
// A design the lines can't be read on is refused with the reason from checks(); notes are passed back to show.
'use strict';
const express = require('express');
const { requireUser } = require('./auth.js');
const { tx } = require('./db.js');
const BD = require('../site/board-design.js');

function boardDesignsRouter(db){
  const r = express.Router();
  const bad = (res, code, error) => res.status(code).json({ error });
  const key = id => BD.PREFIX + id;
  const out = row => ({ id: row.id, key: key(row.id), spec: BD.clean(JSON.parse(row.spec)), updatedAt: row.updated_at });
  const mine = (uid, id) => /^\d{1,12}$/.test(String(id)) ? db.prepare('SELECT * FROM board_designs WHERE id = ? AND user_id = ?').get(+id, uid) : null;
  const count = uid => db.prepare('SELECT COUNT(*) AS n FROM board_designs WHERE user_id = ?').get(uid).n;
  const equipped = uid => (db.prepare('SELECT equipped_board FROM users WHERE id = ?').get(uid) || {}).equipped_board || '';
  // the body's spec, cleaned; or the sentence that says why it can't be saved
  function specOf(req){
    const s = (req.body || {}).spec;
    if (!s || typeof s !== 'object' || Array.isArray(s)) return { error: 'Send the design to save.' };
    const spec = BD.clean(s), c = BD.checks(spec), stop = c.find(x => x.level === 'stop');
    return stop ? { error: stop.text } : { spec, notes: c.map(x => x.text) };
  }

  r.get('/board-designs', requireUser, (req, res) => {
    const rows = db.prepare('SELECT * FROM board_designs WHERE user_id = ? ORDER BY id').all(req.user.id);
    res.json({ designs: rows.map(out), max: BD.MAX, equipped: equipped(req.user.id) });
  });
  r.get('/board-designs/:id', requireUser, (req, res) => {
    const row = mine(req.user.id, req.params.id);
    if (!row) return bad(res, 404, 'That board design is not one of yours.');
    res.json({ design: out(row) });
  });
  r.post('/board-designs', requireUser, (req, res) => {
    const s = specOf(req); if (s.error) return bad(res, 400, s.error);
    const made = tx(db, () => {
      if (count(req.user.id) >= BD.MAX) return null;
      const now = Date.now();
      return db.prepare('INSERT INTO board_designs (user_id, spec, created_at, updated_at) VALUES (?, ?, ?, ?)').run(req.user.id, JSON.stringify(s.spec), now, now).lastInsertRowid;
    });
    if (made == null) return bad(res, 400, `You can keep ${BD.MAX} board designs. Delete one to make room.`);
    res.json({ design: out(mine(req.user.id, made)), notes: s.notes });
  });
  r.post('/board-designs/:id', requireUser, (req, res) => {
    const row = mine(req.user.id, req.params.id);
    if (!row) return bad(res, 404, 'That board design is not one of yours.');
    const s = specOf(req); if (s.error) return bad(res, 400, s.error);
    db.prepare('UPDATE board_designs SET spec = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(s.spec), Date.now(), row.id);
    res.json({ design: out(mine(req.user.id, row.id)), notes: s.notes });
  });
  r.post('/board-designs/:id/equip', requireUser, (req, res) => {
    const row = mine(req.user.id, req.params.id);
    if (!row) return bad(res, 404, 'That board design is not one of yours.');
    db.prepare('UPDATE users SET equipped_board = ? WHERE id = ?').run(key(row.id), req.user.id);
    res.json({ status: 'equipped', boardId: key(row.id) });
  });
  r.post('/board-designs/:id/delete', requireUser, (req, res) => {
    const row = mine(req.user.id, req.params.id);
    if (!row) return bad(res, 404, 'That board design is not one of yours.');
    tx(db, () => {
      db.prepare('DELETE FROM board_designs WHERE id = ?').run(row.id);
      db.prepare("UPDATE users SET equipped_board = '' WHERE id = ? AND equipped_board = ?").run(req.user.id, key(row.id));
    });
    res.json({ status: 'deleted', equipped: equipped(req.user.id) });
  });
  return r;
}

module.exports = { boardDesignsRouter };
