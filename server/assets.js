// Pages and static files, sent small and cached safely. No build step: everything is worked out from the files on disk.
// - Text files (scripts, styles, pages, 3D models) go out as brotli or gzip. The small copies are kept in memory and
//   made again when a file changes: a quick one for the first visitor, then a tighter one in the background.
// - Pages name every script and style with ?v=<hash of the file>, and those addresses may be kept for a year: a changed
//   file gets a new address. window.C2V(url) gives page scripts the same address for files they load themselves. The 3D
//   models share one ?v for the whole folder (site/avatars3d), so the page doesn't have to carry a list of them.
// - Our own scripts are sent without their comments and indents (server/lean.js); a ?v is the hash of what is sent.
// - A page names, at its top, what its scripts would ask for only later: the font, who is signed in, and the page's first
//   answer from the API (FIRST below). It also lets the browser fetch the next page while a link is being pressed.
// - Anything asked for without the right ?v is checked with the server each time, so nobody runs an old script.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { promisify } = require('node:util');
const express = require('express');
const lite = require('./lite.js');
const { lean, leanPage } = require('./lean.js');

const brotli = promisify(zlib.brotliCompress), gzip = promisify(zlib.gzip);
const YEAR = 'public, max-age=31536000, immutable', CHECK = 'no-cache';
const DAY = 'public, max-age=86400, stale-while-revalidate=604800'; // sounds, music, pictures: an old copy does no harm
const TYPES = { '.bin': 'application/octet-stream', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary' };
const MEDIA = /\.(?:mp3|ogg|wav|m4a|mp4|webm|webp|png|jpe?g|gif|avif|ico)$/i;

// Google's stylesheet for the site font, swapped for our own copies (site/fonts): one less server to wait for
const GOOGLE_FONT = /<link href="https:\/\/fonts\.googleapis\.com\/css2\?family=Geist:[^"]*" rel="stylesheet">/;
const PRECONNECT = /<link rel="preconnect" href="https:\/\/fonts\.(?:googleapis|gstatic)\.com"(?: crossorigin)?>\n?/g;
const RANGES = {
  'cyrillic-ext': 'U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F',
  cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  vietnamese: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
};

// Which scripts a page may run: the site's own files, and the inline ones that are in the page as it was sent (by their hash).
// A script that somebody manages to slip in through a name or a message is not on that list, so browsers refuse it.
// 'wasm-unsafe-eval' lets vendor/meshopt_decoder.js unpack 3D models. It doesn't allow eval().
const sha256 = s => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`;
function csp(html = ''){
  const ok = new Set(), attrs = new Set();
  for (const [, tag, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) if (body && !/\ssrc=/.test(tag)) ok.add(sha256(body));
  // the few fixed handlers, such as onerror="this.remove()", also where a page's script writes them into its HTML
  for (const [, body] of html.matchAll(/\son[a-z]+="([^"$&<>]+)"/g)) attrs.add(sha256(body));
  if (attrs.size) ok.add("'unsafe-hashes'");
  return `script-src 'self' 'wasm-unsafe-eval' ${[...ok, ...attrs].join(' ')}`.trim() + "; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";
}
// The fade from page to page (site.css): one that is cut short, by a second press say, is not an error on the page. Low graphics goes without it.
const FADE = `;['pageswap','pagereveal'].forEach(n=>addEventListener(n,e=>{const t=e.viewTransition;if(!t)return;for(const k of ['ready','finished','updateCallbackDone'])t[k]&&t[k].catch(()=>{});if(window.C2LITE)t.skipTransition()}));`;
// What each page's own script asks the API for first, whoever is looking. Named at the top of the page, the answer is on its
// way while the scripts still load, instead of after them. Only public GETs that the page always makes, with the very same
// address: one that isn't used is a request for nothing, and one that needs a sign-in would be refused.
const FIRST = { '/': ['/api/presence'], '/play': ['/api/presence', '/api/today', '/api/boss'], '/story': ['/api/story'], '/shop': ['/api/shop/catalog'], '/puzzles': ['/api/puzzles'],
  '/daily': ['/api/daily', '/api/today'], '/leaderboard': ['/api/leaderboard?mode=turns'], '/ladder': ['/api/ladder?mode=turns'], '/battlepass': ['/api/battlepass'], '/boss': ['/api/boss'],
  '/tournaments': ['/api/tournaments'], '/watch': ['/api/watch'], '/login': ['/api/auth/options'], '/chess-two/': ['/api/rules/official'] };
const NO_API = ['/deep-fried', '/stream', '/offline', '/404']; // these don't even ask who is signed in
// Pointing at a link for a moment, or pressing it, fetches its page, so the click finds it here. Only pages: never /api, and
// not ?lite=, which changes a setting. Browsers that don't know it, or that were asked to save data, leave it out.
const AHEAD = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: '/*' }, { not: { href_matches: '/api/*' } }, { not: { href_matches: '/*\\?*lite=*' } }, { not: { selector_matches: '[download],[target=_blank],[data-no-ahead]' } }] }, eagerness: 'moderate' }] });

// file -> {stamp, body}: our own scripts as they are sent, shared by every server in this process (the tests make many)
const leaned = new Map();

function createAssets(root){
  const models = path.join(root, 'site', 'avatars3d') + path.sep;
  const hashes = new Map(); // file -> {stamp, hash}
  const packed = new Map(); // file + encoding -> {hash, body: Promise<Buffer>}
  const pageCache = new Map(); // file -> {stamp, html, hash}
  const sha = data => crypto.createHash('sha1').update(data).digest('hex').slice(0, 10);
  const stampOf = st => st.mtimeMs + ':' + st.size;

  const ours = file => file.endsWith('.js') && /^(?:site|engine|chess-two|jellybrawl)[\\/]/.test(path.relative(root, file)) && !/[\\/]vendor[\\/]/.test(file);
  function leanFile(file, st){
    const stamp = stampOf(st), hit = leaned.get(file); if (hit && hit.stamp === stamp) return hit.body;
    const body = Buffer.from(lean(fs.readFileSync(file, 'utf8'), file)); leaned.set(file, { stamp, body }); return body;
  }
  function hashOf(file, st = fs.statSync(file)){
    const stamp = stampOf(st), hit = hashes.get(file);
    if (hit && hit.stamp === stamp) return hit.hash;
    const hash = sha(ours(file) ? leanFile(file, st) : fs.readFileSync(file));
    hashes.set(file, { stamp, hash });
    return hash;
  }

  // every script, style and font a page may load: address -> file (tests and server-only files left out)
  let listed = 0, list = new Map();
  function assetList(){
    if (Date.now() - listed < 2000) return list;
    const next = new Map();
    const add = (url, dir, ok) => {
      let names = []; try { names = fs.readdirSync(path.join(root, dir)); } catch (e) {}
      for (const n of names) if (ok.test(n) && !/\.test\.js$/.test(n)) next.set(url + n, path.join(root, dir, n));
    };
    add('/', 'site', /\.(?:js|css)$/);
    add('/engine/', 'engine', /\.js$/);
    add('/vendor/', 'site/vendor', /\.js$/);
    add('/story/', 'site/story', /\.js$/);
    add('/homecoming/', 'site/homecoming', /\.js$/);
    add('/origins/', 'site/origins', /\.js$/);
    add('/deep-fried/', 'site/deep-fried', /\.js$/);
    add('/fonts/', 'site/fonts', /\.woff2$/);
    for (const d of ['art', 'music', 'sounds', 'voices']) add(`/${d}/`, 'site/' + d, /^index\.js$/);
    listed = Date.now();
    return list = next;
  }
  function versions(){
    const out = {};
    for (const [url, file] of assetList()) try { out[url] = hashOf(file); } catch (e) {} // deleted a moment ago
    return out;
  }

  // one version for everything in site/avatars3d: any change there gives all of it new addresses
  let modelsAt = 0, modelsV = '';
  function modelsVersion(){
    if (Date.now() - modelsAt < 2000) return modelsV;
    const all = [];
    for (const d of ['', 'm', 'hair', 'pics']) try {
      const dir = path.join(root, 'site/avatars3d', d);
      for (const n of fs.readdirSync(dir).sort()){ const f = path.join(dir, n), st = fs.statSync(f); if (st.isFile()) all.push(d + '/' + n + ' ' + hashOf(f, st)); }
    } catch (e) {}
    modelsAt = Date.now();
    return modelsV = all.length ? sha(all.join('\n')) : '';
  }

  function fontCss(v){
    const faces = [];
    for (const [set, range] of Object.entries(RANGES)){ // one file holds every weight
      const url = `/fonts/geist-${set}.woff2`;
      if (!v[url]) return ''; // our copies are missing: leave Google's link alone
      faces.push(`@font-face{font-family:'Geist';font-style:normal;font-weight:100 900;font-display:swap;src:url(${url}?v=${v[url]}) format('woff2');unicode-range:${range}}`);
    }
    return faces.join('\n');
  }

  // low: the page for low graphics (server/lite.js), without the 3D scripts and the big pictures
  function page(file, low = false){
    const key = (low ? 'low ' : '') + file, v = versions(), mv = modelsVersion(), stamp = stampOf(fs.statSync(file)) + mv + JSON.stringify(v), hit = pageCache.get(key);
    if (hit && hit.stamp === stamp) return hit;
    let html = leanPage(fs.readFileSync(file, 'utf8'));
    if (low) html = lite.lighten(html);
    html = lite.addSwitch(html, low);
    html = html.replace('<nav class="sitebar" id="sitebar" hidden>', '<nav class="sitebar" id="sitebar">'); // the board page's top bar: there from the start on the website
    html = html.replace(/(src|href)="((?:\.\.)?(\/[^"?]+\.(?:js|css)))"/g, (m, attr, url, abs) => v[abs] ? `${attr}="${url}?v=${v[abs]}"` : m);
    const font = GOOGLE_FONT.test(html) && fontCss(v);
    if (font){
      html = html.replace(GOOGLE_FONT, () => `<link rel="preload" href="/fonts/geist-latin.woff2?v=${v['/fonts/geist-latin.woff2']}" as="font" type="font/woff2" crossorigin>\n<style>\n${font}\n</style>`);
      if (!/fonts\.googleapis\.com\/css/.test(html)) html = html.replace(PRECONNECT, '');
    }
    // what the page needs right after its scripts, named before them
    const at = path.relative(root, file).replace(/\\/g, '/').replace(/^site/, '').replace(/^chess-two/, '/chess-two').replace(/index\.html$/, '').replace(/\.html$/, '');
    const early = (font ? [600, 400] : []).map(w => `/fonts/chakra-petch-latin-${w}.woff2`).filter(u => v[u] && !html.includes(`"${u}?`)).map(u => `<link rel="preload" href="${u}?v=${v[u]}" as="font" type="font/woff2" fetchpriority="low" crossorigin>`);
    if (/\/site\.js["?]/.test(html) || FIRST[at]) for (const u of NO_API.includes(at) ? [] : ['/api/session', ...FIRST[at] || []]) early.push(`<link rel="preload" href="${u}" as="fetch" crossorigin>`);
    // after the style sheet, which the first picture of the page waits for, and site.js, which fills in its top bar
    const spot = [/<script\b[^>]*\bsrc="\/site\.js[^>]*><\/script>\n?/, /<link\b[^>]*rel="stylesheet"[^>]*>\n?/, /(?=<script\b)/].find(x => x.test(html));
    if (spot && early.length) html = html.replace(spot, m => m + early.join('\n') + '\n');
    html = html.replace('</head>', () => `<script type="speculationrules">${AHEAD}</script>\n</head>`);
    const own = Object.fromEntries(Object.entries(v).filter(([url]) => url.endsWith('.js')));
    html = html.replace(/<script/, () => `<script>window.C2V=((v,m)=>u=>v[u]?u+'?v='+v[u]:m&&/^\\/avatars3d\\//.test(u)?u+'?v='+m:u)(${JSON.stringify(own)},'${mv}');window.C2HEAVY=${JSON.stringify(lite.HEAVY)}</script>\n<script>${low ? 'window.C2LITE=true;' : ''}${liteHead()}${FADE}</script>\n<script`);
    const out = { stamp, html, hash: sha(html), csp: csp(html) };
    pageCache.set(key, out);
    return out;
  }

  // site/lite-head.js without its comments and indents: it goes into every page
  function liteHead(){
    const file = path.join(root, 'site', 'lite-head.js');
    try { return fs.readFileSync(file, 'utf8').replace(/^\s*\/\/.*\n/gm, '').replace(/^\s+/gm, '').trim(); } catch (e) { return ''; }
  }

  // one tight pass at a time in the background, so a visitor never waits for it
  let queue = Promise.resolve();
  const squeeze = (data, enc, best) => enc === 'br'
    ? brotli(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: best ? 11 : 5, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length } })
    : gzip(data, { level: best ? 9 : 6 });
  function pack(key, hash, enc, read, tighten){
    const id = enc + ' ' + key, hit = packed.get(id);
    if (hit && hit.hash === hash) return hit.body;
    const entry = { hash, body: null };
    entry.body = Promise.resolve().then(read).then(data => {
      if (tighten) queue = queue.then(() => packed.get(id) === entry ? squeeze(data, enc, true).then(b => { entry.body = Promise.resolve(b); }) : null).catch(() => {});
      return squeeze(data, enc, false);
    });
    entry.body.catch(() => { if (packed.get(id) === entry) packed.delete(id); });
    packed.set(id, entry);
    return entry.body;
  }

  async function send(req, res, { key, hash, type, read, tighten = true }){
    const enc = req.acceptsEncodings('br') ? 'br' : req.acceptsEncodings('gzip') ? 'gzip' : null;
    res.vary('Accept-Encoding');
    res.set({ 'Content-Type': type, ETag: `W/"${hash}"` });
    if (req.fresh) return res.status(304).end();
    if (!enc) return res.send(await read());
    const body = await pack(key, hash, enc, read, tighten);
    res.set('Content-Encoding', enc).send(body);
  }
  function sendPage(req, res, file){
    const low = lite.wanted(req, res), p = page(file, low);
    res.set({ 'Cache-Control': CHECK, 'Content-Security-Policy': p.csp });
    return send(req, res, { key: (low ? 'low ' : '') + file, hash: p.hash, type: 'text/html; charset=utf-8', read: () => Buffer.from(p.html) });
  }

  // the file a request names inside dir, or null
  function find(base, rel){
    const file = path.join(base, rel);
    if (!file.startsWith(base + path.sep) || rel.split('/').some(x => x.startsWith('.')) || rel.includes('\0')) return null;
    try { const st = fs.statSync(file); return st.isFile() ? { file, st } : null; } catch (e) { return null; }
  }
  // the middleware for one folder: its pages (with or without .html), its text files, then everything else
  function serve(dir){
    const base = path.join(root, dir);
    const own = async (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path === '/' && !req.originalUrl.split('?')[0].endsWith('/')) return next(); // let static add the slash
      let rel; try { rel = decodeURIComponent(req.path); } catch (e) { return next(); }
      if (rel.endsWith('/')) rel += 'index.html';
      const ext = path.extname(rel).toLowerCase();
      if (TYPES[ext]){
        const f = find(base, rel); if (!f) return next();
        const hash = hashOf(f.file, f.st);
        res.set('Cache-Control', req.query.v && (req.query.v === hash || (f.file.startsWith(models) && req.query.v === modelsVersion())) ? YEAR : CHECK);
        // models are already packed tight inside, so the quick pass is enough
        return send(req, res, { key: f.file, hash, type: TYPES[ext], read: async () => ours(f.file) ? leanFile(f.file, f.st) : fs.promises.readFile(f.file), tighten: ext !== '.glb' });
      }
      const f = find(base, ext === '.html' ? rel : rel + '.html');
      return f ? sendPage(req, res, f.file) : next();
    };
    const files = express.static(base, { extensions: ['html'], setHeaders(res, file){
      if (MEDIA.test(file)) res.set('Cache-Control', file.startsWith(models) && res.req.query.v && res.req.query.v === modelsVersion() ? YEAR : DAY);
      else if (/\.woff2$/.test(file)) res.set('Cache-Control', res.req.query.v === hashOf(file) ? YEAR : CHECK);
    } });
    return [own, files];
  }
  // Right after a start: every page and script packed tight before anyone asks, one at a time, so the first visitors after a
  // restart don't wait for it or get the bigger, quick version.
  async function warm(){
    const files = [...assetList().values()].filter(f => TYPES[path.extname(f)]), pages = [];
    for (const d of ['site', 'chess-two']) for (const n of fs.readdirSync(path.join(root, d))) if (n.endsWith('.html')) pages.push(path.join(root, d, n));
    for (const file of pages) for (const low of [false, true]) try { const p = page(file, low); await tight((low ? 'low ' : '') + file, p.hash, () => Buffer.from(p.html)); } catch (e) {}
    for (const file of files) try { const st = fs.statSync(file); await tight(file, hashOf(file, st), () => ours(file) ? leanFile(file, st) : fs.promises.readFile(file)); } catch (e) {}
  }
  const tight = async (key, hash, read) => { await pack(key, hash, 'br', read, true); await queue; };
  return { fileOf: url => assetList().get(url), serve, sendPage, versions, page, warm };
}

// API answers over about a kilobyte go out compressed too (the online list alone is 20 KB, asked for every 20 seconds)
function smallJson(req, res, next){
  const json = res.json;
  res.json = body => {
    const text = JSON.stringify(body);
    if (text === undefined || text.length < 1000) return json.call(res, body);
    res.vary('Accept-Encoding');
    const enc = req.acceptsEncodings('br') ? 'br' : req.acceptsEncodings('gzip') ? 'gzip' : null;
    if (!enc) return json.call(res, body);
    const data = enc === 'br' ? zlib.brotliCompressSync(text, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }) : zlib.gzipSync(text);
    return res.set('Content-Encoding', enc).type('json').send(data);
  };
  next();
}

module.exports = { createAssets, smallJson, csp };
