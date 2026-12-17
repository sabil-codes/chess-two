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
      <nav class="nav">${link('/play', 'Play', true)}${link('/leaderboard', 'Leaderboard')}${link('/rules', 'How to play')}</nav>
      <div class="account">${user
        ? `<a class="who" href="/account"><span class="avatar">${esc(user.username[0].toUpperCase())}</span><span>${esc(user.username)}</span></a>
           <button class="btn ghost sm" id="logout">Log out</button>`
        : `<a class="btn ghost sm" href="/login">Log in</a><a class="btn primary sm" href="/signup">Sign up</a>`}</div>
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

  let resolveUser;
  C2.user = new Promise(r => { resolveUser = r; });
  C2.ready = fn => C2.user.then(fn);
  document.addEventListener('DOMContentLoaded', async () => {
    let user = null;
    try { user = (await C2.api('/api/session')).user; } catch (e) {}
    topbar(user);
    footer();
    resolveUser(user);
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
