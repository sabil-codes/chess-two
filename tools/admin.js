// Account admin for the site owner, run on the machine that hosts the site (stop nothing; it works while the site runs).
//   node tools/admin.js make-admin <username>       let this account save the official rules
//   node tools/admin.js reset-password <username>   set a new random password, print it, and log the account out everywhere
//   node tools/admin.js delete-account <username>   remove an account: name replaced by deleted-N, can't log in; games stay
//   node tools/admin.js mark-bot <username>         games against this account are never rated
//   node tools/admin.js grant-coins <username> <n>  add n Coins (negative takes them away) for testing the kit shop
//   node tools/admin.js recompute-ratings           rebuild every rating from saved games (bot games don't count)
//   node tools/admin.js reports                      what players reported, open ones first (the page /reports shows the same to an admin)
//   node tools/admin.js list                         list accounts
// Uses DB_PATH (default data/chess-two.db), the same as the site.
'use strict';
const path = require('node:path');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { openDb, tx } = require('../server/db.js');

const [cmd, name, arg] = process.argv.slice(2);
const db = openDb(process.env.DB_PATH || path.join(__dirname, '..', 'data', 'chess-two.db'));
const find = () => {
  const u = name && db.prepare('SELECT * FROM users WHERE username = ?').get(name);
  if (!u){ console.error(name ? `No account called ${name}.` : 'Give a username.'); process.exit(1); }
  return u;
};
if (cmd === 'make-admin'){
  const u = find();
  db.prepare('UPDATE users SET is_admin = 1 WHERE id = ?').run(u.id);
  console.log(`${u.username} is now the admin.`);
} else if (cmd === 'reset-password'){
  const u = find(), pw = crypto.randomBytes(9).toString('base64url');
  db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(bcrypt.hashSync(pw, 10), u.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id);
  console.log(`New password for ${u.username}: ${pw}\nGive it to them privately; they can change it under their name, top right.`);
} else if (cmd === 'delete-account'){
  const u = find(), anon = 'deleted-' + u.id;
  db.prepare('UPDATE users SET username = ?, pass_hash = ?, is_admin = 0 WHERE id = ?').run(anon, '!', u.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id);
  db.prepare('DELETE FROM identities WHERE user_id = ?').run(u.id); // or Google would still open it
  db.prepare('DELETE FROM people_messages WHERE from_id = ? OR to_id = ?').run(u.id, u.id); // what they wrote goes too
  db.prepare('DELETE FROM friends WHERE requester_id = ? OR addressee_id = ?').run(u.id, u.id);
  db.prepare('DELETE FROM people_invites WHERE user_id = ?').run(u.id);
  console.log(`${u.username} is removed; their games now show ${anon}.`);
} else if (cmd === 'mark-bot'){
  const u = find();
  db.prepare('UPDATE users SET is_bot = 1 WHERE id = ?').run(u.id);
  console.log(`${u.username} is marked as a bot. Run recompute-ratings to take its past games out of everyone's rating.`);
} else if (cmd === 'grant-coins'){
  const u = find(), n = Number(arg);
  if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 1e7){ console.error('Give a whole number of Coins, e.g. grant-coins alice 1200 (or -500 to take some away).'); process.exit(1); }
  const { addCoins } = require('../server/shop.js');
  const after = tx(db, () => addCoins(db, u.id, n, 'admin-grant'));
  if (after === null){ console.error(`${u.username} has ${u.coins} Coins; can't take away ${-n}.`); process.exit(1); }
  console.log(`${n > 0 ? 'Gave' : 'Took'} ${Math.abs(n)} Coins ${n > 0 ? 'to' : 'from'} ${u.username}. Balance: ${after} Coins.`);
} else if (cmd === 'recompute-ratings'){
  const r = require('../server/ratings.js').recomputeRatings(db);
  console.log(`Rebuilt ratings from ${r.games} games (${r.rated} rated).`);
} else if (cmd === 'reports'){
  for (const r of require('../server/people.js').listReports(db)){
    console.log(`${r.done_at ? '(done) ' : ''}#${r.id}  ${r.about}: ${r.reason}, reported by ${r.by} on ${new Date(r.created_at).toLocaleString()}${r.people > 1 ? ` (${r.people} people have reported them)` : ''}${r.note ? '\n    ' + r.note.replace(/\n/g, '\n    ') : ''}`);
    for (const c of r.context.slice(-8)) console.log(`      ${c.where === 'game' ? 'in a game' : 'message'}: ${c.text.replace(/\s+/g, ' ')}`);
  }
} else if (cmd === 'list'){
  for (const u of db.prepare('SELECT username, is_admin, is_bot, coins, games_turns + games_realtime AS games, created_at FROM users ORDER BY created_at').all())
    console.log(`${u.username}${u.is_admin ? ' (admin)' : ''}${u.is_bot ? ' (bot)' : ''}  ${u.games} games  ${u.coins} Coins  joined ${new Date(u.created_at).toLocaleDateString()}`);
} else {
  console.log('Usage: node tools/admin.js make-admin | reset-password | delete-account | mark-bot <username>, grant-coins <username> <n>, or recompute-ratings | reports | list');
  process.exit(cmd ? 1 : 0);
}
