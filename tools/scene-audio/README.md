# tools/scene-audio: voices, sounds and the one Studio batch (duet-b/scene-audio, Dec 23)

| File | What it does |
|---|---|
| `mac-batch.py` | The one Imagination Studio batch for the Mac. Runs every stage that the duet-b branches list in `tools/studio-batch/stages.json`, each in its own worktree, and pushes each result to its own duet-b/ branch. Never deploys. Its docstring has the one-paste command and the stage format. |
| `studio_fix.py` | Before any long run, records one test take and, if the Studio fails it, tries other settings (its listening check off, the settings of an earlier job that worked); stops at once with the Studio's own reason if none works. Used by the voice and film stages. |
| `voices_stage.py` | Records every line the characters say with the Studio, in the voice `tools/voices/studio-voices.json` describes. `tools/voices/studio.py` without its deploy and push; a refused line is skipped and keeps its old recording (exit 3). |
| `foley.py` | The board's wood and felt sounds, modelled (touch, board modes, table, room), four takes each. Run after `tools/music/soft-sounds.py`. |
| `ambience.py` | `site/scene-audio/homecoming-night.mp3`, from the prologue's cue sheet: wind that follows the grass's gust(t) and fades out in his point of view, a far town hum under the wide shots, two distant cars, breathing and the rustle of his turn in the close shots, nothing over the lines or in 91 to 98 s. No crickets: too high for the sound rule. About 16 dB under the music. |
| `air_stage.py` | Batch stage: makes the night air again from duet-b/prologue's film.js after the Studio voices move the line times. |
| `homecoming-air.patch` | The hook that plays it in the homecoming film (five lines of `site/homecoming/player.js`). Not applied: the film's owner decides. |
| `dialogue-edits.json` | Every dialogue line changed on this branch: old, new and why. Film lines there are proposals only. |

The Studio voice of each speaker is in `tools/voices/studio-voices.json`: the description says who is speaking (gender, age,
accent, voice, pace, delivery), because the Studio's voice picks the voice from that, not from the mood alone.
