// Playing with no connection (server/offline.js, server/offline-worker.js, site/offline.js). The worker runs here in a small
// stand-in for a browser, against a real copy of the server, through deploys, weak connections and the off switch.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const vm = require('node:vm');
const express = require('express');
const { createApp } = require('../server/app.js');
const { createAssets } = require('../server/assets.js');
const { offlineRouter, judgeScript } = require('../server/offline.js');
const { PUZZLES, judge: serverJudge } = require('../server/puzzle-catalog.js');
const { openDb } = require('../server/db.js');
const { seedRules } = require('../server/rules.js');
const E = require('../engine/engine.js');
const P = require('../engine/puzzles.js');
const ROOT = path.join(__dirname, '..');
const tick = () => new Promise(r => setImmediate(r));

// ---------- a browser's part: saved files, the network, and pages asking the worker ----------
function storage(){
  const all = new Map(), abs = (u, b) => new URL(typeof u === 'string' ? u : u.url, b).href;
  return base => {
    const cache = m => ({
      async put(u, r){ if (r.status === 206) throw new TypeError('partial'); const body = Buffer.from(await r.arrayBuffer()), h = [...r.headers]; m.delete(abs(u, base)); m.set(abs(u, base), { body, h, status: r.status }); },
      async match(u, o = {}){ let k = abs(u, base); let v = m.get(k); if (!v && o.ignoreSearch) for (const [x, y] of m) if (x.split('?')[0] === k.split('?')[0]){ v = y; k = x; } return v && Object.defineProperty(new Response(v.body, { status: v.status, headers: v.h }), 'url', { value: k }); },
      async delete(u){ return m.delete(abs(u, base)); }, async keys(){ return [...m.keys()].map(url => ({ url })); },
    });
    return { async open(n){ if (!all.has(n)) all.set(n, new Map()); return cache(all.get(n)); }, async delete(n){ return all.delete(n); }, async keys(){ return [...all.keys()]; },
      async match(u, o = {}){ for (const [n, m] of all) if (!o.cacheName || o.cacheName === n){ const r = await cache(m).match(u, o); if (r) return r; } }, all };
  };
}
async function browser(handler){
  const server = http.createServer(handler.app || ((q, s) => handler.now(q, s))); await new Promise(r => server.listen(0, '127.0.0.1', r)); server.unref(); // a failed test must end, not hang
  const base = `http://127.0.0.1:${server.address().port}`, caches = storage()(base);
  const net = { mode: 'on', log: [], base, caches, gone: false }; let hold = [];
  const doFetch = async (u, o = {}) => {
    const url = new URL(typeof u === 'string' ? u : u.url, base); net.log.push(url.pathname + url.search);
    if (net.mode === 'off') throw new TypeError('Failed to fetch');
    if (net.mode === 'stuck') return new Promise(ok => hold.push(ok));
    if (net.mode === 'tunnel') return new Response('<h1>error 1033</h1>', { status: 530, headers: { 'content-type': 'text/html' } });
    const r = await fetch(url, { headers: (typeof u === 'object' && u.headers) || {}, redirect: 'manual' });
    if (net.after) await net.after(url.pathname);
    return r;
  };
  // timers run fast, so "nothing for 8 seconds" takes 0.4
  net.boot = code => {
    const on = {}, self = { location: new URL(base), addEventListener: (t, f) => { on[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} }, registration: { unregister: async () => { net.gone = true; } } };
    vm.runInNewContext(code, { self, caches, fetch: doFetch, URL, Response, crypto: globalThis.crypto, console, Uint8Array, TextEncoder, btoa, setTimeout: (f, ms) => setTimeout(f, ms / 20), Promise, JSON, Object, String, Number, Map, Set, Error, Date });
    net.on = on; const wait = []; on.activate && on.activate({ waitUntil: p => wait.push(p) }); return Promise.all(wait);
  };
  net.start = async () => net.boot(await (await fetch(base + '/sw.js')).text());
  net.save = (used = []) => new Promise(ok => net.on.message({ data: { t: 'save', used }, ports: [{ postMessage: ok }], waitUntil(){} }));
  // what the page gets: from the worker if it answers, else from the network as if there were no worker
  net.open = async (u, o = {}) => {
    const r = { url: base + u, method: o.method || 'GET', mode: o.mode || 'navigate', headers: new Headers(o.headers || {}) }; let got; const wait = [];
    if (net.on.fetch) net.on.fetch({ request: r, respondWith: p => { got = p; }, waitUntil: p => wait.push(p) });
    net.touched = got !== undefined; const res = await (got || doFetch(r, o)); await Promise.all(wait); await tick(); return res;
  };
  net.load = u => net.open(u, { mode: 'no-cors' });
  net.stop = () => { hold.forEach(f => f(new Response('', { status: 500 }))); server.close(); server.closeAllConnections(); };
  net.saved = async () => { const n = (await caches.keys()).filter(k => k.includes('-pack-')); const out = []; for (const k of n) out.push(...(await (await caches.open(k)).keys()).map(x => x.url.replace(base, ''))); return out; };
  return net;
}
const site = (o = {}) => browser(createApp(Object.assign({ dbPath: ':memory:', community: false, offlineSwitch: path.join(os.tmpdir(), 'never-' + process.pid) }, o)));
const SAVED = /<head><script>window\.C2SAVED=\{"why":"(\w+)"/;

// a small site of our own, whose files can change like in a deploy
function smallSite(){
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-')), w = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  const page = t => `<!doctype html><head><script src="/site.js" defer></script></head><body>${t}</body>`;
  for (const f of ['chess-two/index.html', 'site/chess.html', 'site/puzzles.html', 'site/offline.html', 'site/index.html']) w(f, page('one ' + f));
  w('site/site.js', 'one'); w('site/vendor/three.min.js', 'three one'); w('site/avatars3d/a.glb', 'model one'); w('engine/engine.js', 'e');
  const db = openDb(':memory:'); seedRules(db); const flag = path.join(dir, 'off'), h = { now: null };
  // a new start forgets what the server remembers, so a changed file shows at once
  const start = () => { const a = express(), assets = createAssets(dir); a.use(offlineRouter(dir, assets, db, { offlineSwitch: flag })); a.use('/chess-two', assets.serve('chess-two')); a.use('/', assets.serve('site')); h.now = a; };
  start();
  return { h, w, page, flag, start, dir, end: () => fs.rmSync(dir, { recursive: true }) };
}

test('the list holds what the saved pages need, small enough for a phone, and nothing heavy', async () => {
  const b = await site(), get = async u => { const r = await fetch(b.base + u); assert.equal(r.status, 200, u); return r; };
  const r = await get('/offline.json'), list = await r.json(); assert.match(r.headers.get('cache-control'), /no-store/);
  const sw = await get('/sw.js'); assert.match(sw.headers.get('cache-control'), /no-store/); assert.match(sw.headers.get('content-type'), /javascript/);
  assert.deepEqual(Object.keys(list.pages), ['/chess-two/', '/chess', '/puzzles', '/offline']);
  const names = list.files.map(u => u.split('?')[0]);
  for (const f of ['/site.js', '/site.css', '/offline.js', '/engine/engine.js', '/engine/ai.js', '/engine/chess.js', '/engine/chess-ai.js', '/chess-page.js', '/puzzle-board.js', '/kits.js', '/content-pack.js', '/avatars.js', '/offline/judge.js']) assert.ok(names.includes(f), f);
  assert.ok(!names.some(n => /vendor|3d\.js$(?<!avatar3d\.js)|signin|shop/.test(n)), names.join(' '));
  assert.ok(list.heavy.some(u => u.startsWith('/vendor/three.min.js?v=')));
  let size = 0; for (const u of list.files.concat(Object.keys(list.pages))) size += (await (await get(u)).arrayBuffer()).byteLength;
  assert.ok(size < 2e6, 'unpacked size ' + size); b.stop();
});

test('with no connection: the board, regular chess and puzzles open, and anything else becomes the offline page', async () => {
  const b = await site(); await b.start(); assert.equal((await b.save()).ready, true);
  const live = await (await b.open('/chess-two/?vs=easy')).text(); assert.doesNotMatch(live, SAVED, 'online, the page is the site\'s own');
  b.mode = 'off';
  for (const u of ['/chess-two/', '/chess-two/?vs=hard&rival=ray', '/chess-two', '/chess', '/chess.html', '/puzzles?id=x', '/puzzles/']){
    const r = await b.open(u), t = await r.text(); assert.equal(r.status, 200, u); assert.equal(SAVED.exec(t)[1], 'away', u); assert.doesNotMatch(t, /data-offline-home/, u);
    for (const m of t.matchAll(/(?:src|href)="(?:\.\.)?(\/[^"?]+\?v=\w+)"/g)) assert.equal((await b.load(m[1])).status, 200, m[1]);
  }
  for (const u of ['/', '/play', '/shop', '/account', '/chess-two/?ranked=turns', '/chess-two/?challenge=abc', '/chess-two/?story=staunton', '/chess?game=5']){
    const r = await b.open(u); assert.equal(r.status, 503, u); assert.match(await r.text(), /data-offline-home/, u);
  }
  const rules = await (await b.load('/api/rules/official')).json(); assert.equal(rules.turns.params.timing, 'turns');
  assert.equal((await (await b.load('/offline/puzzles.json')).json()).puzzles.length, PUZZLES.length);
  b.stop();
});

test('nothing private is kept, and sign-in, the API, and parts of files never go through the worker', async () => {
  const b = await site(); await b.start(); await b.save(['/avatars3d/chud_m.glb', '/account', '/api/session', 'https://elsewhere.example/avatars3d/x.glb', '/login']);
  for (const u of ['/api/session', '/api/me', '/api/auth/google/callback?code=1&state=2', '/api/puzzles', '/sw.js', '/offline.json']){ await b.open(u); assert.equal(b.touched, false, u); }
  await b.open('/api/login', { method: 'POST' }); assert.equal(b.touched, false);
  await b.open('/play', { method: 'POST' }); assert.equal(b.touched, false);
  await b.open('/voices/00202f99.mp3', { mode: 'no-cors', headers: { range: 'bytes=0-' } }); assert.equal(b.touched, false);
  await b.open('/account'); await b.open('/login'); await b.open('/');
  const kept = []; for (const n of await b.caches.keys()) kept.push(...(await (await b.caches.open(n)).keys()).map(x => x.url.replace(b.base, '')));
  assert.ok(kept.includes('/avatars3d/chud_m.glb'));
  assert.deepEqual(kept.filter(u => /\/api|account|login|^\/$|elsewhere/.test(u)), []);
  b.stop();
});

test('a deploy: the very next page is the new one, and the saved set moves over whole', async () => {
  const s = smallSite(), b = await browser(s.h); await b.start(); const v1 = (await b.save(['/vendor/three.min.js'])).version;
  const old = /site\.js\?v=\w+/.exec(await (await b.open('/chess-two/')).text())[0];
  s.w('site/site.js', 'two, longer'); s.w('chess-two/index.html', s.page('two')); s.w('site/vendor/three.min.js', 'three two, longer'); s.start();
  const t = await (await b.open('/chess-two/')).text(); assert.match(t, /two/, 'no visit in between is needed');
  const now = /site\.js\?v=\w+/.exec(t)[0]; assert.notEqual(now, old); assert.equal(await (await b.load('/' + now)).text(), 'two, longer');
  // offline before the new set was saved: the old page with the old script, never a mix
  b.mode = 'off'; const o = await (await b.open('/chess-two/')).text(); assert.match(o, /one chess-two/); assert.ok(o.includes(old)); assert.equal(await (await b.load('/' + old)).text(), 'one');
  b.mode = 'on'; const r = await b.save(); assert.equal(r.ready, true); assert.notEqual(r.version, v1);
  assert.equal((await b.caches.keys()).filter(k => k.includes('-pack-')).length, 1, 'the old set is gone');
  b.mode = 'off'; assert.match(await (await b.open('/chess-two/')).text(), /two/);
  const three = [...b.caches.all.get('squareless-1-used').keys()].filter(k => /three/.test(k)); assert.equal(three.length, 1); assert.equal(await (await b.load(three[0].replace(b.base, ''))).text(), 'three two, longer');
  b.stop(); s.end();
});

test('a deploy in the middle of saving, a lost connection or a full disk leaves the old set alone', async () => {
  const s = smallSite(), b = await browser(s.h); await b.start(); await b.save();
  s.w('site/site.js', 'two, longer'); s.w('site/chess.html', s.page('two')); s.start();
  b.after = async p => { if (p === '/site.js'){ b.after = null; s.w('site/site.js', 'three, longer still'); s.start(); } };
  const r = await b.save(); assert.equal(r.ready, false); assert.match(r.error, /changed meanwhile/);
  b.mode = 'off'; assert.match(await (await b.open('/chess')).text(), /one site\/chess/);
  assert.equal((await b.save()).ready, false);
  b.mode = 'on'; b.after = async p => { if (p === '/puzzles') b.mode = 'off'; }; assert.equal((await b.save()).ready, false);
  b.after = null; assert.match(await (await b.open('/chess')).text(), /one site\/chess/); assert.equal((await b.saved()).length, new Set(await b.saved()).size);
  b.mode = 'on'; const open = b.caches.open; b.caches.open = async n => { const c = await open(n); return n.includes('-pack-') ? { ...c, put: async () => { throw new Error('QuotaExceededError'); } } : c; };
  assert.equal((await b.save()).ready, false); b.caches.open = open;
  assert.equal((await b.save()).ready, true); b.mode = 'off'; assert.match(await (await b.open('/chess')).text(), /two/);
  b.stop(); s.end();
});

test('a script whose bytes are not what its address says is never kept', async () => {
  const s = smallSite(), b = await browser(s.h); await b.start(); await b.save();
  const list = await (await fetch(b.base + '/offline.json')).json(), three = list.heavy.find(u => /three/.test(u));
  s.w('site/vendor/three.min.js', 'something else entirely'); // the site moved on, the page still asks for the old address
  assert.equal(await (await b.load(three)).text(), 'something else entirely'); await new Promise(r => setTimeout(r, 50));
  b.mode = 'off'; await assert.rejects(b.load(three)); b.stop(); s.end();
});

test('weak connections: a stuck page gives way to the saved copy, a slow one still wins, and an asleep server is not the end', async () => {
  const b = await site(); await b.start(); await b.save();
  b.mode = 'stuck'; assert.equal(SAVED.exec(await (await b.open('/chess-two/?vs=easy')).text())[1], 'slow');
  let done = false; b.open('/shop').then(() => { done = true; }); await new Promise(r => setTimeout(r, 60)); assert.equal(done, false, 'a page that is not saved keeps waiting for the site');
  assert.equal((await (await b.load('/api/rules/official')).json()).turns.params.timing, 'turns');
  b.mode = 'tunnel'; assert.equal(SAVED.exec(await (await b.open('/puzzles')).text())[1], 'down');
  const r = await b.open('/shop'); assert.equal(r.status, 503); assert.match(await r.text(), /data-offline-home/);
  b.mode = 'on'; assert.doesNotMatch(await (await b.open('/chess-two/')).text(), SAVED); assert.equal((await b.open('/nowhere')).status, 404, 'the site\'s own answers pass as they are');
  b.stop();
});

test('nothing saved yet: the worker changes nothing', async () => {
  const b = await site(); await b.start(); b.mode = 'off'; await assert.rejects(b.open('/chess-two/')); b.mode = 'tunnel'; assert.equal((await b.open('/play')).status, 530); b.stop();
});

test('models, music and sounds are kept once used, newest first, and the site\'s copy wins while it can be reached', async () => {
  const s = smallSite(), b = await browser(s.h); await b.start(); await b.save();
  assert.equal(await (await b.load('/avatars3d/a.glb')).text(), 'model one'); s.w('site/avatars3d/a.glb', 'model two, longer'); s.start();
  assert.equal(await (await b.load('/avatars3d/a.glb')).text(), 'model two, longer');
  b.mode = 'off'; assert.equal(await (await b.load('/avatars3d/a.glb')).text(), 'model two, longer'); await assert.rejects(b.load('/avatars3d/b.glb'));
  b.stop(); s.end();
});

test('a saved page keeps the rules about which scripts may run, and its own note is one of them', async () => {
  const s = smallSite(), b = await browser(s.h); await b.start(); await b.save(); b.mode = 'off';
  const r = await b.open('/chess'), html = await r.text(), note = /<head><script>([^<]*)<\/script>/.exec(html)[1], rules = r.headers.get('content-security-policy');
  assert.match(rules, /script-src 'sha256-/); assert.doesNotMatch(rules, /'unsafe-inline'/);
  for (const [, body] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) if (body) assert.ok(rules.includes(require('node:crypto').createHash('sha256').update(body).digest('base64')), body.slice(0, 40));
  assert.match(note, /C2SAVED/); b.stop(); s.end();
});

test('the off switch: no restart, everything saved goes, and back on works', async () => {
  const s = smallSite(), b = await browser(s.h); await b.start(); await b.save(); assert.ok((await b.caches.keys()).length);
  fs.writeFileSync(s.flag, ''); assert.deepEqual(await (await fetch(b.base + '/offline.json')).json(), { off: true });
  // a page that asks the old worker to save
  assert.deepEqual({ ...(await b.save()) }, { off: true }); assert.equal(b.gone, true); assert.deepEqual(await b.caches.keys(), []);
  // a browser that only fetches the new worker
  fs.rmSync(s.flag); b.gone = false; await b.start(); await b.save(); fs.writeFileSync(s.flag, ''); await b.start();
  assert.equal(b.gone, true); assert.deepEqual(await b.caches.keys(), []); assert.equal(b.on.fetch, undefined, 'it answers for no page');
  fs.rmSync(s.flag); await b.start(); assert.equal((await b.save()).ready, true); b.stop(); s.end();
});

test('puzzles on the device: the same verdicts as the server, with no answers sent', async () => {
  const { body } = judgeScript(), window = { ChessTwoEngine: E, ChessTwoPuzzles: P }; vm.runInNewContext(body, { window, performance });
  const J = window.SquarelessPuzzleJudge, pub = JSON.parse(await (async () => { const b = await site(), t = await (await fetch(b.base + '/offline/puzzles.json')).text(); b.stop(); return t; })());
  const text = body + JSON.stringify(pub);
  for (const pz of PUZZLES){
    for (const k of ['solution', 'replies', 'wrong', 'why']) assert.ok(!(k in pub.puzzles.find(p => p.id === pz.id)), k);
    assert.ok(!text.includes(JSON.stringify(pz.solution[0]).slice(1, -1)) && (!pz.why || !text.includes(pz.why.slice(0, 40))), pz.id);
    const q = pub.puzzles.find(p => p.id === pz.id), mine = { pieces: q.pieces, params: q.params, moves: q.moves, goal: { type: q.goalType } }, start = P.setupPuzzleGame(E, pz);
    for (const line of [pz.solution].concat(pz.wrong.map(w => w.line))){ // the first launch of the answer and of every tempting try
      const m = [P.cleanMove(line[0].at === undefined ? line[0] : { i: line[0].i, x: start.pieces[line[0].at].x, y: start.pieces[line[0].at].y })];
      assert.equal(J.judge(mine, m).status, serverJudge(pz, m).status, pz.id + ' ' + JSON.stringify(m));
    }
  }
});

test('offline solves wait on the device and count once the server has judged them', async () => {
  const b = await site(); await b.start(); await b.save();
  const guest = await fetch(b.base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = guest.headers.getSetCookie()[0].split(';')[0];
  const store = {}, el = () => ({ style: {}, setAttribute(){}, appendChild(){}, addEventListener(){}, remove(){} }), toasts = [], on = {};
  const w = { navigator: { onLine: true }, location: { origin: b.base, reload(){} }, ChessTwoEngine: E, ChessTwoPuzzles: P, caches: b.caches, C2: { toast: t => toasts.push(t) }, Event: class {}, addEventListener: (t, f) => { on[t] = f; }, dispatchEvent(){},
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
    fetch: (u, o = {}) => b.mode === 'off' && !u.startsWith('/offline/') ? Promise.reject(new TypeError('Failed to fetch')) : u.startsWith('/offline/') ? b.load(u) : fetch(b.base + u, { ...o, headers: { ...o.headers, cookie, origin: b.base } }) };
  const run = s => vm.runInNewContext(s, { window: w, performance });
  w.document = { documentElement: { classList: { toggle(){} } }, head: { appendChild: async s => { if (!/judge\.js\?v=/.test(s.src || '')) return; run(await (await b.open(new URL(s.src).pathname + new URL(s.src).search, { mode: 'no-cors' })).text()); s.onload(); } }, body: { insertBefore(){}, firstChild: null, appendChild(){} }, readyState: 'loading', createElement: el, createTextNode: el, addEventListener(){}, querySelector: () => null, querySelectorAll: () => [] };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'site/offline.js'), 'utf8'), { window: w, setTimeout: () => 0, clearTimeout(){}, console, JSON, Promise, Date, Math });
  const O = w.SquarelessOffline, one = PUZZLES.find(p => p.id === 'between-the-rows'), m = P.cleanMove(one.solution[0]), t = '/api/puzzles/between-the-rows/try';
  b.mode = 'off'; assert.equal((await O.answer('/api/puzzles')).puzzles.length, PUZZLES.length);
  assert.equal((await O.answer(t, { moves: one.wrong[0].line.map(P.cleanMove) })).status, 'failed'); assert.equal(Object.keys(store).length, 0);
  const r = await O.answer(t, { moves: [m] }); assert.equal(r.status, 'solved'); assert.equal(r.points, 0); assert.equal(JSON.parse(store['squareless-offline-solves']).length, 1);
  await assert.rejects(O.answer('/api/puzzles/between-the-rows/solution', {}), /needs a connection/); await assert.rejects(O.answer('/api/shop/perks'), /offline/);
  // a solve that isn't one, slipped in by hand, earns nothing
  const q = JSON.parse(store['squareless-offline-solves']); q.push({ id: 'take-its-place', moves: [{ i: 1, x: 1, y: 1 }], at: 1 }); store['squareless-offline-solves'] = JSON.stringify(q);
  b.mode = 'on'; const out = await O.sync(); assert.equal(out.counted, 1); assert.equal(out.points, one.points); assert.match(toasts[0], /1 puzzle you solved offline now counts: \+10 points/);
  const s = await (await fetch(b.base + '/api/puzzles', { headers: { cookie } })).json(); assert.deepEqual(s.solved, ['between-the-rows']); assert.equal(Object.keys(store).length, 0);
  b.stop();
});

test('the app can be installed: a complete manifest whose pictures and shortcuts exist', async () => {
  const b = await site(), m = await (await fetch(b.base + '/manifest.webmanifest')).json();
  assert.equal(m.id, '/'); assert.equal(m.scope, '/'); assert.equal(m.display, 'standalone');
  for (const i of m.icons){ const png = Buffer.from(await (await fetch(b.base + i.src)).arrayBuffer()); assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), i.sizes); }
  assert.ok(m.icons.some(i => i.purpose === 'maskable')); for (const s of m.shortcuts) assert.equal((await fetch(b.base + s.url)).status, 200);
  b.stop();
});
