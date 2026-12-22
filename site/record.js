// The written record of a Squareless Chess game: notation, a game file, and what can be shown about a finished game.
// Used by the review page, the analysis board, the strategy guide and the tests. No DOM, nothing here changes a rule:
// every statement is worked out by asking the engine.
//
// Browser: <script src="/record.js"> -> window.SquarelessRecord.  Node: require('./site/record.js')
// E is engine/engine.js and P is engine/puzzles.js; the caller passes both.
//
// NOTATION. A spot is the square it is in, then two digits saying where in that square: tenths across, tenths up.
// e4 alone is the middle of e4, give or take .06 of a square (e4.55); e4.73 is seven tenths across and three tenths up.
//   Nf3        a knight to f3             exd5.62   a pawn from the e file takes on d5.62
//   Rad1.45    the rook from the a file   e8=Q      promotion
//   O-O        castling                   + check   # checkmate      e.p. en passant
//
// A RECORD (`rec`): { mode, white: {name, elo}, black, winner, reason, date, params, plies, pos, tape }
//   plies[k]  { side, i, type, from, to, path, jump, caps: [piece numbers], promo, castle, ep, check, mate, san, clock, t, t1 }
//   pos[k]    the position before launch k; pos[plies.length] is the end. { turn, pieces: [[type, side, x, y, alive, moved]] }
//   tape      real-time games only: { step, frames: [Float32Array], info: [[clock seconds, energy w, energy b]] }
'use strict';
(function (root, factory){
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SquarelessRecord = api;
})(typeof self !== 'undefined' ? self : this, function (){

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const SIDE = { w: 'White', b: 'Black' };
const other = s => s === 'w' ? 'b' : 'w';
const FILES = 'abcdefgh', MAX_PLIES = 1500, MAX_TICKS = 60 * 60 * 90;

// ---------- spots ----------
function spot(x, y){
  const c = v => Math.max(0, Math.min(79, Math.round(v * 10))), off = v => Math.abs(v - Math.floor(v) - .5);
  if (off(x) <= .0601 && off(y) <= .0601) return FILES[Math.floor(x)] + (8 - Math.floor(y));
  const X = c(x), Y = c(8 - y);
  return FILES[Math.floor(X / 10)] + (Math.floor(Y / 10) + 1) + '.' + X % 10 + Y % 10;
}
function parseSpot(s){
  const m = /^([a-h])([1-8])(?:\.(\d)(\d))?$/.exec(String(s).trim());
  if (!m) return null;
  return [FILES.indexOf(m[1]) + (m[3] === undefined ? 5 : +m[3]) / 10, 8 - (+m[2] - 1) - (m[4] === undefined ? 5 : +m[4]) / 10];
}

// ---------- positions ----------
const grab = (pieces, turn) => ({ turn, pieces: pieces.map(p => [p.type, p.side, p.x, p.y, p.alive ? 1 : 0, p.moved ? 1 : 0]) });
// a turn-based game standing at a position, ready for the side to move
function gameAt(E, P, pos, params){
  const g = P.setupPuzzleGame(E, { params: params || {}, turn: pos.turn, pieces: pos.pieces.map(p => [p[0], p[1], p[2], p[3], !!p[5]]) });
  pos.pieces.forEach((p, i) => { if (!p[4]) g.pieces[i].alive = false; });
  g.st.check.w = g.kingThreat('w'); g.st.check.b = g.kingThreat('b');
  return g;
}
const START_ROW = 'rnbqkbnr';
function startPos(){
  const out = [];
  for (let i = 0; i < 8; i++) out.push([START_ROW[i], 'b', i + .5, .5, 1, 0], ['p', 'b', i + .5, 1.5, 1, 0], ['p', 'w', i + .5, 6.5, 1, 0], [START_ROW[i], 'w', i + .5, 7.5, 1, 0]);
  return { turn: 'w', pieces: out };
}
// A position as text for links: the side to move, then each piece as its letter (capital: White), x and y in thousandths,
// and "_" when it has not moved yet (castling, a pawn's long first push).
function posText(pos){
  const n = v => String(Math.round(v * 1000)).padStart(4, '0');
  return pos.turn + '-' + pos.pieces.filter(p => p[4]).map(p => (p[1] === 'w' ? p[0].toUpperCase() : p[0]) + n(p[2]) + n(p[3]) + (p[5] ? '' : '_')).join('');
}
function parsePos(text){
  const m = /^([wb])-((?:[KQRBNPkqrbnp]\d{8}_?){2,40})$/.exec(String(text || ''));
  if (!m) return null;
  const pieces = [...m[2].matchAll(/([KQRBNPkqrbnp])(\d{4})(\d{4})(_?)/g)].map(q => [q[1].toLowerCase(), q[1] === q[1].toUpperCase() ? 'w' : 'b', +q[2] / 1000, +q[3] / 1000, 1, q[4] ? 0 : 1]);
  return { turn: m[1], pieces };
}
// why a position can't be played from, or '' when it can
function posError(E, P, pos, params){
  const live = pos.pieces.filter(p => p[4]);
  for (const s of ['w', 'b']) if (live.filter(p => p[1] === s && p[0] === 'k').length !== 1) return `${SIDE[s]} needs exactly one king.`;
  const g = gameAt(E, P, pos, params), alive = g.pieces.filter(p => p.alive);
  for (let i = 0; i < alive.length; i++){
    const a = alive[i], r = g.rad(a);
    if (a.x < r - .002 || a.y < r - .002 || a.x > 8 - r + .002 || a.y > 8 - r + .002) return `The ${NAME[a.type]} on ${spot(a.x, a.y)} hangs over the edge.`;
    for (let j = 0; j < i; j++) if (Math.hypot(a.x - alive[j].x, a.y - alive[j].y) < r + g.rad(alive[j]) - .003) return `The pieces on ${spot(a.x, a.y)} and ${spot(alive[j].x, alive[j].y)} overlap.`;
    if (a.type === 'p' && (a.side === 'w' ? a.y < .8 : a.y > 7.2)) return 'A pawn on the last row would already be a queen.';
  }
  if (g.kingThreat(other(pos.turn))) return `${SIDE[other(pos.turn)]} is in check, but it is ${SIDE[pos.turn]}\u2019s turn.`;
  return '';
}

// ---------- notation ----------
function sanOf(E, P, ply, pre, params){
  const end = ply.mate ? '#' : ply.check ? '+' : '';
  if (ply.castle) return (ply.to[0] > ply.from[0] ? 'O-O' : 'O-O-O') + end;
  const to = spot(ply.to[0], ply.to[1]), from = spot(ply.from[0], ply.from[1]), took = ply.caps.length ? 'x' : '';
  if (ply.type === 'p') return (took ? from[0] + 'x' : '') + to + (ply.promo ? '=Q' : '') + (ply.ep ? ' e.p.' : '') + end;
  // which one: the file, else the row, else the whole spot it came from, when another of its kind stands on the board
  let who = '';
  const twins = pre.pieces.filter((q, i) => i !== ply.i && q[4] && q[1] === ply.side && q[0] === ply.type);
  if (twins.length){
    const g = gameAt(E, P, pre, params), rivals = twins.filter(q => { const e = g.pieces[pre.pieces.indexOf(q)]; return g.reaches(e, ply.to[0], ply.to[1], null); }).map(q => spot(q[2], q[3]));
    if (rivals.length) who = rivals.every(s => s[0] !== from[0]) ? from[0] : rivals.every(s => s[1] !== from[1]) ? from[1] : from;
  }
  return ply.type.toUpperCase() + who + (who.length > 2 && !took ? '-' : '') + took + to + end;
}

// ---------- a record from the server's game ----------
// g: GET /api/games/:id with moves. The game is played again by the engine, tick for tick.
function fromServer(E, P, g){
  const rec = { mode: g.mode, id: g.id || null, white: who(g.white), black: who(g.black), winner: g.winner, reason: g.reason || '', date: g.started_at || g.date || null,
    rated: !!g.rated, params: E.cleanParams(g.params), plies: [], pos: [], tape: null, replay: { params: g.params, seed: g.seed, countdown: g.countdown, ticks: g.ticks, moves: g.moves } };
  const turns = rec.mode === 'turns', open = new Map(), STEP = 3;
  let before = null, jSeen = 0, tick = 0;
  const alive = () => before.pieces.map(p => p[4]);
  if (!turns) rec.tape = { step: STEP / 60, frames: [], info: [] };
  const close = (ply, x) => { // this launch has come to rest (or its piece fell)
    const p = x.pieces[ply.i]; open.delete(ply.i);
    ply.t1 = x.st.tick; if (p.alive || !ply.to) ply.to = [p.x, p.y]; ply.promo = ply.type === 'p' && p.type === 'q'; ply.lost = !p.alive;
    ply.check = !x.st.over && !!x.kingThreat(other(ply.side));
  };
  const end = E.replay({ params: g.params, seed: g.seed, countdown: g.countdown, ticks: Math.min(g.ticks, MAX_TICKS), moves: g.moves }, (x, j) => {
    tick = x.st.tick;
    if (!before) before = grab(x.pieces, x.st.turn);
    for (; jSeen < j; jSeen++){
      const m = g.moves[jSeen]; if (m.r.k === 'resign') continue;
      const p = x.pieces[m.r.i], b = before.pieces[m.r.i], last = x.st.last;
      if (open.has(m.r.i)) close(open.get(m.r.i), x);
      const castle = b[0] === 'k' && !!p.mv && x.pieces.some(q => q !== p && q.side === p.side && q.type === 'r' && q.mv && q.mv.mode === 'jump');
      const path = p.mv && p.mv.sx !== undefined && !(last && last.pts[0][0] === b[2] && last.pts[0][1] === b[3]) ? [[b[2], b[3]]] : last ? last.pts.map(q => q.slice()) : [[b[2], b[3]]];
      const ply = { side: m.s, i: m.r.i, type: b[0], from: [b[2], b[3]], to: null, path, jump: b[0] === 'n', caps: [], promo: false, castle, ep: m.r.k === 'e', check: false, mate: false,
        clock: { w: x.clock.w, b: x.clock.b }, t: m.t, t1: m.t };
      if (turns) before.turn = m.s;
      rec.pos.push(before); rec.plies.push(ply); open.set(m.r.i, ply);
      if (path.length === 1) ply.free = true; // several launches in one tick: the path is drawn once it has landed
    }
    // who fell this tick, and to whom
    const was = alive();
    x.pieces.forEach((v, i) => {
      if (!was[i] || v.alive) return;
      const vx = before.pieces[i][2], vy = before.pieces[i][3]; let best = null, bd = 1.3;
      for (const ply of rec.plies.slice(-40)){ const k = x.pieces[ply.i]; if (ply.side === v.side || !(open.get(ply.i) === ply)) continue; const d = ply.ep ? 0 : Math.hypot(k.x - vx, k.y - vy); if (d < bd){ bd = d; best = ply; } }
      if (best) best.caps.push(i);
    });
    for (const [i, ply] of [...open]){ const p = x.pieces[i]; if (!p.alive || !p.mv) close(ply, x); }
    before = grab(x.pieces, x.st.turn);
    if (rec.tape && x.st.tick % STEP === 0) tapeFrame(rec.tape, x);
  });
  for (const ply of [...open.values()]) close(ply, end);
  rec.unseen = g.moves.slice(jSeen).filter(m => m.r.k !== 'resign').length; // asked for in the instant the game ended: never left the ground
  rec.pos.push(grab(end.pieces, end.st.turn));
  if (rec.tape) tapeFrame(rec.tape, end);
  for (const ply of rec.plies) if (ply.free){ ply.path = [ply.from, ply.to]; delete ply.free; }
  rec.winner = end.st.over || rec.winner; rec.reason = end.st.reason || rec.reason; rec.end = { w: end.clock.w, b: end.clock.b };
  return finish(E, P, rec);
}
function tapeFrame(tape, x){
  const f = new Float32Array(x.pieces.length * 4);
  x.pieces.forEach((p, i) => { f[i * 4] = p.x; f[i * 4 + 1] = p.y; f[i * 4 + 2] = p.h || 0; f[i * 4 + 3] = !p.alive ? 0 : p.type === 'q' ? 2 : 1; });
  tape.frames.push(f); tape.info.push([x.st.elapsed, x.energy.w, x.energy.b]);
}
const who = u => ({ name: String(u && (u.username || u.name) || '?').slice(0, 40), elo: u && (u.elo_before ?? u.elo) || null });

// ---------- a record from this device (site/game-record.js), for games against the computer ----------
// d: { mode: 'turns', white, black, winner, reason, date, params, start: position, plies: [{i, pts, after: [[n, type, x, y, alive]], clock}] }
function fromLocal(E, P, d){
  if (!d || !d.start || !Array.isArray(d.start.pieces) || !Array.isArray(d.plies) || d.plies.length > MAX_PLIES || d.start.pieces.length > 40) throw new Error('This game record can\u2019t be read.');
  const num = v => { if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) > 7200) throw new Error('This game record can\u2019t be read.'); return v; };
  const kind = t => { if (!Object.hasOwn(VAL, t)) throw new Error('This game record can\u2019t be read.'); return t; };
  let cur = { turn: d.start.turn === 'b' ? 'b' : 'w', pieces: d.start.pieces.map(p => [kind(p[0]), p[1] === 'b' ? 'b' : 'w', num(p[2]), num(p[3]), p[4] ? 1 : 0, p[5] ? 1 : 0]) };
  const rec = { mode: 'turns', local: true, id: null, white: who(d.white), black: who(d.black), winner: ['w', 'b', 'draw'].includes(d.winner) ? d.winner : null, reason: String(d.reason || '').slice(0, 200), date: +d.date || null,
    rated: false, params: E.cleanParams(d.params), plies: [], pos: [], tape: null, end: null, replay: null, localData: d };
  for (const q of d.plies){
    const p = cur.pieces[q.i]; if (!p || !p[4]) throw new Error('This game record can\u2019t be read.');
    const next = { turn: other(p[1]), pieces: cur.pieces.map(z => z.slice()) };
    for (const [n, type, x, y, alive] of q.after){ const z = next.pieces[n]; if (!z) throw new Error('This game record can\u2019t be read.'); z[0] = kind(type); z[2] = num(x); z[3] = num(y); z[4] = alive ? 1 : 0; }
    const e = next.pieces[q.i]; e[5] = 1;
    const caps = next.pieces.map((z, i) => cur.pieces[i][4] && !z[4] ? i : -1).filter(i => i >= 0);
    const rook = p[0] === 'k' && Math.abs(e[2] - p[2]) > 1.6 && Math.abs(e[3] - p[3]) < .3 ? next.pieces.find((z, i) => i !== q.i && z[1] === p[1] && z[0] === 'r' && Math.hypot(z[2] - cur.pieces[i][2], z[3] - cur.pieces[i][3]) > .5) : null;
    if (rook) rook[5] = 1;
    cur.turn = p[1]; // the side that launched
    rec.pos.push(cur);
    rec.plies.push({ side: p[1], i: q.i, type: p[0], from: [p[2], p[3]], to: [e[2], e[3]], path: q.pts.slice(0, 26).map(z => [num(z[0]), num(z[1])]), jump: p[0] === 'n', caps, promo: p[0] === 'p' && e[0] === 'q', castle: !!rook,
      ep: false, check: false, mate: false, clock: { w: num(q.clock[0]), b: num(q.clock[1]) }, t: 0, t1: 0 });
    cur = next;
  }
  rec.pos.push(cur);
  rec.plies.forEach((ply, k) => { const g = gameAt(E, P, rec.pos[k + 1], rec.params); ply.check = !!g.kingThreat(other(ply.side)); });
  return finish(E, P, rec);
}
function finish(E, P, rec){
  const n = rec.plies.length;
  if (n && /^Checkmate/.test(rec.reason)){ let k = n - 1; while (k > 0 && rec.plies[k].side !== rec.winner) k--; rec.plies[k].mate = true; }
  rec.plies.forEach((ply, k) => { ply.san = sanOf(E, P, ply, rec.pos[k], rec.params); });
  return rec;
}

// ---------- the game file (.sgn): readable by people, exact for the site ----------
const RESULT = { w: '1-0', b: '0-1', draw: '1/2-1/2' };
const clockText = s => { s = Math.max(0, s); const t = Math.floor(s * 10) / 10; return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t < 20 ? (t % 60).toFixed(1) : Math.floor(t % 60)); };
function movesText(rec, o = {}){
  const out = []; let last = null, n = 0;
  rec.plies.forEach(ply => {
    if (rec.mode === 'turns'){
      if (ply.side === 'w' || last === null || last === ply.side){ n++; out.push(n + (ply.side === 'w' ? '.' : '...')); }
      last = ply.side; out.push(ply.san); if (o.clocks) out.push(`{${clockText(ply.clock[ply.side])}}`);
    } else out.push(`${((ply.t - (rec.replay ? rec.replay.countdown * 60 : 0)) / 60).toFixed(1)}s ${ply.side === 'w' ? 'W' : 'B'} ${ply.san}${ply.lost ? ' (lost)' : ''}`);
  });
  if (rec.mode !== 'turns') return out.join('\n');
  // lines of about 90 characters
  const lines = ['']; for (const w of out){ if (lines[lines.length - 1].length + w.length > 90) lines.push(''); lines[lines.length - 1] += (lines[lines.length - 1] ? ' ' : '') + w; }
  return lines.join('\n');
}
function toText(rec, link){
  const tag = (k, v) => v === null || v === undefined || v === '' ? '' : `[${k} "${String(v).replace(/["\\\r\n]/g, ' ')}"]\n`;
  const p = rec.params, data = rec.localData ? { local: rec.localData } : { game: Object.assign({ mode: rec.mode, white: rec.white, black: rec.black, rated: rec.rated, date: rec.date, winner: rec.winner, reason: rec.reason }, rec.replay) };
  return tag('Game', 'Squareless Chess') + tag('White', rec.white.name) + tag('WhiteElo', rec.white.elo) + tag('Black', rec.black.name) + tag('BlackElo', rec.black.elo)
    + tag('Date', rec.date ? new Date(rec.date).toISOString().slice(0, 10) : '') + tag('Mode', rec.mode === 'turns' ? 'Turn-based' : 'Real-time')
    + (rec.mode === 'turns' ? tag('TimeControl', `${p.clockMin}+${p.increment}`) : '') + tag('Result', RESULT[rec.winner] || '*') + tag('Ending', rec.reason) + tag('Link', link)
    + `\n${movesText(rec, { clocks: true })}\n${RESULT[rec.winner] || '*'}\n\n% The line below lets the site play this game back exactly.\n%data ${JSON.stringify(data)}\n`;
}
function parseText(E, P, text){
  const m = /^%data (\{.*\})\s*$/m.exec(String(text || '').slice(0, 3e6)), bad = () => new Error('This file has no Squareless Chess game in it.');
  if (!m) throw bad();
  let d; try { d = JSON.parse(m[1]); } catch (e) { throw bad(); }
  if (d.local) return fromLocal(E, P, d.local);
  const g = d.game;
  if (!g || !['turns', 'realtime'].includes(g.mode) || !Array.isArray(g.moves) || g.moves.length > MAX_PLIES || !Number.isInteger(g.ticks) || g.ticks < 0 || g.ticks > MAX_TICKS || typeof g.seed !== 'number' || !(g.countdown >= 0 && g.countdown <= 60)) throw bad();
  for (const q of g.moves) if (!q || !Number.isInteger(q.t) || !['w', 'b'].includes(q.s) || !q.r || !['l', 'e', 'resign'].includes(q.r.k) || (q.r.k !== 'resign' && !Number.isInteger(q.r.i))) throw bad();
  g.params = Object.assign({}, g.params, { timing: g.mode });
  // a launch the engine refuses means the file was changed: then it isn't a game anybody played
  const rec = fromServer(E, P, Object.assign({}, g, { id: null, rated: false }));
  if (rec.plies.some(q => !q.to) || rec.plies.length + rec.unseen !== g.moves.filter(q => q.r.k !== 'resign').length) throw bad();
  rec.file = true;
  return rec;
}

// ---------- what the board shows ----------
const material = pos => pos.pieces.reduce((n, p) => n + (p[4] ? (p[1] === 'w' ? VAL[p[0]] : -VAL[p[0]]) : 0), 0);
// How many pieces of each side could take something standing at each spot of an n by n grid. A piece that already stands
// on the spot is looked past, as the engine does when it asks whether that piece is covered.
function control(g, n){
  const w = new Uint8Array(n * n), b = new Uint8Array(n * n), R = g.R;
  const live = g.pieces.filter(p => p.alive);
  for (let v = 0; v < n; v++) for (let u = 0; u < n; u++){
    const x = Math.max(R, Math.min(8 - R, (u + .5) / n * 8)), y = Math.max(R, Math.min(8 - R, (v + .5) / n * 8)), here = live.filter(q => Math.hypot(q.x - x, q.y - y) < g.rad(q)), ign = new Set(here);
    for (const p of live) if (!ign.has(p) && g.reaches(p, x, y, ign, R)) (p.side === 'w' ? w : b)[v * n + u]++;
  }
  return { n, w, b };
}
// the share of the board where each side has more pieces bearing on a spot than the other
function share(c){ let w = 0, b = 0; for (let i = 0; i < c.w.length; i++){ if (c.w[i] > c.b[i]) w++; else if (c.b[i] > c.w[i]) b++; } return { w: w / c.w.length, b: b / c.b.length }; }

// ---------- launches that win something you can show ----------
const LANE_STEP = .08;
// Every launch worth trying for a check: each lane at close steps, shots at every enemy, knight jumps, king steps.
function* launches(g, side){
  for (const p of g.pieces){
    if (!p.alive || p.side !== side) continue;
    const seen = new Set(), out = [];
    const add = (a, x, y) => { if (!a || !a.valid) return; const k = a.ex.toFixed(2) + ',' + a.ey.toFixed(2) + ',' + a.caps.length; if (!seen.has(k)){ seen.add(k); out.push({ p, a, x, y }); } };
    for (const q of g.pieces) if (q.alive && q.side !== side) add(g.aimAt(p, q.x, q.y), q.x, q.y);
    const ls = p.type === 'n' || p.type === 'k' ? null : g.lanes(p);
    if (!ls) for (const a of g.candidates(p)){ const t = a.caps.length ? a.caps[0] : { x: a.ex, y: a.ey }; add(g.aimAt(p, t.x, t.y), t.x, t.y); }
    else for (const ln of ls) for (let d = Math.min(ln.max, g.wallDist(p.x, p.y, ln.d)); d >= .1; d -= LANE_STEP){ const x = p.x + ln.d[0] * d, y = p.y + ln.d[1] * d; add(g.aimAt(p, x, y), x, y); }
    yield out;
  }
}
// what the board would look like after launch a, without playing it: fn runs with the pieces moved
function after(g, p, a, fn){
  const o = [p.x, p.y, p.type], k = a.rook, ko = k && [k.x, k.y], caps = a.caps.filter(q => q.alive);
  p.x = a.ex; p.y = a.ey; if (k){ k.x = a.rx; k.y = a.ry; } for (const q of caps) q.alive = false;
  if (p.type === 'p' && (p.side === 'w' ? p.y < .8 : p.y > 7.2)) p.type = 'q';
  try { return fn(); } finally { [p.x, p.y, p.type] = o; if (k) [k.x, k.y] = ko; for (const q of caps) q.alive = true; }
}
const r3 = v => Math.round(v * 1000) / 1000;
// A launch that checkmates at once, or null. The one returned has been played out by the engine, so it is certain. Finding
// none is not proof that there is none: the search tries steps of .08 of a square. A generator, so a page can pause it.
function* mateSearch(E, P, pos, params){
  const g = gameAt(E, P, pos, params), side = pos.turn, foe = other(side);
  for (const list of launches(g, side)){
    for (const { p, a, x, y } of list){
      if (!after(g, p, a, () => g.kingThreat(foe)) || g.launchError(p, a)) continue;
      const m = { i: g.pieces.indexOf(p), x: r3(x), y: r3(y) }, c = P.cloneGame(E, g);
      if (!P.play(E, c, side, m).ok) continue;
      P.runToRest(E, c);
      if (c.st.over === side && /^Checkmate/.test(c.st.reason)) return describe(E, P, g, c, m, pos, params);
    }
    yield;
  }
  return null;
}
function describe(E, P, g, c, m, pos, params){
  const p = g.pieces[m.i], e = c.pieces[m.i], ply = { side: p.side, i: m.i, type: p.type, from: [p.x, p.y], to: [e.x, e.y], caps: g.pieces.map((q, i) => q.alive && !c.pieces[i].alive ? i : -1).filter(i => i >= 0),
    promo: p.type !== e.type, castle: p.type === 'k' && Math.abs(e.x - p.x) > 1.6, check: !!c.kingThreat(other(p.side)), mate: !!c.st.over && /^Checkmate/.test(c.st.reason) };
  return Object.assign(m, { type: p.type, from: ply.from, to: ply.to, caps: ply.caps, san: sanOf(E, P, ply, pos, params) });
}
// The best capture that wins material on the spot: what it takes minus the piece itself if anything could take back, and
// minus the best such capture the other side then has. Played out by the engine before it is reported. null if none wins 2+.
function winningTake(E, P, pos, params, deep = true){
  const g = gameAt(E, P, pos, params), side = pos.turn, all = [];
  for (const p of g.pieces) if (p.alive && p.side === side) for (const q of g.pieces){
    if (!q.alive || q.side === side || q.type === 'k') continue;
    const a = g.aimAt(p, q.x, q.y); if (!a || !a.valid || !a.caps.includes(q)) continue;
    const promo = p.type === 'p' && (side === 'w' ? q.y < .8 : q.y > 7.2), back = g.influence(p, a.ex, a.ey, a).threats.length > 0;
    const gain = VAL[q.type] + (promo ? 8 : 0) - (back ? VAL[promo ? 'q' : p.type] || 99 : 0);
    if (gain >= 2) all.push({ p, q, gain, back });
  }
  all.sort((a, b) => b.gain - a.gain || VAL[a.p.type] - VAL[b.p.type]);
  for (const t of all.slice(0, 6)){
    if (g.launchError(t.p, g.aimAt(t.p, t.q.x, t.q.y))) continue;
    if (!deep) return { gain: t.gain };
    const m = { i: g.pieces.indexOf(t.p), x: r3(t.q.x), y: r3(t.q.y) }, c = P.cloneGame(E, g);
    if (!P.play(E, c, side, m).ok) continue;
    P.runToRest(E, c);
    if (c.pieces[g.pieces.indexOf(t.q)].alive) continue;
    const reply = c.st.over ? null : winningTake(E, P, grab(c.pieces, c.st.turn), params, false);
    // when it can be taken back, that is already counted in gain
    if (t.gain - (reply && !t.back ? reply.gain : reply ? Math.max(0, reply.gain - VAL[t.p.type]) : 0) < 2) continue;
    return Object.assign(describe(E, P, g, c, m, pos, params), { gain: t.gain, back: t.back, target: g.pieces.indexOf(t.q), taken: t.q.type });
  }
  return null;
}
// What a launch that was just played wins, counted the same way. before: the game as it was, c: after it came to rest.
function wonBy(E, P, before, c, i, params){
  const side = before.pieces[i].side, p = c.pieces[i], took = before.pieces.reduce((v, q, k) => v + (q.alive && q.side !== side && !c.pieces[k].alive ? VAL[q.type] || 0 : 0), 0);
  if (!took || c.st.over) return took;
  const back = p.alive && c.influence(p).threats.length > 0, reply = winningTake(E, P, grab(c.pieces, c.st.turn), params, false);
  return took - (back ? VAL[p.type] || 0 : 0) - (reply && !back ? reply.gain : reply ? Math.max(0, reply.gain - (VAL[p.type] || 0)) : 0);
}
// How close a slider came to a king it did not have in check: the gap in squares between the king and its attack line.
function nearLine(g, side){
  const k = g.pieces.find(p => p.alive && p.type === 'k' && p.side === side); if (!k || g.kingThreat(side)) return null;
  let best = null;
  for (const e of g.pieces){
    if (!e.alive || e.side === side || !'brq'.includes(e.type)) continue;
    for (const ln of g.lanes(e)){
      const cx = k.x - e.x, cy = k.y - e.y, proj = cx * ln.d[0] + cy * ln.d[1], cross = cx * ln.d[1] - cy * ln.d[0], gap = Math.abs(cross) - .6;
      if (proj <= 1 || gap <= 0 || gap > .1 || (best && best.gap <= gap)) continue;
      const s = Math.sign(cross) * (gap + .01), x = k.x - ln.d[1] * s, y = k.y + ln.d[0] * s; // just inside the line
      if (g.reaches(e, x, y, new Set([k]), g.rad(k), true)) best = { gap, by: g.pieces.indexOf(e), king: g.pieces.indexOf(k), at: [k.x, k.y] };
    }
  }
  return best;
}

// ---------- the key moments of a turn-based game ----------
// Only things that can be shown on the board: a mate that was there (played out by the engine), material that could be won,
// how close an attack line came. It never says a launch was the best one. A generator: call next() until done, in slices.
// Yields { done: 0..1 }; returns { moments, space: [{w, b}], think }.
function* study(E, P, rec){
  const out = [], n = rec.plies.length, params = rec.params, space = [], name = s => SIDE[s];
  let chance = null, near = { w: null, b: null };
  const pre = [];
  for (let k = 0; k <= n; k++){
    const pos = rec.pos[k], ply = rec.plies[k], prev = rec.plies[k - 1];
    if (k % 2 === 0 || k === n){ const g = gameAt(E, P, pos, params); space.push(Object.assign({ k }, share(control(g, 14)))); }
    yield { done: k / (n + 1) };
    if (!ply && rec.plies[n - 1] && rec.plies[n - 1].mate) break;
    if (!ply && !/ran out of time|resigned|left/.test(rec.reason)) break;
    const side = ply ? ply.side : prev ? other(prev.side) : pos.turn, here = Object.assign({}, pos, { turn: side });
    const g = gameAt(E, P, here, params);
    for (const s of ['w', 'b']){ const c = nearLine(g, s); if (c && (!near[s] || c.gap < near[s].gap)) near[s] = Object.assign(c, { k, side: s }); }
    // a checkmate that was there
    const mate = ply && ply.mate ? null : yield* mateSearch(E, P, here, params);
    if (mate){
      if (prev && !(chance && chance.kind === 'mate' && chance.side === side && chance.k === k - 2)) out.push({ k: k - 1, side: prev.side, kind: 'allowed', text: `After ${prev.san}, ${name(side)} had checkmate in one: ${mate.san}.`, show: k, launch: mate });
      if (ply) out.push({ k, side, kind: 'missed', played: ply.san, text: `${name(side)} played ${ply.san}, but ${mate.san} was checkmate.`, show: k, launch: mate });
      chance = { kind: 'mate', side, k };
    } else if (ply){
      const t = winningTake(E, P, here, params), got = ply.caps.reduce((v, i) => v + VAL[pos.pieces[i][0]], 0);
      if (t){
        const what = NAME[t.taken], where = spot(pos.pieces[t.target][2], pos.pieces[t.target][3]);
        const again = chance && chance.kind === 'take' && chance.target === t.target && chance.k === k - 2;
        // the launch before took as much itself: a trade, not a slip
        const traded = prev ? prev.caps.reduce((v, i) => v + VAL[rec.pos[k - 1].pieces[i][0]], 0) : 0;
        if (ply.caps.includes(t.target)){ if (prev && !again && !(traded >= t.gain - 1)) out.push({ k: k - 1, side: prev.side, kind: 'lost', size: t.gain, text: `${prev.san} left the ${what} on ${where} to be taken${t.back ? ` by a ${NAME[t.type]}` : ' for nothing'}. ${name(side)} took it.`, show: k, launch: t }); }
        else if (!ply.mate && got < t.gain && !again) out.push({ k, side, kind: 'chance', size: t.gain, played: ply.san, text: `The ${what} on ${where} could be taken with ${t.san}${t.back ? `, a ${NAME[t.type]} for a ${what}` : ', and nothing could take back'}. ${name(side)} played ${ply.san}.`, show: k, launch: t });
        chance = { kind: 'take', target: t.target, k };
      }
    }
    if (ply && ply.promo) out.push({ k, side, kind: 'promo', text: `${name(side)}\u2019s pawn became a queen on ${spot(ply.to[0], ply.to[1])}.`, show: k + 1 });
    if (ply && ply.mate) out.push({ k, side, kind: 'mate', text: `${ply.san}. Checkmate.`, show: k + 1 });
  }
  // the lead changing hands for good: the last time the side that was behind on material went ahead
  let sign = 0;
  for (let k = 1; k <= n; k++){ const v = material(rec.pos[k]), s = Math.abs(v) < 2 ? 0 : Math.sign(v); if (s && sign && s !== sign) out.push({ k: k - 1, side: s > 0 ? 'w' : 'b', kind: 'turn', text: `${rec.plies[k - 1].san}: ${name(s > 0 ? 'w' : 'b')} went ahead on material after being behind.`, show: k }); if (s) sign = s; }
  for (const s of ['w', 'b']) if (near[s]){ const c = near[s], q = rec.pos[c.k].pieces[c.by];
    out.push({ k: Math.max(0, c.k - 1), side: s, kind: 'close', text: `${name(s)}\u2019s king was ${c.gap < .01 ? 'less than 0.01' : c.gap.toFixed(2)} of a square outside the ${NAME[q[0]]}\u2019s line from ${spot(q[2], q[3])}.`, show: c.k, line: [c.by, c.king] }); }
  out.sort((a, b) => a.show - b.show || a.k - b.k);
  return { moments: out, space, think: thinking(rec) };
}
// seconds spent on each launch, from the clocks
function thinking(rec){
  const last = { w: rec.params.clockMin * 60, b: rec.params.clockMin * 60 }, first = { w: true, b: true };
  return rec.plies.map(q => { const s = q.side, left = q.clock[s], used = Math.max(0, last[s] + (first[s] ? 0 : rec.params.increment) - left); first[s] = false; last[s] = left; return used; });
}
// the plain numbers of a game, for both sides
function numbers(rec){
  const out = {}, think = rec.mode === 'turns' ? thinking(rec) : null;
  for (const s of ['w', 'b']){
    const mine = rec.plies.map((q, k) => k).filter(k => rec.plies[k].side === s), t = think ? mine.map(k => think[k]) : [];
    const dist = mine.reduce((v, k) => v + Math.hypot(rec.plies[k].to[0] - rec.plies[k].from[0], rec.plies[k].to[1] - rec.plies[k].from[1]), 0);
    const o = out[s] = { launches: mine.length, took: mine.reduce((v, k) => v + rec.plies[k].caps.reduce((z, i) => z + VAL[rec.pos[k].pieces[i][0]], 0), 0), checks: mine.filter(k => rec.plies[k].check || rec.plies[k].mate).length, distance: dist };
    if (think){ o.average = t.length ? t.reduce((a, b) => a + b, 0) / t.length : 0; o.longest = t.length ? Math.max(...t) : 0; o.longestAt = t.length ? mine[t.indexOf(o.longest)] : -1; o.lowest = mine.length ? Math.min(...mine.map(k => rec.plies[k].clock[s])) : 0; }
    else if (rec.tape){ const col = s === 'w' ? 1 : 2, on = rec.tape.info.filter(f => f[0] > 0); o.full = on.filter(f => f[col] >= rec.params.energyMax - .01).length * rec.tape.step; o.lostFlying = mine.filter(k => rec.plies[k].lost).length; }
  }
  return out;
}

return { spot, parseSpot, startPos, grab, gameAt, posText, parsePos, posError, sanOf, fromServer, fromLocal, movesText, toText, parseText, clockText, material, control, share, mateSearch, winningTake, nearLine, launches,
  wonBy, study, thinking, numbers, VAL, NAME, SIDE, other };
});
