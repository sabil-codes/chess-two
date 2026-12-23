#!/usr/bin/env python3
"""tools/scene-audio/air_stage.py: a stage of tools/scene-audio/mac-batch.py. Makes the homecoming night air again from the film's
newest clocks (the line times and the turn of his head that the Studio voices just moved), read from duet-b/prologue on GitHub,
or from this checkout's own film.js where that branch is not there. Commits site/scene-audio/homecoming-night.mp3 if it changed.
Exit 3 if numpy is missing (the file that is there stays). Never pushes, never deploys."""
import os, subprocess, sys, tempfile
ROOT = os.getcwd()
try: import numpy  # noqa: F401
except ImportError: print('numpy is not installed here, so the night air keeps the version on the branch (pip3 install numpy to make it again).'); sys.exit(3)
film = os.path.join(ROOT, 'site', 'homecoming', 'film.js'); tmp = None
r = subprocess.run(['git', 'fetch', '-q', 'origin', 'duet-b/prologue'], cwd=ROOT, capture_output=True, text=True)
if r.returncode == 0:
    src = subprocess.run(['git', 'show', 'FETCH_HEAD:site/homecoming/film.js'], cwd=ROOT, capture_output=True, text=True)
    if src.returncode == 0: tmp = tempfile.NamedTemporaryFile('w', suffix='.js', delete=False); tmp.write(src.stdout); tmp.close(); film = tmp.name; print('Clocks from duet-b/prologue')
r = subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'scene-audio', 'ambience.py'), '--film', film], cwd=ROOT)
if tmp: os.remove(tmp.name)
if r.returncode: sys.exit(r.returncode)
subprocess.run(['git', 'add', 'site/scene-audio/homecoming-night.mp3'], cwd=ROOT, check=True)
if subprocess.run(['git', 'diff', '--cached', '--quiet'], cwd=ROOT).returncode:
    subprocess.run(['git', '-c', 'user.name=Squareless voices', '-c', 'user.email=voices@localhost', 'commit', '-q', '-m', 'Homecoming night air: made again from the film\'s new line times'], cwd=ROOT, check=True)
    print('Night air made again and committed.')
else: print('Night air unchanged.')
