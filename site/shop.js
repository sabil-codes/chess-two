// site/shop.js: the Shop page (site/shop.html). What there is, what you own, what it costs you now, and buying it.
//  - One list of items (kits.js and perks.js) shown under tabs. The tab is the part after # in the address, so Back works
//    and a link can open one: /shop#boards, /shop#yours, /shop#coins, /shop#item=board-neon.
//  - A card is a picture, a name and a price. Pressing it opens the item in the sheet (site/shop-preview.js), where the one
//    Buy button is, with what is left afterwards. Things you own can be put on from the card.
//  - offer(kind, id) is the one place that says what an item costs you and what you can do with it; act() does it.
//  - Pictures are still: boards, sets and intros are drawn once with your own pieces and board, gear uses site/art/items, skins
//    the avatars' own pictures. The 3D is only used inside the sheet.
'use strict';
addEventListener('DOMContentLoaded', () => C2.ready(async user => {
  const K = window.ChessTwoKits, PK = window.ChessTwoPerks, AV = window.ChessTwoAvatars, BD = window.ChessTwoBoards, IN = window.ChessTwoIntros, CH = window.ChessTwoCharacters, SP = window.SquarelessShopPreview;
  const $ = id => document.getElementById(id), esc = C2.esc, fmt = C2.fmtCoins, list = $('list');
  document.addEventListener('click', e => { if (e.target.closest('[data-reload]')) location.reload(); });
  if (!K || !K.kits || !PK || !AV || !BD || !IN || !SP){ list.innerHTML = '<div class="empty"><b>The Shop could not load</b><button class="btn primary" data-reload>Try again</button></div>'; return; }
  const coin = '<i class="coin" aria-hidden="true"></i>', still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ================= what is sold =================
  const KINDS = {
    bundle: { tab: 'bundles', name: 'Bundles', one: 'Bundle', line: 'Things that go together, for less than one by one. You never pay for a part you already have.' },
    kit: { tab: 'pieces', name: 'Pieces', one: 'Piece set', line: 'A new look for all your pieces. They move and hit exactly the same.' },
    board: { tab: 'boards', name: 'Boards', one: 'Board', line: 'What your games are played on, in 2D and 3D.' },
    skin: { tab: 'skins', name: 'Skins', one: 'Avatar skin', line: 'A full outfit for the avatar beside your board.' },
    gear: { tab: 'gear', name: 'Gear', one: 'Gear', line: 'One thing to wear or carry. It goes on over any outfit.' },
    emotes: { tab: 'emotes', name: 'Emotes', one: 'Emote pack', line: 'Moves your avatar can make during a game.' },
    intro: { tab: 'intros', name: 'Intros', one: 'Intro', line: 'A short show as your game starts. It ends on your own board.' },
  };
  const SLOT = { head: 'Worn on the head', face: 'Worn on the face', back: 'Worn on the back', hand: 'Held in the hand', pet: 'Pet' };
  const DESC = {
    classic: 'Ivory and ebony pieces with brushed brass. Everyone starts with these.',
    neon_grid: 'Glowing outlines: magenta against cyan.',
    stained_glass: 'Coloured glass held in dark lead lines.',
    clockwork: 'Bronze and copper, with gears you can see.',
    biolume: 'Deep-sea shapes that glow green and violet.',
    origami: 'Folded paper in gold and crimson.',
    grove: 'Carved from warm wood, with fresh green shoots.',
  };
  const plural = (n, k) => k === 'q' || k === 'k' ? n : /[^aeiou]y$/i.test(n) ? n.slice(0, -1) + 'ies' : /(s|x|ch)$/i.test(n) ? n : n + 's';
  function kitText(k){
    if (DESC[k.id]) return DESC[k.id];
    const n = k.pieceNames || k.dinos || k.animals; if (!n) return 'A full set of six pieces for each side.';
    const p = ['p', 'n', 'b', 'r'].map(t => `${plural(n[t], t)} for ${{ p: 'pawns', n: 'knights', b: 'bishops', r: 'rooks' }[t]}`);
    return `${p.join(', ')}, with the ${n.q} as queen and the ${n.k} as king.`;
  }
  const clean = t => String(t || '').replace(/\s*Parody character\.?$/, '');
  const ITEMS = K.kits.map(k => ({ key: 'kit:' + k.id, kind: 'kit', id: k.id, name: k.name, price: k.price, text: kitText(k) }))
    .concat([{ key: 'board-classic', kind: 'board', id: 'board-classic', board: 'classic', name: BD.map.classic.name, price: 0, text: BD.map.classic.blurb }])
    .concat(PK.PERKS.filter(p => !p.parody || C2.extra('rivals') || (user && user.perks || []).includes(p.id)).map(p => ({ key: p.id, kind: p.kind, id: p.id, name: p.name, price: p.price, text: clean(p.blurb), board: p.board, skin: p.skin, gear: p.gear, slot: p.slot, items: p.items, parody: !!p.parody, given: !!(p.pass || p.boss) })));
  const byKey = Object.create(null); for (const i of ITEMS) byKey[i.key] = i;
  const find = (kind, id) => byKey[kind === 'kit' ? 'kit:' + id : id];
  for (const i of ITEMS) i.words = [i.name, KINDS[i.kind].one, KINDS[i.kind].name, i.text, SLOT[i.slot] || '', i.parody ? 'parody character' : ''].concat((i.items || []).map(x => byKey[x] ? byKey[x].name : ''),
    i.kind === 'emotes' ? moves(i).map(m => m.label) : []).join(' ').toLowerCase();
  function moves(i){ return CH ? CH.EMOTES.filter(e => e.perk === i.id) : []; }

  // ================= what is yours =================
  const me = { coins: 0, kits: ['classic'], perks: [], kit: 'classic', board: 'classic', intro: '', look: null, quote: {}, also: {} };
  function take(u){
    me.coins = u.coins; me.kits = u.kits || me.kits; me.perks = u.owned || []; me.kit = u.equippedKit || 'classic'; me.board = u.equippedBoard || 'classic'; me.intro = u.equippedIntro || '';
    if (u.buddy) me.look = AV.sanitize(u.buddy);
    try { localStorage.setItem('chess-two-kit', me.kit); } catch (e) {}
  }
  async function load(){
    const r = await C2.api(user ? '/api/shop/perks' : '/api/shop/catalog'), kits = r.pieces || r.kits || [];
    if (user) take(r.user); else { try { me.kit = K.kitMap[localStorage.getItem('chess-two-kit')] ? localStorage.getItem('chess-two-kit') : 'classic'; } catch (e) {} me.kits = ['classic', me.kit]; }
    for (const k of kits) me.also['kit:' + k.id] = k.also;
    for (const p of r.perks || []){ me.also[p.id] = p.also; if (user) me.quote[p.id] = p; }
    if (!me.look) me.look = AV.sanitize(AV.specFor(user ? user.username : 'visitor', 1));
  }
  const owns = i => i.price === 0 && !i.given || (i.kind === 'kit' ? me.kits.includes(i.id) : i.kind === 'bundle' ? i.items.every(x => owns(byKey[x])) : me.perks.includes(i.id));
  const isOn = i => i.kind === 'kit' ? me.kit === i.id : i.kind === 'board' ? me.board === i.board : i.kind === 'intro' ? me.intro === PK.introId(i.id)
    : i.kind === 'skin' ? me.look.skin === i.skin : i.kind === 'gear' ? me.look.gear[i.slot] === i.gear : false;
  const costs = i => i.kind === 'bundle' && me.quote[i.id] ? me.quote[i.id].price : i.price;
  const loose = i => i.items.filter(x => !owns(byKey[x])).reduce((s, x) => s + byKey[x].price, 0); // a bundle's missing parts, bought one by one
  const forSale = i => !i.given || owns(i); // what a season or a boss leaves behind shows only to those who have it
  const wearable = i => i.kind !== 'emotes' && i.kind !== 'bundle';

  // everything the cards and the sheet need to say about an item, for you, now
  function offer(kind, id){
    const i = find(kind, id), mine = owns(i), on = mine && !!user && isOn(i), price = mine ? 0 : costs(i);
    const o = { name: i.name, blurb: kind === 'bundle' ? '' : i.text, price, mine, on, act: '', label: '', badge: mine ? (on ? 'Equipped' : 'Yours') : fmt(price) + ' Coins' };
    if (!mine && i.given) return Object.assign(o, { price: 0, badge: 'Left behind by a weekly boss', reward: true });
    if (!mine && !user) return Object.assign(o, { act: 'login', label: 'Log in to buy' });
    if (!mine){ o.act = 'buy'; o.label = `Buy for ${fmt(price)} Coins`; o.left = me.coins - price; if (o.left < 0) o.short = -o.left; return o; }
    if (!user || !wearable(i)) return o;
    if (!on){ o.act = 'on'; o.label = 'Equip'; }
    else if (i.kind !== 'kit' && i.key !== 'board-classic'){ o.act = 'off'; o.label = i.kind === 'board' ? 'Back to the free board' : i.kind === 'intro' ? 'Turn off' : 'Take off'; }
    return o;
  }

  // ================= buying and putting on =================
  const DONE = { kit: 'your pieces from now on', board: 'on your board now', intro: 'playing at your next game' };
  const said = new Map(); // key -> what just happened to it, for the sheet's bar
  async function act(kind, id, what){
    const i = find(kind, id);
    try {
      if (what === 'buy'){
        if (kind === 'kit') await C2.api('/api/shop/buy', { kitId: id }); else await C2.api('/api/shop/perks/buy', { perkId: id });
        said.clear(); said.set(i.key, kind === 'bundle' ? `It\u2019s yours. The pieces, board and intro are equipped${part(i, 'skin-') ? ', and the outfit is waiting under Yours' : ''}.` : DONE[kind] ? `It\u2019s yours, and ${DONE[kind]}.` : kind === 'emotes' ? 'It\u2019s yours. The new moves are beside your board in every game.' : 'It\u2019s yours. Put it on?');
        if (window.SquarelessSfx) window.SquarelessSfx.play('coin');
      } else {
        const on = what === 'on';
        if (kind === 'kit') await C2.api('/api/shop/equip', { kitId: id });
        else if (kind === 'board') await C2.api('/api/shop/board', { boardId: on ? i.board : '' });
        else if (kind === 'intro') await C2.api('/api/shop/intro', { introId: on ? PK.introId(id) : '' });
        else await C2.api('/api/shop/wear', { perkId: id, on });
        said.clear(); C2.toast(on ? `${i.name} is on.` : `${i.name} is off.`);
      }
      earned = null; await load(); paint();
      return true;
    } catch (e){
      if (/not enough coins/i.test(e.message)){ await load().catch(() => {}); paint(); }
      C2.toast(e.message); return false;
    }
  }

  // ================= pictures =================
  const LIGHT = { kit: ['#48627f', '#121c29'], bundle: ['#48627f', '#121c29'], skin: ['#7f9aa0', '#1d2e32'], gear: ['#2f665e', '#0e131b'], emotes: ['#5d3b8c', '#160d26'], intro: ['#10141a', '#10141a'], board: ['#10141a', '#10141a'] };
  function backdrop(x, w, h, kind){ const c = LIGHT[kind] || LIGHT.kit, g = x.createRadialGradient(w * .5, h * .42, 0, w * .5, h * .5, Math.max(w, h) * .72); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  const boardOf = id => BD.map[id] || BD.map.classic, part = (i, pre) => { const x = i.items.find(y => y.startsWith(pre)); return x ? x.slice(pre.length) : ''; };
  const PARODY = { magnum: 1, checkcaru: 1, danny: 1, ray: 1 }, skinPic = s => `/avatars3d/pics/${PARODY[s] ? s : 'skin_' + s}-front.webp`;
  const DRAW = {
    kit(x, S, i){ // all six once, half of them White and half Black, big enough to tell apart
      backdrop(x, S, S, 'kit');
      const put = (t, side, X, Y, r) => { x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(X * S, (Y + r * 1.22) * S, r * .95 * S, r * .2 * S, 0, 0, 7); x.fill(); K.drawKitPiece(x, { type: t, side }, X * S, Y * S, r * S, i.id, {}); };
      put('q', 'w', .22, .31, .115); put('k', 'w', .5, .29, .125); put('r', 'w', .78, .31, .115);
      put('b', 'b', .22, .71, .115); put('n', 'b', .5, .7, .125); put('p', 'b', .78, .72, .115);
    },
    board(x, S, i){ SP.paintBoard(x, S / 8, boardOf(i.board), K, me.kit, { plain: true }); },
    intro(x, S, i, k){ SP.paintIntro(x, S / 8, IN.map[PK.introId(i.id)], k === undefined ? .45 : k, boardOf(me.board), K, me.kit, { plain: true }); },
    bundle(x, S, i){ SP.paintBoard(x, S / 8, boardOf(part(i, 'board-')), K, part(i, 'kit:') || me.kit, { plain: true }); },
    skin(x, S, i){
      backdrop(x, S, S, 'skin'); picture(skinPic(i.skin)).then(im => { const s = im.naturalWidth * .72; x.drawImage(im, im.naturalWidth * .13, im.naturalHeight * .055, s, s, 0, 0, S, S); }).catch(() => {});
    },
  };
  const pics = {}; function picture(src){ return pics[src] || (pics[src] = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; })); }
  function pic(i, small){
    if (i.kind === 'gear' || i.kind === 'emotes'){ const src = C2.art('items/' + i.id, 'rewards/' + i.id); if (src) return `<img src="${src}" width="512" height="512" alt="" loading="lazy" decoding="async">`; }
    return `<canvas data-draw="${esc(i.key)}" width="${small ? 128 : 480}" height="${small ? 128 : 480}" aria-hidden="true"></canvas>`;
  }
  const draw = cv => { const i = byKey[cv.dataset.draw], f = DRAW[i.kind]; cv.dataset.done = '1'; if (f) try { f(cv.getContext('2d'), cv.width, i); } catch (e) { console.error('shop picture', i.key, e); } };
  // drawn when about to be seen, a few each frame, so opening a tab never stops the page
  const queue = []; let busy = 0;
  function work(){ busy = 0; const t = performance.now(); while (queue.length && performance.now() - t < 10) { const cv = queue.shift(); if (cv.isConnected && !cv.dataset.done) draw(cv); } if (queue.length) busy = requestAnimationFrame(work); }
  const near = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting){ near.unobserve(e.target); queue.push(e.target); } if (queue.length && !busy) busy = requestAnimationFrame(work); }, { rootMargin: '400px' }) : null;
  function drawings(){ if (near) near.disconnect(); queue.length = 0; for (const cv of list.querySelectorAll('canvas[data-draw]')) if (near) near.observe(cv); else draw(cv); }
  // an intro plays on its card while the pointer or the keyboard is on it
  let play = null;
  function playIntro(card){
    if (play){ cancelAnimationFrame(play.raf); draw(play.cv); play = null; }
    const i = card && byKey[card.dataset.key]; if (!i || i.kind !== 'intro' || still()) return;
    const cv = card.querySelector('canvas'), I = IN.map[PK.introId(i.id)], x = cv.getContext('2d'), me2 = play = { cv, t0: performance.now(), raf: 0 };
    const step = now => { if (play !== me2 || !cv.isConnected) return; const t = Math.max(0, now - me2.t0) / 1000 % (I.dur + 1.4); DRAW.intro(x, cv.width, i, Math.min(1, t / I.dur)); me2.raf = requestAnimationFrame(step); };
    me2.raf = requestAnimationFrame(step);
  }

  // ================= cards =================
  function priceHTML(i){
    const p = costs(i), short = user && me.coins < p;
    return `<span class="price${short ? ' short' : ''}">${coin}${fmt(p)}<span class="sr-only"> Coins</span></span>` + (i.kind === 'bundle' ? (loose(i) > p ? `<span class="it-save">Saves ${fmt(loose(i) - p)}</span>` : '') : short ? `<span class="it-more">${fmt(p - me.coins)} to go</span>` : '');
  }
  function card(i){
    const o = offer(i.kind, i.id), also = me.also[i.key], tag = o.on ? '<span class="it-tag on">Equipped</span>' : o.mine ? '<span class="it-tag">Yours</span>' : also && also.free ? '<span class="it-tag free">Can be earned</span>' : '';
    const kind = i.kind === 'gear' ? SLOT[i.slot] : i.parody ? 'Parody character' : i.kind === 'emotes' ? `${moves(i).length} moves` : KINDS[i.kind].one;
    const foot = !o.mine ? priceHTML(i) : o.act === 'on' ? '<button class="btn sm" type="button" data-on>Equip</button>' : `<span class="it-more">${o.on ? 'In use now' : i.kind === 'emotes' ? 'Ready in every game' : i.price === 0 && !i.given ? 'Free for everyone' : 'All parts are yours'}</span>`;
    const photo = `<span class="it-pic">${pic(i)}${tag}${i.kind === 'intro' ? '<span class="it-play" aria-hidden="true"></span>' : ''}</span>`;
    const sr = `<span class="sr-only">. ${o.mine ? (o.on ? 'Equipped' : 'Yours') : ''} Open</span>`;
    if (i.kind === 'bundle') return `<article class="it b" data-key="${esc(i.key)}" data-item="bundle:${esc(i.id)}"><button class="it-open" type="button">${photo}<span class="it-tx"><b class="it-name">${esc(i.name)}</b>
      <span class="it-parts">${i.items.map(x => `<span${owns(byKey[x]) ? ' class="have"' : ''}>${esc(byKey[x].name)} ${KINDS[byKey[x].kind].one.toLowerCase()}${owns(byKey[x]) ? ' (yours)' : ''}</span>`).join('')}</span><span class="it-foot">${foot}</span></span>${sr}</button></article>`;
    return `<article class="it${o.on ? ' on' : ''}" data-key="${esc(i.key)}" data-item="${i.kind}:${esc(i.id)}"><button class="it-open" type="button">${photo}<b class="it-name">${esc(i.name)}</b><span class="it-kind">${esc(kind)}</span>${sr}</button><div class="it-foot">${foot}</div></article>`;
  }
  const grid = (items, wide, peek) => `<div class="sh-grid${wide ? ' wide' : peek ? ' peek' : ''}">${items.map(card).join('')}</div>`;
  const shelf = (id, name, line, body, more) => `<section class="sh-shelf" id="s-${id}"><header><div><h2>${esc(name)}</h2>${line ? `<p class="muted">${esc(line)}</p>` : ''}</div>${more || ''}</header>${body}</section>`;

  // ================= tabs =================
  const TABS = ['all'].concat(Object.values(KINDS).map(k => k.tab), 'yours', 'coins');
  const OLD = { 'kits-h': 'pieces', kits: 'pieces', perks: 'all', 'get-coins': 'coins', 'p-bundle': 'bundles', 'p-board': 'boards', 'p-skin': 'skins', 'p-gear': 'gear', 'p-emotes': 'emotes', 'p-intro': 'intros' }; // addresses from before the tabs
  const where = () => { const h = decodeURIComponent(location.hash.slice(1)); return TABS.includes(h) ? h : OLD[h] || 'all'; };
  const kindOf = tab => Object.keys(KINDS).find(k => KINDS[k].tab === tab) || '';
  const F = { text: '', sort: '', can: false, fresh: false };
  function tabs(tab){
    const n = k => ITEMS.filter(i => i.kind === k && forSale(i)).length, mine = ITEMS.filter(i => i.kind !== 'bundle' && owns(i)).length;
    const link = (id, name, count) => `<a href="#${id}"${tab === id ? ' aria-current="true"' : ''}>${name}${count ? ` <small>${count}</small>` : ''}</a>`;
    $('tabs').innerHTML = link('all', 'All') + Object.keys(KINDS).map(k => link(KINDS[k].tab, KINDS[k].name, n(k))).join('') + '<span class="gap" aria-hidden="true"></span>' + link('yours', 'Yours', user ? mine : 0) + link('coins', 'Earn Coins');
    const on = $('tabs').querySelector('[aria-current]'), box = $('tabs'); if (on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
  }
  const PRICE = (a, b) => costs(a) - costs(b);
  const SORT = { low: PRICE, high: (a, b) => PRICE(b, a), name: (a, b) => a.name.localeCompare(b.name) };
  function filtered(kind){
    const words = F.text.toLowerCase().split(/\s+/).filter(Boolean);
    const out = ITEMS.filter(i => forSale(i) && (!kind || i.kind === kind) && words.every(w => i.words.includes(w)) && (!F.can || !owns(i) && costs(i) <= me.coins) && (!F.fresh || !owns(i)));
    if (F.sort) out.sort(SORT[F.sort]); else if (words.length) out.sort((a, b) => b.name.toLowerCase().includes(words[0]) - a.name.toLowerCase().includes(words[0]));
    return out;
  }
  const fresh = items => F.sort ? items : items.filter(i => !owns(i)).concat(items.filter(owns)); // what you don't have yet comes first
  function nothing(){
    const why = F.text ? `Nothing here matches \u201C${esc(F.text)}\u201D` : F.can ? 'Nothing here fits your Coins yet' : 'You have everything here';
    return `<div class="empty"><b>${why}</b><button class="btn" type="button" data-clear>Clear the filters</button>${F.can && !F.text ? '<a class="btn primary" href="#coins">See how to earn Coins</a>' : ''}</div>`;
  }

  function all(){
    if (F.text || F.can || F.fresh || F.sort){
      const got = filtered(''), flat = got.filter(i => i.kind !== 'bundle'), bun = got.filter(i => i.kind === 'bundle');
      if (!got.length) return nothing();
      return shelf('found', `${got.length} ${got.length === 1 ? 'item' : 'items'}`, '', (bun.length ? grid(bun, true) + (flat.length ? '<div style="height:16px"></div>' : '') : '') + (flat.length ? grid(flat) : ''));
    }
    let h = '';
    const can = user ? ITEMS.filter(i => forSale(i) && !owns(i) && !i.parody && i.kind !== 'bundle' && costs(i) <= me.coins).sort((a, b) => PRICE(b, a)) : [];
    if (can.length) h += shelf('can', 'Within your budget', `You have ${fmt(me.coins)} Coins, enough for any one of ${can.length === 1 ? 'these' : can.length}.`, grid(spread(can, 4), false, true), can.length > 4 ? `<button class="sh-all btn ghost" type="button" data-can>See all ${can.length}</button>` : '');
    else if (user && ITEMS.some(i => !owns(i) && forSale(i))) h += `<section class="sh-shelf" id="s-start"><header><div><h2>${me.coins ? 'A little more and you can shop' : 'Your first Coins'}</h2><p class="muted">Three quick ways to earn. <a href="#coins" style="color:var(--brass-2)">See them all</a></p></div></header><div class="earn-list" data-earn="3"></div></section>`;
    for (const k of Object.keys(KINDS)){
      const items = fresh(ITEMS.filter(i => i.kind === k && forSale(i) && !i.parody)), n = k === 'bundle' ? 2 : 4, total = ITEMS.filter(i => i.kind === k && forSale(i)).length;
      h += shelf(KINDS[k].tab, KINDS[k].name, KINDS[k].line, grid(items.slice(0, n), k === 'bundle', true), total > n ? `<a class="sh-all" href="#${KINDS[k].tab}">See all ${total}</a>` : '');
    }
    return h;
  }
  // a mixed handful: one of each kind before a second of any
  function spread(items, n){ const out = [], seen = {}; for (let round = 0; out.length < n && round < n; round++) for (const i of items) if (out.length < n && !out.includes(i) && (seen[i.kind] || 0) <= round){ seen[i.kind] = (seen[i.kind] || 0) + 1; out.push(i); } return out; }

  function oneKind(kind){
    const got = filtered(kind); if (!got.length) return nothing();
    const plain = got.filter(i => !i.parody || owns(i)), par = got.filter(i => i.parody && !owns(i)), k = KINDS[kind];
    const link = kind === 'skin' || kind === 'gear' ? '<a class="sh-all" href="/character">Open the avatar creator</a>' : kind === 'board' ? '<a class="sh-all" href="/board-designer">Design your own, free</a>' : ''; // duet-b: board designer
    return shelf(k.tab, k.name, k.line, (plain.length ? grid(fresh(plain), kind === 'bundle') : '')
      + (par.length ? `<details class="sh-fold"${F.text || !plain.length ? ' open' : ''}><summary>Parody characters (${par.length})</summary><p class="muted">${esc(CH ? CH.PARODY_NOTE : '')}</p>${grid(par)}</details>` : ''), link);
  }

  function yours(){
    if (!user) return '<div class="empty"><b>Nothing here yet</b><span>What you get in the Shop is kept with your account. Playing as a guest works too.</span><button class="btn primary" type="button" data-join>Play as guest</button></div>';
    const skin = byKey['skin-' + me.look.skin], gear = AV.SLOTS.map(s => byKey['gear-' + me.look.gear[s]]).filter(Boolean), kit = byKey['kit:' + me.kit] || byKey['kit:classic'], board = ITEMS.find(i => i.board === me.board && i.kind === 'board'), intro = byKey['intro-' + me.intro];
    const now = (href, label, name, p) => `<a href="${href}"><span class="it-pic${p ? '' : ' none'}">${p}</span><span><small>${label}</small><b>${esc(name)}</b></span></a>`;
    const wear = [skin].concat(gear).filter(Boolean), outfit = AV.TIERS[me.look.tier];
    const body = me.look.body === 'f' || me.look.body === 'nb' ? me.look.body : 'm', own = (me.look.tier === 0 ? 'chud_' : me.look.tier === 1 ? 'normie_' : 't' + me.look.tier + '_') + body;
    const h = `<section class="sh-shelf"><header><div><h2>On now</h2><p class="muted">What you play with today. Equip anything below to change it.</p></div><a class="sh-all" href="/character">Avatar creator</a></header><div class="sh-now">`
      + now('#s-pieces', 'Pieces', kit.name, pic(kit, true)) + now('#s-boards', 'Board', board.name, pic(board, true)) + now('#s-intros', 'Intro', intro ? intro.name : 'None', intro ? pic(intro, true) : '')
      + now('/character', 'Avatar', wear.length ? wear.map(i => i.name).join(', ') : `${outfit ? outfit.name : 'Your'} outfit`, skin ? pic(skin, true) : `<img src="/avatars3d/pics/${own}-front.webp" alt="" style="object-position:50% 12%;transform:scale(1.5)">`) + '</div></section>';
    return h + Object.keys(KINDS).filter(k => k !== 'bundle').map(k => {
      const items = ITEMS.filter(i => i.kind === k && owns(i)), left = ITEMS.filter(i => i.kind === k && !i.given && !owns(i)).length; if (!items.length) return '';
      return shelf(KINDS[k].tab, KINDS[k].name, '', grid(items.sort((a, b) => isOn(b) - isOn(a))), left ? `<a class="sh-all" href="#${KINDS[k].tab}">${left} more in the Shop</a>` : '');
    }).join('');
  }

  // ================= earning Coins =================
  let earned = null; const earn = () => earned || (earned = C2.api('/api/shop/earn').catch(e => { earned = null; throw e; }));
  const s = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many || one + 's'}`;
  const WAYS = {
    story: w => ({ name: 'Beat an opponent in Story mode', text: 'You are paid the first time you beat each one.', bar: w.done / w.count,
      state: !w.done ? `${w.count} opponents, ${fmt(w.total)} Coins in all.` + (w.next ? ` ${w.next.name} is first and pays ${w.next.coins}.` : '') : w.next ? `${w.done} of ${w.count} beaten. Next is ${w.next.name}, for ${w.next.coins} Coins.` : `All ${w.count} beaten.`, go: 'Play Story' }),
    quests: w => ({ name: 'Finish the three daily quests', text: 'Small things like a puzzle and a game. New ones every day.', bar: w.done / w.count, state: w.paid ? 'Done for today.' : w.done ? `${w.done} of 3 done today.` : '', go: 'See today' }),
    battlepass: w => ({ name: 'Climb the Battle Pass', text: `${s(w.count, 'free Coin reward')}, ${fmt(w.total)} Coins in all. Online games, puzzles and Story wins move you up.`, bar: w.done / w.count, state: w.ready ? `${fmt(w.ready)} Coins are ready to claim.` : w.done ? `${w.done} of ${w.count} claimed.` : '', go: w.ready ? 'Claim' : 'Open the pass' }),
    boss: () => ({ name: 'Help fight the weekly boss', text: 'Everyone who hurt it is paid when it falls or when the week ends, and more if it falls.', go: 'Meet the boss' }),
    ladder: w => ({ name: 'Play rated games on the ladder', text: `Paid when the two-month season ends, for the best tier you reached, once you have played ${w.least} games.`, go: 'See the ladder' }),
  };
  function wayHTML(w, signed){
    const t = WAYS[w.id] ? WAYS[w.id](w) : null; if (!t) return '';
    return `<div class="card earn"><div><h3>${esc(t.name)}</h3><p class="muted">${esc(t.text)}${t.state ? ' ' + esc(t.state) : ''}</p>${signed && t.bar ? `<span class="bar" aria-hidden="true"><i style="width:${Math.round(t.bar * 100)}%"></i></span>` : ''}</div>
      <div class="amt"><b>${w.from === w.to ? fmt(w.to) : `${fmt(w.from)} to ${fmt(w.to)}`}</b><span>${w.id === 'battlepass' ? 'each reward' : w.id === 'story' ? 'each' : 'a ' + esc(w.per)}</span></div><a class="btn sm" href="${esc(w.href)}">${esc(t.go)}</a></div>`;
  }
  async function fillEarn(){
    for (const box of document.querySelectorAll('[data-earn]')) try { const e = await earn(); box.innerHTML = e.ways.slice(0, +box.dataset.earn).map(w => wayHTML(w, e.signedIn)).join(''); }
    catch (e) { box.innerHTML = '<p class="muted">This list could not load. Reload the page to try again.</p>'; }
  }
  async function coinsPage(){
    const box = $('get-coins');
    box.innerHTML = shelf('earn', 'How to earn Coins', 'Coins arrive by themselves, except on the Battle Pass, where you press Claim. The points you get for puzzles are a score and don\u2019t buy anything.', '<div class="earn-list" data-earn="9"><p class="muted loading8">Adding it up\u2026</p></div>')
      + (user ? shelf('history', 'Your last Coins', '', '<div class="card ledger" id="ledger"><p class="muted" style="padding:10px 0">\u2026</p></div>') : '');
    fillEarn();
    if (user) try {
      const r = await C2.api('/api/shop/history');
      $('ledger').innerHTML = r.items.length ? r.items.map(x => `<div><span>${esc(x.text)}</span><b class="${x.coins > 0 ? 'up' : ''}">${x.coins > 0 ? '+' : '\u2212'}${fmt(Math.abs(x.coins))}</b><span>${esc(C2.ago(x.at))}</span></div>`).join('') : '<p class="muted" style="padding:10px 0">Nothing yet. Your first Coins will show here.</p>';
    } catch (e) { $('ledger').innerHTML = '<p class="muted" style="padding:10px 0">This could not load.</p>'; }
  }

  // ================= the page =================
  function paint(){
    const tab = where(), kind = kindOf(tab), was = document.activeElement && document.activeElement.closest && document.activeElement.closest('.it'), key = was && was.dataset.key;
    $('coin-bal').textContent = fmt(me.coins); if (user) C2.setCoins(me.coins);
    tabs(tab); playIntro(null);
    $('tools').hidden = tab === 'yours' || tab === 'coins'; $('get-coins').hidden = tab !== 'coins'; list.hidden = tab === 'coins';
    if (tab === 'coins') { list.innerHTML = ''; coinsPage(); }
    else { list.innerHTML = tab === 'yours' ? yours() : kind ? oneKind(kind) : all(); drawings(); fillEarn(); }
    if (key){ const c = cardOf(key), b = c && c.querySelector('.it-open'); if (b) b.focus({ preventScroll: true }); }
    if (sheet) sheet.sync();
  }
  const cardOf = key => [...list.querySelectorAll('.it')].find(c => c.dataset.key === key);
  function clear(){ F.text = F.sort = ''; F.can = F.fresh = false; $('find').value = $('sort').value = ''; chips(); }
  function chips(){ $('f-can').setAttribute('aria-pressed', String(F.can)); $('f-new').setAttribute('aria-pressed', String(F.fresh)); }
  let typing = 0;
  $('find').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => { F.text = $('find').value.trim(); paint(); }, 120); });
  $('sort').addEventListener('change', () => { F.sort = $('sort').value; paint(); });
  $('f-can').addEventListener('click', () => { F.can = !F.can; chips(); paint(); }); $('f-new').addEventListener('click', () => { F.fresh = !F.fresh; chips(); paint(); });
  function top(){ const y = $('tabs').getBoundingClientRect().top, bar = parseFloat(getComputedStyle($('tabs')).top) || 0; const at = document.querySelector('.sh-head').getBoundingClientRect(); if (y <= bar + 1 && at.bottom < bar) scrollTo({ top: scrollY + at.bottom - bar + 24 }); }
  addEventListener('hashchange', () => { const h = location.hash; if (/^#s-/.test(h)) return; if (/^#item=/.test(h)) return linked(); paint(); top(); });
  // a jump inside Yours keeps the tab: it scrolls and leaves the address alone
  list.addEventListener('click', async e => {
    const j = e.target.closest('a[href^="#s-"]'); if (j){ e.preventDefault(); const t = $(j.getAttribute('href').slice(1)); if (t) t.scrollIntoView({ behavior: still() ? 'auto' : 'smooth' }); return; }
    if (e.target.closest('[data-join]')) return guest('#yours');
    if (e.target.closest('[data-clear]')){ clear(); return paint(); }
    if (e.target.closest('[data-can]')){ F.can = true; chips(); paint(); return top(); }
    const c = e.target.closest('.it'); if (!c) return;
    const i = byKey[c.dataset.key], b = e.target.closest('[data-on]');
    if (b){ b.disabled = true; if (!await act(i.kind, i.id, 'on')) b.disabled = false; return; }
    open(i);
  });
  list.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const c = e.target.closest('.it'); if (!c || !play || !c.contains(play.cv)) playIntro(c); });
  list.addEventListener('pointerleave', () => playIntro(null));
  list.addEventListener('focusin', e => { const c = e.target.closest('.it'); if (c && e.target.matches(':focus-visible')) playIntro(c); });

  // ================= the sheet, with your avatar in it =================
  let A3 = null, stage = null, ready = false, later = C2.later, worn = null; // the 3D arrives after the page (C2.later); until then the avatar is a picture
  function ready3d(){ A3 = window.ChessTwoAvatar3D; ready = true; }
  later.then(ready3d);
  function avatar(key){
    const i = byKey[key], spec = JSON.parse(JSON.stringify(me.look)), skin = i.kind === 'bundle' ? part(i, 'skin-') : i.skin;
    if (skin) spec.skin = skin; if (i.kind === 'gear') spec.gear[i.slot] = i.gear;
    const id = JSON.stringify(spec); if (worn && worn.id === id) return worn.av;
    if (worn) try { worn.av.dispose(); } catch (e) {}
    return (worn = { id, av: A3.build(window.THREE, AV.sanitize(spec), AV) }).av;
  }
  const extra = document.createElement('canvas');
  function drawOutfit(x, w, h, id, t, yaw, pose){
    const i = byKey[id]; backdrop(x, w, h, 'skin');
    if (ready && !stage) stage = window.THREE || A3 && A3.lite ? A3.createStage(window.THREE) || A3.pictureStage() : null;
    if (!ready || !stage || stage.picture && !i.skin && i.kind !== 'bundle'){ // no 3D: the thing itself, or the skin's own picture
      const skin = i.kind === 'bundle' ? part(i, 'skin-') : i.skin, src = skin ? skinPic(skin) : C2.art('items/' + id, 'rewards/' + id);
      if (src) picture(src).then(im => { const k = (skin ? h * .96 : h) / im.naturalHeight; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(im, (w - im.naturalWidth * k) / 2, skin ? h * .02 : 0, im.naturalWidth * k, im.naturalHeight * k); x.restore(); }).catch(() => {});
      return;
    }
    if (extra.width !== w || extra.height !== h){ extra.width = w; extra.height = h; }
    const e = CH && CH.EMOTE[pose], close = i.slot === 'face' ? .95 : i.slot === 'head' ? .8 : 0, back = i.slot === 'back' ? Math.PI : 0;
    stage.draw(extra.getContext('2d'), w, h, avatar(id), { view: 'front', name: e ? e.pose : pose || 'idle', t: t % 3, time: t, zoom: close, yaw: yaw !== null ? yaw : back - .35 + (still() ? 0 : Math.sin(t * .55) * .75) });
    x.drawImage(extra, 0, 0);
  }
  // only the two "Play as guest" buttons make a guest. Buying asks a visitor to log in: they may have an account with Coins in it.
  async function guest(hash){ try { await C2.api('/api/guest', {}); history.replaceState(null, '', '/shop' + hash); location.reload(); } catch (e) { C2.toast(e.message); } }
  const drop = () => { if (worn) try { worn.av.dispose(); } catch (e) {} worn = null; if (stage) try { stage.dispose(); } catch (e) {} stage = null; };
  // what the sheet says under the name: a bundle's parts and sums, a pack's moves, and whether playing gives it to you
  function facts(kind, id){
    const i = find(kind, id), also = me.also[i.key]; let h = '';
    if (kind === 'bundle'){
      const l = loose(i), p = costs(i);
      h += `<ul class="pv-parts">${i.items.map(x => { const y = byKey[x], have = owns(y); return `<li${have ? ' class="have"' : ''}><span>${esc(y.name)} <small>${KINDS[y.kind].one.toLowerCase()}</small></span><b>${have ? 'Yours' : fmt(y.price)}</b></li>`; }).join('')}${owns(i) ? '' : `<li class="sum"><span>One by one</span><b>${fmt(l)}</b></li><li class="sum now"><span>As a bundle, you save ${fmt(l - p)}</span><b>${fmt(p)}</b></li>`}</ul>`;
    } else {
      const art = kind === 'gear' && !window.C2LITE ? C2.art('items/' + id, 'rewards/' + id) : '';
      if (kind === 'gear') h += `<div class="${art ? 'pv-thing' : 'pv-fact'}">${art ? `<img src="${art}" width="120" height="120" alt="">` : ''}<span>${esc(SLOT[i.slot])}. ${i.slot === 'pet' ? 'You can have one pet with you at a time.' : 'It goes on over any outfit, one thing there at a time.'}</span></div>`;
      if (kind === 'skin') h += '<p class="pv-fact">It replaces the whole outfit, face and hair included. Your gear stays on, and your own look comes back when you take it off.</p>';
      const inside = owns(i) ? null : ITEMS.find(b => b.kind === 'bundle' && b.items.includes(i.key) && !owns(b));
      if (inside) h += `<p class="pv-fact">Also part of the <button class="lite-link" type="button" data-open="bundle:${esc(inside.id)}">${esc(inside.name)}</button>.</p>`;
    }
    if (also && !owns(i)) h += `<p class="pv-fact${also.free ? ' earn' : ''}">${esc(also.text)}. <a href="${esc(also.href)}">Go there</a></p>`;
    return h;
  }
  const sheet = SP.create({ kits: K, boards: BD, intros: IN, get board3d(){ return window.ChessTwoBoard3D; }, later: () => ready ? null : later, offer, facts, drawOutfit,
    kinds: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.one])),
    perk: id => PK.perkMap[id], mine: () => ({ kit: me.kit, board: me.board === 'classic' ? '' : me.board, intro: me.intro }),
    poses: it => it.kind === 'emotes' ? moves(byKey[it.id]).map(m => ({ id: m.id, label: m.label })) : [['idle', 'Standing'], ['wave', 'Waving'], ['think', 'Thinking'], ['cheer', 'Cheering']].map(([id, label]) => ({ id, label })),
    act, login: (kind, id) => '/login?next=' + encodeURIComponent('/shop#item=' + find(kind, id).key), said: (kind, id) => { const i = find(kind, id); return said.get(i.key) || ''; },
    coins: () => user ? { have: me.coins, text: fmt(me.coins) } : null, fmt, getCoins: () => { location.hash = '#coins'; }, toast: C2.toast,
    focusBack: it => { drop(); said.clear(); const c = cardOf(it.kind === 'kit' ? 'kit:' + it.id : it.id), b = c && c.querySelector('.it-open'); if (b) b.focus({ preventScroll: true }); } });
  function open(i){ said.clear(); sheet.open({ kind: i.kind, id: i.id }); }
  sheet.el.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b){ const k = b.dataset.open.indexOf(':'); sheet.open({ kind: b.dataset.open.slice(0, k), id: b.dataset.open.slice(k + 1) }); } });
  function linked(){ const i = byKey[decodeURIComponent(location.hash.slice(6))]; history.replaceState(history.state, '', '#' + (i ? KINDS[i.kind].tab : 'all')); paint(); if (i && forSale(i)) open(i); }
  // low graphics turned on or off: the avatar changes its script, and the pictures are drawn again
  addEventListener('c2lite', async () => {
    if (window.C2LITE) sheet.flat(); drop(); ready = false; later = (window.C2LITE ? Promise.resolve() : C2.more()).then(() => C2Lite.a3()).catch(() => {});
    await later; ready3d(); paint();
  });

  $('guest-note').hidden = !!user; $('balance').hidden = $('f-can').hidden = $('f-new').hidden = !user;
  try { await load(); } catch (e){ list.innerHTML = `<div class="empty"><b>The Shop could not load</b><span>${esc(e.message)}</span><button class="btn primary" data-reload>Try again</button></div>`; return; }
  if (/^#item=/.test(location.hash)) linked(); else paint();
}));
