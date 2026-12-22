// Choices for a game against the computer or on one screen, made under "More options" on the Play page and passed in the
// address: /chess-two/?vs=hard&clock=3+2&side=b&start=shuffle. They only use what the engine already has: the clock
// settings, and where the pieces stand at the start. Online, ranked and story games never read them.
//   clock  minutes+seconds a launch, from CLOCKS       side   w, b or random
//   start  shuffle (the same mixed back row for both), or give-/get- with q, r or n: a side starts without that piece
// It also keeps the positions "Take back" returns to. Loaded by the game page and, for its lists, by the Play page.
(() => {
  'use strict';
  const S = window.SquarelessGameSetup = {};
  S.CLOCKS = { '1+1': 'Bullet, 1 min + 1 s', '3+2': 'Blitz, 3 min + 2 s', '5+3': 'Standard, 5 min + 3 s', '10+5': 'Rapid, 10 min + 5 s', '30+30': 'Long, 30 min + 30 s' };
  S.SIDES = { w: 'White', b: 'Black', random: 'Random' };
  S.STARTS = { '': 'The usual start', shuffle: 'Shuffled back row', 'give-n': 'You start without a knight', 'give-r': 'You start without a rook', 'give-q': 'You start without the queen',
    'get-n': 'The computer starts without a knight', 'get-r': 'The computer starts without a rook', 'get-q': 'The computer starts without the queen' };
  const q = new URLSearchParams(location.search), pick = (k, of) => Object.hasOwn(of, q.get(k) || '-') ? q.get(k) : null;
  const O = { clock: pick('clock', S.CLOCKS), side: pick('side', S.SIDES), start: pick('start', S.STARTS) };
  S.any = !!(O.clock || O.side || O.start); S.asked = O;
  let me = 'w', history = [], seen = null, wait = 0;
  S.rules = () => { if (!O.clock) return {}; const [m, s] = O.clock.split('+').map(Number); return { clockMin: m, increment: s }; };
  // your side for the next game; computer: false on one screen, where nobody has a side
  S.side = computer => me = !computer || !O.side ? 'w' : O.side === 'random' ? (Math.random() < .5 ? 'w' : 'b') : O.side;
  S.words = side => ['You play ' + (side === 'w' ? 'White and move first.' : 'Black, so the computer moves first.'), O.clock ? 'Clock: ' + S.CLOCKS[O.clock] + '.' : '', O.start ? S.STARTS[O.start] + '.' : ''].filter(Boolean).join(' ');
  // a back row with the king somewhere between the rooks and the bishops on squares of both colours
  S.row = (rnd = Math.random) => {
    const row = Array(8).fill(''), free = () => row.map((v, i) => v ? -1 : i).filter(i => i >= 0), put = (t, list) => { row[list[Math.floor(rnd() * list.length)]] = t; };
    put('b', [0, 2, 4, 6]); put('b', [1, 3, 5, 7]); put('q', free()); put('n', free()); put('n', free());
    free().forEach((i, k) => { row[i] = 'rkr'[k]; }); return row;
  };
  S.place = G => {
    history = []; seen = null;
    if (!O.start || !G.turns()) return;
    if (O.start === 'shuffle'){ const row = S.row(); for (const s of ['w', 'b']) G.pieces.filter(p => p.side === s && p.type !== 'p').sort((a, b) => a.x - b.x).forEach((p, i) => { p.type = row[i]; }); return; }
    const [how, type] = O.start.split('-'), side = how === 'give' ? me : me === 'w' ? 'b' : 'w', i = G.pieces.findIndex(p => p.side === side && p.type === type);
    if (i >= 0) G.pieces.splice(i, 1);
  };

  // ---------- take back ----------
  const button = () => document.getElementById('undo');
  // the position each time a side is about to move, once everything has come to rest
  S.look = (G, C) => {
    const st = G.st, b = button(); if (!b || b.hidden) return;
    const on = !C.online && st.running && !st.over && G.turns();
    if (!on){ if (!b.disabled) b.disabled = true; if (!st.running) history = []; return; }
    if (st.phase !== 'aim' || G.anyMoving() || st.count > 0){ wait = 0; return; }
    if (++wait < 4) return;
    if (seen !== st.last || !history.length){ seen = st.last; history.push({ turn: st.turn, last: st.last, clock: [G.clock.w, G.clock.b], took: [G.captured.w.slice(), G.captured.b.slice()], pieces: G.pieces.map(p => [p.type, p.x, p.y, p.alive, p.moved, p.rest]) }); if (history.length > 400) history.shift(); }
    const can = !!target(C.mode === 'pvp' ? null : me, st.turn); if (b.disabled === can) b.disabled = !can;
  };
  // the place in history to go back to: your last turn against the computer, the last turn of either side on one screen
  function target(side, turn){ if (side && turn !== side) return 0; for (let i = history.length - 2; i >= 0; i--) if (!side || history[i].turn === side) return i + 1; return 0; }
  S.back = (G, side) => {
    const st = G.st; if (st.phase !== 'aim' || G.anyMoving()) return false;
    const n = target(side, st.turn); if (!n) return false;
    const h = history[n - 1]; history.length = n;
    G.pieces.forEach((p, i) => { [p.type, p.x, p.y, p.alive, p.moved, p.rest] = h.pieces[i]; p.mv = null; p.air = false; p.h = 0; p.cd = 0; p.trail = []; });
    [G.clock.w, G.clock.b] = h.clock; ['w', 'b'].forEach((s, k) => { G.captured[s].splice(0, G.captured[s].length, ...h.took[k]); });
    Object.assign(st, { turn: h.turn, phase: 'aim', left: G.P.launchesPerTurn, last: h.last, qte: null, cq: null, msg: null }); seen = h.last; G.scanCheck();
    return true;
  };
})();
