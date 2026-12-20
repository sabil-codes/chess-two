// content/intros/domino-run.js: domino-like pawns topple in a wave from left to right, then stand up.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'domino-run',
    name: 'Domino Run',
    pitch: 'A wave of domino pawns topples left to right, then each one pops up to take its place on the board.',
    dur: 3,
    draw: function(ctx, k, env){
      var clamp = function(v){ return Math.max(0, Math.min(1, v)); };
      var seg = function(k, a, b){ return clamp((k - a) / (b - a)); };
      var ease = function(t){ return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
      // at k=1 we must show board(1) and every piece at scale 1, alpha 1
      if (!env.three){
        env.board(clamp(k * 3));
        env.pieces.forEach(function(q, i){
          var col = q.x;
          var waveStart = .2 + col / 8 * .5;
          var waveEnd = waveStart + .1;
          var standStart = waveEnd;
          var standEnd = standStart + .15;
          var toppling = seg(k, waveStart, waveEnd);
          var standing = seg(k, standStart, standEnd);
          if (toppling > 0 && toppling < 1){
            var fallAngle = toppling * 1.4;
            ctx.save();
            ctx.translate(q.x * env.U, q.y * env.U);
            ctx.rotate(fallAngle);
            ctx.globalAlpha = clamp(toppling * 2);
            env.piece(q.p, 0, 0, 1, 1);
            ctx.globalAlpha = 1;
            ctx.restore();
          }
          if (standing > 0){
            var st = ease(standing);
            var riseY = .15 * (1 - st);
            var riseScale = .6 + .4 * st;
            ctx.save();
            ctx.globalAlpha = clamp(standing * 2);
            env.piece(q.p, q.x, q.y + riseY, riseScale, 1);
            ctx.globalAlpha = 1;
            ctx.restore();
          }
        });
        // at k=1 draw everything final
        if (k >= .99){
          env.board(1);
          env.pieces.forEach(function(q){
            env.piece(q.p, q.x, q.y, 1, 1);
          });
        }
      }
      // a subtle ripple effect at the wave front, in both views
      var rippleCol = (k * 8) % 8;
      var ripple = clamp((k * 8 - Math.floor(k * 8)) * 4) * (1 - clamp((k * 8 - Math.floor(k * 8) - .25) * 4));
      if (ripple > 0){
        ctx.save();
        var rx = (rippleCol + .5) * env.U;
        var g = ctx.createRadialGradient(rx, env.U * 4, 0, rx, env.U * 4, env.U * 1.5);
        g.addColorStop(0, 'rgba(255,220,100,' + (.3 * ripple) + ')');
        g.addColorStop(1, 'rgba(255,220,100,0)');
        ctx.fillStyle = g;
        ctx.fillRect(rx - env.U * 1.5, 0, env.U * 3, env.U * env.N);
        ctx.restore();
      }
    }
  }
]);
