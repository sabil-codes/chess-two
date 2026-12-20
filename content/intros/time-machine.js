// content/intros/time-machine.js: the board appears as an old sepia photograph with grain and flicker,
// an old-fashioned camera flash pops, and colour floods back as the pieces settle into place.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'time-machine',
    name: 'Time Machine',
    pitch: 'The board appears as an old sepia photograph with grain and flicker, an old-fashioned camera flash pops, and colour floods back as the pieces settle into place.',
    dur: 3.5,
    draw: function(ctx, k, env){
      var clamp = function(v){ return Math.max(0, Math.min(1, v)); };
      var ease = function(t){ return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

      // Grain and flicker for sepia photo effect
      var seed = function(i){
        var x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
        return x - Math.floor(x);
      };

      if (!env.three){
        // Phase 1: Sepia photo with grain and flicker (k: 0 -> 0.6)
        var sepiaT = clamp(k / 0.6);
        var sepiaAlpha = 1 - ease(sepiaT);

        if (sepiaAlpha > 0){
          // Draw board in sepia
          ctx.save();
          ctx.fillStyle = 'rgba(112, 66, 20, ' + sepiaAlpha + ')';
          ctx.fillRect(0, 0, env.U * env.N, env.U * env.N);
          ctx.restore();

          // Draw grain
          var grainCount = 200;
          ctx.save();
          for (var g = 0; g < grainCount; g++){
            var gx = seed(g) * env.U * env.N;
            var gy = seed(g + 500) * env.U * env.N;
            var ga = seed(g + 1000) * sepiaAlpha * 0.3;
            if (ga > 0){
              ctx.fillStyle = 'rgba(0,0,0,' + ga + ')';
              ctx.fillRect(gx, gy, 1, 1);
            }
          }
          ctx.restore();

          // Flicker effect
          var flicker = seed(Math.floor(k * 30)) * 0.15 * sepiaAlpha;
          if (flicker > 0){
            ctx.save();
            ctx.fillStyle = 'rgba(255,255,255,' + flicker + ')';
            ctx.fillRect(0, 0, env.U * env.N, env.U * env.N);
            ctx.restore();
          }
        }

        // Phase 2: Camera flash (k: 0.6 -> 0.7)
        var flashT = clamp((k - 0.6) / 0.1);
        var flashBright = Math.sin(flashT * Math.PI);
        if (flashBright > 0){
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,' + flashBright + ')';
          ctx.fillRect(0, 0, env.U * env.N, env.U * env.N);
          ctx.restore();
        }

        // Phase 3: Color floods back, pieces settle (k: 0.65 -> 1)
        var colorT = clamp((k - 0.65) / 0.35);
        var colorEase = ease(colorT);

        // Draw the board with color fading in
        if (colorEase > 0){
          env.board(colorEase);
        }

        // Pieces settle in with slight overshoot
        env.pieces.forEach(function(q, i){
          var row = Math.floor(q.y);
          var rowDelay = row * 0.04;
          var pieceT = clamp((colorT - rowDelay) / 0.6);
          var pieceEase = ease(pieceT);
          if (pieceT > 0){
            var scale = 0.3 + 0.7 * pieceEase;
            var overshoot = pieceEase > 0.8 ? 1 + 0.1 * Math.sin((pieceEase - 0.8) * Math.PI / 0.2) : pieceEase;
            var alpha = clamp(pieceT * 3);
            env.piece(q.p, q.x, q.y, scale * overshoot, alpha);
          }
        });
      } else {
        // 3D mode: only effects
        // Sepia overlay with grain
        var sepiaT = clamp(k / 0.6);
        var sepiaAlpha = 1 - ease(sepiaT);
        if (sepiaAlpha > 0){
          ctx.save();
          ctx.fillStyle = 'rgba(112, 66, 20, ' + sepiaAlpha * 0.5 + ')';
          ctx.fillRect(0, 0, env.U * env.N, env.U * env.N);
          ctx.restore();

          // Grain
          var grainCount = 150;
          for (var g = 0; g < grainCount; g++){
            var gx = seed(g + 2000) * env.U * env.N;
            var gy = seed(g + 2500) * env.U * env.N;
            var ga = seed(g + 3000) * sepiaAlpha * 0.2;
            if (ga > 0){
              ctx.fillStyle = 'rgba(0,0,0,' + ga + ')';
              ctx.fillRect(gx, gy, 1, 1);
            }
          }
        }

        // Camera flash in 3D
        var flashT = clamp((k - 0.6) / 0.1);
        var flashBright = Math.sin(flashT * Math.PI);
        if (flashBright > 0){
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,' + flashBright * 0.6 + ')';
          ctx.fillRect(0, 0, env.U * env.N, env.U * env.N);
          ctx.restore();
        }

        // Color flood effect
        var colorT = clamp((k - 0.65) / 0.35);
        var colorEase = ease(colorT);
        if (colorEase > 0){
          var g = ctx.createRadialGradient(
            env.U * 4, env.U * 4, 0,
            env.U * 4, env.U * 4, env.U * 5.65
          );
          g.addColorStop(0, 'rgba(255, 220, 180, ' + colorEase * 0.4 + ')');
          g.addColorStop(1, 'rgba(255, 220, 180, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, env.U * env.N, env.U * env.N);
        }
      }
    }
  }
]);
