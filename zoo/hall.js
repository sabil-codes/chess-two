// The mess hall: one pot for the whole zoo. The rules, shared by the server and the page; zoo/sim.js calls act() for every 'hall-' action.
//   hall-start {picks}               three things for the pot; answers {round}
//   hall-end {round, cut, stir, pour}  how each part went, 0 to 100. The stars are worked out here, and everybody eats, however it went
//   hall-quick                       a plain supper with no game: everybody eats, and that is all
// Every animal is fed at once, wherever it lives, and stays where it lives. A good pot fills them more and cheers them more. Hearts never look at the
// stars, because a page can claim any: a cooked supper pays half a heart for each one who came hungry, twice a day. By hand each of them pays a whole
// one, a favourite cheers them more, and only that grants a wish or counts as a favourite, so feeding by hand and the kitchen keep their point.
// The save: s.hall = {day, paid, round, open, soups: {key: best stars}, at: when everybody last ate here, n}. Pure like sim.js.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZooHallRules = factory();
})(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const HOUR = 36e5, has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const POT = ['berries', 'fruit', 'greens', 'fish', 'bugs', 'honey'], TAKE = 3; // what can go in, by the ids of FOODS
  const FULL = [75, 82, 90, 100], CHEER = [2, 4, 7, 10], PLAIN = { full: 75, cheer: 2 }, LOVED = 5, HUNGRY = 80; // by stars
  const PAYS = { goes: 2, most: 10 }, MIN = 12000, STALE = 2 * HOUR;
  // every three things have a name, and something to say for themselves
  const SOUPS = {
    'berries-fruit-greens': ['Hedgerow soup', 'Tastes like a walk with no hurry in it.'],
    'berries-fruit-fish': ['Pirate\u2019s breakfast', 'Sweet, salty, and slightly at sea.'],
    'berries-fruit-bugs': ['Picnic, ants included', 'For once the ants were invited.'],
    'berries-fruit-honey': ['Sunday pudding', 'It is a pudding. We are calling it supper.'],
    'berries-greens-fish': ['Riverbank broth', 'Everything the river had, plus a bush.'],
    'berries-greens-bugs': ['The whole hedge', 'Nothing was left out. Nothing.'],
    'berries-greens-honey': ['Midsummer stew', 'Purple at the edges and gold in the middle.'],
    'berries-fish-bugs': ['The dare', 'Somebody said nobody would eat it. Everybody ate it.'],
    'berries-fish-honey': ['Bear\u2019s birthday', 'Three good ideas that had never met.'],
    'berries-bugs-honey': ['Crunchy jam', 'Goes well on bread. Goes well on anything.'],
    'fruit-greens-fish': ['Harbour chorba', 'The soup of every table in Algiers. Best eaten while something is moving.'],
    'fruit-greens-bugs': ['Compost surprise', 'The surprise is how good it is.'],
    'fruit-greens-honey': ['Sweet tagine', 'Fruit, honey, and the sunny side of a wall. It is for guests. You are all guests.'],
    'fruit-fish-bugs': ['Low tide, high hopes', 'It should not work. It nearly does not.'],
    'fruit-fish-honey': ['Mermaid\u2019s marmalade', 'Hard to explain. Harder to stop eating.'],
    'fruit-bugs-honey': ['Crumble, with legs', 'The topping came by itself.'],
    'greens-fish-bugs': ['Pond life', 'An honest name for an honest soup.'],
    'greens-fish-honey': ['Lily pad soup', 'Green, calm, and full of small surprises.'],
    'greens-bugs-honey': ['Meadow in a bowl', 'Still humming a little.'],
    'fish-bugs-honey': ['Nobody asked for this', 'And yet here they all are, with spoons.'],
  };
  const PORRIDGE = ['Plain porridge', 'Warm, plain, and there is enough for everyone.'];
  const keyOf = picks => POT.filter(f => picks.includes(f)).join('-');
  const okPicks = p => Array.isArray(p) && p.length === TAKE && p.every(f => POT.includes(f)) && new Set(p).size === TAKE;
  // 0 to 3 stars from the three parts
  const starsOf = (cut, stir, pour) => { const v = (cut + stir + pour) / 3; return v >= 86 ? 3 : v >= 62 ? 2 : v >= 32 ? 1 : 0; };
  const fresh = () => ({ day: -1, paid: 0, round: 0, open: null, soups: {}, at: 0, n: 0 });
  function upgrade(s){
    const h = s.hall; if (!h || typeof h !== 'object' || Array.isArray(h)){ s.hall = fresh(); return; }
    const f = fresh(); for (const k of ['day', 'paid', 'round', 'at', 'n']) if (!Number.isFinite(h[k])) h[k] = f[k];
    if (!h.soups || typeof h.soups !== 'object' || Array.isArray(h.soups)) h.soups = {}; if (h.open === undefined) h.open = null;
  }
  // open once a new player has been shown round (zoo/first.js), and to everybody else from the start
  const isOpen = s => !(s.first && s.first.on && !(s.first.seen && s.first.seen.daily));
  const here = s => s.animals.filter(a => a.alive);
  const hungry = s => here(s).filter(a => a.food < HUNGRY).length;
  const goesLeft = (s, day) => Math.max(0, PAYS.goes - (s.hall && s.hall.day === day ? s.hall.paid : 0));
  // what a cooked supper would pay just now; changes nothing, so the page may ask
  const pays = (s, day) => goesLeft(s, day) ? Math.min(PAYS.most, Math.ceil(hungry(s) / 2)) : 0;

  // k, from sim.js: {fail, okay, count, care, likesOf, dayOf}
  function serve(s, at, k, stars, picks){
    const list = [], full = stars < 0 ? PLAIN.full : FULL[stars], cheer = stars < 0 ? PLAIN.cheer : CHEER[stars];
    for (const a of here(s)){
      const loved = picks.some(f => k.likesOf(a).has(f)), was = a.food;
      a.food = Math.min(100, Math.max(full, was + 10)); a.joy = Math.min(100, a.joy + cheer + (loved ? LOVED : 0));
      if (was < HUNGRY) k.care(s, a, 'feed', 1, 0); // a meal, but the hearts are counted for the whole table
      list.push({ id: a.id, loved, was: Math.round(was) });
    }
    s.hall.at = at; s.hall.n++; k.count(s, 'hall'); return list;
  }
  function act(s, a, at, k){
    upgrade(s); const h = s.hall, day = k.dayOf(at);
    if (!isOpen(s)) return k.fail('The mess hall opens when you have been shown round.');
    if (!here(s).length) return k.fail('There is nobody to cook for yet.');
    if (a.type === 'hall-start'){
      if (!okPicks(a.picks)) return k.fail('Three different things go into the pot.');
      h.round++; h.open = { round: h.round, picks: POT.filter(f => a.picks.includes(f)), at }; return k.okay({ round: h.round });
    }
    if (a.type === 'hall-quick'){
      if (here(s).every(x => x.food >= 95)) return k.fail('Everybody is full. Even the greedy ones.');
      h.open = null; return k.okay({ who: serve(s, at, k, -1, []), stars: -1, hearts: 0, name: PORRIDGE[0], line: PORRIDGE[1] });
    }
    if (a.type === 'hall-end'){
      const o = h.open; if (!o || !Number.isInteger(a.round) || a.round !== o.round) return k.fail('That pot is already empty.');
      for (const q of ['cut', 'stir', 'pour']) if (!isInt(a[q], 0, 100)) return k.fail('That did not make sense.');
      if (at - o.at < MIN) return k.fail('That was too quick. It is still cold in the middle!');
      h.open = null; if (at - o.at > STALE) return k.fail('That pot has gone cold. Start a new one!');
      const stars = starsOf(a.cut, a.stir, a.pour), key = keyOf(o.picks), gives = pays(s, day), isNew = !has(h.soups, key);
      if (gives){ if (h.day !== day){ h.day = day; h.paid = 0; } h.paid++; s.hearts += gives; }
      const who = serve(s, at, k, stars, o.picks); h.soups[key] = Math.max(stars, h.soups[key] || 0); k.count(s, 'hallcook');
      return k.okay({ who, stars, hearts: gives, key, name: SOUPS[key][0], line: SOUPS[key][1], isNew, found: Object.keys(h.soups).length });
    }
    return k.fail('That did not make sense.');
  }
  const skip = (s, dt) => { if (s.hall && s.hall.at) s.hall.at -= dt; }; // the admin's test button
  return { POT, TAKE, FULL, CHEER, PLAIN, LOVED, HUNGRY, PAYS, MIN, SOUPS, PORRIDGE, keyOf, okPicks, starsOf, upgrade, isOpen, hungry, pays, goesLeft, act, skip };
});
