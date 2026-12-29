// How quick the zoo is in a real browser, signed in as a test admin with a zoo of the test's own (testZoo in check-world.mjs), on a phone's screen with
// the processor slowed four times: opening it twice (the second time nothing large may be sent again), walking into each place and back, frames while
// all the animals are about, opening the pages full of pictures, and whether a picture made in a hurry is the same as one made afresh. It prints its
// numbers and only warns: it was written where no browser could be opened. tools/check.mjs calls it.
import { testZoo } from './check-world.mjs';
const PLACES = ['yard', 'house', 'beach', 'forest', 'nursery', 'greenhouse', 'meadow'];

export async function speedCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = [], sleep = ms => new Promise(r => setTimeout(r, ms)); let zoo = null, c = null, here = 'start', sent = 0;
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); if (m.method === 'Network.loadingFinished') sent += m.params.encodedDataLength; });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text || '').slice(0, 240)); return r.result.value; };
    await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const opens = []; for (const n of [1, 2]){ here = 'opening ' + n; sent = 0; const t0 = Date.now(); await c.send('Page.navigate', { url: zoo.base + '/zoo?' + n + '#play' }); let ready = false; for (let i = 0; i < 300 && !ready; i++){ await sleep(50); try { ready = await ev(`!!(location.search === '?${n}' && window.ZooGame && ZooGame.state() && ZooGame.cam().s > 1)`); } catch (e) {} } if (!ready) throw new Error('the zoo did not open'); opens.push([Date.now() - t0, Math.round(sent / 1024)]); await sleep(700); }
    if (opens[1][1] > 200) bad.push(`the second opening was sent ${opens[1][1]} KB again`);
    for (let i = 0; i < 40; i++){ if (await ev('ZooScenes.active()')) await ev('ZooScenes.skip()'); await sleep(50); }
    const row = []; for (const round of [1, 2]) for (const p of PLACES){
      here = p + ', time ' + round; const r = await ev(`(async () => { ZooGame.close(); ZooGame.state().animals.forEach(a => { a.where = '${p}'; }); const t = performance.now(); ZooGame.go('${p}'); await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); const first = performance.now() - t, l = []; let was = performance.now(); await new Promise(done => { const f = q => { l.push(q - was); was = q; l.length < 150 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); }); l.sort((a, b) => a - b); return { first, mid: l[75], late: l[142], worst: l[149] }; })()`);
      row.push(`${p} ${r.first.toFixed(0)} | ${r.mid.toFixed(0)}/${r.late.toFixed(0)}/${r.worst.toFixed(0)}`); if (r.late > 60) bad.push(`${here}: one frame in twenty takes ${Math.round(r.late)} ms`); if (round === 2 && r.first > 700) bad.push(`${here}: going back took ${Math.round(r.first)} ms`);
    }
    here = 'pages full of pictures'; const pages = []; for (const p of ['animals', 'kinds', 'shop']) pages.push(p + ' ' + Math.round(await ev(`(async () => { ZooHD.forget(); const t = performance.now(); ZooGame.open('${p}'); await new Promise(requestAnimationFrame); const ms = performance.now() - t; await new Promise(r => setTimeout(r, 2500)); const left = [...document.querySelectorAll('#panel canvas.hdpic')].filter(c => !c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(v => v)).length; if (left) throw new Error(left + ' pictures stayed empty'); ZooGame.close(); return ms; })()`)));
    here = 'pictures made in a hurry'; const odd = await ev(`(() => { const out = [], dots = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.join(), M = Object.keys(ZooFeel.MOODS); for (const [i, sp] of ['otter', 'duck', 'elephant', 'frog', 'flamingo', 'fennec', 'turtle', 'narwhal'].entries()){ const g = ZooSim.speciesGenes(sp, 'check'), o = (m, b, s) => ({ grid: 76, mood: m, blink: b, pose: s ? 'side' : 'front', frame: s ? 3 : 0, plain: true }), l = [0, 1, 2, 3, 4, 5].map(k => o(M[(k * 7 + i) % M.length], k % 2 === 1, k > 2)); ZooHD.forget(); const quick = l.map(q => dots(ZooHD.canvas(g, i % 3, 0, q))); l.forEach((q, k) => { ZooHD.forget(); if (dots(ZooHD.canvas(g, i % 3, 0, q)) !== quick[k]) out.push(sp + ' ' + q.mood); }); } return out; })()`);
    if (odd.length) bad.push('not the same dots: ' + odd.slice(0, 6).join(', '));
    log(`     zoo speed (processor slowed four times): opens in ${opens.map(o => o[0] + ' ms, ' + o[1] + ' KB').join(', then ')}. Places, ms to walk in | frame, one in twenty, worst: ${row.join(', ')}. Pages: ${pages.join(', ')}`);
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo speed', bad.slice(0, 12)); if (!bad.length) log('ok   zoo speed: it opens without sending the game twice, places and pages open quickly, and frames keep coming'); return bad;
}
