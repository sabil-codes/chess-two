// The listening room: the psychiatry side of Dr. Hanan's office. The interview is the game: which question, in which manner, and what to
// do with a silence. Pure, shared by the server and the page (window.ZooMind, Z.Mind): no clock, no chance of its own.
// A visit is a case (zoo/mind-cases*.js) and a list of moves; `replay` gives the same visit from the same list, so the page plays by itself
// and the server plays it again at the end, grades it and decides the hearts.
//   M.add(case)   M.start(id)   M.move(run, [what, ...])   M.replay(id, log)   M.grade(run)   M.wrong(case)   M.act(s, a, at, k)   M.upgrade(s)
// MOVES  ['ask', question, 'o'|'k'|'s'] in an open, a kind or a straight way   ['say', 'feel'|'wait'|'sum']   ['test', [ids]]
//        ['see', part, option] the mental state   ['pin', condition, slot, note]   ['off', condition, slot]   ['slip'] a note that did not fit
//        ['dx', condition]   ['spec', i]   ['next', i]
// PHASES room -> spec (if the case has one) -> next -> done. A first wrong name: Dr. Slowe's second opinion, and back to the room once.
// TRUST  0 to 10. The right manner and a well-timed answer to a feeling raise it; some things are only told once there is enough of it,
//        and until then the patient dodges, as people do. A dodged question may be asked again.
// CASE   id, level 1..5, dx, dxs [other conditions on the board], who {sp, name, is, age}, door: the referral, open: first words, look: what is
//        seen, love / hate: the manner this one warms to or not, mse {part: [accepted options, best first]}, ask {question: answer}, test {id: {say,
//        <number>: [lo, hi], tags}}, must [tests that rule something out], ok [sensible tests], key [questions], safe: 1 if safety has to be asked,
//        dim [lines]: what a clouded mind says to everything the case leaves out,
//        spec {q, of}, next {q, of}, back: the second opinion, why {condition: why it is not that}, learn, point, later: a card from the patient, src
// ANSWER 'text' or ['text', 'tags', {need: trust, dodge: 'text', see: 'what is seen meanwhile', face: a mood, feel: 1 (a feeling that wants an
//        answer), days / act / after: lengths of time in days (see mind-dsm.js)}]. What a case leaves out gives the healthy answer of the bank.
// The patients are visitors from elsewhere. The zoo's own animals never get any of this: they can only play a patient, as actors do.
(function (root, make){
  if (typeof module === 'object' && module.exports){ let doc = null; try { doc = require('./doc.js'); } catch (e) {} module.exports = make(require('./mind-dsm.js'), doc); } else root.ZooMind = make(root.ZooMindDsm, root.ZooDoc);
})(typeof self === 'undefined' ? this : self, function (D, Doc){
  'use strict';
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), DAY = 864e5, CASES = [], BY = {};
  const WAY = { o: 'Open', k: 'Kind', s: 'Straight' };
  // ---------- the bank: the same questions stand open for everybody, so the list never gives anything away ----------
  // id: [group, short name, open, kind, straight, the manners that suit it, the answer of somebody without that trouble, its tags, minutes]
  const ASK = {
    story: ['The story', 'What brings you', 'Tell me what brings you here.', 'It takes something to come here. Where would you like to begin?', 'What is the problem?', 'ok', 'It was not my idea. But I am here now.', ''],
    since: ['The story', 'Since when', 'How has this been, over time?', 'It can be hard to say when a thing began. Roughly?', 'When did it start, and is it there every day?', 's', 'I could not say.', ''],
    begin: ['The story', 'What happened then', 'What was going on in your life when it began?', 'Often something happens around that time. Was there anything?', 'Did anything happen before it started?', 'ok', 'Nothing. An ordinary week.', ''],
    course: ['The story', 'Steady or in waves', 'How does it change from day to day?', 'Some have better hours. Do you?', 'Is it always there, or does it come and go?', 'os', 'About the same, I think.', ''],
    before: ['The story', 'Ever before', 'Have there been other times like this?', 'Many have been here before. Have you?', 'Have you had this before?', 'ks', 'No. This is the first time.', ''],
    low: ['Feelings', 'Mood', 'How have your spirits been?', 'Lots of us have gray weeks. Have you?', 'Are you sad most of the day?', 'ok', 'My mood is fine. A bit silly, if anything.', ''],
    joy: ['Feelings', 'Pleasure', 'What do you enjoy these days?', 'Sometimes the nice things stop being nice. Has that happened?', 'Have you lost interest in things?', 'ok', 'Oh, plenty. Lunch. The radio. Lunch again.', 'lightgets notfull'],
    worry: ['Feelings', 'Worry', 'What is on your mind when it is quiet?', 'Everybody worries. Does yours ever get out of hand?', 'Do you worry too much?', 'ok', 'No more than the next animal.', ''],
    panic: ['Feelings', 'Sudden fear', 'Tell me about the most frightened you have been lately.', 'Some get sudden storms of fear in the body. Does that happen to you?', 'Do you have sudden attacks of fear?', 'ks', 'No, nothing like that.', ''],
    fear: ['Feelings', 'What is avoided', 'Is there anything you go out of your way for?', 'Most of us step around something. What is yours?', 'Do you avoid things or places out of fear?', 'ok', 'Only my cousin\u2019s cooking.', ''],
    judge: ['Feelings', 'Being watched by others', 'How is it for you when others are looking?', 'Being looked at is hard for many. For you too?', 'Are you afraid of being judged?', 'ok', 'They can look. I am used to it.', ''],
    anger: ['Feelings', 'Temper', 'How is your patience at the moment?', 'When we are worn out, we snap. Do you?', 'Are you irritable?', 'ok', 'Patient as a pond.', ''],
    high: ['Feelings', 'Times of too much energy', 'Tell me about your very best weeks.', 'Some have times when they feel almost too good and need no sleep. Have you?', 'Have you ever had days of far too much energy?', 'ks', 'No. My good days are ordinary good days.', 'nohigh'],
    guilt: ['Feelings', 'How you see yourself', 'What do you think of yourself lately?', 'We can be hard on ourselves. Are you?', 'Do you feel guilty or worthless?', 'ok', 'I like myself well enough. Most mornings.', 'selfworth'],
    hope: ['Feelings', 'The future', 'What do you see when you look ahead?', 'Hope can get thin. How is yours?', 'Do you feel hopeless?', 'ok', 'Spring, I suppose. Spring is reliable.', ''],
    sleep: ['Body', 'Sleep', 'Tell me about your nights.', 'Nights can be long. How are yours?', 'How many hours do you sleep?', 'os', 'I sleep like a stone. A stone with a pillow.', ''],
    energy: ['Body', 'Energy', 'How far does your energy carry you?', 'Being tired is not laziness. Are you tired?', 'Do you have less energy than usual?', 'os', 'It lasts until supper, and that is far enough.', ''],
    food: ['Body', 'Appetite', 'How is it with food?', 'Food can stop tasting of anything. Has it?', 'Has your appetite changed?', 'os', 'Same as ever, thank you.', ''],
    focus: ['Body', 'Focus', 'What happens when you sit down to do something?', 'A tired mind wanders. Does yours?', 'Do you have trouble concentrating?', 'os', 'I can read a whole page. If it is a good one.', ''],
    tense: ['Body', 'Tension', 'Where do you feel it in your body?', 'Bodies keep score. Is yours tight anywhere?', 'Are your muscles tense? Are you restless?', 'os', 'Nowhere. I am quite a loose animal.', ''],
    ache: ['Body', 'Symptoms', 'What does your body tell you?', 'Is there something in your body that worries you?', 'Any pains, a racing heart, hot or cold?', 'os', 'It does what it should.', ''],
    loops: ['Thoughts', 'Unwanted thoughts', 'Are there thoughts that come by themselves?', 'Nearly everybody has odd thoughts pop up. Do any get stuck?', 'Do you have thoughts you cannot get rid of?', 'k', 'They come, they go. Like buses.', 'noobsession'],
    ritual: ['Thoughts', 'Things that must be done', 'Is there anything you do in a certain way?', 'Many have little habits that must be just so. Have you?', 'Do you check, count or wash again and again?', 'k', 'I tap the door for luck. Once.', ''],
    order: ['Thoughts', 'Rules and order', 'How do you like things to be done?', 'Some of us need things just right. Do you?', 'Are you a perfectionist?', 'ok', 'Good enough is good enough.', ''],
    keep: ['Thoughts', 'Parting with things', 'Tell me about the things you keep.', 'Throwing things out is hard for many. For you?', 'Can you throw things away?', 'ok', 'Out it goes, if it has holes.', ''],
    voices: ['Thoughts', 'Hearing or seeing things', 'Have you noticed anything others did not?', 'When minds are under strain, some hear or see things others do not. Has that happened?', 'Do you hear voices or see things?', 'k', 'No. Only the radiator.', 'nopsy'],
    belief: ['Thoughts', 'Something going on', 'Is there anything going on around you that I should know?', 'Sometimes a thing is clear to us and nobody believes it. Is it like that?', 'Do you think somebody is after you?', 'ok', 'Nothing more than the usual gossip.', ''],
    memory: ['Thoughts', 'Memory', 'How is your memory treating you?', 'Names slip away from all of us. How is it for you?', 'Do you forget things?', 'ok', 'I remember what I need, and also every advertising song.', ''],
    trauma: ['Before now', 'Something terrible', 'Is there something in your life that was very hard?', 'Many have been through something frightening. If you have, you need not tell me the details.', 'Did something terrible happen to you?', 'k', 'No, thank goodness.', ''],
    echo: ['Before now', 'Does it come back', 'What does it do to you today?', 'Such things can come back by themselves. Do they?', 'Do you have nightmares or flashbacks?', 'k', 'Nothing comes back that I did not invite.', ''],
    loss: ['Before now', 'Losses', 'Have you had to say goodbye to anybody?', 'Loss leaves long shadows. Has there been one?', 'Has somebody close to you died?', 'ok', 'Nobody has died, touch wood.', 'nogrief'],
    child: ['Before now', 'Childhood and school', 'What were you like when you were small?', 'School is not easy for everybody. How was it for you?', 'Were you like this as a child?', 'ok', 'Small, sticky, happy.', ''],
    patterns: ['Before now', 'Routines, interests, senses', 'What do you love, and what can you not stand?', 'Some of us feel sounds and changes more than others. Do you?', 'Do noises or changes upset you?', 'ok', 'I like a bit of everything.', ''],
    health: ['Before now', 'Illnesses', 'How has your health been?', 'Body and mind share one house. Any illnesses?', 'Do you have any illnesses?', 'os', 'Never ill. I had a splinter once.', ''],
    meds: ['Before now', 'Medicines', 'What do you take, if anything?', 'It is easy to forget the little pills. Do you take any?', 'Which medicines do you take?', 's', 'None at all.', ''],
    family: ['Before now', 'Family', 'Tell me about your family.', 'Minds run in families, like ears do. Anything in yours?', 'Has anybody in the family had troubles of the mind?', 'ok', 'All peculiar, none ill.', ''],
    work: ['Life now', 'Work and days', 'How is all this changing your days?', 'It can make everything heavier. What has become hard?', 'Does it stop you from doing your work?', 'ok', 'I get everything done, more or less.', ''],
    friends: ['Life now', 'Others', 'Who is around you?', 'It is easy to pull away. Have you?', 'Do you see less of your friends?', 'ok', 'I see them on Sundays. They bring cake.', ''],
    drink: ['Life now', 'Alcohol and the rest', 'What helps you through an evening?', 'Many take something to unwind. What do you take?', 'How much do you drink, and do you use anything else?', 'ks', 'A small cider at New Year. Nothing else.', 'nosub'],
    coffee: ['Life now', 'Coffee, tea, energy drinks', 'What do you drink in a day?', 'I run on tea myself. And you?', 'How many cups of coffee a day?', 'os', 'One cup of tea, if somebody makes it.', ''],
    risk: ['Life now', 'Risks and money', 'Have you done anything lately that surprised you?', 'We all do silly things. Any big ones?', 'Have you spent too much or taken risks?', 'ok', 'I bought a hat. It was on sale.', ''],
    safe: ['Safety', 'Are you safe', 'When it is at its worst, what goes through your mind?', 'When things are this heavy, some have thoughts of ending their life. Have you had such thoughts?', 'Have you had thoughts of suicide or of harming anybody?', 'ks', 'No. I want to be here. I am glad that you asked.', ''],
    other: ['Ask or look', 'Ask somebody close', 'May I ask somebody who knows you well?', 'Would it be all right if I asked somebody who knows you?', 'I need to speak to your family.', 'ok', 'They say: a good sort, the same as always.', '', 3],
    mini: ['Ask or look', 'A short test of thinking', 'May I try a few little puzzles with you?', 'These questions are the same for everybody. May I?', 'What day is it? Say the months backward.', 'ok', 'Right day, right place. The months backward without a slip, three words remembered out of three.', '', 3],
    body: ['Ask or look', 'Examine the body', 'May I have a look at you?', 'I would like to listen to your heart, if that is all right.', 'I will examine you now.', 'ok', 'Pulse, pressure and temperature are normal, the skin and the neck too. Nothing to find.', 'nomed', 4],
  };
  const Q = {}; for (const [id, a] of Object.entries(ASK)) Q[id] = { id, g: a[0], n: a[1], o: a[2], k: a[3], s: a[4], fit: a[5], a: a[6], tags: a[7], m: a[8] || 1 };
  const GROUPS = [...new Set(Object.values(Q).map(q => q.g))];
  // answering a feeling: put it in words, let the silence be, or sum up what was said
  const SAY = { feel: ['Name the feeling', 'That sounds heavy.'], wait: ['Stay quiet', '...'], sum: ['Sum up', 'Let me see if I understood you.'] };

  // ---------- the mental state: eight parts, each with its words ----------
  const MSE = {
    behave: ['Looks and behavior', { calm: 'Calm, tidy, looks at you', slowed: 'Slowed down', restless: 'Restless, on the move', tense: 'Tense, on the edge of the chair', shy: 'Avoids your eyes', neglected: 'Uncared for', drowsy: 'Sleepy, drifts off', guarded: 'Watchful, suspicious' }],
    speech: ['Speech', { normal: 'Ordinary', quiet: 'Slow and quiet', fast: 'Fast, hard to interrupt', few: 'A word at a time', detailed: 'Long and very detailed', flatvoice: 'Even, all on one note' }],
    affect: ['Mood and affect', { even: 'Even, fits the topic', low: 'Low', tearful: 'Tearful, but it moves', anxious: 'Anxious', high: 'Far too high', flat: 'Flat, hardly any movement', irritable: 'Irritable', shifting: 'Changes from minute to minute' }],
    form: ['The path of thought', { clear: 'Goes from A to B', slow: 'Slow, few thoughts', racing: 'Leaps along quick links (flight of ideas)', loose: 'The links are missing (loosened)', around: 'The long way round, but arrives (circumstantial)', drifts: 'Loses the thread' }],
    content: ['What the thoughts are about', { none: 'Nothing unusual', worry: 'Many worries', guilt: 'Guilt, worthlessness', obsession: 'Unwanted thoughts', delusion: 'A fixed false belief', grand: 'Far too great plans', longing: 'Longing for somebody', illness: 'Fear of an illness', event: 'Memories of an event', fear: 'Fear of a thing, a place or being judged', order: 'Rules and order', drink: 'The next drink', interest: 'One great interest' }],
    senses: ['Senses', { none: 'Nothing unusual', voices: 'Hears voices or sounds', visions: 'Sees things', unreal: 'The world seems unreal' }],
    cog: ['Clear mind', { clear: 'Clear and attentive', poor: 'Oriented, but focus is poor', memory: 'New memories are lost', swings: 'Attention comes and goes over weeks and days', clouded: 'Clouded, unsure of place and time' }],
    insight: ['Insight', { good: 'Good: sees it as it is', part: 'Partly', none: 'None: sees no trouble where there is some' }],
  };

  // ---------- a visit ----------
  const TRUST0 = 4, CLOCK = [0, 28, 30, 32, 34, 36], LIMIT = 400;
  const LAB = () => Doc && Doc.BANK && Doc.BANK.body ? Doc.BANK.body.test : {};
  // what can be ordered here: the doctor's own list, as far as it helps with minds, and a few more
  const TESTS = ['cbc', 'bmp', 'lft', 'thy', 'vits', 'dip', 'ecg', 'sugar', 'cxr', 'cth', 'mrh'], OWN = { tox: ['At the bedside', 'Urine drug screen', 10, { say: 'Nothing found.' }], alc: ['Blood', 'Alcohol level', 20, { say: 'Zero.' }] };
  const tests = () => { const L = LAB(), o = {}; for (const k of TESTS) if (L[k]) o[k] = L[k]; for (const k of Object.keys(OWN)) o[k] = L[k] || OWN[k]; return o; };
  const TOK = { tox: 'nosub', thy: 'nomed' }; // what a normal result rules out
  function start(id){ const c = typeof id === 'string' && has(BY, id) ? BY[id] : null; return c ? { c, t: 0, trust: TRUST0, phase: 'room', notes: [], byId: {}, asked: {}, tries: {}, heard: 0, open: 0, says: 0, sums: 0, log: [], see: {}, pins: {}, slips: 0, dx: [], spec: -1, next: -1, warm: 0, cold: 0, seen: [c.look] } : null; }
  const answerOf = (c, q) => { const a = (c.ask || {})[q]; if (a == null && c.dim && !['body', 'other', 'mini'].includes(q)) return { t: c.dim[q.length % c.dim.length], tags: [], o: {}, own: true }; if (a == null) return { t: Q[q].a, tags: Q[q].tags.split(' ').filter(Boolean), o: {}, own: false }; return typeof a === 'string' ? { t: a, tags: [], o: {}, own: true } : { t: a[0], tags: (a[1] || '').split(' ').filter(Boolean), o: a[2] || {}, own: true }; };
  const DODGE = ['I would rather talk about something else.', 'Oh, that. It is nothing. Nice curtains.', 'Do I have to answer that one?', 'Ask me something easier first.'];
  const note = (run, id, text, tags, o, name) => { const n = { id, t: text, tags, name, days: o.days, act: o.act, after: o.after }; run.notes.push(n); run.byId[id] = n; return n; };
  const warm = (run, n) => { run.trust = Math.max(0, Math.min(10, run.trust + n)); if (n > 0) run.warm += n; else run.cold -= n; };
  // what one test shows: {name, text, rows, tags}, as the doctor's engine prints it
  function slip(run, k){
    const c = run.c, L = tests()[k], own = (c.test || {})[k] || null, o = own || {}, x = L[3] || {}, rows = [];
    if (Doc && Doc.REF) for (const n of [...new Set([...(x.rows || []), ...Object.keys(o).filter(n => Doc.REF[n])])]){ const r = Doc.refOf(n, 'f'), z = o[n], v = Doc.rng(c.id + k + n)(), a = z || [r.lo + (r.hi - r.lo) * 0.2, r.lo + (r.hi - r.lo) * 0.8], p = Math.pow(10, r.d || 0), val = Math.round((a[0] + (a[1] - a[0]) * v) * p) / p; rows.push({ n: r.n, u: r.u, v: val, d: r.d, lo: r.lo, hi: r.hi, f: val < r.lo ? 'L' : val > r.hi ? 'H' : '' }); }
    const text = o.say || (own && !x.say ? '' : x.say || ''), said = text || rows.map(r => r.n + ' ' + r.v.toFixed(r.d || 0) + (r.u ? ' ' + r.u : '') + (r.f === 'L' ? ' (low)' : r.f === 'H' ? ' (high)' : '')).join(', ');
    return { k, name: L[1], text, rows, said, pic: x.pic && !own ? x.pic : null, tags: own ? (o.tags || '').split(' ').filter(Boolean) : TOK[k] ? [TOK[k]] : [] };
  }
  // one move; false if it makes no sense now (nothing changes then). run.last tells the page what came of it
  function move(run, m){
    if (!Array.isArray(m) || run.phase === 'done') return false; const c = run.c, [w, a, b, d] = m, room = run.phase === 'room'; let last = { w };
    if (w === 'ask'){
      if (!room || typeof a !== 'string' || !has(Q, a) || !has(WAY, b) || run.byId['ask:' + a]) return false;
      const q = Q[a], A = answerOf(c, a), first = !run.tries[a], suits = q.fit.includes(b), up = (suits ? 1 : a === 'other' || a === 'body' || a === 'mini' ? -1 : 0) + (c.love === b ? 0.5 : c.hate === b ? -1 : 0);
      run.tries[a] = (run.tries[a] || 0) + 1; run.t += q.m; if (first) warm(run, run.trust >= 9 && up > 0 ? 0 : up);
      const told = run.trust >= (A.o.need || 0) || run.tries[a] > 2; last = { w, q: a, way: b, up: first ? up : 0, told, text: told ? A.t : A.o.dodge || DODGE[(a.length + run.heard) % DODGE.length], see: told ? A.o.see : null, face: told ? A.o.face || c.face : A.o.face2 || 'embarrassed', feel: told && !!A.o.feel, by: a === 'other' ? c.friend || 'Somebody close' : null };
      run.heard++; run.open = told && A.o.feel ? 1 : 0; if (told){ note(run, 'ask:' + a, A.t, A.tags, A.o, q.n); if (A.o.see) run.seen.push(A.o.see); }
    } else if (w === 'say'){
      if (!room || !has(SAY, a)) return false; run.t += 1; let up = 0;
      if (a === 'sum'){ if (run.heard < 5 * (run.sums + 1)) return false; run.sums++; up = 1; const left = c.key.filter(k => k !== 'safe' && !run.byId['ask:' + k]), k = left[0]; last = { w, a, text: k ? 'Yes, that is it. Only... you have not asked me about one thing. ' + HINT(k) : 'Yes. That is all of it. Nobody ever put it so clearly.' }; }
      else { up = run.open ? 2 : -0.5; if (run.open) run.says++; last = { w, a, text: run.open ? c.thanks || '...Thank you. It is easier to say it here.' : a === 'wait' ? '...Is that a yes?' : 'I only told you the time.' }; }
      run.open = 0; warm(run, up); last.up = up;
    } else if (w === 'test'){
      const T = tests(); if (!room || !Array.isArray(a) || !a.length || a.length > 20 || new Set(a).size !== a.length || !a.every(k => typeof k === 'string' && has(T, k) && !run.byId['test:' + k])) return false;
      run.t += 3; last = { w, slips: a.map(k => { const s = slip(run, k); note(run, 'test:' + k, s.name + ': ' + s.said, s.tags, {}, s.name); return s; }) };
    } else if (w === 'see'){ if (!room || !has(MSE, a) || !has(MSE[a][1], b)) return false; run.see[a] = b; }
    else if (w === 'pin'){ if (!room || !boards(c).includes(a) || !has(D.C[a].by, b) || !has(run.byId, d)) return false; (run.pins[a] = run.pins[a] || {})[b] = d; }
    else if (w === 'off'){ if (!room || !run.pins[a] || !has(run.pins[a], b)) return false; delete run.pins[a][b]; }
    else if (w === 'slip'){ if (!room) return false; run.slips++; }
    else if (w === 'dx'){ if (!room || !boards(c).includes(a) || run.dx.includes(a)) return false; run.dx.push(a); run.ok = a === c.dx; if (run.ok) run.phase = c.spec ? 'spec' : 'next'; else if (run.dx.length < 2) run.t += 5; else run.phase = 'done'; }
    else if (w === 'spec' || w === 'next'){ if (run.phase !== w || !Number.isInteger(a) || !c[w].of[a]) return false; run[w] = a; run.phase = w === 'spec' ? 'next' : 'done'; }
    else return false;
    run.last = last; run.log.push(m); return true;
  }
  const HINT = k => ({ 'The story': 'About how it all began.', Feelings: 'About how I feel.', Body: 'About my body and my nights.', Thoughts: 'About what goes on in my head.', 'Before now': 'About before.', 'Life now': 'About my days.', 'Ask or look': 'Or perhaps ask somebody else, or have a look at me.' })[Q[k].g] || '';
  const boards = c => [c.dx, ...c.dxs];
  function replay(id, log){ const run = start(id); if (!run || !Array.isArray(log) || log.length > LIMIT) return null; for (const m of log) if (!move(run, m)) return null; return run; }
  // the board of one condition: every slot with what is pinned there, and which rules hold
  function board(run, id){ const p = run.pins[id] || {}, S = D.C[id].slots.map(x => { const n = p[x.id] && run.byId[p[x.id]]; return { x, n: n || null, ok: !!n && D.fits(x, n) }; }); return { slots: S, v: D.verdict(id, S.filter(q => q.ok).map(q => q.x.id)), looks: D.verdict(id, S.filter(q => q.n).map(q => q.x.id)) }; }
  // what this case could show in all, whether she asked or not: for the talk afterwards and the tests
  function allNotes(c){ const run = start(c.id); for (const q of Object.keys(Q)){ const A = answerOf(c, q); note(run, 'ask:' + q, A.t, A.tags, A.o, Q[q].n); } for (const k of Object.keys(tests())){ const s = slip(run, k); note(run, 'test:' + k, s.name + ': ' + s.said, s.tags, {}, s.name); } return run; }
  const evidence = (c, id) => { const all = allNotes(c), key = n => (c.key.includes(n.id.slice(4)) ? 0 : n.id.startsWith('ask:') && has(c.ask || {}, n.id.slice(4)) ? 1 : 2); return D.C[id].slots.map(x => ({ x, notes: all.notes.filter(n => D.fits(x, n)).sort((p, q) => key(p) - key(q)) })); };

  // ---------- the marks: 100 in all ----------
  function grade(run){
    const c = run.c, first = run.dx[0] === c.dx, parts = [], put = (id, name, got, of, say) => parts.push({ id, name, got: Math.max(0, Math.round(got)), of, note: say });
    const trust = Math.min(1, Math.max(0, run.trust - 3) / 5); put('trust', 'Being trusted', 12 * trust, 12, trust >= 1 ? 'They told you things they had told nobody.' : run.cold > 1 ? 'Some questions came too hard for this one.' : 'The right manner, and an answer to a feeling, open doors.');
    const keys = [...c.key, ...(c.safe ? ['safe'] : [])], miss = keys.filter(k => !run.byId['ask:' + k]); put('key', 'Asking what matters', 20 * (1 - miss.length / keys.length), 20, miss.length ? 'Not heard: ' + miss.map(k => Q[k].n.toLowerCase()).join(', ') + '.' : 'Every thread was picked up.');
    let see = 0; const wrongSee = []; for (const k of Object.keys(MSE)){ const l = c.mse[k]; if (l.includes(run.see[k])) see++; else wrongSee.push(k); } put('see', 'The mental state', 14 * see / 8, 14, see + ' of 8 parts seen as they were.');
    const B = board(run, c.dx), ok = B.v.rules.filter(r => r.ok).length / B.v.rules.length, bad = B.slots.filter(q => q.n && !q.ok).length; put('board', 'The board', 18 * ok - bad * 2 - Math.min(4, Math.max(0, run.slips - 2)), 18, B.v.ok ? 'Every rule is backed by something they said.' : 'Some rules have no proof on your board yet.');
    const must = c.must.filter(k => !run.byId['test:' + k]), good = new Set([...c.must, ...(c.fine || [])]), waste = run.notes.filter(n => n.id.startsWith('test:') && !good.has(n.id.slice(5)) && !D.C[c.dx].slots.some(x => D.fits(x, n))); put('rule', 'Ruling out the body', 10 * (c.must.length ? 1 - must.length / c.must.length : 1) - Math.min(4, waste.length), 10, must.length ? 'Not ordered: ' + must.map(k => tests()[k][1].toLowerCase()).join(', ') + '.' : waste.length ? waste.length + (waste.length === 1 ? ' test' : ' tests') + ' that could not change anything.' : '');
    put('dx', 'The diagnosis', first ? 20 : run.ok ? 10 : 0, 20, first ? '' : run.ok ? 'After the second opinion.' : '');
    if (c.spec){ const o = c.spec.of[run.spec]; put('spec', 'The finer name', o ? 4 * (o.ok || 0) : 0, 4, ''); } const o = c.next.of[run.next]; put('next', 'The first steps', o ? 6 * (o.ok || 0) : 0, 6, '');
    const over = run.t - CLOCK[c.level], late = over > 0 ? Math.min(6, Math.ceil(over / 4)) : 0; let got = -late, of = 0; for (const p of parts){ got += p.got; of += p.of; }
    const score = Math.max(0, Math.min(100, Math.round(100 * got / of))); return { score, stars: !run.ok ? 0 : score >= 82 && first ? 3 : score >= 60 && first ? 2 : 1, first, ok: !!run.ok, parts, miss, must, waste: waste.map(n => n.id.slice(5)), wrongSee, late, board: B };
  }

  // ---------- the room in the saved zoo: s.mind ----------
  // cards: {case: {n, ok, best, st, b (how well it sits, 0..5), due, at}}: a missed case comes back tomorrow, a known one later
  const BOX = [1, 1, 3, 7, 16, 35], PAID = 4, OPEN_AT = 3;
  function upgrade(s){ const d = s.mind = s.mind && typeof s.mind === 'object' && !Array.isArray(s.mind) ? s.mind : {}; if (!d.cards || typeof d.cards !== 'object' || Array.isArray(d.cards)) d.cards = {}; if (!d.day || typeof d.day !== 'object') d.day = { d: 0, paid: 0 }; if (d.open === undefined || d.open && !BY[d.open.c]) d.open = null; if (typeof d.all !== 'boolean') d.all = false; for (const k of ['n', 'night']) if (!Number.isInteger(d[k])) d[k] = 0; }
  const levelOf = d => { if (d.all) return 5; let l = 1; while (l < 5 && CASES.filter(c => c.level === l && (d.cards[c.id] || {}).ok).length >= OPEN_AT) l++; return l; };
  function act(s, a, at, k){
    const d = s.mind, day = Math.floor(at / DAY);
    switch (a.do){
      case 'start': {
        const c = typeof a.c === 'string' && has(BY, a.c) ? BY[a.c] : null; if (!c) return k.fail('Nobody of that name is waiting.'); if (c.level > levelOf(d)) return k.fail('Help a few more of the others first.');
        const x = a.pet == null ? null : s.animals.find(q => q.id === a.pet); if (a.pet != null && !x) return k.fail('That animal is not here.');
        d.n++; d.open = { n: d.n, c: c.id, pet: x ? x.id : 0, log: [], at }; return k.okay({ visit: d.open });
      }
      case 'keep': { const o = d.open; if (!o || o.n !== a.n) return k.fail('That visit is over.'); if (!replay(o.c, a.log)) return k.fail('The notes of that visit could not be read.'); o.log = a.log.map(m => m.slice(0, 4)); return k.okay(); }
      case 'leave': d.open = null; return k.okay();
      case 'end': {
        const o = d.open; if (!o || o.n !== a.n) return k.fail('That visit is over.'); const run = replay(o.c, a.log); if (!run || run.phase !== 'done') return k.fail('That visit is not finished yet.');
        const g = grade(run), q = d.cards[o.c] = d.cards[o.c] || { n: 0, ok: 0, best: 0, st: 0, b: 0, due: 0, at: 0 }; q.n++; q.at = at; q.best = Math.max(q.best, g.score); q.st = Math.max(q.st, g.stars); if (g.ok) q.ok = 1; q.b = g.first ? Math.min(5, q.b + 1) : 0; q.due = at + BOX[q.b] * DAY - DAY / 4;
        if (d.day.d !== day) d.day = { d: day, paid: 0 }; let hearts = 0; if (d.day.paid < PAID){ d.day.paid++; hearts = g.ok ? 8 + 4 * g.stars : 5; s.hearts += hearts; } d.open = null; k.count(s, 'mindcase');
        return k.okay({ said: g.ok ? 'better' : 'meh', grade: { score: g.score, stars: g.stars, ok: g.ok, hearts } });
      }
      case 'all': d.all = a.on === true; return k.okay();
      case 'night': if (!Number.isInteger(a.run) || a.run < 0 || a.run > 999) return k.fail('That did not make sense.'); d.night = Math.max(d.night, a.run); return k.okay(); // the night desk: for fun, no hearts
    }
    return k.fail('That did not make sense.');
  }
  function skip(s, dt){ if (s.mind) for (const c of Object.values(s.mind.cards)){ c.due -= dt; c.at -= dt; } }

  // ---------- is a case whole? Used by the tests; an empty list means yes ----------
  function wrong(c){
    const bad = [], say = t => bad.push(c.id + ': ' + t), texts = [], T = (t, w) => { if (typeof t !== 'string' || !t.trim()) say('no words for ' + w); else texts.push(t); };
    if (!/^[a-z][a-z0-9]{1,23}$/.test(c.id)) say('odd id'); if (!(c.level >= 1 && c.level <= 5)) say('level'); for (const x of boards(c)) if (!D.C[x]) say('no condition ' + x); if (c.dxs.length < 3 || new Set(boards(c)).size !== c.dxs.length + 1) say('three others at least, each once');
    for (const k of ['door', 'look', 'back', 'learn', 'point', 'later', 'friend']) T(c[k], k); if (!Array.isArray(c.open) || c.open.length < 2) say('two first lines'); else c.open.forEach(t => T(t, 'open')); for (const k of ['sp', 'name', 'is', 'age']) T(String(c.who[k] || ''), 'who ' + k);
    for (const k of Object.keys(MSE)){ const l = c.mse[k]; if (!Array.isArray(l) || !l.length || !l.every(x => has(MSE[k][1], x))) say('mental state ' + k); } for (const q of Object.keys(c.ask)){ if (!has(Q, q)) say('no question ' + q); const A = answerOf(c, q); T(A.t, q); if (A.o.need > 8) say(q + ' asks for too much trust'); if (A.o.need && !A.o.dodge) say(q + ' needs a dodge of its own'); if (A.o.dodge) T(A.o.dodge, q); if (A.o.see) T(A.o.see, q); }
    if (c.key.length < 5 || !c.key.every(k => has(Q, k))) say('five key questions at least'); for (const k of [...c.must, ...(c.fine || []), ...Object.keys(c.test || {})]) if (!has(tests(), k)) say('no test ' + k);
    for (const w of ['spec', 'next']){ if (w === 'spec' && !c.spec) continue; const q = c[w]; if (!q || q.of.length < 3 || q.of.filter(o => o.ok === 1).length !== 1){ say(w + ': three options, one best'); continue; } T(q.q, w); q.of.forEach(o => { T(o.t, w); T(o.why, w); }); } for (const x of c.dxs) T((c.why || {})[x], 'why not ' + x);
    const ev = evidence(c, c.dx), v = D.verdict(c.dx, ev.filter(e => e.notes.length).map(e => e.x.id)); if (!v.ok) say('the board cannot be filled: ' + v.rules.filter(r => !r.ok).map(r => r.t).join(' / '));
    for (const x of c.dxs){ const w = D.verdict(x, evidence(c, x).filter(e => e.notes.length).map(e => e.x.id)); if (w.ok && !(c.both || []).includes(x)) say('the board of ' + x + ' can be filled as well'); }
    const key = [...c.key.map(k => 'ask:' + k), ...(c.safe ? ['ask:safe'] : []), ...c.must.map(k => 'test:' + k)], enough = D.verdict(c.dx, ev.filter(e => e.notes.some(n => key.includes(n.id))).map(e => e.x.id)); if (!enough.ok) say('the key questions are not enough for: ' + enough.rules.filter(r => !r.ok).map(r => r.t).join(' / '));
    if (!Array.isArray(c.src) || c.src.length < 2 || !c.src.every(k => D.SRC[k])) say('two sources at least'); const known = new Set(Object.values(D.C).flatMap(x => x.slots.flatMap(q => q.tags))); for (const q of Object.keys(c.ask)) for (const t of answerOf(c, q).tags) if (!known.has(t)) say(q + ': no slot takes the tag ' + t);
    for (const t of texts){ if (/[\u2013\u2014]/.test(t)) say('a dash in: ' + t.slice(0, 50)); if (/\b\d+(\.\d+)?\s?(mg|mcg|units?|mL|kg|lbs?|pounds|calories|kcal)\b/i.test(t)) say('a dose or a weight in: ' + t.slice(0, 60)); }
    return bad;
  }
  const add = c => { c.must = c.must || []; c.test = c.test || {}; CASES.push(c); BY[c.id] = c; };
  return { add, start, move, replay, board, grade, evidence, answerOf, allNotes, tests, slip, wrong, upgrade, act, skip, levelOf, boards, CASES, BY, Q, GROUPS, WAY, SAY, MSE, CLOCK, PAID, OPEN_AT, TRUST0, D };
});
