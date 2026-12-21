# Squareless Chess

Chess with no squares and no turns-by-tiles: pieces are round pucks on a continuous board, and you flick them in any direction their chess move allows. The game is a single HTML page with a shared rules engine; the website adds accounts, ranked play with Elo, and game review.

## What's here

| Folder | What it is |
|---|---|
| `chess-two/` | **Squareless Chess**, the main game. Turn mode with a chess clock or real-time mode with energy, a computer opponent (3 levels), online play with a friend, plus en passant and check as quick-time events, castling, fast flicks, the pawn strike nerf, symbol pieces and the blue board. A House rules tab exposes every tunable rule. |
| `jellybrawl/` | **Jellybrawl**, a real-time card-battler take on Squareless Chess. Jelly pieces cost jam, you play them from a cycling hand of 4 cards, and bees occasionally sting the board. Timed matches of 2, 3 or 5 minutes. |
| `engine/` | The rules engine: the one copy of the rules, shared by the game page and the server. |
| `server/`, `site/` | The website: accounts, official rule sets, ranked matchmaking with server-run games, Elo, game records, and its pages. |
| `reference/kinetic-chess-export/` | The original Kinetic Chess export the project started from: the v1 game, the Lab, the optimizer, and `HANDOFF.md` with the full design notes. |

## Playing

Open `chess-two/index.html` or `jellybrawl/index.html` in any modern browser.

`chess-two/index.html` also works as a standalone website (for example on Netlify Drop or GitHub Pages). Off claude.ai, online play falls back to WebRTC through PeerJS and its free public broker, so both players just need the link and a 5-character room code.

## Run the website

Needs Node 22 or newer. No database server: it uses SQLite built into Node.

```bash
npm install
npm start            # http://localhost:3000
npm test             # server tests, engine tests, and the games in headless Chrome
```

Settings (environment variables, see `.env.example`):

| Variable | Default | What it does |
|---|---|---|
| `PORT` | 3000 | Port to listen on |
| `DB_PATH` | `data/chess-two.db` | Where the SQLite database lives. Back this file up. |
| `ADMIN_USERNAME` | none | The account with this username becomes the admin when it signs up. On a public site leave it unset and run `node tools/admin.js make-admin <name>` (the admin can save the official rule sets). |
| `SECURE_COOKIES` | off | Set to `1` when serving over HTTPS. |
| `SITE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | none | Sign in with Google. Setup: HOSTING.md. |
| `PHONE_SIGNIN` and others | off | Sign in with a texted code. Costs money for each text. Setup: HOSTING.md. |

With Docker: `docker build -t chess-two . && docker run -p 3000:3000 -v chess-two-data:/app/data chess-two`.

Hosting: see HOSTING.md for step-by-step instructions (Cloudflare Tunnel from a Mac, or a small Google Cloud server).
