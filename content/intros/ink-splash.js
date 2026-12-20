// content/intros/ink-splash.js: ink drops from center, splashes outward in a ring; each piece appears as an ink blot
// where the splash reaches it and dries into the real piece.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'ink-splash',
    name: 'Ink Splash',
    pitch: 'Ink drops on the board and each piece dries from a blot as the splash reaches it.',
    dur: 3,
    draw: function(ctx, k, env){
      var clamp = function(v){ return Math.max(0, Math.min(1, v)); };
      var ease = function(t){ return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
      var seg = function(k, a, b){ return clamp((k - a) / (b - a)); };
      var U = env.U, S = U * env.N;

      if (!env.three){
        // Board fades in quickly
        env.board(seg(k, 0, .15));

        // Ink drop falls from above center
        var dropT = seg(k, 0, .15);
        if (dropT > 0){
          var dropY = -2 + 4 * ease(dropT);
          ctx.save();
          ctx.fillStyle = 'rgba(20,20,30,' + (.8 * ease(dropT)) + ')';
          ctx.beginPath();
          ctx.ellipse(4 * U, dropY * U, U * .2, U * .35, 0, 0, 6.28);
          ctx.fill();
          ctx.restore();
        }

        // Splash ring expands outward
        var splashK = seg(k, .15, .35);
        if (splashK > 0){
          var splashR = ease(splashK) * 5.7;
          ctx.save();
          ctx.strokeStyle = 'rgba(20,20,30,' + (.6 * (1 - splashK)) + ')';
          ctx.lineWidth = U * (.15 + .2 * (1 - splashK));
          ctx.beginPath();
          ctx.arc(4 * U, 4 * U, splashR * U, 0, 6.28);
          ctx.stroke();
          ctx.restore();

          // Ink puddle growing at center
          var puddleR = ease(splashK) * U * .5;
          ctx.save();
          ctx.fillStyle = 'rgba(20,20,30,' + (.3 * splashK) + ')';
          ctx.beginPath();
          ctx.arc(4 * U, 4 * U, puddleR, 0, 6.28);
          ctx.fill();
          ctx.restore();
        }

        // Pieces appear as ink blots where splash reaches them, then dry
        env.pieces.forEach(function(q, i){
          // Distance from center normalized
          var d = Math.hypot(q.x - 4, q.y - 4) / 5.7;
          // Splash reaches this piece
          var splashArrive = .15 + .35 * d;
          var splashAtPiece = seg(k, splashArrive, splashArrive + .12);
          if (splashAtPiece > 0){
            // Ink blot phase: piece starts as a dark blot
            var blotAlpha = Math.min(1, splashAtPiece * 2);
            var blotScale = .3 + .7 * ease(splashAtPiece);
            // Blot color - dark ink
            ctx.save();
            ctx.fillStyle = 'rgba(20,20,30,' + (.9 * blotAlpha) + ')';
            ctx.beginPath();
            // Irregular blot shape
            var bx = q.x * U, by = q.y * U, br = U * .35 * blotScale;
            for (var a = 0; a < 6.28; a += .3){
              var wobble = br * (1 + .15 * Math.sin(a * 5 + i * 2.7));
              var px = bx + Math.cos(a) * wobble;
              var py = by + Math.sin(a) * wobble;
              if (a === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Drying: transition to real piece
            var dryT = seg(k, splashArrive + .12, splashArrive + .35);
            if (dryT > 0){
              var dryEase = ease(dryT);
              ctx.save();
              ctx.globalAlpha = dryEase;
              env.piece(q.p, q.x, q.y, .4 + .6 * dryEase, dryEase);
              ctx.restore();
              // Fade out the blot as it dries
              var blotFade = 1 - dryT;
              if (blotFade > 0){
                ctx.save();
                ctx.globalAlpha = blotFade * .7;
                ctx.fillStyle = 'rgba(20,20,30,' + (.9 * blotAlpha) + ')';
                ctx.beginPath();
                ctx.arc(bx, by, br * 1.05, 0, 6.28);
                ctx.fill();
                ctx.restore();
              }
            }
          }
        });

        // Splash splash-back particles (small ink drops flying outward)
        if (splashK > 0 && splashK < 1){
          ctx.save();
          for (var p = 0; p < 20; p++){
            var angle = (p / 20) * 6.28 + p * .5;
            var speed = 1.5 + (p % 3) * .5;
            var dist = ease(splashK) * 6 * speed;
            var px = (4 + Math.cos(angle) * dist) * U;
            var py = (4 + Math.sin(angle) * dist) * U;
            var size = U * (.03 + .02 * (1 - splashK));
            ctx.fillStyle = 'rgba(20,20,30,' + (.5 * (1 - splashK)) + ')';
            ctx.beginPath();
            ctx.arc(px, py, size, 0, 6.28);
            ctx.fill();
          }
          ctx.restore();
        }
      } else {
        // 3D view: only draw effects
        // Ink drop
        var dropT = seg(k, 0, .15);
        if (dropT > 0){
          ctx.save();
          ctx.fillStyle = 'rgba(60,40,20,' + (.8 * ease(dropT)) + ')';
          ctx.beginPath();
          ctx.arc(4 * U, (-2 + 4 * ease(dropT)) * U, U * .25, 0, 6.28);
          ctx.fill();
          ctx.restore();
        }

        // Splash ring
        var splashK = seg(k, .15, .35);
        if (splashK > 0){
          var splashR = ease(splashK) * 5.7;
          ctx.save();
          ctx.strokeStyle = 'rgba(60,40,20,' + (.5 * (1 - splashK)) + ')';
          ctx.lineWidth = U * (.1 + .15 * (1 - splashK));
          ctx.beginPath();
          ctx.arc(4 * U, 4 * U, splashR * U, 0, 6.28);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }
]);
