#!/usr/bin/env python3
"""tools/overnight.py: the overnight batch for Squareless Chess, run on the Mac before bed. One command:

  cd ~/code/chess-two && git fetch -q origin claude/v4.6-catchup && git show origin/claude/v4.6-catchup:tools/overnight.py > /tmp/sq-overnight.py && python3 /tmp/sq-overnight.py

Stages, in order, unattended and resumable (run the same command again and finished work is skipped):
  1. voices  every character line through Imagination Studio (tools/voices/studio.py all): waits for a voice run already
             going in another window, then finishes and deploys it
  2. art     every site graphic through the Studio (tools/art/studio-art.py all): portraits, poses, faces, story scenes,
             shop items, battle pass rewards, chapter and kit banners, page backdrops
  3. music   8-bit battle themes and jingles (tools/music/studio-music.py all)
  4. art     once more, for anything added to the list while the night ran
  5. deploy  the newest branch, so the last code pushed from the cloud goes live too
Each stage fetches the newest branch first and runs that stage's own script from it, so work pushed during the night is
picked up. Each stage commits, pushes and deploys on its own, so a later failure never loses an earlier stage. A stage that
fails is written to the log in full and the night goes on. It never bypasses the Studio's memory and heat checks (the
stage scripts wait for them) and never loads a model itself. The Mac is kept awake (caffeinate) while it runs.
Log: ~/Desktop/overnight-log.txt. Standard library only."""
import json, os, subprocess, sys, time, urllib.request, urllib.error

REPO = os.path.expanduser(os.environ.get('CHESS_TWO_REPO', '~/code/chess-two'))
BRANCH = os.environ.get('OVERNIGHT_BRANCH', 'claude/v4.6-catchup')
URL = os.environ.get('STUDIO_URL', 'http://127.0.0.1:7870').rstrip('/')
LOG = os.path.expanduser(os.environ.get('OVERNIGHT_LOG', '~/Desktop/overnight-log.txt'))
KEY_FILE = os.path.expanduser('~/ImaginationStudio/access-key')
WAIT_FOR_SCRIPT_S = int(os.environ.get('OVERNIGHT_SCRIPT_WAIT', str(4 * 3600)))
STAGES = [  # (name, script in the repo, the temp file it runs as, args)
    ('voices', 'tools/voices/studio.py', '/tmp/sq-voices.py', ['all']),
    ('art', 'tools/art/studio-art.py', '/tmp/sq-art.py', ['all']),
    ('music', 'tools/music/studio-music.py', '/tmp/sq-music.py', ['all']),
    ('art (anything added tonight)', 'tools/art/studio-art.py', '/tmp/sq-art.py', ['all']),
]
_log = None

def log(msg):
    line = f'[{time.strftime("%H:%M:%S")}] {msg}'
    print(line, flush=True)
    _log.write(line + '\n'); _log.flush()

def git(*a, check=True):
    r = subprocess.run(['git', *a], cwd=REPO, capture_output=True, text=True)
    if check and r.returncode: raise RuntimeError('git ' + ' '.join(a) + ': ' + (r.stderr or r.stdout)[-600:])
    return r

def studio_jobs():
    req = urllib.request.Request(URL + '/api/jobs?limit=500')
    if os.path.exists(KEY_FILE): req.add_header('X-Studio-Key', open(KEY_FILE).read().strip())
    with urllib.request.urlopen(req, timeout=30) as r: js = json.loads(r.read())
    if isinstance(js, dict): js = next((js[k] for k in ('jobs', 'items', 'results', 'data') if isinstance(js.get(k), list)), [])
    return [j for j in js if isinstance(j, dict)]

def preflight():
    try: jobs = studio_jobs()
    except Exception as e:
        log(f'WARNING: Imagination Studio is not answering at {URL} ({e}). Open it: the stages wait for it and stop if it never answers.')
        return
    kinds = lambda rx: [j for j in jobs if __import__('re').search(rx, str(j.get('kind', '')) + ' ' + str(j.get('module', '')), 2)]
    img = [j for j in kinds(r'still|image|img|picture|comfy|art|photo') if not __import__('re').search(r'voice|music|song|video', str(j.get('kind', '')), 2)]
    mus = kinds(r'music|song')
    log(f'Studio is up. It has {len(img)} image job(s) and {len(mus)} music job(s) to copy settings from.')
    if not img: log('WARNING: no image job in the Studio yet, so the art stages will stop. Make one picture in the Studio\'s image tab and run this again.')
    if not mus: log('No music job in the Studio: the music stage uses the 8-bit synthesizer for every track (it needs no Studio).')

def run_stage(name, path, tmp, args):
    t0 = time.time()
    waited = 0
    while True:
        git('fetch', '-q', 'origin', BRANCH)
        r = subprocess.run(['git', 'show', f'origin/{BRANCH}:{path}'], cwd=REPO, capture_output=True)
        if r.returncode == 0: break
        if waited >= WAIT_FOR_SCRIPT_S: raise RuntimeError(f'{path} is not on {BRANCH} yet')
        if waited == 0: log(f'{path} is not on the branch yet. Checking every 5 min.')
        time.sleep(300); waited += 300
    if path.startswith('tools/voices/'):     # a voice run started by hand in another window: let it finish first
        said = False
        while subprocess.run(['pgrep', '-f', 'sq-voices.py all'], capture_output=True).returncode == 0:
            if not said: log('A voice run is already going in another window. Waiting for it to finish.'); said = True
            time.sleep(60)
    open(tmp, 'wb').write(r.stdout)
    rev = git('rev-parse', '--short', f'origin/{BRANCH}').stdout.strip()
    log(f'=== {name}: {path} at {rev} ===')
    env = dict(os.environ, OVERNIGHT='1', PYTHONUNBUFFERED='1')
    p = subprocess.Popen([sys.executable, tmp, *args], cwd=REPO, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
    tail = []
    for line in p.stdout:
        line = line.rstrip('\n'); print('  ' + line, flush=True); _log.write('  ' + line + '\n'); _log.flush()
        tail = (tail + [line])[-12:]
    code = p.wait()
    mins = round((time.time() - t0) / 60)
    if code: raise RuntimeError(f'exit {code} after {mins} min. Last lines:\n    ' + '\n    '.join(tail))
    return mins

def notify(text):
    if sys.platform == 'darwin':
        subprocess.run(['osascript', '-e', f'display notification {json.dumps(text)} with title "Squareless overnight"'], capture_output=True)

def main():
    global _log
    if sys.platform == 'darwin' and not os.environ.get('OVERNIGHT_AWAKE') and subprocess.run(['which', 'caffeinate'], capture_output=True).returncode == 0:
        os.environ['OVERNIGHT_AWAKE'] = '1'          # keep the Mac awake for the whole night
        os.execvp('caffeinate', ['caffeinate', '-dimsu', sys.executable, *sys.argv])
    if not os.path.exists(os.path.join(REPO, '.git')): sys.exit(f'STOPPED: {REPO} is not the chess-two checkout (set CHESS_TWO_REPO)')
    _log = open(LOG, 'a')
    log(f'Squareless overnight batch started on {BRANCH}. Log: {LOG}')
    preflight()
    results = []
    for name, path, tmp, args in STAGES:
        try:
            mins = run_stage(name, path, tmp, args); results.append((name, 'done', f'{mins} min'))
            log(f'{name}: done in {mins} min')
        except Exception as e:
            results.append((name, 'FAILED', str(e).split('\n')[0])); log(f'{name}: FAILED, going on with the night. {e}')
    log('=== final deploy of the newest branch ===')
    try:
        git('fetch', '-q', 'origin', BRANCH)
        rev = git('rev-parse', '--short', f'origin/{BRANCH}').stdout.strip()
        code = subprocess.run(['foreman', 'deploy', 'chess-two', BRANCH], cwd=REPO).returncode
        results.append(('final deploy', 'done' if code == 0 else 'FAILED', rev)); log(f'final deploy of {rev}: ' + ('done' if code == 0 else f'FAILED (exit {code}); see data/deploy.log'))
    except Exception as e:
        results.append(('final deploy', 'FAILED', str(e)[:200])); log(f'final deploy FAILED: {e}')
    log('Summary:\n' + '\n'.join(f'  {n}: {s} ({d})' for n, s, d in results))
    bad = [n for n, s, _ in results if s != 'done']
    notify('Overnight batch finished' + (': ' + ', '.join(bad) + ' failed' if bad else ', all stages done'))
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
