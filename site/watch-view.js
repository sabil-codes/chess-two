// The live game a watcher sees (site/watch.html and site/stream.html): the connection to server/watch.js, the board and
// the boxing match. It only shows what the server sends, which is late on purpose (see server/watch.js, FAIR PLAY).
//
//   const w = SquarelessWatch.open({game, player, stream, board: canvas, battle: canvas or null, on(type, data)})
//     game: a game's id, or player: a name to follow from game to game. stream: a broadcast view, not counted as a person
//     on(): 'game' {game, near, startsIn}, 'state' {s, near}, 'wait', 'emote' {side, say}, 'crowd' {clap: 2, ...}, 'count' n,
//           'over' result, 'idle' player, 'gone', 'lost' (reconnecting)
//   w.react('clap')   w.close()
// The followed player's side is `near`: at the bottom of the board, and in front in the ring.
;(function(){
  'use strict';
  const url = f => window.C2V ? window.C2V(f) : f, foe = s => s === 'w' ? 'b' : 'w';
  const BLOW = { p: 1, n: 2, b: 2, r: 3, q: 4, k: 5 }, GLIDE = 110, POSE = 2.4;
  const loads = {};
  const script = f => loads[f] || (loads[f] = new Promise((ok, bad) => { const s = document.createElement('script'); s.src = url(f); s.onload = ok; s.onerror = () => { delete loads[f]; bad(new Error('could not load ' + f)); }; document.head.append(s); }));
  // a made-up id for this browser, so two tabs count as one person; it says nothing about who that is
  function visitor(){ try { let v = localStorage.getItem('squareless-watch'); if (!v){ v = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('squareless-watch', v); } return v; } catch (e) { return ''; } }

  // Changes the position like the server's patch() (server/watch.js)
  function patch(s, d){
    for (const [i, type, x, y, f, h] of d.p || []) s.pc[i] = [type, s.pc[i][1], x, y, f, h];
    for (const k in d) if (k !== 'p' && k !== 't') s[k] = d[k];
  }

  function open(o){
    const on = (t, d) => { try { o.on && o.on(t, d); } catch (e) { console.error(e); } };
    const E = window.ChessTwoEngine, board = window.C2Board(o.board);
    let ws = null, tries = 0, closed = false, game = null, near = 'w', s = null, view = null, units = [], rings = [], dirty = true, raf = 0, last = 0, calls = null;
    // the words on the board (site/calls.js): each in the half of the player it is about, with their name
    const L = () => window.SquarelessCalls, who = () => ({ me: null, names: { w: game.white.username, b: game.black.username } });
    function call(kind, ...a){ if (!L() || !game) return; calls = calls || L().create(); calls.add(L()[kind](...a, who())); dirty = true; }

    // ================= the connection =================
    function connect(){
      const q = new URLSearchParams(); if (o.player) q.set('player', o.player); else q.set('g', o.game || '');
      if (o.stream) q.set('stream', '1'); q.set('v', visitor());
      const me = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/watch-ws?' + q);
      me.onmessage = e => { if (ws !== me) return; tries = 0; let m; try { m = JSON.parse(e.data); } catch (x) { return; } hear(m); };
      me.onclose = () => { if (closed || ws !== me) return; on('lost'); setTimeout(() => { if (!closed && ws === me) connect(); }, Math.min(30000, 1000 * 2 ** tries++) * (.7 + Math.random() * .6)); };
    }
    function hear(m){
      if (m.t === 'game') begin(m);
      else if (m.t === 'full'){ s = m.s; place(true); on('state', { s, near }); }
      else if (m.t === 'd'){ if (!s) return; const was = s.pc.map(p => p[4]); patch(s, m); place(false, was); on('state', { s, near }); }
      else if (m.t === 'wait') on('wait');
      else if (m.t === 'emote') emote(m);
      else if (m.t === 'crowd') on('crowd', m.r);
      else if (m.t === 'n') on('count', m.n);
      else if (m.t === 'over'){ fight.over = m.result.winner; call('end', m.result.winner, m.result.reason); on('over', m.result); }
      else if (m.t === 'idle'){ clear(); on('idle', m.player); }
      else if (m.t === 'gone'){ closed = true; clear(); on('gone'); }
    }
    function clear(){ game = null; s = null; units = []; rings = []; if (calls) calls.clear(); dirty = true; }
    function begin(m){
      if (game && game.id === m.game.id) { s = null; return; } // the same game after a lost connection
      clear(); game = m.game;
      near = o.player && game.black.username.toLowerCase() === String(o.player).toLowerCase() ? 'b' : 'w';
      view = E.createGame({ params: E.cleanParams(game.params) }); view.setup();
      fight = freshFight(); on('game', { game, near, startsIn: m.startsIn });
      loadFighters();
    }

    // ================= the pieces: they glide between the positions the server sends =================
    const X = x => near === 'b' ? 8 - x : x; // Black at the bottom: the board turned round
    function place(all, was){
      const t = performance.now(); dirty = true;
      s.pc.forEach((p, i) => {
        const x = X(p[2]), y = X(p[3]), alive = !!(p[4] & 1), mv = !!(p[4] & 2), u = units[i];
        if (!u || all){ units[i] = { type: p[0], side: p[1], x, y, h: p[5], alive, mv: mv ? {} : null, trail: [], a: null }; return; }
        if (was && was[i] & 1 && !alive) rings.push({ x, y, at: t });
        if (was && alive && u.type === 'p' && p[0] === 'q') call('promote', p[1]);
        if (u.alive && alive && (u.x !== x || u.y !== y || u.h !== p[5])){
          u.a = Math.hypot(x - u.x, y - u.y) > 3 && !mv ? null : { x: u.x, y: u.y, h: u.h, tx: x, ty: y, th: p[5], at: t };
          if (!u.a) Object.assign(u, { x, y, h: p[5] });
        }
        if (was) blows(i, !!(was[i] & 1), !!(was[i] & 2), alive, mv, p);
        Object.assign(u, { type: p[0], side: p[1], alive, mv: mv ? {} : null });
      });
      checks();
    }
    function step(t){ // moves the gliding pieces; says whether anything still moves
      let busy = false;
      for (const u of units){
        if (u.a){
          const k = Math.min(1, (t - u.a.at) / GLIDE), a = u.a; busy = true;
          u.x = a.x + (a.tx - a.x) * k; u.y = a.y + (a.ty - a.y) * k; u.h = a.h + (a.th - a.h) * k; if (k >= 1) u.a = null;
        }
        if (u.mv && u.alive){ u.trail.push([u.x, u.y, u.h]); if (u.trail.length > 14) u.trail.shift(); } else if (u.trail.length){ u.trail.splice(0, 2); busy = true; }
      }
      rings = rings.filter(r => t - r.at < 600); return busy || rings.length > 0;
    }
    function draw(t){
      const g = o.board.getContext('2d'), inCheck = s && !s.ov ? [s.ck[0] >= 0 ? 'w' : '', s.ck[1] >= 0 ? 'b' : ''] : [];
      board.draw({ R: view ? view.R : .45, rad: view ? p => view.rad(p) : undefined, pieces: units }, {
        rings: rings.map(r => ({ x: r.x, y: r.y, t: (t - r.at) / 600 })), highlight: s && s.l ? { pts: s.l.p.map(q => [X(q[0]), X(q[1])]) } : null });
      const U = o.board.width / 8;
      for (const u of units) if (u.alive && u.type === 'k' && inCheck.includes(u.side)){ g.strokeStyle = '#e0533d'; g.lineWidth = U * .06; g.beginPath(); g.arc(u.x * U, u.y * U, U * .58, 0, 7); g.stroke(); }
      if (calls && calls.list.length) calls.draw(g, { U, bottom: near, kings: units.filter(u => u.alive && u.type === 'k'), still: still() });
    }

    const still = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

    // ================= the boxing match: it hears about the game like the one on the game page =================
    const freshFight = () => ({ t0: 0, over: null, em: { w: null, b: null }, n: { w: 0, b: 0 }, at: { w: -9, b: -9 }, chk: { w: false, b: false }, av: { w: null, b: null } });
    let fight = freshFight(), stage = null, time = 0, slow = 0;
    const slot = side => side === near ? 'near' : 'far', tell = (type, d) => { if (stage && stage.fightEvent) try { stage.fightEvent(type, d); } catch (e) {} };
    async function loadFighters(){
      if (!o.battle || window.C2LITE) return; // low graphics: the board alone (site/lite-head.js)
      const mine = game;
      try {
        await Promise.all([script('/vendor/three.min.js'), script('/avatars.js'), script('/characters.js')]); await script('/avatar3d.js');
        if (window.C2LITE) return; if (window.C2Lite) await window.C2Lite.a3();
        const A3 = window.ChessTwoAvatar3D; if (!stage) stage = A3.createStage(window.THREE) || A3.pictureStage();
        if (game !== mine) return;
        for (const n of ['w', 'b']){ const spec = game.buddies && game.buddies[n] || window.ChessTwoAvatars.specFor((n === 'w' ? game.white : game.black).username, 0); fight.av[n] = A3.build(window.THREE, spec, window.ChessTwoAvatars, { light: true }); }
        fight.t0 = time;
      } catch (e) { console.warn('fighters', e); }
    }
    // low graphics turned on or off while watching: the match goes on, with or without its fighters
    const turned = () => {
      if (!window.C2LITE){ if (game) loadFighters(); return; }
      for (const n of ['w', 'b']){ if (fight.av[n]) try { fight.av[n].dispose(); } catch (e) {} fight.av[n] = null; } if (stage) try { stage.dispose(); } catch (e) {} stage = null; dirty = true;
    };
    addEventListener('c2lite', turned);
    function blows(i, lived, moved, alive, mv, p){
      const by = foe(p[1]);
      if (lived && !alive){ fight.n[by] = time - fight.at[by] < 3 ? fight.n[by] + 1 : 1; fight.at[by] = time; if (p[0] !== 'k') tell('capture', { by: slot(by), power: BLOW[p[0]] || 1, streak: fight.n[by] }); }
      else if (alive && mv && !moved) tell('launch', { by: slot(p[1]), power: 1 });
    }
    function checks(){ ['w', 'b'].forEach((n, k) => { const c = s.ck[k] >= 0 && !s.ov; if (c && !fight.chk[n]){ tell('check', { by: slot(foe(n)) }); call('check', n); } if (!c && calls) calls.drop(n, 'check'); fight.chk[n] = c; }); }
    function emote(m){
      const C = window.ChessTwoCharacters, e = C && C.EMOTE[m.id]; if (m.side !== 'w' && m.side !== 'b') return;
      if (e) fight.em[m.side] = { pose: e.pose, t: 0 };
      on('emote', { side: m.side, say: typeof m.say === 'string' ? m.say.slice(0, 120) : '' });
    }
    function ring(dt){
      const cv = o.battle; if (!cv || !stage || !game || !fight.av.w || !fight.av.b || cv.offsetParent === null) return;
      slow += dt; if (slow < (stage.halfRate ? 1 / 31 : 0)) return; slow = 0;
      const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !h) return;
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)){ cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
      const x = cv.getContext('2d'), sides = {}; x.setTransform(d, 0, 0, d, 0, 0);
      for (const n of ['w', 'b']){
        const e = fight.em[n], name = time - fight.t0 < 1.5 ? 'run' : e ? e.pose : fight.over ? (fight.over === n ? 'win' : fight.over === 'draw' ? 'idle' : 'lose') : 'stance';
        sides[slot(n)] = { av: fight.av[n], name, t: e ? e.t : 0, time: time + (n === 'b' ? 1.3 : 0) };
      }
      try { stage.drawBattle(x, w, h, sides); } catch (e) {}
    }

    function frame(t){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; time += dt;
      for (const n of ['w', 'b']){ const e = fight.em[n]; if (e && (e.t += dt) > POSE) fight.em[n] = null; }
      const said = !!(calls && calls.list.length); if (said) calls.step(dt);
      const busy = step(performance.now()) || said; if (busy || dirty){ dirty = busy; draw(performance.now()); }
      ring(dt);
    }
    addEventListener('resize', () => { dirty = true; });
    script('/calls.js').catch(() => {}); // without it the board just stays quiet
    if (!window.ChessTwoKits) script('/kits.js').then(() => { dirty = true; }, () => {});
    if (!o.quiet) raf = requestAnimationFrame(frame);
    connect();
    return {
      react(r){ if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'react', r })); },
      close(){ closed = true; removeEventListener('c2lite', turned); cancelAnimationFrame(raf); try { ws.close(); } catch (e) {} },
      get stage(){ return stage; },
    };
  }

  // ---- words and numbers both pages show ----
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const clock = v => { v = Math.max(0, v); return v < 10 ? v.toFixed(1) : Math.floor(Math.ceil(v) / 60) + ':' + String(Math.ceil(v) % 60).padStart(2, '0'); };
  const lead = s => s.pc.reduce((n, p) => n + (p[4] & 1 ? (VAL[p[0]] || 0) * (p[1] === 'w' ? 1 : -1) : 0), 0);
  const flag = cc => typeof cc === 'string' && /^[A-Za-z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc.toUpperCase()].map(c => 0x1F1A5 + c.charCodeAt(0))) : '';
  // {clock or energy, whose turn, ahead by} for one side
  function sideInfo(mode, s, n){
    const k = n === 'w' ? 0 : 1, l = lead(s) * (n === 'w' ? 1 : -1);
    return { value: mode === 'turns' ? clock(s.c[k]) : '\u26A1 ' + Math.floor(s.e[k]), turn: mode === 'turns' && !s.ov && s.tu === n, ahead: l > 0 ? '+' + l : '', check: s.ck[k] >= 0 && !s.ov };
  }
  const REACT = [['clap', '\u{1F44F}', 'Clap'], ['wow', '\u{1F62E}', 'Wow'], ['ouch', '\u{1F915}', 'Ouch'], ['laugh', '\u{1F602}', 'Ha!'], ['fire', '\u{1F525}', 'Fire']];
  // the crowd's reactions float up inside `box`; at most a few of each, so a big crowd doesn't cover the game
  function floats(box, counts){
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const [id, icon] of REACT) for (let i = 0, n = Math.min(4, counts[id] || 0); i < n && box.children.length < 40; i++){
      const e = document.createElement('span'); e.className = 'float'; e.textContent = icon; e.style.left = 6 + Math.random() * 84 + '%'; e.style.animationDelay = (still ? 0 : i * 110) + 'ms';
      box.append(e); setTimeout(() => e.remove(), 2600);
    }
  }
  window.SquarelessWatch = { open, sideInfo, flag, floats, patch, REACT };
})();
