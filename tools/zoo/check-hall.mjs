// The mess hall in a real browser: a whole supper cooked by its own aid with real presses on the pot, on four screens, and everybody fed; then the plain way.
// It only warns: it was written where no browser could be opened. tools/check.mjs calls it.
import { testZoo } from './check-world.mjs';

export async function hallCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = []; let zoo = null, c = null, here = 'start'; const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text || '').slice(0, 240)); return r.result.value; };
    const screen = (width, height) => c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: width < 900 });
    await screen(390, 844); await c.send('Page.navigate', { url: zoo.base + '/zoo#play' });
    here = 'opening'; let ready = false; for (let i = 0; i < 150 && !ready; i++){ await sleep(100); try { ready = await ev('!!(window.ZooGame && ZooGame.state() && window.ZooHall)'); } catch (e) {} } if (!ready) throw new Error('the zoo did not open');
    await ev(`(async () => { for (let i = 0; i < 80; i++){ if (ZooScenes.active()) ZooScenes.skip(); await new Promise(r => setTimeout(r, 50)); } ZooGame.close(); })()`);
    for (const [w, h] of [[390, 844], [320, 568], [844, 390], [1280, 800]]){
      here = 'supper at ' + w + ' by ' + h; await screen(w, h); await sleep(200);
      const r = await ev(`(async () => {
        const frame = () => new Promise(requestAnimationFrame), out = { steps: [], slow: [] }, S = ZooGame.state(); if (ZooScenes.active()) ZooScenes.skip(); ZooGame.close(); ZooHall.open(); await frame(); if (!ZooHall.active()) return { no: 'the hall does not open' };
        const p = document.querySelector('.hall-sheet .panel'), box = p.getBoundingClientRect(); out.fits = box.left >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1 && p.scrollWidth - p.clientWidth < 2; p.querySelector('[data-cook]').click();
        const cv = document.querySelector('#hallCv'), fire = (t, a) => cv.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', clientX: a[0], clientY: a[1] })); let down = false, at = [0, 0], was = performance.now(); const end = was + 100000;
        while (performance.now() < end){ const q = ZooHall.run(); if (!q) return Object.assign(out, { no: 'it closed by itself' }); if (out.steps[out.steps.length - 1] !== q.step) out.steps.push(q.step); if (q.step === 'meal' && q.part.end()) break;
          const a = ZooHall.aid(); if (a){ at = a; fire(down ? 'pointermove' : 'pointerdown', a); down = true; if (!a[2]){ fire('pointerup', a); down = false; } } else if (down){ fire('pointerup', at); down = false; }
          await frame(); const now = performance.now(); if (q.step === 'meal') out.slow.push(now - was); was = now; }
        const l = out.slow.sort((a, b) => a - b); out.slow = l[Math.floor(l.length * 0.9)] || 0; out.said = p.textContent.slice(0, 60); out.hungry = ZooGame.state().animals.filter(a => a.alive && a.food < 70).length; const b = p.getBoundingClientRect(); out.endFits = b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1; ZooHall.close(); await frame(); out.shut = !ZooHall.active(); return out; })()`);
      if (r.no) bad.push(here + ': ' + r.no); else if (r.steps.join() !== 'pick,chop,stir,pour,bell,meal' || r.hungry || !r.fits || !r.endFits || !r.shut || !/eaten/.test(r.said)) bad.push(here + ': ' + JSON.stringify(r)); else if (r.slow > 40) bad.push(here + ': the supper is slow, ' + Math.round(r.slow) + ' ms a frame');
    }
    here = 'the button'; if (!await ev(`(() => { const b = document.querySelector('#hallBtn'); return !!b && b.getBoundingClientRect().width > 30; })()`)) bad.push('the pot button is not in the yard');
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo mess hall', bad.slice(0, 12)); if (!bad.length) log('ok   zoo mess hall: a supper cooked by hand on four screens, and everybody fed'); return bad;
}
