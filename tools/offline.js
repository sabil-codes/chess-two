// Offline play, on or off for everybody, at once and with no restart (server/offline.js looks at the file on every request):
//   node tools/offline.js off      every browser drops its saved copy and the service worker on its next visit
//   node tools/offline.js on       back on (browsers save it again on their next visit)
//   node tools/offline.js status
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { SWITCH } = require('../server/offline.js');

const want = process.argv[2] || 'status';
if (!['on', 'off', 'status'].includes(want)){ console.error('Use: node tools/offline.js on | off | status'); process.exit(1); }
if (want === 'off'){ fs.mkdirSync(path.dirname(SWITCH), { recursive: true }); fs.writeFileSync(SWITCH, 'Offline play is off. Delete this file, or run: node tools/offline.js on\n'); }
if (want === 'on') fs.rmSync(SWITCH, { force: true });
console.log('Offline play is ' + (fs.existsSync(SWITCH) ? 'off.' : 'on.'));
