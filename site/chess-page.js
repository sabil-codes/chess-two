// The regular chess page (site/chess.html): the lobby, games against the computer, two players on one screen, online
// games through server/chess.js (/chess-ws), and going over finished games.
// The rules are engine/chess.js, the computer is engine/chess-ai.js in a Web Worker, the board is site/chess-board.js.
// Addresses: /chess, ?ranked=5+0, ?join=<code>, ?challenge=<id>, ?game=<id> (a saved online game), ?local=<id> (a game
// against the computer, kept in this browser only).
addEventListener('DOMContentLoaded', () => C2.ready(user => {
  'use strict';
  const C = window.RegularChess, AI = window.RegularChessAI, P = window.RegularChessPieces, esc = C2.esc;
  const $ = id => document.getElementById(id), main = document.querySelector('main');
  const TCS = { '1+0': 'Bullet', '3+2': 'Blitz', '5+0': 'Blitz', '10+0': 'Rapid', '15+10': 'Rapid', '30+0': 'Classical' }, RANKED = ['3+2', '5+0', '10+0', '15+10'];
  const tcMs = id => { const [m, s] = id.split('+').map(Number); return { base: m * 60000, inc: s * 1000 }; };
  const tcText = id => { if (!id) return 'No clock'; const [m, s] = id.split('+').map(Number); return m + ' min' + (s ? ' + ' + s + ' s a move' : ''); };
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('regular-chess-' + k)); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { if (v === null) localStorage.removeItem('regular-chess-' + k); else localStorage.setItem('regular-chess-' + k, JSON.stringify(v)); } catch (e) {} },
  };
  const other = s => s === 'w' ? 'b' : 'w', SIDE = { w: 'White', b: 'Black' };
  const sound = n => { if (window.SquarelessSfx) SquarelessSfx.play(n); };
  const say = t => { $('say').textContent = ''; setTimeout(() => { $('say').textContent = t; }, 30); };
  const clean = () => history.replaceState(null, '', '/chess');

  // S is the game on the page: {kind: 'cpu' | 'two' | 'online' | 'review', game, side, names: {w, b}, tc, clk, over, ...}
  let S = null, view = null, flip = false, hints = store.get('hints', true), sureT = 0;
  const board = new RegularChessBoard($('board'), { onMove: playMine, onPremove: m => { if (m) say('Premove set: ' + m.slice(0, 2) + ' to ' + m.slice(2, 4)); drawStatus(); } });

  // for the challenge cards (site/site.js): is there a game on this page, and which challenge does it wait on itself
  C2.inGame = () => S && !S.over && S.kind !== 'review' && !$('play').hidden ? S.kind === 'online' ? 'online' : 'local' : null;
  C2.waitingFor = () => NET.cid || q0.get('challenge');
  const q0 = new URLSearchParams(location.search);

  // ---------- views ----------
  function show(which) {
    for (const id of ['lobby', 'wait', 'play']) $(id).hidden = id !== which;
    main.classList.toggle('playing', which === 'play');
    if (which !== 'play') document.title = 'Regular chess \u00B7 Squareless Chess';
  }

  // ---------- the clocks ----------
  const running = () => S && S.clk && S.clk.run && !S.over;
  function left(side) {
    if (!S.clk) return 0;
    return Math.max(0, S.clk[side] - (running() && S.game.turn === side ? performance.now() - S.clk.at : 0));
  }
  const fmt = ms => {
    if (ms < 20000) return (Math.floor(ms / 100) / 10).toFixed(1);
    const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  function setClock(c, run) { S.clk = { w: c.w, b: c.b, run: !!run, at: performance.now() }; }
  // local games keep their own clocks: called just before a move is made
  function pressClock() {
    if (!S.clk || S.kind === 'online') return;
    const t = S.game.turn, l = left(t);
    S.clk[t] = l + (S.game.list.length >= 2 ? tcMs(S.tc).inc : 0); S.clk.at = performance.now(); S.clk.run = S.game.list.length >= 1;
  }
  function drawClocks() {
    if (!S || !S.clk) return;
    for (const s of ['w', 'b']) {
      const e = document.querySelector(`.rc-clock[data-side="${s}"]`); if (!e) continue;
      const ms = left(s), on = S.game.turn === s && running();
      e.textContent = fmt(ms); e.classList.toggle('on', on); e.classList.toggle('low', ms < 20000);
    }
  }
  setInterval(() => {
    if (!S || !S.clk || S.over) return;
    drawClocks();
    if (S.kind !== 'online' && running() && left(S.game.turn) <= 0) {
      const t = S.game.turn; S.clk[t] = 0; S.clk.run = false;
      const can = S.game.canMate(other(t));
      end({ winner: can ? other(t) : 'draw', code: 'time', reason: SIDE[t] + ' ran out of time' + (can ? '' : ', and the other side can\u2019t checkmate') });
    }
  }, 100);

  // ---------- drawing ----------
  let shownKey = '', shownGame = null;
  // the game as it stood after `view` moves (null: now)
  function shown() {
    if (view === null || view >= S.game.list.length) return S.game;
    const k = S.game.list.slice(0, view).map(m => m.uci).join(' ');
    if (!shownGame || shownKey !== k) { shownKey = k; shownGame = C.create(S.game.startFen); for (const m of S.game.list.slice(0, view)) shownGame.move(m.uci); }
    return shownGame;
  }
  function draw() {
    if (!S) return;
    const g = shown(), live = g === S.game && !S.over, last = g.list[g.list.length - 1];
    const me = S.kind === 'two' ? 'both' : S.side;
    board.show({ game: g, flip, last: last ? [last.from, last.to] : null, check: g.inCheck() ? g.kingSquare(g.turn) : null, hints,
      turnOf: live && S.kind !== 'review' ? me : null, premove: live && (S.kind === 'cpu' || S.kind === 'online') ? S.side : null });
    drawBars(g); drawMoves(); drawStatus(); drawButtons(); drawClocks();
  }
  const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  function drawBars(g) {
    let diff = 0; const took = { w: [], b: [] };
    for (const p of g.pieces()) if (p.type !== 'k') diff += (p.color === 'w' ? 1 : -1) * WORTH[p.type];
    for (const m of g.list) if (m.captured) took[m.color].push(m.captured);
    const inCheck = g.inCheck() ? g.turn : null, mate = inCheck && !g.moves().length;
    const bar = s => {
      const n = S.names[s], o = other(s);
      const cap = took[s].sort((x, y) => WORTH[x] - WORTH[y]).map(t => P.svg(t, o, 'cap')).join('');
      const up = (s === 'w' ? diff : -diff);
      const who = n.link ? `<a href="/u?name=${encodeURIComponent(n.name)}">${esc(n.name)}</a>` : esc(n.name);
      return `${n.user ? C2.avatar(n.user) : `<span class="avatar" aria-hidden="true">${P.svg('k', s)}</span>`}<span class="nm"><b>${who}${n.elo ? ` <span class="muted num">${esc(n.elo)}</span>` : ''}</b>`
        + `<small>${cap}${up > 0 ? `<span class="up" title="Ahead in pieces">+${up}</span>` : ''}${S.away && S.away[s] ? '<span class="up">Away</span>' : ''}</small></span>`
        + (s === inCheck ? `<span class="pill loss">${mate ? 'Checkmate' : 'Check'}</span>` : '') + (S.clk ? `<span class="rc-clock" data-side="${s}" role="timer" aria-label="${SIDE[s]}\u2019s clock"></span>` : '');
    };
    $('bar-top').innerHTML = bar(flip ? 'w' : 'b'); $('bar-low').innerHTML = bar(flip ? 'b' : 'w');
  }
  const MARK = { blunder: ['??', 'Blunder'], mistake: ['?', 'Mistake'], slip: ['?!', 'Slip'] };
  function drawMoves() {
    const list = S.game.list, at = view === null ? list.length : view;
    let html = '';
    for (let i = 0; i < list.length; i += 2) {
      html += `<span>${i / 2 + 1}.</span>`;
      for (const j of [i, i + 1]) if (list[j]) {
        const mark = S.marks && S.marks[j] && MARK[S.marks[j]];
        html += `<button type="button" data-n="${j + 1}"${at === j + 1 ? ' class="on" aria-current="true"' : ''}>${esc(list[j].san)}${mark ? `<em title="${mark[1]}">${mark[0]}</em>` : ''}</button>`;
      }
    }
    const box = $('moves'); box.innerHTML = html || '<p>Moves will show here.</p>';
    const on = box.querySelector('.on'); if (on) box.scrollTop = Math.max(0, on.offsetTop - box.offsetTop - box.clientHeight / 2);
    $('n-first').disabled = $('n-prev').disabled = at === 0; $('n-next').disabled = $('n-last').disabled = at === list.length;
  }
  function drawStatus() {
    if (!S) return;
    const g = S.game, kind = { cpu: 'Against the computer', two: 'Two players, one screen', online: S.rated ? 'Rated game' : 'Friendly game', review: S.rated === undefined ? 'Game review' : S.rated ? 'Rated game review' : 'Friendly game review' }[S.kind];
    $('g-kind').textContent = kind; $('g-tc').textContent = tcText(S.tc);
    let t, sub = '';
    if (S.over) {
      const o = S.over;
      t = !o.winner ? o.reason + '.' : o.winner === 'draw' ? 'Draw. ' + o.reason + '.' : (S.side ? (o.winner === S.side ? 'You won. ' : 'You lost. ') : SIDE[o.winner] + ' won. ') + o.reason + '.';
      if (o.elo && S.side) { const e = o.elo[S.side], d = e.after - e.before; sub = `Your regular chess rating: ${e.after} (${d >= 0 ? '+' : ''}${d})`; }
      if (o.winner === null) sub = 'It doesn\u2019t count, and no rating changed.';
    } else if (S.kind === 'online' && S.lost) t = 'Connection lost. Trying to get you back in\u2026';
    else {
      const mine = S.kind === 'two' ? true : g.turn === S.side;
      t = S.kind === 'two' ? SIDE[g.turn] + ' to move.' : mine ? 'Your move.' : S.kind === 'cpu' ? 'The computer is thinking\u2026' : S.names[g.turn].name + ' to move.';
      if (g.inCheck()) t = S.kind === 'two' ? SIDE[g.turn] + ' is in check. ' + t : mine ? 'You\u2019re in check. ' + t : S.kind === 'cpu' ? 'The computer is in check, and thinking\u2026' : S.names[g.turn].name + ' is in check, and it\u2019s their move.';
      if (board.pre) sub = 'Your next move is set: ' + board.pre.slice(0, 2) + ' to ' + board.pre.slice(2, 4) + '. Press Escape or tap the board to cancel it.';
      else if (S.kind === 'online' && g.list.length < 2) sub = 'The clocks start once both sides have moved. Make your first move within 30 seconds.';
      else if (S.kind === 'online' && S.away && S.away[other(S.side)]) sub = S.names[other(S.side)].name + ' has left. They lose if they aren\u2019t back in a minute.';
      document.title = (S.kind !== 'two' && mine ? 'Your move' : t.replace(/\.$/, '')) + ' \u00B7 Regular chess';
    }
    if (view !== null && !S.over) sub = 'You\u2019re looking at an earlier move. The game carries on at the latest one.';
    if ($('g-status').textContent !== t) $('g-status').textContent = t;
    $('g-sub').textContent = sub; $('g-sub').hidden = !sub;
    const ask = $('g-ask'), offered = S.kind === 'online' && !S.over && S.offer === other(S.side), again = S.over && S.again === other(S.side || 'w') && S.kind === 'online';
    ask.innerHTML = offered ? '<button class="btn primary sm" data-a="take-draw" type="button">Accept the draw</button><button class="btn sm" data-a="no-draw" type="button">Decline</button>' : '';
    ask.hidden = !offered;
    if (offered) { $('g-sub').textContent = S.names[other(S.side)].name + ' offers a draw.'; $('g-sub').hidden = false; }
    if (again) { $('g-sub').textContent = (sub ? sub + '. ' : '') + S.names[other(S.side)].name + ' wants a rematch.'; $('g-sub').hidden = false; }
    $('type-move').hidden = !!S.over || S.kind === 'review';
  }
  function drawButtons() {
    const b = (a, text, cls) => `<button class="btn ${cls || ''}" type="button" data-a="${a}">${text}</button>`, n = S.game.list.length;
    let h = '';
    if (S.kind === 'online' && !S.over) h = (n < 2 ? b('abort', 'Call it off') : b('draw', S.offer === S.side ? 'Draw offered' : 'Offer a draw') + b('resign', 'Resign'));
    else if (S.kind === 'online') h = (S.over.winner !== null ? b('rematch', S.again === S.side ? 'Asked for a rematch' : 'Rematch', 'primary') : '') + (S.rated ? b('next', 'Find another game') : '') + (S.saved ? b('review', 'Go over the game') : '') + b('home', 'Back');
    else if (S.kind === 'review') h = b('home', 'Back') + b('pgn', 'Copy as PGN');
    else if (S.over) h = b('again', 'Play again', 'primary') + (n ? b('review', 'Go over the game') : '') + b('home', 'Back');
    else h = (S.clk ? '' : b('undo', 'Take back')) + (S.kind === 'cpu' ? b('resign', 'Resign') : '') + b('home', 'Back');
    $('g-btns').innerHTML = h;
    const u = $('g-btns').querySelector('[data-a="undo"]'); if (u) u.disabled = !(S.kind === 'two' ? n : n > (S.side === 'b' ? 1 : 0));
    const q = $('g-btns').querySelector('[data-a="draw"]'); if (q) q.disabled = S.offer === S.side;
    const r = $('g-btns').querySelector('[data-a="rematch"]'); if (r) r.disabled = S.again === S.side;
  }
  function tools() {
    $('t-hints').textContent = hints ? 'Move dots on' : 'Move dots off'; $('t-hints').setAttribute('aria-pressed', String(hints));
    const m = window.SquarelessSfx && SquarelessSfx.muted(); $('t-sound').textContent = m ? 'Sound off' : 'Sound on'; $('t-sound').setAttribute('aria-pressed', String(!m));
  }

  // ---------- calls: check, checkmate and how it ended, on the board, in the half of the player it is about (site/calls.js) ----------
  const L = window.SquarelessCalls, FILES = 'abcdefgh';
  const nameOf = s => S.kind === 'cpu' && s !== S.side ? 'The computer' : S.names[s].name;
  const callWho = () => ({ me: S.kind === 'two' ? null : S.side, names: { w: nameOf('w'), b: nameOf('b') } });
  const hush = key => { for (const o of $('board').querySelectorAll('.rc-call')) if (!key || o.dataset.side === key) o.remove(); };
  // king: the square of the king it is about, to be left clear
  function call(c, king) {
    if (!L || !c) return;
    const x = king ? FILES.indexOf(king[0]) : 0, y = king ? +king[1] : 0, clear = king ? [{ x: (flip ? 7 - x : x) + .5, y: (flip ? y - 1 : 8 - y) + .5 }] : [];
    const e = document.createElement('div'), life = c.kind === 'end' ? 2600 : 1600;
    e.dataset.side = c.side || 'all'; hush(c.kind === 'end' ? null : e.dataset.side);
    e.className = 'rc-call is-' + c.kind; e.setAttribute('aria-hidden', 'true'); // screen readers hear it from #say
    e.style.top = L.row(c.side, flip ? 'b' : 'w', clear) * 12.5 + '%'; e.style.setProperty('--life', life + 'ms');
    e.innerHTML = `<b>${c.side ? `<i class="${c.side}"></i>` : ''}${esc(c.text)}</b>${c.sub ? esc(c.sub) : ''}`;
    $('board').append(e); setTimeout(() => e.remove(), life);
  }

  // ---------- playing ----------
  function made(rec) {
    view = null;
    const st = S.game.status();
    hush();
    if (L && rec.promo) call(L.promote(rec.color, callWho(), P.NAMES[rec.promo]));
    if (L && rec.check && st.code !== 'checkmate') call(L.check(S.game.turn, callWho()), S.game.kingSquare(S.game.turn));
    sound(st.code === 'checkmate' ? 'checkmate' : rec.check ? 'check' : rec.captured ? 'capture' : 'move');
    say(SIDE[rec.color] + ' played ' + spoken(rec) + (st.code === 'checkmate' ? ', checkmate' : rec.check ? ', check' : '') + '.');
  }
  const spoken = r => r.castle ? (r.to[0] === 'g' ? 'castles short' : 'castles long') : P.NAMES[r.piece] + (r.captured ? ' takes ' + P.NAMES[r.captured] + ' on ' : ' to ') + r.to + (r.promo ? ', becomes a ' + P.NAMES[r.promo] : '');
  // a move by whoever is at this screen
  function playMine(text) {
    if (!S || S.over || S.kind === 'review' || view !== null) return false;
    if (S.kind !== 'two' && S.game.turn !== S.side) return false;
    if (S.kind === 'online' && (S.lost || !NET.open())) { C2.toast('Not connected right now. Your move wasn\u2019t sent.'); draw(); return false; }
    const m = S.game.find(text); if (!m) return false;
    const ply = S.game.list.length;
    pressClock();
    const rec = S.game.move(text);
    if (S.kind === 'online') { if (S.clk) { S.clk[rec.color] = Math.max(0, S.clk[rec.color] - (S.clk.run ? performance.now() - S.clk.at : 0)); S.clk.at = performance.now(); } S.offer = S.offer === other(S.side) ? null : S.offer; NET.send({ t: 'move', m: rec.uci, ply }); }
    made(rec); after();
    return true;
  }
  // the other side has moved: play a waiting premove if it still works
  function theirs() {
    const pre = board.pre; board.pre = null;
    if (pre && S && !S.over && S.game.turn === S.side && S.game.find(pre)) { draw(); setTimeout(() => { if (!playMine(pre)) draw(); }, 60); } else draw();
  }
  function after() {
    const st = S.game.status();
    if (S.kind !== 'online') {
      if (st.over) return end(st);
      keep();
      if (S.kind === 'cpu' && S.game.turn !== S.side) think();
    }
    draw();
  }
  function end(o) {
    if (S.over) return;
    if (S.clk) { for (const s of ['w', 'b']) S.clk[s] = left(s); S.clk.run = false; }
    S.over = o; board.pre = null; board.sel = null; board.closePick(); job++;
    const r = o.winner;
    if (o.code !== 'checkmate' && r) sound(r === 'draw' ? 'draw' : S.side ? r === S.side ? 'win' : 'lose' : 'win');
    if (S.kind === 'cpu' || S.kind === 'two') {
      store.set('current', null);
      if (S.game.list.length > 1) {
        const all = store.get('games', []);
        S.id = Date.now().toString(36);
        all.unshift({ id: S.id, kind: S.kind, level: S.level, side: S.side, names: { w: S.names.w.name, b: S.names.b.name }, moves: S.game.list.map(m => m.uci), winner: r, reason: o.reason, tc: S.tc, at: Date.now() });
        store.set('games', all.slice(0, 20));
      }
    }
    view = null; draw(); say($('g-status').textContent);
    if (L && r) call(L.end(r, o.reason, callWho()), r !== 'draw' ? S.game.kingSquare(other(r)) : null);
  }

  // ---------- the computer ----------
  let worker = null, job = 0, jobs = new Map();
  const src = n => (document.querySelector(`script[src*="${n}"]`) || {}).src;
  function ask(moves, opts) {
    const id = ++job;
    return new Promise(ok => {
      const here = () => setTimeout(() => { let r; try { r = AI.think(null, moves, opts); } catch (e) { r = { move: null }; } ok(Object.assign({ id }, r)); }, 30); // no worker: think on the page
      if (worker === false) return here();
      try {
        if (!worker) {
          worker = new Worker(src('/engine/chess-ai.js'));
          worker.postMessage({ rules: src('/engine/chess.js') });
          worker.onmessage = e => { const f = jobs.get(e.data.id); jobs.delete(e.data.id); if (f) f.ok(e.data); };
          worker.onerror = () => { worker = false; const w = [...jobs.values()]; jobs.clear(); w.forEach(f => f.here()); };
        }
        jobs.set(id, { ok, here });
        worker.postMessage({ id, moves, opts });
      } catch (e) { worker = false; jobs.delete(id); here(); }
    });
  }
  function think() {
    const g = S, t0 = performance.now(), opts = { level: S.level, maxMs: S.clk ? Math.max(50, Math.min(4000, left(S.game.turn) / 20)) : 8000 };
    ask(S.game.list.map(m => m.uci), opts).then(r => {
      setTimeout(() => {
        if (S !== g || S.over || r.id !== job || S.game.turn === S.side) return;
        const rec = r.move && S.game.find(r.move) ? r.move : (S.game.moves()[0] || {}).uci;
        if (!rec) return;
        pressClock(); made(S.game.move(rec));
        const st = S.game.status(); if (st.over) return end(st);
        keep(); theirs();
      }, Math.max(0, 420 - (performance.now() - t0)));
    });
  }
  function keep() { store.set('current', { kind: S.kind, level: S.level, side: S.side, tc: S.tc, clk: S.clk && { w: left('w'), b: left('b') }, moves: S.game.list.map(m => m.uci) }); }
  function startLocal(o) {
    job++;
    const lv = AI.level(o.level), you = { name: user ? user.username : 'You', user: user || null }, pc = { name: 'Computer, ' + lv.name };
    S = { kind: o.kind, level: lv.id, side: o.kind === 'two' ? null : o.side, tc: o.tc || '', game: C.create(), over: null, want: o.want || o.side };
    S.names = o.kind === 'two' ? { w: { name: 'White' }, b: { name: 'Black' } } : { [S.side]: you, [other(S.side)]: pc };
    for (const m of o.moves || []) if (!S.game.move(m)) break;
    if (S.tc) setClock(o.clk || { w: tcMs(S.tc).base, b: tcMs(S.tc).base }, S.game.list.length >= 2);
    board.pre = null; board.sel = null; view = null; flip = S.side === 'b'; $('check-card').hidden = true;
    clean(); show('play');
    const st = S.game.status(); if (st.over) return end(st);
    draw(); keep();
    if (S.kind === 'cpu' && S.game.turn !== S.side) think();
  }

  // ---------- online ----------
  const NET = {
    ws: null, want: null, tries: 0, t: 0,
    open: () => !!NET.ws && NET.ws.readyState === 1,
    send(m) { if (NET.open()) NET.ws.send(JSON.stringify(m)); },
    // want: what to ask for once connected (and again after a dropped connection)
    go(want) {
      NET.want = want; clearTimeout(NET.t);
      if (NET.open()) { if (want) NET.send(want); return; }
      if (NET.ws && NET.ws.readyState === 0) return;
      const ws = NET.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/chess-ws');
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (NET.ws === ws) got(m); };
      ws.onclose = () => {
        if (NET.ws !== ws) return;
        NET.ws = null;
        const playing = S && S.kind === 'online' && !S.over;
        if (!playing && !NET.want) return;
        if (playing) { S.lost = true; draw(); }
        if (++NET.tries > 40) { $('wait-text').textContent = 'The connection keeps dropping. Reload the page to try again.'; return; }
        NET.t = setTimeout(() => NET.go(NET.want), Math.min(5000, 500 * NET.tries));
      };
    },
    drop() { NET.want = null; clearTimeout(NET.t); const ws = NET.ws; NET.ws = null; if (ws) ws.close(); },
  };
  function wait(title, text, btns, link) {
    show('wait'); $('wait-title').textContent = title; $('wait-text').textContent = text;
    $('wait-link').hidden = !link; if (link) $('link-url').value = link;
    $('wait-btns').innerHTML = btns || '<button class="btn" type="button" data-w="cancel">Cancel</button>';
  }
  // the challenge this page waits on: whether they have seen it, and how long it stays open
  let waitT = 0;
  function waitOn(c) {
    const me = user ? user.username : '', them = c.from.username === me ? c.to.username : c.from.username, W = window.SquarelessChallenges, skew = c.now ? c.now - Date.now() : 0;
    const text = () => W ? W.words.waitText(c, me, Date.now() + skew) : 'Regular chess, ' + tcText(c.tc) + ', ' + (c.rated ? 'rated' : 'unrated') + '. The game starts when you\u2019re both here.';
    wait('Waiting for ' + them, text()); clearInterval(waitT);
    waitT = setInterval(() => { if ($('wait').hidden || NET.cid !== c.id) return clearInterval(waitT); $('wait-text').textContent = text(); }, 1000);
  }
  function sync(g) {
    const fresh = !S || S.kind !== 'online' || S.id !== g.id, name = u => ({ name: u.username, elo: u.elo, user: u, link: true });
    const game = C.create(); for (const m of g.moves) game.move(m);
    if (fresh) { S = { kind: 'online', id: g.id }; flip = g.side === 'b'; job++; view = null; board.pre = null; board.sel = null; $('check-card').hidden = true; NET.cid = null; sound('intro'); if (window.SquarelessChallenges) SquarelessChallenges.attention('Your game is starting'); }
    Object.assign(S, { game, side: g.side, tc: g.tc, rated: g.rated, names: { w: name(g.white), b: name(g.black) }, offer: g.offer, away: g.away, over: null, lost: false, again: null, saved: false });
    setClock(g.clock, g.running);
    NET.want = null; clean(); show('play'); draw();
    if (fresh) say('Game on. You play ' + SIDE[g.side] + ' against ' + S.names[other(g.side)].name + '.');
  }
  function got(m) {
    const on = S && S.kind === 'online';
    if (m.t === 'hello') {
      NET.tries = 0;
      if (m.game) return sync(m.game);
      if (on && !S.over) { S.lost = false; end({ winner: null, code: '', reason: 'The game ended while you were away' }); C2.toast('That game ended while you were away.'); return; }
      if (NET.want) NET.send(NET.want);
      else if (!on) { clean(); show('lobby'); }
    } else if (m.t === 'game') sync(m.game);
    else if (m.t === 'queued') { NET.want = { t: 'queue', tc: m.tc }; wait('Finding you a game\u2026', 'Ranked regular chess, ' + tcText(m.tc) + '. We look for someone near your rating first, then a little wider.'); }
    else if (m.t === 'invited') {
      NET.want = { t: 'join', code: m.code }; NET.code = m.code;
      wait('Send this link to your friend', `${m.rated ? 'Rated' : 'Friendly'} game, ${tcText(m.tc)}. ${m.color === 'random' ? 'Colours are picked at random.' : 'You play ' + SIDE[m.color] + '.'} Keep this page open: the game starts when they open the link. It works for an hour.`, null, location.origin + '/chess?join=' + m.code);
    } else if (m.t === 'waiting') { NET.cid = m.c.id; waitOn(m.c); }
    else if (m.t === 'challenge') {
      if (NET.cid !== m.c.id) { if (C2.pollInvites) C2.pollInvites(); } // one for the cards
      else if (m.c.status === 'pending' || m.c.status === 'accepted') waitOn(m.c);
      else if (['declined', 'cancelled', 'expired'].includes(m.c.status)) { const W = window.SquarelessChallenges, why = W ? W.words.endText(m.c, user && user.username) : 'The challenge is no longer open.'; NET.want = null; NET.cid = null; clearInterval(waitT); if (W) W.attention(why); wait('No game this time', why, '<button class="btn primary" type="button" data-w="cancel">Back</button>'); }
    } else if (m.t === 'move' && on) {
      const n = S.game.list.length;
      if (m.ply === n + 1) { board.closePick(); const r = S.game.move(m.m); if (!r) return NET.ws.close(); made(r); setClock(m.clock, m.running); if (S.offer === other(S.side) && r.color === S.side) S.offer = null; if (S.offer === S.side && r.color !== S.side) S.offer = null; theirs(); }
      else if (m.ply === n) { setClock(m.clock, m.running); drawClocks(); }
      else NET.ws.close(); // out of step: reconnect, and the server sends the whole game
    } else if (m.t === 'draw' && on) { S.offer = m.a === 'offer' ? m.side : null; if (m.a === 'offer' && m.side !== S.side) { sound('select'); say(S.names[m.side].name + ' offers a draw.'); } if (m.a === 'decline' && m.side !== S.side) C2.toast('Draw declined.'); draw(); }
    else if ((m.t === 'away' || m.t === 'back') && on) { S.away = S.away || {}; S.away[m.side] = m.t === 'away'; draw(); }
    else if (m.t === 'over' && on && S.id === m.id) { S.clk = Object.assign(S.clk, m.clock, { run: false }); S.saved = m.saved; end(Object.assign({ elo: m.elo }, m.result)); }
    else if (m.t === 'rematch' && on) { S.again = m.side; draw(); if (m.side !== S.side) { sound('select'); say('Your opponent wants a rematch.'); } }
    else if (m.t === 'rej') { if (on && !/possible/.test(m.error)) C2.toast(m.error); }
    else if (m.t === 'error') {
      if (!$('wait').hidden || $('play').hidden) { const j = NET.want && NET.want.t === 'join' && NET.want; NET.want = null; wait('That didn\u2019t work', m.error, (j ? '<button class="btn primary" type="button" data-w="retry">Try again</button>' : '') + '<button class="btn" type="button" data-w="cancel">Back</button>'); NET.retry = j; }
      else { if (on) S.again = null; C2.toast(m.error); draw(); }
    }
  }
  // online play needs a player: a guest name takes one click
  const online = (want, back) => user ? (NET.go(want), true) : (C2.guest(back), false);

  // ---------- going over a game ----------
  function review(o) {
    job++;
    S = { kind: 'review', id: o.id, game: C.create(), side: null, names: o.names, tc: o.tc, rated: o.rated, over: { winner: o.winner, reason: o.reason }, clk: null, marks: null, when: o.at };
    for (const m of o.moves) if (!S.game.move(m)) break;
    view = 0; flip = !!o.flip; board.pre = null; board.sel = null;
    show('play'); draw(); checkCard();
    document.title = 'Game review \u00B7 Regular chess';
  }
  function reviewLocal(g) {
    const n = s => ({ name: g.names[s] });
    review({ id: g.id, names: { w: n('w'), b: n('b') }, tc: g.tc, winner: g.winner, reason: g.reason, moves: g.moves, flip: g.side === 'b', at: g.at });
    history.replaceState(null, '', '/chess?local=' + g.id);
  }
  function reviewSaved(id) {
    wait('Opening the game\u2026', '', ' ');
    C2.api('/api/chess/games/' + encodeURIComponent(id)).then(g => {
      const n = u => ({ name: u.username, elo: u.elo_before, user: u, link: true });
      review({ id, names: { w: n(g.white), b: n(g.black) }, tc: g.tc, rated: g.rated, winner: g.winner, reason: g.reason, moves: g.moves.map(m => m[0]), flip: !!user && user.username === g.black.username, at: g.started_at });
      history.replaceState(null, '', '/chess?game=' + encodeURIComponent(id));
    }).catch(e => wait('Can\u2019t open that game', e.message, '<button class="btn primary" type="button" data-w="cancel">Back</button>'));
  }
  const evalText = e => e.mate ? (e.mate > 0 ? 'White' : 'Black') + ' can force mate in ' + Math.abs(e.mate) : Math.abs(e.score) < 40 ? 'About even' : (e.score > 0 ? 'White' : 'Black') + ' is ahead by about ' + (Math.abs(e.score) / 100).toFixed(1) + ' pawns';
  function checkCard() {
    const c = $('check-card'); c.hidden = S.kind !== 'review' || !S.game.list.length; if (c.hidden) return;
    if (!S.evals) { c.innerHTML = '<button class="btn primary" type="button" data-c="go">Find the mistakes</button><p class="hint">Our computer goes through every move. It\u2019s good at tactics, but it isn\u2019t always right.</p>'; return; }
    if (S.evals.length <= S.game.list.length) { c.innerHTML = `<p>Checking move ${S.evals.length} of ${S.game.list.length}\u2026</p>`; return; }
    const at = view === null ? S.game.list.length : view, e = S.evals[at], before = at ? S.evals[at - 1] : null, mark = at && S.marks[at - 1];
    const n = (s, k) => S.marks.filter((m, i) => m === k && (i % 2 === 0) === (s === 'w')).length, sum = s => `${n(s, 'blunder')} blunders, ${n(s, 'mistake')} mistakes`;
    const w = e.mate ? (e.mate > 0 ? 100 : 0) : e.over ? e.over === 'w' ? 100 : e.over === 'b' ? 0 : 50 : 100 / (1 + Math.exp(-e.score / 250));
    c.innerHTML = `<div class="rc-eval" aria-hidden="true"><i style="width:${w.toFixed(1)}%"></i></div><p>${e.over ? 'The end of the game' : evalText(e)}.</p>`
      + (mark && before.san ? `<p><b>${MARK[mark][1]}.</b> <span class="muted">Better was ${esc(before.san)}.</span></p>` : '') + `<p class="hint">White: ${sum('w')}. Black: ${sum('b')}.</p>`;
  }
  async function check() {
    const g = S, moves = S.game.list.map(m => m.uci), walk = C.create(); S.evals = []; S.marks = [];
    for (let i = 0; i <= moves.length; i++) {
      checkCard();
      const st = walk.status(), sign = walk.turn === 'w' ? 1 : -1;
      if (st.over) g.evals.push({ score: st.winner === 'w' ? 30000 : st.winner === 'b' ? -30000 : 0, mate: 0, over: st.winner });
      else {
        const r = await ask(moves.slice(0, i), { nodes: 60000, book: false, maxMs: 2500 });
        if (S !== g) return;
        const m = r.move && walk.find(r.move);
        g.evals.push({ score: (r.score || 0) * sign, mate: (r.mate || 0) * sign, san: m ? C.san(walk.pos, m) : '', best: r.move });
      }
      if (i) {
        // how much worse things got for the side that moved, in hundredths of a pawn; big leads are all alike
        const cap = x => Math.max(-1000, Math.min(1000, x)), s = i % 2 ? 1 : -1, loss = (cap(g.evals[i - 1].score) - cap(g.evals[i].score)) * s;
        g.marks.push(g.evals[i - 1].best === moves[i - 1] ? '' : loss >= 300 ? 'blunder' : loss >= 150 ? 'mistake' : loss >= 80 ? 'slip' : '');
      }
      if (i < moves.length) walk.move(moves[i]);
    }
    if (S === g) { draw(); checkCard(); }
  }
  const res = w => w === 'w' ? '1-0' : w === 'b' ? '0-1' : '1/2-1/2';
  function copy(text, done) {
    const old = () => { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); try { document.execCommand('copy'); C2.toast(done); } catch (e) { C2.toast('Couldn\u2019t copy it.'); } t.remove(); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => C2.toast(done), old); else old();
  }

  // ---------- buttons ----------
  function go(n) { const len = S.game.list.length; n = Math.max(0, Math.min(len, n)); view = n === len ? null : n; board.sel = null; draw(); if (S.kind === 'review') checkCard(); }
  const at = () => view === null ? S.game.list.length : view;
  $('n-first').onclick = () => go(0); $('n-prev').onclick = () => go(at() - 1); $('n-next').onclick = () => go(at() + 1); $('n-last').onclick = () => go(1e4);
  $('moves').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.n); });
  $('check-card').addEventListener('click', e => { if (e.target.closest('[data-c]')) check(); });
  $('play').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || !S) return;
    const a = b.dataset.a;
    // giving up asks twice, on the button itself
    if (a === 'resign' && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Really resign?'; clearTimeout(sureT); sureT = setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Resign'; } }, 4000); return; }
    if (S.kind === 'online' && !S.over) {
      if (a === 'resign') NET.send({ t: 'resign' }); if (a === 'abort') NET.send({ t: 'abort' }); if (a === 'draw') NET.send({ t: 'draw', a: 'offer' });
      if (a === 'take-draw') NET.send({ t: 'draw', a: 'accept' }); if (a === 'no-draw') NET.send({ t: 'draw', a: 'decline' });
      return;
    }
    if (a === 'resign') end({ winner: other(S.side), code: 'resign', reason: SIDE[S.side] + ' resigned' });
    else if (a === 'undo') { job++; S.game.undo(); if (S.kind === 'cpu' && S.game.turn !== S.side) S.game.undo(); view = null; board.sel = null; board.pre = null; keep(); draw(); }
    else if (a === 'again') startLocal({ kind: S.kind, level: S.level, tc: S.tc, side: S.want === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : S.side, want: S.want });
    else if (a === 'rematch') { if (NET.open()) NET.send({ t: 'rematch' }); else C2.toast('Not connected any more. Start a new game instead.'); }
    else if (a === 'next') { const tc = S.tc; S = null; NET.go({ t: 'queue', tc }); }
    else if (a === 'review') { if (S.kind === 'online') { const id = S.id; NET.drop(); reviewSaved(id); } else { const g = store.get('games', []).find(x => x.id === S.id); if (g) reviewLocal(g); } }
    else if (a === 'pgn') copy(S.game.pgn({ White: S.names.w.name, Black: S.names.b.name, Date: S.when ? new Date(S.when).toISOString().slice(0, 10).replace(/-/g, '.') : '????.??.??', Result: res(S.over.winner), Termination: S.over.reason }), 'Copied. Paste it into any chess program.');
    else if (a === 'home') home();
  });
  function home() { job++; NET.drop(); S = null; clean(); lobby(); }
  $('wait').addEventListener('click', e => {
    const w = e.target.closest('[data-w]'); if (!w) return;
    if (w.dataset.w === 'retry' && NET.retry) return NET.go(NET.retry);
    if (NET.want && NET.want.t === 'join' && NET.code) NET.send({ t: 'uninvite', code: NET.code });
    if (NET.cid) { C2.api('/api/challenges/' + encodeURIComponent(NET.cid) + '/cancel', {}).catch(() => {}); NET.cid = null; }
    home();
  });
  $('copy-link').onclick = () => { $('link-url').select(); copy($('link-url').value, 'Link copied. Send it to your friend.'); };
  $('t-flip').onclick = () => { flip = !flip; draw(); };
  $('t-hints').onclick = () => { hints = !hints; store.set('hints', hints); tools(); draw(); };
  $('t-sound').onclick = () => { if (window.SquarelessSfx) SquarelessSfx.setMuted(!SquarelessSfx.muted()); tools(); };
  $('type-move').addEventListener('submit', e => {
    e.preventDefault(); const f = $('type-in'), t = f.value.trim(); if (!t || !S) return;
    if (view !== null) go(1e4);
    if (S.kind !== 'two' && S.game.turn !== S.side) return C2.toast('It isn\u2019t your move yet.');
    if (playMine(t)) f.value = ''; else C2.toast('\u201C' + t + '\u201D isn\u2019t a legal move here.');
  });
  addEventListener('keydown', e => {
    if (!S || $('play').hidden || e.altKey || e.ctrlKey || e.metaKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || (e.target.closest && e.target.closest('.rc-board'))) return;
    if (e.key === 'ArrowLeft') go(at() - 1); else if (e.key === 'ArrowRight') go(at() + 1); else if (e.key === 'f') $('t-flip').click(); else if (e.key === 'Escape') board.clear(); else return;
    e.preventDefault();
  });

  // ---------- the lobby ----------
  const pick = store.get('pick', { level: 3, side: 'w', tc: '' });
  $('levels').innerHTML = AI.LEVELS.map(l => `<button type="button" class="rc-lv" data-l="${l.id}"><i aria-hidden="true">${AI.LEVELS.map(x => `<b${x.id <= l.id ? ' class="on"' : ''}></b>`).join('')}</i>${esc(l.name)}</button>`).join('');
  $('ranked').innerHTML = RANKED.map(t => `<button type="button" class="btn" data-tc="${t}"><b>${t.replace('+', ' + ')}</b><span>${TCS[t]}</span></button>`).join('');
  $('link-tc').innerHTML = Object.keys(TCS).map(t => `<option value="${t}"${t === '10+0' ? ' selected' : ''}>${tcText(t)}</option>`).join('');
  function sync2() {
    for (const b of $('levels').children) b.setAttribute('aria-pressed', String(+b.dataset.l === pick.level));
    for (const b of document.querySelectorAll('[data-k="side"] button')) b.setAttribute('aria-pressed', String(b.dataset.v === pick.side));
    $('level-about').textContent = AI.level(pick.level).about; $('cpu-tc').value = pick.tc; store.set('pick', pick);
  }
  $('levels').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pick.level = +b.dataset.l; sync2(); } });
  document.querySelector('[data-k="side"]').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pick.side = b.dataset.v; sync2(); } });
  $('cpu-tc').onchange = e => { pick.tc = e.target.value; sync2(); };
  $('go-cpu').onclick = () => startLocal({ kind: 'cpu', level: pick.level, tc: pick.tc, side: pick.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : pick.side, want: pick.side });
  $('go-two').onclick = () => startLocal({ kind: 'two', tc: pick.tc });
  $('ranked').addEventListener('click', e => { const b = e.target.closest('button'); if (b) online({ t: 'queue', tc: b.dataset.tc }, '/chess?ranked=' + encodeURIComponent(b.dataset.tc)); });
  $('go-link').onclick = () => {
    const q = { tc: $('link-tc').value, color: $('link-color').value, rated: $('link-rated').checked };
    online(Object.assign({ t: 'invite' }, q), '/chess?invite=' + encodeURIComponent([q.tc, q.color, q.rated ? 1 : 0].join('_')));
  };
  const won = (g, name) => g.winner === 'draw' ? ['Draw', ''] : (g.winner === 'w') === (g.white.username === name) ? ['Win', 'win'] : ['Loss', 'loss'];
  function lobby() {
    show('lobby'); sync2();
    const cur = store.get('current', null), n = $('notice');
    n.hidden = !(cur && cur.moves && cur.moves.length);
    if (!n.hidden) n.innerHTML = `<div class="rc-sec"><span>You have an unfinished game ${cur.kind === 'cpu' ? 'against the computer (' + esc(AI.level(cur.level).name) + ')' : 'on this screen'}, ${Math.ceil(cur.moves.length / 2)} moves in.</span><span class="rc-row-btns"><button class="btn primary sm" type="button" data-n="on">Carry on</button><button class="btn sm" type="button" data-n="off">Throw it away</button></span></div>`;
    if (!user) $('ranked-note').innerHTML = 'Picking a clock starts you as a guest with a rating of your own. You can save the account later.* This rating is only for regular chess.';
    const local = store.get('games', []).slice(0, 10);
    const rows = list => {
      $('recent-card').hidden = !list.length;
      $('recent').innerHTML = '<div class="rc-games">' + list.sort((a, b) => b.at - a.at).slice(0, 12).map(g => `<div class="rc-game"><span class="pill ${g.res[1]}">${g.res[0]}</span><div><b>${esc(g.vs)}</b><small>${esc(g.why)} \u00B7 ${C2.ago(g.at)}</small></div><span class="chg num muted">${g.chg}</span><a class="btn sm" href="${g.href}">Go over it</a></div>`).join('') + '</div>';
    };
    const mine = local.map(g => ({ at: g.at, vs: g.kind === 'two' ? 'Two players, one screen' : 'Computer, ' + AI.level(g.level).name, why: g.reason, chg: 'Not rated', href: '/chess?local=' + g.id,
      res: g.winner === 'draw' ? ['Draw', ''] : g.kind === 'two' ? [SIDE[g.winner], ''] : g.winner === g.side ? ['Win', 'win'] : ['Loss', 'loss'] }));
    rows(mine);
    if (user) C2.api('/api/chess/me').then(me => {
      $('my-elo').textContent = me.elo;
      rows(mine.concat(me.recent.map(g => {
        const w = g.white.username === user.username, m = w ? g.white : g.black, d = m.elo_after - m.elo_before;
        return { at: g.ended_at, vs: (w ? g.black : g.white).username, why: g.reason, res: won(g, user.username), chg: g.rated ? (d >= 0 ? '+' : '') + d : 'Not rated', href: '/chess?game=' + encodeURIComponent(g.id) };
      })));
    }).catch(() => {});
  }
  $('notice').addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (!b) return;
    const cur = store.get('current', null);
    if (b.dataset.n === 'off' || !cur) { store.set('current', null); $('notice').hidden = true; } else startLocal(cur);
  });

  // ---------- where to begin ----------
  const q = new URLSearchParams(location.search);
  function begin() {
    if (q.get('game')) return reviewSaved(q.get('game'));
    if (q.get('local')) { const g = store.get('games', []).find(x => x.id === q.get('local')); if (g) return reviewLocal(g); }
    if (q.get('ranked') && user) { wait('Finding you a game\u2026', ''); return NET.go({ t: 'queue', tc: q.get('ranked').replace(' ', '+') }); }
    if (q.get('invite') && user) { const [tc, color, rated] = q.get('invite').replace(' ', '+').split('_'); wait('Making your link\u2026', ''); return NET.go({ t: 'invite', tc, color, rated: rated === '1' }); }
    if (q.get('challenge') && user) { NET.cid = q.get('challenge'); wait('Joining the game\u2026', ''); return NET.go({ t: 'challenge', id: NET.cid }); }
    if (q.get('challenge')) { location.href = '/login?next=' + encodeURIComponent('/chess?challenge=' + q.get('challenge')); return; }
    if (q.get('join')) return joinCard(q.get('join'));
    lobby();
    if (user) C2.api('/api/chess/me').then(me => { if (me.playing && !S) NET.go(null); }).catch(() => {});
  }
  function joinCard(code) {
    wait('Opening the link\u2026', '', ' ');
    C2.api('/api/chess/invites/' + encodeURIComponent(code)).then(i => {
      if (i.mine) return NET.go({ t: 'join', code });
      const next = encodeURIComponent('/chess?join=' + code);
      wait(i.from.username + ' wants to play you', `Regular chess, ${tcText(i.tc)}, ${i.rated ? 'rated' : 'friendly'}. ${i.color === 'random' ? 'Colours are picked at random.' : 'You play ' + SIDE[i.color] + '.'}`,
        user ? '<button class="btn primary" type="button" id="join-now">Play</button><button class="btn" type="button" data-w="cancel">Not now</button>'
          : `<button class="btn primary" type="button" data-guest="/chess?join=${esc(encodeURIComponent(code))}&amp;go=1">Play as a guest</button><a class="btn" href="/login?next=${next}">Log in</a><a class="btn" href="/signup?next=${next}">Sign up</a>`);
      const b = $('join-now'); if (b) { b.onclick = () => NET.go({ t: 'join', code }); if (q.get('go')) b.click(); }
    }).catch(e => wait('This link doesn\u2019t work', e.message, '<button class="btn primary" type="button" data-w="cancel">Go to regular chess</button>'));
  }
  tools(); begin();
  // for tests and the console
  window.RegularChessPage = { get state() { return S; }, board, play: playMine, NET };
}));
