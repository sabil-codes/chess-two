# Chess Two

Chess with no squares and no turns-by-tiles: pieces are round pucks on a continuous board, and you flick them in any direction their chess move allows. Everything is a single self-contained HTML file. Open it in a browser, no build step.

## What's here

| Folder | What it is |
|---|---|
| `chess-two/` | **Chess Two**, the main game. Turn mode with a chess clock or real-time mode with energy, a computer opponent (3 levels), online play with a friend, plus en passant and check as quick-time events, castling, fast flicks, the pawn strike nerf, symbol pieces and the blue board. A House rules tab exposes every tunable rule. |
| `jellybrawl/` | **Jellybrawl**, a real-time card-battler take on Chess Two. Jelly pieces cost jam, you play them from a cycling hand of 4 cards, and bees occasionally sting the board. Timed matches of 2, 3 or 5 minutes. |
| `reference/kinetic-chess-export/` | The original Kinetic Chess export the project started from: the v1 game, the Lab, the optimizer, and `HANDOFF.md` with the full design notes. |

## Playing

Open `chess-two/index.html` or `jellybrawl/index.html` in any modern browser.

`chess-two/index.html` also works as a standalone website (for example on Netlify Drop or GitHub Pages). Off claude.ai, online play falls back to WebRTC through PeerJS and its free public broker, so both players just need the link and a 5-character room code.
