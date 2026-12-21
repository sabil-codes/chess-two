// (v4.6) the one-time migration gives the admin account a million Coins, and nobody else anything
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { openDb } = require('../server/db.js');

test('the admin account gets a million Coins once, logged in the ledger; other accounts get nothing', () => {
  const db = openDb(':memory:');
  const now = Date.now();
  // undo the migration so the test can run it on a known balance
  db.prepare("DELETE FROM schema_migrations WHERE name = '013-admin-coins.sql'").run();
  const add = (name, admin, coins) => db.prepare('INSERT INTO users (username, pass_hash, is_admin, created_at, coins) VALUES (?, ?, ?, ?, ?)').run(name, 'x', admin, now, coins).lastInsertRowid;
  const a = add('boss', 1, 250), b = add('friend', 0, 40);
  db.exec(fs.readFileSync(path.join(__dirname, '../server/migrations/013-admin-coins.sql'), 'utf8'));
  assert.equal(db.prepare('SELECT coins FROM users WHERE id = ?').get(a).coins, 1000250);
  assert.equal(db.prepare('SELECT coins FROM users WHERE id = ?').get(b).coins, 40);
  const led = db.prepare('SELECT * FROM coin_ledger WHERE user_id = ?').all(a);
  assert.equal(led.length, 1); assert.equal(led[0].delta, 1000000); assert.equal(led[0].balance_after, 1000250);
});
