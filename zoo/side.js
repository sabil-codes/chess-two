// Things to do: one button in the yard, and behind it a drawer with all that used to lie round the edges of the zoo: games,
// wishes, photos, the cupboard, the doctor, decorating outdoors, the holiday. Each file still makes its own button and keeps
// its id; this one collects them. A new button joins by having the class home-only and lying right in the body.
//   ZooSide.attach(tools)   once, from game.js      ZooSide.sync()   after every answer from the server
//   ZooSide.where('#miniOpen')   that button while the drawer is open, else the one that opens it: for a pointing hand
(function (root){
  'use strict';
  const D = {}, $ = q => document.querySelector(q), ORDER = ['miniOpen', 'wishBtn', 'photoOpen', 'thOpen', 'docOpen', 'outBtn', 'festBtn'];
  let G = null, btn = null, box = null;
  D.attach = function (tools){
    G = tools; btn = document.createElement('button'); btn.type = 'button'; btn.id = 'sideBtn'; btn.className = 'side-btn'; btn.innerHTML = '<span>Things to do</span><i aria-hidden="true">&#9662;</i><em class="dot" hidden></em>'; btn.setAttribute('aria-controls', 'side');
    box = document.createElement('div'); box.id = 'side'; box.hidden = true; document.body.append(btn, box);
    btn.onclick = () => { root.ZooMusic.unlock(); root.ZooMusic.sfx('tap'); D.open(box.hidden); };
    box.addEventListener('click', e => { if (e.target.closest('button')) D.open(false); }); // it has done its work
    $('#world').addEventListener('pointerdown', () => D.open(false)); root.addEventListener('keydown', e => { if (e.key === 'Escape') D.open(false); });
    D.sync(); D.open(false);
  };
  D.open = function (yes){ if (!box) return; if (yes) D.sync(); box.hidden = !yes; btn.classList.toggle('on', !!yes); btn.setAttribute('aria-expanded', String(!!yes)); };
  D.isOpen = () => !!box && !box.hidden;
  D.sync = function (){
    if (!box) return; const late = [...document.querySelectorAll('body > button.home-only')].filter(b => !ORDER.includes(b.id));
    for (const b of ORDER.map(id => document.getElementById(id)).concat(late)) if (b && b.parentNode !== box) box.append(b);
    const s = G.state(), f = s && s.fest; btn.querySelector('.dot').hidden = !(s && (s.asks && s.asks.list || []).some(w => !w.done) || f && !f.done && $('#festBtn') && !$('#festBtn').hidden);
  };
  D.where = q => D.isOpen() ? q : '#sideBtn';
  root.ZooSide = D;
})(window);
