// The review page: any finished game again, launch by launch or second by second, with its key moments.
//   /review?id=<game>[&m=<launch>]   a game from the site      /review?local=<n>   a game against the computer, kept on this device
//   /review                          open a game file, or pick one of the games on this device
// The game is rebuilt by the engine in the browser (site/record.js). Nothing here says a launch was the best one: the
// moments are things the engine can show (see study() there).
addEventListener('DOMContentLoaded', () => C2.ready(user => {
  'use strict';
  const E = window.ChessTwoEngine, P = window.ChessTwoPuzzles, R = window.SquarelessRecord, $ = id => document.getElementById(id), esc = C2.esc;
  const root = $('root'), title = $('title'), q = new URLSearchParams(location.search);
  const COL = { missed: '#e0533d', allowed: '#e0533d', lost: '#e58a5b', chance: '#d4a640', turn: '#6aa3d8', promo: '#5cc28f', mate: '#5cc28f', close: '#91a29b' };
  const KIND = { missed: 'Missed checkmate', allowed: 'Allowed checkmate', lost: 'Left to be taken', chance: 'Passed up', turn: 'The lead changed', promo: 'Promotion', mate: 'Checkmate', close: 'Close call' };
  const fmt = s => R.clockText(s), sec = s => s >= 60 ? Math.floor(s / 60) + ' min ' + Math.round(s % 60) + ' s' : s.toFixed(s < 10 ? 1 : 0) + ' s';
  const localGames = () => { try { return JSON.parse(localStorage.getItem('squareless-games') || '[]'); } catch (e) { return []; } };

  function hub(note){
    title.textContent = 'Review a game';
    const mine = localGames();
    root.innerHTML = `${note ? `<p class="error" style="margin-bottom:16px">${esc(note)}</p>` : ''}<div class="grid-2">
      <div class="card stack"><h3>Games against the computer</h3>${mine.length ? `<div class="people">${mine.map((g, i) => `<div class="person"><span class="pill ${g.pvp || g.winner === 'draw' ? '' : g.winner === (g.me || 'w') ? 'win' : 'loss'}">${g.winner === 'draw' ? 'Draw' : g.pvp ? (g.winner === 'w' ? 'White won' : 'Black won') : g.winner === (g.me || 'w') ? 'Won' : 'Lost'}</span>
        <span class="who">${g.pvp ? 'Two players here' : esc(g.me === 'b' ? g.white.name : g.black.name)}</span><span class="elo">${g.plies.length} launches, ${C2.ago(g.date)}</span><a class="btn sm" href="/review?local=${i}">Review</a></div>`).join('')}</div>`
        : '<p class="muted">Your turn-based games against the computer show up here, saved on this device.</p><p><a class="btn" href="/play">Play</a></p>'}</div>
      <div class="card stack"><h3>Open a game file</h3><p class="muted">Every review can be saved as a file with the moves written out. Open one here to play it back.</p>
        <div><label class="btn" for="file">Choose a file</label><input id="file" type="file" accept=".sgn,.txt,text/plain" class="sr-only"></div>
        ${user ? `<p class="muted">Your online games are on <a href="/u?name=${encodeURIComponent(user.username)}">your profile</a>.</p>` : ''}</div></div>`;
    root.insertAdjacentHTML('beforeend', '<div class="rx-acts" style="margin-top:20px"><a class="btn sm" href="/train">Train on what you passed by</a><a class="btn sm" href="/analysis">Analysis board</a><a class="btn sm" href="/learn">Strategy guide</a></div>');
    $('file').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 3e6) return hub('That file is too big to be a game.'); try { open(R.parseText(E, P, await f.text())); } catch (x) { hub(x.message); } };
  }
  const fail = text => { title.textContent = 'No game found'; root.innerHTML = `<div class="card stack"><p>${esc(text)}</p><p><a class="btn" href="/review">Open another game</a></p></div>`; };

  if (q.get('local') !== null){ const g = localGames()[+q.get('local')]; if (!g) return fail('That game isn\u2019t on this device any more.'); try { return open(R.fromLocal(E, P, g)); } catch (e) { return fail(e.message); } }
  if (!q.get('id')) return hub();
  C2.api('/api/games/' + encodeURIComponent(q.get('id'))).then(g => {
    if (!g.reviewable || !g.moves){
      title.textContent = `${g.white.username} vs ${g.black.username}`;
      root.innerHTML = `<div class="card stack" style="max-width:620px"><p>${esc(g.reason || '')}</p><p class="muted">This real-time game is from before the site kept every launch, so only the result is left.</p></div>`;
      return;
    }
    open(R.fromServer(E, P, g), g);
  }).catch(e => fail(e.status === 404 ? 'There is no game with that number.' : e.message));

  function open(rec, raw){
    const turns = rec.mode === 'turns', n = rec.plies.length, last = turns ? n : rec.tape.frames.length - 1;
    const me = user && user.username === rec.white.name ? 'w' : user && user.username === rec.black.name ? 'b' : rec.local && !rec.localData.pvp ? (rec.localData.me === 'b' ? 'b' : 'w') : null;
    title.textContent = `${rec.white.name} vs ${rec.black.name}`; document.title = title.textContent + ' \u00b7 Squareless Chess';
    let flip = me === 'b', cur = 0, timer = 0, raf = 0, fly = null, moment = null, study = null, tab = 'moves';
    const person = s => { const p = s === 'w' ? rec.white : rec.black, a = raw && (s === 'w' ? raw.white : raw.black), d = a ? Math.round(a.elo_after - a.elo_before) : 0;
      return `<span class="rx-side-${s}"></span>${raw ? `<a href="/u?name=${encodeURIComponent(p.name)}">${esc(p.name)}</a>` : `<span>${esc(p.name)}</span>`}${p.elo ? `<span class="muted">${Math.round(p.elo)}${raw && raw.rated && d ? ` <span style="color:var(${d > 0 ? '--ok' : '--hit'})">${d > 0 ? '+' : '\u2212'}${Math.abs(d)}</span>` : ''}</span>` : ''}
        <span class="sp"></span><span id="mat-${s}" class="rv-mat"></span><span class="rx-clock" id="clock-${s}"></span>`; };
    const res = rec.winner === 'draw' ? 'Draw' : rec.winner ? R.SIDE[rec.winner] + ' won' : 'Unfinished';
    root.innerHTML = `<div class="rx"><div>
        <div class="rx-bar" id="top"></div>
        <div class="rx-board"><canvas id="board" aria-label="Board"></canvas></div>
        <div class="rx-bar" id="bottom"></div>
        <div class="rx-ctl"><button class="btn sm" id="b-first" aria-label="Start">\u23EE\uFE0E</button><button class="btn sm" id="b-prev" aria-label="Back">\u25C0\uFE0E</button><button class="btn sm primary" id="b-play">Play</button>
          <button class="btn sm" id="b-next" aria-label="Forward">\u25B6\uFE0E</button><button class="btn sm" id="b-last" aria-label="End">\u23ED\uFE0E</button><input type="range" id="scrub" min="0" max="${last}" value="0" aria-label="Place in the game"></div>
        <p class="rx-say" id="say" aria-live="polite"></p>
        <div class="rx-acts" id="acts">${turns ? '<a class="btn sm" id="a-board">Analyse from here</a>' : ''}<button class="btn sm" id="a-flip">Turn the board</button><button class="btn sm" id="a-copy">Copy moves</button><button class="btn sm" id="a-file">Save game file</button>${rec.id ? '<button class="btn sm" id="a-link">Copy link to this moment</button>' : ''}</div>
      </div><div class="rx-side">
        <div class="card"><p style="margin:0"><b>${res}.</b> <span class="muted">${esc(rec.reason)}</span></p></div>
        <div class="card"><div class="rx-tabs" role="tablist">${[['moves', 'Moves'], turns && ['moments', 'Key moments'], ['numbers', 'Numbers']].filter(Boolean).map(([k, t]) => `<button role="tab" data-tab="${k}">${t}</button>`).join('')}</div><div id="panel" role="tabpanel"></div></div>
        <div class="card" id="charts"></div>
      </div></div>`;
    const board = C2Board($('board')), rg = R.gameAt(E, P, rec.pos[0], rec.params);
    const bars = () => { $('top').innerHTML = person(flip ? 'w' : 'b'); $('bottom').innerHTML = person(flip ? 'b' : 'w'); };
    bars();

    // ---------- drawing ----------
    const F = v => flip ? 8 - v : v;
    function coords(ctx, U){
      ctx.fillStyle = 'rgba(240,236,220,.5)'; ctx.font = `600 ${Math.max(9, U * .17)}px "Chakra Petch",sans-serif`; ctx.textBaseline = 'alphabetic';
      for (let i = 0; i < 8; i++){ ctx.textAlign = 'right'; ctx.fillText('abcdefgh'[flip ? 7 - i : i], (i + .98) * U, 7.95 * U); ctx.textAlign = 'left'; ctx.fillText(String(flip ? i + 1 : 8 - i), .04 * U, (i + .2) * U); }
    }
    function arrow(ctx, U, a, b, col, dash){
      const x1 = F(a[0]) * U, y1 = F(a[1]) * U, x2 = F(b[0]) * U, y2 = F(b[1]) * U, L = Math.hypot(x2 - x1, y2 - y1); if (L < 2) return;
      const ux = (x2 - x1) / L, uy = (y2 - y1) / L, h = U * .24;
      ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = U * .07; ctx.lineCap = 'round'; ctx.setLineDash(dash ? [U * .12, U * .14] : []);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - ux * h, y2 - uy * h); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - ux * h - uy * h * .6, y2 - uy * h + ux * h * .6); ctx.lineTo(x2 - ux * h + uy * h * .6, y2 - uy * h - ux * h * .6); ctx.fill();
    }
    const R0 = rg.rad(rg.pieces[0]), rad = () => R0;
    function paint(){
      let list, path = null;
      if (turns && fly){
        const { ply, a, b, k } = fly, pts = ply.path.length > 1 ? ply.path : [ply.from, ply.to], hit = k > .93;
        list = b.pieces.map((p, i) => { const o = a.pieces[i], m = i === ply.i, e = k * k * (3 - 2 * k);
          const x = m ? pts[0][0] + (ply.to[0] - pts[0][0]) * e : o[2] + (p[2] - o[2]) * e, y = m ? pts[0][1] + (ply.to[1] - pts[0][1]) * e : o[3] + (p[3] - o[3]) * e;
          return { type: hit ? p[0] : o[0], side: p[1], x: F(x), y: F(y), alive: !!(hit ? p[4] : o[4]), h: m && ply.jump ? Math.sin(Math.PI * k) : 0, mv: m, trail: [] }; });
      } else if (turns){ list = rec.pos[cur].pieces.map(p => ({ type: p[0], side: p[1], x: F(p[2]), y: F(p[3]), alive: !!p[4], h: 0, mv: null, trail: [] })); if (cur) path = rec.plies[cur - 1]; }
      else { const f = rec.tape.frames[Math.round(cur)], base = rec.pos[0].pieces; list = base.map((p, i) => ({ type: p[0] === 'p' && f[i * 4 + 3] === 2 ? 'q' : p[0], side: p[1], x: F(f[i * 4]), y: F(f[i * 4 + 1]), alive: f[i * 4 + 3] > 0, h: f[i * 4 + 2], mv: null, trail: [] })); }
      board.draw({ pieces: list, R: R0, rad }, {
        highlight: path && !moment ? { pts: (path.path.length > 1 ? path.path : [path.from, path.to]).map(z => [F(z[0]), F(z[1])]) } : null, under: coords,
        over: (ctx, U) => {
          if (moment && !fly){
            if (moment.launch) arrow(ctx, U, moment.launch.from, moment.launch.to, 'rgba(92,194,143,.95)', true);
            if (moment.line){ const z = rec.pos[cur].pieces, a = z[moment.line[0]], b = z[moment.line[1]]; arrow(ctx, U, [a[2], a[3]], [b[2], b[3]], 'rgba(224,83,61,.8)', true); }
          }
        } });
    }
    addEventListener('resize', paint);

    // ---------- moving through the game ----------
    const plyAt = c => { if (turns) return c - 1; const t = Math.round(c) * 3; let k = -1; while (k + 1 < n && rec.plies[k + 1].t <= t) k++; return k; };
    function show(c, o = {}){
      cur = Math.max(0, Math.min(last, c)); fly = null; moment = o.moment || null;
      paint(); sync(!o.quiet);
    }
    function sync(scroll){
      const k = plyAt(cur), pos = turns ? rec.pos[cur] : null;
      const net = turns ? R.material(pos) : rec.tape.frames[Math.round(cur)].reduce((v, x, i, f) => i % 4 || !f[i + 3] ? v : v + (rec.pos[0].pieces[i / 4][1] === 'w' ? 1 : -1) * R.VAL[f[i + 3] === 2 ? 'q' : rec.pos[0].pieces[i / 4][0]], 0);
      for (const s of ['w', 'b']){
        const m = $('mat-' + s), v = s === 'w' ? net : -net; m.className = 'rv-mat' + (v > 0 ? ' win' : ''); m.style.display = v > 0 ? '' : 'none'; m.textContent = v > 0 ? '+' + v : '';
        const c = $('clock-' + s);
        if (turns){ const nx = rec.plies.slice(cur).find(z => z.side === s) || null, z = nx || rec.plies[cur]; c.textContent = fmt(nx ? nx.clock[s] : rec.end ? rec.end[s] : z ? z.clock[s] : n ? rec.plies[n - 1].clock[s] : rec.params.clockMin * 60); c.classList.toggle('on', cur < n && rec.plies[cur].side === s); }
        else { const f = rec.tape.info[Math.round(cur)]; c.textContent = f[s === 'w' ? 1 : 2].toFixed(1) + ' energy'; }
      }
      $('scrub').value = cur;
      if (!moment) $('say').textContent = k >= 0 ? `${turns ? Math.floor(k / 2) + 1 + (rec.plies[k].side === 'w' ? '.' : '\u2026') : time(cur) + ' '} ${R.SIDE[rec.plies[k].side]} ${words(rec.plies[k], k)}` : turns ? 'The start of the game.' : 'Both sides start together.';
      else $('say').textContent = moment.text;
      const a = $('a-board'); if (a) a.href = '/analysis?pos=' + R.posText(Object.assign({}, rec.pos[cur], { turn: rec.plies[cur] ? rec.plies[cur].side : cur ? R.other(rec.plies[cur - 1].side) : 'w' }));
      for (const b of $('panel').querySelectorAll('[data-k]')){ const on = +b.dataset.k === k && !b.dataset.m; if (b.classList.contains('on') !== on && !b.dataset.m) b.classList.toggle('on', on); if (on && scroll){ const box = b.parentElement; if (b.offsetTop < box.scrollTop || b.offsetTop + b.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = b.offsetTop - box.clientHeight / 2; } }
      for (const b of $('panel').querySelectorAll('[data-m]')) b.classList.toggle('on', !!moment && study && study.moments[+b.dataset.m] === moment);
      for (const l of document.querySelectorAll('.rx-cur')){ const x = last ? cur / last * 100 : 0; l.setAttribute('x1', x); l.setAttribute('x2', x); }
      if (chartNow) chartNow();
    }
    const time = c => { const s = rec.tape.info[Math.round(c)][0]; return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
    function words(p, k){
      const where = R.spot(p.to[0], p.to[1]), took = p.caps.map(i => R.NAME[rec.pos[k].pieces[i][0]]);
      if (p.castle) return `castles: ${p.san}`;
      return `${p.san}: ${R.NAME[p.type]} from ${R.spot(p.from[0], p.from[1])} to ${where}${took.length ? ', takes the ' + took.join(' and the ') : ''}${p.promo ? ', becomes a queen' : ''}${p.mate ? ', checkmate' : p.check ? ', check' : ''}${p.lost ? ', and is lost on the way' : ''}.`;
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function forward(done){ // one launch, flown
      if (cur >= last) return stop();
      moment = null;
      const ply = rec.plies[cur], a = rec.pos[cur], b = rec.pos[cur + 1], d = Math.hypot(ply.to[0] - ply.from[0], ply.to[1] - ply.from[1]);
      const next = () => { show(cur + 1); if (done) done(); };
      if (still) return next();
      const t0 = performance.now(), ms = Math.max(160, ply.jump ? 420 : d / rec.params.speed * 1000);
      cancelAnimationFrame(raf);
      const step = now => { const k = Math.min(1, (now - t0) / ms); fly = { ply, a, b, k }; if (k >= 1) return next(); paint(); raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }
    const playing = () => timer !== 0;
    function stop(){ clearTimeout(timer); cancelAnimationFrame(raf); timer = 0; $('b-play').textContent = 'Play'; if (fly) show(cur); }
    function play(){
      if (cur >= last) show(0);
      $('b-play').textContent = 'Pause'; timer = -1;
      if (turns){ const go = () => forward(() => { if (playing()) { if (cur >= last) return stop(); timer = setTimeout(go, 550); } }); return go(); }
      let from = performance.now(), at = cur; moment = null;
      const step = now => { if (!playing()) return; cur = Math.min(last, at + (now - from) / 1000 / rec.tape.step); paint(); sync(true); if (cur >= last) return stop(); raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }
    const hop = d => { stop(); if (turns) return d > 0 ? forward() : show(cur - 1); // real time: from launch to launch
      const k = plyAt(cur) + d; show(k < 0 ? 0 : k >= n ? last : Math.ceil(rec.plies[k].t / 3)); };
    $('b-play').onclick = () => playing() ? stop() : play();
    $('b-first').onclick = () => { stop(); show(0); }; $('b-last').onclick = () => { stop(); show(last); };
    $('b-prev').onclick = () => hop(-1); $('b-next').onclick = () => hop(1);
    $('scrub').oninput = e => { stop(); show(+e.target.value); };
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const f = { ArrowLeft: () => hop(-1), ArrowRight: () => hop(1), Home: () => { stop(); show(0); }, End: () => { stop(); show(last); }, ' ': () => e.target.tagName !== 'BUTTON' && $('b-play').click(), f: turn }[e.key];
      if (!f || (e.key === ' ' && e.target.tagName === 'BUTTON')) return; e.preventDefault(); f();
    });
    function turn(){ flip = !flip; bars(); paint(); sync(); }
    $('a-flip').onclick = turn;
    const copy = async (t, say) => { try { await navigator.clipboard.writeText(t); C2.toast(say); } catch (e) { C2.toast('Your browser didn\u2019t allow copying.'); } };
    const link = () => location.origin + '/review?id=' + encodeURIComponent(rec.id);
    $('a-copy').onclick = () => copy(R.movesText(rec), 'Moves copied');
    if ($('a-link')) $('a-link').onclick = () => copy(link() + '&m=' + Math.round(cur), 'Link copied');
    $('a-file').onclick = () => {
      const a = document.createElement('a'), safe = s => s.replace(/[^\w-]+/g, '_').slice(0, 24);
      a.href = URL.createObjectURL(new Blob([R.toText(rec, rec.id ? link() : '')], { type: 'text/plain' })); a.download = `${safe(rec.white.name)}-${safe(rec.black.name)}.sgn`;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };

    // ---------- the panel ----------
    function panel(){
      for (const b of root.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
      const el = $('panel');
      if (tab === 'moves'){
        const marks = {}; if (study) for (const m of study.moments) if (!marks[m.k] || m.kind === 'missed' || m.kind === 'allowed') marks[m.k] = m;
        if (!n) el.innerHTML = '<p class="muted" style="margin:14px 0 0">The game ended before the first launch.</p>';
        else if (turns){ // one row a turn, White then Black, even when a side passed or started second
          const think = R.thinking(rec); let h = '', no = 0, col = 'b';
          const cell = k => `<button data-k="${k}">${esc(rec.plies[k].san)}${marks[k] ? `<span class="rx-dot" style="--c:${COL[marks[k].kind]}" title="${esc(KIND[marks[k].kind])}"></span>` : ''}<small>${think[k] >= 1 ? Math.round(think[k]) + ' s' : ''}</small></button>`;
          rec.plies.forEach((p, k) => { if (p.side === 'w' || col === 'b'){ if (col === 'w') h += '<span></span>'; h += `<i>${++no}</i>`; if (p.side === 'b') h += '<span></span>'; } h += cell(k); col = p.side; });
          el.innerHTML = `<div class="rx-moves">${h}</div>`;
        } else el.innerHTML = `<div class="rx-moves rt">${rec.plies.map((p, k) => `<i>${time(p.t / 3)}</i><button data-k="${k}"><span class="rx-side-${p.side}"></span>${esc(p.san)}${p.lost ? '<small>lost</small>' : ''}</button>`).join('')}</div>`;
      } else if (tab === 'moments'){
        el.innerHTML = study ? (study.moments.length ? `<div class="rx-moments">${study.moments.map((m, i) => `<button data-m="${i}" style="--c:${COL[m.kind]}"><b>${KIND[m.kind]} \u00b7 ${Math.floor(m.k / 2) + 1}${rec.plies[m.k].side === 'w' ? '.' : '\u2026'} ${R.SIDE[m.side]}</b>${esc(m.text)}</button>`).join('')}</div>`
          : '<p class="muted" style="margin:14px 0 0">A tidy game: no missed checkmates and nothing left to be taken for free.</p>') + '<p class="hint" style="margin-top:12px">Checkmates and captures here were played out on the real board. The search takes small steps, so it can miss a shot, and it doesn\u2019t judge which launch was best.</p>'
          : '<p class="muted" style="margin:14px 0 0">Looking through the game\u2026</p><div class="rx-prog"><i id="prog"></i></div>';
      } else {
        const N = R.numbers(rec), row = (t, f) => `<tr><th>${t}</th><td>${f(N.w)}</td><td>${f(N.b)}</td></tr>`;
        el.innerHTML = `<table class="rx-num" style="margin-top:10px"><thead><tr><th></th><td>White</td><td>Black</td></tr></thead><tbody>${row('Launches', z => z.launches)}${row('Material taken', z => z.took)}${row('Checks given', z => z.checks)}${row('Squares travelled', z => z.distance.toFixed(1))}`
          + (turns ? row('Average think', z => sec(z.average)) + row('Longest think', z => sec(z.longest)) + row('Lowest clock', z => fmt(z.lowest)) : row('Time with full energy', z => sec(z.full)) + row('Pieces lost in flight', z => z.lostFlying))
          + (study ? (() => { const avg = s => Math.round(study.space.reduce((v, z) => v + z[s], 0) / study.space.length * 100) + '%'; return `<tr><th>Board controlled, average</th><td>${avg('w')}</td><td>${avg('b')}</td></tr>`; })() : '') + '</tbody></table>';
      }
      sync(true);
    }
    root.querySelector('.rx-tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b){ tab = b.dataset.tab; panel(); } };
    $('panel').onclick = e => {
      const b = e.target.closest('button'); if (!b) return; stop();
      if (b.dataset.m !== undefined){ const m = study.moments[+b.dataset.m]; return show(m.show, { moment: m, quiet: true }); }
      if (b.dataset.k !== undefined) show(turns ? +b.dataset.k + 1 : Math.ceil(rec.plies[+b.dataset.k].t / 3));
    };

    // ---------- charts ----------
    let chartNow = null;
    function charts(){
      const xs = i => last ? i / last * 100 : 0, svg = (inner, zero) => `<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">${zero ? '<line x1="0" x2="100" y1="20" y2="20" stroke="rgba(226,234,229,.18)" vector-effect="non-scaling-stroke"/>' : ''}${inner}<line class="rx-cur" x1="0" x2="0" y1="0" y2="40" stroke="#f1c96a" vector-effect="non-scaling-stroke"/></svg>`;
      const line = (pts, col, w = 2) => `<polyline points="${pts.map(p => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ')}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
      const W = '#efe3bd', B = '#6aa3d8'; let h = '';
      const mats = turns ? rec.pos.map(p => R.material(p)) : rec.tape.frames.map(f => { let v = 0; rec.pos[0].pieces.forEach((p, i) => { const a = f[i * 4 + 3]; if (a) v += (p[1] === 'w' ? 1 : -1) * R.VAL[a === 2 ? 'q' : p[0]]; }); return v; });
      const top = Math.max(5, ...mats.map(Math.abs)), step = []; mats.forEach((v, i) => { const y = 20 - v / top * 18; if (i) step.push([xs(i), step[step.length - 1][1]]); step.push([xs(i), y]); });
      h += `<div class="rx-chart"><h4>Material <span id="c-mat"></span></h4>${svg(line(step, W), true)}</div>`;
      if (turns){
        if (study){ const sp = study.space; h += `<div class="rx-chart"><h4>Board control <span id="c-space"></span></h4>${svg(line(sp.map(z => [xs(z.k), 38 - z.w * 60]), W) + line(sp.map(z => [xs(z.k), 38 - z.b * 60]), B))}</div>`; }
        const full = rec.params.clockMin * 60, mx = Math.max(full, ...rec.plies.map(p => p.clock[p.side])), of = s => [[0, 38 - full / mx * 36]].concat(rec.plies.map((p, k) => p.side === s ? [xs(k + 1), 38 - p.clock[s] / mx * 36] : null).filter(Boolean));
        h += `<div class="rx-chart"><h4>Clocks <span id="c-clock"></span></h4>${svg(line(of('w'), W) + line(of('b'), B))}</div>`;
      } else { const inf = rec.tape.info, mx = rec.params.energyMax, every = Math.max(1, Math.floor(inf.length / 300)), of = c => inf.map((f, i) => i % every ? null : [xs(i), 38 - f[c] / mx * 36]).filter(Boolean); h += `<div class="rx-chart"><h4>Energy <span id="c-clock"></span></h4>${svg(line(of(1), W, 1.5) + line(of(2), B, 1.5))}</div>`; }
      $('charts').innerHTML = h + `<p class="hint" style="margin-top:12px"><span class="rx-dot" style="--c:${W}"></span> White <span class="rx-dot" style="--c:${B};margin-left:10px"></span> Black${turns && study ? '. Board control is the share of the board where a side has more pieces bearing on it.' : ''}</p>`;
      chartNow = () => {
        const i = Math.round(cur), v = mats[i]; $('c-mat').textContent = v ? (v > 0 ? 'White' : 'Black') + ' +' + Math.abs(v) : 'Even';
        const s = $('c-space'); if (s){ const z = study.space.filter(q => q.k <= i).pop(); s.textContent = z ? `${Math.round(z.w * 100)}% \u2013 ${Math.round(z.b * 100)}%` : ''; }
        const c = $('c-clock'); if (turns) c.textContent = $('clock-w').textContent + ' \u2013 ' + $('clock-b').textContent; else c.textContent = rec.tape.info[i].slice(1).map(e => e.toFixed(1)).join(' \u2013 ');
      };
      for (const c of document.querySelectorAll('.rx-chart')) c.onclick = e => { const r = c.querySelector('svg').getBoundingClientRect(); stop(); show(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * last)); };
    }
    charts(); panel();
    const m0 = q.get('m'); show(m0 !== null && isFinite(+m0) ? +m0 : 0);

    // ---------- the key moments, worked out in slices so the page never stops ----------
    if (turns && n){
      const it = R.study(E, P, rec);
      const slice = () => {
        const t = performance.now(); let r;
        do r = it.next(); while (!r.done && performance.now() - t < 14);
        if (r.done){ study = r.value; charts(); panel(); return; }
        if (r.value){ const p = $('prog'); if (p) p.style.width = Math.round(r.value.done * 100) + '%'; }
        setTimeout(slice, document.hidden ? 200 : 6);
      };
      setTimeout(slice, 300);
    }

    // share this game, or the capture being looked at, as a short video made on this device (site/clip-ui.js)
    const CU = window.SquarelessClipUI;
    if (CU && raw && turns) try {
      const looks = { w: null, b: null }, side = me;
      if (side) fetch('/api/me/buddy').then(r => r.ok ? r.json() : null).then(d => { if (d && d.buddy) looks[side] = d.buddy; }).catch(() => {});
      const lookOf = s => looks[s] || { username: raw[s === 'w' ? 'white' : 'black'].username };
      const clips = CU.review({ tape: window.SquarelessClip.tapeFromRecord(E, raw), me: () => side, info: () => ({ names: { w: raw.white.username, b: raw.black.username }, person: true, looks: { w: lookOf('w'), b: lookOf('b') },
        kit: '', kitDef: null, theme: null, small: '', rad: p => rg.rad(p) * (E.PUCK_DRAW || 1), music: 'music/battle-hard.mp3' }) });
      if (clips.any){ const b = CU.button('Share clip'); b.hidden = false; b.onclick = () => clips.open(cur && cur < last ? raw.moves[cur - 1].t * E.TICK + .5 : undefined); $('acts').append(b); }
    } catch (e) { console.warn('clips', e); }
  }
}));
