#!/usr/bin/env python3
"""tools/zoo/studio-batch.py: paints the zoo's animal portraits with Imagination Studio, on the Mac.

  python3 tools/zoo/studio-batch.py                  every species and stage that has no picture yet (stop and run again any time)
  python3 tools/zoo/studio-batch.py redo otter-0 ..  paints these again; the old picture is kept in the exports folder
  python3 tools/zoo/studio-batch.py hybrid x.json    the three stages of the looks (genes) in a JSON file
  python3 tools/zoo/studio-batch.py list             what exists and what is missing; asks the Studio nothing
  --new-settings                                     copies the picture settings from the Studio's newest image again

What to paint comes from tools/zoo/manifest.js (so from zoo/sim.js as it is now). How it talks to the Studio is
tools/art/studio-art.py: it copies the settings of an image already made there, never sends a reference picture, and
waits while the Studio is busy or short of memory. The settings are kept after the first good picture, so every
portrait has one style, also when a later run finishes the set.
A picture that exists is never painted over unless you name it with redo. A new one is moved into place only once it is
whole, so stopping at any moment leaves every good picture as it was.
It works in the checkout it is in: pictures go to zoo/art/, their names to zoo/art-list.js, and both are committed
there. It never pushes and never deploys. Standard library only; needs git, node, and ffmpeg or macOS sips."""
import fcntl, hashlib, html, importlib.util, json, os, re, shutil, signal, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
ART = os.path.join(ROOT, 'zoo', 'art')
LIST = os.path.join(ROOT, 'zoo', 'art-list.js')
KEEP = os.path.expanduser(os.environ.get('ZOO_ART_EXPORTS', '~/ImaginationStudio-exports/zoo-portraits'))
SETTINGS = os.path.join(KEEP, 'settings.json')
LIMIT = int(os.environ.get('ZOO_ART_TIMEOUT', '1800'))   # seconds for one picture
WIDTH = 512
NAME = re.compile(r'^((?:[a-z][a-z0-9]{1,23}|mix-[0-9a-f]{8})-[012])\.(webp|jpg)$')   # as in zoo/portraits.js

spec = importlib.util.spec_from_file_location('studio_art', os.path.join(ROOT, 'tools', 'art', 'studio-art.py'))
art = importlib.util.module_from_spec(spec); sys.dont_write_bytecode = True; spec.loader.exec_module(art)
say = art.say

class Failed(Exception): pass
def failed(msg): raise Failed(msg)
art.die = failed   # one bad picture must not end the run
class Stopped(BaseException): pass
def on_stop(*_): raise Stopped()
def on_alarm(*_): raise Failed(f'no picture after {LIMIT // 60} minutes')

def have():
    return {m.group(1): m.group(2) for m in map(NAME.match, sorted(os.listdir(ART))) if m} if os.path.isdir(ART) else {}

def write_list():
    text = '// Written by tools/zoo/studio-batch.py: the painted portraits in zoo/art/, by name.\nwindow.ZooArtList = ' + json.dumps(have(), separators=(',', ':'), sort_keys=True) + ';\n'
    if os.path.exists(LIST) and open(LIST).read() == text: return
    with open(LIST + '.part', 'w') as f: f.write(text)
    os.replace(LIST + '.part', LIST)

def wanted(args):
    r = subprocess.run(['node', os.path.join(HERE, 'manifest.js')] + args, capture_output=True, text=True)
    if r.returncode: sys.exit('STOPPED: ' + (r.stderr.strip() or 'node could not read the list of animals'))
    m = json.loads(r.stdout)
    for a in m['items']:
        if not NAME.match(a['id'] + '.webp'): sys.exit(f'STOPPED: {a["id"]} is not a name the game can serve')
    return m['items'], m['negative']

def settings(new):
    """(kind, params): the ones kept from the first good picture, else those of the Studio's newest image"""
    if not new:
        try: s = json.load(open(SETTINGS)); return s['kind'], s['params']
        except Exception: pass
    kind, base, job = art.template()
    base = dict(base)
    for k in ('n', 'count', 'batch', 'batch_size', 'num_images', 'variations'):
        if isinstance(base.get(k), int) and not isinstance(base.get(k), bool): base[k] = 1
    say(f'Picture settings copied from the Studio\'s job {job.get("id")}: {json.dumps(base)[:500]}')
    return kind, base

def install(path, name, ext):
    """moves a finished picture into the game; what was there goes to the exports folder first"""
    old = have().get(name)
    if old:
        src = os.path.join(ART, f'{name}.{old}'); box = os.path.join(KEEP, 'replaced'); os.makedirs(box, exist_ok=True)
        shutil.copy2(src, os.path.join(box, f'{name}.{time.strftime("%Y%m%d-%H%M%S")}.{old}'))
    part = os.path.join(ART, f'.{name}.part')
    shutil.copyfile(path, part); os.replace(part, os.path.join(ART, f'{name}.{ext}'))
    if old and old != ext: os.remove(os.path.join(ART, f'{name}.{old}'))
    write_list()

def paint(a, kind, base, keys, negative, work):
    for attempt in (0, 1):   # a picture that comes out empty is tried once more with another seed
        art.wait_free()
        signal.alarm(LIMIT)
        try:
            raw = os.path.join(work, a['id'] + '.raw')
            art.make(kind, base, keys, dict(a, seed=(a['seed'] + 7919 * attempt) % 2147483647, params={}), negative, raw)
            path, ext, problem = art.convert(raw, os.path.join(work, a['id']), WIDTH)
        finally: signal.alarm(0)
        if not problem:
            os.makedirs(os.path.join(KEEP, 'originals'), exist_ok=True)
            shutil.move(raw, os.path.join(KEEP, 'originals', a['id'] + '.' + time.strftime('%Y%m%d-%H%M%S') + '.png'))
            install(path, a['id'], ext); return
        say(f'  {a["id"]} came out wrong ({problem})')
    failed('came out wrong twice')

def commit():
    write_list()
    git = lambda *c: subprocess.run(['git', '-C', ROOT] + list(c), capture_output=True, text=True)
    if git('rev-parse', '--git-dir').returncode: return
    files = ['zoo/art', 'zoo/art-list.js']
    git('add', '-A', '--', *files)
    if not git('diff', '--cached', '--name-only', '--', *files).stdout.strip(): return
    r = git('-c', 'user.name=Studio pictures', '-c', 'user.email=art@localhost', 'commit', '-q', '-m', f'Painted portraits ({len(have())} pictures)', '--', *files)
    say(f'Saved in {ROOT} (branch {git("branch", "--show-current").stdout.strip() or "none"}, {git("rev-parse", "--short", "HEAD").stdout.strip()}). Not pushed, not live.' if not r.returncode else 'The pictures are in zoo/art/, but git could not save them: ' + (r.stderr or r.stdout).strip()[-300:])

def look_page(items):
    """a page to look them all over, with the names to use with redo"""
    h = have(); cells = ''.join(f'<figure><img src="file://{html.escape(os.path.join(ART, a["id"] + "." + h[a["id"]]))}"><figcaption>{a["id"]}</figcaption></figure>' for a in items if a['id'] in h)
    page = os.path.join(KEEP, 'look.html')
    with open(page, 'w') as f: f.write('<!doctype html><meta charset="utf-8"><title>Portraits</title><style>body{font:14px system-ui;margin:20px;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px}figure{margin:0}img{width:100%;border-radius:14px}</style>' + cells)
    say('Look them over: ' + page + '\nPaint one again: python3 tools/zoo/studio-batch.py redo <name>')
    if sys.platform == 'darwin' and not os.environ.get('ZOO_ART_QUIET'): subprocess.run(['open', page])

def main():
    args = [a for a in sys.argv[1:] if a != '--new-settings']; new = '--new-settings' in sys.argv
    mode = args[0] if args else 'all'
    if mode not in ('all', 'redo', 'hybrid', 'list') or (mode in ('redo', 'hybrid') and len(args) < 2): sys.exit(__doc__)
    items, negative = wanted(['hybrid', args[1]] if mode == 'hybrid' else [])
    h = have()
    if mode == 'list':
        miss = [a['id'] for a in items if a['id'] not in h]
        say(f'{len(items) - len(miss)} of {len(items)} portraits exist.' + (' Missing: ' + ', '.join(miss) if miss else '')); return 0
    if mode == 'redo':
        names = set(args[1:]); unknown = names - {a['id'] for a in items}
        if unknown: sys.exit('STOPPED: no such portrait: ' + ', '.join(sorted(unknown)))
        todo = [a for a in items if a['id'] in names]
    else: todo = [a for a in items if a['id'] not in h]
    say(f'{len(items)} portraits, {sum(a["id"] in h for a in items)} already here, {len(todo)} to paint')
    if not todo: commit(); return 0
    os.makedirs(ART, exist_ok=True); os.makedirs(KEEP, exist_ok=True)
    lock = open(os.path.join(KEEP, '.lock'), 'w')
    try: fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError: sys.exit('STOPPED: another portrait run is still going.')
    work = os.path.join(KEEP, 'work'); os.makedirs(work, exist_ok=True)
    for s in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP): signal.signal(s, on_stop)
    signal.signal(signal.SIGALRM, on_alarm)
    made, missed, row, code, t0 = 0, [], 0, 0, time.time()
    try:
        art.wait_free()
        kind, base = settings(new); keys = art.keys_of(base)
        for i, a in enumerate(todo):
            try: paint(a, kind, base, keys, negative, work)
            except Failed as e:
                missed.append(a['id']); row += 1; say(f'  {a["id"]} not painted: {e}')
                if not made and i == 0 or row >= 3 or 'not answering' in str(e):
                    say('STOPPED here. ' + ('Nothing was painted: copy everything above into the chat.' if not made else 'Every finished picture is kept; run the same command again to go on.')); code = 1; break
                continue
            made += 1; row = 0
            if made == 1:
                with open(SETTINGS + '.part', 'w') as f: json.dump({'kind': kind, 'params': base}, f, indent=1)
                os.replace(SETTINGS + '.part', SETTINGS)
            left = len(todo) - i - 1
            say(f'  {i + 1}/{len(todo)} {a["id"]}' + (f', about {max(1, round((time.time() - t0) / (i + 1) * left / 60))} min left' if left else ''))
    except Failed as e: say(f'STOPPED: {e}'); code = 1
    except Stopped: say('\nStopped by you. Every finished picture is kept; run the same command again to go on.'); code = 130
    for s in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP): signal.signal(s, signal.SIG_IGN)   # let the saving finish
    say(f'{made} painted' + (f', {len(missed)} missed: {", ".join(missed)} (run again to retry)' if missed else ''))
    commit()
    if made: look_page(items)
    return code

if __name__ == '__main__': sys.exit(main())
