// content/kits/_example.js: the format for a piece kit (the checker skips files that start with _).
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
    id: 'example-r',
    moves_like: 'r',
    name: 'Teapot Tower',
    concept: 'A sturdy teapot that rolls in straight lines and pours on anything in its way.',
    rule_idea: 'After it captures, the next piece that ends a move next to it is too polite to move next turn.',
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
  }
]);
