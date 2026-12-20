// content/kits/cafe.js: a Paris cafe piece kit with six pieces themed around a cafe.
// A kit file holds exactly 6 pieces, one for each chess piece (moves_like p n b r q k). Each piece draws itself with
// Canvas 2D only: draw(ctx, x, y, r, side) paints a piece centred on (x, y) with radius r (keep everything within
// 1.6 r of the centre), for side 'w' (white) or 'b' (black). Always pair ctx.save() with ctx.restore().
// rule_idea is a fun idea for how the piece could move one day; for now it moves exactly like moves_like.
// Copy the wrapper lines as they are: Node and the browser both load the file.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'cafe-p',
    moves_like: 'p',
    name: 'Sugar Cube',
    concept: 'A tiny sugar cube that dissolves into the board one square at a time.',
    rule_idea: 'After capturing, it leaves a sweet trail that blocks the captured piece from returning.',
    draw: function(ctx, x, y, r, side){
      var fill = side === 'w' ? '#f0ece3' : '#2e2e2e', stroke = side === 'w' ? '#c4b89a' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = stroke;
      // small cube shape
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.rect(-r * .45, -r * .4, r * .9, r * .8); ctx.fill(); ctx.stroke();
      // subtle shading lines
      ctx.strokeStyle = side === 'w' ? '#ddd5c4' : '#444';
      ctx.beginPath(); ctx.moveTo(-r * .2, -r * .4); ctx.lineTo(-r * .2, r * .4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * .2, -r * .4); ctx.lineTo(r * .2, r * .4); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'cafe-n',
    moves_like: 'n',
    name: 'Croissant',
    concept: 'A flaky crescent-shaped pastry that leaps over obstacles like a knight.',
    rule_idea: 'It can jump over one piece, but lands with a crumb that mildly annoys whoever was sitting there.',
    draw: function(ctx, x, y, r, side){
      var fill = side === 'w' ? '#f5deb3' : '#3d2b1f', stroke = side === 'w' ? '#d4a76a' : '#e9c46a',
          shading = side === 'w' ? '#e8c88a' : '#6b4423';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = stroke;
      // crescent body
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(0, 0, r * .7, Math.PI * .15, Math.PI * .85);
      ctx.quadraticCurveTo(r * .3, r * .15, 0, r * .55);
      ctx.quadraticCurveTo(-r * .3, r * .15, -r * .7, 0);
      ctx.quadraticCurveTo(-r * .3, -r * .15, 0, -r * .55);
      ctx.quadraticCurveTo(r * .3, -r * .15, r * .7, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // flaky lines
      ctx.strokeStyle = shading;
      ctx.beginPath(); ctx.moveTo(-r * .3, -r * .15); ctx.quadraticCurveTo(0, -r * .4, r * .3, -r * .15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * .25, r * .05); ctx.quadraticCurveTo(0, -r * .1, r * .25, r * .05); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'cafe-b',
    moves_like: 'b',
    name: 'Espresso Cup',
    concept: 'A tiny espresso cup that slides diagonally across the board, always on a dark square.',
    rule_idea: 'It moves twice as fast on dark squares but gets dizzy on light ones.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f4f0e8' : '#1a1a1a', ink = side === 'w' ? '#5c4033' : '#e9c46a',
          gold = side === 'w' ? '#d4a76a' : '#c9956b';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      // cup body
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.moveTo(-r * .55, -r * .2); ctx.lineTo(-r * .4, r * .45);
      ctx.quadraticCurveTo(0, r * .55, r * .4, r * .45); ctx.lineTo(r * .55, -r * .2); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // rim
      ctx.beginPath(); ctx.ellipse(0, -r * .2, r * .55, r * .15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // coffee
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(0, -r * .2, r * .45, r * .1, 0, 0, Math.PI * 2); ctx.fill();
      // handle
      ctx.strokeStyle = gold;
      ctx.beginPath(); ctx.arc(r * .65, r * .05, r * .25, -Math.PI * .5, Math.PI * .5); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'cafe-r',
    moves_like: 'r',
    name: 'Teapot Tower',
    concept: 'A sturdy teapot that rolls in straight lines and pours on anything in its way.',
    rule_idea: 'It can pour tea on any piece sharing a row or column, temporarily freezing them.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f4efe4' : '#2b2a33', ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      // pot
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(0, r * .15, r * .78, r * .62, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // lid and knob
      ctx.beginPath(); ctx.ellipse(0, -r * .45, r * .42, r * .14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(0, -r * .66, r * .12, 0, Math.PI * 2); ctx.fill();
      // spout and handle
      ctx.beginPath(); ctx.moveTo(r * .7, r * .05); ctx.quadraticCurveTo(r * 1.15, -r * .1, r * 1.2, -r * .45); ctx.stroke();
      ctx.beginPath(); ctx.arc(-r * .82, r * .12, r * .3, Math.PI * .5, Math.PI * 1.5); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'cafe-q',
    moves_like: 'q',
    name: 'Cake Stand',
    concept: 'An elegant tiered cake stand that glides anywhere on the board like a queen.',
    rule_idea: 'It can serve cake to any piece in its line of sight, boosting their morale.',
    draw: function(ctx, x, y, r, side){
      var metal = side === 'w' ? '#e8e8e8' : '#333', gold = side === 'w' ? '#d4a76a' : '#c9956b';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = gold;
      // base
      ctx.fillStyle = metal;
      ctx.beginPath(); ctx.ellipse(0, r * .5, r * .6, r * .12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // pillar
      ctx.beginPath(); ctx.rect(-r * .12, -r * .1, r * .24, r * .6); ctx.fill(); ctx.stroke();
      // middle plate
      ctx.beginPath(); ctx.ellipse(0, -r * .1, r * .45, r * .1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // top plate
      ctx.beginPath(); ctx.ellipse(0, -r * .35, r * .35, r * .08, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // cake on top
      ctx.fillStyle = side === 'w' ? '#f5d6c8' : '#4a3728';
      ctx.beginPath(); ctx.rect(-r * .2, -r * .55, r * .4, r * .2); ctx.fill(); ctx.stroke();
      // cherry on top
      ctx.fillStyle = '#c0392b';
      ctx.beginPath(); ctx.arc(0, -r * .6, r * .08, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  },
  {
    id: 'cafe-k',
    moves_like: 'k',
    name: 'Chandelier Crown',
    concept: 'A towering chandelier centrepiece with a crown-like top, the tallest piece on the board.',
    rule_idea: 'It can shine a light on any adjacent square, revealing hidden movement possibilities.',
    draw: function(ctx, x, y, r, side){
      var metal = side === 'w' ? '#e8e0d0' : '#222', gold = side === 'w' ? '#d4a76a' : '#e9c46a',
          crystal = side === 'w' ? '#dce6f0' : '#556';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = gold;
      // base
      ctx.fillStyle = metal;
      ctx.beginPath(); ctx.ellipse(0, r * .5, r * .55, r * .1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // pillar
      ctx.beginPath(); ctx.rect(-r * .08, -r * .15, r * .16, r * .65); ctx.fill(); ctx.stroke();
      // first tier
      ctx.beginPath(); ctx.ellipse(0, -r * .15, r * .4, r * .08, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // arms with crystals
      ctx.strokeStyle = gold;
      var armY = -r * .35;
      for (var i = -1; i <= 1; i += 2) {
        ctx.beginPath(); ctx.moveTo(i * r * .08, armY);
        ctx.quadraticCurveTo(i * r * .35, armY - r * .15, i * r * .45, armY - r * .05);
        ctx.stroke();
        // crystal
        ctx.fillStyle = crystal;
        ctx.beginPath(); ctx.arc(i * r * .45, armY - r * .05, r * .07, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // top tier
      ctx.beginPath(); ctx.ellipse(0, -r * .45, r * .3, r * .06, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // crown top
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.moveTo(-r * .25, -r * .55);
      ctx.lineTo(-r * .2, -r * .72); ctx.lineTo(-r * .08, -r * .6);
      ctx.lineTo(0, -r * .78); ctx.lineTo(r * .08, -r * .6);
      ctx.lineTo(r * .2, -r * .72); ctx.lineTo(r * .25, -r * .55);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // crystal on crown
      ctx.fillStyle = crystal;
      ctx.beginPath(); ctx.arc(0, -r * .7, r * .06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
]);
