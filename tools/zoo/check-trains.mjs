// The train journeys in a real browser: one place on each of four screens, ridden with real presses, there and back; the text box, the sheets and the
// buttons stay on the screen and the pictures keep up. It only warns: it was written where no browser could be opened. tools/check.mjs calls it.
import { testZoo } from './check-world.mjs';

export async function trainsCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = []; let zoo = null, c = null, here = 'start'; const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text || '').slice(0, 240)); return r.result.value; };
    const screen = (width, height) => c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: width < 900 });
    await screen(390, 844); await c.send('Page.navigate', { url: zoo.base + '/zoo#play' });
    here = 'opening'; let ready = false; for (let i = 0; i < 150 && !ready; i++){ await sleep(100); try { ready = await ev('!!(window.ZooGame && ZooGame.state() && window.ZooTrains)'); } catch (e) {} } if (!ready) throw new Error('the zoo did not open');
    await ev(`(async () => { for (let i = 0; i < 80; i++){ if (ZooScenes.active()) ZooScenes.skip(); await new Promise(r => setTimeout(r, 50)); } ZooGame.close(); })()`);
    if (!await ev(`(() => { const b = document.querySelector('#trainsOpen'); return !!b && !b.hidden && !!b.closest('#side'); })()`)) bad.push('the train button is not among the things to do');
    for (const [to, w, h] of [['algiers', 390, 844], ['timimoun', 320, 568], ['tassili', 844, 390], ['kabylia', 1280, 800]]){
      here = to + ' at ' + w + ' by ' + h; await screen(w, h); await sleep(200);
      const r = await ev(`(async () => {
        const frame = () => new Promise(requestAnimationFrame), out = { steps: [], off: [] }, slow = [], $ = q => document.querySelector('#trains ' + q); if (ZooScenes.active()) ZooScenes.skip(); ZooGame.close(); ZooTrains.open(); await frame(); if (!ZooTrains.active()) return { no: 'the train does not open' };
        const fits = (what, e) => { if (!e || e.closest('[hidden]')) return; const b = e.getBoundingClientRect(); if ((b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1 || e.scrollWidth - e.clientWidth > 1) && !out.off.includes(what)) out.off.push(what); };
        fits('the map', $('.panel')); $('[data-to="${to}"]').click(); await frame(); fits('who comes', $('.panel')); $('[data-go]').click(); for (let i = 0; i < 200 && !(ZooTrains.run() && ZooTrains.run().step === 'ride'); i++) await frame();
        const cv = $('canvas'), fire = (t, a) => cv.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', clientX: a[0], clientY: a[1] })); let down = false, at = [0, 0], was = performance.now(), n = 0; const end = was + 100000;
        while (performance.now() < end){ const q = ZooTrains.run(); if (!q) return Object.assign(out, { no: 'it closed by itself' }); if (out.steps[out.steps.length - 1] !== q.step){ out.steps.push(q.step); n = 0; } if (q.step === 'end') break; n++;
          const box = $('#trTalk'), moving = q.step === 'ride' || q.step === 'home'; if (!box.hidden){ if (n % 12 === 0){ fits('what is said', box); const b = box.querySelector('.chips button'); if (b) b.click(); else box.click(); } } else { const a = ZooTrains.aid(); if (a){ at = a; fire(down ? 'pointermove' : 'pointerdown', a); down = true; if (!a[2]){ fire('pointerup', a); down = false; } } else if (down){ fire('pointerup', at); down = false; } if (moving && q.part.peek().talked && !q.part.peek().arrived && n > 60) q.part.skip(); const g = $('#trGo button'); if (g && n > 40 && (moving && q.part.peek().arrived || q.step === 'place' && q.trip.done)){ fits('the button below', g); g.click(); } }
          await frame(); const now = performance.now(); if (q.step === 'place' || q.step === 'ride') slow.push(now - was); was = now; }
        slow.sort((a, b) => a - b); out.slow = slow[Math.floor(slow.length * 0.9)] || 0; await frame(); fits('home again', $('.panel')); out.said = $('.panel').textContent.slice(0, 60); ZooTrains.close(); await frame(); out.shut = !ZooTrains.active(); return out; })()`);
      if (r.no) bad.push(here + ': ' + r.no); else if (r.steps.join() !== 'ride,place,play,place,home,end' || r.off.length || !r.shut || !/Home again/.test(r.said)) bad.push(here + ': ' + JSON.stringify(r)); else if (r.slow > 40) bad.push(here + ': the ride is slow, ' + Math.round(r.slow) + ' ms a frame');
    }
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo trains', bad.slice(0, 12)); if (!bad.length) log('ok   zoo trains: four journeys by hand on four screens, there and back'); return bad;
}
