// Chat for simulated players: short in-character replies and the odd remark, from the small local model
// (local-critic / Qwen3-0.6B) with canned lines as a fallback.
//
// One rule holds whatever the persona says: a simulated player never claims to be a person. When someone sincerely
// asks whether they are playing a bot, an AI or a real person, the answer is a fixed honest line, not the model's,
// and any model line that claims to be human is dropped.
'use strict';

const DEFAULT_URL = 'http://127.0.0.1:4000/v1/chat/completions';
const DEFAULT_MODEL = 'local-critic';
const AI_TELLS = /\b(as an ai|language model|artificial intelligence|openai|qwen|assistant|cannot assist|i am a bot|i'm a bot)\b/i;
// a model line that claims to be a person is never sent
const HUMAN_CLAIM = /\b(i'?m|i am|im|am)\s+(a\s+)?(real\s+)?(human|person|real)\b|\bnot\s+a\s+(bot|robot|ai|computer)\b|\b(real|actual)\s+(person|human|player)\s+here\b|\bflesh and blood\b/i;
// "are you a bot?", "r u human", "is this an ai", "am i playing a computer", "are you real" ...
const ASKS_IF_BOT = /\b(are|r)\s+(you|u|ya)\s+(a\s+|an\s+)?(real|human|person|bot|robot|ai|a\.i\.?|computer|npc|program|machine)\b|\b(is\s+(this|that|it)|am\s+i\s+(playing|against|vs))\s+(a\s+|an\s+|with\s+|against\s+)?(a\s+|an\s+)?(real|human|person|bot|robot|ai|computer|npc|program|machine)\b|\byou\s+(a\s+)?(bot|robot|ai|human)\s*\?/i;
const asksIfBot = text => ASKS_IF_BOT.test(String(text || ''));
const HONEST = [
  "i'm one of the simulated players here, not a person. still happy to play it out",
  "nope, not a person: i'm a simulated player on this site. gl anyway",
  "you caught it, i'm a simulated player, not a human. gg so far",
];

const FALLBACKS = {
  reply: [
    'good spot',
    'nice angle',
    'i almost missed that',
    'good luck!',
    'hmm interesting line',
    'fair enough',
    'that reach is bigger than it looks',
    'nice try, watch the pin',
    'clean shot',
    'good game either way',
  ],
  opening: ['good luck', 'hey, good luck', 'have fun!', 'good luck, have fun', 'hello, good luck'],
  queen_loss: ['there goes my queen', 'i didn\'t see that angle', 'well, that was my queen', 'ouch, good shot'],
  multi_capture: ['two at once, nice', 'ouch, nice shot', 'i missed that line'],
  idle: ['thinking about this angle', 'tricky position', 'so many angles here'],
};

function stripThinking(raw){
  let s = String(raw || '');
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, ' ');
  s = s.replace(/<think>[\s\S]*$/gi, ' ');
  return s;
}

function cleanChatText(raw){
  let s = stripThinking(raw)
    .trim()
    .replace(/^(?:bot|player|assistant|chat|reply)\s*:\s*/i, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))){
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/[!]{2,}/g, '!').replace(/\s+/g, ' ').trim();
  if (!s || AI_TELLS.test(s) || HUMAN_CLAIM.test(s)) return '';
  if (s.length > 120){
    const cut = s.slice(0, 120);
    const sp = cut.lastIndexOf(' ');
    s = (sp > 40 ? cut.slice(0, sp) : cut).trim();
  }
  return s;
}

function pickFallback(kind, rng){
  const pool = FALLBACKS[kind] || FALLBACKS.reply;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

// Why the model wasn't used, logged at most once every 10 minutes per reason (canned lines are used instead).
const whySeen = new Map();
function why(reason){
  const now = Date.now(), key = reason.slice(0, 40);
  if (!(now - (whySeen.get(key) || 0) < 600000)){ whySeen.set(key, now); console.warn('chat model not used, canned line instead: ' + reason); }
  return null;
}

// the model runs on the owner's own machine, so a busy site must not queue up work for it
const MAX_ASKING = 3;
let asking = 0;
async function querySmallChatModel({ systemPrompt, userPrompt, fetchFn = globalThis.fetch, timeoutMs = 6000 }){
  if (typeof fetchFn !== 'function') return null;
  if (asking >= MAX_ASKING) return why('it is busy with other games');
  const url = process.env.CHESS_TWO_CHAT_URL || DEFAULT_URL;
  const model = process.env.CHESS_TWO_CHAT_MODEL || DEFAULT_MODEL;
  const apiKey = process.env.CHESS_TWO_CHAT_KEY || process.env.LITELLM_MASTER_KEY || '';
  const headers = { 'content-type': 'application/json' };
  if (apiKey) headers.authorization = `Bearer ${apiKey}`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  timer.unref?.();
  asking++;
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      headers,
      signal: ctrl.signal,
      body: JSON.stringify({
        model,
        max_tokens: 45,
        temperature: 0.85,
        chat_template_kwargs: { enable_thinking: false },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res || !res.ok) return why(`the gateway answered HTTP ${res ? res.status : '?'}${res && res.status === 401 ? ' (no or wrong key: start the server with the env file)' : ''}`);
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text ?? '';
    return cleanChatText(content) || why(`the model's reply was empty or dropped by the filter: ${JSON.stringify(String(content).slice(0, 80))}`);
  } catch (e){
    return why(e && e.name === 'AbortError' ? `no answer within ${timeoutMs} ms` : `could not reach ${url} (${e && e.message})`);
  } finally {
    asking--;
    clearTimeout(timer);
  }
}

function buildPersonaSystem(bot){
  const name = bot?.username || 'player';
  const tier = bot?.tier || bot?.skill || 'club';
  const persona = bot?.persona || 'relaxed Squareless Chess player';
  return `You write in-game chat for ${name}, a ${tier}-level player in an online continuous chess match (${persona}). Reply in 1 very short natural lowercase chat message (under 14 words), relaxed, friendly and plain, no slang, no memes, no emojis. Talk about the game. Never claim to be a human or a real person.`;
}

async function maybeBotReply({ bot, opponentText, gameSummary = '', chatHistory = [], rng = Math.random, fetchFn = globalThis.fetch } = {}){
  const cleanOpp = String(opponentText || '').trim();
  if (!cleanOpp) return null;
  // a sincere "are you a bot?" always gets the honest line, never the model's
  if (asksIfBot(cleanOpp)) return { text: HONEST[Math.floor(rng() * HONEST.length) % HONEST.length], delayMs: Math.round(1200 + rng() * 1600), source: 'honest' };
  if (rng() > 0.9) return null;

  const recent = chatHistory.slice(-4).map(m => `${m.from}: ${m.text}`).join('\n');
  const userPrompt = `Match state: ${gameSummary || 'midgame continuous angles'}\n${recent ? `Recent chat:\n${recent}\n` : ''}Opponent just said: "${cleanOpp}"\nYour short casual reply:`;

  const llmText = await querySmallChatModel({
    systemPrompt: buildPersonaSystem(bot),
    userPrompt,
    fetchFn,
  });
  const text = llmText || pickFallback('reply', rng);
  return {
    text,
    delayMs: Math.round(900 + rng() * 1900),
    source: llmText ? 'llm' : 'fallback',
  };
}

const SPORADIC_RATE = {
  opening: 0.09,
  queen_loss: 0.12,
  multi_capture: 0.11,
  idle: 0.08,
};

async function maybeSporadicRemark({ bot, event = 'idle', gameSummary = '', chatHistory = [], rng = Math.random, fetchFn = globalThis.fetch } = {}){
  const botName = bot?.username || '';
  const botMsgs = chatHistory.filter(m => m.from === botName).length;
  if (botMsgs >= 3) return null;
  if (chatHistory.length && chatHistory[chatHistory.length - 1].from === botName && event !== 'queen_loss') return null;

  const rate = SPORADIC_RATE[event] ?? 0.09;
  if (rng() >= rate) return null;

  const userPrompt = `Moment: ${event}. Match state: ${gameSummary || 'continuous board'}.\nWrite one tiny natural human reaction or nothing dramatic:`;
  const llmText = await querySmallChatModel({
    systemPrompt: buildPersonaSystem(bot),
    userPrompt,
    fetchFn,
  });
  const text = llmText || pickFallback(SPORADIC_RATE[event] ? event : 'idle', rng);
  return {
    text,
    delayMs: Math.round(1100 + rng() * 2200),
    source: llmText ? 'llm' : 'fallback',
  };
}

module.exports = {
  stripThinking,
  cleanChatText,
  asksIfBot,
  maybeBotReply,
  maybeSporadicRemark,
  querySmallChatModel,
  DEFAULT_URL,
  DEFAULT_MODEL,
  SPORADIC_RATE,
};
