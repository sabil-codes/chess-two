// Low graphics, part 2 of 2: the switch, the offer on a slow device, and the home page's still picture. Part 1 is
// lite-head.js, which runs before each page; the server's part is server/lite.js. Loaded by site.js and by the game page.
//   SquarelessLite.on            whether this page is running with low graphics
//   SquarelessLite.set(true)     turns it on now and remembers it on this device (C2Lite.choose in lite-head.js)
(() => {
  'use strict';
  if (window.SquarelessLite) return;
  const L = window.C2Lite; if (!L) return; // not the website
  const KEY = 'squareless-lite', $ = id => document.getElementById(id);
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  // a link with ?lite=1 or ?lite=0: the server has set it already, so only note it and tidy the address
  const asked = new URLSearchParams(location.search).get('lite');
  if (asked === '1' || asked === '0'){
    put(KEY, asked);
    try { const u = new URL(location.href); u.searchParams.delete('lite'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) {}
  }

  const css = document.createElement('style');
  css.textContent = `.lite-link{font:inherit;color:var(--muted,#91a29b);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline;text-underline-offset:3px}.lite-link:hover{color:var(--ink,#e9efeb)}
.foot .lite-link{text-decoration:none}
.lite-offer{position:fixed;left:16px;bottom:16px;z-index:58;width:min(340px,calc(100vw - 32px));padding:16px 18px;border-radius:14px;background:#141f1c;color:#e9efeb;border:1px solid rgba(241,201,106,.45);box-shadow:0 12px 30px -12px #000;font:15px/1.45 "Chakra Petch",system-ui,sans-serif}
.lite-offer p{margin:4px 0 12px;color:#b3c2bb;font-size:14px}.lite-offer div{display:flex;gap:8px;flex-wrap:wrap}
.lite-offer button{font:600 14px/1 inherit;font-family:inherit;min-height:40px;padding:0 14px;border-radius:10px;border:1px solid rgba(226,234,229,.2);background:none;color:#e9efeb;cursor:pointer}.lite-offer .go{background:#e2b850;color:#1b1408;border-color:transparent}
@media (max-width:640px){.lite-offer{bottom:calc(76px + env(safe-area-inset-bottom))}}
html.lite #hero-3d .lite-hero{position:absolute;right:max(20px,calc(50% - 600px));top:50%;width:min(46vw,560px);height:auto;transform:translateY(-50%)}
@media (max-width:760px){html.lite #hero-3d .lite-hero{right:50%;top:auto;bottom:30px;width:min(88vw,42vh);transform:translateX(50%)}}
html.lite .l-down,html.lite [data-see="3d"],html.lite .pv [data-pv="dims"],html.lite #battle,html.lite #ring{display:none!important}
html.lite :is([data-item^="gear:"],[data-item^="emotes:"]) .kit-preview,html.lite :is([data-item^="gear:"],[data-item^="emotes:"]) [data-see="spot"]{display:none}
html.lite .wt-ring{height:auto;border:0;background:none;display:grid;gap:8px}html.lite .wt-ring:not(:has(.wt-say:not([hidden]))){display:none}html.lite .wt-say{position:static;margin:0}`;
  document.head.append(css);

  // ---------- the other places of the switch: the footer, Play, the account page, the board's panel. The one at the top of
  // the page is sent with it (server/lite.js). All of them are answered by lite-head.js; here they only get their words. ----------
  const words = [];
  function button(cls, off, onText){ const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.dataset.liteSwitch = ''; b.setAttribute('role', 'switch'); words.push(() => { b.textContent = L.on ? onText : off; }); return b; }
  function site(){
    const nav = document.querySelector('.foot nav');
    if (nav && !nav.querySelector('.lite-link')){ const b = button('lite-link', 'Low graphics: off', 'Low graphics: on'); b.id = 'lite-switch'; b.title = 'For slow computers: no 3D, no fighters, no effects'; nav.append(b); }
    if (/^\/play(\.html)?\/?$/.test(location.pathname) && $('intro')){
      const p = document.createElement('p'), t = document.createElement('span'); p.className = 'muted'; p.style.fontSize = '14px';
      words.push(() => { t.textContent = L.on ? 'Low graphics is on: the full game, without the 3D and the effects. ' : 'Slow computer? '; }); p.append(t, button('lite-link', 'Turn on low graphics', 'Turn it off')); $('intro').after(p);
    }
    if (/^\/account(\.html)?\/?$/.test(location.pathname) && $('pwform')){
      const c = document.createElement('section'); c.className = 'card auth stack'; c.style.cssText = '--gap:12px;max-width:440px;margin:6vh auto 0';
      c.innerHTML = '<div class="stack" style="--gap:6px"><span class="eyebrow">This device</span><h3>Low graphics</h3><p class="muted">For slow computers. The whole game, without the 3D fighters, the scenery and the effects.</p></div>';
      c.append(button('btn', 'Turn it on', 'Turn it off')); $('pwform').after(c);
    }
    const b = $('lite-btn'); if (b){ b.hidden = false; b.dataset.liteSwitch = ''; b.setAttribute('role', 'switch'); b.removeAttribute('aria-pressed'); words.push(() => { b.textContent = 'Low graphics ' + (L.on ? 'on' : 'off'); }); }
  }
  function turned(){
    for (const w of words) w();
    L.paint(); home(L.on); if (!L.on && window.C2 && C2.more && location.pathname !== '/story') C2.more(); // what was left out comes now
    for (const o of document.querySelectorAll('.lite-offer')) o.remove();
  }

  // ---------- the home page: a still throw where the 3D board was ----------
  let homeWords = null;
  function home(on){
    const box = $('hero-3d'), K = window.ChessTwoKits, had = box && box.querySelector('.lite-hero'); if (!box) return;
    if (!on){ if (had) had.remove(); if (homeWords){ for (const [e, t] of homeWords) e.textContent = t; homeWords = null; } return; }
    if (!K || had) return;
    const cv = document.createElement('canvas'), S = 1120; cv.className = 'lite-hero'; cv.width = S; cv.height = S * .86; box.append(cv);
    const x = cv.getContext('2d'), put = (type, side, X, Y, r) => {
      x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(X, Y + r * .82, r * .8, r * .2, 0, 0, 7); x.fill();
      K.drawKitPiece(x, { type, side }, X, Y, r, 'classic', {}); };
    // the felt, lit from above
    const g = x.createRadialGradient(S * .5, S * .5, 40, S * .5, S * .5, S * .5); g.addColorStop(0, '#3a5675'); g.addColorStop(.62, '#22344b'); g.addColorStop(1, 'rgba(29,43,64,0)');
    x.save(); x.scale(1, .62); x.fillStyle = g; x.beginPath(); x.arc(S * .5, S * .8, S * .5, 0, 7); x.fill(); x.restore();
    // one throw: the bishop's line to the first piece it meets
    x.strokeStyle = '#f1c96a'; x.lineWidth = 7; x.lineCap = 'round'; x.setLineDash([4, 24]); x.beginPath(); x.moveTo(S * .33, S * .56); x.lineTo(S * .66, S * .35); x.stroke();
    x.setLineDash([]); x.strokeStyle = '#e0533d'; x.lineWidth = 6; x.beginPath(); x.arc(S * .73, S * .3, S * .085, 0, 7); x.stroke();
    put('k', 'b', S * .47, S * .235, S * .088); put('n', 'b', S * .73, S * .3, S * .075);
    put('p', 'b', S * .87, S * .47, S * .064); put('r', 'w', S * .55, S * .6, S * .105); put('b', 'w', S * .25, S * .61, S * .115); put('p', 'w', S * .78, S * .66, S * .09);
    box.setAttribute('aria-label', 'A white bishop about to be thrown at a black knight');
    // the demo below the fold stands still too, so its words say what is there
    const demo = document.querySelector('.l-watch'), h = demo && demo.querySelector('h2'), p = demo && demo.querySelector('.lede'), e = demo && demo.querySelector('.eyebrow');
    homeWords = [e, h, p].filter(Boolean).map(x => [x, x.textContent]);
    if (e) e.textContent = 'The board'; if (h) h.textContent = 'One continuous board, no squares.';
    if (p) p.textContent = 'Every piece flies along its chess line at real speed and stops at the first thing it touches.';
  }

  // ---------- the offer: only on a device that looks slow, once, and never over a game ----------
  function weak(){ // what the device says about itself (lite-head.js turns it on for those by itself), and how it draws
    if (L.weak()) return true;
    try { // a graphics card that is only pretended by the processor
      const gl = document.createElement('canvas').getContext('webgl'); if (!gl) return true;
      const i = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), l = gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
      return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    } catch (e) { return false; }
  }
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  // the usual time between two frames over about three seconds, in ms; 0 when it can't be told (a hidden tab)
  const pace = () => new Promise(ok => {
    const gaps = []; let last = 0; const t0 = performance.now();
    const f = t => { if (document.hidden) return ok(0); if (last) gaps.push(t - last); last = t; if (t - t0 < 3000) requestAnimationFrame(f); else ok(gaps.sort((a, b) => a - b)[gaps.length >> 1] || 0); };
    requestAnimationFrame(f); setTimeout(() => ok(0), 9000);
  });
  const middle = () => { const g = window.ChessTwo && window.ChessTwo.G; return !!(g && g.st.running && !g.st.over) || !!document.querySelector('.wl,dialog[open],.pv:not([hidden]),.rku,.clip-sheet') || document.body.classList.contains('filming'); };
  async function look(){
    if (L.weakly) return note();
    if (L.on || get(KEY) !== null || navigator.webdriver || /Headless/.test(navigator.userAgent)) return; // chosen before, or a test
    await wait(2500); let slow = weak();
    for (let i = 0, bad = 0; !slow && i < 6; i++){ bad = await pace() > 40 ? bad + 1 : 0; slow = bad > 1; if (!slow) await wait(bad ? 1000 : 12000); }
    if (!slow) return;
    while (middle() || document.hidden) await wait(1500);
    if (get(KEY) === null) offer();
  }
  // low graphics came on by itself: say so once, with the way back
  async function note(){
    while (middle() || document.hidden) await wait(1500);
    if (get(KEY) === 'auto') card('Low graphics is on', 'This looks like a slower device, so the 3D, the fighters and the effects are off. The game is the same.', 'Keep it', '1', 'Full graphics', '0');
  }
  const offer = () => card('Is this running slowly?', 'Low graphics keeps the whole game and drops the 3D fighters, the scenery and the effects. You can switch back any time.', 'Turn it on', '1', 'No thanks', '0');
  function card(head, text, a, av, b, bv){
    const d = document.createElement('section'); d.className = 'lite-offer'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Low graphics');
    d.innerHTML = `<b>${head}</b><p>${text}</p><div><button type="button" class="go">${a}</button><button type="button">${b}</button></div>`;
    [av, bv].forEach((v, i) => d.querySelectorAll('button')[i].addEventListener('click', () => { d.remove(); L.choose(v === '1'); }));
    document.body.append(d);
    const t = setInterval(() => { if (!d.isConnected) clearInterval(t); else d.hidden = middle(); }, 500); // a game that starts gets the screen
  }

  window.SquarelessLite = { get on(){ return L.on; }, set: L.choose, weak, offer, look };
  const go = () => { site(); turned(); addEventListener('c2lite', turned); look(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
