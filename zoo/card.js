// An animal's own sheet, as a whole: its picture, its name, how it feels, and the ONE thing that would help it most right now.
// Everything else is one tap away behind four quiet buttons that never move: Care, Games, Talk, About. zoo/game.js opens it
// (showPet) and the other files hand over their part instead of adding to the page by themselves:
//   ZooLivingView.live.card(a)   rest, today's wish, friends, a good life        ZooThingsUI.dishes(a, box) home cooking
//   ZooAlbum.rest(a) / .mount    growing up, its story, the big living picture   ZooFeel.card(box, a)    the feeling with its reason, and all faces
//   ZooMonkey.card(a)            the monkey's side story                         ZooDocUI.card(a)        the way to the doctor's office
//   ZooTalk.open(id)  ZooMini.open(id)                                           ZooFirst.wants(a) / .lets(do)   what the first day asks for
//   ZooCard.attach(tools)  .show(a, again)   again: the same animal, after something changed: the part that was open stays open
//   ZooCard.where(do)      where the button for feed, bathe, ... is on the screen now, for a pointing hand
//   ZooCard.main(a)        what the one big button offers: {do, why: 'first' | 'need' | 'name' | 'wish' | 'low' | 'rest' | 'fine'}
// To add something for an animal: give it a place in Care or About. The first look keeps one picture, one line and one button.
(function (root){
  'use strict';
  const K = {}, Z = root.ZooSim, N = root.ZooNeeds, M = { sfx: k => root.ZooMusic && root.ZooMusic.sfx(k) };
  let G = null, at = { id: 0, view: 'now' }; // view: now, food, care, about
  K.attach = tools => { G = tools; };
  K.view = () => at.view;
  const nameOf = a => a.name || Z.kindName(a), esc = s => G.esc(s), F = () => root.ZooFirst, live = () => root.ZooLivingView && root.ZooLivingView.live;

  // ---------- what matters now ----------
  const DO = { feed: ['Feed', 'hungry'], bathe: ['Bath', 'dirty'], medicine: ['Medicine', 'sick'], play: ['Play', 'sad'], cuddle: ['Cuddle', 'happy'], tuck: ['Tuck in', 'zzz'], name: ['Give it a name', null] };
  const HELPS = { hungry: 'feed', dirty: 'bathe', sick: 'medicine', sad: 'play', sulky: 'play' };
  // the same few words for the same need every time, so that a glance is enough
  const SAYS = { hungry: ['Hungry', 'Its tummy is empty.'], dirty: ['Muddy', 'A warm bath would feel good.'], sad: ['Lonely', 'It would love to play with you.'], sulky: ['Sulking', 'Teenagers. A game usually helps.'], sick: ['Poorly', 'Medicine helps, and it does not hurt.'] };
  K.main = function (a, life){
    const lets = d => !F() || !F().lets || F().lets(d), want = F() && F().wants ? F().wants(a) : null, needs = N.of(a); // first day: what it teaches just now comes first
    if (want) return { do: want, why: 'first' };
    for (const n of needs){ const d = lets(HELPS[n]) ? HELPS[n] : n === 'sad' || n === 'sulky' ? 'cuddle' : null; if (d && lets(d)) return { do: d, why: 'need', need: n }; }
    if (!lets('more')) return null;
    if (!a.name) return { do: 'name', why: 'name' };
    if (life && life.wish) return { do: 'wish', why: 'wish' };
    const low = [['feed', a.food], ['play', a.joy], ['bathe', a.clean]].filter(x => x[1] < 40).sort((x, y) => x[1] - y[1])[0]; if (low) return { do: low[0], why: 'low' };
    if (life && life.rest < 25 && !life.dozing) return { do: 'tuck', why: 'rest' };
    return { do: 'cuddle', why: 'fine' };
  };
  // {word, why}: a need in its own words, else the strongest feeling
  K.state = function (a, life){
    const n = N.of(a)[0]; if (n) return { word: SAYS[n][0], why: SAYS[n][1], need: n };
    if (life && life.dozing) return { word: 'Fast asleep', why: 'Dreaming of ' + life.dream + '.', need: 'zzz' };
    const f = root.ZooFeel ? root.ZooFeel.of(a) : null; return f ? { word: root.ZooFeel.name(f.mood), why: f.why.charAt(0).toUpperCase() + f.why.slice(1) + (/[.?!]$/.test(f.why) ? '' : '.'), mood: f.mood } : { word: 'Doing fine', why: '' };
  };

  // ---------- the page ----------
  const icon = (k, size) => { const c = N.tag(k, size); c.setAttribute('aria-hidden', 'true'); c.removeAttribute('role'); c.removeAttribute('aria-label'); c.removeAttribute('title'); return c; }; // the word is beside it
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const button = (cls, label, f) => { const b = el('button', cls, label); b.type = 'button'; b.onclick = f; return b; };
  const TABS = [['care', '&#128705;', 'Care'], ['games', '&#127880;', 'Games'], ['talk', '&#128172;', 'Talk'], ['about', '&#128214;', 'About']];

  K.show = function (a, again){
    if (!again || at.id !== a.id) at = { id: a.id, view: again === 'about' ? 'about' : 'now' };
    const id = a.id, life = live() ? live().card(a) : null, main = K.main(a, life), st = K.state(a, life), lets = !F() || !F().lets || F().lets('more'); if (!lets && at.view !== 'food') at.view = 'now';
    const p = G.sheet(`<div class="alb-stage" id="petPic"><button class="x alb-x" type="button" data-close aria-label="Close">&times;</button><button class="pc-back" type="button" id="petBack" hidden><span aria-hidden="true">&#8249;</span> Back</button>
        <button class="alb-go" type="button" data-turn="-1" aria-label="The one before" hidden>&#8249;</button><button class="alb-go next" type="button" data-turn="1" aria-label="The next one" hidden>&#8250;</button></div>
      <h2 class="pc-name">${esc(nameOf(a))}</h2>
      <section class="pc-now" data-view="now"><p class="pc-feel"><b>${esc(st.word)}</b><span>${esc(st.why)}</span></p><div class="pc-do"></div></section>
      <section class="pc-food" id="foods" data-view="food" hidden><div class="chips"></div><p class="muted">&#9733; marks what it loves.</p></section>
      <section class="pc-care" data-view="care" hidden></section>
      <section class="pc-about" data-view="about" hidden></section>
      ${lets ? `<nav class="pc-tabs" aria-label="More for ${esc(nameOf(a))}">${TABS.map(t => `<button type="button" data-tab="${t[0]}"${t[0] === 'talk' ? ' class="talk-btn"' : t[0] === 'games' ? ' class="mini-pet"' : ''}><i aria-hidden="true">${t[1]}</i><span>${t[2]}</span></button>`).join('')}</nav>` : ''}`, 'pet:' + id);
    p.classList.add('pc'); root.ZooAlbum.mount(p, a, again);
    if (st.mood && root.ZooFeel){ const m = root.ZooFeel.markOf(st.mood, 2); if (m) p.querySelector('.pc-feel b').prepend(m); }
    const turn = v => { at.view = v; M.sfx('tap'); look(); p.scrollTop = 0; };
    // the picture shows how it felt, and so does the animal out in the zoo
    const doing = async (d, more) => { const r = await G.act(Object.assign({ type: d, id }, more)); if (r) G.felt(id, r.said); return r; };
    const run = d => d === 'feed' ? turn('food') : d === 'name' ? G.rename(a) : d === 'tuck' ? life && life.tuck() : doing(d);

    // now: one thing
    const box = p.querySelector('.pc-do'), tale = root.ZooMonkey && root.ZooMonkey.card ? root.ZooMonkey.card(a) : null;
    if (main && main.do === 'wish') box.append(wishCard(life.wish));
    else if (main && !(tale && tale.now && main.why !== 'need' && main.why !== 'first')){
      const b = button('btn pc-main' + (/first|need|name/.test(main.why) ? ' primary' : ''), '', () => run(main.do)); b.id = 'petMain'; b.dataset.do = main.do; if (DO[main.do][1]) b.append(icon(DO[main.do][1], 28)); b.append(el('span', '', DO[main.do][0])); box.append(b);
    }
    if (main && main.do === 'medicine' && root.ZooDocUI){ const d = root.ZooDocUI.card(a); if (d) box.append(d); }
    if (tale && tale.now && lets) box.append(tale.el);

    // food: what it loves comes first
    const loves = Z.likesOf(a), foods = p.querySelector('#foods .chips');
    for (const f of Z.FOODS.filter(q => q.id !== 'milk' || a.stage === 0).sort((x, y) => loves.has(y.id) - loves.has(x.id))){ const b = button('chip' + (loves.has(f.id) ? ' fav' : ''), (loves.has(f.id) ? '\u2605 ' : '') + f.name, async () => { at.view = 'now'; if (!await doing('feed', { food: f.id })) at.view = 'food'; }); b.dataset.food = f.id; foods.append(b); }
    if (root.ZooThingsUI) root.ZooThingsUI.dishes(a, foods, v => { at.view = v; });

    if (lets){ care(p.querySelector('.pc-care'), a, life, { run, doing, main }); about(p.querySelector('.pc-about'), a, life, tale); }
    p.querySelector('#petBack').onclick = () => turn('now');
    p.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { const t = b.dataset.tab; if (t === 'talk') return root.ZooTalk && root.ZooTalk.open(id); if (t === 'games'){ root.ZooMusic.unlock(); G.close(); return root.ZooMini.open(id); } turn(at.view === t ? 'now' : t); });
    const waits = N.of(a).filter(n => !main || HELPS[n] !== main.do).length + (life && life.wish && main && main.do !== 'wish' ? 1 : 0); if (waits && lets) p.querySelector('[data-tab="care"]').append(el('em', 'dot')); // there is more it would like, after the first thing
    function look(){
      p.querySelectorAll('[data-view]').forEach(s => { s.hidden = s.dataset.view !== at.view; }); p.dataset.at = at.view; p.querySelector('#petBack').hidden = at.view === 'now';
      p.querySelectorAll('[data-turn]').forEach(b => { b.hidden = at.view !== 'about' || G.state().animals.length < 2; });
      p.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === at.view || b.dataset.tab === 'care' && at.view === 'food'; b.classList.toggle('on', on); if (/care|about/.test(b.dataset.tab)) b.setAttribute('aria-expanded', String(on)); });
    }
    look(); return p;
  };

  // ---------- care: five rows, each with its own button at the right ----------
  function care(box, a, life, t){
    if (life && life.wish && t.main && t.main.do !== 'wish') box.append(wishCard(life.wish));
    const row = (k, name, v, d, label, off) => { const r = el('div', 'pc-row'), w = el('span', 'pc-lab'), c = v < 25 ? 'low' : v < 55 ? 'mid' : '', b = button('btn sm' + (v < 40 && !off ? ' need' : ''), label, () => t.run(d)); w.append(icon(k, 22), el('span', '', name)); b.id = d; b.dataset.do = d; b.disabled = !!off; const bar = el('div', 'track'); bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', name + ' ' + Math.round(v) + ' of 100'); bar.innerHTML = `<div class="fill ${c}" style="width:${Math.round(v)}%"></div>`; r.append(w, bar, b); box.append(r); };
    row('hungry', 'Food', a.food, 'feed', 'Feed'); row('sad', 'Joy', a.joy, 'play', 'Play'); row('dirty', 'Clean', a.clean, 'bathe', 'Bath'); row('sick', 'Health', a.sick ? Math.min(39, a.health) : a.health, 'medicine', 'Medicine');
    if (life) row('zzz', 'Rest', life.rest, 'tuck', life.nap ? 'Napping' : life.sleepy ? 'Tuck in' : 'Not sleepy', !life.sleepy);
    if (a.snug > G.state().last) box.append(el('p', 'muted pc-warm', 'Still full of your home cooking.'));
    const more = el('div', 'pc-more'), c = button('btn', 'Cuddle', () => t.run('cuddle')); c.id = 'cuddle'; c.dataset.do = 'cuddle'; more.append(c);
    if (root.ZooThingsUI) more.append(...root.ZooThingsUI.buttons(a)); box.append(more);
  }
  // ---------- about: who it is, how it feels, growing up, friends, its story; and the things one does now and then ----------
  function about(box, a, life, tale){
    const n = Z.natureOf(a), coat = a.genes.morph && Z.BY_MORPH && Z.BY_MORPH[a.genes.morph];
    box.innerHTML = `<p class="pc-kind">${esc(Z.kindName(a))} \u00B7 ${Z.STAGES[a.stage]} \u00B7 ${esc(n.name || '')}${life && life.build ? ' \u00B7 ' + esc(life.build) : ''}${coat ? ` \u00B7 &#10022; ${esc(coat.name)} coat` : ''}<br>${esc(G.where(a))}</p><p class="pc-line" id="petLine">\u201C${esc(life && life.dozing ? 'Zzz.' : G.line(a))}\u201D</p><div class="pc-more"></div>`;
    const more = box.querySelector('.pc-more'), b = (id, label, f) => { const x = button('btn', label, f); x.id = id; more.append(x); };
    const near = root.ZooDays && root.ZooDays.near(a); if (near) box.querySelector('.pc-line').after(near); // days: how close it is to her
    b('find', 'Go to it', () => G.goTo(a)); b('move', G.moveLabel(a), () => G.move(a)); b('rename', 'Rename', () => G.rename(a));
    if (root.ZooFeel) root.ZooFeel.card(box, a);
    if (tale && !tale.now) box.append(tale.el); { const leg = root.ZooInventorUI && root.ZooInventorUI.card && root.ZooInventorUI.card(a); if (leg) box.append(leg); }
    const rest = el('div'); rest.innerHTML = root.ZooAlbum.rest(a); box.append(...rest.childNodes); root.ZooAlbum.ages(box, a);
    if (life) box.querySelector('.alb-grow').after(life.living);
    if (a.stage === 2){ box.append(el('h3', '', 'Grown-up things')); const c = el('div', 'chips'), x = button('btn', '\u{1F495} Pair up', () => G.pair(a)), y = button('btn', '\u{1F3E1} Forever home', () => G.rehome(a)); x.id = 'pair'; y.id = 'rehome'; c.append(x, y); box.append(c); }
  }
  function wishCard(w){
    const d = el('div', 'pc-wish'), c = document.createElement('canvas'), t = el('p'), b = button('btn primary', w.label, () => { b.disabled = true; w.go(); }); c.width = c.height = 9; c.getContext('2d').drawImage(w.icon, 0, 0); c.setAttribute('aria-hidden', 'true');
    t.append(el('small', '', 'Today\u2019s wish'), document.createTextNode('\u201C' + w.text + '\u201D')); if (w.missing) t.append(el('i', '', 'Needs a ' + w.missing + ' in the house.')); b.disabled = !!w.missing; d.append(c, t, b); return d;
  }

  K.where = function (d){ const v = at.view; if (v === 'food') return d === 'feed' ? '#foods .fav:not([data-food="milk"])' : '#petBack'; if (v === 'care' && d !== 'name') return '#' + d; return v === 'now' ? '#petMain' : '#petBack'; };
  root.ZooCard = K;
})(typeof self !== 'undefined' ? self : this);
