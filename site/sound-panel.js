// site/sound-panel.js: music, sound effects and voices, each with its own switch and level. site.js puts it behind the
// Sound button of the top bar; the game page puts the same three rows in its side panel. It holds no settings itself:
// site/music.js, site/sfx.js and site/voices.js remember their own and say 'squareless-audio' when one changes.
// window.SquarelessSoundPanel.mount(element) fills an element with the rows; .button(button) opens them under a button.
;(function(root){
  'use strict';
  var CSS = '.snd{display:grid;gap:12px;min-width:0}.snd-row{display:grid;grid-template-columns:64px 1fr 44px;gap:10px;align-items:center;font-size:14px}.snd-row input{width:100%;min-width:0;margin:0;accent-color:#c4952b;height:28px;background:transparent;box-shadow:none;border:0;padding:0}'
    + '.snd-row button{font:inherit;font-size:13px;padding:5px 0;width:44px;border-radius:8px;border:1px solid #ffffff2b;background:transparent;color:inherit;cursor:pointer}.snd-row button[aria-pressed="true"]{border-color:#c4952b;color:#e8c878}.snd-row.off input{opacity:.35}'
    + '.snd-pop{position:absolute;z-index:70;width:min(300px,calc(100vw - 24px));box-sizing:border-box;padding:16px;border-radius:12px;background:#15201c;color:#f2eee2;border:1px solid #ffffff22;box-shadow:0 14px 40px #0009}';
  var ROWS = [['Music', function(){ return root.SquarelessMusic; }], ['Sounds', function(){ var S = root.SquarelessSfx; return S && { on: function(){ return !S.muted(); }, setOn: function(v){ S.setMuted(!v); }, volume: S.volume, setVolume: S.setVolume }; }], ['Voices', function(){ return root.SquarelessVoices; }]];
  function mount(el){
    var d = root.document; if (!el || el.querySelector('.snd')) return;
    if (!d.getElementById('snd-css')){ var st = d.createElement('style'); st.id = 'snd-css'; st.textContent = CSS; d.head.appendChild(st); }
    var box = d.createElement('div'); box.className = 'snd'; el.appendChild(box);
    var rows = ROWS.map(function(R){
      var r = d.createElement('div'); r.className = 'snd-row';
      r.innerHTML = '<span>' + R[0] + '</span><input type="range" min="0" max="100" step="5" aria-label="' + R[0] + ' volume"><button type="button" aria-label="' + R[0] + '"></button>'; box.appendChild(r);
      var i = r.querySelector('input'), b = r.querySelector('button');
      i.addEventListener('input', function(){ var m = R[1](); if (!m) return; m.setVolume(i.value / 100); if (+i.value && !m.on()) m.setOn(true); show(); });
      i.addEventListener('change', function(){ if (R[0] === 'Sounds' && root.SquarelessSfx) root.SquarelessSfx.play('land'); });
      b.addEventListener('click', function(){ var m = R[1](); if (m) m.setOn(!(m.on() && m.volume() > 0)); show(); });
      function show(){ var m = R[1](); r.hidden = !m; if (!m) return; var on = m.on() && m.volume() > 0; if (d.activeElement !== i) i.value = Math.round(m.volume() * 100); r.classList.toggle('off', !on); b.textContent = on ? 'On' : 'Off'; b.setAttribute('aria-pressed', String(on)); }
      return show;
    });
    var all = function(){ rows.forEach(function(f){ f(); }); }; all(); root.addEventListener('squareless-audio', all); return all;
  }
  function button(b){
    var d = root.document, pop = null;
    function shut(){ if (pop){ pop.remove(); pop = null; b.setAttribute('aria-expanded', 'false'); } }
    b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', function(){
      if (pop) return shut();
      pop = d.createElement('div'); pop.className = 'snd-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Sound settings'); d.body.appendChild(pop); mount(pop);
      var r = b.getBoundingClientRect(), w = pop.offsetWidth; pop.style.top = r.bottom + root.scrollY + 8 + 'px'; pop.style.left = Math.max(12, Math.min(r.right - w, d.documentElement.clientWidth - w - 12)) + 'px';
      b.setAttribute('aria-expanded', 'true'); var f = pop.querySelector('button'); if (f) f.focus({ preventScroll: true });
    });
    d.addEventListener('click', function(e){ if (pop && !pop.contains(e.target) && !b.contains(e.target)) shut(); });
    d.addEventListener('keydown', function(e){ if (pop && e.key === 'Escape'){ shut(); b.focus(); } });
  }
  root.SquarelessSoundPanel = { mount: mount, button: button };
})(typeof window !== 'undefined' ? window : globalThis);
