// The private zoo's world in a real browser: every place at four sizes, signed in as a test admin with a well-played zoo of the
// test's own. No page errors, nothing off the screen, whole pixels, a wish at the well by a real tap, and the frame times.
// It only warns, because it was written where no browser could be opened. tools/check.mjs calls it.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), SIZES = [[390, 844, 3], [320, 568, 2], [844, 390, 3], [1280, 800, 1]], PLACES = ['yard', 'beach', 'forest', 'meadow', 'greenhouse', 'nursery', 'house'];

// a site of the test's own with one admin and a saved zoo; its clock starts when the zoo was saved, so nobody has gone hungry
export async function testZoo(){
  const req = createRequire(import.meta.url), old = JSON.parse(readFileSync(join(ROOT, 'test/fixtures/zoo-old-saves.json'), 'utf8')), { at, state } = old['4.22 treasures found'], t0 = Date.now(), H = 3600e3;
  const app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false, now: () => at + 26 * H + Date.now() - t0 }), srv = app.app.listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
  const base = 'http://127.0.0.1:' + srv.address().port, r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), { id } = await r.json(), cookie = r.headers.get('set-cookie').split(';')[0];
  app.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = 1 WHERE id = ?').run('checker', id); app.db.prepare('INSERT INTO zoo_saves (user_id, state, updated_at) VALUES (?, ?, ?)').run(id, JSON.stringify(state), at);
  return { base, cookie, save: () => JSON.parse(app.db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(id).state), stop: () => { srv.close(); srv.closeAllConnections(); } };
}

export async function zooWorldCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = [], times = []; let zoo = null, c = null, here = 'start';
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms){ try { if (await ev(x)) return true; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } return false; };
    for (const [W, H, dpr] of SIZES){
      here = `opening at ${W} x ${H}`; await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 }); await c.send('Page.navigate', { url: zoo.base + '/zoo?' + W + '#play' });
      if (!await until('!!(window.ZooGame && ZooGame.state() && window.ZooWorldLife && ZooGame.cam().s > 1)', 20000)){ bad.push(here + ': the zoo did not open'); continue; }
      const row = [];
      for (const p of PLACES){
        here = `${p} at ${W} x ${H}`; await ev(`ZooGame.close(); ZooGame.go('${p}')`); await new Promise(r => setTimeout(r, 900));
        const r = await ev(`new Promise(done => { const l = []; let was = 0; const f = t => { if (was) l.push(t - was); was = t; if (l.length < 60) return requestAnimationFrame(f); l.sort((a, b) => a - b); const w = document.getElementById('world'), s = ZooGame.cam().s, off = [...document.querySelectorAll('button')].filter(b => { const q = b.getBoundingClientRect(); return b.offsetParent && q.width && (q.left < -1 || q.right > innerWidth + 1); }).length; done({ mid: l[30], late: l[56], view: ZooGame.view(), s, w: w.width, wide: document.documentElement.scrollWidth, off, blank: w.toDataURL().length < 20000 }); }; requestAnimationFrame(f); })`);
        if (r.view !== p) bad.push(here + ': did not get there'); if (r.s % 2) bad.push(here + ': broken pixels, scale ' + r.s); if (r.blank) bad.push(here + ': nothing drawn'); if (r.wide > W + 1 || r.off) bad.push(here + ': something is off the screen'); row.push(`${p} ${r.mid.toFixed(0)}/${r.late.toFixed(0)}`);
      }
      times.push(`${W}x${H} ` + row.join(', '));
      if (W !== 390) continue;
      here = 'the wishing well'; await ev(`ZooGame.go('yard'); ZooGame.me.x = 184; ZooGame.me.y = 262; ZooGame.me.path = []`); await new Promise(r => setTimeout(r, 700));
      const had = zoo.save().world.wish, [x, y] = await ev(`(() => { const c = ZooGame.cam(), k = devicePixelRatio; return [(152 - c.x) * c.s / k, (238 - c.y) * c.s / k]; })()`);
      for (let n = 0; n < 3 && zoo.save().world.wish === had; n++){ for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await new Promise(r => setTimeout(r, 2500)); await ev('ZooGame.view() === "yard" && ZooGame.close()'); } // an animal may stand in front of it
      if (zoo.save().world.wish === had) bad.push(here + ': three taps gave no wish');
    }
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo world', bad.slice(0, 12)); if (!bad.length) log(`ok   zoo world: ${PLACES.length} places at ${SIZES.length} sizes, and a wish at the well`); times.forEach(t => log('     ms between frames, middle/slow: ' + t)); return bad;
}
