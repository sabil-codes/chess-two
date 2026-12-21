// The sign-in buttons (Google, a phone number) on the log in, sign up, finish and account pages.
// <div data-signin="login|signup|save" hidden></div> fills itself with whatever this site offers (/api/auth/options).
// Forms with a password for a new account are marked data-with-password and show only where the site still takes them.
(() => {
  'use strict';
  const S = C2.signIn = {};
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  const PROBLEMS = {
    expired: 'That sign-in took too long or was opened in another browser. Try again.',
    cancelled: 'Google sign-in was cancelled.',
    google: 'Google sign-in didn’t work this time. Try again.',
    taken: 'That Google account or phone number already belongs to another account here.',
    different: 'That isn’t the Google account or phone number connected to this account.',
    changed: 'You were logged out before that finished. Log in and try again.',
  };
  S.problem = () => PROBLEMS[new URLSearchParams(location.search).get('problem')] || '';
  S.options = C2.api('/api/auth/options').catch(() => ({ google: false, phone: false, password_signup: true }));

  // runs an async job with the button showing that it is busy, and any problem in the error line
  S.busy = async (btn, err, job) => {
    if (btn.disabled) return;
    const label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>' + label; err.hidden = true;
    try { await job(); }
    catch (x) { err.textContent = x.message; err.hidden = false; btn.disabled = false; btn.innerHTML = label; }
  };

  const nextPage = () => C2.safeNext(new URLSearchParams(location.search).get('next'));

  S.googleButton = (o, text, mode, err) => {
    const b = el('button', 'btn lg google'); b.type = 'button';
    if (o.google_logo){ const i = el('img'); i.src = '/icons/google-g.svg'; i.alt = ''; i.width = i.height = 20; b.append(i); }
    b.append(el('span', '', text));
    b.addEventListener('click', () => S.busy(b, err, async () => { location.href = (await C2.api('/api/auth/google/start', { mode, next: nextPage() })).url; }));
    return b;
  };

  // a phone number, then the code it was sent
  S.phoneBox = (o, text, mode, err) => {
    const box = el('div', 'stack'); box.style.setProperty('--gap', '12px');
    const open = el('button', 'btn lg', text); open.type = 'button'; box.append(open);
    open.addEventListener('click', () => {
      open.remove();
      const id = 'ph' + Math.random().toString(36).slice(2, 7);
      box.insertAdjacentHTML('beforeend', `<div class="field"><label for="${id}">Mobile number</label><input class="input" id="${id}" type="tel" autocomplete="tel" inputmode="tel" placeholder="${o.phone_prefixes.join() === '+1' ? '(555) 555-0100' : C2.esc(o.phone_prefixes[0]) + ' ...'}">
          <span class="hint">We’ll text you a code. Message and data rates may apply.</span></div>
        <button class="btn primary" type="button">Text me a code</button>`);
      const field = box.querySelector('input'), send = box.querySelector('button');
      const enter = (input, btn) => input.addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); btn.click(); } });
      enter(field, send); field.focus();
      send.addEventListener('click', () => S.busy(send, err, async () => {
        await C2.api('/api/auth/phone/start', { phone: field.value, mode, next: nextPage() });
        const number = field.value;
        box.innerHTML = `<div class="field"><label for="${id}">Code sent to ${C2.esc(number)}</label><input class="input num" id="${id}" autocomplete="one-time-code" inputmode="numeric" maxlength="10"></div>
          <button class="btn primary" type="button">Continue</button><button class="btn ghost sm" type="button" data-again>Use another number, or send a new code</button>`;
        const code = box.querySelector('input'), check = box.querySelector('button.primary');
        enter(code, check); code.focus();
        check.addEventListener('click', () => S.busy(check, err, async () => { location.href = (await C2.api('/api/auth/phone/check', { code: code.value })).go; }));
        box.querySelector('[data-again]').addEventListener('click', () => { err.hidden = true; box.replaceWith(S.phoneBox(o, text, mode, err)); });
      }));
    });
    return box;
  };

  // country lists: "no answer" first, so nobody gets a flag they didn't pick
  function countries(){
    for (const s of document.querySelectorAll('select[data-countries]')){
      s.append(new Option('', ''));
      for (const [code, name] of C2.COUNTRIES) s.append(new Option(name, code));
    }
  }

  // coming back with the Back button would show buttons still spinning
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

  document.addEventListener('DOMContentLoaded', async () => {
    countries();
    if (nextPage()) for (const a of document.querySelectorAll('.switch a')) a.href += '?next=' + encodeURIComponent(nextPage());
    const o = await S.options;
    for (const box of document.querySelectorAll('[data-signin]')){
      const kind = box.dataset.signin, form = box.closest('form, .card'), err = form.querySelector('.error') || el('p', 'error');
      const start = kind === 'signup' ? 'Sign up with ' : 'Continue with ';
      box.className = 'stack'; box.style.setProperty('--gap', '12px');
      if (o.google) box.append(S.googleButton(o, start + 'Google', 'login', err));
      if (o.phone) box.append(S.phoneBox(o, start + 'a phone number', 'login', err));
      const any = o.google || o.phone, withPassword = kind === 'login' || o.password_signup;
      if (any){
        const line = el('div', 'or'); line.append(el('span', '', kind === 'login' ? 'or use your password' : 'or'));
        if (withPassword) box.append(line);
        else box.append(el('p', 'hint', 'No password to make up or remember. You pick your username next.'));
        const main = form.querySelector('button.primary[type=submit]'); if (main && kind === 'login') main.classList.remove('primary');
      } else if (!withPassword) box.append(el('p', 'muted', 'New accounts sign in with Google, which isn’t available at this address. You can still play as a guest.'));
      box.hidden = !any && withPassword;
      for (const f of form.querySelectorAll('[data-with-password]')){
        f.hidden = !withPassword;
        for (const x of f.querySelectorAll('input, select, button')) x.disabled = !withPassword;
      }
      // the error line sits with the password fields; without them it follows the buttons
      if (!withPassword) box.append(err);
      const p = S.problem(); if (p){ err.textContent = p; err.hidden = false; }
    }
  });
})();
