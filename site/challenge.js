// Challenges, wherever you are on the site: the card when someone challenges you, and what became of the ones you sent.
// site.js uses it on every page and the game page (chess-two/index.html) uses it beside the board; both ask the server
// (GET /api/challenges, server/social.js) and hand the answer to feed().
//
//   const C = SquarelessChallenges.create({
//     go(c)        open the board for an accepted challenge
//     busy()       'online': in a game against someone, 'local': in a game on this device only, null: free
//     place()      'game' beside a board, 'site' anywhere else (the default)
//     waiting()    the id of the challenge this page itself is waiting on: the page says how that one goes
//     skip(c)      true when the page shows this one its own way (a rematch on the result card)
//     refresh()    ask the server again
//     avatar(u)    the player's emblem as HTML (optional)
//   });
//   C.feed(answer)
//
// Rules: a card never covers the board, moves it, or takes the keyboard. In a game against someone there is no Accept, only
// "After this game", so nobody can leave a game by a slip. One soft low note, once per challenge over all open tabs, and
// not again for a minute for the same player. With the tab in the background the page's title says it too.
;(function(root, make){
  const M = make(root);
  if (typeof module === 'object' && module.exports) module.exports = M; else root.SquarelessChallenges = M;
})(typeof window !== 'undefined' ? window : globalThis, root => {
  'use strict';
  const MODE = { turns: 'turn-based', realtime: 'real-time', chess: 'regular chess' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- words (plain functions, read by test/challenge.test.js) ----------
  const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const tcText = tc => { const m = /^(\d+)\+(\d+)$/.exec(tc || ''); return m ? m[1] + ' min' + (+m[2] ? ' + ' + m[2] + ' s' : '') : ''; };
  const gameText = c => (c.rated ? 'Rated ' : 'Unrated ') + MODE[c.mode] + (c.mode !== 'realtime' && tcText(c.tc) ? ', ' + tcText(c.tc) : '');
  const leftText = (c, now) => c.expires_at ? clock(c.expires_at - now) + ' left' : '';
  // which buttons an incoming challenge gets
  const choices = busy => busy === 'online' ? ['later', 'decline'] : busy === 'local' ? ['accept', 'later', 'decline'] : ['accept', 'decline'];
  const LABEL = { accept: 'Accept', later: 'After this game', decline: 'Decline' };
  // what the sender reads while they wait: seen or not, busy or not, and how long it stays open
  function waitText(c, me, now){
    const mine = String(c.from.username).toLowerCase() === String(me || '').toLowerCase(), them = mine ? c.to.username : c.from.username, what = gameText(c).replace(/^./, x => x.toLowerCase()) + ' game';
    if (c.status === 'accepted') return mine ? them + ' accepted. The game starts when you\u2019re both here.' : 'Waiting for ' + them + ' to come to the board. They\u2019ve been told you accepted.';
    if (!mine) return 'Waiting for ' + them + ' to join the ' + what + '\u2026';
    const t = leftText(c, now);
    return (c.later ? them + ' is in a game and will answer after it.' : c.seen ? them + ' has seen your challenge to a ' + what + '. Waiting for the answer.' : c.busy ? 'Challenge sent. ' + them + ' is in a game right now.'
      : 'Challenge sent to ' + them + ', a ' + what + '. Waiting for them to see it.').replace('a unrated', 'an unrated') + (t ? ' ' + t + '.' : '');
  }
  // how a challenge you sent ended
  const endText = (c, me) => { const them = String(c.from.username).toLowerCase() === String(me || '').toLowerCase() ? c.to.username : c.from.username;
    return c.status === 'declined' ? them + ' declined your challenge.' : c.status === 'expired' ? (c.agreed ? 'The game with ' + them + ' never started.' : c.seen ? them + ' didn\u2019t answer in time.' : them + ' didn\u2019t see your challenge in time.') : c.status === 'cancelled' ? them + ' can\u2019t play after all.' : 'The challenge is no longer open.'; };

  // ---------- small things kept over tabs and pages ----------
  const box = k => { const read = () => { try { const o = JSON.parse(root.localStorage.getItem(k) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
    return { has: id => !!read()[id], at: id => read()[id] || 0, add(id){ const o = read(), t = Date.now(); for (const x in o) if (t - o[x] > 36e5) delete o[x]; o[id] = t; try { root.localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} } }; };
  const told = box('squareless-ch-told'), rung = box('squareless-ch-rung');

  // ---------- getting someone's attention ----------
  const off = k => { try { return root.localStorage.getItem(k) === 'off'; } catch (e) { return false; } };
  const muted = () => root.SquarelessSfx ? root.SquarelessSfx.muted() : off('squareless-sound') || off('chess-two-sound');
  let own = null;
  // one soft, low note (a G below middle C that swells and fades), through the site's own sound switch
  function note(quiet){
    if (muted()) return false;
    try {
      const a = root.SquarelessSfx && root.SquarelessSfx.audio(); let ctx = a && a.ctx, out = a && a.out;
      if (!ctx){ // a page without sound effects, or before the first press: browsers allow sound only after one
        const A = root.AudioContext || root.webkitAudioContext, u = root.navigator && root.navigator.userActivation; if (!A || (u && !u.hasBeenActive)) return false;
        ctx = own = own || new A(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); out = ctx.destination;
      }
      const t = ctx.currentTime + .02, o = ctx.createOscillator(), g = ctx.createGain(), v = (a ? .2 : .1) * (quiet ? .5 : 1);
      o.type = 'sine'; o.frequency.setValueAtTime(196, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .06); g.gain.exponentialRampToValueAtTime(.0006, t + 1.1);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 1.15); return true;
    } catch (e) { return false; }
  }
  // while the tab is in the background its title takes turns with the news, and stops as soon as the tab is looked at
  let titleT = 0, base = '', news = '';
  function titleOff(){ clearInterval(titleT); titleT = 0; if (news && document.title === news) document.title = base; news = ''; }
  function attention(text){
    if (!document.hidden) return;
    titleOff(); base = document.title; news = '\u25CF ' + text; document.title = news;
    titleT = setInterval(() => { if (document.title === news) document.title = base; else { base = document.title; document.title = news; } }, 1500);
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (!document.hidden) titleOff(); });
  // a notification from the browser, only if the player turned them on (the Friends page has the button)
  const canAsk = () => { try { return 'Notification' in root && root.Notification.permission === 'default'; } catch (e) { return false; } };
  const askNotify = async () => { try { return await root.Notification.requestPermission(); } catch (e) { return 'denied'; } };
  function notify(text, tag){
    try { if (!document.hidden || !('Notification' in root) || root.Notification.permission !== 'granted') return;
      const n = new root.Notification('Squareless Chess', { body: text, tag, silent: true, icon: '/icons/icon-180.png' }); n.onclick = () => { root.focus(); n.close(); }; } catch (e) {} // phones allow these only another way
  }
  // tells of one piece of news once, over all open tabs; from: whose it is, so that one player can't keep the bell ringing
  function ring(id, from, text, quiet){
    if (rung.has(id)) { attention(text); return false; }
    const t = Date.now(), again = from && t - rung.at('@' + from) < 60000; rung.add(id); if (from) rung.add('@' + from);
    attention(text); if (again) return false;
    notify(text, id); note(quiet); return true;
  }

  // ---------- the cards ----------
  const CSS = `.sqc{position:fixed;z-index:60;right:20px;top:76px;width:min(340px,calc(100vw - 24px));display:grid;gap:10px;pointer-events:none;font:500 15px/1.4 "Chakra Petch",system-ui,sans-serif;color:#e3eae6}
.sqc-c{pointer-events:auto;background:#16211e;border:1px solid rgba(212,166,64,.6);border-radius:16px;padding:14px 16px;box-shadow:0 20px 50px -16px rgba(0,0,0,.8);display:grid;gap:10px;animation:sqc-in .28s ease-out both}
@keyframes sqc-in{from{opacity:0;transform:translateY(-8px)}}
.sqc-t{display:flex;gap:11px;align-items:center;min-width:0}.sqc-t>div{min-width:0;flex:1}
.sqc-n{display:block;font-weight:700;font-size:17px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sqc-n i{font-style:normal;font-weight:600;color:#f1c96a;font-variant-numeric:tabular-nums}
.sqc-w{display:block;color:#a9b8b1;font-size:14px}.sqc-w b{color:#e3eae6;font-weight:600}.sqc-w time{font-variant-numeric:tabular-nums;white-space:nowrap}
.sqc-e{font-size:13.5px;color:#a9b8b1;margin:0}.sqc-e:empty{display:none}
.sqc-b{display:flex;gap:8px;flex-wrap:wrap}
.sqc-b button,.sqc-b a{flex:1 1 auto;font:600 15px/1.1 "Chakra Petch",system-ui,sans-serif;min-height:44px;padding:0 14px;border-radius:11px;border:1px solid rgba(227,234,230,.2);background:rgba(227,234,230,.06);color:#e3eae6;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;white-space:nowrap}
.sqc-b button:hover,.sqc-b a:hover{border-color:rgba(227,234,230,.45)}.sqc-b .go{background:linear-gradient(180deg,#f1c96a,#d1a23a);color:#1b1408;border-color:transparent}
.sqc-b button:disabled{opacity:.5;cursor:default}.sqc :focus-visible{outline:2px solid #f1c96a;outline-offset:2px}
.sqc-say{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
@media (max-width:640px){.sqc{left:12px;right:12px;top:68px;width:auto}}
/* beside a board: over the panel at the right on a wide screen; else a strip as high as the page's top bar and right on top of it, so the board keeps every pixel */
.sqc.game{top:auto;bottom:20px;width:320px}
@media (max-width:900px){.sqc.game{left:0;right:0;top:0;bottom:auto;width:auto;gap:0}.sqc.game .sqc-c{height:56px;box-sizing:border-box;border-width:0 0 1px;border-radius:0;padding:4px max(10px,env(safe-area-inset-left));display:flex;align-items:center;gap:8px;box-shadow:none}.sqc.game .sqc-c+.sqc-c,.sqc.game .avatar,.sqc.game .sqc-e:not(.bad){display:none}
.sqc.game .sqc-t{flex:1}.sqc.game .sqc-n{font-size:14.5px}.sqc.game .sqc-w{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sqc.game .sqc-b{flex-wrap:nowrap;gap:6px}.sqc.game .sqc-b button,.sqc.game .sqc-b a{min-height:44px;padding:0 10px;font-size:13px}}
@media (prefers-reduced-motion:reduce){.sqc-c{animation:none}}`;

  function create(o){
    const opts = Object.assign({ go(){}, busy: () => null, place: () => 'site', waiting: () => null, skip: () => false, refresh(){}, avatar: () => '', me: () => '' }, o);
    const cards = new Map(); // id -> {el, kind, key, c, at}
    let host = null, live = null, skew = 0, tick = 0;
    const now = () => Date.now() + skew;
    function mount(){
      if (host) return;
      const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
      host = document.createElement('section'); host.className = 'sqc'; host.setAttribute('aria-label', 'Challenges');
      live = document.createElement('div'); live.className = 'sqc-say'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); document.body.append(host, live);
    }
    const say = t => { live.textContent = t; };
    const onScreen = k => !document.hidden && (!k.el.getClientRects || k.el.getClientRects().length > 0);
    async function post(id, what){
      const r = await root.fetch('/api/challenges/' + encodeURIComponent(id) + '/' + what, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'That didn\u2019t work. Try again.'); return d;
    }
    function remove(id){ const k = cards.get(id); if (!k) return; cards.delete(id); k.el.remove(); if (!cards.size){ clearInterval(tick); tick = 0; } }
    // a card says its last word and goes
    function close(id, text, ms){ const k = cards.get(id); if (!k) return; k.kind = 'done'; k.el.innerHTML = `<div class="sqc-t"><div><span class="sqc-w">${esc(text)}</span></div></div>`; setTimeout(() => remove(id), ms || 4000); }
    const face = (u, c) => `<div class="sqc-t">${opts.avatar(u) || ''}<div><span class="sqc-n">${esc(u.username)}${u.elo != null ? ` <i title="Rating">${esc(u.elo)}</i>` : ''}</span>`
      + `<span class="sqc-w"><b>${esc(gameText(c))}</b>${c.expires_at ? ' \u00B7 <time></time>' : ''}</span></div></div>`;
    function card(id, kind, key, c, html){
      mount(); let k = cards.get(id); if (k && k.key === key) { k.c = c; return k; }
      const fresh = !k; if (!k){ k = { el: document.createElement('div'), at: Date.now() }; k.el.className = 'sqc-c'; k.el.dataset.id = id; k.el.addEventListener('click', e => press(id, e)); if (kind === 'in') host.prepend(k.el); else host.append(k.el); cards.set(id, k); } // a challenge to answer goes first: a phone's strip shows only one
      Object.assign(k, { kind, key, c, fresh }); k.el.innerHTML = html; times(); if (!tick) tick = setInterval(times, 1000); return k;
    }
    function times(){ for (const k of cards.values()){ const t = k.el.querySelector('time'); if (t && k.c && k.c.expires_at) t.textContent = leftText(k.c, now()); } }
    async function press(id, e){
      const b = e.target.closest && e.target.closest('[data-a]'), k = cards.get(id); if (!b || !k || b.disabled) return;
      if (Date.now() - k.at < 350) return; // it came up under a finger that was going somewhere else
      const a = b.dataset.a, c = k.c, bad = k.el.querySelector('.sqc-e');
      if (a === 'ok'){ told.add(id); return remove(id); }
      if (a === 'go'){ told.add(id); remove(id); return opts.go(c); }
      if (a === 'accept' && k.busy === 'local' && !k.sure){ // it ends a game: a second press says so
        k.sure = true; const was = b.textContent; b.textContent = 'End this game?'; setTimeout(() => { k.sure = false; if (!b.disabled) b.textContent = was; }, 4000); return;
      }
      for (const x of k.el.querySelectorAll('button')) x.disabled = true;
      try {
        await post(id, a);
        if (a === 'accept'){ told.add(id); remove(id); return opts.go(c); }
        told.add(id); if (a === 'later') close(id, 'We told ' + c.from.username + '. It comes back after your game.'); else remove(id);
        opts.refresh();
      } catch (x) { if (bad){ bad.textContent = x.message; bad.classList.add('bad'); } setTimeout(() => remove(id), 4000); }
    }
    function incoming(c, busy){
      const acts = choices(busy), inGame = opts.place() === 'game', word = a => inGame && a === 'later' ? 'After' + (busy === 'online' ? ' game' : '') : LABEL[a];
      const note = busy === 'local' ? 'Accepting ends the game you\u2019re playing here.' : busy === 'online' ? 'You\u2019re in a game. ' + c.from.username + ' can wait until it\u2019s over.' : '';
      const k = card(c.id, 'in', 'in' + busy + inGame, c, face(c.from, c) + `<p class="sqc-e">${esc(note)}</p><div class="sqc-b">${acts.map((a, i) => `<button type="button" data-a="${a}"${i ? '' : ' class="go"'} title="${LABEL[a]}">${word(a)}</button>`).join('')}</div>`);
      k.busy = busy;
      if (k.fresh){ k.fresh = false; const text = c.from.username + ' challenges you to ' + (c.rated ? 'a rated ' : 'an unrated ') + MODE[c.mode] + ' game'; say(text + '.'); ring(c.id + (c.later ? '+' : ''), c.later ? '' : c.from.username, text, !!busy); }
      if (onScreen(k) && !c.seen){ c.seen = true; post(c.id, 'seen').catch(() => {}); }
    }
    function accepted(c, busy){
      const online = busy === 'online', k = card(c.id, 'yes', 'yes' + busy, c, `<div class="sqc-t">${opts.avatar(c.to) || ''}<div><span class="sqc-n">${esc(c.to.username)} accepted</span><span class="sqc-w"><b>${esc(gameText(c))}</b></span></div></div>`
        + `<p class="sqc-e">${online ? 'Finish this game first. They\u2019re waiting for you.' : busy === 'local' ? 'Going there ends the game you\u2019re playing here.' : 'They\u2019re on their way to the board.'}</p><div class="sqc-b">${online ? '' : '<button type="button" class="go" data-a="go">Go to the game</button>'}<button type="button" data-a="cancel">Cancel it</button></div>`);
      if (k.fresh){ k.fresh = false; say(c.to.username + ' accepted your challenge.'); ring(c.id + '!', '', c.to.username + ' accepted your challenge', !!busy); }
    }
    function ended(c){
      const text = endText(c, c.from.username), k = card(c.id, 'end', 'end', c, `<div class="sqc-t"><div><span class="sqc-n">${esc(text)}</span><span class="sqc-w">${esc(gameText(c))}</span></div></div><div class="sqc-b"><button type="button" data-a="ok">OK</button></div>`);
      if (k.fresh){ k.fresh = false; say(text); attention(text); }
      if (onScreen(k) && !k.going){ k.going = true; setTimeout(() => { told.add(c.id); remove(c.id); }, 12000); } // it was on the screen: that is enough
    }
    function feed(d){
      if (!d) return; if (d.now) skew = d.now - Date.now();
      const busy = d.busy ? 'online' : opts.busy() || null, here = opts.waiting(), want = new Map();
      for (const c of d.incoming || []) if (!opts.skip(c) && !(c.later && busy)) want.set(c.id, () => incoming(c, busy));
      for (const c of d.outgoing || []) if (c.status === 'accepted' && c.id !== here && !told.has(c.id)) want.set(c.id, () => accepted(c, busy));
      for (const c of d.answered || []) if (c.id !== here && !told.has(c.id)) want.set(c.id, () => ended(c));
      if (host || want.size){ mount(); host.className = 'sqc' + (opts.place() === 'game' ? ' game' : ''); }
      for (const [id, k] of [...cards]) if (!want.has(id) && k.kind !== 'done'){ if (k.kind === 'in' && !opts.skip(k.c) && !told.has(id) && !(k.c.later && busy)) close(id, k.c.from.username + '\u2019s challenge is no longer open.', 3500); else remove(id); }
      for (const [id, f] of want) if (!cards.has(id) || cards.get(id).kind !== 'done') f();
    }
    // another tab answered or heard first
    if (root.addEventListener) root.addEventListener('storage', e => { if (e.key === 'squareless-ch-told' || e.key === 'squareless-ch-rung') opts.refresh(); });
    return { feed, told: id => { told.add(id); remove(id); }, get size(){ return cards.size; } };
  }
  return { create, words: { gameText, waitText, endText, leftText, choices, clock }, note, attention, canAsk, askNotify, ring };
});
