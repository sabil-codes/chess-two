// tools/story/preview.mjs: films the story's cutscenes without a browser, to look at them while changing film.js,
// stage.js, sets.js, figures.js, pieces.js or kit.js. It runs the page's own scripts on headless WebGL 1 (the npm
// package `gl`, software rendering) with Three.js r147, so the pictures are close to, not the same as, what a phone or a
// desktop draws. Nothing here is used by the site.
//
// Needs, outside the repo (never in package.json): a folder with gl, @napi-rs/canvas and three@0.147.0 installed
// (STORY_TOOLING, default /home/user/tooling), a display (xvfb-run) and ffmpeg for the films.
//
//   xvfb-run -a -s "-screen 0 1280x1024x24" node tools/story/preview.mjs --out /tmp/shots \
//     [--root <repo>] [--size 1280x720] [--chapter caliphs-court] [--scene 1] [--lines 0,2,4] [--at 1.5]
//     [--film 6] [--fps 24] [--reduced] [--low] [--nobars]
//
// The page draws black bars above and below a film (site/story.html .film); pictures show them unless --nobars.
// --lines: which lines of the scene to picture (default: the opening and every line); --at: seconds into each shot;
// --film N: also make an MP4 of the first N seconds of every chosen scene, played as the page plays it.
// The film runs on its own clock: timers, voices and the typing of captions all wait for it, so two runs give the same pictures.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2), opt = k => { const i = args.indexOf('--' + k); return i < 0 ? null : args[i + 1] === undefined || args[i + 1].startsWith('--') ? true : args[i + 1]; };
const ROOT = path.resolve(opt('root') || path.join(path.dirname(new URL(import.meta.url).pathname), '../..'));
const TOOL = process.env.STORY_TOOLING || '/home/user/tooling', req = createRequire(path.join(TOOL, 'package.json'));
const createGL = req('gl'), { createCanvas } = req('@napi-rs/canvas'), THREE = req('three');
const [W, H] = String(opt('size') || '1280x720').split('x').map(Number), OUT = path.resolve(opt('out') || '/tmp/story-preview');
const AT = +(opt('at') || 1.5), FILM = +(opt('film') || 0), FPS = +(opt('fps') || 24), REDUCED = !!opt('reduced');
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- a clock the film runs on
let now = 0; const timers = []; let tid = 1;
const fakeSet = (f, ms) => { const id = tid++; timers.push({ id, at: now + (ms || 0) / 1000, f }); return id; };
const fakeClear = id => { const i = timers.findIndex(t => t.id === id); if (i >= 0) timers.splice(i, 1); };
async function runTimers(){ for (;;){ await new Promise(r => setImmediate(r)); timers.sort((a, b) => a.at - b.at || a.id - b.id); if (!timers.length || timers[0].at > now) return; const t = timers.shift(); t.f(); } }

// ---------------------------------------------------------------- a window, enough for the story's scripts
const gl = createGL(W, H, { preserveDrawingBuffer: true, antialias: false });
if (!gl) throw new Error('no headless WebGL: run under xvfb-run');
const rs = gl.getExtension('STACKGL_resize_drawingbuffer');
// painted textures are @napi-rs canvases: hand headless-gl their pixels
const Canvas = createCanvas(1, 1).constructor, px = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height); return { width: c.width, height: c.height, data: new Uint8Array(d.data.buffer) }; };
const ti = gl.texImage2D.bind(gl), ts = gl.texSubImage2D.bind(gl);
gl.texImage2D = (...a) => { if (a.length === 6 && a[5] instanceof Canvas) a[5] = px(a[5]); return ti(...a); };
gl.texSubImage2D = (...a) => { if (a.length === 7 && a[6] instanceof Canvas) a[6] = px(a[6]); return ts(...a); };
const canvas = { width: W, height: H, style: {}, clientWidth: W, clientHeight: H, addEventListener(){}, removeEventListener(){}, getBoundingClientRect: () => ({ width: W, height: H, left: 0, top: 0 }),
  getContext: n => n === 'webgl2' ? null : gl, setAttribute(){} };
let cw = W, ch = H; Object.defineProperty(canvas, 'width', { get: () => cw, set: v => { cw = v; if (rs) rs.resize(cw, ch); } }); Object.defineProperty(canvas, 'height', { get: () => ch, set: v => { ch = v; if (rs) rs.resize(cw, ch); } });
// the film looks for reduced motion and the page width through matchMedia; low graphics through C2LITE
const mm = q => ({ matches: /reduce/.test(q) ? REDUCED : /max-width:\s*(\d+)/.test(q) ? W <= +q.match(/max-width:\s*(\d+)/)[1] : false, addEventListener(){}, removeEventListener(){} });
Object.assign(globalThis, { window: globalThis, devicePixelRatio: 1, innerWidth: W, innerHeight: H, matchMedia: mm, setTimeout: fakeSet, clearTimeout: fakeClear,
  document: { createElement: t => { if (t !== 'canvas') throw new Error('preview: no ' + t); return createCanvas(2, 2); }, createElementNS: (ns, t) => globalThis.document.createElement(t), hidden: false }, THREE,
  HTMLCanvasElement: Canvas });
try { Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'story-preview', deviceMemory: undefined }, configurable: true }); } catch (e) {}
globalThis.performance = { now: () => now * 1000 };
if (opt('low')) globalThis.C2LITE = true;
// WebGL 1 in software has no half floats: the preview's own copy of Three draws them as full floats. Never in site code.
THREE.HalfFloatType = THREE.FloatType;
const DEBUG = opt('debug'); // --debug depth: draw the depth picture instead of the film (grey = twice the focus distance)
const run = f => { let src = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (DEBUG === 'depth' && f.endsWith('stage.js')) src = src.replace("c*=1.-fa;gl_FragColor=vec4(c,1.);}", "gl_FragColor=vec4(vec3(dof>.5?dz(v)/fd*.5:.0),1.);}"); vm.runInThisContext(src, { filename: f }); };
['site/content-pack.js', 'site/story.js', 'site/story/stage.js', 'site/story/kit.js', 'site/story/figures.js', 'site/story/pieces.js', 'site/story/sets.js', 'site/story/film.js'].forEach(run);
const Story = globalThis.SquarelessStory, P = Story.pack();

// ---------------------------------------------------------------- the stage, as site/story/page.js builds it
const st = globalThis.SqStage.create(THREE, canvas, { fixed: true, low: opt('low') ? true : undefined });
const K = globalThis.SqKit.make(THREE, { low: st.low }), figs = globalThis.SqFigures.make(K), pcs = globalThis.SqPieces.make(K); K.figs = figs; K.pcs = pcs;
const lines = [];
const ui = { open(){}, close(){}, title(){}, line(w, n, text, pos){ lines.push({ w, text, pos, shot: film.cur && film.cur.shot ? film.cur.shot.name + ' ' + (film.cur.shot.mode || '') : '' }); }, reveal(text, done){ fakeSet(done, text.length * 26); }, full(){}, ready(){}, journey(){}, year(){} };
const film = globalThis.SqFilm.create({ T: THREE, S: st, K, figs, pcs, sets: globalThis.SqSets.make(K), ui });
const placeOf = id => { const x = Story.find(id); return x && x.o.place; };
const staged = sc => { const at = sc.opponent || sc.at, q = at && placeOf(at), s = sc.stage || {}; return { set: s.set || q && q.set || 'club', opts: s.opts || q && q.opts || {}, place: s.place || q && q.city, year: s.year || q && q.year, sub: q && !s.place ? q.country : '', opponent: at || s.cast || null, lines: sc.lines, id: sc.id }; };

// pictures: read the drawn frame (bottom row first) and write it as a PNG
function grab(file){ const px = new Uint8Array(cw * ch * 4); gl.readPixels(0, 0, cw, ch, gl.RGBA, gl.UNSIGNED_BYTE, px); const c = createCanvas(cw, ch), x = c.getContext('2d'), im = x.createImageData(cw, ch); for (let y = 0; y < ch; y++) im.data.set(px.subarray((ch - 1 - y) * cw * 4, (ch - y) * cw * 4), y * cw * 4); x.putImageData(im, 0, 0); if (!opt('nobars')){ const b = Math.max(34, Math.min(84, ch * .085)); x.fillStyle = '#000'; x.fillRect(0, 0, cw, b); x.fillRect(0, ch - b, cw, b); } fs.writeFileSync(file, c.toBuffer('image/png')); }
const raw = () => { const px = new Uint8Array(cw * ch * 4); gl.readPixels(0, 0, cw, ch, gl.RGBA, gl.UNSIGNED_BYTE, px); const o = Buffer.alloc(cw * ch * 3); for (let y = 0; y < ch; y++) for (let i = 0; i < cw; i++){ const s = ((ch - 1 - y) * cw + i) * 4, d = (y * cw + i) * 3; o[d] = px[s]; o[d + 1] = px[s + 1]; o[d + 2] = px[s + 2]; } return o; };

// one step of the film's own clock; draws a picture only when asked
const realRender = st.render; let drawing = true; st.render = function(){ if (drawing) return realRender.apply(this, arguments); };
async function step(dt, draw){ now += dt; await runTimers(); drawing = draw; film.draw(now, dt); drawing = true; }

async function scenePictures(chId, si, sc, want){
  lines.length = 0; let done = false; const tag = `${chId}-${si}`;
  film.play({ label: 'Chapter', title: chId, scenes: [staged(sc)], cast: id => Story.figure(id), nameOf: w => w, speak: () => new Promise(r => fakeSet(() => r(false), 10)), onDone: () => { done = true; } });
  // the opening shot (title card), then each line: wait for it to begin, hold AT seconds into it, take the picture
  const c = () => film.cur; let shotNo = -2, shots = [];
  for (let guard = 0; !done && guard < 20000; guard++){
    const cur = c(); if (!cur) break; const n = cur.n - 1;
    if (n !== shotNo){ shotNo = n; shots.push({ n, t0: now, taken: false }); }
    const s = shots[shots.length - 1], key = s.n < 0 ? 'open' : String(s.n);
    if (!s.taken && now - s.t0 >= (s.n < 0 ? Math.max(AT, 2.4) : AT) && (!want || want.includes(key))){ await step(1 / 30, true); grab(path.join(OUT, `${tag}-${key.padStart(2, '0')}.png`)); s.taken = true; continue; }
    await step(1 / 30, false);
    if (s.n >= 0 && cur.li >= sc.lines.length - 1 && s.taken && want && !want.some(k => +k > s.n)) break;
  }
  film.skip(); await runTimers(); return lines.slice();
}
async function sceneFilm(chId, si, sc, secs){
  const file = path.join(OUT, `${chId}-${si}.mp4`), ff = spawnSync('ffmpeg', ['-version']); if (ff.status !== 0) return null;
  const frames = path.join(os.tmpdir(), `story-frames-${process.pid}-${chId}-${si}.rgb`); /* raw frames are big: keep them off shared folders */ const fd = fs.openSync(frames, 'w');
  film.play({ label: 'Chapter', title: chId, scenes: [staged(sc)], cast: id => Story.figure(id), nameOf: w => w, speak: () => new Promise(r => fakeSet(() => r(false), 10)), onDone(){} });
  // skip the title card: the page lets anyone tap through it, and the picture under it is the crane shot anyway
  for (let i = 0; i < Math.round(secs * FPS); i++){ await step(1 / FPS, true); fs.writeSync(fd, raw()); if (!film.cur) break; }
  fs.closeSync(fd); film.skip(); await runTimers();
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${cw}x${ch}`, '-r', String(FPS), '-i', frames, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', file]); fs.unlinkSync(frames); return file;
}

const chapters = opt('chapter') ? String(opt('chapter')).split(',') : ['first-board', 'caliphs-court', 'romantic-cafe', 'cold-war-clock'];
const pickScene = opt('scene'), wantLines = opt('lines') ? ['open', ...String(opt('lines')).split(',')] : null;
for (const id of chapters){
  const list = P.scenes[id] || []; const idx = pickScene !== null && pickScene !== true ? String(pickScene).split(',').map(Number) : [0];
  for (const si of idx){ const sc = list[si]; if (!sc) continue; const t = Date.now();
    const said = await scenePictures(id, si, sc, wantLines);
    fs.writeFileSync(path.join(OUT, `${id}-${si}.txt`), said.map((l, i) => `${i}\t${l.w}\t${l.shot || ''}\t${l.text}`).join('\n') + '\n');
    let f = null; if (FILM) f = await sceneFilm(id, si, sc, FILM);
    console.log(`ok ${id} scene ${si}: ${said.length} lines, ${((Date.now() - t) / 1000).toFixed(1)} s${f ? ', ' + path.basename(f) : ''}`);
  }
}
process.exit(0);
