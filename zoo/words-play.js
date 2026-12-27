// The word games on the Puzzles shelf: Full Bloom, Four Baskets, Stepping Stones, Big Wheel, Ribbons, Crossing Paths.
// The server (server/zoo-words.js) makes and checks every puzzle; this file shows what it sends (`view`) and asks for each move.
// One entry of G for each game: {name, blurb, tint, art, how, levels, ui(st, api)}. ui builds the board and returns
//   {show(view, out, was)  draws a view; out: what the last move did. May return a promise: the card waits for it
//    hint()  left out: the lamp simply asks for a hint      left()  the stage closes}
// api: {view(), send(move) -> {view, out} or null, busy()}.
(function (root){
  'use strict';
  const P = root.ZooPuzzles, Z = root.ZooSim, M = root.ZooMusic; if (!P) return;
  const { wait, calm } = P, esc = s => P.esc(String(s).replace(/(\w)'/g, '$1\u2019')), LEVELS = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
  const h = (html, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; return d; };
  const btn = (label, f, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + cls; b.innerHTML = label; b.onclick = f; return b; };
  const row = (...x) => { const d = document.createElement('div'); d.className = 'pz-row'; d.append(...x); return d; };
  const pick = l => l[Math.floor(Math.random() * l.length)];
  const hue = (h, s, l) => `hsl(${h} ${s}% ${l}%)`;

  // ---------- small pictures ----------
  const petals = (fill, line) => { let s = ''; for (let i = 0; i < 6; i++){ const a = i * Math.PI / 3 + Math.PI / 6; s += `<circle cx="${(32 + Math.cos(a) * 15.5).toFixed(1)}" cy="${(32 + Math.sin(a) * 15.5).toFixed(1)}" r="14"/>`; } return `<g fill="${line}" stroke="${line}" stroke-width="3">${s}</g><g fill="${fill}">${s}</g>`; };
  const FLOWER = `<svg viewBox="0 0 64 64" aria-hidden="true">${petals('#ff9dbb', '#c2476f')}<circle cx="32" cy="32" r="17" fill="#fff3d6"/></svg>`;
  const LEAF = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M7 57C3 26 24 5 57 7c3 33-19 54-50 50z" fill="#ffe08a" stroke="#a8761a" stroke-width="3" stroke-linejoin="round"/><path d="M10 54L25 39" stroke="#a8761a" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4 5"/></svg>';
  const PEBBLE = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="10" width="48" height="45" rx="20" fill="#d9cfd6" stroke="#a698a4" stroke-width="2.5"/></svg>';
  const SHAPE = { 2: FLOWER, 1: LEAF, 0: PEBBLE }, MEAN = { 2: 'right place', 1: 'in the word, another place', 0: 'not in the word' };
  const mini = (k, c) => `<span class="bl-t s${k}">${SHAPE[k]}<b>${c}</b></span>`;
  const ART = {
    bloom: `<svg viewBox="0 0 84 72"><g transform="translate(27 2) scale(.92)">${petals('#ff9dbb', '#c2476f')}<circle cx="32" cy="32" r="13" fill="#ffd97a" stroke="#c98a2a" stroke-width="2"/><path d="M27 30.500v0M37 30.500v0" stroke="#7a3b52" stroke-width="4" stroke-linecap="round"/><path d="M28 36q4 4 8 0" fill="none" stroke="#7a3b52" stroke-width="2.200" stroke-linecap="round"/></g><path d="M56 58c-3 6-3 9-3 13" stroke="#4f9d63" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M53 68c-12 2-18-3-20-9 9-2 17 1 20 9z" fill="#8fd09a" stroke="#4f9d63" stroke-width="2"/><g transform="translate(4 12) scale(.36)">${petals('#ffd0dc', '#d9829f')}<circle cx="32" cy="32" r="13" fill="#fff3d6"/></g></svg>`,
    baskets: '<svg viewBox="0 0 84 72"><path d="M20 34C20 4 64 4 64 34" fill="none" stroke="#b0702c" stroke-width="5"/><rect x="24" y="22" width="20" height="16" rx="4" fill="#fff" stroke="#c2476f" stroke-width="2" transform="rotate(-9 34 30)"/><rect x="42" y="20" width="20" height="18" rx="4" fill="#d9f0ff" stroke="#4a85b5" stroke-width="2" transform="rotate(7 52 29)"/><path d="M10 34h64l-7 30a6 6 0 0 1-6 5H23a6 6 0 0 1-6-5z" fill="#f2c078" stroke="#b0702c" stroke-width="3" stroke-linejoin="round"/><path d="M14 46h56M16 57h52M28 36l3 32M42 36v32M56 36l-3 32" stroke="#d1934a" stroke-width="2.500" fill="none"/></svg>',
    stones: '<svg viewBox="0 0 84 72"><ellipse cx="42" cy="40" rx="40" ry="30" fill="#a9e0ee" stroke="#5fb0c9" stroke-width="2.500"/><path d="M12 34q6-4 12 0M58 60q6-4 12 0M54 22q5-3 10 0" stroke="#fff" stroke-width="2.500" fill="none" stroke-linecap="round"/><g fill="#efe6da" stroke="#a8967f" stroke-width="2.500"><ellipse cx="20" cy="50" rx="13" ry="8.500"/><ellipse cx="42" cy="38" rx="13" ry="8.500"/><ellipse cx="64" cy="27" rx="12" ry="7.500"/></g><g font-family="Geist, sans-serif" font-weight="800" font-size="11" text-anchor="middle" fill="#5a4a3c"><text x="20" y="54">CAT</text><text x="42" y="42">COT</text><text x="64" y="31">DOT</text></g></svg>',
    wheel: '<svg viewBox="0 0 84 72"><path d="M42 36L26 70M42 36l16 34" stroke="#7a62b0" stroke-width="5" stroke-linecap="round"/><circle cx="42" cy="34" r="25" fill="none" stroke="#9b84d1" stroke-width="4"/><path d="M42 9v50M20.300 21.500l43.400 25M20.300 46.500l43.400-25" stroke="#c9b9ec" stroke-width="2.500"/><g stroke="#7a62b0" stroke-width="2"><circle cx="42" cy="9" r="7" fill="#ffb3c8"/><circle cx="64" cy="21.500" r="7" fill="#ffe08a"/><circle cx="64" cy="46.500" r="7" fill="#a8e6cf"/><circle cx="42" cy="59" r="7" fill="#a9d8ff"/><circle cx="20" cy="46.500" r="7" fill="#ffd0a8"/><circle cx="20" cy="21.500" r="7" fill="#d9c8ff"/><circle cx="42" cy="34" r="9.500" fill="#fff"/></g><text x="42" y="38.500" font-family="Geist, sans-serif" font-weight="800" font-size="12" text-anchor="middle" fill="#5a4396">A</text></svg>',
    ribbons: '<svg viewBox="0 0 84 72"><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="15"><path d="M14 14h28l14 22" stroke="#2f9d7b"/><path d="M14 14h28l14 22" stroke="#8fdcc0" stroke-width="11"/><path d="M14 58V36h14l14 22h28V14" stroke="#c2476f"/><path d="M14 58V36h14l14 22h28V14" stroke="#ffb3c8" stroke-width="11"/></g><g font-family="Geist, sans-serif" font-weight="800" font-size="11" text-anchor="middle" fill="#4a3540"><text x="14" y="18">S</text><text x="28" y="18">U</text><text x="42" y="18">N</text><text x="70" y="18">Y</text><text x="70" y="40">S</text><text x="70" y="62">I</text><text x="14" y="62">D</text><text x="14" y="40">A</text></g></svg>',
    crossing: '<svg viewBox="0 0 84 72"><g fill="#fff" stroke="#4a78b5" stroke-width="2.500"><rect x="4" y="26" width="19" height="19" rx="4"/><rect x="23" y="26" width="19" height="19" rx="4" fill="#ffe08a"/><rect x="42" y="26" width="19" height="19" rx="4"/><rect x="61" y="26" width="19" height="19" rx="4"/><rect x="23" y="7" width="19" height="19" rx="4"/><rect x="23" y="45" width="19" height="19" rx="4"/></g><g font-family="Geist, sans-serif" font-weight="800" font-size="13" text-anchor="middle" fill="#2f4f7d"><text x="13.500" y="40">P</text><text x="32.500" y="40">A</text><text x="51.500" y="40">T</text><text x="70.500" y="40">H</text><text x="32.500" y="21">C</text><text x="32.500" y="59">T</text></g></svg>',
  };
  const G = {};

  // ---------- Full Bloom ----------
  G.bloom = {
    name: 'Full Bloom', tint: 338, blurb: 'Grow the hidden word', art: ART.bloom,
    levels: { easy: 'Friendly words, eight rows', normal: 'Six rows', hard: 'Trickier words, and every clue must be used' },
    how: `<p>${mini(2, 'A')}<span>A flower: right letter, right place.</span></p><p>${mini(1, 'B')}<span>A leaf: it is in the word, but somewhere else.</span></p><p>${mini(0, 'C')}<span>A pebble: not in the word.</span></p><p><span>Guess the five-letter word. If the rows run out, you can always add another.</span></p>`,
    ui(st, api){
      const bed = h('', 'bl-bed'); st.body.appendChild(bed); const keys = P.keys(st, { enter: 'Grow' }); let now = '', at = 0;
      const rowOf = i => bed.children[i], tile = (c, k) => `<span class="bl-t${k == null ? '' : ' s' + k}"${k == null ? '' : ` role="img" aria-label="${c}: ${MEAN[k]}"`}>${k == null ? '' : SHAPE[k]}<b>${c}</b></span>`;
      const typing = () => { const v = api.view(), r = rowOf(v.tries.length); if (!r || v.over) return; r.innerHTML = [0, 1, 2, 3, 4].map(i => now[i] ? tile(now[i]) : v.hint[i] ? `<span class="bl-t ghost"><b>${v.hint[i]}</b></span>` : `<span class="bl-t"></span>`).join(''); r.classList.add('now'); [...r.children].forEach((x, i) => x.classList.toggle('full', i < now.length)); };
      const best = () => { const m = {}; for (const [w, k] of api.view().tries) [...w].forEach((c, i) => { m[c] = Math.max(m[c] == null ? -1 : m[c], +k[i]); }); for (const c in m) keys.mark(c, ['no', 'near', 'yes'][m[c]], MEAN[m[c]]); };
      const cheer = n => pick([['One! How did you do that?'], ['Two! Are you a mind reader?'], ['Three! Beautiful.', 'Three! So quick.'], ['Four. Lovely work!', 'It blooms!'], ['There it is!', 'You grew it!'], ['Just in time!', 'Phew, there it is!']][Math.min(5, n - 1)]);
      st.key = async k => {
        const v = api.view(); if (v.over || api.busy()) return;
        if (v.tries.length >= v.rows) return;
        if (k === 'Backspace' || k === 'Delete'){ if (now){ now = now.slice(0, -1); M.sfx('step'); typing(); } return; }
        if (/^[a-z]$/.test(k)){ if (now.length < 5){ now += k; P.note(now.length, 0.03); typing(); const x = rowOf(v.tries.length).children[now.length - 1]; if (!calm()) x.classList.add('pop'); } return; }
        if (k !== 'Enter') return;
        if (now.length < 5){ st.shake(rowOf(v.tries.length)); st.say(now ? 'It needs five letters.' : 'Type a word of five letters.'); return; }
        const r = await api.send({ do: 'guess', word: now }); if (!r) return;
        if (r.out.bad){ st.shake(rowOf(r.view.tries.length)); M.sfx('meh'); st.say({ word: `I don\u2019t know \u201c${now}\u201d. Try another?`, again: 'You tried that one already.', use: r.out.why }[r.out.bad] || 'Try another word.'); }
      };
      return {
        async show(v, out){
          const n = v.tries.length, made = out && out.marks; bed.style.setProperty('--rows', v.rows);
          bed.innerHTML = Array.from({ length: v.rows }, (_, i) => `<div class="bl-row">${v.tries[i] && !(made && i === n - 1) ? [...v.tries[i][0]].map((c, j) => tile(c, v.tries[i][1][j])).join('') : '<span class="bl-t"></span>'.repeat(5)}</div>`).join('');
          if (made){
            now = ''; const [w, k] = v.tries[n - 1], r = rowOf(n - 1), turn = ++at; r.innerHTML = [...w].map(c => tile(c)).join(''); [...r.children].forEach(x => x.classList.add('full'));
            for (let i = 0; i < 5; i++){ if (!calm()) await wait(i ? 210 : 60); if (!st.alive() || turn !== at) return; const x = h(tile(w[i], k[i])).firstChild; if (!calm()) x.classList.add('open'); r.children[i].replaceWith(x); P.note([2, 5, 7][+k[i]] + (k === '22222' ? i % 3 : 0), 0.05); }
            const hits = [...k].filter(c => c === '2').length, near = [...k].filter(c => c === '1').length;
            if (!v.over) st.say(out.last ? 'That was the last row. Shall we add one?' : hits === 4 ? 'Only one letter to go!' : hits === 3 ? 'Ooh, it is nearly open!' : hits + near >= 4 ? 'All the right letters are close.' : hits + near === 0 ? 'None of those. That helps too!' : hits ? pick(['A good start!', 'It is growing.', 'Yes, like that.']) : 'Those want another place.', hits >= 3 ? 'excited' : null);
          } else if (v.over !== 'won' && !out) st.say(n ? 'Welcome back! Where were we?' : v.strict ? 'Use every clue you find.' : 'Any five-letter word to begin with.');
          best(); typing();
          const old = st.foot.querySelector('.bl-more'); if (old) old.remove(); keys.el.hidden = false;
          if (v.over){ keys.el.hidden = true; if (v.over === 'won' && made) st.say(cheer(n), 'love'); else st.say(v.over === 'won' ? `It was \u201c${v.word}\u201d.` : `It was \u201c${v.word}\u201d. The next one is yours.`); }
          else if (n >= v.rows){ keys.el.hidden = true; const x = row(btn('Add a row', () => api.send({ do: 'more' }), 'primary'), btn('Show me the word', () => api.send({ do: 'show' }))); x.classList.add('bl-more'); st.foot.appendChild(x); }
          else if (out && out.more) st.say('One more row. Take your time.');
        },
        async hint(){ const r = await api.send({ do: 'hint' }); if (!r) return; if (r.out.bad) st.say('That is all I can say without telling you!'); else { P.note(6); st.say(`Place ${r.out.at + 1} is \u201c${r.view.hint[r.out.at].toUpperCase()}\u201d.`, 'happy'); } },
      };
    },
  };

  // ---------- Four Baskets ----------
  G.baskets = {
    name: 'Four Baskets', tint: 30, blurb: 'What goes with what?', art: ART.baskets,
    levels: { easy: 'Plain groups', normal: 'With a trick or two', hard: 'Wordplay, and words that pretend' },
    how: '<p><span>Sixteen words belong in four baskets, four in each.</span></p><p><span>Find four with something in common and tap <b>Tuck in</b>.</span></p><p><span>Some words seem to fit two baskets. There is only one way that fits them all.</span></p><p><span>A wrong try does no harm. It only costs a star.</span></p>',
    ui(st, api){
      const done = h('', 'bk-done'), grid = h('', 'bk-grid'); st.body.append(done, grid); st.body.classList.add('bk'); let sel = [], order = [];
      const go = btn('Tuck in', () => tuck(), 'primary'), mix = btn('Shuffle', () => { order.sort(() => Math.random() - 0.5); M.sfx('step'); draw(true); }), clear = btn('Put back', () => { sel = []; M.sfx('tap'); mark(); }), bar = row(mix, clear, go); st.foot.append(bar);
      const mark = () => { const v = api.view(); grid.querySelectorAll('button').forEach(b => { const on = sel.includes(b.dataset.w), two = v.tip && v.tip.two && v.tip.two.includes(b.dataset.w); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.classList.toggle('two', !!two); }); go.setAttribute('aria-disabled', sel.length !== 4); clear.setAttribute('aria-disabled', !sel.length); };
      const draw = moved => { grid.innerHTML = ''; order.forEach((w, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.w = w; b.className = 'bk-tag'; b.style.setProperty('--n', Math.max(5, w.length)); b.style.setProperty('--r', ((i * 7) % 5 - 2) * 0.5 + 'deg'); b.innerHTML = `<b>${esc(w)}</b>`; if (moved && !calm()) b.classList.add('pop'); b.onclick = () => tap(w); grid.appendChild(b); }); mark(); };
      const tap = w => { if (api.busy() || api.view().over) return; if (sel.includes(w)) sel = sel.filter(x => x !== w); else if (sel.length < 4) sel.push(w); else { st.say('Four is all a basket holds.'); return; } P.note(sel.length + 1, 0.04); mark(); };
      async function tuck(){
        if (sel.length !== 4 || api.busy()){ if (sel.length !== 4) st.say('Choose four words first.'); return; }
        const r = await api.send({ do: 'guess', words: sel.slice() }); if (!r) return; const o = r.out;
        if (o.miss || o.bad === 'again'){ grid.querySelectorAll('.on').forEach(st.shake); M.sfx('meh'); st.say(o.bad === 'again' ? (o.near ? 'You tried those four. One of them is pretending.' : 'You tried those four already.') : o.near ? 'So close! Three of these belong together.' : pick(['Not quite those.', 'Hmm, not these four.', 'Good idea, but no.']), o.near ? 'excited' : null); }
      }
      st.key = k => { if (k === 'Enter') tuck(); else if (k === 'Backspace' || k === 'Delete'){ sel.pop(); mark(); } };
      st.fit = () => { const n = Math.ceil(order.length / 4), room = st.body.clientHeight - done.offsetHeight - 22; if (n && room > 0){ const a = Math.max(34, Math.min(76, Math.floor(room / n) - 7)); grid.style.setProperty('--a', a + 'px'); grid.classList.toggle('low', a < 48); } };
      const basket = (d, cls = '') => `<div class="bk-b l${d.l} ${cls}"><b>${esc(d.n)}</b><span>${d.w.map(esc).join(', ')}</span></div>`;
      return {
        async show(v, out, was){
          if (out && out.right != null){ // the four hop, and turn into their basket
            const four = v.done.find(d => d.i === out.right); if (!calm()){ grid.querySelectorAll('.on').forEach((b, i) => { b.style.animationDelay = i * 70 + 'ms'; b.classList.add('hop'); }); for (let i = 0; i < 4; i++) setTimeout(() => P.note(4 + i, 0.05), i * 70); await wait(520); if (!st.alive()) return; } else M.sfx('love');
            st.say(v.over ? pick(['All four baskets are full!', 'Every word is home!']) : pick([`Yes! ${four.n}.`, `${four.n}. Of course!`, 'That is a basket!']), v.over ? 'love' : 'excited');
          }
          sel = sel.filter(w => v.words.includes(w)); if (out && out.right != null) sel = [];
          order = order.length ? order.filter(w => v.words.includes(w)) : v.words.slice();
          const n = was ? was.done.length : 0;
          done.innerHTML = v.done.map((d, i) => basket(d, out && i >= n && !calm() ? 'open' : '')).join('') + (v.tip ? `<div class="bk-tip">One basket is for: <b>${esc(v.tip.n)}</b></div>` : '');
          draw(); bar.hidden = !!v.over; st.fit(); requestAnimationFrame(st.fit);
          if (!out) st.say(v.over ? (v.over === 'won' ? 'All sorted.' : 'So that is how they go.') : v.done.length || v.misses ? 'Welcome back! Where were we?' : 'Which four belong together?');
          else if (v.over === 'shown') st.say('So that is how they go. The next one is yours.');
          else if (v.misses === 4 && out.miss) setTimeout(() => { if (st.alive()) st.say('Tricky one! The lamp can give you a hint.'); }, 2200);
        },
        async hint(){ const r = await api.send({ do: 'hint' }); if (!r) return; if (r.out.bad){ st.say('Find that basket first, then ask me again.'); return; } P.note(6); st.say(r.view.tip.two ? `${r.view.tip.two[0]} and ${r.view.tip.two[1]} go in it together.` : `One basket is for: ${r.view.tip.n}.`); },
      };
    },
  };

  // ---------- Stepping Stones ----------
  G.stones = {
    name: 'Stepping Stones', tint: 192, blurb: 'One letter at a time', art: ART.stones,
    levels: { easy: 'Three steps', normal: 'Four or five steps', hard: 'Six steps and more' },
    how: '<p><span>Cross the pond from the first word to the last.</span></p><p><span>Every stone changes one letter and is a real word: <b>cat, cot, dot, dog</b>.</span></p><p><span>Tap the letter you want to change, then its new letter.</span></p><p><span>Any way across is fine. The shortest way earns three stars.</span></p>',
    ui(st, api){
      const pond = h('', 'ss-pond'); st.body.appendChild(pond); let pos = -1; const back = btn('Step back', () => { if (!api.busy()) api.send({ do: 'back' }); }), bar = row(back); st.foot.appendChild(bar); const keys = P.keys(st);
      const stone = (w, cls, body) => `<div class="ss-s ${cls}">${body || [...w].map(c => `<b>${c}</b>`).join('')}</div>`;
      const choose = i => { pos = i; pond.querySelectorAll('.ss-in button').forEach((b, k) => { b.classList.toggle('on', k === pos); b.setAttribute('aria-pressed', k === pos); }); };
      st.key = async k => {
        const v = api.view(), at = v.path[v.path.length - 1] || v.from; if (v.over || api.busy()) return;
        if (k === 'ArrowLeft' || k === 'ArrowRight'){ choose(pos < 0 ? 0 : (pos + (k === 'ArrowLeft' ? -1 : 1) + at.length) % at.length); return; }
        if (k === 'Backspace' || k === 'Delete'){ if (pos >= 0) choose(-1); else if (v.path.length) api.send({ do: 'back' }); return; }
        if (!/^[a-z]$/.test(k)) return;
        if (pos < 0){ st.say('First tap the letter you want to change.'); st.shake(pond.querySelector('.ss-in')); return; }
        if (at[pos] === k){ st.say(`That is a \u201c${k.toUpperCase()}\u201d already.`); return; }
        const w = at.slice(0, pos) + k + at.slice(pos + 1), b = pond.querySelectorAll('.ss-in button')[pos]; if (b) b.textContent = k;
        const r = await api.send({ do: 'step', word: w }); if (!r) return;
        if (r.out.bad){ if (b){ b.textContent = at[pos]; st.shake(pond.querySelector('.ss-in')); } M.sfx('meh'); st.say({ word: `\u201c${w}\u201d is not a stone.`, again: 'You have been on that stone.', far: 'That is a long way round! Step back a little.' }[r.out.bad] || 'Try another letter.'); }
      };
      return {
        async show(v, out){
          const at = v.path[v.path.length - 1] || v.from, way = v.over === 'shown' ? v.way || [] : v.path, all = [v.from, ...way], end = all[all.length - 1] === v.to; pos = -1;
          pond.innerHTML = `<div class="ss-way">${all.map((w, i) => stone(w, (i === 0 ? 'first' : '') + (w === v.to ? ' last' : '') + (i === all.length - 1 && !v.over ? ' here' : '') + (out && i === all.length - 1 && i > 0 && !calm() ? ' land' : ''))).join('')}${v.over ? '' : `<div class="ss-s ss-in" role="group" aria-label="Change one letter">${[...at].map((c, i) => `<button type="button" aria-label="Letter ${i + 1}, ${c}">${c}</button>`).join('')}</div>`}${end ? '' : `<i class="ss-gap" aria-hidden="true"></i>${stone(v.to, 'last ss-goal')}`}</div>`;
          pond.querySelectorAll('.ss-in button').forEach((b, i) => { b.onclick = () => { M.sfx('tap'); choose(pos === i ? -1 : i); if (pos >= 0) st.say('And the new letter?'); }; });
          const here = pond.querySelector('.here') || pond.querySelector('.last'); if (st.pet && here && v.over !== 'shown'){ const f = P.face(st.pet, 40, v.over ? 'love' : 'happy'); f.classList.add('ss-pet'); here.appendChild(f); }
          const inn = pond.querySelector('.ss-in') || pond.querySelector('.last'); pond.scrollTop = inn ? Math.max(0, inn.offsetTop - pond.clientHeight * 0.55) : 0;
          bar.hidden = keys.el.hidden = !!v.over; back.setAttribute('aria-disabled', !v.path.length);
          const n = v.path.length;
          if (out && out.ok) P.note(Math.min(9, 2 + n), 0.07);
          if (out && out.back) M.sfx('step');
          if (v.over) st.say(v.over === 'won' ? (n <= v.par ? `Across in ${n}! Nobody is quicker.` : `Across in ${n}! It can be done in ${v.par}.`) : `This way takes ${v.par}. The next pond is yours.`, out ? 'love' : null);
          else if (!out) st.say(n ? 'Welcome back! Where were we?' : `From ${v.from.toUpperCase()} to ${v.to.toUpperCase()}. It can be done in ${v.par} steps.`);
          else if (out.last) st.say('One more hop!', 'excited');
          else if (out.back) st.say('And from here?');
          else if (out.ok && !out.hint) st.say(n < v.par ? pick(['Hop!', 'Steady!', 'A good stone.']) : 'No hurry. Every way across counts.');
        },
        async hint(){ const r = await api.send({ do: 'hint' }); if (!r) return; if (r.out.bad) st.say('I am stuck here too. Shall we step back?'); else if (!r.view.over) st.say(`Try \u201c${r.view.path[r.view.path.length - 1]}\u201d.`); },
      };
    },
  };

  // ---------- Big Wheel ----------
  G.wheel = {
    name: 'Big Wheel', tint: 266, blurb: 'Seven letters, many words', art: ART.wheel,
    levels: { easy: 'A few words light it', normal: 'A fair ride', hard: 'For word collectors' },
    how: '<p><span>Make words of four letters or more. Letters may be used twice.</span></p><p><span>Every word needs the letter in the middle.</span></p><p><span>Longer words light more lamps. Light them all to win, then ride on as long as you like.</span></p><p><span>A word that uses all seven letters is a full wheel, worth seven more.</span></p>',
    ui(st, api){
      const N = 24, box = h(`<div class="wh-word" aria-live="polite"></div><div class="wh-wheel"><svg viewBox="0 0 300 300" aria-hidden="true"><path d="M150 150L78 296M150 150l72 146" stroke="${hue(266, 34, 60)}" stroke-width="12" stroke-linecap="round"/><circle cx="150" cy="150" r="126" fill="${hue(266, 70, 97)}" stroke="${hue(266, 40, 66)}" stroke-width="7"/><g class="wh-spin"><path d="M150 24v252M41 87l218 126M41 213l218-126" stroke="${hue(266, 46, 82)}" stroke-width="5"/></g><g class="wh-lamps">${Array.from({ length: N }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return `<circle cx="${(150 + Math.cos(a) * 139).toFixed(1)}" cy="${(150 + Math.sin(a) * 139).toFixed(1)}" r="6"/>`; }).join('')}</g></svg></div><div class="wh-score"></div><div class="wh-found" tabindex="0" aria-label="Words found"></div>`, 'wh'); st.body.appendChild(box);
      const word = box.querySelector('.wh-word'), wheel = box.querySelector('.wh-wheel'), lamps = [...box.querySelectorAll('.wh-lamps circle')], found = box.querySelector('.wh-found'), score = box.querySelector('.wh-score'); let now = '', ring = null;
      const type = () => { const v = api.view(); word.innerHTML = now ? [...now].map(c => `<b class="${c === v.hub ? 'hub' : ''}">${c}</b>`).join('') : '<span>Tap the letters</span>'; };
      const add = c => { if (now.length >= 16) return; now += c; P.note(1 + (now.length % 6), 0.035); type(); };
      const place = () => { const v = api.view(); wheel.querySelectorAll('button').forEach(b => b.remove()); const at = (c, x, y, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'wh-l ' + cls; b.textContent = c; b.style.left = x + '%'; b.style.top = y + '%'; b.addEventListener('pointerdown', e => { e.preventDefault(); M.unlock(); if (!st.carded()) add(c); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 120); }); b.addEventListener('click', e => { if (e.detail === 0 && !st.carded()) add(c); }); wheel.appendChild(b); };
        ring.forEach((c, i) => { const a = -Math.PI / 2 + i * Math.PI / 3; at(c, 50 + Math.cos(a) * 31.500, 50 + Math.sin(a) * 31.500, 'c' + i); }); at(v.hub, 50, 50, 'hub'); };
      const take = async () => {
        if (!now){ st.say('Tap some letters first.'); return; } if (api.busy()) return; const w = now, v = api.view();
        if (w.length < 4 || !w.includes(v.hub)){ st.shake(word); M.sfx('meh'); st.say(w.length < 4 ? 'Four letters or more.' : `It needs the \u201c${v.hub.toUpperCase()}\u201d in the middle.`); return; }
        const r = await api.send({ do: 'word', word: w }); if (!r) return; now = ''; type();
        if (r.out.bad){ word.innerHTML = [...w].map(c => `<b>${c}</b>`).join(''); st.shake(word); setTimeout(() => { if (!now) type(); }, 700); M.sfx('meh'); st.say(r.out.bad === 'again' ? `You have \u201c${w}\u201d already.` : `\u201c${w}\u201d is not in my book.`); }
      };
      const go = btn('Take it', take, 'primary'), bar = row(btn('Undo', () => { now = now.slice(0, -1); M.sfx('step'); type(); }), btn('Turn', () => { ring.sort(() => Math.random() - 0.5); M.sfx('step'); if (!calm()){ wheel.classList.remove('turn'); void wheel.offsetWidth; wheel.classList.add('turn'); } place(); }), go); st.foot.appendChild(bar);
      st.key = k => { const v = api.view(); if (v.over === 'shown') return; if (k === 'Enter') take(); else if (k === 'Backspace' || k === 'Delete'){ now = now.slice(0, -1); type(); } else if (k === v.hub || v.ring.includes(k)) add(k); else if (/^[a-z]$/.test(k)){ st.shake(word); st.say(`There is no \u201c${k.toUpperCase()}\u201d on the wheel.`); } };
      return {
        after: true,
        async show(v, out){
          if (!ring){ ring = [...v.ring]; place(); } type();
          const lit = Math.min(N, Math.floor(v.score / v.goal * N)); lamps.forEach((l, i) => l.classList.toggle('on', i < lit));
          score.innerHTML = `<b>${v.score}</b> of ${v.goal} points${v.tip ? ` <span class="wh-tip">Hint: ${v.tip.replace(/_/g, '\u00b7')}</span>` : ''}`;
          found.innerHTML = v.found.length ? v.found.slice().reverse().map((f, i) => `<span class="${f.full ? 'full' : ''} ${f.rare ? 'rare' : ''} ${out && out.word && !i && !calm() ? 'pop' : ''}">${f.w}${f.full ? ' \u2605' : f.rare ? ' +' : ''}</span>`).join('') : '<em>Your words will hang here.</em>'; found.scrollTop = 0;
          if (v.rest) found.innerHTML = v.rest.map(w => `<span class="rest">${w}</span>`).join('') + found.innerHTML;
          bar.hidden = v.over === 'shown';
          if (out && out.word){ for (let i = 0; i < Math.min(5, out.points); i++) setTimeout(() => P.note(4 + i, 0.05), i * 70); if (out.over){ wheel.classList.add('lit'); st.say('The whole wheel is lit!', 'love'); } else st.say(out.full ? `A full wheel! +${out.points}` : out.rare ? `\u201c${out.word}\u201d! A rare one. +${out.points}` : `${pick(['Lovely', 'Nice', 'Good one', 'Yes'])}! +${out.points}`, out.full ? 'love' : 'excited'); }
          else if (v.over === 'won') wheel.classList.add('lit');
          if (!out) st.say(v.over === 'won' ? 'All lit! Ride on if you like.' : v.found.length ? 'Welcome back! Where were we?' : `Every word needs the \u201c${v.hub.toUpperCase()}\u201d.`); else if (v.over === 'shown') st.say('These were still up there.');
        },
        async hint(){ if (api.view().over){ st.say('No more hints needed. It is lit!'); return; } const r = await api.send({ do: 'hint' }); if (!r) return; if (r.out.bad) st.say('You found every everyday word!'); else { P.note(6); st.say(`One begins with \u201c${r.view.tip.replace(/_/g, '').toUpperCase()}\u201d and has ${r.view.tip.length} letters.`); } },
      };
    },
  };

  // ---------- Ribbons ----------
  G.ribbons = {
    name: 'Ribbons', tint: 158, blurb: 'Words that wind about', art: ART.ribbons,
    levels: { easy: 'A small sheet', normal: 'Seven words or so', hard: 'A big sheet, and no word lengths' },
    how: '<p><span>Words about one thing wind through the letters: across, down, slanting, and round corners.</span></p><p><span>Slide your finger along a word. Or tap its letters one by one, and tap the last one again.</span></p><p><span>Every letter belongs to exactly one word, so the sheet fills up.</span></p>',
    ui(st, api){
      const top = h('', 'rb-top'), sheet = h('', 'rb-sheet'), list = h('', 'rb-list'); st.body.append(top, sheet, list); st.body.classList.add('rb'); let path = [], down = false, moved = false, cells = [], tappedLast = false;
      const HUES = [158, 338, 40, 205, 280, 18, 95, 240, 310];
      const v = () => api.view(), xy = c => [(c % v().W + 0.5) * 10, (Math.floor(c / v().W) + 0.5) * 10];
      const line = (cs, k, cls = '') => { const d = cs.map((c, i) => (i ? 'L' : 'M') + xy(c).join(' ')).join('') + (cs.length === 1 ? 'l.01 0' : ''); return `<path class="${cls} o" d="${d}" stroke="${hue(HUES[k % 9], 42, 50)}"/><path class="${cls}" d="${d}" stroke="${hue(HUES[k % 9], 76, 80)}"/>${cs.length > 2 ? `<path class="${cls} t" d="${d}"/>` : ''}`; };
      const draw = () => {
        const x = v(), used = new Map(); x.done.forEach((d, i) => d.c.forEach(c => used.set(c, i))); (x.rest || []).forEach(d => d.c.forEach(c => used.set(c, 9)));
        sheet.querySelector('svg').innerHTML = x.done.map((d, i) => line(d.c, i)).join('') + (x.rest || []).map((d, i) => line(d.c, x.done.length + i, 'ghost')).join('') + (path.length ? line(path, 3, 'live') : '');
        cells.forEach((b, c) => { b.classList.toggle('done', used.has(c)); b.classList.toggle('on', path.includes(c)); b.classList.toggle('tip', !!(x.tip && x.tip.includes(c))); });
      };
      const near = (a, b) => { const W = v().W; return Math.abs(a % W - b % W) <= 1 && Math.abs(Math.floor(a / W) - Math.floor(b / W)) <= 1; };
      const free = c => !v().done.some(d => d.c.includes(c));
      const word = () => path.map(c => v().grid[c]).join('');
      const say = () => { top.querySelector('.rb-now').textContent = path.length ? word().toUpperCase() : ''; };
      const step = c => { // onto a letter, or back along the way already gone
        if (!free(c)) return; const i = path.indexOf(c); if (i >= 0){ if (i === path.length - 2) path.pop(); } else if (!path.length || near(path[path.length - 1], c)){ path.push(c); P.note(1 + (path.length % 7), 0.03); } else if (!down) path = [c]; draw(); say(); };
      const cellAt = (e, tight) => { const r = sheet.getBoundingClientRect(), W = v().W, H = v().H, fx = (e.clientX - r.left) / r.width * W, fy = (e.clientY - r.top) / r.height * H, x = Math.floor(fx), y = Math.floor(fy); if (x < 0 || y < 0 || x >= W || y >= H) return -1; if (tight && Math.hypot(fx - x - 0.5, fy - y - 0.5) > 0.4) return -1; return y * W + x; }; // while sliding only near the middle of a letter, so slanting lines work
      async function done(){
        if (api.busy()) return; const cs = path.slice(), w = word(); path = []; if (cs.length < 3){ draw(); say(); return; }
        const r = await api.send({ do: 'trace', cells: cs }); draw(); say(); if (!r) return;
        if (r.out.bad){ M.sfx('meh'); st.shake(sheet); st.say(r.out.bad === 'other' ? `\u201c${w}\u201d is a word, but not one of these.` : `Not \u201c${w}\u201d. Keep looking.`); }
      }
      sheet.addEventListener('pointerdown', e => { if (v().over || api.busy() || st.carded()) return; e.preventDefault(); M.unlock(); const c = cellAt(e); if (c < 0 || !free(c)) return; try { sheet.setPointerCapture(e.pointerId); } catch (x) {} down = true; moved = false; tappedLast = path.length > 1 && path[path.length - 1] === c; if (path.length && !tappedLast && !near(path[path.length - 1], c)) path = []; if (!tappedLast) step(c); });
      sheet.addEventListener('pointermove', e => { if (!down) return; const c = cellAt(e, true); if (c < 0 || c === path[path.length - 1]) return; if (path.includes(c) && c !== path[path.length - 2]) return; moved = true; step(c); });
      const up = () => { if (!down) return; down = false; if (moved || tappedLast) done(); }; sheet.addEventListener('pointerup', up); sheet.addEventListener('pointercancel', () => { down = false; path = []; draw(); say(); });
      st.key = k => { if (k === 'Enter') done(); else if (k === 'Backspace' || k === 'Delete'){ path.pop(); draw(); say(); } };
      return {
        async show(x, out){
          if (!cells.length){ top.innerHTML = `<b>${esc(x.theme)}</b><i>${esc(x.clue)}</i><div class="rb-now" aria-live="polite"></div>`; sheet.style.setProperty('--w', x.W); sheet.style.setProperty('--hh', x.H); sheet.innerHTML = `<svg viewBox="0 0 ${x.W * 10} ${x.H * 10}" aria-hidden="true"></svg>`; cells = [...x.grid].map((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.tabIndex = -1; b.addEventListener('click', e => { if (e.detail === 0 && !x.over){ if (path[path.length - 1] === i) done(); else step(i); } }); sheet.appendChild(b); return b; }); }
          path = []; draw(); say();
          const sizes = x.level === 'hard' && x.mode === 'free' ? null : x.sizes;
          list.innerHTML = x.done.map((d, i) => `<span class="got" style="--k:${HUES[i % 9]}">${esc(d.w)}</span>`).join('') + (x.rest ? x.rest.map(d => `<span class="rest">${esc(d.w)}</span>`).join('') : sizes ? sizes.map(n => `<span class="un" aria-label="${n} letters">${'<i></i>'.repeat(n)}</span>`).join('') : x.over ? '' : `<span class="un num">${x.count - x.done.length} to find</span>`);
          list.querySelectorAll('.got').forEach(s => { const k = s.style.getPropertyValue('--k'); s.style.background = hue(k, 76, 86); s.style.borderColor = hue(k, 42, 50); });
          if (out && out.word){ for (let i = 0; i < 4; i++) setTimeout(() => P.note(3 + i, 0.05), i * 80); st.say(x.over ? 'Every ribbon is tied!' : pick([`\u201c${out.word}\u201d! Yes!`, `There it is: ${out.word}.`, `Found it! ${x.count - x.done.length} to go.`]), x.over ? 'love' : 'excited'); }
          else if (!out) st.say(x.over ? (x.over === 'won' ? 'All tied up.' : 'So that is where they were.') : x.done.length ? 'Welcome back! Where were we?' : `Find ${x.count} words. ${x.clue}${/[.?!]$/.test(x.clue) ? '' : '.'}`); else if (x.over === 'shown') st.say('So that is where they were. The next one is yours.');
        },
        async hint(){ const r = await api.send({ do: 'hint' }); if (!r) return; if (r.out.bad){ st.say('Slide along the marked letters.'); return; } P.note(6); st.say(r.view.tip.length > 1 ? 'There it is. Slide along it!' : `A word of ${r.view.tipLen} letters begins at the marked one.`); },
      };
    },
  };

  // ---------- Crossing Paths ----------
  G.crossing = {
    name: 'Crossing Paths', tint: 214, roomy: true, blurb: 'A pocket crossword', art: ART.crossing,
    levels: { easy: 'Small, with plain clues', normal: 'A cup of tea long', hard: 'Bigger, with sly clues' },
    how: '<p><span>Tap a square and type. Tap it again to turn between across and down.</span></p><p><span>A word that is right gets a dotted line under it.</span></p><p><span>The lamp fills in one letter. <b>Check</b> marks what is wrong.</span></p>',
    ui(st, api){
      const grid = h('', 'cr-grid'), clue = h('<button type="button" class="round" aria-label="Clue before">&#8249;</button><p></p><button type="button" class="round" aria-label="Next clue">&#8250;</button>', 'cr-clue'); st.body.append(grid); st.foot.append(clue); const keys = P.keys(st), extra = row(btn('Check', check), btn('All clues', all)); st.foot.append(extra); extra.classList.add('cr-extra');
      let cells = [], text = '', at = 0, cur = 0, timer = 0, sent = '', bad = new Set(), right = [];
      const v = () => api.view(), clues = () => v().clues, on = c => clues().map((q, i) => i).filter(i => clues()[i].at.includes(c)), set = (c, ch) => { text = text.slice(0, c) + ch + text.slice(c + 1); };
      const locked = c => v().given.includes(c) || right.some(i => clues()[i].at.includes(c));
      function draw(){ const q = clues()[cur], done = new Set(right.flatMap(i => clues()[i].at)); cells.forEach((b, c) => { if (!b) return; b.querySelector('b').textContent = text[c].trim(); b.classList.toggle('word', q.at.includes(c) && !v().over); b.classList.toggle('at', c === at && !v().over); b.classList.toggle('ok', done.has(c)); b.classList.toggle('given', v().given.includes(c)); b.classList.toggle('bad', bad.has(c)); }); clue.querySelector('p').innerHTML = `<b>${q.n} ${q.d === 'a' ? 'across' : 'down'}</b> ${esc(q.c)} <i>(${q.at.length})</i>`; }
      const go = (i, c) => { cur = (i + clues().length) % clues().length; const q = clues()[cur]; at = c != null ? c : q.at.find(x => text[x] === ' ') ?? q.at[0]; draw(); };
      clue.querySelector('p').onclick = () => { if (!st.carded()) all(); };
      const turn = d => { let i = cur; for (let k = 0; k < clues().length; k++){ i = (i + d + clues().length) % clues().length; if (clues()[i].at.some(x => text[x] === ' ')) break; } M.sfx('tap'); go(i); };
      [...clue.querySelectorAll('button')].forEach((b, i) => { b.onclick = () => turn(i ? 1 : -1); });
      const tap = c => { if (v().over) return; const l = on(c); M.sfx('step'); if (c === at && l.length > 1) go(l.find(i => i !== cur), c); else go(l.includes(cur) ? cur : l[0], c); };
      const send = async () => { clearTimeout(timer); timer = 0; if (text === sent || v().over) return null; sent = text; return api.send({ do: 'fill', text }); };
      async function check(){ await send(); const r = await api.send({ do: 'check' }); if (!r) return; bad = new Set(r.out.wrong); draw(); st.say(bad.size ? `${bad.size === 1 ? 'One letter is' : bad.size + ' letters are'} not right yet.` : text.trim().replace(/[. ]/g, '') ? 'So far, everything is right!' : 'Nothing to check yet.', bad.size ? null : 'happy'); }
      function all(){ const p = st.card({ title: 'All clues', html: `<div class="cr-all">${['a', 'd'].map(d => `<h3>${d === 'a' ? 'Across' : 'Down'}</h3>${clues().map((q, i) => q.d === d ? `<button type="button" class="${right.includes(i) ? 'ok' : ''}" data-i="${i}"><b>${q.n}</b><span>${esc(q.c)} <i>(${q.at.length})</i></span></button>` : '').join('')}`).join('')}</div>`, buttons: v().over ? [] : [['Check my letters', () => { st.uncard(); check(); }]] }); p.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { st.uncard(); if (!v().over) go(+b.dataset.i); }; }); }
      st.key = async k => {
        if (v().over) return; const q = clues()[cur], i = q.at.indexOf(at);
        if (k.startsWith('Arrow')){ const W = v().W, d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -W, ArrowDown: W }[k]; if (!d) return; const c = at + d; if ((Math.abs(d) === 1 && Math.floor(c / W) !== Math.floor(at / W)) || !cells[c]) return; const l = on(c), same = l.find(x => clues()[x].d === (Math.abs(d) === 1 ? 'a' : 'd')); go(l.includes(cur) ? cur : same != null ? same : l[0], c); return; }
        if (k === 'Enter' || k === ' '){ if (k === ' ') tap(at); else turn(1); return; }
        if (k === 'Backspace' || k === 'Delete'){ let c = at; if (text[c] === ' ' || locked(c)) c = q.at.slice(0, i).reverse().find(x => !locked(x)) ?? at; if (!locked(c)){ set(c, ' '); bad.delete(c); } at = c; M.sfx('step'); draw(); }
        else if (/^[a-z]$/.test(k)){ if (!locked(at)){ set(at, k); bad.delete(at); P.note(2 + (i % 5), 0.03); } const nx = q.at.slice(i + 1).find(x => text[x] === ' ') ?? q.at.find(x => text[x] === ' '); if (nx != null) at = nx; else if (q.at[i + 1] != null) at = q.at[i + 1]; draw(); }
        else return;
        clearTimeout(timer); if (on(at).concat(cur).some(j => clues()[j].at.every(c => text[c] !== ' ') && !right.includes(j))) send(); else timer = setTimeout(send, 1500);
      };
      return {
        async show(x, out){
          if (!cells.length){ grid.style.setProperty('--w', x.W); grid.style.setProperty('--hh', x.H); const num = new Map(); x.clues.forEach(q => num.set(q.at[0], q.n)); cells = [...x.shape].map((s, c) => { if (s === '.') return null; const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.innerHTML = `${num.has(c) ? `<i>${num.get(c)}</i>` : ''}<b></b>`; b.style.gridArea = `${Math.floor(c / x.W) + 1} / ${c % x.W + 1}`; b.onclick = () => { if (!st.carded()) tap(c); }; grid.appendChild(b); return b; }); text = sent = x.text; right = x.right; go(0); }
          const fresh = x.right.filter(i => !right.includes(i)); right = x.right;
          if (out && out.cell != null || x.over){ text = sent = x.text; if (out && out.cell != null) at = out.cell; } if (x.over) bad = new Set();
          draw(); clue.hidden = keys.el.hidden = !!x.over; extra.lastChild.hidden = false; extra.firstChild.hidden = !!x.over;
          if (fresh.length && out && !x.over){ for (let i = 0; i < 3; i++) setTimeout(() => P.note(4 + i, 0.05), i * 80); st.say(pick(['That one is right!', 'Yes!', 'It fits!', 'Exactly.']), 'excited'); if (!calm()) for (const i of fresh) clues()[i].at.forEach((c, k) => { cells[c].style.animationDelay = k * 45 + 'ms'; cells[c].classList.remove('hop'); void cells[c].offsetWidth; cells[c].classList.add('hop'); }); if (right.includes(cur)){ const n = clues().findIndex((q, i) => !right.includes(i)); if (n >= 0) go(n); } }
          else if (x.over) st.say(x.over === 'won' ? 'Every word in its place!' : 'So that is how it goes. The next one is yours.', out ? 'love' : null);
          else if (out && out.full) st.say('It is full, but something is not right yet. Check can show you.');
          else if (!out) st.say(x.text.trim().replace(/[. ]/g, '') ? 'Welcome back! Where were we?' : 'Start anywhere you like.');
        },
        async hint(){ await send(); const r = await api.send({ do: 'hint', cell: at }); if (!r) return; if (r.out.bad) st.say('There is nothing left to fill in!'); else if (!r.view.over){ P.note(6); st.say('There is a letter for you.'); } },
        left(){ clearTimeout(timer); if (text !== sent && !v().over){ sent = text; P.ask({ type: 'word-move', game: 'crossing', mode: v().mode, level: v().level, do: 'fill', text }); } },
      };
    },
  };

  // ---------- one game: its front page, and playing ----------
  const saved = id => { const w = P.state().words; return w && w.g && w.g[id] || {}; };
  const today = () => Z.dayOf(P.now()), dayName = () => new Date(P.now()).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  function lobby(id){
    const d = G[id], s = saved(id), st = P.stage({ id, title: d.name, sub: d.blurb, tint: d.tint, how: d.how }), day = s.day && s.day.day === today() ? s.day.how : null, k = s.streak || {}, run = k.last >= today() - 1 ? k.n : 0;
    st.body.classList.add('pz-lobby');
    const top = h(`<div class="pz-big" aria-hidden="true">${d.art}</div>`), daily = document.createElement('button'); daily.type = 'button'; daily.className = 'pz-daily' + (day === 'won' ? ' won' : '');
    daily.innerHTML = `<span><b>Puzzle of the day</b><small>${esc(dayName())}</small></span><em>${day === 'won' ? 'Solved ' + '\u2605'.repeat(s.day.stars) : day === 'shown' ? 'Seen' : day === 'on' ? 'Go on' : 'Play'}</em>`; daily.onclick = () => { M.unlock(); M.sfx('open'); play(id, 'day', 'normal'); };
    const free = h('<h3>Endless</h3><div class="pz-levels"></div>', 'pz-free'), box = free.querySelector('.pz-levels');
    for (const [l, name] of LEVELS){ const b = document.createElement('button'); b.type = 'button'; b.dataset.level = l; b.innerHTML = `<b>${name}</b><small>${esc(d.levels[l])}</small>${s.free && s.free[l] === 'on' ? '<em>Go on</em>' : ''}`; b.onclick = () => { M.unlock(); M.sfx('open'); play(id, 'free', l); }; box.appendChild(b); }
    const facts = [run > 1 ? `${run} days in a row` : '', k.best > 1 && k.best > run ? `best run ${k.best} days` : '', s.won ? `${s.won} solved` : '', s.stars ? `${s.stars} stars` : ''].filter(Boolean);
    st.body.append(top, daily, free); if (facts.length) st.body.append(h(esc(facts.join('  \u00b7  ')), 'pz-facts'));
    st.say(day === 'won' ? 'Today\u2019s is done. Another one, for fun?' : day === 'on' ? 'Today\u2019s puzzle is waiting for you.' : pick(['Shall we?', 'I will cheer for you.', 'Which one today?']));
    return st;
  }
  let opening = false;
  async function play(id, mode, level, fresh){
    if (opening) return; opening = true; const r = await P.ask({ type: 'word-open', game: id, mode, level, fresh: !!fresh }); opening = false; if (!r || !r.view) return;
    let view = r.view, busy = false; const d = G[id], name = LEVELS.find(l => l[0] === level)[1];
    let ui = null, sure = false;
    const how = d.how, st = P.stage({ id, tint: d.tint, roomy: d.roomy, title: d.name, sub: mode === 'day' ? 'Puzzle of the day' : `Endless, ${name.toLowerCase()} \u00b7 no. ${view.no}`, how, hint: () => { if (!busy && (!view.over || ui.after)) (ui.hint || (() => api.send({ do: 'hint' })))(); }, back: () => lobby(id) });
    const api = {
      view: () => view, busy: () => busy,
      async send(m){
        if (busy) return null; busy = true;
        const a = await P.ask(Object.assign({ type: 'word-move', game: id, mode, level }, m)); if (!st.alive()) return null; if (!a || !a.view){ busy = false; return null; }
        const was = view; view = a.view; busy = false; const shown = ui.show(view, a.out || {}, was); if (view.over && !was.over) ended(shown); else foot(); return a;
      },
    };
    const again = () => mode === 'day' ? ['Play endless', () => play(id, 'free', 'normal')] : ['Next puzzle', () => play(id, 'free', level, true)];
    function foot(){ let f = st.foot.querySelector('.pz-next'); if (view.over && !f){ const [l, g] = again(); f = row(btn(l, () => { M.sfx('open'); g(); }, 'primary'), btn('Other puzzles', () => st.close())); f.classList.add('pz-next'); st.foot.appendChild(f); } }
    async function ended(shown){
      await shown; if (!st.alive()) return; foot(); if (view.over !== 'won') return;
      M.sfx('sparkle'); if (st.pet && root.ZooVoice) root.ZooVoice.play(st.pet, 'happy', { wait: 0.3 }); confetti(st);
      await wait(calm() ? 500 : 1500); if (!st.alive()) return; const [l, g] = again(), left = P.left();
      st.card({ title: pick(['You did it!', 'Beautiful!', 'Solved!', 'Look at that!']), face: 'love', stars: view.stars, pay: view.paid, small: [view.mode === 'day' && view.streak > 1 ? `${view.streak} days in a row.` : '', view.paid ? '' : left > 0 ? '' : 'You have all of today\u2019s puzzle hearts. This one was for fun.'].filter(Boolean).join(' '), buttons: [[l, g, true], ...(ui.after ? [['Ride on', () => st.uncard()]] : []), ['Done', () => st.close()]] });
    }
    // "How to play" also has the way out: one press asks, the next one shows the answer
    const plain = st.how; st.how = then => { plain(then); const f = st.el.querySelector('.pz-over .pz-btns'); if (view.over) return; sure = false; const b = btn('Show me the answer', () => { if (!sure){ sure = true; b.textContent = 'Really show it?'; return; } st.uncard(); api.send({ do: 'show' }).then(r => { if (r && r.out.bad) st.say('Try one first!'); }); }); f.appendChild(b); };
    ui = d.ui(st, api); st.left = () => { if (ui.left) ui.left(); };
    ui.show(view, null, null); foot();
    if (r.first) st.how();
    return st;
  }
  // a little paper in the air; a few still pieces when movement is off
  function confetti(st){ if (calm()) return; const box = h('', 'pz-paper'); box.innerHTML = Array.from({ length: 26 }, (_, i) => `<i style="--x:${Math.round(Math.random() * 100)};--d:${(Math.random() * 0.500).toFixed(2)};--c:${[338, 45, 158, 205, 266][i % 5]};--t:${Math.round(Math.random() * 360)}"></i>`).join(''); st.el.appendChild(box); setTimeout(() => box.remove(), 3200); }

  const ids = ['bloom', 'baskets', 'crossing', 'ribbons', 'wheel', 'stones'];
  for (const id of ids) P.add({ id, name: G[id].name, blurb: G[id].blurb, icon: G[id].art, open: () => lobby(id), note(){ const s = saved(id), day = s.day && s.day.day === today() ? s.day.how : null; return day === 'won' ? 'Today: ' + '\u2605'.repeat(s.day.stars) : day === 'on' ? 'Go on' : 'New today'; } });
  P.words = { games: G, lobby, play };
})(typeof self !== 'undefined' ? self : this);
