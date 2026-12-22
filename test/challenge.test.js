// Being challenged, and challenging (site/challenge.js, server/social.js): who, their rating, which game, the time left;
// never an Accept in the middle of a game against someone; the sender hears whether it was seen, answered or ran out.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const http = require('node:http');
const { createApp } = require('../server/app.js');
const { createChallenges } = require('../server/social.js');
const src = readFileSync(path.join(__dirname, '../site/challenge.js'), 'utf8');
const W = require('../site/challenge.js').words;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// just enough page for the cards: elements that know the buttons and lines written into them
function browser(t, shared = new Map()){
  const made = [], posts = [], notes = [], timers = [];
  class El {
    constructor(tag){ Object.assign(this, { tag, dataset: {}, kids: [], on: {}, html: '', textContent: '', className: '' }); made.push(this); }
    set innerHTML(h){ this.html = h; this.btn = [...h.matchAll(/<button([^>]*)>([^<]*)/g)].map(m => ({ dataset: { a: (/data-a="(\w+)"/.exec(m[1]) || [])[1] }, textContent: m[2], disabled: false, closest(){ return this; } }));
      this.time = /<time>/.test(h) ? { textContent: '' } : null; this.note = /sqc-e/.test(h) ? { textContent: '', classList: { add(){} } } : null; }
    get innerHTML(){ return this.html; }
    querySelector(q){ return q === 'time' ? this.time : q === '.sqc-e' ? this.note : null; } querySelectorAll(){ return this.btn || []; }
    append(...e){ for (const x of e){ x.up = this; this.kids.push(x); } } prepend(x){ x.up = this; this.kids.unshift(x); } remove(){ if (this.up) this.up.kids = this.up.kids.filter(x => x !== this); } setAttribute(){} addEventListener(k, f){ this.on[k] = f; }
  }
  const document = { hidden: false, title: 'Squareless Chess', on: {}, head: new El('head'), body: new El('body'), createElement: x => new El(x), addEventListener(k, f){ this.on[k] = f; } };
  const w = { document, console, encodeURIComponent, setTimeout: (f, ms) => { const k = setTimeout(f, ms); timers.push(k); return k; }, setInterval: (f, ms) => { const k = setInterval(f, ms); timers.push(k); return k; }, clearInterval, clearTimeout,
    localStorage: { getItem: k => shared.has(k) ? shared.get(k) : null, setItem: (k, v) => shared.set(k, String(v)) }, addEventListener(){},
    SquarelessSfx: { muted: () => w.quiet === true, audio: () => ({ ctx: { currentTime: 0, createOscillator: () => ({ frequency: { setValueAtTime: f => notes.push(f) }, connect(){}, start(){}, stop(){} }), createGain: () => ({ gain: { setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){} }, connect(){} }) } }) },
    fetch: async u => { posts.push(u.replace('/api/challenges/', '')); return { ok: !w.refuse, json: async () => w.refuse ? { error: w.refuse } : {} }; } };
  w.window = w; vm.createContext(w); vm.runInContext(src, w); t.after(() => timers.forEach(clearTimeout));
  const cards = () => made.filter(e => e.className === 'sqc-c' && e.up && e.up.kids.includes(e));
  return { w, document, posts, notes, cards, C: w.SquarelessChallenges, press: async (card, a) => { const b = card.btn.find(x => x.dataset.a === a); assert.ok(b, a + ' is there'); await card.on.click({ target: b }); return b; } };
}
const NOW = Date.now(), c = (o = {}) => ({ id: 'c1', mode: 'realtime', rated: true, status: 'pending', expires_at: NOW + 582000, from: { username: 'bobby', elo: 1312 }, to: { username: 'alice', elo: 1200 }, ...o });
const answer = o => ({ now: Date.now(), busy: false, incoming: [], outgoing: [], answered: [], ...o });

test('the words: the game, the time left, and what the sender reads while waiting', () => {
  assert.equal(W.gameText(c()), 'Rated real-time'); assert.equal(W.gameText(c({ mode: 'chess', tc: '15+10', rated: false })), 'Unrated regular chess, 15 min + 10 s');
  assert.equal(W.leftText(c(), NOW), '9:42 left'); assert.equal(W.leftText(c(), NOW + 9e6), '0:00 left');
  const w = o => W.waitText(c(o), 'Bobby', NOW);
  assert.equal(w(), 'Challenge sent to alice, a rated real-time game. Waiting for them to see it. 9:42 left.'); assert.match(w({ seen: true }), /^alice has seen your challenge/); assert.match(w({ rated: false }), /, an unrated/);
  assert.match(w({ seen: true, later: true }), /in a game and will answer after it/); assert.match(w({ busy: true }), /in a game right now/); assert.match(w({ status: 'accepted' }), /^alice accepted/);
  assert.match(W.waitText(c({ status: 'accepted' }), 'alice', NOW), /^Waiting for bobby/);
  assert.equal(W.endText(c({ status: 'declined' }), 'bobby'), 'alice declined your challenge.'); assert.match(W.endText(c({ status: 'expired' }), 'bobby'), /didn\u2019t see your challenge/); assert.match(W.endText(c({ status: 'expired', seen: true }), 'bobby'), /didn\u2019t answer/); assert.match(W.endText(c({ status: 'expired', agreed: true }), 'bobby'), /never started/);
});

test('a challenge: a card with everything on it, marked as seen, one low note over all tabs, and Accept opens the board', async t => {
  const store = new Map(), a = browser(t, store), b = browser(t, store), gone = [], A = a.C.create({ go: x => gone.push(x.id) }), B = b.C.create({});
  A.feed(answer({ incoming: [c()] })); B.feed(answer({ incoming: [c({ seen: true })] }));
  const [card] = a.cards(); assert.match(card.html, /bobby/); assert.match(card.html, /1312/); assert.match(card.html, /Rated real-time/); assert.match(card.time.textContent, /^9:\d\d left$/);
  assert.deepEqual(card.btn.map(x => x.textContent), ['Accept', 'Decline']); assert.deepEqual(a.posts, ['c1/seen']); assert.deepEqual(b.posts, []);
  assert.deepEqual(a.notes, [196], 'low'); assert.deepEqual(b.notes, [], 'the other tab stays quiet'); A.feed(answer({ incoming: [c({ seen: true })] })); assert.equal(a.notes.length, 1);
  A.feed(answer({ incoming: [c({ seen: true }), c({ id: 'c2', mode: 'turns' })] })); assert.equal(a.notes.length, 1, 'nobody can keep the bell ringing');
  await a.press(card, 'accept'); assert.deepEqual(gone, [], 'not under a finger that was already coming down'); await sleep(360);
  await a.press(card, 'accept'); assert.deepEqual(gone, ['c1']); assert.ok(a.posts.includes('c1/accept'));
  const q = browser(t); q.w.quiet = true; q.C.create({}).feed(answer({ incoming: [c()] })); assert.deepEqual(q.notes, [], 'the sound switch is obeyed'); assert.equal(q.cards().length, 1);
});

test('in a game: no Accept against someone, a second press when it would end a game here, and it comes back afterwards', async t => {
  const p = browser(t); let busy = 'online'; const gone = [], C = p.C.create({ busy: () => busy, place: () => 'game', go: x => gone.push(x.id) });
  C.feed(answer({ incoming: [c()] })); let [card] = p.cards(); assert.deepEqual(card.btn.map(x => x.dataset.a), ['later', 'decline']); assert.match(card.up.className, /game/, 'laid out beside the board');
  await sleep(360); await p.press(card, 'later'); assert.ok(p.posts.includes('c1/later'));
  C.feed(answer({ incoming: [c({ later: true })] })); assert.ok(!p.cards().some(k => k.btn.length), 'no buttons for the rest of the game');
  const again = browser(t); busy = null; const D = again.C.create({ busy: () => busy }); D.feed(answer({ incoming: [c({ later: true })] })); assert.deepEqual(again.cards()[0].btn.map(x => x.dataset.a), ['accept', 'decline']);
  D.feed(answer({ busy: true, incoming: [c({ id: 'c9' })] })); assert.ok(again.cards().find(k => k.dataset.id === 'c9').btn.every(x => x.dataset.a !== 'accept'), 'a game in another tab counts too');
  const l = browser(t), L = l.C.create({ busy: () => 'local', go: x => gone.push(x.id) }); L.feed(answer({ incoming: [c()] })); await sleep(360);
  const b = await l.press(l.cards()[0], 'accept'); assert.equal(b.textContent, 'End this game?'); assert.deepEqual(gone, []); await l.press(l.cards()[0], 'accept'); assert.deepEqual(gone, ['c1']);
});

test('the tab in the background says it in its title, and only until it is looked at', t => {
  const p = browser(t), C = p.C.create({}); p.document.hidden = true; C.feed(answer({ incoming: [c()] }));
  assert.match(p.document.title, /bobby challenges you to a rated real-time game/); assert.deepEqual(p.posts, [], 'not seen yet'); p.document.hidden = false; p.document.on.visibilitychange(); assert.equal(p.document.title, 'Squareless Chess');
  C.feed(answer({ incoming: [c()] })); assert.deepEqual(p.posts, ['c1/seen']); C.feed(answer({})); assert.match(p.cards()[0].html, /no longer open/);
});

test('the sender hears of it on any page: accepted, declined, ran out; not on the page that waits for it', async t => {
  const p = browser(t); let here = null; const gone = [], C = p.C.create({ waiting: () => here, go: x => gone.push(x.id) }), mine = o => c({ from: { username: 'alice' }, to: { username: 'bobby', elo: 1312 }, ...o });
  here = 'c1'; C.feed(answer({ outgoing: [mine({ status: 'accepted' })] })); assert.equal(p.cards().length, 0); here = null;
  C.feed(answer({ outgoing: [mine({ status: 'accepted' })] })); assert.match(p.cards()[0].html, /bobby accepted/); await sleep(360); await p.press(p.cards()[0], 'go'); assert.deepEqual(gone, ['c1']);
  C.feed(answer({ answered: [mine({ id: 'c3', status: 'declined' })] })); assert.match(p.cards()[0].html, /bobby declined your challenge/); await sleep(360); await p.press(p.cards()[0], 'ok');
  C.feed(answer({ answered: [mine({ id: 'c3', status: 'declined' })] })); assert.equal(p.cards().length, 0, 'told once');
});

test('the server: ratings and time on it, seen, after this game, and running out on time', async t => {
  let clock = 1e12; const heard = [], S = createChallenges(() => clock, { elo: (u, m) => m === 'chess' ? 1000 : u.elo, busy: id => id === 2 });
  S.onChange(x => heard.push([x.status, !!x.seen, !!x.later])); const a = { id: 1, username: 'ann', elo: 1210.4 }, b = { id: 2, username: 'ben', elo: 1500 };
  const { challenge: x } = S.create(a, b, 'turns', true); let v = S.forUser(1).outgoing[0];
  assert.deepEqual([v.from.elo, v.to.elo, v.expires_at - clock, v.seen, v.busy], [1210, 1500, 600000, false, true]); assert.equal(S.forUser(2).busy, true); assert.equal(S.forUser(1).busy, false);
  S.seen(x); S.seen(x); S.later(x); assert.deepEqual(heard, [['pending', false, false], ['pending', true, false], ['pending', true, true]]); assert.equal(S.forUser(1).outgoing[0].expires_at - clock, 1200000);
  S.later(x); clock += 1200001; assert.equal(S.forUser(2).incoming.length, 0); assert.deepEqual(S.forUser(1).answered.map(q => q.status), ['expired']); assert.equal(S.get(x.id), null, 'nobody can accept it any more');
  clock += 61000; assert.deepEqual(S.forUser(1).answered, []);
  const y = S.create(a, b, 'chess', false, '5+0').challenge; S.set(y, 'cancelled', 1); assert.deepEqual(S.forUser(1).answered, [], 'your own doing is no news'); assert.equal(S.view(y).from.elo, 1000);
});

test('the site: only the other player can say seen or later, and the answer reaches the sender', async t => {
  const app = createApp({ dbPath: ':memory:', community: false }), server = http.createServer(app.app); await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => { server.closeAllConnections(); server.close(); });
  const base = 'http://127.0.0.1:' + server.address().port, user = async name => { let cookie = ''; const call = async (m, u, b) => { const r = await fetch(base + u, { method: m, headers: { 'content-type': 'application/json', cookie }, body: b && JSON.stringify(b) }); if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]; return { status: r.status, json: await r.json() }; };
    assert.equal((await call('POST', '/api/signup', { username: name, password: 'longenough' })).status, 201); return { get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}) }; };
  const a = await user('ann'), b = await user('ben'), x = (await a.post('/api/challenges', { to: 'ben', mode: 'chess', tc: '5+0' })).json;
  assert.equal(x.from.elo, 1200); assert.equal((await a.post(`/api/challenges/${x.id}/seen`)).status, 403); assert.equal((await b.post(`/api/challenges/${x.id}/seen`)).json.seen, true);
  assert.equal((await b.post(`/api/challenges/${x.id}/later`)).json.later, true); assert.equal((await a.get('/api/challenges')).json.outgoing[0].later, true);
  await b.post(`/api/challenges/${x.id}/decline`); assert.equal((await b.post(`/api/challenges/${x.id}/later`)).status, 409);
  const d = (await a.get('/api/challenges')).json; assert.deepEqual(d.answered.map(q => [q.id, q.status]), [[x.id, 'declined']]); assert.equal(d.outgoing.length, 0); assert.doesNotMatch(JSON.stringify(d), /is_bot|"id":\d/);
});
