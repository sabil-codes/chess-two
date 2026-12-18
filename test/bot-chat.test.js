// LLM bot chat formatting, <think> stripping, sporadic firing rates, offline fallback, and WS chat relay tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const WebSocket = require('ws');
const E = require('../engine/engine.js');
const { createLive } = require('../server/live.js');
const { stripThinking, cleanChatText, maybeBotReply, maybeSporadicRemark } = require('../server/botChat.js');

test('cleanChatText strips <think> tags, prefixes, quotes, and rejects AI tells', () => {
  assert.equal(stripThinking('<think>internal reasoning</think>\n"nice shot lol"').trim(), '"nice shot lol"');
  assert.equal(cleanChatText('<think>pondering pins</think>\nBot: "glhf!!"'), 'glhf!');
  assert.equal(cleanChatText('<think>unclosed thinking block'), '');
  assert.equal(cleanChatText('As an AI language model, good luck!'), '');
});

test('maybeBotReply parses LLM output and gracefully falls back when offline', async () => {
  const bot = { username: 'milo_chen', skill: 'easy', tier: 'Easy', persona: 'casual student' };
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return {
      ok: true,
      async json(){
        return { choices: [{ message: { content: '<think>keep it casual</think>lol nice pin angle' } }] };
      },
    };
  };
  const r = await maybeBotReply({
    bot,
    opponentText: 'hey nice opening',
    gameSummary: 'turns tick 120',
    rng: () => 0.25,
    fetchFn: fakeFetch,
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.chat_template_kwargs.enable_thinking, false);
  assert.equal(calls[0].body.max_tokens, 45);
  assert.equal(r.text, 'lol nice pin angle');
  assert.equal(r.source, 'llm');
  assert.ok(r.delayMs >= 900 && r.delayMs <= 2800);

  const offline = await maybeBotReply({
    bot,
    opponentText: 'glhf',
    rng: () => 0.3,
    fetchFn: async () => { throw new Error('ECONNREFUSED'); },
  });
  assert.equal(offline.source, 'fallback');
  assert.ok(offline.text.length > 0);
});

test('maybeSporadicRemark enforces low probability and per-game cap', async () => {
  const bot = { username: 'viktor_holm', skill: 'master', tier: 'Master' };
  const fetchFn = async () => ({ ok: true, async json(){ return { choices: [{ message: { content: 'gl' } }] }; } });

  let fires = 0;
  for (let i = 0; i < 100; i++){
    const res = await maybeSporadicRemark({ bot, event: 'opening', rng: () => i / 100, fetchFn });
    if (res) fires++;
  }
  assert.ok(fires >= 5 && fires <= 15, `expected sporadic rate around 9%, got ${fires}%`);

  const capped = await maybeSporadicRemark({
    bot,
    event: 'queen_loss',
    chatHistory: [{ from: 'viktor_holm', text: '1' }, { from: 'viktor_holm', text: '2' }, { from: 'viktor_holm', text: '3' }],
    rng: () => 0.01,
    fetchFn,
  });
  assert.equal(capped, null, 'bots stop once per-game cap is reached');
});

test('live.js WS relays sanitized chat with country/avatar and enforces per-socket cooldown', async () => {
  const USERS = {
    ann: { id: 1, username: 'ann', elo_turns: 1200, elo_realtime: 1200, country: 'CA', avatar: 'star' },
    ben: { id: 2, username: 'ben', elo_turns: 1220, elo_realtime: 1220, country: 'JP', avatar: 'dragon' },
  };
  let clk = 10000;
  const server = http.createServer();
  const live = createLive({
    server,
    authenticate: req => USERS[(req.headers.cookie || '').replace('user=', '')] || null,
    getRules: mode => ({ version: 1, params: Object.assign({}, E.DEFAULTS, { timing: mode }) }),
    speed: 6, countdown: 0.1, disconnectMs: 500, now: () => clk,
  });
  await new Promise(r => server.listen(0, r));
  const url = `ws://127.0.0.1:${server.address().port}/ws`;
  const open = name => new Promise((ok, bad) => {
    const ws = new WebSocket(url, { headers: { cookie: 'user=' + name } });
    ws.inbox = []; ws.waiters = [];
    ws.on('message', d => { const m = JSON.parse(d); ws.inbox.push(m); ws.waiters = ws.waiters.filter(w => !(w.f(m) && (w.ok(m), true))); });
    ws.on('open', () => ok(ws)); ws.on('error', bad);
  });
  const next = (ws, f) => new Promise((ok, bad) => {
    const i = ws.inbox.findIndex(f);
    if (i >= 0) return ok(ws.inbox.splice(i, 1)[0]);
    const tm = setTimeout(() => bad(new Error('timeout')), 5000);
    ws.waiters.push({ f, ok: m => { clearTimeout(tm); ws.inbox.splice(ws.inbox.indexOf(m), 1); ok(m); } });
  });
  const [A, B] = [await open('ann'), await open('ben')];
  await next(A, m => m.t === 'hello'); await next(B, m => m.t === 'hello');
  A.send(JSON.stringify({ t: 'queue', mode: 'turns' }));
  B.send(JSON.stringify({ t: 'queue', mode: 'turns' }));
  const [sa, sb] = await Promise.all([next(A, m => m.t === 'start'), next(B, m => m.t === 'start')]);
  assert.equal(sa.game.white.country === 'CA' || sa.game.black.country === 'CA', true);
  assert.equal(sb.game.white.country === 'JP' || sb.game.black.country === 'JP', true);

  A.send(JSON.stringify({ t: 'chat', text: '  glhf\nneighbor  ' }));
  const [ca, cb] = await Promise.all([next(A, m => m.t === 'chat'), next(B, m => m.t === 'chat')]);
  assert.equal(ca.from, 'ann');
  assert.equal(ca.country, 'CA');
  assert.equal(ca.text, 'glhf neighbor');
  assert.equal(cb.text, 'glhf neighbor');

  clk += 500;
  A.send(JSON.stringify({ t: 'chat', text: 'too fast' }));
  const rej = await next(A, m => m.t === 'rej');
  assert.match(rej.error, /slow/i);

  clk += 1500;
  A.send(JSON.stringify({ t: 'chat', text: 'x'.repeat(300) }));
  const longMsg = await next(B, m => m.t === 'chat');
  assert.equal(longMsg.text.length, 240);

  A.close(); B.close(); live.close(); server.close();
});
