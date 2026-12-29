// A Wander Inside, the slowest of the monkey's games to play through, in a file of its own: see fixtures/monkey-page.js.
const test = require('node:test');
const { T, well } = require('./fixtures/monkey-page.js');
test(`${T.GAMES.drift.name}: played well at every size, it is won`, () => well('drift'));
