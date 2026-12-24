'use strict';
// v4.13 look (site/avatar3d.js): blinks and eye movements, and which model copies a device gets. The shaders themselves
// are checked by eye in pictures (tools/avatars/shots.mjs); this checks the timing and the choices behind them.
const test = require('node:test'), assert = require('node:assert');
const A3 = require('../site/avatar3d.js');

test('weak devices get the light copies, every other device the full models', () => {
  assert.strictEqual(typeof A3.WEAK, 'boolean');
  assert.strictEqual(A3.MODEL_DIR, A3.WEAK ? 'avatars3d/m/' : 'avatars3d/');
});

test('eyes blink every few seconds, briefly, and wander only a little', () => {
  const av = { eyes: { blink: 0, yaw: 0, pitch: 0, force: null, next: 1, shut: -1, look: 0, sx: 0, sy: 0 } };
  let blinks = 0, was = 0, shutFrames = 0, maxYaw = 0;
  for (let f = 0; f < 60 * 60; f++){
    A3.eyeTick(av, f / 60, 1 / 60, '');
    const b = av.eyes.blink; assert.ok(b >= 0 && b <= 1, 'blink in range');
    if (b > .9) shutFrames++; if (b > .9 && was <= .9) blinks++; was = b;
    maxYaw = Math.max(maxYaw, Math.abs(av.eyes.yaw));
  }
  assert.ok(blinks >= 8 && blinks <= 40, 'blinks in a minute: ' + blinks);
  assert.ok(shutFrames / blinks < 6, 'each blink is quick');
  assert.ok(maxYaw > .02 && maxYaw <= .26, 'gaze moves, a little: ' + maxYaw);
});

test('held eyes (the lab) stay exactly where they are put', () => {
  const av = { eyes: { force: { blink: .5, yaw: .2, pitch: -.1 } } };
  A3.eyeTick(av, 1, 1 / 60, '');
  assert.deepStrictEqual([av.eyes.blink, av.eyes.yaw, av.eyes.pitch], [.5, .2, -.1]);
});

test('a player with no eye rig (no browser, or an old model) is left alone', () => {
  const av = {}; A3.eyeTick(av, 1, 1 / 60, ''); assert.deepStrictEqual(av, {});
});
