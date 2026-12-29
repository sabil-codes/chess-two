// Every site page is served, uses the shared design system, and has what it needs.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../server/app.js');

test('site pages', async () => {
  const { app } = createApp({ dbPath: ':memory:' });
  const server = http.createServer(app);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = async p => { const r = await fetch(base + p); assert.equal(r.status, 200, p); return r.text(); };
  for (const p of ['/', '/play', '/login', '/signup', '/leaderboard', '/rules', '/account', '/finish', '/privacy', '/friends', '/shop', '/character', '/boss', '/review', '/analysis', '/learn', '/stats', '/train']){
    const html = await page(p);
    assert.match(html, /\/site\.css/, p + ' uses site.css');
    assert.match(html, /\/site\.js/, p + ' uses site.js');
  }
  const playHtml = await page('/play');
  for (const l of ['Easy', 'Normal', 'Hard']) assert.ok(playHtml.includes(l), l);
  assert.match(playHtml, /Master/);
  assert.match(playHtml, /live-online-count/);
  assert.match(playHtml, /Online now/);
  assert.doesNotMatch(playHtml, /\bbots?\b/i, 'the play page never talks about bots');
  assert.match(await page('/'), /data-worldmap/);
  assert.match(await page('/worldmap.js'), /c2:presence/);
  const friendsHtml = await page('/friends');
  assert.match(friendsHtml, /C2\.avatar/);
  assert.match(friendsHtml, /\/social\.js/);
  assert.match(await page('/social.js'), /C2\.flag/);
  const siteJs = await page('/site.js');
  assert.match(siteJs, /\/api\/presence/);
  assert.match(siteJs, /C2\.avatar/);
  const rulesHtml = await page('/rules');
  assert.match(rulesHtml, /Elo/, '/rules mentions Elo');
  assert.equal((rulesHtml.match(/class="pc-card"/g) || []).length, 6, '/rules shows the six pieces');
  assert.match(rulesHtml, /♙/, '/rules has pawn glyph');
  assert.match(rulesHtml, /♘/, '/rules has knight glyph');
  assert.match(rulesHtml, /♗/, '/rules has bishop glyph');
  assert.match(rulesHtml, /♖/, '/rules has rook glyph');
  assert.match(rulesHtml, /♕/, '/rules has queen glyph');
  assert.match(rulesHtml, /♔/, '/rules has king glyph');
  assert.match(rulesHtml, /Brushing past/, '/rules explains glancing hits');
  assert.match(rulesHtml, /equal.*piece.*size|same.*default.*hitbox/i, '/rules mentions equal piece sizes');
  assert.match(rulesHtml, /pause.*move|clock.*pause|\bpause\b.*animation|pause\s+while\s+pieces/, '/rules mentions turn-based pause during animations');
  assert.match(rulesHtml, /material advantage|\+[1-9]|material advantage \+\d/, '/rules mentions material advantage display');
  assert.doesNotMatch(rulesHtml, /data-auth="\/api\/login"/, '/rules has no auth form');
  assert.match(await page('/login'), /data-auth="\/api\/login"/);
  assert.match(await page('/signup'), /data-auth="\/api\/signup"/);
  assert.match(await page('/'), /id="demo"/);
  assert.match(await page('/'), /id="hero-3d"/);
  assert.equal((await fetch(base + '/vendor/three.min.js')).status, 200, '/vendor/three.min.js');
  assert.equal((await fetch(base + '/art/pages/hero.webp')).status, 200, 'the picture on the home page');
  assert.match(await page('/site.css'), /--brass/);
  assert.match(await page('/leaderboard'), /class="seg"/);
  assert.match(await page('/leaderboard'), /data-mode="turns"/);
  assert.match(await page('/leaderboard'), /data-mode="realtime"/);
  server.close();
});
