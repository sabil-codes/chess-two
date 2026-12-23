// Friends, wherever you are on the site: who is here, one tap to challenge or watch, the message panel, block, mute,
// report and privacy. site.js loads it on every page for someone signed in; the pages about players load it themselves, and
// the game page loads it when Mute or Report is pressed beside the chat. The server side is server/people.js.
//
// A page only writes buttons: <button data-so="challenge" data-name="mira">. What a press does is here:
//   challenge  send your usual game to them and stay on this page     other   the full challenge dialog (C2.challenge)
//   chat  menu  add  accept  drop  unfriend  mute  unmute  block  unblock  report  share  privacy
// After anything that changes who is what to whom, `c2social` is sent on window, and the page draws itself again.
//   C2Social.status(s) -> {dot, text} for a status from the server; null says nothing, so nothing is shown
//   C2Social.row(u, {acts, line}) -> one player as a line of a list
//   C2Social.feed(answer)  the answer of GET /api/challenges (site.js passes it on): messages and accepted friend requests
//
// Notices don't nag: no sound, one per message over all tabs, one per person every five minutes, none in a game, none for
// a conversation that is open, and they go by themselves. The dot at Friends stays until the message was read.
(() => {
  'use strict';
  if (window.C2Social) return;
  const S = window.C2Social = {}, C2 = window.C2 || {}, doc = document;
  const esc = S.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const api = C2.api || (async (url, body, method) => {
    let r = null, d = null; try { r = await fetch(url, { method: method || (body ? 'POST' : 'GET'), headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' }); d = await r.json(); } catch (e) {}
    if (!r || !r.ok) throw new Error((d && d.error) || 'Something went wrong. Try again.'); return d;
  });
  const enc = encodeURIComponent, prof = n => '/u?name=' + enc(n), MODE = { turns: 'turn-based', realtime: 'real-time', chess: 'regular chess', boss: 'the weekly boss' };
  const avatar = (u, size) => C2.avatar ? C2.avatar(u, size) : `<span class="so-l">${esc(String(u.username)[0].toUpperCase())}</span>`, flag = u => C2.flag ? C2.flag(u.country) : '';
  const changed = () => dispatchEvent(new CustomEvent('c2social'));
  const I = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = S.icon = { chat: I('<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5c-1.2 0-2.4-.3-3.4-.8L4 20l1.7-4.6A7.5 7.5 0 1 1 20 11.5z"/>'), more: I('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>'), close: I('<path d="M6 6l12 12M18 6L6 18"/>'),
    link: I('<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>'), send: I('<path d="M5 12h13M12.5 6l6 6-6 6"/>'), shield: I('<path d="M12 3l7 3v5.500c0 4.3-3 7.8-7 9.5-4-1.7-7-5.2-7-9.500V6z"/>') };

  // ---------- looks ----------
  // every color has a fallback, because the game page has its own names for them
  const css = `
.so-av{position:relative;display:inline-grid;flex:none}.so-l{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--raise,#27302d);font-weight:700}
.so-av .avatar{width:40px;height:40px;font-size:17px;margin:0}
.so-dot{position:absolute;right:-1px;bottom:-1px;width:12px;height:12px;border-radius:50%;border:2.5px solid var(--panel,#131820);background:var(--faint,#84919e)}
.so-dot.online{background:var(--ok,#5cc28f)}.so-dot.playing{background:var(--brass-2,#f0c868)}
.so-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 14px;align-items:center;padding:12px 0;border-top:1px solid var(--line,rgba(224,230,236,.09))}
.so-row:first-child{border-top:0}
.so-who{display:grid;gap:1px;min-width:0;color:var(--ink,#eef1f5);text-decoration:none}
.so-n{display:flex;align-items:center;gap:8px;font-weight:600;min-width:0}.so-n b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.so-who:hover b{color:var(--brass-2,#f0c868)}
.so-s{color:var(--muted,#9ba6b4);font-size:14px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.so-s .on{color:var(--ok,#5cc28f)}.so-s .play{color:var(--brass-2,#f0c868)}
.so-acts{display:flex;align-items:center;gap:8px}
.so-i{position:relative;display:inline-grid;place-items:center;flex:none;width:40px;height:40px;padding:0;border-radius:11px;border:1px solid transparent;background:none;color:var(--muted,#9ba6b4);cursor:pointer;transition:background .15s,color .15s}
.so-i:hover,.so-i[aria-expanded=true]{background:var(--raise,rgba(255,255,255,.06));color:var(--ink,#eef1f5)}
.so-i .n{position:absolute;top:1px;right:0;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:var(--brass-2,#f0c868);color:#1b1408;font:700 11px/17px var(--font,system-ui);text-align:center}
@media (max-width:640px){.so-row{gap:4px 12px}.so-row .so-s{white-space:normal}.so-i{width:44px;height:44px}.so-acts{gap:4px}.so-row.three{grid-template-columns:auto minmax(0,1fr)}.so-row.three .so-acts{grid-column:2}.so-row.three .so-acts .btn{flex:1}}
.so-menu{position:fixed;z-index:80;min-width:210px;padding:6px;border-radius:14px;background:var(--panel-solid,#171d26);border:1px solid var(--line-2,rgba(224,230,236,.16));box-shadow:0 24px 60px -20px #000;animation:so-in .12s ease-out}
.so-menu button,.so-menu a{display:block;width:100%;padding:11px 12px;border:0;border-radius:9px;background:none;color:var(--ink,#eef1f5);font:500 15px/1.2 var(--font,system-ui);text-align:left;text-decoration:none;cursor:pointer}
.so-menu button:hover,.so-menu a:hover,.so-menu :focus-visible{background:var(--raise,rgba(255,255,255,.06))}.so-menu .bad{color:#ff9d8c}.so-menu hr{border:0;border-top:1px solid var(--line,rgba(224,230,236,.09));margin:6px}
@keyframes so-in{from{opacity:0;transform:translateY(-4px)}}
.so-dlg{width:min(460px,calc(100vw - 24px));max-height:min(760px,calc(100dvh - 24px));padding:0;border-radius:18px;border:1px solid var(--line-2,rgba(224,230,236,.16));background:var(--panel-solid,#171d26);color:var(--ink,#eef1f5);font:16px/1.5 var(--font,system-ui);box-shadow:0 40px 90px -30px #000}
.so-dlg::backdrop{background:rgba(4,7,10,.62)}
.so-dlg form{display:grid;gap:18px;padding:24px;margin:0}.so-dlg h3{margin:0;font-size:20px}.so-dlg p{margin:0;color:var(--muted,#9ba6b4);font-size:15px}
.so-dlg .row{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
.so-dlg button.b{font:600 15px/1 var(--font,system-ui);min-height:44px;padding:0 18px;border-radius:12px;border:1px solid var(--line-2,rgba(224,230,236,.16));background:var(--raise,rgba(255,255,255,.06));color:var(--ink,#eef1f5);cursor:pointer}
.so-dlg button.b.go{background:var(--brass-2,#f0c868);border-color:transparent;color:#1b1408}.so-dlg button.b.sm{min-height:36px;padding:0 12px;font-size:14px;border-radius:10px}
.so-opt{display:flex;align-items:center;gap:12px;min-height:46px;padding:0 14px;border:1px solid var(--line,rgba(224,230,236,.09));border-radius:12px;cursor:pointer}.so-opt:has(:checked){border-color:var(--brass-2,#f0c868);background:rgba(240,200,104,.07)}.so-opt input{accent-color:var(--brass-2,#f0c868);width:18px;height:18px;margin:0}
.so-opts{display:grid;gap:8px}.so-dlg textarea,.so-chat textarea{width:100%;box-sizing:border-box;font:16px/1.4 var(--font,system-ui);color:inherit;background:rgba(0,0,0,.25);border:1px solid var(--line-2,rgba(224,230,236,.16));border-radius:12px;padding:11px 13px;resize:none}
.so-dlg textarea:focus,.so-chat textarea:focus{outline:none;border-color:var(--brass-2,#f0c868)}
.so-set{display:grid;grid-template-columns:minmax(0,1fr) 150px;gap:4px 16px;align-items:center;padding:14px 0;border-top:1px solid var(--line,rgba(224,230,236,.09))}.so-set:first-of-type{border-top:0;padding-top:0}.so-set b{font-weight:600}.so-set small{grid-column:1;color:var(--muted,#9ba6b4);font-size:14px;line-height:1.4}.so-set .input{grid-area:1/2/3/3;padding-block:10px}
.so-err{color:#ff9d8c!important}.so-err:empty{display:none}
.so-chat{position:fixed;z-index:55;right:20px;bottom:0;width:372px;height:min(560px,calc(100dvh - 90px));display:grid;grid-template-rows:auto minmax(0,1fr) auto;background:var(--panel-solid,#171d26);color:var(--ink,#eef1f5);border:1px solid var(--line-2,rgba(224,230,236,.16));border-bottom:0;border-radius:18px 18px 0 0;box-shadow:0 30px 80px -24px #000;animation:so-up .2s cubic-bezier(.2,.8,.2,1)}
@keyframes so-up{from{opacity:0;transform:translateY(24px)}}
.so-ch{display:flex;align-items:center;gap:12px;padding:12px 8px 12px 16px;border-bottom:1px solid var(--line,rgba(224,230,236,.09))}.so-ch .so-who{flex:1}.so-ch .so-dot{border-color:var(--panel-solid,#171d26)}
.so-log{overflow-y:auto;overscroll-behavior:contain;padding:16px;display:flex;flex-direction:column;gap:4px}.so-log>:first-child{margin-top:auto}
.so-day{align-self:center;margin:12px 0 6px;color:var(--faint,#8591a0);font-size:13px}
.so-m{align-self:flex-start;max-width:82%;display:flex;align-items:center;gap:4px}.so-m p{margin:0;padding:9px 13px;border-radius:16px 16px 16px 5px;background:var(--raise,rgba(255,255,255,.06));overflow-wrap:anywhere;white-space:pre-wrap;line-height:1.4;font-size:15px}
.so-m.me{align-self:flex-end;flex-direction:row-reverse}.so-m.me p{border-radius:16px 16px 5px 16px;background:rgba(240,200,104,.17)}
.so-m button{opacity:0;border:0;background:none;color:var(--muted,#9ba6b4);font:500 13px var(--font,system-ui);padding:8px;cursor:pointer}.so-m:hover button,.so-m:focus-within button,.so-m.on button{opacity:1}
.so-none{margin:auto;text-align:center;color:var(--muted,#9ba6b4);display:grid;gap:4px}.so-none b{color:var(--ink,#eef1f5)}
.so-f{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end;margin:0;padding:12px 12px max(12px,env(safe-area-inset-bottom));border-top:1px solid var(--line,rgba(224,230,236,.09))}.so-f .so-i{width:46px;height:46px;background:var(--brass-2,#f0c868);color:#1b1408}.so-f .so-i:disabled{opacity:.35}.so-f p{grid-column:1/-1;margin:0;font-size:14px;color:var(--muted,#9ba6b4)}.so-f p:empty{display:none}
@media (max-width:640px){.so-chat{left:0;right:0;width:auto;height:min(620px,calc(100dvh - 56px));z-index:58}.so-chat .so-i{width:44px;height:44px}}
.so-news{position:fixed;z-index:54;right:20px;bottom:20px;width:min(340px,calc(100vw - 24px));display:grid;gap:10px;pointer-events:none}.so-news:has(~ .so-chat){display:none}
.so-new{pointer-events:auto;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 6px 12px 14px;border:1px solid var(--line-2,rgba(224,230,236,.16));border-radius:16px;background:var(--panel-solid,#171d26);box-shadow:0 20px 50px -18px #000;animation:so-up .24s cubic-bezier(.2,.8,.2,1)}
.so-new button.t{display:grid;gap:1px;min-width:0;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
@media (max-width:640px){.so-news{left:12px;right:12px;width:auto;bottom:calc(75px + env(safe-area-inset-bottom))}}
.so-quick{display:flex;align-items:center;gap:10px;flex-wrap:wrap;color:var(--muted,#9ba6b4);font-size:15px}.so-quick .input{width:auto;padding:8px 34px 8px 12px;font-size:15px;border-radius:10px;background-position:right 12px center}
@media (prefers-reduced-motion:reduce){.so-menu,.so-chat,.so-new{animation:none}}`;
  { const s = doc.createElement('style'); s.textContent = css; doc.head.append(s); }

  const toast = t => { if (C2.toast) return C2.toast(t); let e = doc.querySelector('.so-toast'); if (!e){ e = doc.createElement('div'); e.className = 'so-toast'; e.setAttribute('role', 'status'); e.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:90;background:#171d26;color:#eef1f5;border:1px solid #3a424d;border-radius:12px;padding:12px 16px;font:15px system-ui'; doc.body.append(e); } e.textContent = t; e.hidden = false; clearTimeout(e._t); e._t = setTimeout(() => { e.hidden = true; }, 2800); };
  const store = { get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

  // ---------- who is here ----------
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); if (m < 60) return Math.max(5, m) + ' min ago'; const h = Math.round(m / 60); if (h < 24) return h + ' h ago'; const d = Math.round(h / 24); return d === 1 ? 'yesterday' : d < 30 ? d + ' days ago' : 'a while ago'; };
  S.status = s => !s ? { dot: '', text: '' } : s.state === 'playing' ? { dot: 'playing', text: 'Playing ' + (MODE[s.mode] || 'a game') + (s.opponent ? ' against ' + s.opponent : '') } : s.state === 'online' ? { dot: 'online', text: 'Online' } : { dot: 'away', text: 'Last here ' + ago(s.at) };
  S.face = (u, s, size) => { const t = S.status(s); return `<span class="so-av">${avatar(u, size)}${t.dot ? `<i class="so-dot ${t.dot}"></i>` : ''}</span>`; };
  const elo = u => u.elo_turns == null ? '' : `${esc(u.elo_turns)} turn-based, ${esc(u.elo_realtime)} real-time`;
  S.row = (u, o = {}) => { const t = S.status(u.status), cls = { playing: 'play', online: 'on' }[t.dot];
    return `<div class="so-row${o.three ? ' three' : ''}" data-name="${esc(u.username)}">${S.face(u, u.status)}<a class="so-who" href="${prof(u.username)}"><span class="so-n"><b>${esc(u.username)}</b>${flag(u)}</span><span class="so-s">${o.line ?? (t.text ? `<span class="${cls || ''}">${esc(t.text)}</span>` : elo(u))}</span></a><div class="so-acts">${o.acts || ''}</div></div>`; };
  const at = (a, name, extra = '') => `data-so="${a}" data-name="${esc(name)}"${extra}`;
  S.button = (a, name, text, cls = '') => `<button type="button" class="btn sm ${cls}" ${at(a, name)}>${text}</button>`;
  // what you can do with a friend: play or watch, write, and everything else in the menu
  S.friendActs = f => (f.status && f.status.watch ? `<a class="btn sm" href="/watch?player=${enc(f.username)}">Watch</a>` : S.button('challenge', f.username, 'Challenge', 'primary'))
    + (f.canWrite ? `<button type="button" class="so-i" ${at('chat', f.username)} aria-label="Write to ${esc(f.username)}${f.unread ? `, ${f.unread} new` : ''}" title="Message">${ICON.chat}${f.unread ? `<span class="n">${f.unread > 9 ? '9+' : f.unread}</span>` : ''}</button>` : '')
    + S.more(f.username, { friend: 'friends', muted: f.muted });
  S.more = (name, r) => `<button type="button" class="so-i" ${at('menu', name)} data-friend="${esc(r.friend || 'none')}"${r.muted ? ' data-muted="1"' : ''}${r.blocked ? ' data-blocked="1"' : ''} aria-haspopup="menu" aria-expanded="false" aria-label="More about ${esc(name)}" title="More">${ICON.more}</button>`;

  // ---------- one tap to challenge ----------
  // The game a tap sends is yours to pick once, and it is always written beside the buttons (quickBar).
  const QUICK = { mode: 'turns', rated: false };
  S.quick = () => { const q = store.get('squareless-quick', {}); return { mode: MODE[q.mode] && q.mode !== 'boss' ? q.mode : QUICK.mode, rated: !!q.rated }; };
  S.quickText = () => { const q = S.quick(); return `${q.rated ? 'a rated' : 'an unrated'} ${MODE[q.mode]} game`; };
  S.quickBar = el => { const q = S.quick(), opt = (v, t, on) => `<option value="${v}"${on ? ' selected' : ''}>${t}</option>`;
    el.className = 'so-quick'; el.innerHTML = `<span>Challenge sends</span><select class="input" data-k="mode" aria-label="Game">${opt('turns', 'Turn-based', q.mode === 'turns')}${opt('realtime', 'Real-time', q.mode === 'realtime')}${opt('chess', 'Regular chess, 10 min', q.mode === 'chess')}</select><select class="input" data-k="rated" aria-label="Rated or not">${opt('0', 'Unrated', !q.rated)}${opt('1', 'Rated', q.rated)}</select>`;
    el.onchange = e => { const n = S.quick(); if (e.target.dataset.k === 'mode') n.mode = e.target.value; else n.rated = e.target.value === '1'; store.set('squareless-quick', n); }; };
  S.challenge = async (name, b) => {
    const q = S.quick(), was = b && b.innerHTML; if (b) b.disabled = true;
    try {
      await api('/api/challenges', { to: name, mode: q.mode, rated: q.rated, tc: q.mode === 'chess' ? '10+0' : undefined });
      toast(`You challenged ${name} to ${S.quickText()}. A card tells you when they answer.`);
      if (b){ b.textContent = 'Sent'; setTimeout(() => { if (b.isConnected){ b.innerHTML = was; b.disabled = false; } }, 6000); }
      if (C2.pollInvites) C2.pollInvites(); changed();
    } catch (e) { toast(e.message); if (b) b.disabled = false; }
  };

  // ---------- the menu ----------
  let menu = null, from = null;
  function closeMenu(focus){ if (!menu) return; menu.remove(); menu = null; if (from){ from.setAttribute('aria-expanded', 'false'); if (focus) from.focus(); } from = null; }
  function openMenu(b){
    const n = b.dataset.name, f = b.dataset.friend, off = b.dataset.blocked, it = (a, t, c) => `<button type="button" role="menuitem"${c ? ` class="${c}"` : ''} ${at(a, n)}>${t}</button>`; if (from === b) return closeMenu(true); closeMenu();
    menu = doc.createElement('div'); menu.className = 'so-menu'; menu.setAttribute('role', 'menu'); from = b; b.setAttribute('aria-expanded', 'true');
    menu.innerHTML = `<a role="menuitem" href="${prof(n)}">Profile</a>` + (off ? '' : C2.challenge ? it('other', 'Challenge to another game') : '') + '<hr>' + (off ? '' : it(b.dataset.muted ? 'unmute' : 'mute', b.dataset.muted ? 'Unmute' : 'Mute'))
      + (f === 'friends' ? it('unfriend', 'Remove friend') : '') + it('report', 'Report', 'bad') + it(off ? 'unblock' : 'block', off ? 'Unblock' : 'Block', off ? '' : 'bad');
    (b.closest('dialog') || doc.body).append(menu);
    const r = b.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; menu.style.top = (r.bottom + h + 12 > innerHeight && r.top > h + 12 ? r.top - h - 6 : Math.max(8, Math.min(innerHeight - h - 8, r.bottom + 6))) + 'px';
    menu.querySelector('a').focus({ preventScroll: true });
  }
  addEventListener('scroll', e => { if (menu && !(e.target.closest && e.target.closest('.so-menu'))) closeMenu(); }, true); addEventListener('resize', () => closeMenu());
  doc.addEventListener('keydown', e => {
    if (menu && e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); return closeMenu(true); }
    if (menu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')){ e.preventDefault(); const l = [...menu.querySelectorAll('a,button')], i = l.indexOf(doc.activeElement); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); }
    else if (menu && e.key === 'Tab') closeMenu();
    else if (e.key === 'Escape' && chat && chat.contains(doc.activeElement)) closeChat();
  }, true);

  // ---------- dialogs ----------
  function dialog(html){
    const d = doc.createElement('dialog'); d.className = 'so-dlg'; d.innerHTML = html; doc.body.append(d);
    d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.showModal(); return d;
  }
  S.ask = (title, text, yes) => new Promise(ok => {
    const d = dialog(`<form method="dialog"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row"><button class="b" value="">Cancel</button><button class="b go" value="yes">${esc(yes)}</button></div></form>`);
    d.addEventListener('close', () => ok(d.returnValue === 'yes'));
  });
  S.report = name => {
    const R = [['chat', 'Insults or threats'], ['cheating', 'Cheating'], ['name', 'An offensive name'], ['other', 'Something else']];
    const d = dialog(`<form><h3>Report ${esc(name)}</h3><p>What they wrote to you in the last hour of games and in your last messages goes with the report. They aren\u2019t told.</p>
      <div class="so-opts">${R.map((r, i) => `<label class="so-opt"><input type="radio" name="reason" value="${r[0]}"${i ? '' : ' checked'}>${r[1]}</label>`).join('')}</div>
      <textarea name="note" rows="3" maxlength="400" placeholder="Anything that helps (optional)" aria-label="Anything that helps"></textarea>
      <label class="so-opt"><input type="checkbox" name="block" checked>Block them too</label><p class="so-err" role="alert"></p>
      <div class="row"><button class="b" type="button" data-x>Cancel</button><button class="b go" type="submit">Send report</button></div></form>`);
    const f = d.querySelector('form'); f.querySelector('[data-x]').onclick = () => d.close();
    f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('.go'); b.disabled = true;
      try { await api('/api/reports', { name, reason: f.reason.value, note: f.note.value }); if (f.block.checked){ await api(`/api/people/${enc(name)}/block`, {}); if (chat && chat.dataset.name === name) closeChat(); }
        d.close(); toast('Thank you. The report was sent' + (f.block.checked ? `, and ${name} is blocked.` : '.')); changed(); }
      catch (x) { f.querySelector('.so-err').textContent = x.message; b.disabled = false; } };
  };
  S.privacy = async () => {
    let s, l; try { [s, l] = await Promise.all([api('/api/people/settings'), api('/api/people/lists')]); } catch (e) { return toast(e.message); }
    const W = { everyone: 'Everyone', friends: 'Friends', nobody: 'Nobody' }, sel = (k, vals, t, small) => `<div class="so-set"><b id="so-${k}">${t}</b><small>${small}</small><select class="input" data-k="${k}" aria-labelledby="so-${k}">${vals.map(v => `<option value="${v}"${s[k] === v ? ' selected' : ''}>${W[v]}</option>`).join('')}</select></div>`;
    const people = (list, a, word) => list.map(u => `<div class="so-row" data-name="${esc(u.username)}">${S.face(u)}<span class="so-who"><span class="so-n"><b>${esc(u.username)}</b></span></span><div class="so-acts"><button type="button" class="b sm" ${at(a, u.username)}>${word}</button></div></div>`).join('');
    const d = dialog(`<form method="dialog"><h3>Privacy</h3><div>
      ${sel('challenges', ['everyone', 'friends', 'nobody'], 'Who can challenge you', 'Ranked games and tournaments still find you opponents.')}
      ${sel('requests', ['everyone', 'nobody'], 'Who can ask to be friends', 'Your invite link works either way.')}
      ${sel('seen', ['everyone', 'friends', 'nobody'], 'Who sees when you\u2019re here', 'Online, in a game, last here, and your results in their activity list.')}
      ${sel('list', ['everyone', 'friends', 'nobody'], 'Who sees your list of friends', 'On your profile.')}
      ${sel('messages', ['friends', 'nobody'], 'Who can write to you', 'Only friends can, unless you turn it off.')}
      <div class="so-set"><b>Who can watch your games</b><small>Choose on <a href="/watch#mine" style="color:inherit">Watch live</a>.</small></div></div>
      <p class="so-err" role="alert"></p>
      <div><b>Blocked players</b>${l.blocked.length ? people(l.blocked, 'unblock', 'Unblock') : '<p>Nobody. A blocked player can\u2019t challenge you, add you, write to you or be matched with you.</p>'}</div>
      ${l.muted.length ? `<div><b>Muted players</b>${people(l.muted, 'unmute', 'Unmute')}</div>` : ''}
      <div class="row"><button class="b go">Done</button></div></form>`);
    d.addEventListener('change', async e => { const k = e.target.dataset.k; if (!k) return; const er = d.querySelector('.so-err'); er.textContent = '';
      try { s = await api('/api/people/settings', { [k]: e.target.value }); } catch (x) { er.textContent = x.message; e.target.value = s[k]; } });
    d.addEventListener('close', () => { if (location.hash === '#privacy') history.replaceState(null, '', location.pathname + location.search); changed(); });
  };
  // your own link: on a phone the share sheet, else the clipboard
  S.link = async () => location.origin + '/invite?c=' + (await api('/api/me/invite')).code;
  S.share = async () => {
    let url; try { url = await S.link(); } catch (e) { return toast(e.message); }
    if (navigator.share && matchMedia('(pointer: coarse)').matches) try { return await navigator.share({ title: 'Squareless Chess', text: 'Play me at chess without squares:', url }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Link copied. Whoever opens it becomes your friend here.'); } catch (e) { prompt('Copy this link', url); }
  };

  // ---------- messages ----------
  let chat = null, chatT = 0, last = 0, list = [], sending = false;
  function closeChat(){ if (!chat) return; clearTimeout(chatT); chat.remove(); chat = null; if (location.search.includes('chat=')) history.replaceState(null, '', location.pathname); }
  const dayOf = t => { const d = new Date(t), n = new Date(), y = new Date(n - 864e5); return d.toDateString() === n.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); };
  const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  function drawChat(){
    const log = chat.querySelector('.so-log'), end = log.scrollTop + log.clientHeight >= log.scrollHeight - 40; let day = '', h = '';
    for (const m of list){ const d = dayOf(m.at); if (d !== day){ day = d; h += `<span class="so-day">${esc(d)}</span>`; }
      h += `<div class="so-m${m.mine ? ' me' : ''}" data-id="${m.id}" title="${esc(clock(m.at))}"><p>${esc(m.text)}</p>${m.mine ? '<button type="button" data-del>Delete</button>' : ''}</div>`; }
    log.innerHTML = h || '<div class="so-none"><b>No messages yet</b><span>Say hello, or ask for a game.</span></div>'; if (end || !last) log.scrollTop = log.scrollHeight;
  }
  async function pullChat(first){
    clearTimeout(chatT); const c = chat; if (!c) return; const n = c.dataset.name;
    try {
      const d = await api('/api/messages/' + enc(n) + '?after=' + (first ? 0 : last)); if (chat !== c) return;
      const st = S.status(d.status), was = c.querySelector('.so-ch'), key = JSON.stringify([d.status && d.status.state, d.muted]);
      if (was.dataset.key !== key){ was.dataset.key = key; was.innerHTML = `${S.face(d.with, d.status)}<a class="so-who" href="${prof(n)}"><span class="so-n"><b>${esc(n)}</b></span><span class="so-s">${esc(st.text || 'Friend')}</span></a>${S.button('challenge', n, 'Challenge')}${S.more(n, { friend: 'friends', muted: d.muted })}<button type="button" class="so-i" data-shut aria-label="Close">${ICON.close}</button>`; }
      const fresh = d.messages.filter(m => m.id > last && !list.some(x => x.id === m.id)); if (fresh.length || first){ list = first ? d.messages : list.concat(fresh); drawChat(); last = Math.max(last, ...list.map(m => m.id), 0); }
      const f = c.querySelector('.so-f'); f.querySelector('textarea').disabled = !!d.problem; if (d.problem) f.querySelector('p').textContent = d.problem;
      if (!doc.hidden && fresh.some(m => !m.mine)){ await api(`/api/messages/${enc(n)}/read`, { upto: last }); if (C2.pollInvites) C2.pollInvites(); changed(); }
    } catch (e) { if (chat !== c) return; if (e.status === 403 || e.status === 404){ toast(e.message); return closeChat(); } if (first) c.querySelector('.so-log').innerHTML = `<div class="so-none">${esc(e.message)}</div>`; }
    chatT = setTimeout(pullChat, doc.hidden ? 20000 : 3000);
  }
  S.chat = name => {
    if (chat && chat.dataset.name === name) return chat.querySelector('textarea').focus(); closeChat();
    chat = doc.createElement('section'); chat.className = 'so-chat'; chat.dataset.name = name; chat.setAttribute('aria-label', 'Messages with ' + name); last = 0; list = [];
    chat.innerHTML = `<div class="so-ch"><span class="so-who"><b>${esc(name)}</b></span><button type="button" class="so-i" data-shut aria-label="Close">${ICON.close}</button></div><div class="so-log" role="log" aria-live="polite"></div>
      <form class="so-f"><textarea rows="1" maxlength="500" placeholder="Write a message" aria-label="Write a message"></textarea><button class="so-i" aria-label="Send">${ICON.send}</button><p role="alert"></p></form>`;
    doc.body.append(chat); const f = chat.querySelector('form'), t = f.querySelector('textarea'), er = f.querySelector('p');
    const fit = () => { t.style.height = 'auto'; t.style.height = Math.min(130, t.scrollHeight + 2) + 'px'; er.textContent = t.value.length > 420 ? `${500 - t.value.length} characters left` : ''; };
    t.addEventListener('input', fit); t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing){ e.preventDefault(); f.requestSubmit(); } });
    f.addEventListener('submit', async e => { e.preventDefault(); const text = t.value.trim(); if (!text || sending) return; sending = true;
      try { const m = await api('/api/messages/' + enc(name), { text }); t.value = ''; fit(); if (chat && chat.dataset.name === name && !list.some(x => x.id === m.id)){ list.push(m); drawChat(); const g = chat.querySelector('.so-log'); g.scrollTop = g.scrollHeight; } }
      catch (x) { er.textContent = x.message; } sending = false; });
    chat.addEventListener('click', async e => {
      if (e.target.closest('[data-shut]')) return closeChat();
      const m = e.target.closest('.so-m'); if (!m) return;
      if (e.target.closest('[data-del]')){ try { await api(`/api/messages/${enc(name)}/${m.dataset.id}`, null, 'DELETE'); } catch (x) { return toast(x.message); } list = list.filter(x => String(x.id) !== m.dataset.id); return drawChat(); }
      m.classList.toggle('on');
    });
    for (const n of doc.querySelectorAll('.so-new')) if (n.dataset.name === name) n.remove();
    if (matchMedia('(pointer: fine)').matches) t.focus(); pullChat(true);
  };

  // ---------- notices ----------
  let news = null;
  const fresh = (k, ms) => { const o = store.get('squareless-so-told', {}), t = Date.now(); for (const x in o) if (t - o[x] > 7 * 864e5) delete o[x]; if (o[k] && t - o[k] < ms) return false; o[k] = t; store.set('squareless-so-told', o); return true; };
  function notice(u, title, line, go){
    if (!news){ news = doc.createElement('div'); news.className = 'so-news'; news.setAttribute('aria-live', 'polite'); doc.body.prepend(news); }
    const e = doc.createElement('div'); e.className = 'so-new'; e.dataset.name = u.username; e.innerHTML = `${S.face(u)}<button type="button" class="t"><span class="so-n"><b>${esc(title)}</b></span><span class="so-s">${esc(line)}</span></button><button type="button" class="so-i" aria-label="Dismiss">${ICON.close}</button>`;
    news.append(e); while (news.children.length > 2) news.firstChild.remove();
    let t = setTimeout(() => e.remove(), 9000); e.onmouseenter = () => clearTimeout(t); e.onmouseleave = () => { t = setTimeout(() => e.remove(), 3000); };
    e.onclick = x => { clearTimeout(t); e.remove(); if (x.target.closest('.t')) go(); };
  }
  S.feed = d => { // the Friends page shows a number beside each name, so it gets no notices about messages
    const s = d && d.social, list = location.pathname === '/friends'; if (!s || doc.hidden || (C2.inGame && C2.inGame()) || d.busy) return;
    const from = s.news.filter(n => n.kind === 'message' && !list && !(chat && chat.dataset.name === n.from.username));
    if (from.length > 1 && from.every(n => fresh('m' + n.id, 7 * 864e5))){ for (const n of from) fresh('from:' + n.from.username, 5 * 60000); // several at once are one card
      notice(from[0].from, `${s.unread} new messages`, 'From ' + from.map(n => n.from.username).join(', '), () => { location.href = '/friends'; }); }
    for (const n of s.news){ const u = n.from.username;
      if (n.kind === 'message'){ if (list || (chat && chat.dataset.name === u)) continue; if (fresh('m' + n.id, 7 * 864e5) && fresh('from:' + u, 5 * 60000)) notice(n.from, u, n.text, () => S.chat(u)); }
      else { if (fresh('f:' + u, 864e5)) notice(n.from, `${u} is now your friend`, 'See their profile', () => { location.href = prof(u); }); api('/api/people/told', {}).catch(() => {}); } }
  };

  // ---------- presses ----------
  const say = { mute: n => `${n} is muted. You won\u2019t see their chat, emotes or message notices.`, unmute: n => `${n} isn\u2019t muted any more.`, block: n => `${n} is blocked.`, unblock: n => `${n} isn\u2019t blocked any more.` };
  S.act = async (a, n, b) => {
    if (a === 'challenge') return S.challenge(n, b); if (a === 'other') return C2.challenge(n); if (a === 'chat') return S.chat(n); if (a === 'share') return S.share(); if (a === 'privacy') return S.privacy(); if (a === 'report') return S.report(n);
    if (a === 'block' && !await S.ask(`Block ${n}?`, 'You stop being friends, and neither of you can challenge, write to or be matched with the other. They aren\u2019t told.', 'Block')) return;
    if (a === 'unfriend' && !await S.ask(`Remove ${n}?`, 'You can add them again later.', 'Remove')) return;
    if (b) b.disabled = true;
    try {
      if (a === 'add' || a === 'accept'){ const r = await api('/api/friends/' + enc(n), {}); toast(r.status === 'friends' ? `You and ${n} are friends now.` : `Friend request sent to ${n}.`); }
      else if (a === 'drop' || a === 'unfriend') await api('/api/friends/' + enc(n), null, 'DELETE');
      else if (say[a]){ await api(`/api/people/${enc(n)}/${a}`, {}); toast(say[a](n)); if (a === 'block' && chat && chat.dataset.name === n) closeChat();
        const r = b && b.closest('.so-dlg .so-row'); if (r) r.remove(); }
    } catch (e) { toast(e.message); }
    if (b) b.disabled = false; changed();
  };
  doc.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-so]');
    if (!b){ if (menu && !e.target.closest('.so-menu')) closeMenu(); return; }
    e.preventDefault(); if (b.dataset.so === 'menu') return openMenu(b);
    const inMenu = b.closest('.so-menu'); if (inMenu) closeMenu(); S.act(b.dataset.so, b.dataset.name, inMenu ? null : b);
  });

  // ---------- friends who are here, on the Play page: <div data-friends-now hidden> ----------
  const strip = async () => {
    const el = doc.querySelector('[data-friends-now]'); if (!el || !C2.user || !await C2.user) return;
    const draw = async () => { if (doc.hidden) return; let d; try { d = await api('/api/friends'); } catch (e) { return; }
      const on = d.friends.filter(f => f.status && f.status.state !== 'away').sort((a, b) => (b.status.state === 'online') - (a.status.state === 'online')).slice(0, 4), h = on.length ? `<div class="sec-head"><h3>Friends here now</h3><a class="muted" href="/friends" style="font-size:14px">All friends</a></div><div>${on.map(f => S.row(f, { acts: S.friendActs(f), three: true })).join('')}</div><p class="hint" style="margin-top:8px">Challenge sends ${S.quickText()}. Change it on the Friends page.</p>` : '';
      if (el._h !== h){ el._h = h; el.innerHTML = h; } el.hidden = !h; };
    draw(); setInterval(draw, 20000); addEventListener('c2social', draw);
  };
  strip();
})();
