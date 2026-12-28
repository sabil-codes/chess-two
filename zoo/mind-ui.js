// The listening room on the screen: the waiting list, the room itself (ask, look, tests, notes, board), the steps after the name, the talk
// afterwards, the visits some weeks later, the shelf of conditions and the night desk. The rules are in zoo/mind.js and zoo/mind-back.js; the
// page plays a visit by itself and the server grades it at the end.
//   ZooMindUI.attach({state, act, busy, away, toast, close, placeTune, sheet, PANELS})  once, from zoo/game.js
//   ZooMindUI.open()   the waiting list          ZooMindUI.visit(caseId, petId?)   straight to a patient     ZooMindUI.again(caseId)   a return visit
//   ZooMindUI.run()    the visit on the screen   ZooMindUI.aid()   the next good move, both for the tests and the check in Chrome
// The hands: the manner (open, kind, straight) stays as it was set and every question shows its words in it, so one tap asks. The ways of working
// sit in a bar at the bottom, as in Dr. Hanan's office. An answer opens in the row that was tapped. Nothing asks twice but the diagnosis.
// What the patient says here is part of a case. It never goes near the animals' own Talk (zoo/talk*.js), which keeps its own replies.
(function (root){
  'use strict';
  const U = {}, M = root.ZooMind, D = M.D, Z = root.ZooSim; let H = null, el = null, run = null, again = false, tab = 'ask', group = 'The story', way = 'k', part = 0, pickS = null, cond = null, tick = new Set(), open = null, raf = 0, face = 'calm', still = 0, sent = 0, timer = 0, ending = false, sure = false, page = '', lastQ = null, R = {};
  const S = () => H.state(), d = () => S().mind, calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), sfx = k => root.ZooMusic && root.ZooMusic.sfx(k);
  const n = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }, add = (p, ...l) => { p.append(...l.filter(Boolean)); return p; };
  const b = (text, f, cls = '') => { const x = n('button', 'btn ' + cls, text); x.type = 'button'; x.onclick = f; return x; }, big = t => t.charAt(0).toUpperCase() + t.slice(1);
  // a full-width row to tap: a bold line and a plain one
  const line = (cls, bold, plain, f, data) => { const x = n('button', cls); x.type = 'button'; if (bold) x.append(n('b', '', bold)); if (plain) x.append(n('span', '', plain)); x.onclick = f; if (data) Object.assign(x.dataset, data); return x; };
  const NOTE = 'For learning and play. It is not a way to diagnose real people, yourself included.', caseOf = M.caseOf;

  // ---------- faces ----------
  // a mood of the emotions job, or the nearest one that every version of the animals can draw
  const NEAR = { low: 'sad', anxious: 'worried', panic: 'scared', guilty: 'sad', embarrassed: 'shy', restless: 'worried', confused: 'worried', suspicious: 'worried', tired: 'sleepy', proud: 'happy', annoyed: 'worried', lonely: 'sad', curious: 'happy', joyful: 'excited', relieved: 'calm', hopeful: 'happy', touched: 'love', numb: 'calm', crying: 'sad' };
  const moodOf = m => { const L = root.ZooHDParts && root.ZooHDParts.MOODS; return L && L[m] ? m : NEAR[m] || m; };
  const genesOf = c => Z.speciesGenes(c.who.sp, 'mind:' + c.id), actor = () => open && open.pet ? S().animals.find(a => a.id === open.pet) : null;
  const who = c => { const a = actor(); return a ? { genes: a.genes, stage: a.stage } : { genes: genesOf(c), stage: 2 }; };
  const small = (c, size = 52, mood = c.face) => { const x = root.ZooHD.pic(genesOf(c), 2, size, { mood: moodOf(mood), plain: true }); x.setAttribute('aria-hidden', 'true'); return x; };
  const kind = c => { const s = Z.BY_SP[c.who.sp]; return s ? s.names[2].toLowerCase() : 'visitor'; };
  // the trust in the room: what the light and the curtains go by
  const warmth = () => again ? (10 - run.s.h[1]) / 10 : run.trust / 10;

  // ---------- the room, painted in whole dots ----------
  // it answers trust: the curtains open and the light gets warm
  function paint(t){
    if (!run || !el) return; const cv = el.querySelector('.mind-cv'); if (!cv || !cv.clientWidth) return; const u = 2, W = Math.ceil(cv.clientWidth / u), Hh = Math.ceil(cv.clientHeight / u); if (cv.width !== W || cv.height !== Hh){ cv.width = W; cv.height = Hh; } const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const q = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }, warm = warmth(), mix = (p, r) => { const f = i => Math.round(parseInt(p.slice(i, i + 2), 16) * (1 - warm) + parseInt(r.slice(i, i + 2), 16) * warm); return `rgb(${f(1)},${f(3)},${f(5)})`; }, fl = Hh - 20, mid = Math.round(W / 2);
    q(mix('#b9b6c9', '#f3d9c4'), 0, 0, W, Hh); for (let x = 4; x < W; x += 14) q(mix('#b2afc4', '#efd1ba'), x, 0, 6, fl); q(mix('#8d7f8e', '#b98a6a'), 0, fl, W, Hh - fl); q(mix('#7d707f', '#a87a5c'), 0, fl, W, 1); q(mix('#d9d6e2', '#fff1e2'), 0, fl - 4, W, 4); for (let x = -8; x < W; x += 26) q(mix('#85788a', '#b08162'), x, fl + 9, 24, 1);
    // the window
    const wx = Math.max(4, mid - 92), wy = 10, ww = 38, wh = 46, gap = Math.round(3 + warm * 12); q('#6b4a3a', wx - 2, wy - 2, ww + 4, wh + 4); q(mix('#8fa0b8', '#9fd8f2'), wx, wy, ww, wh); q(mix('#a7b4c6', '#fff3c4'), wx + 24, wy + 6, 8, 8); q(mix('#6f8a7a', '#7cc36a'), wx, wy + wh - 12, ww, 12); q('#6b4a3a', wx + ww / 2 - 1, wy, 2, wh);
    if (warm < 0.45) for (let i = 0; i < 9; i++){ const y = calm() ? (i * 13) % wh : (t * 34 + i * 17) % wh; q('#dfe9f4', wx + 2 + (i * 11) % (ww - 4), wy + y, 1, 4); }
    const cw = Math.round(ww / 2 - gap); for (const [x, s] of [[wx - 3, 1], [wx + ww + 3 - cw - 3, -1]]){ q('#c26a7c', x, wy - 4, cw + 3, wh + 8); for (let i = 1; i < cw + 2; i += 4) q('#a9546a', x + i, wy - 4, 1, wh + 8); }
    // a shelf with books, a picture, a plant
    if (W > 150){ const sx = Math.min(W - 50, mid + 56); q('#7a5140', sx, 18, 44, 3); q('#7a5140', sx, 40, 44, 3); 'c26a7c 4f9e91 ffcf5c 8ecae6 a88bd0 e88a5a 6cc7a8'.split(' ').forEach((c, i) => { q('#' + c, sx + 2 + i * 6, 7 + (i % 3) * 2, 5, 11 - (i % 3) * 2); q('#' + c, sx + 2 + ((i * 3) % 7) * 6, 29 + (i % 2) * 2, 5, 11 - (i % 2) * 2); }); }
    const px = Math.max(8, mid - 74); q('#b5654a', px, fl - 8, 12, 12); for (const [x, y] of [[-3, -14], [3, -20], [9, -15], [13, -9], [-5, -8]]) q('#4f9e6b', px + x, fl + y, 5, 9);
    // the armchair, and whoever sits in it
    const cx = mid, by = Hh - 6; q('#3f5f70', cx - 40, by - 62, 80, 56); q('#5b8294', cx - 38, by - 60, 76, 52); q('#6f98aa', cx - 34, by - 57, 68, 3); q('#3f5f70', cx - 48, by - 34, 14, 32); q('#6f98aa', cx - 46, by - 32, 10, 28); q('#3f5f70', cx + 34, by - 34, 14, 32); q('#6f98aa', cx + 36, by - 32, 10, 28);
    const w = who(run.c), grid = Math.min(88, Math.max(56, Math.floor((Hh - 8) / 8) * 8)), img = root.ZooHD.canvas(w.genes, w.stage, grid, { grid, mood: moodOf(face), blink: (t + 1) % 4.3 < 0.14, breath: !calm() && Math.sin(t * 2) > 0.2, frame: Math.floor(t * 1.6) % 2 });
    if (img && img.width) g.drawImage(img, Math.round(cx - img.width / 2), Math.round(by + 3 - img.height));
    q('#3f5f70', cx - 34, by - 5, 68, 8); q('#7fa8ba', cx - 33, by - 4, 66, 3); if (Math.sin(t * 2.4) > 0 && run.open && !calm()){ q('#fff8ea', cx + 30, by - 74, 11, 9); q('#c26a7c', cx + 33, by - 71, 2, 3); q('#c26a7c', cx + 37, by - 71, 2, 3); q('#c26a7c', cx + 34, by - 69, 4, 2); }
    // a cup of tea on a small table
    const tx = Math.min(W - 22, cx + 54); q('#7a5140', tx, fl - 8, 20, 3); q('#7a5140', tx + 8, fl - 5, 3, 13); q('#fffaf0', tx + 5, fl - 14, 9, 6); q('#e9dcc4', tx + 14, fl - 13, 2, 3); if (!calm()) for (let i = 0; i < 3; i++) if (Math.sin(t * 2 + i) > 0) q('rgba(255,255,255,.7)', tx + 6 + i * 3, fl - 18 - i % 2 * 2, 1, 3);
  }
  function loop(ms){ raf = 0; if (!el || el.hidden || !run || document.hidden) return; if (ms - still > (calm() ? 400 : 60)){ still = ms; paint(ms / 1000); } raf = requestAnimationFrame(loop); }
  const wake = () => { if (!raf && el && !el.hidden && run) raf = requestAnimationFrame(loop); };

  // ---------- the frame around everything ----------
  function make(){ if (el || !H) return; el = n('div', ''); el.id = 'mind'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'The listening room'); document.body.append(el); document.addEventListener('visibilitychange', wake); }
  function show(cls){ make(); el.hidden = false; el.className = cls; el.replaceChildren(); el.scrollTop = 0; page = cls; sure = false; document.body.classList.add('minding'); return el; }
  function hide(){ if (root.ZooChat && root.ZooChat.hush) root.ZooChat.hush(); keep(true); if (el){ el.hidden = true; el.replaceChildren(); } run = null; page = ''; document.body.classList.remove('minding'); cancelAnimationFrame(raf); raf = 0; if (H.placeTune) H.placeTune(); }
  const home = () => { keep(true); run = null; list(); }, back = () => { if (sure){ sure = false; return redraw(); } if (page === 'room' && pickS){ pickS = null; return redraw(); } if (page === 'list') return leave(); home(); };
  const leave = () => { hide(); const o = root.ZooDocUI; if (o && o.active && o.active()) o.open(); }; // Dr. Hanan's office stays open underneath
  function top(title, f, more){ const h = n('header', 'mind-top'), x = b('\u2190', f || back, 'round2'); x.setAttribute('aria-label', 'Back'); add(h, x, n('h2', '', title), more); return h; }
  function sheet(cls, title, f, more, mid){ const e = show(cls), m = n('div', 'mind-page' + (mid ? ' mid' : '')); add(e, top(title, f, more), m); return m; }

  // ---------- who is waiting ----------
  function list(){
    run = null; open = null; again = false; const top5 = M.levelOf(d()), D0 = d(), due = M.CASES.filter(c => D0.cards[c.id] && D0.cards[c.id].due <= Date.now() && c.level <= top5), won = M.CASES.filter(c => (D0.cards[c.id] || {}).ok).length, m = sheet('list', 'The listening room');
    add(m, n('p', 'lead', 'Dr. Hanan, somebody would like to talk to you. ' + (won ? won + ' of ' + M.CASES.length + ' patients helped so far.' : 'How you ask matters as much as what you ask.')));
    m.append(add(n('div', 'chips'), b('\u{1F4DA} The shelf', shelf, 'sm'), b('\u{1F319} The night desk', night, 'sm'), b('? How it works', how, 'sm')));
    if (D0.open && caseOf(D0.open.c)){ const c = caseOf(D0.open.c), r = row(c, 'Your visit is still open. Go on where you stopped.', () => resume()); r.classList.add('on'); add(m, n('h3', '', 'Still in the chair'), r); }
    const folk = Object.keys(D0.folk || {}).filter(id => caseOf(id) && !(D0.open && D0.open.c === id)); if (folk.length){ add(m, n('h3', '', 'Some weeks later')); const l = n('div', 'mind-list'); folk.sort((x, y) => D0.folk[y].at - D0.folk[x].at).slice(0, 6).forEach(id => { const c = caseOf(id), r = row(c, D0.folk[id].v > 2 ? 'The last visit. How is it going?' : 'Comes back to see you. What became of the plan?', () => U.again(id)); r.dataset.back = '1'; l.append(r); }); m.append(l); }
    if (due.length){ add(m, n('h3', '', 'Would be good to see again')); const l = n('div', 'mind-list'); due.slice(0, 3).forEach(c => l.append(row(c, 'Do you still know what it was?', () => begin(c)))); m.append(l); }
    const LV = ['', 'By the book', 'A little closer', 'Look-alikes', 'Misleading', 'The hard ones'];
    for (let v = 1; v <= 5; v++){ const can = v <= top5; add(m, n('h3', '', v + '. ' + LV[v])); if (!can){ add(m, n('p', 'muted', 'Opens when you have helped ' + M.OPEN_AT + ' patients of level ' + (v - 1) + '.')); break; } const L = n('div', 'mind-list'); for (const c of M.CASES.filter(c => c.level === v)) L.append(row(c, null, () => begin(c))); const x = n('button', 'mind-row new'); x.type = 'button'; x.dataset.fresh = v; add(x, n('span', 'who', '?'), add(n('span', 't'), n('b', '', 'Somebody new'), n('span', '', 'Never the same one twice.'))); x.onclick = () => { sfx('open'); const c = caseOf(M.deal(v, D0, Math.floor(Math.random() * 9e6))); if (c) begin(c); }; L.append(x); m.append(L); }
    if (top5 < 5) m.append(b('Open all levels now', async () => { await H.act({ type: 'mind', do: 'all', on: true }, true); list(); }, 'sm')); add(m, n('p', 'mind-fine', NOTE));
    if (root.ZooMusic && root.ZooMusic.play) root.ZooMusic.play('house');
  }
  function row(c, text, f){ const q = d().cards[c.id], r = n('button', 'mind-row'), t = n('span', 't'); r.type = 'button'; r.dataset.c = c.id; add(t, n('b', '', c.who.name + ', ' + kind(c)), n('span', '', text || c.door)); add(r, small(c), t, n('span', 'stars', q ? q.st ? '\u2605'.repeat(q.st) + '\u2606'.repeat(3 - q.st) : 'again' : '')); r.onclick = () => { sfx('open'); f(); }; return r; }
  function how(){ const m = sheet('how', 'How it works', list); for (const [t, x] of [['Ask, and choose how', 'Open, kind or straight: set it once, and every question shows its words in that way. One tap asks. Open ones invite a story, kind ones make a hard thing easy to say, straight ones get a number.'], ['Listen', 'If somebody dodges, they do not trust you enough yet. When a feeling shows, name it or let the silence be. Stay with an answer that has more behind it, and follow the hints in it.'], ['Look, and order tests', 'Write down the mental state. And think of the body: a thyroid, an infection, a medicine or a cup of coffee can look like an illness of the mind.'], ['The board', 'Choose a condition and pin what they said to each rule. Then weigh it against the others, and tell the whole story: what was there before, what set it off, what keeps it going, what helps.'], ['Some weeks later', 'They come back twice. Ask what became of the plan, say if it is better, and find out why not, if it is not.']]) add(m, n('h3', '', t), n('p', '', x)); add(m, b('Into the waiting room', list, 'primary'), n('p', 'mind-fine', NOTE)); }

  // ---------- a visit begins ----------
  function begin(c){
    const m = sheet('door', 'A letter for you', list, null, true), is = c.who.is; add(m, small(c, 112), n('h3', '', c.who.name + ', ' + c.who.age), n('p', 'muted', (/^[aeiou]/.test(kind(c)) ? 'An ' : 'A ') + kind(c) + ' who ' + (/^an? /.test(is) ? 'is ' + is : is) + '.'), n('p', 'mind-letter', c.door));
    let pet = null; const cast = S().animals.filter(a => a.alive !== false && a.name && a.stage > 0); add(m, b('Come in, please', async ev => { ev.target.disabled = true; await U.visit(c.id, pet); }, 'primary wide'));
    if (cast.length){ const box = n('div', 'mind-cast'); add(m, n('p', 'muted', 'Or let one of your animals play the part. They love acting, and they are perfectly well.'), box); for (const a of cast.slice(0, 8)){ const x = n('button', 'mind-act'); x.type = 'button'; x.setAttribute('aria-pressed', 'false'); add(x, root.ZooHD.pic(a.genes, a.stage, 44, { plain: true }), n('span', '', a.name)); x.onclick = () => { pet = pet === a.id ? null : a.id; for (const y of box.children) y.setAttribute('aria-pressed', 'false'); if (pet) x.setAttribute('aria-pressed', 'true'); sfx('tap'); }; box.append(x); } }
  }
  U.visit = async function (id, pet){ const r = await H.act({ type: 'mind', do: 'start', c: id, pet: pet == null ? undefined : pet }, true); if (!r) return list(); open = r.visit; run = M.start(id); again = false; enter(run.c.open[r.visit.n % run.c.open.length]); };
  function resume(){ open = d().open; const c = caseOf(open.c); again = !!open.b; run = M.again(open, open.log); if (!run){ open.log = []; run = M.again(open, []); } if (!run) return list(); sent = run.log.length; if (again) return run.phase === 'talk' ? later('You are back. Good.') : steps(); if (run.phase !== 'room') return steps(); enter('You are back. Good. Where were we, ' + (c.dx === 'alz' || c.dx === 'delir' ? 'dear' : 'doctor') + '?'); }
  function enter(first){ tab = 'ask'; group = 'The story'; pickS = null; cond = null; part = 0; lastQ = null; tick = new Set(); ending = false; face = run.c.face; way = 'k'; build(show('room')); say(first, run.c.look); }
  // the notes go to the server now and then, so a visit survives a closed page
  function keep(now){ if (!run || !open || run.phase === 'done' || ending || run.log.length === sent) return; clearTimeout(timer); const f = () => { if (!run || !open || ending) return; if (H.busy()){ timer = setTimeout(f, 500); return; } sent = run.log.length; H.act({ type: 'mind', do: 'keep', n: open.n, log: run.log.slice() }, true); }; if (now) f(); else timer = setTimeout(f, 2500); }
  function go(m){ const at = run.trust; if (!(again ? M.Back.move(run, m) : M.move(run, m))) return false; keep(); if (!again && run.trust > at + 0.4 && m[0] !== 'pin') sfx('better'); return true; }

  // ---------- the room ----------
  const TABS = [['ask', '\u{1F4AC}', 'Ask'], ['look', '\u{1F441}', 'Look'], ['test', '\u{1F9EA}', 'Tests'], ['notes', '\u{1F4D3}', 'Notes'], ['board', '\u{1F4CC}', 'Board']];
  function stage(c, label){ const cv = n('canvas', 'mind-cv'), a = actor(); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', label); return add(n('div', 'mind-stage'), cv, a && n('span', 'mind-badge', a.name + ' as ' + c.who.name)); }
  function build(e){
    const c = run.c, left = n('div', 'mind-left'), right = n('div', 'mind-right'), st = stage(c, c.who.name + ' in the armchair');
    R = { room: n('div', 'mind-room'), clock: n('span', 'mind-clock'), trust: n('div', 'mind-trust'), bubble: n('div', 'mind-says'), seen: n('p', 'mind-seen'), reply: n('div', 'mind-say'), tabs: n('nav', 'mind-nav'), body: n('div', 'mind-body') }; R.bubble.setAttribute('role', 'status'); st.append(R.trust);
    add(left, st, R.bubble, R.seen, R.reply); add(right, R.body); add(e, top(c.who.name, back, R.clock), add(R.room, left, right), R.tabs);
    for (const [id, icon, name] of TABS){ const x = n('button', ''); x.type = 'button'; x.dataset.tab = id; add(x, n('i', '', icon), n('span', '', name)); x.onclick = () => { tab = id; pickS = null; sure = false; sfx('tap'); draw(); }; R.tabs.append(x); }
    draw(); wake();
  }
  function say(text, seen, by){ const v = actor(), w = by ? null : v || { genes: genesOf(run.c), stage: 2 }; R.bubble.classList.toggle('other', !!by); if (root.ZooChat && root.ZooChat.say) root.ZooChat.say(R.bubble, text, by ? 'tell' : w); else R.bubble.textContent = text; R.seen.textContent = seen || ''; R.seen.hidden = !seen; }
  function draw(){
    if (page !== 'room') return; const over = run.t - M.CLOCK[run.c.level]; R.clock.textContent = '\u23F1 ' + run.t + ' min'; R.clock.classList.toggle('late', over > 0); R.clock.title = 'The next patient is due after ' + M.CLOCK[run.c.level] + ' minutes. Being late costs only a little.';
    R.trust.replaceChildren(n('span', '', 'Trust')); const bar = n('i', 'bar'), f = n('i', ''); f.style.width = run.trust * 10 + '%'; bar.append(f); R.trust.append(bar); R.trust.setAttribute('aria-label', 'Trust: ' + Math.round(run.trust) + ' of 10');
    R.room.classList.toggle('work', tab !== 'ask' && tab !== 'look'); wake(); drawReply(); for (const x of R.tabs.children) x.setAttribute('aria-current', x.dataset.tab === tab ? 'page' : 'false'); R.body.replaceChildren(); R.body.scrollTop = 0; ({ ask: drawAsk, look: drawLook, test: drawTest, notes: drawNotes, board: drawBoard })[tab](R.body);
  }
  const redraw = () => { const y = R.body ? R.body.scrollTop : 0; draw(); if (R.body) R.body.scrollTop = y; };
  // what can be said to an answer, right under the words: only what makes sense now
  function drawReply(){
    const p = R.reply, c = run.c; p.replaceChildren(); const put = (k, text, glow) => { const x = b(text, () => reply(k), 'sm' + (glow ? ' glow' : '')); x.dataset.say = k; p.append(x); return x; };
    if (lastQ && c.more && c.more[lastQ] && !run.byId['more:' + lastQ] && run.byId['ask:' + lastQ] && !run.open){ const x = b('Stay with it', () => more(lastQ), 'sm glow'); x.dataset.say = 'more'; p.append(x); }
    put('feel', M.SAY.feel[0], run.open); put('wait', M.SAY.wait[0], run.open); if (run.heard >= 5 * (run.sums + 1)) put('sum', M.SAY.sum[0]);
    // the first patients say aloud where a hint is; later on she has to hear it herself
    const h = run.lead && c.level <= 2 && !run.byId['ask:' + run.lead] ? M.leadOf(c, lastQ) : null; if (h && h.q === run.lead){ const x = b('\u201C' + h.t + '\u201D?', () => ask(h.q), 'sm hint'); x.dataset.say = 'lead'; p.append(x); }
  }
  function reply(k){ if (!go(['say', k])) return; const L = run.last; face = L.up > 0 ? 'touched' : run.c.face; if (L.up > 0) sfx('love'); else sfx('meh'); say(L.text); redraw(); }
  function more(q){ if (!go(['more', q])) return; const L = run.last; face = L.face; sfx('love'); say(L.text, '', q === 'other' ? 'x' : null); redraw(); }

  // asking: one tap
  function drawAsk(p){
    const w = n('div', 'mind-ways'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'How you ask'); for (const k of ['o', 'k', 's']){ const x = n('button', 'way-' + k, M.WAY[k]); x.type = 'button'; x.dataset.way = k; x.setAttribute('aria-pressed', String(way === k)); x.onclick = () => { way = k; sfx('tap'); redraw(); }; w.append(x); }
    let here = null; const g = n('div', 'mind-groups'); for (const k of M.GROUPS){ const left = Object.values(M.Q).some(q => q.g === k && !run.byId['ask:' + q.id]), x = b(k, () => { group = k; sfx('tap'); draw(); }, 'sm' + (left ? '' : ' done')); x.setAttribute('aria-pressed', String(group === k)); if (group === k) here = x; g.append(x); } p.append(add(n('div', 'mind-stick'), w, g)); if (here && here.offsetLeft > 60) g.scrollLeft = here.offsetLeft - 60;
    const L = n('div', 'mind-qs'); for (const q of Object.values(M.Q).filter(q => q.g === group)){ const heard = run.byId['ask:' + q.id], shy = !heard && run.tries[q.id]; L.append(line('mind-q' + (heard ? ' heard' : shy ? ' dodged' : ''), q.n, heard ? '\u201C' + heard.t + '\u201D' : shy ? 'Dodged. With more trust, ask again.' : q[way], () => { if (heard){ sfx('tap'); lastQ = q.id; say((q.id === 'other' || q.id === 'body' || q.id === 'mini' ? '' : 'As I said: ') + heard.t, '', q.id === 'other' ? 'x' : null); return drawReply(); } ask(q.id); }, { q: q.id })); } p.append(L);
  }
  function ask(q){
    if (!go(['ask', q, way])) return; const L = run.last; lastQ = L.told ? q : null; face = L.told ? q === 'joy' && !run.c.ask.joy ? 'curious' : L.face || run.c.face : L.face; const by = L.by, at = M.Q[q].g; say((L.aside && !by ? L.aside + ' ' : '') + (by ? by + ': ' + strip(L.text) : L.text), L.see || (L.told ? '' : run.c.who.name + ' looks away.'), by || q === 'body' || q === 'mini' ? 'x' : null); if (!L.told) sfx('meh'); else if (L.up > 0) sfx('tap'); if (at !== group){ group = at; draw(); } else redraw();
  }
  const strip = t => t.replace(/^[^:\u201C]{2,34} (says?|writes|answers?): /, '');

  // looking: one part at a time, and on to the next
  function drawLook(p){
    const keys = Object.keys(M.MSE), k = keys[part] || keys[0], [name, o] = M.MSE[k]; add(p, n('h3', '', 'What you have seen'), run.seen.reduce((u, t) => add(u, n('li', '', t)), n('ul', 'mind-saw')));
    const dots = n('div', 'mind-dots'); keys.forEach((x, i) => { const y = n('button', run.see[x] ? 'on' : ''); y.type = 'button'; y.dataset.part = i; y.setAttribute('aria-label', M.MSE[x][0] + (run.see[x] ? ': ' + M.MSE[x][1][run.see[x]] : ', still empty')); y.setAttribute('aria-current', String(i === part)); y.onclick = () => { part = i; sfx('tap'); redraw(); }; dots.append(y); }); add(p, dots, n('h3', '', name));
    const l = n('div', 'mind-qs'); for (const [id, t] of Object.entries(o)){ const x = line('mind-q one', t, '', () => { if (!go(['see', k, id])) return; sfx('scribble'); const nx = keys.findIndex((y, i) => i > part && !run.see[y]), any = keys.findIndex(y => !run.see[y]); if (nx >= 0) part = nx; else if (any >= 0) part = any; redraw(); }, { see: k + ':' + id }); x.setAttribute('aria-pressed', String(run.see[k] === id)); l.append(x); } p.append(l);
    if (keys.every(x => run.see[x])) p.append(n('p', 'mind-point', 'All eight parts are written down.'));
  }

  // tests
  // a note as it is shown to choose from: words in quotes, a test by what it found
  const words = id => { if (!id.startsWith('test:')) { const t = run.byId[id].t; return /\u201C/.test(t.slice(0, 60)) ? t : '\u201C' + t + '\u201D'; } const s = M.slip(run, id.slice(5)), off = s.rows.filter(r => r.f); return !s.rows.length ? run.byId[id].t : s.name + ': ' + (off.length ? off.map(r => r.n + ' ' + (r.f === 'H' ? 'high' : 'low')).join(', ') : 'all normal'); };
  const slip = s => { const c = n('div', 'mind-slip'); c.append(n('b', '', s.name)); if (s.text) c.append(n('p', '', s.text)); if (s.rows.length){ const t = n('table', ''); for (const r of s.rows){ const tr = n('tr', r.f ? 'off' : ''); add(tr, n('td', '', r.n), n('td', '', M.figure(r) + ' ' + r.u), n('td', '', r.f === 'H' ? 'high' : r.f === 'L' ? 'low' : 'normal')); t.append(tr); } c.append(t); } return c; };
  function drawTest(p){
    const T = M.tests(), done = run.notes.filter(x => x.id.startsWith('test:')); for (const x of done.slice().reverse()) p.append(slip(M.slip(run, x.id.slice(5)))); add(p, n('p', 'muted', 'Order what could change your mind. To examine the body, go to Ask, and there to \u201CAsk or look\u201D.'));
    const l = n('div', 'mind-two'); for (const k of Object.keys(T)){ if (run.byId['test:' + k]) continue; const x = line('mind-q one', T[k][1], '', () => { tick.has(k) ? tick.delete(k) : tick.add(k); sfx('tap'); redraw(); }, { test: k }); x.setAttribute('aria-pressed', String(tick.has(k))); l.append(x); } p.append(l);
    const o = b(tick.size ? 'Order ' + tick.size + (tick.size === 1 ? ' test' : ' tests') : 'Order', () => { if (go(['test', [...tick]])){ tick.clear(); sfx('stamp'); draw(); } }, 'primary wide'); o.disabled = !tick.size; p.append(add(n('div', 'mind-foot'), o));
  }

  // so far: everything that was heard, seen and measured
  function drawNotes(p){
    add(p, n('h3', '', 'So far')); if (!run.notes.length) p.append(n('p', 'muted', 'Your notebook is still empty. Go and ask.')); for (const x of run.notes.slice().reverse()) p.append(add(n('div', 'mind-ev'), n('b', '', x.name), n('span', '', x.t)));
    add(p, n('h3', '', 'Seen'), run.seen.reduce((u, t) => add(u, n('li', '', t)), n('ul', 'mind-saw')));
  }

  // the board
  const KO = ['sign', 'time', 'harm', 'not'], inOrder = (l, f) => l.map((x, i) => [KO.indexOf(f(x)), i, x]).sort((p, q) => p[0] - q[0] || p[1] - q[1]).map(p => p[2]);
  const kindOf = { sign: 'Signs', time: 'Time', harm: 'What it does to life', not: 'What it must not be' };
  function drawBoard(p){
    const c = run.c, l = n('div', 'mind-qs conds'), ids = M.boards(c).slice().sort((x, y) => D.C[x].n.localeCompare(D.C[y].n));
    if (!cond){ add(p, n('h3', '', 'What could it be?')); for (const id of ids){ const x = line('mind-q' + (run.dx.includes(id) ? ' no' : ''), D.C[id].n, D.C[id].in, () => { cond = id; pickS = null; sfx('tap'); draw(); }, { cond: id }); l.append(x); } return add(p, l, n('p', 'muted', 'Choose one, and pin what you have heard to its rules. You can go back to the questions at any time.')); }
    const g = n('div', 'mind-groups'); for (const id of ids){ const x = b(D.C[id].n, () => { cond = id; pickS = null; sure = false; sfx('tap'); draw(); }, 'sm' + (run.dx.includes(id) ? ' no' : '')); x.dataset.cond = id; x.setAttribute('aria-pressed', String(cond === id)); g.append(x); } p.append(add(n('div', 'mind-stick'), g));
    const C = D.C[cond], B = M.board(run, cond), rules = n('ul', 'mind-rules'); for (const r of B.looks.rules.filter(r => !r.slot)) rules.append(n('li', r.ok ? 'ok' : '', r.t + (r.of ? ' (' + r.n + ' of ' + r.of + ')' : ''))); add(p, n('p', 'mind-in', C.in), rules);
    let k = ''; const used = new Set(Object.values(run.pins[cond] || {})); for (const { x, n: nt } of inOrder(B.slots, q => q.x.k)){
      if (x.k !== k && (k = x.k)) p.append(n('h4', '', kindOf[x.k])); const y = line('mind-slot' + (nt ? ' on' : pickS === x.id ? ' now' : ''), x.t, nt ? '\u201C' + nt.t + '\u201D' : pickS === x.id ? 'Which words show this?' : 'Tap to pin something', () => { sfx('tap'); if (nt) go(['off', cond, x.id]); pickS = pickS === x.id ? null : x.id; redraw(); }, { slot: x.id }); y.setAttribute('aria-expanded', String(pickS === x.id)); p.append(y);
      if (pickS === x.id){ const L = n('div', 'mind-qs pick'), notes = run.notes.slice().reverse().sort((a, z) => used.has(a.id) - used.has(z.id)); for (const o of notes) L.append(line('mind-q' + (used.has(o.id) ? ' heard' : ''), o.name, o.t, () => pin(x, o), { note: o.id })); if (!notes.length) L.append(n('p', 'muted', 'Your notebook is still empty. Go and ask.')); p.append(L); }
    }
    const f = n('div', 'mind-foot'), safe = c.safe && !run.byId['ask:safe']; if (sure) add(f, n('p', '', safe ? 'One thing first: you have not asked if ' + c.who.name + ' is safe.' : run.dx.length ? 'This is your last try. Are you sure?' : 'Are you sure? If it does not fit, Dr. Slowe has a look with you, and you can go back once.'), add(n('div', 'mind-pair'), b(safe ? 'I will ask' : 'Not yet', () => { sure = false; if (safe){ tab = 'ask'; group = 'Safety'; way = 'k'; } draw(); }), b('Yes, I am sure', decide, 'primary')));
    else { const y = b(C.no ? 'I think that nobody is ill here' : 'This is my diagnosis', () => { sure = true; sfx('tap'); redraw(); }, 'primary wide'); y.dataset.dx = cond; if (run.dx.includes(cond)) y.disabled = true; add(f, y, n('p', 'muted', B.looks.ok ? 'Every rule has something pinned to it.' : 'Some rules are still empty. You can decide anyway.')); } p.append(f);
  }
  function pin(s, x){
    if (run.c.level <= 2 && !D.fits(s, x)){ go(['slip']); sfx('wrong'); H.toast(s.k === 'time' ? x.days == null && x.after == null ? 'That does not say how long.' : 'That is not the length of time this rule needs.' : 'That does not show it. Try another note.'); return; } // the first patients teach the rules; later on the board says nothing
    go(['pin', cond, s.id, x.id]); sfx('stamp'); pickS = null; redraw();
  }
  function decide(){
    sure = false; if (!go(['dx', cond])) return; if (run.phase !== 'room') return steps(); sfx('huh'); const c = run.c, on = () => { tab = 'ask'; cond = pickS = null; build(show('room')); say('Dr. Slowe said you might have another question.'); }, m = sheet('second', 'A second opinion', on, null, true);
    const pic = root.ZooMonkStage && root.ZooMonkStage.face ? root.ZooMonkStage.face('slowe', 'calm', 112) : root.ZooHD.pic(Z.speciesGenes('turtle', 'dr-slowe'), 2, 112, { mood: 'calm', plain: true }); add(m, pic, n('p', 'mind-letter', c.back), b('Back to ' + c.who.name, on, 'primary wide'));
  }

  // ---------- the steps after the name: one question on a page, and the answer opens in the row that was tapped ----------
  const mixed = (l, salt) => { l = l.slice(); let h = (open ? open.n : 1) * 7 + salt.length * 13 + salt.charCodeAt(0); for (let i = l.length - 1; i > 0; i--){ h = (h * 31 + 17) % 9973; const j = h % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const named = t => t.replace(/\{n\}/g, run.c.who.name);
  // rows with an answer behind each: of = [{id, t, ok, why}], done(id) plays the move
  function choose(m, of, play, data){ for (const o of of){ const x = n('button', 'mind-way'); x.type = 'button'; x.dataset[data || 'i'] = o.id; x.append(n('span', '', o.t)); x.onclick = () => { if (!play(o.id)) return; sfx(o.ok === 1 ? 'better' : 'meh'); for (const y of m.querySelectorAll('.mind-way')){ y.disabled = true; const z = of.find(q => String(q.id) === String(y.dataset[data || 'i'])); y.classList.add(z.ok === 1 ? 'good' : z.ok ? 'fair' : y === x ? 'bad' : 'plain'); if (z.why && (y === x || z.ok === 1)) y.append(n('small', '', z.why)); } const g = b('Go on', steps, 'primary wide'); m.append(add(n('div', 'mind-foot'), g)); g.focus(); if (g.scrollIntoView) g.scrollIntoView({ block: 'nearest' }); }; m.append(x); } }
  function several(m, of, play, text){ const on = new Set(), rows = []; for (const o of of){ const x = line('mind-q one', o.t, '', () => { on.has(o.id) ? on.delete(o.id) : on.add(o.id); x.setAttribute('aria-pressed', String(on.has(o.id))); sfx('tap'); g.disabled = !on.size; }, { part: o.id }); x.setAttribute('aria-pressed', 'false'); rows.push([x, o]); m.append(x); } const g = b(text, () => { if (!play([...on])) return; let right = true; for (const [x, o] of rows){ x.disabled = true; x.classList.add(o.ok ? 'good' : on.has(o.id) ? 'bad' : 'plain'); if (o.why) x.append(n('span', '', o.why)); if (!!o.ok !== on.has(o.id)) right = false; } sfx(right ? 'better' : 'meh'); g.textContent = 'Go on'; g.onclick = steps; }, 'primary wide'); g.disabled = true; m.append(add(n('div', 'mind-foot'), g)); }
  const ROWS = () => again ? ['why', 'now', ...(run.s.plan ? ['plan'] : [])] : null;
  function steps(){
    if (run.phase === 'done') return again ? farewell() : finish(); keep(); const c = run.c, ph = run.phase; if (again) return backSteps(ph);
    const name = 'Yes: ' + D.C[c.dx].n.replace(/^No disorder: /, 'no disorder, ') + '. ', fresh = !run.w || !Object.keys(run.w).length && run.spec < 0, titles = { spec: 'To be exact', weigh: 'Why not the other one?', form: 'The whole story', risk: 'Keeping ' + c.who.name + ' safe', next: 'And now?' }, m = sheet('last', titles[ph], home, null, true);
    if (fresh && (ph === 'spec' || ph === 'weigh' && !c.spec)) sfx('better');
    if (ph === 'spec' || ph === 'next'){ add(m, small(c, 88, 'hopeful'), n('p', 'lead', (ph === 'spec' ? name : '') + c[ph].q)); return choose(m, mixed(c[ph].of.map((o, i) => Object.assign({ id: i }, o)), ph), i => go([ph, i])); }
    if (ph === 'weigh' || ph === 'form'){
      const W = ph === 'weigh', keys = W ? M.rivals(c) : M.rows(c), k = keys.find(x => !Object.prototype.hasOwnProperty.call(W ? run.w : run.f, x)), o = M.choices(run, ph, k), at = keys.indexOf(k); add(m, small(c, 72, 'curious'), n('p', 'muted', (at + 1) + ' of ' + keys.length), n('p', 'lead', W ? (at || c.spec ? '' : name) + 'What speaks against ' + D.C[k].n.replace(/^No disorder: /, '').replace(/^[A-Z][a-z]/, t => t.toLowerCase()) + '?' : M.rowOf(c, k)[0]), W ? null : n('p', 'muted', M.rowOf(c, k)[1]));
      const none = o.none ? 1 : 0, l = o.of.map(id => ({ id, t: words(id), ok: o.right.includes(id) ? 1 : 0, why: W && o.right.includes(id) ? c.why[k] : '' })); l.push({ id: 'none', t: 'I have not heard anything about that', ok: none, why: none ? W ? c.why[k] : 'So it is. ' + big(M.Q[(c.form[k].find(q => !q.includes(':') && q[0] !== '~') || 'story')].n.toLowerCase()) + ' would have told you.' : '' }); return choose(m, l, id => go([ph, k, id]), 'id');
    }
    const i = run.risk.length, s = M.RISK[i]; add(m, small(c, 72, 'relieved'), n('p', 'muted', (i + 1) + ' of ' + M.RISK.length), n('p', 'lead', named(s.q)));
    if (s.plan){ several(m, mixed(Object.keys(M.PLAN).map(id => ({ id, t: M.PLAN[id][0], ok: M.PLAN[id][1], why: M.PLAN[id][2] })), 'plan'), l => go(['risk', i, l]), 'This is our plan'); return m.append(n('p', 'muted', 'In real life, in the US: call or text 988, at any hour. In danger right now: the emergency services.')); }
    choose(m, mixed(s.of.map((o, j) => ({ id: j, t: named(o.t), ok: o.ok, why: named(o.why) })), 'risk' + i), j => go(['risk', i, j]));
  }
  const bars = (m, parts) => { for (const p of parts){ const x = n('i', 'bar'), f = n('i', ''); f.style.width = Math.round(100 * p.got / p.of) + '%'; x.append(f); m.append(add(n('div', 'mind-mark'), n('b', '', p.name), n('span', '', p.got + '/' + p.of), x, p.note && n('small', '', p.note))); } };
  async function pay(head){ const v = open, log = run.log.slice(); let paid = null; for (let i = 0; i < 20 && H.busy(); i++) await new Promise(r => setTimeout(r, 200)); if (v) paid = await H.act({ type: 'mind', do: 'end', n: v.n, log }, true); open = null; const s = head.querySelector('.mind-paid'); if (s) s.textContent = paid ? paid.grade.hearts ? '\u2764 ' + paid.grade.hearts + ' hearts' : 'Today\u2019s hearts are all earned. This one was for the patient.' : 'The result could not be saved. Please open the room again later.'; }
  const fold = (title, on) => { const x = n('details', 'mind-more'); x.open = !!on; x.append(n('summary', '', title)); return x; };
  async function finish(){
    const g = M.grade(run), c = run.c, R0 = run; ending = true; clearTimeout(timer); const m = sheet('end', g.ok ? c.who.name + ' is in good hands' : 'What it was', list), will = g.ok && M.Back && M.Back.has(c);
    const head = add(n('div', 'mid'), small(c, 112, g.ok ? 'relieved' : c.face), n('div', 'mind-stars', '\u2605'.repeat(g.stars) + '\u2606'.repeat(3 - g.stars)), n('p', 'lead', D.C[c.dx].n), n('p', 'muted', g.score + ' of 100'), n('p', 'mind-paid')); m.append(head); const doors = n('div', 'mind-doors'); m.append(doors);
    if (g.ok && !will) m.append(add(n('div', 'mind-letter'), n('b', '', 'Some weeks later, a card:'), n('p', '', c.later)));
    const hw = fold('How the visit went', true); bars(hw, g.parts); if (g.late) hw.append(n('p', 'muted', 'The waiting room had to wait a little: ' + g.late + ' points.')); m.append(hw);
    const ev = fold('The rules, and which words met them'), mine = g.board.slots; for (const { x, notes } of M.evidence(c, c.dx)){ const got = mine.find(q => q.x.id === x.id), li = n('div', 'mind-ev ' + (got.ok ? 'ok' : got.n ? 'bad' : '')), best = got.ok ? got.n : notes[0]; add(li, n('b', '', (got.ok ? '\u2713 ' : got.n ? '\u2717 ' : '\u00B7 ') + x.t), n('span', '', best ? '\u201C' + best.t + '\u201D' : 'Not there in this patient, and not needed.')); if (!got.ok && best && !R0.byId[best.id]) li.append(n('small', '', 'You did not hear this one. It was under \u201C' + best.name + '\u201D.')); ev.append(li); } m.append(ev);
    if (M.rows(c).length){ const st = fold('The whole story'), all = M.allNotes(c); for (const k of M.rows(c)){ const l = c.form[k].filter(q => q[0] !== '~').map(q => all.byId[q.includes(':') ? q : 'ask:' + q]).filter(Boolean).slice(0, 3); st.append(add(n('div', 'mind-ev'), n('b', '', M.rowOf(c, k)[0]), ...l.map(x => n('span', '', '\u201C' + x.t + '\u201D')))); } m.append(st); }
    if (g.wrongSee.length){ const x = fold('The mental state, as it was'); for (const k of g.wrongSee) x.append(add(n('div', 'mind-ev'), n('b', '', M.MSE[k][0]), n('span', '', c.mse[k].map(o => M.MSE[k][1][o]).join(', or: ') + (R0.see[k] ? ' (you wrote: ' + M.MSE[k][1][R0.see[k]] + ')' : ' (left empty)')))); m.append(x); }
    const no = fold('Why not something else?'); for (const x of c.dxs) no.append(add(n('div', 'mind-ev'), n('b', '', D.C[x].n), n('span', '', c.why[x]))); m.append(no);
    add(m, n('h3', '', 'To take along'), n('p', '', c.learn), n('p', 'mind-point', c.point), n('h3', '', 'First steps in care'), n('p', '', D.C[c.dx].care), sources([...new Set([...c.src, ...D.C[c.dx].src])]), add(n('div', 'chips'), b('Who is next?', list), b('This one in the shelf', () => entry(c.dx)), b(c.made ? 'Somebody else with the same' : 'Once more', () => { if (!c.made) return begin(c); const x = M.makeAs(c.dx, Math.floor(Math.random() * 9e6), c.level); let id = null; for (let i = 0; i < 400 && !id; i++){ const t = 'g' + c.level + 'n' + Math.floor(Math.random() * 9e6); if (M.condOf(t) === c.dx) id = t; } begin(id ? caseOf(id) : x); })), n('p', 'mind-fine', NOTE));
    sfx(g.stars === 3 ? 'cheer' : g.ok ? 'love' : 'meh'); await pay(head); if (page !== 'end') return; if (will && d().folk[c.id]) doors.append(b('Some weeks pass. See ' + c.who.name + ' again', () => U.again(c.id), 'primary wide')); else doors.append(b('Who is next?', list, 'primary wide'));
  }

  // ---------- some weeks later ----------
  U.again = async function (id){ const r = await H.act({ type: 'mind', do: 'start', c: id, back: true }, true); if (!r) return list(); open = r.visit; again = true; run = M.again(open, []); if (!run) return list(); ending = false; sent = 0; sfx('open'); later(); };
  // the patient's own number at each visit, as whole dots on a line
  function chart(h, w){ const x = n('div', 'mind-chart'), names = ['The first visit', w]; x.setAttribute('role', 'img'); x.setAttribute('aria-label', 'How heavy it is, by the patient\u2019s own number: ' + h.map((v, i) => names[i] + ' ' + v + ' of 10').join(', ')); h.forEach((v, i) => { const r = n('div', ''), l = n('span', 'dots'); for (let j = 0; j < 10; j++) l.append(n('i', j < v ? 'on' : '')); add(r, n('small', '', names[i]), l, n('b', '', String(v))); x.append(r); }); return x; }
  function later(first){
    const c = run.c, s = run.s, e = show('back'), left = n('div', 'mind-left'), right = n('div', 'mind-right'); face = s.how === 'better' ? 'hopeful' : s.how === 'worse' ? c.face : 'tired'; R = { bubble: n('div', 'mind-says'), seen: n('p', 'mind-seen'), body: n('div', 'mind-body'), reply: n('div', 'mind-say') }; R.bubble.setAttribute('role', 'status');
    add(left, stage(c, c.who.name + ' is back'), R.bubble, R.seen); right.append(R.body); add(e, top(c.who.name + ', ' + s.w.charAt(0).toLowerCase() + s.w.slice(1), home), add(n('div', 'mind-room'), left, right)); drawLater(); wake(); say(first || M.Back.fill(c, s.say, true), s.note || '');
  }
  function drawLater(){
    const p = R.body, c = run.c, s = run.s, y = p.scrollTop; p.replaceChildren(); add(p, n('h4', '', 'How heavy is it? ' + c.who.name + '\u2019s own number, from 0 to 10'), chart(s.h, s.w)); const l = n('div', 'mind-qs');
    for (const [q, t] of Object.entries(M.Back.TOPIC)) l.append(line('mind-q' + (run.asked[q] ? ' heard' : ''), t[0], run.asked[q] ? shown(M.Back.answer(run, q)) : t[1], () => { const old = run.asked[q]; if (!old && !go(['ask', q])) return; const a = M.Back.answer(run, q), other = /^[^\u201C]{2,40} says: /.test(a); sfx('tap'); say(a, '', other ? 'x' : null); if (!old) drawLater(); }, { topic: q }));
    p.append(l); if (run.n >= 2) p.append(add(n('div', 'mind-foot'), n('p', '', 'How is it, since the last time?'), add(n('div', 'mind-pair'), ...Object.entries(M.Back.HOW).map(([k, t]) => { const x = b(t, () => { if (!go(['how', k])) return; sfx(run.last.ok ? 'better' : 'meh'); steps(); }, 'primary'); x.dataset.how = k; return x; })))); else p.append(n('p', 'muted', 'Ask a few things. Then say how it is going.')); p.scrollTop = y;
  }
  const shown = t => /\u201C/.test(t.slice(0, 60)) ? t : '\u201C' + t + '\u201D';
  function backSteps(ph){
    const c = run.c, s = run.s, m = sheet('last', { why: 'How do you read it?', now: 'And from here?', plan: 'A card for the kitchen door' }[ph], home, null, true), F = t => M.Back.fill(c, t); add(m, small(c, 88, s.how === 'better' ? 'hopeful' : c.face), n('p', 'muted', ROWS().indexOf(ph) + 1 + ' of ' + ROWS().length));
    if (ph === 'plan'){ const l = s.plan[0].concat(s.plan[1]).map((t, i) => ({ id: i, t: M.Back.fill(c, t, true), ok: i < s.plan[0].length ? 1 : 0, why: i < s.plan[0].length ? '' : M.Back.notOn(c, i - s.plan[0].length) })); add(m, n('p', 'lead', 'What should ' + c.who.name + ' write on it? Three of these help.')); return several(m, mixed(l, 'card'), x => go(['plan', x]), 'Write the card'); }
    if (ph === 'why') m.append(n('p', 'lead', (run.how === s.how ? 'Yes: ' : 'Look again. It is: ') + M.Back.HOW[s.how].toLowerCase() + '. What is the best reading?')); else m.append(n('p', 'lead', 'What do you do now?'));
    choose(m, mixed(s[ph].map((o, i) => ({ id: i, t: F(o[0]), ok: o[1], why: F(o[2]) })), ph), i => go([ph, i]));
  }
  async function farewell(){
    const g = M.Back.grade(run), c = run.c, last = run.back >= 3; ending = true; clearTimeout(timer); const m = sheet('end', last ? 'Goodbye, ' + c.who.name : 'Until the next time', list);
    const head = add(n('div', 'mid'), small(c, 112, last ? 'happy' : 'hopeful'), n('div', 'mind-stars', '\u2605'.repeat(g.stars) + '\u2606'.repeat(3 - g.stars)), n('p', 'muted', g.score + ' of 100'), n('p', 'mind-paid')), doors = n('div', 'mind-doors'); add(m, head, doors); if (last) m.append(add(n('div', 'mind-letter'), n('b', '', 'And then, one morning, a card:'), n('p', '', c.later)));
    const hw = fold('How the visit went', true); bars(hw, g.parts); m.append(hw); const C = D.C[c.dx]; add(m, n('h3', '', 'What it was'), n('p', '', C.n + '. ' + C.care), sources(C.src), n('p', 'mind-fine', NOTE)); sfx(g.stars === 3 ? 'cheer' : 'love'); await pay(head); if (page !== 'end') return;
    if (!last && d().folk[c.id]) doors.append(b('More weeks pass. See ' + c.who.name + ' again', () => U.again(c.id), 'primary wide')); else doors.append(b('Who is next?', list, 'primary wide'));
  }
  function sources(l){ const x = fold('Where this comes from'); x.classList.add('src'); for (const k of l){ const [t, by, u] = D.SRC[k], a = n('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; x.append(add(n('p', ''), a, n('span', '', ' ' + by))); } x.append(n('p', 'muted', 'After the DSM-5-TR, told in the zoo\u2019s own words. The manual itself is the last word.')); return x; }

  // ---------- the shelf ----------
  function shelf(){ const m = sheet('shelf', 'The shelf', list); m.append(n('p', 'lead', 'Every condition you can meet here, in plain words.')); for (const f of D.FAMS){ const l = n('div', 'mind-list'); for (const c of Object.values(D.C).filter(c => c.fam === f)) l.append(line('mind-q', c.n, c.in, () => { sfx('paper'); entry(c.id); }, { entry: c.id })); add(m, n('h3', '', f), l); } m.append(n('p', 'mind-fine', NOTE)); }
  function entry(id){ const c = D.C[id], m = sheet('entry', c.n, shelf); m.append(n('p', 'lead', c.in)); add(m, n('h3', '', 'What it takes')); const u = n('ul', 'mind-rules'); for (const r of c.rules) u.append(n('li', 'ok', r.t)); m.append(u); let k = ''; for (const x of inOrder(c.slots, q => q.k)){ if (x.k !== k && (k = x.k)) m.append(n('h4', '', kindOf[k])); m.append(n('p', 'mind-line', x.t)); } add(m, n('h3', '', 'Easily mixed up with')); for (const [o, t] of c.like) m.append(line('mind-q', D.C[o].n, 'There: ' + t + '.', () => entry(o))); add(m, n('h3', '', 'First steps in care'), n('p', '', c.care), n('h3', '', 'What the text revision says'), n('p', '', c.tr), sources(c.src), n('p', 'mind-fine', NOTE)); }

  // ---------- the night desk: ten short letters, two or three names each ----------
  function night(){
    const N = root.ZooMindNight; if (!N) return; const l = N.deal(Math.floor(Math.random() * 1e9), 10); let i = 0, right = 0; const next = () => {
      const m = sheet('night', 'The night desk', list, n('span', 'mind-clock', (i + 1) + ' of ' + l.length), true), q = l[i]; add(m, n('p', 'mind-letter', q.t), n('p', 'muted', 'What fits best?'));
      for (const id of q.of){ const x = line('mind-way', D.C[id].n, '', () => { const ok = id === q.dx; if (ok) right++; sfx(ok ? 'better' : 'meh'); for (const y of m.querySelectorAll('.mind-way')){ y.disabled = true; y.classList.add(y.dataset.id === q.dx ? 'good' : y === x ? 'bad' : 'plain'); } const g = b(i + 1 < l.length ? 'Next letter' : 'Morning', () => { i++; if (i < l.length) next(); else morning(); }, 'primary wide'); add(m, n('p', 'mind-point', q.why), g); g.focus(); }, { id }); m.append(x); }
    }, morning = async () => { const m = sheet('night', 'Good morning', list, null, true); add(m, n('div', 'mind-stars', right + ' of ' + l.length), n('p', 'lead', right === l.length ? 'Every single one. The town slept well.' : right > 6 ? 'A good night\u2019s work.' : 'It was dark. They all look alike in the dark.'), n('p', 'muted', 'Your best night: ' + Math.max(d().night, right) + ' of 10.'), add(n('div', 'chips'), b('Another night', night, 'primary'), b('Back', list))); if (right > d().night) await H.act({ type: 'mind', do: 'night', run: right }, true); }; next();
  }

  // ---------- for the tests, the check in Chrome and the film ----------
  U.aid = deep => !run ? null : again ? M.Back.best(run) : M.best(run, deep);
  U.run = () => run; U.page = () => page; U.go = m => { const r = go(m); if (r && page === 'room' && run.phase === 'room') draw(); return r; }; U.after = () => steps(); U.tab = t => { tab = t; pickS = null; sure = false; draw(); }; U.group = g => { group = g; draw(); }; U.cond = c => { cond = c; pickS = null; sure = false; draw(); };
  U.open = function (){ if (H.away && H.away()) return H.toast('You are only visiting. Nothing here can be changed.'); if (!S() || !S().mind) return; H.close(); list(); };
  U.active = () => !!(el && !el.hidden); U.entry = entry; U.shelf = shelf; U.night = night; U.close = hide;
  U.attach = function (hooks){ H = hooks; addEventListener('keydown', e => { if (e.key === 'Escape' && U.active()){ e.preventDefault(); e.stopImmediatePropagation(); back(); } }, true); if (H.PANELS) H.PANELS.mind = () => U.open(); };
  // a way in from the menu, beside the door in Dr. Hanan's office
  U.menu = function (p){ if (S().first && S().first.on) return; const c = n('div', 'chips'); c.append(b('\u{1FA91} The listening room', () => { sfx('open'); U.open(); })); const a = p.querySelector('.chips'); if (a) a.after(c); else p.append(c); };
  root.ZooMindUI = U;
})(typeof self !== 'undefined' ? self : this);
