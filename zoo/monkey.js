// The monkey's side story: something is not right with the monkey. A path she can find, never one she must walk.
// Clues (it bolts off the screen), then it paces, then it tells: it owes a back room full of grim animals three Ethereum, and they are armed.
// She helps to pay, finds out why it gambles, and helps it to other thrills, with a therapist, an odd inward journey, or both.
// Rules only, pure like zoo/sim.js, which loads this file: the page's side is zoo/monkey-*.js.
// It opens at once: the first time she opens her zoo with this in it (after the first day, for a new player) the page asks, once, and her
// monkey is grown up overnight, the same animal with everything it had (`rise`); a zoo without one is joined by a grown one. m.grew says it is done: 1 was grown already,
// 2 grew overnight (from: the age it really was, which the chapters of the zoo's own story still go by), 3 came with a suitcase.
// Why it gambles: before his mother jumped from tree to tree she tapped him twice, and then there was nothing under them. The second before a card turns over is the only other place
// where he has felt that, and a lit square in a laboratory taught him so. Both ways get to it: the film 'origin' (after the last session, or `nine` whenever the old habit is unlearned,
// also in a zoo that saw an earlier telling: m.told says which one she has seen, m.tale the same for any film) and the bottom of the trip.
// In a saved zoo: monkey = {id, phase, at, clues, last, owed, paid, talks, met, trip, calm, thrills, best, plays, slips, films, round, open, early, gifts, tops, dark, grew, from, odd, tale, told, skips, twiza (everybody has put in, once)}.
// The way through is short on purpose (the owner, Dec 28): a round that goes badly moves the story on like any other, only for a little less, and every
// game the story waits for can be passed by any player (`pass`, `passable`). Nobody is ever kept from the next scene by a game.
// The Ethereum is pretend, like the gang: kept in whole hundredths (300 is 3.00 ETH), it only ever counts toward the debt, and nothing
// here knows a real coin, price or wallet. A finished game says how many stars and points it got, and that is taken at its word, because
// they move this story along and nothing else. Hearts are given at four fixed moments, once each.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZooTale = factory();
})(typeof self !== 'undefined' ? self : this, function (){
  'use strict';
  const MIN = 6e4, ODD = 12 * MIN, /* how long the zoo stays a little odd after the trip: looks only */ STALE = 120 * MIN, OWED = 300;
  const TELLING = 5, mark = (m, scene) => { m.tale = TELLING; if (scene === 'origin') m.told = TELLING; }; // which telling of the story she has seen: any film of it, and the one where it began
  const PHASES = ['quiet', 'clue', 'pace', 'debt', 'why', 'help', 'test', 'done'];
  const CLUES = 3, GAP = [0, MIN * 0.5, MIN * 0.75], PACE = MIN * 0.5; // how long after one clue the next may come, and how long after the last it starts to pace
  const HEARTS = { ask: 10, paid: 40, lamp: 20, done: 120 }, TALKS = 3, CALM = 2, ENOUGH = 2 /* of the three thrills */, PER_HEART = 2, GIVE = [10, 25, 50], GIFTS = 200, TWIZA = 60; // at most this much may come from hearts: the rest it earns
  // kind: job (pays), audit (strikes charges off, three pages), calm (a session), trip, thrill. min: a round cannot be over sooner
  const GAMES = {
    scoops: { name: 'Nine Scoops', kind: 'job', min: 8000 }, smoothies: { name: 'Fussy Smoothies', kind: 'job', min: 8000 }, ledger: { name: 'The Dodgy Ledger', kind: 'audit', min: 5000 },
    surf: { name: 'Ride It Out', kind: 'calm', min: 15000 }, drift: { name: 'A Wander Inside', kind: 'dream', min: 15000 }, rewire: { name: 'New Paths', kind: 'trip', min: 5000 },
    swing: { name: 'The Big Swing', kind: 'thrill', min: 8000 }, bongo: { name: 'Bongo Night', kind: 'thrill', min: 15000 }, bubble: { name: 'The Big Bubble', kind: 'thrill', min: 8000 },
  };
  const THRILLS = Object.keys(GAMES).filter(g => GAMES[g].kind === 'thrill'), PAGES = 3, STRIKE = 100, wage = stars => [75, 100, 110, 120][stars], /* three rounds that go at all well pay the debt, or four bad ones */ DANGER = 10, eth = n => (n / 100).toFixed(2);
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, obj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const blank = () => ({ id: 0, phase: 'quiet', at: 0, clues: 0, last: 0, owed: OWED, paid: 0, talks: 0, met: false, trip: 0, calm: 0, thrills: {}, best: {}, plays: {}, slips: {}, films: [], round: 0, open: null, early: false, gifts: 0, tops: {}, dark: {}, grew: 0, from: 2, odd: 0, tale: 0, told: 0, skips: {}, twiza: 0 });
  function upgrade(s){
    const was = obj(s.monkey) ? s.monkey : {}, d = blank(); s.monkey = Object.assign(d, was);
    if (!PHASES.includes(d.phase)) d.phase = 'quiet';
    for (const k of ['thrills', 'best', 'plays', 'slips', 'tops', 'dark', 'skips']) if (!obj(d[k])) d[k] = {};
    if (!Array.isArray(d.films)) d.films = [];
    return s;
  }
  const since = (s, phase) => PHASES.indexOf(s.monkey.phase) >= PHASES.indexOf(phase);
  // whose story it is: a grown-up monkey. If that one leaves the zoo, another grown-up monkey carries on; without one the story waits
  const grown = a => a.alive && a.sp === 'monkey' && a.stage === 2;
  function hero(s){ const m = s.monkey; if (!m) return null; return s.animals.find(a => a.id === m.id && grown(a)) || s.animals.find(grown) || null; }
  const ready = s => !(s.first && s.first.on);
  const left = s => Math.max(0, s.monkey.owed - s.monkey.paid);
  // how many hearts it will still take
  const takes = s => Math.ceil(Math.max(0, Math.min(left(s), GIFTS - s.monkey.gifts)) / PER_HEART);
  const unlearned = s => s.monkey.trip === 2 || s.monkey.calm >= CALM, nine = s => !!s.monkey.met && unlearned(s) && s.monkey.told !== TELLING && !!hero(s), thrilled = s => THRILLS.filter(g => s.monkey.thrills[g]).length >= ENOUGH;
  // may this game be played now
  function open(s, game){
    if (!own(GAMES, game)) return false; const k = GAMES[game].kind;
    return k === 'job' || k === 'audit' ? since(s, 'debt') : k === 'thrill' ? since(s, 'help') : k === 'calm' ? s.monkey.met : k === 'dream' ? s.monkey.trip > 0 : s.monkey.trip > 1 || s.monkey.trip > 0 && !!(s.monkey.plays.drift || s.monkey.skips.drift); // the wander comes before the paths
  }
  // is this a game that the story waits for just now? Then she may pass it, and it goes on as if it had been played
  function passable(s, game){
    if (!open(s, game)) return false; const m = s.monkey, k = GAMES[game].kind;
    return k === 'job' ? m.phase === 'debt' && left(s) > 0 : k === 'audit' ? m.phase === 'debt' && left(s) > 0 && (m.plays[game] || 0) < PAGES : k === 'thrill' ? m.phase === 'help' && !thrilled(s) && !m.thrills[game]
      : k === 'calm' ? !unlearned(s) : k === 'dream' ? m.trip === 1 && !m.plays[game] && !m.skips[game] : m.trip === 1;
  }
  // time alone moves two things: the story begins once there is somebody to tell it, and the worry grows until it paces
  // Which monkey, when there are several: a grown one if there is one, or else the furthest along, and the one she has had longest
  function rise(s, at, k){
    const m = s.monkey; const film = scene => { m.films.push(scene); mark(m, scene); k.event(s, { k: 'monkey', scene }); };
    if (hero(s) || m.phase !== 'quiet'){ m.grew = 1; return; }
    const a = s.animals.filter(q => q.alive && q.sp === 'monkey').sort((p, q) => q.stage - p.stage || p.id - q.id)[0];
    if (a){ m.grew = 2; m.from = a.stage; m.id = a.id; s.hearts += 20 * (2 - a.stage) /* what growing up always gives */; a.stage = 2; film('grown'); } else { m.grew = 3; m.id = k.make(s, 'monkey', at).id; film('arrives'); }
  }
  // how grown a monkey is as far as the zoo's own chapters go: growing up overnight does not finish them for her
  const ageOf = (s, a) => s.monkey && s.monkey.grew === 2 && s.monkey.id === a.id ? s.monkey.from : a.stage;
  function tick(s, at){
    const m = s.monkey, a = hero(s); if (!m || !a || !ready(s)) return;
    if (m.id !== a.id) m.id = a.id;
    if (m.phase === 'quiet'){ m.phase = 'clue'; m.at = at; }
    if (m.phase === 'clue' && m.clues >= CLUES && at - m.last >= PACE){ m.phase = 'pace'; m.at = at; }
    if (m.phase === 'help' && unlearned(s) && thrilled(s)){ m.phase = 'test'; m.at = at; } // half way through when it took more sessions and all three thrills
  }
  // how odd the zoo still looks, 1 to 0: strong for the first half, then it goes by itself
  const oddness = (s, at) => { const o = s.monkey && s.monkey.odd, u = o ? (at - o) / ODD : 1; return u < 0 || u >= 1 ? 0 : Math.min(1, (1 - u) * 2); };
  const clueDue = (s, at) => s.monkey.phase === 'clue' && s.monkey.clues < CLUES && !!hero(s) && at - s.monkey.last >= GAP[s.monkey.clues];
  function skip(s, dt){ if (s.monkey && s.monkey.last) s.monkey.last -= dt; }

  // k: {fail, okay, count, event, hash, make (a new animal: the practice zoo only)}
  function act(s, a, at, k, opts = {}){
    const m = s.monkey, x = hero(s), film = scene => { if (!m.films.includes(scene)) m.films.push(scene); mark(m, scene); k.event(s, { k: 'monkey', scene }); }, to = phase => { m.phase = phase; m.at = at; };
    const gift = n => { s.hearts += n; return n; };
    // what a round does for the story, however it went. Answers {eth, on: did anything move}
    const onward = (g, eth) => {
      const kind = GAMES[g].kind, out = { eth: 0, on: false };
      if (eth && m.phase === 'debt' && left(s)){ out.eth = Math.min(left(s), eth); m.paid += out.eth; out.on = true; }
      if (kind === 'calm'){ out.on = !unlearned(s); m.calm = Math.min(99, m.calm + 1); if (m.calm === CALM && nine(s)) film('origin'); }
      if (kind === 'thrill'){ out.on = m.phase === 'help' && !m.thrills[g]; m.thrills[g] = true; }
      if (kind === 'trip' && m.trip === 1){ m.trip = 2; m.odd = at; out.on = true; film('landed'); }
      if (m.phase === 'help' && unlearned(s) && thrilled(s)) to('test');
      return out;
    };
    if (typeof a.do !== 'string') return k.fail('That did not make sense.');
    if (a.do === 'now'){ // the admin's test button: no waiting for the next clue
      if (!opts.admin) return k.fail('That did not make sense.');
      let h = x;
      if (!h && opts.practice){ h = k.make(s, 'monkey', at); h.name = 'Bongo'; if (s.first) s.first.on = false; m.grew = m.grew || 1; }
      if (!h) return k.fail('The story needs a grown-up monkey, and there is none here yet. The practice zoo makes one for you.');
      m.early = true; if (s.first && s.first.on) return k.fail('The first day comes first.');
      m.last = Math.min(m.last, at - 60 * MIN); tick(s, at); return k.okay({ phase: m.phase });
    }
    if (a.do === 'rise'){ if (m.grew) return k.fail('It is as grown up as it gets.'); if (!ready(s)) return k.fail('The first day comes first.'); rise(s, at, k); tick(s, at); return k.okay({ grew: m.grew }); }
    if (!x) return k.fail('There is no grown-up monkey here to ask.');
    switch (a.do){
      case 'clue': // she saw it run off
        if (!clueDue(s, at)) return k.fail('Nothing odd just now.');
        m.clues++; m.last = at; if (m.clues >= CLUES) x.where = 'house'; k.count(s, 'monkeyclue');
        return k.okay({ clues: m.clues });
      case 'ask':
        if (m.phase !== 'pace') return k.fail('There is nothing to tell just now.');
        to('debt'); film('confess'); return k.okay({ hearts: gift(HEARTS.ask) });
      case 'start': {
        if (!own(GAMES, a.game)) return k.fail('There is no such game.');
        if (!open(s, a.game)) return k.fail('Not yet. The story will get there.');
        const hard = a.hard === true; if (hard && !m.best[a.game]) return k.fail('One star first. Then it gets dark.');
        m.round++; m.open = { round: m.round, game: a.game, at }; if (hard) m.open.hard = true;
        return k.okay({ round: m.round, seed: k.hash('monkey:' + s.created + ':' + m.round + ':' + a.game), slips: Math.min(9, m.slips[a.game] || 0) });
      }
      case 'end': {
        const o = m.open; if (!o || !Number.isInteger(a.round) || a.round !== o.round) return k.fail('That game is already over.');
        if (!int(a.stars, 0, 3)) return k.fail('That did not make sense.'); if (a.score !== undefined && !int(a.score, 0, 99999)) return k.fail('That did not make sense.');
        if (at - o.at < GAMES[o.game].min) return k.fail('That was too quick. Play it to the end!');
        m.open = null; if (at - o.at > STALE) return k.fail('That game was a long time ago. Start a new one!');
        const g = o.game, stars = a.stars, G = GAMES[g], out = { game: g, stars, eth: 0, top: m.tops[g] || 0 }, pay = G.kind === 'job' ? wage(stars) + (o.hard && stars ? DANGER : 0) : G.kind === 'audit' && (m.plays[g] || 0) < PAGES ? stars ? STRIKE : wage(0) : 0;
        if (!stars){ m.slips[g] = Math.min(99, (m.slips[g] || 0) + 1); if (G.kind === 'dream') m.skips[g] = true; return k.okay(Object.assign(out, onward(g, pay))); } // it counts all the same, and the next go is a little easier
        if (a.score > out.top){ out.record = out.top > 0; m.tops[g] = a.score; } if (o.hard && stars >= 2) m.dark[g] = true;
        m.slips[g] = 0; m.plays[g] = Math.min(9999, (m.plays[g] || 0) + 1); m.best[g] = Math.max(m.best[g] || 0, stars); k.count(s, 'monkeygame');
        return k.okay(Object.assign(out, onward(g, pay)));
      }
      case 'pass': { // not her kind of game: it is done without her, and no scene is left out. All sessions at once; a job pays like a fair round
        if (!passable(s, a.game)) return k.fail('The story is not waiting for that one.');
        const g = a.game; m.skips[g] = true; m.open = null; if (GAMES[g].kind === 'calm') m.calm = Math.max(m.calm, CALM - 1);
        return k.okay(Object.assign({ game: g, passed: true }, onward(g, ['job', 'audit'].includes(GAMES[g].kind) ? wage(1) : 0)));
      }
      case 'give': { // hearts for Ethereum, only ever as many as she says
        if (m.phase !== 'debt' || !left(s)) return k.fail('There is nothing to pay.');
        if (!GIVE.includes(a.n)) return k.fail('That did not make sense.');
        const n = Math.min(a.n, takes(s)); if (!n) return k.fail('It wants to earn the rest itself.'); if (s.hearts < n) return k.fail('That needs ' + n + ' hearts.');
        s.hearts -= n; const p = Math.min(left(s), n * PER_HEART); m.paid += p; m.gifts += p; return k.okay({ eth: p, spent: n });
      }
      case 'twiza': { // everybody in the zoo puts in, once. It is a present, not a loan, and it costs her nothing
        if (m.phase !== 'debt' || !left(s)) return k.fail('There is nothing to pay.'); if (m.twiza) return k.fail('Everybody has put in already.');
        const n = s.animals.filter(q => q.alive && q !== x).length; if (!n) return k.fail('There is nobody else here to ask.');
        m.twiza = 1; const p = Math.min(left(s), TWIZA); m.paid += p; k.count(s, 'twiza'); return k.okay({ eth: p, n });
      }
      case 'pay':
        if (m.phase !== 'debt') return k.fail('There is nothing to pay.');
        if (left(s)) return k.fail('Still ' + eth(left(s)) + ' ETH short.');
        to('why'); film('paid'); return k.okay({ hearts: gift(HEARTS.paid) });
      case 'talk':
        if (m.phase !== 'why' || a.n !== m.talks + 1) return k.fail('Not just now.');
        m.talks++; if (m.talks < TALKS) return k.okay({ talks: m.talks });
        to('help'); film('lamp'); return k.okay({ talks: m.talks, hearts: gift(HEARTS.lamp) });
      case 'slowe':
        if (!since(s, 'help')) return k.fail('Not yet. The story will get there.');
        if (m.met) return k.fail('Dr. Slowe is here already.');
        m.met = true; film('slowe'); return k.okay();
      case 'nine': // she asks where it began
        if (!nine(s)) return k.fail('Not just now.');
        film('origin'); return k.okay();
      case 'trip': // chosen, never needed. Dr. Slowe sits with them the whole time
        if (!m.met) return k.fail('Dr. Slowe has to be here for that.');
        if (m.trip) return k.fail('That door has been opened already.');
        m.trip = 1; film('trip'); return k.okay();
      case 'go':
        if (m.phase !== 'test') return k.fail('Not yet. The story will get there.');
        to('done'); film('walk'); k.count(s, 'monkeystory'); return k.okay({ hearts: gift(HEARTS.done) });
    }
    return k.fail('That did not make sense.');
  }
  // what it is on about when she talks with it (zoo/talk.js asks). null: its ordinary self
  const mindOf = (s, a) => { const m = s.monkey, h = m && hero(s); return !h || h.id !== a.id ? null : { clue: m.clues ? 'jumpy' : null, pace: 'jumpy', debt: 'owing', why: 'itchy', help: 'mending', test: 'mending', done: 'free' }[m.phase] || null; };
  return { TELLING, PHASES, GAMES, THRILLS, OWED, CLUES, TALKS, CALM, ENOUGH, PAGES, STRIKE, GIVE, GIFTS, TWIZA, PER_HEART, HEARTS, upgrade, tick, skip, act, hero, ready, left, takes, open, passable, since, clueDue, ageOf, oddness, ODD, unlearned, nine, thrilled, wage, DANGER, eth, mindOf };
});
