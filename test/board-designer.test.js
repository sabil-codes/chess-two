// The board designer: site/board-design.js (the choices, clean, checks, theme), server/board-designs.js (saving, equipping)
// and the hooks on the game page and in the Shop. Designs change only the look of the field.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../server/app.js');
const D = require('../site/board-design.js');
const BOARDS = require('../site/boards.js');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const LONG = 20000;
async function start(){
  const a = createApp({ dbPath: ':memory:' });
  const server = http.createServer(a.app);
  await new Promise((r, no) => { server.once('error', no); server.listen(0, '127.0.0.1', r); }); // the very address that is asked: on every address ('::'), a Mac can give out a port that another program already holds on 127.0.0.1
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    const call = async (method, url, body) => {
      const res = await fetch(base + url, { signal: AbortSignal.timeout(LONG), method, headers: Object.assign({ 'content-type': 'application/json', origin: base }, cookie ? { cookie } : {}), body: body && JSON.stringify(body) });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch (e) {}
      return { status: res.status, json, text };
    };
    return { get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}) };
  };
  // Nothing here waits for ever: an ask is given up after LONG and made again on a new connection (three times at most), every
  // answer is read to its end, and closing does not wait for a connection that will not close.
  const page = async url => { for (let i = 1; ; i++) try { const res = await fetch(base + url, { headers: { connection: 'close' }, signal: AbortSignal.timeout(LONG) }); return { status: res.status, text: await res.text() }; } catch (e) { if (i === 3) throw new Error(`${url}: no answer, ${i} times: ${e.message}`); console.log(`WARN board designer test: ${url} did not answer (${e.name}), asked again`); } };
  const stop = async () => { const shut = new Promise(r => server.close(r)); server.closeAllConnections(); let t; await Promise.race([shut, new Promise(r => { t = setTimeout(r, 5000); })]); clearTimeout(t); server.closeAllConnections(); server.unref(); };
  return { base, client, page, stop };
}

// a 2D context that takes every call and remembers nothing, to run the decor in Node
function stubCtx(){
  const calls = { n: 0 };
  const grad = { addColorStop(){} };
  const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'calls' ? calls : k.startsWith('create') ? () => grad : () => { calls.n++; }, set: (t, k, v) => { t[k] = v; return true; } });
  return ctx;
}

test('clean() keeps only known fields, real colours and listed choices', () => {
  const s = D.clean({ name: '  <b>Mine</b>\u0007   board  ', felt: '#ABCDEF', felt2: 'red', chalk: '#12345', pattern: 'rays', frame: 'lasers', corners: 'gems', patternStrength: 7, extra: 'x', decor: 'function(){}' });
  assert.equal(s.name, 'bMine/b board');
  assert.equal(s.felt, '#abcdef');
  assert.equal(s.felt2, D.DEFAULT.felt2);
  assert.equal(s.chalk, D.DEFAULT.chalk);
  assert.equal(s.pattern, 'rays'); assert.equal(s.frame, 'none'); assert.equal(s.corners, 'gems');
  assert.equal(s.patternStrength, 1);
  assert.ok(!('extra' in s) && !('decor' in s));
  assert.deepEqual(Object.keys(D.clean(null)).sort(), Object.keys(D.DEFAULT).sort());
  assert.equal(D.clean({ name: 'x'.repeat(80) }).name.length, 24);
  assert.equal(D.clean({ name: '   ' }).name, D.DEFAULT.name);
  assert.deepEqual(D.clean(D.clean({ felt: '#102030', pattern: 'waves' })), D.clean({ felt: '#102030', pattern: 'waves' }), 'clean is stable');
});

test('every board in the Shop passes the readability checks, and unreadable lines are stopped', () => {
  for (const b of BOARDS.BOARDS) assert.ok(!D.checks(D.fromBoard(b)).some(c => c.level === 'stop'), b.id);
  const same = D.checks({ felt: '#3a5675', felt2: '#3a5675', chalk: '#3a5675' });
  assert.ok(same.some(c => c.level === 'stop' && c.key === 'lines'));
  assert.ok(D.checks({ felt: '#f4f0e6', felt2: '#e8e2d4', chalk: '#20201c' }).some(c => c.key === 'white' && c.level === 'note'));
  assert.ok(!D.checks(D.DEFAULT).length, 'the default design has nothing to warn about');
});

test('pieces stay readable on any field: each side\'s body or outline stands clear of it', () => {
  // site/kits.js: White is light with a dark outline, Black dark with a bright outline (the plain set's colours here)
  const W = ['#f6f0df', '#2a2018'], B = ['#3a312a', '#f3d795'];
  const best = (side, f) => Math.max(D.contrast(side[0], f), D.contrast(side[1], f));
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15){
    const f = '#' + [r, g, b].map(v => ('0' + v.toString(16)).slice(-2)).join('');
    assert.ok(best(W, f) >= 3 && best(B, f) >= 3, f);
  }
});

test('theme() is a board theme in the shape of site/boards.js, and every decor draws', () => {
  const T = D.theme(D.DEFAULT, 'design-7');
  assert.equal(T.id, 'design-7'); assert.equal(T.felt, D.DEFAULT.felt);
  assert.match(T.chalk, /^rgba\(\d+,\d+,\d+,$/, 'chalk ends in a comma, like the built-in themes');
  assert.deepEqual(Object.keys(T.b3).sort(), ['br', 'em', 'slab']);
  assert.equal(T.decor, null, 'a plain design has no decor to paint');
  let drawn = 0;
  for (const p of D.PATTERNS) for (const f of D.FRAMES) for (const c of D.CORNERS){
    const B = D.theme({ pattern: p.id, frame: f.id, corners: c.id });
    if (!B.decor) continue;
    const ctx = stubCtx(); B.decor(ctx, 50, 8); assert.ok(ctx.calls.n > 0, [p.id, f.id, c.id].join()); drawn++;
  }
  assert.equal(drawn, D.PATTERNS.length * D.FRAMES.length * D.CORNERS.length - 1);
  // starting from a board copies its colours
  const g = D.fromBoard(BOARDS.map.grove);
  assert.equal(g.felt, BOARDS.map.grove.felt); assert.equal(g.glow, BOARDS.map.grove.b3.em); assert.equal(g.chalk, '#3c240e');
  assert.ok(D.isId('design-12') && !D.isId('grove') && !D.isId('design-') && !D.isId('design-1;x'));
});

test('the designer only changes looks: no engine, rules or piece code', () => {
  const src = read('site/board-design.js') + read('server/board-designs.js');
  assert.doesNotMatch(src, /engine\/|ChessTwoEngine|setParams|SCHEMA|cleanParams|G\.rad|captureLine/);
  const mig = fs.readdirSync(path.join(ROOT, 'server', 'migrations')).filter(f => /board-designs/.test(f));
  assert.deepEqual(mig, ['119-board-designs.sql']);
});

test('designs: save, list, edit, equip, take off and delete; private to their owner', async () => {
  const s = await start();
  try {
    const guest = s.client();
    assert.equal((await guest.get('/api/board-designs')).status, 401);
    assert.equal((await guest.post('/api/board-designs', { spec: D.DEFAULT })).status, 401);

    const a = s.client(), b = s.client();
    assert.ok((await a.post('/api/signup', { username: 'designer1', password: 'longenough' })).status < 300);
    assert.ok((await b.post('/api/signup', { username: 'designer2', password: 'longenough' })).status < 300);

    assert.equal((await a.post('/api/board-designs', {})).status, 400);
    const bad = await a.post('/api/board-designs', { spec: { felt: '#304050', felt2: '#304050', chalk: '#304050' } });
    assert.equal(bad.status, 400); assert.match(bad.json.error, /lines/);

    const made = await a.post('/api/board-designs', { spec: { name: 'Sunset <i>', felt: '#c06030', felt2: '#602818', chalk: '#fff0d8', pattern: 'rays', frame: 'studs', extra: 1 } });
    assert.equal(made.status, 200);
    const d = made.json.design;
    assert.equal(d.key, 'design-' + d.id); assert.equal(d.spec.name, 'Sunset i'); assert.ok(!('extra' in d.spec));

    let list = await a.get('/api/board-designs');
    assert.equal(list.json.designs.length, 1); assert.equal(list.json.max, D.MAX); assert.equal(list.json.equipped, '');
    assert.equal((await a.get('/api/board-designs/' + d.id)).json.design.spec.pattern, 'rays');

    // someone else can't see, change, use or delete it
    assert.equal((await b.get('/api/board-designs/' + d.id)).status, 404);
    assert.equal((await b.post('/api/board-designs/' + d.id, { spec: D.DEFAULT })).status, 404);
    assert.equal((await b.post(`/api/board-designs/${d.id}/equip`)).status, 404);
    assert.equal((await b.post(`/api/board-designs/${d.id}/delete`)).status, 404);
    assert.equal((await b.get('/api/board-designs')).json.designs.length, 0);
    assert.equal((await a.get('/api/board-designs/abc')).status, 404);

    const ed = await a.post('/api/board-designs/' + d.id, { spec: Object.assign({}, d.spec, { corners: 'stars' }) });
    assert.equal(ed.status, 200); assert.equal(ed.json.design.spec.corners, 'stars');

    // equip: the session's user has it on, so the game page asks for it
    const eq = await a.post(`/api/board-designs/${d.id}/equip`);
    assert.equal(eq.json.boardId, d.key);
    assert.equal((await a.get('/api/session')).json.user.equipped_board, d.key);
    // the Shop's free board takes it off again
    assert.equal((await a.post('/api/shop/board', { boardId: '' })).status, 200);
    assert.equal((await a.get('/api/session')).json.user.equipped_board, '');
    // deleting the one that is on takes it off
    await a.post(`/api/board-designs/${d.id}/equip`);
    const del = await a.post(`/api/board-designs/${d.id}/delete`);
    assert.equal(del.json.equipped, '');
    assert.equal((await a.get('/api/session')).json.user.equipped_board, '');
    assert.equal((await a.get('/api/board-designs/' + d.id)).status, 404);

    // at most MAX each
    for (let i = 0; i < D.MAX; i++) assert.equal((await a.post('/api/board-designs', { spec: { name: 'B' + i } })).status, 200);
    const full = await a.post('/api/board-designs', { spec: { name: 'one too many' } });
    assert.equal(full.status, 400); assert.match(full.json.error, /Delete one/);
    list = await a.get('/api/board-designs'); assert.equal(list.json.designs.length, D.MAX);
  } finally { await s.stop(); }
});

test('the designer page, the Shop link and the game page hook', async () => {
  const s = await start();
  try {
    const r = await s.page('/board-designer'); assert.equal(r.status, 200);
    const html = r.text;
    assert.match(html, /\/site\.css/); assert.match(html, /\/site\.js/); assert.match(html, /\/board-design\.js/); assert.match(html, /\/board-designer\.css/);
    assert.equal((await s.page('/board-designer.css')).status, 200);
    assert.match(html, /<main class="container">/);
    const js = await s.page('/board-design.js'); assert.equal(js.status, 200);
  } finally { await s.stop(); }
  assert.match(read('site/shop.js'), /href="\/board-designer"/); // the v4.15 Shop draws its shelves in shop.js
  const game = read('chess-two/index.html');
  assert.match(game, /'boards\.js','board-design\.js'/, 'the game page loads the designs');
  const apply = game.slice(game.indexOf('function applyBoard(){'), game.indexOf('function boardDecorLayer(){'));
  assert.match(apply, /SquarelessBoardDesign\.need\(id, L, applyBoard\)/);
});
