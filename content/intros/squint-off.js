// content/intros/squint-off.js: the two kings slide to the centre and stare each other down with big cartoon
// eyes that slowly narrow into a squint; the screen shakes a little like a drum roll, a single bead of sweat
// drops, then everyone snaps into place.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'squint-off',
    name: 'Squint-Off',
    pitch: 'The two kings slide to the centre and stare each other down with cartoon eyes that narrow into a squint, a bead of sweat drops, then everyone snaps into place.',
    dur: 3,
    draw: function(ctx, k, env){
      var clamp = function(v){ return Math.max(0, Math.min(1, v)); };
      var ease = function(t){ return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
      var seg = function(k, a, b){ return clamp((k - a) / (b - a)); };
      var U = env.U, S = U * env.N;

      if (!env.three){
        // Phase 1: kings slide in from opposite sides (0 -> 0.5)
        var slideIn = ease(seg(k, 0, 0.5));
        var kingSize = U * 0.7;
        var eyeSize = U * 0.18;

        // Screen shake (drum roll) during the approach
        var shakeAmt = U * 0.03 * Math.sin(k * 60) * (1 - seg(k, 0.45, 0.5));
        var shakeX = Math.sin(k * 47) * shakeAmt;
        var shakeY = Math.cos(k * 53) * shakeAmt;

        ctx.save();
        ctx.translate(shakeX, shakeY);

        // Draw board faintly during approach
        var boardAlpha = seg(k, 0, 0.3) * 0.3;
        if (boardAlpha > 0) env.board(boardAlpha);

        // Left king (white king) slides from left
        var lkX = -1.5 + 5 * slideIn;
        var lkY = 4;
        if (lkX < 7.5) {
          // Draw cartoon eyes on the king
          ctx.save();
          ctx.translate(lkX * U, lkY * U);

          // King body (simplified)
          ctx.fillStyle = '#f0e6d2';
          ctx.beginPath();
          ctx.moveTo(-kingSize * 0.25, kingSize * 0.5);
          ctx.lineTo(-kingSize * 0.35, -kingSize * 0.1);
          ctx.lineTo(-kingSize * 0.2, -kingSize * 0.3);
          ctx.lineTo(0, -kingSize * 0.5);
          ctx.lineTo(kingSize * 0.2, -kingSize * 0.3);
          ctx.lineTo(kingSize * 0.35, -kingSize * 0.1);
          ctx.lineTo(kingSize * 0.25, kingSize * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#333';
          ctx.lineWidth = U * 0.02;
          ctx.stroke();

          // Cartoon eyes - big and round at start, narrowing to squint
          var eyeSpread = 0.12;
          var eyeOpen = 1 - ease(seg(k, 0.1, 0.45)); // 1 at start, 0 at squint
          var eyeY = -kingSize * 0.12;

          for (var side = -1; side <= 1; side += 2){
            var ex = side * eyeSize * eyeSpread * 1.5;

            // Eye white
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.ellipse(ex, eyeY, eyeSize * (0.8 + 0.2 * eyeOpen), eyeSize * eyeOpen, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#222';
            ctx.lineWidth = U * 0.015;
            ctx.stroke();

            // Pupil
            if (eyeOpen > 0.1) {
              ctx.fillStyle = '#222';
              ctx.beginPath();
              ctx.arc(ex + side * eyeSize * 0.1, eyeY, eyeSize * 0.3 * eyeOpen, 0, Math.PI * 2);
              ctx.fill();
            }

            // Eyelid (squeezing down for squint)
            if (eyeOpen < 1) {
              ctx.fillStyle = '#f0e6d2';
              ctx.beginPath();
              ctx.ellipse(ex, eyeY - eyeSize * 0.5 * (1 - eyeOpen), eyeSize * 0.9, eyeSize * 0.7 * (1 - eyeOpen), 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          ctx.restore();
        }

        // Right king (black king) slides from right
        var rkX = 9.5 - 5 * slideIn;
        var rkY = 4;
        if (rkX > 0.5) {
          ctx.save();
          ctx.translate(rkX * U, rkY * U);

          // King body
          ctx.fillStyle = '#2a2a2a';
          ctx.beginPath();
          ctx.moveTo(-kingSize * 0.25, kingSize * 0.5);
          ctx.lineTo(-kingSize * 0.35, -kingSize * 0.1);
          ctx.lineTo(-kingSize * 0.2, -kingSize * 0.3);
          ctx.lineTo(0, -kingSize * 0.5);
          ctx.lineTo(kingSize * 0.2, -kingSize * 0.3);
          ctx.lineTo(kingSize * 0.35, -kingSize * 0.1);
          ctx.lineTo(kingSize * 0.25, kingSize * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#111';
          ctx.lineWidth = U * 0.02;
          ctx.stroke();

          // Cartoon eyes
          var eyeY = -kingSize * 0.12;
          for (var side2 = -1; side2 <= 1; side2 += 2){
            var ex2 = side2 * eyeSize * eyeSpread * 1.5;

            // Eye white
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.ellipse(ex2, eyeY, eyeSize * (0.8 + 0.2 * eyeOpen), eyeSize * eyeOpen, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#222';
            ctx.lineWidth = U * 0.015;
            ctx.stroke();

            // Pupil
            if (eyeOpen > 0.1) {
              ctx.fillStyle = '#222';
              ctx.beginPath();
              ctx.arc(ex2 + side2 * eyeSize * 0.1, eyeY, eyeSize * 0.3 * eyeOpen, 0, Math.PI * 2);
              ctx.fill();
            }

            // Eyelid
            if (eyeOpen < 1) {
              ctx.fillStyle = '#2a2a2a';
              ctx.beginPath();
              ctx.ellipse(ex2, eyeY - eyeSize * 0.5 * (1 - eyeOpen), eyeSize * 0.9, eyeSize * 0.7 * (1 - eyeOpen), 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          ctx.restore();
        }

        // Sweat bead drops (appears at k=0.3, drops at k=0.4-0.6)
        var sweatAppear = seg(k, 0.25, 0.35);
        var sweatDrop = seg(k, 0.35, 0.6);
        if (sweatAppear > 0 && sweatDrop > 0) {
          var sweatX = (lkX + rkX) / 2 * U;
          var sweatY = (3.5 - 1.5 * ease(sweatDrop)) * U;
          var sweatAlpha = clamp(sweatAppear * (1 - seg(k, 0.55, 0.65)));
          ctx.save();
          ctx.globalAlpha = sweatAlpha;
          ctx.fillStyle = '#88ccff';
          ctx.beginPath();
          ctx.arc(sweatX, sweatY, U * 0.06, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#5599cc';
          ctx.lineWidth = U * 0.01;
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();

        // Phase 2: snap to full board and pieces (0.5 -> 1)
        var snap = ease(seg(k, 0.5, 1));
        if (snap > 0) {
          env.board(snap);
          env.pieces.forEach(function(q, i){
            var t = ease(seg(k, 0.5 + 0.4 * i / env.pieces.length, 1));
            if (t > 0) env.piece(q.p, q.x, q.y, t, t);
          });
        }
      } else {
        // 3D view: draw only effects
        var shakeAmt3 = U * 0.03 * Math.sin(k * 60) * (1 - seg(k, 0.45, 0.5));
        var shakeX3 = Math.sin(k * 47) * shakeAmt3;
        var shakeY3 = Math.cos(k * 53) * shakeAmt3;

        ctx.save();
        ctx.translate(shakeX3, shakeY3);

        // Effect glow during the stare-down
        var glowAlpha = seg(k, 0.1, 0.45) * (1 - seg(k, 0.5, 0.6));
        if (glowAlpha > 0) {
          var g = ctx.createRadialGradient(S / 2, S / 2, U, S / 2, S / 2, U * 4);
          g.addColorStop(0, 'rgba(255,255,200,' + (0.3 * glowAlpha) + ')');
          g.addColorStop(1, 'rgba(255,255,200,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, S, S);
        }

        // Sweat bead in 3D
        var sweatAppear = seg(k, 0.25, 0.35);
        var sweatDrop = seg(k, 0.35, 0.6);
        if (sweatAppear > 0 && sweatDrop > 0) {
          var sweatX3 = S / 2;
          var sweatY3 = (S / 2 - 1.5 * ease(sweatDrop) * U);
          var sweatAlpha3 = clamp(sweatAppear * (1 - seg(k, 0.55, 0.65)));
          ctx.save();
          ctx.globalAlpha = sweatAlpha3;
          ctx.fillStyle = '#88ccff';
          ctx.beginPath();
          ctx.arc(sweatX3, sweatY3, U * 0.06, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.restore();
      }
    }
  }
]);
