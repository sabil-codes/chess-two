// Training on your own games: the checkmates and captures you passed by (SquarelessRecord.study), as positions to solve.
// A solved one comes back after 1, 3, 7 and 21 days, then it is done. Everything is kept on this device ('squareless-train').
//   {seen: {game key: 1}, drills: [{id, pos, params?, kind: 'missed'|'chance', size, a: {i, x, y}, san, played, k, key, vs, date, level, due}]}
(function(root, make){
  const T = make(); if (typeof module === 'object' && module.exports) module.exports = T; else { root.SquarelessTrain = T; root.addEventListener('DOMContentLoaded', () => root.C2.ready(T.page)); }
})(typeof self !== 'undefined' ? self : this, function(){
'use strict';
const DAY = 864e5, WAIT = [1, 3, 7, 21], KEEP = 150;

// how a launch played in a drill's position turned out. g: the game after it came to rest, before: a copy from before
function judge(E, P, R, d, before, g, i){
  const side = before.st.turn;
  if (g.st.over === side) return { ok: true, mate: true };
  if (d.kind === 'missed') return { ok: false, text: g.kingThreat(R.other(side)) ? 'Check, but the king gets out.' : 'That isn\u2019t checkmate.' };
  const won = R.wonBy(E, P, before, g, i, d.params);
  if (won >= 2) return { ok: true, won };
  return { ok: false, text: before.pieces.some((q, k) => q.alive && q.side !== side && !g.pieces[k].alive) ? 'That takes something, but it costs about as much.' : 'That wins nothing right away.' };
}
// the drills in one studied game for the side(s) that count as "me". Each is played once more from its short form, so a
// position that lost something in rounding is dropped instead of being asked.
function drillsOf(E, P, R, rec, moments, me, about){
  const out = [], plain = JSON.stringify(E.cleanParams({ timing: 'turns' })), odd = JSON.stringify(rec.params) !== plain;
  for (const m of moments){
    if ((m.kind !== 'missed' && m.kind !== 'chance') || (me && m.side !== me)) continue;
    const at = Object.assign({}, rec.pos[m.k], { turn: m.side }), pos = R.posText(at), i = at.pieces.slice(0, m.launch.i).filter(p => p[4]).length;
    const d = Object.assign({ id: about.key + ':' + m.k, pos, kind: m.kind, size: m.size || 0, a: { i, x: m.launch.x, y: m.launch.y }, san: m.launch.san, played: m.played, k: m.k, level: 0, due: 0 }, about);
    if (odd) d.params = rec.params;
    const g = R.gameAt(E, P, R.parsePos(pos), d.params), was = P.cloneGame(E, g);
    if (!P.play(E, g, m.side, d.a).ok) continue; P.runToRest(E, g);
    if (judge(E, P, R, d, was, g, i).ok) out.push(d);
  }
  return out;
}
// after an answer: right the first time moves it on, a miss brings it back tomorrow from the start
function mark(d, right, now){ d.level = right ? d.level + 1 : 0; d.due = d.level > WAIT.length ? Infinity : now + WAIT[Math.max(0, d.level - 1)] * DAY; d.done = d.level > WAIT.length; if (d.done) d.due = 0; }
const ready = (list, now) => list.filter(d => !d.done && d.due <= now).sort((a, b) => a.due - b.due || (b.kind === 'missed') - (a.kind === 'missed') || b.size - a.size);

function page(user){
  const C2 = window.C2, E = window.ChessTwoEngine, P = window.ChessTwoPuzzles, R = window.SquarelessRecord, $ = id => document.getElementById(id), esc = C2.esc, KEY = 'squareless-train' + (user ? ':' + user.username : '');
  let S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S || !Array.isArray(S.drills) || !S.seen) S = { seen: {}, drills: [] };
  S.drills = S.drills.filter(d => d && R.parsePos(d.pos) && d.a);
  const save = () => { if (S.drills.length > KEEP) S.drills = S.drills.filter(d => !d.done).slice(-KEEP); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const local = () => { try { const l = JSON.parse(localStorage.getItem('squareless-games') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  let cur = null, before = null, turn = 0, tried = false, over = false, hints = 0, kind = 'all', scanning = true, looked = 0, right = 0;

  $('root').innerHTML = `<div class="rx"><div><div class="rx-board"><canvas id="board" aria-label="Board"></canvas></div><p class="rx-say" id="say" aria-live="polite"></p></div>
    <div class="rx-side"><div class="card stack" id="ask" style="--gap:12px"></div>
      <div class="card stack" style="--gap:10px"><div class="seg" id="kinds"><button data-k="all">All</button><button data-k="missed">Checkmates</button><button data-k="chance">Captures</button></div><p class="hint" id="count" style="margin:0"></p><div class="rx-prog" id="prog" style="margin:0"><i></i></div></div></div></div>`;
  const B = window.PuzzleBoard($('board'), { E, P, kits: window.ChessTwoKits, kitId: 'classic', onRelease: s => s.error ? say(s.error + '.') : go({ i: s.i, x: s.x, y: s.y }) });
  const say = t => { $('say').textContent = t || ''; }, pool = () => ready(S.drills.filter(d => kind === 'all' || d.kind === kind), Date.now());

  function count(){
    const n = pool().length, later = S.drills.filter(d => !d.done && d.due > Date.now()).length, done = S.drills.filter(d => d.done).length;
    $('count').textContent = `${n} to solve now${later ? `, ${later} coming back later` : ''}${done ? `, ${done} learned` : ''}.${right ? ` ${right} solved this visit.` : ''}${scanning ? ' Looking through your games\u2026' : ''}`;
    $('prog').hidden = !scanning; for (const b of $('kinds').children) b.setAttribute('aria-pressed', String(b.dataset.k === kind));
  }
  function review(d){ // where the game can still be seen
    if (d.key[0] === 's') return `/review?id=${encodeURIComponent(d.key.slice(1))}&m=${d.k}`;
    const n = local().findIndex(g => 'l' + g.date === d.key); return n < 0 ? '' : `/review?local=${n}&m=${d.k}`;
  }
  function set(){ turn++; over = false; const p = R.parsePos(cur.pos); B.flip = p.turn === 'b'; B.sides = p.turn; const g = R.gameAt(E, P, p, cur.params); before = P.cloneGame(E, g); B.show(g); }
  function ask(){
    const p = R.parsePos(cur.pos).turn, when = cur.date ? new Date(cur.date).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : '', link = review(cur);
    $('ask').innerHTML = `<h3 style="margin:0">${R.SIDE[p]} to launch</h3><p style="margin:0">Against ${esc(cur.vs)}${when ? ' on ' + esc(when) : ''}, ${esc(cur.played)} was played here. There was a checkmate or a piece to win. Find it.</p>${hints ? `<p style="margin:0;color:var(--brass-2)">${cur.kind === 'missed' ? 'It is checkmate in one.' : 'A piece can be won.'}${hints > 1 ? ` Use the ${R.NAME[B.game.pieces[cur.a.i] ? before.pieces[cur.a.i].type : 'p']}.` : ''}</p>` : ''}
      <div class="rx-acts"><button class="btn sm" id="t-hint"${hints > 1 ? ' disabled' : ''}>Hint</button><button class="btn sm" id="t-show">Show me</button><button class="btn ghost sm" id="t-skip">Later</button></div>
      <div class="rx-acts">${link ? `<a class="btn ghost sm" href="${link}">See the game</a>` : ''}<a class="btn ghost sm" href="/analysis?pos=${cur.pos}">Analysis board</a></div>`;
    $('t-hint').onclick = () => { if (over) return; hints++; if (hints > 1){ tried = true; B.light = cur.a.i; B.wake(); } ask(); };
    $('t-show').onclick = () => { if (B.busy || over) return; tried = true; set(); go(cur.a, true); };
    $('t-skip').onclick = () => { if (B.busy) return; if (!over) cur.due = Date.now() + DAY; save(); next(); };
  }
  function solved(text){
    over = true; B.sides = ''; mark(cur, !tried, Date.now()); if (!tried) right++; save(); count();
    say(text); const b = $('ask'), left = pool().length;
    b.querySelector('.rx-acts').innerHTML = `<button class="btn sm primary" id="t-next">${left ? 'Next position' : 'Finish'}</button>`; $('t-next').onclick = next;
    b.querySelector('p').textContent = cur.done ? 'Solved every time it came back. This one is learned.' : `It comes back in ${WAIT[Math.max(0, cur.level - 1)] === 1 ? 'a day' : WAIT[cur.level - 1] + ' days'}.`;
  }
  async function go(m, shown){
    if (over || B.busy || !cur) return; const mine = turn, r = await B.play(before.st.turn, m); if (mine !== turn) return;
    if (!r.ok) return say(r.error);
    const v = judge(E, P, R, cur, before, B.game, m.i);
    if (v.ok) return solved(shown ? `${cur.san}${v.mate ? ' is checkmate.' : ' wins material.'}` : v.mate ? 'Checkmate. That was there in your game.' : cur.san && v.won < cur.size ? `That wins something. ${cur.san} won more.` : 'Yes. That wins material.');
    tried = true; over = true; say(v.text + ' Try again.'); setTimeout(() => { if (mine === turn) set(); }, 1500);
  }
  function next(){
    cur = pool()[0] || null; tried = false; hints = 0; count();
    if (cur){ set(); ask(); return say('Drag a piece, then let go to launch.'); }
    turn++; B.flip = false; B.sides = ''; B.show(R.gameAt(E, P, R.startPos())); say('');
    const later = S.drills.filter(d => !d.done && d.due > Date.now()).sort((a, b) => a.due - b.due)[0];
    $('ask').innerHTML = scanning ? '<h3 style="margin:0">Looking through your games</h3><p style="margin:0">The first position appears here as soon as one is found.</p>'
      : later || S.drills.length ? `<h3 style="margin:0">Nothing left ${kind === 'all' ? '' : 'of this kind '}for now</h3><p style="margin:0">${later ? `The next one comes back on ${new Date(later.due).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}. ` : ''}New games add new positions.</p><div class="rx-acts"><a class="btn sm" href="/play">Play</a><a class="btn sm" href="/puzzles">Puzzles</a></div>`
      : looked ? '<h3 style="margin:0">Nothing to train on yet</h3><p style="margin:0">No checkmate in one or free piece was passed by in your recent turn-based games. Puzzles are the next step.</p><div class="rx-acts"><a class="btn sm" href="/puzzles">Puzzles</a><a class="btn sm" href="/play">Play</a></div>'
      : '<h3 style="margin:0">Play a game first</h3><p style="margin:0">Finish a turn-based game, against the computer or a person, and what you passed by shows up here.</p><div class="rx-acts"><a class="btn sm primary" href="/play">Play</a><a class="btn sm" href="/learn">Strategy guide</a></div>';
  }
  $('kinds').onclick = e => { const b = e.target.closest('[data-k]'); if (!b || B.busy) return; kind = b.dataset.k; next(); };

  // ---------- finding positions: the newest games first, in slices so the page never stops ----------
  const breath = () => new Promise(f => setTimeout(f, 0));
  async function scan(){
    const todo = local().filter(g => g && g.date).map(g => ({ key: 'l' + g.date, me: g.pvp ? null : g.me || 'w', date: g.date, load: async () => R.fromLocal(E, P, g) }));
    if (user) try {
      const u = await C2.api('/api/users/' + encodeURIComponent(user.username));
      for (const g of u.games) if (g.mode === 'turns' && g.reviewable) todo.push({ key: 's' + g.id, me: g.white.username.toLowerCase() === user.username.toLowerCase() ? 'w' : 'b', date: g.ended_at, load: async () => R.fromServer(E, P, await C2.api('/api/games/' + g.id)) });
    } catch (e) { /* the games on this device still count */ }
    todo.sort((a, b) => b.date - a.date); const list = todo.slice(0, 40), bar = $('prog').firstElementChild;
    for (let n = 0; n < list.length; n++){
      const t = list[n]; looked++; if (S.seen[t.key]) continue;
      try {
        const rec = await t.load(), it = R.study(E, P, rec); let r, from = performance.now();
        for (;;){ r = it.next(); if (r.done) break; if (performance.now() - from > 12){ if (r.value) bar.style.width = (n + r.value.done) / list.length * 100 + '%'; await breath(); from = performance.now(); } }
        const foe = t.me ? (t.me === 'w' ? rec.black : rec.white).name : `${rec.white.name} and ${rec.black.name}`, have = new Set(S.drills.map(d => d.id));
        S.drills.push(...drillsOf(E, P, R, rec, r.value.moments, t.me, { key: t.key, vs: String(foe || 'an opponent').slice(0, 40), date: t.date }).filter(d => !have.has(d.id))); S.seen[t.key] = 1;
      } catch (e) { console.warn('training: skipped a game,', e.message); } // tried again next time
      save(); count(); if (!cur) next(); await breath();
    }
    const keep = new Set(todo.map(t => t.key)); for (const k of Object.keys(S.seen)) if (!keep.has(k)) delete S.seen[k];
    scanning = false; save(); count(); if (!cur) next();
  }
  next(); scan();
}
return { judge, drillsOf, mark, ready, page, WAIT };
});
