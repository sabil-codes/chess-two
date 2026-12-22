# Builds the two people for the homecoming scene, lying on their backs on a slope: tuxedo, dress, sneakers.
# From the repo's own CC0 MakeHuman models (site/avatars3d at commit 5005bae-era, uncompressed). figures.py couple.blend, and figures.py couple2.blend rest for the later shot.
import bpy, sys, math, os
import numpy as np
from mathutils import Vector, Matrix, Euler
WORK=os.environ.get('HC_WORK','.')+'/'; GLB=WORK+'glb/'; TURN='turn' in sys.argv; OUT=sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def load(n):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=GLB+n+'.glb')
    d={}
    for o in set(bpy.data.objects)-before:
        k=o.name.split('.')
        base=k[0] if len(k)<2 or k[1].isdigit() else k[1]
        if o.type=='ARMATURE': base='rig'
        if base in('Icosphere','Cylinder','Sphere','Torus'): bpy.data.objects.remove(o); continue
        d[base]=o
    return d
def act(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
def cut(o,groups,keep):   # keep (or drop) the vertices that belong mostly to these bones
    ids={g.index for g in o.vertex_groups if g.name in groups}
    import bmesh
    bm=bmesh.new(); bm.from_mesh(o.data); L=bm.verts.layers.deform.active; kill=[]
    for v in bm.verts:
        w=sum(x for k,x in v[L].items() if k in ids); hit=w>.5
        if hit!=keep: kill.append(v)
    bmesh.ops.delete(bm,geom=kill,context='VERTS'); bm.to_mesh(o.data); bm.free()
him=load('danny'); hm=load('normie_m')
R=him['rig']; R2=hm['rig']
off=(R.matrix_world@R.data.bones['neck_01'].head_local)-(R2.matrix_world@R2.data.bones['neck_01'].head_local)
for k in('short02','eyebrow007','high-poly','eyelashes01'): bpy.data.objects.remove(him.pop(k))
HEAD=['head','neck_01']
fingers=[g.name for g in him['Human'].vertex_groups if any(s in g.name for s in('hand','index','middle','ring','pinky','thumb','lowerarm'))]
cut(him['Human'],fingers,True)
import bmesh
def drop_below(o,z):   # local z up in rest space
    bm=bmesh.new(); bm.from_mesh(o.data); M=o.matrix_world
    kill=[v for v in bm.verts if (M@v.co).z<z or abs((M@v.co).x)>.2]; bmesh.ops.delete(bm,geom=kill,context='VERTS'); bm.to_mesh(o.data); bm.free()
drop_below(hm['Human'],1.36)
for k in('Human','short02','eyebrow001','high-poly','eyelashes01'):
    o=hm[k]; M=o.matrix_world.copy(); o.parent=None; o.matrix_world=Matrix.Translation(off)@M
    act(o); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    o.parent=R; o.matrix_parent_inverse=R.matrix_world.inverted()
    for m in o.modifiers:
        if m.type=='ARMATURE': m.object=R
    him['h_'+k]=o
for k in('male_casualsuit06','shoes05','rig'): bpy.data.objects.remove(hm[k])
her=load('normie_f'); F=her['rig']
# ---- materials
def mat(o,name,base,rough=.6,sheen=0,tex=None,spec=.5):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*base,1); b.inputs['Roughness'].default_value=rough; b.inputs['Sheen Weight'].default_value=sheen; b.inputs['Specular IOR Level'].default_value=spec
    if tex:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=tex; nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
    if o: o.data.materials.clear(); o.data.materials.append(m)
    return m
from PIL import Image
src=np.asarray(Image.open(WORK+'tex_2189_Human_male_elegantsuit01_148515903.png').convert('RGB')).astype(float)/255
H,W=src.shape[:2]; bright=src[...,2]
yy,xx=np.mgrid[0:H,0:W]; tie=(xx>.33*W)&(xx<.5*W)&(yy<.19*H); poly=Image.new('L',(W,H)); __import__('PIL.ImageDraw',fromlist=['x']).Draw(poly).polygon([(300+x/3,y/3) for x,y in((165,45),(255,45),(350,165),(570,150),(612,190),(598,240),(385,385),(310,470),(222,565),(196,560),(214,400))],fill=255); poly=np.asarray(poly)>0
shirt=(bright>.36)|poly
lum=src.mean(-1,keepdims=True); tux=np.repeat(.012+lum*.16,3,-1)*np.array([.95,.98,1.12]); white=np.array([.86,.87,.9])
out=np.where(shirt[...,None],white*np.where(poly,.96,.75+.25*np.clip(bright/.6,0,1))[...,None],tux)
Image.fromarray((np.clip(out,0,1)**(1/1.6)*255).astype('uint8')).save(os.path.abspath(WORK+'tux.png'))
mat(him['male_elegantsuit01'],'tux',(0,0,0),.62,.25,bpy.data.images.load(os.path.abspath(WORK+'tux.png')),.35)
for o in(him['shoes04'],): mat(o,'shoe',(.012,.012,.014),.22)
# ---- the dress: the bodice is the top she already wears, the skirt is new cloth from the waist
def split(o,test,name):
    n=o.copy(); n.data=o.data.copy(); sc.collection.objects.link(n); n.name=name
    for ob,keep in((n,True),(o,False)):
        bm=bmesh.new(); bm.from_mesh(ob.data); uv=bm.loops.layers.uv.active
        kill=[f for f in bm.faces if test(sum((l[uv].uv for l in f.loops),Vector((0,0)))/len(f.loops))!=keep]
        bmesh.ops.delete(bm,geom=kill,context='FACES'); bm.to_mesh(ob.data); bm.free()
    return n
suit=her['female_casualsuit01']
top=split(suit,lambda u:(u.y>.572) or (u.x>.715 and u.y<.435),'bodice')
DRESS=(.62,.66,.78)
dm=mat(top,'dress',DRESS,.42,.5)
mat(suit,'legs',(.42,.29,.24),.55)

bm=bmesh.new(); bm.from_mesh(top.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0012); bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=9); bm.to_mesh(top.data); bm.free()
her['bodice']=top; her['legs']=suit
sm=top.modifiers.new('sub','SUBSURF'); sm.render_levels=1; sm.levels=0
mat(her['shoes05'],'sneaker',(.42,.43,.47),.6)
# ---- poses. everything lies in a frame where +y is up the slope (heads), z is away from the ground
def lay(rig,x,y,z=.0):
    e=bpy.data.objects.new('lay_'+rig.name,None); sc.collection.objects.link(e)
    e.rotation_euler=(math.radians(-90),0,0); e.location=(x,y,z); bpy.context.view_layer.update()
    rig.parent=e; rig.matrix_parent_inverse=Matrix.Identity(4); return e
def rot(rig,b,x=0,y=0,z=0):
    p=rig.pose.bones[b]; p.rotation_mode='XYZ'; p.rotation_euler=Euler([math.radians(a) for a in(x,y,z)],'XYZ')
def ik(rig,side,target,pole,limb='lowerarm',pa=-90):
    t=bpy.data.objects.new('t',None); p=bpy.data.objects.new('p',None); sc.collection.objects.link(t); sc.collection.objects.link(p); t.location=target; p.location=pole
    c=rig.pose.bones[f'{limb}_{side}'].constraints.new('IK'); c.target=t; c.pole_target=p; c.chain_count=2; c.pole_angle=math.radians(pa); return c
HX,FX=-.37,.37
lay(R,HX,-1.70,.095); lay(F,FX,-1.56,.085)
# him: one hand behind his head, the other on his stomach, one knee up
ik(R,'r',(HX-.1,.17,.03),(HX-.9,.25,.02)); ik(R,'l',(HX+.02,-.55,.33),(HX+.55,-.35,.12))
if 'rest' in sys.argv:   # later in the evening his arm has come down
    R.pose.bones['lowerarm_r'].constraints[0].target.location=(HX-.235,-.72,.075); R.pose.bones['lowerarm_r'].constraints[0].pole_target.location=(HX-.8,-.35,-.05)
rot(R,'thigh_r',x=-46,z=3); rot(R,'calf_r',x=82); rot(R,'thigh_l',x=-3,z=6); rot(R,'foot_l',x=18,z=0); rot(R,'foot_r',x=-24); rot(R,'calf_l',x=8)
rot(R,'neck_01',x=2,y=0); rot(R,'head',x=-1,y=0,z=0)
for s in'lr':
    for f in('index','middle','ring','pinky'):
        for j in'123': rot(R,f'{f}_0{j}_{s}',x=12); 
# her: hands together on her stomach, knees softly bent under the skirt, ankles close
ik(F,'l',(FX+.075,-.52,.29),(FX+.6,-.3,.03)); ik(F,'r',(FX-.075,-.54,.30),(FX-.6,-.3,.03))
rot(F,'thigh_l',x=-14,z=8); rot(F,'calf_l',x=26); rot(F,'thigh_r',x=-6,z=-7); rot(F,'calf_r',x=12); rot(F,'foot_l',x=20); rot(F,'foot_r',x=22)
rot(F,'neck_01',x=2,y=0); rot(F,'head',x=-1,y=0,z=0)
if TURN: rot(F,'neck_01',x=3,y=-22); rot(F,'head',x=2,y=-36,z=0)
bpy.context.view_layer.update()
# softer brows: the inner ends lifted
for o in(him['h_eyebrow001'],her['eyebrow010']):
    for v in o.data.vertices:
        k=max(0,1-abs((o.matrix_basis@v.co).x)/.05) if False else max(0,1-abs(v.co.x)/.05)
        zz=2 if abs(o.data.vertices[0].co.z)>1 else 1
        v.co[zz]+=.005*k*(1 if zz==2 else 1)
def world_mesh(o):
    dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); m=bpy.data.meshes.new_from_object(e,depsgraph=dg); m.transform(o.matrix_world); return m
def frozen(o,name):
    n=bpy.data.objects.new(name,world_mesh(o)); sc.collection.objects.link(n); return n
# bow tie, at the collar
neck=R.matrix_world@R.pose.bones['neck_01'].head
def blob(loc,scale,ry=0,name='bow'):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); b=bpy.context.object; b.scale=scale; b.rotation_euler=(0,0,ry); b.name=name
    s_=b.modifiers.new('s','SUBSURF'); s_.levels=s_.render_levels=3; mat(b,'bow',(.01,.01,.012),.3,.2); return b
BX,BY,BZ=BOW=(neck.x,neck.y-.052,neck.z+.093)
for sd in(-1,1):
    b=blob((BX+sd*.036,BY,BZ),(.062,.05,.026))
    for v in b.data.vertices:
        if v.co.x*sd<0: v.co.y*=.42; v.co.z*=.7
blob((BX,BY,BZ+.004),(.026,.03,.03))
# ---- her hair, loose on the grass: the tied tail goes, strands fan out from the crown
pt=her['ponytail01']; hd=F.matrix_world@F.pose.bones['head'].head
bm=bmesh.new(); bm.from_mesh(pt.data); MM=pt.matrix_world; RI=(F.matrix_world.inverted()); vs=[v for v in bm.verts if (RI@(MM@v.co)).y>.088 or (RI@(MM@v.co)).z<1.44]
print('CAP',len(bm.verts),len(vs)); bmesh.ops.delete(bm,geom=vs,context='VERTS'); bm.to_mesh(pt.data); bm.free()
rng=np.random.default_rng(5); cu=bpy.data.curves.new('strands','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0006; cu.bevel_resolution=0; cu.resolution_u=4
# her hair is up, the way you would wear it that night: a loose knot at the crown, a few strands that got away
B=Vector((hd.x+.004,hd.y+.146,hd.z+.012)); RB=.043
def strand(P,r0=1,r1=.5):
    sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(P)-1)
    for k,(q,p_) in enumerate(zip(sp.bezier_points,P)): q.co=p_; q.handle_left_type=q.handle_right_type='AUTO'; q.radius=r0+(r1-r0)*k/(len(P)-1)
for i in range(1500):      # wound round and round
    ax=Vector((rng.normal(.1,.33),1,rng.normal(.25,.33))).normalized(); u=ax.orthogonal().normalized(); v=ax.cross(u); a0=rng.uniform(0,6.28); off=rng.normal(0,.42); rr=RB*(1+rng.normal(0,.05))*math.sqrt(max(.12,1-min(.9,off*off))); P=[]
    for j in range(8):
        a=a0+j*.52; k=rr*(1+.06*math.sin(a*2+i)); P.append(B+ax*(off*RB*.78)+u*(k*math.cos(a))+v*(k*math.sin(a)))
    strand(P,1,.7)
for i in range(420):       # from the head into the knot
    a=rng.uniform(0,6.28); r=.062+rng.normal(0,.004); s0=Vector((hd.x+math.cos(a)*r,hd.y+.090,hd.z+.018+math.sin(a)*r*.95)); e=B+Vector((math.cos(a+.9)*.030,-.012,math.sin(a+.9)*.030)); m_=(s0+e)/2+Vector((math.cos(a),.2,math.sin(a)))*.010; strand([s0,m_,e],1,.8)
for i in range(12):        # and the ones that got away, falling to the grass
    g=i%4; a=(-1.45,1.4,-1.3,1.55)[g]+rng.normal(0,.05); s0=Vector((hd.x+math.sin(a)*.070,hd.y+.045+.012*(g>1)+rng.normal(0,.004),hd.z-.005+rng.normal(0,.004))); L=rng.uniform(.05,.12); P=[s0]
    for j in range(1,6):
        t=j/5; P.append(Vector((s0.x+math.sin(a)*(.022*t+.010*math.sin(t*5+g))+rng.normal(0,.0008),s0.y+(.02+.03*g/5)*t+.008*math.sin(t*6+g*2),max(.03,s0.z-L*t**1.4))))
    strand(P,.9,.25)
so=bpy.data.objects.new('strands',cu); sc.collection.objects.link(so); mat(so,'strand',(.04,.02,.012),.4)
nt=so.data.materials[0].node_tree; hb=nt.nodes.new('ShaderNodeBsdfHairPrincipled'); hb.parametrization='COLOR'; hb.inputs['Color'].default_value=(.045,.023,.014,1); hb.inputs['Roughness'].default_value=.36; nt.links.new(hb.outputs[0],nt.nodes['Material Output'].inputs[0])
bpy.ops.mesh.primitive_uv_sphere_add(radius=RB*.93,location=B,segments=32,ring_count=16); kn=bpy.context.object; kn.name='knot'; mat(kn,'knot',(.018,.010,.007),.6)
# ---- the skirt: real cloth dropped over her legs, then frozen
coll=[]
for o in(her['legs'],her['shoes05'],top): 
    f=frozen(o,'c_'+o.name); coll.append(f); f.modifiers.new('c','COLLISION'); f.collision.thickness_outer=.008; f.collision.cloth_friction=8
bpy.ops.mesh.primitive_plane_add(size=6,location=(0,-1,.035)); g=bpy.context.object; g.name='c_ground'; g.modifiers.new('c','COLLISION'); g.collision.thickness_outer=.006; g.collision.cloth_friction=20; coll.append(g)
NU,NV=150,64; wy=-.60; cz=.155
V=[];Fc=[]
for j in range(NV+1):
    t=j/NV
    for i in range(NU):
        a=2*np.pi*i/NU; rx=.158+.30*t**.8; rz=.125+.07*t; fold=1+.15*t**.5*np.sin(a*14)+.07*t*np.sin(a*5+1)
        V.append((FX+.015*t+rx*fold*np.sin(a),wy-.97*t+.02*np.sin(a*3)*t,max(.055,cz+.02*t+rz*fold*np.cos(a)+.10*np.sin(np.pi*min(1,t*1.15)))))
for j in range(NV):
    for i in range(NU): a=j*NU+i; b=j*NU+(i+1)%NU; Fc.append((a,a+NU,b+NU,b))
me=bpy.data.meshes.new('skirt'); me.from_pydata(V,[],Fc); sk=bpy.data.objects.new('skirt',me); sc.collection.objects.link(sk); sk.data.materials.append(dm)
vg=sk.vertex_groups.new(name='pin'); vg.add(list(range(NU*2)),1,'REPLACE')
c=sk.modifiers.new('cloth','CLOTH'); cs=c.settings; cs.quality=7; cs.mass=.22; cs.vertex_group_mass='pin'; cs.tension_stiffness=18; cs.compression_stiffness=14; cs.shear_stiffness=6; cs.bending_stiffness=.05; cs.air_damping=1.5
c.collision_settings.collision_quality=3; c.collision_settings.distance_min=.006
c.point_cache.frame_start=1; c.point_cache.frame_end=70
for f in range(1,56): sc.frame_set(f)
skm=world_mesh(sk); bpy.data.objects.remove(sk)
for o in coll: bpy.data.objects.remove(o)
sk=bpy.data.objects.new('skirt',skm); sc.collection.objects.link(sk)
for p in skm.polygons: p.use_smooth=True
for n,l in(('s','SUBSURF'),): m=sk.modifiers.new(n,l); m.levels=0; m.render_levels=1
so2=sk.modifiers.new('t','SOLIDIFY'); so2.thickness=.003
# a sash where the two meet
bpy.ops.mesh.primitive_torus_add(location=(FX,wy+.012,cz-.005),rotation=(math.radians(90),0,0),major_radius=.150,minor_radius=.017,major_segments=64,minor_segments=12); ss=bpy.context.object; ss.name='sash'; ss.scale=(1.03,.80,1.7); mat(ss,'sash',(.40,.45,.62),.35,.4)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=OUT)
for r in(R,F):
    for b in('head','hand_l','hand_r','thigh_l','calf_l','calf_r','foot_l','foot_r','spine_03'): print(r.name,b,[round(x,2) for x in r.matrix_world@r.pose.bones[b].head])
