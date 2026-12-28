// The listening room in a real browser, signed in as a test admin with a zoo of the test's own (testZoo in check-world.mjs). At four sizes: the
// waiting list, a letter, the five tabs of a visit, the debrief of a whole visit played by ZooMindUI.aid(), the same patient some weeks later, the shelf and the night desk, each
// looked at for buttons that are off the screen, covered or too small. It only warns: it was written where no browser could be opened.
// tools/check.mjs calls it; CHECK_SHOTS=folder keeps pictures, CHECK_SAY=1 says where it is.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { testZoo } from './check-world.mjs';

const SIZES = [[390, 844, 3], [320, 568, 2], [844, 390, 3], [1280, 800, 1]];

export async function mindCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = [], took = []; let zoo = null, c = null, here = 'start'; const shots = process.env.CHECK_SHOTS || '', sleep = ms => new Promise(r => setTimeout(r, ms)), at = t => { here = t; if (process.env.CHECK_SAY) log(t); };
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 240)); return r.result.value; };
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms){ try { if (await ev(x)) return true; } catch (e) {} await sleep(60); } return false; };
    const look = async n => {
      await sleep(250); const f = await ev(`(() => { const out = [], el = document.getElementById('mind'); if (!el || el.hidden) return 'not there'; if (document.documentElement.scrollWidth > innerWidth + 1) out.push('wider than the screen'); for (const b of el.querySelectorAll('button')){ if (!b.getClientRects().length) continue; b.scrollIntoView({ block: 'center', inline: 'center' }); const r = b.getBoundingClientRect(), n = (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 24); if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1){ if (r.height < innerHeight * .6) out.push('"' + n + '" is off the screen'); continue; } const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (t && !b.contains(t) && !t.contains(b)) out.push('"' + n + '" is covered'); if (r.height < 40) out.push('"' + n + '" is only ' + Math.round(r.height) + ' high'); } for (const p of el.querySelectorAll('.mind-page, .mind-body')) p.scrollTop = 0; return out.slice(0, 4).join(', '); })()`);
      if (f) bad.push(here + ', ' + n + ': ' + f); if (shots){ mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, 'zoo-mind-' + here.replace(/\W+/g, '-') + '-' + n + '.png'), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); }
    };
    for (const [W, H, dpr] of SIZES){
      at(`${W} x ${H}`); const t0 = Date.now(); await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 }); await c.send('Page.navigate', { url: zoo.base + '/zoo?mind=' + W + Date.now() + '#play' });
      if (!await until('!!(window.ZooGame && ZooGame.state() && window.ZooMindUI)', 20000)){ bad.push(here + ': the zoo did not open'); continue; } await sleep(700); for (let i = 0; i < 40 && await ev('ZooScenes.active()'); i++){ await ev('ZooScenes.skip()'); await sleep(200); }
      await ev(`ZooGame.close(); ZooSettings.set('calm', ${W === 844 ? 1 : 0}); ZooMindUI.open()`); if (!await until('ZooMindUI.active()', 4000)){ bad.push(here + ': the room does not open'); continue; } await look('list');
      await ev(`document.querySelector('#mind .mind-row').click()`); await look('letter'); await ev(`ZooMindUI.visit('fenwick')`); if (!await until(`ZooMindUI.page() === 'room'`, 6000)){ bad.push(here + ': nobody comes in'); continue; }
      await look('ask'); await ev(`document.querySelector('#mind .mind-q').click()`); await look('answer'); await ev(`ZooMindUI.tab('look')`); await look('look'); await ev(`ZooMindUI.tab('test')`); await look('tests'); await ev(`ZooMindUI.tab('notes')`); await look('notes');
      for (let i = 0; i < 170 && await ev(`(() => { const m = ZooMindUI.aid(); if (!m || m[0] === 'dx') return false; return ZooMindUI.go(m); })()`); i++); await ev(`ZooMindUI.tab('board'); ZooMindUI.cond('gad')`); await look('board');
      await ev(`ZooMindUI.go(ZooMindUI.aid()); ZooMindUI.after()`); await look('steps'); for (let i = 0; i < 14 && await ev(`ZooMindUI.page() === 'last'`); i++) await ev('ZooMindUI.go(ZooMindUI.aid()); ZooMindUI.after()');
      if (!await until(`/hearts|patient/.test((document.querySelector('#mind .mind-paid') || {}).textContent || '')`, 9000)) bad.push(here + ': the visit was not graded'); await look('debrief');
      await ev(`ZooMindUI.again('fenwick')`); if (await until(`ZooMindUI.page() === 'back'`, 6000)){ await look('weeks later'); for (let i = 0; i < 20 && await ev(`(() => { const p = ZooMindUI.page(); if (p !== 'back' && p !== 'last') return false; const was = p === 'back'; ZooMindUI.go(ZooMindUI.aid()); if (!was || ZooMindUI.run().phase !== 'talk') ZooMindUI.after(); return true; })()`); i++); if (!await until(`ZooMindUI.page() === 'end'`, 9000)) bad.push(here + ': the second visit was not graded'); } else bad.push(here + ': nobody comes back');
      await ev('ZooMindUI.shelf()'); await look('shelf'); await ev(`ZooMindUI.entry('bp2')`); await look('entry'); await ev('ZooMindUI.night()'); await look('night');
      await ev('ZooMindUI.close()'); if (!await until('!ZooMindUI.active()', 2000)) bad.push(here + ': it does not close'); took.push(W + ': ' + Math.round((Date.now() - t0) / 1000) + ' s');
    }
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo listening room', bad.slice(0, 16)); if (!bad.length) log('ok   zoo listening room: the list, a whole visit, the talk afterwards, the next appointment, the shelf and the night desk at four sizes'); if (took.length) log('     ' + took.join(', ')); return bad;
}
