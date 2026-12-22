// Trophies on the site (server/trophies.js): the cup drawing, the shelf on a profile, and the list on /trophies.
//   SquarelessTrophies.cup(t, size)        an SVG cup in the trophy's metal with its group's chess silhouette; dim until earned
//   SquarelessTrophies.shelf(el, name)     fills el with a player's earned trophies, pinned ones first (u.html)
//   SquarelessTrophies.page(main, me)      the whole /trophies page
// Drawn in code, no pictures to load. It only shows what the server counted.
(() => {
  'use strict';
  const S = window.SquarelessTrophies = {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const METAL = { bronze: ['#e0a26a', '#9a6435', 'Bronze'], silver: ['#e4ebf0', '#8d9aa5', 'Silver'], gold: ['#f6d77e', '#b8862a', 'Gold'] };
  const GLYPH = { play: '\u265F', win: '\u265A', style: '\u265E', days: '\u265D', story: '\u265C', compete: '\u265B' };
  const css = `
.tr-cup{display:block;flex:none}
.tr-cup.off{opacity:.38;filter:grayscale(1)}
.tr-shelf{display:flex;flex-wrap:wrap;gap:10px}
.tr-shelf .tr-it{display:flex;align-items:center;gap:8px;padding:6px 12px 6px 6px;border:1px solid var(--line-2);border-radius:99px;font-size:13px;font-weight:600}
.tr-shelf .tr-it.pin{border-color:var(--brass)}
.tr-sum{display:flex;align-items:center;gap:14px 20px;flex-wrap:wrap}
.tr-bar{flex:1 1 200px;height:8px;border-radius:9px;background:rgba(0,0,0,.35);overflow:hidden}.tr-bar i{display:block;height:100%;background:var(--brass);border-radius:9px}
.tr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.tr-card{display:grid;grid-template-columns:52px minmax(0,1fr);gap:4px 12px;align-items:start;padding:14px;border-radius:var(--r-sm);border:1px solid var(--line);background:var(--raise);text-align:left;color:inherit;font:inherit}
.tr-card.got{border-color:var(--line-2)}
.tr-card.pin{border-color:var(--brass);box-shadow:0 0 0 1px var(--brass) inset}
button.tr-card{cursor:pointer}
.tr-card .tr-cup{grid-row:1/4}
.tr-card b{font-size:15px;line-height:1.25}
.tr-card p{margin:0;font-size:13px;color:var(--muted);line-height:1.35}
.tr-card small{font-size:12px;color:var(--faint)}
.tr-card .tr-p{grid-column:2;height:5px;border-radius:9px;background:rgba(0,0,0,.35);overflow:hidden;margin-top:4px}.tr-card .tr-p i{display:block;height:100%;background:var(--muted)}
.tr-new{font-size:11px;font-weight:700;color:var(--brass-ink);background:var(--brass-2);border-radius:99px;padding:1px 7px;margin-left:6px;vertical-align:2px}
.tr-group h3{margin:0 0 12px}
@media (prefers-reduced-motion:no-preference){.tr-card.fresh .tr-cup{animation:trpop .8s cubic-bezier(.3,1.6,.5,1)}@keyframes trpop{0%{transform:scale(.5);opacity:0}}}`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = css; document.head.append(s); };

  // a cup on a plinth; the glyph says which part of the game it is for
  let uid = 0;
  S.cup = (t, size = 44) => {
    const [hi, lo, metal] = METAL[t.tier] || METAL.bronze, g = 'trg' + (++uid), on = t.earned !== null && t.earned !== undefined && t.earned !== false;
    return `<svg class="tr-cup${on ? '' : ' off'}" width="${size}" height="${size}" viewBox="0 0 48 48" role="img" aria-label="${esc(metal + ' trophy' + (on ? '' : ', not earned yet'))}">
<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient></defs>
<path d="M13 9h22v6c0 7-4.6 12.5-11 13.5C17.6 27.5 13 22 13 15z" fill="url(#${g})"/>
<path d="M13 11H8.5c0 5.5 2.7 8.6 6.4 9.4M35 11h4.5c0 5.5-2.7 8.6-6.4 9.4" fill="none" stroke="${lo}" stroke-width="2.4" stroke-linecap="round"/>
<path d="M21.5 28h5l1 6h-7z" fill="${lo}"/><rect x="15" y="34" width="18" height="5" rx="1.5" fill="url(#${g})"/><rect x="12" y="39" width="24" height="4" rx="1.5" fill="${lo}"/>
<text x="24" y="21.5" text-anchor="middle" font-size="12" fill="rgba(0,0,0,.55)" font-family="serif">${GLYPH[t.group] || '\u265F'}</text></svg>`;
  };

  const date = ms => new Date(ms).toLocaleDateString();
  S.shelf = async (el, name) => {
    style();
    const d = await C2.api('/api/trophies/of/' + encodeURIComponent(name));
    if (!d.earned.length){ el.hidden = true; return d; }
    const pin = new Map(d.pinned.map((id, i) => [id, i])), list = d.earned.slice().sort((a, b) => (pin.has(a.id) ? pin.get(a.id) : 9) - (pin.has(b.id) ? pin.get(b.id) : 9));
    el.innerHTML = `<h3>Trophies <span class="muted" style="font-size:14px;font-weight:500">${d.earned.length} of ${d.total}</span></h3><div class="tr-shelf">`
      + list.slice(0, 12).map(t => `<span class="tr-it${pin.has(t.id) ? ' pin' : ''}" title="${esc(t.text)} Earned ${esc(date(t.earned))}.">${S.cup(t, 28)}${esc(t.name)}</span>`).join('')
      + (list.length > 12 ? `<span class="tr-it" style="padding-left:12px">+${list.length - 12} more</span>` : '') + '</div>';
    el.hidden = false;
    return d;
  };

  function card(t, mine){
    const got = !!t.earned, tag = mine && got ? 'button' : 'div';
    const counts = t.goal > 1 && !t.level, foot = got ? `Earned ${date(t.earned)}` : counts ? `${t.have} of ${t.goal}` : 'Not yet';
    const who = t.owners ? ` \u00b7 ${t.owners} ${t.owners === 1 ? 'player has' : 'players have'} it` : '';
    return `<${tag} class="tr-card${got ? ' got' : ''}${t.pinned ? ' pin' : ''}${t.fresh ? ' fresh' : ''}"${tag === 'button' ? ` type="button" data-pin="${esc(t.id)}" aria-pressed="${t.pinned ? 'true' : 'false'}"` : ''}>${S.cup(t, 48)}
      <b>${esc(t.name)}${t.fresh ? '<span class="tr-new">New</span>' : ''}</b><p>${esc(t.text)}</p><small>${esc(foot + who)}${t.pinned ? ' \u00b7 on your profile' : ''}</small>
      ${!got && counts && t.have > 0 ? `<span class="tr-p" aria-hidden="true"><i style="width:${Math.round(100 * t.have / t.goal)}%"></i></span>` : ''}</${tag}>`;
  }

  S.page = async (main, me) => {
    style();
    let d;
    try { d = await C2.api('/api/trophies'); }
    catch (e){ main.innerHTML = `<div class="card rise empty"><b>The trophies didn\u2019t load</b><p>${esc(e.message)}</p><a class="btn" href="">Try again</a></div>`; return; }
    const draw = () => {
      const pins = d.trophies.filter(t => t.pinned).length;
      let html = `<div class="stack" style="--gap:16px"><div class="card rise"><span class="eyebrow">Trophies</span><h1 style="margin:4px 0 12px">Your trophy cabinet</h1>`;
      if (d.signedIn){
        html += `<div class="tr-sum"><b class="num" style="font-size:28px">${d.earned} <span class="muted" style="font-size:16px">of ${d.total}</span></b><span class="tr-bar" aria-hidden="true"><i style="width:${Math.round(100 * d.earned / d.total)}%"></i></span></div>`
          + `<p class="muted" style="margin:12px 0 0">They come by themselves from what you play. ${d.earned ? `Tap up to three to show them first on <a href="/u?name=${encodeURIComponent(me.username)}">your profile</a> (${pins} of 3 picked).` : 'Finish an online game to earn your first.'}</p>`;
      } else html += `<p class="muted" style="margin:0 0 14px">Every trophy comes from what you play: games, puzzles, the daily, story mode, the ladder and tournaments.</p><a class="btn primary" href="/login?next=/trophies">Log in to start your cabinet</a>`;
      html += '</div>';
      for (const g of d.groups){
        const list = d.trophies.filter(t => t.group === g.id); if (!list.length) continue;
        html += `<section class="card rise tr-group"><h3>${esc(g.name)} <span class="muted" style="font-size:14px;font-weight:500">${list.filter(t => t.earned).length} of ${list.length}</span></h3><div class="tr-grid">${list.map(t => card(t, d.signedIn)).join('')}</div></section>`;
      }
      main.innerHTML = html + '</div>';
    };
    draw();
    if (d.signedIn && d.trophies.some(t => t.fresh)) C2.api('/api/trophies/seen', {}).catch(() => {});
    main.onclick = async e => {
      const b = e.target.closest('[data-pin]'); if (!b) return;
      const id = b.dataset.pin, now = d.trophies.filter(t => t.pinned).sort((x, y) => x.pinned - y.pinned).map(t => t.id);
      const next = now.includes(id) ? now.filter(x => x !== id) : now.concat(id);
      if (next.length > 3) return C2.toast('You can show three at a time. Tap one of them to take it off first.');
      try {
        const r = await C2.api('/api/trophies/pin', { ids: next });
        for (const t of d.trophies){ t.pinned = r.pinned.indexOf(t.id) + 1; t.fresh = false; }
        draw();
      } catch (x){ C2.toast(x.message); }
    };
  };
})();
