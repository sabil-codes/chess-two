#!/usr/bin/env python3
"""tools/scene-audio/voices_stage.py: records every line the characters speak (story mode, the parody rivals, Pada, the
narrator) with Imagination Studio, in the voice tools/voices/studio-voices.json describes for each speaker. A stage of
tools/scene-audio/mac-batch.py; it can also run alone from the root of a chess-two checkout:

  python3 tools/scene-audio/voices_stage.py          record what is missing or changed, put it on the site, commit
  python3 tools/scene-audio/voices_stage.py check    4 sample lines in ~/Desktop/squareless-voice-check, nothing saved

It is tools/voices/studio.py without its deploy and push: the same Studio format (copied from a finished voice job), no
reference audio, every voice made up from a description. Resumable: a line is recorded again only when its words or its
voice changed (~/ImaginationStudio-exports/squareless-voices/done.json). A line the Studio refuses, or that comes out
wrong twice, is skipped and keeps the recording the site has; the stage then exits 3 and lists them.
Commits in the checkout it runs in; never pushes, never deploys. Standard library only, plus git, node and ffmpeg/afconvert."""
import json, os, shutil, subprocess, sys, time
ROOT = os.getcwd(); sys.dont_write_bytecode = True; sys.path.insert(0, os.path.join(ROOT, 'tools', 'voices'))
import studio
from studio import say
sys.path.insert(0, os.path.join(ROOT, 'tools', 'scene-audio'))
import studio_fix
studio_fix.install(studio, say)   # one test take first, with other settings if the Studio fails it (Dec 22: every take failed)

class Refused(Exception): pass
DOWN = 'is not answering'
def _die(msg):
    if DOWN in msg: print('\nSTOPPED: ' + msg, file=sys.stderr); sys.exit(1)   # the Studio is gone: nothing more can be done tonight
    raise Refused(msg)
studio.die = _die

def sh(*cmd, check=True):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    if check and r.returncode: print('\nSTOPPED: ' + ' '.join(cmd) + ' failed: ' + (r.stderr or r.stdout)[-800:], file=sys.stderr); sys.exit(1)
    return r.stdout.strip()

def lines():
    out = os.path.join(studio.CACHE, 'lines.json'); os.makedirs(studio.CACHE, exist_ok=True)
    sh('node', os.path.join('tools', 'voices', 'collect.mjs'), out); return json.load(open(out))

def voices():
    vm = json.load(open(os.path.join(ROOT, 'tools', 'voices', 'studio-voices.json')))['voices']
    return vm

def one_by_one(route, base, keys, vmap, part, raw):
    """a batch the Studio refused: each line on its own, so one refused line does not take the rest with it"""
    got, refused = [], []
    for l in part:
        try: got += [(r, l) for r in studio.record(route, base, keys, vmap, [(l['who'], l['text'], os.path.join(raw, l['key'] + '.raw'))], 'Squareless voices')]
        except Refused as e: refused.append((l, str(e).split('\n')[0][:200]))
    return got, refused

def main(mode):
    kind, base, job = studio.template()            # a Refused here means: no finished voice job to copy from
    keys = studio.keys_of(base)
    if not keys[1] and not keys[2] and not studio.TAGGED: studio.TAGGED = True   # the Studio picks the voice from a [description] before the words
    route = studio.voice_route(kind); vmap = voices(); L = lines()
    missing = sorted({l['who'] for l in L} - set(vmap))
    if missing: say('WARNING: no voice described for ' + ', '.join(missing) + ': they get the default voice')
    if mode == 'check':
        pick = [next(l for l in L if l['who'] == w) for w in ('pada', 'narrator', 'story-tal', 'magnum') if any(l['who'] == w for l in L)]
        d = os.path.expanduser('~/Desktop/squareless-voice-check'); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
        got = studio.record(route, base, keys, vmap, [(l['who'], l['text'], os.path.join(d, l['who'] + '.raw')) for l in pick], 'Squareless check')
        for (dest, _), l in zip(got, pick):
            path, ext, secs, prob = studio.convert(dest, os.path.join(d, l['who'])); os.remove(dest)
            say(f'{l["who"]}: {secs:.1f} s{", PROBLEM: " + (prob or studio.length_problem(secs, l["text"]) or "") if prob or studio.length_problem(secs, l["text"]) else ""}  "{l["text"]}"')
        say('Listen in ' + d + '. Nothing was saved.'); return 0
    raw = os.path.join(studio.CACHE, 'audio'); os.makedirs(raw, exist_ok=True); donef = os.path.join(studio.CACHE, 'done.json')
    sig = lambda l: json.dumps(studio.params_for(base, keys, l['who'], l['text'], vmap), sort_keys=True)
    try: done = json.load(open(donef))
    except (OSError, ValueError): done = {}
    todo = [l for l in L if done.get(l['key'], {}).get('sig') != sig(l) or not os.path.exists(done[l['key']]['file'])]
    say(f'{len(L)} lines, {len(L) - len(todo)} already recorded in this voice, {len(todo)} to record, {studio.BATCH} at a time')
    skipped, t0, recorded_any = [], time.time(), False
    for i in range(0, len(todo), studio.BATCH):
        part = todo[i:i + studio.BATCH]
        try: got = list(zip(studio.record(route, base, keys, vmap, [(l['who'], l['text'], os.path.join(raw, l['key'] + '.raw')) for l in part], 'Squareless voices'), part))
        except Refused as e:
            say(f'  the Studio failed a take in this batch; trying its lines one by one. Its answer: {str(e)[:300]}')
            got, ref = one_by_one(route, base, keys, vmap, part, raw); skipped += [f'{l["who"]}: "{l["text"]}" (refused: {why})' for l, why in ref]
            for l, why in ref: say(f'  SKIPPED {l["who"]}: "{l["text"][:60]}" ({why[:160]})')
        ok_now = len(got)
        recorded_any = recorded_any or ok_now > 0
        if not recorded_any and len(skipped) >= 12:   # nothing works tonight: stop now instead of skipping every line until morning
            print(f'\nSTOPPED: the Studio failed the first {len(skipped)} lines and recorded none, so the batch stops here. Last answer: {skipped[-1][:1500]}', file=sys.stderr); return 1
        for (dest, _), l in got:
            path, ext, secs, prob = studio.convert(dest, os.path.join(raw, l['key'])); os.remove(dest); prob = prob or studio.length_problem(secs, l['text'])
            if prob:
                say(f'  {l["who"]} "{l["text"]}" came out wrong ({prob}); once more')
                try:
                    (d2, _), = studio.record(route, base, keys, vmap, [(l['who'], l['text'], os.path.join(raw, l['key'] + '.raw'))], 'Squareless voices retry')
                    path, ext, secs, prob = studio.convert(d2, os.path.join(raw, l['key'])); os.remove(d2); prob = prob or studio.length_problem(secs, l['text'])
                except Refused as e: prob = 'refused: ' + str(e)[:120]
            if prob: skipped.append(f'{l["who"]}: "{l["text"]}" ({prob})'); continue
            done[l['key']] = {'sig': sig(l), 'file': path, 'ext': ext, 'secs': secs}
        with open(donef + '.part', 'w') as f: json.dump(done, f)
        os.replace(donef + '.part', donef)
        n = i + len(part); el = time.time() - t0
        say(f'  {n}/{len(todo)} recorded, about {round(el / n * (len(todo) - n) / 60)} min left')
    # onto the site. A line with no new recording keeps the file it has; files of lines nobody says any more go.
    vd = os.path.join(ROOT, 'site', 'voices'); idx_path = os.path.join(vd, 'index.js'); src = open(idx_path, encoding='utf8').read()
    idx = json.loads(src[src.index('{'):src.rindex('}') + 1]); keep = {l['key'] for l in L}; new = 0
    for l in L:
        d = done.get(l['key'])
        if d and d.get('sig') == sig(l) and os.path.exists(d['file']):
            for e in ('mp3', 'm4a'):
                old = os.path.join(vd, l['key'] + '.' + e)
                if os.path.exists(old): os.remove(old)
            shutil.copy(d['file'], os.path.join(vd, l['key'] + '.' + d['ext'])); idx[l['key']] = 1 if d['ext'] == 'mp3' else d['ext']; new += 1
    for k in [k for k in idx if k not in keep]:
        for e in ('mp3', 'm4a'):
            f = os.path.join(vd, k + '.' + e)
            if os.path.exists(f): os.remove(f)
        idx.pop(k)
    with open(idx_path, 'w', encoding='utf8') as f:
        f.write(src[:src.index('{')].replace('GENERATED by tools/voices/studio.py ', 'GENERATED by tools/scene-audio/voices_stage.py '))
        f.write(json.dumps(dict(sorted(idx.items())), separators=(',', ':')) + ';\n')
    t = subprocess.run(['node', '--test', 'test/voices.test.js', 'test/sound.test.js', 'test/scene-audio.test.js'], cwd=ROOT, capture_output=True, text=True)
    if t.returncode:
        sh('git', 'checkout', '-q', '--', 'site/voices', check=False); sh('git', 'clean', '-qfd', '--', 'site/voices', check=False)
        print('\nSTOPPED: the voice tests failed with the new recordings, so the site keeps its old ones:\n' + '\n'.join(x for x in t.stdout.splitlines() if 'not ok' in x)[:1200], file=sys.stderr); return 1
    sh('git', 'add', '-A', 'site/voices')
    if sh('git', 'status', '--porcelain', '--', 'site/voices'):
        sh('git', '-c', 'user.name=Squareless voices', '-c', 'user.email=voices@localhost', 'commit', '-q', '-m', f'Voices recorded with Imagination Studio ({new} of {len(L)} lines in their Studio voice)')
        say(f'Committed: {new} of {len(L)} lines are in their Studio voice.')
    if skipped:
        say(f'{len(skipped)} line(s) skipped; they keep their earlier recording (run again to retry):\n  ' + '\n  '.join(skipped)); return 3
    return 0

if __name__ == '__main__':
    try: sys.exit(main((sys.argv[1:] or ['all'])[0]))
    except Refused as e: print('\nSTOPPED: ' + str(e), file=sys.stderr); sys.exit(1)
