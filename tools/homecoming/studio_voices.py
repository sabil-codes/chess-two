#!/usr/bin/env python3
"""tools/homecoming/studio_voices.py: records the voices of the homecoming scene with Imagination Studio, on the Mac.

  python3 tools/homecoming/studio_voices.py                  record what is missing, put it in the scene, save it, open a page to listen
  python3 tools/homecoming/studio_voices.py pick him=2 h3=4  use voice 2 for him and take 4 for the line h3, and rebuild (nothing is recorded)
  python3 tools/homecoming/studio_voices.py page             only open the page again

The Studio is driven by tools/voices/studio.py, exactly as for the rest of the site: no reference audio, every voice made up from a
description (tools/voices/studio-voices.json: homecoming-him, homecoming-her). How each line is said: tools/homecoming/lines.json.
A take is one voice: take 2 of every line has the same seed, so he sounds like one person from the first line to the last.
Every take is kept in ~/ImaginationStudio-exports/homecoming-voices, so running this again records only what is missing or changed.
voicemix.mjs then finds the words' new seconds, the lips and the moment he turns his head, and mixes them the way he hears them.
Nothing is deployed or pushed: the result is a commit on the branch you are on. If anything goes wrong, the scene keeps its old voices.
Standard library only. Needs git, node, and ffmpeg (or macOS afconvert)."""
import array, glob, hashlib, http.server, json, os, re, shutil, subprocess, sys, tempfile, threading, urllib.parse, wave
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); SITE = os.path.join(ROOT, 'site', 'homecoming')
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.join(ROOT, 'tools', 'voices'))
import studio
from studio import die, say
TAKES = os.path.expanduser(os.environ.get('HOMECOMING_TAKES', '~/ImaginationStudio-exports/homecoming-voices')); COUNT = int(os.environ.get('HOMECOMING_COUNT', '4')); TITLE = 'Homecoming'
FF = shutil.which('ffmpeg'); WHO = {'g': 'him', 'h': 'her'}
who_of = lambda i: WHO[i[0]]; DEAD = ('silent', 'no words in it')
def jload(f, d=None):
    try:
        with open(f, encoding='utf8') as h: return json.load(h)
    except (OSError, ValueError): return d
def jsave(f, x):
    with open(f + '.part', 'w', encoding='utf8') as h: json.dump(x, h, indent=1)
    os.replace(f + '.part', f)
def film():   # the lines as the scene has them now
    r = subprocess.run(['node', '-e', 'const f=require(process.argv[1]);console.log(JSON.stringify({lines:f.LINES,voices:f.VOICES}))', os.path.join(SITE, 'film.js')], capture_output=True, text=True)
    if r.returncode: die('could not read site/homecoming/film.js: ' + r.stderr[-400:])
    return json.loads(r.stdout)

# ---- one take: from whatever the Studio gives to a plain wav, and a look at it
def to_wav(src, dst):
    cmd = [FF, '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le', dst] if FF else ['afconvert', '-f', 'WAVE', '-d', 'LEI16@44100', '-c', '1', src, dst]
    r = subprocess.run(cmd, capture_output=True, text=True); return None if r.returncode == 0 else (r.stderr or r.stdout).strip()[-200:]
def look(f, words):
    """-> (seconds of speech, what is wrong or None)"""
    with wave.open(f) as w: a = array.array('h', w.readframes(w.getnframes())); sr = w.getframerate()
    if sys.byteorder == 'big': a.byteswap()
    b = sr // 100; e = [max(max(a[i:i + b]), -min(a[i:i + b])) for i in range(0, len(a) - b, b)]; top = max(e or [0])
    if top < 400: return 0, 'silent'
    on = [i for i in range(1, len(e) - 1) if min(e[i - 1:i + 2]) > .05 * top]
    if not on: return 0, 'no words in it'
    secs = round((on[-1] - on[0] + 2) / 100, 2); n = len(words.split())
    if secs > n * .62 + 1.5: return secs, f'{secs} s for {n} word{"s" if n > 1 else ""}: too slow, or it read its instructions aloud'
    if secs < n * .11 + .06: return secs, f'{secs} s for {n} words: cut short'
    return secs, None

# ---- recording
def cast():
    vm = jload(os.path.join(ROOT, 'tools', 'voices', 'studio-voices.json'))['voices']; says = jload(os.path.join(HERE, 'lines.json')); out = {}
    for l in film()['lines']:
        v = vm['homecoming-' + who_of(l['id'])]; s = says[l['id']]; how = v['description'] + ', ' + s['how']
        out[l['id']] = {'say': s['say'], 'text': l['text'], 'voice': lambda n, v=v, how=how: {'name': v['name'], 'description': how, 'tags': how, 'seed': v['seed'] + (n - 1) * 37, 'params': v.get('params', {})}}
    return out
def take_file(i, n): return os.path.join(TAKES, f'{i}-{n}.wav')
def record():
    c = cast(); os.makedirs(TAKES, exist_ok=True); book = jload(os.path.join(TAKES, 'takes.json'), {})
    sig = lambda i, n: hashlib.sha1(json.dumps([c[i]['say'], c[i]['voice'](n)], sort_keys=True).encode()).hexdigest()[:12]
    todo = [(i, n) for n in range(1, COUNT + 1) for i in c if book.get(f'{i}-{n}', {}).get('sig') != sig(i, n) or not os.path.exists(take_file(i, n))]
    say(f'{len(c)} lines, {COUNT} takes of each. {len(c) * COUNT - len(todo)} are recorded already, {len(todo)} to go.')
    if not todo: return
    kind, base, job = studio.template(); keys = studio.keys_of(base)
    if not keys[1] and not studio.TAGGED: studio.TAGGED = True; say('The last voice job in the Studio had no [description] in front of its words. I put one there anyway, because that is how the Studio picks a voice.')
    route = studio.voice_route(kind)
    def batch(part, title):
        vmap = {f'{i}-{n}': c[i]['voice'](n) for i, n in part}; vmap['_default'] = c[part[0][0]]['voice'](1); tmp = tempfile.mkdtemp(prefix='homecoming-')
        try:
            studio.record(route, base, keys, vmap, [(f'{i}-{n}', c[i]['say'], os.path.join(tmp, f'{i}-{n}.raw')) for i, n in part], title); bad = []
            for i, n in part:
                wav = os.path.join(tmp, f'{i}-{n}.wav'); err = to_wav(os.path.join(tmp, f'{i}-{n}.raw'), wav); secs, prob = (0, 'could not be read: ' + err) if err else look(wav, c[i]['say'])
                if prob: bad.append((i, n, prob))
                if not err: os.replace(wav, take_file(i, n)) if os.stat(tmp).st_dev == os.stat(TAKES).st_dev else shutil.copy(wav, take_file(i, n))
                book[f'{i}-{n}'] = {'sig': sig(i, n) if not err else '', 'secs': secs, 'problem': prob}
            jsave(os.path.join(TAKES, 'takes.json'), book); return bad
        finally: shutil.rmtree(tmp, ignore_errors=True)
    for k in range(0, len(todo), studio.BATCH):
        part = todo[k:k + studio.BATCH]; bad = batch(part, TITLE)
        if bad and len(bad) == len(part) and k == 0: die('none of the first takes came out as speech: ' + '; '.join(f'"{c[i]["text"]}" {p}' for i, n, p in bad) + '. Listen to them in ' + TAKES)
        if bad: batch([(i, n) for i, n, _ in bad], TITLE + ', once more')   # the same words once more; what is still wrong is marked on the page
        say(f'  {min(k + len(part), len(todo))} of {len(todo)} recorded')

# ---- choosing
def choices(book, want):
    """a take for every line: what was picked by hand, or that person's best whole voice"""
    ids = [l['id'] for l in film()['lines']]; usual = {i: v['d'] for i, v in jload(os.path.join(HERE, 'lines.json')).items() if i != 'about'}
    ok = lambda i, n: f'{i}-{n}' in book and os.path.exists(take_file(i, n))
    def order(p):   # fewest broken lines first, then the ones that take about as long as the scene breathes
        ns = sorted({int(k.split('-')[1]) for k in book if who_of(k) == p}); mine = [i for i in ids if who_of(i) == p]
        full = [n for n in ns if all(ok(i, n) for i in mine)]
        return sorted(full, key=lambda n: (sum(1 for i in mine if book[f'{i}-{n}']['problem']), sum(abs(book[f'{i}-{n}']['secs'] - usual[i]) / usual[i] for i in mine)))
    lists = {p: order(p) for p in ('him', 'her')}
    for p in lists:
        if want.get(p): lists[p] = [want[p]]
        if not lists[p]: die(f'there is no complete voice for {p} yet. Run this without "pick" first.')
    for a in lists['her']:
        for b in lists['him']:
            got = {i: want.get(i) or (a if who_of(i) == 'her' else b) for i in ids}
            for i, n in list(got.items()):   # a voice with one dead line borrows that line from the next best voice
                if not want.get(i) and ok(i, n) and book[f'{i}-{n}']['problem'] in DEAD: got[i] = next((m for m in order(who_of(i)) if book[f'{i}-{m}']['problem'] not in DEAD), n)
            for i, n in got.items():
                if not ok(i, n): die(f'there is no take {n} of the line {i}.')
            yield got

# ---- into the scene
def git(*a, ok=False): return studio.sh(['git', *a], ROOT, check=not ok)
def build(want):
    if git('status', '--porcelain', '--', 'site/homecoming'): die('site/homecoming has changes that are not saved in git. Commit or undo them first.')
    book = jload(os.path.join(TAKES, 'takes.json'), {}); tmp = tempfile.mkdtemp(prefix='homecoming-'); why = ''
    try:
        for got in choices(book, want):
            jsave(os.path.join(tmp, 'clips.json'), {i: take_file(i, n) for i, n in got.items()})
            r = subprocess.run(['node', os.path.join(HERE, 'voicemix.mjs'), os.path.join(SITE, 'film.js'), os.path.join(tmp, 'clips.json'), tmp], capture_output=True, text=True)
            if r.returncode == 0: break
            why = r.stderr.strip()[-600:]
            if r.returncode != 2: die('mixing failed: ' + why)
        else: die(why + ' Pick another take of that line.')
        name = 'voices.mp3' if FF else 'voices.m4a'
        r = subprocess.run([FF, '-v', 'error', '-y', '-i', os.path.join(tmp, 'voices.wav'), '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(tmp, name)] if FF else ['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '112000', os.path.join(tmp, 'voices.wav'), os.path.join(tmp, name)], capture_output=True, text=True)
        if r.returncode: die('could not make ' + name + ': ' + (r.stderr or r.stdout)[-300:])
        src = open(os.path.join(tmp, 'film.js'), encoding='utf8').read(); src, n = re.subn(r"var VOICES = '[^']*';", f"var VOICES = '{name}';", src)
        if n != 1: die('film.js has changed and I could not find VOICES in it.')
        try:
            open(os.path.join(SITE, 'film.js'), 'w', encoding='utf8').write(src)
            for old in glob.glob(os.path.join(SITE, 'voices.*')): os.remove(old)
            shutil.copy(os.path.join(tmp, name), os.path.join(SITE, name))
            t = subprocess.run(['node', '--test', 'test/homecoming.test.js'], cwd=ROOT, capture_output=True, text=True)
            if t.returncode: raise RuntimeError('the scene\'s own tests did not pass:\n' + '\n'.join(l for l in t.stdout.splitlines() if re.search('not ok|rror', l))[:900])
        except BaseException as e:
            git('checkout', '-q', '--', 'site/homecoming', ok=True)
            for f in glob.glob(os.path.join(SITE, 'voices.*')):
                if not git('ls-files', '--', f, ok=True): os.remove(f)
            if isinstance(e, KeyboardInterrupt): raise
            die(str(e))
        picks = {'him': want.get('him'), 'her': want.get('her'), **{i: want[i] for i in got if want.get(i)}}; jsave(os.path.join(TAKES, 'picks.json'), {k: v for k, v in picks.items() if v}); jsave(os.path.join(TAKES, 'now.json'), got)
        git('add', '-A', '--', 'site/homecoming')
        if git('diff', '--cached', '--name-only', '--', 'site/homecoming'):
            git('-c', 'user.name=Squareless voices', '-c', 'user.email=voices@localhost', 'commit', '-q', '-m', 'Homecoming: voices recorded with Imagination Studio\n\nTakes: ' + ' '.join(f'{i}={n}' for i, n in got.items()), '--', 'site/homecoming')
        moved = [l for l in jload(os.path.join(tmp, 'timing.json'))['lines'] if abs(l['moved']) > .05]; marked = [i for i, n in got.items() if book[f'{i}-{n}']['problem'] or not want.get(i) and any(book.get(f'{i}-{m}', {}).get('problem') in DEAD for m in [want.get(who_of(i))] if m)]
        say('The new voices are in the scene (commit ' + git('rev-parse', '--short', 'HEAD') + ').' + (f' {len(moved)} line{"s" if len(moved) > 1 else ""} moved a little to fit.' if moved else '') + (' Listen closely to: ' + ', '.join(marked) + '.' if marked else ''))
        return got
    finally: shutil.rmtree(tmp, ignore_errors=True)

# ---- the page: the scene itself, and every take beside its line. Only this computer can open it
PAGE = r'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Homecoming voices</title>
<style>body{margin:0;background:#0b1020;color:#e6e9f2;font:16px/1.5 -apple-system,system-ui,sans-serif}main{max-width:860px;margin:0 auto;padding:40px 20px 90px}h1{font-size:26px;margin:0 0 6px}p{color:#aab3c8;margin:0 0 22px}button{font:inherit;color:#e6e9f2;background:#1a2440;border:1px solid #2d3b63;border-radius:10px;padding:8px 14px;min-height:40px;cursor:pointer}button:hover{background:#243156}button.on{background:#cfe0ff;color:#0b1020;border-color:#cfe0ff}button:disabled{opacity:.5}#go{font-size:18px;padding:12px 22px;background:#cfe0ff;color:#0b1020}.r{display:flex;gap:14px;align-items:center;justify-content:space-between;border-top:1px solid #1d2747;padding:12px 0;flex-wrap:wrap}.r b{font-weight:500;flex:1 1 300px}.t{display:flex;gap:6px;flex-wrap:wrap}.t i{font-style:normal;color:#ffb4a2}h2{font-size:18px;margin:34px 0 8px}#say{position:fixed;left:0;right:0;bottom:0;background:#121a31;padding:14px 20px;text-align:center}#say:empty{display:none}</style>
<main><h1>Homecoming voices</h1><p>Play the scene, or press a number to hear that take. Press "Use" to put it in the scene; that saves a new commit.</p><button id="go">Play the scene</button><div id="all"></div></main><div id="say" role="status"></div>
<script src="/homecoming/men.js"></script><script src="/homecoming/film.js"></script><script src="/homecoming/player.js"></script>
<script>const S = __STATE__, A = new Audio(), $ = (t, p, x) => { const e = document.createElement(t); if (x) e.textContent = x; p.appendChild(e); return e; }, all = document.getElementById('all'), note = document.getElementById('say');
document.getElementById('go').onclick = () => { A.pause(); SqHomecoming.play({ still: false }); };
async function use(p){ note.textContent = 'Putting it in the scene...'; document.querySelectorAll('button').forEach(b => b.disabled = true); const r = await fetch('/pick', { method: 'POST', headers: { 'content-type': 'application/json', 'x-homecoming': '1' }, body: JSON.stringify(p) }).then(r => r.json()).catch(() => ({ error: 'The script in the Terminal has stopped. Run it again.' })); if (r.error){ note.textContent = r.error; document.querySelectorAll('button').forEach(b => b.disabled = false); } else location.reload(); }
for (const [who, name] of [['him', 'Him'], ['her', 'Her']]){ $('h2', all, name); const mine = S.lines.filter(l => l.who === who), whole = $('div', all); whole.className = 'r'; $('b', whole, 'The whole voice'); const w = $('div', whole); w.className = 't'; for (const n of S.takes[who]){ const b = $('button', w, 'Use voice ' + n); if (mine.every(l => S.now[l.id] === n)) b.className = 'on'; b.onclick = () => use({ [who]: n }); }
  for (const l of mine){ const r = $('div', all); r.className = 'r'; $('b', r, l.text); const t = $('div', r); t.className = 't'; let heard = S.now[l.id]; const u = document.createElement('button'); for (const n of S.takes[who]){ const k = S.book[l.id + '-' + n]; if (!k) continue; const b = $('button', t, '\u25b6 ' + n + (k.problem ? ' !' : '')); b.title = k.problem || k.secs + ' s'; if (S.now[l.id] === n) b.className = 'on'; b.onclick = () => { A.src = '/take/' + l.id + '-' + n + '.wav'; A.play(); heard = n; u.textContent = 'Use ' + n; }; } u.textContent = 'Use ' + heard; t.appendChild(u); u.onclick = () => use({ [l.id]: heard }); } }
</script></html>'''
TYPES = {'.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav'}
LOCK = threading.Lock()
class Page(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def mine(self): return self.headers.get('host', '').split(':')[0] in ('127.0.0.1', 'localhost')
    def send(self, code, body, kind, extra=()):
        self.send_response(code); self.send_header('content-type', kind); self.send_header('content-length', str(len(body))); self.send_header('cache-control', 'no-store'); [self.send_header(*e) for e in extra]; self.end_headers()
        try: self.wfile.write(body)
        except OSError: pass
    def do_GET(self):
        p = urllib.parse.unquote(urllib.parse.urlparse(self.path).path)
        if not self.mine(): return self.send(403, b'', 'text/plain')
        if p == '/':
            book = jload(os.path.join(TAKES, 'takes.json'), {}); st = {'lines': [{k: l[k] for k in ('id', 'who', 'text')} for l in film()['lines']], 'book': book, 'now': jload(os.path.join(TAKES, 'now.json'), {}), 'takes': {w: sorted({int(k.split('-')[1]) for k in book if who_of(k) == w}) for w in ('him', 'her')}}
            return self.send(200, PAGE.replace('__STATE__', json.dumps(st).replace('<', '\\u003c')).encode(), 'text/html; charset=utf-8')
        m = re.fullmatch(r'/homecoming/((?:art/)?[\w-]+\.\w+)', p); f = os.path.join(SITE, *m.group(1).split('/')) if m else None; m = re.fullmatch(r'/take/([gh]\d+-\d+\.wav)', p); f = os.path.join(TAKES, m.group(1)) if m else f
        if not f or not os.path.isfile(f): return self.send(404, b'', 'text/plain')
        data = open(f, 'rb').read(); kind = TYPES.get(os.path.splitext(f)[1], 'application/octet-stream'); r = re.fullmatch(r'bytes=(\d*)-(\d*)', self.headers.get('range', ''))
        if r and (r.group(1) or r.group(2)):   # Safari asks for sound in pieces
            a, b = (int(r.group(1)), int(r.group(2) or len(data) - 1)) if r.group(1) else (max(0, len(data) - int(r.group(2))), len(data) - 1); b = min(b, len(data) - 1)
            if a > b: return self.send(416, b'', kind, [('content-range', f'bytes */{len(data)}')])
            return self.send(206, data[a:b + 1], kind, [('content-range', f'bytes {a}-{b}/{len(data)}'), ('accept-ranges', 'bytes')])
        self.send(200, data, kind, [('accept-ranges', 'bytes')])
    def do_POST(self):
        body = self.rfile.read(min(4096, int(self.headers.get('content-length') or 0)))
        if not self.mine() or self.headers.get('x-homecoming') != '1' or self.path != '/pick': return self.send(403, b'{}', 'application/json')   # no other web page can press these buttons
        with LOCK:
            err = tempfile.TemporaryFile('w+'); keep = sys.stderr; sys.stderr = err
            try: build(merged(clean(json.loads(body)))); out = {'ok': True}
            except SystemExit: err.seek(0); out = {'error': err.read().strip().replace('STOPPED: ', '') or 'That did not work.'}
            except ValueError: out = {'error': 'That did not work.'}
            finally: sys.stderr = keep; err.close()
        self.send(200, json.dumps(out).encode(), 'application/json')
def clean(p):
    ids = {l['id'] for l in film()['lines']} | {'him', 'her'}; out = {}
    for k, v in p.items():
        if k not in ids or not str(v).isdigit() or not 0 < int(v) < 100: die(f'I do not know {k}={v}. Use him=2, her=3, or a line such as h3=4. The lines are g1 to g6 (him) and h1 to h11 (her).')
        out[k] = int(v)
    return out
def merged(new):   # a whole new voice replaces the single lines picked for that person before
    old = jload(os.path.join(TAKES, 'picks.json'), {}); return {**{k: v for k, v in old.items() if not (k not in ('him', 'her') and new.get(who_of(k)))}, **new}
def page():
    if os.environ.get('HOMECOMING_PAGE') == 'off': return
    s = http.server.ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('HOMECOMING_PORT', '0'))), Page); url = f'http://127.0.0.1:{s.server_address[1]}/'
    say(f'\nListen and choose: {url}\nThe page works while this window is open. Press Ctrl-C when you are done.')
    if sys.platform == 'darwin': subprocess.run(['open', url])
    try: s.serve_forever()
    except KeyboardInterrupt: say(f'\nDone. The voices are saved in {ROOT} as commit ' + git('rev-parse', '--short', 'HEAD') + '. Nothing was deployed.')

if __name__ == '__main__':
    mode, rest = (sys.argv[1:] or ['record'])[0], sys.argv[2:]
    if not shutil.which('node'): die('this needs node.')
    if not FF and not shutil.which('afconvert'): die('this needs ffmpeg, or afconvert, which every Mac has.')
    if mode == 'record':
        before = git('rev-parse', 'HEAD')
        try: record(); build(merged({}))
        except SystemExit:
            if git('rev-parse', 'HEAD') == before: say('The scene still has the voices it had before. What was recorded is kept, so the next run goes on from there.')
            raise
        page()
    elif mode == 'pick' and rest and all('=' in a for a in rest): build(merged(clean(dict(a.split('=', 1) for a in rest)))); page()
    elif mode == 'page': page()
    else: die('use: studio_voices.py, studio_voices.py pick him=2 h3=4, or studio_voices.py page')
