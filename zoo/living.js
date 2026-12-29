// How the animals live between visits: friendships, rest and naps, favourite surroundings, small wishes each day, and the
// grown-up look that comes from the way an animal was raised. The rules only: zoo/living-view.js shows them.
// Pure, like zoo/sim.js, which loads this file and hands over the helpers it needs. The server's clock decides everything
// here; whether it is night where the keeper is only changes what the page draws.
// One promise runs through it: nothing here makes a missed day harder. Every effect slows a need down or gives a little more.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZooLiving = factory();
})(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const HOUR = 36e5;

  // ---------- raised that way: the grown-up look ----------
  // Each kind of care adds points while an animal is young. The one with a clear lead when it grows up shows in its body
  // (genes.build, drawn by zoo/sprites.js) and gives it a title. Points are weighed so that ordinary days come out even.
  const BUILDS = [
    { id: 'sporty', from: 'play', name: 'Sporty', title: 'the Swift', note: 'Raised on games. Long legs, and somewhere to be.', hint: 'So much playing. This one is getting very fast.' },
    { id: 'chonky', from: 'treat', name: 'Chonky', title: 'the Magnificent', note: 'Raised on treats. There is simply more to love.', hint: 'So many treats. This one is getting wonderfully round.' },
    { id: 'fluffy', from: 'cuddle', name: 'Extra fluffy', title: 'the Soft', note: 'Raised on cuddles. The fluff grew to meet them.', hint: 'So many cuddles. This one is getting fluffier by the day.' },
    { id: 'glossy', from: 'bathe', name: 'Glossy', title: 'the Gleaming', note: 'Raised on baths. You can nearly see your face in it.', hint: 'So many baths. This one is starting to shine.' },
  ];
  const BY_BUILD = Object.fromEntries(BUILDS.map(b => [b.id, b]));
  const POINTS = { play: 1, bathe: 1.6, cuddle: 0.7, honey: 1.5, loved: 0.5 };
  const LEAD = 1.15, ENOUGH = 4; // ahead of the next by this much, with at least this many points in all
  function leaning(a){
    const c = a.care || {}, list = BUILDS.map(b => ({ b, n: c[b.from] || 0 })).sort((x, y) => y.n - x.n);
    return list.reduce((t, x) => t + x.n, 0) >= ENOUGH && list[0].n >= list[1].n * LEAD ? list[0].b : null;
  }
  const buildOf = a => a.stage === 2 && BY_BUILD[a.genes.build] || null;

  // ---------- favourite surroundings ----------
  // An animal is at home when the place it is in has any of its habitats. The yard has a pond, trees and grass. The house
  // has whatever is put there: things (and the floor) count toward a habitat, and two points make one.
  const HABITATS = [
    { id: 'water', name: 'water to splash in', tip: 'the pond, or a splash tub or fish tank indoors' },
    { id: 'woods', name: 'trees to hide behind', tip: 'the yard, or leafy plants and a log cabin wall indoors' },
    { id: 'meadow', name: 'soft open grass', tip: 'the yard, or a moss carpet and a sunny window indoors' },
    { id: 'jungle', name: 'big green leaves', tip: 'indoors with a big leafy plant, a fern or a leaf garland' },
    { id: 'warm', name: 'somewhere warm and dry', tip: 'indoors by a fireplace, or with a lamp and a cactus. A sandbox outside is nice too' },
    { id: 'burrow', name: 'a snug little den', tip: 'indoors with a blanket fort, a basket or a blanket' },
  ];
  const BY_HABITAT = Object.fromEntries(HABITATS.map(h => [h.id, h]));
  const LIVES = {
    water: 'otter hippo duck penguin capybara axolotl seal turtle platypus flamingo puffin frog narwhal manatee',
    woods: 'bear redpanda hedgehog koala owl fawn raccoon skunk',
    meadow: 'bunny piglet lamb elephant giraffe zebra quokka alpaca capybara',
    jungle: 'monkey sloth tiger panda chameleon',
    warm: 'fennec lion kangaroo',
    burrow: 'bat mole hedgehog bunny fennec',
  };
  const HOME_OF = {}; // species -> its habitats, the main one first
  for (const h of HABITATS) for (const sp of LIVES[h.id].split(' ')) (HOME_OF[sp] = HOME_OF[sp] || []).push(h.id);
  // which habitats a place has by itself. A place that is not here yet can be added by the file that makes it.
  const PLACES = { yard: ['water', 'woods', 'meadow'], beach: ['water', 'warm'], forest: ['woods', 'jungle'], greenhouse: ['jungle', 'warm'], nursery: ['burrow'], meadow: ['meadow', 'woods', 'water'] };
  const NEED = 2;
  const DECOR_HAS = {
    tub: { water: 2 }, tank: { water: 1 }, fern: { jungle: 1, woods: 1 }, monstera: { jungle: 2, woods: 1 }, garland: { jungle: 1, woods: 1 }, cactus: { warm: 1 },
    fireplace: { warm: 2 }, lamp: { warm: 1 }, lantern: { warm: 1 }, window: { meadow: 1 }, fort: { burrow: 2 }, basket: { burrow: 1 }, blanket: { burrow: 1 }, beanbag: { burrow: 1 }, bed: { burrow: 1 },
    'floor:moss': { meadow: 1, woods: 1 }, 'floor:stone': { water: 1 }, 'wall:wood': { woods: 1 }, 'wall:sky': { meadow: 1 },
    // house (zoo/build-rules.js)
    potplant: { jungle: 1 }, tree: { woods: 2, jungle: 1 }, sunflowers: { meadow: 1 }, planter: { meadow: 1, jungle: 1 }, hanging: { jungle: 1 }, ivy: { jungle: 1, woods: 1 }, clawtub: { water: 2 }, tent: { burrow: 2 }, tunnel: { burrow: 2 }, bigbed: { burrow: 1 }, canopy: { burrow: 1 }, candles: { warm: 1 }, mushlamp: { woods: 1, warm: 1 },
    'floor:meadow': { meadow: 2 }, 'floor:pebble': { water: 1 }, 'wall:leaves': { jungle: 1, woods: 1 }, 'wall:waves': { water: 1 }, 'wall:mountains': { meadow: 1, woods: 1 }, 'wall:clouds': { meadow: 1 },
  };
  // things that stand outdoors (zoo/places.js: s.outdoor.placed, each with the place it is at)
  const OUTDOOR_HAS = { pondlet: { water: 2 }, paddling: { water: 2 }, birdbath: { water: 1 }, sandbox: { warm: 2 }, haybales: { burrow: 2 }, hedge: { jungle: 1, burrow: 1 }, blossomtree: { woods: 2 }, daisies: { meadow: 1 }, tulips: { meadow: 1 }, roses: { meadow: 1, jungle: 1 }, sprinkler: { water: 1 } };
  const homesOf = a => { const out = []; for (const k of a.genes.kind || [a.sp]) for (const h of HOME_OF[k] || ['meadow']) if (!out.includes(h)) out.push(h); return out; };
  // the points a place has for each habitat
  function surroundings(s, where){
    const got = {}, add = o => { for (const k in o || {}) got[k] = (got[k] || 0) + o[k]; };
    for (const h of PLACES[where] || []) got[h] = NEED;
    if (where === 'house'){ for (const p of s.decor.placed) add(DECOR_HAS[p.item]); for (const r of s.home && s.home.rooms || [{ id: 1 }]) for (const k of ['floor', 'wall']) if (r[k] || r.id === 1) add(DECOR_HAS[k + ':' + (r[k] ? r[k].p : s.decor[k])]); } // house: every room
    else for (const p of s.outdoor && s.outdoor.placed || []) if (p.at === where) add(OUTDOOR_HAS[p.item]);
    return got;
  }
  function habitatOf(s, a, got = surroundings(s, a.where)){
    const homes = homesOf(a), hit = homes.find(h => (got[h] || 0) >= NEED);
    const best = hit || homes.slice().sort((x, y) => (got[y] || 0) - (got[x] || 0))[0];
    return { ok: !!hit, id: best, have: Math.min(NEED, got[best] || 0), need: NEED, name: BY_HABITAT[best].name, tip: BY_HABITAT[best].tip };
  }

  // ---------- friends ----------
  const FRIEND = 40, BEST = 80, MAX_FRIENDS = 3, WARMTH = 2.2; // points an hour from each side of a pair
  const pair = (a, b) => a < b ? a + ':' + b : b + ':' + a;
  const bond = (s, a, b) => (s.bonds && s.bonds[pair(a, b)]) || 0;
  const friendIds = (s, id) => Object.keys(s.bonds || {}).filter(k => s.bonds[k] >= FRIEND).map(k => k.split(':').map(Number)).filter(k => k.includes(id)).map(k => k[0] === id ? k[1] : k[0]);

  // ---------- rest ----------
  // Tired after about a day. Then it naps by itself, or sooner and better in a bed when the keeper tucks it in.
  const TIRES = 3.2, NAP = 2.5 * HOUR, NAPS = 30, BED_NAPS = 40, SLEEPY = 12, DROWSY = 75;
  const BEDS = { bed: 1, basket: 1, beanbag: 1, sofa: 2, blanket: 2, fort: 2, bigbed: 3, canopy: 3, cloudbed: 2, armchair: 1, bigsofa: 3, tent: 2, pouf: 1 }; // how many fit
  const napping = (a, at) => (a.nap || 0) > at;
  function freeBed(s, a, at){
    for (const id of ['bed', 'basket', 'fort', 'blanket', 'sofa', 'beanbag', 'bigbed', 'canopy', 'cloudbed', 'tent', 'bigsofa', 'armchair', 'pouf']) for (const p of s.decor.placed)
      if (p.item === id && s.animals.filter(x => x !== a && x.bed === p.uid && napping(x, at)).length < BEDS[id]) return p.uid;
    return 0;
  }

  // ---------- small wishes ----------
  // Two or three a day, from animals that are here, for things that can be done. Any of them can be granted with the wish's
  // own button (favor), and the ordinary care that matches grants it too.
  const WISH_HEARTS = 10, ALL_HEARTS = 10;
  const FOOD_WISH = { milk: 'Is there any warm milk left?', berries: 'I keep thinking about berries.', fruit: 'Could I have some fruit today?', greens: 'I would love something green and crunchy.', fish: 'I dreamed about fish. Can it come true?', bugs: 'Crunchy bugs, please. The crunchier the better.', honey: 'Just a little honey? Or a lot?' };
  const WISHES = {
    food: { does: 'feed' },
    pond: { does: 'bathe', where: 'yard', text: 'Can we go for a splash in the pond?', button: 'To the pond!', act: 'pond' },
    walk: { does: 'play', where: 'yard', text: 'Will you walk round the yard with me?', button: 'Go for a walk', act: 'walk' },
    cuddle: { does: 'cuddle', text: 'Could I have one really long hug?', button: 'Hug', act: 'cuddle' },
    game: { does: 'play', text: 'Play with me? You can pick the game.', button: 'Play', act: 'play' },
    pal: { does: 'play', button: 'Playdate', act: 'pal' },
    nap: { does: 'nap', where: 'house', item: ['bed', 'basket', 'fort', 'blanket', 'sofa', 'beanbag', 'bigbed', 'canopy', 'cloudbed', 'tent', 'bigsofa', 'armchair', 'pouf'], text: 'I want to nap in a real bed today.', button: 'Tuck in', act: 'nap' },
    slide: { does: 'play', where: 'house', item: ['slide'], text: 'One go on the slide? Maybe nine?', button: 'To the slide!', act: 'slide' },
    tub: { does: 'bathe', where: 'house', item: ['tub', 'clawtub'], text: 'I would like the splash tub. With bubbles.', button: 'Fill the tub', act: 'tub' },
    ball: { does: 'play', where: 'house', item: ['ball', 'yarn'], text: 'I bet I can catch the ball. Watch me!', button: 'Roll it', act: 'ball' },
    fire: { does: 'cuddle', where: 'house', item: ['fireplace'], text: 'Can we sit by the fire and do nothing?', button: 'Sit by the fire', act: 'fire' },
    fishes: { does: 'play', where: 'house', item: ['tank'], text: 'May I go and look at the fish? Only look.', button: 'Look at the fish', act: 'fishes' },
  };
  const placed = (s, ids) => s.decor.placed.find(p => ids.includes(p.item));
  const wishOf = (s, id) => s.asks && s.asks.list.find(w => w.id === id && !w.done) || null;

  // ---------- what sim.js uses ----------
  // Z: the helpers and tables of sim.js this file reads
  function make(Z){
    const { clamp, rng, dayOf, care, count, event, likesOf, lovesWater, kindName, fail, okay } = Z;
    const nameOf = a => a.name || kindName(a);
    const here = (s, id) => s.animals.find(a => a.alive && a.id === id);
    const up = (a, k, n) => { a[k] = clamp(a[k] + n, 0, 100); };
    const fresh = () => ({ rest: 80, nap: 0, bed: 0, care: { play: 0, treat: 0, cuddle: 0, bathe: 0 } });

    // an older save, or an animal from another file, gets what is missing
    function upgrade(s){
      if (!s.bonds || typeof s.bonds !== 'object') s.bonds = {};
      for (const a of s.animals){ const f = fresh(); for (const k in f) if (a[k] == null) a[k] = f[k]; }
    }

    // ----- time -----
    // One step of up to an hour, ending at t. Answers a function: how fast this animal's joy goes down (1 is the usual, never more).
    function step(s, t, h){
      const groups = {}, hour = Math.floor(t / HOUR);
      for (const a of s.animals) if (a.alive) (groups[a.where] = groups[a.where] || []).push(a);
      const mates = {}; for (const a of s.animals) mates[a.id] = []; for (const k of Object.keys(s.bonds || {})) if (s.bonds[k] >= FRIEND){ const [x, y] = k.split(':').map(Number); if (mates[x]) mates[x].push(y); if (mates[y] && y !== x) mates[y].push(x); } // speed: once through the pairs, not once for each animal
      // everyone keeps one other company each hour, more often one it likes or has something in common with
      for (const where in groups) for (const a of groups[where]){
        let pal = null, top = -1; const r = rng('pal:' + hour + ':' + a.id + ':' + s.created), homes = homesOf(a);
        for (const b of groups[where]){
          if (b === a) continue;
          const v = r() * (1 + bond(s, a.id, b.id) / 25 + (homesOf(b).some(x => homes.includes(x)) ? 0.4 : 0) + (a.parents || []).concat(b.parents || []).reduce((n, x) => n + (x === a.id || x === b.id ? 1 : 0), 0));
          if (v > top){ top = v; pal = b; }
        }
        if (pal) warm(s, a, pal, WARMTH * h, mates);
      }
      for (const a of s.animals){
        if (!a.alive) continue;
        if (a.rest == null) Object.assign(a, fresh());
        if (a.bed && (a.where !== 'house' || !s.decor.placed.some(p => p.uid === a.bed))) a.bed = 0;
        if (napping(a, t - 1)) up(a, 'rest', (a.bed ? BED_NAPS : NAPS) * h);
        else {
          if (a.nap){ a.nap = 0; a.bed = 0; }
          up(a, 'rest', -TIRES * h);
          if (a.rest <= SLEEPY){ a.nap = t + NAP; a.bed = a.where === 'house' ? freeBed(s, a, t) : 0; }
        }
      }
      const got = {}, toys = Math.min(3, new Set(s.decor.placed.filter(p => Z.BY_DECOR[p.item] && Z.BY_DECOR[p.item].toy).map(p => p.item)).size);
      return a => {
        const g = got[a.where] = got[a.where] || surroundings(s, a.where);
        let m = 1;
        if ((mates[a.id] || []).some(id => (groups[a.where] || []).some(b => b.alive && b.id === id))) m *= 0.85;
        if (habitatOf(s, a, g).ok) m *= 0.85;
        if (a.where === 'house') m *= 1 - 0.05 * toys;
        if (a.rest >= 50) m *= 0.92;
        if (napping(a, t)) m *= 0.8;
        return Math.max(0.5, m);
      };
    }
    function warm(s, a, b, n, mates){
      const k = pair(a.id, b.id), was = s.bonds[k] || 0; if (was >= 100) return;
      let v = Math.min(100, was + n);
      if (was < FRIEND && v >= FRIEND){
        if (mates && (mates[a.id].length >= MAX_FRIENDS || mates[b.id].length >= MAX_FRIENDS)) v = FRIEND - 0.01;
        else {
          if (mates){ mates[a.id].push(b.id); mates[b.id].push(a.id); }
          count(s, 'friends');
          if (s.events.length < 10) event(s, { k: 'friends', ids: [a.id, b.id], names: [nameOf(a), nameOf(b)] }); // never in the way of bigger news
        }
      }
      s.bonds[k] = Math.round(v * 1000) / 1000;
    }
    // after time has passed: today's wishes, and nothing left behind by an animal that has gone
    function settle(s, at){
      const ids = new Set(s.animals.map(a => a.id));
      for (const k of Object.keys(s.bonds)) if (!k.split(':').every(x => ids.has(+x))) delete s.bonds[k];
      const d = dayOf(at);
      if (s.story.arc > 0 && (!s.asks || s.asks.day !== d)) s.asks = { day: d, list: wishesFor(s, d) }; // not in the first chapter: enough to do
      if (s.asks) s.asks.list = s.asks.list.filter(w => ids.has(w.id) && (w.to == null || w.done || ids.has(w.to)));
    }
    function wishesFor(s, d){
      const r = rng('wish:' + d + ':' + s.created), left = s.animals.filter(a => a.alive), out = [], used = new Set();
      const want = Math.min(left.length, 2 + (r() < 0.5 ? 1 : 0));
      while (out.length < want){
        const a = left.splice(Math.floor(r() * left.length), 1)[0];
        const can = ['food', 'food', 'cuddle', 'game', lovesWater(a) ? 'pond' : 'walk'];
        if (s.animals.length > 1) can.push('pal');
        for (const k of ['nap', 'slide', 'tub', 'ball', 'fire', 'fishes']) if (placed(s, WISHES[k].item)) can.push(k, k);
        const free = can.filter(k => !used.has(k)), k = free[Math.floor(r() * free.length)], w = { id: a.id, k, done: false };
        used.add(k);
        if (k === 'food'){ const f = [...likesOf(a)]; w.food = f[Math.floor(r() * f.length)]; }
        if (k === 'pal'){ const mine = friendIds(s, a.id), o = s.animals.filter(x => x !== a), m = o.filter(x => mine.includes(x.id)), from = m.length ? m : o; w.to = from[Math.floor(r() * from.length)].id; }
        out.push(w);
      }
      return out;
    }
    function wishText(s, w){
      if (w.k === 'food') return FOOD_WISH[w.food] || 'I am a little bit peckish.';
      if (w.k === 'pal'){ const o = here(s, w.to); return 'Can ' + (o ? nameOf(o) : 'somebody') + ' come and play with me?'; }
      return WISHES[w.k].text;
    }

    // ----- care -----
    // sim.js calls this for every bit of care that counts, whichever way it was given (a button, a wish or a minigame)
    function cared(s, a, kind){
      a.care = a.care || fresh().care;
      if (a.stage < 2 && POINTS[kind] && kind in a.care) a.care[kind] += POINTS[kind];
      if (kind === 'play' || kind === 'bathe'){ a.nap = 0; a.bed = 0; } // up you get
      const w = wishOf(s, a.id), does = w && WISHES[w.k];
      if (!w || w.k === 'food') return;
      // play and hugs are the same anywhere; a splash, the slide and the fire need the real thing
      if (does.does === kind && ['cuddle', 'game'].includes(w.k)) grant(s, a, w);
    }
    function fed(s, a, food, loves){
      a.care = a.care || fresh().care;
      if (a.stage < 2) a.care.treat += food === 'honey' ? POINTS.honey : loves && food !== 'milk' ? POINTS.loved : 0;
      const w = wishOf(s, a.id); if (w && w.k === 'food' && w.food === food) grant(s, a, w);
    }
    // a hug right after another one does not count as care, but it is still the hug that was asked for
    function hugged(s, a){ const w = wishOf(s, a.id); if (w && w.k === 'cuddle') grant(s, a, w); }
    function grant(s, a, w){
      w.done = true; s.hearts += WISH_HEARTS; up(a, 'joy', 12); a.xp += 2; count(s, 'wish');
      if (s.asks.list.every(x => x.done)){ s.hearts += ALL_HEARTS; count(s, 'wishday'); }
    }
    function doze(s, a, at){ a.nap = at + NAP; a.bed = a.where === 'house' ? freeBed(s, a, at) : 0; }
    // growing up: called when the last stage begins, before the news of it is written down
    function grown(a){ if (a.stage !== 2) return; const b = leaning(a); if (b) a.genes = Object.assign({}, a.genes, { build: b.id }); }

    // ----- the actions of this file: null means it is not one of them -----
    function apply(s, q, at){
      if (q.type !== 'nap' && q.type !== 'favor') return null;
      const a = Number.isInteger(q.id) ? here(s, q.id) : null; if (!a) return fail('That animal is not here.');
      if (q.type === 'nap'){
        if (napping(a, at)) return fail('Shh. ' + nameOf(a) + ' is fast asleep.');
        if (a.rest >= DROWSY) return fail(nameOf(a) + ' is not sleepy yet.');
        doze(s, a, at); care(s, a, 'nap', 1);
        const w = wishOf(s, a.id); if (w && w.k === 'nap' && a.bed) grant(s, a, w);
        return okay({ said: 'love', act: 'nap' });
      }
      const w = wishOf(s, a.id); if (!w) return fail(nameOf(a) + ' is not wishing for anything right now.');
      const k = WISHES[w.k];
      if (k.item && !placed(s, k.item)) return fail('That needs a ' + Z.BY_DECOR[k.item[0]].name.toLowerCase() + ' in the house.');
      if (k.where && a.where !== k.where) return fail(k.where === 'yard' ? nameOf(a) + ' needs to be out in the yard for that.' : nameOf(a) + ' needs to be in the house for that.');
      if (w.k === 'pal' && here(s, w.to).where !== a.where) return fail('They need to be in the same place for that.');
      if (w.k === 'food'){
        up(a, 'food', 30); grant(s, a, w); fed(s, a, w.food, true); care(s, a, 'feed', 3); if (w.food !== 'milk') count(s, 'favourite');
        return okay({ said: 'yum', act: 'eat' });
      }
      if (k.does === 'bathe'){ a.clean = 100; up(a, 'joy', lovesWater(a) ? 15 : 5); }
      if (k.does === 'play') up(a, 'joy', 25);
      if (k.does === 'cuddle') up(a, 'joy', 14);
      if (w.k === 'pal'){ const o = here(s, w.to); up(o, 'joy', 15); warm(s, a, o, 10); }
      grant(s, a, w); care(s, a, k.does, 3);
      if (k.does === 'nap') doze(s, a, at);
      return okay({ said: k.does === 'bathe' ? 'splash' : k.does === 'play' ? 'play' : 'love', act: k.act });
    }
    // the admin's test button moves the past back; naps move with it
    function shift(s, dt){ for (const a of s.animals) if (a.nap) a.nap -= dt; }

    const friendsOf = (s, a) => friendIds(s, a.id).map(id => ({ a: here(s, id), n: bond(s, a.id, id) })).filter(x => x.a).sort((x, y) => y.n - x.n).map(x => ({ a: x.a, best: x.n >= BEST, near: x.a.where === a.where }));
    return { fresh, upgrade, step, settle, cared, fed, hugged, grown, doze, apply, shift, friendsOf, wishText, wishOf, warm, bond, habitatOf, surroundings, napping, leaning, buildOf, homesOf };
  }

  return { make, BUILDS, BY_BUILD, HABITATS, BY_HABITAT, HOME_OF, PLACES, DECOR_HAS, OUTDOOR_HAS, WISHES, FOOD_WISH, BEDS, FRIEND, BEST, MAX_FRIENDS, DROWSY, WISH_HEARTS, ALL_HEARTS };
});
