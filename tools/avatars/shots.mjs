#!/usr/bin/env node
// Before/after pictures of the 3D players: serves the repository and photographs tools/avatars/lab.html in Chrome.
//   CHROME_PATH=... node tools/avatars/shots.mjs <out dir> [only-name ...]
// Needs playwright (global install is fine) and a Chrome; the pictures are the site's own drawing code, nothing faked.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), OUT = resolve(process.argv[2] || 'shots'), ONLY = process.argv.slice(3);
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(join(process.env.NODE_PATH || '/usr/local/lib/node_modules', 'playwright')); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.bin': 'application/octet-stream', '.json': 'application/json' };
const srv = createServer(async (rq, rs) => { try { const p = join(ROOT, decodeURIComponent(new URL(rq.url, 'http://x').pathname)); if (!p.startsWith(ROOT)) throw 0; const b = await readFile(p); rs.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); rs.end(b); } catch { rs.writeHead(404); rs.end(); } });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
export const SHOTS = [
  ['magnum-face', 'mode=single&who=magnum&zoom=1&w=500&h=500'], ['checkcaru-closeup', 'mode=single&who=checkcaru&zoom=1&w=1100&h=1100'], ['checkcaru-blink', 'mode=single&who=checkcaru&zoom=1&w=1100&h=1100&blink=1'], ['magnum-blink', 'mode=single&who=magnum&zoom=1&w=1100&h=1100&blink=1'], ['magnum-half', 'mode=single&who=magnum&zoom=1&w=1100&h=1100&blink=.5&yaw=.35'], ['magnum-open', 'mode=single&who=magnum&zoom=1&w=1100&h=1100&blink=0&yaw=-.35&pitch=.15'], ['checkcaru-face', 'mode=single&who=checkcaru&zoom=1&w=500&h=500'],
  ['normie-f-face', 'mode=single&who=t1-f&zoom=1&w=500&h=500&hair=long'], ['chud-m-face', 'mode=single&who=t0-m&zoom=1&w=500&h=500'],
  ['magnum-body', 'mode=single&who=magnum&w=420&h=640'], ['checkcaru-body', 'mode=single&who=checkcaru&w=420&h=640'],
  ['master-nb-body', 'mode=single&who=t3-nb&w=420&h=640'], ['danny-body', 'mode=single&who=danny&w=420&h=640'], ['ray-body', 'mode=single&who=ray&w=420&h=640'],
  ['battle-desktop', 'mode=battle&near=t2-m&far=checkcaru&w=380&h=640&secs=3'], ['battle-phone', 'mode=battle&near=t1-f&far=magnum&w=780&h=440&secs=3'],
  ['battle-desktop-hit', 'mode=battle&near=t2-m&far=checkcaru&w=380&h=640&secs=2.15']
];
// the ring at each quality level (phones start at 2, weak computers end at 0)
for (const n of [0, 1, 2, 3]) SHOTS.push(['battle-phone-q' + n, 'mode=battle&near=t1-f&far=magnum&w=780&h=440&secs=3&q=' + n], ['battle-desktop-hit-q' + n, 'mode=battle&near=t2-m&far=checkcaru&w=380&h=640&secs=2.15&q=' + n]);
await mkdir(OUT, { recursive: true });
const b = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, qs] of SHOTS) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  const pg = await b.newPage({ deviceScaleFactor: 1, viewport: { width: 1200, height: 1400 } }), errs = [];
  pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  const t0 = Date.now(); await pg.goto(`http://localhost:${port}/tools/avatars/lab.html?${qs}`);
  await pg.waitForFunction(() => document.title.startsWith('DONE'), null, { timeout: 240000 }).catch(() => errs.push('timed out'));
  await pg.screenshot({ path: join(OUT, name + '.png'), clip: await pg.evaluate(() => { const r = document.getElementById('c').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }), timeout: 120000 });
  console.log(name, ((Date.now() - t0) / 1000).toFixed(1) + 's', await pg.title(), errs.length ? 'ERRS: ' + errs.slice(0, 3).join(' | ') : '');
  await pg.close();
}
await b.close(); srv.close();
