// Shared by every site page: the top bar, the logged-in user, small helpers.
// Pages call C2.ready(user => ...) to run once the top bar knows who is logged in.
(() => {
  'use strict';
  const C2 = window.C2 = {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  C2.esc = esc;
  // the address of a script with its version, so browsers can keep it (window.C2V comes with the page: server/assets.js)
  const V = u => window.C2V ? window.C2V(u) : u;
  // the logo (site/icons/mark.svg), kept in here so it shows at once, and with no connection too
  const MARK = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><radialGradient id="a" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#efe6cf"/><stop offset="1" stop-color="#c4b792"/></radialGradient><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe3a0"/><stop offset=".5" stop-color="#d9a441"/><stop offset="1" stop-color="#8a6418"/></linearGradient></defs><circle cx="24" cy="24" r="23" fill="url(#b)"/><circle cx="24" cy="24" r="20.4" fill="url(#a)"/><circle cx="24" cy="24" r="17.2" fill="none" stroke="#c9963a" stroke-width="1"/><path transform="translate(8.6 7.6) scale(1.28)" d="M9.2 2.3l1.75 1.95c4.9.35 8.05 3.75 8.05 9.1 0 1.8-.25 3.45-.7 4.95H7.1c-.1-2.6 1.1-4.3 3-5.75 1.05-.8 1.5-1.5 1.45-2.45-1.1 1.05-2.3 1.45-3.75 1.4l-1.5 1.35c-.4.35-.95.35-1.3 0l-1-1c-.35-.35-.4-.9-.1-1.3l3-4.35c.1-1.55.85-2.75 2.05-3.4zM5.4 19.2h13.2a.9.9 0 0 1 .9.9v1.5h-15v-1.5a.9.9 0 0 1 .9-.9z" fill="#1c1712"/></svg>');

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
    const k = C2.COUNTRIES.findIndex(c => c[0] === upper);
    if (k < 0) return '';
    // drawn flags (site/icons/flags.webp, 15 across, in the order of COUNTRIES): Windows has no flag emoji, so players there saw letters
    const name = esc(C2.COUNTRIES[k][1]), rows = Math.ceil(C2.COUNTRIES.length / 15);
    return `<span class="flag" role="img" aria-label="${name}" title="${name}" style="background-position:${(k % 15 / 14 * 100).toFixed(3)}% ${(Math.floor(k / 15) / (rows - 1) * 100).toFixed(3)}%"></span>`;
  };

  // The six chess silhouettes and the menu icons, drawn on a 24 by 24 grid.
  C2.GLYPH = {
    p: 'M12 2.6a3.9 3.9 0 0 1 2.55 6.85h1.5a.95.95 0 0 1 0 1.9H14.5c.15 3.05 1.05 5.2 3.05 6.95H6.45c2-1.75 2.9-3.9 3.05-6.95H7.95a.95.95 0 0 1 0-1.9h1.5A3.9 3.9 0 0 1 12 2.6zM5.9 19.2h12.2a.9.9 0 0 1 .9.9v1.5H5v-1.5a.9.9 0 0 1 .9-.9z',
    r: 'M5.6 3h3v2h1.9V3h3v2h1.9V3h3v5.1l-1.9 1.7.7 8.5H6.8l.7-8.5-1.9-1.7zM5.4 19.2h13.2a.9.9 0 0 1 .9.9v1.5h-15v-1.5a.9.9 0 0 1 .9-.9z',
    n: 'M9.2 2.3l1.75 1.95c4.9.35 8.05 3.75 8.05 9.1 0 1.8-.25 3.45-.7 4.95H7.1c-.1-2.6 1.1-4.3 3-5.75 1.05-.8 1.5-1.5 1.45-2.45-1.1 1.05-2.3 1.45-3.75 1.4l-1.5 1.35c-.4.35-.95.35-1.3 0l-1-1c-.35-.35-.4-.9-.1-1.3l3-4.35c.1-1.55.85-2.75 2.05-3.4zM5.4 19.2h13.2a.9.9 0 0 1 .9.9v1.5h-15v-1.5a.9.9 0 0 1 .9-.9z',
    b: 'M12 1.7a1.55 1.55 0 0 1 1.1 2.6c2.6 1.6 4.3 4.3 4.3 6.6 0 1.7-.8 2.9-2.1 3.7l1.4 3.7H7.3l1.4-3.7c-1.3-.8-2.1-2-2.1-3.7 0-2.3 1.7-5 4.3-6.6A1.55 1.55 0 0 1 12 1.7zM5.4 19.2h13.2a.9.9 0 0 1 .9.9v1.5h-15v-1.5a.9.9 0 0 1 .9-.9z',
    q: 'M12 2a1.5 1.5 0 0 1 .75 2.8l1.95 5 2.75-3.55a1.45 1.45 0 1 1 1.6.75l-1.85 7.6.35 3.7H6.45l.35-3.7-1.85-7.6a1.45 1.45 0 1 1 1.6-.75L9.3 9.8l1.95-5A1.5 1.5 0 0 1 12 2zM5.4 19.2h13.2a.9.9 0 0 1 .9.9v1.5h-15v-1.5a.9.9 0 0 1 .9-.9z',
    k: 'M11 1.6h2v1.6h1.7v1.9H13v1.8c.9.35 1.6 1 2 1.85 2.9-1.45 6 .15 6 3.15 0 2.1-1.35 3.75-3.35 4.65l.25 1.75H6.1l.25-1.75C4.35 15.65 3 14 3 11.9c0-3 3.1-4.6 6-3.15.4-.85 1.1-1.5 2-1.85V5.1H9.3V3.2H11zM5.4 19.2h13.2a.9.9 0 0 1 .9.9v1.5h-15v-1.5a.9.9 0 0 1 .9-.9z'
  };
  const ICON = {
    play: C2.GLYPH.n, regular: C2.GLYPH.k,
    daily: 'M12 7.2a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6zM19.0 11.05L22.6 11.05L22.6 12.95L19.0 12.95zM17.62 16.28L20.17 18.82L18.82 20.17L16.28 17.62zM12.95 19.0L12.95 22.6L11.05 22.6L11.05 19.0zM7.72 17.62L5.18 20.17L3.83 18.82L6.38 16.28zM5.0 12.95L1.4 12.95L1.4 11.05L5.0 11.05zM6.38 7.72L3.83 5.18L5.18 3.83L7.72 6.38zM11.05 5.0L11.05 1.4L12.95 1.4L12.95 5.0zM16.28 6.38L18.82 3.83L20.17 5.18L17.62 7.72z',
    story: 'M11.2 6.1C9.2 4.6 6.5 4 3.6 4.3c-.6.1-1.1.6-1.1 1.2v12.4c0 .7.6 1.2 1.3 1.2 2.7-.2 5.1.3 7.4 1.5zM12.8 6.1c2-1.5 4.7-2.1 7.6-1.8.6.1 1.1.6 1.1 1.2v12.4c0 .7-.6 1.2-1.3 1.2-2.7-.2-5.1.3-7.4 1.5z',
    puzzles: 'M10.6 6.3a2.5 2.5 0 1 1 3.8 0h3.1c.8 0 1.5.7 1.5 1.5v3.3a2.5 2.5 0 1 0 0 3.8v4.1c0 .8-.7 1.5-1.5 1.5h-3.2a2.5 2.5 0 1 0-3.8 0H5c-.8 0-1.5-.7-1.5-1.5V7.8c0-.8.7-1.5 1.5-1.5z',
    shop: 'M8 8V7a4 4 0 0 1 8 0v1h2.3c.7 0 1.3.5 1.4 1.2l1.2 10.2c.1.9-.6 1.6-1.4 1.6H4.5c-.8 0-1.5-.7-1.4-1.6L4.3 9.2C4.4 8.5 5 8 5.7 8zm1.8 0h4.4V7a2.2 2.2 0 0 0-4.4 0z',
    avatar: 'M12 3a4.6 4.6 0 1 1 0 9.2A4.6 4.6 0 0 1 12 3zM12 13.6c4.9 0 8.6 2.5 8.6 6 0 .9-.7 1.5-1.5 1.5H4.9c-.8 0-1.5-.6-1.5-1.5 0-3.5 3.7-6 8.6-6z',
    sound: 'M4.2 9.2h3.3l4.3-3.7c.5-.4 1.2-.1 1.2.6v11.8c0 .7-.7 1-1.2.6l-4.3-3.7H4.2c-.6 0-1-.4-1-1v-3.6c0-.6.4-1 1-1zM15.6 9.1l1.1-1.3a5.6 5.6 0 0 1 0 8.4l-1.1-1.3a3.9 3.9 0 0 0 0-5.8zM18.3 6l1.1-1.3a9.8 9.8 0 0 1 0 14.6L18.3 18a8.1 8.1 0 0 0 0-12z',
    menu: 'M4 6.2h16v2H4zM4 11h16v2H4zM4 15.8h16v2H4z',
    ranks: 'M7 3h10c.5 0 .9.4.9.9V5h2.2c.6 0 1 .4 1 1v1.2c0 2.5-1.7 4.4-4.1 4.7a5.4 5.4 0 0 1-3.8 2.9v2.4h2.1c.8 0 1.5.6 1.6 1.4l.2 1.6c0 .4-.3.8-.7.8H7.6c-.4 0-.7-.4-.7-.8l.2-1.6c.1-.8.8-1.4 1.6-1.4h2.1v-2.4A5.4 5.4 0 0 1 7 11.9C4.6 11.6 2.9 9.7 2.9 7.2V6c0-.6.4-1 1-1h2.2V3.9c0-.5.4-.9.9-.9zM6.1 6.8H4.7v.4c0 1.3.7 2.4 1.7 2.8-.2-.8-.3-1.7-.3-2.6zM17.9 6.8v.6c0 .9-.1 1.8-.3 2.6 1-.4 1.7-1.5 1.7-2.8v-.4z',
  };
  C2.icon = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${ICON[k] || C2.GLYPH[k] || ''}"/></svg>`;

  const hex = (h, s, l) => { const a = s * Math.min(l, 100 - l) / 1e4; return '#' + [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join(''); };
  // Each player's emblem: a round puck in their own two colours with one of the chess silhouettes, always the same for a name.
  C2.avatar = (u, size) => {
    const name = String((u && (u.username || u.name)) || u || '?');
    const seedKey = String((u && u.avatar) || name);
    let h = 2166136261;
    for (let i = 0; i < seedKey.length; i++){ h ^= seedKey.charCodeAt(i); h = Math.imul(h, 16777619); }
    h = (h ^ h >>> 13) >>> 0;
    const hue = h % 360, hue2 = (hue + 40 + (h >>> 9) % 50) % 360, k = 'pnbrqk'[(h >>> 17) % 6], turn = (h >>> 21) % 4 * 45, id = 'e' + h.toString(36);
    return `<span class="avatar${size ? ' ' + size : ''}" aria-hidden="true"><svg viewBox="0 0 48 48"><defs>`
      + `<radialGradient id="${id}" cx=".34" cy=".26" r=".95"><stop offset="0" stop-color="${hex(hue, 70, 62)}"/><stop offset=".55" stop-color="${hex(hue, 58, 40)}"/><stop offset="1" stop-color="${hex(hue2, 55, 20)}"/></radialGradient></defs>`
      + `<circle cx="24" cy="24" r="24" fill="${hex(hue, 45, 74)}"/><circle cx="24" cy="24" r="21.6" fill="url(#${id})"/>`
      + `<path d="M24 24L2.4 24A21.6 21.6 0 0 1 24 2.4zM24 24L45.6 24A21.6 21.6 0 0 1 24 45.6z" fill="${hex(hue2, 60, 55)}" opacity=".28" transform="rotate(${turn} 24 24)"/>`
      + `<circle cx="24" cy="24" r="18.4" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1"/>`
      + `<path transform="translate(9 8.6) scale(1.25)" d="${C2.GLYPH[k]}" fill="#000" opacity=".3"/><path transform="translate(9 7.6) scale(1.25)" d="${C2.GLYPH[k]}" fill="#fbf6e9"/></svg></span>`;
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

  // The picture for an id in site/art/index.js, or '' when there is none: C2.art('chapters/rivals') -> '/art/chapters/rivals.webp'
  C2.art = (...ids) => { const A = window.SquarelessArt || {}; for (const id of ids) if (A[id]) return '/art/' + id + '.' + A[id]; return ''; };
  // The picture for a Battle Pass reward or a Shop item, by its type and id
  C2.rewardArt = r => {
    if (!r) return '';
    if (r.type === 'coins') return C2.art('rewards/coins'); if (r.type === 'xp-boost') return C2.art('rewards/xp-boost');
    const id = r.id || String(r.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    // a player look has its own picture already, taken from its 3D model
    return C2.art('rewards/' + id, 'items/' + id, 'items/gear-' + id) || (/^skin-[a-z]+$/.test(id) ? '/avatars3d/pics/' + id.replace('-', '_') + '-front.webp' : '');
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

  // optional extras a player turns on at /extras, kept on this device: 'rivals' (the parody characters), 'jokes', 'tiers' (the first names of two tiers)
  const EXTRAS = 'squareless-extras', extras = () => { try { return JSON.parse(localStorage.getItem(EXTRAS) || '{}') || {}; } catch (e) { return {}; } };
  C2.extra = k => !!extras()[k];
  C2.setExtra = (k, on) => { try { localStorage.setItem(EXTRAS, JSON.stringify({ ...extras(), [k]: !!on })); } catch (e) {} };
  C2.toast = text => {
    let el = document.querySelector('.toast');
    if (!el){ el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
    el.textContent = text; el.classList.add('on');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2600);
  };

  // This script is deferred, so the page has been read by the time it runs, but the scripts after it may still be on their way
  // (Three.js is big). The top bar doesn't wait for them; allIn says when they have all run, as DOMContentLoaded does.
  const whenRead = f => { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); };
  const allIn = new Promise(ok => { if (document.readyState === 'complete') return ok(); document.addEventListener('DOMContentLoaded', () => ok()); addEventListener('load', () => ok()); });

  const here = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  const link = (href, text, cls) => `<a href="${href}"${cls ? ` class="${cls}"` : ''}${here === href.replace(/\.html$/, '') ? ' aria-current="page"' : ''}>${text}</a>`;

  // quiet music on every page but these (site/music.js), after the first click, and a Sound button in the top bar with a switch
  // and a level each for music, sounds and voices (site/sound-panel.js). The game page has its own buttons for the same.
  const NO_MUSIC = ['/login', '/signup', '/privacy', '/stream', '/finish', '/review', '/offline', '/404'], CALM = ['/puzzles', '/daily', '/chess', '/tournament', '/watch', '/boss', '/rules'];
  function pageMusic(bar){
    if (NO_MUSIC.includes(here)) return;
    const theme = here === '/story' ? 'story' : CALM.includes(here) ? 'battle-easy' : 'menu', acc = bar.querySelector('.account');
    const load = (f, have) => have() ? Promise.resolve() : new Promise(ok => { const old = document.querySelector(`script[src^="/${f}"]`), sc = old || document.createElement('script'); sc.addEventListener('load', ok); sc.addEventListener('error', ok); if (!old){ sc.src = V('/' + f); document.head.append(sc); } });
    Promise.all([load('sfx.js', () => window.SquarelessSfx), load('music.js', () => window.SquarelessMusic), load('sound-panel.js', () => window.SquarelessSoundPanel)]).then(() => {
      const M = window.SquarelessMusic, P = window.SquarelessSoundPanel;
      if (P && acc && !bar.querySelector('#music-toggle')){
        const b = document.createElement('button'); b.className = 'btn ghost sm'; b.id = 'music-toggle'; b.type = 'button'; b.innerHTML = C2.icon('sound'); b.title = 'Sound'; b.setAttribute('aria-label', 'Sound');
        P.button(b); acc.prepend(b); const dim = () => b.classList.toggle('silent', !(M && M.on() && M.volume() > 0)); dim(); addEventListener('squareless-audio', dim);
      }
      if (M) M.play(theme);
    });
  }


  // The bar and the phone's tabs stand from the first moment, before the server has said who is here; topbar(user) fills in the rest.
  function shell(){
    const bar = document.createElement('header'); bar.className = 'topbar';
    bar.innerHTML = `<div class="container">
      <a class="brand" href="/"><img src="${MARK}" width="28" height="28" alt="">Squareless Chess</a>
      <nav class="nav" aria-label="Main">${link('/play', 'Play')}${link('/daily', 'Daily')}${link('/puzzles', 'Puzzles')}${link('/story', 'Story')}${link('/leaderboard', 'Leaderboard', 'w1')}${link('/shop', 'Shop', 'w1')}<button type="button" class="nav-more" data-menu aria-expanded="false" aria-controls="site-menu">More</button></nav>
      <span class="pts-badge" id="online-pill" title="Players online"><i aria-hidden="true"></i><span id="online-num">2,400+</span> online</span>
      <div class="account"></div>
    </div>`;
    const strip = document.querySelector('.lite-bar'); if (strip) strip.after(bar); else document.body.prepend(bar); // beside the Low graphics switch
    // phones: the four places people go most, and Menu for everything else
    const tabs = document.createElement('nav');
    tabs.className = 'tabbar'; tabs.setAttribute('aria-label', 'Sections');
    const tab = (href, icon, text) => `<a href="${href}"${here === href ? ' aria-current="page"' : ''}>${C2.icon(icon)}${text}</a>`;
    tabs.innerHTML = tab('/play', 'play', 'Play') + tab('/daily', 'daily', 'Daily') + tab('/puzzles', 'puzzles', 'Puzzles') + tab('/story', 'story', 'Story')
      + `<button type="button" data-menu aria-expanded="false" aria-controls="site-menu">${C2.icon('menu')}Menu<span class="dot" data-friends-dot hidden></span></button>`;
    document.body.append(tabs);
    return bar;
  }

  function topbar(user, bar){
    let whoHTML = '';
    if (user) {
      whoHTML = `<a class="coin-chip" href="/shop#get-coins" title="Your Coins: spend them on piece kits"><i class="coin" aria-hidden="true"></i><span id="nav-coins">${C2.fmtCoins(user.coins)}</span><span class="sr-only"> Coins</span></a>`;
      whoHTML += `<a class="who" href="/account" title="${esc(user.username)}">${C2.avatar(user)}<span class="who-name">${esc(user.username)}</span>`;
      if (user.country) whoHTML += ' ' + C2.flag(user.country);
      whoHTML += '</a>';
      if (user.is_guest) whoHTML += ' <a class="btn sm" href="/account">Save<span class="wide-only"> account</span></a>';
      whoHTML += ' <button class="btn ghost sm" id="logout" data-logout>Log out</button>';
    } else {
      whoHTML = `<button class="btn ghost sm" data-guest>Play as guest</button><a class="btn ghost sm" href="/login">Log in</a><a class="btn primary sm" href="/signup">Sign up</a>`;
    }
    bar.querySelector('.account').innerHTML = whoHTML;
    if (user) bar.querySelector('.nav-more').insertAdjacentHTML('beforebegin', link('/friends', 'Friends<span class="dot" data-friends-dot hidden></span>', 'w2'));
    if (user) bar.querySelector('.nav-more').insertAdjacentHTML('beforeend', '<span class="dot w2-dot" data-friends-dot hidden></span>');
    allIn.then(() => pageMusic(bar));
    siteMenu(user);
  }

  // Every section of the site in one place: More in the top bar and Menu on phones open it. A new page goes in here, and only
  // the busiest ones belong in the bar itself. A 1 marks a page only for someone signed in.
  const SECTIONS = [
    ['Play', [['/play', 'Find a game'], ['/chess', 'Regular chess'], ['/tournaments', 'Tournaments'], ['/boss', 'Weekly boss'], ['/story', 'Story mode']]],
    ['Train', [['/daily', 'Daily puzzle'], ['/puzzles', 'Puzzles'], ['/train', 'Your own games'], ['/learn', 'Strategy guide'], ['/analysis', 'Analysis board'], ['/rules', 'How to play']]],
    ['Films', [['/films#homecoming', 'Homecoming'], ['/films#origins', 'Without End'], ['/films#why-we-play', 'Why We Play'], ['/films#crosswalk', 'Short films'], ['/films', 'All films']]],
    ['Compete', [['/leaderboard', 'Leaderboard'], ['/ladder', 'Season ladder'], ['/watch', 'Watch live'], ['/friends', 'Friends', 1]]],
    ['You', [['/account', 'Account', 1], ['/character', 'Avatar'], ['/shop', 'Shop'], ['/battlepass', 'Battle Pass'], ['/trophies', 'Trophies']]],
  ];
  function siteMenu(user){
    const m = document.createElement('div'); m.className = 'menu'; m.id = 'site-menu'; m.hidden = true;
    m.innerHTML = '<nav class="menu-in" aria-label="All sections">' + SECTIONS.map(([head, items]) => `<div><h2>${head}</h2>${items.filter(i => user || !i[2]).map(i => link(i[0], i[1] + (i[0] === '/friends' ? '<span class="dot" data-friends-dot hidden></span>' : ''))).join('')}`
      + (head === 'You' ? user ? '<button type="button" data-logout>Log out</button>' : link('/login', 'Log in') + link('/signup', 'Sign up') : '') + '</div>').join('') + '</nav>';
    document.body.append(m);
    const btns = () => document.querySelectorAll('[data-menu]');
    let from = null;
    const show = on => { if (on === !m.hidden) return; m.hidden = !on; for (const b of btns()) b.setAttribute('aria-expanded', String(on)); document.documentElement.classList.toggle('menu-open', on); };
    document.addEventListener('click', async e => {
      const b = e.target.closest('[data-menu]'), out = e.target.closest('[data-logout]');
      if (out){ await C2.api('/api/logout', {}); location.href = '/'; return; }
      if (b){ from = b; show(m.hidden); if (!m.hidden && e.detail === 0) m.querySelector('a').focus(); return; } // opened from the keyboard: go to the first link
      if (!m.hidden && !e.target.closest('.menu-in')) show(false);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden){ show(false); if (from) from.focus(); } });
  }

  function footer(){
    let f = document.querySelector('footer.footer');
    if (!f){ f = document.createElement('footer'); f.className = 'footer'; document.body.append(f); }
    // it shows once the page has filled in: until then it would stand high up and be pushed down in view
    const show = () => { f.style.visibility = ''; }, soon = () => setTimeout(show, 400);
    f.style.visibility = 'hidden'; setTimeout(show, 4000); if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
    f.innerHTML = `<div class="container foot"><a class="foot-brand" href="/">Squareless Chess</a><nav aria-label="More pages">${link('/rules', 'How to play')}${link('/leaderboard', 'Leaderboard')}${link('/ladder', 'Ladder')}${link('/tournaments', 'Tournaments')}${link('/learn', 'Strategy')}${link('/train', 'Training')}${link('/analysis', 'Analysis')}${link('/watch', 'Watch live')}${link('/boss', 'Weekly boss')}${link('/about', 'About')}${link('/privacy', 'Privacy')}${link('/extras', 'Extras')}</nav>`
      + `<p>* This site contains simulated players as a proof of concept.</p></div>`;
  }

  const MODE = { turns: 'turn-based', realtime: 'real-time', chess: 'regular chess' };
  C2.MODE = MODE;
  C2.tcText = c => c.tc ? `, ${c.tc.replace('+', ' min + ')} s` : ''; // the clock a challenge asks for
  // where a challenge is played: regular chess has its own page
  C2.gameUrl = c => (c.mode === 'chess' ? '/chess?challenge=' : '/chess-two/?challenge=') + encodeURIComponent(c.id);

  // A small dialog to challenge a player: pick the mode and rated or not, then go to the game and wait for them.
  C2.challenge = name => {
    const d = document.createElement('dialog');
    d.className = 'dialog';
    d.innerHTML = `<form method="dialog" class="stack" style="--gap:16px">
      <h3>Challenge ${esc(name)}</h3>
      <div class="field"><label>Game</label><div class="seg" data-k="mode"><button type="button" data-v="turns" aria-pressed="true">Turn-based</button><button type="button" data-v="realtime" aria-pressed="false">Real-time</button><button type="button" data-v="chess" aria-pressed="false">Regular chess</button></div></div>
      <div class="field" data-tt hidden><label for="ch-tt">Clock</label><select class="input" id="ch-tt"><option value="1+1">1 min + 1 s a launch</option><option value="3+2">3 min + 2 s</option><option value="official" selected>5 min + 3 s, the official clock</option><option value="10+5">10 min + 5 s</option><option value="30+30">30 min + 30 s</option></select></div>
      <div class="field" data-tc hidden><label for="ch-tc">Clock</label><select class="input" id="ch-tc"><option value="3+2">3 min + 2 s a move</option><option value="5+0">5 min</option><option value="10+0" selected>10 min</option><option value="15+10">15 min + 10 s a move</option><option value="30+0">30 min</option></select></div>
      <div class="field"><label>Rating</label><div class="seg" data-k="rated"><button type="button" data-v="1" aria-pressed="true">Rated</button><button type="button" data-v="0" aria-pressed="false">Unrated</button></div>
        <span class="hint">Rated games change both players’ ratings. The official rules are used either way; an unrated turn-based game can have its own clock.</span></div>
      <p class="error" role="alert" hidden></p>
      <div class="row" style="display:flex;gap:10px;justify-content:flex-end"><button class="btn ghost" value="cancel">Cancel</button><button class="btn primary" type="button" id="send">Send challenge</button></div>
    </form>`;
    document.body.append(d);
    const val = { mode: 'turns', rated: '1' };
    for (const seg of d.querySelectorAll('.seg')) seg.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      for (const x of seg.children) x.setAttribute('aria-pressed', String(x === b));
      val[seg.dataset.k] = b.dataset.v;
      d.querySelector('[data-tc]').hidden = val.mode !== 'chess'; d.querySelector('[data-tt]').hidden = val.mode !== 'turns' || val.rated === '1';
    });
    d.querySelector('#send').addEventListener('click', async () => {
      const err = d.querySelector('.error'); err.hidden = true;
      try {
        const c = await C2.api('/api/challenges', { to: name, mode: val.mode, rated: val.rated === '1', tc: d.querySelector(val.mode === 'chess' ? '#ch-tc' : '#ch-tt').value });
        location.href = C2.gameUrl(c);
      } catch (x) { err.textContent = x.message; err.hidden = false; }
    });
    d.addEventListener('close', () => d.remove());
    d.showModal();
  };

  // Challenges to you, and what became of yours, on every page (site/challenge.js draws the cards); the Friends link gets a
  // dot for anything waiting on you. A page with a board tells the cards about it: C2.inGame() -> 'online' | 'local' | null,
  // C2.waitingFor() -> the id of the challenge it waits on itself. C2.pollInvites() asks the server at once.
  function watchInvites(user){
    const box = document.createElement('div'); box.className = 'invites'; box.setAttribute('aria-live', 'polite'); // the tournament card (site/tournament-alert.js)
    document.body.append(box);
    let cards = null, n = 0;
    const inGame = () => C2.inGame ? C2.inGame() : null;
    async function poll(every){
      if (document.hidden && every === true && n++ % 4) return; // in the background: every 16 seconds, for the tab's title
      let ch; try { ch = await C2.api('/api/challenges'); } catch (e) { return; }
      if (cards) cards.feed(ch);
      const dots = [...document.querySelectorAll('[data-friends-dot]')];
      const s = ch.social || {}; for (const dot of dots) dot.hidden = !(ch.incoming.length || s.asks || s.unread); // friend requests and messages
      if (window.C2Social) C2Social.feed(ch); // site/social.js
    }
    C2.pollInvites = () => poll();
    const sc = document.createElement('script'); sc.src = V('/challenge.js');
    sc.onload = () => {
      cards = window.SquarelessChallenges.create({ me: () => user.username, go: c => { location.href = C2.gameUrl(c); }, busy: inGame, place: () => inGame() ? 'game' : 'site',
        waiting: () => C2.waitingFor ? C2.waitingFor() : null, refresh: () => poll(), avatar: u => C2.avatar(u) });
      poll();
    };
    document.head.append(sc);
    if (!window.C2Social){ const so = document.createElement('script'); so.src = V('/social.js'); document.head.append(so); } // messages, block, report, one-tap challenges
    setInterval(() => poll(true), 4000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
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
  // Scripts a page is usable without (the 3D ones), marked <script type="c2/later" src="...">: the browser skips them, and
  // they load here, in their order, once the page has filled itself in. C2.later resolves when each has loaded or failed.
  // Low graphics (site/lite-head.js) leaves the heavy ones out, also when it is turned on while they are on their way; C2.more()
  // fetches what was left out once it is turned off again.
  const laterIn = new Set();
  let moreIn = Promise.resolve();
  C2.more = () => moreIn = moreIn.then(loadMore, loadMore); // one round at a time
  async function loadMore(){
    const L = window.C2Lite, low = () => !!(L && L.on);
    const jobs = [...document.querySelectorAll('script[type="c2/later"]')].filter(t => !laterIn.has(t)).map(tag => {
      const src = tag.getAttribute('src'), avatars = /^\/avatar3d\.js/.test(src), heavy = !!L && (avatars || L.heavy(src));
      return { tag, src, avatars, heavy, got: heavy ? L.get(src).catch(() => {}) : null }; // all at once; they run in their order below
    });
    for (const j of jobs){
      await j.got; if (j.heavy && low() && !j.avatars) continue;
      laterIn.add(j.tag);
      if (j.avatars && low()) await L.a3().catch(() => {});
      else await new Promise(ok => { const s = document.createElement('script'); s.onload = s.onerror = ok; s.src = j.src; document.head.append(s); });
    }
  }
  C2.later = C2.user.then(() => new Promise(ok => setTimeout(ok, 0))).then(C2.more);
  whenRead(async () => {
    const bar = shell();
    let user = null;
    try { user = (await C2.api('/api/session')).user; } catch (e) {}
    topbar(user, bar);
    footer();
    { const s = document.createElement('script'); s.src = V('/lite.js'); document.head.append(s); } // the Low graphics switch in the footer, and the offer on a slow device
    await allIn; // what follows, and every page waiting on C2.ready, uses the other scripts
    // a joke under a page's heading: <p data-bit="shop|story|battlepass"> (site/content-pack.js bits), only when Extras has joke lines on
    const B = C2.extra('jokes') && window.SquarelessContent && window.SquarelessContent.bits;
    for (const e of document.querySelectorAll('[data-bit]')){ const a = B && B[e.dataset.bit]; if (a && a.length) e.textContent = a[Math.floor(Math.random() * a.length)]; else e.hidden = true; }
    resolveUser(user);
    if (user) watchInvites(user);
    if (user){ const s = document.createElement('script'); s.src = V('/tournament-alert.js'); document.head.append(s); } // a card when a tournament you joined is about to start
    // a promotion earned since the last visit is shown on the next page opened (site/rankup.js)
    if (user) C2.api('/api/me/rank').then(k => { if (!k.promo) return; const sc = document.createElement('script'); sc.src = V('/rankup.js'); sc.onload = () => window.SquarelessRankUp && window.SquarelessRankUp.check(); if (window.SquarelessRankUp) sc.onload(); else document.head.append(sc); }).catch(() => {});
    // only the map and the Play page show who is online; everywhere else the number is enough
    const everyone = here === '/play' || !!document.querySelector('[data-worldmap]');
    const pollPresence = async () => {
      try {
        const res = await fetch(everyone ? '/api/presence' : '/api/presence?brief=1', { credentials: 'same-origin' });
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
