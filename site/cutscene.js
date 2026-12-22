// site/cutscene.js: the story's animated cutscenes. A chapter's scenes play full screen like a short animated comic:
// each scene's still (made overnight with Imagination Studio, site/art/scenes/<scene id>) slowly pans and zooms over a
// blurred far layer that drifts the other way (parallax), the speaker pops in from the side (their pose picture, or their
// portrait), each line types out in a caption box and is spoken in its character's voice, with a music cue under it.
// Without a scene's picture it falls back to the chapter banner, then to a lit stage with floating pucks, so it always plays.
// window.SquarelessCutscene.play({ title, era, label, scenes: [{ id, lines: [{who, text}] }], music, art(id) -> url | '',
//   nameOf(who) -> name, speak(who, text) -> Promise, onDone }) ; .playing() ; .stop()
;(function(root){
  'use strict';
  var CSS = '\
.cs{position:fixed;inset:0;z-index:90;background:#05070b;overflow:hidden;color:#f4efe2;font-family:inherit;user-select:none;-webkit-user-select:none}\
.cs[hidden]{display:none}\
.cs .far,.cs .near{position:absolute;inset:-8%;background-size:cover;background-position:center;will-change:transform}\
.cs .far{filter:blur(14px) brightness(.55) saturate(1.2);transform:scale(1.15)}\
.cs .near{inset:0;transition:opacity .7s ease}\
.cs .near.fallback{background:radial-gradient(60% 50% at 50% 45%,#2b3d5c,#0b1220 70%,#05070b)}\
.cs .pucks{position:absolute;inset:0;pointer-events:none}\
.cs .pucks i{position:absolute;bottom:-60px;width:var(--s);height:var(--s);border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff8,#0000 55%),var(--c);\
  box-shadow:0 6px 14px #0007;animation:csrise var(--d) linear infinite;animation-delay:var(--w);opacity:.75}\
@keyframes csrise{to{transform:translateY(-120vh) rotate(260deg)}}\
.cs .vig{position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 45%,transparent 55%,#000c);pointer-events:none}\
.cs .bar{position:absolute;left:0;right:0;height:9vh;background:#000;z-index:3;transition:transform .8s cubic-bezier(.2,.8,.2,1)}\
.cs .bar.t{top:0;transform:translateY(-100%)} .cs .bar.b{bottom:0;transform:translateY(100%)}\
.cs.on .bar{transform:none}\
.cs .who{position:absolute;bottom:9vh;height:68vh;max-width:46vw;z-index:2;opacity:0;transform:translateX(30vw) scale(.92);\
  transition:transform .55s cubic-bezier(.3,1.45,.5,1),opacity .35s ease;filter:drop-shadow(0 18px 30px #000a)}\
.cs .who.l{left:2vw;transform:translateX(-30vw) scale(.92)} .cs .who.r{right:2vw}\
.cs .who.in{opacity:1;transform:none;animation:csbob 3.2s ease-in-out .6s infinite}\
@keyframes csbob{50%{transform:translateY(-1.2vh)}}\
.cs .who img,.cs .who canvas{height:100%;width:auto;display:block;border-radius:18px}\
.cs .cap{position:absolute;left:50%;bottom:calc(9vh + 18px);transform:translateX(-50%);width:min(880px,92vw);z-index:4;\
  background:linear-gradient(180deg,#141b29ee,#0b1019f2);border:1px solid #ffffff22;border-radius:16px;padding:14px 20px 16px;box-shadow:0 20px 50px #000a;min-height:86px}\
.cs .cap b{display:block;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#f1c96a;margin-bottom:4px}\
.cs .cap.narrator{font-style:italic} .cs .cap.narrator b{color:#9fb4d8}\
.cs .cap p{margin:0;font-size:clamp(16px,2.1vw,22px);line-height:1.45}\
.cs .cap .more{position:absolute;right:16px;bottom:10px;font-size:12px;opacity:.6;animation:csblink 1s steps(2) infinite}\
@keyframes csblink{50%{opacity:0}}\
.cs .title{position:absolute;inset:0;display:grid;place-content:center;text-align:center;z-index:5;background:#05070bdd;transition:opacity .9s ease}\
.cs .title .k{font-size:14px;letter-spacing:.3em;text-transform:uppercase;color:#f1c96a;animation:csup .9s ease both}\
.cs .title h2{font-size:clamp(34px,7vw,78px);margin:10px 0 6px;line-height:1;animation:csup .9s ease .15s both;text-shadow:0 6px 30px #000}\
.cs .title .e{opacity:.75;animation:csup .9s ease .3s both}\
@keyframes csup{from{opacity:0;transform:translateY(18px)}}\
.cs .ctl{position:absolute;top:calc(9vh + 12px);right:14px;z-index:6;display:flex;gap:8px}\
.cs .ctl button{background:#0009;color:#fff;border:1px solid #fff4;border-radius:999px;padding:7px 14px;font:inherit;font-size:14px;cursor:pointer}\
.cs .prog{position:absolute;left:0;bottom:0;height:3px;background:#f1c96a;z-index:6;transition:width .4s ease}\
.cs .wipe{position:absolute;inset:0;z-index:3;display:grid;grid-template-columns:repeat(12,1fr);pointer-events:none}\
.cs .wipe i{background:#05070b;transform:scaleY(0);animation:cswipe .75s steps(7) var(--d) both}\
@keyframes cswipe{45%,55%{transform:scaleY(1);transform-origin:top}100%{transform:scaleY(0);transform-origin:bottom}}\
@media (prefers-reduced-motion:reduce){.cs .wipe{display:none}.cs .near,.cs .far{transition:none!important;animation:none!important}.cs .who.in{animation:none}.cs .pucks{display:none}}\
@media (max-width:700px){.cs .who{height:44vh;max-width:70vw;bottom:calc(9vh + 120px)}}';
  var el = null, cur = null;
  function h(tag, cls, html){ var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var reduce = function(){ try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  // the scene's one Sound button is for everything in it: the music and the voices keep their own settings outside
  function still(h){ [root.SquarelessMusic, root.SquarelessVoices].forEach(function(x){ if (x && x.hush) x.hush(h); }); }
  function sfx(n){ try { root.SquarelessSfx && root.SquarelessSfx.play(n); } catch (e) {} }
  function build(){
    if (el) return el;
    var st = h('style'); st.textContent = CSS; document.head.appendChild(st);
    el = h('div', 'cs'); el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Story cutscene');
    el.innerHTML = '<div class="far"></div><div class="near"></div><div class="pucks"></div><div class="vig"></div>'
      + '<div class="who l"></div><div class="who r"></div><div class="bar t"></div><div class="bar b"></div>'
      + '<div class="cap" aria-live="polite"><b></b><p></p><span class="more">tap to go on</span></div>'
      + '<div class="ctl"><button type="button" data-cs="mute">Sound</button><button type="button" data-cs="skip">Skip</button></div><div class="prog"></div>';
    var pk = el.querySelector('.pucks'), cols = ['#e9d7a7', '#3b2f2a', '#c0563f', '#4f7cac', '#7fb069', '#f1c96a'];
    for (var i = 0; i < 14; i++){ var p = h('i'); p.style.cssText = '--s:' + (18 + (i * 37) % 40) + 'px;--c:' + cols[i % cols.length] + ';--d:' + (11 + (i * 7) % 12) + 's;--w:-' + ((i * 3.1) % 11).toFixed(1) + 's;left:' + ((i * 61) % 100) + '%'; pk.appendChild(p); }
    document.body.appendChild(el);
    el.addEventListener('click', function(e){
      var b = e.target.closest && e.target.closest('[data-cs]');
      if (b && b.dataset.cs === 'skip'){ stop(true); return; }
      if (b && b.dataset.cs === 'mute'){ var S = root.SquarelessSfx; if (S){ S.toggle(); b.textContent = S.muted() ? 'Sound off' : 'Sound'; still(S.muted()); } return; }
      if (cur) cur.advance();
    });
    root.addEventListener('keydown', function(e){
      if (!cur) return;
      if (e.key === 'Escape'){ stop(true); e.preventDefault(); }
      else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight'){ cur.advance(); e.preventDefault(); }
    });
    return el;
  }
  // a slow push-in with a pan, different for each scene; the far layer drifts the other way
  function kenBurns(near, far, n, secs){
    if (reduce()) return;
    var dirs = [[-3, -2], [3, -1], [-2, 2], [2, 2]], d = dirs[n % dirs.length];
    [near, far].forEach(function(e, i){ e.style.transition = 'none'; e.style.transform = i ? 'scale(1.18)' : 'scale(1.04)'; });
    void near.offsetWidth;
    near.style.transition = far.style.transition = 'transform ' + secs + 's linear, opacity .7s ease';
    near.style.transform = 'scale(1.14) translate(' + d[0] + '%,' + d[1] + '%)';
    far.style.transform = 'scale(1.24) translate(' + (-d[0] * 1.6) + '%,' + (-d[1] * 1.6) + '%)';
  }
  function stop(skipped){
    if (!cur) return;
    var c = cur; cur = null;
    clearTimeout(c.timer); c.dead = true;
    if (root.SquarelessVoices) root.SquarelessVoices.stop();
    el.classList.remove('on');
    setTimeout(function(){ el.hidden = true; }, 350);
    still(false);
    if (c.o.musicAfter && root.SquarelessMusic) root.SquarelessMusic.play(c.o.musicAfter);
    if (c.o.onDone) c.o.onDone(!!skipped);
  }
  function play(o){
    build(); if (cur) stop(true);
    var beats = [];
    (o.scenes || []).forEach(function(sc, si){ (sc.lines || []).forEach(function(l, li){ beats.push({ sc: sc, si: si, first: li === 0, who: l.who, text: l.text }); }); });
    if (!beats.length){ if (o.onDone) o.onDone(false); return; }
    var near = el.querySelector('.near'), far = el.querySelector('.far'), cap = el.querySelector('.cap'), prog = el.querySelector('.prog');
    var L = el.querySelector('.who.l'), R = el.querySelector('.who.r'), art = o.art || function(){ return ''; };
    var c = { o: o, i: -1, typing: null, timer: 0, dead: false };
    cur = c; el.hidden = false; void el.offsetWidth; el.classList.add('on');
    { var S0 = root.SquarelessSfx, off = !!(S0 && S0.muted()); el.querySelector('[data-cs="mute"]').textContent = off ? 'Sound off' : 'Sound'; still(off); }
    if (o.music && root.SquarelessMusic) root.SquarelessMusic.play(o.music);
    var title = h('div', 'title', '<span class="k">' + esc(o.label || '') + '</span><h2>' + esc(o.title || '') + '</h2><span class="e">' + esc(o.era || '') + '</span>');
    el.appendChild(title); sfx('whoosh');
    // an 8-bit wipe between scenes: columns of black shutter down and up in steps, staggered left to right
    function wipe(){
      if (reduce()) return;
      var w = h('div', 'wipe'); for (var i = 0; i < 12; i++){ var b = h('i'); b.style.setProperty('--d', (i * .025) + 's'); w.appendChild(b); }
      el.appendChild(w); sfx('whoosh'); setTimeout(function(){ w.remove(); }, 1100);
    }
    function background(sc, n){
      var u = art('scenes/' + sc.id) || o.banner || '';
      near.classList.toggle('fallback', !u); near.style.backgroundImage = u ? 'url("' + u + '")' : '';
      far.style.backgroundImage = u ? 'url("' + u + '")' : (o.banner ? 'url("' + o.banner + '")' : '');
      el.querySelector('.pucks').style.display = u ? 'none' : '';
      if (u && root.Image){ var t = new root.Image(); t.onerror = function(){ if (c.dead || near.style.backgroundImage.indexOf(u) < 0) return;   // the picture will not load: the lit stage instead
        near.classList.add('fallback'); near.style.backgroundImage = far.style.backgroundImage = ''; el.querySelector('.pucks').style.display = ''; }; t.src = u; }
      var secs = 4 + sc.lines.reduce(function(t, l){ return t + 1.2 + String(l.text).length * .06; }, 0);
      kenBurns(near, far, n, Math.min(40, secs));
    }
    // the rivals have faces for moods (overnight art): a question thinks, a shout laughs, a doubt squints
    function mood(text){ return /\?\s*$/.test(text) ? 'thinking' : /suspic|cheat|engine|hands|watching/i.test(text) ? 'suspicious' : /!\s*$/.test(text) ? 'laughing' : ''; }
    var lost = {};   // pictures that would not load: the speaker's 3D portrait stands in
    function speaker(who, text){
      var side = who === 'player' ? L : R, other = side === L ? R : L;
      other.classList.remove('in');
      if (who === 'narrator'){ L.classList.remove('in'); R.classList.remove('in'); return; }
      var face = mood(text || ''), fu = face && art('faces/' + who + '-' + face);
      var key = who === 'player' ? 'player' : who + (fu ? ':' + face : '');
      if (side.dataset.who !== key){
        side.dataset.who = key; side.classList.remove('in'); side.innerHTML = '';
        var u = who === 'player' ? '' : (fu || art('poses/' + who + '-intro') || art('portraits/' + who));
        if (u && !lost[u]){ var im = h('img'); im.alt = ''; im.onerror = function(){ lost[u] = 1; if (side.contains(im)){ side.dataset.who = ''; if (!c.dead) speaker(who, text); } }; im.src = u; side.appendChild(im); }
        else if (o.portrait){ var cv = o.portrait(who); if (cv){ side.appendChild(cv);
          // a live 3D portrait: drawn every frame while it is on screen, so its face talks and breathes
          if (cv._tick){ var t0 = performance.now(), mine = side.dataset.who; (function live(){ if (c.dead || side.dataset.who !== mine || !cv.isConnected) return;
            try { cv._tick((performance.now() - t0) / 1000); } catch (e) { return; } requestAnimationFrame(live); })(); } } }
        if (!side.firstChild){ side.dataset.who = ''; return; }
        void side.offsetWidth; sfx('select');
      }
      side.classList.add('in');
    }
    function typeOut(p, text, done){
      var n = 0, t0 = performance.now();
      if (reduce()){ p.textContent = text; done(); return; }
      c.typing = function(){ n = text.length; p.textContent = text; c.typing = null; done(); };
      (function tick(){
        if (c.dead || !c.typing) return;
        n = Math.min(text.length, Math.floor((performance.now() - t0) / 22));
        p.textContent = text.slice(0, n);
        if (n >= text.length){ c.typing = null; done(); return; }
        requestAnimationFrame(tick);
      })();
    }
    c.advance = function(){
      if (c.dead) return;
      if (title.parentNode){ title.style.opacity = 0; setTimeout(function(){ title.remove(); }, 900); }
      if (c.typing){ c.typing(); return; }             // first tap finishes the line, the next goes on
      clearTimeout(c.timer);
      c.i++;
      if (c.i >= beats.length){ stop(false); return; }
      var b = beats[c.i];
      prog.style.width = Math.round((c.i + 1) / beats.length * 100) + '%';
      if (b.first){ if (b.si > 0){ wipe(); var bb = b; setTimeout(function(){ if (!c.dead) background(bb.sc, bb.si); }, 330); } else background(b.sc, b.si); }
      speaker(b.who, b.text);
      cap.className = 'cap' + (b.who === 'narrator' ? ' narrator' : '');
      cap.querySelector('b').textContent = b.who === 'narrator' ? '' : (o.nameOf ? o.nameOf(b.who) : b.who);
      var p = cap.querySelector('p'), more = cap.querySelector('.more'); more.style.visibility = 'hidden';
      var spoken = o.speak ? Promise.resolve(o.speak(b.who, b.text)).catch(function(){ return false; }) : Promise.resolve(false);
      var readMs = 1600 + String(b.text).length * 55, typed = false, voiced = false, my = c.i;
      var next = function(){ if (!c.dead && my === c.i && typed && voiced){ more.style.visibility = 'visible'; c.timer = setTimeout(function(){ if (my === c.i) c.advance(); }, 900); } };
      spoken.then(function(ok){ if (ok){ voiced = true; next(); } else setTimeout(function(){ voiced = true; next(); }, readMs); });
      typeOut(p, b.text, function(){ typed = true; next(); });
    };
    c.timer = setTimeout(function(){ c.advance(); }, 1900);   // the title card, then the first line
  }
  root.SquarelessCutscene = { play: play, stop: function(){ stop(true); }, playing: function(){ return !!cur; } };
})(typeof window !== 'undefined' ? window : globalThis);
