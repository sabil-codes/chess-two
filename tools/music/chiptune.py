"""tools/music/chiptune.py: an 8-bit synthesizer and composer for Squareless Chess (numpy only).

Four channels like an old handheld console: two pulse waves (lead with echo, and harmony or fast arpeggios), a stepped
4-bit triangle (bass and kick drum) and an LFSR noise channel (snare, hats, crashes, explosions). Every melody is
composed here from seeded rules (chord tones, steps and leaps over a chord progression, a repeated hook with
variations), plus a few hand-written hooks: all original, written for this game. Nothing quotes any existing tune.

  render_track(spec) -> (samples, loop_seconds or 0, lead_seconds)
  render_sfx(name)   -> samples
  TRACKS, SFX        the lists the site uses
"""
import numpy as np

SR = 44100
SCALES = {'minor': [0, 2, 3, 5, 7, 8, 10], 'harm': [0, 2, 3, 5, 7, 8, 11], 'dorian': [0, 2, 3, 5, 7, 9, 10],
          'major': [0, 2, 4, 5, 7, 9, 11], 'phryg': [0, 1, 3, 5, 7, 8, 10], 'mixo': [0, 2, 4, 5, 7, 9, 10], 'lydian': [0, 2, 4, 6, 7, 9, 11]}

def hz(m): return 440.0 * 2 ** ((np.asarray(m, dtype=float) - 69) / 12)

# ---- noise: the console's 15-bit shift register, long and short modes ----
def _lfsr(short):
    r, out, n = 1, [], 93 if short else 32767
    for _ in range(n):
        b = (r ^ (r >> (6 if short else 1))) & 1
        r = (r >> 1) | (b << 14); out.append(1.0 if r & 1 else -1.0)
    return np.array(out)
NOISE_L, NOISE_S = _lfsr(False), _lfsr(True)

# ---- voices ----
def pulse(freqs, duty):
    ph = np.cumsum(freqs / SR); return np.where((ph % 1.0) < duty, 1.0, -1.0)

def tri(freqs):
    ph = np.cumsum(freqs / SR) % 1.0; t = 1 - 4 * np.abs(ph - .5)
    return np.round(t * 7.5) / 7.5                      # 4-bit steps, the console's grainy triangle

def noise(n, rate, short=False):
    seq = NOISE_S if short else NOISE_L
    return seq[(np.arange(n) * rate / SR).astype(np.int64) % len(seq)]

def env(n, a=.002, d=.12, s=.7, r=.012, quant=True):
    t = np.arange(n) / SR; e = np.ones(n)
    if a > 0: e = np.minimum(e, t / a)
    e = np.where(t > a, s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)), e)
    rel = int(r * SR)
    if rel and n > rel: e[-rel:] *= np.linspace(1, 0, rel)
    return np.round(e * 15) / 15 if quant else e   # 16 volume steps

def decay(n, tau):
    return np.exp(-np.arange(n) / SR / tau)

def add(buf, at, sig):
    at = int(at)
    if at >= len(buf): return
    sig = sig[:len(buf) - at]; buf[at:at + len(sig)] += sig

# ---- drums ----
def kick(vol=1.0):
    n = int(.12 * SR); f = 45 + 170 * decay(n, .025)
    return (tri(f) * decay(n, .06) + noise(n, 9000, True) * decay(n, .006) * .4) * vol
def snare(vol=1.0):
    n = int(.16 * SR)
    return (noise(n, 13000) * decay(n, .05) + tri(np.full(n, 185.0)) * decay(n, .03) * .5) * vol
def hat(vol=1.0, open_=False):
    n = int((.12 if open_ else .035) * SR); return noise(n, 22000, True) * decay(n, .04 if open_ else .01) * vol
def crash(vol=1.0):
    n = int(.9 * SR); return noise(n, 20000) * decay(n, .3) * vol
def tom(m, vol=1.0):
    n = int(.14 * SR); return tri(hz(m) * (1 + .6 * decay(n, .03))) * decay(n, .07) * vol

DRUMS = {   # 16 steps per bar: k kick, s snare, h hat, o open hat, - nothing
    'drive':  'k-h-s-h-k-k-s-hh',
    'march':  'k-h-skh-k-h-skhs',
    'half':   'k-h-h-h-s-h-h-hk',
    'break':  'k-h-s-hkk-hks-sh',
    'gallop': 'k-hkshk-k-hkshkh',
    'blast':  'kskskskskskskskh',
    'calm':   'k---h---s---h---',
    'none':   '----------------',
}

# ---- melody tokens: "5:4" = scale degree 5 for 4 sixteenths; 5' up an octave, 5, down; 5# sharp; r rest ----
def parse(motif):
    out = []
    for tok in motif.split():
        if tok == '|': continue
        d, n = tok.split(':'); n = int(n)
        if d == 'r': out.append((None, n)); continue
        sh = d.count("'") - d.count(','); acc = d.count('#') - d.count('b')
        out.append(((int(d.strip("',#b")), sh, acc), n))
    return out

def deg_midi(key, scale, deg, octv=0, acc=0):
    sc = SCALES[scale]; d = deg - 1
    return key + sc[d % 7] + 12 * (d // 7 + octv) + acc

RHYTHMS = [[4, 2, 2, 4, 4], [2, 2, 2, 2, 4, 4], [3, 3, 2, 4, 4], [6, 2, 4, 4], [2, 1, 1, 2, 2, 4, 4], [3, 3, 3, 3, 4],
           [4, 4, 2, 2, 4], [2, 2, 4, 2, 2, 4], [1, 1, 2, 4, 2, 2, 4], [6, 2, 2, 2, 4]]

def compose_hook(rng, chords, scale, bars=2, dense=.5, leap=.25):
    """a 2-bar hook over the first chords: chord tones on strong beats, steps between, a leap now and then"""
    notes, cur = [], rng.choice([1, 3, 5]) + 7
    for b in range(bars):
        root = chords[b % len(chords)]
        tones = [root, root + 2, root + 4, root + 7, root + 9]
        rs = RHYTHMS[int(rng.integers(len(RHYTHMS)))] if rng.random() < dense else [4, 4, 4, 4]
        pos = 0
        for i, L in enumerate(rs):
            strong = pos % 8 == 0
            if strong or rng.random() < leap:
                cand = [t for t in range(cur - 5, cur + 6) if (t - root) % 7 in (0, 2, 4)]
                cur = int(rng.choice(cand)) if cand else cur
            else:
                cur += int(rng.choice([-1, 1, 1, -2, 2]))
            cur = int(np.clip(cur, 5, 15))
            if b == bars - 1 and i == len(rs) - 1:   # the phrase ends on a chord tone
                cur = min(range(cur - 3, cur + 4), key=lambda t: (0 if (t - root) % 7 in (0, 2, 4) else 9) + abs(t - cur))
            notes.append(((cur, 0, 0), L)); pos += L
    return notes

def vary(rng, notes, how):
    """a variation of a hook; rests stay rests"""
    out = list(notes)
    idx = [i for i, (n, _) in enumerate(out) if n is not None]
    if not idx: return out
    if how == 'end':        # same start, a new ending on the last two notes
        for i in idx[-2:]:
            (d, o, a), L = out[i]; out[i] = ((max(1, d + int(rng.choice([-2, -1, 1, 2, 3]))), o, a), L)
    elif how == 'up':       # the whole hook a third higher
        out = [(((n[0] + 2, n[1], n[2]), L) if n is not None else (None, L)) for n, L in out]
    elif how == 'answer':   # the hook upside down around its first note
        p = out[idx[0]][0][0]
        out = [(((max(1, 2 * p - n[0]), n[1], n[2]), L) if n is not None else (None, L)) for n, L in out]
    return out

def long_line(rng, chords, bars):
    """the big held notes of the climax: two notes a bar, high, on chord tones"""
    out = []
    for b in range(bars):
        r = chords[b % len(chords)]
        out += [((r + 7 + int(rng.choice([0, 2, 4])), 0, 0), 8), ((r + 7 + int(rng.choice([2, 4, 7])), 0, 0), 8)]
    return out

# ---- one track ----
def render_track(t):
    rng = np.random.default_rng(t['seed'])
    bpm, key, scale = t['bpm'], t['key'], t['scale']
    step = int(round(SR * 60 / bpm / 4))                # samples per sixteenth (rounded so bars line up exactly)
    prog_a, prog_b = t['prog'], t.get('prog_b', t['prog'][1:] + t['prog'][:1])
    hook = parse(t['hook']) if t.get('hook') else compose_hook(rng, prog_a, scale, 2, t.get('dense', .5), t.get('leap', .25))
    form = t.get('form', 'battle')
    if form == 'jingle':
        sections = [('J', len(t['prog']), t['prog'])]
    else:
        sections = [('A', 8, prog_a), ('A2', 8, prog_a), ('B', 8, prog_b), ('C', 8, prog_a)]
    total_steps = sum(n for _, n, _ in sections) * 16
    tail = int(SR * 1.5)
    N = total_steps * step + tail
    lead, echo, p2, bass, drums = (np.zeros(N) for _ in range(5))
    duty = t.get('duty', .25)

    def play_lead(seq, start_step, octv, vol=1.0, harmony=None):
        pos = start_step
        for (n, L) in seq:
            if n is not None:
                d, o, a = n; m = deg_midi(key, scale, d, octv + o, a)
                ns = L * step; f = np.full(ns, hz(m))
                tt = np.arange(ns) / SR
                if L >= 3: f = f * 2 ** (.25 * np.sin(2 * np.pi * 6.2 * tt) * np.clip((tt - .11) * 6, 0, 1) / 12)   # late vibrato
                if L >= 4 and rng.random() < .35: f = f * 2 ** (-np.clip(1 - tt / .03, 0, 1) / 12)                 # a little scoop
                s = pulse(f, duty) * env(ns, d=.18, s=.62) * .26 * vol
                add(lead, pos * step, s)
                add(echo, (pos + 3) * step, pulse(f, .125) * env(ns, d=.1, s=.5) * .09 * vol)
                if harmony is not None:
                    mh = deg_midi(key, scale, d + harmony, octv + o, a)
                    add(p2, pos * step, pulse(np.full(ns, hz(mh)), .5) * env(ns, d=.18, s=.55) * .11 * vol)
            pos += L

    cur = 0
    for name, bars, prog in sections:
        for b in range(bars):
            st = cur + b * 16
            root = prog[b % len(prog)]
            chord = [deg_midi(key, scale, root + k) for k in (0, 2, 4)]
            # bass: triangle, a pattern per track
            pat = t.get('bass', 'drive')
            if pat == 'drive':   bs = [(0, 0, 2), (2, 0, 2), (4, 12, 2), (6, 0, 2), (8, 0, 2), (10, 12, 2), (12, 7, 2), (14, 12, 2)]
            elif pat == 'gallop': bs = [(0, 0, 2), (2, 0, 1), (3, 0, 1), (4, 12, 2), (6, 0, 1), (7, 0, 1), (8, 0, 2), (10, 0, 1), (11, 0, 1), (12, 7, 2), (14, 0, 1), (15, 12, 1)]
            elif pat == 'walk':  bs = [(0, 0, 4), (4, 4, 4), (8, 7, 4), (12, 9, 4)]
            elif pat == 'pulse': bs = [(i, 0 if i % 4 else 12, 1) for i in range(0, 16, 2)]
            else:                bs = [(0, 0, 8), (8, 7, 8)]
            for (s0, semi, L) in bs:
                if name == 'C' and b < 4 and s0 % 4: continue      # the breakdown thins the bass
                ns = L * step - 30
                add(bass, (st + s0) * step, tri(np.full(ns, hz(chord[0] - 24 + semi))) * env(ns, d=.08, s=.85, quant=False) * .34)
            # pulse 2: fast arpeggios (harmony in section A2)
            if name != 'A2' or t.get('arp_always'):
                rate = t.get('arp_rate', 1)                  # notes per sixteenth
                arp = [chord[0], chord[1], chord[2], chord[0] + 12] if t.get('arp', 'up') == 'up' else [chord[0] + 12, chord[2], chord[1], chord[0]]
                n_each = step // (2 if rate == 2 else 1)
                k = 0
                for s0 in range(16 * (2 if rate == 2 else 1)):
                    if name == 'C' and b >= 4 and s0 % 2: continue
                    m = arp[k % len(arp)] + 12 * t.get('arp_oct', 0); k += 1
                    add(p2, st * step + s0 * n_each, pulse(np.full(n_each, hz(m)), .25) * env(n_each, d=.03, s=.25) * .075)
            # drums
            dp = DRUMS[t.get('drums', 'drive') if not (name == 'C' and b < 4) else t.get('drums_c', 'half')]
            last = (b == bars - 1)
            for s0, c in enumerate(dp):
                if last and s0 >= 8 and form != 'jingle':          # a snare fill into the next section
                    add(drums, (st + s0) * step, snare(.35 + .05 * (s0 - 8))); continue
                if c == 'k': add(drums, (st + s0) * step, kick(.9))
                elif c == 's': add(drums, (st + s0) * step, snare(.6))
                elif c == 'h': add(drums, (st + s0) * step, hat(.22))
                elif c == 'o': add(drums, (st + s0) * step, hat(.25, True))
            if b == 0 and form != 'jingle': add(drums, st * step, crash(.32))
        # the lead for the section
        if name == 'J':
            play_lead(hook, cur, t.get('lead_oct', 0), harmony=-2)
        elif name in ('A', 'A2'):
            h2 = vary(rng, hook, 'end'); ans = vary(rng, hook, 'answer')
            line = hook + h2 + ans + (vary(rng, hook, 'up') if name == 'A2' else h2)
            play_lead(line, cur, t.get('lead_oct', 0) + (1 if name == 'A2' and t.get('a2_up', True) else 0), harmony=(-2 if name == 'A2' else None))
        elif name == 'B':
            hb = compose_hook(rng, prog, scale, 2, min(1, t.get('dense', .5) + .2), .35)
            line = hb + vary(rng, hb, 'end') + vary(rng, hb, 'up') + vary(rng, hb, 'answer')
            play_lead(line, cur, t.get('lead_oct', 0))
        elif name == 'C':
            play_lead(long_line(rng, prog, 4), cur + 4 * 16, t.get('lead_oct', 0), vol=1.05, harmony=-2)
        cur += bars * 16

    mix = lead + echo + p2 + bass + drums
    mix = np.convolve(mix, [.25, .5, .25], mode='same')    # takes the harshest edge off the square waves
    loop = total_steps * step
    if form != 'jingle':                                       # wrap the tail onto the start: a seamless loop
        mix[:tail] += mix[loop:loop + tail]; mix = mix[:loop]
    mix = np.tanh(mix * 1.15) / np.tanh(1.15)
    mix *= .89 / max(1e-6, np.max(np.abs(mix)))
    lead_s = int(np.argmax(np.abs(mix) > .02)) / SR
    return mix.astype(np.float32), (loop / SR if form != 'jingle' else 0.0), lead_s

# ---- the tracks the site plays (all composed here; prompts for the Studio version are in studio-music.json) ----
TRACKS = [
    dict(id='menu', lead_oct=1, a2_up=False, bpm=126, key=60, scale='major', prog=[1, 5, 6, 4], prog_b=[4, 5, 3, 6], seed=101, duty=.5, bass='walk', drums='half', dense=.4,
         hook="5:2 6:2 5:2 3:2 1':6 r:2 | 7:2 6:2 5:2 6:2 5:4 3:4"),
    dict(id='story', bpm=108, key=57, scale='dorian', prog=[1, 4, 1, 7], prog_b=[3, 4, 5, 4], seed=102, duty=.125, bass='hold', drums='calm', dense=.3, arp='down'),
    dict(id='battle-easy', bpm=140, key=62, scale='mixo', prog=[1, 7, 4, 1], seed=201, duty=.5, bass='drive', drums='drive', dense=.5),
    dict(id='battle-normal', bpm=150, key=57, scale='minor', prog=[1, 6, 7, 5], seed=202, duty=.25, bass='drive', drums='break', dense=.6),
    dict(id='battle-hard', bpm=162, key=52, scale='harm', prog=[1, 6, 4, 5], seed=203, duty=.25, bass='gallop', drums='gallop', dense=.7, arp_rate=2),
    dict(id='battle-master', bpm=174, key=50, scale='phryg', prog=[1, 2, 1, 7], prog_b=[6, 7, 1, 5], seed=204, duty=.125, bass='gallop', drums='blast', drums_c='break', dense=.8, arp_rate=2, leap=.4),
    dict(id='battle-ch1', bpm=144, key=55, scale='major', prog=[1, 4, 5, 1], prog_b=[6, 4, 2, 5], seed=301, duty=.5, bass='walk', drums='march', dense=.55),
    dict(id='battle-ch2', bpm=148, key=53, scale='lydian', prog=[1, 2, 7, 1], prog_b=[4, 5, 3, 6], seed=302, duty=.25, bass='pulse', drums='break', dense=.55, leap=.35),
    dict(id='battle-ch3', bpm=156, key=48, scale='minor', prog=[1, 7, 6, 5], seed=303, duty=.125, bass='drive', drums='march', dense=.6),
    dict(id='battle-ch4', bpm=160, key=55, scale='harm', prog=[1, 4, 5, 1], prog_b=[6, 2, 5, 5], seed=304, duty=.25, bass='gallop', drums='break', dense=.7, arp_rate=2),
    dict(id='battle-ch5', bpm=152, key=58, scale='dorian', prog=[1, 4, 7, 4], prog_b=[3, 6, 4, 5], seed=305, duty=.5, bass='pulse', drums='drive', dense=.6),
    dict(id='boss-checkcaru', lead_oct=1, a2_up=False, bpm=176, key=56, scale='mixo', prog=[1, 7, 4, 4], prog_b=[6, 7, 1, 5], seed=401, duty=.25, bass='pulse', drums='blast', drums_c='break', dense=.85, arp_rate=2,
         hook="1:2 1:1 3:1 5:2 6:2 7:2 6:1 5:1 4:4 | 5:2 4:2 3:2 4:2 5:3 3:3 1:2"),
    dict(id='boss-magnum', lead_oct=1, a2_up=False, bpm=168, key=50, scale='harm', prog=[1, 6, 2, 5], prog_b=[4, 5, 3, 6], seed=402, duty=.125, bass='gallop', drums='gallop', dense=.8, arp_rate=2,
         hook="1:3 5:1 6:2 5:2 4:2 3:2 2:4 | 1:2 7,:2 1:2 3:2 5:6 r:2"),
    dict(id='victory', form='jingle', bpm=150, key=60, scale='major', prog=[1, 4, 5, 1], seed=501, duty=.5, bass='walk', drums='march', lead_oct=1,
         hook="1:1 3:1 5:1 1':1 5:2 1':6 | 6:2 7:2 1'':2 5':2 | 4':2 5':2 6':2 7':2 | 1'':12 r:4"),
    dict(id='defeat', form='jingle', bpm=104, key=57, scale='minor', prog=[1, 6, 5], seed=502, duty=.125, bass='hold', drums='calm', lead_oct=1,
         hook="5:4 4:4 3:4 2:4 | 3:4 2:4 1:4 7,:4 | 1:12 r:4"),
    dict(id='draw', form='jingle', bpm=120, key=55, scale='mixo', prog=[1, 4], seed=503, duty=.25, bass='walk', drums='calm', lead_oct=1,
         hook="1:2 3:2 5:2 4:2 3:4 2:4 | 4:2 3:2 2:2 3:2 1:8"),
]

# ---- sound effects ----
def _sweep(f0, f1, dur, shape='pulse', duty=.25):
    n = int(dur * SR); f = f0 * (f1 / f0) ** np.linspace(0, 1, n)
    return pulse(f, duty) if shape == 'pulse' else tri(f)
def _notes(ms, dur, duty=.25, vol=.5, gap=0.0):
    out = np.zeros(0)
    for m in ms:
        n = int(dur * SR); s = pulse(np.full(n, hz(m)), duty) * env(n, d=dur / 2, s=.4) * vol
        out = np.concatenate([out, s, np.zeros(int(gap * SR))])
    return out
def _mix(*parts):
    n = max(len(p) for _, p in parts); out = np.zeros(n)
    for at, p in parts: add(out, int(at * SR), p)
    return out

def render_sfx(name):
    r = np.random.default_rng(7)
    if name == 'move':     s = _mix((0, _notes([84, 91], .035, .25, .35)))
    elif name == 'land':   s = _mix((0, _sweep(260, 70, .07, 'tri') * decay(int(.07 * SR), .04) * .8), (0, noise(int(.03 * SR), 6000, True) * decay(int(.03 * SR), .008) * .25))
    elif name == 'capture':
        n = int(.32 * SR)
        s = _mix((0, noise(n, 5000) * decay(n, .09) * .7), (0, _sweep(700, 60, .22, 'pulse', .5) * decay(int(.22 * SR), .08) * .45), (0, kick(1.0)))
    elif name == 'hit':    s = _mix((0, noise(int(.12 * SR), 9000) * decay(int(.12 * SR), .03) * .7), (0, kick(.9)))
    elif name == 'check':  s = _mix(*[(i * .085, _notes([81 if i % 2 == 0 else 86], .07, .5, .4)) for i in range(4)])
    elif name == 'checkmate':
        n = int(1.1 * SR)
        s = _mix((0, noise(n, 3000) * decay(n, .25) * .7), (0, kick(1.2)), (.05, _sweep(900, 40, .6, 'pulse', .5) * decay(int(.6 * SR), .2) * .35),
                 (.35, _notes([72, 76, 79, 84], .09, .5, .4)), (.71, _notes([88], .4, .25, .45)))
    elif name == 'win':    s = _notes([72, 76, 79, 84, 79, 84, 88], .075, .5, .4)
    elif name == 'lose':   s = np.concatenate([_sweep(hz(67), hz(66), .22, 'pulse', .5) * env(int(.22 * SR)) * .4, _sweep(hz(64), hz(63), .22, 'pulse', .5) * env(int(.22 * SR)) * .4, _sweep(hz(60), hz(55), .5, 'pulse', .5) * env(int(.5 * SR), d=.3) * .4])
    elif name == 'draw':   s = _notes([76, 76], .14, .25, .35, .06)
    elif name == 'emote':  s = _notes([79, 83, 86, 91], .04, .125, .35)
    elif name == 'coin':   s = _notes([93, 98, 105], .05, .5, .3)
    elif name == 'click':  s = _notes([88], .03, .5, .3)
    elif name == 'select': s = _notes([79, 91], .04, .25, .35)
    elif name == 'whoosh':
        n = int(.45 * SR); idx = np.cumsum(np.linspace(1500, 24000, n) / SR).astype(np.int64)
        s = NOISE_L[idx % len(NOISE_L)] * np.sin(np.linspace(0, np.pi, n)) * .5
    elif name == 'dash':   s = _mix((0, _sweep(300, 1800, .12, 'pulse', .125) * .35), (0, hat(.4, True)))
    elif name == 'sus':
        n = int(.6 * SR); tt = np.arange(n) / SR
        s = pulse(hz(57) * 2 ** (.5 * np.sin(2 * np.pi * 5 * tt) / 12) * (1 - .1 * tt), .5) * env(n, d=.4, s=.6) * .3
    elif name == 'boing':  s = np.concatenate([_sweep(150, 600, .12, 'tri'), _sweep(600, 250, .18, 'tri')]) * .7
    elif name == 'drum':   s = _mix(*([(i * .06, snare(.25 + i * .05)) for i in range(12)] + [(.75, kick(1.3)), (.75, crash(.6))]))
    elif name == 'ding':   s = _mix((0, _notes([96], .5, .25, .3)), (.12, _notes([96], .3, .125, .12)))
    elif name == 'levelup':
        s = _mix((0, _notes([72, 76, 79, 84, 88, 91, 96], .045, .25, .35)), (.32, _notes([84], .35, .5, .3)), (.32, _notes([88], .35, .25, .2)), (.32, _notes([91], .35, .125, .2)))
    elif name == 'powerup':
        n = int(.7 * SR); tt = np.arange(n) / SR; f = 200 * 2 ** (tt * 4.5)
        s = pulse(f, .25) * (.5 + .5 * np.sign(np.sin(2 * np.pi * 18 * tt))) * env(n, d=.5, s=.6) * .3
    elif name == 'intro':
        n = int(.6 * SR); idx = np.cumsum(np.linspace(800, 20000, n) / SR).astype(np.int64)
        riser = NOISE_L[idx % len(NOISE_L)] * np.linspace(0, .45, n)
        s = _mix((0, riser), (.6, kick(1.2)), (.6, crash(.5)), (.6, _notes([62], .12, .5, .4)), (.78, kick(1.0)), (.78, _notes([62], .12, .5, .4)),
                 (.96, kick(1.2)), (.96, _notes([69], .5, .25, .4)), (.96, _notes([74], .5, .5, .25)), (.96, tri(np.full(int(.5 * SR), hz(50))) * decay(int(.5 * SR), .3) * .5))
    else: raise KeyError(name)
    s = np.convolve(s, [.25, .5, .25], mode='same')
    peak = max(1e-6, np.max(np.abs(s)))
    return (s * min(1.0, .85 / peak)).astype(np.float32)

SFX = ['move', 'land', 'capture', 'hit', 'check', 'checkmate', 'win', 'lose', 'draw', 'emote', 'coin', 'click', 'select', 'whoosh', 'dash',
       'sus', 'boing', 'drum', 'ding', 'levelup', 'powerup', 'intro']
