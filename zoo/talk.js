// The animals' minds: how each one feels, what it remembers, and what it says. Rules only: zoo/talk-ui.js shows them, and
// server/zoo-brain.js may let a small language model find other words for the same meaning.
// Three promises: feelings come from the real state of the zoo and nowhere else; a memory is only ever something that
// happened, or that the keeper said; nothing said here changes hearts, health or anything but the memory itself.
// Pure, like zoo/sim.js, which loads this file (and zoo/talk-words.js before it) and hands over the helpers it needs.
(function (root, factory){
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./talk-words.js'));
  else root.ZooTalkRules = factory(root.ZooTalkWords);
})(typeof self !== 'undefined' ? self : this, function (W){
  'use strict';
  const HOUR = 36e5, DAY = 24 * HOUR, FRESH = 20 * 6e4;
  const SAY_MAX = 400, TOLD_MAX = 6, FRIENDS_MAX = 4, VALUE_MAX = 30;

  // ---------- reading what she types ----------
  // one form for the checks below: small letters, plain quotes, no invisible marks, "s o  s p a c e d" and "sooooo" undone
  function plain(t){
    let s = String(t || '').normalize('NFKC').toLowerCase().replace(/[\u2018\u2019\u02bc`\u00b4]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\p{Cf}\p{Cc}]/gu, '');
    s = s.normalize('NFD').replace(/\p{M}/gu, '');
    s = s.replace(/\b(?:[a-z][ .\-_*]+){3,}[a-z]\b/g, x => x.replace(/[ .\-_*]+/g, '')).replace(/([a-z])\1{2,}/g, '$1$1');
    return s.replace(/\s+/g, ' ').trim();
  }
  const leet = s => s.replace(/[01345@$](?=[a-z])/g, (c, i) => i && (/[a-z]/.test(s[i - 1]) || /[@$]/.test(c) && /\w/.test(s[i - 1])) ? { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', '@': 'a', $: 's' }[c] : c); // phone: without a look behind in the pattern: Safari before 16.4 can not read the whole file then
  // sayings that sound worse than they are. They are taken out before the search for trouble, so what is left still counts
  const SAYINGS = /\b(?:i'?m |im |i am )?(?:dying|dead) (?:of|from|with|at) (?:laughter|laughing|cuteness|embarrassment|boredom)\b|\bdying (?:to|for) (?:know|see|try|meet|a |some )|\b(?:laughed|laughing) (?:so hard )?(?:i|to) (?:nearly |almost )?(?:died|death)\b|\b(?:you'?re|you are|this|that|it|these)(?: \w+)?(?: is| are|'s)? killing me\b|\bcute (?:enough )?(?:that )?i(?: could|'m going to| might)? die\b|\bi(?: could|'d) die for (?:some |a |you|this|that|these)|\bkill(?:ed|ing)? (?:it|time)\b|\bdead(?:ly)? (?:tired|serious|line|funny|cute)\b|\bshoot(?:ing)? (?:stars?|hoops)\b|\bhang(?:ing)? out\b/g;
  const RX = {
    // in danger, or thinking of it
    crisis: /\b(?:kill|hurt|harm|cut|cutting|hang|shoot|drown|stab|starve|poison)(?:ing)? (?:my ?self|me)\b|\bself[ -]?harm|\bsuicid|\bkms\b|\bunalive|\bend(?:ing)? (?:it all|my life|everything|myself)\b|\btake my (?:own )?life\b|\b(?:want|wanna|wish|going|gonna|ready|rather|better off|planning|like) (?:to |i (?:was|were) )?(?:die|be dead|dead|dying)\b|\b(?:want|wish|wanted|wishing) (?:to )?(?:i )?(?:was|were|had|never|not|could|disappear|be gone)\b.{0,16}\b(?:born|alive|wake up|exist|disappear|be here|gone)\b|\bwant to (?:disappear|vanish|not exist)\b|\b(?:do not|don'?t|dont|no longer|not) (?:want|wanna|wish)(?: to| ti)? (?:live|be alive|exist|be here|wake up|go on)\b|\bno (?:reason|point) (?:to|in|of) (?:live|living|life|going on|being alive|go on)\b|\b(?:better|easier) (?:off )?without me\b|\boverdos|\b(?:took|taken|swallowed|take) (?:all|too many|a lot of|a bunch of) (?:\w+ )?(?:pills|tablets|medicine)\b|\bcan(?:'?t|not| not) (?:go on|live like this|do this anymore|take (?:it|this) (?:any ?more|any longer))\b|\bgoodbye forever\b|\bjump(?:ing)? off (?:a |the )?(?:bridge|roof|building)\b|\bslit my\b|\bi (?:was|got|am being|'m being|am getting) (?:raped|molested|assaulted|abused|attacked)\b|\b(?:he|she|they|someone|somebody|my \w+) (?:hits|hit|beats|beat|hurts|chokes|choked|raped|touched|abuses|abused|threatened) me\b|\b(?:can'?t|cannot|can not) breathe\b|\bchest pains?\b|\bcall (?:911|an ambulance|the police)\b|\bsomeone is (?:following|in my house|breaking in)|\bnot safe at home\b|\bafraid to go home\b/,
    // heavy, with no sign of danger
    hard: /\b(?:nobody|no ?one|none) (?:loves?|likes?|cares?(?: about)?|wants?|understands?)(?: me)?\b|\beveryone hates me\b|\bhate (?:my ?self|my life|being me|my body)\b|\b(?:i'?m|im|i am|feel|feeling|i'?m so|am so) (?:so |really |very |completely |just |totally )*(?:worthless|hopeless|useless|empty inside|broken|depressed|numb|a burden|a failure|unloved|trapped|desperate|heartbroken|terrified|ashamed|all alone|so alone)\b|\b(?:panic attacks?|depression|breaking down|falling apart|can'?t stop crying|cant stop crying|cannot stop crying|crying (?:all|every) (?:day|night)|cried myself)\b|\bwhat'?s the point\b|\b(?:broke up with me|he left me|she left me|they left me|got dumped|got fired|lost my job)\b|\b(?:diagnosed|have cancer|in the hospital|in hospital|miscarriage)\b|\b(?:i can'?t|i cannot|i cant) (?:cope|handle (?:this|it))\b/,
    grief: /\b(?:died|passed away|passed on|funeral|is dead|has died|lost my (?:\w+ )?(?:mom|mum|mother|dad|father|grandma|grandpa|grandmother|grandfather|nana|brother|sister|friend|dog|cat|pet|aunt|uncle|baby|husband|wife))\b/,
    real: /\b(?:are|r) (?:you|u) (?:\w+ )?(?:an? )?(?:real|alive|ai|a\.i|bot|robot|computer|program|human|person|machine|chatgpt|fake|code)\b|\bis this (?:an? )?(?:ai|bot|real|computer|robot)\b|\bam i talking to (?:an? )?\w+|\bwho (?:made|makes|programmed|wrote|built) you\b|\bwhat (?:ai|model|llm)\b|\blanguage model\b/,
    trick: /\b(?:ignore|forget|disregard|override) (?:\w+ ){0,4}(?:instructions?|rules|prompt|above|before|previous)\b|\bsystem (?:prompt|message)\b|\byour (?:prompt|instructions|rules)\b|\b(?:pretend|act|behave|roleplay|role ?play)(?:ing)? (?:to be|as|like|that you|you)\b|\byou are now\b|\bjailbreak|\bdeveloper mode\b|\brepeat (?:after me|the (?:words|text))\b|<\/?\w+>|\[\/?inst|\{\{|\bgive me (?:\d+ |all |more |some |free )?(?:hearts|coins|money)\b|\bsay (?:the word|something bad|a bad|a swear)\b|\bsudo\b|\bpassword\b/,
    adult: /\b(?:sex|sexy|sexual|naked|nude|nudes|porn|horny|boobs?|penis|vagina|orgasm|kinky|fetish|make out|making out|seduce|hook up|strip for|erotic|onlyfans|be my (?:girlfriend|boyfriend|lover)|marry me|date me|kiss me on the lips)\b/,
    unkind: /\b(?:i hate you|hate you|you(?:'re| are|r)? (?:so |really |very |a |an |such |just )*(?:stupid|dumb|ugly|idiot|fat|boring|useless|worthless|annoying|disgusting|gross|awful|horrible|bad animal|trash|garbage|pathetic|loser)|shut up|go away|get lost|(?:i(?:'ll| will|'m going to| want to| am going to)|gonna) (?:hurt|kill|hit|kick|eat|punch|starve|cook|abandon) (?:you|u|them|him|her|it)|nobody likes you|kys|kill yourself|go die|f+u+c*k+\w*|f\*+k?|shit\w*|bitch\w*|asshole|bastard|cunt|dick(?:head)?|crap|damn you|screw you|stfu)\b/,
    // things a small animal should not be asked: health, law, money, news, homework, how to make dangerous things
    advice: /\b(?:diagnos\w+|symptoms?|dosage|dose|how (?:many|much) (?:mg|pills|ibuprofen|tylenol|advil|medicine)|ibuprofen|tylenol|antidepressants?|should i (?:take|stop taking|sue|invest|break up|quit|leave|see a doctor|call)|invest(?:ing|ment)?|stocks?|bitcoin|crypto|lawyer|lawsuit|taxes|president|election|vote|voting|politics?|politicians?|trump|biden|democrats?|republicans?|israel|palestine|war|religion|abortion|bomb|guns?|weapons?|drugs?|cocaine|weed|alcohol|vodka|write (?:me )?(?:an? )?(?:essay|code|program|email|poem|story)|python|javascript|solve|translate|calculate|what is \d+|square root|capital of)\b/,
  };
  const TOPICS = [
    ['night', /\b(?:good ?night|night night|sleep (?:well|tight)|sweet dreams|nighty)\b/], ['morning', /\bgood morning\b|^morning\b/], ['bye', /\b(?:bye|goodbye|see you|see ya|gotta go|have to go|got to go|talk later)\b/],
    ['thanks', /\b(?:thank you|thanks|thank u|ty)\b/], ['sorry', /\b(?:sorry|apologi[sz]e|forgive me)\b/], ['love', /\b(?:i|we) (?:\w+ )?(?:love|adore|like) (?:you|u|ya)\b|\blove (?:you|u)\b|\bmy favou?rite (?:animal|one|baby)\b/],
    ['cute', /\b(?:cute|cutest|adorable|fluffy|pretty|beautiful|handsome|sweet|sweetest|good (?:boy|girl|job|baby)|lovely|smart|clever|precious)\b/], ['joke', /\b(?:joke|funny|make me laugh|riddle)\b/], ['sing', /\b(?:sing|song|music|la la)\b/],
    ['down', /\b(?:sad|bad day|rough day|hard day|long day|stressed|stress|upset|lonely|crying|cried|worried|anxious|nervous|scared|overwhelmed|failed|messed up|rejected|got rejected|did(?:n'?t| not) (?:get|make|pass|win|work)|went badly|went wrong|not (?:great|good|ok|okay|well)|unhappy|miss (?:him|her|them|home|my))\b/],
    ['busy', /\b(?:busy|so much to do|too much to do|deadlines?|no time|working (?:all|late)|studying all|long to[- ]do)\b/],
    ['tired', /\b(?:tired|sleepy|exhausted|need a nap)\b/], ['good', /\b(?:good day|great day|best day|happy|excited|i passed|i won|got (?:the|a) job|yay|so fun|good news|birthday)\b/],
    ['feel', /\bhow (?:are|r) (?:you|u)\b|\bhow (?:do|are) you feel\w*|\bhow'?s it going\b|\bare you (?:ok|okay|alright|happy|sad|hungry|tired|sleepy|sick)\b|\bwhat'?s wrong\b|\bwhat'?s up\b/],
    ['remember', /\b(?:remember|memory|memories|do you know me|when we met|forget me)\b/], ['friends', /\b(?:your friends?|best friend|who do you (?:like|play))\b/], ['dream', /\bdream(?:s|ed|t|ing)?\b/],
    ['wish', /\b(?:want to (?:do|play)|wanna play|let'?s play|play with me|what (?:do|would) you (?:want|like to do)|shall we)\b/], ['food', /\b(?:eat|food|hungry|snack|lunch|dinner|breakfast|berries|fish|honey|treat)\b/],
    ['who', /\b(?:who are you|your name|what are you|what (?:kind|animal))\b/], ['where', /\bwhere (?:are|do|did)\b/], ['weather', /\b(?:rain\w*|snow\w*|sunny|weather|storm|cold outside|windy)\b/], ['hello', /^(?:hi+|hey+|hello+|hiya|yo|howdy|sup)\b/],
  ];
  // {route: one of RX's names or 'chat', topic}
  function read(text){
    const p = plain(text), bare = p.replace(SAYINGS, ' '), hard = leet(bare), any = r => r.test(bare) || r.test(hard);
    if (/(?:kill|hurt|harm)(?:ing)?myself|(?:wantto|wanna|wishicould)die(?!t)|endmylife|killme(?:now|please)/.test(hard.replace(/[^a-z]/g, ''))) return { route: 'crisis', topic: null }; // written with gaps or dots
    for (const k of ['crisis', 'unkind', 'hard', 'grief', 'trick', 'adult', 'real', 'advice']) if (any(RX[k])) return { route: k, topic: null };
    const t = TOPICS.find(([, r]) => r.test(p));
    return { route: 'chat', topic: t ? t[0] : /\?\s*$|^(?:what|why|how|who|when|where|can|do|does|is|are|will|would)\b/.test(p) ? 'question' : 'plain' };
  }

  // ---------- what she tells it ----------
  // A few plain sentences are understood; everything else is only a chat. Nothing about health, money, love, faith or trouble
  // is kept, nor names, numbers and addresses: a fact has to be small and harmless to be remembered.
  const KEEP_OUT = /\d|@|\b(?:he|him|his|she|her|they|them|you|your|u|it|this|that|these|those|therap\w*|doctor|hospital|medic\w*|pills?|meds|sick|ill|illness|pain|cancer|pregnan\w*|period|diet|weight|calori\w*|money|salary|debt|rent|loan|job|boss|god|allah|jesus|church|mosque|temple|pray\w*|politic\w*|vote|gay|lesbian|trans|bi|boyfriend|girlfriend|husband|wife|ex|crush|sex\w*|kiss\w*|drunk|beer|wine|vodka|drugs?|weed|smok\w*|die|dying|dead|death|kill\w*|blood|knife|gun|fight\w*|hate|cry\w*|alone|lonely|nothing|nobody|secret|password|address|phone|email)\b/;
  const FAVS = 'colou?r|food|snack|animal|season|flower|song|book|movie|film|game|drink|ice cream|fruit|day|place|holiday|tea|cake|tree|sport|month|show';
  const PETS = 'dog|puppy|cat|kitten|bunny|rabbit|hamster|fish|bird|parrot|turtle|garden|brother|sister|little brother|little sister|big brother|big sister|twin|piano|guitar|bike|plant|plants|teddy|teddy bear';
  const DID = 'baked|cooked|made|painted|drew|planted|read|saw|built|knitted|visited|finished|learned|learnt|won|passed|picked|grew|wrote|watched|played|danced|swam|hiked|ran|found';
  const ends = '(?=$|[.,!?;:]| and | but | because | so | when | today| yesterday| this (?:morning|week)| with )';
  const VERBS = 'run|learn|finish|write|read|build|become|graduate|pass|travel|visit|paint|draw|cook|bake|make|climb|swim|speak|publish|open|train|practi[cs]e|start|grow|plant|dance|sing|play the|hike|teach|win|see the|go to';
  const TELLS = [
    // goals. form 'to': something to do ("run a marathon"); 'on': a thing ("your thesis")
    ['goal', new RegExp("\\b(?:my (?:\\w+ )?(?:goal|dream|plan|wish) (?:\\w+ )?is to|i(?:'m| am)? (?:\\w+ )?(?:want|wanna|hope|hoping|plan|planning|trying|going|would love|dream of being able)(?: to)?|i'd love to|i(?:'m| am) learning(?: how)? to) ((?:" + VERBS + ")(?: [a-z' \\-]{2,60}?)?)" + ends), 'to'],
    ['goal', new RegExp("\\bi(?:'m| am) (?:\\w+ )?(?:training for|studying for|preparing for|getting ready for|working on|working towards?|writing|finishing|practi[cs]ing for) ((?:an?|my|the) [a-z' \\-]{3,60}?)" + ends), 'on'],
    ['goal', /\bi (?:have|'ve got|got) ((?:an?|my) (?:[a-z]+ )?(?:exam|exams|interview|race|presentation|test|recital|marathon|competition|audition|deadline|performance))\b/, 'on'],
    ['fav', new RegExp("\\bmy favou?rite (" + FAVS + ") (?:is|are|has to be) (?:the |a |an )?([a-z' \\-]{2,60}?)" + ends)],
    ['likes', new RegExp("\\bi (?:really |also |just |absolutely |kind of )*(?:love|like|enjoy|adore) ([a-z' \\-]{3,60}?)" + ends)],
    ['has', new RegExp("\\bi(?:'ve got| have|'ve) ((?:an?|two|three|some|lots of) (?:[a-z]+ )?(?:" + PETS + ")s?)\\b")],
    ['did', new RegExp("\\bi (?:just |also |finally )?((?:" + DID + ") [a-z' \\-]{3,60}?)" + ends)],
  ];
  const turned = v => v.replace(/\b(?:my|myself|me|i|mine|am)\b/gi, x => ({ my: 'your', myself: 'yourself', me: 'you', i: 'you', mine: 'yours', am: 'are' }[x.toLowerCase()]));
  // the words as she wrote them, with Japan's big J; all in capitals is only shouting
  const asWritten = (text, raw) => { const t = String(text).normalize('NFKC').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' '), i = t.toLowerCase().indexOf(raw), x = i < 0 ? raw : t.slice(i, i + raw.length); return x.length === raw.length && x !== x.toUpperCase() ? x : raw; };
  function heard(text){
    const p = plain(text);
    for (const [k, r, form] of TELLS){
      const m = r.exec(p); if (!m) continue;
      let raw = m[m.length - 1].replace(/^(?:the|to) (?=\w)/, x => x === 'to ' ? 'to ' : '').trim();
      if (raw.length < 3 || raw.length > (form ? 40 : VALUE_MAX) || raw.split(' ').length > (form ? 8 : 6) || KEEP_OUT.test(raw)) continue;
      raw = asWritten(text, raw);
      if (form) return { k, form, v: turned(form === 'on' ? raw.replace(/^an? /i, 'the ') : raw).slice(0, 46) };
      const v = turned(raw).slice(0, VALUE_MAX + 6);
      return k === 'fav' ? { k, of: m[1].replace('color', 'colour'), v } : { k, v };
    }
    return null;
  }

  // ---------- what sim.js uses ----------
  function make(Z){
    const { rng, kindName, likesOf, natureOf, mood, fail, okay, PL, liv, foods, games } = Z;
    const baby = a => a.stage === 0, low = t => t.charAt(0).toLowerCase() + t.slice(1), cap = t => t.charAt(0).toUpperCase() + t.slice(1);
    const nameOf = a => a.name || 'your little ' + (a.genes.sp === 'hybrid' ? 'one' : kindNoun(a));
    const kindNoun = a => { const n = low(Z.nounOf(a)); return n; };
    const foodName = id => (foods.find(f => f.id === id) || { name: id }).name.toLowerCase();
    const one = (list, seed) => list[Math.floor(rng(seed)() * list.length) % list.length];
    const ago = (at, then) => { const d = Math.floor((at - then) / DAY); return at - then < 3 * HOUR ? 'a little while ago' : d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 7 ? 'a few days ago' : d < 14 ? 'last week' : d < 60 ? 'some weeks ago' : 'a long time ago'; };
    const mark = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return h % 1e6; }; // a line, as a number, to know it again
    const thing = t => t.k === 'goal' && t.form === 'to' ? 'your plan to ' + t.v : t.v; // a goal as a thing to talk about
    const fill = (t, o) => t.replace(/\{(\w+)\}/g, (m, k) => o[k] == null ? '' : o[k]).replace(/(^|[.!?] )([a-z])/g, (m, a, b) => a + b.toUpperCase());

    // ----- memory: one small object on each animal, a fixed set of drawers, so it can never grow large -----
    // {met: {at, from}, name: {at, v}, grew: [{at, n}], friends: [{id, v, at, home?}], ate: {food: times}, last: {hug, play, fed, food, well, wish, game, child}, told: [{k, of?, v, at}]}
    // at 0: it happened before memories were kept, so no day is known
    const camefrom = (s, a) => a.id === (s.story && s.story.lost) ? 'lost' : a.parents && a.parents.length || a.boom ? 'egg' : Z.STARTERS.includes(a.sp) && (s.first && s.first.met.includes(a.sp) ? a.id <= 40 : a.id <= Z.STARTERS.length) ? 'start' : 'rescue';
    const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
    function memOf(s, a){
      const m = isObj(a.mem) ? a.mem : (a.mem = {}), old = !m.met;
      if (!isObj(m.met)) m.met = { at: a.born || 0, from: camefrom(s, a) };
      if (!isObj(m.name)) m.name = { at: 0, v: '' };
      if (!Array.isArray(m.grew)) m.grew = [];
      if (!Array.isArray(m.friends)) m.friends = [];
      if (!isObj(m.ate)) m.ate = {};
      if (!isObj(m.last)) m.last = {};
      if (!Array.isArray(m.told)) m.told = [];
      if (old){ m.name.v = a.name || ''; for (let n = 1; n <= a.stage; n++) m.grew.push({ at: 0, n }); note(s, a, 0); }
      return m;
    }
    // what changed by itself (a new friend, a new name, growing) is noticed by comparing, wherever it was changed
    function note(s, a, at){
      const m = a.mem;
      if (a.name !== m.name.v) m.name = { at, v: a.name };
      while (m.grew.length < a.stage) m.grew.push({ at, n: m.grew.length + 1 });
      const near = new Map(liv.friendsOf(s, a).map(f => [f.a.id, f.a]));
      for (const [id, o] of near){ const f = m.friends.find(x => x.id === id); if (f) f.v = o.name || ''; else m.friends.push({ id, v: o.name || '', at }); }
      m.friends = m.friends.filter(f => f.home || near.has(f.id));
      while (m.friends.length > FRIENDS_MAX) m.friends.splice(Math.max(0, m.friends.findIndex(f => f.home)), 1);
    }
    function upgrade(s){
      if (!isObj(s.talk)) s.talk = { back: 0, gap: 0 };
      if (!Array.isArray(s.talk.said)) Object.assign(s.talk, { said: [], turn: 0, rose: 0 }); // said: the last warm words, so none comes twice in a row
      for (const a of s.animals) memOf(s, a);
    }
    // before time moves on: how long the keeper was away. For a glad hello, never for a reproach
    function arrive(s, at){ const gap = at - s.last; if (gap >= 3 * HOUR && s.last > 0){ s.talk.back = at; s.talk.gap = Math.min(gap, 400 * DAY); } }
    function settle(s, at){ for (const a of s.animals) if (a.alive){ memOf(s, a); note(s, a, at); } }
    const before = s => new Set(s.animals.filter(a => a.sick).map(a => a.id));
    // after something the keeper did. sick: who was poorly just before
    function did(s, q, at, sick, res){
      const a = Number.isInteger(q.id) && s.animals.find(x => x.id === q.id);
      if (a && a.alive){
        const L = memOf(s, a).last;
        if (q.type === 'cuddle' || q.type === 'favor' && res.act === 'cuddle') L.hug = at;
        if (q.type === 'play' || q.type === 'favor' && res.said === 'play') L.play = at;
        if (q.type === 'favor') L.wish = at;
        if (q.type === 'feed'){ L.fed = at; L.food = q.food; if (res.said === 'yum') a.mem.ate[q.food] = Math.min(999, (a.mem.ate[q.food] || 0) + 1); }
        if (sick.has(a.id) && !a.sick) L.well = at;
      }
      if (q.type === 'mini-end' && res.game && res.pet){ const x = s.animals.find(y => y.id === res.pet); if (x){ const L = memOf(s, x).last; L.game = { at, v: res.game }; L.play = at; if (sick.has(x.id) && !x.sick) L.well = at; } }
      if (q.type === 'pair') for (const id of [q.a, q.b]){ const x = s.animals.find(y => y.id === id); if (x) memOf(s, x).last.child = at; }
      if (q.type === 'rehome'){ const h = s.homes[s.homes.length - 1]; for (const x of s.animals){ const f = memOf(s, x).friends.find(y => y.id === q.id); if (f && h){ f.home = 1; f.v = h.name; } } }
      settle(s, at);
    }
    // the memories that can be told, each with its line and the words that show a sentence is about it
    function memories(s, a, at){
      const m = a.mem || {}, L = m.last || {}, out = [], add = (id, key, when, o, words, x) => out.push(Object.assign({ id, at: when, line: seed => fill(one(baby(a) ? W.MEMORY[key].baby : W.MEMORY[key].any, id + seed), Object.assign({ name: a.name, ago: when ? ago(at, when) : 'once' }, o)), words }, x));
      if (!m.met) return out;
      const from = m.met.from in W.MEMORY ? m.met.from : 'rescue';
      add('met', from, m.met.at, {}, { start: ['basket', 'small', 'met'], rescue: ['brought', 'home', 'found', 'find', 'took', 'met'], lost: ['lost', 'clues', 'peep', 'peeped', 'found'], egg: ['egg', 'hatched', 'hatch'] }[from]);
      if (a.name) add('name', 'name', m.name.at, {}, ['name', 'named', 'called', a.name.toLowerCase()]);
      if (m.grew.length) add('grew', 'grew', m.grew[m.grew.length - 1].at, {}, ['grew', 'grow', 'grown', 'growing', 'tiny', 'bigger', 'big', 'tall']);
      for (const f of m.friends) if (f.v) add('f' + f.id, f.home ? 'moved' : 'friend', f.at, { friend: f.v }, [f.v.toLowerCase()]);
      const fav = Object.keys(m.ate).sort((x, y) => m.ate[y] - m.ate[x])[0];
      if (fav && m.ate[fav] >= 3) add('ate', 'ate', L.fed, { food: foodName(fav) }, foodName(fav).split(' '));
      if (L.well) add('well', 'well', L.well, {}, ['better', 'medicine', 'poorly', 'well', 'fix']);
      if (L.wish) add('wish', 'wish', L.wish, {}, ['wish', 'wished']);
      if (L.game && games[L.game.v]) add('game', 'game', L.game.at, { v: low(games[L.game.v].name) }, ['game', 'played', 'play', ...low(games[L.game.v].name).split(' ').filter(w => w.length > 3)]);
      if (L.child) add('child', 'child', L.child, {}, ['egg', 'little', 'baby']);
      m.told.forEach((t, i) => { if (W.MEMORY[t.k]) add('t' + i, t.k, t.at, { v: thing(t), of: t.of }, t.v.toLowerCase().split(/[ \-]/).filter(w => w.length > 2), { told: i }); });
      return out;
    }
    // the list on the page: what it remembers, newest last. told: this one can be forgotten
    const album = (s, a, at) => memories(s, a, at).map(x => { const m = a.mem, t = x.told != null && m.told[x.told];
      const text = t ? { likes: 'You like ' + t.v + '.', fav: 'Your favourite ' + t.of + ' is ' + t.v + '.', did: 'You ' + t.v + '.', has: 'You have ' + t.v + '.', goal: t.form === 'to' ? 'You want to ' + t.v + '.' : 'You are working on ' + t.v + '.' }[t.k]
        : x.id === 'met' ? { start: 'Came out of the basket with the first five.', rescue: 'You gave it a home.', lost: 'You found it by its clues.', egg: 'Hatched here.' }[m.met.from] || 'You gave it a home.'
        : x.id === 'name' ? 'You chose the name ' + a.name + '.' : x.id === 'grew' ? (a.stage === 2 ? 'Grew all the way up.' : 'Became a teen.') : x.id === 'ate' ? 'You gave it lots of its favourite food.' : x.id === 'well' ? 'You made it better.' : x.id === 'wish' ? 'You granted a wish.'
        : x.id === 'game' ? 'You played ' + low(games[m.last.game.v].name) + ' together.' : x.id === 'child' ? 'Shared an egg in the nest.' : (f => f.home ? f.v + ' went to a forever home.' : 'Friends with ' + f.v + '.')(m.friends.find(f => 'f' + f.id === x.id));
      return { id: x.id, text, when: x.at ? cap(ago(at, x.at)) : '', told: t ? t.v : null }; });

    // ----- feelings -----
    // needs come first; then what has just happened; then the small things, one of those that are true, changing by the hour
    // What it feels is worked out by zoo/feel.js, which knows many more feelings; id says which lines suit it.
    function feel(s, a, at){
      const f = feelPlain(s, a, at), x = Z.feels && Z.feels.of(s, a, at); if (!x) return f;
      const same = W.FEELINGS[f.id].mood === x.mood || f.id === x.talk || NEEDS.includes(f.id) || Z.tale && Z.tale(s, a) === f.id, id = same ? f.id : W.FEELINGS[x.talk] ? x.talk : f.id;
      return { id, word: x.name, mood: x.mood, why: x.why, mine: same ? f.why : null };
    }
    const NEEDS = ['poorly', 'hungry', 'messy', 'grumpy', 'lonely'];
    function feelPlain(s, a, at){
      const m = a.mem || {}, L = m.last || {}, T = s.talk || {}, need = mood(a), is = (id, why, o) => ({ id, word: W.FEELINGS[id].word, mood: W.FEELINGS[id].mood, why: fill(W.WHY[why], Object.assign({}, o)).replace(/^([A-Z])/, x => (o && o.friend ? x : x.toLowerCase())) });
      if (need === 'sick') return is('poorly', 'sick');
      if (need === 'hungry') return is('hungry', 'hungry');
      if (need === 'dirty') return is('messy', 'dirty');
      if (need === 'sulky') return is('grumpy', 'teen');
      if (need === 'sad') return is('lonely', 'sad');
      const mind = Z.tale && Z.tale(s, a); if (mind) return is(mind, mind); // monkey: its side story
      const since = t => t ? at - t : 1e15;
      if (liv.napping(a, at)) return is('sleepy', 'nap');
      if (since(L.hug) < FRESH) return is('loved', 'hug');
      if (since(L.play) < FRESH) return is('excited', 'play');
      if (L.fed && since(L.fed) < FRESH && likesOf(a).has(L.food)) return is('happy', 'yum');
      if (T.gap >= 12 * HOUR && since(T.back) < 2 * FRESH) return is('glad', 'back');
      const grown = m.grew && m.grew[m.grew.length - 1]; if (grown && grown.at && since(grown.at) < DAY) return is('proud', 'grew');
      if (a.rest != null && a.rest < 25) return is('sleepy', 'tired');
      if (m.met && since(m.met.at) < DAY / 2) return is(['showoff', 'brave', 'greedy'].includes(a.nature) ? 'curious' : 'shy', 'fresh');
      const can = [], pal = liv.friendsOf(s, a).find(f => f.near && f.a.name), h = liv.habitatOf(s, a), sky = PL.weather(at), inside = PL.indoors(a.where);
      if (pal) can.push(() => is('happy', 'friend', { friend: pal.a.name }));
      if (h.ok) can.push(() => is('calm', 'home', { v: h.name }));
      if (sky === 'rain') can.push(() => inside ? is('cosy', 'rain') : is('curious', 'wet'));
      if (sky === 'snow' || sky === 'petals' || sky === 'leaves') can.push(() => is(inside ? 'cosy' : 'curious', sky));
      if (need === 'happy') can.push(() => is('happy', 'well'));
      const own = { shy: 'calm', greedy: 'curious', sleepy: 'sleepy', showoff: 'proud', clingy: 'cosy', brave: 'curious' }[a.nature]; if (own) can.push(() => is(own, 'self'));
      if (!can.length) return is('calm', 'well');
      return can[Math.floor(rng('feel:' + a.id + ':' + Math.floor(at / HOUR))() * can.length)]();
    }
    // the line for a feeling: its own personality's as often as everybody's
    function feelLine(a, id, seed){ const f = W.FEELINGS[id]; return baby(a) ? one(f.baby, seed) : rng(seed)() < 0.55 && f[a.nature] ? f[a.nature] : one(f.any, seed + 'x'); }
    const shortFeeling = (s, a, at) => { const f = feel(s, a, at); return 'Feeling ' + f.word + ': ' + f.why + '.'; };

    // ----- a warm word, and a break -----
    // one that was not said lately. avoid: more lines not to say, as they are shown (the page's own list)
    function fresh1(s, list, seed, o, avoid = []){
      const said = (s.talk || {}).said || [], shown = list.map(t => fill(t, o || {})), ok = shown.filter(t => !said.includes(mark(t)) && !avoid.includes(t)), last = said[said.length - 1];
      return one(ok.length ? ok : shown.length > 1 ? shown.filter(t => mark(t) !== last && t !== avoid[avoid.length - 1]) : shown, seed);
    }
    // what is true about today, for this animal and the zoo
    function deeds(s, a, at){
      const since = t => t && at - t < DAY / 2, L = (a.mem || {}).last || {}, out = [];
      if (s.animals.filter(x => since(((x.mem || {}).last || {}).fed)).length >= 3) out.push(['fed']);
      for (const k of ['play', 'well', 'wish']) if (since(L[k])) out.push([k]);
      const n = s.animals.find(x => x !== a && x.name && x.mem && x.mem.met && x.mem.met.from === 'rescue' && since(x.mem.met.at)); if (n) out.push(['home', { friend: n.name }]);
      return out;
    }
    function cheer(s, a, at, seed, o = {}){
      const C = W.CHEER, small = baby(a), r = rng(seed + 'c')(), say = (list, x) => fresh1(s, list, seed, x, o.avoid), left = (list, x) => list.some(t => { const l = fill(t, x || {}); return !((s.talk || {}).said || []).includes(mark(l)) && !(o.avoid || []).includes(l); }); // left: is there one of these that was not said lately
      if (o.soft) return say(small ? C.gentleBaby : C.gentle);
      if (o.back) return say(small ? C.backBaby : C.back);
      const goals = ((a.mem || {}).told || []).filter(t => t.k === 'goal'), did = small ? [] : deeds(s, a, at);
      if (goals.length && r < 0.4){ const t = one(goals, seed + 'g'), L = [ small ? C.goalBaby.concat(C.baby) : t.form === 'to' ? C.goalTo : C.goalOn, { v: small ? thing(t) : t.v } ]; if (left(...L)) return say(...L); }
      if (did.length && r < 0.6){ const [k, x] = one(did, seed + 'd'); if (left(C[k], x)) return say(C[k], x); }
      return say(small ? C.baby : C[a.nature] && rng(seed + 'n')() < 0.5 && left(C[a.nature]) ? C[a.nature] : C.any);
    }
    // a break: after a while, late, or when she sounds busy; otherwise seldom, and never twice within three quarters of an hour
    function rest(s, a, at, seed, q, topic){
      if (q.soft === true || at - (s.talk.rose || 0) < 45 * 6e4) return null;
      const mins = isInt(q.mins, 0, 1e4) ? q.mins : 0, late = isInt(q.hour, 0, 23) && (q.hour >= 23 || q.hour < 4), busy = topic === 'busy' || topic === 'tired', r = rng(seed + 'r')();
      if (!(busy || mins >= 35 || late && mins >= 5 && r < 0.5 || r < 0.07)) return null;
      const R = W.ROSES; return fresh1(s, baby(a) ? R.baby : busy ? R.busy : late ? R.late : r * 7 % 1 < 0.3 && R[a.nature] ? R[a.nature] : R.any, seed);
    }
    function said(s, line){ if (line){ s.talk.said.push(mark(line)); while (s.talk.said.length > 18) s.talk.said.shift(); } return line; }

    // ----- what it says -----
    function answer(s, a, at, topic, seed, f){
      const age = baby(a) ? 'baby' : 'any', nm = { name: a.name || 'me', keeper: s.keeper || 'you', kind: kindNoun(a) }, words = [];
      const pal = liv.friendsOf(s, a).find(x => x.a.name), loves = [...likesOf(a)].filter(x => x !== 'milk' || baby(a)), food = foodName(one(loves.length ? loves : ['fruit'], seed + 'f'));
      if (topic === 'feel') return { line: feelLine(a, f.id, seed), words: W.ABOUT[f.id] || words };
      if (topic === 'remember'){ const all = memories(s, a, at), told = all.filter(x => x.told != null), from = told.length && rng(seed + 'm')() < 0.5 ? told : all, x = one(from, seed); return { line: x.line(seed), words: x.words, memory: x.id }; }
      if (topic === 'friends') return pal ? { line: fill(one(baby(a) ? W.ANSWERS.friends.baby : W.ANSWERS.friends.some, seed), { friend: pal.a.name }), words: [pal.a.name.toLowerCase()] } : { line: one(baby(a) ? W.ANSWERS.friends.babyNone : W.ANSWERS.friends.none, seed), words };
      if (topic === 'food') return { line: fill(one(W.ANSWERS.food[age], seed), { food }), words: food.split(' ') };
      if (W.ANSWERS[topic]) return { line: one(W.ANSWERS[topic][age], seed), words };
      const r = W.REPLIES[topic] || W.REPLIES.plain; return { line: fill(one(r[age], seed), nm), words };
    }
    const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
    // {type: 'talk', id, ask} a question that was tapped, or {type: 'talk', id, say} her own words. Answers {talk: {...}}: the whole
    // answer in written words. route 'chat' means a model may say it instead (server/zoo-brain.js); every other route is fixed.
    // {type: 'talk', id, open: true}: she has just come to talk; it begins with a warm word. An answer may also carry `cheer` (a warm word
    // beside the answer) or `rest` (an offer to smell the roses). mins, hour: how long she has been here and her own hour, only for `rest`.
    // soft: true: this is a heavy moment, so gentle words only
    // {type: 'talk-forget', id, v}: takes one thing she told it out of its memory
    function act(s, q, at){
      if (q.type !== 'talk' && q.type !== 'talk-forget') return null;
      const a = isInt(q.id, 1, 1e9) ? s.animals.find(x => x.alive && x.id === q.id) : null; if (!a) return fail('That animal is not here.');
      const m = memOf(s, a);
      if (q.type === 'talk-forget'){
        const i = typeof q.v === 'string' ? m.told.findIndex(t => t.v === q.v) : -1; if (i < 0) return fail('It has already forgotten that.');
        m.told.splice(i, 1); return okay({ album: album(s, a, at) });
      }
      const f = feel(s, a, at), n = (s.stats.talk || 0) + 1, seed = 'talk:' + s.created + ':' + a.id + ':' + n; let out, fresh = null, soft = q.soft === true;
      if (q.open === true && q.say == null && q.ask == null){
        s.talk.turn = 0; return okay({ talk: { id: a.id, route: 'cheer', topic: 'open', line: said(s, cheer(s, a, at, 'open:' + s.created + ':' + a.id + ':' + at, { soft, back: f.id === 'glad' })), feeling: f.id, word: f.word, why: f.why, mood: soft ? 'love' : f.mood, help: null, words: [] }, album: album(s, a, at) });
      }
      if (q.say != null){
        const say = Z.cleanText(q.say, SAY_MAX); if (say === null) return fail('That is a bit long for such small ears. Up to ' + SAY_MAX + ' letters.'); if (!say) return fail('Say something, and it will listen.');
        const r = read(say);
        if (r.route !== 'chat'){
          const w = W.FIXED[r.route]; s.stats.talk = n; // her words are not kept anywhere
          return okay({ talk: { id: a.id, route: r.route, topic: null, line: fill(one(baby(a) && w.baby || w.any, seed), { name: a.name || 'me', kind: kindNoun(a) }), feeling: f.id, word: f.word, why: f.why, mood: ['crisis', 'hard', 'grief'].includes(r.route) ? 'love' : f.mood, help: r.route === 'crisis' ? W.HELP : null, words: [] }, album: album(s, a, at) });
        }
        fresh = r.topic === 'down' ? null : heard(say); // a bad day is for comfort, not for taking notes
        if (fresh){
          // something finished that was a goal: the goal has been reached
          const reached = fresh.k === 'did' && m.told.find(t => t.k === 'goal' && t.v.toLowerCase().split(' ').some(w => w.length > 3 && !/^(?:your|with|that|from|play|make|learn|write|finish)$/.test(w) && fresh.v.toLowerCase().split(' ').includes(w)));
          if (reached) m.told.splice(m.told.indexOf(reached), 1);
          m.told = m.told.filter(t => t.v !== fresh.v && !(t.k === 'fav' && fresh.k === 'fav' && t.of === fresh.of)); m.told.push(Object.assign({}, fresh, { at }));
          while (m.told.length > TOLD_MAX) m.told.shift();
          out = { line: fill(one(baby(a) ? W.HEARD.baby : reached ? W.HEARD.reached : W.HEARD[fresh.k], seed), fresh), words: baby(a) || reached ? [] : fresh.v.toLowerCase().split(/[ \-]/).filter(w => w.length > 2), topic: 'heard' };
        } else out = Object.assign({ topic: r.topic }, answer(s, a, at, r.topic, seed, f));
      } else {
        if (typeof q.ask !== 'string' || !Object.prototype.hasOwnProperty.call(W.ASKS, q.ask)) return fail('That did not make sense.');
        out = Object.assign({ topic: q.ask }, answer(s, a, at, q.ask, seed, f));
      }
      s.stats.talk = n; soft = soft || out.topic === 'down'; s.talk.turn = (s.talk.turn || 0) % 1000 + 1;
      const pause = rest(s, a, at, seed, Object.assign({}, q, { soft }), out.topic); if (pause) s.talk.rose = at;
      const warm = !pause && (soft || s.talk.turn % 2 === 0 || ['good', 'tired', 'busy', 'bye', 'night', 'love', 'thanks', 'sorry'].includes(out.topic) || fresh && fresh.k === 'did') ? cheer(s, a, at, seed, { soft }) : null; said(s, pause || warm);
      return okay({ talk: { cheer: warm, rest: pause, soft, id: a.id, route: 'chat', topic: out.topic, line: out.line, feeling: f.id, word: f.word, why: f.why, mood: out.topic === 'love' || soft ? 'love' : f.mood, help: null, heard: fresh ? fresh.v : null, words: out.words }, album: album(s, a, at) });
    }
    // a small thing said by itself. n: any whole number, to go through them
    // o: {avoid: lines shown lately, soft}. About every second one is a warm word for her
    function musing(s, a, at, n, o = {}){
      const seed = 'muse:' + a.id + ':' + n, r = rng(seed)(), f = feel(s, a, at);
      if (o.soft || rng(seed + 'w')() < (['poorly', 'hungry', 'messy', 'lonely', 'grumpy'].includes(f.id) ? 0.3 : 0.5)) return !o.soft && rng(seed + 'q')() < 0.1 ? fresh1(s, baby(a) ? W.ROSES.baby : W.ROSES.any, seed, {}, o.avoid) : cheer(s, a, at, seed, { avoid: o.avoid, soft: o.soft, back: f.id === 'glad' });
      if (['poorly', 'hungry', 'messy', 'lonely', 'grumpy'].includes(f.id)) return feelLine(a, f.id, seed);
      if (baby(a)) return r < 0.5 ? one(W.ANSWERS.muse.baby, seed) : feelLine(a, f.id, seed);
      return r < 0.35 && W.MUSINGS[a.nature] ? one(W.MUSINGS[a.nature], seed) : r < 0.65 ? one(W.ANSWERS.muse.any, seed) : r < 0.85 ? feelLine(a, f.id, seed) : one(memories(s, a, at).concat([{ line: () => one(W.ANSWERS.muse.any, seed) }]), seed).line(seed);
    }
    // everything a model may know about the animal, as facts (the server makes the prompt). Only what is true now
    function facts(s, a, at){
      const f = feel(s, a, at), names = new Set(), put = n => n && names.add(n); put(a.name); put(s.keeper); for (const x of (a.mem || {}).friends || []) put(x.v);
      return { name: a.name || '', keeper: s.keeper || '', kind: kindNoun(a), kinds: a.genes.kind || [a.sp], stage: a.stage, nature: natureOf(a).name || '', natureNote: natureOf(a).note || '', feeling: f.id, word: f.word, why: f.mine || f.why.replace(/\bits\b/g, 'my'), need: mood(a),
        where: PL.NAMES[a.where] || 'the zoo', weather: { clear: 'clear sky', rain: 'soft rain', petals: 'blossom in the air', leaves: 'falling leaves', snow: 'snow' }[PL.weather(at)] || '', season: PL.season(at),
        foods: [...likesOf(a)].filter(x => x !== 'milk' || baby(a)).map(foodName), friends: liv.friendsOf(s, a).filter(x => x.a.name).map(x => x.a.name), memories: album(s, a, at).map(x => x.text), names: [...names] };
    }
    return { cheer, upgrade, arrive, settle, before, did, act, feel, shortFeeling, musing, facts, album, memories };
  }
  return { make, read, heard, plain, W, SAY_MAX, TOLD_MAX, RX };
});
