// content/intros/spotlight-duel.js: two spotlights sweep in from opposite corners, land on the kings,
// then the lights come up and every piece pops into place.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'spotlight-duel',
    name: 'Spotlight Duel',
    pitch: 'The stage goes dark, two spotlights sweep in from opposite corners and land on the two kings, a dramatic pause, then the lights come up on the whole board and every piece pops into place.',
    dur: 3.5,
    draw: function(ctx, k, env){
      var clamp = function(v){ return Math.max(0, Math.min(1, v)); };
      var U = env.U, S = U * env.N;
      // Kings are at (4, 7) white side and (4, 0) black side
      var wk = {x: 4, y: 7}, bk = {x: 4, y: 0};

      // Phase 1 (0 -> 0.4): spotlights sweep in from opposite corners to the kings
      var sweepT = clamp(k / 0.4);
      // White spotlight starts from top-left corner, sweeps to white king
      var wsx = (1 - sweepT) * 0 + sweepT * wk.x;
      var wsy = (1 - sweepT) * 0 + sweepT * wk.y;
      // Black spotlight starts from bottom-right corner, sweeps to black king
      var bsx = (1 - sweepT) * 7 + sweepT * bk.x;
      var bsy = (1 - sweepT) * 7 + sweepT * bk.y;

      // Phase 2 (0.4 -> 0.6): dramatic pause, spotlights pulse on the kings
      var pauseT = clamp((k - 0.4) / 0.2);
      var pulse = 0.8 + 0.2 * Math.sin(pauseT * Math.PI * 3);

      // Phase 3 (0.6 -> 1.0): lights come up, pieces pop in
      var lightT = clamp((k - 0.6) / 0.4);
      var lightEase = lightT * lightT * (3 - 2 * lightT); // smoothstep

      // Overall darkness: 1 at start, 0 at end
      var darkness = 1 - lightEase;

      if (!env.three){
        // Draw the board with increasing alpha as lights come up
        env.board(lightEase);

        // Draw pieces popping in during phase 3
        // All pieces finish pop-in by k=1 (lightT=1)
        env.pieces.forEach(function(q){
          var rowDelay = 0.15 * Math.abs(q.y - 3.5) / 3.5;
          var popT = clamp((lightT - 0.05 - rowDelay) / 0.55);
          if (popT > 0){
            var popScale = 0.3 + 0.7 * popT;
            var popAlpha = clamp(popT * 3);
            env.piece(q.p, q.x, q.y, popScale, popAlpha);
          }
        });
      }

      // Draw spotlights in both views (effects only, but still draw them)
      var spotAlpha = clamp(k / 0.3);
      if (spotAlpha > 0){
        ctx.save();
        // White spotlight
        var wg = ctx.createRadialGradient(wsx * U, wsy * U, U * 0.1, wsx * U, wsy * U, U * 2.2);
        wg.addColorStop(0, 'rgba(255,245,220,' + (0.5 * spotAlpha * pulse) + ')');
        wg.addColorStop(0.5, 'rgba(255,245,220,' + (0.2 * spotAlpha * pulse) + ')');
        wg.addColorStop(1, 'rgba(255,245,220,0)');
        ctx.fillStyle = wg;
        ctx.fillRect(0, 0, S, S);

        // Black spotlight (cooler tone)
        var bg = ctx.createRadialGradient(bsx * U, bsy * U, U * 0.1, bsx * U, bsy * U, U * 2.2);
        bg.addColorStop(0, 'rgba(200,210,255,' + (0.5 * spotAlpha * pulse) + ')');
        bg.addColorStop(0.5, 'rgba(200,210,255,' + (0.2 * spotAlpha * pulse) + ')');
        bg.addColorStop(1, 'rgba(200,210,255,0)');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, S, S);

        // Darkness overlay (gets lighter as lightT progresses)
        if (darkness > 0){
          ctx.fillStyle = 'rgba(0,0,0,' + darkness * 0.95 + ')';
          ctx.fillRect(0, 0, S, S);
        }
        ctx.restore();
      }
    }
  }
]);
