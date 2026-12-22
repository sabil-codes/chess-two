// On the game page: keeps your turn-based games against the computer (or a friend on the same screen) on this device, so the
// review page can go over them, and starts a game from a position (/chess-two/?pos=..., from the analysis board).
// It only watches the game. Online games are not kept here: the server has those.
//   SquarelessGameRecord.over({id, local})   the result card is up: add its Review link (id: an online game's number)
//   SquarelessGameRecord.place(G)            put the asked position on a board that was just set up; true when it did
(() => {
  'use strict';
  const KEY = 'squareless-games', KEEP = 20, A = window.SquarelessGameRecord = {}, el = id => document.getElementById(id);
  const copy = G => G.pieces.map(p => [p.type, p.side, p.x, p.y, p.alive ? 1 : 0, p.moved ? 1 : 0]);
  let game = null, last = null, open = null, settled = null, rest = 0, tick = -1;

  // ---------- watching ----------
  // a launch has come to rest: what changed on the board since the position before it
  function close(now){
    if (!open) return;
    const was = open.was; open.ply.after = [];
    now.forEach((p, n) => { const o = was[n]; if (n === open.ply.i || p[0] !== o[0] || p[4] !== o[4] || (p[4] && Math.hypot(p[2] - o[2], p[3] - o[3]) > 1e-6)) open.ply.after.push([n, p[0], p[2], p[3], p[4]]); });
    game.plies.push(open.ply); open = null;
  }
  A.look = (G, net) => {
    const st = G.st;
    if (net || !st.running || !G.turns()){ game = null; return; }
    if (!game || st.tick < tick || st.startedAt !== game.at){ // a new game
      if (st.count > 0 || st.last || st.over){ if (!game || st.startedAt !== game.at){ game = null; if (st.last || st.over) return; } }
      game = { at: st.startedAt, start: { turn: st.turn, pieces: copy(G) }, plies: [], params: Object.assign({}, G.P) }; last = null; open = null; settled = game.start.pieces; rest = 0;
    }
    tick = st.tick;
    if (st.last && st.last !== last){
      last = st.last;
      if (open) close(settled);
      const pts = last.pts, i = settled.findIndex(p => p[4] && p[1] === last.side && Math.hypot(p[2] - pts[0][0], p[3] - pts[0][1]) < .02);
      if (i < 0){ game = null; return; } // something this record can't tell (an edited board): keep nothing rather than something wrong
      open = { was: settled, ply: { i, pts: pts.map(q => [q[0], q[1]]), clock: [G.clock.w, G.clock.b] } }; rest = 0;
    }
    if (st.phase === 'aim' && !G.anyMoving()){ if (rest < 12){ rest++; settled = copy(G); } } else rest = 0;
    if (st.over && !game.done && (!G.anyMoving() || /^Checkmate/.test(st.reason))){ close(copy(G)); game.done = true; save(G); }
  };
  // launches were taken back: forget them (the board already shows the older position)
  A.rewind = n => { const G = window.ChessTwo && window.ChessTwo.G; if (!game || !G) return; if (open){ open = null; n--; } game.plies.length = Math.max(0, game.plies.length - n); // the last launch may not be written down yet
    last = G.st.last; settled = copy(G); rest = 0; };
  const text = id => (el(id) ? el(id).textContent : '').trim().slice(0, 40);
  function save(G){
    if (!game.plies.length) return;
    const pvp = window.ChessTwo && window.ChessTwo.mode === 'pvp', r = v => Math.round(v * 1e5) / 1e5, tidy = p => p.map(v => typeof v === 'number' ? r(v) : v);
    const g = { v: 1, mode: 'turns', pvp, me: pvp ? null : window.ChessTwo.side || 'w', white: { name: text('name-w') || (pvp ? 'White' : 'You') }, black: { name: text('name-b') || (pvp ? 'Black' : 'Computer') }, winner: G.st.over, reason: G.st.reason, date: Date.now(), params: game.params,
      start: { turn: game.start.turn, pieces: game.start.pieces.map(tidy) }, plies: game.plies.map(q => ({ i: q.i, pts: q.pts.map(tidy), after: q.after.map(tidy), clock: q.clock.map(v => Math.round(v * 100) / 100) })) };
    let list = []; try { list = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(list)) list = []; } catch (e) { list = []; }
    list.unshift(g); list = list.slice(0, KEEP);
    // a full device: drop the oldest games until the new one fits
    while (list.length) try { localStorage.setItem(KEY, JSON.stringify(list)); game.saved = true; return; } catch (e) { list.pop(); }
  }
  const frame = () => { try { const C = window.ChessTwo; if (C && C.G){ if (window.SquarelessGameSetup) window.SquarelessGameSetup.look(C.G, C); A.look(C.G, !!C.online); } } catch (e) { game = null; } requestAnimationFrame(frame); };
  requestAnimationFrame(frame);

  // ---------- the result card ----------
  A.over = o => {
    let a = el('gr-review');
    if (!a){ a = document.createElement('a'); a.id = 'gr-review'; a.className = 'ov-next'; a.textContent = 'Review this game'; const at = el('ov-next') || el('ov-btn'); if (!at) return; at.after(a); }
    a.hidden = !/^https?:$/.test(location.protocol) || !(o.id || (o.local && game && game.saved));
    a.href = o.id ? '/review?id=' + encodeURIComponent(o.id) : '/review?local=0';
  };

  // ---------- starting from a position ----------
  A.place = G => {
    const R = window.SquarelessRecord, pos = R && R.parsePos(new URLSearchParams(location.search).get('pos')); if (!pos) return false;
    const L = pos.pieces, rad = G.R;
    if (['w', 'b'].some(s => L.filter(p => p[0] === 'k' && p[1] === s).length !== 1)) return false;
    if (L.some((p, i) => p[2] < rad - .01 || p[3] < rad - .01 || p[2] > 8.01 - rad || p[3] > 8.01 - rad || L.some((q, j) => j < i && Math.hypot(p[2] - q[2], p[3] - q[3]) < 2 * rad - .01))) return false;
    const old = G.pieces.map(p => Object.assign({}, p));
    G.pieces.length = 0;
    for (const p of L){ G.add(p[0], p[1], p[2], p[3]); G.pieces[G.pieces.length - 1].moved = !!p[5]; }
    G.st.turn = pos.turn; for (const s of ['w', 'b']) G.st.check[s] = G.kingThreat(s);
    if (G.canMove(pos.turn) && !G.st.check[pos.turn === 'w' ? 'b' : 'w']) return true;
    G.pieces.length = 0; for (const p of old){ G.add(p.type, p.side, p.x, p.y); } // nothing to play there: the normal start
    G.st.turn = 'w'; G.st.check.w = G.st.check.b = null; return false;
  };
})();
