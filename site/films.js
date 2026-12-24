// site/films.js: the Films page. Each film loads its files only when somebody asks, then plays full screen.
// Homecoming and Without End use their own players (the same files as Story mode); Why We Play and the short films use site/film-play.js.
// All of them are on one framework, site/film-video.js: video made ahead of time at 60 pictures a second, loaded whole before it starts.
;(function(root){
  'use strict';
  const script = u => new Promise((ok, no) => { const e = document.createElement('script'); e.src = root.C2V ? root.C2V(u) : u; e.onload = ok; e.onerror = no; document.head.append(e); });
  const PLAY = ['/film-video.js', '/film-play.js'];
  const FILES = { homecoming: ['/film-video.js', '/homecoming/men.js', '/homecoming/film.js', '/homecoming/player.js'], origins: ['/film-video.js', '/origins/places.js', '/origins/film.js', '/origins/player.js'],
    'why-we-play': PLAY.concat(['/engine/engine.js', '/engine/ai.js', '/films/why-we-play/game.js']) };
  const PLAYER = { homecoming: () => root.SqHomecoming, origins: () => root.SqOrigins };
  const SHORT = { crosswalk: 'Crosswalk', 'going-up': 'Going Up', 'opposite-colors': 'Opposite Colors', 'floor-rules': 'Floor Rules', 'end-of-the-line': 'End of the Line', sliders: 'Sliders' };
  const W = '/films/why-we-play/', SCENE = ['lesson', 'tournament', 'hospital'];
  const SPEC = k => k === 'why-we-play' ? {
      title: 'Why We Play', end: "It's just a nice moment.",
      steps: [{ video: W + 'part1' }, { game: 0 }, { video: W + 'part2' }, { game: 1 }, { video: W + 'part3' }, { game: 2 }, { video: W + 'part4' }],
      files: [{ img: W + 'board.jpg', key: 'board' }].concat(SCENE.map((s, i) => ({ img: W + 'backdrop-' + s + '.jpg', key: 'back' + i }))),
      game: (i, im) => root.SqWhyGame.create({ i, E: root.ChessTwoEngine, AI: root.ChessTwoAI, images: { board: im.board, backdrop: im['back' + i] } }),
      bed: i => W + 'bed-' + SCENE[i] + '.m4a' }
    : { title: SHORT[k], steps: [{ video: '/films/' + k + '/film' }] };
  const files = (k, got = files.got || (files.got = {})) => got[k] || (got[k] = (FILES[k] || PLAY).reduce((p, u) => p.then(() => script(u)), Promise.resolve()).catch(e => { got[k] = null; throw e; }));
  async function watch(k){
    try { await files(k); } catch (e) { if (root.C2) C2.toast('The film could not load. Try again in a moment.'); return; }
    if (PLAYER[k]){ const P = PLAYER[k](); if (P && !P.playing()) P.play(); return; }
    if (root.SqFilmPlay && !root.SqFilmPlay.playing()) root.SqFilmPlay.play(SPEC(k));
  }
  document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-film]'); if (b) files(b.dataset.film).catch(() => {}); }); // a head start, so the tap may still start the sound
  document.addEventListener('click', e => { const b = e.target.closest('[data-film]'); if (b) watch(b.dataset.film); });
})(window);
