#!/usr/bin/env python3
"""tools/music/calm.py: the quiet piano music of Squareless Chess: seven short pieces and three endings.

  python3 tools/music/calm.py <piano dir>              writes site/music/*.mp3 and site/music/index.js
  python3 tools/music/calm.py <piano dir> --wav <dir>  also writes each piece as a .wav

Every piece was written for this game, note by note, in the tables below: few notes, wide spaces, nothing above E5.
They are played by a sampled grand at its softest touches, darkened to sound like felt, in a made-up room. <piano dir>
holds v1, v3, v5 and v7 with the .ogg files of the npm packages @audio-samples/piano-velocity1, 3, 5 and 7: the
Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0 (credited on the About page; keep that line).
Needs numpy and ffmpeg. Same dice every time, so the same recording every time."""
import hashlib, json, os, re, subprocess, sys
import numpy as np

SR = 44100
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(n):
    m = re.match(r'^([A-G])(#|b)?(-?\d)$', n); return STEP[m[1]] + {'#': 1, 'b': -1, None: 0}[m[2]] + 12 * (int(m[3]) + 1)

# Each bar: the left hand, low to high | the right hand as beat:note:length in beats. pattern: when the left hand's notes fall.
PIECES = {
 'evening-board': dict(title='Evening Board', bpm=56, beats=4, pattern=(0, 1, 2, 3), pad=.5, bars='''
  D2 A2 F#3 |
  B1 F#2 D3 | 2:F#4:1 3:E4:1
  G2 D3 B3 | 0:A4:3
  A1 E2 D3 | 2:F#4:1 3:E4:1
  D2 A2 F#3 | 0:D4:3
  F#2 C#3 A3 | 1:A4:1 2:C#5:2
  G2 D3 B3 | 0:B4:2 2:A4:1 3:F#4:1
  E2 B2 G3 | 0:G4:2 2:F#4:2
  A1 E2 D3 | 0:E4:4
  B1 F#2 D3 | 0:D4:2 2:F#4:1 3:A4:1
  G2 D3 F#3 | 0:D5:2 2:C#5:1 3:A4:1
  F#2 C#3 A3 | 0:B4:1 1:A4:3
  E2 B2 G3 | 1:G4:1 2:F#4:1 3:E4:1
  G2 D3 Bb3 | 0:D4:2 2:E4:2
  D2 A2 F#3 | 0:F#4:4
  B1 F#2 D3 | 2:F#4:1 3:E4:1
  G2 D3 B3 | 0:A4:4
  G2 D3 Bb3 | 1:G4:1 2:E4:2
  D2 A2 E3 F#3 | 0:D4:2 2:A4:3
  D2 A2 D3 | 1:F#4:3'''),
 'long-way-home': dict(title='Long Way Home', bpm=70, beats=3, pattern=(0, 1, 2), pad=.35, bars='''
  A1 E3 A3 |
  G2 E3 C4 |
  A1 E3 A3 | 0:C5:2 2:B4:1
  G2 E3 C4 | 0:A4:3
  F2 E3 A3 | 1:G4:1 2:A4:1
  E2 G3 C4 | 0:E4:3
  D2 F3 A3 | 0:F4:1 1:G4:1 2:A4:1
  C2 E3 A3 | 0:C5:2 2:A4:1
  E2 A3 | 0:B4:3
  E2 G#3 |
  A1 E3 A3 | 0:C5:1 1:D5:1 2:E5:1
  G2 E3 C4 | 0:C5:3
  F2 E3 A3 | 1:A4:1 2:C5:1
  E2 G3 C4 | 0:G4:3
  D2 F3 A3 | 0:F4:1 1:A4:1 2:C5:1
  G1 D3 F3 | 0:B4:2 2:A4:1
  C2 G2 E3 | 0:G4:3
  E2 B2 D3 | 0:G#4:2 2:B4:1
  F2 C3 A3 | 0:A4:3
  E2 C3 G3 | 0:G4:3
  D2 A2 F3 | 0:F4:2 2:E4:1
  A1 E2 C3 | 0:C4:3
  F2 C3 A3 | 1:C5:1 2:B4:1
  G2 D3 B3 | 0:D5:3
  E2 A3 | 0:B4:3
  E2 G#3 |
  A1 E3 A3 | 0:C5:2 2:B4:1
  G2 E3 C4 | 0:A4:3
  F2 E3 A3 | 1:G4:1 2:A4:1
  E2 G3 C4 | 0:E4:3
  D2 F3 A3 | 0:F4:1 1:A4:2
  E2 G#3 D4 | 0:B4:3
  A1 E3 A3 | 0:C5:3
  A1 E3 B3 | 2:A4:4'''),
 'open-file': dict(title='Open File', bpm=50, beats=4, pattern=(0, .5, 1), pad=.6, bars='''
  F2 C3 A3 |
  | 1:E4:1 2:G4:3
  F2 D3 G3 | 1:B4:3
  | 2:A4:1 3:G4:1
  E2 B2 G3 | 1:D4:1 2:G4:2
  A1 E2 C3 | 0:E4:4
  D2 A2 F3 | 2:C5:2
  G2 D3 F3 | 0:B4:1 1:A4:1 2:D4:2
  C2 G2 E3 | 0:E4:4
  |
  F2 C3 A3 | 1:E4:1 2:G4:1 3:C5:1
  F2 D3 G3 | 0:B4:4
  Bb1 F2 D3 | 1:D4:1 2:F4:1 3:A4:1
  C2 G2 E3 | 0:G4:4
  A1 E2 C3 | 2:C5:1 3:B4:1
  D2 A2 F3 | 0:A4:2 2:E4:2
  F2 C3 A3 | 1:G4:3
  F2 C3 A3 | 1:E4:3'''),
 'second-thought': dict(title='Second Thought', bpm=58, beats=4, pattern=(0, 1.5, 3), pad=.45, bars='''
  C2 G2 Eb3 |
  Ab1 Eb2 C3 |
  C2 G2 Eb3 | 2:G4:1 3:F4:1
  Ab1 Eb2 C3 | 0:Eb4:4
  F2 C3 Ab3 | 2:Ab4:1 3:G4:1
  G1 D2 C3 | 0:D4:4
  C2 G2 Eb3 | 1:C5:1 2:Bb4:2
  Ab1 Eb2 C3 | 0:G4:4
  F2 C3 Ab3 | 1:Ab4:1 2:G4:1 3:F4:1
  G1 D2 B2 | 0:D4:2 2:F4:2
  Eb2 Bb2 G3 | 0:G4:4
  D2 Bb2 F3 | 2:Bb4:2
  Ab1 Eb2 C3 | 0:C5:3 3:Bb4:1
  G1 D2 Bb2 | 0:G4:4
  F2 C3 Ab3 | 1:Ab4:1 2:C5:2
  Db2 Ab2 F3 | 0:C5:2 2:Ab4:2
  C2 G2 Eb3 | 0:G4:4
  G1 D2 C3 | 2:F4:1 3:D4:1
  C2 G2 Eb3 | 0:Eb4:4
  Ab1 Eb2 C3 | 2:G4:1 3:Eb4:1
  F2 C3 Ab3 | 0:F4:2 2:D4:2
  C2 G2 Eb3 | 1:C4:3'''),
 'quiet-king': dict(title='Quiet King', bpm=45, beats=4, pattern=(0, 1, 2, 3), pad=.9, bars='''
  D2 A2 F3 |
  Bb1 F2 D3 | 2:D4:1 3:E4:1
  D2 A2 | 0:F4:4
  Bb1 F2 D3 | 2:E4:1 3:D4:1
  D2 A2 E3 | 0:A3:4
  G1 D2 Bb2 | 1:Bb3:1 2:D4:2
  A1 E2 G2 | 0:E4:4
  D2 A2 F3 | 0:D4:4
  Bb1 F2 D3 | 1:F4:1 2:A4:2
  C2 G2 E3 | 0:G4:2 2:E4:2
  F2 C3 E3 | 0:A4:4
  G1 D2 Bb2 | 2:Bb4:1 3:A4:1
  A1 E2 C#3 | 0:G4:2 2:E4:2
  D2 A2 | 0:F4:4
  Bb1 F2 D3 | 2:E4:2
  D2 A2 D3 | 1:D4:3'''),
 'lamplight': dict(title='Lamplight', bpm=62, beats=4, pattern=(0, 1, 2, 3), pad=.4, bars='''
  Eb2 Bb2 F3 G3 |
  C2 G2 Eb3 Bb3 |
  Eb2 Bb2 F3 G3 | 0:G4:3 3:F4:1
  C2 G2 Eb3 Bb3 | 0:Eb4:4
  Ab2 Eb3 C4 | 2:C5:1 3:Bb4:1
  Bb1 F2 Eb3 | 0:Ab4:2 2:F4:2
  G2 D3 Bb3 | 1:F4:1 2:Bb4:2
  C2 G2 Eb3 Bb3 | 0:G4:4
  Ab2 Eb3 C4 | 1:C5:3
  Ab2 Eb3 F3 B3 | 0:B4:2 2:Ab4:2
  G2 Eb3 Bb3 | 0:G4:4
  F2 C3 Ab3 | 2:Ab4:1 3:G4:1
  Bb1 F2 Eb3 | 0:F4:4
  Eb2 Bb2 F3 G3 | 0:Eb4:4
  C2 G2 Eb3 | 2:G4:1 3:Bb4:1
  Ab2 Eb3 C4 | 0:C5:4
  G2 D3 Bb3 | 0:Bb4:2 2:D5:2
  F2 C3 Ab3 | 0:C5:2 2:Ab4:2
  Bb1 F2 Eb3 | 0:F4:4
  Eb2 Bb2 G3 | 0:G4:4
  Ab2 Eb3 C4 | 2:C5:2
  Ab2 Eb3 F3 B3 | 0:B4:4
  Eb2 Bb2 G3 | 0:Bb4:4
  Eb2 Bb2 Eb3 G3 | 2:Eb4:3'''),
 'far-roads': dict(title='Far Roads', bpm=54, beats=4, pattern=(0, 1, 2.5), pad=.6, bars='''
  E2 B2 E3 |
  E2 B2 E3 | 1:B4:1 2:A4:1 3:G4:1
  D2 A2 F#3 | 0:F#4:2 2:D4:2
  E2 B2 E3 | 0:E4:4
  C2 G2 E3 | 1:G4:1 2:B4:2
  D2 A2 F#3 | 0:A4:4
  B1 F#2 D3 | 2:F#4:1 3:A4:1
  E2 B2 E3 | 0:G4:4
  A1 E2 C#3 | 1:C#5:1 2:B4:1 3:A4:1
  C2 G2 E3 | 0:E4:4
  G2 D3 B3 | 0:D5:2 2:B4:2
  D2 A2 F#3 | 0:A4:3 3:F#4:1
  A1 E2 C3 | 0:G4:2 2:E4:2
  B1 F#2 D3 | 0:D4:4
  E2 B2 E3 | 2:B4:1 3:A4:1
  C2 G2 E3 | 0:G4:4
  D2 A2 F#3 | 1:F#4:1 2:E4:1 3:D4:1
  E2 B2 E3 | 0:E4:4
  C2 G2 E3 | 2:B4:2
  E2 B2 E3 | 1:B3:3'''),
 # the endings of a game: a warm close, a low one, and one that stays open
 'victory': dict(title='A Good Ending', bpm=66, beats=4, pattern=(0, .12, .24, .36), pad=.5, bars='''
  G2 D3 B3 | 0:A4:1 1:B4:1 2:D5:2
  D2 A2 F#3 A3 | 0:A4:4'''),
 'defeat': dict(title='Tipped King', bpm=58, beats=4, pattern=(0, .15, .3, .45), pad=.5, bars='''
  G2 D3 Bb3 | 0:G4:1 1:F4:1 2:D4:2
  D2 A2 F3 | 0:A3:4'''),
 'draw': dict(title='Handshake', bpm=60, beats=4, pattern=(0, .15, .3, .45), pad=.5, bars='''
  G2 D3 A3 | 0:E4:2 2:D4:2
  A1 E2 D3 | 0:E4:4'''),
}
# which pieces each part of the site draws from, in turn, with a long breath between them (site/music.js)
THEMES = {
 'menu': ['evening-board', 'lamplight', 'open-file'], 'story': ['long-way-home', 'far-roads', 'evening-board'],
 'battle-easy': ['open-file', 'lamplight', 'far-roads'], 'battle-normal': ['open-file', 'second-thought', 'evening-board'],
 'battle-hard': ['second-thought', 'far-roads', 'open-file'], 'battle-master': ['second-thought', 'quiet-king', 'far-roads'],
 'battle-ch1': ['far-roads', 'long-way-home'], 'battle-ch2': ['lamplight', 'far-roads'], 'battle-ch3': ['second-thought', 'long-way-home'], 'battle-ch4': ['open-file', 'second-thought'], 'battle-ch5': ['evening-board', 'far-roads'],
 'boss-checkcaru': ['second-thought', 'quiet-king'], 'boss-magnum': ['quiet-king', 'second-thought'],
 'victory': ['victory'], 'defeat': ['defeat'], 'draw': ['draw'],
}

def notes_of(p):
    """-> [(seconds, midi, seconds held, touch 0..1, hand)], total seconds"""
    rng = np.random.default_rng(sum(map(ord, p['title']))); out = []; t = 0.0
    bars = [b.strip() for b in p['bars'].strip('\n').split('\n')]; n = len(bars); beat0 = 60 / p['bpm']; rung = []
    for i, bar in enumerate(bars):
        left, right = [x.strip() for x in bar.split('|')]
        slow = 1 + (.05 if i % 4 == 3 else 0) + (.10 if i == n - 2 else .2 if i == n - 1 else 0)           # a breath every four bars, and a slower end
        beat = beat0 * slow; arc = .86 + .14 * np.sin(np.pi * (i + .5) / n)                                 # a little fuller in the middle
        if left:                                                                                             # the pedal changes with the harmony
            for k in rung: k[2] = max(.4, t - k[0] + .12)
            rung = []
        L = left.split(); hold = beat * p['beats']
        for j, nm in enumerate(L):
            at = p['pattern'][min(j, len(p['pattern']) - 1)] + (0 if j < len(p['pattern']) else .5)
            k = [t + at * beat + rng.normal(0, .010), midi(nm), hold * 2, (.40 if j == 0 else .27) * arc * rng.uniform(.92, 1.08), 'L']; out.append(k); rung.append(k)
        for r in right.split():
            b, nm, ln = r.split(':'); peak = 1 + .10 * (midi(nm) - 67) / 7
            k = [t + float(b) * beat + rng.normal(.012, .010), midi(nm), max(float(ln) * beat * 1.15, .8), .50 * arc * peak * rng.uniform(.93, 1.07), 'R']; out.append(k)
            if float(ln) >= 2: rung.append(k); k[2] = hold * 2
        t += hold
    R = sorted((k for k in out if k[4] == 'R'), key=lambda k: k[0])
    for a, b in zip(R, R[1:]):                                                                               # a tune that moves by step lets go of the last note
        if abs(a[1] - b[1]) <= 2: a[2] = min(a[2], b[0] - a[0] + .05)
    for k in out: k[0] = max(0, k[0]); k[2] = min(k[2], t + 5 - k[0])
    return out, t + 5.5

# ---------- the piano ----------
LAYERS = [('v1', .22), ('v3', .38), ('v5', .56), ('v7', 1)]
class Piano:
    def __init__(self, d): self.d = d; self.c = {}
    def sample(self, v, m):
        """the nearest recorded note, darkened: felt between hammer and string"""
        if (v, m) not in self.c:
            nm = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m % 12] + str(m // 12 - 1)
            r = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(self.d, v, f'{nm}{v}.ogg'), '-ac', '2', '-ar', str(SR), '-t', '13', '-f', 'f32le', '-'], capture_output=True, check=True)
            x = np.frombuffer(r.stdout, '<f4').reshape(-1, 2).astype(np.float64)
            on = int(np.argmax(np.abs(x).max(1) > .04 * np.abs(x).max())); x = x[max(0, on - 90):]
            f = np.fft.rfftfreq(len(x), 1 / SR); fc = 1500 + 16 * max(0, m - 36) + {'v1': 0, 'v3': 150, 'v5': 300, 'v7': 450}[v]
            X = np.fft.rfft(x, axis=0) * (1 / np.sqrt(1 + (f / fc) ** 3) / (1 + (f / 5500) ** 6))[:, None]
            x = np.fft.irfft(X, len(x), axis=0); self.c[v, m] = x / np.sqrt((x[:SR] ** 2).mean() * 2)
        return self.c[v, m]
    def note(self, m, held, touch):
        v = next(n for n, top in LAYERS if touch <= top or n == 'v7'); base = min(range(21, 109, 3), key=lambda b: abs(b - m))
        x = self.sample(v, base); rate = 2 ** ((m - base) / 12); n = min(int((held + 1.2) * SR), int((len(x) - 2) / rate)); pos = np.arange(n) * rate; i = pos.astype(int); fr = (pos - i)[:, None]
        y = x[i] * (1 - fr) + x[i + 1] * fr
        a = int(.006 * SR); y[:a] *= np.sin(np.linspace(0, np.pi / 2, a))[:, None] ** 2                 # the blow itself is rounded off
        off = int(held * SR)
        if off < n: y[off:] *= np.exp(-np.arange(n - off) / (.22 * SR))[:, None]                          # the damper comes down slowly
        y[-min(n, 2000):] *= np.linspace(1, 0, min(n, 2000))[:, None]
        return y * touch ** 1.35

def room(x, secs=3.4, wet=.30, seed=5):
    """a made-up room: two seconds and a bit of soft, darkening noise after each note, different in each ear"""
    rng = np.random.default_rng(seed); n = int(secs * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2))
    for lo, hi, dec in ((60, 300, .95), (300, 900, .75), (900, 2200, .45), (2200, 4000, .2)):
        N = np.fft.rfft(rng.normal(size=(n, 2)), axis=0); f = np.fft.rfftfreq(n, 1 / SR); N *= ((f > lo) & (f <= hi))[:, None]
        b = np.fft.irfft(N, n, axis=0); ir += b / b.std() * np.exp(-t / dec)[:, None] * {60: .8, 300: 1, 900: .55, 2200: .2}[lo]
    ir *= np.clip((t - .018) / .06, 0, 1)[:, None]; ir /= np.sqrt((ir ** 2).sum(0))
    L = len(x) + n; F = 1 << int(np.ceil(np.log2(L))); w = np.fft.irfft(np.fft.rfft(x, F, axis=0) * np.fft.rfft(ir, F, axis=0), F, axis=0)[:len(x)]
    return x * (1 - wet * .5) + w * wet

def pad(notes, total, amount):
    """a breath of sound under the chords: plain soft tones that swell and fade over seconds"""
    n = int(total * SR); out = np.zeros((n, 2)); tt = np.arange(n) / SR
    for t, m, held, touch, hand in notes:
        if hand != 'L': continue
        m2 = m + 12 if m < 48 else m; f = 440 * 2 ** ((m2 - 69) / 12); a = int(t * SR); L = min(n - a, int((held + 2.5) * SR)); u = tt[:L]
        env = np.minimum(1, u / 2.4) ** 2 * np.minimum(1, np.maximum(0, (held + 2.5 - u) / 2.5)) ** 1.5
        for ch, d in ((0, -.6), (1, .6)):
            w = 2 * np.pi * f * 2 ** (d * 3 / 1200); out[a:a + L, ch] += env * (np.sin(w * u + m) + .22 * np.sin(2 * w * u + 1.7 * m) + .05 * np.sin(3 * w * u)) * (1 + .12 * np.sin(2 * np.pi * .13 * u + m + ch))
    return out * amount * .011

def render(p, piano):
    notes, total = notes_of(p); n = int(total * SR); dry = np.zeros((n, 2))
    for t, m, held, touch, hand in notes:
        y = piano.note(m, held, touch); a = int(t * SR); y = y[:n - a]; k = np.clip((m - 60) / 60, -.25, .25); dry[a:a + len(y)] += y * np.array([1 - k, 1 + k])
    x = room(dry * .2 + pad(notes, total, p['pad']))
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(n, 1 / SR); X *= (1 / (1 + (38 / np.maximum(f, 1e-3)) ** 4))[:, None]; x = np.fft.irfft(X, n, axis=0)
    e = int(3.5 * SR); x[-e:] *= (np.cos(np.linspace(0, np.pi, e)) * .5 + .5)[:, None]
    return x

def clashes(p):
    """held notes a semitone (or that plus octaves) apart: worth a look before they are heard"""
    ns, _ = notes_of(p); bad = []
    for i, a in enumerate(ns):
        for b in ns[i + 1:]:
            lap = min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0])
            if lap > .5 and abs(a[1] - b[1]) % 12 in (1, 11) and abs(a[1] - b[1]) <= 13: bad.append((round(max(a[0], b[0]), 1), a[1], b[1], round(lap, 1)))
    return bad

def main():
    piano = Piano(sys.argv[1]); wav = sys.argv[sys.argv.index('--wav') + 1] if '--wav' in sys.argv else None
    only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else list(PIECES)
    out = os.path.join(ROOT, 'site', 'music'); os.makedirs(out, exist_ok=True)
    for id in only:
        x = render(PIECES[id], piano); r = np.sqrt((x ** 2).mean()); x = x * min(10 ** (-23 / 20) / r, .8 / np.abs(x).max())
        cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-']; raw = x.astype('<f4').tobytes()
        subprocess.run(cmd + ['-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', '-joint_stereo', '1', os.path.join(out, id + '.mp3')], input=raw, check=True)
        if wav: os.makedirs(wav, exist_ok=True); subprocess.run(cmd + [os.path.join(wav, id + '.wav')], input=raw, check=True)
        print(f'  {id:15s} {len(x) / SR:5.1f} s  peak {np.abs(x).max():.2f}  {len(notes_of(PIECES[id])[0])} notes', flush=True)
    secs = {}
    for id in PIECES:
        f = os.path.join(out, id + '.mp3')
        if os.path.exists(f): secs[id] = {'title': PIECES[id]['title'], 'file': id + '.mp3?v=' + hashlib.sha256(open(f, 'rb').read()).hexdigest()[:8], 'secs': round(notes_of(PIECES[id])[1], 1)}
    with open(os.path.join(out, 'index.js'), 'w') as f:
        f.write('// site/music/index.js: GENERATED by tools/music/calm.py. The pieces, and which ones each part of the site plays.\n')
        f.write('window.SquarelessMusicTracks = ' + json.dumps({'pieces': secs, 'themes': THEMES}, separators=(',', ':')) + ';\n')

if __name__ == '__main__':
    if sys.argv[1:] == ['--clashes']:
        for id, p in PIECES.items(): print(id, clashes(p))
    else: main()
