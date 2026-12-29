// Deep Fried Chess (site/deep-fried): the rules layer over the engine, the words, the sound ceiling and the page.
// The look is checked in a browser by tools/check.mjs (deepFriedCheck) and by eye.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'site/deep-fried');
const E = require('../engine/engine.js'), AI = require('../engine/ai.js');
const R = require('../site/deep-fried/rules.js'), L = require('../site/deep-fried/lore.js'), S = require('../site/deep-fried/sound.js'), SC = require('../site/deep-fried/scenes.js');
const { createApp } = require('../server/app.js');
const make = o => { const D = R.create(Object.assign({ E, AI, seed: 7, mode: 'watch', level: 'easy', kits: { w: 'montage', b: 'quant' } }, o)), log = []; D.on(e => log.push(e)); return { D, log, run(sec, stop) { for (let i = 0; i < sec * 30 && !D.over; i++) { D.update(1 / 30); if (stop && stop()) return true; } return false; } }; };

test('whole games end, go through the eras in order, and nothing but chess touches a king', () => {
  const kinds = new Set(), spawned = new Set();
  for (let s = 1; s <= 6; s++) {
    const { D, log } = make({ seed: s * 77, kits: { w: R.KITS[s % 6].id, b: R.KITS[(s + 3) % 6].id } }); let i = 0;
    D.on(e => { // whatever a mob or a weapon did, the king of the side it was done to is not in check from it
      if (['shove', 'eaten', 'abduct', 'spell'].includes(e.type) && e.p) assert.notEqual(e.p.type, 'k', e.type + ' on a king'); });
    while (!D.over && i++ < 60000) { D.update(1 / 30); if (D.scene && D.scene.t > 1) D.sceneDone('guilty'); for (const p of D.G.pieces) assert.ok(Number.isFinite(p.x + p.y), 'a piece is nowhere'); }
    assert.ok(D.over, 'game ' + s + ' did not end'); assert.ok(D.over.reason);
    const eras = log.filter(e => e.type === 'era').map(e => e.i); assert.deepEqual(eras, eras.map((_, k) => k), 'eras out of order');
    for (const e of log) { kinds.add(e.type); if (e.type === 'spawn') spawned.add(e.m.kind); assert.ok(R.EVENTS.includes(e.type), e.type + ' is not in EVENTS'); }
    const at = k => log.findIndex(k), ast = at(e => e.type === 'asteroid'), ice = at(e => e.type === 'era' && e.i === 1);
    if (ice >= 0) { assert.ok(ast >= 0 && ast < ice, 'the asteroid ends the dinosaurs'); assert.ok(!log.slice(ice).some(e => e.type === 'spawn' && ['raptor', 'trex', 'ptero'].includes(e.m.kind) && D.era < 4), 'no dinosaurs after it'); }
  }
  for (const k of ['asteroid', 'spawn', 'mobdie', 'shot', 'bounty', 'claimed', 'ctf', 'contest', 'contestend', 'jfk', 'jfkend', 'scene', 'capture', 'spell']) assert.ok(kinds.has(k), 'never happened: ' + k);
  for (const k of ['raptor', 'trex', 'saber', 'mammoth', 'witch', 'ufo', 'grey']) assert.ok(spawned.has(k), 'never came: ' + k);
});

test('the same seed brings the same mobs, whatever the computer player thinks up', () => {
  const a = make({ seed: 5, mode: 'two' }), b = make({ seed: 5, mode: 'two' }); a.run(90); b.run(90);
  assert.deepEqual(a.log.map(e => e.type), b.log.map(e => e.type)); assert.ok(a.log.length > 20);
});

test('the engine and the other modes are not changed by it', () => {
  const src = fs.readFileSync(path.join(DIR, 'rules.js'), 'utf8'); assert.ok(!/E\.\w+\s*=[^=]|AI\.\w+\s*=[^=]/.test(src));
  const before = JSON.stringify(Object.keys(E)); make({}).run(5); assert.equal(JSON.stringify(Object.keys(E)), before);
});

test('launching: only the side to move, only legal launches, and the hand gets there first', () => {
  const { D, run } = make({ mode: 'two' }); run(.2); const p = D.G.pieces.find(q => q.side === 'w' && q.type === 'p'), b = D.G.pieces.find(q => q.side === 'b' && q.type === 'p'), y = p.y;
  assert.ok(D.launch(b, b.x, b.y + 1.5), 'Black can’t start'); assert.ok(D.launch(p, p.x, p.y + 1), 'a pawn can’t go back');
  assert.equal(D.launch(p, p.x, p.y - 1.5), null); assert.ok(D.pending); assert.equal(p.y, y); assert.equal(D.launch(p, p.x, p.y - 1), 'Busy');
  assert.ok(run(5, () => D.G.st.turn === 'b' && !D.flying)); assert.ok(p.y < y - 1); assert.equal(D.plies, 1);
});

test('a weapon is a free action with limited ammo, and can’t hurt a king', () => {
  const { D, log, run } = make({ mode: 'two' }); run(.2); D.ammo.w = 6; D.mobs.length = 0; const k = D.G.pieces.find(q => q.side === 'b' && q.type === 'k');
  for (let i = 0; i < 6; i++) { D.fire('w', k.x, k.y); run(1.3); } assert.ok(k.alive); assert.equal(D.G.st.turn, 'w'); assert.equal(D.plies, 0); D.ammo.w = 0; run(1.2);
  assert.equal(D.fire('w', 1, 1), false); assert.ok(log.some(e => e.type === 'noammo'));
});

test('the motorcade: White saves, Black disrupts, and with nobody at the keys it drives past', () => {
  const play = who => { const { D, log, run } = make({ mode: 'two' }); run(.2); assert.equal(D.jfk(), true); const c = D.contest;
    run(30, () => { if (who && !c.done) for (const b of c.beats) if (Math.abs(b.at - c.t) < .02) D.press(who, b.dir[who]); return !D.contest; }); assert.equal(D.jfk(), false, 'once a game'); return log.find(e => e.type === 'jfkend').result; };
  assert.equal(play('w'), 'saved'); assert.equal(play('b'), 'launched'); assert.equal(play(null), 'drove past');
});

test('a grapple: the better hands take the piece or keep it, and a wrong arrow is worth nothing', () => {
  let won = 0, lost = 0;
  for (let s = 1; s < 60 && (!won || !lost); s++) for (const good of [true, false]) {
    const { D, log, run } = make({ seed: s, mode: 'watch', level: 'easy' }); if (!run(60, () => D.contest && D.contest.kind === 'grapple')) continue; const c = D.contest, up = good ? c.att : c.att === 'w' ? 'b' : 'w'; c.plan.w = []; c.plan.b = []; c.bar = 0;
    assert.equal(D.press(up, 0), 0, 'too early'); run(20, () => { if (!c.done) for (const b of c.beats) if (Math.abs(b.at - c.t) < .02) D.press(up, b.dir[up]); return !D.contest; });
    const e = log.find(x => x.type === 'contestend'); assert.equal(e.c.up, good); if (good) { run(4, () => !c.q.alive); won++; assert.equal(c.q.alive, false); } else { lost++; assert.equal(c.q.alive, true); }
  }
  assert.ok(won && lost);
});

test('flags, bounties, the extra life and starting in a later era', () => {
  const { D, log, run } = make({ mode: 'two' }); run(.2); D.startCtf(); assert.ok(D.ctf.w && D.ctf.b && log.some(e => e.type === 'ctf' && e.on)); assert.deepEqual(D.lives, { w: 1, b: 1 });
  const z = make({}); z.D.goEra(2); z.run(1); assert.equal(z.D.era, 2); assert.ok(z.D.duckOut, 'the duck is out in the middle ages'); assert.ok(z.D.duck(), 'pressing it opens the trial'); assert.equal(z.D.scene.id, 'trial'); z.D.sceneDone('acquitted'); assert.equal(z.D.scene, null);
  assert.ok(!z.log.some(e => e.type === 'spawn' && e.m.kind === 'trex'));
});

test('kits, words and scenes: whole, within the limits, and nobody real', () => {
  assert.equal(R.KITS.length, 6); for (const k of R.KITS) for (const f of ['name', 'weapon', 'about']) assert.ok(k[f], k.id + ' has no ' + f);
  const all = L.all().concat(SC.SCRIPT.lines.map(l => l.x || l.text || ''), R.KITS.map(k => k.name + ' ' + k.about)).join('\n'); assert.ok(all.length > 5000);
  assert.ok(!/shapiro|kennedy|oswald|dallas|depot|grassy|skibidi toilet|tralalero|doritos|mountain dew|\bjew|muslim|immigra|\bgay\b|\btrans\b|\brace\b(?! car)|kill yourself|suicid|\bkys\b/i.test(all), 'a real person, brand, borrowed character or group');
  assert.ok(!/\b(rizz|aura|skibidi|gyatt|mogged|no.?scope|mlg|420|unalived?|glazing|npc|so back|cooked|lock in|chopped|skill issue|crash.?out|bro)\b/i.test(all + fs.readFileSync(path.join(DIR, 'page.js'), 'utf8').replace(/'aura'|D\.aura/g, '')), 'internet slang: Yasseen had it taken out');
  assert.ok(!/—|–/.test(all), 'no dashes'); for (const e of R.ERAS) assert.ok(L.ERA[e.id].lines.length >= 5, e.id);
});

test('every sound asked for exists, and none can pass the ceiling', () => {
  assert.ok(S.CEILING <= .5); const src = fs.readFileSync(path.join(DIR, 'sound.js'), 'utf8'), has = new Set([...src.matchAll(/(?:^|[\s,{])(\w+): \(t, v/gm)].map(m => m[1])); assert.ok(has.size > 40);
  for (const n of SC.SFX) assert.ok(has.has(n), 'scenes ask for ' + n);
  for (const f of ['page.js', 'world.js', 'hands.js', 'side.js', 'moves.js', 'scenes.js']) for (const m of fs.readFileSync(path.join(DIR, f), 'utf8').matchAll(/\bsfx\('(\w+)'/g)) assert.ok(has.has(m[1]), f + ' asks for ' + m[1]);
});

test('it stays calm: no pictures popping up, no colour splitting, few words over the board', () => {
  const page = fs.readFileSync(path.join(DIR, 'page.js'), 'utf8'), fry = fs.readFileSync(path.join(DIR, 'fry.js'), 'utf8'), html = fs.readFileSync(path.join(ROOT, 'site/deep-fried.html'), 'utf8');
  assert.ok(!/id="pops"|id="fries"/.test(html)); assert.ok(!/airhorn|vinethud|hitmarker|'wub'|'siren'/.test(page)); assert.match(fry, /vec3 c = at\(u\);/);
  assert.ok((page.match(/\bcall\(/g) || []).length <= 12, 'a call over the board is for what changes the game; the rest goes in the list');
});

test('the page is served, its files exist, and low graphics asks for none of the 3D', async () => {
  const s = createApp({ dbPath: ':memory:' }).app.listen(0, '127.0.0.1'); await new Promise(r => s.once('listening', r)); const base = 'http://127.0.0.1:' + s.address().port;
  try {
    const html = await (await fetch(base + '/deep-fried')).text(), src = [...html.matchAll(/<script\b[^>]*\bsrc="(\/[^"]+)/g)].map(m => m[1]); assert.ok(src.length >= 8);
    const page = fs.readFileSync(path.join(DIR, 'page.js'), 'utf8'), parts = JSON.parse(/PARTS = (\[[^\]]+\])/.exec(page)[1].replace(/'/g, '"'));
    for (const u of src.concat(parts, '/deep-fried.css')) { const r = await fetch(base + u); assert.equal(r.status, 200, u); await r.arrayBuffer(); }
    assert.ok(!src.some(u => /three|world|mobs|hands|side\.|moves|fry/.test(u)), 'the 3D is loaded only when a game starts');
    assert.match(html, /flickering/); assert.match(html, /id="calm0"/); assert.match(html, /id="vol"/); assert.match(page, /prefers-reduced-motion/);
  } finally { s.close(); s.closeAllConnections(); }
});
