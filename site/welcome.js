// site/welcome.js: the first-visit welcome on the home page. Magnum Carlton (a parody character, see
// site/characters.js PARODY_NOTE) introduces the game and Energy mode, Checkcaru Nikimura butts in, then your own avatar, then your avatar walks off
// to its spot at the side of the page, where it stays (a link to the avatar creator).
//
// It opens with a board to try (site/coach.js tryBoard): two throws, and "Play your first game" goes straight into one.
// The rest of what Magnum has to say follows for anyone who presses Next. The board shows at once; the 3D players and
// the voices join when they have loaded, so a slow phone never waits for them.
//
// Shown once per browser (localStorage 'sq-welcomed'); ?welcome=1 shows it again (the admin's Replay welcome link in
// the account menu), ?welcome=0 never.
// Needs /vendor/three.min.js, /avatars.js, /avatar3d.js and /characters.js; without WebGL it shows the words only.
(function(){
  'use strict';
  var KEY = 'sq-welcomed';
  var LINES = [
    { say: 'Oh. A new player. Welcome to Squareless Chess. I\u2019m Magnum Carlton. Yes, these are shorts. It\u2019s my right.', pose: 'wave', sfx: 'whoosh' },
    { say: 'Here\u2019s the deal: it\u2019s chess, but the squares are gone. Drag a piece along its chess line and let go. The first thing it hits is taken.', pose: 'point' },
    { say: 'Then there\u2019s Energy mode. No turns. Both sides move at once, and every launch spends energy that refills while you wait. Think fast. Not too fast.', pose: 'think', sfx: 'boing' },
    { who: 'checkcaru', say: 'Chat, hold on. Energy mode is just bullet with extra steps. Number one in bullet, by the way. Facts.', pose: 'point', sfx: 'whoosh' },
    { say: 'Checkcaru. Of course. He thinks we are rivals. We are not rivals. I have never even looked at his rating. It is number two.', pose: 'shrug' },
    { who: 'checkcaru', say: 'It IS a real rivalry. New player, you will see us both in story mode. Clip it, chat.', pose: 'wave' },
    { say: 'And this is you.', pose: 'point', you: true },
    { say: 'Shivering. Scared. A tattered little chud. Don\u2019t worry, everyone starts here. Win one game online and you\u2019re a Normie.', pose: 'shrug', you: true },
    { say: 'Practice against the computer. Maybe one day you\u2019ll be a great player. But not too good. Because then I will suspect you.', pose: 'flex', you: true, sfx: 'sus' },
    { say: 'Off you go. I\u2019ll be watching. Closely.', pose: 'wave', you: true, last: true, sfx: 'ding' }
  ];
  // Phones: the canvases are drawn at the screen's pixel density, so every canvas gets an explicit CSS size (a canvas
  // sized only by width:100% inside a shrink-to-fit box takes its pixel width as its size: 3x on a phone pushed the
  // Next button off the screen). The welcome scrolls if a phone is too short, and Next stays pinned at the bottom.
  var CSS = '.wl{position:fixed;inset:0;z-index:60;display:grid;place-items:center;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;' +
    'padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));background:rgba(5,10,8,.88);backdrop-filter:blur(3px);transition:opacity .5s}' +
    '.wl.out{opacity:0;pointer-events:none}' +
    '.wl-box{position:relative;width:min(860px,100%);display:grid;grid-template-columns:230px 1fr 190px;gap:14px;align-items:end}' +
    '.wl-mag canvas{width:230px;height:306px}.wl-you canvas{width:190px;height:253px}' +
    '.wl canvas{display:block;max-width:100%;pointer-events:none}' +
    '.wl-pop{animation:wlpop .45s cubic-bezier(.3,1.6,.5,1)}@keyframes wlpop{from{transform:translateY(30px) scale(.8);opacity:0}to{transform:none;opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){.wl-pop{animation:none}}' +
    '.wl-say{align-self:center;background:#f6f1e4;color:#1d1a17;border-radius:16px;padding:16px 18px;font-size:17px;font-weight:600;line-height:1.4;position:relative;min-height:96px}' +
    '.wl-say::before{content:"";position:absolute;left:-10px;bottom:26px;border:10px solid transparent;border-right-color:#f6f1e4;border-left:0}' +
    '.wl-who{display:block;font-size:12px;font-weight:700;color:#8a6a1e;letter-spacing:.06em;text-transform:uppercase;margin-bottom:4px}' +
    '.wl-you{transition:opacity .4s,transform .4s;opacity:0;transform:translateY(10px)}.wl-you.on{opacity:1;transform:none}' +
    '.wl-you small{display:block;text-align:center;color:#cfc6b0;font-size:13px}' +
    '.wl-foot{grid-column:1 / -1;display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:6px}' +
    '.wl-foot .btn{min-height:44px;min-width:88px;touch-action:manipulation}' +
    '.wl-note{color:#8fa59c;font-size:12px}' +
    '.wl-mag,.wl-you{grid-row:1 / span 2}.wl-mag{grid-column:1}.wl-you{grid-column:3}.wl-say{grid-column:2;grid-row:1}.wl-foot{grid-row:3}' +
    '.wl-try{grid-column:2;grid-row:2;width:min(330px,100%,calc(100dvh - 330px));min-width:200px;justify-self:center}.wl-try[hidden]{display:none}' +
    '.wl-try canvas{pointer-events:auto;box-shadow:0 0 0 6px #4a3626,0 20px 40px -16px #000}' +
    '.try-tip{margin:14px 0 0;text-align:center;color:#fff4d2;font:700 16px/1.3 "Courier New",ui-monospace,monospace}' +
    '.wl-foot .btn[hidden]{display:none}.wl-btns{display:flex;gap:10px}' +
    '@media (max-width:700px){' +
      '.wl{place-items:end center}' +
      '.wl-box{grid-template-columns:104px 1fr;gap:10px;align-items:center}' +
      '.wl-mag canvas{width:104px;height:139px}' +
      '.wl-say{font-size:16px;padding:13px 14px;min-height:0}.wl-say::before{bottom:auto;top:50%;margin-top:-10px}' +
      '.wl-mag,.wl-you,.wl-say,.wl-try,.wl-foot{grid-row:auto}.wl-try{grid-column:1 / -1;width:min(320px,100%,calc(100dvh - 370px))}.wl-try~.wl-you{grid-column:1 / -1}.try-tip{font-size:15px}' +
      '.wl-you{grid-column:1 / -1;justify-self:center;display:none}.wl-you.on{display:block}.wl-you canvas{width:120px;height:160px}' +
      '.wl-foot{position:sticky;bottom:0;flex-direction:column-reverse;align-items:stretch;gap:8px;padding:10px 0 2px;background:linear-gradient(transparent,rgba(5,10,8,.95) 30%)}' +
      '.wl-btns{display:grid;grid-template-columns:1fr 2fr}.wl-btns.won{grid-template-columns:1fr 1fr}.wl-btns.won [data-wl=play]{grid-column:1 / -1;grid-row:1}.wl-foot .btn{min-height:50px;font-size:17px}' +
      '.wl-note{text-align:center;font-size:11px}' +
    '}' +
    '.wl-dock{position:fixed;left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));z-index:30;width:84px;display:block;text-decoration:none;color:#cfc6b0;font-size:11px;text-align:center}' +
    '.wl-dock canvas{width:84px;height:112px;display:block}' +
    '@media (max-width:700px){.wl-dock{width:60px}.wl-dock canvas{width:60px;height:80px}}' +
    '.wl-fly{position:fixed;z-index:61;transition:all .9s cubic-bezier(.5,0,.2,1)}';

  function ready(fn){ if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function(){
    var A = window.ChessTwoAvatars, A3 = window.ChessTwoAvatar3D, C = window.ChessTwoCharacters, T = window.THREE;
    if (!A || !window.C2) return;
    var q = new URLSearchParams(location.search).get('welcome'), seen = false;
    try { seen = !!localStorage.getItem(KEY); } catch (e) {}
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var stage = null; // made once three.min.js is in (it loads after this script); pictures where there is no 3D
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    var open = q === '1' || (!seen && q !== '0') ? show() : null;
    window.C2.later.then(function(){ return window.C2.user; }).then(function(user){ // the 3D scripts come after the page
      A3 = window.ChessTwoAvatar3D; T = window.THREE; C = window.ChessTwoCharacters; still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      stage = A3 && T ? (A3.createStage(T) || A3.pictureStage()) : null;
      var mine = A.specFor(user ? user.username : guestSeed(), 0);
      var go = function(){ if (open) open.people(mine); else dock(mine); };
      if (user && window.C2.api) window.C2.api('/api/me/buddy').then(function(r){ if (r && r.buddy) mine = A.sanitize(r.buddy); go(); }, go);
      else go();
    });

    function guestSeed(){
      var s = ''; try { s = localStorage.getItem('sq-guest-look') || ''; if (!s){ s = 'guest' + Math.random().toString(36).slice(2, 8); localStorage.setItem('sq-guest-look', s); } } catch (e) { s = 'guest'; }
      return s;
    }

    // a canvas that draws an avatar every frame (or once, with reduced motion)
    function avatarCanvas(spec, view, w, h){
      var cv = document.createElement('canvas'), av = stage ? A3.build(T, spec, A) : null, anim = { name: 'idle', t: 0 }, time = Math.random() * 3;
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

    function show(){
      var root = document.createElement('div'); root.className = 'wl'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Welcome to Squareless Chess');
      root.innerHTML = '<div class="wl-box"><div class="wl-mag"></div><div class="wl-say" aria-live="polite"><span class="wl-who">Magnum Carlton</span><span class="wl-text"></span></div>' +
        '<div class="wl-try"></div><div class="wl-you"><small>You</small></div><div class="wl-foot"><span class="wl-note"></span><span class="wl-btns">' +
        '<button class="btn sm ghost" type="button" data-wl="skip">Skip</button><button class="btn sm primary" type="button" data-wl="next">Next</button>' +
        '<button class="btn sm primary" type="button" data-wl="play" hidden>Play your first game</button></span></div></div>';
      document.body.appendChild(root);
      root.querySelector('.wl-note').textContent = C ? C.PARODY_NOTE : 'Parody character, not a real person.';
      var mine = null, mag = null, you = null, chk = null; // the 3D players, once they can be drawn
      var who = root.querySelector('.wl-who'), NAMES = { magnum: 'Magnum Carlton', checkcaru: 'Checkcaru Nikimura' };
      var i = -1, text = root.querySelector('.wl-text'), next = root.querySelector('[data-wl=next]'), youBox = root.querySelector('.wl-you');
      var play = root.querySelector('[data-wl=play]'), skip = root.querySelector('[data-wl=skip]'), tryBox = root.querySelector('.wl-try'), closed = false;
      var tryIt = window.SquarelessCoach ? window.SquarelessCoach.tryBoard(tryBox, {
        hit: function(){ if (i === 0) step(true); }, // the first thing it hits is taken: Magnum says so as it happens
        win: function(){
          play.hidden = false; skip.textContent = 'Look around'; next.textContent = 'More from Magnum'; next.classList.remove('primary'); next.classList.add('ghost');
          root.querySelector('.wl-btns').classList.add('won'); play.focus({ preventScroll: true }); if (mag) mag.pose('flex');
        }
      }) : null;
      if (!tryIt) tryBox.hidden = true;
      function people(spec){
        mine = spec; if (closed) return dock(mine);
        mag = avatarCanvas(A.rival('magnum'), 'front', 230, 306); you = avatarCanvas(mine, 'front', 190, 253);
        chk = avatarCanvas(A.rival('checkcaru'), 'front', 230, 306); chk.el.classList.add('wl-pop');
        root.querySelector('.wl-mag').appendChild(mag.el); root.querySelector('.wl-mag').appendChild(chk.el); youBox.insertBefore(you.el, youBox.querySelector('small'));
        if (!stage){ mag.el.style.display = 'none'; you.el.style.display = 'none'; chk.el.style.display = 'none'; }
        pose(LINES[Math.max(0, i)], LINES[i - 1]);
      }
      function pose(L, before){
        if (!mag) return;
        var cur = L.who === 'checkcaru' ? chk : mag;
        if (stage){ mag.el.style.display = cur === mag ? '' : 'none'; chk.el.style.display = cur === chk ? '' : 'none'; }
        cur.pose(L.pose);
        if (L.you && !(before && before.you)) you.pose('sweat');
      }
      function step(byThrow){
        i++;
        if (i >= LINES.length) return finish();
        var L = LINES[i];
        who.textContent = NAMES[L.who || 'magnum'];
        text.textContent = L.say; pose(L, LINES[i - 1]);
        speak(L);
        youBox.classList.toggle('on', !!L.you);
        if (i > 1 && tryIt){ tryIt.stop(); tryIt = null; tryBox.hidden = true; }
        if (!tryIt) next.textContent = L.last ? 'Let\u2019s go' : 'Next';
        if (!byThrow && i) next.focus({ preventScroll: true });
      }
      // Magnum's voice and the little noises (site/voices.js, site/sfx.js). Browsers only allow sound after a click,
      // so the first line is spoken on the first click if it could not be spoken straight away.
      var heard = false;
      function speak(L){
        if (window.SquarelessSfx && L.sfx) window.SquarelessSfx.play(L.sfx);
        if (window.SquarelessVoices) window.SquarelessVoices.say(L.who || 'magnum', L.say).then(function(ok){ if (ok) heard = true; });
      }
      root.addEventListener('pointerdown', function(){ if (!heard && i === 0) speak(LINES[0]); }, { once: true });
      function close(){
        closed = true; if (tryIt) tryIt.stop();
        if (window.SquarelessVoices) window.SquarelessVoices.stop();
        try { localStorage.setItem(KEY, '1'); } catch (e) {}
        document.removeEventListener('keydown', onKey);
      }
      function finish(){
        if (closed) return;
        close(); root.classList.add('out');
        if (!you){ setTimeout(function(){ root.remove(); }, 500); return; } // closed before the players loaded: people() docks yours
        // your avatar flies to its spot at the side of the page; the welcome fades away
        var r = you.el.getBoundingClientRect(), fly = you.el;
        fly.classList.add('wl-fly'); fly.style.left = r.left + 'px'; fly.style.top = r.top + 'px'; fly.style.width = r.width + 'px'; fly.style.height = r.height + 'px';
        document.body.appendChild(fly); you.pose('wave');
        requestAnimationFrame(function(){ requestAnimationFrame(function(){
          var small = innerWidth <= 700, dw = small ? 60 : 84, dh = small ? 80 : 112;
          fly.style.left = '14px'; fly.style.top = (innerHeight - dh - (small ? 86 : 14)) + 'px'; fly.style.width = dw + 'px'; fly.style.height = dh + 'px';
        }); });
        setTimeout(function(){ root.remove(); mag.stop(); chk.stop(); fly.remove(); you.stop(); dock(mine); }, still ? 50 : 950);
      }
      function onKey(e){ if (e.key === 'Escape') finish(); }
      root.addEventListener('click', function(e){
        var b = e.target.closest('[data-wl]'); if (!b) return;
        if (b.dataset.wl === 'skip') finish(); else if (b.dataset.wl === 'play'){ close(); location.href = '/chess-two/?first=1'; } else step();
      });
      document.addEventListener('keydown', onKey);
      step();
      return { people: people };
    }

    // your avatar, standing at the side of the home page: a link to the avatar creator
    function dock(mine){
      if (!stage || document.querySelector('.wl-dock')) return;
      var a = document.createElement('a'); a.className = 'wl-dock'; a.href = '/character'; a.title = 'Your avatar';
      var small = innerWidth <= 700, c = avatarCanvas(mine, 'front', small ? 60 : 84, small ? 80 : 112); a.appendChild(c.el); a.appendChild(document.createTextNode('Your avatar'));
      document.body.appendChild(a);
    }
  });
})();
