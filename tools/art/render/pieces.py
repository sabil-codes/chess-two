"""The Classic pieces on the flat board: site/art/pieces/classic.webp, two rows (White, Black) of p n b r q k, 256 px each.
  python tools/art/render/pieces.py [--draft]        (needs bpy, pillow, numpy)
site/kits.js draws a cell where its code-drawn figure would stand, so the picture keeps that figure's place and size: in units of the
hitbox radius the cell spans SPAN each way from the middle of the piece and the foot ends at y = .78. White gets a thin dark edge and
Black a thin bright one, as in the drawn figures: the sides must differ in brightness on every board."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
import bpy, numpy as np
from PIL import Image, ImageFilter
import kit
from kit import *
SPAN, CELL, ELEV = 1.35, 256, 30
#      width, height, turn, and the heights of the brass collars (piece() units)
SHAPE = {'p': (.98, .98, 0, [.92]), 'n': (1.1, 1.0, 24, []), 'b': (1.1, .9, 0, [1.18]), 'r': (1.16, .96, 15, [1.09]), 'q': (1.1, .82, 0, [1.44]), 'k': (1.1, .77, 0, [1.52])}
RADII = {'p': .29, 'b': .3, 'r': .375, 'q': .315, 'k': .335}

def one(k, side, draft):
    kit.reset(); kit.world('#c9d6e6', '#1a2028', .55)
    m = mat('pw', '#f3ecdb', .3, coat=.6, sub=.1) if side == 'w' else mat('pb', '#2a2420', .28, coat=.9)
    sw, sh, turn, collars = SHAPE[k]; B = mat('pbrass', '#e0a544', .22, 1.0)
    P = [piece(k, side, m=m), torus(.5, .032, B, z=.13)] + [torus(RADII[k], .03, B, z=z) for z in collars]
    if k == 'k': P += [box(.1, .1, .36, B, .02, z=2.14), box(.3, .1, .1, B, .02, z=2.29)]
    if k == 'q': P += [ball(.07, B, .315 * math.cos(TAU * i / 9), .315 * math.sin(TAU * i / 9), 2.0, seg=20) for i in range(9)] + [ball(.1, B, 0, 0, 2.06, seg=24)]
    if k == 'b': P += [ball(.09, B, 0, 0, 1.9, seg=24), box(.04, .1, .24, mat('slit', '#17120e' if side == 'w' else '#d9a548', .5), 0, x=.06, y=-.225, z=1.47, ry=35)]
    g = group(P, 0, 0, 0, 0, 0, turn); g.scale = (sw, sw, sh)
    area((-3.4, -4.2, 5.2), (0, 0, .9), 2.6, 420, '#fff3e0'); area((4.4, 2.6, 3.6), (0, 0, 1), 2, 520 if side == 'b' else 300, '#a9cbff'); area((-3.6, 3.4, 3.2), (0, 0, 1), 2, 480 if side == 'b' else 220, '#ffd9a0'); area((0, -6, 1.2), (0, 0, 1), 4, 60, '#ffffff', .8)
    e = math.radians(ELEV); d = 12
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = SPAN * 2; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); bpy.context.scene.camera = o
    o.location = (0, -d * math.cos(e), d * math.sin(e)); look(o, (0, 0, 0))
    foot = .78 - .52 * sw * math.sin(e); c.shift_y = foot / (SPAN * 2)            # the middle of the foot lies this far below the middle of the cell
    t = f'/tmp/piece-{side}{k}.png'; kit.render(t, CELL * 2, CELL * 2, 24 if draft else 96, transparent=True, exposure=.35 if side == 'b' else .15)
    im = Image.open(t).convert('RGBA'); a = np.asarray(im, float) / 255
    # the edge: the silhouette grown by a few pixels, under the picture
    al = im.getchannel('A'); w = 4 if side == 'b' else 3; edge = np.asarray(al.filter(ImageFilter.MaxFilter(w * 2 + 1)).filter(ImageFilter.GaussianBlur(1.2)), float) / 255 * (.9 if side == 'b' else .8)
    col = np.array([236, 200, 128] if side == 'b' else [34, 26, 18]) / 255; A = a[..., 3:]; E_ = edge[..., None] * (1 - A); oa = A + E_
    rgb = np.where(oa > 0, (a[..., :3] * A + col * E_) / np.maximum(oa, 1e-6), 0)
    return Image.fromarray((np.concatenate([rgb, oa], 2) * 255).round().astype('uint8')).resize((CELL, CELL), Image.LANCZOS)

draft = '--draft' in sys.argv; sheet = Image.new('RGBA', (CELL * 6, CELL * 2))
for y, side in enumerate('wb'):
    for x, k in enumerate('pnbrqk'): sheet.paste(one(k, side, draft), (x * CELL, y * CELL))
out = '/tmp/classic.webp' if draft else os.path.join(ROOT, 'site/art/pieces/classic.webp'); os.makedirs(os.path.dirname(out), exist_ok=True); sheet.save(out, 'WEBP', quality=90, method=6, alpha_quality=95); print(out, os.path.getsize(out) // 1024, 'KB')
bg = Image.new('RGBA', sheet.size, '#2c4560'); bg.alpha_composite(sheet); sm = bg.resize((sheet.width // 4, sheet.height // 4), Image.LANCZOS); bg.paste(sm, (0, 0)) if draft else None; bg.convert('RGB').save('/tmp/classic.png')
