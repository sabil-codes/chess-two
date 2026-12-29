// The Shop's in-place preview (site/shop-preview.js): what each item puts on the stage, the 3D camera's framing, and that
// nothing in the Shop starts a game to try something. The clicks themselves are checked in Chrome by tools/check.mjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const SP = require('../site/shop-preview.js');
const E = require('../engine/engine.js');
const KITS = require('../site/kits.js');
const BOARDS = require('../site/boards.js');
const PERKS = require('../site/perks.js');
const INTROS = require('../site/intros.js');
const { createApp } = require('../server/app.js');
const site = f => readFileSync(path.join(__dirname, '..', 'site', f), 'utf8');

test('pieces are drawn as big as the game draws them, and stand where a game starts', () => {
  assert.ok(Math.abs(SP.RAD - E.DEFAULTS.radius * E.PUCK_DRAW) < 1e-9, `RAD is ${SP.RAD}, the game draws ${E.DEFAULTS.radius * E.PUCK_DRAW}`);
  const G = E.createGame({ params: E.cleanParams({}), seed: 1 }); G.setup();
  const key = p => [p.type, p.side, p.x, p.y].join();
  assert.deepEqual(SP.startPieces().map(key).sort(), G.pieces.map(key).sort());
});

test('every item in the Shop has something real to show, with the player\u2019s own pieces and board around it', () => {
  const mine = { kit: 'origami', board: 'grove', intro: '' };
  for (const k of KITS.kits) {
    const s = SP.sceneFor({ kind: 'kit', id: k.id }, null, mine);
    assert.deepEqual([s.kit, s.board, s.view], [k.id, 'grove', 'piece']);
  }
  for (const p of PERKS.PERKS.filter(p => ['board', 'intro', 'bundle'].includes(p.kind))) {
    const s = SP.sceneFor({ kind: p.kind, id: p.id }, p, mine);
    assert.ok(KITS.kitMap[s.kit] && BOARDS.map[s.board], p.id + ' shows a real set and board');
    assert.ok(s.views.includes(s.view), p.id);
    if (p.kind === 'board') assert.deepEqual([s.kit, s.board, s.view], ['origami', p.board, 'board']);
    if (s.views.includes('intro')) assert.ok(INTROS.map[s.intro], p.id + ' plays a real opening');
    if (p.kind === 'bundle') for (const it of p.items) assert.ok([s.kit, s.board, s.intro, s.skin].includes(it.replace(/^(kit:|board-|intro-|skin-)/, '')), `${p.id} shows its ${it}`);
  }
  assert.deepEqual(SP.sceneFor({ kind: 'board', id: 'board-neon' }, null, {}).kit, 'classic', 'a new player sees the free set');
});

test('kits with creature names say which one a piece is', () => {
  assert.equal(SP.pieceName(KITS.kitMap.dinosaurs, 'n'), 'Velociraptor');
  assert.equal(SP.pieceName(KITS.kitMap.arctic, 'p'), 'Penguin');
  assert.ok(SP.pieceName(KITS.kitMap.cafe, 'q'));
  assert.equal(SP.pieceName(KITS.kitMap.classic, 'q'), '');
});

test('the 3D camera keeps the whole board in view from every side', () => {
  const fov = 26, pitches = [0.12, 0.6, 0.99, 1.35], t = Math.tan(fov * Math.PI / 360);
  for (const aspect of [0.7, 1, 1.6]) for (const pitch of pitches) for (let yaw = -3.2; yaw < 3.2; yaw += 0.2) {
    const D = SP.boardDist(yaw, pitch, fov, aspect);
    const cam = [Math.sin(yaw) * Math.cos(pitch) * D, Math.sin(pitch) * D, Math.cos(yaw) * Math.cos(pitch) * D];
    const f = cam.map(v => -v / D), rl = Math.hypot(f[2], f[0]), r = [-f[2] / rl, 0, f[0] / rl], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    for (const x of [-4.36, 4.36]) for (const z of [-4.36, 4.36]) for (const y of [-0.42, 0]) {
      const v = [x - cam[0], y - cam[1], z - cam[2]], dot = a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2], away = dot(f);
      assert.ok(away > 0.1 && Math.abs(dot(r)) <= away * t * aspect && Math.abs(dot(u)) <= away * t, `a corner is cut off at yaw ${yaw.toFixed(1)}, pitch ${pitch}, aspect ${aspect}`);
    }
  }
});

test('the Shop never sends you into a game to try something, and its preview is served fresh', async () => {
  const html = site('shop.html');
  assert.doesNotMatch(html, /\/chess-two\/\?/, 'no link into the game');
  assert.doesNotMatch(site('shop-preview.js'), /\/chess-two\/|location\.href/);
  assert.match(site('board3d.js'), /S\.orbit/, 'the 3D board still takes the preview\u2019s camera');
  const a = createApp({ dbPath: ':memory:', community: false }), srv = http.createServer(a.app);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const res = await fetch(`http://127.0.0.1:${srv.address().port}/shop`), text = await res.text();
  assert.match(text, /src="\/shop-preview\.js\?v=[0-9a-f]{10}"/);
  assert.match(text, /src="\/board3d\.js\?v=[0-9a-f]{10}"/);
  srv.close(); srv.closeAllConnections();
});
