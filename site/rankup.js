// site/rankup.js: the promotion moment. When a player has climbed since they were last shown (GET /api/me/rank, promo),
// their avatar walks on in the old clothes, the light goes up, and it stands there in the new ones. A new division is a
// smaller card with what it brought. Shown once per climb on any device (POST /api/me/rank/seen).
//   SquarelessRankUp.check(still)    ask the server, and show it if there is something to show (resolves true if shown).
//                                    still(), when given, is asked last: false means the page has moved on
//   SquarelessRankUp.show(from, to, spec, wins, name)   show it for two steps of the ladder (A.STEPS)
// Loads what it needs itself (avatars.js, three.js, avatar3d.js), so any page can call it.
;(function(root){
  'use strict';
  var doc = root.document; if (!doc) return;
  var BASE = (function(){ try { return doc.currentScript.src.replace(/rankup\.js(\?.*)?$/, ''); } catch (e) { return '/'; } })();
  var url = function(f){ return root.C2V ? root.C2V('/' + f) : BASE + f; };
  var open = false;
  function script(f){ return new Promise(function(ok, bad){ var s = doc.createElement('script'); s.src = url(f); s.onload = ok; s.onerror = bad; doc.head.appendChild(s); }); }
  function need(){
    return Promise.resolve().then(function(){ return root.ChessTwoAvatars ? 0 : script('avatars.js'); }).then(function(){ return root.THREE || root.C2LITE ? 0 : script('vendor/three.min.js'); }).then(function(){ return root.ChessTwoAvatar3D ? 0 : script('avatar3d.js'); });
  }
  var esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var sfx = function(n, k){ try { root.SquarelessSfx.play(n, k); } catch (e) {} };
  var CSS = '.rku{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:16px;background:rgba(5,9,8,.86);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);font-family:"Chakra Petch",system-ui,sans-serif;color:#e9efeb;animation:rkuin .3s both}' +
    '.rku-box{position:relative;width:min(460px,100%);max-height:100%;overflow:auto;text-align:center;display:grid;justify-items:center;gap:8px}' +
    '.rku canvas{width:min(400px,100%);height:min(54vh,480px)}' +
    '.rku-ray{position:absolute;left:50%;top:26%;width:760px;height:760px;margin:-380px;border-radius:50%;pointer-events:none;opacity:0;background:repeating-conic-gradient(from 0deg,rgba(241,201,106,.20) 0 7deg,transparent 7deg 20deg);-webkit-mask:radial-gradient(circle,#000 12%,transparent 62%);mask:radial-gradient(circle,#000 12%,transparent 62%)}' +
    '.rku.up .rku-ray{opacity:1;transition:opacity .5s;animation:rkuspin 40s linear infinite}' +
    '.rku-flash{position:absolute;inset:-20%;pointer-events:none;opacity:0;background:radial-gradient(circle at 50% 38%,#fff6da 0,rgba(241,201,106,.75) 22%,transparent 58%)}.rku.flash .rku-flash{animation:rkuflash .8s ease-out}' +
    '.rku h2{margin:0;font-size:clamp(34px,10vw,56px);line-height:1;letter-spacing:-.01em;color:#f1c96a;text-shadow:0 3px 0 #5a3d0c,0 0 34px rgba(241,201,106,.5)}' +
    '.rku.up h2{animation:rkupop .55s cubic-bezier(.2,1.6,.4,1) both}.rku-was{font-size:15px;color:#91a29b;min-height:1.5em}.rku p{margin:0;font-size:15px;line-height:1.5;max-width:38ch}' +
    '.rku-new{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}.rku-new span{font-size:13px;font-weight:600;padding:5px 10px;border-radius:99px;border:1px solid rgba(241,201,106,.4);background:rgba(241,201,106,.08)}' +
    '.rku-late{opacity:0;transform:translateY(8px)}.rku.up .rku-late{opacity:1;transform:none;transition:opacity .5s .35s,transform .5s .35s}' +
    '.rku-b{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:6px}.rku-b a,.rku-b button{font:600 15px/1 inherit;font-family:inherit;min-height:44px;padding:0 18px;border-radius:12px;border:1px solid rgba(226,234,229,.2);background:rgba(255,255,255,.05);color:#e9efeb;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}' +
    '.rku-b .go{background:linear-gradient(180deg,#f1c96a,#d4a640);color:#1b1408;border-color:transparent}.rku-b :focus-visible{outline:2px solid #f1c96a;outline-offset:3px}' +
    '@keyframes rkuin{from{opacity:0}}@keyframes rkuspin{to{transform:rotate(360deg)}}@keyframes rkuflash{0%{opacity:0}18%{opacity:1}100%{opacity:0}}@keyframes rkupop{from{transform:scale(.3);opacity:0}}' +
    '@media (prefers-reduced-motion:reduce){.rku,.rku *{animation:none !important;transition:none !important}}';

  function show(from, to, spec, wins, name){
    var A = root.ChessTwoAvatars, A3 = root.ChessTwoAvatar3D, a = A.STEPS[from] || A.STEPS[0], b = A.STEPS[to]; if (!b || open) return Promise.resolve(false);
    open = true;
    if (!doc.getElementById('rku-css')){ var st = doc.createElement('style'); st.id = 'rku-css'; st.textContent = CSS; doc.head.appendChild(st); }
    var still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches, newTier = b.tier > a.tier, T = A.TIERS[b.tier], sets = A.COLORS[b.tier] || [], got = [];
    if (newTier){ got.push(T.name + ' outfit'); A.IDLES.forEach(function(i){ if (i.tier === b.tier) got.push('Stance: ' + i.name); }); }
    var have = A.colorsOpen(b.tier, wins || b.wins); for (var i = newTier ? 1 : Math.max(0, 3 - a.division) + 1; i < have; i++) if (sets[i]) got.push(sets[i].name + ' colours');
    var after = A.STEPS[to + 1], box = doc.createElement('div'); box.className = 'rku'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'rku-h');
    box.innerHTML = '<div class="rku-ray"></div><div class="rku-box"><canvas aria-hidden="true"></canvas><div class="rku-was">' + esc(name ? name + ', ' : '') + esc(a.label) + ' no more</div><h2 id="rku-h">' + esc(b.label) + '</h2>' +
      '<p class="rku-late">' + esc(newTier ? T.blurb : 'Another step up. Nothing you earn is ever taken back.') + '</p><div class="rku-new rku-late">' + got.map(function(g){ return '<span>' + esc(g) + '</span>'; }).join('') + '</div>' +
      (after ? '<p class="rku-late" style="color:#91a29b;font-size:14px">' + esc(after.label) + ' at ' + after.wins + ' wins</p>' : '') +
      '<div class="rku-b rku-late"><button type="button" class="go">Nice</button><a href="/character">Open the avatar creator</a></div></div><div class="rku-flash"></div>';
    doc.body.appendChild(box);
    var cv = box.querySelector('canvas'), x = cv.getContext('2d'), go = box.querySelector('.go'), before = doc.activeElement, done, over = new Promise(function(ok){ done = ok; }), alive = true;
    var stage = null; try { stage = A3 && (root.THREE || A3.lite) ? (A3.createStage(root.THREE) || A3.pictureStage()) : null; } catch (e) {}
    var plain = function(tier, color){ return A.sanitize(Object.assign({}, spec, { tier: tier, color: color, skin: '', mix: {}, idle: '' })); };
    var oldAv = stage ? A3.build(root.THREE, plain(a.tier, 0), A) : null, newAv = stage ? A3.build(root.THREE, plain(b.tier, newTier ? 0 : Math.max(0, have - 1)), A) : null;
    var close = function(){ if (!alive) return; alive = false; open = false; doc.removeEventListener('keydown', key, true); box.remove(); [oldAv, newAv].forEach(function(v){ if (v) v.dispose(); }); if (stage && stage.dispose) stage.dispose(); if (before && before.focus) before.focus(); done(true); };
    var key = function(e){ if (e.key === 'Escape'){ e.preventDefault(); close(); } if (e.key === 'Tab'){ var f = box.querySelectorAll('button,a'), at = Array.prototype.indexOf.call(f, doc.activeElement); e.preventDefault(); f[(at + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); } };
    go.addEventListener('click', close); doc.addEventListener('keydown', key, true);
    var dpr = Math.min(2, root.devicePixelRatio || 1), t0 = 0, up = false, last = 0, UP = still ? 0 : 1.7;
    function rise(){ up = true; box.classList.add('up'); if (!still) box.classList.add('flash'); sfx('win'); setTimeout(function(){ sfx('powerup'); }, 350); go.focus(); }
    function frame(now){
      if (!alive) return; if (!t0) t0 = now; var t = (now - t0) / 1000;
      if (!up && t >= UP && (!newAv || newAv.ready || newAv.failed || stage.picture || t > 7)) { rise(); last = t; }
      var w = cv.clientWidth, h = cv.clientHeight; if (w && cv.width !== Math.round(w * dpr)){ cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      if (stage && w){ x.setTransform(dpr, 0, 0, dpr, 0, 0); var s = t - last; // before: old clothes, looking down at itself; after: a turn, a cheer, then its own stance
        if (!up) stage.draw(x, w, h, oldAv, { name: t > .5 && a.tier ? 'think' : 'idle', t: Math.max(0, t - .5), time: still ? 0 : t, yaw: -.35 });
        else stage.draw(x, w, h, newAv, { name: s < 2.4 && !still ? (b.tier > 3 ? 'win' : 'cheer') : 'idle', t: s, time: still ? 0 : t, yaw: still ? -.35 : -.35 + Math.PI * 2 * Math.pow(1 - Math.min(1, s / 1.1), 3) }); }
      root.requestAnimationFrame(frame);
    }
    root.requestAnimationFrame(frame);
    return over;
  }
  function get(u, body){ return root.fetch(u, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? '{}' : undefined, credentials: 'same-origin' }).then(function(r){ return r.ok ? r.json() : null; }); }
  function check(still){
    if (open) return Promise.resolve(false);
    return get('/api/me/rank').then(function(k){
      if (!k || !k.promo) return false;
      return Promise.all([get('/api/me/buddy'), need()]).then(function(r){ if (open || (still && !still())) return false; // the page has moved on: not shown, so not marked as seen
        get('/api/me/rank/seen', 1).catch(function(){}); return show(k.promo.from, k.promo.to, (r[0] && r[0].buddy) || {}, k.wins); });
    }).catch(function(){ return false; });
  }
  root.SquarelessRankUp = { check: check, show: show };
})(typeof window !== 'undefined' ? window : this);
