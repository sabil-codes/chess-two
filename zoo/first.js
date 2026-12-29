// The first day: a new player is shown round, one thing at a time. The five from the film wait in a basket by the house and
// come out one by one; each is introduced (who, what is wrong, what helps), the player helps, and sees it feel better. Then
// the buttons are handed over one after another, each with a line about what it is for.
// What comes next is worked out from the saved zoo (sim.js, block FIRST DAY: s.first) and from what is on the screen, so a
// closed page or a second device goes on where it was. Zoos from before the first day have s.first.on false: nothing is
// locked there and nobody is shown round, but introductions, how to play and "Show me round" work for them too.
//   ZooFirst.attach(tools)     from game.js            ZooFirst.sync()     after every answer from the server
//   ZooFirst.did(action, was)  something worked; was: the zoo before it    ZooFirst.arrived(e)  somebody new from the board
//   ZooFirst.things / tap      the basket in the yard  ZooFirst.menu     the menu       ZooFirst.wants / lets   for an animal's sheet
(function (root){
  'use strict';
  const F = {}, Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic, Sc = root.ZooScenes, N = root.ZooNeeds, T = A.T, Ho = root.ZooHow;
  const $ = q => document.querySelector(q), wait = ms => new Promise(r => setTimeout(r, ms));
  const BASKET = { x: 4.6 * T, y: 10.2 * T };
  let G = null, el = null, acts = 0, replay = null, shown = null, raf = 0, moved = 0, was = null, intro = false, ending = false;
  const S = () => G.state(), on = () => !!(G && S() && S().first && S().first.on && !G.away()), seen = k => !!S().first.seen[k];
  const voice = (a, k) => { try { if (root.ZooVoice) root.ZooVoice.play(a, k); } catch (e) { console.warn(e); } };
  const step = () => { const st = S().story; return st.arc === 0 ? Z.ARCS[0].steps[st.step] : null; };
  const bySp = sp => S().animals.find(a => a.sp === sp);
  const name = a => a.name || Z.kindName(a);

  // ---------- the five ----------
  const FIVE = {
    otter: { a: 'a baby otter', from: 'The smallest one from under the bridge.', says: 'Squeak? Is it warm out there?', wrong: 'Nobody ever gave this little one a name.', help: 'Pick a name, and it belongs somewhere.', sign: '&#9998;&#65039;', need: 'happy', do: 'Say hello', better: 'has a name now!', thanks: 'That is me! I am somebody!' },
    hippo: { a: 'a baby hippo', from: 'Found nibbling on the box it came in.', says: 'My tummy is so empty, it echoes.', wrong: 'Very hungry. It has not eaten for days.', help: 'A good meal. A star marks what it loves.', sign: '&#127822;', need: 'hungry', do: 'Find some food', better: 'is not hungry any more!', thanks: 'Best. Meal. Ever.', bar: ['food', 'Food'] },
    monkey: { a: 'a baby spider monkey', from: 'Shivering, with a hot little forehead.', says: 'Achoo! I am fine. Achoo!', wrong: 'It has caught a cold in the rain.', help: 'A spoon of medicine. It does not hurt.', sign: '&#128138;', need: 'sick', do: 'Help it get well', better: 'feels so much better!', thanks: 'My nose works again! I can smell bananas!', bar: ['health', 'Health'] },
    duck: { a: 'a duckling', from: 'Mud, from beak to toes.', says: 'I was yellow this morning. I promise.', wrong: 'So muddy that it could get ill.', help: 'A warm bath, with bubbles.', sign: '&#129532;', need: 'dirty', do: 'Run a bath', better: 'is all clean!', thanks: 'See? Yellow! I told you!', bar: ['clean', 'Clean'] },
    bear: { a: 'a bear cub', from: 'It sat at the very back and made no sound.', says: 'Could you stay here for a bit?', wrong: 'The loneliest of them all.', help: 'A long, warm cuddle.', sign: '&#129303;', need: 'sad', do: 'Go to it', better: 'is not lonely any more!', thanks: 'Again, please.', bar: ['joy', 'Joy'] },
  };
  const button = d => root.ZooCard.where(d), side = q => root.ZooSide ? root.ZooSide.where(q) : q; // where it is on the screen now: the animal's sheet, the drawer in the yard
  const TAPHERE = { feed: 'Tap Feed.', medicine: 'Tap Medicine.', bathe: 'Tap Bath.', cuddle: 'Tap Cuddle.' };

  // ---------- after chapter one: a button at a time ----------
  // gives: what it unlocks. at: what the hand points to. done: it has been tried. after: how many things to do in between
  const day = () => S().gift === Z.dayOf(G.now()), newest = () => S().animals.slice().sort((x, y) => y.id - x.id)[0];
  const LESSONS = [
    { id: 'out', goal: 'Go back out to the yard.', gives: [], at: () => G.deco() ? '#tray .done' : { x: (root.ZooBuild.exit().x + 1) * T, y: (root.ZooBuild.exit().y + 0.6) * T }, say: () => G.deco() ? 'It looks cosy! Press Done.' : 'Tap the doormat to go back outside.', done: () => G.view() !== 'house' },
    { id: 'animals', goal: 'See how everyone is doing.', gives: ['animals'], at: () => '[data-open="animals"]', say: 'Everyone who lives here is in this list. A picture beside a name means they need you.', ok: 'Got it', opens: 'animals' },
    { id: 'games', goal: 'Play a game with somebody.', gives: ['games'], at: () => side('#miniOpen'), say: () => side('#miniOpen') === '#miniOpen' ? 'Games make them happy, and you earn hearts. Try one!' : 'New: things to do. Tap here, and Games is inside.', ok: 'Later', done: () => (S().stats.mini || 0) > 0 },
    { id: 'gift', goal: 'Open today\u2019s gift.', gives: ['gift'], at: () => G.open() === 'menu' ? '#gift' : '#menuBtn', panels: ['menu'], say: () => G.open() === 'menu' ? 'Here it is. There is a new one every day.' : 'There is a gift for you in the menu.', ok: 'Later', done: day },
    { id: 'rescue', goal: 'Welcome a new baby from the rescue board.', gives: ['rescue'], at: () => G.open() === 'rescue' ? '[data-take]' : '[data-open="rescue"]', panels: ['rescue'], say: () => G.open() === 'rescue' ? 'Read what happened to them. Who comes home first?' : 'Every day, two more little ones need a home. Have a look.', ok: 'Later', done: () => (S().stats.adopt || 0) > 0 },
    { id: 'favourite', goal: 'Feed the newcomer its favourite food.', gives: [], at: () => { const a = newest(); return G.open() === 'pet:' + a.id ? button('feed') : petAt(a); }, get panels(){ return ['pet:' + newest().id]; }, say: () => { const a = newest(); return G.open() === 'pet:' + a.id ? ($('#foods') && !$('#foods').hidden ? 'Milk is for every baby. The other stars are its own favourites.' : button('feed') === '#petBack' ? 'Tap Back.' : 'Tap Feed.') : 'Tap ' + name(a) + '. Everyone has a favourite food.'; }, ok: 'Later', done: () => S().story.arc !== 1 || S().story.step !== 1 },
    { id: 'shop', goal: 'Have a look at the exchange.', gives: ['shop'], at: () => '[data-open="shop"]', say: 'Hearts are how the zoo says thank you. Find something nice with them, or borrow it for nothing.', ok: 'Got it', opens: 'shop' },
    { id: 'daily', gives: ['map'], sheet: () => daily() },
    { id: 'cupboard', after: 3, goal: 'Look in the cupboard.', gives: ['cupboard'], at: () => side('#thOpen'), say: () => side('#thOpen') === '#thOpen' ? 'New in the cupboard: clothes for you, bows for them, a kitchen and a vet.' : 'Something new in here: the cupboard.', ok: 'Got it', opens: 'cupboard' },
    { id: 'map', after: 3, goal: 'Look at the map.', gives: [], at: () => '#mapBtn', say: 'The map shows other places. They open as the story goes on. You can decorate the yard too, under Things to do.', ok: 'Got it', opens: 'map' },
    { id: 'photo', after: 3, goal: 'Take a photo of somebody.', gives: ['photo'], at: () => side('#photoOpen'), say: 'Take photos for your scrapbook. Wishes are in here too: grant them for extra hearts.', ok: 'Got it', done: () => (S().stats.snap || 0) > 0 },
  ];
  const TOUR = ['animals', 'games', 'gift', 'rescue', 'shop', 'cupboard', 'map', 'photo']; // "Show me round", for anybody
  const lesson = () => S().story.arc > 0 ? LESSONS.find(l => !seen(l.id)) : null;

  // ---------- which buttons there are, and what the bar at the top says ----------
  F.sync = function (){
    if (!G || !S()) return; const b = document.body.classList, give = new Set(), s = S();
    if (!was || was !== s.first.on){ if (was && !s.first.on) hide(); was = s.first.on; }
    b.toggle('fd', on()); for (const c of [...b]) if (c.startsWith('fd-')) b.remove(c);
    if (!on()) return;
    if (s.story.arc === 0){ const k = s.story.step; if (k > 0) give.add('feed'); if (k > 1) give.add('medicine'); if (k > 2) give.add('bathe'); if (k > 3) give.add('cuddle'); if (k > 4){ give.add('dock'); give.add('place'); } }
    else { for (const k of ['dock', 'place']) give.add(k); const now = lesson(); for (const l of LESSONS) if (seen(l.id) || l === now && ripe(l)) for (const k of l.gives) give.add(k); }
    for (const k of give) b.add('fd-' + k);
    const w = now(); if (w && w.goal){ $('#goalArc').textContent = s.story.arc ? 'First steps' : 'Chapter 1'; $('#goalText').textContent = root.ZooWay ? root.ZooWay.brief(w.goal) : w.goal; }
  };
  // an animal's sheet (zoo/card.js) asks what to offer: what the lesson is about, and only what has been handed over
  F.wants = a => { if (!on()) return null; if (S().story.arc === 0){ const st = step(); return st && a.sp === st.sp && /^(name|feed|medicine|bathe|cuddle)$/.test(st.do) ? st.do : null; } const l = lesson(); return l && l.id === 'favourite' && ripe(l) && newest() && newest().id === a.id ? 'feed' : null; };
  F.lets = d => !on() || S().story.arc > 0 || S().story.step > ({ feed: 0, medicine: 1, bathe: 2, cuddle: 3 }[d] ?? 99); // 'more': everything beyond the one button
  const ripe = l => !l.after || acts >= l.after;
  // the naming box waits until they feel better
  F.nameLater = a => on() && S().story.arc === 0 ? !(step() && step().do === 'name' && a.sp === step().sp) : N.of(a).length > 0;

  // ---------- what to do now: {goal, say, at, ok, id} or null ----------
  const petAt = a => { const p = a && G.pets.get(a.id); return p && p.where === G.view() ? { x: p.x, y: p.y - 12, r: 17 } : null; };
  function now(){
    if (replay) return replay[0] && Object.assign({ tour: true }, LESSONS.find(l => l.id === replay[0]), { ok: replay.length > 1 ? 'Next' : 'Done' });
    if (!on()) return null;
    if (S().story.arc > 0){ const l = lesson(); return l && ripe(l) ? l : null; }
    if (!seen('walk')) return { id: 'walk', goal: 'Take a look around the yard.', at: () => ({ x: 7.5 * T, y: 12.4 * T }), say: 'Welcome home! This is your yard. Tap the path to walk there.' };
    const st = step(); if (!st) return null;
    if (st.sp){
      const left = Z.STARTERS.length - S().first.met.length, a = bySp(st.sp), f = FIVE[st.sp];
      if (Z.waiting(S())) return { goal: left === 5 ? 'Someone is in the basket. Tap it!' : left === 1 ? 'One little one is still in the basket.' : 'See who is next in the basket.', at: () => ({ x: BASKET.x, y: BASKET.y - 12, r: 26 }), say: left === 5 ? 'Something is moving in the basket. Tap it to see who is there.' : left === 1 ? 'One is left, right at the back.' : left + ' more are waiting. Who is next?', skip: true };
      if (!a) return null;
      const mine = G.open() === 'pet:' + a.id, foods = $('#foods');
      if (st.do === 'name') return { goal: st.text, panels: ['pet:' + a.id, 'name'], at: () => G.open() === 'name' ? '#nf' : mine ? button('name') : petAt(a), say: () => G.open() === 'name' ? 'Type a name, then press Save.' : mine ? 'Tap the button to choose one.' : 'Tap the baby otter.', skip: true };
      if (st.do === 'feed' && mine && foods && !foods.hidden) return { goal: st.text, panels: ['pet:' + a.id], at: () => '#foods .fav:not([data-food="milk"])', say: 'The stars are what it loves. Pick one.' };
      return { goal: st.text, panels: ['pet:' + a.id], at: () => mine ? button(st.do) : petAt(a), say: () => mine ? (button(st.do) === '#petBack' ? 'Tap Back.' : TAPHERE[st.do]) : 'Tap ' + name(a) + '. ' + f.wrong, skip: true };
    }
    if (G.view() !== 'house') return { goal: 'Go inside. Someone needs a bed.', at: () => '#placeBtn', say: 'Everyone feels better, and now they are sleepy. Go inside to make a bed.', skip: true };
    if (!G.deco()) return { goal: st.text, at: () => '#placeBtn', say: 'This is their house. Tap Decorate.', skip: true };
    if (!G.deco().pick) return { goal: st.text, at: () => '#tray .item:not(.done)', say: 'Pick the pet bed.' };
    return { goal: st.text, at: () => ({ x: 6.5 * T, y: 5.5 * T, r: 12 }), say: 'Now tap the floor where it should go.' };
  }

  // ---------- the hand and its bubble ----------
  function make(){
    el = document.createElement('div'); el.id = 'coach'; el.hidden = true; el.innerHTML = '<div class="ring"></div><div class="hand"></div><div class="say" role="status"><p></p><button class="skip" type="button" hidden>Skip</button><button class="btn sm primary" type="button" hidden></button></div>';
    const h = root.ZooMini && root.ZooMini.kit.hand ? root.ZooMini.kit.hand() : null; if (h){ const c = document.createElement('canvas'); c.width = h.width; c.height = h.height; c.getContext('2d').drawImage(h, 0, 0); el.querySelector('.hand').appendChild(c); }
    document.body.appendChild(el);
    el.querySelector('.skip').onclick = skip;
    el.querySelector('.btn').onclick = () => { M.unlock(); M.sfx('tap'); const w = now(); if (!w) return; if (w.tour){ replay.shift(); if (!replay.length) replay = null; tickle(); } else if (w.id) finish(w.id); };
  }
  const hide = () => { if (el) { el.hidden = true; document.body.classList.remove('coaching'); } shown = null; cancelAnimationFrame(raf); raf = 0; };
  async function finish(id){ acts = 0; hide(); await Ho.tell(id); F.sync(); tickle(); }
  async function say(a){ for (let i = 0; i < 40 && G.busy(); i++) await wait(150); return G.act(a, true); }
  // is the screen free for a pointer? panels: the open panels this one belongs to
  function free(w){
    if (!G.ready() || G.away() || Sc.active() || Ho.active() || root.ZooMini && root.ZooMini.active() || root.ZooHall && root.ZooHall.active() || root.ZooTrains && root.ZooTrains.active() || root.ZooWild && root.ZooWild.active() || root.ZooPhoto && root.ZooPhoto.active()) return false;
    const o = G.open(); return !o || (w.panels || []).includes(o);
  }
  function tickle(){
    if (!G || !el || !S()) return;
    if (on() && S().story.arc > 0 && !lesson() && !ending && !G.busy()){ ending = true; say({ type: 'first', do: 'done' }).then(() => { ending = false; }); } // that was the last one
    const w = now();
    if (w && !w.tour){
      if (w.done && w.done() && !Sc.active() && !shown?.busy){ shown = { busy: true }; finish(w.id); return; }
      if (w.opens && G.open() === w.opens && !w.used){ w.used = true; }
      if (w.used && !G.open()){ w.used = false; finish(w.id); return; }
      if (w.sheet){ if (free(w) && !G.busy()) w.sheet(); return hide(); }
      if (w.id === 'walk'){ if (moved > 1.2 * T){ finish('walk'); return; } }
    }
    if (!w || intro || !free(w)) return hide();
    F.sync();
    const text = typeof w.say === 'function' ? w.say() : w.say, p = el.querySelector('.say p'); if (p.textContent !== text) p.textContent = text;
    const ok = el.querySelector('.say .btn'), sk = el.querySelector('.skip'); ok.hidden = !w.ok; ok.textContent = w.ok || ''; sk.hidden = !w.skip || !!w.ok;
    shown = w; el.hidden = false; document.body.classList.add('coaching'); if (!raf) place();
  }
  const where = x => root.ZooPhone ? root.ZooPhone.box(x) : x.getBoundingClientRect(); // phone: right under larger text in every Safari
  function place(){
    raf = 0; if (!shown || !el || el.hidden) return; raf = requestAnimationFrame(place);
    const zoom = parseFloat(getComputedStyle(el).zoom) || 1, W = innerWidth, H = innerHeight, at = shown.at && shown.at(), ring = el.querySelector('.ring'), hand = el.querySelector('.hand'), box = el.querySelector('.say'); let r = null;
    if (typeof at === 'string'){ const t = $(at); if (t){ const b = where(t); if (b.width) r = { x: b.left - 4, y: b.top - 4, w: b.width + 8, h: b.height + 8 }; } if (r && t.closest('#panel') && (b => b.bottom > H - 8 || b.top < 70)(where(t))) t.scrollIntoView({ block: 'center' }); }
    else if (at){ const c = G.cam(), k = c.s / G.dpr(), q = (at.r || 11) * k, x = (at.x - c.x) * k, y = (at.y - c.y) * k; r = { x: x - q, y: y - q, w: q * 2, h: q * 2, round: true }; if (r.x + r.w < 0 || r.y + r.h < 0 || r.x > W || r.y > H) r = null; }
    ring.hidden = hand.hidden = !r; ring.style.display = hand.style.display = r ? '' : 'none';
    const low = r && r.y + r.h / 2 > H * 0.52, panel = G.open() ? where($('#panel')) : null, dock = where($('#dock')), tray = $('#tray').hidden ? null : where($('#tray'));
    if (r){
      ring.style.width = r.w / zoom + 'px'; ring.style.height = r.h / zoom + 'px'; ring.style.borderRadius = r.round ? '50%' : ''; ring.style.transform = `translate(${r.x / zoom}px, ${r.y / zoom}px)`;
      const up = r.y + r.h + 40 > H, hx = r.x + r.w * (r.w > 110 ? 0.82 : 0.5) - 9, hy = up ? r.y - 40 : r.y + r.h * (r.round ? 0.62 : 0.72); hand.style.transform = `translate(${hx / zoom}px, ${hy / zoom}px)` + (up ? ' rotate(180deg)' : '');
    }
    const bh = box.offsetHeight * zoom, hud = where($('#hud')), top = Math.max(hud.top + (where($('#goal')).height || 50) + 24, 74); let y;
    if (panel && panel.top <= 60) y = 8; else if (panel) y = Math.max(8, Math.min(top, panel.top - bh - 14)); else if (low || tray) y = top; else y = (dock.height ? dock.top : H - 12) - bh - 14;
    if (r && !panel && y < r.y + r.h && y + bh > r.y) y = low ? Math.max(8, r.y - bh - 56) : Math.min(H - bh - 8, r.y + r.h + 60); // never over what it points to
    box.style.top = y / zoom + 'px';
  }

  // ---------- the basket ----------
  const kept = {};
  const weave = () => kept.b || (kept.b = (() => { const c = document.createElement('canvas'); c.width = 56; c.height = 24; const g = c.getContext('2d'), px = (k, x, y, w = 1, h = 1) => { g.fillStyle = k; g.fillRect(x, y, w, h); };
    for (let y = 4; y < 22; y++){ const i = Math.round(Math.max(0, y - 6) ** 1.35 * 0.13); px('#5b3a22', 2 + i, y, 52 - i * 2); px('#b98556', 3 + i, y, 50 - i * 2); }
    for (let y = 7; y < 21; y += 3) for (let x = 6; x < 50; x += 6){ px('#d9a873', x + (y % 2) * 3, y, 4, 2); px('#96643a', x + (y % 2) * 3, y + 2, 4, 1); }
    px('#5b3a22', 0, 2, 56, 5); px('#d9a873', 1, 3, 54, 3); px('#eac592', 1, 3, 54, 1); px('#5b3a22', 7, 22, 42, 1); for (let x = 5; x < 51; x += 9){ px('#ffd0dc', x, 5, 6, 3); px('#ff9fb5', x + 1, 8, 4, 1); } return c; })());
  const babies = {}, babyGenes = sp => { const k = sp + S().created; return babies[k] || (babies[k] = Z.speciesGenes(sp, 'start:' + sp + ':' + S().created)); };
  const still = () => !!(root.ZooSettings && root.ZooSettings.calm());
  F.things = function (things, g, view, t){
    if (!on() || S().story.arc !== 0) return;
    const st = step(), a = st && st.sp && bySp(st.sp); if (a && !Z.waiting(S())){ const p = G.pets.get(a.id); if (p){ p.wait = 2; p.path = null; p.act = null; p.going = false; } } // whoever is being helped stays put
    moved = Math.max(moved, start ? Math.hypot(G.me.x - start.x, G.me.y - start.y) : 0); if (!start) start = { x: G.me.x, y: G.me.y };
    if (view !== 'yard') return;
    things.push({ y: BASKET.y, f(){
      const list = Z.ARCS[0].steps.map(x => x.sp).filter(sp => sp && !S().first.met.includes(sp)), n = list.length;
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(BASKET.x, BASKET.y, 28, 3.5, 0, 0, 7); g.fill();
      g.fillStyle = '#6b4630'; g.fillRect(Math.round(BASKET.x - 26), Math.round(BASKET.y - 21), 52, 6);
      g.save(); g.beginPath(); g.rect(BASKET.x - 40, BASKET.y - 60, 80, 45); g.clip();
      list.slice().reverse().forEach((sp, i) => { const k = n - 1 - i, front = k === 0, x = BASKET.x + (n === 1 ? 0 : (k - (n - 1) / 2) * Math.min(11, 40 / n)), up = still() ? 0 : front ? Math.max(0, Math.sin(t * 2.2)) * 5 : Math.sin(t * 1.3 + k) * 1.2;
        const im = A.look(babyGenes(sp), 0, (t + k * 0.8) % 3.4 < 0.15 ? 2 : 0, false, 52, front ? 'hopeful' : ['curious', 'shy', 'hopeful'][k % 3]); A.put(g, im, x - 13, BASKET.y - 40 - up + (front ? 0 : 2), 26); });
      g.restore(); if (root.ZooWorldArt) g.drawImage(root.ZooWorldArt.weave(), BASKET.x - 32, BASKET.y - 26); else g.drawImage(weave(), Math.round(BASKET.x - 28), Math.round(BASKET.y - 22));
    } });
  };
  let start = null;
  F.tap = function (wx, wy, view){
    const w = on() && now(), at = w && typeof w.at === 'function' && w.at(), who = at && at.r === 17 && (S().story.arc ? newest() : bySp(step().sp));
    if (who && Math.hypot(wx - at.x, wy - at.y) < 17){ const p = G.pets.get(who.id); M.sfx('tap'); voice(who, 'need'); G.walkTo(p.x + (G.me.x < p.x ? -14 : 14), p.y, () => { G.me.dir = G.me.x < p.x ? 'right' : 'left'; G.pet(who.id); }); return true; } // the one they were asked to tap, whoever else stands near
    if (!on() || view !== 'yard' || S().story.arc !== 0 || Math.abs(wx - BASKET.x) > 32 || wy > BASKET.y + 5 || wy < BASKET.y - 36) return false;
    if (!seen('walk')) finish('walk');
    if (!Z.waiting(S())){ G.toast(S().first.met.length === 5 ? 'Empty! Everyone is out.' : 'One at a time. ' + (bySp(step().sp) ? name(bySp(step().sp)) : 'Somebody') + ' needs you first.'); return true; }
    M.sfx('tap'); G.walkTo(BASKET.x + 40, BASKET.y, meetNext); return true;
  };
  async function meetNext(){
    if (intro || !Z.waiting(S())) return; intro = true; G.me.dir = 'left'; hide();
    try {
      const r = await say({ type: 'first', do: 'meet' }), a = r && S().animals.find(x => x.id === r.id); if (!a) return;
      const p = G.pets.get(a.id); if (p) Object.assign(p, { x: BASKET.x + 18, y: BASKET.y + 30, tx: BASKET.x + 18, ty: BASKET.y + 30, wait: 5, path: null, act: null, face: 1 });
      const f = FIVE[a.sp]; meetCard(a, { title: 'Meet ' + f.a, from: f.from, says: f.says, wrong: f.wrong, help: f.help, sign: f.sign, need: f.need, pips: true, go: f.do, then: () => { if (S().first.met.length > 2) G.pet(a.id); } });
    } finally { intro = false; }
  }

  // ---------- introductions ----------
  function pips(p){
    const row = document.createElement('div'); row.className = 'pips'; row.setAttribute('aria-label', S().first.met.length + ' of 5 met');
    for (const st of Z.ARCS[0].steps) if (st.sp){ const s = document.createElement('span'), a = bySp(st.sp); if (a){ s.className = 'on'; s.appendChild(G.pic(a.genes, 0, 28)); } else s.textContent = '?'; row.appendChild(s); }
    p.insertBefore(row, p.querySelector('.btn.primary'));
  }
  function meetCard(a, o){
    const p = G.sheet(`<div class="meet"><div class="head"><span class="muted">${G.esc(o.from)}</span><button class="x" data-close aria-label="Close">&times;</button></div><h2>${G.esc(o.title)}</h2>
      <div class="face"></div><div class="says">\u201C${G.esc(o.says)}\u201D</div>
      <div class="facts"><div><span class="ic"></span><span><b>What is wrong</b>${G.esc(o.wrong)}</span></div><div><span class="ic">${o.sign}</span><span><b>What helps</b>${G.esc(o.help)}</span></div></div>
      <button class="btn primary" type="button" id="meetGo">${G.esc(o.go)}</button>${o.back ? '<div class="chips" style="justify-content:center"><button class="btn sm" type="button" id="meetBack">Back to the rescue board</button></div>' : ''}</div>`, 'meet');
    const face = p.querySelector('.face'); face.appendChild(root.ZooHD ? root.ZooHD.portrait(a.genes, a.stage, 156, { mood: { sick: 'fever', hungry: 'hungry', dirty: 'embarrassed', happy: 'happy', lonely: 'lonely', love: 'lonely', sleepy: 'tired', sad: 'low' }[o.need] || 'sad', mud: o.need === 'dirty', on: () => voice(a, o.need === 'happy' ? 'hello' : 'need') }) : G.pic(a.genes, a.stage, 144, o.need !== 'happy' && o.need !== 'dirty')); if (o.need === 'dirty') face.appendChild(mud(a)); if (o.need !== 'happy') face.appendChild(N.tag(o.need, 44));
    p.querySelector('.facts .ic').appendChild(o.need === 'happy' ? document.createTextNode('?') : N.tag(o.need, 30));
    if (o.pips) pips(p.querySelector('.meet'));
    if (root.ZooChat) root.ZooChat.say(p.querySelector('.says'), '\u201C' + o.says + '\u201D', a);
    M.sfx('open'); voice(a, 'hello'); if (o.need !== 'happy') setTimeout(() => { if (G.open() === 'meet') voice(a, 'need'); }, 1300);
    p.querySelector('#meetGo').onclick = () => { M.unlock(); M.sfx('tap'); G.close(); if (o.then) o.then(); };
    const b = p.querySelector('#meetBack'); if (b) b.onclick = () => { M.sfx('tap'); G.PANELS.rescue(); };
  }
  // brown blots on the animal itself, in its own pixels
  function mud(a){
    if (root.ZooHD) return document.createComment('mud'); // drawn on the animal itself (face, below)
    const im = root.ZooHD ? null : A.animal(a.genes, a.stage, 0, false), d = im && im.getContext('2d').getImageData(0, 0, 32, 32).data, c = document.createElement('canvas'), g = c.getContext('2d'), r = Z.rng('mud'); c.width = c.height = 32; c.className = 'mud'; c.setAttribute('aria-hidden', 'true');
    for (let n = 0, i = 0; n < 11 && i < 400; i++){ const x = 3 + Math.floor(r() * 26), y = 5 + Math.floor(r() * 24); if (!d[(y * 32 + x) * 4 + 3] || !d[((y + 2) * 32 + x + 1) * 4 + 3]) continue; n++; const w = 2 + Math.floor(r() * 3); g.fillStyle = '#8a6040'; g.fillRect(x, y, w, 2); g.fillRect(x + 1, y - 1, w - 1, 4); g.fillStyle = '#6f4a30'; g.fillRect(x + 1, y + 1, w - 1, 1); }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); return c;
  }
  // from the rescue board: the same, for any animal
  const HELP = { sick: ['It has caught a cold.', 'Medicine. It does not hurt.', '&#128138;'], hungry: ['Very hungry.', 'A meal. Its favourites have a star.', '&#127822;'], dirty: ['Covered in mud.', 'A warm bath.', '&#129532;'], sad: ['Lonely.', 'Play with it, and cuddle it.', '&#129303;'] };
  F.arrived = async function (e){
    await wait(300); for (let i = 0; i < 40 && (G.busy() || Sc.active()); i++) await wait(150);
    const a = S().animals.find(x => x.id === e.id); if (!a) return; const m = N.of(a)[0] || 'sad', need = HELP[m] ? m : 'sad', h = HELP[need], s = Z.BY_SP[a.sp];
    meetCard(a, { title: 'Meet ' + e.kind, from: s ? s.home : 'Somebody new.', says: Z.lineOf(a), wrong: h[0], help: h[1], sign: h[2], need, go: 'Look after ' + e.kind, back: G.board().some(b => !b.taken), then: () => { if (G.view() !== a.where) G.go(a.where); const p = G.pets.get(a.id); if (p && a.where === 'yard') Object.assign(p, { x: G.me.x + 16, y: G.me.y + 8, tx: G.me.x + 16, ty: G.me.y + 8, wait: 6, path: null, act: null }); if (!on() || seen('favourite')) G.pet(a.id); } });
  };

  // ---------- it worked ----------
  F.did = function (a, old){
    if (!/^(first|seen|skip)$/.test(a.type)) acts++;
    if (!on() || !old || !old.story || old.story.arc !== 0 || old.story.step === S().story.step && S().story.arc === 0) return;
    const st = Z.ARCS[0].steps[old.story.step]; if (!st || !st.sp) return;
    const x = old.animals.find(q => q.sp === st.sp); if (x) better(st.sp, x);
  };
  async function better(sp, old){
    intro = true; hide(); await wait(900); intro = false;
    const a = bySp(sp), f = FIVE[sp]; if (!a || Sc.active()) return;
    const last = S().first.met.length === 5, next = last ? 'Now for a bed' : 'See who is next';
    const p = G.sheet(`<div class="meet"><h2>${G.esc(name(a))} ${G.esc(f.better)}</h2><div class="face glad"><i>&#10084;</i><i>&#10084;</i><i>&#10084;</i></div><div class="says">\u201C${G.esc(f.thanks)}\u201D</div>
      ${f.bar ? G.bar(f.bar[1], old[f.bar[0]]) : ''}
      ${a.name ? '' : `<form class="field" id="betterName"><input maxlength="16" placeholder="Give it a name" aria-label="Name" autocomplete="off"><button class="btn mint">Save</button></form>`}
      <button class="btn primary" type="button" id="betterGo" style="margin-top:14px">${next}</button></div>`, 'better');
    { const e = root.ZooHD ? root.ZooHD.portrait(a.genes, 0, 156, { mood: 'happy', on: () => voice(a, 'happy') }) : G.pic(a.genes, 0, 144); p.querySelector('.face').prepend(e); if (e.react) e.react('love'); } pips(p.querySelector('.meet'));
    if (root.ZooChat) root.ZooChat.say(p.querySelector('.says'), '\u201C' + f.thanks + '\u201D', a);
    M.sfx('love'); voice(a, 'happy');
    if (f.bar) requestAnimationFrame(() => setTimeout(() => { const v = Math.round(a[f.bar[0]]), b = p.querySelector('.bar'); if (!b) return; const i = b.querySelector('.fill'); i.style.width = v + '%'; i.className = 'fill ' + (v < 25 ? 'low' : v < 55 ? 'mid' : ''); b.lastElementChild.textContent = v; }, 350));
    const form = p.querySelector('#betterName'), save = async () => { const v = form && form.querySelector('input').value.trim(); if (!v) return true; const r = await say({ type: 'name', id: a.id, name: v }); if (r){ M.sfx('love'); p.querySelector('h2').textContent = name(bySp(sp)) + ' ' + f.better; form.remove(); } return !!r; };
    if (form) form.onsubmit = e => { e.preventDefault(); save(); };
    p.querySelector('#betterGo').onclick = async () => { M.unlock(); if (form && form.isConnected && !await save()) return; M.sfx('tap'); G.close(); };
  }
  function daily(){
    if (G.open() === 'daily') return;
    const p = G.sheet(`<div class="head"><h2>You know how it works!</h2></div><p>They get hungry, muddy and lonely while you are away. A quick look once a day keeps everyone well.</p>
      <ol class="howsteps"><li><span class="em">&#128062;</span><span>Help whoever has a picture over their head.</span></li><li><span class="em">&#127873;</span><span>Open the gift in the menu.</span></li><li><span class="em">&#128203;</span><span>See who needs a home today.</span></li><li><span class="em">&#127880;</span><span>Play a game or two.</span></li></ol>
      <p class="muted">What to do next is always at the top. How to play is in the menu.</p><div class="chips"><button class="btn primary" type="button" id="dailyGo" style="flex:1">Off we go</button></div>`, 'daily');
    p.querySelector('#dailyGo').onclick = () => { M.sfx('sparkle'); G.close(); finish('daily'); };
  }

  // ---------- skipping ----------
  function skip(){
    const early = S().story.arc === 0 && S().first.met.length < 5;
    const p = G.sheet(`<div class="head"><h2>Skip being shown round?</h2><button class="x" data-close aria-label="Close">&times;</button></div><p>${early ? 'Everyone comes out of the basket at once, and every button is there. ' : 'Every button is there at once. '}How to play stays in the menu.</p><div class="chips"><button class="btn primary" type="button" data-close>Keep showing me</button><button class="btn" type="button" id="skipGo">Skip</button></div>`, 'skip');
    p.querySelector('#skipGo').onclick = async () => { G.close(); hide(); if (await say({ type: 'first', do: 'done' })) G.toast('All yours! Help whoever has a picture over their head.'); };
  }

  // ---------- on the panels ----------
  F.menu = function (p, admin, trying){
    const row = p.querySelector('.chips'); if (!row) return;
    const add = (box, html, f, id) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; if (id) b.id = id; b.innerHTML = html; b.onclick = f; box.appendChild(b); return b; };
    add(row, '&#10067; How to play', () => { M.sfx('open'); help(); }, 'howOpen');
    if (trying) add(row, 'Leave practice', leave);
    else if (admin){ const h = p.querySelector('#grant'); if (h){ const d = document.createElement('div'); d.innerHTML = '<h3>The start, as a new player</h3><p class="muted">A practice zoo that begins from nothing. Yours stays as it is.</p><div class="chips"></div>'; (p.querySelector('#adminBox') || p).appendChild(d); add(d.querySelector('.chips'), 'Try the start', () => { root.location.hash = '#try'; root.location.reload(); }, 'tryStart'); } }
  };
  const leave = () => { root.history.replaceState(null, '', root.location.pathname); root.location.reload(); };
  // everything there is to know, on one page, for anyone at any time
  function help(){
    const needs = [['hungry', 'Hungry', 'Feed them. Stars are favourites.'], ['dirty', 'Muddy', 'Give them a bath.'], ['sad', 'Lonely', 'Play, or cuddle.'], ['sick', 'Poorly', 'Give medicine.']];
    const p = Ho.box(`<div class="head"><h2>How to play</h2><button class="x" type="button" data-shut aria-label="Close">&times;</button></div>
      <p>Tap an animal to look after it. Tap the ground to walk. What to do next is at the top.</p><h3>What the pictures mean</h3><ul class="howsteps">${needs.map(n => `<li data-n="${n[0]}"><span>${n[1]}<small>${n[2]}</small></span></li>`).join('')}</ul>
      <h3>Growing up</h3><p>Care, time and a good mood turn a baby into a teen, and a teen into a grown-up. </p>
      <h3>When you are away</h3><p>Stay away as long as you like. They get hungry and a bit sad, and that is all: nobody is ever lost. One meal and one game, and they are themselves again.</p>
      <h3>Wishes</h3><p>A thought cloud is a wish. Tap the animal to grant it, for extra hearts.</p>
      <h3>The games</h3><div class="howgames">${Object.keys(Ho.games).map(id => `<button type="button" data-how="${id}"><canvas width="48" height="32"></canvas>${G.esc(Z.MINI.games[id].name)}</button>`).join('')}</div>
      <div class="chips" style="margin-top:16px"><button class="btn primary" type="button" id="helpTour">${on() ? 'Skip being shown round' : 'Show me round'}</button></div>`);
    p.querySelectorAll('[data-n]').forEach(l => l.prepend(N.tag(l.dataset.n, 30)));
    p.querySelectorAll('[data-how]').forEach(b => { root.ZooMini.picture(b.dataset.how, b.querySelector('canvas')); b.onclick = () => { M.sfx('open'); Ho.show(b.dataset.how); }; });
    p.querySelector('#helpTour').onclick = () => { Ho.close(); G.close(); if (on()) return skip(); if (G.view() !== 'yard') G.go('yard'); replay = TOUR.filter(id => { const q = LESSONS.find(l => l.id === id).at(); return typeof q !== 'string' || $(q); }); tickle(); };
  }
  F.on = on; F.help = help; F.now = () => G && S() ? now() : null; F.basket = BASKET; // for tests

  F.attach = function (tools){
    G = tools; make(); setInterval(tickle, 150);
    if (/^#try\b/.test(root.location.hash)){ const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm trybar'; b.textContent = 'Practice zoo: leave'; b.onclick = leave; document.body.appendChild(b); }
  };
  root.ZooFirst = F;
})(typeof self !== 'undefined' ? self : this);
