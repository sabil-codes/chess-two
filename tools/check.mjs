#!/usr/bin/env node
// Smoke test for the single-file games. No npm install needed: Node 22+ and Google Chrome.
//
//   node tools/check.mjs                 check every game (chess-two, jellybrawl)
//   node tools/check.mjs chess-two       check one game
//   FOREMAN_SHOT=/tmp/x.png node tools/check.mjs chess-two   also save a screenshot
//
// What it checks, per game:
//   1. every inline <script> parses (catches the most common breakage: a bad edit to a big file)
//   2. the page loads in headless Chrome and runs for a few seconds (past the intro animation)
//      without an uncaught exception or console.error
//   3. chess-two only: plays a turn-based and a real-time game against its own computer player
//      (a scripted white side), and fails if either side stops launching or anything throws
//      and plays each of the five opening morphs (?intro=<name>) and checks pickIntroStyle's odds
//      and opens the 3D board (?view=3d): a WebGL canvas, no console errors, a real-time game in 3D, and a launch
//      made through the 3D input (mouse and touch) sends the same request as the same launch made in 2D
//   4. any test files in engine/ (engine/*.test.js) pass under node --test
// Exit code 0 = all good, 1 = something failed (details printed).

import { readFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GAMES = ['chess-two', 'jellybrawl'];
const RUN_MS = Number(process.env.CHECK_RUN_MS || 5000);
const CHROME = process.env.CHROME_PATH || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/opt/pw-browsers/chromium',
  '/usr/bin/chromium', '/usr/bin/google-chrome',
].find(existsSync);

const wanted = process.argv.slice(2).filter(a => !a.startsWith('-'));
const games = wanted.length ? wanted : GAMES;
let failed = false;
const fail = (game, msg) => { failed = true; console.log(`FAIL ${game}: ${msg}`); };

function syntaxCheck(game, html) {
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  if (!scripts.length) return fail(game, 'no inline <script> found');
  scripts.forEach((code, i) => {
    try { new vm.Script(code, { filename: `${game}/index.html <script #${i + 1}>` }); }
    catch (e) { fail(game, `syntax error in script #${i + 1}: ${e.message}\n${(e.stack || '').split('\n').slice(0, 3).join('\n')}`); }
  });
}

function startChrome() {
  const prof = mkdtempSync(join(tmpdir(), 'chess-check-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio', '--window-size=1280,900', '--enable-unsafe-swiftshader',
    '--allow-file-access-from-files', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  return new Promise((ok, bad) => {
    let buf = '';
    const t = setTimeout(() => bad(new Error('Chrome did not start')), 20000);
    proc.stderr.on('data', d => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(t); ok({ proc, prof, port: new URL(m[1]).port }); }
    });
    proc.on('exit', c => bad(new Error(`Chrome exited (${c}): ${buf.slice(-500)}`)));
  });
}

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0; const pending = new Map(); const handlers = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const [ok, bad] = pending.get(m.id); pending.delete(m.id); m.error ? bad(new Error(m.error.message)) : ok(m.result); }
    else handlers.forEach(h => h(m));
  };
  return new Promise(ok => ws.onopen = () => ok({
    send: (method, params = {}) => new Promise((a, b) => { pending.set(++id, [a, b]); ws.send(JSON.stringify({ id, method, params })); }),
    on: h => handlers.push(h),
    close: () => ws.close(),
  }));
}

const PLAY_MS = Number(process.env.CHECK_PLAY_MS || 12000);
// runs inside the page: white launches a random legal move (captures first) every 150 ms, the page's
// own computer player answers as black. Reports launch counts per side.
function playTest(timing, ms){
  return new Promise(done => {
    const C2 = window.ChessTwo;
    if (!C2) return done({error: 'window.ChessTwo is missing'});
    const P = Object.assign({}, C2.P, {timing, clockMin: 2});
    C2.setP(P); C2.mode = 'hard'; C2.startGame();
    const G = C2.G, st = G.st, n = {w: 0, b: 0};
    let last = null;
    const t0 = performance.now();
    const iv = setInterval(() => {
      try {
        if (st.last && st.last !== last){ last = st.last; n[st.last.side]++; }
        if (st.over || performance.now()-t0 > ms){
          clearInterval(iv);
          return done({w: n.w, b: n.b, caps: G.captured.w.length+G.captured.b.length, over: st.over ? st.over+' ('+st.reason+')' : null,
            error: (!st.over && (n.w < 3 || n.b < 3)) ? 'too few launches (white '+n.w+', black '+n.b+')' : null});
        }
        if (st.count > 0 || st.paused) return;
        if (G.turns() && (st.turn !== 'w' || st.phase !== 'aim')) return;
        const opts = [];
        for (const p of G.pieces) if (p.alive && p.side === 'w' && !p.mv) for (const a of G.candidates(p)) if (!G.launchError(p, a)) opts.push(a);
        if (!opts.length) return;
        const caps = opts.filter(a => a.caps.length);
        const a = (caps.length ? caps : opts)[Math.floor(Math.random()*(caps.length || opts.length))];
        G.launch(a.p, a);
      } catch (e) { clearInterval(iv); done({error: String(e && e.stack || e)}); }
    }, 150);
  });
}

// chess-two only: play each opening morph (?intro=<name>) through, and check pickIntroStyle's eclipse odds
async function introCheck(chrome) {
  const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' });
  const c = await cdp((await res.json()).webSocketDebuggerUrl);
  const errors = [];
  c.on(m => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(`uncaught: ${m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text}`);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  });
  await c.send('Runtime.enable'); await c.send('Page.enable');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const ev = async x => (await c.send('Runtime.evaluate', { returnByValue: true, expression: x })).result.value;
  const styles = ['aether', 'vortex', 'prism', 'magnetic', 'eclipse'];
  for (const s of styles) {
    await c.send('Page.navigate', { url: pathToFileURL(join(ROOT, 'chess-two', 'index.html')).href + '?intro=' + s });
    await new Promise(r => setTimeout(r, 1300));
    const got = await ev('window.ChessTwo && window.ChessTwo.introStyle');
    if (got !== s) errors.push(`?intro=${s} played ${got}`);
    await new Promise(r => setTimeout(r, 1700));
  }
  const odds = await ev(`(() => { const C2 = window.ChessTwo, n = 20000, rate = e => { let k = 0; for (let i = 0; i < n; i++) if (C2.pickIntroStyle(e) === 'eclipse') k++; return k/n; };
    return {list: C2.INTRO_STYLES.join(), low: rate(1000), mid: rate(1550), high: rate(2100), bad: [900, 1200, 2500, NaN].some(e => !C2.INTRO_STYLES.includes(C2.pickIntroStyle(e)))}; })()`);
  if (!odds || odds.list !== styles.join()) errors.push('INTRO_STYLES is ' + (odds && odds.list));
  else if (odds.bad || odds.low > .03 || odds.high < .18 || odds.high > .26 || !(odds.mid > odds.low && odds.mid < odds.high)) errors.push('pickIntroStyle eclipse odds off: ' + JSON.stringify(odds));
  // every piece kit draws a running game without errors, and the chat panel stays hidden offline
  await c.send('Page.navigate', { url: pathToFileURL(join(ROOT, 'chess-two', 'index.html')).href + '?intro=aether' });
  await new Promise(r => setTimeout(r, 3000));
  const kits = await ev(`(() => { const s = document.getElementById('kit'); window.ChessTwo.startGame(); return [...s.options].map(o => o.value); })()`);
  if (!kits || kits.length < 2) errors.push('piece kits did not load from ../site/kits.js (options: ' + JSON.stringify(kits) + ')');
  for (const k of kits || []) {
    await ev(`(() => { const s = document.getElementById('kit'); s.value = ${JSON.stringify(k)}; s.dispatchEvent(new Event('change')); })()`);
    await new Promise(r => setTimeout(r, 300));
  }
  await ev(`(() => { const s = document.getElementById('kit'); s.value = 'classic'; s.dispatchEvent(new Event('change')); })()`);
  if (await ev(`!document.getElementById('chat-box').hidden`)) errors.push('chat panel shows in an offline game');
  c.close();
  errors.forEach(e => fail('chess-two', 'intro: ' + e));
  if (!errors.length) console.log(`ok   chess-two intros: all 5 play without errors; eclipse odds ${odds.low.toFixed(3)} at 1000 Elo, ${odds.high.toFixed(3)} at 2100; ${kits.length - 1} piece kits draw cleanly`);
}

// chess-two only: the 3D board view (site/board3d.js). It must open with ?view=3d on a WebGL canvas, play without
// errors, and map pointers onto the board so a launch aimed in 3D sends exactly what the same launch in 2D sends.
async function view3dCheck(chrome) {
  const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' });
  const c = await cdp((await res.json()).webSocketDebuggerUrl);
  const errors = [];
  c.on(m => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(`uncaught: ${m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text}`);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  });
  await c.send('Runtime.enable'); await c.send('Page.enable');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(x)) return true; await sleep(100); } return false; };
  let summary = '';
  try {
    await c.send('Page.navigate', { url: pathToFileURL(join(ROOT, 'chess-two', 'index.html')).href + '?view=3d&intro=aether' });
    if (!await until(`!!(window.ChessTwo && ChessTwo.view3d && ChessTwo.booted)`, 12000)) throw new Error('?view=3d did not open the 3D view (view: ' + await ev(`window.ChessTwo && ChessTwo.view`) + ')');
    const gl = await ev(`(() => { const b = ChessTwo.view3d, cv = document.querySelector('.boardwrap canvas.b3d');
      return {canvas: !!cv && cv === b.canvas, webgl: typeof WebGLRenderingContext !== 'undefined' && (b.gl instanceof WebGLRenderingContext || (typeof WebGL2RenderingContext !== 'undefined' && b.gl instanceof WebGL2RenderingContext)), lost: b.gl.isContextLost()}; })()`);
    if (!gl.canvas || !gl.webgl || gl.lost) throw new Error('no live WebGL canvas in 3D view: ' + JSON.stringify(gl));
    // board point -> screen -> board point comes back where it started, across the board and past its edges
    const rt = await ev(`(() => { const b = ChessTwo.view3d; let worst = 0;
      for (const [x, y] of [[.3,.3],[7.7,.4],[4,4],[1.2,6.8],[7.9,7.9],[2.5,1.5],[-.5,4],[8.6,8.2]]){ const s = b.project(x, y), v = b.toView(s.x, s.y, false); worst = Math.max(worst, Math.hypot(v.x-x, v.y-y)); }
      return worst; })()`);
    if (!(rt < 1e-3)) throw new Error('3D pointer mapping does not round-trip (off by ' + rt + ' squares)');
    // the same launch, made by mouse in 2D, by mouse in 3D and by touch in 3D, must send the same request
    // software WebGL (CI, headless) can run the 3D view at a few frames a second, and the game clock with it
    // (a frame advances the game by at most 1/20 s): give everything time in proportion
    const fps = await ev(`new Promise(ok => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1500) requestAnimationFrame(f); else ok(n / 1.5); }; requestAnimationFrame(f); })`);
    const slowK = Math.min(8, Math.max(1, 20 / Math.max(1, fps)));
    const slow = ms => Math.round(ms * slowK);
    const gesture = async (view, kind, flip) => {
      await ev(`ChessTwo.setView(${JSON.stringify(view)}); ChessTwo.flipView = ${!!flip};`);
      if (!await until(`ChessTwo.view === ${JSON.stringify(view)}`, 4000)) throw new Error('could not switch to ' + view);
      await ev(`(() => { const C2 = ChessTwo; C2.setP(Object.assign({}, C2.P, {timing:'turns'})); C2.mode = 'normal'; C2.startGame(); })()`);
      if (!await until(`(() => { const st = ChessTwo.G.st; return st.running && st.count <= 0 && st.turn === 'w' && st.phase === 'aim'; })()`, slow(8000))) throw new Error(`${view} ${kind}: game did not start (` + await ev(`(() => { const st = ChessTwo.G.st; return [st.running, st.count, st.turn, st.phase, st.over].join(','); })()`) + ')');
      const pl = await ev(`(() => { const G = ChessTwo.G, b = ChessTwo.view3d, cv = document.getElementById('board').getBoundingClientRect();
        const p = G.pieces.find(q => q.alive && q.side === 'w' && q.type === 'p' && Math.abs(q.x-3.5) < .2), tx = p.x+.18, ty = p.y-2.1;
        const f = ${!!flip}, vx = x => f ? 8 - x : x; // the viewer's frame: Black's side at the bottom when flipped
        const scr = (x, y) => b ? b.project(vx(x), vx(y)) : {x: cv.left+vx(x)/8*cv.width, y: cv.top+vx(y)/8*cv.height};
        return {i: G.pieces.indexOf(p), tx, ty, a: scr(p.x, p.y), m: scr((p.x+tx)/2, (p.y+ty)/2), t: scr(tx, ty)}; })()`);
      if (kind === 'mouse') {
        await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pl.a.x, y: pl.a.y });
        await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pl.a.x, y: pl.a.y, button: 'left', buttons: 1, clickCount: 1 });
        await sleep(150);
        await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pl.m.x, y: pl.m.y, button: 'left', buttons: 1 });
        await sleep(150);
        await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pl.t.x, y: pl.t.y, button: 'left', buttons: 1 });
        await sleep(150);
        await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pl.t.x, y: pl.t.y, button: 'left', buttons: 0, clickCount: 1 });
      } else {
        const tp = q => [{ x: q.x, y: q.y, id: 1, radiusX: 2, radiusY: 2, force: 1 }];
        await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(pl.a) });
        await sleep(150);
        await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(pl.m) });
        await sleep(150);
        await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(pl.t) });
        await sleep(150);
        await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
      let r = null;
      await until(`(() => { const st = ChessTwo.G.st; return !!(st.last && st.last.side === 'w'); })()`, slow(1000));
      r = await ev(`(() => { const r = ChessTwo.lastRequest, st = ChessTwo.G.st; return r && {req: r, moved: !!(st.last && st.last.side === 'w')}; })()`);
      if (!r || !r.moved || r.req.i !== pl.i) throw new Error(`${view} ${kind}${flip ? ' flipped' : ''} launch did not happen: ` + JSON.stringify({ r, pl }));
      return r.req;
    };
    const same = (a, b) => a.k === b.k && a.i === b.i && a.b === b.b && Math.abs(a.x - b.x) < .03 && Math.abs(a.y - b.y) < .03;
    // from White's side, then from Black's (the board turned round, as a ranked game as Black shows it)
    let r3 = null;
    for (const flip of [false, true]){
      const r2 = await gesture('2d', 'mouse', flip), r3m = await gesture('3d', 'mouse', flip), r3t = await gesture('3d', 'touch', flip);
      const as = flip ? ' (flipped)' : '';
      if (!same(r2, r3m)) throw new Error('3D mouse launch sent ' + JSON.stringify(r3m) + ', 2D sent ' + JSON.stringify(r2) + as);
      if (!same(r2, r3t)) throw new Error('3D touch launch sent ' + JSON.stringify(r3t) + ', 2D sent ' + JSON.stringify(r2) + as);
      r3 = r3 || r3m;
    }
    await ev(`ChessTwo.flipView = false`);
    // a real-time game against the computer, drawn in 3D, with every kit
    const kits = await ev(`[...document.getElementById('kit').options].map(o => o.value)`);
    for (const k of kits) { await ev(`(() => { const s = document.getElementById('kit'); s.value = ${JSON.stringify(k)}; s.dispatchEvent(new Event('change')); })()`); await sleep(250); }
    await ev(`(() => { const s = document.getElementById('kit'); s.value = 'classic'; s.dispatchEvent(new Event('change')); })()`);
    const pr = await c.send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(${playTest})('realtime', ${slow(Math.min(PLAY_MS, 8000))})` });
    const v = pr.result.value || {};
    if (pr.exceptionDetails || v.error) throw new Error(`realtime game in 3D: ${v.error || pr.exceptionDetails.exception?.description}`);
    if (process.env.FOREMAN_SHOT3D) {
      const shot = await c.send('Page.captureScreenshot', { format: 'png' });
      const { writeFileSync } = await import('node:fs');
      writeFileSync(process.env.FOREMAN_SHOT3D, Buffer.from(shot.data, 'base64'));
      console.log(`screenshot -> ${process.env.FOREMAN_SHOT3D}`);
    }
    // back to 2D frees the WebGL canvas
    await ev(`ChessTwo.setView('2d')`);
    if (await ev(`!!document.querySelector('canvas.b3d') || ChessTwo.view !== '2d'`)) throw new Error('switching back to 2D left the WebGL canvas behind');
    summary = `${fps < 20 ? `software GL at ${fps.toFixed(0)} fps, waits x${slowK.toFixed(1)}; ` : ''}launch request matches 2D (mouse and touch, both sides: ${JSON.stringify(r3)}); real-time game ${v.w}/${v.b} launches, ${v.caps} captures; ${kits.length - 1} kits`;
  } catch (e) { errors.push(e.message); }
  c.close();
  errors.forEach(e => fail('chess-two', '3d: ' + e));
  if (!errors.length) console.log(`ok   chess-two 3d view: WebGL board, ${summary}`);
}

// chess-two only: v4 features – Board Buddies, emotes, parody rivals, intros, 3D kits + screenshots
async function v4Check(chrome) {
  const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' });
  const c = await cdp((await res.json()).webSocketDebuggerUrl);
  const errors = [];
  c.on(m => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(`uncaught: ${m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text}`);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  });
  await c.send('Runtime.enable'); await c.send('Page.enable');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const shotsDir = process.env.CHECK_SHOTS || null;
  let summary = '';
  try {
    // v4a: load page, verify CH and PL globals exist, start a game
    await c.send('Page.navigate', { url: pathToFileURL(join(ROOT, 'chess-two', 'index.html')).href + '?intro=aether' });
    await sleep(2000);
    const v4 = await ev(`(() => { const C2 = window.ChessTwo; C2.startGame(); return {
      CH: !!(C2.CH),
      PL: !!(C2.PL),
      pieces: C2.G && C2.G.pieces.length,
      emoteBtns: document.querySelectorAll('.emote-btn').length,
      view: C2 ? C2.view : null,
      booted: C2 && C2.booted,
    }; })()`);
    if (!v4.CH) errors.push('v4: ChessTwoCharacters not loaded (CH=false)');
    if (!v4.PL) errors.push('v4: ChessTwoParodyLines not loaded (PL=false)');
    // v4b: drawBuddy renders without error
    const buddyDraw = await ev(`(() => { const C2 = window.ChessTwo;
      try { if (C2.drawBuddy) { C2.drawBuddy('w', 480, 450, 90); C2.drawBuddy('b', -36, 450, 90); } return { ok: typeof C2.drawBuddy === 'function' }; }
      catch(e) { return { ok: false, err: e.message }; }
    })()`);
    if (!buddyDraw.ok) errors.push('v4: drawBuddy error: ' + (buddyDraw.err || 'function missing'));
    // v4c: play an emote and verify the EMOTE state
    const emoteState = await ev(`(() => { const C2 = window.ChessTwo; try { C2.playEmote('w', 'wave'); } catch(e) { return { ok: false, err: e.message }; } return {
      ok: !!(C2.EMOTE && C2.EMOTE.side), side: C2.EMOTE && C2.EMOTE.side, id: C2.EMOTE && C2.EMOTE.id, pose: C2.EMOTE && C2.EMOTE.pose, say: C2.EMOTE && C2.EMOTE.say
    }; })()`);
    if (!emoteState.ok) errors.push('v4: emote failed: ' + (emoteState.err || JSON.stringify(emoteState)));
    else summary += emoteState.id + ' on ' + emoteState.side + '; ';
    // v4d: trigger a rival line by starting a game, waiting for a computer capture event
    await ev(`(() => { const C2 = window.ChessTwo; C2.setP(Object.assign({}, C2.P, {timing:'realtime', speed: 1.2, energy: 100})); C2.mode = 'hard'; C2.startGame(); })()`);
    await sleep(3000);
    const rivalState = await ev(`(() => { const C2 = window.ChessTwo; return { line: C2.RIVAL && C2.RIVAL.line ? C2.RIVAL.line.slice(0, 40) : '', t: C2.RIVAL && C2.RIVAL.t || 0 }; })()`);
    if (!rivalState.line && rivalState.t <= 0) summary += 'no rival line yet (waiting for event); ';
    else summary += 'rival: "' + rivalState.line + '"; ';
    // v4e: capture buddy screenshot (buddy.png)
    if (shotsDir) {
      const shot = await c.send('Page.captureScreenshot', { format: 'png' });
      const { writeFileSync, mkdirSync } = await import('node:fs');
      mkdirSync(shotsDir, { recursive: true });
      writeFileSync(join(shotsDir, 'buddy.png'), Buffer.from(shot.data, 'base64'));
      summary += 'screenshot buddy.png; ';
    }
    // v4f: capture intro screenshots for each intro style
    if (shotsDir) {
      const styles = ['aether', 'vortex', 'prism', 'magnetic', 'eclipse'];
      for (const s of styles) {
        await ev(`ChessTwo.setView('2d')`);
        await c.send('Page.navigate', { url: pathToFileURL(join(ROOT, 'chess-two', 'index.html')).href + '?intro=' + s });
        await sleep(2000);
        const shot = await c.send('Page.captureScreenshot', { format: 'png' });
        const { writeFileSync } = await import('node:fs');
        writeFileSync(join(shotsDir, 'intro-' + s + '.png'), Buffer.from(shot.data, 'base64'));
        summary += 'intro-' + s + '.png; ';
      }
    }
    // v4g: 3D kit screenshot – load a kit with solid3d and capture in 3D view
    if (shotsDir) {
      const kit3d = await ev(`(() => { const s = document.getElementById('kit'); const kits = [...s.options].map(o => o.value); return kits.find(k => k.includes('dino') || k.includes('Dino')) || kits[0]; })()`);
      if (kit3d) {
        await ev(`(() => { const s = document.getElementById('kit'); s.value = ${JSON.stringify(kit3d)}; s.dispatchEvent(new Event('change')); })()`);
        await sleep(400);
        await ev(`ChessTwo.setView('3d')`);
        await sleep(1500);
        const shot = await c.send('Page.captureScreenshot', { format: 'png' });
        const { writeFileSync } = await import('node:fs');
        writeFileSync(join(shotsDir, 'kit3d-' + kit3d + '.png'), Buffer.from(shot.data, 'base64'));
        summary += 'kit3d-' + kit3d + '.png; ';
      }
    }
  } catch (e) { errors.push(e.message); }
  c.close();
  errors.forEach(e => fail('chess-two', 'v4: ' + e));
  if (!errors.length) console.log(`ok   chess-two v4: ${summary || 'buddies, emotes, rivals, intros, 3D kits loaded'}`);
}

async function runtimeCheck(game, chrome) {
  const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' });
  const target = await res.json();
  const c = await cdp(target.webSocketDebuggerUrl);
  const errors = [];
  c.on(m => {
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push(`uncaught: ${d.exception?.description || d.text} (line ${d.lineNumber + 1})`);
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('console.error: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
    }
  });
  await c.send('Runtime.enable');
  await c.send('Page.enable');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await c.send('Page.navigate', { url: pathToFileURL(join(ROOT, game, 'index.html')).href });
  await new Promise(r => setTimeout(r, RUN_MS));
  const probe = await c.send('Runtime.evaluate', { returnByValue: true, expression:
    `({canvas: document.querySelectorAll('canvas').length, title: document.title})` });
  if (!probe.result.value?.canvas) errors.push('no <canvas> on the page after load');
  if (game === 'chess-two' && !errors.length) for (const timing of ['turns', 'realtime']) {
    const r = await c.send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(${playTest})(${JSON.stringify(timing)}, ${PLAY_MS})` });
    const v = r.result.value || {};
    if (r.exceptionDetails || v.error) errors.push(`${timing} game: ${v.error || r.exceptionDetails.exception?.description}`);
    else console.log(`ok   chess-two ${timing} game: white ${v.w} launches, black ${v.b}, ${v.caps} captures${v.over ? ', finished: ' + v.over : ''}`);
  }
  if (process.env.FOREMAN_SHOT) {
    const shot = await c.send('Page.captureScreenshot', { format: 'png' });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(process.env.FOREMAN_SHOT, Buffer.from(shot.data, 'base64'));
    console.log(`screenshot -> ${process.env.FOREMAN_SHOT}`);
  }
  c.close();
  errors.forEach(e => fail(game, e));
  if (!errors.length) console.log(`ok   ${game}: loads and runs ${RUN_MS / 1000}s without errors`);
}

for (const g of games) {
  const f = join(ROOT, g, 'index.html');
  if (!existsSync(f)) { fail(g, `${f} not found`); continue; }
  syntaxCheck(g, readFileSync(f, 'utf8'));
}
if (!failed) {
  if (!CHROME) { console.log('WARN: no Chrome found, skipped the runtime check (set CHROME_PATH)'); }
  else {
    const chrome = await startChrome();
    try { for (const g of games) await runtimeCheck(g, chrome); if (games.includes('chess-two')){ await introCheck(chrome); await view3dCheck(chrome); await v4Check(chrome); } }
    finally { chrome.proc.kill(); setTimeout(() => rmSync(chrome.prof, { recursive: true, force: true }), 500); }
  }
}
// engine unit tests, if any
const { readdirSync } = await import('node:fs');
const tests = existsSync(join(ROOT, 'engine')) ? readdirSync(join(ROOT, 'engine')).filter(f => f.endsWith('.test.js')).map(f => join(ROOT, 'engine', f)) : [];
if (tests.length && !wanted.length) {
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, ['--test', ...tests], { encoding: 'utf8' });
  if (r.status !== 0) fail('engine', 'unit tests failed\n' + (r.stdout + r.stderr).slice(-3000));
  else console.log(`ok   engine: ${tests.length} test file(s) pass`);
}
process.exit(failed ? 1 : 0);
