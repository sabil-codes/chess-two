// The inventor: somebody who mends things comes in and out of the zoo's story, from soon after the first day until long after the last chapter, and
// in a story of its own he builds a leg for a fennec who was born with three, because the keeper asks him to. Rules only, pure like zoo/sim.js,
// which loads this file; the words are in inventor-words.js, the page's side in inventor-ui.js, the pictures in inventor-art.js and -films.js.
// His shown name is private: nothing here knows it (server/zoo.js reads it from the machine the site runs on). In the code he is the inventor.
// One visit at a time, in the order of W.VISITS, each some days after the one before. It waits in the yard for as long as she likes: nothing opens by
// itself, nothing is lost by not coming. When all are over he drops by every few days, for good (W.SMALL). When the fennec has outgrown its leg, a longer
// one comes first. The leg is something to try and not a repair: it comes off and goes on again whenever she likes, and the fennec is well either way.
// He would like to court the keeper, and says so once. How he comes by is her choice (m.tone: warm, friends, later), made in her own words and changed
// only by her (`tone`). No answer gives more than another: HEARTS and the present are the visit's own.
// In a saved zoo: inventor = {n: how many visits are over, at: when the last one was, wait: days more, tone, asked, fox: the fennec's id, paint, trick, size: the stage
// the leg was made for (-1: none yet), on, letters: [{id, at}], small: which of those have been since the last time round, drops, open: what is being talked about now, fits}.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./inventor-words.js'));
  else root.ZooInventor = factory(root.ZooInventorWords);
})(typeof self !== 'undefined' ? self : this, function (W){
  'use strict';
  const I = { W }, HEARTS = I.HEARTS = 8, DAY = 864e5, SMALL_WAIT = 3, TONES = Object.keys(W.TONES), LEG = ['ask', 'tries', 'twiza', 'steps', 'run'];
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), obj = o => !!o && typeof o === 'object' && !Array.isArray(o), num = (v, d) => Number.isFinite(v) ? v : d;
  const blank = () => ({ n: 0, at: 0, wait: 0, tone: null, asked: false, fox: 0, paint: '', trick: '', size: -1, on: true, letters: [], small: [], drops: 0, open: null, fits: 0 });
  let days = at => Math.floor(at / DAY); I.clock = f => { days = f; }; // sim.js gives the zoo's own day
  const fox = I.fox = s => s.inventor && s.animals.find(a => a.id === s.inventor.fox && a.alive) || null, wears = I.wears = s => { const m = s.inventor; return !!(m && m.size >= 0 && m.on && fox(s)); };
  const dress = s => { const a = fox(s), m = s.inventor; if (a) a.genes.leg = m.size >= 0 && m.on ? m.paint || 'brass' : 'three'; };
  I.upgrade = function (s){
    const m = s.inventor = Object.assign(blank(), obj(s.inventor) ? s.inventor : {}), d = blank(); for (const k of ['n', 'at', 'wait', 'fox', 'size', 'drops', 'fits']) m[k] = num(m[k], d[k]); m.n = Math.max(0, Math.min(W.VISITS.length, Math.floor(m.n)));
    for (const k of ['letters', 'small']) if (!Array.isArray(m[k])) m[k] = []; if (!TONES.includes(m.tone)) m.tone = null; if (m.paint && !own(W.PAINTS, m.paint)) m.paint = 'brass'; if (m.trick && !own(W.TRICKS, m.trick)) m.trick = 'lamp'; if (m.open && !obj(m.open)) m.open = null; dress(s); return s;
  };
  I.skip = (s, dt) => { if (s.inventor && s.inventor.at) s.inventor.at -= dt; };
  // does the story go on without this one? The leg needs somebody to wear it
  const skips = (s, v) => LEG.includes(v.id) && !fox(s);
  function upcoming(s){ let k = s.inventor.n; while (k < W.VISITS.length && skips(s, W.VISITS[k])) k++; return k; }
  const ready = s => !(s.first && s.first.on) && s.story.done.length > 0;
  const small = s => { const m = s.inventor, l = W.SMALL.filter(v => !m.small.includes(v.id)); return l[(m.drops * 7 + 3) % l.length]; };
  const byId = id => id === 'refit' ? W.REFIT : W.VISITS.find(v => v.id === id) || W.SMALL.find(v => v.id === id) || null;
  // who is in the yard now, or null: the visit itself
  I.now = function (s, at){
    const m = s.inventor; if (!m || !ready(s)) return null; const a = fox(s); if (m.open && byId(m.open.id)) return byId(m.open.id);
    if (a && m.size >= 0 && a.stage > m.size) return W.REFIT;
    const k = upcoming(s), v = W.VISITS[k], since = days(at) - days(m.at); if (v) return k === 0 || since >= v.wait + m.wait ? v : null; return since >= SMALL_WAIT + m.wait ? small(s) : null;
  };
  // what stands there: him, fox, plane, chick
  I.who = v => v.who || 'him';
  // where it is going, for zoo/way.js: {name, text, next, part, count}
  I.along = function (s, at){
    const m = s.inventor; if (!m || !ready(s)) return null; const v = I.now(s, at), k = upcoming(s), next = v || W.VISITS[k]; if (!next) return null; const id = W.NEXT[next.id] ? next.id : 'small';
    return { text: W.NEXT[id], here: !!v, part: Math.min(1, k / W.VISITS.length), count: [k, W.VISITS.length], leg: LEG.includes(next.id) };
  };
  const foxName = s => { const a = fox(s); return a && a.name || 'the fennec'; };
  I.fill = (text, map) => text.replace(/\{(\w)\}/g, (all, k, at) => { const v = map[k]; return v == null ? all : /(^|[.!?]\s+|\u201C)$/.test(text.slice(0, at)) ? v.charAt(0).toUpperCase() + v.slice(1) : v; });
  const filled = (s, lines, x) => lines.map(([who, text, mood]) => { const l = [who, I.fill(text, { f: foxName(s), k: s.keeper || 'the keeper', a: x ? x.name || 'somebody' : 'somebody' })]; if (mood) l.push(mood); return l; });
  // somebody with an opinion about him: another one each time
  function witness(s, k){ const f = fox(s), l = s.animals.filter(a => a.alive && a !== f && own(W.OPINIONS, a.nature)); if (!l.length) return null; const n = s.inventor.n + s.inventor.drops, a = l[(n * 5 + k) % l.length], o = W.OPINIONS[a.nature]; return { a, line: ['a', o[n % o.length]] }; }
  const brave = s => { const l = s.animals.filter(a => a.alive && own(W.HAT, a.nature)), n = s.inventor.drops + s.inventor.n; return [0, 1, 2].map(i => l[(n + i * Math.max(1, Math.floor(l.length / 3))) % Math.max(1, l.length)]).filter((a, i, q) => a && q.indexOf(a) === i); };
  // the visit as the page shows it: {id, who, face, a, say: [[who, text, mood]], ask: [her words], letter: {title, text}}
  I.view = function (s, v){
    const m = s.inventor, st = m.open && m.open.st || 0, out = { id: v.id, who: I.who(v), face: v.face || 'smile', a: 0, say: [], ask: [] }; if (v.letter){ out.letter = { title: v.title, text: filled(s, v.text.map(t => ['n', t])).map(l => l[1]) }; return out; }
    if (v.pick){ const L = st ? W.TRICKS : W.PAINTS; out.say = filled(s, st ? W.TRICK_ASK : v.say); out.ask = Object.keys(L).map(k => L[k][0]); out.pick = st ? 'trick' : 'paint'; return out; }
    const end = v.end && (v.end[m.tone] || v.end.any) || []; out.say = filled(s, (v.say || []).concat(end)); out.ask = v.test ? brave(s).map(a => a.name || 'The ' + (a.genes.sp === 'hybrid' ? 'little one' : a.genes.sp)).concat('You wear it, {i}') : (v.ask || []).map(q => filled(s, [['n', q[0]]])[0][1]); return out;
  };
  function give(s, g){ if (!g) return null; const [kind, id] = g; s[kind].owned[id] = (s[kind].owned[id] || 0) + 1; return { kind, id }; }

  // what the page asks for. k: {fail, okay, count, event, hash, make}
  I.act = function (s, a, at, k){
    const m = s.inventor, v = I.now(s, at), film = scene => k.event(s, { k: 'inventor', scene });
    const over = () => { if (v !== W.REFIT){ const n = W.VISITS.indexOf(v); if (n >= 0) m.n = n + 1; else { m.drops++; m.small.push(v.id); if (m.small.length >= W.SMALL.length) m.small = m.small.slice(-3); } m.at = at; m.wait = 0; } m.open = null; s.hearts += HEARTS; k.count(s, 'inventor'); return HEARTS; };
    switch (a.do){
      case 'open': { // she went up to whoever it is
        if (!v) return k.fail('Nobody is there just now.'); const again = m.open && m.open.id === v.id; if (!again) m.open = { id: v.id, st: 0 };
        if (v.film && !again) film(v.film);
        if (v.join){ let x = fox(s); if (!x){ x = k.make(s, 'fennec', at); x.genes.leg = 'three'; m.fox = x.id; } dress(s); return k.okay({ said: 'love', join: x.id, hearts: over() }); }
        if (v.fit || v === W.REFIT){ const x = fox(s); if (x){ m.size = x.stage; m.on = true; m.fits++; dress(s); } }
        const view = I.view(s, v); if (v.letter){ if (!m.letters.some(l => l.id === v.id)) m.letters.push({ id: v.id, at }); return k.okay({ view, hearts: over() }); } return k.okay({ view });
      }
      case 'answer': {
        if (!v || !m.open || m.open.id !== v.id) return k.fail('Nobody is there just now.'); const view = I.view(s, v); if (!Number.isInteger(a.c) || a.c < 0 || a.c >= view.ask.length) return k.fail('That did not make sense.');
        if (v.pick){ const L = m.open.st ? W.TRICKS : W.PAINTS, id = Object.keys(L)[a.c], reply = filled(s, L[id][1]); if (!m.open.st){ m.paint = id; m.open.st = 1; return k.okay({ reply, next: I.view(s, v) }); } m.trick = id; return k.okay({ reply, hearts: over() }); }
        if (v.test){ const l = brave(s), x = l[a.c]; const reply = x ? [['a', W.HAT[x.nature][0]], ['n', W.HAT[x.nature][1]], ...W.HAT_END] : [['n', 'It stays on. It opens. He walks into the gate, which was also open.'], ['i', 'Success!', 'beam']]; return k.okay({ reply: filled(s, reply), a: x ? x.id : 0, hearts: over() }); }
        const [, lines, more] = v.ask[a.c], reply = filled(s, lines); if (more && more.wait){ m.open = null; m.at = at; m.wait = more.wait - v.wait; return k.okay({ reply }); }
        if (more && more.tone){ m.tone = more.tone; m.asked = true; } const w = v.op ? witness(s, 1) : null, got = give(s, v.give); const film2 = v.film2, hearts = over(); return k.okay({ reply, film: film2 || null, after: w ? filled(s, [w.line], w.a) : [], a: w ? w.a.id : 0, got, hearts });
      }
      case 'tone': if (!m.asked) return k.fail('He has not asked anything yet.'); if (!TONES.includes(a.tone)) return k.fail('That did not make sense.'); m.tone = a.tone; return k.okay();
      case 'leg': { if (!fox(s) || m.size < 0) return k.fail('There is no such leg yet.'); if (typeof a.on === 'boolean') m.on = a.on; else if (own(W.PAINTS, a.paint)){ m.paint = a.paint; m.on = true; } else if (own(W.TRICKS, a.trick)) m.trick = a.trick; else return k.fail('That did not make sense.'); dress(s); return k.okay(); }
    }
    return k.fail('That did not make sense.');
  };
  return I;
});
