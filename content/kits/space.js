// content/kits/space.js: a piece kit themed on space travel.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'space-p',
    moves_like: 'p',
    name: 'Little Satellite',
    concept: 'A tiny satellite with a body and two solar-panel wings, zipping along on its own orbit.',
    rule_idea: 'It can hop one square diagonally forward, like it is dodging space debris.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f0f0f0' : '#222233', panel = side === 'w' ? '#a0c4ff' : '#5577aa';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = side === 'w' ? '#333' : '#ccc';
      // body
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.rect(-r * .2, -r * .15, r * .4, r * .35); ctx.fill(); ctx.stroke();
      // antenna
      ctx.beginPath(); ctx.moveTo(0, -r * .15); ctx.lineTo(0, -r * .55); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * .55, r * .06, 0, Math.PI * 2); ctx.fill();
      // left panel
      ctx.fillStyle = panel;
      ctx.beginPath(); ctx.rect(-r * .7, -r * .12, r * .45, r * .24); ctx.fill(); ctx.stroke();
      // right panel
      ctx.beginPath(); ctx.rect(r * .25, -r * .12, r * .45, r * .24); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'space-n',
    moves_like: 'n',
    name: 'Rocket Rider',
    concept: 'A pint-sized rocket with fins and a flame, leaping in an L-shape across the board.',
    rule_idea: 'It can jump over any piece, but only lands on squares the size of a parking spot.',
    draw: function(ctx, x, y, r, side){
      var hull = side === 'w' ? '#e8e8e8' : '#333344', fin = side === 'w' ? '#ff6b6b' : '#aa4444';
      var flame = side === 'w' ? '#ffaa00' : '#ff6600', stripe = side === 'w' ? '#4488cc' : '#6699bb';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = side === 'w' ? '#333' : '#ccc';
      // flame
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-r * .15, r * .15);
      ctx.quadraticCurveTo(0, r * .65, r * .15, r * .15);
      ctx.closePath(); ctx.fill();
      // body
      ctx.fillStyle = hull;
      ctx.beginPath(); ctx.ellipse(0, 0, r * .22, r * .55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // stripe
      ctx.fillStyle = stripe;
      ctx.fillRect(-r * .22, -r * .1, r * .44, r * .12);
      // nose cone
      ctx.fillStyle = fin;
      ctx.beginPath();
      ctx.moveTo(-r * .22, -r * .4);
      ctx.lineTo(0, -r * .75);
      ctx.lineTo(r * .22, -r * .4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // fins
      ctx.fillStyle = fin;
      ctx.beginPath(); ctx.moveTo(-r * .22, r * .15); ctx.lineTo(-r * .45, r * .45); ctx.lineTo(-r * .18, r * .25); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * .22, r * .15); ctx.lineTo(r * .45, r * .45); ctx.lineTo(r * .18, r * .25); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'space-b',
    moves_like: 'b',
    name: 'Ringed Planet',
    concept: 'A round planet with a graceful ring around its equator, sliding diagonally through the cosmos.',
    rule_idea: 'It leaves a tiny ring trail behind it that other pieces cannot step on.',
    draw: function(ctx, x, y, r, side){
      var planet = side === 'w' ? '#7ec8e3' : '#2a4466', ring = side === 'w' ? '#f0c040' : '#aa8830';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = side === 'w' ? '#333' : '#ccc';
      // planet
      ctx.fillStyle = planet;
      ctx.beginPath(); ctx.arc(0, 0, r * .5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // ring behind (top half, drawn first so planet covers it)
      ctx.strokeStyle = ring;
      ctx.beginPath(); ctx.ellipse(0, 0, r * .95, r * .22, 0, Math.PI, 2 * Math.PI); ctx.stroke();
      // ring front (bottom half)
      ctx.beginPath(); ctx.ellipse(0, 0, r * .95, r * .22, 0, 0, Math.PI); ctx.stroke();
      // surface detail
      ctx.strokeStyle = side === 'w' ? '#5aa0c0' : '#1a3355';
      ctx.beginPath(); ctx.ellipse(0, -r * .1, r * .48, r * .08, -0.15, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'space-r',
    moves_like: 'r',
    name: 'Space Station',
    concept: 'A modular station with solar panels and docking ports, guarding straight lines in orbit.',
    rule_idea: 'When it captures, it docks with the captured piece and gets a tiny bonus.',
    draw: function(ctx, x, y, r, side){
      var core = side === 'w' ? '#d0d0d0' : '#444455', panel = side === 'w' ? '#88bbdd' : '#556688';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = side === 'w' ? '#333' : '#ccc';
      // central module
      ctx.fillStyle = core;
      ctx.beginPath(); ctx.ellipse(0, 0, r * .22, r * .45, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // top cap
      ctx.beginPath(); ctx.ellipse(0, -r * .42, r * .22, r * .1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // bottom cap
      ctx.beginPath(); ctx.ellipse(0, r * .42, r * .22, r * .1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // solar panel arms
      ctx.strokeStyle = core;
      ctx.beginPath(); ctx.moveTo(-r * .22, 0); ctx.lineTo(-r * .75, -r * .05); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * .22, 0); ctx.lineTo(r * .75, -r * .05); ctx.stroke();
      // solar panels
      ctx.fillStyle = panel;
      ctx.beginPath(); ctx.rect(-r * .8, -r * .2, r * .35, r * .25); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.rect(r * .45, -r * .2, r * .35, r * .25); ctx.fill(); ctx.stroke();
      // docking ports
      ctx.fillStyle = side === 'w' ? '#ff8866' : '#884433';
      ctx.beginPath(); ctx.arc(-r * .75, -r * .05, r * .06, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * .75, -r * .05, r * .06, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  },
  {
    id: 'space-q',
    moves_like: 'q',
    name: 'Comet Queen',
    concept: 'A blazing comet with a glowing head and a sweeping tail, ruling every direction with flair.',
    rule_idea: 'Its tail sweeps one extra square behind it after any move, like a cosmic ribbon.',
    draw: function(ctx, x, y, r, side){
      var head = side === 'w' ? '#ffffff' : '#88aacc', tail = side === 'w' ? '#88ccff' : '#4466aa';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = side === 'w' ? '#333' : '#ccc';
      // tail (sweeping curve)
      ctx.strokeStyle = tail;
      ctx.lineWidth = Math.max(2, r * .15);
      ctx.beginPath();
      ctx.moveTo(r * .3, -r * .3);
      ctx.quadraticCurveTo(r * .6, -r * .1, r * .9, r * .2);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.5, r * .1);
      // head
      ctx.fillStyle = head;
      ctx.beginPath(); ctx.arc(0, 0, r * .4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // glow
      ctx.fillStyle = tail;
      ctx.globalAlpha = 0.3;
      ctx.beginPath(); ctx.arc(0, 0, r * .55, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      // nucleus detail
      ctx.fillStyle = side === 'w' ? '#aaddff' : '#3355aa';
      ctx.beginPath(); ctx.arc(r * .08, -r * .08, r * .12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  },
  {
    id: 'space-k',
    moves_like: 'k',
    name: 'Solar King',
    concept: 'A radiant sun with a crown-like corona of flares, the tallest and most dazzling piece on the board.',
    rule_idea: 'Its corona extends one extra square in every direction, like a gentle but mighty gravitational pull.',
    draw: function(ctx, x, y, r, side){
      var sun = side === 'w' ? '#ffe066' : '#ffaa00', flare = side === 'w' ? '#ffcc00' : '#dd8800';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = side === 'w' ? '#cc8800' : '#ffcc44';
      // corona flares (crown-like)
      ctx.fillStyle = flare;
      var angles = [0, 45, 90, 135, 180, 225, 270, 315];
      angles.forEach(function(a){
        var rad = a * Math.PI / 180;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * r * .35, Math.sin(rad) * r * .35);
        ctx.lineTo(Math.cos(rad - .15) * r * .65, Math.sin(rad - .15) * r * .65);
        ctx.lineTo(Math.cos(rad + .15) * r * .65, Math.sin(rad + .15) * r * .65);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      });
      // main body
      ctx.fillStyle = sun;
      ctx.beginPath(); ctx.arc(0, 0, r * .42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // surface detail
      ctx.strokeStyle = side === 'w' ? '#ffbb33' : '#cc7700';
      ctx.beginPath(); ctx.arc(r * .1, r * .05, r * .12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-r * .12, -r * .1, r * .08, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
]);
