// site/avatar-dock.js: your avatar, standing at the side of the home page (a link to the avatar creator).
// It used to walk there at the end of Magnum's first-visit welcome, which was taken out on Dec 22: a newcomer now meets
// the page itself, and "Play now" goes straight into an easy first game with tips (site/coach.js).
// Needs /vendor/three.min.js, /avatars.js and /avatar3d.js; pictures stand in where there is no WebGL.
(function(){
  'use strict';
  var CSS = '.wl-dock{position:fixed;left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));z-index:30;width:84px;display:block;text-decoration:none;color:#cfc6b0;font-size:11px;text-align:center}' +
    '.wl-dock canvas{width:84px;height:112px;display:block}' +
    '@media (max-width:700px){.wl-dock{width:60px}.wl-dock canvas{width:60px;height:80px}}';
  function ready(fn){ if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function(){
    var A = window.ChessTwoAvatars, A3 = window.ChessTwoAvatar3D, T = window.THREE;
    if (!A || !window.C2) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var small = innerWidth <= 700, stage = null, RM = matchMedia('(prefers-reduced-motion: reduce)'), still = RM.matches, seen = null, c = null;
    // low graphics turned on or off: the same avatar, as a picture or in 3D again
    window.addEventListener('c2lite', function(){
      if (!seen) return; var old = document.querySelector('.wl-dock'); still = RM.matches;
      (window.C2LITE ? Promise.resolve() : window.C2.more()).then(function(){ return window.C2Lite.a3(); }).then(function(){
        if (c) c.stop(); if (stage) try { stage.dispose(); } catch (e) {} if (old) old.remove(); A3 = window.ChessTwoAvatar3D; T = window.THREE; look(); dock(seen); }).catch(function(){});
    });
    // on a phone it is as big as a thumbnail: its picture (8 KB) does, not the 3D model and its moves (most of a megabyte)
    function look(){ stage = A3 && (T || A3.lite) ? (!small && A3.createStage(T) || A3.pictureStage()) : null; }
    window.C2.ready(function(user){
      look();
      var mine = A.specFor(user ? user.username : guestSeed(), 0), go = function(){ dock(mine); };
      if (user && window.C2.api) window.C2.api('/api/me/buddy').then(function(r){ if (r && r.buddy) mine = A.sanitize(r.buddy); go(); }, go);
      else go();
    });

    function guestSeed(){
      var s = ''; try { s = localStorage.getItem('sq-guest-look') || ''; if (!s){ s = 'guest' + Math.random().toString(36).slice(2, 8); localStorage.setItem('sq-guest-look', s); } } catch (e) { s = 'guest'; }
      return s;
    }

    // a canvas that draws an avatar every frame (or once, with reduced motion)
    function avatarCanvas(spec, view, w, h){
      var cv = document.createElement('canvas'), av = stage ? A3.build(T, spec, A, { picture: small }) : null, anim = { name: 'idle', t: 0 }, time = Math.random() * 3;
      var dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr;
      var x = cv.getContext('2d'), last = performance.now(), alive = true;
      function frame(t){
        if (!alive) return;
        var dt = Math.min(.05, (t - last) / 1000); last = t; time += dt; anim.t += dt;
        if (anim.name !== 'idle' && anim.t > 2.4) anim = { name: 'idle', t: 0 };
        if (av && cv.isConnected){ x.setTransform(dpr, 0, 0, dpr, 0, 0); stage.draw(x, w, h, av, { view: view, name: anim.name, t: anim.t, time: still ? 0 : time }); }
        if (!still || anim.name !== 'idle') requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      return { el: cv, pose: function(n){ anim = { name: n, t: 0 }; if (still) requestAnimationFrame(frame); }, stop: function(){ alive = false; if (av) av.dispose(); } };
    }

    // your avatar, standing at the side of the home page: a link to the avatar creator
    function dock(mine){
      seen = mine;
      if (!stage || document.querySelector('.wl-dock')) return;
      var a = document.createElement('a'); a.className = 'wl-dock'; a.href = '/character'; a.title = 'Your avatar';
      c = avatarCanvas(mine, 'front', small ? 60 : 84, small ? 80 : 112); a.appendChild(c.el); a.appendChild(document.createTextNode('Your avatar'));
      document.body.appendChild(a);
    }
  });
})();
