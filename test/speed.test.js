// What keeps the site quick: 3D scripts that come after the page, the smaller content file, versioned model files, and
// database questions that stay cheap for a player with thousands of games. See "Speed" in AGENTS.md.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createApp } = require('../server/app.js');

const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
async function start(){
  const a = createApp({ dbPath: ':memory:', community: false }), server = http.createServer(a.app); a.attach(server);
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}`;
  return { ...a, base, stop: () => { server.close(); server.closeAllConnections(); } };
}

test('no page but the game waits for Three.js: it comes once the page has filled in', async t => {
  const s = await start(); t.after(s.stop);
  const home = await (await fetch(s.base + '/')).text(); assert.ok(!/<script\b[^>]*(?:three\.min|avatar3d|board3d)/.test(home), 'the home page has no 3D at all');
  for (const p of ['/shop', '/character', '/story']){
    const html = await (await fetch(s.base + p)).text(), tags = html.match(/<script\b[^>]*\bsrc="[^"]*"[^>]*>/g);
    const three = tags.find(x => x.includes('/vendor/three.min.js'));
    assert.match(three, /type="c2\/later"/, p); assert.match(three, /\?v=[0-9a-f]{10}"/, p + ' still asks for today\'s version');
    for (const x of tags) if (/c2\/later/.test(x)) assert.ok(!/defer|async/.test(x), x);
    // the order counts: whatever draws with Three.js is listed after it
    const later = tags.filter(x => /c2\/later/.test(x)); assert.equal(later[0], three, p);
    assert.ok(!tags.some(x => !/c2\/later/.test(x) && /(?:board3d|pieces3d|avatar3d|story\/(?:kit|stage|map|film))\.js/.test(x)), p);
  }
  assert.match(read('site/site.js'), /script\[type="c2\/later"\]/);
});

test('the content file without the story is what pages without a story load', () => {
  const vm = require('node:vm'), load = f => { const w = { }; w.window = w; vm.runInNewContext(read(f), w); return w.SquarelessContent; };
  const all = load('site/content-pack.js'), items = load('site/content-items.js');
  assert.equal(items.story, undefined); assert.equal(items.scenes, undefined); assert.equal(items.battlepass, undefined);
  for (const k of ['kits', 'intros', 'bits', 'flavor']) assert.deepEqual(JSON.stringify(items[k]), JSON.stringify(all[k]), k);
  assert.equal(items.kitArt.map(k => k.id).join(), all.kitArt.map(k => k.id).join()); assert.equal(items.introArt.length, all.introArt.length);
  assert.equal(JSON.stringify(items.site.intros), JSON.stringify(all.site.intros));
  assert.ok(read('site/content-items.js').length < read('site/content-pack.js').length / 2.5);
  for (const p of ['shop', 'puzzles', 'daily', 'boss', 'battlepass']) assert.match(read(`site/${p}.html`), /src="\/content-items\.js" defer/, p);
  assert.match(read('site/story.html'), /src="\/content-pack\.js" defer/);
  assert.match(read('chess-two/index.html'), /\[\?&\]story=.*\? 'content-pack\.js' : 'content-items\.js'/, 'a story match gets the story');
});

test('3D models are kept by the browser, by the version of their folder', async t => {
  const s = await start(); t.after(s.stop);
  const w = {}; new Function('window', (await (await fetch(s.base + '/character')).text()).match(/<script>(window\.C2V=.*?)<\/script>/)[1])(w);
  const url = w.C2V('/avatars3d/m/chud_m.glb'); assert.match(url, /\?v=[0-9a-f]{10}$/);
  assert.equal(url.split('=')[1], w.C2V('/avatars3d/motion.bin').split('=')[1]);
  assert.match((await fetch(s.base + url)).headers.get('cache-control'), /max-age=31536000, immutable/);
  for (const u of ['/avatars3d/m/chud_m.glb', '/avatars3d/m/chud_m.glb?v=0123456789']) assert.doesNotMatch((await fetch(s.base + u)).headers.get('cache-control') || '', /immutable/, u);
});

test('the number in the top bar costs one number, and who is online is worked out once for everybody', async t => {
  const s = await start(); t.after(s.stop);
  const brief = await (await fetch(s.base + '/api/presence?brief=1')).json(), full = await (await fetch(s.base + '/api/presence')).json();
  assert.deepEqual(Object.keys(brief), ['online']); assert.deepEqual(Object.keys(full), ['online', 'players', 'games']);
});

test('a profile and the rivals list ask the indexes, and give what the plain questions gave', async t => {
  const s = await start(); t.after(s.stop); const db = s.db;
  const r = await fetch(s.base + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'manygames', password: 'longenough' }) });
  const cookie = r.headers.get('set-cookie').split(';')[0], me = db.prepare("SELECT id FROM users WHERE username = 'manygames'").get().id;
  const ids = [me]; for (let i = 0; i < 12; i++) ids.push(Number(db.prepare("INSERT INTO users (username, pass_hash, created_at, is_bot) VALUES (?, 'x', 1, ?)").run('rival' + i, i % 6 === 5 ? 1 : 0).lastInsertRowid));
  const cols = db.prepare('PRAGMA table_info(games)').all().filter(c => c.notnull && c.dflt_value === null && !['id', 'white_id', 'black_id', 'started_at', 'ended_at', 'mode'].includes(c.name));
  const add = db.prepare(`INSERT INTO games (id, white_id, black_id, started_at, ended_at, mode${cols.map(c => ', ' + c.name).join('')}) VALUES (?, ?, ?, ?, ?, 'turns'${cols.map(c => ', ' + (/INT|REAL/.test(c.type) ? '1' : c.name === 'winner' ? "'w'" : "'[]'")).join('')})`);
  let x = 7; const rnd = n => (x = (x * 1103515245 + 12345) % 2147483648) % n;
  for (let i = 0; i < 400; i++){ const a = ids[rnd(3) ? 0 : rnd(13)], b = ids[1 + rnd(12)]; if (a === b) continue; const w = rnd(2); add.run('g' + i, w ? a : b, w ? b : a, 1000 * i, 1000 * i + 500); }
  const want = db.prepare('SELECT id FROM games WHERE white_id = ? OR black_id = ? ORDER BY ended_at DESC LIMIT 50').all(me, me).map(g => g.id);
  const got = (await (await fetch(s.base + '/api/users/manygames')).json()).games.map(g => g.id); assert.equal(got.length, 50); assert.deepEqual(got, want);
  const count = new Map(); for (const g of db.prepare('SELECT white_id w, black_id b, ended_at t FROM games WHERE white_id = ? OR black_id = ?').all(me, me)){ const o = g.w === me ? g.b : g.w, c = count.get(o) || { n: 0, t: 0 }; count.set(o, { n: c.n + 1, t: Math.max(c.t, g.t) }); }
  const plain = [...count].filter(([o, c]) => c.n >= 2 && !db.prepare('SELECT is_bot FROM users WHERE id = ?').get(o).is_bot).sort((a, b) => b[1].n - a[1].n || b[1].t - a[1].t).slice(0, 5).map(([o, c]) => [db.prepare('SELECT username FROM users WHERE id = ?').get(o).username, c.n, c.t]);
  const rivals = (await (await fetch(s.base + '/api/rivals', { headers: { cookie } })).json()).rivals.map(v => [v.username, v.games, v.last]); assert.deepEqual(rivals, plain);
});
