// The strategy guide's lessons (site/learn.html): what to say, a position, a task, and how the page knows it was solved.
// test/lessons.test.js plays every answer and every wrong try with the engine, and checks every number in the texts
// against the official rules, so a change of rules shows up there. Pieces: [type, side, x, y]; x 0-8 from the a file,
// y 0-8 from the top. The player is White.
'use strict';
(function (root, factory){
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SquarelessLessons = api;
})(typeof self !== 'undefined' ? self : this, function (){
const LESSONS = [
  { group: 'Lines and spots' },
  { id: 'width', title: 'A line has width',
    text: ['On squares, a piece is on your rook\u2019s row or it isn\u2019t. Here the question is how far off it is. A rook, bishop or queen takes whatever has its middle within 0.54 of a square of the line. Anything further out is brushed past.',
      'A king is a little easier to hit: 0.6. So before you launch, look for the piece that has drifted into the line, and before you leave a piece somewhere, look at who can draw a line close to it.'],
    pieces: [['r', 'w', 1.5, 5.5], ['n', 'b', 4, 6.2], ['n', 'b', 6.5, 5.05], ['k', 'w', 4.5, 7.5], ['k', 'b', .5, .5]],
    task: 'One black knight is in the rook\u2019s line, and the rook slides past the other. Take the one you can.', goal: { take: 2 }, answer: { i: 0, x: 6.5, y: 5.05 }, wrong: [{ i: 0, x: 3, y: 5.5 }],
    why: 'The near knight is 0.7 off the line, so the rook brushes past it. The far one is 0.45 off, so it falls.' },
  { id: 'inches', title: 'Stopping is a choice',
    text: ['A slider can stop anywhere on its line, and a few tenths decide what it looks at next. This is where most forks come from: not from the right square, but from the one stretch where two lines meet.',
      'Pick up the queen and drag slowly. The shaded area shows what it would hit from where you let go.'],
    pieces: [['q', 'w', 3.5, 7.5], ['r', 'b', .7, 6.6], ['n', 'b', 6.6, 3.7], ['k', 'w', 6.5, 7.5], ['k', 'b', 6.5, .5], ['p', 'b', 5.5, 1.5], ['p', 'b', 6.5, 1.5], ['p', 'b', 7.5, 1.5]],
    task: 'Send the queen up the board and stop where it attacks the rook and the knight at once.', goal: { fork: [1, 2] }, answer: { i: 0, x: 3.5, y: 3.75 }, wrong: [{ i: 0, x: 3.5, y: 2.5 }, { i: 0, x: 3.5, y: 5 }],
    why: 'Only a short stretch of the line sees both. A little higher or lower and one of them slips out.' },
  { id: 'screen', title: 'Screens',
    text: ['A piece blocks a line when its middle is within about half a square of it. Your screen doesn\u2019t have to sit on the line, and it can come from an angle no chess piece has.',
      'It works against you as well: a pawn that drifts half a square can close your own bishop\u2019s line.'],
    pieces: [['k', 'w', 4.5, 7.5], ['b', 'w', 1.5, 7.5], ['p', 'w', 3.5, 6.5], ['p', 'w', 5.5, 6.5], ['r', 'w', 3.5, 7.5], ['b', 'w', 5.5, 7.5], ['r', 'b', 4.5, 1.5], ['k', 'b', 6.5, .5]],
    task: 'The rook is giving check. Stop it with a bishop that your own pieces cover.', goal: { screen: 'b' }, answer: { i: 5, x: 4.5, y: 6.5 }, wrong: [{ i: 1, x: 4.5, y: 4.5 }],
    why: 'The bishop closes the line right in front of the king, where the king covers it.' },
  { group: 'Tactics' },
  { id: 'covered', title: 'Count the covers',
    text: ['A capture lands on the exact spot of the piece it takes. So whoever covered that piece can take back, always. Before you take, ask who else sees that spot.',
      'Touch any black piece to see what it covers.'],
    pieces: [['q', 'w', 3.5, 6.5], ['r', 'b', 3.5, 2.5], ['b', 'b', 6.4, 3.6], ['p', 'b', 4.5, 1.5], ['k', 'b', 6.5, .5], ['p', 'b', 5.5, 1.5], ['p', 'b', 6.5, 1.5], ['k', 'w', 1.5, 7.5]],
    task: 'The queen can take the rook or the bishop. Only one is free.', goal: { take: 2, safe: true }, answer: { i: 0, x: 6.4, y: 3.6 }, wrong: [{ i: 0, x: 3.5, y: 2.5 }],
    why: 'The pawn covers the rook. Nothing covers the bishop.' },
  { id: 'pin', title: 'Pins hold off the grid',
    text: ['A piece may not launch if that leaves its king open. Your bishop pins a knight whenever the king stands within 0.6 of the line behind it, even when nothing lines up neatly.',
      'A pinned piece can\u2019t run, so bring something cheaper to attack it.'],
    pieces: [['b', 'w', 1.5, 4.5], ['n', 'b', 3.4, 2.7], ['k', 'b', 5.5, .8], ['p', 'w', 4.5, 4.5], ['k', 'w', 6.5, 7.5], ['p', 'b', 1.5, 1.5], ['r', 'b', 7.5, .5]],
    task: 'The knight is pinned. Attack it with the pawn.', goal: { attack: 1, by: 'p' }, answer: { i: 3, x: 4.5, y: 3.5 }, wrong: [{ i: 0, x: 2.2, y: 3.8 }],
    why: 'The knight can\u2019t leave without giving up its king, so the pawn takes it next.' },
  { id: 'uncover', title: 'Uncovered attacks',
    text: ['When a piece leaves a line, whatever stood behind it wakes up. If the piece that moved also gives check, the other side has one launch and two problems.',
      'Look for your own pieces standing in front of your rooks, bishops and queen.'],
    pieces: [['r', 'w', 4.5, 7.5], ['n', 'w', 4.5, 4.5], ['q', 'b', 4.5, 1.6], ['k', 'b', 6.5, .5], ['k', 'w', 1.5, 7.5], ['p', 'b', 6.5, 1.5], ['p', 'b', 7.5, 1.5], ['p', 'w', 2.5, 6.5]],
    task: 'Jump with check, and uncover the rook\u2019s attack on the queen.', goal: { check: true, attack: 2, by: 'r' }, answer: { i: 1, x: 5.5, y: 2.5 }, wrong: [{ i: 1, x: 2.5, y: 3.5 }],
    why: 'Black has to answer the check, and the queen falls.' },
  { id: 'knight', title: 'A knight carries its offset',
    text: ['A knight always jumps the same eight ways, so a knight that stands a little off the middle lands a little off the middle. It takes any piece within 0.9 of where it lands, and it lands on that piece\u2019s exact spot.',
      'So a knight changes its offset by taking something, and then it reaches places it never could before.'],
    pieces: [['n', 'w', 3.7, 4.4], ['k', 'b', 3.9, .5], ['r', 'b', 1.5, .5], ['k', 'w', 4.5, 7.5], ['p', 'b', 5.5, 1.5], ['p', 'b', .5, 1.5]],
    task: 'Find the jump that attacks the king and the rook at once.', goal: { check: true, fork: [2] }, answer: { i: 0, x: 2.7, y: 2.4 }, wrong: [{ i: 0, x: 4.7, y: 2.4 }],
    why: 'From here the next jump reaches both. The king has to step away, and the rook is yours.' },
  { group: 'Finishing' },
  { id: 'back', title: 'The back row',
    text: ['The mates you know still work. A king behind its own pawns needs a way out, and half a square is not enough: a king steps one whole square, or nearly.',
      'Give your own king air before you need it.'],
    pieces: [['r', 'w', 3.6, 6.5], ['k', 'w', 6.5, 7.5], ['k', 'b', 6.5, .5], ['p', 'b', 5.5, 1.5], ['p', 'b', 6.5, 1.5], ['p', 'b', 7.5, 1.5]],
    task: 'Checkmate in one.', goal: { mate: true }, answer: { i: 0, x: 3.6, y: .5 }, wrong: [{ i: 0, x: 3.6, y: 1.5 }],
    why: 'The rook\u2019s line covers the whole row, and the pawns close the rest.' },
  { id: 'smother', title: 'The smothered mate',
    text: ['A king packed in by its own pieces can be mated by one knight, because nothing can be put in a knight\u2019s way. It is the oldest trick in the book and it needs no squares at all.'],
    pieces: [['n', 'w', 6.5, 3.5], ['k', 'b', 7.5, .5], ['r', 'b', 6.5, .5], ['p', 'b', 6.5, 1.5], ['p', 'b', 7.5, 1.5], ['k', 'w', 6.5, 7.5], ['q', 'b', 1.5, 4.5]],
    task: 'Checkmate in one.', goal: { mate: true }, answer: { i: 0, x: 5.5, y: 1.5 }, wrong: [{ i: 0, x: 7.5, y: 1.5 }],
    why: 'Every way out is taken by Black\u2019s own pieces.' },
  { id: 'promote', title: 'The last row starts early',
    text: ['A pawn becomes a queen as soon as it comes to rest with its middle less than 0.8 of a square from the far edge. A pawn that has drifted forward may need one push fewer than you think.'],
    pieces: [['p', 'w', 2.5, 1.75], ['k', 'w', 4.5, 5.5], ['k', 'b', 6.5, 2.5], ['r', 'b', 7.5, 7.5]],
    task: 'Make a queen.', goal: { promo: true }, answer: { i: 0, x: 2.5, y: .7 }, wrong: [{ i: 0, x: 2.5, y: 1.2 }],
    why: 'It is a queen the moment it stops.' },
  { group: 'Real time' },
  { id: 'energy', title: 'Energy is your clock',
    text: ['In real time every launch costs energy: 1 for a pawn, 1.5 for the king, 2.5 for a knight or bishop, 3 for a rook, 4 for the queen, plus 0.25 for each square travelled. You start with 4, get 0.85 a second, and can hold 10.',
      'Two habits follow. Never sit at 10, because every second there throws energy away. And never sit near 0, because then you can\u2019t answer. A queen across the board costs almost seven seconds of waiting.',
      'A review of a real-time game shows both players\u2019 energy the whole way, and how long each sat full.'] },
  { id: 'tempo', title: 'Launch second and you may lose the piece',
    text: ['When two enemy pieces meet in the air, the one that launched later is lost and the first one stops where it is. So don\u2019t throw a piece into a line that something is already flying along.',
      'A piece that lands needs 1.6 seconds before it can go again. That is the moment to hit it, and the moment to have a second piece covering it. When you do lose one, you get 4 energy back, enough to strike straight away with almost anything.'] },
  { id: 'check', title: 'Check is a countdown',
    text: ['In real time a check slows the game to 0.3 of its speed and gives the king 5 seconds. Your pieces recover at the slow speed too, so a piece that has just landed often can\u2019t help in time.',
      'So keep one piece rested near your king, and keep about 2 energy for a king step. When you attack, give the check just after your opponent has moved the pieces that could answer it.'] },
];
const list = LESSONS.filter(l => l.id);

// did the launch of piece i solve the lesson? g: the game after it came to rest, was: which pieces were alive before
function judge(R, l, g, i, was, type){
  const t = l.goal, p = g.pieces[i], live = k => g.pieces[k].alive, inf = p.alive ? g.influence(p) : { attacks: [], threats: [] }, foe = g.pieces.find(q => q.type === 'k' && q.side === 'b');
  const no = text => ({ ok: false, text });
  if (t.take !== undefined && (live(t.take) || !was[t.take])) return no(l.pieces.some((q, k) => k !== t.take && q[1] === 'b' && was[k] && !live(k)) ? 'That takes the other one.' : 'It is still there.');
  if (t.safe && inf.threats.length) return no(`The ${R.NAME[inf.threats[0].type]} takes back.`);
  if (t.mate) return g.st.over === 'w' ? { ok: true } : no(g.kingThreat('b') ? 'Check, but the king gets out.' : 'Not even check.');
  if (t.promo) return p.type === 'q' ? { ok: true } : no('Not far enough: it is still a pawn.');
  if (t.check && !g.kingThreat('b')) return no('That isn\u2019t check.');
  if (t.fork){ const seen = t.fork.filter(k => inf.attacks.includes(g.pieces[k])); if (seen.length < t.fork.length) return no(seen.length ? 'From there it sees only one of them.' : 'From there it attacks neither.'); if (inf.threats.length) return no('It attacks both, but it can be taken there.'); }
  if (t.attack !== undefined){ const q = g.pieces[t.attack], by = g.pieces.filter(e => e.alive && e.side === 'w' && e.type === t.by && g.reaches(e, q.x, q.y, new Set([q]), g.rad(q), q.type === 'k')); if (!by.length) return no(`The ${R.NAME[t.by]} doesn\u2019t attack it yet.`); if (type === t.by && inf.threats.length) return no('It can be taken there.'); }
  if (t.screen){ if (type !== t.screen) return no(`That works, but use a ${R.NAME[t.screen]}.`); if (!g.influence(p).guards.length) return no('It closes the line, but nothing covers it there.'); }
  return { ok: true };
}
const position = l => ({ turn: 'w', pieces: l.pieces.map(q => [q[0], q[1], q[2], q[3], 1, q[0] === 'p' && (q[1] === 'w' ? q[3] === 6.5 : q[3] === 1.5) ? 0 : 1]) });
return { LESSONS, list, judge, position };
});
