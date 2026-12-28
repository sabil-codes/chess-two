// Dr. Hanan's office in a real browser, signed in as a test admin with a zoo of the test's own (testZoo in check-world.mjs). At four sizes: the
// waiting room, a whole visit by its buttons (the door, questions, an examination with a sound, tests with a picture, the list, the diagnosis,
// what there is to learn) and the reading room, and nothing may lie off the screen. It only warns: it was written where no browser could be
// opened. tools/check.mjs calls it; CHECK_SHOTS=folder keeps pictures.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { testZoo } from './check-world.mjs';

const SIZES = [[390, 844, 3], [320, 568, 2], [844, 390, 3], [1280, 800, 1]], CASES = ['stemi', 'cap', 'appx', 'septicjoint'];

export async function doctorCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = []; let zoo = null, c = null, here = 'start'; const shots = process.env.CHECK_SHOTS || '', sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 240)); return r.result.value; };
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms){ try { if (await ev(x)) return true; } catch (e) {} await sleep(60); } return false; };
    const shot = async n => { if (!shots) return; mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, 'zoo-doctor-' + n + '.png'), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
    // one press on what a finger would find there; false if it is missing or something lies over it
    const press = q => ev(`(() => { const b = document.querySelector(${JSON.stringify(q)}); if (!b || b.disabled) return 'missing'; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); const ok = t && (b.contains(t) || t.contains(b)); b.click(); return ok ? '' : 'covered'; })()`);
    const go = async q => { const r = await press(q); if (r) bad.push(`${here}: ${q} is ${r}`); await sleep(120); return r !== 'missing'; };
    const fits = () => ev(`(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth + 1) out.push('wider than the screen'); for (const b of document.querySelectorAll('#doc button, #doc input, #doc table, #doc h2, #doc p')){ if (!b.getClientRects().length || b.closest('.zoom')) continue; const r = b.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1)) out.push((b.textContent || b.id).trim().slice(0, 30) + ' is off the side'); if (b.tagName === 'BUTTON' && r.width && r.height < 40) out.push((b.textContent || b.id).trim().slice(0, 30) + ' is only ' + Math.round(r.height) + ' high'); } const p = document.querySelector('.doc-says'); if (p && p.scrollHeight > p.clientHeight + 2) out.push('the words do not fit'); return [...new Set(out)].slice(0, 5).join('; '); })()`);
    const look = async n => { const f = await fits(); if (f) bad.push(here + ', ' + n + ': ' + f); await shot(n + '-' + here.split(' ')[0]); };
    // a picture or a sound opens by itself: name it, and go back
    const read = async n => { if (!await ev(`!!document.querySelector('#docO:not([hidden]) [data-i]')`)) return; await look(n); if (await ev(`!!document.querySelector('#docO [data-play]')`)){ await go('#docO [data-play]'); await sleep(500); await go('#docO [data-play]'); } if (!await ev(`(() => { const c = document.querySelector('#docO .doc-big canvas'); if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 52) s.add(d[i] >> 4); return s.size > 2; })()`)) bad.push(here + ': an empty picture'); await go('#docO [data-i]'); await go('#docO [data-shut]'); };

    for (const [i, [W, H, dpr]] of SIZES.entries()){
      here = `${W}x${H} opening`; await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 }); await c.send('Page.navigate', { url: zoo.base + '/zoo?doctor=' + W + Date.now() + '#play' });
      if (!await until('!!(window.ZooGame && ZooGame.state() && window.ZooDocUI)', 20000)){ bad.push(here + ': the zoo did not open'); continue; } await sleep(600); for (let k = 0; k < 30 && await ev('ZooScenes.active()'); k++){ await ev('ZooScenes.skip()'); await sleep(200); } await ev(`ZooGame.close(); ZooSettings.set('text', ${W === 320 ? 2 : 0}); ZooSettings.set('calm', ${W === 844 ? 1 : 0})`);
      here = `${W}x${H} waiting room`; if (!await go('#docOpen')) continue; if (!await until(`ZooDocUI.view() === 'lobby'`, 3000)){ bad.push(here + ': did not open'); continue; } await look('lobby'); if (!await ev('ZooGame.state().doc.all')){ await go('#docAll'); await sleep(400); }
      const id = CASES[i], q = await ev(`(async () => { await ZooDocUI.visit({ c: '${id}' }); const c = ZooDoc.BY['${id}'], f = k => k.split('|')[0], best = o => o.of.findIndex(x => x.ok === 1); return ZooDocUI.run() && { tri: c.triage, key: c.key.map(f), dx: c.dx, others: c.dxs.slice(0, 2).map(d => d.id), now: ((c.now || {}).good || []).map(f), sev: c.sev ? best(c.sev) : -1, next: best(c.next) }; })()`); if (!q){ bad.push(here + ': no visit'); continue; }
      here = `${W}x${H} ${id}`; await sleep(500); await look('door'); await go(`[data-tri="${q.tri}"]`); for (const k of q.key.filter(k => k.startsWith('ask:'))) await go(`[data-ask="${k.slice(4)}"]`); await look('talk');
      await go('[data-tab="exam"]'); for (const k of [...new Set([...q.key.filter(k => k.startsWith('exam:')), 'exam:heart'])]){ await go(`[data-exam="${k.slice(5)}"]`); await read('listen'); } await look('exam');
      await go('[data-tab="test"]'); const t = [...new Set([...q.key.filter(k => k.startsWith('test:')).map(k => k.slice(5)), 'ecg'])]; for (const k of t) await go(`[data-test="${k}"]`); await look('tray'); await go('#docSend'); await sleep(200); if (await ev(`!!document.querySelector('#docO:not([hidden]) [data-shut]') && !document.querySelector('#docO [data-i]')`)) await go('#docO [data-shut]'); await read('picture'); await look('results'); if (await ev(`!!document.querySelector('#docP [data-read]')`)){ await go('#docP [data-read]'); await read('picture'); }
      await go('[data-tab="think"]'); for (const d of [q.dx, ...q.others]) await go(`[data-in="${d}"]`); for (const n of q.now) await go(`[data-now="${n}"]`); if (await ev(`!!document.querySelector('#docO:not([hidden]) [data-shut]')`)) await go('#docO [data-shut]'); await look('think');
      await go('#docDx'); await look('diagnose'); await go(`#docO [data-d="${q.dx}"]`); await go('#docO [data-yes]'); if (q.sev >= 0){ await look('serious'); await go(`[data-o="${q.sev}"]`); } await go(`[data-o="${q.next}"]`); if (!await until(`ZooDocUI.view() === 'done' && /hearts|well again|earned|^$/.test(document.querySelector('#docHearts').textContent)`, 6000)) bad.push(here + ': did not come to its end'); await sleep(700); if (/could not be saved/.test(await ev(`document.querySelector('#docHearts').textContent`))) bad.push(here + ': the visit was not saved'); await look('learn');
      here = `${W}x${H} reading room`; await go('#docBack'); await go('[data-drill="mix"]'); for (let k = 0; k < 3; k++){ if (k === 0) await look('drill'); await go('#docB [data-i]'); await go('#docB [data-more]'); } await go('#docX'); await go('#docX'); if (await ev('ZooDocUI.active()')) bad.push(here + ': did not close');
    }
    if (Object.keys(zoo.save().doc.cards).length < 4) bad.push('the visits are not in the save');
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo doctor', bad.slice(0, 16)); if (!bad.length) log('ok   zoo doctor: the waiting room, a whole visit and the reading room at four sizes'); return bad;
}
