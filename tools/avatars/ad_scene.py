# The first Squareless Chess ad, as stills: two people at a normal board; one pushes a pawn halfway between two
# squares ("Well... what about this?"), they squint at each other, a pause, then the squares melt away.
import bpy, sys, json, math, os
from mathutils import Vector, Matrix, Euler
A=json.loads(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def append(path):
    with bpy.data.libraries.load(path) as (src, dst): dst.objects=list(src.objects)
    objs=[o for o in dst.objects if o]
    for o in objs: sc.collection.objects.link(o)
    rig=[o for o in objs if o.type=='ARMATURE'][0]; body=[o for o in objs if o.type=='MESH' and o.data.shape_keys and len(o.data.vertices)>10000][0]
    eyes=[o for o in objs if 'high-poly' in o.name][0]
    return rig, body, eyes, objs
rA,bA,eA,oA=append('/home/claude/mh/randA.blend')
rB,bB,eB,oB=append('/home/claude/mh/randB.blend')
def keys(body, vals):
    kb=body.data.shape_keys.key_blocks
    for k in kb:
        for name,v in vals.items():
            if name in k.name and k.name.endswith(name.split('/')[-1]) and 'expression' in k.name or k.name==name: pass
    # expression unit keys are named after their file; match on the unit name
    for name,v in vals.items():
        hit=[k for k in kb if k.name.endswith(name) or k.name.split('/')[-1].startswith(name)]
        for k in hit: k.value=v
def place(rig, y, yaw):
    rig.rotation_euler=(0,0,yaw); rig.location=(0,y,0); bpy.context.view_layer.update()
    pz=(rig.matrix_world@rig.pose.bones['pelvis'].head).z
    rig.location.z+=0.50-pz; bpy.context.view_layer.update()
place(rA,-0.66,math.pi); place(rB,0.66,0)
# ---- table, board, pieces ----
def mat(name,col,rough=.5,metal=0.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=list(col)+[1]; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; return m
wood=mat('wood',(.32,.19,.09),.45); dark=mat('darkwood',(.12,.07,.04),.5)
TOP=0.74
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,TOP-0.02)); t=bpy.context.object; t.scale=(1.0,0.78,0.04); t.data.materials.append(wood)
for sx in (-1,1):
    for sy in (-1,1):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(sx*.44,sy*.33,(TOP-.04)/2)); l=bpy.context.object; l.scale=(.05,.05,TOP-.04); l.data.materials.append(dark)
for y,yaw in ((-0.72,0),(0.72,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,y,0.24)); c=bpy.context.object; c.scale=(.46,.42,.48); c.data.materials.append(dark)
SQ=0.058; BW=SQ*8
img=bpy.data.images.new('board',512,512)
import numpy as np
px=np.zeros((512,512,4),dtype=np.float32)
for i in range(8):
    for j in range(8):
        c=(.93,.86,.70) if (i+j)%2==0 else (.33,.47,.30)
        px[i*64:(i+1)*64,j*64:(j+1)*64,:3]=c; px[...,3]=1
img.pixels[:]=px.ravel(); img.pack()
bm=bpy.data.materials.new('board'); bm.use_nodes=True; nt=bm.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.35
tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=img; tx.interpolation='Closest'
plain=nt.nodes.new('ShaderNodeRGB'); plain.outputs[0].default_value=(.12,.30,.24,1)
mix=nt.nodes.new('ShaderNodeMix'); mix.data_type='RGBA'; mix.inputs['Factor'].default_value=0.0
nt.links.new(tx.outputs['Color'],mix.inputs[6]); nt.links.new(plain.outputs[0],mix.inputs[7]); nt.links.new(mix.outputs[2],b.inputs['Base Color'])
bpy.ops.mesh.primitive_plane_add(size=BW,location=(0,0,TOP+.006)); board=bpy.context.object; board.data.materials.append(bm)
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,TOP-.002)); fr=bpy.context.object; fr.scale=(BW+.04,BW+.04,.01); fr.data.materials.append(dark)
ivory=mat('ivory',(.92,.88,.78),.3); ebony=mat('ebony',(.04,.035,.03),.25)
def lathe(profile, loc, m, name):
    import bmesh
    me=bpy.data.meshes.new(name); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    bmx=bmesh.new(); vs=[bmx.verts.new((r,0,z)) for r,z in profile]
    for i in range(len(vs)-1): bmx.edges.new((vs[i],vs[i+1]))
    bmesh.ops.spin(bmx,geom=bmx.verts[:]+bmx.edges[:],cent=(0,0,0),axis=(0,0,1),angle=2*math.pi,steps=28,use_merge=True)
    bmx.to_mesh(me); bmx.free()
    for p in me.polygons: p.use_smooth=True
    o.location=loc; o.data.materials.append(m); return o
U=SQ
P={'p':[(.30,0),(.30,.08),(.22,.12),(.12,.18),(.10,.42),(.16,.48),(.18,.58),(.12,.66),(0,.70)],
   'r':[(.34,0),(.34,.1),(.24,.16),(.22,.62),(.30,.66),(.30,.84),(0,.84)],
   'b':[(.32,0),(.32,.1),(.22,.16),(.13,.55),(.2,.6),(.14,.66),(.18,.82),(.08,.98),(0,1.04)],
   'q':[(.36,0),(.36,.1),(.25,.16),(.14,.75),(.24,.82),(.2,.9),(.26,1.04),(0,1.06)],
   'k':[(.36,0),(.36,.1),(.25,.16),(.15,.8),(.24,.86),(.2,.98),(.08,1.04),(.04,1.12),(0,1.14)],
   'n':[(.33,0),(.33,.1),(.23,.16),(.18,.4),(0,.4)]}
def piece(kind, side, file, rank, dx=0, dy=0):
    x=(file-3.5)*SQ+dx*SQ; y=(rank-3.5)*SQ+dy*SQ
    m=ivory if side=='w' else ebony
    o=lathe([(r*U,z*U) for r,z in P[kind]],(x,y,TOP+.007),m,kind+side)
    if kind=='n':
        bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y+(.05*U if side=='b' else -.05*U),TOP+.007+.62*U)); h=bpy.context.object
        h.scale=(.22*U,.5*U,.42*U); h.rotation_euler=(math.radians(-25 if side=='w' else 25),0,0); h.data.materials.append(m)
        bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y+(-.12*U if side=='w' else .12*U),TOP+.007+.74*U)); s2=bpy.context.object; s2.scale=(.2*U,.45*U,.2*U); s2.data.materials.append(m)
    return o
back='rnbqkbnr'
pieces={}
for f in range(8):
    piece(back[f],'w',f,0); piece(back[f],'b',f,7)
    if f!=4: piece('p','w',f,1)
    if f not in (3,): piece('p','b',f,6)
piece('p','b',3,4)              # black has played d5
pieces['push']=piece('p','w',4,3,0,0.5)   # white's e-pawn: halfway between e4 and e5
# ---- people: hands, faces ----
def ik(rig, side, target, pole):
    t=bpy.data.objects.new('ikt',None); sc.collection.objects.link(t); t.location=target
    p=bpy.data.objects.new('ikp',None); sc.collection.objects.link(p); p.location=pole
    k=rig.pose.bones['lowerarm_'+side].constraints.new('IK'); k.target=t; k.pole_target=p; k.chain_count=2; k.pole_angle=math.radians(-90)
    return t
pushpos=pieces['push'].location.copy()
handA=ik(rA,'r',pushpos+Vector((0.0,-0.06,0.06)),Vector((0.45,-0.8,0.5)))
ik(rA,'l',Vector((-0.28,-0.36,TOP+.03)),Vector((-0.6,-0.9,0.5)))
ik(rB,'r',Vector((-0.26,0.36,TOP+.03)),Vector((-0.6,0.9,0.5)))
ik(rB,'l',Vector((0.26,0.36,TOP+.03)),Vector((0.6,0.9,0.5)))
for rig,yaw in ((rA,0),(rB,0)):
    rig.pose.bones['head'].rotation_mode='XYZ'; rig.pose.bones['head'].rotation_euler=(math.radians(18),0,0)
bpy.context.view_layer.update()
# ---- world, light, render ----
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=A.get('samples',48); sc.cycles.use_denoising=True
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Punchy'; sc.view_settings.exposure=-0.3
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True
bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(.05,.09,.08,1); bg.inputs[1].default_value=1.0
bpy.ops.mesh.primitive_plane_add(size=30,location=(0,0,0)); fl=bpy.context.object; fl.data.materials.append(mat('floor',(.08,.07,.06),.8))
def light(loc,energy,size,col=(1,1,1)):
    l=bpy.data.lights.new('l','AREA'); l.energy=energy; l.size=size; l.color=col
    o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector((0,0,1.0))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
light((1.6,-1.2,2.4),420,2.5,(1,.92,.8)); light((-2,1.5,2.0),260,3,(.75,.85,1)); light((0,0,2.6),180,1.2,(1,.95,.85))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
sc.render.resolution_x, sc.render.resolution_y = A.get('res',[1280,720])
def eyes_c(e):
    dg=bpy.context.evaluated_depsgraph_get(); ee=e.evaluated_get(dg); m=ee.to_mesh(); ps=[ee.matrix_world@v.co for v in m.vertices]; ee.to_mesh_clear(); return sum(ps,Vector())/len(ps)
def shoot(name, loc, tgt, lens=35, dof=None):
    cam.lens=lens; co.location=loc; co.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    cam.dof.use_dof=dof is not None
    if dof: cam.dof.focus_distance=(Vector(tgt)-Vector(loc)).length; cam.dof.aperture_fstop=dof
    sc.render.filepath=os.path.join(A['outdir'],name+'.png'); bpy.ops.render.render(write_still=True)
os.makedirs(A['outdir'],exist_ok=True)
SH=A.get('shots',['wide','push','say','squintB','squintA','melt'])
cA=eyes_c(eA); cB=eyes_c(eB)
if 'wide' in SH:
    keys(bA,{'mouth-corner-puller':0.2}); shoot('1-wide',(1.55,-1.25,1.45),(0,0,0.95),32)
if 'push' in SH:
    shoot('2-push',(0.36,-0.05,TOP+0.16),pushpos+Vector((0,0.0,0.02)),50,4.0)
if 'say' in SH:
    keys(bA,{'mouth-open':0.16,'eyebrows-left-down':0.0,'mouth-corner-puller':0.35})
    shoot('3-say',cA+Vector((0.25,0.8,0.02)),cA+Vector((0,0,-0.04)),60,2.4)
if 'squintB' in SH:
    keys(bB,{'eye-left-slit':0.33,'eye-right-slit':0.33,'eyebrows-left-down':0.9,'eyebrows-right-down':0.9,'mouth-compression':0.5})
    shoot('4-squintB',cB+Vector((-0.15,-0.8,0.04)),cB+Vector((0,0,-0.03)),75,2.4)
if 'squintA' in SH:
    keys(bA,{'mouth-open':0.0,'mouth-corner-puller':0.0,'eye-left-slit':0.33,'eye-right-slit':0.33,'eyebrows-left-down':0.9,'eyebrows-right-down':0.9,'mouth-compression':0.5})
    shoot('5-squintA',cA+Vector((0.15,0.8,0.04)),cA+Vector((0,0,-0.03)),75,2.4)
if 'melt' in SH:
    mix.inputs['Factor'].default_value=0.92
    shoot('6-melt',(0.62,0.0,TOP+0.5),(0,0,TOP),38)
print('done')
