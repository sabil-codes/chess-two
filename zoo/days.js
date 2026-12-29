// The zoo from day to day: who has something to tell her, small errands, stories over several days, how close each animal is to her,
// the soft patch where a treasure turns into something by the next day, Wren's barrow, Olive's show and tell, the fire, the paper.
// Rules only (the words are in zoo/days-words.js, the page's side in zoo/days-ui.js). Pure, like zoo/sim.js, which loads this file.
// What it is for (the owner, Dec 29): the zoo should be fun the way Animal Crossing is. So: somebody always has something of their own going
// on, something small is always waiting for tomorrow, and nothing here is ever a duty. Three promises, held by test/zoo-days.test.js:
//   nothing is missed by staying away (an errand waits, a story goes on where it was, what was planted keeps);
//   nothing costs her a thing she can not get again; every meeting can be finished in the zoo as it is.
// (the neighbours' shelf and what is on loan from the exchange: zoo/share.js)
// s.days = {day, list: [meeting], later: [part of a story], seen: {id: day}, who: {animal: day}, plant, round, barrow, show, fire, n}
// a meeting = {u, k: id, t: tell|talk|errand|story|party|closer, id, to?, st: 0 waiting, 1 she said yes, 2 it is done and it wants to say so, at, ...}
// on an animal: fond (how close it is to her), near (how many of the four steps of W.CLOSER it has taken), saying, calls, fd [day, points]
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./days-words.js'));
  else root.ZooDays_ = factory(root.ZooDaysWords);
})(typeof self !== 'undefined' ? self : this, function (W){
  'use strict';
  const HOUR = 36e5;
  const A_DAY = 3, EVENING = 5 * HOUR, AGAIN = 21, TELL_HEARTS = 5, ERRAND_HEARTS = 12, STORY_HEARTS = 8; // AGAIN: days before the same words may come back
  const STEPS = [10, 30, 70, 130], FOND_DAY = 4; // how close it has to be for each step, and how much of that one day can bring by care
  const ROUND = { per: 0.5, max: 10, times: 2 }, OWN_MAX = 14;
  const has = (o, k) => (typeof k === 'string' || typeof k === 'number') && Object.prototype.hasOwnProperty.call(o, k), isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const by = l => Object.fromEntries(l.map(x => [x.id, x]));
  const TELLS = by(W.TELLS), TALKS = by(W.TALKS), ERRANDS = by(W.ERRANDS), STORIES = by(W.STORIES), CLOSER = by(W.CLOSER), THEMES = W.OLIVE.themes;
  // what a planted treasure likes to turn into. The rest of the time it is anything at all
  const GROWS = { acorn: ['tree', 'mushlamp', 'hedge', 'hanging'], shell: ['duckie', 'bathmat', 'tank', 'porthole', 'birdbath'], feather: ['cloudbed', 'pawrug', 'rockhorse', 'hearts'], button: ['teddy', 'stripy', 'beanbag', 'bowtie'], marble: ['globe', 'planets', 'blocks', 'moonlamp'], clover: ['planter', 'ivy', 'tulips', 'garland', 'flowers'],
    star: ['starrug', 'starlights', 'paperstar', 'lights', 'lantern'], key: ['cuckoo', 'grandclock', 'drawers', 'wardrobe'], bell: ['bell', 'gramophone', 'party', 'garland'], pinecone: ['candles', 'terrarium', 'fern', 'bench'], seaglass: ['mirror', 'archwindow', 'roundmirror', 'blanket'], snail: ['tunnel', 'basket', 'beanbag', 'daisies'] };

  // Z: the helpers and tables of sim.js this file reads
  function make(Z){
    const { rng, dayOf, count, fail, okay, clamp, event, likesOf, kindName, natureOf, PL, liv, Things, World, BY_DECOR, DECOR, games, cleanText, mood } = Z;
    const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, nameOf = a => a.name || 'the ' + kindName(a).toLowerCase();
    const here = (s, id) => s.animals.find(a => a.alive && a.id === id), alive = s => s.animals.filter(a => a.alive);
    const weekday = d => (d + 4) % 7, hearts = (s, n) => { s.hearts += n; return n; }; // weekday: 0 is Sunday
    const open = s => s.story.done.includes('home') && !(s.first && s.first.on);
    const fresh = () => ({ day: -1, list: [], later: [], seen: {}, who: {}, plant: null, frames: [], round: { day: -1, splash: 0, play: 0 }, barrow: { day: -1, got: [] }, show: -1, fire: -1, n: 0 });

    function upgrade(s){
      const f = fresh(); if (!isObj(s.days)) s.days = f; const D = s.days;
      for (const k in f) if (k !== 'plant' && (Array.isArray(f[k]) ? !Array.isArray(D[k]) : isObj(f[k]) ? !isObj(D[k]) : typeof D[k] !== 'number')) D[k] = f[k];
      if (!isObj(D.plant) || !has(World.BY_KIND, D.plant.kind)) D.plant = null; if (!Array.isArray(D.barrow.got)) D.barrow = f.barrow;
      D.list = D.list.filter(m => isObj(m) && known(m)); D.later = D.later.filter(q => isObj(q) && has(STORIES, q.k));
      // who has been with her for a long time already knows her a little
      for (const a of s.animals){ if (!Number.isFinite(a.fond)) a.fond = Math.min(30, Math.floor((a.xp || 0) / 5)); if (!isInt(a.near, 0, STEPS.length)) a.near = 0; if (!Array.isArray(a.fd)) a.fd = [-1, 0]; }
    }
    const TABLE = { tell: TELLS, talk: TALKS, errand: ERRANDS, story: STORIES, closer: CLOSER };
    const known = m => m.t === 'party' || has(TABLE, m.t) && has(TABLE[m.t], m.k) && (m.t !== 'story' || !!STORIES[m.k].parts[m.p]);

    // ---------- things to give ----------
    // what the zoo knows by one name: {kind, id, name, price}. Holiday things and prizes stay what they are
    const GOODS = [];
    for (const d of DECOR) if (d.price > 0) GOODS.push({ kind: 'decor', id: d.id, name: d.name, price: d.price });
    for (const d of PL.OUTDOOR) if (d.price > 0 && !d.fest && !d.gift) GOODS.push({ kind: 'outdoor', id: d.id, name: d.name, price: d.price });
    for (const e of Things.EXTRAS) GOODS.push({ kind: 'extra', id: e.id, name: e.name, price: e.price });
    for (const c of Things.CLOTHES) if (c.price > 0 && !c.need) GOODS.push({ kind: 'clothes', id: c.id, name: c.name, price: c.price });
    for (const r of Things.RECIPES) if (r.price > 0) GOODS.push({ kind: 'recipe', id: r.id, name: r.name, price: r.price });
    const POOLS = { small: x => x.price <= 20, nice: x => x.price > 12 && x.price <= 45, best: x => x.price > 30 && x.price <= 80, garden: x => x.kind === 'outdoor' && x.price <= 45, wear: x => x.kind === 'extra' && x.price <= 30, room: x => x.kind === 'decor' && x.price <= 40, any: x => x.price > 12 && x.price <= 60 };
    const owns = (s, x) => x.kind === 'decor' ? s.decor.owned[x.id] || 0 : x.kind === 'outdoor' ? s.outdoor.owned[x.id] || 0 : x.kind === 'extra' ? s.things.acc[x.id] || 0 : x.kind === 'clothes' ? s.things.have.includes(x.id) ? 99 : 0 : s.things.recipes.includes(x.id) ? 99 : 0;
    const sum = o => Object.values(o).reduce((x, y) => x + y, 0);
    const room = (s, x) => x.kind === 'decor' ? sum(s.decor.owned) < Z.MAX_DECOR : x.kind === 'outdoor' ? sum(s.outdoor.owned) < PL.MAX_OUT : x.kind === 'extra' ? (s.things.acc[x.id] || 0) < 20 : true;
    function put(s, x){
      if (x.kind === 'decor') s.decor.owned[x.id] = (s.decor.owned[x.id] || 0) + 1; else if (x.kind === 'outdoor') s.outdoor.owned[x.id] = (s.outdoor.owned[x.id] || 0) + 1;
      else if (x.kind === 'extra') s.things.acc[x.id] = (s.things.acc[x.id] || 0) + 1; else if (x.kind === 'clothes') s.things.have.push(x.id); else if (x.kind === 'recipe') s.things.recipes.push(x.id);
      return { kind: x.kind, id: x.id, name: x.name };
    }
    function treasure(s, r){ const k = World.KINDS[Math.floor(r() * World.KINDS.length)]; s.world.jar[k.id] = (s.world.jar[k.id] || 0) + 1; return { kind: 'treasure', id: k.id, name: k.name }; }
    // something she does not have yet, if there is anything like that left; a treasure when the storeroom is full
    function choose(s, pool, r, like){
      const l = GOODS.filter(x => room(s, x) && owns(s, x) < 99 && POOLS[pool](x)), news = l.filter(x => !owns(s, x)), liked = like && GOODS.filter(x => like.includes(x.id) && room(s, x) && !owns(s, x));
      const from = liked && liked.length && r() < 0.7 ? liked : news.length ? news : l; return from.length ? from[Math.floor(r() * from.length)] : null;
    }
    function gives(s, pool, r, like, who){
      if (!pool) return null; if (pool === 'treasure') return treasure(s, r);
      if (pool === 'frame') { if (who) s.days.frames.push({ genes: JSON.parse(JSON.stringify(who.genes)), stage: who.stage }); return put(s, { kind: 'decor', id: 'goldframe', name: BY_DECOR.goldframe.name }); }
      if (pool === 'bite'){ const g = Things.RECIPES[Math.floor(r() * Things.RECIPES.length)], h = s.things.dishes[g.id] || 0; if (h + 2 > Things.MAX_DISH) return treasure(s, r); s.things.dishes[g.id] = h + 2; return { kind: 'dish', id: g.id, name: g.name, n: 2 }; } // somebody cooked too much, on purpose
      const x = choose(s, pool, r, like); return x ? put(s, x) : treasure(s, r);
    }

    // ---------- how close it is to her ----------
    function fonder(s, a, n, d){ // d: the day, for what counts only so much a day
      if (!a || !Number.isFinite(a.fond)) return;
      if (d != null){ if (a.fd[0] !== d) a.fd = [d, 0]; n = Math.min(n, FOND_DAY - a.fd[1]); if (n <= 0) return; a.fd[1] += n; }
      a.fond = Math.min(999, a.fond + n);
    }
    const due = a => a.near < STEPS.length && a.fond >= STEPS[a.near];
    const close = a => a.near; // 0 to 4, for the page

    // ---------- who suits what ----------
    const busyHero = (s, a) => !!(Z.tale && Z.tale(s, a)); // the monkey has a story of its own to think about
    function suits(s, a, is, at, older){
      if (!is) return true; const g = a.genes;
      return (is.nature == null || a.nature === is.nature) && (is.stage == null || a.stage === is.stage) && (is.sky == null || PL.weather(at) === is.sky) && (is.body == null || g.body === is.body) && (is.sp == null || a.sp === is.sp) && (!is.older || a.stage > 0);
    }
    const openAreas = s => ['yard', 'house', ...PL.AREAS.filter(x => PL.isOpen(s, x.id)).map(x => x.id)];
    // can this errand be done in the zoo as it is? Answers what it is about, or null
    function about(s, e, a, r, at){
      const others = alive(s).filter(x => x !== a), pick = l => l.length ? l[Math.floor(r() * l.length)] : null;
      switch (e.kind){
        case 'carry': { const b = pick(others); return b && { to: b.id }; }
        case 'find': { const spot = hide(s, r); return spot && Object.assign({ x: World.KINDS[Math.floor(r() * World.KINDS.length)].id }, spot); }
        case 'go': { const l = openAreas(s).filter(w => w !== a.where && w !== 'house' && w !== 'yard'); const w = pick(l); return w && { place: w }; }
        case 'game': { const l = Object.keys(games), never = l.filter(g => !(s.stats['mini:' + g] > 0)); return { x: pick(never.length ? never : l) }; }
        case 'wear': return SLOTS.every(k => a.genes.wear && a.genes.wear[k]) ? null : {};
        case 'put': { const x = choose(s, 'room', r); return x && { x: x.id }; }
        case 'bring': { const l = World.KINDS.filter(k => s.world.jar[k.id] > 0); const k = pick(l); return k && { x: k.id }; }
        case 'meet': { const b = pick(others.filter(x => x.where !== a.where)); return b && { to: b.id }; }
        case 'plant': return s.days.plant ? null : {};
        case 'doctor': return Z.doctor ? {} : null;
        default: return {};
      }
    }
    const SLOTS = Things.SLOTS;
    // a place outdoors for something small, never where anything stands
    function hide(s, r){
      const l = ['yard', ...PL.AREAS.filter(x => x.decorate && PL.isOpen(s, x.id)).map(x => x.id)], at = l[Math.floor(r() * l.length)], m = PL.mapOf(at), taken = new Set();
      for (const p of PL.outAt(s, at)) for (const [x, y] of PL.tiles(PL.BY_OUT[p.item] || { w: 1, h: 1 }, p.x, p.y)) taken.add(x + ',' + y);
      for (let n = 0; n < 200; n++){ const x = 2 + Math.floor(r() * (m.w - 4)), y = 3 + Math.floor(r() * (m.h - 6)); if (!m.solid(x, y) && !m.over.has(x + ',' + y) && m.rows[y][x] !== '>' && !taken.has(x + ',' + y)) return { place: at, tx: x, ty: y }; }
      return null;
    }

    // ---------- the day's meetings ----------
    function settle(s, at){
      if (!open(s)) return; const D = s.days, d = dayOf(at), ids = new Set(alive(s).map(a => a.id));
      // whoever is not here any more has nothing waiting; their part of a story ends quietly
      const gone = m => !ids.has(m.id) || m.to != null && !ids.has(m.to);
      if (D.list.some(gone)) D.list = D.list.filter(m => !gone(m)); if (D.later.some(gone)) D.later = D.later.filter(q => !gone(q));
      if (D.day !== d) newDay(s, d, at);
      for (const m of D.list) if (m.st === 1) check(s, m); // some errands are done by themselves
    }
    function newDay(s, d, at){
      const D = s.days, r = rng('days:' + d + ':' + s.created), was = D.day; D.day = d;
      for (const k of Object.keys(D.seen)) if (d - D.seen[k] > 60) delete D.seen[k]; for (const k of Object.keys(D.who)) if (!here(s, +k)) delete D.who[k];
      // what she has said yes to stays, for as long as it takes. A story that was not looked at yet stays too, and so does a step of friendship
      D.list = D.list.filter(m => m.st > 0 || m.t === 'story' || m.t === 'closer');
      const used = new Set(D.list.flatMap(m => [m.id, m.to])), add = m => { D.list.push(Object.assign({ u: s.nextId++, st: 0, at }, m)); used.add(m.id); if (m.to != null) used.add(m.to); D.who[m.id] = d; };
      const want = Math.max(2, Math.min(A_DAY, alive(s).length)), n = () => D.list.filter(m => m.st === 0).length;
      for (const q of D.later.slice()) if (q.on <= d && n() < want && !used.has(q.id)){ D.later.splice(D.later.indexOf(q), 1); add({ t: 'story', k: q.k, p: q.p, id: q.id, to: q.to, c: q.c, c0: q.c0 }); }
      // whoever waited longest comes first
      const list = () => alive(s).filter(a => !used.has(a.id) && !busyHero(s, a) && a.name).map(a => ({ a, o: (D.who[a.id] == null ? -99 : D.who[a.id]) + r() * 3 })).sort((x, y) => x.o - y.o).map(x => x.a);
      for (const a of list()){ const m = a.mem && a.mem.met, days = m && m.at ? d - dayOf(m.at) : 0; if (n() < want && has(W.PARTY.long, days)) add({ t: 'party', k: 'party', id: a.id, x: days, from: has(W.PARTY.how, m.from) ? m.from : 'rescue' }); }
      const step = list().find(due); if (step && n() < want) add({ t: 'closer', k: W.CLOSER[step.near].id, id: step.id });
      const told = k => D.seen[k] != null && d - D.seen[k] < AGAIN, first = was < 0;
      const order = first ? ['errand', 'tell', 'talk'] : [r() < 0.5 ? 'talk' : 'tell', 'errand', D.later.length + D.list.filter(m => m.t === 'story').length < 2 ? 'story' : 'talk', 'tell', 'talk', 'errand'];
      for (const t of order){ if (n() >= want) break; if (t === 'errand' && D.list.filter(m => m.t === 'errand').length >= 3) continue; const m = find(s, t, list(), told, r, at); if (m) add(m); }
      while (n() < want){ const m = find(s, 'tell', list(), () => false, r, at); if (!m) break; add(m); } // everything was told lately: an old one will do
      // one more turns up later in the day, for whoever looks in again
      const m = find(s, r() < 0.5 ? 'talk' : 'tell', list(), told, r, at); if (m) add(Object.assign(m, { at: at + EVENING }));
    }
    function find(s, t, who, told, r, at){
      const l = { tell: W.TELLS, talk: W.TALKS, errand: W.ERRANDS, story: W.STORIES }[t].filter(e => !told(t[0] + ':' + e.id)).map(e => ({ e, o: (s.days.seen[t[0] + ':' + e.id] == null ? 0 : 1) + r() })).sort((x, y) => x.o - y.o).map(x => x.e);
      // the first time round, the errands that show something she has never tried go first
      if (t === 'errand'){ const never = { game: !s.stats.mini, photo: !s.stats.snap, word: !(s.stats.word || s.stats.puzzle), cook: !s.stats.cook, plant: !s.stats.plant, go: !s.stats.visit }; l.sort((x, y) => !!never[y.kind] - !!never[x.kind]); }
      for (const a of who.slice(0, 6)) for (const e of l){
        if (t === 'errand'){ if (!suits(s, a, e.is, at)) continue; const x = about(s, e, a, r, at); if (x) return Object.assign({ t, k: e.id, id: a.id }, x); continue; }
        if (!suits(s, a, e.is, at)) continue; if (t === 'tell') return { t, k: e.id, id: a.id };
        if (t === 'story' && !e.two) return { t, k: e.id, p: 0, id: a.id };
        const pals = who.filter(b => b !== a && suits(s, b, e.too, at) && (t === 'story' || b.where === a.where)); if (!pals.length) continue;
        const f = pals.filter(b => liv.bond(s, a.id, b.id) >= 40), b = (f.length ? f : pals)[Math.floor(r() * (f.length || pals.length))]; return Object.assign({ t, k: e.id, id: a.id, to: b.id }, t === 'story' ? { p: 0 } : {});
      }
      return null;
    }

    // ---------- what is said ----------
    const partOf = m => STORIES[m.k].parts[m.p], defOf = m => m.t === 'party' ? W.PARTY : m.t === 'story' ? partOf(m) : TABLE[m.t][m.k];
    // the one with the mark over its head: the other one, for some parts of a story and for what is being carried
    const speaker = m => m.t === 'story' && partOf(m).who === 'b' || m.t === 'errand' && ERRANDS[m.k].kind === 'carry' && m.st === 1 ? m.to : m.id;
    const placeName = p => p === 'yard' ? 'in the yard' : p === 'house' ? 'in the house' : (p === 'beach' ? 'at ' : p === 'nursery' || p === 'greenhouse' || p === 'meadow' ? 'in ' : 'on ') + PL.NAMES[p];
    function thingName(m){ const e = ERRANDS[m.k]; if (!e || m.x == null) return ''; const n = e.kind === 'game' ? games[m.x].name : e.kind === 'put' ? BY_DECOR[m.x].name : World.BY_KIND[m.x].name; return n.toLowerCase(); }
    const chosen = m => { const p = m.t === 'story' && m.c0 != null && STORIES[m.k].parts[0].ask[m.c0]; return p ? p[0] : ''; };
    function words(s, m){
      const a = here(s, m.id), b = m.to != null && here(s, m.to), home = a && Z.homeOf ? Z.homeOf(a) : '', e = m.t === 'errand' && ERRANDS[m.k];
      const o = { a: a ? nameOf(a) : '', b: b ? nameOf(b) : 'somebody', me: s.keeper || 'you', x: thingName(m), place: !m.place ? '' : e && e.kind === 'go' ? PL.NAMES[m.place] : placeName(m.place), n: alive(s).length, c: chosen(m), d: m.t === 'party' ? W.PARTY.long[m.x] : '', how: m.t === 'party' ? W.PARTY.how[m.from] : '', home };
      return t => fill(t, o);
    }
    const fill = (t, o) => t.replace(/\{(\w+)\}/g, (z, k) => o[k] == null ? z : o[k]).replace(/(^|[.!?] )([a-z])/g, (z, a, b, i, all) => a && all[i - 1] === '.' ? z : a + b.toUpperCase()); // phone: not after three dots; without a look behind in the pattern, which Safari before 16.4 can not read
    // Everything the page shows of a meeting: {u, t, who: whose mark, id, to, st, say: [[who, text]], ask: [text], own: a saying of her own can be typed, thing}
    function view(s, m){
      const f = words(s, m), say = l => l.map(([w, t]) => [w, f(t)]), out = { u: m.u, t: m.t, k: m.k, who: speaker(m), id: m.id, to: m.to, st: m.st, say: [], ask: [] };
      if (m.t === 'errand'){
        const e = ERRANDS[m.k]; out.kind = e.kind; out.x = m.x; out.place = m.place; if (e.kind === 'find' && m.st === 1) Object.assign(out, { tx: m.tx, ty: m.ty });
        if (m.st === 0){ out.say = say(e.say); out.ask = [f(e.yes), 'Not today']; }
        else if (m.st === 1 && e.kind === 'carry'){ out.say = say(e.there); out.ask = ['Goodbye, {b}'].map(f); }
        else if (m.st === 1){ out.say = say([['a', e.wait]]); out.ask = e.kind === 'bring' && s.world.jar[m.x] > 0 ? [f('Here is one {x}'), 'Later'] : [WAY[e.kind] || 'I am on it', 'Never mind']; }
        else { out.say = say(e.thanks); out.ask = ['My pleasure']; }
        return out;
      }
      if (m.t === 'closer'){ const e = CLOSER[m.k], a = here(s, m.id); out.say = say(e.say); out.ask = m.k === 'saying' ? W.SAYINGS[a && a.nature] || W.SAYINGS.shy : m.k === 'calls' ? e.ask.map(f) : e.ask.map(q => f(q[0])); out.own = !!e.own; return out; }
      const d = defOf(m); if (m.t === 'story') out.part = [m.p + 1, STORIES[m.k].parts.length]; out.say = say(d.by ? d.by[Math.min(m.c || 0, d.by.length - 1)] : d.say); out.ask = d.ask.map(q => f(q[0])); return out;
    }
    const WAY = { find: 'I am looking', go: 'Let us go now', game: 'Let us play', wear: 'Let us dress you up', photo: 'Get the camera', put: 'Let us decorate', word: 'To the puzzles', meet: 'I will fetch them', cook: 'To the kitchen', doctor: 'To the office', share: 'To the shelf', plant: 'To the soft patch' };
    // the meetings of now. An evening one shows only when its time has come
    const now = (s, at) => open(s) ? s.days.list.filter(m => m.st > 0 || (m.at || 0) <= at) : [];
    // who has a mark over its head: {id: view}. Something under way that is not done yet has none
    function marks(s, at){ const out = {}; for (const m of now(s, at)){ const w = speaker(m); if (m.st === 1 && ERRANDS[m.k].kind !== 'carry') continue; if (!out[w]) out[w] = m; } return out; }
    const meeting = (s, at, id) => { const m = marks(s, at)[id] || now(s, at).find(q => q.id === id && q.st === 1); return m ? view(s, m) : null; };

    // ---------- is it done? ----------
    function check(s, m){
      const e = ERRANDS[m.k], a = here(s, m.id); if (!a || !e) return;
      const st = k => (s.stats[k] || 0) > ((m.was || {})[k] || 0);
      const done = { go: () => a.where === m.place, meet: () => { const b = here(s, m.to); return !!b && b.where === a.where; }, photo: () => st('snap'), word: () => st('word') || st('puzzle'), cook: () => st('cook') || st('hall'), doctor: () => st('doctor') || st('mindcase'), plant: () => st('plant'), share: () => st('share'),
        put: () => s.decor.placed.filter(p => p.item === m.x).length > (m.had || 0) }[e.kind];
      if (done && done()) m.st = 2;
    }
    // after anything the keeper did (sim.js act)
    function did(s, q, at, res){
      if (!open(s)) return; const d = dayOf(at), a = isInt(q.id, 1, 1e9) && here(s, q.id);
      if (a && /^(feed|play|bathe|medicine|cuddle|favor|talk|nap|things-serve|things-wear|things-cure|things-exam)$/.test(q.type)) fonder(s, a, 1, d);
      if (q.type === 'mini-end' && res.pet) fonder(s, here(s, res.pet), 2, d);
      if (q.type === 'place' && q.item === 'goldframe') hang(s);
      for (const m of s.days.list) if (m.st === 1){
        const e = ERRANDS[m.k];
        if (e.kind === 'game' && q.type === 'mini-end' && res.game === m.x) m.st = 2; else if (e.kind === 'wear' && q.type === 'things-wear' && q.id === m.id && q.item != null) m.st = 2; else check(s, m);
      }
    }

    // a golden frame goes up with the picture of whoever gave it already in it
    function hang(s){
      const up_ = s.decor.placed.filter(p => p.item === 'goldframe'), shown = up_.filter(p => p.pic && p.pic.k === 'pet').map(p => JSON.stringify(p.pic.genes)), f = s.days.frames.find(x => !shown.includes(JSON.stringify(x.genes))), p = up_.find(x => !x.pic);
      if (f && p) p.pic = { k: 'pet', genes: JSON.parse(JSON.stringify(f.genes)), stage: f.stage };
    }

    // ---------- the actions: {type: 'days-...'} ----------
    function act(s, q, at){
      if (typeof q.type !== 'string' || !q.type.startsWith('days-')) return null;
      if (!open(s)) return fail('That comes a little later.');
      const D = s.days, d = dayOf(at), r = rng(q.type + ':' + s.created + ':' + d + ':' + D.n);
      switch (q.type){
        case 'days-answer': return answer(s, q, at, d);
        case 'days-find': { const m = D.list.find(x => x.u === q.u && x.st === 1 && ERRANDS[x.k] && ERRANDS[x.k].kind === 'find'); if (!m) return fail('There is nothing there.'); m.st = 2; return okay({ said: 'love', x: m.x, name: World.BY_KIND[m.x].name, id: m.id }); }
        case 'days-plant': {
          if (D.plant) return fail(D.plant.day < d ? 'Something has come up. Have a look!' : 'It is still sleeping. Come back tomorrow.');
          if (!has(World.BY_KIND, q.kind) || !(s.world.jar[q.kind] > 0)) return fail('You need a small treasure to plant.');
          s.world.jar[q.kind]--; D.plant = { day: d, kind: q.kind }; count(s, 'plant'); return okay({ said: 'love' });
        }
        case 'days-pick': {
          if (!D.plant) return fail('There is nothing planted here yet.'); if (D.plant.day >= d) return fail('It is still sleeping. Come back tomorrow.');
          const kind = D.plant.kind, got = gives(s, 'any', rng('patch:' + s.created + ':' + D.plant.day + ':' + kind), GROWS[kind]); D.plant = null; count(s, 'picked'); return okay({ said: 'love', got, kind });
        }
        case 'days-round': {
          if (q.do !== 'splash' && q.do !== 'play') return fail('That did not make sense.');
          const l = alive(s).filter(a => q.do === 'splash' ? a.clean < 80 : a.joy < 80); if (!l.length) return fail(q.do === 'splash' ? 'Everybody is clean already.' : 'Everybody has played already.');
          if (D.round.day !== d) D.round = { day: d, splash: 0, play: 0 };
          for (const a of l){ if (q.do === 'splash'){ a.clean = 100; a.joy = clamp(a.joy + (Z.lovesWater(a) ? 8 : 2), 0, 100); } else { a.joy = clamp(Math.max(a.joy + 20, 70), 0, 100); a.food = clamp(a.food - 2, 0, 100); } a.xp += 1; if (a.nap){ a.nap = 0; a.bed = 0; } }
          const n = D.round[q.do]++ < ROUND.times ? hearts(s, Math.min(ROUND.max, Math.ceil(l.length * ROUND.per))) : 0; count(s, 'round');
          const x = l[Math.floor(r() * l.length)]; return okay({ said: q.do === 'splash' ? 'splash' : 'play', ids: l.map(a => a.id), hearts: n, line: fill(W.ROUND[q.do][Math.floor(r() * W.ROUND[q.do].length)], { n: l.length, a: nameOf(x) }) });
        }
        case 'days-swap': {
          const b = barrow(s, at); if (!b) return fail('Wren is not here today.'); const o = isInt(q.i, 0, 2) && b.offers[q.i]; if (!o || o.got) return fail('That one is gone.');
          if (D.barrow.day !== d) D.barrow = { day: d, got: [] }; const short = treasures(s) < o.price;
          if (short && D.barrow.free) return fail(W.WREN.none); if (!room(s, o)) return fail('The storeroom is full.');
          if (short){ D.barrow.free = 1; D.barrow.got.push(q.i); count(s, 'swap'); return okay({ said: 'love', got: put(s, o), line: W.WREN.short }); } // nobody goes home without, once each market day
          // what she has most of goes first
          for (let i = 0; i < o.price; i++){ const k = Object.keys(s.world.jar).filter(x => s.world.jar[x] > 0).sort((x, y) => s.world.jar[y] - s.world.jar[x] || (x < y ? -1 : 1))[0]; s.world.jar[k]--; }
          D.barrow.got.push(q.i); const got = put(s, o); count(s, 'swap'); return okay({ said: 'love', got, line: D.barrow.got.length > 2 ? W.WREN.bye : W.WREN.done });
        }
        case 'days-show': {
          const o = olive(s, at); if (!o) return fail('Olive is not here today.'); if (o.done) return fail('Olive has filled the whole notebook. Next week again!');
          const a = isInt(q.id, 1, 1e9) && here(s, q.id); if (!a) return fail('That animal is not here.');
          const hit = fitsTheme(s, a, o.id, at); D.show = d; fonder(s, a, 4); up(a, 8); const n = hearts(s, hit ? 15 : 6), got = hit ? gives(s, 'nice', r) : treasure(s, r), l = hit ? W.OLIVE.yes : W.OLIVE.no; count(s, 'show');
          return okay({ said: 'love', hit, hearts: n, got, line: fill(l[Math.floor(r() * l.length)], { what: o.what }) });
        }
        case 'days-fire': {
          if (D.fire === d) return okay({ said: 'love', hearts: 0, line: '' }); D.fire = d; const l = alive(s); for (const a of l){ up(a, 10); fonder(s, a, 2, d); }
          for (let i = 0; i + 1 < l.length && i < 12; i += 2) liv.warm(s, l[i], l[i + 1], 3);
          const i = Math.floor(r() * l.length), x = l[i], y = l[(i + 1) % l.length]; count(s, 'fire'); return okay({ said: 'love', hearts: hearts(s, 8), line: x ? fill(W.FIRE[Math.floor(r() * W.FIRE.length)], { a: nameOf(x), b: y && y !== x ? nameOf(y) : 'you' }) : '' });
        }
      }
      return fail('That did not make sense.');
    }
    const up = (a, n) => { a.joy = clamp(a.joy + n, 0, 100); };
    // what she says to one of them. c: which of the answers; text: a saying of her own
    function answer(s, q, at, d){
      const D = s.days, m = Number.isInteger(q.u) && now(s, at).find(x => x.u === q.u); if (!m) return fail('That has passed already.');
      const v = view(s, m), f = words(s, m), a = here(s, m.id), b = m.to != null ? here(s, m.to) : null, r = rng('days-got:' + s.created + ':' + m.u + ':' + m.st), own = v.own && q.c === -1;
      if (!own && !isInt(q.c, 0, v.ask.length - 1)) return fail('That did not make sense.');
      const end = (o, h) => { D.list = D.list.filter(x => x !== m); D.seen[m.t[0] + ':' + m.k] = d; D.n++; count(s, 'met'); up(a, 8); fonder(s, a, 5); if (b){ up(b, 5); fonder(s, b, 2); } return okay(Object.assign({ said: 'love', hearts: h ? hearts(s, h) : 0, over: true }, o)); };
      const line = l => Array.isArray(l) ? [l[0], f(l[1])] : [v.who === m.to && b ? 'b' : 'a', f(l)];
      if (m.t === 'errand'){
        const e = ERRANDS[m.k];
        if (m.st === 0){
          if (q.c === 1){ D.list = D.list.filter(x => x !== m); D.seen['e:' + m.k] = d; return okay({ over: true, reply: [['a', 'All right. It was only an idea.']] }); }
          m.st = 1; m.was = {}; for (const k of ['snap', 'word', 'puzzle', 'cook', 'hall', 'doctor', 'mindcase', 'plant', 'share']) m.was[k] = s.stats[k] || 0;
          let got = null; if (e.kind === 'put'){ m.had = s.decor.placed.filter(p => p.item === m.x).length; got = put(s, GOODS.find(g => g.kind === 'decor' && g.id === m.x)); } if (e.kind === 'wear') got = gives(s, 'wear', r);
          if (e.kind === 'bring' && s.world.jar[m.x] > 0){ s.world.jar[m.x]--; m.st = 2; return okay({ said: 'love', next: true }); }
          check(s, m); return okay({ said: 'love', got, go: m.st === 1 ? e.kind : null, x: m.x, place: m.place, to: m.to, next: m.st === 2 });
        }
        if (m.st === 1 && e.kind === 'carry'){ liv.warm(s, a, b, 8); return end({ got: gives(s, e.gives, r) }, ERRAND_HEARTS); }
        if (m.st === 1){
          if (q.c === 1){ if (e.kind === 'bring') return okay({}); D.list = D.list.filter(x => x !== m); D.seen['e:' + m.k] = d; return okay({ over: true, reply: [['a', 'That is fine. I had nearly forgotten it myself.']] }); }
          if (e.kind === 'bring' && s.world.jar[m.x] > 0){ s.world.jar[m.x]--; m.st = 2; return okay({ said: 'love', next: true }); }
          return okay({ go: e.kind, x: m.x, place: m.place, to: m.to });
        }
        return end({ got: gives(s, e.gives, r) }, ERRAND_HEARTS);
      }
      if (m.t === 'closer'){
        const e = CLOSER[m.k]; let got = null, reply;
        if (m.k === 'saying' || m.k === 'calls'){
          let t = own ? cleanText(q.text, OWN_MAX) : v.ask[q.c]; if (own){ t = t && t.replace(/[<>{}]/g, '').replace(/[.!?,\s]+$/, '').trim(); if (!t) return fail('Up to ' + OWN_MAX + ' letters. Short sayings are the best ones.'); }
          if (m.k === 'saying') a.saying = t; else a.calls = t.replace(/^Just /, ''); reply = [['a', f(e.reply.replace(/\{c\}/g, m.k === 'saying' ? t : a.calls))]];
        } else { reply = [['a', f(e.ask[q.c][1])]]; got = gives(s, e.gives, r, null, a); }
        a.near = Math.min(STEPS.length, a.near + 1); count(s, 'closer'); return end({ reply, got, step: a.near }, 10);
      }
      if (m.t === 'talk'){ liv.warm(s, a, b, 6); return end({ reply: [line(TALKS[m.k].ask[q.c][1])] }, TELL_HEARTS); }
      if (m.t === 'story'){
        const st = STORIES[m.k], p = partOf(m), reply = [line(p.ask[q.c][1])], last = m.p === st.parts.length - 1; if (b) liv.warm(s, a, b, 5);
        if (!last) D.later.push({ on: d + (st.gap || 1), k: m.k, p: m.p + 1, id: m.id, to: m.to, c: q.c, c0: m.p ? m.c0 : q.c }); else count(s, 'tale');
        return end({ reply, got: gives(s, p.gives, r), more: !last }, STORY_HEARTS);
      }
      const e = defOf(m); return end({ reply: [line(e.ask[q.c][1])], got: gives(s, m.t === 'party' ? m.x > 7 ? 'best' : 'nice' : e.gives, r) }, m.t === 'party' ? 20 : TELL_HEARTS);
    }

    // ---------- people who come by, on their days ----------
    const treasures = s => sum(s.world.jar);
    // Wren's barrow, on Wednesdays and Saturdays: three things, for small treasures of any kind
    function barrow(s, at){
      const d = dayOf(at), w = weekday(d); if (!open(s) || w !== 3 && w !== 6) return null;
      const r = rng('barrow:' + d + ':' + s.created), got = s.days.barrow.day === d ? s.days.barrow.got : [], used = new Set(), offers = ['small', 'nice', 'best'].map((pool, i) => { const l = GOODS.filter(x => POOLS[pool](x) && x.kind !== 'recipe' && !used.has(x.id)), x = l[Math.floor(r() * l.length)]; used.add(x.id); return Object.assign({}, x, { price: [2, 4, 7][i], got: got.includes(i) || owns(s, x) >= 99 }); });
      return { offers, have: treasures(s), free: !(s.days.barrow.day === d && s.days.barrow.free), hello: W.WREN.hello[d % W.WREN.hello.length] };
    }
    // Olive, on Sundays: show and tell
    function olive(s, at){ const d = dayOf(at); if (!open(s) || weekday(d) !== 0) return null; const t = THEMES[Math.floor(d / 7) % THEMES.length]; return { id: t.id, ask: W.OLIVE.hello + ' ' + t.ask + '!', what: t.what, done: s.days.show === d }; }
    function fitsTheme(s, a, id, at){
      const g = a.genes, any = (v, l) => l.includes(v);
      switch (id){
        case 'stripes': return any(g.mark, ['tiger', 'zebra', 'bands', 'spots', 'patches', 'speckle', 'skunk', 'mask', 'bandit', 'panda']) || any(g.tail, ['ringed', 'tabby']); case 'neck': return g.neck === 'long' || any(g.tail, ['long', 'curl', 'plume', 'spiral', 'fluff', 'ringed', 'bushy']); case 'swim': return Z.lovesWater(a); case 'baby': return a.stage === 0;
        case 'ears': return any(g.ears, ['big', 'huge', 'long', 'fluffy', 'bat', 'spear', 'leaf', 'flop', 'gills', 'tufts', 'round']); case 'friend': return liv.friendsOf(s, a).length > 0; case 'born': return !!(a.parents && a.parents.length || a.boom || a.stage === 2); case 'dressed': return !!(g.wear && SLOTS.some(k => g.wear[k])); case 'sleepy': return a.nature === 'sleepy' || a.rest < 40; default: return a.nature === 'showoff' || a.nature === 'brave';
      }
    }

    // ---------- the paper, and what is coming ----------
    function facts(s, at){
      const l = alive(s), d = dayOf(at), sky = PL.weather(at), f = {}; if (sky !== 'clear') f[sky] = l; const pals = l.filter(a => liv.friendsOf(s, a).length); if (pals.length) f.friends = pals; if (s.eggs.length) f.egg = l;
      const soon = l.filter(a => a.stage < 2 && Z.nearly(a, at) > 0.6); if (soon.length) f.soon = soon; const teen = l.filter(a => a.stage === 1); if (teen.length) f.teen = teen; if (s.talk && s.talk.gap >= 40 * HOUR && at - s.talk.back < HOUR) f.away = l;
      if (l.length > 2 && l.every(a => a.food > 60)) f.full = l; const fresh_ = l.filter(a => a.mem && a.mem.met && a.mem.met.at && d - dayOf(a.mem.met.at) <= 1); if (fresh_.length) f.new = fresh_; const w = l.filter(a => a.genes.wear && a.genes.wear.head); if (w.length) f.wear = w; return f;
    }
    // one headline a day, true where it can be
    function paper(s, at){
      const l = alive(s).filter(a => a.name); if (!l.length) return ''; const d = dayOf(at), r = rng('paper:' + d + ':' + s.created), f = facts(s, at), can = W.PAPER.filter(p => p[0] && f[p[0]]), plain = W.PAPER.filter(p => !p[0]), from = can.length && r() < 0.6 ? can : plain, p = from[Math.floor(r() * from.length)];
      const named = p[0] ? f[p[0]].filter(a => a.name) : l, a = (named.length ? named : l)[Math.floor(r() * (named.length || l.length))], pal = p[0] === 'friends' && liv.friendsOf(s, a).map(x => x.a).find(x => x.name), rest = l.filter(x => x !== a), b = pal || rest[Math.floor(r() * rest.length)];
      return p[1].replace('{A}', a.name).replace(/\{A\}/g, a.name).replace(/\{B\}/g, b ? b.name : 'a tree').replace('{N}', l.length);
    }
    // what there is to look forward to: at most n lines, the nearest first
    function ahead(s, at, n = 2){
      if (!open(s)) return []; const D = s.days, d = dayOf(at), out = [], w = weekday(d + 1);
      if (D.plant && D.plant.day === d) out.push('Something is asleep in the soft patch. It will be up tomorrow.');
      for (const q of D.later) if (q.on > d && out.length < 4){ const p = STORIES[q.k].parts[q.p], x = here(s, p.who === 'b' ? q.to : q.id); if (x) out.push(nameOf(x) + ' will have more to tell you tomorrow.'); }
      const egg = s.eggs.map(e => e.hatch).sort((x, y) => x - y)[0]; if (egg > at) out.push('An egg hatches in about ' + (egg - at < HOUR ? Math.max(1, Math.round((egg - at) / 6e4)) + ' minutes.' : Math.round((egg - at) / HOUR) + (egg - at < 1.5 * HOUR ? ' hour.' : ' hours.')));
      const g = alive(s).filter(a => a.stage < 2 && Z.nearly(a, at) > 0.8)[0]; if (g) out.push(nameOf(g) + ' is about to grow.');
      if (w === 3 || w === 6) out.push('Wren comes by with the barrow tomorrow.'); if (w === 0) out.push('Olive has show and tell tomorrow.'); if (weekday(d) === 5 || weekday(d) === 6) out.push('There is a fire in the yard this evening.');
      return [...new Set(out)].slice(0, n);
    }

    // ---------- what it says on its card ----------
    // its need first (sim.js lineOf does that), then something about this moment or its own, with its saying at the end now and then
    function line(s, a, at, n, o = {}){
      const D = [], M = W.MOMENTS, k = Math.abs(Math.floor(n)) + a.id * 7, r = rng('line:' + a.id + ':' + n), b = liv.friendsOf(s, a).find(x => x.near && x.a.name), sky = PL.weather(at), outside = !PL.indoors(a.where) && a.where !== 'greenhouse';
      if (outside && M[sky]) D.push(M[sky]); if (o.hour >= 22 || o.hour < 5) D.push(M.night); else if (o.hour >= 5 && o.hour < 10) D.push(M.morning); if (M[a.where]) D.push(M[a.where]); if (b) D.push(M.friend); if (s.eggs.length) D.push(M.egg); if (a.genes.wear && SLOTS.some(x => a.genes.wear[x])) D.push(M.wear); if (a.calls) D.push(M.calls); if (a.near > 1) D.push(M.close);
      const mine = (W.LINES[a.nature] || W.LINES.shy).concat((natureOf(a).lines || [])).filter(t => b || !t.includes('{b}')), l = D.length && r() < 0.45 ? D[Math.floor(r() * D.length)] : mine; let t = l[k % l.length];
      t = fill(t, { b: b ? b.a.name : 'somebody', calls: a.calls || 'you', me: s.keeper || 'you' });
      return a.saying && r() < 0.4 ? withSaying(t, a.saying) : t;
    }
    const withSaying = (t, say) => /[.!?]$/.test(t) ? t.slice(0, -1) + ', ' + say + t.slice(-1) : t + ', ' + say;

    // for the admin's test button: a day passes here too
    function back(s, dt, at){
      const D = s.days, n = dayOf(at) - dayOf(at - dt); for (const m of D.list) if (m.at) m.at -= dt; if (!n) return;
      for (const q of D.later) q.on -= n; if (D.plant) D.plant.day -= n; for (const o of [D.seen, D.who]) for (const k in o) o[k] -= n; D.barrow.day -= n; D.round.day -= n; D.show -= n; D.fire -= n; if (D.day >= 0) D.day = Math.max(0, D.day - n); if (s.gift > n) s.gift -= n;
    }
    return { upgrade, settle, act, did, view, meeting, marks, now, open, ahead, paper, barrow, olive, story: k => STORIES[k], line, withSaying, close, fonder, gives, treasures, back, weekday, placeName, STEPS, GOODS, put, room, treasure };
  }
  return { make, W, GROWS, STEPS, A_DAY, OWN_MAX, ROUND, STORIES, ERRANDS };
});
