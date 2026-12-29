// The page's side of chapters 7 to 12: the people standing in the yard, the search and the snowdrifts, the panels for
// check-ups, visitors and letters. game.js calls it in five places: attach, event, after, things, tap. window.ZooStory.
(function (root){
  'use strict';
  const Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic, Sc = root.ZooScenes, P = root.ZooPeople, F = root.ZooStoryScenes, T = A.T;
  const U = {}, $ = s => document.querySelector(s);
  let G = null, note = null, letterId = 0;

  // api from game.js: state(), keeper(), view(), act, toast, sheet, closePanel, scene, placeTune, pic, walkTo, go, deco, pet, PANELS
  U.attach = function (api){
    G = api;
    const story = G.PANELS.story, book = G.PANELS.book, menu = G.PANELS.menu;
    G.PANELS.story = function (...a){ story(...a); storyBox(); };
    G.PANELS.book = function (...a){ book(...a); bookLetters(); };
    G.PANELS.menu = function (...a){ menu(...a); const n = unread(), row = $('#panel .chips'); if (row && G.state().letters.length) row.append(button('\u2709 Letters' + (n ? ' (' + n + ' new)' : ''), () => G.PANELS.mail(), n ? 'primary' : '')); };
    G.PANELS.mail = mail; G.PANELS.oneletter = oneLetter;
  };
  const step = () => { const s = G.state(), arc = s && Z.ARCS[s.story.arc], st = arc && arc.film && arc.steps[s.story.step]; return st ? { arc, st, k: st.do || st.has } : null; };
  const unread = () => G.state().letters.filter(l => !l.read).length;

  // ---------- cutscenes ----------
  U.event = function (e){
    if (!G) return null;
    if (e.k === 'letter'){ G.toast('A letter from ' + (e.who ? e.name : e.name + '\u2019s family') + '! Wren is waiting by the gate.'); return null; }
    if (e.k !== 'story') return null;
    note = null;
    return films(e.scene, e);
  };
  function films(id, e){
    const shots = F.make(id, { keeper: G.keeper(), state: G.state(), event: e });
    if (shots && !shots[0].music) shots[0].music = 'ch' + (Z.ARCS.findIndex(a => a.id === id.split('-')[0]) + 1);
    return shots;
  }

  // after a chapter's opening film: open the story panel, so the first thing to do is right there
  U.after = function (list){ if (G && list.some(e => e.k === 'story' && /-start$/.test(e.scene)) && !Sc.active() && $('#sheet').hidden) G.PANELS.story(); };

  // ---------- in the yard ----------
  const at = q => [(q.x + 0.5) * T, (q.y + 0.75) * T];
  function people(){
    const now = step(), out = [];
    if (now) out.push({ who: now.arc.who, x: 9.6 * T, y: 11.6 * T, call: true, open: () => G.PANELS.story() });
    if (unread() && !(now && now.arc.who === 'post')) out.push({ who: 'post', x: 16.6 * T, y: 17.7 * T, call: true, open: () => G.PANELS.mail() });
    return out;
  }
  const hunting = () => { const n = step(); return n && (n.k === 'clue' || n.k === 'found'); };
  const drifts = () => { const n = step(); return n && n.k === 'dig' ? Z.DRIFTS.filter(d => !(G.state().story.dug || []).includes(d.id)) : []; };
  U.things = function (list, g, view, t){
    if (!G || !G.state() || view !== 'yard') return;
    for (const p of people()) list.push({ y: p.y, f(){
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(p.x, p.y, 6, 2.5, 0, 0, 7); g.fill();
      const im = P.pixel(p.who, 0), b = Math.sin(t * 2.2) > 0.6 ? 1 : 0; g.drawImage(im, 0, 0, 16, 18, Math.round(p.x - 8), Math.round(p.y - 23) + b, 16, 18); g.drawImage(im, 0, 18, 16, 6, Math.round(p.x - 8), Math.round(p.y - 5), 16, 6);
      if (p.call){ const y = Math.round(p.y - 37 + Math.sin(t * 3) * 1.4), x = Math.round(p.x); g.fillStyle = '#4a3540'; g.fillRect(x - 5, y - 1, 10, 12); g.fillRect(x - 6, y, 12, 10); g.fillStyle = '#fffaf0'; g.fillRect(x - 5, y, 10, 10); g.fillStyle = '#ff5d8f'; g.fillRect(x - 1, y + 2, 2, 4); g.fillRect(x - 1, y + 7, 2, 2); }
    } });
    if (hunting()) for (const s of Z.SPOTS){ const [x, y] = at(s); list.push({ y: 1e6, f(){ // a small twinkle where you could look
      const k = (Math.sin(t * 2.4 + s.x) + 1) / 2, r = 2 + Math.round(k * 2); g.globalAlpha = 0.55 + k * 0.45; g.fillStyle = '#4a3540'; g.fillRect(x - r - 1, y - 9, r * 2 + 3, 3); g.fillRect(x - 1, y - 9 - r, 3, r * 2 + 3); g.fillStyle = '#fff3b0'; g.fillRect(x - r, y - 8, r * 2 + 1, 1); g.fillRect(x, y - 8 - r, 1, r * 2 + 1); g.globalAlpha = 1; } }); }
    for (const d of drifts()){ const [x, y] = at(d); list.push({ y: y + 4, f(){
      const o = (c, dx, dy, rx, ry) => { g.fillStyle = c; for (let j = -ry; j <= ry; j++){ const w = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.4)) ** 2)); g.fillRect(Math.round(x + dx - w), Math.round(y + dy + j), w * 2, 1); } };
      o('rgba(40,60,100,0.2)', 1, 4, 19, 5); o('#b9cbe2', 0, -1, 18, 8); o('#e3ecf7', -1, -3, 17, 7); o('#ffffff', -4, -6, 11, 5); o('#ffffff', 9, -4, 7, 4); if (Math.sin(t * 3 + d.x) > 0.7){ g.fillStyle = '#8fd3f4'; g.fillRect(Math.round(x + 3), Math.round(y - 7), 1, 3); g.fillRect(Math.round(x + 2), Math.round(y - 6), 3, 1); } } }); }
  };
  U.tap = function (wx, wy, view){
    if (!G || !G.state() || view !== 'yard') return false;
    const near = (x, y, r) => Math.hypot(wx - x, wy - y) < r;
    const p = people().find(q => near(q.x, q.y - 12, 15)); if (p){ M.sfx('tap'); G.walkTo(p.x + 14, p.y, p.open); return true; }
    if (hunting()){ const s = Z.SPOTS.find(q => near(at(q)[0], at(q)[1] - 6, 15)); if (s){ search(s); return true; } }
    const d = drifts().find(q => near(at(q)[0], at(q)[1] - 4, 20)); if (d){ dig(d); return true; }
    return false;
  };
  const walkThen = (q, f) => { G.closePanel(); if (G.view() !== 'yard') G.go('yard'); G.walkTo(...at(q), f); };
  function search(s){ M.sfx('tap'); walkThen(s, async () => { if (!hunting()) return; const r = await G.act({ type: 'story', do: 'search', spot: s.id }, true); if (r && r.note){ M.sfx(r.hit ? 'love' : 'meh'); G.toast(r.note); if (r.hit && hunting()) setTimeout(() => { if (hunting() && !Sc.active()) G.PANELS.story(); }, 2600); } }); }
  function dig(d){ M.sfx('tap'); walkThen(d, async () => { const r = await G.act({ type: 'story', do: 'dig', spot: d.id }, true); if (r){ M.sfx('place'); if (r.note && !Sc.active()) G.toast(r.note); } }); }

  // ---------- small pieces of panels ----------
  function bust(who, expr, size = 92){
    const c = document.createElement('canvas'), k = Math.min(3, root.devicePixelRatio || 1); c.width = c.height = size * k; c.className = 'bust'; c.style.width = c.style.height = size + 'px';
    const g = c.getContext('2d'); g.scale(size * k / 270, size * k / 270); g.fillStyle = { vet: '#dff0e6', post: '#e2ecf8', kid: '#fff0cc' }[who] || '#fbe3ea'; g.fillRect(0, 0, 270, 270); P.portrait(g, who, 135, 160, 0.92, expr || 'smile', 1); return c;
  }
  // somebody saying something: a picture and a speech bubble
  function speech(who, name, text, expr){ const d = document.createElement('div'); d.className = 'speech'; d.appendChild(bust(who, expr)); const b = document.createElement('div'); b.className = 'bubble'; const n = document.createElement('b'), p = document.createElement('p'); n.textContent = name; p.textContent = text; b.append(n, p); d.appendChild(b); if (root.ZooChat) root.requestAnimationFrame(() => root.ZooChat.say(p, text, who)); return d; }
  function button(text, f, cls = 'primary'){ const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.textContent = text; b.addEventListener('click', f); return b; }
  function petRow(a, sub, f){ const b = document.createElement('button'); b.type = 'button'; b.className = 'row'; const t = document.createElement('span'); t.className = 't'; const n = document.createElement('b'), s = document.createElement('span'); n.textContent = a.name || Z.kindName(a); s.textContent = sub; t.append(n, s); b.append(G.pic(a.genes, a.stage, 52), t); b.addEventListener('click', f); return b; }
  const list = (...rows) => { const d = document.createElement('div'); d.className = 'list storylist'; d.append(...rows); return d; };
  const chips = (...bs) => { const d = document.createElement('div'); d.className = 'chips'; d.append(...bs); return d; };
  const para = (text, cls) => { const p = document.createElement('p'); p.textContent = text; if (cls) p.className = cls; return p; };
  const openNow = () => !$('#sheet').hidden && !Sc.active();
  async function doIt(a, who, expr){ const r = await G.act(Object.assign({ type: 'story' }, a), true); if (!r) return; M.sfx(r.hit === false ? 'tap' : 'love'); note = r.note ? { who: who[0], name: who[1], text: r.note, expr } : null; if (openNow()) G.PANELS.story(); else if (r.note && !Sc.active()) G.toast(r.note); return r; }

  // what to do right now, inside the story panel, under the list of steps
  function storyBox(){
    const s = G.state(), now = step(), panel = $('#panel'), steps = panel.querySelector('.steps'), box = document.createElement('div'); box.className = 'storybox';
    if (now){
      const N = Z.PEOPLE[now.arc.who], here = s.animals.filter(a => a.alive), day = Z.dayOf(s.last), byId = id => here.find(a => a.id === id), who = now.arc.who;
      if (note) box.append(speech(note.who, note.name, note.text, note.expr));
      const card = a => petRow(a, Z.kindName(a) + ' \u00B7 tap to look after', () => G.pet(a.id));
      switch (now.k){
        case 'checkup': {
          if (!note) box.append(speech('vet', N.name, 'Who is first? No pushing. Yes, I am talking to you.', 'talk'));
          const left = here.filter(a => a.seen !== day); box.append(left.length ? list(...left.map(a => petRow(a, Z.kindName(a), () => doIt({ do: 'checkup', id: a.id }, ['vet', N.name], 'reading')))) : para('Everybody here has been seen today. Dr. Moss will be back tomorrow, or welcome somebody new from the rescue board.', 'muted')); break; }
        case 'patientwell': { const a = byId(s.story.patient); box.append(speech('vet', N.name, 'Just a sniffle. One spoonful, and a kind word. Both are important.', 'smile')); if (a) box.append(list(card(a))); break; }
        case 'clue': case 'found': {
          const h = Z.huntView(s); box.append(speech('kid', h.last ? 'Olive, whispering' : 'Olive\u2019s notebook, clue ' + (h.found + 1), h.clue, h.last ? 'wow' : 'talk'), para('Walk there in the yard, or pick a place:', 'muted'), chips(...Z.SPOTS.map(q => button(q.name.replace(/^the /, '').replace(/^./, c => c.toUpperCase()), () => search(q), '')))); break; }
        case 'lostnamed': case 'lostfed': { const a = byId(s.story.lost); if (a) box.append(list(card(a))); break; }
        case 'boomnamed': box.append(list(...here.filter(a => a.boom && !a.name).map(card))); break;
        case 'tuck': box.append(speech('post', N.name, 'Careful... careful... There. Did that one just wink at me?', 'wow'), chips(button('Tuck them in', () => doIt({ do: 'tuck' }, ['post', N.name])))); break;
        case 'hatch': box.append(para(s.eggs.length ? 'The next one hatches in about ' + wait(s) + '.' : 'Any moment now...', 'muted')); break;
        case 'dig': box.append(chips(...drifts().map(d => button('Dig out ' + d.name, () => dig(d))))); break;
        case 'letter': case 'reply': box.append(chips(button(now.k === 'reply' ? 'Choose a letter to answer' : 'Open the sack', () => G.PANELS.mail()))); break;
        case 'open': box.append(speech('kid', N.name, 'Everyone in position? Ears washed? Couscous hidden from the bear? Okay. It costs nothing to come in, so stand well back. Now!', 'proud'), chips(button('Open the gate', () => doIt({ do: 'open' }, ['kid', N.name])))); break;
        case 'tour': { const v = Z.tourView(s); if (v) box.append(speech(v.id, v.name, v.wish, 'talk'), para('Visitor ' + ((s.story.tour || 0) + 1) + ' of 5. Who should they meet?', 'muted'), list(...here.map(a => petRow(a, Z.kindName(a) + ' \u00B7 ' + Z.STAGES[a.stage], () => { doIt({ do: 'tour', id: a.id }, [v.id, v.name], 'proud'); })))); break; }
        case 'photo': box.append(speech('kid', N.name, 'Tall ones at the back! Doctor, you are blocking a penguin!', 'talk'), chips(button('Take the photo', () => doIt({ do: 'photo' }, ['kid', N.name])))); break;
        default: if (['decor', 'cozy', 'placed'].includes(now.st.has)) box.append(chips(button('Go and decorate', () => { G.closePanel(); G.deco(); }), button('Go to the exchange', () => G.PANELS.shop(), ''))); else box.append(chips(button('See your animals', () => G.PANELS.animals(), '')));
      }
    } else note = null;
    if (steps) steps.insertAdjacentElement(now ? 'afterend' : 'beforebegin', box); else panel.append(box);
    // films already seen can be watched again
    const seen = s.story.films || [];
    if (seen.length){ const h = document.createElement('details'), t = document.createElement('summary'); h.className = 'quiet'; t.textContent = 'Watch a story again'; h.append(t); panel.append(h); h.append(chips(...seen.map(e => button(filmName(e.scene), async () => { const shots = films(e.scene, e); if (shots){ await G.scene(shots); G.placeTune(); } }, 'sm')))); }
  }
  const filmName = id => { const [a, b] = id.split('-'), arc = Z.ARCS.find(x => x.id === a); return arc.name + ({ start: '', end: ': the end', found: ': found!', dug: ': the van', open: ': the gate' }[b] || ''); };
  function wait(s){ const m = Math.max(1, Math.ceil((Math.min(...s.eggs.map(e => e.hatch)) - s.last) / 6e4)); return m < 60 ? m + (m === 1 ? ' minute' : ' minutes') : Math.round(m / 60) + (m < 90 ? ' hour' : ' hours'); }

  // ---------- letters ----------
  function head(title, sub){ G.sheet('<div class="head"><h2></h2><button class="x" data-close aria-label="Close">&times;</button></div><p class="muted"></p>', title); $('#panel h2').textContent = sub.title; $('#panel .muted').textContent = sub.text; return $('#panel'); }
  function thumbs(ls){ const d = document.createElement('div'); d.className = 'letters'; for (const l of ls){ const x = Z.letterText(l), b = document.createElement('button'); b.type = 'button'; b.className = 'letter' + (l.read ? '' : ' new'); if (l.read) b.append(copy(root.ZooLetters.picture(l))); else { const e = document.createElement('span'); e.className = 'sealed'; e.textContent = '\u2665'; b.append(e); } const n = document.createElement('b'), f = document.createElement('span'); n.textContent = l.who ? 'From ' + l.name : l.name; f.textContent = !l.read ? 'Tap to open' : l.who ? 'A friend of the zoo' : x.from; b.append(n, f); b.addEventListener('click', () => openLetter(l.id)); d.append(b); } return d; }
  const copy = src => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; };
  function mail(){
    const ls = G.state().letters.slice().sort((x, y) => x.read - y.read || y.id - x.id);
    const p = head('mail', { title: 'Letters', text: ls.length ? 'From the families, with drawings. New ones arrive as time goes by.' : 'No letters yet. They start to arrive in chapter eleven.' });
    p.append(thumbs(ls));
  }
  async function openLetter(id){ letterId = id; const l = G.state().letters.find(x => x.id === id); if (!l) return; if (!l.read){ if (!await G.act({ type: 'story', do: 'letter', id }, true)) return; M.sfx('sparkle'); } if (!Sc.active()) oneLetter(); }
  function oneLetter(){
    const l = G.state().letters.find(x => x.id === letterId); if (!l) return G.PANELS.mail();
    const x = Z.letterText(l), p = head('oneletter', { title: l.who ? 'From ' + l.name : 'About ' + l.name, text: l.kind || 'A friend of the zoo' }), sheet = document.createElement('div'); sheet.className = 'paper';
    const c = copy(root.ZooLetters.picture(l)); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'A crayon drawing of ' + (l.who ? 'the zoo' : l.name + ' at home'));
    sheet.append(c, para('Dear ' + G.keeper() + ','), para(x.body), para('Love, ' + x.from, 'sign')); p.append(sheet);
    if (l.reply >= 0) p.append(para('You wrote back: \u201C' + Z.REPLIES[l.reply] + '\u201D', 'reply'));
    else { const h = document.createElement('h3'); h.textContent = 'Write back'; const d = document.createElement('div'); d.className = 'list'; Z.REPLIES.forEach((r, i) => { const b = button(r, async () => { if (await G.act({ type: 'story', do: 'reply', id: l.id, reply: i }, true)){ M.sfx('love'); if (!Sc.active()) oneLetter(); } }, 'replybtn'); d.append(b); }); p.append(h, d); }
    p.append(chips(button('All letters', () => G.PANELS.mail(), '')));
  }
  function bookLetters(){ const ls = G.state().letters; if (!ls.length) return; const h = document.createElement('h3'); h.textContent = 'Letters home'; const first = $('#panel h3'); const t = thumbs(ls.slice().sort((x, y) => x.read - y.read || y.id - x.id)); if (first) first.before(h, t); else $('#panel').append(h, t); }

  root.ZooStory = U;
})(typeof self !== 'undefined' ? self : this);
