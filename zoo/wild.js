// The mountain behind the zoo's woods: the wild animals of Kabylia, and what was done to them, their forest and its people under French rule. A story in
// twelve parts (zoo/wild-words.js) with somebody to help in each. The rules, shared by the server and the page; zoo/sim.js calls act() for 'wild-' actions.
//   wild-go {}                  she begins to help whoever comes next. Answers {round, ch}
//   wild-done {round, work}     it is done: that animal is free, lives up there from now on and grows up; sometimes a thing comes home with her.
//                               work: only for the bill, which lines she wrote on it (the bill in the house shows them)
//   wild-leave {who}            something to eat put down for one of them, once a day each. After NEAR times it comes down to the zoo's woods of an evening
// Nobody up there is ever hers: no pen, no hunger to look after, nothing to lose, no hearts and no price. The next part waits as long as she likes, and
// nothing says how long she was away. What is told is true (sources in the job's notes); Na Tasadit, the Company and its man are made up.
// The save: s.wild = {n: parts done, round, open: {round, ch, at} or null, met: {kind: when}, near: {kind: times}, left: {kind: day}, bill: [lines] or null}
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./wild-kinds.js'));
  else root.ZooWildRules = factory(root.ZooWildKinds);
})(typeof self !== 'undefined' ? self : this, function (K){
  'use strict';
  const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, plain = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const MIN = 6000, STALE = 12 * 36e5, DAY = 864e5, NEAR = 5, TEEN = 3, GROWN = 8, FAMILY = 12, LINES = 10, LEAST = 4;
  // in this order. first: how old it is when she meets it. thing: what comes home. play: what there is to do (zoo/wild-play.js)
  const CH = [
    { id: 'wire', kind: 'porcupine', first: 0, play: 'wire', thing: ['decor', 'wild-quill'] },
    { id: 'price', kind: 'wolf', first: 0, play: 'strike', thing: ['decor', 'wild-ledger'] },
    { id: 'fig', kind: 'macaque', first: 0, play: 'bill', thing: ['decor', 'wild-bill'] },
    { id: 'lie', kind: 'hyena', first: 1, play: 'hush', thing: ['outdoor', 'wild-oak'] },
    { id: 'stick', kind: 'partridge', first: 0, play: 'lead', thing: null },
    { id: 'count', kind: 'nuthatch', first: 1, play: 'listen', thing: null },
    { id: 'zone', kind: 'eagle', first: 2, play: 'mend', thing: null },
    { id: 'line', kind: 'gazelle', first: 1, play: 'wire', thing: null },
    { id: 'jewels', kind: 'cheetah', first: 2, play: 'hush', thing: null },
    { id: 'rock', kind: 'genet', first: 0, play: 'lantern', thing: ['decor', 'wild-lantern'] },
    { id: 'pull', kind: 'boar', first: 0, play: 'pull', thing: ['outdoor', 'wild-bird'] },
    { id: 'general', kind: 'stag', first: 2, play: 'pull', thing: ['outdoor', 'wild-pot'] },
  ];
  const BY = Object.fromEntries(CH.map(c => [c.id, c])), OF = Object.fromEntries(CH.map(c => [c.kind, c]));
  const DECOR = [
    { id: 'wild-quill', name: 'Porcupine quill and ink', price: 0, keep: 1, w: 1, h: 1, set: 'plants', tint: 'oak' },
    { id: 'wild-ledger', name: 'The price list, crossed out', price: 0, keep: 1, w: 1, h: 2, wall: 1, set: 'walls', tint: 'coral' },
    { id: 'wild-bill', name: 'The bill, unpaid', price: 0, keep: 1, w: 1, h: 2, wall: 1, set: 'walls', tint: 'honey' },
    { id: 'wild-lantern', name: 'Lantern from the Lion\u2019s Rock', price: 0, keep: 1, w: 1, h: 1, set: 'lights', tint: 'honey', lamp: 44 },
  ];
  const OUTDOOR = [
    { id: 'wild-oak', name: 'Young cork oak', price: 0, w: 1, h: 1, tall: 1, gift: 1 },
    { id: 'wild-bird', name: 'Bird of old wire', price: 0, w: 1, h: 1, tall: 1, gift: 1 },
    { id: 'wild-pot', name: 'The pot that was a general', price: 0, w: 2, h: 1, tall: 1, gift: 1 },
  ];
  const fresh = () => ({ n: 0, round: 0, open: null, met: {}, near: {}, left: {}, bill: null });
  const okBill = w => Array.isArray(w) && w.length >= LEAST && w.length <= LINES && new Set(w).size === w.length && w.every(i => isInt(i, 0, LINES - 1));
  function upgrade(s){
    const t = s.wild; if (!plain(t)){ s.wild = fresh(); return; }
    if (!isInt(t.n, 0, CH.length)) t.n = 0; if (!isInt(t.round, 0, 1e9)) t.round = 0;
    for (const k of ['met', 'near', 'left']){ if (!plain(t[k])) t[k] = {}; for (const q in t[k]) if (!has(K.BY, q) || !Number.isFinite(t[k][q])) delete t[k][q]; }
    if (!plain(t.open) || !has(BY, t.open.ch) || !Number.isFinite(t.open.at)) t.open = null; if (!okBill(t.bill)) t.bill = null;
    for (let i = 0; i < t.n; i++) if (!t.met[CH[i].kind]) t.met[CH[i].kind] = Number.isFinite(s.last) ? s.last : 1;
  }
  // open once a new player has been shown round, and to everybody else from the start
  const isOpen = s => !(s.first && s.first.on && !(s.first.seen && s.first.seen.daily));
  const now = s => CH[s.wild.n] || null, over = s => s.wild.n >= CH.length, met = (s, kind) => has(s.wild.met, kind);
  // how old one is by now, and whether there are young ones at its side
  function age(s, kind, at){ const d = Math.max(0, (at - s.wild.met[kind]) / DAY), f = OF[kind].first; return Math.max(f, d >= GROWN ? 2 : d >= TEEN ? 1 : 0); }
  const young = (s, kind, at) => (at - s.wild.met[kind]) / DAY >= FAMILY;
  const canLeave = (s, kind, day) => met(s, kind) && s.wild.left[kind] !== day, tame = (s, kind) => (s.wild.near[kind] || 0) >= NEAR;
  // who comes down to the zoo's woods in this hour (0 to 23) of this day: at most two of those who know her
  function down(s, hour, day){ if (!s.wild) return []; const when = hour < 6 || hour >= 21 ? 'night' : hour < 9 || hour >= 17 ? 'dusk' : 'day', l = K.KINDS.filter(k => k.when === when && met(s, k.id) && tame(s, k.id)).map(k => k.id); return l.length < 3 ? l : [l[day % l.length], l[(day + 1) % l.length]]; }

  // k, from sim.js: {fail, okay, count, thing(kind, id), day}
  function act(s, a, at, k){
    upgrade(s); const t = s.wild; if (!isOpen(s)) return k.fail('The path up the mountain opens once you have been shown round.');
    if (a.type === 'wild-go'){ const c = now(s); if (!c) return k.fail('The wire is gone. There is nothing left to undo up there.'); t.round++; t.open = { round: t.round, ch: c.id, at }; return k.okay({ round: t.round, ch: c.id }); }
    if (a.type === 'wild-done'){
      const o = t.open, c = now(s); if (!o || !c || o.ch !== c.id || !Number.isInteger(a.round) || a.round !== o.round) return k.fail('That is done already.');
      if (at - o.at < MIN) return k.fail('That was quick. Even the mountain did not see it.'); if (c.play === 'bill' && !okBill(a.work)) return k.fail('That did not make sense.');
      t.open = null; if (at - o.at > STALE) return k.fail('It got late, and everybody went home. Nothing has moved. Begin again when you like.');
      t.n++; t.met[c.kind] = at; if (c.play === 'bill') t.bill = a.work.slice(); if (c.thing) s[c.thing[0]].owned[c.thing[1]] = (s[c.thing[0]].owned[c.thing[1]] || 0) + 1;
      for (const x of s.animals) if (x.alive) x.joy = Math.min(100, x.joy + 4); k.count(s, 'wild'); // the whole zoo hears of it
      return k.okay({ ch: c.id, kind: c.kind, over: over(s), thing: c.thing ? { kind: c.thing[0], id: c.thing[1], name: k.thing(c.thing[0], c.thing[1]).name } : null });
    }
    if (a.type === 'wild-leave'){
      if (!has(K.BY, a.who) || !met(s, a.who)) return k.fail('Nobody up there answers to that.'); if (!canLeave(s, a.who, k.day)) return k.fail('What you left this morning is still being thought about.');
      t.left[a.who] = k.day; const n = t.near[a.who] = Math.min(99, (t.near[a.who] || 0) + 1); return k.okay({ who: a.who, near: n, tame: n === NEAR });
    }
    return k.fail('That did not make sense.');
  }
  const skip = (s, dt) => { if (s.wild){ for (const q in s.wild.met) s.wild.met[q] -= dt; if (s.wild.open) s.wild.open.at -= dt; } }; // the admin's test button
  return { K, CH, BY, OF, DECOR, OUTDOOR, MIN, NEAR, LINES, LEAST, TEEN, GROWN, FAMILY, upgrade, isOpen, now, over, met, age, young, canLeave, tame, down, okBill, act, skip };
});
