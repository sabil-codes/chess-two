// Small daily finds in the world: a wishing well with one surprise a day, and three little treasures hidden outdoors each day,
// kept in a jar. Used by zoo/sim.js on the server and on the page alike. Pure, like sim.js: time and chance come from the caller.
// In a saved zoo: world = {wish: the day of the last wish (-1: never), day: the day `got` is for, got: [which of today's are found],
// jar: {kind: how many}}. Hearts are few: a wish 4 to 8, a find 2, so at most 14 a day.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./places.js'));
  else root.ZooWorld = factory(root.ZooPlaces);
})(typeof self !== 'undefined' ? self : this, function (PL){
  'use strict';
  const FIND_HEARTS = 2, A_DAY = 3;
  const KINDS = [
    { id: 'acorn', name: 'Acorn', line: 'It still has its little hat on.' },
    { id: 'shell', name: 'Curly shell', line: 'It sounds like the sea, or like a very small fan.' },
    { id: 'feather', name: 'Blue feather', line: 'Somebody is one feather lighter today.' },
    { id: 'button', name: 'Lost button', line: 'Somewhere, a coat is flapping.' },
    { id: 'marble', name: 'Marble', line: 'There is a whole sky inside it.' },
    { id: 'clover', name: 'Four-leaf clover', line: 'You counted twice. Four!' },
    { id: 'star', name: 'Fallen star', line: 'It is still a tiny bit warm.' },
    { id: 'key', name: 'Tiny key', line: 'It opens something very small. Nobody knows what.' },
    { id: 'bell', name: 'Little bell', line: 'One soft ting, and everybody looks up.' },
    { id: 'pinecone', name: 'Pine cone', line: 'A hedgehog in disguise? No. A pine cone.' },
    { id: 'seaglass', name: 'Sea glass', line: 'The waves have been polishing it for years.' },
    { id: 'snail', name: 'Snail house', line: 'Empty, and very tidy. The owner has moved up in the world.' },
  ];
  const BY_KIND = Object.fromEntries(KINDS.map(k => [k.id, k]));
  const CLOSED = 'The well is still dry. It fills up once the first chapter is done.';
  const ready = s => s.story.done.includes('home');
  function upgrade(s){
    const w = s.world && typeof s.world === 'object' ? s.world : s.world = {};
    if (!Number.isInteger(w.wish)) w.wish = -1; if (!Number.isInteger(w.day)) w.day = -1; if (!Array.isArray(w.got)) w.got = []; if (!w.jar || typeof w.jar !== 'object') w.jar = {};
    return s;
  }
  // today's three: [{i, at, x, y (tile), dx, dy (within it), kind}]. The first is always in the yard; the others may be in any open place outdoors
  function finds(s, day, rng){
    if (!ready(s)) return [];
    const open = ['yard', ...PL.AREAS.filter(a => a.decorate && PL.isOpen(s, a.id)).map(a => a.id)], out = [];
    for (let i = 0; i < A_DAY; i++){
      const r = rng('find:' + s.created + ':' + day + ':' + i), at = i ? open[Math.floor(r() * open.length)] : 'yard', m = PL.mapOf(at), keep = PL.KEEP[at] || [], kind = KINDS[Math.floor(r() * KINDS.length)].id;
      for (let n = 0; n < 200; n++){
        const x = 1 + Math.floor(r() * (m.w - 2)), y = 2 + Math.floor(r() * (m.h - 4));
        if (m.solid(x, y) || m.over.has(x + ',' + y) || m.rows[y][x] === '>' || keep.some(k => k[0] === x && k[1] === y) || out.some(f => f.at === at && Math.abs(f.x - x) + Math.abs(f.y - y) < 4)) continue;
        out.push({ i, at, x, y, dx: 4 + Math.floor(r() * 9), dy: 5 + Math.floor(r() * 8), kind }); break;
      }
    }
    return out;
  }
  const left = (s, day, rng) => finds(s, day, rng).filter(f => !(s.world.day === day && s.world.got.includes(f.i)));
  const wished = (s, day) => s.world.wish === day;
  const put = (s, kind) => { s.world.jar[kind] = (Object.prototype.hasOwnProperty.call(s.world.jar, kind) ? s.world.jar[kind] : 0) + 1; };
  // k: {day, rng, count, fail}. null for an action that is not ours
  function act(s, a, k){
    if (a.type === 'world-wish'){
      if (!ready(s)) return k.fail(CLOSED);
      if (wished(s, k.day)) return k.fail('One wish a day. The well is thinking it over.');
      const r = k.rng('wish:' + s.created + ':' + k.day), n = 4 + Math.floor(r() * 5), roll = r(); s.world.wish = k.day; s.hearts += n; k.count('wish');
      if (roll < 0.35){ const kind = KINDS[Math.floor(r() * KINDS.length)].id; put(s, kind); return { ok: true, said: 'love', hearts: n, kind }; }
      if (roll < 0.5 && Object.values(s.outdoor.owned).reduce((x, y) => x + y, 0) < PL.MAX_OUT){ const item = ['daisies', 'stones', 'hedge'][Math.floor(r() * 3)]; s.outdoor.owned[item] = (s.outdoor.owned[item] || 0) + 1; return { ok: true, said: 'love', hearts: n, item }; }
      return { ok: true, said: 'love', hearts: n };
    }
    if (a.type === 'world-find'){
      if (!Number.isInteger(a.i) || a.i < 0 || a.i >= A_DAY) return k.fail('There is nothing there.');
      const f = left(s, k.day, k.rng).find(q => q.i === a.i); if (!f) return k.fail('There is nothing there any more.');
      if (s.world.day !== k.day){ s.world.day = k.day; s.world.got = []; }
      const first = !s.world.jar[f.kind]; s.world.got.push(f.i); put(s, f.kind); s.hearts += FIND_HEARTS; k.count('find');
      return { ok: true, said: 'love', hearts: FIND_HEARTS, kind: f.kind, first };
    }
    return null;
  }
  return { KINDS, BY_KIND, A_DAY, FIND_HEARTS, upgrade, finds, left, wished, ready, act };
});
