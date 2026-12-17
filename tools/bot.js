// A practice opponent for ranked games on a local server. It signs up (or logs in) as "practice-bot",
// queues for the chosen mode, plays from the server's snapshots, and queues again after each game. It also accepts
// challenges sent to it (any mode). Bots are marked as bots by the server, so their games are never rated.
//   npm run bot -- turns          (or realtime)       BASE=http://localhost:3000 by default
// Its password is generated once and kept in data/bot-password (data/ is not committed).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const E = require('../engine/engine.js');
const AI = require('../engine/ai.js');
const WebSocket = require('ws');
const mode = process.argv[2] === 'realtime' ? 'realtime' : 'turns';
const botLevel = process.env.BOT_LEVEL || 'hard';
const base = process.env.BASE || 'http://localhost:' + (process.env.PORT || 3000);
const name = process.env.BOT_NAME || (mode === 'turns' ? 'practice-bot' : 'practice-bot-rt');
const pwFile = path.join(__dirname, '..', 'data', 'bot-password');
fs.mkdirSync(path.dirname(pwFile), { recursive: true });
if (!fs.existsSync(pwFile)) fs.writeFileSync(pwFile, crypto.randomBytes(12).toString('hex'), { mode: 0o600 });
const password = fs.readFileSync(pwFile, 'utf8').trim();

async function session(){
  const post = (url, body) => fetch(base + url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  let r = await post('/api/signup', { username: name, password });
  if (r.status === 409) r = await post('/api/login', { username: name, password });
  if (!r.ok) throw new Error('could not sign in: ' + (await r.text()));
  return r.headers.get('set-cookie').split(';')[0];
}

(async () => {
  const cookie = await session();
  const ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws', { headers: { cookie } });
  let g = null, side = null, wait = 0, gameMode = mode, aiState = { recent: [], idle: 0 };
  const queue = () => { ws.send(JSON.stringify({ t: 'queue', mode })); console.log(`${name} (${botLevel}) waiting for a ${mode} game...`); };
  ws.on('close', () => { console.log('disconnected'); process.exit(1); });
  ws.on('message', d => {
    const m = JSON.parse(d);
    if (m.t === 'hello'){ if (m.game) console.log('resuming a game'); else queue(); }
    if (m.t === 'challenge' && m.c.status === 'pending' && m.c.to.username.toLowerCase() === name.toLowerCase() && !g){
      // someone challenged the bot: leave the queue, accept, and wait for them on the game
      ws.send(JSON.stringify({ t: 'cancel' }));
      fetch(base + '/api/challenges/' + m.c.id + '/accept', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: '{}' })
        .then(r => { if (r.ok){ console.log('accepted a challenge from', m.c.from.username); ws.send(JSON.stringify({ t: 'join', challenge: m.c.id })); setTimeout(() => { if (!g) queue(); }, 90000); } else queue(); })
        .catch(() => queue());
    }
    if (m.t === 'challenge' && m.c.to.username.toLowerCase() === name.toLowerCase() && ['cancelled', 'expired'].includes(m.c.status) && !g) queue();
    if (m.t === 'start'){ side = m.game.side; gameMode = m.game.mode; aiState = { recent: [], idle: 0 };
      g = E.createGame({ params: m.game.rules.params }); g.setup();
      console.log('playing', side === 'w' ? 'white' : 'black', 'vs', side === 'w' ? m.game.black.username : m.game.white.username); }
    if (m.t === 'over'){ console.log('game over:', m.result.winner === side ? 'bot won' : m.result.winner === 'draw' ? 'draw' : 'bot lost'); g = null; setTimeout(queue, 1500); }
    if (m.t !== 'snap' || !g) return;
    const s = m.s;
    s.pc.forEach((a, i) => Object.assign(g.pieces[i], { type: a[0], side: a[1], x: a[2], y: a[3], alive: !!a[4], mv: a[5] ? {} : null, rest: a[7], cd: a[8], air: !!a[9], moved: !!a[10] }));
    Object.assign(g.st, { turn: s.tu, phase: s.ph, over: s.ov, count: s.cn, sd: !!s.sd }); g.energy.w = s.e[0]; g.energy.b = s.e[1];
    g.st.qte = s.q ? { target: g.pieces[s.q.t], takers: s.q.k.map(k => g.pieces[k]).filter(Boolean), x: s.q.x, y: s.q.y, t: s.q.tt, max: s.q.mx, side: s.q.s } : null;
    if (s.ov || s.cn > 0 || (g.turns() && (s.tu !== side || s.ph !== 'aim'))) return;
    if (--wait > 0) return;
    if (g.st.qte && g.st.qte.side === side && g.st.qte.takers.length){
      wait = 6;
      ws.send(JSON.stringify({ t: 'req', k: 'e', i: g.pieces.indexOf(g.st.qte.takers[0]) }));
      return;
    }
    wait = gameMode === 'turns' ? 12 : 8 + Math.random() * 10;
    const a = g.turns()
      ? AI.chooseBestTurnMove(E, g, side, botLevel, aiState).best
      : AI.decideRealtime(E, g, side, botLevel, aiState);
    if (!a) return;
    ws.send(JSON.stringify({ t: 'req', k: 'l', i: g.pieces.indexOf(a.p), x: a.ex, y: a.ey, b: +(a.boost || 1).toFixed(2) }));
  });
})().catch(e => { console.error(e.message); process.exit(1); });
