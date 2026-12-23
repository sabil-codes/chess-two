// site/deep-fried/scenes.js: the two cutscenes of Deep Fried Chess, acted by chess pieces. "trial" is the hidden one: the
// Court of Oyer and Terminer, Salem 1692, with three choices that decide the verdict. "pundit" is a debate stream hosted by
// Dexter Fianchetto, an invented bishop who is wrong about how chess works. Both are only ever about chess pieces.
// UMD: window.DFScenes / module.exports.
//
//   const S = create(ctx)            ctx as in README.md; ctx.textOnly: lines, prompts and timing only, no Three.js
//     S.active, S.scene, S.camera, S.on(ev), S.update(dt), S.resize(aspect), S.press(0|1|2), S.skip()
//     S.line {who, text} | null      the caption      S.prompt {text, options, left} | null      S.label   the corner title
//   SCRIPT    every line of both scenes, for the tests     SFX    every sound name used
;(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DFScenes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, TAU = Math.PI * 2;

  // ================= the scripts =================
  // A step: s who speaks, x the line, c the camera (SHOTS below), a gestures {actor: pose}, do a stage direction, f a sound.
  // ask: a choice. Each option has its own steps and moves guilt; the verdict is guilty above 0. {P} is the accused.
  const EXCUSE = { n: 'I jump. That is my entire deal.', b: 'I go diagonally. It is not a ritual.', r: 'I was in a corner. I live in a corner.', q: 'I go everywhere. That is the job.', p: 'I have moved once.' };
  const TRIAL = [
    { s: 'Clerk', x: 'All rise. Pawns, this is you rising.', c: 'wide', a: { clerk: 'raise' }, f: 'gavel' },
    { s: 'Judge', x: 'The {P} is charged with witchcraft, loitering, and moving with intent.', c: 'judge', a: { judge: 'point' } },
    { s: 'Accused', x: '{EXCUSE}', c: 'accused', a: { accused: 'shrug' }, f: 'murmur' },
    { s: 'Prosecutor', x: 'Exhibit A: spectral evidence. This piece entered a pawn’s dream at 2:14 AM and took en passant.', c: 'pros', a: { pros: 'point' } },
    { s: 'Juror', x: 'It was horrible. It was also legal.', c: 'jury', a: { j0: 'hide', j1: 'raise' }, f: 'gasp' },
    { ask: 'The court admits a dream as evidence.', c: 'accused', def: 2, opts: [
      { o: 'Object: the ghost was not sworn in', g: -1, then: [
        { s: 'Judge', x: 'Sustained. The ghost may testify in person, in a manner of speaking.', c: 'judge', a: { judge: 'slam' }, f: 'gavel' },
        { s: 'Prosecutor', x: 'The ghost declines. It has a haunting at three.', c: 'pros', a: { pros: 'shrug' } }] },
      { o: 'Object: the pawn was asleep', g: 1, then: [
        { s: 'Judge', x: 'Overruled. Asleep is when a witness is most relaxed.', c: 'judge', a: { judge: 'slam' }, f: 'gavel' },
        { s: 'Accused', x: 'I was asleep too.', c: 'accused', a: { accused: 'shrug' } },
        { s: 'Judge', x: 'Then who was moving?', c: 'judgeClose', f: 'sting' }] },
      { o: 'Say nothing', g: 1, then: [
        { s: 'Prosecutor', x: 'Let the record show that the accused said nothing. That is exactly what a witch would not say.', c: 'pros', a: { pros: 'count' }, f: 'sting' }] }] },
    { s: 'Prosecutor', x: 'Exhibit B: the touch test. If the victim recovers when touched, the toucher did it.', c: 'touch', a: { pros: 'count', accused: 'reach' }, do: 'touch' },
    { s: 'Juror', x: 'I wasn’t sick.', c: 'juror', a: { j1: 'shrug' }, f: 'boop' },
    { s: 'Prosecutor', x: 'Recovered before contact. Textbook.', c: 'pros', a: { pros: 'raise' }, do: 'untouch', f: 'gasp' },
    { s: 'Clerk', x: 'Exhibit C: a frog. Chain of custody: pond, bucket, hat, judge.', c: 'frog', a: { clerk: 'read' }, f: 'ribbit' },
    { s: 'Judge', x: 'The frog was never in my hat.', c: 'judge', a: { judge: 'shrug' }, do: 'frogHat' },
    { s: 'Frog', x: 'Ribbit.', c: 'judgeClose', f: 'ribbit', d: 1.5 },
    { s: 'Duck', x: 'Quack.', c: 'duck', f: 'quack', d: 1.3 },
    { s: 'Clerk', x: 'Our expert in buoyancy says that density decides, and that it bills hourly.', c: 'duckWide', a: { clerk: 'read' } },
    { ask: 'How should the court measure the {P}?', c: 'table', do: 'bench', def: 1, opts: [
      { o: 'Weigh it against the duck', g: 0, then: [
        { s: 'Clerk', x: 'The duck weighs 1.1 kilograms. The {P} weighs 1.1 kilograms.', c: 'scale', do: 'scale', f: 'creak' },
        { s: 'Prosecutor', x: 'The same as a duck. No further questions.', c: 'pros', a: { pros: 'slam' }, do: 'unscale' },
        { s: 'Judge', x: 'The court notes that the scale is also a duck scale.', c: 'judge', a: { judge: 'shrug' }, f: 'gavel' }] },
      { o: 'Float test, with working', g: 1, then: [
        { s: 'Clerk', x: 'Displaced: 0.42 litres. Mass: 0.39 kilograms. Density: 929. Water: 1,000.', c: 'tank', do: 'tank', f: 'splash' },
        { s: 'Prosecutor', x: 'It floats. Explain that.', c: 'pros', a: { pros: 'point' } },
        { s: 'Accused', x: 'I’m wood.', c: 'tankClose' },
        { s: 'Judge', x: 'So is the jury. Careful.', c: 'judge', a: { judge: 'point' }, do: 'untank', f: 'murmur' }] },
      { o: 'Just ask the duck', g: -1, then: [
        { s: 'Duck', x: 'Quack.', c: 'duck', f: 'quack', d: 1.4 },
        { s: 'Clerk', x: 'It says the method is unsound, the sample size is one, and nobody ran a control pond.', c: 'duckWide', a: { clerk: 'read' }, do: 'untank' },
        { s: 'Prosecutor', x: 'The duck is not a member of this court.', c: 'pros', a: { pros: 'slam' }, f: 'gavel' }] }] },
    { s: 'Accused', x: 'I have stood in one spot for nine moves. I have not been thanked. What spell is that?', c: 'accusedPush', a: { accused: 'plead' } },
    { s: 'Juror', x: 'Development.', c: 'juror', d: 1.7 },
    { ask: 'Closing argument.', c: 'accused', def: 0, opts: [
      { o: 'Demand to face the ghost', g: -1, then: [
        { s: 'Clerk', x: 'The ghost has left the colony. It gave us one star.', c: 'clerk', a: { clerk: 'read' }, f: 'gasp' }] },
      { o: 'Blame the duck', g: 1, then: [
        { s: 'Duck', x: '…', c: 'duckPush', f: 'sting', d: 2.2 },
        { s: 'Clerk', x: 'The duck has retained counsel.', c: 'duckWide', a: { clerk: 'read' } },
        { s: 'Accused', x: 'I’m finished.', c: 'accused', a: { accused: 'hide' } }] },
      { o: 'Confess to chess', g: -1, then: [
        { s: 'Accused', x: 'I confess. Every move I made was legal.', c: 'accusedPush', a: { accused: 'raise' }, f: 'gasp' },
        { s: 'Prosecutor', x: 'You checked? Nobody checks.', c: 'pros', a: { pros: 'hide' } }] }] },
  ];
  const GUILTY = [
    { s: 'Judge', x: 'Guilty, by eleven votes to one duck. The sentence is newt.', c: 'judgePush', a: { judge: 'slam' }, f: 'gavel' },
    { s: 'Newt', x: 'I would like to appeal.', c: 'newt', do: 'newt', f: 'poof', d: 3 },
    { s: 'Clerk', x: 'It wears off in about a turn. The paperwork does not. Next case: the frog.', c: 'wideEnd', a: { clerk: 'read' }, f: 'ribbit' },
  ];
  const ACQUITTED = [
    { s: 'Judge', x: 'Not a witch. The court apologises in the amount of one health point.', c: 'judgePush', a: { judge: 'slam' }, f: 'gavel' },
    { s: 'Accused', x: 'I would like my nine moves back.', c: 'accused', a: { accused: 'cheer', j0: 'cheer', j1: 'cheer', j2: 'cheer' }, do: 'cheer', f: 'cheer' },
    { s: 'Clerk', x: 'Next case: the duck.', c: 'duckPush', a: { clerk: 'read' }, f: 'sting', d: 2.6 },
  ];
  const PUNDIT = [
    { s: 'Moderator', x: 'You’re watching Diagonally Speaking. Dexter Fianchetto will debate anyone who can reach this desk.', c: 'wide', a: { mod: 'raise' }, f: 'newsjingle' },
    { s: 'Dexter', x: 'Let’s say, hypothetically, for the sake of argument, that a knight wants to go forward. So why does it go two up and one over? I’m just asking questions.', c: 'dex', a: { dex: 'count' } },
    { s: 'Moderator', x: 'That’s how they move.', c: 'mod' },
    { s: 'Dexter', x: 'Is it? Seventy-two percent of knights have never completed a straight line. The other twenty-eight didn’t answer my survey.', c: 'dexScreen', a: { dex: 'point' }, do: 'chart', f: 'whoosh' },
    { s: 'Dexter', x: 'Rooks! Fifteen moves in a corner, zero output, then they castle and suddenly it’s “teamwork”.', c: 'dexClose', a: { dex: 'chop' } },
    { s: 'Moderator', x: 'I’m right here, Dexter.', c: 'modClose', a: { mod: 'slowturn' }, f: 'vinethud' },
    { s: 'Dexter', x: 'And pawns. A pawn reaches the last rank and puts “queen” on its CV. No interview. No references.', c: 'dex', a: { dex: 'count' } },
    { s: 'Caller, a pawn', x: 'Hi, long-time listener. I walked six squares under fire. That was the interview.', c: 'tv', do: 'callPawn', f: 'ring' },
    { s: 'Dexter', x: 'And who has the rook’s moves and my moves? The queen. That’s plagiarism with a hat.', c: 'dexClose', a: { dex: 'chop' } },
    { s: 'Caller, a queen', x: 'I read your moves, Dexter. It took one afternoon.', c: 'tv', do: 'callQueen', f: 'ring' },
    { s: 'Dexter', x: 'This segment is brought to you by Castle Firm, the tactical mattress. Memory foam. No memory of losing. Code BISHOPPAIR gets you half a bishop.', c: 'sponsor', a: { dex: 'present' }, do: 'mattress', f: 'cashregister' },
    { s: 'Moderator', x: 'Chat is asking why you’ve only ever stood on one colour of square.', c: 'mod', a: { mod: 'read' }, do: 'chat', f: 'chatpop' },
    { s: 'Dexter', x: 'Coincidence. Hypothetically, I could stand on the others. I’m busy.', c: 'dexPush', a: { dex: 'shrug' } },
    { s: 'Moderator', x: 'You can’t, though. Geometrically.', c: 'modClose', f: 'vinethud' },
    { s: 'Knight', x: 'Hey. Is this the straight-line guy?', c: 'knight', do: 'knight', f: 'hoofland' },
    { s: 'Dexter', x: 'You took a VERY indirect route to this desk.', c: 'two', a: { dex: 'point' } },
    { s: 'Knight', x: 'Two up, one over. You’re forked, by the way. You and the mattress.', c: 'knightClose', a: { kni: 'both' }, do: 'fork', f: 'sting' },
    { s: 'Dexter', x: 'Let’s say, hypothetically, that I’m not forked.', c: 'dexPush', a: { dex: 'chop' }, do: 'sweat' },
    { s: 'Knight', x: 'So which one are you keeping?', c: 'two', d: 2.2 },
    { s: 'Dexter', x: 'The mattress.', c: 'dexClose', d: 2.3, a: { dex: 'hide' }, f: 'sadhorn' },
    { s: 'Moderator', x: 'That’s one bishop down, live. Same desk tomorrow, same squares. He has no choice.', c: 'wideEnd', a: { mod: 'raise', kni: 'cheer' }, do: 'taken', f: 'newsjingle' },
  ];
  const CHAT = ['is this live?', 'he walked into that', 'good knight', 'that is just geometry', 'source: his own survey', 'he can only see 32 squares', 'the rook is very patient', 'here it comes', 'I had him winning this', 'strong opening, no middlegame',
    'stay calm Dexter', 'the mattress looks firm', 'forked on his own show', 'my uncle is a bishop', 'can someone castle him', 'what is a CV', 'first time watching, is he ok', 'the mug is new'];
  const HEAD = { Clerk: 'clerk', Judge: 'judge', Accused: 'accused', Prosecutor: 'pros', Juror: 'j1', Moderator: 'mod', Dexter: 'dex', Knight: 'kni', 'Caller, a pawn': 'cp', 'Caller, a queen': 'cq', Duck: 'duck', Frog: 'frog', Newt: 'newt' };
  const PNAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const SCRIPT = { trial: { steps: TRIAL, guilty: GUILTY, acquitted: ACQUITTED, excuses: EXCUSE }, pundit: { steps: PUNDIT, chat: CHAT } };
  const lines = l => l.flatMap(s => s.ask ? [{ s: '', x: s.ask }].concat(s.opts.flatMap(o => [{ s: '', x: o.o }].concat(lines(o.then)))) : [{ s: s.s, x: s.x, f: s.f }]);
  SCRIPT.lines = lines(TRIAL.concat(GUILTY, ACQUITTED, PUNDIT)).concat(Object.values(EXCUSE).map(x => ({ s: 'Accused', x })), CHAT.map(x => ({ s: 'chat', x })));
  const SFX = [...new Set(SCRIPT.lines.map(l => l.f).filter(Boolean).concat(['talk', 'prompt', 'pick', 'cut']))];
  const seconds = (s, id) => s.d || Math.max(1.5, .55 + s.x.split(/\s+/).length / (id === 'pundit' ? s.s === 'Dexter' ? 5.6 : 4.2 : 3.7));

  // camera: p from, q to (the camera drifts from one to the other over the shot), l what it looks at, f field of view at 16:9, w the part of the width a phone must keep
  const SHOTS = {
    trial: {
      wide: { p: [.6, 3.1, 7.4], q: [.3, 2.5, 5.9], l: [0, 1.35, -1.4], f: 46, w: .7 }, wideEnd: { p: [-.4, 2.3, 5.2], q: [-.8, 3.1, 7], l: [0, 1.3, -1.4], f: 46, w: .7 },
      judge: { p: [.55, 2.25, .55], q: [.4, 2.35, .2], l: [0, 2.5, -3], f: 36, w: .5 }, judgeClose: { p: [-.35, 2.75, -1.1], q: [-.3, 2.8, -1.3], l: [0, 2.85, -3], f: 38, w: .55 }, judgePush: { p: [0, 1.7, .9], q: [0, 2.3, -.9], l: [0, 2.6, -3], f: 38, w: .5 },
      accused: { p: [1.95, 1.75, 1.85], q: [2.05, 1.7, 1.6], l: [2.35, 1.4, -.3], f: 42, w: .5 }, accusedPush: { p: [2, 1.8, 2.1], q: [2.2, 1.7, 1.05], l: [2.35, 1.5, -.3], f: 42, w: .5 },
      pros: { p: [-1.05, 1.5, 1.75], q: [-1.2, 1.5, 1.45], l: [-1.75, 1.22, -.5], f: 40, w: .5 }, jury: { p: [-1.6, 1.75, 2.9], q: [-1.9, 1.7, 2.5], l: [-4, 1.05, -.35], f: 40, w: .62 }, jurySix: { p: [-2.2, 1.6, 2.4], q: [-1.6, 1.8, 3], l: [-4, 1.1, -.35], f: 42, w: .62 },
      juror: { p: [-2.35, 1.35, 1.35], q: [-2.5, 1.35, 1.15], l: [-3.75, 1.15, -.1], f: 30, w: .5 }, touch: { p: [-1.3, 1.9, 2.8], q: [-1.6, 1.7, 2.4], l: [-3.1, 1.2, -.1], f: 42, w: .62 },
      frog: { p: [.75, 1.45, 2.35], q: [.55, 1.3, 2], l: [.25, .95, .95], f: 28, w: .6 }, clerk: { p: [-.35, 1.7, .9], q: [-.5, 1.65, .5], l: [-1.05, 1.35, -1.9], f: 32, w: .5 },
      duck: { p: [1.45, 1.85, .85], q: [1.4, 1.8, .55], l: [1.05, 1.62, -1.35], f: 28, w: .5 }, duckPush: { p: [1.25, 1.8, 1.4], q: [1.1, 1.72, -.05], l: [1.05, 1.68, -1.35], f: 30, w: .5 }, duckWide: { p: [.2, 1.95, 1.7], q: [.1, 1.85, 1.35], l: [0, 1.45, -1.7], f: 40, w: .74 },
      table: { p: [.3, 2, 4.4], q: [.2, 1.9, 4], l: [.1, 1, .6], f: 42, w: .72 }, scale: { p: [-.2, 1.6, 4.1], q: [-.35, 1.5, 3.7], l: [-.75, 1.15, 1.1], f: 38, w: .7 }, tank: { p: [1.5, 1.45, 4], q: [1.35, 1.25, 3.4], l: [1.1, .95, 1], f: 36, w: .55 }, tankClose: { p: [1.25, 1.45, 2.9], q: [1.2, 1.4, 2.6], l: [1.1, 1.2, 1], f: 34, w: .55 },
      newt: { p: [2, 1.35, 1.9], q: [2.2, 1.2, 1.4], l: [2.35, 1.02, .4], f: 27, w: .55 },
    },
    pundit: {
      wide: { p: [1.2, 2.6, 6.6], q: [.5, 2.1, 5.3], l: [0, 1.45, -.6], f: 44, w: .72 }, wideEnd: { p: [-.3, 1.9, 4.8], q: [-1.2, 2.8, 6.9], l: [0, 1.35, -.6], f: 44, w: .72 },
      dex: { p: [-.35, 1.7, 2.9], q: [-.6, 1.68, 2.5], l: [-1.15, 1.43, -.1], f: 33, w: .5 }, dexClose: { p: [-1.35, 1.6, 1.9], q: [-1.25, 1.6, 1.7], l: [-1.12, 1.53, -.1], f: 36, w: .52 }, dexPush: { p: [-.7, 1.7, 2.8], q: [-1.1, 1.62, 1.5], l: [-1.13, 1.52, -.1], f: 36, w: .5 },
      dexScreen: { p: [-.1, 1.7, 3.5], q: [-.3, 1.8, 3.2], l: [-.45, 1.95, -.6], f: 40, w: .62 }, mod: { p: [.5, 1.7, 2.9], q: [.7, 1.68, 2.6], l: [1.2, 1.4, -.1], f: 33, w: .5 }, modClose: { p: [1.3, 1.75, 1.95], q: [1.25, 1.75, 1.7], l: [1.2, 1.5, -.1], f: 34, w: .55 },
      tv: { p: [2.2, 1.9, 2.6], q: [2.45, 1.9, 2.1], l: [3.35, 1.85, -.9], f: 36, w: .56 }, sponsor: { p: [-1, 1.9, 4], q: [-1.4, 1.75, 3.5], l: [-1.9, 1.45, .1], f: 42, w: .66 },
      knight: { p: [.6, 1.3, 3.8], q: [.4, 1.5, 3.3], l: [0, 2.05, 0], f: 42, w: .6 }, knightClose: { p: [.4, 1.75, 2.8], q: [.25, 1.9, 2.3], l: [.02, 2.15, 0], f: 36, w: .56 }, two: { p: [.3, 1.85, 3.9], q: [.1, 1.85, 3.6], l: [-.5, 1.72, -.05], f: 36, w: .74 },
    },
  };

  // ================= the carpenter's shop: actors and sets =================
  function shop(T, rnd) {
    const junk = [], own = x => { junk.push(x); return x; };
    const mat = (color, rough, o) => own(new T.MeshStandardMaterial(Object.assign({ color, roughness: rough === undefined ? .6 : rough }, o)));
    const mesh = (geo, m, x, y, z, up) => { const o = new T.Mesh(own(geo), m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; if (up) up.add(o); return o; };
    const box = (w, h, d) => new T.BoxGeometry(w, h, d), ball = (r, a, b) => new T.SphereGeometry(r, a || 24, b || 18), cyl = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 28), cap = (r, h) => new T.CapsuleGeometry(r, h, 6, 12);
    const lathe = (pts, n) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n || 48);
    function paint(w, h, fn, o) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h); const t = own(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (o && o.rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); } t.userData = { c, g }; return t; }
    const planks = (base, dark, n, rep) => paint(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const s = w / n;
      for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,220,170'},${rnd() * .16})`; g.fillRect(i * s, 0, s, h); g.strokeStyle = 'rgba(20,8,0,.17)'; for (let k = 0; k < 9; k++) { const x = i * s + rnd() * s, b = rnd() * 7; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + b, h * .3, x - b, h * .6, x + 1, h); g.stroke(); } g.fillStyle = dark; g.fillRect(i * s, 0, 3, h); } }, { rep });
    const grain = hex => paint(256, 256, (g, w, h) => { g.fillStyle = hex; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const y = rnd() * h; g.strokeStyle = `rgba(${rnd() < .6 ? '30,12,0' : '255,240,210'},${.04 + rnd() * .1})`; g.lineWidth = .6 + rnd() * 2; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rnd() * 14 - 7, w * .7, y + rnd() * 14 - 7, w, y); g.stroke(); } });
    const eyeW = mat(0xfaf6ea, .18), eyeB = mat(0x0a0706, .1), mouthM = mat(0x2a0808, .7), tongue = mat(0xc4505a, .5), shine = own(new T.MeshBasicMaterial({ color: 0xffffff }));

    // the turned bodies: [radius, height] from the foot up. face: [height, radius there], sh: shoulder height and radius
    const FOOT = [[0, 0], [.4, 0], [.42, .05], [.4, .1], [.34, .13], [.35, .17], [.31, .21], [.25, .27]];
    const FORM = {
      p: { pts: FOOT.concat([[.17, .42], [.145, .52], [.16, .56], [.24, .58], [.245, .62], [.15, .645], [.19, .68], [.265, .79], [.285, .9], [.265, 1.02], [.19, 1.13], [.09, 1.185], [0, 1.2]]), face: [.92, .275], sh: [.5, .17], top: 1.2, eye: .072 },
      b: { pts: FOOT.concat([[.19, .5], [.155, .82], [.17, .87], [.26, .895], [.26, .935], [.17, .965], [.2, 1], [.265, 1.1], [.275, 1.21], [.235, 1.38], [.15, 1.54], [.07, 1.62], [.05, 1.63]]), face: [1.17, .272], sh: [.8, .17], top: 1.63, eye: .072 },
      r: { pts: FOOT.concat([[.24, .5], [.225, .8], [.25, .86], [.34, .9], [.345, 1.3], [.33, 1.34], [.24, 1.34], [.22, 1.26], [0, 1.26]]), face: [1.1, .342], sh: [.76, .24], top: 1.36, eye: .078 },
      q: { pts: FOOT.concat([[.19, .55], [.15, 1], [.17, 1.05], [.27, 1.075], [.27, 1.12], [.18, 1.15], [.2, 1.2], [.27, 1.34], [.3, 1.5], [.33, 1.62], [.27, 1.63], [.2, 1.56], [0, 1.56]]), face: [1.36, .27], sh: [.97, .17], top: 1.65, eye: .07 },
      k: { pts: FOOT.concat([[.2, .55], [.165, 1.02], [.18, 1.07], [.29, 1.095], [.29, 1.14], [.19, 1.17], [.22, 1.23], [.27, 1.36], [.3, 1.55], [.3, 1.62], [.23, 1.68], [.1, 1.72], [0, 1.73]]), face: [1.4, .275], sh: [.99, .18], top: 1.73, eye: .074 },
      n: { pts: FOOT.concat([[.27, .36], [.27, .44], [.2, .5], [0, .52]]), face: [1.2, .2], sh: [.6, .2], top: 1.5, eye: .066 },
    };
    // poses: each arm is [forward, outward, elbow]; lean tips the body, bob makes it bounce
    const REST = [-.15, .28, -.35], POSE = {
      rest: {}, point: { r: [-1.5, .12, -.08], lean: .1 }, shrug: { l: [-.5, .75, -1.5], r: [-.5, .75, -1.5], lean: -.06 }, slam: { r: [-1.1, .1, -.6], lean: .14, beat: 'r' }, raise: { r: [-2.9, .28, -.15] }, count: { r: [-1.1, .3, -1.3], l: [-.9, .2, -1.3], beat: 'r' },
      chop: { r: [-1.1, .1, -.5], l: [-.7, .4, -1.1], beat: 'r', lean: .12 }, hide: { l: [-2.1, -.38, -1.15], r: [-2.1, -.38, -1.15], lean: .12 }, plead: { l: [-1.35, -.12, -.75], r: [-1.35, -.12, -.75], lean: .1, beat: 'b' }, reach: { r: [-1.55, .05, 0], lean: .16 },
      read: { l: [-1.1, .02, -.85], r: [-1.1, .02, -.85], lean: .06 }, cheer: { l: [-2.8, .35, -.2], r: [-2.8, .35, -.2], hop: 1 }, sixseven: { l: [-1.2, .15, -.5], r: [-1.2, .15, -.5], see: 1 }, both: { l: [-1.3, .85, -.1], r: [-1.3, .85, -.1], lean: .05 },
      present: { l: [-1.2, .75, -.2], r: [-1.1, .5, -.8] }, slowturn: { l: [-.6, -.25, -1.45], r: [-.6, -.25, -1.45], yaw: -.75 },
    };
    // an actor faces +z. o: {map or color, metal, brow, noArms, scale}
    function actor(type, o) {
      o = o || {}; const F = FORM[type], root = new T.Group(), body = new T.Group(); root.add(body);
      const skin = o.mat || mat(0xffffff, .34, { map: grain(o.color || '#d9b98a') }), dark = mat(o.brow || 0x1d120b, .8), A = { type, root, body, skin, F, pose: POSE.rest, talk: 0, blink: rnd() * 3, t: rnd() * 9, yaw: 0, yawTo: 0, base: 0, look: [0, 0], lookTo: [0, 0], cur: { l: REST.slice(), r: REST.slice(), lean: 0, yaw: 0 }, mood: o.mood || 0, sweat: 0 };
      mesh(lathe(F.pts), skin, 0, 0, 0, body);
      let fy = F.face[0], fr = F.face[1], ex = .105;
      if (type === 'r') { for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, m = mesh(box(.19, .15, .1), skin, Math.sin(a) * .29, 1.4, Math.cos(a) * .29, body); m.rotation.y = a; } ex = .125; }
      if (type === 'q') { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; mesh(ball(.045, 12, 10), skin, Math.sin(a) * .31, 1.68, Math.cos(a) * .31, body); } mesh(ball(.085), skin, 0, 1.66, 0, body); }
      if (type === 'k' && !o.hat) { mesh(box(.07, .26, .06), skin, 0, 1.84, 0, body); mesh(box(.2, .07, .06), skin, 0, 1.86, 0, body); }
      if (type === 'b') { // the mitre's cut, and its tip: upright, or folded over
        const cut = mesh(box(.2, .03, .22), mat(0x120a06, .9), .115, 1.42, .075, body); cut.rotation.z = .8; A.cut = cut;
        const tip = A.tip = new T.Group(); tip.position.set(0, 1.58, 0); body.add(tip); if (o.fold) { mesh(lathe([[.105, -.06], [.085, .03], [.06, .12], [0, .16]], 24), skin, 0, 0, 0, tip); mesh(ball(.062), skin, 0, .17, 0, tip); tip.rotation.z = -1.15; } else mesh(ball(.07), skin, 0, .07, 0, tip); }
      if (type === 'n') { // a carved head on an arched neck
        const s = new T.Shape(); [[-.22, .46], [-.3, .72], [-.29, 1], [-.2, 1.24], [-.06, 1.4], [-.04, 1.54], [.05, 1.42], [.16, 1.36], [.32, 1.2], [.45, 1.04], [.47, .93], [.4, .85], [.26, .87], [.13, .92], [.09, .86], [.17, .7], [.23, .46]].forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]));
        const g = new T.ExtrudeGeometry(s, { depth: .16, bevelEnabled: true, bevelThickness: .08, bevelSize: .035, bevelSegments: 5, curveSegments: 6 }); g.translate(0, 0, -.08); g.rotateY(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); p.setX(i, p.getX(i) * (z > .2 ? .8 : y < .8 ? 1.2 : y > 1.3 ? .8 : 1)); } g.computeVertexNormals(); mesh(g, skin, 0, 0, 0, body);
        for (let i = 0; i < 7; i++) { const k = i / 6, m = mesh(box(.07, .13, .1), dark, 0, .72 + k * .72, -.31 + k * k * .24, body); m.rotation.x = .5 - k * .9; } for (const s2 of [-1, 1]) { const ck = mesh(ball(.16), skin, s2 * .055, 1.06, .06, body), e = mesh(new T.ConeGeometry(.05, .19, 12), skin, s2 * .095, 1.55, -.03, body); ck.scale.set(.75, 1.05, 1.1); e.rotation.z = -s2 * .18; mesh(ball(.018, 8, 6), eyeB, s2 * .06, 1.0, .485, body); } ex = .1; }
      const face = A.face = new T.Group(); body.add(face); face.position.set(0, fy, 0); const at = (x, r) => Math.sqrt(Math.max(.001, r * r - x * x));
      A.eyes = [-1, 1].map(s => { const g = new T.Group(), z = type === 'n' ? .285 : at(ex, fr) - .012; g.position.set(s * ex, .055, z); if (type === 'n') g.rotation.y = s * .28; face.add(g);
        const e = mesh(ball(F.eye, 20, 16), eyeW, 0, 0, 0, g); e.scale.set(1, 1.18, .62); const pu = new T.Group(); pu.position.z = F.eye * .5; g.add(pu); const d = mesh(ball(F.eye * .52, 16, 12), eyeB, 0, 0, 0, pu); d.scale.z = .5; mesh(ball(F.eye * .16, 8, 6), shine, F.eye * .16, F.eye * .2, F.eye * .24, pu).castShadow = false;
        const lid = mesh(new T.SphereGeometry(F.eye * 1.13, 20, 10, 0, TAU, 0, Math.PI / 2), skin, 0, 0, 0, g); lid.scale.set(1, 1.18, .72); const brow = mesh(cap(.019, .1), dark, 0, F.eye * 1.75, F.eye * (type === 'q' ? 1.05 : type === 'k' ? .7 : .5), g); brow.rotation.z = Math.PI / 2; return { g, pu, lid, brow, s }; });
      const mz = type === 'n' ? .475 : at(0, fr) - .008, my = type === 'n' ? -.29 : -.115, M = A.mouth = new T.Group(); M.position.set(0, my, mz); face.add(M); const lip = mesh(ball(.075, 20, 14), mouthM, 0, 0, 0, M); lip.scale.set(1, .8, .32); const tg = mesh(ball(.045, 14, 10), tongue, 0, -.03, .008, M); tg.scale.set(1, .5, .4); M.scale.set(1, .15, 1);
      if (!o.noArms) { A.arms = {}; for (const [k, s] of [['l', -1], ['r', 1]]) { const up = new T.Group(), lo = new T.Group(); up.position.set(s * (F.sh[1] + .03), F.sh[0], .03); body.add(up); const sl = o.sleeve || skin; mesh(cap(.048, .2), sl, 0, -.12, 0, up); mesh(ball(.062, 14, 10), sl, 0, 0, 0, up); lo.position.y = -.26; up.add(lo); mesh(cap(.04, .17), sl, 0, -.11, 0, lo);
          const h = new T.Group(); h.position.y = -.25; lo.add(h); const pm = mesh(ball(.065, 16, 12), skin, 0, -.02, 0, h); pm.scale.set(.95, 1, .6); for (let i = 0; i < 3; i++) mesh(cap(.019, .05), skin, (i - 1) * .036, -.09, .004, h).rotation.z = (i - 1) * .16; const th = mesh(cap(.02, .04), skin, -s * .062, -.03, .015, h); th.rotation.z = -s * .9; if (o.sleeve) mesh(cyl(.054, .054, .05, 16), mat(0xf4f0e4, .8), 0, .05, 0, h); A.arms[k] = { up, lo, h, s }; } }
      A.wear = (g, y) => { g.position.y = y; body.add(g); return g; };
      if (o.scale) root.scale.setScalar(o.scale); A.hand = k => A.arms[k].h; return A;
    }
    function act(A, dt, speaking) {
      A.t += dt; const P = A.pose, t = A.t, C = A.cur, k = 1 - Math.exp(-dt * 9), beat = P.beat && speaking ? Math.max(0, Math.sin(t * 8.5)) * .5 : 0;
      A.talk += ((speaking ? .18 + .8 * Math.abs(Math.sin(t * 13) * Math.sin(t * 7.3 + 1)) : 0) - A.talk) * (1 - Math.exp(-dt * 26));
      A.mouth.scale.set(1.05 - .25 * A.talk, .15 + A.talk * 1.05, 1);
      A.blink -= dt; if (A.blink < -.14) A.blink = 1.5 + rnd() * 3.5; const shut = A.blink < 0 ? 1 : 0;
      for (let i = 0; i < 2; i++) A.look[i] += (A.lookTo[i] - A.look[i]) * k;
      for (const e of A.eyes) { e.lid.rotation.x = shut ? .95 : A.mood < 0 ? .02 : -.55 + A.mood * -.2; e.pu.position.x = clamp(A.look[0], -1, 1) * .024; e.pu.position.y = clamp(A.look[1], -1, 1) * .022; e.brow.rotation.z = Math.PI / 2 - e.s * A.mood * .42; e.brow.position.y = A.F.eye * (1.72 + (A.mood > 0 ? .3 : -.12)) + A.talk * .02; }
      if (A.arms) for (const s of ['l', 'r']) { const w = P[s] || REST, c = C[s], a = A.arms[s]; for (let i = 0; i < 3; i++) c[i] += (w[i] - c[i]) * k; const b = P.beat === s || P.beat === 'b' ? beat : 0, z = P.see ? Math.sin(t * 7) * .4 * a.s : 0; a.up.rotation.set(c[0] + b + z + Math.sin(t * 1.7 + a.s) * .03, 0, a.s * c[1]); a.lo.rotation.x = c[2] - b * .5; }
      C.lean += ((P.lean || 0) - C.lean) * k; C.yaw += ((P.yaw || 0) + A.yawTo - C.yaw) * (1 - Math.exp(-dt * 5)); A.body.rotation.set(C.lean + A.talk * .03, C.yaw, Math.sin(t * 1.3) * .014 + (speaking ? Math.sin(t * 5.1) * .025 : 0));
      const hop = P.hop ? Math.abs(Math.sin(t * 7)) * .13 : 0; A.body.position.y = hop; const sq = 1 + A.talk * .012; A.body.scale.set(1 / sq, sq, 1 / sq);
    }
    // small props
    const lin = mat(0xf4f0e4, .85), black = mat(0x15120f, .82), brass = mat(0xc99a3f, .3, { metalness: .85 });
    const collar = r => { const g = new T.Group(); const c = mesh(lathe([[r, .05], [r + .17, -.05], [r + .16, -.07], [r - .01, .02]]), lin, 0, 0, 0, g); c.material.side = T.DoubleSide; for (const s of [-1, 1]) { const b = mesh(box(.09, .2, .02), lin, s * .055, -.13, r + .085, g); b.rotation.x = -.18; b.rotation.z = s * .1; } return g; };
    const robe = (r, top, m) => { const g = mesh(lathe([[r, 0], [r + .05, -.06], [r + .13, -top * .55], [r + .22, -top + .06], [r + .2, -top + .05]]), m); m.side = T.DoubleSide; return g; };
    const hat = (r, h) => { const g = new T.Group(); mesh(lathe([[0, .025], [r * 1.7, 0], [r * 1.72, .02], [r * 1.02, .045], [r * .98, .06]]), black, 0, 0, 0, g); mesh(lathe([[r, .02], [r * .93, h * .5], [r * .76, h], [r * .6, h + .025], [0, h + .03]]), black, 0, 0, 0, g); mesh(cyl(r * 1.03, r * 1.03, .075), mat(0x3b2a1a, .6), 0, .085, 0, g); const b = mesh(box(.12, .1, .02), brass, 0, .085, r * 1.03, g); mesh(box(.06, .045, .024), black, 0, .085, r * 1.03 + .002, g); return g; };
    const bonnet = r => { const g = mesh(new T.SphereGeometry(r, 24, 14, 0, TAU, 0, Math.PI * .5), lin); g.rotation.x = -.45; mesh(new T.TorusGeometry(r * .99, .022, 8, 28), lin, 0, 0, 0, g).rotation.x = Math.PI / 2; return g; };
    const glasses = (gap, r, m) => { const g = new T.Group(); for (const s of [-1, 1]) mesh(new T.TorusGeometry(r, .009, 8, 24), m, s * gap, 0, 0, g); mesh(cyl(.007, .007, gap * 2 - r * 2, 6), m, 0, 0, 0, g).rotation.z = Math.PI / 2; return g; };
    function flame(x, y, z, up, k) { const g = new T.Group(); g.position.set(x, y, z); up.add(g); mesh(cyl(.035 * k, .04 * k, .2 * k, 14), mat(0xf1e6c8, .5, { emissive: 0xff9a40, emissiveIntensity: .18 }), 0, -.1 * k, 0, g); const f = mesh(lathe([[0, 0], [.02 * k, .03 * k], [.022 * k, .055 * k], [.01 * k, .11 * k], [0, .15 * k]], 12), own(new T.MeshBasicMaterial({ color: new T.Color(6, 3.2, 1) })), 0, .012, 0, g); f.castShadow = f.receiveShadow = false; g.userData.f = f; g.userData.s = rnd() * 9; return g; }
    function duck() { const root = new T.Group(), body = new T.Group(); root.add(body); const w = mat(0xf7f2e4, .75), o = mat(0xf08a1c, .45), b = mesh(ball(.24, 32, 24), w, 0, .24, -.03, body), p = b.geometry.attributes.position; b.scale.set(.86, .82, 1.2); for (let i = 0; i < p.count; i++) if (p.getZ(i) < -.08) p.setY(i, p.getY(i) + (-.08 - p.getZ(i)) * .75); b.geometry.computeVertexNormals();
      for (const s of [-1, 1]) { const wing = mesh(ball(.15, 20, 14), w, s * .19, .27, -.06, body); wing.scale.set(.28, .62, 1.15); wing.rotation.x = .2; const f = mesh(ball(.07, 12, 8), o, s * .09, .015, .06, body); f.scale.set(1, .2, 1.4); }
      const head = new T.Group(); head.position.set(0, .4, .14); body.add(head); mesh(cap(.075, .1), w, 0, .02, -.02, head); const h = mesh(ball(.125), w, 0, .16, .01, head); h.scale.set(.95, 1, 1.02); const up = mesh(ball(.07, 20, 12), o, 0, .14, .16, head), lo = new T.Group(); up.scale.set(.95, .28, 1.35); lo.position.set(0, .122, .1); head.add(lo); const l2 = mesh(ball(.06, 18, 10), o, 0, 0, .05, lo); l2.scale.set(.9, .22, 1.25);
      for (const s of [-1, 1]) { const e = mesh(ball(.022, 12, 10), eyeB, s * .073, .205, .087, head); mesh(ball(.007, 6, 6), shine, .004, .008, .018, e); } const gl = glasses(.066, .04, brass); gl.position.set(0, .2, .125); head.add(gl); return { root, body, head, beak: lo, t: 0, talk: 0 }; }
    function frog() { const root = new T.Group(), g = mat(0x4f9a35, .32), y = mat(0xd9e08a, .4), b = mesh(ball(.12), g, 0, .085, 0, root); b.scale.set(1, .72, 1.15); const u = mesh(ball(.1), y, 0, .06, .045, root); u.scale.set(.95, .6, .95); for (const s of [-1, 1]) { const e = mesh(ball(.036, 14, 12), g, s * .06, .165, .055, root); const w = mesh(ball(.027, 12, 10), mat(0xf3d24a, .2), s * .012, .008, .02, e); mesh(ball(.013, 8, 8), eyeB, 0, 0, .02, w).scale.set(1.5, .7, .6); const l = mesh(ball(.06, 14, 10), g, s * .11, .04, -.04, root); l.scale.set(.7, .7, 1.3); const f = mesh(ball(.03, 10, 6), g, s * .1, .01, .09, root); f.scale.set(1.2, .3, 1.5); } const m = mesh(new T.TorusGeometry(.075, .006, 6, 20, Math.PI), mat(0x24401a, .8), 0, .085, .085, root); m.rotation.set(-1.2, 0, Math.PI); return { root, sac: u, t: 0 }; }
    function newt() { const root = new T.Group(), m = mat(0xe07a2c, .35), P = []; for (let i = 0; i <= 10; i++) P.push(new T.Vector3(Math.sin(i * .5) * .05, .055, .18 - i * .06)); const g = new T.TubeGeometry(new T.CatmullRomCurve3(P), 40, .055, 14); const p = g.attributes.position, c = P; for (let i = 0; i < p.count; i++) { const k = clamp((.18 - p.getZ(i)) / .6, 0, 1), s = k < .5 ? 1 : 1 - (k - .5) * 1.8; p.setY(i, .055 + (p.getY(i) - .055) * s); p.setX(i, p.getX(i) * (.3 + .7 * Math.max(.2, s))); } g.computeVertexNormals(); mesh(g, m, 0, 0, 0, root); const h = new T.Group(); h.position.set(0, .075, .22); root.add(h); mesh(ball(.075), m, 0, 0, 0, h).scale.set(1.1, .7, 1.2); const mo = mesh(ball(.03, 12, 8), mouthM, 0, -.018, .078, h); for (const s of [-1, 1]) { const e = mesh(ball(.026, 14, 12), eyeW, s * .045, .04, .045, h); mesh(ball(.014, 10, 8), eyeB, s * .004, .002, .015, e); for (const z of [.12, -.1]) { const l = mesh(cap(.014, .06), m, s * .075, .035, z, root); l.rotation.z = s * 1.1; } } const hatlet = hat(.27, .5); hatlet.scale.setScalar(.21); hatlet.position.set(0, .045, 0); h.add(hatlet); return { root, head: h, mouth: mo, t: 0 }; }
    return { T, own, junk, mat, mesh, box, ball, cyl, cap, lathe, paint, planks, grain, actor, act, POSE, lin, black, brass, collar, robe, hat, bonnet, glasses, flame, duck, frog, newt };
  }

  // ================= Salem =================
  function salem(S, q, p) {
    const { T, mesh, mat, box, cyl, ball, lathe } = S, scene = new T.Scene(), A = {}, up = [], set = { scene, A, flames: [], extra: {} };
    scene.background = new T.Color(0x070504); scene.fog = new T.Fog(0x120b07, 8, 19);
    const wood = mat(0xffffff, .72, { map: S.planks('#6b5341', '#2b1d12', 8, [4, 3]) }), wall = mat(0xffffff, .85, { map: S.planks('#77654f', '#33261a', 9, [4, 1.4]) }), beam = mat(0xffffff, .7, { map: S.grain('#4a3626') }), oak = mat(0xffffff, .45, { map: S.grain('#7d5838') });
    const floor = mesh(new T.PlaneGeometry(14, 14), wood, 0, 0, 1, scene); floor.rotation.x = -Math.PI / 2; mesh(new T.PlaneGeometry(14, 5.4), wall, 0, 2.7, -4.6, scene); for (const s of [-1, 1]) { const w = mesh(new T.PlaneGeometry(14, 5.4), wall, s * 5.6, 2.7, 1, scene); w.rotation.y = -s * Math.PI / 2; }
    const roof = mesh(new T.PlaneGeometry(14, 14), beam, 0, 5, 1, scene); roof.rotation.x = Math.PI / 2; for (let i = 0; i < 5; i++) mesh(box(12, .26, .24), beam, 0, 4.75, -3.8 + i * 2.1, scene); for (const x of [-5.45, -2.75, 2.75, 5.45]) mesh(box(.26, 5, .24), beam, x, 2.5, -4.5, scene);
    mesh(box(11.2, .5, .06), oak, 0, .25, -4.55, scene);
    // windows with leaded panes and the moon behind them
    const night = S.own(new T.MeshBasicMaterial({ map: S.paint(256, 384, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#5f86c8'); k.addColorStop(1, '#243a66'); g.fillStyle = k; g.fillRect(0, 0, w, h); g.fillStyle = '#eef4ff'; g.beginPath(); g.arc(w * .66, h * .28, 30, 0, 7); g.fill(); g.strokeStyle = '#0c0a09'; g.lineWidth = 5; for (let i = -6; i < 12; i++) { g.beginPath(); g.moveTo(i * 44, 0); g.lineTo(i * 44 + h * .7, h); g.stroke(); g.beginPath(); g.moveTo(i * 44 + 80, 0); g.lineTo(i * 44 + 80 - h * .7, h); g.stroke(); } }), color: new T.Color(1.3, 1.4, 1.7) }));
    for (const x of [-4.1, 4.1]) { mesh(new T.PlaneGeometry(1.15, 1.75), night, x, 2.75, -4.55, scene); for (const [w, h, dx, dy] of [[1.4, .12, 0, .92], [1.4, .14, 0, -.92], [.12, 1.9, -.62, 0], [.12, 1.9, .62, 0]]) mesh(box(w, h, .14), beam, x + dx, 2.75 + dy, -4.5, scene);
      const ray = mesh(new T.PlaneGeometry(1.3, 4.6), S.own(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, map: S.paint(64, 256, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, 'rgba(120,160,230,.2)'); k.addColorStop(1, 'rgba(120,160,230,0)'); g.fillStyle = k; g.fillRect(0, 0, w, h); }) })), x * .92, 1.75, -2.9, scene); ray.rotation.x = -.95; ray.castShadow = ray.receiveShadow = false; }
    // the bench
    const bench = new T.Group(); bench.position.set(0, 0, -2.9); scene.add(bench); mesh(box(4.4, .22, 1.9), oak, 0, .11, -.35, bench); mesh(box(3.1, 1.42, .2), oak, 0, .93, .35, bench); mesh(box(3.4, .1, .55), beam, 0, 1.68, .3, bench); for (const x of [-1.05, 0, 1.05]) { mesh(box(.86, .95, .05), beam, x, .92, .46, bench); mesh(box(.7, .8, .05), oak, x, .92, .475, bench); } mesh(box(2.6, .95, .9), oak, 0, .5, -.6, bench);
    const sign = mesh(box(3.6, .62, .06), mat(0xffffff, .6, { map: S.paint(1024, 176, (g, w, h) => { g.fillStyle = '#e2d2a4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a2410'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#2a1808'; g.textAlign = 'center'; g.font = '700 58px Georgia,serif'; g.fillText('COURT OF OYER AND TERMINER', w / 2, 82); g.font = 'italic 40px Georgia,serif'; g.fillText('Salem, 1692. No frogs past this point.', w / 2, 138); }) }), 0, 4.02, -4.4, scene);
    const gavel = new T.Group(); mesh(cyl(.07, .07, .2, 20), oak, 0, 0, .22, gavel).rotation.z = Math.PI / 2; for (const s of [-1, 1]) mesh(cyl(.075, .075, .025, 20), S.brass, s * .07, 0, .22, gavel).rotation.z = Math.PI / 2; mesh(cyl(.018, .022, .3, 10), oak, 0, 0, .06, gavel).rotation.x = Math.PI / 2; mesh(cyl(.13, .14, .04, 24), beam, .62, 1.75, .38, bench);
    // cast
    const jr = A.judge = S.actor('k', { color: '#e3d3ae', hat: 1, brow: 0xb9b2a4, mood: -1, sleeve: S.black, scale: 1.02 }); jr.root.position.set(0, .98, -3.35); jr.wear(S.robe(.17, .98, mat(0x181412, .85)), 1.02); jr.wear(S.collar(.17), 1.1); const h = jr.wear(S.hat(.27, .44), 1.62); h.rotation.x = -.06; gavel.position.set(0, -.07, 0); gavel.rotation.x = Math.PI / 2; jr.hand('r').add(gavel);
    const pr = A.pros = S.actor('b', { color: '#8b5a33', mood: -1, sleeve: S.black }); pr.root.position.set(-1.75, 0, -.5); pr.base = .3; pr.wear(S.robe(.16, .84, mat(0x2a1a22, .85)), .86); pr.wear(S.collar(.16), .92); const sp = S.glasses(.105, .085, S.brass); sp.position.set(0, .055, .325); pr.face.add(sp); const scroll = new T.Group(), roll = mesh(cyl(.035, .035, .3, 16), S.lin, 0, -.09, .02, scroll); roll.rotation.z = Math.PI / 2; pr.hand('l').add(scroll);
    const cl = A.clerk = S.actor('p', { color: '#caa06a', mood: .3 }); cl.root.position.set(-1.05, .35, -1.95); mesh(box(.9, .35, .8), oak, -1.05, .175, -1.95, scene); cl.wear(S.collar(.14), .62); cl.wear(S.bonnet(.29), .98); const paper = mesh(box(.3, .4, .012), S.lin, .17, -.12, .06, cl.hand('l')); paper.rotation.x = 1.2; mesh(box(.8, .09, .4), oak, -1.05, .92, -1.55, scene); mesh(box(.7, .9, .06), beam, -1.05, .45, -1.5, scene);
    const side = p && p.side === 'b', pt = p && p.type && p.type !== 'k' ? p.type : 'n'; const ac = A.accused = S.actor(pt, { color: side ? '#4a352b' : '#efe3c8', brow: side ? 0xcdb892 : 0x1d120b, mood: 1 }); ac.root.position.set(2.35, .3, -.3); ac.base = -.22; set.home = ac.root.position.clone();
    // the dock
    const dock = new T.Group(); dock.position.set(2.35, 0, -.3); scene.add(dock); mesh(box(1.5, .3, 1.3), oak, 0, .15, 0, dock); for (const [x, z] of [[-.7, .6], [.7, .6], [-.7, -.6], [.7, -.6]]) { mesh(cyl(.05, .06, .62, 12), beam, x, .6, z, dock); mesh(ball(.07, 14, 10), oak, x, .95, z, dock); } mesh(box(1.4, .07, .09), oak, 0, .86, .6, dock); for (const s of [-1, 1]) mesh(box(.09, .07, 1.2), oak, s * .7, .86, 0, dock); for (let i = 0; i < 7; i++) mesh(cyl(.022, .022, .52, 8), beam, -.54 + i * .18, .58, .6, dock);
    // the jury box: pawns
    const jb = new T.Group(); jb.position.set(-4.05, 0, -.4); jb.rotation.y = .75; scene.add(jb); mesh(box(2.7, .25, .8), oak, 0, .12, .1, jb); mesh(box(2.7, .6, .75), oak, 0, .3, -.65, jb); mesh(box(2.8, .62, .08), oak, 0, .31, .62, jb); mesh(box(2.9, .07, .16), beam, 0, .64, .62, jb);
    const tones = ['#d8b27c', '#b98a55', '#e6cfa0', '#9a6b3e', '#cda06a', '#ad7c4a']; for (let i = 0; i < 6; i++) { const back = i > 2, j = A['j' + i] = S.actor('p', { color: tones[i], mood: [.8, .5, -.6, .2, -1, .9][i], noArms: back, scale: .84 }); j.root.position.set((i % 3 - 1) * .82 + (back ? .1 : 0), back ? .6 : .25, back ? -.62 : .08); j.wear(S.collar(.14), .62); if (i % 2) j.wear(S.hat(.21, .26), 1.08); else j.wear(S.bonnet(.29), .98); jb.add(j.root); }
    // exhibits: the table, the balance, the tank, the duck
    const tb = mesh(box(1.25, .07, .7), oak, .3, .82, .95, scene); for (const [x, z] of [[-.25, .68], [.85, .68], [-.25, 1.22], [.85, 1.22]]) mesh(cyl(.035, .045, .8, 10), beam, x, .4, z, scene); const fr = set.frog = S.frog(); fr.root.position.set(.25, .855, .98); scene.add(fr.root); mesh(cyl(.13, .1, .2, 20), beam, .62, .95, .85, scene); mesh(box(.34, .004, .24), S.lin, -.08, .86, 1.0, scene).rotation.y = .3;
    const tag = mesh(box(.16, .1, .005), mat(0xffffff, .8, { map: S.paint(128, 80, (g) => { g.fillStyle = '#efe4c0'; g.fillRect(0, 0, 128, 80); g.fillStyle = '#331'; g.font = '700 20px Georgia'; g.textAlign = 'center'; g.fillText('EXHIBIT C', 64, 34); g.font = '18px Georgia'; g.fillText('(frog)', 64, 60); }) }), .3, .9, 1.16, scene); tag.rotation.x = -.35;
    const bal = set.bal = new T.Group(); bal.position.set(-1.0, 0, 1.15); scene.add(bal); mesh(cyl(.26, .32, .09), S.brass, 0, .045, 0, bal); mesh(cyl(.035, .05, 1.85, 16), S.brass, 0, .95, 0, bal); mesh(ball(.07), S.brass, 0, 1.9, 0, bal); const arm = bal.userData.arm = new T.Group(); arm.position.y = 1.78; bal.add(arm); mesh(box(1.7, .05, .05), S.brass, 0, 0, 0, arm); bal.userData.pans = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * .83, 0, 0); arm.add(g); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, r = mesh(cyl(.006, .006, 1.12, 5), S.brass, Math.sin(a) * .17, -.55, Math.cos(a) * .17, g); r.rotation.set(-Math.cos(a) * .3, 0, Math.sin(a) * .3); } mesh(lathe([[0, -.03], [.2, -.02], [.36, .035], [.37, .045], [.2, 0], [0, -.01]]), S.brass, 0, -1.08, 0, g).material.side = T.DoubleSide; return g; });
    const tank = set.tank = new T.Group(); tank.position.set(1.4, 0, 1.1); scene.add(tank); const glass = mat(0xbfe0e8, .06, { transparent: true, opacity: .16, depthWrite: false }), water = mat(0x3f86a0, .08, { transparent: true, opacity: .5, depthWrite: false }); mesh(box(.98, .12, .98), oak, 0, .06, 0, tank); const gl = mesh(cyl(.45, .45, .92, 40, 1), glass, 0, .58, 0, tank), wt = mesh(cyl(.43, .43, .8, 40), water, 0, .53, 0, tank); gl.castShadow = wt.castShadow = false; for (const y of [.13, 1.05]) mesh(new T.TorusGeometry(.455, .022, 8, 40), S.brass, 0, y, 0, tank).rotation.x = Math.PI / 2; for (let i = 0; i < 8; i++) mesh(box(i % 2 ? .06 : .11, .008, .004), S.black, .02, .24 + i * .1, .455, tank).castShadow = false;
    const st = new T.Group(); st.position.set(1.05, 0, -1.35); scene.add(st); mesh(cyl(.27, .27, .06), oak, 0, 1.17, 0, st); mesh(cyl(.05, .07, 1.15, 14), beam, 0, .58, 0, st); mesh(cyl(.3, .32, .05), oak, 0, .03, 0, st); const dk = set.duck = S.duck(); dk.root.position.set(1.05, 1.2, -1.35); dk.root.rotation.y = .1; scene.add(dk.root); const bb = S.collar(.075); bb.scale.setScalar(.8); bb.position.set(0, .43, .12); dk.body.add(bb);
    const nw = set.newt = S.newt(); nw.root.position.set(2.35, .9, .32); nw.root.rotation.y = -.15; nw.root.visible = false; scene.add(nw.root);
    // candles, a wheel of them above, and the light they give
    const add = (x, y, z, k) => set.flames.push(S.flame(x, y, z, scene, k)); add(-1.35, 1.98, -2.62, 1.2); add(1.3, 1.98, -2.62, 1.2); add(-1.35, 1.12, -1.5, .8); add(.78, 1.02, 1.1, .8); const wheel = new T.Group(); wheel.position.set(0, 3.75, .3); scene.add(wheel); set.wheel = wheel; mesh(new T.TorusGeometry(.95, .05, 8, 40), beam, 0, 0, 0, wheel).rotation.x = Math.PI / 2; for (let i = 0; i < 3; i++) mesh(box(1.9, .05, .06), beam, 0, 0, 0, wheel).rotation.y = i / 3 * Math.PI; mesh(cyl(.012, .012, 1.2, 6), S.black, 0, .6, 0, wheel); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add(Math.sin(a) * .95, 3.99, .3 + Math.cos(a) * .95, .9); }
    wheel.traverse(o => { o.castShadow = false; }); for (const f of set.flames) f.traverse(o => { o.castShadow = false; });
    const key = set.key = new T.SpotLight(0xffd2a2, 105, 14, .95, .7, 1.7); key.position.set(1.6, 4.5, 4.6); key.target.position.set(-.2, .8, -1.2); key.castShadow = true; key.shadow.mapSize.set(q > 1 ? 2048 : 1024, q > 1 ? 2048 : 1024); key.shadow.bias = -.0005; key.shadow.normalBias = .02; key.shadow.radius = 4; scene.add(key, key.target);
    const L = [[0, 3.6, .3, 24], [-1.2, 2.5, -2.2, 6], [1.3, 2.5, -2.2, 6], [-3.6, 2.4, 1.2, 7]]; set.lights = L.map(l => { const p2 = new T.PointLight(0xffb270, l[3], 9, 1.7); p2.position.set(l[0], l[1], l[2]); p2.userData.i = l[3]; scene.add(p2); return p2; }); const moon = new T.DirectionalLight(0x7fa4ff, 1.1); moon.position.set(4, 4, -5); scene.add(moon, new T.HemisphereLight(0xffd9a8, 0x3a3040, .8));
    // dust in the light, and a puff of smoke for the sentence
    const dn = 160, dp = new Float32Array(dn * 3); for (let i = 0; i < dn; i++) { dp[i * 3] = Math.sin(i * 12.9) * 4; dp[i * 3 + 1] = .4 + (i * .618 % 1) * 3.6; dp[i * 3 + 2] = Math.sin(i * 7.7) * 3.4; } const dg = S.own(new T.BufferGeometry()); dg.setAttribute('position', new T.BufferAttribute(dp, 3)); set.dust = new T.Points(dg, S.own(new T.PointsMaterial({ color: 0xffd9a0, size: .017, transparent: true, opacity: .5, depthWrite: false }))); scene.add(set.dust);
    set.puffs = []; for (let i = 0; i < 14; i++) { const m = mesh(ball(.2, 14, 10), S.own(new T.MeshStandardMaterial({ color: 0x9cd67a, roughness: 1, transparent: true, opacity: 0, depthWrite: false })), 0, 0, 0, scene); m.visible = false; m.castShadow = false; set.puffs.push(m); } set.puffT = 9;
    bal.visible = tank.visible = false;
    set.dir = {
      bench() { bal.visible = tank.visible = true; },
      touch() { ac.to = [-2.75, 0, -.85, -1.2]; }, untouch() { ac.to = [set.home.x, .3, set.home.z, ac.base0]; }, frogHat() { set.fh = 0; }, scale() { set.weigh = 0; tank.visible = false; }, unscale() { set.weigh = -1; dk.root.position.set(1.05, 1.2, -1.35); scene.attach(dk.root); scene.attach(ac.root); ac.root.rotation.set(0, 0, 0); back(); }, tank() { set.wet = 0; bal.visible = false; }, untank() { set.wet = -1; back(); },
      newt() { set.puffT = 0; ac.root.visible = false; nw.root.visible = true; }, cheer() { for (const k in A) if (/^j/.test(k)) { A[k].pose = S.POSE.cheer; A[k].mood = .8; } } };
    ac.base0 = ac.base; function back() { bal.visible = tank.visible = false; ac.root.position.copy(set.home); ac.root.scale.setScalar(1); ac.base = ac.base0; dk.root.rotation.set(0, .1, 0); dk.root.scale.setScalar(1); dk.root.position.set(1.05, 1.2, -1.35); }
    set.tick = (dt, t, who) => {
      for (const f of set.flames) { const s = f.userData.s, k = 1 + Math.sin(t * 11 + s) * .1 + Math.sin(t * 23 + s * 2) * .07; f.userData.f.scale.set(1, k, 1); f.userData.f.rotation.z = Math.sin(t * 5 + s) * .09; }
      set.lights.forEach((l, i) => { l.intensity = l.userData.i * (1 + Math.sin(t * 9 + i * 2) * .05 + Math.sin(t * 17 + i) * .04); });
      const d = set.dust.geometry.attributes.position; for (let i = 0; i < dn; i++) d.array[i * 3 + 1] += Math.sin(t * .4 + i) * .0006; d.needsUpdate = true; set.dust.rotation.y = t * .01;
      dk.t += dt; dk.talk += ((who === 'duck' ? Math.max(0, Math.sin(dk.t * 16)) : 0) - dk.talk) * Math.min(1, dt * 24); dk.beak.rotation.x = dk.talk * .55; dk.head.rotation.set(0, Math.sin(dk.t * .7) * .3 * (set.stare ? 0 : 1), Math.sin(dk.t * 1.9) * .05); dk.body.scale.y = 1 + Math.sin(dk.t * 2.4) * .012;
      fr.t += dt; const croak = who === 'frog' ? Math.abs(Math.sin(fr.t * 9)) : Math.max(0, Math.sin(fr.t * 1.4) - .93) * 6; fr.sac.scale.set(.95 + croak * .3, .6 + croak * .35, .95 + croak * .25);
      if (set.fh !== undefined && set.fh < 1) { set.fh = Math.min(1, set.fh + dt * 1.4); const k = ease(set.fh), hp = [.05, 3.04, -3.3]; fr.root.position.set(.25 + (hp[0] - .25) * k, .855 + (hp[1] - .855) * k + Math.sin(k * Math.PI) * .9, .98 + (hp[2] - .98) * k); }
      if (set.fh >= 1) { const w = new T.Vector3(0, .475, 0); h.localToWorld(w); fr.root.position.copy(w); }
      if (ac.to) { const P = ac.root.position, k = 1 - Math.exp(-dt * 5), [x, y, z, b] = ac.to; const dd = Math.hypot(x - P.x, z - P.z); P.x += (x - P.x) * k; P.z += (z - P.z) * k; P.y += (y - P.y) * k; ac.root.position.y = P.y; ac.body.position.y += Math.min(dd, 1) * Math.abs(Math.sin(t * 14)) * .15; ac.base += (b - ac.base) * k; if (dd < .02 && z === set.home.z) ac.to = null; }
      if (set.weigh >= 0) { if (set.weigh === 0) { const [pl, prr] = bal.userData.pans; pl.add(dk.root); dk.root.position.set(0, -1.07, 0); dk.root.rotation.y = .3; dk.root.scale.setScalar(.85); prr.add(ac.root); ac.root.position.set(0, -1.075, 0); ac.root.scale.setScalar(.62); ac.base = 0; } set.weigh += dt; const w = set.weigh, a = -.42 * (1 - Math.exp(-w * 2.2) * Math.cos(w * 5)); arm.rotation.z = a; for (const g of bal.userData.pans) g.rotation.z = -a + Math.sin(w * 4) * .04 * Math.exp(-w * .5); } else if (arm.rotation.z) arm.rotation.z *= Math.exp(-dt * 3);
      if (set.wet >= 0) { set.wet += dt; const w = set.wet, y = .86 + Math.exp(-w * 1.6) * Math.cos(w * 6) * .28; ac.root.position.set(tank.position.x, y - .55 * .56, tank.position.z); ac.root.scale.setScalar(.56); ac.base = Math.sin(w * .9) * .35; ac.root.rotation.z = Math.sin(w * 2.1) * .09; } else ac.root.rotation.z *= .8;
      nw.t += dt; if (nw.root.visible) { nw.head.rotation.set(-.15, Math.sin(nw.t * 1.5) * .25, 0); nw.mouth.scale.set(1, who === 'newt' ? .4 + Math.abs(Math.sin(nw.t * 13)) : .25, 1); }
      set.puffT += dt; set.puffs.forEach((m, i) => { const k = set.puffT / 1.1; m.visible = k < 1; if (k >= 1) return; const a = i * 2.4, r = .15 + ease(k) * (.35 + i % 3 * .2); m.position.set(2.35 + Math.sin(a) * r, .8 + ease(k) * (.4 + i % 4 * .28), -.1 + Math.cos(a) * r); m.scale.setScalar(.6 + k * 1.6); m.material.opacity = .75 * (1 - k); });
    };
    for (const k in A) if (!A[k].root.parent) scene.add(A[k].root);
    set.targets = { judge: [0, 2.4, -3], accused: [2.35, 1.5, -.3], pros: [-1.75, 1.3, -.5], clerk: [-1.05, 1.3, -1.9], duck: [1.05, 1.5, -1.35], j1: [-4, 1, -.4], frog: [.2, 1, 1], newt: [2.35, 1, .3] };
    return set;
  }

  // ================= the studio =================
  function studio(S, q, rnd) {
    const { T, mesh, mat, box, cyl, ball, lathe } = S, scene = new T.Scene(), A = {}, set = { scene, A };
    scene.background = new T.Color(0x05060c); scene.fog = new T.Fog(0x080a16, 9, 20);
    const dark = mat(0x12141f, .4, { metalness: .3 }), panel = mat(0x1b1f30, .55), neonA = S.own(new T.MeshBasicMaterial({ color: new T.Color(2.6, .5, 1.9) })), neonB = S.own(new T.MeshBasicMaterial({ color: new T.Color(.35, 2.1, 2.8) })), trim = mat(0xc9ced8, .25, { metalness: .9 });
    const floor = mesh(new T.PlaneGeometry(20, 16), mat(0xffffff, .22, { metalness: .35, map: S.paint(512, 512, g => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#141828' : '#2a3048'; g.fillRect(i * 64, j * 64, 64, 64); } }, { rep: [2.5, 2] }) }), 0, 0, 0, scene); floor.rotation.x = -Math.PI / 2;
    mesh(new T.PlaneGeometry(20, 8), panel, 0, 4, -3.4, scene); for (let i = 0; i < 9; i++) { const x = -6.4 + i * 1.6; mesh(box(.75, 3.9, .12), dark, x, 2.4, -3.3, scene); mesh(box(.03, 3.6, .04), i % 2 ? neonA : neonB, x + .55, 2.4, -3.24, scene).castShadow = false; }
    // the wall screen: the show's title, the survey, or the sponsor; the chat beside it. Drawn again a few times a second
    const wall = S.paint(1024, 512, () => {}), chat = S.paint(384, 640, () => {}); const glow = (t, k) => S.own(new T.MeshBasicMaterial({ map: t, color: new T.Color(k, k, k) }));
    const ws = mesh(box(3.3, 1.65, .05), glow(wall, 1.25), 0, 2.75, -2.6, scene); mesh(box(3.46, 1.81, .08), dark, 0, 2.75, -2.65, scene); const cs = mesh(box(1.25, 2.05, .05), glow(chat, 1.2), -3.5, 2.05, -1.35, scene); cs.rotation.y = .62; const cf = mesh(box(1.35, 2.15, .06), dark, -3.525, 2.05, -1.385, scene); cf.rotation.y = .62; ws.castShadow = cs.castShadow = false;
    // the desk
    const desk = new T.Group(); scene.add(desk); const ds = new T.Shape(); ds.absarc(0, -1.5, 3, .62, Math.PI - .62, false); ds.absarc(0, -1.5, 2.15, Math.PI - .62, .62, true); const dt = mesh(new T.ExtrudeGeometry(ds, { depth: .08, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3, curveSegments: 40 }), mat(0x2b2f42, .2, { metalness: .4 }), 0, .98, .1, desk); dt.rotation.x = Math.PI / 2; dt.scale.set(1, .75, 1); 
    const front = mesh(new T.CylinderGeometry(2.7, 2.55, .92, 48, 1, true, -.92, 1.84), mat(0x171a2a, .45, { side: T.DoubleSide }), 0, .47, -1.0, desk); front.scale.z = .75; const strip = mesh(new T.CylinderGeometry(2.715, 2.715, .035, 48, 1, true, -.92, 1.84), S.own(new T.MeshBasicMaterial({ color: new T.Color(2.4, .45, 1.8), side: T.DoubleSide })), 0, .74, -1.0, desk); strip.scale.z = .75; strip.castShadow = false;
    const logo = mesh(new T.PlaneGeometry(1.7, .42), S.own(new T.MeshBasicMaterial({ transparent: true, map: S.paint(768, 192, (g, w, h) => { g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 82px "Chakra Petch",sans-serif'; g.save(); g.translate(w / 2, 90); g.transform(1, -.09, 0, 1, 0, 0); g.fillText('DIAGONALLY', 0, 0); g.fillStyle = '#7ff0ff'; g.fillText('SPEAKING', 0, 78); g.restore(); }) })), 0, .42, 1.08, desk); logo.castShadow = false;
    // Dexter: a small bishop with his mitre folded over, a blazer, and a microphone of his own
    const blaz = mat(0x26407a, .7), dx = A.dex = S.actor('b', { color: '#e9d3a6', fold: 1, mood: -.8, sleeve: blaz, scale: .98 }); dx.root.position.set(-1.15, .32, -.25); dx.base = .16; mesh(box(.9, .32, .8), dark, -1.15, .16, -.3, scene); dx.wear(S.robe(.165, .62, blaz), .86); const lap = new T.Group(); for (const s of [-1, 1]) { const l = mesh(box(.1, .27, .02), mat(0x1b2f5c, .6), s * .085, -.17, .235, lap); l.rotation.set(-.2, 0, s * .3); } mesh(box(.11, .25, .015), S.lin, 0, -.16, .222, lap).rotation.x = -.2; const tie = mesh(box(.05, .23, .02), mat(0xc0243a, .5), 0, -.17, .235, lap); tie.rotation.x = -.2; dx.wear(lap, .87); mesh(ball(.03), mat(0xc0243a, .5), 0, -.045, .215, lap);
    const mic = new T.Group(); mesh(cyl(.028, .022, .2, 14), S.black, 0, 0, 0, mic); mesh(ball(.055, 18, 14), mat(0x8a90a0, .4, { metalness: .8 }), 0, .13, 0, mic); mic.position.set(0, -.05, .07); mic.rotation.x = 1.6; dx.hand('l').add(mic); set.mic = mic; S.POSE.rest0 = 0;
    const md = A.mod = S.actor('r', { color: '#a9b0be', mood: -.2 }); md.root.position.set(1.2, .3, -.25); md.base = -.16; mesh(box(.9, .3, .8), dark, 1.2, .15, -.3, scene); md.wear(S.glasses(.125, .085, S.black), 1.155).position.z = .4; const hp = new T.Group(); mesh(new T.TorusGeometry(.37, .025, 8, 28, Math.PI), S.black, 0, 0, 0, hp); for (const s of [-1, 1]) mesh(cyl(.09, .09, .07, 18), S.black, s * .37, -.02, 0, hp).rotation.z = Math.PI / 2; md.wear(hp, 1.14); const cards = mesh(box(.2, .28, .02), S.lin, .05, -.12, .06, md.hand('l')); cards.rotation.x = 1.2;
    for (const x of [1.75, .55]) { const g = new T.Group(); g.position.set(x, 1.0, .33); scene.add(g); if (x > 1) { mesh(cyl(.055, .045, .13, 20), mat(0xeb5fa8, .4), 0, .065, .02, g); mesh(new T.TorusGeometry(.035, .01, 8, 16), mat(0xeb5fa8, .4), .06, .07, .02, g); } }
    // the caller's screen: a lit box with the caller in it
    const tv = new T.Group(); tv.position.set(3.4, 1.15, -1.15); tv.rotation.y = -.5; scene.add(tv); for (const [w, h2, x, y] of [[1.6, .1, 0, 1.62], [1.6, .1, 0, -.05], [.1, 1.76, -.8, .79], [.1, 1.76, .8, .79]]) mesh(box(w, h2, .7), dark, x, y, -.1, tv); const bk = mesh(new T.PlaneGeometry(1.55, 1.7), S.own(new T.MeshBasicMaterial({ map: S.paint(256, 256, (g, w, h) => { const k = g.createLinearGradient(0, 0, w, h); k.addColorStop(0, '#24406a'); k.addColorStop(1, '#6a2a5a'); g.fillStyle = k; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 5; i++) g.fillRect(16 + i * 48, 40 + i % 2 * 26, 34, 150); }) })), 0, .79, -.43, tv); mesh(cyl(.05, .05, 1.2, 12), trim, 0, -.6, -.1, tv); mesh(cyl(.4, .45, .05), dark, 0, -1.12, -.1, tv); const tl = new T.PointLight(0xffe2c8, 2.6, 3, 1.6); tl.position.set(.3, 1.2, .75); tv.add(tl);
    const plate = mesh(new T.PlaneGeometry(1.0, .16), S.own(new T.MeshBasicMaterial({ map: S.paint(512, 82, () => {}) })), 0, .1, .4, tv); const label = s => { const { c, g } = plate.material.map.userData; g.fillStyle = '#b0123c'; g.fillRect(0, 0, 512, 82); g.fillStyle = '#fff'; g.font = '700 42px "Chakra Petch",sans-serif'; g.textAlign = 'center'; g.fillText(s, 256, 56); plate.material.map.needsUpdate = true; };
    const cp = A.cp = S.actor('p', { color: '#d8b27c', mood: .5, scale: 1.0 }), cq = A.cq = S.actor('q', { color: '#f0e2c0', mood: -.7, scale: .84 }); cp.root.position.set(0, .12, -.08); cq.root.position.set(0, .04, -.12); tv.add(cp.root, cq.root); cp.wear(S.collar(.14), .62).visible = false; const helm = mesh(new T.SphereGeometry(.3, 24, 12, 0, TAU, 0, Math.PI / 2), mat(0x5a6b45, .6), 0, 0, 0); mesh(new T.TorusGeometry(.305, .02, 8, 30), mat(0x4b5a3a, .6), 0, 0, 0, helm).rotation.x = Math.PI / 2; cp.wear(helm, 1.03); cq.root.visible = false; label('LINE 1: A PAWN');
    // the sponsor's product, and the knight
    const mt = set.mt = new T.Group(); const mm = mat(0xffffff, .7, { map: S.paint(512, 256, (g, w, h) => { g.fillStyle = '#4c5a3c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = ['#39452c', '#6d7a50', '#2c3422'][i % 3]; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 50, 12 + rnd() * 24, rnd() * 3, 0, 7); g.fill(); } g.fillStyle = '#f4f0dc'; g.font = '800 78px "Chakra Petch",sans-serif'; g.textAlign = 'center'; g.fillText('CASTLE FIRM', w / 2, 120); g.font = '600 38px "Chakra Petch",sans-serif'; g.fillText('TACTICAL MATTRESS', w / 2, 182); }) }), side = mat(0x39452c, .8); const mb = new T.Mesh(S.own(box(1.5, .95, .26)), [side, side, side, side, mm, side]); mb.castShadow = mb.receiveShadow = true; mb.position.y = .5; mt.add(mb); for (let i = 0; i < 4; i++) mesh(box(.24, .16, .26), side, -.6 + i * .4, 1.05, 0, mt); mt.position.set(-2.6, -1.4, .55); mt.rotation.y = .42; scene.add(mt); set.mtTo = -1.4;
    const kn = A.kni = S.actor('n', { color: '#7a4a2c', mood: -.5, brow: 0x2a1408, scale: .95 }); kn.root.position.set(4, -3, 0); kn.root.visible = false; scene.add(kn.root); set.kt = -1;
    const forks = set.forks = new T.Group(); forks.visible = false; scene.add(forks); for (const [x, y, z, tx, ty, tz] of [[-.2, 2.35, .3, -.95, 1.95, .1], [-.35, 1.16, 1.0, -1.95, 1.0, 1.05]]) { const a = new T.Vector3(x, y, z), b = new T.Vector3(tx, ty, tz), l = a.distanceTo(b), g = new T.Group(); mesh(cyl(.025, .025, l - .15, 8), S.own(new T.MeshBasicMaterial({ color: new T.Color(3, .25, .2) })), 0, l / 2 - .08, 0, g); mesh(new T.ConeGeometry(.08, .18, 14), S.own(new T.MeshBasicMaterial({ color: new T.Color(3, .25, .2) })), 0, l - .09, 0, g); g.position.copy(a); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.traverse(o => { o.castShadow = false; }); forks.add(g); }
    // studio furniture and light
    const air = mesh(box(.95, .3, .1), S.own(new T.MeshBasicMaterial({ map: S.paint(256, 80, (g, w, h) => { g.fillStyle = '#c3102e'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 46px "Chakra Petch",sans-serif'; g.textAlign = 'center'; g.fillText('ON AIR', w / 2, 56); }), color: new T.Color(1.7, 1.7, 1.7) })), 0, 3.86, -2.55, scene);
    for (const s of [-1, 1]) { const r = new T.Group(); r.position.set(s * 3.1, 3.3, 1.6); r.lookAt(0, 1.4, 0); scene.add(r); mesh(new T.TorusGeometry(.36, .05, 10, 36), S.own(new T.MeshBasicMaterial({ color: new T.Color(3, 2.9, 2.6) })), 0, 0, 0, r).castShadow = false; mesh(cyl(.03, .03, 3.3, 8), dark, s * 3.12, 1.65, 1.55, scene); }
    const key = new T.SpotLight(0xfff0dc, 95, 14, .75, .6, 1.7); key.position.set(-1.4, 4.6, 5); key.target.position.set(0, 1.1, -.4); key.castShadow = true; key.shadow.mapSize.set(q > 1 ? 2048 : 1024, q > 1 ? 2048 : 1024); key.shadow.bias = -.0005; key.shadow.normalBias = .02; key.shadow.radius = 4; scene.add(key, key.target);
    for (const [c, x, y, z, i] of [[0xff4fc0, -3.4, 2.6, -1.6, 16], [0x3fd6ff, 3, 3, -2, 16], [0xffffff, 2.4, 2.6, 3, 7]]) { const l = new T.PointLight(c, i, 9, 1.7); l.position.set(x, y, z); scene.add(l); } scene.add(new T.HemisphereLight(0x9fb4ff, 0x20182a, .75));
    set.view = 'title'; set.clock = 9; set.chatN = 0; set.dir = {
      chart() { set.view = 'chart'; set.vt = 0; }, callPawn() { label('LINE 1: A PAWN'); cp.root.visible = true; cq.root.visible = false; }, callQueen() { set.view = 'title'; label('LINE 2: THE QUEEN'); cp.root.visible = false; cq.root.visible = true; }, mattress() { set.mtTo = 0; set.view = 'sponsor'; }, chat() { set.fast = 1; set.view = 'chat'; }, knight() { set.kt = 0; set.mtTo = 0; }, fork() { forks.visible = true; }, sweat() { set.view = 'fork'; dx.mood = 1; }, taken() { set.steal = 0; forks.visible = false; } };
    function screens(t) {
      let { g } = wall.userData; const W = 1024, H = 512, title = (s, y, sz, c) => { g.fillStyle = c || '#fff'; g.font = `800 ${sz}px "Chakra Petch",sans-serif`; g.fillText(s, W / 2, y); }; const k = g.createLinearGradient(0, 0, W, H); k.addColorStop(0, '#1a1040'); k.addColorStop(1, '#0c3a5a'); g.fillStyle = k; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 26; for (let i = -6; i < 14; i++) { g.beginPath(); g.moveTo(i * 110 + t * 20 % 110, 0); g.lineTo(i * 110 + 420 + t * 20 % 110, H); g.stroke(); } g.textAlign = 'center';
      if (set.view === 'title') { title('DIAGONALLY', 190, 132); title('SPEAKING', 310, 132, '#7ff0ff'); title('with Dexter Fianchetto', 392, 48, '#ff9ad8'); title('“One colour of square. Every opinion.”', 458, 34, '#c9d2ff'); }
      else if (set.view === 'chart') { title('CAN KNIGHTS GO STRAIGHT?', 74, 54); const u = ease((set.vt || 0) / .8); for (const [x, v, c, s] of [[260, .67, '#ff5fae', '72% never'], [700, .33, '#5fe3ff', '28% no reply']]) { g.fillStyle = c; g.fillRect(x - 90, 420 - 300 * v * u, 260, 300 * v * u); g.fillStyle = '#fff'; g.font = '800 46px "Chakra Petch",sans-serif'; g.fillText(s, x + 40, 405 - 300 * v * u); } g.font = '500 28px "Chakra Petch",sans-serif'; g.fillStyle = '#c9d2ff'; g.fillText('Source: a survey by Dexter Fianchetto. n = 3. Margin of error: Dexter Fianchetto.', W / 2, 474); }
      else if (set.view === 'sponsor') { title('CASTLE FIRM', 170, 120, '#e8f0c0'); title('Memory foam. No memory of losing.', 262, 46); title('CODE: BISHOPPAIR', 372, 70, '#ff9ad8'); title('Half a bishop off. Not a floatation device. Not a legal castling partner.', 456, 28, '#c9d2ff'); }
      else if (set.view === 'chat') { title('SQUARES VISITED', 84, 58); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const on = (i + j) % 2; g.fillStyle = on ? '#5fe3ff' : '#2a2140'; g.fillRect(180 + i * 42, 120 + j * 42, 40, 40); } g.textAlign = 'left'; g.fillStyle = '#5fe3ff'; g.font = '800 64px "Chakra Petch",sans-serif'; g.fillText('32: yes', 590, 240); g.fillStyle = '#b9a8e0'; g.fillText('32: never', 590, 330); g.fillStyle = '#fff'; g.font = '500 30px "Chakra Petch",sans-serif'; g.fillText('Career total, 1475 to now', 590, 392); }
      else { title('FORKED', 230, 190, Math.sin(t * 5) > 0 ? '#ff5f6e' : '#ff9aa4'); title('Dexter  +  1 mattress', 330, 60); title('Engine evaluation: no', 412, 42, '#c9d2ff'); }
      wall.needsUpdate = true; g = chat.userData.g; g.fillStyle = '#0d0f1a'; g.fillRect(0, 0, 384, 640); g.fillStyle = '#20253a'; g.fillRect(0, 0, 384, 58); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 28px "Chakra Petch",sans-serif'; g.fillText('CHAT  ·  4,100 live', 18, 38); for (let i = 0; i < 10; i++) { const n = set.chatN - i; if (n < 0) continue; const y = 612 - i * 56; g.fillStyle = ['#ff8ad0', '#7ff0ff', '#ffd479', '#a6f08a', '#c0a6ff'][n % 5]; g.font = '700 21px "Chakra Petch",sans-serif'; g.fillText(['pawn_enjoyer', 'h_file_harriet', 'en_passant', 'rook_on_a1', 'zugzwang'][n * 3 % 5], 18, y - 22); g.fillStyle = '#e6e9f5'; g.font = '500 23px "Chakra Petch",sans-serif'; g.fillText(CHAT[n * 7 % CHAT.length], 18, y + 2); } chat.needsUpdate = true;
    }
    set.tick = (dt, t) => {
      set.vt = (set.vt || 0) + dt; set.clock += dt; if (set.clock > (set.fast ? .28 : .6)) { set.clock = 0; set.chatN++; screens(t); }
      mt.position.y += (set.mtTo - mt.position.y) * (1 - Math.exp(-dt * 6));
      if (dx.tip) dx.tip.rotation.z = -1.15 + Math.sin(dx.t * 9) * .1 * (dx.talk > .1 ? 1 : .2);
      if (set.kt >= 0) { set.kt += dt; kn.root.visible = true; const P = [[4.2, 0, 2.4], [2.9, 0, 1.3], [1.6, .0, 1.3], [0, 1.0, .12]], k = clamp(set.kt / .75, 0, 1) * 3, i = Math.min(2, Math.floor(k)), f = k - i, a = P[i], b = P[i + 1]; kn.root.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + Math.sin(f * Math.PI) * (i === 2 ? 1 : .4), a[2] + (b[2] - a[2]) * f); const l = set.kt - .75; kn.root.scale.y = .95 * (l > 0 ? 1 - Math.exp(-l * 7) * Math.cos(l * 22) * .28 : 1.08); kn.base = i < 2 ? -1 : 0; desk.position.y = l > 0 ? -Math.exp(-l * 9) * Math.sin(l * 30) * .05 : 0; }
      forks.children.forEach((g, i) => g.scale.setScalar(1 + Math.sin(t * 7 + i) * .04));
      if (set.steal !== undefined && set.steal < 1) { if (!set.steal) scene.attach(mic); set.steal = Math.min(1, set.steal + dt * 1.6); const v = new T.Vector3(); kn.hand('r').getWorldPosition(v); mic.position.lerp(v, set.steal); if (set.steal >= 1) { kn.hand('r').add(mic); mic.position.set(0, -.08, .07); mic.rotation.set(1.6, 0, 0); mic.scale.setScalar(1.3); } }
    };
    for (const k in A) if (!A[k].root.parent) scene.add(A[k].root);
    set.targets = { dex: [-1.15, 1.6, -.2], mod: [1.2, 1.5, -.2], cp: [3.4, 1.9, -1], cq: [3.4, 1.9, -1], kni: [0, 2.1, .1] };
    return set;
  }

  // ================= the director =================
  function create(ctx) {
    const flat = !!ctx.textOnly || !ctx.T, T = ctx.T, S = { active: false, scene: null, camera: flat ? null : new T.PerspectiveCamera(40, 16 / 9, .05, 60), line: null, prompt: null, label: '', id: '', result: '' };
    const sfx = (n, o) => { if (ctx.sfx) ctx.sfx(n, o || {}); }; let seed = 1692, aspect = 16 / 9, set = null, kit = null, queue = [], cur = null, t = 0, clock = 0, dur = 0, guilt = 0, picked = false, over = false, piece = null, shot = null, talkT = 0;
    const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }; // its own dice, so a scene is the same each time
    const fill = x => x.replace('{P}', PNAME[piece && piece.type] || 'knight').replace('{EXCUSE}', EXCUSE[piece && piece.type] || EXCUSE.n);
    function start(ev) {
      finish(true); piece = ev.p || { type: 'n', side: 'w' }; S.id = ev.id; queue = (ev.id === 'trial' ? TRIAL : PUNDIT).slice(); guilt = 0; picked = false; over = false; clock = 0; S.active = true; S.result = ''; S.label = ev.id === 'trial' ? 'SALEM, 1692' : 'DIAGONALLY SPEAKING';
      if (!flat) { seed = 1692; kit = shop(T, rnd); set = ev.id === 'trial' ? salem(kit, ctx.q === undefined ? 2 : ctx.q, piece) : studio(kit, ctx.q === undefined ? 2 : ctx.q, rnd); S.scene = set.scene; }
      next();
    }
    function next() {
      if (!queue.length) { if (S.id === 'trial' && !picked) { picked = true; S.result = guilt > 0 ? 'guilty' : 'acquitted'; queue = (guilt > 0 ? GUILTY : ACQUITTED).slice(); } else return end(); }
      cur = queue.shift(); t = 0; if (cur.ask) { S.line = null; S.prompt = { text: fill(cur.ask), options: cur.opts.map(o => o.o), left: 6 }; dur = 6; sfx('prompt'); } else { S.prompt = null; S.line = { who: cur.s, text: fill(cur.x) }; dur = seconds(S.line.text === cur.x ? cur : { s: cur.s, x: S.line.text }, S.id); if (cur.f) sfx(cur.f, { k: 1 }); }
      if (cur.c && (!shot || shot.id !== cur.c)) { shot = Object.assign({ id: cur.c, t: 0 }, SHOTS[S.id][cur.c]); sfx('cut', { k: .3 }); } if (shot) { shot.t = 0; shot.d = dur; }
      if (set) { for (const k in set.A) set.A[k].pose = kit.POSE[cur.a && cur.a[k]] || kit.POSE.rest; if (cur.do && set.dir[cur.do]) set.dir[cur.do](); set.stare = cur.c === 'duckPush';
        const who = HEAD[cur.s], at = set.targets[who]; for (const k in set.A) { const A = set.A[k], p = new T.Vector3(); A.root.getWorldPosition(p); if (k === who || !at) { A.yawTo = 0; A.lookTo = [0, .1]; continue; } let y = Math.atan2(at[0] - p.x, at[2] - p.z) - (A.base + (A.root.parent && A.root.parent !== set.scene ? A.root.parent.rotation.y : 0)); y = Math.atan2(Math.sin(y), Math.cos(y)); A.yawTo = clamp(y, -.55, .55) * .6; A.lookTo = [clamp(y, -1, 1), clamp((at[1] - p.y - 1.2) * .5, -.8, .8)]; } }
    }
    function choose(i) { if (!cur || !cur.ask) return false; const o = cur.opts[i]; if (!o) return false; guilt += o.g; queue = o.then.concat(queue); sfx('pick'); next(); return true; }
    function end() { if (over) return; const r = S.id === 'trial' ? S.result || 'acquitted' : 'done'; finish(); if (ctx.D && ctx.D.sceneDone) ctx.D.sceneDone(r); }
    function finish(quiet) { over = true; S.active = false; S.line = S.prompt = null; S.label = ''; cur = null; shot = null; queue = []; if (kit) { for (const x of kit.junk) x.dispose(); if (set && set.key) set.key.dispose(); } kit = set = null; S.scene = null; }
    function look() {
      const s = shot || { p: [0, 2, 6], q: [0, 2, 6], l: [0, 1, 0], f: 40, w: .6, t: 0, d: 1 }, k = ctx.calm ? .4 : ease(s.t / Math.max(1, s.d)), C = S.camera, a = s.p, b = s.q || s.p; C.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
      if (!ctx.calm) { C.position.x += Math.sin(clock * .9) * .012; C.position.y += Math.sin(clock * 1.3) * .009; } // held by a tired pawn
      // a tall screen keeps the middle part of the picture and sees more above and below
      const h = Math.tan(s.f * Math.PI / 360), wide = h * 16 / 9 * (aspect < 1.3 ? s.w : 1); C.fov = Math.min(82, 2 * Math.atan(Math.max(h, wide / aspect)) * 180 / Math.PI); C.aspect = aspect; C.lookAt(s.l[0], s.l[1], s.l[2]); C.updateProjectionMatrix();
    }
    S.on = ev => { if (ev.type === 'scene' && (ev.id === 'trial' || ev.id === 'pundit')) start(ev); };
    S.update = function (dt) {
      if (!S.active) return; t += dt; clock += dt; if (S.id === 'trial' && clock > 5) S.label = guilt > 0 ? 'THE COURT LEANS: WITCH' : guilt < 0 ? 'THE COURT LEANS: NOT A WITCH' : 'THE COURT IS UNDECIDED';
      if (shot) shot.t += dt; const speak = cur && !cur.ask && t < dur - .35 ? HEAD[cur.s] : ''; if (speak && (talkT -= dt) <= 0) { talkT = cur.s === 'Dexter' ? .085 : .13; if (!/^(Duck|Frog)$/.test(cur.s)) sfx('talk', { k: .3, who: cur.s }); }
      if (set) { for (const k in set.A) { const A = set.A[k]; kit.act(A, dt, speak === k || (speak === 'j1' && k === 'j1')); A.root.rotation.y = A.base; } set.tick(dt, clock, speak); look(); }
      if (S.prompt) S.prompt.left = Math.max(0, dur - t); if (t >= dur) { if (cur.ask) choose(cur.def); else next(); }
    };
    S.press = i => S.active && t > .25 ? choose(i) : false;
    S.skip = () => { if (S.active) { if (S.id === 'trial' && !S.result) S.result = guilt > 0 ? 'guilty' : 'acquitted'; end(); } };
    S.resize = a => { aspect = a || 16 / 9; if (S.active && S.camera) look(); };
    return S;
  }
  return { create, SCRIPT, SFX, SHOTS };
});
