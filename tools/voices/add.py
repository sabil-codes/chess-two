#!/usr/bin/env python3
"""tools/voices/add.py: records only the lines that have no recording yet, with Kokoro (open text to speech,
Apache-2.0), and adds them to site/voices/index.js. The recordings already there are never touched, so new story lines
don't mean making everything again. Voices are blends of Kokoro's stock voices, never a copy of a real person's voice.

Usage: node tools/voices/collect.mjs /tmp/lines.json
       add.py /tmp/lines.json kokoro-v1.0.onnx voices-v1.0.bin [workers]
Model files: github.com/thewh1teagle/kokoro-onnx releases, model-files-v1.0. Needs ffmpeg."""
import json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor, as_completed

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'site', 'voices'); INDEX = os.path.join(OUT, 'index.js')
# two voices, the share of the first, speed, pitch. A voice from the character's part of the world gives the accent.
V = {
 'pada': ('bf_lily', 'af_bella', .6, 1.0, 1.14), 'narrator': ('bm_fable', 'bm_daniel', .6, .95, 1), 'story-curator': ('bm_lewis', 'bm_daniel', .7, .86, .96),
 'story-mahout': ('hm_omega', 'bm_george', .55, 1.0, .95), 'story-kavi': ('hm_psi', 'bm_fable', .55, .92, 1), 'story-envoy': ('hm_omega', 'bm_daniel', .5, 1.0, 1.04),
 'story-vizier': ('bm_george', 'hm_psi', .65, .92, .94), 'story-aladli': ('bm_lewis', 'hm_omega', .65, .9, .97), 'story-mawardi': ('am_onyx', 'hm_psi', .55, 1.02, 1), 'story-suli': ('bm_daniel', 'hm_psi', .6, .88, .98),
 'story-sumi': ('jm_kumo', 'bm_lewis', .55, .88, .98), 'story-teahouse': ('zm_yunjian', 'bm_george', .5, .94, .97), 'story-ras': ('am_fenrir', 'am_onyx', .6, 1.08, .96),
 'story-quill': ('bm_fable', 'bm_lewis', .6, .96, 1.05), 'story-warder': ('am_santa', 'am_fenrir', .6, 1.0, .9), 'story-alfonso': ('em_alex', 'bm_george', .55, .98, .97),
 'story-rabiosa': ('ef_dora', 'bf_isabella', .55, 1.06, 1), 'story-lucena': ('em_alex', 'am_puck', .5, 1.04, 1.06), 'story-ruylopez': ('em_santa', 'bm_daniel', .5, .94, .98),
 'story-greco': ('im_nicola', 'am_puck', .55, 1.08, 1.02), 'story-philidor': ('bm_fable', 'ff_siwis', .72, .94, 1), 'story-turk': ('bm_lewis', 'am_onyx', .6, .84, .88),
 'story-rookmachine': ('em_alex', 'am_echo', .5, .9, 1.1), 'story-papermachine': ('bm_daniel', 'bf_alice', .7, 1.0, 1.08), 'story-indigo': ('am_onyx', 'am_michael', .7, .86, .84),
 'story-zero': ('af_nicole', 'bf_emma', .5, .92, 1.06), 'story-coach': ('hf_alpha', 'bf_emma', .55, 1.02, 1), 'story-guest': ('af_sky', 'am_liam', .55, 1.1, 1.03)}
_k = None

def voice(who):
    # the first cast has no entry above: the blend render.py picks for them
    if who in V: return V[who]
    old = sys.argv; sys.argv = ['render.py'] + [''] * 5; sys.path.insert(0, HERE)
    try: import render
    finally: sys.argv = old
    site = json.load(open(os.path.join(HERE, '..', '..', 'content', 'site.json')))
    (a, wa), (b, _), _, speed = render.voice_for(who, site['story'].get('voices', {}).get(who.replace('story-', ''), 'en-GB'))
    return a, b, wa, speed, 1

def job(a):
    global _k
    line, model, voices = a
    import numpy as np
    if _k is None:
        import onnxruntime as ort
        from kokoro_onnx import Kokoro
        so = ort.SessionOptions(); so.intra_op_num_threads = 1
        _k = Kokoro.from_session(ort.InferenceSession(model, so, providers=['CPUExecutionProvider']), voices)
    v1, v2, w, speed, pitch = voice(line['who'])
    style = w * _k.get_voice_style(v1) + (1 - w) * _k.get_voice_style(v2)
    audio, sr = _k.create(line['text'], voice=style, speed=speed / pitch, lang='en-us' if v1[0] == 'a' else 'en-gb')
    audio = np.asarray(audio, dtype=np.float32); dur = len(audio) / sr; words = max(1, len(line['text'].split()))
    if dur > words * 1.1 + 3 or dur < .12 * words or float(np.sqrt(np.mean(audio ** 2))) < .008: return line['key'], f"{line['who']}: {dur:.1f}s for {line['text']}"
    path = os.path.join(OUT, line['key'] + '.mp3'); tmp = path + '.part.mp3'
    fx = (f'asetrate={int(sr * pitch)},aresample={sr},' if pitch != 1 else '') + 'loudnorm=I=-16:TP=-1.5'
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', fx, '-ar', '24000', '-b:a', '40k', tmp],
                       input=(np.clip(audio, -1, 1) * 32767).astype('<i2').tobytes(), capture_output=True)
    if r.returncode: return line['key'], r.stderr.decode()[:200]
    os.replace(tmp, path); return line['key'], None

def index(): t = open(INDEX, encoding='utf8').read(); return t, json.loads(t[t.index('{'):t.rindex('}') + 1])
def save(add): # read again just before writing, so nothing already there is lost
    t, c = index(); c.update(add); open(INDEX, 'w', encoding='utf8').write(t[:t.index('{')] + json.dumps(dict(sorted(c.items())), separators=(',', ':')) + t[t.rindex('}') + 1:])

if __name__ == '__main__':
    lines, model, voices = sys.argv[1:4]; todo = [l for l in json.load(open(lines)) if l['key'] not in index()[1]]
    done, bad = {}, []
    with ProcessPoolExecutor(int(sys.argv[4]) if len(sys.argv) > 4 else 3) as ex:
        for i, f in enumerate(as_completed([ex.submit(job, (l, model, voices)) for l in todo]), 1):
            k, problem = f.result()
            if problem: bad.append(problem)
            else: done[k] = 1
            if i % 40 == 0: save(done); print(i, 'of', len(todo), flush=True)
    save(done); print('recorded', len(done), 'problems', bad)
