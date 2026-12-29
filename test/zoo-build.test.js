// The keeper's own house (zoo/build-rules.js): the room she had is room one exactly as it was, whatever is built after it; rooms
// always hold together, nothing placed is ever lost, everything can be taken back, and only the server decides.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const Z = require('../zoo/sim.js');
const B = require('../zoo/build-rules.js');

const T0 = Date.parse('2027-03-01T15:00:00Z'), H = Z.HOUR, ROOT = path.join(__dirname, '..');
const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8'));
const copy = v => JSON.parse(JSON.stringify(v));
const zoo = (hearts = 0) => { const s = Z.newState(T0, 'K'); s.hearts = hearts; Z.tick(s, T0); return s; };
const ok = (s, a) => { const r = Z.act(s, a, s.last); assert.ok(r.ok, JSON.stringify(a) + ' ' + r.error); return r; };
const no = (s, a, why) => { const was = JSON.stringify(s), r = Z.act(s, a, s.last); assert.equal(r.ok, false, JSON.stringify(a)); if (why) assert.match(r.error, why); assert.equal(JSON.stringify(s), was, 'a refusal changes nothing: ' + JSON.stringify(a)); };
// what must be true of every house
function sound(s, note = ''){
  const h = s.home, d = B.dims(s), g = B.ground(Object.assign({}, s, { decor: Object.assign({}, s.decor, { placed: [] }) })); // bare floors: the doors alone
  assert.equal(Math.min(...h.rooms.map(r => r.x)), 0, note); assert.equal(Math.min(...h.rooms.map(r => r.y)), 0, note); assert.ok(d.w <= B.PLAN.w && d.h <= B.PLAN.h, note);
  assert.equal(new Set(h.rooms.map(r => r.id)).size, h.rooms.length); assert.ok(h.rooms.some(r => r.id === 1), 'room one stays');
  for (const a of h.rooms) for (const b of h.rooms) if (a !== b) assert.ok(!B.clash(a, b), note + ' rooms overlap');
  const e = B.exit(s), seen = new Set(), q = [[e.x, e.y - 1]]; assert.ok(B.frontFree(h, B.roomOf(h, h.front.r), h.front.at), note + ' front door');
  while (q.length){ const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || !g.walk(x, y)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  for (const r of h.rooms) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y + 2; y < r.y + r.h; y++) assert.ok(seen.has(x + ',' + y), note + ' every floor can be reached from the front door');
  const n = {}; for (const p of s.decor.placed){ n[p.item] = (n[p.item] || 0) + 1; const r = B.roomOf(h, B.rOf(p)), t = Z.BY_DECOR[p.item]; assert.ok(r, note + ' in a room that is there'); const [w, hh] = B.sizeOf(t, p.f); assert.ok(p.x >= 0 && p.y >= 0 && p.x + w <= r.w && p.y + hh <= (t.wall ? 2 : r.h), note + ' inside its room'); }
  for (const i in n) assert.ok(n[i] <= s.decor.owned[i], note + ' nothing out that is not owned: ' + i);
}

test('every zoo saved before: the room is room one, with everything in it where it was', () => {
  for (const [name, { state }] of Object.entries(OLD)){
    const s = copy(state); Z.upgrade(s); sound(s, name);
    if (!state.home) assert.deepEqual(copy(s.home), { rooms: [{ id: 1, x: 0, y: 0, w: 12, h: 9 }], doors: [], front: { r: 1, at: 5 }, out: null, rights: 4, past: [], seen: false }, name);
    for (const k of ['placed', 'wall', 'floor', 'walls', 'floors']) assert.deepEqual(copy(s.decor[k]), state.decor[k], name + ' ' + k); if (state.home) continue;
    assert.deepEqual(B.things(s).map(p => [p.uid, p.item, p.x, p.y]), state.decor.placed.map(p => [p.uid, p.item, p.x, p.y]), name + ': at the same place on the map');
    assert.deepEqual(B.paint(s, s.home.rooms[0], 'wall'), { p: state.decor.wall }); assert.deepEqual(B.exit(s).x, 5); assert.deepEqual(B.dims(s), { w: 12, h: 9, wall: 2 });
    // build all round it: room one and its things never move within it
    const was = copy(s.decor.placed); s.hearts = 5000;
    for (let i = 0; i < 6; i++){ const sp = B.spots(s, 6, 7); ok(s, { type: 'home-add', w: 6, h: 7, x: sp[i % sp.length].x, y: sp[i % sp.length].y }); sound(s, name); }
    const hung = s.decor.placed.map(p => p.uid); assert.deepEqual(was.filter(p => hung.includes(p.uid)), copy(s.decor.placed), name);
    assert.ok(was.length - hung.length <= 6, 'only what hung just where a door came is put away'); for (const p of was) assert.ok(s.decor.owned[p.item] >= state.decor.owned[p.item]);
  }
});

test('rooms: placed where they touch, moved, made larger with the neighbours making way, taken away with everything given back', () => {
  const s = zoo(); assert.equal(B.roomPrice(s), 0);
  no(s, { type: 'home-add', w: 6, h: 7, x: 30, y: 0 }, /touch/); no(s, { type: 'home-add', w: 6, h: 7, x: 5, y: 0 }, /in the way/); no(s, { type: 'home-add', w: 3, h: 7, x: 13, y: 0 }); no(s, { type: 'home-add', w: 6, h: 7, x: '13', y: 0 });
  const kitchen = ok(s, { type: 'home-add', w: 6, h: 7, x: 13, y: 0 }).room, bed = ok(s, { type: 'home-add', w: 8, h: 8, x: 0, y: 9 }).room; sound(s);
  assert.deepEqual(s.home.doors.map(d => [d.a, d.b, d.k]), [[1, kitchen, 'door'], [1, bed, 'door']]); assert.equal(s.home.front.r === 1 && s.home.front.at < 8, false, 'the way out moved off the new room');
  ok(s, { type: 'place', item: 'chair', x: 2, y: 3, r: kitchen }); ok(s, { type: 'place', item: 'picture', x: 0, y: 0, r: kitchen });
  ok(s, { type: 'home-size', r: 1, w: 14, h: 9 }); sound(s); assert.equal(B.roomOf(s.home, kitchen).x, 15, 'the kitchen made way');
  ok(s, { type: 'home-size', r: 1, w: 10, h: 9 }); assert.equal(B.roomOf(s.home, kitchen).x, 11); sound(s);
  const r = ok(s, { type: 'home-size', r: kitchen, w: 4, h: 6 }); assert.equal(r.stowed, 0); ok(s, { type: 'shift', uid: s.decor.placed[0].uid, x: 3, y: 5, r: kitchen }); ok(s, { type: 'home-size', r: kitchen, w: 5, h: 6 }); ok(s, { type: 'shift', uid: s.decor.placed[0].uid, x: 4, y: 5, r: kitchen });
  assert.equal(ok(s, { type: 'home-size', r: kitchen, w: 4, h: 6 }).stowed, 1, 'the chair no longer fits'); assert.equal(s.decor.owned.chair, 1);
  no(s, { type: 'home-drop', r: 1 }, /first room stays/); const attic = ok(s, { type: 'home-add', w: 4, h: 6, x: 16, y: 0 }).room; no(s, { type: 'home-drop', r: kitchen }, /touch/);
  ok(s, { type: 'home-drop', r: attic }); ok(s, { type: 'home-drop', r: kitchen }); sound(s); assert.equal(s.decor.owned.picture, 1); assert.equal(s.decor.placed.length, 0);
  // left of and above room one: the plan slides, the house stays whole
  ok(s, { type: 'home-add', w: 5, h: 6, x: -6, y: 0 }); ok(s, { type: 'home-add', w: 6, h: 6, x: 6, y: -6 }); sound(s); assert.equal(B.roomOf(s.home, 1).x, 6); assert.equal(B.roomOf(s.home, 1).y, 6);
});

test('doors: one is always there, more can be made, moved, opened wide and shut again', () => {
  const s = zoo(), k = ok(s, { type: 'home-add', w: 8, h: 8, x: 13, y: 0 }).room;
  no(s, { type: 'home-door', a: 1, b: k, k: 'none' }, /only way/); no(s, { type: 'home-door', a: 1, b: 7, k: 'door' }); no(s, { type: 'home-door', a: 1, b: k, at: 0, k: 'door' }, /does not fit/);
  ok(s, { type: 'home-door', a: k, b: 1, at: 2, k: 'arch' }); assert.deepEqual(copy(s.home.doors), [{ a: 1, b: k, at: 2, k: 'arch' }]); ok(s, { type: 'home-door', a: 1, b: k, k: 'open' }); sound(s); assert.equal(B.passages(s.home)[0].n, 6);
  const low = ok(s, { type: 'home-add', w: 9, h: 7, x: 13, y: 8 }).room; assert.ok(low); ok(s, { type: 'place', item: 'chair', x: 1, y: 2, r: low });
  no(s, { type: 'place', item: 'table', x: B.passages(s.home).find(p => p.b === low).lo - B.roomOf(s.home, low).x, y: 2, r: low }, /block the door/);
  no(s, { type: 'home-front', r: 1, at: 11 }); ok(s, { type: 'home-front', r: 1, at: 1 }); assert.equal(B.exit(s).x, 1); sound(s);
});

test('things: turned, painted, on rugs and on tables, put out; free ones never run out', () => {
  const s = zoo(500);
  ok(s, { type: 'place', item: 'plainrug', x: 3, y: 4 }); ok(s, { type: 'place', item: 'table', x: 3, y: 4 }); const v = ok(s, { type: 'place', item: 'vase', x: 3, y: 4, c: 'red' }).uid; no(s, { type: 'place', item: 'books', x: 3, y: 4 }); no(s, { type: 'place', item: 'chair', x: 4, y: 4 });
  assert.equal(B.things(s).find(p => p.uid === v).lift, 9, 'the vase stands on the table');
  for (let i = 0; i < 5; i++) ok(s, { type: 'place', item: 'chair', x: 6 + i, y: 6, f: i % 4 });
  no(s, { type: 'place', item: 'bigsofa', x: 0, y: 7 }, /get another/); ok(s, { type: 'buy', item: 'bigsofa' }); const sofa = ok(s, { type: 'place', item: 'bigsofa', x: 0, y: 6 }).uid;
  ok(s, { type: 'home-look', uid: sofa, f: 1 }); assert.deepEqual(B.things(s).find(p => p.uid === sofa).h, 3); ok(s, { type: 'home-look', uid: sofa, c: 'navy' }); ok(s, { type: 'home-look', uid: sofa, c: 'sage' }); assert.equal('c' in s.decor.placed.find(p => p.uid === sofa), false, 'its own colour is not written down');
  no(s, { type: 'home-look', uid: sofa, c: 'gold' }); no(s, { type: 'home-look', uid: sofa, c: 'constructor' }); no(s, { type: 'home-look', uid: sofa, f: 4 }); no(s, { type: 'home-look', uid: sofa, off: true });
  const l = ok(s, { type: 'place', item: 'glowlamp', x: 11, y: 8 }).uid; ok(s, { type: 'home-look', uid: l, off: true }); no(s, { type: 'home-look', uid: l, off: 'no' });
  const p = ok(s, { type: 'place', item: 'picture', x: 5, y: 0 }).uid; ok(s, { type: 'home-hang', uid: p, k: 'art', pic: 'sea' }); no(s, { type: 'home-hang', uid: p, k: 'art', pic: 'x' }); no(s, { type: 'home-hang', uid: p, k: 'photo', pic: 'abcdef' }, /scrapbook/); no(s, { type: 'home-hang', uid: v, k: 'art', pic: 'sea' });
  ok(s, { type: 'home-hang', uid: p, k: 'pet', pic: s.animals[0].id }); assert.deepEqual(s.decor.placed.find(q => q.uid === p).pic.genes, s.animals[0].genes);
});

test('paint and the outside: free colours, bought papers, words from the list only', () => {
  const s = zoo(100), k = ok(s, { type: 'home-add', w: 8, h: 8, x: 13, y: 0 }).room;
  ok(s, { type: 'home-paint', r: k, part: 'wall', p: 'stripe', c: 'mint' }); ok(s, { type: 'home-paint', r: 1, part: 'floor', p: 'tiles' }); assert.equal(s.decor.floor, 'oak', 'what room one wore is still known');
  no(s, { type: 'home-paint', r: k, part: 'wall', p: 'peach' }, /Get/); ok(s, { type: 'buy', item: 'peach' }); ok(s, { type: 'home-paint', r: k, part: 'wall', p: 'peach' }); no(s, { type: 'home-paint', r: k, part: 'wall', p: 'peach', c: 'red' }); no(s, { type: 'home-paint', r: k, part: 'wall', p: 'rainbows' }, /Get/); no(s, { type: 'home-paint', r: k, part: 'roof', p: 'plain' });
  ok(s, { type: 'floor', id: 'oak' }); assert.deepEqual(B.paint(s, s.home.rooms[0], 'floor'), { p: 'oak' }, 'back to what it was'); no(s, { type: 'wall', id: 'plain' });
  assert.equal(s.home.out, null); ok(s, { type: 'home-out', set: { roof: 'thatch', roofc: 'honey' } }); assert.equal(s.home.out.door, 'panel'); ok(s, { type: 'home-out', set: { text: 'Home <b>' } }); assert.equal(s.home.out.text, 'Home b');
  for (const set of [{ roof: 'x' }, { roofc: 'x' }, { constructor: 'x' }, {}, [], 'x', { text: 5 }]) no(s, { type: 'home-out', set }); ok(s, { type: 'home-out', set: null }); assert.equal(s.home.out, null);
  const names = [...Z.DECOR, ...Z.WALLS, ...Z.FLOORS].map(x => x.id); assert.equal(new Set(names).size, names.length, 'no two things in the shop share an id');
  assert.ok(Z.DECOR.filter(d => d.free).length >= 12); for (const d of Z.DECOR) assert.ok(d.free || d.keep ? d.price === 0 : d.price > 0 || ['bed', 'kitchen', 'vetdesk'].includes(d.id), d.id); for (const d of Z.DECOR) assert.ok(d.price <= 90 && B.SETS.some(x => x.id === d.set), d.id);
});

test('taking back: each step of a long afternoon, in order, down to the house as it was', () => {
  const s = zoo(3000), r = Z.rng('undo'), any = l => l[Math.floor(r() * l.length)], look = () => JSON.stringify([s.decor.placed, s.decor.wall, s.decor.floor, s.home.rooms, s.home.doors, s.home.front, s.home.out]);
  for (const id of ['bigbed', 'sofa', 'rug', 'mint', 'moss', 'dining']) ok(s, { type: 'buy', item: id });
  const steps = [look()]; let did = 0;
  while (did < 18){ const n = s.home.past.length, was = look(), res = Z.act(s, move(s, r, any), s.last); if (res.ok && look() !== was){ did++; assert.equal(s.home.past.length, n + 1); steps.push(look()); } sound(s); }
  while (steps.length > 1){ assert.equal(look(), steps.pop()); ok(s, { type: 'home-undo' }); sound(s); } assert.equal(look(), steps[0]); no(s, { type: 'home-undo' }, /nothing/);
  // what was put away and then given to a friend cannot come back
  const u = ok(s, { type: 'place', item: 'sofa', x: 1, y: 3 }).uid; ok(s, { type: 'stow', uid: u }); assert.ok(Z.act(s, { type: 'desk-give', kind: 'decor', item: 'sofa', note: '' }, s.last, { desk: true }).ok); assert.equal(ok(s, { type: 'home-undo' }).short, 1); sound(s);
});
function move(s, r, any){
  const n = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1)), rooms = s.home.rooms, id = any(rooms).id, p = s.decor.placed.length ? any(s.decor.placed) : { uid: 1 }, w = n(4, 9), h = n(6, 10), k = r();
  if (k < 0.3) return { type: 'place', item: any(Object.keys(s.decor.owned).concat(Z.DECOR.filter(d => d.free).map(d => d.id))), x: n(0, 11), y: n(0, 9), r: id, f: n(0, 3), c: r() < 0.3 ? any(B.COLORS).id : undefined };
  if (k < 0.4) return { type: 'shift', uid: p.uid, x: n(0, 11), y: n(0, 9), r: id }; if (k < 0.45) return { type: 'stow', uid: p.uid }; if (k < 0.55) return { type: 'home-look', uid: p.uid, f: n(0, 3) };
  if (k < 0.6) return { type: 'home-paint', r: id, part: any(['wall', 'floor']), p: any(['stripe', 'dots', 'tiles', 'carpet']), c: any(B.COLORS).id }; if (k < 0.62) return { type: any(['wall', 'floor']), id: any(['mint', 'moss', 'cream']) };
  if (k < 0.75){ const sp = B.spots(s, w, h); const q = sp.length ? any(sp) : { x: 0, y: 0 }; return { type: 'home-add', w, h, x: q.x, y: q.y }; }
  if (k < 0.82) return { type: 'home-size', r: id, w, h }; if (k < 0.87) return { type: 'home-move', r: id, x: n(-9, 25), y: n(-9, 20) }; if (k < 0.9) return { type: 'home-drop', r: id };
  if (k < 0.95) return { type: 'home-door', a: id, b: any(rooms).id, k: any(['door', 'arch', 'open', 'none']) }; if (k < 0.97) return { type: 'home-front', r: id, at: n(0, 9) }; return { type: 'home-out', set: { roof: any(['thatch', 'round']) } };
}

test('a storm of building, with junk: the house always holds, nothing is lost, hearts are only spent on what costs', () => {
  const JUNK = [undefined, null, NaN, -1, 0, 1, 1.5, 1e9, '', 'constructor', '__proto__', [], {}, true, 'x'.repeat(3000)];
  for (let i = 0; i < 6; i++){
    const s = zoo(4000), r = Z.rng('build' + i), any = l => l[Math.floor(r() * l.length)]; for (const d of Z.DECOR) if (d.price && r() < 0.3) Z.act(s, { type: 'buy', item: d.id }, s.last);
    for (let k = 0; k < 400; k++){
      const a = move(s, r, any), junk = r() < 0.2; if (junk){ const f = any(['item', 'uid', 'x', 'y', 'r', 'f', 'c', 'w', 'h', 'a', 'b', 'at', 'k', 'part', 'p', 'set']); a[f] = any(JUNK); }
      const owned = copy(s.decor.owned), hearts = s.hearts, price = a.type === 'home-add' ? B.roomPrice(s) : 0, res = Z.act(s, r() < 0.1 ? { type: 'home-undo' } : a, s.last);
      for (const id in owned) assert.ok(s.decor.owned[id] >= owned[id], id); assert.ok(s.hearts === hearts || s.hearts === hearts - price && res.ok); if (k % 8 === 0) sound(s, 'storm ' + i + ' ' + k);
    }
    assert.ok(JSON.stringify(s.home).length < 14000, 'the save stays small');
  }
});

test('the story, beds, wishes and places to live count every room; visitors and photos see them', () => {
  const s = zoo(900), k = ok(s, { type: 'home-add', w: 8, h: 8, x: 13, y: 0 }).room; ok(s, { type: 'buy', item: 'nest' }); ok(s, { type: 'place', item: 'nest', x: 2, y: 4, r: k });
  assert.ok(Z.stepDone(s, { has: 'decor', item: 'nest' })); for (let i = 0; i < 9; i++) ok(s, { type: 'place', item: 'picture', x: i < 5 ? i : i, y: i < 5 ? 0 : 1, r: i < 5 ? 1 : 1 }); assert.ok(Z.stepDone(s, { has: 'placed', n: 10 }));
  const a = s.animals[0]; a.where = 'house'; a.rest = 20; ok(s, { type: 'place', item: 'bed', x: 6, y: 5, r: k }); ok(s, { type: 'nap', id: a.id }); assert.equal(a.bed, s.decor.placed.find(p => p.item === 'bed').uid);
  const v = Z.visitView(s); assert.deepEqual(v.home.past, []); assert.equal(v.home.rooms.length, 2); assert.ok(s.home.past.length);
  const photo = Z.act(s, { type: 'desk-photo', place: 'house', x: 13 * 16, y: 0, frame: 'none', caption: '', pets: [{ id: a.id, x: 15 * 16, y: 80, f: 1 }], me: null, stickers: [] }, s.last, { desk: true }).photo, st = Z.photoState(copy(photo), s.last);
  assert.deepEqual(B.dims(st), B.dims(s)); assert.ok(B.things(st).some(p => p.item === 'nest' && p.x === 15)); assert.equal(st.home.rooms[1].wall.p, 'plain');
  // a photo from before there were rooms
  const old = Z.photoState({ v: 1, place: 'house', x: 0, y: 0, frame: 'none', caption: '', pets: [], me: null, stickers: [], room: { wall: 'mint', floor: 'moss', placed: [{ item: 'bed', x: 3, y: 4 }] } }, 0); assert.deepEqual(B.paint(old, old.home.rooms[0], 'wall'), { p: 'mint' }); assert.equal(B.things(old)[0].x, 3);
});

test('the server: her own photo in a frame, nobody else\u2019s; it cannot be thrown away while it hangs; a visitor sees it without its words; the yard keeps the house in photos', async () => {
  const http = require('node:http'), { createApp } = require('../server/app.js'), clock = { t: Date.parse('2026-12-27T15:00:00Z') }, a = createApp({ dbPath: ':memory:', community: false, now: () => clock.t }), server = http.createServer(a.app); await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const player = async (name, admin) => { const r = await fetch(base + '/api/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), cookie = r.headers.get('set-cookie').split(';')[0], { id } = await r.json(); a.db.prepare('UPDATE users SET username = ?, is_guest = 0, is_admin = ? WHERE id = ?').run(name, admin ? 1 : 0, id); const call = async (m, u, b) => { const x = await fetch(base + u, { method: m, headers: { 'content-type': 'application/json', cookie, origin: base }, body: b && JSON.stringify(b) }), t = await x.text(); let j = {}; try { j = JSON.parse(t); } catch (e) {} return Object.assign({ status: x.status, text: t }, j); }; return { id, get: u => call('GET', u), post: (u, b) => call('POST', u, b) }; };
    const boss = await player('boss', true), her = await player('sunny'); await boss.post('/api/zoo/access', { username: 'sunny' });
    const shot = { place: 'yard', x: 0, y: 0, frame: 'none', caption: 'our secret', pets: [], me: null, stickers: [] };
    for (const p of [boss, her]){ await p.get('/api/zoo/state'); assert.equal((await p.post('/api/zoo/act', { type: 'place', item: 'picture', x: 3, y: 0 })).status, 200); }
    assert.equal((await her.post('/api/zoo/act', { type: 'home-out', set: { roof: 'thatch', text: 'Home' } })).status, 200);
    const mine = await her.post('/api/zoo/photos', shot), other = await boss.post('/api/zoo/photos', shot); assert.ok(mine.id && other.id);
    const seen = (await her.get('/api/zoo/photos')).photos[0].photo; assert.equal(seen.outside.roof, 'thatch'); assert.equal(Z.photoState(seen, clock.t).home.out.text, 'Home');
    const uid = (await her.get('/api/zoo/state')).state.decor.placed.find(p => p.item === 'picture').uid;
    assert.equal((await her.post('/api/zoo/act', { type: 'home-hang', uid, k: 'photo', pic: other.id })).status, 400, 'not her photo');
    assert.equal((await her.post('/api/zoo/act', { type: 'home-hang', uid, k: 'photo', pic: mine.id })).status, 200);
    assert.equal((await her.post('/api/zoo/photos/remove', { id: mine.id })).status, 400); assert.equal((await her.get('/api/zoo/photos')).photos.length, 1);
    await her.post('/api/zoo/gate', { open: true }); const v = await boss.get('/api/zoo/visit/' + her.id); assert.equal(v.status, 200); assert.equal(v.state.home.hung[mine.id].place, 'yard'); assert.doesNotMatch(v.text, /our secret/); assert.deepEqual(v.state.home.past, []);
    assert.equal((await her.post('/api/zoo/act', { type: 'stow', uid })).status, 200); assert.equal((await her.post('/api/zoo/photos/remove', { id: mine.id })).status, 200);
    const page = await her.get('/zoo/all.js'); for (const w of ['ZooRooms', 'ZooBuildArt', 'ZooBuildPlan', 'ZooBuildOut']) assert.ok(page.text.includes(w), w);
  } finally { server.close(); server.closeAllConnections(); a.db.close(); }
});

test('every old save: the first room is what it was, thing for thing, and stands where it stood', () => {
  const fs = require('node:fs'), path = require('node:path'), old = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'zoo-old-saves.json'), 'utf8'));
  for (const [name, f] of Object.entries(old)){
    if (f.state.home) continue; const was = copy(f.state), s = copy(f.state); Z.act(s, { type: 'home-seen' }, f.at);
    assert.deepEqual(s.home.rooms, [{ id: 1, x: 0, y: 0, w: 12, h: 9 }], name); assert.equal(s.home.out, null); assert.deepEqual(s.decor.placed.slice(0, was.decor.placed.length), was.decor.placed, name); assert.equal(s.decor.wall, was.decor.wall); assert.equal(s.decor.floor, was.decor.floor);
    for (const [id, n] of Object.entries(was.decor.owned)) assert.ok(s.decor.owned[id] >= n, name + ' ' + id); const seen = B.things(s); for (const p of was.decor.placed){ const q = seen.find(x => x.uid === p.uid); assert.deepEqual([q.x, q.y, q.w, q.h], [p.x, p.y, Z.BY_DECOR[p.item].w, Z.BY_DECOR[p.item].h], name); } assert.deepEqual(B.exit(s), { x: 5, y: 9, r: s.home.rooms[0] });
  }
});
