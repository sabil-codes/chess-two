# The town's lights as points, for the film to make them shimmer and to run a few cars between them: the same lights sky.py paints into far.webp
# (the same random numbers, in the same order). town.py site/homecoming/film.js rewrites the one line `var TOWN = ...;` there.
import numpy as np, sys, json, re
H, W = 560, 2880; r = np.random.default_rng(9); pts = []
for _ in range(900):
    k = r.uniform()**2.2; yy = int(290 + k*120 + r.normal(0, 4)); cx = W*(.60 + .0*k) + r.normal(0, 1)*W*(.09 + .17*k)
    if r.uniform() < .25: cx = W*.33 + r.normal(0, 1)*W*.05
    xx = int(cx)
    if not (4 < xx < W - 4 and 0 < yy < H - 3): continue
    b = (.25 + .9*r.pareto(3))*(.55 + .6*k); c = int(r.choice(3, p=[.62, .28, .10])); pts.append((xx, yy, b, c))
pts.sort(key=lambda p: -p[2]); keep = pts[:150]
flat = []
for x, y, b, c in keep: flat += [round(x/W, 4), round(y/H, 4), round(min(b, 2.5), 2), c]
line = 'var TOWN = ' + json.dumps(flat, separators=(',', ':')) + ';   // x, y (in far.webp), light, colour: the brightest lights of the town (tools/homecoming/town.py)'
if len(sys.argv) > 1:
    p = sys.argv[1]; s = open(p).read(); s2, n = re.subn(r'^  var TOWN = .*$', '  ' + line, s, flags=re.M); assert n == 1, 'no TOWN line'; open(p, 'w').write(s2)
else: print(line[:300], len(keep), sum(1 for p in pts))
