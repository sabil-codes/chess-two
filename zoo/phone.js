// What an iPhone or an iPad does differently, in one place (Safari there, and the zoo opened from the home screen). Loaded first; nothing here
// changes how the zoo looks or plays. The oldest version it is made for is iOS 15.4 (an iPhone 6s, 7 or first SE stops at 15.8): zoo.css needs
// dvh and :has from there, and the one younger thing the drawings use, roundRect, is given below. test/zoo-phone.test.js looks for anything newer.
//   ZooPhone.apple()     an iPhone or an iPad
//   ZooPhone.hold(cv)    a canvas that is played on, not scrolled: no magnifier, no swipe back to the last page, no zoom by a double tap
//   ZooPhone.box(el)     where an element is, in the same measure as a finger's clientX, also under larger text (CSS zoom)
(function (root){
  'use strict';
  const P = {}, doc = root.document, nav = root.navigator || {};
  P.apple = () => /iPhone|iPad|iPod/.test(nav.userAgent || '') || /Mac/.test(nav.platform || '') && nav.maxTouchPoints > 1;

  // ---------- rounded boxes (from iOS 16) ----------
  P.round = function (x, y, w, h, r = 0){
    r = Math.max(0, Math.min(Array.isArray(r) ? r[0] : r, Math.abs(w) / 2, Math.abs(h) / 2)); const a = Math.sign(w) * r, b = Math.sign(h) * r;
    this.moveTo(x + a, y); this.lineTo(x + w - a, y); this.quadraticCurveTo(x + w, y, x + w, y + b); this.lineTo(x + w, y + h - b); this.quadraticCurveTo(x + w, y + h, x + w - a, y + h);
    this.lineTo(x + a, y + h); this.quadraticCurveTo(x, y + h, x, y + h - b); this.lineTo(x, y + b); this.quadraticCurveTo(x, y, x + a, y); this.closePath();
  };
  for (const C of [root.CanvasRenderingContext2D, root.Path2D]) if (C && C.prototype && !C.prototype.roundRect) C.prototype.roundRect = P.round;

  // ---------- where things are under larger text ----------
  // Before Safari 26.4 getBoundingClientRect left CSS zoom out: an element in a sheet at 1.3 said 100 where the finger says 130.
  let old = null;
  const leavesOut = () => { if (old === null) try { const d = doc.createElement('div'); d.style.cssText = 'position:absolute;left:0;top:0;width:10px;height:10px;visibility:hidden;zoom:2'; doc.documentElement.appendChild(d); const w = d.getBoundingClientRect().width; d.remove(); old = w > 0 && w < 15; } catch (e) { old = false; } return old; };
  P.box = function (el){
    const r = el.getBoundingClientRect(); if (!leavesOut()) return r;
    let z = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) z *= parseFloat(root.getComputedStyle(n).zoom) || 1;
    return z === 1 ? r : { x: r.left * z, y: r.top * z, left: r.left * z, top: r.top * z, right: r.right * z, bottom: r.bottom * z, width: r.width * z, height: r.height * z };
  };

  // ---------- fingers ----------
  P.hold = cv => { cv.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); return cv; };
  if (doc && doc.addEventListener && root.addEventListener){
    for (const id of ['world', 'scene']){ const c = doc.getElementById(id); if (c) P.hold(c); }
    doc.addEventListener('gesturestart', e => e.preventDefault(), { passive: false }); // two fingers: only Safari has this event

    // ---------- sound ----------
    // Safari lets sound start only as a finger is lifted from a tap, so what was asked for on the way down is asked for again here, and sound
    // that a call or a locked screen took away comes back with the next tap (M.wake in music.js)
    for (const n of ['touchend', 'click', 'keydown']) root.addEventListener(n, () => { const M = root.ZooMusic; if (M && M.wake) M.wake(); }, { capture: true, passive: true });

    // ---------- turned round ----------
    // when a phone is turned, its size may still be the old one as the page is told
    let w = root.innerWidth, h = root.innerHeight; const tell = () => { if (root.innerWidth !== w || root.innerHeight !== h) root.dispatchEvent(new root.Event('resize')); };
    root.addEventListener('resize', () => { w = root.innerWidth; h = root.innerHeight; });
    root.addEventListener('orientationchange', () => { root.setTimeout(tell, 350); root.setTimeout(tell, 900); });

    // ---------- the keyboard ----------
    // Safari pushes the page up to show the line one writes in, and sometimes leaves it there (iOS 26)
    const types = el => !!el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && !/^(range|checkbox|button)$/.test(el.type || '');
    root.addEventListener('focusout', e => { if (types(e.target)) root.setTimeout(() => { const v = root.visualViewport; if (!types(doc.activeElement) && (root.scrollY || v && v.offsetTop > 0 && v.scale === 1)) root.scrollTo(0, 0); }, 150); });

    // ---------- back after a while ----------
    // An icon on the home screen has no button to load the page again, and the phone may keep it asleep for days. So when nothing is going on, it
    // is loaded afresh: after four hours (a new day, a newer zoo), or when the phone has thrown away the pictures the page had made.
    const AWAY = P.AWAY = 4 * 36e5; let left = 0, due = false, probe = null;
    const dots = () => { try { return probe.getContext('2d').getImageData(150, 150, 1, 1).data[3]; } catch (e) { return 255; } };
    const mark = () => { try { probe = doc.createElement('canvas'); probe.width = probe.height = 300; const g = probe.getContext('2d'); g.fillStyle = '#ff7aa2'; g.fillRect(0, 0, 300, 300); if (dots() < 200) probe = null; } catch (e) { probe = null; } };
    P.idle = () => { const G = root.ZooGame, b = doc.body.classList, on = n => root[n] && root[n].active && root[n].active(), sheet = doc.getElementById('sheet');
      return !!(G && G.state()) && (!sheet || sheet.hidden) && !['mini-on', 'puz-on', 'minding', 'photo-on', 'building', 'visiting'].some(c => b.contains(c)) && !['ZooScenes', 'ZooDays', 'ZooMini', 'ZooHall', 'ZooPuzzles', 'ZooPhoto', 'ZooDocUI', 'ZooMindUI', 'ZooMonkStage'].some(on) && !types(doc.activeElement); };
    const again = () => { if (!due || doc.hidden) return; if (!P.idle()) return void root.setTimeout(again, 4000);
      root.fetch('/api/zoo/state', { credentials: 'same-origin' }).then(r => { if (r.ok && !doc.hidden && P.idle()){ due = false; root.location.reload(); } else root.setTimeout(again, 4000); }, () => root.setTimeout(again, 4000)); }; // never into a page that says there is no connection
    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden){ left = Date.now(); if (!probe) mark(); return; }
      if (due || !left || /^#(try|play)\b/.test(root.location.hash)) return; if (Date.now() - left > AWAY || probe && dots() === 0){ due = true; again(); }
    });
  }
  root.ZooPhone = P;
  if (typeof module === 'object' && module.exports) module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
