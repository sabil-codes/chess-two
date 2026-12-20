// content/intros/_example.js: the format for a game-start intro (the checker skips files that start with _).
// One intro per file; its id is the file name. draw(ctx, k, env) is called every frame with k going 0 -> 1 over dur
// seconds. env is the same as in site/intros.js:
//   env.U pixels per board unit, env.N = 8 (the board is N x N units, (0, 0) top left)
//   env.pieces = [{p, x, y}] the pieces and where they stand, in board units
//   env.piece(p, x, y, scale, alpha) draws a piece; env.board(alpha) draws the board
//   env.three is true in the 3D view: then draw effects only, never env.board or env.piece
// At k = 1 the intro must show env.board(1) and every piece exactly in place: env.piece(q.p, q.x, q.y, 1, 1).
// Canvas 2D only. Pair every ctx.save() with ctx.restore(). Copy the wrapper lines as they are.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: '_example',
    name: 'Fade In',
    pitch: 'The board fades up, then the pieces drop in from slightly above, row by row.',
    dur: 2,
    draw: function(ctx, k, env){
      var clamp = function(v){ return Math.max(0, Math.min(1, v)); };
      if (!env.three){
        env.board(clamp(k * 3));
        env.pieces.forEach(function(q, i){
          var t = clamp((k - .3 - .4 * (7 - Math.floor(q.y)) / 8) / .3);
          if (t > 0) env.piece(q.p, q.x, q.y - .4 * (1 - t), .6 + .4 * t, t);
        });
      }
      // a soft flash over everything at the end, in both views
      var f = clamp((k - .85) / .15) * clamp((1 - k) / .15 + .0001);
      if (f > 0){
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,' + (.25 * f) + ')';
        ctx.fillRect(0, 0, env.U * env.N, env.U * env.N);
        ctx.restore();
      }
    }
  }
]);
