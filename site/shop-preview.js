// site/shop-preview.js: try anything in the Shop without leaving it.
// A sheet over the Shop with one stage: a single piece (pawn to king, white or black), the full board, or an opening
// show, in 2D and, for the first two, in 3D that turns under your finger, or your own avatar with the outfit, the gear or the
// moves. Any piece set can be put on any board, and the bar at the bottom buys or equips what you are looking at.
//
// Nothing is drawn here by hand: pieces come from kits.js, boards from boards.js, the 3D view from board3d.js and
// openings from intros.js, so a new or redrawn piece or board shows up by itself. The page (shop.js) keeps the
// Coins, what you own, and the buying; this file asks it through opts (see create).
//
// window.SquarelessShopPreview (module.exports in Node, for the tests).
;(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SquarelessShopPreview = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const TAU = Math.PI * 2, N = 8;
  const TYPES = ['p', 'n', 'b', 'r', 'q', 'k'];
  const NAMES = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
  // how big the game draws a piece, in squares: the official hitbox radius times PUCK_DRAW (engine/engine.js).
  // The Shop doesn't load the engine for one number; test/shop-preview.test.js fails if the two ever differ.
  const RAD = 0.342;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function startPieces() {
    const back = 'rnbqkbnr', out = [];
    for (let i = 0; i < N; i++) for (const [type, side, y] of [[back[i], 'b', 0.5], ['p', 'b', 1.5], ['p', 'w', 6.5], [back[i], 'w', 7.5]])
      out.push({ type, side, x: i + 0.5, y, alive: true });
    return out;
  }

  // ================= painting (2D) =================
  // the field as the game paints it: the theme's two colours, its decor, a faint grid and the coordinates
  function paintField(ctx, U, B, o) {
    const S = U * N;
    const g = ctx.createRadialGradient(U * 4, U * 4, U * 0.4, U * 4, U * 4, U * 6.3);
    g.addColorStop(0, B.felt); g.addColorStop(1, B.felt2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    if (B.decor) { ctx.save(); try { B.decor(ctx, U, N); } catch (e) { /* a theme's decor never stops the preview */ } ctx.restore(); }
    if (o && o.plain) return;
    ctx.strokeStyle = B.chalk + '.07)'; ctx.lineWidth = Math.max(1, U * 0.012); ctx.beginPath();
    for (let i = 1; i < N; i++) { ctx.moveTo(i * U, 0); ctx.lineTo(i * U, S); ctx.moveTo(0, i * U); ctx.lineTo(S, i * U); }
    ctx.stroke();
    ctx.fillStyle = B.chalk + '.13)';
    for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) { ctx.beginPath(); ctx.arc(i * U, j * U, Math.max(1, U * 0.022), 0, TAU); ctx.fill(); }
    paintCoords(ctx, U, B);
  }
  function paintCoords(ctx, U, B) {
    ctx.fillStyle = B.chalk + '.28)'; ctx.font = `500 ${Math.max(9, U * 0.15)}px "Chakra Petch",sans-serif`;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    for (let i = 0; i < N; i++) { ctx.fillText('abcdefgh'[i], i * U + U * 0.06, N * U - U * 0.06); ctx.fillText(String(8 - i), U * 0.06, i * U + U * 0.2); }
  }
  // a field is slow to paint (roots, cracks, grain) and never moves, so each one is painted once per size and kept
  const fields = new Map();
  function field(U, B, plain) {
    const px = Math.max(8, Math.round(U * N)), key = B.id + ':' + px + (plain ? 'p' : '');
    let c = fields.get(key);
    if (!c) {
      if (fields.size > 24) fields.clear();
      c = document.createElement('canvas'); c.width = c.height = px;
      paintField(c.getContext('2d'), px / N, B, { plain });
      fields.set(key, c);
    }
    return c;
  }
  // a whole board, its top left at (0, 0). kit '' leaves it empty; r is a piece's radius in squares
  function paintBoard(ctx, U, B, K, kit, o) {
    o = o || {};
    ctx.drawImage(field(U, B, o.plain), 0, 0, U * N, U * N);
    if (kit) for (const p of startPieces()) K.drawKitPiece(ctx, p, p.x * U, p.y * U, U * (o.r || RAD), kit, {});
  }
  // one frame of an opening show (k from 0 to 1) that ends on this board with this set
  function paintIntro(ctx, U, I, k, B, K, kit, o) {
    const S = U * N, r = U * ((o && o.r) || RAD);
    ctx.fillStyle = '#0d1512'; ctx.fillRect(0, 0, S, S);
    I.draw(ctx, k, { U, N, three: false, dino: K.drawDino,
      pieces: startPieces().map(p => ({ p, x: p.x, y: p.y })),
      piece: (p, x, y, s, a) => { ctx.save(); ctx.globalAlpha *= a; K.drawKitPiece(ctx, p, x * U, y * U, r * s, kit, {}); ctx.restore(); },
      board: a => { ctx.save(); ctx.globalAlpha = a; ctx.drawImage(field(U, B, o && o.plain), 0, 0, S, S); ctx.restore(); } });
  }
  // what a kit calls a piece ("Velociraptor"), or ''
  function pieceName(def, type) {
    const n = def && (def.pieceNames || def.dinos || def.animals);
    return (n && n[type]) || '';
  }

  // ================= 3D camera =================
  // how far back the camera must stand to keep the whole slab and the far pieces in view from this side
  const BOARD_PTS = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) BOARD_PTS.push([sx * 4.4, -0.42, sz * 4.4], [sx * 4.4, 0, sz * 4.4], [sx * 4, 1.6, sz * 4]);
  function boardDist(yaw, pitch, fov, aspect) {
    const t = Math.tan(fov * Math.PI / 360), sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    let d = 0;
    for (const [x, y, z] of BOARD_PTS) {
      const right = x * cy - z * sy, up = -x * sy * sp + y * cp - z * cy * sp, away = -(x * sy * cp + y * sp + z * cy * cp);
      d = Math.max(d, Math.abs(right) / (t * aspect) - away, Math.abs(up) / t - away);
    }
    return d * 1.02;
  }
  const TALL = { p: 0.7, n: 0.95, b: 0.95, r: 0.8, q: 1.1, k: 1.35 }; // roughly how high each piece stands, for framing it
  function pieceCam(type, yaw, pitch) { const h = TALL[type] || 1; return { x: 4, y: 4, h: h * 0.62, yaw, pitch, dist: 2.4 + h * 1.5, fov: 30 }; }

  // ================= what an item puts on the stage =================
  // item: {kind: 'kit' | 'board' | 'intro' | 'bundle' | 'skin' | 'gear' | 'emotes', id} (a kit's id, or a perk's id from perks.js)
  function sceneFor(item, perk, mine) {
    const s = { kit: mine.kit || 'classic', board: mine.board || 'classic', intro: '', skin: '', views: ['piece', 'board'], view: 'piece' };
    if (item.kind === 'kit') s.kit = item.id;
    else if (item.kind === 'board') { s.board = item.id.replace(/^board-/, ''); s.view = 'board'; }
    else if (item.kind === 'intro') { s.intro = item.id.replace(/^intro-/, ''); s.views = ['intro']; s.view = 'intro'; }
    else if (item.kind === 'skin' || item.kind === 'gear' || item.kind === 'emotes') { s.views = ['outfit']; s.view = 'outfit'; }
    else if (item.kind === 'bundle') {
      for (const it of perk.items) {
        if (it.startsWith('kit:')) s.kit = it.slice(4);
        else if (it.startsWith('board-')) s.board = it.slice(6);
        else if (it.startsWith('intro-')) s.intro = it.slice(6);
        else if (it.startsWith('skin-')) s.skin = it.slice(5);
      }
      s.views = ['board', 'piece'].concat(s.intro ? 'intro' : [], s.skin ? 'outfit' : []); s.view = 'board';
    }
    return s;
  }

  // ================= the sheet =================
  // opts: kits, boards, intros, board3d   the modules (kits.js, boards.js, intros.js, board3d.js)
  //       kinds                           what to call each kind of item: {kit: 'Piece set', ...}
  //       later()                         a promise while board3d is still loading, else null
  //       perk(id)                        an entry of perks.js
  //       mine()                          {kit, board, intro}: what the player has on
  //       offer(kind, id)                 {name, blurb, badge, price, mine, on, short, left, act, label}: what the bar shows for an
  //                                       item; act is '' when there is nothing to press
  //       act(kind, id, act)              does it (buy, on, off); resolves when the page's state is up to date
  //       login(kind, id)                 where a visitor logs in to buy it (act 'login')
  //       said(kind, id)                  what just happened to it ("It's yours..."), or ''
  //       facts(kind, id)                 ready HTML under the description: a bundle's parts, another way to get it
  //       coins(), fmt(n)                 {have, text}: the balance (null for a visitor), and a number as the site writes it
  //       getCoins()                      take the player to how Coins are earned
  //       poses(item)                     [{id, label}]: what the avatar can do on the stage
  //       drawOutfit(ctx, w, h, perkId, t, yaw, pose)   the player's avatar with that item on
  //       toast(text), focusBack(item)
  function create(opts) {
    const K = opts.kits, BD = opts.boards, IN = opts.intros;
    const RM = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    const VIEW_NAMES = { piece: 'Pieces', board: 'Board', intro: 'Intro', outfit: 'Avatar' };
    const store = { get: k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } } };

    const el = document.createElement('div');
    el.className = 'pv'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'pv-name');
    el.innerHTML = `<div class="pv-box">
      <div class="pv-head"><div><span class="eyebrow" data-pv="kind"></span><h3 id="pv-name"></h3></div>
        <button class="btn sm ghost" type="button" data-pv="close">Close</button></div>
      <div class="pv-body">
        <div class="pv-show">
          <div class="pv-stage" data-pv="stage" tabindex="0" role="group">
            <canvas class="pv-cv" data-pv="cv" aria-hidden="true"></canvas>
            <div class="pv-3d" data-pv="host" aria-hidden="true"></div>
          </div>
          <button class="pv-step prev" type="button" data-step="-1" aria-label="Previous piece">\u2039</button>
          <button class="pv-step next" type="button" data-step="1" aria-label="Next piece">\u203A</button>
          <div class="pv-cap"><b data-pv="cap" aria-live="polite"></b><span class="muted" data-pv="tip"></span></div>
        </div>
        <div class="pv-side">
          <p class="pv-blurb" data-pv="blurb"></p>
          <div class="pv-facts" data-pv="facts"></div>
          <div class="pv-modes" data-pv="modes">
            <div class="seg" data-pv="views" role="group" aria-label="What to show"></div>
            <div class="seg" data-pv="dims" role="group" aria-label="2D or 3D"><button type="button" data-dim="2d">2D</button><button type="button" data-dim="3d">3D</button></div>
          </div>
          <div class="pv-pieces" data-pv="pieces">
            <div class="pv-strip" data-pv="strip" role="radiogroup" aria-label="Piece"></div>
            <div class="seg" data-pv="sides" role="group" aria-label="Colour"><button type="button" data-side="w">White</button><button type="button" data-side="b">Black</button></div>
          </div>
          <div class="pv-pick" data-pv="poserow"><span class="pv-lab" data-pv="posename"></span><div class="pv-poses" data-pv="poses" role="group" aria-label="What your avatar does"></div></div>
          <button class="btn sm" type="button" data-pv="again">Play it again</button>
          <div class="pv-pick" data-pv="kitrow"><span class="pv-lab">Pieces: <b data-pv="kitname"></b></span><div class="pv-row" data-pv="kits" role="radiogroup" aria-label="Piece set to try"></div></div>
          <div class="pv-pick" data-pv="boardrow"><span class="pv-lab">Board: <b data-pv="boardname"></b></span><div class="pv-row" data-pv="boards" role="radiogroup" aria-label="Board to try"></div></div>
        </div>
      </div>
      <div class="pv-buy" data-pv="buy" aria-live="polite"></div>
    </div>`;
    document.body.append(el);
    const $ = {}; for (const n of el.querySelectorAll('[data-pv]')) $[n.dataset.pv] = n;
    $.name = el.querySelector('#pv-name');

    let S = null;          // what is on the stage: sceneFor's scene plus {item, type, side, dim}
    let b3 = null, b3Board = '', no3d = false; // the one 3D view, made the first time it is asked for and freed on closing
    let raf = 0, last = 0, awake = 0, busy = false, pushed = false;
    const cam = { yaw: 0, pitch: 0, held: false };
    const show = { t: 0, done: false };        // the opening show's clock
    let one = null, all = null;                // the 3D view's pieces (it tracks them as objects)
    const cv = $.cv, ctx = cv.getContext('2d');

    const def = () => K.kitMap[S.kit], theme = () => BD.map[S.board] || BD.map.classic;
    const in3d = () => S.dim === '3d' && (S.view === 'piece' || S.view === 'board');

    // ---- radio rows: one tab stop, arrows move, like native radio buttons ----
    function radios(host, list, pick) {
      host.innerHTML = '';
      for (const it of list) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'pv-opt'; b.dataset.id = it.id; b.title = it.label;
        b.setAttribute('role', 'radio'); b.setAttribute('aria-label', it.label);
        const c = document.createElement('canvas'); c.width = c.height = 88; c.setAttribute('aria-hidden', 'true'); b.append(c);
        if (it.text) { const s = document.createElement('span'); s.textContent = it.text; b.append(s); }
        b._draw = it.draw; host.append(b);
      }
      host._pick = pick;
    }
    function mark(host, id) {
      for (const b of host.children) { const on = b.dataset.id === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
    }
    function drawRow(host) {
      for (const b of host.children) { const c = b.firstChild, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); b._draw(x, c.width); }
    }
    for (const host of [$.strip, $.kits, $.boards]) {
      host.addEventListener('click', e => { const b = e.target.closest('.pv-opt'); if (b) host._pick(b.dataset.id); });
      host.addEventListener('keydown', e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
        const all = [...host.children], i = all.findIndex(b => b.getAttribute('aria-checked') === 'true'), b = all[(i + d + all.length) % all.length];
        e.preventDefault(); host._pick(b.dataset.id); b.focus(); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    }
    function buildRows() {
      radios($.strip, TYPES.map(t => ({ id: t, label: NAMES[t], text: NAMES[t], draw: (x, s) => K.drawKitPiece(x, { type: t, side: S.side }, s / 2, s * 0.54, s * 0.31, S.kit, {}) })), setType);
      const tag = (kind, id, name) => { const o = opts.offer(kind, id); return name + ', ' + (o.price ? `${o.price} Coins` : o.reward ? 'a boss reward' : 'yours'); };
      const pose = opts.poses ? opts.poses(S.item) : []; if (!pose.some(p => p.id === S.pose)) S.pose = pose.length ? pose[0].id : '';
      $.poses.innerHTML = ''; for (const p of pose) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.dataset.pose = p.id; b.textContent = p.label; $.poses.append(b); }
      radios($.kits, K.kits.map(k => ({ id: k.id, label: tag('kit', k.id, k.name), draw: (x, s) => K.drawKitPiece(x, { type: 'n', side: 'w' }, s / 2, s * 0.54, s * 0.33, k.id, {}) })), id => swap('kit', id));
      radios($.boards, BD.BOARDS.map(b => ({ id: b.id, label: tag('board', 'board-' + b.id, b.name), draw: (x, s) => x.drawImage(field(24, b, true), 0, 0, s, s) })), id => swap('board', id));
      drawRow($.kits); drawRow($.boards);
    }

    // ---- choosing ----
    // trying another set or board while looking at one of that kind makes it the item in hand; a bundle that no longer
    // matches what is on the stage gives way to the part you picked
    function swap(kind, id) {
      if (S[kind] === id) return;
      S[kind] = id;
      if (S.item.kind === kind || S.item.kind === 'bundle') {
        S.item = { kind, id: kind === 'board' ? 'board-' + id : id };
        S.views = ['piece', 'board']; if (!S.views.includes(S.view)) S.view = 'board';
      }
      sync();
    }
    function setType(t) { S.type = t; sync(); }
    function step(d) { setType(TYPES[(TYPES.indexOf(S.type) + d + TYPES.length) % TYPES.length]); }
    function setView(v) { S.view = v; resetCam(); if (v === 'intro') replay(!RM.matches); sync(); }
    function setDim(d) {
      S.soon = false;
      if (d === '3d' && !open3d()) return;
      S.dim = d; store.set('squareless-shop-view', d); resetCam(); sync();
    }
    function resetCam() { cam.held = false; cam.yaw = S.view === 'piece' ? -0.35 : 0; cam.pitch = S.view === 'piece' ? 0.42 : 0.99; }
    function replay(go) { show.t = go ? 0 : 1e9; show.done = !go; $.again.hidden = S.view !== 'intro' || !show.done; wake(); }

    // ---- the page around the stage ----
    function press(host, key, val) { for (const b of host.children) b.setAttribute('aria-pressed', String(b.dataset[key] === val)); }
    function sync() {
      const o = opts.offer(S.item.kind, S.item.id), k = def(), pieces = S.view === 'piece', field2 = S.view === 'piece' || S.view === 'board';
      $.kind.textContent = (opts.kinds || {})[S.item.kind] || '';
      $.name.textContent = o.name; $.blurb.textContent = o.blurb || ''; $.facts.innerHTML = opts.facts ? opts.facts(S.item.kind, S.item.id) : '';
      $.views.innerHTML = S.views.map(v => `<button type="button" data-view="${v}">${VIEW_NAMES[v]}</button>`).join('');
      $.views.hidden = S.views.length < 2; press($.views, 'view', S.view);
      $.dims.hidden = !field2; press($.dims, 'dim', S.dim); $.modes.hidden = S.views.length < 2 && !field2;
      const out = S.view === 'outfit'; $.poserow.hidden = !out || !!(root.C2LITE); press($.poses, 'pose', S.pose); $.posename.textContent = S.item.kind === 'emotes' ? 'The moves in this pack' : 'See it while';
      $.pieces.hidden = !pieces; press($.sides, 'side', S.side);
      for (const b of el.querySelectorAll('.pv-step')) b.hidden = !pieces;
      $.kitrow.hidden = $.boardrow.hidden = S.view === 'outfit';
      $.again.hidden = S.view !== 'intro' || !show.done;
      mark($.strip, S.type); mark($.kits, S.kit); mark($.boards, S.board);
      if (pieces) drawRow($.strip);
      $.kitname.textContent = k.name; $.boardname.textContent = theme().name;
      const own = pieceName(k, S.type), side = S.side === 'w' ? 'White' : 'Black';
      $.cap.textContent = pieces ? `${side} ${NAMES[S.type].toLowerCase()}${own ? ': ' + own : ''}` : S.view === 'board' ? `${k.name} on ${theme().name}` : '';
      $.tip.textContent = in3d() ? 'Drag to turn' : pieces ? (root.matchMedia && root.matchMedia('(pointer: coarse)').matches ? 'Swipe for the next piece' : 'Arrows for the next piece') : out && !root.C2LITE ? 'Drag to turn' : '';
      $.stage.setAttribute('aria-label', in3d() ? '3D preview. Left and right arrows turn it.' : pieces ? 'Preview. Left and right arrows change the piece.' : out ? 'Your avatar. Left and right arrows turn it.' : 'Preview');
      el.classList.toggle('is3d', in3d());
      buyBar(); wake();
    }
    function buyBar() {
      const mine = opts.mine(), rows = [S.item], add = (kind, id, have) => { if (S.item.kind !== 'bundle' && S.item.kind !== kind && id !== have) rows.push({ kind, id: kind === 'board' ? 'board-' + id : id }); };
      add('kit', S.kit, mine.kit || 'classic'); add('board', S.board, mine.board || 'classic');
      const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), bal = opts.coins(), coin = '<i class="coin" aria-hidden="true"></i>';
      $.buy.innerHTML = rows.map(r => {
        const o = opts.offer(r.kind, r.id), what = opts.said ? opts.said(r.kind, r.id) : '', data = `data-kind="${r.kind}" data-id="${esc(r.id)}"`;
        let line, btn = '';
        if (o.mine) line = `<span class="pv-ok">${esc(what || (o.on ? 'Yours, and equipped' : 'Yours'))}</span>`;
        else if (o.reward) line = `<span class="muted">${esc(o.badge)}</span>`;
        else line = `<span class="price">${coin}${esc(opts.fmt(o.price))}<span class="sr-only"> Coins</span></span>` + (!bal ? '<span class="muted">Coins come from playing.</span>' : o.short ? `<span class="pv-need">You have ${esc(bal.text)}, so ${esc(opts.fmt(o.short))} to go<span class="bar" aria-hidden="true"><i style="width:${Math.round(bal.have / o.price * 100)}%"></i></span></span>` : `<span class="muted">You have ${esc(bal.text)}. ${o.left ? esc(opts.fmt(o.left)) : 'None'} left after.</span>`);
        if (o.short) btn = '<button class="btn" type="button" data-coins="1">How to earn Coins</button>';
        else if (o.act === 'login') btn = `<a class="btn primary" href="${esc(opts.login(r.kind, r.id))}">${esc(o.label)}</a>`;
        else if (o.act) btn = `<button class="btn${o.act === 'off' ? '' : ' primary'}" type="button" data-act="${o.act}" ${data}>${esc(o.label)}</button>`;
        return `<div class="pv-item${what ? ' got' : ''}"><span class="pv-what">${rows.length > 1 ? `<b>${esc(o.name)}</b>` : ''}${line}</span>${btn}</div>`;
      }).join('');
    }

    // ---- 3D ----
    function open3d() {
      if (b3) return true;
      const soon = !no3d && opts.later && opts.later();
      if (soon) { // stays in 2D until the scripts are in, then turns to 3D unless 2D was picked meanwhile
        const at = S; at.soon = true;
        soon.then(() => { if (S === at && at.soon && S.view !== 'intro' && open3d()) { S.dim = '3d'; resetCam(); sync(); } });
        return false;
      }
      const B3D = opts.board3d;
      if (!no3d && B3D) try { b3 = B3D.create($.host, { N, surface: 512, onLost: () => { drop3d(); if (S) { no3d = true; S.dim = '2d'; opts.toast('3D stopped on this device. Back to 2D.'); sync(); } } }); } catch (e) { b3 = null; }
      if (!b3) { no3d = true; opts.toast('Your browser can\u2019t show 3D here, so this stays in 2D.'); return false; }
      b3Board = ''; return true;
    }
    function drop3d() { if (b3) { const b = b3; b3 = null; try { b.dispose(); } catch (e) { /* already gone */ } } one = all = null; }
    function draw3d() {
      const B = theme(), kit = S.kit === 'classic' ? '' : S.kit;
      if (b3Board !== B.id) { b3Board = B.id; const x = b3.surfaceCtx, s = b3.surface.width; x.clearRect(0, 0, s, s); paintCoords(x, s / N, B); }
      let pieces, orbit;
      if (S.view === 'piece') {
        if (!one) one = { x: 4, y: 4, alive: true };
        one.type = S.type; one.side = S.side; pieces = [one]; all = null;
        orbit = pieceCam(S.type, cam.yaw, cam.pitch);
      } else {
        pieces = all || (all = startPieces()); one = null;
        const r = $.host.getBoundingClientRect();
        orbit = { x: 4, y: 4, h: 0, yaw: cam.yaw, pitch: cam.pitch, fov: 26, dist: boardDist(cam.yaw, cam.pitch, 26, r.width / Math.max(1, r.height) || 1) };
      }
      b3.render({ pieces, orbit, flip: false, kit, kitDef: kit ? def() : null, rad: () => RAD, board3d: B.b3 || null, avatars: {} });
    }

    // ---- 2D ----
    function fitCanvas() {
      const px = Math.round((cv.getBoundingClientRect().width || 360) * Math.min(2, root.devicePixelRatio || 1));
      if (cv.width !== px) cv.width = cv.height = px;
      return px;
    }
    function draw2d(dt) {
      const s = fitCanvas(), B = theme();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, s, s);
      if (S.view === 'piece') { // the piece up close, over the near left corner of the board, where a theme's decor is
        const U = s / 3, f = field(U, B, true); ctx.drawImage(f, 0, 5 * f.height / 8, 3 * f.width / 8, 3 * f.height / 8, 0, 0, s, s);
        K.drawKitPiece(ctx, { type: S.type, side: S.side }, s / 2, s * 0.53, s * 0.31, S.kit, {});
      } else if (S.view === 'board') paintBoard(ctx, s / N, B, K, S.kit);
      else if (S.view === 'intro') {
        const I = IN.map[S.intro]; show.t += dt;
        const k = Math.min(1, show.t / I.dur);
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, s, s); ctx.clip();
        try { paintIntro(ctx, s / N, I, k, B, K, S.kit); } catch (e) { paintBoard(ctx, s / N, B, K, S.kit); }
        ctx.restore();
        if (k >= 1 && !show.done) { show.done = true; $.again.hidden = false; }
      } else if (S.view === 'outfit') { show.t += dt; opts.drawOutfit(ctx, s, s, S.item.id, show.t, cam.held ? cam.yaw : null, S.pose); }
    }

    // ---- the loop: runs only while something on the stage moves ----
    function moving() { return S.view === 'intro' ? !show.done : S.view === 'outfit' || in3d() ? !RM.matches || performance.now() < awake : false; }
    function wake() { awake = performance.now() + 1600; if (!raf && S) { last = performance.now(); raf = root.requestAnimationFrame(frame); } }
    function frame(now) {
      raf = 0; if (!S) return;
      const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
      if (in3d()) {
        if (S.view === 'piece' && !cam.held && !RM.matches) cam.yaw += dt * 0.55; // a slow turntable until you take hold of it
        try { draw3d(); } catch (e) { console.error('shop preview, 3D', e); drop3d(); no3d = true; S.dim = '2d'; sync(); return; }
      } else draw2d(dt);
      if (moving() && !raf) raf = root.requestAnimationFrame(frame);
    }

    // ---- hands on the stage: drag turns 3D, a swipe changes the piece in 2D ----
    let drag = null;
    const turn = (dx, dy) => { cam.held = true; cam.yaw -= dx * 0.01; if (dy) cam.pitch = clamp(cam.pitch + dy * 0.006, 0.12, 1.35); wake(); };
    $.stage.addEventListener('pointerdown', e => {
      if (e.button) return;
      drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mouse: e.pointerType === 'mouse' };
      if (in3d() || S.view === 'outfit') { if (S.view === 'outfit' && !cam.held) cam.yaw = 0; cam.held = true; }
      try { $.stage.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ }
    });
    $.stage.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (in3d()) turn(dx, drag.mouse ? dy : 0); // a finger moving up or down scrolls the sheet instead
      else if (S.view === 'outfit') turn(-dx, 0);
    });
    $.stage.addEventListener('pointerup', e => {
      const d = drag; drag = null; if (!d || in3d() || S.view !== 'piece') return;
      const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
    });
    $.stage.addEventListener('pointercancel', () => { drag = null; });
    $.stage.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (in3d() && (d || e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); turn(d ? d * 16 : 0, e.key === 'ArrowUp' ? 16 : e.key === 'ArrowDown' ? -16 : 0); }
      else if (d && S.view === 'piece') { e.preventDefault(); step(d); }
      else if (d && S.view === 'outfit') { e.preventDefault(); if (!cam.held) cam.yaw = 0; turn(-d * 24, 0); }
    });

    el.addEventListener('click', async e => {
      if (e.target === el || e.target.closest('[data-pv="close"]')) return close();
      const b = e.target.closest('button'); if (!b || !S) return;
      if (b.dataset.step) return step(+b.dataset.step);
      if (b.dataset.view) return setView(b.dataset.view);
      if (b.dataset.pose) { S.pose = b.dataset.pose; show.t = 0; return sync(); }
      if (b.dataset.dim) return setDim(b.dataset.dim);
      if (b.dataset.side) { S.side = b.dataset.side; return sync(); }
      if (b === $.again) return replay(true);
      if (b.dataset.coins) return close(opts.getCoins);
      if (b.dataset.act && !busy) {
        busy = true; b.disabled = true;
        try { await opts.act(b.dataset.kind, b.dataset.id, b.dataset.act); } finally {
          busy = false;
          if (S) { buildRows(); sync(); if (!el.contains(document.activeElement)) ($.buy.querySelector('button, a') || $.stage).focus({ preventScroll: true }); } // the pressed button is gone: keep the keyboard in the sheet
        }
      }
    });
    el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    root.addEventListener('popstate', () => { if (S && pushed) { pushed = false; close(); } }); // the phone's Back button closes the sheet, not the Shop
    if (root.ResizeObserver) new root.ResizeObserver(() => { if (S) wake(); }).observe($.stage);

    // ---- open and close ----
    // o.dim: '2d' or '3d'; without it, the last one used here, else the one the player plays in
    function open(item, o) {
      o = o || {};
      const again = !!S;
      S = Object.assign(sceneFor(item, opts.perk(item.id), opts.mine()), { item, type: o.type || 'n', side: 'w', dim: '2d' });
      if (item.kind === 'kit') S.type = o.type || 'p'; // a set starts at its pawn; click on through to the king
      el.hidden = false; modal(el, true);
      if (!again && root.history && root.history.pushState) try { root.history.pushState({ pv: 1 }, ''); pushed = true; } catch (e) { pushed = false; }
      const dim = o.dim || store.get('squareless-shop-view') || store.get('chess-two-view');
      if (dim === '3d' && !root.C2LITE && S.view !== 'intro' && open3d()) S.dim = '3d';
      if (o.dim && S.dim === o.dim) store.set('squareless-shop-view', o.dim);
      buildRows(); setView(S.view);
      for (const r of [$.kits, $.boards]) { const b = r.querySelector('[aria-checked="true"]'); if (b) r.scrollLeft = b.offsetLeft - r.clientWidth / 2 + b.offsetWidth / 2; }
      el.querySelector('.pv-body').scrollTop = 0;
      $.stage.focus({ preventScroll: true });
    }
    function close(then) {
      if (!S) return;
      const item = S.item; S = null; drag = null;
      root.cancelAnimationFrame(raf); raf = 0; drop3d(); no3d = false; fields.clear();
      el.hidden = true; modal(el, false);
      if (pushed) { pushed = false; if (then) root.addEventListener('popstate', () => setTimeout(then, 0), { once: true }); root.history.back(); }
      else if (then) then();
      if (!then && opts.focusBack) opts.focusBack(item);
    }
    // low graphics came on: the 3D board goes, the preview stays open in 2D
    function flat() { if (!S) return; S.soon = false; S.dim = '2d'; drop3d(); sync(); wake(); }
    return { el, open, close, flat, sync: () => { if (S) { buildRows(); sync(); } }, get isOpen() { return !!S; }, get scene() { return S && Object.assign({}, S); }, get view3d() { return b3; } };
  }

  // a sheet over the page: everything behind it stops taking clicks, focus and scrolling
  function modal(el, on) {
    for (const n of document.body.children) if (n !== el && n.tagName !== 'SCRIPT' && !n.classList.contains('toast')) n.inert = on;
    document.documentElement.style.overflow = on ? 'hidden' : '';
  }

  return { create, modal, paintBoard, paintIntro, paintField, startPieces, sceneFor, pieceName, boardDist, TYPES, NAMES, RAD };
});
