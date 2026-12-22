"""tools/art/render/kit.py: the modelling kit behind the site's rendered pictures (Blender's Python module, Cycles).

Everything is modelled here in code from primitives: no downloaded models, textures or pictures. One set of materials
and one light rig give every picture the same look: ivory, ebony, brass and felt, warm key light, teal rim light.
"""
import json, math, os, random
import bpy, bmesh
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
TAU = math.tau
GLYPHS = json.load(open(os.path.join(HERE, 'glyphs.json')))

# ---------------------------------------------------------------- scene
def srgb(h, a=1.0):
    h = h.lstrip('#'); v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in v) + (a,)

_M = {}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _M.clear()
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'
    s.cycles.use_denoising = True; s.cycles.max_bounces = 8; s.cycles.transparent_max_bounces = 12
    s.cycles.sample_clamp_indirect = 4; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '8'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    return s

def world(top='#7fa89c', bottom='#0a1512', strength=.45):
    """A soft vertical gradient, so metal always has something to reflect."""
    n = bpy.context.scene.world.node_tree; n.nodes.clear()
    co = n.nodes.new('ShaderNodeTexCoord'); sep = n.nodes.new('ShaderNodeSeparateXYZ'); r = n.nodes.new('ShaderNodeValToRGB')
    bg = n.nodes.new('ShaderNodeBackground'); out = n.nodes.new('ShaderNodeOutputWorld')
    r.color_ramp.elements[0].position = .35; r.color_ramp.elements[0].color = srgb(bottom)
    r.color_ramp.elements[1].position = .9; r.color_ramp.elements[1].color = srgb(top)
    mp = n.nodes.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1; mp.inputs[2].default_value = 1
    n.links.new(co.outputs['Generated'], sep.inputs[0]); n.links.new(sep.outputs[2], mp.inputs[0]); n.links.new(mp.outputs[0], r.inputs[0])
    n.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength; n.links.new(bg.outputs[0], out.inputs[0])

def look(o, at): o.rotation_euler = (Vector(at) - o.location).to_track_quat('-Z', 'Y').to_euler()

def area(loc, at, size, power, color='#ffffff', sy=None):
    l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = srgb(color)[:3]
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('a', l); o.location = loc; look(o, at); bpy.context.collection.objects.link(o); return o

def spot(loc, at, power, color='#ffffff', angle=40, blend=.6, radius=.3):
    l = bpy.data.lights.new('s', 'SPOT'); l.energy = power; l.color = srgb(color)[:3]; l.spot_size = math.radians(angle); l.spot_blend = blend; l.shadow_soft_size = radius
    o = bpy.data.objects.new('s', l); o.location = loc; look(o, at); bpy.context.collection.objects.link(o); return o

def point(loc, power, color='#ffffff', radius=.1):
    l = bpy.data.lights.new('p', 'POINT'); l.energy = power; l.color = srgb(color)[:3]; l.shadow_soft_size = radius
    o = bpy.data.objects.new('p', l); o.location = loc; bpy.context.collection.objects.link(o); return o

def camera(loc, at, lens=85, fstop=None, focus=None):
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); o.location = loc; look(o, at)
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(focus or at) - Vector(loc)).length
    bpy.context.collection.objects.link(o); bpy.context.scene.camera = o; return o

def studio():
    """The one light rig of every item picture: warm key, cool fill, teal rim, a strip for long highlights on metal."""
    world()
    area((-4.2, -4.6, 5.6), (0, 0, 1), 3.2, 640, '#fff0d8')
    area((4.8, -3.2, 2.6), (0, 0, 1), 3.5, 120, '#bfe0ff')
    area((3.4, 4.2, 4.2), (0, 0, 1), 2.2, 520, '#9af0dc')
    area((-3.8, 4.0, 2.4), (0, 0, 1), 1.4, 260, '#ffd58a')
    area((0, -6.5, .4), (0, 0, 1), 5, 40, '#ffffff', .5)

def catcher():
    o = plane(40, mat('catch', '#808080')); o.is_shadow_catcher = True; return o

def fit(direction=(0, -10.5, 3.7), fill=.86, lens=85, w=512, h=512):
    """The item camera: looks along one fixed direction, then moves so that whatever was modelled fills the frame."""
    from bpy_extras.object_utils import world_to_camera_view as wc
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in bpy.context.scene.objects:
        if o.type not in ('MESH', 'CURVE', 'FONT') or o.is_shadow_catcher or o.get('nofit'): continue
        e = o.evaluated_get(dg); me = e.to_mesh(); vs = me.vertices; st = max(1, len(vs) // 400); pts += [e.matrix_world @ vs[i].co for i in range(0, len(vs), st)]; e.to_mesh_clear()
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)]); c = (lo + hi) / 2
    for o in bpy.context.scene.objects:
        if o.is_shadow_catcher: o.location.z = lo.z - .002
    d = Vector(direction).normalized(); cam = camera(c + d * 11, c, lens); s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h
    for _ in range(5):
        bpy.context.view_layer.update(); q = [wc(s, cam, p) for p in pts]; x0, x1, y0, y1 = min(p.x for p in q), max(p.x for p in q), min(p.y for p in q), max(p.y for p in q)
        cam.data.shift_x += (x0 + x1) / 2 - .5; cam.data.shift_y += ((y0 + y1) / 2 - .5 + .01) * h / w; k = fill / max(x1 - x0, y1 - y0); cam.data.lens *= k; cam.data.shift_x *= k; cam.data.shift_y *= k
    return cam

def render(path, w, h, samples=96, transparent=False, exposure=0.0):
    s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .03
    s.render.film_transparent = transparent; s.view_settings.exposure = exposure; s.render.filepath = path
    bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- materials
def mat(name, color=None, rough=.45, metal=0.0, coat=0.0, trans=0.0, emit=0.0, sheen=0.0, sub=0.0, bump=0.0, scale=8.0, ior=1.45, color2=None, tex='noise', alpha=1.0, stretch=None):
    """A Principled material by name. color2 mixes a second colour in through a noise, wood or marble pattern."""
    if name in _M: return _M[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = srgb(color); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['IOR'].default_value = ior
    I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .08; I['Transmission Weight'].default_value = trans
    I['Sheen Weight'].default_value = sheen; I['Sheen Roughness'].default_value = .4; I['Subsurface Weight'].default_value = sub; I['Subsurface Radius'].default_value = (.12, .08, .05); I['Alpha'].default_value = alpha
    if emit: I['Emission Color'].default_value = srgb(color); I['Emission Strength'].default_value = emit
    if color2 or bump:
        co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); t.links.new(co.outputs['Object'], mp.inputs[0])
        if stretch: mp.inputs['Scale'].default_value = stretch
        if tex == 'wood':
            n = t.nodes.new('ShaderNodeTexWave'); n.wave_type = 'BANDS'; n.bands_direction = 'X'; n.inputs['Scale'].default_value = scale; n.inputs['Distortion'].default_value = 6; n.inputs['Detail'].default_value = 4; n.inputs['Detail Scale'].default_value = 1.6
            if not stretch: mp.inputs['Scale'].default_value = (1, .18, .35)
        elif tex == 'marble':
            n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 9; n.inputs['Distortion'].default_value = 2.2
        elif tex == 'weave':
            n = t.nodes.new('ShaderNodeTexMagic'); n.inputs['Scale'].default_value = scale; n.turbulence_depth = 1
        else:
            n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6
        t.links.new(mp.outputs[0], n.inputs['Vector']); fac = n.outputs[1] if tex in ('wood',) else n.outputs[0]
        if color2:
            r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = srgb(color); r.color_ramp.elements[1].color = srgb(color2)
            lo, hi = {'marble': (.46, .56), 'wood': (.2, .8)}.get(tex, (.35, .65)); r.color_ramp.elements[0].position = lo; r.color_ramp.elements[1].position = hi
            t.links.new(fac, r.inputs[0]); t.links.new(r.outputs[0], I['Base Color'])
        if bump:
            bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02
            t.links.new(fac, bp.inputs['Height']); t.links.new(bp.outputs[0], I['Normal'])
    _M[name] = m; return m

ivory = lambda: mat('ivory', '#efe6cf', .32, coat=.5, sub=.12)
ebony = lambda: mat('ebony', '#15110e', .3, coat=.7, color2='#1f1813', tex='wood', scale=3)
brass = lambda: mat('brass', '#dc9a3a', .24, 1.0)
gold = lambda: mat('gold', '#ffb640', .18, 1.0)
silver = lambda: mat('silver', '#ccd3d8', .2, 1.0)
steel = lambda: mat('steel', '#7d868c', .34, 1.0)
gun = lambda: mat('gun', '#2d3338', .38, 1.0)
copper = lambda: mat('copper', '#c9764a', .28, 1.0)
walnut = lambda: mat('walnut', '#5a3218', .36, coat=.5, color2='#8a5128', tex='wood', scale=6)
oak = lambda: mat('oak', '#a8703a', .42, coat=.3, color2='#c98f52', tex='wood', scale=6)
marble = lambda: mat('marble', '#f1ede4', .22, coat=.5, color2='#b9b3a8', tex='marble', scale=1.6, sub=.05)
darkmarble = lambda: mat('darkmarble', '#141c1a', .16, coat=.7, color2='#3f5a52', tex='marble', scale=1.8)
felt = lambda: mat('felt', '#24574a', .95, sheen=.6, bump=.35, scale=90)
bluefelt = lambda: mat('bluefelt', '#2f4d6d', .95, sheen=.6, bump=.35, scale=90)
velvet = lambda: mat('velvet', '#8d1526', .8, sheen=.35, bump=.12, scale=60)
purple = lambda: mat('purple', '#4a2378', .8, sheen=.35, bump=.12, scale=60)
leather = lambda: mat('leather', '#7a3a1c', .5, coat=.15, bump=.4, scale=38, color2='#8f4a26')
greenleather = lambda: mat('greenleather', '#1f5546', .46, coat=.2, bump=.4, scale=38, color2='#2a6a58')
canvas = lambda: mat('canvas', '#8a7a4c', .9, bump=.5, scale=46, tex='weave', color2='#9c8b5a')
paper = lambda: mat('paper', '#efe4c8', .8, bump=.1, scale=30, color2='#e3d3ad')
black = lambda: mat('black', '#0c0d10', .35, coat=.4)
matte = lambda: mat('matte', '#16181b', .75)
silk = lambda: mat('silk', '#14161b', .42, sheen=.8, bump=.06, scale=70)
glass = lambda: mat('glass', '#ffffff', .02, trans=1.0, ior=1.45)
teal = lambda: mat('teal', '#27b69a', .3, coat=.6)
red = lambda: mat('red', '#c43a2c', .35, coat=.6)
white = lambda: mat('white', '#f2f1ec', .4, coat=.3)
skin = lambda: mat('skin', '#e3a77c', .5, sub=.25)
glow = lambda c='#5ef0c8', e=6.0: mat('glow' + c + str(e), c, .5, emit=e)

# ---------------------------------------------------------------- geometry
def link(me, m=None, name='o', smooth=True):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return o

def _bm(fn, m, smooth=True, auto=None):
    b = bmesh.new(); fn(b); bmesh.ops.recalc_face_normals(b, faces=b.faces); me = bpy.data.meshes.new('m'); b.to_mesh(me); b.free(); o = link(me, m, smooth=smooth)
    if auto: sharp(o, auto)
    return o

def shape(fn, m, smooth=True, auto=40):
    """A mesh from your own bmesh function."""
    return _bm(fn, m, smooth, auto)

def mod(o, kind, **k):
    x = o.modifiers.new(kind, kind)
    for a, v in k.items(): setattr(x, a, v)
    return o

def sharp(o, deg=35):
    """Smooth shading with real edges kept: marks edges steeper than deg as sharp."""
    b = bmesh.new(); b.from_mesh(o.data)
    for e in b.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(deg))
    b.to_mesh(o.data); b.free(); return o

def bevel(o, w=.03, seg=3): return mod(o, 'BEVEL', width=w, segments=seg, limit_method='ANGLE', angle_limit=math.radians(35), harden_normals=False)
def subsurf(o, n=2): return mod(o, 'SUBSURF', levels=n, render_levels=n)
def solid(o, t=.04): return mod(o, 'SOLIDIFY', thickness=t, offset=0)

def at(o, x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):
    o.location = (x, y, z); o.rotation_euler = tuple(math.radians(a) for a in (rx, ry, rz)); o.scale = s if isinstance(s, tuple) else (s, s, s); return o

def group(objs, x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):
    e = bpy.data.objects.new('g', None); bpy.context.collection.objects.link(e)
    for o in flat(objs): o.parent = o.parent or e
    return at(e, x, y, z, rx, ry, rz, s)

def flat(x):
    if x is None: return []
    if isinstance(x, (list, tuple)): return [b for a in x for b in flat(a)]
    return [x]

def box(w, d, h, m, bev=.03, x=0, y=0, z=0, rx=0, ry=0, rz=0):
    """A box standing on z with its base centre at x, y, z."""
    def f(b): bmesh.ops.create_cube(b, size=1, matrix=Matrix.Translation((0, 0, h / 2)) @ Matrix.Diagonal((w, d, h, 1)))
    o = _bm(f, m, smooth=True); sharp(o)
    if bev: bevel(o, min(bev, w * .45, d * .45, h * .45))
    return at(o, x, y, z, rx, ry, rz)

def lathe(pts, m, seg=96, bev=0, smooth_deg=32):
    """Spin a profile of (radius, height) points round z. Points given as (r, h, 'c') start a hard corner."""
    pts = [(p[0], p[1]) for p in pts]
    def f(b):
        rings = []
        for r, z in pts:
            if r < 1e-5: rings.append([b.verts.new((0, 0, z))]); continue
            rings.append([b.verts.new((r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg), z)) for i in range(seg)])
        for A, B in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                if len(A) == 1 and len(B) == 1: continue
                if len(A) == 1: b.faces.new((A[0], B[i], B[j]))
                elif len(B) == 1: b.faces.new((A[i], A[j], B[0]))
                else: b.faces.new((A[i], A[j], B[j], B[i]))
        for R in (rings[0], rings[-1]):
            if len(R) > 1 and closed: b.faces.new(R)
    closed = abs(pts[0][0] - pts[-1][0]) + abs(pts[0][1] - pts[-1][1]) > 1e-6
    o = _bm(f, m); sharp(o, smooth_deg)
    if bev: bevel(o, bev)
    return o

def curve(pts, n=10):
    """A smooth Catmull-Rom line through points, for profiles and tubes."""
    P = [Vector(p) for p in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n):
            t = k / n; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(p) for p in out] + [tuple(P[-2])]

def cyl(r, h, m, x=0, y=0, z=0, rx=0, ry=0, rz=0, r2=None, bev=.02, seg=64):
    r2 = r if r2 is None else r2; o = lathe([(0, 0), (r, 0), (r2, h), (0, h)], m, seg)
    if bev: bevel(o, min(bev, h * .4, r * .4))
    return at(o, x, y, z, rx, ry, rz)

def ball(r, m, x=0, y=0, z=0, sx=1, sy=1, sz=1, rx=0, ry=0, rz=0, seg=48):
    o = _bm(lambda b: bmesh.ops.create_uvsphere(b, u_segments=seg, v_segments=seg // 2, radius=r), m); return at(o, x, y, z, rx, ry, rz, (sx, sy, sz))

def torus(R, r, m, x=0, y=0, z=0, rx=0, ry=0, rz=0, seg=96, arc=360, s=1):
    if arc >= 360: o = lathe([(R + r * math.cos(TAU * i / 20), r * math.sin(TAU * i / 20)) for i in range(21)], m, seg, smooth_deg=80)
    else: o = tube([(R * math.cos(math.radians(a)), R * math.sin(math.radians(a)), 0) for a in [arc * i / 48 for i in range(49)]], r, m)
    return at(o, x, y, z, rx, ry, rz, s)

def tube(pts, r, m, x=0, y=0, z=0, rx=0, ry=0, rz=0, cyclic=False, smooth=False, taper=None):
    """A round tube along points. taper(t) scales the radius from 0 to 1 along the way."""
    if smooth: pts = curve(pts)
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True
    s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = cyclic
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = taper(i / max(1, len(pts) - 1)) if taper else 1
    s.use_smooth = True; c.materials.append(m); o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); return at(o, x, y, z, rx, ry, rz)

def plane(size, m, x=0, y=0, z=0, rx=0, ry=0, rz=0, sy=None):
    o = _bm(lambda b: bmesh.ops.create_grid(b, x_segments=1, y_segments=1, size=.5), m); return at(o, x, y, z, rx, ry, rz, (size, sy or size, 1))

def extrude(rings, depth, m, bev=.02, x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1, seg=3):
    """Flat outlines (lists of (x, y)) given thickness along their own z, with rounded edges. Inner outlines cut holes."""
    c = bpy.data.curves.new('e', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(0, depth / 2 - bev); c.bevel_depth = bev; c.bevel_resolution = seg; c.offset = -bev
    for R in rings:
        s_ = c.splines.new('POLY'); s_.points.add(len(R) - 1); s_.use_cyclic_u = True
        for i, p in enumerate(R): s_.points[i].co = (p[0], p[1], 0, 1)
    c.materials.append(m); o = bpy.data.objects.new('e', c); bpy.context.collection.objects.link(o); return at(o, x, y, z, rx, ry, rz, s)

def svg_rings(d, step=.35):
    from svgpathtools import parse_path
    out = []
    for sub in parse_path(d).continuous_subpaths():
        pts = []
        for seg in sub:
            n = 1 if seg.__class__.__name__ == 'Line' else max(3, int(seg.length() / step) + 2)
            pts += [seg.point(i / n) for i in range(n)]
        R = []
        for p in pts:
            q = (p.real, p.imag)
            if not R or math.dist(R[-1], q) > .02: R.append(q)
        if math.dist(R[0], R[-1]) < .02: R.pop()
        out.append(R)
    return out

def glyph(k, size, depth, m, bev=.012, **p):
    """One of the six chess silhouettes, size tall, standing in the x-y plane, centred."""
    R = [[((x - 12) / 24 * size, (12.2 - y) / 24 * size) for x, y in r] for r in svg_rings(GLYPHS[k])]
    return extrude(R, depth, m, bev, **p)

def star_ring(n=5, R=1, r=.45, rot=90): return [(math.cos(math.radians(rot + 180 * i / n)) * (R if i % 2 == 0 else r), math.sin(math.radians(rot + 180 * i / n)) * (R if i % 2 == 0 else r)) for i in range(2 * n)]
def circle_ring(R, n=64, cx=0, cy=0): return [(cx + R * math.cos(TAU * i / n), cy + R * math.sin(TAU * i / n)) for i in range(n)]
def rrect(w, h, r, n=8):
    out = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a + 90 * i / n)), cy + r * math.sin(math.radians(a + 90 * i / n))) for i in range(n + 1)]
    return out

_font = None
def text(t, size, depth, m, x=0, y=0, z=0, rx=90, ry=0, rz=0, align='CENTER', bev=.01, space=1.0):
    """Words in Chakra Petch (SIL OFL), set CHAKRA to the .ttf/.woff path; else Blender's own font."""
    c = bpy.data.curves.new('x', 'FONT'); c.body = t; c.size = size; c.extrude = depth / 2; c.bevel_depth = bev; c.align_x = align; c.align_y = 'CENTER'; c.space_character = space
    if os.environ.get('CHAKRA'): c.font = bpy.data.fonts.load(os.environ['CHAKRA'], check_existing=True)
    c.materials.append(m); o = bpy.data.objects.new('x', c); bpy.context.collection.objects.link(o); return at(o, x, y, z, rx, ry, rz)

# ---------------------------------------------------------------- chess things
def puck(k=None, side='w', x=0, y=0, z=0, r=.5, rx=0, ry=0, rz=0, s=1):
    """The game's piece: a round puck with a brass rim and its chess symbol inlaid."""
    body, ink = (ivory(), ebony()) if side == 'w' else (ebony(), gold())
    h = r * .42
    P = [lathe([(0, 0), (r * .9, 0), (r * .985, h * .14), (r, h * .3), (r, h * .72), (r * .97, h * .9), (r * .88, h), (r * .8, h * .985), (r * .77, h * .93), (0, h * .93)], body, 96, smooth_deg=50),
         torus(r * .995, r * .045, brass(), z=h * .5), torus(r * .79, r * .022, brass(), z=h * .955)]
    if k: P.append(glyph(k, r * 1.32, r * .09, ink, r * .012, z=h * .95))
    return group(P, x, y, z, rx, ry, rz, s)

def _pc(k, m):
    base = [(0, 0), (.5, 0), (.52, .05), (.5, .14), (.44, .2), (.45, .25), (.4, .3)]
    if k == 'p': prof = base + curve([(.33, .36), (.2, .62), (.16, .86)], 8) + [(.27, .9), (.28, .94), (.24, .98), (.15, 1.0)] + [(.25 * math.sin(a), 1.2 - .25 * math.cos(a)) for a in [.65 + i * (math.pi - .65) / 18 for i in range(19)]]
    elif k == 'r': prof = base + curve([(.36, .36), (.28, .7), (.27, 1.05)], 8) + [(.37, 1.12), (.38, 1.18), (.38, 1.46), (.28, 1.46), (.28, 1.36), (0, 1.36)]
    elif k == 'b': prof = base + curve([(.33, .36), (.19, .8), (.15, 1.12)], 8) + [(.28, 1.16), (.29, 1.2), (.16, 1.25)] + curve([(.19, 1.28), (.265, 1.46), (.18, 1.7), (.06, 1.84)], 8) + [(.075 * math.sin(a), 1.9 - .075 * math.cos(a)) for a in [.7 + i * (math.pi - .7) / 10 for i in range(11)]]
    elif k == 'q': prof = base + curve([(.35, .36), (.21, .95), (.16, 1.38)], 8) + [(.3, 1.42), (.31, 1.46), (.18, 1.5)] + curve([(.2, 1.54), (.25, 1.75), (.34, 1.98)], 6) + [(.29, 1.98), (.25, 1.93), (0, 1.97)]
    elif k == 'k': prof = base + curve([(.36, .36), (.22, 1.0), (.18, 1.46)], 8) + [(.32, 1.5), (.33, 1.54), (.2, 1.58)] + curve([(.22, 1.62), (.28, 1.85), (.33, 2.05)], 6) + [(.31, 2.1), (.12, 2.17), (0, 2.18)]
    else: prof = base + [(.34, .34), (.3, .42), (0, .42)]
    return lathe(prof, m, 72, smooth_deg=40)

def piece(k, side='w', x=0, y=0, z=0, rz=0, s=1, m=None, ry=0, rx=0):
    """A classic standing chess piece, king about 2.4 tall at s = 1."""
    m = m or (ivory() if side == 'w' else ebony()); P = [_pc(k, m)]
    if k == 'r':
        for i in range(6): P.append(box(.13, .14, .12, m, .02, x=.33 * math.cos(TAU * i / 6), y=.33 * math.sin(TAU * i / 6), z=1.44, rz=60 * i))
    if k == 'q':
        for i in range(9): P.append(ball(.055, m, .315 * math.cos(TAU * i / 9), .315 * math.sin(TAU * i / 9), 2.0, seg=20))
        P.append(ball(.085, m, 0, 0, 2.05, seg=24))
    if k == 'k': P += [box(.09, .09, .34, m, .02, z=2.14), box(.26, .09, .09, m, .02, z=2.29)]
    if k == 'n':
        R = [[((x_ - 12.4) / 24 * 1.75, (18.4 - y_) / 24 * 1.75) for x_, y_ in r] for r in svg_rings(GLYPHS['n'], .5)][:1]
        h = extrude(R, .36, m, .1, z=.38, rx=90, seg=6); P.append(h)
        P += [ball(.035, brass() if side == 'b' else ebony(), -.14, sy * .175, 1.32, seg=16) for sy in (-1, 1)]
        P.append(tube([(.05, 0, 1.52), (.27, 0, 1.4), (.45, 0, 1.12), (.5, 0, .8), (.48, 0, .5)], .055, m, smooth=True))
    return group(P, x, y, z, rx, ry, rz, s)

def man(k=None, side='w', x=0, y=0, z=0, r=.5, rx=0, ry=0, rz=0, s=1):
    """A piece as the game draws it now: a standing figure in a thin ring that shows its reach. Takes puck()'s arguments."""
    if not k: return puck(k, side, x, y, z, r, rx, ry, rz, s)
    P = [piece(k, side, s=r * 1.5)]
    if rx == 0: P.append(torus(r * .98, r * .035, brass(), z=r * .03))
    return group(P, x, y, z, 0 if rx > 70 else rx * .3, ry, rz * .6 + (0 if side == 'w' or k != 'n' else 180), s)

def board(size=8, m=None, x=0, y=0, z=0, rz=0, rim=None, th=.3):
    """A Squareless board: one smooth felt field in a wooden frame with a brass line. No squares."""
    rim = rim or walnut(); w = size + 1
    P = [box(w, w, th, rim, .08, z=-th), box(size, size, .04, m or bluefelt(), .015, z=-.005)]
    for a in range(4): P.append(box(size + .12, .05, .05, brass(), .012, x=(size / 2 + .05) * math.sin(math.pi / 2 * a), y=(size / 2 + .05) * math.cos(math.pi / 2 * a), z=-.01, rz=90 * a))
    return group(P, x, y, z, 0, 0, rz)

def coin(x=0, y=0, z=0, rx=0, ry=0, rz=0, r=.5, k='k'):
    P = [lathe([(0, 0), (r * .96, 0), (r, r * .04), (r, r * .2), (r * .96, r * .24), (r * .84, r * .24), (r * .8, r * .19), (0, r * .19)], gold(), 96), glyph(k, r * 1.15, r * .1, gold(), r * .02, z=r * .2)]
    P += [box(r * .035, r * .012, r * .15, gold(), 0, x=r * 1.0 * math.cos(TAU * i / 72), y=r * 1.0 * math.sin(TAU * i / 72), z=r * .045, rz=5 * i + 90) for i in range(72)]
    return group(P, x, y, z, rx, ry, rz)

def place(fn, x=0, y=0, z=0, rz=0, s=1, rx=0, ry=0):
    """Put a whole item model somewhere in a scene."""
    old = set(bpy.data.objects); fn(); new = [o for o in bpy.data.objects if o not in old and not o.parent]; return group(new, x, y, z, rx, ry, rz, s)
