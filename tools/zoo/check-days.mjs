// The zoo from day to day (zoo/days-ui.js, zoo/way.js) in a real browser, signed in as a test admin with a zoo of the test's own, at four sizes:
// the morning opens once and its present is opened; whoever has a mark is tapped in the world and talks, her answer is on the screen under a
// finger, and the box closes; the story page shows what is on its way; the bar at the top fills; the soft patch and the fire are drawn. It only
// warns: it was written where no browser could be opened. tools/check.mjs calls it; CHECK_SHOTS=folder keeps pictures.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { testZoo } from './check-world.mjs';

const SIZES = [[390, 844, 3], [320, 568, 2], [844, 390, 3], [1280, 800, 1]];

export async function daysCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = []; let zoo = null, c = null, here = 'start', talks = 0; const shots = process.env.CHECK_SHOTS || '', sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text || '').slice(0, 240)); return r.result.value; };
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms){ try { if (await ev(x)) return true; } catch (e) {} await sleep(60); } return false; };
    const shot = async n => { if (!shots) return; mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, 'zoo-days-' + n + '.png'), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
    const tapAt = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
    // a press where a finger would find it: on the screen and with nothing over it
    const press = async q => { const r = await ev(`(() => { const b = document.querySelector(${JSON.stringify(q)}); if (!b || !b.getClientRects().length) return null; const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); return t && (t === b || b.contains(t)) ? [x, y] : 'covered'; })()`); if (!Array.isArray(r)){ bad.push(`${here}: ${q} is ${r || 'missing'}`); return false; } await tapAt(...r); return true; };
    const skip = async () => { for (let k = 0; k < 40 && await ev('ZooScenes.active()'); k++){ await ev('ZooScenes.skip()'); await sleep(150); } };
    for (const [W, H, dpr] of SIZES){
      const at = `${W}x${H}`; here = at + ' opening'; await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 }); await c.send('Page.navigate', { url: zoo.base + '/zoo?days=' + W + Date.now() + '#play' });
      if (!await until('!!(window.ZooGame && ZooGame.state() && window.ZooDays && window.ZooWay)', 20000)){ bad.push(here + ': the zoo did not open'); continue; } await sleep(900); await skip(); if (!await ev('ZooSim.days.open(ZooGame.state())')){ bad.push(here + ': the test zoo is too new for this'); continue; }
      here = at + ' morning'; if (await ev('!!document.querySelector(".dy-present")')){ await shot(W + '-morning'); await press('.dy-present'); if (!await until('!document.querySelector(".dy-present") && !!document.querySelector(".dy-one canvas")', 5000)) bad.push(here + ': the present did not open'); await shot(W + '-present'); } await ev('ZooGame.close()'); await skip();
      here = at + ' talk'; const id = await ev(`(() => { const S = ZooGame.state(), k = Object.keys(ZooSim.days.marks(S, Date.now())).map(Number).find(i => !ZooDays.active()); if (!k) return 0; const a = S.animals.find(x => x.id === k); if (a.where !== ZooGame.view()) ZooGame.go(a.where); return k; })()`); await sleep(500);
      if (!id) bad.push(here + ': nobody has anything to say'); else { await ev(`ZooDays.talk(${id})`); if (!await until('ZooDays.active() && !!document.querySelector(".dy-say").textContent', 3000)) bad.push(here + ': the box did not open'); await sleep(300); await shot(W + '-say');
        for (let k = 0; k < 14 && !await ev('!!document.querySelector(".dy-asks button")'); k++){ await tapAt(W / 2, H * 0.3); await sleep(160); } await shot(W + '-ask'); const n = await ev('document.querySelectorAll(".dy-asks button").length'); if (!n) bad.push(here + ': no answers came');
        for (let k = 1; k <= n; k++){ const ok = await ev(`(() => { const r = document.querySelector('.dy-asks button:nth-child(${k})').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && r.height >= 40; })()`); if (!ok) bad.push(`${here}: answer ${k} is not wholly on the screen, or too small for a finger`); }
        if (n && await press('.dy-asks button')){ talks++; await sleep(700); } await ev('ZooDays.close()'); if (await ev('ZooDays.active() || !document.querySelector("#days").hidden')) bad.push(here + ': the box did not close'); await ev('ZooGame.close(); window.ZooMini && ZooMini.active() && ZooMini.close()'); await skip(); }
      here = at + ' story'; await ev(`ZooGame.open('story')`); await sleep(300); if (!await ev('document.querySelectorAll(".dy-way .way-bar i, .dy-leads .way-bar i").length')) bad.push(here + ': nothing says where things are going'); if (await ev('document.documentElement.scrollWidth > innerWidth + 1')) bad.push(here + ': wider than the screen'); await shot(W + '-story'); await ev('ZooGame.close()');
      here = at + ' yard'; await ev(`(() => { if (ZooGame.view() !== 'yard') ZooGame.go('yard'); const p = ZooDays.spot('patch'); ZooGame.me.x = p.x + 14; ZooGame.me.y = p.y + 14; })()`); await sleep(600); await shot(W + '-yard');
      for (const p of ['shop', 'shelf', 'kitchen']){ here = at + ' ' + p; await ev(`ZooGame.open('${p}')`); await sleep(300); const w = await ev(`(() => { const e = document.querySelector('#panel'), r = [...e.querySelectorAll('.btn, .row')].filter(b => b.getClientRects().length && (b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > innerWidth + 1)); return e.scrollWidth > e.clientWidth + 1 ? 'the page is too wide' : r.length ? 'cut off: ' + r.slice(0, 3).map(b => b.textContent.trim().slice(0, 30)).join(', ') : ''; })()`); if (w) bad.push(here + ': ' + w); await shot(W + '-' + p); await ev('ZooGame.close()'); } // the exchange, the neighbours' shelf and the common pantry (zoo/share-ui.js)
      here = at + ' fire'; await ev('ZooDays.fire()'); await sleep(1500); if (!await until('!!document.querySelector("#fire .fire-say").textContent', 4000)) bad.push(here + ': nobody sings'); await shot(W + '-fire'); await press('.fire-x'); await sleep(500); await ev('ZooDays.close()'); if (await ev('!!document.querySelector("#fire")')) bad.push(here + ': it does not go out');
    }
    if (!bad.length) log(`ok   zoo day by day: ${talks} talks, the morning, the story page and the fire at four sizes`);
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo day by day', bad.slice(0, 16)); return bad;
}
