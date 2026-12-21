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

ART = {
    'items/gear-crown': ('gear', crown),
    'items/gear-monocle': ('gear', monocle),
}
