"""Battle Pass season 1, The Grand Tour: cafes, salons and tournament halls (content/battlepass/season-1.json)."""
from kit import *

def tophat():
    S = silk(); prof = [(0, 1.62), (.6, 1.6), (.66, 1.56), (.64, 1.3)] + curve([(.62, 1.0), (.6, .6), (.64, .3)], 6) + curve([(.7, .16), (.95, .1), (1.18, .2)], 6) + [(1.2, .17)] + curve([(.95, .05), (.68, .1), (.6, .2)], 6) + [(0, .2)]
    P = [lathe(prof, S), lathe([(.645, .26), (.665, .28), (.63, .6), (.61, .6)], gold()), torus(1.19, .02, gold(), z=.185)]
    P += [cyl(.2, .05, ebony(), y=-.66, z=.62, rx=84), torus(.2, .025, gold(), y=-.7, z=.62, rx=84), glyph('n', .3, .06, gold(), y=-.71, z=.62, rx=84)]
    group(P, rz=14, rx=-3)

def pincenez():
    B = brass(); P = []
    for sx in (-1, 1): P += [torus(.52, .045, B, x=sx * .62, rx=90), lathe([(0, .02), (.5, .01), (.5, -.01), (0, -.02)], mat('lens2', '#e6fbf4', .02, trans=1))]; at(P[-1], sx * .62, rx=90)
    P += [tube([(-.14, 0, .16), (-.08, -.04, .38), (.08, -.04, .38), (.14, 0, .16)], .035, B, smooth=True)] + [tube([(sx * .16, .02, .06), (sx * .1, .14, -.1), (sx * .16, .16, -.3)], .03, B, smooth=True) for sx in (-1, 1)]
    P += [torus(.07, .02, B, x=1.2, rx=90)]; group(P, z=.74, rz=-16, rx=6)
    pts = curve([(1.12, -.35, .75), (1.4, -.4, .4), (1.2, -.6, .06), (.5, -.85, .05), (-.4, -.8, .05), (-1.1, -.5, .05)], 13)
    for i, p in enumerate(pts): torus(.042, .012, B, *p, rx=90 if i % 2 else 0, rz=35 * i)

def goldenpawn():
    P = [box(1.05, 1.05, .16, darkmarble(), .03), box(.86, .86, .34, marble(), .03, z=.16), box(.5, .02, .15, brass(), .01, y=-.44, z=.25), torus(.42, .03, brass(), z=.52)]
    group(P + [piece('p', z=.5, s=.95, m=gold())], rz=18)

def book(cov=None, w=1.5, d=.42, h=2.0, spine=True):
    cov = cov or leather(); G = brass()
    P = [box(w, .06, h, cov, .02, y=-d / 2), box(w, .06, h, cov, .02, y=d / 2), box(w - .1, d - .06, h - .12, paper(), .01, x=.03, z=.06)]
    P += [extrude([[(0, -d / 2 - .03), (0, d / 2 + .03)] + [(-.13 * math.cos(math.radians(a)), (d / 2 + .03) * math.sin(math.radians(a))) for a in range(70, -71, -10)]], h, cov, .015, x=-w / 2 + .01, z=h / 2)]
    for z in (.32, .62, h - .62, h - .32): P.append(box(.05, d + .1, .05, G, .015, x=-w / 2 - .1, z=z))
    for x, z in ((-w / 2 + .2, .14), (w / 2 - .14, .14), (-w / 2 + .2, h - .14), (w / 2 - .14, h - .14)): P.append(box(.2, .03, .2, G, .01, x=x, y=-d / 2 - .035, z=z - .1))
    return P

def theorybook():
    P = book(); P += [torus(.46, .02, brass(), y=-.25, z=1.0, rx=90), glyph('n', .66, .05, brass(), .01, y=-.25, z=1.0, rx=90), box(.16, .015, 1.0, red(), .004, x=.3, y=.02, z=1.45), box(.16, .015, .3, red(), .004, x=.3, y=.02, z=2.3, rx=20)]
    group(P, rz=24, rx=-5)

def dial(r, x, y, z, hh=40, mm=200):
    P = [cyl(r, .05, white(), rx=90), torus(r, .05, brass(), y=-.05, rx=90)]
    for i in range(12): a = TAU * i / 12; P.append(box(.03, .02, .1 if i % 3 else .16, black(), .003, x=(r * .78) * math.sin(a), y=-.06, z=(r * .78) * math.cos(a) - .05, ry=0))
    for a, l, w in ((hh, r * .5, .05), (mm, r * .72, .035)): P.append(box(w, .02, l, black(), .004, y=-.08, ry=a))
    P.append(cyl(.05, .05, red(), y=-.07, rx=90, bev=.01)); return group(P, x, y, z)

def clock():
    W = walnut(); P = [box(2.3, .7, 1.15, W, .1, z=.12), box(2.5, .86, .14, W, .04), box(2.3, .74, .05, brass(), .015, z=.14)]
    P += [dial(.4, -.56, -.36, .72, 300, 60), dial(.4, .56, -.36, .72, 330, 340)]
    P += [cyl(.13, .3, brass(), x=-.62, z=1.25), cyl(.19, .1, red(), x=-.62, z=1.5, bev=.04), cyl(.13, .16, brass(), x=.62, z=1.25), cyl(.19, .1, red(), x=.62, z=1.38, bev=.04), box(.04, .03, .2, red(), .005, x=0, y=-.37, z=1.0)]
    group(P, rz=16)

def necklace():
    G = gold(); P = [lathe([(0, -.1), (.7, -.08), (.76, 0), (.7, .08), (0, .1)], G, bev=.02), torus(.74, .06, G), cyl(.1, .16, G, y=.8, z=0, rx=90), torus(.14, .035, G, y=.98)]
    for sx in (-1, 1):
        P += [cyl(.27, .03, white(), x=sx * .31, z=.09), torus(.27, .025, G, x=sx * .31, z=.12), box(.03, .2, .01, black(), 0, x=sx * .31, y=.08, z=.125, rz=0), box(.13, .03, .01, black(), 0, x=sx * .31 + .05, y=0, z=.125), ball(.03, red(), sx * .31, 0, .13, seg=14)]
    P.append(glyph('k', .26, .04, G, .006, y=-.45, z=.09)); group(P, rx=72, z=.86, rz=-12)
    for side in (-1, 1):
        pts = curve([(side * .05 + .2, .1, 1.95), (side * .55 + .1, .25, 2.15), (side * 1.1, .3, 1.5), (side * 1.25, .1, .6), (side * 1.1, -.3, .06), (side * .5, -.8, .06)], 15)
        for i, p in enumerate(pts): torus(.055, .016, G, *p, rx=90 if i % 2 else 0, rz=35 * i, ry=20)

def chair(alive=True):
    W = oak(); D = walnut(); P = [cyl(.62, .1, D, z=.86, bev=.04), cyl(.5, .05, velvet(), z=.95, bev=.025), torus(.6, .03, W, z=.55)]
    for x, y in ((-.42, -.42), (.42, -.42), (-.42, .42), (.42, .42)): P.append(tube([(x * .9, y * .9, .88), (x * 1.05, y * 1.05, .45), (x * 1.35, y * 1.35, .02)], .055, W, smooth=True))
    P += [tube([(-.48, .42, .9), (-.54, .56, 1.5), (-.4, .62, 2.05), (0, .64, 2.25), (.4, .62, 2.05), (.54, .56, 1.5), (.48, .42, .9)], .06, W, smooth=True), tube([(-.28, .46, .92), (-.32, .56, 1.45), (0, .6, 1.85), (.32, .56, 1.45), (.28, .46, .92)], .045, W, smooth=True)]
    for sx in (-1, 1) if alive else (): P += [ball(.075, white(), sx * .17, -.6, .93, seg=20), ball(.045, black(), sx * .17, -.66, .93, seg=16)]
    if alive: P += [tube([(-.1, -.65, .84), (0, -.67, .8), (.1, -.65, .84)], .015, black(), smooth=True)]
    group(P, rz=-26, rx=0, ry=0)
    for r, x in ((.05, .95), (.035, 1.12)) if alive else (): ball(r, mat('puff', '#d9e6df', 1), x, .3, .1)

def tower():
    S = mat('stone', '#a9aba2', .85, bump=.7, scale=7, color2='#85887f'); D = mat('stone2', '#6f736c', .85, bump=.7, scale=7); P = [lathe([(0, 0), (.72, 0), (.74, .12), (.62, .25), (.56, 1.5), (.7, 1.66), (.7, 1.9), (0, 1.9)], S)]
    for i in range(8): P.append(box(.24, .2, .26, S, .03, x=.6 * math.cos(TAU * i / 8), y=.6 * math.sin(TAU * i / 8), z=1.88, rz=45 * i + 90))
    random.seed(3)
    for j in range(6):
        for i in range(9):
            if random.random() < .5: a = TAU * (i + .5 * (j % 2)) / 9; r = .625 - .012 * j * 2; P.append(box(.26, .06, .13, D if random.random() < .5 else S, .025, x=r * math.cos(a) * .97, y=r * math.sin(a) * .97, z=.34 + j * .19, rz=math.degrees(a) + 90))
    P += [extrude([[(-.17, 0), (.17, 0), (.17, .36)] + [(.17 * math.cos(math.radians(a)), .36 + .17 * math.sin(math.radians(a))) for a in range(15, 180, 15)] + [(-.17, .36)]], .1, walnut(), .02, y=-.66, z=.08, rx=90)]
    for sx in (-1, 1): P += [ball(.12, white(), sx * .2, -.54, 1.18, seg=24), ball(.07, black(), sx * .2, -.63, 1.18, seg=18), ball(.022, glow('#ffffff', 2), sx * .2 - .03, -.695, 1.21, seg=10), ball(.16, D, sx * .32, -.2, .02, sy=1.5, sz=.5, seg=24)]
    P += [tube([(-.12, -.62, .92), (0, -.64, .86), (.12, -.62, .92)], .02, black(), smooth=True), cyl(.025, .75, brass(), z=1.9), shape(lambda b: _flag(b), red(), auto=80)]; group(P, rz=20, ry=-4)

def _flag(b):
    N = 16; a = [b.verts.new((.03 + .5 * i / N, .05 * math.sin(i * .7), 2.62 - .1 * i / N)) for i in range(N + 1)]; c = [b.verts.new((.03 + .5 * i / N, .05 * math.sin(i * .7), 2.3 + .1 * i / N)) for i in range(N + 1)]
    for i in range(N): b.faces.new((a[i], a[i + 1], c[i + 1], c[i]))

def tableboard():
    P = [cyl(1.35, .12, oak(), z=1.0, bev=.05), torus(1.35, .035, brass(), z=1.06), cyl(.1, .95, gun(), z=.08), lathe([(0, 0), (.6, 0), (.55, .06), (.12, .14), (0, .14)], gun()), torus(.26, .02, mat('coffee', '#4a2a14', .6), x=-.5, y=-.45, z=1.12, s=(1, 1, .15))]
    C = white(); P += [group([lathe([(0, 0), (.16, 0), (.3, .12), (.33, .3), (.3, .3), (.27, .14), (0, .06)], C), cyl(.27, .01, mat('brew', '#2a1408', .1, coat=1), z=.22, bev=0), torus(.11, .03, C, x=.38, z=.17, rx=90), lathe([(0, 0), (.3, 0), (.48, .06), (.47, .08), (.3, .03), (0, .03)], C)], .62, .45, 1.12)]
    P += [box(.13, .13, .13, white(), .015, x=.2, y=-.8, z=1.12, rz=25), box(.13, .13, .13, white(), .015, x=.36, y=-.72, z=1.12, rz=60)]
    for k, sd, x, y in (('k', 'w', -.75, .4), ('n', 'b', -.2, .55), ('p', 'w', -.05, 0), ('q', 'b', .55, -.4), ('p', 'b', -.85, -.15)): P.append(puck(k, sd, x, y, 1.12, .2))
    group(P, rz=0)

def face(kind, side='w', r=1.0, **p):
    """A puck stood on its edge with a face: the emotes."""
    ink = ebony() if side == 'w' else gold(); body = ivory() if side == 'w' else gold() if side == 'g' else ebony(); ink = ebony() if side == 'g' else ink
    P = [lathe([(0, 0), (.9, 0), (.985, .06), (1, .13), (1, .3), (.97, .38), (.88, .42), (0, .42)], body, smooth_deg=50), torus(.995, .045, brass(), z=.21), torus(.84, .02, brass(), z=.42)]
    arc = lambda x, y, w, h, t=.05: tube([(x + w * (i / 12 - .5), y + h * (1 - (i / 6 - 1) ** 2), .43) for i in range(13)], t, ink)
    if kind == 'grin':
        P += [arc(-.32, .16, .34, .2), arc(.32, .16, .34, .2), extrude([[(-.48, -.12), (.48, -.12)] + [(.48 * math.cos(math.radians(a)), -.12 + .46 * math.sin(math.radians(a))) for a in range(-10, -180, -10)]], .06, mat('mouth', '#5a1016', .5), .015, z=.43), extrude([[(-.42, -.14), (.42, -.14), (.38, -.26), (-.38, -.26)]], .07, white(), .015, z=.44)]
    if kind == 'salty':
        P += [arc(-.32, .08, .34, -.02, .045), arc(.32, .08, .34, -.02, .045), tube([(-.55, .3, .43), (-.15, .42, .43)], .05, ink), tube([(.18, .26, .43), (.52, .26, .43)], .05, ink), arc(0, -.42, .55, .16), ball(.13, mat('drop', '#58b8f0', .05, coat=1, trans=.4), .74, .42, .5, sy=1.35, seg=30)]
    if kind == 'wink':
        P += [arc(-.32, .14, .34, .18), ball(.12, ink, .32, .2, .42, sz=.4, seg=24), arc(0, -.2, .8, -.24)]
    if kind == 'shock':
        P += [ball(.15, ink, -.33, .22, .42, sz=.4), ball(.15, ink, .33, .22, .42, sz=.4), ball(.2, mat('mouth', '#5a1016', .5), 0, -.32, .42, sy=1.35, sz=.3)]
    return group([group(P, rx=90, y=.2)], **p)

def bubble(txt, x, y, z, s=1, m=None, ry=0):
    P = [extrude([[(a, b) for a, b in rrect(1.1, .74, .2)]], .16, m or white(), .05), extrude([[(-.28, -.3), (.02, -.3), (-.34, -.62)]], .15, m or white(), .03)]
    t = text(txt, .56, .05, red(), 0, .02, .1, rx=0); return group(P + [t], x, y, z, 90, ry, 0, s)

def opponent():
    face('shock', 'b', x=-.62, y=.2, z=.86, rz=-14, s=.86); face('grin', 'w', x=.62, y=-.3, z=.72, rz=14, s=.72)
    bubble('!', -.78, .1, 2.2, .95, ry=8); bubble('?', .72, -.4, 1.85, .8, brass(), ry=-8)

def bust():
    M = marble(); P = [box(1.0, .8, .2, darkmarble(), .03), lathe([(0, .2), (.42, .2), (.42, .28), (.26, .36), (.22, .52), (.34, .6), (0, .6)], M)]
    P += [ball(.62, M, 0, .02, .92, sx=1.25, sy=.72, sz=.62), tube([(0, .05, 1.0), (0, .02, 1.35), (0, 0, 1.6)], .2, M, smooth=True), ball(.38, M, 0, 0, 1.78, sx=.86, sy=1.0, sz=1.16), ball(.2, M, 0, -.12, 1.5, sx=.95, sz=.8)]
    P += [ball(.075, M, 0, -.4, 1.72, sx=.8, sy=1.5, sz=1.15, seg=24), tube([(-.1, -.36, 1.56), (0, -.39, 1.55), (.1, -.36, 1.56)], .025, M, smooth=True)]
    for sx in (-1, 1): P += [ball(.07, M, sx * .14, -.31, 1.84, sy=.6, seg=20), tube([(sx * .05, -.38, 1.93), (sx * .15, -.38, 1.97), (sx * .24, -.31, 1.92)], .03, M, smooth=True), ball(.09, M, sx * .34, 0, 1.76, sx=.5, sz=1.3, seg=20)]
    random.seed(8)
    for i in range(58):
        a = random.uniform(0, TAU); e = random.uniform(.05, 1.35); x, y, z = .4 * math.cos(a) * math.cos(e), .42 * math.sin(a) * math.cos(e) + .05, 1.86 + .42 * math.sin(e)
        if not (y < -.18 and z < 2.02): P.append(torus(.085, .05, M, x, y, z, rx=random.uniform(0, 180), ry=random.uniform(0, 180), seg=20))
    P += [extrude([[(-.5, -.2), (.5, -.2), (.34, .3), (0, .12), (-.34, .3)]], .12, M, .04, y=-.36, z=1.0, rx=72), piece('p', y=-.5, z=1.76, s=.2, m=gold())]; group(P, rz=22)

def robe():
    V = mat('robev', '#3a1f6e', .75, sheen=.4, bump=.12, scale=60); G = gold(); H = 2.5
    def f(b):
        N, M_ = 160, 34; g = []
        for j in range(M_ + 1):
            t = j / M_; r = .3 + .22 * min(1, t * 5) + .55 * t ** 1.3; row = []
            for i in range(N + 1):
                a = math.radians(-82 + 344 * i / N); w = 1 + .08 * t * math.sin(i * .5) + .03 * t * math.sin(i * .21)
                row.append(b.verts.new((r * w * math.cos(a), r * w * .74 * math.sin(a), H * (1 - t))))
            g.append(row)
        for A, B in zip(g, g[1:]):
            for i in range(N): b.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    P = [solid(shape(f, V, auto=70), .05), lathe([(0, .02), (.62, .02), (.4, 1.6), (.26, 2.4), (0, 2.4)], mat('inner', '#c9a86a', .8, sheen=.3))]
    for sx, a0 in ((1, -82), (-1, 262)):
        pts = [((.3 + .22 * min(1, t * 5) + .55 * t ** 1.3) * (1.03) * math.cos(math.radians(a0)), (.3 + .22 * min(1, t * 5) + .55 * t ** 1.3) * .77 * math.sin(math.radians(a0)), H * (1 - t)) for t in [i / 24 for i in range(25)]]
        P.append(tube(pts, .055, G)); P += [tube([(sx * .38, 0, 2.25), (sx * .74, -.1, 1.7), (sx * .82, -.42, 1.25)], .22, V, smooth=True, taper=lambda t: .75 + .6 * t), torus(.29, .05, G, x=sx * .82, y=-.46, z=1.2, rx=50)]
        P.append(glyph('q' if sx > 0 else 'k', .34, .04, G, .008, x=sx * .5, y=-.66, z=.62, rx=78, rz=sx * 30))
    P += [torus(.33, .1, mat('fur', '#f3efe6', 1, sheen=1, bump=1, scale=26), z=2.47), cyl(.1, .06, G, y=-.42, z=2.2, rx=90)]; group(P, rz=10)

def masks():
    def m_(mt, smile):
        P = []
        def f(b):
            bmesh.ops.create_uvsphere(b, u_segments=64, v_segments=40, radius=1)
            for v in b.verts: v.co.x *= .78 + .1 * v.co.z; v.co.y *= .42; v.co.z *= 1.0
            bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.y > .02], context='VERTS')
        o = solid(shape(f, mt, auto=70), .06); P.append(o); K = mat('hole', '#120a0c', .9)
        s = 1 if smile else -1
        for sx in (-1, 1): P += [tube([(sx * .3 + .17 * (i / 5 - 1), -.4 + .02 * abs(i - 5) / 5, .22 + s * .1 * (1 - (i / 5 - 1) ** 2)) for i in range(11)], .062, K), tube([(sx * .14, -.42, .44 + (0 if smile else .1)), (sx * .32, -.4, .54 + (.03 if smile else -.02)), (sx * .52, -.3, .46 - (0 if smile else .12))], .04, mt, smooth=True), ball(.13, mt, sx * .42, -.28, -.1 if smile else -.05, sy=.6)]
        P += [ball(.1, mt, 0, -.43, .05, sz=1.8, sx=.8, seg=24), tube([(.42 * (i / 6 - 1), -.4 + .06 * (i / 6 - 1) ** 2, -.42 - s * .2 * (1 - (i / 6 - 1) ** 2)) for i in range(13)], .085, K)]
        if not smile: P.append(ball(.07, mat('drop', '#58b8f0', .05, coat=1, trans=.4), .42, -.36, -.02, sz=1.6, seg=20))
        return P
    group(m_(mat('maskb', '#2c3a5e', .3, coat=.8), False), .55, .35, 1.25, rx=-4, ry=14, rz=16, s=.95); group(m_(gold(), True), -.45, -.25, 1.0, rx=-4, ry=-12, rz=-12)
    for x, c in ((-1.0, velvet()), (1.25, purple())): tube([(x * .85, .1, 1.45), (x * 1.15, .1, 1.1), (x * .98, -.05, .5), (x * 1.2, -.2, .06)], .05, c, smooth=True)

def rope():
    G = gold(); P = []
    for sx in (-1, 1): P += [lathe([(0, 0), (.36, 0), (.36, .06), (.12, .16), (.055, .24), (.055, 1.5), (.13, 1.54), (.13, 1.6), (.05, 1.66), (0, 1.66)], G), ball(.15, G, 0, 0, 1.78)]; at(P[-2], sx * 1.05); at(P[-1], sx * 1.05, 0, 1.78)
    pts = [(1.05 * math.sin(a) * 1.0, -.08, 1.45 - .62 * math.cos(a) ** 1) for a in [(-.5 + i / 30) * math.pi for i in range(31)]]
    P += [tube(pts, .1, velvet())] + [cyl(.11, .16, G, x=sx * 1.0, y=-.08, z=1.38, ry=sx * 10) for sx in (-1, 1)]; group(P); group([face('wink', 'w', z=.62, s=.62)], y=-.6, rz=8)
    for i, (x, z) in enumerate(((-.55, 1.72), (.0, 2.05), (.6, 1.75))): extrude([star_ring(5, .15, .07)], .06, G, .012, x=x, y=-.3, z=z, rx=90, ry=20 * i)

def pen():
    G = brass(); P = [lathe([(0, 0), (.02, .02), (.13, .5), (.13, .6)], gold(), 24), lathe([(.14, .5), (.17, .62), (.2, 1.0), (.2, 1.1), (0, 1.1)], black()), torus(.2, .03, G, z=1.1), lathe([(0, 1.1), (.215, 1.1), (.225, 1.8), (.2, 2.5), (.15, 2.75), (0, 2.78)], G), torus(.222, .025, black(), z=1.75), tube([(.23, 0, 2.55), (.3, 0, 2.5), (.29, 0, 1.95)], .035, gold(), smooth=True), ball(.05, gold(), .29, 0, 1.93, seg=16)]
    group(P, ry=52, rz=-28, x=-1.15, y=.0, z=.12)
    def f(b):
        N = 40; A = []
        for i in range(N + 1): t = i / N; A.append([b.verts.new((-1.25 + 2.3 * t, y, .02 + (.0 if t < .85 else (t - .85) ** 1.5 * 5))) for y in (-1.0, .75)])
        for a, c in zip(A, A[1:]): b.faces.new((a[0], c[0], c[1], a[1]))
    solid(shape(f, paper(), auto=80), .02); random.seed(5); I = mat('ink', '#14234a', .3)
    for j in range(3): tube(curve([(-1.0 + i * .13, -.35 - j * .2 + random.uniform(-.045, .045), .045) for i in range(5 + 4 * (j < 2))], 5), .012, I)
    lathe([(0, 0), (.3, 0), (.34, .1), (.32, .32), (.16, .4), (.16, .48), (.2, .5), (.2, .54), (0, .54)], mat('inkpot', '#16305c', .08, coat=1, trans=.3)).location = (.72, .55, .03)

def throne():
    G, V = gold(), velvet(); P = [box(1.5, 1.2, .18, darkmarble(), .04), box(1.1, .9, .5, G, .05, z=.18), box(1.0, .85, .18, V, .08, y=-.04, z=.64)]
    P += [extrude([[(-.55, 0), (.55, 0), (.6, 1.3), (.36, 1.62), (0, 1.8), (-.36, 1.62), (-.6, 1.3)]], .16, G, .05, y=.4, z=.6, rx=90), extrude([[(-.4, .1), (.4, .1), (.44, 1.2), (.26, 1.42), (0, 1.52), (-.26, 1.42), (-.44, 1.2)]], .12, V, .05, y=.32, z=.6, rx=90)]
    for sx in (-1, 1): P += [box(.16, .8, .12, G, .04, x=sx * .58, y=-.02, z=1.02), box(.12, .12, .4, G, .03, x=sx * .58, y=-.34, z=.66), ball(.1, G, sx * .58, -.42, 1.1), ball(.1, G, sx * .56, .4, 2.02)]
    P += [piece('k', y=-.08, z=.82, s=.52), glyph('k', .34, .06, G, .01, y=.38, z=2.52, rx=90)]; group(P)
    for k, sd, x, y in (('n', 'w', -1.05, -.55), ('r', 'b', 1.05, -.55), ('p', 'w', -.55, -1.05), ('p', 'b', .55, -1.05), ('p', 'w', 0, -1.2)): piece(k, sd, x, y, s=.4)

ART = {f'items/gear-s1-{k}': (kd, f) for k, kd, f in (('victorian-top-hat', 'gear', tophat), ('vintage-glasses', 'gear', pincenez), ('golden-pawn', 'gear', goldenpawn), ('hypermodern-book', 'gear', theorybook), ('cold-war-clock', 'gear', clock), ('cafe-chair', 'pet', chair), ('castle-tower', 'pet', tower))}
ART.update({f'rewards/s1-{k}': (kd, f) for k, kd, f in (('cafe-board', 'board', tableboard), ('story-opponent', 'emote', opponent), ('romantic-bust', 'gear', bust), ('chess-clock-necklace', 'gear', necklace), ('grandmaster-robe', 'skin', robe), ('theater-mask', 'gear', masks), ('velvet-rope', 'emote', rope), ('historian-pen', 'gear', pen), ('royal-chess-set', 'intro', throne))})
