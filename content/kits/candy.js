// content/kits/candy.js: a piece kit of six sweet-shop pieces, one per chess piece.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'candy-p',
    moves_like: 'p',
    name: 'Gumdrop',
    concept: 'A tiny, squishy gumdrop — the smallest and simplest piece, humble and sweet.',
    rule_idea: 'When it reaches the far side, it melts and becomes any piece you lost first.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#fde2e4' : '#6b2c3b', ink = side === 'w' ? '#d4737e' : '#f4a8b8';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      // gumdrop dome
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(0, r * .1, r * .55, r * .7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // flat top
      ctx.beginPath(); ctx.ellipse(0, -r * .4, r * .45, r * .15, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
      // sparkle
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(r * .15, -r * .15, r * .06, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-r * .2, r * .2, r * .05, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  },
  {
    id: 'candy-n',
    moves_like: 'n',
    name: 'Candy Cane',
    concept: 'A striped candy cane with a hooked top — nimble on the diagonal dance floor.',
    rule_idea: 'It hops over any piece in its way and lands with a little sugar spin.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f5f5f5' : '#2a2a2a', stripe = side === 'w' ? '#e74c5e' : '#d4616e';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = side === 'w' ? '#c0392b' : '#f0c8c8';
      // cane body
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.roundRect(-r * .12, -r * .5, r * .24, r * 1.1, r * .08); ctx.fill(); ctx.stroke();
      // hook at top
      ctx.beginPath(); ctx.arc(r * .12, -r * .5, r * .2, Math.PI * 1.5, Math.PI * 2); ctx.stroke();
      // stripes
      ctx.fillStyle = stripe;
      for (var i = 0; i < 4; i++) ctx.fillRect(-r * .12, -r * .3 + i * r * .22, r * .24, r * .06);
      ctx.restore();
    }
  },
  {
    id: 'candy-b',
    moves_like: 'b',
    name: 'Lollipop',
    concept: 'A round lollipop on a stick — bright and swirly, gliding along diagonals.',
    rule_idea: 'It leaves a sticky trail: any piece that moves through its square next turn slows down.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#fde2e4' : '#4a2030', ink = side === 'w' ? '#e74c5e' : '#f0c8c8';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      // stick
      ctx.fillStyle = side === 'w' ? '#f0e6d0' : '#8a7a6a';
      ctx.beginPath(); ctx.rect(-r * .04, r * .1, r * .08, r * .85); ctx.fill(); ctx.stroke();
      // candy circle
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(0, -r * .3, r * .5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // swirl
      ctx.strokeStyle = ink;
      ctx.beginPath(); ctx.arc(0, -r * .3, r * .25, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * .15, -r * .2, r * .12, 0, Math.PI * 2); ctx.stroke();
      // highlight
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.arc(-r * .15, -r * .42, r * .08, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  },
  {
    id: 'candy-r',
    moves_like: 'r',
    name: 'Chocolate Bar',
    concept: 'A chunky chocolate bar with square segments — sturdy, straight, and reliable.',
    rule_idea: 'It can break off one square per turn to block a line of fire.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#c4956a' : '#3b2a1a', ink = side === 'w' ? '#8b5e3c' : '#e8c8a0';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      // bar body
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.rect(-r * .6, -r * .55, r * 1.2, r * 1.1); ctx.fill(); ctx.stroke();
      // grid lines
      ctx.strokeStyle = ink;
      for (var i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-r * .6, -r * .55 + i * r * .275); ctx.lineTo(r * .6, -r * .55 + i * r * .275); ctx.stroke(); }
      for (var j = 1; j < 3; j++) { ctx.beginPath(); ctx.moveTo(-r * .6 + j * r * .4, -r * .55); ctx.lineTo(-r * .6 + j * r * .4, r * .55); ctx.stroke(); }
      // shine
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(-r * .5, -r * .5, r * .3, r * .15);
      ctx.restore();
    }
  },
  {
    id: 'candy-q',
    moves_like: 'q',
    name: 'Cupcake',
    concept: 'A fancy cupcake with a swirl of frosting — the queen of the sweet table.',
    rule_idea: 'After a capture, the opponent must answer with a sweet gesture or lose a tempo.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f5e6ca' : '#3b2f1a', frosting = side === 'w' ? '#f8b4c8' : '#d4616e', ink = side === 'w' ? '#c4956a' : '#e8c8a0';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      // wrapper base
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.moveTo(-r * .5, r * .45); ctx.lineTo(r * .5, r * .45); ctx.lineTo(r * .35, -r * .1); ctx.lineTo(-r * .35, -r * .1); ctx.closePath(); ctx.fill(); ctx.stroke();
      // wrapper lines
      ctx.strokeStyle = ink;
      for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-r * .45 + i * r * .08, r * .45); ctx.lineTo(-r * .3 + i * r * .1, -r * .1); ctx.stroke(); }
      // frosting swirl
      ctx.fillStyle = frosting;
      ctx.beginPath(); ctx.arc(0, -r * .25, r * .45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * .4, r * .3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // cherry
      ctx.fillStyle = side === 'w' ? '#e74c5e' : '#f0a0a0';
      ctx.beginPath(); ctx.arc(0, -r * .65, r * .1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'candy-k',
    moves_like: 'k',
    name: 'Wedding Cake',
    concept: 'A tall tiered wedding cake with a crown-like top — the grandest piece on the board.',
    rule_idea: 'Its presence inspires nearby pieces to defend it more boldly.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f8f0e0' : '#3a3530', ink = side === 'w' ? '#c4956a' : '#e8c8a0';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      // bottom tier
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.rect(-r * .65, r * .05, r * 1.3, r * .45); ctx.fill(); ctx.stroke();
      // middle tier
      ctx.beginPath(); ctx.rect(-r * .48, -r * .3, r * 0.96, r * .35); ctx.fill(); ctx.stroke();
      // top tier
      ctx.beginPath(); ctx.rect(-r * .32, -r * .6, r * 0.64, r * .3); ctx.fill(); ctx.stroke();
      // crown top
      ctx.fillStyle = side === 'w' ? '#f0c830' : '#d4a020';
      ctx.beginPath(); ctx.moveTo(-r * .2, -r * .6); ctx.lineTo(-r * .25, -r * .85); ctx.lineTo(-r * .08, -r * .72);
      ctx.lineTo(0, -r * .9); ctx.lineTo(r * .08, -r * .72); ctx.lineTo(r * .25, -r * .85);
      ctx.lineTo(r * .2, -r * .6); ctx.closePath(); ctx.fill(); ctx.stroke();
      // decorative dots
      ctx.fillStyle = side === 'w' ? '#f8b4c8' : '#d4616e';
      ctx.beginPath(); ctx.arc(-r * .3, r * .2, r * .04, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * .3, r * .2, r * .04, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -r * .1, r * .04, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
]);
