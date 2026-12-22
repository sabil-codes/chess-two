#!/usr/bin/env python3
"""tools/art/studio-art.py: makes the site's graphics through Imagination Studio (its image module, through the Studio's
own routes), then puts them on the site and deploys. Runs on the Mac.

  python3 studio-art.py check   4 samples (Magnum, Checkcaru, a story opponent, a Shop kit) in ~/Desktop/squareless-art-check
  python3 studio-art.py all     every graphic in tools/art/studio-art.json (resumable), checked, committed, deployed

It waits while the voice run (sq-voices.py) is still going, while the Studio has jobs queued or running, and while the
Studio reports too little memory headroom: it never bypasses the Studio's memory and heat checks and never loads a
model itself. The image settings are copied from the newest image job already made in the Studio (GET /api/jobs);
only the prompt, negative prompt, seed and size change. Reference images are always left out. The route is read from
the Studio itself: POST /api/jobs with that job's kind, else the image endpoint listed in /openapi.json. It works in its
own git worktree (~/code/chess-two-art); the live checkout and the running site are untouched until foreman deploy.
Standard library only. Needs git, and ffmpeg (or macOS sips)."""
import json, os, re, shutil, subprocess, sys, time, urllib.request, urllib.error, urllib.parse

URL = os.environ.get('STUDIO_URL', 'http://127.0.0.1:7870').rstrip('/')
REPO = os.path.expanduser(os.environ.get('CHESS_TWO_REPO', '~/code/chess-two'))
BRANCH = os.environ.get('ART_BRANCH', 'claude/v4.6-catchup')
WT = os.path.expanduser(os.environ.get('ART_WORKTREE', '~/code/chess-two-art'))
CACHE = os.path.expanduser(os.environ.get('ART_CACHE', '~/ImaginationStudio-exports/squareless-art'))
CHECK_DIR = os.path.expanduser('~/Desktop/squareless-art-check')
KEY_FILE = os.path.expanduser('~/ImaginationStudio/access-key')
POLL = float(os.environ.get('ART_POLL', '4'))
MIN_HEADROOM_MB = int(os.environ.get('ART_MIN_HEADROOM_MB', '24000'))
PROMPT_KEYS = ['prompt', 'positive', 'positive_prompt', 'text', 'description']
NEG_KEYS = ['negative', 'negative_prompt', 'neg_prompt', 'negative_text']
REF_KEYS = re.compile(r'init|ref|reference|source_image|input_image|^image$|img2img|control|ip_?adapter|face|mask|upload', re.I)
IMG = re.compile(r'\.(png|jpe?g|webp)$', re.I)
DONE = ('done', 'finished', 'complete', 'completed', 'succeeded', 'success')
BAD = ('failed', 'error', 'cancelled', 'canceled')

def die(msg): print('\nSTOPPED: ' + msg, file=sys.stderr); sys.exit(1)
def say(msg): print(msg, flush=True)

def api(path, body=None, raw=False, timeout=60):
    req = urllib.request.Request(URL + path, data=json.dumps(body).encode() if body is not None else None, method='POST' if body is not None else 'GET')
    req.add_header('content-type', 'application/json')
    if os.path.exists(KEY_FILE): req.add_header('X-Studio-Key', open(KEY_FILE).read().strip())
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r: data = r.read()
    except urllib.error.HTTPError as e: return e.code, e.read()[:4000].decode('utf8', 'replace')
    except (urllib.error.URLError, OSError) as e: die(f'Imagination Studio is not answering at {URL} ({e}). Open the Studio and run this again.')
    if raw: return 200, data
    try: return 200, json.loads(data)
    except ValueError: return 200, data.decode('utf8', 'replace')

def job_list(js):
    if isinstance(js, list): return js
    if isinstance(js, dict):
        for k in ('jobs', 'items', 'results', 'data'):
            if isinstance(js.get(k), list): return js[k]
    return []

# ---- waiting for the Studio to be free ----
def voice_run_going():
    r = subprocess.run(['pgrep', '-f', 'sq-voices.py all'], capture_output=True, text=True)
    return r.returncode == 0 and r.stdout.strip() != ''

def busy_reason():
    if voice_run_going(): return 'the voice run (sq-voices.py all) is still going'
    code, js = api('/api/jobs?limit=200')
    active = [j for j in job_list(js) if isinstance(j, dict) and str(j.get('status', '')).lower() in ('queued', 'running', 'pending', 'rendering', 'working')]
    if active: return f'the Studio has {len(active)} job(s) queued or running'
    code, mem = api('/api/memory')
    if code == 200 and isinstance(mem, dict) and isinstance(mem.get('headroom_mb'), (int, float)) and mem['headroom_mb'] < MIN_HEADROOM_MB:
        return f'the Studio has only {int(mem["headroom_mb"])} MB headroom (waiting for {MIN_HEADROOM_MB})'
    return None

def wait_free():
    said = 0
    while True:
        why = busy_reason()
        if not why: return
        if time.time() - said > 120: say(f'Waiting: {why}. Checking again every 30 s.'); said = time.time()
        time.sleep(30)

# ---- the image route, read from the Studio ----
def template():
    code, js = api('/api/jobs?limit=500')
    if code != 200 or not job_list(js): code, js = api('/api/jobs')
    jobs = [j for j in job_list(js) if isinstance(j, dict)]
    img = [j for j in jobs if re.search(r'still|image|img|picture|comfy|art|photo|draw|paint', str(j.get('kind', '')) + ' ' + str(j.get('module', '')), re.I)
           and not re.search(r'voice|music|song|video', str(j.get('kind', '')), re.I)]
    done = [j for j in img if str(j.get('status', '')).lower() in DONE] or img
    done.sort(key=lambda j: str(j.get('finished_at') or j.get('updated_at') or j.get('created_at') or j.get('id')), reverse=True)
    for j in done:
        if not isinstance(j.get('params'), dict):
            c, d = api('/api/jobs/' + urllib.parse.quote(str(j.get('id'))))
            if c == 200 and isinstance(d, dict): j = d
        if isinstance(j.get('params'), dict) and j.get('kind'): return j['kind'], j['params'], j
    die('found no image job in the Studio to copy the settings from. Make one picture in the Studio\'s image tab, then run this again.')

def keys_of(p):
    pk = next((k for k in PROMPT_KEYS if isinstance(p.get(k), str)), None)
    if not pk: die('could not tell which setting of the image job holds the prompt: ' + json.dumps(p)[:800])
    nk = next((k for k in NEG_KEYS if k in p), None)
    refs = [k for k in p if REF_KEYS.search(k) and k not in (pk, nk)]
    return pk, nk, refs

def params_for(base, keys, a, style_neg):
    pk, nk, refs = keys
    p = {k: v for k, v in base.items() if k not in refs}           # never a reference image: every design is made up
    p[pk] = a['prompt']
    if nk: p[nk] = style_neg
    for k in ('seed',):
        if k in p: p[k] = a['seed']
    for kw, kh in (('width', 'height'), ('w', 'h')):
        if kw in p and kh in p: p[kw], p[kh] = a['w'], a['h']
    if 'title' in p: p['title'] = 'Squareless · ' + a['id']
    p.update(a.get('params', {}))
    return p

ROUTE = None
def submit(kind, body):
    """-> (id or None, answer). First call finds the route: /api/jobs with the saved kind, else the image endpoint"""
    global ROUTE
    if ROUTE is None:
        code, js = api('/api/jobs', {'kind': kind, 'title': body.get('title', 'Squareless'), 'params': body}, timeout=600)
        say(f'First image: sent kind "{kind}" with {json.dumps(body)[:500]}\n  POST /api/jobs answered {code}: {str(js)[:1200]}')
        if code == 200: ROUTE = ('jobs', '/api/jobs'); return find_id(js), js
        if 'kind' not in str(js).lower(): die(f'the Studio refused the image job ({code}). Its full answer:\n{js}')
        code, spec = api('/openapi.json')
        paths = [p for p, ops in (spec.get('paths', {}) if isinstance(spec, dict) else {}).items() if 'post' in ops and re.search(r'/api/(still|image|images|stills|picture|comfy|art)\b', p) and '{' not in p]
        if not paths: die('the Studio refused the image job kind and lists no image endpoint in /openapi.json.')
        paths.sort(key=lambda p: (0 if re.search(r'still', p) else 1, len(p)))
        ROUTE = ('endpoint', paths[0])
        say(f'The Studio makes images through POST {paths[0]}')
    if ROUTE[0] == 'jobs':
        code, js = api('/api/jobs', {'kind': kind, 'title': body.get('title', 'Squareless'), 'params': body}, timeout=600)
    else:
        code, js = api(ROUTE[1], body, timeout=900)
        if not getattr(submit, 'shown', False): submit.shown = True; say(f'  POST {ROUTE[1]} answered {code}: {str(js)[:1200]}')
    if code != 200: die(f'the Studio refused an image ({code}). Its full answer:\n{js if isinstance(js, str) else json.dumps(js, indent=1)}'[:4000])
    return find_id(js), js

def find_id(js):
    if isinstance(js, dict):
        for k in ('job_id', 'id', 'take_id', 'still_id'):
            if isinstance(js.get(k), (str, int)): return js[k]
        for k in ('job', 'data', 'result'):
            if isinstance(js.get(k), dict):
                r = find_id(js[k])
                if r is not None: return r
    return None

def outputs(js):
    out = []
    def walk(x):
        if isinstance(x, str) and IMG.search(x): out.append(x)
        elif isinstance(x, dict): [walk(v) for k, v in x.items() if k != 'params']
        elif isinstance(x, list): [walk(v) for v in x]
    walk(js); return out

def fetch(path, dest):
    for cand in (path, os.path.expanduser('~/ImaginationStudio/' + path.lstrip('/'))):
        if os.path.isabs(cand) and os.path.exists(cand): shutil.copy(cand, dest); return True
    rel = re.sub(r'^.*?/ImaginationStudio/', '', path).lstrip('/')
    for p in ('/files/' + rel, '/files/' + path.lstrip('/')):
        code, data = api(urllib.parse.quote(p), raw=True, timeout=120)
        if code == 200 and len(data) > 1000: open(dest, 'wb').write(data); return True
    return False

def make(kind, base, keys, a, style_neg, dest):
    t0 = time.time()
    jid, js = submit(kind, params_for(base, keys, a, style_neg))
    while not outputs(js):
        st = str(js.get('status') or js.get('state') or '').lower() if isinstance(js, dict) else ''
        if st in BAD: die(f'the image {a["id"]} ended as {st}: {str(js)[:600]}')
        if jid is None: die(f'the Studio answered an image with neither a picture nor an id: {str(js)[:600]}')
        time.sleep(POLL)
        code, js2 = api('/api/jobs/' + urllib.parse.quote(str(jid)))
        if code != 200 and ROUTE and ROUTE[0] == 'endpoint': code, js2 = api(ROUTE[1].rstrip('/') + '/' + urllib.parse.quote(str(jid)))
        if code != 200: die(f'could not read image job {jid} ({code}): {str(js2)[:300]}')
        js = js2
    if not fetch(outputs(js)[0], dest): die(f'image job {jid} finished but its picture could not be found: {str(js)[:400]}')
    return round(time.time() - t0, 1)

# ---- pictures for the web ----
FF = shutil.which('ffmpeg')
def convert(src, dst_noext, w):
    """-> (path, ext, problem)"""
    if FF:
        dst = dst_noext + '.webp'
        r = subprocess.run([FF, '-v', 'error', '-y', '-i', src, '-vf', f'scale=\'min({w},iw)\':-2', '-q:v', '82', dst], capture_output=True)
        if r.returncode: return dst, 'webp', 'ffmpeg: ' + r.stderr.decode()[:200]
    else:
        dst = dst_noext + '.jpg'
        r = subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '82', '--resampleWidth', str(w), src, '--out', dst], capture_output=True)
        if r.returncode: return dst, 'jpg', 'sips: ' + r.stderr.decode()[:200]
    size = os.path.getsize(dst)
    return dst, os.path.splitext(dst)[1][1:], (f'only {size} bytes' if size < max(4000, w * w // 120) else None)

# ---- the repo ----
def sh(cmd, cwd=None):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if r.returncode: die(' '.join(cmd) + ' failed: ' + (r.stderr or r.stdout)[-800:])
    return r.stdout.strip()

def worktree():
    if not os.path.exists(os.path.join(REPO, '.git')): die(f'{REPO} is not the chess-two checkout (set CHESS_TWO_REPO)')
    sh(['git', 'fetch', '-q', 'origin', BRANCH], REPO)
    if not os.path.isdir(WT): sh(['git', 'worktree', 'add', '--detach', WT, 'origin/' + BRANCH], REPO)
    else:
        sh(['git', 'fetch', '-q', 'origin', BRANCH], WT); sh(['git', 'checkout', '-q', '--detach', 'origin/' + BRANCH], WT); sh(['git', 'reset', '-q', '--hard', 'origin/' + BRANCH], WT)
    return WT

def art_list(wt):
    j = json.load(open(os.path.join(wt, 'tools', 'art', 'studio-art.json')))
    for a in j['assets']: a['prompt'] = a['prompt'] if j['style'] in a['prompt'] else j['style'] + ', ' + a['prompt']
    return j['assets'], j['negative']

def check():
    say(f'Imagination Studio at {URL}')
    wait_free()
    kind, base, job = template(); keys = keys_of(base)
    say(f'Image settings, copied from job {job.get("id")} (kind "{kind}"): {json.dumps(base)[:600]}')
    say(f'Prompt goes in "{keys[0]}"' + (f', negative prompt in "{keys[1]}"' if keys[1] else ', no negative prompt setting') + (f'; left out (reference images): {keys[2]}' if keys[2] else ''))
    wt = worktree(); assets, neg = art_list(wt)
    pick = [a for a in assets if a['id'] in ('portraits/magnum', 'portraits/checkcaru', 'portraits/anderssen', 'kits/cafe')]
    shutil.rmtree(CHECK_DIR, ignore_errors=True); os.makedirs(CHECK_DIR)
    rep = [f'Imagination Studio art check, {time.strftime("%Y-%m-%d %H:%M")}', f'kind: {kind}, route: (see above)', '']
    for a in pick:
        raw = os.path.join(CHECK_DIR, a['id'].replace('/', '-') + '.raw')
        took = make(kind, base, keys, a, neg, raw)
        path, ext, prob = convert(raw, raw[:-4], a['w']); os.remove(raw)
        rep.append(f'{a["id"]}: {os.path.basename(path)}, took {took} s{", PROBLEM: " + prob if prob else ""}\n  prompt: {a["prompt"]}')
    open(os.path.join(CHECK_DIR, 'report.txt'), 'w').write('\n'.join(rep) + '\n')
    say('\n'.join(rep)); say(f'\nLook in {CHECK_DIR}. Nothing was deployed.')
    if sys.platform == 'darwin': subprocess.run(['open', CHECK_DIR])

def everything():
    wait_free()
    kind, base, job = template(); keys = keys_of(base)
    wt = worktree(); assets, neg = art_list(wt)
    raw = os.path.join(CACHE, 'images'); os.makedirs(raw, exist_ok=True)
    sig = lambda a: json.dumps(params_for(base, keys, a, neg), sort_keys=True)
    done = {}
    try: done = json.load(open(os.path.join(CACHE, 'done.json')))
    except Exception: pass
    todo = [a for a in assets if done.get(a['id'], {}).get('sig') != sig(a) or not os.path.exists(done[a['id']]['file'])]
    say(f'{len(assets)} graphics, {len(assets) - len(todo)} already made, {len(todo)} to make')
    t0 = time.time()
    skipped = []
    for i, a in enumerate(todo):
        stem = os.path.join(raw, a['id'].replace('/', '__'))
        prob = None
        for attempt in (0, 1):                      # one retry with another seed, then skip it and go on
            wait_free()
            b = dict(a, seed=a['seed'] + 7919 * attempt)
            make(kind, base, keys, b, neg, stem + '.raw')
            path, ext, prob = convert(stem + '.raw', stem, a['w']); os.remove(stem + '.raw')
            if not prob: break
            say(f'  {a["id"]} came out wrong ({prob})' + ('; trying once more' if not attempt else '; skipped for now'))
        if prob: skipped.append(a['id']); continue
        done[a['id']] = {'sig': sig(a), 'file': path, 'ext': ext}
        json.dump(done, open(os.path.join(CACHE, 'done.json'), 'w'))
        el = time.time() - t0; say(f'  {i + 1}/{len(todo)} made, about {round(el / (i + 1) * (len(todo) - i - 1) / 60)} min left')
    if skipped: say(f'{len(skipped)} graphics came out wrong twice and were left out (run again later to retry them): ' + ', '.join(skipped))
    if not any(a['id'] in done for a in assets): die('no graphic was made')
    # pictures the Studio did not make (tools/art/render/) stay where they are; a Studio picture with the same id takes its place
    ad = os.path.join(wt, 'site', 'art'); idx = {}
    for d, _, files in os.walk(ad):
        for f in files:
            stem, ext = os.path.splitext(os.path.relpath(os.path.join(d, f), ad).replace(os.sep, '/'))
            if '/' in stem: idx[stem] = ext[1:]
    for a in assets:
        if a['id'] not in done or not os.path.exists(done[a['id']]['file']): continue
        d = done[a['id']]; dst = os.path.join(ad, a['id'] + '.' + d['ext']); os.makedirs(os.path.dirname(dst), exist_ok=True)
        old = os.path.join(ad, a['id'] + '.' + idx.get(a['id'], d['ext']))
        if old != dst and os.path.exists(old): os.remove(old)
        shutil.copy(d['file'], dst); idx[a['id']] = d['ext']
    with open(os.path.join(ad, 'index.js'), 'w') as f:
        f.write('// site/art/index.js: GENERATED by tools/art/render/render.py and tools/art/studio-art.py. The site graphics that exist, by id.\n')
        f.write('window.SquarelessArt = ' + json.dumps(dict(sorted(idx.items())), separators=(',', ':')) + ';\n')
    sh(['git', 'add', '-A', 'site/art'], wt)
    if sh(['git', 'status', '--porcelain'], wt):
        sh(['git', '-c', 'user.name=Squareless art', '-c', 'user.email=art@localhost', 'commit', '-q', '-m', f'Site graphics made with Imagination Studio ({len(assets)})'], wt)
        sh(['git', 'fetch', '-q', 'origin', BRANCH], wt); sh(['git', 'rebase', '-q', 'origin/' + BRANCH], wt)   # the voice run may have pushed meanwhile
        sh(['git', 'push', '-q', 'origin', 'HEAD:refs/heads/' + BRANCH], wt)
        say('Pushed the new graphics to ' + BRANCH)
    if voice_run_going(): say('The voice run is still going: it deploys when it finishes, and that deploy includes these graphics.'); return
    say('Deploying...')
    sys.exit(subprocess.run(['foreman', 'deploy', 'chess-two', BRANCH]).returncode)

if __name__ == '__main__':
    mode = (sys.argv[1:] or ['check'])[0]
    if mode == 'check': check()
    elif mode == 'all': everything()
    else: die('use: studio-art.py check | all')
