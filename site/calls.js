// The words on the board: check, checkmate, a promotion, a capture streak, how a game ended. Used by the game page
// (chess-two/index.html) and the pages that show live games (site/watch-view.js).
//
// One rule: a call sits in the half of the board of the player it is about, as the viewer sees the board, always upright,
// and says who is in check or who won. So White's check is in White's half: at the bottom for White, at the top for Black.
//   const L = SquarelessCalls.create();
//   L.add(SquarelessCalls.check('b', who));  L.step(dt);  L.draw(ctx, view);  L.drop('b', 'check');  L.clear();
//   who:  {me: 'w' | 'b' | null, names: {w, b}}   me: the side of the person looking (null: two players on one screen, or watching)
//   view: {U, bottom: 'w' | 'b', kings: [{x, y}], spot(y) -> {y, k}, still}
//         U: pixels per square. bottom: the side shown at the bottom. kings: squares to keep clear, x and y as the viewer
//         sees them. spot (3D): where a row is on the screen and how large things are there. still: no movement.
// The making of a call is plain data, so test/calls.test.js reads it without a page.
;(function(root, make){
  const M = make();
  if (typeof module === 'object' && module.exports) module.exports = M; else root.SquarelessCalls = M;
})(typeof window !== 'undefined' ? window : globalThis, () => {
  'use strict';
  const COLOR = { w: 'White', b: 'Black' }, foe = s => s === 'w' ? 'b' : 'w';
  const RANK = { streak: 1, promote: 2, check: 3, end: 4 }, LIFE = { streak: 1.1, promote: 1.5, check: 1.6, end: 2.6 };
  const TONE = { check: '#ff6a55', end: '#f1c96a', promote: '#f1c96a', streak: '#f2eee2' };

  // ---------- the words ----------
  const nameOf = (s, who) => who && who.names && who.names[s] || COLOR[s];
  const mine = (s, who) => !!who && who.me === s;
  const poss = (s, who) => { if (mine(s, who)) return 'Your'; const n = nameOf(s, who); return n + (/s$/i.test(n) ? '\u2019' : '\u2019s'); };
  const wins = (s, who) => mine(s, who) ? 'You win' : nameOf(s, who) + ' wins';
  // side: whose king is in check
  const check = (side, who) => ({ kind: 'check', side, text: 'Check', sub: poss(side, who) + ' king is in check' });
  const promote = (side, who, piece) => ({ kind: 'promote', side, text: 'Promoted', sub: poss(side, who) + ' pawn is a ' + (piece || 'queen') + ' now' });
  // side: who is taking, n: how many in a row. One capture needs no words: the board shows it.
  const streak = (side, n, who) => n < 2 ? null : { kind: 'streak', side, text: ['Double', 'Triple', 'Rampage'][Math.min(3, n - 1) - 1],
    sub: (mine(side, who) ? 'You' : nameOf(side, who)) + ' took ' + n + ' in a row' };
  // the real-time race to save a king; t: seconds left
  const race = (side, t, who) => ({ kind: 'race', side, text: 'Check', sub: (mine(side, who) ? 'Save your king' : nameOf(side, who) + ' must escape') + '  ' + Math.max(0, t).toFixed(1) + ' s' });
  // how a game ended, from the engine's winner ('w', 'b' or 'draw') and reason. It is about the side that lost.
  function end(winner, reason, who){
    if (winner !== 'w' && winner !== 'b') return { kind: 'end', side: null, text: 'Draw', sub: '' };
    const r = String(reason || '');
    const text = /^checkmate/i.test(r) ? 'Checkmate' : /king has been captured/i.test(r) ? 'King taken' : /ran out of time/i.test(r) ? 'Out of time' : /resigned/i.test(r) ? 'Resigned'
      : /left the game/i.test(r) ? 'Left the game' : /first move in time/i.test(r) ? 'No first move' : 'Game over';
    return { kind: 'end', side: foe(winner), text, sub: wins(winner, who) };
  }
  // The engine's short notices ("Castled"), with the side each is about: at that player's edge of the board.
  // at: {king(x, y) -> the side of the king nearest that spot, passant: side that may take or null, escaped: side or null}
  // -> {side: 'w' | 'b' | null, text}, or null when the board already says it another way
  function notice(msg, at, who){
    const t = msg.text, king = () => at.king(msg.x, msg.y);
    if (msg.side) return { side: msg.side, text: t };
    if (t === 'Check') return null; // the call says it
    const c = /^(White|Black) has no launch/.exec(t);
    if (c){ const s = c[1] === 'White' ? 'w' : 'b'; return { side: s, text: mine(s, who) ? 'You have no launch and pass' : nameOf(s, who) + ' has no launch and passes' }; }
    if (t === 'Castled') return { side: king(), text: t };
    if (/^Too slow/.test(t)) return { side: king(), text: t };
    if (t === 'Escaped!') return { side: at.escaped || null, text: t };
    if (/^En passant!/.test(t) && at.passant) return { side: at.passant, text: !who || !who.me || mine(at.passant, who) ? t : nameOf(at.passant, who) + ' can take en passant' };
    if (t === 'En passant') return { side: at.passant || null, text: t };
    return { side: null, text: t };
  }

  // ---------- where: rows from the top of the board as the viewer sees it, 0 to 8 ----------
  // In front of that player's own pieces, which is the emptiest part of their half; somewhere else in that half if a king
  // that matters stands there.
  const ROWS = [5, 7.1, 6.1];
  function row(side, bottom, kings){
    if (!side) return 4;
    const at = r => side === bottom ? r : 8 - r;
    const free = ROWS.find(r => !(kings || []).some(k => Math.abs(k.y - at(r)) < 1.05 && Math.abs(k.x - 4) < 3.1));
    return at(free === undefined ? ROWS[0] : free);
  }

  // ---------- drawing: a quiet dark plate, a chip in the player's colour, a word, and a line that says who ----------
  function plate(ctx, c, v){
    const y0 = c.row === undefined ? row(c.side, v.bottom, v.kings) : c.row, p = v.spot ? v.spot(y0) : { y: y0 * v.U, k: 1 };
    const U = v.U * p.k, big = Math.max(18, U * .52), small = Math.max(11.5, U * .235), font = '"Chakra Petch",system-ui,sans-serif';
    const fade = c.life === undefined ? 1 : Math.min(1, c.life / .3), age = c.age || 0, grow = v.still ? 1 : 1 + .22 * Math.max(0, 1 - age / .16) ** 2;
    ctx.save(); ctx.globalAlpha = fade * (v.still ? 1 : Math.min(1, .25 + age / .12));
    ctx.translate(v.U * 4, p.y); ctx.scale(grow, grow);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = `700 ${big}px ${font}`; const word = c.text.toUpperCase(); let tw = ctx.measureText(word).width || 0;
    ctx.font = `600 ${small}px ${font}`; let sw = c.sub ? ctx.measureText(c.sub).width || 0 : 0;
    const chip = c.side ? big * .5 : 0, gap = chip ? big * .32 : 0, pad = big * .55, most = v.U * 7.7;
    const w = Math.min(most, Math.max(tw + chip + gap, sw) + pad * 2), h = c.sub ? big + small * 1.55 + pad * .75 : big + pad * .8;
    ctx.beginPath(); const r = Math.min(16, h * .24); if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, r); else ctx.rect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(10,15,13,.82)'; ctx.fill();
    ctx.lineWidth = Math.max(1, U * .02); ctx.strokeStyle = 'rgba(240,236,220,.18)'; ctx.stroke();
    const ty = c.sub ? -h / 2 + pad * .42 + big * .52 : 0, room = w - pad * 1.2; let x = -Math.min(room, tw + chip + gap) / 2;
    if (chip){
      ctx.beginPath(); ctx.arc(x + chip / 2, ty - big * .03, chip / 2, 0, Math.PI * 2);
      ctx.fillStyle = c.side === 'w' ? '#f2eee2' : '#2a2521'; ctx.fill(); ctx.lineWidth = Math.max(1.5, U * .03); ctx.strokeStyle = '#c4952b'; ctx.stroke(); x += chip + gap;
    }
    ctx.font = `700 ${big}px ${font}`; ctx.fillStyle = TONE[c.kind] || TONE.check; ctx.fillText(word, x, ty, Math.max(20, room - chip - gap));
    if (c.sub){ ctx.font = `600 ${small}px ${font}`; ctx.fillStyle = '#f2eee2'; ctx.textAlign = 'center'; ctx.fillText(c.sub, 0, h / 2 - pad * .42 - small * .55, room); }
    if (c.left !== undefined){ ctx.fillStyle = TONE.check; ctx.fillRect(-w / 2 + r, h / 2 - 4, (w - 2 * r) * Math.max(0, Math.min(1, c.left)), 3); }
    ctx.restore();
  }

  // the calls on one board: at most one in each half, the weightier one wins
  function create(){
    const on = { w: null, b: null, all: null };
    return {
      add(c){ if (!c) return; const k = c.side || 'all', old = on[k]; if (old && RANK[old.kind] > RANK[c.kind]) return; if (c.kind === 'end') on.w = on.b = on.all = null; on[k] = Object.assign({ age: 0, life: LIFE[c.kind] || 1.2 }, c); },
      drop(side, kind){ const k = side || 'all'; if (on[k] && (!kind || on[k].kind === kind)) on[k] = null; },
      clear(){ on.w = on.b = on.all = null; },
      step(dt){ for (const k in on) if (on[k]){ on[k].age += dt; if ((on[k].life -= dt) <= 0) on[k] = null; } },
      get list(){ return Object.values(on).filter(Boolean); },
      draw(ctx, v){ for (const c of this.list) plate(ctx, c, v); },
    };
  }
  return { create, check, promote, streak, race, end, notice, row, plate, foe };
});
