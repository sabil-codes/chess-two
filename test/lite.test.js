// Low graphics (server/lite.js, site/lite-head.js, site/lite.js, site/lite-avatars.js): the lighter pages leave out what is
// heavy, the choice is kept on the device for guests too, and a page without the choice is not changed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createApp } = require('../server/app.js');
const lite = require('../server/lite.js');
const ROOT = path.join(__dirname, '..');
const PAGES = ['/', '/play', '/shop', '/story', '/character', '/puzzles', '/battlepass', '/boss', '/daily', '/watch', '/tournaments', '/chess', '/deep-fried', '/chess-two/'];
const serve = async () => { const s = createApp({ dbPath: ':memory:' }).app.listen(0, '127.0.0.1'); await new Promise(r => s.once('listening', r)); return { s, base: 'http://127.0.0.1:' + s.address().port, stop(){ s.close(); s.closeAllConnections(); } }; };
const get = async (u, cookie) => { const r = await fetch(u, { headers: cookie ? { cookie } : {} }); return { status: r.status, html: await r.text(), set: r.headers.get('set-cookie') || '' }; };
const scripts = html => [...html.matchAll(/<script\b[^>]*\bsrc="(?:\.\.)?(\/[^"?]+)/g)].map(m => m[1]);

test('the list of heavy scripts names files that exist', () => {
  for (const n of lite.HEAVY) assert.ok(fs.existsSync(path.join(ROOT, 'site', n + '.js')), n + '.js was renamed or removed: change HEAVY in server/lite.js');
});

test('with low graphics no page has the browser fetch the 3D scripts, the models or the big pictures, and keeps everything else', async () => {
  const w = await serve();
  try {
    for (const p of PAGES){
      const full = await get(w.base + p), low = await get(w.base + p, 'c2_lite=1');
      assert.equal(low.status, 200, p);
      // scripts marked c2/later are not fetched by the browser: site.js does, and asks low graphics first (tested below)
      const live = h => h.replace(/<script type="c2\/later"[^>]*><\/script>/g, ''), heavy = s => lite.HEAVY.some(n => s === '/' + n + '.js'), a = scripts(live(full.html)), b = scripts(live(low.html));
      assert.ok(!b.some(heavy), p + ': ' + b.filter(heavy)); assert.ok(!b.includes('/avatar3d.js'), p);
      assert.deepEqual(b, a.filter(s => !heavy(s)).map(s => s === '/avatar3d.js' ? '/lite-avatars.js' : s), p + ': the other scripts stay, in their order');
      assert.ok(!/<link\b[^>]*(?:three\.min|avatars3d\/|"\/art\/)/.test(low.html), p + ': nothing heavy is fetched early');
      const pics = (low.html.match(/<img\b[^>]*\bsrc="\/art\/[^>]*>/g) || []); // only a picture marked data-keep may stay, and only a small file
      for (const i of pics){ assert.match(i, /data-keep/, p + ': no big pictures'); assert.ok(require('node:fs').statSync(require('node:path').join(__dirname, '../site', /src="([^"]+)"/.exec(i)[1])).size < 90000, i); }
      assert.match(low.html, /<script>window\.C2LITE=true;/, p);
      assert.ok(!/<script>window\.C2LITE=true;/.test(full.html), p + ': a normal page stays normal');
      const body = h => h.replace(/<script\b[\s\S]*?<\/script>|<link\b[^>]*>|<img\b[^>]*>/g, '').replace(/aria-checked="(?:true|false)"/g, '').replace(/\s+/g, ' ');
      assert.equal(body(low.html), body(full.html), p + ': the same page otherwise');
    }
  } finally { w.stop(); }
});

test('the switch is in the page itself, near the top, before any script of the page has to load', async () => {
  const w = await serve();
  try {
    for (const p of PAGES.concat('/login', '/leaderboard', '/about', '/nowhere')){
      const { html } = await get(w.base + p), at = html.indexOf('data-lite-switch role="switch"');
      assert.ok(at > 0, p + ' has no switch'); assert.equal(html.split('data-lite-switch role="switch"').length, 2, p + ' has one');
      assert.ok(at - html.indexOf('<body') < 1100, p + ': it comes first in the page');
      assert.ok(html.indexOf('w.C2Lite = ') < at, p + ': what answers it is already there');
      assert.ok(!/<script(?![^>]*(?:defer|async|c2\/later))[^>]*\ssrc=/.test(html.slice(0, at)), p + ': nothing before it holds the page up');
      if (p === '/chess-two/') assert.match(html, /<nav class="sitebar" id="sitebar">/);
    }
    assert.ok(!/data-lite-switch role/.test((await get(w.base + '/stream')).html), 'the stream overlay stays clean');
  } finally { w.stop(); }
});

test('the choice is a cookie from the server, for guests too, and a link can set it and take it off', async () => {
  const w = await serve();
  try {
    const post = on => fetch(w.base + '/api/lite', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on }) });
    const on = await post(true); assert.deepEqual(await on.json(), { on: true }); const c = on.headers.get('set-cookie');
    assert.match(c, /c2_lite=1/); assert.match(c, /Max-Age=31536000/); assert.match(c, /SameSite=Lax/); assert.ok(!/HttpOnly/i.test(c), 'the saved pages read it with no connection');
    assert.match((await post(false)).headers.get('set-cookie'), /c2_lite=0/);
    const link = await get(w.base + '/play?lite=1'); assert.match(link.set, /c2_lite=1/); assert.match(link.html, /window\.C2LITE=true;/);
    const off = await get(w.base + '/play?lite=0', 'c2_lite=1'); assert.match(off.set, /c2_lite=0/); assert.ok(!/window\.C2LITE=true;/.test(off.html));
    assert.ok(!/c2_lite/.test((await get(w.base + '/play')).set), 'nobody gets the cookie without choosing');
    assert.ok(!/window\.C2LITE=true;/.test((await get(w.base + '/play', 'c2_lite=yes')).html));
  } finally { w.stop(); }
});

test('a browser that asks for less data gets the light page until somebody chooses', async () => {
  const w = await serve(), ask = async cookie => (await fetch(w.base + '/play', { headers: { 'save-data': 'on', cookie } })).text();
  try { assert.match(await ask('a=b'), /window\.C2LITE=true;/); assert.ok(!/window\.C2LITE=true;/.test(await ask('c2_lite=0'))); } finally { w.stop(); }
});

// lite-head.js in a small stand-in for a page
function head(cookie, o = {}){
  const cls = new Set(), added = [], store = Object.assign({}, o.store), sent = [], asked = [], sw = { attrs: {}, setAttribute(k, v){ this.attrs[k] = v; }, querySelector: () => null };
  const sheet = { cssRules: [{ media: { mediaText: '(prefers-reduced-motion: reduce)' } }, { media: { mediaText: '(max-width:640px)' } }, {}] };
  const jar = new Map(cookie.split('; ').filter(Boolean).map(c => c.split('=')));
  const d = { get cookie(){ return [...jar].map(c => c.join('=')).join('; '); }, set cookie(v){ const [k, x] = v.split(';')[0].split('='); jar.set(k, x); },
    documentElement: { classList: { add: c => cls.add(c), toggle: (c, on) => on ? cls.add(c) : cls.delete(c) } }, styleSheets: [sheet], head: { appendChild: e => added.push(e) }, createElement: () => ({}), querySelectorAll: () => [sw], on: {}, addEventListener(t, f){ (this.on[t] = this.on[t] || []).push(f); } };
  const w = { document: d, addEventListener(){}, matchMedia: q => { asked.push(q); return { matches: false }; }, C2V: u => u + '?v=1', C2HEAVY: lite.HEAVY, navigator: Object.assign({ userAgent: 'x', vendor: 'Google Inc.', hardwareConcurrency: 8 }, o.nav), localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = v; } },
    AbortController, CustomEvent: function(t, i){ this.type = t; this.detail = i.detail; }, dispatchEvent: e => sent.push(e), fetch: (u, i) => { asked.push([u, i]); return new Promise((ok, no) => { if (i.signal) i.signal.addEventListener('abort', () => no(new Error('aborted'))); }); } };
  if (o.preset) w.C2LITE = true;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'site/lite-head.js'), 'utf8'), { window: w, document: d, setTimeout, Promise });
  return { w, d, cls, added, sheet, store, jar, sent, asked, sw, press(){ for (const f of d.on.click) f({ target: { closest: s => s === '[data-lite-switch]' ? sw : null } }); } };
}
const RM = '(prefers-reduced-motion: reduce)';
const isOff = h => { assert.equal(h.w.C2LITE, false); assert.ok(!h.cls.has('lite')); assert.equal(h.w.matchMedia(RM).matches, false); assert.equal(h.sheet.cssRules[0].media.mediaText, RM); h.w.SquarelessArt = { 'story/a': 1 }; assert.ok(h.w.SquarelessArt['story/a']); assert.equal(h.w.C2V('/avatar3d.js'), '/avatar3d.js?v=1'); };
const isOn = h => { assert.equal(h.w.C2LITE, true); assert.ok(h.cls.has('lite')); assert.equal(h.w.matchMedia(RM).matches, true); assert.equal(h.w.matchMedia('(max-width: 860px)').matches, false);
  h.w.SquarelessArt = { 'story/a': 1, 'items/b': 2, 'rewards/c': 3 }; assert.deepEqual(Object.keys(h.w.SquarelessArt), ['items/b', 'rewards/c']); assert.equal(h.w.C2V('/avatar3d.js'), '/lite-avatars.js?v=1'); assert.equal(h.w.C2V('/play.js'), '/play.js?v=1'); };
test('nothing changes on a page without the choice', () => { for (const c of ['', 'c2_lite=0', 'xc2_lite=1']) isOff(head(c)); });
test('low graphics turns motion, scenery and 3D avatars down, on saved pages too', () => {
  for (const h of [head('a=b; c2_lite=1'), head('c2_lite=1', { preset: true }), head('', { store: { 'squareless-lite': '1' } })]){
    isOn(h); for (const f of h.d.on.DOMContentLoaded) f(); assert.equal(h.sheet.cssRules[0].media.mediaText, 'all'); assert.equal(h.sheet.cssRules[1].media.mediaText, '(max-width:640px)'); assert.equal(h.jar.get('c2_lite'), '1');
  }
});
test('a device that says it is weak starts light, once, and its owner\u2019s choice comes first', () => {
  for (const nav of [{ deviceMemory: 2 }, { hardwareConcurrency: 2 }, { connection: { saveData: true } }, { connection: { effectiveType: 'slow-2g' } }]){
    const h = head('', { nav }); isOn(h); assert.equal(h.w.C2Lite.weakly, true); assert.equal(h.jar.get('c2_lite'), '1'); assert.equal(h.store['squareless-lite'], 'auto');
    isOff(head('c2_lite=0', { nav })); isOff(head('', { nav, store: { 'squareless-lite': '0' } }));
  }
  for (const nav of [{ hardwareConcurrency: 2, vendor: 'Apple Computer, Inc.' }, { deviceMemory: 4, hardwareConcurrency: 4 }, { deviceMemory: 1, webdriver: true }, { deviceMemory: 1, userAgent: 'HeadlessChrome' }]) isOff(head('', { nav }));
  isOff(head('', { preset: true, store: { 'squareless-lite': '0' } })); // the browser asks for less, the player said no
});
test('a press turns everything over at once, both ways, and is remembered', () => {
  const h = head('c2_lite=0'), heard = []; const m = h.w.matchMedia(RM); m.addEventListener('change', e => heard.push(e.matches));
  h.press(); isOn(h); assert.equal(m.matches, true, 'also for a script that asked earlier'); assert.equal(h.sheet.cssRules[0].media.mediaText, 'all');
  assert.equal(h.jar.get('c2_lite'), '1'); assert.equal(h.store['squareless-lite'], '1'); assert.equal(h.sw.attrs['aria-checked'], 'true'); assert.equal(h.sent.at(-1).type, 'c2lite'); assert.equal(h.sent.at(-1).detail, true);
  const post = h.asked.filter(Array.isArray).at(-1); assert.equal(post[0], '/api/lite'); assert.equal(post[1].keepalive, true); assert.equal(post[1].body, '{"on":true}');
  h.press(); isOff(h); assert.equal(h.jar.get('c2_lite'), '0'); assert.equal(h.sent.at(-1).detail, false); assert.deepEqual(heard, [true, false]);
});
test('a press ends the heavy downloads under way, and none starts after it', async () => {
  const h = head('c2_lite=0'), L = h.w.C2Lite, one = L.get('/vendor/three.min.js'), forced = L.get('/board3d.js', true); let out = false; forced.then(() => { out = true; }, () => { out = true; });
  h.press(); await assert.rejects(one, /low graphics/); await assert.rejects(L.get('/board3d.js'), /low graphics/); await new Promise(r => setTimeout(r, 5)); assert.equal(out, false, 'what the player asked for goes on');
  assert.equal(L.heavy('/vendor/three.min.js?v=1'), true); assert.equal(L.heavy('/story/film.js'), true); assert.equal(L.heavy('/site.js'), false);
});

test('the still avatars pick the same picture as the 3D ones, and every picture exists', () => {
  const A3 = require('../site/avatar3d.js'), L = require('../site/lite-avatars.js'), AV = require('../site/avatars.js'), looks = [];
  for (const body of [undefined, 'm', 'f', 'nb']) for (const tier of [undefined, 0, 1, 2, 3, 4, 5]) for (const mix of [undefined, {}, { top: 'x' }, { legs: 'x', feet: 'y' }]) for (const dye of [undefined, '#abc']) looks.push({ body, tier, mix, dye });
  for (const s of AV.SKINS) looks.push({ skin: s.id, body: 'f', tier: 3 });
  for (const spec of looks){
    const n = L.pictureFor({ spec }); assert.equal(n, A3.pictureFor({ spec }), JSON.stringify(spec));
    if (spec.tier === undefined || spec.tier <= AV.TIERS.length) for (const side of ['front', 'back']) assert.ok(fs.existsSync(path.join(ROOT, 'site/avatars3d/pics', n + '-' + side + '.webp')), n + '-' + side);
  }
});

test('a still avatar draws once its picture is here, whole and inside its box', async () => {
  const made = []; class Image { constructor(){ made.push(this); } }
  const w = { Image }; w.globalThis = w; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'site/lite-avatars.js'), 'utf8'), w);
  const A = w.ChessTwoAvatar3D, av = A.build(null, { body: 'm', tier: 1 }), calls = [], ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : (...a) => { calls.push([k, ...a]); }, set: (t, k, v) => (t[k] = v, true) });
  await av.whenReady; assert.equal(A.lite, true); assert.equal(A.createStage(), null, 'no 3D stage');
  const st = A.pictureStage(); st.draw(ctx, 200, 260, av, {}); assert.ok(!calls.some(c => c[0] === 'drawImage')); assert.equal(made.length, 1); assert.match(made[0].src, /^\/avatars3d\/pics\/normie_m-front\.webp$/);
  Object.assign(made[0], { complete: true, naturalWidth: 300, naturalHeight: 400 }); made[0].onload();
  const c = calls.find(c => c[0] === 'drawImage'); assert.ok(c, 'drawn when it arrived'); const [, , x, y, W, H] = c;
  assert.ok(x >= 0 && x + W <= 200 && y >= -1 && y + H <= 260, 'fits: ' + [x, y, W, H]); assert.ok(Math.abs(W / H - .75) < 1e-9, 'not stretched');
  st.draw(ctx, 200, 260, av, { view: 'back' }); assert.match(made[1].src, /-back\.webp$/);
});

test('the board page draws no fighters and starts flat in low graphics', () => {
  const html = fs.readFileSync(path.join(ROOT, 'chess-two/index.html'), 'utf8');
  assert.match(html, /let LITE = !!window\.C2LITE/); assert.match(html, /<!--lite-switch-->/); assert.match(html, /addEventListener\('c2lite',liteTurn\)/); assert.match(html, /id="lite-btn"/); assert.match(html, /low: ?LITE/); assert.match(html, /AVSTAGE = LITE \? false/);
  const js = fs.readFileSync(path.join(ROOT, 'site/lite.js'), 'utf8'); assert.doesNotThrow(() => new vm.Script(js));
  assert.match(fs.readFileSync(path.join(ROOT, 'site/site.js'), 'utf8'), /\/lite\.js/, 'every page of the site has the switch');
});
