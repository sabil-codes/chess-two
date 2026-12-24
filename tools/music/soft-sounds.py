#!/usr/bin/env python3
"""tools/music/soft-sounds.py: every board and menu sound of the site, short, low and soft: felt, wood and a quiet piano.

  python3 tools/music/soft-sounds.py <piano dir>     writes site/sounds/<name>.mp3 and site/sounds/index.js

<piano dir> is the one tools/music/calm.py uses (its docstring says where the notes come from and whom to credit). The
endings of a game share their first chord with the music that follows. No sound may be shrill: main() measures each one
and stops when more than 6% of what the ear gets is above 2 kHz, or its middle sits above 900 Hz. Needs numpy, ffmpeg."""
import hashlib, importlib.util, json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('calm', os.path.join(HERE, 'calm.py')); calm = importlib.util.module_from_spec(sp); sp.loader.exec_module(calm)
SR = calm.SR; ROOT = calm.ROOT; rng = np.random.default_rng(11); piano = None

def t_(secs): return np.arange(int(secs * SR)) / SR
def low(x, f):                                          # a gentle low-pass
    X = np.fft.rfft(x, len(x) * 2); q = np.fft.rfftfreq(len(x) * 2, 1 / SR); return np.fft.irfft(X / np.sqrt(1 + (q / f) ** 6))[:len(x)]
def thud(f0, f1, dec, secs=None):                       # a soft drum skin
    t = t_(secs or dec * 6); return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .025)) / SR) * np.exp(-t / dec) * np.minimum(1, t / .004)
def wood(f, dec, secs=.25):                             # a felt-footed piece on a wooden board
    t = t_(secs); x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (dec * d)) for r, a, d in ((1, 1, 1), (2.31, .35, .55), (3.9, .10, .3)))
    return low((x + low(rng.normal(size=len(t)), 500) * np.exp(-t / .012) * .5) * np.minimum(1, t / .003), 1100)
def air(lo, hi, secs):                                  # a sleeve passing
    t = t_(secs); n = rng.normal(size=len(t)); u = np.sin(np.pi * t / secs) ** 2; return (low(n, lo) * (1 - u) * 2 + low(n, hi) * u) * u
def keys(notes, secs, touch=.4):                        # quiet piano: (seconds, note)
    x = np.zeros(int(secs * SR))
    for t, n in notes: y = piano.note(calm.midi(n), secs, touch).mean(1); a = int(t * SR); y = y[:len(x) - a]; x[a:a + len(y)] += y
    e = int(secs * .6 * SR); x[-e:] *= np.cos(np.linspace(0, np.pi / 2, e)) ** 2; return x
def mix(*parts):
    n = max(int(t * SR) + len(x) for t, x, g in parts); o = np.zeros(n)
    for t, x, g in parts: a = int(t * SR); o[a:a + len(x)] += x * g / np.abs(x).max()
    return o

# name: (how, loudness). What comes often is quietest: -33 pieces and picks, -28 events, -25 the end of a game
OFTEN, EVENT, END = -33, -28, -25
SOUNDS = {
 'move': (lambda: wood(170, .035, .16), OFTEN), 'land': (lambda: wood(125, .05, .24), OFTEN + 1), 'click': (lambda: wood(210, .018, .09), OFTEN - 5), 'select': (lambda: wood(235, .03, .14), OFTEN - 2),
 'capture': (lambda: mix((0, wood(118, .07, .4), 1), (.012, thud(105, 62, .09), .9), (.075, wood(150, .035, .2), .3)), EVENT + 1), 'hit': (lambda: thud(110, 66, .07), OFTEN),
 'dash': (lambda: air(180, 420, .22), OFTEN - 1), 'whoosh': (lambda: air(140, 460, .6), OFTEN),
 'check': (lambda: keys([(0, 'D4'), (.13, 'A3')], 1.1), EVENT), 'checkmate': (lambda: mix((0, thud(84, 46, .22), 1), (0, keys([(0, 'G1'), (.01, 'G2')], 1.8), .8)), EVENT),
 'win': (lambda: keys([(0, 'G2'), (.05, 'D3'), (.1, 'B3')], 1.8), END - 2), 'lose': (lambda: keys([(0, 'G2'), (.07, 'D3'), (.14, 'Bb3')], 1.8, .3), END - 3), 'draw': (lambda: keys([(0, 'G2'), (.05, 'D3'), (.1, 'A3')], 1.8, .3), END - 3),
 'emote': (lambda: wood(262, .045, .22), OFTEN), 'coin': (lambda: keys([(0, 'A3'), (.09, 'D4')], .7), EVENT - 3), 'ding': (lambda: keys([(0, 'D4'), (.1, 'F#4')], 1.2), EVENT - 1),
 'levelup': (lambda: keys([(0, 'D3'), (.11, 'A3'), (.22, 'D4'), (.33, 'F#4')], 1.9), EVENT), 'powerup': (lambda: keys([(0, 'G3'), (.1, 'D4'), (.2, 'A4')], 1.6), EVENT - 1),
 'sus': (lambda: keys([(0, 'D3'), (.28, 'C#3')], 1.3, .3), EVENT - 2), 'boing': (lambda: keys([(0, 'E3'), (.16, 'B2')], 1.1, .3), EVENT - 2),
 'drum': (lambda: mix((0, thud(78, 52, .2), .6), (.34, thud(70, 46, .32), 1)), EVENT), 'intro': (lambda: keys([(0, 'D2'), (.06, 'A2'), (.12, 'E3')], 2.2, .3), EVENT - 2),
 'notify': (lambda: keys([(0, 'D4'), (.2, 'G4'), (.4, 'D4')], 1.6, .45), EVENT + 1), 'turn': (lambda: keys([(0, 'G3')], .8, .3), EVENT - 3),
}

# (Dec 23) taken off the site at Yasseen's ask (cheap-sounding jingles and swooshes); site/sfx.js OFF lists them too
REMOVED = {'boing', 'sus', 'drum', 'coin', 'powerup', 'intro', 'whoosh'}

def ear(x):
    """-> loudness of its loudest 50 ms as the ear weighs it (dB), middle of its energy (Hz), share above 2 kHz"""
    n = max(len(x), SR // 2) * 2; X = np.fft.rfft(x, n); f = np.fft.rfftfreq(n, 1 / SR); q = np.maximum(f, 1.) ** 2
    W = X * 1.2589 * 12194 ** 2 * q ** 2 / ((q + 20.6 ** 2) * np.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)); P = np.abs(W) ** 2; w = np.fft.irfft(W, n)[:len(x) + 2205]
    c = np.concatenate([[0], np.cumsum(w ** 2)]); return 10 * np.log10((c[2205:] - c[:-2205]).max() / 2205 + 1e-12), float((P * f).sum() / P.sum()), float(P[f > 2000].sum() / P.sum())

def main():
    global piano; piano = calm.Piano(sys.argv[1]); d = os.path.join(ROOT, 'site', 'sounds'); have = {}
    for name, (make, want) in SOUNDS.items():
        if name in REMOVED: continue
        x = np.asarray(make()); x = x * 10 ** ((want - ear(x)[0]) / 20); x = x * min(1, .7 / np.abs(x).max()); m = min(400, len(x) // 4); x[-m:] *= np.linspace(1, 0, m)
        loud, mid, hi = ear(x); print(f'  {name:10s} {len(x) / SR:4.2f} s  {loud:6.1f} dB  middle {mid:4.0f} Hz  above 2 kHz {hi * 100:.1f}%')
        if hi > .06 or mid > 900: sys.exit(name + ' is too sharp')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', os.path.join(d, name + '.mp3')], input=x.astype('<f4').tobytes(), check=True); have[name] = 'mp3?v=' + hashlib.sha256(open(os.path.join(d, name + '.mp3'), 'rb').read()).hexdigest()[:8]   # browsers keep a sound for a day: a new one gets a new address
    with open(os.path.join(d, 'index.js'), 'w') as f:
        f.write('// site/sounds/index.js: GENERATED by tools/music/soft-sounds.py. The sound effect files that exist (site/sfx.js plays them).\n')
        f.write('window.SquarelessSounds = ' + json.dumps(dict(sorted(have.items())), separators=(',', ':')) + ';\n')

if __name__ == '__main__': main()
