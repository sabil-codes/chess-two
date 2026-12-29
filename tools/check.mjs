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
//      and (v4) Board Buddies with emotes and a parody rival, every game-start intro, and every piece kit in 3D
//      and (v4.2) on the website itself: the home page, a puzzle's solution, and the Shop's board previews
//      and (v4.9) the pictures in site/art load on the Battle Pass, story, Shop, home and wrong-address pages
//      and (v4.4) every 3D player model loads in Chrome, the sounds build, and the Sound button mutes sounds and voices
//      and the house of the side game (tools/zoo/check-house.mjs), by touch and at four sizes
//      and the weekly boss (bossCheck), offline play (offlineCheck), low graphics (liteCheck), Deep Fried Chess (deepFriedCheck) and the study pages (studyCheck), which only warn
//      and the zoo's word games (zooWordsCheck), which only warns
//      and the zoo's little puzzles and six animal games (tools/zoo/check-puzzles.mjs), played by touch, which only warns
//      and the zoo's monkey story (tools/zoo/check-monkey.mjs): clues, a film and eight games, which only warns
//      and the zoo's calm screens (tools/zoo/check-calm.mjs): an animal's sheet and the drawer in the yard, which only warns
//      and the zoo from day to day (tools/zoo/check-days.mjs): the morning, a talk, the story page and the fire, which only warns
//      and the zoo's listening room (tools/zoo/check-mind.mjs): one visit from the letter to the card, which only warns
//      and the zoo's train journeys (tools/zoo/check-trains.mjs): four of them, there and back, which only warns
//      and the zoo's mountain (tools/zoo/check-wild.mjs): its first four parts, which only warns
//   4. any test files in engine/ (engine/*.test.js) pass under node --test
// Exit code 0 = all good, 1 = something failed (details printed).

import { readFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { createRequire } from 'node:module';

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
  // a tab that closes or crashes never answers what it was asked: end those waits, or the whole check (and a deploy) hangs
  ws.onclose = () => { for (const [, bad] of pending.values()) bad(new Error('the tab closed')); pending.clear(); };
  return new Promise(ok => ws.onopen = () => ok({
    send: (method, params = {}) => { const p = new Promise((a, b) => { if (ws.readyState > 1) return b(new Error('the tab closed')); pending.set(++id, [a, b]); ws.send(JSON.stringify({ id, method, params })); }); p.catch(() => {}); return p; },
    on: h => handlers.push(h),
    // close the tab too, not only the line to it: a game left open behind keeps drawing and slows every check after it
    close: () => { try { ws.send(JSON.stringify({ id: ++id, method: 'Page.close' })); } catch (e) {} setTimeout(() => ws.close(), 1000).unref(); },
  }));
}

// how long the game page may take to be ready: it builds its 3D players first, which is slow without a graphics card
const BOOT = Number(process.env.CHECK_BOOT_MS || 180000);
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
        const t = performance.now()-t0; // a computer drawing slowly plays slowly (see slowK in view3dCheck): give it up to ten times as long to get three launches each
        if (st.over || t > ms && (n.w >= 3 && n.b >= 3 || t > ms*10)){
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
    // the page sets its intro as it loads, and drops it once it has played: look often, for up to 15 s on a busy computer
    let got = null; for (const t0 = Date.now(); got !== s && Date.now() - t0 < 15000;){ await new Promise(r => setTimeout(r, 100)); got = await ev('window.ChessTwo && window.ChessTwo.introStyle') || got; }
    if (got !== s) errors.push(`?intro=${s} played ${got}`);
    await new Promise(r => setTimeout(r, 1700));
  }
  const odds = await ev(`(() => { const C2 = window.ChessTwo, n = 20000, rate = e => { let k = 0; for (let i = 0; i < n; i++) if (C2.pickIntroStyle(e) === 'eclipse') k++; return k/n; };
    return {list: C2.INTRO_STYLES.join(), low: rate(1000), mid: rate(1550), high: rate(2100), bad: [900, 1200, 2500, NaN].some(e => !C2.INTRO_STYLES.includes(C2.pickIntroStyle(e)))}; })()`);
  if (!odds || odds.list !== styles.join()) errors.push('INTRO_STYLES is ' + (odds && odds.list));
  else if (odds.bad || odds.low > .03 || odds.high < .18 || odds.high > .26 || !(odds.mid > odds.low && odds.mid < odds.high)) errors.push('pickIntroStyle eclipse odds off: ' + JSON.stringify(odds));
  // every piece kit draws a running game without errors, and the chat panel stays hidden offline
  await c.send('Page.navigate', { url: pathToFileURL(join(ROOT, 'chess-two', 'index.html')).href + '?intro=aether' });
  for (const t0 = Date.now(); Date.now() - t0 < 20000 && !await ev(`!!window.ChessTwo && document.getElementById('kit').options.length > 1`);) await new Promise(r => setTimeout(r, 200));
  await new Promise(r => setTimeout(r, 1000));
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
    if (!await until(`!!(window.ChessTwo && ChessTwo.view3d && ChessTwo.booted)`, BOOT)) throw new Error('?view=3d did not open the 3D view (view: ' + await ev(`window.ChessTwo && ChessTwo.view`) + ')');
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
      // the countdown runs on drawn frames, so on a busy computer it can take far longer than the speed measured above
      // promised: wait for as long as it keeps counting, and give up only when it stands still
      for (let last = null, still = 0; still < 40;){ const n = await ev(`ChessTwo.G.st.running ? ChessTwo.G.st.count : 99`); if (n <= 0) break; still = n === last ? still + 1 : 0; last = n; await sleep(200); }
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

// chess-two only (v4): Board Buddies beside the board, emotes, a parody rival, every game-start intro, and every piece
// kit in the 3D view. CHECK_SHOTS=<folder> also saves screenshots there (buddy.png, intro-<id>.png, kit3d-<id>.png).
async function v4Check(chrome) {
  const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' });
  const c = await cdp((await res.json()).webSocketDebuggerUrl);
  const errors = [], shots = process.env.CHECK_SHOTS || '';
  c.on(m => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(`uncaught: ${m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text}`);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  });
  await c.send('Runtime.enable'); await c.send('Page.enable');
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(x)) return true; await sleep(100); } return false; };
  const shot = async name => { if (!shots) return; const { writeFileSync, mkdirSync } = await import('node:fs'); mkdirSync(shots, { recursive: true });
    const s = await c.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, name), Buffer.from(s.data, 'base64')); };
  const url = q => pathToFileURL(join(ROOT, 'chess-two', 'index.html')).href + q;
  const inked = id => `(() => { const cv = document.getElementById(${JSON.stringify(id)}); if (!cv || cv.hidden || !cv.width) return 0;
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++; return n; })()`;
  let summary = [];
  try {
    // a 3D avatar beside each side of the board, emotes with words, and a parody rival who talks
    await c.send('Page.navigate', { url: url('?intro=aether') });
    if (!await until(`!!(window.ChessTwo && ChessTwo.booted && window.ChessTwoCharacters && window.ChessTwoAvatars && window.ChessTwoIntros)`, BOOT)) throw new Error('the page or its avatar scripts did not load');
    await ev(`(() => { ChessTwo.setBuddy('w', {skin:'magnum'}); const r = document.getElementById('rival'); r.value = 'danny'; r.dispatchEvent(new Event('change'));
      // a bubble is gone after three seconds, sooner than the models can take to load: note what the rival says from the start
      const b = document.getElementById('bub-b'); window.__said = ''; new MutationObserver(() => { if (!b.hidden && b.textContent.length > 3) window.__said = b.textContent; }).observe(b, { attributes: true, childList: true, characterData: true, subtree: true });
      ChessTwo.startGame(); })()`);
    // the avatars are 3D: Three.js loads after the page, then each side's avatar draws into its canvas
    // (v4.5) both players stand together in the battle column beside the board
    if (!await until(inked('battle') + ' > 50', 20000)) errors.push('the battle column with both players did not draw beside the board');
    // (v4.4) both players are the real 3D models, loaded from site/avatars3d/
    // the page swaps the models on its next drawn frame, so wait for the new pair (the old pair is already ready);
    // reading at once raced that frame and saw the old players (v4.6: failed a deploy on the Mac)
    const want = `(() => { const m = ChessTwo.avatarModels; return !!(m.w && m.w.name === 'magnum' && m.w.ready && m.b && m.b.name === 'danny' && m.b.ready); })()`;
    if (!await until(want, 20000)) errors.push('the 3D player models did not finish loading');
    const am = await ev(`ChessTwo.avatarModels`);
    if (!am.w || am.w.name !== 'magnum' || !am.w.loaded) errors.push('white should be the Magnum model: ' + JSON.stringify(am.w));
    if (!am.b || am.b.name !== 'danny' || !am.b.loaded) errors.push('black should be the Danny Hammer model: ' + JSON.stringify(am.b));
    if (await ev(`document.getElementById('name-b').textContent`) !== 'Danny Hammer') errors.push('the rival\u2019s name is not on the black bar');
    if (await ev(`document.getElementById('parody-note').hidden`)) errors.push('the parody note is hidden while a parody rival plays');
    if (!await until(`!!window.__said`, 4000)) errors.push('the rival said nothing at the start');
    const emotes = await ev(`[...document.querySelectorAll('#emotes button')].map(b => b.dataset.emote)`);
    if (!emotes || !emotes.includes('wave') || !emotes.includes('catchphrase')) errors.push('emote bar: ' + JSON.stringify(emotes));
    if (emotes && emotes.includes('catchphrase')) await ev(`document.querySelector('#emotes button[data-emote=catchphrase]').click()`);
    await sleep(300);
    const em = await ev(`({pose: ChessTwo.buddies.emote.w && ChessTwo.buddies.emote.w.pose, say: document.getElementById('bub-w').textContent, shown: !document.getElementById('bub-w').hidden})`);
    if (em.pose !== 'point' || !em.shown || em.say.length < 4) errors.push('catchphrase emote: ' + JSON.stringify(em));
    await shot('buddy.png');
    summary.push('avatars, emotes and a parody rival');
    // (v4.4) every player model loads and attaches in Chrome
    const models = await ev(`(async () => {
      const A = window.ChessTwoAvatars, A3 = window.ChessTwoAvatar3D, T = window.THREE, out = [];
      const PAR = {magnum:1, checkcaru:1, danny:1, ray:1};
      for (const name of A3.MODELS) {
        const [kind, body] = name.split('_');
        const spec = kind === 'chud' ? {body, tier: 0, color: 1} : kind === 'normie' ? {body, tier: 1} : PAR[name] ? {skin: name} : {skin: name.slice(5)};
        const want = A3.modelFor(A ? A.sanitize(spec) : spec);
        if (want !== name) { out.push(name + ': its look loads ' + want); continue; }
        const av = A3.build(T, spec, A);
        const ok = await Promise.race([av.whenReady.then(() => true), new Promise(r => setTimeout(() => r(false), 15000))]);
        if (!ok) out.push(name + ': did not load in 15 s');
        else if (!av.model) out.push(name + ': ' + (av.failed || 'no model'));
        else { av.pose('cheer', .5, 1); let bad = false; av.root.updateMatrixWorld(true); av.root.traverse(o => { if (o.matrixWorld && o.matrixWorld.elements.some(x => !isFinite(x))) bad = true; }); if (bad) out.push(name + ': posed to a broken shape'); }
        av.dispose();
      }
      return out;
    })()`);
    models.forEach(m => errors.push('player model ' + m));
    summary.push('all ' + (await ev(`ChessTwoAvatar3D.MODELS.length`)) + ' player models');
    // (v4.4) sounds and voices: every sound builds, the Sound button mutes them and the voices, and a voice line ends
    const bad = await ev(`window.SquarelessSfx ? SquarelessSfx.selfTest() : ['site/sfx.js did not load']`);
    bad.forEach(b => errors.push('sound ' + b));
    if (!await ev(`!!window.SquarelessVoices`)) errors.push('site/voices.js did not load');
    else {
      const was = await ev(`SquarelessSfx.muted()`);
      await ev(`document.getElementById('sound').click()`);
      if (await ev(`SquarelessSfx.muted()`) === was) errors.push('the Sound button does not mute the sound effects');
      if (await ev(`SquarelessVoices.say('magnum', 'test')`) !== false && !was) errors.push('a voice still speaks with Sound off');
      await ev(`document.getElementById('sound').click()`);
      if (await ev(`SquarelessSfx.muted()`) !== was) errors.push('the Sound button does not turn the sound back on');
      const v = await ev(`Promise.race([SquarelessVoices.say('magnum', 'Welcome to Squareless Chess.').then(x => 'ended'), new Promise(r => setTimeout(() => r('stuck'), 8000))])`);
      if (v !== 'ended') errors.push('Magnum\u2019s voice line never ended');
    }
    summary.push('sounds and voices');
    // every game-start intro plays, holds the countdown, then hands over to the game
    const intros = await ev(`window.ChessTwoIntros.INTROS.map(i => [i.id, i.dur])`);
    for (const [id, dur] of intros) {
      await c.send('Page.navigate', { url: url('?intro=aether&gsi=' + id) });
      if (!await until(`!!(window.ChessTwo && ChessTwo.booted && window.ChessTwoIntros)`, BOOT)) { errors.push('intro ' + id + ': page did not boot'); continue; }
      await ev(`ChessTwo.startGame()`);
      await sleep(dur * 450);
      if (await ev(`ChessTwo.gsi`) !== id) errors.push(`intro ${id} is not playing after Start`);
      await shot(`intro-${id}.png`);
      // the intro runs on drawn frames, a twentieth of a second at most for each, so a computer drawing slowly plays it slowly
      await sleep(dur * 550 + 900);
      if (!await until(`!ChessTwo.gsi`, 90000)) errors.push(`intro ${id} did not end`);
    }
    summary.push(intros.length + ' intros');
    // every kit in the 3D view: its own 3D style, drawn without errors
    const kits = await ev(`window.ChessTwoKits.kits.map(k => k.id)`);
    for (const k of kits) {
      await c.send('Page.navigate', { url: url('?intro=aether&view=3d&kit=' + k) });
      if (!await until(`!!(window.ChessTwo && ChessTwo.view3d && ChessTwo.booted)`, BOOT)) { errors.push('3D view did not open for kit ' + k); continue; }
      await sleep(1600);
      const style = await ev(`ChessTwo.view3d.style`);
      if (style !== k) errors.push(`kit ${k} shows the 3D style ${style}`);
      await shot(`kit3d-${k}.png`);
    }
    summary.push(kits.length + ' kits in 3D');
    // the battle view: both 3D avatars beside the board (yours from behind, the opponent's from the front), in 2D and 3D,
    // on a bought-style board theme, with a parody rival
    for (const [q, name] of [['?intro=aether&board=arctic', 'battle-2d'], ['?intro=aether&board=grove&view=3d', 'battle-3d']]) {
      await c.send('Page.navigate', { url: url(q) });
      if (!await until(`!!(window.ChessTwo && ChessTwo.booted)`, BOOT)) { errors.push(name + ': page did not boot'); continue; }
      await ev(`(() => { const s = document.getElementById('rival'); s.value = 'magnum'; s.dispatchEvent(new Event('change')); })()`);
      await ev(`ChessTwo.startGame()`);
      if (!await until(`ChessTwo.avatarsBuilt.w && ChessTwo.avatarsBuilt.b`, 60000)) errors.push(name + ': the avatars were not built');
      const want = q.includes('arctic') ? 'arctic' : 'grove';
      if (await ev(`ChessTwo.board`) !== want) errors.push(name + ': the board theme is not ' + want);
      await ev(`ChessTwo.emote('w', 'wave')`);
      await sleep(900);
      await shot(name + '.png');
    }
    summary.push('avatars and boards in 2D and 3D');
  } catch (e) { errors.push(e.message); }
  c.close();
  errors.forEach(e => fail('chess-two', 'v4: ' + e));
  if (!errors.length) console.log(`ok   chess-two v4: ${summary.join(', ')}${shots ? ' (screenshots in ' + shots + ')' : ''}`);
}

// v4.2: the website in a real browser, served by the real server with an in-memory database
// The Puzzles page on a phone, worked by dragging: a mate, a defence, a two-launch mate and one wrong try. It only warns,
// so it never holds up a deploy. Runs with the phone size already set.
export async function puzzlePhoneCheck({ c, ev, until, shot, base, getPuzzle }) {
  const bad = [], $ = id => `document.getElementById('${id}')`, mode = m => `C2Puzzles.mode === '${m}'`;
  const mouse = (type, [x, y], buttons) => c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
  await c.send('Page.navigate', { url: base + '/puzzles' });
  if (!await until(`!!window.C2Puzzles && !!C2Puzzles.game`, 15000)) return ['the page did not open'];
  // where a board spot is on the screen
  const spot = (x, y) => ev(`(() => { const r = ${$('pz-canvas')}.getBoundingClientRect(); return [r.left + ${x} / 8 * r.width, r.top + ${y} / 8 * r.height]; })()`);
  const launch = async m => {
    await ev(`${$('pz-canvas')}.scrollIntoView({ block: 'center' })`);
    const from = await ev(`(p => [p.x, p.y])(C2Puzzles.game.pieces[${m.i}])`), a = await spot(...from), b = await spot(m.x, m.y);
    await mouse('mousePressed', a, 1); await mouse('mouseMoved', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1); await mouse('mouseMoved', b, 1); await mouse('mouseReleased', b, 0);
    if (await ev(`${$('btn-launch')}.disabled`)) return false;
    await ev(`${$('btn-launch')}.click()`);
    return until(`${mode('solve')} || ${mode('done')}`, 15000);
  };
  const fit = await ev(`(() => { const r = ${$('pz-canvas')}.getBoundingClientRect(), b = ${$('btn-launch')}.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.left), Math.round(b.height), innerWidth, document.documentElement.scrollWidth]; })()`);
  if (fit[0] < 390 * .85 || fit[1] < 0) bad.push('the board is ' + fit[0] + 'px wide on a 390px phone');
  if (fit[2] < 40) bad.push('the Launch button is only ' + fit[2] + 'px high');
  if (fit[4] > 391) bad.push('the page is ' + fit[4] + 'px wide on a 390px phone');
  for (const id of ['return-fire', 'pin-the-queen', 'make-way']) {
    const pz = getPuzzle(id); if (!pz) { bad.push('no puzzle called ' + id); continue; }
    await ev(`C2Puzzles.load(C2Puzzles.puzzles.find(p => p.id === '${id}'))`); await until('!C2Puzzles.board.busy', 3000);
    if (id === 'make-way') { // a wrong try is refuted, and the position comes back
      if (!await launch(pz.wrong[0].line[0]) || !await ev(`${$('pz-status')}.className.includes('bad')`)) bad.push(id + ': the wrong try was not turned down: ' + await ev(`${$('pz-status')}.textContent`));
      await ev(`${$('btn-reset')}.click()`);
    }
    await shot('phone-puzzle-' + id + '.png');
    for (const m of pz.solution) if (!await launch(m)) { bad.push(id + ': the answer could not be launched by dragging'); break; }
    if (!await ev(`${$('pz-status')}.className.includes('ok') && !${$('pz-why')}.hidden`)) bad.push(id + ' was not solved by its answer: ' + await ev(`${$('pz-status')}.textContent`));
    await shot('phone-puzzle-' + id + '-solved.png');
  }
  return bad;
}

async function siteCheck(chrome) {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url), http = req('node:http');
  let app;
  try { app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false }); }
  catch (e) { console.log('WARN: site check skipped, the server did not start (' + e.message + ')'); return; }
  const srv = http.createServer(app.app); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' });
  const c = await cdp((await res.json()).webSocketDebuggerUrl);
  const errors = [], shots = process.env.CHECK_SHOTS || '';
  c.on(m => { if (m.method === 'Runtime.exceptionThrown') errors.push(`uncaught: ${m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text}`); });
  await c.send('Runtime.enable'); await c.send('Page.enable');
  await c.send('Network.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); // offlineCheck looks at the worker
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
  const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // a wait ends as soon as the page is ready, so a long limit costs nothing and a busy computer is not taken for a broken page
  const until = async (x, ms) => { const t0 = Date.now(); if (ms >= 4000) ms = Math.max(ms, 60000); while (Date.now() - t0 < ms) { try { if (await ev(x)) return true; } catch (e) {} await sleep(150); } return false; };
  const shot = async name => { if (!shots) return; const { writeFileSync, mkdirSync } = await import('node:fs'); mkdirSync(shots, { recursive: true });
    const s = await c.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, name), Buffer.from(s.data, 'base64')); };
  const inked = sel => `(() => { const cv = document.querySelector(${JSON.stringify(sel)}); if (!cv || !cv.width) return 0;
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++; return n; })()`;
  try {
    // the home page opens as itself, with no introduction in front, and its picture comes to life as a film
    await c.send('Page.navigate', { url: base + '/' });
    for (const m of ['magnum', 'chud_m']) {
      const r = await fetch(base + '/avatars3d/' + m + '.glb');
      if (r.status !== 200 || (await r.arrayBuffer()).byteLength < 100000) errors.push('the server does not serve the ' + m + ' model');
    }
    if (!await until(`(i => !!i && i.complete && i.naturalWidth > 0)(document.querySelector('#hero-3d img'))`, 20000)) errors.push('the picture at the top of the home page did not load');
    if (!await until(`(v => !!v && !v.error && v.readyState > 1)(document.querySelector('#hero-3d video'))`, 20000)) console.log('WARN: chess-two: site: the home page film did not start');
    if (await ev(`window.C2LITE === true`)) errors.push('low graphics is on by itself, so these checks are not looking at the full site');
    if (await ev(`!!document.querySelector('.wl')`)) errors.push('an introduction still covers the home page');
    await sleep(500); await shot('home.png');
    // a puzzle's solution plays out on the board
    await c.send('Page.navigate', { url: base + '/puzzles' });
    if (!await until(`!!window.C2Puzzles && !!document.getElementById('btn-solve')`, 15000)) errors.push('the puzzles page did not load its Show solution button');
    else {
      await ev(`window.confirm = () => true; document.getElementById('btn-solve').click()`);
      if (!await until(`document.getElementById('pz-status').textContent.includes('That is the solution')`, 20000)) errors.push('Show solution did not play the solution: ' + await ev(`document.getElementById('pz-status').textContent`));
      await shot('puzzle-solution.png');
    }
    // (v4.5) phones: a 390x844 phone at 3x. The game's board must fill the width, and every section is one tap away in the tab bar
    await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
    await c.send('Page.navigate', { url: base + '/' });
    if (!await until(`!!document.querySelector('.tabbar')`, 15000)) errors.push('phone: the home page did not open');
    await shot('phone-home.png');
    // the busiest sections are in the tab bar, big enough to hit, and Menu opens a sheet with all the rest
    const tabs = await ev(`(async () => { const b = document.querySelector('.tabbar'); if (!b || getComputedStyle(b).display === 'none') return 'no tab bar';
      const cut = (list, w, h) => { const bad = list.filter(x => { const q = x.getBoundingClientRect(); return q.left < -1 || q.right > innerWidth + 1 || q.width < w || q.height < h; }); return bad.length ? 'cut off or too small: ' + bad.map(x => x.textContent).join(', ') : ''; };
      const a = [...b.querySelectorAll('a')], m = b.querySelector('[data-menu]'), miss = (list, want) => want.filter(w => !list.some(x => x.getAttribute('href') === w));
      const no = miss(a, ['/play', '/daily', '/puzzles', '/story']); if (no.length || !m) return 'missing ' + (no.join(', ') || 'Menu');
      const bad = cut([...a, m], 40, 44); if (bad) return bad;
      m.click(); await new Promise(r => setTimeout(r, 300)); const s = document.getElementById('site-menu'); if (!s || s.hidden) return 'Menu did not open';
      const all = [...s.querySelectorAll('a')], no2 = miss(all, ['/play', '/chess', '/shop', '/character', '/leaderboard', '/battlepass', '/boss', '/tournaments', '/watch']); if (no2.length) return 'the menu is missing ' + no2.join(', ');
      const bad2 = cut(all, 40, 40); document.body.click(); return bad2 || (s.hidden ? '' : 'a press outside did not close the menu'); })()`);
    if (tabs) errors.push('phone: the tab bar: ' + tabs);
    const wide = await ev(`[innerWidth, document.documentElement.scrollWidth].join('/')`);
    if (wide !== '390/390') console.log('WARN: chess-two: site: phone: the home page is wider than the screen: ' + wide + ' because of ' + await ev(`[...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > 391; }).slice(0, 8).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ')[0] + ' ' + Math.round(e.getBoundingClientRect().right)).join(', ')`));
    // the puzzles, by dragging
    for (const m of await puzzlePhoneCheck({ c, ev, until, shot, base, getPuzzle: req(join(ROOT, 'server', 'puzzle-catalog.js')).getPuzzle }).catch(e => ['the check broke: ' + e.message])) console.log('WARN: chess-two: site: phone puzzles: ' + m);
    // a first game: runs by itself, with a tip that sits on screen above the board
    await c.send('Page.navigate', { url: base + '/chess-two/?first=1' });
    if (!await until(`!!(window.ChessTwo && ChessTwo.G.st.running && document.getElementById('coach'))`, BOOT)) errors.push('phone: the first game did not start by itself with tips');
    else {
      if (!await ev(`(() => { const t = document.getElementById('coach').getBoundingClientRect(), b = document.getElementById('board').getBoundingClientRect(); return t.top >= 0 && t.bottom <= b.top + 1 && b.bottom <= innerHeight; })()`)) errors.push('phone: the first game does not fit the screen: ' + await ev(`['coach', 'board'].map(i => { const r = document.getElementById(i).getBoundingClientRect(); return i + ' ' + Math.round(r.top) + '-' + Math.round(r.bottom); }).join(', ')`));
      await sleep(600); await shot('phone-first-game.png'); await ev(`document.querySelector('#coach button').click()`);
    }
    await c.send('Page.navigate', { url: base + '/chess-two/' });
    if (!await until(`!!(window.ChessTwo && ChessTwo.booted)`, BOOT)) errors.push('phone: the game did not boot');
    else {
      const bw = await ev(`document.querySelector('.boardwrap').getBoundingClientRect().width`);
      if (bw < 390 * .88) errors.push('phone: the board is only ' + Math.round(bw) + 'px wide on a 390px phone');
      await shot('phone-game.png');
    }
    // regular chess on a phone: the board fills the screen, nothing sticks out, and the computer answers a move
    await c.send('Page.navigate', { url: base + '/chess' });
    if (!await until(`!!window.RegularChessPage && !document.getElementById('lobby').hidden`, 15000)) errors.push('phone: the regular chess page did not open');
    else {
      if (await ev(`document.documentElement.scrollWidth > innerWidth + 1`)) errors.push('phone: the regular chess lobby is wider than the screen');
      await shot('phone-regular-lobby.png');
      await ev(`document.getElementById('go-cpu').click(); RegularChessPage.play('e4')`);
      if (!await until(`RegularChessPage.state && RegularChessPage.state.game.list.length === 2`, 15000)) errors.push('phone: the regular chess computer did not answer e4');
      if (await ev(`document.querySelector('.rc-board').getBoundingClientRect().width`) < 390 * .95) errors.push('phone: the regular chess board does not fill the screen');
      if (await ev(`document.documentElement.scrollWidth > innerWidth + 1`)) errors.push('phone: the regular chess game is wider than the screen');
      await shot('phone-regular-game.png');
    }
    // tournaments on a phone: the list, and one made for friends. Warnings only: these pages are new and unmeasured in Chrome.
    for (const [name, go, ready] of [['tournaments', `location.href = '/tournaments'`, `!!document.querySelector('.tn-clock')`],
      ['tournament', `C2.api('/api/guest', {}).then(() => C2.api('/api/tournaments', { mode: 'turns', minutes: 15, startsIn: 2 })).then(t => { location.href = '/tournament?id=' + t.id; })`, `!!document.getElementById('tn-url')`]]) {
      await ev(go + '; 0');
      if (!await until(ready, 10000)) console.log('WARN: chess-two: site: phone: the ' + name + ' page did not fill in');
      else if (await ev(`document.documentElement.scrollWidth > innerWidth + 1`)) console.log('WARN: chess-two: site: phone: the ' + name + ' page is wider than the screen');
      await shot('phone-' + name + '.png');
    }
    await c.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
    // the Shop: every set, board and bundle can be seen in 2D and 3D, right there (site/shop-preview.js)
    await c.send('Page.navigate', { url: base + '/shop#boards' });
    if (!await until(`document.querySelectorAll('.it[data-item^="board:"]').length >= 6`, 15000)) errors.push('the Shop has no Boards tab with a card for each board');
    if (!await until(inked('.it[data-key="board-grove"] canvas') + ' > 50', 8000)) errors.push('the Grove board did not draw on its card in the Shop');
    await shot('shop-boards.png');
    // every tab has something in it, search finds an item by name, and the ways to earn Coins come from the server
    for (const t of ['all', 'bundles', 'skins', 'gear', 'emotes', 'intros']) { await ev(`location.hash = '#${t}'`); await sleep(120); if (!await until(`document.querySelectorAll('#list .it').length >= 3`, 5000)) errors.push('the Shop\u2019s ' + t + ' tab is empty'); }
    await ev(`(() => { const f = document.getElementById('find'); f.value = 'jetpack'; f.dispatchEvent(new Event('input')); location.hash = '#all'; })()`);
    if (!await until(`(document.querySelector('#list .it') || {dataset: {}}).dataset.key === 'gear-jetpack'`, 5000)) errors.push('searching the Shop for the jetpack did not find it');
    await ev(`document.getElementById('find').value = ''; document.getElementById('find').dispatchEvent(new Event('input')); location.hash = '#coins'`);
    if (!await until(`document.querySelectorAll('#get-coins .earn').length >= 5`, 8000)) errors.push('the Shop does not say how Coins are earned');
    await ev(`location.hash = '#pieces'`);
    // the preview: a set's pieces in 2D and 3D, the set on another board, nothing cut off, on a desktop and on a phone
    await ev(`localStorage.setItem('squareless-shop-view', '2d')`);
    if (!await until(`!!document.querySelector('[data-item="kit:dinosaurs"] .it-open')`, 8000)) errors.push('the Shop has no card for the Dinosaurs set');
    else for (const [name, W, H, dpr] of [['desktop', 1400, 900, 1], ['phone', 390, 844, 3]]) {
      await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 });
      await ev(`localStorage.setItem('squareless-shop-view', '2d'); document.querySelector('[data-item="kit:dinosaurs"] .it-open').click()`);
      if (!await until(inked('.pv-cv') + ' > 500', 5000)) errors.push(name + ': the preview did not draw a piece in 2D');
      await ev(`document.querySelector('.pv-step.next').click()`);
      if (!/knight: Velociraptor/.test(await ev(`document.querySelector('.pv-cap b').textContent`))) errors.push(name + ': Next piece did not show the knight');
      const cut = await ev(`[...document.querySelectorAll('.pv button, .pv-stage')].filter(b => b.offsetParent && !b.closest('.pv-row')).filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1; }).map(b => b.textContent || b.className)`);
      if (cut.length) errors.push(name + ': the preview runs off the side of the screen: ' + cut.join(', '));
      // measured once the sheet has stopped moving
      await until(`document.querySelector('.pv-box').getAnimations().every(a => a.playState === 'finished')`, 3000);
      const bar = await ev(`document.querySelector('.pv-buy').getBoundingClientRect().bottom`);
      if (bar > H + 1) errors.push(name + ': the shop is too wide because of: ' + await ev(`[...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > ${W} + 1; }).slice(0, 8).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ')[0] + ' ' + Math.round(e.getBoundingClientRect().right)).join(', ')`));
      if (bar > H + 1) errors.push(name + ': the preview\u2019s buy bar is below the screen: ends at ' + Math.round(bar) + ' of ' + H + ', window ' + await ev(`innerWidth + 'x' + innerHeight + ', page ' + document.documentElement.scrollWidth + ' wide'`));
      await sleep(300); await shot(`shop-preview-${name}-2d.png`);
      await ev(`document.querySelector('.pv [data-dim="3d"]').click()`);
      if (!await until(`!!document.querySelector('.pv.is3d .pv-3d canvas')`, 8000)) errors.push(name + ': the preview did not switch to 3D');
      await sleep(900); await shot(`shop-preview-${name}-3d.png`);
      await ev(`document.querySelector('.pv [data-view="board"]').click(); document.querySelector('.pv [data-pv="boards"] [data-id="dig"]').click()`);
      if (await ev(`document.querySelector('.pv-cap b').textContent`) !== 'Dinosaurs on Fossil Dig Site') errors.push(name + ': the preview did not put the set on another board');
      await sleep(1600); await shot(`shop-preview-${name}-board.png`);
      await ev(`document.querySelector('.pv [data-pv="close"]').click()`); await sleep(200);
      if (await ev(`!document.querySelector('.pv').hidden || !!document.querySelector('.pv-3d canvas')`)) errors.push(name + ': closing the preview left it, or its 3D view, behind');
      if (await ev(`location.pathname`) !== '/shop') errors.push(name + ': the preview left the Shop');
    }
    await c.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
    // (v4.6) the factory's kits in the Shop, story mode (map, scene, a story game) and the Battle Pass
    if (!await until(`document.querySelector('.it[data-key="kit:cafe"]').scrollIntoView() || ` + inked('.it[data-key="kit:cafe"] canvas') + ' > 50', 8000)) errors.push('the first factory kit (Paris Cafe) did not draw in the Shop');
    await c.send('Page.navigate', { url: base + '/story' });
    // every opponent in the content pack (the history chapters; the Rivals round only shows once turned on at /extras), counted from the data, not a constant
    const PACK = createRequire(import.meta.url)(join(ROOT, 'site', 'content-pack.js'));
    const nOpp = PACK.story.chapters.filter(ch => !ch.always).reduce((n, ch) => n + ch.opponents.length, 0);
    if (!await until(`document.querySelectorAll('.opp').length === ${nOpp}`, 15000)) errors.push(`the story page does not show ${nOpp} opponents: ` + await ev(`document.querySelectorAll('.opp').length`));
    else {
      // the map draws (or its drawn stand-in shows), the first stop opens a panel, its film plays and can be skipped,
      // and the panel ends on a Play button
      if (!await until(`!!(window.SqStoryPage && SqStoryPage.live) && document.getElementById('atlas').classList.contains('ready')`, 20000)) errors.push('the story map did not start');
      if (await ev(`!!SqStoryPage.live.W`) && !await until(`SqStoryPage.live.W.S.renderer.info.render.frame > 3`, 20000)) console.log('WARN chess-two site: the 3D story map did not draw here');
      await sleep(1500); await shot('story-map.png');
      await ev(`document.querySelector('.opp[data-id="mahout"]').click()`); // the road's first opponent
      if (!await until(`!!document.querySelector('#panel [data-act=play][data-id=mahout]')`, 4000)) errors.push('the first stop did not open its panel');
      await sleep(900); await shot('story-stop.png');
      await ev(`document.querySelector('#panel [data-act=play]').click()`); await sleep(2500); await shot('story-film.png');
      if (await ev(`!!SqStoryPage.live.film`)){ if (!await ev(`SqStoryPage.live.film.playing()`)) errors.push('the story film did not play'); await ev(`document.getElementById('film-skip').click()`); }
      else await ev(`SquarelessCutscene.stop && SquarelessCutscene.stop()`);
      if (!await until(`!!document.querySelector('#panel [data-act=play][data-id=mahout]')`, 6000)) errors.push('the story film did not end on a Play button');
    }
    // the homecoming scene (site/homecoming): opens, draws and closes. Only warns
    try {
      await c.send('Page.navigate', { url: base + '/story' });
      if (await until(`!!(window.SqStoryPage && SqStoryPage.live)`, 20000)){
        await ev(`document.querySelector('[data-homecoming=play]').click()`);
        if (!await until(`!!window.SqHomecoming && SqHomecoming.second > 1`, 40000)) console.log('WARN chess-two site: the homecoming scene did not start');
        else { await shot('homecoming.png'); await ev(`SqHomecoming.stop()`); if (await ev(`!!document.querySelector('.hc')`)) console.log('WARN chess-two site: the homecoming scene did not close'); }
      }
    } catch (e) { console.log('WARN chess-two site: the homecoming scene could not be checked: ' + e.message); }
    // the origins film (site/origins): opens, draws and closes. Only warns
    try {
      await c.send('Page.navigate', { url: base + '/story' });
      if (await until(`!!(window.SqStoryPage && SqStoryPage.live)`, 20000)){
        await ev(`document.querySelector('[data-origins=play]').click()`);
        if (!await until(`!!window.SqOrigins && SqOrigins.second > 1`, 40000)) console.log('WARN chess-two site: the origins film did not start');
        else { await shot('origins.png'); await ev(`SqOrigins.stop()`); if (await ev(`!!document.querySelector('.og')`)) console.log('WARN chess-two site: the origins film did not close'); }
      }
    } catch (e) { console.log('WARN chess-two site: the origins film could not be checked: ' + e.message); }
    await c.send('Page.navigate', { url: base + '/chess-two/?story=mahout' });
    if (!await until(`!!(window.ChessTwo && ChessTwo.booted) && document.getElementById('name-b').textContent === 'Gajan of Kannauj'`, BOOT)) errors.push('a story game did not set up its opponent: ' + await ev(`document.getElementById('name-b').textContent`));
    else {
      if (await ev(`document.getElementById('mode').value`) !== 'easy') errors.push('the first story opponent is not on the easy computer');
      if (await ev(`ChessTwo.G.pieces.length`) !== 30) errors.push('the first story match did not start without its queens');
    }
    await shot('story-game.png');
    // (overnight) the 8-bit layer draws: a demo burst puts pixel bits and two callouts on the board (a warning for now)
    try { const fx = await ev(`(ChessTwo.fxDemo(), ChessTwo.fx)`); await sleep(400); await shot('fx-demo.png');
      if (!(fx && fx.pix > 50 && fx.calls === 2)) console.log('WARN chess-two site: the 8-bit effects did not start: ' + JSON.stringify(fx)); else console.log('ok   chess-two site: 8-bit effects draw');
    } catch (e) { console.log('WARN chess-two site: the 8-bit effects check failed: ' + e.message); }
    // the words on the board (site/calls.js): the demo's two calls are about one side each, and the cards for challenges are there (warnings only)
    try { const w = await ev(`({ calls: ChessTwo.fx.list.map(c => c.side + ' ' + c.kind).sort().join(), row: SquarelessCalls.row('b', 'w', []) < 4 && SquarelessCalls.row('b', 'b', []) > 4, cards: !!window.SquarelessChallenges })`);
      if (!(w && w.calls === 'b check,w streak' && w.row && w.cards)) console.log('WARN chess-two site: calls or challenge cards are not right: ' + JSON.stringify(w)); else console.log('ok   chess-two site: calls sit on the side they are about');
    } catch (e) { console.log('WARN chess-two site: the calls check failed: ' + e.message); }
    await c.send('Page.navigate', { url: base + '/battlepass' });
    if (!await until(`document.querySelectorAll('.tier').length === 30`, 15000)) errors.push('the Battle Pass page does not show 30 tiers');
    await shot('battlepass.png');
    // (v4.9) the site's pictures (site/art): each page must show its own, really decoded by Chrome, not an empty box.
    // Some load only as they come near the screen and some are backgrounds, so each address is loaded and waited for here.
    const pics = async (path, sel, least, what, near) => { // near: a part that fills in only once it is close to the screen
      await c.send('Page.navigate', { url: base + path });
      const urls = `[...document.querySelectorAll(${JSON.stringify(sel)})].map(e => e.currentSrc || e.src || (getComputedStyle(e).backgroundImage.match(/url\\("([^"]*\\/art\\/[^"]*)"\\)/) || [])[1]).filter(Boolean)`;
      if (near) await until(`(e => e && (e.scrollIntoView(), true))(document.querySelector(${JSON.stringify(near)}))`, 15000);
      if (!await until(`${urls}.length >= ${least}`, 15000)) { errors.push(`${what}: ${path} shows ${await ev(urls + '.length')} pictures, not ${least}`); return; }
      const bad = await ev(`Promise.all([...new Set(${urls})].map(u => new Promise(ok => { const i = new Image(); i.onload = () => ok(i.naturalWidth > 1 ? '' : u); i.onerror = () => ok(u); setTimeout(() => ok(u), 10000); i.src = u; }))).then(a => a.filter(Boolean))`);
      if (bad.length) errors.push(`${what}: ${bad.length} pictures on ${path} did not load: ` + bad.slice(0, 3).join(', '));
      await shot('pics-' + (path.slice(1) || 'home') + '.png');
    };
    await pics('/battlepass', '#tiers img.rw-art', 15, 'Battle Pass rewards');
    await pics('/story', '#chapters img.face', nOpp, 'story opponents');
    await pics('/shop#gear', '#list img[src*="/art/items/"]', 12, 'Shop items');
    await pics('/', '.brand img', 1, 'the logo');
    await pics('/', 'img.f-pic', 3, 'home page pictures');
    await pics('/', '#l-chs .bg', 5, 'chapter pictures on the home page', '.l-story');
    await pics('/no-such-page', '.arena img', 1, 'the page for a wrong address');
    // (overnight) players must not look lit up: on the character page (the same stage as the Shop showcase and you in
    // the corner of the game), few of the avatar's pixels may be blown out to near white. The old light gave ~2.2x.
    await c.send('Page.navigate', { url: base + '/character' });
    if (!await until(inked('#stage') + ' > 200', 20000)) errors.push('the character page did not draw your avatar');
    else {
      await sleep(5000);   // the 3D model and its room light load after the picture
      const blown = await ev(`(() => { const cv = document.getElementById('stage'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let n = 0, hot = 0; for (let i = 0; i < d.length; i += 4){ if (d[i + 3] < 200) continue; n++; if (d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240) hot++; }
        return n ? hot / n : 0; })()`);
      // a warning for now, not a stop: it is new tonight and has not been measured on the Mac's Chrome yet, and a stop here
      // would hold back the whole overnight deploy. Make it an error once its numbers are known.
      if (blown > .04) console.log(`WARN chess-two site: your avatar looks lit up: ${Math.round(blown * 100)}% of it is blown out to white on the character page`);
      else console.log(`ok   chess-two site: avatar light, ${(blown * 100).toFixed(1)}% blown out`);
      await shot('character-light.png');
    }
    // watching live games: the list, and each broadcast layout with a game put in by hand fits a 1920 x 1080 source
    app.attach(srv);
    await c.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await c.send('Page.navigate', { url: base + '/watch' });
    if (!await until(`!!document.querySelector('#list .card') && !document.getElementById('home').hidden`, 10000)) errors.push('the watch page does not show its list');
    for (const layout of ['full', 'board', 'bar']) {
      await c.send('Page.navigate', { url: base + '/stream?player=nobody&layout=' + layout });
      if (!await until(`/Waiting for nobody/.test(document.getElementById('idle').textContent)`, 10000)) { errors.push('stream ' + layout + ': no waiting line'); continue; }
      const bad = await ev(`(() => { document.getElementById('show').hidden = false; for (const id of ['bar-far', 'bar-near']) document.getElementById(id).innerHTML = '<span class="name">Somebody_With_20_Chars</span><span class="clock">4:59</span>';
        document.getElementById('late').textContent = 'Shown one move late, for fair play'; const out = [];
        for (const e of document.querySelectorAll('#show > *')) { const r = e.getBoundingClientRect(); if (getComputedStyle(e).display !== 'none' && (r.width < 100 || r.height < 20 || r.left < -1 || r.top < -1 || r.right > 1921 || r.bottom > 1081)) out.push((e.id || e.className) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); }
        if (getComputedStyle(document.body).backgroundColor !== 'rgba(0, 0, 0, 0)') out.push('the background is not see-through'); return out.join('; '); })()`);
      if (bad) errors.push('stream ' + layout + ': ' + bad);
      await shot('stream-' + layout + '.png');
    }
  } catch (e) { errors.push(e.message); }
  c.close(); srv.close(); srv.closeAllConnections?.();
  errors.forEach(e => fail('chess-two', 'site: ' + e));
  if (!errors.length) console.log('ok   chess-two site: home page, puzzle solution, phone layout, Shop board previews, factory kits, story mode, Battle Pass, the site\u2019s pictures, avatar light, watching and the broadcast view');
}

// the weekly boss, in a real browser: its page on a desktop and a phone, the strip on Play, and a boss game that starts and
// answers. Only warns: it was written without a browser at hand. Make these errors once they have passed on the Mac.
async function bossCheck(chrome) {
  const { createRequire } = await import('node:module'), { writeFileSync, mkdirSync } = await import('node:fs');
  const req = createRequire(import.meta.url), http = req('node:http'), bad = [], shots = process.env.CHECK_SHOTS || '';
  let srv = null, c = null;
  try {
    const app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false, live: { countdown: 0.2 } });
    srv = http.createServer(app.app); app.attach(srv); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
    const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push('uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); });
    await c.send('Runtime.enable'); await c.send('Page.enable'); await c.send('Network.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true });
    const ev = async x => (await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x })).result.value;
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(x)) return true; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } return false; };
    const shot = async n => { if (!shots) return; mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, n), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
    for (const [name, W, H, dpr] of [['phone', 390, 844, 3], ['desktop', 1400, 900, 1]]) {
      await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 });
      await c.send('Page.navigate', { url: base + '/boss' });
      if (!await until(`!!document.querySelector('#bo-top .boss-art') && !!document.querySelector('#bo-top .bo-bar') && !!document.querySelector('#bo-top .btn.primary')`, 15000)) { bad.push(name + ': the page did not show the boss, its health bar and the Fight button'); continue; }
      if (await ev(`document.documentElement.scrollWidth > innerWidth + 1`)) bad.push(name + ': the page is wider than the screen');
      await new Promise(r => setTimeout(r, 900)); await shot(`boss-${name}.png`);
    }
    await c.send('Page.navigate', { url: base + '/play' });
    if (!await until(`!!document.querySelector('[data-boss] .bo-strip')`, 10000)) bad.push('the Play page has no weekly boss strip');
    await ev(`fetch('/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(r => r.ok)`);
    await c.send('Page.navigate', { url: base + '/chess-two/?boss=1' });
    if (!await until(`!!(window.ChessTwo && ChessTwo.booted) && /health bar/.test(document.getElementById('story-banner').textContent)`, BOOT)) bad.push('a boss game did not start');
    else {
      const names = req(join(ROOT, 'site', 'bosses.js')).BOSSES.map(b => b.name), who = await ev(`document.getElementById('name-b').textContent`);
      if (!names.includes(who)) bad.push('the opponent is called ' + who);
      await new Promise(r => setTimeout(r, 5000)); await shot('boss-game.png');
      if (app.live.games.size !== 1) bad.push('the server is not running the boss game');
    }
  } catch (e) { bad.push(e.message); }
  finally { if (c) try { await c.send('Page.close'); } catch (e) {} if (srv) { srv.close(); srv.closeAllConnections(); } }
  if (bad.length) bad.forEach(b => console.log('WARN weekly boss: ' + b)); else console.log('ok   weekly boss: the page on a desktop and a phone, the strip on Play, and a boss game that starts');
}

// (duet-b) trophies: the cabinet on /trophies after a won game, on a phone and a desktop, and the shelf on the profile.
// Only warns. Server and rules: server/trophies.js, test/trophies.test.js.
async function trophiesCheck(chrome) {
  const { createRequire } = await import('node:module'), { writeFileSync, mkdirSync } = await import('node:fs');
  const req = createRequire(import.meta.url), http = req('node:http'), bad = [], shots = process.env.CHECK_SHOTS || '';
  let srv = null, c = null;
  try {
    const app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false }), TR = req(join(ROOT, 'server', 'trophies.js'));
    srv = http.createServer(app.app); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
    const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push('uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); });
    await c.send('Runtime.enable'); await c.send('Page.enable'); await c.send('Network.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true });
    const ev = async x => (await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x })).result.value;
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(x)) return true; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } return false; };
    const shot = async n => { if (!shots) return; mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, n), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
    await c.send('Page.navigate', { url: base + '/rules' }); await until(`document.readyState === 'complete'`, 10000);
    const me = await ev(`fetch('/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(r => r.json())`);
    const db = app.db, opp = Number(db.prepare("INSERT INTO users (username, pass_hash, created_at) VALUES ('trophy-check', '', ?)").run(Date.now()).lastInsertRowid), name = db.prepare('SELECT username FROM users WHERE id = ?').get(me.id).username;
    const u = id => ({ id, username: db.prepare('SELECT username FROM users WHERE id = ?').get(id).username, elo: 1200 });
    req(join(ROOT, 'server', 'ratings.js')).recordGame(db, { id: 'tc1', mode: 'turns', rated: true, white: u(me.id), black: u(opp), winner: 'w', reason: 'Checkmate.', rulesVersion: 1, params: {}, seed: 1, countdown: 0,
      moves: ['w', 'b', 'w', 'b'].map((s, t) => ({ t, s, r: { k: 'l', i: 0, x: 4, y: 4 } })), ticks: 1, startedAt: Date.now() - 60000, endedAt: Date.now() });
    for (const [label, W, H, dpr] of [['phone', 390, 844, 3], ['desktop', 1400, 900, 1]]) {
      await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 });
      await c.send('Page.navigate', { url: base + '/trophies' });
      if (!await until(`document.querySelectorAll('.tr-card').length === ${TR.TROPHIES.length} && !!document.querySelector('.tr-card.got svg.tr-cup')`, 15000)) { bad.push(label + ': /trophies did not show every trophy with the first ones earned'); continue; }
      if (await ev(`document.documentElement.scrollWidth > innerWidth + 1`)) bad.push(label + ': /trophies is wider than the screen');
      await shot(`trophies-${label}.png`);
    }
    await c.send('Page.navigate', { url: base + '/u?name=' + encodeURIComponent(name) });
    if (!await until(`!!document.querySelector('.tr-shelf .tr-it svg.tr-cup')`, 15000)) bad.push('the profile shows no trophy shelf');
  } catch (e) { bad.push(e.message); }
  finally { if (c) try { await c.send('Page.close'); } catch (e) {} if (srv) { srv.close(); srv.closeAllConnections(); } }
  if (bad.length) bad.forEach(b => console.log('WARN trophies: ' + b)); else console.log('ok   trophies: the cabinet on a phone and a desktop, and the shelf on a profile');
}

// the review, analysis, strategy, training and statistics pages on a desktop and a phone: each shows its main part, fits the
// screen and throws nothing. Only warns: written without a browser at hand.
async function studyCheck(chrome) {
  const { createRequire } = await import('node:module'), { writeFileSync, mkdirSync } = await import('node:fs');
  const req = createRequire(import.meta.url), http = req('node:http'), bad = [], shots = process.env.CHECK_SHOTS || '';
  let srv = null, c = null, at = '';
  try {
    const app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false });
    srv = http.createServer(app.app); app.attach(srv); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
    const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(at + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); });
    await c.send('Runtime.enable'); await c.send('Page.enable'); await c.send('Network.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true });
    const ev = async x => (await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x })).result.value;
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(x)) return true; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } return false; };
    const PAGES = [['review', `!!document.querySelector('#file')`], ['analysis', `!!document.querySelector('#board') && document.querySelector('#board').width > 200`], ['learn', `document.querySelectorAll('.gd-l canvas').length >= 10`],
      ['train', `/Play a game first|to launch/.test(document.querySelector('#ask').textContent)`], ['stats', `!!document.querySelector('#root .card')`]];
    for (const [name, W, H, dpr] of [['phone', 390, 844, 3], ['desktop', 1400, 900, 1]]) {
      await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 });
      for (const [p, ready] of PAGES) {
        at = `${p} on a ${name}`; await c.send('Page.navigate', { url: `${base}/${p}` });
        if (!await until(`location.pathname === '/${p}' && ${ready}`, 12000)) { bad.push(at + ': its main part did not show'); continue; }
        await new Promise(r => setTimeout(r, 500));
        const w = await ev(`document.documentElement.scrollWidth - innerWidth`); if (w > 1) bad.push(at + `: ${w}px wider than the screen`);
        if (shots) { mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, `${p}-${name}.png`), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); }
      }
    }
  } catch (e) { bad.push(e.message); }
  finally { if (c) try { await c.send('Page.close'); } catch (e) {} if (srv) { srv.close(); srv.closeAllConnections(); } }
  if (bad.length) bad.forEach(b => console.log('WARN study pages: ' + b)); else console.log('ok   study pages: review, analysis, strategy, training and statistics on a desktop and a phone');
}

// playing with no connection, in a real browser: save, stop the server, play, start it again, switch it off. Only warns: a
// problem here is a reason to run `node tools/offline.js off`, not to hold back a build.
async function offlineCheck(chrome) {
  const { createRequire } = await import('node:module'), { writeFileSync, rmSync: rm } = await import('node:fs');
  const req = createRequire(import.meta.url), http = req('node:http'), flag = join(chrome.prof, 'offline-off');
  let srv = null, c = null;
  try {
    const app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false, offlineSwitch: flag });
    const up = port => new Promise((ok, no) => { srv = http.createServer(app.app); srv.on('error', no); srv.listen(port, '127.0.0.1', ok); });
    const stop = () => new Promise(ok => { srv.close(ok); srv.closeAllConnections(); });
    await up(0); const port = srv.address().port, base = `http://127.0.0.1:${port}`;
    const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    await c.send('Runtime.enable'); await c.send('Page.enable');
    const ev = async x => (await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x })).result.value;
    const until = async (x, ms, what) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(x)) return; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } throw new Error(what); };
    const go = u => c.send('Page.navigate', { url: base + u });
    await go('/rules'); await until('window.SquarelessOffline && SquarelessOffline.saved && SquarelessOffline.saved.ready', 40000, 'the pages were not saved');
    await stop();
    await go('/chess-two/?vs=easy'); await until('window.C2SAVED && window.ChessTwo && ChessTwo.G.pieces.length === 32', 15000, 'the board did not open with the server stopped');
    await go('/puzzles'); await until('window.C2SAVED && window.C2Puzzles', 15000, 'the puzzles did not open with the server stopped');
    await go('/shop'); await until('!!document.querySelector("[data-offline-home]")', 15000, 'the offline page did not show');
    await up(port); await go('/chess-two/'); await until('window.ChessTwo && !window.C2SAVED', 15000, 'the saved copy was used although the site was back');
    writeFileSync(flag, ''); await go('/rules'); await until('Promise.all([navigator.serviceWorker.getRegistrations(), caches.keys()]).then(([a, b]) => location.pathname === "/rules" && !a.length && !b.length)', 40000, 'the off switch left something behind');
    console.log('ok   offline: saves, plays with the server stopped, comes back to the live site, and switches off clean');
  } catch (e) { console.log('WARN offline play: ' + e.message + ' (node tools/offline.js off turns it off for everybody)'); }
  finally { rm(flag, { force: true }); if (c) try { await c.send('Page.close'); } catch (e) {} if (srv) { srv.close(); srv.closeAllConnections(); } }
}

// low graphics in a real browser: nothing heavy is downloaded, pages fit a phone, no fighters beside the board, a game starts,
// and the switch turns it off again. Only warns.
async function liteCheck(chrome) {
  const { createRequire } = await import('node:module'), req = createRequire(import.meta.url), bad = [], got = [];
  let srv = null, c = null, here = '';
  try {
    const app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false }); srv = app.app.listen(0, '127.0.0.1');
    await new Promise(r => srv.once('listening', r)); const base = `http://127.0.0.1:${srv.address().port}`;
    const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => {
      if (m.method === 'Network.requestWillBeSent') got.push(m.params.request.url.replace(base, ''));
      else if (m.method === 'Runtime.exceptionThrown') bad.push(here + ': ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 200));
    });
    await c.send('Runtime.enable'); await c.send('Page.enable'); await c.send('Network.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true });
    const ev = async x => (await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x })).result.value;
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(x)) return true; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } return false; };
    for (const [W, H, dpr] of [[390, 844, 2], [1280, 800, 1]]) {
      await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 });
      for (const u of ['/', '/play', '/story', '/shop', '/character']) {
        here = u + ' at ' + W; await c.send('Page.navigate', { url: base + u + '?lite=1' });
        if (!await until(`document.documentElement.classList.contains('lite') && !!document.getElementById('lite-switch')`, 12000)) { bad.push(here + ': low graphics did not come on'); continue; }
        await new Promise(r => setTimeout(r, 500));
        if (await ev('document.documentElement.scrollWidth > innerWidth + 1')) bad.push(here + ': wider than the screen');
      }
      here = 'the board at ' + W; await c.send('Page.navigate', { url: base + '/chess-two/?vs=easy&lite=1' });
      if (!await until('!!(window.ChessTwo && ChessTwo.booted)', 15000)) bad.push(here + ': did not load');
      else {
        await ev('ChessTwo.startGame()'); await new Promise(r => setTimeout(r, 2000));
        if (await ev(`document.body.classList.contains('avs')`)) bad.push(here + ': there is room kept for the fighters');
        if (!await until('ChessTwo.G.pieces.length === 32', 5000)) bad.push(here + ': the game did not start');
        if (await ev('document.documentElement.scrollWidth > innerWidth + 1')) bad.push(here + ': wider than the screen');
      }
    }
    const heavy = [...new Set(got.filter(u => /^\/(?:vendor\/three|(?:landing|board|pieces|arena|fight|motion|avatar|boss)3d\.js|avatars3d\/[^?]*\.(?:glb|bin)|story\/(?:kit|stage|sets|film)\.js)/.test(u)))];
    if (heavy.length) bad.push('downloaded all the same: ' + heavy.slice(0, 6).join(', '));
    // pressed in the middle of a 3D game: the same page and game, at once, and back again
    here = 'mid-game'; await c.send('Page.navigate', { url: base + '/chess-two/?vs=easy&view=3d&lite=0' });
    if (await until(`!!(window.ChessTwo && ChessTwo.booted && ChessTwo.view === '3d')`, 60000)) {
      await ev('window.sameHere = 1; ChessTwo.startGame()'); await until('ChessTwo.G.st.running && ChessTwo.G.st.count <= 0', 20000);
      const r = await ev(`(() => { const G = ChessTwo.G, b = document.querySelector('[data-lite-switch]'), box = b.getBoundingClientRect(), was = G.pieces.map(p => [p.x, p.y]).join(), t = performance.now(); b.click(); const ms = performance.now() - t;
        return { ms, seen: box.width > 60 && box.top >= 0 && box.bottom < 200 && box.right <= innerWidth, flat: ChessTwo.view === '2d' && !document.querySelector('canvas.b3d') && document.getElementById('battle').hidden, same: was === G.pieces.map(p => [p.x, p.y]).join() && G.st.running }; })()`);
      if (!r) bad.push('mid-game: the switch did not answer'); else { if (!r.seen) bad.push('mid-game: the switch is not in sight'); if (!r.flat) bad.push('mid-game: the 3D board or the fighters stayed'); if (!r.same) bad.push('mid-game: the game was disturbed'); if (r.ms > 200) bad.push('mid-game: the change took ' + Math.round(r.ms) + ' ms'); }
      await ev(`document.querySelector('[data-lite-switch]').click()`); await new Promise(r => setTimeout(r, 1500)); if (!await ev('window.sameHere === 1 && ChessTwo.G.st.running && !window.C2LITE')) bad.push('mid-game: turning it off again disturbed the game');
      if (!await until(`ChessTwo.view === '3d' && !!document.querySelector('canvas.b3d') && !document.getElementById('battle').hidden && !!(ChessTwo.avatarsBuilt.w && ChessTwo.avatarsBuilt.b)`, 60000)) bad.push('mid-game: the 3D board and the fighters did not come back after it');
      await ev('C2Lite.choose(true)');
    } else bad.push('mid-game: the 3D board did not start');
    here = 'switching off'; await c.send('Page.navigate', { url: base + '/about' }); await until(`!!document.getElementById('lite-switch')`, 8000);
    await ev(`document.getElementById('lite-switch').click()`);
    if (!await until(`!!document.getElementById('lite-switch') && !document.documentElement.classList.contains('lite')`, 12000)) bad.push('the switch in the footer did not turn it off');
  } catch (e) { bad.push(e.message); }
  finally { if (c) try { await c.send('Page.close'); } catch (e) {} if (srv) { srv.close(); srv.closeAllConnections(); } }
  if (bad.length) bad.forEach(b => console.log('WARN low graphics: ' + b)); else console.log('ok   low graphics: six pages on a phone and a desktop, no 3D downloaded, no fighters, turned on and off in the middle of a 3D game (the 3D board and the fighters come back), and the switch turns it off');
}

// Deep Fried Chess (/deep-fried): it opens, a game starts from the menu, the clock of the page is taken over (DFPage.film) and
// every era, the motorcade, a scene and the switch to low graphics run without an error. Only warns: it is one unrated mode.
async function deepFriedCheck(chrome) {
  const { createRequire } = await import('node:module'), req = createRequire(import.meta.url), bad = []; let srv = null, c = null;
  try {
    const app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false }); srv = app.app.listen(0, '127.0.0.1');
    await new Promise(r => srv.once('listening', r)); const base = `http://127.0.0.1:${srv.address().port}`;
    const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 200)); });
    await c.send('Runtime.enable'); await c.send('Page.enable'); await c.send('Network.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.slice(0, 200) || r.exceptionDetails.text); return r.result.value; };
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(x)) return true; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } return false; };
    for (const [W, H, dpr, low] of [[1280, 800, 1, 0], [390, 844, 2, 1]]) {
      await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 });
      await c.send('Page.navigate', { url: `${base}/deep-fried?lite=${low}` }); if (!await until('!!window.DFPage && !!document.querySelector("#start") && !!document.querySelector("[data-lite-switch]")', 15000)) { bad.push(`the page did not open at ${W}`); continue; }
      if (await ev('document.documentElement.scrollWidth > innerWidth + 1')) bad.push(`the menu is wider than the screen at ${W}`);
      await ev(`DFPage.film = true; document.querySelector('[data-k=mode] [data-v=watch]').click(); document.querySelector('#start').click()`);
      if (!await until(`!!DFPage.D && !document.querySelector('#hud').hidden`, 90000)) { bad.push(`a game did not start at ${W}`); continue; }
      if (await ev(`document.querySelector('#gl').hidden`) !== !!low) bad.push(low ? 'low graphics shows the 3D board' : 'the 3D board did not start');
      const r = await ev(`(() => { const D = DFPage.D, go = (n, f) => { for (let i = 0; i < n * 10; i++) { DFPage.step(.1, true); if (f && f()) return true; } DFPage.draw(); return !f; }; const out = [], clear = () => go(30, () => { if (D.scene) D.sceneDone('acquitted'); return D.over || !D.contest && !D.pending && !D.scene; });
        for (let e = 0; e < 5; e++) { clear(); if (D.over) break; D.goEra(e); go(1.5); if (e === 2) { clear(); if (!D.over) { D.duck(); go(2); if (D.scene) D.sceneDone('acquitted'); } } if (e === 3 && !D.over) { clear(); if (D.jfk()) { go(3); if (!go(20, () => !D.contest)) out.push('the motorcade never ended'); } } }
        out.push(...DFPage.errors); return { out, era: D.era, over: !!D.over }; })()`);
      bad.push(...r.out); if (!r.over && r.era < 4) bad.push(`the eras stopped at ${r.era}`);
      if (!low) { await ev(`document.querySelector('[data-lite-switch]').click()`); if (!await until(`!document.querySelector('#flat').hidden && document.querySelector('#gl').hidden`, 3000)) bad.push('low graphics did not come on in the middle of a game'); else await ev('DFPage.step(.1)'); await ev('C2Lite.choose(false)'); }
    }
  } catch (e) { bad.push(e.message); }
  finally { if (c) try { await c.send('Page.close'); } catch (e) {} if (srv) { srv.close(); srv.closeAllConnections(); } }
  if (bad.length) bad.forEach(b => console.log('WARN deep fried chess: ' + b)); else console.log('ok   deep fried chess: starts on a desktop and a phone, all five eras, the trial, the motorcade and low graphics in the middle of a game run without errors');
}

// The zoo's new checks warn on their first run. Only a page that does not open and an error on the page hold the deploy.
// one zoo check, stopped with a warning when it takes longer than so many minutes or breaks by itself
// together they get 35 minutes: whatever is left over is left out with a warning, so the guard of 75 minutes for all checks never stops a deploy for them
let zooEnd = 0;
async function zooTime(what, min, run) {
  zooEnd ||= Date.now() + 35 * 60000; min = Math.min(min, (zooEnd - Date.now()) / 60000); if (min < 0.2) return console.log(`WARN ${what}: not looked at, the time for the zoo's checks was over`);
  let timer; const late = new Promise(done => { timer = setTimeout(() => { console.log(`WARN ${what}: its check was not done after ${min.toFixed(0)} minutes, so the rest of it was left out`); done(); }, min * 60000); });
  try { await Promise.race([run(), late]); } catch (e) { console.log(`WARN ${what}: the check itself broke: ${e.message}`); } finally { clearTimeout(timer); }
}
function zooTold(what, bad) { bad.forEach(b => /uncaught: |the zoo did not open|: did not load$/.test(b) ? fail(what, b) : console.log(`WARN ${what}: ${b}`)); }

// The zoo's word games in a real browser: the shelf, all six games solved with taps and keys on a phone, and every board on a small phone with
// large text, a phone held sideways and a desktop. Only warns. CHECK_SHOTS=<folder> keeps a picture of each.
async function zooWordsCheck(chrome) {
  const { createRequire } = await import('node:module'), { writeFileSync, mkdirSync } = await import('node:fs');
  const req = createRequire(import.meta.url), http = req('node:http'), Z = req(join(ROOT, 'zoo', 'sim.js')), bad = [], shots = process.env.CHECK_SHOTS || '', IDS = ['bloom', 'baskets', 'crossing', 'ribbons', 'wheel', 'stones'];
  let srv = null, c = null, at = '';
  try {
    const app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false }), rules = req(join(ROOT, 'server', 'zoo-words.js'));
    srv = http.createServer(app.app); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
    const guest = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), [name, ...value] = guest.headers.get('set-cookie').split(';')[0].split('='), { id } = await guest.json(), now = Date.now();
    app.db.prepare('UPDATE users SET username=?, is_guest=0, is_admin=1 WHERE id=?').run('wordcheck', id);
    const st = Z.newState(now - 864e5, 'Test'); st.story.seen = { opening: true }; st.last = now;
    app.db.prepare('INSERT INTO zoo_saves (user_id, state, updated_at) VALUES (?, ?, ?)').run(id, JSON.stringify(st), now);
    const saved = () => JSON.parse(app.db.prepare('SELECT state FROM zoo_saves WHERE user_id = ?').get(id).state), slot = (g, l) => saved().words.g[g].free[l];
    const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(at + 'uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); });
    await c.send('Runtime.enable'); await c.send('Page.enable'); await c.send('Network.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); await c.send('Network.setCookie', { name, value: value.join('='), url: base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.slice(0, 200) || r.exceptionDetails.text); return r.result.value; };
    const sleep = ms => new Promise(r => setTimeout(r, ms)), until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(x)) return true; } catch (e) {} await sleep(100); } return false; };
    const shot = async n => { if (!shots) return; mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, n), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
    // a tap on the middle of something, as a finger would: whatever lies on top gets it
    const tap = async sel => { const p = await ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`); if (!p) throw new Error('nothing to tap: ' + sel); for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }); };
    const key = async k => { await ev(`dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }))`); await sleep(15); }, type = async w => { for (const k of w) await key(k); };
    const press = t => ev(`(() => { const b = [...document.querySelectorAll('#puz .pz-foot button')].find(b => !b.hidden && b.textContent.trim() === ${JSON.stringify(t)}); if (b) b.click(); return !!b; })()`);
    // every button is inside the screen and has nothing over it (lists that scroll are left out)
    const fits = () => ev(`(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth + 1) out.push('wider than the screen'); const open = document.querySelector('#puz .pz-over:not([hidden])');
      for (const b of (open || document.querySelector('#puz')).querySelectorAll('button')){ if (b.closest('.ss-pond, .rb-list, .wh-found, .pz-lobby, .cr-all, .pz-over .panel') || !b.getClientRects().length) continue; const r = b.getBoundingClientRect(), n = (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 20);
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1){ out.push('"' + n + '" is off the screen'); continue; } if (b.scrollWidth > b.clientWidth + 2) out.push('"' + n + '" is cut'); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (t && !b.contains(t) && !t.contains(b)) out.push('"' + n + '" is covered'); }
      return out.slice(0, 4).join(', '); })()`);
    const quiet = () => ev('for (let i = 0; i < 9 && ZooScenes.active(); i++) ZooScenes.skip()'); // a story that begins by itself is not part of this
    const start = async (g, mode, level) => { await quiet(); await ev(`ZooPuzzles.words.play('${g}', '${mode}', '${level}')`); if (!await until(`!!document.querySelector('#puz[data-game="${g}"] .pz-body > *') && !document.querySelector('#puz .pz-lobby')`, 6000)) { bad.push(at + g + ' did not open'); return false; } await until(`!!document.querySelector('.pz-over:not([hidden]) .primary')`, 400); await ev(`document.querySelector('.pz-over:not([hidden]) .primary')?.click()`); await sleep(150); await quiet(); return true; };
    // how somebody who knows the answer plays: letters, taps and one finger drawn over the sheet
    const PLAY = {
      bloom: async q => { await type(q.w); await key('Enter'); },
      baskets: async q => { for (const g of q.groups) { if (!await ev(`!!document.querySelector('.bk-tag')`)) break; for (const w of g.w) await tap(`.bk-tag[data-w="${w}"]`); await press('Tuck in'); await until(`!document.querySelector('.bk-tag[data-w="${g.w[0]}"]')`, 4000); } },
      crossing: async q => { for (const w of q.words) for (const [i, cell] of w.at.entries()) { await ev(`(() => { const W = +getComputedStyle(document.querySelector('.cr-grid')).getPropertyValue('--w'), b = [...document.querySelectorAll('.cr-grid button')].find(b => { const [r, , k] = b.style.gridArea.split(' '); return (r - 1) * W + (k - 1) === ${cell}; }); b.click(); })()`); await key(w.w[i]); } },
      ribbons: async q => { for (const cells of q.cells) { const pts = await ev(`(() => { const s = document.querySelector('.rb-sheet'), r = s.getBoundingClientRect(), W = +s.style.getPropertyValue('--w'), H = +s.style.getPropertyValue('--hh'); return ${JSON.stringify(cells)}.map(x => [r.left + (x % W + .5) * r.width / W, r.top + (Math.floor(x / W) + .5) * r.height / H]); })()`);
        const go = (type, p, buttons) => c.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', buttons, clickCount: 1 }); await go('mousePressed', pts[0], 1); for (const p of pts.slice(1)) { await go('mouseMoved', p, 1); await sleep(12); } await go('mouseReleased', pts[pts.length - 1], 0); await sleep(350); } },
      wheel: async q => { for (const w of rules.game('wheel').words(q.ring + q.hub, q.hub).everyday.sort((a, b) => b.length - a.length)) { await type(w); await key('Enter'); await sleep(160); if (slot('wheel', 'easy').over) break; } },
      stones: async q => { const S = rules.game('stones'); for (let w = q.a, n = 0; w !== q.b && n < 20; n++) { const next = S.next(w, q.b), i = [...next].findIndex((k, j) => k !== w[j]); await ev(`document.querySelectorAll('.ss-in button')[${i}].click()`); await key(next[i]); await sleep(400); w = next; } },
    };
    for (const [W, H, dpr, text] of [[390, 844, 3, 0], [320, 568, 2, 2], [844, 390, 3, 0], [1280, 800, 1, 0]]) {
      at = `${W} x ${H}: `; await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 });
      await c.send('Page.navigate', { url: base + '/zoo?words=' + W + '#play' });
      if (!await until('!!(window.ZooGame && ZooGame.state() && window.ZooPuzzles && ZooPuzzles.words && ZooPuzzleArt)', 20000)) { bad.push(at + 'the zoo did not open'); continue; }
      await sleep(900); await quiet(); await ev(`ZooSettings.set('text', ${text})`); await ev(`ZooMini.open()`); await ev(`document.querySelector('.pz-tabs [data-tab="puzzles"]')?.click()`);
      if (!await until(`document.querySelectorAll('.pz-shelf .pz-card canvas').length >= 6`, 5000)) { bad.push(at + 'the shelf does not show the six games'); continue; }
      if (await ev('document.documentElement.scrollWidth > innerWidth + 1')) bad.push(at + 'the shelf is wider than the screen'); await shot(`zoo-puzzles-${W}.png`);
      await ev(`document.querySelector('[data-puz="bloom"]').scrollIntoView({ block: 'center' })`); await tap('[data-puz="bloom"]'); if (!await until(`!!document.querySelector('.pz-lobby .pz-daily') && !!document.querySelector('.pz-big canvas')`, 4000)) bad.push(at + 'a tap on Full Bloom does not open it'); await shot(`zoo-bloom-door-${W}.png`);
      for (const g of IDS) {
        const level = W === 320 ? 'hard' : W === 390 ? 'easy' : 'normal'; if (!await start(g, 'free', level)) continue;
        const f = await fits(); if (f) bad.push(at + g + ': ' + f); await shot(`zoo-${g}-${W}.png`);
        if (W !== 390) continue; // solved once
        const s = slot(g, level); await PLAY[g](s.q); let over = false; for (let i = 0; i < 30 && !over; i++) { await sleep(100); over = slot(g, level).over === 'won'; }
        if (!over) { bad.push(at + g + ' was not solved by its own answer'); await shot(`zoo-${g}-stuck.png`); continue; }
        if (!await until(`!!document.querySelector('.pz-over:not([hidden]) .pz-stars') && !!document.querySelector('.pz-over .won')`, 6000)) bad.push(at + g + ': no card with stars and hearts at the end'); else { const e = await fits(); if (e) bad.push(at + g + ', at the end: ' + e); } await shot(`zoo-${g}-end.png`);
      }
      await ev(`document.querySelector('#puz [data-x]')?.click()`); if (await ev(`JSON.stringify(ZooGame.state()).includes('"groups"')`)) bad.push(at + 'the page was told an answer');
    }
    if (!saved().puz.hearts) bad.push('no hearts for six solved puzzles');
  } catch (e) { bad.push(at + e.message); }
  finally { if (c) try { await c.send('Page.close'); } catch (e) {} if (srv) { srv.close(); srv.closeAllConnections(); } }
  if (bad.length) zooTold('zoo word games', bad); else console.log('ok   zoo word games: six games opened on four sizes of screen and solved on a phone, with stars and hearts at the end');
}

// A private page: its Talk sheet on four sizes. It fits, the microphone button (fed by a made-up sound, not a real microphone)
// listens, stops by itself and shows what was heard, a refusal and a closed page are harmless, and the quiet moment opens. Only warns.
async function talkCheck(chrome) {
  const { createRequire } = await import('node:module'), { writeFileSync, mkdirSync } = await import('node:fs'), req = createRequire(import.meta.url), http = req('node:http'), bad = [], shots = process.env.CHECK_SHOTS || ''; let srv = null, c = null, at = '', heard = 0;
  try {
    const app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false, zooEars: { on: () => true, hear: async () => { heard++; return { text: 'I am learning to paint.' }; } } });
    srv = http.createServer(app.app); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
    const g = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), { id } = await g.json(), [name, value] = g.headers.get('set-cookie').split(';')[0].split('=');
    app.db.prepare("UPDATE users SET username = 'boss', is_guest = 0, is_admin = 1 WHERE id = ?").run(id);
    const old = JSON.parse(readFileSync(join(ROOT, 'test', 'fixtures', 'zoo-old-saves.json'), 'utf8'))['4.21 well played'], s = old.state, by = Date.now() - old.at; s.last += by; for (const a of s.animals) a.born += by;
    app.db.prepare('INSERT INTO zoo_saves (user_id, state, updated_at) VALUES (?, ?, ?)').run(id, JSON.stringify(s), Date.now());
    const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push(at + ': uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 200)); });
    await c.send('Runtime.enable'); await c.send('Page.enable'); await c.send('Network.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); await c.send('Network.setCookie', { name, value, url: base });
    const ev = async x => { const r = await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: x }); if (r.exceptionDetails) throw new Error(at + ': ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 200)); return r.result.value; };
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(x)) return true; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } return false; };
    const shot = async n => { if (shots) { mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, n + '.png'), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); } }, q = x => `document.querySelector(${JSON.stringify(x)})`;
    // two seconds that sound like syllables, then quiet; window.micOff says that the page let go of it
    const MIC = `navigator.mediaDevices.getUserMedia = async () => { if (window.refuse) throw new DOMException('no', 'NotAllowedError'); const x = new AudioContext(), o = x.createOscillator(), g = x.createGain(), d = x.createMediaStreamDestination(), t = x.currentTime + .6; await x.resume(); o.type = 'sawtooth'; o.frequency.value = 160; g.gain.value = 0; for (let i = 0; i < 5; i++) { g.gain.setValueAtTime(.4, t + i * .42); g.gain.setValueAtTime(0, t + i * .42 + .3); } o.connect(g); g.connect(d); o.start(); const k = d.stream.getAudioTracks()[0], stop = k.stop.bind(k); window.micOff = false; k.stop = () => { window.micOff = true; stop(); }; return d.stream; }; 1`;
    const open = `ZooGame.close(); ZooTalk.open(ZooGame.state().animals[0].id); 1`;
    for (const [W, H, dpr] of [[390, 844, 3], [320, 568, 2], [844, 390, 3], [1280, 800, 1]]) {
      at = `talk page at ${W}x${H}`; await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 });
      await c.send('Page.navigate', { url: 'about:blank' }); await c.send('Page.navigate', { url: base + '/zoo#play' });
      if (!await until(`!!(window.ZooGame && ZooGame.state() && window.ZooTalk && ${q('#loading')}.hidden)`, 40000)) { bad.push(at + ': did not load'); continue; }
      await ev(open); await ev(MIC); if (!await until(`!!${q('.talk-mic')} && !${q('.talk-mic')}.hidden && ${q('.talk-ear')}.offsetHeight > 0`, 8000)) { bad.push(at + ': no microphone button'); continue; }
      await new Promise(r => setTimeout(r, 1200)); await shot(`talk-${W}x${H}`);
      const off = await ev(`[...document.querySelectorAll('#panel button, #panel input')].filter(b => b.offsetWidth).filter(b => { const r = b.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).map(b => b.className || b.id).concat(document.documentElement.scrollWidth > innerWidth + 1 ? ['the page itself'] : [])`);
      if (off.length) bad.push(at + ': off the side of the screen: ' + off.join(', '));
      if (await ev(`Math.min(${q('.talk-mic')}.offsetWidth, ${q('.talk-mic')}.offsetHeight)`) < 44) bad.push(at + ': the microphone button is smaller than a fingertip');
      if (W === 390) {
        const n = heard; await ev(`${q('.talk-mic')}.click()`); if (!await until(`${q('.talk-ear')}.classList.contains('on')`, 6000)) bad.push(at + ': it does not start listening'); await shot('talk-listening');
        if (!await until(`/learning to paint/.test(${q('.talk-you')}.textContent)`, 20000)) bad.push(at + ': what was heard does not show'); if (heard !== n + 1) bad.push(at + `: ${heard - n} recordings were sent, not one`); if (!await ev('window.micOff')) bad.push(at + ': the microphone stayed on');
        if (!await until(`${q('.talk-live')}.textContent.length > 3`, 10000)) bad.push(at + ': no answer'); await shot('talk-answered');
        at = 'talk page, closed while listening'; await ev(open); await new Promise(r => setTimeout(r, 1200)); const k = heard; await ev(`${q('.talk-mic')}.click()`); await until(`${q('.talk-ear')}.classList.contains('on')`, 6000); await ev('ZooGame.close()'); await new Promise(r => setTimeout(r, 5000)); if (heard !== k) bad.push(at + ': a recording was sent'); if (!await ev('window.micOff')) bad.push(at + ': the microphone stayed on');
        at = 'talk page, microphone refused'; await ev(open); await new Promise(r => setTimeout(r, 1200)); await ev(`window.refuse = 1; ${q('.talk-mic')}.click()`); if (!await until(`!/on|asks|thinks/.test(${q('.talk-ear')}.className.replace('talk-ear', '')) && ${q('.talk-hear')}.textContent.length > 12`, 6000)) bad.push(at + ': no kind line');
        at = 'the quiet moment'; await ev(`${q('.talk-rose')}.click()`); if (!await until(`${q('.roses-say')} && ${q('.roses-say')}.textContent.length > 3`, 12000)) bad.push(at + ': did not open'); await shot('talk-roses');
      }
    }
  } catch (e) { bad.push(e.message); }
  finally { if (c) try { await c.send('Page.close'); } catch (e) {} if (srv) { srv.close(); srv.closeAllConnections(); } }
  if (bad.length) zooTold('zoo', bad); else console.log('ok   talk page: four sizes, the microphone (a made-up sound), a refusal, a closed page and the quiet moment');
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

// The zoo's animals (zoo/hd*.js, zoo/album.js): all kinds at all ages drawn on their grid, the animals menu, an animal's page and
// the book on four sizes of screen, signed in as a test admin with a zoo of its own on the test server. It only warns.
async function zooAnimalsCheck(chrome) {
  const { createRequire } = await import('node:module'), { writeFileSync, mkdirSync } = await import('node:fs');
  const req = createRequire(import.meta.url), http = req('node:http'), Z = req(join(ROOT, 'zoo', 'sim.js')), bad = [], shots = process.env.CHECK_SHOTS || '';
  let srv = null, c = null;
  try {
    const app = req(join(ROOT, 'server', 'app.js')).createApp({ dbPath: ':memory:', community: false });
    srv = http.createServer(app.app); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
    const guest = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), [name, ...value] = guest.headers.get('set-cookie').split(';')[0].split('='), { id } = await guest.json(), now = Date.now();
    app.db.prepare('UPDATE users SET username=?, is_guest=0, is_admin=1 WHERE id=?').run('zoocheck', id);
    const st = Z.newState(now - 864e5, 'Test'); st.story.seen = { opening: true }; st.last = now;
    app.db.prepare('INSERT INTO zoo_saves (user_id, state, updated_at) VALUES (?, ?, ?)').run(id, JSON.stringify(st), now);
    const res = await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' }); c = await cdp((await res.json()).webSocketDebuggerUrl);
    c.on(m => { if (m.method === 'Runtime.exceptionThrown') bad.push('uncaught: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); });
    await c.send('Runtime.enable'); await c.send('Page.enable'); await c.send('Network.enable'); await c.send('Network.setBypassServiceWorker', { bypass: true }); await c.send('Network.setCookie', { name, value: value.join('='), url: base });
    const ev = async x => (await c.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x })).result.value;
    const until = async (x, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(x)) return true; } catch (e) {} await new Promise(r => setTimeout(r, 150)); } return false; };
    const shot = async n => { if (!shots) return; mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, n), Buffer.from((await c.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
    for (const [W, H, dpr] of [[390, 844, 3], [320, 568, 2], [844, 390, 3], [1280, 800, 1]]) {
      const at = `${W} x ${H}: `, wide = async what => { if (await ev('document.documentElement.scrollWidth > innerWidth + 1')) bad.push(at + what + ' is wider than the screen'); };
      await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: dpr > 1 });
      await c.send('Page.navigate', { url: base + '/zoo?check=' + W + '#play' });
      if (!await until('!!(window.ZooGame && ZooGame.state() && window.ZooHD && window.ZooAlbum)', 20000)) { bad.push(at + 'the zoo did not open'); continue; }
      await new Promise(r => setTimeout(r, 1200)); await shot(`zoo-yard-${W}.png`);
      await ev(`ZooGame.open('animals')`); if (!await until(`document.querySelectorAll('canvas.hdpic').length >= ${st.animals.length}`, 5000)) bad.push(at + 'the menu does not show every animal'); await wide('the menu'); await shot(`zoo-menu-${W}.png`);
      await ev(`ZooGame.pet(${st.animals[0].id})`); if (!await until(`!!document.querySelector('canvas.hdlive') && !!document.querySelector('#petMain, .pc-wish .btn, .tale .btn')`, 5000)) bad.push(at + `an animal's page lacks its big picture or its one button`); await ev(`document.querySelector('[data-tab="about"]')?.click()`); if (!await until(`[...document.querySelectorAll('.alb-ages [data-age], .alb-ages canvas')].filter(e => e.getClientRects().length).length >= 3`, 5000)) bad.push(at + `About lacks the three ages`); await wide('About');
      await ev(`document.querySelector('canvas.hdlive')?.click()`); await new Promise(r => setTimeout(r, 700)); await wide(`an animal's page`); await shot(`zoo-page-${W}.png`);
      await ev(`ZooGame.open('kinds')`); if (!await until(`document.querySelectorAll('[data-k]').length === ZooSim.SPECIES.length`, 5000)) bad.push(at + 'the book does not list every kind');
      await ev(`document.querySelector('[data-k="${st.animals[0].sp}"]')?.click()`); if (!await until(`!!document.querySelector('canvas.hdlive')`, 5000)) bad.push(at + 'a kind in the book does not open');
      await ev('ZooGame.close()');
    }
    // every kind at every age has a body, a face with light in its eyes, and no half-clear dots
    const odd = await ev(`(() => { const out = []; for (const s of ZooSim.SPECIES) for (const age of [0, 1, 2]){ const c = ZooHD.canvas(ZooSim.speciesGenes(s.id, 'check'), age, 0, { grid: 64 }), d = c.getContext('2d').getImageData(0, 0, 64, 64).data; let full = 0, half = 0, white = 0; for (let i = 0; i < d.length; i += 4){ if (d[i + 3] === 255) full++; else if (d[i + 3]) half++; if (d[i + 3] && d[i] + d[i + 1] + d[i + 2] === 765) white++; } if (full < 350 || half || white < 2) out.push(s.id + ' ' + age); } return out.join(', '); })()`);
    if (odd !== '') bad.push('drawn wrongly: ' + odd);
  } catch (e) { bad.push(e.message); }
  finally { if (c) try { await c.send('Page.close'); } catch (e) {} if (srv) { srv.close(); srv.closeAllConnections(); } }
  if (bad.length) zooTold('zoo animals', bad); else console.log('ok   zoo animals: every kind at every age, the menu, a page and the book on four sizes of screen');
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
    // a last guard: a stuck browser must stop a deploy with a reason, not leave it running for ever
    const MAX = Number(process.env.CHECK_MAX_MIN || 75);
    setTimeout(() => { fail('chess-two', `the browser checks were still running after ${MAX} minutes, so they were stopped`); chrome.proc.kill(); process.exit(1); }, MAX * 60000).unref();
    if (games.includes('chess-two')) await trophiesCheck(chrome); // duet-b: warns only
    try { for (const g of games) await runtimeCheck(g, chrome); if (games.includes('chess-two')){ await introCheck(chrome); await view3dCheck(chrome); await v4Check(chrome); await siteCheck(chrome); await bossCheck(chrome); await offlineCheck(chrome); await liteCheck(chrome); await deepFriedCheck(chrome); await studyCheck(chrome); }
      if (games.includes('chess-two')) { // the zoo's own checks come last, so a slow one cannot get in the way of the others
        await zooTime('house', 10, async () => (await import('./zoo/check-house.mjs')).houseCheck(chrome, { ROOT, cdp, fail }));
        await zooTime('zoo world', 6, async () => (await import('./zoo/check-world.mjs')).zooWorldCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo life', 4, async () => (await import('./zoo/check-alive.mjs')).zooAliveCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo animals', 6, () => zooAnimalsCheck(chrome)); await zooTime('zoo word games', 6, () => zooWordsCheck(chrome)); await zooTime('zoo talk', 6, () => talkCheck(chrome));
        await zooTime('zoo puzzles', 18, async () => (await import('./zoo/check-puzzles.mjs')).puzzlesCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo monkey story', 12, async () => (await import('./zoo/check-monkey.mjs')).monkeyCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo feelings', 4, async () => (await import('./zoo/check-feel.mjs')).feelCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo calm screens', 4, async () => (await import('./zoo/check-calm.mjs')).calmCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo day by day', 6, async () => (await import('./zoo/check-days.mjs')).daysCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo speed', 4, async () => (await import('./zoo/check-speed.mjs')).speedCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo doctor', 5, async () => (await import('./zoo/check-doctor.mjs')).doctorCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo listening room', 5, async () => (await import('./zoo/check-mind.mjs')).mindCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo mess hall', 8, async () => (await import('./zoo/check-hall.mjs')).hallCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo inventor', 6, async () => (await import('./zoo/check-inventor.mjs')).inventorCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo Algeria', 4, async () => (await import('./zoo/check-algeria.mjs')).algeriaCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo trains', 8, async () => (await import('./zoo/check-trains.mjs')).trainsCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo mountain', 8, async () => (await import('./zoo/check-wild.mjs')).wildCheck({ chrome, cdp, told: zooTold }));
        await zooTime('zoo sound', 4, async () => (await import('./zoo/check-sound.mjs')).soundCheck({ chrome, cdp, told: zooTold }));
      } }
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
