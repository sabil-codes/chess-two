#!/usr/bin/env python3
"""tools/voices/studio.py: records every line the Squareless Chess characters speak through Imagination Studio
(the voice module, through the Studio's own job queue), then puts them on the site and deploys. Runs on the Mac.

  python3 studio.py check   memory headroom, the voice job format, 4 sample lines in ~/Desktop/squareless-voice-check
  python3 studio.py all     every line (resumable: lines already recorded are kept), checked, committed, deployed

How it works, so nothing is guessed: it reads an earlier finished voice job from the Studio (GET /api/jobs) and
reuses its kind and params, changing only the text and each character's voice settings (tools/voices/studio-voices.json,
one editable entry per character). Reference audio is always left out: every voice is made up, never a copy of a
real person. Jobs go through POST /api/jobs and are polled at GET /api/jobs/<id>; the queue paces them (its memory
and heat checks are never bypassed). It works in its own git worktree (~/code/chess-two-voices), so the live
checkout and the running site are untouched until the usual foreman deploy at the end.
Standard library only. Needs git, node, and ffmpeg (or macOS afconvert)."""
import json, os, re, shutil, subprocess, sys, time, urllib.request, urllib.error

URL = os.environ.get('STUDIO_URL', 'http://127.0.0.1:7870').rstrip('/')
REPO = os.path.expanduser(os.environ.get('CHESS_TWO_REPO', '~/code/chess-two'))
BRANCH = os.environ.get('VOICE_BRANCH', 'claude/v4.6-catchup')
WT = os.path.expanduser(os.environ.get('VOICE_WORKTREE', '~/code/chess-two-voices'))
CACHE = os.path.expanduser(os.environ.get('VOICE_CACHE', '~/ImaginationStudio-exports/squareless-voices'))
CHECK_DIR = os.path.expanduser('~/Desktop/squareless-voice-check')
KEY_FILE = os.path.expanduser('~/ImaginationStudio/access-key')
BATCH = int(os.environ.get('VOICE_BATCH', '6'))
POLL = float(os.environ.get('VOICE_POLL', '3'))
TEXT_KEYS = ['text', 'script', 'prompt', 'line', 'input', 'content', 'transcript']
DESC_KEYS = ['voice_prompt', 'voice_description', 'speaker_description', 'description', 'instructions', 'instruct', 'style', 'caption']
SEED_KEYS = ['seed', 'speaker_seed', 'voice_seed']
REF_KEYS = re.compile(r'ref|clone|speaker_wav|prompt_audio|audio_prompt|sample|upload', re.I)
AUDIO = re.compile(r'\.(wav|mp3|flac|ogg|m4a)$', re.I)

def die(msg): print('\nSTOPPED: ' + msg, file=sys.stderr); sys.exit(1)
def say(msg): print(msg, flush=True)

# ---- the Studio's HTTP API ----
def api(path, body=None, method=None, raw=False, timeout=60):
    req = urllib.request.Request(URL + path, data=json.dumps(body).encode() if body is not None else None, method=method or ('POST' if body is not None else 'GET'))
    req.add_header('content-type', 'application/json')
    if os.path.exists(KEY_FILE): req.add_header('X-Studio-Key', open(KEY_FILE).read().strip())
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r: data = r.read()
    except urllib.error.HTTPError as e: return e.code, e.read()[:500].decode('utf8', 'replace')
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

def template():
    """kind and params of the newest finished voice job, read from the Studio itself"""
    for q in ('/api/jobs?limit=500', '/api/jobs'):
        code, js = api(q)
        if code == 200 and job_list(js): break
    jobs = [j for j in job_list(js) if isinstance(j, dict)]
    def full(j):
        if isinstance(j.get('params'), dict): return j
        code, d = api('/api/jobs/' + str(j.get('id')))
        return d if code == 200 and isinstance(d, dict) else j
    voice = [j for j in jobs if re.search(r'voice|tts|speech', str(j.get('kind', '')) + str(j.get('module', '')), re.I)]
    done = [j for j in voice if str(j.get('status', '')).lower() in ('done', 'finished', 'complete', 'completed')] or voice
    done.sort(key=lambda j: str(j.get('finished_at') or j.get('updated_at') or j.get('created_at') or j.get('id')), reverse=True)
    for j in done:
        j = full(j)
        if isinstance(j.get('params'), dict) and j.get('kind'): return j['kind'], j['params'], j
    tried = {}
    for p in ('/api/kinds', '/api/modules', '/api/schema', '/api/jobs/kinds', '/api/voice/schema'):
        code, d = api(p); tried[p] = code if code != 200 else (str(d)[:300])
    die('found no finished voice job in the Studio to copy the format from. Make one short line in the Studio\'s voice tab, '
        'then run this again.\nWhat the Studio answered: ' + json.dumps(tried, indent=1))

MCP_FILE = os.path.expanduser('~/ImaginationStudio/mcp/studio-mcp.py')
def submit_kinds(stored):
    """the job kinds to try when queueing a voice line, best first: what the Studio's own MCP queue_voice tool sends
    (read from its source on disk), what the Studio's API lists, then the stored job's kind"""
    found, notes = [], []
    if os.path.exists(MCP_FILE):
        src = open(MCP_FILE, encoding='utf8', errors='replace').read()
        m = re.search(r'def\s+queue_voice\b[\s\S]*?(?=\n(?:async\s+)?def\s|\Z)', src)
        body = m.group(0) if m else ''
        notes.append('studio-mcp.py queue_voice:\n' + '\n'.join('    ' + l for l in body.splitlines()[:60]) if body else 'studio-mcp.py has no queue_voice')
        for k in re.findall(r'''["']kind["']\s*[:=]\s*["']([\w.-]+)["']|kind\s*=\s*["']([\w.-]+)["']''', body):
            k = k[0] or k[1]
            if k not in found: found.append(k)
        for k in re.findall(r'''["']([a-z][\w.-]*(?:voice|tts|speech|say|line)[\w.-]*)["']''', body, re.I):   # e.g. a helper called with the kind
            if k not in found and '/' not in k: found.append(k)
        for k in re.findall(r'''["']kind["']\s*:\s*["']([\w.-]*(?:voice|tts|speech|say|line)[\w.-]*)["']''', src, re.I):
            if k not in found: found.append(k)
    else: notes.append(f'no {MCP_FILE} on disk')
    for p in ('/api/kinds', '/api/job-kinds', '/api/jobs/kinds', '/openapi.json', '/api'):
        code, d = api(p)
        if code == 200:
            notes.append(f'{p}: {str(d)[:400]}')
            for k in re.findall(r'["\']?([\w.-]*(?:voice|tts|speech)[\w.-]*)["\']?', json.dumps(d) if not isinstance(d, str) else d, re.I):
                if k and '/' not in k and k not in found and len(k) < 40: found.append(k)
    for k in [stored, 'voice_line', 'voice-line', 'tts', 'speech', 'voice.line', 'say']:
        if k not in found: found.append(k)
    return found, notes

TAGGED = False
def keys_of(params):
    global TAGGED
    tk = next((k for k in TEXT_KEYS if isinstance(params.get(k), str)), None)
    if not tk:
        s = [(len(v), k) for k, v in params.items() if isinstance(v, str)]
        tk = max(s)[1] if s else None
    if not tk: die('could not tell which setting of the voice job holds the words: ' + json.dumps(params)[:600])
    dk = next((k for k in DESC_KEYS if k in params and k != tk), None)
    sk = next((k for k in SEED_KEYS if k in params), None)
    refs = [k for k in params if REF_KEYS.search(k) and k not in (tk, dk, sk)]
    TAGGED = bool(re.match(r'\s*\[[^\]]+\]', params.get(tk, '')))
    return tk, dk, sk, refs

def params_for(base, keys, who, text, vmap):
    tk, dk, sk, refs = keys
    p = {k: v for k, v in base.items() if k not in refs}        # never any reference audio: no voice copying
    v = vmap.get(who) or vmap['_default']
    # the Studio's voice takes its delivery from a [bracket tag] at the start of the words (as in its own jobs)
    tags = v.get('tags') if TAGGED else None
    p[tk] = (f'[{tags}] ' if tags else '') + text
    if 'title' in p and tk != 'title': p['title'] = f'Squareless · {v.get("name", who)}'
    if dk: p[dk] = v['description']
    if sk: p[sk] = v['seed']
    p.update(v.get('params', {}))
    for k in list(p):
        if REF_KEYS.search(k) and k not in (tk, dk, sk): p.pop(k)
    return p

def outputs(js):
    out = []
    def walk(x):
        if isinstance(x, str) and AUDIO.search(x): out.append(x)
        elif isinstance(x, dict): [walk(v) for v in x.values()]
        elif isinstance(x, list): [walk(v) for v in x]
    walk({k: v for k, v in js.items() if k not in ('params',)}) if isinstance(js, dict) else None
    return out

def fetch_audio(path, dest):
    for cand in (path, os.path.expanduser('~/ImaginationStudio/' + path.lstrip('/'))):
        if os.path.isabs(cand) and os.path.exists(cand): shutil.copy(cand, dest); return True
    rel = re.sub(r'^.*?/ImaginationStudio/', '', path).lstrip('/')
    for p in ('/files/' + rel, '/files/' + path.lstrip('/')):
        code, data = api(urllib.parse.quote(p), raw=True, timeout=120)
        if code == 200 and len(data) > 1000: open(dest, 'wb').write(data); return True
    return False

# ---- the Studio's own voice endpoints (POST /api/voice/takes), read from its /openapi.json ----
SPEC = None
def openapi():
    global SPEC
    if SPEC is None:
        code, d = api('/openapi.json')
        SPEC = d if code == 200 and isinstance(d, dict) else {}
        if SPEC:
            os.makedirs(os.path.expanduser('~/Desktop'), exist_ok=True)
            json.dump(SPEC, open(os.path.expanduser('~/Desktop/studio-openapi.json'), 'w'), indent=1)
    return SPEC

def resolve(x, depth=0):
    if depth > 8: return x
    if isinstance(x, dict):
        if '$ref' in x:
            node = SPEC
            for part in x['$ref'].lstrip('#/').split('/'): node = node.get(part, {})
            return resolve(node, depth + 1)
        return {k: resolve(v, depth + 1) for k, v in x.items()}
    if isinstance(x, list): return [resolve(v, depth + 1) for v in x]
    return x

def body_schema(path, method='post'):
    op = (openapi().get('paths', {}).get(path) or {}).get(method)
    if not op: return None
    rb = op.get('requestBody', {}).get('content', {})
    sch = resolve(next(iter(rb.values()), {}).get('schema', {})) if rb else {}
    if 'allOf' in sch: sch = {'properties': {k: v for a in sch['allOf'] for k, v in a.get('properties', {}).items()}, 'required': [r for a in sch['allOf'] for r in a.get('required', [])]}
    return {'properties': sch.get('properties', {}), 'required': sch.get('required', []), 'params': [p.get('name') for p in op.get('parameters', [])]}

def take_body(sch, base, keys, vmap, who, text):
    """the body for POST /api/voice/takes: our words and voice settings, under the names the Studio's schema uses"""
    want = params_for(base, keys, who, text, vmap)
    props, out = sch['properties'], {}
    if not props: return want   # the endpoint reads a raw JSON body: send what the Studio's own voice jobs hold
    tk = next((k for k in ('text', 'line', 'script', 'prompt', 'input', 'content') if k in props), None)
    if tk: out[tk] = want[keys[0]]
    for k, v in want.items():
        if k in props and k not in out: out[k] = v
    missing = [r for r in sch['required'] if r not in out]
    if missing or not tk:
        die('the Studio\'s voice endpoint needs settings this script does not know how to fill: ' + ', '.join(missing or ['(no field for the words)'])
            + '\nIts request format (also saved to ~/Desktop/studio-openapi.json):\n' + json.dumps(sch, indent=1)[:3000])
    return out

def find_id(js):
    if isinstance(js, dict):
        for k in ('take_id', 'id', 'job_id'):
            if isinstance(js.get(k), (str, int)): return js[k]
        for k in ('take', 'job', 'data', 'result'):
            if isinstance(js.get(k), dict):
                r = find_id(js[k])
                if r is not None: return r
    return None

def run_takes(sch, base, keys, vmap, items):
    run_takes.shown = getattr(run_takes, 'shown', False)
    """items: [(who, text, dest)] -> [(dest, seconds)] through POST /api/voice/takes, polling GET /api/voice/takes/<id>"""
    jobs = []
    for who, text, dest in items:
        body = take_body(sch, base, keys, vmap, who, text)
        code, js = api('/api/voice/takes', body, timeout=600)
        if not jobs and not run_takes.shown:
            run_takes.shown = True
            say(f'First voice take: sent {json.dumps(body)[:400]}\n  the Studio answered {code}: {json.dumps(js) if not isinstance(js, str) else js}'[:1500])
        if code != 200: die(f'the Studio refused a voice take ({code}). Its full answer:\n{json.dumps(js, indent=1) if not isinstance(js, str) else js}'[:4000])
        jobs.append((js, who, dest, time.time()))
    res = []
    for js, who, dest, t0 in jobs:
        tid = find_id(js)
        while not outputs(js):
            st = str(js.get('status') or js.get('state') or '').lower() if isinstance(js, dict) else ''
            if st in ('failed', 'error', 'cancelled', 'canceled'): die(f'the voice take for {who} ended as {st}: {str(js)[:400]}')
            if tid is None: die(f'the Studio answered a voice take with neither audio nor an id: {str(js)[:600]}')
            time.sleep(POLL)
            code, js2 = api(f'/api/voice/takes/{urllib.parse.quote(str(tid))}')
            if code != 200: code, js2 = api(f'/api/jobs/{urllib.parse.quote(str(tid))}')   # a take may be a queued job
            if code != 200: die(f'could not read voice take {tid} ({code}): {str(js2)[:300]}')
            js = js2
        if not fetch_audio(outputs(js)[0], dest): die(f'voice take {tid} for {who} finished but its audio could not be found: {str(js)[:400]}')
        res.append((dest, round(time.time() - t0, 1)))
    return res

def voice_route(kind):
    """('takes', schema) when the Studio has POST /api/voice/takes, else ('jobs', kinds)"""
    sch = body_schema('/api/voice/takes')
    if sch is not None:
        say('The Studio records voice through POST /api/voice/takes. Its request format: ' + json.dumps(sch)[:1500])
        sheet = body_schema('/api/voice/sheet')
        if sheet is not None: say('(POST /api/voice/sheet, for casting voices, takes: ' + json.dumps(sheet)[:600] + ')')
        return 'takes', sch
    kinds, notes = submit_kinds(kind)
    for n in notes: say(n)
    return 'jobs', kinds

def record(route, base, keys, vmap, items, title):
    return run_takes(route[1], base, keys, vmap, items) if route[0] == 'takes' else run_batch(route[1], base, keys, vmap, items, title)

KIND = None
def run_batch(kinds, base, keys, vmap, items, title):
    """items: [(who, text, dest)] -> [(dest, seconds)]; queues all, waits for each. The first time, tries each
    candidate job kind until the Studio accepts one, and keeps that one."""
    global KIND
    jobs = []
    for who, text, dest in items:
        body = lambda k: {'kind': k, 'title': f'{title}: {who}', 'params': params_for(base, keys, who, text, vmap)}
        tried = []
        for k in ([KIND] if KIND else kinds):
            code, js = api('/api/jobs', body(k))
            jid = js.get('id') if isinstance(js, dict) else None
            if code == 200 and jid is not None:
                if not KIND: KIND = k; say(f'The Studio takes voice lines as job kind "{k}"')
                break
            tried.append(f'{k}: {code} {str(js)[:150]}')
            if KIND or 'kind' not in str(js).lower(): die('the Studio refused a voice job: ' + tried[-1])
        else: die('the Studio refused every job kind tried:\n  ' + '\n  '.join(tried))
        jobs.append((jid, who, text, dest, time.time()))
    res = []
    for jid, who, text, dest, t0 in jobs:
        while True:
            code, js = api(f'/api/jobs/{jid}')
            st = str(js.get('status', '')).lower() if isinstance(js, dict) else ''
            if st in ('done', 'finished', 'complete', 'completed'): break
            if st in ('failed', 'error', 'cancelled', 'canceled'): die(f'voice job {jid} for {who} ended as {st}: {str(js.get("error") or js)[:400]}')
            time.sleep(POLL)
        outs = outputs(js)
        if not outs or not fetch_audio(outs[0], dest): die(f'voice job {jid} finished but its audio could not be found: {str(js)[:400]}')
        res.append((dest, round(time.time() - t0, 1)))
    return res

# ---- audio ----
FF = shutil.which('ffmpeg')
def convert(src, dst_noext):
    """-> (path, ext, seconds, problem)"""
    if FF:
        dst = dst_noext + '.mp3'
        r = subprocess.run([FF, '-v', 'error', '-y', '-i', src, '-af', 'loudnorm=I=-16:TP=-1.5', '-ac', '1', '-ar', '24000', '-b:a', '48k', dst], capture_output=True)
        if r.returncode: return dst, 'mp3', 0, 'ffmpeg: ' + r.stderr.decode()[:200]
        vd = subprocess.run([FF, '-hide_banner', '-i', dst, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
        mean = re.search(r'mean_volume: (-?[\d.]+)', vd); dur = re.search(r'Duration: (\d+):(\d+):([\d.]+)', vd)
        secs = int(dur.group(1)) * 3600 + int(dur.group(2)) * 60 + float(dur.group(3)) if dur else 0
        return dst, 'mp3', secs, ('silent' if mean and float(mean.group(1)) < -45 else None)
    dst = dst_noext + '.m4a'
    r = subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', '-c', '1', src, dst], capture_output=True)
    if r.returncode: return dst, 'm4a', 0, 'afconvert: ' + r.stderr.decode()[:200]
    info = subprocess.run(['afinfo', dst], capture_output=True, text=True).stdout
    m = re.search(r'estimated duration: ([\d.]+)', info)
    return dst, 'm4a', float(m.group(1)) if m else 0, None

def length_problem(secs, text):
    w = max(1, len(text.split()))
    return None if w * .12 <= secs <= w * 1.2 + 6 else f'{secs:.1f} s for {w} words'

# ---- the repo ----
def sh(cmd, cwd=None, check=True):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if check and r.returncode: die(' '.join(cmd) + ' failed: ' + (r.stderr or r.stdout)[-800:])
    return r.stdout.strip()

def worktree():
    if not os.path.isdir(os.path.join(REPO, '.git')) and not os.path.isfile(os.path.join(REPO, '.git')): die(f'{REPO} is not the chess-two checkout (set CHESS_TWO_REPO)')
    sh(['git', 'fetch', '-q', 'origin', BRANCH], REPO)
    if not os.path.isdir(WT): sh(['git', 'worktree', 'add', '--detach', WT, 'origin/' + BRANCH], REPO)
    else:
        sh(['git', 'fetch', '-q', 'origin', BRANCH], WT)
        sh(['git', 'checkout', '-q', '--detach', 'origin/' + BRANCH], WT)
        sh(['git', 'reset', '-q', '--hard', 'origin/' + BRANCH], WT)   # this worktree is the script's own
    return WT

def lines_in(wt):
    out = os.path.join(CACHE, 'lines.json'); os.makedirs(CACHE, exist_ok=True)
    sh(['node', os.path.join(wt, 'tools', 'voices', 'collect.mjs'), out], wt)
    return json.load(open(out))

def voice_map(wt):
    return json.load(open(os.path.join(wt, 'tools', 'voices', 'studio-voices.json')))['voices']

# ---- the two modes ----
def check():
    say(f'Imagination Studio at {URL}')
    code, mem = api('/api/memory')
    say('Memory: ' + (json.dumps(mem)[:600] if code == 200 else f'(no /api/memory answer: {code})'))
    kind, base, job = template()
    keys = keys_of(base)
    say(f'Voice settings, copied from job {job.get("id")}: params {json.dumps(base)[:500]}')
    route = voice_route(kind)
    say(f'Words go in "{keys[0]}"' + (' after a [style tag]' if TAGGED else '') + '; each character\'s voice from ' + ' and '.join(x for x in [f'"{keys[1]}"' if keys[1] else '', f'"{keys[2]}"' if keys[2] else '', 'its [style tag]' if TAGGED else ''] if x) + (f'; left out (reference audio): {keys[3]}' if keys[3] else ''))
    if not keys[1] and not keys[2] and not TAGGED: say('WARNING: this voice job has no setting for which voice to use, so every character may sound the same. Add one under "params" in tools/voices/studio-voices.json.')
    wt = worktree(); vmap = voice_map(wt); lines = lines_in(wt)
    pick = []
    for who in ('magnum', 'checkcaru', 'story-anderssen', 'narrator'):
        l = next((x for x in lines if x['who'] == who), None)
        if l: pick.append(l)
    shutil.rmtree(CHECK_DIR, ignore_errors=True); os.makedirs(CHECK_DIR)
    t0 = time.time()
    got = record(route, base, keys, vmap, [(l['who'], l['text'], os.path.join(CHECK_DIR, l['who'] + '.raw')) for l in pick], 'Squareless check')
    rep = [f'Imagination Studio voice check, {time.strftime("%Y-%m-%d %H:%M")}', f'route: ' + (route[0] if route[0] == 'takes' else f'jobs, kind {KIND}'), f'words in: {keys[0]}, voice in: {keys[1]} {keys[2] or ""}', '']
    for (dest, secs_wait), l in zip(got, pick):
        path, ext, secs, prob = convert(dest, os.path.join(CHECK_DIR, l['who']))
        prob = prob or length_problem(secs, l['text'])
        os.remove(dest)
        rep.append(f'{l["who"]}: {os.path.basename(path)}, {secs:.1f} s long, took {secs_wait} s{", PROBLEM: " + prob if prob else ""}\n  "{l["text"]}"\n  params: {json.dumps(params_for(base, keys, l["who"], "…", vmap))[:400]}')
    open(os.path.join(CHECK_DIR, 'report.txt'), 'w').write('\n'.join(rep) + '\n')
    say('\n'.join(rep)); say(f'\nListen in {CHECK_DIR} ({round(time.time() - t0)} s). Nothing was deployed.')
    if sys.platform == 'darwin': subprocess.run(['open', CHECK_DIR])

def everything():
    kind, base, job = template(); keys = keys_of(base); route = voice_route(kind)
    wt = worktree(); vmap = voice_map(wt); lines = lines_in(wt)
    raw = os.path.join(CACHE, 'audio'); os.makedirs(raw, exist_ok=True)
    sig = lambda l: json.dumps(params_for(base, keys, l['who'], l['text'], vmap), sort_keys=True)
    done = {}
    try: done = json.load(open(os.path.join(CACHE, 'done.json')))
    except Exception: pass
    todo = [l for l in lines if done.get(l['key'], {}).get('sig') != sig(l) or not os.path.exists(done[l['key']]['file'])]
    say(f'{len(lines)} lines, {len(lines) - len(todo)} already recorded, {len(todo)} to record, {BATCH} at a time through the queue')
    kept = []
    t0 = time.time()
    for i in range(0, len(todo), BATCH):
        part = todo[i:i + BATCH]
        got = record(route, base, keys, vmap, [(l['who'], l['text'], os.path.join(raw, l['key'] + '.raw')) for l in part], 'Squareless voices')
        for (dest, _), l in zip(got, part):
            path, ext, secs, prob = convert(dest, os.path.join(raw, l['key']))
            os.remove(dest)
            prob = prob or length_problem(secs, l['text'])
            if prob:   # one more try; if that is wrong too, the line keeps the recording the site already has
                say(f'  {l["who"]} "{l["text"]}" came out wrong ({prob}); trying once more')
                (d2, _), = record(route, base, keys, vmap, [(l['who'], l['text'], os.path.join(raw, l['key'] + '.raw'))], 'Squareless voices retry')
                path, ext, secs, prob = convert(d2, os.path.join(raw, l['key'])); os.remove(d2)
                prob = prob or length_problem(secs, l['text'])
            if prob:
                old = next((os.path.join(wt, 'site', 'voices', l['key'] + '.' + e) for e in ('mp3', 'm4a') if os.path.exists(os.path.join(wt, 'site', 'voices', l['key'] + '.' + e))), None)
                if not old: die(f'{l["who"]} "{l["text"]}" came out wrong twice ({prob}) and the site has no recording of it to keep.')
                keep = os.path.join(raw, l['key'] + '.kept' + os.path.splitext(old)[1]); shutil.copy(old, keep)
                path, ext = keep, os.path.splitext(old)[1][1:]; kept.append(f'{l["who"]}: {l["text"]} ({prob})')
            done[l['key']] = {'sig': sig(l) if not prob else 'kept', 'file': path, 'ext': ext, 'secs': secs}
        json.dump(done, open(os.path.join(CACHE, 'done.json'), 'w'))
        n = i + len(part); el = time.time() - t0
        say(f'  {n}/{len(todo)} recorded, about {round(el / n * (len(todo) - n) / 60)} min left')
    # onto the site: site/voices/<key>.<ext> and the list site/voices.js reads
    vd = os.path.join(wt, 'site', 'voices'); shutil.rmtree(vd, ignore_errors=True); os.makedirs(vd)
    idx = {}
    for l in lines:
        d = done[l['key']]; shutil.copy(d['file'], os.path.join(vd, l['key'] + '.' + d['ext'])); idx[l['key']] = 1 if d['ext'] == 'mp3' else d['ext']
    with open(os.path.join(vd, 'index.js'), 'w') as f:
        f.write('// site/voices/index.js: GENERATED by tools/voices/studio.py (Imagination Studio). The recorded lines (site/voices.js plays them).\n')
        f.write('window.SquarelessVoiceClips = ' + json.dumps(dict(sorted(idx.items())), separators=(',', ':')) + ';\n')
    if kept: say(f'{len(kept)} lines came out wrong twice and keep their earlier recording (run again later to retry them):\n  ' + '\n  '.join(kept))
    sh(['node', '--test', 'test/voices.test.js'], wt)
    sh(['git', 'add', '-A', 'site/voices'], wt)
    if sh(['git', 'status', '--porcelain'], wt):
        sh(['git', '-c', 'user.name=Squareless voices', '-c', 'user.email=voices@localhost', 'commit', '-q', '-m', f'Voices recorded with Imagination Studio ({len(lines)} lines)'], wt)
        sh(['git', 'fetch', '-q', 'origin', BRANCH], wt); sh(['git', 'rebase', '-q', 'origin/' + BRANCH], wt)   # someone may have pushed meanwhile
        sh(['git', 'push', '-q', 'origin', 'HEAD:refs/heads/' + BRANCH], wt)
        say('Pushed the new voices to ' + BRANCH)
    say('Deploying...')
    r = subprocess.run(['foreman', 'deploy', 'chess-two', BRANCH])
    sys.exit(r.returncode)

if __name__ == '__main__':
    import urllib.parse
    mode = (sys.argv[1:] or ['check'])[0]
    if mode == 'check': check()
    elif mode == 'all': everything()
    else: die('use: studio.py check | all')
