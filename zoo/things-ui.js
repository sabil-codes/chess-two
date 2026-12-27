// The page's side of zoo/things.js: the cupboard button and its four corners (the wardrobe, dressing up the animals, the
// kitchen, the vet), and the extra buttons on an animal's card. The server decides every change; this asks and shows.
//   ZooThingsUI.attach(api)   once, from game.js: {state, act, busy, toast, sheet, esc, pic, pet, close, PANELS, go, view}
//   ZooThingsUI.sync()        after every answer from the server: dresses the keeper
//   ZooThingsUI.pet(a, p)     adds to an animal's card (p) once it is open
//   ZooThingsUI.tap(x, y, tx, ty, me)   a tap on the kitchen, the vet corner or the keeper; true if it was one
(function (root){
  'use strict';
  const U = {}, Z = root.ZooSim, A = root.ZooArt, M = root.ZooMusic, X = root.ZooThingsArt, K = root.ZooKeeper, H = Z.Things;
  let G = null, esc = String;
  const $ = q => document.querySelector(q), all = (q, f) => document.querySelectorAll(q).forEach(f);
  const S = () => G.state(), alive = () => S().animals.filter(a => a.alive), find = id => S().animals.find(a => a.id === id);
  const nameOf = a => a.name || Z.kindName(a), noun = a => esc(nameOf(a));
  const head = (title, right = '') => `<div class="head"><h2>${title}</h2>${right}<button class="x" data-close aria-label="Close">&times;</button></div>`;
  const hearts = () => `<span class="hearts"><span class="heart">&#10084;</span> ${S().hearts}</span>`;
  const cost = n => `&#10084; ${n}`;
  const icon = (id, size = 48) => { if (root.ZooCrisp){ const f = root.ZooCrisp.fit(X.pic(id), size); f.className = 'th-ic'; return f; } const c = document.createElement('canvas'), s = X.pic(id); c.width = c.height = 16; c.getContext('2d').drawImage(s, 0, 0); c.className = 'th-ic'; c.style.width = c.style.height = size + 'px'; return c; };
  const icons = size => all('[data-ic]', s => s.replaceWith(icon(s.dataset.ic, +s.dataset.size || size)));
  // one thing at a time: the page drops a call made while another is on its way
  const ask = (a, quiet = true) => G.act(a, quiet);
  // the panel is written anew after every answer: keep the row of animals where it was scrolled to
  function panel(html, name){
    const old = $('.th-who'), was = old && $('#panel').dataset.th === name ? old.scrollLeft : null, p = G.sheet(html, name);
    p.dataset.th = name; const row = $('.th-who');
    if (row){ if (was != null) row.scrollLeft = was; else { const b = row.querySelector('.on'); if (b) row.scrollLeft = b.offsetLeft - row.clientWidth / 2 + 34; } }
    return p;
  }

  // ---------- the cupboard ----------
  const due = () => alive().filter(a => !a.sick && H.examDue(a, S().last)).length, ill = () => alive().filter(a => a.sick);
  const portions = () => Object.values(S().things.dishes).reduce((x, y) => x + y, 0);
  function cupboard(){
    const n = ill().length, p = portions();
    panel(`${head('The cupboard', hearts())}
      <div class="th-hub">
        <button data-to="wardrobe"><span id="thMe"></span><b>Wardrobe</b><span>What you wear</span></button>
        <button data-to="dressup"><span id="thPet"></span><b>Dress up</b><span>Bows, hats and scarves</span></button>
        <button data-to="kitchen"><span data-ic="porridge"></span><b>Kitchen</b><span>${p ? p + ' portion' + (p > 1 ? 's' : '') + ' ready' : 'Cook something nice'}</span></button>
        <button data-to="vet"><span data-ic="listen"></span><b>Vet corner</b><span class="${n ? 'bad' : ''}">${n ? n + (n > 1 ? ' are' : ' is') + ' poorly' : due() ? 'Check-ups are due' : 'All checked today'}</span></button>
      </div>`, 'cupboard');
    icons(64); $('#thMe').replaceWith(keeperPic(S().things.on, 64));
    const a = alive().find(x => x.genes.wear) || alive()[0]; $('#thPet').replaceWith(a ? sprite(a.genes, a.stage, 64) : icon('sticker', 64));
    all('[data-to]', b => b.onclick = () => { M.sfx('open'); G.PANELS[b.dataset.to](); });
  }
  function keeperPic(on, size){
    const f = K.frame('down', 'stand', { outfit: X.outfit(on) }), k = f.lw ? 4 : 1, c = document.createElement('canvas'); c.width = 32 * k; c.height = 37 * k; const g = c.getContext('2d'); if (f.lw){ g.imageSmoothingEnabled = false; g.scale(k, k); g.drawImage(f, 16 - K.AX, 0, f.lw, f.lh); c.className = 'th-ic'; c.style.height = size + 'px'; c.style.width = Math.round(size * 32 / 37) + 'px'; return c; } // world
    g.drawImage(K.frame('down', 'stand', { outfit: X.outfit(on) }), 16 - K.AX, 0); c.className = 'th-ic'; c.style.height = size + 'px'; c.style.width = Math.round(size * 32 / 37) + 'px'; return c;
  }
  function sprite(genes, stage, size){ if (root.ZooHD) return root.ZooHD.pic(genes, stage, size, { plain: true }); const c = document.createElement('canvas'); c.width = c.height = 32; c.getContext('2d').drawImage(A.animal(genes, stage, 0, false), 0, 0); c.className = 'th-ic'; c.style.width = c.style.height = size + 'px'; return c; }

  // ---------- the keeper's wardrobe ----------
  const TABS = { jacket: 'Jackets', hat: 'Hats', shoes: 'Shoes' };
  function wardrobe(again, tab){
    const t = S().things; tab = wardrobe.tab = tab || wardrobe.tab || 'jacket';
    const list = H.CLOTHES.filter(c => c.slot === tab), on = t.on[tab];
    const card = c => {
      const have = t.have.includes(c.id), ok = H.earned(S(), c), wearing = on === c.id;
      const b = wearing ? (tab === 'hat' ? `<button class="btn" data-off>Take off</button>` : '<span class="mood">Wearing</span>') : have ? `<button class="btn primary" data-wear="${c.id}">Wear</button>`
        : c.need ? (ok ? `<button class="btn primary" data-get="${c.id}">It\u2019s yours!</button>` : `<span class="muted">${esc(c.need.text)}<br><b>${Math.min(S().stats[c.need.stat] || 0, c.need.n)} of ${c.need.n}</b></span>`)
        : `<button class="btn ${S().hearts >= c.price ? 'primary' : ''}" data-get="${c.id}" ${S().hearts >= c.price ? '' : 'disabled'}>${cost(c.price)}</button>`;
      return `<div class="card ${wearing ? 'th-on' : ''}"><span data-k="${c.id}"></span><b>${esc(c.name)}</b><span class="muted">${esc(c.note)}</span>${b}</div>`;
    };
    panel(`${head('Your wardrobe', hearts())}<canvas id="thFace" width="720" height="400" aria-label="How you look"></canvas>
      <div class="tabs">${Object.entries(TABS).map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="grid">${list.map(card).join('')}</div>`, 'wardrobe');
    mirror();
    all('[data-k]', s => s.replaceWith(keeperPic(Object.assign({}, t.on, { [tab]: s.dataset.k }), 96)));
    all('[data-tab]', b => b.onclick = () => { M.sfx('tap'); wardrobe(false, b.dataset.tab); });
    all('[data-wear]', b => b.onclick = async () => { if (await ask({ type: 'things-dress', slot: tab, item: b.dataset.wear })) M.sfx('love'); });
    all('[data-off]', b => b.onclick = () => ask({ type: 'things-dress', slot: tab, item: null }));
    all('[data-get]', b => b.onclick = async () => { const id = b.dataset.get; if (await ask({ type: 'things-clothes', item: id })){ M.sfx('coin'); await ask({ type: 'things-dress', slot: tab, item: id }); } });
  }
  // the painted portrait and the pixel keeper side by side, turning round slowly
  let raf = 0, drawn = 0;
  function mirror(){
    cancelAnimationFrame(raf);
    const c = $('#thFace'); if (!c) return; const g = c.getContext('2d');
    const draw = now => {
      if (!c.isConnected || $('#sheet').hidden) return; raf = requestAnimationFrame(draw);
      if (now - drawn < 80) return; drawn = now; const t = root.ZooSettings && root.ZooSettings.calm() ? 0 : now / 1000; // less movement: standing still
      // a dozen pictures a second is plenty, and kind to an old phone
      g.setTransform(2, 0, 0, 2, 0, 0); g.imageSmoothingEnabled = true; const sky = g.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, '#ffe5ec'); sky.addColorStop(1, '#fff6e0'); g.fillStyle = sky; g.fillRect(0, 0, 360, 200);
      g.fillStyle = '#bfe6b0'; g.beginPath(); g.ellipse(268, 196, 120, 40, 0, 0, 7); g.fill();
      root.ZooScenes.portrait(g, 104, 104, 0.42, 'smile', t);
      g.imageSmoothingEnabled = false; g.setTransform(10, 0, 0, 10, -60, -40); g.fillStyle = 'rgba(0,0,0,0.14)'; g.beginPath(); g.ellipse(60, 40, 8, 2, 0, 0, 7); g.fill();
      const dir = ['down', 'right', 'up', 'left'][Math.floor(t / 2.4) % 4]; K.draw(g, 60, 40, { dir, moving: t % 2.4 > 1.5, step: t * 5, t });
    };
    drawn = 0; raf = requestAnimationFrame(draw);
  }

  // ---------- dressing up an animal ----------
  const PARTS = { head: 'Head', neck: 'Neck', face: 'Glasses' };
  const who = id => `<div class="th-who" role="group" aria-label="Which animal">${alive().map(a => `<button data-w="${a.id}" class="${a.id === id ? 'on' : ''}" aria-pressed="${a.id === id}"><span data-pet="${a.id}"></span><span>${noun(a)}</span></button>`).join('')}</div>`;
  const pets = size => all('[data-pet]', s => { const a = find(+s.dataset.pet); if (a) s.replaceWith(sprite(a.genes, a.stage, size)); });
  const nobody = title => panel(`${head(title)}<p>There is nobody here yet. The rescue board has someone who needs a home.</p>`, 'cupboard');
  function dressup(again, id){
    if (id) dressup.id = id;
    const a = find(dressup.id) || alive()[0]; if (!a) return nobody('Dress up'); dressup.id = a.id;
    const slot = dressup.slot = dressup.slot || 'head', w = a.genes.wear || {};
    panel(`${head('Dress up', hearts())}${who(a.id)}
      <div class="th-stage"><span id="thBig"></span></div>
      <div class="tabs">${Object.entries(PARTS).map(([k, n]) => `<button data-tab="${k}" class="${k === slot ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="grid">${H.EXTRAS.filter(e => e.slot === slot).map(e => { const n = H.free(S(), e.id), on = w[slot] === e.id; return `<div class="card ${on ? 'th-on' : ''}"><span data-try="${e.id}"></span><b>${esc(e.name)}</b>${on ? '<button class="btn" data-off>Take off</button>' : n > 0 ? `<button class="btn primary" data-wear="${e.id}">Put on</button>` : `<button class="btn ${S().hearts >= e.price ? 'primary' : ''}" data-get="${e.id}" ${S().hearts >= e.price ? '' : 'disabled'}>${cost(e.price)}</button>`}${n > 1 || (n && on) ? `<span class="muted">${n} more in the drawer</span>` : ''}</div>`; }).join('')}</div>`, 'dressup');
    $('#thBig').replaceWith(sprite(a.genes, a.stage, 160)); pets(48);
    all('[data-try]', s => s.replaceWith(sprite(Object.assign({}, a.genes, { wear: Object.assign({}, w, { [slot]: s.dataset.try }) }), a.stage, 96)));
    all('[data-w]', b => b.onclick = () => { M.sfx('tap'); dressup(true, +b.dataset.w); });
    all('[data-tab]', b => b.onclick = () => { M.sfx('tap'); dressup.slot = b.dataset.tab; dressup(true); });
    const put = async item => { if (await ask({ type: 'things-wear', id: a.id, slot, item })) M.sfx(item ? 'love' : 'tap'); };
    all('[data-wear]', b => b.onclick = () => put(b.dataset.wear)); all('[data-off]', b => b.onclick = () => put(null));
    all('[data-get]', b => b.onclick = async () => { const id = b.dataset.get; if (await ask({ type: 'things-extra', item: id })){ M.sfx('coin'); await put(id); } });
  }

  // ---------- the kitchen ----------
  const short = r => H.missing(S(), r).reduce((n, m) => n + m.n * H.BY_GOOD[m.id].price, 0); // hearts for what a recipe still needs
  function kitchen(){
    const t = S().things, h = S().hearts;
    const uses = r => Object.entries(r.uses).map(([k, n]) => `<span class="${(t.goods[k] || 0) < n ? 'th-short' : ''}">${n} ${esc(H.BY_GOOD[k].name.toLowerCase())}</span>`).join(', ');
    const button = r => !t.recipes.includes(r.id) ? `<button class="btn sm ${h >= r.price ? 'primary' : ''}" data-learn="${r.id}" ${h >= r.price ? '' : 'disabled'}>Learn ${cost(r.price)}</button>`
      : `${short(r) ? `<button class="btn sm" data-fetch="${r.id}" ${h >= short(r) ? '' : 'disabled'} aria-label="Buy what is missing for ${short(r)} hearts">Buy it ${cost(short(r))}</button>` : `<button class="btn sm mint" data-cook="${r.id}">Cook ${H.PORTIONS}</button>`}${t.dishes[r.id] ? `<button class="btn sm primary" data-serve="${r.id}">Serve (${t.dishes[r.id]})</button>` : ''}`;
    panel(`${head('The kitchen', hearts())}
      <p class="muted">A home-cooked meal fills them up more, and keeps them full for longer. Fresh food from the garden is always free.</p>
      <h3>The pantry shelf</h3><div class="th-shelf">${H.GOODS.map(g => `<div><span data-ic="${g.id}"></span><b>${t.goods[g.id] || 0}</b><span>${esc(g.name)}</span><button class="btn sm ${h >= g.price ? 'primary' : ''}" data-buy="${g.id}" ${h >= g.price ? '' : 'disabled'} aria-label="Buy ${esc(g.name.toLowerCase())} for ${g.price} hearts">${cost(g.price)}</button></div>`).join('')}</div>
      <h3>Recipes</h3><div class="list">${H.RECIPES.map(r => `<div class="row th-rec"><span data-ic="${r.id}" data-size="52"></span><span class="t"><b>${esc(r.name)}</b><span>${uses(r)}, and ${esc(r.fresh)}</span><span>${esc(r.note)}</span></span><span class="th-do">${button(r)}</span></div>`).join('')}</div>`, 'kitchen');
    icons(44);
    all('[data-buy]', b => b.onclick = async () => { if (await ask({ type: 'things-stock', item: b.dataset.buy, n: 1 })) M.sfx('coin'); });
    all('[data-fetch]', b => b.onclick = async () => { let ok = true; for (const m of H.missing(S(), H.BY_RECIPE[b.dataset.fetch])) ok = ok && await ask({ type: 'things-stock', item: m.id, n: m.n }); if (ok) M.sfx('coin'); });
    all('[data-learn]', b => b.onclick = async () => { const r = H.BY_RECIPE[b.dataset.learn]; if (await ask({ type: 'things-learn', item: r.id })){ M.sfx('coin'); G.toast('You can make ' + r.name.toLowerCase() + ' now!'); } });
    all('[data-cook]', b => b.onclick = async () => { const r = H.BY_RECIPE[b.dataset.cook]; if (await ask({ type: 'things-cook', item: r.id })){ M.sfx('yum'); G.toast(r.name + ' for ' + H.PORTIONS + '. It smells wonderful.'); } });
    all('[data-serve]', b => b.onclick = () => { M.sfx('open'); serve(false, b.dataset.serve); });
  }
  function serve(again, dish){
    dish = serve.dish = dish || serve.dish; const r = H.BY_RECIPE[dish], n = S().things.dishes[dish] || 0; if (!r || !n) return kitchen();
    const list = alive().sort((x, y) => x.food - y.food);
    panel(`${head(esc(r.name) + ' for...', `<span class="mood">${n} left</span>`)}<div class="list">${list.map(a => `<button class="row" data-eat="${a.id}" ${a.food >= 95 ? 'disabled' : ''}><span data-pet="${a.id}"></span><span class="t"><b>${noun(a)}${H.loves(Z.likesOf(a), r) ? ' <span class="heart">&#10084;</span>' : ''}</b><span>${a.food >= 95 ? 'Full to the brim' : 'Food ' + Math.round(a.food) + ' of 100'}</span></span></button>`).join('')}</div><p class="muted"><span class="heart">&#10084;</span> marks who will love it.</p><div class="chips"><button class="btn" id="thBack">Back to the kitchen</button></div>`, 'serve');
    pets(52); $('#thBack').onclick = () => { M.sfx('tap'); kitchen(); };
    all('[data-eat]', b => b.onclick = async () => { const a = find(+b.dataset.eat), j = await ask({ type: 'things-serve', id: a.id, dish }, false); if (j) G.toast(j.loved ? nameOf(a) + ' licked the bowl. And the table.' : nameOf(a) + ' ate it all up.'); });
  }

  // ---------- the vet corner ----------
  const DOTS = { warm: 'Thermometer', listen: 'Listen', look: 'Look closely' };
  function vet(){
    const list = alive().sort((x, y) => (y.sick - x.sick) || (H.examDue(y, S().last) - H.examDue(x, S().last)));
    if (!list.length) return nobody('The vet corner');
    panel(`${head('The vet corner')}<p class="muted">Anyone who feels poorly comes first. Everybody else can have a check-up once a day, and nobody checked today can catch a cold.</p>
      <div class="list">${list.map(a => { const d = H.examDue(a, S().last); return `<button class="row" data-x="${a.id}"><span data-pet="${a.id}"></span><span class="t"><b>${noun(a)}</b><span class="${a.sick ? 'bad' : ''}">${a.sick ? 'Poorly. Find out why' : d ? 'Ready for a check-up' : 'Checked today'}</span></span>${!a.sick && !d ? '<span data-ic="sticker" data-size="32"></span>' : ''}</button>`; }).join('')}</div>`, 'vet');
    pets(52); icons(32); all('[data-x]', b => b.onclick = () => { M.sfx('open'); exam(false, +b.dataset.x); }); if (root.ZooDocUI) root.ZooDocUI.link(document.querySelector('#panel')); // doctor
  }
  // the medicine game (zoo/mini-medicine.js), when it is there, follows a cure: already better, so stopping halfway does no harm
  const game = () => !!(root.ZooMini && root.ZooMini.start && Z.MINI && Z.MINI.games.medicine);
  function exam(again, id){
    if (id && id !== exam.id || !again){ exam.id = id || exam.id; exam.found = {}; exam.said = ''; exam.done = exam.cured = false; }
    const a = find(exam.id); if (!a) return vet();
    const f = exam.found, tools = Object.keys(DOTS), n = Object.keys(f).length, sick = a.sick && H.BY_ILL[H.illOf(S(), a)], due = H.examDue(a, S().last);
    const line = exam.done ? exam.said : exam.said || (sick ? 'Something is not right. Try the tools, then pick a cure.' : due ? 'Let us have a look at you. Three little checks.' : 'All checked for today. Shiny, warm and well.');
    panel(`${head(noun(a))}
      <div class="th-exam"><div class="th-bench"><span id="thBig"></span>${exam.done || (!sick && !due) ? '<span class="th-got"><span data-ic="sticker"></span></span>' : ''}</div><p class="th-say" role="status">${esc(line)}</p></div>
      ${exam.done || (!sick && !due) ? `<div class="chips">${exam.done && exam.cured && game() ? '<button class="btn primary" id="thGame">Play the little clinic</button>' : ''}<button class="btn" id="thNext">Who is next?</button><button class="btn" id="thPetBtn">Back to ${noun(a)}</button></div>`
        : `<div class="th-tools">${tools.map(k => `<button data-tool="${k}" class="${f[k] ? 'on' : ''}"><span data-ic="${k}"></span><b>${DOTS[k]}</b></button>`).join('')}</div>
        ${n ? `<ul class="th-clues">${tools.filter(k => f[k]).map(k => `<li>${esc(f[k])}</li>`).join('')}</ul>` : ''}
        ${sick ? (n ? `<h3>What will help?</h3><div class="th-cures">${H.CURES.map(c => `<button data-cure="${c.id}"><span data-ic="${c.id}"></span><span>${esc(c.name)}</span></button>`).join('')}</div>` : '')
          : `<div class="chips"><button class="btn primary" id="thDone" ${n < 3 ? 'disabled' : ''}>${n < 3 ? (3 - n) + ' to go' : 'All done! Give a sticker'}</button></div>`}`}`, 'exam');
    $('#thBig').replaceWith(sprite(a.genes, a.stage, 128)); icons(44);
    const play = $('#thGame'); if (play) play.onclick = () => { M.unlock(); G.close(); root.ZooMini.start('medicine', a.id); };
    const next = $('#thNext'); if (next){ next.onclick = () => { M.sfx('tap'); vet(); }; $('#thPetBtn').onclick = () => G.pet(a.id); }
    all('[data-tool]', b => b.onclick = () => { const k = b.dataset.tool, w = H.WELL[k]; f[k] = sick ? sick[k] : w[(a.id + Math.floor(S().last / Z.DAY)) % w.length]; exam.said = f[k]; M.sfx(k === 'listen' ? 'step' : 'tap'); exam(true); });
    const fin = $('#thDone'); if (fin) fin.onclick = async () => { exam.said = nameOf(a) + ' was very good, and gets a sticker.'; exam.done = true; if (!await ask({ type: 'things-exam', id: a.id }, false)){ exam.done = false; exam.said = ''; exam(true); } };
    all('[data-cure]', b => b.onclick = async () => {
      const c = H.BY_CURE[b.dataset.cure], ok = sick && sick.cure === c.id; // only for the words: the server decides
      exam.said = ok ? sick.name + '! ' + c.name + ' was just right. ' + nameOf(a) + ' feels better already.' : c.name + ' was nice, but it is something else. Look at the clues again.'; exam.done = exam.cured = ok;
      const j = await ask({ type: 'things-cure', id: a.id, cure: c.id }, false);
      if (!j){ exam.done = exam.cured = false; exam.said = ''; exam(true); }
    });
  }

  // ---------- on an animal's card ----------
  U.pet = function (a, p){
    if (!G) return; const acts = p.querySelector('.acts'), foods = p.querySelector('#foods .chips'); if (!acts) return;
    const add = (label, sign, f, need) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn th-act' + (need ? ' need' : ''); b.innerHTML = `<i>${sign}</i>${label}`; b.onclick = f; acts.insertBefore(b, acts.querySelector('.mini-pet')); };
    add(a.sick ? 'See the vet' : 'Check-up', '&#129658;', () => { M.sfx('open'); exam(false, a.id); }, a.sick);
    add('Dress up', '&#127872;', () => { M.sfx('open'); dressup(false, a.id); });
    if (a.snug > S().last){ const m = p.querySelector('.who .mood'); if (m) m.insertAdjacentHTML('afterend', ' <span class="mood th-warm">Tummy full of home cooking</span>'); }
    const likes = Z.likesOf(a);
    if (foods) for (const r of H.RECIPES){ const n = S().things.dishes[r.id]; if (!n) continue;
      const b = document.createElement('button'), y = H.loves(likes, r); b.type = 'button'; b.className = 'chip' + (y ? ' fav' : ''); b.append(icon(r.id, 20), (y ? ' \u2605 ' : ' ') + r.name + ' \u00D7' + n);
      b.onclick = async () => { await ask({ type: 'things-serve', id: a.id, dish: r.id }, false); }; foods.prepend(b); }
  };

  // ---------- taps in the world ----------
  U.tap = function (wx, wy, tx, ty, me){
    if (!G || visiting()) return false;
    if (G.view() === 'house') for (const p of root.ZooBuild.things()) if ((p.item === 'kitchen' || p.item === 'vetdesk') && tx >= p.x && tx < p.x + p.w && ty >= p.y && ty < p.y + p.h) /* house */{ M.sfx('open'); (p.item === 'kitchen' ? kitchen : vet)(); return true; }
    if (Math.abs(wx - me.x) < 10 && wy < me.y && wy > me.y - 27 && !me.path.length){ M.sfx('open'); wardrobe(); return true; }
    return false;
  };
  const visiting = () => document.body.classList.contains('visiting'); // looking round somebody else's zoo: own clothes, hands off
  U.sync = function (){ if (G && !visiting() && S() && S().things) X.wear(S().things.on); };
  U.attach = function (api){
    G = api; esc = api.esc; Object.assign(G.PANELS, { cupboard, wardrobe, dressup, kitchen, serve, vet, exam });
    const b = document.createElement('button'); b.type = 'button'; b.className = 'th-open home-only'; b.id = 'thOpen'; b.innerHTML = '<i>&#129530;</i><span>Cupboard</span>';
    b.onclick = () => { M.unlock(); M.sfx('open'); cupboard(); }; document.body.appendChild(b);
  };
  root.ZooThingsUI = U;
})(typeof self !== 'undefined' ? self : this);
