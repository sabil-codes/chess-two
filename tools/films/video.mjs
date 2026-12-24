// tools/films/video.mjs: makes the picture-only videos the films play from (site/origins/film-*.mp4, site/homecoming/film-*.mp4).
// It runs the film's own draw(ctx, w, h, t) on a canvas from npm, frame by frame, with no words and no sound (the players lay
// the words and the two sound files over the video, as they always did), and has ffmpeg write H.264 with a key frame every
// second, so the players can stop and go on at the games without a long seek.
// Usage: npm i --prefix <dir> @napi-rs/canvas
//        node tools/films/video.mjs <dir> origins|homecoming out.mp4 [width height fps crf maxrate]
// Draw the videos again after any change to a film's film.js, places.js, men.js or art (test/films-video.test.js compares the hash).
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, workerData } from 'node:worker_threads';
const HERE = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
async function film(dir, name){
  const SITE = path.join(HERE, '..', '..', 'site', name), F = require(path.join(SITE, 'film.js')), { createCanvas, loadImage } = createRequire(path.resolve(dir, 'x.js'))('@napi-rs/canvas'), images = {};
  for (const n of F.ART){ // no grain: it changes 12 times a second and would triple the file; the players lay it over the video themselves
    const f = path.join(SITE, 'art', n + (n === 'grain' ? '.png' : '.webp')); if (fs.existsSync(f)) images[n] = await loadImage(f); }
  const extra = name === 'origins' ? { places: require(path.join(SITE, 'places.js')) } : { men: require(path.join(SITE, 'men.js')) };
  return { F, f: F.create(Object.assign({ images, canvas: createCanvas }, extra)), createCanvas };
}
const x264 = (w, h, fps, crf, max, out) => ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'slow', '-tune', 'film', '-crf', String(crf), '-maxrate', max, '-bufsize', max.replace(/\d+/, d => 2 * d), '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', String(fps), '-keyint_min', String(fps), '-sc_threshold', '0', out];
if (!isMainThread){
  const { dir, name, w, h, fps, crf, max, a, b, out } = workerData, { f, createCanvas } = await film(dir, name), cv = createCanvas(w, h), c = cv.getContext('2d');
  const ff = spawn('ffmpeg', x264(w, h, fps, crf, max, out), { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = a; i < b; i++){ c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; f.draw(c, w, h, i / fps); if (!ff.stdin.write(cv.data())) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
} else {
  const [dir, name, out, w = 1920, h = 1080, fps = 30, crf = 21, max = '6M'] = process.argv.slice(2).map((v, i) => i > 2 && i < 7 ? Number(v) : v);
  const F = require(path.join(HERE, '..', '..', 'site', name, 'film.js')), n = Math.round(Math.min(F.DUR, +(process.env.FILM_UNTIL || F.DUR)) * fps), parts = Math.max(1, Math.min(8, os.cpus().length - 1)), tmp = out + '.parts', list = [];
  fs.mkdirSync(tmp, { recursive: true }); const t0 = Date.now();
  await Promise.all([...Array(parts)].map((_, k) => new Promise((ok, no) => { const f = path.resolve(tmp, k + '.mp4'); list[k] = f; const a = Math.round(n * k / parts / fps) * fps, b = k === parts - 1 ? n : Math.round(n * (k + 1) / parts / fps) * fps;
    new Worker(fileURLToPath(import.meta.url), { workerData: { dir, name, w, h, fps, crf, max: String(max), a, b, out: f } }).on('exit', c => c ? no(new Error('worker ' + k)) : ok()).on('error', no); })));
  fs.writeFileSync(path.join(tmp, 'list.txt'), list.map(f => `file '${f}'`).join('\n'));
  await new Promise((ok, no) => spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-c', 'copy', '-movflags', '+faststart', out], { stdio: 'inherit' }).on('close', c => c ? no(new Error('concat')) : ok()));
  fs.rmSync(tmp, { recursive: true, force: true });
  if (!process.env.FILM_UNTIL){ const S = require('./stamp.cjs'), j = path.join(S.SITE, name, 'film-video.json'), o = fs.existsSync(j) ? JSON.parse(fs.readFileSync(j, 'utf8')) : {};
    o.source = S.source(name); o.files = Object.assign(o.files || {}, { [path.basename(out)]: { w, h, fps, seconds: +S.mp4Seconds(out).toFixed(3) } }); fs.writeFileSync(j, JSON.stringify(o, null, 1) + '\n'); }
  console.log(`${out}: ${n} frames, ${w}x${h} at ${fps} fps, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
