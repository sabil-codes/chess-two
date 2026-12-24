// The films added in v4.18: Why We Play (a watercolor film in four parts with three games between them) and six short films, all on the
// Films page, all played by site/film-play.js on the shared framework (site/film-video.js): video at 60 pictures a second in a
// big-screen cut (1920 by 1080) and a phone cut (1280 by 720), loaded whole before the film starts. The games use Chess Two's own rules
// (engine/engine.js) and computer player (engine/ai.js), not a copy.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const S = require('../tools/films/stamp.cjs'), read = f => fs.readFileSync(path.join(S.SITE, f), 'utf8');
const E = require('../engine/engine.js'), AI = require('../engine/ai.js'), WHY = require('../site/films/why-we-play/game.js');
const M = JSON.parse(read('films/films-video.json'));
const SHORTS = ['crosswalk', 'going-up', 'opposite-colors', 'floor-rules', 'end-of-the-line', 'sliders'];
const VIDEOS = SHORTS.map(k => `films/${k}/film`).concat([1, 2, 3, 4].map(n => `films/why-we-play/part${n}`));

for (const v of VIDEOS) test(`${v}: both cuts are there, 60 a second, the same length, and the files listed`, () => {
  const len = [];
  for (const [cut, w, h] of [['wide', 1920, 1080], ['small', 1280, 720]]) {
    const f = `${v}-${cut}.mp4`, file = path.join(S.SITE, f), info = M.files[f];
    assert.ok(info && fs.existsSync(file), `${f} is listed in films-video.json and on disk`);
    assert.deepEqual([info.w, info.h, info.fps], [w, h, 60], f);
    assert.equal(fs.statSync(file).size, info.bytes, `${f} is the file that was listed`);
    assert.ok(info.bytes < 95e6, `${f} stays under GitHub's 100 MB file limit`);
    const s = S.mp4Seconds(file); assert.ok(Math.abs(s - info.seconds) < .1, `${f}: ${s} s`); len.push(s);
  }
  assert.ok(Math.abs(len[0] - len[1]) < .1, `${v}: the two cuts are the same length`);
});
test('a phone loads a sane amount: the phone cuts of every new film together stay small', () => {
  const small = Object.entries(M.files).filter(([f]) => f.endsWith('-small.mp4')), why = small.filter(([f]) => f.includes('why-we-play')).reduce((a, [, i]) => a + i.bytes, 0);
  for (const [f, i] of small) if (!f.includes('why-we-play')) assert.ok(i.bytes < 15e6, `${f} is ${i.bytes} bytes`);
  assert.ok(why < 70e6, `Why We Play's phone cut is ${why} bytes in all`);
});
test('the player: the whole film before the start, the cut picked for the screen, games between parts', () => {
  const p = read('film-play.js'), f = read('film-video.js');
  assert.match(f, /function preloadAll\(urls, onShare, signal\)/); assert.match(p, /SqFilmVideo\.preloadAll\(vids/); assert.match(p, /SqFilmVideo\.pick\(box\)/);
  assert.match(p, /if \(cut !== 'wide'\) cut = 'small'/); assert.match(p, /F\.gameFit\(c, /); assert.match(p, /'Continue the film'/); assert.match(p, /'Skip to the game'/);
  assert.match(p, /revokeObjectURL/, 'closing frees the loaded films');
});
test('the Films page lists every film and the menu has them', () => {
  const h = read('films.html'), j = read('films.js'), m = read('site.js');
  for (const k of SHORTS.concat(['why-we-play'])){ assert.match(h, new RegExp(`id="${k}"`)); assert.match(h, new RegExp(`data-film="${k}"`)); assert.ok(fs.existsSync(path.join(S.SITE, 'films', k + '.webp')), k + '.webp'); }
  for (const k of SHORTS) assert.match(j, new RegExp(`'?${k}'?: '`));
  assert.match(j, /'\/film-play\.js'/); assert.match(j, /'\/engine\/engine\.js', '\/engine\/ai\.js', '\/films\/why-we-play\/game\.js'/);
  for (const n of [1, 2, 3, 4]) assert.match(j, new RegExp(`W \\+ 'part${n}'`));
  assert.match(m, /\['\/films#why-we-play', 'Why We Play'\]/); assert.ok(!/hanan|zoo/i.test(h + j), 'Hanan\'s Zoo is not part of this update');
  for (const s of ['lesson', 'tournament', 'hospital']) for (const f of ['backdrop-' + s + '.jpg', 'bed-' + s + '.m4a']) assert.ok(fs.existsSync(path.join(S.SITE, 'films/why-we-play', f)), f);
});
test('Why We Play: three games on Chess Two\'s own rules, each from the film\'s position, each one plays to a finish', () => {
  const src = read('films/why-we-play/game.js'); assert.ok(!/function aimAt|function launch\b/.test(src), 'no copy of the rules in the film');
  assert.deepEqual(WHY.GAMES.map(g => [g.id, g.level, g.clock]), [['lesson', 'easy', 0], ['tournament', 'hard', 75], ['hospital', 'normal', 0]]);
  for (let i = 0; i < 3; i++){
    const G = WHY.create({ i, E, AI, images: {} }), g = G.game; assert.equal(g.pieces.length, WHY.POS[WHY.GAMES[i].id].length);
    assert.equal(g.st.turn, 'w'); assert.ok(!g.st.over, 'the game is not over before it starts');
    assert.ok(g.pieces.some(p => p.type === 'k' && p.side === 'w') && g.pieces.some(p => p.type === 'k' && p.side === 'b'), 'both kings are on the board');
    for (let s = 0; s < 6000 && !g.st.over; s++){ if (g.st.phase === 'aim' && !g.anyMoving()){ const r = AI.chooseBestTurnMove(E, g, g.st.turn, 'easy', { recent: [], idle: 0 }); if (r && r.best) g.launch(r.best.p, r.best); else g.afterLaunch(); } g.update(1 / 60); }
    assert.ok(g.st.over === 'w' || g.st.over === 'b', `${WHY.GAMES[i].id} ends with a winner`);
  }
});
test('Why We Play: you play by pressing a piece and pulling, and the clock runs out', () => {
  const G = WHY.create({ i: 1, E, AI, images: {} }); G.box = { x: 0, y: 0, s: 800 };
  const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : (k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : () => {}), set: (t, k, v) => (t[k] = v, true) });
  G.draw(ctx, 1280, 720, .016); const p = G.game.pieces.find(q => q.side === 'w' && q.type === 'q') || G.game.pieces.find(q => q.side === 'w');
  const b = G.box, at = (x, y) => [b.x + x / 8 * b.s, b.y + y / 8 * b.s];
  assert.ok(G.down(...at(p.x, p.y)), 'pressing a white piece picks it'); G.move(...at(p.x, Math.max(.5, p.y - 2)));
  for (let t = 0; t < 80 && !G.over; t += .05) G.draw(ctx, 1280, 720, .05);
  assert.ok(G.over, 'the tournament ends'); if (G.won === false) assert.ok(/time|king/i.test(G.msg));
});
test('Why We Play: a pull and a let-go launches your piece, and Dad answers with his own move', () => {
  const G = WHY.create({ i: 0, E, AI, images: {} }), g = G.game;
  const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : (k === 'createRadialGradient' ? () => ({ addColorStop(){} }) : () => {}), set: (t, k, v) => (t[k] = v, true) });
  G.draw(ctx, 1280, 720, .016); const b = G.box, at = (x, y) => [b.x + x / 8 * b.s, b.y + y / 8 * b.s];
  const q = g.pieces.find(p => p.side === 'w' && p.type === 'q'); assert.ok(q, 'White has a queen in the lesson');
  let done = false;
  for (const [dx, dy] of [[0, -2], [-2, -2], [2, -2], [2, 0], [-2, 0], [0, -1]]) { if (!G.down(...at(q.x, q.y))) continue; const tx = Math.min(7.5, Math.max(.5, q.x + dx)), ty = Math.min(7.5, Math.max(.5, q.y + dy)); G.move(...at(tx, ty)); if (G.up(...at(tx, ty))) { done = true; break; } }
  assert.ok(done, 'one of the pulls is a legal launch');
  let sawBlack = false; for (let t = 0; t < 30 && !(sawBlack && g.st.turn === 'w' && !g.anyMoving()) && !G.over; t += .05) { G.draw(ctx, 1280, 720, .05); if (g.st.turn === 'b') sawBlack = true; }
  assert.ok(sawBlack && (g.st.turn === 'w' || G.over), 'Dad took his turn and it is yours again');
});
