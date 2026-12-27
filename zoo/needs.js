// What an animal needs, as pictures that differ by shape and not only by colour: a bowl (hungry), a drop (needs a bath), a
// ball (wants company), a thundercloud (a sulking teen), a plus (needs medicine), a drooping flower (wilting), a heart, a Z.
// Every place that shows a need asks here, so there is one set of pictures:
//   ZooNeeds.icon(kind)                9 x 9 picture for the world. ZooArt.icon is this one, so older callers get it too
//   ZooNeeds.bubble(g, kind, x, y, t)  the speech bubble in the world: x its left edge, y its top (13 x 13 and a tail)
//   ZooNeeds.tag(kind, size)           an outlined picture for a panel, as an element with its words for screen readers
//   ZooNeeds.of(animal)                everything it needs now, the most urgent first
//   ZooNeeds.card / list / board       put the pictures on an animal's card, on rows of animals, on the rescue board
// kind: one of WORDS below, or a word for the same thing in ALSO ('food', 'bathe', 'health', ...).
(function (root){
  'use strict';
  const N = {}, Z = root.ZooSim, A = root.ZooArt;
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm());
  N.WORDS = { hungry: 'Hungry', dirty: 'Needs a bath', sad: 'Wants to play', sulky: 'Sulking', sick: 'Needs medicine', wilting: 'Needs care now', happy: 'Happy', zzz: 'Sleepy' };
  const ALSO = { food: 'hungry', feed: 'hungry', clean: 'dirty', bathe: 'dirty', joy: 'sad', play: 'sad', lonely: 'sad', health: 'sick', medicine: 'sick', love: 'happy', rest: 'zzz', sleep: 'zzz' };
  const kindOf = k => N.WORDS[k] ? k : ALSO[k] || 'happy';
  const INK = { o: '#f08c3a', y: '#ffd166', b: '#4b87c9', B: '#9cc6ef', w: '#37a3dc', W: '#d3f0ff', r: '#f0637f', R: '#ffffff', p: '#7d5bb0', q: '#b9a0e0', t: '#1f9d84', T: '#a5ead8', g: '#4c9a54', f: '#f27fa5', h: '#ff5d8f', H: '#ffffff', z: '#7a68dc' };
  const ART = {
    hungry: ['....y....', '..ooyoo..', '.oyooooo.', 'BBBBBBBBB', 'bBbbbbbbb', '.bbbbbbb.', '..bbbbb..', '...bbb...', '..bbbbb..'],
    dirty: ['....w....', '....ww...', '...www...', '..wwwww..', '..wwwwww.', '.wWwwwww.', '.wWwwwww.', '.wwWwwww.', '..wwwww..'],
    sad: ['..rrrrr..', '.rRrrrrr.', 'rRRrrrRRr', 'rRrrrRRRr', 'rrrrRRRrr', 'rrrRRRrrr', 'rRRRRrrrr', '.RRRrrrr.', '..rrrrr..'],
    sulky: ['..ppp....', '.pqqpppp.', 'pqppppppp', 'ppppppppp', '.ppppppp.', '....yy...', '...yy....', '..yyyy...', '...yy....'],
    sick: ['...ttt...', '...tTt...', '...tTt...', 'ttttttttt', 'tTTtttttt', 'ttttttttt', '...ttt...', '...ttt...', '...ttt...'],
    wilting: ['..ggg....', '.gg.gg...', '.g...gg..', '.g..ffff.', '.g.ffyyff', '.g.ffyyff', 'gg..ffff.', '.gg..f.f.', '.g.......'],
    happy: ['.........', '.hh...hh.', 'hHhh.hhhh', 'hHhhhhhhh', 'hhhhhhhhh', '.hhhhhhh.', '..hhhhh..', '...hhh...', '....h....'],
    zzz: ['zzzzz....', '...zz....', '..zz.....', '.zz......', 'zzzzz....', '.....zzzz', '.......z.', '......z..', '.....zzzz'],
  };
  const kept = new Map(), keep = (k, f) => { let c = kept.get(k); if (!c){ c = f(); kept.set(k, c); } return c; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const dots = (rows, f) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') f(x, y, ch); }));
  N.icon = kind => { kind = kindOf(kind); return keep(kind, () => { const c = canvas(9, 9), g = c.getContext('2d'); dots(ART[kind], (x, y, ch) => { g.fillStyle = INK[ch]; g.fillRect(x, y, 1, 1); }); return c; }); };
  // with a dark line round it, 11 x 11: the shape reads on any background
  const lined = kind => keep('+' + kind, () => { const c = canvas(11, 11), g = c.getContext('2d'); g.fillStyle = '#4a3540'; dots(ART[kind], (x, y) => { g.fillRect(x, y + 1, 3, 1); g.fillRect(x + 1, y, 1, 3); }); g.drawImage(N.icon(kind), 1, 1); return c; });

  // the world's round bubble with any 9 x 9 picture in it, every dot whole; x, y as for bubble
  N.cloud = function (g, img, x, y, now){ x = Math.round(x * 2) / 2; y = Math.round(y * 2) / 2; g.drawImage(root.ZooWorldArt.bubble(now), x - 4, y - 7); g.drawImage(img, x + 2.5, y - 1.5); };
  N.bubble = function (g, kind, x, y, t){
    kind = kindOf(kind); const still = calm(), now = kind === 'wilting';
    if (root.ZooWorldArt){ return N.cloud(g, N.icon(kind), x, y + (still ? 0 : Math.sin(t * 3) * 1.2 - (now ? Math.max(0, Math.sin(t * 5)) * 2 : 0)), now); } // world: a round bubble
    x = Math.round(x); y = Math.round(y + (still ? 0 : Math.sin(t * 3) * 1.2));
    const edge = now ? '#e0476f' : '#4a3540';
    if (now){ // the one that can't wait has a bubble with spikes
      const out = still || Math.sin(t * 5) > 0 ? 1 : 0; g.fillStyle = edge;
      for (const [dx, dy] of [[-2 - out, 3], [-2 - out, 8], [13 + out, 3], [13 + out, 8], [3, -2 - out], [8, -2 - out]]) g.fillRect(x + dx, y + dy, 2, 2);
    }
    g.fillStyle = edge; g.fillRect(x, y - 1, 13, 15); g.fillRect(x - 1, y, 15, 13);
    g.fillStyle = '#ffffff'; g.fillRect(x, y, 13, 13);
    g.fillStyle = edge; g.fillRect(x + 1, y + 13, 5, 2); g.fillRect(x + 1, y + 15, 3, 1); g.fillStyle = '#ffffff'; g.fillRect(x + 2, y + 13, 3, 1); g.fillRect(x + 2, y + 14, 1, 1);
    g.drawImage(N.icon(kind), x + 2, y + 2);
  };
  N.tag = function (kind, size = 22){
    kind = kindOf(kind); const c = canvas(11, 11); c.getContext('2d').drawImage(lined(kind), 0, 0);
    c.className = 'needic'; c.style.width = c.style.height = size + 'px'; c.dataset.kind = kind; c.setAttribute('role', 'img'); c.setAttribute('aria-label', N.WORDS[kind]); c.title = N.WORDS[kind];
    return c;
  };
  N.of = function (a){
    const m = Z.mood(a), out = m === 'ok' || m === 'happy' ? [] : [m];
    const also = (yes, k) => { if (yes && !out.includes(k)) out.push(k); };
    also(a.sick, 'sick'); also(a.food < 25, 'hungry'); also(a.clean < 25, 'dirty'); also(a.joy < 25, a.stage === 1 ? 'sulky' : 'sad');
    return out;
  };
  const row = (kinds, size) => { const s = document.createElement('span'); s.className = 'needs'; for (const k of kinds) s.appendChild(N.tag(k, size)); return s; };

  // ---------- on the panels: called once after a panel is written ----------
  const BARS = { food: 'hungry', joy: 'sad', clean: 'dirty', health: 'sick', rest: 'zzz' };
  const quiet = c => { c.setAttribute('aria-hidden', 'true'); c.removeAttribute('aria-label'); c.removeAttribute('role'); c.removeAttribute('title'); return c; }; // the words are right beside it
  N.card = function (p, a){
    const m = Z.mood(a), pill = p.querySelector('.who .mood');
    if (pill && m !== 'ok') pill.prepend(quiet(N.tag(m, 22)));
    p.querySelectorAll('.bar').forEach(b => { const s = b.firstElementChild, k = s && BARS[s.textContent.trim().toLowerCase()]; if (k){ s.classList.add('with'); s.prepend(quiet(N.tag(k, 22))); } });
    for (const id of ['feed', 'play', 'bathe', 'medicine']){ const b = p.querySelector('#' + id); if (b && b.classList.contains('need')){ const c = quiet(N.tag(id === 'medicine' && !a.sick && m === 'wilting' ? 'wilting' : id, 26)); c.classList.add('badge'); b.appendChild(c); } }
  };
  // rows or buttons that carry an animal's id in data-<key>: the needs go at the end of each
  N.list = function (p, animals, key = 'a', size = 26){
    p.querySelectorAll('[data-' + key + ']').forEach(b => { const a = animals.find(x => x.id === +b.dataset[key]), k = a ? N.of(a) : []; if (k.length) b.appendChild(row(k.slice(0, 3), size)); });
  };
  N.board = function (p, board){
    p.querySelectorAll('.card').forEach((c, i) => { const b = board[i], pill = c.querySelector('.mood.bad'); if (!b || !pill) return; const x = b.trouble; pill.prepend(quiet(N.tag(x.sick ? 'sick' : x.food != null ? 'hungry' : x.clean != null ? 'dirty' : 'sad', 22))); });
  };
  if (A) A.icon = N.icon;
  root.ZooNeeds = N;
})(typeof self !== 'undefined' ? self : this);
