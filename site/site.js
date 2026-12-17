// Shared by every site page: the top bar, the logged-in user, small helpers.
// Pages call C2.ready(user => ...) to run once the top bar knows who is logged in.
(() => {
  'use strict';
  const C2 = window.C2 = {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  C2.esc = esc;

  C2.api = async (url, body, method) => {
    const res = await fetch(url, {
      method: method || (body ? 'POST' : 'GET'),
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
    let data = null; try { data = await res.json(); } catch (e) {}
    if (!res.ok) { const err = new Error((data && data.error) || 'Something went wrong. Try again.'); err.status = res.status; throw err; }
    return data;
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

  function topbar(user){
    const bar = document.createElement('header');
    bar.className = 'topbar';
    bar.innerHTML = `<div class="container">
      <a class="brand" href="/"><i aria-hidden="true"></i>Chess Two</a>
      <nav class="nav">${link('/play', 'Play', true)}${user ? link('/friends', 'Friends<span class="dot" id="friends-dot" hidden></span>', true) : ''}${link('/leaderboard', 'Leaderboard')}${link('/rules', 'How to play')}</nav>
      <div class="account">${user
        ? `<a class="who" href="/account"><span class="avatar">${esc(user.username[0].toUpperCase())}</span><span>${esc(user.username)}</span></a>
           ${user.is_guest ? '<a class="btn sm" href="/account">Save account</a>' : ''}<button class="btn ghost sm" id="logout">Log out</button>`
        : `<button class="btn ghost sm" data-guest>Play as guest</button><a class="btn ghost sm" href="/login">Log in</a><a class="btn primary sm" href="/signup">Sign up</a>`}</div>
    </div>`;
    document.body.prepend(bar);
    const out = bar.querySelector('#logout');
    if (out) out.addEventListener('click', async () => { await C2.api('/api/logout', {}); location.href = '/'; });
  }

  function footer(){
    let f = document.querySelector('footer.footer');
    if (!f){ f = document.createElement('footer'); f.className = 'footer'; document.body.append(f); }
    f.innerHTML = `<div class="container foot"><span>Chess Two</span><nav>${link('/rules', 'How to play')}${link('/leaderboard', 'Leaderboard')}${link('/privacy', 'Privacy')}</nav></div>`;
  }

  const MODE = { turns: 'turn-based', realtime: 'real-time' };
  C2.MODE = MODE;

  // A small dialog to challenge a player: pick the mode and rated or not, then go to the game and wait for them.
  C2.challenge = (name, isBot) => {
    const d = document.createElement('dialog');
    d.className = 'dialog';
    d.innerHTML = `<form method="dialog" class="stack" style="--gap:16px">
      <h3>Challenge ${esc(name)}</h3>
      <div class="field"><label>Game</label><div class="seg" data-k="mode"><button type="button" data-v="turns" aria-pressed="true">Turn-based</button><button type="button" data-v="realtime" aria-pressed="false">Real-time</button></div></div>
      <div class="field"><label>Rating</label><div class="seg" data-k="rated"><button type="button" data-v="1" aria-pressed="${isBot ? 'false' : 'true'}"${isBot ? ' disabled' : ''}>Rated</button><button type="button" data-v="0" aria-pressed="${isBot ? 'true' : 'false'}">Unrated</button></div>
        <span class="hint">${isBot ? 'Games against a bot are never rated.' : 'Rated games change both players’ ratings. Official rules are used either way.'}</span></div>
      <p class="error" role="alert" hidden></p>
      <div class="row" style="display:flex;gap:10px;justify-content:flex-end"><button class="btn ghost" value="cancel">Cancel</button><button class="btn primary" type="button" id="send">Send challenge</button></div>
    </form>`;
    document.body.append(d);
    const val = { mode: 'turns', rated: isBot ? '0' : '1' };
    for (const seg of d.querySelectorAll('.seg')) seg.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      for (const x of seg.children) x.setAttribute('aria-pressed', String(x === b));
      val[seg.dataset.k] = b.dataset.v;
    });
    d.querySelector('#send').addEventListener('click', async () => {
      const err = d.querySelector('.error'); err.hidden = true;
      try {
        const c = await C2.api('/api/challenges', { to: name, mode: val.mode, rated: val.rated === '1' });
        location.href = '/chess-two/?challenge=' + encodeURIComponent(c.id);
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
      for (const card of [...box.children]) if (!open.has(card.dataset.id)) card.remove();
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
            if (b.dataset.a === 'accept') location.href = '/chess-two/?challenge=' + encodeURIComponent(c.id);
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
    try { await C2.api('/api/guest', {}); location.href = next || new URLSearchParams(location.search).get('next') || '/play'; }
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
    resolveUser(user);
    if (user) watchInvites(user);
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
      location.href = new URLSearchParams(location.search).get('next') || f.dataset.next || '/';
    } catch (x) {
      err.textContent = x.message; err.hidden = false;
      btn.disabled = false; btn.innerHTML = label;
    }
  });
})();
