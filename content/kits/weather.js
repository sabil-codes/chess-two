// content/kits/weather.js: six weather-themed pieces, one per chess piece (p n b r q k).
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
    id: 'weather-p',
    moves_like: 'p',
    name: 'Raindrop',
    concept: 'A humble raindrop that marches forward one step at a time, collecting size as it goes.',
    rule_idea: 'After capturing, it leaves a puddle that slows the next piece that steps on it.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#a8d8ea' : '#1b3a4b', ink = side === 'w' ? '#067fa5' : '#7ec8e3';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      // puddle at base
      ctx.fillStyle = side === 'w' ? '#d4e6f1' : '#2c5364';
      ctx.beginPath(); ctx.ellipse(0, r * .85, r * .4, r * .12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // raindrop shape
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.2);
      ctx.bezierCurveTo(r * .5, -r * .6, r * .7, r * .1, r * .5, r * .6);
      ctx.bezierCurveTo(r * .2, r * .95, -r * .2, r * .95, -r * .5, r * .6);
      ctx.bezierCurveTo(-r * .7, r * .1, -r * .5, -r * .6, 0, -r * 1.2);
      ctx.fill(); ctx.stroke();
      // highlight
      ctx.fillStyle = side === 'w' ? '#ffffff' : '#a8d8ea';
      ctx.beginPath(); ctx.ellipse(-r * .15, -r * .25, r * .12, r * .3, -.2, 0, Math.PI * 2); ctx.fill();
      // tiny sparkle
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(r * .2, -r * .4, r * .06, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  },
  {
    id: 'weather-n',
    moves_like: 'n',
    name: 'Cloud',
    concept: 'A fluffy cloud that hops and weaves, drifting unpredictably across the board.',
    rule_idea: 'It can pass through one occupied square as if it were mist.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f8f9fa' : '#3d4f5f', ink = side === 'w' ? '#adb5bd' : '#c8d6e5';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      ctx.fillStyle = body;
      // main cloud body
      ctx.beginPath();
      ctx.arc(0, r * .2, r * .55, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * .35, r * .1, r * .4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * .35, r * .1, r * .4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -r * .2, r * .45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * .15, -r * .35, r * .3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // highlight
      ctx.fillStyle = side === 'w' ? '#ffffff' : '#8395a7';
      ctx.beginPath(); ctx.ellipse(-r * .15, -r * .15, r * .15, r * .2, .3, 0, Math.PI * 2); ctx.fill();
      // tiny rain hint
      ctx.strokeStyle = side === 'w' ? '#74b9ff' : '#8395a7';
      ctx.beginPath(); ctx.moveTo(r * .45, r * .55); ctx.lineTo(r * .45, r * .75); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * .55, r * .5); ctx.lineTo(r * .55, r * .65); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'weather-b',
    moves_like: 'b',
    name: 'Lightning Bolt',
    concept: 'A crackling lightning bolt that strikes diagonally with a flash of dramatic flair.',
    rule_idea: 'When it moves, it may choose to stop on any square along its diagonal path.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#fff9c4' : '#f9ca24', ink = side === 'w' ? '#e67e22' : '#f6e58d';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      ctx.fillStyle = body;
      // lightning bolt shape
      ctx.beginPath();
      ctx.moveTo(r * .15, -r * 1.3);
      ctx.lineTo(-r * .25, -r * .1);
      ctx.lineTo(r * .05, -r * .1);
      ctx.lineTo(-r * .15, r * 1.3);
      ctx.lineTo(r * .25, r * .1);
      ctx.lineTo(-r * .05, r * .1);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // glow effect
      ctx.fillStyle = side === 'w' ? '#ffffff' : '#fff9c4';
      ctx.beginPath(); ctx.arc(r * .05, -r * .3, r * .08, 0, Math.PI * 2); ctx.fill();
      // small secondary sparks
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(-r * .4, -r * .6, r * .06, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * .4, r * .5, r * .06, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  },
  {
    id: 'weather-r',
    moves_like: 'r',
    name: 'Snowflake',
    concept: 'A crystalline snowflake that slides along straight lines, gathering icy elegance.',
    rule_idea: 'It can slide any distance but always stops at the same colour square it started on.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#e8f4f8' : '#576574', ink = side === 'w' ? '#8395a7' : '#c8d6e5';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      ctx.fillStyle = body;
      // snowflake center dot
      ctx.beginPath(); ctx.arc(0, 0, r * .12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // six arms
      var arm = function(angle){
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r * 1.1);
        ctx.stroke();
        // small branches
        ctx.beginPath();
        ctx.moveTo(0, -r * .6);
        ctx.lineTo(r * .25, -r * .85);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -r * .6);
        ctx.lineTo(-r * .25, -r * .85);
        ctx.stroke();
        ctx.restore();
      };
      for (var i = 0; i < 6; i++) arm(i * Math.PI / 3);
      ctx.restore();
    }
  },
  {
    id: 'weather-q',
    moves_like: 'q',
    name: 'Sun',
    concept: 'A radiant sun that beams in every direction, warming the board with generous power.',
    rule_idea: 'It may make a second move in the same direction after the first, like a double-ray.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#fff9c4' : '#2c2c54', ink = side === 'w' ? '#f39c12' : '#f1c40f';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      ctx.fillStyle = body;
      // sun body
      ctx.beginPath(); ctx.arc(0, 0, r * .5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // sun rays
      ctx.strokeStyle = ink;
      for (var i = 0; i < 8; i++){
        var angle = i * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * r * .55, Math.sin(angle) * r * .55);
        ctx.lineTo(Math.cos(angle) * r * 1.15, Math.sin(angle) * r * 1.15);
        ctx.stroke();
      }
      // face-like highlight
      ctx.fillStyle = side === 'w' ? '#ffffff' : '#fff9c4';
      ctx.beginPath(); ctx.arc(-r * .12, -r * .1, r * .08, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * .12, -r * .1, r * .08, 0, Math.PI * 2); ctx.fill();
      // smile
      ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.arc(0, -r * .05, r * .15, .1, Math.PI - .1); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'weather-k',
    moves_like: 'k',
    name: 'Rainbow Storm',
    concept: 'A majestic storm crowned with a rainbow, the tallest piece on the weather board.',
    rule_idea: 'It may take one step in any direction, then choose to swap places with a friendly piece.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#dfe6e9' : '#2d3436', ink = side === 'w' ? '#636e72' : '#b2bec3';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      ctx.fillStyle = body;
      // storm cloud base
      ctx.beginPath();
      ctx.arc(0, r * .15, r * .55, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * .3, r * .1, r * .4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * .3, r * .1, r * .4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // crown on top
      var crownColors = side === 'w' ? ['#e74c3c','#f39c12','#2ecc71','#3498db','#9b59b6'] : ['#c0392b','#d68910','#1e8449','#2874a6','#7d3c98'];
      for (var i = 0; i < 5; i++){
        var cx = -r * .35 + i * r * .175;
        ctx.fillStyle = crownColors[i];
        ctx.beginPath();
        ctx.moveTo(cx, -r * .2);
        ctx.lineTo(cx + r * .087, -r * .2);
        ctx.lineTo(cx + r * .043, -r * .55);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      // crown base
      ctx.fillStyle = side === 'w' ? '#f1c40f' : '#f39c12';
      ctx.beginPath(); ctx.ellipse(0, -r * .2, r * .42, r * .08, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // rainbow arc below crown
      ctx.strokeStyle = side === 'w' ? '#e74c3c' : '#c0392b';
      ctx.lineWidth = Math.max(1, r * .08);
      ctx.beginPath();
      ctx.arc(0, -r * .45, r * .6, Math.PI * .85, Math.PI * .15, true);
      ctx.stroke();
      ctx.strokeStyle = side === 'w' ? '#f39c12' : '#d68910';
      ctx.beginPath();
      ctx.arc(0, -r * .45, r * .52, Math.PI * .85, Math.PI * .15, true);
      ctx.stroke();
      ctx.strokeStyle = side === 'w' ? '#2ecc71' : '#1e8449';
      ctx.beginPath();
      ctx.arc(0, -r * .45, r * .44, Math.PI * .85, Math.PI * .15, true);
      ctx.stroke();
      ctx.restore();
    }
  }
]);
