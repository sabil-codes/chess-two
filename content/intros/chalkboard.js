// content/intros/chalkboard.js: a dark chalkboard fills with scribbled arrows and squiggles of theory,
// chalk outlines of each piece are sketched in their places, then they fill in as the real pieces
// while the chalk dust fades.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'chalkboard',
    name: 'Chalkboard Theory',
    pitch: 'A chalkboard covered in theory scribbles sketches in piece outlines before they snap to life.',
    dur: 3.5,
    draw: function(ctx, k, env){
      var clamp = function(v){ return Math.max(0, Math.min(1, v)); };
      var seg = function(k, a, b){ return clamp((k - a) / (b - a)); };
      var ease = function(t){ return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

      if (env.three){
        // 3D view: only draw chalk dust effects
        var dust = seg(k, .6, .95);
        if (dust > 0){
          ctx.save();
          for (var i = 0; i < 40; i++){
            var hx = ((i * 137.508) % env.N) * env.U;
            var hy = ((i * 97.31) % env.N) * env.U;
            var hs = env.U * (.05 + .15 * dust);
            ctx.fillStyle = 'rgba(255,255,255,' + (.3 * dust * (1 - dust)) + ')';
            ctx.beginPath();
            ctx.arc(hx + Math.sin(k * 10 + i) * env.U * .3, hy + Math.cos(k * 8 + i) * env.U * .3, hs, 0, 6.28);
            ctx.fill();
          }
          ctx.restore();
        }
        return;
      }

      var U = env.U, S = U * env.N;

      // Phase 1 (0 -> 0.3): chalkboard appears with dark background
      var boardAlpha = ease(seg(k, 0, .25));
      ctx.save();
      ctx.fillStyle = 'rgba(30,45,30,' + boardAlpha + ')';
      ctx.fillRect(0, 0, S, S);
      ctx.restore();

      // Phase 2 (0.15 -> 0.5): scribbled arrows and squiggles of theory appear
      var theoryAlpha = ease(seg(k, .15, .5));
      if (theoryAlpha > 0){
        ctx.save();
        ctx.strokeStyle = 'rgba(220,220,210,' + (.6 * theoryAlpha) + ')';
        ctx.lineWidth = U * .04;
        ctx.lineCap = 'round';

        // Draw various theory scribbles: arrows, squiggles, circles
        for (var s = 0; s < 30; s++){
          var sx = ((s * 137.508) % 6 + 1) * U;
          var sy = ((s * 97.31) % 6 + 1) * U;
          var sp = seg(k, .15 + s * .008, .5);
          if (sp <= 0) continue;
          var da = theoryAlpha * sp;

          ctx.save();
          ctx.globalAlpha = da;
          ctx.beginPath();
          if (s % 3 === 0){
            // arrow
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + U * (.5 + (s % 3) * .3), sy - U * .3);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(sx + U * (.5 + (s % 3) * .3) - U * .15, sy - U * .3 + U * .1);
            ctx.lineTo(sx + U * (.5 + (s % 3) * .3), sy - U * .3);
            ctx.lineTo(sx + U * (.5 + (s % 3) * .3) - U * .15, sy - U * .3 - U * .1);
            ctx.stroke();
          } else if (s % 3 === 1){
            // squiggle
            for (var w = 0; w < 5; w++){
              var wt = w / 5;
              ctx.lineTo(sx + wt * U * .6, sy + Math.sin(wt * Math.PI * 3 + s) * U * .2);
            }
            ctx.stroke();
          } else {
            // circle or fraction-like mark
            ctx.arc(sx, sy, U * (.1 + (s % 4) * .05), 0, 6.28);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(sx - U * .05, sy);
            ctx.lineTo(sx + U * .05, sy);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.restore();
      }

      // Phase 3 (0.4 -> 0.75): chalk outlines of pieces sketched in their places
      var outlineStart = .4;
      var outlineEnd = .75;
      var outlineAlpha = ease(seg(k, outlineStart, outlineEnd));
      if (outlineAlpha > 0){
        ctx.save();
        ctx.strokeStyle = 'rgba(220,220,210,' + (.5 * outlineAlpha) + ')';
        ctx.lineWidth = U * .06;
        ctx.setLineDash([U * .08, U * .06]);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        env.pieces.forEach(function(q, i){
          var pt = seg(k, outlineStart + i * .008, outlineEnd);
          if (pt <= 0) return;
          var oa = outlineAlpha * pt;
          ctx.save();
          ctx.globalAlpha = oa;
          // Draw a chalk outline around each piece position
          ctx.beginPath();
          ctx.arc(q.x * U, q.y * U, U * .35, 0, 6.28);
          ctx.stroke();
          ctx.restore();
        });
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Phase 4 (0.6 -> 0.9): pieces fill in as real pieces
      var pieceAlpha = ease(seg(k, .6, .9));
      if (pieceAlpha > 0){
        env.board(pieceAlpha);
        env.pieces.forEach(function(q, i){
          var pt = seg(k, .6 + i * .006, .9);
          if (pt > 0) env.piece(q.p, q.x, q.y, .5 + .5 * ease(pt), pt);
        });
      }

      // Phase 5 (0.8 -> 1.0): chalk dust fades out, chalkboard background fades
      var dustFade = seg(k, .8, .95);
      if (dustFade > 0){
        ctx.save();
        ctx.fillStyle = 'rgba(30,45,30,' + (1 - dustFade) + ')';
        ctx.fillRect(0, 0, S, S);
        ctx.restore();

        // dust particles
        for (var d = 0; d < 25; d++){
          var dx = ((d * 137.508) % env.N) * U + Math.sin(k * 15 + d) * U * .5;
          var dy = ((d * 97.31) % env.N) * U + Math.cos(k * 12 + d) * U * .5;
          var ds = env.U * (.03 + .08 * dustFade);
          ctx.fillStyle = 'rgba(220,220,210,' + (.4 * dustFade * (1 - dustFade)) + ')';
          ctx.beginPath();
          ctx.arc(dx, dy, ds, 0, 6.28);
          ctx.fill();
        }
      }

      // Ensure at k=1 everything is fully visible
      if (k >= 1){
        ctx.save();
        env.board(1);
        env.pieces.forEach(function(q){
          env.piece(q.p, q.x, q.y, 1, 1);
        });
        ctx.restore();
      }
    }
  }
]);
