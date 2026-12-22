// Low graphics, part 1 of 2 (part 2 is lite.js). server/assets.js puts this script inside every page, before the page's own
// scripts, so nothing heavy has started yet. It does nothing unless this device asked for low graphics (the c2_lite cookie;
// server/lite.js sets it). Then it answers "reduce motion" for the whole page, turns the look down with a few styles, and
// hides the big pictures from the pages. See "Low graphics" in AGENTS.md. No other script's address in single quotes in here.
(function(w, d){
  'use strict';
  var on = w.C2LITE === true; try { on = on || /(?:^|; )c2_lite=1/.test(d.cookie); } catch (e) {}
  if (!on) return;
  w.C2LITE = true;
  var root = d.documentElement; root.classList.add('lite');

  // scripts and drawings that ask for reduced motion get a yes
  var ask = w.matchMedia, STILL = /prefers-reduced-motion:\s*reduce/;
  if (ask) w.matchMedia = function(q){
    if (!STILL.test(q)) return ask.call(w, q);
    var no = function(){}; return { matches: true, media: q, onchange: null, addEventListener: no, removeEventListener: no, addListener: no, removeListener: no };
  };
  // and so do the style sheets: every reduced-motion block a page or a script brings counts here
  function still(sheet){
    var rules; try { rules = sheet.cssRules; } catch (e) { return; } // another site's sheet
    for (var i = 0; rules && i < rules.length; i++) if (rules[i].media && STILL.test(rules[i].media.mediaText)) rules[i].media.mediaText = 'all';
  }
  function sheets(){ for (var i = 0; i < d.styleSheets.length; i++) still(d.styleSheets[i]); }
  var due = 0, soon = function(){ if (!due) due = setTimeout(function(){ due = 0; sheets(); }, 0); };
  d.addEventListener('DOMContentLoaded', sheets); w.addEventListener('load', sheets);
  d.addEventListener('load', function(e){ if (e.target && e.target.rel === 'stylesheet') soon(); }, true);
  if (w.MutationObserver) new w.MutationObserver(soon).observe(d.head, { childList: true });

  // the pictures list (site/art/index.js) keeps the small ones that show what an item is, and none of the big scenery
  var small = {};
  Object.defineProperty(w, 'SquarelessArt', { configurable: true, get: function(){ return small; }, set: function(all){
    small = {}; for (var k in all || {}) if (/^(?:items|rewards)\//.test(k)) small[k] = all[k]; } });

  // avatars are still pictures, from a script a tenth of the size
  var url = w.C2V;
  if (url) w.C2V = function(u){ return url(u === "/avatar3d.js" ? "/lite-avatars.js" : u); };

  var css = d.createElement('style');
  css.textContent =
    'html.lite *,html.lite *::before,html.lite *::after{animation:none!important;transition:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;scroll-behavior:auto!important;will-change:auto!important}' +
    'html.lite body::before,html.lite .backdrop,html.lite .ov-rain,html.lite .vs{display:none!important}' +
    // see-through panels were readable because of the blur behind them, so they are solid here
    'html.lite .topbar,html.lite .tabbar,html.lite .sitebar{background:#0d1513!important}' +
    'html.lite .card{background:#141f1c;box-shadow:none}html.lite .btn.primary,html.lite button.primary,html.lite .panel{box-shadow:none}' +
    'html.lite h1,html.lite h1 em,html.lite h2{text-shadow:none!important;filter:none!important}';
  (d.head || root).appendChild(css);
})(window, document);
