# Hosting Chess Two

Two ways to put the site on the internet. Start with **Part 1** (your Mac, free, about an hour). Move to **Part 2** (a small Google Cloud server) when people play regularly and you don't want the site to depend on the Mac.

The site is one Node program (`node server/index.js`) with its database in one file (`data/chess-two.db`). Ranked games use WebSockets on the same port. Settings are in `.env.example`.

Steps marked **(you)** need your accounts or a payment. Steps marked **(Claude)** are commands Claude can run for you on the Mac.

---

## Before either part

1. **(Claude)** Merge the latest work into `main` and push it to GitHub. The server will be installed from `main`.
2. **(Claude)** Run `npm test`. Everything must pass before you go public.
3. **(you)** Decide the address, for example `play.yourdomain.com`. A domain costs about $10 a year (Cloudflare Registrar sells them at cost). You can skip this for a first test with friends: Part 1, step 3 gives you a free temporary address.

---

## Part 1: from the Mac Studio, through a Cloudflare Tunnel

A tunnel connects the Mac out to Cloudflare, and Cloudflare serves your address over HTTPS. Nothing on your router or firewall changes, and your home IP address stays private.

1. **(Claude, with your OK)** Make the site a background service that starts when you log in and restarts if it stops: `sh tools/mac-service.sh install` (and `sh tools/mac-service.sh install https` once step 5 is done). The database stays at `~/code/chess-two/data/chess-two.db`. `sh tools/mac-service.sh uninstall` undoes it.
2. **(you)** Install the tunnel program: open Terminal and type
   ```bash
   brew install cloudflared
   ```
3. **Quick test, no account needed (you):**
   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```
   It prints an address ending in `trycloudflare.com`. Send it to a friend; it works while that Terminal window stays open. Press Control-C to stop it. The address changes every time.
4. **Your own address (you):** add your domain to a free Cloudflare account (dash.cloudflare.com, "Add a domain"), then run, replacing the address with yours:
   ```bash
   cloudflared tunnel login
   ```
   ```bash
   cloudflared tunnel create chess-two
   ```
   ```bash
   cloudflared tunnel route dns chess-two play.yourdomain.com
   ```
5. **(Claude)** Write `~/.cloudflared/config.yml` so the tunnel serves `http://localhost:3000` at your address, install the tunnel as a service (`cloudflared service install`) so it starts with the Mac, and reinstall the site service with `sh tools/mac-service.sh install https` (log-in cookies then only travel over HTTPS).
6. **(you)** In System Settings, Energy: turn on "Prevent automatic sleeping when the display is off" and "Start up automatically after a power failure".
7. **Backups:** the site copies its database to `data/backups` every night (`nightly-DATE.db`, the last 14, checked after copying), and every deploy makes a copy too. Those are on the same disk as the site. **(you)** Keep one somewhere else as well: turn on Time Machine with an encrypted disk, or copy the newest file to an encrypted folder now and then. A copy holds everybody's account, so never share one or put it in a public folder. To go back to a copy, stop the site, put the copy in place of `data/chess-two.db`, delete `chess-two.db-wal` and `chess-two.db-shm` beside it, and start the site.
8. **(you)** Free uptime alert: at uptimerobot.com add an HTTPS monitor for `https://play.yourdomain.com/api/health`, so you get an email if the site goes down.
9. Your existing `yasseen` account on the Mac is already the admin (it can save the official rules for each mode). Nobody else can become admin by signing up. To make another account admin, or to help a player who forgot their password, see "Running the site" below.

Good to know: the site is down whenever the Mac is off, asleep, restarting for an update, or offline. It needs well under 200 MB of memory, so the local models are not affected.

---

## Part 2: a small Google Cloud server

Your Google AI Pro plan includes $10 a month of Google Cloud credit (activated once, in Google AI Studio). Google Cloud's always-free tier also includes one small e2-micro server in some US regions. Together these cover this site.

1. **(you)** In Google AI Studio, activate the developer benefits and link them to a Google Cloud billing account. In Billing, set a budget alert at $5.
2. **(you)** In the Google Cloud console, Compute Engine, create a VM:
   - Name `chess-two`, region `us-east1`, machine type `e2-micro`
   - Boot disk: Debian 12, standard persistent disk, 30 GB
   - Firewall: allow HTTP and HTTPS traffic
   - Networking: reserve a static external IP address
3. **(you)** At your domain's DNS, add an `A` record for `play` pointing at that IP address. If the address was on a Cloudflare Tunnel, delete that route first.
4. **(Claude, over SSH)** Install the software:
   ```bash
   sudo apt-get update && sudo apt-get install -y git sqlite3 caddy
   ```
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash - && sudo apt-get install -y nodejs
   ```
5. **(Claude)** Copy the site to `/opt/chess-two` (from GitHub `main`), run `npm ci --omit=dev`, and create a system service that runs `node server/index.js` as its own user, with `PORT=3000`, `DB_PATH=/var/lib/chess-two/chess-two.db` and `SECURE_COOKIES=1`, restarting on failure.
6. **(Claude)** Point Caddy at it. `/etc/caddy/Caddyfile`:
   ```
   play.yourdomain.com {
       reverse_proxy localhost:3000
   }
   ```
   Caddy gets and renews the HTTPS certificate itself and passes WebSockets through.
7. **(Claude)** Move the data: stop the site on the Mac, copy `data/chess-two.db` to the server, start the server's site. Accounts, ratings and saved games come along.
8. **(Claude)** Nightly backup to a Cloud Storage bucket (a few cents a month), plus a weekly snapshot of the disk.
9. **(Claude)** A one-line update script for the server: pull `main`, `npm ci --omit=dev`, `npm test`, restart.
10. **(you)** Point the UptimeRobot monitor at the new address if it changed.

If the e2-micro ever gets slow (many games at once), switching to `e2-small` is a five-minute change in the console (stop, edit machine type, start).

---

## Free beta link (no account, no domain)

To share the site from this Mac right away, with a free link like `https://some-words.trycloudflare.com`:

```bash
cd ~/code/chess-two && sh tools/beta-link.sh start
```
```bash
cd ~/code/chess-two && sh tools/beta-link.sh stop
```

`sh tools/beta-link.sh status` shows whether it's on and the link.

**With your own domain (a link that stays the same):** buy the domain at Cloudflare (Registrar), then on the Mac run `cloudflared tunnel login` (it opens Cloudflare in your browser: pick the domain) and `sh tools/beta-link.sh setup yourdomain.com`. After that the same start and stop commands use https://yourdomain.com. The link works only while it's on and the Mac is awake, and it changes each time you start it. For a link that stays the same, buy a domain and follow Part 1. Log-in cookies are HTTPS-only for anyone coming through the link.

## Signing in with Google

Players can sign up and log in with their Google account, so the site doesn't hold passwords for them. It is free. The site talks to Google directly; no other company is involved. Until the keys below are set, the site works as before, with passwords.

Google needs an address that stays the same, so this doesn't work on the free link that changes each time.

1. **(you)** Go to https://console.cloud.google.com/auth/overview , make a project (any name), and fill in the app's name, your email and "External". Google asks you to accept its terms.
2. **(you)** Under Branding, add your site's home page and `https://yourdomain.com/privacy`. Under Audience, press Publish app.
3. **(you)** Under Clients, press Create client, choose Web application, and under Authorized redirect URIs add these two, with your own address in the first. If `www.` also opens your site, add that one too.
   ```
   https://yourdomain.com/api/auth/google/callback
   http://localhost:3000/api/auth/google/callback
   ```
4. **(you)** Google shows the client secret once. On the Mac, make the settings file and open it:
   ```bash
   mkdir -p ~/.config/chess-two && touch ~/.config/chess-two/env && chmod 600 ~/.config/chess-two/env && open -e ~/.config/chess-two/env
   ```
   Put these lines in it, with your own address and keys, and save. Never put the keys in this folder, in a chat or on GitHub.
   ```
   SITE_URL=https://yourdomain.com,http://localhost:3000
   GOOGLE_CLIENT_ID=paste-the-client-id
   GOOGLE_CLIENT_SECRET=paste-the-client-secret
   ```
5. **(you)** Restart the site: `sh tools/mac-service.sh restart`. If you start it by hand, use `sh tools/site-run.sh`. On the Google server, put the same lines in the service's settings.
6. **(you)** Google asks that the button carry its G picture. Download it from https://developers.google.com/identity/branding-guidelines and save the small G as `site/icons/google-g.svg`. The button works without it.
7. **(you)** Log in with your own account, open your name (top right), and connect Google. You can then remove your password.

Google may take from 5 minutes to a few hours to accept a new address. If it says `redirect_uri_mismatch`, the address in step 3 isn't exactly the one people use. Google deletes a client nobody has used for six months, after an email to you.

What changes once it is on: new accounts are made with Google only (`PASSWORD_SIGNUP=on` keeps passwords too). Everyone who has a password can still log in with it. They connect Google on their account page, or press "Continue with Google" and give the old password once. Guests keep everything when they save their account. If Google ever stops working for the site, `node tools/admin.js reset-password SOMEONE` still gives a player a way in.

## Signing in with a phone number (off)

This is built and switched off, because every text costs money. It uses Twilio Verify: $0.05 for each code that works plus about $0.008 for each US text (December 2026). The risk is "SMS pumping", where fraudsters make a site send texts to numbers they earn from. The site allows only US and Canadian numbers, 5 texts a day to one number, 5 an hour from one network address and 50 a day in all (`PHONE_DAILY_LIMIT`). In Twilio, also turn on Fraud Guard, allow only the countries you want under Verify Geo Permissions, and set a spending alert. Someone who takes over a phone number can sign in with it, and phone companies give old numbers to new people, so Google is the safer choice.

1. **(you)** Make a Twilio account, add a payment method, create a Verify service with only SMS on, and create an API key.
2. **(you)** Run `openssl rand -hex 32` and keep the result somewhere safe. If it is lost or changed, phone sign-ins no longer find their accounts.
3. **(you)** Add to the same settings file, then restart the site:
   ```
   PHONE_SIGNIN=on
   PHONE_KEY=paste-the-long-random-text
   TWILIO_API_KEY=paste-the-key-SID
   TWILIO_API_SECRET=paste-the-key-secret
   TWILIO_VERIFY_SERVICE=paste-the-service-SID
   ```

## Playing offline, and its off switch

The board, regular chess and the puzzles are saved on a player's device, so they open with no connection or while this machine is off. Online, every page still comes from the site first. If offline play ever misbehaves, switch it off for everybody, with no restart; each browser removes its saved copy on its next visit:

```bash
node tools/offline.js off
```

`node tools/offline.js on` turns it back on, and `status` says which it is.

## Running the site

On the machine that hosts it, in the `chess-two` folder (on the Google server add `DB_PATH=/var/lib/chess-two/chess-two.db ` in front):

```bash
node tools/admin.js list
```
```bash
node tools/admin.js reset-password SOMEONE
```
```bash
node tools/admin.js make-admin SOMEONE
```
```bash
node tools/admin.js delete-account SOMEONE
```

Also `node tools/admin.js mark-bot SOMEONE` (games against that account are never rated) and `node tools/admin.js recompute-ratings` (rebuild every rating from saved games, leaving bot games out).

`reset-password` prints a new password to give to the player privately; they can change it under their name, top right. `delete-account` removes the account and puts an anonymous name on its past games.

Already in place for a public site: at most 5 new accounts per network address per hour, 10 wrong passwords in 15 minutes stop that network address from trying that username for a while (100 stop everyone), 100 wrong passwords an hour from one address stop it for every name, the most guessed passwords are refused for new accounts, secure log-in cookies over HTTPS, sign-in requests only from the site's own pages, pages that run only the site's own scripts, limits on how much one address can ask for, a button on the account page that logs out other devices, and a privacy page (`/privacy`).

One computer can't stop a flood that comes from thousands of addresses at once; Cloudflare can. **(you)** In the Cloudflare dashboard, for your domain: turn on Bot Fight Mode (Security), check that SSL/TLS, Edge Certificates has "Always Use HTTPS" on, and know where "Under Attack Mode" is (Overview). It shows visitors a short check while it's on, so use it only when the site is being flooded. If Bot Fight Mode ever keeps real players or the uptime alert out, turn it off again.

The practice bots (`practice-bot`, `practice-bot-rt`) are for testing. On a public site, either stop them (they only run when started with `npm run bot`) or keep them as an always-available opponent: they play random moves, so they also give away rating points.

Not done yet: password reset by email (today the owner resets it with the command above). Players who use Google don't need it.
