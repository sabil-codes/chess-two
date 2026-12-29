// The regular chess page: served with everything it needs, linked from the rest of the site, and clear about which game it is.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createApp } = require('../server/app.js');
const C = require('../engine/chess.js');

test('the page, its files, and the ways to it', async () => {
  const { app } = createApp({ dbPath: ':memory:' }), server = http.createServer(app);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = async p => { const r = await fetch(base + p); assert.equal(r.status, 200, p); return r.text(); };
  const html = await get('/chess');
  for (const f of ['/site.css', '/site.js', '/chess.css', '/engine/chess.js', '/engine/chess-ai.js', '/chess-board.js', '/chess-page.js']){
    const m = html.match(new RegExp('(?:src|href)="(' + f.replace(/[.]/g, '\\.') + '\\?v=[0-9a-f]{10})"'));
    assert.ok(m, f + ' is loaded with a version'); assert.ok((await get(m[1])).length > 500);
  }
  assert.match(html, /<title>Regular chess/); assert.match(html, /href="\/play">Play Squareless Chess/);
  assert.doesNotMatch(html, /\bbots?\b/i);
  const site = await get('/site.js');
  assert.ok(site.includes("['/chess', 'Regular chess']")); assert.match(site, /simulated players/, 'the footer discloses simulated players');
  assert.match(await get('/leaderboard'), /data-mode="chess"/); assert.match(await get('/play'), /href="\/chess"/);
  // every element the script looks up by id is on the page
  const js = await get('/chess-page.js'), ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]).concat(['join-now']));
  for (const m of js.matchAll(/\$\('([a-z0-9-]+)'\)/g)) assert.ok(ids.has(m[1]), '#' + m[1]);
  server.close(); server.closeAllConnections();
});

test('every piece has a drawing, and premoves reach where the piece could go', () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../site/chess-board.js'), 'utf8'), { window });
  const P = window.RegularChessPieces;
  for (const t of 'pnbrqk') for (const c of 'wb') assert.match(P.svg(t, c), /^<svg[^>]*aria-hidden="true">.*<\/svg>$/);
  assert.deepEqual([...P.reach('n', 'w', 'a1')].sort(), ['b3', 'c2']);
  assert.deepEqual([...P.reach('p', 'b', 'e7')].sort(), ['d6', 'e5', 'e6', 'f6']);
  assert.ok(P.reach('k', 'w', 'e1').includes('g1') && !P.reach('k', 'b', 'e1').includes('g1'));
  // anything legal is somewhere a premove may ask for
  const g = C.create('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  for (const m of g.moves()) { const p = g.get(m.from); assert.ok(P.reach(p.type, p.color, m.from).includes(m.to), m.uci); }
});
