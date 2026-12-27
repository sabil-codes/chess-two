// Puzzles: the "Puzzles" tab in the Games menu, and the full-screen stage that every puzzle is played on. The word games
// themselves are in words-play.js; the server (server/zoo-words.js) makes every puzzle, checks every answer and pays.
//   ZooPuzzles.add({id, name, blurb, icon, open, note})   a game puts itself on the shelf. icon: a function that returns an element, or an SVG as text; about 84 x 72
//        (pixel pictures, please: ZooPuzzleArt in words-art.js has the tools); open(): called on a tap; note(): a few words under the name, or '' (looked up each time it is shown)
//   ZooPuzzles.stage({id, title, sub, tint, tune, how, hint, back})   opens the stage and returns it:
//        .body (an empty box to fill)  .foot (under it: keys and buttons)  .say(text, face)  .title(title, sub)  .shake(el)
//        .card({title, text, html, pay, face, buttons: [[label, f, primary]]})   a card over the game; .uncard()
//        .key = f(key)  letters 'a' to 'z', 'Enter', 'Backspace', 'ArrowLeft' ...   .left = f()  called once when it closes
//      tint: a hue; how: HTML for "How to play"; hint: f() for the lamp button, or nothing; back: where the X goes (the shelf)
//   ZooPuzzles.keys(stage, {enter, onkey})   letter keys to tap; returns {mark(letter, cls), el}
//   ZooPuzzles.ask(action)   asks the server when the line is free; null when it did not work (the reason is on screen)
//   ZooPuzzles.lobby(...)    see words-play.js
// Hearts for any puzzle: Z.puzPay in zoo/sim.js, called by the server's rules only.
(function (root){
  'use strict';
  const P = {}, games = [], Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const calm = () => !!(root.ZooSettings && root.ZooSettings.calm());
  let H = null, now = null, tab = 'puzzles', friend = 0;
  P.esc = esc; P.wait = wait; P.calm = calm; P.games = games;
  P.init = hooks => { H = hooks; };
  P.state = () => H.state();
  P.active = () => !!now;
  P.now = () => H.now();
  P.left = () => Z.puzLeft(H.state(), H.now());
  P.now = () => H.now(); // the server's clock
  P.add = def => { const i = games.findIndex(g => g.id === def.id); if (i < 0) games.push(def); else games[i] = def; };
  // the page sends one thing at a time, so wait for the line to be free; calls are kept in the order they were made
  let line = Promise.resolve();
  P.ask = a => { const go = async () => { for (let i = 0; i < 60 && H.busy(); i++) await wait(80); return H.act(a, true); }; const r = line.then(go, go); line = r.catch(() => {}); return r; };

  // ---------- the shelf ----------
  function art(icon){ const s = document.createElement('span'); s.className = 'pz-art'; s.setAttribute('aria-hidden', 'true'); const x = typeof icon === 'function' ? icon() : icon; if (typeof x === 'string') s.innerHTML = x; else if (x) s.appendChild(x); return s; }
  P.shelf = function (box){
    const left = P.left();
    box.innerHTML = `<p class="muted" id="puzLeft">${left > 0 ? `Up to ${left} more hearts from puzzles today.` : 'All of today\u2019s puzzle hearts are yours. The puzzles never run out.'}</p><div class="pz-shelf"></div>`;
    const shelf = box.querySelector('.pz-shelf');
    for (const d of games){
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pz-card'; b.dataset.puz = d.id; let note = ''; try { note = d.note ? d.note() : ''; } catch (e) { console.warn(e); }
      b.appendChild(art(d.icon)); b.insertAdjacentHTML('beforeend', `<b>${esc(d.name)}</b><span class="bl">${esc(d.blurb || '')}</span>${note ? `<span class="nt">${esc(note)}</span>` : ''}`);
      b.onclick = () => { M.unlock(); M.sfx('open'); d.open(); }; shelf.appendChild(b);
    }
  };
  // two tabs in the Games menu. An animal's own Games button, and a new player being shown round, begin with the animals
  P.tabs = function (panel, petId){
    if (!games.length || !H) return; const head = panel.querySelector('.head'), mine = document.createElement('div'), theirs = document.createElement('div'), bar = document.createElement('div');
    while (head.nextSibling) theirs.appendChild(head.nextSibling);
    bar.className = 'tabs pz-tabs'; bar.setAttribute('role', 'group'); bar.innerHTML = '<button type="button" data-tab="puzzles">Puzzles</button><button type="button" data-tab="animals">With the animals</button>';
    panel.append(bar, mine, theirs); P.shelf(mine);
    const show = t => { mine.hidden = t !== 'puzzles'; theirs.hidden = t !== 'animals'; bar.querySelectorAll('button').forEach(b => { const on = b.dataset.tab === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); panel.scrollTop = 0; };
    bar.querySelectorAll('button').forEach(b => b.onclick = () => { tab = b.dataset.tab; M.sfx('tap'); show(tab); });
    show(petId || (root.ZooFirst && root.ZooFirst.on && root.ZooFirst.on()) ? 'animals' : tab);
  };

  // ---------- somebody to cheer ----------
  // one of the player's own animals sits beside the words and says what there is to say
  const pets = () => H.state().animals.filter(a => a.alive);
  function pal(){ const l = pets(); return l.find(a => a.id === friend) || (l.length ? (friend = l[Math.floor(Math.random() * l.length)].id, l.find(a => a.id === friend)) : null); }
  // the picture is made for the real dots of the screen, larger text included, and never stretched
  const big = () => { try { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--big')) || 1; } catch (e) { return 1; } };
  P.face = function (a, size, mood){
    const real = (root.devicePixelRatio || 1) * big(), c = document.createElement('canvas'), g = c.getContext('2d'); c.className = 'px'; let s = null;
    if (root.ZooHD && root.ZooHD.canvas) try { s = root.ZooHD.canvas(a.genes, a.stage, size, { px: Math.round(size * real), mood: mood || 'happy', pose: 'front', frame: 0 }); } catch (e) { console.warn(e); }
    if (s){ c.width = s.width; c.height = s.height; g.drawImage(s, 0, 0); }
    else { const k = Math.max(1, Math.round(size * real / 32)); c.width = c.height = 32 * k; g.imageSmoothingEnabled = false; g.drawImage(A.animal(a.genes, a.stage, mood === 'love' || mood === 'excited' ? 2 : 0, false), 0, 0, 32 * k, 32 * k); }
    c.style.width = c.width / real + 'px'; c.style.height = c.height / real + 'px'; return c;
  };

  // ---------- the stage ----------
  const LAMP = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 2.5a6.5 6.5 0 0 0-3.9 11.7c.8.6 1.2 1.3 1.3 2.3h5.2c.1-1 .5-1.7 1.3-2.300A6.5 6.5 0 0 0 12 2.500z" fill="#ffd97a" stroke="#a8761a" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.7 19h4.600M10.6 21.300h2.8" stroke="#a8761a" stroke-width="1.8" stroke-linecap="round"/></svg>';
  P.stage = function (def){
    if (now) shut(true); if (root.ZooMini && root.ZooMini.active()) root.ZooMini.close(); if (H) H.close();
    const el = document.createElement('div'); el.id = 'puz'; el.style.setProperty('--h', def.tint == null ? 340 : def.tint); el.dataset.game = def.id || '';
    el.innerHTML = `<div class="pz-back" aria-hidden="true"></div>
      <header class="pz-top"><button class="round" type="button" data-x aria-label="Back">&times;</button><div class="pz-name"><b></b><span></span></div>${def.hint ? `<button class="round" type="button" data-hint aria-label="A hint">${LAMP}</button>` : ''}${def.how ? '<button class="round" type="button" data-how aria-label="How to play">?</button>' : ''}</header>
      <div class="pz-pal"><button type="button" class="pz-face" aria-label="Say hello"></button><p role="status" aria-live="polite"></p></div>
      <main class="pz-body"></main><footer class="pz-foot"></footer><div class="pz-over" hidden><div class="panel" role="dialog" aria-modal="true"></div></div>`;
    document.body.appendChild(el); document.body.classList.add('mini-on', 'puz-on');
    if (root.ZooPuzzleArt) root.ZooPuzzleArt.hills(el.querySelector('.pz-back'), def.tint == null ? 340 : def.tint);
    const q = s => el.querySelector(s), a = pal(), st = { el, def, body: q('.pz-body'), foot: q('.pz-foot'), key: null, left: null, pet: a };
    let face = '', timer = 0;
    const put = mood => { if (!a || mood === face) return; face = mood; q('.pz-face').replaceChildren(P.face(a, el.classList.contains('tight') ? 46 : 64, mood)); };
    if (a){ put('happy'); q('.pz-face').onclick = () => { hop(); if (root.ZooVoice) root.ZooVoice.play(a, 'hello'); }; } else q('.pz-face').remove();
    const hop = () => { const f = q('.pz-face'); if (!f || calm()) return; f.classList.remove('hop'); void f.offsetWidth; f.classList.add('hop'); };
    // little room (a small phone, large text, a phone held sideways): everything draws closer together. A game may ask for more (def.roomy)
    const zoom = () => (el.currentCSSZoom || el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1), fit = () => { const high = root.innerHeight / zoom(), was = el.classList.contains('tight'); el.classList.toggle('tight', high < 660); if (was !== high < 660 && face){ const f = face; face = ''; put(f); } el.classList.toggle('nopal', high < (def.roomy ? 740 : 430)); if (st.fit) st.fit(); };
    fit(); root.addEventListener('resize', fit); st.unfit = () => root.removeEventListener('resize', fit);
    let named = 0;
    st.say = (text, mood) => { q('.pz-pal p').textContent = text; if (el.classList.contains('nopal')){ q('.pz-name span').textContent = text; clearTimeout(named); named = setTimeout(() => { q('.pz-name span').textContent = def.sub || ''; }, 4500); } if (mood){ put(mood); hop(); clearTimeout(timer); timer = setTimeout(() => { if (now === st) put('happy'); }, 2600); } };
    st.title = (t, sub) => { q('.pz-name b').textContent = t; q('.pz-name span').textContent = sub || ''; };
    st.title(def.title || '', def.sub);
    st.shake = x => { if (!x || calm()) return; x.classList.remove('pz-shake'); void x.offsetWidth; x.classList.add('pz-shake'); };
    st.alive = () => now === st;
    st.uncard = () => { q('.pz-over').hidden = true; q('.pz-over .panel').innerHTML = ''; };
    st.carded = () => !q('.pz-over').hidden;
    st.card = function (c){
      const p = q('.pz-over .panel'); q('.pz-over').hidden = false; p.scrollTop = 0;
      p.innerHTML = `${c.shut === false ? '' : '<button class="x pz-shut" type="button" aria-label="Close">&times;</button>'}<div class="pz-done">${c.face && a ? '<div class="pic"></div>' : ''}<h2>${esc(c.title)}</h2>${c.stars ? `<div class="pz-stars" role="img" aria-label="${c.stars} of 3 stars">${[1, 2, 3].map(i => star(i <= c.stars)).join('')}</div>` : ''}${c.html || ''}${c.text ? `<p>${esc(c.text)}</p>` : ''}${c.pay ? `<p class="won"><span class="heart">&#10084;</span> +${c.pay}</p>` : ''}${c.small ? `<p class="muted">${esc(c.small)}</p>` : ''}<div class="pz-btns"></div></div>`;
      if (c.face && a) p.querySelector('.pic').appendChild(P.face(a, 128, c.face));
      if (p.querySelector('.pz-shut')) p.querySelector('.pz-shut').onclick = () => { M.sfx('close'); st.uncard(); if (c.closed) c.closed(); };
      for (const [label, f, main] of c.buttons || []){ const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (main ? ' primary' : ''); b.textContent = label; b.onclick = () => { M.sfx('tap'); f(); }; p.querySelector('.pz-btns').appendChild(b); }
      const first = p.querySelector('.pz-btns .primary') || p.querySelector('.pz-btns button'); if (first) first.focus({ preventScroll: true });
      return p;
    };
    st.how = then => st.card({ title: 'How to play', html: `<div class="pz-how">${def.how}</div>`, buttons: [['Got it', () => { st.uncard(); if (then) then(); }, true]], closed: then });
    st.close = () => { if (now !== st) return; M.sfx('close'); shut(); (def.back || P.show)(); };
    q('[data-x]').onclick = st.close;
    if (def.hint) q('[data-hint]').onclick = () => { if (!st.carded()) def.hint(); };
    if (def.how) q('[data-how]').onclick = () => { M.sfx('open'); st.how(); };
    now = st; M.play(def.tune && M.PIECES && M.PIECES[def.tune] ? def.tune : 'puzzle');
    return st;
  };
  const star = on => `<svg viewBox="0 0 24 24" width="40" height="40" class="${on ? 'on' : ''}"><path d="M12 2.800l2.8 5.9 6.4.8-4.7 4.5 1.2 6.400L12 17.300l-5.7 3.1 1.2-6.400L2.8 9.500l6.4-.8z" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  function shut(quiet){ if (!now) return; const st = now; now = null; st.unfit(); if (st.left) try { st.left(); } catch (e) { console.warn(e); } st.el.remove(); document.body.classList.remove('puz-on', 'mini-on'); if (!quiet && H) H.resume(); }
  P.show = () => { tab = 'puzzles'; if (root.ZooMini) root.ZooMini.open(); }; // back to the shelf
  root.addEventListener && root.addEventListener('keydown', e => {
    if (!now || (root.ZooScenes && root.ZooScenes.active()) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); const x = now.el.querySelector('.pz-over:not([hidden]) .pz-shut'); if (x) x.click(); else if (!now.carded()) now.close(); return; }
    if (e.key === 'Tab') return; const on = e.target && e.target.closest ? e.target.closest('button') : null;
    e.stopImmediatePropagation(); // nothing under the stage hears the keys
    if (now.carded() || !now.key) return;
    if ((e.key === 'Enter' || e.key === ' ') && on && !on.matches('.pz-key')) return; // a button that has the focus is pressed
    const k = /^[a-zA-Z]$/.test(e.key) ? e.key.toLowerCase() : /^(Enter|Backspace|Delete|Arrow\w+| |[0-9])$/.test(e.key) ? e.key : null;
    if (k){ e.preventDefault(); now.key(k); }
  }, true);

  // ---------- letter keys ----------
  P.keys = function (st, o = {}){
    const el = document.createElement('div'), by = {}; el.className = 'pz-keys';
    for (const row of ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']){
      const r = document.createElement('div'); el.appendChild(r);
      const key = (k, html, cls, name) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pz-key' + (cls ? ' ' + cls : ''); b.innerHTML = html; b.tabIndex = -1; if (name) b.setAttribute('aria-label', name); by[k] = b;
        b.addEventListener('pointerdown', e => { e.preventDefault(); M.unlock(); b.classList.add('down'); if (st.key && !st.carded()) st.key(k); }); for (const x of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(x, () => b.classList.remove('down'));
        b.addEventListener('click', e => { if (e.detail === 0 && st.key && !st.carded()) st.key(k); }); r.appendChild(b); }; // detail 0: pressed by a screen reader
      if (row[0] === 'z' && o.enter) key('Enter', o.enter, 'wide go');
      for (const c of row) key(c, c, '', c);
      if (row[0] === 'z') key('Backspace', '<svg viewBox="0 0 28 20" width="28" height="20" aria-hidden="true"><path d="M9 2h15a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9l-7-8z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M13 7l6 6m0-6l-6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>', 'wide', 'Delete');
    }
    st.foot.appendChild(el);
    return { el, mark(c, cls, name){ const b = by[c]; if (!b) return; b.className = b.className.replace(/ ?m-\w+/g, '') + (cls ? ' m-' + cls : ''); b.setAttribute('aria-label', c + (name ? ', ' + name : '')); } };
  };
  // a soft note, a step up a gentle scale for each number: for letters turning over, and for good news
  const SCALE = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5'];
  P.note = (i, vol = 0.07) => { if (M.note) M.note(SCALE[Math.max(0, Math.min(SCALE.length - 1, i))], 0.35, vol); };
  root.ZooPuzzles = P;
})(typeof self !== 'undefined' ? self : this);
