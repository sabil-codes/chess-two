// Limits that keep one visitor from using up the whole site: how often an address or player may call the API, which
// pages may call it, and how fast one player may send messages over the live game socket.
'use strict';

// The address a limit counts by. One home or phone gets a whole IPv6 /64 (billions of addresses), so those count as one.
function ipKey(ip){
  const s = String(ip || '').toLowerCase().split('%')[0];
  const v4 = s.match(/^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) return v4[1];
  if (!s.includes(':')) return s;
  const [head, tail] = s.split('::'), h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
  const full = tail === undefined ? h : h.concat(Array(Math.max(0, 8 - h.length - t.length)).fill('0'), t);
  return full.slice(0, 4).map(x => (parseInt(x, 16) || 0).toString(16)).join(':') + '::/64';
}

// At most `max` hits per key in each window. Old keys are dropped, so the map can't grow without end.
function createLimiter({ max, windowMs = 60000, now = Date.now, maxKeys = 20000 }){
  const seen = new Map(); // key -> {n, until}
  function entry(key){
    const t = now();
    let e = seen.get(key);
    if (e && e.until > t) return e;
    if (seen.size >= maxKeys){
      for (const [k, v] of seen) if (v.until <= t) seen.delete(k);
      for (const k of seen.keys()){ if (seen.size < maxKeys) break; seen.delete(k); }
    }
    seen.delete(key);
    seen.set(key, e = { n: 0, until: t + windowMs });
    return e;
  }
  return {
    hit(key){ return ++entry(key).n <= max; },     // counts this one; false when over the limit
    full(key){ return entry(key).n >= max; },      // looks without counting
    get size(){ return seen.size; },
  };
}

// A page on another site can't act as a signed-in player: browsers name the calling page in Origin, and it has to be
// this site. Programs that aren't browsers (tests, tools/bot.js) send no Origin. ALLOWED_ORIGINS lists extra ones.
const EXTRA = String(process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
function sameOrigin(req){
  const origin = req.headers.origin;
  if (!origin || EXTRA.includes(origin)) return true;
  try { return new URL(origin).host === String(req.headers.host || '').toLowerCase(); } catch (e) { return false; }
}
// The API's limits. A signed-in player is counted as themselves and everyone else by address, so a school or dorm behind
// one address isn't counted as one person once they have signed in. An open page asks for about 20 things a minute.
//   perPlayer, perAddress   API calls a minute
//   signIns                 tries at a password or a new account a minute, per address (each one costs real work)
//   accounts                new accounts and guests an hour, per address (server/auth.js has its own, lower for IPv4)
function apiLimits(opts = {}){
  const o = Object.assign({ perPlayer: 300, perAddress: 900, signIns: 30, accounts: 20 }, opts), hour = 3600000;
  const player = createLimiter({ max: o.perPlayer }), address = createLimiter({ max: o.perAddress });
  const signIns = createLimiter({ max: o.signIns }), accounts = createLimiter({ max: o.accounts, windowMs: hour });
  const slow = (res, secs, error) => res.status(429).set('Retry-After', String(secs)).json({ error });
  return (req, res, next) => {
    if (req.path === '/health') return next(); // the uptime check
    const ip = ipKey(req.ip);
    if (!(req.user ? player.hit(req.user.id) : address.hit(ip))) return slow(res, 60, 'Slow down a little and try again in a minute.');
    if (req.method === 'POST' && /^\/(login|signup|claim|password|account\/confirm|auth\/finish\/existing)\/?$/i.test(req.path) && !signIns.hit(ip))
      return slow(res, 60, 'Too many tries. Wait a minute and try again.');
    if (req.method === 'POST' && /^\/(signup|guest)\/?$/i.test(req.path) && !(req.user && /guest/i.test(req.path))){
      if (accounts.full(ip)) return slow(res, 3600, 'Too many new players from here. Try again in an hour.');
      res.on('finish', () => { if (res.statusCode === 201) accounts.hit(ip); });
    }
    next();
  };
}
// Pages and files cost work too. One address may be a whole school, so these stop a program and not a busy classroom.
//   pages   pages (and addresses that lead nowhere) a minute, per address      files   scripts, pictures and the rest
function pageLimits(opts = {}){
  const o = Object.assign({ pages: 1200, files: 12000 }, opts), pages = createLimiter({ max: o.pages }), files = createLimiter({ max: o.files });
  return (req, res, next) => {
    if (/^\/api(?:\/|$)/i.test(req.path)) return next(); // apiLimits counts those
    if ((/\.(?!html$)\w+$/i.test(req.path) ? files : pages).hit(ipKey(req.ip))) return next();
    res.status(429).set({ 'Retry-After': '60', 'Cache-Control': 'no-store' }).type('text').send('Too many requests from here. Wait a minute and try again.');
  };
}
module.exports = { ipKey, createLimiter, sameOrigin, apiLimits, pageLimits };
