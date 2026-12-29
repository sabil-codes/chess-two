// The monkey's games on a pretend page, each played to the end at four sizes and won. A Wander Inside is in zoo-monkey-drift.test.js.
const test = require('node:test');
const { T, well } = require('./fixtures/monkey-page.js');
for (const id of Object.keys(T.GAMES)) if (id !== 'drift') test(`${T.GAMES[id].name}: played well at every size, it is won`, () => well(id));
