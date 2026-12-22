"""Battle Pass seasons 2 (space) and 3 (library and tournament hall), ready for when those seasons run."""
from kit import *
from season1 import face, bubble, book, dial, bust, clock, tophat
import gear

SP = lambda: mat('space', '#0d1230', .3, coat=.6, color2='#1c1f56', tex='marble', scale=1.2)
def stars(n, w, d, z, g=None, c=('#ffffff', '#ffe6a8', '#9fd8ff')):
    for i in range(n):
        o = ball(random.uniform(.012, .035), glow(random.choice(c), 4), random.uniform(-w, w), random.uniform(-d, d), z, sz=.4, seg=8)
        if g: o.parent = g
def sky(n=9, s=1.25):
    for i in range(n): a = TAU * i / n + random.uniform(-.2, .2); r = random.uniform(.05, .13); extrude([star_ring(4, r, r * .3)], .03, glow('#dfe8ff', 2.5), .004, x=s * math.cos(a) * random.uniform(1, 1.15), y=.3, z=1.0 + s * math.sin(a) * random.uniform(1, 1.1), rx=90)

def sboard(m, dress, pcs=True):
    def f():
        random.seed(3); board(3.2, m(), rim=gun(), th=.35, rz=38, z=.35); g = group([], rz=38, z=.36); dress(g)
        if pcs: [setattr(puck(k, sd, x, y, .0, .33), 'parent', g) for k, sd, x, y in (('k', 'w', -1.0, -1.05), ('n', 'b', .95, 1.05), ('p', 'w', 1.05, -.9), ('r', 'b', -1.05, .95))]
    return f
def d_star(g): stars(90, 1.55, 1.55, .02, g)
def d_comet(g):
    stars(25, 1.55, 1.55, .02, g)
    for x, y, a, c in ((-1.0, -1.05, 40, '#5ec8ff'), (.95, 1.05, 215, '#ffb050'), (1.05, -.9, 130, '#5ec8ff')): tube([(x + .3 * math.cos(math.radians(a)), y + .3 * math.sin(math.radians(a)), .06), (x + 1.3 * math.cos(math.radians(a)), y + 1.3 * math.sin(math.radians(a)), .04)], .13, glow(c, 1.2), taper=lambda t: 1 - t).parent = g
def d_neb(g): stars(40, 1.55, 1.55, .02, g)
def d_orbit(g):
    for i, r in enumerate((.45, .8, 1.15, 1.5)): torus(r, .012, glow('#8fb4ff', 1.6), z=.03).parent = g; a = 1.1 + i * 1.9; ball(.09 + .02 * (i % 3), mat('pl%d' % i, ['#e08a4a', '#5ab0e0', '#d8c27a', '#a86ad0'][i], .4), r * math.cos(a), r * math.sin(a), .1, seg=24).parent = g
    ball(.2, glow('#ffc23a', 2), 0, 0, .15).parent = g
def d_hole(g):
    for i, (r, c, e) in enumerate(((.42, '#fff0c8', 2.4), (.6, '#ffae40', 1.6), (.8, '#ff6a20', 1.0), (1.02, '#a03a8a', .8))): torus(r, .07, glow(c, e), z=.05, s=(1, 1, .3)).parent = g
    ball(.34, mat('hole', '#000000', 1), 0, 0, .1).parent = g; stars(30, 1.55, 1.55, .02, g)
def d_gal(arms, cs):
    def f(g):
        stars(40, 1.55, 1.55, .02, g); ball(.16, glow('#fff2d0', 3), 0, 0, .05, sz=.5).parent = g
        for i in range(260): t = i / 260; a = TAU * (i % arms) / arms + t * 5.2; r = .15 + 1.25 * t; ball(.035 * (1.3 - t), glow(random.choice(cs), 2.2), r * math.cos(a) + random.gauss(0, .06), r * math.sin(a) + random.gauss(0, .06), .03 + random.random() * .06, seg=6).parent = g
    return f

def orbit_e(): face('wink', 'w', z=1.0, rz=-8, s=.8); torus(1.25, .035, silver(), z=1.0, rx=18, ry=-20); ball(.2, mat('moon', '#c9d0d8', .9, bump=.6, scale=6), 1.12, -.45, 1.3); sky(6)
def zerog(): face('grin', 'w', z=1.05, rx=0, ry=24, rz=-10, s=.95); sky(11, 1.35)
def void(): P = face('none', 'b', z=1.0, rz=-8); [ball(.13, glow('#8a5cff', 3.5), x, -.34 + .05 * x, 1.12, sy=.4) for x in (-.33, .33)]; torus(1.14, .03, glow('#7a45ff', 1.5), z=1.0, rx=90); sky(5)
def flare():
    face('grin', 'g', z=1.05, rz=0, s=.85)
    for i in range(16): a = 360 * i / 16; L = .5 if i % 2 else .32; at(lathe([(0, L), (.1, 0), (0, 0)], glow('#ff8a1a' if i % 2 else '#ffc23a', 1.3), 16), .95 * math.sin(math.radians(a)), .1, 1.05 + .95 * math.cos(math.radians(a)), ry=a)
def echo(): puck('p', 'w', 0, 0, 0, .55); [torus(.75 + .32 * i, .035 - .005 * i, glow('#6ad8ff', 1.8 - .4 * i), z=.12) for i in range(4)]; [torus(.62 + .3 * i, .025, glow('#6ad8ff', 1.4 - .35 * i), z=.6 + .28 * i) for i in range(3)]
def whisper(): face('wink', 'w', z=.9, rz=-10, s=.88, x=-.25); bubble('...', .95, -.2, 1.95, .95, mat('bub', '#dfe6ff', .3), 6)
def starfall():
    face('grin', 'w', z=.85, s=.82, rz=-6); random.seed(5)
    for x, z, r in ((-1.2, 2.0, .24), (-.35, 2.35, .2), (.6, 2.15, .28), (1.3, 1.65, .2), (1.25, .7, .15), (-1.3, 1.0, .15)): extrude([star_ring(5, r, r * .47)], .09, gold(), .02, x=x, y=-.2, z=z, rx=90, ry=20); tube([(x + .1, 0, z + .15), (x + .55, .1, z + .95)], .06, glow('#ffd35a', .8), taper=lambda t: 1 - t)
def quantum():
    face('shock', 'w', x=-.5, z=.98, rz=-10, s=.9); old = set(bpy.data.objects); face('grin', 'w', x=.62, y=.5, z=1.05, rz=8, s=.9)
    G = mat('ghost', '#7fd0ff', .1, trans=.7, coat=.5, alpha=.55)
    for o in bpy.data.objects:
        if o not in old and o.type in ('MESH', 'CURVE'): o.data.materials.clear(); o.data.materials.append(G)
    for i in range(3): torus(1.3 + .08 * i, .018, glow('#7fd0ff', 1.4), z=1.0, rx=60 + 40 * i, ry=30 * i)
def aura(): face('wink', 'w', z=1.05, rz=-6, s=.85); [torus(1.0 + .14 * i, .045 - .01 * i, glow('#9a5cff', 1.6 - .4 * i), y=.1 + .1 * i, z=1.05, rx=90) for i in range(4)]; sky(6, 1.4)

def helmet(): lathe([(.62, 0), (.8, .02), (.84, .14), (.72, .3), (.6, .3)], white(), bev=.02); torus(.76, .05, mat('orange', '#e8742a', .4, coat=.4), z=.2); ball(.98, mat('dome', '#cfeaff', .02, trans=1, ior=1.12), 0, 0, 1.12); ball(.9, mat('dome2', '#bfe4ff', .02, trans=1, ior=1.02), 0, 0, 1.12); [cyl(.17, .14, white(), x=s * .93, z=1.05, ry=s * 90) for s in (-1, 1)]; tube([(.98, 0, 1.15), (1.05, 0, 1.75), (1.0, 0, 1.95)], .025, steel()); ball(.06, glow('#ff4a3a', 3), 1.0, 0, 1.98); piece('n', s=.42, z=.5)
def robot(mp=1):
    W = white(); T = teal(); P = [ball(.6, W, 0, 0, .75, sz=.95), ball(.5, W, 0, 0, 1.62, sx=1.15, sz=.85), box(.78, .2, .42, black(), .1, y=-.42, z=1.42)] + [ball(.09, glow('#5ef0c8', 3), x, -.53, 1.65, seg=20) for x in (-.18, .18)]
    P += [tube([(-.12, -.54, 1.52), (0, -.55, 1.48), (.12, -.54, 1.52)], .018, glow('#5ef0c8', 3), smooth=True), cyl(.03, .3, steel(), z=2.0), ball(.08, glow('#ffb030', 3), 0, 0, 2.34), torus(.6, .04, T, z=.75), glyph('p', .4, .04, T, .008, y=-.6, z=.85, rx=84)] + [ball(.16, T, s * .72, -.05, .85, sx=.7, sz=1.4) for s in (-1, 1)]
    P += [lathe([(0, -.02), (.2, -.02), (.28, .12), (0, .12)], gun()), lathe([(0, -.45), (.08, -.3), (.16, -.02), (0, 0)], glow('#5ec8ff', 1.4))]; group(P, rz=18, z=.5)
def hand(x, m, rz=0, s=1):
    P = [box(.62, .3, .6, m, .13, z=.5)] + [tube([(-.23 + .155 * i, 0, 1.0), (-.25 + .165 * i, -.04, 1.35 - .05 * abs(i - 1.5))], .095, m) for i in range(4)] + [tube([(.28, -.05, .72), (.5, -.12, .95), (.55, -.14, 1.1)], .1, m, smooth=True), cyl(.36, .5, m, bev=.04), torus(.36, .05, mat('orange', '#e8742a', .4, coat=.4), z=.12), torus(.36, .04, steel(), z=.45)]
    P += [ball(.1, glow('#6ad8ff', 2), -.25 + .165 * i, -.05, 1.37 - .05 * abs(i - 1.5), seg=18) for i in range(4)] + [ball(.105, glow('#6ad8ff', 2), .55, -.14, 1.12, seg=18)]; return group(P, x, 0, 0, rz=rz, s=(s, 1, 1))
def gloves(): hand(-.55, white(), 8, -1); hand(.62, white(), -8)
def visor(): 
    o = shape(lambda b: _arc(b), mat('vis', '#ffb040', .04, metal=.9, coat=1), auto=70); solid(o, .05); at(o, 0, 0, .55, rz=0); group([tube([(1.02 * math.sin(a), -1.02 * math.cos(a), z) for a in [math.radians(d) for d in range(-82, 83, 6)]], .055, white()) for z in (.5, 1.22)] + [cyl(.24, .16, white(), x=s * 1.0, y=-.1, z=.86, ry=s * 90) for s in (-1, 1)] + [torus(.18, .03, teal(), x=s * 1.17, y=-.1, z=.86, ry=90) for s in (-1, 1)], 0, 0, 0)
def _arc(b):
    g = [[b.verts.new((1.0 * math.sin(math.radians(d)), -1.0 * math.cos(math.radians(d)) * (1 + .1 * math.sin(math.pi * k / 8)), .7 * k / 8 - .02)) for d in range(-80, 81, 4)] for k in range(9)]
    for A, B in zip(g, g[1:]):
        for i in range(len(A) - 1): b.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
def boots():
    for x in (-.5, .5): group([box(.55, .5, .95, white(), .16, z=.5), box(.6, 1.0, .42, white(), .18, y=-.22, z=.25), box(.64, 1.08, .14, gun(), .05, y=-.22, z=.16), torus(.27, .05, mat('orange', '#e8742a', .4, coat=.4), z=1.4), lathe([(0, 0), (.16, 0), (.24, .14), (0, .14)], gun())] + [torus(.3 + .12 * i, .03, glow('#6ad8ff', 1.8 - .5 * i), y=-.2, z=-.1 - .2 * i, s=(1, 1.5, 1)) for i in range(3)], x, 0, .75, rz=16)
def shield():
    P = [shape(lambda b: (bmesh.ops.create_icosphere(b, subdivisions=2, radius=1.25)), mat('sh', '#6ab8ff', .05, trans=.8, alpha=.35, coat=.6), smooth=False)]; o = shape(lambda b: (bmesh.ops.create_icosphere(b, subdivisions=2, radius=1.25)), glow('#6ad8ff', 1.5)); mod(o, 'WIREFRAME', thickness=.022); [at(q, 0, 0, 1.25) for q in P + [o]]; piece('k', z=.35, s=.6)
    for x, z in ((-1.45, 2.0), (1.5, 1.6), (1.25, 2.4)): ball(.16, mat('rock', '#4a3a34', .9, bump=1, scale=5, color2='#2a201d'), x, 0, z, seg=16)
def rocket(m=None, base=True):
    m = m or silver(); P = [lathe(curve([(.02, 2.3, 0), (.2, 1.95, 0), (.38, 1.4, 0), (.38, .9, 0), (.24, .45, 0)], 8) + [(0, .45)], m), lathe(curve([(.02, 2.31, 0), (.12, 2.1, 0), (.212, 1.94, 0)], 6) + [(0, 1.94)], red()), torus(.17, .04, gold(), y=-.37, z=1.42, rx=90), cyl(.16, .02, mat('port', '#5ab8f0', .05, coat=1), y=-.37, z=1.42, rx=90, bev=0), lathe([(.2, .45), (.28, .28), (0, .28)], gun())]
    for i in range(3): P.append(extrude([[(.3, 1.0), (.72, .45), (.72, .12), (.24, .5)]], .07, red(), .02, rx=90, rz=120 * i + 30))
    if base: P += [box(1.0, 1.0, .22, darkmarble(), .04, z=-.35), cyl(.05, .5, gold(), z=-.15), box(.5, .02, .12, brass(), .01, y=-.51, z=-.3)]
    return group(P, z=.4)
def orbitcrown(): place(gear.crown, 0, 0, .25, 0, .85); torus(1.45, .05, silver(), z=.75, rx=14, ry=-12); torus(1.62, .02, glow('#8fb4ff', 1.6), z=.75, rx=14, ry=-12); ball(.17, mat('pl', '#5ab0e0', .4), 1.35, -.6, .75); ball(.1, mat('pl2', '#e08a4a', .4), -1.4, .3, 1.15)

def warp():
    for i in range(22): t = i / 22; torus(1.35 - 1.2 * t, .03 * (1.3 - t), glow('#8a5cff' if i % 2 else '#5ec8ff', 1.3), y=t * 2.0, z=1.3, rx=90)
    ball(.16, mat('hole', '#000000', 1), 0, 2.0, 1.3)
    for i, (k, sd) in enumerate((('k', 'w'), ('n', 'b'), ('p', 'w'), ('r', 'b'), ('b', 'w'))): a = TAU * i / 5 + .5; r = .95 - i * .1; puck(k, sd, r * math.cos(a), -.2 + i * .25, 1.3 + r * math.sin(a), .33 - i * .03, rx=60, ry=40 * math.cos(a), rz=20)
def launch():
    rocket(white(), False).location.z = 1.0; lathe([(0, .55), (.1, .8), (.22, 1.22), (0, 1.25)], glow('#ffb030', 1.8)); S = mat('smoke', '#e6e2dc', 1); random.seed(3)
    for i in range(34): a = random.uniform(0, TAU); r = random.uniform(.1, 1.2); ball(random.uniform(.12, .28), S, r * math.cos(a), r * math.sin(a) * .7, random.uniform(.08, .3) * (1.4 - r * .6), seg=16)
    puck('n', 'w', -1.2, -.7, .0, .32); puck('p', 'b', 1.2, -.75, .0, .3); point((0, -.2, .7), 60, '#ff9a40')
def starmap():
    box(3.2, .06, 2.1, SP(), .03, z=.2, rx=-12); random.seed(8); [box(3.3, .1, .08, gold(), .02, z=z, y=(z - .2) * .21, rx=-12) for z in (.18, 2.25)]; P = [(-1.25, .65), (-.75, 1.45), (-.1, 1.05), (.45, 1.75), (1.2, 1.3), (.9, .6)]; q = lambda x, z: (x, (z - .2) * .21 - .06, z)
    tube([q(*p) for p in P], .018, glow('#9fd8ff', 2)); [extrude([star_ring(4, .13, .045)], .03, glow('#ffffff', 3), .004, x=x, y=q(x, z)[1] - .03, z=z, rx=78) for x, z in P]; [ball(random.uniform(.012, .025), glow('#ffffff', 3), *q(random.uniform(-1.5, 1.5), random.uniform(.35, 2.1)), seg=6) for _ in range(45)]
    puck('n', 'w', -.75, -.25, 1.3, .24, rx=70); puck('q', 'b', 1.2, -.25, 1.15, .24, rx=70); puck('p', 'w', .45, -.2, 1.62, .18, rx=70)
def warpdrive():
    for i in range(40): random.seed(i); a = random.uniform(0, TAU); r = random.uniform(.45, 1.5); c = random.choice(('#8fd0ff', '#b48cff', '#ffffff')); tube([(r * math.cos(a), -.2, 1.2 + r * math.sin(a)), (r * .35 * math.cos(a), 2.6, 1.2 + r * .35 * math.sin(a))], .02, glow(c, 1.8), taper=lambda t: 1 - t * .7)
    for k, x, z, s in (('n', -.5, 1.35, .5), ('k', .55, .95, .42)): puck(k, 'w' if x < 0 else 'b', x, -.5, z, s, rx=74); [torus(s * (1 - .1 * j), .012, glow('#5ec8ff', 1.4 - .3 * j), x=x * (1 - .12 * j), y=-.2 + .3 * j, z=1.2 + (z - 1.2) * (1 - .12 * j), rx=78) for j in range(4)]
def sknight(): puck(None, 'w', 0, 0, 0, .8); piece('n', z=.35, s=.95, m=silver(), rz=0); [group([cyl(.13, .55, white(), z=0), lathe([(0, .85), (.13, .55), (0, .55)], red()), lathe([(0, -.4), (.05, -.25), (.11, 0), (0, 0)], glow('#5ec8ff', 2))], .15, y, .85) for y in (-.45, .45)]
def cpawn(): puck(None, 'b', 0, 0, 0, .8); piece('p', z=.35, s=1.1, m=mat('starp', '#ffd890', .3, emit=.9, coat=1)); [torus(.75 + .2 * i, .02, glow('#ffc23a', 1.4), z=1.1, rx=70 - 50 * i, ry=25 * i) for i in range(3)]; sky(6, 1.2)

# ---- season 3
def libglasses():
    T = mat('tort', '#4a2412', .2, coat=1, color2='#8a4a1c', tex='marble', scale=3); P = []
    for s in (-1, 1): P += [torus(.55, .085, T, x=s * .7, rx=90), at(lathe([(0, .02), (.52, .01), (.52, -.01), (0, -.02)], mat('lens2', '#e6fbf4', .02, trans=1)), s * .7, rx=90), tube([(s * 1.25, 0, .1), (s * 1.36, .1, .1), (s * 1.38, 1.4, .06), (s * 1.34, 1.85, -.25)], .05, T, smooth=True), box(.1, .05, .16, brass(), .015, x=s * 1.27, y=-.07, z=.02)]
    P.append(tube([(-.18, 0, .12), (0, -.03, .22), (.18, 0, .12)], .06, T, smooth=True)); group(P, z=.72, rz=-22, rx=4); group(book(mat('cov9', '#2a3c66', .5, coat=.15, bump=.2, scale=40), 2.6, .3, 1.9), .1, .6, .16, rx=90, rz=-10)
def hallboard():
    board(3.2, felt(), rim=walnut(), th=.4, rz=38, z=.4); g = group([], rz=38, z=.41); [setattr(puck(k, sd, x, y, 0, .33), 'parent', g) for k, sd, x, y in (('k', 'w', -.75, -.85), ('n', 'b', .3, .7), ('p', 'w', .75, -.6), ('r', 'b', -.65, .55))]
    for i in range(12): box(.22, .3, .012, paper(), .002, x=-1.6 + i * .29, y=-1.87, z=.005).parent = g
def cap():
    T = mat('tweed', '#6a6252', .95, bump=.6, scale=40, tex='weave', color2='#4e483c'); P = [ball(1.0, T, 0, .12, .42, sx=1.0, sy=1.12, sz=.52), lathe([(.86, .1), (.9, .12), (.9, .34), (.84, .4)], T), ball(.95, T, 0, -.62, .2, sx=.78, sy=.75, sz=.13), ball(.08, T, 0, .12, .96), glyph('r', .42, .05, gold(), .01, y=-.86, z=.44, rx=68)]; group(P, rz=22)
def rulebook(): group(book(mat('rulec', '#1f3f7a', .45, coat=.2, bump=.3, scale=38)) + [glyph('k', .75, .05, gold(), .01, y=-.25, z=1.15, rx=90), box(.9, .03, .06, gold(), .005, y=-.25, z=.55), box(.6, .03, .05, gold(), .005, y=-.25, z=.42)], rz=24, rx=-5)
def scorecard():
    P = [box(1.7, .03, 2.3, paper(), .01), box(1.4, .02, .2, walnut(), .005, y=-.025, z=2.0)]; I = mat('ink', '#14234a', .3); random.seed(6)
    for r in range(9): P += [box(1.45, .012, .012, I, 0, y=-.02, z=.2 + r * .19)] + [tube(curve([(x0 + i * .06, -.028, .28 + r * .19 + random.uniform(-.03, .04)) for i in range(5)], 3), .009, I) for x0 in (-.6, -.05, .4) if r < 8]
    P += [box(.012, .012, 1.75, I, 0, x=x, y=-.02, z=.18) for x in (-.15, .32)]; group(P, rx=-14, rz=12, z=.05); group([cyl(.055, 1.3, mat('pencil', '#e0a52a', .4, coat=.4), seg=6, bev=0), lathe([(0, -.16), (.055, 0), (0, 0)], oak(), 6), cyl(.057, .1, red(), z=1.3, bev=.01)], 1.05, -.45, .1, ry=-18, rx=10)
def bookpet():
    g = group(book(cov=mat('covp', '#8a2a3a', .5, coat=.15, bump=.2, scale=40), w=1.3, d=.5, h=1.6), z=.4, rz=16); P = [ball(.17, white(), x, -.32, 1.1, seg=24) for x in (-.24, .26)] + [ball(.1, black(), x, -.45, 1.1, seg=20) for x in (-.24, .26)] + [tube([(-.16, -.32, .82), (.02, -.34, .74), (.18, -.32, .82)], .025, black(), smooth=True)]
    for x in (-.3, .3): P += [tube([(x, 0, .02), (x, 0, -.3)], .05, black()), ball(.14, black(), x, -.08, -.32, sy=1.5, sz=.6, seg=20)]
    for o in flat(P): o.parent = g
def bigcup(m, top):
    def f():
        P = [box(.95, .95, .28, darkmarble(), .04), box(.75, .75, .22, darkmarble(), .03, z=.28), box(.5, .02, .12, gold(), .01, y=-.385, z=.33), lathe([(0, .5), (.34, .5), (.36, .57), (.16, .66), (.09, .85), (.15, .97), (.08, 1.08), (.2, 1.18)] + curve([(.42, 1.32), (.56, 1.7), (.58, 2.1)], 8) + [(.63, 2.13), (.61, 2.17), (.54, 2.14)] + curve([(.5, 1.7), (.3, 1.4), (0, 1.32)], 8), m())]
        for s in (-1, 1): P.append(tube([(s * .55, 0, 2.0), (s * .88, 0, 2.05), (s * .95, 0, 1.75), (s * .72, 0, 1.45), (s * .42, 0, 1.38)], .05, m(), smooth=True))
        if top: P += [lathe([(.6, 2.15), (.5, 2.3), (.12, 2.42), (0, 2.42)], m()), piece('k', z=2.36, s=.42, m=gold())]
        else: P.append(glyph('q', .5, .05, gold(), .01, y=-.55, z=1.72, rx=84))
        group(P, rz=14)
    return f
def satchel(): C, L = canvas(), leather(); P = [box(2.0, .75, 1.35, C, .14), box(2.04, .86, .75, L, .1, y=-.04, z=.66), tube([(-.98, 0, 1.2), (-.7, .1, 2.2), (.2, .15, 2.55), (.9, .1, 2.1), (.98, 0, 1.2)], .06, L, smooth=True)] + [box(.16, .06, .55, L, .015, x=x, y=-.5, z=.42) for x in (-.5, .5)] + [box(.24, .08, .2, brass(), .03, x=x, y=-.54, z=.5) for x in (-.5, .5)]; [P.append(box(.22, .5, .5 + .1 * i, mat('sb%d' % i, ['#7a2a24', '#24513f', '#2a3c66', '#8a6a34'][i], .5), .02, x=-.6 + i * .32, y=.1, z=1.15, ry=[-6, 4, -3, 8][i])) for i in range(4)]; group(P, rz=18)
def clockpet():
    place(clock, 0, 0, .4, 0, .85); [tube([(x, 0, .42), (x, 0, .1)], .05, black()) for x in (-.5, .5)]; [ball(.15, black(), x, -.1, .08, sy=1.5, sz=.6, seg=20) for x in (-.5, .5)]; [ball(.035, black(), x, -.45, 1.02, seg=10) for x in ()]
def magnifier(): B = brass(); group([torus(.85, .09, B), lathe([(0, .1), (.5, .07), (.82, 0), (.5, -.07), (0, -.1)], mat('lens3', '#e9fbf6', .02, trans=1)), cyl(.11, .25, B, x=.88, ry=90), cyl(.15, 1.35, walnut(), x=1.12, ry=90, bev=.05), torus(.15, .03, B, x=1.15, ry=90)], -.35, -.2, 1.35, rx=70, ry=38, rz=-8); puck('n', 'b', -.45, .5, .0, .55); puck('p', 'w', .75, -.55, 0, .36)
def vest():
    C = mat('khaki', '#b59a6a', .9, bump=.4, scale=46, tex='weave', color2='#a3895c'); P = []
    for s in (-1, 1):
        P += [extrude([[(s * a, b) for a, b in ((.05, 0), (.85, 0), (.9, 1.3), (.66, 1.55), (.72, 2.1), (.42, 2.35), (.05, 1.7))]], .34, C, .12, y=-.12, rx=90)]
        for z, w in ((.2, .56), (.95, .46)): P += [box(w, .16, .5, C, .06, x=s * .47, y=-.36, z=z), box(w + .04, .2, .16, C, .05, x=s * .47, y=-.37, z=z + .4), ball(.035, brass(), s * .47, -.48, z + .45, seg=12)]
        P.append(tube([(s * .3, -.44, 1.42), (s * .3, -.44, 1.78)], .03, brass() if s > 0 else black()))
    P += [extrude([[(-.88, 0), (.88, 0), (.92, 1.3), (.66, 1.55), (.72, 2.1), (.4, 2.35), (-.4, 2.35), (-.72, 2.1), (-.66, 1.55), (-.92, 1.3)]], .2, mat('khaki2', '#8f7850', .9), .08, y=.2, rx=90), box(.05, .05, 1.65, brass(), .01, y=-.3, z=.03)]; group(P, rz=14)
def gavel(): W = walnut(); lathe([(0, 0), (.75, 0), (.78, .06), (.7, .2), (.62, .24), (0, .24)], W, bev=.01); group([lathe([(0, -.55), (.3, -.55), (.34, -.5), (.34, -.34), (.26, -.28), (.27, .28), (.34, .34), (.34, .5), (.3, .55), (0, .55)], W, bev=.01), torus(.275, .03, brass(), z=0), tube([(.2, 0, 0), (.8, 0, 0), (1.95, 0, 0)], .1, W, taper=lambda t: .75 + .45 * t), ball(.15, W, 2.0, 0, 0)], -.35, -.1, .95, ry=-24, rz=-20)
def medal(m=None):
    m = m or copper(); P = [lathe([(0, 0), (.72, 0), (.78, .05), (.78, .13), (.72, .18), (.62, .18), (.6, .14), (0, .14)], m), glyph('r', .85, .07, m, .015, z=.16)] + [ball(.045, m, .68 * math.cos(TAU * i / 24), .68 * math.sin(TAU * i / 24), .18, seg=10) for i in range(24)]; group(P, rx=84, z=.82, y=-.1); torus(.14, .035, m, z=1.7, rx=90)
    for s, c in ((-1, '#b8262a'), (1, '#24488c')): solid(shape(lambda b, s=s: _strip(b, s), mat('rib' + c, c, .6, sheen=.4), auto=80), .03)
def _strip(b, s):
    A = [[b.verts.new((s * (.0 + .62 * t) + w * .2, .06 * s * .5 + .04 * math.sin(t * 5), 1.72 + 1.15 * t)) for w in (-1, 1)] for t in [i / 12 for i in range(13)]]
    for p, q in zip(A, A[1:]): b.faces.new((p[0], q[0], q[1], p[1]))
def ghelmet(): S, G = steel(), gold(); P = [lathe([(.78, 0), (.82, .05), (.8, .5)] + [(.8 * math.cos(a), .75 + .8 * math.sin(a)) for a in [i * math.pi / 24 for i in range(12)]] + [(0, 1.55)], S), lathe([(.76, .02), (.72, .5), (.6, 1.1), (0, 1.4)], velvet()), torus(.82, .05, G, z=.06), torus(.81, .035, G, z=.8), box(1.1, .3, .16, black(), .05, y=-.72, z=.55), box(.12, .12, .75, G, .03, y=-.83, z=.1), box(1.25, .1, .06, G, .02, y=-.83, z=.74)] + [tube([(0, y, z) for y, z in ((-.65, 1.35), (-.35, 1.85), (.2, 2.05), (.75, 1.75), (1.05, 1.1))], .16, velvet(), smooth=True, taper=lambda t: .5 + math.sin(math.pi * t) * .8), glyph('k', .5, .06, G, .01, y=-.74, z=1.16, rx=70)]; group(P, rz=24)
def sash():
    c = curve([(-1.2, 0, 2.1), (-.7, -.25, 1.75), (.1, -.35, 1.05), (.9, -.1, .4)], 10); solid(shape(lambda b: _band(b, c, .3), red(), auto=80), .04); solid(shape(lambda b: _band(b, c, .1, -.03), gold(), auto=80), .04)
    P = [lathe([(0, 0), (.42, 0), (.45, .06), (.42, .12), (0, .12)], gold()), glyph('p', .55, .05, red(), .01, z=.13)] + [box(.2, .32, .05, red() if i % 2 else gold(), .015, x=.5 * math.cos(TAU * i / 14), y=.5 * math.sin(TAU * i / 14), rz=360 * i / 14 - 90) for i in range(14)]; group(P, .85, -.35, .62, rx=80); [extrude([[(0, 0), (.24, 0), (.24, -.75), (.12, -.62), (0, -.75)]], .04, red() if i else gold(), .01, x=.6 + .26 * i, y=-.22, z=.42, rx=90, ry=8 * (1 - 2 * i)) for i in (0, 1)]
def _band(b, c, w, dy=0):
    A = [[b.verts.new((p[0] + s * w * .6, p[1] + dy, p[2] + s * w * .75)) for s in (-1, 1)] for p in c]
    for p, q in zip(A, A[1:]): b.faces.new((p[0], q[0], q[1], p[1]))
def bustpet(): place(bust, 0, 0, .3, 0, .9); [ball(.17, white(), x, -.12, .12, sy=1.5, sz=.65, seg=20) for x in (-.3, .3)]
def pawnpet():
    piece('p', z=.35, s=1.25); [ball(.1, white(), x, -.27, 1.93, seg=20) for x in (-.12, .12)]; [ball(.06, black(), x, -.355, 1.93, seg=16) for x in (-.12, .12)]; tube([(-.08, -.31, 1.77), (0, -.32, 1.73), (.08, -.31, 1.77)], .015, black(), smooth=True); [ball(.17, ebony(), x, -.12, .14, sy=1.6, sz=.65, seg=20) for x in (-.27, .27)]; [tube([(x, 0, .4), (x, -.02, .15)], .05, ebony()) for x in (-.27, .27)]; extrude([star_ring(5, .16, .075)], .05, gold(), .01, x=.75, y=-.2, z=2.2, rx=90)
def study(): board(3.2, greenleather(), rim=walnut(), th=.35, rz=38, z=.35); g = group([], rz=38, z=.36); [setattr(piece(k, sd, x, y, 0, s=.42), 'parent', g) for k, sd, x, y in (('k', 'w', -.5, -.6), ('p', 'w', .2, -.2), ('p', 'w', .75, -.55), ('k', 'b', .3, .9), ('p', 'b', -.6, .5))]
def march():
    for i, k in enumerate('rnbqkbnr'): piece(k, 'w', -1.75 + i * .5, .35 - .0 * i, 0, s=.42, m=gold() if k == 'k' else None)
    for i in range(8): piece('p', 'w', -1.75 + i * .5, -.35, 0, s=.4)
    for s in (-1, 1): group([tube([(0, 0, 0), (0, 0, 1.0)], .035, gold()), lathe([(.035, 1.0), (.08, 1.2), (.26, 1.4), (.24, 1.4), (.06, 1.2), (.02, 1.0)], gold()), box(.4, .02, .4, red(), .01, x=.22 * s, z=.35)], s * 1.35, .2, 1.25, ry=s * 38)
def grandtour():
    box(3.4, 2.3, .05, mat('map', '#d8c79a', .8, bump=.1, scale=3, color2='#b9b07a', tex='marble'), .01, rz=12); [cyl(.13, 2.35, oak(), x=s * 1.7 * math.cos(math.radians(12)), y=s * 1.7 * math.sin(math.radians(12)) - 0, z=.1, rx=90, rz=12) for s in ()]
    P = [(-1.3, -.7), (-.7, .3), (.1, -.35), (.7, .55), (1.35, .1)]; tube([(x, y, .07) for x, y in P], .025, red(), smooth=True)
    for (x, y), k in zip(P, 'pnbrq'): puck(k, 'w' if k in 'pbq' else 'b', x, y, .06, .26); 
    for x, y in P[1:4]: tube([(x + .25, y + .1, .06), (x + .25, y + .1, .75)], .018, brass()); extrude([[(0, 0), (.36, -.1), (0, -.22)]], .02, red(), .004, x=x + .27, y=y + .1, z=.75, rx=90)
    piece('k', x=1.45, y=.95, s=.5, m=gold())
def gcrown():
    place(gear.crown, 0, 0, 0, 0, 1); [piece(k, x=1.07 * math.cos(a), y=1.07 * math.sin(a), z=1.52, s=.24, m=ivory()) for k, a in zip('qnkbr', [math.radians(54 + 72 * i) for i in range(5)])]

S2 = [('starboard', 'board', sboard(SP, d_star)), ('orbit-emote', 'emote', orbit_e), ('space-helmet', 'gear', helmet), ('comet-board', 'board', sboard(SP, d_comet)), ('gravity-warp', 'intro', warp), ('space-pet', 'pet', robot),
      ('nebula-board', 'board', sboard(lambda: mat('neb', '#3a1466', .3, coat=.6, color2='#d04a9a', tex='marble', scale=.8, emit=0), d_neb)), ('zero-g-emote', 'emote', zerog), ('astronaut-gear', 'gear', gloves), ('supermassive-board', 'board', sboard(SP, d_orbit)), ('void-emote', 'emote', void),
      ('space-knight', 'kit', sknight), ('rocket-intro', 'intro', launch), ('space-visor', 'gear', visor), ('star-map', 'intro', starmap), ('antigrav-feet', 'gear', boots), ('solar-flare', 'emote', flare), ('space-echo', 'emote', echo), ('meteor-shield', 'gear', shield),
      ('blackhole-board', 'board', sboard(SP, d_hole)), ('space-trophy', 'gear', rocket), ('cosmic-pawn', 'kit', cpawn), ('orbit-crown', 'gear', orbitcrown), ('space-whisper', 'emote', whisper), ('starfall', 'emote', starfall), ('quantum-emote', 'emote', quantum), ('warp-drive', 'intro', warpdrive), ('space-aura', 'emote', aura),
      ('cosmic-board', 'board', sboard(SP, d_gal(2, ('#8fd0ff', '#ffffff', '#b48cff')))), ('universe-board', 'board', sboard(SP, d_gal(4, ('#ffb060', '#ff7ab0', '#fff0c0'))))]
S3 = [('librarian-glasses', 'gear', libglasses), ('tournament-board', 'board', hallboard), ('tournament-cap', 'gear', cap), ('rulebook', 'gear', rulebook), ('scorecard', 'gear', scorecard), ('book-pet', 'pet', bookpet), ('grand-trophy', 'gear', bigcup(silver, True)), ('library-back', 'gear', satchel), ('chess-clock-pet', 'pet', clockpet),
      ('magnifying-glass', 'gear', magnifier), ('travel-vest', 'gear', vest), ('gavel', 'gear', gavel), ('medal', 'gear', medal), ('grandmaster-helmet', 'gear', ghelmet), ('trophy-cup', 'gear', bigcup(silver, False)), ('ribbon', 'gear', sash), ('bust-pet', 'pet', bustpet), ('tournament-hat', 'gear', lambda: (place(tophat, 0, 0, 0, 0, 1))),
      ('pet-pawn', 'pet', pawnpet), ('endgame-board', 'board', study), ('victory-intro', 'intro', march), ('grand-intro', 'intro', grandtour), ('grandmaster-crown', 'gear', gcrown)]
ART = {f'rewards/s2-{k}': (t, f) for k, t, f in S2}; ART.update({f'rewards/s3-{k}': (t, f) for k, t, f in S3})
