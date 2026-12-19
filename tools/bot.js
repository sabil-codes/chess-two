// A practice opponent that plays over the WebSocket like a person would, with optional sporadic LLM chat.
//   npm run bot -- turns          (or realtime)
//   node tools/bot.js --fleet     run both practice opponents (turns and realtime) at once
// Not needed in normal running: the server itself finds opponents for people waiting in a ranked queue (server/live.js).
// Its password is generated once and kept in data/bot-password (data/ is not committed).
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const E = require('../engine/engine.js');
const AI = require('../engine/ai.js');
const WebSocket = require('ws');
const { maybeBotReply, maybeSporadicRemark } = require('../server/botChat.js');


const args = process.argv.slice(2);
const fleetMode = args.includes('--fleet') || process.env.BOT_FLEET === '1';
const defaultMode = args.includes('realtime') ? 'realtime' : 'turns';
const base = process.env.BASE || 'http://localhost:' + (process.env.PORT || 3000);
const pwFile = path.join(__dirname, '..', 'data', 'bot-password');
fs.mkdirSync(path.dirname(pwFile), { recursive: true });
if (!fs.existsSync(pwFile)) fs.writeFileSync(pwFile, crypto.randomBytes(12).toString('hex'), { mode: 0o600 });
const password = process.env.BOT_FLEET_PASSWORD || fs.readFileSync(pwFile, 'utf8').trim();

async function session(username){
  const post = (url, body) => fetch(base + url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  let r = await post('/api/login', { username, password });
  if (r.status === 401){
    const s = await post('/api/signup', { username, password });
    r = s.status === 409 ? await post('/api/login', { username, password }) : s;
  }
  if (!r.ok) throw new Error(`${username}: could not sign in (${r.status}): ${await r.text()}`);
  return r.headers.get('set-cookie').split(';')[0];
}

function summarizeBoard(g, mySide){
  const mine = g.pieces.filter(p => p.alive && p.side === mySide);
  const theirs = g.pieces.filter(p => p.alive && p.side !== mySide);
  return `${g.turns() ? 'turns' : 'realtime'} tick ${g.st.tick}, mine=${mine.length} pcs, opp=${theirs.length} pcs`;
}

function runBot(botSpec){
  const name = botSpec.username;
  const mode = botSpec.mode || defaultMode;
  const botLevel = botSpec.skill || process.env.BOT_LEVEL || 'hard';
  const queueOnIdle = botSpec.queueOnIdle !== false;
  let stopped = false;

  async function loop(){
    while (!stopped){
      try {
        const cookie = await session(name);
        await new Promise((done) => {
          const ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws', { headers: { cookie } });
          let g = null, side = null, wait = 0, gameMode = mode, aiState = { recent: [], idle: 0 };
          let chatHistory = [], hadQueen = true, lastEnemyAlive = 16, idleTimer = null;

          const clearTimers = () => { if (idleTimer){ clearTimeout(idleTimer); idleTimer = null; } };
          const queue = () => {
            if (!queueOnIdle) return;
            ws.send(JSON.stringify({ t: 'queue', mode }));
            console.log(`${name} (${botLevel}) waiting for a ${mode} game...`);
          };
          const sendChatDelayed = (res) => {
            if (!res || !res.text || ws.readyState !== 1) return;
            const t = setTimeout(() => {
              if (ws.readyState === 1 && g && !g.st.over){
                ws.send(JSON.stringify({ t: 'chat', text: res.text }));
                chatHistory.push({ from: name, text: res.text });
              }
            }, res.delayMs || 1200);
            t.unref?.();
          };
          const triggerRemark = (event) => {
            if (!g || g.st.over) return;
            maybeSporadicRemark({ bot: botSpec, event, gameSummary: summarizeBoard(g, side), chatHistory })
              .then(sendChatDelayed).catch(() => {});
          };

          ws.on('close', () => { clearTimers(); done(); });
          ws.on('error', () => { clearTimers(); });
          ws.on('message', d => { try { onMessage(JSON.parse(d)); } catch (e){ console.error(`${name}:`, e.message); } });
          const onMessage = m => {
            if (m.t === 'hello'){
              if (m.game) console.log(`${name}: resuming a game`);
              else queue();
            }
            if (m.t === 'challenge' && m.c.status === 'pending' && m.c.to.username.toLowerCase() === name.toLowerCase() && !g){
              ws.send(JSON.stringify({ t: 'cancel' }));
              fetch(base + '/api/challenges/' + m.c.id + '/accept', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: '{}' })
                .then(r => {
                  if (r.ok){
                    console.log(`${name}: accepted a challenge from ${m.c.from.username}`);
                    ws.send(JSON.stringify({ t: 'join', challenge: m.c.id }));
                    setTimeout(() => { if (!g && ws.readyState === 1) queue(); }, 90000).unref?.();
                  } else queue();
                }).catch(() => queue());
            }
            if (m.t === 'challenge' && m.c.to.username.toLowerCase() === name.toLowerCase() && ['cancelled', 'expired'].includes(m.c.status) && !g) queue();
            if (m.t === 'chat' && g && m.from !== name){
              chatHistory.push({ from: m.from, text: m.text });
              maybeBotReply({ bot: botSpec, opponentText: m.text, gameSummary: summarizeBoard(g, side), chatHistory })
                .then(sendChatDelayed).catch(() => {});
            }
            if (m.t === 'start'){
              side = m.game.side; gameMode = m.game.mode; aiState = { recent: [], idle: 0 };
              chatHistory = []; hadQueen = true; lastEnemyAlive = 16;
              g = E.createGame({ params: m.game.rules.params }); g.setup();
              console.log(`${name}: playing ${side === 'w' ? 'white' : 'black'} vs ${side === 'w' ? m.game.black.username : m.game.white.username}`);
              triggerRemark('opening');
            }
            if (m.t === 'over'){
              clearTimers();
              console.log(`${name}: game over:`, m.result.winner === side ? 'bot won' : m.result.winner === 'draw' ? 'draw' : 'bot lost');
              g = null;
              setTimeout(queue, 1500).unref?.();
            }
            if (m.t !== 'snap' || !g) return;
            const s = m.s;
            s.pc.forEach((a, i) => Object.assign(g.pieces[i], { type: a[0], side: a[1], x: a[2], y: a[3], alive: !!a[4], mv: a[5] ? {} : null, rest: a[7], cd: a[8], air: !!a[9], moved: !!a[10] }));
            Object.assign(g.st, { turn: s.tu, phase: s.ph, over: s.ov, count: s.cn, sd: !!s.sd }); g.energy.w = s.e[0]; g.energy.b = s.e[1];
            g.st.qte = s.q ? { target: g.pieces[s.q.t], takers: s.q.k.map(k => g.pieces[k]).filter(Boolean), x: s.q.x, y: s.q.y, t: s.q.tt, max: s.q.mx, side: s.q.s } : null;

            const hasQueenNow = g.pieces.some(p => p.alive && p.side === side && p.type === 'q');
            if (hadQueen && !hasQueenNow){ hadQueen = false; triggerRemark('queen_loss'); }
            const enemyAliveNow = g.pieces.filter(p => p.alive && p.side !== side).length;
            if (lastEnemyAlive - enemyAliveNow >= 2) triggerRemark('multi_capture');
            lastEnemyAlive = enemyAliveNow;

            if (s.ov || s.cn > 0 || (g.turns() && (s.tu !== side || s.ph !== 'aim'))) return;
            if (--wait > 0) return;
            if (g.st.qte && g.st.qte.side === side && g.st.qte.takers.length){
              wait = 6;
              ws.send(JSON.stringify({ t: 'req', k: 'e', i: g.pieces.indexOf(g.st.qte.takers[0]) }));
              return;
            }
            wait = gameMode === 'turns' ? 12 : 8 + Math.random() * 10;
            let a = null;
            try {
              a = g.turns()
                ? AI.chooseBestTurnMove(E, g, side, botLevel, aiState).best
                : AI.decideRealtime(E, g, side, botLevel, aiState);
            } catch (e){ console.error(`${name}: move skipped:`, e.message); return; }
            if (!a) return;
            ws.send(JSON.stringify({ t: 'req', k: 'l', i: g.pieces.indexOf(a.p), x: a.ex, y: a.ey, b: +(a.boost || 1).toFixed(2) }));
          };
        });
      } catch (e){
        console.error(`${name}:`, e.message);
      }
      if (!fleetMode) process.exit(1);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
  loop();
  return () => { stopped = true; };
}

if (require.main === module){
  if (fleetMode){
    const specs = [
      { username: 'practice-bot', skill: 'hard', mode: 'turns' },
      { username: 'practice-bot-rt', skill: 'hard', mode: 'realtime' },
    ];
    console.log(`Starting ${specs.length} practice opponents against ${base}`);
    specs.forEach((b, idx) => setTimeout(() => runBot(b), idx * 150));
  } else {
    const singleName = process.env.BOT_NAME || (defaultMode === 'turns' ? 'practice-bot' : 'practice-bot-rt');
    runBot({ username: singleName, skill: process.env.BOT_LEVEL || 'hard', tier: 'Hard', mode: defaultMode });
  }
}

module.exports = { runBot, summarizeBoard };
