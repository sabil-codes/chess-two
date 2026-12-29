// What the player set for this device: how loud the music and the sounds are, less movement, larger text; and how to put
// the game on a home screen. Kept in this browser (localStorage) for each player, not in the saved zoo: a phone and a computer may differ.
//   ZooSettings.calm()    less movement? Everything that moves for show asks this, never the browser's own answer directly:
//                         until the player chooses, it is what their system asks for
//   ZooSettings.get(k), .set(k, v)   music, sounds and animals: 0 to 10 (7: as loud as the game was made); calm: true, false or null
//                         (follow the system); text: 0, 1 or 2; beeps: true or false, the small notes while somebody talks (chatter.js)
//   ZooSettings.big()     how much larger text on a canvas should be: 1, 1.15 or 1.3
//   ZooSettings.on(f)     f() after every change
// The page wears it as classes on <html>: zoo-calm, zoo-text1, zoo-text2 (settings.css).
(function (root){
  'use strict';
  const U = {}, PAGE = root.document && document.documentElement && document.documentElement.dataset || {}, KEY = 'zoo-settings' + (PAGE.who ? ':' + PAGE.who : ''), heard = new Set();
  const USUAL = { music: 7, sounds: 7, animals: 7, calm: null, text: 0, beeps: true };
  const FINE = { music: v => Number.isInteger(v) && v >= 0 && v <= 10, sounds: v => Number.isInteger(v) && v >= 0 && v <= 10, animals: v => Number.isInteger(v) && v >= 0 && v <= 10, calm: v => v === null || typeof v === 'boolean', text: v => [0, 1, 2].includes(v), beeps: v => typeof v === 'boolean' };
  const s = Object.assign({}, USUAL);
  try { const old = JSON.parse(root.localStorage.getItem(KEY) || (PAGE.back != null && root.localStorage.getItem('zoo-settings')) || 'null') || {}; /* each player their own; what this device kept before that goes to whoever has played already */ for (const k in USUAL) if (FINE[k](old[k])) s[k] = old[k]; } catch (e) {}
  const asks = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  U.get = k => s[k];
  U.system = () => !!asks.matches;
  U.calm = () => s.calm === null ? U.system() : s.calm;
  U.big = () => (root.innerWidth < 360 ? [1, 1.08, 1.15] : [1, 1.15, 1.3])[s.text]; // the same steps as settings.css
  U.on = f => { heard.add(f); return () => heard.delete(f); };
  U.set = function (k, v){
    if (!Object.prototype.hasOwnProperty.call(FINE, k) || !FINE[k](v)) return false;
    s[k] = v; try { root.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    apply(); return true;
  };
  function apply(){
    const M = root.ZooMusic; if (M && M.setLevels) M.setLevels(s.music / 7, s.sounds / 7, s.animals / 7);
    if (root.document && document.documentElement){ const c = document.documentElement.classList; c.toggle('zoo-calm', U.calm()); c.toggle('zoo-text1', s.text === 1); c.toggle('zoo-text2', s.text === 2); }
    for (const f of heard) try { f(); } catch (e) { console.warn(e); }
  }
  if (asks.addEventListener) asks.addEventListener('change', apply);
  apply();

  // ---------- the home screen ----------
  let offer = null; // Chrome's own question, kept until the button here is pressed
  if (root.addEventListener){
    root.addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; again(); });
    root.addEventListener('appinstalled', () => { offer = null; again(); });
  }
  const inApp = () => !!(root.navigator && navigator.standalone) || !!(root.matchMedia && root.matchMedia('(display-mode: standalone)').matches);
  function device(){
    const ua = root.navigator ? navigator.userAgent : '';
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'apple';
    return /Android/.test(ua) ? 'android' : 'computer';
  }
  const STEPS = {
    apple: ['Open this page in <b>Safari</b>.', 'Tap <b>Share</b>, the square with an arrow.', 'Tap <b>Add to Home Screen</b>, then <b>Add</b>.'],
    android: ['Open the browser\u2019s menu, the three dots.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.'],
    computer: ['In Chrome or Edge, press the small <b>install</b> picture at the end of the address bar.', 'In Safari on a Mac, choose <b>File</b>, then <b>Add to Dock</b>.'],
  };
  const LATER = {
    apple: 'If the icon ever opens a page that says 404, you have been signed out there. Sign in to the site in Safari, delete the icon and add it again.',
    android: 'If the icon ever opens a page that says 404, sign in to the site in your browser and open it again.',
    computer: 'If it ever opens a page that says 404, sign in to the site in your browser and open it again.',
  };
  function homeHtml(){
    if (inApp()) return '';
    const d = device(), pic = document.querySelector('link[rel="apple-touch-icon"]');
    return `<h3>On your ${d === 'computer' ? 'computer' : 'home screen'}</h3><div class="sethome">${pic ? `<img src="${pic.href}" width="64" height="64" alt="The icon: a baby bear">` : ''}<div>${offer ? '<button class="btn primary" type="button" id="setAdd">Add the zoo</button>' : `<ol>${STEPS[d].map(x => `<li>${x}</li>`).join('')}</ol>`}</div></div><p class="muted">${LATER[d]}</p>`;
  }

  // ---------- the sheet ----------
  let G = null;
  // api from game.js: sheet(html, name), PANELS, placeTune(), isOpen()
  U.attach = function (api){
    G = api;
    G.PANELS.settings = panel;
    const menu = G.PANELS.menu;
    G.PANELS.menu = function (...a){ menu(...a); const row = document.querySelector('#panel .chips'), b = document.createElement('button'); if (!row) return; b.type = 'button'; b.className = 'btn'; b.id = 'setOpen'; b.innerHTML = '&#9881;&#65039; Settings'; b.onclick = () => { root.ZooMusic.sfx('open'); panel(); }; row.appendChild(b); };
  };
  const again = () => { if (G && G.isOpen() === 'settings') panel(); };
  const slide = (id, name, v) => `<label class="setrow" for="${id}"><b>${name}</b><output id="${id}N">${v ? v : 'Off'}</output><input type="range" id="${id}" min="0" max="10" step="1" value="${v}"></label>`;
  const flip = (id, name, on, note) => `<button class="setrow flip" id="${id}" type="button" role="switch" aria-checked="${on}"><span><b>${name}</b>${note ? `<small>${note}</small>` : ''}</span><i></i></button>`;
  function panel(refresh){
    if (refresh === true) return; // the zoo's fresh numbers change nothing here, and a slider may be under a finger
    const M = root.ZooMusic, p = G.sheet(`<div class="head"><h2>Settings</h2><button class="x" type="button" data-close aria-label="Close">&times;</button></div>
      <h3>Sound</h3>${flip('setSnd', 'Sound', !M.muted())}<div id="setLv" ${M.muted() ? 'class="off"' : ''}>${slide('setMus', 'Music', s.music)}${slide('setSfx', 'Sounds', s.sounds)}${slide('setPet', 'Animal voices', s.animals)}${flip('setBeeps', 'Talking beeps', s.beeps, 'Small notes while somebody\u2019s words appear.')}</div>${root.ZooPhone && root.ZooPhone.apple() ? '<p class="muted">Nothing to hear? The zoo is quiet while silent mode is on.</p>' : ''}
      <h3>Comfort</h3>${flip('setCalm', 'Less movement', U.calm(), 'Stories become still pictures, and games sway and sparkle less.' + (s.calm === null && U.system() ? ' On because this device asks for it.' : ''))}
      <div class="setrow text"><b id="setTxt">Text size</b><span class="seg" role="group" aria-labelledby="setTxt">${['Usual', 'Large', 'Largest'].map((n, i) => `<button type="button" data-text="${i}" aria-pressed="${s.text === i}">${n}</button>`).join('')}</span></div>
      ${homeHtml()}<p class="muted">These are kept on this device only.</p>`, 'settings');
    const el = q => p.querySelector(q);
    el('#setSnd').onclick = e => { M.unlock(); M.setMuted(!M.muted()); if (!M.muted()){ G.placeTune(); M.sfx('tap'); } e.currentTarget.setAttribute('aria-checked', !M.muted()); el('#setLv').classList.toggle('off', M.muted()); };
    for (const [id, k] of [['setMus', 'music'], ['setSfx', 'sounds'], ['setPet', 'animals']]) el('#' + id).oninput = e => { const v = +e.target.value; if (v === s[k]) return; M.unlock(); U.set(k, v); el('#' + id + 'N').textContent = v || 'Off'; if (k === 'music') G.placeTune(); else if (k === 'animals'){ if (root.ZooVoice) root.ZooVoice.play('otter', 'happy'); } else M.sfx('yum'); };
    el('#setCalm').onclick = e => { U.set('calm', !U.calm()); M.sfx('tap'); e.currentTarget.setAttribute('aria-checked', U.calm()); };
    el('#setBeeps').onclick = e => { M.unlock(); U.set('beeps', !s.beeps); e.currentTarget.setAttribute('aria-checked', s.beeps); if (s.beeps && root.ZooChat) root.ZooChat.mutter('keeper', 'Like this, then.'); else M.sfx('tap'); };
    p.querySelectorAll('[data-text]').forEach(b => { b.onclick = () => { U.set('text', +b.dataset.text); M.sfx('tap'); p.querySelectorAll('[data-text]').forEach(x => x.setAttribute('aria-pressed', x === b)); b.scrollIntoView({ block: 'nearest' }); }; });
    if (el('#setAdd')) el('#setAdd').onclick = async () => { const o = offer; offer = null; try { await o.prompt(); await o.userChoice; } catch (e) {} again(); };
  }
  root.ZooSettings = U;
})(typeof self !== 'undefined' ? self : this);
