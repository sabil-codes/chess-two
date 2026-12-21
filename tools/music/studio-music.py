#!/usr/bin/env python3
"""tools/music/studio-music.py: 8-bit battle music and sound effects for Squareless Chess.

  python3 studio-music.py check   2 Studio themes (if the Studio has a music job to copy) plus the 8-bit synthesizer's
                                  versions and a handful of sound effects, in ~/Desktop/squareless-music-check. No deploy.
  python3 studio-music.py all     every Studio track in tools/music/studio-music.json (resumable), next to the synthesizer
                                  versions; committed, pushed and deployed
  python3 studio-music.py synth [repo]  renders the synthesizer's music and sound effects into site/music and site/sounds
                                  (needs numpy; the branch already has them, so the Mac never has to)

The synthesizer (tools/music/chiptune.py) composes every melody itself: original, nothing quotes an existing tune. The
Studio prompts name a style only. Studio settings are copied from the newest music job already made in the Studio
(GET /api/jobs); only the prompt, length and seed change. It waits while a voice or art run is going, while the Studio
has jobs queued or running, and while its memory headroom is low: it never bypasses the Studio's checks and never
loads a model itself. Works in its own git worktree (~/code/chess-two-music). Needs git and ffmpeg (or macOS afconvert)."""
import json, os, re, shutil, subprocess, sys, time, urllib.request, urllib.error, urllib.parse, wave

URL = os.environ.get('STUDIO_URL', 'http://127.0.0.1:7870').rstrip('/')
REPO = os.path.expanduser(os.environ.get('CHESS_TWO_REPO', '~/code/chess-two'))
BRANCH = os.environ.get('MUSIC_BRANCH', 'claude/v4.6-catchup')
WT = os.path.expanduser(os.environ.get('MUSIC_WORKTREE', '~/code/chess-two-music'))
CACHE = os.path.expanduser(os.environ.get('MUSIC_CACHE', '~/ImaginationStudio-exports/squareless-music'))
CHECK_DIR = os.path.expanduser('~/Desktop/squareless-music-check')
KEY_FILE = os.path.expanduser('~/ImaginationStudio/access-key')
POLL = float(os.environ.get('MUSIC_POLL', '4'))
MIN_HEADROOM_MB = int(os.environ.get('MUSIC_MIN_HEADROOM_MB', '24000'))
PROMPT_KEYS = ['prompt', 'tags', 'style', 'caption', 'description', 'text']
NEG_KEYS = ['negative', 'negative_prompt', 'negative_tags']
LEN_KEYS = ['duration', 'seconds', 'audio_duration', 'length', 'duration_s', 'length_s']
REF_KEYS = re.compile(r'ref|reference|source|input_audio|^audio$|upload|clone|voice|melody_audio|init', re.I)
AUD = re.compile(r'\.(wav|mp3|flac|m4a|ogg|aiff?)$', re.I)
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

def running(pattern):
    r = subprocess.run(['pgrep', '-f', pattern], capture_output=True, text=True)
    return r.returncode == 0 and r.stdout.strip() != ''

def busy_reason():
    if running('sq-voices.py all'): return 'the voice run is still going'
    if running('sq-art.py all'): return 'the art run is still going'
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

# ---- the Studio's song engine, read from the Studio itself ----
def template():
    code, js = api('/api/jobs?limit=500')
    if code != 200 or not job_list(js): code, js = api('/api/jobs')
    jobs = [j for j in job_list(js) if isinstance(j, dict)]
    mus = [j for j in jobs if re.search(r'music|song|track|tune', str(j.get('kind', '')) + ' ' + str(j.get('module', '')), re.I)]
    done = [j for j in mus if str(j.get('status', '')).lower() in DONE] or mus
    done.sort(key=lambda j: str(j.get('finished_at') or j.get('updated_at') or j.get('created_at') or j.get('id')), reverse=True)
    for j in done:
        if not isinstance(j.get('params'), dict):
            c, d = api('/api/jobs/' + urllib.parse.quote(str(j.get('id'))))
            if c == 200 and isinstance(d, dict): j = d
        if isinstance(j.get('params'), dict) and j.get('kind'): return j['kind'], j['params'], j
    return None

def keys_of(p):
    pk = next((k for k in PROMPT_KEYS if isinstance(p.get(k), str)), None)
    if not pk: die('could not tell which setting of the music job holds the prompt: ' + json.dumps(p)[:800])
    nk = next((k for k in NEG_KEYS if k in p), None)
    lk = next((k for k in LEN_KEYS if isinstance(p.get(k), (int, float))), None)
    refs = [k for k in p if REF_KEYS.search(k) and k not in (pk, nk, lk)]
    return pk, nk, lk, refs

def params_for(base, keys, t, neg):
    pk, nk, lk, refs = keys
    p = {k: v for k, v in base.items() if k not in refs}            # never reference audio: every melody is new
    p[pk] = t['prompt']
    if nk: p[nk] = neg
    if lk: p[lk] = t['seconds']
    if 'lyrics' in p: p['lyrics'] = '[instrumental]'
    if 'instrumental' in p: p['instrumental'] = True
    if 'seed' in p: p['seed'] = t['seed']
    if 'title' in p: p['title'] = 'Squareless · ' + t['id']
    return p

ROUTE = None
def submit(kind, body):
    global ROUTE
    if ROUTE is None:
        code, js = api('/api/jobs', {'kind': kind, 'title': body.get('title', 'Squareless'), 'params': body}, timeout=600)
        say(f'First track: sent kind "{kind}" with {json.dumps(body)[:500]}\n  POST /api/jobs answered {code}: {str(js)[:1200]}')
        if code == 200: ROUTE = ('jobs', '/api/jobs'); return find_id(js), js
        if 'kind' not in str(js).lower(): die(f'the Studio refused the music job ({code}). Its full answer:\n{js}')
        code, spec = api('/openapi.json')
        paths = [p for p, ops in (spec.get('paths', {}) if isinstance(spec, dict) else {}).items() if 'post' in ops and re.search(r'/api/(music|song|songs|tracks?)\b', p) and '{' not in p]
        if not paths: die('the Studio refused the music job kind and lists no music endpoint in /openapi.json.')
        paths.sort(key=lambda p: (0 if re.search(r'render|takes|songs?$', p) else 1, len(p)))
        ROUTE = ('endpoint', paths[0]); say(f'The Studio makes music through POST {paths[0]}')
    if ROUTE[0] == 'jobs': code, js = api('/api/jobs', {'kind': kind, 'title': body.get('title', 'Squareless'), 'params': body}, timeout=600)
    else:
        code, js = api(ROUTE[1], body, timeout=900)
        if not getattr(submit, 'shown', False): submit.shown = True; say(f'  POST {ROUTE[1]} answered {code}: {str(js)[:1200]}')
    if code != 200: die(f'the Studio refused a track ({code}). Its full answer:\n{js if isinstance(js, str) else json.dumps(js, indent=1)}'[:4000])
    return find_id(js), js

def find_id(js):
    if isinstance(js, dict):
        for k in ('job_id', 'id', 'take_id', 'song_id'):
            if isinstance(js.get(k), (str, int)): return js[k]
        for k in ('job', 'data', 'result'):
            if isinstance(js.get(k), dict):
                r = find_id(js[k])
                if r is not None: return r
    return None

def outputs(js):
    out = []
    def walk(x):
        if isinstance(x, str) and AUD.search(x): out.append(x)
        elif isinstance(x, dict): [walk(v) for k, v in x.items() if k != 'params']
        elif isinstance(x, list): [walk(v) for v in x]
    walk(js); return out

def fetch(path, dest):
    for cand in (path, os.path.expanduser('~/ImaginationStudio/' + path.lstrip('/'))):
        if os.path.isabs(cand) and os.path.exists(cand): shutil.copy(cand, dest); return True
    rel = re.sub(r'^.*?/ImaginationStudio/', '', path).lstrip('/')
    for p in ('/files/' + rel, '/files/' + path.lstrip('/')):
        code, data = api(urllib.parse.quote(p), raw=True, timeout=300)
        if code == 200 and len(data) > 1000: open(dest, 'wb').write(data); return True
    return False

def make(kind, base, keys, t, neg, dest):
    t0 = time.time()
    jid, js = submit(kind, params_for(base, keys, t, neg))
    while not outputs(js):
        st = str(js.get('status') or js.get('state') or '').lower() if isinstance(js, dict) else ''
        if st in BAD: die(f'the track {t["id"]} ended as {st}: {str(js)[:600]}')
        if jid is None: die(f'the Studio answered a track with neither audio nor an id: {str(js)[:600]}')
        time.sleep(POLL)
        code, js2 = api('/api/jobs/' + urllib.parse.quote(str(jid)))
        if code != 200 and ROUTE and ROUTE[0] == 'endpoint': code, js2 = api(ROUTE[1].rstrip('/') + '/' + urllib.parse.quote(str(jid)))
        if code != 200: die(f'could not read music job {jid} ({code}): {str(js2)[:300]}')
        js = js2
    if not fetch(outputs(js)[0], dest): die(f'music job {jid} finished but its audio could not be found: {str(js)[:400]}')
    return round(time.time() - t0, 1)

# ---- audio files ----
FF = shutil.which('ffmpeg')
def encode(src, dst_noext, loudnorm=True):
    """-> (path, ext, seconds)"""
    if FF:
        dst = dst_noext + '.mp3'
        af = ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11'] if loudnorm else []
        r = subprocess.run([FF, '-v', 'error', '-y', '-i', src, *af, '-ac', '1', '-ar', '44100', '-b:a', '96k', dst], capture_output=True)
        if r.returncode: die('ffmpeg: ' + r.stderr.decode()[:300])
    else:
        dst = dst_noext + '.m4a'
        r = subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-c', '1', '-b', '96000', src, dst], capture_output=True)
        if r.returncode: die('afconvert: ' + r.stderr.decode()[:300])
    return dst, os.path.splitext(dst)[1][1:], seconds_of(dst)

def seconds_of(path):
    if FF:
        r = subprocess.run([FF.replace('ffmpeg', 'ffprobe') if shutil.which('ffprobe') else 'ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True)
        try: return float(r.stdout.strip())
        except ValueError: return 0.0
    r = subprocess.run(['afinfo', path], capture_output=True, text=True)
    m = re.search(r'estimated duration: ([\d.]+)', r.stdout)
    return float(m.group(1)) if m else 0.0

def write_wav(path, samples, sr=44100):
    import numpy as np
    pcm = (np.clip(samples, -1, 1) * 32767).astype('<i2').tobytes()
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm)

def manifest(root):
    """site/music/index.js and site/sounds/index.js, from the files that exist"""
    mus = {}
    meta = {}
    try: meta = json.load(open(os.path.join(root, 'site', 'music', 'tracks.json')))
    except Exception: pass
    points = {}                                                # where each Studio track loops, and its level (tools/music/loops.py)
    try: points = json.load(open(os.path.join(root, 'site', 'music', 'studio-loops.json')))
    except Exception: pass
    for f in sorted(os.listdir(os.path.join(root, 'site', 'music'))):
        m = re.match(r'^([a-z0-9-]+?)(\.studio)?\.(mp3|m4a)$', f)
        if not m: continue
        tid, studio, ext = m.groups(); e = mus.setdefault(tid, {})
        e['studio' if studio else 'synth'] = ext
        if not studio and tid in meta: e['loop'] = meta[tid]
        if studio and tid in points: e['points'] = points[tid]
    with open(os.path.join(root, 'site', 'music', 'index.js'), 'w') as f:
        f.write('// site/music/index.js: GENERATED by tools/music/studio-music.py. The music files that exist: synth = the 8-bit\n')
        f.write('// synthesizer version (tools/music/chiptune.py, loop = its exact loop length in seconds), studio = the Imagination Studio version\n')
        f.write('// (points = where it loops, in seconds, and how loud to play it: tools/music/loops.py).\n')
        f.write('window.SquarelessMusicTracks = ' + json.dumps(mus, separators=(',', ':')) + ';\n')
    snd = {}
    for f in sorted(os.listdir(os.path.join(root, 'site', 'sounds'))):
        m = re.match(r'^([a-z0-9-]+)\.(mp3|m4a)$', f)
        if m: snd[m.group(1)] = m.group(2)
    with open(os.path.join(root, 'site', 'sounds', 'index.js'), 'w') as f:
        f.write('// site/sounds/index.js: GENERATED by tools/music/studio-music.py. The 8-bit sound effect files that exist (site/sfx.js plays them).\n')
        f.write('window.SquarelessSounds = ' + json.dumps(snd, separators=(',', ':')) + ';\n')
    return mus, snd

def synth(root):
    """the synthesizer's versions of every track and sound effect"""
    sys.path.insert(0, os.path.join(root, 'tools', 'music'))
    import chiptune as C
    md, sd = os.path.join(root, 'site', 'music'), os.path.join(root, 'site', 'sounds')
    os.makedirs(md, exist_ok=True); os.makedirs(sd, exist_ok=True)
    tmp = os.path.join(CACHE, 'synth-wav'); os.makedirs(tmp, exist_ok=True)
    loops = {}
    for t in C.TRACKS:
        s, loop, _ = C.render_track(t)
        w = os.path.join(tmp, t['id'] + '.wav'); write_wav(w, s)
        path, ext, secs = encode(w, os.path.join(md, t['id']), loudnorm=False)
        loops[t['id']] = round(loop, 4)
        say(f'  music {t["id"]}: {round(secs, 1)} s' + (f', loops every {round(loop, 2)} s' if loop else ''))
    json.dump(loops, open(os.path.join(md, 'tracks.json'), 'w'), indent=1)
    for n in C.SFX:
        w = os.path.join(tmp, n + '.wav'); write_wav(w, C.render_sfx(n))
        encode(w, os.path.join(sd, n), loudnorm=False)
    say(f'  {len(C.SFX)} sound effects')
    return manifest(root)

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

STUDIO_MIN_S, STUDIO_MAX_S = 10, 300   # the Studio makes songs 10 to 300 seconds long (its own 400 answer, Dec 21)
def track_list(wt):
    j = json.load(open(os.path.join(wt, 'tools', 'music', 'studio-music.json')))
    # the short jingles (victory, defeat, draw) stay 8-bit synthesizer only: a 10-second song is not a jingle
    return [dict(t, seconds=min(STUDIO_MAX_S, t['seconds'])) for t in j['tracks'] if t['seconds'] >= STUDIO_MIN_S], j['negative']

def check():
    say(f'Imagination Studio at {URL}')
    wt = worktree(); tracks, neg = track_list(wt)
    shutil.rmtree(CHECK_DIR, ignore_errors=True); os.makedirs(CHECK_DIR)
    rep = [f'Squareless music check, {time.strftime("%Y-%m-%d %H:%M")}', '']
    for tid in ('boss-magnum', 'battle-normal', 'victory'):
        for ext in ('mp3', 'm4a'):
            f = os.path.join(wt, 'site', 'music', f'{tid}.{ext}')
            if os.path.exists(f): shutil.copy(f, os.path.join(CHECK_DIR, f'{tid}-8bit-synth.{ext}')); rep.append(f'{tid}-8bit-synth.{ext}: the synthesizer version')
    for n in ('capture', 'check', 'checkmate', 'levelup', 'intro', 'coin'):
        for ext in ('mp3', 'm4a'):
            f = os.path.join(wt, 'site', 'sounds', f'{n}.{ext}')
            if os.path.exists(f): shutil.copy(f, os.path.join(CHECK_DIR, f'sfx-{n}.{ext}'))
    rep.append('sfx-*.mp3: sound effects (capture, check, checkmate, level up, battle start, coin)')
    wait_free()
    tpl = template()
    if not tpl:
        rep.append('\nThe Studio has no music job to copy settings from, so this made no Studio tracks. Make one song in the Studio\'s music tab to add Studio versions; the synthesizer versions are already on the site branch.')
    else:
        kind, base, job = tpl; keys = keys_of(base)
        say(f'Music settings, copied from job {job.get("id")} (kind "{kind}"): {json.dumps(base)[:600]}')
        say(f'Prompt goes in "{keys[0]}"' + (f', length in "{keys[2]}"' if keys[2] else ', no length setting') + (f'; left out (reference audio): {keys[3]}' if keys[3] else ''))
        for t in [x for x in tracks if x['id'] in ('boss-magnum', 'battle-normal')]:
            raw = os.path.join(CHECK_DIR, t['id'] + '.raw')
            took = make(kind, base, keys, t, neg, raw)
            path, ext, secs = encode(raw, os.path.join(CHECK_DIR, t['id'] + '-studio')); os.remove(raw)
            rep.append(f'{os.path.basename(path)}: the Studio version, {round(secs, 1)} s, took {took} s\n  prompt: {t["prompt"]}')
    open(os.path.join(CHECK_DIR, 'report.txt'), 'w').write('\n'.join(rep) + '\n')
    say('\n'.join(rep)); say(f'\nListen in {CHECK_DIR}. Nothing was deployed.')
    if sys.platform == 'darwin' and not os.environ.get('OVERNIGHT'): subprocess.run(['open', CHECK_DIR])

def everything():
    wt = worktree(); tracks, neg = track_list(wt)
    wait_free()
    tpl = template()
    if not tpl:
        say('The Studio has no music job to copy settings from: the site keeps the 8-bit synthesizer music, which is already on the branch. Make one song in the Studio\'s music tab to add Studio versions.')
        return
    kind, base, job = tpl; keys = keys_of(base)
    raw = os.path.join(CACHE, 'studio'); os.makedirs(raw, exist_ok=True)
    sig = lambda t: json.dumps(params_for(base, keys, t, neg), sort_keys=True)
    done = {}
    try: done = json.load(open(os.path.join(CACHE, 'done.json')))
    except Exception: pass
    todo = [t for t in tracks if done.get(t['id'], {}).get('sig') != sig(t) or not os.path.exists(done[t['id']]['file'])]
    say(f'{len(tracks)} Studio tracks, {len(tracks) - len(todo)} already made, {len(todo)} to make')
    skipped = []
    for i, t in enumerate(todo):
        wait_free()
        stem = os.path.join(raw, t['id'])
        try: make(kind, base, keys, t, neg, stem + '.raw')
        except SystemExit:   # one refused or lost track no longer stops the rest; the made ones still get pushed
            say(f'  {t["id"]}: the Studio could not make it (above); skipped, the site keeps its 8-bit version'); skipped.append(t['id']); continue
        path, ext, secs = encode(stem + '.raw', stem); os.remove(stem + '.raw')
        if secs < min(4, t['seconds'] * .5): say(f'  {t["id"]} came out only {round(secs, 1)} s long; skipped'); skipped.append(t['id']); continue
        done[t['id']] = {'sig': sig(t), 'file': path, 'ext': ext}
        json.dump(done, open(os.path.join(CACHE, 'done.json'), 'w'))
        say(f'  {i + 1}/{len(todo)} made: {t["id"]}, {round(secs, 1)} s')
    md = os.path.join(wt, 'site', 'music')
    for f in os.listdir(md):
        if '.studio.' in f: os.remove(os.path.join(md, f))
    for t in tracks:
        d = done.get(t['id'])
        if d and os.path.exists(d['file']): shutil.copy(d['file'], os.path.join(md, f'{t["id"]}.studio.{d["ext"]}'))
    # new songs need new loop points and levels (tools/music/loops.py, needs numpy). Without numpy the old points of the songs
    # made again are dropped, and those songs play whole, one version after the other
    lp = os.path.join(md, 'studio-loops.json')
    if todo and subprocess.run([sys.executable, os.path.join(wt, 'tools', 'music', 'loops.py'), wt]).returncode:
        try: pts = json.load(open(lp))
        except Exception: pts = {}
        json.dump({k: v for k, v in pts.items() if k not in [t['id'] for t in todo]}, open(lp, 'w'), indent=1)
        say('  numpy is missing, so the new songs have no loop points yet: run tools/music/loops.py where it is installed')
    manifest(wt)
    sh(['git', 'add', '-A', 'site/music', 'site/sounds'], wt)
    if not sh(['git', 'status', '--porcelain'], wt): say('Nothing new to push.'); return
    sh(['git', '-c', 'user.name=Squareless music', '-c', 'user.email=music@localhost', 'commit', '-q', '-m', f'Music made with Imagination Studio ({len(done)} tracks)'], wt)
    sh(['git', 'fetch', '-q', 'origin', BRANCH], wt); sh(['git', 'rebase', '-q', 'origin/' + BRANCH], wt)
    sh(['git', 'push', '-q', 'origin', 'HEAD:refs/heads/' + BRANCH], wt)
    say('Pushed the Studio music to ' + BRANCH + (f'; {len(skipped)} skipped: ' + ', '.join(skipped) if skipped else ''))
    if running('sq-voices.py all') or running('sq-art.py all'): say('Another run is still going: it deploys when it finishes, and that deploy includes this music.'); return
    say('Deploying...')
    sys.exit(subprocess.run(['foreman', 'deploy', 'chess-two', BRANCH]).returncode)

if __name__ == '__main__':
    mode = (sys.argv[1:] or ['check'])[0]
    if mode == 'check': check()
    elif mode == 'all': everything()
    elif mode == 'synth': synth(os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')))
    else: die('use: studio-music.py check | all | synth [repo]')
