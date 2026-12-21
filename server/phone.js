// Sign in with a phone number: a texting service sends the code and checks it. Off unless the owner turns it on, since
// every text costs money. Twilio Verify is the one service wired in; another one needs only send() and check().
// https://www.twilio.com/docs/verify/api
'use strict';
const crypto = require('node:crypto');

// +1 also covers these Caribbean and Pacific places (Puerto Rico is allowed), where texts cost more and text fraud is common
const NOT_US_CANADA = new Set('242 246 264 268 284 340 345 441 473 649 658 664 670 671 684 721 758 767 784 809 829 849 868 869 876'.split(' '));

// what someone typed -> +15551234567, or null. prefixes: the country codes the owner allows
function cleanPhone(text, prefixes){
  if (typeof text !== 'string' || text.length > 40 || !/^[\d\s().+-]+$/.test(text)) return null;
  let d = text.replace(/[^\d+]/g, '');
  if (!d.startsWith('+') && prefixes.includes('+1')) d = d.length === 10 ? '+1' + d : d.length === 11 && d[0] === '1' ? '+' + d : d;
  if (!/^\+[1-9]\d{7,14}$/.test(d) || !prefixes.some(p => d.startsWith(p))) return null;
  if (d.startsWith('+1') && (!/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(d) || NOT_US_CANADA.has(d.slice(2, 5)))) return null;
  return d;
}

// the same number always gives the same id, but nobody with only the database can work the number out
const phoneId = (key, phone) => crypto.createHmac('sha256', key).update('phone:' + phone).digest('hex');

// opts: {keySid, keySecret, serviceSid}; tests give {base} of a made-up service on this machine
function createTwilio(opts){
  const base = (opts.base || 'https://verify.twilio.com') + '/v2/Services/' + encodeURIComponent(opts.serviceSid);
  const auth = 'Basic ' + Buffer.from(opts.keySid + ':' + opts.keySecret).toString('base64');
  const call = (path, body) => fetch(base + path, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { authorization: auth, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) });
  return {
    async send(phone){
      const r = await call('/Verifications', { To: phone, Channel: 'sms' });
      if (!r.ok) throw new Error('the text service answered ' + r.status);
    },
    // true: right code. false: wrong. null: that code is used up or too old (Twilio then forgets it and answers 404)
    async check(phone, code){
      const r = await call('/VerificationCheck', { To: phone, Code: code });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('the text service answered ' + r.status);
      const j = await r.json();
      return j.status === 'approved' && j.to === phone;
    },
  };
}

module.exports = { cleanPhone, phoneId, createTwilio };
