// A quiet moment by the roses: the animal beside a rose bush, petals coming down now and then, a slow breath in the light.
// Reached from the Talk page (zoo/talk-ui.js). It asks for nothing, counts nothing and has no end; she leaves when she likes.
//   ZooRoses.show(box, {picture: element, name, back()})
(function (root){
  'use strict';
  const W = root.ZooSim.TK.W.ROSES.moment;
  const rose = (x, y, r, h, i) => `<g class="ros" style="--d:${(i * 0.7) % 4}s" transform="translate(${x} ${y})"><circle r="${r}" fill="hsl(${h} 72% 66%)" stroke="hsl(${h} 50% 48%)" stroke-width="1.6"/>
    <path d="M${-r * .72} ${-r * .1}a${r * .74} ${r * .74} 0 0 1 ${r * 1.44} 0a${r * .72} ${r * .6} 0 0 1 ${-r * 1.44} 0z" fill="hsl(${h} 78% 74%)"/><path d="M${-r * .4} ${-r * .12}q${r * .1} ${-r * .52} ${r * .46} ${-r * .4}q${r * .5} ${r * .16} ${r * .24} ${r * .52}q${-r * .4} ${r * .32} ${-r * .62} ${-r * .04}q0 ${-r * .3} ${r * .3} ${-r * .26}" fill="none" stroke="hsl(${h} 55% 50%)" stroke-width="1.7" stroke-linecap="round"/><ellipse cx="${-r * .4}" cy="${-r * .5}" rx="${r * .24}" ry="${r * .14}" fill="#fff" opacity=".5" transform="rotate(-30)"/></g>`;
  const SPOTS = [[58, 92, 17, 345], [98, 66, 19, 338], [142, 84, 17, 350], [78, 126, 16, 334], [122, 118, 20, 346], [164, 126, 15, 340], [46, 142, 13, 350], [104, 158, 15, 338], [148, 164, 14, 346]];
  function bush(){
    const leaf = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0q9 -10 22 0q-13 10 -22 0z" fill="#5cae6c" stroke="#3a8250" stroke-width="1.4"/><path d="M3 0h14" stroke="#3a8250" stroke-width="1"/></g>`;
    return `<svg viewBox="0 0 210 210" aria-hidden="true"><ellipse cx="105" cy="196" rx="82" ry="9" fill="#4a354022"/><path d="M105 196c-52 2 -82 -20 -80 -54c-6 -38 18 -52 32 -58c10 -36 58 -44 78 -18c32 -4 52 24 46 52c12 42 -20 80 -76 78z" fill="#7cc58a" stroke="#3f8f57" stroke-width="2.4"/><path d="M40 150c6 26 34 38 66 38c36 0 62 -16 66 -46c-20 22 -44 30 -70 28c-28 0 -48 -6 -62 -20z" fill="#55a467" opacity=".55"/>
      ${[[30, 116, -30], [66, 56, -60], [126, 48, -20], [172, 96, 20], [60, 176, 10], [122, 190, -10], [176, 146, 40], [84, 96, 30], [120, 142, 70]].map(l => leaf(...l)).join('')}${SPOTS.map((s, i) => rose(...s, i)).join('')}</svg>`;
  }
  root.ZooRoses = { bush, show(box, o){
    const calm = root.ZooSettings.calm(); box.innerHTML = `<div class="roses"><div class="roses-sun" aria-hidden="true"></div><div class="roses-bush">${bush()}</div><div class="roses-pet"></div><div class="roses-fall" aria-hidden="true">${calm ? '' : Array.from({ length: 7 }, (_, i) => `<i style="--x:${8 + i * 13}%;--t:${11 + i % 3 * 3}s;--w:${-i * 2.3}s"></i>`).join('')}</div></div><p class="roses-say" role="status" aria-live="polite"></p><button class="btn roses-back" type="button">Back to our chat</button>`;
    box.querySelector('.roses-pet').append(o.picture); box.querySelector('.roses-back').onclick = o.back;
    const say = box.querySelector('.roses-say'); let i = 0; const next = () => { if (!say.isConnected) return; if (!root.document.hidden){ say.classList.remove('in'); void say.offsetWidth; say.textContent = W[i]; say.classList.add('in'); i = i + 1 < W.length ? i + 1 : 1; } setTimeout(next, 6000); }; next();
  } };
})(window);
