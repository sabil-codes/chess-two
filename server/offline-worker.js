// The service worker, served as /sw.js by server/offline.js. It lets the board, regular chess and the puzzles open with no
// connection. The rules that keep a player from ever being stuck on an old version:
//   1. Pages always come from the site. The saved copy is used only when the site can't be reached, or says nothing for SLOW ms.
//   2. A script is taken from what is saved only by its exact ?v=<hash of the file> address, and only if its bytes match that hash.
//   3. Pages and scripts are saved as one complete set (a pack). A set that isn't whole is never used, and the old one stays.
//   4. Nothing under /api is ever saved, and no page of an account.
//   5. Browsers fetch this file from the site on every visit, past everything saved here, so switching it off always gets through.
'use strict';
const FORMAT = 'squareless-1-', PACK = FORMAT + 'pack-', USED = FORMAT + 'used', DONE = '/offline.json';
const SLOW = 8000, KEEP = 150, BIG = 3e6;
const MEDIA = /^\/(?:avatars3d|sounds|music|art|icons)\/.+\.(?!js$)\w+$/;
const ONLINE_ONLY = /[?&](?:ranked|challenge|join|game|story)=/; // these addresses need the server even on a saved page
const ANY = { ignoreVary: true };
const down = s => s === 502 || s === 503 || s === 504 || s >= 520; // the tunnel answers, the site behind it doesn't
const after = ms => new Promise(ok => setTimeout(ok, ms));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('squareless-') && !k.startsWith(FORMAT)) await caches.delete(k);
  await self.clients.claim();
})()));

// ---------- the saved set ----------
let known; // {name, list}: the newest whole pack, or null
async function current(){
  if (known !== undefined) return known;
  let best = null;
  for (const name of await caches.keys()) if (name.startsWith(PACK)){
    const r = await (await caches.open(name)).match(DONE, ANY); if (!r) continue; // half saved
    const list = await r.json(); if (!best || list.at > best.list.at) best = { name, list };
  }
  return known = best;
}
async function saved(url){
  const p = await current(); if (!p) return null;
  return (await (await caches.open(p.name)).match(url, ANY)) || null;
}

const versionOf = u => new URL(u, self.location.origin).searchParams.get('v'), pathOf = u => new URL(u, self.location.origin).pathname;
async function sameBytes(res, v){
  const d = await crypto.subtle.digest('SHA-1', await res.clone().arrayBuffer());
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 10) === v;
}
async function get(url, opts){
  const res = await fetch(url, Object.assign({ credentials: 'omit', priority: 'low' }, opts));
  if (res.status !== 200 || res.redirected) throw new Error(`${url}: ${res.status}`);
  return res;
}
async function getVersion(url){
  const have = (await saved(url)) || (await (await caches.open(USED)).match(url, ANY)); if (have) return have;
  const res = await get(url); if (!await sameBytes(res, versionOf(url))) throw new Error(`${url}: changed meanwhile`);
  return res;
}
// a few at a time, so saving never crowds out the page
async function each(list, f){ const todo = list.slice(); await Promise.all([1, 2, 3].map(async () => { while (todo.length) await f(todo.shift()); })); }

let saving = null;
const save = used => saving || (saving = savePack(used).finally(() => { saving = null; }));
async function savePack(used){
  const list = await (await get(DONE, { cache: 'no-store' })).json();
  if (list.off){ await remove(); return { off: true }; }
  const now = await current();
  if (!now || now.list.version !== list.version){
    const name = PACK + list.version; await caches.delete(name);
    const c = await caches.open(name), old = now;
    try {
      await each(list.files, async u => c.put(u, await getVersion(u)));
      await each(Object.keys(list.data), async u => c.put(u, await get(u, { cache: 'no-cache' })));
      for (const u of Object.keys(list.pages)){
        // a page may have changed since the list was made: it has to name exactly the scripts saved beside it
        const res = await get(u, { cache: 'no-cache' }), html = await res.clone().text();
        for (const m of html.matchAll(/(?:src|href)="(?:\.\.)?(\/[^"?]+\?v=\w+)"/g)) if (!list.files.concat(list.heavy).includes(m[1])) throw new Error(`${u}: changed meanwhile`);
        for (const f of list.files) if (html.includes(`"${pathOf(f)}":"`) && !html.includes(`"${pathOf(f)}":"${versionOf(f)}"`)) throw new Error(`${u}: changed meanwhile`);
        await c.put(u, res);
      }
      list.at = Date.now();
      await c.put(DONE, new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } }));
    } catch (e){ await caches.delete(name); throw e; } // full disk, lost connection or a deploy halfway: the old set stays
    known = { name, list };
    if (old) await caches.delete(old.name);
    for (const k of await caches.keys()) if (k.startsWith(PACK) && k !== name) await caches.delete(k);
  }
  await tidy(used || []).catch(() => {}); // the extras are a bonus
  return { ready: true, version: list.version };
}
// 3D scripts, models, music and sounds: only what this player's own visits have loaded, in today's version
async function tidy(used){
  const { list } = await current(), c = await caches.open(USED), heavy = new Map(list.heavy.map(u => [pathOf(u), u])), want = new Set();
  for (const r of await c.keys()){
    const u = new URL(r.url), now = heavy.get(u.pathname);
    if (u.search && now !== u.pathname + u.search){ if (now) want.add(now); await c.delete(r, ANY); }
  }
  for (const p of used.map(pathOf)){
    const url = heavy.get(p) || (MEDIA.test(p) ? p : null);
    if (url && want.size < 80 && !await c.match(url, ANY)) want.add(url);
  }
  await each([...want], async u => { try { versionOf(u) ? await c.put(u, await getVersion(u)) : await keep(u, await get(u)); } catch (e) {} });
}
async function keep(url, res){
  if (res.status !== 200 || res.redirected || Number(res.headers.get('content-length')) > BIG) return;
  const c = await caches.open(USED); await c.delete(url, ANY); await c.put(url, res); // last in the list again
  const all = await c.keys(); for (const k of all.slice(0, Math.max(0, all.length - KEEP))) await c.delete(k, ANY);
}
async function remove(){
  for (const k of await caches.keys()) if (k.startsWith('squareless-')) await caches.delete(k);
  known = null; await self.registration.unregister();
}

self.addEventListener('message', e => {
  if (!e.data || e.data.t !== 'save') return;
  const tell = m => { if (e.ports && e.ports[0]) e.ports[0].postMessage(m); };
  e.waitUntil(save(e.data.used).then(tell, x => tell({ ready: false, error: String(x && x.message || x) })));
});

// ---------- answering the page ----------
const tidyPath = p => p === '/chess-two' || p === '/chess-two/index.html' ? '/chess-two/' : p.replace(/\.html$/, '').replace(/(.)\/$/, p === '/chess-two/' ? '$1/' : '$1');
// a saved page, told that it is one (site/offline.js reads C2SAVED)
async function copy(url, why, status){
  const r = await saved(url); if (!r) return null;
  const note = `window.C2SAVED=${JSON.stringify({ why, at: (await current()).list.at })}`, headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' };
  // the page keeps the rules it came with (which scripts may run), plus this one script
  const rules = r.headers.get('content-security-policy');
  if (rules){ const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(note)); headers['Content-Security-Policy'] = rules.replace(/script-src /, `$&'sha256-${btoa(String.fromCharCode(...new Uint8Array(d)))}' `); }
  return new Response((await r.text()).replace(/<head>/, () => `<head><script>${note}</script>`), { status: status || 200, headers });
}
async function page(e, u){
  const p = await current().catch(() => null), path = tidyPath(u.pathname);
  const mine = p && p.list.pages[path] && !ONLINE_ONLY.test(u.search) ? path : null;
  // (no navigation preload: it would send some requests twice, and a sign-in's return address works only once)
  const net = fetch(e.request); net.catch(() => {});
  let res = null, why = 'away';
  try { res = await (mine ? Promise.race([net, after(SLOW)]) : net); if (!res) why = 'slow'; else if (down(res.status)) why = 'down'; else return res; } catch (x) {}
  const own = p && ((mine && await copy(mine, why).catch(() => null)) || (why !== 'slow' && await copy('/offline', why, 503).catch(() => null)));
  return own || res || net; // nothing saved: whatever the site or the browser says
}
async function versioned(e, u){
  const url = u.pathname + u.search, have = (await saved(url).catch(() => null)) || (await caches.match(url, { cacheName: USED, ignoreVary: true }).catch(() => null));
  if (have) return have;
  const res = await fetch(e.request), p = await current().catch(() => null);
  if (res.status === 200 && p && p.list.heavy.includes(url)){ const twin = res.clone(); e.waitUntil(sameBytes(twin, versionOf(url)).then(ok => ok && keep(url, twin)).catch(() => {})); }
  return res;
}
async function media(e, u){
  try {
    const res = await fetch(e.request);
    if (res.status === 200){ const twin = res.clone(); e.waitUntil(keep(u.pathname, twin).catch(() => {})); }
    return res;
  } catch (x){ const have = await caches.match(u.pathname, { cacheName: USED, ignoreVary: true }); if (have) return have; throw x; }
}
// public data that is the same for everybody: from the site, or from the pack when it can't be reached
async function data(e, url){
  const net = fetch(e.request), fine = net.then(r => { if (down(r.status)) throw new Error('down'); return r; }); fine.catch(() => {});
  const r = await Promise.race([fine.catch(() => null), after(SLOW)]);
  return r || (await saved(url)) || net;
}

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), p = u.pathname;
  if (r.method !== 'GET' || u.origin !== self.location.origin || r.headers.has('range')) return;
  if (p === '/api/rules/official') return e.respondWith(data(e, '/offline/rules.json')); // the one public answer a computer game needs
  if (/^\/(?:api|jellybrawl)\//.test(p) || p === '/sw.js' || p === DONE) return;
  if (r.mode === 'navigate') return e.respondWith(page(e, u));
  if (p.startsWith('/offline/') && p.endsWith('.json')) return e.respondWith(data(e, p));
  if (MEDIA.test(p)) return e.respondWith(media(e, u)); // before the next line: models have a ?v as well, for the browser's own cache
  if (u.searchParams.has('v')) return e.respondWith(versioned(e, u));
});
