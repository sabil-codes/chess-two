#!/usr/bin/env python3
"""tools/scene-audio/foley.py: the board's wood and felt sounds, modelled on the real thing instead of three sine tones.

  python3 tools/scene-audio/foley.py            writes site/sounds/<name>.mp3, <name>-2.mp3 ... and updates site/sounds/index.js
  python3 tools/scene-audio/foley.py --wav DIR  also writes each one as a .wav, to listen to

How a weighted, felted piece sounds when it meets a wooden board:
  - the touch is a short soft push (a half-sine of force; felt makes it last 2 to 5 ms, which itself keeps the sound low),
  - the board rings in its own modes (a plate: frequencies from (m/a)^2 + (n/b)^2, each decaying faster the higher it is,
    loudest where the piece lands, so every spot on the board sounds a little different),
  - the table under the board gives a low short thump, and the room adds a faint, short tail.
Each frequent sound has four takes, with the touch, the spot and the room changed a little, and site/sfx.js picks a
different one each time, so a long game never sounds like the same sample again and again.

Made only in code: no recordings, nothing to credit. It keeps the site's sound rule (AGENTS.md "Music and sound"):
it measures every take with soft-sounds.py's own ear() and stops if one is sharp (over 6% above 2 kHz, or its middle above
900 Hz). Run it after tools/music/soft-sounds.py, which writes the piano sounds and would otherwise put the old wood
sounds back. Needs numpy and ffmpeg."""
import hashlib, importlib.util, json, os, re, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
_sp = importlib.util.spec_from_file_location('soft', os.path.join(ROOT, 'tools', 'music', 'soft-sounds.py'))
soft = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(soft)
SR = soft.SR; ear = soft.ear; low = soft.low
TAKES = 4

def t_(secs): return np.arange(int(secs * SR)) / SR

def touch(ms, secs, rng):
    """the force of the piece meeting the board: a half-sine about ms long, with a little felt grain on it"""
    x = np.zeros(int(secs * SR)); n = max(4, int(ms / 1000 * SR))
    x[:n] = np.sin(np.pi * np.arange(n) / n) * (1 + .08 * rng.normal(size=n))
    return x

def board(secs, rng, size=(.46, .46), f1=150., q=38., spot=None, n=7):
    """the impulse response of a wooden board struck at spot (x, y in 0..1): its plate modes up to about 2.4 kHz"""
    a, b = size; sx, sy = spot if spot else (rng.uniform(.15, .85), rng.uniform(.15, .85)); t = t_(secs); h = np.zeros_like(t)
    base = (1 / a ** 2 + 1 / b ** 2)
    for m in range(1, n + 1):
        for k in range(1, n + 1):
            f = f1 * ((m / a) ** 2 + (k / b) ** 2) / base * rng.uniform(.97, 1.03)   # wood is never exactly even
            if f > 2400: continue
            amp = np.sin(m * np.pi * sx) * np.sin(k * np.pi * sy) / (1 + f / 400)    # higher modes are weaker
            dec = q / (np.pi * f) * rng.uniform(.8, 1.2)                             # and die away sooner
            h += amp * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-t / dec)
    return h

def thump(f, dec, secs):
    t = t_(secs); return np.sin(2 * np.pi * f * t) * np.exp(-t / dec) * np.minimum(1, t / .002)

def room(x, rng, mix=.09, rt=.28):
    """a small furnished room: a few early reflections and a short dark tail"""
    n = int(rt * SR); t = np.arange(n) / SR; ir = low(rng.normal(size=n), 1200) * np.exp(-t * 6.9 / rt); ir /= np.abs(ir).max()
    for ms, g in ((6.5, .5), (11, .35), (17.5, .25), (23, .18)): ir[int(ms / 1000 * SR)] += g * rng.uniform(.8, 1.2)
    wet = np.convolve(x, ir)[:len(x) + n]; out = np.zeros(len(wet)); out[:len(x)] = x
    return out + wet / (np.abs(wet).max() + 1e-9) * np.abs(x).max() * mix

def conv(a, b): return np.convolve(a, b)[:max(len(a), len(b))]

def felt_slide(secs, rng, lo=260, hi=700, rough=.35):
    """a felt base sliding on wood: soft noise that swells with speed, with the grain of the board in it"""
    t = t_(secs); env = np.sin(np.pi * np.minimum(1, t / secs)) ** 1.5
    grain = 1 + rough * np.sin(2 * np.pi * np.cumsum(rng.uniform(18, 34, len(t))) / SR)
    return (low(rng.normal(size=len(t)), lo) * .7 + low(rng.normal(size=len(t)), hi) * .3) * env * grain

def place(rng, ms=3.2, secs=.32, f1=150, weight=1., table=.5):
    """a piece set down on the board"""
    x = conv(touch(ms * rng.uniform(.85, 1.15), secs, rng), board(secs, rng, f1=f1 * rng.uniform(.95, 1.05)))
    x = x / (np.abs(x).max() + 1e-9) + table * weight * thump(rng.uniform(78, 92), .03, secs)
    return room(low(x, 1500), rng)

def knock(rng, secs=.35):
    """wood on wood: one piece knocking another off (a harder, shorter touch, then the taken piece falls)"""
    hit = conv(touch(1.1 * rng.uniform(.9, 1.1), secs, rng), board(secs, rng, size=(.04, .05), f1=620, q=22, n=4))   # the two pieces, small and stiff
    hit = low(hit / (np.abs(hit).max() + 1e-9), 1300)
    fall = np.zeros(len(hit)); d = int(rng.uniform(.07, .1) * SR); p = place(rng, ms=2.4, secs=secs - .1, f1=135, table=.7)
    fall[d:d + len(p)] = p[:len(fall) - d] * .55
    land = place(rng, ms=3.4, secs=secs, f1=150)
    return room(hit * .8 + fall + land[:len(hit)] * .9, rng, mix=.07)

def tap(rng, ms=2.0, secs=.14, f1=210):
    """a light tap of a finger or a piece's edge: select, click"""
    x = conv(touch(ms * rng.uniform(.9, 1.1), secs, rng), board(secs, rng, f1=f1, q=26, n=5)); return room(low(x, 1400), rng, mix=.05, rt=.2)

def thrown(rng, secs=.5, hi=650):
    """a piece pushed hard across the felt (dash, whoosh): it slides, and stops against nothing"""
    return room(felt_slide(secs, rng, hi=hi), rng, mix=.06)

def punch(rng, secs=.3):
    """a soft heavy hit, as on a padded board (hit)"""
    x = conv(touch(5.5 * rng.uniform(.9, 1.1), secs, rng), board(secs, rng, f1=110, q=30)); x = x / (np.abs(x).max() + 1e-9) + .8 * thump(rng.uniform(62, 74), .06, secs)
    return room(low(x, 900), rng)

# name: (how, loudness in dB as soft-sounds.py's ear() measures it). Same levels as soft-sounds.py, so nothing jumps out.
OFTEN, EVENT = soft.OFTEN, soft.EVENT
FOLEY = {
    'move':    (lambda r: place(r, ms=3.0, secs=.26), OFTEN),
    'land':    (lambda r: place(r, ms=3.6, secs=.34, f1=135, table=.7), OFTEN + 1),
    'select':  (lambda r: tap(r, ms=2.2, f1=200), OFTEN - 2),
    'click':   (lambda r: tap(r, ms=1.8, secs=.1, f1=230), OFTEN - 5),
    'capture': (lambda r: knock(r), EVENT + 1),
    'hit':     (lambda r: punch(r), OFTEN),
    'dash':    (lambda r: thrown(r, .24, 600), OFTEN - 1),
    'whoosh':  (lambda r: thrown(r, .55, 520), OFTEN),
    'emote':   (lambda r: tap(r, ms=2.6, secs=.2, f1=250), OFTEN),
}

def finish(x, want):
    x = np.asarray(x, dtype=float); x = x * 10 ** ((want - ear(x)[0]) / 20); x = x * min(1, .7 / np.abs(x).max())
    e = np.abs(x); last = np.where(e > e.max() * 10 ** (-55 / 20))[0][-1]; x = x[:min(len(x), last + int(.03 * SR))]   # no silent tail
    m = min(int(.03 * SR), len(x) // 4); x[-m:] *= np.linspace(1, 0, m); return x

def make(name, i):
    """one take, the same every time it is made (the seed is the name and the take)"""
    rng = np.random.default_rng(int(hashlib.sha256(f'{name}-{i}'.encode()).hexdigest()[:8], 16))
    how, want = FOLEY[name]; return finish(how(rng), want)

def check(name, x):
    loud, mid, hi = ear(x)
    problem = name + ' is too sharp' if hi > .06 or mid > 900 else None
    return loud, mid, hi, problem

def main(argv):
    wav = argv[argv.index('--wav') + 1] if '--wav' in argv else None
    d = os.path.join(ROOT, 'site', 'sounds'); idx_path = os.path.join(d, 'index.js'); src = open(idx_path, encoding='utf8').read()
    have = json.loads(src[src.index('{'):src.rindex('}') + 1])
    for k in [k for k in have if re.match(r'^(%s)-\d+$' % '|'.join(FOLEY), k)]: have.pop(k)     # old takes go; this run writes them all again
    for name in FOLEY:
        for i in range(1, TAKES + 1):
            x = make(name, i); loud, mid, hi, prob = check(name, x)
            out = name if i == 1 else f'{name}-{i}'
            print(f'  {out:10s} {len(x) / SR:4.2f} s  {loud:6.1f} dB  middle {mid:4.0f} Hz  above 2 kHz {hi * 100:.1f}%')
            if prob: sys.exit(prob)
            path = os.path.join(d, out + '.mp3')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', path],
                           input=x.astype('<f4').tobytes(), check=True)
            if wav: os.makedirs(wav, exist_ok=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, os.path.join(wav, out + '.wav')], check=True)
            have[out] = 'mp3?v=' + hashlib.sha256(open(path, 'rb').read()).hexdigest()[:8]
    with open(idx_path, 'w', encoding='utf8') as f:
        f.write('// site/sounds/index.js: GENERATED by tools/music/soft-sounds.py, then tools/scene-audio/foley.py (the wood and felt sounds and their takes). The sound effect files that exist (site/sfx.js plays them).\n')
        f.write('window.SquarelessSounds = ' + json.dumps(dict(sorted(have.items())), separators=(',', ':')) + ';\n')

if __name__ == '__main__': main(sys.argv[1:])
