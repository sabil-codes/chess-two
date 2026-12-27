// The zoo's title, settings, need pictures and home screen (zoo/title.js, settings.js, needs.js, home.js): the home screen
// tells a stranger nothing, the settings reach every part, and the pictures can be told apart without their colours.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const zlib = require('node:zlib');
const { createApp } = require('../server/app.js');
const Home = require('../zoo/home.js');
const Z = require('../zoo/sim.js');

const DIR = path.join(__dirname, '..', 'zoo'), read = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const servers = new Set();
test.after(() => { for (const s of servers){ s.close(); s.closeAllConnections(); } });
async function start(){
  const a = createApp({ dbPath: ':memory:', community: false }), server = http.createServer(a.app); await new Promise(r => server.listen(0, r)); servers.add(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = cookie => (u, accept = '*/*') => fetch(base + u, { redirect: 'manual', headers: Object.assign({ accept }, cookie ? { cookie } : {}) }).then(async x => ({ status: x.status, headers: x.headers, text: await x.text() }));
  const player = async (name, o = {}) => {
    const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json();
    a.db.prepare('UPDATE users SET username = ?, is_guest = ?, is_admin = ? WHERE id = ?').run(name, o.guest ? 1 : 0, o.admin ? 1 : 0, id);
    if (o.keeper !== undefined) a.db.prepare('INSERT INTO zoo_access (user_id, keeper_name, granted_at) VALUES (?, ?, 1)').run(id, o.keeper);
    return get(cookie);
  };
  return { player, anon: get('') };
}
// a picture out of its data address: checked as a browser would, down to the last checksum
function pixels(src){
  assert.match(src, /^data:image\/png;base64,/);
  const b = Buffer.from(src.split(',')[1], 'base64'), parts = {}; assert.equal(b.toString('hex', 0, 8), '89504e470d0a1a0a');
  for (let i = 8; i < b.length;){ const n = b.readUInt32BE(i), body = b.subarray(i + 4, i + 8 + n); parts[body.toString('latin1', 0, 4)] = body.subarray(4); let c = ~0; for (const v of body){ c ^= v; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } assert.equal(~c >>> 0, b.readUInt32BE(i + 8 + n)); i += 12 + n; }
  const w = parts.IHDR.readUInt32BE(0), h = parts.IHDR.readUInt32BE(4), d = zlib.inflateSync(parts.IDAT); assert.equal(d.length, (w + 1) * h); assert.ok(parts.IEND);
  assert.ok(d.reduce((a, b) => Math.max(a, b)) < parts.PLTE.length / 3, 'every dot has a colour');
  return { w, h, kinds: new Set(d).size };
}

test('the home screen: to a stranger its manifest is an address that does not exist, down to the headers', async () => {
  const t = await start(), plain = await t.player('someone'), guest = await t.player('Guest12', { guest: true });
  const plainly = h => Object.fromEntries([...h].filter(([k]) => !['date', 'etag', 'content-length'].includes(k)));
  for (const who of [t.anon, plain, guest]) for (const [u, twin, accept] of [['/zoo/home.webmanifest', '/nope/home.webmanifest', '*/*'], ['/zoo/home.webmanifest', '/nope/home.webmanifest', 'text/html'], ['/zoo/home.js', '/nope/home.js', '*/*'], ['/zoo/settings.js', '/nope/settings.js', '*/*'], ['/zoo/title.js', '/nope/title.js', '*/*']]){
    const x = await who(u, accept), y = await who(twin, accept);
    assert.equal(x.status, 404); assert.equal(x.text.replaceAll(u, ''), y.text.replaceAll(twin, '')); assert.deepEqual(plainly(x.headers), plainly(y.headers), u);
    assert.doesNotMatch(x.text.replaceAll(u, ''), /zoo|hanan/i);
  }
});

test('the home screen: whoever was let in gets their own title and icons that need no second question', async () => {
  const t = await start(), boss = await t.player('boss', { admin: true }), her = await t.player('sunny', { keeper: 'Zo\u00eb "Z" <b>' });
  const m = await boss('/zoo/home.webmanifest'); assert.equal(m.status, 200);
  assert.match(m.headers.get('content-type'), /^application\/manifest\+json/); assert.equal(m.headers.get('cache-control'), 'private, no-store');
  const j = JSON.parse(m.text); assert.equal(j.name, 'Hanan\u2019s Zoo'); assert.equal(j.scope, '/zoo'); assert.ok(j.start_url.startsWith(j.scope)); assert.equal(j.display, 'standalone');
  for (const i of j.icons){ const p = pixels(i.src); assert.equal(i.sizes, `${p.w}x${p.h}`); assert.ok(p.kinds > 8); } // no icon has an address a browser could ask for without the sign-in
  assert.ok(j.icons.some(i => i.purpose === 'maskable') && j.icons.some(i => !i.purpose && i.sizes === '512x512') && j.icons.some(i => i.sizes === '192x192'));
  assert.equal(JSON.parse((await her('/zoo/home.webmanifest')).text).name, 'Zo\u00eb "Z" <b>\u2019s Zoo');
  const page = await her('/zoo', 'text/html');
  assert.match(page.text, /<title>Zo\u00eb &quot;Z&quot; &lt;b&gt;\u2019s Zoo<\/title>/); assert.equal(page.text.match(/<title>/g).length, 1);
  assert.match(page.text, /<link rel="manifest" href="\/zoo\/home\.webmanifest" crossorigin="use-credentials">/);
  const touch = pixels(/rel="apple-touch-icon"[^>]*href="([^"]+)"/.exec(page.text)[1]); assert.deepEqual([touch.w, touch.h], [180, 180]);
  assert.ok(page.text.length < 20000); assert.equal((await boss('/zoo/home.js')).status, 404, 'the server\u2019s own file stays there');
  for (const f of ['needs.js', 'settings.js', 'title.js', 'settings.css']){ assert.equal((await boss('/zoo/' + f)).status, 200, f); assert.ok(fs.readFileSync(path.join(__dirname, '..', 'zoo', 'index.html'), 'utf8').includes('/zoo/' + f), f); }
});

// ---------- in the page ----------
// just enough of a browser for one file at a time
function browser(o = {}){
  const store = Object.assign({}, o.store), cls = new Set(), w = { console, Math, JSON, Object, Number, parseInt };
  w.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  w.matchMedia = q => ({ matches: /reduced-motion/.test(q) && !!o.system, addEventListener(){} });
  w.document = { documentElement: { classList: { toggle: (c, on) => on ? cls.add(c) : cls.delete(c) } }, createElement: () => canvas(), querySelector: () => null };
  return Object.assign(w, { store, cls });
}
function canvas(){
  const c = { width: 0, height: 0, px: new Map(), style: {}, dataset: {}, setAttribute(){} };
  c.getContext = () => new Proxy({ fillStyle: '', fillRect(x, y, a, b){ for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) c.px.set((x + i) + ',' + (y + j), this.fillStyle); }, drawImage(){} }, { get: (t, k) => k in t ? t[k] : () => ({ addColorStop(){}, width: 0 }), set: (t, k, v) => { t[k] = v; return true; } });
  return c;
}
const run = (w, f) => { new Function('self', 'document', 'localStorage', 'performance', 'requestAnimationFrame', 'navigator', 'setTimeout', 'clearTimeout', read(f))(w, w.document, w.localStorage, w.performance, w.requestAnimationFrame, { userAgent: '' }, () => 0, () => {}); return w; };

test('settings: a new visitor gets what their system asks for, a choice wins over it, and nonsense in storage is ignored', () => {
  for (const system of [true, false]){ const w = run(browser({ system }), 'settings.js'); assert.equal(w.ZooSettings.calm(), system); assert.equal(w.cls.has('zoo-calm'), system); }
  const levels = [], w = browser({ system: true }); w.ZooMusic = { setLevels: (...a) => levels.push(a) }; run(w, 'settings.js'); const S = w.ZooSettings;
  assert.deepEqual(levels.pop(), [1, 1, 1], 'as loud as the pieces were made');
  let heard = 0; S.on(() => heard++);
  assert.ok(S.set('calm', false)); assert.equal(S.calm(), false); assert.ok(!w.cls.has('zoo-calm')); assert.equal(heard, 1);
  assert.ok(S.set('music', 0) && S.set('sounds', 10)); assert.equal(levels.at(-1)[0], 0); assert.ok(levels.at(-1)[1] > 1); assert.equal(levels.at(-1)[2], 1);
  assert.ok(S.set('animals', 0)); assert.equal(levels.at(-1)[2], 0); assert.ok(levels.at(-1)[1] > 1, 'the animals have a level of their own'); assert.equal(S.set('animals', 11), false); assert.ok(S.set('animals', 7));
  assert.ok(S.set('text', 2)); assert.ok(w.cls.has('zoo-text2') && S.big() > 1.2);
  for (const [k, v] of [['music', 11], ['music', 2.5], ['sounds', -1], ['text', 3], ['calm', 'yes'], ['nothing', 1], ['constructor', 1]]) assert.equal(S.set(k, v), false, k + ' ' + v);
  const again = run(browser({ store: w.store, system: true }), 'settings.js').ZooSettings; assert.deepEqual([again.get('music'), again.get('sounds'), again.calm(), again.get('text')], [0, 10, false, 2]);
  for (const bad of ['{', 'null', '7', '{"music":"loud","text":9,"calm":1,"sounds":3}']){ const b = run(browser({ store: { 'zoo-settings': bad } }), 'settings.js').ZooSettings; assert.equal(b.get('music'), 7); assert.equal(b.get('text'), 0); assert.equal(b.calm(), false); assert.equal(b.get('sounds'), bad.includes('"sounds":3') ? 3 : 7); }
});

test('less movement has one switch: no other file asks the browser itself', () => {
  for (const f of fs.readdirSync(DIR)) if (/\.(js|css)$/.test(f) && f !== 'settings.js') assert.doesNotMatch(read(f), /prefers-reduced-motion/, f + ': ask ZooSettings.calm(), and leave CSS to html.zoo-calm in settings.css');
});

test('less movement: a cutscene is a few still pictures, and none of them in the middle of a flash', () => {
  for (const calm of [true, false]){
    const w = browser(); let now = 0; const next = []; w.performance = { now: () => now }; w.requestAnimationFrame = f => next.push(f); w.cancelAnimationFrame = () => {};
    w.ZooSettings = { calm: () => calm, big: () => 1 }; w.ZooMusic = { play(){}, sfx(){} }; w.ZooArt = { animal: canvas, egg: canvas };
    const blank = () => Object.assign(canvas(), { getContext: () => new Proxy({}, { get: () => () => ({ addColorStop(){}, width: 0 }), set: () => true }) }); w.document.createElement = blank;
    run(w, 'scenes.js');
    const seen = new Set(), cv = Object.assign(blank(), { clientWidth: 390, clientHeight: 844, classList: { add(){}, remove(){} } });
    w.ZooScenes.play(cv, [{ draw: (g, t) => seen.add(t), lines: [{ text: 'A long enough line to take a while to write.' }, { text: 'Two.' }] }]);
    for (let i = 0; i < 700; i++){ now += 33; next.shift()(now); }
    if (!calm){ assert.ok(seen.size > 500); w.ZooScenes.next(); assert.ok(w.ZooScenes.active()); continue; }
    assert.deepEqual([...seen], [0.6, 4.3, 9, 16]);
    for (const t of seen) assert.ok((t < 0.8 || t > 4.2) && !(t > 3 && t < 3.5), 'clear of growing up (0.8 to 4.2 s) and hatching (3 to 3.5 s)');
    w.ZooScenes.next(); w.ZooScenes.next(); assert.ok(!w.ZooScenes.active(), 'the words are all there at once, so one tap is one line');
  }
});

test('need pictures: eight shapes that can be told apart in black and white, and one source for them', () => {
  const w = browser(); w.ZooSim = Z; w.ZooArt = { icon: 'the old one' }; run(w, 'needs.js'); const N = w.ZooNeeds, kinds = Object.keys(N.WORDS);
  assert.equal(kinds.length, 8); assert.equal(w.ZooArt.icon, N.icon, 'whoever asks ZooArt gets the same pictures');
  const shape = k => { const c = N.icon(k); assert.deepEqual([c.width, c.height], [9, 9]); for (const p of c.px.keys()) assert.match(p, /^[0-8],[0-8]$/); return new Set(c.px.keys()); };
  for (const a of kinds) for (const b of kinds) if (a < b){ const x = shape(a), y = shape(b), both = [...x].filter(p => y.has(p)).length, all = new Set([...x, ...y]).size; assert.ok(both / all < 0.82, `${a} and ${b} share ${Math.round(both / all * 100)}% of their outline`); }
  assert.equal(new Set(Object.values(N.WORDS)).size, 8); assert.equal(N.icon('feed'), N.icon('hungry')); assert.equal(N.icon('bathe'), N.icon('dirty'));
  const a = { food: 80, joy: 80, clean: 80, health: 100, stage: 0 };
  assert.deepEqual(N.of(a), []); assert.deepEqual(N.of({ ...a, food: 5, joy: 5 }), ['hungry', 'sad']); assert.deepEqual(N.of({ ...a, joy: 5, stage: 1 }), ['sulky']); assert.deepEqual(N.of({ ...a, health: 20, sick: false, clean: 3 }), ['wilting', 'dirty']); assert.equal(N.of({ ...a, sick: true })[0], 'sick');
  for (const m of ['hungry', 'dirty', 'sad', 'sulky', 'sick', 'wilting', 'happy']) assert.ok(kinds.includes(m));
});

test('the two sliders: silence at 0, unchanged at the usual level, and the mute switch still beats both', () => {
  const nodes = [], w = browser(); const param = v => ({ value: v, setTargetAtTime(x){ this.value = x; }, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){} });
  const node = kind => { const n = { kind, out: null, gain: param(1), frequency: param(0), Q: param(0), connect(o){ n.out = o; }, disconnect(){}, start(){}, stop(){} }; nodes.push(n); return n; };
  w.AudioContext = function (){ return { currentTime: 1, state: 'running', destination: { kind: 'speaker' }, createGain: () => node('gain'), createBiquadFilter: () => node('filter'), createBuffer: (c, n) => ({ length: n, getChannelData: () => ({ set(){} }) }), createBufferSource: () => node('osc') }; };
  run(w, 'tones.js'); run(w, 'sounds.js'); const M = run(w, 'music.js').ZooMusic; M.setLevels(1, 1); M.play('yard'); M.sfx('tap'); M.stop();
  const loud = n => { let v = 1; for (let x = n.out; x && x.kind !== 'speaker'; x = x.out) if (x.kind === 'gain' && x !== n.out) v *= x.gain.value; return v; }, osc = nodes.filter(n => n.kind === 'osc'), tune = osc[0], tap = osc.at(-1);
  M.play('house'); const t2 = nodes.filter(n => n.kind === 'osc').at(-1);
  const usual = [loud(t2), loud(tap)]; assert.ok(usual[0] > 0 && usual[1] > 0); assert.ok(tune);
  M.setLevels(0, 1); assert.equal(loud(t2), 0); assert.equal(loud(tap), usual[1]);
  M.setLevels(0.5, 0); assert.ok(loud(t2) > 0 && loud(t2) < usual[0]); assert.equal(loud(tap), 0);
  M.setLevels(1, 1); assert.deepEqual([loud(t2), loud(tap)], usual); M.setMuted(true); assert.equal(loud(t2), 0); assert.equal(loud(tap), 0);
});
