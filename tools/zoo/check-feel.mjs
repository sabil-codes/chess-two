// The zoo's feelings in a real browser: every feeling draws a face of its own on several kinds, an animal's page says what it feels and why, the page
// with all its faces opens and fits, every face can be tapped, and the yard keeps its pace while the feelings change. It only warns: it was written
// where no browser could be opened. tools/check.mjs calls it.
import { testZoo } from './check-world.mjs';

export async function feelCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = []; let zoo = null, c = null, here = 'start'; const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text || '').slice(0, 240)); return r.result.value; };
    const screen = (width, height) => c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: width < 900 });
    await screen(390, 844); await c.send('Page.navigate', { url: zoo.base + '/zoo#play' });
    here = 'opening'; let ready = false; for (let i = 0; i < 150 && !ready; i++){ await sleep(100); try { ready = await ev('!!(window.ZooGame && ZooGame.state() && window.ZooFeel && ZooFeel.of)'); } catch (e) {} } if (!ready) throw new Error('the zoo did not open');
    here = 'faces'; const same = await ev(`(() => { const out = []; for (const sp of ['otter', 'duck', 'elephant', 'frog', 'flamingo']){ const seen = {}, g = ZooSim.speciesGenes(sp, 'check'); for (const m of Object.keys(ZooFeel.MOODS)){ const p = ZooHD.canvas(g, 2, 0, { grid: 64, mood: m }), d = p.getContext('2d').getImageData(0, 0, p.width, p.height).data; let h = 7; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) | 0; if (seen[h]) out.push(sp + ': ' + m + ' = ' + seen[h]); seen[h] = m; } } return out; })()`);
    if (same.length) bad.push('faces that are the same: ' + same.slice(0, 6).join(', '));
    for (const [w, h] of [[390, 844], [320, 568], [844, 390], [1280, 800]]){
      here = 'page at ' + w + ' by ' + h; await screen(w, h); await sleep(200); const id = await ev('(ZooGame.state().animals.find(a => a.alive) || {}).id');
      await ev(`ZooGame.pet(${id})`); await sleep(150); if (!await ev(`/Feeling .+: .+/.test((document.querySelector('.feel') || {}).textContent || '')`)){ bad.push(here + ': its page does not say what it feels'); continue; }
      const r = await ev(`(async () => { ZooFeel.faces(ZooGame.state().animals.find(a => a.id === ${id})); for (let i = 0; i < 40; i++) await new Promise(requestAnimationFrame); const p = document.querySelector('#panel'), b = [...p.querySelectorAll('.feel-grid button')]; for (const x of b) x.click(); return { n: b.length, pics: p.querySelectorAll('.feel-grid canvas').length, wide: p.scrollWidth - p.clientWidth, cut: b.filter(x => x.scrollWidth > x.clientWidth + 1).length, on: p.querySelectorAll('[aria-pressed="true"]').length }; })()`);
      if (r.n < 45 || r.pics !== r.n || r.on !== 1) bad.push(here + ': ' + JSON.stringify(r)); if (r.wide > 1 || r.cut) bad.push(here + ': something does not fit: ' + JSON.stringify(r)); await ev('ZooGame.close()');
    }
    here = 'yard'; await screen(390, 844); const slow = await ev(`(async () => { ZooGame.close(); const S = ZooGame.state(), k = Object.keys(ZooFeel.MOODS), l = []; let was = performance.now(), n = 0; await new Promise(done => { const f = t => { l.push(t - was); was = t; if (n++ % 12 === 0) S.animals.forEach((a, i) => ZooFeel.set(a, k[(n / 12 * 5 + i * 7 | 0) % k.length], 2, 'the check says so', 99)); if (n < 240) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }); l.sort((a, b) => a - b); return l[Math.floor(l.length * 0.95)]; })()`);
    if (slow > 40) bad.push('the yard is slow while feelings change: ' + Math.round(slow) + ' ms a frame');
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo feelings', bad.slice(0, 12)); if (!bad.length) log('ok   zoo feelings: every feeling has its own face, each animal says what it feels, and the page of faces fits on four screens'); return bad;
}
