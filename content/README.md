# content/: creative content for Squareless Chess

Story-mode opponents, their lines, jokes, ideas, piece kits, intros and the battle pass, written as data and small
drawing functions so each piece of work is one file that a check can test and a person can review in a minute.
Nothing here is wired into the site yet, and the server does not serve this folder.

Check one file, a folder or everything (Node 22, no npm install, no browser):

```bash
node tools/content-check.mjs content/story/opponents/morphy.json
node tools/content-check.mjs content/kits
node tools/content-check.mjs
```

See it all on one page: `node tools/content-gallery.mjs gallery.html`, then open gallery.html.

## Rules for everything here

- Comic and kind. Jokes are about a character's chess style, famous harmless quirks and their own vanity, never about
  politics, war, religion, ethnicity, illness, death, crimes, addiction or anyone's private life.
- Story-mode opponents are parodies of chess players from history who have died, or imagined characters, legends and
  machines (`based_on` then ends in "(imagined)", "(legend)" or "(machine, year)"). Each has a made-up parody name (the
  real surname must not appear in the name or any line), and a parody_note saying it is a parody and not the real person.
- No piercings or earrings. No links. No names, logos or designs from other games, films or brands.
- A line never claims to be a human being.

## Formats

| Folder | One file is | Format |
|---|---|---|
| `story/chapters.json` | the ladder: chapters and opponent slots (id, based_on, rating) | written by hand |
| `story/places.json` | where and when each opponent stands on the map: `city`, `country`, `lat`, `lon`, `year`, the room (`set` and `opts`, site/story/sets.js), the chessman on the stop (`piece`, `style`), `facts` ({text, url, tag: fact, legend or debated}) and `match` ({fen, params, timing, mode, turn, note}; only settings engine.js already has) | written by hand |
| `story/figures.json` | how each character is carved (site/story/figures.js) | written by hand |
| `story/SOURCES.md` | every claim the story makes, with its source | written by hand |
| `story/opponents/<id>.json` | one opponent, `<id>` a slot in chapters.json | see `nimzowitsch.json` |
| `story/scenes/<chapter id>.json` | a chapter's short scripted scenes | see below |
| `flavor/shop.json` | one line of flavour text per shop item | `{about, items: {"<id from site/perks.js>": "text"}}` |
| `bits/<where>.json` | short jokes for one place on the site | `{where, about, target, bits: [{id: "<where>-001", text}]}` |
| `ideas/<name>.json` | an idea list | `{about, target, ideas: [{id: "<name>-001", title, pitch, effort: S, M or L}]}` |
| `kits/<kit>.js` | a piece kit: 6 pieces, one per chess piece | see `kits/_example.js` |
| `intros/<id>.js` | one game-start intro | see `intros/_example.js` |
| `battlepass/<season>.json` | a season: tiers and features | see below |

Opponent fields: `id`, `chapter`, `based_on` and `rating` copied from chapters.json; `name` and `title` (40 characters
at most); `parody_note`; `quirks` (3 to 5, 120 characters each); `lore` (2 to 5, 160 characters each: the real,
well-known, harmless story each joke riffs on); `look` (`body` m, f or nb; `hair` (a style word), `hair_color` #rrggbb,
`outfit`, `prop`); `style` (`aggression`, `caution`, `trickery` from 0 to 1, `favourite_piece` p n b r q or k); `lines`
for each moment `start` (3+), `capture`, `captured`, `check`, `win`, `lose`, `idle`, `catchphrase` (2+ each, 90
characters each, no repeats); `unlock` (`type` skin, gear, intro, board, emote, kit or title; `id` starting with the
opponent's id and a dash; `name`; `pitch` of 140 characters at most).

Ids in bits and ideas count up with no gaps: loading-001, loading-002, ... Keep `target` as the seed file sets it.

Battle pass: `season` (`id`, `name`, `theme`, `tiers`), `tiers` (`n` from 1, `xp` rising each tier, `free` (or null)
and `premium` rewards), `features_target`, `features` (`title`, `how_it_works` up to 400 characters, `screen`: what the
player sees, up to 300). A reward is `{type, id, name, existing}`: `existing: true` means an item already in the shop
(an id from site/perks.js, such as gear-crown or intro-meteor); a new item has `existing: false`, an id starting with
the season id (s1-...) and a `pitch`. `coins` and `xp-boost` rewards have an `amount` instead of an id.

Story scenes: `{chapter, about, target, scenes: [{id: "<chapter id>-01", when, opponent, lines: [{who, text}]}]}`.
`when` is intro, before, after-win, after-loss or outro; `opponent` is the id of one of the chapter's opponents (null
for intro and outro); each scene has 2 to 8 lines of 120 characters at most, and `who` is narrator, player or an
opponent id of that chapter. Example:

```json
{ "id": "hypermodern-salon-02", "when": "before", "opponent": "nimzowitsch", "lines": [
  { "who": "narrator", "text": "A man in tweed is guarding an empty chair. Twice." },
  { "who": "nimzowitsch", "text": "Sit down. Slowly. That chair is overprotected." },
  { "who": "player", "text": "Is that a book about you?" },
  { "who": "nimzowitsch", "text": "It is a book about everything. Chapter one: me." } ] }
```

## Batch 4 formats (Dec 21)

| Folder | One file is | Format |
|---|---|---|
| `challenges/<season>-weeks-<a>-<b>.json` | weekly challenges for some weeks of a season | see below |
| `sets/<set id>.json` | a themed set: matching items sold alone or together | see below |
| `designs/opponents/<id>.json` | a friendlier, distinct look for one story opponent, in words | see below |
| `specs/<name>.json` | a feature written down well enough to build and test | see below |

Every Battle Pass `coins` reward is named exactly `Coins`: the game has one currency name.

Weekly challenges: keep `season`, `about`, `first_week` and `last_week` from the seed; `weeks` has one entry per week
(`week` counting up from `first_week`), each with `free` and `premium`, exactly 3 challenges each. A challenge is
`{id: "<season>-w<week>-f1" (p1.. for premium), title (50), goal (140), track, count (1 to 20), xp (25 to 200, a
multiple of 5), piece?}`. `track` is what the server counts: online-win, online-game, story-win, puzzle-solve, capture,
checkmate, promote, castle, check. `piece` (p n b r q k) only with capture or checkmate ("checkmate with a knight").

Sets: `{id (the file name), name (40), theme (140), pitch (240), discount_percent (10 to 40), items: 3 to 6 of {slot,
existing, id, name (40), pitch?}}`. `slot` is head, face, back, hand, pet, board, emote, intro, kit or skin (at most one
item per gear slot). `existing: true` means an id from the shop (site/perks.js, or gear-/skin- ids from site/avatars.js);
a new item has `existing: false`, an id starting `set-<set id>-` and a `pitch` (160). At least one item is new.

Design specs: `{id, summary (240), silhouette, expression, avoid (160 each), palette (3 to 5 #rrggbb), outfit {top,
bottom, shoes} (100 each), hair {style, color #rrggbb}, gear? {head, face, back, hand, pet} (100 each, words)}`. `id` is
a slot in chapters.json. Friendly and cartoonish: no skulls, blood, fangs, scars, claws or anything creepy or menacing.
The real surname appears nowhere. `hair.style` is one of short, side-parted, swept-back, curly, wavy, bald, balding,
long, bun, ponytail, bob, crew-cut, tousled.

Feature specs: `{title (60), problem (400), player_sees (500), rules (3 to 10), edge_cases (3 to 10), tests (4 to 12),
data (what the server stores, 1+), effort S, M or L}`; each list item is one sentence of 220 characters at most.
