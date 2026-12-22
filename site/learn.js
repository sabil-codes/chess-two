// The strategy guide's page: the lessons of site/lessons.js, each with a real board. Solved ones are remembered on this device.
addEventListener('DOMContentLoaded', () => C2.ready(() => {
  'use strict';
  const E = window.ChessTwoEngine, P = window.ChessTwoPuzzles, R = window.SquarelessRecord, K = window.ChessTwoKits, L = window.SquarelessLessons, esc = C2.esc, KEY = 'squareless-lessons';
  let done = []; try { done = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(done)) done = []; } catch (e) { done = []; }
  document.getElementById('root').innerHTML = `<div class="gd"><nav class="gd-nav" aria-label="Lessons">${L.LESSONS.map(l => l.group ? `<b>${esc(l.group)}</b>` : `<a href="#${l.id}" data-nav="${l.id}">${esc(l.title)}</a>`).join('')}</nav><div>${L.list.map(l => `<section class="gd-l" id="${l.id}"${l.pieces ? '' : ' style="grid-template-columns:minmax(0,1fr)"'}><div>
      <h3>${esc(l.title)}</h3>${l.text.map(t => `<p>${esc(t)}</p>`).join('')}${l.pieces ? `<p class="task">${esc(l.task)}</p><p class="out" aria-live="polite">Drag a white piece, then let go to launch.</p>
      <div class="rx-acts"><button class="btn sm" data-a="again">Start again</button><button class="btn ghost sm" data-a="show">Show me</button><a class="btn ghost sm" href="/analysis?pos=${R.posText(L.position(l))}">Open on the analysis board</a></div>` : ''}</div>
      ${l.pieces ? '<div class="rx-board"><canvas aria-label="Board"></canvas></div>' : ''}</section>`).join('')}
      <section class="gd-l" style="grid-template-columns:minmax(0,1fr)"><div><h3>Keep going</h3><p>Puzzles use everything here, and a review shows you where it came up in your own games.</p><div class="rx-acts"><a class="btn primary" href="/puzzles">Puzzles</a><a class="btn" href="/train">Train on your own games</a><a class="btn" href="/review">Review a game</a><a class="btn" href="/analysis">Analysis board</a></div></div></section></div></div>`;
  const mark = () => { for (const a of document.querySelectorAll('[data-nav]')) a.classList.toggle('done', done.includes(a.dataset.nav)); };
  mark();

  function lesson(l, box){
    const out = box.querySelector('.out'), say = (t, c) => { out.textContent = t; out.className = 'out' + (c ? ' ' + c : ''); };
    let over = false, turn = 0;
    const B = window.PuzzleBoard(box.querySelector('canvas'), { E, P, kits: K, kitId: 'classic', onRelease: s => { if (s.error) return say(s.error + '.', 'bad'); go({ i: s.i, x: s.x, y: s.y }); } });
    const reset = () => { turn++; over = false; B.sides = 'w'; B.show(R.gameAt(E, P, L.position(l))); };
    async function go(m, shown){
      if (over || B.busy) return; const mine = turn, was = B.game.pieces.map(p => p.alive), type = B.game.pieces[m.i].type, r = await B.play('w', m); if (mine !== turn) return;
      if (!r.ok) return say(r.error, 'bad');
      over = true; B.sides = ''; const v = L.judge(R, l, B.game, m.i, was, type);
      if (v.ok){ say((shown ? '' : 'Yes. ') + l.why, 'good'); if (!shown && !done.includes(l.id)){ done.push(l.id); try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {} mark(); } }
      else { say(v.text + ' Try again.', 'bad'); setTimeout(() => { if (mine === turn) reset(); }, 1500); }
    }
    box.querySelector('[data-a=again]').onclick = () => { if (B.busy) return; reset(); say('Drag a white piece, then let go to launch.'); };
    box.querySelector('[data-a=show]').onclick = () => { if (B.busy) return; reset(); go(l.answer, true); };
    reset();
  }
  // a board is made when its lesson is about to be seen
  const map = new Map(L.list.filter(l => l.pieces).map(l => [document.getElementById(l.id), l])), io = window.IntersectionObserver && new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting){ io.unobserve(e.target); lesson(map.get(e.target), e.target); } }, { rootMargin: '300px' });
  for (const [box, l] of map) if (io) io.observe(box); else lesson(l, box);
  if (location.hash){ const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
}));
