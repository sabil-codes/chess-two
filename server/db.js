// SQLite through Node's built-in node:sqlite (no native npm packages to build), plus numbered migrations.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const MIGRATIONS = path.join(__dirname, 'migrations');

function openDb(dbPath){
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  migrate(db);
  keepStatements(db);
  return db;
}

// Every request prepares the same few statements again, which is often more work than running them. The server asks for
// about 300 different ones; each is kept after its first use. (A statement here is always run to its end by get, all or
// run, never left half way through by iterate, so sharing one is safe.)
const KEEP = 1000;
function keepStatements(db){
  const made = new Map(), prepare = db.prepare.bind(db), close = db.close.bind(db);
  db.prepare = sql => {
    let s = made.get(sql);
    if (!s){ if (made.size >= KEEP) made.clear(); made.set(sql, s = prepare(sql)); } // clear: only if somebody builds SQL with values in it
    return s;
  };
  db.close = () => { made.clear(); close(); };
}

// Runs server/migrations/NNN-name.sql files in name order, each once, each in a transaction.
function migrate(db){
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)');
  const done = new Set(db.prepare('SELECT name FROM schema_migrations').all().map(r => r.name));
  for (const f of fs.readdirSync(MIGRATIONS).filter(f => /^\d+-.+\.sql$/.test(f)).sort()){
    if (done.has(f)) continue;
    tx(db, () => {
      db.exec(fs.readFileSync(path.join(MIGRATIONS, f), 'utf8'));
      db.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(f, Date.now());
    });
  }
}

function tx(db, fn){
  // take the write lock first: a transaction that reads and then writes fails at once, without waiting, when tools/admin.js
  // or a second server wrote in between
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { try { db.exec('ROLLBACK'); } catch (x) {} throw e; }
}

module.exports = { openDb, migrate, tx };
