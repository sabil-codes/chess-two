// Low graphics, part 1 of 2 (part 2 is lite.js). server/assets.js puts this script inside every page, before the page's own
// scripts, so nothing heavy has started yet. It decides at once whether low graphics is on (the c2_lite cookie, the choice
// kept on the device, or a device that says itself that it is weak), answers the Low graphics switch from the first moment
// the page shows, and turns everything over in place: the look, "reduce motion", the big pictures, the avatars, and the
// heavy downloads. See "Low graphics" in AGENTS.md. No other script's address in single quotes in here.
//   C2LITE                    on or off now; read it when it matters, it can change while the page is open
//   C2Lite.choose(true)       turns it on (or off) now and remembers it; "c2lite" is sent on window once everything is turned
//   C2Lite.get(url)           fetches a heavy file ahead of its script tag, and lets go of it when low graphics comes on
//   C2Lite.a3()               the avatars' script for how things are now, as window.ChessTwoAvatar3D
(function(w, d){
  'use strict';
  var KEY = 'squareless-lite', root = d.documentElement, STILL = /prefers-reduced-motion:\s*reduce/, weakly = false;
  function kept(){ try { return w.localStorage.getItem(KEY); } catch (e) { return null; } }
  function keep(v){ try { w.localStorage.setItem(KEY, v); } catch (e) {} }
  function cookie(v){ try { if (v !== undefined) d.cookie = 'c2_lite=' + v + ';path=/;max-age=31536000;samesite=lax'; var m = /(?:^|; )c2_lite=([01])/.exec(d.cookie); return m ? m[1] : ''; } catch (e) { return ''; } }
  // what the device says about itself. Apple's browsers name two cores on fast phones too, so there the number says nothing.
  function weak(){
    var n = w.navigator || {}, c = n.connection || {};
    if (n.webdriver || /Headless/.test(n.userAgent || '')) return false; // a test
    return !!(n.deviceMemory && n.deviceMemory <= 2 || n.hardwareConcurrency && n.hardwareConcurrency <= 2 && !/Apple/.test(n.vendor || '') || c.saveData || /2g/.test(c.effectiveType || ''));
  }
  var on = w.C2LITE === true, c = cookie(), had = kept();
  if (on && !c && had === '0') on = false; // the server went by the browser's wish for less data; the player's own choice comes first
  else if (on && !c && had === null) { weakly = true; cookie(1); keep('auto'); }
  else if (!on && c) on = c === '1';
  else if (!on && (had === '1' || had === 'auto')) { on = true; cookie(1); } // the cookie was cleared, the choice was not
  else if (!on && had === null && weak()) { on = weakly = true; cookie(1); keep('auto'); } // lite.js says so, once

  // scripts and drawings that ask for reduced motion get a yes while it is on
  var ask = w.matchMedia, subs = [];
  if (ask) w.matchMedia = function(q){
    var m = ask.call(w, q); if (!STILL.test(q)) return m;
    var add = function(f){ if (typeof f === 'function') subs.push(f); }, drop = function(f){ subs = subs.filter(function(x){ return x !== f; }); };
    return { get matches(){ return on || !!m.matches; }, media: q, onchange: null, addListener: add, removeListener: drop,
      addEventListener: function(t, f){ add(f); if (m.addEventListener) m.addEventListener(t, f); }, removeEventListener: function(t, f){ drop(f); if (m.removeEventListener) m.removeEventListener(t, f); } };
  };
  // and so do the style sheets: every reduced-motion block a page or a script brings counts while it is on
  var turned = [];
  function still(sheet){
    var rules; try { rules = sheet.cssRules; } catch (e) { return; } // another site's sheet
    for (var i = 0; rules && i < rules.length; i++) if (rules[i].media && STILL.test(rules[i].media.mediaText)) { turned.push([rules[i].media, rules[i].media.mediaText]); rules[i].media.mediaText = 'all'; }
  }
  function sheets(){ if (on) for (var i = 0; i < d.styleSheets.length; i++) still(d.styleSheets[i]); else while (turned.length) { var t = turned.pop(); t[0].mediaText = t[1]; } }
  var due = 0, soon = function(){ if (on && !due) due = setTimeout(function(){ due = 0; sheets(); }, 0); };
  d.addEventListener('DOMContentLoaded', sheets); w.addEventListener('load', sheets);
  d.addEventListener('load', function(e){ if (e.target && e.target.rel === 'stylesheet') soon(); }, true);
  if (w.MutationObserver) new w.MutationObserver(soon).observe(d.head, { childList: true });

  // the pictures list (site/art/index.js) keeps the small ones that show what an item is, and none of the big scenery
  var art, small = {};
  Object.defineProperty(w, 'SquarelessArt', { configurable: true, get: function(){ return on ? small : art; }, set: function(all){
    art = all; small = {}; for (var k in all || {}) if (/^(?:items|rewards)\//.test(k)) small[k] = all[k]; } });

  // avatars are still pictures, from a script a tenth of the size
  var url = w.C2V;
  if (url) w.C2V = function(u){ return url(on && u === "/avatar3d.js" ? "/lite-avatars.js" : u); };
  var kinds = {};
  function a3(){
    var A = w.ChessTwoAvatar3D, k = on ? 'low' : 'full', src = on ? "/lite-avatars.js" : "/avatar3d.js"; if (A) kinds[A.lite ? 'low' : 'full'] = A;
    if (kinds[k]) return Promise.resolve(w.ChessTwoAvatar3D = kinds[k]);
    return new Promise(function(ok, no){ var s = d.createElement('script'); s.src = url ? url(src) : src; s.onload = function(){ ok(kinds[k] = w.ChessTwoAvatar3D); }; s.onerror = no; d.head.appendChild(s); });
  }

  // heavy scripts come in through here, so that a press on the switch also ends a download that is under way
  var stop = null;
  function get(u, always){
    if (on && !always) return Promise.reject(new Error('low graphics'));
    if (!w.fetch || !w.AbortController) return Promise.resolve();
    stop = stop || new w.AbortController();
    return w.fetch(u, { credentials: 'same-origin', signal: always ? undefined : stop.signal }).then(function(r){ return r.arrayBuffer(); }).then(function(){}, function(){}).then(function(){ if (on && !always) throw new Error('low graphics'); });
  }

  function paint(){
    var all = d.querySelectorAll ? d.querySelectorAll('[data-lite-switch]') : [];
    for (var i = 0; i < all.length; i++) { var b = all[i], word = b.querySelector('[data-lite-word]'); b.setAttribute('aria-checked', String(on)); if (word) word.textContent = on ? 'on' : 'off'; }
  }
  function choose(v){
    v = !!v; keep(v ? '1' : '0'); cookie(v ? 1 : 0); weakly = false;
    try { w.fetch("/api/lite", { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on: v }), credentials: 'same-origin', keepalive: true }).catch(function(){}); } catch (e) {} // the server's cookie lasts longer in Safari
    if (v === on) return; on = w.C2LITE = v;
    if (on && stop) { stop.abort(); stop = null; }
    root.classList.toggle('lite', on); sheets(); paint();
    subs.slice().forEach(function(f){ try { f({ matches: on, media: '(prefers-reduced-motion: reduce)' }); } catch (e) {} });
    w.dispatchEvent(new w.CustomEvent('c2lite', { detail: on }));
  }
  d.addEventListener('click', function(e){ var b = e.target && e.target.closest && e.target.closest('[data-lite-switch]'); if (b) choose(!on); });
  d.addEventListener('DOMContentLoaded', paint);

  w.C2LITE = on; if (on) root.classList.add('lite');
  w.C2Lite = { choose: choose, get: get, a3: a3, paint: paint, weak: weak, heavy: function(u){ return (w.C2HEAVY || []).some(function(n){ return u.indexOf('/' + n + '.js') >= 0; }); }, get on(){ return on; }, get weakly(){ return weakly; } };

  var css = d.createElement('style');
  css.textContent =
    // the switch at the top of every page: part of the page the server sends, so it is there before any script
    '.lite-bar{display:flex;justify-content:flex-end;height:30px;padding:0 max(12px,calc(50% - 680px));background:#090b0f}' +
    // wider than a phone it lies over the right end of the top bar (site.css .topbar), and keeps the bar's place until site.js has built it
    '@media (min-width:641px){.lite-bar{position:sticky;top:0;z-index:21;height:60px;align-items:center;padding:0 max(20px,calc(50% - 680px));background:#0b0e13;border-bottom:1px solid rgba(224,230,236,.09)}.lite-bar:has(+ .topbar){margin-bottom:-60px;background:none;border-color:transparent;pointer-events:none}.lite-bar .lite-top{pointer-events:auto}}' +
    '.lite-top{view-transition-name:lite-top;display:inline-flex;align-items:center;gap:8px;flex:none;height:32px;padding:0 6px;border:0;border-radius:8px;background:none;box-shadow:none;color:#9ba6b4;font:500 13px/1 "Geist",system-ui,sans-serif;white-space:nowrap;cursor:pointer}' +
    '.lite-top:hover{color:#e8ecf1}.lite-top:focus-visible{outline:2px solid #e2b850;outline-offset:-2px}' +
    '.lite-top i{position:relative;width:26px;height:14px;border-radius:9px;background:rgba(224,230,236,.2)}.lite-top i::after{content:"";position:absolute;left:2px;top:2px;width:10px;height:10px;border-radius:50%;background:#c6ced7}' +
    'html.lite .lite-top i{background:#e2b850}html.lite .lite-top i::after{left:14px;background:#1b1408}' +
    'html.lite *,html.lite *::before,html.lite *::after{animation:none!important;transition:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;scroll-behavior:auto!important;will-change:auto!important}' +
    'html.lite body::before,html.lite .backdrop,html.lite .ov-rain,html.lite .vs{display:none!important}' +
    // see-through panels were readable because of the blur behind them, so they are solid here
    'html.lite .topbar,html.lite .tabbar,html.lite .sitebar{background:#0b0e13!important}' +
    'html.lite .card{background:#171d26;box-shadow:none}html.lite .btn.primary,html.lite button.primary,html.lite .panel{box-shadow:none}' +
    'html.lite h1,html.lite h1 em,html.lite h2{filter:none!important}html.lite::view-transition-group(*),html.lite::view-transition-old(*),html.lite::view-transition-new(*){animation:none!important}';
  (d.head || root).appendChild(css);
})(window, document);
