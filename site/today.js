// The Today card: your streak, today's three quests and where you stand on the ladder, drawn into <div data-today>
// (site/daily.html, site/play.html). C2Today.refresh() redraws it after something changed. Server: server/quests.js.
(() => {
  'use strict';
  const T = window.C2Today = {}, esc = s => C2.esc(s);
  const css = `
.td-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}
.td-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.td-head h3{margin:0}
.td-num{display:flex;align-items:baseline;gap:8px}
.td-num b{font-size:40px;line-height:1;color:var(--brass-2);font-variant-numeric:tabular-nums}
.td-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin:14px 0 12px;padding:0;list-style:none}
.td-week li{display:grid;justify-items:center;gap:5px;font-size:11px;color:var(--muted)}
.td-week i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:13px;font-weight:700;border:1px solid var(--line-2);color:var(--faint)}
.td-week .played i{background:linear-gradient(180deg,var(--brass-2),var(--brass));border-color:transparent;color:var(--brass-ink)}
.td-week .frozen i{border-color:#5aa9ff;color:#8cc4ff;background:rgba(90,169,255,.12)}
.td-week .today i{border:1px dashed var(--brass-2);color:var(--brass-2)}
.td-q{display:grid;gap:8px}
.td-row{display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--raise);color:var(--ink);text-decoration:none}
a.td-row:hover{border-color:var(--line-2)}
.td-row .ck{width:24px;height:24px;border-radius:7px;border:1px solid var(--line-2);display:grid;place-items:center;font-size:14px;font-weight:700;color:var(--brass-ink)}
.td-row.done .ck{background:var(--ok);border-color:transparent}
.td-row.done .tx b{color:var(--muted);font-weight:500}
.td-row .tx{display:grid;gap:4px;min-width:0}
.td-row .tx b{font-weight:600;font-size:15px;line-height:1.3}
.td-row .xp{font-size:13px;font-weight:700;color:var(--brass-2);white-space:nowrap}
.td-bar{height:5px;border-radius:9px;background:rgba(0,0,0,.35);overflow:hidden}
.td-bar i{display:block;height:100%;background:var(--brass-2);border-radius:9px}
.td-swap{font:600 13px var(--font);color:var(--muted);background:none;border:0;padding:6px 0;cursor:pointer;text-decoration:underline;text-underline-offset:3px;min-height:32px}
.td-swap:hover{color:var(--ink)}
.td-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px;font-size:13px;color:var(--muted)}
.lad{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;align-items:center;padding:10px 0;color:var(--ink);text-decoration:none}
.lad+.lad{border-top:1px solid var(--line)}
.lad .gl{grid-area:1/1/3/2;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;font-size:26px;color:var(--c);background:color-mix(in srgb,var(--c) 14%,transparent);border:1px solid color-mix(in srgb,var(--c) 40%,transparent)}
.lad .l1,.lad .td-bar{grid-column:2}
.lad .l1{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
.lad .l1 span{font-size:13px;color:var(--muted)}
.lad .td-bar i{background:var(--c)}`;
  const DAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const SAY = { played: 'played', frozen: 'covered by a freeze', off: 'not played', today: 'today, not played yet' };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  T.plural = plural;

  T.streakHTML = s => {
    if (!s) return '';
    const line = s.ended ? `Your ${s.ended}-day streak is over, and your best stays at ${s.best}. A new one starts with your next game or puzzle.`
      : !s.days ? 'Play a game, a puzzle or a story match and your streak starts.'
      : s.playedToday ? 'Today counts. See you whenever you like.'
      : s.freezes ? 'Any game, puzzle or story win keeps it going. A day off is covered too.' : 'Any game, puzzle or story win keeps it going.';
    const fz = `${plural(s.freezes, 'freeze')} ready${s.nextFreeze ? ` \u00B7 another in ${plural(s.nextFreeze, 'day')} of play` : ''}`;
    return `<div class="td-num"><b>${s.days}</b><span>${s.days === 1 ? 'day' : 'days'} played in a row${s.best > s.days ? ` <span class="muted">\u00B7 best ${s.best}</span>` : ''}</span></div>
      <ol class="td-week" aria-label="The last seven days">${s.week.map(d => { const w = new Date(d.day + 'T12:00:00Z').getUTCDay();
        return `<li class="${d.state}"><i aria-hidden="true">${d.state === 'played' ? '\u2713' : d.state === 'frozen' ? '\u2744' : ''}</i><span aria-hidden="true">${DAY[w]}</span><span class="sr-only">${DAYS[w]}: ${SAY[d.state]}</span></li>`; }).join('')}</ol>
      <p class="muted" style="font-size:14px">${line}</p><p class="hint" style="margin-top:6px" title="A freeze covers a missed day by itself. Every fifth day of a streak earns one, two at most. They are never sold.">\u2744 ${fz}</p>`;
  };
  T.questsHTML = d => `${d.quests.map(q => `<a class="td-row${q.done ? ' done' : ''}" href="${esc(q.href)}"><span class="ck" aria-hidden="true">${q.done ? '\u2713' : ''}</span>
      <span class="tx"><b>${esc(q.text)}</b>${q.done ? '<span class="sr-only">Done</span>' : q.n > 1 ? `<span class="td-bar" role="img" aria-label="${q.have} of ${q.n}"><i style="width:${q.have / q.n * 100}%"></i></span>` : ''}</span>
      <span class="xp">${q.done ? '' : '+'}${q.xp} XP</span></a>`).join('')}`;
  T.ladderHTML = (l, mode) => { const r = l.rank;
    return `<a class="lad" href="/ladder?mode=${mode}" style="--c:${esc(r.color)}"><span class="gl" aria-hidden="true">${r.glyph}</span>
      <span class="l1"><b>${esc(r.label)}</b><span>${mode === 'turns' ? 'Turn-based' : 'Real-time'}</span></span>
      <span class="td-bar" role="img" aria-label="${r.need ? `${r.into} of 100 points to ${esc(r.next)}` : `${r.into} points into King`}"><i style="width:${r.need ? r.into : 100}%"></i></span></a>`; };

  async function draw(el, keep){
    const only = el.dataset.today; // 'full', or 'strip' without the ladder column
    let d; try { d = keep || await C2.api('/api/today'); } catch (e) { el.hidden = true; return null; }
    const done = d.quests.filter(q => q.done).length;
    el.innerHTML = `<div class="td-grid">
      <section class="card" aria-label="Streak"><div class="td-head"><h3>Your streak</h3></div>${d.signedIn ? T.streakHTML(d.streak)
        : '<p class="muted">Play as a guest and your days, quests and ladder place are kept. No form, no email.</p><button class="btn sm primary" data-guest="' + esc(location.pathname) + '" style="margin-top:14px">Play as guest</button>'}</section>
      <section class="card" aria-label="Quests"><div class="td-head"><h3>Today\u2019s quests</h3><span class="muted" style="font-size:13px">${done} of ${d.quests.length}</span></div>
        ${d.welcome ? '<p class="pill win" style="margin-bottom:10px">Welcome back: double XP today</p>' : ''}<div class="td-q">${T.questsHTML(d)}</div>
        <div class="td-foot"><span>${d.bonus.done ? `All three done: +${d.bonus.coins} Coins` : `All three: +${d.bonus.coins} Coins`}</span>${d.canSwap ? '<button class="td-swap" data-swap>Swap one</button>' : ''}</div></section>
      ${only === 'full' || !d.ladder ? '' : `<section class="card" aria-label="Ladder"><div class="td-head"><h3>Ladder</h3><a href="/ladder" class="muted" style="font-size:13px">Standings</a></div>${T.ladderHTML(d.ladder.turns, 'turns')}${T.ladderHTML(d.ladder.realtime, 'realtime')}</section>`}
    </div>`;
    el.hidden = false; el._d = d;
    return d;
  }
  T.refresh = async () => { let d = null; for (const el of document.querySelectorAll('[data-today]')) d = await draw(el, d); return d; };
  // swapping: the unfinished quests turn into buttons for one tap
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-swap]'); if (!b) return;
    const el = b.closest('[data-today]'), d = el._d;
    if (b.dataset.swap !== ''){
      try { await C2.api('/api/today/swap', { slot: +b.dataset.swap }); C2.toast('Swapped. One swap a day.'); } catch (x) { C2.toast(x.message); }
      return T.refresh();
    }
    b.closest('.td-foot').innerHTML = '<span>Swap which one?</span><span>' + d.quests.filter(q => !q.done).map(q => `<button class="btn sm" data-swap="${q.slot}" style="margin:0 6px 6px 0">${esc(q.name)}</button>`).join('') + '</span>';
  });
  // one line for quests that just finished
  T.toast = quests => { if (quests && quests.length) C2.toast(quests.map(q => `${q.text}: ${q.coins ? '+' + q.coins + ' Coins' : '+' + q.xp + ' XP'}`).join(' \u00B7 ')); };

  addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = css; document.head.append(s);
    C2.ready(() => T.refresh());
  });
})();
