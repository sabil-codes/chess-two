// Tournament screens on the game page (/chess-two/?arena=<id>): waiting for an opponent, the result with your place, and
// the next game by itself. The page (chess-two/index.html) owns the connection and calls:
//   init({id, start(back)})   start(back) connects and asks for an opponent; back: pressed by hand after a missed game
//   show(m)                   {t:'arena', state: early|waiting|paused|over, ...} or {t:'error', error} from the server
//   begin(game)  over(game, side)  press(game) -> true when the button was ours  quit()
// It only draws and asks; standings and pairing are the server's (server/tournaments.js).
(() => {
  'use strict';
  const T = window.SquarelessTournament = {}, el = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NEXT_S = 10; // seconds between a result and the next game
  const css = `
.tp{display:grid;gap:8px;margin:12px 0;text-align:left}.tp[hidden]{display:none}
.tp-me{display:flex;justify-content:space-between;gap:10px;align-items:baseline;padding:9px 12px;border-radius:10px;background:rgba(241,201,106,.1);border:1px solid rgba(241,201,106,.35)}
.tp-me b{font-size:17px}.tp-me span{font-size:13px;color:var(--muted)}
.tp ol{list-style:none;margin:0;padding:0;font-size:14px}.tp li{display:flex;gap:8px;padding:4px 2px}.tp li b{margin-left:auto;font-variant-numeric:tabular-nums}
.tp li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tp-s{font-size:12px;color:var(--muted);line-height:1.45}.tp-s a{color:inherit}`;
  let host = null, box = null, timer = 0, left = 0, state = '', ends = 0, skew = 0, token = 0, title = document.title;
  const page = () => '/tournament?id=' + encodeURIComponent(host.id);
  const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = n => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
  const pts = n => `${n} ${n === 1 ? 'point' : 'points'}`;
  const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

  function draw(html){
    if (!box){
      const s = document.createElement('style'); s.textContent = css; document.head.append(s);
      box = document.createElement('div'); box.className = 'tp'; box.id = 'tp'; el('ov-btn').before(box);
    }
    box.innerHTML = html; box.hidden = !html;
  }
  const place = (me, players) => !me ? '' : `<div class="tp-me"><b>${me.games ? `${nth(me.place)} of ${players}` : 'You\u2019re in'}</b><span>${pts(me.score)}${me.streak >= 2 ? ', next win pays 4' : ''}</span></div>`;
  const podium = top => top && top.some(x => x.score) ? `<ol>${top.filter(x => x.score).map((x, i) => `<li>${i + 1}. <span>${esc(x.username)}</span><b>${x.score}</b></li>`).join('')}</ol>` : '';
  function say(t, text, btn){
    delete el('overlay').dataset.result;
    el('ov-title').textContent = t; el('ov-text').textContent = text; el('ov-btn').textContent = btn; el('ov-btn').hidden = false; el('overlay').hidden = false;
  }
  const stop = () => { clearInterval(timer); timer = 0; };

  T.init = h => { host = h; };
  T.quit = () => { stop(); token++; state = ''; if (box) draw(''); };
  T.show = m => {
    stop(); token++;
    if (m.t === 'error'){ state = 'closed'; say('Tournament', m.error, 'All tournaments'); return draw(''); }
    state = m.state; ends = m.ends; skew = m.now - Date.now();
    const now = () => Date.now() + skew, others = m.waiting + m.playing - 1;
    if (state === 'paused'){
      say('Are you there?', 'Your last game went by without a first move from you, so we stopped finding you opponents.', 'I\u2019m back');
      return draw(place(m.me, m.players) + `<div class="tp-s"><a href="${page()}">See the standings</a></div>`);
    }
    if (state === 'over'){
      say(m.name, 'The time is up. Nobody gets a new opponent now; games already going still count.', 'See the results');
      return draw(place(m.me, m.players) + podium(m.top));
    }
    const text = () => state === 'early' ? 'Starts in ' + clock(m.starts - now()) + '. Stay here and your first game opens by itself.'
      : others > 0 ? 'Finding you an opponent. The next free player is yours.' : 'You\u2019re the only one here right now. The next player to arrive is your opponent.';
    say(m.name, text(), 'Leave');
    draw(place(m.me, m.players) + podium(m.top) + `<div class="tp-s"><span id="tp-n">${state === 'early' ? `${m.players} joined so far.` : `${m.playing} playing, ${m.waiting} waiting. <span id="tp-t">${clock(m.ends - now())}</span> left.`}</span> <a href="${page()}">Standings</a></div>`);
    timer = setInterval(() => { el('ov-text').textContent = text(); const t = el('tp-t'); if (t) t.textContent = clock(m.ends - now()); }, 500);
  };
  T.begin = () => {
    T.quit(); state = 'playing';
    if (document.hidden){ // in another tab: say so where they can see it
      title = document.title; document.title = '\u25CF Your game has started';
      document.addEventListener('visibilitychange', function back(){ if (document.hidden) return; document.title = title; document.removeEventListener('visibilitychange', back); });
    }
  };
  T.over = async (game, side) => {
    if (state === 'result') return; // drawn already
    const mine = ++token; state = 'result'; stop(); left = NEXT_S; ends = game.arena.ends;
    draw('<div class="tp-s">Counting your points\u2026</div>');
    let d = null, r = null;
    // the server saves the game just after it ends, so ask again if it isn't there yet
    for (const wait of [250, 700, 1500, 3000]){
      await new Promise(f => setTimeout(f, wait)); if (mine !== token) return;
      try { const x = await fetch('/api/tournaments/' + encodeURIComponent(host.id)); if (x.ok) d = await x.json(); } catch (e) {}
      if (mine !== token) return;
      r = d && d.results.find(g => g.id === game.id); if (r) break;
    }
    const live = d ? d.state === 'live' : Date.now() + skew < ends;
    if (d) skew = d.now - Date.now();
    const got = r ? r.points[side === 'w' ? 0 : 1] : null;
    draw((got === null ? '' : `<div class="tp-s">This game: <b>${got ? '+' + pts(got) : 'no points'}</b>.</div>`) + (d ? place(d.me, d.players) : '') + `<div class="tp-s"><span id="tp-n"></span> <a href="${page()}">${live ? 'Take a break' : ''}</a></div>`);
    if (!live){ state = 'done'; el('ov-btn').textContent = 'See the results'; el('tp-n').textContent = 'The time is up.'; return; }
    const tell = () => { el('tp-n').textContent = `Next game in ${left} s.`; };
    tell();
    timer = setInterval(() => { if (document.hidden) return; if (--left <= 0){ stop(); T.quit(); host.start(false); } else tell(); }, 1000); // waits while you look elsewhere
  };
  // the big button (and Leave in the side panel). game: the online game on the board, if any
  T.press = game => {
    if (state === 'paused'){ T.quit(); host.start(true); return true; }
    if (state === 'result' && game){ T.quit(); host.start(true); return true; }
    if (state === 'closed'){ location.href = '/tournaments'; return true; }
    if (state === 'done' || state === 'over' || state === 'early' || state === 'waiting'){ location.href = page(); return true; }
    return false;
  };
})();
