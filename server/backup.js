// A copy of the database every night, in data/backups beside the ones each deploy makes, and only this account on the
// machine may read them. The newest KEEP nightly copies stay; deploy copies are never touched. They are on the same disk as
// the site, so they help against a mistake and not against a lost machine: HOSTING.md says how to keep one elsewhere.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const KEEP = 14, HOUR = 36e5, QUIET = 9 * HOUR, // a day's copy is due from 09:00 UTC, about 4 AM in New York: copying holds up the games for a moment
  NAME = /^nightly-\d{4}-\d{2}-\d{2}\.db$/;

// makes today's copy unless there is one. Returns its path, or null.
function backup(db, dir, now = Date.now()){
  const file = path.join(dir, `nightly-${new Date(now - QUIET).toISOString().slice(0, 10)}.db`), part = file + '.part';
  if (fs.existsSync(file)) return null;
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.rmSync(part, { force: true });
  db.prepare('VACUUM INTO ?').run(part); // a whole, consistent copy, while the site runs
  fs.chmodSync(part, 0o600);
  const copy = new DatabaseSync(part, { readOnly: true });
  let ok; try { ok = copy.prepare('PRAGMA quick_check').get().quick_check === 'ok'; } finally { copy.close(); }
  if (!ok){ fs.rmSync(part, { force: true }); throw new Error('the copy is damaged'); }
  fs.renameSync(part, file); // only a good copy gets the name, and only then may an old one go
  for (const old of fs.readdirSync(dir).filter(n => NAME.test(n)).sort().slice(0, -KEEP)) fs.rmSync(path.join(dir, old), { force: true });
  return file;
}
// looks every hour, so a machine that slept through the night catches up
function nightly(db, dir){
  const go = () => { try { const f = backup(db, dir); if (f) console.log('Database copied to ' + f); } catch (e) { console.error('database backup failed', e); } };
  const first = setTimeout(go, 60000), t = setInterval(go, HOUR); first.unref(); t.unref();
  return () => { clearTimeout(first); clearInterval(t); };
}
module.exports = { backup, nightly, KEEP };
