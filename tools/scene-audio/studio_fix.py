"""tools/scene-audio/studio_fix.py: makes tools/voices/studio.py find a voice take that the Studio accepts before a long run.

studio.py copies the settings of the newest finished voice job in the Studio and sends every line like that. On Dec 22 every
take sent that way failed inside the Studio, so a night of work recorded nothing. install(studio) replaces studio.template():
before anything long, it records one short test line, and if the Studio fails it, it tries again with other settings, in order:
  1. the newest finished voice job's settings, as before
  2. the same, with "asr" (the Studio's own listening check) and then "live" turned off, then both
  3. the same tries with the settings of the newest finished job this site made earlier (titled "Squareless"), which worked on Dec 21
The first one that gives a real recording is used for every line. If none does, it stops at once and writes the Studio's own
reason for the failure (the whole job, with its error) to the log, so the next fix is not a guess. Standard library only."""
import json, os, re, shutil, sys, tempfile, time, urllib.parse

PROBE_TEXT = 'Good evening. Shall we play a game?'

def install(studio, log=print):
    if getattr(studio, '_fixed', False): return
    studio._fixed = True
    found = {}

    def jobs():
        for q in ('/api/jobs?limit=500', '/api/jobs'):
            code, js = studio.api(q)
            if code == 200 and studio.job_list(js): return [j for j in studio.job_list(js) if isinstance(j, dict)]
        return []

    def full(j):
        if isinstance(j.get('params'), dict): return j
        code, d = studio.api('/api/jobs/' + urllib.parse.quote(str(j.get('id'))))
        return d if code == 200 and isinstance(d, dict) else j

    def candidates():
        """(label, kind, params, job): the newest finished voice job, then the newest one this site made"""
        js = jobs(); out = []
        voice = [j for j in js if re.search(r'voice|tts|speech', str(j.get('kind', '')) + str(j.get('module', '')), re.I)]
        done = [j for j in voice if str(j.get('status', '')).lower() in ('done', 'finished', 'complete', 'completed', 'succeeded', 'success')]
        when = lambda j: str(j.get('finished_at') or j.get('finished') or j.get('updated_at') or j.get('created_at') or j.get('created') or j.get('id'))
        done.sort(key=when, reverse=True)
        picks = [('the newest finished voice job', done[:1]), ('the newest voice job this site made', [j for j in done if str(j.get('title', '')).startswith('Squareless')][:1])]
        seen = set()
        for label, js1 in picks:
            for j in js1:
                j = full(j)
                if isinstance(j.get('params'), dict) and j.get('kind') and j.get('id') not in seen:
                    seen.add(j.get('id')); out.append((label, j['kind'], j['params'], j))
        return out

    def reason(msg):
        """the Studio's whole answer about a failed take: its job, read again by id"""
        m = re.search(r"'id': '([^']+)'|\"id\": \"([^\"]+)\"|take (\S+) for", msg)
        jid = next((g for g in (m.groups() if m else ()) if g), None)
        if not jid: return msg[:1500]
        for p in (f'/api/voice/takes/{urllib.parse.quote(jid)}', f'/api/jobs/{urllib.parse.quote(jid)}'):
            code, js = studio.api(p)
            if code == 200:
                if isinstance(js, dict):   # the Studio's reason first, then the rest of the job
                    first = {k: js[k] for k in ('status', 'error', 'qa', 'passes', 'negations', 'detail', 'message') if js.get(k) not in (None, '', [])}
                    return ('reason: ' + json.dumps(first) + ' | job: ' + json.dumps({k: v for k, v in js.items() if k not in first and k != 'params'}))[:3000]
                return json.dumps(js)[:3000]
        return msg[:1500]

    class Fail(Exception): pass

    def try_one(kind, base, vmap):
        """records the test line once with these settings: None if it worked, else the Studio's reason"""
        keys = studio.keys_of(base); route = studio.voice_route(kind); tmp = tempfile.mkdtemp(prefix='sq-probe-')
        old = studio.die
        def die(msg): raise Fail(msg)
        studio.die = die
        try:
            (dest, _), = studio.record(route, base, keys, vmap, [('_default', PROBE_TEXT, os.path.join(tmp, 'probe.raw'))], 'Squareless check')
            path, ext, secs, prob = studio.convert(dest, os.path.join(tmp, 'probe'))
            prob = prob or studio.length_problem(secs, PROBE_TEXT)
            return None if not prob else f'the test line came back, but {prob}'
        except Fail as e:
            msg = str(e)
            if studio.DOWN_TEXT in msg: old(msg)            # the Studio is not answering at all: stop as before
            return reason(msg)
        finally:
            studio.die = old; shutil.rmtree(tmp, ignore_errors=True)

    def template():
        if found: return found['t']
        try: vmap = json.load(open(os.path.join(os.getcwd(), 'tools', 'voices', 'studio-voices.json')))['voices']
        except (OSError, ValueError, KeyError): vmap = {'_default': {'description': 'adult speaking English, clear friendly voice', 'seed': 1000, 'tags': 'adult speaking English, clear friendly voice'}}
        vmap = {'_default': vmap.get('narrator') or vmap['_default']}
        tried = []
        cands = candidates()
        if not cands: studio.die('found no finished voice job in the Studio to copy the format from. Make one short line in the Studio\'s voice tab, then run this again.')
        for label, kind, params, job in cands:
            flips = [{}] + [d for d in ({'asr': False}, {'live': False}, {'asr': False, 'live': False}) if all(k in params for k in d)]
            for d in flips:
                base = dict(params, **d)
                log(f'Testing one voice take with {label} ({job.get("id")})' + (f', with {", ".join(f"{k} off" for k in d)}' if d else '') + '...')
                why = try_one(kind, base, vmap)
                if why is None:
                    log('  it worked: every line will be sent this way.')
                    found['t'] = (kind, base, job); return found['t']
                log('  the Studio failed it. Its answer: ' + why[:1500]); tried.append(why)
        studio.die('every way of sending a voice take failed inside the Studio, so nothing was recorded. '
                   'Make one short line in the Studio\'s voice tab and check that it plays, then run the batch again.\n'
                   'The Studio\'s last answer: ' + (tried[-1] if tried else '')[:2500])

    studio.DOWN_TEXT = 'is not answering'
    studio.template = template
