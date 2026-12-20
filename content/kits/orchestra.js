// content/kits/orchestra.js: a piece kit themed on an orchestra — six instruments and a podium, one per chess piece.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'orchestra-p',
    moves_like: 'p',
    name: 'Snare Drum',
    concept: 'A snare drum that marches forward one step and booms when it captures.',
    rule_idea: 'After it advances two squares, it gains a tiny cymbal that lets it capture sideways too.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f5f0e1' : '#1e1e24', rim = side === 'w' ? '#d4c9a8' : '#555566';
      var ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.fillStyle = body;
      ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.ellipse(0, 0, r * .7, r * .5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = rim;
      ctx.beginPath(); ctx.ellipse(0, -r * .35, r * .65, r * .15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, r * .35, r * .65, r * .15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = ink;
      for (var i = -2; i <= 2; i++){ ctx.beginPath(); ctx.moveTo(i * r * .12, -r * .35); ctx.lineTo(i * r * .12, r * .35); ctx.stroke(); }
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1, r * .08);
      ctx.beginPath(); ctx.moveTo(r * .5, -r * .7); ctx.lineTo(r * .2, -r * .3); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * .5, -r * .75, r * .08, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
      ctx.restore();
    }
  },
  {
    id: 'orchestra-n',
    moves_like: 'n',
    name: 'Brass Trumpet',
    concept: 'A shiny brass trumpet that leaps in an L-shape and blasts a fanfare.',
    rule_idea: 'When it lands on a new square it may force the nearest enemy piece to retreat one step.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f5e6c8' : '#2b2a33', gold = side === 'w' ? '#c9a96e' : '#e9c46a';
      var ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.fillStyle = body;
      ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.moveTo(-r * .6, 0); ctx.lineTo(r * .1, 0); ctx.lineTo(r * .3, -r * .15); ctx.lineTo(r * .5, -r * .15); ctx.lineTo(r * .5, r * .15); ctx.lineTo(r * .3, r * .15); ctx.lineTo(r * .1, 0); ctx.lineTo(-r * .6, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.moveTo(r * .3, -r * .15); ctx.quadraticCurveTo(r * .7, -r * .35, r * .75, -r * .4); ctx.quadraticCurveTo(r * .75, r * .4, r * .7, r * .35); ctx.lineTo(r * .3, r * .15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.arc(-r * .2, -r * .18, r * .06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * .18, r * .06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * .2, -r * .18, r * .06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'orchestra-b',
    moves_like: 'b',
    name: 'Concert Harp',
    concept: 'An elegant concert harp that glides diagonally and plucks a sweet note.',
    rule_idea: 'Each diagonal step it takes adds a string vibration that blocks enemies from crossing its row.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f5e6c8' : '#2b2a33', gold = side === 'w' ? '#c9a96e' : '#e9c46a';
      var ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.fillStyle = body;
      ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.rect(-r * .08, -r * .9, r * .16, r * 1.5); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * .08, -r * .9); ctx.quadraticCurveTo(-r * .5, -r * 1.1, -r * .6, -r * .7); ctx.lineTo(-r * .45, -r * .7); ctx.quadraticCurveTo(-r * .4, -r * .95, -r * .08, -r * .9); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * .08, r * .6); ctx.lineTo(r * .6, r * .6); ctx.lineTo(r * .6, -r * .5); ctx.lineTo(-r * .08, -r * .5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(0.5, r * .03);
      for (var i = 0; i < 5; i++){
        var sx = -r * .05 + i * r * .13;
        ctx.beginPath(); ctx.moveTo(sx, -r * .5); ctx.lineTo(sx, r * .6); ctx.stroke();
      }
      ctx.fillStyle = body;
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.beginPath(); ctx.moveTo(-r * .15, r * .6); ctx.lineTo(r * .7, r * .6); ctx.lineTo(r * .7, r * .75); ctx.lineTo(-r * .15, r * .75); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'orchestra-r',
    moves_like: 'r',
    name: 'Grand Piano Top',
    concept: 'A grand piano seen from above, sliding in straight lines and crushing anything in its path.',
    rule_idea: 'When it slides, the nearest white key on its path glows and cannot be captured next turn.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f5f0e1' : '#1e1e24', ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.fillStyle = body;
      ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.ellipse(0, 0, r * .85, r * .6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * .6, 0); ctx.quadraticCurveTo(0, -r * .5, r * .6, 0); ctx.stroke();
      ctx.fillStyle = side === 'w' ? '#fff' : '#ddd';
      for (var i = -4; i <= 4; i++){
        ctx.beginPath(); ctx.rect(i * r * .1 - r * .04, r * .1, r * .08, r * .4); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = side === 'w' ? '#222' : '#444';
      for (var j = -3; j <= 3; j++){
        if (j === -1 || j === 1 || j === 3) continue;
        ctx.beginPath(); ctx.rect(j * r * .14 - r * .03, r * .15, r * .06, r * .25); ctx.fill();
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1, r * .06);
      ctx.beginPath(); ctx.moveTo(0, -r * .55); ctx.lineTo(0, -r * .7); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'orchestra-q',
    moves_like: 'q',
    name: 'Violin Virtuoso',
    concept: 'A graceful violin that sweeps any number of squares in any direction like a bow across strings.',
    rule_idea: 'After it captures, it may play one extra move from its new square as an encore.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f5e6c8' : '#2b2a33', wood = side === 'w' ? '#c9a96e' : '#e9c46a';
      var ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.fillStyle = body;
      ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.moveTo(0, -r * .85); ctx.quadraticCurveTo(-r * .35, -r * .6, -r * .3, -r * .3);
      ctx.quadraticCurveTo(-r * .5, 0, -r * .3, r * .3);
      ctx.quadraticCurveTo(-r * .35, r * .6, 0, r * .85);
      ctx.quadraticCurveTo(r * .35, r * .6, r * .3, r * .3);
      ctx.quadraticCurveTo(r * .5, 0, r * .3, -r * .3);
      ctx.quadraticCurveTo(r * .35, -r * .6, 0, -r * .85); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1, r * .06);
      ctx.beginPath(); ctx.moveTo(-r * .12, -r * .15); ctx.quadraticCurveTo(-r * .18, 0, -r * .12, r * .15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * .12, -r * .15); ctx.quadraticCurveTo(r * .18, 0, r * .12, r * .15); ctx.stroke();
      ctx.fillStyle = wood;
      ctx.beginPath(); ctx.rect(-r * .06, -r * 1.15, r * .12, r * .3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * 1.2, r * .08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(0.5, r * .02);
      for (var i = -1; i <= 1; i++){
        ctx.beginPath(); ctx.moveTo(i * r * .04, -r * 1.15); ctx.lineTo(i * r * .06, r * .7); ctx.stroke();
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1, r * .04);
      ctx.beginPath(); ctx.moveTo(-r * .6, -r * .3); ctx.lineTo(r * .6, r * .3); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'orchestra-k',
    moves_like: 'k',
    name: 'Conductor Podium',
    concept: 'A conductor standing on a podium with a baton raised high — the tallest piece with a crown-like gesture.',
    rule_idea: 'It may step onto an adjacent square and then swap places with any friendly piece that shares its row or column.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f5f0e1' : '#1e1e24', ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      var accent = side === 'w' ? '#c9a96e' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.fillStyle = body;
      ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.moveTo(-r * .7, r * .7); ctx.lineTo(r * .7, r * .7); ctx.lineTo(r * .5, r * .5); ctx.lineTo(-r * .5, r * .5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * .5, r * .5); ctx.lineTo(r * .5, r * .5); ctx.lineTo(r * .35, r * .35); ctx.lineTo(-r * .35, r * .35); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.moveTo(-r * .2, r * .35); ctx.lineTo(r * .2, r * .35); ctx.lineTo(r * .15, -r * .15); ctx.lineTo(-r * .15, -r * .15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * .3, r * .15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.5, r * .08);
      ctx.beginPath(); ctx.moveTo(r * .15, -r * .1); ctx.lineTo(r * .5, -r * .85); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * .5, -r * .9, r * .08, 0, Math.PI * 2); ctx.fillStyle = accent; ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1, r * .05);
      ctx.beginPath(); ctx.moveTo(-r * .15, -r * .05); ctx.lineTo(-r * .4, r * .1); ctx.stroke();
      ctx.beginPath(); ctx.arc(-r * .45, r * .15, r * .06, 0, Math.PI * 2); ctx.fillStyle = accent; ctx.fill();
      ctx.restore();
    }
  }
]);
