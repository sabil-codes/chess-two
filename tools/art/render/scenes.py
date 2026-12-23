"""Full scenes: story chapter banners, page backdrops, the link-share picture, the 404 picture and the logo."""
from kit import *
import gear, season1
from season1 import book, dial

WOODS = lambda: random.choice((walnut(), walnut(), oak()))
COVERS = ['#7a2a24', '#24513f', '#2a3c66', '#6a4a1e', '#4a2550', '#8a6a34', '#1f3a3c', '#5c2030']

def cover(i): c = COVERS[i % len(COVERS)]; return mat('cov' + c, c, .5, coat=.15, bump=.2, scale=40)
def wall(m, w=30, h=12, y=5, z=0): return plane(w, m, y=y, z=z + h / 2, rx=90, sy=h)
def floor(m, y=0): return plane(40, m, y=y)
def planks(m, m2, n=26, w=.8, y0=-8, y1=5.2):
    for i in range(n): box(w - .02, y1 - y0, .08, m if i % 3 else m2, .008, x=(i - n / 2) * w, y=(y0 + y1) / 2, z=-.08)

def shelf(x, y, w=4, h=7, rows=4, fill=.93, rz=0):
    W = walnut(); P = [box(w, .1, h, W, .01, y=.55), box(.14, 1.1, h, W, .03, x=-w / 2), box(.14, 1.1, h, W, .03, x=w / 2), box(w + .4, 1.3, .22, W, .05, z=h)]
    for r in range(rows + 1): P.append(box(w, 1.08, .1, W, .02, z=.2 + r * (h - .3) / rows))
    for r in range(rows):
        z = .3 + r * (h - .3) / rows; hh = (h - .3) / rows - .2; cx = -w / 2 + .12
        while cx < w / 2 - .22:
            t = random.uniform(.12, .27); H = hh * random.uniform(.66, .93)
            if random.random() > fill:
                k = random.choice('pnbrqk'); s = hh * .34; P.append(piece(k, random.choice('wb'), cx + .32, -.1, z, s=s)); cx += .7; continue
            c = cover(random.randrange(8)); P.append(box(t, .75, H, c, .025, x=cx + t / 2, y=-.05, z=z))
            if random.random() < .6: P += [box(t + .012, .02, .03, brass(), .003, x=cx + t / 2, y=-.42, z=z + H * q) for q in (.16, .8)]
            cx += t + .012
    return group(P, x, y, 0, rz=rz)

def pucks(lst, z=0, r=.42):
    for k, sd, x, y in lst: man(k, sd, x, y, z, r, rz=random.uniform(-12, 12))

def table(x, y, r=1.5, z=1.6, top=None): return group([cyl(r, .12, top or oak(), z=z, bev=.05), torus(r, .035, brass(), z=z + .06), cyl(.11, z, gun()), lathe([(0, 0), (.7, 0), (.62, .08), (.14, .2), (0, .2)], gun())], x, y)
def lampbulb(x, y, z, c='#ffcf87', p=120, r=.16): ball(r, glow(c, 7), x, y, z, seg=24); point((x, y - .3, z - .1), p, c, .25)
def framed(x, z, k, w=1.1, h=1.4, y=4.9): return [box(w, .1, h, brass(), .04, x=x, y=y, z=z), box(w - .2, .1, h - .2, cover(ord(k)), .01, x=x, y=y - .03, z=z + .1), glyph(k, h * .55, .04, ivory(), .01, x=x, y=y - .1, z=z + h / 2, rx=90)]

def rivals():
    world('#31506a', '#05080c', .25); board(14, bluefelt(), th=.4, rim=walnut()); random.seed(2)
    A = puck('k', 'w', -2.1, -.3, 1.02, 1.25, rx=72, ry=0, rz=26); B = puck('k', 'b', 2.1, -.3, 1.02, 1.25, rx=72, rz=-26)
    G = place(gear.crown, -2.35, -.1, 2.15, 10, .42); at(G, -2.45, .05, 2.2, ry=-10, rz=10, s=.42); H = place(gear.headphones, 0, 0, 0, 0, 1); at(H, 2.2, .1, 1.35, rz=-60, s=.95)
    for i, (k, x, y) in enumerate((('n', -4.2, .8), ('p', -3.7, -1.3), ('r', -5.6, .2), ('p', -5.0, -1.6), ('b', -4.9, 2.4))): man(k, 'w', x, y, 0, .55); man(k, 'b', -x, y, 0, .55)
    extrude([[(-.12, .85), (.34, .85), (.1, .2), (.42, .2), (-.3, -.95), (-.04, -.16), (-.42, -.16)]], .16, glow('#ffc23a', 1.0), .03, x=0, y=-.1, z=1.45, rx=90, s=1.15)
    for sx, c in ((-1, '#5ab4ff'), (1, '#ff7a3c')): spot((sx * 7, -5, 7), (sx * 1.8, 0, .8), 2600, c, 42); spot((sx * 5, 6, 6), (sx * 2, 0, 1), 2200, c, 50)
    area((0, -7, 5), (0, 0, 1), 4, 160, '#fff0d8'); camera((0, -11.5, 3.6), (0, 0, 1.3), 41, 2.8, (0, -.6, 1.2)); wall(mat('back', '#0b1420', 1), y=9)

def cafe():
    world('#7a5a3a', '#120a06', .3); random.seed(4); planks(walnut(), oak()); wall(mat('wallp', '#6b3a2a', .9, bump=.15, scale=5, color2='#7a4634'), y=5); box(30, .16, 1.7, walnut(), .03, y=4.9); box(30, .3, .14, oak(), .04, y=4.85, z=1.7)
    for x in (-5.6, 0, 5.6):
        box(2.7, .12, 3.7, oak(), .06, x=x, y=4.92, z=2.15); plane(2.35, glow('#ffb46a', 1.0), x=x, y=4.84, z=4.0, rx=90, sy=3.35); box(.09, .1, 3.4, oak(), .02, x=x, y=4.8, z=2.3)
        for zz in (3.3, 4.5): box(2.4, .1, .08, oak(), .02, x=x, y=4.8, z=zz)
        for sx in (-1, 1): solid(shape(lambda b, x=x, sx=sx: _drape(b, x + sx * 1.55, 4.7), velvet(), auto=80), .04)
    for x in (-2.8, 2.8): cyl(.05, .5, brass(), x=x, y=4.7, z=3.7); lampbulb(x, 4.55, 4.3, '#ffc070', 70, .2)
    table(0, 0, 1.75, 1.4); P = place(lambda: season1.chair(False), -3.0, .3, 0, 60, 1.25); place(lambda: season1.chair(False), 3.0, .4, 0, -20, 1.25)
    pucks([('k', 'w', -.75, -.3), ('q', 'b', .3, .35), ('n', 'w', -.2, -.95), ('p', 'b', .9, -.5), ('p', 'w', -1.15, .4), ('b', 'b', .15, -.25)], 1.52, .24)
    C = white(); group([lathe([(0, 0), (.16, 0), (.3, .12), (.33, .3), (.3, .3), (.27, .14), (0, .06)], C), cyl(.27, .01, mat('brew', '#2a1408', .1, coat=1), z=.22, bev=0), torus(.11, .03, C, x=.38, z=.17, rx=90), lathe([(0, 0), (.3, 0), (.48, .06), (.47, .08), (.3, .03), (0, .03)], C)], 1.15, .45, 1.52, s=.85)
    cyl(.09, .5, ivory(), x=-.55, y=.85, z=1.52); cyl(.2, .05, brass(), x=-.55, y=.85, z=1.52); at(lathe([(0, .26), (.035, .1), (.045, .04), (0, 0)], glow('#ffb545', 9), 20), -.55, .85, 2.03); point((-.55, .7, 2.3), 45, '#ffb060', .05)
    for x, y in ((-6.6, 2.2), (6.6, 2.0)): table(x, y, 1.3, 1.4); place(lambda: season1.chair(False), x * .82, y + .4, 0, 30 if x < 0 else -60, 1.15); cyl(.07, .4, ivory(), x=x, y=y, z=1.52); lampbulb(x, y, 2.0, '#ffb060', 30, .05)
    area((-5, -6, 6), (0, 0, 1.5), 3, 420, '#ffd9a8'); area((5, -4, 5), (0, 0, 1.5), 3, 120, '#9fc4ff'); camera((0, -11.2, 3.5), (0, 1.2, 2.05), 35, 2.4, (0, -.3, 1.6))

def _drape(b, cx, y):
    N, M = 40, 12; g = [[b.verts.new((cx + (.42 + .12 * abs(v / M - .55)) * (2 * u / N - 1), y + .07 * math.sin(u * .95), 6.2 - 4.6 * v / M)) for u in range(N + 1)] for v in range(M + 1)]
    for A, B in zip(g, g[1:]):
        for i in range(N): b.faces.new((A[i], A[i + 1], B[i + 1], B[i]))

def salon(wide=False):
    world('#3a5a52', '#070b0a', .25); random.seed(6); planks(walnut(), walnut())
    for i, x in enumerate((-8.4, -4.2, 0, 4.2, 8.4)): shelf(x, 4.2, 4.0, 6.6, 4)
    G = greenleather(); W = walnut()
    box(5.2, 2.3, .16, W, .05, z=1.42); box(4.7, 1.8, .03, G, .01, z=1.57); 
    for sx in (-1, 1): box(1.2, 2.0, 1.42, W, .05, x=sx * 1.9)
    for sx in (-1, 1): [box(.8, .05, .32, W, .03, x=sx * 1.9, y=-1.02, z=.2 + .4 * k) for k in range(3)]; [ball(.05, brass(), sx * 1.9, -1.08, .36 + .4 * k, seg=14) for k in range(3)]
    cyl(.32, .06, brass(), x=1.75, y=.3, z=1.59); tube([(1.75, .3, 1.6), (1.75, .3, 2.45)], .04, brass()); o = shape(lambda b: _shade(b), mat('lampg', '#0f7a4c', .1, coat=1, emit=.35), auto=60); at(solid(o, .03), 1.75, .22, 2.45); point((1.75, .1, 2.42), 90, '#ffe0a0', .12)
    for i in range(4): box(1.15 - .09 * i, .8, .17, cover(i + 2), .03, x=-1.75, y=.25, z=1.59 + .175 * i, rz=[8, -6, 12, -3][i])
    piece('n', 'w', -1.75, .25, 2.3, rz=170, s=.62); place(season1.pincenez, -.45, -.55, 1.6, 10, .3)
    pucks([('k', 'b', -.2, .35), ('q', 'w', .45, .1), ('b', 'w', .1, -.45), ('p', 'b', .95, -.5), ('n', 'b', -.75, -.1)], 1.6, .25)
    for sx in (-1, 1):
        A = leather(); group([box(1.7, 1.6, .55, A, .16, z=.35), box(1.7, .42, 1.9, A, .18, y=.7, z=.5), box(.36, 1.6, 1.0, A, .15, x=-.85, z=.35), box(.36, 1.6, 1.0, A, .15, x=.85, z=.35)] + [ball(.035, brass(), -.5 + .5 * i, .47, 1.3 + .45 * j, seg=10) for i in range(3) for j in range(2)], sx * 5.2, .9, 0, rz=-sx * 38)
    lampbulb(-6.6, 2.4, 3.6, '#ffcf87', 110, .22); lampbulb(6.6, 2.4, 3.6, '#ffcf87', 110, .22); [cyl(.05, 3.5, brass(), x=x, y=2.4) for x in (-6.6, 6.6)]
    area((-5, -7, 6.5), (0, 0, 1.6), 3, 480, '#ffe2b8'); area((5, -5, 5), (0, 0, 1.6), 3, 110, '#8fe0c8'); camera((0, -11, 3.6), (0, 1, 2.1), 35, 2.4, (0, -.2, 1.8))

def _shade(b):
    N, M = 30, 10; g = [[b.verts.new((-.62 + 1.24 * u / N, .3 * math.cos(math.pi * v / M), .26 * math.sin(math.pi * v / M))) for u in range(N + 1)] for v in range(M + 1)]
    for A, B in zip(g, g[1:]):
        for i in range(N): b.faces.new((A[i], A[i + 1], B[i + 1], B[i]))

def coldwar():
    world('#3a4a5c', '#04060a', .22); random.seed(3); floor(mat('stage', '#1b2027', .25, coat=.4)); wall(mat('conc', '#3b434c', .9, bump=.4, scale=3, color2='#2d343c'), y=6)
    for i in range(-8, 9): box(.05, .06, 12, matte(), .01, x=i * 1.9, y=5.98)
    cyl(2.5, .3, gun(), y=5.6, z=3.9, rx=90, bev=.08); dial(2.15, 0, 5.2, 3.9, 305, 352)
    for sx, c in ((-1, '#b8262a'), (1, '#24488c')):
        B = mat('ban' + c, c, .8, sheen=.3, bump=.1, scale=40)
        for k in (4.4, 7.2): box(1.5, .06, 4.6, B, .01, x=sx * k, y=5.7, z=1.9); glyph('k' if sx < 0 else 'n', 1.1, .05, ivory(), .01, x=sx * k, y=5.62, z=4.6, rx=90); box(1.7, .1, .1, brass(), .02, x=sx * k, y=5.68, z=6.5)
    W = walnut(); box(3.4, 1.9, .14, W, .04, z=1.42); [box(.14, .14, 1.42, W, .03, x=x, y=y) for x in (-1.5, 1.5) for y in (-.75, .75)]; box(1.9, 1.6, .03, bluefelt(), .01, z=1.56)
    pucks([('k', 'w', -.55, -.3), ('r', 'b', .45, .35), ('p', 'w', -.1, .35), ('p', 'b', .6, -.35), ('n', 'b', .05, -.45), ('p', 'w', -.7, .4)], 1.59, .22); place(season1.clock, 1.32, .1, 1.56, 0, .34); 
    for sx in (-1, 1): group([box(1.1, 1.05, .16, black(), .06, z=1.0), box(1.1, .14, 1.3, black(), .06, y=.52, z=1.1)] + [tube([(x, y, 1.0), (x * 1.15, y * 1.15, 0)], .04, steel()) for x in (-.45, .45) for y in (-.42, .42)], sx * 2.7, .15, 0, rz=-sx * 82)
    for sx in (-1, 1):
        group([box(.85, 1.2, .62, gun(), .06, z=2.6), cyl(.26, .5, black(), y=-.58, z=2.92, rx=90), torus(.26, .03, brass(), y=-1.06, z=2.92, rx=90), cyl(.21, .02, mat('lensb', '#1a3a5c', .03, coat=1, metal=.5), y=-1.05, z=2.92, rx=90, bev=0), cyl(.34, .12, gun(), x=-.43, y=.2, z=3.4, ry=90), cyl(.34, .12, gun(), x=-.43, y=-.42, z=3.36, ry=90), ball(.05, glow('#ff2a20', 6), .3, -.62, 3.12, seg=12)] + [tube([(0, 0, 2.6), (.9 * math.cos(a), .9 * math.sin(a), 0)], .045, steel()) for a in (.5, 2.6, 4.7)], sx * 5.9, -.6, 0, rz=sx * 62, s=1.05)
    spot((0, -1, 9), (0, 0, 1.4), 5200, '#eaf2ff', 40, .4); spot((-7, 1, 8), (-2, 5.9, 4), 5200, '#ff5a50', 55); spot((7, 1, 8), (2, 5.9, 4), 6000, '#5a8cff', 55); area((0, -8, 5), (0, 0, 1.5), 4, 900, '#dfe8ff'); camera((0, -12, 3.6), (0, 1.5, 2.55), 35, 2.6, (0, 0, 1.6))

def swindlers():
    world('#5a3458', '#0a050a', .25); random.seed(7); planks(walnut(), oak()); 
    for i in range(9): solid(shape(lambda b, i=i: _drape(b, 0, 5), purple() if i % 2 else velvet(), auto=80), .04); o = bpy.context.collection.objects[-1]; at(o, (i - 4) * 1.75, 0, -1.2, s=(1.95, 1, 1.35))
    box(5.6, 2.4, .16, walnut(), .06, z=1.4); box(5.2, 2.05, .04, felt(), .01, z=1.55); [torus(.05, .012, brass(), x=0, y=0, z=0)]
    cyl(.6, 1.4, walnut()); cyl(1.1, .12, walnut())
    cup = lambda x, y, z, ry=0, rz=0: at(lathe([(.42, 0), (.45, .02), (.45, .07), (.42, .1), (.31, .86), (.29, .92), (0, .92), (0, .88), (.27, .88), (.38, 0)], gold(), bev=.008), x, y, z, ry=ry, rz=rz)
    cup(-1.35, .1, 1.59); cup(1.35, .1, 1.59); cup(.3, .12, 2.05, 38); piece('p', 'w', -.2, 0, 1.59, s=.52); point((-.05, -.3, 2.3), 14, '#ffe6a8', .1)
    for x, y, a in ((-2.2, -.5, 20), (2.1, -.6, -15)): [man(None, 'b' if q % 2 else 'w', x, y, 1.59 + q * .1, .24) for q in range(4 if x < 0 else 6)]
    for x, y, rz in ((-.95, -.72, 14), (-.68, -.74, 48)): D = box(.24, .24, .24, ivory(), .045, x=x, y=y, z=1.59, rz=rz); [ball(.028, ebony(), x + dx, y + dy, 1.83, seg=10, sz=.4) for dx, dy in ((-.05, -.05), (.05, .05), (0, 0))]
    place(season1.masks, 4.7, .9, .9, -14, .95); place(season1.tophat, -4.9, .7, 1.05, 12, .95); [cyl(.95, 1.1 if x < 0 else .9, walnut(), x=x, y=.8) for x in (-4.9, 4.75)]
    for i in range(13): lampbulb((i - 6) * 1.25, 3.7, 4.75 - .55 * abs(math.sin((i - 6) * .52)), '#ffd27a', 9, .1)
    spot((0, -4, 8.5), (0, 0, 1.6), 2400, '#fff0d0', 44, .5); area((-6, -6, 5), (0, 0, 1.6), 3, 260, '#ffb0c0'); area((6, -4, 5), (0, 0, 1.6), 3, 200, '#a08cff'); camera((0, -11.4, 3.7), (0, .8, 2.15), 35, 2.4, (0, -.2, 1.9))

def tour():
    world('#6a7f8c', '#120d08', .35); random.seed(5); planks(oak(), walnut()); wall(mat('wallg', '#2f5148', .9, bump=.15, scale=6), y=5); box(30, .2, 1.3, walnut(), .03, y=4.9)
    for x, k in ((-6.4, 'r'), (-4.4, 'q'), (4.4, 'n'), (6.4, 'b')): framed(x, 2.7, k, 1.4, 1.8)
    box(4.6, .1, 3.3, oak(), .04, y=4.92, z=1.75); plane(4.3, mat('map', '#d8c79a', .8, bump=.1, scale=6, color2='#b9b07a', tex='marble'), y=4.85, z=3.4, rx=90, sy=3.0)
    P = [(-1.7, 2.6), (-1.0, 3.9), (-.1, 3.2), (.7, 4.2), (1.6, 3.0)]; tube([(x, 4.8, z) for x, z in P], .03, red(), smooth=True); [ball(.085, red() if i % 2 else gold(), x, 4.76, z, seg=16) for i, (x, z) in enumerate(P)]
    def case(w, d, h, m): return [box(w, d, h, m, .12), torus(.2, .05, leather(), z=h, rx=90)] + [box(.14, d + .04, h + .03, leather(), .02, x=sx * w * .28) for sx in (-1, 1)] + [box(.2, .06, .2, brass(), .02, x=sx * w * .28, y=-d / 2 - .03, z=h * .55) for sx in (-1, 1)] + [box(.22, .22, .22, brass(), .05, x=sx * (w / 2 - .08), y=-d / 2 + .08, z=z) for sx in (-1, 1) for z in (0, h - .2)]
    group(case(2.7, 1.0, 1.7, mat('case1', '#8a4a24', .5, coat=.2, bump=.3, scale=30)), -2.6, .6, 0, rz=12); group(case(2.1, .9, 1.2, greenleather()), -2.5, .6, 1.72, rz=-7); group(case(1.7, .8, .8, mat('case3', '#b08a4a', .55, coat=.2, bump=.3, scale=30)), -.75, -.9, 0, rz=-16)
    place(season1.tophat, -2.5, .55, 2.98, 0, .55); man('r', 'w', -.75, -.95, .82, .4)
    S = mat('sea', '#2a6f8c', .18, coat=.8); L = mat('land', '#c9a65a', .5); ball(1.15, S, 2.3, .4, 2.35); random.seed(12)
    def land(b):
        bmesh.ops.create_icosphere(b, subdivisions=6, radius=1.165); bmesh.ops.delete(b, geom=[v for v in b.verts if noise.noise(v.co * 1.35 + Vector((3.1, 1.7, 9))) < .1], context='VERTS')
    at(shape(land, L, auto=80), 2.3, .4, 2.35); torus(1.32, .05, brass(), x=2.3, y=.4, z=2.35, rx=90, ry=23, arc=360); lathe([(0, 0), (.75, 0), (.7, .1), (.14, .3), (.1, .8), (.2, 1.0), (0, 1.0)], walnut()).location = (2.3, .4, 0); ball(.09, brass(), 2.3 + .5, .4, 3.6)
    pucks([('k', 'b', .55, -.6), ('p', 'w', 1.25, -1.3), ('n', 'w', 3.6, -1.0), ('p', 'b', 4.5, -.4), ('q', 'w', -4.6, -.6), ('p', 'b', -3.9, -1.4)], 0, .42); place(season1.goldenpawn, 5.4, .8, 0, -8, .95)
    area((-6, -6, 7), (0, 0, 1.6), 3, 700, '#ffe0b0'); area((6, -5, 5), (0, 0, 1.6), 3, 200, '#a8d8ff'); area((0, 1, 8), (0, 4.8, 3), 2, 160, '#ffe6c0'); camera((0, -11.6, 3.5), (0, .9, 2.0), 35, 2.6, (0, -.2, 1.5))

# ---- page backdrops: dark at the edges, quiet in the middle, softly out of focus
def b_home():
    world('#6fa38f', '#04080a', .3); random.seed(11); board(26, bluefelt(), th=.4); 
    for i in range(26): x, y = random.uniform(-9, 9), random.uniform(-3, 11); (abs(x) > 2.6 or y > 4) and man(random.choice('ppprnbqk'), random.choice('wb'), x, y, 0, .62, rz=random.uniform(-20, 20))
    spot((-9, 9, 6), (0, 3, 0), 6000, '#ffc878', 70); spot((9, 10, 6), (0, 3, 0), 3600, '#5ef0c8', 70); area((0, -6, 8), (0, 2, 0), 6, 260, '#fff0d8'); camera((0, -8.5, 4.2), (0, 3, .4), 34, 1.2, (0, 2, 0))
def b_story(): salon(); bpy.context.scene.camera.data.dof.aperture_fstop = .7
def b_shop():
    world('#4f7f74', '#060b0a', .3); random.seed(8); planks(walnut(), oak()); W = walnut(); wall(mat('wallg2', '#17322c', .9), y=4.6)
    items = [gear.crown, gear.trophy, season1.tophat, season1.tower, gear.raptor, season1.clock, gear.headphones, season1.goldenpawn, gear.jetpack, season1.bust, gear.backpack, season1.theorybook]
    for j, z in enumerate((.9, 3.0, 5.1)):
        box(17, 1.3, .14, W, .04, y=3.6, z=z)
        for i, x in enumerate((-6.6, -4.3, 4.3, 6.6)): place(items[(i + j * 4) % 12], x, 3.5, z + .15, 0, .62); point((x, 2.7, z + 1.7), 16, '#ffd59a', .15)
        for x in (-2.0, 0, 2.0): man(random.choice("nbrqk"), random.choice("wb"), x, 3.6, z + .15, .5)
    for x in (-8.3, -3.1, 3.1, 8.3): box(.16, 1.3, 7.4, W, .04, x=x, y=3.6)
    area((0, -7, 7), (0, 3, 2.5), 5, 420, '#ffe6c2'); camera((0, -9, 3.3), (0, 3, 3.1), 36, .9, (0, 3.4, 3))
def b_pass():
    world('#3f5f86', '#05070c', .25); random.seed(9); floor(mat('stage', '#141b22', .2, coat=.5)); C = velvet()
    for i in range(7): box(12 - i * 1.3, 1.0, .5, darkmarble(), .04, y=1 + i * 1.0, z=i * .5); box(2.2, 1.02, .03, C, .01, y=1 + i * 1.0, z=(i + 1) * .5); box(12 - i * 1.3, .05, .05, gold(), .01, y=.5 + i * 1.0, z=(i + 1) * .5 - .06)
    for i in range(6):
        for sx, f in ((-1, [gear.trophy, season1.goldenpawn, gear.crown, season1.tower, gear.trophy, gear.crown][i]), (1, [gear.crown, gear.jetpack, season1.tophat, gear.trophy, season1.goldenpawn, gear.trophy][i])): place(f, sx * (4.6 - i * .5), 1 + i, (i + 1) * .5 + .02, 0, .5)
    piece('k', y=7, z=3.5, s=1.1, m=gold())
    for sx, c in ((-1, '#5a9cff'), (1, '#ffb050')): spot((sx * 9, -3, 9), (0, 5, 2.5), 4600, c, 60); spot((sx * 5, 10, 9), (0, 5, 3), 3600, c, 60)
    area((0, -8, 7), (0, 3, 2), 5, 260, '#fff0d8'); camera((0, -9.5, 3.6), (0, 4, 2.6), 36, 1.0, (0, 5, 3))
def b_about():
    world('#7fa08c', '#0a0b08', .3); random.seed(10); planks(oak(), walnut()); wall(mat('brick', '#5c4032', .95, bump=.6, scale=5, color2='#4a3228'), y=5); W = oak(); box(15, 2.2, .24, W, .05, y=1.5, z=1.5); [box(.3, .3, 1.5, W, .04, x=x, y=1.5) for x in (-7, -2.4, 2.4, 7)]
    box(12, .1, 2.6, walnut(), .03, y=4.9, z=2.9)
    for i, x in enumerate((-5.2, -4.4, -3.6, 3.6, 4.4, 5.2)): cyl(.07, .8, walnut(), x=x, y=4.75, z=3.4); box(.16 if i % 2 else .34, .1, .6, steel(), .03, x=x, y=4.75, z=4.2)
    for i in range(9): x = [-6.2, -5.3, -4.4, -3.4, 3.4, 4.3, 5.2, 6.1, 6.9][i]; man('pnbrqkpnb'[i], 'wb'[i % 2], x, 1.2 + .5 * (i % 2), 1.75, .4)
    for x in (-5.6, 5.0): [man(None, 'w' if q % 2 else 'b', x + 1.1, 2.1, 1.75 + q * .17, .4) for q in range(5)]
    for i in range(30): torus(random.uniform(.05, .12), .02, W, x=random.uniform(-7, 7), y=random.uniform(.6, 1.4), z=1.77, arc=220, rx=random.uniform(0, 60), rz=random.uniform(0, 360))
    lampbulb(-3.0, 1.2, 4.6, '#ffd59a', 160, .24); lampbulb(3.0, 1.2, 4.6, '#ffd59a', 160, .24); area((-6, -6, 7), (0, 1, 2), 3, 520, '#ffe6c2'); camera((0, -9.5, 3.4), (0, 2, 2.4), 36, .9, (0, 1.4, 1.9))
def b_game():
    world('#3f6f86', '#030507', .22); random.seed(12); floor(mat('arena', '#10161b', .3, coat=.4)); board(9, bluefelt(), th=.7, z=.7)
    for i, k in enumerate('rnbqkbnr'): man(k, 'w', -3.94 + i * 1.12, -3.6, .72, .5); man(k, 'b', -3.94 + i * 1.12, 3.6, .72, .5); i % 2 and man('p', 'w', -3.94 + i * 1.12, -2.4, .72, .42); i % 2 and man('p', 'b', -3.94 + i * 1.12, 2.4, .72, .42)
    for i in range(5):
        r = 11 + i * 1.5; torus(r, .55, matte(), y=0, z=.6 + i * 1.0, s=(1, 1, .8))
        for k in range(64): a = TAU * k / 64 + i * .05; math.sin(a) > -.35 and random.random() < .8 and ball(.26, mat('crowd%d' % (k % 5), ['#24343c', '#2c3e4a', '#1c2a30', '#34454a', '#26323e'][k % 5], .9), r * math.cos(a), r * math.sin(a), 1.35 + i * 1.0, seg=12)
    spot((0, 0, 14), (0, 0, 0), 5200, '#fff4dc', 44, .5); spot((-12, 8, 10), (0, 0, 1), 3600, '#5ef0c8', 50); spot((12, 8, 10), (0, 0, 1), 3600, '#ffb050', 50); camera((0, -15, 7.6), (0, 1.5, 1.2), 36, 1.4, (0, 0, .8))

def _heroset(at=None):
    """One throw on the smooth board: a bishop on its way to a knight, along a thin brass line. Everything else rests.
    at: seconds into the short film of it (tools/art/render/hero_film.py); without it, the moment in the picture."""
    world('#5f7fa8', '#05070b', .16); random.seed(21); plane(60, mat('herofelt', '#27405c', .92, sheen=.5, bump=.3, scale=110))
    dot = mat('herodot', '#7f9cbd', .8)
    for i in range(-9, 12):
        for j in range(-5, 12): cyl(.028, .006, dot, x=i * 1.5, y=j * 1.5, z=0, bev=0, seg=16)
    A, Z = (-1.9, -2.0), (3.0, 2.9); ease = lambda v: max(0, min(1, v)) ** 2 * (3 - 2 * max(0, min(1, v)))   # a diagonal: a bishop's line
    k, drawn, lift, lean, hit = .47, 1, .34, 1, 0
    if at is not None:
        drawn = ease(at / .55); fly = max(0, min(1, (at - .65) / .62)); k = fly ** 1.5; up = math.sin(math.pi * fly); lift = .36 * up; lean = up * .95 - (.25 * math.sin((at - 1.27) * 11) * math.exp(-(at - 1.27) * 6) if at > 1.27 else 0)
        hit = max(0, min(1, (at - 1.2) / .55))
    if hit < 1:
        e = 1 - (1 - hit) ** 2; man('n', 'b', Z[0] + 1.5 * e, Z[1] + 1.5 * e, 1.5 * math.sin(math.pi * .62 * e), .82, rz=275, ry=70 * e, s=1 - ease((hit - .35) / .65) * .98)
    X = lambda u: (A[0] + (Z[0] - A[0]) * u, A[1] + (Z[1] - A[1]) * u)
    group([piece('b', 'w', s=1.23)], *X(k), lift, 10 * lean, 14 * lean, 0)
    L = mat('heroline', '#ffcf73', .4, emit=1.6)
    for i in range(17):
        u = .02 + i * .052
        if u < .87 * drawn and (abs(u - k) > .07 if at is None else u > k + .07): box(.2, .034, .012, L, .004, x=X(u)[0], y=X(u)[1], z=.012, rz=45)
    if drawn > .9: torus(.98, .022, L, Z[0], Z[1], .02)
    man('k', 'b', 5.6, 5.0, 0, .82, rz=10); man('r', 'w', 4.5, -1.6, 0, .82); man('p', 'w', 2.2, -2.7, 0, .74); man('p', 'b', .55, 4.4, 0, .74); man('q', 'w', 7.1, 1.9, 0, .82); man('p', 'b', 8.4, 6.0, 0, .74); man('r', 'b', 2.6, 8.2, 0, .82); man('p', 'w', -1.4, 2.6, 0, .74)
    area((-3.5, -5.5, 7.5), (2.5, 1, .6), 3.2, 900, '#ffe9cb'); area((9.5, 8.5, 5.5), (3, 2, .8), 3.4, 1500, '#9cc4ff'); area((-4, 9.5, 5), (2, 2, .8), 2.6, 900, '#ffd59a'); spot((3.4, 1.6, 12), (3.2, 1.6, 0), 1500, '#dfeaff', 52, 1.0, 1.2)

def hero(at=None):
    """The home page on a wide window. The words stand over its left side, which stays dark."""
    _heroset(at); camera((-1.6, -12.6, 6.4), (-.15, 1.9, .55), 37, 2.6, (.7, .6, 1.2))
def herotall(at=None):
    """The same throw for a phone, under the words."""
    _heroset(at); camera((.6, -12.6, 7.6), (2.4, 1.6, .6), 50, 2.8, (.7, .6, 1.2))

def lost():
    """404: a puck that flew off the edge of the board."""
    world('#4f8a7c', '#04080a', .3); random.seed(13); board(12, felt(), y=5.2, x=-3.4, th=.55); pucks([('k', 'b', -5, 2.2), ('p', 'b', -2.8, 1.4), ('n', 'w', -4.2, .6), ('p', 'w', -6.2, 1.0), ('r', 'b', -1.0, 3.2)], 0, .55)
    man('p', 'w', 2.75, -.3, .62, .86, rx=1, ry=34); T = mat('trail', '#5ef0c8', .5, emit=1.4, alpha=.35)
    for k, (dz, r) in enumerate(((0, .09), (.34, .05), (-.3, .05), (.6, .03))): tube(curve([(-1.6, 1.0, .18 + dz * .3), (.6, .4, .8 + dz * .6), (2.35, .05, 1.25 + dz * .9)], 12), r, T, taper=lambda t: .1 + .9 * t)
    spot((-6, -6, 8), (1, 0, .5), 2600, '#ffe6bd', 60); spot((7, 5, 6), (3, 0, 1), 2200, '#5ef0c8', 50); area((2, -8, 3), (2, 0, 1), 4, 150, '#ffffff'); camera((.6, -11, 3.6), (.35, .4, .75), 50, 2.8, (3.6, -.3, 1))

def share():
    """The table behind the link-share picture; tools/art/icons.py sets the name over it."""
    world('#4f8a7c', '#04080a', .3); random.seed(14); board(30, felt(), y=8, th=.5); G = gold()
    puck('n', 'w', -3.6, -1.15, .05, .72, rx=14, rz=12); puck('k', 'b', 3.35, -1.2, .06, .72, rx=12, rz=-12); pucks([('p', 'w', -5.3, .4), ('p', 'b', 5.2, .4), ('q', 'b', -4.9, 2.6), ('r', 'w', 5.0, 2.7), ('p', 'b', -1.7, -2.1), ('p', 'w', 1.8, -2.15)], 0, .5)
    T = mat('trail', '#5ef0c8', .5, emit=1.4, alpha=.45); [tube([(-6.6, -1.2 + d, .3), (-4.3, -1.15 + d, .3)], .035, T, taper=lambda t: t) for d in (-.3, 0, .3)]
    spot((-7, -7, 9), (0, 0, 1), 3400, '#ffe6bd', 60); spot((7, 7, 7), (0, 0, 1), 2000, '#5ef0c8', 60); spot((-7, 7, 7), (0, 0, 1), 1600, '#ffc878', 60); area((0, -9, 4), (0, 0, 1), 6, 200, '#ffffff'); camera((0, -12.5, 3.0), (0, 0, 1.0), 50, 4, (0, .3, 1.2))

def app_icon():
    world(); box(6, 6, .4, felt(), .1, z=-.4); puck('n', 'w', 0, 0, 0, 1, rz=0); T = mat('trail', '#5ef0c8', .5, emit=1.1)
    area((-4, 3, 5), (0, 0, 0), 2.5, 420, '#fff0d8'); area((4, -3, 4), (0, 0, 0), 2.5, 160, '#9af0dc'); camera((0, -.9, 7), (0, 0, .2), 88)

B = ('scene', 1600, 900, .4)
ART = {'chapters/' + k: (('scene', 1344, 448, .75), f) for k, f in (('rivals', rivals), ('romantic-cafe', cafe), ('hypermodern-salon', salon), ('cold-war-clock', coldwar), ('swindlers-hall', swindlers), ('grand-tour', tour))}
ART.update({'backdrops/' + k: (B, f) for k, f in (('home', b_home), ('story', b_story), ('shop', b_shop), ('battlepass', b_pass), ('about', b_about), ('game', b_game))})
ART.update({'pages/hero': (('scene', 2000, 1125, .3), hero), 'pages/hero-tall': (('scene', 900, 900, .3), herotall)})
ART.update({'pages/lost-puck': (('scene', 1200, 600, .4), lost), 'icons/share': (('scene', 1200, 630, .3), share), 'icons/app-icon': (('scene', 512, 512, .2), app_icon)})
