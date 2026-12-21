#!/usr/bin/env python3
"""tools/music/loops.py: finds where each Imagination Studio track can loop without a gap, and how loud to play it.

  python3 tools/music/loops.py [repo]     writes site/music/studio-loops.json, then site/music/index.js

A Studio song starts, plays and fades out, so looping the whole file leaves a hole at every turn. For each
site/music/<id>.studio.* this finds a = the point to jump back to and b = the point to jump from, before the fade, where
the music sounds most alike (site/music.js blends the two over FADE seconds). A song with no two places alike enough (or with
silences inside the loop) gets loops false: it plays once to b, before its fade, and the 8-bit version takes over there. gain evens the track out with the 8-bit
version of the same theme, which is mixed louder. Needs numpy and ffmpeg. Run it after new Studio tracks arrive."""
import json, os, re, subprocess, sys
import numpy as np

SR, HOP, WIN, FADE, LIKE = 22050, 512, 2048, .35, .5
FPS = SR / HOP

def pcm(path):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, '<f4')

def features(x):
    """one row per frame: energy in 40 log-spaced bands, each row scaled to length 1; and each frame's level in dB"""
    n = 1 + (len(x) - WIN) // HOP
    fr = np.lib.stride_tricks.sliding_window_view(x, WIN)[::HOP][:n] * np.hanning(WIN)
    mag = np.abs(np.fft.rfft(fr, axis=1))
    edge = np.unique(np.geomspace(3, mag.shape[1] - 1, 41).astype(int))
    band = np.log1p(20 * np.stack([mag[:, p:q].mean(1) for p, q in zip(edge[:-1], edge[1:])], 1))
    db = 20 * np.log10(np.sqrt((fr ** 2).mean(1)) + 1e-6)
    band = band - band.mean(0)
    return band / (np.linalg.norm(band, axis=1, keepdims=True) + 1e-9), db

def smooth(v, secs):
    k = max(1, int(secs * FPS)); return np.convolve(np.pad(v, (k // 2, k - 1 - k // 2), 'edge'), np.ones(k) / k, 'valid')

def loop_points(x):
    f, db = features(x)
    lvl = smooth(db, .8); body = np.median(lvl[int(FPS):])
    end = int(np.nonzero(lvl > body - 5)[0][-1] - .4 * FPS)            # the last moment before the fade
    # some songs stop dead for a second or more: end before such a hole in the second half, and never repeat a holey stretch
    fast = smooth(db, .1); hole = fast < body - 14; n = int(.8 * FPS)
    stop = next((i for i in range(end // 2, end - n) if hole[i:i + n].all()), None)
    if stop: end = stop
    look = int(2 * FPS)                                                 # compare the 2 s that lead into each point
    lo = max(look, int(FADE * FPS) + 1); shortest = max(int(8 * FPS), int(.55 * end))
    best = (-1, lo, end)
    for b in range(max(lo + shortest, end - int(9 * FPS)), end + 1):
        A = np.arange(lo, b - shortest + 1)
        if not len(A): continue
        s = np.zeros(len(A))
        for k in range(look): s += (f[A - k] * f[b - k]).sum(1)
        s = s / look - np.abs(lvl[A] - lvl[b]) * .02 + (b - A) / len(f) * .08     # alike, equally loud, and rather long
        i = int(np.argmax(s))
        if s[i] > best[0]: best = (float(s[i]), int(A[i]), b)
    _, a, b = best
    # line the two waves up to the sample, so the blend does not cancel
    holes = float(hole[a:b].mean())
    a, b, w, r = a * HOP, b * HOP, int(FADE * SR), HOP
    ref = x[b - w:b]; cc = [float(np.dot(x[a + d - w:a + d], ref) / (np.linalg.norm(x[a + d - w:a + d]) + 1e-9)) if a + d - w >= 0 else -9 for d in range(-r, r + 1)]
    a += int(np.argmax(cc)) - r
    return a / SR, b / SR, best[0] if holes < .08 else -1, end / FPS

rms = lambda x: float(np.sqrt((x ** 2).mean()))

def main(root):
    d = os.path.join(root, 'site', 'music'); out = {}
    for name in sorted(os.listdir(d)):
        m = re.match(r'^([a-z0-9-]+)\.studio\.(mp3|m4a)$', name)
        if not m: continue
        x = pcm(os.path.join(d, name)); a, b, score, b_end = loop_points(x)
        synth = next((os.path.join(d, m.group(1) + e) for e in ('.mp3', '.m4a') if os.path.exists(os.path.join(d, m.group(1) + e))), None)
        want = rms(pcm(synth)) if synth else .2
        ok = score >= LIKE
        if not ok: b = min(b_end, len(x) / SR)
        gain = min(want / rms(x[int(a * SR):int(b * SR)]), 1.8 / float(np.abs(x).max()))      # 1.8: peaks stay well under full scale at the player's volume
        out[m.group(1)] = {'from': round(a, 4), 'to': round(b, 4), 'loops': ok, 'gain': round(max(.6, gain), 2)}
        print(f'  {m.group(1):15s} file {len(x) / SR:5.1f} s, {f"loops {a:5.2f} to {b:5.2f}" if ok else f"plays once to {b:5.2f}"}, likeness {score:.2f}, gain {out[m.group(1)]["gain"]}')
    json.dump(out, open(os.path.join(d, 'studio-loops.json'), 'w'), indent=1)
    import importlib.util
    sp = importlib.util.spec_from_file_location('studio_music', os.path.join(root, 'tools', 'music', 'studio-music.py'))
    sm = importlib.util.module_from_spec(sp); sp.loader.exec_module(sm); sm.manifest(root)

if __name__ == '__main__':
    main(os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')))
