# The hill, the grass, the moon; renders the scene's still layers. scene.py couple.blend shot out.png [scale] [samples] [extra]
import bpy,sys,math,json
import numpy as np
from mathutils import Vector,Matrix
BL,SHOT,OUT=sys.argv[1:4]; SCALE=float(sys.argv[4]) if len(sys.argv)>4 else .3; SPP=int(sys.argv[5]) if len(sys.argv)>5 else 24
bpy.ops.wm.open_mainfile(filepath=BL); sc=bpy.context.scene; sc.frame_set(60)
SL=math.radians(12)
import os
from mathutils import Euler
P=dict(hy=0,gy=0,hj=0,gj=0,hx=0,gx=0); P.update(json.loads(os.environ.get('POSE','{}')))   # h: her, g: him; y turn, x nod, j jaw
rigs=sorted([o for o in sc.objects if o.type=='ARMATURE'],key=lambda o:o.matrix_world.translation.x)
for r,y,x in((rigs[0],P['gy'],P['gx']),(rigs[1],P['hy'],P['hx'])):
    for b,k in(('neck_01',.4),('head',.6)):
        p=r.pose.bones[b]; e=p.rotation_euler; p.rotation_euler=Euler((e.x+math.radians(x*k),e.y+math.radians(y*k),e.z),'XYZ')
def jaw(o,rig,deg):   # mouth open by deg millimetres at the lower lip, plus the faint smile they both wear
    me=o.data; li=[i for i,m in enumerate(me.materials) if m and 'lips' in m.name][0]
    vs=set(v for p in me.polygons if p.material_index==li for v in p.vertices); co=[me.vertices[i].co for i in vs]
    zs=[c.z for c in co]; fy=min(c.y for c in co); zl=(max(zs)+min(zs))/2+.002
    for v in me.vertices:
        c=v.co; dz=zl-c.z; depth=c.y-fy; side=abs(c.x)
        if depth<.075 and abs(dz)<.04: k=math.exp(-((side-.024)/.011)**2-(dz/.016)**2); c.z+=.0030*k; c.y+=.0014*k; c.x+=math.copysign(.0012*k,c.x)
        if deg and 0<dz<.10 and depth<.10:
            w=min(1,dz/.0035)*max(0,min(1,(.10-dz)/.05))*max(0,min(1,(.10-depth)/.06))*(1-.55*min(1,(side/.045)**2)); c.z-=.001*deg*w; c.y+=.00035*deg*w
gface=[o for o in sc.objects if o.type=='MESH' and any(m and 'lips' in m.name for m in o.data.materials) and o.parent==rigs[0] and len([1 for p in o.data.polygons if o.data.materials[p.material_index] and 'lips' in o.data.materials[p.material_index].name])>4]
hface=[o for o in sc.objects if o.type=='MESH' and any(m and 'lips' in m.name for m in o.data.materials) and o.parent==rigs[1]]
jaw(gface[0],rigs[0],P['gj']); jaw(hface[0],rigs[1],P['hj'])
if P['hy']:
    hd=rigs[1].matrix_world@rigs[1].pose.bones['head'].head
    st=sc.objects['strands']; a=math.radians(P['hy'])
    for sp in st.data.splines:
        for k,q in enumerate(sp.bezier_points):
            w=max(0,1-k/3)**1.5; 
            if w: x,z=q.co.x-hd.x,q.co.z-.17; A=a*w; q.co.x=hd.x+x*math.cos(A)+z*math.sin(A); q.co.z=max(.03,.17-x*math.sin(A)+z*math.cos(A))
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import look
look.skin(); look.faces(); look.hair(sc,rigs[0]); look.hair(sc,rigs[1],(.045,.023,.014),'ponytail01',sc.objects['knot'].matrix_world.translation.copy(),7000,(.03,.015)); P.setdefault('gl',0); P.setdefault('hl',0); look.lids(sc,rigs,(P['gl'],P['hl']))   # gl, hl: his and her eyelids, 0 open, 1 shut
bpy.context.view_layer.update()
root=bpy.data.objects.new('hill',None); sc.collection.objects.link(root)
people=[o for o in sc.objects if o.parent is None and o is not root]
for o in people: o.parent=root
root.rotation_euler=(SL,0,0); bpy.context.view_layer.update()
def height(x,y):   # world: +y is up the hill (where their heads are)
    r=np.maximum(np.abs(x)-.95,0); side=-.16*(np.sqrt(r*r+.6)-.7746)-.010*r*r
    top=np.maximum(y-.9,0); low=np.maximum(-y-2.2,0)
    crest=-(.16*np.sqrt(top*top+1.2)-.1753)*1.0-.012*top*top
    dn=-.10*(np.sqrt(low*low+2)-1.4142)
    n=.018*np.sin(x*1.7+.6)*np.sin(y*1.3+2)+.03*np.sin(x*.53+1)*np.sin(y*.47)*np.clip((np.hypot(x,y+.7)-1.6)/3,0,1)
    return math.tan(SL)*y+side+crest+dn+n*np.clip((np.hypot(x,y+.7)-1.1)/1.5,0,1)
# where the bodies press the grass flat
dg=bpy.context.evaluated_depsgraph_get(); C=.02; N=int(6/C); foot=np.zeros((N,N),bool)
for o in sc.objects:
    if o.type not in('MESH','CURVE'): continue
    e=o.evaluated_get(dg); m=e.to_mesh(); M=np.array(o.matrix_world); co=np.empty(len(m.vertices)*3); m.vertices.foreach_get('co',co); p=co.reshape(-1,3)@M[:3,:3].T+M[:3,3]; e.to_mesh_clear()
    if o.name=='strands': p=p[p[:,1]<.27][::9]
    near=p[:,2]-height(p[:,0],p[:,1])<(.20 if o.name!='strands' else .5); q=((p[near,:2]+[3,3.7])/C).astype(int); q=q[(q>=0).all(1)&(q<N).all(1)]; foot[q[:,0],q[:,1]]=True
def dil(a,n):
    for _ in range(n): a=a|np.roll(a,1,0)|np.roll(a,-1,0)|np.roll(a,1,1)|np.roll(a,-1,1)
    return a
foot=dil(foot,2); foot=~dil(~foot,1)
def grid(name,xs,ys,hole=None):
    X,Y=np.meshgrid(xs,ys,indexing='ij'); Z=height(X,Y); nx,ny=len(xs),len(ys); V=np.stack([X,Y,Z],-1).reshape(-1,3)
    i=np.arange(nx*ny).reshape(nx,ny); F=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4)
    if hole: 
        c=V[F].mean(1); F=F[~((c[:,0]>hole[0])&(c[:,0]<hole[1])&(c[:,1]>hole[2])&(c[:,1]<hole[3]))]
    me=bpy.data.meshes.new(name); me.from_pydata(V.tolist(),[],F.tolist()); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    for p in me.polygons: p.use_smooth=True
    return o,V
def soil():
    m=bpy.data.materials.new('soil'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.012,.018,.012,1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=1; return m
def blade_mat():
    m=bpy.data.materials.new('blade'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; oi=nt.nodes.new('ShaderNodeObjectInfo'); r=nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color=(.035,.075,.030,1); r.color_ramp.elements[1].color=(.10,.13,.055,1); nt.links.new(oi.outputs['Random'],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.45; b.inputs['Subsurface Weight'].default_value=0
    t=nt.nodes.new('ShaderNodeBsdfTranslucent'); nt.links.new(r.outputs[0],t.inputs[0]); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.3; nt.links.new(b.outputs[0],mx.inputs[1]); nt.links.new(t.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],nt.nodes['Material Output'].inputs[0]); return m
BM=blade_mat(); SO=soil(); rng=np.random.default_rng(2)
def tuft(k,n,hmin,hmax,wid,spread,lean):
    V=[];F=[]
    for _ in range(n):
        a=rng.uniform(0,6.28); r=spread*math.sqrt(rng.uniform()); bx,by=r*math.cos(a),r*math.sin(a); d=rng.uniform(0,6.28); h=rng.uniform(hmin,hmax); ln=rng.uniform(.15,1)*lean*h; w=wid*rng.uniform(.6,1.2); i0=len(V); S=5
        for s in range(S+1):
            t=s/S; cx=bx+math.cos(d)*ln*t**2; cy=by+math.sin(d)*ln*t**2; z=h*(t-.18*lean*t*t); ww=w*(1-t**1.6)
            V+= [(cx-math.sin(d)*ww,cy+math.cos(d)*ww,z),(cx+math.sin(d)*ww,cy-math.cos(d)*ww,z)]
        for s in range(S): q=i0+2*s; F.append((q,q+1,q+3,q+2))
    me=bpy.data.meshes.new(f'tuft{k}'); me.from_pydata(V,[],F); me.materials.append(BM)
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new(f'tuft{k}',me); return o
def scatter(ground,col,density,smin,smax,seed,wname=None):
    g=bpy.data.node_groups.new('gr'+ground.name+str(seed),'GeometryNodeTree'); g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    n=g.nodes; L=g.links; gi=n.new('NodeGroupInput'); go=n.new('NodeGroupOutput'); d=n.new('GeometryNodeDistributePointsOnFaces'); d.inputs['Seed'].default_value=seed
    d.inputs['Density'].default_value=density; L.new(gi.outputs[0],d.inputs['Mesh'])
    if wname:
        at=n.new('GeometryNodeInputNamedAttribute'); at.data_type='FLOAT'; at.inputs['Name'].default_value=wname; mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=density; L.new(at.outputs[0],mu.inputs[0]); L.new(mu.outputs[0],d.inputs['Density'])
    ci=n.new('GeometryNodeCollectionInfo'); ci.inputs['Collection'].default_value=col; ci.inputs['Separate Children'].default_value=True; ci.inputs['Reset Children'].default_value=True
    ip=n.new('GeometryNodeInstanceOnPoints'); ip.inputs['Pick Instance'].default_value=True; rr=n.new('FunctionNodeRandomValue'); rr.data_type='FLOAT_VECTOR'; rr.inputs[1].default_value=(.18,.18,6.28); rr.inputs[0].default_value=(-.18,-.18,0)
    rs=n.new('FunctionNodeRandomValue'); rs.data_type='FLOAT'; fs=[s for s in rs.inputs if s.type=='VALUE']; fs[0].default_value=smin; fs[1].default_value=smax
    L.new(d.outputs['Points'],ip.inputs['Points']); L.new(ci.outputs[0],ip.inputs['Instance']); L.new([o for o in rr.outputs if o.type=='VECTOR'][0],ip.inputs['Rotation']); L.new([o for o in rs.outputs if o.type=='VALUE'][0],ip.inputs['Scale'])
    j=n.new('GeometryNodeJoinGeometry'); L.new(ip.outputs[0],j.inputs[0]); L.new(gi.outputs[0],j.inputs[0]); L.new(j.outputs[0],go.inputs[0])
    md=ground.modifiers.new('grass','NODES'); md.node_group=g
def coll(name,*a):
    c=bpy.data.collections.new(name)
    for k in range(6): c.objects.link(tuft(f'{name}{k}',*a))
    return c
near,V=grid('near',np.arange(-3,3.001,.04),np.arange(-3.7,2.301,.04)); near.data.materials.append(SO)
q=((V[:,:2]+[3,3.7])/C).astype(int).clip(0,N-1); w=np.where(foot[q[:,0],q[:,1]],0,1).astype(float); at=near.data.attributes.new('w','FLOAT','POINT'); at.data.foreach_set('value',w)
far,_=grid('far',np.concatenate([np.arange(-30,-3,.5),np.arange(-3,3,.25),np.arange(3,30.1,.5)]),np.concatenate([np.arange(-40,-3.7,.5),[-3.7],np.arange(-3.5,2.3,.25),[2.3],np.arange(2.5,20,.5)]),(-3,3,-3.7,2.3)); far.data.materials.append(SO)
S={ # cam from, at, lens fov (deg, horizontal), res, focus distance / f-stop, moon direction, moon, sky light
 'wide':dict(p=(19,-3.4,-1.15),t=(0,-.25,1.35),fov=23,res=(2560,1440)),
 'behind':dict(p=(.35,4.9,1.5),t=(.1,-5.1,1.12),fov=68,res=(2880,1440)),
 'pano':dict(p=(-12,3.2,.35),t=(0,-1.75,1.28),fov=33,res=(2560,1440)),
 'side':dict(p=(2.35,-.42,.36),t=(0,-.03,.27),fov=30,res=(2560,1440),focus=2.05,f=4.0),
 'near':dict(p=(-2.45,-.98,.50),t=(0,.17,.43),fov=31,res=(2560,1440),focus=2.32,f=2.2),
}[SHOT]
dens=dict(wide=(420,60),behind=(700,120),side=(900,10),near=(900,10),pano=(600,80))[SHOT]
scatter(near,coll('n',9,.035,.085,.0016,.03,.9),dens[0],.8,1.35,1,'w')
scatter(near,coll('m',5,.09,.17,.0014,.03,.8),dens[0]*.10,.8,1.3,7,'w')
if SHOT in('wide','behind','pano'): scatter(far,coll('f',12,.05,.15,.003,.07,.9),dens[1],.9,1.6,3)
look.layer(os.environ.get('LAYER',''),list(root.children_recursive),[near,far])   # LAYER: grass, people, or both together
sc.render.engine='CYCLES'; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5; sc.cycles.transparent_max_bounces=12; sc.render.film_transparent=True; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.02
sc.view_settings.view_transform='AgX'; sc.view_settings.look='None'; sc.view_settings.exposure=0
w_=bpy.data.worlds.new('w'); sc.world=w_; w_.use_nodes=True; bg=w_.node_tree.nodes['Background']; bg.inputs[0].default_value=(.16,.27,.55,1)
sun=bpy.data.lights.new('moon','SUN'); sun.angle=math.radians(1.6); so=bpy.data.objects.new('moon',sun); sc.collection.objects.link(so)
sun.color=(.72,.84,1)
L=dict(wide=((-14,3,5),4.5,.26),behind=((-7,-9,6),4.2,.34),pano=((12,-3,5),4.8,.24),side=((-5,1.2,3.6),4.2,.30),near=((5,1.6,3.0),4.6,.20))[SHOT]
so.rotation_euler=(Vector((0,0,0))-Vector(L[0])).to_track_quat('-Z','Y').to_euler(); sun.energy=L[1]; bg.inputs[1].default_value=L[2]
look.rim(sc,SHOT)
cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co; co.location=S['p']; d=Vector(S['t'])-Vector(S['p'])
co.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
if S.get('roll'): co.rotation_mode='QUATERNION'; from mathutils import Quaternion as Qt; co.rotation_quaternion=d.to_track_quat('-Z','Y')@Qt((0,0,1),math.radians(S['roll']))
cd.angle=math.radians(S['fov']); cd.clip_start=.02
if S.get('focus'): cd.dof.use_dof=True; cd.dof.focus_distance=S['focus']; cd.dof.aperture_fstop=S['f']
sc.render.resolution_x,sc.render.resolution_y=S['res']; sc.render.resolution_percentage=int(SCALE*100); sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.image_settings.color_depth='16'

if os.environ.get('CROP'): x0,x1,y0,y1=json.loads(os.environ['CROP']); sc.render.use_border=True; sc.render.use_crop_to_border=False; sc.render.border_min_x,sc.render.border_max_x,sc.render.border_min_y,sc.render.border_max_y=x0,x1,y0,y1
sc.render.filepath=OUT; bpy.ops.render.render(write_still=True)
