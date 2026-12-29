// The livelier zoo in a real browser (zoo/world-play.js, zoo/living-play.js): in every place each corner gets a real tap, the animals get half a
// minute to themselves, and nothing may throw. Prints the time between frames. It only warns, because it was written where no browser
// could be opened. tools/check.mjs calls it.
import { testZoo } from './check-world.mjs';
const PLACES = ['yard', 'beach', 'forest', 'meadow', 'greenhouse', 'nursery'];

export async function zooAliveCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = [], times = []; let zoo = null, c = null, here = 'start', taps = 0; const nap = ms => new Promise(r => setTimeout(r, ms));
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }); await c.send('Page.navigate', { url: zoo.base + '/zoo#play' });
    let open = false; for (let i = 0; i < 130 && !open; i++){ await nap(150); open = await ev('!!(window.ZooGame && ZooGame.state() && window.ZooPlay && ZooGame.cam().s > 1)').catch(() => false); } if (!open) throw new Error('the zoo did not open');
    for (const p of PLACES){
      here = p; await ev(`ZooGame.close(); ZooGame.go('${p}')`); await nap(700); for (let i = 0; i < 20 && await ev('ZooScenes.active()'); i++){ await ev('ZooScenes.skip()'); await nap(200); } await ev('ZooGame.close()'); const n = await ev(`ZooPlay.corners('${p}').length`); if (n < 2) bad.push(p + ': only ' + n + ' corners');
      for (let i = 0; i < Math.min(n, 5); i++){ // she stands beside it, then a finger on it
        const q = await ev(`(async () => { const q = ZooPlay.corners('${p}')[${i}]; ZooGame.close(); ZooGame.me.path = []; ZooGame.me.x = q.px; ZooGame.me.y = q.py + 26; await new Promise(r => setTimeout(r, 250)); const c = ZooGame.cam(), k = document.getElementById('world').width / innerWidth; return { k: q.k, x: (q.px - c.x) * c.s / k, y: (q.py - 4 - c.y) * c.s / k }; })()`);
        if (q.x < 4 || q.x > 386 || q.y < 80 || q.y > 760) continue; for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x: q.x, y: q.y, button: 'left', clickCount: 1 }); taps++; await nap(500);
      }
      await ev('ZooGame.close()'); const r = await ev(`new Promise(done => { const l = []; let was = 0; const f = t => { if (was) l.push(t - was); was = t; if (l.length < 240) return requestAnimationFrame(f); l.sort((a, b) => a - b); done([l[120], l[227]]); }; requestAnimationFrame(f); })`); times.push(`${p} ${r[0].toFixed(0)}/${r[1].toFixed(0)}`);
    }
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo life', bad.slice(0, 12)); if (!bad.length) log(`ok   zoo life: ${PLACES.length} places, ${taps} corners touched`); if (times.length) log('     ms between frames, middle/slow: ' + times.join(', ')); return bad;
}
