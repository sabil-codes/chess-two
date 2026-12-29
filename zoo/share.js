// The exchange and the neighbours' shelf: things are lent, handed on and left for whoever needs them (the owner, Dec 29). Rules only; the page's
// side is zoo/share-ui.js, what people say is W.SHELF in zoo/days-words.js. Pure, like zoo/sim.js, which loads this file.
//   borrow   up to three things at a time from the exchange, for nothing and for as long as she likes. There is no date, no fee and no reminder
//   keep     a borrowed thing becomes hers for the hearts it says. return: it goes back
//   leave    something on the shelf by the gate: food, a dish, a small treasure, or a spare thing. For a thing, all that she once gave for it
//            comes back. The rest brings a few hearts, a little each day, so that nobody has to do it for the hearts
//   take     once a day, what a neighbour left there for her
// What is hers stays hers: nothing here takes a thing, a heart or an animal away by itself (test/zoo-share.test.js).
// s.share = {day, paid: hearts of today, took: day, loans: [{u, kind, item}], back: hearts that came back when the pantry became common, or 0}
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./days-words.js'));
  else root.ZooShare_ = factory(root.ZooDaysWords);
})(typeof self !== 'undefined' ? self : this, function (W){
  'use strict';
  const LOANS = 3, DAY_MAX = 12, THANKS = { food: 1, dish: 3, treasure: 3 };
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x), has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

  function make(Z){
    const { rng, dayOf, count, fail, okay, thing, spare, Things, World, PL, FOODS, DECOR, BASKET } = Z;
    const lendable = (kind, id) => { const d = thing(kind, id); return !!d && d.price > 0 && !d.fest && !d.gift; };
    const loaned = (s, id, kind) => s.share.loans.filter(l => l.item === id && l.kind === kind).length;
    // of the spare ones, how many are really hers
    const own = (s, id, kind) => Math.max(0, spare(s, id, kind) - loaned(s, id, kind));

    function upgrade(s){
      const isNew = !isObj(s.share); if (isNew) s.share = {}; const h = s.share;
      for (const [k, v] of [['day', -1], ['paid', 0], ['took', -1]]) if (!Number.isInteger(h[k])) h[k] = v;
      h.loans = Array.isArray(h.loans) ? h.loans.filter(l => isObj(l) && lendable(l.kind, l.item) && (s[l.kind].owned[l.item] || 0) > 0) : [];
      if (!Number.isInteger(h.back)){ // the pantry is everybody's now: what she once gave for recipes and staples comes back to her, once
        const t = s.things, sum = Things.RECIPES.reduce((n, r) => n + (t.recipes.includes(r.id) ? r.was : 0), 0) + Things.GOODS.reduce((n, g) => n + Math.max(0, Math.floor(t.goods[g.id]) || 0) * g.was, 0);
        h.back = sum; s.hearts += sum;
      }
    }
    // everything she could leave: [{kind, item, name, n, hearts}]. hearts: what comes back for a thing, before the day's few for the rest
    function leavable(s){
      const out = [];
      for (const r of Things.RECIPES) if (s.things.dishes[r.id] > 0) out.push({ kind: 'dish', item: r.id, name: r.name, n: s.things.dishes[r.id] });
      for (const k of World.KINDS) if (s.world.jar[k.id] > 0) out.push({ kind: 'treasure', item: k.id, name: k.name, n: s.world.jar[k.id] });
      for (const [kind, list] of [['decor', DECOR], ['outdoor', PL.OUTDOOR]]) for (const d of list) if (lendable(kind, d.id) && own(s, d.id, kind) > 0) out.push({ kind, item: d.id, name: d.name, n: own(s, d.id, kind), hearts: d.price });
      for (const e of Things.EXTRAS) if (Things.free(s, e.id) > 0) out.push({ kind: 'extra', item: e.id, name: e.name, n: Things.free(s, e.id), hearts: e.price });
      return out;
    }
    const left = (s, at) => Math.max(0, DAY_MAX - (s.share.day === dayOf(at) ? s.share.paid : 0));
    // what lies on the shelf for her today: only the note. What it is, she finds out
    const parcel = (s, at) => s.share.took === dayOf(at) ? null : { note: W.SHELF.note[Math.floor(rng('shelf-note:' + s.created + ':' + dayOf(at))() * W.SHELF.note.length)] };

    function act(s, a, at){
      if (typeof a.type !== 'string' || !a.type.startsWith('share-')) return null;
      const h = s.share, d = dayOf(at), loan = () => Number.isInteger(a.u) && h.loans.find(l => l.u === a.u);
      switch (a.type){
        case 'share-borrow': {
          if (!has({ decor: 1, outdoor: 1 }, a.kind) || typeof a.item !== 'string' || !lendable(a.kind, a.item)) return fail('That one is not lent out.');
          if (h.loans.length >= LOANS) return fail('Three at a time, so that there is something for everybody. Bring one back first.');
          if (Object.values(s[a.kind].owned).reduce((x, y) => x + y, 0) >= (a.kind === 'decor' ? Z.MAX_DECOR : PL.MAX_OUT)) return fail(a.kind === 'decor' ? 'The storeroom is full.' : 'The shed is full.');
          s[a.kind].owned[a.item] = (s[a.kind].owned[a.item] || 0) + 1; h.loans.push({ u: s.nextId++, kind: a.kind, item: a.item }); count(s, 'borrow'); return okay();
        }
        case 'share-return': {
          const l = loan(); if (!l) return fail('That is not on loan.'); if (spare(s, l.item, l.kind) < 1) return fail('Put it away first, and then it can go back.');
          if (--s[l.kind].owned[l.item] <= 0) delete s[l.kind].owned[l.item]; h.loans = h.loans.filter(x => x !== l); return okay();
        }
        case 'share-keep': {
          const l = loan(); if (!l) return fail('That is not on loan.'); const p = thing(l.kind, l.item).price; if (s.hearts < p) return fail('That needs ' + p + ' hearts. Until then, it is still on loan.');
          s.hearts -= p; h.loans = h.loans.filter(x => x !== l); count(s, 'buy'); return okay();
        }
        case 'share-leave': {
          let n = 0; const k = a.kind, i = a.item; if (typeof i !== 'string') return fail('Pick something to leave.');
          if (k === 'food'){ if (!BASKET.includes(i) || i === 'milk') return fail('That does not keep on a shelf.'); }
          else if (k === 'dish'){ if (!has(s.things.dishes, i) || !(s.things.dishes[i] > 0)) return fail('There is none of that left. Time to cook!'); s.things.dishes[i]--; }
          else if (k === 'treasure'){ if (!has(s.world.jar, i) || !(s.world.jar[i] > 0)) return fail('There is none of that in the jar.'); s.world.jar[i]--; }
          else if (k === 'decor' || k === 'outdoor'){ if (!lendable(k, i) || own(s, i, k) < 1) return fail('You need a spare one of your own for that.'); if (--s[k].owned[i] <= 0) delete s[k].owned[i]; n = thing(k, i).price; }
          else if (k === 'extra'){ const e = Things.BY_EXTRA[i]; if (!e || Things.free(s, i) < 1) return fail('You need a spare one of your own for that.'); s.things.acc[i]--; n = e.price; }
          else return fail('Pick something to leave.');
          if (has(THANKS, k)){ if (h.day !== d){ h.day = d; h.paid = 0; } n = Math.min(THANKS[k], left(s, at)); h.paid += n; }
          s.hearts += n; count(s, 'share');
          const l = W.SHELF[has(THANKS, k) ? k : 'thing']; return okay({ said: 'love', hearts: n, own: !has(THANKS, k), line: l[Math.floor(rng('shelf:' + s.created + ':' + s.stats.share)() * l.length)] });
        }
        case 'share-take': {
          if (h.took === d) return fail('You have had today\u2019s. There will be something else tomorrow.');
          const r = rng('shelf-got:' + s.created + ':' + d), q = r(); h.took = d; count(s, 'took'); return okay({ said: 'love', got: Z.days().gives(s, q < 0.4 ? 'treasure' : q < 0.75 ? 'bite' : 'small', r) });
        }
      }
      return fail('That did not make sense.');
    }
    // for the admin's test button: a day passes here too
    function back(s, n){ s.share.day -= n; s.share.took -= n; }
    return { upgrade, act, leavable, parcel, left, lendable, loaned, own, back, LOANS, DAY_MAX, THANKS };
  }
  return { make, LOANS, DAY_MAX, THANKS };
});
