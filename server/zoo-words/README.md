# Lists for the zoo's word games
Read by `server/zoo-words.js` and never sent to the page.

- `words.txt`: English words of 3 to 11 letters in three lines (everyday, well-known, wide). Made from SCOWL by Kevin Atkinson
  (sizes up to 35, 50 and 70, through the npm package wordlist-english 1.2.1), with rude and cruel words taken out, sad ones kept out of the first line (they count when typed, but no puzzle asks for them) and a few
  newer everyday words added. Its licence allows this and asks that the notice stays with it: `SCOWL-COPYRIGHT.txt`.
- Everything else was written for this game: `bloom.txt` (hidden words: easy, normal, hard), `groups.txt` (kinds of basket),
  `stones.txt` (words and pairs for the stepping stones), `ribbons.txt` (themes) and `crossing.txt` (words and clues).

To add to a list, add lines in the same shape and run `node --test test/zoo-words.test.js`: it checks every line. A puzzle that is
already open is kept whole in the player's save, so changing a list never changes it.
