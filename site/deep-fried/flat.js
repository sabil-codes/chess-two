// site/deep-fried/flat.js: the board for low graphics and for browsers without WebGL. One 2D canvas, the site's own flat
// pieces (kits.js), marks for the mobs with their names, and no 3D, no fighters and no frying. The rules are the same.
// window.DFFlat.create(canvas, D, R) -> { on(ev), update(dt), draw(), pick(px, py) -> {x, y}, setAim(a), setHover(p) }
;(function (root) {
  'use strict';
  const LOOK = { dino: ['#b98c58', '#8a5f38'], ice: ['#bfe0ec', '#8fbfd4'], medieval: ['#7d5632', '#4c321c'], modern: ['#34344e', '#22223a'], heat: ['#40205e', '#241238'] };
  const MARK = { raptor: 'V', trex: 'T', ptero: 'P', saber: 'S', mammoth: 'M', witch: 'W', knight: 'K', peasant: 'Y', grey: 'A', ufo: 'U', drone: 'D', scooter: 'B' };
  function create(cv, D, R) {
    const g = cv.getContext('2d'), F = {}, notes = [], marks = []; let aim = null, hover = null, W = 1, H = 1, S = 1, X0 = 0, Y0 = 0; const flip = D.side === 'b';
    const px = (x, y) => flip ? [X0 + (8 - x) * S, Y0 + (8 - y) * S] : [X0 + x * S, Y0 + y * S];
    F.size = (w, h, dpr) => { cv.width = w * dpr; cv.height = h * dpr; W = w; H = h; F.dpr = dpr; S = Math.min(w, h) / 8.8; X0 = (w - S * 8) / 2; Y0 = (h - S * 8) / 2; };
    F.pick = (x, y) => { const a = (x - X0) / S, b = (y - Y0) / S; return flip ? { x: 8 - a, y: 8 - b } : { x: a, y: b }; };
    F.at = px; F.setAim = a => { aim = a; }; F.setHover = p => { hover = p; };
    const say = (t, x, y, c) => { notes.push({ t, x, y, c: c || '#fff', a: 1.4 }); if (notes.length > 6) notes.shift(); };
    F.on = e => { if (e.type === 'capture') say('taken', e.p.x, e.p.y, '#ffb090'); if (e.type === 'impact') marks.push({ x: e.x, y: e.y, r: e.r || .4, a: .6 }); if (e.type === 'spell') say(e.kind, e.p.x, e.p.y, '#c0ffb0'); if (e.type === 'mobdie') say('+' + 50 * e.m.K.hp, e.m.x, e.m.y, '#ffe080'); if (e.type === 'abduct') say('abducted', e.p.x, e.p.y, '#a0ffc0'); };
    F.update = dt => { for (const l of [notes, marks]) for (let i = l.length - 1; i >= 0; i--) if ((l[i].a -= dt) <= 0) l.splice(i, 1); };
    const ring = (x, y, r, c, w) => { const [a, b] = px(x, y); g.strokeStyle = c; g.lineWidth = w || 2; g.beginPath(); g.arc(a, b, r * S, 0, 7); g.stroke(); };
    F.draw = () => {
      g.setTransform(F.dpr, 0, 0, F.dpr, 0, 0); g.clearRect(0, 0, W, H); const L = LOOK[(R.ERAS[Math.max(0, D.era)] || {}).id]; g.fillStyle = L[1]; g.fillRect(X0 - S * .3, Y0 - S * .3, S * 8.6, S * 8.6); g.fillStyle = L[0]; g.fillRect(X0, Y0, S * 8, S * 8);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (D.ctf) for (const s of ['w', 'b']) { const f = D.ctf[s], p = f.by || f, [a, b] = px(p.x, p.y); g.fillStyle = s === 'w' ? '#ffd24a' : '#a050ff'; g.fillRect(a - 2, b - S * .7, 4, S * .7); g.fillRect(a, b - S * .7, S * .45, S * .3); if (!f.by) ring(f.x, f.y, .6, g.fillStyle); }
      const p0 = aim && aim.p; if (p0) { ring(p0.x, p0.y, .5, '#ffe060', 3); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; for (const c of D.G.candidates(p0)) { const [a, b] = px(p0.x, p0.y), [d, e] = px(c.ex, c.ey); g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); } const m = aim.a; if (m) { const c = m.valid === false ? '#ff5040' : m.caps.length ? '#ff9040' : '#80ffb0', [a, b] = px(p0.x, p0.y), [d, e] = px(m.ex, m.ey); g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); ring(m.ex, m.ey, .42, c, 3); } }
      for (const p of D.G.pieces) { if (!p.alive) continue; const [x, y] = px(p.x, p.y); root.ChessTwoKits.drawKitPiece(g, p, x, y - p.h * S * .4, S * .36 * (p.df.tiny ? .6 : 1), 'classic', { hit: false, ready: false }); if (p === hover) ring(p.x, p.y, .46, '#fff');
        const t = p.df.frog ? 'frog' : p.df.sleep ? 'asleep' : ''; if (t) { g.font = `600 ${S * .2}px "Chakra Petch",sans-serif`; g.fillStyle = '#103010'; g.fillText(t, x, y + S * .42); } if (p.df.hp < p.df.max) { g.fillStyle = '#d02020'; g.fillRect(x - S * .3, y + S * .45, S * .6 * (1 - p.df.hp / p.df.max), 3); }
        if (D.bounty[p.side] === p) { ring(p.x, p.y, .5, '#ffd040', 3); g.font = `700 ${S * .19}px "Chakra Petch",sans-serif`; g.fillStyle = '#3a2000'; g.fillText('$' + p.df.bounty, x, y - S * .52); } }
      for (const m of D.mobs) { const [x, y] = px(m.x, m.y), r = Math.max(.28, m.K.r * .8) * S; g.globalAlpha = m.state === 'die' ? .3 : 1; g.fillStyle = m.hit > .2 ? '#fff' : '#2c5c34'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#e8ffe8'; g.font = `700 ${r}px "Chakra Petch",sans-serif`; g.fillText(MARK[m.kind], x, y + 1); g.font = `600 ${S * .17}px "Chakra Petch",sans-serif`; g.fillStyle = '#081008'; { const tw = g.measureText(m.K.name).width / 2 + 4; g.fillText(m.K.name, Math.max(tw, Math.min(W - tw, x)), y + r + S * .13); }; g.globalAlpha = 1; }
      for (const s of D.shots) { const k = Math.min(1, s.t / s.eta), x = s.from.x + (s.x - s.from.x) * k, y = s.from.y + (s.y - s.from.y) * k, [a, b] = px(x, y); g.fillStyle = '#ffe060'; g.beginPath(); g.arc(a, b, S * .1, 0, 7); g.fill(); }
      for (const m of marks) ring(m.x, m.y, m.r * (1.2 - m.a), 'rgba(255,150,40,.9)', 4);
      if (D.contest && D.contest.kind === 'jfk') { const k = D.contest.t / D.contest.end, [x, y] = px(-1 + k * 10, 4); g.fillStyle = '#20242c'; g.fillRect(x - S * .8, y - S * .2, S * 1.6, S * .4); g.fillStyle = '#ffd8b0'; g.beginPath(); g.arc(x, y - S * .3, S * .2, 0, 7); g.fill(); g.fillStyle = '#5a3414'; g.fillRect(x - S * .2, y - S * .54, S * .4, S * .15); }
      const st = D.G.st; for (const s of ['w', 'b']) if (!st.over && st.check[s]) { const k = D.G.pieces.find(p => p.alive && p.type === 'k' && p.side === s); if (k) ring(k.x, k.y, .56, '#ff2020', 4); }
      if (D.duckOut) { const [x, y] = F.duck = flip ? [X0 + S * 8.2, Y0 + S * 2] : [X0 - S * .15, Y0 + S * 6]; g.font = `600 ${S * .2}px "Chakra Petch",sans-serif`; g.fillStyle = '#ffd020'; g.beginPath(); g.arc(x, y, S * .16, 0, 7); g.fill(); g.fillText('duck', x, y + S * .28); } else F.duck = null;
      g.font = `700 ${S * .26}px "Chakra Petch",sans-serif`; for (const n of notes) { const [x, y] = px(n.x, n.y); g.lineWidth = 4; g.strokeStyle = '#000'; g.strokeText(n.t, x, y - (1.4 - n.a) * S * .5 - S * .4); g.fillStyle = n.c; g.fillText(n.t, x, y - (1.4 - n.a) * S * .5 - S * .4); }
    };
    return F;
  }
  root.DFFlat = { create };
})(window);
