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
const PAGES = ['/', '/play', '/shop', '/story', '/character', '/puzzles', '/battlepass', '/boss', '/daily', '/watch', '/tournaments', '/chess', '/chess-two/'];
const serve = async () => { const s = createApp({ dbPath: ':memory:' }).app.listen(0); await new Promise(r => s.once('listening', r)); return { s, base: 'http://127.0.0.1:' + s.address().port, stop(){ s.close(); s.closeAllConnections(); } }; };
const get = async (u, cookie) => { const r = await fetch(u, { headers: cookie ? { cookie } : {} }); return { status: r.status, html: await r.text(), set: r.headers.get('set-cookie') || '' }; };
const scripts = html => [...html.matchAll(/<script\b[^>]*\bsrc="(?:\.\.)?(\/[^"?]+)/g)].map(m => m[1]);

test('the list of heavy scripts names files that exist', () => {
  for (const n of lite.HEAVY) assert.ok(fs.existsSync(path.join(ROOT, 'site', n + '.js')), n + '.js was renamed or removed: change HEAVY in server/lite.js');
});

test('with low graphics no page asks for the 3D scripts, the models or the big pictures, and keeps everything else', async () => {
  const w = await serve(); let dropped = 0;
  try {
    for (const p of PAGES){
      const full = await get(w.base + p), low = await get(w.base + p, 'c2_lite=1');
      assert.equal(low.status, 200, p);
      const heavy = s => lite.HEAVY.some(n => s === '/' + n + '.js'), a = scripts(full.html), b = scripts(low.html);
      assert.deepEqual(b, a.filter(s => !heavy(s)).map(s => s === '/avatar3d.js' ? '/lite-avatars.js' : s), p + ': the other scripts stay, in their order');
      dropped += a.length - b.length;
      assert.ok(!/<link\b[^>]*(?:three\.min|avatars3d\/|"\/art\/)/.test(low.html), p + ': nothing heavy is fetched early');
      assert.ok(!/<img\b[^>]*\bsrc="\/art\//.test(low.html), p + ': no big pictures');
      assert.match(low.html, /<script>window\.C2LITE=true;/, p);
      assert.ok(!/<script>window\.C2LITE=true;/.test(full.html), p + ': a normal page stays normal');
      const body = h => h.replace(/<script\b[\s\S]*?<\/script>|<link\b[^>]*>|<img\b[^>]*>/g, '').replace(/\s+/g, ' ');
      assert.equal(body(low.html), body(full.html), p + ': the same page otherwise');
    }
    assert.ok(dropped > 10, 'only ' + dropped + ' scripts were left out');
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

// lite-head.js in a small stand-in for a page
function head(cookie, preset){
  const cls = new Set(), added = [], sheet = { cssRules: [{ media: { mediaText: '(prefers-reduced-motion: reduce)' } }, { media: { mediaText: '(max-width:640px)' } }, {}] };
  const d = { cookie, documentElement: { classList: { add: c => cls.add(c) } }, styleSheets: [sheet], head: { appendChild: e => added.push(e) }, createElement: () => ({}), on: {}, addEventListener(t, f){ this.on[t] = f; } };
  const asked = [], w = { document: d, addEventListener(){}, matchMedia: q => (asked.push(q), { matches: false }), C2V: u => u + '?v=1' }; if (preset) w.C2LITE = true;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'site/lite-head.js'), 'utf8'), { window: w, document: d, setTimeout });
  return { w, d, cls, added, sheet };
}
test('the head script does nothing without the choice', () => {
  for (const c of ['', 'c2_lite=0', 'xc2_lite=1']){
    const h = head(c); assert.equal(h.w.C2LITE, undefined); assert.equal(h.cls.size + h.added.length, 0);
    assert.equal(h.w.matchMedia('(prefers-reduced-motion: reduce)').matches, false); h.w.SquarelessArt = { 'story/a': 1 }; assert.ok(h.w.SquarelessArt['story/a']);
    assert.equal(h.w.C2V('/avatar3d.js'), '/avatar3d.js?v=1');
  }
});
test('the head script turns motion, scenery and 3D avatars down, on saved pages too', () => {
  for (const h of [head('a=b; c2_lite=1'), head('', true)]){
    assert.equal(h.w.C2LITE, true); assert.ok(h.cls.has('lite')); assert.equal(h.added.length, 1);
    assert.equal(h.w.matchMedia('(prefers-reduced-motion: reduce)').matches, true); assert.equal(h.w.matchMedia('(max-width: 860px)').matches, false);
    h.d.on.DOMContentLoaded(); assert.equal(h.sheet.cssRules[0].media.mediaText, 'all'); assert.equal(h.sheet.cssRules[1].media.mediaText, '(max-width:640px)');
    h.w.SquarelessArt = { 'story/a': 1, 'items/b': 2, 'rewards/c': 3 }; assert.deepEqual(Object.keys(h.w.SquarelessArt), ['items/b', 'rewards/c']);
    assert.equal(h.w.C2V('/avatar3d.js'), '/lite-avatars.js?v=1'); assert.equal(h.w.C2V('/play.js'), '/play.js?v=1');
  }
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
  assert.match(html, /LITE = /); assert.match(html, /id="lite-btn"/); assert.match(html, /low: ?LITE/); assert.match(html, /AVSTAGE = LITE \? false/);
  const js = fs.readFileSync(path.join(ROOT, 'site/lite.js'), 'utf8'); assert.doesNotThrow(() => new vm.Script(js));
  assert.match(fs.readFileSync(path.join(ROOT, 'site/site.js'), 'utf8'), /\/lite\.js/, 'every page of the site has the switch');
});
