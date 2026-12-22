// The weekly boss in one card, for any page: <div data-boss hidden></div>. Needs bosses.js, boss-art.js and boss.css.
// It stays hidden if the server has no answer. Every number comes from GET /api/boss (server/boss.js).
(() => {
  'use strict';
  const S = window.C2Boss = {};
  S.bar = (hp, sm) => { const p = hp.max ? hp.left / hp.max * 100 : 0;
    return `<div class="bo-bar${sm ? ' sm' : ''}" role="progressbar" aria-label="The boss\u2019s health" aria-valuemin="0" aria-valuemax="${hp.max}" aria-valuenow="${hp.left}"><i class="lag" style="width:${p}%"></i><i style="width:${p}%"></i><u style="left:33.33%"></u><u style="left:66.67%"></u></div>`; };
  S.left = ms => { const h = Math.max(1, Math.floor(ms / 36e5)), d = Math.floor(h / 24); return d ? `${d} ${d === 1 ? 'day' : 'days'}${h % 24 ? ` ${h % 24} h` : ''}` : `${h} h`; };
  S.still = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  S.plural = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many || one + 's'}`;
  const draw = async () => {
    const box = document.querySelector('[data-boss]'); if (!box || !window.SquarelessBosses || !window.SquarelessBossArt) return;
    let d; try { d = await C2.api('/api/boss'); } catch (e) { return; }
    const B = SquarelessBosses.map[d.boss]; if (!B) return;
    const down = !!d.beatenAt, text = down ? `Beaten by ${S.plural(d.fighters, 'player')}. Beat it before Monday and its board is yours too.`
      : d.fighters ? `${S.plural(d.fighters, 'player has', 'players have')} hurt it so far. Everyone shares this one health bar.` : 'Nobody has hurt it yet this week. Everyone shares this one health bar.';
    box.innerHTML = `<div class="card bo-strip" style="--c:${B.color}"><span class="mini" aria-hidden="true">${SquarelessBossArt.svg(B.id, { phase: down ? 3 : d.phase, flat: true, key: 's' })}</span>
      <div class="mid"><div><span class="eyebrow">Weekly boss</span><h3>${C2.esc(B.name)}</h3></div>${S.bar(d.hp, true)}<p class="muted" style="font-size:14px">${text}</p></div>
      <a class="btn primary" href="/boss">${down ? 'See the boss' : 'Fight it together'}</a></div>`;
    box.hidden = false;
  };
  addEventListener('DOMContentLoaded', () => C2.ready(draw));
})();
