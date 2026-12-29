// Where things are going: what moves forward, how far along it is and what it leads to (the owner, Dec 29: "make it clearer when the game is
// progressing in a certain direction"). It only reads the zoo and changes nothing. In node: require('./way.js')(Z).
//   chapter(s, at)   {n, of, name, step, steps, text, count: [2, 3] or null, part: 0 to 1, leads} or null when every chapter is done
//   along(s, at)     the few other things that are on their way: [{k, id, name, text, part, next}], the nearest first, four at most
// On the page, window.ZooWay also keeps the bar at the top: how full it is, and a moment of its own when a step is done (sync, from game.js).
(function (root, make){
  if (typeof module === 'object' && module.exports) module.exports = make; else { root.ZooWay = make(root.ZooSim, root.ZooTale); root.ZooWay.page(root); }
})(typeof self !== 'undefined' ? self : this, function (Z, Tale){
  'use strict';
  const W = {}, HOUR = 36e5, PL = Z.PL || Z.places, clamp = v => Math.max(0, Math.min(1, v)), nameOf = a => a.name || 'The ' + Z.kindName(a).toLowerCase();
  const alive = s => s.animals.filter(a => a.alive), well = a => a.food >= 60 && a.clean >= 60 && a.joy >= 60 && !a.sick;

  // What the bar at the top says: every goal again in a few words, because a small phone with large text has room for two lines of about thirteen
  // letters. The whole sentence is on the story page. test/zoo-days.test.js measures each one; a new step needs its line here.
  W.BAR = {
    home: ['Name the baby otter', 'Feed the baby hippo', 'Cure the poor monkey', 'Bathe the duckling', 'Cuddle the bear cub', 'Put the bed indoors'],
    rescue: ['Welcome a new baby', 'Feed its favourite food', 'Play with the animals'], teen: ['Raise a baby to a teen', 'Play with a teen', 'Raise a teen all the way'],
    nest: ['Raise two grown-ups', 'Put a love nest indoors', 'Pair two grown-ups', 'Wait for the egg'], storm: ['Put out cozy things', 'Bring animals inside', 'Make all of them happy'],
    forever: ['Leave a gift on the shelf', 'Find one a new home', 'Welcome new babies'], vet: ['Take some to Dr. Moss', 'Cure the little sniffle', 'Play with the animals'],
    duckling: ['Follow the clues', 'Find where it hides', 'Name the duckling', 'Feed the duckling'], boom: ['Put a love nest indoors', 'Tuck the eggs in', 'Wait for the eggs', 'Name all three babies', 'Cuddle the animals'],
    snow: ['Put out cozy things', 'Bring them all inside', 'Dig out the snowdrifts', 'Feed the animals'], letters: ['Read the letters', 'Write back to one', 'Hang up a picture frame'],
    openday: ['Put more in the house', 'Make some of them shine', 'Open the gate', 'Show the visitors round', 'Take one big photo'],
  };
  // the first day (zoo/first.js) has goals of its own
  const FIRST = { 'Go back out to the yard.': 'Go back to the yard', 'See how everyone is doing.': 'See how they all are', 'Play a game with somebody.': 'Play a game', 'Open today\u2019s gift.': 'Open today\u2019s gift', 'Welcome a new baby from the rescue board.': 'Welcome a new baby', 'Feed the newcomer its favourite food.': 'Feed its favourite food', 'Have a look at the exchange.': 'See the exchange', 'Look in the cupboard.': 'Look in the cupboard', 'Look at the map.': 'Look at the map', 'Take a photo of somebody.': 'Take a photo',
    'Take a look around the yard.': 'Look round the yard', 'Someone is in the basket. Tap it!': 'Tap the basket', 'One little one is still in the basket.': 'One is still in there', 'See who is next in the basket.': 'See who is next', 'Go inside. Someone needs a bed.': 'Go into the house' };
  for (const arc of Z.ARCS) arc.steps.forEach((st, i) => { if (!FIRST[st.text]) FIRST[st.text] = (W.BAR[arc.id] || [])[i] || st.text; });
  W.brief = text => FIRST[text] || text;

  // ---------- the chapter ----------
  // how much of a step is done: [so many, of so many], or null for a step that is done all at once
  W.count = function (s, st){
    const l = alive(s), n = st.n || 1; let c = null;
    if (st.do) c = n > 1 ? [(s.stats[st.do + (st.sp ? ':' + st.sp : '') + (st.teen ? ':teen' : '')] || 0) - (s.story.base[st.do + (st.sp ? ':' + st.sp : '') + (st.teen ? ':teen' : '')] || 0), n] : null;
    else if (st.has === 'cozy') c = [s.decor.placed.filter(p => Z.BY_DECOR[p.item] && Z.BY_DECOR[p.item].cozy).length, n]; else if (st.has === 'inside') c = [l.filter(a => PL.indoors(a.where)).length, n];
    else if (st.has === 'tuckedin') c = [l.filter(a => PL.indoors(a.where)).length, Math.min(n, l.length)]; else if (st.has === 'grownups') c = [l.filter(a => a.stage === 2).length, n];
    else if (st.has === 'hearts') c = [s.hearts, n]; else if (st.has === 'placed') c = [s.decor.placed.length, n]; else if (st.has === 'allwell') c = [l.filter(well).length, l.length]; else if (st.has === 'shining') c = [l.filter(well).length, Math.min(n, l.length)];
    return c && c[1] > 1 ? [Math.max(0, Math.min(c[0], c[1])), c[1]] : null;
  };
  W.chapter = function (s, at){
    const arc = Z.ARCS[s.story.arc]; if (!arc) return null; const st = arc.steps[s.story.step] || arc.steps[arc.steps.length - 1], c = W.count(s, st), next = Z.ARCS[s.story.arc + 1], area = PL.AREAS.find(x => x.after === arc.id);
    let some = c ? c[0] / c[1] : 0; if (st.has === 'stage') some = Math.max(0, ...alive(s).filter(a => a.stage === st.stage - 1).map(a => W.grown(a, at)));
    return { n: s.story.arc + 1, of: Z.ARCS.length, name: arc.name, step: s.story.step, steps: arc.steps.length, text: st.text, brief: W.brief(st.text), count: c, part: clamp((s.story.step + Math.min(0.95, some)) / arc.steps.length),
      leads: area ? area.name + ' opens.' : next ? 'Chapter ' + (s.story.arc + 2) + ': ' + next.name + '.' : 'The gate stays open, and the zoo is all yours.' };
  };

  // ---------- one animal growing up ----------
  W.grown = (a, at) => a.stage > 1 ? 1 : clamp(Math.min(a.xp / Z.GROW[a.stage].xp, (at - a.born) / Z.GROW[a.stage].age));
  const inHours = ms => ms < HOUR ? 'in less than an hour' : ms < 1.5 * HOUR ? 'in about an hour' : ms < 20 * HOUR ? 'in about ' + Math.round(ms / HOUR) + ' hours' : ms < 36 * HOUR ? 'in about a day' : 'in about ' + Math.round(ms / HOUR / 24) + ' days';
  const growing = (a, at) => { const g = Z.GROW[a.stage], left = g.age - (at - a.born); return a.xp < g.xp && a.xp / g.xp < (at - a.born) / g.age ? 'Look after it a little more, and it will be there.' : left > 0 ? 'It will be there ' + inHours(left) + (a.xp < g.xp ? ', if you look after it.' : '.') : 'Any moment now.'; };

  // ---------- everything else that is on its way ----------
  const CLOSER = ['a saying of its own', 'a name just for you', 'the story of where it comes from', 'a golden frame for your wall'];
  const TALE = { clue: ['Something is going on. Keep an eye on it.', 'finding out what it is'], pace: ['It is very worried. Ask it what is wrong.', 'the whole story'], debt: ['There is a debt to pay, one odd job at a time.', 'finding out why'], why: ['Sit with it, and ask why.', 'other ways to feel alive'], help: ['It is finding other ways up. Go with it.', 'one last invitation'], test: ['One last invitation has come.', 'the end of its story'] };
  W.along = function (s, at){
    const D = Z.days, out = [], l = alive(s); if (!D.open(s)) return out;
    if (Tale && s.monkey && Tale.since(s, 'clue') && (s.monkey.phase !== 'clue' || s.monkey.clues > 0) && TALE[s.monkey.phase]){ const m = s.monkey, h = Tale.hero(s), n = Object.keys(TALE).indexOf(m.phase), some = m.phase === 'debt' ? clamp((m.paid || 0) / (m.owed || 300)) : 0; if (h) out.push({ k: 'tale', id: h.id, name: nameOf(h) + '\u2019s secret', text: TALE[m.phase][0], next: TALE[m.phase][1], part: clamp((n + 0.15 + some * 0.8) / 6), count: [n + 1, 6] }); }
    for (const m of s.days.list.filter(q => q.t === 'story').concat(s.days.later)){ const st = D.story(m.k), a = l.find(x => x.id === m.id); if (st && a && m.p > 0 && out.length < 3) out.push({ k: 'story', id: a.id, name: 'A story with ' + nameOf(a), text: m.on ? 'It goes on tomorrow.' : 'It goes on today.', next: m.p === st.parts.length - 1 ? 'the end of it' : 'the next part', part: m.p / st.parts.length, count: [m.p, st.parts.length] }); }
    const inv = Z.Inventor && Z.Inventor.along(s, at); if (inv) out.push({ k: 'inventor', name: inv.leg ? 'A leg for ' + ((l.find(a => a.id === s.inventor.fox) || {}).name || 'the fennec') : '{i}', text: inv.text, next: inv.here ? 'a visit, out in the yard' : 'his next visit', part: inv.part, count: inv.count });
    const up = Z.Wild && s.wild && s.wild.n > 0 && Z.Wild.now(s); if (up) out.push({ k: 'wild', name: 'The other side of the ledger', text: 'Na Tasadit has more to tell you, up on the mountain.', next: 'page ' + (s.wild.n + 1), part: s.wild.n / Z.Wild.CH.length, count: [s.wild.n, Z.Wild.CH.length] });
    const young = l.filter(a => a.stage < 2 && !(s.monkey && s.monkey.id === a.id && s.monkey.grew)).sort((a, b) => W.grown(b, at) - W.grown(a, at))[0]; if (young) out.push({ k: 'grow', id: young.id, name: nameOf(young) + ' is growing up', text: growing(young, at), next: young.stage ? 'a grown-up' : 'a teen', part: W.grown(young, at) });
    const fr = l.filter(a => a.name && a.near < 4).map(a => { const lo = a.near ? D.STEPS[a.near - 1] : 0; return { a, p: clamp((a.fond - lo) / (D.STEPS[a.near] - lo)) }; }).sort((x, y) => y.a.near + y.p - x.a.near - x.p)[0];
    if (fr) out.push({ k: 'friend', id: fr.a.id, name: nameOf(fr.a) + ' and you', text: fr.p >= 1 ? 'It has something special to tell you soon.' : 'Closer with everything you do together.', next: CLOSER[fr.a.near], part: clamp((fr.a.near + fr.p) / 4), count: [fr.a.near, 4] });
    if (!Z.ARCS[s.story.arc]){ const n = l.filter(a => a.near > 3).length; out.push({ k: 'best', name: 'Best friends', text: n + ' of ' + l.length + ' have given you a golden frame.', next: n < l.length ? 'a wall full of frames' : 'nothing at all. You did it', part: l.length ? n / l.length : 0 }); }
    return out.slice(0, 4);
  };

  // ---------- on the page ----------
  W.page = function (root){
    const doc = root.document, $ = q => doc.getElementById(q); let was = null, now = null, timer = 0;
    const show = (label, text, part, cls) => { const b = $('goal'); $('goalArc').textContent = label; $('goalText').textContent = text; b.setAttribute('aria-label', label + ': ' + (now && !cls ? now.text : text)); b.style.setProperty('--way', Math.round(part * 100) + '%'); b.classList.toggle('done', cls === 'done'); b.classList.toggle('next', cls === 'next'); };
    const plain = () => { if (now) show(now.count ? now.count[0] + ' of ' + now.count[1] : 'Chapter ' + now.n, now.brief, now.part); }; // a count stands in the small line, so that the goal keeps both of its own
    // A step that is done says so where the step stood, and then says what comes next. rest: what the bar says when all is done (zoo/days-ui.js)
    W.sync = function (s, at, hush, rest){
      const c = now = W.chapter(s, at), old = was; was = c ? { n: c.n, step: c.step, text: c.brief } : { n: 99, step: 0 }; if (hush){ root.clearTimeout(timer); timer = 0; return c ? plain() : rest && rest(); } // the first day has its own words (zoo/first.js)
      const on = old && (was.n > old.n || was.n === old.n && was.step > old.step);
      if (on && old.text){ root.clearTimeout(timer); show('Done', old.text, 1, 'done'); if (root.ZooMusic) root.ZooMusic.sfx('stars'); timer = root.setTimeout(() => { if (now) show('Next', now.brief, now.part, 'next'); timer = root.setTimeout(() => { timer = 0; now ? plain() : rest && rest(); }, 3200); }, 2600); return; }
      if (timer) return; if (c) plain(); else if (rest){ show('', '', 0); rest(); }
    };
    W.bar = part => { const d = doc.createElement('div'), i = doc.createElement('i'); d.className = 'way-bar'; i.style.width = Math.round(Math.max(0.03, part) * 100) + '%'; d.append(i); return d; };
  };
  return W;
});
