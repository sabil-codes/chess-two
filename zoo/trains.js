// Train journeys: the little train behind the yard's fence takes the keeper and up to three animals to places across Algeria. The rules, shared by the
// server and the page; zoo/sim.js calls act() for every 'trains-' action.
//   trains-go {to, who}       to: one of PLACES; who: one to three animals who are here and well. Answers {round}
//   trains-done {round, work}  the one gentle thing to do there is done. Something comes home, everybody in the zoo gets a bite of it, and those who
//                             rode along are happy. work: Constantine only, the marks she hammered into the tray
// No tickets, no price and no hearts, on purpose: a seat for everyone. Nothing runs out, nothing is counted against her, a trip that is broken off costs
// nothing and can be made again at once, and nobody's place in the zoo changes: whoever rides along is back in the same moment as she is.
// The save: s.trains = {n, round, open: {round, to, who, at} or null, been: {place: how often}, rides: {animal: how often}, last: {place: {at, who, thing}}, tray: marks or null}
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZooTrainRules = factory();
})(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, plain = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const SEATS = 3, MIN = 15000, STALE = 12 * 36e5, BITE = 12, JOY = 5, RODE = 14, MARKS = 64, TOOLS = 4;
  // things: what comes home from the first and the second visit. After that there is always the treat, and the talking.
  // rails: does a real train go there? (sources in the job's notes)
  const PLACES = [
    { id: 'algiers', name: 'Algiers', sub: 'The stairs of the Casbah', rails: true, things: [['decor', 'trains-basket'], ['decor', 'trains-jasmine']], treat: 'Sfenj', line: 'Hot dough rings, one for every paw.' },
    { id: 'constantine', name: 'Constantine', sub: 'The city of bridges', rails: true, things: [['decor', 'trains-tray'], ['outdoor', 'trains-bridge']], treat: 'Djouzia', line: 'Walnut and honey nougat. It takes a while to be able to say thank you.' },
    { id: 'kabylia', name: 'Kabylia', sub: 'Olive day in the mountains', rails: true, things: [['outdoor', 'trains-olive'], ['decor', 'trains-jar']], treat: 'Bread and new oil', line: 'The bread is warm. The oil is from this morning, nearly.' },
    { id: 'timimoun', name: 'Timimoun', sub: 'The red oasis', rails: false, things: [['outdoor', 'trains-comb'], ['decor', 'trains-lamp']], treat: 'Dates', line: 'A whole branch of them, and everybody picks their own.' },
    { id: 'tassili', name: 'Tassili n\u2019Ajjer', sub: 'The plateau of rivers', rails: false, things: [['decor', 'trains-sketch'], ['decor', 'trains-stone']], treat: 'Taguella', line: 'Flat bread baked under the sand. Shake it first.' },
  ];
  const BY = Object.fromEntries(PLACES.map(p => [p.id, p]));
  // for the house (zoo/sim.js) and for outdoors (zoo/places.js): brought home, never sold
  const DECOR = [
    { id: 'trains-basket', name: 'Basket on a rope', price: 0, keep: 1, w: 1, h: 2, wall: 1, set: 'walls', tint: 'honey' },
    { id: 'trains-jasmine', name: 'Pot of jasmine', price: 0, keep: 1, w: 1, h: 1, set: 'plants', tint: 'sky' },
    { id: 'trains-tray', name: 'Your copper tray', price: 0, keep: 1, w: 2, h: 2, wall: 1, set: 'walls', tint: 'honey' },
    { id: 'trains-jar', name: 'Painted jar', price: 0, keep: 1, w: 1, h: 1, set: 'plants', tint: 'coral' },
    { id: 'trains-lamp', name: 'Red clay lamp', price: 0, keep: 1, w: 1, h: 1, set: 'lights', tint: 'coral', lamp: 40 },
    { id: 'trains-sketch', name: 'Page of old pictures', price: 0, keep: 1, w: 2, h: 1, wall: 1, set: 'walls', tint: 'oak' },
    { id: 'trains-stone', name: 'Stone that keeps the sun', price: 0, keep: 1, w: 1, h: 1, set: 'lights', tint: 'peach', lamp: 26 },
  ];
  const OUTDOOR = [
    { id: 'trains-olive', name: 'Young olive tree', price: 0, w: 1, h: 1, tall: 1, gift: 1 },
    { id: 'trains-bridge', name: 'Little hanging bridge', price: 0, w: 3, h: 1, tall: 1, flat: 1, stand: 1, light: 1, gift: 1 },
    { id: 'trains-comb', name: 'Water comb', price: 0, w: 2, h: 1, gift: 1 },
  ];
  const fresh = () => ({ n: 0, round: 0, open: null, been: {}, rides: {}, last: {}, tray: null });
  // a mark on the tray: [tool, how far from the middle (0 to 100), which way (0 to 99 of an eighth)]
  const okTray = w => Array.isArray(w) && w.length > 0 && w.length <= MARKS && w.every(m => Array.isArray(m) && m.length === 3 && isInt(m[0], 0, TOOLS - 1) && isInt(m[1], 0, 100) && isInt(m[2], 0, 99));
  function upgrade(s){
    const t = s.trains; if (!plain(t)){ s.trains = fresh(); return; }
    for (const k of ['n', 'round']) if (!isInt(t[k], 0, 1e9)) t[k] = 0; for (const k of ['been', 'rides', 'last']) if (!plain(t[k])) t[k] = {};
    if (!plain(t.open) || !has(BY, t.open.to) || !Array.isArray(t.open.who)) t.open = null; if (!okTray(t.tray)) t.tray = null;
  }
  // open once a new player has been shown round (zoo/first.js), and to everybody else from the start
  const isOpen = s => !(s.first && s.first.on && !(s.first.seen && s.first.seen.daily)) && s.animals.some(a => a.alive);
  const canRide = a => !!a && a.alive && !a.sick;
  const times = (s, id) => s.trains && has(s.trains.been, id) ? s.trains.been[id] : 0;
  // where to next: a place she has not seen, in order; then the one she has not seen for longest
  const next = s => (PLACES.find(p => !times(s, p.id)) || PLACES.slice().sort((a, b) => (s.trains.last[a.id] ? s.trains.last[a.id].at : 0) - (s.trains.last[b.id] ? s.trains.last[b.id].at : 0))[0]).id;
  // who has ridden least comes first
  const queue = s => s.animals.filter(canRide).sort((a, b) => (s.trains.rides[a.id] || 0) - (s.trains.rides[b.id] || 0) || a.id - b.id);

  // k, from sim.js: {fail, okay, count, thing(kind, id)}
  function act(s, a, at, k){
    upgrade(s); const t = s.trains, cap = v => Math.min(100, v);
    if (!isOpen(s)) return k.fail('The little train stops here once you have been shown round.');
    if (a.type === 'trains-go'){
      if (!has(BY, a.to)) return k.fail('The train does not know that place yet.');
      if (!Array.isArray(a.who) || a.who.length < 1 || a.who.length > SEATS || new Set(a.who).size !== a.who.length || !a.who.every(id => isInt(id, 1, 1e9) && canRide(s.animals.find(x => x.id === id)))) return k.fail('One, two or three of them can come, as long as they feel well.');
      t.round++; t.open = { round: t.round, to: a.to, who: a.who.slice(), at }; return k.okay({ round: t.round, visit: times(s, a.to) });
    }
    if (a.type === 'trains-done'){
      const o = t.open; if (!o || !Number.isInteger(a.round) || a.round !== o.round) return k.fail('That train has already come home.');
      if (at - o.at < MIN) return k.fail('That was quick. The kettle has not even boiled!');
      if (o.to === 'constantine' && !okTray(a.work)) return k.fail('That did not make sense.');
      t.open = null; if (at - o.at > STALE) return k.fail('The train went home without you, and then came back to look for you. Hop on again!');
      const p = BY[o.to], n = times(s, p.id), get = p.things[n] || null; t.been[p.id] = n + 1; t.n++; if (o.to === 'constantine') t.tray = a.work.map(m => m.slice());
      if (get) s[get[0]].owned[get[1]] = (s[get[0]].owned[get[1]] || 0) + 1; // it is hers even when the storeroom is full
      for (const x of s.animals) if (x.alive){ x.food = Math.max(x.food, cap(x.food + BITE)); x.joy = cap(x.joy + JOY + (o.who.includes(x.id) ? RODE : 0)); }
      for (const id of o.who) t.rides[id] = (t.rides[id] || 0) + 1; t.last[p.id] = { at, who: o.who.slice(), thing: get ? get[1] : null }; k.count(s, 'trains');
      return k.okay({ to: p.id, visit: n, treat: p.treat, line: p.line, thing: get ? { kind: get[0], id: get[1], name: k.thing(get[0], get[1]).name } : null });
    }
    return k.fail('That did not make sense.');
  }
  const skip = (s, dt) => { if (s.trains){ for (const k in s.trains.last) s.trains.last[k].at -= dt; if (s.trains.open) s.trains.open.at -= dt; } }; // the admin's test button
  return { PLACES, BY, DECOR, OUTDOOR, SEATS, MIN, MARKS, TOOLS, BITE, JOY, RODE, upgrade, isOpen, canRide, times, next, queue, okTray, act, skip };
});
