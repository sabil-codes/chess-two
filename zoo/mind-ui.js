// The listening room on the screen: the waiting list, the room itself (ask, look, tests, board), the talk afterwards, the shelf of
// conditions and the night desk. The rules are in zoo/mind.js; the page plays a visit by itself and the server grades it at the end.
//   ZooMindUI.attach({state, act, busy, away, toast, close, placeTune, sheet, PANELS})  once, from zoo/game.js
//   ZooMindUI.open()   the waiting list          ZooMindUI.visit(caseId, petId?)   straight to a patient
//   ZooMindUI.run()    the visit on the screen, for the tests          ZooMindUI.aid()   the next good move, for the tests and the check in Chrome
// What the patient says here is part of a case. It never goes near the animals' own Talk (zoo/talk*.js), which keeps its own replies.
(function (root){
  'use strict';
  const U = {}, M = root.ZooMind, D = M.D, Z = root.ZooSim; let H = null, el = null, run = null, tab = 'ask', group = 'The story', pickQ = null, pickS = null, cond = null, tick = new Set(), open = null, raf = 0, face = 'calm', still = 0, sent = 0, timer = 0, ending = false, sure = null, page = '';
  const S = () => H.state(), d = () => S().mind, calm = () => !!(root.ZooSettings && root.ZooSettings.calm()), sfx = k => root.ZooMusic && root.ZooMusic.sfx(k);
  const n = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }, add = (p, ...l) => { p.append(...l.filter(Boolean)); return p; };
  const b = (text, f, cls = '') => { const x = n('button', 'btn ' + cls, text); x.type = 'button'; x.onclick = f; return x; };
  const NOTE = 'For learning and play. It is not a way to diagnose real people, yourself included.';

  // ---------- faces ----------
  // a mood of the emotions job, or the nearest one that every version of the animals can draw
  const NEAR = { low: 'sad', anxious: 'worried', panic: 'scared', guilty: 'sad', embarrassed: 'shy', restless: 'worried', confused: 'worried', suspicious: 'worried', tired: 'sleepy', proud: 'happy', annoyed: 'worried', lonely: 'sad', curious: 'happy', joyful: 'excited', relieved: 'calm', hopeful: 'happy', touched: 'love', numb: 'calm', crying: 'sad' };
  const moodOf = m => { const L = root.ZooHDParts && root.ZooHDParts.MOODS; return L && L[m] ? m : NEAR[m] || m; };
  const genesOf = c => Z.speciesGenes(c.who.sp, 'mind:' + c.id), actor = () => open && open.pet ? S().animals.find(a => a.id === open.pet) : null;
  const who = c => { const a = actor(); return a ? { genes: a.genes, stage: a.stage } : { genes: genesOf(c), stage: 2 }; };
  const small = (c, size = 52, mood = c.face) => { const x = root.ZooHD.pic(genesOf(c), 2, size, { mood: moodOf(mood), plain: true }); x.setAttribute('aria-hidden', 'true'); return x; };
  const kind = c => { const s = Z.BY_SP[c.who.sp]; return s ? s.names[2].toLowerCase() : 'visitor'; };

  // ---------- the room, painted in whole dots ----------
  // it answers trust: the curtains open and the light gets warm
  function paint(t){
    if (!run || !el) return; const cv = el.querySelector('.mind-cv'); if (!cv || !cv.clientWidth) return; const u = 2, W = Math.ceil(cv.clientWidth / u), Hh = Math.ceil(cv.clientHeight / u); if (cv.width !== W || cv.height !== Hh){ cv.width = W; cv.height = Hh; } const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    const q = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }, warm = run.trust / 10, mix = (p, r) => { const f = i => Math.round(parseInt(p.slice(i, i + 2), 16) * (1 - warm) + parseInt(r.slice(i, i + 2), 16) * warm); return `rgb(${f(1)},${f(3)},${f(5)})`; }, fl = Hh - 20, mid = Math.round(W / 2);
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
    // a cup of tea on a small table: it steams while the clock is kind
    const tx = Math.min(W - 22, cx + 54); q('#7a5140', tx, fl - 8, 20, 3); q('#7a5140', tx + 8, fl - 5, 3, 13); q('#fffaf0', tx + 5, fl - 14, 9, 6); q('#e9dcc4', tx + 14, fl - 13, 2, 3); if (!calm()) for (let i = 0; i < 3; i++) if (Math.sin(t * 2 + i) > 0) q('rgba(255,255,255,.7)', tx + 6 + i * 3, fl - 18 - i % 2 * 2, 1, 3);
  }
  function loop(ms){ raf = 0; if (!el || el.hidden || !run || document.hidden) return; if (ms - still > (calm() ? 400 : 60)){ still = ms; paint(ms / 1000); } raf = requestAnimationFrame(loop); }
  const wake = () => { if (!raf && el && !el.hidden && run) raf = requestAnimationFrame(loop); };

  // ---------- the frame around everything ----------
  function make(){ if (el || !H) return; el = n('div', ''); el.id = 'mind'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'The listening room'); document.body.append(el); document.addEventListener('visibilitychange', wake); }
  function show(cls){ make(); el.hidden = false; el.className = cls; el.replaceChildren(); el.scrollTop = 0; page = cls; document.body.classList.add('minding'); return el; }
  function hide(){ if (root.ZooChat && root.ZooChat.hush) root.ZooChat.hush(); keep(true); if (el){ el.hidden = true; el.replaceChildren(); } run = null; page = ''; document.body.classList.remove('minding'); cancelAnimationFrame(raf); raf = 0; if (H.placeTune) H.placeTune(); }
  const back = () => { if (sure) return shut(); if (page === 'room'){ keep(true); run = null; return list(); } if (page === 'list') return leave(); list(); };
  const leave = () => { hide(); const o = root.ZooDocUI; if (o && o.active && o.active()) o.open(); }; // Dr. Hanan's office stays open underneath
  function top(title, f, more){ const h = n('header', 'mind-top'), x = b('\u2190', f || back, 'round2'); x.setAttribute('aria-label', 'Back'); add(h, x, n('h2', '', title), more); return h; }

  // ---------- who is waiting ----------
  function list(){
    run = null; open = null; const e = show('list'), top5 = M.levelOf(d()), D0 = d(), due = M.CASES.filter(c => D0.cards[c.id] && D0.cards[c.id].due <= Date.now() && c.level <= top5), won = M.CASES.filter(c => (D0.cards[c.id] || {}).ok).length;
    e.append(top('The listening room')); const m = n('div', 'mind-page'); e.append(m); add(m, n('p', 'lead', 'Dr. Hanan, somebody would like to talk to you. ' + (won ? won + ' of ' + M.CASES.length + ' patients helped so far.' : 'Take your time. How you ask matters as much as what you ask.')));
    const chips = n('div', 'chips'); add(chips, b('\u{1F4DA} The shelf', shelf, 'sm'), b('\u{1F319} The night desk', night, 'sm'), b('? How it works', how, 'sm')); m.append(chips);
    if (D0.open && M.BY[D0.open.c]){ const c = M.BY[D0.open.c], r = row(c, 'Your visit is still open. Go on where you stopped.', () => resume()); r.classList.add('on'); add(m, n('h3', '', 'Still in the chair'), r); }
    if (due.length){ add(m, n('h3', '', 'Would be good to see again')); const l = n('div', 'mind-list'); due.slice(0, 3).forEach(c => l.append(row(c, 'Do you still know what it was?', () => begin(c)))); m.append(l); }
    const LV = ['', 'By the book', 'A little closer', 'Look-alikes', 'Misleading', 'The hard ones'];
    for (let v = 1; v <= 5; v++){ const l = M.CASES.filter(c => c.level === v), can = v <= top5; add(m, n('h3', '', v + '. ' + LV[v])); if (!can){ add(m, n('p', 'muted', 'Opens when you have helped ' + M.OPEN_AT + ' patients of level ' + (v - 1) + '.')); break; } const L = n('div', 'mind-list'); for (const c of l) L.append(row(c, null, () => begin(c))); m.append(L); }
    if (top5 < 5) m.append(b('Open all levels now', async () => { await H.act({ type: 'mind', do: 'all', on: true }, true); list(); }, 'sm')); add(m, n('p', 'mind-fine', NOTE));
    if (root.ZooMusic && root.ZooMusic.play) root.ZooMusic.play('house');
  }
  function row(c, line, f){ const q = d().cards[c.id], r = n('button', 'mind-row'), t = n('span', 't'); r.type = 'button'; r.dataset.c = c.id; add(t, n('b', '', c.who.name + ', ' + kind(c)), n('span', '', line || c.door)); add(r, small(c), t, n('span', 'stars', q ? q.st ? '\u2605'.repeat(q.st) + '\u2606'.repeat(3 - q.st) : 'again' : '')); r.onclick = () => { sfx('open'); f(); }; return r; }
  function how(){ const e = show('how'); add(e, top('How it works', list)); const m = n('div', 'mind-page'); e.append(m); for (const [t, x] of [['Ask, and choose how', 'Every question can be asked in an open, a kind or a straight way. Open ones invite a story, kind ones make a hard thing easy to say, straight ones get a number. Every patient warms to something else.'], ['Trust opens doors', 'If somebody dodges, they do not trust you enough yet. When a feeling shows, name it or let the silence be. Then ask again.'], ['Look, too', 'Under Look you write down the mental state: how they sit, speak, feel and think.'], ['The body first', 'A thyroid, an infection, a medicine or a cup of coffee can look like an illness of the mind. Ask, examine, order tests.'], ['The board', 'Choose a condition and pin what they said to each rule. When the rules hold, and nothing else explains it better, you have your diagnosis.']]) add(m, n('h3', '', t), n('p', '', x)); add(m, b('Into the waiting room', list, 'primary'), n('p', 'mind-fine', NOTE)); }

  // ---------- a visit begins ----------
  function begin(c){
    const e = show('door'); add(e, top('A letter for you', list)); const m = n('div', 'mind-page mid'); e.append(m); add(m, small(c, 112), n('h3', '', c.who.name + ', ' + c.who.age), n('p', 'muted', 'A ' + kind(c) + ' who ' + (/^(is|has|runs|was|had|ran)\b/.test(c.who.is) ? c.who.is : /^an? /.test(c.who.is) ? 'is ' + c.who.is : c.who.is) + '.'), n('p', 'mind-letter', c.door));
    let pet = null; const cast = S().animals.filter(a => a.alive !== false && a.name && a.stage > 0); add(m, b('Come in, please', async ev => { ev.target.disabled = true; await U.visit(c.id, pet); }, 'primary'));
    if (cast.length){ const box = n('div', 'mind-cast'), p = n('p', 'muted', 'Or let one of your animals play the part. They love acting, and they are perfectly well.'); add(m, p, box); for (const a of cast.slice(0, 8)){ const x = n('button', 'mind-act'); x.type = 'button'; x.setAttribute('aria-pressed', 'false'); add(x, root.ZooHD.pic(a.genes, a.stage, 44, { plain: true }), n('span', '', a.name)); x.onclick = () => { pet = pet === a.id ? null : a.id; for (const y of box.children) y.setAttribute('aria-pressed', 'false'); if (pet) x.setAttribute('aria-pressed', 'true'); sfx('tap'); }; box.append(x); } }
  }
  U.visit = async function (id, pet){ const r = await H.act({ type: 'mind', do: 'start', c: id, pet: pet == null ? undefined : pet }, true); if (!r) return list(); open = r.visit; run = M.start(id); enter(run.c.open[r.visit.n % run.c.open.length]); };
  function resume(){ open = d().open; run = M.replay(open.c, open.log) || M.start(open.c); if (run.phase !== 'room') return after(); enter('You are back. Good. Where were we?'); }
  function enter(first){ tab = 'ask'; group = 'The story'; pickQ = pickS = null; cond = null; tick = new Set(); ending = false; face = run.c.face; const e = show('room'); build(e); say(first, run.c.look); }
  // the notes go to the server now and then, so a visit survives a closed page
  function keep(now){ if (!run || !open || run.phase === 'done' || ending || run.log.length === sent) return; clearTimeout(timer); const f = () => { if (!run || !open || ending) return; if (H.busy()){ timer = setTimeout(f, 500); return; } sent = run.log.length; H.act({ type: 'mind', do: 'keep', n: open.n, log: run.log.slice() }, true); }; if (now) f(); else timer = setTimeout(f, 2500); }
  function go(m){ const at = run.trust; if (!M.move(run, m)) return false; keep(); if (run.trust > at + 0.4 && m[0] !== 'pin') sfx('better'); return true; }

  // ---------- the room ----------
  let R = {};
  function build(e){
    const c = run.c, a = actor(), left = n('div', 'mind-left'), right = n('div', 'mind-right'), cv = n('canvas', 'mind-cv'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', c.who.name + ' in the armchair');
    R = { clock: n('span', 'mind-clock'), trust: n('div', 'mind-trust'), bubble: n('div', 'mind-says'), seen: n('p', 'mind-seen'), tabs: n('nav', 'mind-tabs'), body: n('div', 'mind-body') }; R.bubble.setAttribute('role', 'status');
    add(left, cv, a && n('span', 'mind-badge', a.name + ' as ' + c.who.name), R.trust, R.bubble, R.seen); add(right, R.tabs, R.body); add(e, top(c.who.name, back, R.clock), add(n('div', 'mind-room'), left, right));
    for (const [id, icon, name] of [['ask', '\u{1F4AC}', 'Ask'], ['look', '\u{1F441}', 'Look'], ['test', '\u{1F9EA}', 'Tests'], ['board', '\u{1F4CC}', 'Board']]){ const x = n('button', ''); x.type = 'button'; x.dataset.tab = id; add(x, n('i', '', icon), n('span', '', name)); x.onclick = () => { tab = id; pickQ = pickS = null; sfx('tap'); draw(); }; R.tabs.append(x); }
    draw(); wake();
  }
  function say(text, seen, by){ const v = actor(), w = by ? null : v || { genes: genesOf(run.c), stage: 2 }; R.bubble.classList.toggle('other', !!by); if (root.ZooChat && root.ZooChat.say) root.ZooChat.say(R.bubble, text, by ? 'tell' : w); else R.bubble.textContent = text; R.seen.textContent = seen || ''; R.seen.hidden = !seen; }
  function draw(){
    if (page !== 'room') return; const over = run.t - M.CLOCK[run.c.level]; R.clock.textContent = '\u23F1 ' + run.t + ' min'; R.clock.classList.toggle('late', over > 0); R.clock.title = 'The next patient is due after ' + M.CLOCK[run.c.level] + ' minutes. Being late costs only a little.';
    R.trust.replaceChildren(n('span', '', 'Trust')); const bar = n('i', 'bar'), f = n('i', ''); f.style.width = run.trust * 10 + '%'; bar.append(f); R.trust.append(bar); R.trust.setAttribute('aria-label', 'Trust: ' + Math.round(run.trust) + ' of 10');
    for (const x of R.tabs.children) x.setAttribute('aria-current', x.dataset.tab === tab ? 'page' : 'false'); R.body.replaceChildren(); R.body.scrollTop = 0; ({ ask: drawAsk, look: drawLook, test: drawTest, board: drawBoard })[tab](R.body);
  }

  // asking
  function drawAsk(p){
    const act = n('div', 'mind-say'); for (const k of ['feel', 'wait', 'sum']){ const x = b(M.SAY[k][0], () => { if (!go(['say', k])) return; const L = run.last; face = L.up > 0 ? 'touched' : run.c.face; if (L.up > 0) sfx('love'); else sfx('meh'); say(L.text); draw(); }, 'sm' + (run.open && k !== 'sum' ? ' glow' : '')); if (k === 'sum' && run.heard < 5 * (run.sums + 1)) x.disabled = true; act.append(x); } p.append(act);
    if (pickQ){ const q = M.Q[pickQ]; add(p, add(n('div', 'mind-pick'), n('h3', '', q.n), ...['o', 'k', 's'].map(w => { const x = n('button', 'mind-way way-' + w); x.type = 'button'; x.dataset.way = w; add(x, n('b', '', M.WAY[w]), n('span', '', '\u201C' + q[w] + '\u201D')); x.onclick = () => ask(pickQ, w); return x; }), b('Something else', () => { pickQ = null; draw(); }, 'sm'))); return; }
    let here = null; const g = n('div', 'mind-groups'); for (const k of M.GROUPS){ const l = Object.values(M.Q).filter(q => q.g === k), left = l.filter(q => !run.byId['ask:' + q.id]).length, x = b(k, () => { group = k; sfx('tap'); draw(); }, 'sm'); x.setAttribute('aria-pressed', String(group === k)); if (!left) x.classList.add('done'); if (group === k) here = x; g.append(x); } p.append(g); if (here && here.offsetLeft > 60) g.scrollLeft = here.offsetLeft - 60;
    const L = n('div', 'mind-qs'); for (const q of Object.values(M.Q).filter(q => q.g === group)){ const heard = run.byId['ask:' + q.id], x = n('button', 'mind-q'); x.type = 'button'; x.dataset.q = q.id; add(x, n('b', '', q.n), n('span', '', heard ? '\u201C' + heard.t + '\u201D' : run.tries[q.id] ? 'Dodged. With more trust, ask again.' : '')); if (heard) x.classList.add('heard'); else if (run.tries[q.id]) x.classList.add('dodged'); x.onclick = () => { sfx('tap'); if (heard) return say(heard.t); pickQ = q.id; draw(); }; L.append(x); } p.append(L);
  }
  function ask(q, w){
    if (!go(['ask', q, w])) return; const L = run.last; pickQ = null; face = L.told ? moodSay(L) : L.face; const by = L.by; say(by ? by + ': ' + strip(L.text) : L.text, L.see || (L.told ? '' : run.c.who.name + ' looks away.'), by || q === 'body' || q === 'mini' ? 'x' : null); if (!L.told) sfx('meh'); else if (L.up > 0) sfx('tap'); draw();
  }
  const moodSay = L => L.q === 'joy' && !(run.c.ask.joy) ? 'curious' : L.face || run.c.face, strip = t => t.replace(/^[^:]{2,30} says?: /, '');

  // looking
  function drawLook(p){
    const s = n('ul', 'mind-saw'); for (const t of run.seen) s.append(n('li', '', t)); add(p, n('h3', '', 'What you have seen'), s, n('h3', '', 'The mental state, in your words'));
    for (const [k, [name, o]] of Object.entries(M.MSE)){ const g = n('div', 'mind-part'), l = n('div', 'chips'); g.append(n('b', '', name), l); for (const [id, t] of Object.entries(o)){ const x = b(t, () => { if (go(['see', k, id])){ sfx('scribble'); const y = R.body.scrollTop; draw(); R.body.scrollTop = y; } }, 'sm'); x.dataset.see = k + ':' + id; x.setAttribute('aria-pressed', String(run.see[k] === id)); l.append(x); } p.append(g); }
  }

  // tests
  function drawTest(p){
    const T = M.tests(), done = run.notes.filter(x => x.id.startsWith('test:')); add(p, n('p', 'muted', 'Order what could change your mind. To examine the body, go to Ask and then to \u201CAsk or look\u201D.'));
    const l = n('div', 'chips'); for (const k of Object.keys(T)){ if (run.byId['test:' + k]) continue; const x = b(T[k][1], () => { tick.has(k) ? tick.delete(k) : tick.add(k); sfx('tap'); draw(); }, 'sm'); x.dataset.test = k; x.setAttribute('aria-pressed', String(tick.has(k))); l.append(x); } p.append(l);
    const o = b(tick.size ? 'Order ' + tick.size + (tick.size === 1 ? ' test' : ' tests') : 'Order', () => { if (go(['test', [...tick]])){ tick.clear(); sfx('stamp'); draw(); } }, 'primary'); o.disabled = !tick.size; p.append(o);
    for (const x of done.slice().reverse()){ const s = M.slip(run, x.id.slice(5)), c = n('div', 'mind-slip'); c.append(n('b', '', s.name)); if (s.text) c.append(n('p', '', s.text)); if (s.rows.length){ const t = n('table', ''); for (const r of s.rows){ const tr = n('tr', r.f ? 'off' : ''); add(tr, n('td', '', r.n), n('td', '', r.v.toFixed(r.d || 0) + ' ' + r.u), n('td', '', r.f === 'H' ? 'high' : r.f === 'L' ? 'low' : 'normal')); t.append(tr); } c.append(t); } p.append(c); }
  }

  // the board
  const KO = ['sign', 'time', 'harm', 'not'], inOrder = (l, f) => l.map((x, i) => [KO.indexOf(f(x)), i, x]).sort((p, q) => p[0] - q[0] || p[1] - q[1]).map(p => p[2]);
  const kindOf = { sign: 'Signs', time: 'Time', harm: 'What it does to life', not: 'What it must not be' };
  function drawBoard(p){
    const c = run.c, l = n('div', 'chips'), ids = M.boards(c).slice().sort((x, y) => D.C[x].n.localeCompare(D.C[y].n)); add(p, n('h3', '', 'What could it be?')); for (const id of ids){ const x = b(D.C[id].n, () => { cond = id; pickS = null; sfx('tap'); draw(); }, 'sm'); x.dataset.cond = id; x.setAttribute('aria-pressed', String(cond === id)); if (run.dx.includes(id)) x.classList.add('no'); l.append(x); } p.append(l);
    if (!cond) return add(p, n('p', 'muted', 'Choose one, and pin what you have heard to its rules. You can go back to the questions at any time.')); const C = D.C[cond], B = M.board(run, cond);
    if (pickS){ const s = C.by[pickS]; add(p, n('h3', '', 'What shows this?'), n('p', 'mind-rule', s.t)); const L = n('div', 'mind-qs'); for (const x of run.notes.slice().reverse()){ const y = n('button', 'mind-q'); y.type = 'button'; y.dataset.note = x.id; add(y, n('b', '', x.name), n('span', '', x.t)); y.onclick = () => pin(s, x); L.append(y); } if (!run.notes.length) L.append(n('p', 'muted', 'Your notebook is still empty. Go and ask.')); add(p, L, b('Not yet', () => { pickS = null; draw(); }, 'sm')); return; }
    const box = n('div', 'mind-board'); add(box, n('p', '', C.in)); const rules = n('ul', 'mind-rules'); for (const r of B.looks.rules.filter(r => !r.slot)){ const x = n('li', r.ok ? 'ok' : '', r.t + (r.of ? ' (' + r.n + ' of ' + r.of + ')' : '')); rules.append(x); } box.append(rules);
    let k = ''; for (const { x, n: nt } of inOrder(B.slots, q => q.x.k)){ if (x.k !== k && (k = x.k)) box.append(n('h4', '', kindOf[x.k])); const y = n('button', 'mind-slot' + (nt ? ' on' : '')); y.type = 'button'; y.dataset.slot = x.id; add(y, n('b', '', x.t), n('span', '', nt ? '\u201C' + nt.t + '\u201D' : 'Nothing pinned')); y.onclick = () => { sfx('tap'); if (nt){ go(['off', cond, x.id]); return redraw(); } pickS = x.id; draw(); }; box.append(y); }
    p.append(box); const all = B.looks.ok, y = b(C.no ? 'I think that nobody is ill here' : 'This is my diagnosis', () => confirm(), 'primary wide'); y.dataset.dx = cond; if (run.dx.includes(cond)) y.disabled = true; add(p, y, n('p', 'muted', all ? 'Every rule has something pinned to it.' : 'Some rules are still empty. You can decide anyway.'));
  }
  const redraw = () => { const y = R.body.scrollTop; draw(); R.body.scrollTop = y; };
  function pin(s, x){
    if (run.c.level <= 2 && !D.fits(s, x)){ go(['slip']); sfx('wrong'); H.toast(s.k === 'time' ? x.days == null && x.after == null ? 'That does not say how long.' : 'That is not the length of time this rule needs.' : 'That does not show it. Try another note.'); return; } // the first patients teach the rules; later on the board says nothing
    go(['pin', cond, s.id, x.id]); sfx('stamp'); pickS = null; draw();
  }
  function confirm(){
    const C = D.C[cond], box = n('div', 'mind-sure'), c = n('div', 'mind-card'), safe = run.c.safe && !run.byId['ask:safe']; add(c, n('h3', '', C.no ? 'Nobody is ill here?' : C.n + '?'), n('p', '', safe ? 'One thing first: you have not asked if ' + run.c.who.name + ' is safe.' : run.dx.length ? 'This is your last try.' : 'If it does not fit, Dr. Slowe will have a look with you, and you can go back once.'), add(n('div', 'chips'), b('Yes, I am sure', () => { shut(); decide(); }, 'primary'), b(safe ? 'I will ask' : 'Not yet', () => { shut(); if (safe){ tab = 'ask'; group = 'Safety'; pickQ = 'safe'; draw(); } }))); box.append(c); el.append(box); sure = box; c.querySelector('button').focus();
  }
  const shut = () => { if (sure) sure.remove(); sure = null; };
  function decide(){
    if (!go(['dx', cond])) return; if (run.phase === 'room'){ sfx('huh'); const c = run.c; page = 'second'; const e = show('second'); add(e, top('A second opinion', () => { const x = show('room'); build(x); say('Dr. Slowe said you might have another question.'); })); const m = n('div', 'mind-page mid'); e.append(m); const pic = root.ZooMonkStage && root.ZooMonkStage.face ? root.ZooMonkStage.face('slowe', 'calm', 112) : root.ZooHD.pic(Z.speciesGenes('turtle', 'dr-slowe'), 2, 112, { mood: 'calm', plain: true }); add(m, pic, n('p', 'mind-letter', c.back), b('Back to ' + c.who.name, () => { tab = 'ask'; const x = show('room'); build(x); say('Dr. Slowe said you might have another question.'); }, 'primary')); return; }
    after();
  }

  // ---------- the last two questions, and the talk afterwards ----------
  function after(){
    const c = run.c; if (run.phase === 'done') return finish(); const w = run.phase, q = c[w], e = show('last'); keep(); add(e, top(w === 'spec' ? 'To be exact' : 'And now?', () => { keep(true); run = null; list(); })); const m = n('div', 'mind-page mid'); e.append(m); if (w === 'next' || !c.spec) sfx('better'); add(m, small(c, 96, 'hopeful'), n('p', 'lead', (run.phase === 'spec' || !c.spec ? 'Yes: ' + D.C[c.dx].n.replace(/^No disorder: /, 'no disorder, ') + '. ' : '') + q.q));
    // another order at every visit, the same one for the same visit
    const l = q.of.map((_, i) => i); let h = (open ? open.n : 1) * 7 + w.length; for (let i = l.length - 1; i > 0; i--){ h = (h * 31 + 17) % 9973; const j = h % (i + 1); [l[i], l[j]] = [l[j], l[i]]; }
    for (const i of l){ const x = n('button', 'mind-way'); x.type = 'button'; x.dataset.i = i; x.append(n('span', '', q.of[i].t)); x.onclick = () => { if (!go([w, i])) return; for (const y of m.querySelectorAll('.mind-way')){ y.disabled = true; const o = q.of[+y.dataset.i]; y.classList.add(o.ok === 1 ? 'good' : o.ok ? 'fair' : 'bad'); y.append(n('small', '', o.why)); } sfx(q.of[i].ok === 1 ? 'better' : 'meh'); const g = b('Go on', after, 'primary wide'); m.append(g); g.scrollIntoView && g.scrollIntoView({ block: 'nearest' }); }; m.append(x); }
  }
  async function finish(){
    const g = M.grade(run), c = run.c, R0 = run, e = show('end'); ending = true; clearTimeout(timer); let paid = null; add(e, top(g.ok ? c.who.name + ' is in good hands' : 'What it was', list)); const m = n('div', 'mind-page'); e.append(m);
    const head = add(n('div', 'mid'), small(c, 112, g.ok ? 'relieved' : c.face), n('div', 'mind-stars', '\u2605'.repeat(g.stars) + '\u2606'.repeat(3 - g.stars)), n('p', 'lead', D.C[c.dx].n), n('p', 'muted', g.score + ' of 100'), n('p', 'mind-paid')); m.append(head);
    if (g.ok) m.append(add(n('div', 'mind-letter'), n('b', '', 'Some weeks later, a card:'), n('p', '', c.later)));
    const how = n('details', 'mind-more'); how.open = true; add(how, n('summary', '', 'How the visit went')); for (const p of g.parts) how.append(add(n('div', 'mind-mark'), n('b', '', p.name), n('span', '', p.got + '/' + p.of), p.note && n('small', '', p.note))); if (g.late) how.append(n('p', 'muted', 'The waiting room had to wait a little: ' + g.late + ' points.')); m.append(how);
    const ev = n('details', 'mind-more'); ev.open = true; add(ev, n('summary', '', 'The rules, and which words met them')); const E = M.evidence(c, c.dx), mine = g.board.slots; for (const { x, notes } of E){ const got = mine.find(q => q.x.id === x.id), li = n('div', 'mind-ev ' + (got.ok ? 'ok' : got.n ? 'bad' : '')), best = got.ok ? got.n : notes[0]; add(li, n('b', '', (got.ok ? '\u2713 ' : got.n ? '\u2717 ' : '\u00B7 ') + x.t), n('span', '', best ? '\u201C' + best.t + '\u201D' : 'Not there in this patient, and not needed.')); if (!got.ok && best && !R0.byId[best.id]) li.append(n('small', '', 'You did not hear this one. It was under \u201C' + best.name + '\u201D.')); ev.append(li); } m.append(ev);
    if (g.wrongSee.length){ const x = n('details', 'mind-more'); x.append(n('summary', '', 'The mental state, as it was')); for (const k of g.wrongSee) x.append(add(n('div', 'mind-ev'), n('b', '', M.MSE[k][0]), n('span', '', c.mse[k].map(o => M.MSE[k][1][o]).join(', or: ') + (R0.see[k] ? ' (you wrote: ' + M.MSE[k][1][R0.see[k]] + ')' : ' (left empty)')))); m.append(x); }
    const no = n('details', 'mind-more'); no.append(n('summary', '', 'Why not something else?')); for (const x of c.dxs) no.append(add(n('div', 'mind-ev'), n('b', '', D.C[x].n), n('span', '', c.why[x]))); m.append(no);
    add(m, n('h3', '', 'To take along'), n('p', '', c.learn), n('p', 'mind-point', c.point), n('h3', '', 'First steps in care'), n('p', '', D.C[c.dx].care), sources([...new Set([...c.src, ...D.C[c.dx].src])]), add(n('div', 'chips'), b('Who is next?', list, 'primary'), b('This one in the shelf', () => entry(c.dx)), b('Once more', () => begin(c))), n('p', 'mind-fine', NOTE));
    sfx(g.stars === 3 ? 'cheer' : g.ok ? 'love' : 'meh'); const v = open, log = run.log.slice(); for (let i = 0; i < 20 && H.busy(); i++) await new Promise(r => setTimeout(r, 200)); if (v) paid = await H.act({ type: 'mind', do: 'end', n: v.n, log }, true); open = null; const s = head.querySelector('.mind-paid'); if (paid && s) s.textContent = paid.grade.hearts ? '\u2764 ' + paid.grade.hearts + ' hearts' : 'Today\u2019s hearts are all earned. This one was for the patient.'; else if (s) s.textContent = 'The result could not be saved. Please open the room again later.';
  }
  function sources(l){ const x = n('details', 'mind-more src'); x.append(n('summary', '', 'Where this comes from')); for (const k of l){ const [t, by, u] = D.SRC[k], a = n('a', '', t); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; x.append(add(n('p', ''), a, n('span', '', ' ' + by))); } x.append(n('p', 'muted', 'After the DSM-5-TR, told in the zoo\u2019s own words. The manual itself is the last word.')); return x; }

  // ---------- the shelf ----------
  function shelf(){ const e = show('shelf'); add(e, top('The shelf', list)); const m = n('div', 'mind-page'); e.append(m); m.append(n('p', 'lead', 'Every condition you can meet here, in plain words.')); for (const f of D.FAMS){ const l = n('div', 'mind-list'); for (const c of Object.values(D.C).filter(c => c.fam === f)){ const x = n('button', 'mind-q'); x.type = 'button'; x.dataset.entry = c.id; add(x, n('b', '', c.n), n('span', '', c.in)); x.onclick = () => { sfx('paper'); entry(c.id); }; l.append(x); } add(m, n('h3', '', f), l); } m.append(n('p', 'mind-fine', NOTE)); }
  function entry(id){ const c = D.C[id], e = show('entry'); add(e, top(c.n, shelf)); const m = n('div', 'mind-page'); e.append(m); m.append(n('p', 'lead', c.in)); add(m, n('h3', '', 'What it takes')); const u = n('ul', 'mind-rules'); for (const r of c.rules) u.append(n('li', 'ok', r.t)); m.append(u); let k = ''; for (const x of inOrder(c.slots, q => q.k)){ if (x.k !== k && (k = x.k)) m.append(n('h4', '', kindOf[k])); m.append(n('p', 'mind-line', x.t)); } add(m, n('h3', '', 'Easily mixed up with')); for (const [o, t] of c.like){ const x = n('button', 'mind-q'); x.type = 'button'; add(x, n('b', '', D.C[o].n), n('span', '', 'There: ' + t + '.')); x.onclick = () => entry(o); m.append(x); } add(m, n('h3', '', 'First steps in care'), n('p', '', c.care), n('h3', '', 'What the text revision says'), n('p', '', c.tr), sources(c.src), n('p', 'mind-fine', NOTE)); }

  // ---------- the night desk: ten short letters, two or three names each ----------
  function night(){
    const N = root.ZooMindNight; if (!N) return; const l = N.deal(Math.floor(Math.random() * 1e9), 10); let i = 0, right = 0; const next = () => {
      const e = show('night'); add(e, top('The night desk', list, n('span', 'mind-clock', (i + 1) + ' of ' + l.length))); const m = n('div', 'mind-page mid'); e.append(m); const q = l[i]; add(m, n('p', 'mind-letter', q.t), n('p', 'muted', 'What fits best?'));
      for (const id of q.of){ const x = n('button', 'mind-way'); x.type = 'button'; x.dataset.id = id; x.append(n('b', '', D.C[id].n)); x.onclick = () => { const ok = id === q.dx; if (ok) right++; sfx(ok ? 'better' : 'meh'); for (const y of m.querySelectorAll('.mind-way')){ y.disabled = true; y.classList.add(y.dataset.id === q.dx ? 'good' : y === x ? 'bad' : 'plain'); } add(m, n('p', 'mind-point', q.why), b(i + 1 < l.length ? 'Next letter' : 'Morning', () => { i++; if (i < l.length) next(); else morning(); }, 'primary wide')); m.lastChild.focus(); }; m.append(x); }
    }, morning = async () => { const e = show('night'); add(e, top('Good morning', list)); const m = n('div', 'mind-page mid'); e.append(m); add(m, n('div', 'mind-stars', right + ' of ' + l.length), n('p', 'lead', right === l.length ? 'Every single one. The town slept well.' : right > 6 ? 'A good night\u2019s work.' : 'It was dark. They all look alike in the dark.'), n('p', 'muted', 'Your best night: ' + Math.max(d().night, right) + ' of 10.'), add(n('div', 'chips'), b('Another night', night, 'primary'), b('Back', list))); if (right > d().night) await H.act({ type: 'mind', do: 'night', run: right }, true); }; next();
  }

  // ---------- the next good move of somebody who knows it all: for the tests and the check in Chrome ----------
  U.aid = function (){
    if (!run) return null; const c = run.c; if (run.phase === 'spec' || run.phase === 'next') return [run.phase, c[run.phase].of.findIndex(o => o.ok === 1)]; if (run.phase !== 'room') return null; if (run.open) return ['say', 'feel']; const best = q => { const f = M.Q[q].fit, l = ['o', 'k', 's'].filter(w => f.includes(w)); return l.includes(c.love) ? c.love : l.find(w => w !== c.hate) || l[0]; };
    const left = [...c.key, ...(c.safe ? ['safe'] : [])].filter(k => !run.byId['ask:' + k]).sort((x, y) => (M.answerOf(c, x).o.need || 0) - (M.answerOf(c, y).o.need || 0)); if (left.length) return ['ask', left[0], best(left[0])]; const t = c.must.filter(k => !run.byId['test:' + k]); if (t.length) return ['test', t]; for (const k of Object.keys(M.MSE)) if (run.see[k] !== c.mse[k][0]) return ['see', k, c.mse[k][0]];
    const p = run.pins[c.dx] || {}; for (const x of D.C[c.dx].slots) if (!p[x.id]){ const y = run.notes.find(o => D.fits(x, o)); if (y) return ['pin', c.dx, x.id, y.id]; } return ['dx', c.dx];
  };
  U.run = () => run; U.page = () => page; U.go = m => { const r = go(m); if (r && page === 'room' && run.phase === 'room') draw(); return r; }; U.after = () => after(); U.tab = t => { tab = t; pickQ = pickS = null; draw(); }; U.cond = c => { cond = c; draw(); };
  U.open = function (){ if (H.away && H.away()) return H.toast('You are only visiting. Nothing here can be changed.'); if (!S() || !S().mind) return; H.close(); list(); };
  U.active = () => !!(el && !el.hidden); U.entry = entry; U.shelf = shelf; U.night = night; U.close = hide;
  U.attach = function (hooks){ H = hooks; addEventListener('keydown', e => { if (e.key === 'Escape' && U.active()){ e.preventDefault(); e.stopImmediatePropagation(); back(); } }, true); if (H.PANELS) H.PANELS.mind = () => U.open(); };
  // a way in from the menu, beside the door in Dr. Hanan's office
  U.menu = function (p){ if (S().first && S().first.on) return; const c = n('div', 'chips'); c.append(b('\u{1FA91} The listening room', () => { sfx('open'); U.open(); })); const a = p.querySelector('.chips'); if (a) a.after(c); else p.append(c); };
  root.ZooMindUI = U;
})(typeof self !== 'undefined' ? self : this);
