// site/films.js: the Films page. Each film loads its files only when somebody asks (the same files and the same framework as Story mode:
// site/film-video.js, then the film and its player), then plays full screen.
;(function(root){
  'use strict';
  const script = u => new Promise((ok, no) => { const e = document.createElement('script'); e.src = root.C2V ? root.C2V(u) : u; e.onload = ok; e.onerror = no; document.head.append(e); });
  const FILES = { homecoming: ['/film-video.js', '/homecoming/men.js', '/homecoming/film.js', '/homecoming/player.js'], origins: ['/film-video.js', '/origins/places.js', '/origins/film.js', '/origins/player.js'] };
  const PLAYER = { homecoming: () => root.SqHomecoming, origins: () => root.SqOrigins }, got = {};
  const files = k => got[k] || (got[k] = FILES[k].reduce((p, u) => p.then(() => script(u)), Promise.resolve()).catch(e => { got[k] = null; throw e; }));
  async function watch(k){ try { await files(k); } catch (e) { if (root.C2) C2.toast('The film could not load. Try again in a moment.'); return; } const P = PLAYER[k](); if (P && !P.playing()) P.play(); }
  document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-film]'); if (b) files(b.dataset.film).catch(() => {}); }); // a head start, so the tap may still start the sound
  document.addEventListener('click', e => { const b = e.target.closest('[data-film]'); if (b) watch(b.dataset.film); });
})(window);
