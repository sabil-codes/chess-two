// The homecoming scene's small movements (Dec 23): the grass moves in the wind, the two of them breathe and blink, the town shimmers.
// All of it is still a pure function of the second: the same second always draws the same picture, so the video, the held pictures and the page agree.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const F = require('../site/homecoming/film.js'), MEN = require('../site/homecoming/men.js'), SRC = fs.readFileSync(path.join(__dirname, '..', 'site', 'homecoming', 'film.js'), 'utf8');
const grab = name => JSON.parse(SRC.match(new RegExp('var ' + name + ' = (.*?);(\\s|$)', 'm'))[1].replace(/([{,]\s*)([a-z_]+):/g, '$1"$2":').replace(/(^|[^0-9])\.(\d)/g, '$10.$2'));

// a canvas that writes down every picture it is asked to draw
function recorder(w, h, log){
  const grad = { addColorStop(){} };
  const ctx = new Proxy({ globalAlpha: 1 }, { get: (o, k) => k in o ? o[k] : /Gradient$/.test(String(k)) ? () => grad : k === 'createPattern' ? () => ({}) : k === 'createImageData' ? (iw, ih) => ({ width: iw, height: ih, data: new Uint8ClampedArray(iw * ih * 4) })
    : (...a) => { if (k === 'drawImage') log.push([a[0] && a[0].name, ...a.slice(1).map(v => Math.round(v * 100) / 100)]); }, set: (o, k, v) => { o[k] = v; return true; } });
  return { width: w, height: h, getContext: () => ctx };
}
const pictures = names => Object.fromEntries(names.map(n => [n, { name: n, width: 2048, height: 1152 }]));
function draw(images, w, h, t){ const log = [], film = F.create({ images, canvas: (a, b) => recorder(a, b, log), men: MEN }), c = recorder(w, h, log); film.draw(c.getContext(), w, h, t); return log; }

test('the same second draws the same picture, and the grass moves from one second to the next', () => {
  const all = pictures(F.ART.concat('grain'));
  for (const t of [6, 20, 30, 40.2, 100.5]){ assert.deepEqual(draw(all, 1280, 720, t), draw(all, 1280, 720, t), 'second ' + t); }
  const a = draw(all, 1280, 720, 40).filter(e => e[0] === 'side_grass'), b = draw(all, 1280, 720, 41).filter(e => e[0] === 'side_grass');
  assert.ok(a.length > 50, 'the grass is drawn in rows'); assert.notDeepEqual(a, b, 'and the rows move');
});

test('the wind is gentle: no row of grass moves more than a few pixels', () => {
  const all = pictures(F.ART.concat('grain'));
  for (const [w, h] of [[1920, 1080], [780, 1688]]) for (let t = 35; t < 46.5; t += .7){
    const rows = draw(all, w, h, t).filter(e => e[0] === 'side_grass'); assert.ok(rows.length > 50, 'rows of grass'); const x = rows.map(e => e[5]), mid = x.reduce((s, v) => s + v, 0) / x.length;
    assert.ok(Math.max(...x.map(v => Math.abs(v - mid))) < h / 1080 * 5 + 1, 'at ' + t + 's ' + w + 'x' + h);
  }
});

test('without the grass pictures each hill picture is drawn whole and still, as before', () => {
  const old = pictures(F.ART.filter(n => !/_grass$/.test(n)).concat('grain')), log = draw(old, 1280, 720, 40);
  assert.equal(log.filter(e => e[0] === 'side').length, 1); assert.equal(log.filter(e => e[0] === 'side_grass').length, 0);
});

test('blinks: inside their own shot, and his only before he turns his head', () => {
  const B = grab('BLINK'), cut = name => { const m = SRC.match(new RegExp("\\['" + name + "', ([\\d.]+|POV), ([\\d.]+|POV)")); return [m[1] === 'POV' ? F.POV : +m[1], m[2] === 'POV' ? F.POV : +m[2]]; };
  const side = cut('side'), near = cut('near'), at = id => F.LINES.find(l => l.id === id);
  for (const k of ['side_g', 'side_h']) B[k].forEach(t => assert.ok(t >= side[0] && t + .25 <= F.POV + .4, k + ' ' + t));
  for (const k of ['near_g', 'near_h']) B[k].forEach(t => assert.ok(t >= near[0] && t + .25 <= near[1], k + ' ' + t));
  assert.match(SRC, /if \(tk <= 0\) O\.push\([^;]*'near_gb'/, 'his blinks show only while he still looks up, wherever new voices move the turn');
  assert.equal(B.near_t, undefined, 'none from the turned head: its eyelid opens into the eye');
  assert.ok(B.side_g.includes(46.45), 'his last blink in the grass is the one that opens on the sky');
});

test('breathing and the town stay inside their pictures', () => {
  const R = grab('BREATH'), T = grab('TOWN');
  for (const k in R) R[k].forEach(b => { assert.ok(b[0] >= 0 && b[1] >= 0 && b[0] + b[2] <= 1 && b[1] + b[3] <= 1, k); assert.ok(b[4] >= 3 && b[4] <= 7, 'a slow breath'); });
  assert.equal(T.length % 4, 0); assert.ok(T.length >= 400);
  for (let i = 0; i < T.length; i += 4) assert.ok(T[i] > 0 && T[i] < 1 && T[i + 1] > 0 && T[i + 1] < 1 && [0, 1, 2].includes(T[i + 3]));
});

test('a close shot stays cheap enough for a phone: a bounded number of pictures a frame', () => {
  const all = pictures(F.ART.concat('grain'));
  for (const [w, h] of [[1920, 1080], [780, 1688]]) for (const t of [40, 100]){ const n = draw(all, w, h, t).length; assert.ok(n < 1200, n + ' at ' + w + 'x' + h); }
});
