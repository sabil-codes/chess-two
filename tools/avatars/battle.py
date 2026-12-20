# Offline preview of the battle column (same numbers as site/avatar3d.js createBattle): two models, camera, floor.
import bpy, sys, json, math
from mathutils import Vector
A = json.loads(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def T(v): return Vector((v[0], -v[2], v[1]))  # three.js -> Blender
def place(glb, pos, yaw):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glb)
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    mn = Vector((1e9,)*3); mx = Vector((-1e9,)*3)
    for o in new:
        if o.type != 'MESH': continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    k = .95 / (mx.z - mn.z)
    piv = bpy.data.objects.new('piv', None); sc.collection.objects.link(piv)
    for o in new:
        if o.parent is None: o.parent = piv
    piv.scale = (k,)*3; piv.location = (-(mn.x+mx.x)/2*k, -(mn.y+mx.y)/2*k, -mn.z*k)
    yawo = bpy.data.objects.new('yaw', None); sc.collection.objects.link(yawo)
    piv.parent = yawo; yawo.rotation_euler = (0, 0, yaw); yawo.location = T(pos)
for s in A['sides']: place(s['glb'], s['pos'], s['yaw'])
# floor
bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0)); fl = bpy.context.object
m = bpy.data.materials.new('floor'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = A.get('floor', (0.09, 0.12, 0.18, 1)); b.inputs['Roughness'].default_value = .55
fl.data.materials.append(m)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(A['fov'])
cam.location = T(A['cam']); d = T(A['look']) - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.04, 0.05, 0.08, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
def spot(name, pos, target, power, col=(1, .96, .9), size=35):
    L = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SPOT')); sc.collection.objects.link(L)
    L.data.energy = power; L.data.color = col; L.data.spot_size = math.radians(size); L.data.spot_blend = .6; L.data.shadow_soft_size = .4
    L.location = T(pos); L.rotation_euler = (T(target) - L.location).to_track_quat('-Z', 'Y').to_euler()
for s in A['sides']:
    p = s['pos']; spot('sp', (p[0] + .6, 3.2, p[2] + 1.2), (p[0], .45, p[2]), 260)
sun = bpy.data.objects.new('rim', bpy.data.lights.new('rim', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 1.6; sun.data.color = (.6, .85, 1); sun.rotation_euler = (-T((-2, 1.5, -2.5))).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 32; sc.cycles.use_denoising = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.resolution_x, sc.render.resolution_y = A['res']
sc.render.filepath = A['out']; bpy.ops.render.render(write_still=True); print('DONE')
