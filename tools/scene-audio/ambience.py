#!/usr/bin/env python3
"""tools/scene-audio/ambience.py: the air of a scene, made in code, to lie very quietly under its music and voices.

  python3 tools/scene-audio/ambience.py [--wav DIR]   writes site/scene-audio/homecoming-night.mp3 (136 s, the length of the film)

homecoming-night: an open hill at night. Wind that rises and falls in slow gusts, the grass moving with it, nothing else:
no crickets, no birds, no traffic, because the scene is meant to be quiet and nothing high may sound (AGENTS.md "Music and
sound": nothing strong above 1 kHz). It fades in over the first black and out with the last one (site/homecoming/film.js DUR).
Stereo, with each side's noise its own, so it sounds like open air and not like a speaker. The same file every time (fixed seed).
Played only if the film's player adds it: tools/scene-audio/README.md has the hook. Needs numpy and ffmpeg."""
import os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); SR = 44100

def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    g = 1 / np.sqrt(1 + (f / hi) ** 8) * (1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** 4)); return np.fft.irfft(X * g, len(x))

def slow(n, rng, rates=(.03, .07, .13, .21)):
    """a slowly wandering level between 0 and 1: a few sines at unrelated slow rates"""
    t = np.arange(n) / SR; v = sum(np.sin(2 * np.pi * r * rng.uniform(.8, 1.2) * t + rng.uniform(0, 6.3)) / (i + 1) for i, r in enumerate(rates))
    v = (v - v.min()) / (v.max() - v.min()); return v

def night(secs=136.0, seed=7):
    rng = np.random.default_rng(seed); n = int(secs * SR); out = []
    gust = slow(n, rng) ** 1.6
    for side in range(2):
        r = np.random.default_rng(seed * 10 + side)
        body = band(r.normal(size=n), 60, 380) * (.35 + .65 * gust)                    # the wind itself
        whistle = band(r.normal(size=n), 300, 750) * (gust ** 3) * .25                 # only in the strongest gusts
        grass = band(r.normal(size=n), 250, 900) * np.clip(slow(n, r, (.4, .9, 1.7)) - .55, 0, None) * (.3 + gust) * .8   # the grass moving
        out.append(body + whistle + grass)
    x = np.stack(out, 1); x /= np.abs(x).max()
    t = np.arange(n) / SR; fade = np.minimum(1, t / 4.0) * np.clip((secs - .6 - t) / 3.0, 0, 1)
    return x * fade[:, None]

def main(argv):
    d = os.path.join(ROOT, 'site', 'scene-audio'); os.makedirs(d, exist_ok=True)
    x = night(); x = x * (10 ** (-45 / 20) / np.sqrt(np.mean(x ** 2)))                  # about -45 dB on average, some 16 dB under the music: under everything else
    x = np.clip(x, -.5, .5)
    X = np.abs(np.fft.rfft(x[:, 0])) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR)
    hi = X[f > 1000].sum() / X.sum(); mid = (X * f).sum() / X.sum(); print(f'homecoming-night: {len(x) / SR:.0f} s, middle {mid:.0f} Hz, above 1 kHz {hi * 100:.2f}%')
    if hi > .02 or mid > 600: sys.exit('homecoming-night is too bright')
    path = os.path.join(d, 'homecoming-night.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k', path],
                   input=x.astype('<f4').tobytes(), check=True)
    if '--wav' in argv:
        w = argv[argv.index('--wav') + 1]; os.makedirs(w, exist_ok=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, os.path.join(w, 'homecoming-night.wav')], check=True)

if __name__ == '__main__': main(sys.argv[1:])
