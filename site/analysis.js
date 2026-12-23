// The analysis board: move both sides with the real rules, take launches back, set up any position, and see who controls
// which part of the board. /analysis?pos=<position> opens a position (SquarelessRecord.posText). Nothing is sent anywhere.
addEventListener('DOMContentLoaded', () => C2.ready(() => {
  'use strict';
  const E = window.ChessTwoEngine, P = window.ChessTwoPuzzles, R = window.SquarelessRecord, K = window.ChessTwoKits, $ = id => document.getElementById(id), esc = C2.esc;
  const start = R.startPos(), asked = R.parsePos(new URLSearchParams(location.search).get('pos')), bad = asked && R.posError(E, P, asked);
  let params = {}, root = asked && !bad ? asked : start, line = [], at = 0, setup = false, showControl = false, map = null, held = null, brush = null;
  // line[k] = {move: {i, x, y}, pos: the position after it, san, over}; at = how many of them are on the board
  $('root').innerHTML = `<div class="rx"><div>
      <div class="rx-board" id="wrap"><canvas id="board" aria-label="Analysis board"></canvas><div class="rx-set" id="set" hidden></div></div>
      <div class="rx-ctl"><button class="btn sm" id="b-first" aria-label="Start">\u23EE\uFE0E</button><button class="btn sm" id="b-prev" aria-label="Take back">\u25C0\uFE0E</button><button class="btn sm" id="b-next" aria-label="Forward">\u25B6\uFE0E</button><button class="btn sm" id="b-last" aria-label="End">\u23ED\uFE0E</button>
        <span style="flex:1"></span><button class="btn sm" id="b-less" aria-label="A hair shorter">\u2212</button><button class="btn sm" id="b-more" aria-label="A hair longer">+</button><button class="btn sm primary" id="b-go" disabled>Launch</button></div>
      <p class="rx-say" id="say" aria-live="polite"></p>
    </div><div class="rx-side">
      <div class="card stack" style="--gap:12px"><p id="state" style="margin:0;font-weight:600"></p>
        <div class="rx-line" id="line" style="margin:0"></div>
        <div class="rx-acts"><button class="btn sm" id="a-mate">Is there a checkmate in one?</button><button class="btn sm" id="a-take">What can be won?</button></div></div>
      <div class="card stack" style="--gap:10px"><label class="rx-check"><input type="checkbox" id="c-map"> Show who controls the board</label>
        <div id="map" hidden><div class="rx-share" id="share"></div><p class="hint" id="map-say"></p></div></div>
      <div class="card stack" id="set-card" style="--gap:12px"><button class="btn" id="a-set">Set up a position</button>
        <div id="set-tools" class="stack" style="--gap:12px" hidden><div class="rx-tray" id="tray"></div><p class="hint">Pick a piece and press the board to place it. Drag a piece to move it; drag it off the board to remove it.</p>
          <label class="rx-check"><input type="checkbox" id="c-snap" checked> Place on the middle of a square</label>
          <div class="seg" id="turn"><button type="button" data-t="w">White to move</button><button type="button" data-t="b">Black to move</button></div>
          <div class="rx-acts"><button class="btn sm" id="s-start">Starting position</button><button class="btn sm" id="s-clear">Kings only</button></div>
          <p class="error" id="set-err" hidden></p></div></div>
      <div class="card"><div class="rx-acts"><a class="btn sm" id="a-play">Play on against the computer</a><button class="btn sm" id="a-flip">Turn the board</button><button class="btn sm" id="a-link">Copy link to this position</button></div></div>
    </div></div>`;
  const cv = $('board'), B = window.PuzzleBoard(cv, { E, P, kits: K, kitId: 'classic', onShot: shot });
  B.sides = 'both';
  B.under = (ctx, U) => {
    if (showControl && map && !B.busy){
      const n = map.n, s = 8 / n * U;
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++){ const d = map.w[v * n + u] - map.b[v * n + u]; if (!d) continue; const a = Math.min(.5, .14 + Math.abs(d) * .11); ctx.fillStyle = d > 0 ? `rgba(239,227,189,${a})` : `rgba(8,14,30,${a + .12})`; ctx.fillRect(u * s, v * s, s + .6, s + .6); }
    }
    ctx.fillStyle = 'rgba(240,236,220,.5)'; ctx.font = `600 ${Math.max(9, U * .17)}px "Geist",sans-serif`;
    if (B.flip){ ctx.save(); ctx.translate(8 * U, 8 * U); ctx.rotate(Math.PI); } // the letters stay upright
    for (let i = 0; i < 8; i++){ const n = B.flip ? 7 - i : i; ctx.textAlign = 'right'; ctx.fillText('abcdefgh'[n], (i + .98) * U, 7.95 * U); ctx.textAlign = 'left'; ctx.fillText(String(8 - n), .04 * U, (i + .2) * U); }
    if (B.flip) ctx.restore();
  };
  const pos = () => at ? line[at - 1].pos : root, over = () => at ? line[at - 1].over : '';
  const say = t => { $('say').textContent = t || ''; };

  function board(quiet){
    const g = R.gameAt(E, P, pos(), params);
    if (over()) g.st.over = over().winner;
    B.show(g, { quiet }); if (at){ const m = line[at - 1]; B.trail = { pts: [m.from, m.to] }; }
    side(); control();
  }
  function side(){
    const p = pos(), o = over(), chk = !o && R.gameAt(E, P, p, params).kingThreat(p.turn), m = R.material(p);
    $('state').textContent = (o ? o.reason : `${R.SIDE[p.turn]} to move${chk ? ', in check' : ''}.`) + (m ? ` ${m > 0 ? 'White' : 'Black'} is ${Math.abs(m)} ahead on material.` : '');
    let no = 0, h = ''; line.forEach((q, k) => { if (q.side === 'w' || !k){ no++; h += `<i>${no}${q.side === 'w' ? '.' : '\u2026'}</i>`; } h += `<button data-k="${k + 1}" class="${k + 1 === at ? 'on' : ''}">${esc(q.san)}</button>`; });
    $('line').innerHTML = h || '<span class="muted">Drag a piece of either side to try a launch.</span>';
    $('b-first').disabled = $('b-prev').disabled = !at; $('b-next').disabled = $('b-last').disabled = at >= line.length;
    $('a-mate').disabled = $('a-take').disabled = !!o || setup;
    const t = R.posText(p); $('a-play').href = '/chess-two/?pos=' + t; $('a-play').hidden = !!o || setup;
    for (const b of $('turn').children) b.setAttribute('aria-pressed', String(b.dataset.t === p.turn));
  }
  function control(){
    $('map').hidden = !showControl; if (!showControl) return;
    map = R.control(R.gameAt(E, P, pos(), params), 40); const s = R.share(map), pc = v => Math.round(v * 100);
    $('share').innerHTML = `<span class="w" style="width:${pc(s.w)}%"></span><span class="b" style="width:${pc(s.b)}%"></span>`;
    $('map-say').textContent = `White has more pieces bearing on ${pc(s.w)}% of the board, Black on ${pc(s.b)}%. Light is White\u2019s, dark is Black\u2019s, and stronger means more pieces.`;
    B.wake();
  }

  // ---------- launching ----------
  function shot(s){
    $('b-go').disabled = !s || !!s.error; $('b-less').disabled = $('b-more').disabled = !s;
    if (!s) return say('');
    const a = s.a, p = B.game.pieces[s.i];
    say(s.error ? s.error + '.' : `${R.NAME[p.type][0].toUpperCase() + R.NAME[p.type].slice(1)} to ${R.spot(a.ex, a.ey)}${a.caps.length ? ', takes the ' + R.NAME[a.caps[0].type] : ''}. Press Launch, or nudge it with \u2212 and +.`);
  }
  async function go(m){
    if (B.busy || over()) return;
    const before = pos(), g = B.game, p = g.pieces[m.i], from = [p.x, p.y], type = p.type, was = g.pieces.map(q => q.alive);
    const r = await B.play(before.turn, m); if (!r.ok) return say(r.error);
    const o = g.st.over ? { winner: g.st.over, reason: g.st.reason } : null, q = g.pieces[m.i];
    const ply = { side: before.turn, i: m.i, type, from, to: [q.x, q.y], caps: was.map((v, i) => v && !g.pieces[i].alive ? i : -1).filter(i => i >= 0), promo: type !== q.type, castle: type === 'k' && Math.abs(q.x - from[0]) > 1.6,
      check: !!g.kingThreat(R.other(before.turn)), mate: !!o && /^Checkmate/.test(o.reason) };
    line = line.slice(0, at).concat({ side: before.turn, san: R.sanOf(E, P, ply, before, params), pos: R.grab(g.pieces, g.st.turn), over: o, from, to: ply.to }); at++;
    board(true);
  }
  $('b-go').onclick = () => { const s = B.shot; if (s && !s.error) go({ i: s.i, x: s.x, y: s.y }); };
  $('b-less').onclick = () => B.nudge(-1); $('b-more').onclick = () => B.nudge(1);
  const jump = k => { if (B.busy) return; at = Math.max(0, Math.min(line.length, k)); say(''); board(true); };
  $('b-first').onclick = () => jump(0); $('b-prev').onclick = () => jump(at - 1); $('b-next').onclick = () => jump(at + 1); $('b-last').onclick = () => jump(line.length);
  $('line').onclick = e => { const b = e.target.closest('[data-k]'); if (b) jump(+b.dataset.k); };
  addEventListener('keydown', e => {
    if (setup || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const f = { ArrowLeft: () => B.shot ? B.nudge(-1) : jump(at - 1), ArrowRight: () => B.shot ? B.nudge(1) : jump(at + 1), Enter: () => e.target.tagName !== 'BUTTON' && $('b-go').click(), Escape: () => B.clear() }[e.key];
    if (f && !(e.key === 'Enter' && e.target.tagName === 'BUTTON')){ e.preventDefault(); f(); }
  });

  // ---------- questions the engine can answer for certain ----------
  $('a-mate').onclick = () => {
    if (B.busy) return; const p = pos(), it = R.mateSearch(E, P, p, params), b = $('a-mate'); b.disabled = true; say('Looking\u2026');
    const step = () => { const t = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t < 14);
      if (p !== pos() || setup) return; if (!r.done) return setTimeout(step, 0);
      b.disabled = false; const m = r.value; if (m){ B.set({ i: m.i, x: m.x, y: m.y }); say(`Yes: ${m.san}. Press Launch to see it.`); } else say('None found. The search tries every line in steps of a twelfth of a square, so a very fine shot could still be there.'); };
    step();
  };
  $('a-take').onclick = () => { if (B.busy) return; const t = R.winningTake(E, P, pos(), params); if (!t) return say('No capture wins material right away.');
    B.set({ i: t.i, x: t.x, y: t.y }); say(`${t.san} takes the ${R.NAME[t.taken]}, ${t.back ? `and it costs a ${R.NAME[t.type]} at most` : 'and nothing can take back'}. That is material only, not a promise that it is the best launch.`); };
  $('a-flip').onclick = () => { B.flip = !B.flip; B.wake(); };
  $('c-map').onchange = e => { showControl = e.target.checked; control(); B.wake(); };
  $('a-link').onclick = async () => { try { await navigator.clipboard.writeText(location.origin + '/analysis?pos=' + R.posText(pos())); C2.toast('Link copied'); } catch (e) { C2.toast('Your browser didn\u2019t allow copying.'); } };

  // ---------- setting up ----------
  const TRAY = [...'kqrbnp'].map(t => [t, 'w']).concat([...'kqrbnp'].map(t => [t, 'b']));
  $('tray').innerHTML = TRAY.map(([t, s], i) => `<button type="button" data-b="${i}" aria-pressed="false" aria-label="${R.SIDE[s]} ${R.NAME[t]}"><canvas width="96" height="96"></canvas></button>`).join('');
  const tray = () => $('tray').querySelectorAll('canvas').forEach((c, i) => { if (!K) return; const x = c.getContext('2d'); x.clearRect(0, 0, 96, 96); K.drawKitPiece(x, { type: TRAY[i][0], side: TRAY[i][1] }, 48, 50, 30, 'classic'); });
  tray(); addEventListener('c2-pieces', tray);
  function mode(on){
    setup = on; $('set').hidden = !on; $('set-tools').hidden = !on; $('a-set').textContent = on ? 'Done' : 'Set up a position'; $('a-set').classList.toggle('primary', on); B.clear();
    for (const id of ['b-go', 'b-less', 'b-more']) $(id).disabled = true;
  }
  const setErr = t => { $('set-err').textContent = t; $('set-err').hidden = !t; };
  $('a-set').onclick = () => {
    if (B.busy) return;
    if (!setup){ root = { turn: pos().turn, pieces: pos().pieces.filter(p => p[4]).map(p => p.slice()) }; line = []; at = 0; mode(true); board(true); return say(''); }
    const e = R.posError(E, P, root, params); setErr(e); if (e) return;
    brush = null; press(); mode(false); board(true); const g = R.gameAt(E, P, root, params);
    if (!g.canMove(root.turn)) line = [], say(g.kingThreat(root.turn) ? `${R.SIDE[root.turn]} is already checkmated here.` : `${R.SIDE[root.turn]} has no launch here.`);
  };
  const press = () => { for (const b of $('tray').children) b.setAttribute('aria-pressed', String(+b.dataset.b === brush)); };
  $('tray').onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; brush = brush === +b.dataset.b ? null : +b.dataset.b; press(); };
  $('turn').onclick = e => { const b = e.target.closest('[data-t]'); if (b){ root.turn = b.dataset.t; board(true); } };
  $('s-start').onclick = () => { root = R.startPos(); setErr(''); board(true); };
  $('s-clear').onclick = () => { root = { turn: 'w', pieces: [['k', 'w', 4.5, 7.5, 1, 1], ['k', 'b', 4.5, .5, 1, 1]] }; setErr(''); board(true); };
  // where a dropped piece goes: the middle of the square, or just there; never on top of another
  const homes = { p: { w: 6.5, b: 1.5 }, k: { w: 7.5, b: .5 }, r: { w: 7.5, b: .5 } };
  function put(p, x, y){
    if ($('c-snap').checked){ x = Math.floor(x) + .5; y = Math.floor(y) + .5; }
    const c = v => Math.round(Math.max(.45, Math.min(7.55, v)) * 1000) / 1000; x = c(x); y = c(y);
    if (root.pieces.some(q => q !== p && Math.hypot(q[2] - x, q[3] - y) < .9)) return false;
    p[2] = x; p[3] = y;
    // a pawn, king or rook standing at home may still use its first-move rights
    const h = homes[p[0]]; p[5] = h && y === h[p[1]] && (p[0] === 'p' || (p[0] === 'k' && x === 4.5) || (p[0] === 'r' && (x === .5 || x === 7.5))) ? 0 : 1;
    return true;
  }
  const S = $('set'), xy = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 8, (e.clientY - r.top) / r.height * 8].map(v => B.flip ? 8 - v : v); };
  S.addEventListener('pointerdown', e => {
    const [x, y] = xy(e), hit = root.pieces.find(p => Math.hypot(p[2] - x, p[3] - y) < .5); setErr('');
    if (hit){ held = { p: hit, x0: hit[2], y0: hit[3] }; S.classList.add('held'); try { S.setPointerCapture(e.pointerId); } catch (z) {} return; }
    if (brush === null) return; const [t, s] = TRAY[brush], p = [t, s, 0, 0, 1, 1];
    if (t === 'k') root.pieces = root.pieces.filter(q => !(q[0] === 'k' && q[1] === s)); // one king a side: the old one moves
    if (root.pieces.length >= 40) return setErr('That is as many pieces as the board takes.');
    if (put(p, x, y)) root.pieces.push(p); else setErr('Another piece is in the way.'); board(true);
  });
  S.addEventListener('pointermove', e => { if (!held) return; const [x, y] = xy(e); held.p[2] = Math.max(.1, Math.min(7.9, x)); held.p[3] = Math.max(.1, Math.min(7.9, y)); held.off = x < -.1 || y < -.1 || x > 8.1 || y > 8.1; const g = B.game, i = root.pieces.indexOf(held.p); g.pieces[i].x = held.p[2]; g.pieces[i].y = held.p[3]; B.wake(); });
  const drop = e => { if (!held) return; const h = held, [x, y] = xy(e); held = null; S.classList.remove('held');
    if (h.off && h.p[0] !== 'k') root.pieces = root.pieces.filter(q => q !== h.p); else if (h.off || !put(h.p, x, y)){ h.p[2] = h.x0; h.p[3] = h.y0; setErr(h.off ? 'Each side needs its king.' : 'Another piece is in the way.'); }
    board(true); };
  S.addEventListener('pointerup', drop); S.addEventListener('pointercancel', drop);

  board(); if (bad || (!asked && location.search.includes('pos='))) say(bad ? `That position can\u2019t be opened: ${bad}` : 'That link has no position in it, so here is the start.');
}));
