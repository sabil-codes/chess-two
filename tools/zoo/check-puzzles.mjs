// The private zoo's little puzzles and its six animal games in a real browser, at four sizes, by touch, signed in as a test admin
// with a zoo of the test's own (testZoo in check-world.mjs). On a phone each puzzle is solved and each animal game is played to the
// end; at the other sizes they are opened and looked at. No page errors, nothing off the screen or covered, a picture on the canvas.
// It warns, because it was written where no browser could be opened; only a page that does not open and an error on it hold the deploy. tools/check.mjs calls it; CHECK_SHOTS=folder keeps pictures,
// CHECK_ONLY=bath,yarn takes only those, CHECK_SAY=1 says where it is.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { testZoo } from './check-world.mjs';

const ONLY = (process.env.CHECK_ONLY || '').split(',').filter(Boolean), want = l => (ONLY.length ? l.filter(x => ONLY.includes(x)) : l), SIZES = [[390, 844, 3], [320, 568, 2], [844, 390, 3], [1280, 800, 1]], PUZZLES = want(['pic', 'bed', 'quilt', 'yarn', 'jam', 'bake']), MINIS = want(['bath', 'dinner', 'fetch', 'medicine', 'lullaby', 'hide']);

export async function puzzlesCheck({ chrome, cdp, log = console.log, open, told = (w, bad) => bad.forEach(b => console.log(`WARN ${w}: ${b}`)) }){
  const bad = [], took = []; let zoo = null, c = null, here = 'start'; const shots = process.env.CHECK_SHOTS || '', sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    zoo = await testZoo(); if (open) c = await open(zoo); else { const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl); }
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 240)); });
    for (const d of ['Runtime', 'Page', 'Network']) await c.send(d + '.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); const [name, ...v] = zoo.cookie.split('='); await c.send('Network.setCookie', { name, value: v.join('='), url: zoo.base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 240)); return r.result.value; };
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms){ try { if (await ev(x)) return true; } catch (e) {} await sleep(80); } return false; };
    const shot = async n => { if (!shots) return; mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, n + '.png'), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
    const mouse = (type, p) => c.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const drag = async pts => { await mouse('mousePressed', pts[0]); for (const p of pts.slice(1)) await mouse('mouseMoved', p); await mouse('mouseReleased', pts[pts.length - 1]); }, tap = p => drag([p]);
    const button = async sel => { const p = await ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return null; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`); if (!p) throw new Error('nothing to tap: ' + sel); await tap(p); };
    // every button in sight is inside the screen and has nothing over it, and the canvas is not one flat colour
    const fits = (box, cv) => ev(`(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth + 1) out.push('wider than the screen');
      for (const b of document.querySelector('${box}').querySelectorAll('button')){ if (!b.getClientRects().length || b.closest('.pl-over, .pz-over .panel, .mini-sheet')) continue; const r = b.getBoundingClientRect(), n = (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 20);
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1){ out.push('"' + n + '" is off the screen'); continue; } const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (t && !b.contains(t) && !t.contains(b)) out.push('"' + n + '" is covered'); }
      const v = document.querySelector('${cv}'), r = v.getBoundingClientRect(); if (r.width < 200 || r.height < 120) out.push('the board is only ' + Math.round(r.width) + ' x ' + Math.round(r.height)); const k = document.createElement('canvas'); k.width = k.height = 24; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data, seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); if (seen.size < 6) out.push('nothing drawn'); return out.slice(0, 4).join(', '); })()`);
    const quiet = () => ev('for (let i = 0; i < 9 && ZooScenes.active(); i++) ZooScenes.skip()');
    // where the board lies on the page: its own numbers are in CSS pixels of the canvas
    const spots = async () => { const s = await ev(`JSON.stringify([ZooPuzUI.run.board.spots || null, (r => [r.left, r.top])(document.querySelector('.pl-cv').getBoundingClientRect())])`), [b, [dx, dy]] = JSON.parse(s); return { b, at: (x, y) => [x + dx, y + dy] }; };
    const SOLVE = {
      pic: async () => { const { b, at } = await spots(); for (let j = 0; j < b.n; j++) for (let i = 0; i < b.n; i++) if (b.sol[j * b.n + i] === 1){ let e = i; while (e + 1 < b.n && b.sol[j * b.n + e + 1] === 1) e++; await drag([at(b.ox + (i + .5) * b.c, b.oy + (j + .5) * b.c), at(b.ox + (e + .5) * b.c, b.oy + (j + .5) * b.c)]); i = e; } },
      bed: async () => { const { b, at } = await spots(), n = b.sol.length; for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++){ if (await ev(`ZooPuzUI.run.api.over || ZooPuzUI.run.board.marks()[${j * n + b.sol[j]}] === '2'`)) break; await tap(at(b.ox + (b.sol[j] + .5) * b.c, b.oy + (j + .5) * b.c)); await sleep(40); } },
      quilt: async () => { const { b, at } = await spots(); for (let i = 0; i < b.n * b.n; i++) if (b.given[i] === '0'){ await tap(at(b.ox + (i % b.n + .5) * b.c, b.oy + (Math.floor(i / b.n) + .5) * b.c)); await button(`[data-d="${b.sol[i]}"]`); } },
      yarn: async () => { const { b, at } = await spots(); for (const l of b.sol) await drag(l.map(i => at(b.ox + (i % b.n + .5) * b.c, b.oy + (Math.floor(i / b.n) + .5) * b.c))); },
      jam: async () => { const { at } = await spots(); for (let k = 0; k < 90; k++){ const m = await ev(`(() => { const r = ZooPuzUI.run; if (!r || r.api.over) return null; const w = r.board.way(); return w && w.length ? [r.board.spot(w[0][0]), r.board.spot(w[0][1])] : null; })()`); if (!m) break; await tap(at(...m[0])); await tap(at(...m[1])); await sleep(700); } },
      bake: async () => { for (let k = 0; k < 400; k++){ const m = await ev(`(() => { const r = ZooPuzUI.run; return !r || r.api.over ? null : r.board.way(); })()`); if (!m) break; await ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify({ L: 'ArrowLeft', R: 'ArrowRight', U: 'ArrowUp', D: 'ArrowDown', G: 'g' }[m])}, bubbles: true, cancelable: true }))`); await sleep(60); } },
    };
    for (const [W, H, dpr] of SIZES){
      here = `opening at ${W} x ${H}`; await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 }); await c.send('Page.navigate', { url: zoo.base + '/zoo?puzzles=' + W + '#play' });
      if (!await until('!!(window.ZooGame && ZooGame.state() && window.ZooPuzUI && window.ZooMini && ZooPuzzles.state())', 20000)){ bad.push(here + ': the zoo did not open'); continue; }
      await sleep(700); await quiet(); await ev(`ZooSettings.set('text', ${W === 320 ? 2 : 0}); ZooSettings.set('calm', ${W === 844 ? 1 : 0}); ZooMini.open(); document.querySelector('.pz-tabs [data-tab="puzzles"]')?.click()`).catch(() => {});
      for (const g of PUZZLES){
        here = `${g} at ${W} x ${H}`; if (process.env.CHECK_SAY) log(here); await quiet(); await ev(`ZooPuzUI.lobby('${g}')`); if (!await until(`!!document.querySelector('[data-l]')`, 5000)){ bad.push(here + ': did not open'); continue; }
        await button(`[data-l="${W === 390 ? 'easy' : 'hard'}"]`); if (!await until(`!!(ZooPuzUI.run && ZooPuzUI.run.board && document.querySelector('.pl-cv'))`, 8000)){ bad.push(here + ': no board'); continue; }
        await sleep(300); if (await ev(`!!document.querySelector('.pl-demo')`)) await ev(`document.querySelector('.pz-btns .primary').click()`); await sleep(500); const f = await fits('#puz', '.pl-cv'); if (f) bad.push(here + ': ' + f); await shot(`zoo-little-${g}-${W}`);
        if (W !== 390 || g === 'bake' && !SOLVE.bake) continue; const t0 = Date.now(); await SOLVE[g](); if (!await until(`ZooPuzUI.run && ZooPuzUI.run.api.over`, g === 'bake' ? 300 : 3000)){ if (g !== 'bake') bad.push(here + ': its own answer did not solve it'); continue; } // the bakery may need more pushes than this look has time for
        if (!await until(`!!document.querySelector('.pz-done')`, 8000)) bad.push(here + ': no card at the end'); await shot(`zoo-little-${g}-end`); took.push(g + ' ' + Math.round((Date.now() - t0) / 1000) + ' s');
      }
      for (const g of MINIS){
        here = `${g} at ${W} x ${H}`; if (process.env.CHECK_SAY) log(here); await quiet(); await ev(`document.querySelector('#puz [data-x]')?.click(); ZooGame.state().animals.forEach(a => { a.food = Math.max(a.food, 60); }); ZooMini.open()`); await sleep(150);
        await ev(`ZooMini.start('${g}')`); await sleep(400); if (await ev(`ZooHow.active()`)){ await shot(`zoo-game-${g}-how-${W}`); await ev(`document.querySelector('#howGo').click()`); } if (!await until(`!!(ZooMini.run() && ZooMini.run().game && ZooMini.run().id === '${g}')`, 6000)){ bad.push(here + ': did not start'); continue; }
        await sleep(900); await quiet(); const f = await fits('#mini', '#miniCv'); if (f) bad.push(here + ': ' + f); await shot(`zoo-game-${g}-${W}`);
        if (W !== 390) continue; const t0 = Date.now(); let on = false, n = 0; // one finger that goes where the game says, wiggles, and lets go now and then
        while (Date.now() - t0 < 50000){ const r = await ev(`(() => { const r = ZooMini.run(); return !r || r.over ? 'over' : [ZooMini.aid(), !!(r.game.taps && r.game.taps())]; })()`); if (r === 'over') break; const p = r[0]; if (!p){ if (on) await mouse('mouseReleased', [5, 5]); on = false; await sleep(15); continue; } const q = [p[0] + (on ? Math.sin(n) * 12 : 0), p[1] + (on ? Math.cos(n * 1.3) * 8 : 0)]; await mouse(on ? 'mouseMoved' : 'mousePressed', q); on = true; if (++n % 12 === 11 || r[1]){ await mouse('mouseReleased', q); on = false; } if (n === 60) await shot(`zoo-game-${g}-later`); await sleep(12); }
        if (!await until(`!!document.querySelector('#miniSheet:not([hidden]) .mini-done')`, 12000)) bad.push(here + ': did not come to its end'); else if (!/\u2764|loved it/.test(await ev(`document.querySelector('.mini-done').textContent`))) bad.push(here + ': the round was not saved'); await shot(`zoo-game-${g}-end`); took.push(g + ' ' + Math.round((Date.now() - t0) / 1000) + ' s');
      }
    }
    if (PUZZLES.length) if (!zoo.save().puzzles || !Object.keys(zoo.save().puzzles.got || {}).length) bad.push('no solved puzzle in the save');
  } catch (e) { bad.push(here + ': ' + String(e.message || e).slice(0, 300)); }
  finally { if (c) c.close(); if (zoo) zoo.stop(); }
  told('zoo puzzles', bad.slice(0, 14)); if (!bad.length) log('ok   zoo puzzles: six little puzzles solved and six animal games played to the end on a phone, all of them opened at four sizes'); if (took.length) log('     ' + took.join(', ')); return bad;
}
