# Renders avatars exactly as site/avatar3d.js poses them: meshes rebuilt from three.js's skinned vertices (dumpskin.js),
# with the GLB's own materials. Scene = the battle column (or one avatar) with the given camera.
import bpy, sys, json, math
from mathutils import Vector
A = json.loads(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def T(v): return Vector((v[0], -v[2], v[1]))
def side(s):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=s['glb'])
    imported = [o for o in bpy.data.objects if o not in before]
    mats = {}
    for o in imported:
        for sl in getattr(o, 'material_slots', []):
            if sl.material and sl.material.name not in mats: mats[sl.material.name] = sl.material
    for m in list(mats.values()): m.name = 'S%d_' % id(s) + m.name  # keep this side's materials apart from the next side's
    for o in imported: bpy.data.objects.remove(o, do_unlink=True)
    D = json.load(open(s['dump']))
    yo = bpy.data.objects.new('yaw', None); sc.collection.objects.link(yo); yo.rotation_euler = (0, 0, s['yaw']); yo.location = T(s['pos'])
    for k, m in D.items():
        P = m['pos']; vs = [T((P[3*i], P[3*i+1], P[3*i+2])) for i in range(m['count'])]
        idx = m['idx'] or list(range(m['count'])); fs = [tuple(idx[i:i+3]) for i in range(0, len(idx), 3)]
        me = bpy.data.meshes.new(k); me.from_pydata(vs, [], fs); me.update()
        if m['uv']:
            uvl = me.uv_layers.new()
            for poly in me.polygons:
                for li in poly.loop_indices:
                    vi = me.loops[li].vertex_index; uvl.data[li].uv = (m['uv'][2*vi], 1 - m['uv'][2*vi+1])
        for poly in me.polygons: poly.use_smooth = True
        mat = mats.get(m['mat'])
        if mat is None:
            mat = bpy.data.materials.new(k); mat.use_nodes = True
            c = int(m['color'] or 'cccccc', 16); mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = ((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255, 1)
        me.materials.append(mat)
        ob = bpy.data.objects.new(k, me); sc.collection.objects.link(ob); ob.parent = yo
for s in A['sides']: side(s)
if A.get('floor', True):
    bpy.ops.mesh.primitive_plane_add(size=12); fl = bpy.context.object
    m = bpy.data.materials.new('floor'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.03, 0.04, 0.06, 1); b.inputs['Roughness'].default_value = .55; fl.data.materials.append(m)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(A['fov'])
cam.location = T(A['cam']); cam.rotation_euler = (T(A['look']) - cam.location).to_track_quat('-Z', 'Y').to_euler()
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.04, 0.05, 0.08, 1); w.node_tree.nodes['Background'].inputs[1].default_value = A.get('world', .6)
for s in A['sides']:
    p = s['pos']; L = bpy.data.objects.new('sp', bpy.data.lights.new('sp', 'SPOT')); sc.collection.objects.link(L)
    L.data.energy = 260; L.data.color = (1, .93, .84); L.data.spot_size = math.radians(35); L.data.spot_blend = .6; L.data.shadow_soft_size = .4
    L.location = T((p[0] + .6, 3.2, p[2] + 1.2)); L.rotation_euler = (T((p[0], .45, p[2])) - L.location).to_track_quat('-Z', 'Y').to_euler()
sun = bpy.data.objects.new('rim', bpy.data.lights.new('rim', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 1.6; sun.data.color = (.6, .85, 1); sun.rotation_euler = (-T((-2, 1.5, -2.5))).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = A.get('samples', 24); sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.film_transparent = not A.get('floor', True)
sc.render.resolution_x, sc.render.resolution_y = A['res']
sc.render.filepath = A['out']; bpy.ops.render.render(write_still=True); print('DONE')
