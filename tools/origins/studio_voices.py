#!/usr/bin/env python3
"""tools/origins/studio_voices.py: records the voices of the origins film with Imagination Studio, on the Mac.

  python3 tools/origins/studio_voices.py                  record what is missing, put it in the film, save it, open a page to listen
  python3 tools/origins/studio_voices.py pick n=2 k1=4    use voice 2 for the storyteller and take 4 for the line k1, and rebuild (nothing is recorded)
  python3 tools/origins/studio_voices.py page             only open the page again

It works exactly like tools/homecoming/studio_voices.py and borrows its recorder: no reference audio, every voice made up from a description
(tools/voices/studio-voices.json, origins-n for the storyteller, origins-k the king, and so on), four takes of every line, nothing recorded twice.
A take is one voice: take 2 of every line has the same seed, so a person sounds like one person. How each line is said, and its second: lines.json.
Nothing is deployed or pushed: the result is a commit on the branch you are on. If anything goes wrong, the film keeps its old voices.
Standard library only. Needs git, node, and ffmpeg (or macOS afconvert)."""
import glob, http.server, json, os, re, shutil, subprocess, sys, tempfile, threading
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); SITE = os.path.join(ROOT, 'site', 'origins')
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.join(ROOT, 'tools', 'homecoming'))
import importlib.util
_s = importlib.util.spec_from_file_location('homecoming_voices', os.path.join(ROOT, 'tools', 'homecoming', 'studio_voices.py')); H = importlib.util.module_from_spec(_s); _s.loader.exec_module(H)
from studio import die, say
TAKES = os.path.expanduser(os.environ.get('ORIGINS_TAKES', '~/ImaginationStudio-exports/origins-voices')); H.SITE, H.TAKES, H.TITLE, H.COUNT = SITE, TAKES, 'Origins film', int(os.environ.get('ORIGINS_COUNT', '4'))
NAMES = {'n': 'The storyteller', 'k': 'The king', 'a': 'Anant', 'v': 'Vidhan', 'p': 'First noble', 'q': 'Second noble', 'd': 'The digger', 'e': 'The man with the lantern'}
film, jload, jsave, git = H.film, H.jload, H.jsave, H.git
def cast():
    vm = jload(os.path.join(ROOT, 'tools', 'voices', 'studio-voices.json'))['voices']; says = jload(os.path.join(HERE, 'lines.json')); out = {}
    for l in film()['lines']:
        v = vm['origins-' + l['who']]; s = says[l['id']]; how = v['description'] + ', ' + s['how']
        out[l['id']] = {'say': s['say'], 'text': l['text'].replace('|', ' '), 'voice': lambda n, v=v, how=how: {'name': v['name'], 'description': how, 'tags': how, 'seed': v['seed'] + (n - 1) * 37, 'params': v.get('params', {})}}
    return out
H.cast = cast
def fit(book, want, tmp):
    """a take for every line: what was picked by hand, or each person's best whole voice; a line that is too long for its place gets a shorter take"""
    lines = film()['lines']; usual = {i: v['d'] for i, v in jload(os.path.join(HERE, 'lines.json')).items() if i != 'about'}; there = lambda i, n: f'{i}-{n}' in book and os.path.exists(H.take_file(i, n)); got = {}
    for w in NAMES:
        mine = [l['id'] for l in lines if l['who'] == w]; ns = sorted({int(k.split('-')[1]) for k in book if k.split('-')[0] in mine}); full = [n for n in ns if all(there(i, n) for i in mine)]
        full.sort(key=lambda n: (sum(1 for i in mine if book[f'{i}-{n}']['problem']), sum(abs(book[f'{i}-{n}']['secs'] - usual[i]) / usual[i] for i in mine)))
        if want.get(w): full = [want[w]]
        if not full: die(f'there is no complete voice for {NAMES[w].lower()} yet. Run this without "pick" first.')
        for i in mine:
            got[i] = want.get(i) or full[0]
            if not there(i, got[i]): die(f'there is no take {got[i]} of the line {i}.')
            if not want.get(i) and book[f'{i}-{got[i]}']['problem'] in H.DEAD: got[i] = next((n for n in ns if there(i, n) and book[f'{i}-{n}']['problem'] not in H.DEAD), got[i])
    tried = {i: {n} for i, n in got.items()}
    while True:
        jsave(os.path.join(tmp, 'clips.json'), {i: H.take_file(i, n) for i, n in got.items()})
        r = subprocess.run(['node', os.path.join(HERE, 'voicemix.mjs'), os.path.join(SITE, 'film.js'), os.path.join(tmp, 'clips.json'), tmp], capture_output=True, text=True)
        if r.returncode == 0: return got
        why = r.stderr.strip()[-600:]; m = re.search(r'\[(\w+)\]$', why)
        if r.returncode != 2: die('mixing failed: ' + why)
        i = m and m.group(1); more = sorted((book[k]['secs'], int(k.split('-')[1])) for k in book if i and k.split('-')[0] == i and int(k.split('-')[1]) not in tried[i] and there(i, int(k.split('-')[1])) and book[k]['problem'] not in H.DEAD)
        if not more or want.get(i): die(why + ' Pick another take of that line.')
        got[i] = more[0][1]; tried[i].add(got[i])
def build(want):
    if git('status', '--porcelain', '--', 'site/origins'): die('site/origins has changes that are not saved in git. Commit or undo them first.')
    book = jload(os.path.join(TAKES, 'takes.json'), {}); tmp = tempfile.mkdtemp(prefix='origins-')
    try:
        got = fit(book, want, tmp); name = 'voices.mp3' if H.FF else 'voices.m4a'
        r = subprocess.run([H.FF, '-v', 'error', '-y', '-i', os.path.join(tmp, 'voices.wav'), '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(tmp, name)] if H.FF else ['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '112000', os.path.join(tmp, 'voices.wav'), os.path.join(tmp, name)], capture_output=True, text=True)
        if r.returncode: die('could not make ' + name + ': ' + (r.stderr or r.stdout)[-300:])
        src = open(os.path.join(tmp, 'film.js'), encoding='utf8').read(); src, n = re.subn(r"var VOICES = '[^']*';", f"var VOICES = '{name}';", src)
        if n != 1: die('film.js has changed and I could not find VOICES in it.')
        try:
            open(os.path.join(SITE, 'film.js'), 'w', encoding='utf8').write(src)
            for old in glob.glob(os.path.join(SITE, 'voices.*')): os.remove(old)
            shutil.copy(os.path.join(tmp, name), os.path.join(SITE, name)); t = subprocess.run(['node', '--test', 'test/origins.test.js'], cwd=ROOT, capture_output=True, text=True)
            if t.returncode: raise RuntimeError('the film\'s own tests did not pass:\n' + '\n'.join(l for l in t.stdout.splitlines() if re.search('not ok|rror', l))[:900])
        except BaseException as e:
            git('checkout', '-q', '--', 'site/origins', ok=True)
            for f in glob.glob(os.path.join(SITE, 'voices.*')):
                if not git('ls-files', '--', f, ok=True): os.remove(f)
            if isinstance(e, KeyboardInterrupt): raise
            die(str(e))
        jsave(os.path.join(TAKES, 'picks.json'), want); jsave(os.path.join(TAKES, 'now.json'), got); git('add', '-A', '--', 'site/origins')
        if git('diff', '--cached', '--name-only', '--', 'site/origins'): git('-c', 'user.name=Squareless voices', '-c', 'user.email=voices@localhost', 'commit', '-q', '-m', 'Origins film: voices recorded with Imagination Studio\n\nTakes: ' + ' '.join(f'{i}={n}' for i, n in got.items()), '--', 'site/origins')
        marked = [i for i, n in got.items() if book[f'{i}-{n}']['problem']]; say('The new voices are in the film (commit ' + git('rev-parse', '--short', 'HEAD') + ').' + (' Listen closely to: ' + ', '.join(marked) + '.' if marked else ''))
    finally: shutil.rmtree(tmp, ignore_errors=True)
def clean(p):
    ids = {l['id'] for l in film()['lines']} | set(NAMES); out = {}
    for k, v in p.items():
        if k not in ids or not str(v).isdigit() or not 0 < int(v) < 100: die(f'I do not know {k}={v}. Use n=2 for the storyteller, k for the king, a, v, p, q, d or e for the others, or a line such as n5=4.')
        out[k] = int(v)
    return out
def merged(new): old = jload(os.path.join(TAKES, 'picks.json'), {}); return {**{k: v for k, v in old.items() if not (k not in NAMES and new.get(k[0]))}, **new}   # a whole new voice replaces the single lines picked for that person before
def state():
    book = jload(os.path.join(TAKES, 'takes.json'), {}); L = film()['lines']; return {'lines': [{'id': l['id'], 'who': l['who'], 'text': l['text'].replace('|', ' ')} for l in L], 'book': book, 'now': jload(os.path.join(TAKES, 'now.json'), {}), 'names': NAMES, 'takes': {w: sorted({int(k.split('-')[1]) for k in book if k[0] == w}) for w in NAMES}}
PAGE = H.PAGE.replace('Homecoming voices', 'Origins voices').replace('/homecoming/men.js', '/origins/places.js').replace('/homecoming/', '/origins/').replace('SqHomecoming', 'SqOrigins').replace("[['him', 'Him'], ['her', 'Her']]", 'Object.entries(S.names)').replace('Play the scene', 'Play the film').replace('in the scene', 'in the film')
class Page(H.Page):   # the same small page, with this film's files
    def do_GET(self):
        p = self.path.split('?')[0]
        if not self.mine(): return self.send(403, b'', 'text/plain')
        if p == '/': return self.send(200, PAGE.replace('__STATE__', json.dumps(state()).replace('<', '\\u003c')).encode(), 'text/html; charset=utf-8')
        m = re.fullmatch(r'/origins/((?:art/)?[\w-]+\.\w+)', p); t = re.fullmatch(r'/take/(\w\d+-\d+\.wav)', p); f = os.path.join(SITE, *m.group(1).split('/')) if m else os.path.join(TAKES, t.group(1)) if t else ''
        if not os.path.isfile(f): return self.send(404, b'', 'text/plain')
        data = open(f, 'rb').read(); kind = H.TYPES.get(os.path.splitext(f)[1], 'application/octet-stream'); r = re.fullmatch(r'bytes=(\d+)-(\d*)', self.headers.get('range', ''))
        if r and int(r.group(1)) < len(data): a = int(r.group(1)); b = min(int(r.group(2) or len(data) - 1), len(data) - 1); return self.send(206, data[a:b + 1], kind, [('content-range', f'bytes {a}-{b}/{len(data)}'), ('accept-ranges', 'bytes')])
        self.send(200, data, kind, [('accept-ranges', 'bytes')])
H.build, H.clean, H.merged, H.Page = build, clean, merged, Page   # the borrowed page presses these buttons
def page():
    if os.environ.get('ORIGINS_PAGE') == 'off': return
    s = http.server.ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('ORIGINS_PORT', '0'))), Page); url = f'http://127.0.0.1:{s.server_address[1]}/'; say(f'\nListen and choose: {url}\nThe page works while this window is open. Press Ctrl-C when you are done.')
    if sys.platform == 'darwin': subprocess.run(['open', url])
    try: s.serve_forever()
    except KeyboardInterrupt: say(f'\nDone. The voices are saved in {ROOT} as commit ' + git('rev-parse', '--short', 'HEAD') + '. Nothing was deployed.')
if __name__ == '__main__':
    mode, rest = (sys.argv[1:] or ['record'])[0], sys.argv[2:]
    if not shutil.which('node'): die('this needs node.')
    if not H.FF and not shutil.which('afconvert'): die('this needs ffmpeg, or afconvert, which every Mac has.')
    if mode == 'record':
        try: H.record(); build(merged({}))
        except SystemExit: say('The film still has the voices it had before. What was recorded is kept, so the next run goes on from there.'); raise
        page()
    elif mode == 'pick' and rest and all('=' in a for a in rest): build(merged(clean(dict(a.split('=', 1) for a in rest)))); page()
    elif mode == 'page': page()
    else: die('use: studio_voices.py, studio_voices.py pick n=2 k1=4, or studio_voices.py page')
