#!/usr/bin/env python3
"""tools/scene-audio/film_voices_stage.py homecoming|origins: a stage of tools/scene-audio/mac-batch.py. Records a film's voices with
the film's own tools/<film>/studio_voices.py, on whichever branch owns the film, using the voice prompts from duet-b/scene-audio:
before recording it copies tools/voices/studio-voices.json and tools/<film>/lines.json from that branch into this checkout (and
commits them), so the film is recorded with the newest descriptions of each voice and of how each line is said. The words
(lines.json "say", film.js LINES) are not changed here. The listening page stays closed; the film's own script picks the best
take of each line. Commits in this checkout; never pushes, never deploys."""
import os, subprocess, sys
ROOT = os.getcwd(); film = (sys.argv[1:] or [''])[0]
if film not in ('homecoming', 'origins'): sys.exit('use: film_voices_stage.py homecoming|origins')
def git(*a, check=True):
    r = subprocess.run(['git', *a], cwd=ROOT, capture_output=True, text=True)
    if check and r.returncode: sys.exit('git ' + ' '.join(a) + ' failed: ' + (r.stderr or r.stdout)[-400:])
    return r
src = 'duet-b/scene-audio'
if os.environ.get('BATCH_BRANCH') != src:
    git('fetch', '-q', 'origin', src)
    for f in ('tools/voices/studio-voices.json', f'tools/{film}/lines.json'):
        r = git('show', 'FETCH_HEAD:' + f, check=False)
        if r.returncode == 0:
            with open(os.path.join(ROOT, f), 'w', encoding='utf8') as h: h.write(r.stdout)
    git('add', 'tools/voices/studio-voices.json', f'tools/{film}/lines.json')
    if git('diff', '--cached', '--quiet', check=False).returncode:
        git('-c', 'user.name=Squareless voices', '-c', 'user.email=voices@localhost', 'commit', '-q', '-m', f'{film.title()}: voice prompts from {src}')
        print(f'Voice prompts for {film} brought over from {src}.')
env = dict(os.environ, **{film.upper() + '_PAGE': 'off'})
sys.exit(subprocess.run([sys.executable, os.path.join(ROOT, 'tools', film, 'studio_voices.py'), 'record'], cwd=ROOT, env=env).returncode)
