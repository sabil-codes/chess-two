// A player's statistics page: /stats?name=<player>&mode=turns|realtime. The numbers come from server/stats.js.
addEventListener('DOMContentLoaded', () => C2.ready(user => {
  'use strict';
  const q = new URLSearchParams(location.search), name = q.get('name') || (user && user.username) || '', $ = id => document.getElementById(id), esc = C2.esc;
  let mode = q.get('mode') === 'realtime' ? 'realtime' : 'turns';
  const sum = t => t.w + t.d + t.l, pct = t => sum(t) ? Math.round((t.w + t.d / 2) / sum(t) * 100) : 0;
  const bar = t => { const n = sum(t) || 1; return `<span class="st-bar" aria-hidden="true">${['w', 'd', 'l'].map(k => `<span class="${k}" style="width:${t[k] / n * 100}%"></span>`).join('')}</span>`; };
  const row = (label, t) => `<div class="st-row"><span>${label}</span>${bar(t)}<span class="v">${sum(t) ? `${pct(t)}%, ${sum(t)} ${sum(t) === 1 ? 'game' : 'games'}` : 'none yet'}</span></div>`;
  const END = { mate: 'Checkmate', king: 'King taken', time: 'On time', resign: 'Resignation', left: 'Left the game', other: 'Another way' }, KIND = { p: 'Pawns', n: 'Knights', b: 'Bishops', r: 'Rooks', q: 'Queen', k: 'King' };
  const counts = (o, names) => { const all = Object.entries(o).sort((a, b) => b[1] - a[1]), n = all.reduce((v, e) => v + e[1], 0); return all.map(([k, v]) => `<div class="st-row"><span>${names[k]}</span><span class="st-bar" aria-hidden="true"><span class="n" style="width:${v / n * 100}%"></span></span><span class="v">${Math.round(v / n * 100)}%</span></div>`).join('') || '<p class="muted">Nothing here yet.</p>'; };
  if (!name){ $('title').textContent = 'Player statistics'; $('root').innerHTML = '<div class="card stack"><p>Log in, or play as a guest, to see your own statistics. Every player\u2019s profile links to theirs.</p><p><a class="btn" href="/play">Play</a></p></div>'; return; }

  function graph(s){
    if (s.length < 2) return '<p class="muted">The graph starts after two rated games.</p>';
    const v = s.map(p => p[1]), lo = Math.min(...v), hi = Math.max(...v), span = Math.max(40, hi - lo), y = e => 38 - (e - lo) / span * 36;
    return `<div class="rx-chart" style="cursor:default"><h4>${new Date(s[0][0]).toLocaleDateString()} to ${new Date(s[s.length - 1][0]).toLocaleDateString()} <span>${lo} to ${hi}</span></h4><svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Rating from ${v[0]} to ${v[v.length - 1]}" style="height:140px"><polyline points="${s.map((p, i) => (i / (s.length - 1) * 100).toFixed(2) + ',' + y(p[1]).toFixed(2)).join(' ')}" fill="none" stroke="#f1c96a" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg></div>`;
  }
  async function load(){
    let d; try { d = await C2.api(`/api/stats/${encodeURIComponent(name)}?mode=${mode}`); } catch (e) { $('title').textContent = 'No statistics'; $('root').innerHTML = `<div class="card stack"><p>${esc(e.message)}</p><p><a class="btn" href="/leaderboard">Leaderboard</a></p></div>`; return; }
    $('title').textContent = d.username; document.title = d.username + ' \u00b7 Statistics \u00b7 Squareless Chess';
    const top = [[d.elo, 'Rating'], d.best !== null && [d.best, 'Highest after a game'], d.performance !== null && [d.performance, 'Performance rating'], [pct(d.total) + '%', 'Score'], [d.streak, 'Longest winning run'], [Math.round(d.launches), 'Launches a game'], [d.minutes < 10 ? d.minutes.toFixed(1) : Math.round(d.minutes), 'Minutes a game']].filter(Boolean);
    $('root').innerHTML = `<div class="stack" style="--gap:20px"><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div class="seg"><button data-m="turns" aria-pressed="${mode === 'turns'}">Turn-based</button><button data-m="realtime" aria-pressed="${mode === 'realtime'}">Real-time</button></div><a class="btn ghost sm" href="/u?name=${encodeURIComponent(d.username)}">Profile</a></div>`
      + (!d.counted ? `<div class="card stack"><p>No ${mode === 'turns' ? 'turn-based' : 'real-time'} games on the site yet.</p><p><a class="btn" href="/play">Play</a></p></div></div>` : `
      <div class="card st-top">${top.map(([v, t]) => `<div class="stat"><b>${v}</b><span>${t}</span></div>`).join('')}</div>
      <div class="card"><h3 style="margin-bottom:12px">Rating</h3>${graph(d.series)}</div>
      <div class="grid-2"><div class="card"><h3 style="margin-bottom:8px">Results</h3>${row('As White', d.white)}${row('As Black', d.black)}${row('Lower rated', d.vs.lower)}${row('Close to you', d.vs.near).replace('you', user && user.username === d.username ? 'you' : 'them')}${row('Higher rated', d.vs.higher)}<p class="hint" style="margin-top:10px">The share of points: a win is one, a draw is half. Close means within 100 points.</p></div>
        <div class="card"><h3 style="margin-bottom:8px">First launches</h3>${d.first.map(f => row(`${esc(f.name)} <span class="muted">as ${f.side === 'w' ? 'White' : 'Black'}</span>`, f)).join('') || '<p class="muted">Nothing here yet.</p>'}</div>
        <div class="card"><h3 style="margin-bottom:8px">How wins come</h3>${counts(d.won, END)}</div><div class="card"><h3 style="margin-bottom:8px">How losses come</h3>${counts(d.lost, END)}</div>
        <div class="card"><h3 style="margin-bottom:8px">Pieces launched</h3>${counts(d.pieces, KIND)}</div>
        <div class="card"><h3 style="margin-bottom:8px">Most played</h3>${d.opponents.map(o => row(`<a href="/u?name=${encodeURIComponent(o.name)}" style="text-decoration:none">${esc(o.name)}</a>`, o)).join('')}</div></div>
      <p class="hint">${d.counted === d.max ? `The last ${d.max} games.` : `From ${d.counted} ${d.counted === 1 ? 'game' : 'games'} on the site.`} Real-time games from before December 22 kept no launches, so they don\u2019t count for pieces and first launches.</p></div>`);
    $('root').querySelector('.seg').onclick = e => { const b = e.target.closest('[data-m]'); if (b && b.dataset.m !== mode){ mode = b.dataset.m; history.replaceState(null, '', `/stats?name=${encodeURIComponent(name)}&mode=${mode}`); load(); } };
  }
  load();
}));
