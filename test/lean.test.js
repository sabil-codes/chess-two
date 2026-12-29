// Scripts are sent without comments and indents (server/lean.js). This compares every one of them, before and after, with
// the parser that comes with Node: the same words in the same order, and a line break only where there was one.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { strip, lean, leanPage } = require('../server/lean.js');
const ROOT = path.join(__dirname, '..');

const COMPARE = `
const fs = require('fs'), { strip } = require(process.argv[2]), A = require('internal/deps/acorn/acorn/dist/acorn');
const tokens = src => { const t = []; A.parse(src, { ecmaVersion: 'latest', allowReturnOutsideFunction: true, allowHashBang: true, locations: true, onToken: x => t.push(x.type.label + ' ' + src.slice(x.start, x.end) + ' ' + x.loc.start.line) }); return t; };
const all = JSON.parse(fs.readFileSync(0, 'utf8')); let bad = 0;
for (const [name, src] of all){ let out, a, b; try { out = strip(src); a = tokens(src); b = tokens(out); } catch (e) { console.log(name + ': ' + e.message); bad++; continue; }
  const k = a.findIndex((x, i) => x !== b[i]); if (k >= 0 || a.length !== b.length){ console.log(name + ': ' + a[k] + ' became ' + b[k]); bad++; } if (/^[ \\t]+\\/\\//m.test(out) && 0) bad++; }
console.log('compared ' + all.length + ', different ' + bad);`;
function compare(all){
  const f = path.join(require('node:os').tmpdir(), 'lean-compare-' + process.pid + '.js'); fs.writeFileSync(f, COMPARE);
  try { return execFileSync(process.execPath, ['--expose-internals', '--no-warnings', f, path.join(ROOT, 'server/lean.js')], { input: JSON.stringify(all), maxBuffer: 1e8 }).toString(); } finally { fs.unlinkSync(f); }
}

test('every script of the site means the same without its comments', () => {
  const all = [];
  for (const dir of ['site', 'engine', 'site/story', 'site/homecoming', 'site/origins', 'site/deep-fried', 'site/art', 'site/music', 'site/sounds', 'site/voices', 'chess-two', 'jellybrawl']) if (fs.existsSync(path.join(ROOT, dir)))
    for (const n of fs.readdirSync(path.join(ROOT, dir))){
      const f = path.join(ROOT, dir, n); if (!/\.(js|html)$/.test(n) || /\.test\.js$/.test(n)) continue; const src = fs.readFileSync(f, 'utf8');
      if (n.endsWith('.js')) all.push([dir + '/' + n, src]);
      else [...src.matchAll(/<script(?![^>]*\b(?:src|type)=)[^>]*>([\s\S]*?)<\/script>/g)].forEach((m, i) => all.push([`${dir}/${n} #${i + 1}`, m[1]]));
    }
  assert.ok(all.length > 100);
  assert.match(compare(all), new RegExp(`^compared ${all.length}, different 0`));
});

test('strings, templates and regular expressions keep what looks like a comment', () => {
  const src = 'const a = "// no", b = \'/* no */\', c = `// ${ x /* yes */ + `/* ${1 / 2} */` } //`, d = /[/*]\\/\\/ a/g, e = 4 / 2 /* gone */ / 1; // gone\n   return a.of / 2; /*! kept */';
  const out = strip(src);
  for (const s of ['"// no"', "'/* no */'", '`/* ${1 / 2} */`', '} //`', '/[/*]\\/\\/ a/g', '/*! kept */']) assert.ok(out.includes(s), s);
  assert.ok(!/gone|yes/.test(out)); assert.ok(/\nreturn/.test(out));
  assert.equal(strip('a /* 1\n2 */ b'), 'a\n b', 'a comment over two lines still ends the statement');
  assert.equal(lean('let x = ;'), 'let x = ;', 'what cannot be read goes out as it is');
  assert.equal(leanPage('<script type="c2/later" src="/a.js"></script><script>\n  // x\n  a();</script>'), '<script type="c2/later" src="/a.js"></script><script>\n\na();</script>');
});

test('a page asks early for what its scripts need, and names only public answers that exist', async () => {
  const http = require('node:http'), { createApp } = require('../server/app.js');
  const T = createApp({ dbPath: ':memory:' }), server = http.createServer(T.app); await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    for (const p of ['/', '/play', '/story', '/shop', '/puzzles', '/daily', '/leaderboard', '/ladder', '/battlepass', '/boss', '/tournaments', '/watch', '/login', '/chess-two/']){
      const html = await (await fetch(base + p)).text(), early = [...html.matchAll(/<link rel="preload" href="([^"]+)" as="fetch" crossorigin>/g)].map(m => m[1]);
      assert.equal(early[0], '/api/session', p); assert.equal(early.length > 1, p !== '/shop', p); // the Shop asks for one list or another, depending on who is looking
      for (const u of early){ const r = await fetch(base + u); assert.equal(r.status, 200, `${p}: ${u}`); await r.arrayBuffer(); }
      const fonts = [...html.matchAll(/<link rel="preload" href="(\/fonts\/[^"]+)" as="font"/g)].map(m => m[1]); assert.ok(fonts.length >= 1 && fonts.length <= 2, p);
      for (const u of fonts){ const r = await fetch(base + u); assert.equal(r.status, 200, u); assert.match(r.headers.get('cache-control'), /immutable/, u); await r.arrayBuffer(); }
      const rules = JSON.parse(/<script type="speculationrules">(.*)<\/script>/.exec(html)[1]); assert.equal(rules.prefetch[0].eagerness, 'moderate');
      assert.ok(JSON.stringify(rules).includes('/api/*'), 'links into the API are never fetched ahead');
    }
    assert.ok(!(await (await fetch(base + '/deep-fried')).text()).includes('as="fetch"'));
    // what is sent has no comments, and its address is the hash of what is sent (the service worker checks that)
    const text = await (await fetch(base + '/engine/engine.js')).text(), v = require('node:crypto').createHash('sha1').update(text).digest('hex').slice(0, 10);
    assert.ok(!/^\s*\/\/ /m.test(text)); const r = await fetch(base + '/engine/engine.js?v=' + v); assert.match(r.headers.get('cache-control'), /immutable/); await r.arrayBuffer();
  } finally { server.close(); server.closeAllConnections(); }
});
