// The zoo's calm screens in a real browser, signed in as a test admin with a zoo of the test's own (testZoo in check-world.mjs), at four sizes:
// an animal's sheet shows one picture, one line and one button; Care, Games, Talk and About lie on the screen without scrolling, under a
// finger, and each opens its part; the yard shows few buttons, and the drawer opens and holds the rest. It counts what is there to press at
// first sight. It only warns: it was written where no browser could be opened. tools/check.mjs calls it; CHECK_SHOTS=folder keeps pictures.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { testZoo } from './check-world.mjs';

const SIZES = [[390, 844, 3], [320, 568, 2], [844, 390, 3], [1280, 800, 1]], MOST = { sheet: 9, yard: 11 }; // buttons at first sight, the doctor's link or a story card included

export async function calmCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = []; let zoo = null, c = null, here = 'start'; const shots = process.env.CHECK_SHOTS || '', sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text || '').slice(0, 240)); return r.result.value; };
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms){ try { if (await ev(x)) return true; } catch (e) {} await sleep(60); } return false; };
    const shot = async n => { if (!shots) return; mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, 'zoo-calm-' + n + '.png'), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
    // what a finger could press there now, without scrolling
    const count = q => ev(`[...document.querySelectorAll(${JSON.stringify(q)})].filter(b => { const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (!r.width || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false; const t = document.elementFromPoint(x, y); return t && (b.contains(t) || t.contains(b)); }).length`);
    // a press where a finger would find it, without scrolling first when it has to be there at once
    const press = async (q, scroll) => { const r = await ev(`(() => { const b = document.querySelector(${JSON.stringify(q)}); if (!b || !b.getClientRects().length) return 'missing'; if (${!!scroll}) b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!t) return 'off the screen'; const under = b.contains(t); b.click(); return under ? (Math.min(r.width, r.height) < 40 ? 'only ' + Math.round(r.width) + ' by ' + Math.round(r.height) : '') : 'under ' + (t.id || t.className || t.tagName); })()`); if (r) bad.push(`${here}: ${q} is ${r}`); await sleep(160); return r !== 'missing'; };
    const fits = async n => { const f = await ev(`(() => { const out = document.documentElement.scrollWidth > innerWidth + 1 ? ['wider than the screen'] : []; for (const b of document.querySelectorAll('#panel button, #panel p, #panel h2, #side button')){ const r = b.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1)) out.push((b.id || b.textContent.trim()).slice(0, 24) + ' off the side'); else if (r.width && b.tagName === 'BUTTON' && b.scrollWidth > b.clientWidth + 2) out.push(b.textContent.trim().slice(0, 24) + ' cut off'); } return out.slice(0, 4).join(', '); })()`); if (f) bad.push(`${here}, ${n}: ${f}`); await shot(n + '-' + here.split(' ')[0]); };
    const seen = v => ev(`(() => { const s = [...document.querySelectorAll('#panel [data-view]')].filter(e => e.getClientRects().length).map(e => e.dataset.view); return s.join() === '${v}'; })()`), numbers = [];

    for (const [W, H, dpr] of SIZES){
      here = `${W}x${H} opening`; await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 }); await c.send('Page.navigate', { url: zoo.base + '/zoo?calm=' + W + Date.now() + '#play' });
      if (!await until('!!(window.ZooGame && ZooGame.state() && window.ZooCard && window.ZooSide)', 20000)){ bad.push(here + ': the zoo did not open'); continue; } await sleep(900); for (let k = 0; k < 30 && await ev('ZooScenes.active()'); k++){ await ev('ZooScenes.skip()'); await sleep(200); } await ev('ZooGame.close(); ZooGame.go("yard")'); await sleep(500);
      here = `${W}x${H} yard`; const yard = await count('body > button, #hud button, #hud .home-only, #dock button'); await fits('yard'); if (yard > MOST.yard) bad.push(`${here}: ${yard} buttons at first sight`);
      if (await press('#sideBtn')){ if (!await ev('ZooSide.isOpen()')) bad.push(here + ': the drawer did not open'); await fits('drawer'); for (const id of ['miniOpen', 'photoOpen', 'thOpen', 'docOpen']) if (!await count('#side #' + id)) bad.push(`${here}: ${id} cannot be reached in the drawer`); await press('#sideBtn'); if (await ev('ZooSide.isOpen()')) bad.push(here + ': the drawer did not close'); }
      here = `${W}x${H} sheet`; const id = await ev(`(ZooGame.state().animals.find(a => a.name && a.stage === 2 && ZooSim.kindName(a) && a.genes.sp !== 'monkey') || ZooGame.state().animals[0]).id`); await ev(`ZooGame.pet(${id})`); await sleep(500); const sheet = await count('#panel button'); await fits('sheet'); if (sheet > MOST.sheet) bad.push(`${here}: ${sheet} buttons at first sight`); numbers.push(`${W}: ${yard} and ${sheet}`);
      if (!await seen('now')) bad.push(here + ': more than the first look is open'); if (!await count('#panel .pc-do button')) bad.push(here + ': its one button is not on the screen');
      for (const t of ['care', 'about']){ if (await count(`[data-tab="${t}"]`) !== 1) bad.push(`${here}: ${t} is not on the screen`); await press(`[data-tab="${t}"]`); if (!await seen(t)) bad.push(`${here}: ${t} did not open`); await fits(t); if (t === 'care'){ await press('#feed', true); if (!await seen('food')) bad.push(here + ': Feed does not lead to the food'); await fits('food'); } await press('#petBack'); if (!await seen('now')) bad.push(here + ': Back does not go back'); }
      await press('[data-tab="talk"]'); if (!await until(`!!document.querySelector('#panel .talk-mic, #panel .talk-live')`, 6000)) bad.push(here + ': Talk did not open'); await ev(`ZooGame.close(); ZooGame.pet(${id})`); await sleep(300); await press('[data-tab="games"]'); if (!await until(`document.body.classList.contains('mini-on')`, 6000)) bad.push(here + ': Games did not open'); await ev(`document.querySelector('#miniX')?.click()`); await sleep(300);
      here = `${W}x${H} menu`; await ev(`ZooGame.open('menu')`); await sleep(300); await fits('menu'); await ev('ZooGame.close()');
    }
    if (!bad.length) log(`ok   zoo calm screens: buttons at first sight in the yard and on an animal's sheet: ${numbers.join('; ')}`);
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo calm screens', bad.slice(0, 16)); return bad;
}
