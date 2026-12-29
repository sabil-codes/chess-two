// The animals' own pages: a menu of everyone who lives here, a page for each with a big living picture, how it grows up, and a
// book of all forty kinds. zoo/game.js owns the care card (showPet) and asks this file for the parts round it.
//   ZooAlbum.attach(tools)         what the page lends: state, esc, act, sheet, pic, PANELS, pet(id), find(animal), ...
//   ZooAlbum.top(a) / .rest(a)     the card's upper and lower part, as text        .mount(panel, a, again)   brings them to life
//   ZooAlbum.said(id, what)        something was done for it: the big picture shows how that felt
//   ZooAlbum.menu()  .kinds()      the two panels
(function (root){
  'use strict';
  const B = {}, Z = root.ZooSim, D = root.ZooHD, H = root.ZooHDParts, M = { sfx: k => root.ZooMusic && root.ZooMusic.sfx(k) }; let G = null, live = null; // live: {id, el, stage}: the big picture stays the same element while the card is written anew
  const S = () => G.state(), esc = s => G.esc(s), nameOf = a => a.name || Z.kindName(a), wide = () => root.innerWidth >= 700 && root.innerHeight > 560, big = () => root.innerHeight < 560 ? 150 : wide() ? 270 : Math.min(236, Math.round(root.innerHeight * 0.29));
  const asleep = a => { const L = root.ZooLivingView && root.ZooLivingView.live; return (a.nap || 0) > G.now() || !!(L && !G.away() && L.asleep(a.id)); };
  B.attach = t => { G = t; };

  // ---------- where it lives, painted behind the big picture ----------
  const LOOKS = { yard: ['#cfeeff', '#f3fbff', '#a9dc92', '#8ccb78'], house: ['#ffe9d6', '#fff6ea', '#f2c9a0', '#e5b384'], beach: ['#bfeaf7', '#f2fcff', '#f8e3b0', '#efd193'], forest: ['#cdebd2', '#f0faec', '#8cc083', '#6fa86d'], nursery: ['#e3dcfb', '#faf6ff', '#d3c3f1', '#bca9e4'], greenhouse: ['#d9f4e2', '#f7fff6', '#b2dca4', '#94c98a'], meadow: ['#3f4585', '#7a78b8', '#5d8f86', '#4a7a74'] };
  const PETALS = ['#ffb3c6', '#fff1b8', '#ffffff', '#d9c8ff'];
  // in the same dots as the animal in front of it: whole dots, flat colours, no gradients
  function scenery(where, w, h, K){
    const k = Math.min(3, root.devicePixelRatio || 1), c = document.createElement('canvas'), g = c.getContext('2d'), L = LOOKS[where] || LOOKS.yard, r = Z.rng('back:' + where), U = 100; c.width = Math.ceil(w * k / K); c.height = Math.ceil(h * k / K); c.className = 'alb-back'; c.style.imageRendering = 'pixelated';
    const s = c.height / U, W = c.width / s, R = Math.round, box = (x, y, a, b, f) => { g.fillStyle = f; const X = R(x * s), Y = R(y * s); g.fillRect(X, Y, Math.max(1, R((x + a) * s) - X), Math.max(1, R((y + b) * s) - Y)); };
    const oval = (x, y, a, b, f) => { g.fillStyle = f; const A = Math.max(0.5, a * s), B = Math.max(0.5, b * s), n = Math.max(1, R(B * 2)), Y = R(y * s - n / 2), X = R(x * s * 2) / 2; for (let j = 0; j < n; j++){ const v = (j + 0.5 - n / 2) / (n / 2), q = Math.max(1, R(A * 2 * Math.sqrt(1 - v * v))); g.fillRect(R(X - q / 2), Y + j, q, 1); } };
    const mixed = (p, q, u) => '#' + [1, 3, 5].map(i => R(H.mix(parseInt(p.slice(i, i + 2), 16), parseInt(q.slice(i, i + 2), 16), u)).toString(16).padStart(2, '0')).join(''), indoor = /house|nursery/.test(where), night = where === 'meadow';
    for (let i = 0; i < 5; i++) box(0, i * 15, W, 16, mixed(L[0], L[1], i / 4));
    if (indoor){ for (let x = -4; x < W; x += 15) box(x, 0, 6, 74, 'rgba(255,255,255,0.45)'); for (const x of [W * 0.14, W * 0.86]){ box(x - 11, 12, 22, 27, '#ffffff'); box(x - 8.6, 14.4, 17.2, 22.2, where === 'nursery' ? '#8d8bd6' : '#bfe6fb'); if (where === 'nursery') oval(x + 3.6, 20, 2.8, 2.8, '#fff3c2'); else oval(x - 3, 30, 5, 2.4, '#ffffff'); box(x - 0.8, 14, 1.6, 23, '#ffffff'); box(x - 12, 38, 24, 2, L[3]); } }
    else { oval(W * 0.84, 17, 12, 12, night ? 'rgba(255,246,210,0.16)' : 'rgba(255,250,214,0.6)'); oval(W * 0.84, 17, 9, 9, night ? '#fff6d2' : '#ffe89a'); if (night) for (let i = 0; i < 26; i++) box(r() * W, r() * 46, 0.5, 0.5, i % 3 ? '#c9cdf5' : '#ffffff'); else for (const [u, y, z] of [[0.16, 20, 1], [0.48, 11, 0.7], [0.7, 27, 0.8]]){ const all = [[0, 0, 5], [6, 1, 4], [-6, 1.4, 3.6], [1, 2.4, 6]]; for (const [a, b, d] of all) oval(W * u + a * z, y + b * z + 1.2, d * z * 1.3, d * z * 0.8, mixed(L[0], '#ffffff', 0.55)); for (const [a, b, d] of all) oval(W * u + a * z, y + b * z, d * z * 1.3, d * z * 0.8, '#ffffff'); } }
    if (where === 'beach'){ box(0, 48, W, 24, '#9adcf0'); box(0, 48, W, 1, '#c8eef8'); for (let i = 0; i < 9; i++) box(r() * W, 52 + r() * 16, 8, 0.6, '#d8f4fb'); }
    if (where === 'forest' || where === 'greenhouse' || where === 'yard' || night) for (let i = 0; i < 9; i++){ const x = (i + 0.2 + r() * 0.6) / 9 * W, z = 9 + r() * 7, y = 62 - r() * 4; if (where !== 'forest' && x > W * 0.3 && x < W * 0.7) continue; const f = night ? '#4a7a74' : i % 2 ? '#8fca85' : '#9fd694'; box(x - 1, y - 2, 2.4, 14, night ? '#3f5f73' : '#b48a63'); oval(x, y - z * 0.6, z * 0.8, z, mixed(f, '#3f6f6a', 0.22)); oval(x, y - z * 0.72, z * 0.74, z * 0.86, f); oval(x - z * 0.2, y - z * 1.05, z * 0.4, z * 0.36, mixed(f, '#ffffff', 0.25)); }
    for (let i = 0; i < c.width; i++){ const v = i / c.width * 2 - 1, y = R((indoor ? 74 : 66 + 8 * v * v) * s), one = Math.max(1, R(s)); g.fillStyle = mixed(L[2], '#ffffff', 0.28); g.fillRect(i, y, 1, one); g.fillStyle = L[2]; g.fillRect(i, y + one, 1, c.height); g.fillStyle = mixed(L[2], L[3], 0.6); g.fillRect(i, R((indoor ? 95 : 90 + 3 * v * v) * s), 1, c.height); }
    if (indoor){ oval(W / 2, 90, Math.min(W * 0.42, 52), 8, where === 'nursery' ? '#f3e6ff' : '#ff9fb5'); oval(W / 2, 90, Math.min(W * 0.36, 45), 6.2, where === 'nursery' ? '#e2d0fa' : '#ffc3d0'); }
    else for (let i = 0; i < 20; i++){ const x = r() * W, y = 77 + r() * 20; if (Math.abs(x - W / 2) < 24) continue; const X = R(x * s), Y = R(y * s), d = (i2, j, f) => { g.fillStyle = f; g.fillRect(X + i2, Y + j, 1, 1); }; if (where === 'beach'){ const f = i % 3 ? '#fffaf0' : '#ffc3ae'; for (const [u, v] of [[0, 0], [1, 0], [2, 0], [1, -1]]) d(u, v, f); continue; } for (const [u, v] of [[-1, -1], [-1, -2], [0, 0], [0, -1], [1, -1], [1, -2], [1, -3]]) d(u, v, mixed(L[3], '#3f6f4a', 0.18)); if (i % 2){ const f = PETALS[(i >> 1) % 4]; for (const [u, v] of [[-1, -4], [1, -4], [0, -5], [0, -3]]) d(u, v, f); d(0, -4, '#ffc84a'); } }
    return c;
  }
  const kept = new Map(); const backdrop = (where, w, h) => { const K = D.gridOf(Math.min(1100, Math.round(big() * Math.min(3, Math.max(1, root.devicePixelRatio || 1)))), big())[1], k = [where, w, h, K, root.devicePixelRatio].join(); let c = kept.get(k); if (!c){ if (kept.size > 8) kept.clear(); c = scenery(where, w, h, K); kept.set(k, c); } return c; };

  // ---------- the page of one animal ----------
  const lined = () => S().animals.slice().sort((x, y) => x.id - y.id); // the order in which they came
  const ageWords = a => { const d = Math.floor((S().last - a.born) / 864e5); return d < 1 ? 'New today' : d === 1 ? 'Here for a day' : 'Here for ' + d + ' days'; };
  const coat = a => { const m = a.genes.morph && Z.BY_MORPH && Z.BY_MORPH[a.genes.morph]; return m ? `<span class="mood alb-rare">&#10022; ${esc(m.name)} coat</span>` : ''; };
  B.top = function (a, o){
    const many = !G.away() && S().animals.length > 1, n = Z.natureOf(a);
    return `<div class="alb-stage" id="petPic"><button class="x alb-x" data-close aria-label="Close">&times;</button>${many ? '<button class="alb-go" type="button" data-turn="-1" aria-label="The one before">&#8249;</button><button class="alb-go next" type="button" data-turn="1" aria-label="The next one">&#8250;</button>' : ''}</div>
      <div class="pet alb-pet"><div class="who"><div class="name"><span>${esc(a.name || 'No name yet')}</span>${o.rename ? '<button id="rename" aria-label="Rename">&#9998;</button>' : ''}</div>
      <p class="muted alb-kind">${esc(Z.kindName(a))} \u00B7 ${Z.STAGES[a.stage]} \u00B7 <b>${esc(n.name || '')}</b>${o.where ? ' \u00B7 ' + o.where : ''}</p>
      <span class="mood ${o.good ? '' : 'bad'}">${o.mood}</span> ${coat(a)}
      <div class="alb-say"><p id="petLine">\u201C${esc(o.line)}\u201D</p><span id="albTalk"></span></div></div></div>`;
  };
  // baby, teen, grown-up: the ages it has reached, and the next one as a soft outline that fills with colour
  function shade(genes, stage, size, k){
    const s = D.canvas(genes, stage, size, { plain: true }), c = document.createElement('canvas'), g = c.getContext('2d'), n = c.width = c.height = s.width; c.className = 'hdpic'; c.style.width = c.style.height = size + 'px';
    g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#eadbe4'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over';
    if (k > 0){ const y = n * (0.95 - 0.9 * k); g.save(); g.beginPath(); g.rect(0, y, n, n); g.clip(); g.globalAlpha = 0.42; g.drawImage(s, 0, 0); g.restore(); }
    const o = document.createElement('canvas'), q = o.getContext('2d'); o.width = o.height = n; const w = Math.max(1, n / 90); for (let i = 0; i < 12; i++) q.drawImage(c, Math.cos(i / 12 * 6.283) * w, Math.sin(i / 12 * 6.283) * w); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#c9b0c0'; q.fillRect(0, 0, n, n); q.globalCompositeOperation = 'source-over'; q.drawImage(c, 0, 0); g.clearRect(0, 0, n, n); g.drawImage(o, 0, 0); return c;
  }
  const grown = a => { const n = Z.GROW[a.stage]; if (!n) return null; const xp = Math.min(1, a.xp / n.xp), age = Math.min(1, (S().last - a.born) / n.age); return { xp, age, k: Math.min(xp, age) }; };
  const DAYS = ms => { const h = Math.ceil(ms / 36e5); return h <= 1 ? 'an hour' : h < 30 ? h + ' hours' : Math.ceil(h / 24) + ' days'; };
  B.rest = function (a){
    const g = grown(a), n = Z.GROW[a.stage], likes = [...Z.likesOf(a)].map(f => (Z.FOODS.find(x => x.id === f) || {}).name).filter(Boolean), s = Z.BY_SP[a.genes.sp], par = (a.parents || []).map(id => S().animals.find(x => x.id === id)).filter(Boolean);
    const kin = (a.genes.kind || []).map(k => Z.BY_SP[k] && Z.BY_SP[k].name.toLowerCase()).filter(Boolean), kids = S().animals.filter(x => (x.parents || []).includes(a.id));
    const story = a.parents && a.parents.length || !s ? `Hatched right here in the nest${par.length ? ', the little one of ' + par.map(p => esc(nameOf(p))).join(' and ') : ''}${kin.length > 1 ? '. Part ' + esc(kin.slice(0, -1).join(', part ')) + ', part ' + esc(kin[kin.length - 1]) : ''}.` : esc(s.home);
    return `<div class="alb-grow"><h3>Growing up</h3><div class="alb-ages">${[0, 1, 2].map(i => `<div class="${i < a.stage ? 'was' : i === a.stage ? 'now' : i === a.stage + 1 ? 'next' : 'later'}"><span data-age="${i}"></span><b>${esc(Z.kindName({ genes: a.genes, stage: i, sp: a.sp }))}</b><small>${i < a.stage ? '&#10003; ' + Z.STAGES[i] : i === a.stage ? 'Now' : i === a.stage + 1 && g ? Math.floor(g.k * 100) + '% there' : Z.STAGES[i]}</small></div>`).join('')}</div>
      ${g ? `<p class="muted">${g.xp < 1 ? 'Every meal, game, bath and cuddle helps.' : ''} ${g.age < 1 ? 'Growing takes time: about ' + DAYS(n.age - (S().last - a.born)) + ' more.' : g.xp < 1 ? 'Old enough already, it only needs more care.' : 'Ready to grow as soon as it is happy and healthy!'}</p>` : `<p class="muted">All grown up, and lovely.</p>`}</div>
      <div class="alb-story"><h3>Its story</h3><p>${story}</p><p class="muted">${ageWords(a)}.${likes.length ? ' Loves ' + esc(likes.map(x => x.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1')) + '.' : ''}${kids.length ? ' ' + kids.map(x => esc(nameOf(x))).join(' and ').replace(/ and (?=.* and )/g, ', ') + (kids.length > 1 ? ' are its little ones.' : ' is its little one.') : ''}</p></div>`;
  };
  B.mount = function (p, a, again){
    const box = p.querySelector('.alb-stage'); if (!box) return; const sz = big(), w = Math.min(560, root.innerWidth), look = D.moodOf(a, asleep(a)); box.prepend(backdrop(a.where, w, sz + 22)); box.style.height = sz + 22 + 'px';
    const key = JSON.stringify([a.id, a.stage]); if (!live || live.key !== key || !again){ live = { id: a.id, key, el: D.portrait(a.genes, a.stage, sz, Object.assign({ on: () => { if (root.ZooVoice && root.ZooVoice.tap) root.ZooVoice.tap(S().animals.find(x => x.id === a.id) || a); } }, look)) }; } else live.el.show(a.genes, a.stage, look);
    live.el.setAttribute('aria-label', nameOf(a) + ', ' + Z.kindName(a)); box.appendChild(live.el);
    p.querySelectorAll('[data-turn]').forEach(b => b.onclick = () => { const l = lined(), i = l.findIndex(x => x.id === a.id), n = l[(i + +b.dataset.turn + l.length) % l.length]; M.sfx('tap'); p.scrollTop = 0; G.pet(n.id); });
    p.querySelectorAll('[data-age]').forEach(s => { const i = +s.dataset.age, q = i === 2 ? 88 : i === 1 ? 84 : 74, g = grown(a); const e = i <= a.stage ? D.pic(a.genes, i, q, { plain: true, mood: 'happy' }) : shade(a.genes, i, q, i === a.stage + 1 && g ? g.k : 0); s.replaceWith(e); });
    const T = root.ZooTalk; if (T && !G.away()) try { const f = T.feeling && T.feeling(a), b = T.button && T.button(a); if (f && !root.ZooFeel) p.querySelector('#petLine').textContent = f; if (b) p.querySelector('#albTalk').replaceWith(b); } catch (e) { console.error(e); }
  };
  B.said = function (id, what){ if (live && live.id === id && live.el.isConnected) live.el.react({ love: 'love', yum: 'yum', play: 'play', splash: 'splash', better: 'better' }[what] || 'meh'); };
  B.close = () => { live = null; };

  // ---------- everyone who lives here ----------
  B.menu = function (o){
    const well = x => ['ok', 'happy'].includes(Z.mood(x)), list = S().animals.slice().sort((x, y) => well(x) - well(y) || x.id - y.id), met = B.met();
    const p = G.sheet(`<div class="head"><h2>Your animals <span class="muted">${S().animals.length}/${Z.MAX_ANIMALS}</span></h2><button class="x" data-close aria-label="Close">&times;</button></div>
      <div class="alb-grid">${list.map(a => { const g = grown(a); return `<button class="alb-card ${well(a) ? '' : 'asks'}" type="button" data-a="${a.id}"><span class="alb-face" data-pic="${a.id}"></span><b>${esc(a.name || 'No name yet')}</b><span class="k">${esc(Z.kindName(a))}</span><span class="m">${asleep(a) && well(a) ? 'Fast asleep' : root.ZooFeel && well(a) ? root.ZooFeel.name(root.ZooFeel.of(a).mood) : o.moods[Z.mood(a)]}</span><span class="alb-dots" aria-label="${Z.STAGES[a.stage]}">${[0, 1, 2].map(i => `<i style="--k:${i <= a.stage ? 100 : i === a.stage + 1 && g ? Math.round(g.k * 100) : 0}%"></i>`).join('')}</span></button>`; }).join('')}</div>
      ${S().eggs.length ? `<h3>In the nest</h3><p>${S().eggs.length} egg${S().eggs.length > 1 ? 's' : ''}, hatching ${S().eggs.map(e => 'in ' + Math.max(1, Math.ceil((e.hatch - S().last) / 6e4)) + ' min').join(', ')}.</p>` : ''}
      <h3>Books</h3><div class="chips"><button class="btn" id="kinds" type="button">&#128062; Animal book <span class="muted">${met.size}/${Z.SPECIES.length}</span></button><button class="btn" id="book" type="button">&#128214; Forever homes${S().memorial.length ? ' and the Rainbow Meadow' : ''}</button></div>`, 'animals');
    p.querySelectorAll('[data-pic]').forEach(s => { const a = S().animals.find(x => x.id === +s.dataset.pic); s.appendChild(D.pic(a.genes, a.stage, [112, 118, 124][a.stage], Object.assign(D.moodOf(a, asleep(a)), { plain: true }))); });
    p.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { M.sfx('tap'); p.scrollTop = 0; G.pet(+b.dataset.a); });
    p.querySelector('#book').onclick = () => G.PANELS.book(); p.querySelector('#kinds').onclick = () => { M.sfx('open'); G.PANELS.kinds(); };
    root.ZooNeeds.list(p, S().animals);
  };

  // ---------- the book of kinds: met ones in colour, the rest as a promise ----------
  B.met = function (){ const s = S(), m = new Set(); for (const x of [...s.animals, ...s.homes, ...s.memorial, ...(s.coats || [])]) if (x.genes) for (const k of x.genes.kind || [x.genes.sp]) if (Z.BY_SP[k]) m.add(k); return m; };
  const plain = sp => Object.assign(Z.speciesGenes(sp, 'book:' + sp), { wear: undefined }), oldest = sp => Math.max(0, ...S().animals.filter(a => a.genes.sp === sp).map(a => a.stage), ...S().homes.filter(a => a.genes.sp === sp).map(() => 2), ...S().memorial.filter(a => a.genes.sp === sp).map(a => a.stage || 0));
  B.kinds = function (){
    const met = B.met(), p = G.sheet(`<div class="head"><h2>Animal book <span class="muted">${met.size}/${Z.SPECIES.length}</span></h2><button class="x" data-close aria-label="Close">&times;</button></div><p class="muted">Everyone you have met. Two new ones wait on the rescue board every day.</p>
      <div class="alb-kinds">${Z.SPECIES.map(s => `<button type="button" data-k="${s.id}" class="${met.has(s.id) ? '' : 'not'}"><span></span><b>${met.has(s.id) ? esc(s.name) : '?'}</b></button>`).join('')}</div><div class="chips"><button class="btn" type="button" id="kBack">Back to your animals</button></div>`, 'kinds');
    p.querySelectorAll('[data-k]').forEach(b => { const sp = b.dataset.k, yes = met.has(sp); b.querySelector('span').replaceWith(yes ? D.pic(plain(sp), oldest(sp), 76, { plain: true }) : shade(plain(sp), 0, 76, 0)); b.onclick = () => { if (yes){ M.sfx('open'); B.kind(sp); } else G.toast('Not met yet. Watch the rescue board.'); }; });
    p.querySelector('#kBack').onclick = () => { M.sfx('open'); G.PANELS.animals(); };
  };
  B.kind = function (sp){
    const s = Z.BY_SP[sp], top = oldest(sp), sz = big(), here = S().animals.filter(a => (a.genes.kind || [a.genes.sp]).includes(sp));
    const p = G.sheet(`<div class="alb-stage"><button class="x alb-x" data-close aria-label="Close">&times;</button></div><div class="pet alb-pet"><div class="who"><div class="name"><span>${esc(s.name)}</span></div></div></div>
      <div class="alb-ages">${[0, 1, 2].map(i => `<button type="button" class="${i <= top ? 'was' : 'later'}" data-age="${i}"><span></span><b>${i <= top ? esc(s.names[i]) : '?'}</b><small>${Z.STAGES[i]}</small></button>`).join('')}</div>
      <p>${esc(s.home)}</p><p class="muted">Loves ${esc(s.likes.map(f => Z.FOODS.find(x => x.id === f).name.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1'))}.${top < 2 ? ' Raise one to see how it looks when it is older.' : ''}</p>
      ${here.length ? `<h3>Living here</h3><div class="friends">${here.map(a => `<button type="button" class="friend" data-f="${a.id}"><span></span><b>${esc(nameOf(a))}</b><small>${Z.STAGES[a.stage]}</small></button>`).join('')}</div>` : ''}<div class="chips"><button class="btn" type="button" id="kBack">Back to the book</button></div>`, 'kind');
    const box = p.querySelector('.alb-stage'), w = Math.min(560, root.innerWidth), el = D.portrait(plain(sp), top, sz, {}); box.style.height = sz + 22 + 'px'; box.prepend(backdrop('yard', w, sz + 22)); box.appendChild(el);
    p.querySelectorAll('[data-age]').forEach(b => { const i = +b.dataset.age; b.querySelector('span').replaceWith(i <= top ? D.pic(plain(sp), i, 84, { plain: true }) : shade(plain(sp), i, 84, 0)); b.onclick = () => { if (i <= top){ M.sfx('tap'); el.show(plain(sp), i); el.react('tap'); } }; });
    p.querySelectorAll('[data-f]').forEach(x => { const a = S().animals.find(q => q.id === +x.dataset.f); x.querySelector('span').replaceWith(D.pic(a.genes, a.stage, 48, { plain: true })); x.onclick = () => G.pet(a.id); });
    p.querySelector('#kBack').onclick = () => { M.sfx('open'); G.PANELS.kinds(); };
  };
  root.ZooAlbum = B;
})(typeof self !== 'undefined' ? self : this);
