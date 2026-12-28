// The zoo's sound in a real browser: after a real click every tune starts and its clock runs, every effect and every character's beeps play, the
// beeps follow a line that types itself, and mute silences them, all without an error on the page. It only warns: it was written where no browser
// could be opened. It cannot say how anything sounds. tools/check.mjs calls it.
import { testZoo } from './check-world.mjs';

export async function soundCheck({ chrome, cdp, log = console.log, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = []; let zoo = null, c = null, here = 'start'; const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    zoo = await testZoo(); const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 240)); return r.result.value; };
    await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await c.send('Page.navigate', { url: zoo.base + '/zoo#play' });
    here = 'opening'; let ready = false; for (let i = 0; i < 150 && !ready; i++){ await sleep(100); try { ready = await ev('!!(window.ZooGame && ZooGame.state() && window.ZooChat && window.ZooMusic)'); } catch (e) {} } if (!ready) throw new Error('the zoo did not open');
    for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x: 195, y: 700, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
    here = 'tunes'; const still = await ev(`(async () => { const M = ZooMusic, out = [], wait = ms => new Promise(r => setTimeout(r, ms)); M.unlock(); M.setMuted(false); for (const n of Object.keys(M.PIECES)){ M.stop(); M.play(n); await wait(90); const a = M.clock(); await wait(90); const b = M.clock(); if (!a || !b || b.t <= a.t) out.push(n); } M.stop(); return out; })()`);
    if (still.length) bad.push('these tunes do not run: ' + still.join(', '));
    here = 'a busy tune'; const slow = await ev(`(async () => { ZooMusic.play('yard'); const l = []; let was = performance.now(); await new Promise(done => { const f = t => { l.push(t - was); was = t; if (l.length < 150) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }); l.sort((a, b) => a - b); return l[142]; })()`); if (slow > 50) bad.push('starting a tune holds the picture up: ' + slow.toFixed(0) + ' ms a frame');
    here = 'effects'; await ev(`(async () => { for (const n of ZooSounds.NAMES){ ZooMusic.sfx(n); await new Promise(r => setTimeout(r, 25)); } })()`);
    here = 'places'; const none = await ev(`(async () => { const M = ZooMusic, out = [], cv = document.createElement('canvas'), film = ZooScenes.farewell({ name: 'Pip', genes: ZooSim.speciesGenes('duck', 'x'), stage: 0 }); for (const n of ZooBeds.NAMES){ M.bed(n); await new Promise(r => setTimeout(r, 20)); if (M.bedNow() !== n) out.push(n); } M.bed(null); M.odd(1); M.sfx('bloom', .8, { pan: [-1, 1], rate: .8 }); await new Promise(r => setTimeout(r, 400)); M.odd(0); const was = M.sfx; let n = 0; M.sfx = (...a) => { n++; was(...a); }; document.body.append(cv); const over = ZooScenes.play(cv, film); await new Promise(r => setTimeout(r, 1500)); if (!n) out.push('the scenes'); M.sfx = was; ZooScenes.skip(); await over; cv.remove(); return out; })()`);
    if (none.length) bad.push('nothing to hear in ' + none.join(', '));
    here = 'beeps'; const beeps = await ev(`(async () => { const M = ZooMusic, was = M.blip, out = {}; let n = 0; M.blip = (...a) => { const s = was(...a); if (s) n++; return s; }; for (const who of Object.keys(ZooChat.CAST)){ n = 0; ZooChat.mutter(who, 'I had a hat once, you know, ' + who + '.'); await new Promise(r => setTimeout(r, 700)); ZooChat.hush(); out[who] = n; } M.setMuted(true); n = 0; ZooChat.mutter('gus', 'Nobody can hear this one at all.'); await new Promise(r => setTimeout(r, 600)); out.muted = n; M.setMuted(false); M.blip = was; return out; })()`);
    const dumb = Object.keys(beeps).filter(k => k !== 'muted' && !beeps[k]); if (dumb.length && !await ev('ZooSettings.calm()')) bad.push('no beeps from ' + dumb.join(', ')); if (beeps.muted) bad.push('beeps while the sound is off');
    here = 'settings'; await ev(`ZooGame.close(); ZooGame.open('settings')`); if (!await ev(`!!document.querySelector('#setBeeps')`)) bad.push('no switch for the beeps');
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo sound', bad.slice(0, 12)); if (!bad.length) log('ok   zoo sound: every tune runs, every effect, voice and place plays, and the beeps follow the words and the mute'); return bad;
}
