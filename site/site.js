// Shared by every site page: the top bar, the logged-in user, small helpers.
// Pages call C2.ready(user => ...) to run once the top bar knows who is logged in.
(() => {
  'use strict';
  const C2 = window.C2 = {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  C2.esc = esc;
  // the address of a script with its version, so browsers can keep it (window.C2V comes with the page: server/assets.js)
  const V = u => window.C2V ? window.C2V(u) : u;

  C2.COUNTRIES = [
    ['AF','Afghanistan'],['AL','Albania'],['DZ','Algeria'],['AD','Andorra'],['AO','Angola'],
    ['AG','Antigua and Barbuda'],['AR','Argentina'],['AM','Armenia'],['AU','Australia'],['AT','Austria'],
    ['AZ','Azerbaijan'],['BS','Bahamas'],['BH','Bahrain'],['BD','Bangladesh'],['BB','Barbados'],
    ['BY','Belarus'],['BE','Belgium'],['BZ','Belize'],['BJ','Benin'],['BT','Bhutan'],
    ['BO','Bolivia'],['BA','Bosnia and Herzegovina'],['BW','Botswana'],['BR','Brazil'],['BN','Brunei'],
    ['BG','Bulgaria'],['BF','Burkina Faso'],['BI','Burundi'],['CV','Cabo Verde'],['KH','Cambodia'],
    ['CM','Cameroon'],['CA','Canada'],['CF','Central African Republic'],['TD','Chad'],['CL','Chile'],
    ['CN','China'],['CO','Colombia'],['KM','Comoros'],['CG','Congo'],['CR','Costa Rica'],
    ['HR','Croatia'],['CU','Cuba'],['CY','Cyprus'],['CZ','Czechia'],['CD','DR Congo'],
    ['DK','Denmark'],['DJ','Djibouti'],['DM','Dominica'],['DO','Dominican Republic'],['EC','Ecuador'],
    ['EG','Egypt'],['SV','El Salvador'],['GQ','Equatorial Guinea'],['ER','Eritrea'],['EE','Estonia'],
    ['SZ','Eswatini'],['ET','Ethiopia'],['FJ','Fiji'],['FI','Finland'],['FR','France'],
    ['GA','Gabon'],['GM','Gambia'],['GE','Georgia'],['DE','Germany'],['GH','Ghana'],
    ['GR','Greece'],['GD','Grenada'],['GT','Guatemala'],['GN','Guinea'],['GW','Guinea-Bissau'],
    ['GY','Guyana'],['HT','Haiti'],['HN','Honduras'],['HU','Hungary'],['IS','Iceland'],
    ['IN','India'],['ID','Indonesia'],['IR','Iran'],['IQ','Iraq'],['IE','Ireland'],
    ['IL','Israel'],['IT','Italy'],['JM','Jamaica'],['JP','Japan'],['JO','Jordan'],
    ['KZ','Kazakhstan'],['KE','Kenya'],['KI','Kiribati'],['KP','North Korea'],['KR','South Korea'],
    ['KW','Kuwait'],['KG','Kyrgyzstan'],['LA','Laos'],['LV','Latvia'],['LB','Lebanon'],
    ['LS','Lesotho'],['LR','Liberia'],['LY','Libya'],['LI','Liechtenstein'],['LT','Lithuania'],
    ['LU','Luxembourg'],['MG','Madagascar'],['MW','Malawi'],['MY','Malaysia'],['MV','Maldives'],
    ['ML','Mali'],['MT','Malta'],['MH','Marshall Islands'],['MR','Mauritania'],['MU','Mauritius'],
    ['MX','Mexico'],['FM','Micronesia'],['MD','Moldova'],['MC','Monaco'],['MN','Mongolia'],
    ['ME','Montenegro'],['MA','Morocco'],['MZ','Mozambique'],['MM','Myanmar'],['NA','Namibia'],
    ['NR','Nauru'],['NP','Nepal'],['NL','Netherlands'],['NZ','New Zealand'],['NI','Nicaragua'],
    ['NE','Niger'],['NG','Nigeria'],['MK','North Macedonia'],['NO','Norway'],['OM','Oman'],
    ['PK','Pakistan'],['PW','Palau'],['PS','Palestine'],['PA','Panama'],['PG','Papua New Guinea'],
    ['PY','Paraguay'],['PE','Peru'],['PH','Philippines'],['PL','Poland'],['PT','Portugal'],
    ['QA','Qatar'],['RO','Romania'],['RU','Russia'],['RW','Rwanda'],['KN','Saint Kitts and Nevis'],
    ['LC','Saint Lucia'],['VC','Saint Vincent and the Grenadines'],['WS','Samoa'],['SM','San Marino'],['ST','Sao Tome and Principe'],
    ['SA','Saudi Arabia'],['SN','Senegal'],['RS','Serbia'],['SC','Seychelles'],['SL','Sierra Leone'],
    ['SG','Singapore'],['SK','Slovakia'],['SI','Slovenia'],['SB','Solomon Islands'],['SO','Somalia'],
    ['ZA','South Africa'],['SS','South Sudan'],['ES','Spain'],['LK','Sri Lanka'],['SD','Sudan'],
    ['SR','Suriname'],['SE','Sweden'],['CH','Switzerland'],['SY','Syria'],['TW','Taiwan'],
    ['TJ','Tajikistan'],['TZ','Tanzania'],['TH','Thailand'],['TL','Timor-Leste'],['TG','Togo'],
    ['TO','Tonga'],['TT','Trinidad and Tobago'],['TN','Tunisia'],['TR','Turkey'],['TM','Turkmenistan'],
    ['TV','Tuvalu'],['UG','Uganda'],['UA','Ukraine'],['AE','United Arab Emirates'],['GB','United Kingdom'],
    ['US','United States'],['UY','Uruguay'],['UZ','Uzbekistan'],['VU','Vanuatu'],['VA','Vatican City'],
    ['VE','Venezuela'],['VN','Vietnam'],['YE','Yemen'],['ZM','Zambia'],['ZW','Zimbabwe']
  ];

  C2.flag = (code) => {
    if (!code) return '';
    const upper = String(code).toUpperCase();
    if (upper.length !== 2 || !/^[A-Z]{2}$/.test(upper)) return '';
    const pts = [...upper].map(c => 0x1F1E6 + c.charCodeAt(0) - 65);
    const flagChar = String.fromCodePoint(...pts);
    let name = upper;
    if (C2.COUNTRIES) {
      const found = C2.COUNTRIES.find(c => c[0] === upper);
      if (found) name = found[1];
    }
    return '<span class="flag" title="' + esc(name) + '">' + flagChar + '</span>';
  };

  // Deterministic geometric SVG emblem for each player.
  C2.avatar = u => {
    const name = String((u && (u.username || u.name)) || u || '?');
    const seedKey = String((u && u.avatar) || name);
    let h = 2166136261;
    for (let i = 0; i < seedKey.length; i++){ h ^= seedKey.charCodeAt(i); h = Math.imul(h, 16777619); }
    const hue = Math.abs(h) % 360;
    const shape = Math.abs(h >>> 8) % 4;
    const initial = esc((name[0] || '?').toUpperCase());
    const motif = shape === 0
      ? '<polygon points="12,2 22,12 12,22 2,12" fill="none" stroke="currentColor" stroke-width="1.6"/>'
      : shape === 1
      ? '<polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="none" stroke="currentColor" stroke-width="1.6"/>'
      : shape === 2
      ? '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>'
      : '<rect x="5" y="5" width="14" height="14" rx="3" transform="rotate(22 12 12)" fill="none" stroke="currentColor" stroke-width="1.6"/>';
    return `<span class="avatar" style="position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(135deg,hsl(${hue} 46% 28%),hsl(${(hue + 48) % 360} 42% 18%));color:#f5f1e6;border:1px solid hsl(${hue} 65% 62% / .45)" aria-hidden="true">`
      + `<svg viewBox="0 0 24 24" width="22" height="22" style="position:absolute;inset:0;width:100%;height:100%;opacity:.42;color:hsl(${hue} 78% 72%)">${motif}</svg>`
      + `<span style="position:relative;z-index:1;font-size:.82em;font-weight:700">${initial}</span></span>`;
  };

  // Coins: the in-game currency for piece kits. setCoins updates the top bar after a purchase.
  C2.fmtCoins = n => Number(n || 0).toLocaleString('en-US');
  // (overnight) the balance counts up or down to the new number, and the chip bumps when Coins come in
  C2.setCoins = n => {
    const el = document.getElementById('nav-coins'); if (!el) return;
    const from = Number(String(el.textContent).replace(/[^0-9-]/g, '')) || 0, to = Number(n || 0);
    if (el._t) cancelAnimationFrame(el._t);
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (from === to || still || !window.requestAnimationFrame){ el.textContent = C2.fmtCoins(to); return; }
    const chip = el.closest('.coin-chip'); if (chip){ chip.classList.remove('gain', 'spend'); void chip.offsetWidth; chip.classList.add(to > from ? 'gain' : 'spend'); }
    const t0 = performance.now(), ms = Math.min(900, 300 + Math.abs(to - from) / 4);
    const tick = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = C2.fmtCoins(Math.round(from + (to - from) * e)); if (k < 1) el._t = requestAnimationFrame(tick); else el._t = 0; };
    el._t = requestAnimationFrame(tick);
  };

  // playing with no connection, and "Install the app" (site/offline.js)
  const offline = new Promise(ok => { const s = document.createElement('script'); s.src = V('/offline.js'); s.onload = s.onerror = ok; document.head.append(s); });

  C2.api = async (url, body, method) => {
    let res = null, data = null;
    try {
      res = await fetch(url, {
        method: method || (body ? 'POST' : 'GET'),
        headers: body ? { 'content-type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'same-origin',
        // on a page saved for offline play, don't wait long for an answer that may never come
        signal: window.C2SAVED && window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
      });
      try { data = await res.json(); } catch (e) {}
    } catch (e) {}
    // no answer, or the tunnel's own "nobody home" page: puzzles can go on without the server (site/offline.js)
    if (!res || (!data && res.status >= 502)) { await offline; if (window.SquarelessOffline) return window.SquarelessOffline.answer(url, body); throw new Error('The site can\u2019t be reached. Check your connection and try again.'); }
    if (!res.ok) { const err = new Error((data && data.error) || 'Something went wrong. Try again.'); err.status = res.status; throw err; }
    return data;
  };

  // Where to go after signing in, from ?next=. Only a page of this site: anyone can send a link with a javascript: address
  // or another website in it.
  C2.safeNext = v => {
    try { const u = new URL(v, location.origin); return /^\/(?![\/\\])/.test(v) && u.origin === location.origin ? u.pathname.replace(/^\/+/, '/') + u.search + u.hash : ''; }
    catch (e) { return ''; }
  };

  C2.ago = t => {
    const s = Math.max(1, Math.round((Date.now() - t) / 1000));
    if (s < 60) return 'just now';
    const m = Math.round(s / 60); if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60); if (h < 24) return h + ' h ago';
    const d = Math.round(h / 24); if (d < 30) return d + (d === 1 ? ' day ago' : ' days ago');
    return new Date(t).toLocaleDateString();
  };

  C2.toast = text => {
    let el = document.querySelector('.toast');
    if (!el){ el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
    el.textContent = text; el.classList.add('on');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2600);
  };

  const here = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  const link = (href, text, keep) => `<a href="${href}"${keep ? ' class="keep"' : ''}${here === href.replace(/\.html$/, '') ? ' aria-current="page"' : ''}>${text}</a>`;

  // 8-bit page music (site/music.js): a theme on the home page, the story, the shop and the pass, after the first click,
  // with a small button in the top bar to turn it off (remembered). The game page plays its own battle themes.
  const PAGE_MUSIC = { '/': 'menu', '/story': 'story', '/shop': 'menu', '/battlepass': 'menu', '/play': 'menu' };
  function pageMusic(bar){
    const theme = PAGE_MUSIC[here]; if (!theme) return;
    const go = () => {
      const M = window.SquarelessMusic; if (!M) return;
      const acc = bar.querySelector('.account');
      if (acc && !bar.querySelector('#music-toggle')){
        const b = document.createElement('button'); b.className = 'btn ghost sm'; b.id = 'music-toggle';
        const sync = () => { b.textContent = M.on() ? '\u266B Music on' : '\u266B Music off'; b.setAttribute('aria-pressed', String(M.on())); };
        b.addEventListener('click', () => { M.toggle(); if (M.on()) M.play(theme); sync(); });
        sync(); acc.prepend(b);
      }
      M.play(theme);
    };
    if (window.SquarelessMusic) return go();
    if (!window.SquarelessSfx){ const f = document.createElement('script'); f.src = V('/sfx.js'); f.defer = true; document.head.append(f); }
    const sc = document.createElement('script'); sc.src = V('/music.js'); sc.onload = go; document.head.append(sc);
  }

  // a small click under the main buttons, on the pages that load the sound effects (site/sfx.js); off with Sound
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.btn'); if (b && !b.disabled && window.SquarelessSfx) window.SquarelessSfx.play('click', .6); });

  // page backdrops from the overnight art run (site/art/backdrops/*), behind the page, faded so text stays easy to read
  const BACKDROP = { '/': 'home', '/story': 'story', '/shop': 'shop', '/battlepass': 'battlepass', '/about': 'about', '/play': 'game' };
  function backdrop(){
    const id = BACKDROP[here]; if (!id) return;
    const apply = () => {
      const A = window.SquarelessArt || {}, k = 'backdrops/' + id; if (!A[k]) return;
      const dark = matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
      const veil = dark ? 'rgba(15,23,21,.86)' : 'rgba(236,240,236,.84)';
      document.body.classList.add('has-backdrop');
      document.body.style.backgroundImage = `linear-gradient(${veil}, ${veil}), url(/art/${k}.${A[k]})`;
      document.body.style.backgroundSize = 'cover'; document.body.style.backgroundAttachment = 'fixed'; document.body.style.backgroundPosition = 'center';
    };
    if (window.SquarelessArt) return apply();
    const sc = document.createElement('script'); sc.src = V('/art/index.js'); sc.onload = apply; document.head.append(sc);
  }
  backdrop();

  function topbar(user){
    const bar = document.createElement('header');
    bar.className = 'topbar';
    let whoHTML = '';
    if (user) {
      whoHTML = `<a class="coin-chip" href="/shop#get-coins" title="Your Coins: spend them on piece kits"><i class="coin" aria-hidden="true"></i><span id="nav-coins">${C2.fmtCoins(user.coins)}</span><span class="sr-only"> Coins</span></a>`;
      whoHTML += `<a class="who" href="/account" title="${esc(user.username)}">${C2.avatar(user)}<span class="who-name">${esc(user.username)}</span>`;
      if (user.country) whoHTML += ' ' + C2.flag(user.country);
      whoHTML += '</a>';
      if (user.is_guest) whoHTML += ' <a class="btn sm" href="/account">Save account</a>';
      if (user.is_admin) whoHTML += ' <a class="btn ghost sm" id="replay-intro" href="/?welcome=1" title="Admin: play the opening welcome again">Replay intro</a>';
      whoHTML += ' <button class="btn ghost sm" id="logout">Log out</button>';
    } else {
      whoHTML = `<button class="btn ghost sm" data-guest>Play as guest</button><a class="btn ghost sm" href="/login">Log in</a><a class="btn primary sm" href="/signup">Sign up</a>`;
    }
    bar.innerHTML = `<div class="container">
      <a class="brand" href="/"><i aria-hidden="true"></i>Squareless Chess</a>
      <nav class="nav">${link('/play', 'Play', true)}${link('/daily', 'Daily')}${link('/boss', 'Boss')}${link('/chess', 'Regular chess')}${link('/story', 'Story')}${link('/battlepass', 'Pass')}${link('/puzzles', 'Puzzles')}${link('/shop', 'Shop')}${user ? link('/friends', 'Friends<span class="dot" id="friends-dot" hidden></span>', true) : ''}${link('/leaderboard', 'Leaderboard')}${link('/rules', 'How to play')}</nav>
      <span class="pts-badge" id="online-pill" title="Players online" style="display:inline-flex;align-items:center;gap:6px;white-space:nowrap"><span style="width:7px;height:7px;border-radius:50%;background:#5cc28f;display:inline-block" aria-hidden="true"></span><span id="online-num">2,400+</span> online</span>
      <div class="account">${whoHTML}</div>
    </div>`;
    document.body.prepend(bar);
    pageMusic(bar);
    // (v4.5) phones: the top menu only has room for Play, so every page gets a tab bar along the bottom
    const tabs = document.createElement('nav');
    tabs.className = 'tabbar'; tabs.setAttribute('aria-label', 'Sections');
    const tab = (href, icon, text) => `<a href="${href}"${here === href ? ' aria-current="page"' : ''}><span aria-hidden="true">${icon}</span>${text}</a>`;
    tabs.innerHTML = tab('/play', '\u265E', 'Play') + tab('/daily', '\u2600', 'Daily') + tab('/chess', '\u265A', 'Regular') + tab('/story', '\u2694', 'Story') + tab('/puzzles', '\u2726', 'Puzzles') + tab('/shop', '\u25C8', 'Shop') + tab('/character', '\u263A', 'Avatar') + tab('/leaderboard', '\u2655', 'Ranks');
    document.body.append(tabs);
    const out = bar.querySelector('#logout');
    if (out) out.addEventListener('click', async () => { await C2.api('/api/logout', {}); location.href = '/'; });
  }

  function footer(){
    let f = document.querySelector('footer.footer');
    if (!f){ f = document.createElement('footer'); f.className = 'footer'; document.body.append(f); }
    f.innerHTML = `<div class="container foot"><span>Squareless Chess</span><nav>${link('/about', 'About')}${link('/rules', 'How to play')}${link('/leaderboard', 'Leaderboard')}${link('/ladder', 'Ladder')}${link('/tournaments', 'Tournaments')}${link('/watch', 'Watch live')}${link('/boss', 'Weekly boss')}${link('/privacy', 'Privacy')}</nav></div>`
      + `<div class="container" style="font-size:12px;opacity:.6;margin-top:6px">* This site contains simulated players as a proof of concept.</div>`;
  }

  const MODE = { turns: 'turn-based', realtime: 'real-time', chess: 'regular chess' };
  C2.MODE = MODE;
  // where a challenge is played: regular chess has its own page
  C2.gameUrl = c => (c.mode === 'chess' ? '/chess?challenge=' : '/chess-two/?challenge=') + encodeURIComponent(c.id);

  // A small dialog to challenge a player: pick the mode and rated or not, then go to the game and wait for them.
  C2.challenge = name => {
    const d = document.createElement('dialog');
    d.className = 'dialog';
    d.innerHTML = `<form method="dialog" class="stack" style="--gap:16px">
      <h3>Challenge ${esc(name)}</h3>
      <div class="field"><label>Game</label><div class="seg" data-k="mode"><button type="button" data-v="turns" aria-pressed="true">Turn-based</button><button type="button" data-v="realtime" aria-pressed="false">Real-time</button><button type="button" data-v="chess" aria-pressed="false">Regular chess</button></div></div>
      <div class="field" data-tc hidden><label for="ch-tc">Clock</label><select class="input" id="ch-tc"><option value="3+2">3 min + 2 s a move</option><option value="5+0">5 min</option><option value="10+0" selected>10 min</option><option value="15+10">15 min + 10 s a move</option><option value="30+0">30 min</option></select></div>
      <div class="field"><label>Rating</label><div class="seg" data-k="rated"><button type="button" data-v="1" aria-pressed="true">Rated</button><button type="button" data-v="0" aria-pressed="false">Unrated</button></div>
        <span class="hint">Rated games change both players’ ratings. Official rules are used either way.</span></div>
      <p class="error" role="alert" hidden></p>
      <div class="row" style="display:flex;gap:10px;justify-content:flex-end"><button class="btn ghost" value="cancel">Cancel</button><button class="btn primary" type="button" id="send">Send challenge</button></div>
    </form>`;
    document.body.append(d);
    const val = { mode: 'turns', rated: '1' };
    for (const seg of d.querySelectorAll('.seg')) seg.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      for (const x of seg.children) x.setAttribute('aria-pressed', String(x === b));
      val[seg.dataset.k] = b.dataset.v;
      d.querySelector('[data-tc]').hidden = val.mode !== 'chess';
    });
    d.querySelector('#send').addEventListener('click', async () => {
      const err = d.querySelector('.error'); err.hidden = true;
      try {
        const c = await C2.api('/api/challenges', { to: name, mode: val.mode, rated: val.rated === '1', tc: d.querySelector('#ch-tc').value });
        location.href = C2.gameUrl(c);
      } catch (x) { err.textContent = x.message; err.hidden = false; }
    });
    d.addEventListener('close', () => d.remove());
    d.showModal();
  };

  // Incoming challenges pop up on every page; the Friends link gets a dot for anything waiting on you.
  function watchInvites(user){
    const shown = new Set();
    const box = document.createElement('div'); box.className = 'invites'; box.setAttribute('aria-live', 'polite');
    document.body.append(box);
    async function poll(){
      if (document.hidden) return;
      let ch, fr;
      try { [ch, fr] = await Promise.all([C2.api('/api/challenges'), C2.api('/api/friends')]); } catch (e) { return; }
      const dot = document.getElementById('friends-dot');
      if (dot) dot.hidden = !(ch.incoming.length || fr.incoming.length);
      const open = new Set(ch.incoming.map(c => c.id));
      for (const card of [...box.children]) if (card.dataset.id !== 'tournament' && !open.has(card.dataset.id)) card.remove();
      for (const c of ch.incoming){
        if (shown.has(c.id)) continue;
        shown.add(c.id);
        const card = document.createElement('div'); card.className = 'invite card'; card.dataset.id = c.id;
        card.innerHTML = `<b>${esc(c.from.username)}</b> challenges you to ${c.rated ? 'a rated' : 'an unrated'} ${MODE[c.mode]} game.
          <div style="display:flex;gap:8px;margin-top:12px"><button class="btn primary sm" data-a="accept">Accept</button><button class="btn sm" data-a="decline">Decline</button></div>`;
        card.addEventListener('click', async e => {
          const b = e.target.closest('button'); if (!b) return;
          try {
            await C2.api('/api/challenges/' + encodeURIComponent(c.id) + '/' + b.dataset.a, {});
            if (b.dataset.a === 'accept') location.href = C2.gameUrl(c);
            else card.remove();
          } catch (x) { C2.toast(x.message); card.remove(); }
        });
        box.append(card);
      }
    }
    poll(); setInterval(poll, 8000);
    document.addEventListener('visibilitychange', poll);
  }

  // Play as a guest: no form, a generated name and real ratings; the account can be saved later on /account.
  C2.guest = async next => {
    try { await C2.api('/api/guest', {}); location.href = next || C2.safeNext(new URLSearchParams(location.search).get('next')) || '/play'; }
    catch (x) { C2.toast(x.message); }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-guest]');
    if (b){ e.preventDefault(); C2.guest(b.dataset.guest || undefined); }
  });

  let resolveUser;
  C2.user = new Promise(r => { resolveUser = r; });
  C2.ready = fn => C2.user.then(fn);
  document.addEventListener('DOMContentLoaded', async () => {
    let user = null;
    try { user = (await C2.api('/api/session')).user; } catch (e) {}
    topbar(user);
    footer();
    // (v4.6) a joke from the factory under a page's heading: <p data-bit="shop|story|battlepass"> (site/content-pack.js bits)
    const B = window.SquarelessContent && window.SquarelessContent.bits;
    for (const e of document.querySelectorAll('[data-bit]')){ const a = B && B[e.dataset.bit]; if (a && a.length) e.textContent = a[Math.floor(Math.random() * a.length)]; else e.hidden = true; }
    resolveUser(user);
    if (user) watchInvites(user);
    if (user){ const s = document.createElement('script'); s.src = V('/tournament-alert.js'); document.head.append(s); } // a card when a tournament you joined is about to start
    // a promotion earned since the last visit is shown on the next page opened (site/rankup.js)
    if (user && !/welcome=1/.test(location.search)) C2.api('/api/me/rank').then(k => { if (!k.promo) return; const sc = document.createElement('script'); sc.src = V('/rankup.js'); sc.onload = () => window.SquarelessRankUp && window.SquarelessRankUp.check(); if (window.SquarelessRankUp) sc.onload(); else document.head.append(sc); }).catch(() => {});
    const pollPresence = async () => {
      try {
        const res = await fetch('/api/presence', { credentials: 'same-origin' });
        if (!res.ok) return;
        const data = await res.json();
        const numEl = document.getElementById('online-num');
        if (numEl && data && data.online != null) numEl.textContent = Number(data.online).toLocaleString();
        const heroCount = document.getElementById('live-count');
        if (heroCount && data && data.online != null) heroCount.textContent = Number(data.online).toLocaleString();
        window.__c2presence = data;
        window.dispatchEvent(new CustomEvent('c2:presence', { detail: data }));
      } catch (_) {}
    };
    pollPresence();
    setInterval(() => { if (!document.hidden) pollPresence(); }, 20000);
  });

  // auth forms: <form data-auth="/api/login" data-next="/play">
  document.addEventListener('submit', async e => {
    const f = e.target.closest('form[data-auth]');
    if (!f) return;
    e.preventDefault();
    const btn = f.querySelector('button[type=submit]'), err = f.querySelector('.error');
    const label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>' + label;
    err.hidden = true;
    try {
      await C2.api(f.dataset.auth, Object.fromEntries(new FormData(f)));
      location.href = C2.safeNext(new URLSearchParams(location.search).get('next')) || f.dataset.next || '/';
    } catch (x) {
      err.textContent = x.message; err.hidden = false;
      btn.disabled = false; btn.innerHTML = label;
    }
  });
})();
