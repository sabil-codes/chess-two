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
    '--no-first-run', '--no-default-browser-check', '--mute-audio', '--window-size=1280,900',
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
    try { for (const g of games) await runtimeCheck(g, chrome); }
    finally { chrome.proc.kill(); setTimeout(() => rmSync(chrome.prof, { recursive: true, force: true }), 500); }
  }
}
process.exit(failed ? 1 : 0);
