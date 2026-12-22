"""The avatar gear sold in the Shop and given in the Battle Pass (site/avatars.js GEAR), as item pictures."""
from kit import *

def crown():
    G = gold(); n = 5; P = []
    prof = []                                       # a band whose top edge rises into five points
    def f(b):
        N = 240; rows = []
        for r, zf in ((.95, 0), (.98, .1), (.97, .3), (1.0, 1)):
            rows.append([b.verts.new((r * math.cos(TAU * i / N), r * math.sin(TAU * i / N), .2 + (zf * .5 if zf < 1 else .52 + .72 * abs(2 * ((i / N * n) % 1) - 1) ** 1.35))) for i in range(N)])
        for A, B in zip(rows, rows[1:]):
            for i in range(N): b.faces.new((A[i], A[(i + 1) % N], B[(i + 1) % N], B[i]))
    P.append(solid(shape(f, G), .07)); bevel(P[-1], .015)
    P += [torus(.985, .055, G, z=.24), torus(.985, .04, G, z=.56), lathe([(.9, .22), (.88, .6), (.6, 1.02), (.2, 1.16), (0, 1.17)], velvet())]
    for i in range(n):
        a = TAU * i / n; P.append(ball(.1, G, 1.0 * math.cos(a), 1.0 * math.sin(a), 1.5))
        for j, m in ((0, mat('ruby', '#c0142c', .05, coat=1, sub=.1)), (.5, mat('emerald', '#0e9a5e', .05, coat=1, sub=.1))):
            b_ = TAU * (i + j) / n; P.append(ball(.095, m, 1.0 * math.cos(b_), 1.0 * math.sin(b_), .4, sx=.5, rz=math.degrees(b_)))
    group(P, rz=54, z=-.08, s=1.08)

def monocle():
    B = brass(); P = [torus(.72, .075, B), torus(.72, .03, B, z=.07), lathe([(0, .05), (.4, .035), (.68, -.01), (.68, -.04), (.4, -.02), (0, -.01)], mat('lens', '#dff6ef', .02, trans=1, ior=1.45), 96)]
    P += [ball(.08, B, .8, 0, 0), torus(.09, .025, B, x=.93, rx=90)]
    group(P, x=-.25, z=1.15, rx=78, rz=-14, ry=0)
    pts = curve([(.62, -.2, 1.1), (.95, -.25, .7), (.85, -.3, .2), (.3, -.55, .06), (-.5, -.7, .06), (-1.0, -.35, .06), (-1.15, .1, .06)], 14)
    for i, p in enumerate(pts): torus(.05, .015, B, *p, rx=90 if i % 2 else 0, rz=35 * i)
    ball(.09, B, *pts[-1])

def explorer():
    F = mat('hatfelt', '#b89a63', .9, sheen=.4, bump=.25, scale=60); L = leather()
    pts = [(0, 1.02), (.3, 1.0), (.5, 1.1), (.62, 1.02), (.68, .7), (.74, .3), (.8, .2), (1.25, .1), (1.5, .16), (1.52, .13), (1.25, .06), (.8, .14), (.7, .16), (0, .16)]
    o = lathe(curve([(a, b, 0) for a, b in pts], 5), F); mod(o, 'SIMPLE_DEFORM', deform_method='BEND', angle=math.radians(24), deform_axis='Y')
    hat = [o, lathe([(.735, .24), (.75, .26), (.72, .46), (.70, .46)], L)]
    hat += [box(.2, .05, .2, brass(), .02, x=.05, y=-.76, z=.25), tube([(.5, -.56, .35), (.7, -.62, .8), (.62, -.5, 1.35)], .05, red(), smooth=True, taper=lambda t: 1 - t * .8)]
    group(hat, rx=-6, rz=12, z=.1)

def headphones():
    T = teal(); P = [torus(1.0, .1, T, rx=90, arc=180, z=.95), torus(1.0, .16, matte(), rx=90, arc=110, z=.92)]; P[1].rotation_euler = (math.radians(90), math.radians(-35), 0)
    for sx in (-1, 1):
        P += [cyl(.09, .32, gun(), x=sx * 1.0, z=.66), lathe([(0, 0), (.4, 0), (.46, .06), (.46, .2), (.4, .28), (0, .28)], T, bev=.03), torus(.36, .13, matte()), cyl(.26, .03, brass(), bev=.01)]
        at(P[-3], sx * 1.0, 0, .55, ry=sx * 90); at(P[-2], sx * .96, 0, .55, ry=90); at(P[-1], sx * 1.27, 0, .55, ry=sx * 90)
        g = glyph('n', .34, .03, brass(), x=sx * 1.31, z=.55, rx=90, rz=sx * 90); P.append(g)
    group(P, rz=34, z=.1)

def shades():
    B = black(); L = mat('darklens', '#0b1a20', .04, coat=1, metal=.6); P = []
    lens = [(-.56, .3), (-.2, .36), (.3, .34), (.56, .24), (.52, -.1), (.32, -.36), (-.1, -.42), (-.42, -.3), (-.56, -.02)]
    c = [p[:2] for p in curve([(*p, 0) for p in lens + lens[:1]], 6)][:-1]
    for sx in (-1, 1):
        R = [(sx * -a, b) for a, b in c]; I = [(a * .84, b * .82) for a, b in R]
        P += [extrude([R, I], .14, B, .035, x=sx * .68, rx=90), extrude([I], .05, L, .012, x=sx * .68, rx=90)]
        P.append(tube([(sx * 1.2, 0, .2), (sx * 1.32, .1, .2), (sx * 1.34, 1.5, .16), (sx * 1.3, 1.95, -.16)], .055, B, smooth=True)); P.append(ball(.045, brass(), sx * 1.17, -.1, .22, seg=20))
    P.append(tube([(-.2, 0, .14), (0, -.02, .22), (.2, 0, .14)], .06, B, smooth=True)); group(P, z=.5, rz=-24, rx=4)

def straps(P, L, y=-.52, x=.45, top=1.5):
    for sx in (-1, 1): P += [box(.14, .05, top, L, .015, x=sx * x, y=y, z=.12), box(.22, .08, .2, brass(), .03, x=sx * x, y=y - .03, z=.42)]

def backpack():
    C, L = canvas(), leather(); P = [box(1.5, .8, 1.65, C, .24, y=0), box(1.56, .92, .42, C, .18, y=-.02, z=1.36), box(1.0, .3, .72, C, .12, y=-.5, z=.14), box(1.04, .34, .24, L, .08, y=-.5, z=.72)]
    straps(P, L, -.52, .55, 1.45); P += [box(.2, .1, .16, brass(), .03, y=-.7, z=.66)]
    roll = cyl(.3, 1.9, mat('bedroll', '#5f7a4c', .95, sheen=.4, bump=.4, scale=30), x=-.95, z=2.05, ry=90, bev=.08); P += [roll] + [torus(.31, .04, L, x=sx * .55, z=2.05, ry=90) for sx in (-1, 1)]
    P += [torus(.24, .035, L, z=1.8, rx=90), piece('p', x=1.15, y=-.35, s=.5)]; group(P, rz=22)

def cape():
    V = velvet(); H = 2.3
    def f(b):
        N, M = 140, 30; g = []
        for j in range(M + 1):
            t = j / M; r = .42 + .75 * t ** .8; row = []
            for i in range(N + 1):
                u = i / N; a = math.radians(-215 + 250 * u); w = 1 + .085 * t * math.sin(u * 34) + .04 * t * math.sin(u * 13 + 2)
                row.append(b.verts.new((r * w * math.cos(a), r * w * .72 * math.sin(a) * -1, H * (1 - t) + .05 * math.sin(u * 20) * t)))
            g.append(row)
        for A, B in zip(g, g[1:]):
            for i in range(N): b.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    o = solid(shape(f, V, auto=70), .05); fur = mat('fur', '#f3efe6', 1, sheen=1, bump=1, scale=26)
    P = [o]; ring = [(.5 * math.cos(math.radians(a)), .4 * math.sin(math.radians(a)) * -1, H + .02 - .1 * math.sin(math.radians(a))) for a in range(-215, 36, 10)]
    P.append(tube(ring, .15, fur, smooth=True)); random.seed(2)
    for i in range(3, len(ring) - 1, 4): P.append(ball(.035, black(), ring[i][0], ring[i][1] - .14, ring[i][2] + .02, sz=1.7, seg=14))
    P += [glyph('k', .82, .05, gold(), .014, y=.8, z=1.05, rx=77, rz=180)]; group(P, rz=196)

def jetpack():
    S, D = silver(), gun(); P = []
    for sx in (-1, 1):
        x = sx * .48; P += [lathe([(0, .5), (.34, .5), (.38, .56), (.38, 1.55)] + [(.38 * math.cos(a), 1.55 + .42 * math.sin(a)) for a in [i * math.pi / 2 / 12 for i in range(1, 13)]], S), lathe([(.2, .5), (.24, .42), (.36, .12), (.33, .12), (.2, .4)], D)]
        at(P[-2], x); at(P[-1], x); P += [torus(.385, .03, brass(), x=x, z=1.52), torus(.385, .03, brass(), x=x, z=.7), box(.1, .05, .5, red(), .02, x=x, y=-.38, z=.86)]
        P += [lathe([(0, -.75), (.1, -.5), (.2, -.1), (.21, .16), (0, .2)], glow('#ff6a10', 2.6)), lathe([(0, -.42), (.06, -.25), (.12, .05), (0, .18)], glow('#ffd060', 5))]; at(P[-2], x); at(P[-1], x)
        P.append(extrude([[(0, 0), (.42, -.18), (.42, -.42), (0, -.5)]], .06, red(), .015, x=x + sx * .36, z=1.0, rx=90, ry=0 if sx > 0 else 0, s=(sx, 1, 1)))
    P += [box(.4, .3, .8, D, .06, z=.76), glyph('n', .42, .06, brass(), y=-.18, z=1.18, rx=90)]; group(P, rz=20, z=.8)

def hammer():
    P = [tube([(0, 0, 0), (.02, 0, .8), (0, 0, 1.9)], .1, oak(), smooth=True, taper=lambda t: 1.15 - .35 * t), cyl(.125, .7, leather(), z=-.02, bev=.03), box(.36, .34, .34, steel(), .05, z=1.72)]
    P += [box(.42, .4, .4, steel(), .06, x=-.42, z=1.69), shape(lambda b: _pick(b), steel(), auto=25)]; group(P, ry=38, rz=-18, x=-.6, z=.1)
    B = mat('bone', '#e8dcc0', .6, bump=.2, scale=12, sub=.1); random.seed(4)
    fo = [cyl(.5, .16, mat('rock', '#8d7a5e', .9, bump=.8, scale=9, color2='#6d5d47'), bev=.05)] + [torus(.06 + .045 * i, .035, B, x=(.0), y=0, z=.17) for i in (0, 3, 6)]
    group(fo, x=.75, y=-.6, z=.02, rx=24, rz=10)

def _pick(b):
    a = [b.verts.new((.18, y, z)) for y, z in ((-.13, 1.75), (.13, 1.75), (.13, 2.02), (-.13, 2.02))]; c = [b.verts.new((.62, y, z)) for y, z in ((-.09, 1.8), (.09, 1.8), (.09, 1.98), (-.09, 1.98))]; t = b.verts.new((1.1, 0, 1.72))
    b.faces.new(a)
    for i in range(4): b.faces.new((a[i], a[(i + 1) % 4], c[(i + 1) % 4], c[i])); b.faces.new((c[i], c[(i + 1) % 4], t))

def trophy():
    G = gold(); P = [box(.9, .9, .34, darkmarble(), .04), box(.5, .02, .16, brass(), .01, y=-.46, z=.09)]
    P.append(lathe([(0, .34), (.36, .34), (.38, .42), (.2, .5), (.1, .62), (.13, .74), (.1, .84), (.2, .94)] + curve([(.42, 1.08), (.62, 1.4), (.68, 1.9)], 8) + [(.72, 1.93), (.7, 1.96), (.64, 1.93)] + curve([(.58, 1.4), (.3, 1.1), (0, 1.02)], 8), G))
    for sx in (-1, 1): P.append(tube([(sx * .64, 0, 1.78), (sx * .95, 0, 1.86), (sx * 1.04, 0, 1.6), (sx * .84, 0, 1.3), (sx * .5, 0, 1.2)], .055, G, smooth=True))
    P += [glyph('k', .62, .06, G, .012, y=-.66, z=1.55, rx=84)]; group(P, rz=14)

def _legs(P, m, xs, y, z, r, h):
    for x in xs:
        for sy in (-1, 1): P += [tube([(x, sy * y, z), (x + .04, sy * (y + .04), z * .5), (x, sy * (y + .04), .06)], r, m, smooth=True, taper=lambda t: 1.25 - .45 * t), ball(r * 1.1, m, x - .07, sy * (y + .04), .06, sx=1.5, sz=.6, seg=24)]

def eye(x, y, z, r=.09): return [ball(r, white(), x, y, z, seg=24), ball(r * .62, black(), x - r * .5, y * 1.12, z + .01, seg=20), ball(r * .2, glow('#ffffff', 2), x - r * .95, y * 1.2, z + r * .35, seg=10)]

def raptor():
    S = mat('raptorskin', '#5fae58', .55, bump=.25, scale=30, color2='#4a9150', coat=.15); Y = mat('belly', '#e9dfa8', .6); D = mat('stripe', '#2f6a3c', .55)
    P = [tube([(1.75, 0, 1.15), (1.2, 0, .95), (.6, 0, .92), (0, 0, .98), (-.32, 0, 1.25), (-.45, 0, 1.6)], .34, S, smooth=True, taper=lambda t: .12 + .98 * math.sin(min(1, t * 1.25) * math.pi / 2) ** 1.4 - .42 * max(0, t - .62) / .38)]
    P += [ball(.36, S, -.62, 0, 1.78, sx=1.15, sy=.86, sz=.84), ball(.24, S, -.98, 0, 1.68, sx=1.35, sy=.86, sz=.66), ball(.3, Y, -.12, 0, .86, sx=1.2, sy=.85, sz=.95)]
    for sy in (-1, 1):
        P += eye(-.72, sy * .27, 1.93, .12); P += [ball(.025, black(), -1.24, sy * .08, 1.76, seg=10), tube([(-.15, sy * .26, 1.12), (-.42, sy * .36, 1.0), (-.52, sy * .32, 1.14)], .055, S, smooth=True)]
        P += [tube([(.28, sy * .24, .92), (.12, sy * .32, .55), (.36, sy * .32, .32), (.24, sy * .32, .07)], .13, S, smooth=True, taper=lambda t: 1.3 - .75 * t), ball(.13, S, .12, sy * .32, .06, sx=1.6, sz=.5, seg=24)]
        P += [lathe([(0, .13), (.035, 0), (0, 0)], ivory(), 12) for _ in range(1)]; at(P[-1], -.09, sy * .32, .06, ry=-80)
    P.append(tube([(-.72, -.2, 1.55), (-1.0, -.22, 1.56), (-1.26, -.06, 1.6)], .016, D, smooth=True))
    for i in range(5): P.append(ball(.13 - i * .012, D, .15 + i * .27, 0, 1.3 - i * .035, sx=.35, sy=1.4, sz=.5, seg=20))
    group(P, rz=28, x=-.2)

def ankylo():
    S = mat('anky', '#a08a5c', .7, bump=.3, scale=24, color2='#86734a'); A = mat('plate', '#6e5b3a', .55, bump=.4, scale=20, coat=.15); H = ivory()
    P = [ball(.8, S, 0, 0, .72, sx=1.15, sy=.92, sz=.62), ball(.82, A, .02, 0, .82, sx=1.14, sy=.95, sz=.6)]
    for i in range(6):
        for j in range(-2, 3):
            a = -.75 + i * .3; y = j * .3; z2 = 1 - (a / .95) ** 2 - (y / .8) ** 2
            if z2 > .06: P.append(at(lathe([(0, .16), (.05, .1), (.1, 0), (0, 0)], H, 20), a, y, .8 + .49 * math.sqrt(z2), rx=-y * 55, ry=a * 38))
    for i in range(5):
        for sy in (-1, 1): P.append(at(lathe([(0, .3), (.06, .12), (.1, 0), (0, 0)], H, 20), -.62 + i * .32, sy * .68, .72, rx=-sy * 95))
    P += [ball(.36, S, -1.02, 0, .8, sx=1.1, sy=.95, sz=.8), ball(.22, S, -1.3, 0, .7, sx=1.1, sy=1.05, sz=.75)]
    for sy in (-1, 1): P += eye(-1.16, sy * .27, .95, .1); P += [ball(.022, black(), -1.52, sy * .08, .76, seg=10), at(lathe([(0, .24), (.09, 0), (0, 0)], H, 20), -.86, sy * .26, 1.0, rx=-sy * 45, ry=30)]
    P += [tube([(.75, 0, .75), (1.3, 0, .6), (1.75, 0, .78)], .16, S, smooth=True, taper=lambda t: 1.4 - .8 * t), ball(.26, A, 1.86, 0, .84, sx=1.0, sy=1.35, sz=.8)]
    _legs(P, S, (-.55, .5), .5, .5, .15, .5); group(P, rz=24)

ART = {
    'items/gear-crown': ('gear', crown),
    'items/gear-monocle': ('gear', monocle),
    'items/gear-explorer': ('gear', explorer),
    'items/gear-headphones': ('gear', headphones),
    'items/gear-shades': ('gear', shades),
    'items/gear-backpack': ('gear', backpack),
    'items/gear-cape': ('gear', cape),
    'items/gear-jetpack': ('gear', jetpack),
    'items/gear-hammer': ('gear', hammer),
    'items/gear-trophy': ('gear', trophy),
    'items/gear-raptor': ('pet', raptor),
    'items/gear-ankylo': ('pet', ankylo),
}
