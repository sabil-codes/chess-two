#!/usr/bin/env python3
"""tools/scene-audio/mac-batch.py: the one Imagination Studio batch for Squareless Chess, run on the Mac. One paste:

  cd ~/code/chess-two && git fetch -q origin duet-b/scene-audio && git show FETCH_HEAD:tools/scene-audio/mac-batch.py > /tmp/sq-batch.py && python3 /tmp/sq-batch.py

It runs, one after another, every Studio stage that the Duet B branches list in tools/studio-batch/stages.json:
  duet-b/scene-audio      the characters' voices (story mode, rivals, Pada, narrator), the homecoming and origins film voices
  duet-b/prologue, duet-b/history-scenes, duet-b/avatars   whatever pictures and textures those branches ask the Studio for
A branch that is not on GitHub yet, or has no stages.json, is skipped. Each stage runs in the batch's own git worktree of its
branch (~/code/chess-two-batch/<branch>, reset to GitHub's copy first), so your checkout and the running site are never
touched. After a stage, its new commits are pushed to that same duet-b/ branch. It never deploys, never pushes anything
but duet-b/ branches, never touches main, never loads a model itself and never bypasses the Studio's own queue and memory checks.

A stage that fails is written to the log in full and the batch goes on with the next one. Exit 3 from a stage means it
finished but skipped items the Studio refused. Run the same command again and finished work is skipped (every stage is
resumable). The Mac is kept awake while it runs. Log: ~/Desktop/squareless-batch-log.txt; the summary is also put on the
clipboard, to paste back to Claude. Standard library only. Needs git, node, and ffmpeg (or macOS afconvert).

stages.json: {"stages": [{"name": "...", "script": "tools/x/y.py", "args": [], "env": {}, "minutes": 30,
                          "branch": ["duet-b/prologue", "duet-b/scene-audio"]}]}
"branch" is optional: the first of those branches that is on GitHub is the one the stage runs on and pushes to; without it,
the stage runs on the branch whose stages.json lists it."""
import json, os, re, shutil, subprocess, sys, time, urllib.request, urllib.error

REPO = os.path.expanduser(os.environ.get('CHESS_TWO_REPO', '~/code/chess-two'))
URL = os.environ.get('STUDIO_URL', 'http://127.0.0.1:7870').rstrip('/')
KEY_FILE = os.path.expanduser(os.environ.get('STUDIO_KEY_FILE', '~/ImaginationStudio/access-key'))
LOG = os.path.expanduser(os.environ.get('BATCH_LOG', '~/Desktop/squareless-batch-log.txt'))
WTROOT = os.path.expanduser(os.environ.get('BATCH_WORKTREES', '~/code/chess-two-batch'))
BRANCHES = os.environ.get('BATCH_BRANCHES', 'duet-b/scene-audio duet-b/prologue duet-b/history-scenes duet-b/avatars').split()
STAGES_FILE = 'tools/studio-batch/stages.json'
_log = None

def log(msg):
    line = f'[{time.strftime("%H:%M:%S")}] {msg}'
    print(line, flush=True)
    if _log: _log.write(line + '\n'); _log.flush()

def stop(msg):
    log('STOPPED: ' + msg); sys.exit(1)

def git(*a, cwd=None, check=True):
    r = subprocess.run(['git', *a], cwd=cwd or REPO, capture_output=True, text=True)
    if check and r.returncode: raise RuntimeError('git ' + ' '.join(a) + ': ' + (r.stderr or r.stdout).strip()[-600:])
    return r

def slug(branch): return re.sub(r'[^\w.-]+', '-', branch)

def studio_up():
    req = urllib.request.Request(URL + '/api/jobs?limit=200')
    if os.path.exists(KEY_FILE): req.add_header('X-Studio-Key', open(KEY_FILE).read().strip())
    try:
        with urllib.request.urlopen(req, timeout=30) as r: js = json.loads(r.read())
    except urllib.error.HTTPError as e: return None, f'answered {e.code}'
    except (urllib.error.URLError, OSError, ValueError) as e: return None, str(e)
    if isinstance(js, dict): js = next((js[k] for k in ('jobs', 'items', 'results', 'data') if isinstance(js.get(k), list)), [])
    return [j for j in js if isinstance(j, dict)], None

def preflight():
    for tool in ('git', 'node'):
        if not shutil.which(tool): stop(f'{tool} is not installed on this Mac.')
    if not shutil.which('ffmpeg') and not shutil.which('afconvert'): stop('neither ffmpeg nor afconvert is here.')
    if not os.path.exists(os.path.join(REPO, '.git')): stop(f'{REPO} is not the chess-two checkout (set CHESS_TWO_REPO).')
    jobs, why = studio_up()
    if jobs is None: stop(f'Imagination Studio is not answering at {URL} ({why}). Open the Studio, then paste the same command again.')
    kind = lambda j: str(j.get('kind', '')) + ' ' + str(j.get('module', ''))
    done = lambda j: str(j.get('status', '')).lower() in ('done', 'finished', 'complete', 'completed', 'succeeded', 'success')
    voice = [j for j in jobs if re.search(r'voice|tts|speech', kind(j), re.I) and done(j)]
    img = [j for j in jobs if re.search(r'still|image|img|picture|art|photo|texture', kind(j), re.I) and not re.search(r'voice|music|video', kind(j), re.I) and done(j)]
    log(f'Studio is up: {len(voice)} finished voice job(s) and {len(img)} finished image job(s) to copy settings from.')
    if not voice: log('WARNING: no finished voice job in the Studio, so the voice stages will stop. Make one short line in the Studio\'s voice tab, then run this again.')
    if not img: log('WARNING: no finished image job in the Studio, so picture stages may stop. Make one picture in the Studio\'s image tab, then run this again.')

def on_github(branch):
    r = git('ls-remote', '--heads', 'origin', branch, check=False)
    return r.returncode == 0 and bool(r.stdout.strip())

def worktree(branch):
    """the batch's own checkout of branch, exactly as it is on GitHub"""
    git('fetch', '-q', 'origin', f'+refs/heads/{branch}:refs/remotes/origin/{branch}')
    wt = os.path.join(WTROOT, slug(branch)); os.makedirs(WTROOT, exist_ok=True)
    if not os.path.exists(os.path.join(wt, '.git')):
        shutil.rmtree(wt, ignore_errors=True); git('worktree', 'prune', check=False)
        git('worktree', 'add', '-q', '--detach', wt, f'origin/{branch}')
    else:
        git('checkout', '-q', '--detach', f'origin/{branch}', cwd=wt, check=False)
        git('reset', '-q', '--hard', f'origin/{branch}', cwd=wt); git('clean', '-qfd', cwd=wt)
    return wt

def stages_of(branch):
    r = git('show', f'origin/{branch}:{STAGES_FILE}', check=False)
    if r.returncode: return []
    try: st = json.loads(r.stdout)['stages']
    except (ValueError, KeyError, TypeError) as e: log(f'WARNING: {STAGES_FILE} on {branch} is not readable ({e}); its stages are skipped.'); return []
    out = []
    for s in st:
        if not isinstance(s, dict) or not s.get('script'): log(f'WARNING: a stage on {branch} has no script; skipped.'); continue
        target = branch
        if s.get('branch'):
            cands = s['branch'] if isinstance(s['branch'], list) else [s['branch']]
            target = next((b for b in cands if b.startswith('duet-b/') and on_github(b)), None)
            if not target: log(f'WARNING: none of the branches for "{s.get("name")}" is on GitHub ({", ".join(cands)}); skipped.'); continue
        out.append(dict(s, branch=target, listed_on=branch))
    return out

def wait_for_others():
    said = False
    while subprocess.run(['pgrep', '-f', r'sq-voices\.py all|studio_voices\.py|studio-art\.py all|sq-art\.py all'], capture_output=True).returncode == 0:
        if not said: log('Another Studio run is going in another window. Waiting for it to finish.'); said = True
        time.sleep(60)

def push(wt, branch, before):
    if not branch.startswith('duet-b/'): raise RuntimeError(f'refusing to push {branch}: the batch pushes duet-b/ branches only')
    head = git('rev-parse', 'HEAD', cwd=wt).stdout.strip()
    if head == before: return 'nothing new to push'
    for attempt in range(4):
        r = git('push', '-q', 'origin', f'HEAD:refs/heads/{branch}', cwd=wt, check=False)
        if r.returncode == 0: return f'pushed {head[:8]} to {branch}'
        if 'rejected' in (r.stderr + r.stdout) or 'fetch first' in (r.stderr + r.stdout):   # Claude pushed to the branch meanwhile
            git('fetch', '-q', 'origin', f'+refs/heads/{branch}:refs/remotes/origin/{branch}', cwd=wt)
            rb = git('rebase', '-q', f'origin/{branch}', cwd=wt, check=False)
            if rb.returncode:
                git('rebase', '--abort', cwd=wt, check=False)
                spare = f'{branch}-batch-{time.strftime("%Y%m%d-%H%M")}'
                git('push', '-q', 'origin', f'HEAD:refs/heads/{spare}', cwd=wt)
                return f'could not put the results on top of new work on {branch}, so they are on {spare} instead'
            continue
        time.sleep(5 * (attempt + 1))
    raise RuntimeError(f'push to {branch} failed: ' + (r.stderr or r.stdout).strip()[-300:])

def run_stage(s):
    wait_for_others()
    wt = worktree(s['branch']); before = git('rev-parse', 'HEAD', cwd=wt).stdout.strip()
    script = os.path.join(wt, s['script'])
    if not os.path.exists(script) and s.get('listed_on') and s['listed_on'] != s['branch']:   # a stage another branch lists: its script comes from there
        r = git('show', f'origin/{s["listed_on"]}:{s["script"]}', check=False)
        if r.returncode == 0:
            script = os.path.join(WTROOT, 'stage-' + slug(s['listed_on']) + '-' + os.path.basename(s['script'])); open(script, 'w').write(r.stdout)
    if not os.path.exists(script): raise RuntimeError(f'{s["script"]} is not on {s["branch"]}')
    log(f'=== {s.get("name", s["script"])}: {s["script"]} on {s["branch"]} at {before[:8]}' + (f', about {s["minutes"]} min' if s.get('minutes') else '') + ' ===')
    env = dict(os.environ, PYTHONUNBUFFERED='1', STUDIO_URL=URL, STUDIO_KEY_FILE=KEY_FILE, BATCH_BRANCH=s['branch'], BATCH_LOG=LOG, OVERNIGHT='1',
               **{str(k): str(v) for k, v in (s.get('env') or {}).items()})
    t0 = time.time(); p = subprocess.Popen([sys.executable, script, *[str(a) for a in s.get('args', [])]], cwd=wt, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
    tail = []
    for line in p.stdout:
        line = line.rstrip('\n'); print('  ' + line, flush=True); _log.write('  ' + line + '\n'); _log.flush(); tail = (tail + [line])[-12:]
    code = p.wait(); mins = round((time.time() - t0) / 60)
    pushed = push(wt, s['branch'], before) if code in (0, 3) else (push(wt, s['branch'], before) if git('rev-parse', 'HEAD', cwd=wt).stdout.strip() != before else 'nothing pushed')
    if code == 0: return 'done', f'{mins} min, {pushed}'
    if code == 3: return 'done, some items skipped', f'{mins} min, {pushed}. ' + ' | '.join(tail[-3:])[:300]
    return 'FAILED', f'exit {code} after {mins} min, {pushed}. Last lines: ' + ' | '.join(tail[-4:])[:400]

def main():
    global _log
    if sys.platform == 'darwin' and not os.environ.get('BATCH_AWAKE') and shutil.which('caffeinate'):
        os.environ['BATCH_AWAKE'] = '1'; os.execvp('caffeinate', ['caffeinate', '-dimsu', sys.executable, *sys.argv])
    os.makedirs(os.path.dirname(LOG), exist_ok=True); _log = open(LOG, 'a')
    log(f'Squareless Studio batch started. Log: {LOG}')
    preflight()
    stages, seen = [], set()
    for b in BRANCHES:
        if not on_github(b): log(f'{b} is not on GitHub yet; skipped.'); continue
        git('fetch', '-q', 'origin', f'+refs/heads/{b}:refs/remotes/origin/{b}')
        for s in stages_of(b):
            key = (s['branch'], s['script'], json.dumps(s.get('args', [])))
            if key in seen: log(f'"{s.get("name")}" is listed twice; run once.'); continue
            seen.add(key); stages.append(s)
    if not stages: stop('no branch lists any stage yet. Nothing was done.')
    log(f'{len(stages)} stage(s): ' + '; '.join(f'{s.get("name", s["script"])} ({s["branch"]})' for s in stages))
    results = []
    for s in stages:
        try: state, detail = run_stage(s)
        except Exception as e: state, detail = 'FAILED', str(e).split('\n')[0][:400]
        results.append((s.get('name', s['script']), s['branch'], state, detail)); log(f'{s.get("name")}: {state}. {detail}')
    summary = 'Squareless Studio batch, ' + time.strftime('%Y-%m-%d %H:%M') + '\n' + '\n'.join(f'- {n} ({b}): {st}. {d}' for n, b, st, d in results)
    log('Summary:\n' + summary)
    if shutil.which('pbcopy'): subprocess.run(['pbcopy'], input=summary, text=True); log('The summary is on the clipboard: paste it to Claude.')
    bad = [n for n, _, st, _ in results if st == 'FAILED']
    if sys.platform == 'darwin':
        subprocess.run(['osascript', '-e', f'display notification {json.dumps("Finished" + (": " + ", ".join(bad) + " failed" if bad else ", every stage done"))} with title "Squareless Studio batch"'], capture_output=True)
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
