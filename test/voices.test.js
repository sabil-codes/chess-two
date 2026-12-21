// (v4.6) recorded voices: every fixed line a character speaks has its recording, and the page finds it by key
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const V = require('../site/voices.js');

test('every line in the welcome, the parody rivals and story mode has a recording that site/voices.js can find', () => {
  const out = path.join(require('node:os').tmpdir(), 'voice-lines-test.json');
  execFileSync(process.execPath, [path.join(__dirname, '../tools/voices/collect.mjs'), out]);
  const lines = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.ok(lines.length > 500, 'lines: ' + lines.length);
  const idx = fs.readFileSync(path.join(__dirname, '../site/voices/index.js'), 'utf8'), clips = JSON.parse(idx.slice(idx.indexOf('{'), idx.lastIndexOf('}') + 1));
  const file = l => path.join(__dirname, '../site/voices', l.key + '.' + (clips[l.key] === 1 ? 'mp3' : clips[l.key]));
  const missing = lines.filter(l => !clips[l.key] || !fs.existsSync(file(l)));
  assert.deepEqual(missing.map(l => l.who + ': ' + l.text), [], 'run tools/voices/studio.py all (or render.py) to record these');
  assert.equal(V.clipKey('magnum', ' Hello  *there* '), V.clipKey('magnum', 'Hello there'), 'keys ignore spacing and markup');
  assert.notEqual(V.clipKey('magnum', 'Hi'), V.clipKey('checkcaru', 'Hi'));
  for (const l of lines.slice(0, 40)) assert.ok(fs.statSync(file(l)).size > 2000, l.text);
});
