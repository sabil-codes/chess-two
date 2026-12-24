// Runs tools/zoo/studio-batch.py against a stand-in for Imagination Studio, in a throwaway checkout and home folder.
// Not part of npm test (it needs python3 and ffmpeg):  node --test tools/zoo/standin.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

const ROOT = path.join(import.meta.dirname, '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zoo-art-'));
const open = [];
test.after(() => { for (const s of open){ s.close(); s.closeAllConnections(); } });
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const png = path.join(tmp, 'p.png'), flat = path.join(tmp, 'flat.png');
execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=1024x1024', '-frames:v', '1', png]);
execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=1024x1024', '-frames:v', '1', flat]);

// how: fail(n, prompt) answers for the n-th picture: 'failed', 'flat', 'refuse', 'half' or nothing
async function studio(how = () => null, opts = {}){
  const seen = [], jobs = new Map();
  const srv = http.createServer((q, r) => {
    let b = ''; q.on('data', d => b += d); q.on('end', () => {
      const send = (c, j) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(j)); }, u = q.url.split('?')[0];
      if (u === '/api/memory') return send(200, { headroom_mb: 90000 });
      if (u === '/api/jobs' && q.method === 'GET') return send(200, { jobs: opts.empty ? [] : [{ id: 'old', kind: 'still', status: 'done', finished_at: '2026-12-01', params: { prompt: 'a boat', negative_prompt: '', seed: 5, width: 512, height: 512, steps: 30, batch_size: 4, model: 'm1', init_image: 'secret.png' } }] });
      if (u === '/api/jobs'){
        const j = JSON.parse(b); seen.push(j); const what = how(seen.length, j);
        if (what === 'refuse') return send(422, { detail: 'steps out of range' });
        const id = 'j' + seen.length; jobs.set(id, { what, polls: 0 }); if (opts.onJob) opts.onJob(seen.length);
        return send(200, { id, status: 'queued' });
      }
      const m = /^\/api\/jobs\/(j\d+)$/.exec(u);
      if (m){ const j = jobs.get(m[1]); if (++j.polls < 2) return send(200, { id: m[1], status: 'running' }); return j.what === 'failed' ? send(200, { id: m[1], status: 'failed', error: 'out of paint' }) : send(200, { id: m[1], status: 'done', outputs: [`out/${j.what === 'flat' ? 'flat' : 'p'}.png`] }); }
      if (u.startsWith('/files/')) return r.end(fs.readFileSync(u.includes('flat') ? flat : png));
      send(404, {});
    });
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  open.push(srv);
  return { srv, seen, url: `http://127.0.0.1:${srv.address().port}` };
}
let n = 0;
function checkout(){
  const dir = path.join(tmp, 'c' + ++n), home = path.join(tmp, 'h' + n); fs.mkdirSync(home);
  for (const d of ['zoo', 'tools/zoo', 'tools/art/studio-art.py']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
  for (const f of fs.readdirSync(path.join(dir, 'zoo/art'))) if (/\.(webp|jpg)$/.test(f)) fs.rmSync(path.join(dir, 'zoo/art', f));
  const git = (...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).trim();
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'start');
  return { dir, home, git, art: () => fs.readdirSync(path.join(dir, 'zoo/art')).filter(f => f !== 'README').sort() };
}
function run(c, url, args = [], onStart){
  return new Promise(done => {
    const p = spawn('python3', [path.join(c.dir, 'tools/zoo/studio-batch.py'), ...args], { cwd: c.dir, env: { ...process.env, HOME: c.home, STUDIO_URL: url, ART_POLL: '0.01', ZOO_ART_QUIET: '1' } });
    let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', code => done({ code, out })); if (onStart) onStart(p);
  });
}
// a short list of animals, so each run is a few seconds
function few(c, k){ const f = path.join(c.dir, 'tools/zoo/manifest.js'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('Z.SPECIES.map(', `Z.SPECIES.slice(0, ${k}).map(`)); c.git('commit', '-qam', 'few'); }

test('paints everything once, keeps the settings, lists, saves, and does nothing the second time', async () => {
  const c = checkout(), s = await studio(); few(c, 2);
  const a = await run(c, s.url); assert.equal(a.code, 0, a.out);
  assert.equal(s.seen.length, 6); assert.deepEqual(c.art(), ['monkey-0.webp', 'monkey-1.webp', 'monkey-2.webp', 'otter-0.webp', 'otter-1.webp', 'otter-2.webp']);
  const p = s.seen[0].params;
  assert.match(p.prompt, /baby spider monkey/); assert.equal(p.steps, 30); assert.equal(p.batch_size, 1); assert.equal(p.width, 1024); assert.ok(!('init_image' in p), 'no reference picture');
  assert.match(fs.readFileSync(path.join(c.dir, 'zoo/art-list.js'), 'utf8'), /"otter-2":"webp"/);
  assert.equal(c.git('status', '--porcelain'), ''); assert.match(c.git('log', '-1', '--format=%s'), /6 pictures/);
  const b = await run(c, s.url); assert.equal(b.code, 0); assert.equal(s.seen.length, 6, 'nothing painted twice');
  // a species added later: only its pictures are made
  fs.writeFileSync(path.join(c.dir, 'tools/zoo/manifest.js'), fs.readFileSync(path.join(c.dir, 'tools/zoo/manifest.js'), 'utf8').replace(/slice\(0, 2\)/g, 'slice(0, 3)'));
  assert.equal((await run(c, s.url)).code, 0); assert.equal(s.seen.length, 9);
  s.srv.close();
});

test('stopped halfway: good pictures stay byte for byte, and the next run goes on', async () => {
  const c = checkout(); few(c, 2); let proc;
  const s = await studio(() => null, { onJob: k => { if (k === 3) setTimeout(() => proc.kill('SIGINT'), 5); } });
  const a = await run(c, s.url, [], p => { proc = p; });
  assert.equal(a.code, 130, a.out); assert.match(a.out, /Stopped by you/); assert.equal(c.art().length, 2);
  assert.equal(c.git('status', '--porcelain'), '', 'saved even when stopped');
  const before = c.art().map(f => fs.statSync(path.join(c.dir, 'zoo/art', f)).mtimeMs);
  const names = c.art(); s.srv.close();
  const s2 = await studio(); assert.equal((await run(c, s2.url)).code, 0); assert.equal(s2.seen.length, 4);
  assert.deepEqual(names.map(f => fs.statSync(path.join(c.dir, 'zoo/art', f)).mtimeMs), before);
  s2.srv.close();
});

test('redo: a failed try leaves the old picture; a good one replaces it and keeps a copy of the old', async () => {
  const c = checkout(); few(c, 1); let s = await studio(); await run(c, s.url); s.srv.close();
  const f = path.join(c.dir, 'zoo/art/monkey-0.webp'), old = fs.readFileSync(f);
  for (const bad of ['failed', 'flat', 'refuse']){ s = await studio(() => bad); const r = await run(c, s.url, ['redo', 'monkey-0']); assert.equal(r.code, 1, bad + r.out); assert.deepEqual(fs.readFileSync(f), old, bad); s.srv.close(); }
  s = await studio(); assert.equal((await run(c, s.url, ['redo', 'monkey-0'])).code, 0); s.srv.close();
  assert.equal(fs.readdirSync(path.join(c.home, 'ImaginationStudio-exports/zoo-portraits/replaced')).length, 1);
  assert.notEqual((await run(c, 'http://127.0.0.1:9', ['redo', 'nobody-0'])).code, 0);
});

test('trouble: one bad picture is skipped, a refusal at the start stops at once with the answer, a closed Studio says so', async () => {
  let c = checkout(); few(c, 2);
  let s = await studio(k => k === 2 ? 'failed' : null); let r = await run(c, s.url); s.srv.close();
  assert.equal(r.code, 0, r.out); assert.equal(c.art().length, 5); assert.match(r.out, /1 missed/);
  c = checkout(); s = await studio(() => 'refuse'); r = await run(c, s.url); s.srv.close();
  assert.equal(r.code, 1); assert.equal(s.seen.length, 1); assert.match(r.out, /steps out of range/);
  r = await run(c, 'http://127.0.0.1:9'); assert.equal(r.code, 1); assert.match(r.out, /not answering/);
  s = await studio(() => null, { empty: true }); r = await run(c, s.url); s.srv.close(); assert.equal(r.code, 1); assert.match(r.out, /Make one picture/);
});

test('a hybrid: three stages, under the names the page looks for', async () => {
  const c = checkout(), s = await studio(), { default: Z } = await import('../../zoo/sim.js'), { default: P } = await import('../../zoo/portraits.js');
  const g = Z.hybridGenes(Z.speciesGenes('otter', 'a'), Z.speciesGenes('fennec', 'b'), 'x'), f = path.join(tmp, 'g.json'); fs.writeFileSync(f, JSON.stringify(g));
  const r = await run(c, s.url, ['hybrid', f]); s.srv.close(); assert.equal(r.code, 0, r.out);
  assert.deepEqual(c.art(), [0, 1, 2].map(st => P.idOf(g, st) + '.webp')); assert.match(s.seen[0].params.prompt, /blend of an otter and a fennec fox/);
});
