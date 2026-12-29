// The zoo's Algerian side in a real browser: each new outdoor thing and piece of furniture leaves paint, no text is needed to draw it, each place
// opens without an error, and the new tunes can be worked out. It only warns: it was written where no browser could be opened. tools/check.mjs calls it.
import { testZoo } from './check-world.mjs';

export async function algeriaCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = []; let zoo = null, c = null, here = 'start'; const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text || '').slice(0, 240)); return r.result.value; };
    await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await c.send('Page.navigate', { url: zoo.base + '/zoo#play' });
    here = 'opening'; let ready = false; for (let i = 0; i < 150 && !ready; i++){ await sleep(100); try { ready = await ev('!!(window.ZooGame && ZooGame.state() && window.ZooAlg)'); } catch (e) {} } if (!ready) throw new Error('the zoo did not open');
    await ev(`(async () => { for (let i = 0; i < 80; i++){ if (ZooScenes.active()) ZooScenes.skip(); await new Promise(r => setTimeout(r, 50)); } ZooGame.close(); })()`);
    here = 'things'; const empty = await ev(`(() => { const out = [], paint = (id, c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; if (n < 40) out.push(id + ' leaves ' + n + ' dots'); };
      for (const d of ZooPlaces.OUTDOOR) paint(d.id, ZooThings.picture(d.id)); for (const d of ZooSim.DECOR.filter(d => d.set === 'dar')) paint(d.id, ZooBuildArt.thing(d.id, {}).cv); return out; })()`); bad.push(...empty);
    for (const at of ['yard', 'house', 'beach', 'forest', 'meadow']){ here = at; await ev(`(async () => { ZooGame.go('${at}'); for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame); })()`); }
    here = 'tunes'; bad.push(...await ev(`Object.keys(ZooMusic.PIECES).filter(n => /^alg-|^holiday-/.test(n)).filter(n => !(ZooMusic.plan(n).tune.length > 12)).map(n => n + ' has no tune')`));
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo Algeria', bad.slice(0, 12)); if (!bad.length) log('ok   zoo Algeria: every new thing leaves paint, five places open and the new tunes play'); return bad;
}
