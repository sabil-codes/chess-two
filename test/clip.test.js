// Share clips: the tape (site/clip.js) agrees with the game it watched and with its replay, the plan and the camera are
// sound, the MP4 writer (site/mp4.js) makes a well-formed file, and each browser gets the best file it can make.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const E = require('../engine/engine.js');
const AI = require('../engine/ai.js');
const C = require('../site/clip.js');
const MP4 = require('../site/mp4.js');

// a short game between two computer players, taped as it is played, and its record
function played(seed, ticks){
  const params = Object.assign({}, E.DEFAULTS, { timing: 'turns' }), G = E.createGame({ params, seed }); G.setup(); G.st.running = true; G.st.count = 0;
  const T = C.createTape(), moves = [], mem = { w: { recent: [], idle: 0 }, b: { recent: [], idle: 0 } }, seen = []; T.tick(G.pieces, 0);
  for (let n = 0; n < ticks && !G.st.over; n++){
    if (G.st.phase === 'aim' && n % 20 === 0){ const s = G.st.turn, { best } = AI.chooseBestTurnMove(E, G, s, 'easy', mem[s]);
      if (best){ const r = { k: 'l', i: G.pieces.indexOf(best.p), x: best.ex, y: best.ey, b: 1 }, t = G.st.tick; if (G.request(s, r).ok) moves.push({ t, s, r }); } }
    G.update(E.TICK); T.tick(G.pieces, E.TICK, G.st.over ? { winner: G.st.over, reason: G.st.reason } : null);
    if (n % 37 === 0) seen.push([T.t, G.pieces.map(p => [p.x, p.y, p.h, p.alive, p.type])]);
  }
  return { G, T, seen, record: { params: G.P, seed, countdown: 0, ticks: G.st.tick, moves } };
}
// the computer players add a little chance to what they choose: always the same here, so that this is always the same game, with its capture in it
const GAME = (() => { const was = Math.random; let r = 11; Math.random = () => (r = r * 16807 % 2147483647) / 2147483647; try { return played(11, 1500); } finally { Math.random = was; } })();

test('the tape gives back every piece, exactly where it was', () => {
  const { T, seen, G } = GAME;
  assert.ok(T.events.filter(e => e.kind === 'capture').length >= 1, 'the test game has a capture');
  assert.equal(T.events.filter(e => e.kind === 'capture').length, G.pieces.filter(p => !p.alive).length);
  for (const [t, ps] of seen) C.at(T, t).forEach((p, i) => {
    assert.ok(Math.abs(p.x - ps[i][0]) < 1e-3 && Math.abs(p.y - ps[i][1]) < 1e-3 && Math.abs(p.h - ps[i][2]) < 1e-3, `piece ${i} at ${t.toFixed(2)}`);
    assert.equal(p.alive, ps[i][3]); assert.equal(p.type, ps[i][4]);
  });
  assert.ok(T.tracks.reduce((s, x) => s + x.s.length, 0) < 40000, 'the tape stays small');
});

test('a tape from the record finds the same moments, and a new game starts a new tape', () => {
  const again = C.tapeFromRecord(E, GAME.record), key = m => [C.label(m), m.i, m.by].join();
  assert.deepEqual(C.moments(again).map(key), C.moments(GAME.T).map(key));
  const T = C.createTape(), a = [{ type: 'p', side: 'w', x: 1, y: 1, h: 0, alive: true }, { type: 'q', side: 'b', x: 1, y: 3, h: 0, alive: true }];
  T.tick(a, 0); for (let k = 1; k <= 10; k++){ a[0].y = 1 + k * .2; T.tick(a, 1 / 60); } a[1].alive = false; T.tick(a, 1 / 60);
  const [m] = C.moments(T); assert.equal(C.label(m), 'Pawn takes queen'); assert.equal(m.by, 0);
  T.tick(a.map(p => ({ ...p })), 1 / 60); assert.equal(T.events.length, 0);
});

test('checkmate and a taken king are the finish of the game', () => {
  const run = (reason, take) => { const T = C.createTape(), ps = [{ type: 'r', side: 'w', x: 0, y: 7, h: 0, alive: true }, { type: 'k', side: 'b', x: 4, y: 0, h: 0, alive: true }, { type: 'k', side: 'w', x: 4, y: 7, h: 0, alive: true }];
    T.tick(ps, 0); for (let k = 1; k <= 20; k++){ ps[0].y = 7 - k * .35; T.tick(ps, 1 / 60); } if (take) ps[1].alive = false; T.tick(ps, 1 / 60, { winner: 'w', reason }); return C.moments(T); };
  const mate = run('Checkmate: Black has no launch that saves the king.')[0]; assert.equal(mate.kind, 'mate'); assert.equal(mate.final, true); assert.equal(C.label(mate), 'Checkmate');
  assert.equal(run('Black resigned.').length, 0, 'a resignation has no blow to show');
});

test('the plan: time never runs backwards, the blow is in the picture, and the camera stays above the board', () => {
  const { T } = GAME, all = C.moments(T);
  for (const me of ['w', 'b']) for (const list of [[all[0]], C.pick(all, 3)]){
    const P = C.plan(T, list, { me, game: list.length > 1, fight: 1.8 });
    assert.ok(P.dur > 3 && P.dur < 15, 'length ' + P.dur); assert.equal(P.shots[P.shots.length - 1].kind, 'end');
    P.cues.forEach(c => assert.ok(c.t >= 0 && c.t < P.dur));
    let last = -1, shot = null;
    for (let u = 0; u < P.dur; u += 1 / 30){ const f = C.frame(P, u, T); if (f.shot.kind !== 'board') continue; if (f.shot !== shot){ shot = f.shot; last = -1; }
      assert.ok(f.t >= last - 1e-9, 'game time goes on'); last = f.t;
      assert.ok([...f.cam.pos, ...f.cam.look, f.cam.fov].every(Number.isFinite)); assert.ok(f.cam.pos[1] > 1.6, 'above the pieces'); }
    for (const s of P.shots) if (s.kind === 'board'){ // at the blow, the camera looks at it
      const c = C.camAt(s, s.hit, T), fl = me === 'b', X = v => (fl ? 8 - v : v) - 4; if (s.m.kind === 'capture') assert.ok(Math.hypot(c.look[0] - X(s.m.x), c.look[2] - X(s.m.y)) < .3);
      assert.ok(Math.abs(C.timeAt(s, s.hit) - s.m.t) < 1e-6); }
  }
});

test('the MP4 file is well formed: the index first, every sample where the index says', () => {
  const chunk = (n, i, step, key) => ({ data: new Uint8Array(n).fill(i + 1), ts: Math.round(i * step), dur: Math.round(step), key }), v = [...Array(10)].map((_, i) => chunk(50 + i, i, 1e6 / 30, i % 5 === 0)), a = [...Array(16)].map((_, i) => chunk(20 + i, 100 + i, 1024e6 / 48000, true)).map((c, i) => ({ ...c, ts: Math.round(i * 1024e6 / 48000) }));
  [v[2].ts, v[3].ts] = [v[3].ts, v[2].ts]; // an encoder that reorders
  const f = MP4.mux({ video: { width: 720, height: 1280, avcC: new Uint8Array([1, 66, 0, 31, 255, 224, 0]), chunks: v }, audio: { codec: 'aac', rate: 48000, channels: 2, config: null, chunks: a } }), dv = new DataView(f.buffer);
  const boxes = (from, to) => { const out = []; for (let o = from; o < to;){ const n = dv.getUint32(o); assert.ok(n >= 8 && o + n <= to, 'box size'); out.push([String.fromCharCode(...f.slice(o + 4, o + 8)), o + 8, o + n]); o += n; } return out; };
  const top = boxes(0, f.length); assert.deepEqual(top.map(b => b[0]), ['ftyp', 'moov', 'mdat']);
  const kid = (b, n) => boxes(b[1], b[2]).find(x => x[0] === n), traks = boxes(top[1][1], top[1][2]).filter(b => b[0] === 'trak'); assert.equal(traks.length, 2);
  traks.forEach((t, k) => { const stbl = kid(kid(kid(t, 'mdia'), 'minf'), 'stbl'), co = kid(stbl, 'stco'), sz = kid(stbl, 'stsz'), list = k ? a : v; assert.equal(dv.getUint32(co[1] + 4), list.length);
    list.forEach((c, i) => { const at = dv.getUint32(co[1] + 8 + i * 4), n = dv.getUint32(sz[1] + 12 + i * 4); assert.equal(n, c.data.length); assert.ok(at >= top[2][1] && at + n <= f.length); assert.equal(f[at], c.data[0]); assert.equal(f[at + n - 1], c.data[0]); });
    assert.equal(!!boxes(stbl[1], stbl[2]).find(b => b[0] === 'ctts'), !k, 'only the reordered picture needs offsets'); });
  assert.deepEqual([...MP4.aacConfig(48000, 2)], [0x11, 0x90]);
});

function browser(){ const w = { console, setTimeout, Promise, location: { hostname: 'squarelesschess.com', protocol: 'https:', host: 'squarelesschess.com' }, document: { currentScript: null, head: { appendChild(){} }, createElement: () => ({ style: {} }) }, localStorage: { getItem: () => null, setItem(){} }, navigator: {} }; w.window = w; vm.createContext(w);
  for (const f of ['clip.js', 'clip-video.js', 'clip-ui.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8'), w); return w; }

test('each browser gets the best file it can make', () => {
  const { ways } = browser().SquarelessClipVideo, h264 = {}, mp4 = 'video/mp4', webm = 'video/webm;codecs=vp9,opus';
  const first = (c, s) => ways(Object.assign({ h264: null, aac: false, opus: false, record: null }, c), s)[0];
  assert.equal(first({ h264, aac: true, opus: true, record: mp4 }, true), 'mp4', 'Chrome, Edge and Safari 26');
  assert.equal(first({ h264, record: mp4 }, true), 'record', 'Safari 16.4 to 18: no sound encoder, so record it');
  assert.equal(first({ h264, record: mp4 }, false), 'mp4', 'the same without sound needs no recording');
  assert.equal(first({ h264, opus: true, record: webm }, true), 'mp4-opus', 'Firefox and Chrome on Linux');
  assert.equal(first({ record: webm }, true), 'record', 'older Chrome');
  assert.equal(first({}, true), 'picture');
  for (const s of [true, false]) assert.equal([...ways({ h264, aac: true, opus: true, record: mp4 }, s)].pop(), 'picture', 'a picture is always the last resort');
});

test('hiding the other player hides only them, the link is the site, and nothing is sent to a server', () => {
  const { SquarelessClipUI: U } = browser(), src = me => ({ tape: null, me: () => me, info: () => ({ names: { w: 'Ana', b: 'Ben' }, person: true }) }), ch = { list: [], game: false };
  const names = (me, show) => ({ ...U.jobFor(src(me), ch, { names: show, sound: true }).names });
  assert.deepEqual(names('w', true), { w: 'Ana', b: 'Ben' }); assert.deepEqual(names('w', false), { w: 'Ana', b: 'Opponent' }); assert.deepEqual(names('b', false), { w: 'Opponent', b: 'Ben' });
  assert.deepEqual(names(null, false), { w: 'White', b: 'Black' }, 'someone who was not playing hides both');
  const m = C.moments(GAME.T)[0], words = U.words({ list: [m], game: false }); assert.match(words, /https:\/\/squarelesschess\.com$/); assert.doesNotMatch(words, /Ana|Ben/);
  for (const f of ['clip.js', 'clip-video.js', 'clip-ui.js']) assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8'), /method:\s*'POST'|XMLHttpRequest|sendBeacon|WebSocket/, f + ' never uploads');
});
