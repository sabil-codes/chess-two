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

def lines_of(film):
    """(LINES as [(t, d)], TURN) from a film.js, read with node so the seconds are exactly the film's"""
    import json
    js = 'const f=require(process.argv[1]);const src=require("fs").readFileSync(process.argv[1],"utf8");const m=src.match(/var TURN = ([\\d.]+)/);console.log(JSON.stringify({L:f.LINES.map(l=>[l.t,l.d]),turn:m?+m[1]:105.9}))'
    r = subprocess.run(['node', '-e', js, os.path.abspath(film)], capture_output=True, text=True)
    if r.returncode: sys.exit('could not read ' + film + ': ' + r.stderr[-300:])
    d = json.loads(r.stdout); return d['L'], d['turn']

def ramp(t, pts):
    """a level that goes through (seconds, level) points in straight lines"""
    a = np.array(pts, dtype=float); return np.interp(t, a[:, 0], a[:, 1])

def breath(rng, secs, bright, inhale=True):
    """one breath through the nose: soft air, rising for an inhale, falling for an exhale"""
    n = int(secs * SR); t = np.arange(n) / SR; u = t / secs
    env = np.sin(np.pi * u) ** 2 * (np.minimum(1, u * 1.6) if inhale else np.minimum(1, (1 - u) * 1.6))
    return band(rng.normal(size=n), 220 * bright, 950 * bright) * env

def rustle(rng, secs):
    """grass and a collar moving as he turns his head: soft crackle in short bunches"""
    n = int(secs * SR); t = np.arange(n) / SR; x = band(rng.normal(size=n), 250, 950) * np.sin(np.pi * t / secs) ** 1.2
    clicks = np.zeros(n)
    for c in rng.uniform(.05, secs - .05, 40): i = int(c * SR); m = min(n - i, int(.012 * SR)); clicks[i:i + m] += rng.normal(size=m) * np.exp(-np.arange(m) / (.003 * SR))
    return x + band(clicks, 300, 1000) * 1.5

def night(film, secs=136.0, seed=7):
    """the hill at night, following the picture's own clocks (tools/scene-audio/README.md, the prologue's cue sheet)"""
    L, turn = lines_of(film); rng = np.random.default_rng(seed); n = int(secs * SR); t = np.arange(n) / SR
    speaking = np.zeros(n, bool)
    for a, d in L: speaking[int(max(0, a - .15) * SR):int((a + d + .25) * SR)] = True
    gust = .62 + .38 * np.sin(t * .23 + 1.1) * np.sin(t * .11 + .4)                    # film.js gust(t): the grass moves with it
    # in his point of view he stops hearing the wind; it comes back with his blink at 90.75 s, softly, through the quiet to 98 s
    wind_lv = ramp(t, [(0, 1), (45.5, 1), (48.5, .06), (90.75, .06), (98, .3), (102.5, 1), (secs, 1)])
    town_lv = ramp(t, [(0, .9), (34, .9), (37.5, 0), (110.5, 0), (114, .9), (126, .6), (128.5, 0), (secs, 0)])
    out = []
    for side in range(2):
        r = np.random.default_rng(seed * 10 + side)
        w = band(r.normal(size=n), 60, 380) * (.15 + .85 * ((gust - .24) / .76) ** 2.2) + band(r.normal(size=n), 250, 800) * np.clip(gust - .85, 0, None) * 2.5
        town = band(r.normal(size=n), 35, 140) * .22 + np.sin(2 * np.pi * 59.7 * t + side) * .012   # a far-off town: a low hum, no detail
        out.append(w * wind_lv + town * town_lv)
    x = np.stack(out, 1)
    k = int(.4 * SR); duck = np.convolve(speaking.astype(float), np.ones(k) / k, 'same'); x *= (1 - .7 * duck)[:, None]   # the air steps back while anyone speaks
    for c in (20.0, 31.0):                                                             # one car far across the valley, each time
        m = int(5 * SR); u = np.arange(m) / m; car = band(rng.normal(size=m), 45, 260) * np.sin(np.pi * u) ** 3 * .25
        a = int((c - 2.5) * SR); pan = np.array([.5 + .4 * (u - .5), .5 - .4 * (u - .5)]).T; x[a:a + m] += car[:, None] * pan * 2
    near = np.zeros(n)
    def put(y, at, g=1.):
        a = int(at * SR); b = min(n, a + len(y))
        if a < 0 or a >= n or speaking[a:b].any(): return
        near[a:b] += y[:b - a] * g
    for lo, hi, him, her in ((35.0, 46.9, (5.1, .3), (4.3, 2.2)), (98.0, 113.2, (5.0, 1.1), (4.2, 3.0))):   # the two close shots (film.js BREATH)
        for (per, ph), bright, g in ((him, .85, .8), (her, 1.05, .6)):
            k = np.ceil((lo / per) + ph / 6.283)
            while True:
                s0 = (k - ph / 6.283) * per
                if s0 > hi - per / 2: break
                if s0 >= lo: put(breath(rng, per * .42, bright), s0, g); put(breath(rng, per * .48, bright * .9, False), s0 + per / 2, g * .6)
                k += 1
    for at, bright in ((38.6, .85), (98.6, .85), (43.5, 1.05)):                         # the breath just before he, or she, first speaks
        y = breath(rng, .55, bright); a = int((at - .62) * SR); near[a:a + len(y)] += y * 1.3
    y = rustle(rng, 1.9); a = int(turn * SR); near[a:a + len(y)] += y[:n - a] * .9          # he turns his head to her in the grass
    x = x / np.sqrt(np.mean(x ** 2)) + (near / (np.abs(near).max() + 1e-9) * 1.4)[:, None]
    fade = np.minimum(1, t / 4.0) * np.clip((secs - .6 - t) / 3.0, 0, 1)
    return x * fade[:, None]

def main(argv):
    d = os.path.join(ROOT, 'site', 'scene-audio'); os.makedirs(d, exist_ok=True)
    film = argv[argv.index('--film') + 1] if '--film' in argv else os.path.join(ROOT, 'site', 'homecoming', 'film.js')
    x = night(film); x = x * (10 ** (-45 / 20) / np.sqrt(np.mean(x ** 2)))                  # about -45 dB on average, some 16 dB under the music: under everything else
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
