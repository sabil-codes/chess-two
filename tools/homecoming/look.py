# Used by scene.py: skin that light goes into, eyelids that can close, and the two layers the film moves apart (Dec 23).
#   skin(): the players' skin gets subsurface scattering, so faces in moonlight stop looking like painted plaster.
#   lids(sc, rigs, g, h): his and her upper eyelids come down; 0 open, 1 shut. A thin shell of skin over each eyeball, cut at the lid line.
#   layer(sc, mode, people, ground): 'grass' renders the hill with the two of them unseen (their shadows stay, the grass stays pressed flat);
#   'people' renders only the two of them, with the ground as a hole, so grass in front of them cuts them. The film lays people over grass.
import bpy, bmesh, math
from mathutils import Vector

def skin():
    for m in bpy.data.materials:
        if not m.use_nodes or not ('Human.body' in m.name or 'Human.ears' in m.name): continue
        b = m.node_tree.nodes.get('Principled BSDF')
        if not b: continue
        b.inputs['Subsurface Weight'].default_value = .26
        b.inputs['Subsurface Radius'].default_value = (1.0, .42, .26)
        b.inputs['Subsurface Scale'].default_value = .0028
        b.inputs['Roughness'].default_value = .52
        b.inputs['Specular IOR Level'].default_value = .42
        if 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = .06; b.inputs['Coat Roughness'].default_value = .35

def _parts(o):   # the separate pieces of a mesh (two eyeballs), as (centre, radius) in the mesh's own rest space
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); seen = set(); out = []
    for v in bm.verts:
        if v.index in seen: continue
        part, todo = [], [v]
        while todo:
            x = todo.pop()
            if x.index in seen: continue
            seen.add(x.index); part.append(x.co.copy()); todo += [ed.other_vert(x) for ed in x.link_edges]
        if len(part) < 40: continue
        c = sum(part, Vector()) / len(part); out.append((c, max((p - c).length for p in part)))
    bm.free(); return out

def lids(sc, rigs, amounts):
    # the upper lid slides down over the eyeball, as it does: skin near the eye turns about the eye's side axis, the lid's edge most,
    # the brow not at all. Done in rest space on the mesh itself, like the jaw in scene.py
    from mathutils import Matrix
    for rig, k in zip(rigs, amounts):
        if k <= 0: continue
        kids = [o for o in sc.objects if o.parent == rig and o.type == 'MESH']
        eye = [o for o in kids if 'high-poly' in o.name][0]
        body = max([o for o in kids if any(m and 'lips' in m.name for m in o.data.materials)], key=lambda o: len(o.data.vertices))
        lash = [o for o in kids if 'eyelashes' in o.name]
        hb = rig.data.bones['head']; up_a = (hb.matrix_local.to_3x3() @ Vector((0, 1, 0))).normalized(); mid_a = (hb.head_local + hb.tail_local) / 2
        for ob in [body] + lash:
            toL = ob.matrix_world.inverted() @ eye.matrix_world; toA = rig.matrix_world.inverted() @ ob.matrix_world; fromA = toA.inverted()
            eyes = [(toL @ c, r) for c, r in _parts(eye)]
            up = (fromA.to_3x3() @ up_a).normalized(); mid = fromA @ mid_a
            ec = sum((c for c, r in eyes), Vector()) / len(eyes); fwd = ec - mid; fwd = (fwd - up * fwd.dot(up)).normalized(); side = up.cross(fwd).normalized()
            for v in ob.data.vertices:
                for c, r in eyes:
                    d = v.co - c; dist = d.length
                    if dist > r * 1.55 or d.dot(fwd) < r * .05 or d.dot(up) < -r * .15: continue
                    w = max(0., min(1., (r * 1.55 - dist) / (r * .42))); w = w * w * (3 - 2 * w)
                    if ob in lash: w = 1. if d.dot(up) > 0 else 0.
                    th = .95 * k * w   # radians: about how far the lid has to travel to meet the lower one
                    R = Matrix.Rotation(th, 3, side); d2 = R @ d
                    if d2.length < r * 1.012: d2 = d2.normalized() * r * 1.012
                    v.co = c + d2; break
            ob.data.update()

def layer(mode, people, ground):
    if mode == 'grass':
        for o in people:
            if o.type in ('MESH', 'CURVE'): o.visible_camera = False; o.visible_glossy = False; o.visible_transmission = False
    elif mode == 'people':
        for o in ground: o.is_holdout = True

# ---------------- second pass (Dec 23): faces you can believe in moonlight
def faces():
    # pores and fine unevenness on the skin (bump), a little colour that is not the same everywhere, wet eyes, lips with a sheen
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
        if not b: continue
        if 'Human.body' in m.name or 'Human.ears' in m.name or 'Human.lips' in m.name:
            tc = nt.nodes.new('ShaderNodeTexCoord')
            n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 900; n1.inputs['Detail'].default_value = 3; nt.links.new(tc.outputs['Object'], n1.inputs['Vector'])
            n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 60; n2.inputs['Detail'].default_value = 4; nt.links.new(tc.outputs['Object'], n2.inputs['Vector'])
            bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = .18; bm.inputs['Distance'].default_value = .0004; nt.links.new(n1.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
            src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
            if src:
                mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = .22
                ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (1, .80, .78, 1); ramp.color_ramp.elements[1].color = (.98, .96, .93, 1)
                nt.links.new(n2.outputs['Fac'], ramp.inputs[0]); nt.links.new(src, mx.inputs['A']); nt.links.new(ramp.outputs[0], mx.inputs['B']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
            rv = nt.nodes.new('ShaderNodeMath'); rv.operation = 'MULTIPLY_ADD'; rv.inputs[1].default_value = .18; rv.inputs[2].default_value = .40; nt.links.new(n2.outputs['Fac'], rv.inputs[0]); nt.links.new(rv.outputs[0], b.inputs['Roughness'])
            b.inputs['Specular IOR Level'].default_value = .5
            if 'Human.lips' in m.name: b.inputs['Coat Weight'].default_value = .35; b.inputs['Coat Roughness'].default_value = .18
        if 'high-poly' in m.name:   # the eye: a clear wet cornea over the iris
            b.inputs['Roughness'].default_value = .25; b.inputs['Coat Weight'].default_value = 1.0; b.inputs['Coat Roughness'].default_value = .02; b.inputs['Coat IOR'].default_value = 1.376

def hair(sc, rig, color=(.035, .022, .014), key='short02', toward=None, count=9000, length=(.028, .02)):
    # his short hair: strands that grow out of the moulded cap, combed back and a little to the side, instead of the cap itself
    import numpy as np
    cap = [o for o in sc.objects if o.parent == rig and o.type == 'MESH' and key in o.name]
    if not cap: return
    cap = cap[0]; dg = bpy.context.evaluated_depsgraph_get(); e = cap.evaluated_get(dg); me = e.to_mesh(); M = cap.matrix_world
    hb = rig.pose.bones['head']; Mh = rig.matrix_world @ hb.matrix; up = (Mh.to_3x3() @ Vector((0, 1, 0))).normalized(); fwd = (Mh.to_3x3() @ Vector((0, 0, 1))).normalized(); side = up.cross(fwd).normalized()
    ctr = rig.matrix_world @ ((hb.head + hb.tail) / 2)
    tris = []
    for p in me.polygons:
        vs = [M @ me.vertices[i].co for i in p.vertices]; n = (M.to_3x3() @ p.normal).normalized()
        for k in range(1, len(vs) - 1): tris.append((vs[0], vs[k], vs[k + 1], n))
    e.to_mesh_clear()
    area = np.array([((b - a).cross(c - a)).length / 2 for a, b, c, n in tris]); cum = np.cumsum(area) / area.sum(); rng = np.random.default_rng(11)
    cu = bpy.data.curves.new('hair_' + key, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .00045; cu.bevel_resolution = 0; cu.resolution_u = 3
    for _ in range(count):
        i = int(np.searchsorted(cum, rng.uniform())); a, b, c, n = tris[min(i, len(tris) - 1)]; u, v = rng.uniform(), rng.uniform()
        if u + v > 1: u, v = 1 - u, 1 - v
        s = a + (b - a) * u + (c - a) * v; rel = s - ctr; front = rel.dot(fwd)
        comb = (-fwd * .8 + side * .35 - up * .15).normalized() if toward is None else (toward - s).normalized()   # his: back over the crown, a part on one side; hers: up into the knot
        L = length[0] + length[1] * rng.uniform() + (.012 * max(0, front / .1) if toward is None else 0); P = [s - n * .0015]; d = (n * .55 + comb * .45).normalized()
        for j in range(1, 5):
            d = (d + comb * .35 - n * .08 * j + Vector(rng.normal(0, .06, 3))).normalized(); P.append(P[-1] + d * L / 4)
        sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(P) - 1)
        for k, (q, p_) in enumerate(zip(sp.bezier_points, P)): q.co = p_; q.handle_left_type = q.handle_right_type = 'AUTO'; q.radius = 1 - .7 * k / (len(P) - 1)
    ob = bpy.data.objects.new('hair_' + key, cu); sc.collection.objects.link(ob)
    m = bpy.data.materials.new('hair_' + key); m.use_nodes = True; nt = m.node_tree; hb2 = nt.nodes.new('ShaderNodeBsdfHairPrincipled'); hb2.parametrization = 'COLOR'; hb2.inputs['Color'].default_value = (*color, 1); hb2.inputs['Roughness'].default_value = .32
    nt.links.new(hb2.outputs[0], nt.nodes['Material Output'].inputs[0]); cu.materials.append(m)
    for mm in cap.data.materials: 
        if mm and mm.node_tree: bb = mm.node_tree.nodes.get('Principled BSDF'); bb and setattr(bb.inputs['Base Color'], 'default_value', (*color, 1))
    return ob

def rim(sc, shot):
    # moonlight from behind them as well: a cool edge on faces, hair and grass tips, the way night is filmed
    L = dict(wide=(-4, 8, 4), behind=(3, -12, 4), pano=(6, 2, 3), side=(-2.5, 3, 1.2), near=(2.5, 3, 1.4))[shot]
    d = bpy.data.lights.new('rim', 'SUN'); d.angle = math.radians(2); d.color = (.62, .76, 1); d.energy = dict(side=3.2, near=3.2).get(shot, 1.6)
    o = bpy.data.objects.new('rim', d); sc.collection.objects.link(o); o.rotation_euler = (Vector((0, 0, 0)) - Vector(L)).to_track_quat('-Z', 'Y').to_euler()
