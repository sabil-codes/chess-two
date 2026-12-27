// Starts the website: PORT (default 3000), DB_PATH (default data/chess-two.db), ADMIN_USERNAME (no default: see tools/admin.js).
'use strict';
process.umask(0o077); // what the site writes (the database, its log, backups) is for this account only
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('./app.js');
const { nightly } = require('./backup.js');

const port = Number(process.env.PORT || 3000);
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'chess-two.db');
const { app, attach, db, warm } = createApp({ dbPath, secureCookies: process.env.SECURE_COOKIES === '1', zooBrainFile: path.join(path.dirname(path.resolve(dbPath)), 'zoo-brain.json'), zooEarsFile: path.join(path.dirname(path.resolve(dbPath)), 'zoo-ears.json') });
// files from before that rule, too. A folder or file that isn't ours to change is left as it is.
for (const f of [dbPath, dbPath + '-wal', dbPath + '-shm']) try { fs.chmodSync(f, 0o600); } catch (e) {}
const stopBackups = nightly(db, path.join(path.dirname(path.resolve(dbPath)), 'backups'));
const server = http.createServer(app);
const live = attach(server);
server.listen(port, () => { console.log(`Squareless Chess is running on http://localhost:${port}`); setTimeout(() => warm().catch(e => console.error('packing pages', e)), 1000); });

// A restart (tools/deploy.sh, launchd, Ctrl-C) ends games politely, finishes saving and closes the database.
let stopping = false;
function stop(why, code){
  if (stopping) return;
  stopping = true;
  console.log(`Stopping (${why})`);
  stopBackups();
  const done = () => { try { db.close(); } catch (e) {} process.exit(code); };
  setTimeout(() => { for (const ws of live.wss.clients) ws.terminate(); server.closeAllConnections(); setTimeout(done, 200); }, 2000);
  server.close(done);
  live.shutdown();
  server.closeIdleConnections();
}
process.on('SIGTERM', () => stop('asked to', 0));
process.on('SIGINT', () => stop('asked to', 0));
// one request's forgotten promise is worth a line in the log, not everyone's games
process.on('unhandledRejection', e => console.error('unhandled rejection', e));
// anything else unexpected: write it down, stop cleanly, and let the service start the site again
process.on('uncaughtException', e => { console.error('uncaught exception', e); stop('a fault', 1); });
