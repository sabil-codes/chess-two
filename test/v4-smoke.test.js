// Runs tools/v4-smoke.js: every Board Buddy part, pose and costume and every game-start intro draws cleanly.
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

test('Board Buddies and intros draw cleanly (tools/v4-smoke.js)', () => {
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'v4-smoke.js')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
