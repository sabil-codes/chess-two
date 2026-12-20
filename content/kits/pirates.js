// content/kits/pirates.js: a pirate-themed piece kit.
;(function(root, list){
  if (typeof module === 'object' && module.exports) module.exports = list;
  else (root.ChessTwoContent = root.ChessTwoContent || []).push(list);
})(typeof globalThis !== 'undefined' ? globalThis : this, [
  {
    id: 'pirates-p',
    moves_like: 'p',
    name: 'Barrel',
    concept: 'A stout wooden barrel that rolls forward one square at a time, sturdy and unpretentious.',
    rule_idea: 'After it captures, it can roll sideways one more square like a drunken sailor.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#f0e6d0' : '#3a2f1e', ink = side === 'w' ? '#8b6914' : '#d4a843';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, r * .05, r * .65, r * .55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.ellipse(0, -r * .25, r * .63, r * .06, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, r * .3, r * .63, r * .06, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -r * .4, r * .4, r * .12, 0, 0, Math.PI * 2);
      ctx.fillStyle = side === 'w' ? '#d4c4a0' : '#2b2215';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'pirates-n',
    moves_like: 'n',
    name: 'Parrot',
    concept: 'A feisty tropical parrot that leaps in L-shapes and squawks at the opposition.',
    rule_idea: 'When it jumps over a piece, the jumped piece must salute.',
    draw: function(ctx, x, y, r, side){
      var body = side === 'w' ? '#2e8b57' : '#1a3320', belly = side === 'w' ? '#ffd700' : '#4a3f10',
          ink = side === 'w' ? '#2b2a33' : '#e9c46a', beak = '#ff8c00';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, r * .1, r * .4, r * .5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = belly;
      ctx.beginPath();
      ctx.ellipse(0, r * .15, r * .25, r * .3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(0, -r * .4, r * .3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = side === 'w' ? '#fff' : '#ffe';
      ctx.beginPath();
      ctx.arc(r * .08, -r * .42, r * .08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(r * .08, -r * .42, r * .04, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = beak;
      ctx.beginPath();
      ctx.moveTo(r * .25, -r * .38);
      ctx.lineTo(r * .55, -r * .32);
      ctx.lineTo(r * .25, -r * .25);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = side === 'w' ? '#3aa06a' : '#25472c';
      ctx.beginPath();
      ctx.ellipse(-r * .2, r * .05, r * .3, r * .35, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = beak;
      ctx.lineWidth = Math.max(1.2, r * .08);
      ctx.beginPath();
      ctx.moveTo(-r * .1, r * .55);
      ctx.lineTo(-r * .15, r * .7);
      ctx.moveTo(-r * .1, r * .55);
      ctx.lineTo(-r * .05, r * .7);
      ctx.moveTo(r * .05, r * .55);
      ctx.lineTo(r * .0, r * .7);
      ctx.moveTo(r * .05, r * .55);
      ctx.lineTo(r * .1, r * .7);
      ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'pirates-b',
    moves_like: 'b',
    name: 'Anchor',
    concept: 'A weathered ship anchor that glides diagonally across the board like a tide pulling sideways.',
    rule_idea: 'It anchors itself after a capture, and the square it lands on is blocked next turn.',
    draw: function(ctx, x, y, r, side){
      var metal = side === 'w' ? '#c0c0c0' : '#4a4a5a', ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = metal;
      ctx.beginPath();
      ctx.arc(0, -r * .6, r * .12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = metal;
      ctx.lineWidth = Math.max(2.5, r * .15);
      ctx.beginPath();
      ctx.moveTo(0, -r * .48);
      ctx.lineTo(0, r * .3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * .55, -r * .1);
      ctx.lineTo(r * .55, -r * .1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * .55, -r * .1);
      ctx.quadraticCurveTo(-r * .65, r * .25, -r * .4, r * .45);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * .55, -r * .1);
      ctx.quadraticCurveTo(r * .65, r * .25, r * .4, r * .45);
      ctx.stroke();
      ctx.fillStyle = metal;
      ctx.beginPath();
      ctx.moveTo(-r * .4, r * .45);
      ctx.lineTo(-r * .55, r * .35);
      ctx.lineTo(-r * .35, r * .3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * .4, r * .45);
      ctx.lineTo(r * .55, r * .35);
      ctx.lineTo(r * .35, r * .3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = metal;
      ctx.beginPath();
      ctx.arc(0, -r * .6, r * .06, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  },
  {
    id: 'pirates-r',
    moves_like: 'r',
    name: 'Cannon',
    concept: 'A bronze ship cannon that barrels in straight lines, booming across ranks and files.',
    rule_idea: 'After firing, it recoils two squares backward if the square behind is empty.',
    draw: function(ctx, x, y, r, side){
      var bronze = side === 'w' ? '#cd7f32' : '#5a3a1a', ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      ctx.fillStyle = bronze;
      ctx.beginPath();
      ctx.moveTo(-r * .1, r * .15);
      ctx.lineTo(-r * .5, -r * .1);
      ctx.lineTo(-r * .5, -r * .45);
      ctx.lineTo(-r * .1, -r * .2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-r * .5, -r * .275, r * .08, r * .18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-r * .1, -r * .075, r * .06, r * .18, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(0, r * .3, r * .4, r * .12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.5, r * .08);
      ctx.beginPath();
      ctx.arc(0, r * .35, r * .2, 0, Math.PI * 2);
      ctx.stroke();
      for (var i = 0; i < 4; i++) {
        var a = (Math.PI / 2) * i;
        ctx.beginPath();
        ctx.moveTo(0, r * .35);
        ctx.lineTo(Math.cos(a) * r * .2, r * .35 + Math.sin(a) * r * .2);
        ctx.stroke();
      }
      ctx.restore();
    }
  },
  {
    id: 'pirates-q',
    moves_like: 'q',
    name: 'Treasure Chest',
    concept: 'A gleaming treasure chest overflowing with gold, sliding along diagonals like a greedy crab.',
    rule_idea: 'When it captures, it steals a bonus: the captured piece cannot move the next turn.',
    draw: function(ctx, x, y, r, side){
      var wood = side === 'w' ? '#8b6914' : '#2b2215', gold = '#ffd700',
          ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      ctx.fillStyle = wood;
      ctx.beginPath();
      ctx.rect(-r * .6, -r * .1, r * 1.2, r * .7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * .6, -r * .1);
      ctx.quadraticCurveTo(0, -r * .7, r * .6, -r * .1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(1.5, r * .08);
      ctx.beginPath();
      ctx.moveTo(-r * .6, -r * .1);
      ctx.lineTo(r * .6, -r * .1);
      ctx.stroke();
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.rect(-r * .08, -r * .1, r * .16, r * .15);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1, r * .06);
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(0, 0, r * .03, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(1.5, r * .08);
      ctx.beginPath();
      ctx.moveTo(-r * .55, r * .05);
      ctx.lineTo(r * .55, r * .05);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * .55, r * .35);
      ctx.lineTo(r * .55, r * .35);
      ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: 'pirates-k',
    moves_like: 'k',
    name: "Captain's Wheel",
    concept: 'A captain\'s ship wheel topped with a tricorn hat, steering the fleet diagonally, straight, and everywhere.',
    rule_idea: 'It can choose which way to turn after every move: pick any direction, including diagonals.',
    draw: function(ctx, x, y, r, side){
      var wood = side === 'w' ? '#8b6914' : '#2b2215', gold = '#ffd700',
          ink = side === 'w' ? '#3a2e22' : '#e9c46a';
      ctx.save();
      ctx.translate(x, y);
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.strokeStyle = ink;
      ctx.fillStyle = wood;
      ctx.beginPath();
      ctx.ellipse(0, -r * .55, r * .7, r * .15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * .35, -r * .55);
      ctx.lineTo(-r * .25, -r * .85);
      ctx.lineTo(r * .25, -r * .85);
      ctx.lineTo(r * .35, -r * .55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = gold;
      ctx.lineWidth = Math.max(1.5, r * .08);
      ctx.beginPath();
      ctx.moveTo(-r * .3, -r * .6);
      ctx.lineTo(r * .3, -r * .6);
      ctx.stroke();
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(0, r * .1, r * .15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.5, r * .1);
      ctx.stroke();
      for (var i = 0; i < 8; i++) {
        var a = (Math.PI / 4) * i;
        ctx.beginPath();
        ctx.moveTo(0, r * .1);
        ctx.lineTo(Math.cos(a) * r * .55, r * .1 + Math.sin(a) * r * .55);
        ctx.stroke();
      }
      for (var i = 0; i < 8; i++) {
        var a = (Math.PI / 4) * i + Math.PI / 8;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * .55, r * .1 + Math.sin(a) * r * .55, r * .06, 0, Math.PI * 2);
        ctx.fillStyle = gold;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
]);
