// On the game page, in games the server runs: says whether this game can be watched and by how many, with a link to share
// and a way to stop it (server/watch.js). The game page passes on the server's {t:'watch'} and {t:'over'} messages.
;(function(){
  'use strict';
  let box = null,
  const LATE = 'People see it late, so nobody can help either of you.';
  function make(){
    const live = document.getElementById('rk-live'); if (!live) return null;
    box = document.createElement('div'); box.id = 'watch-box'; box.style.cssText = 'flex-basis:100%;width:100%'; box.hidden = true;
    box.innerHTML = '<p class="note" role="status" style="margin:6px 0"></p><div class="row"><button type="button" data-w="share"></button><button type="button" data-w="stop">Stop watchers</button></div>';
    live.append(box); return box;
  }
  async function copy(id, note){
    const url = location.origin + '/watch?g=' + encodeURIComponent(id);
    try { await navigator.clipboard.writeText(url); note.textContent = 'Watch link copied. ' + LATE; } catch (e) { note.textContent = url; }
  }
  function msg(m, send){
    if (!box && !make()) return;
    if (m.t === 'over'){ box.hidden = true; return; }
    if (m.t !== 'watch') return;
    const note = box.querySelector('p'), share = box.querySelector('[data-w=share]'), stop = box.querySelector('[data-w=stop]'), open = m.state === 'listed' || m.state === 'link';
    const n = m.n === 1 ? '1 person is watching.' : m.n ? m.n.toLocaleString() + ' people are watching.' : '';
    note.textContent = open ? (n || (m.state === 'listed' ? 'Anyone can watch this game.' : 'Anyone with the link can watch this game.')) + ' ' + LATE : 'Nobody can watch this game.';
    share.textContent = open ? 'Copy watch link' : 'Let people watch'; share.hidden = !open && (!m.canShare || (m.state === 'off' && !m.mine)); stop.hidden = !open;
    share.onclick = () => { send({ t: 'watch', on: true }); copy(m.id, note); };
    stop.onclick = () => send({ t: 'watch', on: false });
    box.hidden = false;
  }
  window.SquarelessWatchShare = { msg };
  if (window.SquarelessWatchLast) msg(...window.SquarelessWatchLast); // it came before this file did
})();
