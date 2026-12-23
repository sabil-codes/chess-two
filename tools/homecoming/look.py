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
