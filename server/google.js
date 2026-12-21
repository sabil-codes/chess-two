// Sign in with Google: the OpenID Connect "authorization code" flow, checked by this server with Node's own crypto.
// https://developers.google.com/identity/openid-connect/openid-connect
// The person signs in on Google's page; Google sends the browser back with a one-time code; this server swaps the code
// for an ID token, straight from Google over HTTPS, and checks every part of it before believing it.
'use strict';
const crypto = require('node:crypto');

const DISCOVERY = 'https://accounts.google.com/.well-known/openid-configuration';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const SKEW = 60; // seconds two clocks may differ
const TIMEOUT = 10000;

const b64json = s => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));
const maxAge = res => { const m = /max-age=(\d+)/.exec(res.headers.get('cache-control') || ''); return Math.min(86400, Math.max(300, m ? Number(m[1]) : 3600)) * 1000; };

// opts: {clientId, clientSecret}; tests also give {discovery, issuers} of a made-up provider on this machine, and now()
function createGoogle(opts){
  const { clientId, clientSecret } = opts;
  const discovery = opts.discovery || DISCOVERY, issuers = opts.issuers || ISSUERS, now = opts.now || Date.now;
  const local = u => ['127.0.0.1', 'localhost'].includes(u.hostname) && !!opts.discovery;
  const safeUrl = s => { const u = new URL(s); if (u.protocol !== 'https:' && !local(u)) throw new Error('not https: ' + u.origin); return u.href; };

  async function getJson(url, init){
    const res = await fetch(url, Object.assign({ redirect: 'error', signal: AbortSignal.timeout(TIMEOUT) }, init));
    if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
    return { res, json: await res.json() };
  }

  let conf = null, confUntil = 0;
  async function config(){
    if (conf && now() < confUntil) return conf;
    const { res, json } = await getJson(discovery);
    if (!issuers.includes(json.issuer)) throw new Error('unexpected issuer');
    conf = { auth: safeUrl(json.authorization_endpoint), token: safeUrl(json.token_endpoint), jwks: safeUrl(json.jwks_uri) };
    confUntil = now() + maxAge(res);
    return conf;
  }

  // Google changes its signing keys often: keep them as long as Google says, and look again (at most once a minute)
  // when a token names a key we don't have
  let keys = new Map(), keysUntil = 0, keysAt = -Infinity;
  async function signingKey(kid){
    const stale = now() >= keysUntil, unknown = !keys.has(kid) && now() - keysAt > 60000;
    if (stale || unknown){
      const { res, json } = await getJson((await config()).jwks);
      keysAt = now();
      keys = new Map((json.keys || []).filter(k => k.kty === 'RSA' && k.kid && (!k.use || k.use === 'sig')).map(k => [k.kid, crypto.createPublicKey({ key: k, format: 'jwk' })]));
      keysUntil = now() + maxAge(res);
    }
    return keys.get(kid) || null;
  }

  // throws unless the token was signed by Google, for this site, just now, for this very sign-in (nonce)
  async function verifyIdToken(token, nonce){
    const parts = String(token || '').split('.');
    if (parts.length !== 3) throw new Error('not a token');
    const head = b64json(parts[0]), c = b64json(parts[1]), t = now() / 1000;
    if (head.alg !== 'RS256') throw new Error('unexpected algorithm');
    const key = await signingKey(head.kid);
    if (!key) throw new Error('unknown signing key');
    if (!crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, Buffer.from(parts[2], 'base64url'))) throw new Error('bad signature');
    if (!issuers.includes(c.iss)) throw new Error('wrong issuer');
    if (c.aud !== clientId || (c.azp !== undefined && c.azp !== clientId)) throw new Error('token is for another site');
    if (typeof c.exp !== 'number' || c.exp + SKEW < t) throw new Error('token has expired');
    if (typeof c.iat !== 'number' || c.iat - SKEW > t) throw new Error('token is from the future');
    if (typeof c.nonce !== 'string' || !nonce || c.nonce !== nonce) throw new Error('token is for another sign-in');
    if (typeof c.sub !== 'string' || !/^[\x21-\x7e]{1,255}$/.test(c.sub)) throw new Error('no account id');
    return { subject: c.sub };
  }

  return {
    async authUrl({ state, nonce, verifier, redirectUri }){
      const u = new URL((await config()).auth);
      const q = { client_id: clientId, response_type: 'code', scope: 'openid email', redirect_uri: redirectUri, state, nonce,
        code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', prompt: 'select_account' };
      for (const k of Object.keys(q)) u.searchParams.set(k, q[k]);
      return u.href;
    },
    // the one-time code -> {subject}: Google's permanent id for this person (never the email, which can change hands)
    async finish({ code, nonce, verifier, redirectUri }){
      const { json } = await getJson((await config()).token, {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, code_verifier: verifier }),
      });
      return verifyIdToken(json.id_token, nonce);
    },
  };
}

module.exports = { createGoogle };
