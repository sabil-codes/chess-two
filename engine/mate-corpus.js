// Standard chess checkmates and their Squareless Chess analogues: each piece stands at the centre of its square.
// Used by engine/mates.test.js and tools/mate-probe.js. Every entry is mate in ordinary chess with the
// side to move (`mated`) checkmated. `expect` says what Squareless Chess must say: 'mate' unless listed as an exception.
(function (root, factory){
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ChessTwoMates = api;
})(typeof self !== 'undefined' ? self : this, function (){
"use strict";
const MATES = [
  {id:'scholars', name:'Scholar\u2019s mate', fen:'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b'},
  {id:'fools', name:'Fool\u2019s mate', fen:'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w'},
  {id:'legal', name:'L\u00e9gal\u2019s mate', fen:'rn1q1bnr/ppp1kB1p/3p2p1/3NN3/4P3/8/PPPP1PPP/R1BbK2R b'},
  {id:'back-rank', name:'Back-rank mate', fen:'R5k1/5ppp/8/8/8/8/5PPP/6K1 b'},
  {id:'smothered', name:'Smothered mate', fen:'6rk/5Npp/8/8/8/8/8/6K1 b'},
  {id:'anastasia', name:'Anastasia\u2019s mate', fen:'8/4N1pk/8/7R/8/8/8/6K1 b'},
  {id:'arabian', name:'Arabian mate', fen:'7k/7R/5N2/8/8/8/8/6K1 b'},
  {id:'boden', name:'Boden\u2019s mate', fen:'2kr4/3p4/B7/8/5B2/8/8/6K1 b'},
  {id:'damiano', name:'Damiano\u2019s mate', fen:'5rk1/7Q/6P1/8/8/8/8/6K1 b'},
  {id:'epaulette', name:'Epaulette mate', fen:'3rkr2/8/4Q3/8/8/8/8/4K3 b'},
  {id:'queen-corner', name:'Queen and king: corner', fen:'k7/1Q6/2K5/8/8/8/8/8 b'},
  {id:'queen-edge', name:'Queen and king: edge', fen:'4k3/4Q3/4K3/8/8/8/8/8 b'},
  {id:'ladder', name:'Ladder mate (two rooks)', fen:'R5k1/1R6/8/8/8/8/8/6K1 b'},
  {id:'rook-corner', name:'Rook and king: corner', fen:'k6R/8/1K6/8/8/8/8/8 b'},
  {id:'rook-edge', name:'Rook and king: edge', fen:'R3k3/8/4K3/8/8/8/8/8 b'},
  {id:'two-bishops', name:'Two bishops: corner', fen:'7k/5K2/5BB1/8/8/8/8/8 b'},
  {id:'back-rank-q', name:'Back-rank mate, queenside', fen:'1k1R4/ppp5/8/8/8/8/8/7K b'},
  
];
// files a..h -> x 0.5..7.5, ranks 8..1 -> y 0.5..7.5 (white at the bottom)
function parse(fen){
  const [board, turn] = fen.split(' ');
  const out = [];
  board.split('/').forEach((row, r) => {
    let f = 0;
    for (const ch of row){
      if (/\d/.test(ch)){ f += +ch; continue; }
      const side = ch === ch.toUpperCase() ? 'w' : 'b', type = ch.toLowerCase();
      const y = r+.5, rank = 8-r;
      // pawns on their start rank keep the first push; everything else counts as moved (no castling)
      const moved = !(type === 'p' && ((side === 'w' && rank === 2) || (side === 'b' && rank === 7)));
      out.push({type, side, x:f+.5, y, moved});
      f++;
    }
  });
  return {pieces:out, turn};
}
// Puts a corpus position on game g (turn mode): the mated side is to move.
function load(g, fen){
  const {pieces, turn} = parse(fen);
  g.pieces.length = 0;
  for (const p of pieces){ g.add(p.type, p.side, p.x, p.y); g.pieces[g.pieces.length-1].moved = p.moved; }
  g.st.turn = turn; g.st.phase = 'aim'; g.st.over = null; g.st.left = 1;
  return turn;
}
return {MATES, parse, load};
});
