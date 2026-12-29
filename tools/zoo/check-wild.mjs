// The mountain in a real browser: its first four parts, each on a screen of its own, done with real presses; what is said, the sheets and the
// buttons stay on the screen and the pictures keep up. It only warns: it was written where no browser could be opened. tools/check.mjs calls it.
import { createRequire } from 'node:module';
import { testZoo } from './check-world.mjs';

export async function wildCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = []; let zoo = null, c = null, here = 'start'; const sleep = ms => new Promise(r => setTimeout(r, ms)), CH = createRequire(import.meta.url)('../../zoo/wild.js').CH;
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text || '').slice(0, 240)); return r.result.value; };
    const screen = (width, height) => c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: width < 900 });
    await screen(390, 844); await c.send('Page.navigate', { url: zoo.base + '/zoo#play' });
    here = 'opening'; let ready = false; for (let i = 0; i < 150 && !ready; i++){ await sleep(100); try { ready = await ev('!!(window.ZooGame && ZooGame.state() && window.ZooWild)'); } catch (e) {} } if (!ready) throw new Error('the zoo did not open');
    await ev(`(async () => { for (let i = 0; i < 80; i++){ if (ZooScenes.active()) ZooScenes.skip(); await new Promise(r => setTimeout(r, 50)); } ZooGame.close(); })()`);
    if (!await ev(`(() => { const b = document.querySelector('#wildOpen'); return !!b && !b.hidden && !!b.closest('#side'); })()`)) bad.push('the way up the mountain is not among the things to do');
    for (const [n, w, h] of [[0, 390, 844], [1, 320, 568], [2, 844, 390], [3, 1280, 800]]){
      here = CH[n].id + ' at ' + w + ' by ' + h; await screen(w, h); await sleep(200);
      const r = await ev(`(async () => {
        const frame = () => new Promise(requestAnimationFrame), out = { off: [] }, slow = [], $ = q => document.querySelector('#wild ' + q), n0 = ZooGame.state().wild.n; if (ZooScenes.active()) ZooScenes.skip(); ZooGame.close(); ZooWild.open(); await frame(); if (!ZooWild.active()) return { no: 'the mountain does not open' };
        const fits = (what, e) => { if (!e || e.closest('[hidden]')) return; const b = e.getBoundingClientRect(); if ((b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1 || e.scrollWidth - e.clientWidth > 1) && !out.off.includes(what)) out.off.push(what); };
        const cv = $('canvas'), fire = (t, a) => cv.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', clientX: a[0], clientY: a[1] })); let down = false, at = [0, 0], was = performance.now(), n = 0; const end = was + 100000;
        while (performance.now() < end){ if (ZooScenes.active()){ ZooScenes.skip(); await frame(); continue; } const q = ZooWild.run(); if (!q) return Object.assign(out, { no: 'it closed by itself' }); n++; const sheet = $('.mini-sheet'), box = $('.wd-talk');
          if (!sheet.hidden){ fits('the sheet', $('.panel')); if (/You wrote it down/.test(sheet.textContent)){ out.done = true; break; } const lines = [...sheet.querySelectorAll('[data-i]')]; if (lines.length){ lines.slice(0, 4).forEach(b => b.getAttribute('aria-pressed') === 'true' || b.click()); sheet.querySelector('[data-go]').click(); } }
          else if (!box.hidden){ if (n % 12 === 0){ fits('what is said', box); const b = box.querySelector('.chips button'); if (b){ fits('an answer', b); b.click(); } else box.click(); } }
          else { const a = ZooWild.aid(); if (a){ at = a; fire(down ? 'pointermove' : 'pointerdown', a); down = true; if (!a[2]){ fire('pointerup', a); down = false; } } else if (down){ fire('pointerup', at); down = false; } if (n % 40 === 0) document.querySelectorAll('#wild .wd-go button').forEach(b => fits('a button', b)); }
          await frame(); const now = performance.now(); slow.push(now - was); was = now; }
        slow.sort((a, b) => a - b); out.slow = slow[Math.floor(slow.length * 0.9)] || 0; out.n = ZooGame.state().wild.n - n0; ZooWild.close(); await frame(); out.shut = !ZooWild.active(); return out; })()`);
      if (r.no) bad.push(here + ': ' + r.no); else if (!r.done || r.n !== 1 || r.off.length || !r.shut) bad.push(here + ': ' + JSON.stringify(r)); else if (r.slow > 40) bad.push(here + ': it is slow, ' + Math.round(r.slow) + ' ms a frame');
    }
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo mountain', bad.slice(0, 12)); if (!bad.length) log('ok   zoo mountain: the first four parts by hand on four screens'); return bad;
}
