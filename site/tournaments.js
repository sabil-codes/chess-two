// The tournaments page (/tournaments: what is on, what is coming, start your own) and one tournament's page (/tournament?id=).
// Playing happens on the game page, /chess-two/?arena=<id> (site/tournament-play.js). Server: server/tournaments.js.
addEventListener('DOMContentLoaded', () => C2.ready(user => {
  'use strict';
  const $ = id => document.getElementById(id), esc = C2.esc, MODE = { turns: 'Turn-based', realtime: 'Real-time' };
  let skew = 0; // the server's clock minus this one
  const now = () => Date.now() + skew;
  const play = id => '/chess-two/?arena=' + encodeURIComponent(id), page = id => '/tournament?id=' + encodeURIComponent(id);
  const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0'); return h ? `${h}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`; };
  const len = m => m < 60 ? m + ' minutes' : m === 60 ? '1 hour' : `1 hour ${m - 60} minutes`;
  const when = t => { const d = new Date(t), day = new Date(now()), next = new Date(now() + 864e5), time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return (d.toDateString() === day.toDateString() ? 'Today' : d.toDateString() === next.toDateString() ? 'Tomorrow' : d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })) + ' at ' + time; };
  const people = n => `${n} ${n === 1 ? 'player' : 'players'}`;
  const tags = x => `<div class="tn-meta"><span class="pill">${MODE[x.mode]}</span><span class="pill">${len(x.minutes)}</span><span class="pill">${x.rated ? 'Rated' : 'Unrated'}</span></div>`;
  // no form for someone new: joining makes a guest player
  const ensure = async () => { if (!user) user = await C2.api('/api/guest', {}); };
  const ticks = () => { for (const e of document.querySelectorAll('[data-until]')) e.textContent = clock(+e.dataset.until - now()); };
  setInterval(ticks, 500);
  async function act(b, fn){ b.disabled = true; try { await fn(); } catch (e) { C2.toast(e.message); } finally { b.disabled = false; } }

  // ---------- the list ----------
  if ($('tn-next')){
    const row = (x, right) => `<a class="tn-row" href="${page(x.id)}"><b>${esc(x.name)}</b><small>${MODE[x.mode]}, ${x.state === 'finished' ? `${people(x.players)}, ${new Date(x.starts).toLocaleDateString([], { month: 'short', day: 'numeric' })}` : `${len(x.minutes)}. ${x.state === 'upcoming' ? when(x.starts) : 'On now'}`}</small>${right}</a>`;
    const big = x => { const on = x.state === 'live', end = x.state === 'finishing';
      return `<div class="card tn-big"><span class="eyebrow">${on ? 'On now' : end ? 'Finishing' : 'Next up'}</span><h3>${esc(x.name)}</h3>${tags(x)}
        ${end ? '<p>The last games are being played.</p>' : `<div><div class="tn-clock" data-until="${on ? x.ends : x.starts}"></div><span class="muted">${on ? 'left to play' : 'until it starts. ' + when(x.starts)}</span></div>`}
        <p class="muted">${x.players ? `${people(x.players)} ${on || end ? 'in' : 'joined so far'}.` : 'Nobody has joined yet. Be the first.'}${x.joined ? ' You\u2019re in.' : ''}</p>
        <div class="tn-act">${on ? `<button class="btn primary lg" data-play="${esc(x.id)}">${user ? 'Play now' : 'Play as guest'}</button>` : end || x.joined ? '' : `<button class="btn primary lg" data-join="${esc(x.id)}">${user ? 'Join' : 'Join as guest'}</button>`}<a class="btn" href="${page(x.id)}">${on || end ? 'Standings' : 'See who\u2019s in'}</a></div></div>`; };
    const load = async () => {
      let d; try { d = await C2.api('/api/tournaments'); } catch (e) { $('tn-next').innerHTML = `<p class="error">${esc(e.message)}</p>`; return; }
      skew = d.now - Date.now();
      const first = d.live.length ? d.live : d.upcoming.slice(0, 1), rest = d.live.length ? d.upcoming : d.upcoming.slice(1);
      $('tn-next').innerHTML = `<div class="stack" style="--gap:16px">${first.map(big).join('')}</div>`;
      $('tn-soon').hidden = !rest.length;
      $('tn-soon').innerHTML = `<h3>Coming up</h3>${rest.map(x => row(x, `<span class="pill${x.joined ? ' win' : ''}">${x.joined ? 'You\u2019re in' : x.players ? x.players + ' in' : 'Open'}</span>`)).join('')}`;
      $('tn-mine').hidden = !d.mine.length;
      $('tn-mine').innerHTML = `<h3>With friends</h3>${d.mine.map(x => row(x, `<span class="pill">${x.state === 'finished' ? 'Won by ' + esc(x.winner) : people(x.players)}</span>`)).join('')}`;
      $('tn-past').hidden = !d.past.length;
      $('tn-past').innerHTML = `<h3>Latest winners</h3>${d.past.map(x => row(x, `<span class="pill">${esc(x.winner)}</span>`)).join('')}`;
      ticks();
    };
    $('tn-next').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      act(b, async () => { const id = b.dataset.play || b.dataset.join; await ensure(); if (b.dataset.join) await C2.api(`/api/tournaments/${encodeURIComponent(id)}/join`, {}); location.href = b.dataset.play ? play(id) : page(id); });
    });
    const f = $('tn-make'), val = { mode: 'turns', rated: '0' }, err = f.querySelector('.error');
    for (const seg of f.querySelectorAll('.seg')) seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const x of seg.children) x.setAttribute('aria-pressed', String(x === b)); val[seg.dataset.k] = b.dataset.v; });
    f.addEventListener('submit', async e => {
      e.preventDefault(); const b = f.querySelector('.btn.primary'); b.disabled = true; err.hidden = true;
      try { await ensure();
        const x = await C2.api('/api/tournaments', { name: $('tn-name').value, mode: val.mode, rated: val.rated === '1', minutes: +$('tn-len').value, startsIn: +$('tn-wait').value });
        location.href = page(x.id);
      } catch (x) { err.textContent = x.message; err.hidden = false; b.disabled = false; }
    });
    load(); setInterval(() => { if (!document.hidden) load(); }, 20000);
    return;
  }

  // ---------- one tournament ----------
  const id = new URLSearchParams(location.search).get('id') || '', main = $('tn-page');
  if (!id){ location.replace('/tournaments'); return; } // no tournament named: show the list
  let d = null, going = false;
  const url = () => location.origin + page(id);
  function top(){
    const s = d.state, me = d.me, on = s === 'live', b = [];
    let line = '';
    if (s === 'upcoming'){
      if (d.joined) b.push(`<a class="btn primary lg" href="${play(id)}">Go to the board</a>`); else b.push(`<button class="btn primary lg" data-a="join">${user ? 'Join' : 'Join as guest'}</button>`);
      if (d.host) b.push('<button class="btn" data-a="start">Start now</button>', '<button class="btn ghost" data-a="cancel">Cancel it</button>');
      else if (d.joined) b.push('<button class="btn ghost" data-a="leave">Leave</button>');
      line = d.joined ? 'You\u2019re in. Keep this page open and the board opens by itself when it starts.' : 'Join now, or any time while it\u2019s on.';
    } else if (on){
      b.push(`<button class="btn primary lg" data-a="play">${!user ? 'Play as guest' : me && me.games ? 'Back to the games' : 'Play'}</button>`);
      line = me && me.games ? `You\u2019re number ${me.place} of ${d.players} with ${me.score} ${me.score === 1 ? 'point' : 'points'}.` : 'You get your first opponent as soon as someone is free.';
    } else if (s === 'finishing') line = 'The time is up. The last games are being finished and still count.';
    else if (s === 'cancelled') line = 'This tournament was cancelled.';
    else line = d.players ? me ? `You came ${me.place === 1 ? 'first' : 'number ' + me.place} of ${d.players} with ${me.score} ${me.score === 1 ? 'point' : 'points'}.` : `${people(d.players)}, ${d.total} ${d.total === 1 ? 'game' : 'games'}.` : 'Nobody played in this one.';
    const share = d.kind === 'private' && (s === 'upcoming' || on) ? `<div class="field"><label for="tn-url">Send this link to your friends</label><div class="tn-link"><input class="input" id="tn-url" readonly value="${esc(url())}"><button class="btn" data-a="copy">Copy</button></div></div>` : '';
    return `<div class="card tn-big rise"><span class="eyebrow">${{ upcoming: 'Coming up', live: 'On now', finishing: 'Finishing', finished: 'Finished', cancelled: 'Cancelled' }[s]}</span><h2>${esc(d.name)}</h2>${tags(d)}
      ${s === 'upcoming' || on ? `<div><div class="tn-clock" data-until="${on ? d.ends : d.starts}"></div><span class="muted">${on ? 'left to play' : 'until it starts. ' + when(d.starts)}</span></div>` : ''}
      ${s === 'finished' ? pod() : ''}<p class="muted">${line}</p>${b.length ? `<div class="tn-act">${b.join('')}</div>` : ''}${share}</div>`;
  }
  const pod = () => d.standings.length < 2 ? '' : `<div class="tn-pod">${d.standings.slice(0, 3).map((x, i) => `<div class="p${i + 1}"><i>${d.medals ? ['Gold', 'Silver', 'Bronze'][i] : ['1st', '2nd', '3rd'][i]}</i><div class="av">${C2.avatar(x)}</div><b title="${esc(x.username)}">${esc(x.username)}</b><span class="n">${x.score} ${x.score === 1 ? 'point' : 'points'}</span></div>`).join('')}</div>`;
  const HERE = { playing: 'Playing', waiting: 'Waiting for a game', away: 'Not here right now' };
  function table(){
    if (!d.standings.length) return d.state === 'finished' || d.state === 'cancelled' ? '' : '<div class="card"><h3>Players</h3><p class="muted" style="margin-top:8px">Nobody has joined yet.</p></div>';
    const row = x => `<tr class="${user && x.username === user.username ? 'me' : ''}"><td class="rank${x.place <= 3 && x.score ? ' top' : ''}">${x.place}</td><td><div class="tn-name">${x.here ? `<i class="tn-dot ${x.here}" title="${HERE[x.here]}"></i>` : ''}${C2.flag(x.country)}<a href="/u?name=${encodeURIComponent(x.username)}">${esc(x.username)}</a>${x.streak >= 2 ? `<span class="tn-x2" title="${x.streak} wins in a row: the next win pays 4">${x.streak} in a row</span>` : ''}</div></td><td class="r"><b>${x.score}</b></td><td class="r tn-hide">${x.wins} of ${x.games}</td></tr>`;
    if (d.state === 'upcoming') return `<div class="card" id="tn-table"><h3>Players (${d.players})</h3>${d.standings.map(x => `<div class="tn-res"><div class="tn-name">${C2.flag(x.country)}<a href="/u?name=${encodeURIComponent(x.username)}">${esc(x.username)}</a></div></div>`).join('')}</div>`;
    const extra = d.me && !d.standings.some(x => x.username === d.me.username) ? '<tr><td colspan="4" class="muted" style="text-align:center">\u2026</td></tr>' + row(d.me) : '';
    return `<div class="card" id="tn-table"><h3 style="margin-bottom:14px">Standings</h3><table class="table"><thead><tr><th>#</th><th>Player</th><th class="r">Points</th><th class="r tn-hide">Won</th></tr></thead><tbody>${d.standings.map(row).join('')}${extra}</tbody></table></div>`;
  }
  function side(){
    const out = [];
    if (d.playing.length) out.push(`<div class="card"><h3>Playing now</h3>${d.playing.map(g => `<div class="tn-res"><span>${esc(g.white)} and ${esc(g.black)}</span><small>${C2.ago(g.started - skew)}</small></div>`).join('')}</div>`);
    if (d.results.length) out.push(`<div class="card"><h3>Latest results</h3>${d.results.map(g => { const w = g.winner === 'w', t = g.winner === 'draw' ? `${esc(g.white)} and ${esc(g.black)} drew` : `<b>${esc(w ? g.white : g.black)}</b> beat ${esc(w ? g.black : g.white)}`;
      return `<div class="tn-res"><span>${g.reviewable ? `<a href="/review?id=${encodeURIComponent(g.id)}">${t}</a>` : t}</span><small>${g.winner === 'draw' ? '+1 each' : '+' + g.points[w ? 0 : 1]}</small></div>`; }).join('')}</div>`);
    if (!out.length) out.push('<div class="card"><h3>Points</h3><p class="muted" style="margin-top:8px">A win is 2 and a draw is 1. After two wins in a row, each further win pays 4 until you draw or lose.</p><p style="margin-top:12px"><a class="btn sm" href="/tournaments">All tournaments</a></p></div>');
    return out.join('');
  }
  function draw(){
    document.title = d.name + ' \u00B7 Squareless Chess';
    const was = document.activeElement && document.activeElement.id === 'tn-url'; // don't pull the link away while it is being copied
    if (was && main.querySelector('.tn-grid')) return;
    main.innerHTML = `<div class="tn-top">${top()}</div><div class="tn-grid"><div class="stack" style="--gap:16px;align-content:start">${table()}</div><div class="stack" style="--gap:16px;align-content:start">${side()}</div></div>`;
    ticks();
  }
  let had = '';
  async function load(){
    try { d = await C2.api('/api/tournaments/' + encodeURIComponent(id)); }
    catch (e) { if (e.status === 404 || !d) main.innerHTML = `<div class="card" style="margin-top:24px"><h3>${e.status === 404 ? 'No such tournament' : 'That didn\u2019t load'}</h3><p class="muted" style="margin:8px 0 14px">${e.status === 404 ? 'The link may be cut short. Ask for it again, or join another one.' : esc(e.message)}</p><a class="btn primary" href="/tournaments">All tournaments</a></div>`; return; }
    skew = d.now - Date.now();
    const key = JSON.stringify(Object.assign({}, d, { now: 0 }));
    if (key !== had){ had = key; draw(); for (const x of main.querySelectorAll('.rise')) if (main.dataset.on) x.classList.remove('rise'); main.dataset.on = '1'; }
  }
  // it starts while you have this page open: go and play
  setInterval(() => { if (d && d.state === 'upcoming' && now() >= d.starts && !going){ if (d.joined && !document.hidden){ going = true; location.href = play(id); } else load(); } }, 1000);
  main.addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'copy'){ const i = $('tn-url'); i.select(); const ok = () => C2.toast('Link copied.'); if (navigator.clipboard) navigator.clipboard.writeText(i.value).then(ok, () => {}); else { document.execCommand('copy'); ok(); } i.blur(); return; }
    if (a === 'cancel' && !b.dataset.sure){ b.dataset.sure = '1'; b.textContent = 'Press again to cancel it'; return; }
    act(b, async () => {
      await ensure();
      if (a === 'play'){ location.href = play(id); return; }
      await C2.api(`/api/tournaments/${encodeURIComponent(id)}/${a}`, {});
      if (a === 'join' && !document.querySelector('.topbar .who')){ location.reload(); return; } // a new guest: the top bar should know
      await load();
    });
  });
  load(); setInterval(() => { if (!document.hidden) load(); }, 5000);
}));
