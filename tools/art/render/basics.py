"""Coins, XP, and the emotes, intros and boards that the Battle Pass and Shop already hand out."""
from kit import *
from season1 import face, bubble

def coins():
    for x, y, n in ((-.62, .25, 5), (.62, .3, 3), (.05, -.55, 2)):
        for i in range(n): coin(x + random.uniform(-.04, .04), y + random.uniform(-.04, .04), i * .135, rz=random.uniform(-30, 30), r=.56, k='k')
    coin(.78, -.72, .55, rx=74, rz=18, r=.58)

def xp():
    B = mat('xpblue', '#2fb4e0', .12, coat=1, sub=.1); bolt = [(-.12, 1.0), (.42, 1.0), (.14, .28), (.56, .28), (-.3, -1.05), (-.02, -.16), (-.46, -.16)]
    P = [lathe([(0, 0), (.98, 0), (1.05, .08), (1.05, .24), (.98, .32), (0, .32)], ebony(), bev=.02), torus(1.05, .06, silver(), z=.16), torus(.9, .025, silver(), z=.32), extrude([bolt], .26, B, .06, z=.42, s=.78)]
    group(P, rx=78, z=1.05, rz=-14)
    for i, (x, z, r) in enumerate(((-1.15, 1.95, .2), (1.2, .45, .16), (1.1, 2.0, .11))): extrude([star_ring(4, r, r * .32)], .05, glow('#8ff0ff', 3), .008, x=x, y=-.3, z=z, rx=90)

def hype():
    face('grin', 'g', z=1.0, rz=-8)
    for i, (x, z, r) in enumerate(((-1.15, 1.75, .26), (1.15, 1.85, .3), (-1.2, .55, .17), (1.25, .7, .2))): extrude([star_ring(5, r, r * .47)], .1, gold(), .025, x=x, y=-.35, z=z, rx=90, ry=15 * (i - 1))
    random.seed(1)
    for i in range(26): a = random.uniform(0, TAU); box(.11, .02, .07, mat('c%d' % (i % 4), ['#5aa9ff', '#e8404a', '#5ef0c8', '#b37cff'][i % 4], .4), .004, x=1.45 * math.cos(a) * random.uniform(.8, 1.05), y=.25, z=1.1 + 1.25 * math.sin(a) * random.uniform(.8, 1), rx=random.uniform(0, 180), ry=random.uniform(0, 180))

def salty():
    face('salty', 'w', z=1.0, rz=-8); random.seed(6)
    group([lathe([(0, 0), (.28, 0), (.3, .05), (.25, .7), (0, .7)], mat('shaker', '#dff2ee', .05, trans=.85)), lathe([(0, .7), (.27, .7), (.27, .82), (.18, .95), (0, .98)], silver())] + [ball(.022, black(), .09 * math.cos(a), .09 * math.sin(a), .97, seg=10) for a in (0, 1.57, 3.14, 4.71)], .95, -.5, 1.95, ry=-128)
    for i in range(34): box(.045, .045, .045, white(), .006, x=random.uniform(.05, .75), y=random.uniform(-.75, -.45), z=random.uniform(.02, 1.55) if i % 2 else .02, rx=random.uniform(0, 90), rz=random.uniform(0, 90))

def dance():
    F = [mat('tile%d' % i, c, .25, emit=.55, coat=.6) for i, c in enumerate(('#b04cff', '#ff4fa3', '#33c9ff', '#ffd24a'))]
    for i in range(5):
        for j in range(4): box(.58, .58, .1, F[(i * 2 + j * 3) % 4], .02, x=(i - 2) * .62, y=(j - 1.5) * .62, z=-.1)
    face('wink', 'w', x=-.45, z=.78, s=.72, ry=-14, rz=-6); face('grin', 'b', x=.72, y=.35, z=.66, s=.6, ry=14, rz=10)
    N = black()
    for x, z, s in ((-1.25, 1.75, 1), (.2, 1.95, .8), (1.35, 1.6, .9)): group([ball(.13, N, 0, 0, 0, sx=1.25, sz=.85, ry=-20), box(.035, .035, .55, N, .008, x=.13), tube([(.14, 0, .54), (.3, 0, .42), (.3, 0, .28)], .03, N, smooth=True)], x, -.2, z, s=s)
    ball(.3, silver(), .1, .5, 2.4)

def curtain():
    V = velvet(); G = gold()
    def f(b, side):
        N, M = 90, 26; g = []
        for j in range(M + 1):
            t = j / M; pull = .55 + .45 * abs(t - .62) ** .8 * 1.6; row = []
            for i in range(N + 1): u = i / N; row.append(b.verts.new((side * (1.62 - 1.35 * u * pull), .1 * math.sin(u * 38) * (.6 + .4 * t), 2.55 - 2.5 * t)))
            g.append(row)
        for A, B in zip(g, g[1:]):
            for i in range(N): b.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    for sd in (-1, 1): solid(shape(lambda b: f(b, sd), V, auto=80), .04); torus(.2, .05, G, x=sd * 1.38, y=0, z=1.0, s=(1.5, 1, 1))
    for i in range(5):
        def sw(b, i=i):
            N, M = 24, 10; g = [[b.verts.new((-1.6 + .64 * (i + u / N), -.16 - .06 * math.sin(v / M * 9), 2.7 - (.12 + .42 * math.sin(math.pi * u / N)) * v / M)) for u in range(N + 1)] for v in range(M + 1)]
            for A, B in zip(g, g[1:]):
                for k in range(N): b.faces.new((A[k], A[k + 1], B[k + 1], B[k]))
        solid(shape(sw, V, auto=80), .03); tube([(-1.6 + .64 * (i + u / 12), -.22, 2.58 - .42 * math.sin(math.pi * u / 12)) for u in range(13)], .03, G)
    box(3.5, 1.5, .2, walnut(), .04, y=-.3, z=-.2); box(3.6, .1, .24, G, .03, y=.02, z=2.66)
    piece('k', y=-.45, s=.62); piece('q', 'b', x=-.62, y=-.3, s=.52); piece('n', 'w', x=.62, y=-.35, s=.52, rz=180)

def meteor():
    R = mat('rock', '#4a3a34', .9, bump=1, scale=5, color2='#2a201d'); random.seed(9)
    def f(b):
        bmesh.ops.create_icosphere(b, subdivisions=4, radius=.62)
        for v in b.verts: v.co *= 1 + .22 * noise.noise(v.co * 2.6) + .08 * noise.noise(v.co * 7)
    at(shape(f, R, auto=80), -.35, 0, 1.0)
    for r, c, e, L in ((.66, '#ff4a08', .75, 1.9), (.5, '#ff9a18', 1.5, 1.5)): o = lathe(curve([(.02, L, 0), (r * .45, L * .6, 0), (r, .1, 0), (r * .8, -.35, 0), (0.01, -.6, 0)], 8), glow(c, e)); at(o, -.35 + .1, .16, 1.12, ry=42); o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .55
    puck('n', 'w', -.42, -.62, .62, .4, rx=58, rz=-20)
    for i in range(16): a = random.uniform(0, TAU); d = random.uniform(.7, 1.5); ball(random.uniform(.03, .1), R, -.6 + d * math.cos(a), d * math.sin(a) * .7, random.uniform(.03, .3), seg=10)
    torus(.95, .06, glow('#ff6a10', 1.4), x=-.6, z=.03, s=(1, .8, .4)); point((-.6, -.5, .4), 60, '#ff8030')

def portal():
    for i, (r, c) in enumerate(((1.12, '#7a3cff'), (.96, '#b06bff'), (.78, '#6ad8ff'))): torus(r, .05 + .02 * (i == 0), glow(c, 1.3), y=.06 * i, z=1.2, rx=90)
    n = 5
    for k in range(n): tube([((1.02 - .98 * t) * math.cos(TAU * k / n + 3.4 * t), .1 + .55 * t, 1.2 + (1.02 - .98 * t) * math.sin(TAU * k / n + 3.4 * t)) for t in [i / 40 for i in range(41)]], .045, glow('#7a55ff', 1.1), taper=lambda t: 1.2 - t)
    ball(.12, glow('#d8ccff', 3), 0, .65, 1.2); lathe([(0, 0), (1.25, 0), (1.25, .08), (1.05, .16), (0, .16)], darkmarble(), bev=.02)
    puck('q', 'w', -.35, -.5, 1.35, .42, rx=62, rz=14, ry=-18); puck('b', 'b', .72, -.7, .75, .34, rx=50, rz=-20, ry=20); puck('p', 'w', .4, -.1, 1.75, .22, rx=80, rz=-10)

def stampede():
    from gear import raptor, ankylo
    place(raptor, -.25, -.2, 0, 4, .95); place(ankylo, 1.15, 1.0, 0, -10, .8); place(raptor, -1.35, 1.0, 0, 10, .62)
    random.seed(3); D = mat('dust', '#c9b48a', 1, alpha=.55)
    for i in range(26): ball(random.uniform(.08, .2), D, random.uniform(-.2, 2.2), random.uniform(-.7, 1.1), random.uniform(.03, .16), seg=14)
    puck('p', 'w', -1.35, -.75, .02, .26, rx=12); puck('r', 'b', -.55, -1.1, .0, .3)

def bloom():
    L = mat('leafg', '#4fa352', .5, sub=.1); L2 = mat('leafg2', '#2f7d44', .5, sub=.1); random.seed(2)
    board(2.4, mat('soil', '#5b4630', .95, bump=.8, scale=20), th=.2, rz=20)
    def leaf(x, y, z, rz, ry, s, m): return solid(shape(lambda b: _leaf(b), m, auto=80), .02) and at(bpy.context.collection.objects[-1], x, y, z, 0, ry, rz, s)
    def _leaf(b):
        g = [[b.verts.new((t, w * .34 * math.sin(math.pi * min(1, t * 1.02)) ** .8, .25 * math.sin(t * 2.6) - .12 * w * w)) for w in (-1, -.5, 0, .5, 1)] for t in [i / 12 for i in range(13)]]
        for A, B in zip(g, g[1:]):
            for i in range(4): b.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    for k in range(5):
        a = TAU * k / 5; pts = curve([(1.5 * math.cos(a), 1.5 * math.sin(a), .02), (.95 * math.cos(a + .5), .95 * math.sin(a + .5), .16), (.45 * math.cos(a + 1.3), .45 * math.sin(a + 1.3), .1)], 10); tube(pts, .045, L2, taper=lambda t: 1.2 - .7 * t)
        for p in pts[2::5]: leaf(p[0], p[1], p[2], random.uniform(0, 360), -25, random.uniform(.28, .42), random.choice((L, L2)))
    for i in range(7): leaf(0, 0, .02, i * 51, -38, .85, L if i % 2 else L2)
    piece('q', z=.12, s=.78); piece('p', 'b', .95, -.5, s=.5); piece('p', 'w', -.95, -.55, s=.45)
    for x, y, c in ((-.6, .75, '#ff8fb8'), (.85, .6, '#ffd35a'), (.1, -1.05, '#ff8fb8')):
        for i in range(6): ball(.09, mat('petal' + c, c, .5, sub=.2), x + .12 * math.cos(i * TAU / 6), y + .12 * math.sin(i * TAU / 6), .3, sz=.4, seg=16)
        ball(.07, gold(), x, y, .33, seg=16); tube([(x, y, .3), (x, y, .02)], .02, L2)

def blizzard():
    I = mat('ice', '#bfe6fb', .06, trans=.75, ior=1.31, coat=.6); S = mat('snow', '#f4fbff', .8, sub=.3, bump=.3, scale=16); random.seed(4)
    lathe(curve([(1.35, 0, 0), (1.1, .16, 0), (.6, .26, 0), (.01, .3, 0)], 6) + [(0, 0)], S); box(.95, .95, 1.75, I, .1, z=.18, rz=18); piece('k', 'b', z=.3, s=.56)
    for i in range(6): a = TAU * i / 6 + .4; at(lathe([(0, .55), (.13, 0), (0, 0)], I, 6, smooth_deg=10), 1.02 * math.cos(a), 1.02 * math.sin(a), .1, rx=random.uniform(-18, 18), ry=random.uniform(-18, 18), s=random.uniform(.7, 1.3))
    for x, z, r in ((-1.15, 1.85, .34), (1.15, 1.55, .26), (.95, 2.3, .18), (-1.1, .85, .18)):
        P = []
        for k in range(6): a = 60 * k; P += [box(r * .1, r * .1, r, white(), .004, ry=a)] + [box(r * .08, r * .08, r * .36, white(), .003, x=r * .55 * math.sin(math.radians(a)), z=r * .55 * math.cos(math.radians(a)), ry=a + q) for q in (-55, 55)]
        group(P, x, -.5, z)
    for i in range(40): ball(random.uniform(.015, .035), white(), random.uniform(-1.4, 1.4), random.uniform(-.9, .6), random.uniform(.2, 2.5), seg=8)

def theme(m, rim, set_dress, pcs=True):
    def f():
        board(3.2, m, rim=rim, th=.35, rz=38, z=.35); g = group([], rz=38, z=.36)
        if pcs:
            for k, sd, x, y in (('k', 'w', -.75, -.85), ('n', 'b', .3, .7), ('p', 'w', .75, -.6), ('r', 'b', -.65, .55), ('p', 'b', 1.05, .95)): puck(k, sd, x, y, 0, .34).parent = g
        set_dress(g)
    return f

def volcano_d(g):
    L = glow('#ff4a08', 1.8); random.seed(5)
    for k in range(9):
        a = random.uniform(0, TAU); p = [(1.6 * math.cos(a) * .98, 1.55 * math.sin(a) * .98)]; p = [(max(-1.55, min(1.55, p[0][0])), max(-1.55, min(1.55, p[0][1])))]
        for _ in range(4): p.append((p[-1][0] * .78 + random.uniform(-.25, .25), p[-1][1] * .78 + random.uniform(-.25, .25)))
        tube([(x, y, .022) for x, y in p], .022, L, taper=lambda t: 1.3 - t).parent = g
def arctic_d(g):
    S = mat('snow', '#f4fbff', .8, sub=.3, bump=.3, scale=16); I = mat('ice', '#bfe6fb', .06, trans=.75, ior=1.31, coat=.6); random.seed(5)
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        for i in range(4): ball(.34 - .05 * i, S, sx * (1.55 - .18 * i * (i % 2)), sy * (1.55 - .2 * i * (1 - i % 2)), .0, sz=.55, seg=24).parent = g
    for x, y, h in ((1.35, 1.1, .8), (1.55, .75, .5), (-1.5, 1.2, .6)): at(lathe([(0, h), (.16, h * .3), (.2, 0), (0, 0)], I, 6, smooth_deg=10), x, y, 0, rx=8).parent = g
def neon_d(g):
    for r, c in ((1.45, '#ff2bd6'), (1.2, '#00eaff')):
        for a in range(4): box(r * 2, .035, .03, glow(c, 1.7), .008, x=r * math.sin(a * math.pi / 2), y=r * math.cos(a * math.pi / 2), z=.015, rz=90 * a).parent = g
    torus(.45, .018, glow('#ff2bd6', 1.7), z=.02).parent = g
def grove_d(g):
    L = mat('leafg', '#4fa352', .5, sub=.1); random.seed(3)
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        for i in range(8): ball(.17, L, sx * (1.6 - random.random() * .55), sy * (1.6 - random.random() * .55), .05 + random.random() * .12, sx=1.5, sy=.62, sz=.18, rz=random.uniform(0, 180), ry=random.uniform(-30, 30), seg=18).parent = g
        tube([(sx * 1.65, sy * 1.65, .02), (sx * 1.2, sy * 1.45, .06), (sx * .95, sy * 1.05, .02)], .05, walnut(), smooth=True, taper=lambda t: 1.3 - t).parent = g
def dig_d(g):
    B = mat('bone', '#e8dcc0', .6, bump=.2, scale=12, sub=.1)
    def bone(x, y, l, a): return group([tube([(-l / 2, 0, 0), (l / 2, 0, 0)], .05, B)] + [ball(.085, B, e * l / 2, q * .06, 0, seg=18) for e in (-1, 1) for q in (-1, 1)], x, y, .05, rz=a)
    for q in ((1.2, -1.2, .7, 30), (-1.25, 1.15, .6, 120), (1.25, .2, .5, 80), (-.1, -1.3, .5, 5)): bone(*q).parent = g
    for i in range(6): torus(.07 + .045 * i, .028, B, x=-1.2, y=-1.0, z=.03).parent = g

BD = {'volcano': (lambda: mat('basalt', '#2a201e', .8, bump=1, scale=6, color2='#171110'), gun, volcano_d), 'arctic': (lambda: mat('icef', '#a9d6ee', .18, coat=.8, color2='#d8f0fb', tex='marble', scale=1.4), white, arctic_d),
      'neon': (lambda: mat('neonf', '#160a2a', .3, coat=.6), matte, neon_d), 'grove': (oak, walnut, grove_d), 'dig': (lambda: mat('sand', '#d3b078', .95, bump=.6, scale=30, color2='#bf9a62'), oak, dig_d)}
def bd(k):
    def f(): m, r, d = BD[k]; theme(m(), r(), d)()
    return f

# ---- the three pictures on the home page
def two_ways():
    from season1 import clock
    place(clock, -1.75, .5, 0, 0, .92); puck('n', 'w', .75, -.1, .35, .78, rx=60, rz=16, ry=-10); puck('k', 'b', 2.35, .1, .55, .78, rx=66, rz=-20, ry=12)
    for i in range(12): a = TAU * i / 12; tube([(1.55 + .2 * math.cos(a), -.35, 1.02 + .2 * math.sin(a)), (1.55 + (.42 + .2 * (i % 2)) * math.cos(a), -.35, 1.02 + (.42 + .2 * (i % 2)) * math.sin(a))], .032, glow('#ffc23a', 1.6), taper=lambda t: 1.1 - t)
    puck('p', 'w', -.35, -.95, 0, .38)

def ranked():
    for x, h, m, k in ((-1.25, .8, silver(), 'q'), (0, 1.25, gold(), 'k'), (1.25, .5, copper(), 'r')):
        box(1.2, 1.1, h, darkmarble(), .05, x=x); box(1.24, 1.14, .07, m, .02, x=x, z=h); puck(None, 'w', x, .05, h + .08, .44); piece(k, x=x, y=.05, z=h + .22, s=.55, m=m)
        text('2' if x < 0 else '3' if x else '1', .5, .06, m, x, -.58, h * .5, bev=.01)
    for x, z in ((-2.35, 1.5), (2.35, 1.35), (-1.9, 2.2), (1.95, 2.1)): extrude([star_ring(5, .2, .095)], .08, gold(), .02, x=x, z=z, rx=90, ry=x * 9)

def review():
    board(3.4, th=.3, z=.3); pts = curve([(-1.3, -1.1, .36), (-.4, -.75, .36), (.1, .2, .36), (.95, .55, .36)], 6)
    for i, p in enumerate(pts[1:-2]): cyl(.05, .02, gold(), *p, bev=0)
    puck('b', 'w', -1.45, -1.2, .31, .36); puck('n', 'b', 1.05, .6, .31, .36); puck('p', 'b', -.9, .9, .31, .3); puck('k', 'w', 1.2, -1.15, .31, .36)
    B = brass(); group([torus(.95, .085, B), lathe([(0, .05), (.5, .04), (.9, 0), (.9, -.02), (0, -.05)], mat('lens3', '#e9fbf6', .02, trans=1)), cyl(.11, .3, B, x=.95, ry=90), cyl(.15, 1.3, walnut(), x=1.22, ry=90, bev=.05)], .95, .2, 1.35, rx=28, rz=-32, ry=0)

W = lambda t: ('wide', 768, 416, t)

ART = {'rewards/coins': ('coins', coins), 'rewards/xp-boost': ('xp', xp), 'items/emotes-hype': ('emote', hype), 'items/emotes-salty': ('emote', salty), 'items/emotes-dance': ('emote', dance)}
ART.update({'items/intro-' + f.__name__: ('intro', f) for f in (curtain, meteor, portal, stampede, bloom, blizzard)})
ART.update({'items/board-' + k: ('board', bd(k)) for k in BD})
ART.update({'pages/two-ways': (W('gear'), two_ways), 'pages/ranked': (W('coins'), ranked), 'pages/review': (W('board'), review)})
