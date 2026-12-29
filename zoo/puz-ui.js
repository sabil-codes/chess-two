// The little puzzles on the Puzzles shelf (words.js): the first page of each game, the canvas a board is drawn on, undo, hints,
// keeping a game in progress, and the end. A board is its own file (puz-<game>.js) and only draws and listens:
//   ZooPuzUI.add(game, {tint, blurb, icon, sizes: {easy, normal, hard}, how: [lines], demo(g, w, h, t, api), make(api)})
//   make(api) -> {load(marks), marks(), resize(), draw(g, t), down/move/up(x, y, e), key(k), hint(), finale(t), tools: [...], done()}
//     load: put the player's marks on the board; undo is a load of the marks before. marks(): what is on it now, as short text
//     hint(): does the helping and returns what to say. finale(t): draws the end, t seconds in, over the board (calm: the last picture)
//     tools: [{id, label, icon, on(), tap(), off()}] buttons under the board, next to Undo
//   api: {st, p, W, H, calm, big, body, changed(), solved(answer), say, sfx, note, wake(seconds), art, put, rr, text, tint(l, s), helped()}
// The server makes each puzzle and checks the finished one (zoo/puz-make.js act). Text and boards are sharp; the pictures are 8-bit.
(function (root){
  'use strict';
  const U = {}, Puz = root.ZooPuz, S = root.ZooPuzPics, Art = root.ZooPuzArt, P = root.ZooPuzzles, M = root.ZooMusic, games = {}, ORDER = ['pic', 'bed', 'jam', 'yarn', 'quilt', 'bake'];
  const LEVEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard' }, esc = P.esc, wait = P.wait;
  const big = () => root.ZooSettings && root.ZooSettings.big ? root.ZooSettings.big() : 1;
  const time = s => s >= 3600 ? Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  // ---------- drawing ----------
  // an 8-bit picture n dots wide, kept once drawn. Put it with `put`: whole dots on the screen's own dots, never blurred
  const kept = new Map();
  function art(key, list, n = 28){ const k = key + '@' + n; let c = kept.get(k); if (c) return c; c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); (Array.isArray(list) ? S.paintList(list, n) : S.paint(list, n)).forEach((v, i) => { if (v){ g.fillStyle = v; g.fillRect(i % n, Math.floor(i / n), 1, 1); } }); if (kept.size > 240) kept.delete(kept.keys().next().value); kept.set(k, c); return c; }
  const dprOf = () => Math.min(3, root.devicePixelRatio || 1);
  function put(g, pic, x, y, size, o = {}){ const d = dprOf(), k = Math.max(1, Math[o.up ? 'ceil' : 'floor'](size * d / pic.width + 0.02)), w = pic.width * k / d, z = o.z || 1; g.imageSmoothingEnabled = false; const X = Math.round((x - w * z / 2) * d) / d, Y = Math.round((y - w * z / 2) * d) / d; g.drawImage(pic, X, Y, w * z, w * z); return w; }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  function text(g, s, x, y, size, color, o = {}){ g.font = `${o.w || 700} ${size}px Geist, system-ui, sans-serif`; g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y + size * 0.04); }
  function icon(list, size = 84, n = 36){ const c = document.createElement('canvas'), d = dprOf(), k = Math.max(1, Math.floor(size * d / n)); c.width = c.height = n * k; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(art('icon' + list.length + JSON.stringify(list[0]), list, n), 0, 0, n * k, n * k); c.style.width = c.style.height = n * k / d + 'px'; c.className = 'px'; return c; }
  Object.assign(U, { art, put, rr, text, icon, time, games, LEVEL });

  const state = () => { const s = P.state(); return (s && s.puzzles) || { on: {}, got: {}, days: {}, row: 0, last: -1 }; };
  const today = () => Math.floor(root.ZooSim.dayOf(U.now()));
  U.now = () => { return P.now ? P.now() : Date.now(); };
  const total = g => { const q = state().got[g]; return q ? q.easy + q.normal + q.hard : 0; };

  // ---------- on the shelf ----------
  U.add = function (id, def){
    games[id] = def; const list = def.icon || Art.ICONS[id];
    P.add({ id: 'puz-' + id, name: Puz.GAMES[id].name, blurb: def.blurb, icon: () => icon(list, 72), open: () => U.lobby(id), note: () => { const z = state(); if (z.on[id] || z.on[id + '-day']) return 'one on the table'; const n = total(id); return n ? n + ' solved' : ''; } });
  };

  // ---------- a game's first page ----------
  U.lobby = function (id){
    const d = games[id], z = state(), g = z.got[id] || { easy: 0, normal: 0, hard: 0, plain: 0, quick: {} }, on = z.on[id], day = today(), dayOn = z.on[id + '-day'] && z.on[id + '-day'].day === day ? z.on[id + '-day'] : null, dayDone = z.days[id] === day, n = total(id);
    const st = P.stage({ id: 'puz-' + id, title: Puz.GAMES[id].name, sub: d.blurb, tint: d.tint, tune: 'puzzle' });
    st.body.classList.add('pl-lobby');
    const level = Puz.dayLevel(id, day), row = z.last === day || z.last === day - 1 ? z.row : 0, quick = Object.entries(g.quick || {}).map(([l, s]) => LEVEL[l].toLowerCase() + ' ' + time(s));
    st.body.innerHTML = `<div class="pl-hero"></div>
      <button type="button" class="pl-day${dayDone ? ' done' : ''}" data-day><span class="pl-sun"></span><span class="pl-t"><b>Puzzle of the day</b><span>${dayDone ? 'Done! A new one comes tomorrow.' : dayOn && dayOn.marks ? 'Go on where you were' : `${LEVEL[level]}, ${esc(d.sizes[level])}`}</span></span><span class="pl-pay">${dayDone ? '&#10003;' : '&#10084; ' + Math.min(Puz.PAY.day, P.left())}</span></button>
      <div class="pl-levels">${Puz.LEVELS.map((l, i) => `<button type="button" data-l="${l}"><span class="pl-dots" aria-hidden="true">${'<i></i>'.repeat(i + 1)}</span><b>${LEVEL[l]}</b><span>${esc(d.sizes[l])}</span>${on && on.level === l ? '<em>Go on</em>' : g[l] ? `<small>${g[l]} solved</small>` : '<small>new</small>'}</button>`).join('')}</div>
      <p class="pl-stats">${n ? [`${n} solved`, quick.length ? 'quickest: ' + quick.join(', ') : '', row > 1 ? row + ' days in a row' : ''].filter(Boolean).join(' &middot; ') : 'As many as you like. There is always another one.'}</p>`;
    st.body.querySelector('.pl-hero').appendChild(icon(d.icon || Art.ICONS[id], 150)); st.body.querySelector('.pl-sun').appendChild(icon(SUN, 40, 18));
    st.say(on || dayOn ? 'You left one on the table!' : n ? 'Which one shall we do?' : 'Shall we try an easy one first?');
    st.body.querySelector('[data-day]').onclick = () => { M.unlock(); if (dayDone){ M.sfx('tap'); st.say('We did that one. More tomorrow!', 'love'); return; } M.sfx('open'); start(id, true, null, st); };
    st.body.querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
      M.unlock(); const l = b.dataset.l; if (on && on.level === l){ M.sfx('open'); return U.play(id, id); }
      if (on && on.marks) return st.card({ title: 'One is still on the table', text: `Your ${LEVEL[on.level].toLowerCase()} one is not finished yet. A new one takes its place.`, buttons: [['Go on with it', () => { st.uncard(); U.play(id, id); }, true], ['A new one', () => { st.uncard(); start(id, false, l, st); }]] });
      M.sfx('open'); start(id, false, l, st);
    });
  };
  const SUN = [S.E('gold', 50, 50, 25), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * 0.7854; return S.L('gold', 50 + Math.cos(a) * 33, 50 + Math.sin(a) * 33, 50 + Math.cos(a) * 46, 50 + Math.sin(a) * 46, 9); })];
  let starting = false;
  async function start(id, day, level, st){
    if (starting) return; starting = true; const r = await P.ask(day ? { type: 'puz-new', game: id, day: true } : { type: 'puz-new', game: id, level }); starting = false;
    if (!r){ if (st.alive()) st.say('That did not work. Shall we try again?'); return; }
    if (st.alive()) U.play(id, r.slot || (day ? id + '-day' : id));
  }

  // ---------- playing ----------
  const UNDO = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 7H15a5 5 0 0 1 0 10H8M9 7l3.500-3.500M9 7l3.500 3.500" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  U.run = null; // the board that is on, for tests
  U.play = function (id, slot){
    const d = games[id], p = state().on[slot]; if (!p) return U.lobby(id); const day = p.day != null;
    let board = null, raf = 0, until = 0, over = false, ended = false, finale = 0, secs = p.secs || 0, was = performance.now(), sent = p.marks || '', helped = !!p.helped, timer = 0, W = 0, H = 0; const past = [];
    const st = P.stage({ id: 'puz-' + id, title: Puz.GAMES[id].name, sub: day ? 'Puzzle of the day' : `${LEVEL[p.level]}, ${d.sizes[p.level]}`, tint: d.tint, tune: 'puzzle', how: '<div></div>', hint, back: () => U.lobby(id) });
    st.how = then => how(id, st, then);
    st.body.classList.add('pl-board'); st.el.classList.add('pl-on'); const cv = document.createElement('canvas'); cv.className = 'pl-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', Puz.GAMES[id].name + ', the board'); st.body.appendChild(cv); const g = cv.getContext('2d');
    const api = { st, p, body: st.body, art, put, rr, text, get W(){ return W; }, get H(){ return H; }, get calm(){ return P.calm(); }, get big(){ return big(); }, get over(){ return over; }, rng: Puz.rng(p.id * 7919 + 1), tint: (l, s = 60, a = 1) => `hsla(${d.tint}, ${s}%, ${l}%, ${a})`,
      say: st.say, note: P.note, sfx: n => M.sfx(n), helped(){ helped = true; }, wake(s = 0.4){ until = Math.max(until, performance.now() + s * 1000); if (!raf) raf = requestAnimationFrame(frame); },
      changed(){ const m = board.marks(); if (m !== past[past.length - 1]) past.push(m); if (past.length > 4000) past.splice(0, 500); tools(); api.wake(); clearTimeout(timer); timer = setTimeout(keep, 3000); },
      solved(answer){ if (!over) finish(answer); } };
    function count(){ const n = performance.now(); if (!document.hidden && !st.carded() && !over) secs += Math.min(2, (n - was) / 1000); was = n; }
    const beat = setInterval(count, 1000);
    async function keep(){ clearTimeout(timer); if (over || !board) return; const m = board.marks(); if (m === sent) return; sent = m; await P.ask({ type: 'puz-keep', game: id, day, id: p.id, marks: m, secs: Math.round(secs), helped }); }
    const hidden = () => { if (document.hidden) keep(); };
    document.addEventListener('visibilitychange', hidden);
    function size(){ const r = st.body.getBoundingClientRect(), cs = getComputedStyle(st.body), w = Math.floor((+st.body.clientWidth || r.width) - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)), h = Math.floor((+st.body.clientHeight || r.height) - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)); if (w < 20 || h < 20 || (w === W && h === H)) return; W = w; H = h; const k = dprOf(); cv.width = Math.round(W * k); cv.height = Math.round(H * k); cv.style.width = W + 'px'; cv.style.height = H + 'px'; if (board && board.resize) board.resize(); api.wake(0.05); }
    function frame(now){ raf = 0; if (!st.alive() || !W || !H) return; const k = dprOf(); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.globalAlpha = 1; g.imageSmoothingEnabled = false; const t = now / 1000; board.draw(g, t); if (finale) board.finale(P.calm() ? 99 : (now - finale) / 1000, g); if (now < until && !raf) raf = requestAnimationFrame(frame); }
    function tools(){
      const l = [{ id: 'undo', label: 'Undo', icon: UNDO, tap: undo, off: () => past.length < 2 }, ...(board.tools || [])]; let row = st.foot.querySelector('.pl-tools');
      if (!row){ row = document.createElement('div'); row.className = 'pl-tools'; st.foot.appendChild(row); for (const t of l){ const b = document.createElement('button'); b.type = 'button'; b.dataset.tool = t.id; b.innerHTML = `${t.icon || ''}<span></span>`; b.onclick = () => { if (over || (t.off && t.off())) return; M.unlock(); t.tap(); tools(); }; row.appendChild(b); } }
      for (const t of l){ const b = row.querySelector(`[data-tool="${t.id}"]`), on = t.on ? !!t.on() : null, label = typeof t.label === 'function' ? t.label() : t.label; b.querySelector('span').textContent = label; b.setAttribute('aria-disabled', !!(t.off && t.off())); if (on !== null){ b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); } }
    }
    function undo(){ if (past.length < 2) return; past.pop(); board.load(past[past.length - 1]); M.sfx('tap'); tools(); api.wake(); clearTimeout(timer); timer = setTimeout(keep, 3000); }
    api.undo = undo;
    function hint(){ if (over) return; helped = true; const line = board.hint(); if (line) st.say(line, 'love'); M.sfx('open'); tools(); api.wake(1.2); }
    async function finish(answer){
      over = true; clearTimeout(timer); count(); tools(); st.foot.classList.add('off'); finale = performance.now(); api.wake((board.long || 1.6) + 0.3); M.sfx('sparkle'); st.say(board.cheer || 'You did it!', 'excited'); if (root.ZooVoice && st.pet) root.ZooVoice.play(st.pet, 'happy', { wait: 0.5 });
      const ask = () => P.ask({ type: 'puz-done', game: id, day, id: p.id, answer, secs: Math.round(secs), helped }); let r = await ask(); if (!r && state().on[slot] && state().on[slot].id === p.id){ await wait(1500); r = await ask(); }
      const left = (board.long || 1.6) * 1000 - (performance.now() - finale); if (left > 0 && !P.calm()) await wait(left); if (!st.alive()) return;
      ended = !!r; const more = l => async () => { st.uncard(); await start(id, false, l, st); }, i = Puz.LEVELS.indexOf(p.level), end = board.end ? board.end() : {};
      const c = st.card(r ? { title: end.title || 'All done!', html: '<div class="pl-end"></div>', pay: r.hearts || 0, face: end.pic ? null : 'love', shut: false,
        text: [r.best && r.was ? `Your quickest yet: ${time(r.secs)}!` : r.secs ? `It took you ${time(r.secs)}.` : '', r.row > 1 ? `${r.row} days in a row!` : ''].filter(Boolean).join(' '), small: r.hearts ? '' : 'Today\u2019s puzzle hearts are all yours. This one was for fun.',
        buttons: [['Another one', more(p.level), true], ...(i < 2 && !day ? [['A harder one', more(Puz.LEVELS[i + 1])]] : []), ['Done', () => { st.uncard(); U.lobby(id); }]] }
        : { title: 'It could not be saved', text: 'The puzzle is solved, but the line is not there just now.', shut: false, buttons: [['Try again', () => { st.uncard(); over = false; st.foot.classList.remove('off'); finish(answer); }, true], ['Later', () => { st.uncard(); U.lobby(id); }]] });
      if (r){ M.sfx('love'); if (end.pic) c.querySelector('.pl-end').appendChild(end.pic); }
    }
    let drag = null; const at = e => { const r = root.ZooPhone ? root.ZooPhone.box(cv) : cv.getBoundingClientRect(); return [(e.clientX - r.left) / (r.width || W) * W, (e.clientY - r.top) / (r.height || H) * H]; }; if (root.ZooPhone) root.ZooPhone.hold(cv); // phone: right under larger text too
    cv.addEventListener('pointerdown', e => { if (over || st.carded() || drag !== null) return; e.preventDefault(); M.unlock(); drag = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (x) {} const [x, y] = at(e); if (board.down) board.down(x, y, e); api.wake(); });
    cv.addEventListener('pointermove', e => { if (over || (drag !== null && e.pointerId !== drag)) return; const l = e.getCoalescedEvents && drag !== null ? e.getCoalescedEvents() : []; for (const q of l.length ? l : [e]){ const [x, y] = at(q); if (drag !== null ? board.move : board.hover) (drag !== null ? board.move : board.hover).call(board, x, y, e); } if (drag !== null || board.hover) api.wake(); });
    const lift = e => { if (drag !== e.pointerId) return; drag = null; const [x, y] = at(e); if (board.up && !over) board.up(x, y, e); api.wake(); }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault());
    st.key = k => { if (over) return; if (k === 'z' || (k === 'Backspace' && !board.erases)) return undo(); if (k === 'h') return hint(); if (board.key) board.key(k); api.wake(); };
    board = d.make(api); board.load(p.marks || ''); past.push(board.marks()); tools(); size(); const watch = new ResizeObserver(size); watch.observe(st.body);
    st.left = () => { keep(); if (ended) sent = ''; over = true; clearInterval(beat); clearTimeout(timer); cancelAnimationFrame(raf); watch.disconnect(); document.removeEventListener('visibilitychange', hidden); if (board.done) board.done(); U.run = null; };
    U.run = { id, slot, p, board, api, st, undo, hint }; if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => api.wake(0.1));
    st.say(board.hello || 'Take your time.'); api.wake(0.5);
    const s = P.state(); if (s.first && !s.first.seen['how-puz' + id]) how(id, st, () => { P.ask({ type: 'first', do: 'seen', what: 'how-puz' + id }); });
  };

  // ---------- how to play: a small moving picture and a few lines ----------
  function how(id, st, then){
    const d = games[id], c = st.card({ title: 'How to play', html: `<canvas class="pl-demo" aria-hidden="true"></canvas><ol class="howsteps">${d.how.map((l, i) => `<li><b>${i + 1}</b><span>${esc(l)}</span></li>`).join('')}</ol>`, buttons: [['Got it', () => { st.uncard(); if (then) then(); }, true]], closed: then });
    const cv = c.querySelector('.pl-demo'), k = dprOf(), w = 280, h = 150, g = cv.getContext('2d'), t0 = performance.now(); cv.width = w * k; cv.height = h * k; cv.style.width = w + 'px'; const len = d.long || 6;
    const go = now => { if (!cv.isConnected) return; let t = (Math.max(0, now - t0) / 1000 / len) % 1; if (P.calm()) t = [0.3, 0.62, 0.97][Math.floor((now - t0) / 2500) % 3]; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = false; g.globalAlpha = 1; d.demo(g, w, h, t, U); requestAnimationFrame(go); }; go(t0);
  }
  // a pointing hand for the demos; down: pressing
  const HAND = ['..oo.........', '.owwo........', '.owwo........', '.owwo........', '.owwooo......', '.owwowwooo...', 'oowwowwowwoo.', 'owowwwwwwwwwo', 'owwwwwwwwwwwo', '.owwwwwwwwwwo', '.owwwwwwwwwwo', '..owwwwwwwwo.', '...owwwwwwo..', '...oppppppo..', '....oooooo...'];
  U.hand = (g, x, y, down) => { const s = 2, z = down ? 0 : 5; if (down){ g.globalAlpha = 0.25; g.fillStyle = '#4a3540'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.globalAlpha = 1; } HAND.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.'){ g.fillStyle = c === 'o' ? '#4a3540' : c === 'p' ? '#ff9fb5' : '#fff'; g.fillRect(x - 5 + i * s, y - 1 + z + j * s, s, s); } })); };
  U.start = start; U.ORDER = ORDER;
  root.ZooPuzUI = U;
})(typeof self !== 'undefined' ? self : this);
