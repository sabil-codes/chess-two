// The private side game (server/zoo.js, zoo/sim.js): nobody but the admin and the accounts they let in can tell it is
// there, the server decides every change, and the rules do what the story and the page promise.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const Z = require('../zoo/sim.js');

const ROOT = path.join(__dirname, '..');
const H = Z.HOUR;
const open = new Set();
test.after(() => { for (const s of open){ s.close(); s.closeAllConnections(); } });

async function start(){
  const clock = { t: Date.parse('2027-03-01T15:00:00Z') };
  const a = createApp({ dbPath: ':memory:', community: false, now: () => clock.t });
  const server = http.createServer(a.app); await new Promise(r => server.listen(0, '127.0.0.1', r)); open.add(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (cookie, m, u, b, accept) => fetch(base + u, { method: m, redirect: 'manual', headers: Object.assign({ 'content-type': 'application/json', accept: accept || 'application/json' }, cookie ? { cookie, origin: base } : {}), body: b && JSON.stringify(b) })
    .then(async x => ({ status: x.status, headers: x.headers, text: await x.text() }));
  const player = async (name, opts = {}) => {
    const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    const cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json();
    a.db.prepare('UPDATE users SET username = ?, is_guest = ?, is_admin = ? WHERE id = ?').run(name, opts.guest ? 1 : 0, opts.admin ? 1 : 0, id);
    const p = { id, name, cookie, get: (u, acc) => call(cookie, 'GET', u, null, acc), post: (u, b) => call(cookie, 'POST', u, b || {}) };
    p.json = async (u, b) => { const x = b === undefined ? await p.get(u) : await p.post(u, b); return Object.assign({ status: x.status }, JSON.parse(x.text)); };
    return p;
  };
  const anon = { get: (u, acc) => call('', 'GET', u, null, acc), post: (u, b) => call('', 'POST', u, b || {}) };
  return { ...a, clock, base, player, anon };
}

// every address of the game, as a page and as the API
const ADDRS = [['GET', '/zoo', 'text/html'], ['GET', '/zoo/', 'text/html'], ['GET', '/zoo/game.js', '*/*'], ['GET', '/zoo/sim.js', '*/*'], ['GET', '/zoo/all.js', '*/*'], ['GET', '/api/zoo/state'], ['POST', '/api/zoo/act', null, { type: 'gift' }], ['GET', '/api/zoo/access'], ['POST', '/api/zoo/access', null, { username: 'x' }]];
const nowhere = ([m, u, acc]) => [m, u.startsWith('/api') ? '/api/nothing-here' : '/nothing-here' + (u.endsWith('.js') ? '.js' : ''), acc];

test('for everyone it was not made for, every address answers exactly like one that does not exist', async () => {
  const t = await start();
  const plain = await t.player('someone'), guest = await t.player('Guest123', { guest: true });
  for (const who of [t.anon, plain, guest]){
    for (const [m, u, acc, body] of ADDRS){
      const [nm, nu] = nowhere([m, u, acc]);
      const x = m === 'GET' ? await who.get(u, acc) : await who.post(u, body), y = nm === 'GET' ? await who.get(nu, acc) : await who.post(nu, body);
      assert.equal(x.status, y.status, `${m} ${u} status`);
      assert.equal(x.text, y.text, `${m} ${u} body`);
      assert.equal(x.headers.get('content-type'), y.headers.get('content-type'), `${m} ${u} type`);
      assert.doesNotMatch(x.text, /zoo/i, 'not a word of it');
    }
  }
});

test('asking which methods an address takes, or an address that cannot be read, gives nothing away either', async () => {
  const t = await start(), ask = async (method, u) => { const x = await fetch(t.base + u, { method }); return [x.status, x.headers.get('allow'), (await x.text()).replaceAll('/zoo', '/nothing')]; };
  for (const [m, u] of [['OPTIONS', '/zoo'], ['OPTIONS', '/zoo/game.js'], ['OPTIONS', '/api/zoo/state'], ['OPTIONS', '/api/zoo/act'], ['OPTIONS', '/api/zoo/access'], ['GET', '/zoo/%zz'], ['GET', '/zoo/art/%zz']])
    assert.deepEqual(await ask(m, u), await ask(m, u.replace('/api/zoo', '/api/nothing').replace(/^\/zoo/, '/nothing')), m + ' ' + u);
});

test('the admin can open it; files are private and only the listed ones are served', async () => {
  const t = await start();
  const admin = await t.player('boss', { admin: true });
  const page = await admin.get('/zoo', 'text/html');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.equal(page.headers.get('cache-control'), 'private, no-store', 'nothing in between keeps it');
  assert.match(page.text, /\/zoo\/all\.js/); assert.doesNotMatch(page.text, /\/zoo\/game\.js/);
  // one file holds every script of the page, in its order, and one every style
  const list = [...fs.readFileSync(path.join(ROOT, 'zoo', 'index.html'), 'utf8').matchAll(/(?:src|href)="\/zoo\/([\w.-]+)"/g)].map(m => m[1]), all = { js: await admin.get('/zoo/all.js', '*/*'), css: await admin.get('/zoo/all.css', '*/*') }; let at = { js: 0, css: 0 };
  for (const f of list){ const k = f.endsWith('.css') ? 'css' : 'js', i = all[k].text.indexOf(fs.readFileSync(path.join(ROOT, 'zoo', f), 'utf8'), at[k]); assert.ok(i >= 0, f + ' is in, and in its place'); at[k] = i + 1; }
  assert.ok(list.length > 45); assert.doesNotThrow(() => new Function(all.js.text)); for (const k of ['js', 'css']) assert.equal(all[k].headers.get('cache-control'), 'private, no-cache', 'only her own browser may keep it, and it has to ask'); assert.match(all.css.headers.get('content-type'), /css/);
  // speed: her browser has it already and asks: nothing is sent again. Somebody who is not let in and has a copy gets the usual 404
  const again = (cookie, tag) => fetch(t.base + '/zoo/all.js', { headers: { cookie, 'if-none-match': tag, 'cache-control': 'max-age=0' } }), tag = all.js.headers.get('etag'); assert.ok(tag);
  { const x = await again(admin.cookie, tag); assert.equal(x.status, 304); assert.equal(await x.text(), ''); assert.equal((await again(admin.cookie, 'W/"old"')).status, 200); const o = await t.player('stranger'); assert.equal((await again(o.cookie, tag)).status, 404); assert.equal((await again('', tag)).status, 404); }
  for (const f of ['sim.js', 'sprites.js', 'music.js', 'scenes.js', 'game.js', 'zoo.css']){
    const x = await admin.get('/zoo/' + f, '*/*'); assert.equal(x.status, 200, f); assert.equal(x.headers.get('cache-control'), 'private, no-store');
  }
  for (const bad of ['/zoo/nope.js', '/zoo/..%2Fserver%2Fdb.js', '/zoo/%2e%2e/package.json', '/zoo/index.htm']) assert.equal((await admin.get(bad, 'text/html')).status, 404, bad);
  const s = await admin.json('/api/zoo/act', { type: 'first', do: 'done' });
  assert.equal(s.status, 200); assert.equal(s.admin, true); assert.equal(s.keeper, 'Hanan', 'whose zoo it is, when no other name is set');
  assert.equal(s.state.animals.length, 5); assert.equal(s.board.length, 2);
});

test('the admin lets one account in by username; it can play, nobody else can, and it can be taken away', async () => {
  const t = await start();
  const admin = await t.player('boss', { admin: true }), her = await t.player('Sunflower'), other = await t.player('other');
  assert.equal((await her.get('/api/zoo/state')).status, 404);
  assert.equal((await admin.json('/api/zoo/access', { username: 'nobody-at-all' })).status, 404);
  const g = await admin.json('/api/zoo/access', { username: 'sunflower', name: 'Sunny <b>' });
  assert.equal(g.status, 200); assert.equal(g.username, 'Sunflower');
  const s = await her.json('/api/zoo/state');
  assert.equal(s.status, 200); assert.equal(s.keeper, 'Sunny b', 'the name, cleaned'); assert.equal(s.admin, false);
  assert.equal((await her.get('/zoo', 'text/html')).status, 200);
  assert.equal((await other.get('/api/zoo/state')).status, 404, 'still hidden from others');
  // a keeper who is not the admin cannot see or change who has it, and the admin's skip button does nothing for them
  assert.equal((await her.get('/api/zoo/access')).status, 404);
  assert.equal((await her.post('/api/zoo/access', { username: 'other' })).status, 404);
  const sk = await her.json('/api/zoo/act', { type: 'skip', hours: 24 });
  assert.equal(sk.ok, false);
  const list = await admin.json('/api/zoo/access');
  assert.deepEqual(list.people.map(p => p.username), ['Sunflower']);
  assert.equal((await admin.json('/api/zoo/access/remove', { user_id: her.id })).ok, true);
  assert.equal((await her.get('/api/zoo/state')).status, 404, 'gone again');
});

test('the server keeps the zoo: actions are checked, saved, and time passes between visits', async () => {
  const t = await start();
  const admin = await t.player('boss', { admin: true });
  let s = await admin.json('/api/zoo/act', { type: 'first', do: 'done' });
  const hippo = s.state.animals.find(a => a.sp === 'hippo');
  assert.equal((await admin.json('/api/zoo/act', { type: 'feed', id: hippo.id, food: 'poison' })).ok, false);
  assert.equal((await admin.json('/api/zoo/act', { type: 'feed', id: 9999, food: 'milk' })).ok, false);
  assert.equal((await admin.post('/api/zoo/act', [1, 2])).status, 400);
  assert.equal((await admin.post('/api/zoo/act', { type: 'skip', hours: 1e9 })).status, 400);
  const fed = await admin.json('/api/zoo/act', { type: 'feed', id: hippo.id, food: 'milk' });
  assert.equal(fed.ok, true); assert.equal(fed.said, 'yum');
  const after = fed.state.animals.find(a => a.id === hippo.id);
  assert.ok(after.food > hippo.food);
  t.clock.t += 10 * H;
  s = await admin.json('/api/zoo/state');
  assert.ok(s.state.animals.find(a => a.id === hippo.id).food < after.food, 'hungry again later');
  // the page can be made to say anything: hearts come from the server only
  const before = s.state.hearts;
  await admin.post('/api/zoo/act', { type: 'gift', hearts: 99999 });
  assert.ok((await admin.json('/api/zoo/state')).state.hearts < before + 100);
});

// ---------- the rules ----------
const T0 = Date.parse('2027-03-01T15:00:00Z');
const sp = (s, id) => s.animals.find(a => a.sp === id);

test('chapter one plays through: name, feed, medicine, bath, cuddle, bed', () => {
  const s = Z.newState(T0, 'H'); let t = T0;
  const go = a => { t += 60000; const r = Z.act(s, a, t); assert.ok(r.ok, JSON.stringify(a) + ' ' + r.error); };
  assert.equal(Z.storyView(s).step, 0);
  go({ type: 'name', id: sp(s, 'otter').id, name: '  Pip!!<script>  ' });
  assert.equal(sp(s, 'otter').name, 'Pipscript', 'names are cleaned');
  go({ type: 'feed', id: sp(s, 'hippo').id, food: 'milk' });
  go({ type: 'medicine', id: sp(s, 'monkey').id });
  assert.equal(sp(s, 'monkey').sick, false);
  go({ type: 'bathe', id: sp(s, 'duck').id });
  go({ type: 'cuddle', id: sp(s, 'bear').id });
  assert.equal(Z.storyView(s).step, 5);
  go({ type: 'place', item: 'bed', x: 3, y: 4 });
  assert.equal(s.story.arc, 1, 'on to chapter two');
  assert.ok(s.events.some(e => e.k === 'arc' && e.arc === 'home'));
});

test('neglect: an animal left alone for days gets hungry and sad, and nothing worse (all of it in zoo-safe.test.js)', () => {
  const s = Z.newState(T0, 'H');
  Z.tick(s, T0 + 30 * H);
  const otter = sp(s, 'otter');
  assert.ok(otter && otter.alive, 'still here after a day');
  assert.ok(['hungry', 'sick', 'dirty', 'sad'].includes(Z.mood(otter)));
  Z.tick(s, T0 + 4 * Z.DAY);
  assert.equal(s.animals.length, 5, 'four days of nothing, and everybody is here');
  assert.equal(s.memorial.length, 0);
  assert.ok(s.animals.every(a => a.food < 25 && a.joy < 25 && a.health >= 60)); assert.ok(!s.events.some(e => e.k === 'farewell'));
});

test('a cared-for animal is fine after a day away', () => {
  const s = Z.newState(T0, 'H'); let t = T0;
  for (const a of s.animals){ a.food = a.joy = a.clean = a.health = 100; a.sick = false; }
  Z.tick(s, t + 20 * H);
  assert.equal(s.animals.length, 5);
  assert.ok(s.animals.every(a => a.health >= 90));
});

test('growing up takes care and time, and the teen phase comes before grown-up', () => {
  const s = Z.newState(T0, 'H'); let t = T0;
  const b = sp(s, 'bear');
  const careFor = () => { Z.tick(s, t); b.food = b.joy = b.clean = 30; for (const k of ['feed', 'play', 'bathe']) Z.act(s, k === 'feed' ? { type: k, id: b.id, food: b.stage ? 'honey' : 'milk' } : { type: k, id: b.id }, t); };
  for (let i = 0; i < 12; i++){ t += H; careFor(); }
  assert.equal(b.stage, 0, 'enough care, not enough time');
  t = T0 + Z.DAY + H; careFor();
  assert.equal(b.stage, 1); assert.equal(Z.kindName(b), 'Lumberling');
  assert.ok(s.events.some(e => e.k === 'grow' && e.stage === 1));
  for (let d = 0; d < 3; d++) for (let i = 0; i < 8; i++){ t += 3 * H; careFor(); }
  assert.equal(b.stage, 2); assert.equal(Z.kindName(b), 'Bear');
});

test('two grown-ups of different kinds make an egg that hatches into a hybrid', () => {
  const s = Z.newState(T0, 'H'); let t = T0;
  const x = sp(s, 'otter'), y = sp(s, 'hippo');
  for (const a of [x, y]){ a.stage = 2; a.health = a.joy = a.food = a.clean = 100; }
  assert.equal(Z.act(s, { type: 'pair', a: x.id, b: y.id }, t).ok, false, 'needs a nest');
  s.decor.owned.nest = 1;
  assert.ok(Z.act(s, { type: 'place', item: 'nest', x: 2, y: 5 }, t).ok);
  assert.ok(Z.act(s, { type: 'pair', a: x.id, b: y.id }, t).ok);
  assert.equal(s.eggs.length, 1);
  assert.equal(Z.act(s, { type: 'pair', a: x.id, b: y.id }, t + H).ok, false, 'a rest between');
  for (const a of s.animals){ a.food = a.joy = a.clean = a.health = 100; }
  Z.tick(s, t + Z.EGG_TIME + 1000);
  assert.equal(s.eggs.length, 0);
  const baby = s.animals.find(a => a.parents.length === 2);
  assert.ok(baby, 'hatched'); assert.equal(baby.stage, 0);
  assert.equal(baby.genes.sp, 'hybrid'); assert.deepEqual(baby.genes.kind.sort(), ['hippo', 'otter']);
  for (const k of ['body', 'ears', 'snout', 'tail']) assert.ok([x.genes[k], y.genes[k]].includes(baby.genes[k]), k + ' from a parent');
  assert.match(Z.hybridName(baby.genes), /^[A-Z][a-z]+$/);
  assert.ok(s.events.some(e => e.k === 'hatch'));
});

test('hybrid names join the halves without stutter', () => {
  assert.equal(Z.hybridName({ sp: 'hybrid', pre: 'Hip', suf: 'ippo' }), 'Hippo');
  assert.equal(Z.hybridName({ sp: 'hybrid', pre: 'Duck', suf: 'otter' }), 'Duckotter');
  assert.equal(Z.hybridName({ sp: 'hybrid', pre: 'Pen', suf: 'anda' }), 'Penanda');
});

test('the rescue board: two a day, the same all day, each welcomed once, new ones tomorrow', () => {
  const s = Z.newState(T0, 'H');
  const b1 = Z.rescueBoard(s, T0), b2 = Z.rescueBoard(s, T0 + 3 * H);
  assert.equal(b1.length, 2); assert.deepEqual(b1.map(b => b.sp), b2.map(b => b.sp));
  for (const b of b1){ assert.ok(Z.BY_SP[b.sp]); assert.match(b.story, /\.$/); }
  assert.ok(Z.act(s, { type: 'adopt', rescue: b1[0].id }, T0 + H).ok);
  assert.equal(s.animals.length, 6);
  assert.equal(Z.act(s, { type: 'adopt', rescue: b1[0].id }, T0 + 2 * H).ok, false);
  assert.ok(Z.rescueBoard(s, T0 + 2 * H)[0].taken);
  const tomorrow = Z.rescueBoard(s, T0 + Z.DAY);
  assert.ok(tomorrow.every(b => !b.taken));
});

test('the house: things fit their spot, wall things on the wall, nothing on top of anything', () => {
  const s = Z.newState(T0, 'H');
  Object.assign(s.decor.owned, { rug: 1, lights: 1, sofa: 1 });
  assert.equal(Z.act(s, { type: 'place', item: 'lights', x: 2, y: 5 }, T0).ok, false, 'lights hang on the wall');
  assert.ok(Z.act(s, { type: 'place', item: 'lights', x: 2, y: 0 }, T0).ok);
  assert.equal(Z.act(s, { type: 'place', item: 'sofa', x: 4, y: 0 }, T0).ok, false, 'a sofa stands on the floor');
  assert.equal(Z.act(s, { type: 'place', item: 'sofa', x: 11, y: 4 }, T0).ok, false, 'off the edge');
  assert.ok(Z.act(s, { type: 'place', item: 'rug', x: 4, y: 4 }, T0).ok);
  assert.ok(Z.act(s, { type: 'place', item: 'sofa', x: 5, y: 5 }, T0).ok, 'furniture may stand on a rug');
  assert.equal(Z.act(s, { type: 'place', item: 'bed', x: 6, y: 5 }, T0).ok, false, 'but not on a sofa');
  assert.equal(Z.act(s, { type: 'place', item: 'sofa', x: 1, y: 7 }, T0).ok, false, 'only one owned');
  const uid = s.decor.placed.find(p => p.item === 'sofa').uid;
  assert.ok(Z.act(s, { type: 'stow', uid }, T0).ok);
  assert.ok(Z.act(s, { type: 'place', item: 'sofa', x: 1, y: 7 }, T0).ok);
  const hearts = s.hearts;
  assert.equal(Z.act(s, { type: 'buy', item: 'fireplace' }, T0).ok, false, 'costs more than we have');
  assert.ok(Z.act(s, { type: 'buy', item: 'fern' }, T0).ok); assert.equal(s.hearts, hearts - 15);
});

test('the daily gift opens once a day and counts a streak', () => {
  const s = Z.newState(T0, 'H');
  const a = Z.act(s, { type: 'gift' }, T0); assert.ok(a.ok); assert.equal(a.streak, 1);
  assert.equal(Z.act(s, { type: 'gift' }, T0 + H).ok, false);
  const b = Z.act(s, { type: 'gift' }, T0 + Z.DAY); assert.equal(b.streak, 2);
});

test('every species can be drawn: it has looks, three names, favourite foods and a story', () => {
  const parts = ['body', 'ears', 'snout', 'tail', 'mark', 'extra'];
  assert.ok(Z.SPECIES.length >= 20);
  for (const s of Z.SPECIES){
    for (const k of parts) assert.equal(typeof s.g[k], 'string', s.id + ' ' + k);
    for (const k of ['fur', 'belly', 'dark']) assert.equal(s.g[k].length, 3);
    assert.equal(s.names.length, 3); assert.ok(s.likes.length); assert.match(s.home, /\.$/);
  }
  for (const st of Z.STARTERS) assert.ok(Z.BY_SP[st]);
});

// ---------- the second twenty, rare coats, personalities ----------
// a canvas that only remembers which pixels were painted, enough for the animals in zoo/sprites.js
function art(){
  const document = { createElement: () => { const c = { width: 0, height: 0, px: new Map() }; c.getContext = () => ({ fillStyle: '', globalAlpha: 1, fillRect(x, y, w, h){ for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.px.set(Math.round(x + i) + ',' + Math.round(y + j), this.fillStyle); } }); return c; } };
  const self = {}; new Function('self', 'document', fs.readFileSync(path.join(ROOT, 'zoo', 'sprites.js'), 'utf8'))(self, document);
  return self.ZooArt;
}
const inside = c => [...c.px.keys()].filter(k => { const [x, y] = k.split(',').map(Number); return x >= 0 && y >= 0 && x < 32 && y < 32; }).length;
const same = (a, b) => a.px.size === b.px.size && [...a.px].every(([k, v]) => b.px.get(k) === v);

test('forty kinds: ids and names are all different, and the first twenty keep their order', () => {
  assert.equal(Z.SPECIES.length, 40);
  assert.deepEqual(Z.SPECIES.slice(0, 20).map(s => s.id), ['monkey', 'otter', 'hippo', 'duck', 'bear', 'redpanda', 'penguin', 'fennec', 'bunny', 'hedgehog', 'koala', 'capybara', 'axolotl', 'sloth', 'owl', 'seal', 'piglet', 'lamb', 'fawn', 'elephant']);
  assert.equal(new Set(Z.SPECIES.map(s => s.id)).size, 40);
  for (const st of [0, 1]) assert.equal(new Set(Z.SPECIES.map(s => s.names[st])).size, 40, 'stage ' + st + ' names');
  const foods = new Set(Z.FOODS.map(f => f.id));
  for (const s of Z.SPECIES) assert.ok(s.likes.every(f => foods.has(f)), s.id);
});

test('the sprite sheet: every kind draws at three ages, in four frames, awake and wilting, and no two look the same', () => {
  const A = art(), seen = [];
  for (const s of Z.SPECIES) for (let st = 0; st < 3; st++){
    for (let f = 0; f < 4; f++) for (const wilt of [false, true]){ const n = inside(A.animal(s.g, st, f, wilt)); assert.ok(n > 250 && n < 1000, `${s.id} ${st} ${f} ${wilt}: ${n} pixels`); }
    const c = A.animal(s.g, st, 0); for (const o of seen) assert.ok(!same(c, o.c), `${s.id} ${st} looks like ${o.id}`);
    seen.push({ id: s.id + ' ' + st, c });
    assert.ok(!same(c, A.animal(s.g, st, 2)), s.id + ' blinks');
  }
  // every part of the genes is one the artist knows: taking it away changes the picture
  for (const s of Z.SPECIES.slice(20)) for (const k of ['ears', 'snout', 'tail', 'mark', 'extra', 'neck', 'eyes']){
    if (!s.g[k] || s.g[k] === 'none') continue;
    assert.ok([0, 1, 2].some(st => !same(A.animal(s.g, st, 0), A.animal(Object.assign({}, s.g, { [k]: k === 'neck' || k === 'eyes' ? undefined : 'none' }), st, 0))), s.id + ' ' + k + ' ' + s.g[k]);
  }
});

test('any two kinds can have a child that can be drawn, named, and paired again', () => {
  const A = art(), r = Z.rng('pairs');
  let g = Z.speciesGenes('giraffe', 'g');
  for (let i = 0; i < 400; i++){
    const o = Z.speciesGenes(Z.SPECIES[Math.floor(r() * 40)].id, 'rescue:' + i);
    g = i % 7 ? Z.hybridGenes(g, o, 'child:' + i) : Z.hybridGenes(Z.speciesGenes(Z.SPECIES[i % 40].id, 'x' + i), o, 'child:' + i);
    for (const st of [0, 1, 2]){ const n = inside(A.animal(g, st, i % 4)); assert.ok(n > 200, JSON.stringify(g)); assert.ok(Z.kindName({ genes: g, stage: st }).length > 2); }
  }
});

test('rare coats: about one rescue in forty, the same on the board as at home, written in the book', () => {
  const count = {}, N = 20000;
  for (let i = 0; i < N; i++){ const m = Z.speciesGenes('frog', 'rescue:' + i + ':1').morph; if (m) count[m] = (count[m] || 0) + 1; }
  const all = Object.values(count).reduce((a, b) => a + b, 0);
  assert.ok(all > N / 40 * 0.85 && all < N / 40 * 1.15, all + ' of ' + N);
  assert.deepEqual(Object.keys(count).sort(), Z.MORPHS.map(m => m.id).sort());
  assert.equal(Z.speciesGenes('frog', 'start:frog:1').morph, undefined, 'only rescues');
  // find a zoo whose board has one today
  let s, b; for (let i = 0; !b; i++){ s = Z.newState(T0 + i, 'H'); b = Z.rescueBoard(s, T0 + i).find(x => x.morph); }
  assert.ok(b.name.startsWith(Z.BY_MORPH[b.morph].name));
  const res = Z.act(s, { type: 'adopt', rescue: b.id }, s.created); assert.ok(res.ok);
  const x = s.animals.find(a => a.id === res.id);
  assert.equal(x.genes.morph, b.morph); assert.equal(Z.kindName(x), b.name);
  assert.equal(s.coats.length, 1); assert.equal(s.coats[0].morph, b.morph);
  // a child of a rare parent and a plain one: some keep the coat, the rest take their family's own colours
  const plain = Z.speciesGenes('otter', 'o'); let kept = 0, painted = 0;
  for (let i = 0; i < 400; i++){ const g = Z.hybridGenes(x.genes, plain, 'c' + i); if (g.morph === b.morph) kept++; else if ([g.fur, g.belly].some(c => JSON.stringify(c) === JSON.stringify(x.genes.fur) && JSON.stringify(c) !== JSON.stringify(x.genes.plain.fur))) painted++; }
  assert.ok(kept > 60 && kept < 140, kept + ' of 400'); assert.equal(painted, 0);
  // each coat looks different from the plain animal, and it twinkles
  const A = art();
  for (const m of Z.MORPHS){ let g; for (let i = 0; !g || g.morph !== m.id; i++) g = Z.speciesGenes('panda', 'rescue:' + i); assert.ok(!same(A.animal(g, 0, 0), A.animal(g, 0, 1))); assert.ok(!same(A.animal(g, 0, 0), A.animal(Object.assign({}, g, g.plain, { morph: undefined }), 0, 0))); }
});

test('personalities: every animal has one, with its own words, and it changes what care gives', () => {
  const s = Z.newState(T0, 'H');
  for (const a of s.animals) assert.ok(Z.BY_NATURE[a.nature]);
  assert.equal(new Set(s.animals.map(a => a.nature)).size, 5, 'the first five are all different');
  assert.equal(Z.NATURES.length, 6);
  const words = new Set();
  for (const n of Z.NATURES){ assert.ok(n.lines.length >= 5 && n.note); for (const l of [...n.lines, n.hungry, n.dirty, n.sad, n.sick]){ assert.ok(l.length <= 70, l); assert.ok(!words.has(l), l); words.add(l); } }
  const a = sp(s, 'otter'); Object.assign(a, { nature: 'greedy', food: 60, joy: 60, clean: 60, health: 100, sick: false });
  const said = new Set(); for (let i = 0; i < 5; i++) said.add(Z.lineOf(a, i)); assert.equal(said.size, 5);
  a.food = 5; assert.equal(Z.lineOf(a, 3), Z.BY_NATURE.greedy.hungry);
  assert.equal(Z.lineOf({}, 0), '', 'an animal without one says nothing rather than break');
  const gain = (nature, act, key) => { Object.assign(a, { nature, food: 40, joy: 40, clean: 40, health: 50, sick: false, cuddled: 0 }); const r = Z.act(s, Object.assign({ id: a.id }, act), s.last); assert.ok(r.ok, r.error); return a[key] - (key === 'health' ? 50 : 40); };
  assert.ok(gain('showoff', { type: 'play' }, 'joy') > gain('shy', { type: 'play' }, 'joy'));
  assert.ok(gain('clingy', { type: 'cuddle' }, 'joy') > gain('brave', { type: 'cuddle' }, 'joy'));
  assert.ok(gain('greedy', { type: 'feed', food: 'fish' }, 'food') > gain('shy', { type: 'feed', food: 'fish' }, 'food'));
  assert.ok(gain('brave', { type: 'medicine' }, 'health') > gain('sleepy', { type: 'medicine' }, 'health'));
});

test('no personality makes neglect more dangerous: each lasts at least as long as an animal with none', () => {
  const lasts = (nature, start) => {
    const s = Z.newState(T0, 'H'), a = sp(s, 'otter'); s.animals = [a];
    Object.assign(a, { food: 60, joy: 60, clean: 60, health: 100 }, start, { nature });
    for (let h = 1; h < 200; h++){ Z.tick(s, T0 + h * H); if (!s.animals.length) return h; }
    return 200;
  };
  Z.BY_NATURE.none = { id: 'none' }; // the numbers as they were before personalities
  try {
    for (const start of [{}, { sick: true }, { stage: 1 }, { stage: 2, where: 'house' }, { food: 100, joy: 100, clean: 100 }, { food: 10, joy: 5, clean: 10, health: 40 }]){
      const usual = lasts('none', start);
      for (const n of Z.NATURES) assert.ok(lasts(n.id, start) >= usual, `${n.id} ${JSON.stringify(start)}: ${lasts(n.id, start)} h, usually ${usual} h`);
    }
    assert.ok(lasts('none', { food: 100, joy: 100, clean: 100 }) >= 48);
  } finally { delete Z.BY_NATURE.none; }
});

test('a zoo saved before personalities and coats still opens, and gets the same personalities every time', async () => {
  const t = await start(), admin = await t.player('boss', { admin: true });
  const old = Z.newState(t.clock.t - H, 'boss');
  delete old.coats; for (const a of old.animals) delete a.nature;
  old.animals[0].name = 'Pip'; old.animals.push(Object.assign({}, old.animals[1], { id: 77, sp: 'owl', genes: Z.speciesGenes('owl', 'rescue:3') }));
  const text = JSON.stringify(old);
  t.db.prepare('INSERT INTO zoo_saves (user_id, state, updated_at) VALUES (?, ?, ?)').run(admin.id, text, t.clock.t - H);
  const s = (await admin.json('/api/zoo/state')).state;
  assert.equal(s.animals.length, 6); assert.equal(s.animals[0].name, 'Pip'); assert.deepEqual(s.coats, []);
  assert.ok(s.animals.every(a => Z.BY_NATURE[a.nature]));
  assert.deepEqual(s.animals.map(a => a.genes), old.animals.map(a => a.genes), 'nobody looks different');
  const again = JSON.parse(text); Z.upgrade(again); Z.upgrade(again);
  assert.deepEqual(again.animals.map(a => a.nature), s.animals.map(a => a.nature));
  // the page cannot choose one
  await admin.post('/api/zoo/act', { type: 'cuddle', id: s.animals[0].id, nature: 'greedy' });
  assert.equal((await admin.json('/api/zoo/state')).state.animals[0].nature, s.animals[0].nature);
});

test('nothing public points to it', () => {
  const hits = [];
  const walk = dir => { for (const n of fs.readdirSync(dir, { withFileTypes: true })){ const f = path.join(dir, n.name); if (n.isDirectory()) walk(f); else if (/\.(js|html|css|json)$/.test(n.name) && /\/zoo\b|ZooSim|ZooArt/.test(fs.readFileSync(f, 'utf8'))) hits.push(path.relative(ROOT, f)); } };
  for (const d of ['site', 'chess-two', 'engine', 'jellybrawl']) walk(path.join(ROOT, d));
  assert.deepEqual(hits, []);
});
