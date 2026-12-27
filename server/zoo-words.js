// The zoo's word games: this file makes every puzzle, checks every answer and pays the hearts. The page (zoo/words-play.js)
// only shows what `view` lets it see, so an answer is never in the page before the end.
//   act(s, a, at, tools)   from Z.act in zoo/sim.js: actions 'word-open' {game, mode: 'day' | 'free', level, fresh} and
//                          'word-move' {game, mode, level, do, ...}; both answer {ok, view, out?}
//   hide(s)                the saved zoo as the page may have it: open puzzles are left out, only how far each one is stays
// Saved in s.words: g[game] = {day, free: {easy, normal, hard}, streak: {last, n, best}, won, stars, no: {level: n}, past}. A puzzle is
// kept whole in the save ({q: the puzzle, m: what the player did}), so an update of the lists never changes one that is open.
// The puzzle of the day is the same in every zoo. Hearts come from puzPay (at most 30 a day for all puzzles together).
// Lists: server/zoo-words/ (its README says where each comes from). They never leave the server.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, 'zoo-words');
const LEVELS = ['easy', 'normal', 'hard'];
const PAY = { day: 6, easy: 3, normal: 4, hard: 5 };
const lines = f => fs.readFileSync(path.join(DIR, f), 'utf8').split('\n').filter(l => l && l[0] !== '#');
const once = f => { let v; return () => v === undefined ? (v = f()) : v; };

// ---------- the words ----------
// rank: 0 everyday words, 1 well-known, 2 the wide list (guesses only)
const dict = once(() => { const m = new Map(); lines('words.txt').forEach((l, i) => { for (const w of l.split(' ')) if (!m.has(w)) m.set(w, i); }); return m; });
const known = w => dict().has(w), common = w => dict().get(w) === 0;
const bloomWords = once(() => lines('bloom.txt').map(l => l.split(' ')));
const isWord = (w, lo, hi) => typeof w === 'string' && w.length >= lo && w.length <= hi && /^[a-z]+$/.test(w);
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const any = (l, r) => l[Math.floor(r() * l.length)];
function shuffle(l, r){ const a = l.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// something from the list that has not come up lately; past is the player's own memory of it (the oldest is forgotten first)
function fresh(list, r, past, key = x => x){
  const seen = new Set(past), left = list.filter(x => !seen.has(key(x)));
  return any(left.length ? left : list, r);
}

const GAMES = {};
const game = name => GAMES[name] || (GAMES[name] = require('./zoo-words/' + name + '.js')({ lines, once, dict, known, common, bloomWords, isWord, isInt, any, shuffle, fresh }));
const NAMES = ['bloom', 'baskets', 'stones', 'wheel', 'ribbons', 'crossing'].filter(n => fs.existsSync(path.join(DIR, n + '.js')));
const has = g => typeof g === 'string' && NAMES.includes(g);

// ---------- what is saved ----------
const plain = v => v && typeof v === 'object' && !Array.isArray(v);
function shelf(s, g){
  const w = plain(s.words) ? s.words : (s.words = {}), all = plain(w.g) ? w.g : (w.g = {});
  const x = plain(all[g]) ? all[g] : (all[g] = {});
  if (!plain(x.free)) x.free = {};
  if (!plain(x.no)) x.no = {};
  if (!plain(x.streak)) x.streak = { last: -9, n: 0, best: 0 };
  if (!Array.isArray(x.past)) x.past = [];
  for (const k of ['won', 'stars']) if (!Number.isFinite(x[k])) x[k] = 0;
  return x;
}
const slot = (x, mode, level) => mode === 'day' ? x.day : x.free[level];
const running = p => plain(p) && plain(p.q) && plain(p.m) && !p.over;

// the puzzle of day `day`: made from the day alone, so that everybody gets the same one, and never one of the last weeks' again
const DAYS = 60, made = new Map();
function daily(g, day, tools){
  const G = game(g); if (G.daily) return G.daily(day, tools);
  const first = day - ((day % DAYS) + DAYS) % DAYS, key = g + first; let run = made.get(key);
  if (!run){ run = { list: [], past: [] }; made.set(key, run); if (made.size > 24) made.delete(made.keys().next().value); }
  while (run.list.length <= day - first){ const d = first + run.list.length, q = G.make(tools.rng('word-day:' + g + ':' + d), 'normal', run.past, true); run.list.push(JSON.stringify(q)); remember(run, G, q); }
  return JSON.parse(run.list[day - first]);
}
function remember(x, G, q){ const k = G.keys ? G.keys(q) : []; x.past.push(...k); const most = G.memory || 200; if (x.past.length > most) x.past.splice(0, x.past.length - most); }

function view(g, p, s, at, tools){
  const G = game(g), x = shelf(s, g);
  return Object.assign({ game: g, mode: p.mode, level: p.level, no: p.no, day: p.day, over: p.over || null, stars: p.stars || 0, hints: p.m.hints || 0, paid: p.paid || 0, streak: streakNow(x, tools.dayOf(at)), best: x.streak.best }, G.view(p.q, p.m, p.over));
}
const streakNow = (x, today) => x.streak.last >= today - 1 ? x.streak.n : 0;

function open(s, a, at, tools){
  const x = shelf(s, a.game), G = game(a.game), today = tools.dayOf(at); let p = slot(x, a.mode, a.level);
  if (a.mode === 'day'){
    // one begun just before midnight can still be finished; otherwise a new day has a new puzzle
    const late = running(p) && p.day === today - 1 && G.begun(p.m) && at - p.at < 3 * 36e5;
    if (!plain(p) || !plain(p.q) || (p.day !== today && !late)) p = x.day = { mode: 'day', level: 'normal', day: today, no: today, q: daily(a.game, today, tools), m: G.start(), at };
  } else if (!running(p) || a.fresh === true){
    const no = x.no[a.level] = (Number.isInteger(x.no[a.level]) ? x.no[a.level] : 0) + 1, r = tools.rng(['word', a.game, a.level, s.created, no].join(':'));
    const skip = x.past.concat(G.keys ? G.keys(daily(a.game, today, tools)) : []), q = G.make(r, a.level, skip, false);
    remember(x, G, q); p = x.free[a.level] = { mode: 'free', level: a.level, no, q, m: G.start(), at };
  }
  const first = !x.met; x.met = true;
  return tools.okay({ view: view(a.game, p, s, at, tools), first });
}

function move(s, a, at, tools){
  const x = shelf(s, a.game), G = game(a.game), p = slot(x, a.mode, a.level);
  if (!plain(p) || !plain(p.q)) return tools.fail('That puzzle is not open.');
  if (p.over && !(G.after && G.after(a, p.over))) return tools.okay({ view: view(a.game, p, s, at, tools), out: { late: true } });
  const out = typeof a.do === 'string' ? G.move(p.q, p.m, a, p.level) : null;
  if (!out) return tools.fail('That did not make sense.');
  p.at = at;
  if (out.over && !p.over){
    p.over = out.over;
    if (p.over === 'won'){
      p.stars = Math.max(1, Math.min(3, G.stars(p.q, p.m, p.level))); x.won++; x.stars += p.stars; tools.count(s, 'word'); tools.count(s, 'word:' + a.game);
      if (p.mode === 'day'){ const k = x.streak; if (p.day !== k.last){ k.n = p.day === k.last + 1 ? k.n + 1 : 1; k.last = p.day; k.best = Math.max(k.best || 0, k.n); } }
      p.paid = tools.pay(s, at, p.mode === 'day' ? PAY.day : PAY[p.level]);
    }
  }
  return tools.okay({ view: view(a.game, p, s, at, tools), out });
}

function act(s, a, at, tools){
  if (!has(a.game)) return tools.fail('There is no such puzzle.');
  if (a.mode !== 'day' && a.mode !== 'free') return tools.fail('That did not make sense.');
  if (a.mode === 'free' && !LEVELS.includes(a.level)) return tools.fail('That did not make sense.');
  if (a.type === 'word-open') return open(s, a, at, tools);
  if (a.type === 'word-move') return move(s, a, at, tools);
  return tools.fail('That did not make sense.');
}

// for the shelf: how far each puzzle is, never what is in it
function hide(s){
  if (!s || !plain(s.words)) return s;
  const g = {};
  for (const n of NAMES){
    const x = plain(s.words.g) ? s.words.g[n] : null; if (!plain(x)) continue;
    const how = p => plain(p) ? (p.over ? p.over : 'on') : null, k = plain(x.streak) ? x.streak : {};
    g[n] = { day: plain(x.day) ? { day: x.day.day, how: how(x.day), stars: x.day.stars || 0 } : null, free: {}, streak: { last: k.last, n: k.n, best: k.best }, won: x.won || 0, stars: x.stars || 0 };
    for (const l of LEVELS) if (plain(x.free) && plain(x.free[l])) g[n].free[l] = how(x.free[l]);
  }
  return Object.assign({}, s, { words: { g } });
}

module.exports = { act, hide, game, daily, NAMES, LEVELS, PAY, known, common, dict };
