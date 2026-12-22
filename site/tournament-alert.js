// A card on any page when a tournament you joined is about to start or is on. Loaded by site.js for signed-in players.
// It asks once per page and then goes by the clock.
(() => {
  'use strict';
  const here = location.pathname.replace(/\.html$/, '');
  if (here === '/tournament' || here === '/tournaments') return; // those pages say it themselves
  const SOON = 3 * 60000, key = id => 'squareless-tour-' + id;
  const seen = (id, set) => { try { if (set) sessionStorage.setItem(key(id), '1'); return !!sessionStorage.getItem(key(id)); } catch (e) { return false; } };
  C2.api('/api/tournaments/mine').then(d => {
    const skew = d.now - Date.now(), x = d.list.find(t => !seen(t.id)); if (!x) return;
    const show = () => {
      const now = Date.now() + skew; if (now >= x.ends) return;
      const on = now >= x.starts, box = document.querySelector('.invites') || document.body, card = document.createElement('div');
      card.className = 'invite card'; card.dataset.id = 'tournament';
      card.innerHTML = `<b>${C2.esc(x.name)}</b> ${on ? 'is on now, and you\u2019re in.' : 'starts in a few minutes.'}
        <div style="display:flex;gap:8px;margin-top:12px"><a class="btn primary sm" href="/chess-two/?arena=${encodeURIComponent(x.id)}">${on ? 'Play' : 'Go to the board'}</a><button class="btn sm" type="button">Not now</button></div>`;
      card.querySelector('button').addEventListener('click', () => { seen(x.id, true); card.remove(); });
      box.append(card);
    };
    const wait = x.starts - SOON - (Date.now() + skew);
    if (wait <= 0) show(); else if (wait < 6 * 36e5) setTimeout(show, wait);
  }).catch(() => {});
})();
